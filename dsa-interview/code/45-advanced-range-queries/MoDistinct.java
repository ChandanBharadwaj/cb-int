import java.util.*;

/**
 * SPOJ DQUERY — how many distinct values in a[l..r], answered offline with Mo's algorithm.
 * Mirrors pages/45-advanced-range-queries.html#p-dquery.
 */
public class MoDistinct {

    //<page>
    static int[] distinctInRanges(int[] a, int[][] queries) {   // queries[i] = {l, r}, inclusive
        int n = a.length, q = queries.length;
        int[] val = compress(a);                       // values become 0..m-1
        int B = Math.max(1, (int) Math.sqrt(n));
        Integer[] order = new Integer[q];
        for (int i = 0; i < q; i++) order[i] = i;
        Arrays.sort(order, (x, y) -> {
            int bx = queries[x][0] / B, by = queries[y][0] / B;
            if (bx != by) return bx - by;               // by block of L
            int rx = queries[x][1], ry = queries[y][1];
            return (bx % 2 == 0) ? rx - ry : ry - rx;   // odd-even: R snakes back
        });
        int[] cnt = new int[n], ans = new int[q];
        int curL = 0, curR = -1, distinct = 0;          // empty window
        for (int id : order) {
            int l = queries[id][0], r = queries[id][1];
            while (curR < r) if (cnt[val[++curR]]++ == 0) distinct++;   // grow first
            while (curL > l) if (cnt[val[--curL]]++ == 0) distinct++;
            while (curR > r) if (--cnt[val[curR--]] == 0) distinct--;   // then shrink
            while (curL < l) if (--cnt[val[curL++]] == 0) distinct--;
            ans[id] = distinct;
        }
        return ans;
    }

    static int[] compress(int[] a) {
        int[] s = a.clone();
        Arrays.sort(s);
        int m = 0;
        for (int i = 0; i < s.length; i++) if (i == 0 || s[i] != s[i - 1]) s[m++] = s[i];
        int[] r = new int[a.length];
        for (int i = 0; i < a.length; i++) r[i] = Arrays.binarySearch(s, 0, m, a[i]);
        return r;
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        int[] a = {1, 1, 2, 1, 3};
        assert Arrays.equals(distinctInRanges(a, new int[][]{{0, 4}, {1, 3}, {2, 4}}), new int[]{3, 2, 3});
        Random rnd = new Random(2);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(40), q = 1 + rnd.nextInt(30);
            int[] b = new int[n];
            for (int i = 0; i < n; i++) b[i] = rnd.nextInt(8) * 1000 - 3000;
            int[][] qs = new int[q][];
            for (int i = 0; i < q; i++) { int l = rnd.nextInt(n), r = rnd.nextInt(n); qs[i] = new int[]{Math.min(l, r), Math.max(l, r)}; }
            int[] got = distinctInRanges(b, qs);
            for (int i = 0; i < q; i++) {
                Set<Integer> s = new HashSet<>();
                for (int j = qs[i][0]; j <= qs[i][1]; j++) s.add(b[j]);
                assert got[i] == s.size();
            }
        }
        System.out.println("MoDistinct ok");
    }
}
