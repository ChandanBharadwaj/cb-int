IA.register({
  track: 'java',
  slug: 'concurrency-classics',
  title: 'Classic concurrency programs',
  tagline: 'The same ten programs come up in almost every Java concurrency round: <b>odd/even with two threads</b>, <b>producer-consumer</b>, <b>a bounded blocking queue</b>, <b>T1, T2, T3 printing in turn</b>, <b>latches, barriers and semaphores</b>, <b>deadlock and its fixes</b>, <b>thread-safe counters</b>, <b>a rate limiter</b>, <b>a lazy singleton</b> and <b>dining philosophers</b>. They all test one skill: make a thread wait until a condition on shared state is true, then hand the turn to the right thread.',
  tldr: {
    problem: 'Under time pressure, hand-written coordination goes wrong in the same few ways:<ul><li><code>if</code> instead of <code>while</code> around <code>wait()</code>;</li><li><code>notify()</code> waking the wrong thread;</li><li>a lock not released when an exception is thrown;</li><li>two locks taken in opposite orders;</li><li>a thread that never exits, so the program hangs.</li></ul>',
    model: 'Every classic is <b>shared state + a turn rule + a way to wait</b>. The state is a counter, a buffer or a set of forks. The rule is “my parity”, “buffer not full” or “lower fork first”. The wait is <code>wait/notifyAll</code>, a <code>Condition</code>, a <code>Semaphore</code> or a <code>BlockingQueue</code>. Pick the highest-level tool that fits. From highest to lowest: <code>BlockingQueue</code>, then <code>Semaphore</code>/latch/barrier, then <code>Lock</code>+<code>Condition</code>, then <code>wait/notify</code>.',
    hook: '“Print 1 to 10 with two threads, odd and even.” Write the two-semaphore version first, because it is short and hard to get wrong. Then offer <code>wait/notifyAll</code> and explain the <code>while</code> loop. Then say what you would really use in production, and why.',
    facts: [
      { v: 'Java 5', l: 'added <code>java.util.concurrent</code> (Java Specification Request, JSR 166): <code>BlockingQueue</code>, <code>Semaphore</code>, <code>CountDownLatch</code>, <code>CyclicBarrier</code>, <code>ReentrantLock</code>/<code>Condition</code>, atomics. <code>Phaser</code> came in Java 7, <code>LongAdder</code> in Java 8' },
      { v: 'while', l: 'not <code>if</code>, around every <code>wait()</code>/<code>await()</code>. The Javadoc allows wakeups with no signal (spurious wakeups), and another thread may take the item first' },
      { v: '4', l: 'conditions for deadlock (Coffman): mutual exclusion, hold and wait, no preemption, circular wait. Break any one to prevent deadlock. Lock ordering breaks “circular wait”' }
    ]
  },
  intro: {
    what: 'Threads that share data must take turns. Each classic program is a small, concrete version of that. Two threads print odd and even numbers alternately. A producer fills a buffer that a consumer empties. Five philosophers share five forks. Interviewers use them because they show quickly whether you can make threads <b>wait for a condition</b>. The threads must not lose updates, deadlock, or loop forever burning CPU (spin).',
    analogy: { icon: '🏃', title: 'A relay race', text: 'Only the runner holding the baton may run. The others wait at their marks, not running in circles. When a runner finishes their leg, they hand the baton to exactly the next runner. Semaphores are batons. <code>wait/notifyAll</code> is shouting “next!” and letting everyone check whose turn it is.' },
    steps: [
      { t: 'Name the shared state', d: 'It is a counter, a queue or a set of forks. Every read and write of it must happen under the same lock, or go through an atomic or concurrent class.' },
      { t: 'Write the turn rule as a condition', d: 'Examples: “next is odd”, “buffer not full”, “(next − 1) % 3 == myId”. A thread proceeds only when its condition is true.' },
      { t: 'Wait in a loop, signal after changing state', d: 'Check the condition in a <code>while</code> loop, and wait if it is false. Wake the others after you change the state.', code: 'synchronized (lock) {\n    while (!myTurn()) lock.wait();\n    doStep();\n    lock.notifyAll();\n}' },
      { t: 'Prefer a higher-level tool', d: 'A <code>BlockingQueue</code> or <code>Semaphore</code> often removes the loop and the lock entirely.', code: 'BlockingQueue<Job> q = new ArrayBlockingQueue<>(100);\nq.put(job);        // producer waits when full\nJob j = q.take();  // consumer waits when empty' },
      { t: 'Make it terminate', d: 'Every thread needs an exit: a max count, a poison pill, an interrupt or a timeout. In tests, call <code>join</code> with a timeout.' }
    ],
    terms: [
      ['monitor', 'The lock and wait set built into every Java object. <code>synchronized</code> takes the lock. <code>wait/notify</code> use the wait set (the list of threads waiting on that object).'],
      ['Condition', 'A separate wait set on a <code>ReentrantLock</code>. One lock can have several (“not full”, “not empty”).'],
      ['Semaphore', 'A counter of permits. <code>acquire()</code> takes one, and waits if none is left. <code>release()</code> adds one. With 0 or 1 permits it works as a turn baton.'],
      ['back-pressure', 'A full buffer makes the producer wait. So a fast producer can’t fill the heap with items that a slow consumer hasn’t handled yet.'],
      ['poison pill', 'A special item put in a queue to tell a consumer to stop.'],
      ['lock ordering', 'Everyone takes several locks in the same global order, so a waiting cycle (deadlock) can’t form.']
    ]
  },
  visual: {
    title: 'Watch threads take turns: semaphore ping-pong, a bounded buffer, a baton ring and dining philosophers',
    caption: 'Pick a program and press Play or Step. <b>odd/even</b> passes one permit between two semaphores. <b>producer-consumer</b> fills a 3-slot buffer until the producer has to wait. <b>3 threads in order</b> passes a baton round a ring. <b>philosophers</b> shows the naive deadlock, then the lower-fork-first fix.'
  },
  gotchas: [
    { trap: '<code>if</code> instead of <code>while</code> around <code>wait()</code>', code: `synchronized (lock) {
    if (queue.isEmpty()) lock.wait();   // ✗ woken spuriously, or another consumer got there first
    return queue.remove();              // NoSuchElementException
}`, why: 'A woken thread is not told why it woke. The Javadoc allows spurious wakeups. With <code>notifyAll</code>, several consumers wake for one item, and only one can have it. The others call <code>remove()</code> on an empty queue, which throws <code>NoSuchElementException</code>.', fix: 'Always write <code>while (!condition) lock.wait();</code>. The same goes for <code>Condition.await()</code>.' },
    { trap: '<code>notify()</code> with more than two kinds of waiter', code: `// 3 threads printing in turn, all waiting on one monitor
lock.notify();   // ✗ may wake T1 when it is T3's turn; T1 waits again, nobody else wakes`, why: '<code>notify()</code> wakes one arbitrary waiter. If it wakes the wrong one, that thread re-checks its condition and waits again. The signal is lost. All threads end up waiting, and the program hangs.', fix: 'Use <code>notifyAll()</code> with a shared monitor. Or give each thread its own <code>Condition</code> or <code>Semaphore</code>, and signal exactly the next one.' },
    { trap: 'Calling <code>wait()</code>/<code>notify()</code> without holding the monitor', code: `void ready() { lock.notifyAll(); }   // ✗ IllegalMonitorStateException`, why: 'They work on the monitor’s wait set, so the caller must own the monitor. The JVM checks this at runtime and throws <code>IllegalMonitorStateException</code>. The compiler doesn’t check it.', fix: 'Call them inside <code>synchronized (lock)</code> on the <b>same</b> object you wait on. With a <code>Condition</code>, hold the <code>ReentrantLock</code> that created it, or <code>await</code>/<code>signal</code> throw the same exception.' },
    { trap: 'Threads that never exit', code: `while (true) {
    Job j = queue.take();   // ✗ consumer waits forever after the last job
    handle(j);
}`, why: 'Non-daemon threads keep the Java Virtual Machine (JVM) alive. In an interview, the demo never exits. In production, shutdown hangs until the pod is killed.', fix: 'Give every loop an exit:<ul><li>a poison pill per consumer;</li><li><code>poll(timeout)</code>;</li><li>interruption (<code>shutdownNow()</code>);</li><li>or a known item count.</li></ul>' },
    { trap: 'Double-checked locking without <code>volatile</code>', code: `private static Config instance;          // ✗ not volatile
static Config get() {
    if (instance == null) synchronized (Config.class) {
        if (instance == null) instance = new Config();
    }
    return instance;                       // may be a half-built object
}`, why: 'A happens-before edge is the Java Memory Model’s guarantee that one thread’s writes are visible to another. Without one, another thread can see the reference before the constructor’s writes. It then reads default field values (0, null) from a “constructed” object.', fix: 'Make the field <code>volatile</code> (Java 5+ memory model). Or use the holder idiom, or an <code>enum</code>.' },
    { trap: 'Releasing a permit you never acquired', code: `try {
    sem.acquire();          // throws InterruptedException before acquiring
    work();
} finally {
    sem.release();          // ✗ adds a permit that was never taken
}`, why: 'A <code>Semaphore</code> has no owner. <code>release()</code> always adds a permit. So the limit grows by one, with no error, each time this path runs.', fix: 'Acquire <b>before</b> the <code>try</code>: <code>sem.acquire(); try { work(); } finally { sem.release(); }</code>.' }
  ],
  scenarios: [
    { title: 'An in-house job queue that hangs after a burst',
      symptom: 'A worker service uses a hand-written bounded queue. After traffic peaks, it stops processing. Threads are alive and the CPU is idle. The queue is full, and producers are blocked.',
      diagnose: `jcmd <pid> Thread.print | grep -A3 'State: WAITING'
#   java.lang.Thread.State: WAITING (on object monitor)
#     at java.lang.Object.wait(Native Method)
#     at com.acme.JobQueue.take(JobQueue.java:31)   <- consumers waiting while the queue is FULL
#     at com.acme.JobQueue.put(JobQueue.java:22)    <- producers waiting too`,
      cause: 'The queue uses one monitor for both “not full” and “not empty”, and calls <code>notify()</code>. A producer’s <code>notify()</code> woke another producer instead of a consumer. That producer saw “full” and waited again. The wake-up was lost, and everyone ended up waiting.',
      fix: 'Replace the class with <code>ArrayBlockingQueue</code>. If you must keep it, use <code>notifyAll()</code>. Or use a <code>ReentrantLock</code> with separate <code>notFull</code>/<code>notEmpty</code> conditions, and call <code>signal()</code> on the right one.',
      fixCode: `private final ReentrantLock lock = new ReentrantLock();
private final Condition notFull = lock.newCondition(), notEmpty = lock.newCondition();

public void put(Job j) throws InterruptedException {
    lock.lock();
    try {
        while (count == items.length) notFull.await();
        enqueue(j);
        notEmpty.signal();          // wakes a consumer, never another producer
    } finally { lock.unlock(); }
}` },
    { title: 'Nightly batch stuck at “waiting for workers”',
      symptom: 'A batch job splits work across 8 threads and waits on a <code>CountDownLatch(8)</code>. About once a month, it never finishes. The log shows 7 workers done.',
      diagnose: '// A thread dump shows main in CountDownLatch.await and no worker threads left.\n// The logs show that one worker failed earlier with a DataIntegrityViolationException.',
      cause: 'Workers called <code>latch.countDown()</code> at the end of the <code>try</code> block. The failing worker threw before reaching it, so the count stayed at 1 forever. <code>await()</code> had no timeout.',
      fix: '<ul><li>Count down in <code>finally</code>.</li><li>Await with a timeout.</li><li>Record failures.</li></ul>Better still, submit <code>Callable</code>s to an executor and use <code>invokeAll</code>. Failures then come back in the futures.',
      fixCode: `for (Chunk c : chunks) pool.submit(() -> {
    try { process(c); }
    catch (Exception e) { failures.add(e); }
    finally { done.countDown(); }            // always
});
if (!done.await(30, TimeUnit.MINUTES)) throw new IllegalStateException("workers timed out");
if (!failures.isEmpty()) throw new BatchFailedException(failures);` },
    { title: 'A per-tenant rate limiter that lets bursts through',
      symptom: 'A partner API starts returning HTTP 429 (Too Many Requests), though the service “limits to 100 requests per second” per tenant. Bursts at the start of each second reach 300+.',
      diagnose: '// The limiter is a fixed-window counter in a plain HashMap<String, Integer>.\n// A scheduled task resets it every second.\n// Under load, races lose some counts.\n// And two windows back to back allow 2× the limit across a boundary.',
      cause: 'Fixed windows allow double bursts at the edges. The unsynchronized map undercounts.',
      fix: '<ul><li>Use a token bucket per tenant (capacity = allowed burst, refill = rate). Compute it lazily from elapsed time inside a <code>synchronized</code> method.</li><li>Keep the buckets in a <code>ConcurrentHashMap</code> via <code>computeIfAbsent</code>.</li><li>For a limit shared across pods, keep the bucket in Redis, or use a library such as Bucket4j.</li></ul>',
      fixCode: `private final ConcurrentHashMap<String, TokenBucket> buckets = new ConcurrentHashMap<>();

boolean allow(String tenant) {
    return buckets.computeIfAbsent(tenant, t -> new TokenBucket(20, 100)).tryAcquire();
}` }
  ],
  puzzles: [
    { kind: 'predict', q: 'Odd/even with two semaphores, but the initial permits are swapped. What does this print?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) throws Exception {
        Semaphore oddTurn = new Semaphore(0), evenTurn = new Semaphore(1);
        Thread odd = new Thread(() -> {
            for (int i = 1; i <= 3; i += 2) { oddTurn.acquireUninterruptibly(); System.out.println("odd " + i); evenTurn.release(); }
        });
        Thread even = new Thread(() -> {
            for (int i = 2; i <= 4; i += 2) { evenTurn.acquireUninterruptibly(); System.out.println("even " + i); oddTurn.release(); }
        });
        odd.start(); even.start();
        odd.join(); even.join();
    }
}`, options: ['odd 1, even 2, odd 3, even 4', 'even 2, odd 1, even 4, odd 3', 'It deadlocks', 'The order varies between runs'], answer: 1, run: true, expect: 'even 2\nodd 1\neven 4\nodd 3', explain: 'The initial permits decide who goes first. <code>evenTurn</code> starts with 1, so the even thread runs first and then hands the turn to odd. They still alternate strictly, so the output is always the same: <b>even 2, odd 1, even 4, odd 3</b>. The order in which the threads start doesn’t matter. The permits do.' },
    { kind: 'predict', q: 'A <code>CountDownLatch(3)</code> is counted down five times. Output?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) throws Exception {
        CountDownLatch latch = new CountDownLatch(3);
        for (int i = 0; i < 5; i++) latch.countDown();
        System.out.println(latch.getCount());
        System.out.println(latch.await(10, TimeUnit.MILLISECONDS));
    }
}`, options: ['-2 then true', '0 then true', '0 then false', 'IllegalStateException'], answer: 1, run: true, expect: '0\ntrue', explain: 'The count stops at <b>0</b>. Extra <code>countDown()</code> calls do nothing. Once it is zero, <code>await</code> returns <b>true</b> at once, and always will, because a latch cannot be reset. Use <code>CyclicBarrier</code> or <code>Phaser</code> for something reusable.' },
    { kind: 'predict', q: 'Semaphores have no owner. What does this print?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) {
        Semaphore s = new Semaphore(1);
        s.release();
        s.release();
        System.out.println(s.availablePermits());
        System.out.println(s.tryAcquire(3));
        System.out.println(s.availablePermits());
    }
}`, options: ['1, false, 1', '3, true, 0', 'IllegalMonitorStateException', '1, true, 0'], answer: 1, run: true, expect: '3\ntrue\n0', explain: 'Any thread may call <code>release()</code>, even without acquiring first, and each call adds a permit. Starting at 1, two releases make <b>3</b>. <code>tryAcquire(3)</code> takes them all (<b>true</b>), leaving <b>0</b>. So a <code>release()</code> in a <code>finally</code> block that also runs when <code>acquire()</code> failed raises your limit by one each time.' },
    { kind: 'predict', q: 'Three parties meet at a <code>CyclicBarrier</code> twice. What is printed?', code: `import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    public static void main(String[] a) throws Exception {
        AtomicInteger trips = new AtomicInteger();
        CyclicBarrier barrier = new CyclicBarrier(3, trips::incrementAndGet);
        Thread[] ts = new Thread[3];
        for (int i = 0; i < 3; i++) {
            ts[i] = new Thread(() -> {
                try { barrier.await(); barrier.await(); } catch (Exception e) { throw new RuntimeException(e); }
            });
            ts[i].start();
        }
        for (Thread t : ts) t.join();
        System.out.println(trips.get() + " " + barrier.getNumberWaiting() + " " + barrier.isBroken());
    }
}`, options: ['6 0 false', '2 0 false', '1 3 false', '2 0 true'], answer: 1, run: true, expect: '2 0 false', explain: 'The barrier action runs once per <i>trip</i> (when the third party arrives), not once per thread. Two rounds give <b>2</b>. After each trip the barrier resets, so nobody is waiting (<b>0</b>) and it is not broken (<b>false</b>). A latch, by contrast, is one-shot.' },
    { kind: 'predict', q: 'A synchronized method calls another synchronized method on the same object. Output?', code: `public class Main {
    synchronized void outer() {
        System.out.println("outer");
        inner();
    }
    synchronized void inner() {
        System.out.println("inner holds lock: " + Thread.holdsLock(this));
    }
    public static void main(String[] a) {
        new Main().outer();
    }
}`, options: ['outer, then a deadlock', 'outer, inner holds lock: true', 'outer, inner holds lock: false', 'IllegalMonitorStateException'], answer: 1, run: true, expect: 'outer\ninner holds lock: true', explain: 'Java monitors are <b>reentrant</b>: the owner may lock again, and a hold count tracks how many times. So a thread can’t deadlock with itself this way. <code>ReentrantLock</code> works the same. <code>StampedLock</code> and <code>Semaphore</code> do not: a second acquire by the same thread blocks.' },
    { kind: 'concept', q: 'Three threads print 1..9 in turn, all waiting on one monitor with <code>while (!myTurn) lock.wait();</code>. Which change can make the program hang?', options: ['Replacing notifyAll() with notify()', 'Starting the threads in reverse order', 'Using a ReentrantLock with one Condition per thread', 'Increasing the count to 900'], answer: 0, explain: '<code>notify()</code> wakes one arbitrary waiter. If that is not the thread whose turn it is, it checks its condition and waits again. The wake-up is lost, and all three threads wait forever. Start order doesn’t matter, because of the turn check. Per-thread conditions are the precise fix.' },
    { kind: 'concept', q: 'Dining philosophers deadlock when all five pick up their left fork at once. Which change <b>guarantees</b> no deadlock?', options: ['Sleep a random time between taking the left and the right fork', 'Philosopher 4 picks up the right fork first (lower-numbered fork first)', 'Use ReentrantLock(true), a fair lock', 'Make the forks volatile'], answer: 1, explain: 'Taking the lower-numbered fork first gives a global order, so the waiting cycle can’t close. That breaks the “circular wait” condition. Random sleeps only make the deadlock rarer. Fair locks change who gets a lock next, not whether a cycle can form. <code>volatile</code> is about visibility, not locking.' }
  ],
  interview: [
    { q: 'Print odd and even numbers with two threads. Walk me through your options.', a: '<ul><li><b>Two semaphores</b> (permits 1 and 0): each thread acquires its own and releases the other’s. Short and hard to get wrong.</li><li><b>wait/notifyAll</b> on one monitor with a shared counter. Each thread waits <code>while</code> it is not its parity.</li><li><b>ReentrantLock + two Conditions</b>: same, but <code>signal()</code> wakes exactly the other thread.</li><li><b>AtomicInteger spin</b>: no blocking and the lowest latency, but each thread keeps one core at 100%.</li></ul><p>In every version, make sure both threads exit at the end.</p>', fu: 'What happens with <code>if</code> instead of <code>while</code>? (A spurious wakeup lets a thread print out of turn.)', lvl: 'core' },
    { q: 'Implement a producer-consumer. What would you use in production?', a: '<p>An <code>ArrayBlockingQueue</code>, or a <code>LinkedBlockingQueue</code> with a capacity. <code>put</code> waits when the queue is full, which gives back-pressure. <code>take</code> waits when it is empty. Stop consumers with one poison pill each, or interrupt them. By hand, you would use a lock with <code>notFull</code>/<code>notEmpty</code> conditions. That is how <code>ArrayBlockingQueue</code> works inside.</p>', fu: 'Why bounded? (With an unbounded queue, a slow consumer lets items pile up until the JVM throws <code>OutOfMemoryError</code>. A bounded queue slows the producer instead.)', lvl: 'core' },
    { q: 'Write a bounded blocking queue.', a: '<p>Use a circular array, <code>count</code>, <code>head</code>, <code>tail</code>, one <code>ReentrantLock</code> and two conditions. <code>put</code> works like this:</p><ol><li>lock;</li><li><code>while (count == capacity) notFull.await()</code>;</li><li>insert;</li><li><code>notEmpty.signal()</code>;</li><li>unlock in <code>finally</code>.</li></ol><p><code>take</code> mirrors it. Add timed <code>offer</code>/<code>poll</code> using <code>awaitNanos</code>, which returns the time left. With <code>synchronized</code> you must use <code>notifyAll()</code>, because producers and consumers share one wait set.</p>', lvl: 'core' },
    { q: 'CountDownLatch vs CyclicBarrier vs Semaphore vs Phaser?', a: '<ul><li><b>CountDownLatch</b>: wait until N events have happened. One-shot. Any thread can count down.</li><li><b>CyclicBarrier</b>: N threads wait for each other, then all continue. Reusable, with an optional action per trip. A timeout or interrupt breaks it for everyone.</li><li><b>Semaphore</b>: at most N at a time inside a section. No meeting point, no owner.</li><li><b>Phaser</b> (Java 7): a reusable barrier where parties can register and deregister between phases.</li></ul>', lvl: 'core' },
    { q: 'How do you print 1..N in order with three threads?', a: '<p>Thread <i>k</i> may print when <code>(next − 1) % 3 == k</code>. Options:</p><ul><li>one monitor with <code>notifyAll</code>: simple, but it wakes every thread at each step;</li><li>a ring of three semaphores, where each thread releases the next one’s: wakes exactly one thread;</li><li>one lock with a <code>Condition</code> per thread.</li></ul><p>Join all threads, and make sure each one sees the end condition and exits.</p>', lvl: 'core' },
    { q: 'Show me a deadlock and two ways to fix it.', a: '<p>Two threads take locks A and B in opposite orders. Each holds one and waits forever for the other. Fixes:</p><ol><li><b>Global lock order</b>, for example always the lower account id first, so no cycle can form.</li><li><b><code>tryLock(timeout)</code></b> on the second lock. On failure, release everything, back off for a <i>random</i> time and retry.</li></ol><p>To detect one, take a thread dump: it prints “Found one Java-level deadlock”. Or call <code>ThreadMXBean.findDeadlockedThreads()</code>.</p>', fu: 'Why random back-off? (With a fixed back-off, both threads can retry in lock-step forever: a livelock.)', lvl: 'core' },
    { q: 'Compare ways to build a thread-safe counter.', a: '<ul><li><code>int++</code>: read-add-write, so it loses updates.</li><li><code>synchronized</code>: correct, but it slows down when many threads compete for the same lock.</li><li><code>AtomicInteger</code>: a lock-free compare-and-set (CAS) loop. Good when you need the exact value often.</li><li><code>LongAdder</code>: spreads writes over separate cells (striping). Fastest for hot, write-mostly counters, but <code>sum()</code> is not an atomic snapshot.</li></ul><p><code>volatile</code> alone doesn’t help: it gives visibility, not atomicity.</p>', lvl: 'core' },
    { q: 'Design a rate limiter for one JVM.', a: '<p>A <b>token bucket</b>: capacity <i>C</i> (allowed burst), refill rate <i>R</i>. On each call, add <code>elapsed × R</code> tokens (capped at <i>C</i>), then take one if available. Do this in a <code>synchronized</code> method, or with CAS on immutable state. No background thread is needed. Keep one bucket per key in a <code>ConcurrentHashMap</code> via <code>computeIfAbsent</code>. Inject the clock so it is testable. Across pods, keep the state in Redis, updated by a Lua script or a library.</p>', fu: 'Token bucket vs fixed window? (A fixed window lets up to 2× through around window boundaries.)', lvl: 'deep' },
    { q: 'Why does double-checked locking need <code>volatile</code>?', a: '<p><code>instance = new Config()</code> is not one step. Without a happens-before edge, another thread may see the reference before it sees the constructor’s writes. The just-in-time (JIT) compiler or the CPU can reorder them. The volatile write publishes the fully built object, and the volatile read on the fast path sees it. Since Java 5, the memory model (JSR 133) guarantees this. Simpler alternatives are the holder idiom (lazy, because the JVM makes class initialization safe) or an <code>enum</code>.</p>', lvl: 'deep' },
    { q: 'Solve dining philosophers. Which conditions does each fix break?', a: '<ul><li><b>Lower-numbered fork first</b>: breaks circular wait.</li><li><b><code>tryLock</code> with timeout, put the left fork back</b>: breaks hold-and-wait (some books file it under “no preemption”). Add a random back-off against livelock.</li><li><b>A waiter allowing N−1 at the table</b> (<code>Semaphore(N-1)</code>): one seat is always empty, so at least one philosopher can get both forks. That breaks circular wait too.</li></ul>', lvl: 'deep' },
    { q: 'How do you test code like this?', a: '<ul><li>Run many iterations with more threads than cores. Assert invariants: totals, no duplicates, max concurrency ≤ the limit.</li><li>Start threads together with a latch to make races more likely.</li><li>Always call <code>join</code>/<code>get</code> with timeouts. Then a deadlock fails the test instead of hanging the continuous integration (CI) build.</li><li>Inject clocks for time-based logic.</li><li>For memory-model questions, use jcstress (the OpenJDK harness for concurrency stress tests).</li></ul>', lvl: 'deep' }
  ],
  code: [
    { title: 'Odd/even 1 · wait/notify on a shared monitor', lang: 'java', code: `public class Main {
    static final int MAX = 10;
    static int next = 1;                       // guarded by LOCK
    static final Object LOCK = new Object();

    static void print(boolean odd) {
        while (true) {
            synchronized (LOCK) {
                while (next <= MAX && (next % 2 == 1) != odd) {
                    try { LOCK.wait(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); return; }
                }
                if (next > MAX) { LOCK.notifyAll(); return; }   // wake the other one so it can exit too
                System.out.println(Thread.currentThread().getName() + ": " + next);
                next++;
                LOCK.notifyAll();
            }
        }
    }

    public static void main(String[] args) throws InterruptedException {
        Thread odd  = new Thread(() -> print(true),  "odd");
        Thread even = new Thread(() -> print(false), "even");
        even.start(); odd.start();             // start order does not matter
        odd.join(); even.join();
        System.out.println("done");
    }
}
// prints:
// odd: 1
// even: 2
// odd: 3
// even: 4
// odd: 5
// even: 6
// odd: 7
// even: 8
// odd: 9
// even: 10
// done`,
      note: 'This is the answer most interviewers expect first. One lock and one shared counter. Each thread waits in a <code>while</code> loop until it is its turn. Use <code>notifyAll</code> (or <code>notify</code> here, since there are exactly two threads). Works on any Java version.' },
    { title: 'Odd/even 2 · two Semaphores (ping-pong)', lang: 'java', code: `import java.util.concurrent.*;

public class Main {
    static final int MAX = 10;
    static final Semaphore oddTurn  = new Semaphore(1);   // odd goes first
    static final Semaphore evenTurn = new Semaphore(0);

    public static void main(String[] args) throws InterruptedException {
        Thread odd = new Thread(() -> {
            for (int i = 1; i <= MAX; i += 2) {
                oddTurn.acquireUninterruptibly();
                System.out.println("odd: " + i);
                evenTurn.release();                        // hand the turn over
            }
        });
        Thread even = new Thread(() -> {
            for (int i = 2; i <= MAX; i += 2) {
                evenTurn.acquireUninterruptibly();
                System.out.println("even: " + i);
                oddTurn.release();
            }
        });
        odd.start(); even.start();
        odd.join(); even.join();
        System.out.println("done");
    }
}
// prints:
// odd: 1
// even: 2
// odd: 3
// even: 4
// odd: 5
// even: 6
// odd: 7
// even: 8
// odd: 9
// even: 10
// done`,
      note: 'The cleanest version to write on a whiteboard. Each thread owns a semaphore. It acquires its own and releases the other’s. There is no shared “turn” variable and no spurious-wakeup loop. The initial permits (1 and 0) decide who goes first.' },
    { title: 'Odd/even 3 · ReentrantLock with two Conditions', lang: 'java', code: `import java.util.concurrent.locks.*;

public class Main {
    static final int MAX = 10;
    static final ReentrantLock lock = new ReentrantLock();
    static final Condition oddCond = lock.newCondition(), evenCond = lock.newCondition();
    static int next = 1;

    static void run(boolean odd) {
        Condition mine = odd ? oddCond : evenCond, other = odd ? evenCond : oddCond;
        lock.lock();
        try {
            while (next <= MAX) {
                if ((next % 2 == 1) == odd) {
                    System.out.println((odd ? "odd" : "even") + ": " + next++);
                    other.signal();                       // wake only the other thread
                } else {
                    mine.awaitUninterruptibly();          // releases the lock while waiting
                }
            }
            other.signal();                               // let the other one see next > MAX
        } finally { lock.unlock(); }
    }

    public static void main(String[] args) throws InterruptedException {
        Thread o = new Thread(() -> run(true)), e = new Thread(() -> run(false));
        o.start(); e.start();
        o.join(); e.join();
        System.out.println("done");
    }
}
// prints:
// odd: 1
// even: 2
// odd: 3
// even: 4
// odd: 5
// even: 6
// odd: 7
// even: 8
// odd: 9
// even: 10
// done`,
      note: 'Same idea as wait/notify, but each thread waits on its own <code>Condition</code>, so a <code>signal()</code> wakes exactly the right thread. Mention it when the interviewer asks “how would you avoid notifyAll waking everyone?” It also generalizes to N threads (one condition each).' },
    { title: 'Odd/even 4 · AtomicInteger busy-spin (lock-free)', lang: 'java', code: `import java.util.concurrent.atomic.*;

public class Main {
    static final int MAX = 10;
    static final AtomicInteger counter = new AtomicInteger(1);   // volatile semantics

    static void run(int parity, String name) {
        while (true) {
            int n = counter.get();
            if (n > MAX) return;
            if (n % 2 == parity) {
                System.out.println(name + ": " + n);
                counter.set(n + 1);                           // only the owner of this parity writes
            } else {
                Thread.onSpinWait();                          // spin hint (Java 9+)
            }
        }
    }

    public static void main(String[] args) throws InterruptedException {
        Thread odd = new Thread(() -> run(1, "odd")), even = new Thread(() -> run(0, "even"));
        odd.start(); even.start();
        odd.join(); even.join();
        System.out.println("done");
    }
}
// prints:
// odd: 1
// even: 2
// odd: 3
// even: 4
// odd: 5
// even: 6
// odd: 7
// even: 8
// odd: 9
// even: 10
// done`,
      note: 'No locks and no blocking: each thread loops (spins) until the counter has its parity. This is the lowest-latency hand-off, but each waiting thread keeps a full CPU core at 100%. It fits a puzzle, or ultra-low-latency threads pinned to their own cores. It is the wrong answer for normal services. <code>Thread.onSpinWait()</code> (Java 9+) tells the CPU it is in a spin loop.' },
    { title: 'Producer-consumer 1 · wait/notifyAll on a bounded buffer', lang: 'java', code: `import java.util.*;

public class Main {
    static final int CAPACITY = 3, ITEMS = 10;
    static final Deque<Integer> buffer = new ArrayDeque<>();
    static int maxSize = 0;

    static void produce(int v) throws InterruptedException {
        synchronized (buffer) {
            while (buffer.size() == CAPACITY) buffer.wait();       // full: wait for space
            buffer.addLast(v);
            maxSize = Math.max(maxSize, buffer.size());
            buffer.notifyAll();                                    // wake a waiting consumer
        }
    }
    static int consume() throws InterruptedException {
        synchronized (buffer) {
            while (buffer.isEmpty()) buffer.wait();                // empty: wait for data
            int v = buffer.removeFirst();
            buffer.notifyAll();                                    // wake a waiting producer
            return v;
        }
    }

    public static void main(String[] args) throws InterruptedException {
        Thread producer = new Thread(() -> {
            try { for (int i = 1; i <= ITEMS; i++) produce(i); } catch (InterruptedException e) { }
        });
        Thread consumer = new Thread(() -> {
            try {
                int sum = 0;
                for (int i = 0; i < ITEMS; i++) { int v = consume(); sum += v; System.out.println("consumed " + v); }
                System.out.println("sum = " + sum);
            } catch (InterruptedException e) { }
        });
        producer.start(); consumer.start();
        producer.join(); consumer.join();
        System.out.println("buffer never exceeded capacity: " + (maxSize <= CAPACITY));
    }
}
// prints:
// consumed 1
// consumed 2
// consumed 3
// consumed 4
// consumed 5
// consumed 6
// consumed 7
// consumed 8
// consumed 9
// consumed 10
// sum = 55
// buffer never exceeded capacity: true`,
      note: 'The textbook version: a bounded <code>Deque</code> guarded by <code>synchronized</code>. The producer waits while the buffer is full. The consumer waits while it is empty. Both wait in <code>while</code> loops. Use it to show you understand monitors. In real code, prefer a <code>BlockingQueue</code>.' },
    { title: 'Producer-consumer 2 · BlockingQueue with a poison pill', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    static final int POISON = -1, CONSUMERS = 3;

    public static void main(String[] args) throws InterruptedException {
        BlockingQueue<Integer> queue = new ArrayBlockingQueue<>(5);
        AtomicInteger sum = new AtomicInteger();
        Map<String, Integer> perConsumer = new ConcurrentHashMap<>();

        List<Thread> consumers = new ArrayList<>();
        for (int c = 1; c <= CONSUMERS; c++) {
            Thread t = new Thread(() -> {
                try {
                    while (true) {
                        int v = queue.take();                        // blocks while empty
                        if (v == POISON) return;                     // one pill per consumer
                        sum.addAndGet(v);
                        perConsumer.merge(Thread.currentThread().getName(), 1, Integer::sum);
                    }
                } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            }, "consumer-" + c);
            consumers.add(t); t.start();
        }

        Thread producer = new Thread(() -> {
            try {
                for (int i = 1; i <= 100; i++) queue.put(i);         // blocks while full
                for (int c = 0; c < CONSUMERS; c++) queue.put(POISON);
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        });
        producer.start();
        producer.join();
        for (Thread t : consumers) t.join();

        System.out.println("sum of 1..100 = " + sum.get());
        System.out.println("items handled = " + perConsumer.values().stream().mapToInt(Integer::intValue).sum());
        System.out.println("all consumers stopped: " + consumers.stream().noneMatch(Thread::isAlive));
    }
}
// prints:
// sum of 1..100 = 5050
// items handled = 100
// all consumers stopped: true
// (perConsumer's split, e.g. {consumer-1=37, ...}, differs on every run, so it is not printed)`,
      note: 'This is what you would actually ship. <code>ArrayBlockingQueue</code> does the waiting for you, and its capacity gives back-pressure. Stop consumers with a <b>poison pill</b>, one per consumer. Several consumers run in parallel, so which consumer gets which item varies. The totals do not.' },
    { title: 'Producer-consumer 3 · Lock with notFull / notEmpty Conditions', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.concurrent.locks.*;

public class Main {
    static final class Buffer {
        private final int[] items;
        private int head, tail, count;
        private final ReentrantLock lock = new ReentrantLock();
        private final Condition notFull = lock.newCondition(), notEmpty = lock.newCondition();
        Buffer(int capacity) { items = new int[capacity]; }

        void put(int v) throws InterruptedException {
            lock.lock();
            try {
                while (count == items.length) notFull.await();
                items[tail] = v; tail = (tail + 1) % items.length; count++;
                notEmpty.signal();                           // only consumers care
            } finally { lock.unlock(); }
        }
        int take() throws InterruptedException {
            lock.lock();
            try {
                while (count == 0) notEmpty.await();
                int v = items[head]; head = (head + 1) % items.length; count--;
                notFull.signal();                            // only producers care
                return v;
            } finally { lock.unlock(); }
        }
    }

    public static void main(String[] args) throws Exception {
        Buffer buf = new Buffer(4);
        int producers = 2, consumers = 2, perProducer = 500;
        AtomicLong sum = new AtomicLong();
        ExecutorService pool = Executors.newFixedThreadPool(producers + consumers);
        for (int p = 0; p < producers; p++) pool.submit(() -> { for (int i = 1; i <= perProducer; i++) buf.put(i); return null; });
        List<Future<Integer>> taken = new ArrayList<>();
        for (int c = 0; c < consumers; c++) taken.add(pool.submit(() -> {
            int n = 0;
            for (int i = 0; i < perProducer; i++) { sum.addAndGet(buf.take()); n++; }  // each consumer takes 500
            return n;
        }));
        int total = 0;
        for (Future<Integer> f : taken) total += f.get();
        pool.shutdown();
        System.out.println("items taken = " + total);
        System.out.println("sum = " + sum.get() + " (expected " + (long) producers * perProducer * (perProducer + 1) / 2 + ")");
    }
}
// prints:
// items taken = 1000
// sum = 250500 (expected 250500)`,
      note: 'This is how <code>ArrayBlockingQueue</code> is built inside: one lock, two conditions, a circular array. Signaling the right condition avoids waking producers when only consumers can make progress. There are several producers and consumers here, so the print order varies. The checks at the end do not.' },
    { title: 'Bounded blocking queue 1 · synchronized, generic', lang: 'java', code: `import java.util.*;

public class Main {
    static final class BoundedQueue<T> {
        private final Deque<T> items = new ArrayDeque<>();
        private final int capacity;
        BoundedQueue(int capacity) { this.capacity = capacity; }

        public synchronized void put(T item) throws InterruptedException {
            while (items.size() == capacity) wait();
            items.addLast(item);
            notifyAll();
        }
        public synchronized T take() throws InterruptedException {
            while (items.isEmpty()) wait();
            T item = items.removeFirst();
            notifyAll();
            return item;
        }
        public synchronized int size() { return items.size(); }
    }

    public static void main(String[] args) throws InterruptedException {
        BoundedQueue<String> q = new BoundedQueue<>(2);
        q.put("a"); q.put("b");
        System.out.println("size = " + q.size() + " (full)");

        // a third put blocks until someone takes
        Thread producer = new Thread(() -> {
            try { q.put("c"); System.out.println("put(c) returned after a take"); } catch (InterruptedException e) { }
        });
        producer.start();
        Thread.sleep(100);
        System.out.println("producer blocked: " + (producer.getState() == Thread.State.WAITING));
        System.out.println("take = " + q.take());
        producer.join();
        System.out.println("take = " + q.take() + ", take = " + q.take() + ", size = " + q.size());
    }
}
// prints:
// size = 2 (full)
// producer blocked: true
// put(c) returned after a take
// take = a
// take = b, take = c, size = 0`,
      note: 'The usual “implement a BlockingQueue” answer: a generic class with <code>put</code>/<code>take</code>, built on the object’s built-in (intrinsic) monitor. Point out the <code>while</code> loops and <code>notifyAll</code> (producers and consumers share one wait set). Also point out that <code>InterruptedException</code> is passed on to the caller.' },
    { title: 'Bounded blocking queue 2 · Lock + Conditions with timed offer/poll', lang: 'java', code: `import java.util.concurrent.*;
import java.util.concurrent.locks.*;

public class Main {
    static final class BoundedQueue<T> {
        private final Object[] items;
        private int head, tail, count;
        private final ReentrantLock lock = new ReentrantLock();
        private final Condition notFull = lock.newCondition(), notEmpty = lock.newCondition();
        BoundedQueue(int capacity) { items = new Object[capacity]; }

        public boolean offer(T x, long timeout, TimeUnit unit) throws InterruptedException {
            long nanos = unit.toNanos(timeout);
            lock.lockInterruptibly();
            try {
                while (count == items.length) {
                    if (nanos <= 0) return false;              // timed out
                    nanos = notFull.awaitNanos(nanos);         // returns the time left
                }
                items[tail] = x; tail = (tail + 1) % items.length; count++;
                notEmpty.signal();
                return true;
            } finally { lock.unlock(); }
        }

        @SuppressWarnings("unchecked")
        public T poll(long timeout, TimeUnit unit) throws InterruptedException {
            long nanos = unit.toNanos(timeout);
            lock.lockInterruptibly();
            try {
                while (count == 0) {
                    if (nanos <= 0) return null;
                    nanos = notEmpty.awaitNanos(nanos);
                }
                T x = (T) items[head]; items[head] = null; head = (head + 1) % items.length; count--;
                notFull.signal();
                return x;
            } finally { lock.unlock(); }
        }
    }

    public static void main(String[] args) throws Exception {
        BoundedQueue<Integer> q = new BoundedQueue<>(2);
        System.out.println("offer 1 = " + q.offer(1, 0, TimeUnit.MILLISECONDS));
        System.out.println("offer 2 = " + q.offer(2, 0, TimeUnit.MILLISECONDS));
        long t0 = System.nanoTime();
        System.out.println("offer 3 (full, 100 ms) = " + q.offer(3, 100, TimeUnit.MILLISECONDS)
            + ", waited >= 100 ms: " + ((System.nanoTime() - t0) / 1_000_000 >= 100));

        // a consumer frees space while a producer is waiting
        Thread consumer = new Thread(() -> {
            try { Thread.sleep(50); System.out.println("consumer polled " + q.poll(1, TimeUnit.SECONDS)); } catch (InterruptedException e) { }
        });
        consumer.start();
        System.out.println("offer 3 (wait up to 1 s) = " + q.offer(3, 1, TimeUnit.SECONDS));
        consumer.join();
        System.out.println("poll = " + q.poll(0, TimeUnit.MILLISECONDS) + ", poll = " + q.poll(0, TimeUnit.MILLISECONDS)
            + ", poll on empty = " + q.poll(50, TimeUnit.MILLISECONDS));
    }
}
// prints:
// offer 1 = true
// offer 2 = true
// offer 3 (full, 100 ms) = false, waited >= 100 ms: true
// consumer polled 1
// offer 3 (wait up to 1 s) = true
// poll = 2, poll = 3, poll on empty = null`,
      note: 'The senior answer: separate <code>notFull</code>/<code>notEmpty</code> conditions and <b>timed</b> variants. Services want <code>offer(x, timeout)</code> and <code>poll(timeout)</code>. A request thread should give up and return HTTP 503 (Service Unavailable) rather than block forever. <code>awaitNanos</code> returns the time left, so a spurious wakeup doesn’t restart the full timeout.' },
    { title: 'Print 1..N in order with 3 threads · 1. wait/notifyAll and a turn counter', lang: 'java', code: `import java.util.*;

public class Main {
    static final int THREADS = 3, MAX = 9;
    static int next = 1;
    static final Object LOCK = new Object();

    public static void main(String[] args) throws InterruptedException {
        List<Thread> ts = new ArrayList<>();
        for (int k = 0; k < THREADS; k++) {
            int id = k;
            Thread t = new Thread(() -> {
                synchronized (LOCK) {
                    while (true) {
                        while (next <= MAX && (next - 1) % THREADS != id) {
                            try { LOCK.wait(); } catch (InterruptedException e) { return; }
                        }
                        if (next > MAX) { LOCK.notifyAll(); return; }
                        System.out.println(Thread.currentThread().getName() + " -> " + next++);
                        LOCK.notifyAll();                    // notify() could wake the wrong thread
                    }
                }
            }, "T" + (k + 1));
            ts.add(t);
        }
        for (int i = ts.size() - 1; i >= 0; i--) ts.get(i).start();   // even started backwards
        for (Thread t : ts) t.join();
    }
}
// prints:
// T1 -> 1
// T2 -> 2
// T3 -> 3
// T1 -> 4
// T2 -> 5
// T3 -> 6
// T1 -> 7
// T2 -> 8
// T3 -> 9`,
      note: 'This generalizes odd/even: thread <i>k</i> prints when <code>next % N == k</code>. <code>notifyAll</code> is required here. With <code>notify</code>, the wrong thread may wake, wait again, and leave every thread waiting. Simple, but every step wakes all N threads.' },
    { title: 'Print 1..N in order with 3 threads · 2. a ring of Semaphores', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    public static void main(String[] args) throws InterruptedException {
        int n = 3, max = 9;
        Semaphore[] turn = new Semaphore[n];
        for (int i = 0; i < n; i++) turn[i] = new Semaphore(i == 0 ? 1 : 0);   // T1 starts

        List<Thread> ts = new ArrayList<>();
        for (int k = 0; k < n; k++) {
            int id = k;
            Thread t = new Thread(() -> {
                for (int v = id + 1; v <= max; v += n) {          // T1: 1,4,7  T2: 2,5,8  T3: 3,6,9
                    turn[id].acquireUninterruptibly();
                    System.out.println("T" + (id + 1) + " -> " + v);
                    turn[(id + 1) % n].release();                 // pass the baton
                }
            });
            ts.add(t); t.start();
        }
        for (Thread t : ts) t.join();
    }
}
// prints:
// T1 -> 1
// T2 -> 2
// T3 -> 3
// T1 -> 4
// T2 -> 5
// T3 -> 6
// T1 -> 7
// T2 -> 8
// T3 -> 9`,
      note: 'Each thread acquires its own semaphore and releases the next one’s: a baton passed around a ring. Only the right thread ever wakes. The neatest whiteboard answer for “T1, T2, T3 print in turn”.' },
    { title: 'Print 1..N in order with 3 threads · 3. one Lock, one Condition per thread', lang: 'java', code: `import java.util.*;
import java.util.concurrent.locks.*;

public class Main {
    static final int N = 3, MAX = 9;
    static final ReentrantLock lock = new ReentrantLock();
    static final Condition[] cond = new Condition[N];
    static int next = 1;

    public static void main(String[] args) throws InterruptedException {
        for (int i = 0; i < N; i++) cond[i] = lock.newCondition();
        List<Thread> ts = new ArrayList<>();
        for (int k = 0; k < N; k++) {
            int id = k;
            Thread t = new Thread(() -> {
                lock.lock();
                try {
                    while (next <= MAX) {
                        if ((next - 1) % N == id) {
                            System.out.println("T" + (id + 1) + " -> " + next++);
                            cond[(id + 1) % N].signal();          // wake only the successor
                        } else {
                            cond[id].awaitUninterruptibly();
                        }
                    }
                    for (Condition c : cond) c.signal();          // let everyone see the end
                } finally { lock.unlock(); }
            });
            ts.add(t); t.start();
        }
        for (Thread t : ts) t.join();
    }
}
// prints:
// T1 -> 1
// T2 -> 2
// T3 -> 3
// T1 -> 4
// T2 -> 5
// T3 -> 6
// T1 -> 7
// T2 -> 8
// T3 -> 9`,
      note: 'The same targeted wake-up as the semaphore ring, written with a lock. Each thread waits on its own <code>Condition</code> and signals only the next thread. Choose it when the threads also share other state that the lock protects.' },
    { title: 'Synchronizers 1 · CountDownLatch: wait for N events (one-shot)', lang: 'java', code: `import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    public static void main(String[] args) throws InterruptedException {
        int workers = 4;
        CountDownLatch startGate = new CountDownLatch(1);       // main opens it once
        CountDownLatch finishLine = new CountDownLatch(workers); // each worker counts down once
        AtomicInteger startedEarly = new AtomicInteger();
        AtomicInteger done = new AtomicInteger();
        AtomicBoolean gateOpen = new AtomicBoolean();

        for (int i = 0; i < workers; i++) {
            new Thread(() -> {
                try {
                    startGate.await();                            // all wait for the signal
                    if (!gateOpen.get()) startedEarly.incrementAndGet();
                    Thread.sleep(50);                             // the work
                    done.incrementAndGet();
                } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                finally { finishLine.countDown(); }               // in finally: never leave main hanging
            }).start();
        }

        Thread.sleep(100);                                        // workers are parked at the gate
        System.out.println("before opening, done = " + done.get());
        gateOpen.set(true);
        startGate.countDown();                                    // release everyone at once
        boolean all = finishLine.await(2, TimeUnit.SECONDS);      // always use a timeout in real code
        System.out.println("all finished in time = " + all + ", done = " + done.get() + ", started early = " + startedEarly.get());
        System.out.println("count now = " + finishLine.getCount() + "; a latch cannot be reset");
    }
}
// prints:
// before opening, done = 0
// all finished in time = true, done = 4, started early = 0
// count now = 0; a latch cannot be reset`,
      note: 'Fits “start when everything is ready” and “wait until N workers finish”. The count only goes down and never resets. Two classic uses: a start gate (count 1, many waiters) and a finish line (count N, one waiter).' },
    { title: 'Synchronizers 2 · CyclicBarrier: N threads meet, repeatedly', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    public static void main(String[] args) throws Exception {
        int parties = 3, phases = 3;
        int[] partial = new int[parties];
        List<Integer> totals = Collections.synchronizedList(new ArrayList<>());
        AtomicInteger phase = new AtomicInteger();

        // the action runs once per trip, by the last thread to arrive, before anyone is released
        CyclicBarrier barrier = new CyclicBarrier(parties, () -> {
            int sum = Arrays.stream(partial).sum();
            totals.add(sum);
            System.out.println("phase " + phase.incrementAndGet() + " complete, sum = " + sum);
        });

        List<Thread> ts = new ArrayList<>();
        for (int w = 0; w < parties; w++) {
            int id = w;
            Thread t = new Thread(() -> {
                try {
                    for (int p = 1; p <= phases; p++) {
                        partial[id] = (id + 1) * p;               // this thread's part of phase p
                        barrier.await();                          // wait for the others
                    }
                } catch (InterruptedException | BrokenBarrierException e) { Thread.currentThread().interrupt(); }
            });
            ts.add(t); t.start();
        }
        for (Thread t : ts) t.join();
        System.out.println("totals = " + totals + ", barrier reusable, broken = " + barrier.isBroken());

        // a timeout breaks the barrier for everyone
        CyclicBarrier lonely = new CyclicBarrier(2);
        try {
            lonely.await(100, TimeUnit.MILLISECONDS);             // the second party never comes
        } catch (TimeoutException e) {
            System.out.println("await timed out -> broken = " + lonely.isBroken());
        }
    }
}
// prints:
// phase 1 complete, sum = 6
// phase 2 complete, sum = 12
// phase 3 complete, sum = 18
// totals = [6, 12, 18], barrier reusable, broken = false
// await timed out -> broken = true`,
      note: 'Fits iterative parallel work where every thread must finish phase <i>k</i> before anyone starts phase <i>k+1</i> (simulations, parallel matrix steps). Unlike a latch, it resets itself after each trip, and the optional barrier action runs once per phase.' },
    { title: 'Synchronizers 3 · Semaphore: at most N at a time', lang: 'java', code: `import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    public static void main(String[] args) throws Exception {
        Semaphore slots = new Semaphore(3);                       // 3 "connections"
        AtomicInteger inside = new AtomicInteger(), maxInside = new AtomicInteger();

        ExecutorService pool = Executors.newFixedThreadPool(10);
        for (int i = 0; i < 20; i++) {
            pool.submit(() -> {
                slots.acquire();
                try {
                    maxInside.accumulateAndGet(inside.incrementAndGet(), Math::max);
                    Thread.sleep(30);
                } finally {
                    inside.decrementAndGet();
                    slots.release();
                }
                return null;
            });
        }
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println("20 tasks, 10 threads, 3 permits -> max inside = " + maxInside.get());

        // tryAcquire: fail fast when no slot is free
        Semaphore one = new Semaphore(1);
        System.out.println("first tryAcquire = " + one.tryAcquire() + ", second = " + one.tryAcquire()
            + ", available = " + one.availablePermits());
        one.release();
        System.out.println("after release, available = " + one.availablePermits());
    }
}
// prints:
// 20 tasks, 10 threads, 3 permits -> max inside = 3
// first tryAcquire = true, second = false, available = 0
// after release, available = 1`,
      note: 'Fits limiting access to a resource with a fixed number of slots: connections, a partner’s limit on parallel calls, GPU jobs. It is not about order or meeting points, only about <i>how many at once</i>. Acquire before <code>try</code>, and release in <code>finally</code>.' },
    { title: 'Synchronizers 4 · Phaser: a barrier whose parties can change', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    public static void main(String[] args) throws InterruptedException {
        List<String> log = Collections.synchronizedList(new ArrayList<>());
        Phaser phaser = new Phaser(1) {                           // 1 = main is a party
            @Override protected boolean onAdvance(int phase, int parties) {
                log.add("phase " + phase + " done with " + parties + " parties");
                return parties == 0;                              // terminate when nobody is left
            }
        };

        // worker k takes part in phases 0..k (so they leave at different times)
        List<Thread> ts = new ArrayList<>();
        for (int k = 0; k < 3; k++) {
            int lastPhase = k;
            phaser.register();                                    // join before starting
            Thread t = new Thread(() -> {
                for (int p = 0; p < lastPhase; p++) phaser.arriveAndAwaitAdvance();
                phaser.arriveAndDeregister();                     // last phase: arrive and leave
            });
            ts.add(t); t.start();
        }

        for (int p = 0; p < 3; p++) phaser.arriveAndAwaitAdvance();   // main drives 3 phases
        phaser.arriveAndDeregister();
        for (Thread t : ts) t.join();
        log.forEach(System.out::println);
        System.out.println("terminated = " + phaser.isTerminated());
    }
}
// prints:
// phase 0 done with 3 parties
// phase 1 done with 2 parties
// phase 2 done with 1 parties
// phase 3 done with 0 parties
// terminated = true`,
      note: 'Fits phased work where the number of participants changes. Workers call <code>register()</code> and <code>arriveAndDeregister()</code> as they come and go. It can replace both a latch and a barrier. Override <code>onAdvance</code> to run code per phase and to decide when to stop.' },
    { title: 'Deadlock 1 · the demo (detected, and the program still exits)', lang: 'java', code: `import java.lang.management.*;
import java.util.*;
import java.util.concurrent.*;

public class Main {
    static final Object A = new Object(), B = new Object();

    public static void main(String[] args) throws Exception {
        CountDownLatch bothHoldOne = new CountDownLatch(2);
        Thread t1 = new Thread(() -> {
            synchronized (A) {
                bothHoldOne.countDown(); await(bothHoldOne);
                synchronized (B) { System.out.println("t1 got both"); }   // never happens
            }
        }, "t1");
        Thread t2 = new Thread(() -> {
            synchronized (B) {
                bothHoldOne.countDown(); await(bothHoldOne);
                synchronized (A) { System.out.println("t2 got both"); }
            }
        }, "t2");
        t1.setDaemon(true); t2.setDaemon(true);                 // so the JVM can still exit
        t1.start(); t2.start();

        t1.join(500);                                           // never wait forever
        System.out.println("t1 state after 500 ms: " + t1.getState());

        ThreadMXBean mx = ManagementFactory.getThreadMXBean();
        long[] ids = mx.findDeadlockedThreads();
        List<String> report = new ArrayList<>();
        for (ThreadInfo info : mx.getThreadInfo(ids)) report.add(info.getThreadName() + " waits for " + info.getLockOwnerName());
        Collections.sort(report);
        System.out.println("deadlocked: " + report);
    }

    static void await(CountDownLatch l) { try { l.await(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }
}
// prints:
// t1 state after 500 ms: BLOCKED
// deadlocked: [t1 waits for t2, t2 waits for t1]`,
      note: 'Two threads take the same two locks in opposite order. The latch makes the deadlock certain instead of occasional. The threads are daemons and main uses <code>join(timeout)</code>, so the program exits. <code>ThreadMXBean.findDeadlockedThreads()</code> finds the cycle, as <code>jstack</code> does.' },
    { title: 'Deadlock 2 · fix by global lock ordering', lang: 'java', code: `import java.util.concurrent.*;

public class Main {
    static final class Account {
        final int id; int balance;
        Account(int id, int balance) { this.id = id; this.balance = balance; }
    }

    // always lock the lower id first, whatever the transfer direction
    static void transfer(Account from, Account to, int amount) {
        Account first = from.id < to.id ? from : to;
        Account second = first == from ? to : from;
        synchronized (first) {
            synchronized (second) {
                from.balance -= amount;
                to.balance += amount;
            }
        }
    }

    public static void main(String[] args) throws Exception {
        Account a = new Account(1, 1_000), b = new Account(2, 1_000);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        Future<?> ab = pool.submit(() -> { for (int i = 0; i < 100_000; i++) transfer(a, b, 1); });
        Future<?> ba = pool.submit(() -> { for (int i = 0; i < 100_000; i++) transfer(b, a, 1); });
        ab.get(10, TimeUnit.SECONDS);                     // would time out if it deadlocked
        ba.get(10, TimeUnit.SECONDS);
        pool.shutdown();
        System.out.println("finished without deadlock");
        System.out.println("a = " + a.balance + ", b = " + b.balance + ", total = " + (a.balance + b.balance));
    }
}
// prints:
// finished without deadlock
// a = 1000, b = 1000, total = 2000`,
      note: 'The standard fix: every code path takes the locks in the same global order. Order by account id, or by <code>System.identityHashCode</code> with a tie-breaker. A cycle can’t form, so no deadlock is possible. It costs nothing at runtime. The hard part is enforcing it across the codebase.' },
    { title: 'Deadlock 3 · fix with tryLock, timeout and random back-off', lang: 'java', code: `import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.concurrent.locks.*;

public class Main {
    static final class Account {
        final ReentrantLock lock = new ReentrantLock(); int balance;
        Account(int balance) { this.balance = balance; }
    }
    static final AtomicInteger retries = new AtomicInteger();

    static void transfer(Account from, Account to, int amount) throws InterruptedException {
        while (true) {
            if (from.lock.tryLock(10, TimeUnit.MILLISECONDS)) {
                try {
                    if (to.lock.tryLock(10, TimeUnit.MILLISECONDS)) {
                        try {
                            from.balance -= amount; to.balance += amount;
                            return;                                   // success
                        } finally { to.lock.unlock(); }
                    }
                } finally { from.lock.unlock(); }                     // give the first lock back
            }
            retries.incrementAndGet();
            Thread.sleep(ThreadLocalRandom.current().nextInt(1, 5));  // random back-off: no livelock
        }
    }

    public static void main(String[] args) throws Exception {
        Account a = new Account(1_000), b = new Account(1_000);       // opposite orders on purpose
        ExecutorService pool = Executors.newFixedThreadPool(2);
        Future<?> f1 = pool.submit(() -> { for (int i = 0; i < 20_000; i++) transfer(a, b, 1); return null; });
        Future<?> f2 = pool.submit(() -> { for (int i = 0; i < 20_000; i++) transfer(b, a, 1); return null; });
        f1.get(30, TimeUnit.SECONDS); f2.get(30, TimeUnit.SECONDS);
        pool.shutdown();
        System.out.println("finished without deadlock, total = " + (a.balance + b.balance));
        // retries.get() varies from run to run (often 0, sometimes hundreds), so it is not printed
    }
}
// prints:
// finished without deadlock, total = 2000`,
      note: 'Sometimes you can’t impose a global order, for example with locks discovered at runtime or plug-in code. Then take the second lock with <code>tryLock(timeout)</code>. On failure, release everything, back off for a random time and retry. The randomness prevents livelock, where both threads retry in lock-step forever.' },
    { title: 'Thread-safe counter 1 · unsafe vs synchronized vs AtomicInteger vs LongAdder', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    static final int THREADS = 8, PER_THREAD = 1_000_000;

    static int plain;                               // ✗ no synchronization
    static int synced; static final Object LOCK = new Object();
    static final AtomicInteger atomic = new AtomicInteger();
    static final LongAdder adder = new LongAdder();

    static long time(String name, Runnable inc, java.util.function.LongSupplier read) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(THREADS);
        long t0 = System.nanoTime();
        List<Future<?>> fs = new ArrayList<>();
        for (int t = 0; t < THREADS; t++) fs.add(pool.submit(() -> { for (int i = 0; i < PER_THREAD; i++) inc.run(); }));
        for (Future<?> f : fs) f.get();
        long ms = (System.nanoTime() - t0) / 1_000_000;
        pool.shutdown();
        long v = read.getAsLong();
        System.out.printf("%-13s value=%-9d %s  %4d ms%n", name, v, v == (long) THREADS * PER_THREAD ? "ok   " : "LOST ", ms);
        return ms;
    }

    public static void main(String[] args) throws Exception {
        System.out.println("expected " + (long) THREADS * PER_THREAD);
        time("int++",        () -> plain++,                         () -> plain);
        time("synchronized", () -> { synchronized (LOCK) { synced++; } }, () -> synced);
        time("AtomicInteger", atomic::incrementAndGet,              atomic::get);
        time("LongAdder",    adder::increment,                      adder::sum);
    }
}
// prints (one run on a 4-core machine; your numbers will differ):
// expected 8000000
// int++         value=2700841   LOST     41 ms   <- the lost count varies wildly per run
// synchronized  value=8000000   ok      482 ms
// AtomicInteger value=8000000   ok      192 ms
// LongAdder     value=8000000   ok       29 ms`,
      note: '<ul><li><b>int++</b>: wrong under concurrency (read-add-write).</li><li><b>synchronized</b>: correct and simple, but slowest under heavy contention.</li><li><b>AtomicInteger</b>: lock-free CAS. Best when you need the exact value often.</li><li><b>LongAdder</b>: spreads writes across cells. Best for hot, write-mostly counters (metrics). Reading <code>sum()</code> is the cost.</li></ul>Timings vary a lot by machine. Compare the ratios, not the numbers.' },
    { title: 'Thread-safe counter 2 · CAS loops by hand and with updateAndGet', lang: 'java', code: `import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    static final AtomicInteger stock = new AtomicInteger(100);

    // reserve n units, never going below zero: a hand-written CAS loop
    static boolean reserve(int n) {
        while (true) {
            int current = stock.get();
            if (current < n) return false;                        // not enough: give up
            if (stock.compareAndSet(current, current - n)) return true;
            // someone changed it between get and CAS: loop and retry
        }
    }

    public static void main(String[] args) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(8);
        AtomicInteger ok = new AtomicInteger(), refused = new AtomicInteger();
        for (int i = 0; i < 1_000; i++) pool.submit(() -> { if (reserve(1)) ok.incrementAndGet(); else refused.incrementAndGet(); });
        pool.shutdown(); pool.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println("1 reserved = " + ok.get() + ", refused = " + refused.get() + ", stock = " + stock.get());

        // updateAndGet: a counter capped at 10
        AtomicInteger capped = new AtomicInteger();
        for (int i = 0; i < 25; i++) capped.updateAndGet(v -> Math.min(v + 1, 10));
        System.out.println("2 capped counter = " + capped.get());

        // accumulateAndGet: track the maximum seen across threads
        AtomicLong maxLatency = new AtomicLong();
        long[] samples = {12, 250, 37, 199, 251, 3};
        ExecutorService p2 = Executors.newFixedThreadPool(3);
        for (long s : samples) p2.submit(() -> maxLatency.accumulateAndGet(s, Math::max));
        p2.shutdown(); p2.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println("3 max latency = " + maxLatency.get());

        // getAndIncrement vs incrementAndGet
        AtomicInteger n = new AtomicInteger(5);
        System.out.println("4 getAndIncrement = " + n.getAndIncrement() + ", incrementAndGet = " + n.incrementAndGet());
    }
}
// prints:
// 1 reserved = 100, refused = 900, stock = 0
// 2 capped counter = 10
// 3 max latency = 251
// 4 getAndIncrement = 5, incrementAndGet = 7`,
      note: 'Some updates are more than +1: a max, a capped counter, a state machine. For those, write a compare-and-set loop, or use <code>updateAndGet</code>/<code>accumulateAndGet</code>, which loop for you. The function may run more than once under contention, so it must be pure (no side effects).' },
    { title: 'Rate limiter 1 · token bucket with lazy refill (deterministic clock)', lang: 'java', code: `import java.util.function.*;

public class Main {
    static final class TokenBucket {
        private final long capacity;
        private final double refillPerNano;
        private final LongSupplier clock;              // nanoTime in production, fake in tests
        private double tokens;
        private long last;

        TokenBucket(long capacity, double perSecond, LongSupplier clock) {
            this.capacity = capacity; this.refillPerNano = perSecond / 1e9; this.clock = clock;
            this.tokens = capacity; this.last = clock.getAsLong();
        }

        synchronized boolean tryAcquire() {
            long now = clock.getAsLong();
            tokens = Math.min(capacity, tokens + (now - last) * refillPerNano);   // lazy refill
            last = now;
            if (tokens >= 1) { tokens -= 1; return true; }
            return false;
        }
    }

    static long fakeNow = 0;
    static final long MS = 1_000_000;

    public static void main(String[] args) {
        TokenBucket bucket = new TokenBucket(5, 10, () -> fakeNow);   // burst 5, 10 per second

        StringBuilder burst = new StringBuilder();
        for (int i = 0; i < 7; i++) burst.append(bucket.tryAcquire() ? "Y" : "n");
        System.out.println("t=0 ms,   7 calls : " + burst + "   (burst of 5, then refused)");

        fakeNow += 100 * MS;                                          // 100 ms -> 1 token
        System.out.println("t=100 ms, 2 calls : " + (bucket.tryAcquire() ? "Y" : "n") + (bucket.tryAcquire() ? "Y" : "n"));

        fakeNow += 350 * MS;                                          // 350 ms -> 3.5 tokens
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < 5; i++) s.append(bucket.tryAcquire() ? "Y" : "n");
        System.out.println("t=450 ms, 5 calls : " + s);

        fakeNow += 10_000 * MS;                                       // a long idle period
        StringBuilder idle = new StringBuilder();
        for (int i = 0; i < 7; i++) idle.append(bucket.tryAcquire() ? "Y" : "n");
        System.out.println("after 10 s idle   : " + idle + "   (capped at capacity 5)");
    }
}
// prints:
// t=0 ms,   7 calls : YYYYYnn   (burst of 5, then refused)
// t=100 ms, 2 calls : Yn
// t=450 ms, 5 calls : YYYnn
// after 10 s idle   : YYYYYnn   (capped at capacity 5)`,
      note: 'The common interview design: capacity <i>C</i> tokens (the burst), refilled at <i>R</i> per second. There is no background thread: each call tops up the tokens from the elapsed time. The clock is injected, so the behavior is testable and this output is exact. Fits per-user or per-API-key limits inside one JVM.' },
    { title: 'Rate limiter 2 · token bucket under real threads', lang: 'java', code: `import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    static final class TokenBucket {
        private final long capacity; private final double perNano;
        private double tokens; private long last = System.nanoTime();
        TokenBucket(long capacity, double perSecond) { this.capacity = capacity; this.perNano = perSecond / 1e9; this.tokens = capacity; }
        synchronized boolean tryAcquire() {
            long now = System.nanoTime();
            tokens = Math.min(capacity, tokens + (now - last) * perNano);
            last = now;
            if (tokens >= 1) { tokens--; return true; }
            return false;
        }
    }

    public static void main(String[] args) throws Exception {
        TokenBucket bucket = new TokenBucket(20, 100);              // burst 20, 100 per second
        AtomicInteger allowed = new AtomicInteger(), rejected = new AtomicInteger();
        long end = System.nanoTime() + TimeUnit.SECONDS.toNanos(1);

        ExecutorService pool = Executors.newFixedThreadPool(8);
        for (int t = 0; t < 8; t++) pool.submit(() -> {
            while (System.nanoTime() < end) {
                if (bucket.tryAcquire()) allowed.incrementAndGet(); else rejected.incrementAndGet();
                Thread.sleep(1);                                    // ~1,000 attempts per thread per second
            }
            return null;
        });
        pool.shutdown(); pool.awaitTermination(5, TimeUnit.SECONDS);

        int a = allowed.get();
        System.out.println("allowed in ~1 s: about 120 (20 burst + 100/s) -> within 100..140: " + (a >= 100 && a <= 140));
        System.out.println("most attempts were rejected: " + (rejected.get() > a));
    }
}
// prints:
// allowed in ~1 s: about 120 (20 burst + 100/s) -> within 100..140: true
// most attempts were rejected: true
// (the exact allowed/rejected counts vary per run and machine)`,
      note: 'The same bucket with the real clock, hit by 8 threads for one second. Allowed ≈ burst + rate × time, whatever the number of callers. A lock-free version is possible (CAS on a packed state), but the <code>synchronized</code> one is usually fast enough. For a limit shared by many pods, keep the bucket in Redis instead.' },
    { title: 'Thread-safe singleton 1 · double-checked locking (volatile!)', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    static final class Config {
        private static volatile Config instance;            // volatile is essential
        static final AtomicInteger constructed = new AtomicInteger();
        final Map<String, String> values;

        private Config() {
            constructed.incrementAndGet();
            try { Thread.sleep(50); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }  // slow init widens the race
            values = Map.of("region", "eu-west-1");
        }

        static Config get() {
            Config local = instance;                        // 1st check, no lock
            if (local == null) {
                synchronized (Config.class) {
                    local = instance;                       // 2nd check, under the lock
                    if (local == null) instance = local = new Config();
                }
            }
            return local;
        }
    }

    public static void main(String[] args) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(16);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Config>> fs = new ArrayList<>();
        for (int i = 0; i < 16; i++) fs.add(pool.submit(() -> { go.await(); return Config.get(); }));
        go.countDown();                                     // 16 threads race for the first get()
        Set<Config> distinct = Collections.newSetFromMap(new IdentityHashMap<>());
        for (Future<Config> f : fs) distinct.add(f.get());
        pool.shutdown();
        System.out.println("distinct instances = " + distinct.size());
        System.out.println("constructor ran    = " + Config.constructed.get());
        System.out.println("region             = " + Config.get().values.get("region"));
    }
}
// prints:
// distinct instances = 1
// constructor ran    = 1
// region             = eu-west-1`,
      note: 'Lazy creation, with a lock only on the first calls. The field <b>must</b> be <code>volatile</code>. Without it, another thread can see a non-null reference to an object whose constructor writes are not yet visible. The local variable avoids a second volatile read. Interviewers ask for it often, but it is rarely the best choice today.' },
    { title: 'Thread-safe singleton 2 · holder idiom and enum', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    static final List<String> log = Collections.synchronizedList(new ArrayList<>());

    // 1) initialization-on-demand holder
    static final class Registry {
        private Registry() { log.add("Registry created"); }
        private static final class Holder { static final Registry INSTANCE = new Registry(); }
        static Registry get() { return Holder.INSTANCE; }   // Holder loads on first call
        static void unrelatedStatic() { log.add("Registry.unrelatedStatic called"); }
    }

    // 2) enum singleton
    enum IdGenerator {
        INSTANCE;
        private long next = 0;
        synchronized long nextId() { return ++next; }       // state still needs its own locking
    }

    public static void main(String[] args) throws Exception {
        Registry.unrelatedStatic();                         // does NOT create the instance
        log.add("main: about to call get()");

        ExecutorService pool = Executors.newFixedThreadPool(8);
        List<Future<Registry>> fs = new ArrayList<>();
        for (int i = 0; i < 8; i++) fs.add(pool.submit(Registry::get));
        Set<Registry> distinct = Collections.newSetFromMap(new IdentityHashMap<>());
        for (Future<Registry> f : fs) distinct.add(f.get());
        log.forEach(System.out::println);
        System.out.println("holder: distinct instances = " + distinct.size());

        List<Future<Long>> ids = new ArrayList<>();
        for (int i = 0; i < 1_000; i++) ids.add(pool.submit(IdGenerator.INSTANCE::nextId));
        Set<Long> unique = new HashSet<>();
        for (Future<Long> f : ids) unique.add(f.get());
        pool.shutdown();
        System.out.println("enum: 1000 ids, unique = " + unique.size() + ", max = " + Collections.max(unique));
    }
}
// prints:
// Registry.unrelatedStatic called
// main: about to call get()
// Registry created
// holder: distinct instances = 1
// enum: 1000 ids, unique = 1000, max = 1000`,
      note: '<b>Holder idiom</b>: lazy and lock-free. The JVM runs a class initializer once and safely, on first access to <code>Holder</code>. It is the preferred lazy singleton in plain Java. <b>enum</b>: the simplest, and also safe against serialization and reflection. But it is eager: the instance is created when the enum class initializes. In Spring, a bean is already a singleton, so you rarely need either.' },
    { title: 'Dining philosophers 1 · resource ordering (lower fork first)', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.concurrent.locks.*;

public class Main {
    static final int N = 5, MEALS = 100;

    public static void main(String[] args) throws Exception {
        ReentrantLock[] forks = new ReentrantLock[N];
        for (int i = 0; i < N; i++) forks[i] = new ReentrantLock();
        AtomicIntegerArray meals = new AtomicIntegerArray(N);

        ExecutorService pool = Executors.newFixedThreadPool(N);
        List<Future<?>> fs = new ArrayList<>();
        for (int p = 0; p < N; p++) {
            int id = p, left = p, right = (p + 1) % N;
            int first = Math.min(left, right), second = Math.max(left, right);   // the fix
            fs.add(pool.submit(() -> {
                for (int m = 0; m < MEALS; m++) {
                    forks[first].lock();
                    try {
                        forks[second].lock();
                        try { meals.incrementAndGet(id); }        // eat
                        finally { forks[second].unlock(); }
                    } finally { forks[first].unlock(); }
                    Thread.yield();                               // think
                }
            }));
        }
        for (Future<?> f : fs) f.get(10, TimeUnit.SECONDS);      // a deadlock would time out here
        pool.shutdown();
        System.out.println("meals per philosopher = " + meals);
        System.out.println("no deadlock");
    }
}
// prints:
// meals per philosopher = [100, 100, 100, 100, 100]
// no deadlock`,
      note: 'Five philosophers share five forks, and each needs the forks on both sides. The naive “left then right” deadlocks when all pick up their left fork together. Fix: number the forks and always take the lower number first. One philosopher then reaches the other way, so the cycle can’t close. This is lock ordering again.' },
    { title: 'Dining philosophers 2 · tryLock: put the left fork back', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.concurrent.locks.*;

public class Main {
    static final int N = 5, MEALS = 100;

    public static void main(String[] args) throws Exception {
        ReentrantLock[] forks = new ReentrantLock[N];
        for (int i = 0; i < N; i++) forks[i] = new ReentrantLock();
        AtomicIntegerArray meals = new AtomicIntegerArray(N);
        AtomicInteger putBack = new AtomicInteger();

        ExecutorService pool = Executors.newFixedThreadPool(N);
        List<Future<?>> fs = new ArrayList<>();
        for (int p = 0; p < N; p++) {
            int id = p; ReentrantLock left = forks[p], right = forks[(p + 1) % N];
            fs.add(pool.submit(() -> {
                int eaten = 0;
                while (eaten < MEALS) {
                    left.lock();
                    try {
                        if (right.tryLock(1, TimeUnit.MILLISECONDS)) {
                            try { meals.incrementAndGet(id); eaten++; }
                            finally { right.unlock(); }
                        } else {
                            putBack.incrementAndGet();            // couldn't get the right fork
                        }
                    } finally { left.unlock(); }
                    Thread.sleep(ThreadLocalRandom.current().nextInt(0, 2));
                }
                return null;
            }));
        }
        for (Future<?> f : fs) f.get(30, TimeUnit.SECONDS);
        pool.shutdown();
        System.out.println("meals per philosopher = " + meals);
        System.out.println("no deadlock");
        // putBack.get() (how often a left fork was put down) varies per run, so it is not printed
    }
}
// prints:
// meals per philosopher = [100, 100, 100, 100, 100]
// no deadlock`,
      note: 'Each philosopher takes the left fork, then <i>tries</i> the right one with a timeout. On failure, they put the left fork down, wait a random moment, and try again. No ordering rule is needed. The random pause prevents livelock. Good when locks can’t be globally ordered.' },
    { title: 'Dining philosophers 3 · a waiter (Semaphore with N−1 seats)', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    static final int N = 5, MEALS = 100;

    public static void main(String[] args) throws Exception {
        Object[] forks = new Object[N];
        for (int i = 0; i < N; i++) forks[i] = new Object();
        Semaphore waiter = new Semaphore(N - 1);                // at most 4 at the table
        AtomicIntegerArray meals = new AtomicIntegerArray(N);
        AtomicInteger seated = new AtomicInteger(), maxSeated = new AtomicInteger();

        ExecutorService pool = Executors.newFixedThreadPool(N);
        List<Future<?>> fs = new ArrayList<>();
        for (int p = 0; p < N; p++) {
            int id = p; Object left = forks[p], right = forks[(p + 1) % N];
            fs.add(pool.submit(() -> {
                for (int m = 0; m < MEALS; m++) {
                    waiter.acquire();
                    try {
                        maxSeated.accumulateAndGet(seated.incrementAndGet(), Math::max);
                        synchronized (left) {                   // naive left-then-right is now safe
                            synchronized (right) { meals.incrementAndGet(id); }
                        }
                    } finally {
                        seated.decrementAndGet();
                        waiter.release();
                    }
                }
                return null;
            }));
        }
        for (Future<?> f : fs) f.get(10, TimeUnit.SECONDS);
        pool.shutdown();
        System.out.println("meals per philosopher = " + meals);
        System.out.println("never more than 4 seated: " + (maxSeated.get() <= N - 1));
    }
}
// prints:
// meals per philosopher = [100, 100, 100, 100, 100]
// never more than 4 seated: true`,
      note: 'Let at most four of the five sit at the table at once, with a <code>Semaphore(N-1)</code>. With one seat empty, at least one seated philosopher can always get both forks, so a cycle can’t form. Plain left-then-right fork order is then fine. This is “limit concurrency to break the cycle”.' }
  ]
});
