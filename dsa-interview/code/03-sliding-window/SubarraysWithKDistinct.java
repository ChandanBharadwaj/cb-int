import java.util.HashMap;
import java.util.Map;

public class SubarraysWithKDistinct {

    // LeetCode 992. "Exactly k" cannot be kept true by one grow/shrink pass,
    // but "at most k" can. Count that twice and subtract.
    public static int subarraysWithKDistinct(int[] nums, int k) {
        return atMost(nums, k) - atMost(nums, k - 1);   // exact = difference of two monotone counts
    }

    private static int atMost(int[] nums, int k) {
        Map<Integer, Integer> count = new HashMap<>();
        int res = 0, left = 0;
        for (int right = 0; right < nums.length; right++) {
            count.merge(nums[right], 1, Integer::sum);
            while (count.size() > k) {                  // standard shrink-to-valid
                int v = nums[left++];
                if (count.merge(v, -1, Integer::sum) == 0) count.remove(v);
            }
            res += right - left + 1;    // every start in [left..right] ends a valid subarray here
        }
        return res;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert subarraysWithKDistinct(new int[]{1, 2, 1, 2, 3}, 2) == 7;
        assert subarraysWithKDistinct(new int[]{1, 2, 1, 3, 4}, 3) == 3;
        assert subarraysWithKDistinct(new int[]{1, 1, 1}, 1) == 6;
        assert subarraysWithKDistinct(new int[]{1, 2, 3}, 4) == 0;
        System.out.println("SubarraysWithKDistinct: OK");
    }
}
