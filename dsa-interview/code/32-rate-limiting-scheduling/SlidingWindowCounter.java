import java.util.function.LongSupplier;

/**
 * Sliding window counter: two counters instead of a log.
 * Estimates the last `window` of traffic as
 *     previous window's count x (the share of it still inside the sliding window) + current count.
 */
public class SlidingWindowCounter {
    private final int limit;
    private final long windowNanos;
    private final LongSupplier clock;
    private long currentIndex = -1;   // index of the clock-aligned window `current` counts
    private int current;
    private int previous;

    public SlidingWindowCounter(int limit, long windowNanos, LongSupplier nanoClock) {
        this.limit = limit;
        this.windowNanos = windowNanos;
        this.clock = nanoClock;
    }

    public synchronized boolean tryAcquire() {
        if (estimate() + 1 > limit) return false;
        current++;
        return true;
    }

    /** The blended count for the window that ends now. */
    public synchronized double estimate() {
        long now = clock.getAsLong();
        roll(now / windowNanos);
        double intoCurrent = (double) (now % windowNanos) / windowNanos;   // 0.25 = 25% into this window
        return previous * (1.0 - intoCurrent) + current;                  // so 75% of the previous one still counts
    }

    private void roll(long index) {
        if (index == currentIndex) return;
        previous = (index == currentIndex + 1) ? current : 0;   // skipped a whole window: nothing carries over
        current = 0;
        currentIndex = index;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        final long SEC = 1_000_000_000L;
        long[] now = {59 * SEC};
        SlidingWindowCounter w = new SlidingWindowCounter(100, 60 * SEC, () -> now[0]);

        // The edge burst again: 100 at 0:59, then 100 more at 1:01.
        int first = 0, second = 0;
        for (int i = 0; i < 100; i++) if (w.tryAcquire()) first++;
        now[0] = 61 * SEC;
        // previous = 100, weight = 59/60, so the estimate starts at 98.33: room for exactly one.
        assert Math.abs(w.estimate() - 100 * 59.0 / 60) < 1e-9;
        for (int i = 0; i < 100; i++) if (w.tryAcquire()) second++;
        assert first == 100 && second == 1 : "101 in two seconds instead of the fixed window's 200, got " + (first + second);

        // Half-way through the next window, half of the old count has faded.
        now[0] = 90 * SEC;
        assert Math.abs(w.estimate() - (100 * 0.5 + 1)) < 1e-9;
        int third = 0;
        for (int i = 0; i < 100; i++) if (w.tryAcquire()) third++;
        assert third == 49;

        // After two idle windows nothing is remembered.
        now[0] = 400 * SEC;
        int fresh = 0;
        for (int i = 0; i < 150; i++) if (w.tryAcquire()) fresh++;
        assert fresh == 100;

        // Steady traffic just under the limit (one request every 625 ms = 96 per minute) is never rejected.
        long[] t = {0};
        SlidingWindowCounter steady = new SlidingWindowCounter(100, 60 * SEC, () -> t[0]);
        for (int i = 0; i < 1000; i++) { t[0] = i * 625_000_000L; assert steady.tryAcquire() : "steady request " + i; }

        System.out.println("SlidingWindowCounter: OK (edge burst allowed " + (first + second) + ", two counters of state)");
    }
}
