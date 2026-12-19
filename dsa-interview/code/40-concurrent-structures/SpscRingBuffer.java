import java.util.concurrent.atomic.AtomicLong;

/**
 * A bounded single-producer single-consumer ring buffer, the core idea of the LMAX Disruptor.
 * Two counters only grow: tail (next sequence to write) and head (next sequence to read).
 * Slot = sequence & (capacity - 1), so capacity must be a power of two. Only the producer
 * writes tail and only the consumer writes head, so no CAS is needed: each side publishes
 * its counter with a release write, and the other side reads it with an acquire read.
 */
public class SpscRingBuffer<T> {
    private final Object[] slots;
    private final int mask;
    // Producer's and consumer's counters. Real code pads them onto separate 64-byte cache
    // lines (or uses @Contended) so the two threads do not fight over one line.
    private final AtomicLong tail = new AtomicLong(), head = new AtomicLong();
    private long cachedHead, cachedTail;          // each side's private, possibly stale, copy

    public SpscRingBuffer(int capacity) {
        if (capacity < 2 || Integer.bitCount(capacity) != 1) throw new IllegalArgumentException("power of two");
        slots = new Object[capacity];
        mask = capacity - 1;
    }

    /** Producer thread only. False when the buffer is full. */
    public boolean offer(T value) {
        long t = tail.getPlain();
        if (t - cachedHead == slots.length) {             // looks full: refresh the consumer's position
            cachedHead = head.getAcquire();
            if (t - cachedHead == slots.length) return false;
        }
        slots[(int) (t & mask)] = value;                   // write the slot first ...
        tail.setRelease(t + 1);                            // ... then publish it
        return true;
    }

    /** Consumer thread only. Null when the buffer is empty. */
    @SuppressWarnings("unchecked")
    public T poll() {
        long h = head.getPlain();
        if (h == cachedTail) {
            cachedTail = tail.getAcquire();                // sees every slot written before the release
            if (h == cachedTail) return null;
        }
        int i = (int) (h & mask);
        T v = (T) slots[i];
        slots[i] = null;                                   // let the GC have it
        head.setRelease(h + 1);                            // hand the slot back to the producer
        return v;
    }

    public int size() { return (int) (tail.get() - head.get()); }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        SpscRingBuffer<Integer> r = new SpscRingBuffer<>(4);
        assert r.poll() == null;
        for (int i = 0; i < 4; i++) assert r.offer(i);
        assert !r.offer(99) : "full: the producer may not lap the consumer";
        assert r.poll() == 0 && r.offer(4) && r.size() == 4;
        for (int i = 1; i <= 4; i++) assert r.poll() == i;
        assert r.poll() == null;

        // Wrap-around many times: sequence 1,000,001 lands in slot 1,000,001 & 3 = 1.
        for (int i = 0; i < 1_000_000; i++) { assert r.offer(i); assert r.poll() == i; }

        try { new SpscRingBuffer<Integer>(6); assert false; } catch (IllegalArgumentException expected) { }

        // Two threads: the consumer must see 0, 1, 2, ... with no gap and no repeat.
        int n = 2_000_000;
        SpscRingBuffer<Integer> ring = new SpscRingBuffer<>(1024);
        long[] result = new long[2];
        Thread consumer = new Thread(() -> {
            int expect = 0;
            while (expect < n) {
                Integer v = ring.poll();
                if (v == null) { Thread.onSpinWait(); continue; }
                if (v != expect) { result[1] = -1; return; }
                expect++;
            }
            result[0] = expect;
        });
        Thread producer = new Thread(() -> {
            for (int i = 0; i < n; ) if (ring.offer(i)) i++; else Thread.onSpinWait();
        });
        consumer.start(); producer.start();
        producer.join(); consumer.join();
        assert result[1] == 0 : "consumer saw a value out of order";
        assert result[0] == n && ring.poll() == null;
        System.out.println("SpscRingBuffer: all checks passed");
    }
}
