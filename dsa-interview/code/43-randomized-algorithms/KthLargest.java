import java.util.Arrays;
import java.util.Random;

/**
 * LeetCode 215 — Kth Largest Element in an Array, by quickselect with a random pivot.
 * Three-way partition, so arrays full of equal values stay linear.
 * Mirrors pages/43-randomized-algorithms.html#lc215.
 */
public class KthLargest {

    private static final Random RND = new Random();

    public static int findKthLargest(int[] nums, int k) {
        int target = nums.length - k;                 // k-th largest = index n-k in sorted order
        int lo = 0, hi = nums.length - 1;
        while (true) {
            int pivot = nums[lo + RND.nextInt(hi - lo + 1)];
            // three zones: [lo, lt) < pivot, [lt, i) == pivot, (gt, hi] > pivot
            int lt = lo, i = lo, gt = hi;
            while (i <= gt) {
                if (nums[i] < pivot) swap(nums, lt++, i++);
                else if (nums[i] > pivot) swap(nums, i, gt--);
                else i++;
            }
            if (target < lt) hi = lt - 1;             // answer is among the smaller values
            else if (target > gt) lo = gt + 1;        // answer is among the larger values
            else return pivot;                        // target index holds a copy of the pivot
        }
    }

    private static void swap(int[] a, int i, int j) { int t = a[i]; a[i] = a[j]; a[j] = t; }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert findKthLargest(new int[]{3, 2, 1, 5, 6, 4}, 2) == 5;
        assert findKthLargest(new int[]{3, 2, 3, 1, 2, 4, 5, 5, 6}, 4) == 4;
        assert findKthLargest(new int[]{7}, 1) == 7;
        int[] same = new int[100_000];
        Arrays.fill(same, 9);
        assert findKthLargest(same, 50_000) == 9;    // linear thanks to the equal zone
        Random r = new Random(1);
        for (int t = 0; t < 300; t++) {
            int n = 1 + r.nextInt(40);
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = r.nextInt(21) - 10;
            int[] s = a.clone();
            Arrays.sort(s);
            int k = 1 + r.nextInt(n);
            assert findKthLargest(a.clone(), k) == s[n - k];
        }
        System.out.println("KthLargest: OK");
    }
}
