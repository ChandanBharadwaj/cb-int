import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HexFormat;

/**
 * FOR LEARNING ONLY. Shows why tag = SHA-256(secret || message) is not a MAC.
 * SHA-256 is a Merkle-Damgard hash: its output IS its internal state after the last block.
 * An attacker who knows the tag and the secret's LENGTH (not the secret) can keep hashing
 * from that state and get a valid tag for  message || padding || anything.
 * HMAC (javax.crypto.Mac "HmacSHA256") is not vulnerable: its outer hash hides the inner state.
 */
public class LengthExtension {
    static final int[] K = new int[64];
    static {
        int n = 2, c = 0;                              // first 32 bits of the cube roots of the first 64 primes
        while (c < 64) {
            boolean prime = true;
            for (int d = 2; d * d <= n; d++) if (n % d == 0) { prime = false; break; }
            if (prime) { double r = Math.cbrt(n); K[c++] = (int) (long) ((r - Math.floor(r)) * 4294967296.0); }
            n++;
        }
    }

    /** One SHA-256 compression: state = f(state, 64-byte block). */
    static void compress(int[] h, byte[] blk, int off) {
        int[] w = new int[64];
        for (int i = 0; i < 16; i++)
            w[i] = (blk[off + 4 * i] & 255) << 24 | (blk[off + 4 * i + 1] & 255) << 16
                 | (blk[off + 4 * i + 2] & 255) << 8 | (blk[off + 4 * i + 3] & 255);
        for (int i = 16; i < 64; i++) {
            int s0 = Integer.rotateRight(w[i - 15], 7) ^ Integer.rotateRight(w[i - 15], 18) ^ (w[i - 15] >>> 3);
            int s1 = Integer.rotateRight(w[i - 2], 17) ^ Integer.rotateRight(w[i - 2], 19) ^ (w[i - 2] >>> 10);
            w[i] = w[i - 16] + s0 + w[i - 7] + s1;
        }
        int a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
        for (int i = 0; i < 64; i++) {
            int t1 = hh + (Integer.rotateRight(e, 6) ^ Integer.rotateRight(e, 11) ^ Integer.rotateRight(e, 25))
                   + ((e & f) ^ (~e & g)) + K[i] + w[i];
            int t2 = (Integer.rotateRight(a, 2) ^ Integer.rotateRight(a, 13) ^ Integer.rotateRight(a, 22))
                   + ((a & b) ^ (a & c) ^ (b & c));
            hh = g; g = f; f = e; e = d + t1; d = c; c = b; b = a; a = t1 + t2;
        }
        h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
    }

    /** SHA-256 padding for a message of totalLen bytes: 0x80, zeros, 8-byte bit length. */
    static byte[] padding(long totalLen) {
        int zeros = (int) ((55 - totalLen) % 64 + 64) % 64;
        byte[] p = new byte[1 + zeros + 8];
        p[0] = (byte) 0x80;
        for (int i = 0; i < 8; i++) p[p.length - 1 - i] = (byte) ((totalLen * 8) >>> (8 * i));
        return p;
    }

    /** Continue hashing from a known digest, as if `alreadyHashed` bytes (padded) came first. */
    static byte[] extend(byte[] digest, long alreadyHashed, byte[] extra) {
        int[] h = new int[8];
        for (int i = 0; i < 8; i++)                    // the tag becomes the starting state
            h[i] = (digest[4 * i] & 255) << 24 | (digest[4 * i + 1] & 255) << 16
                 | (digest[4 * i + 2] & 255) << 8 | (digest[4 * i + 3] & 255);
        long total = alreadyHashed + padding(alreadyHashed).length + extra.length;
        byte[] tail = concat(extra, padding(total));
        for (int off = 0; off < tail.length; off += 64) compress(h, tail, off);
        byte[] out = new byte[32];
        for (int i = 0; i < 32; i++) out[i] = (byte) (h[i / 4] >>> (24 - 8 * (i % 4)));
        return out;
    }

    static byte[] concat(byte[]... parts) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        for (byte[] p : parts) o.writeBytes(p);
        return o.toByteArray();
    }

    static byte[] sha256(byte[] b) throws Exception { return MessageDigest.getInstance("SHA-256").digest(b); }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // our compression function agrees with the JDK's SHA-256 (empty message: one padding block)
        int[] h = {0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19};
        compress(h, padding(0), 0);
        assert HexFormat.of().formatHex(sha256(new byte[0])).startsWith(String.format("%08x", h[0]));

        byte[] secret = "server-secret-16".getBytes(StandardCharsets.UTF_8);   // the attacker never sees this
        byte[] msg = "user=bob&role=user".getBytes(StandardCharsets.UTF_8);
        byte[] tag = sha256(concat(secret, msg));                             // the naive "MAC"

        // attacker: knows msg, tag and secret length 16; wants to append "&role=admin"
        byte[] extra = "&role=admin".getBytes(StandardCharsets.UTF_8);
        long known = secret.length + msg.length;
        byte[] forgedMsg = concat(msg, padding(known), extra);
        byte[] forgedTag = extend(tag, known, extra);

        // the server recomputes SHA-256(secret || forgedMsg) and it matches: forgery accepted
        assert Arrays.equals(sha256(concat(secret, forgedMsg)), forgedTag);
        assert new String(forgedMsg, StandardCharsets.ISO_8859_1).endsWith("&role=admin");

        // the same trick against HMAC fails: the HMAC tag is not the state of a hash over secret||msg
        byte[] hmacTag = HmacFromScratchLite.hmac(secret, msg);
        byte[] guess = extend(hmacTag, 64 + msg.length, extra);
        assert !Arrays.equals(HmacFromScratchLite.hmac(secret, forgedMsg), guess);
        System.out.println("LengthExtension: all checks passed");
    }

    static class HmacFromScratchLite {          // the JDK's HMAC, kept here so the file stands alone
        static byte[] hmac(byte[] key, byte[] m) throws Exception {
            javax.crypto.Mac mac = javax.crypto.Mac.getInstance("HmacSHA256");
            mac.init(new javax.crypto.spec.SecretKeySpec(key, "HmacSHA256"));
            return mac.doFinal(m);
        }
    }
}
