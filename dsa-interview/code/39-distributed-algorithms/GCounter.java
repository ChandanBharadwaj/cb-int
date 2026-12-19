import java.util.HashMap;
import java.util.Map;

/**
 * A grow-only counter CRDT. Each replica increments only its own slot; merge keeps the
 * larger value of every slot; the counter's value is the sum of all slots.
 * PNCounter (nested) supports decrements with a second G-counter.
 */
public class GCounter {
    private final Map<String, Long> slots = new HashMap<>();
    private final String me;

    public GCounter(String replicaId) { this.me = replicaId; }

    public void increment(long by) {
        if (by < 0) throw new IllegalArgumentException("a G-counter only grows; use PNCounter");
        slots.merge(me, by, Long::sum);
    }

    public long value() {
        long sum = 0;
        for (long v : slots.values()) sum += v;
        return sum;
    }

    /** Commutative, associative and idempotent: replicas may merge in any order, any number of times. */
    public void merge(GCounter other) {
        other.slots.forEach((id, v) -> slots.merge(id, v, Math::max));
    }

    public Map<String, Long> state() { return Map.copyOf(slots); }

    /** Increments and decrements: two G-counters, value = P - N. */
    public static final class PNCounter {
        private final GCounter p, n;
        public PNCounter(String replicaId) { p = new GCounter(replicaId); n = new GCounter(replicaId); }
        public void increment() { p.increment(1); }
        public void decrement() { n.increment(1); }
        public long value() { return p.value() - n.value(); }
        public void merge(PNCounter other) { p.merge(other.p); n.merge(other.n); }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        GCounter a = new GCounter("A"), b = new GCounter("B"), c = new GCounter("C");
        a.increment(3); b.increment(2); c.increment(1);          // concurrent, on three replicas
        a.merge(b); b.merge(a);
        assert a.value() == 5 && b.value() == 5 : a.value() + " " + b.value();
        a.merge(b); a.merge(b);
        assert a.value() == 5 : "merging twice changes nothing (idempotent)";

        // Merge order does not matter.
        GCounter x = new GCounter("X"), y = new GCounter("Y");
        x.merge(c); x.merge(a);
        y.merge(a); y.merge(c);
        assert x.value() == 6 && y.value() == 6 && x.state().equals(y.state());

        // A plain number synced by "keep the larger" loses concurrent increments.
        long plainA = 3, plainB = 2;
        assert Math.max(plainA, plainB) == 3 && a.value() == 5;

        PNCounter pa = new PNCounter("A"), pb = new PNCounter("B");
        for (int i = 0; i < 5; i++) pa.increment();
        pb.decrement(); pb.decrement();
        pa.merge(pb); pb.merge(pa);
        assert pa.value() == 3 && pb.value() == 3;
        pb.decrement(); pa.merge(pb);
        assert pa.value() == 2;

        try { a.increment(-1); assert false : "negative increments must be refused"; }
        catch (IllegalArgumentException expected) { }
        System.out.println("GCounter: all checks passed");
    }
}
