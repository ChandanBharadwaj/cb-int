import java.util.*;

/**
 * LeetCode 1157 — Online Majority Element In Subarray. A segment tree merges Boyer-Moore votes to find the
 * only possible candidate; a binary search in its position list counts it exactly.
 * Mirrors pages/45-advanced-range-queries.html#lc1157.
 */
public class MajorityChecker {

    //<page>
    static class Checker {
        private final int n;
        private final int[] cand, votes;                // segment tree of (candidate, surplus votes)
        private final Map<Integer, List<Integer>> where = new HashMap<>();

        public Checker(int[] arr) {
            n = arr.length;
            cand = new int[4 * n]; votes = new int[4 * n];
            build(1, 0, n - 1, arr);
            for (int i = 0; i < n; i++) where.computeIfAbsent(arr[i], x -> new ArrayList<>()).add(i);
        }

        private void build(int node, int lo, int hi, int[] arr) {
            if (lo == hi) { cand[node] = arr[lo]; votes[node] = 1; return; }
            int mid = (lo + hi) >>> 1;
            build(2 * node, lo, mid, arr);
            build(2 * node + 1, mid + 1, hi, arr);
            long m = merge(cand[2 * node], votes[2 * node], cand[2 * node + 1], votes[2 * node + 1]);
            cand[node] = (int) (m >> 32); votes[node] = (int) m;
        }

        /** Boyer-Moore on two halves: equal candidates add, different ones cancel. */
        private static long merge(int c1, int v1, int c2, int v2) {
            if (c1 == c2) return ((long) c1 << 32) | (v1 + v2);
            if (v1 >= v2) return ((long) c1 << 32) | (v1 - v2);
            return ((long) c2 << 32) | (v2 - v1);
        }

        private long query(int node, int lo, int hi, int l, int r) {
            if (l <= lo && hi <= r) return ((long) cand[node] << 32) | votes[node];
            int mid = (lo + hi) >>> 1;
            if (r <= mid) return query(2 * node, lo, mid, l, r);
            if (l > mid) return query(2 * node + 1, mid + 1, hi, l, r);
            long a = query(2 * node, lo, mid, l, r), b = query(2 * node + 1, mid + 1, hi, l, r);
            return merge((int) (a >> 32), (int) a, (int) (b >> 32), (int) b);
        }

        public int query(int left, int right, int threshold) {
            int c = (int) (query(1, 0, n - 1, left, right) >> 32);   // the only possible majority
            List<Integer> pos = where.get(c);
            int count = lowerBound(pos, right + 1) - lowerBound(pos, left);
            return count >= threshold ? c : -1;
        }

        private static int lowerBound(List<Integer> a, int x) {
            int lo = 0, hi = a.size();
            while (lo < hi) { int m = (lo + hi) >>> 1; if (a.get(m) < x) lo = m + 1; else hi = m; }
            return lo;
        }
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Checker c = new Checker(new int[]{1, 1, 2, 2, 1, 1});
        assert c.query(0, 5, 4) == 1;
        assert c.query(0, 3, 3) == -1;
        assert c.query(2, 3, 2) == 2;
        Random rnd = new Random(1157);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(25);
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = 1 + rnd.nextInt(3);
            Checker ch = new Checker(a);
            for (int q = 0; q < 40; q++) {
                int l = rnd.nextInt(n), r = rnd.nextInt(n);
                if (l > r) { int x = l; l = r; r = x; }
                int len = r - l + 1, th = len / 2 + 1 + rnd.nextInt(len - len / 2);
                int want = -1;
                for (int v = 1; v <= 3; v++) {
                    int cnt = 0;
                    for (int i = l; i <= r; i++) if (a[i] == v) cnt++;
                    if (cnt >= th) want = v;
                }
                assert ch.query(l, r, th) == want;
            }
        }
        System.out.println("MajorityChecker ok");
    }
}
