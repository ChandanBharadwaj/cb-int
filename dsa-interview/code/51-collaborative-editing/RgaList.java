import java.util.*;

/** RGA list CRDT: every character has an id (counter, site); concurrent ops in any delivery order converge. */
public class RgaList {
    record Id(int counter, int site) implements Comparable<Id> {
        public int compareTo(Id o) { return counter != o.counter ? Integer.compare(counter, o.counter) : Integer.compare(site, o.site); }
    }
    /** ref == null means "at the start"; an insert op carries ch, a delete op only target. */
    record Op(boolean insert, Id id, Id ref, char ch, Id target) {}
    static final class Node { final Id id; final char ch; boolean deleted; Node(Id id, char ch) { this.id = id; this.ch = ch; } }

    final int site;
    int clock = 0;
    final List<Node> nodes = new ArrayList<>();      // list order, tombstones included
    final Map<Id, Node> byId = new HashMap<>();

    RgaList(int site) { this.site = site; }

    int indexOf(Id id) { for (int i = 0; i < nodes.size(); i++) if (nodes.get(i).id.equals(id)) return i; return -1; }

    boolean ready(Op op) { Id need = op.insert() ? op.ref() : op.target(); return need == null || byId.containsKey(need); }

    void integrate(Op op) {
        if (!op.insert()) { byId.get(op.target()).deleted = true; return; }
        if (byId.containsKey(op.id())) return;                    // duplicate delivery: ignore
        int i = op.ref() == null ? 0 : indexOf(op.ref()) + 1;
        while (i < nodes.size() && nodes.get(i).id.compareTo(op.id()) > 0) i++;  // skip bigger ids
        Node n = new Node(op.id(), op.ch());
        nodes.add(i, n);
        byId.put(n.id, n);
        clock = Math.max(clock, op.id().counter());
    }

    List<Node> visible() { return nodes.stream().filter(n -> !n.deleted).toList(); }

    Op insertAt(int pos, char ch) {
        List<Node> v = visible();
        Op op = new Op(true, new Id(clock + 1, site), pos == 0 ? null : v.get(pos - 1).id, ch, null);
        integrate(op);
        return op;
    }

    Op deleteAt(int pos) {
        Op op = new Op(false, null, null, ' ', visible().get(pos).id);
        integrate(op);
        return op;
    }

    String text() { StringBuilder sb = new StringBuilder(); for (Node n : visible()) sb.append(n.ch); return sb.toString(); }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // two people type at the same spot: words do not interleave, and both replicas agree
        RgaList a = new RgaList(1), b = new RgaList(2);
        List<Op> fromA = new ArrayList<>(), fromB = new ArrayList<>();
        for (char ch : "cat".toCharArray()) { Op o = a.insertAt(a.visible().size(), ch); b.integrate(o); }
        fromA.add(a.insertAt(1, 'r'));                      // c r a t
        fromB.add(b.insertAt(1, 'o'));                      // c o a t
        fromB.add(b.insertAt(2, 'o'));                      // c o o a t
        fromB.forEach(a::integrate);
        fromA.forEach(b::integrate);
        assert a.text().equals(b.text()) && a.text().equals("coorat") : a.text();

        // random: 3 replicas, random inserts and deletes, random delivery order with a causal buffer
        Random r = new Random(51);
        for (int round = 0; round < 3_000; round++) {
            RgaList[] reps = { new RgaList(1), new RgaList(2), new RgaList(3) };
            List<Op> all = new ArrayList<>();
            for (int step = 0; step < 12; step++) {
                RgaList x = reps[r.nextInt(3)];
                int len = x.visible().size();
                Op o = (len == 0 || r.nextInt(3) > 0) ? x.insertAt(r.nextInt(len + 1), (char) ('a' + r.nextInt(26))) : x.deleteAt(r.nextInt(len));
                all.add(o);
                if (r.nextInt(4) == 0) {                     // sometimes one replica catches up mid-way
                    RgaList y = reps[r.nextInt(3)];
                    deliver(y, new ArrayList<>(all), r);
                }
            }
            for (RgaList x : reps) deliver(x, new ArrayList<>(all), r);
            assert reps[0].text().equals(reps[1].text()) && reps[1].text().equals(reps[2].text()) : "diverged";
            assert reps[0].nodes.size() == reps[2].nodes.size();
        }
        System.out.println("RgaList: 3,000 random rounds converged; same-spot example reads " + a.text());
    }

    /** Deliver ops in a random order; an op whose reference has not arrived yet waits in a buffer. */
    static void deliver(RgaList x, List<Op> ops, Random r) {
        Collections.shuffle(ops, r);
        Deque<Op> waiting = new ArrayDeque<>(ops);
        int stuck = 0;
        while (!waiting.isEmpty()) {
            Op o = waiting.poll();
            if (x.ready(o)) { x.integrate(o); stuck = 0; }
            else { waiting.add(o); if (++stuck > waiting.size()) throw new IllegalStateException("missing dependency"); }
        }
    }
}
