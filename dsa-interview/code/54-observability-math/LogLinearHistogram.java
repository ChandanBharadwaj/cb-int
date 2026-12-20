import java.util.Arrays;

/**
 * A log-linear histogram in the style of HdrHistogram: values below M = 2^k are counted exactly; above,
 * each power-of-two range is split into M/2 equal sub-buckets, so a bucket is never wider than
 * 1 / (M/2) of its lowest value. Choosing M/2 >= 10^digits gives "digits significant digits":
 * the midpoint reported for a bucket is within 10^-digits (relative) of every value in it.
 * Buckets are fixed by (digits, max value), so two histograms merge by adding counts.
 */
public class LogLinearHistogram {
    final int digits, m, half, shiftBase;   // m = sub-bucket count (power of two)
    final long[] counts;
    long total;

    LogLinearHistogram(int digits, long maxValue) {
        if (digits < 0 || digits > 5) throw new IllegalArgumentException("digits 0..5");
        this.digits = digits;
        int k = 1; while ((1 << k) < 2 * (int) Math.pow(10, digits)) k++;
        this.m = 1 << k; this.half = m / 2; this.shiftBase = k - 1;
        this.counts = new long[index(maxValue) + 1];
    }

    /** Bucket index of a value v >= 0. */
    int index(long v) {
        if (v < 0) throw new IllegalArgumentException("negative");
        if (v < m) return (int) v;
        int e = (63 - Long.numberOfLeadingZeros(v)) - shiftBase;      // v >> e lands in [half, m)
        return m + (e - 1) * half + (int) ((v >> e) - half);
    }

    long lowest(int idx) {
        if (idx < m) return idx;
        int e = (idx - m) / half + 1, sub = (idx - m) % half + half;
        return (long) sub << e;
    }

    long width(int idx) { return idx < m ? 1 : 1L << ((idx - m) / half + 1); }

    /** The value we report for a bucket: its midpoint (exact for the unit-wide buckets). */
    double representative(int idx) { return idx < m ? idx : lowest(idx) + (width(idx) - 1) / 2.0; }

    void record(long v) { counts[index(v)]++; total++; }

    LogLinearHistogram merge(LogLinearHistogram o) {
        if (o.digits != digits || o.counts.length != counts.length) throw new IllegalArgumentException("layouts differ");
        LogLinearHistogram r = new LogLinearHistogram(digits, lowest(counts.length - 1));
        for (int i = 0; i < counts.length; i++) r.counts[i] = counts[i] + o.counts[i];
        r.total = total + o.total;
        return r;
    }

    /** Nearest-rank percentile, reported as the bucket's representative value. */
    double percentile(double p) {
        long rank = Math.max(1, (long) Math.ceil(p * total)), run = 0;
        for (int i = 0; i < counts.length; i++) { run += counts[i]; if (run >= rank) return representative(i); }
        return Double.NaN;
    }

    int nonEmptyBuckets() { int n = 0; for (long c : counts) if (c > 0) n++; return n; }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        long hourMicros = 3_600_000_000L;

        for (int d = 1; d <= 3; d++) {
            LogLinearHistogram h = new LogLinearHistogram(d, hourMicros);
            double bound = Math.pow(10, -d);
            assert h.half >= Math.pow(10, d) : "enough sub-buckets for " + d + " digits";
            // Every value maps to a bucket whose representative is within the bound.
            java.util.Random r = new java.util.Random(d);
            for (int i = 0; i < 200_000; i++) {
                long v = (long) Math.exp(r.nextDouble() * Math.log(hourMicros));   // log-uniform, 1 us .. 1 h
                int idx = h.index(v);
                assert v >= h.lowest(idx) && v < h.lowest(idx) + h.width(idx) : "v outside its bucket";
                assert Math.abs(h.representative(idx) - v) <= bound * Math.max(v, 1) : "relative error too big";
            }
            // Indexes are contiguous: the next bucket starts where this one ends.
            for (int i = 0; i + 1 < h.counts.length; i++) assert h.lowest(i) + h.width(i) == h.lowest(i + 1);
        }

        // Percentiles of a latency sample, against the exact answer.
        LogLinearHistogram a = new LogLinearHistogram(2, hourMicros), b = new LogLinearHistogram(2, hourMicros);
        java.util.Random r = new java.util.Random(54);
        long[] xs = new long[100_000];
        for (int i = 0; i < xs.length; i++) {
            xs[i] = (long) (40_000 * Math.exp(0.7 * r.nextGaussian())) + (r.nextDouble() < 0.02 ? 900_000 : 0);
            (i % 2 == 0 ? a : b).record(xs[i]);
        }
        LogLinearHistogram all = a.merge(b);
        long[] sorted = xs.clone(); Arrays.sort(sorted);
        for (double p : new double[]{0.5, 0.9, 0.99, 0.999}) {
            long exact = sorted[(int) Math.ceil(p * sorted.length) - 1];
            double est = all.percentile(p);
            assert Math.abs(est - exact) <= 0.01 * exact : "p" + p + " " + est + " vs " + exact;
        }
        assert all.total == xs.length;
        System.out.printf("LogLinearHistogram: OK (2 digits: %d buckets cover 1 us..1 h, %d used; p99 %.0f us vs exact %d)%n",
                all.counts.length, all.nonEmptyBuckets(), all.percentile(0.99), sorted[(int) Math.ceil(0.99 * sorted.length) - 1]);
    }
}
