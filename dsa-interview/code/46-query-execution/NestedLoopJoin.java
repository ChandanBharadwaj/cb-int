import java.util.*;

/**
 * Nested-loop join: for every outer row, look at inner rows.
 * Plain version compares every pair (|R| x |S| comparisons).
 * Index version asks a sorted index on the inner key instead (a TreeMap stands in for a B+ tree).
 * Rows are {key, payload}; a result row is {key, outerPayload, innerPayload}.
 */
public class NestedLoopJoin {
    static long comparisons;

    static List<int[]> plain(List<int[]> outer, List<int[]> inner) {
        List<int[]> out = new ArrayList<>();
        for (int[] r : outer)
            for (int[] s : inner) {
                comparisons++;
                if (r[0] == s[0]) out.add(new int[]{r[0], r[1], s[1]});
            }
        return out;
    }

    /** The index is built once (CREATE INDEX); each outer row then costs one descent plus its matches. */
    static TreeMap<Integer, List<int[]>> buildIndex(List<int[]> inner) {
        TreeMap<Integer, List<int[]>> idx = new TreeMap<>();
        for (int[] s : inner) idx.computeIfAbsent(s[0], x -> new ArrayList<>()).add(s);
        return idx;
    }

    static List<int[]> withIndex(List<int[]> outer, TreeMap<Integer, List<int[]>> idx) {
        List<int[]> out = new ArrayList<>();
        for (int[] r : outer) {
            List<int[]> hits = idx.get(r[0]);           // O(log n) descent
            if (hits != null) for (int[] s : hits) out.add(new int[]{r[0], r[1], s[1]});
        }
        return out;
    }

    static List<int[]> randomTable(Random rnd, int n, int keys) {
        List<int[]> t = new ArrayList<>();
        for (int i = 0; i < n; i++) t.add(new int[]{rnd.nextInt(keys), i});
        return t;
    }

    static List<String> canon(List<int[]> rows) {
        List<String> s = new ArrayList<>();
        for (int[] r : rows) s.add(Arrays.toString(r));
        Collections.sort(s);
        return s;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Random rnd = new Random(7);
        for (int trial = 0; trial < 200; trial++) {
            List<int[]> r = randomTable(rnd, rnd.nextInt(40), 1 + rnd.nextInt(15));
            List<int[]> s = randomTable(rnd, rnd.nextInt(40), 1 + rnd.nextInt(15));
            comparisons = 0;
            List<int[]> a = plain(r, s);
            assert comparisons == (long) r.size() * s.size() : "plain NL compares every pair";
            List<int[]> b = withIndex(r, buildIndex(s));
            assert canon(a).equals(canon(b)) : "index NL disagrees with plain NL";
        }
        // the classic disaster: 5,000 outer rows against a 5,000-row inner without an index
        comparisons = 0;
        plain(randomTable(rnd, 5_000, 1_000), randomTable(rnd, 5_000, 1_000));
        assert comparisons == 25_000_000L;
        System.out.println("NestedLoopJoin: OK (5,000 x 5,000 rows = " + comparisons + " comparisons without an index)");
    }
}
