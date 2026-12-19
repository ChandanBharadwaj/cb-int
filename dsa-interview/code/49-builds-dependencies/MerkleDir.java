import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

/**
 * Merkle hashing of a directory tree, in the style of Git objects:
 *   blob hash = H("blob " + size + "\0" + bytes)
 *   tree hash = H("tree " + size + "\0" + sorted lines "kind hash name")
 * Equal content gives equal hashes anywhere; one changed file changes only the hashes on its path to the root.
 * (Git itself uses a binary tree format and SHA-1 or SHA-256; the structure is the same.)
 */
public class MerkleDir {
    sealed interface Node permits File, Dir {}
    record File(String content) implements Node {}
    record Dir(SortedMap<String, Node> kids) implements Node {
        Dir() { this(new TreeMap<>()); }
        Dir put(String name, Node n) { kids.put(name, n); return this; }
    }

    static String sha256(String s) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    /** Hashes every node; fills path -> hash for each file and folder. */
    static String hash(Node n, String path, Map<String, String> out) {
        String h;
        if (n instanceof File f) {
            h = sha256("blob " + f.content().length() + "\0" + f.content());
        } else {
            StringBuilder listing = new StringBuilder();
            for (var e : ((Dir) n).kids().entrySet()) {           // TreeMap: sorted by name, so order is canonical
                String kind = e.getValue() instanceof Dir ? "tree" : "blob";
                listing.append(kind).append(' ').append(hash(e.getValue(), path + "/" + e.getKey(), out))
                       .append(' ').append(e.getKey()).append('\n');
            }
            h = sha256("tree " + listing.length() + "\0" + listing);
        }
        out.put(path, h);
        return h;
    }

    static Dir project(String user) {
        return new Dir()
            .put("pom.xml", new File("<project>spring-boot</project>"))
            .put("src", new Dir()
                .put("main", new Dir().put("App.java", new File("class App {}")).put("User.java", new File(user)))
                .put("test", new Dir().put("UserTest.java", new File("class UserTest {}"))));
    }

    static Set<String> changed(Map<String, String> a, Map<String, String> b) {
        Set<String> out = new TreeSet<>();
        for (String p : b.keySet()) if (!b.get(p).equals(a.get(p))) out.add(p);
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Map<String, String> v1 = new HashMap<>(), v2 = new HashMap<>(), again = new HashMap<>();
        String r1 = hash(project("record User(long id) {}"), "", v1);
        String r2 = hash(project("record User(long id, String name) {}"), "", v2);
        String r3 = hash(project("record User(long id) {}"), "", again);
        assert r1.equals(r3) && !r1.equals(r2);                                  // deterministic, content-sensitive
        // One edited file changes exactly the hashes on its path: the file, main, src and the root.
        assert changed(v1, v2).equals(Set.of("/src/main/User.java", "/src/main", "/src", ""));

        // Insertion order does not matter: entries are sorted before hashing.
        Dir a = new Dir().put("b.txt", new File("B")).put("a.txt", new File("A"));
        Dir b = new Dir().put("a.txt", new File("A")).put("b.txt", new File("B"));
        assert hash(a, "", new HashMap<>()).equals(hash(b, "", new HashMap<>()));

        // A rename keeps the blob hash (same bytes) but changes the folder that lists the name.
        Map<String, String> ren = new HashMap<>();
        Dir renamed = new Dir().put("c.txt", new File("B")).put("a.txt", new File("A"));
        hash(renamed, "", ren);
        Map<String, String> orig = new HashMap<>();
        hash(a, "", orig);
        assert ren.get("/c.txt").equals(orig.get("/b.txt")) && !ren.get("").equals(orig.get(""));

        // Identical files share one blob: a content-addressed store keeps it once.
        Set<String> blobs = new HashSet<>();
        Map<String, String> dup = new HashMap<>();
        hash(new Dir().put("x", new File("same")).put("y", new File("same")), "", dup);
        blobs.add(dup.get("/x")); blobs.add(dup.get("/y"));
        assert blobs.size() == 1;

        // Git's blob format: "blob 0\0" for an empty file, here with SHA-256 instead of Git's default SHA-1.
        assert hash(new File(""), "", new HashMap<>()).equals(sha256("blob 0\0"));
        System.out.println("MerkleDir: OK (path-only changes, canonical order, renames, deduplication)");
    }
}
