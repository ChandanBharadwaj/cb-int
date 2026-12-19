import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Bump-pointer allocation, the way a JVM fills its young generation.
 * The free space is one contiguous range [top, end). Allocating moves top forward.
 * A shared Eden hands out whole TLABs (thread-local allocation buffers) with one CAS;
 * inside its TLAB a thread bumps a plain field, with no synchronisation at all.
 */
public class BumpAllocator {
    static final int ALIGN = 8;                         // HotSpot aligns objects to 8 bytes

    static int align(int bytes) { return (bytes + ALIGN - 1) & -ALIGN; }

    /** The shared space. Many threads take TLAB-sized chunks from it. */
    static final class Eden {
        final int end;
        final AtomicInteger top = new AtomicInteger(0);
        Eden(int bytes) { end = bytes; }

        /** Claim [start, start + size) or return -1 when eden is full. */
        int claim(int size) {
            while (true) {
                int t = top.get();
                if (t + size > end) return -1;          // full: time for a young GC
                if (top.compareAndSet(t, t + size)) return t;
            }
        }
        void reset() { top.set(0); }                    // after a copying GC, eden is empty again
    }

    /** One thread's buffer. Not shared, so top is a plain int. */
    static final class Tlab {
        final Eden eden; final int tlabSize;
        int top = 0, end = 0;                           // empty until the first refill
        int refills = 0, wasted = 0;
        Tlab(Eden eden, int tlabSize) { this.eden = eden; this.tlabSize = tlabSize; }

        /** Returns the address of a new object, or -1 if eden is exhausted. */
        int allocate(int bytes) {
            int size = align(bytes);
            if (top + size <= end) {                    // fast path: a compare and an add
                int addr = top; top += size; return addr;
            }
            if (size > tlabSize / 2) return eden.claim(size);   // big object: straight to eden
            wasted += end - top;                        // the unused tail of the old TLAB
            int start = eden.claim(tlabSize);           // slow path: one CAS for a new TLAB
            if (start < 0) return -1;
            refills++; top = start; end = start + tlabSize;
            int addr = top; top += size; return addr;
        }
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;           // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        assert align(1) == 8 && align(8) == 8 && align(12) == 16 && align(24) == 24;

        // 1. One thread: addresses are consecutive and aligned.
        Eden eden = new Eden(1024);
        Tlab t = new Tlab(eden, 256);
        assert t.allocate(12) == 0;                     // 12 -> 16 bytes
        assert t.allocate(24) == 16;
        assert t.allocate(16) == 40 && t.refills == 1;

        // 2. A big object bypasses the TLAB.
        int big = t.allocate(240);           // does not fit in the 200 bytes left
        assert big == 256 : "claimed from eden after the first TLAB";

        // 3. Running out: allocate until -1, then a "GC" resets eden.
        int n = 0;
        while (t.allocate(32) >= 0) n++;
        assert n > 0 && eden.top.get() <= eden.end;
        eden.reset(); t.top = t.end = 0;
        assert t.allocate(32) == 0;

        // 4. Four threads allocate at once. No two objects may overlap.
        Eden shared = new Eden(1 << 20);
        List<int[]> spans = java.util.Collections.synchronizedList(new ArrayList<>());
        Thread[] th = new Thread[4];
        for (int i = 0; i < th.length; i++) {
            th[i] = new Thread(() -> {
                Tlab mine = new Tlab(shared, 4096);
                for (int j = 0; j < 2000; j++) {
                    int sz = 8 + (j % 5) * 8, a = mine.allocate(sz);
                    if (a >= 0) spans.add(new int[] { a, a + align(sz) });
                }
            });
            th[i].start();
        }
        for (Thread x : th) x.join();
        spans.sort((p, q) -> Integer.compare(p[0], q[0]));
        for (int i = 1; i < spans.size(); i++)
            assert spans.get(i - 1)[1] <= spans.get(i)[0] : "overlap at " + spans.get(i)[0];
        assert spans.size() == 8000;
        System.out.println("BumpAllocator: all checks passed (" + spans.size() + " objects, no overlap)");
    }
}
