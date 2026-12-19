import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.List;

/**
 * A Merkle tree over a list of leaves (for example, one leaf per key range), stored as an array:
 * node[1] is the root, the children of node[i] are node[2i] and node[2i+1], leaves sit at [size, 2*size).
 */
public class MerkleTree {
    private final byte[][] node;
    private final int size;   // number of leaves, rounded up to a power of two

    public MerkleTree(List<String> leaves) {
        int s = 1;
        while (s < leaves.size()) s <<= 1;
        size = s;
        node = new byte[2 * s][];
        for (int i = 0; i < s; i++) node[s + i] = hash((byte) 0, bytes(i < leaves.size() ? leaves.get(i) : ""));
        for (int i = s - 1; i >= 1; i--) node[i] = hash((byte) 1, node[2 * i], node[2 * i + 1]);
    }

    public byte[] root() { return node[1].clone(); }

    /**
     * Leaf indexes where this tree and `other` differ, found top-down: a subtree whose
     * hashes match is skipped whole. comparisons[0] receives the number of hashes compared.
     */
    public List<Integer> diff(MerkleTree other, int[] comparisons) {
        if (other.size != size) throw new IllegalArgumentException("trees must have the same shape");
        List<Integer> out = new ArrayList<>();
        Deque<Integer> todo = new ArrayDeque<>(List.of(1));
        while (!todo.isEmpty()) {
            int i = todo.poll();
            comparisons[0]++;
            if (Arrays.equals(node[i], other.node[i])) continue;   // equal hash: equal subtree
            if (i >= size) out.add(i - size);                       // a differing leaf
            else { todo.add(2 * i); todo.add(2 * i + 1); }
        }
        return out;
    }

    /** SHA-256 of a one-byte prefix (0 = leaf, 1 = inner node) followed by the parts. */
    private static byte[] hash(byte prefix, byte[]... parts) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            md.update(prefix);   // keeps a leaf from ever hashing like an inner node
            for (byte[] p : parts) md.update(p);
            return md.digest();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);   // every Java runtime has SHA-256
        }
    }

    private static byte[] bytes(String s) { return s.getBytes(StandardCharsets.UTF_8); }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        List<String> a = new ArrayList<>(), b = new ArrayList<>();
        for (int i = 0; i < 1024; i++) { a.add("range-" + i + "=v1"); b.add("range-" + i + "=v1"); }
        int[] cmp = {0};
        assert new MerkleTree(a).diff(new MerkleTree(b), cmp).isEmpty() && cmp[0] == 1 : "equal roots: one comparison";

        b.set(700, "range-700=v2");
        MerkleTree ta = new MerkleTree(a), tb = new MerkleTree(b);
        assert !Arrays.equals(ta.root(), tb.root()) : "one changed leaf changes the root";
        cmp[0] = 0;
        assert ta.diff(tb, cmp).equals(List.of(700));
        assert cmp[0] == 21 : "1 root + 2 per level for 10 levels, got " + cmp[0];

        b.set(3, "range-3=v9");
        cmp[0] = 0;
        assert new MerkleTree(a).diff(new MerkleTree(b), cmp).equals(List.of(3, 700));
        assert cmp[0] < 50 : "two differences still need few comparisons, got " + cmp[0];

        // Leaves that are not a power of two are padded with empty leaves.
        MerkleTree odd1 = new MerkleTree(List.of("x", "y", "z")), odd2 = new MerkleTree(List.of("x", "y", "w"));
        cmp[0] = 0;
        assert odd1.diff(odd2, cmp).equals(List.of(2));
        System.out.println("MerkleTree: all checks passed");
    }
}
