import java.util.*;

/**
 * Shortest path length in an unweighted, undirected graph by searching from both
 * ends. Each round grows the smaller frontier by one full layer, and stops in the
 * round the two searches touch. With branching factor b and distance D, that visits
 * about 2 * b^(D/2) nodes instead of b^D.
 */
public class BidirectionalBfs {

    /** Returns {distance, nodes visited}; distance is -1 if t cannot be reached. */
    static int[] search(int[][] adj, int s, int t) {
        if (s == t) return new int[]{0, 1};
        int n = adj.length;
        int[] distS = new int[n], distT = new int[n];
        Arrays.fill(distS, -1); Arrays.fill(distT, -1);
        distS[s] = 0; distT[t] = 0;
        List<Integer> frontS = new ArrayList<>(List.of(s)), frontT = new ArrayList<>(List.of(t));
        int visited = 2;
        while (!frontS.isEmpty() && !frontT.isEmpty()) {
            boolean fromS = frontS.size() <= frontT.size();       // grow the cheaper side
            int[] mine = fromS ? distS : distT, other = fromS ? distT : distS;
            List<Integer> next = new ArrayList<>();
            int best = Integer.MAX_VALUE;
            for (int u : fromS ? frontS : frontT) {
                for (int v : adj[u]) {
                    if (mine[v] >= 0) continue;
                    mine[v] = mine[u] + 1;
                    if (other[v] >= 0) best = Math.min(best, mine[v] + other[v]);   // the searches touch at v
                    else { next.add(v); visited++; }
                }
            }
            // Finish the whole layer before answering: a later node in it may give a shorter total.
            if (best != Integer.MAX_VALUE) return new int[]{best, visited};
            if (fromS) frontS = next; else frontT = next;
        }
        return new int[]{-1, visited};
    }

    static int[] plainBfs(int[][] adj, int s, int t) {
        int[] dist = new int[adj.length];
        Arrays.fill(dist, -1);
        ArrayDeque<Integer> q = new ArrayDeque<>(List.of(s));
        dist[s] = 0;
        int visited = 1;
        while (!q.isEmpty()) {
            int u = q.poll();
            if (u == t) return new int[]{dist[u], visited};
            for (int v : adj[u]) if (dist[v] < 0) { dist[v] = dist[u] + 1; q.add(v); visited++; }
        }
        return new int[]{-1, visited};
    }

    static int[][] undirected(int n, List<int[]> edges) {
        List<List<Integer>> g = new ArrayList<>();
        for (int i = 0; i < n; i++) g.add(new ArrayList<>());
        for (int[] e : edges) { g.get(e[0]).add(e[1]); g.get(e[1]).add(e[0]); }
        int[][] adj = new int[n][];
        for (int i = 0; i < n; i++) adj[i] = g.get(i).stream().mapToInt(Integer::intValue).toArray();
        return adj;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Random graphs: same distance as plain BFS, including "unreachable".
        Random rnd = new Random(37);
        for (int trial = 0; trial < 2000; trial++) {
            int n = 2 + rnd.nextInt(40), m = rnd.nextInt(3 * n);
            List<int[]> edges = new ArrayList<>();
            for (int i = 0; i < m; i++) edges.add(new int[]{rnd.nextInt(n), rnd.nextInt(n)});
            int[][] adj = undirected(n, edges);
            int s = rnd.nextInt(n), t = rnd.nextInt(n);
            assert search(adj, s, t)[0] == plainBfs(adj, s, t)[0] : "trial " + trial;
        }

        // A 1000 x 1000 grid, corner to corner region: far fewer nodes visited.
        int W = 1000;
        List<int[]> grid = new ArrayList<>();
        for (int r = 0; r < W; r++) for (int c = 0; c < W; c++) {
            if (c + 1 < W) grid.add(new int[]{r * W + c, r * W + c + 1});
            if (r + 1 < W) grid.add(new int[]{r * W + c, (r + 1) * W + c});
        }
        int[][] adj = undirected(W * W, grid);
        int s = 500 * W + 200, t = 500 * W + 800;                 // 600 steps apart on the same row
        int[] two = search(adj, s, t), one = plainBfs(adj, s, t);
        assert two[0] == 600 && one[0] == 600;
        assert two[1] * 1.5 < one[1] : two[1] + " vs " + one[1];
        System.out.printf("BidirectionalBfs: all checks passed (grid: %,d nodes visited vs %,d one-way)%n", two[1], one[1]);
    }
}
