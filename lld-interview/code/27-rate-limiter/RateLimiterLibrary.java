import java.time.Duration;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.ToIntFunction;

/* Page 27 · Design a rate limiter library: an in-process rate limiter that application code and an
   HTTP filter can use. The algorithms themselves are taught on DSA page 32; this file is the DESIGN.
   - RateLimiter          what callers see: tryAcquire(key) and tryAcquire(key, permits) -> Decision.
   - Decision             allowed?, which rule decided, permits remaining, and the wait before a retry.
   - Rule                 configuration: "limit permits per window", and the Algorithm that enforces it.
   - Algorithm            strategy + factory: makes the state for one key. TOKEN_BUCKET, FIXED_WINDOW,
                          SLIDING_LOG, SLIDING_COUNTER.
   - KeyState             the limit state of ONE key; thread-safe. TokenBucket, FixedWindow and
                          SlidingCounter keep an immutable State record in an AtomicReference and update
                          it with a compare-and-set (CAS) loop. SlidingLog keeps a queue of timestamps and
                          takes a lock per key instead (its state is too big to copy on every request).
   - KeyedRateLimiter     the per-key store: a ConcurrentHashMap from key to KeyState. States are made
                          lazily with computeIfAbsent, idle keys are evicted, and the rule can be reloaded
                          at run time.
   - CompositeLimiter     composite: several rules at once (3 per second AND 10 per minute); a request
                          rejected by one rule gives its permits back to the others.
   - RateLimitFilter      decorator / middleware around an HTTP Handler: KeyResolver picks the key,
                          429 + Retry-After on a rejection, RateLimit headers on every response.
   - Clock                injected time in nanoseconds. Clock.SYSTEM is System.nanoTime (monotonic);
                          FakeClock moves only when a test says so.
   main runs each algorithm on a scripted timeline, the fixed-window edge burst, composite rules,
   idle-key eviction, a rule reload, the HTTP filter, and real-thread tests. */

/** What application code sees. */
interface RateLimiter {
    Decision tryAcquire(String key, int permits);
    default Decision tryAcquire(String key) { return tryAcquire(key, 1); }
}

/** The answer to one tryAcquire. retryAfterNanos is 0 when allowed. */
record Decision(boolean allowed, Rule rule, long remaining, long retryAfterNanos) {
    static Decision allow(Rule rule, long remaining) { return new Decision(true, rule, Math.max(0, remaining), 0); }
    static Decision reject(Rule rule, long waitNanos) { return new Decision(false, rule, 0, Math.max(1, waitNanos)); }
    /** Retry-After is a whole number of seconds: round UP, or the client comes back too early. */
    long retryAfterSeconds() { return allowed ? 0 : (retryAfterNanos + 999_999_999L) / 1_000_000_000L; }
}

/** Configuration of one limit: at most `limit` permits per `window`, enforced by `algorithm`. */
record Rule(String name, long limit, Duration window, Algorithm algorithm) {
    Rule {
        Objects.requireNonNull(name, "name");
        Objects.requireNonNull(algorithm, "algorithm");
        if (limit < 1) throw new IllegalArgumentException("limit must be at least 1");
        if (window == null || window.isNegative() || window.isZero()) throw new IllegalArgumentException("window must be positive");
    }
    long windowNanos() { return window.toNanos(); }
}

/** Strategy + factory: how to make the state of one key for a rule. */
@FunctionalInterface
interface Algorithm {
    KeyState newState(Rule rule, long now);

    Algorithm TOKEN_BUCKET = TokenBucket::new;
    Algorithm FIXED_WINDOW = FixedWindow::new;
    Algorithm SLIDING_LOG = SlidingLog::new;
    Algorithm SLIDING_COUNTER = SlidingCounter::new;
}

/** The limit state of ONE key. Many threads call it at once, so every implementation is thread-safe. */
interface KeyState {
    Decision tryAcquire(int permits, long now);
    void refund(int permits, long now);   // give back permits that another rule's rejection made useless
    long lastUsed();                      // for evicting idle keys
    Rule rule();
}

/** Where "now" comes from, in nanoseconds. Only the difference between two readings means anything. */
@FunctionalInterface
interface Clock {
    long nanos();
    Clock SYSTEM = System::nanoTime;      // monotonic: it never jumps when the wall clock is corrected
}

/** A clock for tests: it moves only when told to. */
final class FakeClock implements Clock {
    private final AtomicLong now = new AtomicLong();
    public long nanos() { return now.get(); }
    void advanceMillis(long ms) { now.addAndGet(ms * 1_000_000L); }
    void setMillis(long ms) { now.set(ms * 1_000_000L); }
}

/* ======================= the four algorithms (DSA page 32 explains each one) ======================= */

/** Token bucket: holds up to `limit` tokens, earns one every window/limit; a request takes `permits`. */
final class TokenBucket implements KeyState {
    private record State(long tokens, long last) {}           // immutable: a CAS swaps both numbers together
    private final Rule rule;
    private final long capacity, nanosPerToken;
    private final AtomicReference<State> state;
    private volatile long lastUsed;

    TokenBucket(Rule rule, long now) {
        this.rule = rule;
        this.capacity = rule.limit();
        this.nanosPerToken = Math.max(1, rule.windowNanos() / rule.limit());
        this.state = new AtomicReference<>(new State(capacity, now));   // a new key starts with a full bucket
        this.lastUsed = now;
    }

    /** Lazy refill: work out what the drip would have added since `last`. Pure: it changes nothing. */
    private State refill(State s, long now) {
        if (now <= s.last()) return s;                        // another thread already moved time on: never go back
        long earned = (now - s.last()) / nanosPerToken;
        if (earned == 0) return s;
        if (s.tokens() + earned >= capacity) return new State(capacity, now);
        return new State(s.tokens() + earned, s.last() + earned * nanosPerToken);   // keep the part-token's time
    }

    public Decision tryAcquire(int permits, long now) {
        lastUsed = now;
        while (true) {
            State seen = state.get();                         // 1. read the current state
            State full = refill(seen, now);                   // 2. compute, on a private copy
            if (full.tokens() < permits) {                    //    not enough: nothing is written
                return Decision.reject(rule, full.last() + (permits - full.tokens()) * nanosPerToken - now);
            }
            State next = new State(full.tokens() - permits, full.last());
            if (state.compareAndSet(seen, next)) {            // 3. swap only if nobody changed it since step 1
                return Decision.allow(rule, next.tokens());
            }
            // another thread won the race: loop, read its state, and decide again on fresh data
        }
    }

    public void refund(int permits, long now) {
        state.updateAndGet(s -> new State(Math.min(capacity, s.tokens() + permits), s.last()));
    }

    public long lastUsed() { return lastUsed; }
    public Rule rule() { return rule; }
    long tokensNow(long now) { return refill(state.get(), now).tokens(); }
}

/** Fixed window: one counter per clock-aligned window; it resets at each window edge. */
final class FixedWindow implements KeyState {
    private record State(long start, long count) {}
    private final Rule rule;
    private final long w;
    private final AtomicReference<State> state;
    private volatile long lastUsed;

    FixedWindow(Rule rule, long now) {
        this.rule = rule;
        this.w = rule.windowNanos();
        this.state = new AtomicReference<>(new State(Math.floorDiv(now, w) * w, 0));
        this.lastUsed = now;
    }

    public Decision tryAcquire(int permits, long now) {
        lastUsed = now;
        while (true) {
            State seen = state.get();
            long start = Math.floorDiv(now, w) * w;
            State cur = start > seen.start() ? new State(start, 0) : seen;   // a new window starts at 0
            if (cur.count() + permits > rule.limit()) return Decision.reject(rule, cur.start() + w - now);
            State next = new State(cur.start(), cur.count() + permits);
            if (state.compareAndSet(seen, next)) return Decision.allow(rule, rule.limit() - next.count());
        }
    }

    public void refund(int permits, long now) {
        state.updateAndGet(s -> s.start() == Math.floorDiv(now, w) * w ? new State(s.start(), Math.max(0, s.count() - permits)) : s);
    }

    public long lastUsed() { return lastUsed; }
    public Rule rule() { return rule; }
}

/** Sliding window log: the time of every allowed permit in the last window. Exact; memory grows with the limit.
    The state is a queue, too big to copy for a CAS on every request, so this one takes a lock per key. */
final class SlidingLog implements KeyState {
    private final Rule rule;
    private final long w;
    private final ArrayDeque<Long> log = new ArrayDeque<>();
    private volatile long lastUsed;

    SlidingLog(Rule rule, long now) { this.rule = rule; this.w = rule.windowNanos(); this.lastUsed = now; }

    public synchronized Decision tryAcquire(int permits, long now) {
        lastUsed = now;
        if (!log.isEmpty() && now < log.peekLast()) now = log.peekLast();   // keep the log in time order
        while (!log.isEmpty() && log.peekFirst() <= now - w) log.pollFirst();   // forget what left the window
        if (log.size() + permits > rule.limit()) {
            long mustLeave = log.size() + permits - rule.limit();          // this many old permits must expire first
            Iterator<Long> it = log.iterator();
            long t = 0;
            for (long i = 0; i < mustLeave; i++) t = it.next();
            return Decision.reject(rule, t + w - now);
        }
        for (int i = 0; i < permits; i++) log.addLast(now);
        return Decision.allow(rule, rule.limit() - log.size());
    }

    public synchronized void refund(int permits, long now) {
        for (int i = 0; i < permits && !log.isEmpty(); i++) log.pollLast();
    }

    public long lastUsed() { return lastUsed; }
    public Rule rule() { return rule; }
}

/** Sliding window counter: this window's count plus a fading share of the previous window's count. */
final class SlidingCounter implements KeyState {
    private record State(long start, long prev, long curr) {}
    private final Rule rule;
    private final long w;
    private final AtomicReference<State> state;
    private volatile long lastUsed;

    SlidingCounter(Rule rule, long now) {
        this.rule = rule;
        this.w = rule.windowNanos();
        this.state = new AtomicReference<>(new State(Math.floorDiv(now, w) * w, 0, 0));
        this.lastUsed = now;
    }

    private State roll(State s, long now) {
        long start = Math.floorDiv(now, w) * w;
        if (start <= s.start()) return s;
        if (start == s.start() + w) return new State(start, s.curr(), 0);   // the current window becomes the previous one
        return new State(start, 0, 0);                                     // idle for two windows or more
    }

    public Decision tryAcquire(int permits, long now) {
        lastUsed = now;
        while (true) {
            State seen = state.get(), cur = roll(seen, now);
            long elapsed = Math.max(0, Math.min(w, now - cur.start()));
            double estimate = cur.prev() * (double) (w - elapsed) / w + cur.curr();   // read it out: prev fades as the window fills
            if (estimate + permits > rule.limit()) return Decision.reject(rule, waitNanos(cur, elapsed, permits));
            State next = new State(cur.start(), cur.prev(), cur.curr() + permits);
            if (state.compareAndSet(seen, next)) return Decision.allow(rule, (long) Math.floor(rule.limit() - estimate - permits));
        }
    }

    /** When will estimate + permits fit? In this window if this window's own count leaves room, else in the next. */
    private long waitNanos(State s, long elapsed, int permits) {
        long limit = rule.limit();
        if (s.curr() + permits <= limit && s.prev() > 0) {
            double at = w - (double) (limit - s.curr() - permits) * w / s.prev();   // elapsed time at which it fits
            return (long) Math.ceil(at) - elapsed;
        }
        long toNext = w - elapsed;
        if (s.curr() == 0 || permits >= limit) return toNext;
        double at = w - (double) (limit - permits) * w / s.curr();
        return toNext + Math.max(0, (long) Math.ceil(at));
    }

    public void refund(int permits, long now) {
        state.updateAndGet(s -> s.start() == Math.floorDiv(now, w) * w ? new State(s.start(), s.prev(), Math.max(0, s.curr() - permits)) : s);
    }

    public long lastUsed() { return lastUsed; }
    public Rule rule() { return rule; }
}

/* ======================= the library around the algorithms ======================= */

/** One rule, one state per key. States are created on first use and evicted when idle. */
final class KeyedRateLimiter implements RateLimiter {
    private final ConcurrentHashMap<String, KeyState> states = new ConcurrentHashMap<>();
    private final Clock clock;
    private volatile Rule rule;                                     // volatile: a reload is seen by every thread

    KeyedRateLimiter(Rule rule, Clock clock) {
        this.rule = Objects.requireNonNull(rule, "rule");
        this.clock = Objects.requireNonNull(clock, "clock");
    }

    public Decision tryAcquire(String key, int permits) {
        Objects.requireNonNull(key, "key");
        Rule r = rule;                                              // read the volatile once
        if (permits < 1 || permits > r.limit()) throw new IllegalArgumentException("permits must be 1.." + r.limit() + ", was " + permits);
        long now = clock.nanos();
        KeyState s = states.computeIfAbsent(key, k -> r.algorithm().newState(r, now));   // made once per key, lazily
        if (s.rule() != r) {                                        // the rule was reloaded: move this key to it
            s = states.compute(key, (k, old) -> old == null || old.rule() != r ? r.algorithm().newState(r, now) : old);
        }
        return s.tryAcquire(permits, now);
    }

    /** Give permits back, for a CompositeLimiter whose other rule said no. */
    void refund(String key, int permits) {
        KeyState s = states.get(key);
        if (s != null) s.refund(permits, clock.nanos());
    }

    /** New limits at run time. Each key moves to the new rule on its next request, with a fresh state. */
    void reload(Rule next) { rule = Objects.requireNonNull(next, "rule"); }

    /** Removes keys idle for at least `idle`. The idle time must be at least one window: by then a fresh
        state (full bucket, empty window) is the same as the one thrown away, so nobody gains or loses. */
    int evictIdle(Duration idle) {
        if (idle.compareTo(rule.window()) < 0) throw new IllegalArgumentException("idle time shorter than the window would forget recent requests");
        long now = clock.nanos(), limit = idle.toNanos();
        int removed = 0;
        for (Map.Entry<String, KeyState> e : states.entrySet()) {   // weakly consistent: safe while others write
            if (now - e.getValue().lastUsed() >= limit && states.remove(e.getKey(), e.getValue())) removed++;
        }
        return removed;
    }

    int keys() { return states.size(); }
    Rule rule() { return rule; }
}

/** Several rules at once: allowed only if every rule allows. A rejection refunds the rules that said yes. */
final class CompositeLimiter implements RateLimiter {
    private final List<KeyedRateLimiter> limiters;

    CompositeLimiter(List<KeyedRateLimiter> limiters) {
        if (limiters.isEmpty()) throw new IllegalArgumentException("at least one rule");
        this.limiters = List.copyOf(limiters);
    }

    public Decision tryAcquire(String key, int permits) {
        List<KeyedRateLimiter> took = new ArrayList<>();
        Decision tightest = null;
        for (KeyedRateLimiter l : limiters) {
            Decision d = l.tryAcquire(key, permits);
            if (!d.allowed()) {
                for (KeyedRateLimiter t : took) t.refund(key, permits);   // a refused request must not use up the other rules
                return d;
            }
            took.add(l);
            if (tightest == null || d.remaining() < tightest.remaining()) tightest = d;
        }
        return tightest;
    }
}

/* ======================= HTTP: the limiter as middleware ======================= */

record Request(String method, String path, String ip, Map<String, String> headers) {}
record Response(int status, Map<String, String> headers, String body) {}

@FunctionalInterface
interface Handler { Response handle(Request request); }

/** Which key a request is limited by. */
@FunctionalInterface
interface KeyResolver {
    String keyFor(Request request);

    /** The API key if there is one, otherwise the client's IP address. */
    static KeyResolver apiKeyOrIp() {
        return r -> {
            String k = r.headers().get("X-Api-Key");
            return k != null ? "key:" + k : "ip:" + r.ip();
        };
    }
}

/** Decorator: the same interface as the handler it wraps, with the limit checked first. */
final class RateLimitFilter implements Handler {
    private final Handler next;
    private final RateLimiter limiter;
    private final KeyResolver keys;
    private final ToIntFunction<Request> cost;                       // weighted endpoints: an export costs 5

    RateLimitFilter(Handler next, RateLimiter limiter, KeyResolver keys, ToIntFunction<Request> cost) {
        this.next = next; this.limiter = limiter; this.keys = keys; this.cost = cost;
    }

    public Response handle(Request req) {
        Decision d = limiter.tryAcquire(keys.keyFor(req), cost.applyAsInt(req));
        Map<String, String> h = new LinkedHashMap<>();
        Rule r = d.rule();
        h.put("RateLimit-Policy", "\"" + r.name() + "\";q=" + r.limit() + ";w=" + r.window().toSeconds());   // IETF draft
        h.put("RateLimit", "\"" + r.name() + "\";a=" + d.remaining());                                      // IETF draft
        h.put("X-RateLimit-Limit", String.valueOf(r.limit()));                                                // common, not a standard
        h.put("X-RateLimit-Remaining", String.valueOf(d.remaining()));
        if (!d.allowed()) {
            h.put("Retry-After", String.valueOf(d.retryAfterSeconds()));                                     // RFC 9110: seconds
            return new Response(429, h, "Too Many Requests");                                                 // RFC 6585
        }
        Response res = next.handle(req);
        Map<String, String> all = new LinkedHashMap<>(res.headers());
        all.putAll(h);
        return new Response(res.status(), all, res.body());
    }
}

/* ======================= demo and checks ======================= */

/** A token bucket WITHOUT a CAS: read, decide, write. `gap` runs between the read and the write. */
final class NaiveTokenBucket {
    private long tokens;
    private final Runnable gap;
    NaiveTokenBucket(long tokens, Runnable gap) { this.tokens = tokens; this.gap = gap; }
    boolean tryAcquire() {
        long seen = tokens;              // read
        gap.run();                       // another thread runs here
        if (seen < 1) return false;      // decide on what was read
        tokens = seen - 1;               // write: overwrites the other thread's write (a lost update)
        return true;
    }
}

public class RateLimiterLibrary {
    static final Map<String, Algorithm> ALGOS = new LinkedHashMap<>();
    static {
        ALGOS.put("token bucket", Algorithm.TOKEN_BUCKET);
        ALGOS.put("fixed window", Algorithm.FIXED_WINDOW);
        ALGOS.put("sliding log", Algorithm.SLIDING_LOG);
        ALGOS.put("sliding counter", Algorithm.SLIDING_COUNTER);
    }

    static Rule rule(String name, long limit, long windowSeconds, Algorithm a) {
        return new Rule(name, limit, Duration.ofSeconds(windowSeconds), a);
    }

    /** Sends n requests for `key` at the clock's current time; returns how many were allowed. */
    static int burst(RateLimiter l, String key, int n) {
        int ok = 0;
        for (int i = 0; i < n; i++) if (l.tryAcquire(key).allowed()) ok++;
        return ok;
    }

    /** Each algorithm, 5 permits per 10 s, on the same scripted timeline. */
    static void timeline() {
        // t = 0 s: 6 requests; t = 4 s: 1; t = 10.5 s: 3; t = 12 s: 1
        Map<String, String> got = new LinkedHashMap<>();
        Map<String, Long> firstRetry = new LinkedHashMap<>();
        for (var e : ALGOS.entrySet()) {
            FakeClock c = new FakeClock();
            KeyedRateLimiter l = new KeyedRateLimiter(rule("5 per 10 s", 5, 10, e.getValue()), c);
            int a = burst(l, "alice", 5);
            Decision sixth = l.tryAcquire("alice");
            c.setMillis(4_000);
            int b = burst(l, "alice", 1);
            c.setMillis(10_500);
            int d = burst(l, "alice", 3);
            c.setMillis(12_000);
            int f = burst(l, "alice", 1);
            assert a == 5 && !sixth.allowed();
            got.put(e.getKey(), a + "/6, " + b + "/1, " + d + "/3, " + f + "/1");
            firstRetry.put(e.getKey(), sixth.retryAfterNanos() / 1_000_000);
        }
        assert got.get("token bucket").equals("5/6, 1/1, 3/3, 1/1") : got;   // 2 s per token: 2 earned by 4 s, 3 more by 10.5 s, 1 by 12 s
        assert got.get("fixed window").equals("5/6, 0/1, 3/3, 1/1") : got;   // a new window at 10 s
        assert got.get("sliding log").equals("5/6, 0/1, 3/3, 1/1") : got;    // the five from 0 s leave the log at 10 s
        assert got.get("sliding counter").equals("5/6, 0/1, 0/3, 1/1") : got; // at 10.5 s: 5 x 0.95 = 4.75 still counts; at 12 s: 5 x 0.8 = 4
        assert firstRetry.get("token bucket") == 2_000 && firstRetry.get("fixed window") == 10_000
            && firstRetry.get("sliding log") == 10_000 && firstRetry.get("sliding counter") == 12_000 : firstRetry;
        System.out.println("timeline (5 per 10 s; 6 at 0 s, 1 at 4 s, 3 at 10.5 s, 1 at 12 s): " + got
            + "; first Retry-After in ms " + firstRetry + ": OK");
    }

    /** The fixed window's edge: 5 just before 10 s and 5 just after. */
    static void edgeBurst() {
        Map<String, Integer> passed = new LinkedHashMap<>();
        for (var e : ALGOS.entrySet()) {
            FakeClock c = new FakeClock();
            KeyedRateLimiter l = new KeyedRateLimiter(rule("5 per 10 s", 5, 10, e.getValue()), c);
            c.setMillis(9_900);
            int a = burst(l, "bob", 5);
            c.setMillis(10_100);
            int b = burst(l, "bob", 5);
            passed.put(e.getKey(), a + b);
        }
        assert passed.get("fixed window") == 10;            // twice the limit within 0.2 s
        assert passed.get("sliding log") == 5;
        assert passed.get("sliding counter") == 5;          // 5 x 0.99 + 1 > 5
        assert passed.get("token bucket") == 5;
        System.out.println("edge burst (5 at 9.9 s, 5 at 10.1 s): passed " + passed + ": OK");
    }

    /** 3 per second AND 10 per minute. */
    static void composite() {
        FakeClock c = new FakeClock();
        KeyedRateLimiter perSecond = new KeyedRateLimiter(rule("per-second", 3, 1, Algorithm.TOKEN_BUCKET), c);
        KeyedRateLimiter perMinute = new KeyedRateLimiter(rule("per-minute", 10, 60, Algorithm.FIXED_WINDOW), c);
        CompositeLimiter both = new CompositeLimiter(List.of(perSecond, perMinute));
        int[] perSec = new int[6];
        for (int s = 0; s < 6; s++) {
            c.setMillis(s * 1_000L);
            perSec[s] = burst(both, "carol", 5);
        }
        assert java.util.Arrays.equals(perSec, new int[] {3, 3, 3, 1, 0, 0}) : java.util.Arrays.toString(perSec);
        c.setMillis(5_000);
        Decision d = both.tryAcquire("carol");
        assert !d.allowed() && d.rule().name().equals("per-minute") && d.retryAfterSeconds() == 55;
        // the per-second rule was refunded each time the per-minute rule said no, so its bucket is full
        assert perSecond.tryAcquire("carol", 3).allowed();
        System.out.println("composite (3/s AND 10/min, 5 requests a second): allowed per second "
            + java.util.Arrays.toString(perSec) + "; then refused by per-minute, Retry-After 55 s; per-second refunded: OK");
    }

    /** Idle keys are removed; a returning key gets a fresh state that is no different from the old one. */
    static void eviction() {
        FakeClock c = new FakeClock();
        KeyedRateLimiter l = new KeyedRateLimiter(rule("10 per minute", 10, 60, Algorithm.TOKEN_BUCKET), c);
        for (int i = 0; i < 1000; i++) l.tryAcquire("user" + i);
        c.setMillis(30_000);
        for (int i = 0; i < 500; i++) l.tryAcquire("user" + i);
        c.setMillis(70_000);
        assert l.keys() == 1000;
        int removed = l.evictIdle(Duration.ofSeconds(60));
        assert removed == 500 && l.keys() == 500;            // only user500..user999, idle for 70 s
        Decision back = l.tryAcquire("user999");
        assert back.allowed() && back.remaining() == 9;      // a full bucket, as it would have been anyway
        boolean refused = false;
        try { l.evictIdle(Duration.ofSeconds(10)); } catch (IllegalArgumentException ex) { refused = true; }
        assert refused;
        System.out.println("eviction: 1000 keys, 500 idle for 70 s removed; a returning key starts full; idle time below the window refused: OK");
    }

    /** New limits at run time. */
    static void reload() {
        FakeClock c = new FakeClock();
        KeyedRateLimiter l = new KeyedRateLimiter(rule("free", 5, 10, Algorithm.TOKEN_BUCKET), c);
        assert burst(l, "dave", 6) == 5;
        l.reload(rule("pro", 20, 10, Algorithm.SLIDING_COUNTER));
        Decision d = l.tryAcquire("dave");
        assert d.allowed() && d.rule().name().equals("pro") && d.remaining() == 19;
        assert burst(l, "dave", 30) == 19;
        boolean refused = false;
        try { l.tryAcquire("dave", 21); } catch (IllegalArgumentException ex) { refused = true; }
        assert refused;                                       // more permits than the limit can never pass
        System.out.println("reload: free 5/10 s -> pro 20/10 s with a different algorithm, no restart; 21 permits refused as an error: OK");
    }

    /** The filter in front of a handler. */
    static void http() {
        FakeClock c = new FakeClock();
        KeyedRateLimiter l = new KeyedRateLimiter(rule("api", 10, 60, Algorithm.TOKEN_BUCKET), c);
        Handler app = req -> new Response(200, Map.of("Content-Type", "text/plain"), "hello " + req.path());
        Handler withLimit = new RateLimitFilter(app, l, KeyResolver.apiKeyOrIp(), req -> req.path().startsWith("/export") ? 5 : 1);
        Request ok = new Request("GET", "/orders", "10.0.0.7", Map.of("X-Api-Key", "k1"));
        Request export = new Request("GET", "/export", "10.0.0.7", Map.of("X-Api-Key", "k1"));
        Response r1 = withLimit.handle(ok);
        assert r1.status() == 200 && r1.headers().get("RateLimit").equals("\"api\";a=9") && r1.body().equals("hello /orders");
        assert r1.headers().get("RateLimit-Policy").equals("\"api\";q=10;w=60");
        Response r2 = withLimit.handle(export);                 // costs 5: 4 left
        assert r2.status() == 200 && r2.headers().get("X-RateLimit-Remaining").equals("4");
        Response r3 = withLimit.handle(export);                 // needs 5, has 4: wait for one token = 6 s
        assert r3.status() == 429 && r3.headers().get("Retry-After").equals("6") : r3;
        Response other = withLimit.handle(new Request("GET", "/orders", "10.0.0.7", Map.of()));
        assert other.status() == 200;                           // no API key: limited by IP, a different key
        System.out.println("http: 200 with RateLimit \"api\";a=9; export costs 5; 429 with Retry-After: 6; same IP without a key is a separate key: OK");
    }

    /* ---------- real threads ---------- */

    static void runThreads(int n, Runnable body) throws InterruptedException {
        CountDownLatch go = new CountDownLatch(1);
        AtomicInteger errors = new AtomicInteger();
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < n; i++) ts.add(new Thread(() -> {
            try { go.await(); body.run(); } catch (Throwable ex) { errors.incrementAndGet(); ex.printStackTrace(); }
        }));
        ts.forEach(Thread::start);
        go.countDown();
        for (Thread t : ts) t.join();
        assert errors.get() == 0;
    }

    /** 16 threads hammer ONE key. The clock is frozen during each phase and moves between phases, so
        the right answer per phase is known: it must equal what one thread gets on the same schedule. */
    static void threads() throws Exception {
        int threads = 16, tries = 100, phases = 12;
        long stepMs = 2_500;                                  // a quarter of the 10 s window
        for (var e : ALGOS.entrySet()) {
            int[] multi = new int[phases], single = new int[phases];
            for (int pass = 0; pass < 2; pass++) {
                FakeClock c = new FakeClock();
                KeyedRateLimiter l = new KeyedRateLimiter(rule("50 per 10 s", 50, 10, e.getValue()), c);
                int[] out = pass == 0 ? multi : single;
                for (int p = 0; p < phases; p++) {
                    c.setMillis(p * stepMs + 1);
                    AtomicInteger allowed = new AtomicInteger();
                    if (pass == 0) runThreads(threads, () -> { for (int i = 0; i < tries; i++) if (l.tryAcquire("hot").allowed()) allowed.incrementAndGet(); });
                    else for (int i = 0; i < threads * tries; i++) if (l.tryAcquire("hot").allowed()) allowed.incrementAndGet();
                    out[p] = allowed.get();
                }
            }
            assert java.util.Arrays.equals(multi, single) : e.getKey() + " " + java.util.Arrays.toString(multi) + " vs " + java.util.Arrays.toString(single);
            // the invariant itself: no 4 consecutive phases (one window) let more through than the rule allows
            for (int p = 0; p + 4 <= phases; p++) {
                int sum = multi[p] + multi[p + 1] + multi[p + 2] + multi[p + 3];
                if (e.getKey().equals("token bucket")) assert sum <= 50 + 50 * 3 / 4 : sum;   // capacity + rate x 7.5 s
                else if (e.getKey().equals("fixed window")) assert sum <= 100 : sum;          // any 10 s span touches 2 windows
                else assert sum <= 50 : e.getKey() + " " + sum;                               // exact, or never above the estimate
            }
            assert multi[0] == 50;                             // the first phase: exactly the limit, never more
        }
        System.out.println("threads: 16 threads x 100 tries on one key, 12 phases, each algorithm: same counts as one thread; never above the limit in a window: OK");
    }

    /** The clock moves WHILE threads hammer: real contention on a bucket that keeps refilling. */
    static void movingClock() throws Exception {
        FakeClock c = new FakeClock();
        KeyedRateLimiter l = new KeyedRateLimiter(rule("100 per s", 100, 1, Algorithm.TOKEN_BUCKET), c);
        AtomicInteger allowed = new AtomicInteger();
        AtomicBoolean stop = new AtomicBoolean();
        CountDownLatch running = new CountDownLatch(8);
        List<Thread> workers = new ArrayList<>();
        for (int i = 0; i < 8; i++) workers.add(new Thread(() -> {
            running.countDown();
            while (!stop.get()) if (l.tryAcquire("hot").allowed()) allowed.incrementAndGet();
        }));
        workers.forEach(Thread::start);
        running.await();                                      // every worker is hammering before time moves
        for (int i = 0; i < 2_000; i++) { c.advanceMillis(1); java.util.concurrent.locks.LockSupport.parkNanos(20_000); }
        stop.set(true);
        for (Thread t : workers) t.join();
        assert allowed.get() <= 100 + 2_000 / 10 : allowed.get();   // capacity + 1 token per 10 ms of fake time
        assert allowed.get() >= 100;                                   // the full bucket at least
        System.out.println("moving clock: 8 threads while the fake clock runs 2 s; allowed never above 100 + 200 = 300: OK");
    }

    /** The real clock, System.nanoTime. */
    static void realClock() throws Exception {
        KeyedRateLimiter l = new KeyedRateLimiter(rule("200 per s", 200, 1, Algorithm.TOKEN_BUCKET), Clock.SYSTEM);
        AtomicInteger allowed = new AtomicInteger();
        long t0 = System.nanoTime(), end = t0 + 300_000_000L;
        runThreads(8, () -> { while (System.nanoTime() < end) if (l.tryAcquire("hot").allowed()) allowed.incrementAndGet(); });
        long elapsed = System.nanoTime() - t0;
        long bound = 200 + elapsed / 5_000_000L + 1;           // capacity + one token per 5 ms
        assert allowed.get() <= bound : allowed.get() + " > " + bound;
        assert allowed.get() >= 200;
        System.out.println("real clock: 8 threads for 0.3 s at 200/s; allowed within capacity + rate x time: OK");
    }

    /** The lost update: without a CAS, 8 threads that all read 5 tokens all get through. */
    static void lostUpdate() throws Exception {
        CyclicBarrier allRead = new CyclicBarrier(8);
        NaiveTokenBucket naive = new NaiveTokenBucket(5, () -> { try { allRead.await(); } catch (Exception e) { throw new RuntimeException(e); } });
        AtomicInteger naiveOk = new AtomicInteger();
        runThreads(8, () -> { if (naive.tryAcquire()) naiveOk.incrementAndGet(); });
        assert naiveOk.get() == 8;                             // 8 allowed with 5 tokens

        FakeClock c = new FakeClock();
        KeyedRateLimiter cas = new KeyedRateLimiter(rule("5 per 10 s", 5, 10, Algorithm.TOKEN_BUCKET), c);
        AtomicInteger casOk = new AtomicInteger();
        runThreads(8, () -> { if (cas.tryAcquire("k").allowed()) casOk.incrementAndGet(); });
        assert casOk.get() == 5;
        System.out.println("lost update: naive read-decide-write lets 8 of 8 through with 5 tokens; the CAS loop lets exactly 5: OK");
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        timeline();
        edgeBurst();
        composite();
        eviction();
        reload();
        http();
        lostUpdate();
        threads();
        movingClock();
        realClock();
        System.out.println("RateLimiterLibrary: OK");
    }
}
