import java.util.*;

/**
 * An adaptive concurrency limit with AIMD (additive increase, multiplicative decrease), the rule of
 * Netflix concurrency-limits' AIMDLimit: on a drop or a too-slow response, limit = limit x 0.9; otherwise, if
 * the limit is actually being used (inflight x 2 >= limit), limit = limit + 1. A gauge rejects calls at the limit.
 */
public class AimdLimiter {
    static final class AimdLimit {
        int limit; final int min, max; final double backoff; final long tooSlowMs;
        AimdLimit(int initial, int min, int max, double backoff, long tooSlowMs) {
            this.limit = initial; this.min = min; this.max = max; this.backoff = backoff; this.tooSlowMs = tooSlowMs;
        }
        /** One sample (or one sampling window): its latency, how many calls were in flight, and whether any failed. */
        void onSample(long rttMs, int inflight, boolean dropped) {
            if (dropped || rttMs > tooSlowMs) limit = Math.max(min, (int) (limit * backoff));
            else if (inflight * 2 >= limit) limit = Math.min(max, limit + 1);
        }
    }

    final AimdLimit limit;
    private int inflight;
    AimdLimiter(AimdLimit limit) { this.limit = limit; }

    /** Admission: true if the call may start now; the caller must call done(...) exactly once afterwards. */
    synchronized boolean tryAcquire() {
        if (inflight >= limit.limit) return false;          // shed: reject at once instead of queueing
        inflight++;
        return true;
    }
    synchronized void done(long rttMs, boolean dropped) {
        limit.onSample(rttMs, inflight, dropped);
        inflight--;
    }

    /** A server that can work on `capacity` calls at once; beyond that, calls share it and each gets slower. */
    static long latencyMs(int concurrent, int capacity, long baseMs) {
        return Math.round(baseMs * Math.max(1.0, (double) concurrent / capacity));
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The gauge: limit 3 admits 3, rejects the 4th, admits again after one finishes.
        AimdLimiter g = new AimdLimiter(new AimdLimit(3, 1, 3, 0.9, 1000));
        assert g.tryAcquire() && g.tryAcquire() && g.tryAcquire() && !g.tryAcquire();
        g.done(5, false);
        assert g.tryAcquire() : "a finished call frees a slot";

        // Simulation in rounds (one sampling window each). Demand is unlimited; the server's true capacity changes.
        long base = 10, tooSlow = 15;                       // "too slow" = 1.5 x the healthy latency
        AimdLimit lim = new AimdLimit(20, 5, 200, 0.9, tooSlow);
        int[] limitAt = new int[700];
        long[] rttAt = new long[700];
        for (int round = 0; round < 700; round++) {
            int capacity = round < 300 ? 40 : round < 500 ? 10 : 40;   // a dependency slows down at 300, recovers at 500
            int n = lim.limit;                              // as many calls as the limit allows
            long rtt = latencyMs(n, capacity, base);
            lim.onSample(rtt, n, false);
            limitAt[round] = lim.limit; rttAt[round] = rtt;
        }
        // Steady state: a sawtooth just under the point where latency passes 15 ms (1.5 x 40 = 60 calls).
        double avg = Arrays.stream(limitAt, 150, 300).average().orElse(0);
        assert avg > 50 && avg <= 61 : "steady limit should sit near 60, got " + avg;
        // Capacity falls to 10: multiplicative decrease brings the limit under 16 within 20 rounds.
        int r = 300;
        while (limitAt[r] > 16) r++;
        assert r - 300 <= 20 : "decrease took " + (r - 300) + " rounds";
        double slowAvg = Arrays.stream(rttAt, 340, 500).average().orElse(0);
        assert slowAvg <= 16 : "latency must stay near healthy while the limit adapts, got " + slowAvg;
        // A fixed limit of 60 would have made every call 6 times slower.
        assert latencyMs(60, 10, base) == 60;
        // Capacity recovers: additive increase climbs one per round, so it takes tens of rounds.
        assert limitAt[510] < 30 && limitAt[560] >= 50 : "slow climb back: " + limitAt[510] + " then " + limitAt[560];
        System.out.println("AimdLimiter: OK (steady limit " + Math.round(avg) + ", cut to 16 in " + (r - 300)
                + " rounds, latency " + Math.round(slowAvg) + " ms while the server was slow)");
    }
}
