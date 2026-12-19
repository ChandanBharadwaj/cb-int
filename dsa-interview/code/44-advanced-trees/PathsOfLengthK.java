import java.util.*;

/**
 * Count the pairs of nodes at distance exactly k, with centroid decomposition: every path passes
 * through exactly one centroid at the highest level that touches it. O(n log n).
 * Mirrors pages/44-advanced-trees.html#p-paths-k.
 */
public class PathsOfLengthK {

    static List<Integer>[] adj;
    static boolean[] removed;
    static int[] size, parent, queue;

    @SuppressWarnings("unchecked")
    static long countPairs(int n, int[][] edges, int k) {
        adj = new List[n];
        for (int i = 0; i < n; i++) adj[i] = new ArrayList<>();
        for (int[] e : edges) { adj[e[0]].add(e[1]); adj[e[1]].add(e[0]); }
        removed = new boolean[n]; size = new int[n]; parent = new int[n]; queue = new int[n];
        long total = 0;
        ArrayDeque<Integer> work = new ArrayDeque<>(List.of(0));
        while (!work.isEmpty()) {
            int start = work.pop();
            int m = bfs(start);                       // size of this piece
            int c = centroid(start, m);
            removed[c] = true;
            int[] cnt = new int[m + 1];               // cnt[d]: nodes at distance d from c seen so far
            cnt[0] = 1;                               // c itself
            int maxD = 0;
            for (int nb : adj[c]) {
                if (removed[nb]) continue;
                List<Integer> ds = distances(nb, c);
                for (int d : ds) if (d <= k && k - d <= maxD) total += cnt[k - d];   // pair up with earlier branches
                for (int d : ds) { cnt[d]++; maxD = Math.max(maxD, d); }
                work.push(nb);                        // this branch becomes its own piece
            }
        }
        return total;
    }

    /** BFS over the piece containing s; fills queue, parent and subtree sizes; returns its size. */
    static int bfs(int s) {
        int t = 0;
        queue[t++] = s; parent[s] = -1;
        for (int h = 0; h < t; h++) {
            int v = queue[h];
            for (int c : adj[v]) if (!removed[c] && c != parent[v]) { parent[c] = v; queue[t++] = c; }
        }
        for (int i = t - 1; i >= 0; i--) {
            int v = queue[i];
            size[v] = 1;
            for (int c : adj[v]) if (!removed[c] && c != parent[v]) size[v] += size[c];
        }
        return t;
    }

    /** Walk from s toward any side holding more than half the piece; stop when none does. */
    static int centroid(int s, int m) {
        int v = s;
        while (true) {
            int next = -1;
            for (int c : adj[v]) if (!removed[c] && c != parent[v] && size[c] * 2 > m) next = c;
            if (next == -1) return v;
            v = next;
        }
    }

    /** Distances from c to every node of the branch that starts at nb (nb is at distance 1). */
    static List<Integer> distances(int nb, int c) {
        List<Integer> out = new ArrayList<>();
        ArrayDeque<int[]> q = new ArrayDeque<>();
        q.add(new int[]{nb, c, 1});
        while (!q.isEmpty()) {
            int[] x = q.poll();
            out.add(x[2]);
            for (int y : adj[x[0]]) if (!removed[y] && y != x[1]) q.add(new int[]{y, x[0], x[2] + 1});
        }
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        // a path 0-1-2-3-4 has 3 pairs at distance 2
        assert countPairs(5, new int[][]{{0, 1}, {1, 2}, {2, 3}, {3, 4}}, 2) == 3;
        assert countPairs(5, new int[][]{{0, 1}, {0, 2}, {0, 3}, {0, 4}}, 2) == 6;   // star: leaf pairs
        Random rnd = new Random(13);
        for (int r = 0; r < 150; r++) {
            int n = 1 + rnd.nextInt(40), k = 1 + rnd.nextInt(6);
            int[][] edges = new int[n - 1][];
            List<List<Integer>> g = new ArrayList<>();
            for (int i = 0; i < n; i++) g.add(new ArrayList<>());
            for (int v = 1; v < n; v++) {
                int p = rnd.nextInt(3) == 0 ? v - 1 : rnd.nextInt(v);
                edges[v - 1] = new int[]{p, v}; g.get(p).add(v); g.get(v).add(p);
            }
            long brute = 0;
            for (int s = 0; s < n; s++) {
                int[] d = new int[n]; Arrays.fill(d, -1); d[s] = 0;
                ArrayDeque<Integer> q = new ArrayDeque<>(List.of(s));
                while (!q.isEmpty()) { int v = q.poll(); if (d[v] == k) brute++; for (int c : g.get(v)) if (d[c] < 0) { d[c] = d[v] + 1; q.add(c); } }
            }
            assert countPairs(n, edges, k) == brute / 2;
        }
        System.out.println("PathsOfLengthK: all tests passed");
    }
}
