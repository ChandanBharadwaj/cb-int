import java.util.*;

/**
 * An idempotent consumer: drop an event whose id was already accepted less than `ttl` ago.
 * State is bounded: ids are forgotten ttl after they were first accepted, oldest first,
 * so memory holds only the ids of the last ttl of traffic. A duplicate that arrives
 * later than ttl after the original is NOT caught: pick ttl longer than any redelivery delay.
 */
public class DedupWithTtl {
    private final long ttl;
    private final LinkedHashMap<String, Long> seen = new LinkedHashMap<>();   // id -> accepted at, in accept order

    DedupWithTtl(long ttl) { this.ttl = ttl; }

    /** now = processing time, non-decreasing. Returns true if the event should be applied. */
    boolean accept(String id, long now) {
        Iterator<Map.Entry<String, Long>> it = seen.entrySet().iterator();
        while (it.hasNext()) {                                   // expire from the old end only
            Map.Entry<String, Long> e = it.next();
            if (now - e.getValue() < ttl) break;                 // everything after is younger
            it.remove();
        }
        if (seen.containsKey(id)) return false;                  // duplicate within ttl
        seen.put(id, now);
        return true;
    }
    int size() { return seen.size(); }

    /** Brute force: accepted iff no accepted event with this id lies within the last ttl. */
    static List<Boolean> brute(List<String> ids, List<Long> times, long ttl) {
        List<Boolean> out = new ArrayList<>();
        for (int i = 0; i < ids.size(); i++) {
            boolean dup = false;
            for (int j = 0; j < i; j++)
                if (out.get(j) && ids.get(j).equals(ids.get(i)) && times.get(i) - times.get(j) < ttl) dup = true;
            out.add(!dup);
        }
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Random rnd = new Random(5);
        for (int trial = 0; trial < 500; trial++) {
            long ttl = 1 + rnd.nextInt(20), now = 0;
            List<String> ids = new ArrayList<>();
            List<Long> times = new ArrayList<>();
            for (int i = 20 + rnd.nextInt(80); i > 0; i--) {
                now += rnd.nextInt(4);
                ids.add("e" + rnd.nextInt(15));                  // few ids: many redeliveries
                times.add(now);
            }
            DedupWithTtl d = new DedupWithTtl(ttl);
            List<Boolean> got = new ArrayList<>();
            int maxSize = 0;
            for (int i = 0; i < ids.size(); i++) { got.add(d.accept(ids.get(i), times.get(i))); maxSize = Math.max(maxSize, d.size()); }
            assert got.equals(brute(ids, times, ttl)) : "dedup differs from brute force, trial " + trial;
            assert maxSize <= 15 : "never more entries than distinct ids";
        }
        DedupWithTtl d = new DedupWithTtl(60);
        assert d.accept("pay-1", 0) && !d.accept("pay-1", 30) : "redelivery after 30 s is dropped";
        assert d.accept("pay-1", 61) : "after the ttl the id is forgotten: a very late duplicate gets through";
        System.out.println("DedupWithTtl: OK (matches brute force on 500 streams; memory bounded by the ttl)");
    }
}
