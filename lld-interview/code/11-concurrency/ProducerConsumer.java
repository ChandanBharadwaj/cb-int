import java.util.Set;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/* Page 11 · Concurrency in LLD: a bounded queue between producers and consumers.
   Checkout threads (producers) put orders on a queue; payment workers (consumers) take them.
   The queue holds at most 5 orders. When it is full, put() waits: the producers slow down to
   the speed of the consumers. That is back-pressure. An unbounded queue would instead grow
   until memory runs out.
   - 2 producers x 200 orders, 3 consumers, a poison pill per consumer to stop them;
     every order is handled exactly once and the queue never holds more than 5;
   - offer() with a timeout returns false when the queue stays full, so a caller can answer
     "busy, try again" instead of waiting for ever;
   - the workers run in an ExecutorService that is shut down and awaited;
   - Java 21 virtual threads: 10,000 tasks that each wait 20 ms finish in well under the
     200 s one thread would need, without a pool of 10,000 platform threads. */
public class ProducerConsumer {

    record Order(int id) {}
    static final Order POISON = new Order(-1);                     // "no more work": one per consumer

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. bounded queue, 2 producers, 3 consumers
        BlockingQueue<Order> queue = new ArrayBlockingQueue<>(5);
        Set<Integer> handled = ConcurrentHashMap.newKeySet();
        AtomicInteger duplicates = new AtomicInteger(), maxSeen = new AtomicInteger(), producerWaits = new AtomicInteger();
        ExecutorService pool = Executors.newFixedThreadPool(5);
        CountDownLatch producersDone = new CountDownLatch(2);
        for (int p = 0; p < 2; p++) {
            int base = p * 1000;
            pool.submit(() -> {
                for (int i = 0; i < 200; i++) {
                    if (queue.remainingCapacity() == 0) producerWaits.incrementAndGet();   // about to wait in put()
                    queue.put(new Order(base + i));                // waits while the queue is full
                    maxSeen.accumulateAndGet(queue.size(), Math::max);
                }
                producersDone.countDown();
                return null;
            });
        }
        for (int c = 0; c < 3; c++) {
            pool.submit(() -> {
                while (true) {
                    Order o = queue.take();                        // waits while the queue is empty
                    if (o == POISON) return null;
                    if (!handled.add(o.id())) duplicates.incrementAndGet();
                    Thread.sleep(0, 200_000);                      // a payment call, 0.2 ms
                }
            });
        }
        producersDone.await();
        for (int c = 0; c < 3; c++) queue.put(POISON);
        pool.shutdown();                                           // no new tasks; running ones finish
        assert pool.awaitTermination(10, TimeUnit.SECONDS) : "workers stopped after the poison pills";
        assert handled.size() == 400 && duplicates.get() == 0 : "every order handled exactly once";
        assert maxSeen.get() <= 5 : "the queue never held more than its capacity";

        // 2. offer with a timeout: a full queue and nobody taking -> false, not a hang
        BlockingQueue<Order> full = new ArrayBlockingQueue<>(2);
        assert full.offer(new Order(1)) && full.offer(new Order(2));
        long t0 = System.nanoTime();
        assert !full.offer(new Order(3), 50, TimeUnit.MILLISECONDS) : "still full after 50 ms: refused";
        assert System.nanoTime() - t0 >= TimeUnit.MILLISECONDS.toNanos(50) : "it did wait the 50 ms";

        // 3. virtual threads (Java 21): one cheap thread per task, for tasks that mostly wait
        AtomicInteger finished = new AtomicInteger();
        t0 = System.nanoTime();
        try (ExecutorService vts = Executors.newVirtualThreadPerTaskExecutor()) {   // close() waits for the tasks
            for (int i = 0; i < 10_000; i++) vts.submit(() -> { Thread.sleep(20); return finished.incrementAndGet(); });
        }
        long ms = (System.nanoTime() - t0) / 1_000_000;
        assert finished.get() == 10_000 : "every task ran";
        assert ms < 10_000 : "10,000 waits of 20 ms overlapped (" + ms + " ms)";

        // 4. a Future carries a task's result or its exception back to the caller
        try (ExecutorService one = Executors.newSingleThreadExecutor()) {
            Future<Integer> f = one.submit(() -> 6 * 7);
            assert f.get(1, TimeUnit.SECONDS) == 42;
        }

        System.out.println("bounded queue (5): 400 orders, each handled once, max size " + maxSeen.get()
                + ", producers found it full " + producerWaits.get() + " times (changes from run to run)");
        System.out.println("offer(50 ms) on a full queue: false");
        System.out.println("virtual threads: 10000 tasks x 20 ms sleep in " + ms + " ms");
        System.out.println("ProducerConsumer: OK");
    }
}
