import java.util.ArrayList;
import java.util.List;

/**
 * Error budgets and multi-window, multi-burn-rate alerts (Google SRE workbook, "Alerting on SLOs").
 * Budget over the SLO period = (1 - SLO) x valid events. Burn rate = error ratio / (1 - SLO): 1 spends the
 * budget exactly over the period. A rule fires when the burn rate is at least its factor over a long window
 * AND over a short window (1/12 of the long one), so it fires fast and stops soon after the errors stop.
 * The workbook's 30-day set: page 14.4x over 1 h (5 m), page 6x over 6 h (30 m), ticket 1x over 3 d (6 h).
 * Data is per minute: requests and errors.
 */
public class BurnRateAlerts {
    record Rule(String name, int longMin, int shortMin, double factor) { }

    static final List<Rule> WORKBOOK = List.of(
            new Rule("page 1h/5m", 60, 5, 14.4),
            new Rule("page 6h/30m", 360, 30, 6),
            new Rule("ticket 1d/2h", 1440, 120, 3),
            new Rule("ticket 3d/6h", 4320, 360, 1));

    final double slo;
    final long[] reqPrefix, errPrefix;     // prefix sums, so any window costs O(1)

    BurnRateAlerts(double slo, long[] requests, long[] errors) {
        this.slo = slo;
        reqPrefix = new long[requests.length + 1]; errPrefix = new long[errors.length + 1];
        for (int i = 0; i < requests.length; i++) { reqPrefix[i + 1] = reqPrefix[i] + requests[i]; errPrefix[i + 1] = errPrefix[i] + errors[i]; }
    }

    static double budgetMinutes(double slo, int days) { return (1 - slo) * days * 24 * 60; }

    /** Burn rate over the `window` minutes ending at minute t (inclusive). */
    double burn(int t, int window) {
        int from = Math.max(0, t + 1 - window);
        long req = reqPrefix[t + 1] - reqPrefix[from], err = errPrefix[t + 1] - errPrefix[from];
        return req == 0 ? 0 : (double) err / req / (1 - slo);
    }

    boolean fires(Rule r, int t) { return burn(t, r.longMin()) >= r.factor() - 1e-9 && burn(t, r.shortMin()) >= r.factor() - 1e-9; }   // 1e-9: float noise

    /** Minutes at which the rule's state changes: [firstFire, firstClear after it], -1 if never. */
    int[] firstFireAndClear(Rule r, int from) {
        int on = -1;
        for (int t = from; t < reqPrefix.length - 1; t++) {
            boolean f = fires(r, t);
            if (on < 0 && f) on = t;
            else if (on >= 0 && !f) return new int[]{on, t};
        }
        return new int[]{on, -1};
    }

    /** Share of the period's budget left after minute t, with the period's total traffic known. */
    double budgetLeft(int t) {
        double allowed = (1 - slo) * reqPrefix[reqPrefix.length - 1];
        return 1 - errPrefix[t + 1] / allowed;
    }

    /** 30 days of steady traffic with a baseline error ratio and one incident. */
    static BurnRateAlerts scenario(double slo, double base, double incident, int start, int minutes) {
        int n = 30 * 1440; long[] req = new long[n], err = new long[n];
        for (int t = 0; t < n; t++) {
            req[t] = 10_000;
            double ratio = t >= start && t < start + minutes ? incident : base;
            err[t] = Math.round(req[t] * ratio);
        }
        return new BurnRateAlerts(slo, req, err);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        assert Math.abs(budgetMinutes(0.999, 30) - 43.2) < 1e-9 : "99.9% over 30 days = 43.2 minutes";
        assert Math.abs(budgetMinutes(0.9999, 30) - 4.32) < 1e-9;
        // A factor f sustained for w hours spends f x w / 720 of a 30-day budget.
        for (Rule r : WORKBOOK) {
            double spent = r.factor() * r.longMin() / (30 * 1440.0);
            assert List.of(0.02, 0.05, 0.10).stream().anyMatch(x -> Math.abs(x - spent) < 1e-9) : r + " spends " + spent;
        }

        // Full outage at 99.9%: the 1 h page fires in the first minute, and stops within 5 minutes after it ends.
        int day = 1440, start = 10 * day;
        BurnRateAlerts outage = scenario(0.999, 0.0001, 1.0, start, 20);
        int[] page = outage.firstFireAndClear(WORKBOOK.get(0), 0);
        assert page[0] == start : "detects in the first minute, got " + (page[0] - start);
        assert page[1] - (start + 20) <= 5 : "short window resets the alert, cleared " + (page[1] - start - 20) + " min after";
        // Long window alone would have kept paging for most of an hour after the errors stopped.
        int t = start + 20;
        while (outage.burn(t, 60) >= 14.4) t++;
        assert t - (start + 20) > 30 : "1 h window alone stays high for " + (t - start - 20) + " min";
        assert Math.abs(outage.budgetLeft(30 * day - 1) - (1 - (20 * 10_000 + 1.0 * (30 * day - 20)) / (0.001 * 10_000 * 30 * day))) < 1e-6;

        // Slow burn: 0.2% errors (2x) for 4 days. No page; the 3-day ticket catches it after about 1.5 days.
        BurnRateAlerts slow = scenario(0.999, 0.0, 0.002, start, 4 * day);
        assert slow.firstFireAndClear(WORKBOOK.get(0), 0)[0] < 0 && slow.firstFireAndClear(WORKBOOK.get(1), 0)[0] < 0;
        assert slow.firstFireAndClear(WORKBOOK.get(2), 0)[0] < 0 : "2x is under the 3x ticket";
        int ticket = slow.firstFireAndClear(WORKBOOK.get(3), 0)[0];
        assert ticket - start == 36 * 60 - 1 : "3-day average reaches 1x after 36 h, got " + (ticket - start);
        assert Math.abs(slow.budgetLeft(30 * day - 1) - (1 - 0.002 * 4 / (0.001 * 30))) < 1e-9 : "4 days at 2x eats 27% of the budget";

        // Medium: 1% errors (10x) for 4 hours: only the 6 h page fires (10 < 14.4).
        BurnRateAlerts medium = scenario(0.999, 0.0, 0.01, start, 240);
        assert medium.firstFireAndClear(WORKBOOK.get(0), 0)[0] < 0;
        int six = medium.firstFireAndClear(WORKBOOK.get(1), 0)[0];
        assert six >= start && six - start == 215 : "6 h average reaches 6x after 216 minutes, got " + (six - start);
        List<String> summary = new ArrayList<>();
        summary.add("outage page after " + (page[0] - start + 1) + " min");
        summary.add("slow burn ticket after " + (ticket - start + 1) / 60.0 + " h");
        summary.add("10x page after " + (six - start + 1) + " min");
        System.out.println("BurnRateAlerts: OK (" + String.join("; ", summary) + ")");
    }
}
