import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.function.Function;

/**
 * An incremental build engine in two flavours:
 *  - make: a task reruns when any input file is newer than its output (modification times only);
 *  - content hashes: a task's key is the hash of its name and its inputs' bytes; a key already in the
 *    action cache means the stored output is reused. Because outputs are hashed too, a rebuilt task that
 *    produces identical bytes stops the change from spreading ("early cutoff").
 */
public class IncrementalBuild {
    record Task(String name, List<String> inputs, Function<List<String>, String> action) {}

    final Map<String, String> files = new HashMap<>();      // source path -> content
    final Map<String, Long> mtime = new HashMap<>();        // source or output -> modification time
    final Map<String, String> outputs = new HashMap<>();    // task -> current output content
    final Map<String, String> actionCache = new HashMap<>(); // key -> output (shareable: a remote cache)
    final List<Task> tasks = new ArrayList<>();             // already in topological order
    long clock = 0;

    void write(String path, String content) { files.put(path, content); mtime.put(path, ++clock); }
    void touch(String path) { mtime.put(path, ++clock); }
    String read(String in) { return files.containsKey(in) ? files.get(in) : outputs.get(in); }

    /** make: returns the names of the tasks that ran. */
    List<String> buildByTime() {
        List<String> ran = new ArrayList<>();
        for (Task t : tasks) {
            Long out = mtime.get(t.name());
            boolean stale = out == null || t.inputs().stream().anyMatch(in -> mtime.getOrDefault(in, 0L) > out);
            if (!stale) continue;
            outputs.put(t.name(), t.action().apply(t.inputs().stream().map(this::read).toList()));
            mtime.put(t.name(), ++clock);                         // a new file, so a new time
            ran.add(t.name());
        }
        return ran;
    }

    /** Content hashes with an action cache: returns the names of the tasks that ran. */
    List<String> buildByHash() {
        List<String> ran = new ArrayList<>();
        for (Task t : tasks) {
            StringBuilder key = new StringBuilder(t.name());
            for (String in : t.inputs()) key.append('|').append(in).append('=').append(sha256(read(in)));
            String k = sha256(key.toString());
            String cached = actionCache.get(k);
            if (cached == null) {
                cached = t.action().apply(t.inputs().stream().map(this::read).toList());
                actionCache.put(k, cached);
                ran.add(t.name());
            }
            outputs.put(t.name(), cached);
        }
        return ran;
    }

    static String sha256(String s) {
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(d);
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    /** A "compiler" that ignores // comments, so a comment edit gives identical output. */
    static String compile(List<String> srcs) {
        StringBuilder out = new StringBuilder("classes:");
        for (String s : srcs) out.append(s.replaceAll("//[^\\n]*", "").strip()).append(';');
        return out.toString();
    }

    static IncrementalBuild project() {
        IncrementalBuild b = new IncrementalBuild();
        b.write("User.java", "record User(long id) {} // v1");
        b.write("Svc.java", "class Svc {}");
        b.write("Web.java", "class Web {}");
        b.tasks.add(new Task("compileCore", List.of("User.java", "Svc.java"), IncrementalBuild::compile));
        b.tasks.add(new Task("jarCore", List.of("compileCore"), in -> "jar:" + in.get(0)));
        b.tasks.add(new Task("testCore", List.of("compileCore"), in -> "tests passed for " + sha256(in.get(0))));
        b.tasks.add(new Task("compileWeb", List.of("Web.java", "jarCore"), IncrementalBuild::compile));
        b.tasks.add(new Task("bootJar", List.of("compileWeb", "jarCore"), in -> "boot:" + String.join("+", in)));
        return b;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        List<String> all = List.of("compileCore", "jarCore", "testCore", "compileWeb", "bootJar");

        IncrementalBuild make = project(), hash = project();
        assert make.buildByTime().equals(all) && hash.buildByHash().equals(all);   // first build: everything
        assert make.buildByTime().isEmpty() && hash.buildByHash().isEmpty();       // nothing changed

        // Comment-only edit: make reruns everything downstream; hashes rerun only the compile.
        make.write("User.java", "record User(long id) {} // v2");
        hash.write("User.java", "record User(long id) {} // v2");
        assert make.buildByTime().equals(all);
        assert hash.buildByHash().equals(List.of("compileCore"));

        // Saving a file without changing it: make rebuilds, hashes do nothing.
        make.touch("Web.java"); hash.touch("Web.java");
        assert make.buildByTime().equals(List.of("compileWeb", "bootJar"));
        assert hash.buildByHash().isEmpty();

        // A real change runs the whole chain under both rules.
        make.write("Svc.java", "class Svc { int x; }"); hash.write("Svc.java", "class Svc { int x; }");
        assert make.buildByTime().equals(all) && hash.buildByHash().equals(all);
        String after = hash.outputs.get("bootJar");

        // Reverting is a cache hit: the old keys are still in the action cache.
        hash.write("Svc.java", "class Svc {}");
        assert hash.buildByHash().isEmpty() && !hash.outputs.get("bootJar").equals(after);

        // A fresh checkout on CI with the shared cache runs nothing; make without outputs runs everything.
        IncrementalBuild ci = project();
        ci.actionCache.putAll(hash.actionCache);
        assert ci.buildByHash().isEmpty();                          // the first build's keys are all in the cache
        assert project().buildByTime().equals(all);
        System.out.println("IncrementalBuild: OK (comment edit, touch, real change, revert, shared cache)");
    }
}
