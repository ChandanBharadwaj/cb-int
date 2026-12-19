import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

/**
 * Typo-tolerant lookup in a term dictionary: a trigram index proposes candidates,
 * and edit distance confirms them. Only a few terms are ever compared in full.
 */
public class FuzzyTerms {
    private final Map<String, List<String>> byTrigram = new HashMap<>();   // trigram -> terms that contain it
    private int size = 0;
    int verified = 0;                                                      // edit-distance calls, for the test

    /** "shoe" -> "  s", " sh", "sho", "hoe", "oe ". Padding marks the start and the end of the word. */
    static Set<String> trigrams(String term) {
        String padded = "  " + term + " ";
        Set<String> out = new HashSet<>();
        for (int i = 0; i + 3 <= padded.length(); i++) out.add(padded.substring(i, i + 3));
        return out;
    }

    void add(String term) {
        for (String g : trigrams(term)) byTrigram.computeIfAbsent(g, x -> new ArrayList<>()).add(term);
        size++;
    }

    /** Levenshtein distance: fewest single-character inserts, deletes and substitutions. Two rows of the table. */
    static int editDistance(String a, String b) {
        int[] prev = new int[b.length() + 1], cur = new int[b.length() + 1];
        for (int j = 0; j <= b.length(); j++) prev[j] = j;
        for (int i = 1; i <= a.length(); i++) {
            cur[0] = i;
            for (int j = 1; j <= b.length(); j++) {
                int same = a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1;
                cur[j] = Math.min(prev[j - 1] + same, Math.min(prev[j], cur[j - 1]) + 1);
            }
            int[] t = prev; prev = cur; cur = t;
        }
        return prev[b.length()];
    }

    /** Dictionary terms within maxEdits of the word, in alphabetical order. */
    List<String> lookup(String word, int maxEdits) {
        Map<String, Integer> shared = new HashMap<>();                     // candidate -> trigrams in common
        Set<String> grams = trigrams(word);
        for (String g : grams) for (String t : byTrigram.getOrDefault(g, List.of())) shared.merge(t, 1, Integer::sum);
        // One edit changes at most 3 trigrams, so a real match keeps at least this many.
        int need = Math.max(1, grams.size() - 3 * maxEdits);
        TreeSet<String> out = new TreeSet<>();
        for (Map.Entry<String, Integer> e : shared.entrySet()) {
            if (e.getValue() < need) continue;
            verified++;
            if (editDistance(word, e.getKey()) <= maxEdits) out.add(e.getKey());
        }
        return new ArrayList<>(out);
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        assert editDistance("kitten", "sitting") == 3 && editDistance("", "abc") == 3 && editDistance("shoe", "shoe") == 0;
        assert editDistance("runing", "running") == 1 && editDistance("shose", "shoes") == 2 : "a swap costs two edits";
        assert trigrams("shoe").equals(Set.of("  s", " sh", "sho", "hoe", "oe "));

        FuzzyTerms dict = new FuzzyTerms();
        String[] terms = {"running", "runner", "ruining", "raining", "shoes", "shows", "shorts", "red", "reed", "trail",
                "train", "leather", "weather", "glasses", "guide", "blue", "black", "socks", "wine", "price"};
        for (String t : terms) dict.add(t);

        assert dict.lookup("runing", 1).equals(List.of("ruining", "running")) : dict.lookup("runing", 1);
        assert dict.lookup("lether", 1).equals(List.of("leather"));
        assert dict.lookup("shoes", 0).equals(List.of("shoes"));
        assert dict.lookup("shoez", 1).equals(List.of("shoes")) : dict.lookup("shoez", 1);
        assert dict.lookup("trian", 2).equals(List.of("train")) : dict.lookup("trian", 2);
        assert dict.lookup("zzzzzz", 2).isEmpty();

        // The point of the index: far fewer full comparisons than one per dictionary term.
        dict.verified = 0;
        dict.lookup("runing", 1);
        int compared = dict.verified;
        assert compared <= 4 : "compared " + compared + " of " + dict.size + " terms";

        // Same answers as checking every term.
        for (String w : new String[]{"runing", "wether", "gide", "blak", "sokcs"}) {
            List<String> brute = new ArrayList<>();
            for (String t : new TreeSet<>(List.of(terms))) if (editDistance(w, t) <= 1) brute.add(t);
            assert dict.lookup(w, 1).equals(brute) : w + " " + dict.lookup(w, 1) + " vs " + brute;
        }
        System.out.println("FuzzyTerms: OK (\"runing\" -> " + dict.lookup("runing", 1) + ", " + compared + " of "
                + dict.size + " terms compared in full)");
    }
}
