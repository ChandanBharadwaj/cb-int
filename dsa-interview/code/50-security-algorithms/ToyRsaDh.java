import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.MGF1ParameterSpec;
import java.security.spec.PSSParameterSpec;
import javax.crypto.Cipher;

/**
 * FOR LEARNING ONLY. Toy Diffie-Hellman and textbook RSA with BigInteger, then the library calls you
 * would actually use (RSA-OAEP for encryption, RSASSA-PSS for signatures). Never use textbook RSA.
 */
public class ToyRsaDh {
    record Dh(BigInteger alicePublic, BigInteger bobPublic, BigInteger aliceKey, BigInteger bobKey) {}

    /** Public: p, g, A = g^a mod p, B = g^b mod p.  Secret: a, b.  Shared: B^a = A^b = g^(ab) mod p. */
    static Dh diffieHellman(BigInteger p, BigInteger g, BigInteger a, BigInteger b) {
        BigInteger A = g.modPow(a, p), B = g.modPow(b, p);
        return new Dh(A, B, B.modPow(a, p), A.modPow(b, p));
    }

    record Rsa(BigInteger n, BigInteger e, BigInteger d) {
        BigInteger encrypt(BigInteger m) { return m.modPow(e, n); }   // anyone, with the public key
        BigInteger decrypt(BigInteger c) { return c.modPow(d, n); }   // only the key owner
        BigInteger sign(BigInteger m)    { return m.modPow(d, n); }   // only the key owner
        boolean verify(BigInteger m, BigInteger s) { return s.modPow(e, n).equals(m.mod(n)); }
    }

    static Rsa keygen(BigInteger p, BigInteger q, BigInteger e) {
        BigInteger phi = p.subtract(BigInteger.ONE).multiply(q.subtract(BigInteger.ONE));
        return new Rsa(p.multiply(q), e, e.modInverse(phi));          // d * e = 1 (mod phi)
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        BigInteger v = BigInteger.ONE;

        // Diffie-Hellman with small numbers: p = 23, g = 5, a = 6, b = 15
        Dh dh = diffieHellman(BigInteger.valueOf(23), BigInteger.valueOf(5), BigInteger.valueOf(6), BigInteger.valueOf(15));
        assert dh.alicePublic().intValue() == 8 && dh.bobPublic().intValue() == 19;
        assert dh.aliceKey().equals(dh.bobKey()) && dh.aliceKey().intValue() == 2;

        // the same with a 512-bit prime (real DH uses 2048+ bits or an elliptic curve): one modPow each side
        SecureRandom rnd = new SecureRandom();
        BigInteger p = BigInteger.probablePrime(512, rnd), g = BigInteger.TWO;
        Dh big = diffieHellman(p, g, new BigInteger(256, rnd), new BigInteger(256, rnd));
        assert big.aliceKey().equals(big.bobKey());

        // textbook RSA: p = 61, q = 53, n = 3233, e = 17, d = 2753
        Rsa r = keygen(BigInteger.valueOf(61), BigInteger.valueOf(53), BigInteger.valueOf(17));
        assert r.n().intValue() == 3233 && r.d().intValue() == 2753;
        BigInteger m = BigInteger.valueOf(65), c = r.encrypt(m);
        assert c.intValue() == 2790 && r.decrypt(c).equals(m);
        assert r.verify(m, r.sign(m)) && !r.verify(m.add(v), r.sign(m));

        // why textbook RSA is broken: deterministic and malleable
        assert r.encrypt(m).equals(r.encrypt(m));                          // same message, same ciphertext
        BigInteger c2 = c.multiply(r.encrypt(BigInteger.TWO)).mod(r.n());  // attacker multiplies by 2^e
        assert r.decrypt(c2).equals(m.multiply(BigInteger.TWO));           // receiver decrypts 130, not 65

        // what you use instead: the JCA with padding (OAEP for encryption, PSS for signatures)
        KeyPairGenerator kpg = KeyPairGenerator.getInstance("RSA");
        kpg.initialize(2048);
        KeyPair kp = kpg.generateKeyPair();
        Cipher oaep = Cipher.getInstance("RSA/ECB/OAEPWithSHA-256AndMGF1Padding");
        byte[] secret = "a 32-byte AES key would go here".getBytes(StandardCharsets.UTF_8);
        oaep.init(Cipher.ENCRYPT_MODE, kp.getPublic());
        byte[] ct1 = oaep.doFinal(secret);
        oaep.init(Cipher.ENCRYPT_MODE, kp.getPublic());
        byte[] ct2 = oaep.doFinal(secret);
        assert !java.util.Arrays.equals(ct1, ct2);                         // random padding: not deterministic
        oaep.init(Cipher.DECRYPT_MODE, kp.getPrivate());
        assert java.util.Arrays.equals(oaep.doFinal(ct1), secret);

        Signature pss = Signature.getInstance("RSASSA-PSS");
        pss.setParameter(new PSSParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA256, 32, 1));
        byte[] doc = "release-1.4.2.jar sha256=9f2c...".getBytes(StandardCharsets.UTF_8);
        pss.initSign(kp.getPrivate()); pss.update(doc);
        byte[] sig = pss.sign();
        pss.initVerify(kp.getPublic()); pss.update(doc);
        assert pss.verify(sig);
        doc[0] ^= 1;
        pss.initVerify(kp.getPublic()); pss.update(doc);
        assert !pss.verify(sig);                                           // one changed bit: rejected
        System.out.println("ToyRsaDh: all checks passed");
    }
}
