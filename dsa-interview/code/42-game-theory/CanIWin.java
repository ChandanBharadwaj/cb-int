/**
 * LeetCode 464 — Can I Win. Players pick unused numbers 1..max and add them to a running
 * total; whoever makes it reach desiredTotal wins. Win/lose DP over a bitmask of used numbers.
 * Mirrors pages/42-game-theory.html#lc464.
 */
public class CanIWin {

    public static boolean canIWin(int max, int desiredTotal) {
        if (desiredTotal <= 0) return true;                       // already reached before any move
        if (max * (max + 1) / 2 < desiredTotal) return false;     // nobody can ever reach it
        return win(0, desiredTotal, max, new Boolean[1 << max]);
    }

    // mask: bit i-1 set when number i is used. The mask alone fixes what is left to reach,
    // so it is the whole state; `left` is passed along only for speed.
    static boolean win(int mask, int left, int max, Boolean[] memo) {
        if (memo[mask] != null) return memo[mask];
        boolean res = false;
        for (int i = 1; i <= max && !res; i++) {
            int bit = 1 << (i - 1);
            if ((mask & bit) != 0) continue;
            if (i >= left || !win(mask | bit, left - i, max, memo)) res = true;
        }
        return memo[mask] = res;
    }

    // Plain search with no memo, for cross-checking small inputs.
    static boolean slow(int mask, int left, int max) {
        for (int i = 1; i <= max; i++) {
            if ((mask & (1 << (i - 1))) != 0) continue;
            if (i >= left || !slow(mask | (1 << (i - 1)), left - i, max)) return true;
        }
        return false;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert !canIWin(10, 11);
        assert canIWin(10, 0);
        assert canIWin(10, 1);
        assert canIWin(4, 6);
        for (int m = 1; m <= 7; m++)
            for (int d = 1; d <= m * (m + 1) / 2; d++)
                assert canIWin(m, d) == slow(0, d, m) : m + " " + d;
        // 1..20 add up to exactly 210, so the total is reached only by the 20th pick, which is Bob's.
        assert !canIWin(20, 210);
        assert canIWin(19, 190);                                // 19 picks: the last one is Alice's
        System.out.println("CanIWin: OK");
    }
}
