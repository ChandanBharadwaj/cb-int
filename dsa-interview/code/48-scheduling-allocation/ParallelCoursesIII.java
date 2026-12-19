import java.util.*;

/**
 * LeetCode 2050. Parallel Courses III: with unlimited workers, the finish time is the critical path,
 * the longest path through the DAG. Kahn's topological order carries the earliest finish of each course.
 */
public class ParallelCoursesIII {
    public int minimumTime(int n, int[][] relations, int[] time) {
        List<List<Integer>> next = new ArrayList<>();
        for (int i = 0; i < n; i++) next.add(new ArrayList<>());
        int[] indeg = new int[n], finish = new int[n];
        for (int[] r : relations) { next.get(r[0] - 1).add(r[1] - 1); indeg[r[1] - 1]++; }
        Deque<Integer> q = new ArrayDeque<>();
        for (int i = 0; i < n; i++) if (indeg[i] == 0) { q.add(i); finish[i] = time[i]; }
        int best = 0;
        while (!q.isEmpty()) {
            int v = q.poll();
            best = Math.max(best, finish[v]);
            for (int w : next.get(v)) {
                finish[w] = Math.max(finish[w], finish[v] + time[w]);   // w can start when its last input is done
                if (--indeg[w] == 0) q.add(w);
            }
        }
        return best;
    }

    static int brute(int n, int[][] rel, int[] time) {             // longest path ending at each node, by plain recursion
        int best = 0;
        for (int v = 0; v < n; v++) best = Math.max(best, longestEndingAt(v, rel, time));
        return best;
    }
    static int longestEndingAt(int v, int[][] rel, int[] time) {
        int before = 0;
        for (int[] r : rel) if (r[1] - 1 == v) before = Math.max(before, longestEndingAt(r[0] - 1, rel, time));
        return before + time[v];
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        ParallelCoursesIII p = new ParallelCoursesIII();
        assert p.minimumTime(3, new int[][]{{1, 3}, {2, 3}}, new int[]{3, 2, 5}) == 8;
        assert p.minimumTime(5, new int[][]{{1, 5}, {2, 5}, {3, 5}, {3, 4}, {4, 5}}, new int[]{1, 2, 3, 4, 5}) == 12;
        Random rnd = new Random(2050);
        for (int trial = 0; trial < 2000; trial++) {
            int n = 1 + rnd.nextInt(9);
            List<int[]> rel = new ArrayList<>();
            for (int a = 1; a <= n; a++) for (int b = a + 1; b <= n; b++) if (rnd.nextInt(3) == 0) rel.add(new int[]{a, b});
            int[] t = new int[n];
            for (int i = 0; i < n; i++) t[i] = 1 + rnd.nextInt(9);
            int[][] r = rel.toArray(new int[0][]);
            assert p.minimumTime(n, r, t) == brute(n, r, t);
        }
        System.out.println("ParallelCoursesIII: OK (examples and 2000 random DAGs match the recursive longest path)");
    }
}
