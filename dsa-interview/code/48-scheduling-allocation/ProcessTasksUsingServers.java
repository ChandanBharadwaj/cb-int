import java.util.*;

/** LeetCode 1882. Process Tasks Using Servers: two heaps, free servers by (weight, index), busy ones by free time. */
public class ProcessTasksUsingServers {
    public int[] assignTasks(int[] servers, int[] tasks) {
        PriorityQueue<Integer> free = new PriorityQueue<>((a, b) ->
                servers[a] != servers[b] ? Integer.compare(servers[a], servers[b]) : Integer.compare(a, b));
        PriorityQueue<long[]> busy = new PriorityQueue<>((a, b) -> a[0] != b[0] ? Long.compare(a[0], b[0])
                : servers[(int) a[1]] != servers[(int) b[1]] ? Integer.compare(servers[(int) a[1]], servers[(int) b[1]])
                : Long.compare(a[1], b[1]));                       // {time it becomes free, server}
        for (int i = 0; i < servers.length; i++) free.add(i);
        int[] ans = new int[tasks.length];
        long time = 0;
        for (int j = 0; j < tasks.length; j++) {
            time = Math.max(time, j);                              // task j arrives at second j
            if (free.isEmpty()) time = Math.max(time, busy.peek()[0]);   // nobody free: wait for the first
            while (!busy.isEmpty() && busy.peek()[0] <= time) free.add((int) busy.poll()[1]);
            int s = free.poll();
            ans[j] = s;
            busy.add(new long[]{time + tasks[j], s});
        }
        return ans;
    }

    static int[] brute(int[] servers, int[] tasks) {               // second-by-second simulation
        long[] freeAt = new long[servers.length];
        int[] ans = new int[tasks.length];
        long time = 0;
        for (int j = 0; j < tasks.length; j++) {
            time = Math.max(time, j);
            while (true) {
                int pick = -1;
                for (int i = 0; i < servers.length; i++) if (freeAt[i] <= time
                        && (pick < 0 || servers[i] < servers[pick])) pick = i;
                if (pick >= 0) { ans[j] = pick; freeAt[pick] = time + tasks[j]; break; }
                time++;
            }
        }
        return ans;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        ProcessTasksUsingServers p = new ProcessTasksUsingServers();
        assert Arrays.equals(p.assignTasks(new int[]{3, 3, 2}, new int[]{1, 2, 3, 2, 1, 2}), new int[]{2, 2, 0, 2, 1, 2});
        assert Arrays.equals(p.assignTasks(new int[]{5, 1, 4, 3, 2}, new int[]{2, 1, 2, 4, 5, 2, 1}), new int[]{1, 4, 1, 4, 1, 3, 2});
        Random rnd = new Random(1882);
        for (int trial = 0; trial < 2000; trial++) {
            int[] s = new int[1 + rnd.nextInt(4)], t = new int[1 + rnd.nextInt(10)];
            for (int i = 0; i < s.length; i++) s[i] = 1 + rnd.nextInt(4);
            for (int i = 0; i < t.length; i++) t[i] = 1 + rnd.nextInt(6);
            assert Arrays.equals(p.assignTasks(s, t), brute(s, t)) : Arrays.toString(s) + Arrays.toString(t);
        }
        System.out.println("ProcessTasksUsingServers: OK (examples and 2000 random cases match a second-by-second simulation)");
    }
}
