import java.util.*;

/**
 * LeetCode 315 — Count of Smaller Numbers After Self: compress, then sweep right to left with a Fenwick tree.
 * Mirrors pages/45-advanced-range-queries.html#lc315.
 */
public class CountSmaller {

    //<page>
    static class Solution {
        public List<Integer> countSmaller(int[] nums) {
            int n = nums.length;
            int[] vals = nums.clone();
            Arrays.sort(vals);                          // repeats are fine: see lowerBound
            int[] bit = new int[n + 1];                 // counts by rank, 1-based
            Integer[] out = new Integer[n];
            for (int i = n - 1; i >= 0; i--) {
                int r = lowerBound(vals, nums[i]);      // values strictly smaller than nums[i]
                int s = 0;
                for (int j = r; j > 0; j -= j & -j) s += bit[j];      // how many seen have rank < r
                out[i] = s;
                for (int j = r + 1; j <= n; j += j & -j) bit[j]++;    // record nums[i] at rank r
            }
            return Arrays.asList(out);
        }

        private int lowerBound(int[] a, int x) {
            int lo = 0, hi = a.length;
            while (lo < hi) { int m = (lo + hi) >>> 1; if (a[m] < x) lo = m + 1; else hi = m; }
            return lo;
        }
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        assert s.countSmaller(new int[]{5, 2, 6, 1}).equals(List.of(2, 1, 1, 0));
        assert s.countSmaller(new int[]{-1}).equals(List.of(0));
        assert s.countSmaller(new int[]{-1, -1}).equals(List.of(0, 0));
        Random rnd = new Random(315);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(30);
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = rnd.nextInt(21) - 10;
            List<Integer> got = s.countSmaller(a);
            for (int i = 0; i < n; i++) {
                int c = 0;
                for (int j = i + 1; j < n; j++) if (a[j] < a[i]) c++;
                assert got.get(i) == c;
            }
        }
        System.out.println("CountSmaller ok");
    }
}
