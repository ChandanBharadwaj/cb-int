import java.util.*;

/**
 * Maximal marginal relevance (Carbonell and Goldstein, 1998), from page 53 (#mmr). Pick n of the candidates one at
 * a time; each step takes the candidate with the highest
 *     lambda x relevance(d) - (1 - lambda) x max over picked p of similarity(d, p).
 * lambda = 1 is plain relevance order; lower lambda pushes near-duplicates of what was already picked down.
 * O(n x candidates) similarity look-ups, because each candidate keeps its running max.
 */
public class Mmr {
    static List<Integer> select(double[] relevance, double[][] sim, double lambda, int n) {
        int m = relevance.length;
        double[] maxSim = new double[m];
        boolean[] taken = new boolean[m];
        List<Integer> out = new ArrayList<>();
        while (out.size() < Math.min(n, m)) {
            int best = -1; double bestV = Double.NEGATIVE_INFINITY;
            for (int i = 0; i < m; i++) {
                if (taken[i]) continue;
                double v = lambda * relevance[i] - (1 - lambda) * maxSim[i];
                if (v > bestV + 1e-12 || (Math.abs(v - bestV) <= 1e-12 && relevance[i] > relevance[best])) { bestV = v; best = i; }
            }
            taken[best] = true;
            out.add(best);
            for (int i = 0; i < m; i++) maxSim[i] = Math.max(maxSim[i], sim[i][best]);   // update running max once
        }
        return out;
    }

    static double cos(double[] a, double[] b) {
        double d = 0, na = 0, nb = 0;
        for (int i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
        return d / Math.sqrt(na * nb);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Five chunks in a 3-d toy space: 0 and 1 are near-copies (same page, two versions), 2 and 3 too.
        double[][] v = {{1, 0.1, 0}, {1, 0.12, 0}, {0.8, 0.6, 0}, {0.8, 0.62, 0}, {0.5, 0, 0.85}};
        double[] q = {1, 0.3, 0.2};
        double[] rel = new double[v.length];
        double[][] sim = new double[v.length][v.length];
        for (int i = 0; i < v.length; i++) { rel[i] = cos(q, v[i]); for (int j = 0; j < v.length; j++) sim[i][j] = cos(v[i], v[j]); }

        // lambda = 1: exactly the relevance order.
        List<Integer> byRel = new ArrayList<>(List.of(0, 1, 2, 3, 4));
        byRel.sort(Comparator.comparingDouble(i -> -rel[i]));
        assert select(rel, sim, 1.0, 5).equals(byRel) : select(rel, sim, 1.0, 5) + " vs " + byRel;

        // lambda = 0.5: the first pick is the most relevant; its near-copy is no longer second.
        List<Integer> mmr = select(rel, sim, 0.5, 3);
        int first = byRel.get(0), twin = first == 0 ? 1 : first == 1 ? 0 : first == 2 ? 3 : 2;
        assert mmr.get(0) == first;
        assert !mmr.subList(0, 2).contains(twin) : "near-duplicate must be pushed down: " + mmr;
        // ... and three picks cover three different groups ({0,1}, {2,3}, {4}).
        Set<Integer> groups = new HashSet<>();
        for (int i : mmr) groups.add(i <= 1 ? 0 : i <= 3 ? 1 : 2);
        assert groups.size() == 3 : "diverse picks: " + mmr;

        // Plain relevance would give two copies in the top 2: the duplicate costs a context slot for nothing.
        assert sim[byRel.get(0)][byRel.get(1)] > 0.99;
        System.out.println("Mmr: OK (relevance order " + byRel + ", MMR lambda=0.5 picks " + mmr + ")");
    }
}
