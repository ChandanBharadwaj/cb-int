import java.util.ArrayList;
import java.util.List;
import java.util.PriorityQueue;
import java.util.Random;

/**
 * A point quadtree on a flat square (x, y in metres after projecting a city, say).
 * A leaf holds up to CAPACITY points; one more and it splits into four quarters.
 * Range queries skip every quarter that misses the box. k-nearest uses a priority queue
 * of quarters and points ordered by distance, so it opens only the quarters it must.
 */
public class QuadTree {
    static final int CAPACITY = 4, MAX_DEPTH = 24;      // the depth cap stops endless splits on duplicates

    record Pt(double x, double y, int id) {}

    static final class Node {
        final double x0, y0, x1, y1; final int depth;
        List<Pt> pts = new ArrayList<>();
        Node[] kids;                                     // null while this is a leaf
        Node(double x0, double y0, double x1, double y1, int depth) { this.x0 = x0; this.y0 = y0; this.x1 = x1; this.y1 = y1; this.depth = depth; }

        void insert(Pt p) {
            if (kids != null) { child(p).insert(p); return; }
            pts.add(p);
            if (pts.size() > CAPACITY && depth < MAX_DEPTH) {
                double mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
                kids = new Node[] { new Node(x0, y0, mx, my, depth + 1), new Node(mx, y0, x1, my, depth + 1),
                                    new Node(x0, my, mx, y1, depth + 1), new Node(mx, my, x1, y1, depth + 1) };
                for (Pt q : pts) child(q).insert(q);
                pts = null;
            }
        }
        Node child(Pt p) { double mx = (x0 + x1) / 2, my = (y0 + y1) / 2; return kids[(p.x() >= mx ? 1 : 0) + (p.y() >= my ? 2 : 0)]; }

        /** Distance from (x, y) to the nearest point of this square; 0 when inside. */
        double minDist(double x, double y) {
            double dx = Math.max(Math.max(x0 - x, 0), x - x1), dy = Math.max(Math.max(y0 - y, 0), y - y1);
            return Math.sqrt(dx * dx + dy * dy);
        }
    }

    final Node root;
    int visited;                                         // nodes opened by the last query

    QuadTree(double size) { root = new Node(0, 0, size, size, 0); }
    void insert(double x, double y, int id) { root.insert(new Pt(x, y, id)); }

    /** Every point with qx0 <= x <= qx1 and qy0 <= y <= qy1. */
    List<Pt> range(double qx0, double qy0, double qx1, double qy1) {
        List<Pt> out = new ArrayList<>();
        visited = 0;
        range(root, qx0, qy0, qx1, qy1, out);
        return out;
    }
    private void range(Node n, double qx0, double qy0, double qx1, double qy1, List<Pt> out) {
        if (n.x1 < qx0 || n.x0 > qx1 || n.y1 < qy0 || n.y0 > qy1) return;   // the square misses the box
        visited++;
        if (n.kids == null) {
            for (Pt p : n.pts) if (p.x() >= qx0 && p.x() <= qx1 && p.y() >= qy0 && p.y() <= qy1) out.add(p);
        } else for (Node c : n.kids) range(c, qx0, qy0, qx1, qy1, out);
    }

    /** The k points closest to (x, y), nearest first. Best-first search with one priority queue. */
    List<Pt> nearest(double x, double y, int k) {
        record Entry(double d, Node node, Pt pt) {}
        PriorityQueue<Entry> pq = new PriorityQueue<>((a, b) -> Double.compare(a.d(), b.d()));
        pq.add(new Entry(root.minDist(x, y), root, null));
        List<Pt> out = new ArrayList<>();
        visited = 0;
        while (!pq.isEmpty() && out.size() < k) {
            Entry e = pq.poll();
            if (e.pt() != null) { out.add(e.pt()); continue; }   // a point: nothing left in the queue is closer
            visited++;
            Node n = e.node();
            if (n.kids == null) for (Pt p : n.pts) pq.add(new Entry(Math.hypot(p.x() - x, p.y() - y), null, p));
            else for (Node c : n.kids) pq.add(new Entry(c.minDist(x, y), c, null));
        }
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        QuadTree small = new QuadTree(100);
        double[][] pts = { {10, 10}, {12, 14}, {80, 80}, {82, 85}, {15, 11}, {11, 18} };
        for (int i = 0; i < pts.length; i++) small.insert(pts[i][0], pts[i][1], i);
        assert small.root.kids != null : "5 points in one corner force a split";
        assert small.range(0, 0, 20, 20).size() == 4;
        assert small.nearest(79, 79, 1).get(0).id() == 2;

        Random rnd = new Random(38);
        int n = 50_000;
        QuadTree t = new QuadTree(10_000);
        List<Pt> all = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            boolean city = i % 3 != 0;                     // two thirds of the points in one dense corner
            double x = city ? 2000 + rnd.nextGaussian() * 300 : rnd.nextDouble() * 10_000;
            double y = city ? 3000 + rnd.nextGaussian() * 300 : rnd.nextDouble() * 10_000;
            x = Math.max(0, Math.min(9999.9, x)); y = Math.max(0, Math.min(9999.9, y));
            t.insert(x, y, i); all.add(new Pt(x, y, i));
        }
        for (int q = 0; q < 300; q++) {
            double x = rnd.nextDouble() * 10_000, y = rnd.nextDouble() * 10_000, w = rnd.nextDouble() * 800;
            long expect = all.stream().filter(p -> p.x() >= x && p.x() <= x + w && p.y() >= y && p.y() <= y + w).count();
            assert t.range(x, y, x + w, y + w).size() == expect;

            int k = 1 + rnd.nextInt(10);
            List<Pt> got = t.nearest(x, y, k);
            List<Pt> brute = new ArrayList<>(all);
            brute.sort((a, b) -> Double.compare(Math.hypot(a.x() - x, a.y() - y), Math.hypot(b.x() - x, b.y() - y)));
            for (int i = 0; i < k; i++)
                assert Math.abs(Math.hypot(got.get(i).x() - x, got.get(i).y() - y) - Math.hypot(brute.get(i).x() - x, brute.get(i).y() - y)) < 1e-9;
            assert t.visited < 200 : "k-nearest opened " + t.visited + " nodes";
        }

        // 1,000 copies of one point: the depth cap stops the splitting
        QuadTree dup = new QuadTree(1);
        for (int i = 0; i < 1000; i++) dup.insert(0.5, 0.5, i);
        assert dup.range(0.4, 0.4, 0.6, 0.6).size() == 1000;

        System.out.println("QuadTree ok: range and k-nearest match a full scan on " + n + " points");
    }
}
