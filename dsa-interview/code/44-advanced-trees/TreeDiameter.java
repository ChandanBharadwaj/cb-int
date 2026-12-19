import java.util.*;

/**
 * LeetCode 1245 — Tree Diameter. Two breadth-first searches: the node farthest from anywhere is one
 * end of a longest path. Mirrors pages/44-advanced-trees.html#lc1245.
 */
public class TreeDiameter {

    static class Solution {
        @SuppressWarnings("unchecked")
        public int treeDiameter(int[][] edges) {
            int n = edges.length + 1;
            List<Integer>[] adj = new List[n];
            for (int i = 0; i < n; i++) adj[i] = new ArrayList<>();
            for (int[] e : edges) { adj[e[0]].add(e[1]); adj[e[1]].add(e[0]); }
            int[] d = bfs(adj, 0);
            int a = 0;
            for (int v = 0; v < n; v++) if (d[v] > d[a]) a = v;   // farthest from 0: an end of a diameter
            d = bfs(adj, a);
            int best = 0;
            for (int v = 0; v < n; v++) best = Math.max(best, d[v]);
            return best;
        }

        private int[] bfs(List<Integer>[] adj, int s) {
            int n = adj.length;
            int[] d = new int[n], q = new int[n];
            Arrays.fill(d, -1);
            d[s] = 0; q[0] = s;
            for (int h = 0, t = 1; h < t; h++)
                for (int c : adj[q[h]]) if (d[c] < 0) { d[c] = d[q[h]] + 1; q[t++] = c; }
            return d;
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        assert s.treeDiameter(new int[][]{{0, 1}, {0, 2}}) == 2;
        assert s.treeDiameter(new int[][]{{0, 1}, {1, 2}, {2, 3}, {1, 4}, {4, 5}}) == 4;
        assert s.treeDiameter(new int[0][]) == 0;
        Random rnd = new Random(2);
        for (int r = 0; r < 200; r++) {
            int n = 1 + rnd.nextInt(30);
            int[][] edges = new int[n - 1][];
            int[][] dist = new int[n][n];
            for (int[] row : dist) Arrays.fill(row, 1 << 20);
            for (int v = 0; v < n; v++) dist[v][v] = 0;
            for (int v = 1; v < n; v++) { int p = rnd.nextInt(v); edges[v - 1] = new int[]{p, v}; dist[p][v] = dist[v][p] = 1; }
            for (int k = 0; k < n; k++) for (int i = 0; i < n; i++) for (int j = 0; j < n; j++)
                dist[i][j] = Math.min(dist[i][j], dist[i][k] + dist[k][j]);
            int best = 0;
            for (int[] row : dist) for (int x : row) best = Math.max(best, x);
            assert s.treeDiameter(edges) == best;
        }
        System.out.println("TreeDiameter: all tests passed");
    }
}
