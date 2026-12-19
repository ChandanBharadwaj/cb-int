import java.util.*;

/**
 * Maximum bipartite matching by Hopcroft-Karp. Each phase finds, with one BFS,
 * the length of the shortest augmenting path, then with DFS a maximal set of
 * such paths that share no node, and flips them all. O(E * sqrt(V)).
 * left = riders, right = drivers; adj[r] = drivers who can reach rider r.
 */
public class BipartiteMatching {
    static final int FREE = -1, INF = Integer.MAX_VALUE;
    final int[][] adj;
    final int[] matchL, matchR, dist;

    BipartiteMatching(int[][] adj, int right) {
        this.adj = adj;
        matchL = new int[adj.length]; matchR = new int[right]; dist = new int[adj.length];
        Arrays.fill(matchL, FREE); Arrays.fill(matchR, FREE);
    }

    int solve() {
        int size = 0;
        while (bfs())                                     // while some augmenting path exists
            for (int r = 0; r < adj.length; r++)
                if (matchL[r] == FREE && dfs(r)) size++;
        return size;
    }

    /** Layer the left side by distance from the free riders, along unmatched-then-matched edges. */
    private boolean bfs() {
        ArrayDeque<Integer> q = new ArrayDeque<>();
        for (int r = 0; r < adj.length; r++) {
            if (matchL[r] == FREE) { dist[r] = 0; q.add(r); } else dist[r] = INF;
        }
        boolean found = false;
        while (!q.isEmpty()) {
            int r = q.poll();
            for (int d : adj[r]) {
                int owner = matchR[d];
                if (owner == FREE) found = true;          // a free driver ends a shortest path
                else if (dist[owner] == INF) { dist[owner] = dist[r] + 1; q.add(owner); }
            }
        }
        return found;
    }

    /** Follow the layers one step deeper at a time; flip the path if it ends at a free driver. */
    private boolean dfs(int r) {
        for (int d : adj[r]) {
            int owner = matchR[d];
            if (owner == FREE || (dist[owner] == dist[r] + 1 && dfs(owner))) {
                matchL[r] = d; matchR[d] = r;
                return true;
            }
        }
        dist[r] = INF;                                    // dead end: skip r for the rest of this phase
        return false;
    }

    static int brute(int[][] adj, int r, int used) {
        if (r == adj.length) return 0;
        int best = brute(adj, r + 1, used);               // leave rider r unmatched
        for (int d : adj[r]) if ((used >> d & 1) == 0) best = Math.max(best, 1 + brute(adj, r + 1, used | 1 << d));
        return best;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The page's example: riders 1..5 = 0..4, drivers A..E = 0..4. Everyone can be served.
        int[][] ex = {{0, 1}, {0}, {1, 2, 4}, {2, 3}, {3}};
        BipartiteMatching bm = new BipartiteMatching(ex, 5);
        assert bm.solve() == 5;
        for (int r = 0; r < ex.length; r++) {             // every pair uses an allowed line, no driver twice
            int d = bm.matchL[r];
            assert Arrays.stream(ex[r]).anyMatch(x -> x == d) && bm.matchR[d] == r;
        }
        // Without driver E, rider 3 has no way out and one rider is left over.
        assert new BipartiteMatching(new int[][]{{0, 1}, {0}, {1, 2}, {2, 3}, {3}}, 5).solve() == 4;
        assert new BipartiteMatching(new int[][]{{}, {}}, 3).solve() == 0;

        Random rnd = new Random(37);
        for (int trial = 0; trial < 400; trial++) {
            int L = 1 + rnd.nextInt(7), R = 1 + rnd.nextInt(7);
            int[][] adj = new int[L][];
            for (int r = 0; r < L; r++) adj[r] = rnd.ints(0, R).limit(rnd.nextInt(R + 1)).distinct().toArray();
            assert new BipartiteMatching(adj, R).solve() == brute(adj, 0, 0);
        }

        // A large random case finishes quickly: 200,000 riders and drivers, 1 million lines.
        int big = 200_000;
        int[][] adj = new int[big][];
        for (int r = 0; r < big; r++) adj[r] = rnd.ints(0, big).limit(5).toArray();
        long t0 = System.nanoTime();
        int got = new BipartiteMatching(adj, big).solve();
        assert got > big * 9 / 10 : got;
        System.out.printf("BipartiteMatching: all checks passed (%,d of %,d matched in %d ms)%n", got, big, (System.nanoTime() - t0) / 1_000_000);
    }
}
