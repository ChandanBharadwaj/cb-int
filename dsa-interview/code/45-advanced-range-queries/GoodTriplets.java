import java.util.*;

/**
 * LeetCode 2179 — Count Good Triplets in an Array. Relabel by position in nums2, then for each middle
 * element count smaller-before and larger-after with a Fenwick tree.
 * Mirrors pages/45-advanced-range-queries.html#lc2179.
 */
public class GoodTriplets {

    //<page>
    static class Solution {
        public long goodTriplets(int[] nums1, int[] nums2) {
            int n = nums1.length;
            int[] pos2 = new int[n];
            for (int i = 0; i < n; i++) pos2[nums2[i]] = i;
            int[] bit = new int[n + 1];
            long total = 0;
            for (int j = 0; j < n; j++) {
                int p = pos2[nums1[j]];                 // where nums1[j] sits in nums2
                int before = 0;                         // earlier in nums1 AND earlier in nums2
                for (int i = p; i > 0; i -= i & -i) before += bit[i];
                int laterInBoth = (n - 1 - p) - (j - before);   // after p in nums2, not yet seen
                total += (long) before * laterInBoth;
                for (int i = p + 1; i <= n; i += i & -i) bit[i]++;
            }
            return total;
        }
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Solution s = new Solution();
        assert s.goodTriplets(new int[]{2, 0, 1, 3}, new int[]{0, 1, 2, 3}) == 1;
        assert s.goodTriplets(new int[]{4, 0, 1, 3, 2}, new int[]{4, 1, 0, 2, 3}) == 4;
        Random rnd = new Random(2179);
        for (int t = 0; t < 200; t++) {
            int n = 3 + rnd.nextInt(12);
            int[] a = perm(n, rnd), b = perm(n, rnd), pa = new int[n], pb = new int[n];
            for (int i = 0; i < n; i++) { pa[a[i]] = i; pb[b[i]] = i; }
            long want = 0;
            for (int x = 0; x < n; x++) for (int y = 0; y < n; y++) for (int z = 0; z < n; z++)
                if (pa[x] < pa[y] && pa[y] < pa[z] && pb[x] < pb[y] && pb[y] < pb[z]) want++;
            assert s.goodTriplets(a, b) == want;
        }
        System.out.println("GoodTriplets ok");
    }

    static int[] perm(int n, Random rnd) {
        int[] p = new int[n];
        for (int i = 0; i < n; i++) p[i] = i;
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1), x = p[i]; p[i] = p[j]; p[j] = x; }
        return p;
    }
}
