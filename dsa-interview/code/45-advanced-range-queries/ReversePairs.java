import java.util.*;

/**
 * LeetCode 493 — Reverse Pairs: count i < j with nums[i] > 2 * nums[j], with a Fenwick tree over compressed values.
 * Mirrors pages/45-advanced-range-queries.html#lc493.
 */
public class ReversePairs {

    //<page>
    static class Solution {
        public int reversePairs(int[] nums) {
            int n = nums.length;
            long[] vals = new long[n];
            for (int i = 0; i < n; i++) vals[i] = nums[i];
            Arrays.sort(vals);
            int[] bit = new int[n + 1];
            int pairs = 0;
            for (int j = 0; j < n; j++) {
                long limit = 2L * nums[j];              // long: 2 * nums[j] can overflow int
                int atMost = upperBound(vals, limit);   // ranks 0..atMost-1 hold values <= limit
                int small = 0;
                for (int i = atMost; i > 0; i -= i & -i) small += bit[i];
                pairs += j - small;                     // earlier values that are > limit
                int r = upperBound(vals, nums[j]);      // 1-based slot: after all copies of nums[j]
                for (int i = r; i <= n; i += i & -i) bit[i]++;
            }
            return pairs;
        }

        private int upperBound(long[] a, long x) {      // first index with a[idx] > x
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
        assert s.reversePairs(new int[]{1, 3, 2, 3, 1}) == 2;
        assert s.reversePairs(new int[]{2, 4, 3, 5, 1}) == 3;
        assert s.reversePairs(new int[]{2147483647, 2147483647, 2147483647}) == 0;
        assert s.reversePairs(new int[]{-5, -5}) == 1;
        Random rnd = new Random(493);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(30);
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = rnd.nextInt(41) - 20;
            int want = 0;
            for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++) if ((long) a[i] > 2L * a[j]) want++;
            assert s.reversePairs(a) == want;
        }
        System.out.println("ReversePairs ok");
    }
}
