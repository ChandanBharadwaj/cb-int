IA.register({
  track: 'java',
  slug: 'concurrent-collections',
  title: 'Concurrent collections',
  tagline: 'A thread-safe collection makes <b>each call</b> safe, not your sequence of calls. Learn the methods that do a whole job in one step: <code>computeIfAbsent</code>, <code>merge</code>, <code>offer</code> with a timeout. Then learn each structure’s trade-off:<ul><li>CopyOnWrite collections make every write copy the whole array.</li><li>BlockingQueues make producers wait when the queue is full.</li><li>Skip lists keep keys sorted without locks.</li></ul>',
  tldr: {
    problem: 'Code that uses ConcurrentHashMap can still go wrong:<ul><li>it loses updates;</li><li>it floods a backend with duplicate calls;</li><li>it blocks many threads behind one locked bin.</li></ul>A queue with no size limit can fill the heap. None of this shows up in a single-threaded unit test.',
    model: '<ul><li><b>ConcurrentHashMap</b>: reads take no lock. A write to an empty slot (a <i>bin</i>) uses one compare-and-swap (CAS). A write to a non-empty bin locks that bin’s first node. During a resize, threads help each other move bins.</li><li><b>CopyOnWrite</b>: every write copies the array, so readers loop over a frozen snapshot.</li><li><b>BlockingQueue</b>: one lock plus two wait conditions, <code>notFull</code> and <code>notEmpty</code>.</li><li><b>ConcurrentSkipList</b>: a sorted linked list with random shortcut levels.</li></ul>',
    hook: '“Is <code>if (!map.containsKey(k)) map.put(k, v)</code> safe on a ConcurrentHashMap?” No. Each call is safe, but another thread can act in the gap between them. Use <code>putIfAbsent</code> or <code>computeIfAbsent</code>.',
    facts: [
      { v: 'no nulls', l: 'ConcurrentHashMap rejects null keys and values. <code>get(k) == null</code> must mean “absent”, because without a lock a follow-up <code>containsKey</code> could see a different map' },
      { v: 'Java 8', l: 'replaced Java 7’s 16 locked Segments with one lock per bin, CAS, and trees in long bins. <code>size()</code> now sums a striped counter, the idea behind <code>LongAdder</code>' },
      { v: '2³¹ − 1', l: 'the default capacity of <code>LinkedBlockingQueue</code>, which <code>Executors.newFixedThreadPool</code> uses. In practice, no limit at all' }
    ]
  },
  intro: {
    what: 'When several threads share one collection, a plain HashMap or ArrayList can lose data or corrupt itself. The <code>java.util.concurrent</code> package has collections built for sharing. They protect their own internal state. But you still need methods that do the <b>whole job in one call</b>.',
    analogy: { icon: '🏦', title: 'A bank with many tellers', text: 'Each teller (a thread) can safely read your balance, and safely write a new one. Those are single, safe calls. Now say two tellers each read “€100”, add €10, and write “€110”. One deposit is lost. The bank needs one “deposit €10” operation. <code>merge</code> and <code>compute</code> are that operation.' },
    steps: [
      { t: 'Choose the structure by access pattern', d: '<ul><li>Look up by key → ConcurrentHashMap.</li><li>A list you mostly read → CopyOnWriteArrayList.</li><li>Producer/consumer → a BlockingQueue.</li><li>Sorted keys → ConcurrentSkipListMap.</li></ul>' },
      { t: 'Use the compound operations', d: 'They read and write a key in one atomic step.', code: 'counts.merge(word, 1, Integer::sum);\ncache.computeIfAbsent(id, this::load);\nmap.putIfAbsent(k, v);' },
      { t: 'Bound your queues', d: 'Put a queue between a fast producer and a slow consumer, and it grows until memory runs out. A size limit stops that.' },
      { t: 'Accept weakly consistent views', d: 'Iterators and <code>size()</code> reflect the collection at some moment during the call. They never throw <code>ConcurrentModificationException</code>. They may or may not show changes made meanwhile.' }
    ],
    terms: [
      ['atomic', 'Happens as one indivisible step: no other thread sees it half done.'],
      ['check-then-act', 'Reading state, then acting on it in a separate call. Unsafe unless both run under one lock.'],
      ['CAS', 'Compare-and-swap: a CPU instruction that writes a new value only if the old value is still what you expected.'],
      ['LongAdder', 'A counter that spreads increments over several cells, so threads rarely update the same memory. Reading it sums the cells.'],
      ['backpressure', 'Slowing a producer when the consumer can’t keep up, for example by blocking on a full queue.'],
      ['weakly consistent', 'An iterator that tolerates changes made while it runs. It may or may not show them.']
    ]
  },
  visual: {
    title: 'Two threads, one collection',
    caption: 'Pick a scenario and press Play. Thread T1 is on the left, T2 on the right, and the shared structure in the middle. Most scenarios show the broken pattern first, then the one-step fix.'
  },
  gotchas: [
    { trap: 'Check-then-act on a concurrent map', code: `if (!cache.containsKey(id)) cache.put(id, load(id));   // two loads, last one wins
Integer n = hits.get(p); hits.put(p, n == null ? 1 : n + 1);  // lost updates`, why: 'Each call is safe on its own. The sequence isn’t. Another thread can act between your read and your write.', fix: 'Use one atomic call:<ul><li><code>computeIfAbsent</code>, <code>compute</code> or <code>merge</code>;</li><li><code>putIfAbsent</code>;</li><li><code>replace(k, old, new)</code>.</li></ul>For hot counters, use <code>ConcurrentHashMap&lt;K, LongAdder&gt;</code>.' },
    { trap: 'Slow or re-entrant work inside compute*', code: `cache.computeIfAbsent(id, k -> http.get("/rates/" + k));   // holds the bin lock
cache.computeIfAbsent(a, k -> cache.computeIfAbsent(b, …));  // same map inside: don’t`, why: 'The function runs while the bin is locked. Every thread that writes to that bin waits, not only threads with the same key. Touching the same map from inside the function can deadlock. On Java 9+ it may instead throw <code>IllegalStateException: Recursive update</code>.', fix: 'Keep functions short and free of side effects. For slow loads, store a <code>CompletableFuture</code> and complete it outside the lock. Or use the Caffeine library’s <code>LoadingCache</code>.' },
    { trap: '<code>putIfAbsent(k, expensive())</code> still computes the value', why: 'Java evaluates the argument before the call, every time, even when the key already exists.', fix: 'Use <code>computeIfAbsent(k, key -&gt; expensive())</code>. It runs the function only when the key is missing.' },
    { trap: 'Unbounded queues behind executors', code: `ExecutorService pool = Executors.newFixedThreadPool(8);   // LinkedBlockingQueue(Integer.MAX_VALUE)`, why: 'If tasks arrive faster than 8 threads finish them, the queue keeps growing. Wait times climb for minutes. Then the heap fills with waiting tasks and the JVM throws <code>OutOfMemoryError</code>.', fix: 'Build a <code>ThreadPoolExecutor</code> with an <code>ArrayBlockingQueue(capacity)</code> and a rejection policy. <code>CallerRunsPolicy</code> slows the sender down. Or reject the task and return HTTP 503 (Service Unavailable).' },
    { trap: 'CopyOnWriteArrayList for write-heavy data', why: 'Every <code>add</code>, <code>set</code> or <code>remove</code> copies the whole array under a lock. A 10k-element list with 1k writes/s copies 10M references a second. All those old arrays become garbage.', fix: 'Use it for data you mostly read: listeners, config, routing tables. For logs you keep adding to, use <code>ConcurrentLinkedQueue</code> or a <code>BlockingQueue</code>.' },
    { trap: 'Iterating a synchronizedList without holding its lock', code: `List<Job> jobs = Collections.synchronizedList(new ArrayList<>());
for (Job j : jobs) …          // CME or worse if another thread adds
synchronized (jobs) { for (Job j : jobs) … }   // required by the javadoc`, why: 'Only the individual methods are synchronized. The iterator isn’t. If another thread adds during the loop, the iterator throws <code>ConcurrentModificationException</code> (CME), or reads inconsistent state.', fix: 'Hold the list’s lock while looping. Or switch to a concurrent collection whose iterators tolerate changes.' },
    { trap: 'Trusting <code>size()</code> or <code>isEmpty()</code> for decisions', why: '<ul><li>On ConcurrentHashMap, they are estimates while others write.</li><li>On <code>ConcurrentLinkedQueue</code>, <code>size()</code> walks the whole queue: O(n).</li><li>On any of them, the answer can be out of date when it returns.</li></ul>', fix: 'Act in one step instead: call <code>poll()</code> and check for null, or call <code>offer</code> and check the result. On large maps, use <code>mappingCount()</code> to get a <code>long</code>.' }
  ],
  scenarios: [
    { title: 'Hundreds of threads BLOCKED in ConcurrentHashMap.computeIfAbsent',
      symptom: 'A currency exchange (FX) rate service slowed to 2 s per response. Then the whole API stopped responding. Thread dumps show most Tomcat worker threads in state BLOCKED.',
      diagnose: `"http-nio-8080-exec-112" BLOCKED (on object monitor)
   at java.util.concurrent.ConcurrentHashMap.computeIfAbsent(…)
   - waiting to lock <0x…> (a java.util.concurrent.ConcurrentHashMap$ReservationNode)
   at com.acme.fx.RateCache.get(RateCache.java:41)`,
      cause: '<code>computeIfAbsent(ccy, this::fetchRemote)</code> made a 2-second HTTP call while holding the bin lock. Every request for that currency queued behind it. So did requests for any other key in the same bin.',
      fix: 'Cache a future, not the value. Then the lock is held only while the future is inserted. Add a timeout to the remote call. A better option: Caffeine with <code>refreshAfterWrite</code>.',
      fixCode: `private final ConcurrentHashMap<String, CompletableFuture<Rate>> cache = new ConcurrentHashMap<>();

CompletableFuture<Rate> rate(String ccy) {
    CompletableFuture<Rate> f = cache.computeIfAbsent(ccy, k ->
        CompletableFuture.supplyAsync(() -> client.fetch(k), ioPool)   // returns at once
            .orTimeout(500, TimeUnit.MILLISECONDS));
    f.whenComplete((r, e) -> { if (e != null) cache.remove(ccy, f); });  // outside the lock; don't cache failures
    return f;
}` },
    { title: 'Heap fills up overnight in a report worker',
      symptom: 'Long-lived heap memory grows all night. Around 4 a.m. Kubernetes kills the pod for exceeding its memory limit. A heap dump shows millions of <code>FutureTask</code> objects held by a <code>LinkedBlockingQueue</code>.',
      diagnose: `jcmd <pid> GC.class_histogram | head
#  1:  4,812,330  …  java.util.concurrent.FutureTask
#  2:  4,812,330  …  java.util.concurrent.LinkedBlockingQueue$Node`,
      cause: 'A Kafka listener sent each record to <code>Executors.newFixedThreadPool(4)</code>, whose queue has no limit. When the database slowed down, tasks piled up in memory. Nothing slowed the listener.',
      fix: 'Use a bounded queue with <code>CallerRunsPolicy</code>. When the queue is full, the listener thread runs the task itself. While it does, it reads no new records.',
      fixCode: `ThreadPoolExecutor pool = new ThreadPoolExecutor(
    4, 4, 0, TimeUnit.SECONDS,
    new ArrayBlockingQueue<>(500),                 // bounded
    new ThreadPoolExecutor.CallerRunsPolicy());    // backpressure` },
    { title: 'GC every few hundred milliseconds from an “audit buffer”',
      symptom: 'After an audit feature shipped, garbage collection (GC) ran 20× more often. Profiling points at <code>Arrays.copyOf</code> inside <code>CopyOnWriteArrayList.add</code>.',
      cause: 'Audit events went into a <code>CopyOnWriteArrayList</code> that a job emptied every 10 s. Each add copied the whole growing array. So the garbage per batch grew with the square of the batch size.',
      fix: 'Use a queue designed for many writers and one reader that drains it.',
      fixCode: `private final ConcurrentLinkedQueue<AuditEvent> buffer = new ConcurrentLinkedQueue<>();
void record(AuditEvent e) { buffer.offer(e); }          // O(1), lock-free
@Scheduled(fixedDelay = 10_000) void flush() {
    List<AuditEvent> batch = new ArrayList<>();
    for (AuditEvent e; (e = buffer.poll()) != null; ) batch.add(e);
    if (!batch.isEmpty()) repo.saveAll(batch);
}` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print?', code: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) {
        Map<String, Integer> m = new ConcurrentHashMap<>();
        try { m.put("a", null); } catch (NullPointerException e) { System.out.print("NPE "); }
        System.out.println(m.getOrDefault("a", 0));
    }
}`, options: ['null', 'NPE 0', 'NPE null', '0'], answer: 1, run: true, expect: 'NPE 0', explain: 'ConcurrentHashMap rejects null keys and values with a <code>NullPointerException</code> (NPE). Nothing is stored, so <code>getOrDefault</code> returns 0. Because nulls are banned, a <code>get</code> that returns null always means “absent”. That keeps methods like <code>computeIfAbsent</code> simple.' },
    { kind: 'predict', q: 'Single thread. What does this print?', code: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) {
        List<Integer> l = new CopyOnWriteArrayList<>(List.of(1, 2, 3));
        for (Integer x : l) if (x == 1) l.add(4);
        System.out.println(l);
    }
}`, options: ['ConcurrentModificationException', '[1, 2, 3, 4]', '[1, 2, 3, 4, 4, 4, 4]', 'An infinite loop'], answer: 1, run: true, expect: '[1, 2, 3, 4]', explain: 'The iterator walks the array that existed when the loop started (1, 2, 3). The add creates a new array, which the loop never sees. So 4 is added exactly once: <b>[1, 2, 3, 4]</b>. With an ArrayList, the loop would throw CME.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) {
        ConcurrentHashMap<String, String> m = new ConcurrentHashMap<>();
        String v = m.computeIfAbsent("k", key -> null);
        System.out.println(v + " " + m.containsKey("k") + " " + m.size());
    }
}`, options: ['null true 1', 'NPE', 'null false 0', '"" false 0'], answer: 2, run: true, expect: 'null false 0', explain: 'If the function returns null, <code>computeIfAbsent</code> stores <b>nothing</b> and returns null. There is no NPE, because the null never enters the map. This is useful for “load it if it exists”. The catch: a lookup that found nothing is retried on every call.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) {
        ConcurrentHashMap<String, Integer> m = new ConcurrentHashMap<>(Map.of("a", 1));
        m.merge("a", 5, (oldV, newV) -> null);
        m.merge("b", 5, (oldV, newV) -> null);
        System.out.println(m);
    }
}`, options: ['{a=1, b=5}', '{b=5}', '{}', '{a=null, b=null}'], answer: 1, run: true, expect: '{b=5}', explain: 'Key "a" exists, so <code>merge</code> calls the function, which returns null. A null result <b>removes</b> the entry. Key "b" is missing, so <code>merge</code> stores 5 and never calls the function. Result: <b>{b=5}</b>.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) {
        BlockingQueue<Integer> q = new ArrayBlockingQueue<>(1);
        System.out.print(q.offer(1) + " " + q.offer(2) + " ");
        try { q.add(3); } catch (IllegalStateException e) { System.out.print("ISE "); }
        System.out.println(q.poll() + " " + q.poll());
    }
}`, options: ['true true ISE 1 2', 'true false ISE 1 null', 'true false 1 3', 'It blocks forever'], answer: 1, run: true, expect: 'true false ISE 1 null', explain: 'The queue holds one element. When it is full:<ul><li><code>offer</code> returns false;</li><li><code>add</code> throws <code>IllegalStateException("Queue full")</code> (ISE);</li><li><code>put</code> would wait.</li></ul>When it is empty, <code>poll</code> returns null and <code>take</code> would wait. BlockingQueue has four method families: throw, return a special value, wait, or wait with a timeout.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] a) {
        SynchronousQueue<Integer> q = new SynchronousQueue<>();
        System.out.println(q.offer(1) + " " + q.size() + " " + q.peek());
    }
}`, options: ['true 1 1', 'true 0 null', 'false 0 null', 'It blocks forever'], answer: 2, run: true, expect: 'false 0 null', explain: 'A SynchronousQueue stores <b>nothing</b>. An <code>offer</code> succeeds only if a consumer is already waiting in <code>take</code> or <code>poll</code>. None is, so it returns false. <code>size()</code> is always 0 and <code>peek()</code> always null. <code>Executors.newCachedThreadPool</code> uses this queue. Every task either finds an idle thread or gets a new one.' },
    { kind: 'concept', q: 'Which operation is <b>O(n)</b> on a <code>ConcurrentLinkedQueue</code>?', options: ['offer', 'poll', 'size', 'peek'], answer: 2, explain: '<code>offer</code>, <code>poll</code> and <code>peek</code> work at the ends of the linked list in O(1). <code>size()</code> walks the whole list, because the queue keeps no shared counter (one would slow down writers). The result may be out of date when it returns. The javadoc warns it is “NOT a constant-time operation”. <code>ConcurrentSkipListMap.size()</code> used to walk its list too. Current JDKs keep a LongAdder count, so it is cheap, but still only an estimate during concurrent writes.' },
    { kind: 'concept', q: 'How does ConcurrentHashMap (Java 8+) handle a put into an <b>empty</b> bin?', options: ['Locks a Segment', 'CAS of the new node into the table slot, with no lock', 'synchronized on the whole map', 'Copies the table'], answer: 1, explain: 'An empty bin is filled with one <b>CAS</b>. A non-empty bin is locked with <code>synchronized</code> on its first node. Reads never lock. During a resize, each moved bin is marked with a <code>ForwardingNode</code>. A thread that hits one helps move bins.' }
  ],
  interview: [
    { q: 'How does ConcurrentHashMap achieve thread safety without a global lock?', a: '<ul><li><b>Reads</b>: volatile reads, no locking.</li><li><b>Writes to an empty bin</b>: CAS the new node in.</li><li><b>Writes to a non-empty bin</b>: <code>synchronized</code> on the bin’s first node. So threads only compete within one bin.</li><li><b>Resize</b>: incremental and shared. Each moved bin holds a <code>ForwardingNode</code>, and writers that hit one help move bins.</li><li><b>Counting</b>: a <code>baseCount</code> plus several <code>CounterCell</code>s, summed on demand.</li></ul>', fu: 'What did Java 7 do? (16 Segments by default, each a <code>ReentrantLock</code> over its own sub-table. So at most 16 writers could run at once.)', lvl: 'deep' },
    { q: 'Why doesn’t ConcurrentHashMap allow nulls?', a: '<p>To remove ambiguity. In a HashMap, if <code>get(k)</code> returns null, you can call <code>containsKey(k)</code> to tell “absent” from “mapped to null”. Nothing changes in between. In a concurrent map, another thread could act between the two calls. Banning nulls makes “null means absent” always true. The atomic methods rely on that.</p>', lvl: 'core' },
    { q: 'putIfAbsent vs computeIfAbsent?', a: '<p>Both are atomic.</p><ul><li><code>putIfAbsent(k, v)</code> takes a ready value, built even if it is not used. It returns the old value, or null.</li><li><code>computeIfAbsent(k, fn)</code> runs <code>fn</code> only if the key is missing, while holding the bin lock. It returns the current value, old or new. If <code>fn</code> returns null, nothing is stored.</li></ul>', lvl: 'core' },
    { q: 'Are ConcurrentHashMap iterators fail-fast?', a: '<p>No, they are <b>weakly consistent</b>. They never throw <code>ConcurrentModificationException</code>. They reflect the map at some point after the iterator was created, and may or may not show later changes. The same goes for <code>size()</code> and the bulk operations <code>forEach</code>, <code>reduce</code> and <code>search</code>. The bulk operations also take a parallelism threshold.</p>', lvl: 'core' },
    { q: 'When is CopyOnWriteArrayList the right choice?', a: '<p>When reads and loops far outnumber writes, and the list is small to medium. Think listener lists, plugin registries, routing tables.</p><ul><li>Reads take no lock.</li><li>Iterators walk a frozen copy. They never throw CME, and don’t support <code>remove</code>.</li><li>Every write copies the whole array under a lock: O(n) time and O(n) garbage per write.</li></ul>', lvl: 'core' },
    { q: 'Compare ArrayBlockingQueue, LinkedBlockingQueue, SynchronousQueue and PriorityBlockingQueue.', a: '<ul><li><b>ArrayBlockingQueue</b>: a fixed-size ring buffer. One lock for both ends. Memory use is predictable.</li><li><b>LinkedBlockingQueue</b>: the limit is optional (default <code>Integer.MAX_VALUE</code>). Separate put and take locks, so it is faster under load. But it allocates one node per element.</li><li><b>SynchronousQueue</b>: stores nothing. Each put is a direct hand-off to a taker.</li><li><b>PriorityBlockingQueue</b>: a heap with no limit, so <code>put</code> never waits.</li><li>Also: <code>DelayQueue</code> (elements become available after a delay) and <code>LinkedTransferQueue</code>.</li></ul>', lvl: 'deep' },
    { q: 'Explain the four method families of BlockingQueue.', a: '<ul><li>Throw an exception: <code>add</code>, <code>remove</code>, <code>element</code>.</li><li>Return a special value (false or null): <code>offer</code>, <code>poll</code>, <code>peek</code>.</li><li>Block: <code>put</code>, <code>take</code>.</li><li>Time out: <code>offer(e, t, unit)</code>, <code>poll(t, unit)</code>.</li></ul><p>In request-handling code, prefer the timed versions. Then a stuck consumer can’t hang your threads forever.</p>', lvl: 'core' },
    { q: 'What is ConcurrentSkipListMap, and when would you use it?', a: '<p>A thread-safe <code>NavigableMap</code>. It is a sorted linked list where random nodes get extra shortcut levels. Searches skip ahead on those levels, so they cost O(log n) on average. Updates use CAS, with no locks. Use it when many threads need sorted order or ranges: order books, time-based schedulers, leaderboards. On current JDKs <code>size()</code> reads a LongAdder count. It is cheap, but only an estimate while others write.</p>', lvl: 'deep' },
    { q: 'How would you count events per key at high throughput?', a: '<p>Use <code>ConcurrentHashMap&lt;String, LongAdder&gt;</code> and call <code>map.computeIfAbsent(k, x -&gt; new LongAdder()).increment()</code>. After the first insert, a lookup is usually lock-free, but <code>computeIfAbsent</code> can still lock the bin briefly when several keys share it. On a very hot path, try <code>get</code> first. LongAdder spreads increments across cells, so threads don’t contend on one hot key. Read with <code>sum()</code>, which is an estimate under load. At normal rates, <code>merge(k, 1L, Long::sum)</code> is simpler.</p>', lvl: 'deep' },
    { q: 'Collections.synchronizedMap vs ConcurrentHashMap?', a: '<p><code>synchronizedMap</code> wraps every call in one lock. It is correct, but readers and writers go one at a time. You must also lock the map yourself while looping over it. ConcurrentHashMap reads without locks, locks writes per bin, and adds atomic compound operations. Choose synchronizedMap only to wrap a special map with low contention, such as a LinkedHashMap used as a least-recently-used (LRU) cache.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Bounded executor (Spring Boot)', lang: 'java', code: `@Configuration
class ExecutorConfig {
    @Bean
    ThreadPoolTaskExecutor reportExecutor() {
        ThreadPoolTaskExecutor ex = new ThreadPoolTaskExecutor();
        ex.setCorePoolSize(8);
        ex.setMaxPoolSize(8);
        ex.setQueueCapacity(500);      // default is Integer.MAX_VALUE: always set it
        ex.setRejectedExecutionHandler(new ThreadPoolExecutor.CallerRunsPolicy());
        ex.setThreadNamePrefix("report-");
        ex.setWaitForTasksToCompleteOnShutdown(true);
        return ex;
    }
}`, note: 'With a bounded queue, the pool adds threads beyond the core size only <i>after</i> the queue is full. Setting core = max avoids that surprise.' },
    { title: 'High-rate counters', lang: 'java', code: `private final ConcurrentHashMap<String, LongAdder> hits = new ConcurrentHashMap<>();

void hit(String route) {
    hits.computeIfAbsent(route, r -> new LongAdder()).increment();
}

Map<String, Long> snapshotAndReset() {
    Map<String, Long> out = new TreeMap<>();
    hits.forEach((route, n) -> out.put(route, n.sumThenReset()));
    return out;     // an estimate under concurrent writes, which is fine for metrics
}`, note: 'In real services, use Micrometer counters. They do this for you.' },
    { title: 'Producer/consumer with shutdown', lang: 'java', code: `record Job(String id) {}
static final Job POISON = new Job("__stop__");

BlockingQueue<Job> q = new ArrayBlockingQueue<>(1_000);

// producer
if (!q.offer(job, 100, TimeUnit.MILLISECONDS)) metrics.rejected();

// consumer thread
void run() throws InterruptedException {
    while (true) {
        Job j = q.take();
        if (j == POISON) return;        // identity check on purpose
        handle(j);
    }
}
// shutdown: q.put(POISON) once per consumer`, note: 'If you catch <code>InterruptedException</code> and don’t rethrow it, restore the thread’s interrupt flag with <code>Thread.currentThread().interrupt()</code>.' },
    { title: 'Word count · HashMap vs synchronized vs ConcurrentHashMap', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.function.*;

public class Main {
    static final String[] WORDS = "to be or not to be that is the question".split(" ");
    static final int THREADS = 8, ROUNDS = 20_000;     // each thread counts the sentence 20k times

    static void run(Consumer<String> count) throws InterruptedException {
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < THREADS; t++) {
            Thread th = new Thread(() -> { for (int r = 0; r < ROUNDS; r++) for (String w : WORDS) count.accept(w); });
            ts.add(th); th.start();
        }
        for (Thread th : ts) th.join();
    }

    public static void main(String[] args) throws Exception {
        long expectedTo = 2L * THREADS * ROUNDS;        // "to" appears twice per sentence
        System.out.println("expected count of 'to' = " + expectedTo);

        // 1) ✗ plain HashMap shared by 8 writers: lost updates (or worse)
        Map<String, Integer> plain = new HashMap<>();
        run(w -> plain.merge(w, 1, Integer::sum));
        System.out.println("1 HashMap            : " + (Objects.equals(plain.get("to"), (int) expectedTo) ? "correct (got lucky)" : "WRONG, lost updates"));

        // 2) synchronizedMap: correct, every call takes the same lock
        Map<String, Integer> synced = Collections.synchronizedMap(new HashMap<>());
        run(w -> synced.merge(w, 1, Integer::sum));
        System.out.println("2 synchronizedMap    : " + synced.get("to"));

        // 3) ConcurrentHashMap.merge: atomic per key
        ConcurrentHashMap<String, Integer> chm = new ConcurrentHashMap<>();
        run(w -> chm.merge(w, 1, Integer::sum));
        System.out.println("3 CHM.merge          : " + chm.get("to"));

        // 4) compute: same result, the lambda decides (null = absent)
        ConcurrentHashMap<String, Integer> computed = new ConcurrentHashMap<>();
        run(w -> computed.compute(w, (k, v) -> v == null ? 1 : v + 1));
        System.out.println("4 CHM.compute        : " + computed.get("to"));

        // 5) computeIfAbsent + LongAdder: the lambda runs once per key, the add is lock-free
        ConcurrentHashMap<String, LongAdder> adders = new ConcurrentHashMap<>();
        run(w -> adders.computeIfAbsent(w, k -> new LongAdder()).increment());
        System.out.println("5 CHM + LongAdder    : " + adders.get("to").sum());

        // ✗ a classic bug even on a concurrent map: get-then-put is two steps
        ConcurrentHashMap<String, Integer> racy = new ConcurrentHashMap<>();
        run(w -> { Integer v = racy.get(w); racy.put(w, v == null ? 1 : v + 1); });
        System.out.println("6 CHM get+put (racy) : " + (racy.get("to") == expectedTo ? "correct (got lucky)" : "WRONG, lost updates"));

        // sorted view of the result
        System.out.println("top words: " + new TreeMap<>(chm).entrySet().stream()
            .sorted(Map.Entry.<String, Integer>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
            .limit(3).toList());
    }
}
// prints:
// expected count of 'to' = 320000
// 1 HashMap            : WRONG, lost updates          <- usually; it is a race (may even throw or hang)
// 2 synchronizedMap    : 320000
// 3 CHM.merge          : 320000
// 4 CHM.compute        : 320000
// 5 CHM + LongAdder    : 320000
// 6 CHM get+put (racy) : WRONG, lost updates          <- usually; it is a race
// top words: [be=320000, to=320000, is=160000]`,
      note: '<ul><li><b>Plain HashMap</b>: never share it between writers. Counts get lost, and before Java 8 a resize could even loop forever.</li><li><b>synchronizedMap</b>: correct, but one lock for everything.</li><li><b>ConcurrentHashMap.merge</b>: the standard idiom for counters.</li><li><b>compute</b>: when the new value needs custom logic.</li><li><b>computeIfAbsent + LongAdder</b>: very hot keys with many writers.</li></ul>' },
    { title: 'CopyOnWriteArrayList · snapshot iteration', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.function.*;

public class Main {
    public static void main(String[] args) throws Exception {
        // 1) ArrayList: modifying while iterating fails fast (even in ONE thread)
        List<String> plain = new ArrayList<>(List.of("a", "b", "c"));
        try {
            for (String s : plain) if (s.equals("a")) plain.add("d");
        } catch (ConcurrentModificationException e) {
            System.out.println("1 ArrayList            -> ConcurrentModificationException");
        }

        // 2) CopyOnWriteArrayList: the loop sees a snapshot; the add goes to a new copy
        List<String> cow = new CopyOnWriteArrayList<>(List.of("a", "b", "c"));
        List<String> seen = new ArrayList<>();
        for (String s : cow) { seen.add(s); if (s.equals("a")) cow.add("d"); }
        System.out.println("2 loop saw " + seen + ", list is now " + cow);

        // 3) iterator.remove() is not supported (the snapshot is read-only)
        try {
            Iterator<String> it = cow.iterator(); it.next(); it.remove();
        } catch (UnsupportedOperationException e) {
            System.out.println("3 iterator.remove()    -> UnsupportedOperationException (use removeIf)");
        }
        cow.removeIf(s -> s.equals("d"));
        System.out.println("3 after removeIf        " + cow);

        // 4) the real use case: listeners that may unsubscribe while an event is being fired
        List<Consumer<String>> listeners = new CopyOnWriteArrayList<>();
        AtomicReference<Consumer<String>> once = new AtomicReference<>();
        once.set(e -> { System.out.println("4 one-shot listener got " + e); listeners.remove(once.get()); });
        listeners.add(once.get());
        listeners.add(e -> System.out.println("4 audit listener got " + e));
        for (String event : List.of("order-1", "order-2"))
            for (Consumer<String> l : listeners) l.accept(event);

        // 5) many threads appending: correct size, but each add copies the array
        List<Integer> shared = new CopyOnWriteArrayList<>();
        ExecutorService pool = Executors.newFixedThreadPool(4);
        for (int t = 0; t < 4; t++) pool.submit(() -> { for (int i = 0; i < 1_000; i++) shared.add(i); });
        pool.shutdown(); pool.awaitTermination(10, TimeUnit.SECONDS);
        System.out.println("5 size after 4 x 1000 concurrent adds = " + shared.size());

        // 6) addIfAbsent: a thread-safe "set-like" list for small sets
        CopyOnWriteArrayList<String> tags = new CopyOnWriteArrayList<>();
        System.out.println("6 addIfAbsent: " + tags.addIfAbsent("java") + " " + tags.addIfAbsent("java") + " -> " + tags);
    }
}
// prints:
// 1 ArrayList            -> ConcurrentModificationException
// 2 loop saw [a, b, c], list is now [a, b, c, d]
// 3 iterator.remove()    -> UnsupportedOperationException (use removeIf)
// 3 after removeIf        [a, b, c]
// 4 one-shot listener got order-1
// 4 audit listener got order-1
// 4 audit listener got order-2
// 5 size after 4 x 1000 concurrent adds = 4000
// 6 addIfAbsent: true false -> [java]`,
      note: 'Fits lists that are read far more often than changed: listeners, observers, routing tables, feature flags. Every write copies the whole array, so it is the wrong choice for large or write-heavy lists. Each iterator sees the array as it was when the iterator was created. It never throws <code>ConcurrentModificationException</code>.' },
    { title: 'BlockingQueue · five flavours', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    record Job(String name, int priority) {}

    record Retry(String id, long readyAt) implements Delayed {
        public long getDelay(TimeUnit unit) { return unit.convert(readyAt - System.nanoTime(), TimeUnit.NANOSECONDS); }
        public int compareTo(Delayed o) { return Long.compare(getDelay(TimeUnit.NANOSECONDS), o.getDelay(TimeUnit.NANOSECONDS)); }
    }

    public static void main(String[] args) throws Exception {
        // 1) ArrayBlockingQueue: fixed capacity; four ways to insert when full
        BlockingQueue<String> abq = new ArrayBlockingQueue<>(2);
        abq.put("a"); abq.put("b");
        System.out.println("1 offer when full        = " + abq.offer("c"));                              // false, no wait
        System.out.println("1 offer(50 ms) when full = " + abq.offer("c", 50, TimeUnit.MILLISECONDS));    // false after waiting
        try { abq.add("c"); } catch (IllegalStateException e) { System.out.println("1 add when full          -> IllegalStateException"); }
        // put("c") would block until a consumer takes something
        System.out.println("1 take = " + abq.take() + ", poll = " + abq.poll() + ", poll on empty = " + abq.poll());

        // 2) LinkedBlockingQueue with a capacity + a consumer thread
        BlockingQueue<Integer> lbq = new LinkedBlockingQueue<>(100);
        Thread consumer = new Thread(() -> {
            int sum = 0;
            try {
                Integer v;
                while ((v = lbq.poll(200, TimeUnit.MILLISECONDS)) != null) sum += v;   // stop when idle
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            System.out.println("2 consumer sum = " + sum);
        });
        consumer.start();
        for (int i = 1; i <= 100; i++) lbq.put(i);
        consumer.join();

        // 3) PriorityBlockingQueue: take() returns the highest priority first
        BlockingQueue<Job> pq = new PriorityBlockingQueue<>(11, Comparator.comparingInt(Job::priority).reversed());
        pq.add(new Job("email", 1)); pq.add(new Job("payment", 9)); pq.add(new Job("report", 5));
        List<String> order = new ArrayList<>();
        while (!pq.isEmpty()) order.add(pq.take().name());
        System.out.println("3 priority order = " + order);

        // 4) DelayQueue: an element can be taken only after its delay expires
        DelayQueue<Retry> dq = new DelayQueue<>();
        long now = System.nanoTime();
        dq.add(new Retry("late", now + TimeUnit.MILLISECONDS.toNanos(150)));
        dq.add(new Retry("soon", now + TimeUnit.MILLISECONDS.toNanos(50)));
        System.out.println("4 poll right away = " + dq.poll());
        System.out.println("4 take -> " + dq.take().id() + ", then " + dq.take().id());

        // 5) SynchronousQueue: put() waits until another thread take()s
        SynchronousQueue<String> hand = new SynchronousQueue<>();
        System.out.println("5 offer with nobody waiting = " + hand.offer("x"));
        Thread taker = new Thread(() -> {
            try { System.out.println("5 taker received " + hand.take()); } catch (InterruptedException e) { }
        });
        taker.start();
        hand.put("baton");                                 // returns only after the hand-off
        taker.join();
        System.out.println("5 size is always " + hand.size());
    }
}
// prints:
// 1 offer when full        = false
// 1 offer(50 ms) when full = false
// 1 add when full          -> IllegalStateException
// 1 take = a, poll = b, poll on empty = null
// 2 consumer sum = 5050
// 3 priority order = [payment, report, email]
// 4 poll right away = null
// 4 take -> soon, then late
// 5 offer with nobody waiting = false
// 5 taker received baton
// 5 size is always 0`,
      note: '<ul><li><b>ArrayBlockingQueue</b>: a bounded buffer between producers and consumers, which gives backpressure.</li><li><b>LinkedBlockingQueue</b>: unbounded by default, so always pass a capacity.</li><li><b>PriorityBlockingQueue</b>: work by priority, with no bound.</li><li><b>DelayQueue</b>: items become available after a delay (retries, expiry).</li><li><b>SynchronousQueue</b>: no storage, a direct hand-off. <code>newCachedThreadPool</code> uses it.</li></ul>' },
    { title: 'ConcurrentSkipListMap · a sorted concurrent map', lang: 'java', code: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    public static void main(String[] args) throws Exception {
        // 1) many threads insert; the map stays sorted by key
        ConcurrentSkipListMap<Integer, String> byTime = new ConcurrentSkipListMap<>();
        ExecutorService pool = Executors.newFixedThreadPool(4);
        for (int t = 0; t < 4; t++) {
            int offset = t;
            pool.submit(() -> { for (int i = offset; i < 1_000; i += 4) byTime.put(i, "event-" + i); });
        }
        pool.shutdown(); pool.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println("1 size = " + byTime.size() + ", first = " + byTime.firstKey() + ", last = " + byTime.lastKey());

        // 2) navigation: floor / ceiling / range views
        System.out.println("2 floorKey(5000)          = " + byTime.floorKey(5000));   // greatest key <= 5000
        System.out.println("2 ceilingEntry(997)       = " + byTime.ceilingEntry(997));
        System.out.println("2 subMap [10, 13)         = " + byTime.subMap(10, 13));
        System.out.println("2 headMap(<3).keySet()    = " + byTime.headMap(3).keySet());

        // 3) a leaderboard: highest score first (descending comparator)
        ConcurrentSkipListMap<Integer, String> board = new ConcurrentSkipListMap<>(Comparator.reverseOrder());
        board.put(870, "ana"); board.put(990, "bo"); board.put(640, "cy"); board.put(915, "di");
        System.out.println("3 top 3 = " + board.headMap(640).values());      // keys "before" 640 in this order
        System.out.println("3 leader = " + board.firstEntry());

        // 4) pollFirstEntry: an atomic "take the earliest" (a simple job scheduler)
        ConcurrentSkipListMap<Long, String> jobs = new ConcurrentSkipListMap<>(Map.of(30L, "c", 10L, "a", 20L, "b"));
        StringBuilder ran = new StringBuilder();
        Map.Entry<Long, String> e;
        while ((e = jobs.pollFirstEntry()) != null) ran.append(e.getValue());
        System.out.println("4 ran in time order = " + ran);

        // 5) the iterator is weakly consistent: no ConcurrentModificationException
        for (Integer k : byTime.keySet()) if (k % 2 == 0) byTime.remove(k);
        System.out.println("5 removed evens while iterating, size = " + byTime.size());
    }
}
// prints:
// 1 size = 1000, first = 0, last = 999
// 2 floorKey(5000)          = 999
// 2 ceilingEntry(997)       = 997=event-997
// 2 subMap [10, 13)         = {10=event-10, 11=event-11, 12=event-12}
// 2 headMap(<3).keySet()    = [0, 1, 2]
// 3 top 3 = [bo, di, ana]
// 3 leader = 990=bo
// 4 ran in time order = abc
// 5 removed evens while iterating, size = 500`,
      note: 'Fits when you need ordering <i>and</i> concurrency: leaderboards, time-indexed events, order books, “next scheduled job”. Operations cost O(log n), versus ~O(1) for <code>ConcurrentHashMap</code>. So use it only when you need the navigation methods. <code>ConcurrentSkipListSet</code> is the set version.' }
  ]
});
