import java.util.*;

/**
 * HNSW (hierarchical navigable small world): a graph where each vector links to a few near
 * neighbours, stacked in layers. Upper layers hold few nodes with long links, for big jumps.
 * Layer 0 holds every node. A search drops through the layers, then widens out on layer 0.
 */
public class Hnsw {
    private final int m, efConstruction;
    private final List<float[]> vectors = new ArrayList<>();
    private final List<List<List<Integer>>> links = new ArrayList<>();   // links.get(node).get(layer) = neighbour ids
    private final Random rnd;
    private int entry = -1, topLayer = -1;
    public long distanceCount;                                           // distance computations, for the demo

    public Hnsw(int m, int efConstruction, long seed) { this.m = m; this.efConstruction = efConstruction; this.rnd = new Random(seed); }

    private double dist(float[] q, int id) { distanceCount++; return l2(q, vectors.get(id)); }

    static double l2(float[] a, float[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) { double x = a[i] - b[i]; s += x * x; }
        return s;
    }

    /** One layer of the search: keep the best `ef` nodes found, always expanding the closest unexpanded one. */
    private List<Integer> searchLayer(float[] q, List<Integer> entryPoints, int ef, int layer) {
        Set<Integer> visited = new HashSet<>(entryPoints);
        PriorityQueue<double[]> toExpand = new PriorityQueue<>(Comparator.comparingDouble((double[] e) -> e[0]));   // closest first
        PriorityQueue<double[]> best = new PriorityQueue<>(Comparator.comparingDouble((double[] e) -> -e[0]));      // worst on top
        for (int ep : entryPoints) { double[] e = { dist(q, ep), ep }; toExpand.add(e); best.add(e); }
        while (!toExpand.isEmpty()) {
            double[] cur = toExpand.poll();
            if (cur[0] > best.peek()[0]) break;                 // the closest open node is worse than all we hold: stop
            for (int nb : links.get((int) cur[1]).get(layer)) {
                if (!visited.add(nb)) continue;
                double d = dist(q, nb);
                if (best.size() < ef || d < best.peek()[0]) {
                    double[] e = { d, nb };
                    toExpand.add(e); best.add(e);
                    if (best.size() > ef) best.poll();          // drop the worst
                }
            }
        }
        List<double[]> sorted = new ArrayList<>(best);
        sorted.sort(Comparator.comparingDouble(e -> e[0]));
        List<Integer> ids = new ArrayList<>();
        for (double[] e : sorted) ids.add((int) e[1]);
        return ids;                                             // nearest first
    }

    /** Pick up to `max` links for vector `base`: walk candidates nearest first, and skip one that is
     *  closer to an already chosen link than to `base`. That keeps links pointing in different directions. */
    private List<Integer> selectNeighbours(float[] base, List<Integer> candidatesNearestFirst, int max) {
        List<Integer> chosen = new ArrayList<>();
        for (int c : candidatesNearestFirst) {
            if (chosen.size() == max) break;
            double toBase = dist(base, c);
            boolean keep = true;
            for (int r : chosen) if (dist(vectors.get(c), r) < toBase) { keep = false; break; }
            if (keep) chosen.add(c);
        }
        return chosen;
    }

    public void add(float[] v) {
        int id = vectors.size();
        int layer = (int) (-Math.log(1 - rnd.nextDouble()) / Math.log(m));   // most nodes get 0, a share of 1/m get 1 or more, ...
        vectors.add(v);
        List<List<Integer>> mine = new ArrayList<>();
        for (int l = 0; l <= layer; l++) mine.add(new ArrayList<>());
        links.add(mine);
        if (entry < 0) { entry = id; topLayer = layer; return; }

        List<Integer> eps = List.of(entry);
        for (int l = topLayer; l > layer; l--) eps = searchLayer(v, eps, 1, l);            // greedy descent above my top layer
        for (int l = Math.min(layer, topLayer); l >= 0; l--) {
            List<Integer> found = searchLayer(v, eps, efConstruction, l);
            int maxLinks = l == 0 ? 2 * m : m;                                             // layer 0 is allowed twice as many
            for (int nb : selectNeighbours(v, found, m)) {
                mine.get(l).add(nb);
                List<Integer> theirs = links.get(nb).get(l);
                theirs.add(id);                                                            // links go both ways
                if (theirs.size() > maxLinks) {                                            // too many: re-select the best ones
                    float[] nv = vectors.get(nb);
                    theirs.sort(Comparator.comparingDouble(x -> dist(nv, x)));
                    List<Integer> kept = selectNeighbours(nv, new ArrayList<>(theirs), maxLinks);
                    theirs.clear(); theirs.addAll(kept);
                }
            }
            eps = found;
        }
        if (layer > topLayer) { topLayer = layer; entry = id; }
    }

    /** k nearest ids, nearest first. efSearch >= k is the width of the search on layer 0. */
    public int[] search(float[] q, int k, int efSearch) {
        List<Integer> eps = List.of(entry);
        for (int l = topLayer; l > 0; l--) eps = searchLayer(q, eps, 1, l);
        return searchLayer(q, eps, Math.max(efSearch, k), 0).stream().limit(k).mapToInt(Integer::intValue).toArray();
    }

    // ---- test data (used only by the harness below) ----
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
        int n = 5000, d = 32, k = 10, nq = 200;
        float[][] all = clustered(n + nq, d, 50, rnd);
        Hnsw index = new Hnsw(16, 100, 7);
        for (int i = 0; i < n; i++) index.add(all[i]);
        for (List<List<Integer>> node : index.links)
            for (int l = 0; l < node.size(); l++) assert node.get(l).size() <= (l == 0 ? 32 : 16) : "link limit respected";

        int[] efs = { 10, 40, 160 };
        double[] recall = new double[efs.length], work = new double[efs.length];
        for (int e = 0; e < efs.length; e++) {
            int hits = 0;
            index.distanceCount = 0;
            for (int qi = 0; qi < nq; qi++) {
                float[] q = all[n + qi];
                int[] got = index.search(q, k, efs[e]);
                Integer[] ids = new Integer[n];
                for (int i = 0; i < n; i++) ids[i] = i;
                Arrays.sort(ids, Comparator.comparingDouble(id -> l2(q, all[id])));               // brute force: the truth
                Set<Integer> truth = new HashSet<>(Arrays.asList(ids).subList(0, k));
                for (int id : got) if (truth.contains(id)) hits++;
            }
            recall[e] = (double) hits / (k * nq);
            work[e] = (double) index.distanceCount / nq;
        }
        assert recall[1] >= 0.95 : "recall@10 with efSearch = 40 should be at least 0.95, got " + recall[1];
        assert recall[2] >= recall[1] && recall[1] >= recall[0] : "a wider search never does worse here";
        assert work[2] > work[0] : "and it pays for that in distance computations";
        assert work[1] < n / 4.0 : "efSearch = 40 compares with far fewer than n vectors, got " + work[1];

        System.out.printf("Hnsw: OK  efSearch -> recall@10 (distance computations, of %d):  10 -> %.3f (%.0f)  40 -> %.3f (%.0f)  160 -> %.3f (%.0f)%n",
                n, recall[0], work[0], recall[1], work[1], recall[2], work[2]);
    }
}
