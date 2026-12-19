import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Random;

/**
 * A small W-TinyLFU. New keys enter a tiny LRU window. A key pushed out of the window
 * must beat the main region's victim on estimated frequency to be admitted.
 * The main region is a segmented LRU: probation (seen once) and protected (seen again).
 */
public class TinyLfuCache<K, V> {
    private final int windowCap, protectedCap, mainCap;
    // LinkedHashMap with accessOrder = true is the JDK's LRU list: iteration starts at the oldest.
    private final LinkedHashMap<K, V> window = new LinkedHashMap<>(16, 0.75f, true);
    private final LinkedHashMap<K, V> probation = new LinkedHashMap<>(16, 0.75f, true);
    private final LinkedHashMap<K, V> protectedRegion = new LinkedHashMap<>(16, 0.75f, true);

    // Frequency sketch: 4 rows of small counters (Count-Min), capped at 15, halved periodically.
    private final byte[][] sketch;
    private final int width, sampleSize;
    private int additions;

    public TinyLfuCache(int capacity) {
        if (capacity < 2) throw new IllegalArgumentException("capacity must be at least 2");
        windowCap = Math.max(1, capacity / 100);              // 1% window
        mainCap = capacity - windowCap;
        protectedCap = Math.max(1, mainCap * 8 / 10);         // 80% of main
        width = Integer.highestOneBit(Math.max(16, capacity * 8) - 1) << 1;   // power of two, at least 8 x capacity
        sketch = new byte[4][width];
        sampleSize = capacity * 10;
    }

    public V get(K key) {
        record(key);
        V v = window.get(key);                                // get() also moves it to the newest end
        if (v != null) return v;
        v = protectedRegion.get(key);
        if (v != null) return v;
        v = probation.remove(key);
        if (v == null) return null;
        protectedRegion.put(key, v);                          // second use in main: promote
        if (protectedRegion.size() > protectedCap) {          // too many protected: demote the oldest
            K old = oldest(protectedRegion);
            probation.put(old, protectedRegion.remove(old));
        }
        return v;
    }

    public void put(K key, V value) {
        if (protectedRegion.containsKey(key)) { protectedRegion.put(key, value); return; }
        if (probation.containsKey(key)) { probation.put(key, value); return; }
        window.put(key, value);
        if (window.size() <= windowCap) return;
        K candidate = oldest(window);                         // pushed out of the window
        V candidateValue = window.remove(candidate);
        if (probation.size() + protectedRegion.size() < mainCap) { probation.put(candidate, candidateValue); return; }
        LinkedHashMap<K, V> from = probation.isEmpty() ? protectedRegion : probation;
        K victim = oldest(from);
        if (estimate(candidate) > estimate(victim)) {         // the admission duel
            from.remove(victim);
            probation.put(candidate, candidateValue);
        }                                                     // otherwise the candidate is dropped
    }

    private static <K, V> K oldest(LinkedHashMap<K, V> m) { return m.keySet().iterator().next(); }

    private int slot(K key, int row) {
        int h = key.hashCode() * 0x9E3779B1 + row * 0x85EBCA6B;
        h ^= h >>> 15; h *= 0x2C1B3C6D; h ^= h >>> 12;
        return h & (width - 1);
    }

    private void record(K key) {
        for (int row = 0; row < 4; row++) { int i = slot(key, row); if (sketch[row][i] < 15) sketch[row][i]++; }
        if (++additions < sampleSize) return;
        additions = 0;                                        // ageing: halve every counter
        for (byte[] row : sketch) for (int i = 0; i < width; i++) row[i] >>= 1;
    }

    int estimate(K key) {
        int min = 15;
        for (int row = 0; row < 4; row++) min = Math.min(min, sketch[row][slot(key, row)]);
        return min;
    }

    public boolean containsKey(K key) { return window.containsKey(key) || probation.containsKey(key) || protectedRegion.containsKey(key); }
    public int size() { return window.size() + probation.size() + protectedRegion.size(); }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // A one-hit wonder cannot push out a key that has been used many times.
        TinyLfuCache<String, Integer> small = new TinyLfuCache<>(3);   // window 1, main 2
        for (String k : new String[] {"A", "B", "C"}) { small.get(k); small.put(k, 1); }
        for (int i = 0; i < 5; i++) { assert small.get("A") != null; assert small.get("B") != null; }
        for (int i = 0; i < 20; i++) { String k = "once-" + i; assert small.get(k) == null; small.put(k, i); }
        assert small.containsKey("A") && small.containsKey("B") && small.size() == 3;

        // Skewed traffic with a scan of cold keys every 10,000 requests.
        int capacity = 200, distinct = 10_000, requests = 300_000;
        double[] cdf = new double[distinct];
        double sum = 0;
        for (int r = 0; r < distinct; r++) { sum += 1.0 / (r + 1); cdf[r] = sum; }
        TinyLfuCache<Integer, Integer> tiny = new TinyLfuCache<>(capacity);
        Map<Integer, Integer> lru = new LinkedHashMap<>(16, 0.75f, true) {
            @Override protected boolean removeEldestEntry(Map.Entry<Integer, Integer> e) { return size() > capacity; }
        };
        Random rnd = new Random(31);
        int tinyHits = 0, lruHits = 0, scanKey = 1_000_000;
        for (int i = 0; i < requests; i++) {
            int key;
            if (i % 10_000 >= 9_000) key = scanKey++;          // the last 1,000 of every 10,000: a scan
            else {
                double u = rnd.nextDouble() * sum;
                int lo = 0, hi = distinct - 1;
                while (lo < hi) { int mid = (lo + hi) >>> 1; if (cdf[mid] < u) lo = mid + 1; else hi = mid; }
                key = lo;
            }
            if (tiny.get(key) != null) tinyHits++; else tiny.put(key, key);
            if (lru.get(key) != null) lruHits++; else lru.put(key, key);
            assert tiny.size() <= capacity;
        }
        double th = (double) tinyHits / requests, lh = (double) lruHits / requests;
        assert th > lh + 0.05 : "W-TinyLFU " + th + " should clearly beat LRU " + lh;

        System.out.printf("TinyLfuCache: OK (hit rate W-TinyLFU %.3f, LRU %.3f)%n", th, lh);
    }
}
