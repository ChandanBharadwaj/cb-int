import java.util.Map;
import java.util.TreeMap;

/**
 * Counts, exactly, how often each order comes out of the naive "swap every position with any
 * position" shuffle, by trying all n^n sequences of draws. Fisher-Yates is checked the same way.
 * Mirrors pages/43-randomized-algorithms.html#shuffle.
 */
public class NaiveShuffleBias {

    static Map<String, Integer> naive(int n) {
        Map<String, Integer> c = new TreeMap<>();
        int total = (int) Math.pow(n, n);
        for (int code = 0; code < total; code++) {
            char[] a = "ABCDEFG".substring(0, n).toCharArray();
            int x = code;
            for (int i = 0; i < n; i++) {
                int j = x % n; x /= n;                // the i-th draw: any of n positions
                char t = a[i]; a[i] = a[j]; a[j] = t;
            }
            c.merge(new String(a), 1, Integer::sum);
        }
        return c;
    }

    static Map<String, Integer> fisherYates(int n) {
        Map<String, Integer> c = new TreeMap<>();
        int total = 1;
        for (int i = 2; i <= n; i++) total *= i;     // n * (n-1) * ... * 2 draw sequences
        for (int code = 0; code < total; code++) {
            char[] a = "ABCDEFG".substring(0, n).toCharArray();
            int x = code;
            for (int i = n - 1; i > 0; i--) {
                int j = x % (i + 1); x /= (i + 1);    // the draw for cell i: one of 0..i
                char t = a[i]; a[i] = a[j]; a[j] = t;
            }
            c.merge(new String(a), 1, Integer::sum);
        }
        return c;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Map<String, Integer> n3 = naive(3);
        assert n3.size() == 6;
        assert n3.get("ABC") == 4 && n3.get("ACB") == 5 && n3.get("BAC") == 5;
        assert n3.get("BCA") == 5 && n3.get("CAB") == 4 && n3.get("CBA") == 4;
        Map<String, Integer> n4 = naive(4);
        int min = n4.values().stream().min(Integer::compare).get();
        int max = n4.values().stream().max(Integer::compare).get();
        assert n4.size() == 24 && min == 8 && max == 15;   // out of 256: some orders nearly twice as likely
        for (int n = 2; n <= 6; n++)
            for (int c : fisherYates(n).values()) assert c == 1;   // every order exactly once
        System.out.println("NaiveShuffleBias: OK n=3 " + n3);
    }
}
