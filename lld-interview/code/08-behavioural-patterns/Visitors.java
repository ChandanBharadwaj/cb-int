import java.io.IOException;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

/* Page 08 · Behavioural patterns: visitor.
   A file tree has two kinds of node, File and Folder (page 07's composite). New operations
   keep arriving: total size, count of files, a printed listing, a search.
   Before        one instanceof chain per operation, outside the classes.
   Visitor       each node has accept(visitor); it calls visitor.visitFile(this) or
                 visitor.visitFolder(this). Two calls pick the method: the node's type picks
                 accept, the visitor's type picks the visit method (double dispatch).
                 A new operation is one new visitor class; no node class is edited.
   Java 21       a sealed interface with records and a switch with type patterns does the
                 same job without accept(); the compiler checks the switch covers every type.
   The trade-off (the expression problem): a visitor makes new operations easy and new node
                 types hard (every visitor gains a method); classes with methods are the reverse.
   JDK           Files.walkFileTree calls a FileVisitor for each file and folder.
   main() asserts each claim the page makes. */
public class Visitors {

    /* ---------------- before: an instanceof chain per operation ---------------- */
    static long sizeBefore(Object node) {
        if (node instanceof VFile f) return f.bytes;
        if (node instanceof VFolder d) { long s = 0; for (Node c : d.children) s += sizeBefore(c); return s; }
        throw new IllegalArgumentException("unknown node " + node);   // a new type fails only at run time
    }

    /* ---------------- classic visitor ---------------- */
    interface Visitor<R> {
        R visitFile(VFile f);
        R visitFolder(VFolder d);
    }

    interface Node {
        <R> R accept(Visitor<R> v);
    }

    static final class VFile implements Node {
        final String name; final long bytes;
        VFile(String name, long bytes) { this.name = name; this.bytes = bytes; }
        public <R> R accept(Visitor<R> v) { return v.visitFile(this); }       // "I am a file"
    }

    static final class VFolder implements Node {
        final String name; final List<Node> children;
        VFolder(String name, Node... children) { this.name = name; this.children = List.of(children); }
        public <R> R accept(Visitor<R> v) { return v.visitFolder(this); }     // "I am a folder"
    }

    static final class SizeVisitor implements Visitor<Long> {
        public Long visitFile(VFile f) { return f.bytes; }
        public Long visitFolder(VFolder d) {
            long s = 0;
            for (Node c : d.children) s += c.accept(this);
            return s;
        }
    }

    static final class CountFiles implements Visitor<Integer> {        // a new operation: one new class
        public Integer visitFile(VFile f) { return 1; }
        public Integer visitFolder(VFolder d) { return d.children.stream().mapToInt(c -> c.accept(this)).sum(); }
    }

    static final class Listing implements Visitor<Void> {
        final List<String> lines = new ArrayList<>();
        private String indent = "";
        public Void visitFile(VFile f) { lines.add(indent + f.name + " (" + f.bytes + ")"); return null; }
        public Void visitFolder(VFolder d) {
            lines.add(indent + d.name + "/");
            String saved = indent; indent += "  ";
            for (Node c : d.children) c.accept(this);
            indent = saved;
            return null;
        }
    }

    /* ---------------- Java 21: sealed types and a pattern-matching switch ---------------- */
    sealed interface Entry permits File, Dir {}
    record File(String name, long bytes) implements Entry {}
    record Dir(String name, List<Entry> children) implements Entry {}

    static long size(Entry e) {
        return switch (e) {                        // no default: the compiler checks every type is covered
            case File f -> f.bytes();
            case Dir d -> d.children().stream().mapToLong(Visitors::size).sum();
        };
    }

    static int countFiles(Entry e) {                // a new operation: one new function
        return switch (e) {
            case File f -> 1;
            case Dir d -> d.children().stream().mapToInt(Visitors::countFiles).sum();
        };
    }

    static long bigFiles(Entry e, long over) {      // a guard in a case label
        return switch (e) {
            case File f when f.bytes() > over -> 1;
            case File f -> 0;
            case Dir d -> d.children().stream().mapToLong(c -> bigFiles(c, over)).sum();
        };
    }

    public static void main(String[] args) throws IOException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Node home = new VFolder("home",
                new VFile("notes.txt", 3),
                new VFolder("photos", new VFile("a.jpg", 400), new VFile("b.jpg", 600)),
                new VFile("todo.md", 7));

        // before
        assert sizeBefore(home) == 1010;
        try { sizeBefore("a string"); assert false; } catch (IllegalArgumentException e) { /* run-time failure */ }

        // visitor: three operations, no change to VFile or VFolder
        assert home.accept(new SizeVisitor()) == 1010;
        assert home.accept(new CountFiles()) == 4;
        Listing ls = new Listing();
        home.accept(ls);
        assert ls.lines.equals(List.of("home/", "  notes.txt (3)", "  photos/", "    a.jpg (400)", "    b.jpg (600)", "  todo.md (7)"));

        // sealed + switch: the same answers without accept()
        Entry tree = new Dir("home", List.of(
                new File("notes.txt", 3),
                new Dir("photos", List.of(new File("a.jpg", 400), new File("b.jpg", 600))),
                new File("todo.md", 7)));
        assert size(tree) == 1010 && countFiles(tree) == 4 && bigFiles(tree, 500) == 1;

        // JDK: Files.walkFileTree with a FileVisitor, on a real temporary folder
        Path root = Files.createTempDirectory("p08-visit");
        try {
            Files.write(root.resolve("notes.txt"), new byte[3]);
            Path photos = Files.createDirectory(root.resolve("photos"));
            Files.write(photos.resolve("a.jpg"), new byte[400]);
            Files.write(photos.resolve("b.jpg"), new byte[600]);
            long[] bytes = { 0 }; int[] dirs = { 0 };
            Files.walkFileTree(root, new SimpleFileVisitor<>() {
                @Override public FileVisitResult visitFile(Path p, BasicFileAttributes a) { bytes[0] += a.size(); return FileVisitResult.CONTINUE; }
                @Override public FileVisitResult preVisitDirectory(Path d, BasicFileAttributes a) { dirs[0]++; return FileVisitResult.CONTINUE; }
            });
            assert bytes[0] == 1003 && dirs[0] == 2;
        } finally {
            try (Stream<Path> s = Files.walk(root)) {
                s.sorted(Comparator.reverseOrder()).forEach(p -> p.toFile().delete());
            }
        }

        System.out.println("visitor: size 1010, 4 files, a listing; File and Folder never edited");
        System.out.println("sealed + switch: size 1010, 4 files, 1 file over 500 bytes");
        System.out.println("Files.walkFileTree: 1003 bytes in 2 folders");
        System.out.println("Visitors: OK");
    }
}
