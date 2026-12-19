import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;

/**
 * A tracing heap over an int array, collected by mark-sweep or by mark-compact.
 * Every block starts with a header: (size << 2) | FREE | MARK, where size counts the
 * words after the header. An object's words are its fields: addresses of other objects, or NIL.
 * Because every block has a header, the heap can be walked from address 0 to the end.
 */
public class MarkSweepHeap {
    static final int NIL = -1, MARK = 1, FREE = 2;
    final int[] heap; final List<Integer> roots = new ArrayList<>();

    MarkSweepHeap(int words) { heap = new int[words]; heap[0] = ((words - 1) << 2) | FREE; }

    static int size(int h) { return h >>> 2; }
    int next(int a) { return a + 1 + size(heap[a]); }

    /** First fit over the whole heap. Returns NIL when no free block is big enough. */
    int alloc(int nFields) {
        for (int a = 0; a < heap.length; a = next(a)) {
            int h = heap[a];
            if ((h & FREE) == 0 || size(h) < nFields) continue;
            int rest = size(h) - nFields;
            heap[a] = nFields << 2;                    // an object, not marked
            if (rest > 0) heap[a + 1 + nFields] = ((rest - 1) << 2) | FREE;   // split off the tail
            for (int i = 1; i <= nFields; i++) heap[a + i] = NIL;
            return a;
        }
        return NIL;
    }

    /** Mark: everything reachable from the roots, with an explicit stack (no recursion). */
    int mark() {
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        int marked = 0;
        for (int r : roots) if (r != NIL) stack.push(r);
        while (!stack.isEmpty()) {
            int a = stack.pop();
            if ((heap[a] & MARK) != 0) continue;       // already marked: cycles stop here
            heap[a] |= MARK; marked++;
            for (int i = 1; i <= size(heap[a]); i++) if (heap[a + i] != NIL) stack.push(heap[a + i]);
        }
        return marked;
    }

    /** Sweep: walk every block; unmarked objects become free; neighbours merge. */
    int sweep() {
        int freed = 0, lastFree = NIL;
        for (int a = 0; a < heap.length; a = next(a)) {
            int h = heap[a];
            if ((h & FREE) == 0 && (h & MARK) == 0) { heap[a] = h | FREE; freed++; }
            else heap[a] = h & ~MARK;                  // survivor: clear the mark for next time
            if ((heap[a] & FREE) == 0) { lastFree = NIL; continue; }
            if (lastFree != NIL)                       // merge with the free block just before
                heap[lastFree] = ((size(heap[lastFree]) + 1 + size(heap[a])) << 2) | FREE;
            else lastFree = a;
        }
        return freed;
    }

    /** Mark-compact (LISP2): slide live objects to the start of the heap in address order. */
    int compact() {
        mark();
        int[] fwd = new int[heap.length];              // side table of new addresses
        int to = 0, live = 0;
        for (int a = 0; a < heap.length; a = next(a))  // pass 1: compute new addresses
            if ((heap[a] & MARK) != 0) { fwd[a] = to; to += 1 + size(heap[a]); live++; }
        roots.replaceAll(r -> r == NIL ? NIL : fwd[r]);
        for (int a = 0; a < heap.length; a = next(a))  // pass 2: rewrite every reference
            if ((heap[a] & MARK) != 0)
                for (int i = 1; i <= size(heap[a]); i++) if (heap[a + i] != NIL) heap[a + i] = fwd[heap[a + i]];
        for (int a = 0; a < heap.length; ) {           // pass 3: move, lowest address first
            int n = next(a);
            if ((heap[a] & MARK) != 0) {
                int dst = fwd[a];
                heap[a] &= ~MARK;
                System.arraycopy(heap, a, heap, dst, n - a);
            }
            a = n;
        }
        if (to < heap.length) heap[to] = ((heap.length - to - 1) << 2) | FREE;   // one free block
        return live;
    }

    int largestFree() {
        int m = 0;
        for (int a = 0; a < heap.length; a = next(a)) if ((heap[a] & FREE) != 0) m = Math.max(m, size(heap[a]));
        return m;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;          // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Graph: root -> A -> B -> A (cycle), A -> C. D and E are garbage; E -> D.
        MarkSweepHeap h = new MarkSweepHeap(40);
        int A = h.alloc(2), D = h.alloc(1), B = h.alloc(1), E = h.alloc(1), C = h.alloc(0);
        h.heap[A + 1] = B; h.heap[A + 2] = C; h.heap[B + 1] = A; h.heap[E + 1] = D;
        h.roots.add(A);
        assert h.mark() == 3 : "A, B, C are reachable; the A-B cycle is marked once";
        assert h.sweep() == 2 : "D and E freed";
        assert (h.heap[D] & FREE) != 0 && (h.heap[A] & MARK) == 0;
        // Free space is now in three pieces: D (2 words), E (2 words), the tail.
        int before = h.largestFree();
        assert h.alloc(before + 1) == NIL : "a bigger request fails although enough is free in total";

        // Mark-compact the same heap: live objects slide down, one free block remains.
        h.roots.add(B);
        assert h.compact() == 3;
        int a2 = h.roots.get(0), b2 = h.roots.get(1);
        assert a2 == 0 && h.heap[a2 + 1] == b2 && h.heap[b2 + 1] == a2 : "references rewritten";
        int c2 = h.heap[a2 + 2];
        assert size(h.heap[c2]) == 0 && h.next(c2) == 3 + 2 + 1 : "A, B, C packed into 6 words";
        assert h.largestFree() == 40 - 6 - 1 : "all free space in one block after the objects";
        assert h.alloc(20) == 6;

        // Garbage only: everything is freed and merged into one block.
        MarkSweepHeap g = new MarkSweepHeap(30);
        for (int i = 0; i < 5; i++) g.alloc(i % 3);
        assert g.mark() == 0 && g.sweep() == 5 && g.largestFree() == 29;
        System.out.println("MarkSweepHeap: all checks passed");
    }
}
