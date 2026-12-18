import java.util.Arrays;

public class Partition {

    // Lomuto: one boundary (i) and one scanner (j), both moving left to right.
    // Rule kept true: a[lo..i) < pivot, a[i..j) >= pivot. Returns the pivot's final index.
    public static int lomuto(int[] a, int lo, int hi) {
        int pivot = a[hi];                    // last element is the pivot
        int i = lo;                           // next slot for a "small" value
        for (int j = lo; j < hi; j++) {
            if (a[j] < pivot) {
                swap(a, i, j);                // small value joins the left zone
                i++;
            }
        }
        swap(a, i, hi);                       // pivot lands between the zones
        return i;
    }

    // Hoare: two pointers walking toward each other. Returns j such that
    // every value in a[lo..j] <= every value in a[j+1..hi]. The pivot is NOT
    // guaranteed to sit at index j, so quicksort recurses on [lo..j] and [j+1..hi].
    public static int hoare(int[] a, int lo, int hi) {
        int pivot = a[lo + (hi - lo) / 2];    // middle element as the pivot
        int i = lo - 1, j = hi + 1;
        while (true) {
            do { i++; } while (a[i] < pivot); // skip values already on the correct side
            do { j--; } while (a[j] > pivot);
            if (i >= j) return j;             // pointers met: partition done
            swap(a, i, j);                    // both are on the wrong side: exchange
        }
    }

    // Dutch national flag for values 0, 1, 2.
    // Rule kept true: [0..low) are 0s, [low..mid) are 1s, [mid..high] unread, (high..n) are 2s.
    public static void dutchFlag(int[] a) {
        int low = 0, mid = 0, high = a.length - 1;
        while (mid <= high) {
            if (a[mid] == 0)      swap(a, low++, mid++);
            else if (a[mid] == 2) swap(a, mid, high--);   // mid stays: the new value is unread
            else                  mid++;
        }
    }

    private static void swap(int[] a, int i, int j) {
        int t = a[i]; a[i] = a[j]; a[j] = t;
    }

    private static void quickLomuto(int[] a, int lo, int hi) {
        if (lo >= hi) return;
        int p = lomuto(a, lo, hi);
        quickLomuto(a, lo, p - 1);
        quickLomuto(a, p + 1, hi);
    }

    private static void quickHoare(int[] a, int lo, int hi) {
        if (lo >= hi) return;
        int p = hoare(a, lo, hi);
        quickHoare(a, lo, p);
        quickHoare(a, p + 1, hi);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        int[] a = {5, 2, 8, 1, 9, 3, 7, 4};
        int p = lomuto(a, 0, a.length - 1);
        assert a[p] == 4 && p == 3;
        for (int i = 0; i < p; i++) assert a[i] < 4;
        for (int i = p + 1; i < a.length; i++) assert a[i] >= 4;

        int[] b = {5, 2, 8, 1, 9, 3, 7, 4};
        int q = hoare(b, 0, b.length - 1);
        int maxLeft = Integer.MIN_VALUE, minRight = Integer.MAX_VALUE;
        for (int i = 0; i <= q; i++) maxLeft = Math.max(maxLeft, b[i]);
        for (int i = q + 1; i < b.length; i++) minRight = Math.min(minRight, b[i]);
        assert maxLeft <= minRight;

        int[] same = {7, 7, 7, 7, 7, 7};
        assert lomuto(same.clone(), 0, 5) == 0;      // everything lands on one side
        assert hoare(same.clone(), 0, 5) == 2;       // split down the middle

        int[][] cases = {{}, {1}, {2, 1}, {3, 1, 2, 3, 1, 2}, {9, 8, 7, 6, 5, 4, 3, 2, 1}, {4, 4, 4, 4}, {1, 2, 3, 4, 5}};
        for (int[] c : cases) {
            int[] want = c.clone(); Arrays.sort(want);
            int[] x = c.clone(); quickLomuto(x, 0, x.length - 1);
            int[] y = c.clone(); quickHoare(y, 0, y.length - 1);
            assert Arrays.equals(x, want) && Arrays.equals(y, want);
        }

        int[] flag = {2, 0, 1, 2, 1, 0, 1, 2, 0};
        dutchFlag(flag);
        assert Arrays.equals(flag, new int[]{0, 0, 0, 1, 1, 1, 2, 2, 2});
        int[] f2 = {2, 2, 0};
        dutchFlag(f2);
        assert Arrays.equals(f2, new int[]{0, 2, 2});
        int[] f3 = {};
        dutchFlag(f3);
        System.out.println("Partition: OK");
    }
}
