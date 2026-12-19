import java.util.Random;

public class LazySegmentTree {

    // Range ADD and range SUM, both O(log n).
    // tree[node] = sum of its segment, correct once every tag ABOVE it is applied.
    // lazy[node] = an add still owed to both children (not yet passed down).
    private final long[] tree, lazy;
    private final int n;

    public LazySegmentTree(int[] nums) {
        n = nums.length;
        tree = new long[4 * n];
        lazy = new long[4 * n];
        build(0, 0, n - 1, nums);
    }

    private void build(int node, int lo, int hi, int[] nums) {
        if (lo == hi) { tree[node] = nums[lo]; return; }
        int mid = (lo + hi) >>> 1;
        build(2 * node + 1, lo, mid, nums);
        build(2 * node + 2, mid + 1, hi, nums);
        tree[node] = tree[2 * node + 1] + tree[2 * node + 2];
    }

    // Add v to every element under node: fix its sum now, owe the rest.
    private void apply(int node, int lo, int hi, long v) {
        tree[node] += v * (hi - lo + 1);
        if (lo != hi) lazy[node] += v;              // leaves have no children to owe
    }

    // Pass this node's tag one level down before looking inside it.
    private void push(int node, int lo, int hi) {
        if (lazy[node] == 0) return;
        int mid = (lo + hi) >>> 1;
        apply(2 * node + 1, lo, mid, lazy[node]);
        apply(2 * node + 2, mid + 1, hi, lazy[node]);
        lazy[node] = 0;
    }

    public void add(int l, int r, long v) { add(0, 0, n - 1, l, r, v); }

    private void add(int node, int lo, int hi, int l, int r, long v) {
        if (r < lo || hi < l) return;                // no overlap
        if (l <= lo && hi <= r) {                    // fully covered: tag and stop
            apply(node, lo, hi, v);
            return;
        }
        push(node, lo, hi);                          // partial: settle the debt first
        int mid = (lo + hi) >>> 1;
        add(2 * node + 1, lo, mid, l, r, v);
        add(2 * node + 2, mid + 1, hi, l, r, v);
        tree[node] = tree[2 * node + 1] + tree[2 * node + 2];
    }

    public long sum(int l, int r) { return sum(0, 0, n - 1, l, r); }

    private long sum(int node, int lo, int hi, int l, int r) {
        if (r < lo || hi < l) return 0;
        if (l <= lo && hi <= r) return tree[node];
        push(node, lo, hi);
        int mid = (lo + hi) >>> 1;
        return sum(2 * node + 1, lo, mid, l, r) + sum(2 * node + 2, mid + 1, hi, l, r);
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        LazySegmentTree st = new LazySegmentTree(new int[]{3, 1, 4, 1, 5, 9, 2, 6});
        assert st.sum(0, 7) == 31;
        st.add(2, 5, 10);                        // [3, 1, 14, 11, 15, 19, 2, 6]
        assert st.sum(0, 7) == 71;
        assert st.sum(3, 3) == 11;
        assert st.sum(4, 6) == 36;
        st.add(0, 3, -1);                        // [2, 0, 13, 10, 15, 19, 2, 6]
        assert st.sum(0, 1) == 2;
        assert st.sum(2, 4) == 38;

        // Randomized check against a plain array.
        Random rnd = new Random(24);
        for (int trial = 0; trial < 50; trial++) {
            int n = 1 + rnd.nextInt(40);
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = rnd.nextInt(100);
            long[] ref = new long[n];
            for (int i = 0; i < n; i++) ref[i] = a[i];
            LazySegmentTree t = new LazySegmentTree(a);
            for (int op = 0; op < 200; op++) {
                int l = rnd.nextInt(n), r = rnd.nextInt(n);
                if (l > r) { int x = l; l = r; r = x; }
                if (rnd.nextBoolean()) {
                    long v = rnd.nextInt(21) - 10;
                    t.add(l, r, v);
                    for (int i = l; i <= r; i++) ref[i] += v;
                } else {
                    long want = 0;
                    for (int i = l; i <= r; i++) want += ref[i];
                    assert t.sum(l, r) == want : "sum(" + l + "," + r + ")";
                }
            }
        }
        System.out.println("LazySegmentTree: OK");
    }
}
