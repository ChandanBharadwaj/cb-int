IA.register({
  track: 'java',
  slug: 'threads-executors',
  title: 'Threads & executors',
  tagline: 'A <code>ThreadPoolExecutor</code> is <b>a queue in front of a set of worker threads</b>, plus a rule for what to do when both are full. For each new task it tries, in order: <i>core threads → queue → extra threads → reject</i>. Most pool bugs come from that order, from a queue with no size limit, or from a shutdown nobody waited for.',
  tldr: {
    problem: 'Thread pools rarely fail loudly. A queue with no limit hides the backlog until requests get very slow. A <code>Future</code> nobody reads hides the errors. A pool never grows past its core size. Or running tasks are lost when the pod stops.',
    model: '<code>execute(task)</code> works in four steps. Fewer than <b>core</b> threads? Start one. Else <b>offer</b> the task to the queue. If the queue refuses, start an extra thread, up to <b>max</b>. Else call the <b>RejectedExecutionHandler</b>. Workers loop on <code>queue.take()</code>. Threads above core exit after <code>keepAliveTime</code> with no work.',
    hook: '“I set core 10 and max 100. Why do I never see more than 10 threads?” The queue has no size limit. <code>offer()</code> always succeeds, so step 3 (grow to max) never runs.',
    facts: [
      { v: 'core → queue → max', l: 'the order <code>execute()</code> tries. Extra threads start only when the queue is <b>full</b>' },
      { v: '6', l: 'thread states in <code>Thread.State</code>: NEW, RUNNABLE, BLOCKED, WAITING, TIMED_WAITING, TERMINATED' },
      { v: 'Java 19', l: '<code>ExecutorService</code> became <code>AutoCloseable</code>. <code>close()</code> calls <code>shutdown()</code> and waits for running and queued tasks to finish' }
    ]
  },
  intro: {
    what: 'A <b>thread</b> runs code on its own, side by side with other threads. Creating one is costly: each Java thread is an operating-system (OS) thread with its own stack. So servers keep a set of ready threads (a <b>pool</b>) and hand them small jobs. An <b>executor</b> is that pool plus a <b>queue</b> of waiting jobs. You submit a task, and a free worker picks it up. When all workers are busy, tasks wait in the queue. When the queue is full too, the executor must reject the task.',
    analogy: { icon: '🍳', title: 'A restaurant kitchen', text: 'The core cooks are always on shift. Orders that arrive while they are busy go on the ticket rail (the queue). If the rail fills up, the manager calls in extra cooks, up to a maximum. The extras go home after a quiet spell (keepAlive). If the rail is full and every cook is in, the host turns guests away. Or the host asks guests to cook the meal themselves (CallerRunsPolicy).' },
    steps: [
      { t: 'Never create a thread per request by hand', d: 'Use an <code>ExecutorService</code>. It reuses threads, caps how many run at once, and gives you one place to shut down.', code: 'ExecutorService pool = Executors.newFixedThreadPool(8);\nFuture<Report> f = pool.submit(() -> buildReport(id));\nReport r = f.get(5, TimeUnit.SECONDS);' },
      { t: 'Know the five settings', d: 'Core size, max size, keepAlive, the queue (with or without a size limit) and the rejection policy. The <code>Executors</code> factory methods pick these for you, sometimes badly.' },
      { t: 'Decide what “full” means', d: 'Give the queue a limit and pick a rejection policy. Then overload becomes a visible error, or it slows the sender down (<i>back-pressure</i>). Without a limit, memory use and wait times grow until the process runs out of memory.' },
      { t: 'Shut it down', d: 'Pool threads keep the Java Virtual Machine (JVM) alive. A forgotten pool stops your app from exiting after <code>main</code> returns. Call <code>shutdown()</code>, then <code>awaitTermination()</code>. On Java 19+, use try-with-resources.' }
    ],
    terms: [
      ['platform thread', 'A Java thread that runs on its own OS thread. Costly to create. It has a fixed-size stack, often 1 MB on 64-bit Linux.'],
      ['corePoolSize', 'The number of threads the pool keeps even when idle (unless you call <code>allowCoreThreadTimeOut(true)</code>).'],
      ['maximumPoolSize', 'The most threads the pool may have. The pool grows past core only when the queue refuses a task.'],
      ['work queue', 'Where tasks wait for a worker. <code>ArrayBlockingQueue</code> has a size limit. <code>LinkedBlockingQueue</code> has none by default. <code>SynchronousQueue</code> holds nothing: it only hands a task to a waiting thread.'],
      ['rejection policy', 'What happens when the pool is full or shut down: Abort (throw), CallerRuns, Discard, DiscardOldest.'],
      ['Future', 'A handle to a submitted task’s result or exception: <code>get()</code>, <code>cancel()</code>, <code>isDone()</code>.']
    ]
  },
  visual: {
    title: 'Watch tasks hit core threads, the queue, extra threads and the rejection policy',
    caption: 'Pick a scenario. In <b>bounded pool</b>, also pick a rejection policy. Then press Play or Step. Eight long tasks arrive at <code>ThreadPoolExecutor(core 2, max 4, ArrayBlockingQueue(2))</code>. <b>fixed pool trap</b> shows why a queue with no limit never lets the pool reach max. The two shutdown scenarios compare <code>shutdown()</code> and <code>shutdownNow()</code>. <b>thread lifecycle</b> walks one thread through every <code>Thread.State</code>.'
  },
  gotchas: [
    { trap: 'Max pool size does nothing with an unbounded queue', code: `new ThreadPoolExecutor(10, 100, 60, SECONDS,
    new LinkedBlockingQueue<>());      // capacity Integer.MAX_VALUE
// never more than 10 threads; the queue absorbs everything`, why: '<code>execute()</code> adds threads above core only when <code>queue.offer()</code> fails. A queue with no limit never refuses. So the pool stays at core size while the backlog keeps growing.', fix: '<ul><li>Use an <code>ArrayBlockingQueue</code> sized for the wait you can accept.</li><li>Set an explicit rejection policy.</li><li>Want “add threads first, then queue”? Set core = max and call <code>allowCoreThreadTimeOut(true)</code>.</li></ul>' },
    { trap: '<code>Executors.newFixedThreadPool</code> and <code>newCachedThreadPool</code> have hidden extremes', why: '<b>Fixed</b>: core = max = n, with an <b>unbounded</b> <code>LinkedBlockingQueue</code>. Overload turns into memory use and latency. <b>Cached</b>: core 0, max <code>Integer.MAX_VALUE</code>, a <code>SynchronousQueue</code> and a 60 s keepAlive. Overload turns into <b>thousands of threads</b>. The OS may then refuse with <code>OutOfMemoryError: unable to create native thread</code>.', fix: 'In services, build the <code>ThreadPoolExecutor</code> yourself, or use a Spring <code>ThreadPoolTaskExecutor</code>. Give it:<ul><li>a queue limit and a max size,</li><li>a <code>ThreadFactory</code> that names threads,</li><li>a rejection policy.</li></ul>' },
    { trap: '<code>submit()</code> swallows exceptions', code: `pool.submit(() -> { throw new IllegalStateException("boom"); });
// nothing logged, ever, unless someone calls future.get()`, why: '<code>submit</code> wraps the task in a <code>FutureTask</code>. The <code>FutureTask</code> catches the exception and stores it in the Future. <code>execute</code> lets the exception escape instead. The thread’s default handler prints it, and the pool replaces the dead worker.', fix: '<ul><li>Call <code>get()</code>, or use a CompletableFuture with <code>exceptionally</code>.</li><li>Or catch and log inside the task, or override <code>afterExecute</code>.</li><li>For work you never wait on, use <code>execute</code>, so failures at least get printed.</li></ul>' },
    { trap: 'A periodic task silently stops after one exception', code: `scheduler.scheduleAtFixedRate(this::syncPrices, 0, 1, MINUTES);
// one NullPointerException in syncPrices → no more runs, no log line`, why: 'If one run throws, the <code>ScheduledExecutorService</code> cancels all later runs. The exception sits in the returned <code>ScheduledFuture</code>, which nobody reads.', fix: 'Wrap the body in <code>try { … } catch (Exception e) { log.error(…); }</code>. Or use Spring <code>@Scheduled</code>: it logs the error and keeps the schedule.' },
    { trap: 'Tasks that wait for other tasks in the same pool', code: `Future<A> a = pool.submit(this::loadA);
return pool.submit(() -> combine(a.get(), loadB())).get();   // all workers can end up waiting`, why: 'Say every worker waits in <code>get()</code> for a task that is still in the queue. No worker is free to run that task, so nothing moves. This is a <b>thread-starvation deadlock</b>. It shows up only under load, when every worker is busy.', fix: '<ul><li>Don’t wait on work submitted to the same pool.</li><li>Use one pool per stage, or chain CompletableFutures.</li><li>Or use virtual threads (Java 21+), which have no fixed worker count.</li></ul>' },
    { trap: 'No graceful shutdown on SIGTERM', why: 'Kubernetes stops a pod by sending SIGTERM (the “please terminate” signal). The JVM then runs its shutdown hooks and exits. Every thread still running dies mid-task, daemon or not. Tasks still in the queue are lost. If a hook waits too long, Kubernetes sends SIGKILL after <code>terminationGracePeriodSeconds</code>.', fix: '<ul><li>Call <code>shutdown()</code>, then <code>awaitTermination(timeout)</code>, then <code>shutdownNow()</code>.</li><li>In Spring Boot, set <code>spring.task.execution.shutdown.await-termination=true</code> and <code>await-termination-period</code>.</li><li>Keep that period shorter than the grace period.</li></ul>' },
    { trap: 'Ignoring <code>InterruptedException</code>', code: `try { Thread.sleep(1000); } catch (InterruptedException e) { }   // flag cleared, lost`, why: 'Interruption is how <code>shutdownNow()</code> and <code>Future.cancel(true)</code> ask a task to stop. Throwing <code>InterruptedException</code> clears the thread’s interrupt flag. If you then ignore the exception, the stop request is lost. The task keeps running, and the pool never terminates.', fix: 'Rethrow it. Or set the flag again with <code>Thread.currentThread().interrupt()</code> and return. In long CPU loops, check <code>Thread.interrupted()</code>.' }
  ],
  scenarios: [
    { title: 'p99 latency climbs from 80 ms to 40 s during a partner outage',
      symptom: 'A partner API slows to 30 s per call. Within minutes, every request that uses it takes tens of seconds (99th-percentile latency, p99, hits 40 s). Heap use climbs until the service is killed for lack of memory. The thread count stays flat at 20.',
      diagnose: `// metrics from the executor
pool.getPoolSize()        // 20
pool.getActiveCount()     // 20
pool.getQueue().size()    // 184,000 and growing

// the bean
Executors.newFixedThreadPool(20)   // LinkedBlockingQueue, unbounded`,
      cause: 'All 20 workers are stuck waiting on the slow partner. New tasks pile up in the queue, and each one holds its request data in memory. Memory grows, and each task waits behind all the earlier ones.',
      fix: '<ul><li>Limit the queue. Reject early with a clear error, or return HTTP 503.</li><li>Put a timeout on the partner call, so no worker is held for 30 s.</li><li>Export pool metrics (Micrometer’s <code>ExecutorServiceMetrics</code>) and alert on queue length.</li></ul>',
      fixCode: `ThreadPoolExecutor partnerPool = new ThreadPoolExecutor(
    20, 20, 0, TimeUnit.SECONDS,
    new ArrayBlockingQueue<>(200),                       // ~200 × avg latency is the worst wait
    Thread.ofPlatform().name("partner-", 0).factory(),   // Java 21 builder
    new ThreadPoolExecutor.AbortPolicy());               // caller maps RejectedExecutionException → 503` },
    { title: 'Nightly price sync “runs” but prices are three days old',
      symptom: 'Health checks are green, and the scheduler bean is alive. But the price table hasn’t changed since Monday. The logs show no errors.',
      diagnose: `jcmd <pid> Thread.print | grep -A3 price-sync
# "price-sync-1" WAITING (parking) ... DelayedWorkQueue.take
# the thread is idle: no run is scheduled any more`,
      cause: 'The job used <code>scheduleAtFixedRate</code>. On Monday, one run hit a <code>NullPointerException</code> on an empty response. The executor stored the exception in the <code>ScheduledFuture</code> and cancelled every later run.',
      fix: 'Catch and log inside the scheduled code, so one bad run doesn’t cancel the schedule. Add a “last successful sync” metric, and alert when it gets too old.',
      fixCode: `scheduler.scheduleAtFixedRate(() -> {
    try {
        syncPrices();
        lastSuccess.set(Instant.now());
    } catch (Exception e) {
        log.error("price sync failed; will retry next tick", e);
    }
}, 0, 1, TimeUnit.MINUTES);` },
    { title: 'Orders accepted, then lost on every deploy',
      symptom: 'After each rolling deploy, the API has “accepted” a few orders whose confirmation emails never go out.',
      diagnose: `// the email step runs on @Async with the default Boot executor
// pod logs end with:
//   Commencing graceful shutdown. Waiting for active requests to complete
//   ... JVM exits 2 s later; no "email sent" for the last tasks`,
      cause: 'The HTTP layer shut down cleanly, but the task executor didn’t wait. Queued and running <code>@Async</code> tasks were dropped when the app closed. The work existed only in memory.',
      fix: 'Make the executor wait on shutdown. For work that must not be lost, write it to an outbox table in the same database transaction as the order. A separate process then sends it from there.',
      fixCode: `# application.yml (Spring Boot 3.x)
spring:
  lifecycle:
    timeout-per-shutdown-phase: 25s
  task:
    execution:
      shutdown:
        await-termination: true
        await-termination-period: 20s`, fixLang: 'yaml' },
    { title: 'Service freezes only at peak traffic',
      symptom: 'Under peak load the service stops responding completely. CPU use drops to almost zero. A restart fixes it until the next peak.',
      diagnose: `jcmd <pid> Thread.print
# "report-7" WAITING (parking)
#   at java.util.concurrent.FutureTask.get(...)
#   at ReportService.lambda$build$2(ReportService.java:58)
# ... all 16 "report-*" threads are in FutureTask.get`,
      cause: 'Each report task sent sub-tasks to the <b>same</b> 16-thread pool and waited for them. At peak, all 16 workers were parent tasks. Each waited for child tasks stuck in the queue, with no free worker to run them. That is a thread-starvation deadlock.',
      fix: '<ul><li>Chain steps instead of waiting: <code>CompletableFuture.supplyAsync(…, ioPool).thenCombine(…)</code>.</li><li>Or give sub-tasks their own pool.</li><li>Or, on Java 21+, run each request on a virtual thread, so waiting holds no pool slot.</li></ul>' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Core 1, max 1, a queue of capacity 1, default AbortPolicy. The first task blocks until the gate opens. What does this print?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) throws Exception {
        CountDownLatch gate = new CountDownLatch(1);
        ThreadPoolExecutor ex = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS,
                new ArrayBlockingQueue<>(1));
        for (int i = 1; i <= 3; i++) {
            int id = i;
            try {
                ex.execute(() -> {
                    try { gate.await(); } catch (InterruptedException e) { }
                    System.out.println("ran " + id);
                });
                System.out.println("accepted " + id);
            } catch (RejectedExecutionException e) {
                System.out.println("rejected " + id);
            }
        }
        gate.countDown();
        ex.shutdown();
        ex.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println("done");
    }
}`, options: ['accepted 1, accepted 2, accepted 3, ran 1, ran 2, ran 3, done', 'accepted 1, accepted 2, rejected 3, ran 1, ran 2, done', 'accepted 1, rejected 2, rejected 3, ran 1, done', 'accepted 1, accepted 2, rejected 3, done'], answer: 1, run: true, expect: 'accepted 1\naccepted 2\nrejected 3\nran 1\nran 2\ndone', explain: 'Task 1 starts the only worker and blocks on the gate. Task 2 fills the queue (capacity 1). For task 3, the queue is full and the pool is at max. So <b>AbortPolicy</b> throws <code>RejectedExecutionException</code> to the caller. After the gate opens, the single worker runs task 1, then task 2. <code>shutdown()</code> still lets queued tasks finish.' },
    { kind: 'predict', q: 'Same full pool, but with <code>CallerRunsPolicy</code>. Task 3 doesn’t wait on the gate. It prints the thread it runs on. Output?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) throws Exception {
        CountDownLatch gate = new CountDownLatch(1);
        ThreadPoolExecutor ex = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS,
                new ArrayBlockingQueue<>(1), new ThreadPoolExecutor.CallerRunsPolicy());
        Runnable blocker = () -> { try { gate.await(); } catch (InterruptedException e) { } };
        ex.execute(blocker);
        ex.execute(blocker);
        ex.execute(() -> System.out.println("task 3 on " + Thread.currentThread().getName()));
        System.out.println("submitted");
        gate.countDown();
        ex.shutdown();
    }
}`, options: ['task 3 on pool-1-thread-1, then submitted', 'submitted, then task 3 on pool-1-thread-1', 'task 3 on main, then submitted', 'RejectedExecutionException'], answer: 2, run: true, expect: 'task 3 on main\nsubmitted', explain: 'The pool is full. So <code>CallerRunsPolicy</code> runs task 3 <b>on the thread that submitted it</b> (main), before <code>execute</code> returns. That slows the sender: while it runs the task, it can’t submit more. Had task 3 been a blocker, main would wait on the gate that only main can open. The program would hang.' },
    { kind: 'predict', q: 'Core size 3. Each task is submitted and finished (<code>get()</code>) before the next. How many threads does the pool hold at the end?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) throws Exception {
        ThreadPoolExecutor ex = new ThreadPoolExecutor(3, 3, 0, TimeUnit.SECONDS,
                new LinkedBlockingQueue<>());
        for (int i = 0; i < 3; i++) ex.submit(() -> 42).get();
        System.out.println(ex.getPoolSize());
        ex.shutdown();
    }
}`, options: ['1', '2', '3', '0'], answer: 2, run: true, expect: '3', explain: 'While <code>poolSize &lt; corePoolSize</code>, <code>execute</code> starts a <b>new</b> thread for each task, even if other workers are idle. Three submissions create three core threads. Call <code>prestartAllCoreThreads()</code> to create them up front.' },
    { kind: 'predict', q: 'What does this print (stdout)?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) throws Exception {
        ExecutorService ex = Executors.newSingleThreadExecutor();
        Future<?> f = ex.submit(() -> { throw new IllegalStateException("boom"); });
        ex.shutdown();
        ex.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println("done=" + f.isDone());
        try {
            f.get();
        } catch (ExecutionException e) {
            System.out.println("cause=" + e.getCause().getMessage());
        }
    }
}`, options: ['A stack trace, then done=true', 'done=false', 'done=true, then cause=boom', 'done=true only'], answer: 2, run: true, expect: 'done=true\ncause=boom', explain: 'A task that throws still counts as “done”. <code>submit</code> stores the exception in the Future and prints nothing. <code>get()</code> rethrows it, wrapped in an <code>ExecutionException</code>. Without <code>get()</code>, the failure leaves no trace.' },
    { kind: 'predict', q: 'What does this print?', code: `public class Main {
    public static void main(String[] a) throws Exception {
        Thread t = new Thread(() -> { });
        System.out.println(t.getState());
        t.start();
        t.join();
        System.out.println(t.getState());
        try {
            t.start();
        } catch (IllegalThreadStateException e) {
            System.out.println("no restart");
        }
    }
}`, options: ['NEW, TERMINATED, no restart', 'NEW, RUNNABLE, no restart', 'RUNNABLE, TERMINATED, (runs again)', 'NEW, TERMINATED, (runs again)'], answer: 0, run: true, expect: 'NEW\nTERMINATED\nno restart', explain: 'Before <code>start()</code>, a thread is <b>NEW</b>. <code>join()</code> waits until it has finished, so then it is <b>TERMINATED</b>. A thread can be started only once. The second <code>start()</code> throws <code>IllegalThreadStateException</code>. That is one reason pools reuse a worker by looping, not by restarting it.' },
    { kind: 'concept', q: '<code>new ThreadPoolExecutor(2, 10, 60, SECONDS, new LinkedBlockingQueue&lt;&gt;())</code> receives 1,000 slow tasks at once. What is the largest pool size?', options: ['10', '2', '1,000', 'It depends on CPU count'], answer: 1, explain: 'The queue has no limit and accepts every task. So the “grow to max” step never runs. The pool has <b>2</b> threads and 998 queued tasks. Max matters only when the queue can refuse.' },
    { kind: 'concept', q: 'You call <code>shutdownNow()</code>. A running task is in a tight CPU loop that never checks interruption. What happens?', options: ['The JVM kills the thread', 'The task keeps running; awaitTermination may time out', 'The task gets an InterruptedException at the next bytecode', 'shutdownNow blocks until the task completes'], answer: 1, explain: '<code>shutdownNow()</code> empties the queue, returns those tasks, and <b>interrupts</b> the workers. An interrupt is only a request. It sets a flag and wakes threads blocked in <code>sleep</code>, <code>wait</code>, <code>join</code> or interruptible input/output (I/O). A loop that never checks <code>Thread.interrupted()</code> keeps running. There is no safe way to kill a thread: <code>Thread.stop</code> throws <code>UnsupportedOperationException</code> on Java 20–25, and Java 26 removed it.' },
    { kind: 'concept', q: 'A service on a 4-CPU container calls a database. Each request spends about 10 ms on CPU and 90 ms waiting on I/O. Roughly what pool size keeps the CPUs busy?', options: ['4', '5', '40', '400'], answer: 2, explain: 'Rule of thumb: threads ≈ cores × (1 + wait / compute) = 4 × (1 + 90/10) = <b>40</b>. Then check what the systems behind you can take: 40 threads may need 40 database connections. Little’s law gives the same answer: work in flight = throughput × latency.' }
  ],
  interview: [
    { q: 'Walk me through what <code>ThreadPoolExecutor.execute()</code> does.', a: '<ol><li>Fewer than <code>corePoolSize</code> threads running? Start a new worker with this task as its first job.</li><li>Otherwise call <code>workQueue.offer(task)</code>. If that succeeds, check again that the pool is still running and has a worker.</li><li>If the queue refuses, start an extra worker, up to <code>maximumPoolSize</code>.</li><li>If that fails too, or the pool is shut down, call the <code>RejectedExecutionHandler</code>.</li></ol><p>Workers loop. Each runs its first task, then calls <code>take()</code> on the queue. Above core size, it calls <code>poll(keepAlive)</code> instead.</p>', fu: 'Why does a new extra thread run the incoming task, not the oldest queued one? (The thread is created with that task as its first job. So when the pool is full, new tasks can jump the queue.)', lvl: 'core' },
    { q: 'Compare the built-in rejection policies.', a: '<ul><li><b>AbortPolicy</b> (default): throws <code>RejectedExecutionException</code>. You see the failure, and the caller decides what to do.</li><li><b>CallerRunsPolicy</b>: runs the task on the thread that submitted it. That slows the sender, but it can stall a request thread or an event loop. If the pool is shut down, it drops the task.</li><li><b>DiscardPolicy</b>: drops the task without a word. Use it only for optional work, and count drops in a metric.</li><li><b>DiscardOldestPolicy</b>: drops the oldest queued task and retries. Risky with priority queues, where the “oldest” is the head of the queue.</li></ul>', lvl: 'core' },
    { q: 'How do you size a thread pool?', a: '<ul><li><b>CPU-heavy work</b>: about one thread per core. <code>Runtime.availableProcessors()</code> respects container CPU limits since JDK 10 and 8u191.</li><li><b>I/O-heavy work</b>: start at cores × (1 + wait/compute), then measure.</li><li><b>Cap</b> it at what the systems behind you can take: database pool size, partner rate limits.</li><li><b>Queue</b>: size it from the wait you accept. Queue length × task time = extra wait.</li></ul><p>Little’s law says tasks in flight = throughput × latency.</p>', fu: 'What changes with virtual threads? (For blocking I/O, you stop sizing a pool. You limit the scarce resource instead, with a Semaphore or the connection pool.)', lvl: 'core' },
    { q: 'What is the difference between <code>shutdown()</code>, <code>shutdownNow()</code> and <code>awaitTermination()</code>?', a: '<ul><li><code>shutdown()</code> stops taking new tasks. Running and queued tasks still finish. It returns at once.</li><li><code>shutdownNow()</code> also empties the queue, returns the tasks that never started, and interrupts running workers.</li><li><code>awaitTermination(t)</code> waits until all tasks finish or the time runs out.</li></ul><p>The usual pattern: <code>shutdown()</code>, <code>awaitTermination</code>, then <code>shutdownNow()</code> and a second wait. On Java 19+, <code>close()</code> does shutdown plus a wait with no timeout.</p>', lvl: 'core' },
    { q: 'What are the thread states, and which one is a thread in when it waits on a ReentrantLock?', a: '<p>NEW, RUNNABLE, BLOCKED, WAITING, TIMED_WAITING, TERMINATED. <b>BLOCKED</b> is only for entering a <code>synchronized</code> block, or re-entering one after <code>wait</code>. A thread waiting on a <code>ReentrantLock</code>, a latch or a queue is put to sleep with <code>LockSupport.park</code>. So it shows as <b>WAITING</b>, or TIMED_WAITING with a timeout. A thread stuck in a native socket read shows as <b>RUNNABLE</b>.</p>', fu: 'Why does that matter in a thread dump? (A pool full of RUNNABLE threads in a socket read (<code>SocketDispatcher.read0</code>, or <code>socketRead0</code> before JDK 13) is waiting on the network, not burning CPU.)', lvl: 'deep' },
    { q: '<code>execute</code> vs <code>submit</code>: what happens to an exception?', a: '<ul><li><code>execute(Runnable)</code>: the exception escapes <code>run()</code>. The worker dies, and the pool replaces it. The thread’s <code>UncaughtExceptionHandler</code> prints the exception.</li><li><code>submit</code>: the task is wrapped in a <code>FutureTask</code>, which catches and stores the error. You see it only through <code>Future.get()</code>, as an <code>ExecutionException</code>.</li></ul><p><code>afterExecute(r, t)</code> receives <code>t</code> only for <code>execute</code>. For <code>submit</code>, check the Future.</p>', lvl: 'core' },
    { q: 'What does keepAliveTime do, and can core threads time out?', a: '<p>A worker above <code>corePoolSize</code> waits for work with <code>queue.poll(keepAliveTime)</code>. If that returns null, the worker exits. Threads carry no “core” label. While the count is above core, whichever thread times out first leaves. <code>allowCoreThreadTimeOut(true)</code> applies the timeout to all threads. Then an idle pool can shrink to zero.</p>', lvl: 'deep' },
    { q: 'Why is <code>newCachedThreadPool</code> risky in a service?', a: '<p>It uses a <code>SynchronousQueue</code>, which holds nothing and only hands tasks to a waiting thread. Max is <code>Integer.MAX_VALUE</code>. So every task that finds no idle thread creates a new one. A burst of traffic or a slow dependency then means thousands of threads, each with its own stack. Either the OS refuses (<code>OutOfMemoryError: unable to create native thread</code>), or the machine slows to a crawl from context switching.</p>', lvl: 'core' },
    { q: 'How does Spring Boot configure <code>@Async</code> executors?', a: '<p>Boot auto-configures an <code>applicationTaskExecutor</code>. It is a <code>ThreadPoolTaskExecutor</code> with core size 8 and a queue with no limit (<code>spring.task.execution.pool.*</code>). So, like a fixed pool, it never grows past 8 threads unless you set <code>queue-capacity</code>. With <code>spring.threads.virtual.enabled=true</code> (Boot 3.2+ on Java 21+), it uses a <code>SimpleAsyncTaskExecutor</code> on virtual threads instead. Give each workload its own executor bean, so one workload can’t starve another.</p>', fu: 'What happens to @Async methods called from the same class? (They run synchronously: the call bypasses the Spring proxy.)', lvl: 'deep' },
    { q: 'How do you stop a running task?', a: '<p>You ask it to stop, and the task must cooperate.</p><ul><li>Interrupt it, with <code>future.cancel(true)</code> or <code>shutdownNow()</code>.</li><li>Blocking calls like <code>sleep</code>, <code>wait</code> and <code>BlockingQueue.take</code> then throw <code>InterruptedException</code>.</li><li>CPU loops must check <code>Thread.currentThread().isInterrupted()</code> themselves.</li><li>Catch <code>InterruptedException</code> only to clean up. Then set the flag again, or rethrow.</li></ul><p><code>Thread.stop()</code> could leave shared data half-changed. On Java 20–25 it always throws <code>UnsupportedOperationException</code>. Java 26 removed it, so old binaries that call it get <code>NoSuchMethodError</code>.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'A production ThreadPoolExecutor', lang: 'java', code: `ThreadPoolExecutor pool = new ThreadPoolExecutor(
        16,                                   // core: steady-state concurrency
        32,                                   // max: only used when the queue is full
        30, TimeUnit.SECONDS,                 // keepAlive for threads above core
        new ArrayBlockingQueue<>(500),        // bounded: overload becomes visible
        Thread.ofPlatform().name("pricing-", 0).daemon(false).factory(),   // Java 21 builder
        new ThreadPoolExecutor.CallerRunsPolicy()) {   // back-pressure to the producer

    @Override protected void afterExecute(Runnable r, Throwable t) {
        super.afterExecute(r, t);
        if (t != null) log.error("task failed", t);   // only set for execute(), not submit()
    }
};

// expose it: Micrometer binds pool size, active, queued, completed
ExecutorServiceMetrics.monitor(meterRegistry, pool, "pricing");`, note: 'Use CallerRuns only when slowing the sender is acceptable, like a batch reader. Never use it on a Netty event loop, which serves many connections from one thread. There, use AbortPolicy and return HTTP 503.' },
    { title: 'Spring @Async with a dedicated executor', lang: 'java', code: `@Configuration
@EnableAsync
class AsyncConfig {
    @Bean(name = "mailExecutor")
    ThreadPoolTaskExecutor mailExecutor() {
        ThreadPoolTaskExecutor ex = new ThreadPoolTaskExecutor();
        ex.setCorePoolSize(4);
        ex.setMaxPoolSize(8);
        ex.setQueueCapacity(100);                     // bounded, so max is reachable
        ex.setThreadNamePrefix("mail-");
        ex.setWaitForTasksToCompleteOnShutdown(true);  // finish queued mail on shutdown
        ex.setAwaitTerminationSeconds(20);             // < K8s terminationGracePeriodSeconds
        ex.setRejectedExecutionHandler(new ThreadPoolExecutor.AbortPolicy());
        return ex;
    }
}

@Service
class Mailer {
    @Async("mailExecutor")
    public CompletableFuture<Void> sendConfirmation(Order o) { … }
}`, note: 'Spring Boot 3.2+ on Java 21+: <code>spring.threads.virtual.enabled=true</code> switches the auto-configured executor to virtual threads. It does not change a custom bean like this one.' },
    { title: 'Graceful shutdown, by hand and on Java 19+', lang: 'java', code: `// the classic pattern (from the ExecutorService javadoc)
void shutdownAndAwait(ExecutorService pool) {
    pool.shutdown();                                    // no new tasks
    try {
        if (!pool.awaitTermination(20, TimeUnit.SECONDS)) {
            List<Runnable> never = pool.shutdownNow();  // interrupt running, drain queued
            log.warn("{} tasks never started", never.size());
            if (!pool.awaitTermination(5, TimeUnit.SECONDS))
                log.error("pool did not terminate");
        }
    } catch (InterruptedException e) {
        pool.shutdownNow();
        Thread.currentThread().interrupt();             // keep the interrupt
    }
}

// Java 19+: ExecutorService is AutoCloseable; close() = shutdown + wait (no timeout)
try (ExecutorService ex = Executors.newVirtualThreadPerTaskExecutor()) {
    ids.forEach(id -> ex.submit(() -> fetch(id)));
}   // blocks here until every task is done` },
    { title: 'Basics · five ways to start a thread', lang: 'java', code: `import java.util.concurrent.*;

public class Main {
    // 1) subclass Thread and override run()
    static class Worker extends Thread {
        Worker() { super("worker-extends"); }
        @Override public void run() {
            System.out.println("1 extends Thread  -> " + getName());
        }
    }

    public static void main(String[] args) throws Exception {
        Thread t1 = new Worker();
        t1.start();                 // start(), never run(): run() would execute on main
        t1.join();

        // 2) pass a Runnable (anonymous class, the pre-Java-8 style)
        Runnable task = new Runnable() {
            @Override public void run() {
                System.out.println("2 Runnable        -> " + Thread.currentThread().getName());
            }
        };
        Thread t2 = new Thread(task, "worker-runnable");
        t2.start();
        t2.join();

        // 3) the same Runnable as a lambda
        Thread t3 = new Thread(() ->
            System.out.println("3 lambda          -> " + Thread.currentThread().getName()), "worker-lambda");
        t3.start();
        t3.join();

        // 4) Callable returns a value (and may throw); a Future carries it back
        ExecutorService pool = Executors.newSingleThreadExecutor();
        Callable<Integer> answer = () -> 6 * 7;
        Future<Integer> future = pool.submit(answer);
        System.out.println("4 Callable+Future -> " + future.get(1, TimeUnit.SECONDS));
        pool.shutdown();

        // 5) a virtual thread (Java 21+)
        Thread vt = Thread.ofVirtual().name("worker-virtual").start(() ->
            System.out.println("5 virtual         -> " + Thread.currentThread().getName()
                + ", isVirtual=" + Thread.currentThread().isVirtual()));
        vt.join();
    }
}
// prints:
// 1 extends Thread  -> worker-extends
// 2 Runnable        -> worker-runnable
// 3 lambda          -> worker-lambda
// 4 Callable+Future -> 42
// 5 virtual         -> worker-virtual, isVirtual=true`,
      note: '<ul><li><b>extends Thread</b>: almost never. It ties the task to one thread.</li><li><b>Runnable / lambda</b>: a one-off background job with no result.</li><li><b>Callable + Future</b>: you need a result or an exception back, so submit it to an executor.</li><li><b>Virtual thread</b> (Java 21+): many tasks that block on input/output (I/O).</li></ul>The <code>join()</code> calls keep this output in order.' },
    { title: 'Basics · join, sleep and interrupt', lang: 'java', code: `public class Main {
    public static void main(String[] args) throws Exception {
        // A) join() waits until the thread has finished
        Thread slow = new Thread(() -> { pause(100); System.out.println("A slow task done"); });
        slow.start();
        slow.join();
        System.out.println("A main continues after join");

        // B) join(timeout) gives up waiting, the thread keeps running
        Thread longer = new Thread(() -> pause(500));
        longer.start();
        longer.join(50);
        System.out.println("B alive after join(50)? " + longer.isAlive());
        longer.join();
        System.out.println("B alive after join()?   " + longer.isAlive());

        // C) interrupt wakes a sleeping thread with InterruptedException
        Thread sleeper = new Thread(() -> {
            try {
                Thread.sleep(10_000);
                System.out.println("C woke up normally");
            } catch (InterruptedException e) {
                // catching the exception CLEARS the flag ...
                System.out.println("C interrupted; flag after catch = " + Thread.currentThread().isInterrupted());
                Thread.currentThread().interrupt();      // ... so restore it for callers
                System.out.println("C flag restored = " + Thread.currentThread().isInterrupted());
            }
        });
        sleeper.start();
        Thread.sleep(50);
        sleeper.interrupt();
        sleeper.join();

        // D) a CPU loop never throws; it has to poll the flag
        Thread spinner = new Thread(() -> {
            long spins = 0;
            while (!Thread.currentThread().isInterrupted()) spins++;
            System.out.println("D spinner saw the interrupt and exits");
        });
        spinner.start();
        Thread.sleep(50);
        spinner.interrupt();
        spinner.join();
    }

    static void pause(long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }
}
// prints:
// A slow task done
// A main continues after join
// B alive after join(50)? true
// B alive after join()?   false
// C interrupted; flag after catch = false
// C flag restored = true
// D spinner saw the interrupt and exits`,
      note: '<ul><li><b>join()</b>: the caller needs the thread’s work done before it continues.</li><li><b>join(ms)</b>: the caller must not wait forever.</li><li><b>interrupt()</b>: the only safe way to ask a thread to stop. Blocking calls throw <code>InterruptedException</code>. CPU loops must check the flag themselves.</li></ul>' },
    { title: 'Executors · fixed, cached, single, scheduled', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import static java.util.concurrent.TimeUnit.*;

public class Main {
    // submit n tasks that each sleep 50 ms and count how many distinct threads ran them
    static int threadsUsed(ExecutorService pool, int n) throws Exception {
        Set<String> names = ConcurrentHashMap.newKeySet();
        List<Future<?>> futures = new ArrayList<>();
        for (int i = 0; i < n; i++)
            futures.add(pool.submit(() -> { names.add(Thread.currentThread().getName()); pause(50); }));
        for (Future<?> f : futures) f.get();
        pool.shutdown();
        return names.size();
    }

    public static void main(String[] args) throws Exception {
        System.out.println("fixed(2), 6 tasks  -> threads used: " + threadsUsed(Executors.newFixedThreadPool(2), 6));
        System.out.println("cached,   6 tasks  -> threads used: " + threadsUsed(Executors.newCachedThreadPool(), 6));

        // single thread: tasks run one by one, in submission order
        ExecutorService single = Executors.newSingleThreadExecutor();
        StringBuilder order = new StringBuilder();          // touched by one worker only
        for (int i = 1; i <= 5; i++) { int n = i; single.submit(() -> order.append(n)); }
        single.shutdown();
        single.awaitTermination(1, SECONDS);                // also makes 'order' visible to main
        System.out.println("single             -> order " + order);

        // scheduled: a one-shot delay and a fixed-rate job
        ScheduledExecutorService sched = Executors.newScheduledThreadPool(1);
        long t0 = System.nanoTime();
        ScheduledFuture<String> once = sched.schedule(() -> "ran once", 100, MILLISECONDS);
        String r = once.get();
        System.out.println("scheduled          -> " + r + ", waited >= 100 ms: " + ((System.nanoTime() - t0) / 1_000_000 >= 100));

        AtomicInteger ticks = new AtomicInteger();
        CountDownLatch three = new CountDownLatch(3);
        ScheduledFuture<?> job = sched.scheduleAtFixedRate(() -> { ticks.incrementAndGet(); three.countDown(); }, 0, 20, MILLISECONDS);
        three.await();
        job.cancel(false);                                  // periodic tasks run until cancelled
        System.out.println("fixed rate         -> ticked at least 3 times: " + (ticks.get() >= 3));
        sched.shutdown();
    }

    static void pause(long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }
}
// prints:
// fixed(2), 6 tasks  -> threads used: 2
// cached,   6 tasks  -> threads used: 6
// single             -> order 12345
// scheduled          -> ran once, waited >= 100 ms: true
// fixed rate         -> ticked at least 3 times: true`,
      note: '<ul><li><b>Fixed</b>: a known, capped amount of parallel work. But its queue has no limit.</li><li><b>Cached</b>: many short bursts. It adds threads without limit, so never use it for load you don’t control.</li><li><b>Single</b>: tasks must run one at a time, in order.</li><li><b>Scheduled</b>: delays and periodic jobs.</li></ul>In production, prefer a hand-built <code>ThreadPoolExecutor</code> with a bounded queue.' },
    { title: 'Executors · invokeAll and invokeAny', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import static java.util.concurrent.TimeUnit.*;

public class Main {
    static Callable<String> task(String name, long ms) {
        return () -> { Thread.sleep(ms); return name + "(" + ms + "ms)"; };
    }
    static Callable<String> failing(String name) {
        return () -> { throw new IllegalStateException(name + " is down"); };
    }

    public static void main(String[] args) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(3);
        List<Callable<String>> calls = List.of(task("A", 300), task("B", 100), task("C", 200));

        // 1) invokeAll: blocks until all are done; futures in the SAME order as the list
        List<Future<String>> all = pool.invokeAll(calls);
        List<String> results = new ArrayList<>();
        for (Future<String> f : all) results.add(f.get());
        System.out.println("invokeAll           -> " + results);

        // 2) invokeAll with a deadline: unfinished tasks are cancelled
        List<Future<String>> timed = pool.invokeAll(calls, 150, MILLISECONDS);
        List<String> partial = new ArrayList<>();
        for (Future<String> f : timed) partial.add(f.isCancelled() ? "cancelled" : f.get());
        System.out.println("invokeAll(150ms)    -> " + partial);

        // 3) invokeAny: the first SUCCESSFUL result; the others are cancelled
        System.out.println("invokeAny           -> " + pool.invokeAny(calls));

        // 4) invokeAny skips failures as long as one task succeeds
        System.out.println("invokeAny w/ failure-> " + pool.invokeAny(List.of(failing("mirror-1"), task("mirror-2", 80))));

        // 5) if every task fails you get ExecutionException
        try {
            pool.invokeAny(List.of(failing("x"), failing("y")));
        } catch (ExecutionException e) {
            System.out.println("invokeAny all fail  -> ExecutionException: " + e.getCause().getClass().getSimpleName());
        }
        pool.shutdown();
    }
}
// prints:
// invokeAll           -> [A(300ms), B(100ms), C(200ms)]
// invokeAll(150ms)    -> [cancelled, B(100ms), cancelled]
// invokeAny           -> B(100ms)
// invokeAny w/ failure-> mirror-2(80ms)
// invokeAny all fail  -> ExecutionException: IllegalStateException`,
      note: '<ul><li><b>invokeAll</b>: you need every result (fan out, then gather). Results come back in list order, not finish order.</li><li><b>invokeAll(timeout)</b>: one deadline for the whole batch. Tasks still running at the deadline are cancelled.</li><li><b>invokeAny</b>: redundant calls to mirrors (hedged requests). The first success wins, and the rest are cancelled. Failures are skipped.</li></ul>' },
    { title: 'Executors · shutdown, awaitTermination, shutdownNow', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import static java.util.concurrent.TimeUnit.*;

public class Main {
    public static void main(String[] args) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(1);
        AtomicBoolean interrupted = new AtomicBoolean();

        pool.submit(() -> {                                   // occupies the only worker
            try { Thread.sleep(10_000); }
            catch (InterruptedException e) { interrupted.set(true); }
        });
        for (int i = 0; i < 3; i++) pool.submit(() -> System.out.println("never runs"));

        pool.shutdown();                                      // 1) no new tasks; queued ones would still run
        System.out.println("isShutdown            = " + pool.isShutdown());
        try {
            pool.submit(() -> {});
        } catch (RejectedExecutionException e) {
            System.out.println("submit after shutdown -> RejectedExecutionException");
        }

        boolean done = pool.awaitTermination(200, MILLISECONDS); // 2) grace period
        System.out.println("terminated in 200 ms? = " + done);

        List<Runnable> neverStarted = pool.shutdownNow();     // 3) interrupt workers, drain queue
        System.out.println("queued, never started = " + neverStarted.size());

        System.out.println("terminated now?       = " + pool.awaitTermination(1, SECONDS));
        System.out.println("running task saw interrupt = " + interrupted.get());

        // Java 19+: ExecutorService is AutoCloseable; close() waits for all tasks
        AtomicInteger finished = new AtomicInteger();
        try (ExecutorService ex = Executors.newFixedThreadPool(4)) {
            for (int i = 0; i < 10; i++) ex.submit(finished::incrementAndGet);
        }
        System.out.println("after try-with-resources, finished = " + finished.get());
    }
}
// prints:
// isShutdown            = true
// submit after shutdown -> RejectedExecutionException
// terminated in 200 ms? = false
// queued, never started = 3
// terminated now?       = true
// running task saw interrupt = true
// after try-with-resources, finished = 10`,
      note: 'Use this sequence on every pool you create yourself. On Java 19+, <code>try (var ex = …)</code> does <code>shutdown()</code> plus a wait with no timeout.<ul><li><b>shutdown</b> stops accepting tasks.</li><li><b>awaitTermination</b> gives running work a grace period.</li><li><b>shutdownNow</b> interrupts workers and hands back the tasks that never started.</li></ul>' }
  ]
});
