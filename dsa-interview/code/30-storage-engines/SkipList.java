import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.TreeMap;

/**
 * Skip list: a sorted linked list with extra "express" lanes.
 * Each node gets a random height. Lane 0 links every node; each higher lane links about half of the lane below.
 */
public class SkipList {
    static final int MAX_LEVEL = 20;          // enough for about 2^20 = 1 million keys

    static final class Node {
        final int key; String val;
        final Node[] next;                    // next[i] = the next node in lane i
        Node(int key, String val, int height) { this.key = key; this.val = val; this.next = new Node[height]; }
    }

    private final Node head = new Node(Integer.MIN_VALUE, null, MAX_LEVEL);   // a sentinel taller than everything
    private final Random rnd;
    private int level = 1;                    // how many lanes are in use
    private int size = 0;
    long hops = 0;                            // steps taken by get(), for the test

    public SkipList(long seed) { this.rnd = new Random(seed); }

    /** Flip a coin until it lands tails: height 1 with chance 1/2, height 2 with 1/4, and so on. */
    private int randomHeight() {
        int h = 1;
        while (h < MAX_LEVEL && rnd.nextBoolean()) h++;
        return h;
    }

    public String get(int key) {
        Node x = head;
        for (int i = level - 1; i >= 0; i--) {                    // start in the top lane
            while (x.next[i] != null && x.next[i].key < key) { x = x.next[i]; hops++; }   // go right
            hops++;                                                // then drop one lane
        }
        x = x.next[0];
        return x != null && x.key == key ? x.val : null;
    }

    public void put(int key, String val) {
        Node[] update = new Node[MAX_LEVEL];   // update[i] = the last node before `key` in lane i
        Node x = head;
        for (int i = level - 1; i >= 0; i--) {
            while (x.next[i] != null && x.next[i].key < key) x = x.next[i];
            update[i] = x;
        }
        Node hit = x.next[0];
        if (hit != null && hit.key == key) { hit.val = val; return; }

        int h = randomHeight();
        for (int i = level; i < h; i++) update[i] = head;          // new lanes start at the head
        level = Math.max(level, h);
        Node n = new Node(key, val, h);
        for (int i = 0; i < h; i++) {                              // splice into each lane it reaches
            n.next[i] = update[i].next[i];
            update[i].next[i] = n;
        }
        size++;
    }

    public boolean remove(int key) {
        Node[] update = new Node[MAX_LEVEL];
        Node x = head;
        for (int i = level - 1; i >= 0; i--) {
            while (x.next[i] != null && x.next[i].key < key) x = x.next[i];
            update[i] = x;
        }
        Node hit = x.next[0];
        if (hit == null || hit.key != key) return false;
        for (int i = 0; i < hit.next.length; i++) update[i].next[i] = hit.next[i];   // unlink from every lane
        while (level > 1 && head.next[level - 1] == null) level--;
        size--;
        return true;
    }

    /** Lane 0 is a plain sorted linked list, so an in-order scan is a walk along it. */
    public List<Integer> keys() {
        List<Integer> out = new ArrayList<>();
        for (Node x = head.next[0]; x != null; x = x.next[0]) out.add(x.key);
        return out;
    }
    public int size() { return size; }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        SkipList s = new SkipList(30);
        TreeMap<Integer, String> truth = new TreeMap<>();
        Random rnd = new Random(7);
        int n = 100_000;
        for (int i = 0; i < n; i++) {
            int k = rnd.nextInt(1_000_000);
            s.put(k, "v" + i); truth.put(k, "v" + i);
        }
        assert s.size() == truth.size();
        assert s.keys().equals(new ArrayList<>(truth.keySet())) : "lane 0 must be sorted and complete";
        for (int k = 0; k < 1_000_000; k += 997) assert java.util.Objects.equals(s.get(k), truth.get(k)) : "get " + k;

        // Remove every third key and compare again.
        int c = 0;
        for (int k : new ArrayList<>(truth.keySet())) if (c++ % 3 == 0) { assert s.remove(k); truth.remove(k); }
        assert !s.remove(-5) : "removing a missing key reports false";
        assert s.keys().equals(new ArrayList<>(truth.keySet()));

        // Expected search cost is about 2 * log2(n) steps. Allow up to 4 * log2(n) on average.
        s.hops = 0;
        int probes = 10_000;
        for (int i = 0; i < probes; i++) s.get(rnd.nextInt(1_000_000));
        double avg = (double) s.hops / probes, log2n = Math.log(s.size()) / Math.log(2);
        assert avg < 4 * log2n : "average " + avg + " steps is not logarithmic (log2 n = " + log2n + ")";
        assert avg > log2n / 2 : "suspiciously few steps: " + avg;

        System.out.printf("SkipList: OK (%d keys, %.1f steps per search, log2 n = %.1f)%n", s.size(), avg, log2n);
    }
}
