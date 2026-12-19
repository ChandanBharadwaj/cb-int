import java.util.Arrays;
import java.util.Random;

public class LcsVariants {

    // 1) Fill the full table, then walk back from the corner to spell one LCS.
    public static String lcsString(String a, String b) {
        int n = a.length(), m = b.length();
        int[][] dp = new int[n + 1][m + 1];
        for (int i = 1; i <= n; i++)
            for (int j = 1; j <= m; j++)
                dp[i][j] = a.charAt(i - 1) == b.charAt(j - 1)
                        ? dp[i - 1][j - 1] + 1
                        : Math.max(dp[i - 1][j], dp[i][j - 1]);
        StringBuilder out = new StringBuilder();
        int i = n, j = m;
        while (i > 0 && j > 0) {
            if (a.charAt(i - 1) == b.charAt(j - 1)) {
                out.append(a.charAt(i - 1));     // match: this letter is in the answer
                i--; j--;                        // step diagonally
            } else if (dp[i - 1][j] >= dp[i][j - 1]) {
                i--;                             // the value came from above
            } else {
                j--;                             // the value came from the left
            }
        }
        return out.reverse().toString();         // letters were collected last to first
    }

    // 2) Length only, with one row of the table: O(min(n, m)) memory.
    public static int lcsOneRow(String a, String b) {
        if (a.length() < b.length()) { String t = a; a = b; b = t; }
        int m = b.length();
        int[] row = new int[m + 1];              // row[j] = dp[i][j] for the current i
        for (int i = 1; i <= a.length(); i++) {
            int diag = 0;                        // dp[i-1][j-1], saved before overwrite
            for (int j = 1; j <= m; j++) {
                int up = row[j];                 // still dp[i-1][j]
                row[j] = a.charAt(i - 1) == b.charAt(j - 1)
                        ? diag + 1
                        : Math.max(up, row[j - 1]);
                diag = up;                       // becomes the diagonal for j+1
            }
        }
        return row[m];
    }

    // 3) Top-down: the same recurrence as a recursion with a memo.
    public static int lcsMemo(String a, String b) {
        int[][] memo = new int[a.length() + 1][b.length() + 1];
        for (int[] r : memo) Arrays.fill(r, -1);  // -1 = not solved yet
        return solve(a, b, a.length(), b.length(), memo);
    }

    private static int solve(String a, String b, int i, int j, int[][] memo) {
        if (i == 0 || j == 0) return 0;           // an empty prefix shares nothing
        if (memo[i][j] != -1) return memo[i][j];
        int best = a.charAt(i - 1) == b.charAt(j - 1)
                ? solve(a, b, i - 1, j - 1, memo) + 1
                : Math.max(solve(a, b, i - 1, j, memo), solve(a, b, i, j - 1, memo));
        return memo[i][j] = best;
    }

    private static boolean isSubsequence(String small, String big) {
        int k = 0;
        for (int i = 0; i < big.length() && k < small.length(); i++)
            if (big.charAt(i) == small.charAt(k)) k++;
        return k == small.length();
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert lcsString("ABCBDAB", "BDCAB").equals("BCAB");   // the page's widget default
        assert lcsString("abc", "def").isEmpty();
        assert lcsOneRow("abcde", "ace") == 3;
        assert lcsMemo("abcde", "ace") == 3;
        Random rnd = new Random(19);
        for (int t = 0; t < 500; t++) {
            String a = randomWord(rnd), b = randomWord(rnd);
            String s = lcsString(a, b);
            int len = lcsMemo(a, b);
            assert s.length() == len : a + " " + b;
            assert lcsOneRow(a, b) == len : a + " " + b;
            assert isSubsequence(s, a) && isSubsequence(s, b) : a + " " + b;
        }
        System.out.println("LcsVariants: OK");
    }

    private static String randomWord(Random rnd) {
        int n = rnd.nextInt(9);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) sb.append((char) ('a' + rnd.nextInt(3)));
        return sb.toString();
    }
}
