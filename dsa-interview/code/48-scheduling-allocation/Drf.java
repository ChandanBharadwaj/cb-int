import java.util.*;

/**
 * Fair sharing of one resource (max-min, "water filling") and of several resources
 * (Dominant Resource Fairness, Ghodsi et al., NSDI 2011), with brute-force checks.
 */
public class Drf {
    /** Max-min fair split of `capacity` among demands: nobody gets more than asked, the smallest get theirs first. */
    static double[] maxMin(double capacity, double[] demand) {
        int n = demand.length;
        Integer[] order = new Integer[n];
        for (int i = 0; i < n; i++) order[i] = i;
        Arrays.sort(order, Comparator.comparingDouble(i -> demand[i]));
        double[] give = new double[n];
        double left = capacity;
        for (int k = 0; k < n; k++) {
            int i = order[k];
            double equal = left / (n - k);                  // an equal split of what is left among those still waiting
            give[i] = Math.min(demand[i], equal);
            left -= give[i];
        }
        return give;
    }

    /**
     * DRF progressive filling. capacity[r] per resource; perTask[u][r] what one task of user u needs.
     * Repeatedly gives one task to the user with the smallest dominant share whose task still fits.
     * Returns tasks per user.
     */
    static int[] drf(double[] capacity, double[][] perTask) {
        int users = perTask.length, res = capacity.length;
        int[] tasks = new int[users];
        double[] used = new double[res];
        boolean[] blocked = new boolean[users];
        while (true) {
            int pick = -1;
            double lowest = Double.MAX_VALUE;
            for (int u = 0; u < users; u++) {
                if (blocked[u]) continue;
                double dom = dominantShare(tasks[u], perTask[u], capacity);
                if (dom < lowest) { lowest = dom; pick = u; }
            }
            if (pick < 0) return tasks;
            boolean fits = true;
            for (int r = 0; r < res; r++) if (used[r] + perTask[pick][r] > capacity[r] + 1e-9) fits = false;
            if (!fits) { blocked[pick] = true; continue; }    // this user's next task fits nowhere: skip it from now on
            for (int r = 0; r < res; r++) used[r] += perTask[pick][r];
            tasks[pick]++;
        }
    }

    static double dominantShare(int tasks, double[] perTask, double[] capacity) {
        double d = 0;
        for (int r = 0; r < capacity.length; r++) d = Math.max(d, tasks * perTask[r] / capacity[r]);
        return d;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Max-min: 10 units, demands 2, 2.6, 4, 5 -> 2, 2.6, 2.7, 2.7.
        double[] g = maxMin(10, new double[]{2, 2.6, 4, 5});
        assert Math.abs(g[0] - 2) < 1e-9 && Math.abs(g[1] - 2.6) < 1e-9 && Math.abs(g[2] - 2.7) < 1e-9 && Math.abs(g[3] - 2.7) < 1e-9;

        // The DRF paper's example: 9 CPUs and 18 GB; A needs <1 CPU, 4 GB> per task, B needs <3 CPU, 1 GB>.
        int[] t = drf(new double[]{9, 18}, new double[][]{{1, 4}, {3, 1}});
        assert t[0] == 3 && t[1] == 2 : Arrays.toString(t);   // A: 3 CPU 12 GB (2/3 of memory); B: 6 CPU 2 GB (2/3 of CPU)

        Random rnd = new Random(48);
        for (int trial = 0; trial < 500; trial++) {
            // max-min: total given = min(capacity, total demand); and no one below their demand gets less than anyone else
            int n = 1 + rnd.nextInt(6);
            double[] d = new double[n];
            for (int i = 0; i < n; i++) d[i] = 1 + rnd.nextInt(9);
            double cap = 1 + rnd.nextInt(30), sum = 0, total = 0;
            double[] m = maxMin(cap, d);
            for (int i = 0; i < n; i++) { sum += m[i]; total += d[i]; assert m[i] <= d[i] + 1e-9; }
            assert Math.abs(sum - Math.min(cap, total)) < 1e-9 : "max-min must hand out everything it can";
            for (int i = 0; i < n; i++) if (m[i] < d[i] - 1e-9) for (int j = 0; j < n; j++) assert m[j] <= m[i] + 1e-9 : "an unsatisfied user got less than another";

            // DRF: the allocation fits, and it stops only when no user's next task fits (Pareto efficient).
            int users = 2 + rnd.nextInt(2);
            double[] capacity = {4 + rnd.nextInt(13), 8 + rnd.nextInt(25)};
            double[][] per = new double[users][2];
            for (int u = 0; u < users; u++) { per[u][0] = 1 + rnd.nextInt(4); per[u][1] = 1 + rnd.nextInt(6); }
            int[] a = drf(capacity, per);
            double[] used = new double[2];
            for (int u = 0; u < users; u++) for (int r = 0; r < 2; r++) used[r] += a[u] * per[u][r];
            assert used[0] <= capacity[0] + 1e-9 && used[1] <= capacity[1] + 1e-9 : "DRF overallocated";
            for (int u = 0; u < users; u++) {                      // Pareto: no user can get one more task
                boolean fits = used[0] + per[u][0] <= capacity[0] + 1e-9 && used[1] + per[u][1] <= capacity[1] + 1e-9;
                assert !fits : "DRF stopped while a task still fits";
            }
            // Note: with whole tasks, the "at least an equal split" guarantee of the paper holds only approximately
            // (6 CPU, 21 GB, A <2,2>, B <1,2> gives B 2 tasks where a third of the cluster would give it 3).
        }
        System.out.println("Drf: OK (max-min water filling and DRF on the paper's example and 500 random cases)");
    }
}
