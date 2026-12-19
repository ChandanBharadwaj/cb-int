/**
 * Quorum arithmetic for N replicas, writes acknowledged by W and reads that ask R.
 * The formulas are checked against a brute-force search over every possible pair of sets.
 */
public class QuorumMath {

    /** Every read set meets every write set exactly when R + W > N. */
    static boolean readsSeeLatestWrite(int n, int r, int w) { return r + w > n; }

    /** The smallest possible overlap between a read set and a write set. */
    static int minOverlap(int n, int r, int w) { return Math.max(0, r + w - n); }

    /** Two writes always share a replica when 2W > N, so one replica can order them. */
    static boolean writesOverlap(int n, int w) { return 2 * w > n; }

    /** Writes still succeed with N - W replicas down; reads with N - R down. */
    static int writeFailuresTolerated(int n, int w) { return n - w; }
    static int readFailuresTolerated(int n, int r) { return n - r; }

    /** Chance that a random read set misses a random write set completely: C(N-W, R) / C(N, R). */
    static double missProbability(int n, int r, int w) { return (double) choose(n - w, r) / choose(n, r); }

    static long choose(int n, int k) {
        if (k < 0 || k > n) return 0;
        long c = 1;
        for (int i = 1; i <= k; i++) c = c * (n - k + i) / i;   // exact at every step
        return c;
    }

    /** Brute force: the smallest overlap over all read sets of size r and write sets of size w. */
    static int bruteMinOverlap(int n, int r, int w) {
        int best = Integer.MAX_VALUE;
        for (int a = 0; a < 1 << n; a++) {
            if (Integer.bitCount(a) != r) continue;
            for (int b = 0; b < 1 << n; b++)
                if (Integer.bitCount(b) == w) best = Math.min(best, Integer.bitCount(a & b));
        }
        return best;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        for (int n = 1; n <= 7; n++)
            for (int r = 1; r <= n; r++)
                for (int w = 1; w <= n; w++) {
                    int brute = bruteMinOverlap(n, r, w);
                    assert brute == minOverlap(n, r, w) : n + " " + r + " " + w;
                    assert (brute > 0) == readsSeeLatestWrite(n, r, w);
                    assert (missProbability(n, r, w) == 0) == readsSeeLatestWrite(n, r, w);
                }

        assert readsSeeLatestWrite(3, 2, 2) && minOverlap(3, 2, 2) == 1;      // the usual Dynamo setting
        assert !readsSeeLatestWrite(3, 1, 1);
        assert Math.abs(missProbability(3, 1, 1) - 2.0 / 3) < 1e-12 : "R=W=1 of 3 misses 2 times in 3";
        assert readsSeeLatestWrite(3, 1, 3) && writeFailuresTolerated(3, 3) == 0 : "write-all: fast reads, no write availability";
        assert writesOverlap(5, 3) && !writesOverlap(4, 2) : "majorities overlap; halves need not";
        assert writeFailuresTolerated(5, 3) == 2 && readFailuresTolerated(5, 3) == 2;
        assert choose(7, 3) == 35 && choose(3, 5) == 0;
        System.out.println("QuorumMath: all checks passed");
    }
}
