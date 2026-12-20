import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.concurrent.locks.*;
import java.util.function.LongSupplier;

/**
 * A minimal connection pool: a fixed set of connections, acquire with a timeout (like HikariCP's
 * connectionTimeout), and leak detection (like leakDetectionThreshold: report leases held too long).
 * The tests show why a thread that needs two connections at once can deadlock a small pool.
 */
public class BoundedPool<C> {
    public final class Lease implements AutoCloseable {
        final C conn; final long borrowedAt; final String owner; final Throwable where;
        private boolean returned;
        Lease(C conn, long at) { this.conn = conn; this.borrowedAt = at; this.owner = Thread.currentThread().getName(); this.where = new Throwable("borrowed here"); }
        public C get() { return conn; }
        @Override public void close() { release(this); }
    }

    private final ArrayDeque<C> idle = new ArrayDeque<>();
    private final Set<Lease> out = new HashSet<>();
    private final ReentrantLock lock = new ReentrantLock(true);   // fair: waiters are served in arrival order
    private final Condition available = lock.newCondition();
    private final LongSupplier clockMillis;                         // for leak detection; tests pass a fake clock

    BoundedPool(List<C> connections, LongSupplier clockMillis) { idle.addAll(connections); this.clockMillis = clockMillis; }

    /** Waits up to timeoutMs for a free connection, then fails the way HikariCP does. */
    public Lease acquire(long timeoutMs) throws TimeoutException, InterruptedException {
        long start = System.nanoTime(), left = TimeUnit.MILLISECONDS.toNanos(timeoutMs);
        lock.lock();
        try {
            while (idle.isEmpty()) {
                if (left <= 0) throw new TimeoutException("Connection is not available, request timed out after "
                        + TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start) + "ms (total=" + out.size() + ", active=" + out.size() + ", idle=0)");
                left = available.awaitNanos(left);
            }
            Lease l = new Lease(idle.pop(), clockMillis.getAsLong());
            out.add(l);
            return l;
        } finally { lock.unlock(); }
    }

    void release(Lease l) {
        lock.lock();
        try {
            if (l.returned || !out.remove(l)) throw new IllegalStateException("connection returned twice");
            l.returned = true;
            idle.push(l.conn);                       // LIFO: the most recently used connection is reused first
            available.signal();
        } finally { lock.unlock(); }
    }

    /** Leases out for longer than thresholdMs: the pool's "apparent connection leak" log lines. */
    public List<Lease> leaks(long thresholdMs) {
        lock.lock();
        try {
            long now = clockMillis.getAsLong();
            return out.stream().filter(l -> now - l.borrowedAt > thresholdMs).toList();
        } finally { lock.unlock(); }
    }

    public int inUse() { lock.lock(); try { return out.size(); } finally { lock.unlock(); } }

    /** Each of `threads` threads takes one connection, then asks for a second while still holding the first. */
    static int nestedAcquireTimeouts(int poolSize, int threads) throws Exception {
        BoundedPool<Integer> pool = new BoundedPool<>(java.util.stream.IntStream.range(0, poolSize).boxed().toList(), System::currentTimeMillis);
        CyclicBarrier allHoldOne = new CyclicBarrier(threads);
        CyclicBarrier allTried = new CyclicBarrier(threads);   // keep the first connection until everyone has tried for a second
        AtomicInteger timeouts = new AtomicInteger();
        ExecutorService ex = Executors.newFixedThreadPool(threads);
        List<Future<?>> fs = new ArrayList<>();
        for (int t = 0; t < threads; t++) fs.add(ex.submit(() -> {
            try (var outer = pool.acquire(1000)) {
                allHoldOne.await();                    // everyone now holds one connection
                try (var inner = pool.acquire(200)) { Thread.sleep(5); }
                catch (TimeoutException e) { timeouts.incrementAndGet(); }
                allTried.await();
            }
            return null;
        }));
        for (Future<?> f : fs) f.get();
        ex.shutdown();
        return timeouts.get();
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        AtomicLong fakeNow = new AtomicLong(0);
        BoundedPool<String> pool = new BoundedPool<>(List.of("c1", "c2"), fakeNow::get);
        var a = pool.acquire(100);
        var b = pool.acquire(100);
        long t0 = System.nanoTime();
        try { pool.acquire(60); assert false : "a full pool must time out"; }
        catch (TimeoutException e) { assert e.getMessage().startsWith("Connection is not available, request timed out after"); }
        assert System.nanoTime() - t0 >= TimeUnit.MILLISECONDS.toNanos(60) : "must wait the whole timeout";

        // A release wakes a waiting thread.
        CompletableFuture<String> waiter = CompletableFuture.supplyAsync(() -> {
            try (var l = pool.acquire(2000)) { return l.get(); } catch (Exception e) { return "failed: " + e; }
        });
        Thread.sleep(30);
        b.close();
        assert waiter.get().equals("c2") : "the waiter must get the released connection, got " + waiter.get();

        // Leak detection with a fake clock: a lease held for 3 s is reported at a 2 s threshold, with its owner.
        fakeNow.set(3000);
        List<BoundedPool<String>.Lease> leaks = pool.leaks(2000);
        assert leaks.size() == 1 && leaks.get(0) == a && leaks.get(0).owner.equals(Thread.currentThread().getName());
        a.close();
        assert pool.leaks(2000).isEmpty() && pool.inUse() == 0;
        try { a.close(); assert false : "double return must fail"; } catch (IllegalStateException expected) { }

        // Nested acquisition: 4 threads x 2 connections each. Pool 4 -> all hold one, all wait: every inner acquire
        // times out. HikariCP wiki's minimum to rule out deadlock: threads x (perThread - 1) + 1 = 4 x 1 + 1 = 5.
        assert nestedAcquireTimeouts(4, 4) == 4 : "pool 4 with 4 nested threads must deadlock until timeouts";
        assert nestedAcquireTimeouts(5, 4) == 0 : "pool 5 must always let someone finish";

        // Many threads, a small pool: never more than the pool size in use, and everyone gets served.
        BoundedPool<Integer> small = new BoundedPool<>(List.of(1, 2, 3), System::currentTimeMillis);
        AtomicInteger maxSeen = new AtomicInteger(), served = new AtomicInteger();
        ExecutorService ex = Executors.newFixedThreadPool(12);
        for (int i = 0; i < 240; i++) ex.submit(() -> {
            try (var l = small.acquire(5000)) {
                maxSeen.accumulateAndGet(small.inUse(), Math::max); Thread.sleep(1); served.incrementAndGet();
            } catch (Exception e) { throw new RuntimeException(e); }
            return null;
        });
        ex.shutdown();
        assert ex.awaitTermination(30, TimeUnit.SECONDS);
        assert served.get() == 240 && maxSeen.get() <= 3 : "served " + served + ", max in use " + maxSeen;
        System.out.println("BoundedPool: OK (timeout after 60 ms, wake on release, leak report, nested deadlock at 4, none at 5)");
    }
}
