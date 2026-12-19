import java.util.ArrayList;
import java.util.List;
import java.util.Random;

public class Knapsack01 {

    // dp[i][w] = best value using only the first i items, with capacity w.
    public static int[][] table(int[] wt, int[] val, int cap) {
        int n = wt.length;
        int[][] dp = new int[n + 1][cap + 1];     // row 0: no items, value 0
        for (int i = 1; i <= n; i++) {
            for (int w = 0; w <= cap; w++) {
                dp[i][w] = dp[i - 1][w];          // skip item i-1
                if (wt[i - 1] <= w)               // take it, if it fits
                    dp[i][w] = Math.max(dp[i][w],
                            val[i - 1] + dp[i - 1][w - wt[i - 1]]);
            }
        }
        return dp;
    }

    // Walk up from the corner: a cell that differs from the one above took its item.
    public static List<Integer> chosen(int[] wt, int[] val, int cap) {
        int[][] dp = table(wt, val, cap);
        List<Integer> picked = new ArrayList<>();
        int w = cap;
        for (int i = wt.length; i >= 1; i--) {
            if (dp[i][w] != dp[i - 1][w]) {
                picked.add(0, i - 1);
                w -= wt[i - 1];
            }
        }
        return picked;
    }

    // One row, capacity loop DOWNWARD: each item is used at most once.
    public static int bestOneRow(int[] wt, int[] val, int cap) {
        int[] dp = new int[cap + 1];
        for (int i = 0; i < wt.length; i++)
            for (int w = cap; w >= wt[i]; w--)
                dp[w] = Math.max(dp[w], dp[w - wt[i]] + val[i]);
        return dp[cap];
    }

    // One row, capacity loop UPWARD: unlimited copies (unbounded knapsack).
    public static int bestUnbounded(int[] wt, int[] val, int cap) {
        int[] dp = new int[cap + 1];
        for (int i = 0; i < wt.length; i++)
            for (int w = wt[i]; w <= cap; w++)
                dp[w] = Math.max(dp[w], dp[w - wt[i]] + val[i]);
        return dp[cap];
    }

    private static int brute(int[] wt, int[] val, int cap) {
        int best = 0;
        for (int mask = 0; mask < (1 << wt.length); mask++) {
            int w = 0, v = 0;
            for (int i = 0; i < wt.length; i++)
                if ((mask >> i & 1) == 1) { w += wt[i]; v += val[i]; }
            if (w <= cap) best = Math.max(best, v);
        }
        return best;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        int[] wt = {1, 3, 4, 5}, val = {1, 4, 5, 7};
        assert table(wt, val, 7)[4][7] == 9;                       // items B and C
        assert chosen(wt, val, 7).equals(List.of(1, 2));
        assert bestOneRow(wt, val, 7) == 9;
        assert bestOneRow(new int[]{2, 3}, new int[]{3, 4}, 7) == 7;     // 0/1
        assert bestUnbounded(new int[]{2, 3}, new int[]{3, 4}, 7) == 10; // 2 + 2 + 3
        Random rnd = new Random(19);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(6), cap = rnd.nextInt(15);
            int[] w = new int[n], v = new int[n];
            for (int i = 0; i < n; i++) { w[i] = 1 + rnd.nextInt(7); v[i] = 1 + rnd.nextInt(20); }
            int b = brute(w, v, cap);
            assert table(w, v, cap)[n][cap] == b;
            assert bestOneRow(w, v, cap) == b;
            int sw = 0, sv = 0;
            for (int i : chosen(w, v, cap)) { sw += w[i]; sv += v[i]; }
            assert sw <= cap && sv == b;
        }
        System.out.println("Knapsack01: OK");
    }
}
