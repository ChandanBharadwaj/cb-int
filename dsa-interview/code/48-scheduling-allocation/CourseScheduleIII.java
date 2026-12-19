import java.util.*;

/**
 * LeetCode 630. Course Schedule III: take courses in deadline order (EDF); when the running total passes the
 * current deadline, drop the longest course taken so far (a max-heap). Checked against all subsets.
 */
public class CourseScheduleIII {
    public int scheduleCourse(int[][] courses) {
        int[][] c = courses.clone();
        Arrays.sort(c, Comparator.comparingInt(x -> x[1]));       // earliest deadline first
        PriorityQueue<Integer> taken = new PriorityQueue<>(Comparator.reverseOrder());
        int total = 0;
        for (int[] course : c) {
            taken.add(course[0]);
            total += course[0];
            if (total > course[1]) total -= taken.poll();          // over the deadline: drop the longest
        }
        return taken.size();
    }

    /** A set of courses is doable iff taking them in deadline order meets every deadline. */
    static int brute(int[][] courses) {
        int n = courses.length, best = 0;
        int[][] c = courses.clone();
        Arrays.sort(c, Comparator.comparingInt(x -> x[1]));
        for (int mask = 0; mask < 1 << n; mask++) {
            int t = 0; boolean ok = true;
            for (int i = 0; i < n && ok; i++) if ((mask >> i & 1) == 1) { t += c[i][0]; ok = t <= c[i][1]; }
            if (ok) best = Math.max(best, Integer.bitCount(mask));
        }
        return best;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        CourseScheduleIII s = new CourseScheduleIII();
        assert s.scheduleCourse(new int[][]{{100, 200}, {200, 1300}, {1000, 1250}, {2000, 3200}}) == 3;
        assert s.scheduleCourse(new int[][]{{1, 2}}) == 1;
        assert s.scheduleCourse(new int[][]{{3, 2}, {4, 3}}) == 0;
        Random rnd = new Random(630);
        for (int trial = 0; trial < 3000; trial++) {
            int[][] c = new int[1 + rnd.nextInt(10)][];
            for (int i = 0; i < c.length; i++) c[i] = new int[]{1 + rnd.nextInt(8), 1 + rnd.nextInt(25)};
            assert s.scheduleCourse(c) == brute(c) : Arrays.deepToString(c);
        }
        System.out.println("CourseScheduleIII: OK (examples and 3000 random cases match the subset search)");
    }
}
