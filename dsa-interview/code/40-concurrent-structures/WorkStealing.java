import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.ForkJoinPool;
import java.util.concurrent.RecursiveTask;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/**
 * A tiny work-stealing pool that sums an array. Each worker owns a deque. It pushes the
 * halves it splits off onto the FRONT and takes its next task from the FRONT (newest first,
 * still warm in cache). An idle worker steals from the BACK of another worker's deque, where
 * the oldest and therefore biggest pieces sit. ForkJoinPool works the same way.
 */
public class WorkStealing {
    record Range(int from, int to) { int size() { return to - from; } }

    static final int LEAF = 1_000;

    static long run(long[] data, int workers, int[] stats) throws InterruptedException {
        List<ConcurrentLinkedDeque<Range>> deques = new ArrayList<>();
        for (int w = 0; w < workers; w++) deques.add(new ConcurrentLinkedDeque<>());
        AtomicLong total = new AtomicLong();
        AtomicInteger pending = new AtomicInteger(1), steals = new AtomicInteger(), tasks = new AtomicInteger();
        deques.get(0).addFirst(new Range(0, data.length));
        List<Thread> ts = new ArrayList<>();
        for (int w = 0; w < workers; w++) {
            int me = w;
            ts.add(new Thread(() -> {
                ConcurrentLinkedDeque<Range> mine = deques.get(me);
                while (pending.get() > 0) {
                    Range r = mine.pollFirst();                              // own work: newest first
                    for (int v = 1; r == null && v < workers; v++) {
                        r = deques.get((me + v) % workers).pollLast();       // steal: oldest first
                        if (r != null) steals.incrementAndGet();
                    }
                    if (r == null) { Thread.onSpinWait(); continue; }
                    tasks.incrementAndGet();
                    while (r.size() > LEAF) {                                // split: keep the left half,
                        int mid = (r.from() + r.to()) >>> 1;                 // offer the right half
                        pending.incrementAndGet();
                        mine.addFirst(new Range(mid, r.to()));
                        r = new Range(r.from(), mid);
                    }
                    long s = 0;
                    for (int i = r.from(); i < r.to(); i++) s += data[i];
                    total.addAndGet(s);
                    pending.decrementAndGet();                               // this range is finished
                }
            }));
        }
        for (Thread t : ts) t.start();
        for (Thread t : ts) t.join();
        stats[0] = steals.get(); stats[1] = tasks.get();
        return total.get();
    }

    /** The same job written for ForkJoinPool. */
    static final class SumTask extends RecursiveTask<Long> {
        final long[] data; final int from, to;
        SumTask(long[] data, int from, int to) { this.data = data; this.from = from; this.to = to; }
        protected Long compute() {
            if (to - from <= LEAF) { long s = 0; for (int i = from; i < to; i++) s += data[i]; return s; }
            int mid = (from + to) >>> 1;
            SumTask right = new SumTask(data, mid, to);
            right.fork();                                   // pushed on this worker's deque
            long left = new SumTask(data, from, mid).compute();
            return left + right.join();                     // join may run it here if nobody stole it
        }
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        long[] data = new long[100_000];
        long expected = 0;
        for (int i = 0; i < data.length; i++) { data[i] = i % 97; expected += data[i]; }

        int[] stats = new int[2];
        assert run(data, 1, stats) == expected && stats[0] == 0 : "one worker: nothing to steal";
        int oneWorkerTasks = stats[1];
        for (int round = 0; round < 5; round++) {
            assert run(data, 4, stats) == expected;
            assert stats[1] == oneWorkerTasks : "the same split tree, whoever runs each piece";
            assert stats[0] <= stats[1];
        }
        try (ForkJoinPool pool = new ForkJoinPool(4)) {
            assert pool.invoke(new SumTask(data, 0, data.length)) == expected;
        }
        assert java.util.Arrays.stream(data).parallel().sum() == expected;   // common pool
        System.out.println("WorkStealing: all checks passed");
    }
}
