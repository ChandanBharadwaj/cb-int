import java.util.ArrayList;
import java.util.List;
import java.util.PriorityQueue;

/**
 * Prim's minimum spanning tree: grow one tree, always taking the cheapest
 * edge that leaves it. Mirrors pages/17-shortest-paths.html.
 */
public class PrimMst {

    // adj.get(u) holds int[]{v, w}; each undirected edge appears in both lists.
    // Returns the MST weight, or -1 if the graph is not connected.
    public static int prim(int n, List<List<int[]>> adj) {
        boolean[] inTree = new boolean[n];
        PriorityQueue<int[]> pq =                    // {edge weight, node it leads to}
                new PriorityQueue<>((a, b) -> Integer.compare(a[0], b[0]));
        pq.offer(new int[]{0, 0});                   // start the tree at node 0, for free
        int total = 0, count = 0;
        while (!pq.isEmpty() && count < n) {
            int[] cur = pq.poll();
            int u = cur[1];
            if (inTree[u]) continue;                 // both ends already in the tree: skip
            inTree[u] = true;
            total += cur[0];
            count++;
            for (int[] e : adj.get(u))
                if (!inTree[e[0]]) pq.offer(new int[]{e[1], e[0]});
        }
        return count == n ? total : -1;   // O(E log V) time
    }

    private static List<List<int[]>> graph(int n, int[][] edges) {
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) {
            adj.get(e[0]).add(new int[]{e[1], e[2]});
            adj.get(e[1]).add(new int[]{e[0], e[2]});
        }
        return adj;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        // The graph from the page's widget (A..F = 0..5). MST = 1 + 2 + 3 + 4 + 6 = 16.
        int[][] g = {{0, 1, 4}, {0, 2, 3}, {1, 2, 5}, {1, 3, 2}, {2, 4, 9}, {1, 4, 6}, {3, 4, 7}, {3, 5, 1}, {4, 5, 8}};
        assert prim(6, graph(6, g)) == 16;
        // Triangle 2, 2, 3: keep the two 2s.
        assert prim(3, graph(3, new int[][]{{0, 1, 2}, {1, 2, 2}, {0, 2, 3}})) == 4;
        // Single node, and a disconnected graph.
        assert prim(1, graph(1, new int[][]{})) == 0;
        assert prim(3, graph(3, new int[][]{{0, 1, 1}})) == -1;
        System.out.println("PrimMst: OK");
    }
}
