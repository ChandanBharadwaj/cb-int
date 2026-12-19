import java.util.function.LongSupplier;

/**
 * Circuit breaker as a three-state machine.
 * CLOSED: calls pass; count failures in a row. OPEN: calls fail at once, without
 * touching the dependency. HALF_OPEN: after a wait, one trial call decides.
 */
public class CircuitBreaker {
    public enum State { CLOSED, OPEN, HALF_OPEN }

    private final int failureThreshold;   // failures in a row that open the breaker
    private final long openNanos;         // how long to stay open before a trial call
    private final LongSupplier clock;
    private State state = State.CLOSED;
    private int failures;
    private long openedAt;

    public CircuitBreaker(int failureThreshold, long openNanos, LongSupplier nanoClock) {
        this.failureThreshold = failureThreshold;
        this.openNanos = openNanos;
        this.clock = nanoClock;
    }

    /** Ask before each call. false means: do not call, fail fast or use a fallback. */
    public synchronized boolean allowRequest() {
        if (state == State.CLOSED) return true;
        if (state == State.OPEN && clock.getAsLong() - openedAt >= openNanos) {
            state = State.HALF_OPEN;      // the wait is over: let exactly one trial call through
            return true;
        }
        return false;                     // OPEN and still waiting, or a trial is already running
    }

    public synchronized void recordSuccess() {
        failures = 0;
        state = State.CLOSED;             // a successful trial closes the breaker
    }

    public synchronized void recordFailure() {
        failures++;
        if (state == State.HALF_OPEN || failures >= failureThreshold) {
            state = State.OPEN;           // a failed trial re-opens it for another full wait
            openedAt = clock.getAsLong();
        }
    }

    public synchronized State state() { return state; }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        final long SEC = 1_000_000_000L;
        long[] now = {0};
        CircuitBreaker cb = new CircuitBreaker(3, 10 * SEC, () -> now[0]);

        // Two failures and a success: the count resets, the breaker stays closed.
        cb.recordFailure(); cb.recordFailure(); cb.recordSuccess();
        cb.recordFailure(); cb.recordFailure();
        assert cb.state() == State.CLOSED && cb.allowRequest();

        // The third failure in a row opens it. Calls are now refused without being tried.
        cb.recordFailure();
        assert cb.state() == State.OPEN;
        now[0] = 9 * SEC;
        assert !cb.allowRequest();

        // After the wait: exactly one trial call is let through.
        now[0] = 10 * SEC;
        assert cb.allowRequest() && cb.state() == State.HALF_OPEN;
        assert !cb.allowRequest() : "only one trial at a time";

        // The trial fails: open again, and the wait starts from now.
        cb.recordFailure();
        assert cb.state() == State.OPEN;
        now[0] = 19 * SEC;
        assert !cb.allowRequest();
        now[0] = 20 * SEC;
        assert cb.allowRequest();

        // The trial succeeds: closed, and the failure count starts from zero.
        cb.recordSuccess();
        assert cb.state() == State.CLOSED && cb.allowRequest();
        cb.recordFailure(); cb.recordFailure();
        assert cb.state() == State.CLOSED;

        System.out.println("CircuitBreaker: OK (closed -> open -> half-open -> open -> half-open -> closed)");
    }
}
