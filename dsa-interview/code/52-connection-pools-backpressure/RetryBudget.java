/**
 * A retry budget: retries may add at most `ratio` (say 10%) on top of the original requests, plus a small
 * floor of retries per second from a token bucket so that a quiet client can still retry. Without it, a client
 * that retries 3 times turns an overloaded server's 1,000 req/s into 4,000 req/s: a retry storm.
 */
public class RetryBudget {
    /** Token bucket: holds up to `capacity` tokens, refilled at `perSecond`; time is passed in (ms) for testing. */
    static final class TokenBucket {
        final double capacity, perSecond; double tokens; long lastMs;
        TokenBucket(double capacity, double perSecond, long nowMs) { this.capacity = capacity; this.perSecond = perSecond; this.tokens = capacity; this.lastMs = nowMs; }
        boolean tryTake(long nowMs) {
            tokens = Math.min(capacity, tokens + (nowMs - lastMs) / 1000.0 * perSecond);
            lastMs = nowMs;
            if (tokens < 1) return false;
            tokens -= 1;
            return true;
        }
    }

    final double ratio, maxBalance;
    double balance;                 // retries earned by recent original requests
    final TokenBucket floor;

    RetryBudget(double ratio, double maxBalance, double floorPerSecond, long nowMs) {
        this.ratio = ratio; this.maxBalance = maxBalance; this.floor = new TokenBucket(floorPerSecond, floorPerSecond, nowMs);
    }
    /** Call for every original request (not for retries). */
    void onRequest() { balance = Math.min(maxBalance, balance + ratio); }
    /** Call before a retry; false means "do not retry, fail now". */
    boolean tryRetry(long nowMs) {
        if (balance >= 1) { balance -= 1; return true; }
        return floor.tryTake(nowMs);
    }

    /** Sends `perSecond` requests for `seconds`; each attempt fails with `failRate`; up to `maxRetries` retries each. */
    static long[] run(RetryBudget budget, int perSecond, int seconds, double failRate, int maxRetries, long seed) {
        java.util.Random rnd = new java.util.Random(seed);
        long originals = 0, attempts = 0, failedFinally = 0;
        for (int s = 0; s < seconds; s++) for (int i = 0; i < perSecond; i++) {
            long now = s * 1000L + i * 1000L / perSecond;
            originals++; attempts++;
            if (budget != null) budget.onRequest();
            boolean ok = rnd.nextDouble() >= failRate;
            for (int r = 0; !ok && r < maxRetries; r++) {
                if (budget != null && !budget.tryRetry(now)) break;
                attempts++;
                ok = rnd.nextDouble() >= failRate;
            }
            if (!ok) failedFinally++;
        }
        return new long[]{originals, attempts, failedFinally};
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Token bucket: a burst of `capacity`, then `perSecond`.
        TokenBucket tb = new TokenBucket(5, 10, 0);
        int got = 0;
        for (int i = 0; i < 20; i++) if (tb.tryTake(0)) got++;
        assert got == 5 : "burst is the capacity";
        assert !tb.tryTake(50) && tb.tryTake(100) : "one token per 100 ms at 10/s";

        // The storm: the server is down (every attempt fails). 3 retries each = 4x the load.
        long[] naive = run(null, 1000, 10, 1.0, 3, 52);
        assert naive[1] == 4 * naive[0] : "3 retries must quadruple the attempts";
        // With a 10% budget and a floor of 10 retries/s: at most about 1.1x + 10/s.
        long[] capped = run(new RetryBudget(0.1, 100, 10, 0), 1000, 10, 1.0, 3, 52);
        double amp = (double) capped[1] / capped[0];
        assert amp <= 1.1 + (10 * 10 + 100 + 10) / (double) capped[0] : "budget must cap the extra load, got " + amp;
        assert amp >= 1.09 : "the budget should still allow its 10%, got " + amp;

        // Healthy server with 2% random failures: the budget is not in the way, retries fix almost every failure.
        long[] healthy = run(new RetryBudget(0.1, 100, 10, 0), 1000, 10, 0.02, 3, 52);
        assert healthy[2] == 0 : "independent failures at 2% should all be retried away, " + healthy[2] + " left";
        assert healthy[1] < healthy[0] * 1.03 : "few retries needed";
        System.out.printf("RetryBudget: OK (down server: %.2fx load without budget, %.2fx with; healthy: %d failures left)%n",
                (double) naive[1] / naive[0], amp, healthy[2]);
    }
}
