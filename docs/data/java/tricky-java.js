IA.register({
  track: 'java',
  slug: 'tricky-java',
  title: '★ Tricky Java (timed)',
  tagline: 'Forty-eight “what does this print?” and “what happens?” questions from every Java topic, against the clock. Each one is a trap that has caused a real bug. The 30 program questions are complete <code>Main</code> classes whose output is fixed on JDK 21.',
  tldr: {
    problem: 'Senior Java interviews rarely ask you to write code from scratch. They show you ten lines. Then they ask what it prints, why a service hangs, or what two threads do with it.',
    model: 'Almost every trick is one of five things:<ul><li><b>Same object vs equal value</b>: <code>==</code>, caches, interning, hashCode.</li><li><b>Order of evaluation</b>: finally, laziness, static initialization, arguments.</li><li><b>Erasure and overloads</b>: generics, <code>remove(int)</code>.</li><li><b>Visibility and atomicity</b>: the memory model, races, pinning.</li><li><b>Defaults</b>: pool queues, garbage collector (GC) choice, charsets, byte order.</li></ul>',
    hook: '<code>Integer a = 128, b = 128; a == b</code> is false, but with 127 it is true. If you can explain why in one sentence, start the drill.',
    facts: [
      { v: '48', l: 'questions across all 27 content topics: language core, collections, JVM internals, concurrency, modern Java and production' },
      { v: '60 s', l: 'per question by default. Slow (90 s) and Fast (30 s) modes too' },
      { v: '30', l: 'are runnable programs: <code>java Main.java</code> on JDK 21 prints exactly the answer. Thread questions whose result varies per run are asked as concepts instead' }
    ]
  },
  intro: {
    what: 'This page is a <b>drill</b>, not a lesson. You get a short program or a production case, a timer and four answers. Answer in your head, as in an interview. Then read the explanation. At the end you see your score per module and topic. Each miss links back to the page that explains it.',
    analogy: { icon: '⏱️', title: 'Chess puzzles for Java', text: 'Chess players improve by solving positions fast, not by reading about openings. Each question here is a “position”. It is a few lines of Java where the obvious answer is wrong, for one specific reason.' },
    steps: [
      { t: 'Read like the compiler', d: 'Which overload wins? Is this a constant that the compiler copies in? What is the declared type? What do generics leave at run time?', code: 'list.remove(1)               // remove(int index), not remove(Object)\n"hel" + "lo" == "hello"      // constant-folded: true' },
      { t: 'Then like the JVM', d: 'When does the Java Virtual Machine (JVM) initialize the class? What runs in <code>finally</code>? What does the stream really run, and in what order?' },
      { t: 'For threads, ask two questions', d: 'Is the write guaranteed to be visible to the read (a <i>happens-before</i> link)? Does the multi-step action run as one step? If either answer is no, the result isn’t guaranteed.' },
      { t: 'Check defaults', d: 'Pool queues, GC choice in small containers, byte order, charset, the <code>Integer</code> cache range. Many “surprises” are documented defaults.' }
    ],
    terms: [
      ['compile-time constant', 'A <code>final</code> primitive or String set to a constant value. The compiler copies the value into every place that uses it.'],
      ['erasure', 'The compiler removes generic type arguments, so they do not exist at run time (<i>erasure</i>). It adds casts where values come out.'],
      ['happens-before', 'The memory-model rule that makes one thread’s write visible to another thread’s read.'],
      ['pinning', 'A virtual thread that cannot leave (unmount from) its carrier OS thread while it blocks. On Java 21–23 this happens inside <code>synchronized</code>.'],
      ['ergonomics', 'The JVM picks the GC, heap size and thread counts by itself, from the machine or container it sees.']
    ]
  },
  visual: {
    title: 'The drill',
    caption: 'Pick a module (or All), how many questions, and the time per question. Then press Start. A skip counts as a miss. At the end you see your score per module and topic, weakest first, each linked to its page. Then your misses, with explanations.'
  },
  gotchas: [
    { trap: 'Answering from memory of an older Java', why: 'Some answers changed between versions:<ul><li><code>HashMap</code> collision handling (8)</li><li>compact strings (9)</li><li>G1 as the default GC (9)</li><li>helpful NullPointerException messages (14–15)</li><li>records and patterns (16–21)</li><li>UTF-8 as the default charset (18)</li><li>virtual-thread pinning in <code>synchronized</code> (fixed in 24)</li></ul>', fix: 'Say which version you assume (“on Java 21…”), and mention the change if you know it. Interviewers like hearing where the version line is.' },
    { trap: 'Guessing concurrency outcomes as if they were deterministic', why: 'A program with a race has no single answer. “It prints 20,000” is wrong for <code>count++</code> on a plain or <code>volatile</code> field, even if your laptop always prints it.', fix: 'Answer with what is guaranteed: “at most 20,000, because <code>++</code> is a read, an add and a write, not one step”. Then name the fix: <code>AtomicInteger</code>, <code>LongAdder</code> or a lock.' },
    { trap: 'Trusting a run on your machine', why: '<code>HashMap</code> iteration order, default hash codes, thread timing, GC timing and just-in-time (JIT) compiler choices vary with the JVM, flags and load. One run proves very little about them.', fix: 'Separate what Java promises from what this JVM happened to do. Check the javadoc or language spec for the promise. Use <code>jshell</code> or <code>java Main.java</code> to test fixed behavior quickly.' }
  ],
  interview: [
    { q: 'How do you approach a “what does this print?” question?', a: '<p>Out loud, in order. Compile time first: static types, which overload wins, constant folding, erasure, whether it compiles at all. Then run time: class initialization order, the order arguments are evaluated, <code>finally</code>, laziness. Write intermediate values down. Interviewers grade the reasoning more than the final answer.</p>', lvl: 'core' },
    { q: 'How do you reason about a two-thread question?', a: '<p>Draw two columns, one statement per line. For each shared variable, ask: is each write guaranteed visible to its read? (That needs <code>volatile</code>, the same lock, start/join, or a hand-off through <code>java.util.concurrent</code>.) Does each multi-step action run as one step? If not, list every result the memory model allows, not only the one you expect. See <a href="java-memory-model.html">Java Memory Model</a> and <a href="concurrency-bugs.html">Concurrency bugs</a>.</p>', lvl: 'core' },
    { q: 'You don’t know the answer. What do you say?', a: '<p>Narrow it down: “It’s A or B, depending on whether <code>K</code> is a constant. It is a <code>static final int</code> with a literal. So the compiler copies it in, and the JVM never initializes the class: A. I’d confirm with a two-line <code>java Main.java</code>.” Showing how you’d check it in a minute is a strong answer.</p>', lvl: 'core' },
    { q: 'Which trick categories cause the most production bugs?', a: '<ol><li>Same object vs equal value: <code>==</code> on boxed values or strings, entities with broken <code>equals/hashCode</code> in sets.</li><li>Concurrency defaults: executor queues with no limit, plain fields used as stop flags, check-then-act on concurrent maps.</li><li>Hidden work: <code>orElse</code> always evaluating its argument, <code>submit()</code> hiding exceptions, <code>Files.lines</code> left open.</li></ol>', lvl: 'deep' },
    { q: 'How do you check a tricky claim quickly during a real code review?', a: '<p>For language rules: <code>jshell</code>, or a one-file program run with <code>java Main.java</code> (Java 11+). For speed claims: a Java Microbenchmark Harness (JMH) benchmark, never a hand-written timing loop. For threads: a stress test with <code>jcstress</code>, plus a thread dump or a JDK Flight Recorder (JFR) recording if something hangs. For “what does the JVM pick here”: <code>java -XX:+PrintCommandLineFlags -version</code>.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Verify in seconds', lang: 'bash', code: `# single-file programs (Java 11+): no build, no class files
java Main.java

# language questions interactively
jshell
jshell> Integer a = 128, b = 128;
jshell> a == b          // prints false

# what did ergonomics pick on this machine / container?
java -XX:+PrintCommandLineFlags -version
java -Xlog:gc -version | head -3

# bytecode: is it a constant? which overload? where is the cast?
javap -c -p Main.class | less`, note: 'For thread claims, a passing run proves nothing. Use OpenJDK’s jcstress tool for memory-model questions.' },
    { title: 'A jcstress test for a racy counter', lang: 'java', code: `@JCStressTest
@Outcome(id = "2", expect = Expect.ACCEPTABLE, desc = "both increments seen")
@Outcome(id = "1", expect = Expect.ACCEPTABLE_INTERESTING, desc = "lost update")
@State
public class CounterRace {
    int v;                                   // try volatile: still loses updates

    @Actor public void actor1() { v++; }
    @Actor public void actor2() { v++; }

    @Arbiter public void arbiter(I_Result r) { r.r1 = v; }
}`, note: 'jcstress runs the threads together millions of times and counts each result. “1” shows up quickly on most machines.' }
  ]
});
