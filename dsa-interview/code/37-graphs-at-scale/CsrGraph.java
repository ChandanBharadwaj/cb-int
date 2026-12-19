import java.util.*;

/**
 * A directed graph in CSR (compressed sparse row) form: two int arrays instead of
 * one list object per node. Built from an edge list with a counting pass, so the
 * build is O(V + E) and needs no sorting. Also: the reverse graph, and BFS on CSR.
 */
public class CsrGraph {
    final int n;
    final int[] offset;   // neighbours of u are nbr[offset[u]] .. nbr[offset[u + 1] - 1]
    final int[] nbr;

    CsrGraph(int n, int[] from, int[] to) {
        this.n = n;
        offset = new int[n + 1];
        nbr = new int[from.length];
        for (int u : from) offset[u + 1]++;                       // pass 1: out-degrees, shifted by one
        for (int i = 0; i < n; i++) offset[i + 1] += offset[i];   // pass 2: running total = start positions
        int[] next = Arrays.copyOf(offset, n);                    // pass 3: next free slot per node
        for (int e = 0; e < from.length; e++) nbr[next[from[e]]++] = to[e];
    }

    int degree(int u) { return offset[u + 1] - offset[u]; }

    /** The same edges pointing the other way: in-neighbours become out-neighbours. */
    CsrGraph reverse() {
        int[] from = new int[nbr.length], to = new int[nbr.length];
        for (int u = 0, e = 0; u < n; u++)
            for (int i = offset[u]; i < offset[u + 1]; i++, e++) { from[e] = nbr[i]; to[e] = u; }
        return new CsrGraph(n, from, to);
    }

    /** BFS distances; the inner loop walks one unbroken stretch of nbr. */
    int[] bfs(int s) {
        int[] dist = new int[n], queue = new int[n];
        Arrays.fill(dist, -1);
        int head = 0, tail = 0;
        dist[s] = 0; queue[tail++] = s;
        while (head < tail) {
            int u = queue[head++];
            for (int i = offset[u]; i < offset[u + 1]; i++) {
                int v = nbr[i];
                if (dist[v] < 0) { dist[v] = dist[u] + 1; queue[tail++] = v; }
            }
        }
        return dist;
    }

    long bytes() { return 4L * offset.length + 4L * nbr.length; }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The page's widget example: 0>1 0>2 1>2 2>0 2>3 3>1 4>3 4>0.
        int[] from = {0, 0, 1, 2, 2, 3, 4, 4}, to = {1, 2, 2, 0, 3, 1, 3, 0};
        CsrGraph g = new CsrGraph(5, from, to);
        assert Arrays.equals(g.offset, new int[]{0, 2, 3, 5, 6, 8});
        assert Arrays.equals(g.nbr, new int[]{1, 2, 2, 0, 3, 1, 3, 0});
        assert Arrays.equals(g.bfs(4), new int[]{1, 2, 2, 1, 0});
        CsrGraph rev = g.reverse();
        assert rev.degree(0) == 2 && rev.degree(4) == 0;          // 0 has in-edges from 2 and 4; nothing points at 4

        // Random graphs: CSR must hold exactly the same neighbour lists as List<List<Integer>>.
        Random rnd = new Random(37);
        for (int trial = 0; trial < 200; trial++) {
            int n = 1 + rnd.nextInt(30), m = rnd.nextInt(100);
            int[] a = new int[m], b = new int[m];
            List<List<Integer>> lists = new ArrayList<>();
            for (int i = 0; i < n; i++) lists.add(new ArrayList<>());
            for (int e = 0; e < m; e++) { a[e] = rnd.nextInt(n); b[e] = rnd.nextInt(n); lists.get(a[e]).add(b[e]); }
            CsrGraph c = new CsrGraph(n, a, b);
            for (int u = 0; u < n; u++) {
                List<Integer> got = new ArrayList<>();
                for (int i = c.offset[u]; i < c.offset[u + 1]; i++) got.add(c.nbr[i]);
                assert got.equals(lists.get(u));                    // same order as the input, too
            }
            CsrGraph twice = c.reverse().reverse();
            for (int u = 0; u < n; u++) {
                int[] x = Arrays.copyOfRange(c.nbr, c.offset[u], c.offset[u + 1]);
                int[] y = Arrays.copyOfRange(twice.nbr, twice.offset[u], twice.offset[u + 1]);
                Arrays.sort(x); Arrays.sort(y);
                assert Arrays.equals(x, y);
            }
        }

        // 1 million nodes, 10 million edges: 44 MB as CSR.
        int n = 1_000_000, m = 10_000_000;
        int[] a = new int[m], b = new int[m];
        for (int e = 0; e < m; e++) { a[e] = rnd.nextInt(n); b[e] = rnd.nextInt(n); }
        long t0 = System.nanoTime();
        CsrGraph big = new CsrGraph(n, a, b);
        long ms = (System.nanoTime() - t0) / 1_000_000;
        assert big.bytes() == 4L * (n + 1) + 4L * m;
        int reached = (int) Arrays.stream(big.bfs(0)).filter(d -> d >= 0).count();
        assert reached > n * 9 / 10;
        System.out.printf("CsrGraph: all checks passed (built %,d edges in %d ms, %,d bytes)%n", m, ms, big.bytes());
    }
}
