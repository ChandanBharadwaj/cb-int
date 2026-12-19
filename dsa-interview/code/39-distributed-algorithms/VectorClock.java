import java.util.Arrays;

/**
 * Vector clocks (and, nested, a Lamport clock) for a fixed group of n processes.
 * A stamp is an int[n]: slot i counts the events of process i that this process has heard of.
 */
public class VectorClock {
    public enum Order { BEFORE, AFTER, EQUAL, CONCURRENT }

    private final int[] v;
    private final int me;

    public VectorClock(int n, int me) { this.v = new int[n]; this.me = me; }

    /** A local event or a send: add 1 to our own slot. Returns a copy to stamp on the message. */
    public int[] tick() {
        v[me]++;
        return v.clone();
    }

    /** Receiving a message stamped `other`: keep the larger value in every slot, then tick. */
    public int[] receive(int[] other) {
        for (int i = 0; i < v.length; i++) v[i] = Math.max(v[i], other[i]);
        v[me]++;
        return v.clone();
    }

    /** BEFORE means a happened before b: a <= b in every slot and smaller in at least one. */
    public static Order compare(int[] a, int[] b) {
        boolean less = false, greater = false;
        for (int i = 0; i < a.length; i++) {
            if (a[i] < b[i]) less = true;
            if (a[i] > b[i]) greater = true;
        }
        if (less && greater) return Order.CONCURRENT;
        if (less) return Order.BEFORE;
        if (greater) return Order.AFTER;
        return Order.EQUAL;
    }

    /** A Lamport clock: one counter per process. */
    public static final class Lamport {
        private long t;
        public long tick() { return ++t; }                                  // local event or send
        public long receive(long stamp) { t = Math.max(t, stamp) + 1; return t; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The example from the page: three processes P1, P2, P3.
        VectorClock p1 = new VectorClock(3, 0), p2 = new VectorClock(3, 1), p3 = new VectorClock(3, 2);
        Lamport l1 = new Lamport(), l2 = new Lamport(), l3 = new Lamport();
        int[] a1 = p1.tick();            long la1 = l1.tick();
        int[] a2 = p1.tick();            long la2 = l1.tick();               // A2 sends to P2
        int[] b1 = p2.receive(a2);       long lb1 = l2.receive(la2);
        int[] c1 = p3.tick();            long lc1 = l3.tick();
        int[] b2 = p2.tick();            long lb2 = l2.tick();
        int[] b3 = p2.tick();            long lb3 = l2.tick();               // B3 sends to P3
        int[] c2 = p3.receive(b3);       long lc2 = l3.receive(lb3);
        int[] c3 = p3.tick();            long lc3 = l3.tick();               // C3 sends to P1
        int[] a3 = p1.receive(c3);       long la3 = l1.receive(lc3);
        int[] b4 = p2.tick();

        assert Arrays.equals(b1, new int[] {2, 1, 0}) : Arrays.toString(b1);
        assert Arrays.equals(c2, new int[] {2, 3, 2}) : Arrays.toString(c2);
        assert Arrays.equals(a3, new int[] {3, 3, 3}) : Arrays.toString(a3);
        assert lb1 == 3 && lc2 == 6 && la3 == 8 : "Lamport values " + lb1 + " " + lc2 + " " + la3;

        assert compare(a1, b1) == Order.BEFORE : "A1 reached P2 through A2's message";
        assert compare(c2, b3) == Order.AFTER;
        assert compare(c1, a2) == Order.CONCURRENT : "no chain of messages links C1 and A2";
        assert compare(a3, b4) == Order.CONCURRENT;
        assert compare(b2, b2.clone()) == Order.EQUAL;

        // Lamport order does not prove causality: C1 has a smaller number than B2, yet they are concurrent.
        assert lc1 < lb2 && compare(c1, b2) == Order.CONCURRENT;
        // But causality always implies Lamport order.
        assert la1 < lb1 && lb3 < lc2 && lc3 < la3;
        System.out.println("VectorClock: all checks passed");
    }
}
