/**
 * Hilbert curve index on an n x n grid (n a power of two).
 * Like Z-order it gives every cell one number. Unlike Z-order, cells with
 * consecutive numbers always share a side: the curve never jumps.
 */
public class Hilbert {
    /** Cell (x, y) to its position along the curve, 0 .. n*n - 1. */
    public static long index(int n, int x, int y) {
        long d = 0;
        for (int s = n / 2; s > 0; s /= 2) {          // s = side of the current quadrant
            int rx = (x & s) > 0 ? 1 : 0;             // which half, left/right
            int ry = (y & s) > 0 ? 1 : 0;             // which half, bottom/top
            d += (long) s * s * ((3 * rx) ^ ry);      // quadrants are visited in the order 0, 1, 2, 3
            if (ry == 0) {                            // the two bottom quadrants are rotated copies
                if (rx == 1) { x = s - 1 - x; y = s - 1 - y; }
                int t = x; x = y; y = t;
            }
        }
        return d;
    }

    /** Position along the curve back to the cell: returns {x, y}. */
    public static int[] cell(int n, long d) {
        int x = 0, y = 0;
        for (int s = 1; s < n; s *= 2) {
            int rx = (int) (1 & (d / 2));
            int ry = (int) (1 & (d ^ rx));
            if (ry == 0) {
                if (rx == 1) { x = s - 1 - x; y = s - 1 - y; }
                int t = x; x = y; y = t;
            }
            x += s * rx;
            y += s * ry;
            d /= 4;
        }
        return new int[] { x, y };
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // the 2 x 2 curve is a U: (0,0) (0,1) (1,1) (1,0)
        assert index(2, 0, 0) == 0 && index(2, 0, 1) == 1 && index(2, 1, 1) == 2 && index(2, 1, 0) == 3;

        for (int n : new int[] { 2, 4, 8, 16, 64, 256 }) {
            boolean[] seen = new boolean[n * n];
            int[] prev = null;
            for (long d = 0; d < (long) n * n; d++) {
                int[] c = cell(n, d);
                assert c[0] >= 0 && c[0] < n && c[1] >= 0 && c[1] < n;
                assert index(n, c[0], c[1]) == d : "round trip failed at " + d;
                assert !seen[c[0] * n + c[1]] : "cell visited twice";
                seen[c[0] * n + c[1]] = true;
                if (prev != null)   // the property Z-order lacks
                    assert Math.abs(c[0] - prev[0]) + Math.abs(c[1] - prev[1]) == 1 : "jump at " + d;
                prev = c;
            }
        }

        // each quarter of the index range is one quadrant of the grid
        int n = 16;
        for (int q = 0; q < 4; q++) {
            int[] first = cell(n, q * 64L);
            for (long d = q * 64L; d < (q + 1) * 64L; d++) {
                int[] c = cell(n, d);
                assert c[0] / 8 == first[0] / 8 && c[1] / 8 == first[1] / 8;
            }
        }
        System.out.println("Hilbert ok: on a 256 x 256 grid all 65,536 steps move to a side-neighbour");
    }
}
