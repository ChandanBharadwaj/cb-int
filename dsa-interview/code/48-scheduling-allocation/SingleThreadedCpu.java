import java.util.*;

/** LeetCode 1834. Single-Threaded CPU: non-preemptive shortest-job-first with a heap, ties by index. */
public class SingleThreadedCpu {
    public int[] getOrder(int[][] tasks) {
        int n = tasks.length;
        Integer[] byTime = new Integer[n];
        for (int i = 0; i < n; i++) byTime[i] = i;
        Arrays.sort(byTime, Comparator.comparingInt(i -> tasks[i][0]));
        PriorityQueue<Integer> ready = new PriorityQueue<>((a, b) ->
                tasks[a][1] != tasks[b][1] ? Integer.compare(tasks[a][1], tasks[b][1]) : Integer.compare(a, b));
        int[] order = new int[n];
        long time = 0;
        int next = 0, k = 0;
        while (k < n) {
            if (ready.isEmpty() && time < tasks[byTime[next]][0]) time = tasks[byTime[next]][0];   // CPU idle: jump ahead
            while (next < n && tasks[byTime[next]][0] <= time) ready.add(byTime[next++]);
            int t = ready.poll();
            order[k++] = t;
            time += tasks[t][1];
        }
        return order;
    }

    static int[] brute(int[][] tasks) {                       // O(n^2): scan everything at every pick
        int n = tasks.length;
        boolean[] used = new boolean[n];
        int[] order = new int[n];
        long time = 0;
        for (int k = 0; k < n; k++) {
            int pick = -1;
            for (int i = 0; i < n; i++) if (!used[i] && tasks[i][0] <= time
                    && (pick < 0 || tasks[i][1] < tasks[pick][1])) pick = i;
            if (pick < 0) {                                       // idle: move to the earliest arrival
                long first = Long.MAX_VALUE;
                for (int i = 0; i < n; i++) if (!used[i]) first = Math.min(first, tasks[i][0]);
                time = first; k--; continue;
            }
            used[pick] = true; order[k] = pick; time += tasks[pick][1];
        }
        return order;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        SingleThreadedCpu s = new SingleThreadedCpu();
        assert Arrays.equals(s.getOrder(new int[][]{{1, 2}, {2, 4}, {3, 2}, {4, 1}}), new int[]{0, 2, 3, 1});
        assert Arrays.equals(s.getOrder(new int[][]{{7, 10}, {7, 12}, {7, 5}, {7, 4}, {7, 2}}), new int[]{4, 3, 2, 0, 1});
        Random rnd = new Random(1834);
        for (int trial = 0; trial < 2000; trial++) {
            int[][] t = new int[1 + rnd.nextInt(9)][];
            for (int i = 0; i < t.length; i++) t[i] = new int[]{1 + rnd.nextInt(15), 1 + rnd.nextInt(6)};
            assert Arrays.equals(s.getOrder(t), brute(t)) : Arrays.deepToString(t);
        }
        System.out.println("SingleThreadedCpu: OK (examples and 2000 random cases match the O(n^2) scan)");
    }
}
