import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

/**
 * Take one or split: on a turn choose one pile and either remove exactly one stone, or split it
 * into two non-empty piles. The player who cannot move loses. Sprague-Grundy: a split creates a
 * sum of two games, so its value is g(a) XOR g(b). Checked against a brute-force search.
 * Mirrors pages/42-game-theory.html#p-split-piles.
 */
public class SplitPiles {

    public static int[] grundy(int maxN) {
        int[] g = new int[maxN + 1];
        for (int n = 1; n <= maxN; n++) {
            boolean[] seen = new boolean[n + 2];
            seen[g[n - 1]] = true;                           // remove one stone
            for (int a = 1; a <= n / 2; a++)
                seen[g[a] ^ g[n - a]] = true;                // split into a and n - a: a sum of two games
            int mex = 0;
            while (seen[mex]) mex++;
            g[n] = mex;
        }
        return g;
    }

    public static boolean firstPlayerWins(int[] piles) {
        int max = Arrays.stream(piles).max().orElse(0);
        int[] g = grundy(max);
        int x = 0;
        for (int p : piles) x ^= g[p];
        return x != 0;
    }

    // Brute force over sorted multisets of piles, for cross-checking.
    static boolean win(int[] piles, Map<String, Boolean> memo) {
        int[] s = Arrays.stream(piles).filter(p -> p > 0).sorted().toArray();
        String key = Arrays.toString(s);
        Boolean seen = memo.get(key);
        if (seen != null) return seen;
        boolean res = false;
        for (int i = 0; i < s.length && !res; i++) {
            int[] t = s.clone(); t[i]--;
            if (!win(t, memo)) res = true;
            for (int a = 1; a <= s[i] / 2 && !res; a++) {
                int[] u = Arrays.copyOf(s, s.length + 1);
                u[i] = a; u[s.length] = s[i] - a;
                if (!win(u, memo)) res = true;
            }
        }
        memo.put(key, res);
        return res;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert Arrays.equals(Arrays.copyOf(grundy(10), 11), new int[]{0, 1, 2, 0, 2, 0, 2, 0, 2, 0, 2});
        assert !firstPlayerWins(new int[]{3});
        assert firstPlayerWins(new int[]{4});
        assert !firstPlayerWins(new int[]{1, 1});
        assert firstPlayerWins(new int[]{2, 3});
        Map<String, Boolean> memo = new HashMap<>();
        for (int a = 0; a <= 7; a++)
            for (int b = 0; b <= 7; b++)
                for (int c = 0; c <= 4; c++)
                    assert firstPlayerWins(new int[]{a, b, c}) == win(new int[]{a, b, c}, memo) : a + " " + b + " " + c;
        System.out.println("SplitPiles: OK");
    }
}
