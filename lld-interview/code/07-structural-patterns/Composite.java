import java.util.ArrayList;
import java.util.List;

/* Page 07 · Structural patterns: composite.
   A folder holds files and other folders. Callers want size(), and they should not care
   whether they hold one file or a whole tree.
   Before        size and count written outside the classes, each with its own
                 "is it a file or a folder?" check and its own recursion.
   Composite     FsNode is the one interface. FileNode is a leaf; Folder is a composite that
                 holds FsNodes and answers size() by asking each child.
   Pricing       the same shape for a shop: an Item has a price; a Bundle holds items and
                 bundles and takes a discount off the sum of its parts.
   Java 21       a sealed interface plus a switch is the other way to write it; the page
                 explains when that is the better choice.
   main() asserts each claim the page makes. */
public class Composite {

    /* ---------------- before: the caller tells files and folders apart ---------------- */
    static final class OldFile { final String name; final long bytes; OldFile(String n, long b) { name = n; bytes = b; } }

    static final class OldFolder {
        final String name;
        final List<OldFile> files = new ArrayList<>();
        final List<OldFolder> folders = new ArrayList<>();
        OldFolder(String n) { name = n; }
    }

    static long sizeBefore(OldFolder f) {
        long total = 0;
        for (OldFile file : f.files) total += file.bytes;
        for (OldFolder sub : f.folders) total += sizeBefore(sub);
        return total;
    }

    static int countBefore(OldFolder f) {                     // the same walk, written again
        int n = f.files.size();
        for (OldFolder sub : f.folders) n += countBefore(sub);
        return n;
    }

    /* ---------------- composite: one interface for a leaf and a group ---------------- */
    interface FsNode {
        String name();
        long size();
        int fileCount();
        default String render(String indent) { return indent + name() + " (" + size() + ")"; }
    }

    record FileNode(String name, long bytes) implements FsNode {
        public long size() { return bytes; }
        public int fileCount() { return 1; }
    }

    static final class Folder implements FsNode {
        private final String name;
        private final List<FsNode> children = new ArrayList<>();

        Folder(String name) { this.name = name; }

        Folder add(FsNode child) {
            if (child == this) throw new IllegalArgumentException("a folder cannot hold itself");
            children.add(child);
            return this;
        }

        public String name() { return name + "/"; }

        public long size() {
            long total = 0;
            for (FsNode c : children) total += c.size();      // a file answers; a folder recurses
            return total;
        }

        public int fileCount() {
            int n = 0;
            for (FsNode c : children) n += c.fileCount();
            return n;
        }

        @Override
        public String render(String indent) {
            StringBuilder sb = new StringBuilder(FsNode.super.render(indent));
            for (FsNode c : children) sb.append('\n').append(c.render(indent + "  "));
            return sb.toString();
        }
    }

    /* The client: it never asks whether a node is a file or a folder. */
    static final class DiskUsage {
        String report(FsNode node) { return node.name() + " uses " + node.size() + " bytes"; }
    }

    /* ---------------- the same shape for prices ---------------- */
    interface Priced {
        long price();                                         // paise
    }

    record Item(String name, long price) implements Priced {}

    record Bundle(String name, int discountPercent, List<Priced> parts) implements Priced {
        public long price() {
            long sum = 0;
            for (Priced p : parts) sum += p.price();
            return sum * (100 - discountPercent) / 100;
        }
    }

    /* ---------------- Java 21 alternative: sealed types + a switch ---------------- */
    sealed interface Node permits Leaf, Dir {}
    record Leaf(long bytes) implements Node {}
    record Dir(List<Node> kids) implements Node {}

    static long sizeOf(Node n) {
        return switch (n) {
            case Leaf l -> l.bytes();
            case Dir d -> d.kids().stream().mapToLong(Composite::sizeOf).sum();
        };
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before
        OldFolder home = new OldFolder("home");
        home.files.add(new OldFile("notes.txt", 3));
        OldFolder photos = new OldFolder("photos");
        photos.files.add(new OldFile("a.jpg", 5));
        photos.files.add(new OldFile("b.jpg", 7));
        home.folders.add(photos);
        assert sizeBefore(home) == 15 && countBefore(home) == 3;

        // composite: the same tree
        Folder root = new Folder("home")
                .add(new FileNode("notes.txt", 3))
                .add(new Folder("photos").add(new FileNode("a.jpg", 5)).add(new FileNode("b.jpg", 7)))
                .add(new Folder("empty"));
        assert root.size() == 15;
        assert root.fileCount() == 3;

        // the caller treats one file and a whole tree the same way
        List<FsNode> selection = List.of(new FileNode("cv.pdf", 2), root);
        long selected = 0;
        for (FsNode n : selection) selected += n.size();
        assert selected == 17;
        DiskUsage du = new DiskUsage();
        assert du.report(root).equals("home/ uses 15 bytes");
        assert du.report(new FileNode("cv.pdf", 2)).equals("cv.pdf uses 2 bytes");

        assert root.render("").equals("""
                home/ (15)
                  notes.txt (3)
                  photos/ (12)
                    a.jpg (5)
                    b.jpg (7)
                  empty/ (0)""");

        boolean refused = false;
        try { root.add(root); } catch (IllegalArgumentException e) { refused = true; }
        assert refused;

        // pricing bundles: a bundle can hold bundles
        Item tea = new Item("tea", 25_000), mug = new Item("mug", 40_000), spoon = new Item("spoon", 5_000);
        Bundle teaSet = new Bundle("tea set", 10, List.of(tea, mug));                 // 65,000 less 10%
        Bundle gift = new Bundle("gift box", 20, List.of(teaSet, spoon));            // (58,500 + 5,000) less 20%
        assert teaSet.price() == 58_500;
        assert gift.price() == 50_800;

        // Java 21 sealed + switch
        Node tree = new Dir(List.of(new Leaf(3), new Dir(List.of(new Leaf(5), new Leaf(7)))));
        assert sizeOf(tree) == 15;

        System.out.println(root.render(""));
        System.out.println("gift box price: " + gift.price() + " paise");
        System.out.println("Composite: OK");
    }
}
