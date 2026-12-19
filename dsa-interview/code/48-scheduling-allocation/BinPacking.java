import java.util.*;

/**
 * Placing pods (CPU, memory) on identical nodes, the way a cluster scheduler does.
 * firstFit / firstFitDecreasing / bestFit (MostAllocated) / worstFit (LeastAllocated) on a fixed set of nodes,
 * plus nodesNeeded (open a new node when nothing fits) and exact brute-force answers for small inputs.
 */
public class BinPacking {
    record Pod(int cpu, int mem) {}
    enum Rule { FIRST_FIT, FIRST_FIT_DECREASING, BEST_FIT, WORST_FIT }

    /** Places pods on `nodes` nodes of capacity (capCpu, capMem). Returns node index per pod, -1 = Pending. */
    static int[] place(List<Pod> pods, int nodes, int capCpu, int capMem, Rule rule) {
        int[] usedCpu = new int[nodes], usedMem = new int[nodes], where = new int[pods.size()];
        Integer[] order = new Integer[pods.size()];
        for (int i = 0; i < order.length; i++) order[i] = i;
        if (rule == Rule.FIRST_FIT_DECREASING)                     // biggest dominant share first
            Arrays.sort(order, (a, b) -> Double.compare(size(pods.get(b), capCpu, capMem), size(pods.get(a), capCpu, capMem)));
        for (int i : order) {
            Pod p = pods.get(i);
            int chosen = -1;
            double bestScore = Double.NEGATIVE_INFINITY;
            for (int n = 0; n < nodes; n++) {
                if (usedCpu[n] + p.cpu() > capCpu || usedMem[n] + p.mem() > capMem) continue;   // filter
                if (rule == Rule.FIRST_FIT || rule == Rule.FIRST_FIT_DECREASING) { chosen = n; break; }
                // score after placing, 0..100 per resource, averaged with equal weights (as NodeResourcesFit does)
                double cpuUsed = 100.0 * (usedCpu[n] + p.cpu()) / capCpu, memUsed = 100.0 * (usedMem[n] + p.mem()) / capMem;
                double score = rule == Rule.BEST_FIT ? (cpuUsed + memUsed) / 2 : ((100 - cpuUsed) + (100 - memUsed)) / 2;
                if (score > bestScore) { bestScore = score; chosen = n; }   // ties: lowest index
            }
            where[i] = chosen;
            if (chosen >= 0) { usedCpu[chosen] += p.cpu(); usedMem[chosen] += p.mem(); }
        }
        return where;
    }

    static double size(Pod p, int capCpu, int capMem) { return Math.max((double) p.cpu() / capCpu, (double) p.mem() / capMem); }

    /** The most pods that fit on `nodes` nodes, by trying every assignment (with pruning). */
    static int maxPlaceable(List<Pod> pods, int nodes, int capCpu, int capMem) {
        List<Pod> sorted = new ArrayList<>(pods);
        sorted.sort((a, b) -> Double.compare(size(b, capCpu, capMem), size(a, capCpu, capMem)));
        int[] best = {0};
        search(sorted, 0, 0, new int[nodes], new int[nodes], capCpu, capMem, best);
        return best[0];
    }

    private static void search(List<Pod> pods, int i, int placed, int[] uc, int[] um, int C, int M, int[] best) {
        if (placed + (pods.size() - i) <= best[0]) return;         // cannot beat the best: prune
        if (i == pods.size()) { best[0] = placed; return; }
        Pod p = pods.get(i);
        boolean triedEmpty = false;
        for (int n = 0; n < uc.length; n++) {
            boolean empty = uc[n] == 0 && um[n] == 0;
            if (empty && triedEmpty) continue;                      // empty nodes are interchangeable
            if (uc[n] + p.cpu() > C || um[n] + p.mem() > M) continue;
            if (empty) triedEmpty = true;
            uc[n] += p.cpu(); um[n] += p.mem();
            search(pods, i + 1, placed + 1, uc, um, C, M, best);
            uc[n] -= p.cpu(); um[n] -= p.mem();
        }
        search(pods, i + 1, placed, uc, um, C, M, best);           // leave this pod Pending
    }

    /** Classic bin packing: open a new node whenever nothing fits. Returns the number of nodes. */
    static int nodesNeeded(List<Pod> pods, int C, int M, Rule rule) {
        for (int n = 1; ; n++) {
            int[] w = place(pods, n, C, M, rule);
            if (Arrays.stream(w).allMatch(x -> x >= 0)) return n;
        }
    }

    /** One-dimensional first fit that opens bins on demand (used for the 11/9 check). */
    static int firstFit1D(int[] items, int cap, boolean decreasing) {
        int[] a = items.clone();
        if (decreasing) { Arrays.sort(a); for (int l = 0, r = a.length - 1; l < r; l++, r--) { int x = a[l]; a[l] = a[r]; a[r] = x; } }
        List<Integer> free = new ArrayList<>();
        outer:
        for (int x : a) {
            for (int b = 0; b < free.size(); b++) if (free.get(b) >= x) { free.set(b, free.get(b) - x); continue outer; }
            free.add(cap - x);
        }
        return free.size();
    }

    static int optimal1D(int[] items, int cap) {
        for (int bins = 1; ; bins++) if (fits(items.clone(), 0, new int[bins], cap)) return bins;
    }
    private static boolean fits(int[] items, int i, int[] load, int cap) {
        if (i == items.length) return true;
        Set<Integer> seen = new HashSet<>();
        for (int b = 0; b < load.length; b++) {
            if (load[b] + items[i] > cap || !seen.add(load[b])) continue;   // same load = same situation
            load[b] += items[i];
            if (fits(items, i + 1, load, cap)) { load[b] -= items[i]; return true; }
            load[b] -= items[i];
        }
        return false;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The page's example: 3 nodes of 8 CPU / 16 GB; small pods first, then one big pod.
        List<Pod> demo = List.of(new Pod(2, 4), new Pod(2, 4), new Pod(2, 4), new Pod(1, 2), new Pod(1, 2), new Pod(1, 2), new Pod(6, 12));
        assert place(demo, 3, 8, 16, Rule.WORST_FIT)[6] == -1 : "spreading should strand the big pod";
        assert place(demo, 3, 8, 16, Rule.BEST_FIT)[6] >= 0 : "packing should leave room for the big pod";
        assert maxPlaceable(demo, 3, 8, 16) == 7;

        Random rnd = new Random(48);
        for (int trial = 0; trial < 300; trial++) {
            int nodes = 1 + rnd.nextInt(4), n = 1 + rnd.nextInt(8);
            List<Pod> pods = new ArrayList<>();
            for (int i = 0; i < n; i++) pods.add(new Pod(1 + rnd.nextInt(6), 1 + rnd.nextInt(12)));
            int best = maxPlaceable(pods, nodes, 8, 16);
            for (Rule r : Rule.values()) {
                int[] w = place(pods, nodes, 8, 16, r);
                int[] uc = new int[nodes], um = new int[nodes];
                int placed = 0;
                for (int i = 0; i < n; i++) if (w[i] >= 0) { placed++; uc[w[i]] += pods.get(i).cpu(); um[w[i]] += pods.get(i).mem(); }
                for (int k = 0; k < nodes; k++) assert uc[k] <= 8 && um[k] <= 16 : r + " overfilled a node";
                assert placed <= best : r + " beat the exact optimum, so the brute force is wrong";
            }
            int fewest = 1;
            while (maxPlaceable(pods, fewest, 8, 16) < n) fewest++;
            for (Rule r : Rule.values()) assert nodesNeeded(pods, 8, 16, r) >= fewest : r + " used fewer nodes than the optimum";
        }
        // 1D: first fit decreasing never uses more than 11/9 OPT + 6/9 bins (Dosa 2007).
        for (int trial = 0; trial < 300; trial++) {
            int[] items = new int[1 + rnd.nextInt(9)];
            for (int i = 0; i < items.length; i++) items[i] = 1 + rnd.nextInt(10);
            int opt = optimal1D(items, 10), ffd = firstFit1D(items, 10, true), ff = firstFit1D(items, 10, false);
            assert opt <= ffd && 9 * ffd <= 11 * opt + 6 : "FFD bound broken: " + Arrays.toString(items);
            assert ff <= Math.floor(1.7 * opt) : "FF bound broken";
        }
        System.out.println("BinPacking: OK (4 rules never overfill or beat the exact optimum; FFD <= 11/9 OPT + 6/9 on 300 cases)");
    }
}
