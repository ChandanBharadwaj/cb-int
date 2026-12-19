/**
 * Z-order (Morton) index: interleave the bits of x and y into one number.
 * Sorting by that number walks the grid in a repeating Z shape.
 * A geohash is a Z-order index of longitude and latitude, written in base 32.
 */
public class ZOrder {
    /** Spread the low 32 bits of v so that there is a 0 between every two bits. */
    static long spread(long v) {
        v &= 0xFFFFFFFFL;
        v = (v | v << 16) & 0x0000FFFF0000FFFFL;
        v = (v | v << 8)  & 0x00FF00FF00FF00FFL;
        v = (v | v << 4)  & 0x0F0F0F0F0F0F0F0FL;
        v = (v | v << 2)  & 0x3333333333333333L;
        v = (v | v << 1)  & 0x5555555555555555L;
        return v;
    }

    /** The reverse of spread: keep every second bit and pack them together. */
    static long squeeze(long v) {
        v &= 0x5555555555555555L;
        v = (v | v >>> 1)  & 0x3333333333333333L;
        v = (v | v >>> 2)  & 0x0F0F0F0F0F0F0F0FL;
        v = (v | v >>> 4)  & 0x00FF00FF00FF00FFL;
        v = (v | v >>> 8)  & 0x0000FFFF0000FFFFL;
        v = (v | v >>> 16) & 0x00000000FFFFFFFFL;
        return v;
    }

    /** x supplies the odd bit positions (the higher bit of each pair), y the even ones. */
    public static long encode(int x, int y) { return spread(x) << 1 | spread(y); }
    public static int x(long z) { return (int) squeeze(z >>> 1); }
    public static int y(long z) { return (int) squeeze(z); }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // x = 5 = 101, y = 3 = 011  ->  x2 y2 x1 y1 x0 y0 = 1 0 0 1 1 1 = 39
        assert encode(5, 3) == 0b100111 : encode(5, 3);
        assert encode(0, 0) == 0 && encode(1, 0) == 2 && encode(0, 1) == 1 && encode(1, 1) == 3;

        // round trip, including the largest coordinates
        int[] samples = { 0, 1, 2, 7, 255, 65_535, 123_456_789, Integer.MAX_VALUE, -1 };
        for (int x : samples) for (int y : samples) {
            long z = encode(x, y);
            assert x(z) == x && y(z) == y : x + "," + y;
        }

        // every index in a 16 x 16 grid is used exactly once
        boolean[] seen = new boolean[256];
        for (int x = 0; x < 16; x++) for (int y = 0; y < 16; y++) {
            int z = (int) encode(x, y);
            assert !seen[z]; seen[z] = true;
        }

        // a shared high prefix of the index means a shared quadrant
        assert encode(9, 6) >>> 6 == encode(11, 5) >>> 6 : "both lie in the block x 8..15, y 0..7";

        // locality is imperfect: consecutive indexes can be far apart
        int worst = 0;
        for (int z = 0; z + 1 < 256; z++) {
            int jump = Math.abs(x(z + 1) - x(z)) + Math.abs(y(z + 1) - y(z));
            worst = Math.max(worst, jump);
        }
        assert worst == 16 : "from (7,15) to (8,0) in a 16 x 16 grid: 1 + 15 = 16 cells, got " + worst;

        System.out.println("ZOrder ok: encode(5,3) = " + encode(5, 3) + ", longest jump on a 16 x 16 grid = " + worst + " cells");
    }
}
