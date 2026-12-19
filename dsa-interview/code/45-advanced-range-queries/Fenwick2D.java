import java.util.*;

/**
 * 2D Fenwick tree: add to one cell, sum any rectangle, O(log R * log C) each.
 * Mirrors pages/45-advanced-range-queries.html#two-d.
 */
public class Fenwick2D {

    //<page>
    static class Grid {
        final long[][] t;                               // 1-based in both directions
        final int rows, cols;

        Grid(int rows, int cols) {
            this.rows = rows; this.cols = cols;
            t = new long[rows + 1][cols + 1];
        }

        void add(int r, int c, long d) {
            for (int i = r + 1; i <= rows; i += i & -i)
                for (int j = c + 1; j <= cols; j += j & -j) t[i][j] += d;
        }

        long prefix(int r, int c) {                     // sum of rows 0..r, columns 0..c
            long s = 0;
            for (int i = r + 1; i > 0; i -= i & -i)
                for (int j = c + 1; j > 0; j -= j & -j) s += t[i][j];
            return s;
        }

        long rect(int r1, int c1, int r2, int c2) {     // inclusive corners, as on page 04
            return prefix(r2, c2) - prefix(r1 - 1, c2)
                 - prefix(r2, c1 - 1) + prefix(r1 - 1, c1 - 1);
        }
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Random rnd = new Random(2);
        for (int t = 0; t < 100; t++) {
            int R = 1 + rnd.nextInt(8), C = 1 + rnd.nextInt(8);
            long[][] ref = new long[R][C];
            Grid g = new Grid(R, C);
            for (int op = 0; op < 80; op++) {
                int r1 = rnd.nextInt(R), r2 = rnd.nextInt(R), c1 = rnd.nextInt(C), c2 = rnd.nextInt(C);
                if (r1 > r2) { int x = r1; r1 = r2; r2 = x; }
                if (c1 > c2) { int x = c1; c1 = c2; c2 = x; }
                if (rnd.nextBoolean()) { long d = rnd.nextInt(11) - 5; g.add(r1, c1, d); ref[r1][c1] += d; }
                else {
                    long w = 0;
                    for (int i = r1; i <= r2; i++) for (int j = c1; j <= c2; j++) w += ref[i][j];
                    assert g.rect(r1, c1, r2, c2) == w;
                }
            }
        }
        System.out.println("Fenwick2D ok");
    }
}
