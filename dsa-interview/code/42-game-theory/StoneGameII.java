/**
 * LeetCode 1140 — Stone Game II. Take all stones of the first X remaining piles,
 * 1 <= X <= 2M, then M = max(M, X). Return the most stones Alice can get.
 * State (i, M); the mover gets suffix[i] minus what the opponent gets afterwards.
 * Mirrors pages/42-game-theory.html#lc1140.
 */
public class StoneGameII {

    public static int stoneGameII(int[] piles) {
        int n = piles.length;
        int[] suffix = new int[n + 1];               // suffix[i] = stones in piles i..n-1
        for (int i = n - 1; i >= 0; i--) suffix[i] = suffix[i + 1] + piles[i];
        int[][] dp = new int[n + 1][n + 1];          // dp[i][m] = mover's best haul from i with M = m
        for (int i = n - 1; i >= 0; i--)
            for (int m = 1; m <= n; m++) {
                if (i + 2 * m >= n) { dp[i][m] = suffix[i]; continue; }   // can take everything
                int best = 0;
                for (int x = 1; x <= 2 * m; x++)
                    best = Math.max(best, suffix[i] - dp[i + x][Math.max(m, x)]);
                dp[i][m] = best;
            }
        return dp[0][1];
    }

    // Plain recursion over the same state, for cross-checking.
    static int slow(int[] p, int i, int m) {
        if (i >= p.length) return 0;
        int rest = 0; for (int j = i; j < p.length; j++) rest += p[j];
        int best = 0;
        for (int x = 1; x <= 2 * m && i + x <= p.length; x++)
            best = Math.max(best, rest - slow(p, i + x, Math.max(m, x)));
        return best;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert stoneGameII(new int[]{2, 7, 9, 4, 4}) == 10;
        assert stoneGameII(new int[]{1, 2, 3, 4, 5, 100}) == 104;
        assert stoneGameII(new int[]{5}) == 5;
        java.util.Random rnd = new java.util.Random(11);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(9);
            int[] p = new int[n];
            for (int i = 0; i < n; i++) p[i] = 1 + rnd.nextInt(20);
            assert stoneGameII(p) == slow(p, 0, 1);
        }
        System.out.println("StoneGameII: OK");
    }
}
