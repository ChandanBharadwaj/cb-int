/**
 * LeetCode 1510 — Stone Game IV. Remove any non-zero square number of stones;
 * the player who cannot move loses. Win/lose DP with sqrt(n) moves per position.
 * Mirrors pages/42-game-theory.html#lc1510.
 */
public class StoneGameIV {

    public static boolean winnerSquareGame(int n) {
        boolean[] win = new boolean[n + 1];          // win[0] = false: no move
        for (int i = 1; i <= n; i++)
            for (int k = 1; k * k <= i; k++)
                if (!win[i - k * k]) { win[i] = true; break; }
        return win[n];
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert winnerSquareGame(1);
        assert !winnerSquareGame(2);
        assert winnerSquareGame(4);
        assert !winnerSquareGame(7);
        assert !winnerSquareGame(17);
        for (int k = 1; k <= 300; k++) assert winnerSquareGame(k * k);   // a perfect square: take it all
        System.out.println("StoneGameIV: OK");
    }
}
