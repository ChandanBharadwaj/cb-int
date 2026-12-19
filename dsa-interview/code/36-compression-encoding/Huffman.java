import java.util.HashMap;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.TreeMap;

/**
 * Huffman coding: frequent symbols get short bit strings, rare symbols get long ones,
 * and no code is the start of another, so the bits can be read back without separators.
 * Bits are kept as a String of '0' and '1' so the result can be printed and checked by eye.
 * A real encoder packs them eight to a byte.
 */
public class Huffman {
    /** A leaf holds a symbol. An inner node holds two children. weight = how often it occurs. */
    private static final class Node {
        final char symbol; final int weight; final int order; final Node left, right;
        Node(char symbol, int weight, int order) { this.symbol = symbol; this.weight = weight; this.order = order; left = right = null; }
        Node(Node left, Node right, int order) { symbol = 0; weight = left.weight + right.weight; this.order = order; this.left = left; this.right = right; }
        boolean isLeaf() { return left == null; }
    }

    private final Node root;
    private final Map<Character, String> codes = new TreeMap<>();

    /** Build the code for the symbols of this text. */
    public Huffman(String text) {
        if (text.isEmpty()) throw new IllegalArgumentException("nothing to encode");
        Map<Character, Integer> count = new TreeMap<>();
        for (char c : text.toCharArray()) count.merge(c, 1, Integer::sum);

        // Smallest weight first. Ties: the node made earlier wins, so the result is repeatable.
        PriorityQueue<Node> heap = new PriorityQueue<>((a, b) -> a.weight != b.weight ? a.weight - b.weight : a.order - b.order);
        int order = 0;
        for (Map.Entry<Character, Integer> e : count.entrySet()) heap.add(new Node(e.getKey(), e.getValue(), order++));

        while (heap.size() > 1) {                 // n - 1 merges, each O(log n)
            Node a = heap.poll(), b = heap.poll();  // the two rarest things left
            heap.add(new Node(a, b, order++));      // become one node; its weight is their sum
        }
        root = heap.poll();
        assign(root, "");
    }

    /** Walk the tree: going left appends 0, going right appends 1. A leaf's path is its code. */
    private void assign(Node n, String path) {
        if (n.isLeaf()) { codes.put(n.symbol, path.isEmpty() ? "0" : path); return; }  // one-symbol text still needs 1 bit
        assign(n.left, path + "0");
        assign(n.right, path + "1");
    }

    public Map<Character, String> codes() { return codes; }

    public String encode(String text) {
        StringBuilder bits = new StringBuilder();
        for (char c : text.toCharArray()) bits.append(codes.get(c));
        return bits.toString();
    }

    /** Start at the root, follow one bit at a time, and emit a symbol each time a leaf is reached. */
    public String decode(String bits) {
        StringBuilder out = new StringBuilder();
        Node n = root;
        for (int i = 0; i < bits.length(); i++) {
            if (!n.isLeaf()) n = bits.charAt(i) == '0' ? n.left : n.right;
            if (n.isLeaf()) { out.append(n.symbol); n = root; }
        }
        return out.toString();
    }

    /** Shannon entropy in bits per symbol: the sum over symbols of p * log2(1 / p). */
    static double entropy(String text) {
        Map<Character, Integer> count = new HashMap<>();
        for (char c : text.toCharArray()) count.merge(c, 1, Integer::sum);
        double h = 0;
        for (int c : count.values()) { double p = (double) c / text.length(); h += p * (Math.log(1 / p) / Math.log(2)); }
        return h;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        String text = "abracadabra";
        Huffman h = new Huffman(text);
        String bits = h.encode(text);
        assert h.codes().get('a').length() == 1 : "the most common symbol gets the shortest code";
        assert bits.length() == 23 : "abracadabra needs 23 bits, got " + bits.length();
        assert h.decode(bits).equals(text) : "round trip failed";

        // No code is a prefix of another, otherwise decoding would be ambiguous.
        for (String a : h.codes().values()) for (String b : h.codes().values()) assert a.equals(b) || !b.startsWith(a) : a + " is a prefix of " + b;

        // Huffman is never below the entropy and less than 1 bit per symbol above it.
        for (String s : new String[] { text, "she sells sea shells", "mississippi river", "aaaaaaaaab", "the quick brown fox jumps over the lazy dog" }) {
            Huffman hs = new Huffman(s);
            double perSymbol = (double) hs.encode(s).length() / s.length(), ent = entropy(s);
            assert perSymbol >= ent - 1e-9 && perSymbol < ent + 1 : s + ": " + perSymbol + " vs entropy " + ent;
            assert hs.decode(hs.encode(s)).equals(s);
        }

        Huffman one = new Huffman("aaaa");        // edge case: a single distinct symbol
        assert one.encode("aaaa").equals("0000") && one.decode("0000").equals("aaaa");

        // Equal frequencies with a power-of-two alphabet give a fixed-width code.
        Huffman flat = new Huffman("abcdabcd");
        for (String c : flat.codes().values()) assert c.length() == 2;

        System.out.println("Huffman: all checks passed. abracadabra -> " + bits + " (" + bits.length() + " bits, entropy bound " + String.format("%.1f", entropy(text) * text.length()) + ")");
    }
}
