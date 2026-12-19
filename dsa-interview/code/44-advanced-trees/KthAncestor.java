import java.util.*;

/**
 * LeetCode 1483 — Kth Ancestor of a Tree Node. Binary lifting: up[k][v] is the 2^k-th ancestor.
 * Mirrors pages/44-advanced-trees.html#lc1483.
 */
public class KthAncestor {

    static class TreeAncestor {
        private final int[][] up;

        TreeAncestor(int n, int[] parent) {
            int log = 1;
            while ((1 << log) < n) log++;               // jumps 1, 2, 4, ..., 2^(log-1)
            up = new int[log][];
            up[0] = parent.clone();                     // parent[0] = -1 marks "no ancestor"
            for (int k = 1; k < log; k++) {
                up[k] = new int[n];
                for (int v = 0; v < n; v++) {
                    int mid = up[k - 1][v];
                    up[k][v] = mid == -1 ? -1 : up[k - 1][mid];
                }
            }
        }

        public int getKthAncestor(int node, int k) {
            if ((k >> up.length) != 0) return -1;       // k >= 2^log >= n: deeper than any tree
            for (int b = 0; b < up.length && node != -1; b++)
                if ((k >> b & 1) == 1) node = up[b][node];
            return node;
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        TreeAncestor t = new TreeAncestor(7, new int[]{-1, 0, 0, 1, 1, 2, 2});
        assert t.getKthAncestor(3, 1) == 1;
        assert t.getKthAncestor(5, 2) == 0;
        assert t.getKthAncestor(6, 3) == -1;
        assert new TreeAncestor(1, new int[]{-1}).getKthAncestor(0, 1) == -1;
        Random rnd = new Random(5);
        for (int r = 0; r < 200; r++) {
            int n = 1 + rnd.nextInt(80);
            int[] parent = new int[n];
            parent[0] = -1;
            // label nodes in a random order so parent[i] < i does not hold
            int[] perm = new int[n];
            for (int i = 0; i < n; i++) perm[i] = i;
            for (int i = n - 1; i > 1; i--) { int j = 1 + rnd.nextInt(i); int x = perm[i]; perm[i] = perm[j]; perm[j] = x; }
            for (int i = 1; i < n; i++) parent[perm[i]] = perm[rnd.nextBoolean() ? i - 1 : rnd.nextInt(i)];
            TreeAncestor ta = new TreeAncestor(n, parent);
            for (int q = 0; q < 50; q++) {
                int v = rnd.nextInt(n), k = 1 + rnd.nextInt(n + 3), x = v;
                for (int s = 0; s < k && x != -1; s++) x = parent[x];
                assert ta.getKthAncestor(v, k) == x;
            }
        }
        System.out.println("KthAncestor: all tests passed");
    }
}
