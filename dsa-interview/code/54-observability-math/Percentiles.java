import java.util.Arrays;

/**
 * Exact percentiles, two definitions, and the two mistakes dashboards make with them.
 * Nearest rank: the smallest value with at least p of the data at or below it (an observed value).
 * Linear interpolation (R-7, numpy's and Excel PERCENTILE.INC's default): position h = (n - 1) p, blend
 * the two neighbours. Percentiles cannot be averaged across pods or time windows: merge the raw data
 * (or mergeable histograms) and take the percentile of the merge. Fan-out: P(at least one slow) = 1 - (1 - p)^n.
 */
public class Percentiles {
    /** Nearest rank on sorted data; p in [0, 1]. */
    static double nearestRank(double[] sorted, double p) {
        if (sorted.length == 0) throw new IllegalArgumentException("no data");
        int rank = (int) Math.ceil(p * sorted.length);          // 1-based
        return sorted[Math.max(0, rank - 1)];
    }

    /** Linear interpolation between closest ranks (R-7) on sorted data. */
    static double interpolated(double[] sorted, double p) {
        if (sorted.length == 0) throw new IllegalArgumentException("no data");
        double h = (sorted.length - 1) * p;
        int lo = (int) Math.floor(h);
        int hi = Math.min(lo + 1, sorted.length - 1);
        return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
    }

    static double mean(double[] xs) { double s = 0; for (double x : xs) s += x; return s / xs.length; }

    static double[] sortedCopy(double[] xs) { double[] c = xs.clone(); Arrays.sort(c); return c; }

    static double[] concat(double[]... parts) {
        int n = 0; for (double[] p : parts) n += p.length;
        double[] out = new double[n]; int i = 0;
        for (double[] p : parts) { System.arraycopy(p, 0, out, i, p.length); i += p.length; }
        return out;
    }

    /** Chance that a request fanning out to n backends meets at least one slow reply (each slow with prob p). */
    static double fanOutSlow(double p, int n) { return 1 - Math.pow(1 - p, n); }

    /** Lognormal latency sample in ms: median m, shape sigma. */
    static double[] lognormal(int n, double median, double sigma, long seed) {
        java.util.Random r = new java.util.Random(seed);
        double[] out = new double[n];
        for (int i = 0; i < n; i++) out[i] = median * Math.exp(sigma * r.nextGaussian());
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The two definitions on 1..10.
        double[] ten = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10};
        assert nearestRank(ten, 0.5) == 5 && interpolated(ten, 0.5) == 5.5 : "median of 1..10";
        assert nearestRank(ten, 0.9) == 9 && Math.abs(interpolated(ten, 0.9) - 9.1) < 1e-12 : "p90 of 1..10";
        assert nearestRank(ten, 1.0) == 10 && interpolated(ten, 1.0) == 10 && nearestRank(ten, 0) == 1;

        // Skew: 98 fast requests and 2 very slow ones. The mean describes nobody.
        double[] skew = new double[100];
        Arrays.fill(skew, 10); skew[98] = 1000; skew[99] = 1000;
        double[] s = sortedCopy(skew);
        assert Math.abs(mean(s) - 29.8) < 1e-9 : "mean is pulled up by 2 requests";
        assert nearestRank(s, 0.5) == 10 && nearestRank(s, 0.98) == 10 && nearestRank(s, 0.99) == 1000;

        // Averaging p99s across pods is wrong. Pod A: 1,000 fast requests. Pod B (busy, so slow): 9,000.
        double[] podA = lognormal(1000, 40, 0.4, 1), podB = lognormal(9000, 200, 0.5, 2);
        double p99A = nearestRank(sortedCopy(podA), 0.99), p99B = nearestRank(sortedCopy(podB), 0.99);
        double avgOfP99 = (p99A + p99B) / 2;
        double trueP99 = nearestRank(sortedCopy(concat(podA, podB)), 0.99);
        assert Math.abs(avgOfP99 - trueP99) / trueP99 > 0.2 : "average of p99s should be far from the true p99";
        assert trueP99 > p99A && trueP99 < p99B : "the merged p99 lies between the pods' p99s";
        // Max of the pods' p99s is an upper bound, never the answer either.
        assert Math.max(p99A, p99B) >= trueP99;

        // Same for time windows: the p99 of a day is not the average of 24 hourly p99s.
        double[][] hours = new double[24][];
        for (int h = 0; h < 24; h++) hours[h] = lognormal(h == 12 ? 20000 : 1000, h == 12 ? 90 : 50, 0.45, 100 + h);
        double sumP99 = 0;
        for (double[] hr : hours) sumP99 += nearestRank(sortedCopy(hr), 0.99);
        double dayP99 = nearestRank(sortedCopy(concat(hours)), 0.99);
        assert Math.abs(sumP99 / 24 - dayP99) / dayP99 > 0.15 : "busy hour dominates the day's p99";

        // Fan-out: 100 backends, each slow 1% of the time.
        assert Math.abs(fanOutSlow(0.01, 100) - 0.634) < 0.001;
        assert Math.abs(fanOutSlow(0.01, 1) - 0.01) < 1e-12;
        System.out.printf("Percentiles: OK (avg of pod p99s %.0f ms, true p99 %.0f ms; day p99 %.0f vs mean of hourly %.0f; fan-out 100 -> %.1f%%)%n",
                avgOfP99, trueP99, dayP99, sumP99 / 24, 100 * fanOutSlow(0.01, 100));
    }
}
