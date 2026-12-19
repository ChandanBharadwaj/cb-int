import java.util.Arrays;
import java.util.Random;

/**
 * Intersecting two sorted postings lists three ways, counting doc-id comparisons:
 * the plain two-pointer walk, the walk with skip pointers, and galloping (exponential) search.
 */
public class PostingsIntersect {
    static long comparisons;

    /** Plain walk: one comparison per step, at most |a| + |b| steps. */
    static int[] plain(int[] a, int[] b) {
        int[] out = new int[Math.min(a.length, b.length)];
        int i = 0, j = 0, n = 0;
        while (i < a.length && j < b.length) {
            comparisons++;
            if (a[i] == b[j]) { out[n++] = a[i]; i++; j++; }
            else if (a[i] < b[j]) i++;
            else j++;
        }
        return Arrays.copyOf(out, n);
    }

    /**
     * Skip pointers: every s-th entry of a list also knows the id s entries ahead (s = sqrt(length)).
     * If that id is still not past the other list's current id, everything in between is too small: jump.
     */
    static int[] withSkips(int[] a, int[] b) {
        int sa = Math.max(2, (int) Math.sqrt(a.length)), sb = Math.max(2, (int) Math.sqrt(b.length));
        int[] out = new int[Math.min(a.length, b.length)];
        int i = 0, j = 0, n = 0;
        while (i < a.length && j < b.length) {
            comparisons++;
            if (a[i] == b[j]) { out[n++] = a[i]; i++; j++; }
            else if (a[i] < b[j]) i = advance(a, i, sa, b[j]);
            else j = advance(b, j, sb, a[i]);
        }
        return Arrays.copyOf(out, n);
    }

    /** list[i] is smaller than target. Take skips while they do not overshoot, otherwise step by one. */
    private static int advance(int[] list, int i, int skip, int target) {
        boolean jumped = false;
        while (i % skip == 0 && i + skip < list.length) {      // i is an entry that carries a skip pointer
            comparisons++;
            if (list[i + skip] > target) break;                // the jump would pass the target
            i += skip; jumped = true;
        }
        return jumped ? i : i + 1;
    }

    /**
     * Galloping: for each id of the short list, look ahead in the long list 1, 2, 4, 8... entries
     * until you pass it, then binary-search the last stretch. O(|a| log(|b| / |a|)).
     */
    static int[] galloping(int[] small, int[] large) {
        int[] out = new int[small.length];
        int lo = 0, n = 0;
        for (int x : small) {
            int step = 1, hi = lo;
            while (hi < large.length && less(large[hi], x)) { lo = hi + 1; hi += step; step *= 2; }
            hi = Math.min(hi, large.length);
            while (lo < hi) {                                  // first index in [lo, hi) with large[idx] >= x
                int mid = (lo + hi) >>> 1;
                if (less(large[mid], x)) lo = mid + 1; else hi = mid;
            }
            if (lo == large.length) break;
            comparisons++;
            if (large[lo] == x) out[n++] = x;
        }
        return Arrays.copyOf(out, n);
    }
    private static boolean less(int a, int b) { comparisons++; return a < b; }

    /** n distinct sorted ids with random gaps of 1..maxGap. */
    static int[] sortedIds(int n, int maxGap, Random rnd) {
        int[] ids = new int[n];
        int id = 0;
        for (int i = 0; i < n; i++) { id += 1 + rnd.nextInt(maxGap); ids[i] = id; }
        return ids;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        int[] x = {2, 4, 8, 16, 19, 23, 28, 43}, y = {1, 2, 3, 5, 8, 41, 43, 51, 60, 71};
        assert Arrays.equals(plain(x, y), new int[]{2, 8, 43});
        assert Arrays.equals(withSkips(x, y), new int[]{2, 8, 43});
        assert Arrays.equals(galloping(x, y), new int[]{2, 8, 43});
        assert plain(new int[0], y).length == 0 && withSkips(x, new int[0]).length == 0 && galloping(new int[0], y).length == 0;

        // A rare term (100 documents) against a common one (100,000 documents).
        Random rnd = new Random(33);
        int[] common = sortedIds(100_000, 20, rnd), rare = sortedIds(100, 20_000, rnd);
        comparisons = 0; int[] p = plain(rare, common); long cPlain = comparisons;
        comparisons = 0; int[] s = withSkips(rare, common); long cSkip = comparisons;
        comparisons = 0; int[] g = galloping(rare, common); long cGallop = comparisons;
        assert Arrays.equals(p, s) && Arrays.equals(p, g) : "all three must return the same documents";
        assert cSkip * 3 < cPlain : "skips should save most of the work: " + cSkip + " vs " + cPlain;
        assert cGallop * 5 < cPlain : cGallop + " vs " + cPlain;

        // Two lists of similar length: nothing to jump over, so skips cannot help much.
        int[] d1 = sortedIds(50_000, 3, rnd), d2 = sortedIds(50_000, 3, rnd);
        comparisons = 0; int[] p2 = plain(d1, d2); long cPlain2 = comparisons;
        comparisons = 0; int[] s2 = withSkips(d1, d2); long cSkip2 = comparisons;
        assert Arrays.equals(p2, s2) && Arrays.equals(p2, galloping(d1, d2));

        System.out.printf("PostingsIntersect: OK (100 vs 100,000 ids: plain %,d, skips %,d, galloping %,d comparisons; "
                + "50,000 vs 50,000: plain %,d, skips %,d)%n", cPlain, cSkip, cGallop, cPlain2, cSkip2);
    }
}
