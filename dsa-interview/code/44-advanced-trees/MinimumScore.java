import java.util.*;

/**
 * LeetCode 2322 — Minimum Score After Removals on a Tree. Subtree XORs plus entry/exit times, so
 * "is one cut inside the other's subtree" is an O(1) test. O(n^2) pairs of edges.
 * Mirrors pages/44-advanced-trees.html#lc2322.
 */
public class MinimumScore {

    static class Solution {
        private int[] tin, tout;

        @SuppressWarnings("unchecked")
        public int minimumScore(int[] nums, int[][] edges) {
            int n = nums.length;
            List<Integer>[] adj = new List[n];
            for (int i = 0; i < n; i++) adj[i] = new ArrayList<>();
            for (int[] e : edges) { adj[e[0]].add(e[1]); adj[e[1]].add(e[0]); }
            tin = new int[n]; tout = new int[n];
            int[] xor = new int[n], parent = new int[n], next = new int[n], stack = new int[n];
            int top = 0, timer = 0;
            stack[top++] = 0; parent[0] = -1; tin[0] = timer++; xor[0] = nums[0];
            while (top > 0) {
                int v = stack[top - 1];
                if (next[v] < adj[v].size()) {
                    int c = adj[v].get(next[v]++);
                    if (c == parent[v]) continue;
                    parent[c] = v; tin[c] = timer++; xor[c] = nums[c];
                    stack[top++] = c;
                } else {
                    tout[v] = timer - 1;
                    if (parent[v] >= 0) xor[parent[v]] ^= xor[v];   // fold the subtree into its parent
                    top--;
                }
            }
            int total = xor[0], best = Integer.MAX_VALUE;
            // a non-root node i stands for the edge from i up to its parent
            for (int i = 1; i < n; i++)
                for (int j = i + 1; j < n; j++) {
                    int a, b, c;
                    if (inside(j, i)) {            // j's subtree sits inside i's
                        a = xor[j]; b = xor[i] ^ xor[j]; c = total ^ xor[i];
                    } else if (inside(i, j)) {
                        a = xor[i]; b = xor[j] ^ xor[i]; c = total ^ xor[j];
                    } else {                       // two separate subtrees
                        a = xor[i]; b = xor[j]; c = total ^ a ^ b;
                    }
                    best = Math.min(best, Math.max(a, Math.max(b, c)) - Math.min(a, Math.min(b, c)));
                }
            return best;
        }

        private boolean inside(int v, int u) { return tin[u] <= tin[v] && tout[v] <= tout[u]; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        assert s.minimumScore(new int[]{1, 5, 5, 4, 11}, new int[][]{{0, 1}, {1, 2}, {1, 3}, {3, 4}}) == 9;
        assert s.minimumScore(new int[]{5, 5, 2, 4, 4, 2}, new int[][]{{0, 1}, {1, 2}, {5, 2}, {4, 3}, {1, 3}}) == 0;
        Random rnd = new Random(12);
        for (int r = 0; r < 100; r++) {
            int n = 3 + rnd.nextInt(12);
            int[] nums = new int[n];
            for (int v = 0; v < n; v++) nums[v] = 1 + rnd.nextInt(30);
            int[][] edges = new int[n - 1][];
            for (int v = 1; v < n; v++) edges[v - 1] = new int[]{rnd.nextInt(v), v};
            int best = Integer.MAX_VALUE;
            for (int x = 0; x < n - 1; x++)
                for (int y = x + 1; y < n - 1; y++) {
                    int[] comp = new int[n]; Arrays.fill(comp, -1);
                    int id = 0;
                    int[] val = new int[3];
                    for (int st = 0; st < n; st++) {
                        if (comp[st] >= 0) continue;
                        ArrayDeque<Integer> q = new ArrayDeque<>(List.of(st)); comp[st] = id;
                        while (!q.isEmpty()) {
                            int v = q.poll(); val[id] ^= nums[v];
                            for (int e = 0; e < n - 1; e++) {
                                if (e == x || e == y) continue;
                                int o = edges[e][0] == v ? edges[e][1] : edges[e][1] == v ? edges[e][0] : -1;
                                if (o >= 0 && comp[o] < 0) { comp[o] = id; q.add(o); }
                            }
                        }
                        id++;
                    }
                    best = Math.min(best, Math.max(val[0], Math.max(val[1], val[2])) - Math.min(val[0], Math.min(val[1], val[2])));
                }
            assert s.minimumScore(nums, edges) == best;
        }
        System.out.println("MinimumScore: all tests passed");
    }
}
