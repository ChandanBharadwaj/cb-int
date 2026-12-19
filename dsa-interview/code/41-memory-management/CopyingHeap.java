import java.util.ArrayList;
import java.util.List;

/**
 * A semispace copying collector (C. J. Cheney, 1970) over an int array.
 * The array is two halves. New objects are bump-allocated in from-space. A collection
 * copies every reachable object into to-space, breadth first, using to-space itself as
 * the queue: scan chases free. The two halves then swap roles. Garbage is never touched.
 * An object is [n, field1..fieldN]. A copied object's old header becomes -(newAddress + 1),
 * a forwarding address, so every later reference to it finds the copy.
 */
public class CopyingHeap {
    static final int NIL = -1;
    final int[] mem; final int semi;
    int from = 0, top = 0;                             // from-space start and bump pointer
    final List<Integer> roots = new ArrayList<>();
    int copied = 0;

    CopyingHeap(int semiWords) { semi = semiWords; mem = new int[2 * semiWords]; }

    int alloc(int nFields) {
        if (top + 1 + nFields > from + semi) { collect(); if (top + 1 + nFields > from + semi) return NIL; }
        int a = top; top += 1 + nFields;               // bump the pointer
        mem[a] = nFields;
        for (int i = 1; i <= nFields; i++) mem[a + i] = NIL;
        return a;
    }

    private int free;                                  // next free word in to-space during a collection

    /** Copy one object to to-space unless it was copied already. Returns its new address. */
    private int copy(int a) {
        if (a == NIL) return NIL;
        if (mem[a] < 0) return -mem[a] - 1;            // forwarded: follow it
        int n = mem[a], to = free;
        System.arraycopy(mem, a, mem, to, 1 + n);
        free += 1 + n; copied++;
        mem[a] = -to - 1;                              // leave a forwarding address behind
        return to;
    }

    void collect() {
        int toStart = from == 0 ? semi : 0;
        free = toStart; copied = 0;
        int scan = toStart;
        roots.replaceAll(this::copy);                  // 1. copy what the roots point at
        while (scan < free) {                          // 2. scan copied objects in order
            int n = mem[scan];
            for (int i = 1; i <= n; i++) mem[scan + i] = copy(mem[scan + i]);
            scan += 1 + n;                             //    their children join the queue
        }
        from = toStart; top = free;                    // 3. swap: old from-space is all free
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;          // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        CopyingHeap h = new CopyingHeap(32);
        int A = h.alloc(2), junk1 = h.alloc(3), B = h.alloc(1), junk2 = h.alloc(2), C = h.alloc(0);
        h.mem[A + 1] = B; h.mem[A + 2] = C; h.mem[B + 1] = A;   // A <-> B cycle, A -> C
        h.mem[junk1 + 1] = junk2;                               // garbage that points at garbage
        h.roots.add(A);
        assert h.top == 3 + 4 + 2 + 3 + 1;
        h.collect();
        assert h.from == 32 && h.copied == 3 && h.top == 32 + 3 + 2 + 1 : "only A, B, C copied";
        int a = h.roots.get(0), b = h.mem[a + 1], c = h.mem[a + 2];
        assert a == 32 && b == 35 && c == 37 : "breadth-first order: A, then its children B and C";
        assert h.mem[b + 1] == a : "the cycle survives, pointing at the new A";

        // Allocation after a GC continues right after the survivors, and the halves swap back.
        int d = h.alloc(1); h.mem[d + 1] = c; h.mem[c] = 0; h.roots.add(d);
        h.collect();
        assert h.from == 0 && h.copied == 4;
        int a2 = h.roots.get(0), d2 = h.roots.get(1);
        assert h.mem[h.mem[a2 + 2]] == 0 && h.mem[d2 + 1] == h.mem[a2 + 2] : "C copied once, shared by A and D";

        // Filling from-space triggers a collection; garbage costs nothing to reclaim.
        CopyingHeap g = new CopyingHeap(16);
        int keep = g.alloc(1); g.roots.add(keep);
        for (int i = 0; i < 100; i++) assert g.alloc(2) != NIL : "garbage is reclaimed on every GC";
        assert g.roots.get(0) == g.from || g.copied >= 1;
        System.out.println("CopyingHeap: all checks passed");
    }
}
