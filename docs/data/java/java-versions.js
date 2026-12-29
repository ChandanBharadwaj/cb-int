IA.register({
  track: 'java',
  slug: 'java-versions',
  title: 'Java 8 → 25 tour',
  tagline: 'Java ships a new version <b>every six months</b>. Every two years, one release gets long-term support (LTS): <b>8, 11, 17, 21, 25</b>. Java 25 is the current LTS. Each LTS hop brings features interviewers ask about: records, sealed types, pattern matching, virtual threads, scoped values. Each hop also brings traps that break builds. Examples: removed Java Enterprise Edition (Java EE) modules, locked Java Development Kit (JDK) internals, and UTF-8 as the default charset.',
  tldr: {
    problem: 'Many teams still run Java 8 or 11 because an upgrade “might break something”. Interviewers ask what changed and whether you have migrated. The breakages are predictable:<ul><li><code>javax.xml.bind</code> (JAXB, the XML binding API) is missing at run time.</li><li>Old libraries throw <code>InaccessibleObjectException</code>.</li><li>The default charset changes, so text decodes differently.</li><li>Old build tools reject the new class-file version.</li></ul>',
    model: 'Think in hops from one LTS to the next:<ul><li><b>8 → 11</b>: modules, <code>var</code>, <code>HttpClient</code>. Java EE modules removed.</li><li><b>11 → 17</b>: records, sealed classes, text blocks, switch expressions, helpful NullPointerException (NPE) messages. JDK internals locked.</li><li><b>17 → 21</b>: virtual threads, pattern matching for switch, record patterns, sequenced collections, generational Z Garbage Collector (ZGC).</li><li><b>21 → 25</b>: scoped values, stream gatherers, unnamed variables, flexible constructor bodies, the Foreign Function &amp; Memory (FFM) API, <code>synchronized</code> without pinning. Security Manager gone.</li></ul>Upgrade order: libraries first, then the JDK, then new language features.',
    hook: '“What broke when you moved from 8 to 17?” Java 11 removed the Java EE modules (JAXB, and JAX-WS for SOAP web services). Java 16 blocked reflection into JDK internals, and Java 17 removed the switch that allowed it. You found both early with <code>jdeps --jdk-internals</code> (direct uses) and a continuous integration (CI) job on the new JDK (reflection).',
    facts: [
      { v: '8 · 11 · 17 · 21 · 25', l: 'LTS releases (March 2014, September 2018, September 2021, September 2023, September 2025). Java 25 is the current LTS. Java 26 (March 2026) and 27 (September 2026) are six-month feature releases' },
      { v: '6 months', l: 'release cadence since Java 10 (March 2018). A feature may ship first as a <i>preview</i> or an <i>incubator</i> module, and change before it is final' },
      { v: 'Java 17', l: 'is the minimum for Spring Boot 3, which also renamed <code>javax.*</code> packages to <code>jakarta.*</code> (Jakarta EE 9+). Spring Boot 4 keeps the Java 17 minimum' }
    ]
  },
  intro: {
    what: 'Java ships a new version twice a year. Most versions get six months of updates. Every two years (since Java 17), one version is a <b>long-term support (LTS)</b> release. Vendors patch an LTS release for years. Companies usually jump from one LTS to the next. Each jump adds language features and Java Virtual Machine (JVM) improvements. Each jump also removes old, unsafe APIs and flags. Those removals break upgrades.',
    analogy: { icon: '🚆', title: 'Express trains and stopping trains', text: 'A stopping train leaves every six months (a feature release). Every two years an express leaves (an LTS release), and it runs for many years. Most passengers wait for the express. Skip three expresses and your old station (an old API) may have closed.' },
    steps: [
      { t: 'Know the LTS line', d: '8 → 11 → 17 → 21 → 25. Java 25 is the current LTS. The feature releases in between (26 and 27 today) show what the next LTS will contain.' },
      { t: 'Learn the headline features', d: 'Java 8: lambdas and streams. Java 9–10: modules and <code>var</code>. Java 14–17: records, text blocks and sealed classes. Java 21: virtual threads and pattern-matching switch. Java 22–25: scoped values, stream gatherers, <code>_</code> variables and flexible constructors.', code: 'record Point(int x, int y) {}                          // 16\nString json = """\n    {"x": 1}\n    """;                                               // 15\nif (obj instanceof Point(int x, int y)) { … }          // 21\ncatch (NumberFormatException _) { … }                  // 22' },
      { t: 'Upgrade libraries before the JDK', d: 'Old versions of Lombok, Mockito, ByteBuddy, Hibernate, Jackson and build plugins usually block the upgrade, because they touch bytecode or JDK internals.' },
      { t: 'Compile with <code>--release</code>', d: 'It checks that you use only APIs that exist in the target version. <code>-target</code> alone sets only the bytecode level.', code: '<maven.compiler.release>25</maven.compiler.release>', lang: 'text' }
    ],
    terms: [
      ['LTS', 'Long-term support: a release that vendors (Oracle, Adoptium, Amazon Corretto, Azul, Microsoft…) patch for years.'],
      ['preview feature', 'A fully specified feature that is not final yet. You need <code>--enable-preview</code> to use it, and it may change. String templates were previewed in 21 and 22, then withdrawn.'],
      ['JEP', 'JDK Enhancement Proposal: the numbered design document for each feature (JEP 444 = virtual threads).'],
      ['JPMS', 'The Java Platform Module System (Java 9). It split the JDK into modules and hid its internals.'],
      ['strong encapsulation', 'The JDK blocks reflection into its internals (e.g. <code>sun.*</code>, private fields of <code>java.*</code>) unless you pass <code>--add-opens</code>. Default since Java 16, mandatory since 17.']
    ]
  },
  visual: {
    title: 'Walk the release timeline, then plan a migration',
    caption: '<b>timeline</b>: press Play or Step to walk from Java 8 to 27. Large dots are LTS releases. Each stop lists what became final in that release. <b>migration</b>: hop 8 → 11 → 17 → 21 → 25. Each step shows what breaks, then the fix. Click a dot to jump to it.'
  },
  gotchas: [
    { trap: 'Java EE modules are gone in Java 11', code: `java.lang.NoClassDefFoundError: javax/xml/bind/JAXBException
// also javax.xml.ws (JAX-WS), javax.activation, javax.annotation (@PostConstruct), CORBA`, why: 'Java 8 bundled the Java EE and CORBA modules (XML binding, SOAP web services, remote objects). Java 11 removed them (JEP 320). Code compiled on 8 still needs those classes. The JVM throws <code>NoClassDefFoundError</code> the first time it touches one.', fix: 'Add the standalone artifacts as normal dependencies, e.g. <code>jakarta.xml.bind:jakarta.xml.bind-api</code> plus a runtime such as <code>org.glassfish.jaxb:jaxb-runtime</code>. Use the 2.3.x versions if your code still imports <code>javax.xml.bind</code>.' },
    { trap: 'Reflection into JDK internals fails on 17', code: `java.lang.reflect.InaccessibleObjectException:
  Unable to make field private final byte[] java.lang.String.value accessible:
  module java.base does not "opens java.lang" to unnamed module`, why: 'Java 9–15 only printed a warning for reflection into JDK internals. Java 16 denied it by default. Java 17 removed the <code>--illegal-access</code> switch that turned it back on. Old serializers, mocking libraries and bytecode libraries now throw <code>InaccessibleObjectException</code> when they call <code>setAccessible(true)</code>.', fix: 'Upgrade the library first. As a stopgap, open only the package it needs: <code>--add-opens java.base/java.lang=ALL-UNNAMED</code>. Find offenders by running your tests on the new JDK. <code>jdeps --jdk-internals</code> reads class files, so it finds direct uses of internals but not reflection.' },
    { trap: 'Default charset became UTF-8 in Java 18', code: `new FileReader("export.csv")          // was the platform charset (Windows-1252 on many Windows boxes)
Files.readString(path)                  // always UTF-8 (since 11)`, why: 'Java 18 made UTF-8 the default charset on every operating system (OS), in JEP 400. Code that relied on the OS charset, often Windows-1252 on Windows, now reads and writes different bytes. Nothing throws an error.', fix: 'Always pass a charset, e.g. <code>new FileReader(f, StandardCharsets.UTF_8)</code> or <code>Files.newBufferedReader(p, cs)</code>. For a temporary rollback, start the JVM with <code>-Dfile.encoding=COMPAT</code>.' },
    { trap: 'Parsing the version string', code: `System.getProperty("java.version")   // "1.8.0_402" on 8, "21.0.2" on 21
// code that does .split("\\\\.")[1] thinks Java 21 is "Java 0"`, why: 'Java 9 dropped the “1.” prefix from the version string. Startup checks and old tools that split the string read the wrong number.', fix: 'Use <code>Runtime.version().feature()</code> (Java 10+), which returns 21.' },
    { trap: 'The default garbage collector (GC) changed under you', why: 'Java 9 made G1 the default collector instead of Parallel. A batch job tuned for throughput may show different pauses and CPU use after moving from 8 to 11+. Up to Java 26, a JVM that sees fewer than 2 CPUs or less than ~1.8 GB picks the Serial collector instead. Java 27 picks G1 there too (JEP 523).', fix: 'Pick the GC yourself when it matters:<ul><li><code>-XX:+UseParallelGC</code> for batch jobs.</li><li>G1 for most services.</li><li>Generational ZGC (Java 21+) for low pauses.</li></ul>Compare GC logs before and after the upgrade. See <a href="garbage-collection.html">Garbage collection</a>.' },
    { trap: 'Old build tools and agents don’t know the new class-file version', code: `Unsupported class file major version 65        // 65 = Java 21
WARNING: A Java agent has been loaded dynamically … (Mockito inline mock maker)`, why: 'Bytecode tools (old Gradle, Jacoco, Spring’s classpath scanning, Lombok) must understand the new class-file version, or they fail. Java 21 also warns when a Java agent (a library that rewrites classes) loads into a running JVM (JEP 451). A future release will block that by default.', fix: 'Upgrade Gradle or Maven plugins, Jacoco, Lombok, Mockito and ByteBuddy together with the JDK. In tests, load Mockito with <code>-javaagent</code>. Or allow run-time loading on purpose with <code>-XX:+EnableDynamicAgentLoading</code>.' },
    { trap: '21 → 25: old flags and old escape hatches stop working', code: `java -Djava.security.manager -jar app.jar          // JDK 24+: the JVM refuses to start
System.setSecurityManager(new SecurityManager());   // JDK 24+: UnsupportedOperationException
// WARNING: A terminally deprecated method in sun.misc.Unsafe has been called   (JDK 24+)`, why: 'Several JDK 24–25 changes stop old setups:<ul><li>JDK 24 disabled the Security Manager for good (JEP 486).</li><li>JDK 24 removed non-generational ZGC (JEP 490).</li><li>JDK 24 warns at run time when a library calls the memory-access methods of <code>sun.misc.Unsafe</code> (JEP 498).</li><li>JDK 25 removed the 32-bit x86 port (JEP 503).</li></ul>Class files compiled for 25 have major version 69.', fix: '<ul><li>Remove Security Manager flags and policy files.</li><li>Drop <code>-XX:+ZGenerational</code> and <code>-XX:-ZGenerational</code>. Plain <code>-XX:+UseZGC</code> is now generational.</li><li>Upgrade libraries that still call <code>Unsafe</code>, and bytecode tools that must read version 69.</li></ul>' }
  ],
  scenarios: [
    { title: 'The 8 → 17 upgrade passes CI but crashes on startup in staging',
      symptom: 'Unit tests pass on JDK 17. In staging, the service crashes soon after startup with <code>IllegalAccessError: … module java.desktop does not export sun.font to unnamed module</code>. It comes from a PDF library that the tests never exercised.',
      diagnose: `jdeps --jdk-internals --multi-release 17 --class-path 'libs/*' app.jar
# pdfkit-2.1.jar -> java.desktop
#    com.pdfkit.FontCache  -> sun.font.FontManager   JDK internal API (java.desktop)
# Warning: JDK internal APIs are unsupported and private to JDK implementation…`,
      cause: 'An old library called JDK-internal classes directly. Java 8 allowed that. Java 16 denied it by default, and Java 17 removed the switch that re-allowed it. The code ran only when the service rendered its first invoice.',
      fix: 'Upgrade or replace the library. If you must ship now, add the narrowest <code>--add-exports</code> flag (or <code>--add-opens</code>, if the library uses reflection), plus a ticket to remove it. Run <code>jdeps</code> on every dependency, not only on your own code.',
      fixCode: `# temporary, documented, and tracked
JAVA_TOOL_OPTIONS="--add-exports java.desktop/sun.font=ALL-UNNAMED"`, lang: 'bash' },
    { title: 'OOMKilled pods on an old Java 8 build',
      symptom: 'A legacy service runs in Kubernetes with a 1 GiB memory limit. Under load, the kernel kills the pod for using too much memory (<code>OOMKilled</code>). Its heap metrics look fine.',
      diagnose: `kubectl exec "$POD" -- java -XX:+PrintFlagsFinal -version | grep -E 'MaxHeapSize|UseContainerSupport'
# MaxHeapSize = 8388608000        ← a quarter of the NODE's 32 GB, not of the 1 GiB limit
# (no UseContainerSupport flag on this 8u build)`,
      cause: 'Before 8u191 (and JDK 10), the JVM ignored container limits. It sized its heap from the whole host’s memory and CPUs. The heap grew past the 1 GiB limit, and the kernel killed the process.',
      fix: 'Move to a current JDK (11, 17, 21, 25, or a recent 8u). Container support is on by default there. Size the heap as a share of the limit. Leave room for metaspace (class metadata), thread stacks and direct memory.',
      fixCode: `# Java 11+ (and 8u191+)
JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"`, lang: 'bash' },
    { title: 'Accented names garbled after moving a Windows batch job to Java 21',
      symptom: 'After the JDK upgrade, a nightly import on Windows Server writes “RenÃ©” instead of “René”. The same job on Linux is fine.',
      diagnose: `// java 17 on Windows:  Charset.defaultCharset()  → windows-1252
// java 21 on Windows:  Charset.defaultCharset()  → UTF-8   (JEP 400, Java 18)
Reader r = new FileReader(file);          // uses the default charset`,
      cause: 'The partner’s file is in Windows-1252. On Java 17, the default charset on Windows happened to match it. Since Java 18 the default is UTF-8 everywhere, so the JVM decodes the same bytes differently.',
      fix: 'Name the charset the file really uses. Never depend on the default.',
      fixCode: `try (BufferedReader r = Files.newBufferedReader(file, Charset.forName("windows-1252"))) {
    r.lines().map(Importer::parse).forEach(repo::save);
}` }
  ],
  puzzles: [
    { kind: 'predict', q: 'Java 21 pattern matching. What does this print?', code: `public class Main {
    sealed interface Shape {}
    record Circle(double r) implements Shape {}
    record Square(double side) implements Shape {}

    static String describe(Object o) {
        return switch (o) {
            case Circle(double r) when r > 10 -> "big circle";
            case Circle c -> "circle";
            case Square(double s) -> "square " + s;
            case null -> "null!";
            default -> "other";
        };
    }

    public static void main(String[] a) {
        System.out.println(describe(new Circle(11)) + ", " + describe(new Circle(1)) + ", "
                + describe(new Square(2)) + ", " + describe(null) + ", " + describe("x"));
    }
}`, options: ['big circle, circle, square 2.0, null!, other', 'circle, circle, square 2, null!, other', 'big circle, circle, square 2.0, then NullPointerException', 'It does not compile: default is not allowed with sealed types'], answer: 0, run: true, expect: 'big circle, circle, square 2.0, null!, other', explain: 'Java 21 finalized pattern matching for switch and record patterns. Cases are tried top to bottom. The guard <code>when r &gt; 10</code> sends the big circle to the first case. <code>case null</code> is allowed, so a null no longer throws <code>NullPointerException</code>. The switch is over <code>Object</code>, so it needs <code>default</code>. A <code>double</code> joined into a string prints as <b>2.0</b>.' },
    { kind: 'predict', q: 'Sequenced collections (Java 21). Output?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        List<Integer> list = new ArrayList<>(List.of(1, 2, 3));
        list.addFirst(0);
        SequencedSet<String> set = new LinkedHashSet<>(List.of("a", "b", "c"));
        System.out.println(list.getLast() + " " + list.reversed() + " " + set.reversed().getFirst());
    }
}`, options: ['3 [3, 2, 1, 0] c', '0 [3, 2, 1, 0] a', '3 [0, 1, 2, 3] c', 'It does not compile on 21: addFirst is Deque-only'], answer: 0, run: true, expect: '3 [3, 2, 1, 0] c', explain: 'Java 21 added the <code>SequencedCollection</code> interface. It gives List, Deque, LinkedHashSet, SortedSet and others one shared set of methods. They add, get and remove at both ends (<code>addFirst</code>, <code>getLast</code>, …). <code>reversed()</code> returns a reversed <i>view</i>, not a copy. <code>SequencedMap</code> does the same for maps. Before 21, the last element was <code>list.get(list.size() - 1)</code>.' },
    { kind: 'predict', q: 'Java 11 string methods. What does this print?', code: `public class Main {
    public static void main(String[] a) {
        String s = "\\u2005hi\\u2005";          // U+2005 is a Unicode space, not ASCII
        System.out.println(s.trim().length() + " " + s.strip().length() + " "
                + "ab".repeat(3) + " " + "   ".isBlank());
    }
}`, options: ['2 2 ababab true', '4 2 ababab true', '4 4 ababab false', '2 4 ab3 true'], answer: 1, run: true, expect: '4 2 ababab true', explain: '<code>trim()</code> removes only characters ≤ U+0020, so the U+2005 spaces stay: length <b>4</b>. Java 11’s <code>strip()</code> uses <code>Character.isWhitespace</code>, so it removes them: <b>2</b>. Java 11 also added <code>repeat</code> and <code>isBlank</code>, plus <code>lines()</code> and <code>stripLeading/Trailing</code>.' },
    { kind: 'predict', q: 'Helpful NullPointerExceptions (Java 14+, on by default since 15). What is printed?', code: `public class Main {
    static String name;

    public static void main(String[] a) {
        try {
            System.out.println(name.length());
        } catch (NullPointerException e) {
            System.out.println(e.getMessage());
        }
    }
}`, options: ['null', 'java.lang.NullPointerException', 'Cannot invoke "String.length()" because "Main.name" is null', 'name is null'], answer: 2, run: true, expect: 'Cannot invoke "String.length()" because "Main.name" is null', explain: 'Since Java 14 (on by default from 15), the message names <i>which</i> reference was null. On Java 8, <code>getMessage()</code> returned <code>null</code>. Local variable names appear only if the class was compiled with debug info (<code>-g</code>). Otherwise you see placeholders like <code>"&lt;local1&gt;"</code>.' },
    { kind: 'predict', q: '<code>var</code> with a diamond. Output?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        var list = new ArrayList<>();
        list.add(1);
        list.add("two");
        var n = 10;
        var d = n / 4;
        System.out.println(list + " " + d);
    }
}`, options: ['It does not compile: mixed types', '[1, two] 2', '[1, two] 2.5', '[1, "two"] 2'], answer: 1, run: true, expect: '[1, two] 2', explain: '<code>var</code> (Java 10) takes the variable’s type from the initializer. A bare diamond gives <code>ArrayList&lt;Object&gt;</code>, so any object goes in. <code>n</code> is an <code>int</code>, so <code>n / 4</code> is integer division: <b>2</b>. <code>var</code> is still static typing. You only skip writing the type.' },
    { kind: 'concept', q: 'You move a Java 8 service to Java 11 and get <code>NoClassDefFoundError: javax/xml/bind/JAXBException</code>. Why?', options: ['JAXB was deprecated, and deprecated classes are hidden', 'JEP 320 removed the Java EE modules (JAXB, JAX-WS, …) from the JDK in Java 11', 'The module system blocks javax.* packages by default', 'Java 11 renamed javax to jakarta'], answer: 1, explain: 'Java 9 deprecated these modules, and Java 11 <b>removed</b> them. Add them back as normal dependencies. The <code>javax → jakarta</code> package rename is a separate Jakarta EE 9 change. You meet it when you move to Spring Boot 3.' },
    { kind: 'concept', q: 'Java 25 (LTS). Which of these still needs <code>--enable-preview</code>?', options: ['Scoped values', 'Stream gatherers', 'Structured concurrency', 'Unnamed variables (<code>_</code>)'], answer: 2, explain: 'Structured concurrency is in its fifth preview in Java 25. It is still a preview in 26 (sixth) and 27 (seventh). The others are final: unnamed variables and patterns in 22, stream gatherers in 24, scoped values in 25. For contrast, Java 21 finalized virtual threads, record patterns, pattern matching for switch and sequenced collections. String templates were a preview that was withdrawn.' },
    { kind: 'concept', q: 'An old library calls <code>setAccessible(true)</code> on a private field of <code>java.lang.String</code>. On Java 11 you see a warning. On Java 17 you get…', options: ['The same warning', 'InaccessibleObjectException, unless the package is opened with --add-opens', 'A SecurityException from the Security Manager', 'It works silently'], answer: 1, explain: 'Java 9–15 printed “WARNING: An illegal reflective access operation has occurred”. Java 16 denied the access by default. Java 17 removed the option that allowed it. Now <code>setAccessible(true)</code> throws <code>InaccessibleObjectException</code>, unless the JVM starts with <code>--add-opens java.base/java.lang=ALL-UNNAMED</code>.' }
  ],
  interview: [
    { q: 'Which Java versions are LTS, and how does the release model work?', a: '<p>Since Java 10 (2018), a release ships every six months, in March and September. The LTS releases are 8, 11, 17, 21 and 25. <b>Java 25 (September 2025) is the current LTS.</b> Since 17, an LTS comes every two years (before that, every three). So the next LTS is expected to be Java 29, in September 2027. Java 26 and 27 shipped in March and September 2026 and are not LTS. Vendors such as Oracle, Adoptium, Corretto, Azul and Red Hat patch each LTS line for years. A non-LTS release gets updates only until the next release ships.</p>', lvl: 'core' },
    { q: 'What were the big changes in Java 8?', a: '<ul><li>Lambdas and method references.</li><li>The Streams API.</li><li>Default and static methods in interfaces.</li><li><code>Optional</code>.</li><li><code>java.time</code>, replacing <code>Date</code> and <code>Calendar</code>.</li><li><code>CompletableFuture</code>.</li><li>In the JVM, Metaspace (native memory for class metadata) replaced PermGen (a fixed-size heap area).</li><li>Nashorn, a JavaScript engine (removed in 15).</li></ul>', lvl: 'core' },
    { q: 'What did Java 9–11 add?', a: '<ul><li><b>9</b>: modules (the Java Platform Module System, JPMS), JShell (an interactive shell), <code>List.of/Set.of/Map.of</code>, G1 as default GC, compact strings (1 byte per Latin-1 char), <code>VarHandle</code>, private interface methods, <code>ProcessHandle</code>, multi-release JARs.</li><li><b>10</b>: <code>var</code> for local variables, <code>List.copyOf</code>, container awareness on by default.</li><li><b>11 (LTS)</b>: standard <code>HttpClient</code>, <code>String.isBlank/strip/lines/repeat</code>, <code>Files.readString</code>, running one source file (<code>java Main.java</code>), JDK Flight Recorder (JFR) open-sourced, experimental ZGC, Transport Layer Security (TLS) 1.3. Java EE and CORBA modules removed.</li></ul>', lvl: 'core' },
    { q: 'What did Java 12–17 add?', a: '<ul><li>Switch expressions with <code>-&gt;</code> and <code>yield</code> (final in 14).</li><li>Helpful NullPointerException messages (14).</li><li>Text blocks (15).</li><li>ZGC and Shenandoah (low-pause collectors) ready for production (15).</li><li>Records and pattern matching for <code>instanceof</code> (16), <code>Stream.toList()</code> (16).</li><li>Sealed classes (17), the <code>RandomGenerator</code> API (17).</li><li>Strong encapsulation of JDK internals (default in 16, mandatory in 17).</li></ul>', lvl: 'core' },
    { q: 'What is new in Java 21?', a: '<ul><li>Virtual threads.</li><li>Pattern matching for switch and record patterns. With sealed types they give exhaustive, data-oriented code.</li><li>Sequenced collections: <code>getFirst</code>, <code>getLast</code>, <code>reversed</code>.</li><li>Generational ZGC (opt-in with <code>-XX:+ZGenerational</code> in 21).</li><li>Small APIs: <code>Math.clamp</code>, <code>StringBuilder.repeat</code>, <code>String.indexOf(ch, from, to)</code>.</li><li>Previews in 21 that are final now: unnamed patterns and variables (22), scoped values (25), instance main methods (25). Structured concurrency is still a preview.</li></ul>', lvl: 'core' },
    { q: 'What did Java 22–25 add? What do interviewers ask about?', a: '<ul><li><b>“Is <code>synchronized</code> still a problem with virtual threads?”</b> Not since 24 (JEP 491). On 21–23 a virtual thread that blocks inside <code>synchronized</code> pins its carrier.</li><li><b>“ThreadLocal or ScopedValue?”</b> Scoped values (JEP 506, final in 25) pass a read-only value down a call chain. The value is bound for one call and the child tasks it starts. Unlike a <code>ThreadLocal</code>, no code can change it. Structured concurrency is still a preview in 25.</li><li><b>“What is a gatherer?”</b> A custom intermediate stream operation (<code>stream.gather(…)</code>, final in 24). <code>Gatherers.windowFixed</code>, <code>windowSliding</code>, <code>mapConcurrent</code>.</li><li><b>“What is <code>_</code>?”</b> An unnamed variable or pattern (final in 22): <code>catch (IOException _)</code>, <code>case Point(var x, _)</code>.</li><li><b>“Can code run before <code>super()</code>?”</b> Yes in 25 (flexible constructor bodies, JEP 513): validate or compute arguments first, as long as you don’t use <code>this</code>.</li><li><b>“How do you call native code?”</b> The FFM API (final in 22) replaces most uses of the Java Native Interface (JNI) and <code>Unsafe</code>.</li><li><b>JVM</b>: generational ZGC is the default ZGC mode (23) and the only one (24). Compact object headers (smaller per-object headers) are a supported option in 25 (<code>-XX:+UseCompactObjectHeaders</code>, JEP 519). Generational Shenandoah is supported in 25. The ahead-of-time (AOT) cache stores loaded and linked classes (24). In 25 it needs simpler flags and also stores method profiles.</li><li><b>Small things</b>: Markdown doc comments (23), <code>void main()</code> and compact source files (25), <code>import module java.base;</code> (25), a Key Derivation Function (KDF) API (25).</li><li><b>Still preview in 25</b>: structured concurrency, primitive types in patterns, stable values, PEM encodings (text format for keys and certificates).</li></ul>', fu: 'Which of these would make you upgrade from 21? (Usually JEP 491 for virtual threads, and the free memory from compact headers.)', lvl: 'core' },
    { q: 'What about Java 26 and 27?', a: '<p>Both are six-month feature releases, not LTS. Production teams mostly stay on 25, but know the direction.</p><ul><li><b>26 (March 2026)</b>:<ul><li>HTTP/3 support in <code>HttpClient</code> (JEP 517).</li><li>The Applet API (JEP 504) and <code>Thread.stop</code> are removed.</li><li>“Prepare to make final mean final” (JEP 500): the JVM warns when deep reflection changes a <code>final</code> field.</li><li>The AOT cache can store objects with any GC (JEP 516).</li><li>G1 throughput improves (JEP 522).</li><li>Previews: structured concurrency, primitive types in patterns, and <b>lazy constants</b> (the renamed stable values).</li></ul></li><li><b>27 (September 2026)</b>:<ul><li>G1 becomes the default collector in all environments (JEP 523). Small containers no longer fall back to Serial.</li><li>Compact object headers are on by default (JEP 534).</li><li>Post-quantum hybrid key exchange for TLS 1.3 (JEP 527).</li><li>Previews: lazy constants (third), structured concurrency (seventh), primitive types in patterns.</li></ul></li></ul>', lvl: 'deep' },
    { q: 'How would you plan an upgrade from Java 8 to 21 or 25?', a: '<ol><li>Take stock: run <code>jdeps --jdk-internals</code> and <code>jdeprscan</code> over the app and all dependencies.</li><li>Upgrade the build (Maven/Gradle, plugins, Jacoco). Upgrade libraries that touch internals (Lombok, Mockito, ByteBuddy, Hibernate, Jackson, Spring).</li><li>Add a CI job on the new JDK with <code>--release 21</code> (or 25), while production stays on the old one.</li><li>Fix removals (Java EE modules, Nashorn, Security Manager on 24+), reflection (<code>--add-opens</code> only as a stopgap), charset assumptions and version parsing.</li><li>Roll out with GC logs and JFR on. Compare latency and memory.</li><li>Only then use new language features.</li></ol><p>On Spring Boot 2, the move to Boot 3 (Java 17+, <code>jakarta.*</code>) is a separate step. Tools like OpenRewrite automate much of it. Going 21 → 25 is the easy hop: mostly flags and library versions. Spring Boot 4 still needs only Java 17, and supports 25.</p>', lvl: 'deep' },
    { q: 'What is the module system, and do you have to use it?', a: '<p>The Java Platform Module System (JPMS, Java 9) groups packages into modules. Each module lists what it <code>requires</code> and <code>exports</code> in <code>module-info.java</code>. The JVM enforces those lists. The JDK itself is modular, so <code>jlink</code> can build a custom runtime with only the modules you need. Your app does not have to be modular. Class-path code lives in the “unnamed module” and works as before. For most teams, the real impact was the lockdown of JDK internals.</p>', lvl: 'deep' },
    { q: 'What is a preview feature?', a: '<p>A complete, specified feature that is not permanent yet. You opt in with <code>--enable-preview</code> when compiling and running. Those class files run only on that exact JDK version. Previews can change or vanish: string templates were previewed in 21 and 22, then dropped. Incubator modules (<code>jdk.incubator.*</code>) do the same for APIs.</p>', lvl: 'core' },
    { q: 'Which things were removed or disabled between 8 and 25?', a: '<ul><li>Java EE and CORBA modules (11), Nashorn (15), the experimental ahead-of-time (AOT) and Graal just-in-time (JIT) compilers (17), RMI activation (17). Applet API deprecated for removal (17).</li><li>Biased locking (an old lock optimization) disabled (15).</li><li>Security Manager deprecated for removal (17), disabled for good in 24 (JEP 486).</li><li>Finalization deprecated for removal (18).</li><li><code>Thread.stop</code> throws <code>UnsupportedOperationException</code> (20), then removed (26).</li><li>Constructors like <code>new Integer(1)</code> deprecated for removal (16).</li><li>Non-generational ZGC removed (24). Memory-access methods of <code>sun.misc.Unsafe</code> deprecated for removal (23), with run-time warnings from 24.</li><li>32-bit x86 port removed (25). Applet API removed (26).</li></ul>', lvl: 'deep' }
  ],
  code: [
    { title: 'Build config for Java 21 or 25', lang: 'text', code: `<!-- pom.xml -->
<properties>
  <java.version>21</java.version>                          <!-- Spring Boot parent reads this; 25 for the current LTS -->
  <maven.compiler.release>21</maven.compiler.release>      <!-- checks APIs, not only bytecode -->
</properties>

<plugin>
  <groupId>org.apache.maven.plugins</groupId>
  <artifactId>maven-enforcer-plugin</artifactId>
  <executions><execution><goals><goal>enforce</goal></goals>
    <configuration><rules>
      <requireJavaVersion><version>[21,)</version></requireJavaVersion>
    </rules></configuration>
  </execution></executions>
</plugin>

// build.gradle.kts
java { toolchain { languageVersion = JavaLanguageVersion.of(21) } }`, note: 'Prefer <code>release</code> over <code>source</code>/<code>target</code>. With only <code>target</code>, code built on 21 for 8 can still call APIs missing on 8.' },
    { title: 'Find upgrade blockers before they find you', lang: 'bash', code: `# uses of JDK internal APIs, in your jar and every dependency
jdeps --jdk-internals --multi-release 21 --class-path 'target/lib/*' target/app.jar

# uses of deprecated / removed APIs
jdeprscan --release 21 --class-path 'target/lib/*' target/app.jar

# what the running JVM actually decided (GC, heap, container limits)
java -XX:+PrintCommandLineFlags -version
java -Xlog:os+container=info -version      # cgroup limits as seen by the JVM`, note: 'Run the tests on the target JDK in CI for a while before switching production.' },
    { title: 'The same code, Java 8 vs Java 21', lang: 'java', code: `// Java 8
public final class Money {
    private final BigDecimal amount; private final String currency;
    public Money(BigDecimal amount, String currency) { this.amount = amount; this.currency = currency; }
    /* getters, equals, hashCode, toString … 40 lines */
}
String label(Object o) {
    if (o instanceof Money) { Money m = (Money) o; return m.getAmount() + " " + m.getCurrency(); }
    else if (o instanceof String) { return (String) o; }
    return "?";
}

// Java 21
public record Money(BigDecimal amount, String currency) {}
String label(Object o) {
    return switch (o) {
        case Money(var amount, var currency) -> amount + " " + currency;
        case String s -> s;
        default -> "?";
    };
}`, note: 'See <a href="sealed-pattern-matching.html">Sealed types & pattern matching</a> and <a href="immutability-records.html">Immutability & records</a>.' },
    { title: 'Java 25 in one file', lang: 'java', code: `// Main.java, run with: java Main.java   (needs JDK 25; not valid on 21)
// A compact source file: no class declaration, instance main (JEP 512).
import module java.base;                 // JEP 511 (compact source files import java.base anyway)

static final ScopedValue<String> USER = ScopedValue.newInstance();        // JEP 506

class Order {
    final int cents;
    Order(String raw) {
        int parsed = Integer.parseInt(raw.strip());    // JEP 513: statements before this(...)
        if (parsed < 0) throw new IllegalArgumentException(raw);
        this(parsed);
    }
    Order(int cents) { this.cents = cents; }
}

void main() {
    ScopedValue.where(USER, "asha").run(() -> IO.println("user = " + USER.get()));

    List<List<Integer>> pages = Stream.of(1, 2, 3, 4, 5)
            .gather(Gatherers.windowFixed(2))          // stream gatherers, final in 24
            .toList();
    IO.println(pages);                                 // [[1, 2], [3, 4], [5]]

    try { new Order(" x "); }
    catch (NumberFormatException _) {                  // unnamed variable, final in 22
        IO.println("not a number");
    }
}`, note: 'Everything here is final in Java 25, with no <code>--enable-preview</code>. See <a href="virtual-threads.html">Virtual threads</a> for scoped values and structured concurrency.' }
  ]
});
