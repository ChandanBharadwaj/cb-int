import java.util.*;

/**
 * Flink-style aligned checkpoints, in miniature.
 * Two source partitions feed one counting operator through two FIFO channels.
 * The sources put a barrier into their channel after `cut` records. The operator:
 *   - on a barrier from channel c: stops reading c (alignment) until the barrier arrives on the other channel too;
 *   - then snapshots its counts. Together with the cut offsets this is one consistent checkpoint.
 * After a crash, restoring the counts and rewinding the sources to the cut gives the same final
 * counts as a run without a crash: every record is counted exactly once in the state.
 * Without alignment, records that overtake the barrier on one channel are in the snapshot AND
 * get replayed after the restore, so they are counted twice.
 */
public class BarrierSnapshot {
    static final int BARRIER = -1;

    /** Runs to the end, crashing once after `crashAfter` deliveries if crashAfter >= 0. */
    static Map<Integer, Integer> run(int[][] parts, int cut, boolean align, long seed, int crashAfter) {
        Map<Integer, Integer> counts = new TreeMap<>();
        Map<Integer, Integer> snapshot = null;
        Random rnd = new Random(seed);
        int[] next = new int[2];                        // read position in each source
        boolean[] barrierSent = new boolean[2], blocked = new boolean[2];
        List<Deque<Integer>> ch = List.of(new ArrayDeque<>(), new ArrayDeque<>());
        int delivered = 0;
        boolean crashed = false;
        while (true) {
            for (int p = 0; p < 2; p++) {               // sources emit into their channel
                if (!barrierSent[p] && next[p] == cut) { ch.get(p).add(BARRIER); barrierSent[p] = true; }
                else if (next[p] < parts[p].length && rnd.nextInt(3) == 0) ch.get(p).add(parts[p][next[p]++]);
            }
            List<Integer> ready = new ArrayList<>();
            for (int c = 0; c < 2; c++) if (!ch.get(c).isEmpty() && !(align && blocked[c])) ready.add(c);
            if (ready.isEmpty()) {
                if (next[0] >= parts[0].length && next[1] >= parts[1].length && ch.get(0).isEmpty() && ch.get(1).isEmpty()) break;
                continue;
            }
            int c = ready.get(rnd.nextInt(ready.size()));
            int v = ch.get(c).poll();
            if (v == BARRIER) {
                blocked[c] = true;
                if (blocked[0] && blocked[1]) {          // barrier seen on every input: snapshot now
                    snapshot = new TreeMap<>(counts);
                    blocked[0] = blocked[1] = false;
                }
            } else {
                counts.merge(v, 1, Integer::sum);
            }
            if (++delivered == crashAfter && snapshot != null && !crashed) {
                crashed = true;                          // lose everything in memory and in flight
                counts = new TreeMap<>(snapshot);
                next[0] = next[1] = cut;                 // rewind the sources to the checkpoint's offsets
                ch.get(0).clear(); ch.get(1).clear();
                barrierSent[0] = barrierSent[1] = true;  // this checkpoint is done
                blocked[0] = blocked[1] = false;
            }
        }
        return counts;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Random rnd = new Random(3);
        int unalignedWrong = 0;
        for (int trial = 0; trial < 1000; trial++) {
            int[][] parts = new int[2][];
            for (int p = 0; p < 2; p++) {
                parts[p] = new int[2 + rnd.nextInt(12)];
                for (int i = 0; i < parts[p].length; i++) parts[p][i] = rnd.nextInt(4);
            }
            int cut = 1 + rnd.nextInt(Math.min(parts[0].length, parts[1].length));
            Map<Integer, Integer> expected = new TreeMap<>();
            for (int[] p : parts) for (int v : p) expected.merge(v, 1, Integer::sum);
            long seed = rnd.nextLong();
            int crashAfter = 1 + rnd.nextInt(parts[0].length + parts[1].length + 2);
            assert run(parts, cut, true, seed, -1).equals(expected) : "no crash: plain count";
            assert run(parts, cut, true, seed, crashAfter).equals(expected) : "aligned checkpoint must restore exactly";
            if (!run(parts, cut, false, seed, crashAfter).equals(expected)) unalignedWrong++;
        }
        assert unalignedWrong > 0 : "skipping alignment should double-count in some runs";
        System.out.println("BarrierSnapshot: OK (aligned restore exact in 1000 runs; without alignment " + unalignedWrong + " runs double-counted)");
    }
}
