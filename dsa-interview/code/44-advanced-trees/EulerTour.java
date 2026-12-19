import java.util.*;

/**
 * Entry/exit times with an O(1) ancestor test, subtree sums with a Fenwick tree, and O(1) LCA
 * from an Euler tour plus a sparse table. Mirrors pages/44-advanced-trees.html#euler.
 */
public class EulerTour {

    static class Tour {
        final int[] tin, tout, depth, first, euler;
        final int[][] sparse;   // sparse[k][i]: the shallowest node in euler[i .. i + 2^k - 1]
        int len = 0;

        Tour(List<Integer>[] adj, int root) {
            int n = adj.length;
            tin = new int[n]; tout = new int[n]; depth = new int[n]; first = new int[n];
            euler = new int[2 * n - 1];
            int[] parent = new int[n], next = new int[n], stack = new int[n];
            Arrays.fill(parent, -1);
            int top = 0, timer = 0;
            stack[top++] = root; tin[root] = timer++; euler[len++] = root;
            while (top > 0) {
                int v = stack[top - 1];
                if (next[v] < adj[v].size()) {
                    int c = adj[v].get(next[v]++);
                    if (c == parent[v]) continue;
                    parent[c] = v; depth[c] = depth[v] + 1;
                    tin[c] = timer++; first[c] = len; euler[len++] = c;
                    stack[top++] = c;
                } else {
                    tout[v] = timer - 1;
                    top--;
                    if (top > 0) euler[len++] = stack[top - 1];   // back in the parent: write it again
                }
            }
            int levels = 32 - Integer.numberOfLeadingZeros(len);
            sparse = new int[levels][];
            sparse[0] = Arrays.copyOf(euler, len);
            for (int k = 1; k < levels; k++) {
                sparse[k] = new int[len - (1 << k) + 1];
                for (int i = 0; i < sparse[k].length; i++) {
                    int a = sparse[k - 1][i], b = sparse[k - 1][i + (1 << (k - 1))];
                    sparse[k][i] = depth[a] <= depth[b] ? a : b;
                }
            }
        }

        boolean isAncestor(int a, int b) { return tin[a] <= tin[b] && tout[b] <= tout[a]; }

        /** O(1): the shallowest node of the tour between the first visits of a and b. */
        int lca(int a, int b) {
            int l = first[a], r = first[b];
            if (l > r) { int t = l; l = r; r = t; }
            int k = 31 - Integer.numberOfLeadingZeros(r - l + 1);   // two blocks of 2^k cover l..r
            int x = sparse[k][l], y = sparse[k][r - (1 << k) + 1];
            return depth[x] <= depth[y] ? x : y;
        }
    }

    static class Fenwick {
        final long[] t;
        Fenwick(int n) { t = new long[n + 1]; }
        void add(int i, long d) { for (i++; i < t.length; i += i & -i) t[i] += d; }
        long prefix(int i) { long s = 0; for (i++; i > 0; i -= i & -i) s += t[i]; return s; }
        long range(int l, int r) { return prefix(r) - (l > 0 ? prefix(l - 1) : 0); }
    }

    /** Subtree sums with point updates: the value of v lives at index tin[v]. */
    static class SubtreeSums {
        final Tour tour; final Fenwick fw;
        SubtreeSums(Tour tour, long[] val) {
            this.tour = tour; fw = new Fenwick(val.length);
            for (int v = 0; v < val.length; v++) fw.add(tour.tin[v], val[v]);
        }
        void add(int v, long d) { fw.add(tour.tin[v], d); }
        long subtree(int v) { return fw.range(tour.tin[v], tour.tout[v]); }
    }

    @SuppressWarnings("unchecked")
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Random rnd = new Random(3);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(60);
            int[] par = new int[n]; par[0] = -1;
            List<Integer>[] adj = new List[n];
            for (int i = 0; i < n; i++) adj[i] = new ArrayList<>();
            for (int v = 1; v < n; v++) { par[v] = rnd.nextInt(v); adj[par[v]].add(v); adj[v].add(par[v]); }
            Tour T = new Tour(adj, 0);
            assert T.len == 2 * n - 1;
            long[] val = new long[n];
            for (int v = 0; v < n; v++) val[v] = rnd.nextInt(50);
            SubtreeSums S = new SubtreeSums(T, val);
            for (int q = 0; q < 80; q++) {
                int a = rnd.nextInt(n), b = rnd.nextInt(n);
                boolean anc = false;
                for (int x = b; x != -1; x = par[x]) if (x == a) anc = true;
                assert T.isAncestor(a, b) == anc;
                Set<Integer> upA = new HashSet<>();
                for (int x = a; x != -1; x = par[x]) upA.add(x);
                int l = b;
                while (!upA.contains(l)) l = par[l];
                assert T.lca(a, b) == l : "lca";
                if (rnd.nextBoolean()) { long d = rnd.nextInt(9) - 4; val[a] += d; S.add(a, d); }
                long sum = 0;
                for (int v = 0; v < n; v++) {
                    boolean in = false;
                    for (int x = v; x != -1; x = par[x]) if (x == b) in = true;
                    if (in) sum += val[v];
                }
                assert S.subtree(b) == sum : "subtree sum";
            }
        }
        System.out.println("EulerTour: all tests passed");
    }
}
