import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Myers diff: the shortest list of deletions and insertions that turns a into b.
 * Greedy form from the 1986 paper: for d = 0, 1, 2 ... edits, record how far
 * along each diagonal k = x - y you can get. Time O((n + m) * d).
 */
public class MyersDiff {

    /** Lines of the script: "  x" keep, "- x" delete from a, "+ x" insert from b. */
    public static List<String> diff(String[] a, String[] b) {
        int n = a.length, m = b.length, max = n + m, off = max + 1;
        int[] v = new int[2 * max + 3];          // v[off + k] = furthest x reached on diagonal k
        List<int[]> trace = new ArrayList<>();   // a copy of v before each round, for walking back
        for (int d = 0; d <= max; d++) {
            trace.add(v.clone());
            for (int k = -d; k <= d; k += 2) {
                int x;
                if (k == -d || (k != d && v[off + k - 1] < v[off + k + 1])) {
                    x = v[off + k + 1];          // step down from diagonal k + 1: insert b[y]
                } else {
                    x = v[off + k - 1] + 1;      // step right from diagonal k - 1: delete a[x]
                }
                int y = x - k;
                while (x < n && y < m && a[x].equals(b[y])) { x++; y++; }   // free diagonal run
                v[off + k] = x;
                if (x >= n && y >= m) return backtrack(a, b, trace, d, off);
            }
        }
        throw new IllegalStateException("unreachable: d = n + m always succeeds");
    }

    /** Walk from (n, m) back to (0, 0), one round at a time, and emit the script. */
    private static List<String> backtrack(String[] a, String[] b, List<int[]> trace, int dEnd, int off) {
        List<String> out = new ArrayList<>();
        int x = a.length, y = b.length;
        for (int d = dEnd; d > 0; d--) {
            int[] v = trace.get(d);
            int k = x - y;
            boolean down = k == -d || (k != d && v[off + k - 1] < v[off + k + 1]);
            int prevK = down ? k + 1 : k - 1;
            int prevX = v[off + prevK], prevY = prevX - prevK;
            while (x > prevX && y > prevY) { x--; y--; out.add("  " + a[x]); }   // undo the diagonal run
            if (down) { y--; out.add("+ " + b[y]); } else { x--; out.add("- " + a[x]); }
        }
        while (x > 0 && y > 0) { x--; y--; out.add("  " + a[x]); }               // round 0 is all diagonal
        Collections.reverse(out);
        return out;
    }

    public static int edits(List<String> script) {
        int e = 0;
        for (String s : script) if (s.charAt(0) != ' ') e++;
        return e;
    }

    // ---- self-check ----
    private static String[] chars(String s) { return s.isEmpty() ? new String[0] : s.split(""); }

    private static int lcs(String[] a, String[] b) {
        int[][] dp = new int[a.length + 1][b.length + 1];
        for (int i = 1; i <= a.length; i++)
            for (int j = 1; j <= b.length; j++)
                dp[i][j] = a[i - 1].equals(b[j - 1]) ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
        return dp[a.length][b.length];
    }

    private static void check(String sa, String sb) {
        String[] a = chars(sa), b = chars(sb);
        List<String> script = diff(a, b);
        StringBuilder oldSide = new StringBuilder(), newSide = new StringBuilder();
        for (String s : script) {
            if (s.charAt(0) != '+') oldSide.append(s.substring(2));
            if (s.charAt(0) != '-') newSide.append(s.substring(2));
        }
        assert oldSide.toString().equals(sa) : "script must contain all of a, in order";
        assert newSide.toString().equals(sb) : "script must produce b";
        int shortest = a.length + b.length - 2 * lcs(a, b);      // every line outside the LCS is one edit
        assert edits(script) == shortest : sa + " -> " + sb + ": " + edits(script) + " edits, shortest is " + shortest;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        List<String> s = diff(chars("ABCABBA"), chars("CBABAC"));   // the example from Myers' paper
        assert edits(s) == 5 : s;
        check("", ""); check("", "abc"); check("abc", ""); check("abc", "abc");
        check("ABCABBA", "CBABAC"); check("kitten", "sitting"); check("xaxbxc", "abc");
        java.util.Random rnd = new java.util.Random(35);
        for (int t = 0; t < 2000; t++) {
            StringBuilder x = new StringBuilder(), y = new StringBuilder();
            for (int i = rnd.nextInt(12); i > 0; i--) x.append((char) ('a' + rnd.nextInt(3)));
            for (int i = rnd.nextInt(12); i > 0; i--) y.append((char) ('a' + rnd.nextInt(3)));
            check(x.toString(), y.toString());
        }
        List<String> lines = diff(new String[] {"int a = 1;", "int b = 2;", "return a;"},
                                  new String[] {"int a = 1;", "int c = 3;", "return a;"});
        assert lines.equals(List.of("  int a = 1;", "- int b = 2;", "+ int c = 3;", "  return a;")) : lines;
        System.out.println("MyersDiff: OK (ABCABBA -> CBABAC in " + edits(s) + " edits: " + s + ")");
    }
}
