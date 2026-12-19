import java.util.ArrayDeque;
import java.util.function.LongSupplier;

/**
 * Sliding window log: remember the timestamp of every allowed request.
 * Exact ("never more than `limit` in any window"), but memory grows with the limit.
 */
public class SlidingWindowLog {
    private final int limit;
    private final long windowNanos;
    private final LongSupplier clock;
    private final ArrayDeque<Long> log = new ArrayDeque<>();   // oldest timestamp at the head

    public SlidingWindowLog(int limit, long windowNanos, LongSupplier nanoClock) {
        this.limit = limit;
        this.windowNanos = windowNanos;
        this.clock = nanoClock;
    }

    public synchronized boolean tryAcquire() {
        long now = clock.getAsLong();
        // Drop timestamps that have left the window (now - window, now].
        while (!log.isEmpty() && log.peekFirst() <= now - windowNanos) log.pollFirst();
        if (log.size() >= limit) return false;   // rejected requests are NOT logged
        log.addLast(now);
        return true;
    }

    /** When the oldest request leaves the window and frees a place. 0 if there is room now. */
    public synchronized long nanosUntilAvailable() {
        long now = clock.getAsLong();
        while (!log.isEmpty() && log.peekFirst() <= now - windowNanos) log.pollFirst();
        return log.size() < limit ? 0 : log.peekFirst() + windowNanos - now;
    }

    public synchronized int stored() { return log.size(); }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        final long SEC = 1_000_000_000L;
        long[] now = {59 * SEC};
        SlidingWindowLog w = new SlidingWindowLog(100, 60 * SEC, () -> now[0]);

        // The scenario that breaks the fixed window: 100 at 0:59, 100 more at 1:01.
        int ok = 0;
        for (int i = 0; i < 100; i++) if (w.tryAcquire()) ok++;
        now[0] = 61 * SEC;
        for (int i = 0; i < 100; i++) if (w.tryAcquire()) ok++;
        assert ok == 100 : "the second burst is fully rejected, got " + ok;
        assert w.nanosUntilAvailable() == 58 * SEC : "the 0:59 requests leave the window at 1:59";

        // Exactly one window after the first burst, all 100 places are free again.
        now[0] = 119 * SEC - 1;
        assert !w.tryAcquire();
        now[0] = 119 * SEC;
        int again = 0;
        for (int i = 0; i < 150; i++) if (w.tryAcquire()) again++;
        assert again == 100;

        // Memory: never more than `limit` timestamps, however hard the client hammers.
        assert w.stored() == 100;

        // Property check: with random arrivals, no 60-second span ever holds more than 100 allowed requests.
        java.util.Random rnd = new java.util.Random(32);
        long[] t = {0};
        SlidingWindowLog p = new SlidingWindowLog(100, 60 * SEC, () -> t[0]);
        java.util.ArrayList<Long> allowedAt = new java.util.ArrayList<>();
        for (int i = 0; i < 20_000; i++) {
            t[0] += rnd.nextInt(200) * 1_000_000L;            // 0-199 ms between requests
            if (p.tryAcquire()) allowedAt.add(t[0]);
        }
        for (int i = 100; i < allowedAt.size(); i++)
            assert allowedAt.get(i) - allowedAt.get(i - 100) >= 60 * SEC : "101 requests inside one window";

        System.out.println("SlidingWindowLog: OK (edge burst allowed " + ok + ", random run allowed " + allowedAt.size() + " of 20000)");
    }
}
