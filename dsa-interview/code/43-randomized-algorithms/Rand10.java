import java.util.Random;

/**
 * LeetCode 470 — Implement Rand10() Using Rand7(). Rejection sampling on a 7 x 7 grid.
 * Mirrors pages/43-randomized-algorithms.html#lc470.
 */
public class Rand10 {

    private static final Random RND = new Random(10);
    static long calls = 0;

    static int rand7() { calls++; return 1 + RND.nextInt(7); }

    public static int rand10() {
        while (true) {
            int cell = (rand7() - 1) * 7 + rand7();   // 1..49, all equally likely
            if (cell <= 40) return (cell - 1) % 10 + 1;  // 40 cells, four per answer
            // 41..49: reject and roll both dice again
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        int[] count = new int[11];
        int runs = 200_000;
        for (int i = 0; i < runs; i++) {
            int v = rand10();
            assert v >= 1 && v <= 10;
            count[v]++;
        }
        for (int v = 1; v <= 10; v++) assert Math.abs(count[v] - runs / 10) < 600 : v + " " + count[v];
        double perCall = (double) calls / runs;
        assert Math.abs(perCall - 2.45) < 0.02 : perCall;   // 2 * 49/40 rand7 calls on average
        System.out.printf("Rand10: OK, %.3f rand7 calls per result%n", perCall);
    }
}
