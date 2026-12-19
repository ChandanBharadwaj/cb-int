import java.util.HashMap;
import java.util.Map;

/** The worked example from the 45-minute timeline: LeetCode 560, Subarray Sum Equals K. */
public class SubarraySumK {

    // Brute force: every start i, extend the end j with a running sum. O(n^2) time, O(1) space.
    static int bruteForce(int[] a, int k) {
        int ans = 0;
        for (int i = 0; i < a.length; i++) {
            int sum = 0;
            for (int j = i; j < a.length; j++) {
                sum += a[j];
                if (sum == k) ans++;
            }
        }
        return ans;
    }

    // Prefix sums + HashMap. The run i..j sums to k exactly when prefix(j+1) - prefix(i) == k,
    // so for each prefix we count earlier prefixes equal to prefix - k. O(n) time, O(n) space.
    static int subarraySum(int[] a, int k) {
        Map<Integer, Integer> count = new HashMap<>();
        count.put(0, 1);                       // the empty prefix, so runs starting at 0 count
        int prefix = 0, ans = 0;
        for (int x : a) {
            prefix += x;
            ans += count.getOrDefault(prefix - k, 0);   // look up first...
            count.merge(prefix, 1, Integer::sum);       // ...then record this prefix
        }
        return ans;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        assert subarraySum(new int[]{1, -1, 1}, 1) == 3 : "the hand-worked example";
        assert subarraySum(new int[]{1, 1, 1}, 2) == 2;
        assert subarraySum(new int[]{1, 2, 3}, 3) == 2;
        assert subarraySum(new int[]{}, 0) == 0 : "empty array";
        assert subarraySum(new int[]{0, 0}, 0) == 3 : "k = 0: [0], [0], [0, 0]";
        assert subarraySum(new int[]{5}, 5) == 1;

        // Random cross-check against the brute force, including negatives.
        java.util.Random rnd = new java.util.Random(26);
        for (int t = 0; t < 500; t++) {
            int[] a = new int[rnd.nextInt(12)];
            for (int i = 0; i < a.length; i++) a[i] = rnd.nextInt(11) - 5;
            int k = rnd.nextInt(11) - 5;
            assert subarraySum(a, k) == bruteForce(a, k) : java.util.Arrays.toString(a) + " k=" + k;
        }
        System.out.println("SubarraySumK: OK");
    }
}
