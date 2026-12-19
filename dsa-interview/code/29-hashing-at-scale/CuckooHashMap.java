import java.util.HashMap;
import java.util.Random;

/**
 * Cuckoo hash map: two tables, two hash functions, one slot per position.
 * A key is always in t1[h1(key)] or t2[h2(key)], so get and remove look at exactly two slots.
 */
public class CuckooHashMap {
    private static final int MAX_KICKS = 32;
    private String[] k1, k2;      // the two tables of keys
    private int[] v1, v2;         // and their values
    private long seed = 1;        // changing it gives two new hash functions
    private int size, rehashes;

    public CuckooHashMap() { alloc(8); }

    private void alloc(int n) { k1 = new String[n]; k2 = new String[n]; v1 = new int[n]; v2 = new int[n]; }
    private int h1(String key) { return (int) mix(key.hashCode() ^ seed) & (k1.length - 1); }
    private int h2(String key) { return (int) (mix(key.hashCode() ^ seed) >>> 32) & (k2.length - 1); }

    public Integer get(String key) {                       // worst case: two array reads
        int a = h1(key); if (key.equals(k1[a])) return v1[a];
        int b = h2(key); if (key.equals(k2[b])) return v2[b];
        return null;
    }

    public boolean remove(String key) {
        int a = h1(key); if (key.equals(k1[a])) { k1[a] = null; size--; return true; }
        int b = h2(key); if (key.equals(k2[b])) { k2[b] = null; size--; return true; }
        return false;
    }

    public void put(String key, int val) {
        int a = h1(key); if (key.equals(k1[a])) { v1[a] = val; return; }
        int b = h2(key); if (key.equals(k2[b])) { v2[b] = val; return; }
        if (size + 1 > k1.length * 9 / 10) rebuild(k1.length * 2);   // keep both tables under 45% full
        place(key, val);
        size++;
    }

    /** Put a key that is not in the map into one of its two slots, kicking others out if needed. */
    private void place(String key, int val) {
        while (true) {
            for (int kick = 0; kick < MAX_KICKS; kick++) {
                int i = h1(key);                           // take the slot in table 1 ...
                String ek = k1[i]; int ev = v1[i];
                k1[i] = key; v1[i] = val;
                if (ek == null) return;
                int j = h2(ek);                            // ... the evicted key takes its slot in table 2 ...
                key = k2[j]; val = v2[j];
                k2[j] = ek; v2[j] = ev;
                if (key == null) return;                   // ... and whoever was there goes back to table 1
            }
            rebuild(k1.length);                            // the kicks went round in a loop: new hash functions
        }                                                  // the key in hand is still unplaced, so try again
    }

    /** Re-place every stored key with two new hash functions (and maybe bigger tables). */
    private void rebuild(int n) {
        String[] ok1 = k1, ok2 = k2; int[] ov1 = v1, ov2 = v2;
        seed = mix(seed + 0x9e3779b97f4a7c15L); rehashes++;
        alloc(n);
        for (int i = 0; i < ok1.length; i++) {
            if (ok1[i] != null) place(ok1[i], ov1[i]);
            if (ok2[i] != null) place(ok2[i], ov2[i]);
        }
    }

    public int size() { return size; }

    /** MurmurHash3's 64-bit finishing mix: every input bit changes about half the output bits. */
    static long mix(long h) {
        h ^= h >>> 33; h *= 0xff51afd7ed558ccdL;
        h ^= h >>> 33; h *= 0xc4ceb9fe1a85ec53L;
        return h ^ (h >>> 33);
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        CuckooHashMap m = new CuckooHashMap();
        assert m.get("nobody") == null && !m.remove("nobody");
        m.put("a", 1); m.put("a", 2);
        assert m.get("a") == 2 && m.size() == 1 : "put on an existing key overwrites";

        HashMap<String, Integer> ref = new HashMap<>();
        ref.put("a", 2);
        Random rnd = new Random(29);
        for (int op = 0; op < 50_000; op++) {
            String key = "k" + rnd.nextInt(6_000);
            int r = rnd.nextInt(10);
            if (r < 6) { m.put(key, op); ref.put(key, op); }
            else if (r < 8) assert (ref.remove(key) != null) == m.remove(key) : "remove disagrees on " + key;
            else assert java.util.Objects.equals(ref.get(key), m.get(key)) : "get disagrees on " + key;
        }
        assert m.size() == ref.size() : m.size() + " vs " + ref.size();

        // Every key sits in one of its two slots, and nowhere else.
        int found = 0;
        for (String key : ref.keySet()) {
            boolean in1 = key.equals(m.k1[m.h1(key)]), in2 = key.equals(m.k2[m.h2(key)]);
            assert in1 ^ in2 : key + " must be in exactly one of its two slots";
            assert ref.get(key).equals(m.get(key));
            found++;
        }
        int slots = m.k1.length * 2;
        assert found == m.size() && m.size() * 2 <= slots : "two tables with one slot each must stay under half full";
        System.out.printf("CuckooHashMap: OK (%d keys in %d slots, %d rebuilds)%n", m.size(), slots, m.rehashes);
    }
}
