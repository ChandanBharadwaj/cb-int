import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * FOR LEARNING ONLY. In a Spring app use PasswordEncoderFactories.createDelegatingPasswordEncoder()
 * (bcrypt by default) or an Argon2/PBKDF2 PasswordEncoder; never invent a stored format yourself.
 *
 * PBKDF2-HMAC-SHA256, one 32-byte block:
 *   U1 = HMAC(password, salt || 00 00 00 01),  Ui = HMAC(password, U(i-1)),  result = U1 xor U2 xor ... xor Uc
 * Each guess costs the attacker c HMACs (2c SHA-256 compressions), exactly as it costs you.
 */
public class Pbkdf2Demo {
    static byte[] jca(char[] password, byte[] salt, int iterations) throws Exception {
        SecretKeyFactory f = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");
        return f.generateSecret(new PBEKeySpec(password, salt, iterations, 256)).getEncoded();
    }

    static byte[] byHand(byte[] password, byte[] salt, int iterations) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(password, "HmacSHA256"));
        mac.update(salt);
        byte[] u = mac.doFinal(new byte[] {0, 0, 0, 1});   // block index 1, big-endian
        byte[] out = u.clone();
        for (int i = 1; i < iterations; i++) {
            u = mac.doFinal(u);
            for (int j = 0; j < out.length; j++) out[j] ^= u[j];
        }
        return out;
    }

    /** Stored form: iterations$salt$hash, all public except the password. */
    static String hashForStorage(String password, int iterations, SecureRandom rnd) throws Exception {
        byte[] salt = new byte[16];
        rnd.nextBytes(salt);                                  // a fresh random salt per user
        byte[] h = jca(password.toCharArray(), salt, iterations);
        Base64.Encoder b = Base64.getEncoder();
        return iterations + "$" + b.encodeToString(salt) + "$" + b.encodeToString(h);
    }

    static boolean verify(String password, String stored) throws Exception {
        String[] p = stored.split("\\$");
        byte[] salt = Base64.getDecoder().decode(p[1]), want = Base64.getDecoder().decode(p[2]);
        byte[] got = jca(password.toCharArray(), salt, Integer.parseInt(p[0]));
        return MessageDigest.isEqual(got, want);              // constant-time compare
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        byte[] salt = "NaCl-per-user-01".getBytes(StandardCharsets.UTF_8);
        for (int c : new int[] {1, 2, 1000})                  // the definition above is what the JDK computes
            assert Arrays.equals(jca("hunter2".toCharArray(), salt, c),
                                 byHand("hunter2".getBytes(StandardCharsets.UTF_8), salt, c));

        SecureRandom rnd = new SecureRandom();
        String a = hashForStorage("correct horse", 10_000, rnd);
        String b = hashForStorage("correct horse", 10_000, rnd);
        assert !a.equals(b);                                  // same password, different salt, different record
        assert verify("correct horse", a) && verify("correct horse", b);
        assert !verify("correct horsE", a);

        // Timing: the cost grows linearly with the iteration count, for you and for the attacker.
        long t0 = System.nanoTime(); jca("x".toCharArray(), salt, 60_000);
        long t1 = System.nanoTime(); jca("x".toCharArray(), salt, 600_000);
        long t2 = System.nanoTime();
        System.out.printf("PBKDF2-HMAC-SHA256:  60,000 iterations %d ms, 600,000 iterations %d ms (your machine)%n",
                (t1 - t0) / 1_000_000, (t2 - t1) / 1_000_000);
        System.out.println("Pbkdf2Demo: all checks passed");
    }
}
