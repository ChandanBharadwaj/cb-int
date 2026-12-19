import java.util.*;

/**
 * Merge join: both inputs sorted on the key, two cursors walk forward together.
 * Equal keys on both sides form groups; every pair inside a group is a result row.
 * (PostgreSQL re-reads the inner group with mark / restore; here we remember its start index.)
 */
public class MergeJoin {
    static List<int[]> join(List<int[]> r, List<int[]> s) {       // both sorted by row[0]
        List<int[]> out = new ArrayList<>();
        int i = 0, j = 0;
        while (i < r.size() && j < s.size()) {
            int a = r.get(i)[0], b = s.get(j)[0];
            if (a < b) i++;                                // r is behind: advance it
            else if (a > b) j++;                           // s is behind: advance it
            else {
                int mark = j;                              // start of the inner group with key a
                while (i < r.size() && r.get(i)[0] == a) {
                    for (j = mark; j < s.size() && s.get(j)[0] == a; j++)
                        out.add(new int[]{a, r.get(i)[1], s.get(j)[1]});
                    i++;
                }
                // j now points just past the inner group
            }
        }
        return out;
    }

    static List<int[]> sortedCopy(List<int[]> t) {
        List<int[]> c = new ArrayList<>(t);
        c.sort(Comparator.comparingInt((int[] x) -> x[0]).thenComparingInt(x -> x[1]));
        return c;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Random rnd = new Random(11);
        for (int trial = 0; trial < 300; trial++) {
            List<int[]> r = new ArrayList<>(), s = new ArrayList<>();
            int keys = 1 + rnd.nextInt(12);
            for (int i = rnd.nextInt(30); i > 0; i--) r.add(new int[]{rnd.nextInt(keys), r.size()});
            for (int i = rnd.nextInt(30); i > 0; i--) s.add(new int[]{rnd.nextInt(keys), 100 + s.size()});
            List<int[]> got = join(sortedCopy(r), sortedCopy(s));
            List<String> want = NestedLoopJoinRef.brute(r, s), have = new ArrayList<>();
            for (int[] x : got) have.add(Arrays.toString(x));
            Collections.sort(have);
            assert have.equals(want) : "merge join wrong on trial " + trial;
        }
        System.out.println("MergeJoin: OK (300 random inputs with duplicate keys match the brute force)");
    }

    /** Brute force reference, copied in so the file stands alone. */
    static final class NestedLoopJoinRef {
        static List<String> brute(List<int[]> r, List<int[]> s) {
            List<String> out = new ArrayList<>();
            for (int[] a : r) for (int[] b : s) if (a[0] == b[0]) out.add(Arrays.toString(new int[]{a[0], a[1], b[1]}));
            Collections.sort(out);
            return out;
        }
    }
}
