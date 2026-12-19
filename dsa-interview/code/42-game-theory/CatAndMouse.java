import java.util.ArrayDeque;

/**
 * LeetCode 913 — Cat and Mouse. Retrograde analysis: start from the positions whose
 * result is known (mouse in the hole, cat on the mouse) and push results backwards.
 * Positions never reached are draws. Mirrors pages/42-game-theory.html#lc913.
 */
public class CatAndMouse {
    static final int DRAW = 0, MOUSE = 1, CAT = 2;   // results, and also whose turn it is

    public static int catMouseGame(int[][] graph) {
        int n = graph.length;
        int[][][] result = new int[n][n][3];         // result[mouse][cat][turn]
        int[][][] movesLeft = new int[n][n][3];      // moves not yet proven to lose for the mover
        for (int m = 0; m < n; m++)
            for (int c = 0; c < n; c++) {
                movesLeft[m][c][MOUSE] = graph[m].length;
                movesLeft[m][c][CAT] = graph[c].length;
                for (int x : graph[c]) if (x == 0) movesLeft[m][c][CAT]--;   // the cat may not enter the hole
            }
        ArrayDeque<int[]> queue = new ArrayDeque<>();
        for (int c = 1; c < n; c++)
            for (int t = 1; t <= 2; t++) {
                result[0][c][t] = MOUSE; queue.add(new int[]{0, c, t});      // mouse reached the hole
                result[c][c][t] = CAT;   queue.add(new int[]{c, c, t});      // cat caught the mouse
            }
        while (!queue.isEmpty()) {
            int[] s = queue.poll();
            int m = s[0], c = s[1], t = s[2], r = result[m][c][t];
            // Who could have moved INTO (m, c, t)? The other player, from a neighbouring node.
            int pt = 3 - t;
            int[] from = pt == MOUSE ? graph[m] : graph[c];
            for (int p : from) {
                int pm = pt == MOUSE ? p : m, pc = pt == CAT ? p : c;
                if (pt == CAT && pc == 0) continue;  // the cat was never in the hole
                if (result[pm][pc][pt] != DRAW) continue;                    // already decided
                if (r == pt) {                       // the mover there has a winning move: this one
                    result[pm][pc][pt] = r; queue.add(new int[]{pm, pc, pt});
                } else if (--movesLeft[pm][pc][pt] == 0) {                   // every move loses
                    result[pm][pc][pt] = r; queue.add(new int[]{pm, pc, pt});
                }
            }
        }
        return result[1][2][MOUSE];
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert catMouseGame(new int[][]{{2, 5}, {3}, {0, 4, 5}, {1, 4, 5}, {2, 3}, {0, 2, 3}}) == 0;
        assert catMouseGame(new int[][]{{1, 3}, {0}, {3}, {0, 2}}) == 1;
        // Mouse at 1 next to the hole: it walks straight in.
        assert catMouseGame(new int[][]{{1}, {0, 2}, {1}}) == 1;
        // A line 0 - 2 - 1 with the cat at 2 blocking the only way: the cat wins.
        assert catMouseGame(new int[][]{{2}, {2}, {0, 1}}) == 2;
        System.out.println("CatAndMouse: OK");
    }
}
