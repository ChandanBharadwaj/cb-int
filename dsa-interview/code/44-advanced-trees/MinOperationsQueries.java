import java.util.*;

/**
 * LeetCode 2846 — Minimum Edge Weight Equilibrium Queries in a Tree. Weight counts from the root
 * to every node, combined at the LCA (binary lifting). Mirrors pages/44-advanced-trees.html#lc2846.
 */
public class MinOperationsQueries {

    static class Solution {
        private int[][] up;
        private int[] depth;

        @SuppressWarnings("unchecked")
        public int[] minOperationsQueries(int n, int[][] edges, int[][] queries) {
            List<int[]>[] adj = new List[n];
            for (int i = 0; i < n; i++) adj[i] = new ArrayList<>();
            for (int[] e : edges) { adj[e[0]].add(new int[]{e[1], e[2]}); adj[e[1]].add(new int[]{e[0], e[2]}); }
            int log = 1;
            while ((1 << log) < n) log++;
            up = new int[log][n];
            depth = new int[n];
            int[][] cnt = new int[n][27];          // cnt[v][w]: edges of weight w from the root to v
            int[] order = new int[n];
            boolean[] seen = new boolean[n];
            seen[0] = true;
            for (int h = 0, tail = 1; h < tail; h++) {
                int v = order[h];
                for (int[] e : adj[v]) if (!seen[e[0]]) {
                    int c = e[0];
                    seen[c] = true; order[tail++] = c;
                    up[0][c] = v; depth[c] = depth[v] + 1;
                    cnt[c] = cnt[v].clone(); cnt[c][e[1]]++;
                }
            }
            for (int k = 1; k < log; k++)
                for (int v = 0; v < n; v++) up[k][v] = up[k - 1][up[k - 1][v]];
            int[] ans = new int[queries.length];
            for (int i = 0; i < queries.length; i++) {
                int a = queries[i][0], b = queries[i][1], l = lca(a, b);
                int len = depth[a] + depth[b] - 2 * depth[l], most = 0;
                for (int w = 1; w <= 26; w++) most = Math.max(most, cnt[a][w] + cnt[b][w] - 2 * cnt[l][w]);
                ans[i] = len - most;               // keep the most common weight, change the rest
            }
            return ans;
        }

        private int lca(int a, int b) {
            if (depth[a] < depth[b]) { int t = a; a = b; b = t; }
            for (int k = up.length - 1; k >= 0; k--)
                if (depth[a] - (1 << k) >= depth[b]) a = up[k][a];
            if (a == b) return a;
            for (int k = up.length - 1; k >= 0; k--)
                if (up[k][a] != up[k][b]) { a = up[k][a]; b = up[k][b]; }
            return up[0][a];
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        assert Arrays.equals(s.minOperationsQueries(7,
                new int[][]{{0, 1, 1}, {1, 2, 1}, {2, 3, 1}, {3, 4, 2}, {4, 5, 2}, {5, 6, 2}},
                new int[][]{{0, 3}, {3, 6}, {2, 6}, {0, 6}}), new int[]{0, 0, 1, 3});
        assert Arrays.equals(s.minOperationsQueries(8,
                new int[][]{{1, 2, 6}, {1, 3, 4}, {2, 4, 6}, {2, 5, 3}, {3, 6, 6}, {3, 0, 8}, {7, 0, 2}},
                new int[][]{{4, 6}, {0, 4}, {6, 5}, {7, 4}}), new int[]{1, 2, 2, 3});
        Random rnd = new Random(9);
        for (int r = 0; r < 100; r++) {
            int n = 1 + rnd.nextInt(40);
            int[] par = new int[n], w = new int[n];
            int[][] edges = new int[n - 1][];
            for (int v = 1; v < n; v++) { par[v] = rnd.nextInt(v); w[v] = 1 + rnd.nextInt(4); edges[v - 1] = new int[]{v, par[v], w[v]}; }
            int[] depth = new int[n];
            for (int v = 1; v < n; v++) depth[v] = depth[par[v]] + 1;
            int[][] qs = new int[30][];
            for (int q = 0; q < 30; q++) qs[q] = new int[]{rnd.nextInt(n), rnd.nextInt(n)};
            int[] got = s.minOperationsQueries(n, edges, qs);
            for (int q = 0; q < 30; q++) {
                int a = qs[q][0], b = qs[q][1], len = 0;
                int[] c = new int[27];
                while (a != b) {
                    if (depth[a] >= depth[b]) { c[w[a]]++; a = par[a]; } else { c[w[b]]++; b = par[b]; }
                    len++;
                }
                int most = 0;
                for (int x : c) most = Math.max(most, x);
                assert got[q] == len - most;
            }
        }
        System.out.println("MinOperationsQueries: all tests passed");
    }
}
