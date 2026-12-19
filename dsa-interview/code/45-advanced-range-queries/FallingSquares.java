import java.util.*;

/**
 * LeetCode 699 — Falling Squares. Compress the square edges, then a segment tree with "assign a range"
 * and "max of a range" (lazy tags) tracks the height of every compressed column.
 * Mirrors pages/45-advanced-range-queries.html#lc699.
 */
public class FallingSquares {

    //<page>
    static class Solution {
        private int[] mx, lazy;                         // lazy[node] > 0: whole range was set to it

        public List<Integer> fallingSquares(int[][] positions) {
            TreeSet<Integer> edges = new TreeSet<>();
            for (int[] p : positions) { edges.add(p[0]); edges.add(p[0] + p[1] - 1); }
            Map<Integer, Integer> idx = new HashMap<>();   // coordinate -> compressed column
            for (int x : edges) idx.put(x, idx.size());
            int m = idx.size();
            mx = new int[4 * m]; lazy = new int[4 * m];
            List<Integer> out = new ArrayList<>();
            for (int[] p : positions) {
                int l = idx.get(p[0]), r = idx.get(p[0] + p[1] - 1);
                int h = query(1, 0, m - 1, l, r) + p[1];    // lands on the highest point below it
                assign(1, 0, m - 1, l, r, h);
                out.add(mx[1]);                             // the root holds the tallest stack
            }
            return out;
        }

        private void push(int node) {
            if (lazy[node] == 0) return;
            for (int c = 2 * node; c <= 2 * node + 1; c++) { mx[c] = lazy[node]; lazy[c] = lazy[node]; }
            lazy[node] = 0;
        }

        private void assign(int node, int lo, int hi, int l, int r, int h) {
            if (r < lo || hi < l) return;
            if (l <= lo && hi <= r) { mx[node] = h; lazy[node] = h; return; }
            push(node);
            int mid = (lo + hi) >>> 1;
            assign(2 * node, lo, mid, l, r, h);
            assign(2 * node + 1, mid + 1, hi, l, r, h);
            mx[node] = Math.max(mx[2 * node], mx[2 * node + 1]);
        }

        private int query(int node, int lo, int hi, int l, int r) {
            if (r < lo || hi < l) return 0;
            if (l <= lo && hi <= r) return mx[node];
            push(node);
            int mid = (lo + hi) >>> 1;
            return Math.max(query(2 * node, lo, mid, l, r), query(2 * node + 1, mid + 1, hi, l, r));
        }
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        assert s.fallingSquares(new int[][]{{1, 2}, {2, 3}, {6, 1}}).equals(List.of(2, 5, 5));
        assert s.fallingSquares(new int[][]{{100, 100}, {200, 100}}).equals(List.of(100, 100));
        Random rnd = new Random(699);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(15);
            int[][] p = new int[n][];
            for (int i = 0; i < n; i++) p[i] = new int[]{1 + rnd.nextInt(20), 1 + rnd.nextInt(6)};
            int[] col = new int[40];
            List<Integer> want = new ArrayList<>();
            int best = 0;
            for (int[] q : p) {
                int h = 0;
                for (int x = q[0]; x < q[0] + q[1]; x++) h = Math.max(h, col[x]);
                for (int x = q[0]; x < q[0] + q[1]; x++) col[x] = h + q[1];
                best = Math.max(best, h + q[1]);
                want.add(best);
            }
            assert new Solution().fallingSquares(p).equals(want);
        }
        System.out.println("FallingSquares ok");
    }
}
