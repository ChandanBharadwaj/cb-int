import java.util.*;

/**
 * Tarjan's strongly connected components, written without recursion so a
 * million-node chain does not overflow the thread stack. Component ids come
 * out in reverse topological order: component 0 has no arrow into another one.
 * Also: 2-SAT, which is satisfiable exactly when no x shares a component with not-x.
 */
public class TarjanScc {

    /** comp[v] = component id of v. O(V + E): each node is pushed once, each edge looked at once. */
    static int[] components(int[][] adj) {
        int n = adj.length, time = 0, sp = 0, comps = 0;
        int[] disc = new int[n], low = new int[n], comp = new int[n], nextEdge = new int[n];
        int[] stack = new int[n], call = new int[n];       // Tarjan's stack, and the DFS "call stack"
        boolean[] onStack = new boolean[n];
        for (int root = 0; root < n; root++) {
            if (disc[root] != 0) continue;
            int cp = 0;
            call[cp++] = root;
            disc[root] = low[root] = ++time; stack[sp++] = root; onStack[root] = true;
            while (cp > 0) {
                int v = call[cp - 1];
                if (nextEdge[v] < adj[v].length) {            // v still has arrows to look at
                    int w = adj[v][nextEdge[v]++];
                    if (disc[w] == 0) {                       // tree edge: "recurse" into w
                        disc[w] = low[w] = ++time; stack[sp++] = w; onStack[w] = true;
                        call[cp++] = w;
                    } else if (onStack[w]) {                  // arrow back into the open group
                        low[v] = Math.min(low[v], disc[w]);
                    }                                         // else: w is in a finished component
                } else {                                      // v is finished: "return" to its parent
                    cp--;
                    if (cp > 0) { int p = call[cp - 1]; low[p] = Math.min(low[p], low[v]); }
                    if (low[v] == disc[v]) {                  // v is the first node of its component
                        int w;
                        do { w = stack[--sp]; onStack[w] = false; comp[w] = comps; } while (w != v);
                        comps++;
                    }
                }
            }
        }
        return comp;
    }

    /** 2-SAT. Literal 2i means x_i, 2i+1 means not x_i. Each clause {a, b} means (a or b). Returns null if unsatisfiable. */
    static boolean[] twoSat(int vars, int[][] clauses) {
        List<List<Integer>> g = new ArrayList<>();
        for (int i = 0; i < 2 * vars; i++) g.add(new ArrayList<>());
        for (int[] c : clauses) {                             // (a or b) == (not a -> b) and (not b -> a)
            g.get(c[0] ^ 1).add(c[1]);
            g.get(c[1] ^ 1).add(c[0]);
        }
        int[][] adj = new int[2 * vars][];
        for (int i = 0; i < adj.length; i++) adj[i] = g.get(i).stream().mapToInt(Integer::intValue).toArray();
        int[] comp = components(adj);
        boolean[] value = new boolean[vars];
        for (int i = 0; i < vars; i++) {
            if (comp[2 * i] == comp[2 * i + 1]) return null;  // x implies not x and back: contradiction
            value[i] = comp[2 * i] < comp[2 * i + 1];         // the literal later in topological order wins
        }
        return value;
    }

    static int count(int[] comp) { return Arrays.stream(comp).max().orElse(-1) + 1; }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The page's "build graph": A..H = 0..7. Components {A,B,C} {D} {E,F} {G,H}.
        int[][] g = {{1, 4}, {2, 5}, {0, 3}, {7}, {5}, {4, 6}, {7}, {6}};
        int[] c = components(g);
        assert count(c) == 4;
        assert c[0] == c[1] && c[1] == c[2] && c[4] == c[5] && c[6] == c[7] && c[3] != c[7];
        for (int u = 0; u < g.length; u++) for (int v : g[u])
            assert c[u] == c[v] || c[u] > c[v] : "ids must be in reverse topological order";

        int[][] dag = {{1}, {2}, {}};
        assert count(components(dag)) == 3;

        // A cycle of one million nodes: one component, and no StackOverflowError.
        int n = 1_000_000;
        int[][] ring = new int[n][];
        for (int i = 0; i < n; i++) ring[i] = new int[]{(i + 1) % n};
        assert count(components(ring)) == 1;

        // 2-SAT against brute force on random formulas.
        Random rnd = new Random(37);
        for (int trial = 0; trial < 500; trial++) {
            int vars = 1 + rnd.nextInt(5), m = 1 + rnd.nextInt(8);
            int[][] cl = new int[m][];
            for (int i = 0; i < m; i++) cl[i] = new int[]{rnd.nextInt(2 * vars), rnd.nextInt(2 * vars)};
            boolean brute = false;
            for (int mask = 0; mask < (1 << vars) && !brute; mask++) brute = satisfies(cl, mask);
            boolean[] got = twoSat(vars, cl);
            assert (got != null) == brute;
            if (got != null) { int mask = 0; for (int i = 0; i < vars; i++) if (got[i]) mask |= 1 << i; assert satisfies(cl, mask); }
        }
        System.out.println("TarjanScc: all checks passed");
    }

    static boolean satisfies(int[][] cl, int mask) {
        for (int[] c : cl) if (!lit(c[0], mask) && !lit(c[1], mask)) return false;
        return true;
    }
    static boolean lit(int l, int mask) { boolean x = (mask >> (l / 2) & 1) == 1; return l % 2 == 0 ? x : !x; }
}
