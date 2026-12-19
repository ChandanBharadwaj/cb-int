import java.io.ByteArrayOutputStream;
import java.util.Arrays;
import java.util.Random;

/**
 * Postings compression: store the gaps between sorted doc ids, each gap as a variable-byte integer.
 * A byte carries 7 bits of the number, lowest bits first. Its top bit says "another byte follows".
 */
public class VByte {

    /** Sorted, distinct, non-negative doc ids -> compressed bytes. */
    static byte[] encode(int[] sortedIds) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        int previous = 0;
        for (int id : sortedIds) {
            int gap = id - previous;               // small when the term is common
            previous = id;
            while (gap >= 0x80) {                  // more than 7 bits left
                out.write((gap & 0x7F) | 0x80);    // low 7 bits, continuation flag on
                gap >>>= 7;
            }
            out.write(gap);                        // last byte: flag off
        }
        return out.toByteArray();
    }

    /** The inverse: read bytes until one has its top bit clear, then add the gap to the running id. */
    static int[] decode(byte[] bytes) {
        int[] ids = new int[bytes.length];         // at most one id per byte
        int n = 0, id = 0, gap = 0, shift = 0;
        for (byte b : bytes) {
            gap |= (b & 0x7F) << shift;
            if ((b & 0x80) != 0) { shift += 7; continue; }
            id += gap;                             // undo the delta
            ids[n++] = id;
            gap = 0; shift = 0;
        }
        return Arrays.copyOf(ids, n);
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        int[] ids = {3, 7, 130, 131, 300, 16700};                 // gaps 3, 4, 123, 1, 169, 16400
        byte[] bytes = encode(ids);
        assert bytes.length == 9 : "1 + 1 + 1 + 1 + 2 + 3 bytes, got " + bytes.length;
        assert Arrays.equals(Arrays.copyOfRange(bytes, 4, 6), new byte[]{(byte) 0xA9, 0x01}) : "169 = 0101001 then 1";
        assert Arrays.equals(Arrays.copyOfRange(bytes, 6, 9), new byte[]{(byte) 0x90, (byte) 0x80, 0x01}) : "16400";
        assert Arrays.equals(decode(bytes), ids);

        assert encode(new int[0]).length == 0 && decode(new byte[0]).length == 0;
        assert Arrays.equals(decode(encode(new int[]{0})), new int[]{0});
        assert encode(new int[]{127}).length == 1 && encode(new int[]{128}).length == 2;
        assert Arrays.equals(decode(encode(new int[]{Integer.MAX_VALUE})), new int[]{Integer.MAX_VALUE});

        // A common term: 1,000,000 postings with gaps of 1..100. Every gap fits in one byte.
        Random rnd = new Random(33);
        int[] big = new int[1_000_000];
        int id = 0;
        for (int i = 0; i < big.length; i++) { id += 1 + rnd.nextInt(100); big[i] = id; }
        byte[] packed = encode(big);
        assert Arrays.equals(decode(packed), big) : "round trip";
        assert packed.length == big.length : "one byte per posting instead of four";

        // A rare term: gaps of up to 1,000,000 need up to three bytes, still under four.
        int[] rare = new int[10_000];
        id = 0;
        for (int i = 0; i < rare.length; i++) { id += 1 + rnd.nextInt(200_000); rare[i] = id; }
        byte[] packedRare = encode(rare);
        assert Arrays.equals(decode(packedRare), rare);
        assert packedRare.length < 3 * rare.length;

        System.out.printf("VByte: OK (%,d postings: %,d bytes as int[], %,d bytes packed; rare term %.2f bytes per posting)%n",
                big.length, 4L * big.length, packed.length, (double) packedRare.length / rare.length);
    }
}
