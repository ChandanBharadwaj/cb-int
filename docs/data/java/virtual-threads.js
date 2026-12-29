IA.register({
  track: 'java',
  slug: 'virtual-threads',
  title: 'Virtual threads (Java 21)',
  tagline: 'A virtual thread is a <b>Java object with a stack</b>. A few real operating-system (OS) threads, the <i>carriers</i>, run it. When it waits on I/O, it steps off its carrier (<b>unmounts</b>). Its stack moves to the heap, and the carrier runs another virtual thread. So waiting is cheap, and one thread per request scales to millions. The catch: in some cases a waiting thread can’t leave its carrier (it is <b>pinned</b>), so the carrier waits too.',
  tldr: {
    problem: 'Classic (platform) threads are costly, because each one is an OS thread. So servers cap them at a few hundred and use async callbacks to scale. You lose simple blocking code. You get long callback chains and stack traces that no longer show the caller. ThreadLocal context is lost when work hops between threads.',
    model: 'The Java Development Kit (JDK) scheduler is a <code>ForkJoinPool</code> (a work-stealing thread pool) with one carrier per core. It puts a ready virtual thread on a carrier (<b>mounts</b> it). When the thread waits on a socket, a lock or <code>sleep</code>, it gives up the carrier (<b>yields</b>). Its frames are copied to the heap, and the carrier is free. When the I/O is ready, the thread is scheduled again, maybe on another carrier. <b>Pinning</b> keeps the carrier blocked while the thread waits. On Java 21–23 that happens when you block inside <code>synchronized</code> or in native code.',
    hook: '“Should I pool virtual threads?” No. They are cheap and made to be created per task. Limit the scarce thing (DB connections, a partner’s rate limit) with a <code>Semaphore</code> or that resource’s own pool.',
    facts: [
      { v: 'Java 21', l: 'virtual threads are final (previewed in 19 and 20). Scoped values became final in 25 (JDK Enhancement Proposal, JEP 506). Structured concurrency is still a <b>preview</b> API in 25 (sixth preview in 26)' },
      { v: '#cores', l: 'carrier threads by default (<code>jdk.virtualThreadScheduler.parallelism</code>). Millions of virtual threads can share them' },
      { v: 'JDK 24', l: 'lets virtual threads unmount inside <code>synchronized</code> (JEP 491), which removes most pinning. Native code and foreign-function calls still pin' }
    ]
  },
  intro: {
    what: 'A classic Java thread wraps an OS thread. An OS handles a few thousand of them comfortably. So a web server keeps a pool of, say, 200. Request 201 has to wait. Most of the time those threads are <b>waiting</b>: for the database, for an HTTP call. A <b>virtual thread</b> is scheduled by the Java Virtual Machine (JVM), not the OS. While it waits, it uses no OS thread, only a bit of heap. So you can have one per request or per task, by the hundred thousand. And you still write plain, step-by-step code that is easy to debug.',
    analogy: { icon: '🧑‍🍳', title: 'Chefs and recipe cards', text: 'Carrier threads are the few chefs in a kitchen. Virtual threads are recipe cards. A chef works on one card until it says “bake for 40 minutes”. The chef doesn’t stand at the oven. They clip the card to the oven door (unmount) and pick up the next card. When the timer rings, any free chef takes that card and carries on. Pinning is a card that says “hold this pan and don’t let go”. The chef can’t leave the stove until the card is done. With only a few chefs, every other card waits.' },
    steps: [
      { t: 'Create one per task', d: 'There is no pool to size. Each task gets a fresh virtual thread.', code: 'try (var ex = Executors.newVirtualThreadPerTaskExecutor()) {\n    for (var id : ids) ex.submit(() -> fetch(id));   // blocking calls are fine\n}   // close() waits for all tasks' },
      { t: 'Write ordinary blocking code', d: 'Database calls through JDBC (Java Database Connectivity), <code>HttpClient.send</code>, <code>Thread.sleep</code> and <code>BlockingQueue.take</code> all work. When they wait, the JDK unmounts the virtual thread instead of blocking the carrier.' },
      { t: 'Avoid pinning on Java 21–23', d: 'Don’t block inside <code>synchronized</code>. Use <code>ReentrantLock</code> instead. Find pinning with JDK Flight Recorder (JFR), the JVM’s built-in event recorder. Its event is <code>jdk.VirtualThreadPinned</code>.', code: 'private final ReentrantLock lock = new ReentrantLock();\nlock.lock();\ntry { return client.call(); } finally { lock.unlock(); }' },
      { t: 'Bound what is actually scarce', d: 'Virtual threads remove the thread limit, not the database’s limit. Keep your connection pools, rate limiters and semaphores.' }
    ],
    terms: [
      ['virtual thread', 'A <code>java.lang.Thread</code> run by the JVM, without its own OS thread. Always a daemon thread: the JVM does not wait for it at exit.'],
      ['carrier thread', 'The real OS-backed (platform) thread that a virtual thread is running on right now.'],
      ['mount / unmount', 'Putting a virtual thread’s stack on a carrier to run it / moving it to the heap when it waits.'],
      ['continuation', 'The JDK object that holds a virtual thread’s frames. It can pause and resume later.'],
      ['pinning', 'A virtual thread blocks but can’t unmount, so its carrier is blocked too.'],
      ['structured concurrency', 'Treating a group of subtasks as one unit, inside a scope. They finish, fail or are cancelled together. The API is <code>StructuredTaskScope</code>: a preview in 21, and still a preview in 25, 26 and 27.']
    ]
  },
  visual: {
    title: 'Watch virtual threads mount, unmount and get pinned',
    caption: 'Pick a scenario and press Play or Step. Two <b>carrier</b> threads run whichever virtual thread is <b>mounted</b>. The others wait in the run queue, or sleep (<b>parked</b>) with their stack on the heap while I/O is pending. In <b>pinning</b>, switch between JDK 21–23 and JDK 24+ behavior. <b>structured concurrency</b> shows a scope that cancels the other subtask when one subtask fails.'
  },
  gotchas: [
    { trap: 'Blocking inside <code>synchronized</code> pins the carrier (Java 21–23)', code: `synchronized (this) {
    return http.send(req, ofString());   // virtual thread can't unmount: carrier blocked
}`, why: 'Before JDK 24, the JVM recorded a monitor’s owner as the carrier thread. So a virtual thread that holds or waits for a <code>synchronized</code> lock can’t leave its carrier. The scheduler doesn’t add carriers to make up for it. With 8 carriers, 8 pinned threads stop every other virtual thread from running.', fix: '<ul><li>Use <code>ReentrantLock</code> around blocking work.</li><li>Keep <code>synchronized</code> blocks short and CPU-only.</li><li>Upgrade libraries that pin (many JDBC drivers and connection pools have fixed it).</li><li>Or move to JDK 24+.</li></ul>' },
    { trap: 'Pooling virtual threads', code: `Executors.newFixedThreadPool(200, Thread.ofVirtual().factory());   // ✗ the worst of both`, why: 'Virtual threads are cheap to create. A pool adds a queue and a cap but saves nothing. It also defeats the point: you are back to an arbitrary limit on how much runs at once.', fix: 'Use <code>Executors.newVirtualThreadPerTaskExecutor()</code>, one thread per task. If you need a limit, it is a limit on a <i>resource</i>. Use a <code>Semaphore</code> for that.' },
    { trap: 'Expecting a speed-up for CPU-bound work', why: 'Virtual threads run on one carrier per core. They make <i>waiting</i> cheap. They don’t add CPU. A CPU-heavy job runs no faster. Long computations can also occupy every carrier, because the scheduler never forces a running thread off (it is not preemptive).', fix: 'Use a fixed-size platform pool, parallel streams or a <code>ForkJoinPool</code> for CPU work. Use virtual threads for tasks that wait on I/O.' },
    { trap: 'Removing the thread cap moves the bottleneck downstream', why: 'With 200 Tomcat threads, at most 200 requests reached the database at once. With virtual threads, 5,000 can. They queue on a 10-connection HikariCP pool and time out. Or they flood a partner API.', fix: '<ul><li>Let the connection pool be the limit, and set <code>connectionTimeout</code>.</li><li>Put semaphores or rate limiters in front of fragile services.</li><li>Load-test after turning on virtual threads.</li></ul>' },
    { trap: 'ThreadLocal caches multiply by a million', code: `static final ThreadLocal<byte[]> BUF = ThreadLocal.withInitial(() -> new byte[64 * 1024]);
// 1 per pooled thread was 200 × 64 KB; 1 per virtual thread is 1,000,000 × 64 KB`, why: 'ThreadLocals work on virtual threads, but each thread gets its own copy. The “one cached object per thread” trick assumed few, long-lived threads.', fix: '<ul><li>Don’t cache costly objects in ThreadLocals.</li><li>Share objects that never change (<code>DateTimeFormatter</code> instead of <code>SimpleDateFormat</code>).</li><li>For request context, use scoped values (preview in 21–24, final in Java 25, JEP 506).</li></ul>' },
    { trap: 'Native calls and some file I/O still hold the carrier', why: 'A virtual thread can’t unmount while native code is on its stack, even on JDK 24+. That covers Java Native Interface (JNI) calls and Foreign Function &amp; Memory (FFM) API calls. Through JDK 25, it also can’t unmount while it waits for another thread to finish initializing a class. JDK 26 fixed the common case. Many file operations block the OS thread. The JDK makes up for it by adding a temporary extra carrier. That works, but costs an extra OS thread each time.', fix: 'Expect less gain for work heavy on files or native code. Watch JFR’s <code>jdk.VirtualThreadPinned</code> events and the carrier count.' }
  ],
  scenarios: [
    { title: 'Throughput collapsed after enabling virtual threads in Spring Boot',
      symptom: 'The team set <code>spring.threads.virtual.enabled=true</code> (Spring Boot 3.2, Java 21). Under load, throughput fell sharply. Some requests hung for seconds, while CPU use stayed low.',
      diagnose: `# record pinning events for 60 s
jcmd <pid> JFR.start duration=60s filename=pin.jfr
jfr print --events jdk.VirtualThreadPinned pin.jfr | head -40
#   duration = 812 ms
#   stackTrace = [ ... java.lang.Object.wait / socketRead ...
#     com.legacy.SoapClient.call(...)   line: 88   ← inside synchronized
# (Java 21–23: -Djdk.tracePinnedThreads=full also prints stacks)`,
      cause: 'An old SOAP (XML web service) client made its HTTP call inside a <code>synchronized</code> method. On Java 21, each call pinned a carrier for the whole network round trip. With 8 carriers, 8 slow calls blocked every virtual thread in the JVM.',
      fix: '<ul><li>Replace <code>synchronized</code> with a <code>ReentrantLock</code>, or drop the lock (the client was thread-safe).</li><li>Upgrade libraries known to pin.</li><li>Or move to JDK 24+, which removes this kind of pinning.</li></ul>',
      fixCode: `private final ReentrantLock lock = new ReentrantLock();

Response call(Request r) {
    lock.lock();                       // parks the virtual thread, doesn't pin
    try { return transport.send(r); }
    finally { lock.unlock(); }
}` },
    { title: '“Connection is not available, request timed out after 30000ms”',
      symptom: 'After the release that turned on virtual threads, HikariCP (the connection pool) threw <code>SQLTransientConnectionException</code> at peak traffic. It throws this when no connection frees up before the timeout. Database CPU hit 100%.',
      diagnose: `# Hikari metrics
hikaricp.connections.active   10 / 10
hikaricp.connections.pending  3,400
# before: Tomcat max 200 threads capped concurrent DB work at 200 → now uncapped`,
      cause: 'The old thread pool had been a limit by accident. With virtual threads, thousands of requests reached the data layer at once and waited for 10 connections. Slow queries pushed the wait past the 30 s timeout.',
      fix: 'Pick the limit on purpose:<ul><li>Keep the connection pool small, because it protects the database.</li><li>Lower <code>connectionTimeout</code> to fail fast.</li><li>Put a semaphore in front of costly endpoints.</li><li>Fix the slow queries the flood exposed.</li></ul>',
      fixCode: `@Component
class ReportGate {
    private final Semaphore permits = new Semaphore(20);     // at most 20 heavy reports at once

    <T> T run(Callable<T> work) throws Exception {
        if (!permits.tryAcquire(2, TimeUnit.SECONDS)) throw new TooBusyException();
        try { return work.call(); } finally { permits.release(); }
    }
}` },
    { title: 'Heap grows by gigabytes in a fan-out batch job',
      symptom: 'A job that starts 500,000 virtual threads runs out of heap, though each task handles a tiny record.',
      diagnose: `jcmd <pid> GC.class_histogram | head
#  num   #instances   #bytes   class name
#    1:     500,214  32.7 GB   [B        ← byte arrays
# heap dump: retained by ThreadLocal$ThreadLocalMap entries of VirtualThread objects`,
      cause: 'A serialization library cached a 64 KB buffer per thread in a <code>ThreadLocal</code>. With a 16-thread pool, that was 16 buffers. With half a million virtual threads, it was half a million buffers.',
      fix: '<ul><li>Limit how many tasks run at once, with a semaphore or with batches.</li><li>Configure the library to use a shared buffer pool.</li><li>Avoid ThreadLocal caching when you create one thread per task.</li></ul>' }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print?', code: `public class Main {
    public static void main(String[] a) {
        Thread vt = Thread.ofVirtual().name("v1").unstarted(() -> { });
        System.out.println(vt.isVirtual() + " " + vt.isDaemon() + " " + vt.getName());
        try {
            vt.setDaemon(false);
        } catch (IllegalArgumentException e) {
            System.out.println("always daemon");
        }
    }
}`, options: ['true false v1', 'true true v1, then always daemon', 'true true v1', 'false true v1, then always daemon'], answer: 1, run: true, expect: 'true true v1\nalways daemon', explain: 'Virtual threads are <b>always daemon threads</b>. The JVM doesn’t wait for them at exit. Calling <code>setDaemon(false)</code> on one throws <code>IllegalArgumentException</code>. Their priority is fixed too. So you wait for them yourself, with <code>join</code> or an executor’s <code>close()</code>.' },
    { kind: 'predict', q: 'Ten thousand tasks, each sleeping 10 ms. What is printed?', code: `import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    public static void main(String[] a) {
        AtomicInteger n = new AtomicInteger();
        try (var ex = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 10_000; i++)
                ex.submit(() -> { Thread.sleep(10); return n.incrementAndGet(); });
        }
        System.out.println(n.get());
    }
}`, options: ['0', 'A number below 10000', '10000', 'OutOfMemoryError: unable to create native thread'], answer: 2, run: true, expect: '10000', explain: '<code>close()</code> (Java 19+) waits for every task. So all 10,000 increments happen before the print: <b>10000</b>. Each sleeping virtual thread is unmounted, so this takes a fraction of a second on a few carriers. 10,000 platform threads would still work on most machines. But they cost far more memory and more OS context switches.' },
    { kind: 'predict', q: 'What is the name of a thread from <code>newVirtualThreadPerTaskExecutor()</code>?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) throws Exception {
        try (var ex = Executors.newVirtualThreadPerTaskExecutor()) {
            Future<String> f = ex.submit(() ->
                "[" + Thread.currentThread().getName() + "] " + Thread.currentThread().isVirtual());
            System.out.println(f.get());
        }
    }
}`, options: ['[pool-1-thread-1] true', '[] true', '[ForkJoinPool-1-worker-1] true', '[virtual-1] false'], answer: 1, run: true, expect: '[] true', explain: 'Virtual threads from that executor have <b>no name</b> (the empty string). Log patterns that print the thread name show nothing. Want names? Pass <code>Thread.ofVirtual().name("worker-", 0).factory()</code> to <code>Executors.newThreadPerTaskExecutor(factory)</code>. The carrier’s name (ForkJoinPool-1-worker-N) shows up only in <code>toString()</code>.' },
    { kind: 'concept', q: 'Java 21, 4 carriers. Four virtual threads each enter a <code>synchronized</code> block and make a 2-second HTTP call inside it. What happens to the 1,000 other runnable virtual threads?', options: ['Nothing; they run on the other carriers', 'They wait: all 4 carriers are pinned for 2 s', 'The scheduler adds 4 carriers to compensate', 'The pinned threads are unmounted after a timeout'], answer: 1, explain: 'On Java 21–23, blocking inside <code>synchronized</code> pins the virtual thread to its carrier. The scheduler doesn’t add carriers to make up for it. With every carrier pinned, no other virtual thread can run for those 2 s. JDK 24 fixed this for <code>synchronized</code> (JEP 491). On 21, use <code>ReentrantLock</code>.' },
    { kind: 'concept', q: 'You enable virtual threads for an image-resizing service that is 95% CPU-bound. Throughput will most likely:', options: ['Increase roughly in proportion to the number of virtual threads', 'Stay about the same', 'Double, because carriers never block', 'Drop to zero because of pinning'], answer: 1, explain: 'Virtual threads share about one carrier per core. They help when threads spend time <b>waiting</b>. CPU work is limited by the number of cores either way. So expect about the same throughput, sometimes a bit worse. Use a fixed platform pool sized to the cores.' },
    { kind: 'concept', q: 'On JDK 24+, which of these can still pin a virtual thread?', options: ['Blocking inside a synchronized method', 'Object.wait() inside synchronized', 'Blocking while a native (JNI) or foreign-function frame is on the stack', 'ReentrantLock.lock() under contention'], answer: 2, explain: 'JDK 24 (JEP 491) made <code>synchronized</code> work with virtual threads. A virtual thread can now unmount while it enters, holds or waits on a monitor. A <b>native frame</b> on the stack (from JNI or a foreign-function call) still prevents unmounting. <code>ReentrantLock</code> never pinned.' },
    { kind: 'concept', q: 'With <code>StructuredTaskScope.ShutdownOnFailure</code> (Java 21 preview), you fork <code>findUser</code> and <code>fetchOrders</code>. <code>fetchOrders</code> throws after 50 ms; <code>findUser</code> would take 2 s. What does <code>scope.join().throwIfFailed()</code> do?', options: ['Waits 2 s for findUser, then throws', 'Shuts the scope down at 50 ms, interrupts findUser, and throws ExecutionException', 'Returns normally; you must check each subtask', 'Throws immediately without stopping findUser'], answer: 1, explain: 'The first failure shuts the scope down. That <b>interrupts</b> the other subtasks. <code>join()</code> returns as soon as the scope shuts down. Closing the scope then waits for those subtasks to finish. <code>throwIfFailed()</code> throws an <code>ExecutionException</code> that wraps the cause. No leftover work outlives the scope. The API changed in later previews. In JDK 25 you write <code>StructuredTaskScope.open()</code>, optionally with a Joiner, and a failed <code>join()</code> throws <code>StructuredTaskScope.FailedException</code>. In JDK 27 (seventh preview, JEP 533) it throws <code>ExecutionException</code> instead.' },
    { kind: 'concept', q: 'A virtual thread calls <code>socket.getInputStream().read()</code> and no data has arrived. What happens under the hood?', options: ['The carrier thread blocks in the kernel read()', 'The read is registered with an I/O poller, the virtual thread parks and unmounts, and the carrier runs another virtual thread', 'The JVM spins until data arrives', 'An exception is thrown because virtual threads can’t block'], answer: 1, explain: 'The JDK puts the socket in non-blocking mode. It asks a watcher, the poller, to report when data arrives. The poller uses the OS readiness API: epoll on Linux, kqueue on macOS, I/O completion ports on Windows. The JDK then parks the virtual thread, which unmounts. When the poller sees data, it wakes the thread. The thread goes onto any free carrier and retries the read.' }
  ],
  interview: [
    { q: 'How are virtual threads implemented?', a: '<p>A virtual thread is a <code>Thread</code> whose code runs inside a JDK object that can pause and resume (a <b>continuation</b>). A scheduler mounts it on a carrier thread. The scheduler is a <code>ForkJoinPool</code> with one thread per core by default. The JDK has adapted its waiting calls: sockets, <code>sleep</code>, and <code>LockSupport.park</code> with everything built on it. When the thread hits one, it <b>yields</b>. Its frames are copied into “stack chunk” objects on the heap, and the carrier is free. Waking puts the thread back in the scheduler’s queue. On resume, the JDK copies frames back to the carrier’s stack as needed.</p>', lvl: 'core' },
    { q: 'What is pinning, and what causes it?', a: '<p>Pinning is when a virtual thread waits but can’t unmount, so its carrier waits too. On Java 21–23 the causes are:</p><ul><li>waiting inside a <code>synchronized</code> block or method, or in <code>Object.wait</code>;</li><li>waiting with native code or a foreign function on the stack.</li></ul><p>Find it with the JDK Flight Recorder (JFR) event <code>jdk.VirtualThreadPinned</code>, recorded for pins over 20 ms by default. On 21–23 you can also use <code>-Djdk.tracePinnedThreads</code>. JDK 24 (JEP 491) removed the <code>synchronized</code> cases.</p>', fu: 'Why is short pinning OK? (A few microseconds of CPU work under a monitor costs almost nothing. Waiting on I/O while pinned is what blocks other threads.)', lvl: 'core' },
    { q: 'When should you not use virtual threads?', a: '<ul><li>CPU-heavy work: no gain. Use a pool sized to the cores.</li><li>Code that waits inside <code>synchronized</code> on Java 21–23, or calls native code a lot.</li><li>Code that relies on ThreadLocal caches of costly objects.</li><li>When you need thread priorities, or a non-daemon thread to keep the JVM alive.</li><li>Reactive code that already works well: a rewrite gains little.</li></ul>', lvl: 'core' },
    { q: 'Virtual threads vs reactive programming (WebFlux, Reactor)?', a: '<p>Both use few OS threads for many waits at once. Reactive does it with non-blocking APIs and chains of operators. Virtual threads let you keep plain, step-by-step blocking code and still scale. You get readable stack traces, normal debugging, and ordinary try/catch/finally. Reactive still has built-in back-pressure (a slow consumer slows the producer down) and streaming operators. For typical request/response services on Java 21+, virtual threads are usually simpler.</p>', lvl: 'deep' },
    { q: 'How do you enable virtual threads in Spring Boot?', a: '<p>Spring Boot 3.2+ (and Boot 4) on Java 21+: set <code>spring.threads.virtual.enabled=true</code>. Tomcat or Jetty then runs each request on a virtual thread. The built-in <code>applicationTaskExecutor</code> (for <code>@Async</code>) and the task scheduler use them too. Your own executor beans don’t change. Virtual threads are daemon threads. So set <code>spring.main.keep-alive=true</code> if nothing else keeps the JVM alive.</p>', lvl: 'core' },
    { q: 'Should you pool virtual threads? How do you limit concurrency?', a: '<p>Don’t pool them. Create one per task. Pools exist to reuse costly threads and to cap how many run. Virtual threads are cheap, so put the cap on the resource instead:</p><ul><li>a <code>Semaphore</code> with N permits around a fragile partner;</li><li>the connection pool for the database;</li><li>a rate limiter for an API with quotas.</li></ul>', lvl: 'core' },
    { q: 'What is structured concurrency?', a: '<p>Subtasks start inside a <b>scope</b> and must finish before the scope closes. Think of a code block, but for concurrent work. A policy decides what to cancel. In Java 21, <code>ShutdownOnFailure</code> cancels the rest on the first failure, and <code>ShutdownOnSuccess</code> takes the first success. Thread dumps show the parent/child tree. The API is <code>StructuredTaskScope</code>, a preview in Java 21 (<code>--enable-preview</code>). It is still a preview in JDK 25 (fifth preview) and 26 (sixth). The API changed: JDK 25 uses <code>StructuredTaskScope.open(Joiner)</code> instead of those subclasses.</p>', lvl: 'deep' },
    { q: 'What are scoped values, and why are they better than ThreadLocal for virtual threads?', a: '<p>A <code>ScopedValue</code> binds a value for the length of one call: <code>ScopedValue.where(USER, u).run(() -&gt; handle())</code>. The callee can read it but can’t change it. The binding ends when the call returns, so nothing leaks to a reused thread. Child threads in a structured scope inherit it without copying. No per-thread map is needed. Preview in Java 21–24, final in JDK 25 (JEP 506).</p>', lvl: 'deep' },
    { q: 'How do you see virtual threads in a thread dump?', a: '<p><code>jstack</code> and <code>jcmd Thread.print</code> show platform threads, carriers included. They don’t show unmounted virtual threads. Use <code>jcmd &lt;pid&gt; Thread.dump_to_file -format=json dump.json</code> (or plain text). It lists virtual threads grouped by executor or scope. JFR has these events:</p><ul><li><code>jdk.VirtualThreadStart</code> and <code>End</code> (off by default);</li><li><code>jdk.VirtualThreadPinned</code>;</li><li><code>jdk.VirtualThreadSubmitFailed</code>.</li></ul>', lvl: 'deep' },
    { q: 'Does a long CPU loop in a virtual thread starve others?', a: '<p>It can. The scheduler never forces a running thread off its carrier. A virtual thread runs until it blocks or finishes. With N carriers, N virtual threads computing for a long time keep everything else waiting. Keep CPU-heavy work on a platform pool, or break it into smaller tasks.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Spring Boot 3.2+ on Java 21', lang: 'yaml', code: `spring:
  threads:
    virtual:
      enabled: true          # Tomcat requests, @Async, @Scheduled on virtual threads
  main:
    keep-alive: true         # virtual threads are daemons; keep the JVM up
  datasource:
    hikari:
      maximum-pool-size: 20  # still the real limit on DB concurrency
      connection-timeout: 2000   # fail fast instead of piling up waiters

# JFR, to catch pinning in staging (Java 21–23):
# JAVA_TOOL_OPTIONS=-XX:StartFlightRecording=settings=profile,filename=app.jfr`, note: 'After turning it on, load-test the systems you call. The old 200-thread pool used to limit their traffic as a side effect.' },
    { title: 'Fan-out with a resource limit', lang: 'java', code: `record Enriched(Customer c, CreditScore s) {}

List<Enriched> enrich(List<Customer> customers) throws InterruptedException {
    Semaphore bureau = new Semaphore(25);                     // partner allows 25 in flight
    try (var ex = Executors.newVirtualThreadPerTaskExecutor()) {
        List<Future<Enriched>> fs = customers.stream()
            .map(c -> ex.submit(() -> {
                bureau.acquire();                             // parks the virtual thread, cheap
                try { return new Enriched(c, creditBureau.score(c.id())); }   // plain blocking call
                finally { bureau.release(); }
            }))
            .toList();
        List<Enriched> out = new ArrayList<>();
        for (var f : fs) {
            try { out.add(f.get()); }
            catch (ExecutionException e) { log.warn("score failed", e.getCause()); }
        }
        return out;
    }   // close() waits for stragglers
}` },
    { title: 'Structured concurrency (Java 21 preview)', lang: 'java', code: `// javac --release 21 --enable-preview …   (API as of JDK 21; reshaped in later previews)
Page load(long userId) throws InterruptedException, ExecutionException {
    try (var scope = new StructuredTaskScope.ShutdownOnFailure()) {
        StructuredTaskScope.Subtask<User> user = scope.fork(() -> users.find(userId));
        StructuredTaskScope.Subtask<List<Order>> orders = scope.fork(() -> orders.recent(userId));

        scope.join()              // wait for both, or for the first failure
             .throwIfFailed();    // a failure cancels (interrupts) the sibling

        return new Page(user.get(), orders.get());
    }                             // no subtask can outlive this block
}`, note: 'Thread dumps in JSON format show the scope as the parent of both subtasks. This is the Java 21 API; JDK 25 replaced <code>ShutdownOnFailure</code> with <code>StructuredTaskScope.open()</code> and Joiners.' },
    { title: '10,000 sleeping tasks · platform pool vs virtual threads', lang: 'java', code: `import java.time.*;
import java.util.concurrent.*;
import java.util.stream.*;

public class Main {
    static final int TASKS = 10_000;

    static long runAll(ExecutorService ex) {
        long t0 = System.nanoTime();
        try (ex) {                                           // close() waits for all tasks (Java 19+)
            IntStream.range(0, TASKS).forEach(i -> ex.submit(() -> {
                Thread.sleep(Duration.ofMillis(100));        // stands in for a blocking I/O call
                return i;
            }));
        }
        return (System.nanoTime() - t0) / 1_000_000;
    }

    public static void main(String[] args) {
        long platform = runAll(Executors.newFixedThreadPool(200));
        long virtual  = runAll(Executors.newVirtualThreadPerTaskExecutor());

        System.out.println("platform pool of 200 : " + bucket(platform) + "  (10,000 / 200 = 50 waves x 100 ms)");
        System.out.println("virtual per task     : " + bucket(virtual));
        System.out.println("virtual at least 5x faster: " + (platform > 5 * virtual));
    }

    static String bucket(long ms) { return ms >= 1_000 ? "~" + Math.round(ms / 1000.0) + " s" : "< 1 s"; }
}
// prints (timings depend on the machine):
// platform pool of 200 : ~5 s  (10,000 / 200 = 50 waves x 100 ms)
// virtual per task     : < 1 s
// virtual at least 5x faster: true`,
      note: 'This is the case virtual threads were built for: many tasks that mostly <i>wait</i> (HTTP, JDBC, sleep). With a 200-thread pool, 10,000 × 100 ms tasks need 50 “waves” (~5 s). With one virtual thread per task they all wait at once (~0.1–0.5 s). For CPU-bound work there is no gain, because the core count does not change.' },
    { title: 'Executors.newVirtualThreadPerTaskExecutor · fan-out and gather', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    record Quote(String supplier, int price) {}

    static Quote fetch(String supplier, int price, long ms) throws InterruptedException {
        Thread.sleep(ms);                                            // blocking is fine here
        return new Quote(supplier, price);
    }

    public static void main(String[] args) throws Exception {
        // 1) submit Callables and gather Futures
        List<Future<Quote>> futures = new ArrayList<>();
        try (ExecutorService ex = Executors.newVirtualThreadPerTaskExecutor()) {
            futures.add(ex.submit(() -> fetch("acme", 120, 300)));
            futures.add(ex.submit(() -> fetch("globex", 95, 100)));
            futures.add(ex.submit(() -> fetch("initech", 110, 200)));
        }                                                            // waits here for all three
        Quote best = futures.stream().map(Future::resultNow)         // Java 19+: no checked exception
                            .min(Comparator.comparingInt(Quote::price)).orElseThrow();
        System.out.println("1 best quote = " + best);

        // 2) what kind of threads are these?
        try (ExecutorService ex = Executors.newVirtualThreadPerTaskExecutor()) {
            Thread t = ex.submit(Thread::currentThread).get();
            System.out.println("2 isVirtual = " + t.isVirtual() + ", isDaemon = " + t.isDaemon() + ", name = '" + t.getName() + "'");
        }

        // 3) invokeAll works as usual
        try (ExecutorService ex = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Callable<Integer>> calls = List.of(() -> 1, () -> 2, () -> 3);
            int sum = 0;
            for (Future<Integer> f : ex.invokeAll(calls)) sum += f.get();
            System.out.println("3 invokeAll sum = " + sum);
        }

        // 4) a failure stays inside its Future; check state() (Java 19+)
        try (ExecutorService ex = Executors.newVirtualThreadPerTaskExecutor()) {
            Future<Integer> bad = ex.submit(() -> { throw new IllegalStateException("supplier down"); });
            while (!bad.isDone()) Thread.sleep(5);
            System.out.println("4 state = " + bad.state() + ", cause = " + bad.exceptionNow().getMessage());
        }
    }
}
// prints:
// 1 best quote = Quote[supplier=globex, price=95]
// 2 isVirtual = true, isDaemon = true, name = ''
// 3 invokeAll sum = 6
// 4 state = FAILED, cause = supplier down`,
      note: 'This is the default way to use virtual threads in application code. It is a familiar <code>ExecutorService</code>, but every <code>submit</code> gets a new virtual thread, so there is no pool to size. Use try-with-resources so the block cannot exit while tasks are still running. Virtual threads are always daemon threads.' },
    { title: 'Thread.ofVirtual() · builders, names and factories', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    public static void main(String[] args) throws Exception {
        // 1) the one-liner
        Thread a = Thread.startVirtualThread(() -> System.out.println("1 startVirtualThread, virtual = " + Thread.currentThread().isVirtual()));
        a.join();

        // 2) builder with a name, started immediately
        Thread b = Thread.ofVirtual().name("importer").start(() -> System.out.println("2 hello from " + Thread.currentThread().getName()));
        b.join();

        // 3) numbered names + unstarted threads
        Thread.Builder builder = Thread.ofVirtual().name("worker-", 0);   // worker-0, worker-1, ...
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < 3; i++) ts.add(builder.unstarted(() -> { }));
        System.out.println("3 state before start = " + ts.get(0).getState());
        for (Thread t : ts) t.start();
        for (Thread t : ts) t.join();
        System.out.println("3 names = " + ts.stream().map(Thread::getName).toList());

        // 4) a ThreadFactory for APIs that take one
        ThreadFactory factory = Thread.ofVirtual().name("vt-", 1).factory();
        try (ExecutorService ex = Executors.newThreadPerTaskExecutor(factory)) {
            System.out.println("4 factory thread = " + ex.submit(() -> Thread.currentThread().getName()).get());
        }

        // 5) the platform builder for comparison
        Thread p = Thread.ofPlatform().name("classic").daemon(false).start(() -> { });
        p.join();
        System.out.println("5 platform: virtual = " + p.isVirtual() + ", name = " + p.getName());
    }
}
// prints:
// 1 startVirtualThread, virtual = true
// 2 hello from importer
// 3 state before start = NEW
// 3 names = [worker-0, worker-1, worker-2]
// 4 factory thread = vt-1
// 5 platform: virtual = false, name = classic`,
      note: 'Use the builder when you manage threads yourself. It gives you names (<code>name("worker-", 0)</code> numbers them), unstarted threads, and a <code>ThreadFactory</code> to plug into other APIs. <code>Thread.startVirtualThread(r)</code> is the one-liner. <code>Thread.ofPlatform()</code> is the same builder for classic threads.' },
    { title: 'Limiting concurrency · Semaphore, not a pool', lang: 'java', code: `import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    static final Semaphore partnerApi = new Semaphore(5);        // partner allows 5 parallel calls
    static final AtomicInteger inFlight = new AtomicInteger(), maxInFlight = new AtomicInteger();

    static String callPartner(int id) throws InterruptedException {
        partnerApi.acquire();                                     // waits (cheaply) when 5 are busy
        try {
            maxInFlight.accumulateAndGet(inFlight.incrementAndGet(), Math::max);
            Thread.sleep(50);                                     // the remote call
            return "ok-" + id;
        } finally {
            inFlight.decrementAndGet();
            partnerApi.release();                                 // always in finally
        }
    }

    public static void main(String[] args) throws Exception {
        // 1) 50 tasks, 50 virtual threads, at most 5 inside the guarded section
        long t0 = System.nanoTime();
        AtomicInteger ok = new AtomicInteger();
        try (ExecutorService ex = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 50; i++) { int id = i; ex.submit(() -> { callPartner(id); ok.incrementAndGet(); return null; }); }
        }
        long ms = (System.nanoTime() - t0) / 1_000_000;
        System.out.println("1 completed = " + ok.get() + ", max in flight = " + maxInFlight.get());
        System.out.println("1 ~10 waves x 50 ms = ~500 ms: " + (ms >= 450 && ms < 1_500));

        // 2) tryAcquire with a timeout: shed load instead of queueing forever
        Semaphore one = new Semaphore(1);
        one.acquire();                                            // someone holds the only permit
        try (ExecutorService ex = Executors.newVirtualThreadPerTaskExecutor()) {
            Future<String> f = ex.submit(() -> one.tryAcquire(100, TimeUnit.MILLISECONDS) ? "got permit" : "busy, returned 503");
            System.out.println("2 " + f.get());
        }
        one.release();
    }
}
// prints:
// 1 completed = 50, max in flight = 5
// 1 ~10 waves x 50 ms = ~500 ms: true
// 2 busy, returned 503`,
      note: 'Virtual threads remove the thread limit. Your database pool, a partner API or a rate limit still has one. Guard the <i>resource</i> with a <code>Semaphore</code> sized to it, and keep one virtual thread per task. Pooling virtual threads to get a limit is an anti-pattern.' }
  ]
});
