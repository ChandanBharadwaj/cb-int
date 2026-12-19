import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Integer geometry from pages/23-math-geometry.html: the orientation test,
 * the shoelace area, segment intersection, and Andrew's monotone chain hull.
 * Everything is exact because it only adds and multiplies longs.
 */
public class ConvexHull {

    /** > 0: o -> a -> b turns left; < 0: right; 0: on one line */
    static long cross(long[] o, long[] a, long[] b) {
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    }

    /** hull corners in counter-clockwise order, no points on edges */
    static List<long[]> hull(long[][] pts) {
        long[][] p = pts.clone();
        Arrays.sort(p, (u, v) -> u[0] != v[0] ? Long.compare(u[0], v[0]) : Long.compare(u[1], v[1]));
        int n = p.length;
        if (n < 3) return new ArrayList<>(Arrays.asList(p));
        long[][] h = new long[2 * n][];
        int k = 0;
        for (int i = 0; i < n; i++) {                       // lower chain
            while (k >= 2 && cross(h[k - 2], h[k - 1], p[i]) <= 0) k--;
            h[k++] = p[i];
        }
        for (int i = n - 2, low = k + 1; i >= 0; i--) {     // upper chain
            while (k >= low && cross(h[k - 2], h[k - 1], p[i]) <= 0) k--;
            h[k++] = p[i];
        }
        return new ArrayList<>(Arrays.asList(h).subList(0, k - 1)); // last = first
    }

    /** twice the signed area of a polygon (shoelace formula) */
    static long area2(List<long[]> poly) {
        long s = 0;
        for (int i = 0, n = poly.size(); i < n; i++) {
            long[] a = poly.get(i), b = poly.get((i + 1) % n);
            s += a[0] * b[1] - a[1] * b[0];
        }
        return s;
    }

    /** do segments ab and cd touch or cross? */
    static boolean intersects(long[] a, long[] b, long[] c, long[] d) {
        long d1 = Long.signum(cross(a, b, c)), d2 = Long.signum(cross(a, b, d));
        long d3 = Long.signum(cross(c, d, a)), d4 = Long.signum(cross(c, d, b));
        if (d1 * d2 < 0 && d3 * d4 < 0) return true;      // proper crossing
        return (d1 == 0 && onBox(a, b, c)) || (d2 == 0 && onBox(a, b, d))
            || (d3 == 0 && onBox(c, d, a)) || (d4 == 0 && onBox(c, d, b));
    }

    private static boolean onBox(long[] a, long[] b, long[] p) {
        return Math.min(a[0], b[0]) <= p[0] && p[0] <= Math.max(a[0], b[0])
            && Math.min(a[1], b[1]) <= p[1] && p[1] <= Math.max(a[1], b[1]);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        long[] o = {4, 3}, a = {13, 5}, b = {15, 11};
        assert cross(o, a, b) > 0 && cross(o, b, a) < 0;
        assert cross(new long[]{3, 2}, new long[]{9, 5}, new long[]{17, 9}) == 0;

        long[][] square = {{8, 5}, {32, 5}, {32, 25}, {8, 25}, {20, 5}, {20, 15}, {14, 12}, {26, 19}, {32, 15}};
        List<long[]> h = hull(square);
        assert h.size() == 4 : "points on edges and inside are dropped";
        assert area2(h) == 2 * 24 * 20;                   // counter-clockwise, so positive

        // every input point must be inside or on the hull: no right turn from any edge
        java.util.Random rnd = new java.util.Random(7);
        for (int t = 0; t < 200; t++) {
            long[][] pts = new long[3 + rnd.nextInt(30)][];
            for (int i = 0; i < pts.length; i++) pts[i] = new long[]{rnd.nextInt(50), rnd.nextInt(50)};
            List<long[]> hh = hull(pts);
            for (int i = 0; i < hh.size() && hh.size() >= 3; i++)
                for (long[] p : pts)
                    assert cross(hh.get(i), hh.get((i + 1) % hh.size()), p) >= 0;
        }

        assert intersects(new long[]{0, 0}, new long[]{4, 4}, new long[]{0, 4}, new long[]{4, 0});
        assert !intersects(new long[]{0, 0}, new long[]{1, 1}, new long[]{2, 2}, new long[]{3, 3});
        assert intersects(new long[]{0, 0}, new long[]{2, 2}, new long[]{2, 2}, new long[]{3, 0}); // touching end

        System.out.println("ConvexHull: OK");
    }
}
