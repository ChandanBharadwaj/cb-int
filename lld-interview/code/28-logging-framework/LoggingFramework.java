import java.io.BufferedWriter;
import java.io.IOException;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Function;
import java.util.function.LongSupplier;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/* Page 28 · Design a logging framework: a small Logback / Log4j 2 style library.
   - Level                TRACE < DEBUG < INFO < WARN < ERROR (OFF turns a logger off).
   - Log                  what application code sees (the facade): info("order {} paid", id), isEnabled(level).
                          NopLog is its null object: a logger that does nothing, for when logging is off.
   - Logger               one named logger in a tree by dots: "com.shop.orders" is a child of "com.shop".
                          A logger with no level of its own uses its nearest ancestor's (its effective level).
                          An event goes to this logger's appenders, then its parent's, up to the root,
                          unless a logger on the way has additivity switched off.
   - LogManager           the registry (factory) of loggers by name; one root. getDefault() is a convenience
                          singleton, but tests build their own manager with a fake clock.
   - LogEvent             one record: time, level, logger name, thread, formatted message, MDC copy, error.
                          Immutable, so it can be handed to another thread.
   - Appender             an output. AbstractAppender is a template method: started? -> filters -> layout ->
                          write under the appender's own lock, so lines from many threads never mix.
                          ConsoleAppender, ListAppender, FileAppender, RollingFileAppender (by size).
   - Layout               strategy for turning an event into text: PatternLayout or JsonLayout (one line each).
   - Filter               yes/no per event, per appender: ThresholdFilter and any lambda.
   - AsyncAppender        a bounded BlockingQueue and one worker thread in front of another appender. When the
                          queue is full: BLOCK the caller, DROP_NEWEST, or DROP_LOW_LEVELS (drop TRACE/DEBUG/INFO
                          once the queue is nearly full; WARN and ERROR still wait). stop() flushes the queue.
   - MDC                  per-thread context (request id, user id) copied into every event. ThreadLocal, so it
                          does NOT follow work to another thread unless you wrap the task (MDC.wrap).
   - LogConfig            a builder for levels, additivity and appenders, applied to a manager.
   Run: javac -d out LoggingFramework.java && java -ea -cp out LoggingFramework */

enum Level {
    TRACE, DEBUG, INFO, WARN, ERROR, OFF;

    boolean atLeast(Level other) { return compareTo(other) >= 0; }
}

record LogEvent(long timeMillis, Level level, String logger, String thread,
                String message, Map<String, String> mdc, Throwable error) {}

/** "{}" placeholders, filled only after the level check passed. A last Throwable argument with no {} left is the error. */
final class MessageFormatter {
    record Formatted(String text, Throwable error) {}

    /** A toString() that throws must not break the caller: SLF4J prints the same marker. */
    private static String text(Object arg) {
        try { return String.valueOf(arg); } catch (RuntimeException e) { return "[FAILED toString()]"; }
    }

    static Formatted format(String pattern, Object... args) {
        if (pattern == null) return new Formatted("null", null);
        int n = args == null ? 0 : args.length;
        Throwable error = n > 0 && args[n - 1] instanceof Throwable t ? t : null;
        StringBuilder sb = new StringBuilder(pattern.length() + 16 * n);
        int from = 0, used = 0;
        while (true) {
            int at = pattern.indexOf("{}", from);
            if (at < 0 || used == n) break;
            sb.append(pattern, from, at).append(text(args[used++]));   // toString() runs only here
            from = at + 2;
        }
        sb.append(pattern, from, pattern.length());
        if (error != null && used == n) error = null;          // the throwable filled a {}: it is an argument
        return new Formatted(sb.toString(), error);
    }
}

/** The facade application code depends on. Logger implements it; NopLog is the null object. */
interface Log {
    String name();
    boolean isEnabled(Level level);
    void log(Level level, String format, Object... args);
    void log(Level level, Supplier<String> message);

    default void trace(String format, Object... args) { log(Level.TRACE, format, args); }
    default void debug(String format, Object... args) { log(Level.DEBUG, format, args); }
    default void info(String format, Object... args) { log(Level.INFO, format, args); }
    default void warn(String format, Object... args) { log(Level.WARN, format, args); }
    default void error(String format, Object... args) { log(Level.ERROR, format, args); }
    default void debug(Supplier<String> message) { log(Level.DEBUG, message); }
}

/** Null object: safe to call, does nothing, costs one virtual call. */
enum NopLog implements Log {
    INSTANCE;
    public boolean isEnabled(Level level) { return false; }
    public void log(Level level, String format, Object... args) { }
    public void log(Level level, Supplier<String> message) { }
}

/** Per-thread context, copied into each event. A ThreadLocal: a pool thread keeps it until someone clears it. */
final class MDC {
    private static final ThreadLocal<Map<String, String>> MAP = ThreadLocal.withInitial(HashMap::new);

    static void put(String key, String value) {
        if (key == null || value == null) throw new IllegalArgumentException("MDC key and value must not be null");
        MAP.get().put(key, value);
    }
    static String get(String key) { return MAP.get().get(key); }
    static void remove(String key) { MAP.get().remove(key); }
    static void clear() { MAP.get().clear(); }
    static Map<String, String> copy() { Map<String, String> m = MAP.get(); return m.isEmpty() ? Map.of() : Map.copyOf(m); }
    private static void replace(Map<String, String> m) { Map<String, String> cur = MAP.get(); cur.clear(); cur.putAll(m); }

    /** try (var c = MDC.putCloseable("requestId", id)) { ... } removes the key even when the code throws. */
    static AutoCloseable putCloseable(String key, String value) {
        put(key, value);
        return () -> remove(key);
    }

    /** Captures the caller's context now; the task runs with it on any thread, then that thread's own context comes back. */
    static Runnable wrap(Runnable task) {
        Map<String, String> captured = copy();
        return () -> {
            Map<String, String> before = copy();
            replace(captured);
            try { task.run(); } finally { replace(before); }
        };
    }
}

interface Filter { boolean allows(LogEvent e); }

record ThresholdFilter(Level min) implements Filter {
    public boolean allows(LogEvent e) { return e.level().atLeast(min); }
}

/** Strategy: how one event becomes text. Each result is one whole line, ending in \n. */
interface Layout { String format(LogEvent e); }

/** %d %level %logger %thread %msg %X{key} %ex, compiled once into a list of small functions. */
final class PatternLayout implements Layout {
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm:ss.SSS").withZone(ZoneOffset.UTC);
    private static final Pattern TOKEN = Pattern.compile("%(d|level|logger|thread|msg|ex|X\\{([^}]+)})");
    private final List<Function<LogEvent, String>> parts = new ArrayList<>();

    PatternLayout(String pattern) {
        Matcher m = TOKEN.matcher(pattern);
        int from = 0;
        while (m.find()) {
            String text = pattern.substring(from, m.start());
            if (!text.isEmpty()) parts.add(e -> text);
            String key = m.group(2);
            parts.add(switch (m.group(1)) {
                case "d" -> e -> TIME.format(Instant.ofEpochMilli(e.timeMillis()));
                case "level" -> e -> String.format("%-5s", e.level());
                case "logger" -> LogEvent::logger;
                case "thread" -> LogEvent::thread;
                case "msg" -> LogEvent::message;
                case "ex" -> e -> e.error() == null ? "" : " " + e.error();
                default -> e -> e.mdc().getOrDefault(key, "-");
            });
            from = m.end();
        }
        String tail = pattern.substring(from);
        if (!tail.isEmpty()) parts.add(e -> tail);
    }

    public String format(LogEvent e) {
        StringBuilder sb = new StringBuilder(96);
        for (Function<LogEvent, String> p : parts) sb.append(p.apply(e));
        return sb.append('\n').toString();
    }
}

/** One JSON object per line ("JSON Lines"), so a log shipper can parse each line on its own. */
final class JsonLayout implements Layout {
    public String format(LogEvent e) {
        StringBuilder sb = new StringBuilder(160).append('{');
        field(sb, "ts", Instant.ofEpochMilli(e.timeMillis()).toString()).append(',');
        field(sb, "level", e.level().name()).append(',');
        field(sb, "logger", e.logger()).append(',');
        field(sb, "thread", e.thread()).append(',');
        field(sb, "msg", e.message());
        for (Map.Entry<String, String> kv : new TreeMap<>(e.mdc()).entrySet()) field(sb.append(','), kv.getKey(), kv.getValue());
        if (e.error() != null) field(sb.append(','), "error", e.error().toString());
        return sb.append("}\n").toString();
    }

    private static StringBuilder field(StringBuilder sb, String k, String v) { return quote(quote(sb, k).append(':'), v); }

    static StringBuilder quote(StringBuilder sb, String s) {
        sb.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> { if (c < 0x20) sb.append(String.format("\\u%04x", (int) c)); else sb.append(c); }
            }
        }
        return sb.append('"');
    }
}

/** An output. Lifecycle: built (not started) -> start() -> started -> stop() -> stopped. */
interface Appender {
    String name();
    void append(LogEvent e);
    void start();
    void stop();
    boolean isStarted();
}

/** Template method: the fixed steps live here; a subclass writes only write(line). */
abstract class AbstractAppender implements Appender {
    private final String name;
    private final Layout layout;
    private final List<Filter> filters = new CopyOnWriteArrayList<>();
    private final Object lock = new Object();                  // one lock per appender, not one for the framework
    private volatile boolean started;
    final AtomicLong written = new AtomicLong(), failed = new AtomicLong();

    AbstractAppender(String name, Layout layout) { this.name = name; this.layout = layout; }

    public final void append(LogEvent e) {
        if (!started) return;
        for (Filter f : filters) if (!f.allows(e)) return;    // 1. filters: any "no" stops it here
        String line = layout.format(e);                        // 2. format outside the lock: it can be slow
        synchronized (lock) {                                  // 3. one whole line at a time
            try { write(line); written.incrementAndGet(); }
            catch (IOException | RuntimeException ex) { failed.incrementAndGet(); }   // logging never throws into the app
        }
    }

    protected abstract void write(String line) throws IOException;
    protected void open() throws IOException { }
    protected void close() throws IOException { }

    AbstractAppender addFilter(Filter f) { filters.add(f); return this; }
    public String name() { return name; }
    public boolean isStarted() { return started; }
    public void start() {
        synchronized (lock) {
            try { open(); started = true; } catch (IOException ex) { throw new IllegalStateException("cannot start " + name, ex); }
        }
    }
    public void stop() {
        synchronized (lock) {
            started = false;
            try { close(); } catch (IOException ex) { failed.incrementAndGet(); }
        }
    }
}

final class ConsoleAppender extends AbstractAppender {
    private final PrintStream out;
    ConsoleAppender(String name, Layout layout, PrintStream out) { super(name, layout); this.out = out; }
    protected void write(String line) { out.print(line); out.flush(); }
}

/** Keeps lines in memory: for tests and for the demo. */
final class ListAppender extends AbstractAppender {
    final List<String> lines = Collections.synchronizedList(new ArrayList<>());
    ListAppender(String name, Layout layout) { super(name, layout); }
    protected void write(String line) { lines.add(line); }
}

class FileAppender extends AbstractAppender {
    protected final Path file;
    protected BufferedWriter out;
    protected long size;

    FileAppender(String name, Layout layout, Path file) { super(name, layout); this.file = file; }

    protected void open() throws IOException {
        out = Files.newBufferedWriter(file, StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        size = Files.size(file);
    }
    protected void write(String line) throws IOException {
        out.write(line);
        out.flush();                                           // immediate flush: a crash loses at most this line
        size += line.getBytes(StandardCharsets.UTF_8).length;
    }
    protected void close() throws IOException { if (out != null) out.close(); }
}

/** Rolls over by size: app.log -> app.1.log -> app.2.log ...; the oldest beyond maxFiles is deleted. */
final class RollingFileAppender extends FileAppender {
    private final long maxBytes;
    private final int maxFiles;
    int rollovers;

    RollingFileAppender(String name, Layout layout, Path file, long maxBytes, int maxFiles) {
        super(name, layout, file);
        if (maxBytes < 1 || maxFiles < 1) throw new IllegalArgumentException("maxBytes and maxFiles must be positive");
        this.maxBytes = maxBytes;
        this.maxFiles = maxFiles;
    }

    static Path backup(Path file, int i) {
        String n = file.getFileName().toString(), base = n.endsWith(".log") ? n.substring(0, n.length() - 4) : n;
        return file.resolveSibling(base + "." + i + ".log");
    }

    protected void write(String line) throws IOException {
        long len = line.getBytes(StandardCharsets.UTF_8).length;
        if (size > 0 && size + len > maxBytes) rollover();     // never split a line across two files
        super.write(line);
    }

    private void rollover() throws IOException {               // runs under the appender's lock
        out.close();
        Files.deleteIfExists(backup(file, maxFiles - 1));
        for (int i = maxFiles - 2; i >= 1; i--) {
            if (Files.exists(backup(file, i))) Files.move(backup(file, i), backup(file, i + 1), StandardCopyOption.REPLACE_EXISTING);
        }
        if (maxFiles > 1) Files.move(file, backup(file, 1), StandardCopyOption.REPLACE_EXISTING);
        else Files.delete(file);
        rollovers++;
        open();
    }
}

/** A bounded queue and one worker thread in front of another appender. */
final class AsyncAppender implements Appender {
    enum WhenFull { BLOCK, DROP_NEWEST, DROP_LOW_LEVELS }

    private static final LogEvent STOP = new LogEvent(0, Level.OFF, "", "", "", Map.of(), null);   // poison pill
    private final String name;
    private final Appender target;
    private final BlockingQueue<LogEvent> queue;
    private final WhenFull policy;
    private final int lowLevelRoom;            // DROP_LOW_LEVELS: below this much free room, TRACE..INFO are dropped
    private final long maxFlushMillis;
    private final Thread worker;
    private volatile boolean started;
    final AtomicLong dropped = new AtomicLong(), waits = new AtomicLong();

    AsyncAppender(String name, Appender target, int capacity, WhenFull policy, long maxFlushMillis) {
        this.name = name;
        this.target = target;
        this.queue = new ArrayBlockingQueue<>(capacity);
        this.policy = policy;
        this.lowLevelRoom = Math.max(1, capacity / 5);       // Logback's default: a fifth of the queue
        this.maxFlushMillis = maxFlushMillis;
        this.worker = new Thread(this::drain, "async-" + name);
        this.worker.setDaemon(true);                        // must not keep the JVM alive; stop() flushes instead
    }

    public void append(LogEvent e) {
        if (!started) return;
        switch (policy) {
            case BLOCK -> put(e);
            case DROP_NEWEST -> { if (!queue.offer(e)) dropped.incrementAndGet(); }
            case DROP_LOW_LEVELS -> {
                if (e.level().atLeast(Level.WARN)) put(e);          // WARN and ERROR are never dropped: they wait
                else if (queue.remainingCapacity() < lowLevelRoom || !queue.offer(e)) dropped.incrementAndGet();
            }
        }
    }

    private void put(LogEvent e) {
        if (queue.offer(e)) return;
        waits.incrementAndGet();                            // the caller's thread now waits for the disk
        putWaiting(e);
    }

    private void putWaiting(LogEvent e) {
        boolean interrupted = false;
        while (true) {
            try { queue.put(e); break; } catch (InterruptedException ex) { interrupted = true; }
        }
        if (interrupted) Thread.currentThread().interrupt();
    }

    private void drain() {
        try {
            while (true) {
                LogEvent e = queue.take();
                if (e == STOP) return;
                target.append(e);
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        }
    }

    public void start() { if (!target.isStarted()) target.start(); started = true; worker.start(); }

    /** Flush: everything already queued is written (up to maxFlushMillis), then the target is stopped. */
    public void stop() {
        if (!started) return;
        started = false;
        putWaiting(STOP);
        try { worker.join(maxFlushMillis); } catch (InterruptedException ex) { Thread.currentThread().interrupt(); }
        if (!worker.isAlive()) {
            for (LogEvent e; (e = queue.poll()) != null; ) if (e != STOP) target.append(e);   // a late put after STOP
        }
        target.stop();
    }

    public String name() { return name; }
    public boolean isStarted() { return started; }
    int queued() { return queue.size(); }
}

final class Logger implements Log {
    private final String name;
    final Logger parent;
    private final LogManager manager;
    private volatile Level level;                            // null: inherit from the parent
    private volatile boolean additive = true;
    private final List<Appender> appenders = new CopyOnWriteArrayList<>();   // read on every call, changed rarely

    Logger(String name, Logger parent, LogManager manager) { this.name = name; this.parent = parent; this.manager = manager; }

    public String name() { return name; }
    Level level() { return level; }
    void setLevel(Level l) {
        if (l == null && parent == null) throw new IllegalArgumentException("the root logger must have a level");
        level = l;
    }
    boolean additive() { return additive; }
    void setAdditive(boolean a) { additive = a; }
    void addAppender(Appender a) { appenders.add(a); }
    List<Appender> appenders() { return List.copyOf(appenders); }

    /** The nearest level up the tree. The root always has one. */
    Level effectiveLevel() {
        for (Logger l = this; l != null; l = l.parent) {
            Level v = l.level;
            if (v != null) return v;
        }
        throw new IllegalStateException("root has no level");
    }

    public boolean isEnabled(Level l) { return l != Level.OFF && l.atLeast(effectiveLevel()); }

    public void log(Level l, String format, Object... args) {
        if (!isEnabled(l)) return;                           // the cheap check first: nothing formatted yet
        MessageFormatter.Formatted m = MessageFormatter.format(format, args);
        callAppenders(new LogEvent(manager.now(), l, name, Thread.currentThread().getName(), m.text(), MDC.copy(), m.error()));
    }

    public void log(Level l, Supplier<String> message) {
        if (!isEnabled(l)) return;                           // the supplier never runs for a disabled level
        callAppenders(new LogEvent(manager.now(), l, name, Thread.currentThread().getName(), message.get(), MDC.copy(), null));
    }

    /** Chain up the tree: my appenders, then my parent's, ... until a logger with additivity off. */
    void callAppenders(LogEvent e) {
        for (Logger l = this; l != null; l = l.parent) {
            for (Appender a : l.appenders) a.append(e);
            if (!l.additive) break;
        }
    }
}

/** The registry of loggers by name: one Logger object per name, parents created on the way. */
final class LogManager {
    private static final LogManager DEFAULT = new LogManager(System::currentTimeMillis);
    private final ConcurrentHashMap<String, Logger> loggers = new ConcurrentHashMap<>();
    private final Logger root;
    private final LongSupplier clock;

    LogManager(LongSupplier clock) {
        this.clock = clock;
        this.root = new Logger("ROOT", null, this);
        root.setLevel(Level.INFO);
        loggers.put("ROOT", root);
    }

    static LogManager getDefault() { return DEFAULT; }     // convenience singleton; tests make their own

    long now() { return clock.getAsLong(); }
    Logger root() { return root; }

    Logger getLogger(String name) {
        if (name == null || name.isEmpty() || name.equals("ROOT")) return root;
        Logger found = loggers.get(name);
        if (found != null) return found;
        int dot = name.lastIndexOf('.');
        Logger parent = dot < 0 ? root : getLogger(name.substring(0, dot));   // made first, outside computeIfAbsent
        return loggers.computeIfAbsent(name, n -> new Logger(n, parent, this));
    }

    Logger getLogger(Class<?> type) { return getLogger(type.getName()); }

    /** The runtime admin call: "set com.shop.orders to DEBUG" (null clears it back to inherited). */
    void setLevel(String name, Level level) { getLogger(name).setLevel(level); }

    /** Stop every appender once (async ones flush first). Call it from a shutdown hook. */
    void shutdown() {
        java.util.Set<Appender> seen = Collections.newSetFromMap(new java.util.IdentityHashMap<>());
        for (Logger l : loggers.values()) for (Appender a : l.appenders()) if (seen.add(a)) a.stop();
    }
}

/** Builder for a configuration; build() checks it, applyTo() installs it. */
final class LogConfig {
    private record Attach(String logger, Appender appender) {}
    private final Map<String, Level> levels;
    private final Map<String, Boolean> additivity;
    private final List<Attach> attachments;

    private LogConfig(Builder b) { levels = Map.copyOf(b.levels); additivity = Map.copyOf(b.additivity); attachments = List.copyOf(b.attachments); }

    static Builder builder() { return new Builder(); }

    void applyTo(LogManager m) {
        levels.forEach(m::setLevel);
        additivity.forEach((n, a) -> m.getLogger(n).setAdditive(a));
        for (Attach a : attachments) {
            if (!a.appender().isStarted()) a.appender().start();
            m.getLogger(a.logger()).addAppender(a.appender());
        }
    }

    static final class Builder {
        private final Map<String, Level> levels = new HashMap<>();
        private final Map<String, Boolean> additivity = new HashMap<>();
        private final List<Attach> attachments = new ArrayList<>();

        Builder level(String logger, Level level) { levels.put(logger, level); return this; }
        Builder additive(String logger, boolean on) { additivity.put(logger, on); return this; }
        Builder appender(String logger, Appender a) { attachments.add(new Attach(logger, a)); return this; }
        LogConfig build() {
            if (!levels.containsKey("ROOT")) levels.put("ROOT", Level.INFO);
            return new LogConfig(this);
        }
    }
}

public class LoggingFramework {
    static final AtomicLong FAKE_TIME = new AtomicLong(1_700_000_000_000L);
    static LogManager testManager() { return new LogManager(FAKE_TIME::get); }
    static final String PATTERN = "%d %level [%thread] %logger %X{requestId} - %msg%ex";

    /* ---------- 1. the tree: effective level, additivity, two layouts, filters ---------- */
    static void hierarchy() {
        LogManager m = testManager();
        Logger orders = m.getLogger("com.shop.orders"), shop = m.getLogger("com.shop"), root = m.root();
        assert orders.parent == shop && shop.parent == m.getLogger("com") && m.getLogger("com").parent == root;
        assert m.getLogger("com.shop.orders") == orders;                         // one object per name
        assert orders.effectiveLevel() == Level.INFO;                            // nothing set: the root's INFO
        m.setLevel("com.shop", Level.DEBUG);
        assert orders.effectiveLevel() == Level.DEBUG && orders.level() == null; // inherited, not copied
        m.setLevel("com.shop.orders", Level.WARN);
        assert orders.effectiveLevel() == Level.WARN && shop.effectiveLevel() == Level.DEBUG;
        m.setLevel("com.shop.orders", null);
        assert orders.effectiveLevel() == Level.DEBUG;                           // cleared: inherits again
        try { m.setLevel("ROOT", null); assert false; } catch (IllegalArgumentException expected) { }

        ListAppender console = new ListAppender("console", new PatternLayout("%level %logger - %msg"));
        ListAppender json = new ListAppender("json", new JsonLayout());
        ListAppender audit = new ListAppender("audit", new PatternLayout("AUDIT %msg"));
        ListAppender errors = new ListAppender("errors", new PatternLayout("%level %msg"));
        errors.addFilter(new ThresholdFilter(Level.WARN));
        console.addFilter(e -> !e.message().contains("password"));               // any lambda can be a filter
        LogConfig.builder()
                .level("ROOT", Level.INFO).level("com.shop", Level.DEBUG)
                .appender("ROOT", console).appender("ROOT", errors).appender("com.shop", json)
                .appender("com.shop.audit", audit).additive("com.shop.audit", false)
                .build().applyTo(m);

        orders.info("order {} paid, {} items", 42, 3);
        orders.debug("cart {}", "c-7");
        m.getLogger("com.shop.audit").info("refund {} approved", 42);
        m.getLogger("org.db").debug("pool size {}", 10);                         // root is INFO: dropped at once
        m.getLogger("org.db").warn("slow query {} ms", 900);
        orders.info("user typed password hunter2");

        assert console.lines.equals(List.of(
                "INFO  com.shop.orders - order 42 paid, 3 items\n",
                "DEBUG com.shop.orders - cart c-7\n",
                "WARN  org.db - slow query 900 ms\n")) : console.lines;           // the password line was filtered out
        assert json.lines.size() == 3 && json.lines.get(0).contains("\"msg\":\"order 42 paid, 3 items\"") : json.lines;
        assert json.lines.get(2).contains("password");                           // a filter is per appender
        assert audit.lines.equals(List.of("AUDIT refund 42 approved\n"));         // additivity off: only audit
        assert errors.lines.equals(List.of("WARN  slow query 900 ms\n"));
        System.out.println("tree: com.shop.orders inherits INFO -> DEBUG -> own WARN -> DEBUG again; additivity off keeps audit "
                + "lines out of console and JSON; threshold and lambda filters per appender: OK");
        System.out.println("  console: " + console.lines.get(0).strip() + "\n  json:    " + json.lines.get(0).strip());
    }

    /* ---------- 2. parameterised messages: the level check comes before any formatting ---------- */
    static void lazyMessages() {
        LogManager m = testManager();
        ListAppender out = new ListAppender("out", new PatternLayout("%msg%ex"));
        LogConfig.builder().appender("ROOT", out).build().applyTo(m);
        Logger log = m.getLogger("app");
        AtomicInteger toStringCalls = new AtomicInteger(), supplierCalls = new AtomicInteger();
        Object expensive = new Object() { public String toString() { toStringCalls.incrementAndGet(); return "big"; } };
        log.debug("state {}", expensive);                                       // DEBUG is off
        log.debug(() -> { supplierCalls.incrementAndGet(); return "built " + expensive; });
        assert toStringCalls.get() == 0 && supplierCalls.get() == 0 && out.lines.isEmpty();
        log.info("state {}", expensive);
        assert toStringCalls.get() == 1 && out.lines.equals(List.of("state big\n"));
        IllegalStateException boom = new IllegalStateException("boom");
        log.error("payment {} failed", 7, boom);                                 // last Throwable with no {} left: the error
        assert out.lines.get(1).equals("payment 7 failed java.lang.IllegalStateException: boom\n") : out.lines;
        log.info("braces {} {} stay", 1);
        assert out.lines.get(2).equals("braces 1 {} stay\n");
        log.info("order {}", new Object() { public String toString() { throw new IllegalStateException("bad"); } });
        assert out.lines.get(3).equals("order [FAILED toString()]\n") : out.lines;       // logging never throws into the app
        NopLog.INSTANCE.error("nothing {}", expensive);                         // the null object: no output, no toString
        assert toStringCalls.get() == 1 && !NopLog.INSTANCE.isEnabled(Level.ERROR);
        System.out.println("lazy: disabled debug never calls toString or the supplier; Throwable as last argument; NopLog: OK");
    }

    /* ---------- 3. MDC: per thread, lost across pools unless wrapped ---------- */
    static void mdc() throws Exception {
        LogManager m = testManager();
        ListAppender out = new ListAppender("out", new PatternLayout("%X{requestId} %msg"));
        LogConfig.builder().appender("ROOT", out).build().applyTo(m);
        Logger log = m.getLogger("web");
        try (AutoCloseable c = MDC.putCloseable("requestId", "r-1")) { log.info("start"); }
        log.info("after");                                                       // removed by the try block
        assert out.lines.equals(List.of("r-1 start\n", "- after\n")) : out.lines;

        ExecutorService pool = Executors.newSingleThreadExecutor();
        MDC.put("requestId", "r-2");
        pool.submit(() -> log.info("plain task")).get();                         // the pool thread has no r-2
        pool.submit(MDC.wrap(() -> log.info("wrapped task"))).get();             // captured on submit
        pool.submit(() -> MDC.put("requestId", "r-leak")).get();                 // a task that forgets to clean up
        pool.submit(() -> log.info("next task")).get();                          // ...and the next task inherits it
        MDC.clear();
        pool.shutdown();
        assert out.lines.subList(2, 5).equals(List.of("- plain task\n", "r-2 wrapped task\n", "r-leak next task\n")) : out.lines;
        System.out.println("mdc: try-with-resources removes the key; a pool task sees nothing, a wrapped task sees r-2, "
                + "and a forgotten put leaks into the next task: OK");
    }

    /* ---------- 4. rotation by size ---------- */
    static void rotation() throws IOException {
        Path dir = Files.createTempDirectory("logs");
        Path file = dir.resolve("app.log");
        LogManager m = testManager();
        RollingFileAppender roll = new RollingFileAppender("roll", new PatternLayout("%msg"), file, 200, 3);
        LogConfig.builder().appender("ROOT", roll).build().applyTo(m);
        Logger log = m.getLogger("app");
        for (int i = 0; i < 40; i++) log.info("line {} {}", String.format("%03d", i), "x".repeat(20));
        roll.stop();
        Path b1 = RollingFileAppender.backup(file, 1), b2 = RollingFileAppender.backup(file, 2), b3 = RollingFileAppender.backup(file, 3);
        assert Files.exists(file) && Files.exists(b1) && Files.exists(b2) && !Files.exists(b3);
        List<String> kept = new ArrayList<>();
        for (Path p : List.of(b2, b1, file)) {
            assert Files.size(p) <= 200 : p + " " + Files.size(p);
            kept.addAll(Files.readAllLines(p));
        }
        for (int i = 0; i < kept.size(); i++) {                                  // the newest lines, in order, none split
            assert kept.get(i).equals("line " + String.format("%03d", 40 - kept.size() + i) + " " + "x".repeat(20)) : kept;
        }
        assert kept.get(kept.size() - 1).startsWith("line 039");
        System.out.println("rotation: 40 lines of 30 bytes, 200-byte files, keep 3: " + roll.rollovers + " rollovers, newest "
                + kept.size() + " lines kept whole and in order: OK");
        for (Path p : List.of(file, b1, b2)) Files.deleteIfExists(p);
        Files.deleteIfExists(dir);
    }

    /* ---------- 5. threads: whole lines, nothing lost, exact drops ---------- */
    static final Pattern LINE = Pattern.compile("INFO  \\[(t\\d)] load - seq=(\\d+) (p{60})");

    static void checkLines(List<String> lines, int threads, int each) {
        assert lines.size() == threads * each : "expected " + threads * each + " lines, got " + lines.size();
        Map<String, Integer> next = new HashMap<>();
        for (String line : lines) {
            Matcher mt = LINE.matcher(line);
            assert mt.matches() : "broken line: " + line;                        // no interleaving, no partial line
            int seq = Integer.parseInt(mt.group(2)), want = next.getOrDefault(mt.group(1), 0);
            assert seq == want : mt.group(1) + " expected seq " + want + " got " + seq;   // per-thread order kept
            next.put(mt.group(1), seq + 1);
        }
        assert next.size() == threads && next.values().stream().allMatch(v -> v == each);
    }

    static void hammer(Logger log, int threads, int each) throws Exception {
        CyclicBarrier go = new CyclicBarrier(threads);
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < threads; t++) {
            Thread th = new Thread(() -> {
                try { go.await(); } catch (Exception e) { throw new RuntimeException(e); }
                for (int i = 0; i < each; i++) log.info("seq={} {}", i, "p".repeat(60));
            }, "t" + t);
            ts.add(th);
            th.start();
        }
        for (Thread th : ts) th.join();
    }

    /** Without a lock, two writes per line interleave. A barrier forces the bad timing every run. */
    static void brokenLinesWithoutLock() throws Exception {
        StringBuffer file = new StringBuffer();
        CyclicBarrier between = new CyclicBarrier(2);
        Runnable writer = () -> {
            file.append("[" + Thread.currentThread().getName() + "] order paid");   // write 1: the start of the line
            try { between.await(); } catch (Exception e) { throw new RuntimeException(e); }
            file.append(" ok\n");                                                    // write 2: the end of the line
        };
        Thread a = new Thread(writer, "A"), b = new Thread(writer, "B");
        a.start(); b.start(); a.join(); b.join();
        String[] lines = file.toString().split("\n");
        assert !lines[0].matches("\\[[AB]] order paid ok") : file;              // both starts came before either end
    }

    static void threads() throws Exception {
        brokenLinesWithoutLock();
        Path dir = Files.createTempDirectory("logs");
        Path file = dir.resolve("app.log");

        LogManager m = testManager();
        FileAppender fa = new FileAppender("file", new PatternLayout("%level [%thread] %logger - %msg"), file);
        LogConfig.builder().appender("ROOT", fa).build().applyTo(m);
        hammer(m.getLogger("load"), 8, 2000);
        fa.stop();
        checkLines(Files.readAllLines(file), 8, 2000);
        Files.delete(file);
        System.out.println("threads, sync file: two writes per line without a lock break lines (forced with a barrier); "
                + "8 threads x 2000 lines through one FileAppender: 16000 whole lines, per-thread order kept: OK");

        LogManager m2 = testManager();
        ListAppender sink = new ListAppender("sink", new PatternLayout("%level [%thread] %logger - %msg"));
        AsyncAppender async = new AsyncAppender("async", sink, 64, AsyncAppender.WhenFull.BLOCK, 10_000);
        LogConfig.builder().appender("ROOT", async).build().applyTo(m2);
        hammer(m2.getLogger("load"), 8, 2000);
        async.stop();                                                            // flush on shutdown
        List<String> lines = new ArrayList<>();
        for (String s : sink.lines) lines.add(s.stripTrailing());
        checkLines(lines, 8, 2000);
        assert async.dropped.get() == 0;
        System.out.println("threads, async BLOCK: 8 threads x 2000 through a 64-slot queue; callers waited " + async.waits.get()
                + " times (varies by run); after stop(): 16000 lines, 0 dropped, none broken: OK");
        Files.delete(dir);
    }

    /** An appender that holds the worker on its first event, so the queue fills on purpose. */
    static final class GateAppender extends AbstractAppender {
        final CountDownLatch entered = new CountDownLatch(1), open = new CountDownLatch(1);
        final List<LogEvent> got = Collections.synchronizedList(new ArrayList<>());
        GateAppender() { super("gate", e -> e.message()); }
        protected void write(String line) {
            entered.countDown();
            try { open.await(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            got.add(null);
        }
    }

    static void dropPolicies() throws Exception {
        /* DROP_NEWEST: worker stuck on event 1, queue of 16, then 4 threads x 100 events */
        LogManager m = testManager();
        GateAppender gate = new GateAppender();
        AsyncAppender async = new AsyncAppender("async", gate, 16, AsyncAppender.WhenFull.DROP_NEWEST, 5_000);
        LogConfig.builder().appender("ROOT", async).build().applyTo(m);
        Logger log = m.getLogger("load");
        log.info("first");
        assert gate.entered.await(5, TimeUnit.SECONDS);                          // the worker holds event 1
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < 4; t++) {
            Thread th = new Thread(() -> { for (int i = 0; i < 100; i++) log.info("e{}", i); });
            ts.add(th);
            th.start();
        }
        for (Thread th : ts) th.join();
        assert async.queued() == 16 && async.dropped.get() == 400 - 16 : async.dropped.get();   // exact, every run
        gate.open.countDown();
        async.stop();
        assert gate.got.size() == 1 + 16 && async.waits.get() == 0;
        System.out.println("drop newest: worker stuck, 16-slot queue, 4 threads x 100 events: 16 queued, exactly 384 dropped, "
                + "no caller ever waited; 17 written after stop(): OK");

        /* DROP_LOW_LEVELS: INFO dropped once fewer than 16/5 = 3 slots are free; WARN and ERROR wait */
        LogManager m2 = testManager();
        GateAppender gate2 = new GateAppender();
        AsyncAppender async2 = new AsyncAppender("async2", gate2, 16, AsyncAppender.WhenFull.DROP_LOW_LEVELS, 5_000);
        LogConfig.builder().appender("ROOT", async2).build().applyTo(m2);
        Logger log2 = m2.getLogger("load");
        log2.info("first");
        assert gate2.entered.await(5, TimeUnit.SECONDS);
        for (int i = 0; i < 200; i++) log2.info("i{}", i);                     // one producer: the room check is exact
        assert async2.queued() == 14 && async2.dropped.get() == 200 - 14 : async2.queued() + " " + async2.dropped.get();
        log2.warn("w1");
        log2.warn("w2");
        assert async2.queued() == 16;                                            // WARN used the last free slots
        Thread errorThread = new Thread(() -> log2.error("disk almost full"));
        errorThread.start();
        long until = System.currentTimeMillis() + 5_000;
        while (errorThread.getState() != Thread.State.WAITING && System.currentTimeMillis() < until) Thread.sleep(1);
        assert errorThread.getState() == Thread.State.WAITING;                   // the ERROR waits; it is not dropped
        gate2.open.countDown();
        errorThread.join();
        async2.stop();
        assert gate2.got.size() == 1 + 14 + 2 + 1 && async2.dropped.get() == 186 && async2.waits.get() == 1;
        System.out.println("drop low levels: 200 INFO from one thread with the worker stuck: 14 queued, exactly 186 dropped; 2 WARN queued; "
                + "an ERROR on a full queue waited, then was written: OK");
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        hierarchy();
        lazyMessages();
        mdc();
        rotation();
        threads();
        dropPolicies();
        System.out.println("LoggingFramework: OK");
    }
}
