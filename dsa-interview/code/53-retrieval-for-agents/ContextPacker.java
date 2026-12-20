import java.util.*;

/**
 * Packing retrieved chunks into a token budget, from page 53 (#packing). It is a 0/1 knapsack: each chunk has a
 * score (value) and a token count (weight). Greedy by score and greedy by score-per-token are fast and usually
 * close; dynamic programming over the free tokens is exact in O(chunks x budget). The chosen chunks are then
 * ordered with the strongest at both ends of the context, where models are reported to use text most reliably.
 */
public class ContextPacker {
    record Chunk(String id, double score, int tokens) {}

    static List<Chunk> greedy(List<Chunk> cands, int budget, Comparator<Chunk> order) {
        List<Chunk> sorted = new ArrayList<>(cands), out = new ArrayList<>();
        sorted.sort(order);
        int left = budget;
        for (Chunk c : sorted) if (c.tokens() <= left) { out.add(c); left -= c.tokens(); }   // skip what does not fit, keep going
        return out;
    }
    static final Comparator<Chunk> BY_SCORE = Comparator.comparingDouble(Chunk::score).reversed();
    static final Comparator<Chunk> BY_DENSITY = Comparator.comparingDouble((Chunk c) -> c.score() / c.tokens()).reversed();

    static List<Chunk> exact(List<Chunk> cands, int budget) {
        int n = cands.size();
        double[] best = new double[budget + 1];
        boolean[][] take = new boolean[n][budget + 1];
        for (int i = 0; i < n; i++) {
            int w = cands.get(i).tokens();
            for (int c = budget; c >= w; c--)                   // downwards: each chunk used at most once
                if (best[c - w] + cands.get(i).score() > best[c] + 1e-12) { best[c] = best[c - w] + cands.get(i).score(); take[i][c] = true; }
        }
        List<Chunk> out = new ArrayList<>();
        for (int i = n - 1, c = budget; i >= 0; i--) if (take[i][c]) { out.add(cands.get(i)); c -= cands.get(i).tokens(); }
        return out;
    }

    /** Strongest first, second strongest last, the weakest in the middle. Input: sorted by score, best first. */
    static List<Chunk> edgesOrder(List<Chunk> byScore) {
        Deque<Chunk> d = new ArrayDeque<>();
        List<Chunk> front = new ArrayList<>();
        for (int i = 0; i < byScore.size(); i++) if (i % 2 == 0) front.add(byScore.get(i)); else d.addFirst(byScore.get(i));
        front.addAll(d);
        return front;
    }
    static double value(List<Chunk> cs) { return cs.stream().mapToDouble(Chunk::score).sum(); }
    static int tokens(List<Chunk> cs) { return cs.stream().mapToInt(Chunk::tokens).sum(); }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Greedy by score loses when the best chunk is huge.
        List<Chunk> a = List.of(new Chunk("big", 1.0, 900), new Chunk("s1", 0.8, 300), new Chunk("s2", 0.8, 300), new Chunk("s3", 0.7, 300));
        assert value(greedy(a, 1000, BY_SCORE)) == 1.0;                              // takes "big", nothing else fits
        assert Math.abs(value(greedy(a, 1000, BY_DENSITY)) - 2.3) < 1e-9;           // s1 + s2 + s3
        assert Math.abs(value(exact(a, 1000)) - 2.3) < 1e-9;
        // Greedy by density loses too: a small dense chunk blocks a pair that fills the budget.
        List<Chunk> b = List.of(new Chunk("tiny", 0.3, 100), new Chunk("x", 0.9, 500), new Chunk("y", 0.9, 500));
        assert Math.abs(value(greedy(b, 1000, BY_DENSITY)) - 1.2) < 1e-9;
        assert Math.abs(value(exact(b, 1000)) - 1.8) < 1e-9;

        // Exact equals brute force over every subset, on random cases.
        Random rnd = new Random(53);
        for (int t = 0; t < 200; t++) {
            List<Chunk> cs = new ArrayList<>();
            for (int i = 0; i < 10; i++) cs.add(new Chunk("c" + i, Math.round(rnd.nextDouble() * 100) / 100.0, 20 + rnd.nextInt(200)));
            int budget = 100 + rnd.nextInt(700);
            double brute = 0;
            for (int m = 0; m < 1 << cs.size(); m++) {
                int w = 0; double v = 0;
                for (int i = 0; i < cs.size(); i++) if ((m >> i & 1) == 1) { w += cs.get(i).tokens(); v += cs.get(i).score(); }
                if (w <= budget) brute = Math.max(brute, v);
            }
            List<Chunk> ex = exact(cs, budget);
            assert tokens(ex) <= budget && Math.abs(value(ex) - brute) < 1e-9 : "case " + t;
            assert value(greedy(cs, budget, BY_SCORE)) <= brute + 1e-9 && tokens(greedy(cs, budget, BY_DENSITY)) <= budget;
        }

        // Ordering: ranks 1..5 become 1, 3, 5, 4, 2.
        List<Chunk> five = new ArrayList<>();
        for (int i = 1; i <= 5; i++) five.add(new Chunk("r" + i, 1.0 / i, 10));
        assert edgesOrder(five).stream().map(Chunk::id).toList().equals(List.of("r1", "r3", "r5", "r4", "r2"));
        System.out.printf("ContextPacker: OK (big-chunk case: greedy %.1f, density %.1f, exact %.1f)%n",
                value(greedy(a, 1000, BY_SCORE)), value(greedy(a, 1000, BY_DENSITY)), value(exact(a, 1000)));
    }
}
