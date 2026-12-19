import java.util.HashMap;
import java.util.Random;

/**
 * Open-addressing hash map with linear probing and the Robin Hood rule:
 * while inserting, an entry that is further from its home slot takes the slot
 * of one that is closer. Deletes shift the following entries back (no tombstones).
 */
public class RobinHoodMap {
    private String[] keys = new String[16];
    private int[] vals = new int[16];
    private int[] hashes = new int[16];   // cached, so distances need no re-hash
    private int size;

    /** How many slots the entry sitting in slot i is away from its home slot. */
    private int dist(int i) { return (i - hashes[i]) & (keys.length - 1); }

    /** Slot of key, or -1. Stops early: the key cannot sit behind an entry that is closer to home. */
    private int find(String key) {
        int mask = keys.length - 1, h = hash(key);
        for (int i = h & mask, d = 0; keys[i] != null && dist(i) >= d; i = (i + 1) & mask, d++) {
            if (hashes[i] == h && keys[i].equals(key)) return i;
        }
        return -1;
    }

    public Integer get(String key) { int i = find(key); return i < 0 ? null : vals[i]; }

    public void put(String key, int val) {
        int at = find(key);
        if (at >= 0) { vals[at] = val; return; }
        if ((size + 1) * 8 > keys.length * 7) grow();          // keep the load at 7/8 or less
        insert(key, val, hash(key));
        size++;
    }

    private void insert(String key, int val, int h) {
        int mask = keys.length - 1;
        for (int i = h & mask, d = 0; ; i = (i + 1) & mask, d++) {
            if (keys[i] == null) { keys[i] = key; vals[i] = val; hashes[i] = h; return; }
            int there = dist(i);
            if (there < d) {                                   // resident is "richer": swap, carry it on
                String k2 = keys[i]; int v2 = vals[i], h2 = hashes[i];
                keys[i] = key; vals[i] = val; hashes[i] = h;
                key = k2; val = v2; h = h2; d = there;
            }
        }
    }

    public boolean remove(String key) {
        int i = find(key);
        if (i < 0) return false;
        int mask = keys.length - 1, next = (i + 1) & mask;
        while (keys[next] != null && dist(next) > 0) {         // backward shift: pull each follower one step home
            keys[i] = keys[next]; vals[i] = vals[next]; hashes[i] = hashes[next];
            i = next; next = (next + 1) & mask;
        }
        keys[i] = null;
        size--;
        return true;
    }

    private void grow() {
        String[] ok = keys; int[] ov = vals, oh = hashes;
        keys = new String[ok.length * 2]; vals = new int[ok.length * 2]; hashes = new int[ok.length * 2];
        for (int i = 0; i < ok.length; i++) if (ok[i] != null) insert(ok[i], ov[i], oh[i]);
    }

    public int size() { return size; }

    int longestProbe() {
        int max = 0;
        for (int i = 0; i < keys.length; i++) if (keys[i] != null) max = Math.max(max, dist(i));
        return max;
    }

    /** String.hashCode has weak low bits, so finish it with the MurmurHash3 32-bit mixer. */
    static int hash(String s) {
        int h = s.hashCode();
        h ^= h >>> 16; h *= 0x85ebca6b; h ^= h >>> 13; h *= 0xc2b2ae35;
        return (h ^ (h >>> 16)) & 0x7fffffff;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        RobinHoodMap m = new RobinHoodMap();
        assert m.get("nobody") == null && !m.remove("nobody");
        m.put("a", 1); m.put("a", 2);
        assert m.get("a") == 2 && m.size() == 1 : "put on an existing key overwrites";

        // 50,000 random puts, gets and removes must agree with java.util.HashMap at every step.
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
        assert m.size() == ref.size();
        for (var e : ref.entrySet()) assert e.getValue().equals(m.get(e.getKey())) : "lost " + e.getKey();

        // The Robin Hood invariant: along a run, the distance grows by at most 1 per slot.
        int mask = m.keys.length - 1;
        for (int i = 0; i < m.keys.length; i++) {
            int next = (i + 1) & mask;
            if (m.keys[i] != null && m.keys[next] != null) assert m.dist(next) <= m.dist(i) + 1 : "invariant broken at " + i;
            if (m.keys[i] == null && m.keys[next] != null) assert m.dist(next) == 0 : "entry after a gap must be at home";
        }
        assert m.longestProbe() < 32 : "longest probe " + m.longestProbe() + " is far too long";
        System.out.printf("RobinHoodMap: OK (%d keys in %d slots, longest probe %d)%n", m.size(), m.keys.length, m.longestProbe());
    }
}
