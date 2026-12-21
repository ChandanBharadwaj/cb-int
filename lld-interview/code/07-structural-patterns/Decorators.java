import java.io.BufferedInputStream;
import java.io.ByteArrayInputStream;
import java.io.DataInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/* Page 07 · Structural patterns: decorator.
   A PriceClient asks a remote price service for the price of a product (in paise).
   The network is flaky: the first call for each product times out.
   Before        behaviour added by subclassing: one subclass per combination, in a fixed order.
   Decorator     LoggingClient, RetryingClient and CachingClient are each a PriceClient
                 and hold another PriceClient (through the small ClientDecorator base).
                 Stack them in any order.
   Order         the same three layers in three orders give different logs and call counts:
                 that is what the page's stack widget shows.
   JDK:          java.io streams (BufferedInputStream wraps any InputStream),
                 Collections.unmodifiableList / synchronizedList.
   main() asserts each claim the page makes. */
public class Decorators {

    interface PriceClient {
        long price(String sku);
    }

    /* The real thing: a remote service that times out on the first call for each product. */
    static final class RemotePriceClient implements PriceClient {
        private final Map<String, Long> prices = Map.of("tea", 25_000L, "mug", 39_900L);
        private final Set<String> failedOnce = new HashSet<>();
        int calls;

        @Override
        public long price(String sku) {
            calls++;
            if (failedOnce.add(sku)) throw new IllegalStateException("timeout");
            Long p = prices.get(sku);
            if (p == null) throw new IllegalArgumentException("unknown sku " + sku);
            return p;
        }
    }

    /* ---------------- before: behaviour by inheritance ---------------- */
    static class LoggingRemoteClient extends PriceClientBase {
        final List<String> log = new ArrayList<>();

        @Override
        public long price(String sku) {
            log.add("price(" + sku + ")");
            return super.price(sku);
        }
    }

    static class RetryingLoggingRemoteClient extends LoggingRemoteClient {   // and Caching..., CachingRetrying...
        @Override
        public long price(String sku) {
            try { return super.price(sku); } catch (IllegalStateException e) { return super.price(sku); }
        }
    }

    static class PriceClientBase implements PriceClient {                    // stands in for the remote class
        final RemotePriceClient remote = new RemotePriceClient();
        @Override
        public long price(String sku) { return remote.price(sku); }
    }

    /* ---------------- decorators: same interface, hold the next one ---------------- */
    /* Optional base class: it only holds the wrapped object. */
    abstract static class ClientDecorator implements PriceClient {
        protected final PriceClient inner;

        ClientDecorator(PriceClient inner) { this.inner = inner; }
    }

    static final class LoggingClient extends ClientDecorator {
        private final List<String> log;

        LoggingClient(PriceClient inner, List<String> log) {
            super(inner);
            this.log = log;
        }

        @Override
        public long price(String sku) {
            try {
                long p = inner.price(sku);
                log.add("price(" + sku + ") = " + p);
                return p;
            } catch (RuntimeException e) {
                log.add("price(" + sku + ") failed: " + e.getMessage());
                throw e;
            }
        }
    }

    static final class RetryingClient extends ClientDecorator {
        private final int maxAttempts;

        RetryingClient(PriceClient inner, int maxAttempts) {
            super(inner);
            this.maxAttempts = maxAttempts;
        }

        @Override
        public long price(String sku) {
            for (int attempt = 1; ; attempt++) {
                try {
                    return inner.price(sku);
                } catch (IllegalStateException e) {        // only timeouts are worth retrying
                    if (attempt == maxAttempts) throw e;
                }
            }
        }
    }

    static final class CachingClient extends ClientDecorator {
        private final Map<String, Long> cache = new HashMap<>();

        CachingClient(PriceClient inner) { super(inner); }

        @Override
        public long price(String sku) {
            Long hit = cache.get(sku);
            if (hit != null) return hit;
            long p = inner.price(sku);                       // a failure is not cached
            cache.put(sku, p);
            return p;
        }
    }

    /* ---------------- a JDK-style stream decorator ---------------- */
    static final class CountingInputStream extends FilterInputStream {
        long bytes;

        CountingInputStream(InputStream in) { super(in); }

        @Override
        public int read() throws IOException {
            int b = super.read();
            if (b != -1) bytes++;
            return b;
        }

        @Override
        public int read(byte[] buf, int off, int len) throws IOException {
            int n = super.read(buf, off, len);
            if (n > 0) bytes += n;
            return n;
        }
    }

    static boolean throwsOn(Runnable r) {
        try { r.run(); return false; } catch (RuntimeException e) { return true; }
    }

    public static void main(String[] args) throws IOException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before: a subclass per combination; the order is fixed by the class tree
        RetryingLoggingRemoteClient sub = new RetryingLoggingRemoteClient();
        assert sub.price("tea") == 25_000;
        assert sub.log.size() == 2;                                   // logs every attempt; to log once, write another class

        // the bare remote fails the first time
        RemotePriceClient bare = new RemotePriceClient();
        assert throwsOn(() -> bare.price("tea"));

        // order A: Logging(Retry(Cache(remote))): one log line per request, hits logged too
        RemotePriceClient ra = new RemotePriceClient();
        List<String> logA = new ArrayList<>();
        PriceClient a = new LoggingClient(new RetryingClient(new CachingClient(ra), 3), logA);
        assert a.price("tea") == 25_000 && a.price("tea") == 25_000;
        assert ra.calls == 2;                                         // fail + success; the second request was a cache hit
        assert logA.equals(List.of("price(tea) = 25000", "price(tea) = 25000"));

        // order B: Retry(Logging(Cache(remote))): one log line per attempt, so the failure is visible
        RemotePriceClient rb = new RemotePriceClient();
        List<String> logB = new ArrayList<>();
        PriceClient b = new RetryingClient(new LoggingClient(new CachingClient(rb), logB), 3);
        assert b.price("tea") == 25_000 && b.price("tea") == 25_000;
        assert rb.calls == 2;
        assert logB.equals(List.of("price(tea) failed: timeout", "price(tea) = 25000", "price(tea) = 25000"));

        // order C: Cache(Logging(Retry(remote))): cache hits never reach the logger
        RemotePriceClient rc = new RemotePriceClient();
        List<String> logC = new ArrayList<>();
        PriceClient c = new CachingClient(new LoggingClient(new RetryingClient(rc, 3), logC));
        assert c.price("tea") == 25_000 && c.price("tea") == 25_000 && c.price("tea") == 25_000;
        assert rc.calls == 2;
        assert logC.equals(List.of("price(tea) = 25000"));             // three requests, one log line

        // no retry layer: the timeout reaches the caller, and the failure is not cached
        RemotePriceClient rd = new RemotePriceClient();
        PriceClient d = new CachingClient(rd);
        assert throwsOn(() -> d.price("mug"));
        assert d.price("mug") == 39_900 && rd.calls == 2;

        // java.io: each wrapper is an InputStream holding an InputStream
        byte[] data = {0, 0, 1, 44, 7};                                // the int 300, then one more byte
        CountingInputStream counter = new CountingInputStream(new ByteArrayInputStream(data));
        try (DataInputStream in = new DataInputStream(new BufferedInputStream(counter))) {
            assert in.readInt() == 300;                                // DataInputStream adds "read an int"
            assert in.read() == 7;
        }
        assert counter.bytes == 5;                                     // BufferedInputStream read all 5 in one go
        assert BufferedInputStream.class.getSuperclass() == FilterInputStream.class;

        // Collections: wrappers that add a rule around any List, and stay views of it
        List<String> base = new ArrayList<>(List.of("tea"));
        List<String> readOnly = Collections.unmodifiableList(base);
        assert throwsOn(() -> readOnly.add("mug"));
        base.add("mug");
        assert readOnly.equals(List.of("tea", "mug"));                 // a view: it sees later changes
        List<String> locked = Collections.synchronizedList(base);
        locked.add("cup");
        assert base.size() == 3;

        System.out.println("subclass Retrying(Logging(remote)): 2 log lines, order fixed by the class tree");
        System.out.println("Logging(Retry(Cache)): 2 requests, 2 log lines, 2 remote calls");
        System.out.println("Retry(Logging(Cache)): the failed attempt is logged too");
        System.out.println("Cache(Logging(Retry)): 3 requests, 1 log line");
        System.out.println("java.io: DataInputStream(BufferedInputStream(counter)) read 300");
        System.out.println("Decorators: OK");
    }
}
