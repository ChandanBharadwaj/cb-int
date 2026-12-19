import java.util.Random;

/**
 * LeetCode 398 — Random Pick Index. Reservoir sampling over the indexes that hold the target,
 * so the array is never copied or indexed by value.
 * Mirrors pages/43-randomized-algorithms.html#lc398.
 */
public class RandomPickIndex {

    static class Solution {
        private final int[] nums;
        private final Random rnd;
        Solution(int[] nums) { this(nums, new Random()); }
        Solution(int[] nums, Random rnd) { this.nums = nums; this.rnd = rnd; }

        public int pick(int target) {
            int chosen = -1, matches = 0;
            for (int i = 0; i < nums.length; i++) {
                if (nums[i] != target) continue;
                matches++;
                if (rnd.nextInt(matches) == 0) chosen = i;      // the m-th match wins with chance 1/m
            }
            return chosen;
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution(new int[]{1, 2, 3, 3, 3}, new Random(3));
        int[] count = new int[5];
        int runs = 30_000;
        for (int i = 0; i < runs; i++) count[s.pick(3)]++;
        assert count[0] == 0 && count[1] == 0;
        for (int i = 2; i <= 4; i++) assert Math.abs(count[i] - runs / 3) < 500 : i + " " + count[i];
        assert s.pick(1) == 0 && s.pick(2) == 1;
        System.out.println("RandomPickIndex: OK");
    }
}
