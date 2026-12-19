import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

public class MiniSearchService {

    static final class TooManyRequests extends RuntimeException {}   // what a controller maps to HTTP 429

    // Hop 2. Token bucket: tokens drip in at a fixed rate up to a cap; a request spends one.
    static final class TokenBucket {
        private final double capacity, refillPerSecond;
        private double tokens;
        private double lastSeconds;
        TokenBucket(double capacity, double refillPerSecond, double nowSeconds) {
            this.capacity = capacity; this.refillPerSecond = refillPerSecond;
            this.tokens = capacity; this.lastSeconds = nowSeconds;
        }
        synchronized boolean tryAcquire(double nowSeconds) {
            tokens = Math.min(capacity, tokens + (nowSeconds - lastSeconds) * refillPerSecond);
            lastSeconds = nowSeconds;                 // refill lazily: no timer thread needed
            if (tokens < 1) return false;
            tokens -= 1;
            return true;
        }
    }

    // Hop 3. LRU cache: LinkedHashMap in access order moves every key you read to the end,
    // so the first entry is always the one used longest ago.
    static final class LruCache<K, V> extends LinkedHashMap<K, V> {
        private final int capacity;
        LruCache(int capacity) { super(16, 0.75f, true); this.capacity = capacity; }
        @Override protected boolean removeEldestEntry(Map.Entry<K, V> eldest) { return size() > capacity; }
    }

    private final Map<String, TokenBucket> buckets = new HashMap<>();
    private final LruCache<String, List<String>> cache = new LruCache<>(3);
    private final Map<String, List<Integer>> index = new HashMap<>();   // hop 4: word -> sorted ids
    private final TreeMap<Integer, String> rows = new TreeMap<>();      // hop 5: stand-in for a B+ tree
    int indexQueries = 0;                                               // lets the tests see cache hits

    // Ids must arrive in increasing order, so every postings list stays sorted.
    void addDocument(int id, String title) {
        rows.put(id, title);
        for (String word : title.toLowerCase().split("\\s+"))
            index.computeIfAbsent(word, w -> new ArrayList<>()).add(id);
    }

    // Two pointers over two sorted lists: O(a + b), because each step moves at least one pointer.
    static List<Integer> intersect(List<Integer> a, List<Integer> b) {
        List<Integer> out = new ArrayList<>();
        int i = 0, j = 0;
        while (i < a.size() && j < b.size()) {
            int x = a.get(i), y = b.get(j);
            if (x == y) { out.add(x); i++; j++; }
            else if (x < y) i++;
            else j++;
        }
        return out;
    }

    List<String> search(String user, String query, double nowSeconds) {
        TokenBucket bucket = buckets.computeIfAbsent(user, u -> new TokenBucket(4, 0.5, nowSeconds));
        if (!bucket.tryAcquire(nowSeconds)) throw new TooManyRequests();     // reject before any real work

        String key = query.trim().toLowerCase();
        List<String> cached = cache.get(key);                                // a hit also refreshes recency
        if (cached != null) return cached;

        indexQueries++;
        List<List<Integer>> lists = new ArrayList<>();
        for (String word : key.split("\\s+")) lists.add(index.getOrDefault(word, List.of()));
        lists.sort((p, q) -> Integer.compare(p.size(), q.size()));           // shortest list first
        List<Integer> ids = lists.get(0);
        for (int i = 1; i < lists.size() && !ids.isEmpty(); i++) ids = intersect(ids, lists.get(i));

        List<String> result = new ArrayList<>();
        for (int id : ids) result.add(rows.get(id));                         // O(log n) per primary-key lookup
        cache.put(key, result);                                              // may evict the eldest entry
        return result;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        assert intersect(List.of(1, 3, 7), List.of(1, 4, 6)).equals(List.of(1));
        assert intersect(List.of(1, 2, 3), List.of()).isEmpty();
        assert intersect(List.of(2, 4, 6, 8), List.of(1, 2, 3, 4, 8)).equals(List.of(2, 4, 8));

        MiniSearchService s = new MiniSearchService();
        String[] titles = { "red running shoes", "blue running shorts", "red rain jacket", "trail running shoes",
                            "blue denim jacket", "leather office shoes", "red wool scarf", "waterproof trail jacket" };
        for (int i = 0; i < titles.length; i++) s.addDocument(i + 1, titles[i]);

        // Miss, then hit: the second call must not touch the index.
        assert s.search("ana", "red shoes", 0).equals(List.of("red running shoes"));
        assert s.indexQueries == 1;
        assert s.search("ana", "Red Shoes ", 0).equals(List.of("red running shoes"));
        assert s.indexQueries == 1;
        assert s.search("ben", "running", 0).equals(List.of("red running shoes", "blue running shorts", "trail running shoes"));
        assert s.search("ben", "purple shoes", 0).isEmpty();

        // Token bucket: ana has spent 2 of 4 tokens at t = 0. Two more pass, the fifth is refused.
        s.search("ana", "red shoes", 0);
        s.search("ana", "red shoes", 0);
        boolean refused = false;
        try { s.search("ana", "red shoes", 0); } catch (TooManyRequests e) { refused = true; }
        assert refused;
        // 0.5 tokens per second: after 2 seconds there is exactly one token again.
        assert s.search("ana", "red shoes", 2).size() == 1;
        refused = false;
        try { s.search("ana", "red shoes", 2); } catch (TooManyRequests e) { refused = true; }
        assert refused;

        // LRU: the cache holds 3 keys: "running", "purple shoes", "red shoes" (most recent).
        // Two new keys push out "running" and then "purple shoes"; "red shoes" survives.
        int before = s.indexQueries;
        s.search("cy", "jacket", 100);
        s.search("cy", "trail", 100);
        assert s.indexQueries == before + 2;
        s.search("cy", "red shoes", 100);
        assert s.indexQueries == before + 2 : "red shoes should still be cached";
        s.search("cy", "running", 100);
        assert s.indexQueries == before + 3 : "running should have been evicted";
        System.out.println("MiniSearchService: OK");
    }
}
