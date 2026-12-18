import java.util.Arrays;
import java.util.HashSet;
import java.util.Random;
import java.util.Set;

/**
 * MinHash: shrink a set to k numbers (its signature) so that two signatures
 * agree in about the same fraction of positions as the two sets overlap (Jaccard similarity).
 */
public class MinHash {
    private final long[] seeds;   // one seed per hash function

    public MinHash(int k, long seed) {
        Random rnd = new Random(seed);           // fixed seed: every machine builds the same functions
        seeds = new long[k];
        for (int i = 0; i < k; i++) seeds[i] = rnd.nextLong();
    }

    /** signature[i] = the smallest value hash function i gives to any element of the set. */
    public long[] signature(Set<String> set) {
        long[] sig = new long[seeds.length];
        Arrays.fill(sig, Long.MAX_VALUE);
        for (String element : set) {
            long base = hash64(element);
            for (int i = 0; i < seeds.length; i++) {
                long h = mix(base ^ seeds[i]);   // hash function i = the base hash re-mixed with seed i
                if (h < sig[i]) sig[i] = h;
            }
        }
        return sig;
    }

    /** Fraction of positions where the two signatures hold the same minimum. */
    public static double similarity(long[] a, long[] b) {
        int same = 0;
        for (int i = 0; i < a.length; i++) if (a[i] == b[i]) same++;
        return (double) same / a.length;
    }

    /** The exact answer, for comparison: |A and B| / |A or B|. */
    public static double jaccard(Set<String> a, Set<String> b) {
        Set<String> both = new HashSet<>(a); both.retainAll(b);
        Set<String> either = new HashSet<>(a); either.addAll(b);
        return either.isEmpty() ? 1.0 : (double) both.size() / either.size();
    }

    /** Break text into overlapping word pairs ("shingles") so that word order matters. */
    public static Set<String> shingles(String text) {
        String[] w = text.toLowerCase().split("\\W+");
        Set<String> out = new HashSet<>();
        for (int i = 0; i + 1 < w.length; i++) out.add(w[i] + " " + w[i + 1]);
        return out;
    }

    static long mix(long h) {
        h ^= h >>> 33; h *= 0xff51afd7ed558ccdL;
        h ^= h >>> 33; h *= 0xc4ceb9fe1a85ec53L;
        return h ^ (h >>> 33);
    }
    static long hash64(String s) {
        long h = 0xcbf29ce484222325L;
        for (int i = 0; i < s.length(); i++) { h ^= s.charAt(i); h *= 0x100000001b3L; }
        return mix(h);
    }

    private static Set<String> range(int from, int to) {
        Set<String> s = new HashSet<>();
        for (int i = from; i < to; i++) s.add("item-" + i);
        return s;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        MinHash mh = new MinHash(256, 7);
        Set<String> a = range(0, 1000), b = range(500, 1500), c = range(5000, 6000);
        assert Math.abs(jaccard(a, b) - 1.0 / 3) < 1e-9;            // 500 shared of 1500 in total

        // Standard error is sqrt(J (1 - J) / k) = 0.03 here, so 0.09 is three standard errors.
        double est = similarity(mh.signature(a), mh.signature(b));
        assert Math.abs(est - 1.0 / 3) < 0.09 : "estimate " + est + " too far from 0.333";

        assert similarity(mh.signature(a), mh.signature(range(0, 1000))) == 1.0 : "equal sets, equal signatures";
        assert similarity(mh.signature(a), mh.signature(c)) < 0.02 : "disjoint sets share almost nothing";

        // Near-duplicate text: one word changed.
        Set<String> d1 = shingles("the quick brown fox jumps over the lazy dog near the quiet river bank");
        Set<String> d2 = shingles("the quick brown fox jumps over the lazy cat near the quiet river bank");
        double trueJ = jaccard(d1, d2), estJ = similarity(mh.signature(d1), mh.signature(d2));
        assert trueJ > 0.7 && Math.abs(estJ - trueJ) < 0.1 : "text estimate " + estJ + " vs " + trueJ;

        System.out.printf("MinHash: OK (true 0.333 estimated %.3f; text true %.3f estimated %.3f)%n", est, trueJ, estJ);
    }
}
