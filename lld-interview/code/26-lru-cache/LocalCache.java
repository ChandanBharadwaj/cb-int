import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.LongAdder;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Supplier;

/* Page 26 · Design an LRU/LFU cache with expiry: a small in-process cache LIBRARY.
   - Cache<K, V>          what callers see: getIfPresent, get with a loader, put, invalidate,
                          size, cleanUp, stats. Null keys and values are refused; a loader that
                          returns null means "no such value" and nothing is cached.
   - LocalCache<K, V>     the implementation: a HashMap of Entry (value + expiry time) and an
                          EvictionPolicy, both guarded by ONE lock. Loads run OUTSIDE the lock,
                          one per key at a time (a CompletableFuture per key in a ConcurrentHashMap).
   - EvictionPolicy<K>    strategy: which key goes when the cache is full. LruPolicy, LfuPolicy,
                          FifoPolicy. A policy tracks keys only; it never sees values.
   - ExpiryPolicy<K, V>   strategy: how long a written value lives (global or per entry).
   - Clock                injected time source; FakeClock for tests. Monotonic by default.
   - CacheLoader<K, V>    how to fetch a missing value.
   - RemovalListener      observer, told after the lock is released: EXPLICIT, REPLACED, EXPIRED, SIZE.
   - CacheStats           hits, misses, loads, load failures, evictions, expirations.
   - Builder              configuration in one readable chain.
   - SegmentedCache       lock striping: N LocalCaches, each key goes to one by its hash. LRU is
                          then exact per segment and approximate overall.
   Expiry is lazy (checked on every read) plus a sweep (cleanUp), which a scheduler would call.
   The O(1) structures themselves are taught on DSA pages 24 and 31. */

/** What application code sees. */
interface Cache<K, V> {
    V getIfPresent(K key);                       // null on a miss; never loads
    V get(K key, CacheLoader<K, V> loader);      // loads on a miss, once per key at a time
    V get(K key);                                // uses the loader given to the builder
    void put(K key, V value);
    void invalidate(K key);
    long size();                                 // can include expired entries nobody has read yet
    void cleanUp();                              // removes every expired entry now
    CacheStats stats();
}

@FunctionalInterface
interface CacheLoader<K, V> { V load(K key); }

@FunctionalInterface
interface RemovalListener<K, V> { void onRemoval(K key, V value, RemovalCause cause); }

enum RemovalCause { EXPLICIT, REPLACED, EXPIRED, SIZE }

@FunctionalInterface
interface Clock {
    long millis();
    /** nanoTime is monotonic: a wall-clock change (NTP, summer time) cannot expire entries early. */
    static Clock system() { return () -> System.nanoTime() / 1_000_000; }
}

final class FakeClock implements Clock {
    private final AtomicLong now = new AtomicLong();
    public long millis() { return now.get(); }
    void advance(Duration d) { now.addAndGet(d.toMillis()); }
}

@FunctionalInterface
interface ExpiryPolicy<K, V> {
    long NEVER = Long.MAX_VALUE;
    /** How many milliseconds a value written now may be served. */
    long ttlMillis(K key, V value);
    static <K, V> ExpiryPolicy<K, V> never() { return (k, v) -> NEVER; }
    static <K, V> ExpiryPolicy<K, V> afterWrite(Duration d) { long ms = d.toMillis(); return (k, v) -> ms; }
}

/** Strategy: decides which key to evict. Called only with the cache's lock held. */
interface EvictionPolicy<K> {
    void onInsert(K key);       // a new key
    void onAccess(K key);       // a hit, or an overwrite of an existing key
    void onRemove(K key);       // gone for any reason
    K victim();                 // the key to evict next; only asked when the cache is not empty
    int size();
    String name();
}

/** Least recently used. LinkedHashSet keeps insertion order; remove + add moves a key to the newest end in O(1). */
final class LruPolicy<K> implements EvictionPolicy<K> {
    private final LinkedHashSet<K> order = new LinkedHashSet<>();   // oldest use first
    public void onInsert(K key) { order.add(key); }
    public void onAccess(K key) { order.remove(key); order.add(key); }
    public void onRemove(K key) { order.remove(key); }
    public K victim() { return order.iterator().next(); }
    public int size() { return order.size(); }
    public String name() { return "LRU"; }
}

/** First in, first out: a hit changes nothing. */
final class FifoPolicy<K> implements EvictionPolicy<K> {
    private final LinkedHashSet<K> order = new LinkedHashSet<>();
    public void onInsert(K key) { order.add(key); }
    public void onAccess(K key) { }
    public void onRemove(K key) { order.remove(key); }
    public K victim() { return order.iterator().next(); }
    public int size() { return order.size(); }
    public String name() { return "FIFO"; }
}

/** Least frequently used; ties go to the key that reached that count first. */
final class LfuPolicy<K> implements EvictionPolicy<K> {
    private final Map<K, Integer> count = new HashMap<>();
    private final Map<Integer, LinkedHashSet<K>> buckets = new HashMap<>();   // count -> keys, oldest first
    private int min;                                                          // lowest count present
    public void onInsert(K key) { count.put(key, 1); bucket(1).add(key); min = 1; }
    public void onAccess(K key) {
        int c = count.get(key);
        leave(key, c);
        if (c == min && !buckets.containsKey(c)) min = c + 1;
        count.put(key, c + 1);
        bucket(c + 1).add(key);
    }
    public void onRemove(K key) {
        Integer c = count.remove(key);
        if (c == null) return;
        leave(key, c);
        if (c == min && !buckets.containsKey(c))   // rare path (invalidate, expiry): find the new lowest count
            min = buckets.keySet().stream().min(Integer::compare).orElse(0);
    }
    public K victim() { return buckets.get(min).iterator().next(); }
    public int size() { return count.size(); }
    public String name() { return "LFU"; }
    private LinkedHashSet<K> bucket(int c) { return buckets.computeIfAbsent(c, x -> new LinkedHashSet<>()); }
    private void leave(K key, int c) {
        LinkedHashSet<K> b = buckets.get(c);
        b.remove(key);
        if (b.isEmpty()) buckets.remove(c);
    }
}

record CacheStats(long hits, long misses, long loads, long loadFailures, long evictions, long expirations) {
    double hitRate() { long n = hits + misses; return n == 0 ? 1.0 : (double) hits / n; }
    CacheStats plus(CacheStats o) {
        return new CacheStats(hits + o.hits, misses + o.misses, loads + o.loads, loadFailures + o.loadFailures,
                evictions + o.evictions, expirations + o.expirations);
    }
}

/** One stored value and the moment it stops being served. */
record Entry<V>(V value, long expiresAt) {
    boolean expired(long now) { return now >= expiresAt; }
}

public class LocalCache<K, V> implements Cache<K, V> {
    private record Removal<K, V>(K key, V value, RemovalCause cause) { }

    private final long maxSize;
    private final EvictionPolicy<K> policy;
    private final ExpiryPolicy<K, V> expiry;
    private final Clock clock;
    private final RemovalListener<K, V> listener;
    private final CacheLoader<K, V> defaultLoader;

    private final ReentrantLock lock = new ReentrantLock();
    private final Map<K, Entry<V>> map = new HashMap<>();                                // guarded by lock
    private final ConcurrentHashMap<K, CompletableFuture<V>> loading = new ConcurrentHashMap<>();
    private final LongAdder hits = new LongAdder(), misses = new LongAdder(), loads = new LongAdder(),
            loadFailures = new LongAdder(), evictions = new LongAdder(), expirations = new LongAdder();

    private LocalCache(Builder<K, V> b) {
        maxSize = b.maxSize; policy = b.policy.get(); expiry = b.expiry; clock = b.clock;
        listener = b.listener; defaultLoader = b.loader;
    }

    static <K, V> Builder<K, V> builder() { return new Builder<>(); }

    public V getIfPresent(K key) {
        Objects.requireNonNull(key, "key");
        List<Removal<K, V>> out = new ArrayList<>();
        V v;
        lock.lock();
        try {
            Entry<V> e = map.get(key);
            if (e != null && e.expired(clock.millis())) {   // lazy expiry: found on read
                remove(key, RemovalCause.EXPIRED, out);
                e = null;
            }
            if (e == null) { misses.increment(); v = null; }
            else { hits.increment(); policy.onAccess(key); v = e.value(); }   // an LRU read is a write
        } finally {
            lock.unlock();
        }
        tell(out);
        return v;
    }

    public V get(K key) {
        if (defaultLoader == null) throw new IllegalStateException("no loader configured");
        return get(key, defaultLoader);
    }

    public V get(K key, CacheLoader<K, V> loader) {
        V v = getIfPresent(key);
        if (v != null) return v;
        CompletableFuture<V> mine = new CompletableFuture<>();
        CompletableFuture<V> theirs = loading.putIfAbsent(key, mine);   // atomic: one loader per key
        if (theirs != null) return join(theirs);                      // wait for the load in flight
        try {
            V again = peek(key);                    // a load may have finished between our miss and putIfAbsent
            if (again != null) { mine.complete(again); return again; }
            loads.increment();
            V loaded;
            try {
                loaded = loader.load(key);           // slow call, made WITHOUT the cache's lock
            } catch (RuntimeException | Error ex) {
                loadFailures.increment();
                mine.completeExceptionally(ex);      // waiters fail too, instead of hanging
                throw ex;
            }
            if (loaded != null) put(key, loaded);    // stored before the future is removed
            mine.complete(loaded);
            return loaded;
        } finally {
            loading.remove(key, mine);               // the next miss starts a fresh load
        }
    }

    public void put(K key, V value) {
        Objects.requireNonNull(key, "key");
        Objects.requireNonNull(value, "value");
        List<Removal<K, V>> out = new ArrayList<>();
        lock.lock();
        try {
            long now = clock.millis(), ttl = expiry.ttlMillis(key, value);
            long at = ttl >= Long.MAX_VALUE - now ? Long.MAX_VALUE : now + ttl;
            Entry<V> old = map.get(key);
            if (old == null) {
                // make room BEFORE inserting: with LFU a new key has the lowest count and would evict itself
                while (map.size() >= maxSize) remove(policy.victim(), RemovalCause.SIZE, out);
                map.put(key, new Entry<>(value, at));
                policy.onInsert(key);
            } else {
                map.put(key, new Entry<>(value, at));
                policy.onAccess(key);
                out.add(new Removal<>(key, old.value(), old.expired(now) ? RemovalCause.EXPIRED : RemovalCause.REPLACED));
            }
        } finally {
            lock.unlock();
        }
        tell(out);
    }

    public void invalidate(K key) {
        Objects.requireNonNull(key, "key");
        List<Removal<K, V>> out = new ArrayList<>();
        lock.lock();
        try { remove(key, RemovalCause.EXPLICIT, out); } finally { lock.unlock(); }
        tell(out);
    }

    /** The sweep: removes entries that expired but were never read again. A scheduler calls it every few seconds. */
    public void cleanUp() {
        List<Removal<K, V>> out = new ArrayList<>();
        lock.lock();
        try {
            long now = clock.millis();
            List<K> dead = new ArrayList<>();
            for (Map.Entry<K, Entry<V>> e : map.entrySet()) if (e.getValue().expired(now)) dead.add(e.getKey());
            for (K k : dead) remove(k, RemovalCause.EXPIRED, out);
        } finally {
            lock.unlock();
        }
        tell(out);
    }

    public long size() {
        lock.lock();
        try { return map.size(); } finally { lock.unlock(); }
    }

    public CacheStats stats() {
        return new CacheStats(hits.sum(), misses.sum(), loads.sum(), loadFailures.sum(), evictions.sum(), expirations.sum());
    }

    /** For tests: the map and the policy must hold the same keys, and never more than maxSize. */
    void checkInvariants() {
        lock.lock();
        try {
            assert map.size() == policy.size() : "map " + map.size() + " vs policy " + policy.size();
            assert map.size() <= maxSize;
        } finally {
            lock.unlock();
        }
    }

    String policyName() { return policy.name(); }

    private V peek(K key) {                          // no stats, no recency change
        lock.lock();
        try {
            Entry<V> e = map.get(key);
            return e == null || e.expired(clock.millis()) ? null : e.value();
        } finally {
            lock.unlock();
        }
    }

    private void remove(K key, RemovalCause cause, List<Removal<K, V>> out) {   // caller holds the lock
        Entry<V> e = map.remove(key);
        if (e == null) return;
        policy.onRemove(key);
        if (cause == RemovalCause.SIZE) evictions.increment();
        if (cause == RemovalCause.EXPIRED) expirations.increment();
        out.add(new Removal<>(key, e.value(), cause));
    }

    /** Observer calls happen after the lock is released, so a slow listener cannot stall other threads. */
    private void tell(List<Removal<K, V>> out) {
        for (Removal<K, V> r : out) {
            try { listener.onRemoval(r.key(), r.value(), r.cause()); }
            catch (RuntimeException ex) { System.err.println("removal listener failed: " + ex); }
        }
    }

    private static <V> V join(CompletableFuture<V> f) {
        try { return f.join(); }
        catch (CompletionException e) {
            if (e.getCause() instanceof RuntimeException r) throw r;
            if (e.getCause() instanceof Error err) throw err;
            throw e;
        }
    }

    /** Configuration in one chain. The policy is a Supplier so that two caches never share one policy object. */
    static final class Builder<K, V> {
        private long maxSize = 10_000;
        private Supplier<EvictionPolicy<K>> policy = LruPolicy::new;
        private ExpiryPolicy<K, V> expiry = ExpiryPolicy.never();
        private Clock clock = Clock.system();
        private RemovalListener<K, V> listener = (k, v, c) -> { };
        private CacheLoader<K, V> loader;

        Builder<K, V> maximumSize(long n) { maxSize = n; return this; }
        Builder<K, V> policy(Supplier<EvictionPolicy<K>> p) { policy = Objects.requireNonNull(p); return this; }
        Builder<K, V> expireAfterWrite(Duration d) { expiry = ExpiryPolicy.afterWrite(d); return this; }
        Builder<K, V> expiry(ExpiryPolicy<K, V> e) { expiry = Objects.requireNonNull(e); return this; }
        Builder<K, V> clock(Clock c) { clock = Objects.requireNonNull(c); return this; }
        Builder<K, V> removalListener(RemovalListener<K, V> l) { listener = Objects.requireNonNull(l); return this; }
        Builder<K, V> loader(CacheLoader<K, V> l) { loader = l; return this; }

        LocalCache<K, V> build() {
            if (maxSize < 1) throw new IllegalArgumentException("maximumSize must be at least 1");
            return new LocalCache<>(this);
        }

        /** Lock striping: n independent LocalCaches of maxSize / n each, so the total never exceeds maxSize. */
        SegmentedCache<K, V> buildSegmented(int n) {
            if (n < 1 || maxSize < n) throw new IllegalArgumentException("need 1 <= segments <= maximumSize");
            long each = maxSize / n;
            List<LocalCache<K, V>> segs = new ArrayList<>();
            long saved = maxSize;
            maxSize = each;
            for (int i = 0; i < n; i++) segs.add(build());
            maxSize = saved;
            return new SegmentedCache<>(segs);
        }
    }

    /* ================================ demo and checks ================================ */

    static <K, V> LocalCache<K, V> recording(int max, Supplier<EvictionPolicy<K>> p, FakeClock clock, List<String> log) {
        return LocalCache.<K, V>builder().maximumSize(max).policy(p).clock(clock)
                .removalListener((k, v, cause) -> log.add(k + ":" + cause)).build();
    }

    static void policies() {
        // the same requests through three policies: put A B C, use A three times in all, B and C once more each, then put D
        String[] evicted = new String[3];
        int i = 0;
        for (Supplier<EvictionPolicy<String>> p : List.<Supplier<EvictionPolicy<String>>>of(LruPolicy::new, LfuPolicy::new, FifoPolicy::new)) {
            List<String> log = new ArrayList<>();
            LocalCache<String, Integer> c = recording(3, p, new FakeClock(), log);
            c.put("A", 1); c.put("B", 2); c.put("C", 3);
            c.getIfPresent("A"); c.getIfPresent("A"); c.getIfPresent("B"); c.getIfPresent("C");
            c.put("D", 4);
            assert log.size() == 1;
            evicted[i++] = log.get(0);
            c.checkInvariants();
        }
        assert evicted[0].equals("A:SIZE") : evicted[0];   // LRU: A was used longest ago, though most often
        assert evicted[1].equals("B:SIZE") : evicted[1];   // LFU: A has 3 uses, B and C 2 each; B reached 2 first
        assert evicted[2].equals("A:SIZE") : evicted[2];   // FIFO: A came in first; hits do not count

        // the classic LRU order: A B C, read A, put D -> B goes
        List<String> log = new ArrayList<>();
        LocalCache<String, Integer> lru = recording(3, LruPolicy::new, new FakeClock(), log);
        lru.put("A", 1); lru.put("B", 2); lru.put("C", 3);
        assert lru.getIfPresent("A") == 1;
        lru.put("D", 4);
        assert log.equals(List.of("B:SIZE")) && lru.getIfPresent("B") == null && lru.size() == 3;
        lru.put("A", 10);                                  // overwrite: REPLACED, no eviction
        lru.invalidate("C");
        assert log.equals(List.of("B:SIZE", "A:REPLACED", "C:EXPLICIT")) : log;

        // LFU: a new key always has the lowest count, so a popular key survives a burst of one-off keys
        log = new ArrayList<>();
        LocalCache<String, Integer> lfu = recording(3, LfuPolicy::new, new FakeClock(), log);
        lfu.put("hot", 0);
        for (int r = 0; r < 5; r++) lfu.getIfPresent("hot");
        for (int s = 0; s < 6; s++) lfu.put("scan" + s, s);
        assert lfu.getIfPresent("hot") == 0 && lfu.size() == 3;
        assert log.equals(List.of("scan0:SIZE", "scan1:SIZE", "scan2:SIZE", "scan3:SIZE")) : log;
        lfu.put("x", 1); lfu.put("y", 2);
        assert lfu.getIfPresent("hot") == 0;
        lfu.checkInvariants();
        LfuPolicy<String> p = new LfuPolicy<>();             // removing the last key of the lowest count repairs min
        p.onInsert("a"); p.onAccess("a"); p.onInsert("b"); p.onRemove("b");
        assert p.victim().equals("a");

        try { lru.put(null, 1); assert false; } catch (NullPointerException expected) { }
        try { lru.put("k", null); assert false; } catch (NullPointerException expected) { }
        try { LocalCache.builder().maximumSize(0).build(); assert false; } catch (IllegalArgumentException expected) { }
        System.out.println("policies: same requests evict A (LRU), B (LFU), A (FIFO); A B C, read A, put D evicts B; replace, invalidate, nulls refused; LFU keeps a hot key through a scan: OK");
    }

    static void expiry() {
        FakeClock clock = new FakeClock();
        List<String> log = new ArrayList<>();
        LocalCache<String, String> c = LocalCache.<String, String>builder().maximumSize(10).clock(clock)
                .expireAfterWrite(Duration.ofSeconds(10)).removalListener((k, v, cause) -> log.add(k + ":" + cause)).build();
        c.put("A", "a");                                   // t = 0, expires at 10 s
        clock.advance(Duration.ofSeconds(5));
        c.put("B", "b");                                   // t = 5, expires at 15 s
        clock.advance(Duration.ofSeconds(7));              // t = 12
        assert c.size() == 2 : "lazy: A has expired but nobody has read it, so it is still stored";
        assert c.getIfPresent("A") == null && c.size() == 1 && log.equals(List.of("A:EXPIRED"));
        assert c.getIfPresent("B").equals("b");
        clock.advance(Duration.ofSeconds(4));              // t = 16: B expired at 15 and nobody reads it
        assert c.size() == 1;
        c.cleanUp();                                       // the sweep finds it
        assert c.size() == 0 && log.equals(List.of("A:EXPIRED", "B:EXPIRED"));
        assert c.stats().expirations() == 2;

        c.put("C", "c");                                   // t = 16, expires at 26
        clock.advance(Duration.ofSeconds(8));
        c.put("C", "c2");                                  // t = 24: an overwrite restarts the clock: 34
        clock.advance(Duration.ofSeconds(8));              // t = 32
        assert "c2".equals(c.getIfPresent("C"));
        clock.advance(Duration.ofSeconds(2));              // t = 34: exactly at the deadline counts as expired
        assert c.getIfPresent("C") == null;

        // TTL per entry: one-time codes live 60 s, pages 10 minutes
        LocalCache<String, String> per = LocalCache.<String, String>builder().clock(clock)
                .expiry((k, v) -> k.startsWith("otp:") ? 60_000 : 600_000).build();
        per.put("otp:42", "913502");
        per.put("page:home", "<html>");
        clock.advance(Duration.ofSeconds(61));
        assert per.getIfPresent("otp:42") == null && per.getIfPresent("page:home") != null;
        System.out.println("expiry: A expires at 10 s but stays stored until read at 12 s; B is swept at 16 s; overwrite restarts the TTL; per-entry TTL 60 s vs 10 min: OK");
    }

    static void loading() {
        AtomicInteger calls = new AtomicInteger();
        LocalCache<String, Integer> c = LocalCache.<String, Integer>builder().maximumSize(100)
                .loader(k -> { calls.incrementAndGet(); return k.length(); }).build();
        assert c.get("hello") == 5 && c.get("hello") == 5 && calls.get() == 1;
        CacheStats s = c.stats();
        assert s.hits() == 1 && s.misses() == 1 && s.loads() == 1;

        assert c.get("ghost", k -> null) == null && c.size() == 1;     // null = no value; nothing cached
        try {
            c.get("bad", k -> { throw new IllegalStateException("database down"); });
            assert false;
        } catch (IllegalStateException expected) { }
        assert c.getIfPresent("bad") == null && c.stats().loadFailures() == 1;
        LocalCache<String, Integer> none = LocalCache.<String, Integer>builder().build();
        try { none.get("x"); assert false; } catch (IllegalStateException expected) { }
        s = c.stats();
        System.out.printf("loading and stats: loader ran once for two gets; null not cached; a failed load caches nothing; hits=%d misses=%d loads=%d failures=%d hit rate=%.2f: OK%n",
                s.hits(), s.misses(), s.loads(), s.loadFailures(), s.hitRate());
    }

    static void jdkAndFriends() {
        // The JDK's own small LRU: LinkedHashMap in access order with removeEldestEntry
        Map<String, Integer> lhm = new LinkedHashMap<>(16, 0.75f, true) {
            @Override protected boolean removeEldestEntry(Map.Entry<String, Integer> eldest) { return size() > 3; }
        };
        lhm.put("A", 1); lhm.put("B", 2); lhm.put("C", 3);
        lhm.get("A");
        lhm.put("D", 4);
        assert lhm.keySet().equals(new LinkedHashSet<>(List.of("C", "A", "D"))) : lhm.keySet();
        System.out.println("LinkedHashMap(accessOrder=true) + removeEldestEntry: A B C, get A, put D -> [C, A, D]: OK");
    }

    /** Real threads: no lost or duplicated entries, size never above capacity, values never mixed up. */
    static void hammer(String label, Cache<Integer, Integer> c, Set<Integer> removed, AtomicInteger dupes, long cap,
                       Runnable invariants) throws InterruptedException {
        int threads = 8, perThread = 5_000;
        CountDownLatch start = new CountDownLatch(1);
        AtomicLong maxSeen = new AtomicLong();
        AtomicInteger wrong = new AtomicInteger();
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < threads; t++) {
            int id = t;
            ts.add(new Thread(() -> {
                try { start.await(); } catch (InterruptedException e) { return; }
                ThreadLocalRandom r = ThreadLocalRandom.current();
                for (int i = 0; i < perThread; i++) {
                    int key = id * 1_000_000 + i;              // every key is put exactly once
                    c.put(key, key * 10);
                    int probe = r.nextInt(threads) * 1_000_000 + r.nextInt(i + 1);
                    Integer v = c.getIfPresent(probe);
                    if (v != null && v != probe * 10) wrong.incrementAndGet();
                    if (i % 64 == 0) invariants.run();
                }
            }));
        }
        Thread watcher = new Thread(() -> {
            while (!Thread.currentThread().isInterrupted()) maxSeen.accumulateAndGet(c.size(), Math::max);
        });
        ts.forEach(Thread::start);
        watcher.start();
        start.countDown();
        for (Thread t : ts) t.join();
        watcher.interrupt();
        watcher.join();
        long total = (long) threads * perThread;
        assert wrong.get() == 0 : "a read returned another key's value";
        assert dupes.get() == 0 : "an entry was removed twice";
        assert maxSeen.get() <= cap : "size reached " + maxSeen.get();
        assert removed.size() + c.size() == total : removed.size() + " + " + c.size() + " != " + total;
        int both = 0, neither = 0;
        for (int t = 0; t < threads; t++)
            for (int i = 0; i < perThread; i++) {
                int key = t * 1_000_000 + i;
                boolean in = c.getIfPresent(key) != null, out = removed.contains(key);
                if (in && out) both++;
                if (!in && !out) neither++;
            }
        assert both == 0 && neither == 0 : "both=" + both + " neither=" + neither;
        invariants.run();
        System.out.println("threads: " + label + ": " + threads + " x " + perThread + " puts and reads, capacity " + cap
                + "; largest size seen " + maxSeen.get() + "; every key is either cached or removed exactly once: OK");
    }

    static void threads() throws InterruptedException {
        for (String p : List.of("LRU", "LFU")) {
            Set<Integer> removed = ConcurrentHashMap.newKeySet();
            AtomicInteger dupes = new AtomicInteger();
            LocalCache<Integer, Integer> c = LocalCache.<Integer, Integer>builder().maximumSize(500)
                    .policy(p.equals("LRU") ? LruPolicy::new : LfuPolicy::new)
                    .removalListener((k, v, cause) -> { if (!removed.add(k)) dupes.incrementAndGet(); }).build();
            hammer("one lock, " + c.policyName(), c, removed, dupes, 500, c::checkInvariants);
        }
        Set<Integer> removed = ConcurrentHashMap.newKeySet();
        AtomicInteger dupes = new AtomicInteger();
        SegmentedCache<Integer, Integer> seg = LocalCache.<Integer, Integer>builder().maximumSize(512)
                .removalListener((k, v, cause) -> { if (!removed.add(k)) dupes.incrementAndGet(); }).buildSegmented(16);
        hammer("16 segments, LRU each", seg, removed, dupes, 512, seg::checkInvariants);
    }

    /** 100 threads miss on 5 keys at once. One future per key: 5 loads. Naive get-then-load: 100 loads. */
    static void stampede() throws Exception {
        int n = 100;
        ConcurrentHashMap<String, AtomicInteger> perKey = new ConcurrentHashMap<>();
        CacheLoader<String, String> slowDb = k -> {
            perKey.computeIfAbsent(k, x -> new AtomicInteger()).incrementAndGet();
            sleep(100);                                           // a 100 ms database query
            return "v:" + k;
        };
        LocalCache<String, String> c = LocalCache.<String, String>builder().maximumSize(100).build();
        String[] got = new String[n];
        runAll(n, i -> got[i] = c.get("k" + (i % 5), slowDb));
        for (int i = 0; i < n; i++) assert got[i].equals("v:k" + (i % 5));
        assert perKey.size() == 5 && perKey.values().stream().allMatch(a -> a.get() == 1) : perKey;
        assert c.stats().loads() == 5;

        // naive: getIfPresent, then load, then put. The barrier makes every thread miss before any load ends,
        // which is what happens in production when the load is slower than the gap between requests.
        AtomicInteger naiveLoads = new AtomicInteger();
        LocalCache<String, String> d = LocalCache.<String, String>builder().maximumSize(100).build();
        CyclicBarrier allMissed = new CyclicBarrier(n);
        runAll(n, i -> {
            String v = d.getIfPresent("home");
            if (v == null) {
                try { allMissed.await(); } catch (Exception e) { throw new RuntimeException(e); }
                naiveLoads.incrementAndGet();
                sleep(100);
                d.put("home", "page");
            }
        });
        assert naiveLoads.get() == n;

        // a failing load: every waiter gets the same exception, and the next call tries again
        AtomicInteger tries = new AtomicInteger();
        AtomicInteger failed = new AtomicInteger();
        LocalCache<String, String> e = LocalCache.<String, String>builder().build();
        runAll(20, i -> {
            try { e.get("k", k -> { tries.incrementAndGet(); sleep(100); throw new IllegalStateException("db down"); }); }
            catch (IllegalStateException ex) { failed.incrementAndGet(); }
        });
        assert failed.get() == 20 && tries.get() == 1 : "tries=" + tries.get();
        assert "ok".equals(e.get("k", k -> "ok"));

        // the load runs without the cache's lock: another key is served while it is in flight
        LocalCache<String, String> f = LocalCache.<String, String>builder().build();
        f.put("other", "x");
        CountDownLatch otherServed = new CountDownLatch(1);
        AtomicInteger sawRelease = new AtomicInteger();
        Thread slow = new Thread(() -> f.get("slow", k -> {
            try { if (otherServed.await(5, TimeUnit.SECONDS)) sawRelease.incrementAndGet(); } catch (InterruptedException ie) { }
            return "s";
        }));
        slow.start();
        sleep(50);
        assert "x".equals(f.getIfPresent("other"));
        otherServed.countDown();
        slow.join();
        assert sawRelease.get() == 1 && "s".equals(f.getIfPresent("slow"));
        System.out.println("stampede: 100 threads on 5 keys -> 5 loads (1 per key); naive check-then-load -> " + naiveLoads.get()
                + " loads; a failing load is shared by 20 waiters and retried after; other keys are served during a load: OK");
    }

    interface IntTask { void run(int i) throws Exception; }

    static void runAll(int n, IntTask task) throws InterruptedException {
        CountDownLatch start = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        AtomicInteger errors = new AtomicInteger();
        for (int i = 0; i < n; i++) {
            int id = i;
            ts.add(new Thread(() -> {
                try { start.await(); task.run(id); } catch (Exception ex) { errors.incrementAndGet(); ex.printStackTrace(); }
            }));
        }
        ts.forEach(Thread::start);
        start.countDown();
        for (Thread t : ts) t.join();
        assert errors.get() == 0;
    }

    static void sleep(long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        policies();
        expiry();
        loading();
        jdkAndFriends();
        threads();
        stampede();
        System.out.println("LocalCache: OK");
    }
}

/** Lock striping: each key belongs to one segment, chosen by its hash; each segment has its own lock and LRU list. */
final class SegmentedCache<K, V> implements Cache<K, V> {
    private final List<LocalCache<K, V>> segments;
    SegmentedCache(List<LocalCache<K, V>> segments) { this.segments = List.copyOf(segments); }
    private LocalCache<K, V> seg(K key) {
        int h = key.hashCode();
        return segments.get(Math.floorMod(h ^ (h >>> 16), segments.size()));
    }
    public V getIfPresent(K key) { return seg(key).getIfPresent(key); }
    public V get(K key, CacheLoader<K, V> loader) { return seg(key).get(key, loader); }
    public V get(K key) { return seg(key).get(key); }
    public void put(K key, V value) { seg(key).put(key, value); }
    public void invalidate(K key) { seg(key).invalidate(key); }
    public long size() { return segments.stream().mapToLong(LocalCache::size).sum(); }
    public void cleanUp() { segments.forEach(LocalCache::cleanUp); }
    public CacheStats stats() { return segments.stream().map(LocalCache::stats).reduce(new CacheStats(0, 0, 0, 0, 0, 0), CacheStats::plus); }
    void checkInvariants() { segments.forEach(LocalCache::checkInvariants); }
}
