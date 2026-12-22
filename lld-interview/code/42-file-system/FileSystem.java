import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.ReentrantLock;
import java.util.concurrent.locks.ReentrantReadWriteLock;
import java.util.function.Predicate;
import java.util.regex.Pattern;

/* Page 42 · Design an in-memory file system.
   - Node        the composite: a sealed abstract class with exactly two kinds, File (a leaf, holds text) and
                 Directory (holds a sorted map name -> Node). What works the same for both lives on Node:
                 name, parent, owner, mode, path(), size(), copy(). Adding children exists only on Directory
                 (the "safe" composite), so "write text into a directory" cannot even be written in code;
                 at the API level it is refused with EISDIR.
   - Mode        simplified permission bits: rwx for the owner and rwx for everyone else ("rwxr-x").
                 No groups, no sticky bit, no ACLs. The user "root" passes every check.
   - Err         error codes named after the POSIX ones (ENOENT, ENOTDIR, EEXIST, ...), carried by FsException.
   - Session     one user and a working directory. Every operation resolves its paths from "/" or from the
                 working directory: split on "/", skip empty parts and ".", ".." goes to the parent, and the
                 root's parent is the root. Every directory passed through needs x (search) permission.
   - FileSystem  the root, and one ReentrantReadWriteLock: reads (read, ls, find, du) share it, every change
                 (mkdir, write, rm, mv, cp, chmod) takes it alone. The simple, honest default.
   - size        computed by walking the subtree (Directory.size), AND kept as a cached number updated up the
                 parent chain on every change (Directory.cachedSize). The page picks one; the code keeps both so
                 the checks can prove they always agree.
   - find        a walk with a Predicate (a specification), depth-first or breadth-first.
   - OrderedLocks  the per-directory alternative: lock two directories in id order, tested for deadlock.
   Checks in main: path resolution, every operation and every refusal, permissions, sizes, find, and real
   threads: a mkdir race, cross-directory moves in opposite directions, appends through handles while the
   directory moves, readers during writes, and ordered per-directory locks. */
public class FileSystem {

    // ---------------------------------------------------------------- errors

    enum Err {
        ENOENT("no such file or directory"), ENOTDIR("not a directory"), EISDIR("is a directory"),
        EEXIST("already exists"), ENOTEMPTY("directory not empty"), EACCES("permission denied"),
        EPERM("only the owner may do this"), EINVAL("invalid argument");
        final String text;
        Err(String text) { this.text = text; }
    }

    static final class FsException extends RuntimeException {
        final Err err;
        FsException(Err err, String detail) { super(err + ": " + detail + ": " + err.text); this.err = err; }
    }

    // ---------------------------------------------------------------- users and permission bits

    record User(String name) {
        boolean isRoot() { return name.equals("root"); }
        @Override public String toString() { return name; }
    }

    /** "rwxr-x": three letters for the owner, three for everyone else. A dash means "not allowed". */
    record Mode(String bits) {
        Mode {
            if (!bits.matches("[r-][w-][x-][r-][w-][x-]")) throw new IllegalArgumentException("mode like rwxr-x, not " + bits);
        }
        boolean allows(User u, User owner, char op) {
            if (u.isRoot()) return true;
            int at = (u.equals(owner) ? 0 : 3) + "rwx".indexOf(op);
            return bits.charAt(at) != '-';
        }
    }

    // ---------------------------------------------------------------- the composite

    static abstract sealed class Node permits File, Directory {
        private static final AtomicLong IDS = new AtomicLong();
        final long id = IDS.incrementAndGet();
        String name;
        Directory parent;                 // null only for the root
        final User owner;
        Mode mode;

        Node(String name, User owner, Mode mode) { this.name = name; this.owner = owner; this.mode = mode; }

        abstract long size();
        abstract Node copy(User newOwner);   // a deep copy, not yet attached anywhere

        String path() {
            if (parent == null) return "/";
            String up = parent.path();
            return (up.equals("/") ? "" : up) + "/" + name;
        }
        boolean isInside(Directory d) {        // is this node d, or somewhere under d?
            for (Node x = this; x != null; x = x.parent) if (x == d) return true;
            return false;
        }
    }

    static final class File extends Node {
        private final StringBuilder text = new StringBuilder();
        File(String name, User owner, Mode mode) { super(name, owner, mode); }
        long size() { return text.length(); }   // one character = one byte in these ASCII examples
        String read() { return text.toString(); }
        File copy(User newOwner) { File f = new File(name, newOwner, mode); f.text.append(text); return f; }
    }

    static final class Directory extends Node {
        private final TreeMap<String, Node> children = new TreeMap<>();  // sorted, so ls is sorted for free
        private long cachedSize;                                         // kept up to date by attach/detach/grow

        Directory(String name, User owner, Mode mode) { super(name, owner, mode); }

        /** Computed: walk the whole subtree. Always right; costs one visit per node below. */
        long size() {
            long s = 0;
            for (Node c : children.values()) s += c.size();
            return s;
        }
        /** Cached: one field read. Right only if every change calls grow() up the parent chain. */
        long cachedSize() { return cachedSize; }

        Node child(String name) { return children.get(name); }
        boolean isEmpty() { return children.isEmpty(); }
        List<Node> list() { return new ArrayList<>(children.values()); }

        void attach(Node n) {
            children.put(n.name, n);
            n.parent = this;
            grow(this, n.size());
        }
        void detach(Node n) {
            children.remove(n.name);
            grow(this, -n.size());
            n.parent = null;
        }
        static void grow(Directory from, long delta) {
            for (Directory d = from; d != null; d = d.parent) d.cachedSize += delta;
        }
        Directory copy(User newOwner) {
            Directory d = new Directory(name, newOwner, mode);
            for (Node c : children.values()) d.attach(c.copy(newOwner));
            return d;
        }
    }

    // ---------------------------------------------------------------- the file system

    static final User ROOT = new User("root");
    final Directory root = new Directory("", ROOT, new Mode("rwxr-x"));
    private final ReentrantReadWriteLock rw = new ReentrantReadWriteLock();

    Session session(User u) { return new Session(u, root); }

    enum Order { DFS, BFS }

    /** Open file: holds the File object itself, so it keeps working if the file is moved or renamed. */
    final class Handle {
        private final File file;
        private Handle(File file) { this.file = file; }
        void append(String s) {
            rw.writeLock().lock();
            try { file.text.append(s); Directory.grow(file.parent, s.length()); } finally { rw.writeLock().unlock(); }
        }
    }

    /** One user's view: who they are and where they are. One thread per session. */
    final class Session {
        final User user;
        private Directory cwd;
        Session(User user, Directory cwd) { this.user = user; this.cwd = cwd; }

        // ---------- path resolution

        private static List<String> parts(String path) {
            List<String> out = new ArrayList<>();
            for (String p : path.split("/")) if (!p.isEmpty() && !p.equals(".")) out.add(p);
            return out;
        }
        private Directory start(String path) {
            if (path.isEmpty()) throw new FsException(Err.ENOENT, "(empty path)");
            if (path.startsWith("/")) return root;
            if (!cwd.isInside(root)) throw new FsException(Err.ENOENT, "the working directory was removed");
            return cwd;
        }
        private void need(Node n, char op) {
            if (!n.mode.allows(user, n.owner, op)) throw new FsException(Err.EACCES, n.path() + " needs " + op + " for " + user);
        }

        /** Splits the path and walks it, one part at a time. Every directory passed through needs x. */
        Node resolve(String path) {
            Node at = start(path);
            for (String part : parts(path)) {
                if (!(at instanceof Directory d)) throw new FsException(Err.ENOTDIR, at.path());
                need(d, 'x');
                if (part.equals("..")) at = d.parent == null ? d : d.parent;   // the root's parent is the root
                else {
                    at = d.child(part);
                    if (at == null) throw new FsException(Err.ENOENT, (d.parent == null ? "" : d.path()) + "/" + part);
                }
            }
            return at;
        }
        private Directory resolveDir(String path) {
            Node n = resolve(path);
            if (n instanceof Directory d) return d;
            throw new FsException(Err.ENOTDIR, n.path());
        }
        /** The directory that should hold the last part, and the last part. Used to create or move things. */
        private record Place(Directory dir, String name) {}
        private Place place(String path) {
            List<String> ps = parts(path);
            if (ps.isEmpty()) throw new FsException(Err.EEXIST, "/");
            String name = ps.get(ps.size() - 1);
            if (name.equals("..")) throw new FsException(Err.EINVAL, "a new name cannot be ..");
            String dirPath = (path.startsWith("/") ? "/" : "") + String.join("/", ps.subList(0, ps.size() - 1));
            Directory dir = dirPath.isEmpty() ? start(path) : resolveDir(dirPath);
            need(dir, 'x');
            return new Place(dir, name);
        }

        // ---------- reading

        String read(String path) {
            rw.readLock().lock();
            try {
                Node n = resolve(path);
                if (!(n instanceof File f)) throw new FsException(Err.EISDIR, n.path());
                need(f, 'r');
                return f.read();
            } finally { rw.readLock().unlock(); }
        }

        /** Sorted names; directories end in "/". Listing a directory needs r on it. */
        List<String> ls(String path) {
            rw.readLock().lock();
            try {
                Node n = resolve(path);
                if (n instanceof File f) return List.of(f.name);
                need(n, 'r');
                List<String> out = new ArrayList<>();
                for (Node c : ((Directory) n).list()) out.add(c.name + (c instanceof Directory ? "/" : ""));
                return out;
            } finally { rw.readLock().unlock(); }
        }

        long du(String path) {
            rw.readLock().lock();
            try { return resolve(path).size(); } finally { rw.readLock().unlock(); }
        }

        String pwd() { return cwd.path(); }
        void cd(String path) {
            rw.readLock().lock();
            try { Directory d = resolveDir(path); need(d, 'x'); cwd = d; } finally { rw.readLock().unlock(); }
        }

        // ---------- creating and writing

        Directory mkdir(String path) {
            rw.writeLock().lock();
            try { return mkdirLocked(path); } finally { rw.writeLock().unlock(); }
        }
        private Directory mkdirLocked(String path) {
            Place p = place(path);
            if (p.dir.child(p.name) != null) throw new FsException(Err.EEXIST, p.dir.child(p.name).path());
            need(p.dir, 'w');
            Directory d = new Directory(p.name, user, new Mode("rwxr-x"));
            p.dir.attach(d);
            return d;
        }

        /** mkdir -p: create every missing directory on the way; an existing directory is fine. */
        Directory mkdirs(String path) {
            rw.writeLock().lock();
            try {
                Directory at = start(path);
                for (String part : parts(path)) {
                    need(at, 'x');
                    if (part.equals("..")) { at = at.parent == null ? at : at.parent; continue; }
                    Node next = at.child(part);
                    if (next == null) {
                        need(at, 'w');
                        Directory d = new Directory(part, user, new Mode("rwxr-x"));
                        at.attach(d);
                        next = d;
                    }
                    if (!(next instanceof Directory d)) throw new FsException(Err.ENOTDIR, next.path());
                    at = d;
                }
                return at;
            } finally { rw.writeLock().unlock(); }
        }

        /** Replaces the text of a file, creating the file if it is missing. */
        void write(String path, String text) { put(path, text, false); }
        void append(String path, String text) { put(path, text, true); }

        private void put(String path, String text, boolean append) {
            rw.writeLock().lock();
            try {
                Place p = place(path);
                Node n = p.name.equals(".") ? p.dir : p.dir.child(p.name);
                if (n instanceof Directory) throw new FsException(Err.EISDIR, n.path());
                File f = (File) n;
                if (f == null) {
                    need(p.dir, 'w');
                    f = new File(p.name, user, new Mode("rw-r--"));
                    p.dir.attach(f);
                } else need(f, 'w');
                long before = f.size();
                if (!append) f.text.setLength(0);
                f.text.append(text);
                Directory.grow(f.parent, f.size() - before);
            } finally { rw.writeLock().unlock(); }
        }

        Handle open(String path) {
            rw.readLock().lock();
            try {
                Node n = resolve(path);
                if (!(n instanceof File f)) throw new FsException(Err.EISDIR, n.path());
                need(f, 'w');
                return new Handle(f);
            } finally { rw.readLock().unlock(); }
        }

        void chmod(String path, String bits) {
            rw.writeLock().lock();
            try {
                Node n = resolve(path);
                if (!user.isRoot() && !user.equals(n.owner)) throw new FsException(Err.EPERM, n.path());
                n.mode = new Mode(bits);
            } finally { rw.writeLock().unlock(); }
        }

        // ---------- removing, moving, copying

        /** rm: a non-empty directory needs recursive = true. All checks run before anything is removed. */
        void rm(String path, boolean recursive) {
            rw.writeLock().lock();
            try {
                Node n = resolve(path);
                if (n == root) throw new FsException(Err.EINVAL, "refusing to remove /");
                need(n.parent, 'w');
                if (n instanceof Directory d && !d.isEmpty()) {
                    if (!recursive) throw new FsException(Err.ENOTEMPTY, d.path());
                    checkTree(d);
                }
                n.parent.detach(n);
            } finally { rw.writeLock().unlock(); }
        }
        private void checkTree(Directory d) {      // emptying a directory needs w and x on it
            need(d, 'w'); need(d, 'x');
            for (Node c : d.list()) if (c instanceof Directory cd && !cd.isEmpty()) checkTree(cd);
        }

        /** mv: into an existing directory (same name), or to a new name. Never into its own subtree. */
        void mv(String from, String to) {
            rw.writeLock().lock();
            try {
                Node n = resolve(from);
                if (n == root) throw new FsException(Err.EINVAL, "cannot move /");
                Place p = target(to, n);
                if (p.dir.isInside(n instanceof Directory d ? d : null))
                    throw new FsException(Err.EINVAL, "cannot move " + n.path() + " into itself, " + p.dir.path());
                Node there = p.dir.child(p.name);
                if (there == n) return;                       // mv a a: nothing to do
                if (there != null) throw new FsException(Err.EEXIST, there.path());
                need(n.parent, 'w');
                need(p.dir, 'w');
                n.parent.detach(n);
                n.name = p.name;
                p.dir.attach(n);
            } finally { rw.writeLock().unlock(); }
        }

        /** cp: a deep copy. The new nodes belong to the user who copies. */
        void cp(String from, String to) {
            rw.writeLock().lock();
            try {
                Node n = resolve(from);
                Place p = target(to, n);
                if (n instanceof Directory d && p.dir.isInside(d))
                    throw new FsException(Err.EINVAL, "cannot copy " + n.path() + " into itself, " + p.dir.path());
                if (p.dir.child(p.name) != null) throw new FsException(Err.EEXIST, p.dir.child(p.name).path());
                checkReadable(n);
                need(p.dir, 'w');
                Node c = n.copy(user);
                c.name = p.name;
                p.dir.attach(c);
            } finally { rw.writeLock().unlock(); }
        }
        private void checkReadable(Node n) {
            need(n, 'r');
            if (n instanceof Directory d) { need(d, 'x'); for (Node c : d.list()) checkReadable(c); }
        }
        /** Where mv/cp put things: inside `to` if it is an existing directory, else at `to` itself. */
        private Place target(String to, Node moving) {
            Node existing;
            try { existing = resolve(to); } catch (FsException e) { if (e.err != Err.ENOENT) throw e; existing = null; }
            if (existing instanceof Directory d && existing != moving) return new Place(d, moving.name);
            return place(to);
        }

        // ---------- search

        /** Visits the tree under `path`, depth-first (a stack) or breadth-first (a queue), and keeps the
         *  paths that pass the test. Directories this user cannot read are skipped, not fatal. */
        List<String> find(String path, Predicate<Node> test, Order order) {
            rw.readLock().lock();
            try {
                List<String> out = new ArrayList<>();
                Deque<Node> todo = new ArrayDeque<>();
                todo.add(resolve(path));
                while (!todo.isEmpty()) {
                    Node n = order == Order.DFS ? todo.pollLast() : todo.pollFirst();
                    if (test.test(n)) out.add(n.path());
                    if (n instanceof Directory d && d.mode.allows(user, d.owner, 'r') && d.mode.allows(user, d.owner, 'x')) {
                        List<Node> kids = d.list();
                        if (order == Order.DFS) Collections.reverse(kids);   // so a-to-z comes off the stack first
                        todo.addAll(kids);
                    }
                }
                return out;
            } finally { rw.readLock().unlock(); }
        }

        /** The tree as text, like the `tree` command. */
        String tree(String path) {
            rw.readLock().lock();
            try {
                StringBuilder sb = new StringBuilder();
                draw(resolve(path), "", sb);
                return sb.toString();
            } finally { rw.readLock().unlock(); }
        }
        private void draw(Node n, String indent, StringBuilder sb) {
            sb.append(indent).append(n.parent == null ? "/" : n.name).append(n instanceof Directory ? (n.parent == null ? "" : "/") : "")
              .append(" (").append(n.size()).append(")\n");
            if (n instanceof Directory d) for (Node c : d.list()) draw(c, indent + "  ", sb);
        }
    }

    // ---------------------------------------------------------------- search predicates (specifications)

    static final class Find {
        static Predicate<Node> isFile() { return n -> n instanceof File; }
        static Predicate<Node> name(String glob) {         // * any run of characters, ? one character
            Pattern p = Pattern.compile(glob.replace(".", "\\.").replace("*", ".*").replace("?", "."));
            return n -> p.matcher(n.name).matches();
        }
        static Predicate<Node> extension(String ext) { return n -> n instanceof File && n.name.endsWith("." + ext); }
        static Predicate<Node> largerThan(long bytes) { return n -> n instanceof File && n.size() > bytes; }
    }

    /** Java 21 alternative to a visitor: Node is sealed, so this switch must cover File and Directory. */
    static String describe(Node n) {
        return switch (n) {
            case File f -> "file " + f.name + ", " + f.size() + " bytes";
            case Directory d -> "directory " + (d.parent == null ? "/" : d.name) + ", " + d.list().size() + " entries";
        };
    }

    // ---------------------------------------------------------------- the per-directory alternative

    /** Locks two directories in id order, so two moves in opposite directions cannot wait for each other. */
    static final class OrderedLocks {
        private final Map<Long, ReentrantLock> locks = new HashMap<>();
        private synchronized ReentrantLock of(Directory d) { return locks.computeIfAbsent(d.id, x -> new ReentrantLock()); }
        void withBoth(Directory a, Directory b, Runnable r) {
            Directory first = a.id <= b.id ? a : b, second = first == a ? b : a;
            ReentrantLock l1 = of(first), l2 = of(second);
            l1.lock();
            try {
                l2.lock();
                try { r.run(); } finally { l2.unlock(); }
            } finally { l1.unlock(); }
        }
    }

    // ================================================================ checks

    static Err err(Runnable r) {
        try { r.run(); } catch (FsException e) { return e.err; }
        throw new AssertionError("expected a refusal");
    }
    static void sizesAgree(FileSystem fs) {
        walkDirs(fs.root, d -> { assert d.size() == d.cachedSize() : d.path() + " computed " + d.size() + " cached " + d.cachedSize(); });
    }
    static void walkDirs(Directory d, java.util.function.Consumer<Directory> f) {
        f.accept(d);
        for (Node c : d.list()) if (c instanceof Directory cd) walkDirs(cd, f);
    }

    /** The sample tree used on the page. */
    static FileSystem sample(User asha, User ben) {
        FileSystem fs = new FileSystem();
        Session r = fs.session(ROOT);
        r.mkdir("/home");
        r.mkdir("/tmp");
        r.chmod("/tmp", "rwxrwx");
        r.chmod("/home", "rwxrwx");                  // let asha make her own home directory, then close /home again
        Session a = fs.session(asha);
        a.mkdir("/home/asha");
        r.chmod("/home", "rwxr-x");
        a.mkdirs("/home/asha/docs");
        a.write("/home/asha/docs/cv.txt", "x".repeat(1200));
        a.write("/home/asha/docs/notes.txt", "x".repeat(300));
        a.mkdirs("/home/asha/photos");
        a.write("/home/asha/photos/cat.jpg", "x".repeat(4000));
        a.mkdir("/home/asha/private");
        a.write("/home/asha/private/diary.txt", "x".repeat(800));
        a.chmod("/home/asha/private", "rwx---");
        return fs;
    }

    static void paths() {
        User asha = new User("asha"), ben = new User("ben");
        FileSystem fs = sample(asha, ben);
        Session a = fs.session(asha);
        assert a.pwd().equals("/");
        assert a.resolve("/home/asha/docs/cv.txt").path().equals("/home/asha/docs/cv.txt");
        assert a.resolve("//home///asha/./docs/").path().equals("/home/asha/docs");            // repeated slashes, "."
        assert a.resolve("/home/asha/docs/../photos/cat.jpg").path().equals("/home/asha/photos/cat.jpg");
        assert a.resolve("/..").path().equals("/") && a.resolve("/../../home").path().equals("/home");   // root's parent is root
        a.cd("/home/asha/docs");
        assert a.pwd().equals("/home/asha/docs");
        assert a.resolve("notes.txt").path().equals("/home/asha/docs/notes.txt");                 // relative
        assert a.resolve("../photos").path().equals("/home/asha/photos");
        assert a.resolve(".").path().equals("/home/asha/docs");
        assert err(() -> a.resolve("nope.txt")) == Err.ENOENT;
        assert err(() -> a.resolve("cv.txt/x")) == Err.ENOTDIR;                                    // a file in the middle
        assert err(() -> a.resolve("cv.txt/..")) == Err.ENOTDIR;
        assert err(() -> a.resolve("")) == Err.ENOENT;
        System.out.println("paths: absolute, relative, \".\", \"..\", repeated slashes, the root's parent, ENOENT and ENOTDIR: OK");
    }

    static void operations() {
        User asha = new User("asha"), ben = new User("ben");
        FileSystem fs = sample(asha, ben);
        Session a = fs.session(asha);
        assert a.ls("/home/asha").equals(List.of("docs/", "photos/", "private/"));
        assert a.ls("/home/asha/docs").equals(List.of("cv.txt", "notes.txt"));                    // sorted
        assert a.ls("/home/asha/docs/cv.txt").equals(List.of("cv.txt"));

        // mkdir and mkdir -p
        a.mkdir("/home/asha/music");
        assert err(() -> a.mkdir("/home/asha/music")) == Err.EEXIST;
        assert err(() -> a.mkdir("/home/asha/a/b")) == Err.ENOENT;
        Directory deep = a.mkdirs("/home/asha/a/b/c");
        assert deep.path().equals("/home/asha/a/b/c") && a.mkdirs("/home/asha/a/b/c") == deep;     // -p is idempotent
        assert err(() -> a.mkdirs("/home/asha/docs/cv.txt/x")) == Err.ENOTDIR;
        assert err(() -> a.mkdir("/")) == Err.EEXIST;

        // write, append, read
        a.write("/home/asha/todo.txt", "milk");
        a.append("/home/asha/todo.txt", ", eggs");
        assert a.read("/home/asha/todo.txt").equals("milk, eggs");
        a.write("/home/asha/todo.txt", "bread");
        assert a.read("/home/asha/todo.txt").equals("bread");
        assert err(() -> a.write("/home/asha/docs", "oops")) == Err.EISDIR;                      // a directory takes no text
        assert err(() -> a.read("/home/asha/docs")) == Err.EISDIR;
        assert err(() -> a.write("/home/asha/none/x.txt", "x")) == Err.ENOENT;

        // rm
        assert err(() -> a.rm("/home/asha/a", false)) == Err.ENOTEMPTY;
        a.rm("/home/asha/a", true);
        assert err(() -> a.resolve("/home/asha/a")) == Err.ENOENT;
        a.rm("/home/asha/music", false);                                                          // empty: fine
        assert err(() -> fs.session(ROOT).rm("/", true)) == Err.EINVAL;

        // mv: rename, into a directory, never into its own subtree
        a.mkdirs("/home/asha/docs/old");
        a.mv("/home/asha/docs/notes.txt", "/home/asha/docs/notes-2025.txt");                     // rename
        a.mv("/home/asha/docs/notes-2025.txt", "/home/asha/docs/old");                           // into a dir
        assert a.read("/home/asha/docs/old/notes-2025.txt").length() == 300;
        assert err(() -> a.mv("/home/asha/docs", "/home/asha/docs/old")) == Err.EINVAL;           // its own subtree
        assert err(() -> a.mv("/home/asha/docs", "/home/asha/docs/old/docs2")) == Err.EINVAL;
        a.mv("/home/asha/docs", "/home/asha/docs");                                               // onto itself: nothing
        a.write("/home/asha/docs/a.txt", "a");
        a.write("/home/asha/docs/b.txt", "b");
        assert err(() -> a.mv("/home/asha/docs/a.txt", "/home/asha/docs/b.txt")) == Err.EEXIST;
        a.mv("/home/asha/docs/a.txt", "/home/asha/docs/a.txt");                                   // same place: nothing

        // cwd and moves: the working directory follows the directory it points at
        a.cd("/home/asha/docs/old");
        a.mv("/home/asha/docs/old", "/home/asha/archive");
        assert a.pwd().equals("/home/asha/archive") && a.read("notes-2025.txt").length() == 300;
        a.rm("/home/asha/archive", true);
        assert err(() -> a.read("notes-2025.txt")) == Err.ENOENT;                                // the working directory is gone
        a.cd("/home/asha");

        // cp: deep copy, so changing the copy leaves the original alone
        a.cp("/home/asha/docs", "/home/asha/docs-backup");
        a.append("/home/asha/docs-backup/cv.txt", "!");
        assert a.read("/home/asha/docs/cv.txt").length() == 1200 && a.read("/home/asha/docs-backup/cv.txt").length() == 1201;
        assert err(() -> a.cp("/home/asha/docs", "/home/asha/docs/inner")) == Err.EINVAL;
        assert describe(a.resolve("/home/asha/docs")).equals("directory docs, 3 entries");
        sizesAgree(fs);
        System.out.println("operations: mkdir, mkdir -p, write, append, read, sorted ls, rm (-r), mv and rename, cp deep copy; "
            + "EEXIST, ENOENT, ENOTDIR, EISDIR, ENOTEMPTY, EINVAL (move into own subtree) refused: OK");
    }

    static void permissions() {
        User asha = new User("asha"), ben = new User("ben");
        FileSystem fs = sample(asha, ben);
        Session b = fs.session(ben), a = fs.session(asha);
        assert b.read("/home/asha/docs/cv.txt").length() == 1200;                                  // others may read
        assert err(() -> b.write("/home/asha/docs/cv.txt", "hacked")) == Err.EACCES;               // rw-r--: no w for others
        assert err(() -> b.read("/home/asha/private/diary.txt")) == Err.EACCES;                    // no x on private
        assert err(() -> b.ls("/home/asha/private")) == Err.EACCES;
        assert err(() -> b.mkdir("/home/asha/docs/ben")) == Err.EACCES;                            // rwxr-x: no w for others
        assert err(() -> b.rm("/home/asha/docs/cv.txt", false)) == Err.EACCES;
        assert err(() -> b.chmod("/home/asha/docs", "rwxrwx")) == Err.EPERM;
        b.mkdir("/tmp/ben");                                                                       // /tmp is rwxrwx
        assert a.read("/home/asha/private/diary.txt").length() == 800;
        // x without r on a directory: you can pass through it to a name you know, but not list it
        a.chmod("/home/asha/docs", "rwx--x");
        assert b.read("/home/asha/docs/cv.txt").length() == 1200;
        assert err(() -> b.ls("/home/asha/docs")) == Err.EACCES;
        // find skips what it cannot read instead of failing
        List<String> seen = b.find("/home/asha", Find.isFile(), Order.DFS);
        assert seen.equals(List.of("/home/asha/photos/cat.jpg")) : seen;
        System.out.println("permissions: x on every directory passed, r to list or read, w to change; owner and others; "
            + "find skips unreadable directories: OK");
    }

    static void sizesAndFind() {
        User asha = new User("asha"), ben = new User("ben");
        FileSystem fs = sample(asha, ben);
        Session a = fs.session(asha);
        assert a.du("/home/asha/docs") == 1500 && a.du("/home/asha") == 6300 && a.du("/") == 6300;
        assert fs.root.cachedSize() == 6300;
        a.append("/home/asha/docs/notes.txt", "x".repeat(200));
        assert a.du("/home/asha") == 6500 && fs.root.cachedSize() == 6500;
        sizesAgree(fs);
        List<String> dfs = a.find("/home/asha", n -> true, Order.DFS);
        List<String> bfs = a.find("/home/asha", n -> true, Order.BFS);
        assert dfs.equals(List.of("/home/asha", "/home/asha/docs", "/home/asha/docs/cv.txt", "/home/asha/docs/notes.txt",
            "/home/asha/photos", "/home/asha/photos/cat.jpg", "/home/asha/private", "/home/asha/private/diary.txt")) : dfs;
        assert bfs.equals(List.of("/home/asha", "/home/asha/docs", "/home/asha/photos", "/home/asha/private",
            "/home/asha/docs/cv.txt", "/home/asha/docs/notes.txt", "/home/asha/photos/cat.jpg", "/home/asha/private/diary.txt")) : bfs;
        assert a.find("/", Find.extension("txt"), Order.DFS).size() == 3;
        assert a.find("/", Find.extension("txt").and(Find.largerThan(1000)), Order.DFS).equals(List.of("/home/asha/docs/cv.txt"));
        assert a.find("/", Find.name("*.jpg").or(Find.name("diary.*")), Order.BFS).size() == 2;
        assert a.find("/", Find.isFile().and(Find.name("c?t.*")), Order.DFS).equals(List.of("/home/asha/photos/cat.jpg"));
        System.out.println("sizes: computed walk and cached counter agree after every change (/home/asha = "
            + a.du("/home/asha") + "); find: DFS and BFS orders, name, extension and size tests combined: OK");
        System.out.print(a.tree("/home"));
    }

    // ---------------------------------------------------------------- real threads

    static void threads() throws Exception {
        User u = ROOT;                // permissions are checked above; these tests are about locking
        int THREADS = 8;
        List<Throwable> failed = Collections.synchronizedList(new ArrayList<>());
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> { failed.add(e); e.printStackTrace(); });  // a thread's failure fails main

        // 1. eight threads mkdir the same path at the same instant: exactly one wins, the rest get EEXIST
        for (int round = 0; round < 200; round++) {
            FileSystem fs = new FileSystem();
            CyclicBarrier go = new CyclicBarrier(THREADS);
            AtomicInteger made = new AtomicInteger(), exists = new AtomicInteger();
            List<Thread> ts = new ArrayList<>();
            for (int t = 0; t < THREADS; t++) ts.add(Thread.ofPlatform().start(() -> {
                Session s = fs.session(u);
                try { go.await(); } catch (Exception e) { throw new RuntimeException(e); }
                try { s.mkdir("/race"); made.incrementAndGet(); }
                catch (FsException e) { if (e.err == Err.EEXIST) exists.incrementAndGet(); }
                s.mkdirs("/deep/a/b/c");                                    // -p: every thread succeeds
            }));
            for (Thread t : ts) t.join();
            assert made.get() == 1 && exists.get() == THREADS - 1 : made + " " + exists;
            assert fs.session(u).ls("/deep").equals(List.of("a/")) && fs.session(u).ls("/deep/a/b").equals(List.of("c/"));
        }
        System.out.println("threads: 200 rounds of 8 threads doing mkdir /race at once: exactly one created, 7 EEXIST; mkdir -p by all: one chain: OK");

        // 2. moves across directories in opposite directions, appends through handles, and readers, all at once
        FileSystem fs = new FileSystem();
        Session setup = fs.session(u);
        setup.mkdirs("/x/a"); setup.mkdirs("/y/b"); setup.mkdirs("/m/one/logs");
        setup.mkdir("/m/two");
        setup.write("/m/one/logs/app.log", "");
        Handle h = setup.open("/m/one/logs/app.log");
        int MOVES = 2000, APPENDS = 500, WRITERS = 4;
        AtomicInteger readerRuns = new AtomicInteger();
        CyclicBarrier go = new CyclicBarrier(3 + WRITERS + 1);
        List<Thread> ts = new ArrayList<>();
        ts.add(Thread.ofPlatform().start(() -> {                 // a goes x -> y -> x ...
            Session s = fs.session(u); await(go);
            for (int i = 0; i < MOVES; i++) { if (i % 2 == 0) s.mv("/x/a", "/y/a"); else s.mv("/y/a", "/x/a"); }
        }));
        ts.add(Thread.ofPlatform().start(() -> {                 // b goes y -> x -> y ...: the opposite direction
            Session s = fs.session(u); await(go);
            for (int i = 0; i < MOVES; i++) { if (i % 2 == 0) s.mv("/y/b", "/x/b"); else s.mv("/x/b", "/y/b"); }
        }));
        ts.add(Thread.ofPlatform().start(() -> {                 // the directory holding the log keeps moving
            Session s = fs.session(u); await(go);
            for (int i = 0; i < MOVES; i++) { if (i % 2 == 0) s.mv("/m/one/logs", "/m/two"); else s.mv("/m/two/logs", "/m/one"); }
        }));
        for (int w = 0; w < WRITERS; w++) ts.add(Thread.ofPlatform().start(() -> {
            await(go);
            for (int i = 0; i < APPENDS; i++) h.append("z");    // a handle, not a path: moves cannot break it
        }));
        ts.add(Thread.ofPlatform().start(() -> {                 // a reader sees a and b exactly once each, every time
            Session s = fs.session(u); await(go);
            for (int i = 0; i < 400; i++) {
                List<String> found = s.find("/", n -> n.name.equals("a") || n.name.equals("b"), Order.BFS);
                assert found.size() == 2 : found;
                readerRuns.incrementAndGet();
            }
        }));
        for (Thread t : ts) { t.join(TimeUnit.SECONDS.toMillis(60)); assert !t.isAlive() : "a thread is stuck: deadlock?"; }
        Session s = fs.session(u);
        assert s.ls("/x").equals(List.of("a/")) && s.ls("/y").equals(List.of("b/"));        // even number of moves
        assert s.read("/m/one/logs/app.log").length() == WRITERS * APPENDS;
        assert readerRuns.get() == 400;
        sizesAgree(fs);
        System.out.println("threads: " + MOVES + " moves each way across /x and /y, " + MOVES + " moves of the log's directory, "
            + WRITERS + " x " + APPENDS + " appends through a handle, 400 searches during it: no deadlock, nothing lost, sizes agree: OK");

        // 3. the per-directory alternative: two directory locks taken in id order, opposite directions, no deadlock
        FileSystem fs2 = new FileSystem();
        Session s2 = fs2.session(u);
        Directory dx = s2.mkdir("/x"), dy = s2.mkdir("/y");
        OrderedLocks locks = new OrderedLocks();
        long[] moved = new long[1];
        CyclicBarrier go2 = new CyclicBarrier(2);
        Thread t1 = Thread.ofPlatform().start(() -> { await(go2); for (int i = 0; i < 20000; i++) locks.withBoth(dx, dy, () -> moved[0]++); });
        Thread t2 = Thread.ofPlatform().start(() -> { await(go2); for (int i = 0; i < 20000; i++) locks.withBoth(dy, dx, () -> moved[0]++); });
        t1.join(30000); t2.join(30000);
        assert !t1.isAlive() && !t2.isAlive() : "deadlock";
        assert moved[0] == 40000;                                // both locks held, so the plain counter is exact
        assert failed.isEmpty() : failed;
        System.out.println("threads: per-directory locks taken in id order, 2 threads x 20000 opposite moves: no deadlock: OK");
    }
    static void await(CyclicBarrier b) { try { b.await(); } catch (Exception e) { throw new RuntimeException(e); } }

    public static void main(String[] args) throws Exception {
        boolean ea = false;
        assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        paths();
        operations();
        permissions();
        sizesAndFind();
        threads();
        System.out.println("FileSystem: OK");
    }
}
