import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.Set;

/**
 * The traversal templates from pages/15-graphs-basics.html in runnable form:
 * BFS distances, DFS with an explicit stack, bidirectional BFS and 0-1 BFS.
 */
public class TraversalTemplates {

    static List<List<Integer>> build(int n, int[][] edges) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) {
            adj.get(e[0]).add(e[1]);
            adj.get(e[1]).add(e[0]);
        }
        return adj;
    }

    /** Fewest edges from start to every node; -1 where there is no path. */
    public static int[] bfsDistances(List<List<Integer>> adj, int start) {
        int[] dist = new int[adj.size()];
        Arrays.fill(dist, -1);                 // -1 doubles as "not visited"
        Queue<Integer> queue = new ArrayDeque<>();
        dist[start] = 0;                       // mark when it ENTERS the queue
        queue.offer(start);
        while (!queue.isEmpty()) {
            int cur = queue.poll();
            for (int nb : adj.get(cur)) {
                if (dist[nb] != -1) continue;  // already claimed
                dist[nb] = dist[cur] + 1;
                queue.offer(nb);
            }
        }
        return dist;
    }

    /** DFS without recursion. Returns the nodes in the order they were visited. */
    public static List<Integer> dfsIterative(List<List<Integer>> adj, int start) {
        boolean[] visited = new boolean[adj.size()];
        List<Integer> order = new ArrayList<>();
        Deque<Integer> stack = new ArrayDeque<>();
        stack.push(start);
        while (!stack.isEmpty()) {
            int cur = stack.pop();
            if (visited[cur]) continue;        // pushed more than once: skip the copy
            visited[cur] = true;               // mark when it LEAVES the stack
            order.add(cur);
            List<Integer> nbs = adj.get(cur);
            for (int i = nbs.size() - 1; i >= 0; i--)   // reversed, so the first
                if (!visited[nbs.get(i)])               // neighbour is popped first
                    stack.push(nbs.get(i));
        }
        return order;
    }

    /** Fewest edges between s and t on an undirected graph, or -1. */
    public static int bidirectionalBfs(List<List<Integer>> adj, int s, int t) {
        if (s == t) return 0;
        Map<Integer, Integer> distA = new HashMap<>(), distB = new HashMap<>();
        Set<Integer> frontA = new HashSet<>(), frontB = new HashSet<>();
        distA.put(s, 0); frontA.add(s);
        distB.put(t, 0); frontB.add(t);
        while (!frontA.isEmpty() && !frontB.isEmpty()) {
            if (frontA.size() > frontB.size()) {       // always grow the smaller side
                Set<Integer> f = frontA; frontA = frontB; frontB = f;
                Map<Integer, Integer> d = distA; distA = distB; distB = d;
            }
            Set<Integer> next = new HashSet<>();
            int best = Integer.MAX_VALUE;
            for (int cur : frontA) {
                for (int nb : adj.get(cur)) {
                    if (distB.containsKey(nb))         // the two searches touch
                        best = Math.min(best, distA.get(cur) + 1 + distB.get(nb));
                    if (!distA.containsKey(nb)) {
                        distA.put(nb, distA.get(cur) + 1);
                        next.add(nb);
                    }
                }
            }
            if (best != Integer.MAX_VALUE) return best;  // finish the layer first
            frontA = next;
        }
        return -1;
    }

    /** Cheapest cost from start when every edge {to, cost} costs 0 or 1. */
    public static int[] zeroOneBfs(List<List<int[]>> adj, int start) {
        int[] dist = new int[adj.size()];
        Arrays.fill(dist, Integer.MAX_VALUE);
        Deque<Integer> deque = new ArrayDeque<>();
        dist[start] = 0;
        deque.offerFirst(start);
        while (!deque.isEmpty()) {
            int cur = deque.pollFirst();
            for (int[] e : adj.get(cur)) {
                int nb = e[0], cost = e[1];
                if (dist[cur] + cost >= dist[nb]) continue;   // no improvement
                dist[nb] = dist[cur] + cost;
                if (cost == 0) deque.offerFirst(nb);   // same distance: front
                else deque.offerLast(nb);              // one further: back
            }
        }
        return dist;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // A=0 B=1 C=2 D=3 E=4 F=5 G=6: the graph drawn on the page, plus a lone node 7
        int[][] edges = {{0,1},{0,2},{1,3},{2,4},{3,4},{3,5},{4,5},{5,6}};
        List<List<Integer>> adj = build(8, edges);

        assert Arrays.equals(bfsDistances(adj, 0), new int[]{0, 1, 1, 2, 2, 3, 4, -1});
        assert Arrays.equals(bfsDistances(adj, 7), new int[]{-1, -1, -1, -1, -1, -1, -1, 0});
        assert dfsIterative(adj, 0).equals(List.of(0, 1, 3, 4, 2, 5, 6));
        assert dfsIterative(adj, 7).equals(List.of(7));

        for (int s = 0; s < 8; s++) {
            int[] want = bfsDistances(adj, s);
            for (int t = 0; t < 8; t++)
                assert bidirectionalBfs(adj, s, t) == want[t] : s + " -> " + t;
        }

        // 0-1 BFS: 0 -> 1 costs 1, 0 -> 2 costs 0, 2 -> 1 costs 0, 1 -> 3 costs 1
        List<List<int[]>> w = new ArrayList<>();
        for (int i = 0; i < 5; i++) w.add(new ArrayList<>());
        w.get(0).add(new int[]{1, 1});
        w.get(0).add(new int[]{2, 0});
        w.get(2).add(new int[]{1, 0});
        w.get(1).add(new int[]{3, 1});
        assert Arrays.equals(zeroOneBfs(w, 0), new int[]{0, 0, 0, 1, Integer.MAX_VALUE});

        System.out.println("TraversalTemplates: all checks passed");
    }
}
