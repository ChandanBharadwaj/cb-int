/**
 * LeetCode 1025 — Divisor Game. Pick x with 0 < x < n and n % x == 0, replace n by n - x.
 * The player who cannot move loses. Win/lose DP, then the parity rule it reveals.
 * Mirrors pages/42-game-theory.html#lc1025.
 */
public class DivisorGame {

    public static boolean divisorGameDp(int n) {
        boolean[] win = new boolean[n + 1];          // win[1] = false: 1 has no proper divisor
        for (int i = 2; i <= n; i++)
            for (int x = 1; x * x <= i && !win[i]; x++) {
                if (i % x != 0) continue;
                // x and i / x are both divisors; each must be smaller than i
                if (!win[i - x]) win[i] = true;
                int y = i / x;
                if (y < i && !win[i - y]) win[i] = true;
            }
        return win[n];
    }

    public static boolean divisorGame(int n) {
        return n % 2 == 0;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert divisorGame(2) && !divisorGame(3);
        for (int n = 1; n <= 1000; n++) assert divisorGame(n) == divisorGameDp(n) : "n=" + n;
        System.out.println("DivisorGame: OK");
    }
}
