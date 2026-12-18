import java.nio.charset.StandardCharsets;

/**
 * Bloom filter: a set that answers "definitely not here" or "probably here".
 * It stores no keys, only m bits. Each key sets k of them.
 */
public class BloomFilter {
    private final long[] bits;   // the bit array, 64 bits per long
    private final int m;         // number of bits
    private final int k;         // bits set per key

    /** Size the filter for n expected keys and a target false-positive rate p. */
    public BloomFilter(int n, double p) {
        double ln2 = Math.log(2);
        this.m = (int) Math.ceil(-n * Math.log(p) / (ln2 * ln2));   // m = -n ln p / (ln 2)^2
        this.k = Math.max(1, (int) Math.round((double) m / n * ln2)); // k = (m / n) ln 2
        this.bits = new long[(m + 63) / 64];
    }

    public void add(String key) {
        long h = hash64(key);
        int h1 = (int) h, h2 = (int) (h >>> 32) | 1;   // two hashes from one; odd h2 never gets stuck
        for (int i = 0; i < k; i++) {
            int pos = Math.floorMod(h1 + i * h2, m);   // Kirsch-Mitzenmacher: g_i = h1 + i * h2
            bits[pos >>> 6] |= 1L << (pos & 63);       // long number pos / 64, bit pos % 64
        }
    }

    /** false = certainly never added. true = added, or an unlucky collision. */
    public boolean mightContain(String key) {
        long h = hash64(key);
        int h1 = (int) h, h2 = (int) (h >>> 32) | 1;
        for (int i = 0; i < k; i++) {
            int pos = Math.floorMod(h1 + i * h2, m);
            if ((bits[pos >>> 6] & (1L << (pos & 63))) == 0) return false;   // one 0 bit is proof
        }
        return true;
    }

    public int bitCount() { return m; }
    public int hashCount() { return k; }

    /** FNV-1a over the bytes, then a finishing mix so every input bit affects every output bit. */
    static long hash64(String s) {
        long h = 0xcbf29ce484222325L;
        for (byte b : s.getBytes(StandardCharsets.UTF_8)) { h ^= b & 0xff; h *= 0x100000001b3L; }
        h ^= h >>> 33; h *= 0xff51afd7ed558ccdL;
        h ^= h >>> 33; h *= 0xc4ceb9fe1a85ec53L;
        return h ^ (h >>> 33);
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        int n = 10_000;
        BloomFilter f = new BloomFilter(n, 0.01);
        assert f.hashCount() == 7 : "1% needs 7 hashes, got " + f.hashCount();
        double bitsPerKey = (double) f.bitCount() / n;
        assert bitsPerKey > 9.5 && bitsPerKey < 9.7 : "1% needs about 9.6 bits per key";

        assert !f.mightContain("user-0") : "an empty filter contains nothing";
        for (int i = 0; i < n; i++) f.add("user-" + i);

        // Property 1: no false negatives, ever.
        for (int i = 0; i < n; i++) assert f.mightContain("user-" + i) : "lost user-" + i;

        // Property 2: keys never added come back "maybe" about 1% of the time.
        int probes = 100_000, falsePositives = 0;
        for (int i = 0; i < probes; i++) if (f.mightContain("stranger-" + i)) falsePositives++;
        double rate = (double) falsePositives / probes;
        assert rate > 0.005 && rate < 0.02 : "false-positive rate " + rate + " is far from 1%";

        System.out.printf("BloomFilter: OK (m=%d bits, k=%d, measured false-positive rate %.2f%%)%n",
                f.bitCount(), f.hashCount(), rate * 100);
    }
}
