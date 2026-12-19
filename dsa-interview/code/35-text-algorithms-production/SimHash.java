import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * SimHash: a 64-bit fingerprint where similar documents get fingerprints that
 * differ in only a few bits. Each feature (here: a pair of neighbouring words)
 * votes +weight or -weight on every bit position; the sign of the total is the bit.
 */
public class SimHash {

    public static long fingerprint(String text) {
        Map<String, Integer> weight = new HashMap<>();
        String[] w = text.toLowerCase().split("[^a-z0-9]+");
        for (int i = 0; i + 1 < w.length; i++) weight.merge(w[i] + " " + w[i + 1], 1, Integer::sum);
        if (w.length == 1) weight.put(w[0], 1);
        int[] votes = new int[64];
        for (Map.Entry<String, Integer> e : weight.entrySet()) {
            long h = hash64(e.getKey());
            for (int bit = 0; bit < 64; bit++) {
                votes[bit] += ((h >>> bit) & 1) == 1 ? e.getValue() : -e.getValue();
            }
        }
        long fp = 0;
        for (int bit = 0; bit < 64; bit++) if (votes[bit] > 0) fp |= 1L << bit;
        return fp;
    }

    /** Number of bit positions where the two fingerprints differ. */
    public static int distance(long a, long b) { return Long.bitCount(a ^ b); }

    /** FNV-1a over the characters, then a finishing mix so every output bit depends on every input bit. */
    static long hash64(String s) {
        long h = 0xcbf29ce484222325L;
        for (int i = 0; i < s.length(); i++) { h ^= s.charAt(i); h *= 0x100000001b3L; }
        h ^= h >>> 33; h *= 0xff51afd7ed558ccdL; h ^= h >>> 33; h *= 0xc4ceb9fe1a85ec53L; h ^= h >>> 33;
        return h;
    }

    /**
     * Find stored fingerprints within 3 bits of a query without scanning them all.
     * Cut the 64 bits into 4 blocks of 16. Three differing bits can spoil at most
     * 3 blocks, so at least one block is identical: look that block up exactly.
     */
    public static class Index {
        private final List<Map<Integer, List<Long>>> tables = new ArrayList<>();

        public Index() { for (int t = 0; t < 4; t++) tables.add(new HashMap<>()); }

        private static int block(long fp, int t) { return (int) ((fp >>> (16 * t)) & 0xffff); }

        public void add(long fp) {
            for (int t = 0; t < 4; t++) tables.get(t).computeIfAbsent(block(fp, t), k -> new ArrayList<>()).add(fp);
        }

        public Set<Long> near(long query) {
            Set<Long> hits = new LinkedHashSet<>();
            for (int t = 0; t < 4; t++)
                for (long cand : tables.get(t).getOrDefault(block(query, t), List.of()))
                    if (distance(cand, query) <= 3) hits.add(cand);     // verify: sharing a block is only a hint
            return hits;
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        String base = "Engineers restarted the payment service at noon after the database failover finished. "
            + "Latency returned to normal within four minutes and no orders were lost during the incident. "
            + "The team will publish a full review on Friday with the timeline, the root cause and the follow up work.";
        String edited = base.replace("four minutes", "five minutes");
        String other = "Heavy rain is expected across the northern hills this weekend, with strong winds near the coast. "
            + "Ferry operators have cancelled the early sailings and drivers are asked to allow extra time. "
            + "Schools in the valley remain open, and the forecast improves from Tuesday onwards.";

        long f1 = fingerprint(base), f2 = fingerprint(edited), f3 = fingerprint(other);
        assert distance(f1, fingerprint(base)) == 0 : "same text, same fingerprint";
        assert distance(f1, fingerprint(base.toUpperCase())) == 0 : "case is normalised away";
        assert distance(f1, f2) <= 6 : "one changed word moves few bits, got " + distance(f1, f2);
        assert distance(f1, f3) >= 20 : "unrelated text differs in about half the bits, got " + distance(f1, f3);

        // The block index returns exactly the fingerprints within 3 bits.
        java.util.Random rnd = new java.util.Random(35);
        Index index = new Index();
        List<Long> all = new ArrayList<>();
        for (int i = 0; i < 20_000; i++) { long fp = rnd.nextLong(); all.add(fp); index.add(fp); }
        long stored = all.get(1234);
        long query = stored ^ (1L << 3) ^ (1L << 40) ^ (1L << 63);             // 3 bits away, in 3 different blocks
        assert index.near(query).contains(stored);
        for (int t = 0; t < 200; t++) {
            long q = all.get(rnd.nextInt(all.size())) ^ (1L << rnd.nextInt(64)) ^ (1L << rnd.nextInt(64));
            Set<Long> slow = new LinkedHashSet<>();
            for (long fp : all) if (distance(fp, q) <= 3) slow.add(fp);
            assert index.near(q).equals(slow) : "index must agree with a full scan";
        }
        System.out.printf("SimHash: OK (one word changed: %d bits; unrelated text: %d bits)%n", distance(f1, f2), distance(f1, f3));
    }
}
