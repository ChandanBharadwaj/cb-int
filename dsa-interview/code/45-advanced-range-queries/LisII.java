import java.util.*;

/**
 * LeetCode 2407 — Longest Increasing Subsequence II (adjacent difference at most k). A max segment tree
 * indexed by value answers "best length ending at a value in [v-k, v-1]".
 * Mirrors pages/45-advanced-range-queries.html#lc2407.
 */
public class LisII {

    //<page>
    static class Solution {
        public int lengthOfLIS(int[] nums, int k) {
            int size = 1;
            for (int v : nums) size = Math.max(size, v + 1);
            int[] tree = new int[2 * size];             // iterative max tree: leaves at size..2*size-1
            int best = 0;
            for (int v : nums) {
                int len = 1 + max(tree, size, Math.max(0, v - k), v - 1);   // best end in [v-k, v-1]
                best = Math.max(best, len);
                for (int i = v + size; i > 0; i >>= 1) tree[i] = Math.max(tree[i], len);
            }
            return best;
        }

        private int max(int[] tree, int size, int l, int r) {   // max over values l..r
            int m = 0;
            for (l += size, r += size + 1; l < r; l >>= 1, r >>= 1) {
                if ((l & 1) == 1) m = Math.max(m, tree[l++]);
                if ((r & 1) == 1) m = Math.max(m, tree[--r]);
            }
            return m;
        }
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        assert s.lengthOfLIS(new int[]{4, 2, 1, 4, 3, 4, 5, 8, 15}, 3) == 5;
        assert s.lengthOfLIS(new int[]{7, 4, 5, 1, 8, 12, 4, 7}, 5) == 4;
        assert s.lengthOfLIS(new int[]{1, 5}, 1) == 1;
        Random rnd = new Random(2407);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(25), k = 1 + rnd.nextInt(5);
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = 1 + rnd.nextInt(20);
            int[] dp = new int[n];
            int want = 0;
            for (int i = 0; i < n; i++) {
                dp[i] = 1;
                for (int j = 0; j < i; j++) if (a[j] < a[i] && a[i] - a[j] <= k) dp[i] = Math.max(dp[i], dp[j] + 1);
                want = Math.max(want, dp[i]);
            }
            assert s.lengthOfLIS(a, k) == want;
        }
        System.out.println("LisII ok");
    }
}
