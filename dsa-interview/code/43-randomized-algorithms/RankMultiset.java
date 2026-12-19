import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;

/**
 * A sorted multiset with rank queries, built on a split/merge treap with subtree sizes.
 * count(x) of values below x, k-th smallest, add, remove one copy: all O(log n) expected.
 * Used here for LeetCode 315 (count of smaller numbers after self).
 * Mirrors pages/43-randomized-algorithms.html#p-treap-rank.
 */
public class RankMultiset {

    static final class Node {
        final int key, pri;
        int size = 1;
        Node left, right;
        Node(int key, int pri) { this.key = key; this.pri = pri; }
    }

    private Node root;
    private final Random rnd;
    RankMultiset(Random rnd) { this.rnd = rnd; }

    private static int size(Node t) { return t == null ? 0 : t.size; }
    private static Node fix(Node t) { t.size = 1 + size(t.left) + size(t.right); return t; }

    // split(t, x) -> [keys < x, keys >= x]
    private static Node[] split(Node t, int x) {
        if (t == null) return new Node[]{null, null};
        if (t.key < x) {
            Node[] p = split(t.right, x);
            t.right = p[0];
            return new Node[]{fix(t), p[1]};
        } else {
            Node[] p = split(t.left, x);
            t.left = p[1];
            return new Node[]{p[0], fix(t)};
        }
    }

    // merge(a, b): every key in a is <= every key in b; the higher priority becomes the root
    private static Node merge(Node a, Node b) {
        if (a == null) return b;
        if (b == null) return a;
        if (a.pri > b.pri) { a.right = merge(a.right, b); return fix(a); }
        b.left = merge(a, b.left);
        return fix(b);
    }

    public void add(int x) {
        Node[] p = split(root, x);
        root = merge(merge(p[0], new Node(x, rnd.nextInt())), p[1]);
    }

    public boolean removeOne(int x) {
        Node[] lt = split(root, x);              // [< x], [>= x]
        Node[] eq = split(lt[1], x + 1);         // [== x], [> x]   (x + 1: keep x below MAX_VALUE)
        boolean found = eq[0] != null;
        Node mid = found ? merge(eq[0].left, eq[0].right) : null;   // drop one copy: the root of the == part
        root = merge(lt[0], merge(mid, eq[1]));
        return found;
    }

    /** How many stored values are strictly less than x. */
    public int countLess(int x) {
        int c = 0;
        for (Node t = root; t != null; ) {
            if (t.key < x) { c += size(t.left) + 1; t = t.right; } else t = t.left;
        }
        return c;
    }

    /** k-th smallest, 0-based. */
    public int kth(int k) {
        Node t = root;
        while (true) {
            int ls = size(t.left);
            if (k < ls) t = t.left;
            else if (k == ls) return t.key;
            else { k -= ls + 1; t = t.right; }
        }
    }

    public int size() { return size(root); }

    /** LeetCode 315: for each i, how many values to the right of i are smaller. */
    public static List<Integer> countSmaller(int[] nums) {
        RankMultiset seen = new RankMultiset(new Random(315));
        Integer[] out = new Integer[nums.length];
        for (int i = nums.length - 1; i >= 0; i--) {      // walk from the right
            out[i] = seen.countLess(nums[i]);
            seen.add(nums[i]);
        }
        return Arrays.asList(out);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        assert countSmaller(new int[]{5, 2, 6, 1}).equals(List.of(2, 1, 1, 0));
        assert countSmaller(new int[]{-1, -1}).equals(List.of(0, 0));
        Random r = new Random(11);
        RankMultiset m = new RankMultiset(new Random(3));
        List<Integer> model = new ArrayList<>();
        for (int step = 0; step < 6_000; step++) {
            int x = r.nextInt(200) - 100;
            if (r.nextInt(3) > 0) { m.add(x); model.add(x); }
            else assert m.removeOne(x) == model.remove(Integer.valueOf(x));
            model.sort(null);
            assert m.size() == model.size();
            int q = r.nextInt(220) - 110, less = 0;
            for (int v : model) if (v < q) less++;
            assert m.countLess(q) == less;
            if (!model.isEmpty()) { int k = r.nextInt(model.size()); assert m.kth(k) == model.get(k); }
        }
        int[] big = new int[200_000];
        for (int i = 0; i < big.length; i++) big[i] = i;   // sorted input: still fast
        List<Integer> res = countSmaller(big);
        assert res.get(199_999) == 0 && res.get(0) == 0;
        System.out.println("RankMultiset: OK");
    }
}
