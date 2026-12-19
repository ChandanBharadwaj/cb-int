import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

/**
 * Merkle inclusion proofs with RFC 6962 (Certificate Transparency) hashing:
 *   leaf = SHA-256(0x00 || data),  node = SHA-256(0x01 || left || right)
 * The different prefixes stop an attacker from passing an inner node off as a leaf.
 * Tree shape (RFC 6962): split n leaves at k = the largest power of two smaller than n.
 * A proof for one leaf among n is about log2(n) hashes: the sibling at every level.
 */
public class MerkleProof {
    static byte[] sha(int prefix, byte[]... parts) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            md.update((byte) prefix);
            for (byte[] p : parts) md.update(p);
            return md.digest();
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
    static byte[] leaf(byte[] d) { return sha(0, d); }
    static byte[] node(byte[] l, byte[] r) { return sha(1, l, r); }

    static int split(int n) { int k = 1; while (k * 2 < n) k *= 2; return k; }

    static byte[] root(List<byte[]> leaves) {
        if (leaves.size() == 1) return leaf(leaves.get(0));
        int k = split(leaves.size());
        return node(root(leaves.subList(0, k)), root(leaves.subList(k, leaves.size())));
    }

    /** Sibling hashes from the leaf up to the root (RFC 6962 "audit path"). */
    static List<byte[]> proof(int m, List<byte[]> leaves) {
        int n = leaves.size();
        if (n == 1) return new ArrayList<>();
        int k = split(n);
        List<byte[]> p;
        if (m < k) { p = proof(m, leaves.subList(0, k)); p.add(root(leaves.subList(k, n))); }
        else       { p = proof(m - k, leaves.subList(k, n)); p.add(root(leaves.subList(0, k))); }
        return p;
    }

    /** Recompute the root from one leaf and its path; needs only the index and the tree size. */
    static boolean verify(byte[] data, int m, int n, List<byte[]> path, byte[] root) {
        byte[] h = leaf(data);
        int fn = m, sn = n - 1;                 // walk up: is this node a left or a right child?
        for (byte[] sib : path) {
            if (sn == 0) return false;
            if ((fn & 1) == 1 || fn == sn) {
                h = node(sib, h);
                while ((fn & 1) == 0 && fn != 0) { fn >>= 1; sn >>= 1; }
            } else h = node(h, sib);
            fn >>= 1; sn >>= 1;
        }
        return sn == 0 && MessageDigest.isEqual(h, root);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        for (int n = 1; n <= 13; n++) {
            List<byte[]> certs = new ArrayList<>();
            for (int i = 0; i < n; i++) certs.add(("cert-" + i).getBytes(StandardCharsets.UTF_8));
            byte[] r = root(certs);
            for (int m = 0; m < n; m++) {
                List<byte[]> path = proof(m, certs);
                assert path.size() <= 32 - Integer.numberOfLeadingZeros(Math.max(1, n - 1));  // about log2 n
                assert verify(certs.get(m), m, n, path, r);
                assert !verify("forged".getBytes(StandardCharsets.UTF_8), m, n, path, r);
                if (n > 1) assert !verify(certs.get(m), (m + 1) % n, n, path, r);   // wrong position fails
            }
        }
        // 2^20 certificates: a proof is 20 hashes, 640 bytes
        assert 32 - Integer.numberOfLeadingZeros((1 << 20) - 1) == 20;
        System.out.println("MerkleProof: all checks passed");
    }
}
