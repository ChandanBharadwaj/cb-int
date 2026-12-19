import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Gorilla-style compression of a time series (Facebook, VLDB 2015), the scheme behind
 * Prometheus chunks. Timestamps: delta of delta in a few bit-size buckets.
 * Values: XOR each double with the one before; store only the bits that changed.
 */
public class Gorilla {
    /** Appends bits, highest bit first. */
    static final class BitWriter {
        long[] words = new long[4]; int size;              // size = bits written
        void write(long bits, int count) {                 // the low `count` bits of `bits`
            for (int i = count - 1; i >= 0; i--) {
                if (size / 64 == words.length) words = java.util.Arrays.copyOf(words, words.length * 2);
                if (((bits >>> i) & 1) != 0) words[size / 64] |= 1L << (63 - size % 64);
                size++;
            }
        }
    }
    static final class BitReader {
        final long[] words; int pos;
        BitReader(long[] words) { this.words = words; }
        long read(int count) {
            long v = 0;
            for (int i = 0; i < count; i++, pos++) v = (v << 1) | ((words[pos / 64] >>> (63 - pos % 64)) & 1);
            return v;
        }
    }

    /** One sample of the series. */
    record Point(long t, double v) {}

    static BitWriter encode(List<Point> pts) {
        BitWriter w = new BitWriter();
        w.write(pts.size(), 32);
        if (pts.isEmpty()) return w;
        w.write(pts.get(0).t(), 64);
        w.write(Double.doubleToRawLongBits(pts.get(0).v()), 64);
        long prevT = pts.get(0).t(), prevDelta = 0, prevBits = Double.doubleToRawLongBits(pts.get(0).v());
        int prevLead = -1, prevTrail = 0;
        for (int i = 1; i < pts.size(); i++) {
            long delta = pts.get(i).t() - prevT, dod = delta - prevDelta;    // 0 when samples are evenly spaced
            if (dod == 0) w.write(0, 1);
            else if (dod >= -63 && dod <= 64) { w.write(0b10, 2); w.write(dod, 7); }
            else if (dod >= -255 && dod <= 256) { w.write(0b110, 3); w.write(dod, 9); }
            else if (dod >= -2047 && dod <= 2048) { w.write(0b1110, 4); w.write(dod, 12); }
            else { w.write(0b1111, 4); w.write(dod, 32); }
            prevT = pts.get(i).t(); prevDelta = delta;

            long bits = Double.doubleToRawLongBits(pts.get(i).v()), x = bits ^ prevBits;
            prevBits = bits;
            if (x == 0) { w.write(0, 1); continue; }                    // same value: one bit
            int lead = Math.min(31, Long.numberOfLeadingZeros(x)), trail = Long.numberOfTrailingZeros(x);
            if (prevLead >= 0 && lead >= prevLead && trail >= prevTrail) {
                w.write(0b10, 2);                                          // fits the previous window: reuse it
                w.write(x >>> prevTrail, 64 - prevLead - prevTrail);
            } else {
                int sig = 64 - lead - trail;
                w.write(0b11, 2);                                          // new window: say where it is
                w.write(lead, 5);
                w.write(sig == 64 ? 0 : sig, 6);                           // 6 bits hold 0..63, so 64 is sent as 0
                w.write(x >>> trail, sig);
                prevLead = lead; prevTrail = trail;
            }
        }
        return w;
    }

    /** n bits read back as a signed number in the range [-(2^(n-1) - 1), 2^(n-1)]. */
    private static long signed(long v, int n) { return v > (1L << (n - 1)) ? v - (1L << n) : v; }

    static List<Point> decode(long[] words) {
        BitReader r = new BitReader(words);
        int n = (int) r.read(32);
        List<Point> out = new ArrayList<>();
        if (n == 0) return out;
        long t = r.read(64), bits = r.read(64), delta = 0;
        out.add(new Point(t, Double.longBitsToDouble(bits)));
        int lead = 0, trail = 0;
        for (int i = 1; i < n; i++) {
            long dod;
            if (r.read(1) == 0) dod = 0;
            else if (r.read(1) == 0) dod = signed(r.read(7), 7);
            else if (r.read(1) == 0) dod = signed(r.read(9), 9);
            else if (r.read(1) == 0) dod = signed(r.read(12), 12);
            else dod = (int) r.read(32);
            delta += dod; t += delta;
            if (r.read(1) == 1) {
                if (r.read(1) == 1) { lead = (int) r.read(5); int sig = (int) r.read(6); if (sig == 0) sig = 64; trail = 64 - lead - sig; }
                bits ^= r.read(64 - lead - trail) << trail;
            }
            out.add(new Point(t, Double.longBitsToDouble(bits)));
        }
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 120 samples, one every 15 s, of a gauge that moves in steps of 0.5.
        List<Point> gauge = new ArrayList<>();
        Random rnd = new Random(36);
        double v = 20;
        for (int i = 0; i < 120; i++) { if (rnd.nextInt(4) == 0) v += rnd.nextBoolean() ? 0.5 : -0.5; gauge.add(new Point(1_700_000_000_000L + 15_000L * i, v)); }
        BitWriter w = encode(gauge);
        assert decode(w.words).equals(gauge) : "round trip";
        double bytesPerPoint = (w.size - 32) / 8.0 / gauge.size();
        assert bytesPerPoint < 2 : "a slow gauge on a fixed interval should cost under 2 bytes per point, got " + bytesPerPoint;

        // Constant value, fixed interval: the second point pays 9 + 1 bits for the first delta, then 2 bits each.
        List<Point> flat = new ArrayList<>();
        for (int i = 0; i < 100; i++) flat.add(new Point(60L * i, 1.0));
        assert encode(flat).size == 32 + 64 + 64 + 10 + 98 * 2 && decode(encode(flat).words).equals(flat);

        // Jittered timestamps, every bucket of the delta of delta, and awkward doubles.
        double[] odd = { 0.0, -0.0, Double.NaN, Double.POSITIVE_INFINITY, Double.MIN_VALUE, -Double.MAX_VALUE, 1e-300, 3.14, 3.14 };
        long[] jumps = { 60, 61, 59, 200, 60, 3000, 60, 100_000, 60 };
        List<Point> mixed = new ArrayList<>();
        long t = 0;
        for (int i = 0; i < odd.length; i++) { t += jumps[i]; mixed.add(new Point(t, odd[i])); }
        List<Point> back = decode(encode(mixed).words);
        for (int i = 0; i < mixed.size(); i++) {
            assert back.get(i).t() == mixed.get(i).t() : "timestamp " + i;
            assert Double.doubleToRawLongBits(back.get(i).v()) == Double.doubleToRawLongBits(mixed.get(i).v()) : "value " + i;
        }

        // Random doubles share only their sign and exponent bits, so they still cost close to 64 bits each.
        List<Point> noise = new ArrayList<>();
        for (int i = 0; i < 500; i++) noise.add(new Point(i, rnd.nextDouble() * 1e6));
        BitWriter wn = encode(noise);
        assert decode(wn.words).equals(noise);
        assert encode(List.of()).size == 32 && decode(encode(List.of()).words).isEmpty();
        System.out.printf("Gorilla: all checks passed. 120-point gauge: %.2f bytes per point (16 raw); random doubles: %.1f bits per value%n",
                bytesPerPoint, (wn.size - 32 - 128) / 499.0 - 1);
    }
}
