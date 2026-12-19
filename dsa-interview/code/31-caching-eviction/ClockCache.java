import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Random;

/**
 * CLOCK (second chance): slots in a circle, one "used" bit per slot, one hand.
 * A hit only sets a bit. Eviction sweeps the hand: a set bit is cleared and
 * skipped, the first clear bit marks the victim.
 */
public class ClockCache<K, V> {
    private final K[] keys;
    private final V[] values;
    private final boolean[] used;                      // the reference bit of each slot
    private final Map<K, Integer> slotOf = new HashMap<>();
    private int hand;                                  // next slot the sweep will look at
    private int size;

    @SuppressWarnings("unchecked")
    public ClockCache(int capacity) {
        if (capacity < 1) throw new IllegalArgumentException("capacity must be at least 1");
        keys = (K[]) new Object[capacity];
        values = (V[]) new Object[capacity];
        used = new boolean[capacity];
    }

    /** A hit writes one bit. Nothing moves, so readers do not fight over a list. */
    public V get(K key) {
        Integer slot = slotOf.get(key);
        if (slot == null) return null;
        used[slot] = true;
        return values[slot];
    }

    public void put(K key, V value) {
        Integer have = slotOf.get(key);
        if (have != null) { values[have] = value; used[have] = true; return; }
        int slot;
        if (size < keys.length) {
            slot = size++;                             // still filling up
        } else {
            while (used[hand]) {                       // second chance: clear the bit, move on
                used[hand] = false;
                hand = (hand + 1) % keys.length;
            }
            slot = hand;                               // bit is clear: not used since the last sweep
            slotOf.remove(keys[slot]);
            hand = (hand + 1) % keys.length;
        }
        keys[slot] = key; values[slot] = value;
        used[slot] = false;                            // a newcomer must be used again to earn its chance
        slotOf.put(key, slot);
    }

    public boolean containsKey(K key) { return slotOf.containsKey(key); }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        ClockCache<String, Integer> c = new ClockCache<>(4);
        c.put("A", 1); c.put("B", 2); c.put("C", 3); c.put("D", 4);
        assert c.get("A") == 1 && c.get("B") == 2;   // A and B get their bit set
        c.put("E", 5);                               // hand: A (clear bit, skip), B (clear, skip), C: evict
        assert !c.containsKey("C") && c.containsKey("A") && c.containsKey("B") && c.containsKey("D");
        c.put("F", 6);                               // hand is at D, bit clear: evict D at once
        assert !c.containsKey("D") && c.containsKey("E");
        c.put("G", 7);                               // hand wrapped to A, whose bit was cleared: evict A
        assert !c.containsKey("A") && c.containsKey("B");
        assert c.get("zzz") == null;

        // On a skewed stream CLOCK lands close to exact LRU, without moving anything on a hit.
        int capacity = 100, requests = 200_000, distinct = 5_000;
        double[] cdf = new double[distinct];
        double sum = 0;
        for (int r = 0; r < distinct; r++) { sum += 1.0 / (r + 1); cdf[r] = sum; }
        ClockCache<Integer, Integer> clock = new ClockCache<>(capacity);
        Map<Integer, Integer> lru = new LinkedHashMap<>(16, 0.75f, true) {     // exact LRU from the JDK
            @Override protected boolean removeEldestEntry(Map.Entry<Integer, Integer> e) { return size() > capacity; }
        };
        Random rnd = new Random(31);
        int clockHits = 0, lruHits = 0;
        for (int i = 0; i < requests; i++) {
            double u = rnd.nextDouble() * sum;
            int lo = 0, hi = distinct - 1;
            while (lo < hi) { int mid = (lo + hi) >>> 1; if (cdf[mid] < u) lo = mid + 1; else hi = mid; }
            if (clock.get(lo) != null) clockHits++; else clock.put(lo, lo);
            if (lru.get(lo) != null) lruHits++; else lru.put(lo, lo);
        }
        double ch = (double) clockHits / requests, lh = (double) lruHits / requests;
        assert Math.abs(ch - lh) < 0.03 : "CLOCK " + ch + " vs LRU " + lh;
        assert ch > 0.4 : "a 100-entry cache should catch the head of this stream";

        System.out.printf("ClockCache: OK (hit rate CLOCK %.3f, exact LRU %.3f)%n", ch, lh);
    }
}
