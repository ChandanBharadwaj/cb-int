import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;

/**
 * Locality-sensitive hashing for cosine similarity with random hyperplanes.
 * Each hyperplane gives one bit: which side of it the vector lies on.
 * Vectors at a small angle get the same bits with high probability, so they share a bucket.
 */
public class HyperplaneLsh {
    private final float[][][] planes;                       // planes[table][bit] = a random direction
    private final List<Map<Integer, List<Integer>>> tables; // per table: bucket code -> ids
    private final List<float[]> vectors = new ArrayList<>();

    public HyperplaneLsh(int dims, int bitsPerTable, int tableCount, long seed) {
        Random rnd = new Random(seed);
        planes = new float[tableCount][bitsPerTable][dims];
        tables = new ArrayList<>();
        for (int t = 0; t < tableCount; t++) {
            tables.add(new HashMap<>());
            for (float[] plane : planes[t]) for (int i = 0; i < dims; i++) plane[i] = (float) rnd.nextGaussian();
        }
    }

    /** Bit b is 1 when the vector is on the positive side of hyperplane b (dot product >= 0). */
    static int code(float[][] tablePlanes, float[] v) {
        int code = 0;
        for (int b = 0; b < tablePlanes.length; b++) if (dot(tablePlanes[b], v) >= 0) code |= 1 << b;
        return code;
    }

    public void add(float[] v) {
        int id = vectors.size();
        vectors.add(v);
        for (int t = 0; t < planes.length; t++)
            tables.get(t).computeIfAbsent(code(planes[t], v), c -> new ArrayList<>()).add(id);
    }

    /** Every id that shares a bucket with the query in at least one table. */
    public Set<Integer> candidates(float[] q) {
        Set<Integer> out = new HashSet<>();
        for (int t = 0; t < planes.length; t++) out.addAll(tables.get(t).getOrDefault(code(planes[t], q), List.of()));
        return out;
    }

    /** Best candidate by exact cosine similarity, or -1 when every bucket was empty. */
    public int nearest(float[] q) {
        int best = -1;
        double bestSim = -2;
        for (int id : candidates(q)) {
            double sim = cosine(q, vectors.get(id));
            if (sim > bestSim) { bestSim = sim; best = id; }
        }
        return best;
    }

    static double dot(float[] a, float[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) s += a[i] * b[i];
        return s;
    }
    static double cosine(float[] a, float[] b) { return dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b)); }

    // ---- test data (used only by the harness below) ----
    static float[] gaussian(int d, Random rnd) {
        float[] v = new float[d];
        for (int i = 0; i < d; i++) v[i] = (float) rnd.nextGaussian();
        return v;
    }

    /** A copy of v with a little noise added: a near neighbour by construction. */
    static float[] nudge(float[] v, double amount, Random rnd) {
        float[] out = new float[v.length];
        for (int i = 0; i < v.length; i++) out[i] = (float) (v[i] + amount * rnd.nextGaussian());
        return out;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Random rnd = new Random(34);
        int d = 64;

        // 1. One bit agrees with probability 1 - angle / pi. Measure it with 20,000 hyperplanes.
        float[] a = gaussian(d, rnd), b = nudge(a, 0.5, rnd);
        double angle = Math.acos(cosine(a, b));
        float[][] many = new float[20000][];
        for (int i = 0; i < many.length; i++) many[i] = gaussian(d, rnd);
        int same = 0;
        for (float[] plane : many) if ((dot(plane, a) >= 0) == (dot(plane, b) >= 0)) same++;
        double measured = (double) same / many.length, predicted = 1 - angle / Math.PI;
        assert Math.abs(measured - predicted) < 0.015 : measured + " vs " + predicted;

        // 2. Index 5,000 vectors. Query with a slightly moved copy of a stored vector; its source is the true nearest.
        int n = 5000, queries = 300;
        float[][] data = new float[n][];
        for (int i = 0; i < n; i++) data[i] = gaussian(d, rnd);
        HyperplaneLsh one = new HyperplaneLsh(d, 12, 1, 1), eight = new HyperplaneLsh(d, 12, 8, 1);
        for (float[] v : data) { one.add(v); eight.add(v); }
        int hitOne = 0, hitEight = 0;
        long scannedEight = 0;
        for (int i = 0; i < queries; i++) {
            float[] q = nudge(data[i], 0.3, rnd);
            if (one.nearest(q) == i) hitOne++;
            if (eight.nearest(q) == i) hitEight++;
            scannedEight += eight.candidates(q).size();
        }
        double r1 = (double) hitOne / queries, r8 = (double) hitEight / queries, share = (double) scannedEight / queries / n;
        assert r8 > r1 : "more tables give more chances to share a bucket";
        assert r8 > 0.85 : "8 tables should find most planted neighbours, got " + r8;
        assert r1 < 0.6 : "one table of 12 bits misses often, got " + r1;
        assert share < 0.05 : "and it still looks at a small share of the data, got " + share;

        System.out.printf("HyperplaneLsh: OK (bit agreement %.3f, predicted %.3f; found with 1 table %.2f, with 8 tables %.2f, scanning %.1f%%)%n",
                measured, predicted, r1, r8, share * 100);
    }
}
