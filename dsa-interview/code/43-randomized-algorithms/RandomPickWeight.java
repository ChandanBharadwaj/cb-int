import java.util.Random;

/**
 * LeetCode 528 — Random Pick with Weight. Prefix sums, one random ticket, binary search.
 * Mirrors pages/43-randomized-algorithms.html#lc528.
 */
public class RandomPickWeight {

    static class Solution {
        private final long[] prefix;          // prefix[i] = w[0] + ... + w[i]
        private final Random rnd;
        Solution(int[] w) { this(w, new Random()); }
        Solution(int[] w, Random rnd) {
            this.rnd = rnd;
            prefix = new long[w.length];
            long run = 0;
            for (int i = 0; i < w.length; i++) prefix[i] = run += w[i];
        }

        public int pickIndex() {
            long ticket = (long) (rnd.nextDouble() * prefix[prefix.length - 1]);  // 0 .. total-1
            int lo = 0, hi = prefix.length - 1;
            while (lo < hi) {                     // first i with prefix[i] > ticket
                int mid = (lo + hi) >>> 1;
                if (prefix[mid] > ticket) hi = mid; else lo = mid + 1;
            }
            return lo;
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution(new int[]{1, 3, 6}, new Random(5));
        int[] count = new int[3];
        int runs = 100_000;
        for (int i = 0; i < runs; i++) count[s.pickIndex()]++;
        assert Math.abs(count[0] - 10_000) < 700 : count[0];
        assert Math.abs(count[1] - 30_000) < 1_000 : count[1];
        assert Math.abs(count[2] - 60_000) < 1_000 : count[2];
        assert new Solution(new int[]{5}).pickIndex() == 0;
        System.out.println("RandomPickWeight: OK");
    }
}
