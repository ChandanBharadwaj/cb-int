import java.util.function.LongSupplier;

/**
 * Fixed window counter: one counter per clock-aligned window.
 * Cheap, and wrong at the window edges: main() shows 2x the limit getting through.
 */
public class FixedWindowCounter {
    private final int limit;
    private final long windowNanos;
    private final LongSupplier clock;
    private long windowIndex = -1;   // which window the counter belongs to
    private int count;

    public FixedWindowCounter(int limit, long windowNanos, LongSupplier nanoClock) {
        this.limit = limit;
        this.windowNanos = windowNanos;
        this.clock = nanoClock;
    }

    public synchronized boolean tryAcquire() {
        long index = clock.getAsLong() / windowNanos;   // 12:00:00-12:00:59 share one index
        if (index != windowIndex) {                     // a new window has started: forget the old count
            windowIndex = index;
            count = 0;
        }
        if (count >= limit) return false;
        count++;
        return true;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        final long SEC = 1_000_000_000L;
        long[] now = {0};
        FixedWindowCounter w = new FixedWindowCounter(100, 60 * SEC, () -> now[0]);

        // Inside one window the limit holds.
        int ok = 0;
        for (int i = 0; i < 150; i++) if (w.tryAcquire()) ok++;
        assert ok == 100;
        now[0] = 59 * SEC;
        assert !w.tryAcquire() : "still the same window";

        // The counter resets at the boundary.
        now[0] = 60 * SEC;
        assert w.tryAcquire();

        // The boundary burst: 100 requests at 0:59 and 100 more at 1:01.
        long[] t = {59 * SEC};
        FixedWindowCounter edge = new FixedWindowCounter(100, 60 * SEC, () -> t[0]);
        int burst = 0;
        for (int i = 0; i < 100; i++) if (edge.tryAcquire()) burst++;
        t[0] = 61 * SEC;
        for (int i = 0; i < 100; i++) if (edge.tryAcquire()) burst++;
        assert burst == 200 : "a limit of 100 per minute let 200 through in 2 seconds";

        System.out.println("FixedWindowCounter: OK (limit 100/min, yet " + burst + " allowed within 2 s across the edge)");
    }
}
