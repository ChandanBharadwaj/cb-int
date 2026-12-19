import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.Map;

/**
 * LFU cache with O(1) get and put. Keys are grouped by use count; each group is a
 * LinkedHashSet, which is a hash set that also remembers insertion order (oldest first).
 * minFreq always names the lowest non-empty group, so the victim is found without a search.
 */
public class LfuCache<K, V> {
    private final int capacity;
    private final Map<K, V> values = new HashMap<>();
    private final Map<K, Integer> freq = new HashMap<>();                  // key -> use count
    private final Map<Integer, LinkedHashSet<K>> groups = new HashMap<>(); // use count -> keys, oldest first
    private int minFreq;

    public LfuCache(int capacity) {
        if (capacity < 1) throw new IllegalArgumentException("capacity must be at least 1");
        this.capacity = capacity;
    }

    public V get(K key) {
        if (!values.containsKey(key)) return null;
        touch(key);
        return values.get(key);
    }

    public void put(K key, V value) {
        if (values.containsKey(key)) { values.put(key, value); touch(key); return; }
        if (values.size() == capacity) {
            K victim = groups.get(minFreq).iterator().next();   // lowest count; among those, the oldest
            remove(victim, minFreq);
            values.remove(victim); freq.remove(victim);
        }
        values.put(key, value);
        freq.put(key, 1);
        groups.computeIfAbsent(1, f -> new LinkedHashSet<>()).add(key);
        minFreq = 1;                                            // a new key always has the lowest count
    }

    /** Move a key from group f to group f + 1. */
    private void touch(K key) {
        int f = freq.get(key);
        remove(key, f);
        if (f == minFreq && !groups.containsKey(f)) minFreq = f + 1;   // its old group emptied
        freq.put(key, f + 1);
        groups.computeIfAbsent(f + 1, x -> new LinkedHashSet<>()).add(key);
    }

    private void remove(K key, int f) {
        LinkedHashSet<K> g = groups.get(f);
        g.remove(key);
        if (g.isEmpty()) groups.remove(f);
    }

    /** Ageing: halve every count so that old popularity fades. O(n), so call it rarely. */
    public void age() {
        Map<Integer, LinkedHashSet<K>> fresh = new HashMap<>();
        minFreq = Integer.MAX_VALUE;
        for (int f : groups.keySet().stream().sorted().toList())       // keep oldest-first inside a group
            for (K key : groups.get(f)) {
                int h = Math.max(1, f / 2);
                freq.put(key, h);
                fresh.computeIfAbsent(h, x -> new LinkedHashSet<>()).add(key);
                minFreq = Math.min(minFreq, h);
            }
        groups.clear(); groups.putAll(fresh);
    }

    public boolean containsKey(K key) { return values.containsKey(key); }
    public int frequency(K key) { return freq.getOrDefault(key, 0); }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The LeetCode 460 example.
        LfuCache<Integer, Integer> c = new LfuCache<>(2);
        c.put(1, 1); c.put(2, 2);
        assert c.get(1) == 1;                 // counts: 1 -> 2, 2 -> 1
        c.put(3, 3);                          // evicts 2, the least used
        assert c.get(2) == null && c.get(3) == 3;
        c.put(4, 4);                          // 1 and 3 both have count 2: evict the older, 1
        assert c.get(1) == null && c.get(3) == 3 && c.get(4) == 4;

        // Ties are broken by age: the key that reached this count first goes first.
        LfuCache<String, Integer> t = new LfuCache<>(3);
        t.put("A", 1); t.put("B", 2); t.put("C", 3);
        t.put("D", 4);
        assert !t.containsKey("A") && t.containsKey("B");

        // The weakness: a key that was popular once stays for ever.
        LfuCache<String, Integer> s = new LfuCache<>(3);
        s.put("old-hit", 0);
        for (int i = 0; i < 100; i++) s.get("old-hit");
        assert s.frequency("old-hit") == 101;
        for (int i = 0; i < 1000; i++) {                 // today's traffic: each key used 3 times
            String k = "today-" + i;
            s.put(k, i); s.get(k); s.get(k);
        }
        assert s.containsKey("old-hit") : "plain LFU never lets go of it";

        // The fix: halve the counts now and then. 101 -> 50 -> 25 -> 12 -> 6 -> 3 -> 1.
        for (int round = 0; round < 6; round++) s.age();
        assert s.frequency("old-hit") == 1;
        for (int i = 0; i < 3; i++) { String k = "new-" + i; s.put(k, i); s.get(k); }
        assert !s.containsKey("old-hit") : "after ageing it competes like any other key";

        System.out.println("LfuCache: OK (stale key survived 1000 newer keys, gone after 6 halvings)");
    }
}
