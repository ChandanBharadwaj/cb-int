import java.util.*;

/**
 * Join order by dynamic programming over subsets (the System R idea PostgreSQL uses below
 * geqo_threshold). Tables are bits of a mask. For every subset, keep the cheapest plan that
 * joins exactly those tables, built from the best plans of two smaller subsets.
 * Cost model (simple on purpose): every row any step produces costs 1.
 *   rows(S)  = product of table sizes in S * product of selectivities of predicates inside S
 *   cost(T)  = rows(T) for a single table (the scan)
 *   cost(S)  = min over splits S = A + B of cost(A) + cost(B) + rows(S)
 */
public class JoinOrderDP {
    final int n; final double[] card; final double[][] sel;
    JoinOrderDP(double[] card, double[][] sel) { this.n = card.length; this.card = card; this.sel = sel; }

    double rows(int set) {
        double r = 1;
        for (int i = 0; i < n; i++) if ((set >> i & 1) == 1) {
            r *= card[i];
            for (int j = i + 1; j < n; j++) if ((set >> j & 1) == 1) r *= sel[i][j];
        }
        return r;
    }

    double[] best; String[] plan;

    double solve() {
        int full = (1 << n) - 1;
        best = new double[full + 1]; plan = new String[full + 1];
        Arrays.fill(best, Double.POSITIVE_INFINITY);
        for (int i = 0; i < n; i++) { best[1 << i] = card[i]; plan[1 << i] = String.valueOf((char) ('A' + i)); }
        for (int set = 1; set <= full; set++) {
            if (Integer.bitCount(set) < 2) continue;
            double out = rows(set);
            // every way to split `set` into two non-empty halves; a < its complement avoids mirror twins
            for (int a = (set - 1) & set; a > 0; a = (a - 1) & set) {
                int b = set ^ a;
                if (a < b) continue;
                double c = best[a] + best[b] + out;
                if (c < best[set]) { best[set] = c; plan[set] = "(" + plan[a] + " JOIN " + plan[b] + ")"; }
            }
        }
        return best[full];
    }

    /** Brute force: build every bushy join tree explicitly and cost it. Exponential; n <= 6. */
    double bruteForce() {
        List<Integer> leaves = new ArrayList<>();
        for (int i = 0; i < n; i++) leaves.add(i);
        return allTrees(leaves).stream().mapToDouble(t -> t[0]).min().orElseThrow();
    }

    /** Each tree is returned as {cost}; trees over the given leaf list. */
    List<double[]> allTrees(List<Integer> leaves) {
        List<double[]> out = new ArrayList<>();
        if (leaves.size() == 1) { out.add(new double[]{card[leaves.get(0)]}); return out; }
        int m = leaves.size(), set = 0;
        for (int x : leaves) set |= 1 << x;
        double here = rows(set);
        for (int mask = 1; mask < (1 << m) - 1; mask++) {       // ordered splits: left and right both tried
            List<Integer> l = new ArrayList<>(), r = new ArrayList<>();
            for (int i = 0; i < m; i++) ((mask >> i & 1) == 1 ? l : r).add(leaves.get(i));
            for (double[] lt : allTrees(l)) for (double[] rt : allTrees(r)) out.add(new double[]{lt[0] + rt[0] + here});
        }
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Random rnd = new Random(20);
        for (int trial = 0; trial < 60; trial++) {
            int n = 2 + rnd.nextInt(4);
            double[] card = new double[n];
            double[][] sel = new double[n][n];
            for (int i = 0; i < n; i++) { card[i] = 1 + rnd.nextInt(10_000); Arrays.fill(sel[i], 1.0); }
            for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++)
                if (rnd.nextInt(3) > 0) sel[i][j] = sel[j][i] = 1.0 / (1 + rnd.nextInt(5_000));
            JoinOrderDP q = new JoinOrderDP(card, sel);
            double dp = q.solve(), bf = q.bruteForce();
            assert Math.abs(dp - bf) <= 1e-9 * bf : "DP " + dp + " != brute force " + bf;
        }
        // orders: 1M rows, customers: 10k, regions: 10; orders.customer = customers.id, customers.region = regions.id
        double[] card = {1_000_000, 10_000, 10};
        double[][] sel = {{1, 1e-4, 1}, {1e-4, 1, 0.1}, {1, 0.1, 1}};
        JoinOrderDP q = new JoinOrderDP(card, sel);
        q.solve();
        assert q.plan[7].contains("B JOIN C") || q.plan[7].contains("C JOIN B") : "join the two small tables first: " + q.plan[7];
        System.out.println("JoinOrderDP: OK (60 random queries match brute force; best plan " + q.plan[7] + ")");
    }
}
