import java.util.function.LongSupplier;

/**
 * Snowflake-style 64-bit ids: 1 unused sign bit, 41 bits of milliseconds since EPOCH,
 * 10 bits of machine id, 12 bits of sequence within the millisecond.
 * Ids from one generator increase strictly; ids from different machines never collide.
 */
public class SnowflakeId {
    public static final long EPOCH = 1288834974657L;   // Twitter's epoch: 4 Nov 2010 UTC
    static final int MACHINE_BITS = 10, SEQ_BITS = 12;
    static final long MAX_MACHINE = (1L << MACHINE_BITS) - 1, MAX_SEQ = (1L << SEQ_BITS) - 1;

    private final long machine;
    private final LongSupplier clock;        // milliseconds; System::currentTimeMillis in production
    private final long maxBackwardsWaitMs;   // wait out small backward jumps, refuse big ones
    private long lastMs = -1, seq;

    public SnowflakeId(long machine, LongSupplier clock, long maxBackwardsWaitMs) {
        if (machine < 0 || machine > MAX_MACHINE) throw new IllegalArgumentException("machine id must be 0.." + MAX_MACHINE);
        this.machine = machine; this.clock = clock; this.maxBackwardsWaitMs = maxBackwardsWaitMs;
    }

    public synchronized long next() {
        long now = clock.getAsLong();
        if (now < lastMs) {                                    // the wall clock moved backwards
            if (lastMs - now > maxBackwardsWaitMs)
                throw new IllegalStateException("clock moved backwards by " + (lastMs - now) + " ms");
            while (now < lastMs) now = clock.getAsLong();      // a small jump: wait until we pass it
        }
        if (now == lastMs) {
            seq = (seq + 1) & MAX_SEQ;
            if (seq == 0) while (now <= lastMs) now = clock.getAsLong();   // 4,096 used: next ms
        } else {
            seq = 0;
        }
        lastMs = now;
        return (now - EPOCH) << (MACHINE_BITS + SEQ_BITS) | machine << SEQ_BITS | seq;
    }

    public static long timestampMs(long id) { return (id >>> (MACHINE_BITS + SEQ_BITS)) + EPOCH; }
    public static long machineOf(long id) { return (id >>> SEQ_BITS) & MAX_MACHINE; }
    public static long sequenceOf(long id) { return id & MAX_SEQ; }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        long start = 1797638400000L;                         // 2026-12-19 00:00:00 UTC
        long[] t = {start};
        SnowflakeId g = new SnowflakeId(37, () -> t[0], 5);
        long id1 = g.next(), id2 = g.next();
        assert id2 > id1 && sequenceOf(id1) == 0 && sequenceOf(id2) == 1;
        assert timestampMs(id1) == start && machineOf(id1) == 37;
        assert id1 > 0 : "the sign bit stays 0";
        t[0]++;
        long id3 = g.next();
        assert id3 > id2 && sequenceOf(id3) == 0 && timestampMs(id3) == start + 1;

        // Two machines in the same millisecond never collide.
        SnowflakeId other = new SnowflakeId(38, () -> t[0], 5);
        assert other.next() != g.next();

        // 4,097 ids in one millisecond: the last one waits for the next millisecond.
        int[] calls = {0};
        SnowflakeId busy = new SnowflakeId(1, () -> start + calls[0]++ / 5000, 5);
        long prev = -1, last = 0;
        for (int i = 0; i < 4097; i++) { last = busy.next(); assert last > prev; prev = last; }
        assert timestampMs(last) == start + 1 && sequenceOf(last) == 0 : "sequence ran out, so the clock moved on";

        // A big backward jump is refused; a small one is waited out.
        t[0] = start + 100; g.next();
        t[0] = start + 90;
        try { g.next(); assert false : "a 10 ms backward jump must be refused"; }
        catch (IllegalStateException expected) { }
        long[] base = {start + 98};
        int[] c2 = {0};
        SnowflakeId slow = new SnowflakeId(2, () -> base[0] + c2[0]++ / 100, 5);
        base[0] = start + 100; long before = slow.next();
        base[0] = start + 98 - c2[0] / 100;                    // the clock now reads 2 ms earlier
        long after = slow.next();
        assert after > before : "ids stay increasing across a small backward jump";

        // 41 bits of milliseconds last about 69.7 years from the epoch.
        double years = (1L << 41) / (1000.0 * 60 * 60 * 24 * 365.25);
        assert years > 69.6 && years < 69.8 : years;
        System.out.println("SnowflakeId: all checks passed");
    }
}
