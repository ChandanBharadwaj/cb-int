import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class MergeIntersect {

    // Merge two sorted arrays into one sorted array.
    // One pointer per input; each step takes the smaller front value.
    public static int[] merge(int[] a, int[] b) {
        int[] out = new int[a.length + b.length];
        int i = 0, j = 0, k = 0;
        while (i < a.length && j < b.length) {
            if (a[i] <= b[j]) out[k++] = a[i++];   // <= : on a tie take from a (stable)
            else              out[k++] = b[j++];
        }
        while (i < a.length) out[k++] = a[i++];    // one side is empty:
        while (j < b.length) out[k++] = b[j++];    // copy the rest of the other
        return out;
    }

    // Values present in both sorted, duplicate-free arrays (for example two posting lists).
    public static List<Integer> intersect(int[] a, int[] b) {
        List<Integer> out = new ArrayList<>();
        int i = 0, j = 0;
        while (i < a.length && j < b.length) {
            if (a[i] == b[j]) { out.add(a[i]); i++; j++; }
            else if (a[i] < b[j]) i++;             // a[i] is too small to appear later in b
            else j++;                              // b[j] is too small to appear later in a
        }
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert Arrays.equals(merge(new int[]{2, 5, 8, 12, 16, 23}, new int[]{1, 5, 9, 12, 23, 30}),
                new int[]{1, 2, 5, 5, 8, 9, 12, 12, 16, 23, 23, 30});
        assert Arrays.equals(merge(new int[]{}, new int[]{1, 2}), new int[]{1, 2});
        assert Arrays.equals(merge(new int[]{3}, new int[]{}), new int[]{3});
        assert Arrays.equals(merge(new int[]{1, 1}, new int[]{1}), new int[]{1, 1, 1});
        assert intersect(new int[]{2, 5, 8, 12, 16, 23}, new int[]{1, 5, 9, 12, 23, 30}).equals(List.of(5, 12, 23));
        assert intersect(new int[]{1, 2, 3}, new int[]{4, 5}).isEmpty();
        assert intersect(new int[]{}, new int[]{4, 5}).isEmpty();
        assert intersect(new int[]{7}, new int[]{7}).equals(List.of(7));
        System.out.println("MergeIntersect: OK");
    }
}
