/**
 * LeetCode 877 — Stone Game. Take a whole pile from either end; more stones wins.
 * Interval DP on the score difference, checked against a plain minimax over totals.
 * Mirrors pages/42-game-theory.html#lc877.
 */
public class StoneGame {

    public static boolean stoneGame(int[] piles) {
        int n = piles.length;
        int[][] dp = new int[n][n];                  // dp[l][r]: best (mover - other) on piles l..r
        for (int i = 0; i < n; i++) dp[i][i] = piles[i];
        for (int len = 2; len <= n; len++)
            for (int l = 0; l + len - 1 < n; l++) {
                int r = l + len - 1;
                dp[l][r] = Math.max(piles[l] - dp[l + 1][r], piles[r] - dp[l][r - 1]);
            }
        return dp[0][n - 1] > 0;
    }

    // Plain minimax over Alice's total: Alice maximises it, Bob minimises it.
    static int aliceTotal(int[] p, int l, int r, boolean aliceToMove) {
        if (l > r) return 0;
        int left = aliceTotal(p, l + 1, r, !aliceToMove) + (aliceToMove ? p[l] : 0);
        int right = aliceTotal(p, l, r - 1, !aliceToMove) + (aliceToMove ? p[r] : 0);
        return aliceToMove ? Math.max(left, right) : Math.min(left, right);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert stoneGame(new int[]{5, 3, 4, 5});
        assert stoneGame(new int[]{3, 7, 2, 3});
        java.util.Random rnd = new java.util.Random(42);
        for (int t = 0; t < 300; t++) {
            int n = 2 * (1 + rnd.nextInt(5));
            int[] p = new int[n]; int sum = 0;
            for (int i = 0; i < n; i++) { p[i] = 1 + rnd.nextInt(9); sum += p[i]; }
            if (sum % 2 == 0) { p[0]++; sum++; }    // odd total: no ties, as the problem promises
            int alice = aliceTotal(p, 0, n - 1, true);
            assert stoneGame(p) == (2 * alice > sum);
            assert stoneGame(p);                     // even number of piles: Alice always wins
        }
        System.out.println("StoneGame: OK");
    }
}
