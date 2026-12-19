import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;
import java.util.TreeMap;

/**
 * B+ tree: every node is one "page" holding many sorted keys.
 * Inner nodes only route. All values live in the leaves, and the leaves are chained left to right.
 * order = the most children an inner node may have, so every node holds at most order - 1 keys.
 */
public class BPlusTree {
    static final class Node {
        final boolean leaf;
        final List<Integer> keys = new ArrayList<>();
        final List<String> vals = new ArrayList<>();   // leaf only: vals.get(i) belongs to keys.get(i)
        final List<Node> kids = new ArrayList<>();     // inner only: always keys.size() + 1 children
        Node next;                                     // leaf only: the leaf to the right
        Node(boolean leaf) { this.leaf = leaf; }
    }
    /** What a full node hands to its parent: a separator key and the new right-hand node. */
    record Split(int sep, Node right) {}

    private final int order;
    private Node root = new Node(true);
    private int height = 1, size = 0;

    public BPlusTree(int order) { this.order = order; }

    /** Which child to follow: skip every separator that is <= key. */
    private static int childIndex(Node n, int key) {
        int i = 0;
        while (i < n.keys.size() && key >= n.keys.get(i)) i++;
        return i;
    }
    private Node findLeaf(int key) {
        Node n = root;
        while (!n.leaf) n = n.kids.get(childIndex(n, key));   // one page read per level
        return n;
    }

    public String get(int key) {
        Node leaf = findLeaf(key);
        int i = Collections.binarySearch(leaf.keys, key);
        return i >= 0 ? leaf.vals.get(i) : null;
    }

    public void put(int key, String val) {
        Split s = insert(root, key, val);
        if (s == null) return;
        Node r = new Node(false);            // the root itself split: the tree grows at the top
        r.keys.add(s.sep); r.kids.add(root); r.kids.add(s.right);
        root = r; height++;
    }
    private Split insert(Node n, int key, String val) {
        if (n.leaf) {
            int i = Collections.binarySearch(n.keys, key);
            if (i >= 0) { n.vals.set(i, val); return null; }          // key exists: overwrite
            i = -i - 1;
            n.keys.add(i, key); n.vals.add(i, val); size++;
            return n.keys.size() < order ? null : splitLeaf(n);
        }
        int ci = childIndex(n, key);
        Split s = insert(n.kids.get(ci), key, val);
        if (s == null) return null;
        n.keys.add(ci, s.sep); n.kids.add(ci + 1, s.right);           // the child split: adopt its new sibling
        return n.keys.size() < order ? null : splitInner(n);
    }
    private Split splitLeaf(Node n) {
        int mid = n.keys.size() / 2;
        Node right = new Node(true);
        right.keys.addAll(n.keys.subList(mid, n.keys.size())); n.keys.subList(mid, n.keys.size()).clear();
        right.vals.addAll(n.vals.subList(mid, n.vals.size())); n.vals.subList(mid, n.vals.size()).clear();
        right.next = n.next; n.next = right;                          // keep the leaf chain intact
        return new Split(right.keys.get(0), right);                   // COPY the first right key up
    }
    private Split splitInner(Node n) {
        int mid = n.keys.size() / 2;
        int sep = n.keys.get(mid);                                    // MOVE the middle key up
        Node right = new Node(false);
        right.keys.addAll(n.keys.subList(mid + 1, n.keys.size())); n.keys.subList(mid, n.keys.size()).clear();
        right.kids.addAll(n.kids.subList(mid + 1, n.kids.size())); n.kids.subList(mid + 1, n.kids.size()).clear();
        return new Split(sep, right);
    }

    /** All keys in [lo, hi], in order: one descent, then a walk along the leaf chain. */
    public List<Integer> range(int lo, int hi) {
        List<Integer> out = new ArrayList<>();
        for (Node leaf = findLeaf(lo); leaf != null; leaf = leaf.next)
            for (int k : leaf.keys) {
                if (k > hi) return out;
                if (k >= lo) out.add(k);
            }
        return out;
    }

    public int height() { return height; }
    public int size() { return size; }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. A tiny tree whose shape can be checked by hand (order 4: at most 3 keys per node).
        BPlusTree t = new BPlusTree(4);
        for (int k : new int[] {10, 20, 30}) t.put(k, "v" + k);
        assert t.height() == 1 : "3 keys fit in one leaf";
        t.put(40, "v40");
        assert t.height() == 2 : "the 4th key splits the root leaf";
        assert t.root.keys.equals(List.of(30)) : "separator copied up: " + t.root.keys;
        assert t.get(30).equals("v30") && t.get(35) == null;
        assert t.range(15, 35).equals(List.of(20, 30));

        // 2. Random inserts against TreeMap, for several orders.
        for (int order : new int[] {3, 4, 5, 64}) {
            BPlusTree b = new BPlusTree(order);
            TreeMap<Integer, String> truth = new TreeMap<>();
            Random rnd = new Random(30);
            for (int i = 0; i < 20_000; i++) {
                int k = rnd.nextInt(50_000);
                b.put(k, "v" + i); truth.put(k, "v" + i);
            }
            assert b.size() == truth.size();
            for (int k = 0; k < 50_000; k += 7) assert java.util.Objects.equals(b.get(k), truth.get(k)) : "get " + k;
            assert b.range(0, 50_000).equals(new ArrayList<>(truth.keySet())) : "full scan must be sorted and complete";
            assert b.range(1000, 2000).equals(new ArrayList<>(truth.subMap(1000, true, 2000, true).keySet()));
            // Every node except the root keeps at least about half its slots, so each level
            // multiplies the reachable keys by at least minFanout.
            int minFanout = (order + 1) / 2;
            int bound = (int) Math.ceil(Math.log(truth.size()) / Math.log(minFanout)) + 1;
            assert b.height() <= bound : "order " + order + ": height " + b.height() + " > " + bound;
        }

        // 3. Wide nodes keep the tree shallow: one million keys in order 128.
        BPlusTree wide = new BPlusTree(128);
        for (int k = 0; k < 1_000_000; k++) wide.put(k, "");
        assert wide.height() <= 4 : "height " + wide.height();
        assert wide.range(999_990, 2_000_000).size() == 10;

        System.out.println("BPlusTree: OK (1,000,000 keys, order 128, height " + wide.height() + ")");
    }
}
