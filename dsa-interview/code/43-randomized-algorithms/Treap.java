import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.TreeSet;

/**
 * A treap: a binary search tree by key and a max-heap by random priority.
 * Insert and delete with rotations. Mirrors pages/43-randomized-algorithms.html#treap.
 */
public class Treap {

    static final class Node {
        final int key, pri;
        Node left, right;
        Node(int key, int pri) { this.key = key; this.pri = pri; }
    }

    private Node root;
    private final Random rnd;

    Treap(Random rnd) { this.rnd = rnd; }

    // Turn  p        into    x
    //      / \              / \
    //     x   C            A   p
    //    / \                  / \
    //   A   B                B   C
    private static Node rotateRight(Node p) { Node x = p.left; p.left = x.right; x.right = p; return x; }
    private static Node rotateLeft(Node p)  { Node x = p.right; p.right = x.left; x.left = p; return x; }

    public void insert(int key) { root = insert(root, key); }

    private Node insert(Node t, int key) {
        if (t == null) return new Node(key, rnd.nextInt());     // new leaf, random priority
        if (key < t.key) {
            t.left = insert(t.left, key);
            if (t.left.pri > t.pri) t = rotateRight(t);         // child outranks parent: lift it
        } else if (key > t.key) {
            t.right = insert(t.right, key);
            if (t.right.pri > t.pri) t = rotateLeft(t);
        }
        return t;                                               // equal key: already present
    }

    public void delete(int key) { root = delete(root, key); }

    private Node delete(Node t, int key) {
        if (t == null) return null;
        if (key < t.key) t.left = delete(t.left, key);
        else if (key > t.key) t.right = delete(t.right, key);
        else {
            if (t.left == null) return t.right;                 // zero or one child: splice out
            if (t.right == null) return t.left;
            // two children: rotate the higher-priority child up, then keep sinking the key
            if (t.left.pri > t.right.pri) { t = rotateRight(t); t.right = delete(t.right, key); }
            else { t = rotateLeft(t); t.left = delete(t.left, key); }
        }
        return t;
    }

    public boolean contains(int key) {
        Node t = root;
        while (t != null) { if (key == t.key) return true; t = key < t.key ? t.left : t.right; }
        return false;
    }

    int depth() { return depth(root); }
    private static int depth(Node t) { return t == null ? 0 : 1 + Math.max(depth(t.left), depth(t.right)); }

    // checks both rules: keys in order, priorities never higher than the parent's
    private static boolean valid(Node t, long lo, long hi, long maxPri) {
        if (t == null) return true;
        return t.key > lo && t.key < hi && t.pri <= maxPri
            && valid(t.left, lo, t.key, t.pri) && valid(t.right, t.key, hi, t.pri);
    }
    private static void inorder(Node t, List<Integer> out) { if (t != null) { inorder(t.left, out); out.add(t.key); inorder(t.right, out); } }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Treap t = new Treap(new Random(43));
        TreeSet<Integer> model = new TreeSet<>();
        Random r = new Random(7);
        for (int step = 0; step < 20_000; step++) {
            int k = r.nextInt(2_000);
            if (r.nextInt(3) > 0) { t.insert(k); model.add(k); } else { t.delete(k); model.remove(k); }
        }
        assert valid(t.root, Long.MIN_VALUE, Long.MAX_VALUE, Long.MAX_VALUE);
        List<Integer> keys = new ArrayList<>();
        inorder(t.root, keys);
        assert keys.equals(new ArrayList<>(model));
        for (int k = 0; k < 2_000; k++) assert t.contains(k) == model.contains(k);

        // sorted insertion: a plain BST would be a 100,000-deep chain
        Treap s = new Treap(new Random(1));
        for (int k = 0; k < 100_000; k++) s.insert(k);
        int d = s.depth();
        assert d < 60 : "depth " + d;                // log2(100000) is about 17; expected depth about 2 ln n
        System.out.println("Treap: OK, depth after 100,000 sorted inserts = " + d);
    }
}
