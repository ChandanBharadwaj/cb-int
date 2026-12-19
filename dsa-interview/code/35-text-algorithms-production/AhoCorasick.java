import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Aho-Corasick: find every occurrence of every pattern in one pass over the text.
 * A trie of the patterns, plus one failure link per node that says where to
 * continue when the next character does not fit.
 */
public class AhoCorasick {
    private final List<Map<Character, Integer>> next = new ArrayList<>();   // trie edges
    private final List<Integer> fail = new ArrayList<>();      // longest proper suffix that is also a trie path
    private final List<Integer> out = new ArrayList<>();       // nearest node on the fail chain that ends a pattern
    private final List<Integer> word = new ArrayList<>();      // pattern index ending here, or -1
    private final String[] patterns;

    public AhoCorasick(String... patterns) {
        this.patterns = patterns;
        newNode();                                             // node 0 is the root
        for (int p = 0; p < patterns.length; p++) {
            if (patterns[p].isEmpty()) throw new IllegalArgumentException("empty pattern");
            int node = 0;
            for (char c : patterns[p].toCharArray()) {
                Integer child = next.get(node).get(c);
                if (child == null) { child = newNode(); next.get(node).put(c, child); }
                node = child;
            }
            word.set(node, p);                                 // duplicates: the last one wins
        }
        buildLinks();
    }

    private int newNode() {
        next.add(new HashMap<>()); fail.add(0); out.add(-1); word.add(-1);
        return next.size() - 1;
    }

    /** Breadth-first, so a node's parent and every shallower node already have their links. */
    private void buildLinks() {
        ArrayDeque<Integer> queue = new ArrayDeque<>(next.get(0).values());   // depth 1: fail = root
        while (!queue.isEmpty()) {
            int u = queue.poll();
            for (Map.Entry<Character, Integer> e : next.get(u).entrySet()) {
                char c = e.getKey();
                int v = e.getValue();
                int f = fail.get(u);
                while (f != 0 && !next.get(f).containsKey(c)) f = fail.get(f);
                Integer target = next.get(f).get(c);
                fail.set(v, target == null ? 0 : target);
                int fv = fail.get(v);
                out.set(v, word.get(fv) >= 0 ? fv : out.get(fv));
                queue.add(v);
            }
        }
    }

    /** One match: pattern `pattern` occupies text[start, end). */
    public record Match(int start, int end, int pattern) {}

    public List<Match> search(String text) {
        List<Match> found = new ArrayList<>();
        int node = 0;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            while (node != 0 && !next.get(node).containsKey(c)) node = fail.get(node);
            node = next.get(node).getOrDefault(c, 0);
            for (int n = word.get(node) >= 0 ? node : out.get(node); n > 0; n = out.get(n)) {
                int p = word.get(n);
                found.add(new Match(i + 1 - patterns[p].length(), i + 1, p));
            }
        }
        return found;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        AhoCorasick ac = new AhoCorasick("he", "she", "his", "hers");
        List<Match> m = ac.search("ushers");
        assert m.equals(List.of(new Match(1, 4, 1), new Match(2, 4, 0), new Match(2, 6, 3))) : m;

        // Overlaps and patterns inside patterns are all reported.
        assert new AhoCorasick("a", "aa", "aaa").search("aaaa").size() == 4 + 3 + 2;
        assert new AhoCorasick("abc").search("ababab").isEmpty();
        assert new AhoCorasick("abcd", "bc", "c").search("abcx").size() == 2;   // bc and c, found by output links

        // Compare with the slow, certain method on random input.
        java.util.Random rnd = new java.util.Random(35);
        for (int t = 0; t < 500; t++) {
            java.util.LinkedHashSet<String> set = new java.util.LinkedHashSet<>();
            for (int i = 1 + rnd.nextInt(6); i > 0; i--) set.add(word(rnd, 1 + rnd.nextInt(4)));
            String[] pats = set.toArray(new String[0]);
            String text = word(rnd, rnd.nextInt(60));
            int expected = 0;
            for (String p : pats) for (int at = text.indexOf(p); at >= 0; at = text.indexOf(p, at + 1)) expected++;
            List<Match> got = new AhoCorasick(pats).search(text);
            assert got.size() == expected : "count differs for " + set + " in " + text;
            for (Match x : got) assert text.substring(x.start(), x.end()).equals(pats[x.pattern()]);
        }
        System.out.println("AhoCorasick: OK (ushers -> " + m + ")");
    }

    private static String word(java.util.Random rnd, int len) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < len; i++) sb.append((char) ('a' + rnd.nextInt(3)));
        return sb.toString();
    }
}
