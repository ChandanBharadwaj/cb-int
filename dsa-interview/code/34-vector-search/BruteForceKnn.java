import java.util.Arrays;
import java.util.Comparator;
import java.util.PriorityQueue;
import java.util.Random;

/**
 * Exact k-nearest-neighbour search: compare the query with every stored vector.
 * Cost per query: n vectors x d numbers each. Always correct, and the yardstick for every index.
 */
public class BruteForceKnn {

    /** A distance: smaller means more similar. */
    public interface Distance { double between(float[] a, float[] b); }

    /** Squared Euclidean distance. Skipping the square root does not change the ranking. */
    public static double l2Squared(float[] a, float[] b) {
        double sum = 0;
        for (int i = 0; i < a.length; i++) { double diff = a[i] - b[i]; sum += diff * diff; }
        return sum;
    }

    public static double dot(float[] a, float[] b) {
        double sum = 0;
        for (int i = 0; i < a.length; i++) sum += a[i] * b[i];
        return sum;
    }

    /** A bigger dot product means more similar, so negate it to get "smaller is closer". */
    public static double negativeDot(float[] a, float[] b) { return -dot(a, b); }

    /** 1 - cos(angle). 0 = same direction, 1 = at right angles, 2 = opposite. */
    public static double cosineDistance(float[] a, float[] b) {
        return 1.0 - dot(a, b) / (Math.sqrt(dot(a, a)) * Math.sqrt(dot(b, b)));
    }

    /** Scale a vector to length 1, keeping its direction. */
    public static float[] normalize(float[] v) {
        double len = Math.sqrt(dot(v, v));
        float[] out = new float[v.length];
        for (int i = 0; i < v.length; i++) out[i] = (float) (v[i] / len);
        return out;
    }

    /** Ids of the k nearest vectors, nearest first. O(n * d) for distances + O(n log k) for the heap. */
    public static int[] search(float[][] data, float[] query, int k, Distance dist) {
        // Max-heap of the best k so far: the WORST of them is on top, ready to be thrown out.
        PriorityQueue<double[]> best = new PriorityQueue<>(Comparator.comparingDouble((double[] e) -> -e[0]));
        for (int id = 0; id < data.length; id++) {
            double d = dist.between(query, data[id]);
            if (best.size() < k) best.add(new double[] { d, id });
            else if (d < best.peek()[0]) { best.poll(); best.add(new double[] { d, id }); }
        }
        int[] ids = new int[best.size()];
        for (int i = ids.length - 1; i >= 0; i--) ids[i] = (int) best.poll()[1];   // worst comes out first
        return ids;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The hand-made example from the page. Dimensions: animals, food, money.
        float[][] docs = {
            { 0.9f, 0.1f, 0.0f },   // 0 kitten care guide
            { 0.8f, 0.0f, 0.1f },   // 1 dog training tips
            { 0.0f, 0.9f, 0.1f },   // 2 pasta recipe
            { 0.5f, 0.4f, 0.6f },   // 3 pet food prices
            { 0.0f, 0.0f, 0.9f },   // 4 stock market news
        };
        float[] puppy = { 0.85f, 0.05f, 0.0f };
        assert Arrays.equals(search(docs, puppy, 2, BruteForceKnn::l2Squared), new int[] { 0, 1 });
        assert Arrays.equals(search(docs, puppy, 2, BruteForceKnn::cosineDistance), new int[] { 0, 1 });
        assert Math.abs(Math.sqrt(l2Squared(puppy, docs[0])) - 0.0707) < 1e-3;

        // Length matters to the dot product, not to cosine: a long vector wins on dot alone.
        float[] loud = { 3f, 3f, 3f };
        assert negativeDot(puppy, loud) < negativeDot(puppy, docs[0]) : "dot product rewards length";
        assert cosineDistance(puppy, loud) > cosineDistance(puppy, docs[0]) : "cosine ignores length";

        // The heap must give the same answer as sorting all n distances.
        Random rnd = new Random(34);
        int n = 2000, d = 32;
        float[][] data = new float[n][d];
        for (float[] v : data) for (int i = 0; i < d; i++) v[i] = (float) rnd.nextGaussian();
        float[] q = new float[d];
        for (int i = 0; i < d; i++) q[i] = (float) rnd.nextGaussian();
        Integer[] all = new Integer[n];
        for (int i = 0; i < n; i++) all[i] = i;
        Arrays.sort(all, Comparator.comparingDouble(id -> l2Squared(q, data[id])));
        int[] top = search(data, q, 10, BruteForceKnn::l2Squared);
        for (int i = 0; i < 10; i++) assert top[i] == all[i] : "rank " + i;

        // After normalising to length 1, Euclidean, cosine and dot product give the same ranking.
        float[][] unit = new float[n][];
        for (int i = 0; i < n; i++) unit[i] = normalize(data[i]);
        float[] uq = normalize(q);
        int[] byL2 = search(unit, uq, 10, BruteForceKnn::l2Squared);
        assert Arrays.equals(byL2, search(unit, uq, 10, BruteForceKnn::cosineDistance));
        assert Arrays.equals(byL2, search(unit, uq, 10, BruteForceKnn::negativeDot));
        // ...and the identity behind it: |a - b|^2 = 2 - 2 (a . b) when both have length 1.
        assert Math.abs(l2Squared(unit[0], uq) - (2 - 2 * dot(unit[0], uq))) < 1e-5;

        assert search(docs, puppy, 99, BruteForceKnn::l2Squared).length == 5 : "k larger than n returns everything";
        System.out.println("BruteForceKnn: OK (top-10 of 2,000 matches a full sort; three metrics agree on unit vectors)");
    }
}
