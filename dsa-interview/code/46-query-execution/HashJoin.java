import java.util.*;

/**
 * Hash join with batches, the way PostgreSQL's serial hash join works.
 * Build: put the inner (smaller) side in a hash table keyed on the join key.
 * Probe: for each outer row, look up its key.
 * If the inner side does not fit in `memRows`, split both sides into nbatch batches by
 * hash bits (nbatch is a power of two). Batch 0 stays in memory; the others go to
 * "temp files" (lists here) and are joined one pair at a time. If a batch still does not
 * fit when it is loaded, nbatch doubles and rows that now belong to a later batch move out.
 */
public class HashJoin {
    static int spilledRows;       // rows written to temp files, inner and outer
    static int maxTableRows;      // largest hash table held at once
    static int finalBatches;

    static int hash(int key) { int h = key * 0x9E3779B1; return h ^ (h >>> 16); }
    static int batchOf(int key, int nbatch) { return (hash(key) >>> 8) & (nbatch - 1); }

    static List<int[]> join(List<int[]> outer, List<int[]> inner, int memRows) {
        spilledRows = 0; maxTableRows = 0;
        int nbatch = 1;
        while ((long) inner.size() > (long) memRows * nbatch) nbatch *= 2;   // planner's estimate
        List<List<int[]>> innerFiles = new ArrayList<>(), outerFiles = new ArrayList<>();
        for (int b = 0; b < 1024; b++) { innerFiles.add(new ArrayList<>()); outerFiles.add(new ArrayList<>()); }

        // partition the inner side: batch 0 goes to memory, the rest to files
        Map<Integer, List<int[]>> table = new HashMap<>();
        int inTable = 0;
        for (int[] s : inner) {
            int b = batchOf(s[0], nbatch);
            if (b == 0) { table.computeIfAbsent(s[0], x -> new ArrayList<>()).add(s); inTable++; }
            else { innerFiles.get(b).add(s); spilledRows++; }
        }
        List<int[]> out = new ArrayList<>();
        for (int cur = 0; cur < nbatch; cur++) {
            if (cur > 0) {                                   // load batch `cur` from its file
                table.clear(); inTable = 0;
                List<int[]> file = innerFiles.get(cur); innerFiles.set(cur, new ArrayList<>());
                for (int[] s : file) {
                    int b = batchOf(s[0], nbatch);
                    if (b != cur) { innerFiles.get(b).add(s); spilledRows++; continue; }
                    table.computeIfAbsent(s[0], x -> new ArrayList<>()).add(s); inTable++;
                }
            }
            // too big? double nbatch and push out the rows that now belong to a later batch
            while (inTable > memRows && nbatch < 1024) {
                int before = inTable; nbatch *= 2;
                Iterator<Map.Entry<Integer, List<int[]>>> it = table.entrySet().iterator();
                while (it.hasNext()) {
                    Map.Entry<Integer, List<int[]>> e = it.next();
                    int b = batchOf(e.getKey(), nbatch);
                    if (b != cur) { innerFiles.get(b).addAll(e.getValue()); spilledRows += e.getValue().size(); inTable -= e.getValue().size(); it.remove(); }
                }
                if (inTable == before) break;               // one key fills the batch: splitting cannot help
            }
            maxTableRows = Math.max(maxTableRows, inTable);
            // probe with the outer rows of this batch (batch 0 reads the outer input itself)
            List<int[]> probe = cur == 0 ? outer : outerFiles.get(cur);
            if (cur > 0) outerFiles.set(cur, new ArrayList<>());
            for (int[] r : probe) {
                int b = batchOf(r[0], nbatch);
                if (b != cur) { outerFiles.get(b).add(r); spilledRows++; continue; }   // belongs to a later batch
                List<int[]> hits = table.get(r[0]);
                if (hits != null) for (int[] s : hits) out.add(new int[]{r[0], r[1], s[1]});
            }
        }
        finalBatches = nbatch;
        return out;
    }

    static List<String> canon(List<int[]> rows) {
        List<String> s = new ArrayList<>();
        for (int[] r : rows) s.add(Arrays.toString(r));
        Collections.sort(s);
        return s;
    }

    static List<String> brute(List<int[]> r, List<int[]> s) {
        List<int[]> out = new ArrayList<>();
        for (int[] a : r) for (int[] b : s) if (a[0] == b[0]) out.add(new int[]{a[0], a[1], b[1]});
        return canon(out);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Random rnd = new Random(3);
        for (int trial = 0; trial < 300; trial++) {
            int keys = 1 + rnd.nextInt(400), mem = 1 + rnd.nextInt(60);
            List<int[]> r = new ArrayList<>(), s = new ArrayList<>();
            for (int i = rnd.nextInt(300); i > 0; i--) r.add(new int[]{rnd.nextInt(keys), i});
            for (int i = rnd.nextInt(300); i > 0; i--) s.add(new int[]{rnd.nextInt(keys), 1000 + i});
            assert canon(join(r, s, mem)).equals(brute(r, s)) : "hash join wrong on trial " + trial;
        }
        // fits in memory: one batch, nothing spilled
        List<int[]> small = new ArrayList<>(), big = new ArrayList<>();
        for (int i = 0; i < 100; i++) small.add(new int[]{i, i});
        for (int i = 0; i < 10_000; i++) big.add(new int[]{rnd.nextInt(200), i});
        join(big, small, 1000);
        assert finalBatches == 1 && spilledRows == 0;
        // 10x too big: batches appear, rows spill, but no hash table ever exceeds memory (keys are spread)
        List<int[]> inner = new ArrayList<>();
        for (int i = 0; i < 5_000; i++) inner.add(new int[]{i, i});
        join(big, inner, 500);
        assert finalBatches >= 16 && spilledRows > 0 && maxTableRows <= 500 : finalBatches + " " + maxTableRows;
        System.out.printf("HashJoin: OK (5,000-row inner with room for 500: %d batches, %d rows spilled, largest table %d)%n",
                finalBatches, spilledRows, maxTableRows);
    }
}
