import java.util.*;

/**
 * Binary lifting on a weighted tree: k-th ancestor, LCA, distance and the heaviest edge on a
 * path, each in O(log n) after O(n log n) preprocessing.
 * Mirrors pages/44-advanced-trees.html#lifting.
 */
public class BinaryLifting {

    static class Lifting {
        final int LOG;
        final int[][] up, mx;   // up[k][v]: the 2^k-th ancestor (the root points to itself)
        final int[] depth;      // mx[k][v]: the heaviest edge on that climb of 2^k edges

        @SuppressWarnings("unchecked")
        Lifting(int n, int[][] edges, int root) {          // edges: {u, v, weight}
            List<int[]>[] adj = new List[n];
            for (int i = 0; i < n; i++) adj[i] = new ArrayList<>();
            for (int[] e : edges) {
                adj[e[0]].add(new int[]{e[1], e[2]});
                adj[e[1]].add(new int[]{e[0], e[2]});
            }
            int lg = 1;
            while ((1 << lg) < n) lg++;
            LOG = lg;
            up = new int[LOG][n]; mx = new int[LOG][n]; depth = new int[n];
            int[] queue = new int[n];
            boolean[] seen = new boolean[n];
            int head = 0, tail = 0;
            queue[tail++] = root; seen[root] = true; up[0][root] = root;
            while (head < tail) {                           // BFS: parents come before children
                int v = queue[head++];
                for (int[] e : adj[v]) if (!seen[e[0]]) {
                    seen[e[0]] = true;
                    up[0][e[0]] = v; mx[0][e[0]] = e[1]; depth[e[0]] = depth[v] + 1;
                    queue[tail++] = e[0];
                }
            }
            for (int k = 1; k < LOG; k++)
                for (int v = 0; v < n; v++) {
                    int mid = up[k - 1][v];                 // halfway up
                    up[k][v] = up[k - 1][mid];              // two jumps of 2^(k-1)
                    mx[k][v] = Math.max(mx[k - 1][v], mx[k - 1][mid]);
                }
        }

        int kthAncestor(int v, int k) {
            if (k > depth[v]) return -1;
            for (int b = 0; b < LOG; b++) if ((k >> b & 1) == 1) v = up[b][v];
            return v;
        }

        int lca(int a, int b) {
            if (depth[a] < depth[b]) { int t = a; a = b; b = t; }
            a = kthAncestor(a, depth[a] - depth[b]);        // now both are at the same depth
            if (a == b) return a;
            for (int k = LOG - 1; k >= 0; k--)
                if (up[k][a] != up[k][b]) { a = up[k][a]; b = up[k][b]; }
            return up[0][a];                                // a and b are children of the LCA
        }

        int dist(int a, int b) { return depth[a] + depth[b] - 2 * depth[lca(a, b)]; }

        /** The heaviest edge on the path between a and b (0 when a == b). */
        int maxEdge(int a, int b) {
            int best = 0;
            if (depth[a] < depth[b]) { int t = a; a = b; b = t; }
            int diff = depth[a] - depth[b];
            for (int k = 0; k < LOG; k++)
                if ((diff >> k & 1) == 1) { best = Math.max(best, mx[k][a]); a = up[k][a]; }
            if (a == b) return best;
            for (int k = LOG - 1; k >= 0; k--)
                if (up[k][a] != up[k][b]) {
                    best = Math.max(best, Math.max(mx[k][a], mx[k][b]));
                    a = up[k][a]; b = up[k][b];
                }
            return Math.max(best, Math.max(mx[0][a], mx[0][b]));
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Random rnd = new Random(7);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(70);
            int[] par = new int[n], w = new int[n];
            int[][] edges = new int[n - 1][];
            par[0] = -1;
            for (int v = 1; v < n; v++) {
                par[v] = rnd.nextBoolean() ? v - 1 : rnd.nextInt(v);   // mix chains and bushes
                w[v] = 1 + rnd.nextInt(100);
                edges[v - 1] = new int[]{par[v], v, w[v]};
            }
            Lifting L = new Lifting(n, edges, 0);
            int[] depth = new int[n];
            for (int v = 1; v < n; v++) depth[v] = depth[par[v]] + 1;
            for (int q = 0; q < 60; q++) {
                int a = rnd.nextInt(n), b = rnd.nextInt(n), k = rnd.nextInt(n + 1);
                int x = a;
                for (int s = 0; s < k && x != -1; s++) x = par[x];
                assert L.kthAncestor(a, k) == x;
                int p = a, r = b, best = 0;
                while (p != r) {
                    if (depth[p] >= depth[r]) { best = Math.max(best, w[p]); p = par[p]; }
                    else { best = Math.max(best, w[r]); r = par[r]; }
                }
                assert L.lca(a, b) == p : "lca";
                assert L.dist(a, b) == depth[a] + depth[b] - 2 * depth[p];
                assert L.maxEdge(a, b) == best : "max edge";
            }
        }
        // the 9-th ancestor on a chain needs jumps of 8 and 1
        int[][] chain = new int[15][];
        for (int v = 1; v < 16; v++) chain[v - 1] = new int[]{v - 1, v, v};
        Lifting c = new Lifting(16, chain, 0);
        assert c.kthAncestor(15, 9) == 6 && c.lca(15, 3) == 3 && c.maxEdge(2, 9) == 9;
        System.out.println("BinaryLifting: all tests passed");
    }
}
