import java.util.*;

/**
 * LeetCode 327 — Count of Range Sum. A range sum is P[j] - P[i]; count earlier prefixes P[i] inside
 * [P[j] - upper, P[j] - lower] with a Fenwick tree over compressed prefix values.
 * Mirrors pages/45-advanced-range-queries.html#lc327.
 */
public class CountRangeSum {

    //<page>
    static class Solution {
        public int countRangeSum(int[] nums, int lower, int upper) {
            int n = nums.length;
            long[] p = new long[n + 1];                 // p[j] = nums[0] + ... + nums[j-1]
            for (int i = 0; i < n; i++) p[i + 1] = p[i] + nums[i];
            long[] vals = p.clone();
            Arrays.sort(vals);
            int[] bit = new int[n + 2];
            int count = 0;
            for (int j = 0; j <= n; j++) {
                // earlier prefixes x with p[j] - upper <= x <= p[j] - lower
                int hi = upperBound(vals, p[j] - lower);   // how many values <= p[j] - lower
                int lo = lowerBound(vals, p[j] - upper);   // how many values <  p[j] - upper
                count += prefix(bit, hi) - prefix(bit, lo);
                for (int i = lowerBound(vals, p[j]) + 1; i < bit.length; i += i & -i) bit[i]++;
            }
            return count;
        }

        private int prefix(int[] bit, int k) {          // items stored at slots 1..k
            int s = 0;
            for (; k > 0; k -= k & -k) s += bit[k];
            return s;
        }

        private int lowerBound(long[] a, long x) {
            int lo = 0, hi = a.length;
            while (lo < hi) { int m = (lo + hi) >>> 1; if (a[m] < x) lo = m + 1; else hi = m; }
            return lo;
        }

        private int upperBound(long[] a, long x) {
            int lo = 0, hi = a.length;
            while (lo < hi) { int m = (lo + hi) >>> 1; if (a[m] <= x) lo = m + 1; else hi = m; }
            return lo;
        }
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        assert s.countRangeSum(new int[]{-2, 5, -1}, -2, 2) == 3;
        assert s.countRangeSum(new int[]{0}, 0, 0) == 1;
        assert s.countRangeSum(new int[]{2147483647, -2147483648, -1, 0}, -1, 0) == 4;
        Random rnd = new Random(327);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(25);
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = rnd.nextInt(21) - 10;
            int lo = rnd.nextInt(21) - 10, hi = lo + rnd.nextInt(10);
            int want = 0;
            for (int i = 0; i < n; i++) { long sum = 0; for (int j = i; j < n; j++) { sum += a[j]; if (sum >= lo && sum <= hi) want++; } }
            assert s.countRangeSum(a, lo, hi) == want;
        }
        System.out.println("CountRangeSum ok");
    }
}
