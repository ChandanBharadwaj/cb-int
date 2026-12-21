import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

/* Page 06 · Creational patterns: prototype, and shallow versus deep copies.
   A slide editor has a "Duplicate" button. The selected shape can be a Circle, a Label or a Group
   that holds other shapes.
   Before      the editor copies with an instanceof chain: it must know every shape class.
   Prototype   every Shape can copy itself; Duplicate is shape.copy(), whatever the class.
   Shallow     a copy that shares the inner list with the original: moving a child of the copy
               moves the original's child too.
   Deep        a copy that also copies what it holds.
   clone()     Java's built-in copy: shallow by default, skips the constructor, and cannot give a
               final field a fresh value.
   Records     immutable, so a "copy with one change" (a wither) is a new record; nothing is shared
               that can change.
   main() asserts each behaviour. */
public class Prototypes {

    interface Shape {
        Shape copy();                                   // the prototype method
        void moveBy(int dx);
        String describe();
    }

    static final class Circle implements Shape {
        int x, r;
        String color;
        Circle(int x, int r, String color) { this.x = x; this.r = r; this.color = color; }
        Circle(Circle other) { this(other.x, other.r, other.color); }   // a copy constructor
        public Shape copy() { return new Circle(this); }
        public void moveBy(int dx) { x += dx; }
        public String describe() { return "Circle(x=" + x + ",r=" + r + "," + color + ")"; }
    }

    static final class Label implements Shape {
        int x;
        String text;
        Label(int x, String text) { this.x = x; this.text = text; }
        public Shape copy() { return new Label(x, text); }
        public void moveBy(int dx) { x += dx; }
        public String describe() { return "Label(x=" + x + "," + text + ")"; }
    }

    static final class Group implements Shape {
        String name;
        final List<Shape> children;
        Group(String name, List<Shape> children) { this.name = name; this.children = children; }

        /* Shallow: a new Group object, but the same list and the same child objects. */
        Group shallowCopy() { return new Group(name, children); }

        /* Deep: a new list, and every child asked to copy itself (groups inside groups too). */
        public Shape copy() {
            List<Shape> kids = new ArrayList<>();
            for (Shape s : children) kids.add(s.copy());
            return new Group(name, kids);
        }

        public void moveBy(int dx) { for (Shape s : children) s.moveBy(dx); }
        public String describe() {
            List<String> parts = new ArrayList<>();
            for (Shape s : children) parts.add(s.describe());
            return name + parts;
        }
    }

    /* ---------------- before: the editor must know every class ---------------- */
    static Shape duplicateBefore(Shape s) {
        if (s instanceof Circle c) return new Circle(c.x, c.r, c.color);
        if (s instanceof Label l) return new Label(l.x, l.text);
        if (s instanceof Group g) {                     // and must remember to copy the children
            List<Shape> kids = new ArrayList<>();
            for (Shape k : g.children) kids.add(duplicateBefore(k));
            return new Group(g.name, kids);
        }
        throw new IllegalArgumentException("cannot duplicate " + s.getClass().getSimpleName());
    }

    static final class Star implements Shape {          // a new shape the old editor has never heard of
        int x;
        Star(int x) { this.x = x; }
        public Shape copy() { return new Star(x); }
        public void moveBy(int dx) { x += dx; }
        public String describe() { return "Star(x=" + x + ")"; }
    }

    /* A palette of ready-made prototypes: "new red dot" copies a configured one. */
    static final class Palette {
        private final Map<String, Shape> protos = new HashMap<>();
        void add(String name, Shape proto) { protos.put(name, proto); }
        Shape make(String name) { return protos.get(name).copy(); }
    }

    /* ---------------- clone() and its traps ---------------- */
    static final class Doc implements Cloneable {
        static final AtomicInteger constructed = new AtomicInteger();
        String title;
        List<String> tags = new ArrayList<>();          // cannot be final if clone() must replace it
        Doc(String title) { this.title = title; constructed.incrementAndGet(); }

        @Override public Doc clone() {                   // widen to public, narrow the return type
            try {
                return (Doc) super.clone();             // field-by-field copy: tags is shared
            } catch (CloneNotSupportedException e) {
                throw new AssertionError(e);            // cannot happen: we implement Cloneable
            }
        }

        Doc deepClone() {
            Doc d = clone();
            d.tags = new ArrayList<>(tags);             // only possible because tags is not final
            return d;
        }
    }

    static final class NotCloneable {
        Object tryClone() throws CloneNotSupportedException { return super.clone(); }
    }

    /* ---------------- records: copy with one change ---------------- */
    record Style(String color, int stroke) {
        Style withColor(String c) { return new Style(c, stroke); }    // a hand-written "wither"
        Style withStroke(int s) { return new Style(color, s); }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Prototype: Duplicate works for any shape, including one written later.
        Shape star = new Star(5);
        assert star.copy().describe().equals("Star(x=5)");
        boolean oldEditorFailed;
        try { duplicateBefore(star); oldEditorFailed = false; } catch (IllegalArgumentException e) { oldEditorFailed = true; }
        assert oldEditorFailed;

        // Shallow versus deep, on a group.
        Group logo = new Group("logo", new ArrayList<>(List.of(new Circle(10, 4, "red"), new Label(20, "Tea"))));
        Group shallow = logo.shallowCopy();
        shallow.moveBy(100);                             // move the copy...
        assert logo.describe().equals("logo[Circle(x=110,r=4,red), Label(x=120,Tea)]");   // ...and the original moved
        shallow.children.add(new Star(0));
        assert logo.children.size() == 3;                // same list
        shallow.name = "copy";
        assert logo.name.equals("logo");                 // but its own fields are its own

        Group logo2 = new Group("logo", new ArrayList<>(List.of(new Circle(10, 4, "red"), new Label(20, "Tea"))));
        Shape deep = logo2.copy();
        deep.moveBy(100);
        assert logo2.describe().equals("logo[Circle(x=10,r=4,red), Label(x=20,Tea)]");    // untouched
        assert deep.describe().equals("logo[Circle(x=110,r=4,red), Label(x=120,Tea)]");

        // Palette of prototypes.
        Palette p = new Palette();
        p.add("red dot", new Circle(0, 2, "red"));
        Shape d1 = p.make("red dot"), d2 = p.make("red dot");
        d1.moveBy(7);
        assert d1 != d2 && d2.describe().equals("Circle(x=0,r=2,red)");

        // clone(): shallow, no constructor call, and it fails without Cloneable.
        Doc a = new Doc("menu");
        a.tags.add("food");
        int before = Doc.constructed.get();
        Doc b = a.clone();
        assert Doc.constructed.get() == before;         // the constructor did not run
        b.tags.add("drinks");
        assert a.tags.equals(List.of("food", "drinks")); // shared list
        Doc c = a.deepClone();
        c.tags.add("cakes");
        assert a.tags.size() == 2 && c.tags.size() == 3;
        boolean refused;
        try { new NotCloneable().tryClone(); refused = false; } catch (CloneNotSupportedException e) { refused = true; }
        assert refused;
        // JDK copies: ArrayList's copy constructor and clone() are both shallow.
        List<StringBuilder> names = new ArrayList<>(List.of(new StringBuilder("tea")));
        List<StringBuilder> copied = new ArrayList<>(names);
        copied.get(0).append("!");
        assert names.get(0).toString().equals("tea!");
        int[][] grid = {{1, 2}, {3, 4}};
        int[][] g2 = grid.clone();
        g2[0][0] = 99;
        assert grid[0][0] == 99;                         // an array's clone() copies only the outer array

        // Records: nothing to share, so a copy with a change is safe.
        Style s1 = new Style("red", 1);
        Style s2 = s1.withColor("blue");
        assert s1.color().equals("red") && s2.equals(new Style("blue", 1));

        System.out.println("prototype: Duplicate copies a Star the old editor could not");
        System.out.println("shallow: moving the copy moved the original; deep: original untouched");
        System.out.println("clone(): no constructor call, shared list, CloneNotSupportedException without Cloneable");
        System.out.println("records: withColor makes a new value");
        System.out.println("Prototypes: OK");
    }
}
