import java.util.*;

/**
 * Square-root decomposition with block tags: add v to a range, and sum a range, both O(sqrt n).
 * Mirrors pages/45-advanced-range-queries.html#sqrt.
 */
public class SqrtArray {

    //<page>
    static class Blocks {
        final int n, B;
        final long[] a;     // the cells (without the tag of their block)
        final long[] sum;   // sum[b]: true total of block b, tag included
        final long[] tag;   // tag[b]: added to every cell of block b, not yet in a[]

        Blocks(long[] init) {
            n = init.length;
            B = Math.max(1, (int) Math.sqrt(n));
            int blocks = (n + B - 1) / B;
            a = init.clone(); sum = new long[blocks]; tag = new long[blocks];
            for (int i = 0; i < n; i++) sum[i / B] += a[i];
        }

        void add(int l, int r, long v) {              // a[l..r] += v
            int bl = l / B, br = r / B;
            if (bl == br) {                           // inside one block: cell by cell
                for (int i = l; i <= r; i++) a[i] += v;
                sum[bl] += v * (r - l + 1);
                return;
            }
            for (int i = l; i < (bl + 1) * B; i++) a[i] += v;   // left part
            sum[bl] += v * ((bl + 1) * B - l);
            for (int b = bl + 1; b < br; b++) {       // full blocks: O(1) each
                tag[b] += v;
                sum[b] += v * B;
            }
            for (int i = br * B; i <= r; i++) a[i] += v;        // right part
            sum[br] += v * (r - br * B + 1);
        }

        long query(int l, int r) {                    // a[l] + ... + a[r]
            long s = 0;
            int bl = l / B, br = r / B;
            if (bl == br) {
                for (int i = l; i <= r; i++) s += a[i] + tag[bl];
                return s;
            }
            for (int i = l; i < (bl + 1) * B; i++) s += a[i] + tag[bl];
            for (int b = bl + 1; b < br; b++) s += sum[b];
            for (int i = br * B; i <= r; i++) s += a[i] + tag[br];
            return s;
        }

        long get(int i) { return a[i] + tag[i / B]; }

        void set(int i, long x) { add(i, i, x - get(i)); }
    }
    //</page>

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Blocks s = new Blocks(new long[]{5, 2, 7, 1, 3, 8, 4, 6, 2});
        assert s.B == 3;
        assert s.query(0, 8) == 38;
        assert s.query(1, 6) == 25;
        s.add(1, 7, 10);
        assert s.query(1, 6) == 85;
        assert s.get(4) == 13 && s.get(0) == 5;
        s.set(4, 0);
        assert s.query(3, 5) == 11 + 0 + 18;

        Random rnd = new Random(45);
        for (int t = 0; t < 300; t++) {
            int n = 1 + rnd.nextInt(40);
            long[] ref = new long[n];
            for (int i = 0; i < n; i++) ref[i] = rnd.nextInt(21) - 10;
            Blocks b = new Blocks(ref);
            for (int op = 0; op < 60; op++) {
                int l = rnd.nextInt(n), r = rnd.nextInt(n);
                if (l > r) { int x = l; l = r; r = x; }
                int kind = rnd.nextInt(3);
                if (kind == 0) {
                    long v = rnd.nextInt(11) - 5;
                    b.add(l, r, v);
                    for (int i = l; i <= r; i++) ref[i] += v;
                } else if (kind == 1) {
                    long x = rnd.nextInt(50);
                    b.set(l, x); ref[l] = x;
                } else {
                    long want = 0;
                    for (int i = l; i <= r; i++) want += ref[i];
                    assert b.query(l, r) == want : "query " + l + ".." + r;
                }
            }
        }
        System.out.println("SqrtArray ok");
    }
}
