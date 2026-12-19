/**
 * Jump consistent hash (Lamping and Veach, 2014): maps a 64-bit key to a bucket
 * number in [0, buckets) with no memory at all. Growing from n to n + 1 buckets
 * moves about 1 / (n + 1) of the keys, and every one of them moves to the new bucket.
 */
public class JumpHash {

    public static int bucket(long key, int buckets) {
        long b = -1, j = 0;
        while (j < buckets) {
            b = j;                                           // the key's bucket if there were only j + 1 buckets
            key = key * 2862933555777941757L + 1;            // next pseudo-random number, seeded by the key
            double r = ((key >>> 33) + 1) / (double) (1L << 31);   // a number in (0, 1]
            j = (long) ((b + 1) / r);                        // jump straight to the next bucket count that moves the key
        }
        return (int) b;
    }

    /** Callers with string keys hash them to 64 bits first. */
    public static int bucket(String key, int buckets) {
        long h = 0xcbf29ce484222325L;
        for (int i = 0; i < key.length(); i++) { h ^= key.charAt(i); h *= 0x100000001b3L; }
        h ^= h >>> 33; h *= 0xff51afd7ed558ccdL;
        h ^= h >>> 33; h *= 0xc4ceb9fe1a85ec53L;
        return bucket(h ^ (h >>> 33), buckets);
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        int keys = 100_000;
        for (int i = 0; i < 1_000; i++) assert bucket("key-" + i, 1) == 0 : "with one bucket everything is in bucket 0";

        // Even load: 10 buckets, each within 5% of 10,000 keys.
        int[] load = new int[10];
        for (int i = 0; i < keys; i++) {
            int b = bucket("key-" + i, 10);
            assert b >= 0 && b < 10;
            load[b]++;
        }
        for (int c : load) assert Math.abs(c - keys / 10) < keys / 10 * 0.05 : "uneven load: " + c;

        // Grow from n to n + 1 buckets: a key either stays or moves to the new bucket n.
        for (int n : new int[] {1, 2, 10, 100, 1000}) {
            int moved = 0;
            for (int i = 0; i < keys; i++) {
                int before = bucket("key-" + i, n), after = bucket("key-" + i, n + 1);
                if (before != after) { moved++; assert after == n : "a key moved between two old buckets"; }
            }
            double frac = (double) moved / keys, ideal = 1.0 / (n + 1);
            assert Math.abs(frac - ideal) < 0.01 + ideal * 0.05 : "n=" + n + ": moved " + frac + ", ideal " + ideal;
        }

        // The loop is short: about ln(n) + 1 rounds. Count them for a million buckets.
        long rounds = 0;
        for (int i = 0; i < 10_000; i++) {
            long key = i * 0x9e3779b97f4a7c15L, b = -1, j = 0;
            while (j < 1_000_000) { b = j; key = key * 2862933555777941757L + 1; j = (long) ((b + 1) * ((double) (1L << 31) / ((key >>> 33) + 1))); rounds++; }
        }
        double avg = rounds / 10_000.0;
        assert avg > 10 && avg < 18 : "expected about ln(1,000,000) + 1 = 14.8 rounds, got " + avg;

        System.out.printf("JumpHash: OK (10 buckets: loads %d to %d; %.1f loop rounds for 1,000,000 buckets)%n",
                java.util.Arrays.stream(load).min().getAsInt(), java.util.Arrays.stream(load).max().getAsInt(), avg);
    }
}
