import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

/**
 * The Michael-Scott lock-free queue (1996), the design behind ConcurrentLinkedQueue.
 * A dummy node sits at the front. Enqueue takes two CAS steps: link the new node after the
 * last one, then swing tail forward. Any thread that finds tail lagging swings it forward
 * itself ("helping"), so a thread paused between the two steps never blocks the others.
 */
public class MsQueue<T> {
    static final class Node<T> {
        final T value;
        final AtomicReference<Node<T>> next = new AtomicReference<>();
        Node(T value) { this.value = value; }
    }

    private final AtomicReference<Node<T>> head, tail;

    public MsQueue() {
        Node<T> dummy = new Node<>(null);
        head = new AtomicReference<>(dummy);
        tail = new AtomicReference<>(dummy);
    }

    public void enqueue(T value) {
        Node<T> node = new Node<>(value);
        while (true) {
            Node<T> last = tail.get(), next = last.next.get();
            if (last != tail.get()) continue;                  // tail moved under us: re-read
            if (next == null) {
                if (last.next.compareAndSet(null, node)) {     // step 1: link
                    tail.compareAndSet(last, node);            // step 2: swing tail (may fail: fine)
                    return;
                }
            } else {
                tail.compareAndSet(last, next);                // tail lags: help, then retry
            }
        }
    }

    public T dequeue() {
        while (true) {
            Node<T> first = head.get(), last = tail.get(), next = first.next.get();
            if (first != head.get()) continue;
            if (next == null) return null;                     // only the dummy: empty
            if (first == last) { tail.compareAndSet(last, next); continue; }   // help a lagging tail
            if (head.compareAndSet(first, next)) return next.value;           // next becomes the dummy
        }
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        MsQueue<String> q = new MsQueue<>();
        assert q.dequeue() == null;
        q.enqueue("a"); q.enqueue("b"); q.enqueue("c");
        assert "a".equals(q.dequeue()) && "b".equals(q.dequeue());
        q.enqueue("d");
        assert "c".equals(q.dequeue()) && "d".equals(q.dequeue()) && q.dequeue() == null;

        // A producer that paused after step 1: tail lags one node behind. Others still progress.
        MsQueue<Integer> lag = new MsQueue<>();
        Node<Integer> half = new Node<>(1);
        lag.tail.get().next.set(half);                          // step 1 done, step 2 not yet
        lag.enqueue(2);                                         // helps swing tail, then links 2
        assert lag.tail.get().value == 2;
        assert lag.dequeue() == 1 && lag.dequeue() == 2 && lag.dequeue() == null;

        // Threads: 3 producers, 3 consumers. Nothing lost, nothing doubled, and each
        // consumer sees every producer's values in increasing order (FIFO).
        int producers = 3, per = 30_000;
        MsQueue<int[]> shared = new MsQueue<>();
        AtomicInteger taken = new AtomicInteger();
        boolean[][] seen = new boolean[producers][per];
        List<String> errors = java.util.Collections.synchronizedList(new ArrayList<>());
        List<Thread> ts = new ArrayList<>();
        for (int p = 0; p < producers; p++) {
            int id = p;
            ts.add(new Thread(() -> { for (int i = 0; i < per; i++) shared.enqueue(new int[]{id, i}); }));
        }
        for (int c = 0; c < 3; c++) ts.add(new Thread(() -> {
            int[] lastSeen = {-1, -1, -1};
            while (taken.get() < producers * per) {
                int[] v = shared.dequeue();
                if (v == null) { Thread.onSpinWait(); continue; }
                taken.incrementAndGet();
                if (v[1] <= lastSeen[v[0]]) errors.add("out of order " + v[0] + ":" + v[1]);
                lastSeen[v[0]] = v[1];
                synchronized (seen) { if (seen[v[0]][v[1]]) errors.add("duplicate"); seen[v[0]][v[1]] = true; }
            }
        }));
        for (Thread t : ts) t.start();
        for (Thread t : ts) t.join();
        assert errors.isEmpty() : errors.get(0);
        assert taken.get() == producers * per && shared.dequeue() == null;
        for (boolean[] row : seen) for (boolean b : row) assert b : "a value was lost";
        System.out.println("MsQueue: all checks passed");
    }
}
