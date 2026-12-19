import java.util.*;

/**
 * LeetCode 2250 — Count Number of Rectangles Containing Each Point. Offline: sort rectangles and points by x
 * (largest first), sweep, and count heights with a Fenwick tree. Answers go back to the original order.
 * Mirrors pages/45-advanced-range-queries.html#lc2250.
 */
public class CountRectangles {

    //<page>
    static class Solution {
        public int[] countRectangles(int[][] rectangles, int[][] points) {
            final int H = 100;                          // heights are 1..100 in this problem
            int[][] rects = rectangles.clone();
            Arrays.sort(rects, (a, b) -> b[0] - a[0]);  // widest first
            Integer[] order = new Integer[points.length];
            for (int i = 0; i < order.length; i++) order[i] = i;
            Arrays.sort(order, (a, b) -> points[b][0] - points[a][0]);   // largest x first
            int[] bit = new int[H + 1], ans = new int[points.length];
            int added = 0;
            for (int id : order) {
                int x = points[id][0], y = points[id][1];
                while (added < rects.length && rects[added][0] >= x) {      // wide enough for x
                    for (int i = rects[added][1]; i <= H; i += i & -i) bit[i]++;
                    added++;
                }
                int lower = 0;                          // added rectangles shorter than y
                for (int i = y - 1; i > 0; i -= i & -i) lower += bit[i];
                ans[id] = added - lower;                // stored by id: original order
            }
            return ans;
        }
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        assert Arrays.equals(s.countRectangles(new int[][]{{1, 2}, {2, 3}, {2, 5}}, new int[][]{{2, 1}, {1, 4}}), new int[]{2, 1});
        assert Arrays.equals(s.countRectangles(new int[][]{{1, 1}, {2, 2}, {3, 3}}, new int[][]{{1, 3}, {1, 1}}), new int[]{1, 3});
        Random rnd = new Random(2250);
        for (int t = 0; t < 300; t++) {
            int m = 1 + rnd.nextInt(15), p = 1 + rnd.nextInt(15);
            int[][] r = new int[m][], q = new int[p][];
            for (int i = 0; i < m; i++) r[i] = new int[]{1 + rnd.nextInt(10), 1 + rnd.nextInt(100)};
            for (int i = 0; i < p; i++) q[i] = new int[]{1 + rnd.nextInt(10), 1 + rnd.nextInt(100)};
            int[] got = s.countRectangles(r, q);
            for (int i = 0; i < p; i++) {
                int c = 0;
                for (int[] x : r) if (q[i][0] <= x[0] && q[i][1] <= x[1]) c++;
                assert got[i] == c;
            }
        }
        System.out.println("CountRectangles ok");
    }
}
