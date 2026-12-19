import java.util.*;

/**
 * LeetCode 834 — Sum of Distances in Tree. Rerooting: one pass computes the answer for the root,
 * a second pass moves the root across each edge in O(1). Mirrors pages/44-advanced-trees.html#lc834.
 */
public class SumOfDistances {

    static class Solution {
        @SuppressWarnings("unchecked")
        public int[] sumOfDistancesInTree(int n, int[][] edges) {
            List<Integer>[] adj = new List[n];
            for (int i = 0; i < n; i++) adj[i] = new ArrayList<>();
            for (int[] e : edges) { adj[e[0]].add(e[1]); adj[e[1]].add(e[0]); }
            int[] parent = new int[n], order = new int[n], size = new int[n], down = new int[n], ans = new int[n];
            parent[0] = -1;
            for (int h = 0, tail = 1; h < tail; h++) {          // BFS order from root 0
                int v = order[h];
                for (int c : adj[v]) if (c != parent[v]) { parent[c] = v; order[tail++] = c; }
            }
            // pass 1, children before parents: subtree size and distances down into the subtree
            for (int i = n - 1; i >= 0; i--) {
                int v = order[i];
                size[v] += 1;
                if (parent[v] >= 0) {
                    size[parent[v]] += size[v];
                    down[parent[v]] += down[v] + size[v];       // each of them is one edge farther
                }
            }
            // pass 2, parents before children: move the root from p to c
            ans[0] = down[0];
            for (int i = 1; i < n; i++) {
                int c = order[i];
                ans[c] = ans[parent[c]] - size[c] + (n - size[c]);
            }
            return ans;
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        assert Arrays.equals(s.sumOfDistancesInTree(6, new int[][]{{0, 1}, {0, 2}, {2, 3}, {2, 4}, {2, 5}}),
                new int[]{8, 12, 6, 10, 10, 10});
        assert Arrays.equals(s.sumOfDistancesInTree(1, new int[0][]), new int[]{0});
        assert Arrays.equals(s.sumOfDistancesInTree(2, new int[][]{{1, 0}}), new int[]{1, 1});
        Random rnd = new Random(1);
        for (int r = 0; r < 200; r++) {
            int n = 1 + rnd.nextInt(40);
            int[][] edges = new int[n - 1][];
            List<List<Integer>> adj = new ArrayList<>();
            for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
            for (int v = 1; v < n; v++) { int p = rnd.nextInt(v); edges[v - 1] = new int[]{p, v}; adj.get(p).add(v); adj.get(v).add(p); }
            int[] got = s.sumOfDistancesInTree(n, edges);
            for (int src = 0; src < n; src++) {
                int[] d = new int[n]; Arrays.fill(d, -1); d[src] = 0;
                ArrayDeque<Integer> q = new ArrayDeque<>(List.of(src));
                int sum = 0;
                while (!q.isEmpty()) { int v = q.poll(); sum += d[v]; for (int c : adj.get(v)) if (d[c] < 0) { d[c] = d[v] + 1; q.add(c); } }
                assert got[src] == sum;
            }
        }
        System.out.println("SumOfDistances: all tests passed");
    }
}
