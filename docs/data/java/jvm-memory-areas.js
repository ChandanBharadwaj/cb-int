IA.register({
  track: 'java',
  slug: 'jvm-memory-areas',
  title: 'JVM memory areas',
  tagline: 'A Java Virtual Machine (JVM) uses far more memory than its <code>-Xmx</code> heap limit. Objects live on the <b>heap</b>. Each thread has a <b>stack</b>. Class data sits in <b>metaspace</b> and compiled code in the <b>code cache</b>. New I/O (NIO) buffers sit in <b>direct memory</b>. Your container limit counts all of it.',
  tldr: {
    problem: 'Your pod gets killed while the heap is half empty. A bigger heap makes it worse. A million boxed <code>Long</code>s take 28 MB. Each surprise comes from not knowing where the memory goes.',
    model: '<ul><li><b>Heap</b>: shared, cleaned by the garbage collector (GC). Young (eden + survivors) and old parts.</li><li><b>Thread stacks</b>: one per platform thread, with each call’s locals.</li><li><b>Metaspace</b>: class metadata.</li><li><b>Code cache</b>: output of the just-in-time (JIT) compiler.</li><li><b>Direct buffers</b>: NIO memory off the heap.</li><li>GC bookkeeping, symbols, malloc.</li></ul>Every object pays a 12-byte header and is padded to a multiple of 8 bytes.',
    hook: '“The container limit is 2 GiB and <code>-Xmx</code> is 2 GiB. What happens?” The Linux kernel kills the process with SIGKILL (exit code 137). Java prints no error. The memory outside the heap had nowhere to fit.',
    facts: [
      { v: '12 + 4', l: 'bytes of header + padding: <code>new Object()</code> takes 16 bytes on 64-bit HotSpot with compressed class pointers (the default on JDK 21 and 25)' },
      { v: '~32 GB', l: 'the heap size where 4-byte references (<i>compressed oops</i>) stop working: 2³² offsets × 8-byte alignment. Above it, every reference takes 8 bytes' },
      { v: '25%', l: 'default <code>MaxRAMPercentage</code>: without <code>-Xmx</code>, the JVM (JDK 10+) uses a quarter of the container limit as its max heap' }
    ]
  },
  intro: {
    what: 'Your running program needs several kinds of memory. Objects you create with <code>new</code> go on the <b>heap</b>. The garbage collector (GC) frees unused ones. Each method call gets a small workspace on its thread’s <b>stack</b>. The JVM also stores <b>classes</b>, <b>compiled machine code</b>, and buffers it shares with the operating system (OS).',
    analogy: { icon: '🏢', title: 'An office building', text: 'The heap is the open floor where all the documents (objects) sit. A cleaner (the GC) bins the ones nobody uses. Each worker (thread) has a notepad (stack) for the current task. The building also has a library (metaspace), a print room (code cache) and a loading dock (direct memory). The rent (container limit) covers the whole building.' },
    steps: [
      { t: 'Objects live on the heap', d: '<code>new</code> puts the object on the heap. Your variable holds the object’s address (a <b>reference</b>), not the object itself.', code: 'Order o = new Order();   // o (a reference) is on the stack; the Order is on the heap' },
      { t: 'Method calls use the stack', d: 'Each call adds a block (a <b>frame</b>) with its parameters and local variables. Returning removes the frame. If recursion goes too deep, the JVM throws <code>StackOverflowError</code>.' },
      { t: 'The heap has generations', d: 'New objects start in the <b>young generation</b>. The few that live long get moved to the <b>old generation</b>. The GC scans the old generation less often.' },
      { t: 'There is memory outside the heap', d: 'Classes, compiled code, thread stacks and NIO buffers use <b>native memory</b>: memory the JVM takes from the OS outside the heap. So the process always uses more than <code>-Xmx</code>. Native Memory Tracking (NMT) shows where it goes.', code: 'java -XX:NativeMemoryTracking=summary -jar app.jar\njcmd <pid> VM.native_memory summary' }
    ],
    terms: [
      ['heap', 'Shared memory for objects, managed by the garbage collector. <code>-Xms</code> sets its starting size, <code>-Xmx</code> its maximum.'],
      ['stack frame', 'Per-call storage for parameters, local variables and intermediate values. Freed when the call returns.'],
      ['metaspace', 'Native memory for class metadata (methods, bytecode, constant pools). Replaced PermGen in Java 8.'],
      ['TLAB', 'Thread-local allocation buffer: a slice of eden that one thread fills without locking.'],
      ['compressed oops', 'Object references (“ordinary object pointers”) stored as 4-byte offsets instead of 8-byte addresses. Works for heaps under ~32 GB.'],
      ['RSS', 'Resident set size: the physical memory the process really uses. The container limit is checked against this number.']
    ]
  },
  visual: {
    title: 'Where a JVM’s memory goes',
    caption: 'Pick an area and press Play. <b>process memory map</b> adds up the memory of one JVM in a 2 GiB container. The other views each zoom into one area.'
  },
  gotchas: [
    { trap: 'Setting <code>-Xmx</code> equal to the container limit', why: 'Metaspace, code cache, thread stacks, direct buffers and GC data all live outside the heap. When the total passes the limit, the kernel kills the process (exit code 137). You get no <code>OutOfMemoryError</code> and no heap dump.', fix: '<ul><li>Use <code>-XX:MaxRAMPercentage=50</code>–<code>75</code> instead of a fixed <code>-Xmx</code>.</li><li>Cap direct memory and metaspace.</li><li>Measure real usage with Native Memory Tracking (NMT).</li></ul>' },
    { trap: 'Growing the heap past ~32 GB', why: 'Above ~32 GB the JVM turns compressed oops off, so every reference takes 8 bytes instead of 4. Heaps full of references grow 20–40%. A 36 GB heap can hold less data than a 31 GB one.', fix: '<ul><li>Stay at or below ~31 GB. Check with <code>-XX:+PrintFlagsFinal | grep UseCompressedOops</code>.</li><li>Or use <code>-XX:ObjectAlignmentInBytes=16</code>. Compressed oops then reach 64 GB, at the cost of more padding.</li><li>Often the real fix is to split the workload across instances.</li></ul>' },
    { trap: 'Boxed collections of numbers', code: `List<Long> ids = …;     // 1M ids ≈ 1M × (24 B Long + 4 B ref) ≈ 28 MB
long[] ids2 = …;        // 1M ids = 8 MB + 16 B header`, why: 'Each boxed value is a full object with a header and padding. The list also holds a reference to it. <code>Integer.valueOf</code> and <code>Long.valueOf</code> cache only −128…127. Every other value becomes a new object.', fix: 'For large numeric data, use primitive arrays, <code>IntStream</code>/<code>LongStream</code>, or a primitive collections library (fastutil, Eclipse Collections).' },
    { trap: 'Thousands of platform threads', why: 'Each platform thread reserves <code>-Xss</code> of stack (1 MB by default on Linux x64). The pages a thread has touched count toward RSS. 2,000 threads can hold hundreds of MB. Heap metrics never show it.', fix: '<ul><li>Limit your thread pools.</li><li>For lots of blocking I/O, use virtual threads (Java 21+). A parked virtual thread keeps its stack on the heap.</li><li>Lower <code>-Xss</code> with care: deep frameworks then hit <code>StackOverflowError</code>.</li></ul>' },
    { trap: 'Direct memory is invisible in heap dashboards', why: 'Netty, Kafka clients, gRPC and NIO file I/O allocate memory outside the heap. That memory is freed only when the GC collects the small <code>DirectByteBuffer</code> object that wraps it. The wrapper may sit in the old generation for hours.', fix: '<ul><li>Set <code>-XX:MaxDirectMemorySize</code>.</li><li>Watch the <code>jvm.buffer.memory.used</code> metric.</li><li>Leave <code>-XX:+DisableExplicitGC</code> off. When direct memory runs short, the JDK calls <code>System.gc()</code> to free dead buffers.</li></ul>' },
    { trap: 'Metaspace is unbounded by default', why: 'Code that keeps generating classes (proxies, script engines, app redeploys) grows native memory until the container kills the process.', fix: '<ul><li>Set <code>-XX:MaxMetaspaceSize</code> (e.g. 256m–512m). A leak then fails with a clear <code>OutOfMemoryError: Metaspace</code>.</li><li>Alert on the metaspace metric.</li><li>See <a href="class-loading.html">Class loading</a>.</li></ul>' }
  ],
  scenarios: [
    { title: 'Pod OOMKilled while the heap dashboard shows 55%',
      symptom: 'A Spring Boot service in a 2 GiB pod restarts every few hours. Kubernetes reports <code>OOMKilled</code>, exit code 137. Heap use stays under 1.1 GB of 1.5 GB. The logs show no <code>OutOfMemoryError</code>.',
      diagnose: `# restart with NMT, wait for the growth, then:
jcmd 1 VM.native_memory summary
#   Java Heap (reserved=1536MB, committed=1536MB)
#   Class     (committed=168MB)
#   Thread    (committed=231MB)   ← 412 threads
#   Other     (committed=310MB)   ← direct buffers`,
      cause: '<code>-Xmx1536m</code> left only ~500 MB for everything else. Slow downstream calls grew the Tomcat pool to 400 threads. A Kafka consumer’s direct buffers grew too. Together they passed 2 GiB.',
      fix: '<ul><li>Size the heap as a percentage of the limit.</li><li>Cap metaspace and direct memory.</li><li>Bound the thread pool.</li></ul>',
      fixCode: `JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60 -XX:MaxMetaspaceSize=256m \\
  -XX:MaxDirectMemorySize=192m -XX:+ExitOnOutOfMemoryError"
# application.yml
server.tomcat.threads.max: 100` },
    { title: '“More heap” made the cache hold fewer entries',
      symptom: 'A pricing cache moved from <code>-Xmx30g</code> to <code>-Xmx40g</code> to hold more products. It still held about the same number of entries. GC pauses got longer.',
      diagnose: `java -Xmx30g -XX:+PrintFlagsFinal -version | grep UseCompressedOops   # true
java -Xmx40g -XX:+PrintFlagsFinal -version | grep UseCompressedOops   # false`,
      cause: 'Above ~32 GB, the JVM turns compressed oops off. The cache is mostly references, so the same data needed about a third more memory. That used up the extra 10 GB.',
      fix: '<ul><li>Go back to ≤ 31 GB.</li><li>Shrink the data: primitive arrays, fewer small objects.</li><li>Split the cache across instances.</li><li>If you must use 32–64 GB, try <code>-XX:ObjectAlignmentInBytes=16</code>.</li></ul>',
      fixCode: `-Xms31g -Xmx31g -XX:+UseG1GC   # stays in compressed-oops territory` },
    { title: 'StackOverflowError when serializing an order',
      symptom: 'GET <code>/orders/{id}</code> returns 500 with <code>HttpMessageNotWritableException: Could not write JSON: Infinite recursion (StackOverflowError)</code>.',
      cause: 'The Java Persistence API (JPA) entities point at each other: <code>Order.lines → OrderLine.order → Order …</code>. Jackson follows the loop until the thread’s 1 MB stack runs out. Newer Jackson versions (seen on 2.17) stop earlier, with <code>Document nesting depth (1001) exceeds the maximum allowed</code>. The bug is the same.',
      fix: 'Return data transfer objects (DTOs, plain records built for the response) instead of entities. Or mark the back-reference so Jackson skips it.',
      fixCode: `record OrderDto(long id, List<LineDto> lines) {}
record LineDto(String sku, int qty) {}

// or, on the entities:
@OneToMany(mappedBy = "order") @JsonManagedReference List<OrderLine> lines;
@ManyToOne @JsonBackReference Order order;` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print?', code: `public class Main {
    static int depth = 0;
    static void down() { depth++; down(); }

    public static void main(String[] a) {
        try {
            down();
        } catch (StackOverflowError e) {
            System.out.println("caught " + (depth > 1000));
        }
    }
}`, options: ['Nothing: the JVM crashes', 'caught true', 'caught false', 'OutOfMemoryError'], answer: 1, run: true, expect: 'caught true', explain: 'Each call adds a small frame to the thread’s stack (1 MB by default). Thousands fit before the JVM throws <b>StackOverflowError</b>. You can catch it: the frames unwind and the stack is usable again. Don’t rely on that in real code. An object may be left half-updated.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.nio.ByteBuffer;

public class Main {
    public static void main(String[] a) {
        ByteBuffer heap = ByteBuffer.allocate(16);
        ByteBuffer direct = ByteBuffer.allocateDirect(16);
        System.out.println(heap.isDirect() + " " + heap.hasArray() + " "
            + direct.isDirect() + " " + direct.hasArray());
    }
}`, options: ['false true true true', 'false true true false', 'true false false true', 'false false true false'], answer: 1, run: true, expect: 'false true true false', explain: 'A heap buffer wraps a <code>byte[]</code> on the heap, so <code>hasArray()</code> is true. A direct buffer points at memory outside the heap, so it has no backing array. The OS can read and write direct memory without an extra copy. That is why NIO and Netty prefer it.' },
    { kind: 'concept', q: 'On 64-bit HotSpot (JDK 21, heap < 32 GB, defaults), how big is <code>new Object()</code>?', options: ['8 bytes', '12 bytes', '16 bytes', '24 bytes'], answer: 2, explain: 'The 8-byte <b>mark word</b> (hash, GC age, lock bits) plus the 4-byte class pointer make 12 bytes. Padding to a multiple of 8 gives <b>16 bytes</b>. Compact object headers shrink the header to 8 bytes: experimental in Java 24, a product option in Java 25 (JDK Enhancement Proposal, JEP 519), off by default (<code>-XX:+UseCompactObjectHeaders</code>). Java 27 turns them on by default (JEP 534).' },
    { kind: 'concept', q: 'Where do static fields live in HotSpot since JDK 8?', options: ['In PermGen', 'In metaspace, next to the class metadata', 'On the heap, inside the java.lang.Class object', 'On the main thread’s stack'], answer: 2, explain: 'HotSpot keeps static fields in the class’s <code>java.lang.Class</code> object on the <b>heap</b> (already since JDK 7). Metaspace holds methods, bytecode and constant pools. So a huge static cache shows up in heap dumps, not in metaspace.' },
    { kind: 'concept', q: 'A service holds a large map of small objects. You raise <code>-Xmx</code> from 31g to 36g. What is the most likely effect?', options: ['5 GB more usable space', 'Roughly the same or less usable space, because references grow to 8 bytes', 'Faster GC because of more headroom', 'The JVM refuses to start'], answer: 1, explain: 'Past ~32 GB, the JVM turns compressed oops off. In a heap full of references, the 8-byte references use up the extra 5 GB. Usable space can stay flat or even drop. Check <code>UseCompressedOops</code> with <code>-XX:+PrintFlagsFinal</code>.' },
    { kind: 'concept', q: 'A pod has a 2 GiB memory limit and the JVM runs with <code>-Xmx2g</code>. Under load, what usually happens first?', options: ['OutOfMemoryError: Java heap space', 'The kernel OOM-kills the process (exit 137) without a Java error', 'The JVM shrinks the heap automatically', 'GC pauses grow but nothing fails'], answer: 1, explain: 'Heap plus metaspace, code cache, stacks and direct buffers pass the limit before the heap fills. The kernel kills the process with SIGKILL. You get no heap dump and no stack trace. Leave headroom with <code>MaxRAMPercentage</code>.' }
  ],
  interview: [
    { q: 'What memory areas does the JVM have?', a: '<p>The JVM specification defines these areas:</p><ul><li>A shared <b>heap</b> for objects.</li><li>A <b>method area</b> for class data. HotSpot implements it as metaspace.</li><li>A <b>run-time constant pool</b> for each class.</li><li>Per thread: a <b>JVM stack</b>, a <b>native method stack</b> and a <b>program counter (pc) register</b>.</li></ul><p>A real process adds the code cache, direct buffers and GC structures.</p>', lvl: 'core' },
    { q: 'Stack vs heap?', a: '<ul><li><b>Stack</b>: one per thread. Holds primitives and references for each call. Freed the moment the call returns. Limited by <code>-Xss</code>.</li><li><b>Heap</b>: shared by all threads. Holds every object and array. The GC reclaims it. Sized by <code>-Xms</code>/<code>-Xmx</code>.</li></ul><p>The JIT compiler may keep a short-lived object’s fields in registers instead (escape analysis). Logically, objects still live on the heap.</p>', lvl: 'core' },
    { q: 'Why did Java 8 replace PermGen with metaspace?', a: '<p>PermGen (the permanent generation) was a fixed-size part of the heap for class data. Apps with many classes or frequent redeploys hit <code>OutOfMemoryError: PermGen space</code> and needed manual tuning. Metaspace uses native memory and grows as needed. The JVM frees it when a class loader is unloaded. Interned strings and static fields had already moved to the normal heap in JDK 7.</p>', lvl: 'core' },
    { q: 'How is the heap organized into generations, and why?', a: '<p>Most objects die young (the <b>weak generational hypothesis</b>). So the heap splits a <b>young</b> generation (eden + two survivor spaces) from an <b>old</b> one. A young GC copies the few live objects out and drops the rest. Its cost depends on the survivors, not the garbage. Objects that survive several rounds get promoted to old. G1 (Garbage-First, the default collector) uses tagged regions instead of fixed spaces. ZGC became generational in Java 21 (opt-in), the default mode in 23, and the only mode in 24.</p>', lvl: 'core' },
    { q: 'What is in an object header?', a: '<p>On 64-bit HotSpot it starts with an 8-byte <b>mark word</b> (hash code, GC age, lock state). Then comes a pointer to the class metadata (4 bytes, compressed by default). Arrays add a 4-byte length. Objects are padded to a multiple of 8 bytes. So <code>Object</code> and <code>Integer</code> take 16 B, <code>Long</code> 24 B, and an empty <code>String</code> 24 B plus its array. Compact object headers shrink the header to 8 bytes: opt-in in Java 25 (JEP 519), on by default from Java 27 (JEP 534).</p>', fu: 'How do you measure it? (Java Object Layout, JOL: <code>ClassLayout.parseClass(Foo.class).toPrintable()</code>.)', lvl: 'deep' },
    { q: 'What are compressed oops?', a: '<p>References stored as 32-bit offsets from the heap start. To decode one, the JVM shifts it left by 3 bits (objects sit on 8-byte boundaries). That reaches 2³² × 8 = 32 GB with 4-byte references. You save memory and CPU cache space. They are on by default below ~32 GB. <code>ObjectAlignmentInBytes=16</code> stretches the range to 64 GB.</p>', lvl: 'deep' },
    { q: 'What is a TLAB?', a: '<p>A thread-local allocation buffer: a chunk of eden given to one thread. Allocating means bumping a pointer and checking a bound, with no locking. When the chunk fills, the thread gets a new one. Big objects take a slower shared path. That is why short-lived objects are so cheap in Java.</p>', lvl: 'deep' },
    { q: 'What is direct memory, and when would you use it?', a: '<p>Memory outside the heap, from <code>ByteBuffer.allocateDirect</code> or a Foreign Function &amp; Memory (FFM) <code>Arena</code> (final in Java 22). The OS can do I/O on it without a copy. The GC doesn’t move or scan it.</p><ul><li>Allocating it is slow, so pool and reuse buffers.</li><li>It is freed when the GC collects the buffer object, or when you close the arena.</li><li><code>MaxDirectMemorySize</code> caps it.</li></ul>', lvl: 'deep' },
    { q: 'How does the JVM size itself inside a container?', a: '<p>Since JDK 10 (and 8u191), the JVM reads the container’s limits (<code>UseContainerSupport</code>, on by default).</p><ul><li>Without <code>-Xmx</code>, the max heap is 25% of the memory limit (<code>MaxRAMPercentage</code>).</li><li>The CPU limit sets how many GC and compiler threads it starts.</li><li>For services, set <code>MaxRAMPercentage</code> to 50–75%.</li></ul><p>Check with <code>java -XX:+PrintFlagsFinal -version</code> inside the image.</p>', lvl: 'core' },
    { q: 'How do you find out where native memory goes?', a: '<p>Start the JVM with <code>-XX:NativeMemoryTracking=summary</code> (a few percent overhead). Then run <code>jcmd &lt;pid&gt; VM.native_memory summary</code>. Take a <code>baseline</code>, then a <code>summary.diff</code> later to see what grows. NMT covers only the JVM’s own memory, not native libraries. For those, compare with RSS (<code>pmap</code>, <code>/proc/&lt;pid&gt;/status</code>).</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Container-friendly JVM flags', lang: 'bash', code: `# Dockerfile / Kubernetes env, JDK 21
JAVA_TOOL_OPTIONS="\\
  -XX:MaxRAMPercentage=60 \\
  -XX:MaxMetaspaceSize=256m \\
  -XX:MaxDirectMemorySize=256m \\
  -XX:ReservedCodeCacheSize=128m \\
  -Xss512k \\
  -XX:+ExitOnOutOfMemoryError \\
  -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps"

# verify what the JVM actually picked inside the container
java -XX:+PrintFlagsFinal -version | grep -E 'MaxHeapSize|UseCompressedOops|ActiveProcessorCount'`, note: 'Test <code>-Xss512k</code> on your deepest code path first. <code>ExitOnOutOfMemoryError</code> makes the JVM exit on its first OOM, so the orchestrator restarts a clean one.' },
    { title: 'Native Memory Tracking', lang: 'bash', code: `java -XX:NativeMemoryTracking=summary -jar app.jar

jcmd <pid> VM.native_memory baseline
# … let it run under load …
jcmd <pid> VM.native_memory summary.diff
#  - Thread (reserved=+180MB, committed=+180MB) (threads #+180)
#  - Other  (committed=+96MB)       ← direct ByteBuffers`, note: 'NMT shows only the JVM’s own memory. If RSS is much higher, suspect native libraries or glibc malloc fragmentation (try <code>MALLOC_ARENA_MAX=2</code>).' },
    { title: 'Measuring object size with JOL', lang: 'java', code: `// org.openjdk.jol:jol-core
import org.openjdk.jol.info.ClassLayout;
import org.openjdk.jol.info.GraphLayout;

record Price(long cents, String currency) {}

public static void main(String[] args) {
    System.out.println(ClassLayout.parseClass(Price.class).toPrintable());
    Map<String, Price> m = loadPrices();
    System.out.println(GraphLayout.parseInstance(m).totalSize() + " bytes reachable");
}`, note: 'JOL (Java Object Layout) prints each field’s offset and size. Spring Boot Actuator exposes the memory areas as Micrometer metrics: <code>jvm.memory.used{area=heap|nonheap, id=…}</code>, <code>jvm.buffer.memory.used</code>, <code>jvm.threads.live</code>.' }
  ]
});
