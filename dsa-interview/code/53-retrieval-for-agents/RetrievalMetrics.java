import java.util.*;

/**
 * Offline retrieval metrics from page 53 (#eval). A ranked list of ids, and graded judgments (0 = not relevant,
 * 1 = useful, 2 = answers it). Recall, precision and reciprocal rank treat any grade > 0 as relevant.
 * nDCG@k = DCG@k / ideal DCG@k with DCG@k = sum over ranks i = 1..k of gain(grade_i) / log2(i + 1).
 */
public class RetrievalMetrics {
    static double recallAtK(List<String> ranked, Map<String, Integer> grades, int k) {
        long all = grades.values().stream().filter(g -> g > 0).count();
        if (all == 0) return 0;
        return ranked.stream().limit(k).filter(id -> grades.getOrDefault(id, 0) > 0).count() / (double) all;
    }
    static double precisionAtK(List<String> ranked, Map<String, Integer> grades, int k) {
        return ranked.stream().limit(k).filter(id -> grades.getOrDefault(id, 0) > 0).count() / (double) k;   // empty slots are misses
    }
    static double reciprocalRank(List<String> ranked, Map<String, Integer> grades, int k) {
        for (int i = 0; i < Math.min(k, ranked.size()); i++) if (grades.getOrDefault(ranked.get(i), 0) > 0) return 1.0 / (i + 1);
        return 0;
    }
    static double gain(int grade, boolean exponential) { return exponential ? Math.pow(2, grade) - 1 : grade; }
    static double dcg(List<Integer> gradesInOrder, int k, boolean exponential) {
        double s = 0;
        for (int i = 0; i < Math.min(k, gradesInOrder.size()); i++) s += gain(gradesInOrder.get(i), exponential) / (Math.log(i + 2) / Math.log(2));
        return s;
    }
    static double ndcgAtK(List<String> ranked, Map<String, Integer> grades, int k, boolean exponential) {
        List<Integer> got = ranked.stream().map(id -> grades.getOrDefault(id, 0)).toList();
        List<Integer> ideal = grades.values().stream().filter(g -> g > 0).sorted(Comparator.reverseOrder()).toList();   // includes judged docs never retrieved
        double idcg = dcg(ideal, k, exponential);
        return idcg == 0 ? 0 : dcg(got, k, exponential) / idcg;
    }
    static double mean(List<Double> xs) { return xs.stream().mapToDouble(Double::doubleValue).average().orElse(0); }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The worked example on the page: "database turns away extra logins while upgrading".
        Map<String, Integer> g = Map.of("d01", 2, "d02", 2, "d11", 2, "d03", 1);
        List<String> bm25 = List.of("d23", "d22", "d11");                         // BM25 found 3 documents
        List<String> dense = List.of("d11", "d02", "d01", "d03", "d04");
        assert recallAtK(bm25, g, 5) == 0.25 && precisionAtK(bm25, g, 5) == 0.2;
        assert Math.abs(reciprocalRank(bm25, g, 5) - 1 / 3.0) < 1e-12;
        double idcg = 2 + 2 / (Math.log(3) / Math.log(2)) + 2 / 2.0 + 1 / (Math.log(5) / Math.log(2));
        assert Math.abs(idcg - 4.693) < 1e-3 : idcg;
        assert Math.abs(ndcgAtK(bm25, g, 5, false) - 1.0 / idcg) < 1e-12;           // only d11, at rank 3: 2 / log2(4) = 1
        assert Math.abs(ndcgAtK(dense, g, 5, false) - 1.0) < 1e-12 : "dense found all four in the ideal order";
        assert recallAtK(dense, g, 3) == 0.75 && reciprocalRank(dense, g, 5) == 1.0;

        // Order matters to nDCG and MRR, not to recall: swap the dense list's first and fourth.
        List<String> worse = List.of("d03", "d02", "d01", "d11", "d04");
        assert recallAtK(worse, g, 5) == recallAtK(dense, g, 5);
        assert ndcgAtK(worse, g, 5, false) < ndcgAtK(dense, g, 5, false);
        // Exponential gain (2^g - 1) rewards a grade-2 result at the top more than linear gain does.
        assert ndcgAtK(worse, g, 5, true) < ndcgAtK(worse, g, 5, false);

        // MRR is the mean of reciprocal ranks over queries.
        double mrr = mean(List.of(reciprocalRank(bm25, g, 10), reciprocalRank(dense, g, 10)));
        assert Math.abs(mrr - (1 / 3.0 + 1) / 2) < 1e-12;
        // No relevant document anywhere: every metric is 0, not NaN.
        assert ndcgAtK(bm25, Map.of(), 5, false) == 0 && recallAtK(bm25, Map.of(), 5) == 0;
        System.out.printf("RetrievalMetrics: OK (BM25 nDCG@5 = %.3f, dense nDCG@5 = %.3f, MRR over both = %.3f)%n",
                ndcgAtK(bm25, g, 5, false), ndcgAtK(dense, g, 5, false), mrr);
    }
}
