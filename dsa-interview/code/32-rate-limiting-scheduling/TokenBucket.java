import java.util.function.LongSupplier;

/**
 * Token bucket rate limiter with lazy refill.
 * No background thread adds tokens. Each call works out how many tokens the
 * elapsed time has earned, from two stored numbers: the token count and a timestamp.
 */
public class TokenBucket {
    private final long capacity;        // most tokens the bucket can hold = largest burst
    private final long nanosPerToken;   // time to earn one token = 1 second / rate
    private final LongSupplier clock;   // returns "now" in nanoseconds (System::nanoTime in production)
    private long tokens;
    private long last;                  // the moment up to which earned tokens are already counted

    public TokenBucket(long capacity, long tokensPerSecond, LongSupplier nanoClock) {
        this.capacity = capacity;
        this.nanosPerToken = 1_000_000_000L / tokensPerSecond;
        this.clock = nanoClock;
        this.tokens = capacity;         // start full: a new client may burst at once
        this.last = nanoClock.getAsLong();
    }

    /** Take `permits` tokens if they are all there. Never waits. */
    public synchronized boolean tryAcquire(int permits) {
        refill();
        if (tokens < permits) return false;
        tokens -= permits;
        return true;
    }

    /** How long until `permits` tokens will be there. Use it for the Retry-After header. */
    public synchronized long nanosUntilAvailable(int permits) {
        refill();
        if (tokens >= permits) return 0;
        return (permits - tokens) * nanosPerToken - (clock.getAsLong() - last);
    }

    private void refill() {
        long now = clock.getAsLong();
        long earned = (now - last) / nanosPerToken;           // whole tokens earned since `last`
        if (earned > 0) {
            tokens = Math.min(capacity, tokens + Math.min(earned, capacity));
            last += earned * nanosPerToken;                   // keep the unused part of a token's time
        }
        if (tokens == capacity) last = now;                   // a full bucket earns nothing while it waits
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        final long MS = 1_000_000L, SEC = 1_000_000_000L;
        long[] now = {0};
        TokenBucket b = new TokenBucket(5, 10, () -> now[0]);   // burst 5, then 10 per second

        // A full bucket allows a burst of exactly `capacity`.
        for (int i = 0; i < 5; i++) assert b.tryAcquire(1) : "burst request " + i;
        assert !b.tryAcquire(1) : "the sixth request finds the bucket empty";
        assert b.nanosUntilAvailable(1) == 100 * MS : "one token takes 100 ms at 10 per second";

        // Lazy refill: 99 ms earns nothing, 1 ms more earns one token.
        now[0] = 99 * MS;
        assert !b.tryAcquire(1);
        assert b.nanosUntilAvailable(1) == MS;
        now[0] = 100 * MS;
        assert b.tryAcquire(1) && !b.tryAcquire(1);

        // Part of a token's time is not lost: 150 ms + 50 ms = 2 tokens, not 1.
        now[0] = 250 * MS;
        assert b.tryAcquire(1) && !b.tryAcquire(1);
        now[0] = 300 * MS;
        assert b.tryAcquire(1) && !b.tryAcquire(1);

        // A long idle period never stores more than `capacity`.
        now[0] = 3600 * SEC;
        int burst = 0;
        while (b.tryAcquire(1)) burst++;
        assert burst == 5 : "after an hour idle the burst is still 5, got " + burst;

        // Weighted requests: an expensive call can cost several tokens.
        now[0] += 300 * MS;                       // 3 tokens
        assert !b.tryAcquire(4) && b.tryAcquire(3);

        // Long run: 10 seconds of a client asking every millisecond gets rate * time + burst.
        long[] t = {0};
        TokenBucket steady = new TokenBucket(5, 10, () -> t[0]);
        int allowed = 0;
        for (int ms = 0; ms < 10_000; ms++) { t[0] = ms * MS; if (steady.tryAcquire(1)) allowed++; }
        assert allowed == 5 + 99 : "5 burst + one per 100 ms for 9.999 s, got " + allowed;

        System.out.println("TokenBucket: OK (burst 5, then 10/s; 10 s of hammering allowed " + allowed + ")");
    }
}
