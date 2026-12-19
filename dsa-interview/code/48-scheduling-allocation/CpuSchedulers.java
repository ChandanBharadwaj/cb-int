import java.util.*;

/**
 * Single-CPU scheduling policies simulated one time unit (tick) at a time, with the usual metrics.
 * FCFS and SJF never preempt; SRPT, RR, priority (with aging) and MLFQ can switch jobs at any tick.
 * The checks compare SRPT and SJF with a brute force over every non-preemptive order.
 */
public class CpuSchedulers {
    record Job(int arrival, int burst, int priority) {}          // priority: smaller number = more important
    record Result(int[] gantt, int[] finish, int[] firstRun) {}   // gantt[t] = job index, or -1 when idle

    enum Policy { FCFS, SJF, SRPT, RR, PRIORITY, MLFQ }

    static Result run(List<Job> jobs, Policy p, int quantum, int agingEvery) {
        int n = jobs.size(), done = 0, t = 0, cur = -1, slice = 0;
        int[] left = new int[n], finish = new int[n], first = new int[n], level = new int[n], waited = new int[n];
        Arrays.fill(first, -1);
        for (int i = 0; i < n; i++) left[i] = jobs.get(i).burst();
        Deque<Integer> ready = new ArrayDeque<>();                  // FIFO order of arrival / requeue
        List<Deque<Integer>> mlfq = List.of(new ArrayDeque<>(), new ArrayDeque<>(), new ArrayDeque<>());
        int[] mlfqQuantum = {1, 2, 4};
        List<Integer> gantt = new ArrayList<>();
        while (done < n) {
            for (int i = 0; i < n; i++) if (jobs.get(i).arrival() == t) { ready.add(i); mlfq.get(0).add(i); }
            if (p == Policy.MLFQ && t > 0 && t % 20 == 0) {          // priority boost: everyone back to the top
                List<Integer> all = new ArrayList<>();
                for (Deque<Integer> q : mlfq) { all.addAll(q); q.clear(); }
                for (int j : all) { level[j] = 0; mlfq.get(0).add(j); }
                slice = 0;
            }
            final int running = cur;
            int pick = switch (p) {
                case FCFS -> cur >= 0 ? cur : (ready.isEmpty() ? -1 : ready.peek());
                case SJF -> cur >= 0 ? cur : best(ready, (a, b) -> jobs.get(a).burst() != jobs.get(b).burst()
                        ? jobs.get(a).burst() - jobs.get(b).burst() : a - b);
                case SRPT -> best(ready, (a, b) -> left[a] != left[b] ? left[a] - left[b] : a == running ? -1 : b == running ? 1 : a - b);
                case PRIORITY -> best(ready, (a, b) -> {
                    int ea = jobs.get(a).priority() - (agingEvery > 0 ? waited[a] / agingEvery : 0);
                    int eb = jobs.get(b).priority() - (agingEvery > 0 ? waited[b] / agingEvery : 0);
                    return ea != eb ? ea - eb : a == running ? -1 : b == running ? 1 : a - b;
                });
                case RR -> {
                    if (cur >= 0 && slice < quantum) yield cur;
                    if (cur >= 0) { ready.remove(cur); ready.add(cur); }   // slice used up: to the back
                    slice = 0;
                    yield ready.isEmpty() ? -1 : ready.peek();
                }
                case MLFQ -> {
                    int top = -1;
                    for (Deque<Integer> q : mlfq) if (!q.isEmpty()) { top = q.peek(); break; }
                    if (top != cur) slice = 0;                         // a higher queue preempted, or cur left
                    yield top;
                }
            };
            if (pick != cur && p != Policy.MLFQ && p != Policy.RR) slice = 0;
            if (pick < 0) { gantt.add(-1); t++; continue; }
            cur = pick;
            if (first[cur] < 0) first[cur] = t;
            for (int j : ready) if (j != cur) waited[j]++;
            waited[cur] = 0;
            gantt.add(cur); left[cur]--; slice++; t++;
            if (left[cur] == 0) {
                finish[cur] = t; done++;
                ready.remove(cur); mlfq.get(level[cur]).remove(cur);
                cur = -1; slice = 0;
            } else if (p == Policy.MLFQ && slice == mlfqQuantum[level[cur]]) {
                mlfq.get(level[cur]).remove(cur);
                level[cur] = Math.min(2, level[cur] + 1);           // used its whole quantum: move down
                mlfq.get(level[cur]).add(cur);
                cur = -1; slice = 0;
            }
        }
        return new Result(gantt.stream().mapToInt(Integer::intValue).toArray(), finish, first);
    }

    static int best(Collection<Integer> c, Comparator<Integer> cmp) {
        return c.isEmpty() ? -1 : Collections.min(c, cmp);
    }

    /** Metrics: average waiting (turnaround minus burst), response (first run minus arrival), turnaround. */
    static double[] metrics(List<Job> jobs, Result r) {
        double w = 0, resp = 0, tat = 0;
        for (int i = 0; i < jobs.size(); i++) {
            int turn = r.finish()[i] - jobs.get(i).arrival();
            tat += turn; w += turn - jobs.get(i).burst(); resp += r.firstRun()[i] - jobs.get(i).arrival();
        }
        int n = jobs.size();
        return new double[]{w / n, resp / n, tat / n};
    }

    /** Smallest total turnaround over every non-preemptive order (brute force, n! orders). */
    static int bestNonPreemptive(List<Job> jobs) {
        int[] order = new int[jobs.size()];
        for (int i = 0; i < order.length; i++) order[i] = i;
        int best = Integer.MAX_VALUE;
        do {
            int t = 0, total = 0;
            for (int i : order) { t = Math.max(t, jobs.get(i).arrival()) + jobs.get(i).burst(); total += t - jobs.get(i).arrival(); }
            best = Math.min(best, total);
        } while (nextPermutation(order));
        return best;
    }

    static boolean nextPermutation(int[] a) {
        int i = a.length - 2;
        while (i >= 0 && a[i] >= a[i + 1]) i--;
        if (i < 0) return false;
        int j = a.length - 1;
        while (a[j] <= a[i]) j--;
        int x = a[i]; a[i] = a[j]; a[j] = x;
        for (int l = i + 1, r = a.length - 1; l < r; l++, r--) { x = a[l]; a[l] = a[r]; a[r] = x; }
        return true;
    }

    static int totalTurnaround(List<Job> jobs, Result r) {
        int s = 0;
        for (int i = 0; i < jobs.size(); i++) s += r.finish()[i] - jobs.get(i).arrival();
        return s;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The page's default example: a long job first, then short ones.
        List<Job> demo = List.of(new Job(0, 8, 3), new Job(1, 4, 1), new Job(2, 2, 2), new Job(3, 1, 1), new Job(6, 3, 2));
        Result fcfs = run(demo, Policy.FCFS, 2, 0), srpt = run(demo, Policy.SRPT, 2, 0);
        assert Arrays.equals(fcfs.finish(), new int[]{8, 12, 14, 15, 18}) : Arrays.toString(fcfs.finish());
        assert metrics(demo, srpt)[2] < metrics(demo, fcfs)[2] : "SRPT must beat FCFS here";

        Random rnd = new Random(48);
        for (int trial = 0; trial < 400; trial++) {
            int n = 2 + rnd.nextInt(5);
            List<Job> jobs = new ArrayList<>();
            for (int i = 0; i < n; i++) jobs.add(new Job(rnd.nextInt(8), 1 + rnd.nextInt(7), 1 + rnd.nextInt(3)));
            int work = jobs.stream().mapToInt(Job::burst).sum();
            for (Policy p : Policy.values()) {
                Result r = run(jobs, p, 1 + rnd.nextInt(3), rnd.nextInt(2) * 4);
                int[] ticks = new int[n];
                for (int g : r.gantt()) if (g >= 0) ticks[g]++;
                for (int i = 0; i < n; i++) {
                    assert ticks[i] == jobs.get(i).burst() : p + ": job ran for the wrong number of ticks";
                    assert r.firstRun()[i] >= jobs.get(i).arrival() : p + ": job ran before it arrived";
                }
                for (int t = 0; t < r.gantt().length; t++)           // never idle while some job is waiting
                    if (r.gantt()[t] < 0) for (int i = 0; i < n; i++)
                        assert !(jobs.get(i).arrival() <= t && r.finish()[i] > t) : p + ": idle with work waiting";
                assert r.gantt().length >= work;
            }
            // SRPT is optimal for total turnaround among all schedules, so it beats every non-preemptive order.
            int opt = bestNonPreemptive(jobs);
            assert totalTurnaround(jobs, run(jobs, Policy.SRPT, 1, 0)) <= opt : "SRPT lost to a non-preemptive order";
            // With every job present at time 0, SJF is the best non-preemptive order.
            List<Job> atZero = jobs.stream().map(j -> new Job(0, j.burst(), j.priority())).toList();
            assert totalTurnaround(atZero, run(atZero, Policy.SJF, 1, 0)) == bestNonPreemptive(atZero) : "SJF not optimal at time 0";
            // RR with a quantum longer than every job is FCFS.
            assert Arrays.equals(run(jobs, Policy.RR, 100, 0).gantt(), run(jobs, Policy.FCFS, 1, 0).gantt()) : "RR(big q) != FCFS";
        }
        System.out.println("CpuSchedulers: OK (6 policies on 400 random job sets; SRPT and SJF match the brute-force optimum)");
    }
}
