import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * FOR LEARNING ONLY. In production call javax.crypto.Mac ("HmacSHA256") and compare
 * tags with MessageDigest.isEqual. Never ship a hand-rolled HMAC.
 *
 * HMAC(K, m) = H((K' xor opad) || H((K' xor ipad) || m))
 *   K'   = K padded with zeros to the hash's block size (64 bytes for SHA-256),
 *          or H(K) padded, when K is longer than a block
 *   ipad = 0x36 repeated, opad = 0x5c repeated
 */
public class HmacFromScratch {
    static final int BLOCK = 64;                       // SHA-256 block size in bytes

    static byte[] sha256(byte[]... parts) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        for (byte[] p : parts) md.update(p);
        return md.digest();
    }

    static byte[] hmacSha256(byte[] key, byte[] msg) throws Exception {
        if (key.length > BLOCK) key = sha256(key);     // long keys are hashed first
        byte[] k = Arrays.copyOf(key, BLOCK);          // then padded with zeros
        byte[] inner = new byte[BLOCK], outer = new byte[BLOCK];
        for (int i = 0; i < BLOCK; i++) {
            inner[i] = (byte) (k[i] ^ 0x36);
            outer[i] = (byte) (k[i] ^ 0x5c);
        }
        return sha256(outer, sha256(inner, msg));      // two nested hashes
    }

    static byte[] jcaHmac(byte[] key, byte[] msg) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");       // what you use for real
        mac.init(new SecretKeySpec(key, "HmacSHA256"));
        return mac.doFinal(msg);
    }

    /** Looks at every byte, whatever differs: the time does not depend on where the first mismatch is. */
    static boolean constantTimeEquals(byte[] a, byte[] b) {
        if (a.length != b.length) return false;        // lengths of tags are public
        int diff = 0;
        for (int i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
        return diff == 0;
    }

    /** The leaky version: returns at the first difference, so the time reveals how many leading bytes match. */
    static boolean earlyExitEquals(byte[] a, byte[] b) {
        if (a.length != b.length) return false;
        for (int i = 0; i < a.length; i++) if (a[i] != b[i]) return false;
        return true;
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        byte[] msg = "amount=100&to=alice".getBytes(StandardCharsets.UTF_8);
        byte[][] keys = {
            "k".getBytes(StandardCharsets.UTF_8),
            "a-32-byte-secret-key-for-hmac!!!".getBytes(StandardCharsets.UTF_8),
            new byte[64], new byte[100]
        };
        for (byte[] key : keys)                         // hand-rolled == JCA for short, exact and long keys
            assert Arrays.equals(hmacSha256(key, msg), jcaHmac(key, msg));

        // RFC 4231 test case 2: key "Jefe", data "what do ya want for nothing?"
        String tc2 = HexFormat.of().formatHex(hmacSha256("Jefe".getBytes(StandardCharsets.UTF_8),
                "what do ya want for nothing?".getBytes(StandardCharsets.UTF_8)));
        assert tc2.equals("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843") : tc2;

        byte[] key = keys[1];
        byte[] tag = jcaHmac(key, msg);
        byte[] forged = jcaHmac(key, "amount=900&to=alice".getBytes(StandardCharsets.UTF_8));
        assert constantTimeEquals(tag, tag.clone()) && !constantTimeEquals(tag, forged);
        assert MessageDigest.isEqual(tag, tag.clone()) && !MessageDigest.isEqual(tag, forged);
        assert earlyExitEquals(tag, tag.clone()) && !earlyExitEquals(tag, forged);
        assert !constantTimeEquals(tag, Arrays.copyOf(tag, 16));
        System.out.println("HmacFromScratch: all checks passed");
    }
}
