import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * The rsync idea: describe a new file as "copy block j of your old file" plus the
 * few bytes that are really new. A cheap rolling checksum finds candidate blocks
 * at every byte offset; a strong hash confirms them.
 */
public class RollingChecksum {
    private static final int MOD = 1 << 16;
    private int a, b, len;                    // a = sum of bytes, b = sum of (len - i) * byte[i]

    public void reset(byte[] buf, int from, int n) {
        a = 0; b = 0; len = n;
        for (int i = 0; i < n; i++) {
            int x = buf[from + i] & 0xff;
            a = (a + x) % MOD;
            b = (b + (n - i) * x) % MOD;
        }
    }

    /** Slide the window one byte: drop `out` on the left, take `in` on the right. O(1). */
    public void roll(byte out, byte in) {
        int o = out & 0xff, i = in & 0xff;
        a = ((a - o + i) % MOD + MOD) % MOD;
        b = ((b - len * o + a) % MOD + MOD) % MOD;
    }

    public int value() { return a | (b << 16); }

    /** One instruction of the delta: either copy a whole old block, or send literal bytes. */
    public record Op(int block, byte[] literal) {}

    private record Sig(int block, String strong) {}

    private static String strong(byte[] buf, int from, int n) {
        try {
            MessageDigest md = MessageDigest.getInstance("MD5");
            md.update(buf, from, n);
            return new java.math.BigInteger(1, md.digest()).toString(16);
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    /** Run by the side that holds the NEW file. `sigs` came from the side with the old file. */
    public static List<Op> delta(byte[] oldFile, byte[] newFile, int blockSize) {
        Map<Integer, List<Sig>> sigs = new HashMap<>();            // weak checksum -> blocks that have it
        RollingChecksum rc = new RollingChecksum();
        for (int j = 0; (j + 1) * blockSize <= oldFile.length; j++) {
            rc.reset(oldFile, j * blockSize, blockSize);
            sigs.computeIfAbsent(rc.value(), w -> new ArrayList<>()).add(new Sig(j, strong(oldFile, j * blockSize, blockSize)));
        }
        List<Op> ops = new ArrayList<>();
        java.io.ByteArrayOutputStream lit = new java.io.ByteArrayOutputStream();
        int i = 0;
        boolean fresh = true;                                       // window needs a full recompute
        while (i + blockSize <= newFile.length) {
            if (fresh) { rc.reset(newFile, i, blockSize); fresh = false; }
            int match = -1;
            List<Sig> cands = sigs.get(rc.value());
            if (cands != null) {                                    // weak hit: now pay for the strong hash
                String s = strong(newFile, i, blockSize);
                for (Sig c : cands) if (c.strong().equals(s)) { match = c.block(); break; }
            }
            if (match >= 0) {
                if (lit.size() > 0) { ops.add(new Op(-1, lit.toByteArray())); lit.reset(); }
                ops.add(new Op(match, null));
                i += blockSize; fresh = true;                       // jump past the matched block
            } else {
                lit.write(newFile[i]);                              // this byte is new: send it as is
                if (i + blockSize < newFile.length) rc.roll(newFile[i], newFile[i + blockSize]);
                i++;
            }
        }
        lit.write(newFile, i, newFile.length - i);                  // tail shorter than one block
        if (lit.size() > 0) ops.add(new Op(-1, lit.toByteArray()));
        return ops;
    }

    /** Run by the side that holds the OLD file: rebuild the new one. */
    public static byte[] apply(byte[] oldFile, List<Op> ops, int blockSize) {
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        for (Op op : ops) {
            if (op.block() >= 0) out.write(oldFile, op.block() * blockSize, blockSize);
            else out.write(op.literal(), 0, op.literal().length);
        }
        return out.toByteArray();
    }

    public static int literalBytes(List<Op> ops) {
        int n = 0;
        for (Op op : ops) if (op.block() < 0) n += op.literal().length;
        return n;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. Rolling one byte at a time gives the same value as recomputing from scratch.
        byte[] data = new byte[5000];
        new java.util.Random(35).nextBytes(data);
        RollingChecksum roll = new RollingChecksum(), scratch = new RollingChecksum();
        roll.reset(data, 0, 64);
        for (int i = 1; i + 64 <= data.length; i++) {
            roll.roll(data[i - 1], data[i + 63]);
            scratch.reset(data, i, 64);
            assert roll.value() == scratch.value() : "rolled value differs at offset " + i;
        }

        // 2. The weak checksum collides on purpose-built inputs, which is why a strong hash follows it.
        RollingChecksum c1 = new RollingChecksum(), c2 = new RollingChecksum();
        c1.reset("bbb".getBytes(StandardCharsets.US_ASCII), 0, 3);
        c2.reset("ada".getBytes(StandardCharsets.US_ASCII), 0, 3);
        assert c1.value() == c2.value() : "bbb and ada share a weak checksum";

        // 3. Insert 3 bytes near the front of a 100 KB file: almost every block is still found.
        byte[] oldFile = new byte[100_000];
        new java.util.Random(7).nextBytes(oldFile);
        byte[] newFile = new byte[oldFile.length + 3];
        System.arraycopy(oldFile, 0, newFile, 0, 1000);
        newFile[1000] = 'n'; newFile[1001] = 'e'; newFile[1002] = 'w';
        System.arraycopy(oldFile, 1000, newFile, 1003, oldFile.length - 1000);
        int block = 700;
        List<Op> ops = delta(oldFile, newFile, block);
        assert Arrays.equals(apply(oldFile, ops, block), newFile) : "rebuilt file must equal the new file";
        int lits = literalBytes(ops);
        assert lits < 2 * block + 3 : "only the damaged block and the short tail travel as literals, got " + lits;

        // 4. Edge cases: identical files, empty old file, file shorter than a block.
        assert literalBytes(delta(oldFile, oldFile, block)) == oldFile.length % block;
        assert Arrays.equals(apply(new byte[0], delta(new byte[0], newFile, block), block), newFile);
        byte[] tiny = "hi".getBytes(StandardCharsets.US_ASCII);
        assert Arrays.equals(apply(oldFile, delta(oldFile, tiny, block), block), tiny);

        System.out.println("RollingChecksum: OK (100003-byte file sent as " + ops.size() + " ops, " + lits + " literal bytes)");
    }
}
