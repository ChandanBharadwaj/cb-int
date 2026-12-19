import java.math.BigInteger;
import java.util.Arrays;

/**
 * The number-theory toolbox from pages/23-math-geometry.html:
 * gcd / lcm, extended Euclid, modular inverse (two ways), the sieve,
 * fast modular power, and the factorial pipeline for C(n, k) mod p.
 */
public class NumberTheory {
    static final long MOD = 1_000_000_007L;

    static long gcd(long a, long b) {
        while (b != 0) {
            long r = a % b;      // the leftover strip
            a = b;
            b = r;
        }
        return Math.abs(a);
    }

    static long lcm(long a, long b) {
        return a / gcd(a, b) * b; // divide first: a * b may overflow
    }

    /** returns {g, x, y} with a*x + b*y = g = gcd(a, b) */
    static long[] egcd(long a, long b) {
        if (b == 0) return new long[]{a, 1, 0};
        long[] r = egcd(b, a % b);
        return new long[]{r[0], r[2], r[1] - (a / b) * r[2]};
    }

    /** inverse of a mod m, or -1 when gcd(a, m) != 1 (any m) */
    static long modInverse(long a, long m) {
        long[] r = egcd(Math.floorMod(a, m), m);
        if (r[0] != 1) return -1;
        return Math.floorMod(r[1], m);
    }

    static long powMod(long x, long e, long m) {
        long result = 1 % m;
        x = Math.floorMod(x, m);
        while (e > 0) {
            if ((e & 1) == 1) result = result * x % m;
            x = x * x % m;
            e >>= 1;
        }
        return result;
    }

    /** isPrime[i] for 0..n */
    static boolean[] sieve(int n) {
        boolean[] prime = new boolean[n + 1];
        if (n >= 2) Arrays.fill(prime, 2, n + 1, true);
        for (long p = 2; p * p <= n; p++) {
            if (!prime[(int) p]) continue;
            for (long m = p * p; m <= n; m += p) prime[(int) m] = false;
        }
        return prime;
    }

    /** C(n, k) mod MOD for all n, k up to N, after O(N) set-up */
    static final class Binomial {
        final long[] fact, invFact;
        Binomial(int N) {
            fact = new long[N + 1];
            invFact = new long[N + 1];
            fact[0] = 1;
            for (int i = 1; i <= N; i++) fact[i] = fact[i - 1] * i % MOD;
            invFact[N] = powMod(fact[N], MOD - 2, MOD);   // one Fermat inverse
            for (int i = N; i > 0; i--) invFact[i - 1] = invFact[i] * i % MOD;
        }
        long choose(int n, int k) {
            if (k < 0 || k > n) return 0;
            return fact[n] * invFact[k] % MOD * invFact[n - k] % MOD;
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        assert gcd(48, 18) == 6 && gcd(18, 48) == 6 && gcd(35, 12) == 1 && gcd(7, 0) == 7;
        assert gcd(55, 34) == 1;
        assert lcm(4, 6) == 12 && lcm(1_000_000_000L, 999_999_999L) == 999_999_999_000_000_000L;

        long[] r = egcd(240, 46);
        assert r[0] == 2 && 240 * r[1] + 46 * r[2] == 2;

        assert modInverse(3, 7) == 5;            // 3 * 5 = 15 = 2 * 7 + 1
        assert modInverse(4, 8) == -1;           // gcd 4: no inverse
        assert modInverse(7, 26) == 15;          // composite modulus: Fermat does not apply
        for (long a = 1; a < 13; a++)            // prime modulus: both ways agree
            assert modInverse(a, 13) == powMod(a, 11, 13);

        assert powMod(3, 13, 1000) == 323;       // 3^13 = 1594323
        assert powMod(2, 0, 1) == 0;             // anything mod 1 is 0
        assert BigInteger.valueOf(7).modPow(BigInteger.valueOf(123456), BigInteger.valueOf(MOD)).longValue()
               == powMod(7, 123456, MOD);

        // RSA with textbook numbers: n = 61 * 53, e = 17, d = 17^-1 mod 3120
        long n = 61 * 53, phi = 60 * 52, e = 17, d = modInverse(e, phi);
        assert d == 2753;
        long c = powMod(65, e, n);
        assert c == 2790 && powMod(c, d, n) == 65;

        // Diffie-Hellman with p = 23, g = 5
        long A = powMod(5, 6, 23), B = powMod(5, 15, 23);
        assert powMod(B, 6, 23) == powMod(A, 15, 23);

        boolean[] pr = sieve(100);
        int count = 0;
        for (boolean b : pr) if (b) count++;
        assert count == 25 && pr[97] && !pr[91] && !pr[1] && !pr[0];

        Binomial bin = new Binomial(1000);
        assert bin.choose(5, 2) == 10 && bin.choose(10, 0) == 1 && bin.choose(3, 5) == 0;
        assert bin.choose(1000, 500) == binomialBig(1000, 500).mod(BigInteger.valueOf(MOD)).longValue();

        // Java's % keeps the sign of the dividend; floorMod does not
        assert -7 % 3 == -1 && Math.floorMod(-7, 3) == 2;
        // overflow: the Exact methods throw instead of wrapping
        boolean threw = false;
        try { Math.addExact(2_000_000_000, 2_000_000_000); } catch (ArithmeticException ex) { threw = true; }
        assert threw && 2_000_000_000 + 2_000_000_000 == -294_967_296;
        // floating point: 0.1 + 0.2 is not 0.3, BigDecimal from a String is exact
        assert 0.1 + 0.2 != 0.3 && Math.abs(0.1 + 0.2 - 0.3) < 1e-9;
        assert new java.math.BigDecimal("0.1").add(new java.math.BigDecimal("0.2"))
               .compareTo(new java.math.BigDecimal("0.3")) == 0;

        System.out.println("NumberTheory: OK");
    }

    private static BigInteger binomialBig(int n, int k) {
        BigInteger r = BigInteger.ONE;
        for (int i = 0; i < k; i++)
            r = r.multiply(BigInteger.valueOf(n - i)).divide(BigInteger.valueOf(i + 1));
        return r;
    }
}
