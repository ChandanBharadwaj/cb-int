import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.List;

/**
 * 0-1 BFS: single-source shortest paths when every edge weight is 0 or 1.
 * A deque replaces the heap: weight-0 edges push to the front, weight-1
 * edges push to the back. Mirrors pages/17-shortest-paths.html.
 */
public class ZeroOneBfs {

    // adj.get(u) holds int[]{v, w}, and every w is 0 or 1.
    public static int[] zeroOneBfs(int n, List<List<int[]>> adj, int src) {
        int[] dist = new int[n];
        Arrays.fill(dist, Integer.MAX_VALUE);
        dist[src] = 0;
        Deque<Integer> dq = new ArrayDeque<>();
        dq.offerFirst(src);
        while (!dq.isEmpty()) {
            int u = dq.pollFirst();                  // one of the closest unfinished nodes
            for (int[] e : adj.get(u)) {
                int v = e[0], nd = dist[u] + e[1];
                if (nd < dist[v]) {
                    dist[v] = nd;
                    if (e[1] == 0) dq.offerFirst(v); // same distance as u: front
                    else           dq.offerLast(v);  // one further than u: back
                }
            }
        }
        return dist;   // O(V + E) time
    }

    private static List<List<int[]>> graph(int n, int[][] edges) {
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) adj.get(e[0]).add(new int[]{e[1], e[2]});
        return adj;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        // 0 -1-> 1 -1-> 3, and 0 -1-> 2 -0-> 3: the route through 2 costs 1.
        int[][] e1 = {{0, 1, 1}, {1, 3, 1}, {0, 2, 1}, {2, 3, 0}};
        assert Arrays.equals(zeroOneBfs(4, graph(4, e1), 0), new int[]{0, 1, 1, 1});
        // A free chain reached late must still beat a unit edge: 0 -1-> 1, 0 -0-> 2 -0-> 1.
        int[][] e2 = {{0, 1, 1}, {0, 2, 0}, {2, 1, 0}};
        assert Arrays.equals(zeroOneBfs(3, graph(3, e2), 0), new int[]{0, 0, 0});
        // Unreachable node keeps the sentinel.
        int[][] e3 = {{0, 1, 1}};
        assert Arrays.equals(zeroOneBfs(3, graph(3, e3), 0), new int[]{0, 1, Integer.MAX_VALUE});
        System.out.println("ZeroOneBfs: OK");
    }
}
