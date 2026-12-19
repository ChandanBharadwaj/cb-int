import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;
import java.util.Random;

/**
 * LeetCode 384 — Shuffle an Array, with Fisher-Yates.
 * Mirrors pages/43-randomized-algorithms.html#lc384.
 */
public class ShuffleArray {

    static class Solution {
        private final int[] original;
        private final Random rnd;

        Solution(int[] nums) { this(nums, new Random()); }
        Solution(int[] nums, Random rnd) { this.original = nums.clone(); this.rnd = rnd; }

        public int[] reset() { return original.clone(); }

        public int[] shuffle() {
            int[] a = original.clone();
            for (int i = a.length - 1; i > 0; i--) {
                int j = rnd.nextInt(i + 1);           // 0..i inclusive: i itself must be possible
                int t = a[i]; a[i] = a[j]; a[j] = t;
            }
            return a;
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution(new int[]{1, 2, 3}, new Random(42));
        Map<String, Integer> count = new HashMap<>();
        int runs = 60_000;
        for (int i = 0; i < runs; i++) {
            int[] p = s.shuffle();
            int[] sorted = p.clone(); Arrays.sort(sorted);
            assert Arrays.equals(sorted, new int[]{1, 2, 3});    // a permutation, nothing lost
            count.merge(Arrays.toString(p), 1, Integer::sum);
        }
        assert count.size() == 6;
        for (int c : count.values()) assert Math.abs(c - runs / 6) < 600 : count;  // each order near 10,000
        assert Arrays.equals(s.reset(), new int[]{1, 2, 3});
        System.out.println("ShuffleArray: OK " + count);
    }
}
