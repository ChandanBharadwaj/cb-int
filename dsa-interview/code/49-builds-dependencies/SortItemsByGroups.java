import java.util.*;

/**
 * LeetCode 1203. Sort Items by Groups Respecting Dependencies.
 * Two topological sorts, like a build that orders modules first and then the tasks inside each module:
 * one over groups (an edge between groups for every cross-group dependency), one over items.
 * Items without a group get a fresh group of their own. Returns an empty array when there is a cycle.
 */
public class SortItemsByGroups {
    public int[] sortItems(int n, int m, int[] group, List<List<Integer>> beforeItems) {
        int[] g = group.clone();
        int groups = m;
        for (int i = 0; i < n; i++) if (g[i] == -1) g[i] = groups++;      // a lone item is its own group
        List<List<Integer>> itemNext = adj(n), groupNext = adj(groups);
        int[] itemIn = new int[n], groupIn = new int[groups];
        for (int i = 0; i < n; i++)
            for (int b : beforeItems.get(i)) {
                itemNext.get(b).add(i); itemIn[i]++;
                if (g[b] != g[i]) { groupNext.get(g[b]).add(g[i]); groupIn[g[i]]++; }
            }
        List<Integer> itemOrder = topo(itemNext, itemIn), groupOrder = topo(groupNext, groupIn);
        if (itemOrder == null || groupOrder == null) return new int[0];
        List<List<Integer>> inGroup = adj(groups);
        for (int i : itemOrder) inGroup.get(g[i]).add(i);                 // keeps the item order inside a group
        int[] out = new int[n];
        int k = 0;
        for (int gr : groupOrder) for (int i : inGroup.get(gr)) out[k++] = i;
        return out;
    }

    static List<List<Integer>> adj(int n) {
        List<List<Integer>> a = new ArrayList<>();
        for (int i = 0; i < n; i++) a.add(new ArrayList<>());
        return a;
    }

    /** Kahn's algorithm: null if some node never reaches in-degree 0 (a cycle). */
    static List<Integer> topo(List<List<Integer>> next, int[] indeg) {
        int[] in = indeg.clone();
        Deque<Integer> q = new ArrayDeque<>();
        for (int v = 0; v < in.length; v++) if (in[v] == 0) q.add(v);
        List<Integer> order = new ArrayList<>();
        while (!q.isEmpty()) {
            int v = q.poll(); order.add(v);
            for (int w : next.get(v)) if (--in[w] == 0) q.add(w);
        }
        return order.size() == in.length ? order : null;
    }

    static boolean valid(int n, int[] group, List<List<Integer>> before, int[] out) {
        if (out.length != n) return false;
        int[] at = new int[n];
        boolean[] seen = new boolean[n];
        for (int p = 0; p < n; p++) { if (seen[out[p]]) return false; seen[out[p]] = true; at[out[p]] = p; }
        for (int i = 0; i < n; i++) for (int b : before.get(i)) if (at[b] > at[i]) return false;
        for (int p = 0; p < n; p++) {                               // each real group is one contiguous run
            for (int q = p + 1; q < n; q++)
                if (group[out[p]] != -1 && group[out[p]] == group[out[q]])
                    for (int r = p + 1; r < q; r++) if (group[out[r]] != group[out[p]]) return false;
        }
        return true;
    }

    static List<List<Integer>> lists(int[][] a) {
        List<List<Integer>> out = new ArrayList<>();
        for (int[] x : a) { List<Integer> l = new ArrayList<>(); for (int v : x) l.add(v); out.add(l); }
        return out;
    }

    /** Brute force for tiny n: does any valid order exist? */
    static boolean anyValid(int n, int[] group, List<List<Integer>> before) {
        int[] perm = new int[n];
        for (int i = 0; i < n; i++) perm[i] = i;
        return permute(perm, 0, n, group, before);
    }
    static boolean permute(int[] a, int k, int n, int[] group, List<List<Integer>> before) {
        if (k == n) return valid(n, group, before, a);
        for (int i = k; i < n; i++) {
            int t = a[k]; a[k] = a[i]; a[i] = t;
            if (permute(a, k + 1, n, group, before)) { t = a[k]; a[k] = a[i]; a[i] = t; return true; }
            t = a[k]; a[k] = a[i]; a[i] = t;
        }
        return false;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        SortItemsByGroups s = new SortItemsByGroups();
        int[] g1 = {-1, -1, 1, 0, 0, 1, 0, -1};
        List<List<Integer>> b1 = lists(new int[][]{{}, {6}, {5}, {6}, {3, 6}, {}, {}, {}});
        assert valid(8, g1, b1, s.sortItems(8, 2, g1, b1));
        List<List<Integer>> b2 = lists(new int[][]{{}, {6}, {5}, {6}, {3}, {}, {4}, {}});
        assert s.sortItems(8, 2, g1, b2).length == 0;                       // 3 -> 4 -> 6 -> 3 inside group 0

        Random rnd = new Random(1203);
        for (int trial = 0; trial < 1500; trial++) {
            int n = 1 + rnd.nextInt(6), m = 1 + rnd.nextInt(3);
            int[] g = new int[n];
            for (int i = 0; i < n; i++) g[i] = rnd.nextInt(m + 1) - 1;
            int[][] raw = new int[n][];
            for (int i = 0; i < n; i++) {
                List<Integer> l = new ArrayList<>();
                for (int j = 0; j < n; j++) if (j != i && rnd.nextInt(5) == 0) l.add(j);
                raw[i] = l.stream().mapToInt(Integer::intValue).toArray();
            }
            List<List<Integer>> b = lists(raw);
            int[] out = s.sortItems(n, m, g, b);
            if (out.length == 0) assert !anyValid(n, g, b) : "trial " + trial;
            else assert valid(n, g, b, out) : "trial " + trial;
        }
        System.out.println("SortItemsByGroups: OK (examples and 1500 random cases checked against brute force)");
    }
}
