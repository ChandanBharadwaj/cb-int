import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Random;
import java.util.Set;

/**
 * LeetCode 519 — Random Flip Matrix. A Fisher-Yates shuffle over the m*n cell numbers that is
 * never stored: a HashMap remembers only the slots that were swapped.
 * Mirrors pages/43-randomized-algorithms.html#lc519.
 */
public class RandomFlipMatrix {

    static class Solution {
        private final int rows, cols;
        private int remaining;
        private final Map<Integer, Integer> moved = new HashMap<>();   // slot -> cell it now holds
        private final Random rnd;

        Solution(int m, int n) { this(m, n, new Random()); }
        Solution(int m, int n, Random rnd) { rows = m; cols = n; remaining = m * n; this.rnd = rnd; }

        public int[] flip() {
            int j = rnd.nextInt(remaining--);             // pick a slot among 0..remaining-1
            int cell = moved.getOrDefault(j, j);          // what that slot holds now
            // move the last unflipped slot's cell into slot j, like the Fisher-Yates swap
            moved.put(j, moved.getOrDefault(remaining, remaining));
            moved.remove(remaining);                      // the last slot is no longer in play
            return new int[]{cell / cols, cell % cols};
        }

        public void reset() { moved.clear(); remaining = rows * cols; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution(3, 4, new Random(8));
        for (int round = 0; round < 3; round++) {
            Set<Integer> seen = new HashSet<>();
            for (int t = 0; t < 12; t++) {
                int[] p = s.flip();
                assert p[0] >= 0 && p[0] < 3 && p[1] >= 0 && p[1] < 4;
                assert seen.add(p[0] * 4 + p[1]) : "cell flipped twice";
            }
            assert seen.size() == 12;
            s.reset();
        }
        Solution big = new Solution(10_000, 10_000, new Random(1));   // 10^8 cells, no array
        Set<Long> got = new HashSet<>();
        for (int t = 0; t < 1_000; t++) { int[] p = big.flip(); assert got.add(p[0] * 10_000L + p[1]); }
        int[] first = new int[6];                                    // first flip of a 2x3: each cell 1/6
        for (int t = 0; t < 30_000; t++) { Solution x = new Solution(2, 3, new Random(t)); int[] p = x.flip(); first[p[0] * 3 + p[1]]++; }
        for (int c : first) assert Math.abs(c - 5_000) < 400 : c;
        System.out.println("RandomFlipMatrix: OK");
    }
}
