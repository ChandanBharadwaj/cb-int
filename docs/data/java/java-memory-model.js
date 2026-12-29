IA.register({
  track: 'java',
  slug: 'java-memory-model',
  title: 'Java Memory Model',
  tagline: 'The Java Memory Model (JMM) answers one question: <b>when is a write in one thread sure to be seen by a read in another?</b> Answer: when an ordering link (<i>happens-before</i>) connects them. Without that link, the just-in-time (JIT) compiler and the CPU may reorder, cache or delay writes. Your code then reads stale values or half-built objects.',
  tldr: {
    problem: 'Some concurrency bugs pass every test. A stop flag is never seen. A singleton’s fields read as zero. A counter loses updates. These bugs appear only under load, after the JIT has compiled the hot code, or on another CPU family (x86 → ARM).',
    model: 'Each thread runs its own code in order. Another thread sees its writes only through a <b>happens-before</b> chain. The main links: an unlock → a later lock of the same lock. A volatile write → a later read of the same variable. <code>start()</code> → the new thread. The thread’s work → <code>join()</code>. Links chain together. No chain means a <b>data race</b>, and the reader may see old, new or mixed values.',
    hook: '“Why is double-checked locking broken without <code>volatile</code>?” The reference can become visible <i>before</i> the constructor’s writes. Another thread skips the lock, sees a non-null reference, and reads a half-built object.',
    facts: [
      { v: 'Java 5', l: 'Java Specification Request (JSR) 133 rewrote the memory model. It gave <code>volatile</code> its ordering rules and defined what <code>final</code> fields guarantee. Double-checked locking with volatile is safe only from Java 5 on' },
      { v: 'DRF ⇒ SC', l: 'a data-race-free (DRF) program is sequentially consistent (SC): it behaves as if threads take turns, one step at a time' },
      { v: '64-bit', l: 'plain <code>long</code>/<code>double</code> writes may be split into two 32-bit halves. <code>volatile</code> ones never are' }
    ]
  },
  intro: {
    what: 'CPUs have private caches and per-core queues of pending writes (<b>store buffers</b>). The JIT compiler turns hot bytecode into machine code while the program runs. To go faster, it reorders code and keeps values in CPU registers. Inside one thread you can’t tell: every line seems to run in order. But <b>another thread</b> can see these shortcuts. It may see writes in a different order, or not at all. The <b>Java Memory Model</b> says which reorderings are allowed. It also names the tools that forbid them: <code>volatile</code>, <code>synchronized</code>, <code>final</code> and <code>java.util.concurrent</code>.',
    analogy: { icon: '📮', title: 'Letters and a mailbox', text: 'Each thread writes letters (memory writes) and drops them in its own outbox (the store buffer). The postman empties outboxes when he likes, not always in order. You write “the parcel is in the shed”, then “go fetch it”. Your friend may get the second letter first. A <code>volatile</code> write is a registered letter. The postman must first deliver everything you wrote <i>before</i> it.' },
    steps: [
      { t: 'One thread: no surprises', d: 'Within a thread, the JIT may reorder freely. It only makes changes that the thread itself can’t notice.' },
      { t: 'Two threads: a race', d: 'Two threads touch the same variable, at least one writes, and nothing orders them. That is a <b>data race</b>. The reader may see the old value, the new one, or (for <code>long</code>) half of each.', code: 'boolean stop;          // plain field\n// thread A: while (!stop) work();\n// thread B: stop = true;   // A may never see it' },
      { t: 'Create a happens-before link', d: 'Mark the flag <code>volatile</code>, guard both sides with the same lock, or use an <code>AtomicBoolean</code>. Then the write is sure to become visible.', code: 'volatile boolean stop;' },
      { t: 'Publish objects safely', d: 'Hand an object to other threads through a volatile field, a lock, a concurrent collection or a static initializer. Or make it immutable with <code>final</code> fields.' }
    ],
    terms: [
      ['happens-before', 'A promise that action A’s effects are visible to action B, and A comes first. It is built from a few rules that chain together.'],
      ['data race', 'Two accesses to one variable from different threads, at least one a write, with nothing ordering them.'],
      ['volatile', 'A field whose reads and writes are atomic, ordered, and seen by all threads in one global order.'],
      ['safe publication', 'Making an object’s reference and its contents visible to another thread together. <i>Publication</i> means handing a reference to other threads.'],
      ['store buffer', 'A per-core queue of writes not yet in the cache. A core can run a later read <i>before</i> its own earlier writes reach other cores.'],
      ['reordering', 'Running or showing memory operations in a different order than the source code. The compiler or the CPU can do it.']
    ]
  },
  visual: {
    title: 'Watch writes sit in store buffers, and volatile create happens-before',
    caption: 'Pick a test, choose <b>plain</b> or <b>volatile</b>, and press Play or Step. Writes wait in each thread’s store buffer before they reach memory. Reads come from memory or from the thread’s own buffer. Green arrows are happens-before links. The widget shows what the JMM <i>allows</i>. A real JIT and CPU pick one of those outcomes.'
  },
  gotchas: [
    { trap: 'A stop flag without volatile may never be seen', code: `private boolean running = true;
public void run() { while (running) { process(); } }   // JIT may hoist the read
public void stop() { running = false; }`, why: 'Nothing orders the write with the reads. So the JIT may read <code>running</code> once, before the loop, and loop forever. This usually starts only after C2 (HotSpot’s optimizing JIT compiler) compiles the loop, so short tests pass. A <code>println</code> in the loop often hides the bug by accident.', fix: 'Use <code>volatile boolean running</code> or an <code>AtomicBoolean</code>. For tasks, prefer interruption: <code>while (!Thread.currentThread().isInterrupted())</code>.' },
    { trap: '<code>volatile</code> doesn’t make <code>count++</code> atomic', code: `volatile long hits;
hits++;   // read, add, write: two threads can read the same value`, why: 'Volatile makes each single read or write visible and ordered. But <code>++</code> is three steps: read, add, write. Another thread can write in between, and that update is lost.', fix: '<ul><li><code>AtomicLong.incrementAndGet()</code> for an exact count.</li><li><code>LongAdder</code> for a hot counter many threads update.</li><li>Or a lock. See <a href="concurrency-bugs.html">Concurrency bugs</a>.</li></ul>' },
    { trap: 'Double-checked locking without volatile', code: `private static Helper inst;            // not volatile
static Helper get() {
    if (inst == null)                         // racy read, outside the lock
        synchronized (Helper.class) {
            if (inst == null) inst = new Helper();
        }
    return inst;                              // may be non-null but half-built
}`, why: 'The reference may become visible before the constructor’s field writes. The first check runs outside the lock. So the reader has no happens-before link to the writer. It may see the object’s fields at their default values (0, null).', fix: 'Make <code>inst</code> <code>volatile</code> (correct since Java 5). Better: use the holder idiom or an enum. Both rely on class initialization, which the JVM makes thread-safe.' },
    { trap: 'Letting <code>this</code> escape from a constructor', code: `class Listener {
    private final Config cfg;
    Listener(EventBus bus, Config cfg) {
        bus.register(this);          // another thread can call us now…
        this.cfg = cfg;              // …before this line runs
    }
}`, why: 'The final-field promise holds only for <b>properly constructed</b> objects. That means no reference to <code>this</code> escapes before the constructor ends. Starting a thread or registering a callback in the constructor breaks the promise. Another thread can then read <code>cfg</code> as null.', fix: 'Finish construction first, then register. Use a static factory or a separate <code>start()</code> method. In Spring, use <code>@PostConstruct</code> or <code>SmartLifecycle</code>.' },
    { trap: 'A volatile reference doesn’t protect later changes to the object', code: `volatile Map<String, Rule> rules = new HashMap<>();
rules.put("x", r);   // other threads read the map concurrently: still a race`, why: 'Volatile orders the write of the <i>reference</i> only. Changing the object after publishing it creates new, unordered writes. A reader may see a <code>HashMap</code> in the middle of a resize.', fix: 'Publish immutable snapshots. Build a new map, wrap it with <code>Map.copyOf</code>, then assign it to the volatile field. Or use a concurrent collection.' },
    { trap: 'Locking on different objects gives no ordering', code: `synchronized (a) { x = 1; }      // thread 1
synchronized (b) { print(x); }   // thread 2: no edge with thread 1`, why: 'The lock rule works per lock. An unlock links only to a later lock of the <b>same</b> lock. Two different locks give two unrelated orders.', fix: 'Guard each piece of shared state with exactly one lock. Write down which one (<code>@GuardedBy("lock")</code>).' }
  ],
  scenarios: [
    { title: 'Workers ignore the drain flag after a few minutes of uptime',
      symptom: 'On deploy, an admin endpoint sets a flag that tells old pods to “drain” (stop taking work). In staging it works. In production the workers keep computing until Kubernetes force-kills the pod (SIGKILL).',
      diagnose: `// worker loop: pure CPU work, with no lock and no I/O inside
private boolean draining;              // set by the admin endpoint's thread
while (!draining) { score = refine(score); }
// -XX:+PrintCompilation shows Worker::run compiled by C2 (tier 4) shortly after start`,
      cause: 'The loop read a plain field. Once C2 compiled the loop, the compiled code read the flag only once. So the HTTP thread’s write was never seen. Staging restarted pods often, so the loop rarely ran long enough to reach C2. (A loop that calls <code>queue.poll()</code> usually does see the flag, because <code>poll</code> takes a lock. That is luck, not a promise about your flag.)',
      fix: 'Make the flag <code>volatile</code> or an <code>AtomicBoolean</code>. Or stop the workers through executor shutdown, and check the interrupt flag in the loop. The JMM orders that for you.',
      fixCode: `private volatile boolean draining;   // write → read is now a happens-before edge

// or: let the executor do it
workerPool.shutdownNow();            // sets each worker's interrupt flag
while (!Thread.currentThread().isInterrupted()) { score = refine(score); }` },
    { title: 'Rare NullPointerException after moving to ARM (Graviton) nodes',
      symptom: 'After a move from x86 to ARM servers (Amazon’s Graviton), about one request in a few million fails. It throws a <code>NullPointerException</code> (NPE) on <code>settings.region()</code>, right after a settings reload.',
      diagnose: `class SettingsHolder {
    Settings current;                       // plain field
    void reload() { Settings s = new Settings(); s.region = load(); current = s; }
}
// Settings.region is a non-final field`,
      cause: 'Unsafe publication. x86 never reorders one store with another, so the bug stayed hidden there. ARM has looser ordering rules. ARM (and the JIT) may make the reference visible before the <code>region</code> write. The code was always wrong. The new hardware stopped hiding it.',
      fix: 'Publish an immutable object through a volatile field. A <code>record</code> has final fields, so even a racing reader sees them set. The volatile field also makes readers see the latest snapshot.',
      fixCode: `record Settings(String region, Duration timeout) {}

class SettingsHolder {
    private volatile Settings current = Settings.defaults();
    void reload() { current = new Settings(loadRegion(), loadTimeout()); }
    Settings get() { return current; }
}` },
    { title: 'A request counter is 3% lower than the access log',
      symptom: 'An in-house metric counts requests with a <code>volatile long</code>. Under load it reports far fewer requests than the load balancer logs.',
      diagnose: `private volatile long requests;
void onRequest() { requests++; }   // 200 request threads`,
      cause: 'Volatile makes each read and each write visible. But <code>++</code> is a read followed by a write. Two threads both read 41, and both write 42. One update is lost. More threads competing means more lost updates.',
      fix: 'Use <code>LongAdder</code> for a hot counter. Use <code>AtomicLong</code> when you need the exact value after each increment. Or use Micrometer’s <code>Counter</code>, which is built on these.',
      fixCode: `private final LongAdder requests = new LongAdder();
void onRequest() { requests.increment(); }
long total() { return requests.sum(); }` }
  ],
  puzzles: [
    { kind: 'predict', q: 'No volatile, no locks. What does this print?', code: `public class Main {
    static int a;
    static int b;

    public static void main(String[] args) throws Exception {
        a = 1;
        Thread t = new Thread(() -> { b = a + 1; });
        t.start();
        t.join();
        System.out.println(a + " " + b);
    }
}`, options: ['1 2', '1 1', '0 1', 'Could be any of these'], answer: 0, run: true, expect: '1 2', explain: 'Two rules cover this. Everything before <code>t.start()</code> is visible to the new thread, so it reads <code>a = 1</code>. Everything the thread did is visible after <code>t.join()</code> returns, so main reads <code>b = 2</code>. The output is always <b>1 2</b>, even with plain fields.' },
    { kind: 'predict', q: 'Plain fields again, this time through an executor. Output?', code: `import java.util.concurrent.*;

public class Main {
    static int[] data = new int[3];

    public static void main(String[] args) throws Exception {
        ExecutorService ex = Executors.newSingleThreadExecutor();
        data[0] = 10;
        Future<Integer> f = ex.submit(() -> { data[1] = data[0] * 2; return data[1] + 1; });
        data[2] = f.get();
        System.out.println(data[0] + " " + data[1] + " " + data[2]);
        ex.shutdown();
    }
}`, options: ['10 20 21', '10 0 21', '10 20 1', 'Not guaranteed: data race'], answer: 0, run: true, expect: '10 20 21', explain: '<code>java.util.concurrent</code> promises ordering here. Work before <code>submit</code> is visible to the task. The task’s work is visible after <code>Future.get()</code> returns. So the task sees 10, and main sees 20: <b>10 20 21</b>. That is why handing work to an executor needs no extra volatile.' },
    { kind: 'concept', q: 'x and y are plain <code>int</code> fields, both 0. Thread 1 runs <code>x = 1; r1 = y;</code>. Thread 2 runs <code>y = 1; r2 = x;</code>. Which outcome is allowed by the JMM?', options: ['Only (r1, r2) = (1, 1)', '(0, 1), (1, 0) and (1, 1), but never (0, 0)', 'All four, including (0, 0)', 'It throws a ConcurrentModificationException'], answer: 2, explain: 'With plain fields this is a data race, and <b>(0, 0)</b> is allowed. It even happens on x86. Each store waits in its core’s store buffer while the next load reads the old value from memory. Make x and y <code>volatile</code>, and (0, 0) becomes impossible. All volatile accesses fall into one total order.' },
    { kind: 'concept', q: '<code>boolean stop</code> is a plain field. A worker runs <code>while (!stop) { i++; }</code>; main sleeps one second and sets <code>stop = true</code>. What can happen?', options: ['The worker always stops within a second', 'The worker may loop forever', 'The JVM throws IllegalMonitorStateException', 'The worker stops but i is reset to 0'], answer: 1, explain: 'Nothing links the write to the read. So the JIT may move the read out of the loop: <code>if (!stop) while (true) i++;</code>. This is a classic real-world hang that starts after C2 compiles the loop. <code>volatile</code> forbids this rewrite.' },
    { kind: 'concept', q: 'Two threads each run <code>for (int i = 0; i &lt; 10_000; i++) counter++;</code> on a <code>volatile int counter</code>, then both are joined. The final value is:', options: ['Exactly 20,000', 'At most 20,000, often less', 'At least 20,000', 'Always 10,000'], answer: 1, explain: 'Each <code>++</code> is a volatile read, then a volatile write. The other thread can write in between, and one increment is lost. Volatile gives visibility, not atomicity. <code>AtomicInteger.incrementAndGet()</code> gives exactly 20,000.' },
    { kind: 'concept', q: '<code>class P { final int x; int y; P() { x = 1; y = 2; } }</code>. Thread 1 does <code>shared = new P();</code> through a <b>plain</b> field; thread 2 reads <code>shared</code> and sees it non-null. What is guaranteed?', options: ['x == 1 and y == 2', 'x == 1; y may be 0 or 2', 'Nothing: both may be 0', 'y == 2; x may be 0'], answer: 1, explain: 'Say a constructor finishes without leaking <code>this</code>. Then any thread that sees the reference also sees the final fields’ values. That holds even through a data race. Non-final fields get no such promise. That is why immutable objects with all-final fields are safe to share.' },
    { kind: 'concept', q: 'Which of these does <b>not</b> create a happens-before edge from thread A’s write to thread B’s read?', options: ['A unlocks monitor M; B later locks M', 'A writes volatile v; B later reads v', 'A writes inside synchronized(lockA); B reads inside synchronized(lockB)', 'A puts into a ConcurrentHashMap; B gets that key'], answer: 2, explain: 'The lock rule works per lock. Two different locks give two unrelated orders, so there is <b>no link</b>. Concurrent collections promise that an insert is visible to a later read of that element.' },
    { kind: 'concept', q: 'Why is double-checked locking safe once the field is <code>volatile</code>?', options: ['volatile makes the constructor run atomically', 'The volatile write of the reference is a release: the constructor’s writes are visible to any thread whose volatile read sees the reference', 'volatile prevents two threads from entering the synchronized block', 'It isn’t; DCL is always broken'], answer: 1, explain: 'In program order, the constructor’s writes come before the volatile write. The volatile write links to every later volatile read of the field. So a reader who sees the reference also sees the fully built object. Before Java 5, volatile didn’t promise this. That is why old articles call double-checked locking (DCL) broken.' }
  ],
  interview: [
    { q: 'What is happens-before? Name the main rules.', a: '<p>It is an ordering between actions. If A happens-before B, B sees A’s effects. The rules:</p><ul><li><b>Program order</b>: each action comes before the next one in the same thread.</li><li><b>Lock</b>: an unlock → a later lock of the same lock.</li><li><b>Volatile</b>: a write → a later read of the same variable.</li><li><b>Thread start</b>: <code>start()</code> → the new thread’s first action.</li><li><b>Thread end</b>: the thread’s last action → <code>join()</code> returning.</li><li><b>Interrupt</b>: <code>interrupt()</code> → the thread noticing it.</li><li><b>Transitivity</b>: links chain together.</li></ul><p><code>java.util.concurrent</code> adds more: submit → task, task → <code>Future.get</code>, put → take, countDown → await.</p>', lvl: 'core' },
    { q: 'What exactly does <code>volatile</code> guarantee?', a: '<ul><li><b>Visibility</b>: a read sees the latest write.</li><li><b>Ordering</b>: earlier writes can’t move after a volatile write. Later reads can’t move before a volatile read. All volatile accesses form one total order.</li><li><b>Atomic single access</b>, including <code>long</code>/<code>double</code>.</li></ul><p>It doesn’t make compound actions atomic, such as <code>++</code> or check-then-act. It doesn’t give mutual exclusion.</p>', fu: 'When is volatile enough? (When there is one writer, or writes don’t depend on the current value. Examples: a flag, or publishing an immutable snapshot.)', lvl: 'core' },
    { q: 'Why was double-checked locking broken, and what are the correct alternatives?', a: '<p><code>inst = new Helper()</code> means three steps: allocate, run the constructor, write the reference. Nothing stops the reference write from becoming visible first. A thread doing the unlocked first check can see a non-null object whose fields still hold defaults. Fixes:</p><ul><li>Make the field <code>volatile</code> (Java 5+).</li><li>Use the <b>holder idiom</b> (<code>static class Holder { static final Helper I = new Helper(); }</code>). It relies on thread-safe class initialization.</li><li>Use an <b>enum</b>.</li><li>In Spring, let the container create the singleton bean.</li></ul>', lvl: 'core' },
    { q: 'What are the ways to safely publish an object?', a: '<ul><li>Set it up in a static initializer (the JVM locks class initialization).</li><li>Store the reference in a <code>volatile</code> field or an <code>AtomicReference</code>.</li><li>Store it in a <code>final</code> field of a properly constructed object.</li><li>Store it in a field guarded by a lock that readers also take.</li><li>Put it in a thread-safe collection, or hand it to an executor.</li></ul><p>Immutable objects (all fields final, no <code>this</code> escape) are safe even through a race. Readers may still see an older reference.</p>', lvl: 'core' },
    { q: 'Explain final-field semantics.', a: '<p>At the end of a constructor, the final fields are “frozen”. A thread that gets the reference <i>after</i> that sees the frozen values. It also sees objects reachable through those fields, as they were at the freeze. No locking is needed. Conditions:</p><ul><li><code>this</code> must not escape during construction.</li><li>Non-final fields and later changes aren’t covered.</li><li>Changing a final field through reflection breaks the promise. Java 26+ warns when code does this (JDK Enhancement Proposal, JEP 500).</li></ul>', lvl: 'deep' },
    { q: 'Is <code>synchronized</code> about “flushing caches to main memory”?', a: '<p>That picture is common but misleading. The hardware keeps CPU caches in sync (cache coherence). Stale reads really come from two places. One is the <b>compiler</b>: values kept in registers, and reordered code. The other is <b>store buffers</b> and out-of-order execution in the CPU. Locks and volatiles limit both. The JIT may not move memory accesses across them. It also adds barrier instructions (fences) where the CPU needs them. The JMM itself talks only about happens-before, not caches.</p>', lvl: 'deep' },
    { q: 'How does HotSpot implement volatile on x86 and on ARM?', a: '<p>x86 reorders only one case: a store with a later load. So HotSpot uses plain <code>mov</code> instructions for volatile loads and stores. It adds a full fence after a volatile store (often <code>lock addl $0,(rsp)</code>). On AArch64 (64-bit ARM), it uses load-acquire and store-release instructions (<code>ldar</code>/<code>stlr</code>). On both, the JIT won’t reorder code across volatile accesses.</p>', lvl: 'deep' },
    { q: 'What is a data race, and what does “DRF-SC” promise?', a: '<p>A data race is two accesses to one variable from different threads, at least one a write, with no happens-before order. The JMM promises “data-race-free implies sequentially consistent” (<i>DRF-SC</i>). If your program has no races, it behaves as if threads take turns, one statement at a time. Racy programs still get a few promises: no values made out of thin air, and type safety. Beyond that, a racy read may return any value that some write stored.</p>', lvl: 'deep' },
    { q: 'What are VarHandle access modes?', a: '<p>Since Java 9, a <code>VarHandle</code> gives graded ordering on any field or array element:</p><ul><li><b>plain</b>: no promises.</li><li><b>opaque</b>: no torn values, and the write is seen eventually.</li><li><b>acquire/release</b>: one-way ordering, like a lock. Enough for passing a message from one thread to another.</li><li><b>volatile</b>: full ordering.</li></ul><p>It also has atomic compare-and-set (CAS), <code>getAndAdd</code> and more. The <code>Atomic*</code> classes use these inside. In app code, <code>volatile</code> and <code>Atomic*</code> are usually enough.</p>', lvl: 'deep' },
    { q: 'Can a reader see a “torn” long?', a: '<p>Yes, in theory. Java allows a non-volatile <code>long</code> or <code>double</code> write to be split into two 32-bit writes. A racing reader could then see half of one value and half of another. On 64-bit HotSpot this doesn’t happen in practice, but the rules allow it. Volatile <code>long</code>/<code>double</code> fields, and all references, are always read and written whole.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Lazy singletons, three correct ways', lang: 'java', code: `// 1) Holder idiom: lazy and lock-free after init; class init is thread-safe
final class Registry {
    private Registry() {}
    private static final class Holder { static final Registry INSTANCE = new Registry(); }
    static Registry get() { return Holder.INSTANCE; }   // Holder initialized on first call
}

// 2) Volatile double-checked locking (Java 5+)
final class Client {
    private static volatile Client inst;
    static Client get() {
        Client c = inst;                       // one volatile read on the fast path
        if (c == null) {
            synchronized (Client.class) {
                c = inst;
                if (c == null) inst = c = new Client();
            }
        }
        return c;
    }
}

// 3) Enum: serialization- and reflection-safe
enum Clock { INSTANCE; Instant now() { return Instant.now(); } }`, note: 'In Spring, the container creates singleton beans and publishes them safely to request threads. You rarely need these by hand.' },
    { title: 'Copy-on-write config snapshots', lang: 'java', code: `record RoutingTable(Map<String, URI> routes, Instant loadedAt) {
    RoutingTable { routes = Map.copyOf(routes); }   // immutable, final fields
}

@Component
class Routes {
    private final AtomicReference<RoutingTable> table =
            new AtomicReference<>(new RoutingTable(Map.of(), Instant.EPOCH));

    URI resolve(String key) { return table.get().routes().get(key); }   // lock-free reads

    @Scheduled(fixedDelay = 30_000)
    void reload() {
        Map<String, URI> fresh = loadFromDb();             // build off to the side
        table.set(new RoutingTable(fresh, Instant.now()));  // publish atomically
    }
}`, note: 'Readers never see a half-updated table. They see either the old snapshot or the new one. Use <code>updateAndGet</code> if a new table depends on the current one.' },
    { title: 'Acquire/release message passing with VarHandle', lang: 'java', code: `final class Mailbox {
    private Object payload;                  // plain
    private boolean ready;                   // accessed through READY
    private static final VarHandle READY;
    static {
        try { READY = MethodHandles.lookup().findVarHandle(Mailbox.class, "ready", boolean.class); }
        catch (ReflectiveOperationException e) { throw new ExceptionInInitializerError(e); }
    }

    void send(Object p) {
        payload = p;                         // plain write…
        READY.setRelease(this, true);        // …made visible by the release
    }

    Object poll() {
        if ((boolean) READY.getAcquire(this)) return payload;   // acquire pairs with release
        return null;
    }
}`, note: 'One producer, one consumer. This gives the same result as a <code>volatile</code> flag, without the full fence. Use it only when profiling shows the fence costs too much.' }
  ]
});
