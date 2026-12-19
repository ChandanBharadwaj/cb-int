import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.atomic.AtomicStampedReference;

/**
 * A lock-free stack (R. Kent Treiber, 1986). The whole stack is one AtomicReference to the
 * top node; push and pop read the top, prepare the change, and publish it with one
 * compare-and-set, retrying if another thread got there first.
 * StampedStack (nested) pairs the top with a version number to rule out the ABA problem.
 */
public class TreiberStack<T> {
    static final class Node<T> {
        final T value;
        Node<T> next;
        Node(T value) { this.value = value; }
    }

    private final AtomicReference<Node<T>> top = new AtomicReference<>();

    public void push(T value) { pushNode(new Node<>(value)); }

    void pushNode(Node<T> node) {               // package-private: lets the test reuse a node
        while (true) {
            Node<T> old = top.get();
            node.next = old;
            if (top.compareAndSet(old, node)) return;   // nobody moved top: done
        }                                               // someone did: read again, retry
    }

    public T pop() { Node<T> n = popNode(); return n == null ? null : n.value; }

    Node<T> popNode() {
        while (true) {
            Node<T> old = top.get();
            if (old == null) return null;
            Node<T> next = old.next;
            if (top.compareAndSet(old, next)) return old;
        }
    }

    /** Same stack, but top carries a stamp that grows on every change. */
    public static final class StampedStack<T> {
        private final AtomicStampedReference<Node<T>> top = new AtomicStampedReference<>(null, 0);

        public void push(T value) { pushNode(new Node<>(value)); }

        void pushNode(Node<T> node) {
            int[] stamp = new int[1];
            while (true) {
                Node<T> old = top.get(stamp);
                node.next = old;
                if (top.compareAndSet(old, node, stamp[0], stamp[0] + 1)) return;
            }
        }

        Node<T> popNode() {
            int[] stamp = new int[1];
            while (true) {
                Node<T> old = top.get(stamp);
                if (old == null) return null;
                if (top.compareAndSet(old, old.next, stamp[0], stamp[0] + 1)) return old;
            }
        }
        AtomicStampedReference<Node<T>> topRef() { return top; }
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. Single thread: last in, first out.
        TreiberStack<Integer> s = new TreiberStack<>();
        for (int i = 1; i <= 3; i++) s.push(i);
        assert s.pop() == 3 && s.pop() == 2 && s.pop() == 1 && s.pop() == null;

        // 2. ABA, replayed step by step in one thread. Stack: A -> B -> C.
        TreiberStack<String> st = new TreiberStack<>();
        st.push("C"); st.push("B"); st.push("A");
        Node<String> t1Old = st.top.get(), t1Next = t1Old.next;   // T1 reads top = A, next = B, then pauses
        Node<String> a = st.popNode(), b = st.popNode();          // T2 pops A and B ...
        st.pushNode(a);                                          // ... and pushes node A back (reused)
        assert st.top.compareAndSet(t1Old, t1Next) : "T1's CAS succeeds: top is A again";
        assert st.top.get() == b : "top now points at B, a node T2 already popped";
        assert "B".equals(st.pop()) && "C".equals(st.pop()) && st.pop() == null : "A is lost, B popped twice";

        // 3. Same interleaving with a stamp: T1's CAS fails, so T1 retries with fresh values.
        StampedStack<String> ss = new StampedStack<>();
        ss.push("C"); ss.push("B"); ss.push("A");
        int[] seen = new int[1];
        Node<String> o = ss.topRef().get(seen), n = o.next;
        Node<String> a2 = ss.popNode(); ss.popNode(); ss.pushNode(a2);
        assert ss.topRef().getReference() == o && ss.topRef().getStamp() == seen[0] + 3;
        assert !ss.topRef().compareAndSet(o, n, seen[0], seen[0] + 1) : "stamp changed, CAS refused";

        // 4. Fresh nodes (what normal Java code does): a new node is never == the old one.
        TreiberStack<String> fs = new TreiberStack<>();
        fs.push("C"); fs.push("B"); fs.push("A");
        Node<String> fo = fs.top.get(), fn = fo.next;
        fs.pop(); fs.pop(); fs.push("A");                       // same value, different object
        assert !fs.top.compareAndSet(fo, fn) : "GC keeps old A alive while T1 holds it, so no ABA";

        // 5. Threads: every pushed value is popped exactly once.
        TreiberStack<Integer> shared = new TreiberStack<>();
        int threads = 4, per = 20_000;
        List<Thread> ts = new ArrayList<>();
        List<List<Integer>> popped = new ArrayList<>();
        for (int t = 0; t < threads; t++) {
            int id = t;
            List<Integer> mine = new ArrayList<>();
            popped.add(mine);
            ts.add(new Thread(() -> {
                for (int i = 0; i < per; i++) {
                    shared.push(id * per + i);
                    if (i % 2 == 1) { Integer v = shared.pop(); if (v != null) mine.add(v); }
                }
            }));
        }
        for (Thread t : ts) t.start();
        for (Thread t : ts) t.join();
        List<Integer> all = new ArrayList<>();
        popped.forEach(all::addAll);
        for (Integer v; (v = shared.pop()) != null; ) all.add(v);
        Collections.sort(all);
        assert all.size() == threads * per : all.size();
        for (int i = 0; i < all.size(); i++) assert all.get(i) == i : "value " + i + " lost or duplicated";
        System.out.println("TreiberStack: all checks passed");
    }
}
