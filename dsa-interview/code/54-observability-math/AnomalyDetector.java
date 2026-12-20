import java.util.ArrayDeque;

/**
 * Online statistics for alerting on "unusual" rather than "above a fixed line".
 * Welford: one pass, O(1) memory, numerically stable mean and variance (the textbook
 * E[x^2] - E[x]^2 loses every digit when the mean is large and the spread is small).
 * EWMA: s = a x + (1 - a) s, a smoothed level that forgets old data at rate a; with an EW variance it
 * gives a z-score. Seasonal: compare each hour with the same hour last week and score the difference.
 */
public class AnomalyDetector {
    /** Welford's online mean and variance. */
    static final class Welford {
        long n; double mean, m2;
        void add(double x) { n++; double d = x - mean; mean += d / n; m2 += d * (x - mean); }
        double variance() { return n > 1 ? m2 / (n - 1) : 0; }       // sample variance
        double std() { return Math.sqrt(variance()); }
    }

    /** Exponentially weighted mean and variance; z() scores a new point before it is absorbed. */
    static final class Ewma {
        final double a; double mean, var; boolean started;
        Ewma(double a) { this.a = a; }
        double z(double x) { return started && var > 0 ? (x - mean) / Math.sqrt(var) : 0; }
        void add(double x) {
            if (!started) { mean = x; started = true; return; }
            double d = x - mean;
            mean += a * d;
            var = (1 - a) * (var + a * d * d);                  // West (1979) incremental form
        }
    }

    /** z-score against the previous `w` points (rolling window). */
    static double[] rollingZ(double[] xs, int w) {
        double[] z = new double[xs.length];
        ArrayDeque<Double> win = new ArrayDeque<>();
        for (int i = 0; i < xs.length; i++) {
            if (win.size() == w) {
                Welford s = new Welford(); for (double v : win) s.add(v);
                z[i] = s.std() > 0 ? (xs[i] - s.mean) / s.std() : 0;
                win.removeFirst();
            }
            win.addLast(xs[i]);
        }
        return z;
    }

    /** Seasonal: residual r = x[t] - x[t - period], scored against the residuals of the previous `w` hours. */
    static double[] seasonalZ(double[] xs, int period, int w) {
        double[] r = new double[xs.length];
        for (int i = period; i < xs.length; i++) r[i] = xs[i] - xs[i - period];
        double[] z = rollingZ(java.util.Arrays.copyOfRange(r, period, r.length), w);
        double[] out = new double[xs.length];
        System.arraycopy(z, 0, out, period, z.length);
        return out;
    }

    /** Four weeks of hourly requests/s: a daily cycle (busy at 14:00, quiet at 02:00), noise, one bad hour. */
    static double[] traffic(long seed, int badHour, double badFactor) {
        java.util.Random r = new java.util.Random(seed);
        double[] xs = new double[28 * 24];
        for (int t = 0; t < xs.length; t++) {
            double daily = 600 + 450 * Math.cos(2 * Math.PI * ((t % 24) - 14) / 24.0);
            xs[t] = daily * (1 + 0.04 * r.nextGaussian());
            if (t == badHour) xs[t] *= badFactor;
        }
        return xs;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Welford matches the two-pass answer, and survives a huge offset where the naive formula fails.
        double[] xs = {1e9 + 4, 1e9 + 7, 1e9 + 13, 1e9 + 16};
        Welford w = new Welford(); double sum = 0, sumSq = 0;
        for (double x : xs) { w.add(x); sum += x; sumSq += x * x; }
        double twoPass = 0, mean = sum / xs.length;
        for (double x : xs) twoPass += (x - mean) * (x - mean);
        twoPass /= xs.length - 1;
        assert Math.abs(w.variance() - 30) < 1e-6 && Math.abs(twoPass - 30) < 1e-6 : "variance of 4, 7, 13, 16 is 30";
        double naive = (sumSq - sum * sum / xs.length) / (xs.length - 1);
        assert Math.abs(naive - 30) > 1 : "E[x^2] - E[x]^2 cancels catastrophically, got " + naive;

        // EWMA: a step from 100 to 200 is absorbed geometrically; the first point after the step scores high.
        Ewma e = new Ewma(0.1);
        java.util.Random r = new java.util.Random(1);
        for (int i = 0; i < 200; i++) e.add(100 + r.nextGaussian());
        assert Math.abs(e.mean - 100) < 1 && e.z(200) > 20 : "step is far outside the band";
        for (int i = 0; i < 50; i++) e.add(200);
        assert Math.abs(e.mean - 200) < 100 * Math.pow(0.9, 50) + 1e-6 : "level converges as (1 - a)^n";

        // Seasonal traffic with one hour at 55% of normal at 14:00 on day 25.
        int bad = 25 * 24 + 14;
        double[] tr = traffic(54, bad, 0.55);
        // Static threshold "page if below 400 req/s": pages every night, never sees the afternoon drop.
        int staticNight = 0; boolean staticCaught = false;
        for (int t = 0; t < tr.length; t++) if (tr[t] < 400) { if (t == bad) staticCaught = true; else staticNight++; }
        assert staticNight >= 27 * 4 && !staticCaught : "static line: " + staticNight + " false pages";
        // Seasonal z-score against the same hour one week earlier, 4 sigma: catches it, few false alarms.
        double[] sz = seasonalZ(tr, 168, 72);
        int falsePos = 0;
        for (int t = 0; t < tr.length; t++) if (Math.abs(sz[t]) > 4 && t != bad && t != bad + 168) falsePos++;
        assert sz[bad] < -4 : "seasonal detector must flag the drop, z = " + sz[bad];
        assert falsePos <= 2 : falsePos + " seasonal false alarms";
        // Rolling z-score on the raw series (24 h window) cannot tell 14:00-low from 02:00-normal.
        double[] rz = rollingZ(tr, 24);
        assert Math.abs(rz[bad]) < 3 : "raw rolling z misses it, z = " + rz[bad];
        System.out.printf("AnomalyDetector: OK (naive variance %.1f vs 30; static line %d night pages; seasonal z %.1f, raw z %.1f, %d false)%n",
                naive, staticNight, sz[bad], rz[bad], falsePos);
    }
}
