/**
 * HyperLogLog: estimate how many DIFFERENT items a stream contained.
 * Memory is m small registers, no matter how many items go in.
 */
public class HyperLogLog {
    private final int p;             // precision: the first p bits of a hash choose the register
    private final int m;             // number of registers = 2^p
    private final byte[] registers;  // each holds the longest "run of zeros + 1" its items produced

    public HyperLogLog(int p) {
        if (p < 4 || p > 16) throw new IllegalArgumentException("p must be 4..16");
        this.p = p;
        this.m = 1 << p;
        this.registers = new byte[m];
    }

    public void add(String item) { addHash(hash64(item)); }

    void addHash(long h) {
        int bucket = (int) (h >>> (64 - p));               // top p bits: which register
        long rest = h << p;                                // the other 64 - p bits
        int rank = Math.min(Long.numberOfLeadingZeros(rest), 64 - p) + 1;   // zeros before the first 1, plus 1
        if (rank > registers[bucket]) registers[bucket] = (byte) rank;      // keep the record
    }

    public long estimate() {
        double sum = 0;
        int empty = 0;
        for (byte r : registers) {
            sum += 1.0 / (1L << r);          // 2^-r. Summing these builds the harmonic mean.
            if (r == 0) empty++;
        }
        double alpha = 0.7213 / (1 + 1.079 / m);            // bias correction (valid for m >= 128)
        double raw = alpha * m * m / sum;
        if (raw <= 2.5 * m && empty > 0)                    // few items: count empty registers instead
            return Math.round(m * Math.log((double) m / empty));
        return Math.round(raw);
    }

    /** Union of two streams: keep the larger record in every register. Nothing is lost. */
    public void merge(HyperLogLog other) {
        if (other.p != p) throw new IllegalArgumentException("precision must match");
        for (int i = 0; i < m; i++)
            if (other.registers[i] > registers[i]) registers[i] = other.registers[i];
    }

    public double standardError() { return 1.04 / Math.sqrt(m); }

    static long hash64(String s) {
        long h = 0xcbf29ce484222325L;
        for (int i = 0; i < s.length(); i++) { h ^= s.charAt(i); h *= 0x100000001b3L; }
        h ^= h >>> 33; h *= 0xff51afd7ed558ccdL;
        h ^= h >>> 33; h *= 0xc4ceb9fe1a85ec53L;
        return h ^ (h >>> 33);
    }

    private static double errorOf(long estimate, long truth) {
        return Math.abs(estimate - truth) / (double) truth;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        HyperLogLog hll = new HyperLogLog(12);              // 4096 registers = 4 KB here
        assert hll.estimate() == 0;
        assert Math.abs(hll.standardError() - 0.01625) < 1e-9;

        int distinct = 1_000_000;
        for (int i = 0; i < distinct; i++) hll.add("visitor-" + i);
        long est = hll.estimate();
        double tolerance = 3 * hll.standardError();         // 3 standard errors = 4.9%
        assert errorOf(est, distinct) < tolerance : "estimate " + est + " is off by more than 4.9%";

        // Duplicates change nothing: the same item always produces the same hash.
        for (int i = 0; i < distinct; i += 3) hll.add("visitor-" + i);
        assert hll.estimate() == est;

        // Small counts use the "count the empty registers" formula and are very accurate.
        HyperLogLog small = new HyperLogLog(12);
        for (int i = 0; i < 500; i++) small.add("u" + i);
        assert errorOf(small.estimate(), 500) < 0.05 : "small-range estimate " + small.estimate();

        // Merge: two servers each see part of the traffic, with overlap.
        HyperLogLog a = new HyperLogLog(12), b = new HyperLogLog(12), both = new HyperLogLog(12);
        for (int i = 0; i < 60_000; i++) { a.add("v" + i); both.add("v" + i); }
        for (int i = 40_000; i < 100_000; i++) { b.add("v" + i); both.add("v" + i); }
        a.merge(b);
        assert java.util.Arrays.equals(a.registers, both.registers) : "merge must equal one big sketch";
        assert errorOf(a.estimate(), 100_000) < tolerance;

        System.out.printf("HyperLogLog: OK (1,000,000 distinct estimated as %,d, error %.2f%%)%n",
                est, errorOf(est, distinct) * 100);
    }
}
