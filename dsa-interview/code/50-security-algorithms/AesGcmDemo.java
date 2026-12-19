import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Arrays;
import javax.crypto.AEADBadTagException;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * AES-GCM with the JCA: encrypt, decrypt, and see a modified ciphertext rejected.
 * This is the library path; the only rule you own is: never reuse a nonce with the same key.
 * Stored layout: nonce (12 bytes) || ciphertext || tag (16 bytes, appended by the JCA).
 */
public class AesGcmDemo {
    static final int NONCE = 12, TAG_BITS = 128;
    static final SecureRandom RND = new SecureRandom();

    static byte[] encrypt(SecretKey key, byte[] plain, byte[] aad) throws Exception {
        byte[] nonce = new byte[NONCE];
        RND.nextBytes(nonce);                                   // fresh random 96-bit nonce per message
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, nonce));
        c.updateAAD(aad);                                       // authenticated, not encrypted (e.g. a row id)
        byte[] ct = c.doFinal(plain);
        byte[] out = Arrays.copyOf(nonce, NONCE + ct.length);
        System.arraycopy(ct, 0, out, NONCE, ct.length);
        return out;
    }

    static byte[] decrypt(SecretKey key, byte[] box, byte[] aad) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, box, 0, NONCE));
        c.updateAAD(aad);
        return c.doFinal(box, NONCE, box.length - NONCE);      // throws AEADBadTagException if anything changed
    }

    static boolean rejected(SecretKey key, byte[] box, byte[] aad) throws Exception {
        try { decrypt(key, box, aad); return false; } catch (AEADBadTagException e) { return true; }
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        KeyGenerator kg = KeyGenerator.getInstance("AES");
        kg.init(256);
        SecretKey key = kg.generateKey();
        byte[] plain = "IBAN DE89 3704 0044 0532 0130 00".getBytes(StandardCharsets.UTF_8);
        byte[] aad = "customer:42".getBytes(StandardCharsets.UTF_8);

        byte[] box = encrypt(key, plain, aad);
        assert box.length == NONCE + plain.length + TAG_BITS / 8;   // CTR keeps the length; the tag adds 16
        assert Arrays.equals(decrypt(key, box, aad), plain);
        assert !Arrays.equals(encrypt(key, plain, aad), box);       // new nonce, new ciphertext

        byte[] flipped = box.clone(); flipped[NONCE + 3] ^= 1;      // change one ciphertext bit
        assert rejected(key, flipped, aad);
        byte[] badTag = box.clone(); badTag[box.length - 1] ^= 1;   // change the tag
        assert rejected(key, badTag, aad);
        assert rejected(key, box, "customer:43".getBytes(StandardCharsets.UTF_8));  // moved to another row
        kg.init(256);
        assert rejected(kg.generateKey(), box, aad);                // wrong key

        // Why nonce reuse is catastrophic: GCM is CTR inside, so c1 xor c2 = p1 xor p2.
        byte[] nonce = new byte[NONCE];
        byte[] p1 = "attack at dawn!!".getBytes(StandardCharsets.UTF_8), p2 = "retreat at noon!".getBytes(StandardCharsets.UTF_8);
        byte[] c1 = gcmWithNonce(key, nonce, p1), c2 = gcmWithNonce(key, nonce, p2);
        for (int i = 0; i < p1.length; i++) assert (c1[i] ^ c2[i]) == (p1[i] ^ p2[i]);

        // the JDK refuses to reuse a key and nonce on the same Cipher object for encryption
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, nonce));
        c.doFinal(p1);
        boolean refused = false;
        try { c.doFinal(p2); } catch (IllegalStateException e) { refused = true; }
        assert refused;
        System.out.println("AesGcmDemo: all checks passed");
    }

    static byte[] gcmWithNonce(SecretKey key, byte[] nonce, byte[] p) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");      // a new object does not know the nonce was used
        c.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, nonce));
        return c.doFinal(p);
    }
}
