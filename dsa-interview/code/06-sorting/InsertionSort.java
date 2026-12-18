import java.util.Arrays;
import java.util.Random;

public class InsertionSort {

    // Keep a sorted group on the left. Take the next item (the key) and shift
    // every bigger item one place right until the key's slot is found.
    // O(n^2) worst case, O(n) on sorted input, O(1) extra space, stable.
    public static void insertionSort(int[] a) {
        for (int i = 1; i < a.length; i++) {
            int key = a[i];                   // the item being inserted
            int j = i - 1;
            while (j >= 0 && a[j] > key) {    // strictly greater: equal items never pass each other
                a[j + 1] = a[j];              // shift the bigger item one place right
                j--;
            }
            a[j + 1] = key;                   // drop the key into the gap
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        int[] a = {5, 2, 8, 1, 9, 3, 7, 4};
        insertionSort(a);
        assert Arrays.equals(a, new int[]{1, 2, 3, 4, 5, 7, 8, 9});
        int[] empty = {};
        insertionSort(empty);
        int[] one = {7};
        insertionSort(one);
        assert one[0] == 7;
        Random rnd = new Random(6);
        for (int t = 0; t < 300; t++) {          // cross-check against the library
            int[] x = new int[rnd.nextInt(40)];
            for (int i = 0; i < x.length; i++) x[i] = rnd.nextInt(21) - 10;
            int[] want = x.clone();
            Arrays.sort(want);
            insertionSort(x);
            assert Arrays.equals(x, want);
        }
        System.out.println("InsertionSort: OK");
    }
}
