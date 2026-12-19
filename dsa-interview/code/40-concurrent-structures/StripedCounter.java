import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicLongArray;
import java.util.concurrent.atomic.LongAdder;

/**
 * A simplified LongAdder. Uncontended, every add goes to one base counter. After a thread
 * loses a CAS on base, it adds to one of several cells instead, picked by a per-thread hash;
 * losing a CAS on a cell moves the thread to another cell. sum() adds base and all cells.
 * The cells sit 16 longs (128 bytes) apart so two cells never share a cache line.
 */
public class StripedCounter {
    private static final int PAD = 16;
    private final AtomicLong base = new AtomicLong();
    private final AtomicLongArray cells;
    private final int mask;
    private volatile boolean contended;
    private final ThreadLocal<int[]> probe = ThreadLocal.withInitial(
            () -> new int[]{ (int) Thread.currentThread().threadId() * 0x9E3779B9 | 1 });

    public StripedCounter(int stripes) {
        if (Integer.bitCount(stripes) != 1) throw new IllegalArgumentException("power of two");
        cells = new AtomicLongArray(stripes * PAD);
        mask = stripes - 1;
    }

    public void add(long x) {
        if (!contended) {
            long b = base.get();
            if (base.compareAndSet(b, b + x)) return;      // the cheap path while nobody competes
            contended = true;                              // a CAS lost: switch to cells for good
        }
        int[] h = probe.get();
        while (true) {
            int i = (h[0] & mask) * PAD;
            long c = cells.get(i);
            if (cells.compareAndSet(i, c, c + x)) return;
            h[0] ^= h[0] << 13; h[0] ^= h[0] >>> 17; h[0] ^= h[0] << 5;   // collided: rehash (xorshift)
        }
    }

    public void increment() { add(1); }

    /** Not an atomic snapshot: adds that run during sum() may or may not be counted. */
    public long sum() {
        long s = base.get();
        for (int i = 0; i <= mask; i++) s += cells.get(i * PAD);
        return s;
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        StripedCounter one = new StripedCounter(4);
        for (int i = 0; i < 1000; i++) one.increment();
        assert one.sum() == 1000 && !one.contended : "a single thread never leaves base";
        one.add(-1000);
        assert one.sum() == 0;

        int threads = 8, per = 200_000;
        StripedCounter striped = new StripedCounter(8);
        AtomicLong atomic = new AtomicLong();
        LongAdder adder = new LongAdder();
        long[] plain = new long[1];
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < threads; t++) ts.add(new Thread(() -> {
            for (int i = 0; i < per; i++) {
                striped.increment(); atomic.incrementAndGet(); adder.increment();
                plain[0]++;                                   // the broken one: a data race
            }
        }));
        for (Thread t : ts) t.start();
        for (Thread t : ts) t.join();                         // join: every add happens-before this line
        long expected = (long) threads * per;
        assert striped.sum() == expected : striped.sum();
        assert atomic.get() == expected && adder.sum() == expected;
        assert plain[0] <= expected : "a racy counter can only lose updates";
        System.out.println("StripedCounter: all checks passed (plain long++ reached " + plain[0] + " of " + expected + ")");
    }
}
