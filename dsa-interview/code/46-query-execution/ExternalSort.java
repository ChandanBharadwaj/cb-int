import java.util.*;

/**
 * External merge sort with a memory of M rows and a merge fan-in of F.
 * Pass 0: read M rows, sort them in memory (PostgreSQL uses quicksort), write a sorted "run".
 * Then merge F runs at a time with a min-heap of their front rows until one run is left.
 * Also: the bounded heap PostgreSQL uses for ORDER BY ... LIMIT k ("top-N heapsort").
 */
public class ExternalSort {
    static int mergePasses;
    static long rowsWritten;      // rows written to temp files, all passes

    static int[] sort(int[] input, int memRows, int fanIn) {
        mergePasses = 0; rowsWritten = 0;
        List<int[]> runs = new ArrayList<>();
        for (int i = 0; i < input.length; i += memRows) {          // pass 0: run generation
            int[] run = Arrays.copyOfRange(input, i, Math.min(input.length, i + memRows));
            Arrays.sort(run);
            runs.add(run);
        }
        if (runs.size() <= 1) return runs.isEmpty() ? new int[0] : runs.get(0);   // fit in memory
        rowsWritten += input.length;
        while (runs.size() > 1) {                                   // merge passes
            List<int[]> next = new ArrayList<>();
            for (int g = 0; g < runs.size(); g += fanIn)
                next.add(merge(runs.subList(g, Math.min(runs.size(), g + fanIn))));
            runs = next;
            mergePasses++;
            if (runs.size() > 1) rowsWritten += input.length;       // the last pass streams to the caller
        }
        return runs.get(0);
    }

    /** k-way merge: the heap holds one entry {value, run, position} per run. */
    static int[] merge(List<int[]> runs) {
        int total = 0;
        for (int[] r : runs) total += r.length;
        int[] out = new int[total];
        PriorityQueue<int[]> heap = new PriorityQueue<>(Comparator.comparingInt((int[] e) -> e[0]));
        for (int r = 0; r < runs.size(); r++) if (runs.get(r).length > 0) heap.add(new int[]{runs.get(r)[0], r, 0});
        int n = 0;
        while (!heap.isEmpty()) {
            int[] e = heap.poll();
            out[n++] = e[0];
            int[] run = runs.get(e[1]);
            if (e[2] + 1 < run.length) heap.add(new int[]{run[e[2] + 1], e[1], e[2] + 1});
        }
        return out;
    }

    /** ORDER BY x LIMIT k: keep the k smallest in a max-heap; memory O(k), time O(n log k). */
    static int[] topN(int[] input, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>(Comparator.reverseOrder());
        for (int v : input) {
            if (heap.size() < k) heap.add(v);
            else if (k > 0 && v < heap.peek()) { heap.poll(); heap.add(v); }   // evict the largest kept
        }
        int[] out = new int[heap.size()];
        for (int i = out.length - 1; i >= 0; i--) out[i] = heap.poll();
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Random rnd = new Random(5);
        for (int trial = 0; trial < 300; trial++) {
            int[] a = new int[rnd.nextInt(500)];
            for (int i = 0; i < a.length; i++) a[i] = rnd.nextInt(1000) - 500;
            int mem = 2 + rnd.nextInt(40), fan = 2 + rnd.nextInt(6);
            int[] want = a.clone(); Arrays.sort(want);
            assert Arrays.equals(sort(a, mem, fan), want) : "external sort wrong on trial " + trial;
            int runs = (a.length + mem - 1) / mem, passes = 0;
            for (int r = runs; r > 1; r = (r + fan - 1) / fan) passes++;
            assert mergePasses == passes : "passes should be ceil(log_F(runs))";
            int k = rnd.nextInt(20);
            assert Arrays.equals(topN(a, k), Arrays.copyOf(want, Math.min(k, a.length))) : "top-N wrong";
        }
        // 1,000,000 rows, memory for 10,000, fan-in 10: 100 runs, 2 merge passes
        int[] big = new int[1_000_000];
        for (int i = 0; i < big.length; i++) big[i] = rnd.nextInt();
        sort(big, 10_000, 10);
        assert mergePasses == 2;
        System.out.printf("ExternalSort: OK (1M rows, memory 10k rows, fan-in 10: %d merge passes, %,d rows written to temp)%n",
                mergePasses, rowsWritten);
    }
}
