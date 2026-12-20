import java.util.*;

/**
 * BM25 over a small in-memory inverted index, as on page 53 (#lexical). Same formula as Lucene's
 * BM25Similarity: idf = ln(1 + (N - n + 0.5) / (n + 0.5)), k1 = 1.2, b = 0.75. Lucene 8+ drops the constant
 * (k1 + 1) from the numerator; that changes every score by the same factor and never the order.
 */
public class Bm25Index {
    static final Set<String> STOP = Set.of("a", "an", "the", "and", "or", "of", "to", "in", "on", "for", "with", "is", "are", "it", "by");
    record Hit(int doc, double score) {}

    final double k1, b;
    final Map<String, Map<Integer, Integer>> postings = new HashMap<>();   // term -> (doc -> term frequency)
    final List<Integer> lengths = new ArrayList<>();
    long totalLength;

    Bm25Index(double k1, double b) { this.k1 = k1; this.b = b; }

    static List<String> terms(String text) {
        List<String> out = new ArrayList<>();
        for (String t : text.toLowerCase(Locale.ROOT).split("[^a-z0-9_]+")) if (!t.isEmpty() && !STOP.contains(t)) out.add(t);
        return out;
    }

    int add(String text) {
        int doc = lengths.size();
        List<String> ts = terms(text);
        for (String t : ts) postings.computeIfAbsent(t, x -> new HashMap<>()).merge(doc, 1, Integer::sum);
        lengths.add(ts.size());
        totalLength += ts.size();
        return doc;
    }

    double idf(String term) {
        int n = postings.getOrDefault(term, Map.of()).size(), N = lengths.size();
        return Math.log(1 + (N - n + 0.5) / (n + 0.5));
    }

    /** One term's contribution: idf x tf x (k1 + 1) / (tf + k1 x (1 - b + b x len / avgLen)). */
    double termScore(String term, int tf, int len) {
        double avg = (double) totalLength / lengths.size();
        return idf(term) * tf * (k1 + 1) / (tf + k1 * (1 - b + b * len / avg));
    }

    /** Walk only the postings of the query terms (term-at-a-time), then keep the best k in a min-heap. */
    List<Hit> search(String query, int k) {
        Map<Integer, Double> acc = new HashMap<>();
        for (String t : new LinkedHashSet<>(terms(query)))
            for (var e : postings.getOrDefault(t, Map.of()).entrySet())
                acc.merge(e.getKey(), termScore(t, e.getValue(), lengths.get(e.getKey())), Double::sum);
        Comparator<Hit> worstFirst = Comparator.comparingDouble(Hit::score).thenComparing(Hit::doc, Comparator.reverseOrder());
        PriorityQueue<Hit> heap = new PriorityQueue<>(worstFirst);
        acc.forEach((d, s) -> { heap.add(new Hit(d, s)); if (heap.size() > k) heap.poll(); });
        List<Hit> out = new ArrayList<>(heap);
        out.sort(worstFirst.reversed());
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        String[] docs = {
            "PostgreSQL rejects new connections with SQLSTATE 53300 too_many_connections",
            "Under SERIALIZABLE PostgreSQL aborts with SQLSTATE 40001 serialization_failure, retry the transaction",
            "Connection is not available, request timed out: the pool is exhausted",
            "canceling statement due to statement timeout is SQLSTATE 57014",
            "Retry storms multiply load; add a retry budget and jitter",
            "timeout timeout timeout timeout timeout in a very long page about timeouts and nothing else at all here"
        };
        Bm25Index ix = new Bm25Index(1.2, 0.75);
        for (String d : docs) ix.add(d);

        // The error code is in one document: it has the highest idf and wins outright.
        List<Hit> hits = ix.search("SQLSTATE 53300", 3);
        assert hits.get(0).doc() == 0 : "the 53300 page must rank first, got " + hits;
        assert ix.idf("53300") > ix.idf("sqlstate") && ix.idf("sqlstate") > 0 : "rarer term, higher idf";

        // Hand-computed score of doc 0 for "53300": N = 6, n = 1, idf = ln(1 + 5.5 / 1.5).
        double idf = Math.log(1 + 5.5 / 1.5), avg = (double) ix.totalLength / docs.length, len = ix.lengths.get(0);
        double expected = idf * 1 * 2.2 / (1 + 1.2 * (0.25 + 0.75 * len / avg));
        assert Math.abs(ix.termScore("53300", 1, (int) len) - expected) < 1e-12;

        // Saturation: each extra occurrence adds less, and the term never passes idf x (k1 + 1).
        double s1 = ix.termScore("timeout", 1, (int) avg), s2 = ix.termScore("timeout", 2, (int) avg), s10 = ix.termScore("timeout", 10, (int) avg);
        assert s2 - s1 > s10 - ix.termScore("timeout", 9, (int) avg) : "diminishing returns";
        assert ix.termScore("timeout", 1000, (int) avg) < ix.idf("timeout") * 2.2 : "bounded by idf x (k1 + 1)";

        // Length normalisation: with b = 0.75 a shorter page with the same tf scores higher; with b = 0 it does not matter.
        assert ix.termScore("timeout", 1, 5) > ix.termScore("timeout", 1, 40);
        Bm25Index flat = new Bm25Index(1.2, 0.0); for (String d : docs) flat.add(d);
        assert flat.termScore("timeout", 1, 5) == flat.termScore("timeout", 1, 40);

        // Top-k from the heap equals a full sort of every score.
        List<Hit> all = ix.search("timeout retry postgresql", 100), top2 = ix.search("timeout retry postgresql", 2);
        assert top2.equals(all.subList(0, 2)) : top2 + " vs " + all;
        System.out.printf("Bm25Index: OK (\"SQLSTATE 53300\" -> doc %d, score %.3f; idf(53300) = %.3f, idf(sqlstate) = %.3f)%n",
                hits.get(0).doc(), hits.get(0).score(), ix.idf("53300"), ix.idf("sqlstate"));
    }
}
