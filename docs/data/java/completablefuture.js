IA.register({
  track: 'java',
  slug: 'completablefuture',
  title: 'CompletableFuture',
  tagline: 'A <code>CompletableFuture</code> is one step in a chain of async steps. Each <code>then…</code> call adds a step. The step runs when its inputs are ready, on <i>some</i> thread. Most bugs come from three questions. Which method: <code>thenApply</code> or <code>thenCompose</code>? Which thread runs the callback? Where did the exception go?',
  tldr: {
    problem: '<ul><li>Async code that is slower than the blocking version.</li><li>Exceptions that vanish without a log line.</li><li>“Timeouts” that leave the work running.</li><li>Nested <code>CompletableFuture&lt;CompletableFuture&lt;T&gt;&gt;</code> types.</li><li>A shared thread pool clogged by slow input/output (I/O).</li></ul>',
    model: '<code>thenApply</code> = map (T → U). <code>thenCompose</code> = flatMap (T → a CompletableFuture (CF) of U). <code>thenCombine</code> joins two results. A failure skips every normal step after it. Each skipped step fails with a <code>CompletionException</code>, until <code>exceptionally</code> or <code>handle</code> turns the failure back into a value. A plain callback runs on the thread that finished the previous step. If that step is already done, it runs on the caller’s thread. <code>…Async</code> with no executor runs on <code>ForkJoinPool.commonPool()</code>.',
    hook: '“Does <code>future.cancel(true)</code> or <code>orTimeout</code> stop the HTTP call?” No. They only complete the future. The thread doing the work keeps going. Put the timeout on the HTTP client. (One exception: the future from the JDK <code>HttpClient.sendAsync</code>, where <code>cancel(true)</code> does try to abort the request.)',
    facts: [
      { v: 'Java 8', l: 'introduced <code>CompletableFuture</code> and <code>CompletionStage</code>. Java 9 added <code>orTimeout</code>, <code>completeOnTimeout</code>, <code>failedFuture</code> and <code>delayedExecutor</code>. Java 12 added <code>exceptionallyCompose</code>' },
      { v: 'cores − 1', l: 'threads in <code>ForkJoinPool.commonPool()</code> by default. Every <code>…Async</code> call with no executor uses it. Parallel streams share it' },
      { v: 'no interrupt', l: '<code>cancel(true)</code> on a CompletableFuture completes it with <code>CancellationException</code>. The <code>mayInterruptIfRunning</code> flag does nothing to the running task' }
    ]
  },
  intro: {
    what: 'Some work takes time: calling a service, reading a file, querying a database. You don’t have to make a thread sit and wait for it. Start the work, and get back a box that will hold the result later (a <b>future</b>). A <code>CompletableFuture</code> lets you say <i>what to do next</i> when the box fills. “Then transform it.” “Then call another service with it.” “When both are done, combine them.” “If it fails, use a default.” Each step runs as soon as its input arrives.',
    analogy: { icon: '🧾', title: 'Restaurant buzzers', text: 'You order and get a buzzer, instead of standing at the counter. You can say “when the burger buzzes, add ketchup” (thenApply). Or “when it buzzes, order a dessert and give me the dessert’s buzzer” (thenCompose). Or “when the burger <i>and</i> the fries buzz, put them on one tray” (thenCombine). If the kitchen burns the burger, every “then” step is skipped. That lasts until someone says “in that case, give me a salad” (exceptionally).' },
    steps: [
      { t: 'Start async work on your own executor', d: 'Pass an executor sized for the job. Without one, the work runs on the shared common pool.', code: 'CompletableFuture<User> user =\n    CompletableFuture.supplyAsync(() -> userClient.get(id), ioPool);' },
      { t: 'Chain the next step', d: 'Use <code>thenApply</code> for a plain transformation. Use <code>thenCompose</code> when the next step itself returns a future.', code: 'CompletableFuture<List<Order>> orders =\n    user.thenCompose(u -> orderClient.forUser(u.id()));   // returns CF<List<Order>>' },
      { t: 'Combine and handle failure', d: 'Run independent calls in parallel, combine their results, and decide what a failure turns into.', code: 'price.thenCombine(stock, Offer::new)\n     .exceptionally(ex -> Offer.unavailable());' },
      { t: 'Block only at the edge', d: 'Call <code>join()</code> or <code>get(timeout)</code> once, at the outer edge of your code. Or return the future to a framework that handles it (Spring MVC, WebFlux).' }
    ],
    terms: [
      ['stage', 'One step in the pipeline (a <code>CompletionStage</code>). Each <code>then…</code> call returns a new stage.'],
      ['thenApply / thenCompose', 'Map vs flatMap. Compose avoids a <code>CompletableFuture&lt;CompletableFuture&lt;T&gt;&gt;</code>.'],
      ['…Async variants', 'Run the callback on an executor instead of on the thread that completed the previous step.'],
      ['commonPool', 'The JVM-wide <code>ForkJoinPool</code> used by default for async work and parallel streams.'],
      ['CompletionException', 'The unchecked exception that wraps a failure as it passes through later steps and <code>join()</code>.'],
      ['allOf / anyOf', 'Wait for all of several futures (result <code>Void</code>), or for the first one to finish (result <code>Object</code>).']
    ]
  },
  visual: {
    title: 'Watch the dependency graph fire',
    caption: 'Pick a scenario and press Play or Step. Each box is a step. Dashed = not done, blue = running, green = done with a value, red = failed. An arrow lights up when one step triggers the next. The second line of each box shows the value and the thread that ran the step.'
  },
  gotchas: [
    { trap: 'Blocking I/O on the common pool', code: `CompletableFuture.supplyAsync(() -> restTemplate.getForObject(url, Quote.class));
// no executor → ForkJoinPool.commonPool(): cores − 1 threads for the whole JVM`, why: 'The common pool is small: one thread fewer than the CPU count. Every parallel stream and every default async call in the Java Virtual Machine (JVM) shares it. A few slow HTTP calls take all its threads. All other work on the pool then waits behind them.', fix: '<ul><li>Always pass an executor for I/O: a <code>ThreadPoolExecutor</code> with limits.</li><li>Or, on Java 21+, <code>Executors.newVirtualThreadPerTaskExecutor()</code>.</li><li>Keep the common pool for short CPU work.</li></ul>' },
    { trap: '<code>thenApply</code> with a function that returns a future', code: `CompletableFuture<CompletableFuture<List<Order>>> nested =
    user.thenApply(u -> orderClient.forUser(u.id()));   // ✗ a future of a future`, why: '<code>thenApply</code> wraps whatever the function returns. If the function returns a future, you get a future inside a future. Calling <code>join()</code> on the outer one gives you the inner one, which may still be running.', fix: 'Use <code>thenCompose</code> (flatMap). The rule: if your lambda returns a <code>CompletableFuture</code>, use compose.' },
    { trap: 'Exceptions vanish in fire-and-forget chains', code: `CompletableFuture.runAsync(() -> audit.write(event), pool);   // result never read`, why: 'A failure marks the future as failed, and stops there. A plain <code>Thread</code> has a default handler that prints uncaught exceptions. A future has none. If nobody joins it or adds a handler, the error is never logged.', fix: 'End fire-and-forget chains with <code>.whenComplete((r, ex) -&gt; { if (ex != null) log.error(…); })</code> or with <code>.exceptionally(…)</code>.' },
    { trap: '<code>orTimeout</code> and <code>cancel</code> don’t stop the work', why: 'They complete <i>the future</i> with <code>TimeoutException</code> or <code>CancellationException</code>. A CompletableFuture has no link to the thread doing the work. So the HTTP call keeps going and keeps holding its thread and connection. One exception: the JDK <code>HttpClient.sendAsync</code> returns its own kind of future. Its <code>cancel(true)</code> tries to abort the request (Java 16+).', fix: 'Set timeouts where the work happens. Examples: connect and read timeouts on the HTTP client, <code>statement_timeout</code> on the database query. Keep <code>orTimeout</code> as a last safety net for the caller.' },
    { trap: '<code>whenComplete</code> doesn’t recover; <code>handle</code> does', code: `f.whenComplete((v, ex) -> log.warn("failed", ex))   // still failed afterwards
 .handle((v, ex) -> ex == null ? v : DEFAULT);        // now a normal value`, why: '<code>whenComplete</code> only observes. Its step keeps the original result or exception. <code>handle</code> and <code>exceptionally</code> turn the outcome into a new value.', fix: '<ul><li>Log with <code>whenComplete</code>.</li><li>Recover with <code>exceptionally</code> (runs on failure only).</li><li>Or recover with <code>handle</code> (runs in both cases).</li></ul>' },
    { trap: 'Unwrapping the wrong exception', code: `.exceptionally(ex -> ex instanceof PartnerDownException ? fallback() : rethrow(ex))
// ex is often a CompletionException wrapping PartnerDownException`, why: 'A failure from an earlier step arrives wrapped in a <code>CompletionException</code>. So does an exception thrown inside <code>supplyAsync</code>. Only a future failed directly, with <code>completeExceptionally</code> or <code>failedFuture</code>, passes the bare exception to its own handlers. So the <code>instanceof</code> check above is usually false.', fix: 'Unwrap first: <code>Throwable cause = ex instanceof CompletionException ce &amp;&amp; ce.getCause() != null ? ce.getCause() : ex;</code>' },
    { trap: 'ThreadLocals don’t follow the callback', why: 'Some context lives in <code>ThreadLocal</code> variables, tied to one thread. Examples: the logging Mapped Diagnostic Context (MDC) with trace ids, Spring Security’s <code>SecurityContextHolder</code>, and transaction state. A callback on another pool thread sees none of them. Worse, it may see old values left there by an earlier task.', fix: '<ul><li>Read what you need before going async, and pass it along as arguments.</li><li>Or wrap the executor so it copies context: a Spring <code>TaskDecorator</code>, or <code>ContextExecutorService</code> from Micrometer context-propagation.</li><li>Or use <code>DelegatingSecurityContextExecutor</code>.</li></ul>' }
  ],
  scenarios: [
    { title: 'Parallel stream reports get slow whenever a partner is slow',
      symptom: 'A nightly report built with <code>parallelStream()</code> usually takes 2 minutes. When the pricing partner is slow, it takes 40. Yet the report never calls the partner.',
      diagnose: `jcmd <pid> Thread.print | grep -A4 'ForkJoinPool.commonPool-worker'
# "ForkJoinPool.commonPool-worker-3" RUNNABLE
#   at sun.nio.ch.SocketDispatcher.read0(Native Method)
#   ...
#   at PricingClient.quote(PricingClient.java:52)
#   at CompletableFuture$AsyncSupply.run(...)
# all 7 workers (8 vCPU − 1) are in PricingClient`,
      cause: 'The pricing calls use <code>supplyAsync</code> with no executor, so they run on the common pool. When the partner slows down, its calls hold every worker of that pool. The parallel stream’s tasks wait behind them.',
      fix: 'Give I/O its own executor. Keep the common pool for CPU work. On Java 21+, virtual threads suit many blocking calls.',
      fixCode: `private final ExecutorService pricingPool =
        Executors.newVirtualThreadPerTaskExecutor();          // Java 21+; or a bounded ThreadPoolExecutor

CompletableFuture<Quote> quote(String sku) {
    return CompletableFuture.supplyAsync(() -> client.quote(sku), pricingPool)
                            .orTimeout(2, TimeUnit.SECONDS);   // caller-side safety net
}` },
    { title: 'Gateway returns 504 quickly, but the partner connection pool is always exhausted',
      symptom: 'The team added <code>orTimeout(500 ms)</code>. Now the API answers HTTP 504 when the partner is slow, as planned. But the HTTP client’s connection pool stays full, and even fast requests start timing out.',
      diagnose: `// metrics
http.client.connections.active{pool="partner"}   100 / 100
http.client.requests{outcome="timeout"}          rising
// the client was built with no read timeout:
HttpClient.newBuilder().build();    // request timeout not set`,
      cause: '<code>orTimeout</code> completes the caller’s future. But the real requests keep running for up to 30 s each, each holding a connection and a thread. New requests queue for a free connection and time out too.',
      fix: 'Set the timeout on the request itself, so the work stops and the connection is freed. Keep <code>orTimeout</code> a little longer, as a backup.',
      fixCode: `HttpRequest req = HttpRequest.newBuilder(uri)
        .timeout(Duration.ofMillis(450))        // the call itself gives up
        .GET().build();

return client.sendAsync(req, BodyHandlers.ofString())
             .thenApply(this::parse)
             .orTimeout(500, TimeUnit.MILLISECONDS);` },
    { title: 'Async audit logs lose their trace id and user',
      symptom: 'Audit writes moved to <code>@Async</code> methods that return <code>CompletableFuture</code>. Now audit rows have an empty <code>trace_id</code>, and sometimes the <b>wrong</b> user.',
      diagnose: `// log line from the async thread
// [audit-3] traceId= user=alice   ← request was made by bob
// MDC and SecurityContextHolder are ThreadLocal-based`,
      cause: 'The callback runs on a pool thread. ThreadLocal values aren’t copied to that thread. Pool threads are reused, so a value left by an earlier task (alice) leaked into a later one.',
      fix: 'Wrap the executor so each task gets the caller’s context and clears it afterwards. Spring’s <code>TaskDecorator</code> does this.',
      fixCode: `@Bean
ThreadPoolTaskExecutor auditExecutor() {
    ThreadPoolTaskExecutor ex = new ThreadPoolTaskExecutor();
    ex.setCorePoolSize(4); ex.setQueueCapacity(500); ex.setThreadNamePrefix("audit-");
    ex.setTaskDecorator(task -> {
        Map<String, String> mdc = MDC.getCopyOfContextMap();          // captured on the caller
        SecurityContext sec = SecurityContextHolder.getContext();
        return () -> {
            try { if (mdc != null) MDC.setContextMap(mdc); SecurityContextHolder.setContext(sec); task.run(); }
            finally { MDC.clear(); SecurityContextHolder.clearContext(); }   // no leaks into the next task
        };
    });
    return ex;
}` }
  ],
  puzzles: [
    { kind: 'predict', q: 'Which thread runs each callback?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) {
        ExecutorService io = Executors.newSingleThreadExecutor(r -> new Thread(r, "io"));
        CompletableFuture<String> done = CompletableFuture.completedFuture("x");
        done.thenRun(() -> System.out.println("thenRun on " + Thread.currentThread().getName()));
        done.thenRunAsync(() -> System.out.println("thenRunAsync on " + Thread.currentThread().getName()), io).join();
        io.shutdown();
    }
}`, options: ['thenRun on io, thenRunAsync on io', 'thenRun on main, thenRunAsync on io', 'thenRun on ForkJoinPool.commonPool-worker-1, thenRunAsync on io', 'thenRun on main, thenRunAsync on main'], answer: 1, run: true, expect: 'thenRun on main\nthenRunAsync on io', explain: 'A plain callback on a future that is <b>already done</b> runs at once, on the thread that adds it: <b>main</b>. If the future were still pending, the callback would run on the thread that later completes it. The <code>…Async</code> variant always goes to the given executor: <b>io</b>.' },
    { kind: 'predict', q: 'Exceptions and wrapping. What does this print?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) {
        CompletableFuture<String> f = CompletableFuture.failedFuture(new IllegalStateException("x"));
        String r1 = f.exceptionally(e -> e.getClass().getSimpleName()).join();
        String r2 = f.thenApply(s -> s + "!")
                     .exceptionally(e -> e.getClass().getSimpleName()).join();
        System.out.println(r1 + " " + r2);
    }
}`, options: ['IllegalStateException IllegalStateException', 'IllegalStateException CompletionException', 'CompletionException CompletionException', 'x! IllegalStateException'], answer: 1, run: true, expect: 'IllegalStateException CompletionException', explain: '<code>f</code> was failed directly with the exception. So its own handler sees the bare <b>IllegalStateException</b>. <code>thenApply</code> is skipped, and its step fails with the error <b>wrapped in a CompletionException</b>. That wrapper is what the second handler sees. Always unwrap with <code>getCause()</code> before you check the type.' },
    { kind: 'predict', q: '<code>handle</code> vs <code>whenComplete</code>. Output?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) {
        CompletableFuture<Integer> f = CompletableFuture.supplyAsync(() -> 10 / 0);
        int v = f.handle((x, e) -> e == null ? x : -1).join();
        try {
            f.whenComplete((x, e) -> { }).join();
        } catch (CompletionException e) {
            System.out.println("still failed: " + e.getCause().getClass().getSimpleName());
        }
        System.out.println(v);
    }
}`, options: ['still failed: ArithmeticException, then -1', '-1 only', 'still failed: CompletionException, then -1', 'An ArithmeticException stack trace'], answer: 0, run: true, expect: 'still failed: ArithmeticException\n-1', explain: '<code>handle</code> turns both outcomes into a value: <b>-1</b>. <code>whenComplete</code> only observes. Its step fails with the same error, so <code>join()</code> throws a <code>CompletionException</code> whose cause is the <b>ArithmeticException</b>. Note the order: the catch block prints before <code>v</code> does.' },
    { kind: 'predict', q: 'What do <code>allOf</code> and the follow-up stage return?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) {
        CompletableFuture<Integer> x = CompletableFuture.supplyAsync(() -> 1);
        CompletableFuture<Integer> y = CompletableFuture.supplyAsync(() -> 2);
        CompletableFuture<Void> all = CompletableFuture.allOf(x, y);
        System.out.println(all.join());
        System.out.println(all.thenApply(v -> x.join() + y.join()).join());
    }
}`, options: ['[1, 2] then 3', 'null then 3', '3 then 3', 'null then null'], answer: 1, run: true, expect: 'null\n3', explain: '<code>allOf</code> returns a <code>CompletableFuture&lt;Void&gt;</code>. It only signals “all done”, so its <code>join()</code> returns <b>null</b>. Read the results from the original futures in the next step. <code>join()</code> there doesn’t wait, because those futures are already done.' },
    { kind: 'predict', q: 'A future that never completes, with two kinds of timeout. Output?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) {
        CompletableFuture<String> slow = new CompletableFuture<>();
        System.out.println(slow.completeOnTimeout("fallback", 50, TimeUnit.MILLISECONDS).join());

        CompletableFuture<String> slow2 = new CompletableFuture<>();
        try {
            slow2.orTimeout(50, TimeUnit.MILLISECONDS).join();
        } catch (CompletionException e) {
            System.out.println(e.getCause().getClass().getSimpleName());
        }
    }
}`, options: ['fallback, then TimeoutException', 'fallback, then it hangs', 'TimeoutException twice', 'null, then TimeoutException'], answer: 0, run: true, expect: 'fallback\nTimeoutException', explain: 'Java 9+: <code>completeOnTimeout</code> completes the future <b>normally</b>, with a default value. <code>orTimeout</code> <b>fails</b> it with <code>TimeoutException</code>. Both modify and return the same future. The JDK’s timer thread is a daemon thread, so it doesn’t stop the JVM from exiting.' },
    { kind: 'concept', q: 'What is the type of <code>user.thenApply(u -&gt; orders.forUser(u))</code>, where <code>forUser</code> returns <code>CompletableFuture&lt;List&lt;Order&gt;&gt;</code>?', options: ['CompletableFuture<List<Order>>', 'CompletableFuture<CompletableFuture<List<Order>>>', 'List<Order>', 'It doesn’t compile'], answer: 1, explain: '<code>thenApply</code> wraps the function’s result as-is, so you get a <b>future of a future</b>. <code>thenCompose</code> flattens it to <code>CompletableFuture&lt;List&lt;Order&gt;&gt;</code>. That is what <code>flatMap</code> does for streams and Optional.' },
    { kind: 'concept', q: 'A supplier is blocked in a 30-second HTTP call. You call <code>future.cancel(true)</code>. What happens?', options: ['The worker thread is interrupted and the call aborts', 'The future completes with CancellationException; the HTTP call keeps running', 'cancel returns false because the task is running', 'The JVM kills the thread'], answer: 1, explain: 'For CompletableFuture, <code>mayInterruptIfRunning</code> does nothing. The future and the steps after it fail with <code>CancellationException</code>. The worker thread is never told. Compare <code>FutureTask</code> from <code>ExecutorService.submit</code>: there, <code>cancel(true)</code> does interrupt the worker.' },
    { kind: 'concept', q: '<code>CompletableFuture.anyOf(primary, mirror)</code>: primary fails after 10 ms, mirror succeeds after 50 ms. The result is:', options: ['The mirror’s value, after 50 ms', 'Completed exceptionally after 10 ms', 'null', 'It waits for both'], answer: 1, explain: '<code>anyOf</code> completes with whatever finishes <b>first</b>, success or failure. Here that is the failure. For “first success wins”, write a small helper. It completes on the first success, and fails only when every input has failed.' }
  ],
  interview: [
    { q: '<code>thenApply</code> vs <code>thenCompose</code> vs <code>thenCombine</code>?', a: '<ul><li><b>thenApply(fn)</b>: T → U, like <code>map</code>.</li><li><b>thenCompose(fn)</b>: T → CompletionStage&lt;U&gt;, like <code>flatMap</code>. Use it when the next step is itself async.</li><li><b>thenCombine(other, bifn)</b>: waits for two independent steps and combines their results.</li></ul><p>Related: <code>thenAccept</code> (uses the value), <code>thenRun</code> (ignores it), and <code>applyToEither</code> / <code>acceptEither</code> (first of two).</p>', lvl: 'core' },
    { q: 'Which thread runs a non-async callback?', a: '<ul><li>If the step is still pending when you add the callback, the thread that later <b>completes</b> it runs the callback. That is often a pool thread or an HTTP client’s I/O thread.</li><li>If the step is already done, the thread that <b>adds</b> the callback runs it at once.</li></ul><p>You can’t predict which case you get. So heavy or blocking callbacks should use <code>…Async(fn, executor)</code>. A heavy callback on a Netty event loop or on the JDK HttpClient’s selector thread stalls every other connection that thread serves.</p>', lvl: 'core' },
    { q: 'What executor does <code>supplyAsync</code> use by default, and why does it matter?', a: '<p><code>ForkJoinPool.commonPool()</code>. By default it has one thread fewer than the CPU count. (Through Java 24, if that number is below 2, CompletableFuture starts a new thread per task instead. Java 25 always uses the common pool.) The whole JVM shares this pool, parallel streams included. Slow I/O on it delays everything else. Pass a sized executor for I/O, or use virtual threads on Java 21+.</p>', fu: 'Can you change the common pool size? (Yes, with <code>-Djava.util.concurrent.ForkJoinPool.common.parallelism=N</code>. But choosing the right executor is better.)', lvl: 'core' },
    { q: 'How do exceptions propagate through a chain?', a: '<p>When a step fails, every normal step after it is skipped (<code>thenApply</code>, <code>thenCompose</code>, …). Each one fails with a <code>CompletionException</code> wrapping the cause. Then:</p><ul><li><code>exceptionally(fn)</code> runs only on failure and returns a stand-in value.</li><li><code>handle(fn)</code> runs in both cases and returns a new value.</li><li><code>whenComplete</code> runs in both cases, but passes the original outcome on.</li><li><code>exceptionallyCompose</code> (Java 12+) gives an async fallback.</li></ul><p><code>join()</code> throws <code>CompletionException</code>. <code>get()</code> throws the checked <code>ExecutionException</code>.</p>', lvl: 'core' },
    { q: 'How do you implement a timeout?', a: '<p>Java 9+ has two methods. <code>orTimeout(d, unit)</code> fails the future with <code>TimeoutException</code>. <code>completeOnTimeout(v, d, unit)</code> completes it with a default value. Both affect only the future, not the work. So set the client’s own timeout too. On Java 8, schedule <code>completeExceptionally</code> on a <code>ScheduledExecutorService</code> and use <code>applyToEither</code>.</p>', lvl: 'core' },
    { q: 'How do <code>allOf</code> and <code>anyOf</code> behave?', a: '<ul><li><code>allOf(cfs…)</code> returns a <code>CompletableFuture&lt;Void&gt;</code> that completes when all inputs complete. If any failed, it fails with one of the errors, but only <b>after all</b> inputs are done. Then read each result with <code>join()</code>.</li><li><code>anyOf</code> returns a <code>CompletableFuture&lt;Object&gt;</code>. The first input to finish sets it, success or failure.</li></ul><p>Neither one cancels the other inputs.</p>', fu: 'How do you collect a List from many futures? (<code>allOf(arr).thenApply(v -&gt; list.stream().map(CompletableFuture::join).toList())</code>.)', lvl: 'core' },
    { q: 'What is the difference between <code>join()</code> and <code>get()</code>?', a: '<p>Both wait for the result.</p><ul><li><code>get()</code> comes from <code>Future</code>. It throws the checked <code>ExecutionException</code> and <code>InterruptedException</code>. It has a version with a timeout.</li><li><code>join()</code> throws the unchecked <code>CompletionException</code> (or <code>CancellationException</code>), so it fits inside lambdas. An interrupt doesn’t stop its wait.</li></ul><p>Java 19 added <code>resultNow()</code>, <code>exceptionNow()</code> and <code>state()</code> to <code>Future</code>, for futures that are already complete.</p>', lvl: 'core' },
    { q: 'How does CompletableFuture fit with Spring?', a: '<ul><li><code>@Async</code> methods may return <code>CompletableFuture&lt;T&gt;</code>. Spring completes it from its task executor.</li><li>Spring MVC controllers may return a <code>CompletableFuture</code>. The servlet thread is freed, and the response is written when the future completes.</li><li>Thread-bound context (transactions, SecurityContext, MDC) doesn’t follow by default. Use a <code>TaskDecorator</code> or context propagation.</li><li>In WebFlux, convert it with <code>Mono.fromFuture</code>.</li></ul>', lvl: 'deep' },
    { q: 'CompletableFuture vs virtual threads: when would you choose which?', a: '<p>On Java 21+, many “start several calls, then combine” flows read better as plain blocking code on virtual threads. Submit tasks to a <code>newVirtualThreadPerTaskExecutor()</code> and call <code>get()</code>. Stack traces and debuggers then show the real call path again. CompletableFuture still fits best for:</p><ul><li>chaining callbacks from non-blocking APIs (the JDK <code>HttpClient.sendAsync</code>, reactive drivers),</li><li>timeouts and fallbacks expressed as values,</li><li>platform threads, where blocking a thread is costly.</li></ul><p>Structured concurrency aims to replace much of the fan-out use. It was still a preview API in Java 25 (fifth preview) and Java 26 (sixth preview).</p>', lvl: 'deep' },
    { q: 'How do you avoid blocking inside a chain?', a: '<ul><li>Don’t call <code>join()</code> or <code>get()</code> inside a callback.</li><li>Use <code>thenCompose</code> to run async calls one after another.</li><li>Use <code>thenCombine</code> or <code>allOf</code> to wait for several.</li></ul><p>On a fixed-size pool, a <code>join()</code> inside a callback can deadlock. The callback holds a pool thread while it waits for work that needs a thread from the same pool.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Fan-out aggregator with timeouts and fallbacks', lang: 'java', code: `@Service
class ProductPageService {
    private final ExecutorService io = Executors.newVirtualThreadPerTaskExecutor();   // Java 21

    CompletableFuture<ProductPage> page(String sku) {
        var price   = supplyAsync(() -> pricing.price(sku), io)
                        .completeOnTimeout(Price.UNKNOWN, 300, MILLISECONDS);     // optional data
        var stock   = supplyAsync(() -> inventory.stock(sku), io)
                        .orTimeout(500, MILLISECONDS);                            // required data
        var reviews = supplyAsync(() -> reviewsApi.top(sku, 5), io)
                        .exceptionally(ex -> List.of());                         // degrade quietly

        return CompletableFuture.allOf(price, stock, reviews)
                .thenApply(v -> new ProductPage(sku, price.join(), stock.join(), reviews.join()))
                .whenComplete((p, ex) -> { if (ex != null) log.warn("page {} failed", sku, ex); });
    }
}`, note: 'The timeouts above protect only the caller. The clients behind <code>pricing</code>, <code>inventory</code> and <code>reviewsApi</code> still need their own connect and read timeouts.' },
    { title: 'Spring MVC: return the future, free the request thread', lang: 'java', code: `@RestController
class QuoteController {
    private final QuoteService quotes;

    @GetMapping("/quotes/{sku}")
    CompletableFuture<ResponseEntity<Quote>> quote(@PathVariable String sku) {
        return quotes.quote(sku)                                   // CompletableFuture<Quote>
                .thenApply(ResponseEntity::ok)
                .exceptionally(ex -> {
                    Throwable cause = ex instanceof CompletionException ce ? ce.getCause() : ex;
                    return cause instanceof TimeoutException
                            ? ResponseEntity.status(HttpStatus.GATEWAY_TIMEOUT).build()
                            : ResponseEntity.status(HttpStatus.BAD_GATEWAY).build();
                });
    }
}`, note: 'Spring MVC treats a returned <code>CompletableFuture</code> as an async request. <code>spring.mvc.async.request-timeout</code> sets the overall time limit.' },
    { title: 'Collect a list of results', lang: 'java', code: `static <T> CompletableFuture<List<T>> sequence(List<CompletableFuture<T>> futures) {
    return CompletableFuture.allOf(futures.toArray(CompletableFuture[]::new))
            .thenApply(v -> futures.stream().map(CompletableFuture::join).toList());
}

// usage: fetch 50 customers concurrently, at most 10 at a time
Semaphore limit = new Semaphore(10);
List<CompletableFuture<Customer>> fs = ids.stream()
        .map(id -> CompletableFuture.supplyAsync(() -> {
            limit.acquireUninterruptibly();
            try { return crm.get(id); } finally { limit.release(); }
        }, io))
        .toList();
List<Customer> all = sequence(fs).join();`, note: 'If any input fails, <code>allOf</code> fails once every input is done. Then <code>thenApply</code> is skipped, so its <code>join()</code> calls never run.' },
    { title: 'Basics · supplyAsync, thenApply, thenAccept, thenRun', lang: 'java', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] args) {
        // 1) the smallest chain
        CompletableFuture<Integer> length =
            CompletableFuture.supplyAsync(() -> "hello futures")   // runs on ForkJoinPool.commonPool
                             .thenApply(String::length);           // T -> U
        System.out.println("1 length = " + length.join());

        // 2) a pipeline of transformations, ending in a consumer
        CompletableFuture<Void> done =
            CompletableFuture.supplyAsync(() -> " 42 ")
                .thenApply(String::trim)
                .thenApply(Integer::parseInt)
                .thenApply(n -> n * 2)
                .thenAccept(n -> System.out.println("2 doubled = " + n))   // T -> void
                .thenRun(() -> System.out.println("2 pipeline finished")); // () -> void
        done.join();

        // 3) runAsync for side effects; join() returns null
        CompletableFuture<Void> fireAndForget = CompletableFuture.runAsync(() -> System.out.println("3 runAsync body"));
        System.out.println("3 runAsync result = " + fireAndForget.join());

        // 4) an already-completed future (handy in tests and caches)
        CompletableFuture<String> cached = CompletableFuture.completedFuture("from cache");
        System.out.println("4 isDone immediately = " + cached.isDone() + ", value = " + cached.thenApply(String::toUpperCase).join());

        // 5) complete a future by hand (bridging a callback API)
        CompletableFuture<String> manual = new CompletableFuture<>();
        new Thread(() -> manual.complete("pushed by a callback thread")).start();
        System.out.println("5 " + manual.join());
    }
}
// prints:
// 1 length = 13
// 2 doubled = 84
// 2 pipeline finished
// 3 runAsync body
// 3 runAsync result = null
// 4 isDone immediately = true, value = FROM CACHE
// 5 pushed by a callback thread`,
      note: '<ul><li><b>supplyAsync</b> starts work that returns a value (<code>runAsync</code> if it returns nothing).</li><li><b>thenApply</b> transforms the value.</li><li><b>thenAccept</b> consumes it, at the end of a chain.</li><li><b>thenRun</b> reacts to “done” and ignores the value.</li></ul>The <code>join()</code> at the end is for this demo or a test. In a service, return the future.' },
    { title: 'Chaining · thenCompose vs thenCombine', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    record User(int id, String name) {}
    record Offer(double price, int stock) {}

    static ExecutorService io = Executors.newFixedThreadPool(4);

    static <T> CompletableFuture<T> slow(T value, long ms) {
        return CompletableFuture.supplyAsync(() -> { sleep(ms); return value; }, io);
    }
    static CompletableFuture<User> findUser(int id)            { return slow(new User(id, "ana"), 100); }
    static CompletableFuture<List<String>> ordersOf(User u)    { return slow(List.of("o-1", "o-2"), 100); }
    static CompletableFuture<Double> price(String sku)         { return slow(9.99, 100); }
    static CompletableFuture<Integer> stock(String sku)        { return slow(7, 100); }

    public static void main(String[] args) {
        // 1) thenApply with a future-returning function nests the futures
        CompletableFuture<CompletableFuture<List<String>>> nested = findUser(1).thenApply(Main::ordersOf);
        System.out.println("1 thenApply  -> " + nested.join().join() + "  (needed join twice)");

        // 2) thenCompose flattens: dependent calls, one after the other (~200 ms)
        long t0 = System.nanoTime();
        List<String> orders = findUser(1).thenCompose(Main::ordersOf).join();
        System.out.println("2 thenCompose-> " + orders + ", sequential ~200 ms: " + between(t0, 190, 400));

        // 3) thenCombine: independent calls in parallel, then merge (~100 ms)
        t0 = System.nanoTime();
        Offer offer = price("sku-1").thenCombine(stock("sku-1"), Offer::new).join();
        System.out.println("3 thenCombine-> " + offer + ", parallel ~100 ms: " + between(t0, 90, 190));

        // 4) both together: user -> (orders AND a greeting in parallel)
        CompletableFuture<String> page = findUser(1).thenCompose(u ->
            ordersOf(u).thenCombine(slow("hi " + u.name(), 100), (os, hi) -> hi + ", you have " + os.size() + " orders"));
        System.out.println("4 combined   -> " + page.join());
        io.shutdown();
    }

    static boolean between(long t0, long lo, long hi) { long ms = (System.nanoTime() - t0) / 1_000_000; return ms >= lo && ms < hi; }
    static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { throw new CompletionException(e); } }
}
// prints:
// 1 thenApply  -> [o-1, o-2]  (needed join twice)
// 2 thenCompose-> [o-1, o-2], sequential ~200 ms: true
// 3 thenCombine-> Offer[price=9.99, stock=7], parallel ~100 ms: true
// 4 combined   -> hi ana, you have 2 orders`,
      note: '<ul><li><b>thenCompose</b>: step 2 needs step 1’s result and itself returns a future (load the user, then their orders). The steps run one after another, and the result is flattened.</li><li><b>thenCombine</b>: two independent calls run in parallel, then merge (price + stock).</li></ul>If you use compose for independent calls, their latencies add up.' },
    { title: 'Fan-out · allOf and anyOf', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.stream.*;

public class Main {
    static ExecutorService io = Executors.newFixedThreadPool(8);

    static CompletableFuture<String> call(String name, long ms) {
        return CompletableFuture.supplyAsync(() -> { sleep(ms); return name; }, io);
    }

    public static void main(String[] args) {
        // 1) allOf + join each: results in list order, total time ~ the slowest call
        long t0 = System.nanoTime();
        List<CompletableFuture<String>> calls = List.of(call("pricing", 300), call("stock", 100), call("reviews", 200));
        List<String> all = CompletableFuture.allOf(calls.toArray(CompletableFuture[]::new))
            .thenApply(v -> calls.stream().map(CompletableFuture::join).toList())
            .join();
        long ms = (System.nanoTime() - t0) / 1_000_000;
        System.out.println("1 allOf  -> " + all + ", ~300 ms not 600: " + (ms < 500));

        // 2) a reusable helper: List<CF<T>> -> CF<List<T>>
        CompletableFuture<List<Integer>> squares = sequence(
            IntStream.rangeClosed(1, 5).mapToObj(i -> CompletableFuture.supplyAsync(() -> i * i, io)).toList());
        System.out.println("2 sequence -> " + squares.join());

        // 3) anyOf: the first to complete; the type is Object
        Object fastest = CompletableFuture.anyOf(call("replica-eu", 300), call("replica-us", 50), call("replica-ap", 200)).join();
        System.out.println("3 anyOf  -> " + fastest);

        // 4) one failure fails allOf; collect per-call fallbacks instead
        List<CompletableFuture<String>> risky = List.of(
            call("ok-1", 50),
            CompletableFuture.supplyAsync(() -> { throw new IllegalStateException("reviews down"); }, io),
            call("ok-2", 50));
        try {
            CompletableFuture.allOf(risky.toArray(CompletableFuture[]::new)).join();
        } catch (CompletionException e) {
            System.out.println("4 allOf failed: " + e.getCause().getMessage());
        }
        List<String> tolerant = risky.stream()
            .map(f -> f.exceptionally(ex -> "fallback"))
            .map(CompletableFuture::join).toList();
        System.out.println("4 with fallbacks -> " + tolerant);
        io.shutdown();
    }

    static <T> CompletableFuture<List<T>> sequence(List<CompletableFuture<T>> fs) {
        return CompletableFuture.allOf(fs.toArray(CompletableFuture[]::new))
            .thenApply(v -> fs.stream().map(CompletableFuture::join).collect(Collectors.toList()));
    }
    static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { throw new CompletionException(e); } }
}
// prints:
// 1 allOf  -> [pricing, stock, reviews], ~300 ms not 600: true
// 2 sequence -> [1, 4, 9, 16, 25]
// 3 anyOf  -> replica-us
// 4 allOf failed: reviews down
// 4 with fallbacks -> [ok-1, fallback, ok-2]`,
      note: '<ul><li><b>allOf</b>: you call N services in parallel and need every answer. It returns <code>CompletableFuture&lt;Void&gt;</code>, so read the results with <code>join()</code> afterwards. Those futures are done, so <code>join()</code> doesn’t block. If any input fails, <code>allOf</code> fails too.</li><li><b>anyOf</b>: the first one to finish wins (the fastest replica). It returns <code>Object</code> and does not cancel the others.</li></ul>' },
    { title: 'Errors · exceptionally, handle, whenComplete', lang: 'java', code: `import java.util.concurrent.*;

public class Main {
    static CompletableFuture<Integer> parse(String s) {
        return CompletableFuture.supplyAsync(() -> Integer.parseInt(s));
    }

    public static void main(String[] args) {
        // 1) exceptionally: fallback only on failure
        System.out.println("1 ok     -> " + parse("7").exceptionally(ex -> -1).join());
        System.out.println("1 failed -> " + parse("x").exceptionally(ex -> -1).join());

        // 2) what the handler receives: a CompletionException wrapping the cause
        parse("x").exceptionally(ex -> {
            System.out.println("2 got " + ex.getClass().getSimpleName() + " caused by " + ex.getCause().getClass().getSimpleName());
            return 0;
        }).join();

        // 3) handle: one function for both outcomes
        for (String in : new String[] {"8", "oops"}) {
            String r = parse(in).handle((v, ex) -> ex == null ? "value " + v : "error, default 0").join();
            System.out.println("3 handle(" + in + ") -> " + r);
        }

        // 4) whenComplete: observe, but the failure is still there afterwards
        CompletableFuture<Integer> observed = parse("bad").whenComplete((v, ex) ->
            System.out.println("4 whenComplete saw failure: " + (ex != null)));
        try {
            observed.join();
        } catch (CompletionException e) {
            System.out.println("4 join still throws: " + e.getCause().getClass().getSimpleName());
        }

        // 5) recovery position matters: later stages are skipped until a handler
        String r = CompletableFuture.supplyAsync(() -> { if (true) throw new IllegalStateException("step 1"); return "a"; })
            .thenApply(s -> s + "-step2")                 // skipped
            .exceptionally(ex -> "recovered from " + ex.getCause().getMessage())
            .thenApply(s -> s + " -> step3 runs")         // runs on the recovered value
            .join();
        System.out.println("5 " + r);

        // 6) get() throws the checked ExecutionException instead of CompletionException
        try {
            parse("nope").get();
        } catch (ExecutionException e) {
            System.out.println("6 get() -> ExecutionException(" + e.getCause().getClass().getSimpleName() + ")");
        } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }
}
// prints:
// 1 ok     -> 7
// 1 failed -> -1
// 2 got CompletionException caused by NumberFormatException
// 3 handle(8) -> value 8
// 3 handle(oops) -> error, default 0
// 4 whenComplete saw failure: true
// 4 join still throws: NumberFormatException
// 5 recovered from step 1 -> step3 runs
// 6 get() -> ExecutionException(NumberFormatException)`,
      note: '<ul><li><b>exceptionally</b>: recovers from a failure with a fallback value. Skipped on success.</li><li><b>handle</b>: always runs, sees the value or the error, and returns a new value.</li><li><b>whenComplete</b>: always runs, for side effects (logs, metrics). It passes the original outcome through unchanged.</li></ul>Inside the chain, errors usually arrive wrapped in <code>CompletionException</code>.' },
    { title: 'Timeouts · orTimeout and completeOnTimeout (Java 9+)', lang: 'java', code: `import java.util.concurrent.*;

public class Main {
    static ExecutorService io = Executors.newFixedThreadPool(4);

    static CompletableFuture<String> remote(String v, long ms) {
        return CompletableFuture.supplyAsync(() -> {
            try { Thread.sleep(ms); } catch (InterruptedException e) { throw new CompletionException(e); }
            return v;
        }, io);
    }

    public static void main(String[] args) {
        // 1) fast enough: the timeout is irrelevant
        System.out.println("1 " + remote("fast answer", 50).orTimeout(500, TimeUnit.MILLISECONDS).join());

        // 2) orTimeout: fails with TimeoutException
        try {
            remote("slow answer", 1_000).orTimeout(100, TimeUnit.MILLISECONDS).join();
        } catch (CompletionException e) {
            System.out.println("2 orTimeout -> " + e.getCause().getClass().getSimpleName());
        }

        // 3) orTimeout + exceptionally: fallback on timeout (or any other failure)
        String price = remote("12.50", 1_000)
            .orTimeout(100, TimeUnit.MILLISECONDS)
            .exceptionally(ex -> ex instanceof TimeoutException ? "cached 12.00" : "n/a")
            .join();
        System.out.println("3 price -> " + price);

        // 4) completeOnTimeout: a default value, no exception at all
        String recs = remote("[personalised]", 1_000)
            .completeOnTimeout("[bestsellers]", 100, TimeUnit.MILLISECONDS)
            .join();
        System.out.println("4 recommendations -> " + recs);

        // 5) a timeout per call inside a fan-out keeps one slow service from stalling the page
        CompletableFuture<String> a = remote("profile", 50).completeOnTimeout("profile?", 200, TimeUnit.MILLISECONDS);
        CompletableFuture<String> b = remote("ads", 2_000).completeOnTimeout("no ads", 200, TimeUnit.MILLISECONDS);
        long t0 = System.nanoTime();
        String pageParts = a.thenCombine(b, (x, y) -> x + " + " + y).join();
        System.out.println("5 page -> " + pageParts + ", under 1 s: " + ((System.nanoTime() - t0) / 1_000_000 < 1_000));
        io.shutdownNow();                     // the slow tasks are still sleeping; interrupt them
    }
}
// prints:
// 1 fast answer
// 2 orTimeout -> TimeoutException
// 3 price -> cached 12.00
// 4 recommendations -> [bestsellers]
// 5 page -> profile + no ads, under 1 s: true`,
      note: '<ul><li><b>orTimeout</b>: past the deadline, the call counts as failed (<code>TimeoutException</code>). Pair it with <code>exceptionally</code> for a fallback.</li><li><b>completeOnTimeout</b>: past the deadline, use a default value, with no exception. Good for optional extras like recommendations.</li></ul>Neither one stops the slow task. Set a timeout on the underlying client too.' },
    { title: 'Executors · the common pool vs your own', lang: 'java', code: `import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    static ThreadFactory named(String prefix) {
        AtomicInteger n = new AtomicInteger();
        return r -> { Thread t = new Thread(r, prefix + n.incrementAndGet()); t.setDaemon(true); return t; };
    }
    static String where() {
        String n = Thread.currentThread().getName();
        return n.startsWith("ForkJoinPool.commonPool") ? "commonPool" : n.replaceAll("\\\\d+$", "N");
    }

    public static void main(String[] args) {
        ExecutorService io  = Executors.newFixedThreadPool(4, named("io-"));
        ExecutorService cpu = Executors.newFixedThreadPool(2, named("cpu-"));

        // 1) no executor -> common pool
        System.out.println("1 supplyAsync()          runs on " + CompletableFuture.supplyAsync(Main::where).join());

        // 2) your own executor
        System.out.println("2 supplyAsync(io)        runs on " + CompletableFuture.supplyAsync(Main::where, io).join());

        // 3) hop between pools: I/O on io-*, heavy CPU step on cpu-*
        String hops = CompletableFuture.supplyAsync(() -> "fetched on " + where(), io)
            .thenApplyAsync(s -> s + ", parsed on " + where(), cpu)
            .join();
        System.out.println("3 " + hops);

        // 4) thenApplyAsync WITHOUT an executor goes back to the common pool
        String back = CompletableFuture.supplyAsync(() -> 1, io)
            .thenApplyAsync(x -> where())
            .join();
        System.out.println("4 thenApplyAsync()       runs on " + back);

        // 5) a callback added after completion runs on the calling thread
        CompletableFuture<String> done = CompletableFuture.completedFuture("x");
        System.out.println("5 thenApply on done CF   runs on " + done.thenApply(s -> where()).join());

        System.out.println("common pool parallelism  = cores - 1 (here " + ForkJoinPool.commonPool().getParallelism() + ")");
        io.shutdown(); cpu.shutdown();
    }
}
// prints:
// 1 supplyAsync()          runs on commonPool
// 2 supplyAsync(io)        runs on io-N
// 3 fetched on io-N, parsed on cpu-N
// 4 thenApplyAsync()       runs on commonPool
// 5 thenApply on done CF   runs on main
// common pool parallelism  = cores - 1 (here 3)     <- depends on the machine (minimum 1)`,
      note: 'Without an executor argument, async stages run on <code>ForkJoinPool.commonPool()</code>. That pool is sized for CPU work (cores − 1), and the whole JVM shares it. Pass your own executor for blocking I/O. Name its threads, so you can find them in thread dumps. The non-<code>Async</code> callbacks run on whichever thread completed the previous stage.' }
  ]
});
