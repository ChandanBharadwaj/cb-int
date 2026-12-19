import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.Random;
import java.util.TreeMap;

/**
 * A log-structured merge tree in miniature.
 * Writes go to a sorted in-memory table. When it is full it is frozen into an immutable sorted run
 * (a stand-in for an SSTable file). Reads look at the newest data first. Compaction merges runs.
 */
public class MiniLsm {
    /** A delete is a write of this marker. Compared by identity, so no real value can collide with it. */
    static final String TOMBSTONE = new String("<tombstone>");

    record Entry(String key, String value) {}
    static final Comparator<Entry> BY_KEY = Comparator.comparing(Entry::key);

    private TreeMap<String, String> memtable = new TreeMap<>();
    private final List<List<Entry>> runs = new ArrayList<>();   // index 0 = newest; each run sorted by key
    private final int memtableLimit;
    long userWrites = 0, entriesWrittenToDisk = 0, runsChecked = 0;

    public MiniLsm(int memtableLimit) { this.memtableLimit = memtableLimit; }

    public void put(String key, String value) {
        userWrites++;
        memtable.put(key, value);                       // a real engine appends to the write-ahead log first
        if (memtable.size() >= memtableLimit) flush();
    }
    public void delete(String key) { put(key, TOMBSTONE); }     // never touches the old files

    /** Newest first: the memtable, then each run from newest to oldest. The first hit wins. */
    public String get(String key) {
        String v = memtable.get(key);
        if (v != null) return v == TOMBSTONE ? null : v;
        for (List<Entry> run : runs) {
            runsChecked++;
            int i = Collections.binarySearch(run, new Entry(key, null), BY_KEY);
            if (i >= 0) { v = run.get(i).value(); return v == TOMBSTONE ? null : v; }
        }
        return null;
    }

    /** Freeze the memtable into a sorted run. One sequential write, no random I/O. */
    public void flush() {
        if (memtable.isEmpty()) return;
        List<Entry> run = new ArrayList<>(memtable.size());
        for (Map.Entry<String, String> e : memtable.entrySet()) run.add(new Entry(e.getKey(), e.getValue()));
        runs.add(0, run);
        entriesWrittenToDisk += run.size();
        memtable = new TreeMap<>();
    }

    /** Full compaction: k-way merge of every run. For equal keys the newest run wins. */
    public void compact() {
        record Cursor(int run, int pos) {}
        PriorityQueue<Cursor> heap = new PriorityQueue<>(Comparator
                .comparing((Cursor c) -> runs.get(c.run()).get(c.pos()).key())
                .thenComparingInt(Cursor::run));                 // lower run index = newer = first
        for (int r = 0; r < runs.size(); r++) heap.add(new Cursor(r, 0));

        List<Entry> merged = new ArrayList<>();
        String lastKey = null;
        while (!heap.isEmpty()) {
            Cursor c = heap.poll();
            Entry e = runs.get(c.run()).get(c.pos());
            if (c.pos() + 1 < runs.get(c.run()).size()) heap.add(new Cursor(c.run(), c.pos() + 1));
            if (e.key().equals(lastKey)) continue;               // an older version of a key already handled
            lastKey = e.key();
            if (e.value() != TOMBSTONE) merged.add(e);           // safe to drop: nothing older remains
        }
        runs.clear();
        if (!merged.isEmpty()) runs.add(merged);
        entriesWrittenToDisk += merged.size();
    }

    public int runCount() { return runs.size(); }
    public long storedEntries() { long n = 0; for (List<Entry> r : runs) n += r.size(); return n; }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. Newest version wins, and a tombstone hides older versions in older runs.
        MiniLsm db = new MiniLsm(2);
        db.put("a", "1"); db.put("b", "1");          // flush -> run #1 {a=1, b=1}
        db.put("a", "2"); db.put("c", "1");          // flush -> run #2 {a=2, c=1}
        db.delete("b");                              // tombstone, still in the memtable
        assert db.runCount() == 2;
        assert db.get("a").equals("2") : "newer run shadows the older one";
        assert db.get("b") == null : "tombstone in the memtable hides b=1 on disk";
        assert db.get("c").equals("1") && db.get("zzz") == null;
        db.flush();
        assert db.runCount() == 3 && db.storedEntries() == 5 : "old versions and the tombstone still take space";
        db.compact();
        assert db.runCount() == 1 && db.storedEntries() == 2 : "compaction keeps only a=2 and c=1";
        assert db.get("a").equals("2") && db.get("b") == null && db.get("c").equals("1");

        // 2. Random workload against TreeMap, with flushes and compactions mixed in.
        MiniLsm lsm = new MiniLsm(64);
        TreeMap<String, String> truth = new TreeMap<>();
        Random rnd = new Random(30);
        for (int i = 0; i < 50_000; i++) {
            String k = "k" + rnd.nextInt(2_000);
            if (rnd.nextInt(10) < 2) { lsm.delete(k); truth.remove(k); }
            else { lsm.put(k, "v" + i); truth.put(k, "v" + i); }
            if (i % 9_973 == 0) lsm.compact();
        }
        for (int i = 0; i < 2_000; i++) assert java.util.Objects.equals(lsm.get("k" + i), truth.get("k" + i)) : "k" + i;

        // 3. Many runs make reads slow; compaction fixes reads and space, and costs extra writes.
        int before = lsm.runCount();
        lsm.runsChecked = 0;
        lsm.get("missing-key");
        assert lsm.runsChecked == before : "a missing key is searched for in every run";
        lsm.flush(); lsm.compact();
        assert lsm.runCount() == 1 && lsm.storedEntries() == truth.size() : "one run, live keys only";
        double writeAmp = (double) lsm.entriesWrittenToDisk / lsm.userWrites;
        assert writeAmp > 1.0 : "every entry was written at least once by a flush, then again by compaction";

        System.out.printf("MiniLsm: OK (%d runs before the last compaction, write amplification %.2f)%n", before, writeAmp);
    }
}
