import java.util.Arrays;
import java.util.Random;

public class RadixSort {

    // LSD radix sort of non-negative ints: four stable counting-sort passes,
    // one byte per pass, lowest byte first. O(4 * (n + 256)) time, O(n) space.
    public static void radixSort(int[] a) {
        int[] out = new int[a.length];
        for (int shift = 0; shift < 32; shift += 8) {         // 4 passes: lowest byte first
            int[] start = new int[257];
            for (int x : a) start[((x >>> shift) & 0xFF) + 1]++;
            for (int v = 0; v < 256; v++) start[v + 1] += start[v];
            for (int x : a) out[start[(x >>> shift) & 0xFF]++] = x;   // stable: left to right
            int[] t = a; a = out; out = t;                    // the output becomes the next input
        }
        // 4 passes is an even number of swaps, so the sorted data is back in the caller's array.
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        int[] a = {170, 45, 75, 90, 802, 24, 2, 66};
        radixSort(a);
        assert Arrays.equals(a, new int[]{2, 24, 45, 66, 75, 90, 170, 802});
        int[] empty = {};
        radixSort(empty);
        int[] big = {Integer.MAX_VALUE, 0, 1 << 24, 255, 256, 65536};
        int[] wantBig = big.clone();
        Arrays.sort(wantBig);
        radixSort(big);
        assert Arrays.equals(big, wantBig);
        Random rnd = new Random(6);
        for (int t = 0; t < 200; t++) {          // cross-check against the library
            int[] x = new int[rnd.nextInt(200)];
            for (int i = 0; i < x.length; i++) x[i] = rnd.nextInt(Integer.MAX_VALUE);
            int[] want = x.clone();
            Arrays.sort(want);
            radixSort(x);
            assert Arrays.equals(x, want);
        }
        System.out.println("RadixSort: OK");
    }
}
