import java.util.*;

/**
 * A positional inverted index: term -> (document id -> positions of the term in that document).
 * Supports AND, OR and phrase queries. Document ids are handed out in order, starting at 1.
 */
public class InvertedIndex {
    static final Set<String> STOP = Set.of("a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "if", "in",
            "into", "is", "it", "no", "not", "of", "on", "or", "that", "the", "their", "then", "there", "these",
            "they", "this", "to", "was", "were", "will", "with");

    /** term -> docId -> positions. Both maps are sorted, so a postings list comes out in doc-id order. */
    private final Map<String, TreeMap<Integer, List<Integer>>> postings = new TreeMap<>();
    private int nextDocId = 1;

    /** Analysis: lower-case, split, drop stop words (as null, so positions keep their gaps), stem. */
    static List<String> analyze(String text) {
        List<String> out = new ArrayList<>();
        for (String raw : text.toLowerCase().split("[^a-z0-9']+")) {
            if (raw.isEmpty()) continue;
            out.add(STOP.contains(raw) ? null : stem(raw));
        }
        return out;
    }

    /** A deliberately small suffix stripper. Production engines use Porter or Snowball stemmers. */
    static String stem(String w) {
        if (w.endsWith("'s")) w = w.substring(0, w.length() - 2);
        w = w.replace("'", "");
        int n = w.length();
        if (n > 4 && w.endsWith("ies")) return w.substring(0, n - 3) + "y";
        if (n > 6 && w.endsWith("ing")) return undouble(w.substring(0, n - 3));
        if (n > 4 && (w.endsWith("sses") || w.endsWith("xes") || w.endsWith("ches") || w.endsWith("shes"))) return w.substring(0, n - 2);
        if (n > 3 && w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us") && !w.endsWith("is")) return w.substring(0, n - 1);
        return w;
    }
    private static String undouble(String w) {           // runn -> run, but fall stays fall
        int n = w.length();
        return n > 2 && w.charAt(n - 1) == w.charAt(n - 2) && "lsz".indexOf(w.charAt(n - 1)) < 0 ? w.substring(0, n - 1) : w;
    }

    public int add(String text) {
        int id = nextDocId++;
        List<String> terms = analyze(text);
        for (int pos = 0; pos < terms.size(); pos++) {
            if (terms.get(pos) == null) continue;
            postings.computeIfAbsent(terms.get(pos), t -> new TreeMap<>())
                    .computeIfAbsent(id, d -> new ArrayList<>()).add(pos);
        }
        return id;
    }

    /** The postings list of one term: sorted doc ids. Unknown term = empty list. */
    List<Integer> docs(String term) {
        TreeMap<Integer, List<Integer>> p = postings.get(term);
        return p == null ? List.of() : new ArrayList<>(p.keySet());
    }

    /** AND: documents that contain every query term. Intersect the shortest list first. */
    public List<Integer> and(String query) {
        List<List<Integer>> lists = new ArrayList<>();
        for (String t : analyze(query)) if (t != null) lists.add(docs(t));
        if (lists.isEmpty()) return List.of();
        lists.sort((x, y) -> x.size() - y.size());
        List<Integer> result = lists.get(0);
        for (int i = 1; i < lists.size() && !result.isEmpty(); i++) result = intersect(result, lists.get(i));
        return result;
    }

    /** Two sorted lists, two pointers: advance whichever points at the smaller id. O(|a| + |b|). */
    static List<Integer> intersect(List<Integer> a, List<Integer> b) {
        List<Integer> out = new ArrayList<>();
        int i = 0, j = 0;
        while (i < a.size() && j < b.size()) {
            int x = a.get(i), y = b.get(j);
            if (x == y) { out.add(x); i++; j++; }
            else if (x < y) i++;
            else j++;
        }
        return out;
    }

    /** OR: documents that contain at least one query term. */
    public List<Integer> or(String query) {
        TreeSet<Integer> out = new TreeSet<>();
        for (String t : analyze(query)) if (t != null) out.addAll(docs(t));
        return new ArrayList<>(out);
    }

    /** Phrase: the terms must appear at the same distances from each other as in the query. */
    public List<Integer> phrase(String query) {
        List<String> q = analyze(query);
        List<Integer> out = new ArrayList<>();
        int first = 0;
        while (first < q.size() && q.get(first) == null) first++;
        if (first == q.size()) return out;
        for (int doc : and(query)) {
            for (int start : postings.get(q.get(first)).get(doc)) {
                boolean all = true;
                for (int k = first + 1; k < q.size() && all; k++) {
                    if (q.get(k) == null) continue;                    // a stop word: leave a gap
                    all = postings.get(q.get(k)).get(doc).contains(start + k - first);
                }
                if (all) { out.add(doc); break; }
            }
        }
        return out;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        assert analyze("The Runner's SHOES were running").equals(Arrays.asList(null, "runner", "shoe", null, "run"));
        assert stem("glasses").equals("glass") && stem("string").equals("string") && stem("cities").equals("city");

        InvertedIndex ix = new InvertedIndex();
        ix.add("Red running shoes for men");        // 1
        ix.add("Running shorts, red and blue");     // 2
        ix.add("Blue trail running shoes");         // 3
        ix.add("The runner's guide to shoes");      // 4

        assert ix.docs("run").equals(List.of(1, 2, 3)) : ix.docs("run");
        assert ix.docs("shoe").equals(List.of(1, 3, 4));
        assert ix.postings.get("shoe").get(1).equals(List.of(2)) : "shoe is the third token of doc 1";

        assert ix.and("running shoes").equals(List.of(1, 3));
        assert ix.and("Shoes RUNNING").equals(List.of(1, 3)) : "same analysis on both sides";
        assert ix.and("running sandals").isEmpty() : "an unknown term empties an AND";
        assert ix.or("running shoes").equals(List.of(1, 2, 3, 4));
        assert ix.or("blue sandals").equals(List.of(2, 3));

        assert ix.phrase("running shoes").equals(List.of(1, 3));
        assert ix.and("red shoes").equals(List.of(1)) && ix.phrase("red shoes").isEmpty() : "both words, but not adjacent";
        assert ix.phrase("shoes for men").equals(List.of(1)) : "the stop word leaves a gap of one position";
        assert ix.phrase("shoes men").isEmpty() : "without the gap the phrase does not match";
        assert ix.and("the of").isEmpty() && ix.phrase("").isEmpty();
        System.out.println("InvertedIndex: OK (" + ix.postings.size() + " terms, run -> " + ix.docs("run") + ")");
    }
}
