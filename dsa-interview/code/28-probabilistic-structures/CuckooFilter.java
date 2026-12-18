import java.nio.charset.StandardCharsets;

/**
 * Cuckoo filter: like a Bloom filter, but it stores a short fingerprint of each key
 * in one of two buckets, so a key can be deleted again.
 */
public class CuckooFilter {
    private static final int SLOTS = 4;        // fingerprints per bucket
    private static final int MAX_KICKS = 500;  // give up after this many evictions: the table is full
    private final short[][] buckets;           // 0 means "empty slot"
    private final int mask;                    // bucket count - 1 (bucket count is a power of two)
    private int size;
    private long kickState = 0x9E3779B97F4A7C15L;   // fixed seed: runs are repeatable

    public CuckooFilter(int capacity) {
        int n = Integer.highestOneBit(Math.max(2, capacity / SLOTS) - 1) << 1;   // round up to 2^x
        buckets = new short[n][SLOTS];
        mask = n - 1;
    }

    public boolean add(String key) {
        long h = hash64(key);
        short fp = fingerprint(h);
        int i1 = (int) (h >>> 32) & mask, i2 = altIndex(i1, fp);
        if (put(i1, fp) || put(i2, fp)) { size++; return true; }
        int i = (nextRandom() & 1) == 0 ? i1 : i2;
        for (int kick = 0; kick < MAX_KICKS; kick++) {       // both full: evict someone and re-home them
            int slot = nextRandom() & (SLOTS - 1);
            short evicted = buckets[i][slot];
            buckets[i][slot] = fp;
            fp = evicted;
            i = altIndex(i, fp);                             // the evicted fingerprint's other bucket
            if (put(i, fp)) { size++; return true; }
        }
        return false;   // too full. A real filter would resize; one fingerprint is now homeless.
    }

    public boolean mightContain(String key) {
        long h = hash64(key);
        short fp = fingerprint(h);
        int i1 = (int) (h >>> 32) & mask;
        return has(i1, fp) || has(altIndex(i1, fp), fp);
    }

    /** Only call this for keys you really added. Deleting a stranger can remove someone else. */
    public boolean remove(String key) {
        long h = hash64(key);
        short fp = fingerprint(h);
        int i1 = (int) (h >>> 32) & mask;
        if (take(i1, fp) || take(altIndex(i1, fp), fp)) { size--; return true; }
        return false;
    }

    public int size() { return size; }

    private static short fingerprint(long h) { short fp = (short) h; return fp == 0 ? 1 : fp; }

    /** The partner bucket depends only on (bucket, fingerprint), so it works without the key. */
    private int altIndex(int i, short fp) { return (i ^ (int) mix(fp & 0xffff)) & mask; }

    private boolean put(int i, short fp) {
        for (int s = 0; s < SLOTS; s++) if (buckets[i][s] == 0) { buckets[i][s] = fp; return true; }
        return false;
    }
    private boolean has(int i, short fp) {
        for (int s = 0; s < SLOTS; s++) if (buckets[i][s] == fp) return true;
        return false;
    }
    private boolean take(int i, short fp) {
        for (int s = 0; s < SLOTS; s++) if (buckets[i][s] == fp) { buckets[i][s] = 0; return true; }
        return false;
    }
    private int nextRandom() { kickState = mix(kickState + 0x9E3779B97F4A7C15L); return (int) (kickState >>> 40); }

    static long mix(long h) {
        h ^= h >>> 33; h *= 0xff51afd7ed558ccdL;
        h ^= h >>> 33; h *= 0xc4ceb9fe1a85ec53L;
        return h ^ (h >>> 33);
    }
    static long hash64(String s) {
        long h = 0xcbf29ce484222325L;
        for (byte b : s.getBytes(StandardCharsets.UTF_8)) { h ^= b & 0xff; h *= 0x100000001b3L; }
        return mix(h);
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        CuckooFilter f = new CuckooFilter(16_384);          // 4096 buckets x 4 slots
        int n = 14_000;                                     // about 85% full
        for (int i = 0; i < n; i++) assert f.add("user-" + i) : "insert failed at " + i;
        assert f.size() == n;

        for (int i = 0; i < n; i++) assert f.mightContain("user-" + i) : "false negative for user-" + i;

        int probes = 200_000, fps = 0;
        for (int i = 0; i < probes; i++) if (f.mightContain("stranger-" + i)) fps++;
        double rate = (double) fps / probes;                // theory: about 8 / 65536 = 0.012%
        assert rate < 0.001 : "false-positive rate too high: " + rate;

        // Deletion: remove the first half. The second half must all still be found.
        for (int i = 0; i < n / 2; i++) assert f.remove("user-" + i);
        for (int i = n / 2; i < n; i++) assert f.mightContain("user-" + i) : "delete broke user-" + i;
        for (int i = n / 2; i < n; i++) assert f.remove("user-" + i);
        assert f.size() == 0;
        for (short[] b : f.buckets) for (short s : b) assert s == 0 : "every slot is empty again";

        System.out.printf("CuckooFilter: OK (measured false-positive rate %.4f%%)%n", rate * 100);
    }
}
