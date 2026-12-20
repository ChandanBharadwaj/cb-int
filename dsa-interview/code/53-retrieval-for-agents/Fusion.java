import java.util.*;

/**
 * Hybrid fusion from page 53 (#hybrid). Reciprocal rank fusion (Cormack, Clarke and Buettcher, SIGIR 2009):
 * score(d) = sum over lists of 1 / (k + rank of d), ranks from 1, k = 60 by default; it ignores raw scores.
 * Weighted fusion needs the raw scores on one scale first: min-max or z-score, then w1 x s1 + w2 x s2.
 */
public class Fusion {
    static Map<String, Double> rrf(List<List<String>> rankings, int k) {
        Map<String, Double> acc = new HashMap<>();
        for (List<String> list : rankings)
            for (int r = 0; r < list.size(); r++) acc.merge(list.get(r), 1.0 / (k + r + 1), Double::sum);
        return sorted(acc);
    }

    enum Norm { MIN_MAX, Z_SCORE }

    static Map<String, Double> normalize(Map<String, Double> scores, Norm norm) {
        DoubleSummaryStatistics st = scores.values().stream().mapToDouble(Double::doubleValue).summaryStatistics();
        double mean = st.getAverage(), sd = Math.sqrt(scores.values().stream().mapToDouble(x -> (x - mean) * (x - mean)).sum() / Math.max(1, st.getCount()));
        Map<String, Double> out = new HashMap<>();
        scores.forEach((id, s) -> out.put(id, norm == Norm.MIN_MAX
                ? (st.getMax() > st.getMin() ? (s - st.getMin()) / (st.getMax() - st.getMin()) : 1.0)
                : (sd > 0 ? (s - mean) / sd : 0.0)));
        return out;
    }

    /** A document missing from a list gets nothing from it (as if it scored the list's minimum under min-max). */
    static Map<String, Double> weighted(List<Map<String, Double>> lists, double[] weights, Norm norm) {
        Map<String, Double> acc = new HashMap<>();
        for (int i = 0; i < lists.size(); i++) {
            final double w = weights[i];
            normalize(lists.get(i), norm).forEach((id, s) -> acc.merge(id, w * s, Double::sum));
        }
        return sorted(acc);
    }

    static Map<String, Double> sorted(Map<String, Double> acc) {
        Map<String, Double> out = new LinkedHashMap<>();
        acc.entrySet().stream().sorted(Map.Entry.<String, Double>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
           .forEach(e -> out.put(e.getKey(), e.getValue()));
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The example table on page 34: BM25 ranks A, D, B, (C missing); vectors rank C, B, (x), A.
        Map<String, Double> f = rrf(List.of(List.of("A", "D", "B"), List.of("C", "B", "x", "A")), 60);
        assert new ArrayList<>(f.keySet()).subList(0, 4).equals(List.of("A", "B", "C", "D")) : f;
        assert Math.abs(f.get("A") - (1 / 61.0 + 1 / 64.0)) < 1e-12 && Math.abs(f.get("C") - 1 / 61.0) < 1e-12;

        // k sets how much rank 1 dominates. "solo" is first in one list only; "both" is fourth in both lists.
        List<List<String>> two = List.of(List.of("solo", "p", "q", "both"), List.of("r", "s", "t", "both"));
        assert rrf(two, 1).get("solo") > rrf(two, 1).get("both") : "k = 1: 1/2 beats 2/5";
        assert rrf(two, 60).get("both") > rrf(two, 60).get("solo") : "k = 60: 2/64 beats 1/61, agreement wins";

        // Raw scores are not comparable: BM25 runs to 14, cosine to 0.9. Added raw, BM25 decides alone.
        Map<String, Double> bm25 = Map.of("err-code-page", 14.2, "related-page", 9.0, "generic-page", 2.1);
        Map<String, Double> cos = Map.of("paraphrase-page", 0.83, "generic-page", 0.81, "related-page", 0.42);
        Map<String, Double> raw = new HashMap<>(bm25);
        cos.forEach((id, s) -> raw.merge(id, s, Double::sum));
        assert sorted(raw).keySet().iterator().next().equals("err-code-page");
        assert !new ArrayList<>(sorted(raw).keySet()).subList(0, 2).contains("paraphrase-page") : "dense signal drowned";
        // Min-max, equal weights: the generic page that both lists like rises; the paraphrase page now counts.
        Map<String, Double> mm = weighted(List.of(bm25, cos), new double[]{0.5, 0.5}, Norm.MIN_MAX);
        assert mm.get("paraphrase-page") > 0.49 && mm.get("paraphrase-page") <= 0.5 + 1e-12;
        // Z-score keeps the spread: one outlier does not squash the rest to zero the way min-max can.
        Map<String, Double> z = normalize(Map.of("a", 10.0, "b", 1.0, "c", 1.1, "d", 0.9), Norm.Z_SCORE);
        double mean = z.values().stream().mapToDouble(Double::doubleValue).sum() / 4;
        assert Math.abs(mean) < 1e-12 : "z-scores have mean 0";
        System.out.printf("Fusion: OK (RRF A = %.4f, B = %.4f; min-max top = %s)%n", f.get("A"), f.get("B"), mm.keySet().iterator().next());
    }
}
