import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

/**
 * LeetCode 1908 — Game of Nim. Remove any positive number of stones from one pile;
 * whoever cannot move loses. Brute-force memo over states, then Bouton's XOR rule.
 * Mirrors pages/42-game-theory.html#lc1908.
 */
public class GameOfNim {

    public static boolean nimGame(int[] piles) {
        int x = 0;
        for (int p : piles) x ^= p;
        return x != 0;                               // nonzero XOR: the player to move wins
    }

    // ---- the follow-up: search every state, sorted so equal states share one key ----
    public static boolean nimGameBrute(int[] piles) {
        return win(piles.clone(), new HashMap<>());
    }
    static boolean win(int[] piles, Map<String, Boolean> memo) {
        int[] s = piles.clone();
        Arrays.sort(s);
        String key = Arrays.toString(s);
        Boolean seen = memo.get(key);
        if (seen != null) return seen;
        boolean res = false;
        for (int i = 0; i < s.length && !res; i++)
            for (int take = 1; take <= s[i] && !res; take++) {
                s[i] -= take;
                if (!win(s, memo)) res = true;       // a move that leaves the opponent losing
                s[i] += take;
            }
        memo.put(key, res);                          // no stones at all: res stays false
        return res;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert nimGame(new int[]{1});
        assert !nimGame(new int[]{1, 1});
        assert !nimGame(new int[]{1, 2, 3});
        assert nimGame(new int[]{3, 4, 5});
        java.util.Random rnd = new java.util.Random(3);
        for (int t = 0; t < 200; t++) {
            int n = 1 + rnd.nextInt(4);
            int[] p = new int[n];
            for (int i = 0; i < n; i++) p[i] = 1 + rnd.nextInt(7);
            assert nimGame(p) == nimGameBrute(p) : Arrays.toString(p);
        }
        System.out.println("GameOfNim: OK");
    }
}
