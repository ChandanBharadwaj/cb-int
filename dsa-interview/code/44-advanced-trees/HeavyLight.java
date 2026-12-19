import java.util.*;

/**
 * Heavy-light decomposition: path sums with point updates in O(log^2 n) per query.
 * Mirrors pages/44-advanced-trees.html#p-path-sum.
 */
public class HeavyLight {

    static class HLD {
        final int n;
        final int[] parent, depth, heavy, head, pos;
        final long[] seg;                          // bottom-up segment tree over positions

        HLD(List<Integer>[] adj, int root, long[] val) {
            n = adj.length;
            parent = new int[n]; depth = new int[n]; heavy = new int[n]; head = new int[n]; pos = new int[n];
            int[] order = new int[n], size = new int[n];
            parent[root] = -1; order[0] = root;
            for (int h = 0, tail = 1; h < tail; h++) {           // BFS order: parents first
                int v = order[h];
                for (int c : adj[v]) if (c != parent[v]) { parent[c] = v; depth[c] = depth[v] + 1; order[tail++] = c; }
            }
            Arrays.fill(heavy, -1);
            for (int i = n - 1; i >= 0; i--) {                    // children first: sizes, heavy child
                int v = order[i];
                size[v] = 1;
                for (int c : adj[v]) if (c != parent[v]) {
                    size[v] += size[c];
                    if (heavy[v] == -1 || size[c] > size[heavy[v]]) heavy[v] = c;
                }
            }
            int[] stack = new int[n];
            int top = 0, cur = 0;
            stack[top++] = root;
            while (top > 0) {                                     // each pop starts a new chain
                int h = stack[--top];
                for (int v = h; v != -1; v = heavy[v]) {          // walk down the heavy edges
                    head[v] = h; pos[v] = cur++;
                    for (int c : adj[v]) if (c != parent[v] && c != heavy[v]) stack[top++] = c;
                }
            }
            seg = new long[2 * n];
            for (int v = 0; v < n; v++) seg[n + pos[v]] = val[v];
            for (int i = n - 1; i >= 1; i--) seg[i] = seg[2 * i] + seg[2 * i + 1];
        }

        void set(int v, long x) {
            int i = pos[v] + n;
            seg[i] = x;
            for (i >>= 1; i >= 1; i >>= 1) seg[i] = seg[2 * i] + seg[2 * i + 1];
        }

        long rangeSum(int l, int r) {                             // positions l..r inclusive
            long s = 0;
            for (l += n, r += n + 1; l < r; l >>= 1, r >>= 1) {
                if ((l & 1) == 1) s += seg[l++];
                if ((r & 1) == 1) s += seg[--r];
            }
            return s;
        }

        long pathSum(int a, int b) {
            long s = 0;
            while (head[a] != head[b]) {
                if (depth[head[a]] < depth[head[b]]) { int t = a; a = b; b = t; }
                s += rangeSum(pos[head[a]], pos[a]);              // a's piece of its chain
                a = parent[head[a]];                              // cross one light edge
            }
            if (depth[a] > depth[b]) { int t = a; a = b; b = t; }
            return s + rangeSum(pos[a], pos[b]);                  // same chain: one last range
        }

        int chainsToRoot(int v) {
            int c = 0;
            for (; v != -1; v = parent[head[v]]) c++;
            return c;
        }
    }

    @SuppressWarnings("unchecked")
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Random rnd = new Random(11);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(80);
            int[] par = new int[n]; par[0] = -1;
            List<Integer>[] adj = new List[n];
            for (int i = 0; i < n; i++) adj[i] = new ArrayList<>();
            for (int v = 1; v < n; v++) {
                par[v] = rnd.nextInt(3) == 0 ? v - 1 : rnd.nextInt(v);
                adj[par[v]].add(v); adj[v].add(par[v]);
            }
            long[] val = new long[n];
            for (int v = 0; v < n; v++) val[v] = rnd.nextInt(100);
            HLD h = new HLD(adj, 0, val);
            int[] depth = new int[n];
            for (int v = 1; v < n; v++) depth[v] = depth[par[v]] + 1;
            int log = 32 - Integer.numberOfLeadingZeros(n);       // floor(log2 n) + 1
            for (int v = 0; v < n; v++) assert h.chainsToRoot(v) <= log : "too many chains";
            for (int q = 0; q < 80; q++) {
                int a = rnd.nextInt(n), b = rnd.nextInt(n);
                if (rnd.nextInt(3) == 0) { long x = rnd.nextInt(100); val[a] = x; h.set(a, x); continue; }
                long s = 0;
                int p = a, r = b;
                while (p != r) {
                    if (depth[p] >= depth[r]) { s += val[p]; p = par[p]; } else { s += val[r]; r = par[r]; }
                }
                s += val[p];
                assert h.pathSum(a, b) == s : "path sum";
            }
        }
        System.out.println("HeavyLight: all tests passed");
    }
}
