import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.BitSet;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.OptionalLong;
import java.util.PriorityQueue;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicIntegerArray;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.LockSupport;
import java.util.concurrent.locks.ReentrantLock;

/* Page 31 · Design a task scheduler: an in-process scheduler LIBRARY, like a small ScheduledThreadPoolExecutor
   with retries, cancellation, pausing, cron and a job store.
   - Scheduler        what callers see: schedule(name, task, trigger, retry, priority) -> JobHandle; cancel,
                      pause, resume, status.
   - Task             the work, as a command object: void run() throws Exception.
   - Trigger          strategy for "when next": OneShot, FixedRate (catch up or skip missed runs), FixedDelay,
                      Cron (5 fields, in a time zone). next(planned, start, end) is asked after every run.
   - RetryPolicy      strategy for "when to try again": ExponentialBackoff (optional full jitter), or none.
   - Job              one scheduled thing: id, status, planned time, next start time, failures, version.
   - JobStatus        the lifecycle and its transition table: illegal events are refused (exception).
   - TaskScheduler    a PriorityQueue of entries ordered by (runAt, priority, seq) under ONE lock; a
                      dispatcher thread that sleeps on a Condition until the head is due (awaitNanos), woken
                      early when an earlier job arrives; a fixed pool of worker threads that run the tasks (the
                      dispatcher never runs a task itself). runDue() runs due jobs on the caller's thread,
                      for deterministic tests with a FakeClock.
   - JobListener      observer of job events (started, succeeded, retry, dead, cancelled ...).
   - JobStore         where job records go after every change; recover() rebuilds a scheduler from it.
   - Clock            injected time: SystemClock (monotonic, epoch-based) or FakeClock.
   Run: javac -d out TaskScheduler.java && java -ea -cp out TaskScheduler */

/* ============================== time ============================== */
interface Clock { long millis(); }

final class SystemClock implements Clock {
    private final long epochAtStart = System.currentTimeMillis(), nanoAtStart = System.nanoTime();
    public long millis() { return epochAtStart + (System.nanoTime() - nanoAtStart) / 1_000_000; }   // never goes back
}

final class FakeClock implements Clock {
    private final AtomicLong now;
    FakeClock(long start) { now = new AtomicLong(start); }
    public long millis() { return now.get(); }
    void advance(long ms) { now.addAndGet(ms); }
    void setAtLeast(long t) { now.accumulateAndGet(t, Math::max); }
}

/* ============================== the work: a command ============================== */
@FunctionalInterface
interface Task { void run() throws Exception; }

/* ============================== when: the trigger strategy ============================== */
sealed interface Trigger permits OneShot, FixedRate, FixedDelay, Cron {
    long first(long now);
    /** The next planned time after a run planned for `planned` that started at `start` and ended at `end`. */
    OptionalLong next(long planned, long start, long end);
}

record OneShot(long delayMs) implements Trigger {
    public long first(long now) { return now + delayMs; }
    public OptionalLong next(long planned, long start, long end) { return OptionalLong.empty(); }
}

/** Starts on a fixed grid: planned + period. A run that overruns either catches up (the missed runs start at
    once, one after another, as ScheduledThreadPoolExecutor does) or skips to the next grid point. */
record FixedRate(long initialDelayMs, long periodMs, boolean skipMissed) implements Trigger {
    public long first(long now) { return now + initialDelayMs; }
    public OptionalLong next(long planned, long start, long end) {
        long n = planned + periodMs;
        if (skipMissed && n < end) n = planned + (end - planned + periodMs - 1) / periodMs * periodMs;
        return OptionalLong.of(n);
    }
}

/** Waits a fixed delay after each run ENDS, so a slow run pushes every later run back. */
record FixedDelay(long initialDelayMs, long delayMs) implements Trigger {
    public long first(long now) { return now + initialDelayMs; }
    public OptionalLong next(long planned, long start, long end) { return OptionalLong.of(end + delayMs); }
}

/** minute hour day-of-month month day-of-week, with *, numbers, a-b, lists and /step, in one time zone.
    A local time that does not exist (the spring-forward gap) runs at the same time shifted by the gap;
    a local time that happens twice (fall back) runs once, at the first. A run that overruns a slot skips it. */
final class Cron implements Trigger {
    final String expr;
    final ZoneId zone;
    private final BitSet minutes, hours, days, months, weekdays;
    private final boolean anyDay, anyWeekday;

    Cron(String expr, ZoneId zone) {
        String[] f = expr.trim().split("\\s+");
        if (f.length != 5) throw new IllegalArgumentException("cron needs 5 fields: minute hour day month weekday");
        this.expr = expr;
        this.zone = zone;
        minutes = field(f[0], 0, 59); hours = field(f[1], 0, 23); days = field(f[2], 1, 31);
        months = field(f[3], 1, 12); weekdays = field(f[4], 0, 6);
        anyDay = f[2].equals("*"); anyWeekday = f[4].equals("*");
    }

    private static BitSet field(String s, int lo, int hi) {
        BitSet b = new BitSet();
        for (String part : s.split(",")) {
            String[] p = part.split("/");
            int step = p.length > 1 ? Integer.parseInt(p[1]) : 1, a, z;
            if (p[0].equals("*")) { a = lo; z = hi; }
            else if (p[0].contains("-")) { String[] r = p[0].split("-"); a = Integer.parseInt(r[0]); z = Integer.parseInt(r[1]); }
            else { a = Integer.parseInt(p[0]); z = p.length > 1 ? hi : a; }
            if (a < lo || z > hi || a > z || step < 1) throw new IllegalArgumentException("bad cron field: " + s);
            for (int v = a; v <= z; v += step) b.set(v);
        }
        return b;
    }

    private boolean dayMatches(LocalDate d) {
        boolean dom = days.get(d.getDayOfMonth()), dow = weekdays.get(d.getDayOfWeek().getValue() % 7);   // Sunday = 0
        if (anyDay && anyWeekday) return true;
        if (anyDay) return dow;
        if (anyWeekday) return dom;
        return dom || dow;                                     // classic cron: either field may match
    }

    /** The first matching minute strictly after t. */
    long after(long t) {
        LocalDate d = Instant.ofEpochMilli(t).atZone(zone).toLocalDate();
        for (int i = 0; i < 366 * 8; i++, d = d.plusDays(1)) {
            if (!months.get(d.getMonthValue()) || !dayMatches(d)) continue;
            for (int h = hours.nextSetBit(0); h >= 0; h = hours.nextSetBit(h + 1))
                for (int m = minutes.nextSetBit(0); m >= 0; m = minutes.nextSetBit(m + 1)) {
                    long at = ZonedDateTime.of(d, LocalTime.of(h, m), zone).toInstant().toEpochMilli();
                    if (at > t) return at;
                }
        }
        throw new IllegalArgumentException("cron never fires: " + expr);
    }

    public long first(long now) { return after(now); }
    public OptionalLong next(long planned, long start, long end) { return OptionalLong.of(after(Math.max(planned, end))); }
    @Override public String toString() { return "Cron[" + expr + " " + zone + "]"; }
}

/* ============================== retries: another strategy ============================== */
interface RetryPolicy {
    /** How long to wait after the `failures`-th failed attempt, or empty to give up. */
    OptionalLong delayAfter(int failures, Random random);
    RetryPolicy NONE = (failures, random) -> OptionalLong.empty();
}

/** maxAttempts counts every try, the first included. Ceiling = min(cap, base * 2^(failures-1)); with full
    jitter the wait is uniform in [0, ceiling], so jobs that failed together do not retry together. */
record ExponentialBackoff(long baseMs, long capMs, int maxAttempts, boolean jitter) implements RetryPolicy {
    public OptionalLong delayAfter(int failures, Random random) {
        if (failures >= maxAttempts) return OptionalLong.empty();
        int shift = failures - 1;
        long ceiling = shift >= 62 || baseMs > (capMs >> shift) ? capMs : baseMs << shift;
        return OptionalLong.of(jitter ? random.nextLong(ceiling + 1) : ceiling);
    }
}

/* ============================== the job and its lifecycle ============================== */
enum JobEventType { START, SUCCEED_AGAIN, SUCCEED_LAST, FAIL_RETRY, FAIL_GIVE_UP, CANCEL, PAUSE, RESUME }

enum JobStatus {
    SCHEDULED, RUNNING, RETRY_WAIT, PAUSED, SUCCEEDED, DEAD, CANCELLED;

    private static final Map<JobStatus, Map<JobEventType, JobStatus>> T = new EnumMap<>(JobStatus.class);
    private static void allow(JobStatus from, JobEventType e, JobStatus to) {
        T.computeIfAbsent(from, x -> new EnumMap<>(JobEventType.class)).put(e, to);
    }
    static {
        allow(SCHEDULED, JobEventType.START, RUNNING);
        allow(RETRY_WAIT, JobEventType.START, RUNNING);
        allow(RUNNING, JobEventType.SUCCEED_AGAIN, SCHEDULED);       // recurring: the next run is planned
        allow(RUNNING, JobEventType.SUCCEED_LAST, SUCCEEDED);
        allow(RUNNING, JobEventType.FAIL_RETRY, RETRY_WAIT);
        allow(RUNNING, JobEventType.FAIL_GIVE_UP, DEAD);
        for (JobStatus s : new JobStatus[] { SCHEDULED, RETRY_WAIT, PAUSED, RUNNING }) allow(s, JobEventType.CANCEL, CANCELLED);
        allow(SCHEDULED, JobEventType.PAUSE, PAUSED);
        allow(RETRY_WAIT, JobEventType.PAUSE, PAUSED);
        allow(PAUSED, JobEventType.RESUME, SCHEDULED);
    }
    boolean allows(JobEventType e) { return T.getOrDefault(this, Map.of()).containsKey(e); }
    JobStatus on(JobEventType e) {
        JobStatus to = T.getOrDefault(this, Map.of()).get(e);
        if (to == null) throw new IllegalStateException("no " + e + " from " + this);
        return to;
    }
    boolean active() { return this == SCHEDULED || this == RUNNING || this == RETRY_WAIT; }
}

final class Job {
    final long id;
    final String name;
    final Task task;
    final Trigger trigger;
    final RetryPolicy retry;
    final int priority;
    JobStatus status = JobStatus.SCHEDULED;
    long plannedAt;          // the time this occurrence was planned for (fixed rate counts from here)
    long runAt;              // when it may start next: plannedAt, or a retry time
    int failures;            // failed attempts of this occurrence
    int runs;                // finished runs, success or failure
    long version;            // bumped on every enqueue and cancel: older queue entries are stale
    boolean bodyStarted;     // the task's run() has been entered
    Thread runner;           // the worker running it, for cancel with interrupt
    Job(long id, String name, Task task, Trigger trigger, RetryPolicy retry, int priority) {
        this.id = id; this.name = name; this.task = task; this.trigger = trigger; this.retry = retry; this.priority = priority;
    }
}

record JobEvent(long jobId, String name, JobStatus from, JobStatus to, long at, long dueAt, String detail) {}

interface JobListener { void onEvent(JobEvent e); }

record DeadLetter(long jobId, String name, int attempts, String lastError, long at) {}

record JobRecord(long id, String name, Trigger trigger, RetryPolicy retry, int priority,
                 JobStatus status, long plannedAt, long runAt, int failures) {}

interface JobStore {
    void save(JobRecord r);
    Collection<JobRecord> all();
}

final class InMemoryJobStore implements JobStore {
    private final Map<Long, JobRecord> rows = new ConcurrentHashMap<>();
    public void save(JobRecord r) { rows.put(r.id(), r); }
    public Collection<JobRecord> all() { return List.copyOf(rows.values()); }
    InMemoryJobStore copy() { InMemoryJobStore c = new InMemoryJobStore(); c.rows.putAll(rows); return c; }
}

enum CancelResult { BEFORE_START, WHILE_RUNNING, TOO_LATE, NO_SUCH_JOB }

/** What schedule() returns: a small handle, like a ScheduledFuture without get(). */
record JobHandle(long id, long firstRunAt, Scheduler scheduler) {
    CancelResult cancel() { return scheduler.cancel(id, false); }
    JobStatus status() { return scheduler.status(id); }
}

interface Scheduler {
    JobHandle schedule(String name, Task task, Trigger trigger, RetryPolicy retry, int priority);
    default JobHandle schedule(String name, Task task, Trigger trigger) { return schedule(name, task, trigger, RetryPolicy.NONE, 0); }
    CancelResult cancel(long id, boolean interruptIfRunning);
    boolean pause(long id);
    boolean resume(long id);
    JobStatus status(long id);
}

/* ============================== the scheduler ============================== */
public class TaskScheduler implements Scheduler {
    private record Entry(long runAt, int priority, long seq, Job job, long version) implements Comparable<Entry> {
        public int compareTo(Entry o) {
            if (runAt != o.runAt) return Long.compare(runAt, o.runAt);              // earliest first
            if (priority != o.priority) return Integer.compare(o.priority, priority); // then higher priority
            return Long.compare(seq, o.seq);                                         // then first come
        }
    }

    private final Clock clock;
    private final Random random;
    private final JobStore store;
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition changed = lock.newCondition();   // the head of the queue may have changed
    private final Condition quiet = lock.newCondition();     // no job is scheduled, waiting to retry or running
    private final PriorityQueue<Entry> queue = new PriorityQueue<>();
    private final Map<Long, Job> jobs = new HashMap<>();
    private final List<DeadLetter> deadLetters = new ArrayList<>();
    private final List<JobListener> listeners = new CopyOnWriteArrayList<>();
    private long lastId, seq;
    private int active;
    private Thread dispatcher;
    private ExecutorService workers;
    private Semaphore freeWorkers;
    private volatile boolean stopping;

    TaskScheduler(Clock clock, Random random, JobStore store) { this.clock = clock; this.random = random; this.store = store; }
    TaskScheduler(Clock clock) { this(clock, new Random(), new InMemoryJobStore()); }

    void addListener(JobListener l) { listeners.add(l); }

    /* ---------- the public operations, each under the one lock ---------- */
    public JobHandle schedule(String name, Task task, Trigger trigger, RetryPolicy retry, int priority) {
        List<JobEvent> out = new ArrayList<>();
        Job j;
        lock.lock();
        try {
            j = new Job(++lastId, name, task, trigger, retry, priority);
            j.plannedAt = j.runAt = trigger.first(clock.millis());
            jobs.put(j.id, j);
            active++;
            enqueue(j);
            save(j);
            out.add(new JobEvent(j.id, name, null, JobStatus.SCHEDULED, clock.millis(), j.runAt, "scheduled"));
        } finally {
            lock.unlock();
        }
        fire(out);
        return new JobHandle(j.id, j.runAt, this);
    }

    public CancelResult cancel(long id, boolean interruptIfRunning) {
        List<JobEvent> out = new ArrayList<>();
        CancelResult r;
        lock.lock();
        try {
            Job j = jobs.get(id);
            if (j == null) return CancelResult.NO_SUCH_JOB;
            if (!j.status.allows(JobEventType.CANCEL)) return CancelResult.TOO_LATE;
            boolean started = j.status == JobStatus.RUNNING && j.bodyStarted;
            move(j, JobEventType.CANCEL, out, started ? "cancelled while running: this run's result is discarded" : "cancelled before it started");
            j.version++;                                            // its queue entry, if any, is now stale
            if (started && interruptIfRunning && j.runner != null) j.runner.interrupt();
            save(j);
            r = started ? CancelResult.WHILE_RUNNING : CancelResult.BEFORE_START;
        } finally {
            lock.unlock();
        }
        fire(out);
        return r;
    }

    public boolean pause(long id) {
        List<JobEvent> out = new ArrayList<>();
        lock.lock();
        try {
            Job j = jobs.get(id);
            if (j == null || !j.status.allows(JobEventType.PAUSE)) return false;   // e.g. RUNNING: refused
            move(j, JobEventType.PAUSE, out, "paused");
            j.version++;
            save(j);
        } finally {
            lock.unlock();
        }
        fire(out);
        return true;
    }

    public boolean resume(long id) {
        List<JobEvent> out = new ArrayList<>();
        lock.lock();
        try {
            Job j = jobs.get(id);
            if (j == null || !j.status.allows(JobEventType.RESUME)) return false;
            long now = clock.millis();
            if (j.runAt < now) j.plannedAt = j.runAt = now;         // missed while paused: run once, now
            move(j, JobEventType.RESUME, out, "resumed");
            enqueue(j);
            save(j);
        } finally {
            lock.unlock();
        }
        fire(out);
        return true;
    }

    public JobStatus status(long id) {
        lock.lock();
        try { Job j = jobs.get(id); return j == null ? null : j.status; } finally { lock.unlock(); }
    }

    int runs(long id) { lock.lock(); try { return jobs.get(id).runs; } finally { lock.unlock(); } }
    List<DeadLetter> deadLetters() { lock.lock(); try { return List.copyOf(deadLetters); } finally { lock.unlock(); } }

    /* ---------- internals, called with the lock held ---------- */
    private void enqueue(Job j) {
        j.version++;
        Entry e = new Entry(j.runAt, j.priority, seq++, j, j.version);
        Entry head = queue.peek();
        queue.add(e);
        if (head == null || e.compareTo(head) < 0) changed.signal();   // wake the dispatcher: a new earliest job
    }

    private boolean stale(Entry e) { return e.version() != e.job().version; }

    private void move(Job j, JobEventType ev, List<JobEvent> out, String detail) {
        JobStatus from = j.status, to = from.on(ev);                   // throws on an illegal event
        j.status = to;
        if (from.active() && !to.active()) { if (--active == 0) quiet.signalAll(); }
        else if (!from.active() && to.active()) active++;
        out.add(new JobEvent(j.id, j.name, from, to, clock.millis(), j.runAt, detail));
    }

    private void save(Job j) {
        store.save(new JobRecord(j.id, j.name, j.trigger, j.retry, j.priority, j.status, j.plannedAt, j.runAt, j.failures));
    }

    private void fire(List<JobEvent> events) {                          // after the lock is released
        for (JobEvent e : events) for (JobListener l : listeners) l.onEvent(e);
    }

    /** Takes the head if it is due: polls stale entries away, moves the job to RUNNING. Lock held. */
    private Job takeDue(List<JobEvent> out) {
        for (Entry head; (head = queue.peek()) != null; ) {
            if (stale(head)) { queue.poll(); continue; }
            if (head.runAt() > clock.millis()) return null;
            queue.poll();
            move(head.job(), JobEventType.START, out, "started");
            save(head.job());
            return head.job();
        }
        return null;
    }

    /** Runs one job on the calling thread: the worker's job. */
    private void runJob(Job j) {
        long start;
        lock.lock();
        try {
            if (j.status != JobStatus.RUNNING) return;                 // cancelled after it was handed over: never starts
            j.bodyStarted = true;
            j.runner = Thread.currentThread();
            start = clock.millis();
        } finally {
            lock.unlock();
        }
        Throwable error = null;
        try { j.task.run(); } catch (Throwable t) { error = t; }      // a failing task never kills the worker
        finish(j, start, clock.millis(), error);
    }

    private void finish(Job j, long start, long end, Throwable error) {
        List<JobEvent> out = new ArrayList<>();
        lock.lock();
        try {
            Thread.interrupted();                                       // a cancel's interrupt must not leak into the next task
            j.runner = null;
            j.bodyStarted = false;
            if (j.status != JobStatus.RUNNING) {                        // cancelled while running
                out.add(new JobEvent(j.id, j.name, j.status, j.status, end, j.runAt, "run ended after cancel: no next run"));
                return;
            }
            j.runs++;
            if (error == null) {
                j.failures = 0;
                OptionalLong next = j.trigger.next(j.plannedAt, start, end);
                if (next.isPresent()) {
                    j.plannedAt = j.runAt = next.getAsLong();
                    move(j, JobEventType.SUCCEED_AGAIN, out, "succeeded; next run planned");
                    enqueue(j);
                } else {
                    move(j, JobEventType.SUCCEED_LAST, out, "succeeded");
                }
            } else {
                j.failures++;
                OptionalLong wait = j.retry.delayAfter(j.failures, random);
                if (wait.isPresent()) {
                    j.runAt = end + wait.getAsLong();
                    move(j, JobEventType.FAIL_RETRY, out, "failed (" + error.getMessage() + "); retry in " + wait.getAsLong() + " ms");
                    enqueue(j);
                } else {
                    move(j, JobEventType.FAIL_GIVE_UP, out, "failed " + j.failures + " times: dead letter");
                    deadLetters.add(new DeadLetter(j.id, j.name, j.failures, String.valueOf(error.getMessage()), end));
                }
            }
            save(j);
        } finally {
            lock.unlock();
            fire(out);
        }
    }

    /* ---------- mode 1: deterministic, on the caller's thread (tests, the demo, the page's widgets) ---------- */
    /** Runs every job that is due now, one after another, and returns how many ran. */
    int runDue() {
        int n = 0;
        while (true) {
            List<JobEvent> out = new ArrayList<>();
            Job j;
            lock.lock();
            try { j = takeDue(out); } finally { lock.unlock(); }
            fire(out);
            if (j == null) return n;
            runJob(j);
            n++;
        }
    }

    OptionalLong nextRunAt() {
        lock.lock();
        try {
            for (Entry e; (e = queue.peek()) != null; ) { if (stale(e)) queue.poll(); else return OptionalLong.of(e.runAt()); }
            return OptionalLong.empty();
        } finally {
            lock.unlock();
        }
    }

    /** Drives a FakeClock: jumps to each due time up to `until` and runs what is due. */
    static void runUntil(TaskScheduler s, FakeClock c, long until) {
        for (OptionalLong n; (n = s.nextRunAt()).isPresent() && n.getAsLong() <= until; ) {
            c.setAtLeast(n.getAsLong());
            s.runDue();
        }
        c.setAtLeast(until);
    }

    /* ---------- mode 2: real threads ---------- */
    void start(int workerCount) {
        workers = Executors.newFixedThreadPool(workerCount);
        freeWorkers = new Semaphore(workerCount);
        dispatcher = new Thread(this::dispatchLoop, "dispatcher");
        dispatcher.start();
    }

    private void dispatchLoop() {
        try {
            while (!stopping) {
                freeWorkers.acquire();                                  // hold a free worker before taking a job
                Job j = null;
                List<JobEvent> out = new ArrayList<>();
                lock.lock();
                try {
                    while (j == null && !stopping) {
                        j = takeDue(out);
                        if (j != null) break;
                        OptionalLong next = queue.isEmpty() ? OptionalLong.empty() : OptionalLong.of(queue.peek().runAt());
                        if (next.isEmpty()) changed.await();             // nothing at all: sleep until schedule()
                        else changed.awaitNanos(TimeUnit.MILLISECONDS.toNanos(Math.max(1, next.getAsLong() - clock.millis())));
                    }
                } finally {
                    lock.unlock();
                }
                fire(out);
                if (j == null) { freeWorkers.release(); break; }
                Job run = j;
                workers.execute(() -> { try { runJob(run); } finally { freeWorkers.release(); } });
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    boolean awaitQuiet(long timeoutMs) throws InterruptedException {
        long left = TimeUnit.MILLISECONDS.toNanos(timeoutMs);
        lock.lock();
        try {
            while (active > 0) { if (left <= 0) return false; left = quiet.awaitNanos(left); }
            return true;
        } finally {
            lock.unlock();
        }
    }

    void shutdown() throws InterruptedException {
        stopping = true;
        lock.lock();
        try { changed.signalAll(); } finally { lock.unlock(); }
        dispatcher.interrupt();
        dispatcher.join(2000);
        workers.shutdown();
        workers.awaitTermination(5, TimeUnit.SECONDS);
    }

    /* ---------- restart: rebuild from the store ---------- */
    /** A job that was RUNNING when the process died runs again now: at-least-once. */
    static TaskScheduler recover(Clock clock, JobStore store, Map<String, Task> tasks) {
        TaskScheduler s = new TaskScheduler(clock, new Random(), store);
        s.lock.lock();
        try {
            for (JobRecord r : store.all()) {
                Job j = new Job(r.id(), r.name(), tasks.get(r.name()), r.trigger(), r.retry(), r.priority());
                j.status = r.status(); j.plannedAt = r.plannedAt(); j.runAt = r.runAt(); j.failures = r.failures();
                if (j.status == JobStatus.RUNNING) { j.status = JobStatus.SCHEDULED; j.runAt = clock.millis(); }
                s.jobs.put(j.id, j);
                s.lastId = Math.max(s.lastId, j.id);
                if (j.status.active()) { s.active++; s.enqueue(j); }
                s.save(j);
            }
        } finally {
            s.lock.unlock();
        }
        return s;
    }

    /* ============================== demo and checks ============================== */
    static final long T0 = 1_000_000;   // fake time starts here, in ms

    static List<Long> starts(Trigger trigger, long[] durations) {
        FakeClock c = new FakeClock(T0);
        TaskScheduler s = new TaskScheduler(c);
        List<Long> out = new ArrayList<>();
        AtomicInteger i = new AtomicInteger();
        s.schedule("tick", () -> { out.add(c.millis() - T0); c.advance(durations[Math.min(i.getAndIncrement(), durations.length - 1)]); }, trigger);
        runUntil(s, c, T0 + 6000);
        return out;
    }

    static void oneShotAndPriority() {
        FakeClock c = new FakeClock(T0);
        TaskScheduler s = new TaskScheduler(c);
        List<String> log = new ArrayList<>();
        JobHandle a = s.schedule("report", () -> log.add("report@" + (c.millis() - T0)), new OneShot(1000));
        s.schedule("low", () -> log.add("low@" + (c.millis() - T0)), new OneShot(500), RetryPolicy.NONE, 1);
        s.schedule("high", () -> log.add("high@" + (c.millis() - T0)), new OneShot(500), RetryPolicy.NONE, 9);
        runUntil(s, c, T0 + 999);
        assert log.equals(List.of("high@500", "low@500")) : log;      // same time: higher priority first
        assert a.status() == JobStatus.SCHEDULED;
        runUntil(s, c, T0 + 5000);
        assert log.equals(List.of("high@500", "low@500", "report@1000")) : log;
        assert a.status() == JobStatus.SUCCEEDED && s.runs(a.id()) == 1;
        System.out.println("one-off: due at 1000 ms, ran once at " + log.get(2).split("@")[1] + "; two at 500 ms ran high, then low priority: OK");
    }

    static void rateVersusDelay() {
        long[] d = { 100, 2500, 100 };                                  // the second run overruns 1-second period
        List<Long> rate = starts(new FixedRate(0, 1000, false), d);
        List<Long> skip = starts(new FixedRate(0, 1000, true), d);
        List<Long> delay = starts(new FixedDelay(0, 1000), d);
        assert rate.equals(List.of(0L, 1000L, 3500L, 3600L, 4000L, 5000L, 6000L)) : rate;   // two missed runs, back to back
        assert skip.equals(List.of(0L, 1000L, 4000L, 5000L, 6000L)) : skip;                 // missed runs dropped
        assert delay.equals(List.of(0L, 1100L, 4600L, 5700L)) : delay;                      // every run pushes the next
        System.out.println("fixed rate (catch up) " + rate + ", fixed rate (skip) " + skip + ", fixed delay " + delay + ": OK");
    }

    static void retriesAndDeadLetter() {
        FakeClock c = new FakeClock(T0);
        TaskScheduler s = new TaskScheduler(c, new Random(7), new InMemoryJobStore());
        List<Long> tries = new ArrayList<>();
        JobHandle bad = s.schedule("sync-crm", () -> { tries.add(c.millis() - T0); throw new IllegalStateException("crm down"); },
                new OneShot(0), new ExponentialBackoff(100, 1000, 4, false), 0);
        AtomicInteger calls = new AtomicInteger();
        JobHandle flaky = s.schedule("email", () -> { if (calls.incrementAndGet() < 3) throw new RuntimeException("timeout"); },
                new OneShot(0), new ExponentialBackoff(100, 1000, 5, false), 0);
        List<JobStatus> seen = new ArrayList<>();
        s.addListener(e -> { if (e.jobId() == bad.id()) seen.add(e.to()); });
        runUntil(s, c, T0 + 10_000);
        assert tries.equals(List.of(0L, 100L, 300L, 700L)) : tries;    // waits 100, 200, 400; then gives up
        assert bad.status() == JobStatus.DEAD && flaky.status() == JobStatus.SUCCEEDED && calls.get() == 3;
        assert seen.equals(List.of(JobStatus.RUNNING, JobStatus.RETRY_WAIT, JobStatus.RUNNING, JobStatus.RETRY_WAIT,
                JobStatus.RUNNING, JobStatus.RETRY_WAIT, JobStatus.RUNNING, JobStatus.DEAD)) : seen;
        DeadLetter dl = s.deadLetters().get(0);
        assert dl.name().equals("sync-crm") && dl.attempts() == 4 && dl.lastError().equals("crm down");
        /* jitter: 200 jobs that all fail at once, first retry spread over [0, 1000] instead of all at 1000 */
        Random r = new Random(1);
        ExponentialBackoff plain = new ExponentialBackoff(1000, 30_000, 5, false), full = new ExponentialBackoff(1000, 30_000, 5, true);
        java.util.Set<Long> plainTimes = new java.util.HashSet<>(), jitterTimes = new java.util.HashSet<>();
        for (int i = 0; i < 200; i++) { plainTimes.add(plain.delayAfter(1, r).getAsLong()); jitterTimes.add(full.delayAfter(1, r).getAsLong() / 100); }
        assert plainTimes.size() == 1 && jitterTimes.size() >= 10 : jitterTimes;
        assert new ExponentialBackoff(1000, 30_000, 99, false).delayAfter(40, r).getAsLong() == 30_000;   // capped, no overflow
        System.out.println("retries: attempts at " + tries + " then dead letter " + dl.name() + " after " + dl.attempts()
                + "; flaky job succeeded on try 3; first retry of 200 jobs: 1 instant without jitter, " + jitterTimes.size() + " of 11 tenth-second slots with full jitter: OK");
    }

    static void cancelPauseAndIllegal() {
        FakeClock c = new FakeClock(T0);
        TaskScheduler s = new TaskScheduler(c);
        AtomicInteger ranA = new AtomicInteger(), ranB = new AtomicInteger();
        JobHandle a = s.schedule("a", ranA::incrementAndGet, new OneShot(1000));
        assert a.cancel() == CancelResult.BEFORE_START;
        JobHandle[] b = new JobHandle[1];
        b[0] = s.schedule("b", () -> { ranB.incrementAndGet(); if (ranB.get() == 2) assert b[0].cancel() == CancelResult.WHILE_RUNNING; c.advance(50); },
                new FixedRate(0, 1000, false));
        runUntil(s, c, T0 + 10_000);
        assert ranA.get() == 0 && a.status() == JobStatus.CANCELLED;                // never started
        assert ranB.get() == 2 && b[0].status() == JobStatus.CANCELLED;             // the run finished, no third run
        assert a.cancel() == CancelResult.TOO_LATE;

        AtomicInteger ranP = new AtomicInteger();
        JobHandle p = s.schedule("p", ranP::incrementAndGet, new FixedRate(500, 1000, false));
        assert s.pause(p.id()) && p.status() == JobStatus.PAUSED;
        runUntil(s, c, c.millis() + 5000);
        assert ranP.get() == 0;
        assert !s.pause(p.id()) : "pause of a paused job is refused";
        assert s.resume(p.id()) && !s.resume(p.id());
        runUntil(s, c, c.millis());                                                 // missed while paused: runs once, now
        assert ranP.get() == 1 : ranP;

        /* the transition table refuses illegal events */
        int legal = 0;
        for (JobStatus st : JobStatus.values()) for (JobEventType e : JobEventType.values()) if (st.allows(e)) legal++;
        assert legal == 13 : legal;
        for (JobStatus fin : new JobStatus[] { JobStatus.SUCCEEDED, JobStatus.DEAD, JobStatus.CANCELLED })
            for (JobEventType e : JobEventType.values()) assert !fin.allows(e) : fin + " " + e;
        boolean refused = false;
        try { JobStatus.RUNNING.on(JobEventType.PAUSE); } catch (IllegalStateException ex) { refused = true; }
        assert refused && !JobStatus.SCHEDULED.allows(JobEventType.RESUME);
        System.out.println("cancel before start: never ran; cancel while running: run finished, no next run; pause/resume ran once; 13 legal moves, the other 43 refused: OK");
    }

    static void cron() {
        ZoneId ny = ZoneId.of("America/New_York"), india = ZoneId.of("Asia/Kolkata");
        long fri10 = ZonedDateTime.of(2026, 12, 18, 10, 0, 0, 0, india).toInstant().toEpochMilli();
        Cron weekdays9 = new Cron("0 9 * * 1-5", india);
        ZonedDateTime n1 = Instant.ofEpochMilli(weekdays9.first(fri10)).atZone(india);
        assert n1.getDayOfWeek() == DayOfWeek.MONDAY && n1.getHour() == 9 && n1.getDayOfMonth() == 21 : n1;
        Cron every15 = new Cron("*/15 8-9 * * *", india);
        assert Instant.ofEpochMilli(every15.first(fri10)).atZone(india).toLocalTime().equals(LocalTime.of(8, 0));
        /* DST: 02:30 does not exist in New York on 8 March 2026 */
        Cron at230 = new Cron("30 2 * * *", ny);
        long mar7 = ZonedDateTime.of(2026, 3, 7, 12, 0, 0, 0, ny).toInstant().toEpochMilli();
        long gap = at230.first(mar7), after = at230.next(gap, gap, gap + 1000).getAsLong();
        assert Instant.ofEpochMilli(gap).toString().equals("2026-03-08T07:30:00Z");          // 03:30 EDT
        assert Instant.ofEpochMilli(after).atZone(ny).toLocalTime().equals(LocalTime.of(2, 30));
        /* 01:30 happens twice on 1 November 2026: it runs once */
        Cron at130 = new Cron("30 1 * * *", ny);
        long oct31 = ZonedDateTime.of(2026, 10, 31, 12, 0, 0, 0, ny).toInstant().toEpochMilli();
        long f1 = at130.first(oct31), f2 = at130.next(f1, f1, f1 + 1000).getAsLong();
        assert f2 - f1 == 25 * 3_600_000L : (f2 - f1);                                       // next day: 25 hours later
        /* "every 24 hours" is not "every day at 9": fixed rate drifts by an hour across the change */
        long mar7at9 = ZonedDateTime.of(2026, 3, 7, 9, 0, 0, 0, ny).toInstant().toEpochMilli();
        long plus24 = new FixedRate(0, 86_400_000L, false).next(mar7at9, mar7at9, mar7at9).getAsLong();
        assert Instant.ofEpochMilli(plus24).atZone(ny).getHour() == 10;
        assert Instant.ofEpochMilli(new Cron("0 9 * * *", ny).first(mar7at9)).atZone(ny).getHour() == 9;
        boolean bad = false;
        try { new Cron("61 * * * *", ny); } catch (IllegalArgumentException e) { bad = true; }
        assert bad;
        System.out.println("cron: Fri 10:00 -> Mon 09:00 (weekdays); 02:30 in the spring gap -> 03:30 EDT; 01:30 twice in autumn -> once; 24 h fixed rate lands at 10:00 after the change: OK");
    }

    static void recoverAfterCrash() {
        FakeClock c = new FakeClock(T0);
        InMemoryJobStore disk = new InMemoryJobStore();
        TaskScheduler s = new TaskScheduler(c, new Random(), disk);
        InMemoryJobStore[] atCrash = new InMemoryJobStore[1];
        AtomicInteger billRuns = new AtomicInteger();
        Map<String, Task> tasks = Map.of(
                "bill", () -> { billRuns.incrementAndGet(); if (atCrash[0] == null) atCrash[0] = disk.copy(); },   // the process dies here
                "later", () -> {});
        s.schedule("bill", tasks.get("bill"), new OneShot(100));
        s.schedule("later", tasks.get("later"), new OneShot(5000));
        runUntil(s, c, T0 + 200);
        assert atCrash[0].all().stream().anyMatch(r -> r.name().equals("bill") && r.status() == JobStatus.RUNNING);
        TaskScheduler restarted = recover(c, atCrash[0], tasks);
        runUntil(restarted, c, T0 + 6000);
        assert billRuns.get() == 2 : "a job that was running at the crash runs again: at-least-once";
        assert restarted.status(1) == JobStatus.SUCCEEDED && restarted.status(2) == JobStatus.SUCCEEDED;
        JobHandle more = restarted.schedule("later", tasks.get("later"), new OneShot(0));
        assert more.id() == 3 : "ids continue after a restart";
        System.out.println("restart: the store said bill was RUNNING, so it ran again (2 runs, at-least-once); later still ran once: OK");
    }

    /* ---------- real threads ---------- */
    static void manyThreadsExactlyOnceNeverEarly() throws Exception {
        SystemClock clock = new SystemClock();
        TaskScheduler s = new TaskScheduler(clock);
        int producers = 8, per = 250, n = producers * per;
        AtomicIntegerArray ran = new AtomicIntegerArray(n);
        AtomicInteger early = new AtomicInteger();
        AtomicLong worstLate = new AtomicLong();
        s.addListener(e -> {
            if (e.to() == JobStatus.RUNNING) {
                if (e.at() < e.dueAt()) early.incrementAndGet();
                worstLate.accumulateAndGet(e.at() - e.dueAt(), Math::max);
            }
        });
        s.start(4);
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int p = 0; p < producers; p++) {
            int base = p * per;
            Thread t = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                for (int i = 0; i < per; i++) {
                    int idx = base + i;
                    long delay = ThreadLocalRandom.current().nextLong(150);
                    long notBefore = clock.millis() + delay;
                    s.schedule("t" + idx, () -> { if (clock.millis() < notBefore) early.incrementAndGet(); ran.incrementAndGet(idx); }, new OneShot(delay));
                }
            });
            ts.add(t);
            t.start();
        }
        go.countDown();
        for (Thread t : ts) t.join();
        assert s.awaitQuiet(15_000) : "jobs still pending";
        s.shutdown();
        for (int i = 0; i < n; i++) assert ran.get(i) == 1 : "job " + i + " ran " + ran.get(i) + " times";
        assert early.get() == 0 : early.get() + " jobs started before their due time";
        System.out.println("threads: " + producers + " threads scheduled " + n + " jobs, 4 workers; each ran exactly once, none early (latest start "
                + worstLate.get() + " ms after due, varies): OK");
    }

    static void cancelRace() throws Exception {
        SystemClock clock = new SystemClock();
        TaskScheduler s = new TaskScheduler(clock);
        int n = 2000;
        AtomicIntegerArray ran = new AtomicIntegerArray(n);
        JobHandle[] h = new JobHandle[n];
        for (int i = 0; i < n; i++) { int idx = i; h[i] = s.schedule("c" + i, () -> { ran.incrementAndGet(idx); LockSupport.parkNanos(300_000); }, new OneShot(5 + ThreadLocalRandom.current().nextLong(60))); }
        CancelResult[] result = new CancelResult[n];
        Object resLock = new Object();
        s.start(4);
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < 4; t++) {
            Thread th = new Thread(() -> {
                ThreadLocalRandom r = ThreadLocalRandom.current();
                for (int k = 0; k < 600; k++) {
                    int i = r.nextInt(n);
                    CancelResult cr = h[i].cancel();
                    if (cr != CancelResult.TOO_LATE) synchronized (resLock) { result[i] = cr; }
                    LockSupport.parkNanos(60_000);                     // spread the cancels over the run
                }
            });
            ts.add(th);
            th.start();
        }
        for (Thread th : ts) th.join();
        assert s.awaitQuiet(15_000);
        s.shutdown();
        int before = 0, during = 0, done = 0;
        for (int i = 0; i < n; i++) {
            if (result[i] == CancelResult.BEFORE_START) { before++; assert ran.get(i) == 0 : "cancelled job " + i + " started"; }
            else { assert ran.get(i) == 1 : "job " + i + " ran " + ran.get(i); if (result[i] == CancelResult.WHILE_RUNNING) during++; else done++; }
        }
        assert before > 0;
        System.out.println("threads, cancel race: " + before + " cancelled before start (none ran), " + during + " while running, "
                + done + " ran normally (numbers vary): OK");
    }

    static void slowTaskDoesNotBlockOthers() throws Exception {
        SystemClock clock = new SystemClock();
        TaskScheduler s = new TaskScheduler(clock);
        CountDownLatch fastDone = new CountDownLatch(20);
        boolean[] slowSawAll = new boolean[1];
        s.start(2);
        s.schedule("slow", () -> slowSawAll[0] = fastDone.await(5, TimeUnit.SECONDS), new OneShot(0));
        for (int i = 0; i < 20; i++) s.schedule("fast" + i, fastDone::countDown, new OneShot(20));
        /* wake-early: the dispatcher is asleep until +2 s when a job due at +30 ms arrives */
        long t0 = clock.millis();
        long[] ranAt = new long[1];
        s.schedule("far", () -> {}, new OneShot(2000));
        Thread.sleep(50);
        s.schedule("near", () -> ranAt[0] = clock.millis(), new OneShot(30));
        assert s.awaitQuiet(10_000);
        s.shutdown();
        assert slowSawAll[0] : "the 20 fast jobs ran while the slow one held a worker";
        assert ranAt[0] - t0 < 1500 : "the near job waited for the far one: " + (ranAt[0] - t0);
        System.out.println("threads: a slow job held one of 2 workers while 20 fast jobs ran on the other; a job due in 30 ms woke the dispatcher early: OK");
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        oneShotAndPriority();
        rateVersusDelay();
        retriesAndDeadLetter();
        cancelPauseAndIllegal();
        cron();
        recoverAfterCrash();
        manyThreadsExactlyOnceNeverEarly();
        cancelRace();
        slowTaskDoesNotBlockOthers();
        System.out.println("TaskScheduler: OK");
    }
}
