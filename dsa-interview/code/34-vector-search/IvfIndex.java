import java.util.*;

/**
 * IVF (inverted file) index: group the vectors into nlist clusters with k-means,
 * then answer a query by scanning only the nprobe clusters whose centres are nearest to it.
 */
public class IvfIndex {
    private final float[][] data;
    private final float[][] centroids;   // one centre per cluster
    private final int[][] lists;         // lists[c] = ids of the vectors that belong to cluster c
    public int scanned;                  // vectors compared by the last search, for the demo

    public IvfIndex(float[][] data, int nlist, int iterations, long seed) {
        this.data = data;
        this.centroids = kMeans(data, nlist, iterations, seed);
        List<List<Integer>> tmp = new ArrayList<>();
        for (int c = 0; c < nlist; c++) tmp.add(new ArrayList<>());
        for (int id = 0; id < data.length; id++) tmp.get(nearest(centroids, data[id])).add(id);
        lists = new int[nlist][];
        for (int c = 0; c < nlist; c++) lists[c] = tmp.get(c).stream().mapToInt(Integer::intValue).toArray();
    }

    /** Lloyd's k-means: assign each point to its nearest centre, move each centre to the mean of its points, repeat. */
    static float[][] kMeans(float[][] pts, int k, int iterations, long seed) {
        Random rnd = new Random(seed);
        int d = pts[0].length;
        float[][] centres = new float[k][];
        Set<Integer> picked = new HashSet<>();
        while (picked.size() < k) picked.add(rnd.nextInt(pts.length));      // start from k distinct data points
        int ci = 0;
        for (int id : picked) centres[ci++] = pts[id].clone();
        for (int it = 0; it < iterations; it++) {
            double[][] sum = new double[k][d];
            int[] count = new int[k];
            for (float[] p : pts) {
                int c = nearest(centres, p);
                count[c]++;
                for (int j = 0; j < d; j++) sum[c][j] += p[j];
            }
            for (int c = 0; c < k; c++) {
                if (count[c] == 0) continue;                                // empty cluster: leave its centre where it is
                for (int j = 0; j < d; j++) centres[c][j] = (float) (sum[c][j] / count[c]);
            }
        }
        return centres;
    }

    static int nearest(float[][] centres, float[] p) {
        int best = 0;
        double bestD = Double.MAX_VALUE;
        for (int c = 0; c < centres.length; c++) {
            double d = l2(centres[c], p);
            if (d < bestD) { bestD = d; best = c; }
        }
        return best;
    }

    static double l2(float[] a, float[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) { double x = a[i] - b[i]; s += x * x; }
        return s;
    }

    /** k nearest ids among the nprobe clusters closest to the query. */
    public int[] search(float[] q, int k, int nprobe) {
        Integer[] order = new Integer[centroids.length];
        for (int c = 0; c < order.length; c++) order[c] = c;
        Arrays.sort(order, Comparator.comparingDouble(c -> l2(centroids[c], q)));   // nlist comparisons
        List<Integer> candidates = new ArrayList<>();
        for (int p = 0; p < Math.min(nprobe, order.length); p++)
            for (int id : lists[order[p]]) candidates.add(id);
        scanned = candidates.size();
        candidates.sort(Comparator.comparingDouble(id -> l2(data[id], q)));          // exact distance, but only for candidates
        return candidates.stream().limit(k).mapToInt(Integer::intValue).toArray();
    }

    // ---- test data (used only by the harness below) ----
    /** Fraction of the true top-k that the approximate answer also contains. */
    static double recall(int[] truth, int[] got) {
        Set<Integer> t = new HashSet<>();
        for (int id : truth) t.add(id);
        int hit = 0;
        for (int id : got) if (t.contains(id)) hit++;
        return (double) hit / truth.length;
    }

    /** The exact answer, to measure against: sort all n ids by distance. */
    static int[] bruteForce(float[][] data, float[] q, int k) {
        Integer[] ids = new Integer[data.length];
        for (int i = 0; i < ids.length; i++) ids[i] = i;
        Arrays.sort(ids, Comparator.comparingDouble(id -> l2(data[id], q)));
        return Arrays.stream(ids).limit(k).mapToInt(Integer::intValue).toArray();
    }

    /** Test data shaped like real embeddings: points scattered around a number of topic centres. */
    static float[][] clustered(int n, int d, int topics, Random rnd) {
        float[][] centres = new float[topics][d], v = new float[n][d];
        for (float[] c : centres) for (int i = 0; i < d; i++) c[i] = (float) rnd.nextGaussian();
        for (float[] row : v) {
            float[] c = centres[rnd.nextInt(topics)];
            for (int i = 0; i < d; i++) row[i] = (float) (c[i] + 0.6 * rnd.nextGaussian());
        }
        return v;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Random rnd = new Random(34);
        int n = 4000, d = 16, nlist = 32, k = 10;
        float[][] all = clustered(n + 100, d, 50, rnd);
        float[][] data = Arrays.copyOfRange(all, 0, n), queries = Arrays.copyOfRange(all, n, n + 100);
        IvfIndex ivf = new IvfIndex(data, nlist, 10, 7);

        int total = 0;
        for (int[] list : ivf.lists) total += list.length;
        assert total == n : "every vector is in exactly one cluster";

        int[][] truth = new int[queries.length][];
        for (int i = 0; i < queries.length; i++) truth[i] = bruteForce(data, queries[i], k);

        int[] probes = { 1, 2, 4, 8, 16, 32 };
        double[] rec = new double[probes.length], frac = new double[probes.length];
        for (int p = 0; p < probes.length; p++) {
            int hits = 0;
            long scannedTotal = 0;
            for (int i = 0; i < queries.length; i++) {
                hits += Math.round(k * recall(truth[i], ivf.search(queries[i], k, probes[p])));
                scannedTotal += ivf.scanned;
            }
            rec[p] = (double) hits / (k * queries.length);
            frac[p] = (double) scannedTotal / ((long) n * queries.length);
            if (p > 0) assert rec[p] >= rec[p - 1] : "more clusters probed can only find more true neighbours";
        }
        assert rec[0] < 1.0 : "one cluster misses neighbours that sit across a cell border, got " + rec[0];
        assert rec[2] > 0.97 : "4 of 32 clusters should find nearly all neighbours, got " + rec[2];
        assert frac[2] < 0.20 : "while scanning under a fifth of the data, got " + frac[2];
        assert rec[5] == 1.0 && frac[5] == 1.0 : "nprobe = nlist scans everything, so it is exact";

        StringBuilder sb = new StringBuilder("IvfIndex: OK  nprobe -> recall@10 (share scanned):");
        for (int p = 0; p < probes.length; p++) sb.append(String.format("  %d -> %.2f (%.0f%%)", probes[p], rec[p], frac[p] * 100));
        System.out.println(sb);
    }
}
