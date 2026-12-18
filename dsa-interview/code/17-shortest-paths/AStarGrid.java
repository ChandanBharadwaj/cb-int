import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;
import java.util.PriorityQueue;

/**
 * A* on a 4-directional grid with unit moves and the Manhattan heuristic.
 * Manhattan distance is consistent here, so the first pop of the target
 * is final. Mirrors pages/17-shortest-paths.html.
 */
public class AStarGrid {

    // grid: 0 = open, 1 = wall. Returns the fewest moves from (sr, sc) to (gr, gc), or -1.
    public static int aStar(int[][] grid, int sr, int sc, int gr, int gc) {
        int m = grid.length, n = grid[0].length;
        int[][] g = new int[m][n];                   // g = cheapest known cost from the start
        for (int[] row : g) Arrays.fill(row, Integer.MAX_VALUE);
        g[sr][sc] = 0;
        PriorityQueue<int[]> pq =                    // {g + h, g, row, col}
                new PriorityQueue<>((a, b) -> Integer.compare(a[0], b[0]));
        pq.offer(new int[]{h(sr, sc, gr, gc), 0, sr, sc});
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        while (!pq.isEmpty()) {
            int[] cur = pq.poll();
            int d = cur[1], r = cur[2], c = cur[3];
            if (r == gr && c == gc) return d;        // target popped: final
            if (d > g[r][c]) continue;               // stale entry
            for (int[] dir : dirs) {
                int nr = r + dir[0], nc = c + dir[1];
                if (nr < 0 || nr >= m || nc < 0 || nc >= n || grid[nr][nc] == 1) continue;
                if (d + 1 < g[nr][nc]) {
                    g[nr][nc] = d + 1;
                    pq.offer(new int[]{d + 1 + h(nr, nc, gr, gc), d + 1, nr, nc});
                }
            }
        }
        return -1;
    }

    // Manhattan distance: rows apart plus columns apart. Never overestimates on this grid.
    static int h(int r, int c, int gr, int gc) {
        return Math.abs(r - gr) + Math.abs(c - gc);
    }

    // Plain BFS, used only to check A* against.
    private static int bfs(int[][] grid, int sr, int sc, int gr, int gc) {
        int m = grid.length, n = grid[0].length;
        int[][] dist = new int[m][n];
        for (int[] row : dist) Arrays.fill(row, -1);
        Deque<int[]> q = new ArrayDeque<>();
        q.offer(new int[]{sr, sc});
        dist[sr][sc] = 0;
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        while (!q.isEmpty()) {
            int[] cur = q.poll();
            if (cur[0] == gr && cur[1] == gc) return dist[gr][gc];
            for (int[] dir : dirs) {
                int nr = cur[0] + dir[0], nc = cur[1] + dir[1];
                if (nr < 0 || nr >= m || nc < 0 || nc >= n || grid[nr][nc] == 1 || dist[nr][nc] >= 0) continue;
                dist[nr][nc] = dist[cur[0]][cur[1]] + 1;
                q.offer(new int[]{nr, nc});
            }
        }
        return -1;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        // The page's widget: 8 x 10 grid, a wall in column 5 on rows 1..5. Shortest route: 12 moves.
        int[][] grid = new int[8][10];
        for (int r = 1; r <= 5; r++) grid[r][5] = 1;
        assert aStar(grid, 4, 1, 3, 8) == 12;
        // Walled-off target.
        int[][] shut = {{0, 1, 0}, {0, 1, 0}, {0, 1, 0}};
        assert aStar(shut, 0, 0, 2, 2) == -1;
        // Start equals target.
        assert aStar(new int[][]{{0}}, 0, 0, 0, 0) == 0;
        // Agree with BFS on pseudo-random grids.
        long seed = 42;
        for (int t = 0; t < 200; t++) {
            int[][] gr = new int[7][9];
            for (int r = 0; r < 7; r++)
                for (int c = 0; c < 9; c++) {
                    seed = seed * 6364136223846793005L + 1442695040888963407L;
                    gr[r][c] = ((seed >>> 33) % 10) < 3 ? 1 : 0;
                }
            gr[0][0] = 0; gr[6][8] = 0;
            assert aStar(gr, 0, 0, 6, 8) == bfs(gr, 0, 0, 6, 8) : "mismatch on grid " + t;
        }
        System.out.println("AStarGrid: OK");
    }
}
