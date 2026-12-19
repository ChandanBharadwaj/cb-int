import java.util.Arrays;

/**
 * Sprague-Grundy numbers for a subtraction game (take any amount in `moves` from one pile),
 * and the XOR rule for a sum of piles, checked against a brute-force win/lose search.
 * Mirrors pages/42-game-theory.html#grundy.
 */
public class Grundy {

    // g[n] = mex of { g[n - m] : m in moves, m <= n }.
    public static int[] grundy(int[] moves, int maxN) {
        int[] g = new int[maxN + 1];
        for (int n = 1; n <= maxN; n++) {
            boolean[] seen = new boolean[moves.length + 1];   // mex of k values is at most k
            for (int m : moves)
                if (m <= n && g[n - m] <= moves.length) seen[g[n - m]] = true;
            int mex = 0;
            while (seen[mex]) mex++;
            g[n] = mex;
        }
        return g;
    }

    // The player to move wins the sum of piles exactly when the XOR of their Grundy numbers is not 0.
    public static boolean firstPlayerWins(int[] moves, int[] piles) {
        int max = Arrays.stream(piles).max().orElse(0);
        int[] g = grundy(moves, max);
        int x = 0;
        for (int p : piles) x ^= g[p];
        return x != 0;
    }

    // Brute force on two piles, for cross-checking.
    static boolean win2(int[] moves, int a, int b, Boolean[][] memo) {
        if (memo[a][b] != null) return memo[a][b];
        boolean res = false;
        for (int m : moves) {
            if (m <= a && !win2(moves, a - m, b, memo)) res = true;
            if (m <= b && !win2(moves, a, b - m, memo)) res = true;
        }
        return memo[a][b] = res;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        // Take 1, 2 or 3: g(n) = n mod 4, the Nim Game pattern.
        int[] g = grundy(new int[]{1, 2, 3}, 12);
        for (int n = 0; n <= 12; n++) assert g[n] == n % 4;
        // Take 1, 3 or 4: the pattern repeats every 7: 0 1 0 1 2 3 2.
        assert Arrays.equals(grundy(new int[]{1, 3, 4}, 7), new int[]{0, 1, 0, 1, 2, 3, 2, 0});
        int[][] sets = {{1, 2, 3}, {1, 3, 4}, {2, 5}, {1, 4}, {2, 3, 7}};
        for (int[] mv : sets) {
            Boolean[][] memo = new Boolean[21][21];
            for (int a = 0; a <= 20; a++)
                for (int b = 0; b <= 20; b++)
                    assert firstPlayerWins(mv, new int[]{a, b}) == win2(mv, a, b, memo)
                            : Arrays.toString(mv) + " " + a + " " + b;
        }
        System.out.println("Grundy: OK");
    }
}
