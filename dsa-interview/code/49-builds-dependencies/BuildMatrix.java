import java.util.*;

/**
 * LeetCode 2392. Build a Matrix With Conditions.
 * Row conditions and column conditions are two independent dependency graphs over the numbers 1..k.
 * A topological order of each gives every number its row and its column; a cycle in either means no answer.
 */
public class BuildMatrix {
    public int[][] buildMatrix(int k, int[][] rowConditions, int[][] colConditions) {
        int[] row = order(k, rowConditions), col = order(k, colConditions);
        if (row == null || col == null) return new int[0][0];
        int[][] m = new int[k][k];
        for (int v = 1; v <= k; v++) m[row[v]][col[v]] = v;
        return m;
    }

    /** position[v] for v in 1..k from Kahn's algorithm, or null on a cycle. */
    static int[] order(int k, int[][] conds) {
        List<List<Integer>> next = new ArrayList<>();
        for (int i = 0; i <= k; i++) next.add(new ArrayList<>());
        int[] in = new int[k + 1];
        for (int[] c : conds) { next.get(c[0]).add(c[1]); in[c[1]]++; }
        Deque<Integer> q = new ArrayDeque<>();
        for (int v = 1; v <= k; v++) if (in[v] == 0) q.add(v);
        int[] pos = new int[k + 1];
        int p = 0;
        while (!q.isEmpty()) {
            int v = q.poll(); pos[v] = p++;
            for (int w : next.get(v)) if (--in[w] == 0) q.add(w);
        }
        return p == k ? pos : null;
    }

    static boolean valid(int k, int[][] rc, int[][] cc, int[][] m) {
        int[] r = new int[k + 1], c = new int[k + 1];
        int seen = 0;
        for (int i = 0; i < k; i++) for (int j = 0; j < k; j++) if (m[i][j] != 0) { r[m[i][j]] = i; c[m[i][j]] = j; seen++; }
        if (seen != k) return false;
        for (int[] x : rc) if (r[x[0]] >= r[x[1]]) return false;
        for (int[] x : cc) if (c[x[0]] >= c[x[1]]) return false;
        return true;
    }

    static boolean hasCycle(int k, int[][] conds) { return order(k, conds) == null; }

    /** Brute force cycle check by DFS colouring, independent of Kahn's algorithm. */
    static boolean dfsCycle(int k, int[][] conds) {
        int[] colour = new int[k + 1];
        for (int v = 1; v <= k; v++) if (colour[v] == 0 && visit(v, conds, colour)) return true;
        return false;
    }
    static boolean visit(int v, int[][] conds, int[] colour) {
        colour[v] = 1;
        for (int[] c : conds) if (c[0] == v) {
            if (colour[c[1]] == 1) return true;
            if (colour[c[1]] == 0 && visit(c[1], conds, colour)) return true;
        }
        colour[v] = 2;
        return false;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        BuildMatrix b = new BuildMatrix();
        int[][] rc = {{1, 2}, {3, 2}}, cc = {{2, 1}, {3, 2}};
        assert valid(3, rc, cc, b.buildMatrix(3, rc, cc));
        assert b.buildMatrix(3, new int[][]{{1, 2}, {2, 3}, {3, 1}, {2, 3}}, new int[][]{{2, 1}}).length == 0;

        Random rnd = new Random(2392);
        for (int trial = 0; trial < 3000; trial++) {
            int k = 2 + rnd.nextInt(6);
            int[][] r = rand(rnd, k), c = rand(rnd, k);
            int[][] m = b.buildMatrix(k, r, c);
            boolean impossible = dfsCycle(k, r) || dfsCycle(k, c);
            assert (m.length == 0) == impossible : "trial " + trial;
            if (!impossible) assert valid(k, r, c, m);
        }
        System.out.println("BuildMatrix: OK (examples and 3000 random condition sets)");
    }

    static int[][] rand(Random rnd, int k) {
        int n = rnd.nextInt(k + 2);
        int[][] out = new int[n][];
        for (int i = 0; i < n; i++) {
            int a = 1 + rnd.nextInt(k), c = 1 + rnd.nextInt(k);
            if (a == c) c = a % k + 1;
            out[i] = new int[]{a, c};
        }
        return out;
    }
}
