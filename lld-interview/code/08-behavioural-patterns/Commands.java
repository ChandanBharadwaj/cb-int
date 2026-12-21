import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/* Page 08 · Behavioural patterns: command.
   A small text editor with undo and redo.
   Before        the editor changes its text directly; nothing remembers what was done,
                 so there is nothing to undo.
   Command       each edit is an object with execute() and undo(). History keeps two
                 stacks: undo (done edits) and redo (undone edits). A new edit clears redo.
   Macro         a command made of commands; undo runs them backwards.
   Queue         a command can wait in a queue and run later; Runnable and Callable are the
                 JDK's own command interfaces.
   main() asserts each claim the page makes, including the undo/redo test. */
public class Commands {

    /* the receiver: the object the commands act on */
    static final class Document {
        private final StringBuilder text = new StringBuilder();
        void insert(int pos, String s) { text.insert(pos, s); }
        String delete(int pos, int len) {
            String gone = text.substring(pos, pos + len);
            text.delete(pos, pos + len);
            return gone;
        }
        int length() { return text.length(); }
        @Override public String toString() { return text.toString(); }
    }

    /* ---------------- before: edits are lost the moment they happen ---------------- */
    static final class EditorBefore {
        final Document doc = new Document();
        void type(String s) { doc.insert(doc.length(), s); }
        void deleteLast(int n) { doc.delete(doc.length() - n, n); }
        // undo()? the old text is gone, and nobody recorded what changed
    }

    /* ---------------- command ---------------- */
    interface Command {
        void execute();
        void undo();
    }

    static final class InsertText implements Command {
        private final Document doc; private final int pos; private final String s;
        InsertText(Document doc, int pos, String s) { this.doc = doc; this.pos = pos; this.s = s; }
        public void execute() { doc.insert(pos, s); }
        public void undo()    { doc.delete(pos, s.length()); }
    }

    static final class DeleteText implements Command {
        private final Document doc; private final int pos, len;
        private String removed;                              // remembered so undo can put it back
        DeleteText(Document doc, int pos, int len) { this.doc = doc; this.pos = pos; this.len = len; }
        public void execute() { removed = doc.delete(pos, len); }
        public void undo()    { doc.insert(pos, removed); }
    }

    static final class Macro implements Command {
        private final List<Command> steps;
        Macro(List<Command> steps) { this.steps = List.copyOf(steps); }
        public void execute() { steps.forEach(Command::execute); }
        public void undo() {
            for (int i = steps.size() - 1; i >= 0; i--) steps.get(i).undo();   // backwards
        }
    }

    /* the invoker: runs commands and keeps the two stacks */
    static final class History {
        private final Deque<Command> undo = new ArrayDeque<>();
        private final Deque<Command> redo = new ArrayDeque<>();

        void run(Command c) {
            c.execute();
            undo.push(c);
            redo.clear();                     // a new edit makes the old "future" invalid
        }
        boolean undo() {
            if (undo.isEmpty()) return false;
            Command c = undo.pop();
            c.undo();
            redo.push(c);
            return true;
        }
        boolean redo() {
            if (redo.isEmpty()) return false;
            Command c = redo.pop();
            c.execute();
            undo.push(c);
            return true;
        }
        int undoSize() { return undo.size(); }
        int redoSize() { return redo.size(); }
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before: no way back
        EditorBefore eb = new EditorBefore();
        eb.type("hello world");
        eb.deleteLast(6);
        assert eb.doc.toString().equals("hello");

        // the undo/redo test
        Document doc = new Document();
        History h = new History();
        h.run(new InsertText(doc, 0, "hello"));
        h.run(new InsertText(doc, 5, " world"));
        h.run(new DeleteText(doc, 0, 6));                    // removes "hello "
        assert doc.toString().equals("world");
        assert h.undoSize() == 3 && h.redoSize() == 0;

        assert h.undo();
        assert doc.toString().equals("hello world");
        assert h.undo();
        assert doc.toString().equals("hello");
        assert h.undoSize() == 1 && h.redoSize() == 2;

        assert h.redo();
        assert doc.toString().equals("hello world");
        assert h.undoSize() == 2 && h.redoSize() == 1;

        h.run(new InsertText(doc, 11, "!"));                 // a new edit...
        assert doc.toString().equals("hello world!");
        assert h.redoSize() == 0;                            // ...clears the redo stack
        assert !h.redo();                                    // nothing to redo now

        assert h.undo() && h.undo() && h.undo();
        assert doc.toString().isEmpty();
        assert !h.undo();                                    // nothing left to undo

        // a macro is undone as one step, backwards
        Document d2 = new Document();
        History h2 = new History();
        h2.run(new InsertText(d2, 0, "Dear Sir,"));
        h2.run(new Macro(List.of(new DeleteText(d2, 5, 3), new InsertText(d2, 5, "Asha"))));
        assert d2.toString().equals("Dear Asha,");
        assert h2.undoSize() == 2;
        h2.undo();
        assert d2.toString().equals("Dear Sir,");

        // commands in a queue, run later
        Document d3 = new Document();
        Deque<Command> queue = new ArrayDeque<>();
        queue.add(new InsertText(d3, 0, "b"));
        queue.add(new InsertText(d3, 0, "a"));
        assert d3.length() == 0;                             // nothing has run yet
        while (!queue.isEmpty()) queue.poll().execute();
        assert d3.toString().equals("ab");

        // the JDK's own commands: Runnable (no result) and Callable (a result)
        ExecutorService pool = Executors.newSingleThreadExecutor();
        try {
            List<String> ran = new ArrayList<>();
            Runnable sendMail = () -> ran.add("mail sent");
            Callable<Integer> countWords = () -> "hello brave new world".split(" ").length;
            pool.submit(sendMail).get();
            Future<Integer> words = pool.submit(countWords);
            assert ran.equals(List.of("mail sent")) && words.get() == 4;
        } finally {
            pool.shutdown();
        }

        System.out.println("undo/redo: world -> hello world -> hello -> redo -> hello world");
        System.out.println("a new edit cleared the redo stack; a macro undoes as one step");
        System.out.println("queued commands ran later; Runnable and Callable ran on an executor");
        System.out.println("Commands: OK");
    }
}
