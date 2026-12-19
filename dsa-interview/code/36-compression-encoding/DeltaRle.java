import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * The light encodings a column store stacks on a column of integers:
 * delta (store differences), run-length (store "value, how many times"),
 * and frame of reference with bit packing (subtract the minimum, then use as few bits as the largest value needs).
 */
public class DeltaRle {
    /** [100, 103, 106] -> [100, 3, 3]. The first value is kept as it is. */
    static long[] delta(long[] v) {
        long[] d = new long[v.length];
        for (int i = 0; i < v.length; i++) d[i] = i == 0 ? v[0] : v[i] - v[i - 1];
        return d;
    }

    /** The inverse: a running sum. */
    static long[] undelta(long[] d) {
        long[] v = new long[d.length];
        for (int i = 0; i < d.length; i++) v[i] = i == 0 ? d[0] : v[i - 1] + d[i];
        return v;
    }

    /** One (value, count) pair per stretch of equal neighbours. */
    record Run(long value, int count) {}

    static List<Run> rle(long[] v) {
        List<Run> runs = new ArrayList<>();
        for (int i = 0; i < v.length; ) {
            int j = i;
            while (j < v.length && v[j] == v[i]) j++;   // extend the run
            runs.add(new Run(v[i], j - i));
            i = j;
        }
        return runs;
    }

    static long[] unrle(List<Run> runs) {
        int n = 0;
        for (Run r : runs) n += r.count();
        long[] v = new long[n];
        int i = 0;
        for (Run r : runs) { Arrays.fill(v, i, i + r.count(), r.value()); i += r.count(); }
        return v;
    }

    /** A packed block: every value is stored as (value - base) in exactly `width` bits. */
    record Packed(long base, int width, int count, long[] words) {
        long sizeBits() { return 64 + 8 + (long) width * count; }   // base + width byte + payload
    }

    static Packed pack(long[] v) {
        long min = Arrays.stream(v).min().orElse(0), max = Arrays.stream(v).max().orElse(0);
        int width = 64 - Long.numberOfLeadingZeros(max - min);      // bits needed for the largest offset (0 if all equal)
        long[] words = new long[(int) (((long) width * v.length + 63) / 64)];
        for (int i = 0; i < v.length; i++) {
            long x = v[i] - min;
            int bit = i * width, word = bit >>> 6, off = bit & 63;
            if (width == 0) continue;
            words[word] |= x << off;
            if (off + width > 64) words[word + 1] |= x >>> (64 - off);   // the value straddles two longs
        }
        return new Packed(min, width, v.length, words);
    }

    static long[] unpack(Packed p) {
        long[] v = new long[p.count()];
        long mask = p.width() == 64 ? -1L : (1L << p.width()) - 1;
        for (int i = 0; i < v.length; i++) {
            if (p.width() == 0) { v[i] = p.base(); continue; }
            int bit = i * p.width(), word = bit >>> 6, off = bit & 63;
            long x = p.words()[word] >>> off;
            if (off + p.width() > 64) x |= p.words()[word + 1] << (64 - off);
            v[i] = (x & mask) + p.base();
        }
        return v;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1,000 timestamps, one every 10 seconds: 8,000 bytes as longs.
        long[] ts = new long[1000];
        for (int i = 0; i < ts.length; i++) ts[i] = 1_700_000_000L + 10L * i;
        long[] d = delta(ts);
        assert d[0] == 1_700_000_000L && d[1] == 10 && d[999] == 10;
        assert Arrays.equals(undelta(d), ts);

        List<Run> runs = rle(d);                       // delta, then run-length
        assert runs.equals(List.of(new Run(1_700_000_000L, 1), new Run(10, 999))) : runs;
        assert Arrays.equals(undelta(unrle(runs)), ts) : "delta + RLE round trip";

        long[] dd = delta(d);                          // delta of delta: 0 while the interval is steady
        assert dd[1] == 10 - 1_700_000_000L && dd[2] == 0 && dd[999] == 0;
        assert Arrays.equals(undelta(undelta(dd)), ts);

        // Frame of reference: values near 1.7 billion, but only 14 bits apart.
        Packed p = pack(ts);
        assert p.base() == 1_700_000_000L && p.width() == 14 : "9,990 needs 14 bits, got " + p.width();
        assert Arrays.equals(unpack(p), ts);
        assert p.sizeBits() == 64 + 8 + 14 * 1000;     // 1,759 bytes instead of 8,000

        // Sorted ids with small gaps: delta first, then pack the gaps.
        long[] ids = { 1_000_001, 1_000_002, 1_000_004, 1_000_009, 1_000_010, 1_000_017 };
        long[] gaps = Arrays.copyOfRange(delta(ids), 1, ids.length);
        assert pack(gaps).width() == 3 : "gaps 1..7 fit in 3 bits";
        assert Arrays.equals(unpack(pack(gaps)), gaps);

        // Edge cases: all equal (width 0), negatives, a 64-bit range, widths that straddle words.
        assert pack(new long[] { 7, 7, 7 }).width() == 0 && Arrays.equals(unpack(pack(new long[] { 7, 7, 7 })), new long[] { 7, 7, 7 });
        long[] wide = { Long.MIN_VALUE, -5, 0, 9, Long.MAX_VALUE };
        assert pack(wide).width() == 64 && Arrays.equals(unpack(pack(wide)), wide);
        java.util.Random rnd = new java.util.Random(36);
        for (int w = 1; w <= 40; w++) {
            long[] v = new long[97];
            for (int i = 0; i < v.length; i++) v[i] = -1000 + (rnd.nextLong() & ((1L << w) - 1));
            assert Arrays.equals(unpack(pack(v)), v) : "pack round trip at width " + w;
            assert Arrays.equals(unrle(rle(v)), v) && Arrays.equals(undelta(delta(v)), v);
        }
        assert rle(new long[0]).isEmpty() && unrle(List.of()).length == 0;
        assert rle(new long[] { 200, 200, 200, 404, 200, 200 }).size() == 3;
        System.out.println("DeltaRle: all checks passed. 1,000 timestamps: 8,000 bytes plain, " + (p.sizeBits() + 7) / 8 + " bytes packed, " + runs.size() + " runs after delta + RLE");
    }
}
