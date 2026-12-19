import java.util.*;

/**
 * LeetCode 307 — Range Sum Query - Mutable, with square-root decomposition.
 * Mirrors pages/45-advanced-range-queries.html#lc307.
 */
public class NumArraySqrt {

    //<page>
    static class NumArray {
        private final int[] nums, block;
        private final int B;

        public NumArray(int[] nums) {
            this.nums = nums.clone();
            B = Math.max(1, (int) Math.ceil(Math.sqrt(nums.length)));
            block = new int[(nums.length + B - 1) / B];
            for (int i = 0; i < nums.length; i++) block[i / B] += nums[i];
        }

        public void update(int index, int val) {      // O(1)
            block[index / B] += val - nums[index];
            nums[index] = val;
        }

        public int sumRange(int left, int right) {    // O(sqrt n)
            int s = 0;
            while (left <= right && left % B != 0) s += nums[left++];   // up to a block start
            while (left + B - 1 <= right) {                             // whole blocks
                s += block[left / B];
                left += B;
            }
            while (left <= right) s += nums[left++];                    // the tail
            return s;
        }
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        NumArray na = new NumArray(new int[]{1, 3, 5});
        assert na.sumRange(0, 2) == 9;
        na.update(1, 2);
        assert na.sumRange(0, 2) == 8;
        Random rnd = new Random(307);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(30);
            int[] ref = new int[n];
            for (int i = 0; i < n; i++) ref[i] = rnd.nextInt(201) - 100;
            NumArray a = new NumArray(ref);
            for (int op = 0; op < 50; op++) {
                int l = rnd.nextInt(n), r = rnd.nextInt(n);
                if (l > r) { int x = l; l = r; r = x; }
                if (rnd.nextBoolean()) { int v = rnd.nextInt(201) - 100; a.update(l, v); ref[l] = v; }
                else { int w = 0; for (int i = l; i <= r; i++) w += ref[i]; assert a.sumRange(l, r) == w; }
            }
        }
        System.out.println("NumArraySqrt ok");
    }
}
