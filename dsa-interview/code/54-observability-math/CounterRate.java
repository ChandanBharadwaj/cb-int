import java.util.ArrayList;
import java.util.List;

/**
 * Prometheus-style increase(), rate() and irate() over scraped samples of a counter, following
 * extrapolatedRate and instantValue in promql/functions.go (classic float samples, no start timestamps):
 * 1. delta = last - first, plus the value before every drop (a drop means the counter restarted from 0);
 * 2. extrapolate to the window edges if the first/last sample is within 1.1 average intervals of them,
 *    else by half an interval; never extrapolate the start below the counter's zero point;
 * 3. rate = increase / window seconds. irate uses only the last two samples.
 * The window (end - range, end] is open on the left, as in Prometheus 3.
 */
public class CounterRate {
    record Sample(double t, double v) { }

    static List<Sample> inWindow(List<Sample> all, double end, double range) {
        List<Sample> out = new ArrayList<>();
        for (Sample s : all) if (s.t() > end - range && s.t() <= end) out.add(s);
        return out;
    }

    /** Returns NaN when fewer than two samples fall in the window (Prometheus returns no value). */
    static double increase(List<Sample> all, double end, double range) {
        List<Sample> s = inWindow(all, end, range);
        if (s.size() < 2) return Double.NaN;
        Sample first = s.get(0), last = s.get(s.size() - 1);
        double result = last.v() - first.v();
        for (int i = 1; i < s.size(); i++) if (s.get(i).v() < s.get(i - 1).v()) result += s.get(i - 1).v();   // reset

        double toStart = first.t() - (end - range), toEnd = end - last.t();
        double sampled = last.t() - first.t(), avg = sampled / (s.size() - 1), threshold = avg * 1.1;
        if (toStart >= threshold) toStart = avg / 2;
        if (result > 0 && first.v() >= 0) {
            double toZero = sampled * (first.v() / result);   // where the line through the samples hits 0
            if (toZero < toStart) toStart = toZero;
        }
        if (toEnd >= threshold) toEnd = avg / 2;
        return result * (sampled + toStart + toEnd) / sampled;
    }

    static double rate(List<Sample> all, double end, double range) { return increase(all, end, range) / range; }

    static double irate(List<Sample> all, double end, double range) {
        List<Sample> s = inWindow(all, end, range);
        if (s.size() < 2) return Double.NaN;
        Sample a = s.get(s.size() - 2), b = s.get(s.size() - 1);
        double d = b.v() < a.v() ? b.v() : b.v() - a.v();       // after a reset, count from 0
        return d / (b.t() - a.t());
    }

    /** Scrape a counter that grows by `perSecond`, restarting from 0 at `resetAt`. */
    static List<Sample> scrape(double perSecond, double from, double to, double every, double resetAt) {
        List<Sample> out = new ArrayList<>();
        for (double t = from; t <= to + 1e-9; t += every) {
            double v = t < resetAt ? perSecond * t : perSecond * (t - resetAt);
            out.add(new Sample(t, Math.floor(v)));
        }
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1 request per second, scraped every 15 s, window [1m] ending on a scrape: (540, 600] holds 555..600.
        List<Sample> steady = scrape(1, 0, 900, 15, Double.MAX_VALUE);
        assert inWindow(steady, 600, 60).size() == 4;
        assert Math.abs(increase(steady, 600, 60) - 60) < 1e-9 : "45 seen, extrapolated by 15 s to 60";
        assert Math.abs(rate(steady, 600, 60) - 1) < 1e-9;
        // Window ending between scrapes: still about 1/s, and increase is not a whole number.
        double inc = increase(steady, 607, 60);
        assert Math.abs(inc - 60) < 1e-9 && Math.abs(rate(steady, 607, 60) - 1) < 1e-9;

        // Integer counter, non-integer increase: 10 events in a window that misses part of them.
        List<Sample> ints = List.of(new Sample(10, 100), new Sample(25, 103), new Sample(40, 106), new Sample(55, 110));
        double i2 = increase(ints, 60, 60);
        assert i2 != Math.rint(i2) : "extrapolation gives fractions, got " + i2;
        assert Math.abs(i2 - 10 * 60.0 / 45) < 1e-9 : "10 seen over 45 s, scaled to 60 s";

        // Counter reset (pod restart): 100, 110, 120, then 5, 15. True increase 10 + 10 + 5 + 10 = 35.
        List<Sample> reset = List.of(new Sample(15, 100), new Sample(30, 110), new Sample(45, 120), new Sample(60, 5), new Sample(75, 15));
        assert Math.abs(increase(reset, 75, 75) - 35 * 75 / 60.0) < 1e-9 : "35 over 60 s sampled, extrapolated to 75 s";
        assert irate(reset, 60, 60) == 5 / 15.0 : "irate across the reset counts from 0";
        assert irate(reset, 75, 75) == 10 / 15.0;
        // Without reset handling, the naive last - first would be negative.
        assert 15 - 100 < 0;

        // A new series that starts inside the window: do not extrapolate below zero.
        List<Sample> fresh = List.of(new Sample(50, 2), new Sample(65, 17), new Sample(80, 32), new Sample(95, 47));
        double f = increase(fresh, 100, 60);
        // seen 45 over 45 s; start extrapolation limited to 2 s (zero point), end by 5 s: 45 x 52 / 45 = 52.
        assert Math.abs(f - 52) < 1e-9 : "zero-point clamp, got " + f;

        // Too short a window: one sample, no answer. This is why range >= 4 x scrape interval is the rule.
        assert Double.isNaN(rate(steady, 600, 15)) : "[15s] at 15 s scrapes holds one sample";
        assert !Double.isNaN(rate(steady, 600, 30));

        // A missed scrape: the gap is bridged, the rate stays right.
        List<Sample> gap = new ArrayList<>(steady);
        gap.removeIf(s -> s.t() == 585);
        assert Math.abs(rate(gap, 600, 60) - 1) < 1e-9;
        System.out.printf("CounterRate: OK (steady 1/s -> rate %.3f; reset case increase %.2f; fresh series %.1f; ints %.2f)%n",
                rate(steady, 600, 60), increase(reset, 75, 75), f, i2);
    }
}
