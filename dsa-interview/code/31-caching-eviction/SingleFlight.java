import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;

/**
 * Single flight: when many threads miss on the same key at once, one of them
 * loads the value and the rest wait for that one result.
 */
public class SingleFlight<K, V> {
    private final ConcurrentHashMap<K, CompletableFuture<V>> inFlight = new ConcurrentHashMap<>();
    private final AtomicInteger waiting = new AtomicInteger();

    public V load(K key, Function<K, V> loader) {
        CompletableFuture<V> mine = new CompletableFuture<>();
        CompletableFuture<V> theirs = inFlight.putIfAbsent(key, mine);   // atomic: exactly one thread wins
        if (theirs != null) {                      // someone is already loading this key
            waiting.incrementAndGet();
            try { return theirs.join(); }          // wait for their result (or their exception)
            finally { waiting.decrementAndGet(); }
        }
        try {
            V value = loader.apply(key);           // the one real call to the database
            mine.complete(value);
            return value;
        } catch (RuntimeException e) {
            mine.completeExceptionally(e);         // waiters fail too, instead of hanging
            throw e;
        } finally {
            inFlight.remove(key, mine);            // the next miss starts a fresh load
        }
    }

    public int waiting() { return waiting.get(); }

    // ---- test harness ----
    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        SingleFlight<String, String> flight = new SingleFlight<>();
        AtomicInteger dbCalls = new AtomicInteger();
        CountDownLatch release = new CountDownLatch(1);
        Function<String, String> slowLoader = key -> {
            dbCalls.incrementAndGet();
            try { release.await(); } catch (InterruptedException e) { throw new IllegalStateException(e); }
            return "value-of-" + key;
        };

        int threads = 8;
        List<CompletableFuture<String>> results = new ArrayList<>();
        for (int i = 0; i < threads; i++)
            results.add(CompletableFuture.supplyAsync(() -> flight.load("hot", slowLoader), r -> new Thread(r).start()));
        while (flight.waiting() < threads - 1) Thread.onSpinWait();   // 1 loader is blocked, 7 are waiting on it
        release.countDown();                                          // now let the database answer
        for (CompletableFuture<String> r : results) assert r.get().equals("value-of-hot");
        assert dbCalls.get() == 1 : "8 concurrent misses must cause 1 load, saw " + dbCalls.get();

        // Nothing is remembered after the flight lands: the next miss loads again.
        assert flight.load("hot", k -> { dbCalls.incrementAndGet(); return "again"; }).equals("again");
        assert dbCalls.get() == 2;

        // Different keys do not wait for each other.
        assert flight.load("other", k -> "x").equals("x");

        // A failed load reaches the caller and is not kept.
        try { flight.load("bad", k -> { throw new IllegalStateException("db down"); }); assert false; }
        catch (IllegalStateException expected) { assert expected.getMessage().equals("db down"); }
        assert flight.load("bad", k -> "recovered").equals("recovered");

        // Waiters see the loader's failure wrapped in CompletionException.
        CountDownLatch fail = new CountDownLatch(1);
        Function<String, String> failing = k -> {
            try { fail.await(); } catch (InterruptedException e) { throw new IllegalStateException(e); }
            throw new IllegalStateException("db down");
        };
        CompletableFuture<String> a = CompletableFuture.supplyAsync(() -> flight.load("k", failing), r -> new Thread(r).start());
        CompletableFuture<String> b = CompletableFuture.supplyAsync(() -> flight.load("k", failing), r -> new Thread(r).start());
        while (flight.waiting() < 1) Thread.onSpinWait();
        fail.countDown();
        int failed = 0;
        for (CompletableFuture<String> f : List.of(a, b))
            try { f.join(); } catch (CompletionException e) { failed++; }
        assert failed == 2;

        System.out.println("SingleFlight: OK (8 concurrent misses, 1 load)");
    }
}
