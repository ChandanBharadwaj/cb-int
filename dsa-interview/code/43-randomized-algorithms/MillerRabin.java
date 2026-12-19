import java.math.BigInteger;
import java.util.Random;

/**
 * Miller-Rabin primality test with random bases, for n up to Long.MAX_VALUE.
 * A composite n passes one round with chance at most 1/4, so k rounds err with chance at most 4^-k.
 * Mirrors pages/43-randomized-algorithms.html#millerrabin.
 */
public class MillerRabin {

    static long mulMod(long a, long b, long m) {      // exact (a * b) mod m without overflow
        return BigInteger.valueOf(a).multiply(BigInteger.valueOf(b)).mod(BigInteger.valueOf(m)).longValue();
    }

    static long powMod(long base, long exp, long m) {
        long result = 1; base %= m;
        while (exp > 0) {
            if ((exp & 1) == 1) result = mulMod(result, base, m);
            base = mulMod(base, base, m);
            exp >>= 1;
        }
        return result;
    }

    static boolean isProbablePrime(long n, int rounds, Random rnd) {
        if (n < 2) return false;
        for (long p : new long[]{2, 3, 5, 7, 11, 13}) if (n % p == 0) return n == p;
        long d = n - 1; int s = 0;
        while ((d & 1) == 0) { d >>= 1; s++; }        // n - 1 = d * 2^s with d odd
        for (int t = 0; t < rounds; t++) {
            long a = 2 + Math.floorMod(rnd.nextLong(), n - 3);   // random base in 2..n-2
            long x = powMod(a, d, n);
            if (x == 1 || x == n - 1) continue;      // this base says "maybe prime"
            boolean witness = true;
            for (int i = 1; i < s; i++) {
                x = mulMod(x, x, n);
                if (x == n - 1) { witness = false; break; }
            }
            if (witness) return false;               // a proves n composite
        }
        return true;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Random rnd = new Random(17);
        boolean[] composite = new boolean[100_001];
        for (int i = 2; (long) i * i <= 100_000; i++) if (!composite[i]) for (int j = i * i; j <= 100_000; j += i) composite[j] = true;
        for (int n = 2; n <= 100_000; n++) assert isProbablePrime(n, 20, rnd) == !composite[n] : n;
        // Carmichael numbers fool the plain Fermat test for every base coprime to them, not Miller-Rabin
        for (long c : new long[]{561, 1105, 1729, 2465, 2821, 6601, 8911}) {
            assert powMod(2, c - 1, c) == 1;          // Fermat says "prime"
            assert !isProbablePrime(c, 20, rnd);      // Miller-Rabin finds a witness
        }
        assert isProbablePrime(1_000_000_007L, 20, rnd);
        assert isProbablePrime(9_223_372_036_854_775_783L, 20, rnd);   // largest prime below 2^63
        assert !isProbablePrime(1_000_000_007L * 998_244_353L, 20, rnd);
        for (int t = 0; t < 300; t++) {
            long n = (rnd.nextLong() >>> 2) | 1;
            assert isProbablePrime(n, 30, rnd) == BigInteger.valueOf(n).isProbablePrime(60) : n;
        }
        System.out.println("MillerRabin: OK");
    }
}
