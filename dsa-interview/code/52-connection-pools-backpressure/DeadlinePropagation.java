import java.util.*;
import java.util.function.LongSupplier;

/**
 * Deadline propagation: a request arrives with a time budget; every downstream call gets
 * min(its own timeout, what is left of the budget minus a small reserve), the database gets the rest as
 * statement_timeout, and work whose budget is already spent is refused instead of done for nobody.
 * The budget travels as a relative "ms left" header (as gRPC's grpc-timeout does), so clock skew does not matter.
 */
public class DeadlinePropagation {
    record Deadline(long expiresAtMs, LongSupplier clock) {
        static Deadline in(long budgetMs, LongSupplier clock) { return new Deadline(clock.getAsLong() + budgetMs, clock); }
        static Deadline fromHeader(String msLeft, LongSupplier clock) { return in(Math.max(0, Long.parseLong(msLeft.trim())), clock); }
        long leftMs() { return Math.max(0, expiresAtMs - clock.getAsLong()); }
        boolean expired() { return leftMs() == 0; }
        String header() { return Long.toString(leftMs()); }
        /** Timeout for the next call: never longer than the call's own limit or than what is left (minus reserve). */
        long timeoutFor(long ownTimeoutMs, long reserveMs) { return Math.max(0, Math.min(ownTimeoutMs, leftMs() - reserveMs)); }
        /** The same budget handed to PostgreSQL for the statements of the current transaction. */
        String statementTimeoutSql(long reserveMs) { return "SET LOCAL statement_timeout = '" + Math.max(1, leftMs() - reserveMs) + "ms'"; }
    }

    /** A fake downstream: it takes `tookMs`; if the timeout is shorter, the caller gives up at the timeout. */
    record Outcome(boolean ok, long spentMs) {}
    static Outcome call(long[] clock, long timeoutMs, long tookMs, long minUsefulMs) {
        if (timeoutMs < minUsefulMs) return new Outcome(false, 0);   // not worth starting: fail fast, no load sent
        long spent = Math.min(timeoutMs, tookMs);
        clock[0] += spent;
        return new Outcome(tookMs <= timeoutMs, spent);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        long[] now = {0};
        LongSupplier clock = () -> now[0];

        // The edge gives the request 1,000 ms. Service A calls B (own timeout 800 ms), then C (own timeout 800 ms).
        Deadline d = Deadline.in(1000, clock);
        Outcome b = call(now, d.timeoutFor(800, 20), 700, 50);
        assert b.ok() && d.leftMs() == 300;
        long cTimeout = d.timeoutFor(800, 20);
        assert cTimeout == 280 : "C gets what is left, not its own 800 ms: " + cTimeout;
        Outcome c = call(now, cTimeout, 400, 50);
        assert !c.ok() && now[0] == 980 : "C is cut off at 280 ms, before the caller's deadline";

        // Without propagation C would run its full 400 ms and answer at 1,100 ms: after the edge already gave up.
        assert 700 + 400 > 1000;

        // Nothing worth doing is left: refuse at once, spend nothing.
        Outcome late = call(now, d.timeoutFor(800, 20), 10, 50);
        assert !late.ok() && late.spentMs() == 0 && now[0] == 980;

        // The header carries "ms left", and the receiver starts its own clock from it.
        now[0] = 0;
        Deadline edge = Deadline.in(250, clock);
        now[0] = 40;                                   // 40 ms of local work before the call
        String hdr = edge.header();
        assert hdr.equals("210");
        long[] remote = {5_000_000};                   // the other machine's clock is far off: it does not matter
        Deadline there = Deadline.fromHeader(hdr, () -> remote[0]);
        assert there.leftMs() == 210;
        remote[0] += 150;                              // it waited 150 ms in a queue before a worker picked it up
        assert there.leftMs() == 60 && !there.expired();
        assert there.statementTimeoutSql(10).equals("SET LOCAL statement_timeout = '50ms'");
        remote[0] += 100;
        assert there.expired() : "a request whose deadline passed while queued must be dropped, not processed";
        System.out.println("DeadlinePropagation: OK (C capped at 280 ms, late call refused, header survives clock skew)");
    }
}
