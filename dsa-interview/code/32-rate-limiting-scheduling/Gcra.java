import java.util.Random;
import java.util.function.LongSupplier;

/**
 * GCRA, the generic cell rate algorithm: a token bucket that stores ONE number.
 * `tat` is the theoretical arrival time: the moment the next request would be
 * due if the client sent at exactly the allowed rate.
 */
public class Gcra {
    private final long interval;    // T: time between requests at the allowed rate = 1 second / rate
    private final long tolerance;   // how far ahead of schedule a client may run = (burst - 1) x T
    private final LongSupplier clock;
    private long tat;               // theoretical arrival time of the next request

    public Gcra(long requestsPerSecond, int burst, LongSupplier nanoClock) {
        this.interval = 1_000_000_000L / requestsPerSecond;
        this.tolerance = (burst - 1) * interval;
        this.clock = nanoClock;
        this.tat = nanoClock.getAsLong();   // "due now": a new client is exactly on schedule
    }

    /** @return 0 if allowed, otherwise the nanoseconds to wait before trying again. */
    public synchronized long tryAcquire() {
        long now = clock.getAsLong();
        long earliest = tat - tolerance;          // the earliest moment the next request is acceptable
        if (now < earliest) return earliest - now;     // too early: reject, and change nothing
        tat = Math.max(tat, now) + interval;      // a late client gets no credit for the time it was away
        return 0;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        final long MS = 1_000_000L, SEC = 1_000_000_000L;
        long[] now = {0};
        Gcra g = new Gcra(10, 5, () -> now[0]);          // 10 per second, burst of 5

        // Burst of 5, then the sixth is told to wait one interval.
        for (int i = 0; i < 5; i++) assert g.tryAcquire() == 0 : "burst request " + i;
        assert g.tryAcquire() == 100 * MS : "retry after exactly 100 ms";
        assert g.tryAcquire() == 100 * MS : "a rejected request does not push the schedule back";

        // At the allowed rate every request passes.
        for (int i = 1; i <= 50; i++) { now[0] = i * 100 * MS; assert g.tryAcquire() == 0; }
        assert g.tryAcquire() > 0;

        // A long idle period restores the burst and no more.
        now[0] += 3600 * SEC;
        int burst = 0;
        while (g.tryAcquire() == 0) burst++;
        assert burst == 5;

        // GCRA makes the same decisions as a token bucket of capacity `burst`, on random traffic.
        Random rnd = new Random(32);
        long[] t = {0};
        Gcra gcra = new Gcra(10, 5, () -> t[0]);
        long credit = 5 * 100 * MS, last = 0;            // reference bucket: holds time, one token = 100 ms of it
        int allowed = 0;
        for (int i = 0; i < 50_000; i++) {
            t[0] += rnd.nextInt(3) == 0 ? rnd.nextInt(400) * MS : rnd.nextInt(20) * MS;
            credit = Math.min(5 * 100 * MS, credit + (t[0] - last)); last = t[0];
            boolean bucketSays = credit >= 100 * MS;
            if (bucketSays) credit -= 100 * MS;
            boolean gcraSays = gcra.tryAcquire() == 0;
            assert bucketSays == gcraSays : "request " + i + " at " + t[0];
            if (gcraSays) allowed++;
        }

        System.out.println("Gcra: OK (one timestamp of state; agreed with a token bucket on 50000 requests, " + allowed + " allowed)");
    }
}
