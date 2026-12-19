import java.util.*;
import java.util.concurrent.*;

/**
 * What java.util.concurrent.ThreadPoolExecutor really does with its queue, checked on the real JDK class.
 * execute(): (1) fewer than core threads -> start a thread; (2) else offer to the queue;
 * (3) queue refused -> start a thread up to max; (4) else the rejection policy.
 */
public class PoolBehaviour {
    static int[] submit(BlockingQueue<Runnable> queue, int core, int max, int tasks, RejectedExecutionHandler policy) throws Exception {
        CountDownLatch release = new CountDownLatch(1);
        ThreadPoolExecutor pool = new ThreadPoolExecutor(core, max, 60, TimeUnit.SECONDS, queue, policy);
        int rejected = 0;
        for (int i = 0; i < tasks; i++) {
            try {
                pool.execute(() -> { try { release.await(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } });
            } catch (RejectedExecutionException e) { rejected++; }
        }
        int threads = pool.getPoolSize(), queued = pool.getQueue().size();
        release.countDown();
        pool.shutdown();
        if (!pool.awaitTermination(10, TimeUnit.SECONDS)) throw new AssertionError("pool did not finish");
        return new int[]{threads, queued, rejected};
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        RejectedExecutionHandler abort = new ThreadPoolExecutor.AbortPolicy();

        // Unbounded queue: max is never used. 20 blocked tasks -> 2 threads, 18 queued, none rejected.
        int[] r = submit(new LinkedBlockingQueue<>(), 2, 10, 20, abort);
        assert r[0] == 2 && r[1] == 18 && r[2] == 0 : Arrays.toString(r);

        // Bounded queue of 5: core 2, then 5 queue, then threads up to 10, then rejections.
        r = submit(new ArrayBlockingQueue<>(5), 2, 10, 20, abort);
        assert r[0] == 10 && r[1] == 5 && r[2] == 5 : Arrays.toString(r);

        // SynchronousQueue (no storage): every task needs a thread at once; above max it is rejected.
        r = submit(new SynchronousQueue<>(), 2, 10, 20, abort);
        assert r[0] == 10 && r[1] == 0 && r[2] == 10 : Arrays.toString(r);

        // DiscardPolicy drops silently: no exception, so the caller never knows.
        r = submit(new ArrayBlockingQueue<>(5), 2, 10, 20, new ThreadPoolExecutor.DiscardPolicy());
        assert r[0] == 10 && r[1] == 5 && r[2] == 0 : Arrays.toString(r);

        // CallerRunsPolicy: the submitting thread runs the overflow itself, which slows the producer down.
        ThreadPoolExecutor pool = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(1), new ThreadPoolExecutor.CallerRunsPolicy());
        CountDownLatch hold = new CountDownLatch(1);
        Set<String> ranOn = ConcurrentHashMap.newKeySet();
        pool.execute(() -> { try { hold.await(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } });
        pool.execute(() -> ranOn.add(Thread.currentThread().getName()));    // queued
        pool.execute(() -> ranOn.add("caller:" + Thread.currentThread().getName()));   // queue full -> runs here
        assert ranOn.contains("caller:" + Thread.currentThread().getName()) : "overflow should run on the caller";
        hold.countDown();
        pool.shutdown();
        assert pool.awaitTermination(10, TimeUnit.SECONDS);

        // Little's law: threads needed = arrival rate x time per task. 400 req/s x 50 ms = 20 busy threads.
        double lambda = 400, w = 0.050;
        assert Math.round(lambda * w) == 20;
        System.out.println("PoolBehaviour: OK (unbounded queue keeps 2 threads; bounded grows to max then rejects; CallerRuns runs on the caller)");
    }
}
