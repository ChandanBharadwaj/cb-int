import java.util.*;

/**
 * Event-time tumbling-window counts driven by a bounded-out-of-orderness watermark.
 * - Each partition tracks the largest event time it has seen; its watermark is max - delay.
 * - The operator's watermark is the minimum over partitions that are not idle, and never goes back.
 * - A window [s, e) fires when the watermark reaches e. An event for a fired window is still
 *   counted (a "late firing" updates the result) until the watermark reaches e + allowedLateness;
 *   after that its window state is gone and the event goes to a side output.
 * Times are whole seconds. Flink's own generator emits max - delay - 1 (milliseconds), because its
 * watermark t means "no more events with timestamp <= t"; here w means "none with timestamp < w".
 */
public class WatermarkWindows {
    static final class Watermarks {
        final long delay, idleTimeout;
        final long[] maxTs, lastEventAt;            // per partition; lastEventAt is processing time
        long current = Long.MIN_VALUE;
        Watermarks(int partitions, long delay, long idleTimeout) {
            this.delay = delay; this.idleTimeout = idleTimeout;
            maxTs = new long[partitions]; lastEventAt = new long[partitions];
            Arrays.fill(maxTs, Long.MIN_VALUE / 2);
        }
        void onEvent(int p, long ts, long now) { maxTs[p] = Math.max(maxTs[p], ts); lastEventAt[p] = now; }
        /** Recomputed on a timer (Flink: every 200 ms by default). */
        long advance(long now) {
            long min = Long.MAX_VALUE;
            for (int p = 0; p < maxTs.length; p++) {
                boolean idle = now - lastEventAt[p] >= idleTimeout;
                if (!idle) min = Math.min(min, maxTs[p] - delay);
            }
            if (min != Long.MAX_VALUE) current = Math.max(current, min);   // all idle: hold
            return current;
        }
    }

    static final class TumblingCount {
        final long size, lateness;
        final TreeMap<Long, Integer> open = new TreeMap<>();        // window start -> count
        final Set<Long> fired = new HashSet<>();
        final Map<Long, Integer> emitted = new TreeMap<>();         // last result per window
        final List<Long> sideOutput = new ArrayList<>();
        int lateFirings;
        TumblingCount(long size, long lateness) { this.size = size; this.lateness = lateness; }

        void onEvent(long ts, long watermark) {
            long start = Math.floorDiv(ts, size) * size, end = start + size;
            if (end + lateness <= watermark) { sideOutput.add(ts); return; }   // state already purged
            open.merge(start, 1, Integer::sum);
            if (fired.contains(start)) { emitted.put(start, open.get(start)); lateFirings++; }  // updated result
        }
        void onWatermark(long watermark) {
            for (Map.Entry<Long, Integer> e : open.entrySet()) {
                long end = e.getKey() + size;
                if (end <= watermark && fired.add(e.getKey())) emitted.put(e.getKey(), e.getValue());
            }
            open.headMap(watermark - lateness - size, true).clear();       // end + lateness <= watermark
        }
    }

    /** events: {partition, eventTime, arrivalTime}, already sorted by arrival time. */
    static TumblingCount run(List<long[]> events, int parts, long delay, long size, long lateness, long idle) {
        Watermarks wm = new Watermarks(parts, delay, idle);
        TumblingCount win = new TumblingCount(size, lateness);
        long lastWm = Long.MIN_VALUE;
        for (long[] e : events) {
            wm.onEvent((int) e[0], e[1], e[2]);
            win.onEvent(e[1], lastWm);
            long w = wm.advance(e[2]);
            assert w >= lastWm : "watermark went backwards";
            lastWm = w;
            win.onWatermark(w);
        }
        win.onWatermark(Long.MAX_VALUE / 4);                         // end of input flushes everything
        return win;
    }

    static List<long[]> randomEvents(Random rnd, int n, int parts, int maxDisorder) {
        List<long[]> ev = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            long arrival = i * 2L;
            long ts = Math.max(0, arrival - rnd.nextInt(maxDisorder + 1));   // event time <= arrival
            ev.add(new long[]{rnd.nextInt(parts), ts, arrival});
        }
        return ev;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Random rnd = new Random(7);
        for (int trial = 0; trial < 500; trial++) {
            int parts = 1 + rnd.nextInt(3), disorder = rnd.nextInt(15), n = 5 + rnd.nextInt(60);
            List<long[]> ev = randomEvents(rnd, n, parts, disorder);
            Map<Long, Integer> batch = new TreeMap<>();
            for (long[] e : ev) batch.merge(Math.floorDiv(e[1], 10) * 10, 1, Integer::sum);

            // 1. delay large enough for the worst disorder (plus the partition skew): exact, nothing late
            TumblingCount safe = run(ev, parts, disorder + 2L * parts + 20, 10, 0, Long.MAX_VALUE / 4);
            assert safe.sideOutput.isEmpty() && safe.lateFirings == 0 : "late event with a safe delay";
            assert safe.emitted.equals(batch) : "watermark result differs from batch result";

            // 2. any delay and lateness: every event is counted once or sent to the side output
            long delay = rnd.nextInt(6), lateness = rnd.nextInt(3) * 5;
            TumblingCount t = run(ev, parts, delay, 10, lateness, Long.MAX_VALUE / 4);
            int counted = t.emitted.values().stream().mapToInt(Integer::intValue).sum();
            assert counted + t.sideOutput.size() == n : "an event was lost or counted twice";
            for (long ts : t.sideOutput) assert batch.containsKey(Math.floorDiv(ts, 10) * 10);
        }
        // 3. an idle partition holds the watermark back, unless an idle timeout excludes it
        List<long[]> ev = new ArrayList<>();
        ev.add(new long[]{1, 0, 0});                                  // partition 1 sends once, then stops
        for (int i = 1; i <= 30; i++) ev.add(new long[]{0, i * 2L, i * 2L});
        Watermarks stuck = new Watermarks(2, 2, Long.MAX_VALUE / 4), freed = new Watermarks(2, 2, 10);
        for (long[] e : ev) { stuck.onEvent((int) e[0], e[1], e[2]); freed.onEvent((int) e[0], e[1], e[2]); }
        assert stuck.advance(60) == -2 : "stuck at partition 1's max (0) minus the delay";
        assert freed.advance(60) == 58 : "partition 1 idle: watermark follows partition 0";
        System.out.println("WatermarkWindows: OK (exact with a safe delay; every event counted once or side-output; idleness)");
    }
}
