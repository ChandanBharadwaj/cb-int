import java.util.*;

/**
 * Max flow by Edmonds-Karp: repeatedly push flow along the SHORTEST path
 * (fewest edges, found by BFS) that has room left in the residual graph.
 * O(V * E^2). Edges are stored in pairs: edge e and its reverse e ^ 1.
 */
public class EdmondsKarp {
    final int n;
    int m = 0;
    int[] head, next, to;
    long[] cap;                                   // residual capacity of each stored edge

    EdmondsKarp(int n, int maxEdges) {
        this.n = n;
        head = new int[n]; Arrays.fill(head, -1);
        next = new int[2 * maxEdges]; to = new int[2 * maxEdges]; cap = new long[2 * maxEdges];
    }

    void addEdge(int u, int v, long c) {
        to[m] = v; cap[m] = c; next[m] = head[u]; head[u] = m++;   // forward: room c
        to[m] = u; cap[m] = 0; next[m] = head[v]; head[v] = m++;   // reverse: room 0 until flow is sent
    }

    long maxFlow(int s, int t) {
        long total = 0;
        int[] via = new int[n];                   // via[v] = edge used to reach v in this BFS
        while (true) {
            Arrays.fill(via, -1);
            ArrayDeque<Integer> q = new ArrayDeque<>();
            q.add(s); via[s] = -2;
            while (!q.isEmpty() && via[t] == -1) {
                int u = q.poll();
                for (int e = head[u]; e != -1; e = next[e])
                    if (cap[e] > 0 && via[to[e]] == -1) { via[to[e]] = e; q.add(to[e]); }
            }
            if (via[t] == -1) return total;       // no path with room: the flow is maximum
            long push = Long.MAX_VALUE;
            for (int v = t; v != s; v = to[via[v] ^ 1]) push = Math.min(push, cap[via[v]]);
            for (int v = t; v != s; v = to[via[v] ^ 1]) {
                cap[via[v]] -= push;              // less room forward
                cap[via[v] ^ 1] += push;          // more room to undo it later
            }
            total += push;
        }
    }

    /** After maxFlow: nodes still reachable from s in the residual graph. The edges leaving them form a minimum cut. */
    boolean[] sourceSide(int s) {
        boolean[] seen = new boolean[n];
        ArrayDeque<Integer> q = new ArrayDeque<>(List.of(s));
        seen[s] = true;
        while (!q.isEmpty()) {
            int u = q.poll();
            for (int e = head[u]; e != -1; e = next[e]) if (cap[e] > 0 && !seen[to[e]]) { seen[to[e]] = true; q.add(to[e]); }
        }
        return seen;
    }

    static long run(int n, int[][] edges, int s, int t) {
        EdmondsKarp f = new EdmondsKarp(n, edges.length);
        for (int[] e : edges) f.addEdge(e[0], e[1], e[2]);
        long flow = f.maxFlow(s, t);
        boolean[] side = f.sourceSide(s);
        long cut = 0;
        for (int[] e : edges) if (side[e[0]] && !side[e[1]]) cut += e[2];
        assert cut == flow : "max-flow min-cut theorem";
        assert side[s] && !side[t];
        return flow;
    }

    /** Brute force: the cheapest cut over every split of the nodes with s on one side and t on the other. */
    static long bruteMinCut(int n, int[][] edges, int s, int t) {
        long best = Long.MAX_VALUE;
        for (int mask = 0; mask < (1 << n); mask++) {
            if ((mask >> s & 1) == 0 || (mask >> t & 1) == 1) continue;
            long c = 0;
            for (int[] e : edges) if ((mask >> e[0] & 1) == 1 && (mask >> e[1] & 1) == 0) c += e[2];
            best = Math.min(best, c);
        }
        return best;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The page's two networks: s=0, a=1, b=2, c=3, d=4, t=5.
        assert run(6, new int[][]{{0, 1, 6}, {0, 2, 7}, {1, 3, 4}, {1, 2, 2}, {2, 4, 6}, {3, 5, 5}, {4, 3, 3}, {4, 5, 4}}, 0, 5) == 9;
        assert run(6, new int[][]{{0, 1, 1}, {0, 2, 1}, {1, 4, 1}, {1, 3, 1}, {2, 4, 1}, {3, 5, 1}, {4, 5, 1}}, 0, 5) == 2;
        // The textbook network from CLRS: maximum flow 23.
        assert run(6, new int[][]{{0, 1, 16}, {0, 2, 13}, {1, 3, 12}, {2, 1, 4}, {2, 4, 14}, {3, 2, 9}, {3, 5, 20}, {4, 3, 7}, {4, 5, 4}}, 0, 5) == 23;
        // No path at all.
        assert run(3, new int[][]{{1, 0, 5}}, 0, 2) == 0;

        Random rnd = new Random(37);
        for (int trial = 0; trial < 300; trial++) {
            int n = 2 + rnd.nextInt(7), m = rnd.nextInt(16);
            int[][] edges = new int[m][];
            for (int i = 0; i < m; i++) edges[i] = new int[]{rnd.nextInt(n), rnd.nextInt(n), rnd.nextInt(10)};
            assert run(n, edges, 0, n - 1) == bruteMinCut(n, edges, 0, n - 1);
        }
        System.out.println("EdmondsKarp: all checks passed");
    }
}
