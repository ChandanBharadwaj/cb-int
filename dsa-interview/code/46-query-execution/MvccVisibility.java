import java.util.*;

/**
 * PostgreSQL-style MVCC visibility, reduced to its core.
 * Each row version (tuple) carries xmin (the transaction that created it) and xmax
 * (the transaction that deleted or replaced it, 0 if none). An UPDATE never overwrites:
 * it sets xmax on the old version and inserts a new version.
 * A snapshot records which transactions count as finished for this reader:
 * ids below xmin are finished, ids at or above xmax had not started, ids in xip were running.
 */
public class MvccVisibility {
    enum Status { RUNNING, COMMITTED, ABORTED }
    record Tuple(String value, int xmin, int xmax) { }
    record Snapshot(int xmin, int xmax, Set<Integer> xip) { }

    final Map<Integer, Status> clog = new HashMap<>();   // commit log: what happened to each xid
    int nextXid = 100;

    int begin() { clog.put(nextXid, Status.RUNNING); return nextXid++; }

    Snapshot snapshot() {
        Set<Integer> running = new TreeSet<>();
        for (var e : clog.entrySet()) if (e.getValue() == Status.RUNNING) running.add(e.getKey());
        int xmin = running.isEmpty() ? nextXid : Collections.min(running);
        return new Snapshot(xmin, nextXid, running);
    }

    /** Did transaction xid commit, as far as this snapshot is concerned? */
    boolean committedFor(int xid, Snapshot s) {
        if (xid >= s.xmax() || s.xip().contains(xid)) return false;   // not started, or still running when s was taken
        return clog.get(xid) == Status.COMMITTED;
    }

    boolean visible(Tuple t, Snapshot s, int me) {
        boolean born = t.xmin() == me || committedFor(t.xmin(), s);
        if (!born) return false;
        if (t.xmax() == 0) return true;
        boolean dead = t.xmax() == me || committedFor(t.xmax(), s);
        return !dead;
    }

    /** VACUUM: a version is removable once no snapshot that is still running can see it. */
    List<Tuple> vacuum(List<Tuple> heap, int horizon) {   // horizon = oldest xmin among running snapshots
        List<Tuple> keep = new ArrayList<>();
        for (Tuple t : heap) {
            boolean abortedInsert = clog.get(t.xmin()) == Status.ABORTED;
            boolean deadForAll = t.xmax() != 0 && clog.get(t.xmax()) == Status.COMMITTED && t.xmax() < horizon;
            if (!abortedInsert && !deadForAll) keep.add(t);
        }
        return keep;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        MvccVisibility db = new MvccVisibility();
        List<Tuple> heap = new ArrayList<>();
        int t0 = db.begin();                                 // INSERT balance = 100, commit
        heap.add(new Tuple("100", t0, 0));
        db.clog.put(t0, Status.COMMITTED);

        int reader = db.begin();                             // a long report starts here
        Snapshot rs = db.snapshot();

        int writer = db.begin();                             // UPDATE balance = 70
        Tuple old = heap.get(0);
        heap.set(0, new Tuple(old.value(), old.xmin(), writer));
        heap.add(new Tuple("70", writer, 0));
        Snapshot ws = db.snapshot();
        assert visibleValues(db, heap, ws, writer).equals(List.of("70")) : "a writer sees its own change";
        assert visibleValues(db, heap, rs, reader).equals(List.of("100")) : "others do not see uncommitted work";

        db.clog.put(writer, Status.COMMITTED);
        assert visibleValues(db, heap, rs, reader).equals(List.of("100")) : "old snapshot still sees the old version";
        int late = db.begin();
        assert visibleValues(db, heap, db.snapshot(), late).equals(List.of("70")) : "a new snapshot sees the commit";

        // VACUUM while the reader runs: the old version must stay
        int horizon = db.snapshot().xmin();
        assert db.vacuum(heap, horizon).size() == 2 : "the reader can still see 100";
        db.clog.put(reader, Status.COMMITTED);
        db.clog.put(late, Status.COMMITTED);
        horizon = db.snapshot().xmin();
        heap = db.vacuum(heap, horizon);
        assert heap.size() == 1 && heap.get(0).value().equals("70") : "dead version removed";

        // an aborted update leaves a version nobody sees, and VACUUM removes it
        int oops = db.begin();
        Tuple cur = heap.get(0);
        heap.set(0, new Tuple(cur.value(), cur.xmin(), oops));
        heap.add(new Tuple("0", oops, 0));
        db.clog.put(oops, Status.ABORTED);
        int after = db.begin();
        assert visibleValues(db, heap, db.snapshot(), after).equals(List.of("70")) : "an aborted xmax is ignored";
        db.clog.put(after, Status.COMMITTED);
        heap = db.vacuum(heap, db.snapshot().xmin());
        assert heap.size() == 1 : "the aborted version is removed";
        System.out.println("MvccVisibility: OK (snapshots, own writes, commits, aborts and VACUUM)");
    }

    static List<String> visibleValues(MvccVisibility db, List<Tuple> heap, Snapshot s, int me) {
        List<String> out = new ArrayList<>();
        for (Tuple t : heap) if (db.visible(t, s, me)) out.add(t.value());
        return out;
    }
}
