/**
 * LeetCode 486 — Predict the Winner. Like Stone Game, but any length, and a tie counts
 * as a win for player 1. Memoised recursion, then a bottom-up table kept in one row.
 * Mirrors pages/42-game-theory.html#lc486.
 */
public class PredictTheWinner {

    // ---- top-down: diff(l, r) = best (mover - other) on nums[l..r] ----
    public static boolean predictTheWinnerMemo(int[] nums) {
        int n = nums.length;
        Integer[][] memo = new Integer[n][n];
        return diff(nums, 0, n - 1, memo) >= 0;
    }
    static int diff(int[] a, int l, int r, Integer[][] memo) {
        if (l == r) return a[l];
        if (memo[l][r] != null) return memo[l][r];
        int best = Math.max(a[l] - diff(a, l + 1, r, memo),     // take left, opponent moves on l+1..r
                            a[r] - diff(a, l, r - 1, memo));    // take right, opponent moves on l..r-1
        return memo[l][r] = best;
    }

    // ---- bottom-up in one row: dp[r] holds dp[l][r] for the current l ----
    public static boolean predictTheWinner(int[] nums) {
        int n = nums.length;
        int[] dp = new int[n];
        for (int l = n - 1; l >= 0; l--) {
            dp[l] = nums[l];                         // the range of length 1
            for (int r = l + 1; r < n; r++)
                dp[r] = Math.max(nums[l] - dp[r],    // dp[r] still holds dp[l+1][r]
                                 nums[r] - dp[r - 1]); // dp[r-1] already holds dp[l][r-1]
        }
        return dp[n - 1] >= 0;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert !predictTheWinner(new int[]{1, 5, 2});
        assert predictTheWinner(new int[]{1, 5, 233, 7});
        assert predictTheWinner(new int[]{7});
        assert predictTheWinner(new int[]{2, 2});    // tie goes to player 1
        java.util.Random rnd = new java.util.Random(7);
        for (int t = 0; t < 500; t++) {
            int n = 1 + rnd.nextInt(10);
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = rnd.nextInt(20);
            assert predictTheWinner(a) == predictTheWinnerMemo(a);
        }
        System.out.println("PredictTheWinner: OK");
    }
}
