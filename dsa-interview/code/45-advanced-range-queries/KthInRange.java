import java.util.*;

/**
 * k-th smallest value in a[l..r] with a persistent segment tree over value ranks.
 * Version i holds counts of a[0..i-1]; version r+1 minus version l counts a[l..r].
 * Mirrors pages/45-advanced-range-queries.html#p-kth-range.
 */
public class KthInRange {

    //<page>
    static class PersistentKth {
        final int[] left, right, cnt;   // node pool; node 0 is the empty tree (its children are 0)
        final int[] root, vals;         // root[i]: the version after inserting a[0..i-1]
        final int m;
        int used = 1;

        PersistentKth(int[] a) {
            int[] s = a.clone();
            Arrays.sort(s);
            int k = 0;
            for (int i = 0; i < s.length; i++) if (i == 0 || s[i] != s[i - 1]) s[k++] = s[i];
            vals = Arrays.copyOf(s, k);
            m = k;
            int depth = 1;
            while ((1 << (depth - 1)) < m) depth++;     // nodes on one root-to-leaf path
            int cap = 1 + a.length * depth;             // each insert copies one path
            left = new int[cap]; right = new int[cap]; cnt = new int[cap];
            root = new int[a.length + 1];
            for (int i = 0; i < a.length; i++)
                root[i + 1] = insert(root[i], 0, m - 1, Arrays.binarySearch(vals, a[i]));
        }

        private int insert(int prev, int lo, int hi, int pos) {
            int cur = used++;                           // a fresh copy of the old node
            left[cur] = left[prev]; right[cur] = right[prev]; cnt[cur] = cnt[prev] + 1;
            if (lo < hi) {
                int mid = (lo + hi) >>> 1;
                if (pos <= mid) left[cur] = insert(left[prev], lo, mid, pos);
                else right[cur] = insert(right[prev], mid + 1, hi, pos);
            }                                           // the other child is shared
            return cur;
        }

        /** k-th smallest (k = 1 is the minimum) of a[l..r], inclusive. */
        int kth(int l, int r, int k) {
            int u = root[r + 1], v = root[l], lo = 0, hi = m - 1;
            while (lo < hi) {
                int mid = (lo + hi) >>> 1;
                int inLeft = cnt[left[u]] - cnt[left[v]];   // values of a[l..r] with rank <= mid
                if (k <= inLeft) { u = left[u]; v = left[v]; hi = mid; }
                else { k -= inLeft; u = right[u]; v = right[v]; lo = mid + 1; }
            }
            return vals[lo];
        }
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        PersistentKth p = new PersistentKth(new int[]{1, 5, 2, 6, 3, 7, 4});
        assert p.kth(1, 4, 3) == 5;   // POJ 2104 sample: 2..5 -> {5,2,6,3}, 3rd = 5
        assert p.kth(3, 3, 1) == 6;
        assert p.kth(0, 6, 3) == 3;
        Random rnd = new Random(4);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(30);
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = rnd.nextInt(20) - 10;
            PersistentKth pk = new PersistentKth(a);
            for (int q = 0; q < 40; q++) {
                int l = rnd.nextInt(n), r = rnd.nextInt(n);
                if (l > r) { int x = l; l = r; r = x; }
                int k = 1 + rnd.nextInt(r - l + 1);
                int[] s = Arrays.copyOfRange(a, l, r + 1);
                Arrays.sort(s);
                assert pk.kth(l, r, k) == s[k - 1];
            }
            assert pk.used <= pk.cnt.length;
        }
        System.out.println("KthInRange ok");
    }
}
