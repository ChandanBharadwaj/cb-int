import java.util.HashMap;
import java.util.Map;

/**
 * LRU cache: a hash map finds the node in O(1), a doubly linked list keeps
 * the nodes in order of last use. Front = used most recently, back = next to evict.
 */
public class LruCache<K, V> {
    private static final class Node<K, V> {
        K key; V value; Node<K, V> prev, next;
        Node(K key, V value) { this.key = key; this.value = value; }
    }

    private final int capacity;
    private final Map<K, Node<K, V>> map = new HashMap<>();
    private final Node<K, V> head = new Node<>(null, null);   // sentinel before the newest node
    private final Node<K, V> tail = new Node<>(null, null);   // sentinel after the oldest node
    private long hits, misses;

    public LruCache(int capacity) {
        if (capacity < 1) throw new IllegalArgumentException("capacity must be at least 1");
        this.capacity = capacity;
        head.next = tail; tail.prev = head;
    }

    /** Returns the value, or null on a miss. A hit moves the entry to the front. */
    public V get(K key) {
        Node<K, V> n = map.get(key);
        if (n == null) { misses++; return null; }
        hits++;
        unlink(n); pushFront(n);
        return n.value;
    }

    public void put(K key, V value) {
        Node<K, V> n = map.get(key);
        if (n != null) {                       // overwrite: also counts as a use
            n.value = value;
            unlink(n); pushFront(n);
            return;
        }
        if (map.size() == capacity) {          // full: drop the node at the back
            Node<K, V> oldest = tail.prev;
            unlink(oldest);
            map.remove(oldest.key);            // this is why a node stores its key
        }
        n = new Node<>(key, value);
        map.put(key, n);
        pushFront(n);
    }

    private void unlink(Node<K, V> n) {        // two pointer writes, no search
        n.prev.next = n.next;
        n.next.prev = n.prev;
    }

    private void pushFront(Node<K, V> n) {     // four pointer writes
        n.next = head.next; n.prev = head;
        head.next.prev = n; head.next = n;
    }

    public int size() { return map.size(); }
    public boolean containsKey(K key) { return map.containsKey(key); }   // does not count as a use
    public double hitRate() { return hits + misses == 0 ? 0 : (double) hits / (hits + misses); }

    /** Keys from most to least recently used, for tests and debugging. */
    public String order() {
        StringBuilder sb = new StringBuilder();
        for (Node<K, V> n = head.next; n != tail; n = n.next) sb.append(n.key).append(' ');
        return sb.toString().trim();
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        LruCache<String, Integer> c = new LruCache<>(3);
        c.put("A", 1); c.put("B", 2); c.put("C", 3);
        assert c.order().equals("C B A");
        assert c.get("A") == 1;                       // A becomes the most recent
        assert c.order().equals("A C B");
        c.put("D", 4);                                // full: B is the oldest, so B goes
        assert !c.containsKey("B") && c.order().equals("D A C");
        assert c.get("B") == null;                    // a miss changes nothing
        c.put("C", 30);                               // overwrite moves C to the front
        assert c.order().equals("C D A") && c.get("C") == 30;
        c.put("E", 5);                                // A is now the oldest
        assert c.order().equals("E C D") && c.size() == 3;

        LruCache<Integer, Integer> one = new LruCache<>(1);
        one.put(1, 1); one.put(2, 2);
        assert one.get(1) == null && one.get(2) == 2;

        // The weakness: one scan of cold keys pushes out every hot key.
        LruCache<Integer, Integer> hot = new LruCache<>(100);
        for (int round = 0; round < 50; round++)
            for (int k = 0; k < 100; k++) if (hot.get(k) == null) hot.put(k, k);
        assert hot.hitRate() == 0.98;                 // 100 misses to fill, then 4,900 hits
        for (int k = 1000; k < 1100; k++) if (hot.get(k) == null) hot.put(k, k);   // scan: 100 keys, each read once
        for (int k = 0; k < 100; k++) assert !hot.containsKey(k) : "hot key " + k + " survived the scan";

        System.out.println("LruCache: OK (hit rate before the scan " + 0.98 + ", hot keys left after it: 0)");
    }
}
