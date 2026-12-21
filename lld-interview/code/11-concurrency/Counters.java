import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.LongAdder;

/* Page 11 · Concurrency in LLD: read-modify-write, compare-and-set and per-key counting.
   count++ is three steps (read, add one, write back). Two threads that both read 7 both
   write 8, and one sale is lost: a "lost update". The test forces it with a barrier
   between the read and the write.
   Fixes shown here, each run by 8 real threads:
   - CasCounter:  a compareAndSet retry loop on an AtomicInteger (what incrementAndGet does
                  for you); it also counts how often a thread lost the race and retried;
   - LongAdder:   a counter split into cells so busy threads rarely touch the same memory;
   - ConcurrentHashMap.merge: tickets sold per show, atomic per key. The same map used as
                  get() then put() loses updates, forced with a barrier again. */
public class Counters {

    /* BAD: read, then write. The gap hook lets a test stop between the two. */
    static final class PlainCounter {
        private int value;
        final Runnable gap;
        PlainCounter(Runnable gap) { this.gap = gap; }
        void increment() {
            int seen = value;                  // read
            gap.run();
            value = seen + 1;                  // write: overwrites anyone who wrote in between
        }
        int get() { return value; }
    }

    /* GOOD: a compare-and-set loop. Read, compute, and write only if nobody changed it since. */
    static final class CasCounter {
        private final AtomicInteger value = new AtomicInteger();
        final LongAdder retries = new LongAdder();
        int increment() {
            while (true) {
                int seen = value.get();
                int next = seen + 1;
                if (value.compareAndSet(seen, next)) return next;
                retries.increment();           // someone else won; read again and retry
            }
        }
        int get() { return value.get(); }
    }

    /* BAD: get then put on a ConcurrentHashMap. Each call is safe; the pair is not. */
    static void sellGetPut(Map<String, Integer> sold, String show, Runnable gap) {
        Integer n = sold.get(show);
        gap.run();
        sold.put(show, n == null ? 1 : n + 1);
    }

    /* GOOD: merge does the read, the add and the write as one step for that key */
    static void sell(ConcurrentHashMap<String, Integer> sold, String show) {
        sold.merge(show, 1, Integer::sum);
    }

    /* run body(i) in n threads that start together */
    static void inThreads(int n, java.util.function.IntConsumer body) throws InterruptedException {
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            int id = i;
            Thread t = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                body.accept(id);
            });
            ts.add(t); t.start();
        }
        go.countDown();
        for (Thread t : ts) t.join();
    }

    static Runnable barrierOnce(CyclicBarrier b) {
        return () -> { try { b.await(); } catch (Exception e) { throw new IllegalStateException(e); } };
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. lost update, forced: both threads read 0 before either writes
        PlainCounter plain = new PlainCounter(barrierOnce(new CyclicBarrier(2)));
        inThreads(2, i -> plain.increment());
        assert plain.get() == 1 : "two increments, but one was lost";

        // 2. the CAS loop: 8 threads x 100,000 increments, none lost
        CasCounter cas = new CasCounter();
        inThreads(8, i -> { for (int n = 0; n < 100_000; n++) cas.increment(); });
        assert cas.get() == 800_000 : "every increment counted";

        // 3. AtomicLong for unique booking numbers: no two threads get the same one
        AtomicLong nextBooking = new AtomicLong(1000);
        Map<Long, Boolean> seen = new ConcurrentHashMap<>();
        inThreads(8, i -> { for (int n = 0; n < 10_000; n++) assert seen.putIfAbsent(nextBooking.incrementAndGet(), true) == null; });
        assert seen.size() == 80_000 && nextBooking.get() == 81_000;

        // 4. LongAdder for a hot counter that is written often and read rarely
        LongAdder pageViews = new LongAdder();
        inThreads(8, i -> { for (int n = 0; n < 100_000; n++) pageViews.increment(); });
        assert pageViews.sum() == 800_000;

        // 5. get-then-put on a concurrent map loses a sale, forced with a barrier
        Map<String, Integer> racy = new ConcurrentHashMap<>();
        Runnable gap = barrierOnce(new CyclicBarrier(2));
        inThreads(2, i -> sellGetPut(racy, "show-7", gap));
        assert racy.get("show-7") == 1 : "two sales, one lost";

        // 6. merge: 8 threads sell 10,000 tickets each across 4 shows; every one is counted
        ConcurrentHashMap<String, Integer> sold = new ConcurrentHashMap<>();
        inThreads(8, i -> { for (int n = 0; n < 10_000; n++) sell(sold, "show-" + (n % 4)); });
        assert sold.size() == 4 && sold.values().stream().mapToInt(Integer::intValue).sum() == 80_000;
        assert sold.values().stream().allMatch(v -> v == 20_000);

        // 7. computeIfAbsent: a per-show list made once, even when 8 threads ask at the same time
        ConcurrentHashMap<String, List<String>> waitlist = new ConcurrentHashMap<>();
        AtomicInteger made = new AtomicInteger();
        inThreads(8, i -> waitlist.computeIfAbsent("show-9", s -> { made.incrementAndGet(); return new java.util.concurrent.CopyOnWriteArrayList<>(); }).add("u" + i));
        assert made.get() == 1 && waitlist.get("show-9").size() == 8 : "one list, eight names";

        System.out.println("count++ with a forced gap: 2 increments, value 1 (lost update)");
        System.out.println("CAS loop: 800000 of 800000, " + cas.retries.sum() + " retries (changes from run to run)");
        System.out.println("AtomicLong booking numbers: 80000 unique; LongAdder: 800000");
        System.out.println("map get+put: 2 sales, 1 counted; merge: 4 shows x 20000 = 80000");
        System.out.println("computeIfAbsent: 1 list made for 8 threads");
        System.out.println("Counters: OK");
    }
}
