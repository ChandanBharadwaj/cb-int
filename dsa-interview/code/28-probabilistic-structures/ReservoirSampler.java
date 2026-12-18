import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Reservoir sampling (Algorithm R): keep k items chosen uniformly at random
 * from a stream whose length you do not know in advance.
 */
public class ReservoirSampler<T> {
    private final int k;
    private final List<T> reservoir;
    private final Random random;
    private long seen;   // i: how many items have gone past so far

    public ReservoirSampler(int k, long seed) {
        this.k = k;
        this.reservoir = new ArrayList<>(k);
        this.random = new Random(seed);
    }

    public void offer(T item) {
        seen++;
        if (reservoir.size() < k) {          // the first k items always get in
            reservoir.add(item);
            return;
        }
        long j = random.nextLong(seen);      // uniform in [0, seen)
        if (j < k) reservoir.set((int) j, item);   // happens with probability k / seen
    }

    public List<T> sample() { return List.copyOf(reservoir); }
    public long seen() { return seen; }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // A stream shorter than k is kept whole.
        ReservoirSampler<Integer> tiny = new ReservoirSampler<>(5, 1);
        for (int i = 0; i < 3; i++) tiny.offer(i);
        assert tiny.sample().equals(List.of(0, 1, 2));

        // The sample never grows past k, and holds only items that were in the stream.
        ReservoirSampler<Integer> r = new ReservoirSampler<>(10, 2);
        for (int i = 0; i < 100_000; i++) r.offer(i);
        assert r.sample().size() == 10 && r.seen() == 100_000;
        for (int v : r.sample()) assert v >= 0 && v < 100_000;
        assert r.sample().stream().distinct().count() == 10 : "no item is sampled twice";

        // Uniformity: stream 0..9, keep 3. Every item should be kept in 3/10 of the runs,
        // the first one as often as the last one.
        int trials = 60_000, n = 10, k = 3;
        int[] kept = new int[n];
        Random seeds = new Random(99);
        for (int t = 0; t < trials; t++) {
            ReservoirSampler<Integer> s = new ReservoirSampler<>(k, seeds.nextLong());
            for (int i = 0; i < n; i++) s.offer(i);
            for (int v : s.sample()) kept[v]++;
        }
        double expected = trials * (double) k / n;           // 18,000
        for (int i = 0; i < n; i++)
            assert Math.abs(kept[i] - expected) < 0.03 * expected
                    : "item " + i + " kept " + kept[i] + " times, expected about " + expected;

        System.out.println("ReservoirSampler: OK (each of 10 items kept ~30%: " + java.util.Arrays.toString(kept) + ")");
    }
}
