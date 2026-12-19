import java.util.*;

/** Line-based three-way merge (diff3): take each side's change, report a conflict when both changed the same lines. */
public class ThreeWayMerge {
    /** map[i] = index in b of base line i in one longest common subsequence, or -1. */
    static int[] lcsMap(List<String> a, List<String> b) {
        int n = a.size(), m = b.size();
        int[][] L = new int[n + 1][m + 1];
        for (int i = n - 1; i >= 0; i--)
            for (int j = m - 1; j >= 0; j--)
                L[i][j] = a.get(i).equals(b.get(j)) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
        int[] map = new int[n];
        Arrays.fill(map, -1);
        for (int i = 0, j = 0; i < n && j < m; ) {
            if (a.get(i).equals(b.get(j))) map[i++] = j++;
            else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
        }
        return map;
    }

    record Result(List<String> lines, int conflicts) {}

    static Result merge(List<String> base, List<String> ours, List<String> theirs) {
        int[] mo = lcsMap(base, ours), mt = lcsMap(base, theirs);
        List<String> out = new ArrayList<>();
        int conflicts = 0, i = 0, j = 0, k = 0;
        while (true) {
            if (i < base.size() && mo[i] == j && mt[i] == k) { out.add(base.get(i)); i++; j++; k++; continue; }
            int n = i;                                   // next base line kept by both sides
            while (n < base.size() && (mo[n] < 0 || mt[n] < 0)) n++;
            int j2 = n < base.size() ? mo[n] : ours.size(), k2 = n < base.size() ? mt[n] : theirs.size();
            List<String> o = base.subList(i, n), a = ours.subList(j, j2), b = theirs.subList(k, k2);
            if (a.equals(o)) out.addAll(b);              // only theirs changed this region
            else if (b.equals(o) || a.equals(b)) out.addAll(a);   // only ours, or both the same way
            else {
                conflicts++;
                out.add("<<<<<<< ours"); out.addAll(a);
                out.add("||||||| base"); out.addAll(o);
                out.add("======="); out.addAll(b);
                out.add(">>>>>>> theirs");
            }
            if (n >= base.size()) break;
            i = n; j = j2; k = k2;
        }
        return new Result(out, conflicts);
    }

    static List<String> L(String s) { return s.isEmpty() ? List.of() : List.of(s.split("\n")); }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        List<String> base = L("port=8080\npool=10\nttl=60\nlog=INFO");
        // changes in different lines merge cleanly
        Result r1 = merge(base, L("port=8081\npool=10\nttl=60\nlog=INFO"), L("port=8080\npool=10\nttl=60\nlog=DEBUG\nx=1"));
        assert r1.conflicts() == 0 && r1.lines().equals(L("port=8081\npool=10\nttl=60\nlog=DEBUG\nx=1")) : r1;
        // both change the same line differently: one conflict hunk, with the base shown
        Result r2 = merge(base, L("port=8080\npool=20\nttl=60\nlog=INFO"), L("port=8080\npool=15\nttl=60\nlog=INFO"));
        assert r2.conflicts() == 1;
        assert r2.lines().equals(L("port=8080\n<<<<<<< ours\npool=20\n||||||| base\npool=10\n=======\npool=15\n>>>>>>> theirs\nttl=60\nlog=INFO")) : r2;
        // both make the same change: no conflict
        Result r3 = merge(base, L("port=9000\npool=10\nttl=60\nlog=INFO"), L("port=9000\npool=10\nttl=60\nlog=INFO"));
        assert r3.conflicts() == 0 && r3.lines().get(0).equals("port=9000");
        // one side deletes a line, the other leaves it: the delete wins
        Result r4 = merge(base, L("port=8080\npool=10\nlog=INFO"), base);
        assert r4.conflicts() == 0 && r4.lines().equals(L("port=8080\npool=10\nlog=INFO"));
        // one side deletes a line the other edits: conflict
        Result r5 = merge(base, L("port=8080\npool=10\nlog=INFO"), L("port=8080\npool=10\nttl=30\nlog=INFO"));
        assert r5.conflicts() == 1;
        // without a base, "one side added a line" and "the other deleted it" look the same: this is why diff3 needs one
        Result r6 = merge(L(""), L("a"), L(""));
        assert r6.lines().equals(L("a"));
        System.out.println("ThreeWayMerge: 6 cases pass");
    }
}
