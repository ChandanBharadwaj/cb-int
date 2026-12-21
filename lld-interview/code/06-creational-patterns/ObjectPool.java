import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Consumer;
import java.util.function.Supplier;

/* Page 06 · Creational patterns: object pool.
   A FakeConnection stands in for a database connection: slow to open, so the shop keeps a few
   open and lends them out.
   Pool       at most `max` objects exist. borrow() waits up to a time limit when all are lent out;
              release() resets the object (no open transaction left behind) and puts it back.
   Lease      try-with-resources returns the object even when the work throws.
   main() runs 12 real threads against a pool of 3 and asserts: never more than 3 created, never more
   than 3 in use at once, every borrowed connection clean; then a fixed thread pool reuses 2 threads. */
public class ObjectPool {

    static final class FakeConnection {
        static final AtomicInteger opened = new AtomicInteger();
        final int id;
        boolean inTransaction;
        FakeConnection() { id = opened.incrementAndGet(); }      // imagine a network handshake here
        void begin() { inTransaction = true; }
        void rollback() { inTransaction = false; }
    }

    static final class Pool<T> {
        private final ConcurrentLinkedQueue<T> idle = new ConcurrentLinkedQueue<>();
        private final Semaphore permits;                 // one permit per object that may be lent out
        private final Supplier<T> factory;
        private final Consumer<T> reset;
        final AtomicInteger created = new AtomicInteger();

        Pool(int max, Supplier<T> factory, Consumer<T> reset) {
            this.permits = new Semaphore(max, true);     // fair: waiting threads are served in order
            this.factory = factory;
            this.reset = reset;
        }

        T borrow(Duration wait) throws InterruptedException, TimeoutException {
            if (!permits.tryAcquire(wait.toMillis(), TimeUnit.MILLISECONDS))
                throw new TimeoutException("pool exhausted: waited " + wait.toMillis() + " ms");
            T t = idle.poll();
            if (t != null) return t;
            created.incrementAndGet();                   // none idle, and we hold a permit: make one
            return factory.get();
        }

        void release(T t) {
            reset.accept(t);                             // never lend out a dirty object
            idle.offer(t);
            permits.release();
        }

        Lease<T> lease(Duration wait) throws InterruptedException, TimeoutException {
            return new Lease<>(this, borrow(wait));
        }
    }

    record Lease<T>(Pool<T> pool, T get) implements AutoCloseable {
        public void close() { pool.release(get); }
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Pool<FakeConnection> pool = new Pool<>(3, FakeConnection::new, FakeConnection::rollback);
        AtomicInteger inUse = new AtomicInteger(), maxInUse = new AtomicInteger(), dirty = new AtomicInteger();
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            Thread t = new Thread(() -> {
                try {
                    go.await();
                    for (int j = 0; j < 40; j++) {
                        try (Lease<FakeConnection> l = pool.lease(Duration.ofSeconds(5))) {
                            FakeConnection c = l.get();
                            if (c.inTransaction) dirty.incrementAndGet();
                            int now = inUse.incrementAndGet();
                            maxInUse.accumulateAndGet(now, Math::max);
                            c.begin();                   // leave a transaction open on purpose
                            Thread.onSpinWait();
                            inUse.decrementAndGet();
                        }
                    }
                } catch (Exception e) {
                    throw new IllegalStateException(e);
                }
            });
            ts.add(t);
            t.start();
        }
        go.countDown();
        for (Thread t : ts) t.join();
        assert pool.created.get() <= 3 : "created " + pool.created.get();
        assert maxInUse.get() <= 3 : "in use at once " + maxInUse.get();
        assert dirty.get() == 0;                         // release() rolled back every transaction
        assert FakeConnection.opened.get() == pool.created.get();   // 480 borrows, at most 3 connections

        // When all three are lent out, the fourth caller waits, then gets a clear error.
        Lease<FakeConnection> a = pool.lease(Duration.ofMillis(50));
        Lease<FakeConnection> b = pool.lease(Duration.ofMillis(50));
        Lease<FakeConnection> c = pool.lease(Duration.ofMillis(50));
        boolean timedOut;
        try { pool.borrow(Duration.ofMillis(50)); timedOut = false; } catch (TimeoutException e) { timedOut = true; }
        assert timedOut;
        a.close(); b.close(); c.close();
        try (Lease<FakeConnection> d = pool.lease(Duration.ofMillis(50))) { assert d.get() != null; }

        // A fixed thread pool is the same idea for threads: 10 tasks, 2 threads, reused.
        ExecutorService exec = Executors.newFixedThreadPool(2);
        Set<String> threadNames = ConcurrentHashMap.newKeySet();
        List<Future<?>> fs = new ArrayList<>();
        for (int i = 0; i < 10; i++) fs.add(exec.submit(() -> threadNames.add(Thread.currentThread().getName())));
        for (Future<?> f : fs) f.get();
        exec.shutdown();
        assert exec.awaitTermination(5, TimeUnit.SECONDS);
        assert threadNames.size() <= 2;
        assert exec instanceof java.util.concurrent.ThreadPoolExecutor;

        System.out.println("pool of 3: 12 threads x 40 borrows, " + pool.created.get() + " connections opened, max " + maxInUse.get() + " in use");
        System.out.println("4th borrow while 3 are out: TimeoutException after 50 ms");
        System.out.println("fixed thread pool: 10 tasks ran on " + threadNames.size() + " threads");
        System.out.println("ObjectPool: OK");
    }
}
