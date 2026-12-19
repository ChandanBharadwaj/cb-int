/**
 * LeetCode 292 — Nim Game. Take 1 to 3 stones; whoever takes the last stone wins.
 * Win/lose table first, then the pattern it reveals: n % 4 != 0.
 * Mirrors pages/42-game-theory.html#lc292.
 */
public class NimGame {

    // win[n] = true when the player to move with n stones left can force a win.
    public static boolean canWinNimTable(int n) {
        boolean[] win = new boolean[n + 1];          // win[0] = false: no stone to take, you already lost
        for (int i = 1; i <= n; i++)
            for (int take = 1; take <= 3 && take <= i; take++)
                if (!win[i - take]) { win[i] = true; break; }  // one move into a losing spot is enough
        return win[n];
    }

    public static boolean canWinNim(int n) {
        return n % 4 != 0;                           // multiples of 4 are the losing positions
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert !canWinNim(4);
        assert canWinNim(1) && canWinNim(2) && canWinNim(3);
        assert !canWinNim(8) && canWinNim(10);
        for (int n = 1; n <= 200; n++) assert canWinNim(n) == canWinNimTable(n) : "n=" + n;
        System.out.println("NimGame: OK");
    }
}
