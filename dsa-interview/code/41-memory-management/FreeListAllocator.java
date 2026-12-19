/**
 * A free-list allocator over an int array, like a tiny malloc.
 * Every block starts with one header word holding its size (header included).
 * Free blocks also keep the address of the next free block in their second word,
 * so the free list lives inside the free memory itself. The list is kept sorted
 * by address, which lets free() merge a block with free neighbours (coalescing).
 */
public class FreeListAllocator {
    enum Fit { FIRST, BEST }
    static final int NIL = -1, MIN = 2;                // a free block needs size + next

    final int[] heap; final Fit fit;
    int freeHead;                                      // address of the first free block

    FreeListAllocator(int words, Fit fit) {
        heap = new int[words]; this.fit = fit;
        heap[0] = words; heap[1] = NIL; freeHead = 0;  // one free block covers everything
    }

    /** Returns the address of n usable words, or NIL if no free block is big enough. */
    int malloc(int n) {
        int need = Math.max(MIN, n + 1);               // + 1 for the header
        int best = NIL, bestPrev = NIL;
        for (int b = freeHead, p = NIL; b != NIL; p = b, b = heap[b + 1]) {
            if (heap[b] < need) continue;
            if (best == NIL || heap[b] < heap[best]) { best = b; bestPrev = p; }
            if (fit == Fit.FIRST) break;               // first fit: stop at the first that fits
        }
        if (best == NIL) return NIL;
        int prev = bestPrev, b = best, size = heap[b], next = heap[b + 1];
        if (size - need >= MIN) {                      // split: the tail stays free
            int rest = b + need;
            heap[rest] = size - need; heap[rest + 1] = next;
            next = rest; heap[b] = need;
        }
        if (prev == NIL) freeHead = next; else heap[prev + 1] = next;
        return b + 1;                                  // the caller's words start after the header
    }

    void free(int p) {
        int b = p - 1, prev = NIL, cur = freeHead;
        while (cur != NIL && cur < b) { prev = cur; cur = heap[cur + 1]; }
        heap[b + 1] = cur;                             // insert in address order
        if (prev == NIL) freeHead = b; else heap[prev + 1] = b;
        if (cur != NIL && b + heap[b] == cur) {        // merge with the block after
            heap[b] += heap[cur]; heap[b + 1] = heap[cur + 1];
        }
        if (prev != NIL && prev + heap[prev] == b) {   // merge with the block before
            heap[prev] += heap[b]; heap[prev + 1] = heap[b + 1];
        }
    }

    int totalFree() { int s = 0; for (int b = freeHead; b != NIL; b = heap[b + 1]) s += heap[b]; return s; }
    int largestFree() { int m = 0; for (int b = freeHead; b != NIL; b = heap[b + 1]) m = Math.max(m, heap[b]); return m; }
    int freeBlocks() { int c = 0; for (int b = freeHead; b != NIL; b = heap[b + 1]) c++; return c; }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;          // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. Fragmentation: 16 words free in total, but no single hole of 11.
        FreeListAllocator a = new FreeListAllocator(32, Fit.FIRST);
        int p1 = a.malloc(7), p2 = a.malloc(7), p3 = a.malloc(7), p4 = a.malloc(7);
        assert p1 == 1 && p2 == 9 && p3 == 17 && p4 == 25 && a.freeHead == NIL;
        a.free(p1); a.free(p3);
        assert a.totalFree() == 16 && a.largestFree() == 8 && a.freeBlocks() == 2;
        assert a.malloc(10) == NIL : "enough memory in total, but it is in pieces";
        a.free(p2);                                    // neighbours on both sides are free
        assert a.freeBlocks() == 1 && a.largestFree() == 24 : "three blocks coalesced into one";
        assert a.malloc(10) == 1;

        // 2. First fit and best fit choose different holes.
        for (Fit f : Fit.values()) {
            FreeListAllocator h = new FreeListAllocator(40, f);
            int x1 = h.malloc(9), g1 = h.malloc(1), x2 = h.malloc(4), g2 = h.malloc(1);
            h.free(x1); h.free(x2);                    // holes of 10 and 5 words
            int got = h.malloc(3);                     // needs 4
            if (f == Fit.FIRST) assert got == x1 : "first fit takes the 10-word hole";
            else assert got == x2 : "best fit takes the 5-word hole";
            assert g1 > 0 && g2 > 0;
        }

        // 3. Free everything in any order and one block remains.
        FreeListAllocator c = new FreeListAllocator(64, Fit.BEST);
        int[] ps = new int[6];
        for (int i = 0; i < 6; i++) ps[i] = c.malloc(1 + i * 2);
        for (int i : new int[] { 3, 0, 5, 1, 4, 2 }) c.free(ps[i]);
        assert c.freeBlocks() == 1 && c.totalFree() == 64;
        System.out.println("FreeListAllocator: all checks passed");
    }
}
