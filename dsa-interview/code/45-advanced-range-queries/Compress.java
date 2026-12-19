import java.util.*;

/**
 * Coordinate compression: map values to ranks 0..m-1 that keep their order.
 * Mirrors pages/45-advanced-range-queries.html#compress.
 */
public class Compress {

    //<page>
    /** Sorted distinct values of a. Rank of x = its index here. */
    static int[] distinctSorted(int[] a) {
        int[] s = a.clone();
        Arrays.sort(s);
        int m = 0;
        for (int i = 0; i < s.length; i++)
            if (i == 0 || s[i] != s[i - 1]) s[m++] = s[i];   // keep the first of each run
        return Arrays.copyOf(s, m);
    }

    /** Index of the first value >= x (= how many values are < x). Works for x not in vals. */
    static int lowerBound(int[] vals, long x) {
        int lo = 0, hi = vals.length;
        while (lo < hi) {
            int mid = (lo + hi) >>> 1;
            if (vals[mid] < x) lo = mid + 1; else hi = mid;
        }
        return lo;
    }

    /** Ranks: equal values get equal ranks, order is kept, ranks are 0..m-1 with no gaps. */
    static int[] ranks(int[] a) {
        int[] vals = distinctSorted(a);
        int[] r = new int[a.length];
        for (int i = 0; i < a.length; i++) r[i] = lowerBound(vals, a[i]);
        return r;
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        int[] a = {1000000000, -5, 42, 42, 7, -5};
        assert Arrays.equals(distinctSorted(a), new int[]{-5, 7, 42, 1000000000});
        assert Arrays.equals(ranks(a), new int[]{3, 0, 2, 2, 1, 0});
        int[] v = distinctSorted(a);
        assert lowerBound(v, 8) == 2 && lowerBound(v, -100) == 0 && lowerBound(v, 2000000000L) == 4;
        Random rnd = new Random(1);
        for (int t = 0; t < 500; t++) {
            int n = 1 + rnd.nextInt(20);
            int[] b = new int[n];
            for (int i = 0; i < n; i++) b[i] = rnd.nextInt(11) - 5;
            int[] r = ranks(b);
            for (int i = 0; i < n; i++) for (int j = 0; j < n; j++)
                assert Integer.compare(b[i], b[j]) == Integer.compare(r[i], r[j]);
            int max = -1; for (int x : r) max = Math.max(max, x);
            assert max + 1 == distinctSorted(b).length;
        }
        System.out.println("Compress ok");
    }
}
