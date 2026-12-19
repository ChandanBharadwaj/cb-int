import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;

/**
 * BM25 ranking over a tiny in-memory index, with top-k selection by a min-heap of size k.
 * Documents are numbered from 0 in the order they are added.
 */
public class Bm25 {
    final double k1, b;
    private final Map<String, Map<Integer, Integer>> tf = new HashMap<>();   // term -> doc -> term frequency
    private final List<Integer> docLength = new ArrayList<>();
    private long totalLength = 0;

    record Hit(int doc, double score) {}

    Bm25(double k1, double b) { this.k1 = k1; this.b = b; }

    static String[] terms(String text) { return text.toLowerCase().trim().split("[^a-z0-9]+"); }

    void add(String text) {
        int doc = docLength.size();
        String[] ts = terms(text);
        for (String t : ts) tf.computeIfAbsent(t, x -> new HashMap<>()).merge(doc, 1, Integer::sum);
        docLength.add(ts.length);
        totalLength += ts.length;
    }

    /** Rare terms count for more: ln(1 + (N - df + 0.5) / (df + 0.5)), df = documents containing the term. */
    double idf(String term) {
        int n = docLength.size(), df = tf.getOrDefault(term, Map.of()).size();
        return Math.log(1 + (n - df + 0.5) / (df + 0.5));
    }

    /** One term's contribution to one document's score. */
    double termScore(String term, int doc) {
        int f = tf.getOrDefault(term, Map.of()).getOrDefault(doc, 0);
        if (f == 0) return 0;
        double avgLength = (double) totalLength / docLength.size();
        double lengthNorm = 1 - b + b * docLength.get(doc) / avgLength;     // 1 for a document of average length
        return idf(term) * f * (k1 + 1) / (f + k1 * lengthNorm);            // grows with f, but never past idf * (k1 + 1)
    }

    /** The k best documents for the query, best first. O(matches * log k). */
    List<Hit> topK(String query, int k) {
        Map<Integer, Double> scores = new HashMap<>();                      // only documents that match a term
        for (String t : terms(query))
            for (int doc : tf.getOrDefault(t, Map.of()).keySet()) scores.merge(doc, termScore(t, doc), Double::sum);

        // Min-heap of the k best so far: the root is the weakest of them, the one a newcomer must beat.
        PriorityQueue<Hit> heap = new PriorityQueue<>((x, y) -> x.score() != y.score()
                ? Double.compare(x.score(), y.score()) : Integer.compare(y.doc(), x.doc()));
        for (Map.Entry<Integer, Double> e : scores.entrySet()) {
            heap.add(new Hit(e.getKey(), e.getValue()));
            if (heap.size() > k) heap.poll();                               // drop the weakest
        }
        List<Hit> out = new ArrayList<>();
        while (!heap.isEmpty()) out.add(0, heap.poll());                    // the heap gives worst first
        return out;
    }

    static List<Integer> ids(List<Hit> hits) { return hits.stream().map(Hit::doc).toList(); }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        String[] corpus = {
            "Red running shoes",                                                                       // 0
            "Trail running shoes, road running shoes, running socks",                                  // 1
            "Shoes shoes shoes! Cheap shoes, buy shoes",                                               // 2
            "Black leather shoes",                                                                     // 3
            "Complete guide: choosing running shoes, fit, cushioning, weight, price, durability, care", // 4
            "Red wine glasses",                                                                        // 5
        };
        Bm25 ix = new Bm25(1.2, 0.75);                    // the Lucene and Elasticsearch defaults
        for (String d : corpus) ix.add(d);

        assert Math.abs(ix.idf("shoes") - Math.log(1 + 1.5 / 5.5)) < 1e-12 : "in 5 of 6 documents";
        assert Math.abs(ix.idf("red") - Math.log(2.8)) < 1e-12 : "in 2 of 6 documents";
        assert ix.idf("red") > ix.idf("running") && ix.idf("running") > ix.idf("shoes") : "rarer is worth more";

        List<Hit> all = ix.topK("red running shoes", 10);
        assert ids(all).equals(List.of(0, 1, 5, 4, 2, 3)) : ids(all);
        assert ids(ix.topK("red running shoes", 3)).equals(List.of(0, 1, 5)) : "top-k is a prefix of the full ranking";
        assert Math.abs(all.get(0).score() - 2.4507) < 1e-3 : all.get(0).score();

        // Saturation: "shoes" five times is worth less than twice "shoes" once.
        assert ix.termScore("shoes", 2) < 2 * ix.termScore("shoes", 3);
        assert ix.termScore("shoes", 2) < ix.idf("shoes") * (ix.k1 + 1) : "the ceiling";
        // Length normalisation: one "running" in a 3-word title beats one "running" in an 11-word title.
        assert ix.termScore("running", 0) > ix.termScore("running", 4);
        // With b = 0 length is ignored and those two are equal.
        Bm25 flat = new Bm25(1.2, 0);
        for (String d : corpus) flat.add(d);
        assert Math.abs(flat.termScore("running", 0) - flat.termScore("running", 4)) < 1e-12;
        assert ix.topK("sandals", 3).isEmpty() && ix.topK("red", 1).size() == 1;

        StringBuilder sb = new StringBuilder();
        for (Hit h : all) sb.append(String.format(" d%d=%.3f", h.doc(), h.score()));
        System.out.println("Bm25: OK (ranking for \"red running shoes\":" + sb + ")");
    }
}
