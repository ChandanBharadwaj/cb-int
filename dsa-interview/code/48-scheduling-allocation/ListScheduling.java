import java.util.*;

/**
 * List scheduling of a task DAG on m identical workers. Whenever a worker is free it takes the ready task
 * with the highest priority. "Critical path first" uses each task's bottom level: the longest path from the
 * task to the end, its own duration included. Graham (1966): any list schedule finishes within
 * W/m + (1 - 1/m) * CP, so within (2 - 1/m) times the optimum, where W is total work and CP the critical path.
 */
public class ListScheduling {
    enum Rule { CRITICAL_PATH, SHORTEST_FIRST, INPUT_ORDER }

    /** Bottom level of every task: duration + longest bottom level among its successors. */
    static int[] bottomLevels(int[] dur, List<List<Integer>> succ) {
        int n = dur.length;
        int[] bl = new int[n];
        for (int v : reverseTopo(n, succ)) {
            int best = 0;
            for (int s : succ.get(v)) best = Math.max(best, bl[s]);
            bl[v] = dur[v] + best;
        }
        return bl;
    }

    static List<Integer> reverseTopo(int n, List<List<Integer>> succ) {
        int[] indeg = new int[n];
        for (List<Integer> l : succ) for (int s : l) indeg[s]++;
        Deque<Integer> q = new ArrayDeque<>();
        for (int i = 0; i < n; i++) if (indeg[i] == 0) q.add(i);
        List<Integer> order = new ArrayList<>();
        while (!q.isEmpty()) {
            int v = q.poll(); order.add(v);
            for (int s : succ.get(v)) if (--indeg[s] == 0) q.add(s);
        }
        if (order.size() != n) throw new IllegalArgumentException("not a DAG");
        Collections.reverse(order);
        return order;
    }

    /** Returns start times; the makespan is max(start + dur). */
    static int[] schedule(int[] dur, List<List<Integer>> succ, int m, Rule rule) {
        int n = dur.length;
        int[] bl = bottomLevels(dur, succ), waiting = new int[n], start = new int[n];
        for (List<Integer> l : succ) for (int s : l) waiting[s]++;
        Comparator<Integer> prio = switch (rule) {
            case CRITICAL_PATH -> Comparator.<Integer>comparingInt(v -> -bl[v]).thenComparingInt(v -> v);
            case SHORTEST_FIRST -> Comparator.<Integer>comparingInt(v -> dur[v]).thenComparingInt(v -> v);
            case INPUT_ORDER -> Comparator.comparingInt(v -> v);
        };
        PriorityQueue<Integer> ready = new PriorityQueue<>(prio);
        for (int i = 0; i < n; i++) if (waiting[i] == 0) ready.add(i);
        PriorityQueue<int[]> running = new PriorityQueue<>(Comparator.comparingInt(a -> a[0]));   // {finish, task}
        int t = 0, free = m, done = 0;
        while (done < n) {
            while (free > 0 && !ready.isEmpty()) {                       // fill every free worker
                int v = ready.poll();
                start[v] = t; free--;
                running.add(new int[]{t + dur[v], v});
            }
            t = running.peek()[0];                                       // jump to the next finish
            while (!running.isEmpty() && running.peek()[0] == t) {
                int v = running.poll()[1];
                free++; done++;
                for (int s : succ.get(v)) if (--waiting[s] == 0) ready.add(s);
            }
        }
        return start;
    }

    static int makespan(int[] start, int[] dur) {
        int end = 0;
        for (int i = 0; i < dur.length; i++) end = Math.max(end, start[i] + dur[i]);
        return end;
    }

    static List<List<Integer>> graph(int n, int[][] edges) {
        List<List<Integer>> succ = new ArrayList<>();
        for (int i = 0; i < n; i++) succ.add(new ArrayList<>());
        for (int[] e : edges) succ.get(e[0]).add(e[1]);
        return succ;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The page's build DAG: A compile core, B api, C web, D core tests, E integration tests, F lint, G docs, H package.
        int[] dur = {3, 2, 2, 4, 6, 1, 2, 2};
        List<List<Integer>> succ = graph(8, new int[][]{{0, 1}, {0, 2}, {0, 3}, {1, 4}, {2, 4}, {3, 7}, {4, 7}});
        int[] bl = bottomLevels(dur, succ);
        assert bl[0] == 13 : "critical path A-B-E-H = 3+2+6+2";
        assert makespan(schedule(dur, succ, 2, Rule.CRITICAL_PATH), dur) == 13;
        assert makespan(schedule(dur, succ, 2, Rule.SHORTEST_FIRST), dur) == 14 : "starting F and G first delays A";

        Random rnd = new Random(48);
        for (int trial = 0; trial < 1000; trial++) {
            int n = 2 + rnd.nextInt(12), m = 1 + rnd.nextInt(4);
            int[] d = new int[n];
            for (int i = 0; i < n; i++) d[i] = 1 + rnd.nextInt(9);
            List<int[]> es = new ArrayList<>();
            for (int a = 0; a < n; a++) for (int b = a + 1; b < n; b++) if (rnd.nextInt(4) == 0) es.add(new int[]{a, b});
            List<List<Integer>> g = graph(n, es.toArray(new int[0][]));
            int cp = Arrays.stream(bottomLevels(d, g)).max().getAsInt(), work = Arrays.stream(d).sum();
            for (Rule r : Rule.values()) {
                int[] st = schedule(d, g, m, r);
                int t = makespan(st, d);
                for (int[] e : es) assert st[e[1]] >= st[e[0]] + d[e[0]] : "a task started before its input was done";
                for (int time = 0; time < t; time++) {                   // never more than m tasks at once
                    int busy = 0;
                    for (int i = 0; i < n; i++) if (st[i] <= time && time < st[i] + d[i]) busy++;
                    assert busy <= m : "more than m tasks running";
                }
                assert t >= cp && (long) t * m >= work : "faster than the lower bound";
                assert (double) t <= (double) work / m + (1 - 1.0 / m) * cp + 1e-9 : "Graham's bound broken";
            }
            if (m == 1) assert makespan(schedule(d, g, 1, Rule.INPUT_ORDER), d) == work;
        }
        System.out.println("ListScheduling: OK (example: critical path first 13, shortest first 14; Graham's bound on 1000 random DAGs)");
    }
}
