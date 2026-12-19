import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * A fixed grid for "find everything within r km": cut the map into cells of cellDeg x cellDeg degrees,
 * keep a hash map from cell to the points inside it, and on a query look only at the cells that
 * overlap the circle's bounding box. Points can move (a driver's position update) in O(1).
 */
public class GridNearby {
    static final double R = 6371.0088;                       // mean Earth radius, km

    record Pt(int id, double lat, double lng) {}

    final double cellDeg;
    final int cols, rows;                                    // cells around the globe, pole to pole
    final Map<Long, List<Pt>> cells = new HashMap<>();
    final Map<Integer, Pt> byId = new HashMap<>();

    GridNearby(double cellDeg) {
        this.cellDeg = cellDeg;
        cols = (int) Math.ceil(360 / cellDeg);
        rows = (int) Math.ceil(180 / cellDeg);
    }

    int col(double lng) { return Math.floorMod((int) Math.floor((lng + 180) / cellDeg), cols); }
    int row(double lat) { return Math.min(rows - 1, (int) Math.floor((lat + 90) / cellDeg)); }
    long key(int row, int col) { return (long) row * cols + col; }

    /** Add a point, or move it if the id is already known. */
    void put(int id, double lat, double lng) {
        Pt old = byId.get(id);
        if (old != null) cells.get(key(row(old.lat()), col(old.lng()))).remove(old);
        Pt p = new Pt(id, lat, lng);
        byId.put(id, p);
        cells.computeIfAbsent(key(row(lat), col(lng)), k -> new ArrayList<>()).add(p);
    }

    /** Every point within radiusKm of (lat, lng). */
    List<Pt> within(double lat, double lng, double radiusKm) {
        double dLat = Math.toDegrees(radiusKm / R);
        double cos = Math.cos(Math.toRadians(lat));
        boolean allLng = lat + dLat >= 90 || lat - dLat <= -90 || cos < 1e-9;
        double dLng = allLng ? 180 : Math.toDegrees(Math.asin(Math.min(1, Math.sin(radiusKm / R) / cos)));
        int r0 = row(Math.max(-90, lat - dLat)), r1 = row(Math.min(90, lat + dLat));
        int c0 = (int) Math.floor((lng - dLng + 180) / cellDeg), c1 = (int) Math.floor((lng + dLng + 180) / cellDeg);
        if (allLng || c1 - c0 + 1 >= cols) { c0 = 0; c1 = cols - 1; }   // the box goes all the way round
        List<Pt> out = new ArrayList<>();
        for (int r = r0; r <= r1; r++)
            for (int c = c0; c <= c1; c++) {                    // floorMod wraps across the 180 degree line
                List<Pt> list = cells.get(key(r, Math.floorMod(c, cols)));
                if (list == null) continue;
                for (Pt p : list) if (haversineKm(lat, lng, p.lat(), p.lng()) <= radiusKm) out.add(p);
            }
        return out;
    }

    static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        double s1 = Math.sin(Math.toRadians(lat2 - lat1) / 2), s2 = Math.sin(Math.toRadians(lng2 - lng1) / 2);
        double a = s1 * s1 + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * s2 * s2;
        return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // a small hand-checked case around Bengaluru: 0.01 degrees of latitude is 1.11 km
        GridNearby g = new GridNearby(0.02);
        g.put(1, 12.9716, 77.5946);
        g.put(2, 12.9816, 77.5946);    // 1.11 km north
        g.put(3, 13.0016, 77.5946);    // 3.34 km north
        assert g.within(12.9716, 77.5946, 2).size() == 2;
        g.put(3, 12.9726, 77.5950);    // driver 3 drives close: moved, not duplicated
        assert g.within(12.9716, 77.5946, 2).size() == 3 && g.byId.size() == 3;

        // random points, compared with a full scan, including queries near the poles and the 180 degree line
        Random rnd = new Random(38);
        for (double cell : new double[] { 0.05, 0.5, 5 }) {
            GridNearby grid = new GridNearby(cell);
            List<Pt> all = new ArrayList<>();
            for (int i = 0; i < 20_000; i++) {
                double lat, lng;
                if (i % 2 == 0) { lat = 12 + rnd.nextDouble(); lng = 77 + rnd.nextDouble(); }       // a dense city
                else { lat = Math.toDegrees(Math.asin(2 * rnd.nextDouble() - 1)); lng = rnd.nextDouble() * 360 - 180; }
                grid.put(i, lat, lng);
                all.add(new Pt(i, lat, lng));
            }
            double[][] queries = { {12.5, 77.5, 3}, {12.5, 77.5, 40}, {0, 179.9, 300}, {0, -179.95, 50}, {89.5, 0, 200}, {-89.9, 10, 100}, {40, -74, 1500} };
            for (double[] q : queries) {
                long expect = all.stream().filter(p -> haversineKm(q[0], q[1], p.lat(), p.lng()) <= q[2]).count();
                List<Pt> got = grid.within(q[0], q[1], q[2]);
                assert got.size() == expect : "cell " + cell + " query " + q[0] + "," + q[1] + " r=" + q[2] + ": " + got.size() + " vs " + expect;
            }
        }

        // moving every point many times keeps exactly one copy of each
        GridNearby m = new GridNearby(0.01);
        for (int step = 0; step < 50; step++)
            for (int id = 0; id < 1000; id++) m.put(id, 12 + rnd.nextDouble() * 0.2, 77 + rnd.nextDouble() * 0.2);
        int stored = m.cells.values().stream().mapToInt(List::size).sum();
        assert stored == 1000 : stored;

        System.out.println("GridNearby ok: matches a full scan on 7 queries x 3 cell sizes, and moves keep one copy per point");
    }
}
