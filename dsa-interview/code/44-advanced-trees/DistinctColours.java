import java.util.*;

/**
 * Distinct colours in every subtree, by small-to-large merging: each node keeps its largest child's
 * set and pours the smaller sets into it. O(n log n) set insertions.
 * Mirrors pages/44-advanced-trees.html#p-colours.
 */
public class DistinctColours {

    @SuppressWarnings("unchecked")
    static int[] distinctColours(int n, int[][] edges, int[] colour) {
        List<Integer>[] adj = new List[n];
        for (int i = 0; i < n; i++) adj[i] = new ArrayList<>();
        for (int[] e : edges) { adj[e[0]].add(e[1]); adj[e[1]].add(e[0]); }
        int[] parent = new int[n], order = new int[n], ans = new int[n];
        parent[0] = -1;
        for (int h = 0, tail = 1; h < tail; h++) {
            int v = order[h];
            for (int c : adj[v]) if (c != parent[v]) { parent[c] = v; order[tail++] = c; }
        }
        Set<Integer>[] set = new Set[n];
        for (int i = n - 1; i >= 0; i--) {                    // children before parents
            int v = order[i];
            Set<Integer> big = null;
            for (int c : adj[v]) if (c != parent[v] && (big == null || set[c].size() > big.size())) big = set[c];
            if (big == null) big = new HashSet<>();
            big.add(colour[v]);
            for (int c : adj[v]) {
                if (c == parent[v]) continue;
                if (set[c] != big) big.addAll(set[c]);       // pour the smaller set in
                set[c] = null;                                // the child's set is no longer needed
            }
            set[v] = big;
            ans[v] = big.size();
        }
        return ans;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert Arrays.equals(distinctColours(5, new int[][]{{0, 1}, {0, 2}, {1, 3}, {1, 4}}, new int[]{1, 2, 3, 2, 1}),
                new int[]{3, 2, 1, 1, 1});
        Random rnd = new Random(14);
        for (int r = 0; r < 200; r++) {
            int n = 1 + rnd.nextInt(50);
            int[] par = new int[n], col = new int[n];
            par[0] = -1;
            int[][] edges = new int[n - 1][];
            for (int v = 0; v < n; v++) col[v] = rnd.nextInt(6);
            for (int v = 1; v < n; v++) { par[v] = rnd.nextInt(v); edges[v - 1] = new int[]{par[v], v}; }
            int[] got = distinctColours(n, edges, col);
            for (int v = 0; v < n; v++) {
                Set<Integer> s = new HashSet<>();
                for (int u = 0; u < n; u++) for (int x = u; x != -1; x = par[x]) if (x == v) s.add(col[u]);
                assert got[v] == s.size();
            }
        }
        // a chain of 200,000 nodes, all different colours: no recursion, no quadratic copying
        int n = 200_000;
        int[][] edges = new int[n - 1][];
        int[] col = new int[n];
        for (int v = 0; v < n; v++) col[v] = v;
        for (int v = 1; v < n; v++) edges[v - 1] = new int[]{v - 1, v};
        assert distinctColours(n, edges, col)[0] == n;
        System.out.println("DistinctColours: all tests passed");
    }
}
