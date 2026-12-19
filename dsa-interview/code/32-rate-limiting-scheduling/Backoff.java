import java.util.Random;

/**
 * Exponential backoff with full jitter.
 * The ceiling doubles with every failed attempt, and the actual wait is a random
 * point between 0 and the ceiling, so clients that failed together do not retry together.
 */
public class Backoff {
    private final long baseMillis;   // ceiling before the first retry
    private final long capMillis;    // the ceiling never grows past this

    public Backoff(long baseMillis, long capMillis) {
        this.baseMillis = baseMillis;
        this.capMillis = capMillis;
    }

    /** Ceiling for retry number `attempt` (0 = first retry): min(cap, base x 2^attempt). */
    public long ceiling(int attempt) {
        if (attempt >= 62 || baseMillis > (capMillis >> attempt)) return capMillis;   // avoids overflow
        return baseMillis << attempt;
    }

    /** Plain exponential backoff: every client waits the same time. Kept for comparison. */
    public long delayWithoutJitter(int attempt) { return ceiling(attempt); }

    /** Full jitter: uniform in [0, ceiling]. */
    public long delay(int attempt, Random random) {
        return random.nextLong(ceiling(attempt) + 1);
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Backoff b = new Backoff(100, 20_000);

        // The ceiling doubles, then stops at the cap. Huge attempt numbers do not overflow.
        long[] expected = {100, 200, 400, 800, 1600, 3200, 6400, 12_800, 20_000, 20_000};
        for (int i = 0; i < expected.length; i++) assert b.ceiling(i) == expected[i] : "attempt " + i;
        assert b.ceiling(63) == 20_000 && b.ceiling(1_000_000) == 20_000;

        // Every jittered delay is inside [0, ceiling], and the mean is about half the ceiling.
        Random rnd = new Random(32);
        long sum = 0;
        for (int i = 0; i < 100_000; i++) {
            long d = b.delay(4, rnd);
            assert d >= 0 && d <= 1600;
            sum += d;
        }
        double mean = sum / 100_000.0;
        assert Math.abs(mean - 800) < 10 : "mean " + mean;

        // 1,000 clients fail at the same instant and are on their 4th retry.
        // Without jitter all of them return in the same millisecond.
        // With full jitter the busiest 10 ms holds only a few of them.
        int clients = 1000;
        int[] plain = new int[161], jitter = new int[161];   // 10 ms buckets over 0..1600 ms
        for (int c = 0; c < clients; c++) {
            plain[(int) (b.delayWithoutJitter(4) / 10)]++;
            jitter[(int) (b.delay(4, rnd) / 10)]++;
        }
        int plainPeak = 0, jitterPeak = 0;
        for (int v : plain) plainPeak = Math.max(plainPeak, v);
        for (int v : jitter) jitterPeak = Math.max(jitterPeak, v);
        assert plainPeak == clients : "no jitter: one spike of all " + clients;
        assert jitterPeak < 25 : "full jitter: about 6 per bucket on average, peak " + jitterPeak;

        System.out.println("Backoff: OK (1000 clients, busiest 10 ms: " + plainPeak + " without jitter, " + jitterPeak + " with full jitter)");
    }
}
