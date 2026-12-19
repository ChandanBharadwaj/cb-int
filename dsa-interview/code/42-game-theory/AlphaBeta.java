import java.util.Random;

/**
 * Minimax and alpha-beta pruning on a complete game tree whose leaves hold scores.
 * Both return the same value; alpha-beta evaluates fewer leaves, and far fewer when
 * the best move is tried first. Mirrors pages/42-game-theory.html#alphabeta.
 */
public class AlphaBeta {
    static int leavesSeen;

    // Leaves of a tree with branching b and depth d, stored left to right; node = index range.
    public static int minimax(int[] leaf, int lo, int size, int b, boolean max) {
        if (size == 1) { leavesSeen++; return leaf[lo]; }
        int child = size / b, best = max ? Integer.MIN_VALUE : Integer.MAX_VALUE;
        for (int i = 0; i < b; i++) {
            int v = minimax(leaf, lo + i * child, child, b, !max);
            best = max ? Math.max(best, v) : Math.min(best, v);
        }
        return best;
    }

    // alpha: what MAX is already sure of elsewhere. beta: what MIN is already sure of.
    public static int alphaBeta(int[] leaf, int lo, int size, int b, boolean max, int alpha, int beta) {
        if (size == 1) { leavesSeen++; return leaf[lo]; }
        int child = size / b;
        if (max) {
            int best = Integer.MIN_VALUE;
            for (int i = 0; i < b; i++) {
                best = Math.max(best, alphaBeta(leaf, lo + i * child, child, b, false, alpha, beta));
                alpha = Math.max(alpha, best);
                if (alpha >= beta) break;            // MIN above will never let play reach here
            }
            return best;
        } else {
            int best = Integer.MAX_VALUE;
            for (int i = 0; i < b; i++) {
                best = Math.min(best, alphaBeta(leaf, lo + i * child, child, b, true, alpha, beta));
                beta = Math.min(beta, best);
                if (alpha >= beta) break;            // MAX above already has something better
            }
            return best;
        }
    }

    // Reorder children so the best move for the player at each node comes first.
    static int[] bestFirst(int[] leaf, int lo, int size, int b, boolean max) {
        if (size == 1) return new int[]{leaf[lo]};
        int child = size / b;
        int[][] parts = new int[b][];
        int[] val = new int[b];
        for (int i = 0; i < b; i++) {
            parts[i] = bestFirst(leaf, lo + i * child, child, b, !max);
            val[i] = minimax(parts[i], 0, child, b, !max);
        }
        Integer[] order = new Integer[b];
        for (int i = 0; i < b; i++) order[i] = i;
        java.util.Arrays.sort(order, (x, y) -> max ? val[y] - val[x] : val[x] - val[y]);
        int[] out = new int[size];
        for (int i = 0; i < b; i++) System.arraycopy(parts[order[i]], 0, out, i * child, child);
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        int[] classic = {3, 12, 8, 2, 4, 6, 14, 5, 2};          // MAX root, three MIN children
        leavesSeen = 0;
        assert minimax(classic, 0, 9, 3, true) == 3 && leavesSeen == 9;
        leavesSeen = 0;
        assert alphaBeta(classic, 0, 9, 3, true, Integer.MIN_VALUE, Integer.MAX_VALUE) == 3;
        assert leavesSeen == 7 : leavesSeen;                    // 4 and 6 are cut

        Random rnd = new Random(1);
        int b = 3, d = 6, size = 729;                           // 3^6 leaves
        long plain = 0, ab = 0, abSorted = 0;
        for (int t = 0; t < 50; t++) {
            int[] leaf = new int[size];
            for (int i = 0; i < size; i++) leaf[i] = rnd.nextInt(100);
            leavesSeen = 0; int v1 = minimax(leaf, 0, size, b, true); plain += leavesSeen;
            leavesSeen = 0; int v2 = alphaBeta(leaf, 0, size, b, true, Integer.MIN_VALUE, Integer.MAX_VALUE); ab += leavesSeen;
            int[] sorted = bestFirst(leaf, 0, size, b, true);
            leavesSeen = 0; int v3 = alphaBeta(sorted, 0, size, b, true, Integer.MIN_VALUE, Integer.MAX_VALUE); abSorted += leavesSeen;
            assert v1 == v2 && v2 == v3;
            // best ordering: b^ceil(d/2) + b^floor(d/2) - 1 leaves (Knuth and Moore, 1975)
            assert leavesSeen == 27 + 27 - 1 : leavesSeen;
        }
        assert abSorted < ab && ab < plain;
        System.out.printf("AlphaBeta: OK (leaves per tree: minimax %d, alpha-beta %d, best-first %d)%n",
                plain / 50, ab / 50, abSorted / 50);
    }
}
