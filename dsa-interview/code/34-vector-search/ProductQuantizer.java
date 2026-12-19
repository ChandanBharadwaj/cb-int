import java.util.Arrays;
import java.util.Comparator;
import java.util.HashSet;
import java.util.Random;
import java.util.Set;

/**
 * Product quantization: cut each vector into m chunks, and store for each chunk only the
 * id (one byte) of the nearest of 256 learned centres. 32 floats (128 bytes) become 8 bytes.
 * Distances are then estimated from a small lookup table, without rebuilding the vector.
 */
public class ProductQuantizer {
    static final int KS = 256;            // centres per chunk: an id fits in one byte
    private final int m, sub;             // m chunks of `sub` dimensions each
    private final float[][][] codebooks;  // codebooks[chunk][centre id] = a centre of `sub` numbers

    /** Learn one codebook per chunk by running k-means on that chunk of the training vectors. */
    public ProductQuantizer(float[][] training, int m, int iterations, long seed) {
        this.m = m;
        this.sub = training[0].length / m;
        this.codebooks = new float[m][][];
        for (int j = 0; j < m; j++) {
            float[][] chunk = new float[training.length][];
            for (int i = 0; i < training.length; i++) chunk[i] = Arrays.copyOfRange(training[i], j * sub, (j + 1) * sub);
            codebooks[j] = kMeans(chunk, KS, iterations, seed + j);
        }
    }

    /** Compress: for each chunk, the id of its nearest centre. */
    public byte[] encode(float[] v) {
        byte[] code = new byte[m];
        for (int j = 0; j < m; j++) {
            int best = 0;
            double bestD = Double.MAX_VALUE;
            for (int c = 0; c < KS; c++) {
                double d = l2(codebooks[j][c], 0, v, j * sub, sub);
                if (d < bestD) { bestD = d; best = c; }
            }
            code[j] = (byte) best;
        }
        return code;
    }

    /** Once per query: squared distance from each query chunk to each of that chunk's 256 centres. */
    public double[][] distanceTable(float[] q) {
        double[][] table = new double[m][KS];
        for (int j = 0; j < m; j++)
            for (int c = 0; c < KS; c++) table[j][c] = l2(codebooks[j][c], 0, q, j * sub, sub);
        return table;
    }

    /** Estimated squared distance from the query to a stored code: m table lookups and m additions. */
    public static double approxDistance(double[][] table, byte[] code) {
        double sum = 0;
        for (int j = 0; j < code.length; j++) sum += table[j][code[j] & 0xff];   // & 0xff: a Java byte is signed
        return sum;
    }

    static double l2(float[] a, int ao, float[] b, int bo, int len) {
        double s = 0;
        for (int i = 0; i < len; i++) { double x = a[ao + i] - b[bo + i]; s += x * x; }
        return s;
    }

    static float[][] kMeans(float[][] pts, int k, int iterations, long seed) {
        Random rnd = new Random(seed);
        int d = pts[0].length;
        float[][] centres = new float[k][];
        for (int c = 0; c < k; c++) centres[c] = pts[rnd.nextInt(pts.length)].clone();
        for (int it = 0; it < iterations; it++) {
            double[][] sum = new double[k][d];
            int[] count = new int[k];
            for (float[] p : pts) {
                int best = 0;
                double bestD = Double.MAX_VALUE;
                for (int c = 0; c < k; c++) { double dist = l2(centres[c], 0, p, 0, d); if (dist < bestD) { bestD = dist; best = c; } }
                count[best]++;
                for (int i = 0; i < d; i++) sum[best][i] += p[i];
            }
            for (int c = 0; c < k; c++)
                if (count[c] > 0) for (int i = 0; i < d; i++) centres[c][i] = (float) (sum[c][i] / count[c]);
        }
        return centres;
    }

    // ---- test data (used only by the harness below) ----
    /** Ids sorted by the given score, smallest first, cut to `limit`. */
    static int[] topBy(int n, int limit, java.util.function.IntToDoubleFunction score) {
        Integer[] ids = new Integer[n];
        for (int i = 0; i < n; i++) ids[i] = i;
        Arrays.sort(ids, Comparator.comparingDouble(score::applyAsDouble));
        return Arrays.stream(ids).limit(limit).mapToInt(Integer::intValue).toArray();
    }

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
        int n = 5000, d = 32, m = 8, k = 10, nq = 50;
        float[][] all = clustered(n + nq, d, 50, rnd);
        float[][] data = Arrays.copyOfRange(all, 0, n);
        ProductQuantizer pq = new ProductQuantizer(data, m, 8, 1);

        byte[][] codes = new byte[n][];
        for (int i = 0; i < n; i++) codes[i] = pq.encode(data[i]);
        assert codes[0].length == 8 && d * Float.BYTES / codes[0].length == 16 : "128 bytes -> 8 bytes is 16x smaller";

        int hitRaw = 0, hitRerank = 0;
        double relError = 0;
        for (int qi = 0; qi < nq; qi++) {
            float[] q = all[n + qi];
            double[][] table = pq.distanceTable(q);
            int[] truth = topBy(n, k, id -> l2(data[id], 0, q, 0, d));
            Set<Integer> truthSet = new HashSet<>();
            for (int id : truth) truthSet.add(id);

            int[] shortlist = topBy(n, 100, id -> approxDistance(table, codes[id]));          // compressed codes only
            for (int i = 0; i < k; i++) if (truthSet.contains(shortlist[i])) hitRaw++;
            int[] reranked = topBy(100, k, i -> l2(data[shortlist[i]], 0, q, 0, d));          // full vectors, 100 of them
            for (int i : reranked) if (truthSet.contains(shortlist[i])) hitRerank++;

            double exact = l2(data[truth[0]], 0, q, 0, d);
            relError += Math.abs(approxDistance(table, codes[truth[0]]) - exact) / exact / nq;
        }
        double raw = (double) hitRaw / (k * nq), reranked = (double) hitRerank / (k * nq);
        assert raw > 0.5 : "the estimate alone ranks most true neighbours in the top 10, got " + raw;
        assert raw < 1.0 : "but not all: 8 bytes cannot hold 128 bytes of detail";
        assert reranked > 0.95 : "re-ranking a shortlist of 100 with full vectors repairs it, got " + reranked;
        assert relError < 0.5 : "estimated distances stay near the true ones, got " + relError;

        System.out.printf("ProductQuantizer: OK (16x smaller; recall@10 from codes %.2f, after re-ranking 100 %.2f; distance error %.0f%%)%n",
                raw, reranked, relError * 100);
    }
}
