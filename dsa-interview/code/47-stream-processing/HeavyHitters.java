import java.util.*;

/**
 * Two ways to find the most frequent items of a stream with k counters, compared with exact counts.
 * Misra-Gries: never overestimates; undercounts by at most n / (k + 1).
 * Space-Saving: never underestimates; overcounts by at most the smallest counter, which is <= n / k.
 * Either way, every item seen more than n / k times (n / (k+1) for Misra-Gries) is still tracked.
 */
public class HeavyHitters {
    static final class SpaceSaving {
        final int k;
        final Map<String, long[]> slots = new HashMap<>();   // item -> {count, error}
        SpaceSaving(int k) { this.k = k; }
        void add(String item) {
            long[] c = slots.get(item);
            if (c != null) { c[0]++; return; }
            if (slots.size() < k) { slots.put(item, new long[]{1, 0}); return; }
            String victim = null; long min = Long.MAX_VALUE;           // a min-heap makes this O(log k)
            for (Map.Entry<String, long[]> e : slots.entrySet())
                if (e.getValue()[0] < min) { min = e.getValue()[0]; victim = e.getKey(); }
            slots.remove(victim);
            slots.put(item, new long[]{min + 1, min});   // inherit the victim's count: it may have been us
        }
        long minCount() { return slots.size() < k ? 0 : slots.values().stream().mapToLong(c -> c[0]).min().orElse(0); }
        List<String> top(int m) {
            List<String> items = new ArrayList<>(slots.keySet());
            items.sort((a, b) -> Long.compare(slots.get(b)[0], slots.get(a)[0]));
            return items.subList(0, Math.min(m, items.size()));
        }
    }

    static final class MisraGries {
        final int k;
        final Map<String, Long> counters = new HashMap<>();
        MisraGries(int k) { this.k = k; }
        void add(String item) {
            if (counters.containsKey(item) || counters.size() < k) { counters.merge(item, 1L, Long::sum); return; }
            // no room: this item and every tracked item each lose one (k + 1 occurrences cancelled)
            counters.replaceAll((key, v) -> v - 1);
            counters.values().removeIf(v -> v == 0);
        }
        long estimate(String item) { return counters.getOrDefault(item, 0L); }
    }

    /** Zipf-like stream: item i appears with weight 1 / (i + 1)^s. */
    static List<String> skewed(Random rnd, int n, int distinct, double s) {
        double[] cum = new double[distinct];
        double total = 0;
        for (int i = 0; i < distinct; i++) cum[i] = total += 1 / Math.pow(i + 1, s);
        List<String> out = new ArrayList<>();
        for (int j = 0; j < n; j++) {
            double r = rnd.nextDouble() * total;
            int i = 0;
            while (cum[i] < r) i++;
            out.add("p" + i);
        }
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Random rnd = new Random(2024);
        for (int trial = 0; trial < 300; trial++) {
            int k = 2 + rnd.nextInt(10), n = 1 + rnd.nextInt(2000);
            List<String> stream = skewed(rnd, n, 3 + rnd.nextInt(60), rnd.nextDouble() * 2);
            Map<String, Long> exact = new HashMap<>();
            SpaceSaving ss = new SpaceSaving(k);
            MisraGries mg = new MisraGries(k);
            for (String x : stream) { exact.merge(x, 1L, Long::sum); ss.add(x); mg.add(x); }

            assert ss.minCount() * k <= n : "smallest Space-Saving counter must be <= n / k";
            for (Map.Entry<String, long[]> e : ss.slots.entrySet()) {
                long truth = exact.get(e.getKey()), est = e.getValue()[0], err = e.getValue()[1];
                assert est >= truth && est - err <= truth : "Space-Saving bounds broken for " + e.getKey();
            }
            for (Map.Entry<String, Long> e : exact.entrySet()) {
                long truth = e.getValue(), est = mg.estimate(e.getKey());
                assert est <= truth && truth - est <= n / (k + 1) : "Misra-Gries bounds broken";
                if (truth * k > n) assert ss.slots.containsKey(e.getKey()) : "Space-Saving lost a heavy hitter";
                if (truth * (k + 1) > n) assert est > 0 : "Misra-Gries lost a heavy hitter";
            }
        }
        // skewed traffic: with 100 counters (1% of the products) the true top 5 of 100,000 events over 10,000 products are found
        List<String> stream = skewed(rnd, 100_000, 10_000, 1.2);
        Map<String, Long> exact = new HashMap<>();
        SpaceSaving ss = new SpaceSaving(100);
        for (String x : stream) { exact.merge(x, 1L, Long::sum); ss.add(x); }
        List<String> truth = new ArrayList<>(exact.keySet());
        truth.sort((a, b) -> Long.compare(exact.get(b), exact.get(a)));
        assert new HashSet<>(ss.top(5)).equals(new HashSet<>(truth.subList(0, 5))) : "top 5 differ";
        System.out.println("HeavyHitters: OK (error bounds hold on 300 streams; top 5 of 100,000 events found with 100 counters)");
    }
}
