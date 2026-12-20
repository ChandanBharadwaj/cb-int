import java.util.Arrays;

/**
 * A fixed-bucket histogram as Prometheus "classic" histograms store it: one counter per upper bound
 * (le, "less than or equal"), plus +Inf. Buckets with the same bounds merge by adding counts, which is why
 * histograms aggregate across pods and percentiles do not. quantile() follows PromQL's histogram_quantile
 * (promql/quantile.go, BucketQuantile): find the bucket holding rank q x total, interpolate linearly inside
 * it; the lowest bucket starts at 0; a rank in the +Inf bucket returns the highest finite bound.
 */
public class BucketHistogram {
    final double[] bounds;      // sorted finite upper bounds; +Inf is implicit
    final long[] counts;        // per bucket (not cumulative); counts[bounds.length] is the +Inf bucket
    double sum;

    BucketHistogram(double... bounds) {
        for (int i = 1; i < bounds.length; i++) if (!(bounds[i] > bounds[i - 1])) throw new IllegalArgumentException("bounds must increase");
        this.bounds = bounds.clone();
        this.counts = new long[bounds.length + 1];
    }

    void observe(double v) {
        int i = Arrays.binarySearch(bounds, v);            // le: v == bound belongs to that bucket
        if (i < 0) i = -i - 1;
        counts[i]++; sum += v;
    }

    long total() { long t = 0; for (long c : counts) t += c; return t; }

    /** Cumulative counts, as the _bucket{le=...} series show them. */
    long[] cumulative() {
        long[] c = new long[counts.length]; long run = 0;
        for (int i = 0; i < counts.length; i++) { run += counts[i]; c[i] = run; }
        return c;
    }

    /** sum by (le) across pods: only valid for identical bounds. */
    BucketHistogram merge(BucketHistogram o) {
        if (!Arrays.equals(bounds, o.bounds)) throw new IllegalArgumentException("bucket bounds differ");
        BucketHistogram m = new BucketHistogram(bounds);
        for (int i = 0; i < counts.length; i++) m.counts[i] = counts[i] + o.counts[i];
        m.sum = sum + o.sum;
        return m;
    }

    /** histogram_quantile(q, ...): linear interpolation inside the bucket that holds the rank. */
    double quantile(double q) {
        long[] cum = cumulative();
        long n = cum[cum.length - 1];
        if (n == 0) return Double.NaN;
        double rank = q * n;
        int b = 0;
        while (b < bounds.length && cum[b] < rank) b++;      // search the finite buckets only
        if (b == bounds.length) return bounds[bounds.length - 1];  // rank is in +Inf: best we can say
        if (b == 0 && bounds[0] <= 0) return bounds[0];
        double start = b == 0 ? 0 : bounds[b - 1];
        double inBucket = cum[b] - (b == 0 ? 0 : cum[b - 1]);
        double r = rank - (b == 0 ? 0 : cum[b - 1]);
        return start + (bounds[b] - start) * (r / inBucket);
    }

    /** Fraction of observations <= x. Exact when x is a bucket bound; interpolated (a guess) otherwise. */
    double fractionAtMost(double x) {
        long[] cum = cumulative(); double n = cum[cum.length - 1];
        int i = Arrays.binarySearch(bounds, x);
        if (i >= 0) return cum[i] / n;
        int b = -i - 1;
        if (b == bounds.length) return cum[b - 1] / n;
        double start = b == 0 ? 0 : bounds[b - 1], below = b == 0 ? 0 : cum[b - 1];
        return (below + (cum[b] - below) * (x - start) / (bounds[b] - start)) / n;
    }

    static double exactQuantileNearestRank(double[] xs, double q) {
        double[] s = xs.clone(); Arrays.sort(s);
        return s[Math.max(0, (int) Math.ceil(q * s.length) - 1)];
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        // Prometheus client default buckets (client_golang DefBuckets), in ms here.
        double[] def = {5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000};

        // le is inclusive.
        BucketHistogram h0 = new BucketHistogram(def);
        h0.observe(100); h0.observe(100.0001); h0.observe(20000);
        assert h0.counts[4] == 1 && h0.counts[5] == 1 && h0.counts[11] == 1;

        // Worst case of interpolation: 100 requests that all took 260 ms.
        BucketHistogram same = new BucketHistogram(def);
        for (int i = 0; i < 100; i++) same.observe(260);
        assert Math.abs(same.quantile(0.99) - 497.5) < 1e-9 : "estimate spreads the bucket evenly: 250 + 250 x 0.99";
        assert Math.abs(same.quantile(0.5) - 375) < 1e-9;

        // Realistic sample: the estimate always lands in the same bucket as the true value.
        java.util.Random r = new java.util.Random(54);
        double[] xs = new double[20000];
        BucketHistogram a = new BucketHistogram(def), b = new BucketHistogram(def), all = new BucketHistogram(def);
        for (int i = 0; i < xs.length; i++) {
            xs[i] = 80 * Math.exp(0.6 * r.nextGaussian());
            (i % 3 == 0 ? a : b).observe(xs[i]); all.observe(xs[i]);
        }
        double trueP99 = exactQuantileNearestRank(xs, 0.99), est = all.quantile(0.99);
        int bucket = Arrays.binarySearch(def, trueP99); if (bucket < 0) bucket = -bucket - 1;
        double lo = bucket == 0 ? 0 : def[bucket - 1], hi = def[bucket];
        assert est >= lo && est <= hi : "estimate " + est + " outside [" + lo + ", " + hi + "]";
        assert Math.abs(est - trueP99) <= hi - lo : "error is bounded by the bucket width";

        // Merging pods = adding bucket counts; identical to one histogram of all the data.
        BucketHistogram merged = a.merge(b);
        assert Arrays.equals(merged.counts, all.counts) && merged.quantile(0.99) == all.quantile(0.99);
        try { a.merge(new BucketHistogram(1, 2, 3)); assert false : "different bounds must not merge"; }
        catch (IllegalArgumentException expected) { }

        // Rank in the +Inf bucket: the answer is capped at the highest finite bound.
        BucketHistogram slow = new BucketHistogram(def);
        for (int i = 0; i < 100; i++) slow.observe(i < 95 ? 50 : 60000);
        assert slow.quantile(0.99) == 10000 : "cannot see past the last finite bucket";

        // An SLO boundary at 300 ms makes "fraction under 300 ms" exact; without it, a guess.
        double[] withSlo = {5, 10, 25, 50, 100, 250, 300, 500, 1000, 2500, 5000, 10000};
        BucketHistogram s = new BucketHistogram(withSlo);
        long under = 0;
        for (double x : xs) { s.observe(x); if (x <= 300) under++; }
        double exact = (double) under / xs.length;
        assert s.fractionAtMost(300) == exact : "boundary at 300 ms gives the exact ratio";
        double guess = all.fractionAtMost(300);
        assert guess != exact && Math.abs(guess - exact) < 0.05;
        System.out.printf("BucketHistogram: OK (true p99 %.1f ms, histogram_quantile %.1f ms in bucket (%.0f, %.0f]; under 300 ms exact %.4f, guessed %.4f)%n",
                trueP99, est, lo, hi, exact, guess);
    }
}
