import java.util.*;

/**
 * Exact dense retrieval from page 53 (#dense): L2-normalise every vector once, then cosine similarity is a plain
 * dot product, and the top k come from a min-heap of size k in O(n log k). Shows why an unnormalised inner
 * product favours long vectors, and that a zero vector has no direction (pgvector does not index it for cosine).
 */
public class CosineTopK {
    record Hit(int id, double score) {}

    static float[] normalize(float[] v) {
        double s = 0; for (float x : v) s += x * x;
        double n = Math.sqrt(s);
        if (n == 0) throw new IllegalArgumentException("zero vector has no direction");
        float[] out = new float[v.length];
        for (int i = 0; i < v.length; i++) out[i] = (float) (v[i] / n);
        return out;
    }
    static double dot(float[] a, float[] b) {
        if (a.length != b.length) throw new IllegalArgumentException("dimensions differ: " + a.length + " vs " + b.length);
        double s = 0; for (int i = 0; i < a.length; i++) s += a[i] * b[i];
        return s;
    }
    static double cosine(float[] a, float[] b) { return dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b)); }

    /** vectors must already be normalised; the query is normalised here. */
    static List<Hit> topK(float[][] vectors, float[] query, int k) {
        float[] q = normalize(query);
        PriorityQueue<Hit> heap = new PriorityQueue<>(Comparator.comparingDouble(Hit::score).thenComparing(Hit::id, Comparator.reverseOrder()));
        for (int i = 0; i < vectors.length; i++) {
            heap.add(new Hit(i, dot(vectors[i], q)));
            if (heap.size() > k) heap.poll();                    // drop the worst of k + 1
        }
        List<Hit> out = new ArrayList<>(heap);
        out.sort(Comparator.comparingDouble(Hit::score).reversed().thenComparing(Hit::id));
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Normalised: cosine = dot product, and length is 1.
        float[] a = {3, 4, 0}, b = {4, 3, 0};
        float[] na = normalize(a), nb = normalize(b);
        assert Math.abs(dot(na, na) - 1) < 1e-6;
        assert Math.abs(dot(na, nb) - cosine(a, b)) < 1e-6 && Math.abs(cosine(a, b) - 0.96) < 1e-6;
        // Cosine ignores length; the raw inner product does not.
        float[] longB = {40, 30, 0};
        assert Math.abs(cosine(a, longB) - cosine(a, b)) < 1e-6;
        assert dot(a, longB) == 10 * dot(a, b);

        // Inner product on raw vectors lets a long, off-topic vector win.
        float[] q = {1, 0, 0};
        float[][] raw = {{0.9f, 0.1f, 0}, {5, 5, 5}};
        assert dot(raw[1], q) > dot(raw[0], q) : "long vector wins by inner product";
        assert cosine(raw[0], q) > cosine(raw[1], q) : "on-topic vector wins by cosine";

        // Heap top-k equals a full sort, on 2,000 random 64-dimensional vectors.
        Random rnd = new Random(53);
        float[][] vs = new float[2000][64];
        for (float[] v : vs) { for (int i = 0; i < v.length; i++) v[i] = (float) rnd.nextGaussian(); System.arraycopy(normalize(v), 0, v, 0, v.length); }
        float[] query = new float[64];
        for (int i = 0; i < 64; i++) query[i] = (float) rnd.nextGaussian();
        List<Hit> top = topK(vs, query, 10);
        float[] nq = normalize(query);
        List<Hit> all = new ArrayList<>();
        for (int i = 0; i < vs.length; i++) all.add(new Hit(i, dot(vs[i], nq)));
        all.sort(Comparator.comparingDouble(Hit::score).reversed().thenComparing(Hit::id));
        assert top.equals(all.subList(0, 10)) : "heap must match the sort";

        // Mixed models: different dimensions must fail loudly, not compare garbage.
        boolean threw = false;
        try { dot(new float[384], new float[1536]); } catch (IllegalArgumentException e) { threw = true; }
        assert threw;
        threw = false;
        try { normalize(new float[3]); } catch (IllegalArgumentException e) { threw = true; }
        assert threw : "a zero vector cannot be normalised";
        System.out.printf("CosineTopK: OK (cos(a, b) = %.2f; best of 2,000: id %d at %.3f)%n", cosine(a, b), top.get(0).id(), top.get(0).score());
    }
}
