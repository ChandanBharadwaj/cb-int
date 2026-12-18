import java.util.HashMap;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.Random;

/**
 * Count-Min Sketch: approximate "how many times have I seen x?" in fixed memory.
 * d rows of w counters. An estimate is never too low; it can be too high.
 */
public class CountMinSketch {
    private final long[][] table;   // d rows, w counters each
    private final int d, w;
    private long total;             // N: everything added so far

    /** Error at most epsilon * N, except with probability delta. */
    public CountMinSketch(double epsilon, double delta) {
        this.w = (int) Math.ceil(Math.E / epsilon);        // wider rows   = smaller error
        this.d = (int) Math.ceil(Math.log(1 / delta));     // more rows    = fewer unlucky answers
        this.table = new long[d][w];
    }

    public void add(String item, long count) {
        long h = hash64(item);
        int h1 = (int) h, h2 = (int) (h >>> 32) | 1;
        for (int row = 0; row < d; row++)
            table[row][Math.floorMod(h1 + row * h2, w)] += count;   // one counter per row
        total += count;
    }

    /** The smallest of the item's d counters: the one polluted least by other items. */
    public long estimate(String item) {
        long h = hash64(item);
        int h1 = (int) h, h2 = (int) (h >>> 32) | 1;
        long min = Long.MAX_VALUE;
        for (int row = 0; row < d; row++)
            min = Math.min(min, table[row][Math.floorMod(h1 + row * h2, w)]);
        return min;
    }

    public long total() { return total; }
    public int width() { return w; }
    public int depth() { return d; }

    /** Heavy hitters: the sketch scores every item, a small min-heap remembers the k best. */
    public static final class TopK {
        private final CountMinSketch sketch;
        private final int k;
        private final Map<String, Long> best = new HashMap<>();               // candidate -> estimate
        private final PriorityQueue<String> heap =                            // weakest candidate on top
                new PriorityQueue<>((a, b) -> Long.compare(est(a), est(b)));
        private long est(String s) { return best.get(s); }

        public TopK(int k, CountMinSketch sketch) { this.k = k; this.sketch = sketch; }

        public void offer(String item) {
            sketch.add(item, 1);
            long e = sketch.estimate(item);
            if (best.containsKey(item)) {               // already a candidate: refresh its score
                heap.remove(item); best.put(item, e); heap.add(item);
            } else if (best.size() < k) {
                best.put(item, e); heap.add(item);
            } else if (e > est(heap.peek())) {          // beats the weakest candidate: swap them
                best.remove(heap.poll());
                best.put(item, e); heap.add(item);
            }
        }
        public Map<String, Long> top() { return best; }
    }

    static long hash64(String s) {
        long h = 0xcbf29ce484222325L;
        for (int i = 0; i < s.length(); i++) { h ^= s.charAt(i); h *= 0x100000001b3L; }
        h ^= h >>> 33; h *= 0xff51afd7ed558ccdL;
        h ^= h >>> 33; h *= 0xc4ceb9fe1a85ec53L;
        return h ^ (h >>> 33);
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        double epsilon = 0.001, delta = 0.01;
        CountMinSketch cms = new CountMinSketch(epsilon, delta);
        assert cms.width() == 2719 && cms.depth() == 5;
        TopK top = new TopK(5, cms);

        // A skewed stream: query number r is about 1/r as popular as query number 1.
        Random rnd = new Random(42);
        int distinct = 20_000, n = 200_000;
        double[] cdf = new double[distinct];
        double sum = 0;
        for (int r = 0; r < distinct; r++) { sum += 1.0 / (r + 1); cdf[r] = sum; }
        Map<String, Long> truth = new HashMap<>();
        for (int i = 0; i < n; i++) {
            double u = rnd.nextDouble() * sum;
            int lo = 0, hi = distinct - 1;
            while (lo < hi) { int mid = (lo + hi) >>> 1; if (cdf[mid] < u) lo = mid + 1; else hi = mid; }
            String q = "query-" + lo;
            truth.merge(q, 1L, Long::sum);
            top.offer(q);
        }
        assert cms.total() == n;

        long bound = (long) (epsilon * n);       // 200 for this stream
        int overBound = 0;
        for (var e : truth.entrySet()) {
            long est = cms.estimate(e.getKey());
            assert est >= e.getValue() : "a Count-Min Sketch never under-counts";
            if (est - e.getValue() > bound) overBound++;
        }
        assert overBound <= delta * truth.size() : overBound + " items broke the error bound";
        assert cms.estimate("never-seen") <= bound;

        for (int r = 0; r < 5; r++) assert top.top().containsKey("query-" + r) : "missed heavy hitter " + r;
        System.out.println("CountMinSketch: OK (top 5 = " + top.top() + ", items over bound: " + overBound + ")");
    }
}
