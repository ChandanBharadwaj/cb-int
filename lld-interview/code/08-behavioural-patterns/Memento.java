import java.util.ArrayDeque;
import java.util.Deque;

/* Page 08 · Behavioural patterns: memento.
   An editor holds text, a cursor position and a bold flag. Undo must bring all three back.
   Before        a History class copies the editor's fields out by hand; to do that the
                 fields must be public, and History breaks when a field is added.
   Memento       the editor makes a Snapshot of itself and can restore from one. Snapshot's
                 fields are private, and only Editor (its enclosing class) can read them, so
                 History stores snapshots without being able to look inside.
   Command undo  stores the change; memento undo stores the whole state. main() counts the
                 characters each keeps for 100 small edits to a 1000-character document.
   main() asserts each claim the page makes. */
public class Memento {

    /* ---------------- before: the caretaker reaches into the editor ---------------- */
    static final class OpenEditor {
        public String text = ""; public int cursor = 0;            // public, so History can copy them
        public boolean bold = false;                               // added later: History forgets it
    }
    static final class OpenHistory {
        private final Deque<Object[]> saved = new ArrayDeque<>();
        void save(OpenEditor e) { saved.push(new Object[] { e.text, e.cursor }); }
        void undo(OpenEditor e) { Object[] s = saved.pop(); e.text = (String) s[0]; e.cursor = (Integer) s[1]; }
    }

    /* ---------------- memento ---------------- */
    static final class Editor {
        private String text = "";
        private int cursor = 0;
        private boolean bold = false;

        void type(String s) { text = text.substring(0, cursor) + s + text.substring(cursor); cursor += s.length(); }
        void moveTo(int pos) { cursor = Math.max(0, Math.min(pos, text.length())); }
        void toggleBold() { bold = !bold; }
        String text() { return text; }
        int cursor() { return cursor; }
        boolean bold() { return bold; }

        /* the memento: immutable; private fields that only Editor can read */
        static final class Snapshot {
            private final String text; private final int cursor; private final boolean bold;
            private Snapshot(String text, int cursor, boolean bold) { this.text = text; this.cursor = cursor; this.bold = bold; }
        }

        Snapshot save() { return new Snapshot(text, cursor, bold); }
        void restore(Snapshot s) { text = s.text; cursor = s.cursor; bold = s.bold; }
    }

    /* the caretaker: keeps snapshots, never looks inside them */
    static final class History {
        private final Deque<Editor.Snapshot> undo = new ArrayDeque<>();
        private final Editor editor;
        History(Editor editor) { this.editor = editor; }
        void beforeChange() { undo.push(editor.save()); }
        boolean undo() {
            if (undo.isEmpty()) return false;
            editor.restore(undo.pop());
            return true;
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before: the bold flag is not saved, so undo leaves it wrong
        OpenEditor oe = new OpenEditor();
        OpenHistory oh = new OpenHistory();
        oh.save(oe);
        oe.text = "Hi"; oe.cursor = 2; oe.bold = true;
        oh.undo(oe);
        assert oe.text.isEmpty() && oe.bold;                       // text came back, bold did not

        // memento: everything comes back, and History never reads a field
        Editor ed = new Editor();
        History h = new History(ed);
        h.beforeChange(); ed.type("Hello");
        h.beforeChange(); ed.toggleBold();
        h.beforeChange(); ed.moveTo(0); ed.type(">> ");
        assert ed.text().equals(">> Hello") && ed.cursor() == 3 && ed.bold();
        h.undo();
        assert ed.text().equals("Hello") && ed.cursor() == 5 && ed.bold();
        h.undo();
        assert !ed.bold();
        h.undo();
        assert ed.text().isEmpty() && ed.cursor() == 0;
        assert !h.undo();

        // memory: 100 one-character edits to a 1000-character document
        String doc = "x".repeat(1000);
        long mementoChars = 0, commandChars = 0;
        for (int i = 0; i < 100; i++) {
            mementoChars += doc.length();                          // a snapshot holds the whole text
            commandChars += 1;                                      // an InsertText holds one character
            doc = doc + "y";
        }
        assert mementoChars == 104_950 && commandChars == 100;

        System.out.println("before: undo restored the text but not the bold flag");
        System.out.println("memento: three undos brought text, cursor and bold back exactly");
        System.out.println("100 edits: snapshots keep " + mementoChars + " chars, commands keep " + commandChars);
        System.out.println("Memento: OK");
    }
}
