import java.util.Arrays;

/**
 * Floyd-Warshall: shortest distance between every pair of nodes in O(V^3).
 * Handles negative edges; reports a negative cycle through d[i][i] < 0.
 * Mirrors pages/17-shortest-paths.html.
 */
public class FloydWarshall {

    static final int INF = Integer.MAX_VALUE / 2;

    // d[i][j] = weight of edge i -> j, 0 when i == j, INF when there is no edge.
    // Fills d with all-pairs shortest distances. Returns false on a negative cycle.
    public static boolean floydWarshall(int[][] d) {
        int n = d.length;
        for (int k = 0; k < n; k++)                  // the stop-over: OUTERMOST
            for (int i = 0; i < n; i++) {
                if (d[i][k] == INF) continue;        // no way from i to k yet
                for (int j = 0; j < n; j++)
                    if (d[k][j] != INF && d[i][k] + d[k][j] < d[i][j])
                        d[i][j] = d[i][k] + d[k][j];
            }
        for (int i = 0; i < n; i++)
            if (d[i][i] < 0) return false;           // a node reaches itself below 0
        return true;   // O(V^3) time, O(1) extra space
    }

    private static int[][] matrix(int n, int[][] edges) {
        int[][] d = new int[n][n];
        for (int[] row : d) Arrays.fill(row, INF);
        for (int i = 0; i < n; i++) d[i][i] = 0;
        for (int[] e : edges) d[e[0]][e[1]] = e[2];
        return d;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        // The graph from the page's widget: 0->1 3, 1->2 -2, 2->3 2, 3->0 4, 0->2 6.
        int[][] d = matrix(4, new int[][]{{0, 1, 3}, {1, 2, -2}, {2, 3, 2}, {3, 0, 4}, {0, 2, 6}});
        assert floydWarshall(d);
        assert Arrays.deepEquals(d, new int[][]{
            {0, 3, 1, 3},
            {4, 0, -2, 0},
            {6, 9, 0, 2},
            {4, 7, 5, 0}});
        // Unreachable pairs stay INF even with a negative edge nearby.
        int[][] d2 = matrix(3, new int[][]{{0, 1, -5}});
        assert floydWarshall(d2);
        assert d2[0][1] == -5 && d2[1][0] == INF && d2[0][2] == INF && d2[2][1] == INF;
        // Negative cycle 0 -> 1 -> 0 with total -1.
        int[][] d3 = matrix(2, new int[][]{{0, 1, 1}, {1, 0, -2}});
        assert !floydWarshall(d3);
        System.out.println("FloydWarshall: OK");
    }
}
