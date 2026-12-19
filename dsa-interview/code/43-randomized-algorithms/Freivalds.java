import java.util.Random;

/**
 * Freivalds' check: is A * B == C? Multiply by a random 0/1 vector instead of multiplying
 * the matrices. O(n^2) per round; a wrong C survives one round with chance at most 1/2.
 * Mirrors pages/43-randomized-algorithms.html#freivalds.
 */
public class Freivalds {

    static long[] times(long[][] m, long[] v) {
        int n = m.length;
        long[] out = new long[n];
        for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) out[i] += m[i][j] * v[j];
        return out;
    }

    /** false means "definitely wrong"; true means "right, except with chance at most 2^-rounds". */
    static boolean probablyEqual(long[][] a, long[][] b, long[][] c, int rounds, Random rnd) {
        int n = a.length;
        for (int t = 0; t < rounds; t++) {
            long[] r = new long[n];
            for (int i = 0; i < n; i++) r[i] = rnd.nextInt(2);
            long[] abr = times(a, times(b, r));       // A(Br): two O(n^2) products
            long[] cr = times(c, r);
            for (int i = 0; i < n; i++) if (abr[i] != cr[i]) return false;   // a witness: C is wrong
        }
        return true;
    }

    static long[][] multiply(long[][] a, long[][] b) {
        int n = a.length;
        long[][] c = new long[n][n];
        for (int i = 0; i < n; i++) for (int k = 0; k < n; k++) for (int j = 0; j < n; j++) c[i][j] += a[i][k] * b[k][j];
        return c;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Random rnd = new Random(2);
        int n = 120;
        long[][] a = new long[n][n], b = new long[n][n];
        for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) { a[i][j] = rnd.nextInt(19) - 9; b[i][j] = rnd.nextInt(19) - 9; }
        long[][] c = multiply(a, b);
        assert probablyEqual(a, b, c, 20, rnd);       // a correct product always passes
        c[37][81] += 1;                                // one wrong entry out of 14,400
        assert !probablyEqual(a, b, c, 20, rnd);       // caught (miss chance 2^-20)
        // one round alone: a single wrong entry is caught exactly when r[81] == 1, about half the time
        int caught = 0;
        for (int t = 0; t < 2_000; t++) if (!probablyEqual(a, b, c, 1, rnd)) caught++;
        assert caught > 900 && caught < 1_100 : caught;
        System.out.println("Freivalds: OK, one round caught the error " + caught + " / 2000 times");
    }
}
