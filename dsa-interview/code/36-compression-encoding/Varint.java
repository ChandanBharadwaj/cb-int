import java.io.ByteArrayOutputStream;
import java.util.HexFormat;

/**
 * Variable-length integers as Protocol Buffers writes them (base-128 varint, also called LEB128),
 * plus zigzag, which makes small negative numbers small again before they are written.
 */
public class Varint {
    /** Write value as an unsigned 64-bit number: 7 bits per byte, lowest group first. */
    static void write(long value, ByteArrayOutputStream out) {
        while ((value & ~0x7FL) != 0) {                 // more than 7 bits left
            out.write((int) (value & 0x7F) | 0x80);     // low 7 bits, top bit 1 = "more bytes follow"
            value >>>= 7;                               // unsigned shift: a negative long must still end
        }
        out.write((int) value);                         // last byte, top bit 0
    }

    /** Read one varint starting at pos[0], and move pos[0] past it. */
    static long read(byte[] in, int[] pos) {
        long value = 0;
        for (int shift = 0; shift < 64; shift += 7) {
            byte b = in[pos[0]++];
            value |= (long) (b & 0x7F) << shift;        // put the 7 payload bits in place
            if ((b & 0x80) == 0) return value;          // top bit 0: this was the last byte
        }
        throw new IllegalArgumentException("varint longer than 10 bytes");
    }

    /** 0, -1, 1, -2, 2 ... becomes 0, 1, 2, 3, 4 ...: the sign moves to the lowest bit. */
    static long zigzag(long n) { return (n << 1) ^ (n >> 63); }      // n >> 63 is 0 or all ones
    static long unzigzag(long z) { return (z >>> 1) ^ -(z & 1); }

    static byte[] encode(long value) { ByteArrayOutputStream o = new ByteArrayOutputStream(); write(value, o); return o.toByteArray(); }
    static int size(long value) { return encode(value).length; }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        HexFormat hex = HexFormat.of();

        assert hex.formatHex(encode(1)).equals("01");
        assert hex.formatHex(encode(127)).equals("7f") : "127 is the largest one-byte value";
        assert hex.formatHex(encode(128)).equals("8001");
        assert hex.formatHex(encode(300)).equals("ac02") : "the example from the protobuf documentation";
        assert size(16_383) == 2 && size(16_384) == 3;
        assert size(Integer.MAX_VALUE) == 5 : "a full 32-bit value costs 5 bytes, one more than fixed width";

        // Without zigzag a negative number has its top bit set, so it needs all 10 bytes.
        assert size(-1) == 10;
        assert zigzag(0) == 0 && zigzag(-1) == 1 && zigzag(1) == 2 && zigzag(-2) == 3 && zigzag(2) == 4;
        assert size(zigzag(-1)) == 1 && size(zigzag(-64)) == 1 && size(zigzag(64)) == 2;

        long[] cases = { 0, 1, -1, 63, -64, 64, 127, 128, 300, -300, 1L << 31, -(1L << 31), Long.MAX_VALUE, Long.MIN_VALUE };
        ByteArrayOutputStream stream = new ByteArrayOutputStream();
        for (long v : cases) {
            assert unzigzag(zigzag(v)) == v : "zigzag round trip " + v;
            write(v, stream);                 // plain
            write(zigzag(v), stream);         // zigzag
        }
        byte[] bytes = stream.toByteArray();
        int[] pos = { 0 };                    // varints need no separators: each one says where it ends
        for (long v : cases) {
            assert read(bytes, pos) == v : "plain round trip " + v;
            assert unzigzag(read(bytes, pos)) == v : "zigzag round trip " + v;
        }
        assert pos[0] == bytes.length;
        System.out.println("Varint: all checks passed. 300 -> " + hex.formatHex(encode(300)) + ", -1 plain -> " + size(-1) + " bytes, -1 zigzag -> " + size(zigzag(-1)) + " byte");
    }
}
