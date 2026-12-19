import java.util.*;

/**
 * Entry and exit times, depth and preorder of a rooted tree without recursion, so a chain of a
 * million nodes cannot overflow the call stack. Children are stored in two flat arrays (CSR).
 * Mirrors pages/44-advanced-trees.html#represent.
 */
public class IterativeDfs {

    /** Children lists in two flat arrays: the children of v are kids[start[v] .. start[v + 1] - 1]. */
    static int[][] csr(int[] parent) {
        int n = parent.length;
        int[] start = new int[n + 1];
        for (int v = 0; v < n; v++) if (parent[v] >= 0) start[parent[v] + 1]++;
        for (int v = 0; v < n; v++) start[v + 1] += start[v];
        int[] kids = new int[Math.max(0, n - 1)], fill = start.clone();
        for (int v = 0; v < n; v++) if (parent[v] >= 0) kids[fill[parent[v]]++] = v;
        return new int[][]{start, kids};
    }

    /** Returns {tin, tout, depth}: the subtree of v is exactly the entry times tin[v] .. tout[v]. */
    static int[][] times(int root, int[] start, int[] kids) {
        int n = start.length - 1;
        int[] tin = new int[n], tout = new int[n], depth = new int[n];
        int[] stack = new int[n], next = start.clone();  // next[v]: v's next child to visit
        int top = 0, timer = 0;
        stack[top++] = root;
        tin[root] = timer++;
        while (top > 0) {
            int v = stack[top - 1];
            if (next[v] < start[v + 1]) {           // an unvisited child is left: go down
                int c = kids[next[v]++];
                depth[c] = depth[v] + 1;
                tin[c] = timer++;
                stack[top++] = c;
            } else {                                // all children done: leave v
                tout[v] = timer - 1;                // the last entry time inside v's subtree
                top--;
            }
        }
        return new int[][]{tin, tout, depth};
    }

    // the recursive version, for comparison on small trees only
    static int timer;
    static void dfs(int v, int d, int[] start, int[] kids, int[] tin, int[] tout, int[] depth) {
        tin[v] = timer++; depth[v] = d;
        for (int i = start[v]; i < start[v + 1]; i++) dfs(kids[i], d + 1, start, kids, tin, tout, depth);
        tout[v] = timer - 1;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Random rnd = new Random(44);
        for (int t = 0; t < 200; t++) {
            int n = 1 + rnd.nextInt(60);
            int[] parent = new int[n]; parent[0] = -1;
            for (int v = 1; v < n; v++) parent[v] = rnd.nextInt(v);
            int[][] g = csr(parent);
            int[][] it = times(0, g[0], g[1]);
            int[] tin = new int[n], tout = new int[n], depth = new int[n];
            timer = 0; dfs(0, 0, g[0], g[1], tin, tout, depth);
            assert Arrays.equals(tin, it[0]) && Arrays.equals(tout, it[1]) && Arrays.equals(depth, it[2]);
            for (int a = 0; a < n; a++) for (int b = 0; b < n; b++) {
                boolean walk = false;
                for (int x = b; x != -1; x = parent[x]) if (x == a) walk = true;
                boolean fast = tin[a] <= tin[b] && tout[b] <= tout[a];
                assert walk == fast : "ancestor test";
            }
        }
        // a chain of one million nodes: recursion would need a million stack frames
        int n = 1_000_000;
        int[] parent = new int[n]; parent[0] = -1;
        for (int v = 1; v < n; v++) parent[v] = v - 1;
        int[][] g = csr(parent);
        int[][] it = times(0, g[0], g[1]);
        assert it[2][n - 1] == n - 1 && it[0][n - 1] == n - 1 && it[1][0] == n - 1;
        try {
            timer = 0;
            dfs(0, 0, g[0], g[1], new int[n], new int[n], new int[n]);
            System.out.println("recursion survived 1,000,000 levels (large -Xss?)");
        } catch (StackOverflowError e) {
            System.out.println("recursion overflowed the stack on the chain, as expected");
        }
        System.out.println("IterativeDfs: all tests passed");
    }
}
