/**
 * LeetCode 1406 — Stone Game III. Take 1, 2 or 3 stones from the front of the row;
 * values may be negative. dp[i] = best (mover - other) on the suffix starting at i.
 * Mirrors pages/42-game-theory.html#lc1406.
 */
public class StoneGameIII {

    public static String stoneGameIII(int[] v) {
        int n = v.length;
        int[] dp = new int[n + 4];                   // dp[n..n+3] = 0: nothing left, nobody gains
        for (int i = n - 1; i >= 0; i--) {
            int take = 0, best = Integer.MIN_VALUE;
            for (int k = 0; k < 3 && i + k < n; k++) {
                take += v[i + k];                    // stones i..i+k go to the mover
                best = Math.max(best, take - dp[i + k + 1]);
            }
            dp[i] = best;
        }
        return dp[0] > 0 ? "Alice" : dp[0] < 0 ? "Bob" : "Tie";
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert stoneGameIII(new int[]{1, 2, 3, 7}).equals("Bob");
        assert stoneGameIII(new int[]{1, 2, 3, -9}).equals("Alice");
        assert stoneGameIII(new int[]{1, 2, 3, 6}).equals("Tie");
        assert stoneGameIII(new int[]{-1, -2, -3}).equals("Tie");
        System.out.println("StoneGameIII: OK");
    }
}
