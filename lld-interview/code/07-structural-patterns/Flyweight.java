import java.util.ArrayList;
import java.util.HashMap;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;

/* Page 07 · Structural patterns: flyweight.
   A map shows 10,000 trees of 3 species. Each species has a name, a colour and a texture
   (an image, 4 KB here). Only the position differs from tree to tree.
   Before        every Tree holds its own copy of the species data: 10,000 textures.
   Flyweight     TreeType holds the shared, unchanging part (intrinsic state) and is made
                 once per species by TreeTypes.of(...). Each Tree keeps only what differs
                 (extrinsic state: x and y) and a reference to its TreeType.
   JDK:          Integer.valueOf caches -128..127; String.intern() returns one shared copy.
   main() asserts each claim the page makes. */
public class Flyweight {

    static final int TEXTURE_BYTES = 4 * 1024;

    /* ---------------- before: species data copied into every tree ---------------- */
    static final class HeavyTree {
        final int x, y;
        final String species, colour;
        final byte[] texture;

        HeavyTree(int x, int y, String species, String colour) {
            this.x = x;
            this.y = y;
            this.species = species;
            this.colour = colour;
            this.texture = new byte[TEXTURE_BYTES];           // loaded again for every tree
        }
    }

    /* ---------------- flyweight: the shared part, immutable ---------------- */
    record TreeType(String species, String colour, byte[] texture) {
        String draw(int x, int y) { return species + "@" + x + "," + y; }   // extrinsic state passed in
    }

    /* The factory that makes sure each species exists once. */
    static final class TreeTypes {
        private final Map<String, TreeType> cache = new HashMap<>();
        int created;

        TreeType of(String species, String colour) {
            return cache.computeIfAbsent(species + "|" + colour, k -> {
                created++;
                return new TreeType(species, colour, new byte[TEXTURE_BYTES]);
            });
        }
    }

    /* Each tree: only what differs, plus a reference to the shared part. */
    record Tree(int x, int y, TreeType type) {
        String draw() { return type.draw(x, y); }
    }

    /* The client: plants trees, asking the factory for the shared part. */
    static final class Forest {
        final List<Tree> trees = new ArrayList<>();
        private final TreeTypes types;

        Forest(TreeTypes types) { this.types = types; }

        void plant(int x, int y, String species, String colour) {
            trees.add(new Tree(x, y, types.of(species, colour)));
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        String[][] species = {{"oak", "green"}, {"pine", "dark green"}, {"birch", "yellow"}};
        int n = 10_000;

        // before
        List<HeavyTree> heavy = new ArrayList<>(n);
        for (int i = 0; i < n; i++) heavy.add(new HeavyTree(i % 100, i / 100, species[i % 3][0], species[i % 3][1]));
        Map<byte[], Boolean> heavyTextures = new IdentityHashMap<>();
        for (HeavyTree t : heavy) heavyTextures.put(t.texture, true);
        assert heavyTextures.size() == n;                     // 10,000 textures of 4 KB: about 40 MB of bytes
        heavy = null;

        // flyweight
        TreeTypes types = new TreeTypes();
        Forest woods = new Forest(types);
        for (int i = 0; i < n; i++) woods.plant(i % 100, i / 100, species[i % 3][0], species[i % 3][1]);
        List<Tree> forest = woods.trees;
        Map<TreeType, Boolean> distinct = new IdentityHashMap<>();
        for (Tree t : forest) distinct.put(t.type(), true);
        assert types.created == 3 && distinct.size() == 3;    // 3 textures: 12 KB of bytes
        assert forest.get(0).type() == forest.get(3).type();  // the same object, not an equal copy
        assert forest.get(4).draw().equals("pine@4,0");

        // JDK flyweights: Integer.valueOf keeps one object per value from -128 to 127
        assert Integer.valueOf(127) == Integer.valueOf(127);
        assert Integer.valueOf(128) != Integer.valueOf(128);  // outside the default cache: new objects
        Integer a = 127, b = 127;                             // autoboxing calls Integer.valueOf
        assert a == b;
        assert Boolean.valueOf(true) == Boolean.TRUE;

        // String.intern(): one shared copy per distinct text
        String built = new StringBuilder("ord").append("er").toString();
        assert built != "order";                              // a new String object
        assert built.intern() == "order";                     // literals are interned, so this is the pooled copy
        assert built.equals("order");                         // compare text with equals, never ==

        System.out.println("before: " + n + " trees, " + n + " textures");
        System.out.println("flyweight: " + n + " trees, " + types.created + " TreeType objects");
        System.out.println("Integer.valueOf(127) shared, 128 not; intern() returns the pooled String");
        System.out.println("Flyweight: OK");
    }
}
