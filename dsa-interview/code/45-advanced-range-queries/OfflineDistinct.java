import java.util.*;

/**
 * Distinct values in a[l..r], offline: sort queries by r, sweep, keep a 1 only at the last
 * occurrence of each value, and read a Fenwick range sum. Mirrors pages/45-advanced-range-queries.html#offline.
 */
public class OfflineDistinct {

    //<page>
    static int[] distinctInRanges(int[] a, int[][] queries) {   // queries[i] = {l, r}, inclusive
        int n = a.length, q = queries.length;
        Integer[] order = new Integer[q];
        for (int i = 0; i < q; i++) order[i] = i;
        Arrays.sort(order, Comparator.comparingInt(i -> queries[i][1]));   // by right end
        Fenwick marks = new Fenwick(n);                 // 1 at the last occurrence of each value
        Map<Integer, Integer> last = new HashMap<>();
        int[] ans = new int[q];
        int j = 0;
        for (int r = 0; r < n && j < q; r++) {
            Integer prev = last.put(a[r], r);
            if (prev != null) marks.add(prev, -1);      // the older copy stops counting
            marks.add(r, +1);
            while (j < q && queries[order[j]][1] == r) {
                int id = order[j++];
                ans[id] = marks.sum(r) - marks.sum(queries[id][0] - 1);
            }
        }
        return ans;                                     // filled by query id: original order
    }

    static class Fenwick {
        final int[] t;
        Fenwick(int n) { t = new int[n + 1]; }
        void add(int i, int d) { for (i++; i < t.length; i += i & -i) t[i] += d; }
        int sum(int i) { int s = 0; for (i++; i > 0; i -= i & -i) s += t[i]; return s; }   // a[0..i]
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        int[] a = {1, 1, 2, 1, 3};
        assert Arrays.equals(distinctInRanges(a, new int[][]{{0, 4}, {1, 3}, {2, 4}}), new int[]{3, 2, 3});
        Random rnd = new Random(3);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(40), q = 1 + rnd.nextInt(30);
            int[] b = new int[n];
            for (int i = 0; i < n; i++) b[i] = rnd.nextInt(6);
            int[][] qs = new int[q][];
            for (int i = 0; i < q; i++) { int l = rnd.nextInt(n), r = rnd.nextInt(n); qs[i] = new int[]{Math.min(l, r), Math.max(l, r)}; }
            int[] got = distinctInRanges(b, qs);
            for (int i = 0; i < q; i++) {
                Set<Integer> s = new HashSet<>();
                for (int j = qs[i][0]; j <= qs[i][1]; j++) s.add(b[j]);
                assert got[i] == s.size();
            }
        }
        System.out.println("OfflineDistinct ok");
    }
}
