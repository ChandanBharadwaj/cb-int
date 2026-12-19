import java.util.Arrays;
import java.util.Random;
import java.util.TreeMap;

/**
 * A small Roaring bitmap: a set of non-negative ints.
 * The top 16 bits of a value pick a chunk. The low 16 bits are stored in that chunk's container:
 *   ARRAY   a sorted char[] of the values          2 bytes per value, used up to 4,096 values
 *   BITMAP  65,536 bits                            always 8,192 bytes
 *   RUN     sorted (start, length - 1) pairs       4 bytes per run, chosen by runOptimize() when smaller
 */
public class MiniRoaring {
    static final int ARRAY_MAX = 4096;   // 4,096 values * 2 bytes = 8,192 bytes = one bitmap

    private static final class Container {
        char[] array = new char[4];  // used while bitmap == null and runs == null
        int size;                    // number of values in this chunk
        long[] bitmap;               // 1,024 longs when dense
        char[] runs;                 // start0, len0 - 1, start1, len1 - 1, ... (read-only form)

        String kind() { return runs != null ? "RUN" : bitmap != null ? "BITMAP" : "ARRAY"; }
        int bytes() { return runs != null ? 2 + 2 * runs.length : bitmap != null ? 8192 : 2 * size; }

        boolean contains(char low) {
            if (runs != null) {                                    // binary search over run starts
                int lo = 0, hi = runs.length / 2 - 1;
                while (lo <= hi) {
                    int mid = (lo + hi) >>> 1;
                    if (runs[2 * mid] > low) hi = mid - 1;
                    else if (runs[2 * mid] + runs[2 * mid + 1] < low) lo = mid + 1;
                    else return true;
                }
                return false;
            }
            if (bitmap != null) return (bitmap[low >>> 6] & (1L << (low & 63))) != 0;
            return Arrays.binarySearch(array, 0, size, low) >= 0;
        }

        void add(char low) {
            if (runs != null) unrun();
            if (bitmap != null) {
                long bit = 1L << (low & 63);
                if ((bitmap[low >>> 6] & bit) == 0) { bitmap[low >>> 6] |= bit; size++; }
                return;
            }
            int at = Arrays.binarySearch(array, 0, size, low);
            if (at >= 0) return;                                   // already present
            if (size == ARRAY_MAX) {                               // the array would pass 8 KB: switch to bits
                bitmap = new long[1024];
                for (int i = 0; i < size; i++) bitmap[array[i] >>> 6] |= 1L << (array[i] & 63);
                array = null;
                add(low);
                return;
            }
            at = -at - 1;                                          // insertion point keeps the array sorted
            if (size == array.length) array = Arrays.copyOf(array, size * 2);
            System.arraycopy(array, at, array, at + 1, size - at);
            array[at] = low;
            size++;
        }

        /** Switch to run form if that is the smallest of the three. */
        void runOptimize() {
            if (runs != null) return;
            char[] r = new char[16];
            int n = 0;
            for (int v = 0; v < 65536; ) {
                if (!contains((char) v)) { v++; continue; }
                int end = v;
                while (end + 1 < 65536 && contains((char) (end + 1))) end++;
                if (n + 2 > r.length) r = Arrays.copyOf(r, r.length * 2);
                r[n++] = (char) v; r[n++] = (char) (end - v);
                v = end + 1;
            }
            if (2 + 2 * n < bytes()) { runs = Arrays.copyOf(r, n); array = null; bitmap = null; }
        }

        /** Back to array or bitmap form so that add() can change it. */
        private void unrun() {
            char[] r = runs;
            runs = null; size = 0; array = new char[4];
            for (int i = 0; i < r.length; i += 2) for (int v = r[i]; v <= r[i] + r[i + 1]; v++) add((char) v);
        }
    }

    private final TreeMap<Integer, Container> chunks = new TreeMap<>();   // key = top 16 bits

    public void add(int x) { chunks.computeIfAbsent(x >>> 16, key -> new Container()).add((char) x); }
    public boolean contains(int x) { Container c = chunks.get(x >>> 16); return c != null && c.contains((char) x); }
    public int cardinality() { int n = 0; for (Container c : chunks.values()) n += c.size; return n; }
    public int bytes() { int n = 0; for (Container c : chunks.values()) n += 4 + c.bytes(); return n; }   // 4 = key + count
    public void runOptimize() { chunks.values().forEach(Container::runOptimize); }
    public String kindOf(int chunk) { Container c = chunks.get(chunk); return c == null ? "NONE" : c.kind(); }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        MiniRoaring r = new MiniRoaring();
        // Chunk 0: 1,000 scattered values. Chunk 1: every other value (32,768 of them). Chunk 2: one long run.
        for (int i = 0; i < 1000; i++) r.add(i * 61);
        for (int i = 0; i < 65536; i += 2) r.add(65536 + i);
        for (int i = 100; i < 50_100; i++) r.add(2 * 65536 + i);

        assert r.kindOf(0).equals("ARRAY") && r.kindOf(1).equals("BITMAP") && r.kindOf(2).equals("BITMAP") && r.kindOf(3).equals("NONE");
        assert r.cardinality() == 1000 + 32_768 + 50_000;
        r.runOptimize();
        assert r.kindOf(0).equals("ARRAY") : "1,000 separate values: 2,000 bytes as an array, 4,002 as runs";
        assert r.kindOf(1).equals("BITMAP") : "32,768 runs of length 1 would need 131,074 bytes";
        assert r.kindOf(2).equals("RUN") : "one run needs 6 bytes instead of 8,192";
        assert r.bytes() == (4 + 2000) + (4 + 8192) + (4 + 6) : r.bytes();
        assert r.bytes() * 25 < 4 * r.cardinality() : "under 1/25 of a plain int[]";

        assert r.contains(61) && !r.contains(62) && r.contains(65536) && !r.contains(65537);
        assert r.contains(2 * 65536 + 100) && r.contains(2 * 65536 + 50_099) && !r.contains(2 * 65536 + 99) && !r.contains(2 * 65536 + 50_100);
        r.add(2 * 65536 + 60_000);                      // adding to a run container converts it back first
        assert r.contains(2 * 65536 + 60_000) && r.contains(2 * 65536 + 25_000) && r.cardinality() == 83_769;

        // The switch from array to bitmap happens on value number 4,097.
        MiniRoaring edge = new MiniRoaring();
        for (int i = 0; i < 4096; i++) edge.add(i * 3);
        assert edge.kindOf(0).equals("ARRAY") && edge.bytes() == 4 + 8192;
        edge.add(65_000);
        assert edge.kindOf(0).equals("BITMAP") && edge.bytes() == 4 + 8192 && edge.cardinality() == 4097;

        // Agreement with a plain boolean[] on random data, before and after runOptimize.
        Random rnd = new Random(36);
        MiniRoaring m = new MiniRoaring();
        boolean[] truth = new boolean[300_000];
        for (int i = 0; i < 40_000; i++) { int x = rnd.nextInt(truth.length); m.add(x); truth[x] = true; }
        for (int x = 200_000; x < 230_000; x++) { m.add(x); truth[x] = true; }
        for (int pass = 0; pass < 2; pass++) {
            for (int x = 0; x < truth.length; x++) assert m.contains(x) == truth[x] : "mismatch at " + x + " in pass " + pass;
            m.runOptimize();
        }
        System.out.println("MiniRoaring: all checks passed. " + r.cardinality() + " values in " + r.bytes() + " bytes (plain int[]: " + 4 * r.cardinality() + ")");
    }
}
