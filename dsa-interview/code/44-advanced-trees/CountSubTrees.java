import java.util.*;

/**
 * LeetCode 1519 — Number of Nodes in the Sub-Tree With the Same Label. One shared counter array:
 * what it gains between entering and leaving v is exactly v's subtree.
 * Mirrors pages/44-advanced-trees.html#lc1519.
 */
public class CountSubTrees {

    static class Solution {
        @SuppressWarnings("unchecked")
        public int[] countSubTrees(int n, int[][] edges, String labels) {
            List<Integer>[] adj = new List[n];
            for (int i = 0; i < n; i++) adj[i] = new ArrayList<>();
            for (int[] e : edges) { adj[e[0]].add(e[1]); adj[e[1]].add(e[0]); }
            int[] stack = new int[n], next = new int[n], parent = new int[n], before = new int[n];
            int[] count = new int[26], ans = new int[n];
            int top = 0;
            stack[top++] = 0; parent[0] = -1;
            before[0] = count[labels.charAt(0) - 'a']++;
            while (top > 0) {
                int v = stack[top - 1];
                if (next[v] < adj[v].size()) {
                    int c = adj[v].get(next[v]++);
                    if (c == parent[v]) continue;
                    parent[c] = v;
                    before[c] = count[labels.charAt(c) - 'a']++;      // entry: remember the count so far
                    stack[top++] = c;
                } else {
                    ans[v] = count[labels.charAt(v) - 'a'] - before[v]; // exit: what the subtree added
                    top--;
                }
            }
            return ans;
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        assert Arrays.equals(s.countSubTrees(7, new int[][]{{0, 1}, {0, 2}, {1, 4}, {1, 5}, {2, 3}, {2, 6}}, "abaedcd"),
                new int[]{2, 1, 1, 1, 1, 1, 1});
        assert Arrays.equals(s.countSubTrees(4, new int[][]{{0, 1}, {1, 2}, {0, 3}}, "bbbb"), new int[]{4, 2, 1, 1});
        assert Arrays.equals(s.countSubTrees(5, new int[][]{{0, 1}, {0, 2}, {1, 3}, {0, 4}}, "aabab"), new int[]{3, 2, 1, 1, 1});
        Random rnd = new Random(8);
        for (int r = 0; r < 200; r++) {
            int n = 1 + rnd.nextInt(40);
            int[] par = new int[n]; par[0] = -1;
            int[][] edges = new int[n - 1][];
            StringBuilder sb = new StringBuilder();
            for (int v = 0; v < n; v++) sb.append((char) ('a' + rnd.nextInt(3)));
            for (int v = 1; v < n; v++) { par[v] = rnd.nextInt(v); edges[v - 1] = rnd.nextBoolean() ? new int[]{v, par[v]} : new int[]{par[v], v}; }
            int[] got = s.countSubTrees(n, edges, sb.toString());
            for (int v = 0; v < n; v++) {
                int c = 0;
                for (int u = 0; u < n; u++) {
                    boolean in = false;
                    for (int x = u; x != -1; x = par[x]) if (x == v) in = true;
                    if (in && sb.charAt(u) == sb.charAt(v)) c++;
                }
                assert got[v] == c;
            }
        }
        System.out.println("CountSubTrees: all tests passed");
    }
}
