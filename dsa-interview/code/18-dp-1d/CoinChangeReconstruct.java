import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class CoinChangeReconstruct {

    // Same table as CoinChange, plus one extra array:
    // last[a] = the coin that was added last in the best way to make amount a.
    // Walking last[] back from the target lists the coins themselves.
    public static List<Integer> fewestCoins(int[] coins, int amount) {
        int[] dp = new int[amount + 1];
        int[] last = new int[amount + 1];
        Arrays.fill(dp, amount + 1);            // "infinity": no way found yet
        dp[0] = 0;
        for (int a = 1; a <= amount; a++) {
            for (int c : coins) {
                if (c <= a && dp[a - c] + 1 < dp[a]) {
                    dp[a] = dp[a - c] + 1;
                    last[a] = c;                // remember WHICH choice won
                }
            }
        }
        if (dp[amount] > amount) return null;   // unreachable
        List<Integer> used = new ArrayList<>();
        for (int a = amount; a > 0; a -= last[a]) {
            used.add(last[a]);                  // undo one coin per step
        }
        return used;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert fewestCoins(new int[]{1, 3, 4}, 6).equals(List.of(3, 3));
        List<Integer> r = fewestCoins(new int[]{1, 2, 5}, 11);
        assert r.size() == 3 && r.stream().mapToInt(Integer::intValue).sum() == 11;
        assert fewestCoins(new int[]{2}, 3) == null;
        assert fewestCoins(new int[]{1}, 0).isEmpty();
        assert fewestCoins(new int[]{5, 7}, 12).equals(List.of(5, 7))
            || fewestCoins(new int[]{5, 7}, 12).equals(List.of(7, 5));
        System.out.println("CoinChangeReconstruct: OK");
    }
}
