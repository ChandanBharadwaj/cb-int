import java.util.*;

/**
 * Window assigners as Kafka Streams and Flink define them, on whole-second timestamps.
 * Tumbling and hopping windows are aligned to time 0 and half-open: [start, end).
 * Session windows: each event opens [ts, ts + gap); windows that overlap or touch merge,
 * so two events are in one session when they are at most `gap` apart.
 */
public class WindowAssigners {
    record Window(long start, long end) {
        boolean touches(Window o) { return start <= o.end && o.start <= end; }
        Window span(Window o) { return new Window(Math.min(start, o.start), Math.max(end, o.end)); }
        public String toString() { return "[" + start + "," + end + ")"; }
    }

    /** One window per event: the size-long slot that contains ts. */
    static Window tumbling(long ts, long size) {
        long start = Math.floorDiv(ts, size) * size;       // floorDiv: correct for negative ts too
        return new Window(start, start + size);
    }

    /** size / advance windows per event (rounded up), oldest first. */
    static List<Window> hopping(long ts, long size, long advance) {
        List<Window> out = new ArrayList<>();
        long last = Math.floorDiv(ts, advance) * advance;  // newest window start <= ts
        for (long s = last; s > ts - size; s -= advance) out.add(new Window(s, s + size));
        Collections.reverse(out);
        return out;
    }

    /** Session windows for one key. Events may arrive in any order. */
    static final class Sessions {
        private final long gap;
        private final TreeMap<Long, Window> byStart = new TreeMap<>();   // disjoint, sorted
        Sessions(long gap) { this.gap = gap; }

        /** Adds an event and returns the session it ends up in (after merging). */
        Window add(long ts) {
            Window w = new Window(ts, ts + gap);
            // candidates: windows starting at or before w.end; walk back while they still touch w
            Iterator<Window> it = byStart.headMap(w.end(), true).descendingMap().values().iterator();
            while (it.hasNext()) {
                Window old = it.next();
                if (!old.touches(w)) break;                 // sorted and disjoint: nothing earlier touches
                w = w.span(old);                            // merge: the union of the two
                it.remove();
            }
            byStart.put(w.start(), w);
            return w;
        }
        Collection<Window> windows() { return byStart.values(); }
    }

    // ---------- brute force references ----------
    static List<Window> hoppingBrute(long ts, long size, long advance) {
        List<Window> out = new ArrayList<>();
        for (long s = Math.floorDiv(ts - size, advance) * advance - advance; s <= ts; s += advance)
            if (s <= ts && ts < s + size) out.add(new Window(s, s + size));
        return out;
    }
    static List<Window> sessionsBrute(List<Long> ts, long gap) {
        List<Long> t = new ArrayList<>(ts);
        Collections.sort(t);
        List<Window> out = new ArrayList<>();
        long first = t.get(0), prev = t.get(0);
        for (long x : t.subList(1, t.size())) {
            if (x - prev > gap) { out.add(new Window(first, prev + gap)); first = x; }
            prev = x;
        }
        out.add(new Window(first, prev + gap));
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        assert tumbling(17, 10).equals(new Window(10, 20));
        assert tumbling(-3, 10).equals(new Window(-10, 0));
        assert hopping(17, 10, 5).equals(List.of(new Window(10, 20), new Window(15, 25)));
        assert hopping(20, 30, 10).size() == 3 : "size 30, advance 10: three windows per event";

        Random rnd = new Random(47);
        for (int trial = 0; trial < 2000; trial++) {
            long size = 1 + rnd.nextInt(20), advance = 1 + rnd.nextInt((int) size), ts = rnd.nextInt(200) - 50;
            List<Window> got = hopping(ts, size, advance);
            assert got.equals(hoppingBrute(ts, size, advance)) : "hopping " + ts + " " + size + "/" + advance;
            assert got.size() == (size + advance - 1) / advance || got.size() == size / advance : "count";
            if (advance == size) assert got.equals(List.of(tumbling(ts, size))) : "advance == size is tumbling";
        }
        for (int trial = 0; trial < 2000; trial++) {
            long gap = 1 + rnd.nextInt(8);
            List<Long> ts = new ArrayList<>();
            for (int i = 1 + rnd.nextInt(25); i > 0; i--) ts.add((long) rnd.nextInt(80));
            Sessions s = new Sessions(gap);
            for (long t : ts) {                                    // arrival order is random
                Window w = s.add(t);
                assert w.start() <= t && t < w.end() : "event outside its session";
            }
            assert new ArrayList<>(s.windows()).equals(sessionsBrute(ts, gap)) : "sessions differ, trial " + trial;
        }
        Sessions demo = new Sessions(5);
        demo.add(1); demo.add(3); demo.add(20); demo.add(12);
        assert demo.windows().size() == 3;
        assert demo.add(7).equals(new Window(1, 17)) : "7 bridges [1,8) and [12,17)";
        System.out.println("WindowAssigners: OK (tumbling, hopping, session merging match brute force)");
    }
}
