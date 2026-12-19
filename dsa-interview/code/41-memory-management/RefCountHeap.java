import java.util.ArrayDeque;
import java.util.Arrays;

/**
 * Reference counting over an int-array heap. Each object is [count, nFields, field...].
 * A field holds the address of another object, or NIL. Weak fields point at an object
 * without counting, the way Rust's Weak, Swift's weak and Python's weakref do.
 * When a count reaches zero the object is freed at once, and its own references are
 * released, which can free more objects in a cascade. A cycle keeps its counts above
 * zero after the last outside reference is gone, so it is never freed: a leak.
 */
public class RefCountHeap {
    static final int NIL = -1;
    final int[] heap; int top = 0;
    final boolean[] weak;                              // weak[addr of a field slot]
    final boolean[] freed;
    int frees = 0;

    RefCountHeap(int words) { heap = new int[words]; weak = new boolean[words]; freed = new boolean[words]; }

    int alloc(int nFields) {
        int a = top; top += 2 + nFields;
        heap[a] = 0; heap[a + 1] = nFields;
        Arrays.fill(heap, a + 2, a + 2 + nFields, NIL);
        return a;
    }
    int count(int a) { return heap[a]; }

    /** A root (a local variable or static field) starts or stops pointing at an object. */
    void retain(int a) { if (a != NIL) heap[a]++; }
    void release(int a) {
        ArrayDeque<Integer> work = new ArrayDeque<>();  // explicit stack: long chains do not overflow
        if (a != NIL) work.push(a);
        while (!work.isEmpty()) {
            int x = work.pop();
            if (--heap[x] > 0) continue;
            freed[x] = true; frees++;                   // count hit 0: free it now
            for (int i = 0; i < heap[x + 1]; i++) {
                int slot = x + 2 + i, y = heap[slot];
                if (y != NIL && !weak[slot]) work.push(y);   // drop what it pointed at
                heap[slot] = NIL;
            }
        }
    }

    /** obj.field[i] = target. Retain the new value before releasing the old one. */
    void set(int obj, int i, int target, boolean isWeak) {
        int slot = obj + 2 + i, old = heap[slot];
        boolean wasWeak = weak[slot];
        if (!isWeak) retain(target);
        heap[slot] = target; weak[slot] = isWeak;
        if (!wasWeak) release(old);
    }
    void set(int obj, int i, int target) { set(obj, i, target, false); }

    /** A weak reference reads as NIL once its target is gone (upgrade() in Rust). */
    int deref(int obj, int i) { int y = heap[obj + 2 + i]; return y != NIL && freed[y] ? NIL : y; }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;          // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. A chain root -> A -> B -> C is freed in one cascade when the root lets go.
        RefCountHeap h = new RefCountHeap(64);
        int a = h.alloc(1), b = h.alloc(1), c = h.alloc(0);
        h.retain(a); h.set(a, 0, b); h.set(b, 0, c);
        assert h.count(a) == 1 && h.count(b) == 1 && h.count(c) == 1;
        h.release(a);
        assert h.freed[a] && h.freed[b] && h.freed[c] && h.frees == 3;

        // 2. Shared object: two parents, freed only after both let go.
        RefCountHeap s = new RefCountHeap(64);
        int p = s.alloc(1), q = s.alloc(1), shared = s.alloc(0);
        s.retain(p); s.retain(q); s.set(p, 0, shared); s.set(q, 0, shared);
        assert s.count(shared) == 2;
        s.release(p); assert !s.freed[shared] && s.count(shared) == 1;
        s.release(q); assert s.freed[shared];

        // 3. A cycle: parent <-> child. Cut the root and both stay at count 1, forever.
        RefCountHeap cy = new RefCountHeap(64);
        int parent = cy.alloc(1), child = cy.alloc(1);
        cy.retain(parent); cy.set(parent, 0, child); cy.set(child, 0, parent);
        cy.release(parent);
        assert !cy.freed[parent] && !cy.freed[child] && cy.count(parent) == 1 && cy.count(child) == 1 : "leaked";

        // 4. Same shape, back pointer weak: the cycle no longer holds itself up.
        RefCountHeap w = new RefCountHeap(64);
        int wp = w.alloc(1), wc = w.alloc(1);
        w.retain(wp); w.set(wp, 0, wc); w.set(wc, 0, wp, true);
        assert w.count(wp) == 1 && w.deref(wc, 0) == wp;
        w.retain(wc);                                  // someone else still holds the child
        w.release(wp);
        assert w.freed[wp] && !w.freed[wc] && w.deref(wc, 0) == NIL : "weak ref sees the parent gone";
        w.release(wc); assert w.freed[wc];

        // 5. Overwriting a field releases the old target; self-assignment is safe.
        RefCountHeap o = new RefCountHeap(64);
        int box = o.alloc(1), v1 = o.alloc(0), v2 = o.alloc(0);
        o.retain(box); o.set(box, 0, v1); o.set(box, 0, v1);
        assert o.count(v1) == 1 && !o.freed[v1] : "retain before release";
        o.set(box, 0, v2);
        assert o.freed[v1] && o.count(v2) == 1;
        System.out.println("RefCountHeap: all checks passed");
    }
}
