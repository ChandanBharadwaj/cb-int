import java.util.*;

/**
 * LeetCode 310 — Minimum Height Trees. The best roots are the middle node(s) of a diameter.
 * Mirrors pages/44-advanced-trees.html#lc310.
 */
public class MinHeightTrees {

    static class Solution {
        @SuppressWarnings("unchecked")
        public List<Integer> findMinHeightTrees(int n, int[][] edges) {
            if (n == 1) return List.of(0);
            List<Integer>[] adj = new List[n];
            for (int i = 0; i < n; i++) adj[i] = new ArrayList<>();
            for (int[] e : edges) { adj[e[0]].add(e[1]); adj[e[1]].add(e[0]); }
            int[] par = new int[n];
            int a = farthest(adj, 0, par);
            int b = farthest(adj, a, par);              // par now leads from b back to a
            List<Integer> path = new ArrayList<>();
            for (int v = b; v != -1; v = par[v]) path.add(v);
            int m = path.size();                        // nodes on the diameter
            if (m % 2 == 1) return List.of(path.get(m / 2));
            return List.of(path.get(m / 2 - 1), path.get(m / 2));
        }

        /** BFS from s; fills par and returns the last node dequeued, which is a farthest one. */
        private int farthest(List<Integer>[] adj, int s, int[] par) {
            int n = adj.length;
            int[] q = new int[n];
            boolean[] seen = new boolean[n];
            q[0] = s; seen[s] = true; par[s] = -1;
            int t = 1;
            for (int h = 0; h < t; h++)
                for (int c : adj[q[h]]) if (!seen[c]) { seen[c] = true; par[c] = q[h]; q[t++] = c; }
            return q[n - 1];
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        assert new HashSet<>(s.findMinHeightTrees(4, new int[][]{{1, 0}, {1, 2}, {1, 3}})).equals(Set.of(1));
        assert new HashSet<>(s.findMinHeightTrees(6, new int[][]{{3, 0}, {3, 1}, {3, 2}, {3, 4}, {5, 4}})).equals(Set.of(3, 4));
        assert s.findMinHeightTrees(1, new int[0][]).equals(List.of(0));
        Random rnd = new Random(4);
        for (int r = 0; r < 200; r++) {
            int n = 1 + rnd.nextInt(30);
            int[][] edges = new int[n - 1][];
            int[][] dist = new int[n][n];
            for (int[] row : dist) Arrays.fill(row, 1 << 20);
            for (int v = 0; v < n; v++) dist[v][v] = 0;
            for (int v = 1; v < n; v++) { int p = rnd.nextInt(v); edges[v - 1] = new int[]{v, p}; dist[p][v] = dist[v][p] = 1; }
            for (int k = 0; k < n; k++) for (int i = 0; i < n; i++) for (int j = 0; j < n; j++)
                dist[i][j] = Math.min(dist[i][j], dist[i][k] + dist[k][j]);
            int best = Integer.MAX_VALUE;
            Set<Integer> want = new HashSet<>();
            for (int v = 0; v < n; v++) {
                int h = 0;
                for (int x : dist[v]) h = Math.max(h, x);
                if (h < best) { best = h; want.clear(); }
                if (h == best) want.add(v);
            }
            assert new HashSet<>(s.findMinHeightTrees(n, edges)).equals(want);
        }
        System.out.println("MinHeightTrees: all tests passed");
    }
}
