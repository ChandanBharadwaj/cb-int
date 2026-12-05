IA.register({
  track: 'java',
  slug: 'locks-synchronized',
  title: 'Locks & synchronized',
  tagline: 'Every Java object has a built-in lock, called a <b>monitor</b>. A monitor has one owner thread, a line of threads waiting to get in (the <i>entry set</i>), and a room for threads that called <code>wait()</code> (the <i>wait set</i>). <code>ReentrantLock</code>, <code>ReadWriteLock</code> and <code>StampedLock</code> build the same idea on a queue of waiting threads. They add timeouts, interruption, several wait queues and shared (read) modes.',
  tldr: {
    problem: 'Lock bugs show up as hangs, lost wake-ups, slowdowns when many threads compete, or threads that never get a turn. Many come from small mistakes: <ul><li><code>if</code> instead of <code>while</code> around <code>wait()</code>,</li><li>a forgotten <code>unlock()</code>,</li><li>a read-to-write lock upgrade that deadlocks,</li><li>a lock inside one Java Virtual Machine (JVM) expected to work across pods.</li></ul>',
    model: '<code>synchronized</code> means: enter the monitor, run, exit. While another thread owns the monitor, you are BLOCKED. <code>wait()</code> gives the monitor back and sleeps in the wait set. <code>notify</code> moves a waiter back to the entry set, where it must win the lock again. A <code>Lock</code> does the same with a first-come, first-served queue, plus one extra queue per <code>Condition</code>.',
    hook: '“Why must <code>wait()</code> be in a <code>while</code> loop?” A woken thread must compete for the monitor again. By the time it gets in, another thread may have taken the item. Threads can also wake with nobody calling <code>notify</code> (<i>spurious wake-ups</i>).',
    facts: [
      { v: 'Java 5', l: 'added <code>java.util.concurrent.locks</code> (Java Specification Request 166): ReentrantLock, Condition and ReentrantReadWriteLock, all built on AbstractQueuedSynchronizer. <code>StampedLock</code> came in Java 8' },
      { v: 'non-fair', l: 'is the default for <code>ReentrantLock</code>. <code>synchronized</code> promises no fairness at all. Fair mode hands the lock over first-come, first-served, but is much slower' },
      { v: 'JDK 24', l: 'stopped <code>synchronized</code> from pinning virtual threads to their carrier operating-system (OS) thread (JDK Enhancement Proposal, JEP 491). On Java 21–23, use <code>ReentrantLock</code> around blocking calls on virtual threads' }
    ]
  },
  intro: {
    what: 'When two threads change the same data at once, the result can be corrupt. A <b>lock</b> lets only one thread at a time run a piece of code. The other threads wait their turn. Every Java object has a built-in lock, used with <code>synchronized</code>. For more control, Java has explicit locks: <code>ReentrantLock</code> and related classes. They add timeouts, giving up, several waiting rooms, and many readers at once.',
    analogy: { icon: '🚻', title: 'A single-occupancy bathroom with a waiting room', text: 'One person holds the key (the owner). Others queue at the door (the entry set). The person inside finds there is no soap. They hand the key back and sit in a side room (the wait set). They stay there until someone shouts “soap refilled!” (notify). That doesn’t get them in. They join the queue at the door again. Once inside, they should check the soap again: someone else may have used it up.' },
    steps: [
      { t: 'Protect shared state with one lock', d: 'Every read and every write of the shared fields goes through the same lock.', code: 'private final Object lock = new Object();\nprivate int balance;\n\nvoid deposit(int x) { synchronized (lock) { balance += x; } }\nint balance()       { synchronized (lock) { return balance; } }' },
      { t: 'Keep the critical section short', d: 'The critical section is the code that runs while you hold the lock. Inside it: no input/output (I/O), no remote calls, no calls into code you don’t control. Every other thread that needs the lock waits for you.' },
      { t: 'Wait for a condition properly', d: 'Hold the lock. Check the condition in a <code>while</code> loop. Call <code>wait()</code> (or <code>condition.await()</code>) inside the loop.' },
      { t: 'Use explicit locks when you need their features', d: 'The features: <code>tryLock(timeout)</code>, <code>lockInterruptibly()</code>, several <code>Condition</code>s, and read/write modes. Always unlock in <code>finally</code>.', code: 'lock.lock();\ntry { … } finally { lock.unlock(); }' }
    ],
    terms: [
      ['monitor', 'The lock built into every object, plus its wait set. Used by <code>synchronized</code>, <code>wait</code> and <code>notify</code>.'],
      ['reentrant', 'The owner can take the same lock again without blocking itself. A hold count tracks how many times.'],
      ['entry set / wait set', 'Threads waiting to get the monitor (state BLOCKED), vs threads that called <code>wait()</code> and gave it up (state WAITING).'],
      ['Condition', 'A named wait queue tied to a <code>Lock</code>, with <code>await()</code>, <code>signal()</code> and <code>signalAll()</code>.'],
      ['fairness', 'Does the thread that waited longest get the lock next? Or may a newly arriving thread jump ahead (“barge”)?'],
      ['AQS', '<code>AbstractQueuedSynchronizer</code>: an int state plus a first-come queue of sleeping threads. Most locks in <code>java.util.concurrent</code> are built on it.']
    ]
  },
  visual: {
    title: 'Watch threads move between owner, entry queue and wait sets',
    caption: 'Pick a mechanism and press Play or Step. Threads move between zones. The <b>owner</b> holds the lock. The <b>entry set / queue</b> waits to get it. The <b>wait sets / conditions</b> hold threads that gave the lock back and wait for a signal. The bottom strip shows the guarded data and the lock’s own counters.'
  },
  gotchas: [
    { trap: '<code>if</code> instead of <code>while</code> around <code>wait()</code>', code: `synchronized (this) {
    if (queue.isEmpty()) wait();   // ✗ woken, but another consumer got the item first
    return queue.remove();         // NoSuchElementException
}`, why: 'A woken thread goes back to the entry set and competes for the monitor. Another thread may get in first and take the item. Then <code>queue.remove()</code> throws <code>NoSuchElementException</code>. Threads may also wake with no <code>notify</code> at all.', fix: 'Always write <code>while (!condition) wait();</code>. The same rule applies to <code>Condition.await()</code>.' },
    { trap: '<code>notify()</code> can wake the wrong thread', why: 'Producers and consumers wait on the same monitor. <code>notify()</code> wakes one waiter, and you can’t choose which. Say a consumer was needed, but it wakes a producer. The producer finds the buffer still full and waits again. The signal is lost, and every thread can end up waiting forever.', fix: '<ul><li>Use <code>notifyAll()</code> with one monitor.</li><li>Or use a <code>ReentrantLock</code> with two <code>Condition</code>s (<code>notFull</code>, <code>notEmpty</code>), and <code>signal()</code> the right one.</li><li>Or use a <code>BlockingQueue</code>.</li></ul>' },
    { trap: 'Forgetting <code>unlock()</code> on the exception path', code: `lock.lock();
updateLedger();        // throws → lock is held forever
lock.unlock();`, why: 'An explicit lock isn’t released when an exception leaves the block, unlike <code>synchronized</code>. It isn’t released even when the owner thread dies. Every later <code>lock()</code> call waits forever.', fix: 'Write <code>lock.lock(); try { … } finally { lock.unlock(); }</code>. Put <code>lock()</code> <b>before</b> the <code>try</code>. Then a failed <code>lock()</code> doesn’t run <code>unlock()</code>.' },
    { trap: 'Trying to upgrade a read lock to a write lock', code: `rw.readLock().lock();
if (cacheMiss) {
    rw.writeLock().lock();   // waits for all readers, including itself: deadlock
}`, why: '<code>ReentrantReadWriteLock</code> grants the write lock only when no thread holds a read lock. This thread holds one itself, so it waits for itself forever. (Going from write to read is allowed.)', fix: '<ul><li>Release the read lock, take the write lock, then <b>check again</b>.</li><li>Or use <code>StampedLock.tryConvertToWriteLock</code>.</li><li>For caches, use <code>ConcurrentHashMap.computeIfAbsent</code>.</li></ul>' },
    { trap: 'Synchronizing on the wrong object', code: `private Integer count = 0;
synchronized (count) { count++; }   // count++ makes a new Integer: a new lock every time

synchronized ("LOCK") { … }         // interned literal: shared with any other class using it`, why: 'Locks belong to objects, not to variables. Reassign the field, and later threads lock a different object. String literals and small boxed numbers are shared across the whole JVM, so unrelated code may lock the same object. Locking on <code>this</code> lets outside code take your lock.', fix: 'Lock on a <code>private final Object lock = new Object()</code>. JDK 16+ can warn when code locks on value-based types like <code>Integer</code> (<code>-XX:DiagnoseSyncOnValueBasedClasses=2</code>).' },
    { trap: 'StampedLock is not reentrant', why: 'Say a thread already holds the write lock or a read stamp. If it calls <code>writeLock()</code> again, it blocks forever. StampedLock has no <code>Condition</code>s. Its stamps aren’t tied to an owner thread.', fix: 'Use it only for small, self-contained locked code. The classic case: reading a point’s coordinates optimistically. If the locked code calls other methods, use <code>ReentrantLock</code>.' },
    { trap: 'Expecting a JVM lock to protect work across pods', why: '<code>synchronized</code> and <code>ReentrantLock</code> only exclude threads in <b>one JVM</b>. With three replicas, a “locked” scheduled job runs three times.', fix: '<ul><li>Use the database: <code>SELECT … FOR UPDATE SKIP LOCKED</code>, or Postgres advisory locks.</li><li>Or ShedLock for <code>@Scheduled</code> jobs.</li><li>Or a lease in Redis or ZooKeeper, with fencing tokens (a number that rises with each new lease holder, so stale holders are rejected).</li></ul>' }
  ],
  scenarios: [
    { title: 'All checkout threads hang after one payment timeout',
      symptom: 'After a single payment-provider timeout, every checkout request hangs. CPU is idle. Only a restart helps.',
      diagnose: `jcmd <pid> Thread.print -l
# "http-nio-8080-exec-12" WAITING (parking)
#   - parking to wait for <0x...> (a java.util.concurrent.locks.ReentrantLock$NonfairSync)
#   at LedgerService.post(LedgerService.java:41)
# ...  (same for 199 other threads)
# Locked ownable synchronizers:   (searched across all threads)
#   - <0x...> held by "http-nio-8080-exec-3", which is now idle in the pool`,
      cause: 'The code was <code>lock.lock(); post(); lock.unlock();</code>, with no try/finally. The timeout exception skipped the unlock. The owner thread went back to the pool, still holding the lock. No other thread can ever get it.',
      fix: '<ul><li>Unlock in <code>finally</code>.</li><li>Use <code>tryLock(timeout)</code> where code may wait, so a stuck lock becomes an error, not a hang.</li><li>Take thread dumps with <code>-l</code>: it lists which thread holds each explicit lock.</li></ul>',
      fixCode: `if (!lock.tryLock(2, TimeUnit.SECONDS)) throw new LedgerBusyException();
try {
    post(entry);
} finally {
    lock.unlock();
}` },
    { title: 'A read-mostly cache got slower after “optimizing” it with a ReadWriteLock',
      symptom: 'A product cache moved from <code>synchronized</code> to <code>ReentrantReadWriteLock</code>, “because 99.9% of calls are reads”. 99th-percentile latency (p99) doubled on a 64-core machine.',
      diagnose: `// async-profiler, CPU mode: hot frames in
//   ReentrantReadWriteLock$Sync.tryAcquireShared
//   ReentrantReadWriteLock$Sync.tryReleaseShared
// every read does two CAS operations on the same state word`,
      cause: 'A read lock still writes to shared memory. Each lock and unlock updates the lock’s state with a compare-and-set (CAS). All 64 cores fight over that one memory location. When the read itself takes nanoseconds, the lock costs more than the work.',
      fix: '<ul><li>For a cache, use <code>ConcurrentHashMap</code> (reads take no lock) or the Caffeine library.</li><li>For a small group of values, share immutable copies through a volatile field.</li><li>Or use <code>StampedLock</code> optimistic reads.</li></ul>',
      fixCode: `private final ConcurrentHashMap<String, Product> cache = new ConcurrentHashMap<>();

Product get(String sku) {
    return cache.computeIfAbsent(sku, repo::load);   // reads are plain volatile loads
}` },
    { title: 'The nightly invoice job ran three times',
      symptom: 'Customers received three identical invoices. The job’s method is <code>synchronized</code>, and also guarded by a static <code>ReentrantLock</code>.',
      diagnose: `kubectl get pods -l app=billing
# billing-7d9c-abc   Running
# billing-7d9c-def   Running
# billing-7d9c-ghi   Running
# each pod's log: "invoice run started 02:00:00"`,
      cause: 'JVM locks work only inside one process. Each of the three replicas had its own lock, so each ran the job.',
      fix: 'Coordinate through shared state. Use ShedLock on <code>@Scheduled</code>, or a Postgres advisory lock. Or claim work rows with <code>FOR UPDATE SKIP LOCKED</code>, so the job is safe to run on every pod.',
      fixCode: `@Scheduled(cron = "0 0 2 * * *")
@SchedulerLock(name = "invoiceRun", lockAtMostFor = "PT30M", lockAtLeastFor = "PT1M")
public void invoiceRun() { … }   // ShedLock: one pod wins a row in the shedlock table` }
  ],
  puzzles: [
    { kind: 'predict', q: 'One thread, one ReentrantLock. What does this print?', code: `import java.util.concurrent.locks.*;

public class Main {
    public static void main(String[] a) {
        ReentrantLock lock = new ReentrantLock();
        lock.lock();
        lock.lock();
        System.out.println(lock.getHoldCount());
        lock.unlock();
        System.out.println(lock.isLocked() + " " + lock.getHoldCount());
        lock.unlock();
        System.out.println(lock.isLocked());
    }
}`, options: ['2, true 1, false', '1, false 0, false', 'It deadlocks on the second lock()', '2, false 1, false'], answer: 0, run: true, expect: '2\ntrue 1\nfalse', explain: '<i>Reentrant</i> means the owner can lock again. The hold count goes to <b>2</b>. One <code>unlock()</code> only lowers the count, so the lock is still held (<b>true 1</b>). The lock is freed when the count reaches zero. <code>synchronized</code> is reentrant in the same way.' },
    { kind: 'predict', q: 'What does this print?', code: `public class Main {
    public static void main(String[] a) throws InterruptedException {
        Object o = new Object();
        try {
            o.wait(10);
        } catch (IllegalMonitorStateException e) {
            System.out.println("IMSE");
        }
        synchronized (o) {
            o.wait(10);
            System.out.println("waited");
        }
    }
}`, options: ['waited', 'IMSE, then waited', 'IMSE only', 'It hangs forever'], answer: 1, run: true, expect: 'IMSE\nwaited', explain: '<code>wait</code>, <code>notify</code> and <code>notifyAll</code> require the caller to <b>own the monitor</b>. Otherwise they throw <code>IllegalMonitorStateException</code> (IMSE). Inside <code>synchronized (o)</code>, <code>wait(10)</code> gives up the monitor and waits about 10 ms. Then it takes the monitor back and returns.' },
    { kind: 'predict', q: 'Main holds the lock. Another thread tries to take and release it. Output?', code: `import java.util.concurrent.locks.*;

public class Main {
    public static void main(String[] a) throws Exception {
        ReentrantLock lock = new ReentrantLock();
        lock.lock();
        Thread t = new Thread(() -> {
            System.out.println("tryLock: " + lock.tryLock());
            try {
                lock.unlock();
            } catch (IllegalMonitorStateException e) {
                System.out.println("not owner");
            }
        });
        t.start();
        t.join();
        System.out.println("held by main: " + lock.isHeldByCurrentThread());
    }
}`, options: ['tryLock: true, held by main: false', 'tryLock: false, not owner, held by main: true', 'tryLock: false, held by main: false', 'The thread blocks forever in tryLock'], answer: 1, run: true, expect: 'tryLock: false\nnot owner\nheld by main: true', explain: '<code>tryLock()</code> never waits. It returns <b>false</b> at once, because main owns the lock. Only the owner may unlock a ReentrantLock. Any other thread gets <code>IllegalMonitorStateException</code>. (A <code>Semaphore</code> has no owner, so any thread may release it.)' },
    { kind: 'predict', q: 'Upgrade and downgrade with ReentrantReadWriteLock. Output?', code: `import java.util.concurrent.locks.*;

public class Main {
    public static void main(String[] a) {
        ReentrantReadWriteLock rw = new ReentrantReadWriteLock();
        rw.readLock().lock();
        System.out.println(rw.writeLock().tryLock());
        rw.readLock().unlock();

        rw.writeLock().lock();
        rw.readLock().lock();
        rw.writeLock().unlock();
        System.out.println(rw.getReadLockCount() + " " + rw.isWriteLocked());
    }
}`, options: ['true, then 1 false', 'false, then 1 false', 'false, then 0 true', 'It deadlocks at tryLock'], answer: 1, run: true, expect: 'false\n1 false', explain: 'A thread that holds the read lock can’t get the write lock. <code>tryLock()</code> returns <b>false</b>; a plain <code>lock()</code> would deadlock. The other direction works. While holding the write lock, you may take the read lock, then release the write lock. That is a <b>downgrade</b>: one reader, no writer.' },
    { kind: 'concept', q: 'A bounded buffer uses one monitor, <code>while</code> loops and <code>notify()</code> (not notifyAll). Two producers and two consumers. What can go wrong?', options: ['Nothing; while loops make it safe', 'A notify can wake a thread of the wrong kind; the signal is lost and all four may end up waiting', 'notify throws if more than one thread waits', 'Items are delivered twice'], answer: 1, explain: 'Producers and consumers share one wait set. A consumer’s <code>notify()</code> may wake the other consumer. That consumer sees the buffer still empty and waits again. Nobody wakes the producers, so all four threads wait. Use <code>notifyAll()</code>, or two Conditions with targeted <code>signal()</code>.' },
    { kind: 'concept', q: 'A <b>fair</b> <code>ReentrantLock</code> has threads queued. A newly arriving thread calls <code>tryLock()</code> (no timeout) at the moment the lock is released. What happens?', options: ['It queues behind the others because the lock is fair', 'It may acquire the lock immediately, barging ahead', 'It throws IllegalStateException', 'It waits up to the default timeout'], answer: 1, explain: 'Plain <code>tryLock()</code> <b>ignores</b> the fairness setting. It succeeds if the lock is free at that moment, even with threads waiting. <code>tryLock(0, SECONDS)</code> does respect fairness.' },
    { kind: 'concept', q: 'Which statement about <code>synchronized</code> vs <code>ReentrantLock</code> is true on Java 21?', options: ['synchronized is always slower', 'Only ReentrantLock can wait with a timeout, be interrupted while waiting, or have several condition queues', 'synchronized locks are fair', 'ReentrantLock is released automatically on exceptions'], answer: 1, explain: 'Both are reentrant and give the same memory-visibility guarantees. Their speed is similar in most cases. ReentrantLock adds <code>tryLock(timeout)</code>, <code>lockInterruptibly()</code>, several <code>Condition</code>s, fairness and status checks. But you must release it in <code>finally</code>. On Java 21–23, blocking inside <code>synchronized</code> also pins a virtual thread, and ReentrantLock doesn’t. Java 24+ removed that difference.' },
    { kind: 'bug', q: 'Why does this “lock” protect nothing?', code: `class Stats {
    private Long total = 0L;
    void add(long x) {
        synchronized (total) { total += x; }
    }
}`, options: ['Long is immutable, so synchronized is ignored', 'total += x creates a new Long, so threads lock different objects', 'synchronized on a field needs volatile', 'It is fine'], answer: 1, explain: '<code>total += x</code> creates a new <code>Long</code> and stores it in the field. Later threads lock the new object while others still hold the old one. So two threads can be inside at once, and updates are lost. Also, <code>Long</code> values from -128 to 127 are cached and shared across the JVM. Lock on a dedicated <code>final</code> object, or use <code>LongAdder</code>.' }
  ],
  interview: [
    { q: 'What happens when a thread enters a <code>synchronized</code> block?', a: '<p>It tries to take the object’s monitor. If the monitor is free, the thread becomes the owner, with a hold count. If another thread owns it, the thread is <b>BLOCKED</b> in the entry set. On exit, normal or by exception, the monitor is released. With no competition, HotSpot uses a cheap “thin” lock: one compare-and-set (CAS) instruction. Under competition or <code>wait</code>, it switches to a full <code>ObjectMonitor</code>. Writes made inside the block are visible to the next owner (see <a href="java-memory-model.html">Java Memory Model</a>).</p>', fu: 'What happened to biased locking? (It was disabled by default and deprecated in JDK 15, then removed in JDK 18.)', lvl: 'core' },
    { q: 'Explain <code>wait</code>, <code>notify</code> and <code>notifyAll</code>.', a: '<p>All three require you to own the monitor.</p><ul><li><code>wait()</code> gives up the monitor and puts the thread in the wait set (state WAITING), in one atomic step.</li><li><code>notify()</code> moves one waiter, of the JVM’s choosing, to the entry set.</li><li><code>notifyAll()</code> moves all of them.</li></ul><p>A woken thread must win the monitor back before <code>wait()</code> returns. So it re-checks its condition in a <code>while</code> loop. Threads may also wake with no notify. Calling these methods without owning the monitor throws <code>IllegalMonitorStateException</code>.</p>', lvl: 'core' },
    { q: 'When would you choose ReentrantLock over synchronized?', a: '<ul><li>You need <code>tryLock()</code> or <code>tryLock(timeout)</code> to avoid deadlocks or fail fast.</li><li>You need <code>lockInterruptibly()</code>, so cancellation works while a thread waits.</li><li>You need several wait queues (<code>Condition</code>s).</li><li>You need fairness, or status checks (<code>getQueueLength</code>, <code>isLocked</code>).</li><li>Java 21–23 with virtual threads: blocking inside <code>synchronized</code> pins the carrier thread. A ReentrantLock doesn’t. Java 24+ fixed this.</li></ul><p>Otherwise <code>synchronized</code> is simpler, and it can’t leak a held lock.</p>', lvl: 'core' },
    { q: 'How do Conditions differ from wait/notify?', a: '<p>A <code>Condition</code> is a wait queue tied to a <code>Lock</code>, and one lock can have many. <code>await()</code> gives up the lock and sleeps. <code>signal()</code> moves the longest waiter to the lock’s queue. With separate <code>notFull</code> and <code>notEmpty</code> conditions, a producer wakes only consumers. That avoids needless wake-ups and lost signals. Conditions also offer <code>awaitNanos</code>, <code>awaitUntil</code> and <code>awaitUninterruptibly</code>.</p>', lvl: 'core' },
    { q: 'How does AbstractQueuedSynchronizer work?', a: '<p>AbstractQueuedSynchronizer (AQS) holds an <code>int state</code>, changed by compare-and-set (CAS). It also holds a first-come queue of waiting threads, which sleep with <code>LockSupport.park</code>. Each subclass decides what the state means:</p><ul><li>ReentrantLock: the hold count.</li><li>Semaphore: the free permits.</li><li>CountDownLatch: the count.</li><li>ReentrantReadWriteLock: 16 bits of read holds and 16 bits of write holds.</li></ul><p>On release, the next thread wakes and retries the CAS. That is why lock waiters show as <b>WAITING (parking)</b> in thread dumps.</p>', lvl: 'deep' },
    { q: 'Fair vs non-fair locks: what is the trade-off?', a: '<p>A non-fair lock (the default) lets a running thread grab a lock the moment it is released, even if others are queued (“barging”). That skips a thread wake-up on each handoff, so it is much faster. But one waiter may lose many times in a row (starvation). A fair lock hands off strictly in queue order. Nobody starves. But each release must wake a sleeping thread, so it is much slower under load. Use fairness only after you have seen starvation.</p>', lvl: 'deep' },
    { q: 'ReadWriteLock vs StampedLock?', a: '<p><b><code>ReentrantReadWriteLock</code></b>: many readers or one writer. It is reentrant and has Conditions on the write lock. You can go from write to read, not from read to write. Every read lock and unlock still updates one shared memory word.</p><p><b><code>StampedLock</code></b> (Java 8) adds <b>optimistic reads</b>:</p><ul><li><code>tryOptimisticRead()</code> returns a stamp without locking.</li><li>Copy the fields into local variables.</li><li><code>validate(stamp)</code> tells you if a writer got in. If so, retry with a real read lock.</li></ul><p>It is not reentrant and has no Conditions. Values copied optimistically may not match each other until <code>validate</code> succeeds.</p>', lvl: 'deep' },
    { q: 'What is lock striping?', a: '<p>Lock striping splits one lock into N locks, each guarding part of the data (picked by hash). Then unrelated updates don’t compete. Java 7’s <code>ConcurrentHashMap</code> used 16 segments by default. Java 8+ locks single hash bins. <code>LongAdder</code> spreads a counter across cells. The cost: operations on the whole structure (size, iteration) must combine all the parts.</p>', lvl: 'deep' },
    { q: 'How do you avoid deadlocks when you need two locks?', a: '<ul><li>Take the locks in one <b>fixed order</b>, for example by account id. Then a cycle of waiting threads can’t form.</li><li>Or use <code>tryLock(timeout)</code> on both. On failure, release, wait a random delay, and retry.</li><li>While holding a lock, don’t call code you don’t control, which might take other locks.</li></ul><p>To detect a deadlock, take a thread dump. It prints “Found one Java-level deadlock”. See <a href="concurrency-bugs.html">Concurrency bugs</a>.</p>', lvl: 'core' },
    { q: 'Does <code>synchronized</code> work with virtual threads?', a: '<p>Correctly, yes. But on Java 21–23, a virtual thread that blocks inside <code>synchronized</code> gets stuck to its OS carrier thread (<b>pinned</b>). Blocking here means I/O, <code>sleep</code> or <code>wait</code>. There are only a few carrier threads (one per core by default). So pinning slows everything, and can even deadlock the app. JDK 24 (JEP 491) changed monitors so a virtual thread can unmount while holding or waiting for one. A few rare cases still pin, such as blocking inside native code. On Java 21, use <code>ReentrantLock</code> around blocking calls. Find pinning with the JDK Flight Recorder (JFR) event <code>jdk.VirtualThreadPinned</code>. See <a href="virtual-threads.html">Virtual threads</a>.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Bounded buffer with two Conditions', lang: 'java', code: `final class BoundedBuffer<T> {
    private final Object[] items;
    private int putIdx, takeIdx, count;
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition notFull = lock.newCondition();
    private final Condition notEmpty = lock.newCondition();

    BoundedBuffer(int capacity) { items = new Object[capacity]; }

    void put(T x) throws InterruptedException {
        lock.lockInterruptibly();                   // cancellable while waiting for the lock
        try {
            while (count == items.length) notFull.await();   // releases lock while waiting
            items[putIdx] = x; putIdx = (putIdx + 1) % items.length; count++;
            notEmpty.signal();                      // wake one consumer, never a producer
        } finally { lock.unlock(); }
    }

    @SuppressWarnings("unchecked")
    T take() throws InterruptedException {
        lock.lockInterruptibly();
        try {
            while (count == 0) notEmpty.await();
            T x = (T) items[takeIdx]; items[takeIdx] = null;
            takeIdx = (takeIdx + 1) % items.length; count--;
            notFull.signal();
            return x;
        } finally { lock.unlock(); }
    }
}`, note: 'This is how <code>ArrayBlockingQueue</code> works inside. In real code, use the JDK class.' },
    { title: 'Two locks without deadlock', lang: 'java', code: `// transfer between accounts: always lock the lower id first
void transfer(Account a, Account b, BigDecimal amt) {
    Account first = a.id() < b.id() ? a : b;
    Account second = first == a ? b : a;
    first.lock().lock();
    try {
        second.lock().lock();
        try {
            a.debit(amt);
            b.credit(amt);
        } finally { second.lock().unlock(); }
    } finally { first.lock().unlock(); }
}

// or fail fast instead of waiting forever
boolean tryTransfer(Account a, Account b, BigDecimal amt) throws InterruptedException {
    if (!a.lock().tryLock(50, TimeUnit.MILLISECONDS)) return false;
    try {
        if (!b.lock().tryLock(50, TimeUnit.MILLISECONDS)) return false;
        try { a.debit(amt); b.credit(amt); return true; }
        finally { b.lock().unlock(); }
    } finally { a.lock().unlock(); }
}`, note: 'In a service backed by Postgres, the database row locks are usually the real lock (<code>SELECT … FOR UPDATE</code>, in id order). They work across pods.' },
    { title: 'StampedLock optimistic read', lang: 'java', code: `final class Position {
    private double lat, lon;
    private final StampedLock sl = new StampedLock();

    void move(double dLat, double dLon) {
        long s = sl.writeLock();
        try { lat += dLat; lon += dLon; }
        finally { sl.unlockWrite(s); }
    }

    double distanceTo(double tLat, double tLon) {
        long s = sl.tryOptimisticRead();      // no lock, only a version stamp
        double la = lat, lo = lon;            // copy into locals
        if (!sl.validate(s)) {                // a writer got in: fall back to a real read lock
            s = sl.readLock();
            try { la = lat; lo = lon; }
            finally { sl.unlockRead(s); }
        }
        return haversine(la, lo, tLat, tLon); // use only the validated copies
    }
}`, note: 'Not reentrant, and no Conditions. Don’t act on optimistically read values before <code>validate</code> succeeds. For example, don’t follow them as pointers or use them as array indexes.' },
    { title: 'synchronized · method vs block vs static', lang: 'java', code: `import java.util.*;

public class Main {
    static final int THREADS = 4, PER_THREAD = 100_000;

    static class MethodCounter {                      // lock = this
        private int n;
        synchronized void inc() { n++; }
        synchronized int get()  { return n; }
    }

    static class BlockCounter {                       // lock = a private object
        private final Object lock = new Object();
        private int n;
        void inc() {
            // work that needs no lock could go here, outside the block
            synchronized (lock) { n++; }
        }
        int get() { synchronized (lock) { return n; } }
    }

    static class StaticCounter {                      // lock = StaticCounter.class
        private static int n;
        static synchronized void inc() { n++; }
        static synchronized int get()  { return n; }
    }

    static class MixedCounter {                       // ✗ two different locks, one field
        private static int n;
        static synchronized void incStatic() { n++; }   // locks MixedCounter.class
        synchronized void incInstance()      { n++; }   // locks this
    }

    static void hammer(Runnable inc) throws InterruptedException {
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < THREADS; i++) {
            Thread t = new Thread(() -> { for (int j = 0; j < PER_THREAD; j++) inc.run(); });
            ts.add(t); t.start();
        }
        for (Thread t : ts) t.join();
    }

    public static void main(String[] args) throws Exception {
        MethodCounter m = new MethodCounter();
        hammer(m::inc);
        System.out.println("synchronized method : " + m.get());

        BlockCounter b = new BlockCounter();
        hammer(b::inc);
        System.out.println("synchronized block  : " + b.get());

        hammer(StaticCounter::inc);
        System.out.println("static synchronized : " + StaticCounter.get());

        MixedCounter mixed = new MixedCounter();
        Thread t1 = new Thread(() -> { for (int j = 0; j < 1_000_000; j++) MixedCounter.incStatic(); });
        Thread t2 = new Thread(() -> { for (int j = 0; j < 1_000_000; j++) mixed.incInstance(); });
        t1.start(); t2.start(); t1.join(); t2.join();
        System.out.println("mixed locks lost updates? " + (MixedCounter.n < 2_000_000));
    }
}
// prints:
// synchronized method : 400000
// synchronized block  : 400000
// static synchronized : 400000
// mixed locks lost updates? true      <- usually true on a multi-core machine; it is a race`,
      note: '<ul><li><b>synchronized method</b>: the whole method is one critical section, locked on <code>this</code>.</li><li><b>synchronized block</b> on a private lock: keeps the critical section small, and outside code can’t take your lock.</li><li><b>static synchronized</b>: locks the <code>Class</code> object. Use it for static state.</li></ul>The last case mixes static and instance methods. They use two different locks, so the field is not protected.' },
    { title: 'ReentrantLock · lock, tryLock(timeout), lockInterruptibly', lang: 'java', code: `import java.util.concurrent.*;
import java.util.concurrent.locks.*;

public class Main {
    public static void main(String[] args) throws Exception {
        ReentrantLock lock = new ReentrantLock();

        // 1) reentrant: the owner may lock again; it must unlock as many times
        lock.lock();
        try {
            lock.lock();
            try { System.out.println("1 hold count = " + lock.getHoldCount()); }
            finally { lock.unlock(); }
        } finally { lock.unlock(); }
        System.out.println("1 locked after unlocks? " + lock.isLocked());

        // let a background thread hold the lock for 500 ms
        CountDownLatch held = new CountDownLatch(1);
        Thread holder = new Thread(() -> {
            lock.lock();
            try { held.countDown(); Thread.sleep(500); }
            catch (InterruptedException ignored) { }
            finally { lock.unlock(); }
        });
        holder.start();
        held.await();

        // 2) tryLock(): no waiting at all
        System.out.println("2 tryLock()          = " + lock.tryLock());

        // 3) tryLock(timeout): wait a little, then give up
        long t0 = System.nanoTime();
        boolean got = lock.tryLock(100, TimeUnit.MILLISECONDS);
        System.out.println("3 tryLock(100 ms)    = " + got + " after >= 100 ms: " + ((System.nanoTime() - t0) / 1_000_000 >= 100));

        // 4) lockInterruptibly(): a waiter that can be cancelled
        Thread waiter = new Thread(() -> {
            try {
                lock.lockInterruptibly();
                try { System.out.println("4 waiter got the lock"); } finally { lock.unlock(); }
            } catch (InterruptedException e) {
                System.out.println("4 waiter interrupted while waiting -> gives up cleanly");
            }
        });
        waiter.start();
        Thread.sleep(50);
        waiter.interrupt();
        waiter.join();

        // 5) once the holder is done, tryLock(timeout) succeeds
        boolean later = lock.tryLock(2, TimeUnit.SECONDS);
        try { System.out.println("5 tryLock(2 s)       = " + later); }
        finally { if (later) lock.unlock(); }
        holder.join();
    }
}
// prints:
// 1 hold count = 2
// 1 locked after unlocks? false
// 2 tryLock()          = false
// 3 tryLock(100 ms)    = false after >= 100 ms: true
// 4 waiter interrupted while waiting -> gives up cleanly
// 5 tryLock(2 s)       = true`,
      note: '<ul><li><b>lock()</b> in try/finally: the direct replacement for <code>synchronized</code>. On Java 21–23 it does not pin virtual threads.</li><li><b>tryLock(timeout)</b>: you would rather fail or retry than wait forever, for example to avoid deadlock.</li><li><b>lockInterruptibly()</b>: the wait must be cancellable (shutdown, <code>Future.cancel(true)</code>).</li></ul>' },
    { title: 'ReadWriteLock · a read-mostly cache', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.concurrent.locks.*;

public class Main {
    static class Cache<K, V> {
        private final Map<K, V> map = new HashMap<>();
        private final ReadWriteLock rw = new ReentrantReadWriteLock();
        final AtomicInteger readersInside = new AtomicInteger();
        final AtomicInteger maxReaders = new AtomicInteger();

        V get(K key) {
            rw.readLock().lock();
            try {
                int now = readersInside.incrementAndGet();
                maxReaders.accumulateAndGet(now, Math::max);
                Thread.sleep(100);                        // a slow read, to make overlap visible
                return map.get(key);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt(); return null;
            } finally {
                readersInside.decrementAndGet();
                rw.readLock().unlock();
            }
        }

        int put(K key, V value) {                         // returns readers seen inside
            rw.writeLock().lock();
            try { map.put(key, value); return readersInside.get(); }
            finally { rw.writeLock().unlock(); }
        }
    }

    public static void main(String[] args) throws Exception {
        Cache<String, String> cache = new Cache<>();
        cache.put("currency", "EUR");

        ExecutorService pool = Executors.newFixedThreadPool(4);
        long t0 = System.nanoTime();
        List<Future<String>> reads = new ArrayList<>();
        for (int i = 0; i < 4; i++) reads.add(pool.submit(() -> cache.get("currency")));
        for (Future<String> f : reads) f.get();
        long ms = (System.nanoTime() - t0) / 1_000_000;

        System.out.println("4 reads of 100 ms took < 300 ms: " + (ms < 300));
        System.out.println("readers overlapped (max > 1): " + (cache.maxReaders.get() > 1));

        // writers are exclusive: no reader can be inside while put() runs
        Future<String> r = pool.submit(() -> cache.get("currency"));
        Thread.sleep(20);
        int seen = cache.put("currency", "USD");          // waits for that reader to leave
        System.out.println("reader returned " + r.get() + ", readers inside during write = " + seen);
        System.out.println("now " + cache.get("currency"));
        pool.shutdown();
    }
}
// prints:
// 4 reads of 100 ms took < 300 ms: true
// readers overlapped (max > 1): true
// reader returned EUR, readers inside during write = 0
// now USD`,
      note: 'Fits data that is read far more often than written, where each read takes some time (config, reference data). Readers share the read lock. A writer waits for them to leave, then has the map to itself. For plain key-value caches, <code>ConcurrentHashMap</code> is usually simpler and faster.' },
    { title: 'StampedLock · optimistic read with fallback', lang: 'java', code: `import java.util.concurrent.*;
import java.util.concurrent.locks.*;

public class Main {
    static class Point {
        private double x, y;
        private final StampedLock sl = new StampedLock();
        int fallbacks;                                   // for the demo

        void move(double dx, double dy) {
            long stamp = sl.writeLock();
            try { x += dx; y += dy; } finally { sl.unlockWrite(stamp); }
        }

        double distance(Runnable betweenReadAndValidate) {
            long stamp = sl.tryOptimisticRead();         // no lock, only a version number
            double cx = x, cy = y;                       // copy into locals FIRST
            betweenReadAndValidate.run();                // (demo hook: a writer may sneak in)
            if (!sl.validate(stamp)) {                   // a write happened: our copy may be torn
                fallbacks++;
                stamp = sl.readLock();                   // fall back to a real read lock
                try { cx = x; cy = y; } finally { sl.unlockRead(stamp); }
            }
            return Math.hypot(cx, cy);
        }
    }

    public static void main(String[] args) throws Exception {
        Point p = new Point();
        p.move(3, 4);

        // 1) no writer in between: the optimistic read is valid
        System.out.println("1 distance = " + p.distance(() -> {}) + ", fallbacks = " + p.fallbacks);

        // 2) a write between read and validate: validate() fails, we re-read under a read lock
        double d = p.distance(() -> p.move(3, 4));
        System.out.println("2 distance = " + d + ", fallbacks = " + p.fallbacks);

        // 3) under real concurrency the answer is always consistent
        Point q = new Point();
        ExecutorService pool = Executors.newFixedThreadPool(4);
        Future<?> writer = pool.submit(() -> { for (int i = 0; i < 100_000; i++) q.move(3, 4); });
        boolean allMultiplesOf5 = true;
        for (int i = 0; i < 100_000; i++) {
            double dist = q.distance(() -> {});
            if (Math.abs(dist / 5 - Math.round(dist / 5)) > 1e-9) allMultiplesOf5 = false;
        }
        writer.get();
        System.out.println("3 every read was a consistent (x, y) pair: " + allMultiplesOf5);
        pool.shutdown();
    }
}
// prints:
// 1 distance = 5.0, fallbacks = 0
// 2 distance = 10.0, fallbacks = 1
// 3 every read was a consistent (x, y) pair: true`,
      note: 'Fits tiny, very hot read paths where readers far outnumber writers: coordinates, a price, a config snapshot. The optimistic read takes no lock at all. You must copy the fields into locals, then call <code>validate()</code>. It is not reentrant and has no <code>Condition</code>s, so keep it to small value holders.' },
    { title: 'wait/notify vs Condition · a one-slot mailbox', lang: 'java', code: `import java.util.*;
import java.util.concurrent.locks.*;

public class Main {
    interface Mailbox { void put(int v) throws InterruptedException; int take() throws InterruptedException; }

    // 1) intrinsic monitor: synchronized + wait/notifyAll
    static class MonitorMailbox implements Mailbox {
        private Integer slot;
        public synchronized void put(int v) throws InterruptedException {
            while (slot != null) wait();                 // while, never if: spurious wakeups
            slot = v;
            notifyAll();                                 // wake the taker
        }
        public synchronized int take() throws InterruptedException {
            while (slot == null) wait();
            int v = slot; slot = null;
            notifyAll();                                 // wake the putter
            return v;
        }
    }

    // 2) explicit lock with two Conditions: each side wakes only the other side
    static class ConditionMailbox implements Mailbox {
        private final ReentrantLock lock = new ReentrantLock();
        private final Condition empty = lock.newCondition();
        private final Condition full  = lock.newCondition();
        private Integer slot;
        public void put(int v) throws InterruptedException {
            lock.lock();
            try {
                while (slot != null) empty.await();
                slot = v;
                full.signal();
            } finally { lock.unlock(); }
        }
        public int take() throws InterruptedException {
            lock.lock();
            try {
                while (slot == null) full.await();
                int v = slot; slot = null;
                empty.signal();
                return v;
            } finally { lock.unlock(); }
        }
    }

    static List<Integer> exchange(Mailbox box) throws InterruptedException {
        List<Integer> got = new ArrayList<>();
        Thread producer = new Thread(() -> {
            try { for (int i = 1; i <= 5; i++) box.put(i); } catch (InterruptedException e) { }
        });
        Thread consumer = new Thread(() -> {
            try { for (int i = 1; i <= 5; i++) got.add(box.take()); } catch (InterruptedException e) { }
        });
        producer.start(); consumer.start();
        producer.join(); consumer.join();                // join makes 'got' visible to main
        return got;
    }

    public static void main(String[] args) throws Exception {
        System.out.println("wait/notifyAll : " + exchange(new MonitorMailbox()));
        System.out.println("Condition      : " + exchange(new ConditionMailbox()));
    }
}
// prints:
// wait/notifyAll : [1, 2, 3, 4, 5]
// Condition      : [1, 2, 3, 4, 5]`,
      note: 'Both do the same job: sleep until a condition on shared state becomes true.<ul><li><b>wait/notifyAll</b>: built into every object. Fine for one condition.</li><li><b>Lock + Condition</b>: several wait sets on one lock (“not full” and “not empty”), timed waits, and <code>tryLock</code>.</li></ul>In both, wait in a <code>while</code> loop, and signal while holding the lock.' },
    { title: 'volatile · a stop flag (and two alternatives)', lang: 'java', code: `import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    static volatile boolean running = true;              // ✗ without volatile this may never stop

    public static void main(String[] args) throws Exception {
        // 1) volatile flag
        Thread worker = new Thread(() -> {
            long loops = 0;
            while (running) loops++;
            System.out.println("1 volatile worker stopped");
        });
        worker.start();
        Thread.sleep(100);
        running = false;                                 // the write is visible to the worker
        worker.join(1000);
        System.out.println("1 still alive? " + worker.isAlive());

        // 2) AtomicBoolean: only the first stop() call does the cleanup
        AtomicBoolean stopped = new AtomicBoolean(false);
        Runnable stop = () -> {
            if (stopped.compareAndSet(false, true)) System.out.println("2 cleanup ran once by " + Thread.currentThread().getName());
        };
        Thread a = new Thread(stop, "stopper"); a.start(); a.join();
        stop.run();                                      // second call: no-op

        // 3) a worker blocked in take() never re-checks a flag; interrupt wakes it
        BlockingQueue<String> queue = new LinkedBlockingQueue<>();
        Thread consumer = new Thread(() -> {
            try {
                while (!Thread.currentThread().isInterrupted()) queue.take();
            } catch (InterruptedException e) {
                System.out.println("3 blocked consumer woken by interrupt");
            }
        });
        consumer.start();
        Thread.sleep(100);
        consumer.interrupt();
        consumer.join(1000);
        System.out.println("3 still alive? " + consumer.isAlive());
    }
}
// prints:
// 1 volatile worker stopped
// 1 still alive? false
// 2 cleanup ran once by stopper
// 3 blocked consumer woken by interrupt
// 3 still alive? false`,
      note: '<ul><li><b>volatile boolean</b>: one thread writes, others only read. The simplest stop signal.</li><li><b>AtomicBoolean</b>: you also need compare-and-set (“stop only once”).</li><li><b>interrupt</b>: the worker blocks in <code>sleep</code>, <code>take</code> or <code>wait</code>, and a flag alone won’t wake it.</li></ul>Without <code>volatile</code>, the just-in-time (JIT) compiler may move the read out of the loop. The worker then spins forever.' }
  ]
});
