import java.util.*;

/**
 * LeetCode 2246 — Longest Path With Different Adjacent Characters. Tree DP over a BFS order,
 * combining the two longest valid child chains at every node.
 * Mirrors pages/44-advanced-trees.html#lc2246.
 */
public class LongestPathDifferentChars {

    static class Solution {
        @SuppressWarnings("unchecked")
        public int longestPath(int[] parent, String s) {
            int n = parent.length;
            List<Integer>[] kids = new List[n];
            for (int i = 0; i < n; i++) kids[i] = new ArrayList<>();
            for (int v = 1; v < n; v++) kids[parent[v]].add(v);
            int[] order = new int[n];
            for (int h = 0, tail = 1; h < tail; h++)           // BFS from the root 0
                for (int c : kids[order[h]]) order[tail++] = c;
            int[] down = new int[n];     // nodes on the longest valid chain from v downwards
            int best = 1;
            for (int i = n - 1; i >= 0; i--) {                  // children before parents
                int v = order[i], top1 = 0, top2 = 0;
                for (int c : kids[v]) {
                    if (s.charAt(c) == s.charAt(v)) continue;   // c cannot sit next to v on a path
                    int d = down[c];
                    if (d > top1) { top2 = top1; top1 = d; } else if (d > top2) top2 = d;
                }
                down[v] = 1 + top1;
                best = Math.max(best, 1 + top1 + top2);         // the path that bends at v
            }
            return best;
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        assert s.longestPath(new int[]{-1, 0, 0, 1, 1, 2}, "abacbe") == 3;
        assert s.longestPath(new int[]{-1, 0, 0, 0}, "aabc") == 3;
        assert s.longestPath(new int[]{-1}, "z") == 1;
        Random rnd = new Random(6);
        for (int r = 0; r < 200; r++) {
            int n = 1 + rnd.nextInt(14);
            int[] par = new int[n]; par[0] = -1;
            StringBuilder sb = new StringBuilder("a");
            for (int v = 1; v < n; v++) { par[v] = rnd.nextInt(v); sb.append((char) ('a' + rnd.nextInt(3))); }
            String str = sb.toString();
            // brute force: longest simple path from every node by DFS over valid edges
            List<List<Integer>> adj = new ArrayList<>();
            for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
            for (int v = 1; v < n; v++) if (str.charAt(v) != str.charAt(par[v])) { adj.get(v).add(par[v]); adj.get(par[v]).add(v); }
            int best = 1;
            for (int src = 0; src < n; src++) {
                int[] d = new int[n]; Arrays.fill(d, -1); d[src] = 1;
                ArrayDeque<Integer> q = new ArrayDeque<>(List.of(src));
                while (!q.isEmpty()) { int v = q.poll(); best = Math.max(best, d[v]); for (int c : adj.get(v)) if (d[c] < 0) { d[c] = d[v] + 1; q.add(c); } }
            }
            assert s.longestPath(par, str) == best;
        }
        System.out.println("LongestPathDifferentChars: all tests passed");
    }
}
