import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Deque;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.SortedMap;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.ReentrantReadWriteLock;
import java.util.function.Function;
import java.util.zip.CRC32;

/* Page 30 · Design an in-memory key-value store with transactions: a small store LIBRARY for one process.
   - Store                  what callers see: get, set (with an optional time to live), delete, expire,
                            begin() for a transaction, snapshot() for a consistent read-only view.
   - MemoryStore            the implementation. Each key holds a chain of immutable Versions (value,
                            expiry deadline, commit number). A write never changes a Version: it puts a
                            new one in front (copy-on-write per key). Short reads and commits share a
                            ReentrantReadWriteLock; snapshots and transactions register the commit number
                            they read at and then read WITHOUT the lock, because old versions they need are
                            kept until they close.
   - Command                SetCmd and DeleteCmd: one write, as an object. applyTo(map) returns the command
                            that undoes it (used by the undo-log design); transactions buffer them, and the
                            write-ahead log records them.
   - Transaction            a stack of write-sets, one per BEGIN (nested levels). GET looks in the
                            write-sets from the top, then in the store at the transaction's start. COMMIT of
                            an inner level merges into the level below; COMMIT of the outermost level is
                            OPTIMISTIC: the store checks that no key the transaction read has changed since
                            (per-key versions), or throws ConflictException. Store.transact retries.
   - Snapshot               a memento: a commit number plus a time. Reads see exactly the store as it was
                            then, while writers continue. save() turns it into a SavedSnapshot (a backup).
   - ExpiryPolicy           strategy: the deadline a write gets (only explicit TTLs, or a default TTL).
                            Expiry is lazy on read, plus sweep() for the cleaner (page 26 has the details).
   - Clock                  injected time; FakeClock for tests.
   - AppendOnlyLog          where the write-ahead log goes. MemoryDisk is a fake disk that can tear a write
                            in half; ChecksumLog is a decorator that adds a CRC32 to every record and
                            ignores a torn tail when reading. One record per committed transaction.
   - UndoLogDb              the classic single-client answer: writes go straight into a map and each open
                            transaction keeps an undo log of Commands. Same outputs as the real store.
   main runs: CRUD, TTL, a nested BEGIN/ROLLBACK/COMMIT script on both designs, isolation, an optimistic
   conflict that is retried, a snapshot that stays still while writes continue, recovery from a saved
   snapshot plus the log after a crash in the middle of a write, and real-thread tests. */
public class KVStore {

    /* ================= time and expiry ================= */
    interface Clock { long millis(); }

    static final class FakeClock implements Clock {
        private final AtomicLong now = new AtomicLong(1_000);
        public long millis() { return now.get(); }
        void advance(long ms) { now.addAndGet(ms); }
    }

    /** Strategy: the deadline (epoch millis) a SET gets; 0 means it never expires. */
    interface ExpiryPolicy {
        long deadline(SetCmd cmd, long now);

        static ExpiryPolicy explicitOnly() { return (c, now) -> c.ttlMillis() > 0 ? now + c.ttlMillis() : 0; }
        static ExpiryPolicy defaultTtl(long ms) { return (c, now) -> now + (c.ttlMillis() > 0 ? c.ttlMillis() : ms); }
    }

    /* ================= commands ================= */
    /** One write as an object. applyTo changes a plain map and returns the command that undoes it. */
    sealed interface Command permits SetCmd, DeleteCmd {
        String key();
        Command applyTo(Map<String, String> data);
    }

    record SetCmd(String key, String value, long ttlMillis) implements Command {
        SetCmd { Objects.requireNonNull(key); Objects.requireNonNull(value); }
        public Command applyTo(Map<String, String> data) {
            String old = data.put(key, value);
            return old == null ? new DeleteCmd(key) : new SetCmd(key, old, 0);
        }
    }

    record DeleteCmd(String key) implements Command {
        DeleteCmd { Objects.requireNonNull(key); }
        public Command applyTo(Map<String, String> data) {
            String old = data.remove(key);
            return old == null ? new DeleteCmd(key) : new SetCmd(key, old, 0);   // deleting nothing: undo is a no-op
        }
    }

    /* ================= versions ================= */
    /** One version of one key. Never changed: a write puts a NEW version in front. value == null is a deletion. */
    record Version(String value, long expiresAt, long seq, Version older) {
        boolean liveAt(long now) { return value != null && (expiresAt == 0 || now < expiresAt); }
        Version visibleAt(long readSeq) {                       // the newest version committed at or before readSeq
            Version v = this;
            while (v != null && v.seq > readSeq) v = v.older;
            return v;
        }
        int length() { int n = 0; for (Version v = this; v != null; v = v.older) n++; return n; }
    }

    static final class ConflictException extends RuntimeException {
        final String key;
        ConflictException(String key) { super("conflict on key " + key + ": it changed after this transaction read it"); this.key = key; }
    }

    /* ================= the write-ahead log ================= */
    interface AppendOnlyLog {
        void append(String record);
        List<String> readAll();
        void truncate(int records);                                     // keep only the first records
    }

    /** A fake disk: lines of text. crashDuringNextWrite() makes the next append stop halfway, like a power cut. */
    static final class MemoryDisk implements AppendOnlyLog {
        private final StringBuilder bytes = new StringBuilder();
        private boolean tearNext;
        public synchronized void append(String record) {
            String line = record + "\n";
            if (tearNext) {
                tearNext = false;
                bytes.append(line, 0, line.length() / 2);
                throw new IllegalStateException("crash: the process died halfway through a write");
            }
            bytes.append(line);
        }
        public synchronized List<String> readAll() {
            List<String> out = new ArrayList<>();
            int from = 0;
            for (int i = 0; i < bytes.length(); i++) if (bytes.charAt(i) == '\n') { out.add(bytes.substring(from, i)); from = i + 1; }
            if (from < bytes.length()) out.add(bytes.substring(from));   // a torn last line, without its newline
            return out;
        }
        public synchronized void truncate(int records) {
            int end = 0;
            for (int i = 0; i < records; i++) end = bytes.indexOf("\n", end) + 1;
            bytes.setLength(end);
        }
        synchronized void crashDuringNextWrite() { tearNext = true; }
    }

    /** Decorator: a CRC32 in front of every record; reading stops at the first record whose checksum fails. */
    static final class ChecksumLog implements AppendOnlyLog {
        private final AppendOnlyLog inner;
        ChecksumLog(AppendOnlyLog inner) { this.inner = inner; }
        static String crc(String s) {
            CRC32 c = new CRC32();
            c.update(s.getBytes(StandardCharsets.UTF_8));
            return String.format("%08x", c.getValue());
        }
        public void append(String record) { inner.append(crc(record) + " " + record); }
        public List<String> readAll() {
            List<String> out = new ArrayList<>();
            for (String line : inner.readAll()) {
                int sp = line.indexOf(' ');
                if (sp != 8 || !line.substring(0, 8).equals(crc(line.substring(9)))) break;   // torn or corrupt: stop here
                out.add(line.substring(9));
            }
            return out;
        }
        public void truncate(int records) { inner.truncate(records); }
    }

    static final class NoLog implements AppendOnlyLog {                 // null object: a store without a log
        public void append(String record) {}
        public List<String> readAll() { return List.of(); }
        public void truncate(int records) {}
    }

    /** One WAL record per committed transaction: seq, then SET key value deadline / DEL key, tab-separated. */
    static String encode(long seq, List<String[]> ops) {
        StringBuilder sb = new StringBuilder().append(seq);
        for (String[] op : ops) for (String part : op) sb.append('\t').append(escape(part));
        return sb.toString();
    }
    static String escape(String s) { return s.replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n"); }
    static String unescape(String s) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '\\' && i + 1 < s.length()) { char n = s.charAt(++i); sb.append(n == 't' ? '\t' : n == 'n' ? '\n' : n); }
            else sb.append(c);
        }
        return sb.toString();
    }

    /* ================= the store ================= */
    interface Store {
        String get(String key);
        void set(String key, String value);
        void set(String key, String value, long ttlMillis);
        boolean delete(String key);
        boolean expire(String key, long ttlMillis);
        Transaction begin();
        Snapshot snapshot();
    }

    record Saved(String value, long expiresAt) {}
    /** A snapshot written out: what a backup job stores, and what recovery starts from. */
    record SavedSnapshot(long seq, Map<String, Saved> entries) {}

    static final class MemoryStore implements Store {
        private final ConcurrentHashMap<String, Version> data = new ConcurrentHashMap<>();
        private final ReentrantReadWriteLock rw = new ReentrantReadWriteLock();
        private final TreeMap<Long, Integer> readers = new TreeMap<>();   // commit number -> open snapshots and transactions
        private long seq;                                                  // last commit number; changed under the write lock
        private final Clock clock;
        private final ExpiryPolicy expiry;
        private final AppendOnlyLog log;
        final AtomicLong conflicts = new AtomicLong();

        MemoryStore(Clock clock, ExpiryPolicy expiry, AppendOnlyLog log) { this.clock = clock; this.expiry = expiry; this.log = log; }
        MemoryStore() { this(System::currentTimeMillis, ExpiryPolicy.explicitOnly(), new NoLog()); }

        /* ---------- short reads: the read lock ---------- */
        public String get(String key) {
            rw.readLock().lock();
            try {
                Version v = data.get(key);
                return v != null && v.liveAt(clock.millis()) ? v.value() : null;
            } finally { rw.readLock().unlock(); }
        }

        /** Several keys under ONE read lock: never half of a commit. */
        Map<String, String> getAll(String... keys) {
            rw.readLock().lock();
            try {
                long now = clock.millis();
                Map<String, String> out = new LinkedHashMap<>();
                for (String k : keys) { Version v = data.get(k); out.put(k, v != null && v.liveAt(now) ? v.value() : null); }
                return out;
            } finally { rw.readLock().unlock(); }
        }

        /* ---------- writes: each is a one-command transaction ---------- */
        public void set(String key, String value) { set(key, value, 0); }
        public void set(String key, String value, long ttlMillis) {
            try (Transaction tx = begin()) { tx.set(key, value, ttlMillis); tx.commit(); }   // a blind write: no reads, never conflicts
        }
        public boolean delete(String key) { return transact(tx -> tx.delete(key), 100); }
        public boolean expire(String key, long ttlMillis) { return transact(tx -> tx.expire(key, ttlMillis), 100); }

        /** Run work in a transaction; on a conflict, start again with fresh reads (optimistic retry). */
        <T> T transact(Function<Transaction, T> work, int maxAttempts) {
            for (int attempt = 1; ; attempt++) {
                Transaction tx = begin();
                try {
                    T result = work.apply(tx);
                    tx.commit();
                    return result;
                } catch (ConflictException e) {
                    if (attempt >= maxAttempts) throw e;
                } finally {
                    tx.close();
                }
            }
        }

        /* ---------- long reads: register a commit number, then read without the lock ---------- */
        private long register() {
            rw.readLock().lock();                     // no commit can be halfway while we read seq
            try {
                synchronized (readers) { readers.merge(seq, 1, Integer::sum); }
                return seq;
            } finally { rw.readLock().unlock(); }
        }
        void unregister(long at) {
            synchronized (readers) { readers.computeIfPresent(at, (k, n) -> n == 1 ? null : n - 1); }
        }
        private long[] openReaders() {                // the commit numbers open readers read at, newest first
            synchronized (readers) { return readers.descendingKeySet().stream().mapToLong(Long::longValue).toArray(); }
        }

        public Transaction begin() { return new Transaction(this, register()); }
        public Snapshot snapshot() { return new Snapshot(this, register(), clock.millis()); }

        /** A transaction's read: the version at its start, without a lock. Records what it saw. */
        String readAt(String key, long at, Map<String, ReadMark> reads) {
            Version head = data.get(key);
            Version v = head == null ? null : head.visibleAt(at);
            boolean live = v != null && v.liveAt(clock.millis());
            reads.putIfAbsent(key, new ReadMark(v == null ? 0 : v.seq(), live));
            return live ? v.value() : null;
        }

        /* ---------- commit: validate, log, install, publish ---------- */
        void commit(Transaction tx, Map<String, ReadMark> reads, Collection<Command> writes) {
            rw.writeLock().lock();
            try {
                long now = clock.millis();
                for (Map.Entry<String, ReadMark> r : reads.entrySet()) {        // 1. optimistic check
                    Version head = data.get(r.getKey());
                    long headSeq = head == null ? 0 : head.seq();
                    boolean live = head != null && head.liveAt(now);
                    if (headSeq != r.getValue().seq() || live != r.getValue().live()) {
                        conflicts.incrementAndGet();
                        throw new ConflictException(r.getKey());
                    }
                }
                if (writes.isEmpty()) return;
                long next = seq + 1;
                List<String[]> ops = new ArrayList<>();
                for (Command c : writes) {
                    switch (c) {
                        case SetCmd s -> ops.add(new String[] {"SET", s.key(), s.value(), Long.toString(expiry.deadline(s, now))});
                        case DeleteCmd d -> ops.add(new String[] {"DEL", d.key()});
                    }
                }
                log.append(encode(next, ops));                                     // 2. write-ahead: log first
                tx.release();                                                       // its own start no longer holds old versions
                apply(next, ops);                                                   // 3. install new versions
                seq = next;                                                         // 4. publish (still under the lock)
            } finally { rw.writeLock().unlock(); }
        }

        private void apply(long at, List<String[]> ops) {
            long[] open = openReaders();
            for (String[] op : ops) {
                String key = op[1];
                Version old = data.get(key);
                if (op[0].equals("SET")) data.put(key, new Version(op[2], Long.parseLong(op[3]), at, prune(old, open)));
                else if (old != null) {
                    Version rest = prune(old, open);
                    if (rest == null) data.remove(key);                              // nobody needs the old value
                    else data.put(key, new Version(null, 0, at, rest));              // a tombstone hides it from new readers
                }
            }
        }

        /** Keep only the versions an open reader still needs: for each reader, the newest version at or below
            its commit number. So a chain has at most (open readers + 1) versions. readersDesc: newest first. */
        static Version prune(Version chain, long[] readersDesc) {
            List<Version> keep = new ArrayList<>();
            int i = 0;
            for (Version v = chain; v != null && i < readersDesc.length; v = v.older()) {
                boolean needed = false;
                while (i < readersDesc.length && readersDesc[i] >= v.seq()) { needed = true; i++; }
                if (needed) keep.add(v);
            }
            Version out = null;
            for (int j = keep.size() - 1; j >= 0; j--) { Version v = keep.get(j); out = new Version(v.value(), v.expiresAt(), v.seq(), out); }
            return out;
        }

        /** The cleaner's job (page 26): expired keys become deletions, and versions no reader needs are dropped. */
        int sweep() {
            rw.writeLock().lock();
            try {
                long now = clock.millis(), next = seq + 1;
                long[] open = openReaders();
                int expired = 0;
                for (Iterator<Map.Entry<String, Version>> it = data.entrySet().iterator(); it.hasNext(); ) {
                    Map.Entry<String, Version> e = it.next();
                    Version head = e.getValue();
                    if (head.value() != null && !head.liveAt(now)) {               // expired: becomes a deletion
                        expired++;
                        Version rest = prune(head, open);
                        if (rest == null) it.remove(); else e.setValue(new Version(null, 0, next, rest));
                        continue;
                    }
                    Version kept = new Version(head.value(), head.expiresAt(), head.seq(), prune(head.older(), open));
                    if (kept.value() == null && kept.older() == null) it.remove();   // a tombstone nobody needs
                    else if (kept.length() < head.length()) e.setValue(kept);
                }
                if (expired > 0) seq = next;     // expiry is not logged: the deadline is in the log already
                return expired;
            } finally { rw.writeLock().unlock(); }
        }

        int versionsKept() { int n = 0; for (Version v : data.values()) n += v.length(); return n; }
        long lastCommit() { rw.readLock().lock(); try { return seq; } finally { rw.readLock().unlock(); } }

        /** Recovery after a crash: load the last saved snapshot, then replay every log record after it. */
        static MemoryStore recover(SavedSnapshot base, AppendOnlyLog log, Clock clock, ExpiryPolicy expiry) {
            MemoryStore s = new MemoryStore(clock, expiry, log);
            base.entries().forEach((k, v) -> s.data.put(k, new Version(v.value(), v.expiresAt(), base.seq(), null)));
            s.seq = base.seq();
            List<String> whole = log.readAll();                  // ChecksumLog stops before a torn record
            log.truncate(whole.size());                          // cut the torn tail, or the next commit is glued to it
            for (String rec : whole) {
                String[] parts = rec.split("\t", -1);
                long at = Long.parseLong(parts[0]);
                if (at <= s.seq) continue;                       // already inside the snapshot
                List<String[]> ops = new ArrayList<>();
                for (int i = 1; i < parts.length; ) {
                    if (parts[i].equals("SET")) { ops.add(new String[] {"SET", unescape(parts[i + 1]), unescape(parts[i + 2]), parts[i + 3]}); i += 4; }
                    else { ops.add(new String[] {"DEL", unescape(parts[i + 1])}); i += 2; }
                }
                s.apply(at, ops);
                s.seq = at;
            }
            return s;
        }
    }

    record ReadMark(long seq, boolean live) {}

    /* ================= transactions ================= */
    static final class Transaction implements AutoCloseable {
        enum State { ACTIVE, COMMITTED, ROLLED_BACK, ABORTED }
        private final MemoryStore store;
        final long startSeq;
        private final Map<String, ReadMark> reads = new HashMap<>();
        private final Deque<LinkedHashMap<String, Command>> levels = new ArrayDeque<>();   // top of the stack first
        private State state = State.ACTIVE;
        private boolean registered = true;

        Transaction(MemoryStore store, long startSeq) {
            this.store = store;
            this.startSeq = startSeq;
            levels.push(new LinkedHashMap<>());
        }

        State state() { return state; }
        int depth() { return levels.size(); }

        String get(String key) {
            active();
            for (Map<String, Command> level : levels) {          // own writes first, newest level first
                Command c = level.get(key);
                if (c != null) return c instanceof SetCmd s ? s.value() : null;
            }
            return store.readAt(key, startSeq, reads);
        }
        void set(String key, String value) { set(key, value, 0); }
        void set(String key, String value, long ttlMillis) { active(); levels.peek().put(key, new SetCmd(key, value, ttlMillis)); }
        boolean delete(String key) {
            boolean had = get(key) != null;
            active();
            levels.peek().put(key, new DeleteCmd(key));
            return had;
        }
        boolean expire(String key, long ttlMillis) {          // read the value, write it back with a deadline
            String v = get(key);
            if (v == null) return false;
            set(key, v, ttlMillis);
            return true;
        }

        /** Nested BEGIN: a new, empty write-set on top. */
        int begin() { active(); levels.push(new LinkedHashMap<>()); return levels.size(); }

        /** Inner level: merge into the level below. Outermost: commit to the store. Returns the depth left. */
        int commit() {
            active();
            if (levels.size() > 1) {
                Map<String, Command> top = levels.pop();
                levels.peek().putAll(top);
                return levels.size();
            }
            try {
                store.commit(this, reads, levels.peek().values());
                state = State.COMMITTED;
            } catch (ConflictException e) {
                state = State.ABORTED;
                throw e;
            } finally {
                if (state != State.ACTIVE) end();
            }
            return 0;
        }

        /** Throw away the innermost level's writes. Returns the depth left. */
        int rollback() {
            active();
            levels.pop();
            if (levels.isEmpty()) { state = State.ROLLED_BACK; end(); }
            return levels.size();
        }

        public void close() { if (state == State.ACTIVE) { state = State.ROLLED_BACK; levels.clear(); end(); } }

        void release() { if (registered) { registered = false; store.unregister(startSeq); } }
        private void end() { release(); }
        private void active() { if (state != State.ACTIVE) throw new IllegalStateException("transaction is " + state); }
    }

    /* ================= snapshots ================= */
    /** A memento: "the store as of commit seq, at time takenAt". Reads take no lock. */
    static final class Snapshot implements AutoCloseable {
        private final MemoryStore store;
        final long seq, takenAt;
        private final AtomicBoolean open = new AtomicBoolean(true);

        Snapshot(MemoryStore store, long seq, long takenAt) { this.store = store; this.seq = seq; this.takenAt = takenAt; }

        String get(String key) {
            Version head = store.data.get(key);
            Version v = head == null ? null : head.visibleAt(seq);
            return v != null && v.liveAt(takenAt) ? v.value() : null;
        }
        SortedMap<String, String> entries() {
            SortedMap<String, String> out = new TreeMap<>();
            for (Map.Entry<String, Version> e : store.data.entrySet()) {
                Version v = e.getValue().visibleAt(seq);
                if (v != null && v.liveAt(takenAt)) out.put(e.getKey(), v.value());
            }
            return out;
        }
        SavedSnapshot save() {
            Map<String, Saved> out = new TreeMap<>();
            for (Map.Entry<String, Version> e : store.data.entrySet()) {
                Version v = e.getValue().visibleAt(seq);
                if (v != null && v.liveAt(takenAt)) out.put(e.getKey(), new Saved(v.value(), v.expiresAt()));
            }
            return new SavedSnapshot(seq, out);
        }
        public void close() { if (open.compareAndSet(true, false)) store.unregister(seq); }
    }

    /* ================= consoles: the classic interview script ================= */
    /** The text protocol: SET k v | GET k | DELETE k | BEGIN | ROLLBACK | COMMIT. */
    interface Console { String run(String line); }

    /** The real store behind the console: one Transaction (with nested levels) while BEGIN is open. */
    static final class StoreConsole implements Console {
        private final MemoryStore store;
        private Transaction tx;
        StoreConsole(MemoryStore store) { this.store = store; }
        public String run(String line) {
            String[] p = line.trim().split("\\s+");
            switch (p[0].toUpperCase()) {
                case "SET": if (tx == null) store.set(p[1], p[2]); else tx.set(p[1], p[2]); return "OK";
                case "GET": { String v = tx == null ? store.get(p[1]) : tx.get(p[1]); return v == null ? "(nil)" : v; }
                case "DELETE": return (tx == null ? store.delete(p[1]) : tx.delete(p[1])) ? "1" : "0";
                case "BEGIN": if (tx == null) tx = store.begin(); else tx.begin(); return "OK";
                case "ROLLBACK": if (tx == null) return "NO TRANSACTION"; if (tx.rollback() == 0) tx = null; return "OK";
                case "COMMIT": if (tx == null) return "NO TRANSACTION"; if (tx.commit() == 0) tx = null; return "OK";
                default: return "ERR unknown command";
            }
        }
    }

    /** The classic single-client design: change the map at once; each open transaction keeps an undo log. */
    static final class UndoLogDb implements Console {
        private final Map<String, String> data = new HashMap<>();
        private final Deque<List<Command>> undo = new ArrayDeque<>();   // one undo log per open level, top first
        private void write(Command c) {
            Command inverse = c.applyTo(data);
            if (!undo.isEmpty()) undo.peek().add(inverse);
        }
        public String run(String line) {
            String[] p = line.trim().split("\\s+");
            switch (p[0].toUpperCase()) {
                case "SET": write(new SetCmd(p[1], p[2], 0)); return "OK";
                case "GET": { String v = data.get(p[1]); return v == null ? "(nil)" : v; }
                case "DELETE": { boolean had = data.containsKey(p[1]); write(new DeleteCmd(p[1])); return had ? "1" : "0"; }
                case "BEGIN": undo.push(new ArrayList<>()); return "OK";
                case "ROLLBACK": {
                    if (undo.isEmpty()) return "NO TRANSACTION";
                    List<Command> log = undo.pop();
                    for (int i = log.size() - 1; i >= 0; i--) log.get(i).applyTo(data);   // newest first
                    return "OK";
                }
                case "COMMIT": {
                    if (undo.isEmpty()) return "NO TRANSACTION";
                    List<Command> log = undo.pop();
                    if (!undo.isEmpty()) undo.peek().addAll(log);   // the parent can still undo these
                    return "OK";
                }
                default: return "ERR unknown command";
            }
        }
    }

    /* ================= demo and checks ================= */
    static void crud() {
        MemoryStore s = new MemoryStore();
        s.set("user:1", "asha");
        s.set("user:2", "ravi");
        assert s.get("user:1").equals("asha");
        s.set("user:1", "asha k");                      // overwrite
        assert s.get("user:1").equals("asha k");
        assert s.delete("user:2") && !s.delete("user:2") && s.get("user:2") == null;
        assert s.get("nobody") == null;
        System.out.println("crud: set, overwrite, get, delete (true, then false), missing key -> null: OK");
    }

    static void ttl() {
        FakeClock clock = new FakeClock();
        MemoryStore s = new MemoryStore(clock, ExpiryPolicy.explicitOnly(), new NoLog());
        s.set("otp:42", "913204", 5_000);
        s.set("name", "asha");
        clock.advance(4_999);
        assert s.get("otp:42").equals("913204");
        clock.advance(1);
        assert s.get("otp:42") == null;                 // lazy: expired on read, still in the map
        assert s.expire("name", 1_000) && !s.expire("otp:42", 1_000);
        clock.advance(1_000);
        assert s.get("name") == null;
        int swept = s.sweep();
        assert swept == 2 && s.versionsKept() == 0 : swept + " " + s.versionsKept();
        MemoryStore sessions = new MemoryStore(clock, ExpiryPolicy.defaultTtl(30_000), new NoLog());
        sessions.set("session:a", "u1");
        clock.advance(30_000);
        assert sessions.get("session:a") == null;
        System.out.println("ttl: otp lives 5000 ms (there at 4999, gone at 5000), expire() on a live key, sweep removed "
                + swept + "; default-ttl policy expires sessions after 30000 ms: OK");
    }

    static final String[] SCRIPT = {
        "SET a 10", "BEGIN", "SET a 20", "GET a", "BEGIN", "SET a 30", "DELETE b", "GET a", "ROLLBACK", "GET a",
        "COMMIT", "GET a", "ROLLBACK",
        "BEGIN", "SET x 1", "BEGIN", "SET y 2", "COMMIT", "GET y", "ROLLBACK", "GET x", "GET y",
        "BEGIN", "DELETE a", "GET a", "COMMIT", "GET a"
    };
    static final String[] EXPECTED = {
        "OK", "OK", "OK", "20", "OK", "OK", "0", "30", "OK", "20",
        "OK", "20", "NO TRANSACTION",
        "OK", "OK", "OK", "OK", "OK", "2", "OK", "(nil)", "(nil)",
        "OK", "1", "(nil)", "OK", "(nil)"
    };

    static void nestedScript() {
        for (Console c : new Console[] {new StoreConsole(new MemoryStore()), new UndoLogDb()}) {
            List<String> out = new ArrayList<>();
            for (String line : SCRIPT) out.add(c.run(line));
            assert out.equals(List.of(EXPECTED)) : c.getClass().getSimpleName() + " " + out;
        }
        System.out.println("nested script: SET a 10, BEGIN, SET a 20, BEGIN, SET a 30, ROLLBACK -> GET a = 20, COMMIT -> 20, "
                + "extra ROLLBACK -> NO TRANSACTION; inner COMMIT then outer ROLLBACK drops x and y; same "
                + SCRIPT.length + " outputs from the write-set store and the undo-log design: OK");
    }

    static void isolation() {
        MemoryStore s = new MemoryStore();
        s.set("x", "10");
        Transaction a = s.begin();
        a.set("x", "11");
        assert a.get("x").equals("11");                 // a transaction sees its own writes
        assert s.get("x").equals("10");                 // nobody else sees them before COMMIT
        a.commit();
        assert s.get("x").equals("11") && a.state() == Transaction.State.COMMITTED;
        System.out.println("isolation: inside the transaction x = 11, outside x = 10 until COMMIT, then 11: OK");
    }

    static void conflict() {
        MemoryStore s = new MemoryStore();
        s.set("x", "10");
        Transaction a = s.begin();
        int seen = Integer.parseInt(a.get("x"));        // A reads 10 at version 1
        s.set("x", "50");                                // B commits in between: version 2
        a.set("x", Integer.toString(seen + 1));
        boolean refused = false;
        try { a.commit(); } catch (ConflictException e) { refused = e.key.equals("x"); }
        assert refused && a.state() == Transaction.State.ABORTED && s.get("x").equals("50");
        AtomicInteger attempts = new AtomicInteger();
        String result = s.transact(tx -> {
            int v = Integer.parseInt(tx.get("x"));
            if (attempts.incrementAndGet() == 1) s.set("x", "60");   // another write sneaks in during the first try
            tx.set("x", Integer.toString(v + 1));
            return Integer.toString(v + 1);
        }, 5);
        assert result.equals("61") && attempts.get() == 2 && s.get("x").equals("61");
        System.out.println("optimistic: A read x = 10, B wrote 50, A's commit of 11 refused (no lost update); "
                + "transact() retried after a second interfering write and stored 61 on attempt 2: OK");
    }

    static void snapshotWhileWriting() {
        MemoryStore s = new MemoryStore();
        for (String k : new String[] {"a", "b", "c", "d"}) s.set(k, "100");
        Snapshot snap = s.snapshot();
        s.transact(tx -> { tx.set("a", "90"); tx.set("b", "110"); return null; }, 3);
        s.delete("c");
        s.set("e", "5");
        assert snap.entries().equals(new TreeMap<>(Map.of("a", "100", "b", "100", "c", "100", "d", "100")));
        assert s.get("a").equals("90") && s.get("c") == null;
        int during = s.versionsKept();
        SortedMap<String, String> seen = snap.entries();
        snap.close();
        s.sweep();
        assert during == 8 && s.versionsKept() == 4 : during + " " + s.versionsKept();
        System.out.println("snapshot: taken at a=b=c=d=100; then a transfer, a delete and a new key; the snapshot still reads "
                + seen + " (" + during + " versions kept); after close and sweep, " + s.versionsKept() + " versions: OK");
    }

    static void walReplay() {
        FakeClock clock = new FakeClock();
        MemoryDisk disk = new MemoryDisk();
        ChecksumLog log = new ChecksumLog(disk);
        MemoryStore s = new MemoryStore(clock, ExpiryPolicy.explicitOnly(), log);
        s.set("a", "1");
        s.set("b", "2");
        SavedSnapshot backup;
        try (Snapshot snap = s.snapshot()) { backup = snap.save(); }      // the periodic snapshot, at commit 2
        s.transact(tx -> { tx.set("a", "x\ty"); tx.delete("b"); return null; }, 3);   // a tab in a value: escaped
        s.set("otp", "777", 60_000);
        Map<String, String> before = s.getAll("a", "b", "otp");
        disk.crashDuringNextWrite();
        boolean crashed = false;
        try { s.transact(tx -> { tx.set("a", "LOST"); tx.set("c", "LOST"); return null; }, 1); }
        catch (IllegalStateException e) { crashed = true; }
        List<String> lines = disk.readAll();
        assert crashed && lines.size() == 5 && log.readAll().size() == 4;  // 4 whole records and a torn one
        MemoryStore r = MemoryStore.recover(backup, log, clock, ExpiryPolicy.explicitOnly());
        assert r.getAll("a", "b", "otp").equals(before) && r.get("c") == null && r.lastCommit() == 4;
        clock.advance(60_000);
        assert r.get("otp") == null;                   // the deadline came back from the log, not a fresh 60 s
        System.out.println("wal: backup at commit 2, then 2 more commits, then a crash halfway through commit 5; replay of "
                + log.readAll().size() + " checksummed records (torn tail ignored) rebuilt " + before.toString().replace("\t", "\\t") + ", c never existed: OK");
        System.out.println("     a record looks like: " + lines.get(2).replace("\t", " | "));
        r.set("d", "4");                               // written after the crash ...
        assert MemoryStore.recover(backup, log, clock, ExpiryPolicy.explicitOnly()).get("d").equals("4");   // ... survives the next one
    }

    static void incrementsFromManyThreads() throws Exception {
        MemoryStore s = new MemoryStore();
        s.set("counter", "0");
        int threads = 8, each = 1_000;
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < threads; t++) {
            Thread th = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { throw new RuntimeException(e); }
                for (int i = 0; i < each; i++)
                    s.transact(tx -> { tx.set("counter", Integer.toString(Integer.parseInt(tx.get("counter")) + 1)); return null; }, 10_000);
            });
            ts.add(th);
            th.start();
        }
        go.countDown();
        for (Thread th : ts) th.join();
        assert s.get("counter").equals(Integer.toString(threads * each)) : s.get("counter");
        System.out.println("threads, increments: " + threads + " threads x " + each + " read-add-write transactions -> counter = "
                + s.get("counter") + ", none lost (" + s.conflicts.get() + " conflicts retried, varies): OK");
    }

    static void readersNeverSeeHalfATransfer() throws Exception {
        MemoryStore s = new MemoryStore();
        String[] acct = {"a", "b", "c", "d"};
        for (String k : acct) s.set(k, "1000");
        Snapshot early = s.snapshot();                  // held open while every transfer below happens
        int writers = 4, transfers = 2_000, readers = 4;
        AtomicBoolean done = new AtomicBoolean();
        AtomicLong checks = new AtomicLong();
        AtomicInteger bad = new AtomicInteger();
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ws = new ArrayList<>(), rs = new ArrayList<>();
        for (int w = 0; w < writers; w++) {
            Thread th = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { throw new RuntimeException(e); }
                ThreadLocalRandom rnd = ThreadLocalRandom.current();
                for (int i = 0; i < transfers; i++) {
                    String from = acct[rnd.nextInt(4)], to = acct[rnd.nextInt(4)];
                    if (from.equals(to)) continue;
                    int amount = 1 + rnd.nextInt(50);
                    s.transact(tx -> {
                        tx.set(from, Integer.toString(Integer.parseInt(tx.get(from)) - amount));
                        tx.set(to, Integer.toString(Integer.parseInt(tx.get(to)) + amount));
                        return null;
                    }, 10_000);
                }
            });
            ws.add(th);
        }
        for (int r = 0; r < readers; r++) {
            final int kind = r % 3;
            Thread th = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { throw new RuntimeException(e); }
                while (!done.get()) {
                    long sum = 0;
                    if (kind == 0) for (String v : s.getAll(acct).values()) sum += Long.parseLong(v);      // one read lock
                    else if (kind == 1) try (Snapshot snap = s.snapshot()) { for (String v : snap.entries().values()) sum += Long.parseLong(v); }
                    else try (Transaction tx = s.begin()) { for (String k : acct) sum += Long.parseLong(tx.get(k)); }   // reads at its start
                    if (sum != 4000) bad.incrementAndGet();
                    checks.incrementAndGet();
                }
            });
            rs.add(th);
        }
        ws.forEach(Thread::start);
        rs.forEach(Thread::start);
        go.countDown();
        for (Thread th : ws) th.join();
        done.set(true);
        for (Thread th : rs) th.join();
        long total = 0;
        for (String v : s.getAll(acct).values()) total += Long.parseLong(v);
        assert bad.get() == 0 && total == 4000 && checks.get() > 0 : bad.get() + " " + total;
        assert early.entries().equals(new TreeMap<>(Map.of("a", "1000", "b", "1000", "c", "1000", "d", "1000")));
        s.sweep();                                      // drop versions only the finished readers needed
        int held = s.versionsKept();                    // per key: the newest version, plus the one the snapshot needs
        early.close();
        s.sweep();
        assert held == 8 && s.versionsKept() == 4 : held + " " + s.versionsKept();
        System.out.println("threads, transfers: " + writers + " writers x " + transfers + " two-key transfers while " + readers
                + " readers summed the accounts " + checks.get() + " times (varies) by read lock, snapshot and transaction: "
                + "always 4000; a snapshot held throughout still reads 1000 each (" + held + " versions kept, 4 after it closed): OK");
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        crud();
        ttl();
        nestedScript();
        isolation();
        conflict();
        snapshotWhileWriting();
        walReplay();
        incrementsFromManyThreads();
        readersNeverSeeHalfATransfer();
        System.out.println("KVStore: OK");
    }
}
