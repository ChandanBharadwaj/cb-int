import java.text.BreakIterator;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Deque;
import java.util.List;
import java.util.Random;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.LongSupplier;

/* Page 43 · Design a text editor with undo/redo.
   - TextBuffer   where the characters live, behind an interface. Two versions: SimpleBuffer (one array;
                  an insert in the middle shifts everything after it) and GapBuffer (one array with an empty gap
                  at the cursor; typing fills the gap, so typing at one place costs O(1) per character).
   - Selection    anchor (where the selection started) and head (where the cursor is). anchor == head is a
                  plain cursor with nothing selected.
   - Command      one undoable change that stores what it needs to reverse itself: Insert (the text and where),
                  Delete (where, and the removed text, captured when it runs), Group (a macro: several commands
                  that undo as one step, used for paste over a selection, typing over a selection, replace-all).
                  Each command also stores the selection before and after, so undo puts the cursor back.
   - History      two stacks. A new edit clears the redo stack. Typing merges into the top command
                  (coalescing): the next character must come straight after it, within MERGE_WINDOW_MS, and a
                  word after a space starts a new step. Cursor moves are not undoable; they seal the top
                  command so the next typing starts a new step. The undo stack is capped at `limit`; the oldest
                  step is dropped. Every step has an id; the "save point" is the id that was on top when saved,
                  so undoing back to it makes the document clean again.
   - Editor       the facade the UI calls: type, backspace, delete, move, select, copy, cut, paste, replaceAll,
                  undo, redo, snapshot, markSaved. One small lock: edits run under it, and an autosave thread
                  takes an immutable snapshot under it, then writes outside it.
   Checks in main: typing and coalescing, undo/redo and the redo reset, cursor restore, edge cases, selection
   and clipboard, replace-all as one step, the save point and dirty flag, the history limit, surrogate pairs
   and grapheme clusters, a differential test of the two buffers, commands against mementos in memory, and a
   real autosave thread that never sees a half-applied edit. */
public class TextEditor {

    static final long MERGE_WINDOW_MS = 1000;

    // ---------------------------------------------------------------- text storage

    /** Where the characters live. The editor and the commands talk only to this interface. */
    interface TextBuffer {
        int length();
        char charAt(int i);
        void insert(int pos, String s);
        /** Removes len characters at pos and returns them, so a Delete command can keep them for undo. */
        String delete(int pos, int len);
        String substring(int from, int to);
        default String text() { return substring(0, length()); }
    }

    /** The simple buffer: one StringBuilder. Inserting in the middle shifts every character after it. */
    static final class SimpleBuffer implements TextBuffer {
        private final StringBuilder sb = new StringBuilder();
        public int length() { return sb.length(); }
        public char charAt(int i) { return sb.charAt(i); }
        public void insert(int pos, String s) { check(pos, 0, length()); sb.insert(pos, s); }
        public String delete(int pos, int len) {
            check(pos, len, length());
            String out = sb.substring(pos, pos + len);
            sb.delete(pos, pos + len);
            return out;
        }
        public String substring(int from, int to) { return sb.substring(from, to); }
    }

    /** One array with a gap of free slots at the cursor. buf[0..gapStart) is the text before the gap,
        buf[gapEnd..cap) the text after it. Typing writes into the gap; moving the cursor moves the gap. */
    static final class GapBuffer implements TextBuffer {
        private char[] buf;
        private int gapStart, gapEnd;
        long moved;                                          // characters copied by gap moves, for the page

        GapBuffer(int capacity) { buf = new char[Math.max(1, capacity)]; gapStart = 0; gapEnd = buf.length; }
        GapBuffer() { this(16); }

        public int length() { return buf.length - (gapEnd - gapStart); }
        public char charAt(int i) { return i < gapStart ? buf[i] : buf[i + (gapEnd - gapStart)]; }

        private void moveGap(int pos) {
            if (pos < gapStart) {                            // the characters in [pos, gapStart) jump to the right
                int n = gapStart - pos;
                System.arraycopy(buf, pos, buf, gapEnd - n, n);
                gapStart -= n; gapEnd -= n; moved += n;
            } else if (pos > gapStart) {                     // the characters after the gap jump to the left
                int n = pos - gapStart;
                System.arraycopy(buf, gapEnd, buf, gapStart, n);
                gapStart += n; gapEnd += n; moved += n;
            }
        }
        private void ensureGap(int need) {
            if (gapEnd - gapStart >= need) return;
            int cap = Math.max(buf.length * 2, length() + need + 16);
            char[] nb = new char[cap];
            int tail = buf.length - gapEnd;
            System.arraycopy(buf, 0, nb, 0, gapStart);
            System.arraycopy(buf, gapEnd, nb, cap - tail, tail);
            gapEnd = cap - tail;
            buf = nb;
        }
        public void insert(int pos, String s) {
            check(pos, 0, length());
            moveGap(pos);
            ensureGap(s.length());
            s.getChars(0, s.length(), buf, gapStart);
            gapStart += s.length();
        }
        public String delete(int pos, int len) {
            check(pos, len, length());
            moveGap(pos);
            String out = new String(buf, gapEnd, len);
            gapEnd += len;                                   // the deleted characters become part of the gap
            return out;
        }
        public String substring(int from, int to) {
            StringBuilder sb = new StringBuilder(to - from);
            for (int i = from; i < to; i++) sb.append(charAt(i));
            return sb.toString();
        }
    }

    static void check(int pos, int len, int length) {
        if (pos < 0 || len < 0 || pos + len > length)
            throw new IndexOutOfBoundsException("range " + pos + "+" + len + " outside 0.." + length);
    }

    // ---------------------------------------------------------------- cursor, selection, clipboard

    /** anchor = where the selection started, head = where the cursor is now. anchor == head: nothing selected. */
    record Selection(int anchor, int head) {
        static Selection caret(int at) { return new Selection(at, at); }
        int start() { return Math.min(anchor, head); }
        int end() { return Math.max(anchor, head); }
        boolean isEmpty() { return anchor == head; }
    }

    interface Clipboard { String get(); void set(String s); }

    static final class MemoryClipboard implements Clipboard {
        private String s = "";
        public String get() { return s; }
        public void set(String s) { this.s = s; }
    }

    // ---------------------------------------------------------------- commands

    /** One undoable change. It keeps what it needs to reverse itself, and the selection on both sides. */
    interface Command {
        void apply(TextBuffer b);
        void revert(TextBuffer b);
        Selection before();                                  // undo puts this selection back
        Selection after();                                   // redo puts this one back
        String label();
        int held();                                          // characters this step keeps, for the memory check
        /** Typing merges into the step on top of the stack. Returns true if `next` was absorbed. */
        default boolean absorb(Command next) { return false; }
    }

    static final class Insert implements Command {
        final int pos;
        String text;
        final Selection before;
        Selection after;
        final boolean typed;                                 // typed key by key: may merge with the next key
        long lastAt;                                         // time of the last key merged in

        Insert(int pos, String text, Selection before, boolean typed, long at) {
            this.pos = pos; this.text = text; this.before = before; this.typed = typed; this.lastAt = at;
            this.after = Selection.caret(pos + text.length());
        }
        public void apply(TextBuffer b) { b.insert(pos, text); }
        public void revert(TextBuffer b) { b.delete(pos, text.length()); }
        public Selection before() { return before; }
        public Selection after() { return after; }
        public String label() { return "insert \"" + text + "\" at " + pos; }
        public int held() { return text.length(); }

        /** The example coalescing rule: same kind, right after, soon after, and no new word after a space. */
        @Override public boolean absorb(Command next) {
            if (!(next instanceof Insert n) || !typed || !n.typed) return false;
            if (n.pos != pos + text.length()) return false;                       // the cursor jumped
            if (n.lastAt - lastAt > MERGE_WINDOW_MS) return false;                // the user paused
            if (isSpace(text.charAt(text.length() - 1)) && !isSpace(n.text.charAt(0))) return false; // a new word
            text += n.text; after = n.after; lastAt = n.lastAt;
            return true;
        }
    }

    static final class Delete implements Command {
        int pos, len;
        String removed = "";                                 // captured when it runs, so undo can put it back
        final Selection before;
        Selection after;
        final boolean backspace;
        long lastAt;

        Delete(int pos, int len, Selection before, boolean backspace, long at) {
            this.pos = pos; this.len = len; this.before = before; this.backspace = backspace; this.lastAt = at;
            this.after = Selection.caret(pos);
        }
        public void apply(TextBuffer b) { removed = b.delete(pos, len); }
        public void revert(TextBuffer b) { b.insert(pos, removed); }
        public Selection before() { return before; }
        public Selection after() { return after; }
        public String label() { return "delete \"" + removed + "\" at " + pos; }
        public int held() { return removed.length(); }

        /** Backspace after backspace merges: the new deletion ends where this one starts. */
        @Override public boolean absorb(Command next) {
            if (!(next instanceof Delete n) || !backspace || !n.backspace) return false;
            if (n.pos + n.len != pos || n.lastAt - lastAt > MERGE_WINDOW_MS) return false;
            removed = n.removed + removed; pos = n.pos; len += n.len; after = n.after; lastAt = n.lastAt;
            return true;
        }
    }

    /** A macro: several commands that run in order and undo in reverse order, as one step. */
    static final class Group implements Command {
        final String label;
        final List<Command> parts;
        Group(String label, List<Command> parts) { this.label = label; this.parts = List.copyOf(parts); }
        public void apply(TextBuffer b) { for (Command c : parts) c.apply(b); }
        public void revert(TextBuffer b) { for (int i = parts.size() - 1; i >= 0; i--) parts.get(i).revert(b); }
        public Selection before() { return parts.get(0).before(); }
        public Selection after() { return parts.get(parts.size() - 1).after(); }
        public String label() { return label + " (" + parts.size() + " parts)"; }
        public int held() { return parts.stream().mapToInt(Command::held).sum(); }
        /** Typing over a selection: the keys after the first one merge into the group's last insert. */
        @Override public boolean absorb(Command next) { return parts.get(parts.size() - 1).absorb(next); }
    }

    static boolean isSpace(char c) { return Character.isWhitespace(c); }

    // ---------------------------------------------------------------- history: two stacks and a save point

    static final class History {
        static final class Step {
            final Command cmd;
            long id;                                         // changes when typing merges into the step
            boolean sealed;                                  // nothing may merge into it any more
            Step(Command cmd, long id) { this.cmd = cmd; this.id = id; }
        }
        private final Deque<Step> undo = new ArrayDeque<>(), redo = new ArrayDeque<>();
        private final int limit;
        private long nextId = 1;
        private long baseId = 0;                             // the state below the oldest step (0 = as opened)
        private long savedId = 0;                            // the state that is on disk

        History(int limit) { this.limit = limit; }

        /** The id of the state the text is in now: the top step's id, or the base when the stack is empty. */
        long stateId() { return undo.isEmpty() ? baseId : undo.peekLast().id; }

        void push(Command c) {
            redo.clear();                                    // the redo reset: those steps were made for an older text
            Step top = undo.peekLast();
            if (top != null && !top.sealed && top.cmd.absorb(c)) { top.id = nextId++; return; }
            undo.addLast(new Step(c, nextId++));
            if (undo.size() > limit) baseId = undo.removeFirst().id;   // drop the oldest; it can never be undone
        }
        Command undo() {
            Step s = undo.pollLast();
            if (s == null) return null;
            s.sealed = true;
            redo.addLast(s);
            return s.cmd;
        }
        Command redo() {
            Step s = redo.pollLast();
            if (s == null) return null;
            undo.addLast(s);
            return s.cmd;
        }
        void seal() { if (!undo.isEmpty()) undo.peekLast().sealed = true; }
        void markSaved(long id) { savedId = id; }
        boolean isDirty() { return stateId() != savedId; }
        int undoSize() { return undo.size(); }
        int redoSize() { return redo.size(); }
        int held() {
            int n = 0;
            for (Step s : undo) n += s.cmd.held();
            for (Step s : redo) n += s.cmd.held();
            return n;
        }
        List<String> undoLabels() { List<String> out = new ArrayList<>(); for (Step s : undo) out.add(s.cmd.label()); return out; }
    }

    // ---------------------------------------------------------------- the facade

    /** What the autosave thread gets: an immutable copy of the text and the state id it belongs to. */
    record Snapshot(String text, long stateId) {}

    static final class Editor {
        private final TextBuffer buf;
        private final History history;
        private final Clipboard clipboard;
        private final LongSupplier clock;                   // injected, so tests control "a pause"
        private final Object lock = new Object();           // the UI thread edits; autosave only reads a snapshot
        private Selection sel = Selection.caret(0);

        Editor(TextBuffer buf, int historyLimit, Clipboard clipboard, LongSupplier clock) {
            this.buf = buf; this.history = new History(historyLimit); this.clipboard = clipboard; this.clock = clock;
        }
        Editor() { this(new GapBuffer(), 1000, new MemoryClipboard(), System::currentTimeMillis); }

        private void run(Command c) {                       // every edit goes through here
            c.apply(buf);
            sel = c.after();
            history.push(c);
        }
        private Command deleteSelection(long now) {
            return new Delete(sel.start(), sel.end() - sel.start(), sel, false, now);
        }

        void type(String s) {
            synchronized (lock) {
                if (s.isEmpty()) return;
                long now = clock.getAsLong();
                if (sel.isEmpty()) { run(new Insert(sel.head(), s, sel, true, now)); return; }
                int at = sel.start();                       // typing over a selection: delete + insert, one step
                run(new Group("type over selection", List.of(deleteSelection(now),
                        new Insert(at, s, Selection.caret(at), true, now))));
            }
        }

        /** Deletes the selection, or the one character (grapheme cluster) before the cursor. */
        void backspace() {
            synchronized (lock) {
                long now = clock.getAsLong();
                if (!sel.isEmpty()) { run(deleteSelection(now)); history.seal(); return; }
                int head = sel.head();
                if (head == 0) return;                      // at the start: nothing to delete, nothing recorded
                int from = previousBoundary(head);
                run(new Delete(from, head - from, sel, true, now));
            }
        }

        /** The Delete key: the selection, or the character after the cursor. */
        void deleteForward() {
            synchronized (lock) {
                long now = clock.getAsLong();
                if (!sel.isEmpty()) { run(deleteSelection(now)); history.seal(); return; }
                int head = sel.head();
                if (head == buf.length()) return;           // at the end: nothing to delete, nothing recorded
                run(new Delete(head, nextBoundary(head) - head, sel, false, now));
                history.seal();
            }
        }

        /** Cursor moves are not undoable. They seal the top step, so the next typing starts a new one. */
        void moveTo(int pos) { select(pos, pos); }
        void select(int anchor, int head) {
            synchronized (lock) {
                int n = buf.length();
                sel = new Selection(Math.max(0, Math.min(n, anchor)), Math.max(0, Math.min(n, head)));
                history.seal();
            }
        }

        void copy() { synchronized (lock) { if (!sel.isEmpty()) clipboard.set(buf.substring(sel.start(), sel.end())); } }
        void cut() { synchronized (lock) { if (sel.isEmpty()) return; copy(); run(deleteSelection(clock.getAsLong())); history.seal(); } }

        void paste() {
            synchronized (lock) {
                String s = clipboard.get();
                if (s.isEmpty()) return;
                long now = clock.getAsLong();
                if (sel.isEmpty()) run(new Insert(sel.head(), s, sel, false, now));
                else {
                    int at = sel.start();                   // paste over a selection: one step, not two
                    run(new Group("paste", List.of(deleteSelection(now), new Insert(at, s, Selection.caret(at), false, now))));
                }
                history.seal();
            }
        }

        /** Replaces every match as ONE undo step. Works from the right so earlier positions stay valid. */
        int replaceAll(String find, String with) {
            synchronized (lock) {
                if (find.isEmpty()) return 0;
                String text = buf.text();
                List<Integer> at = new ArrayList<>();
                for (int i = text.indexOf(find); i >= 0; i = text.indexOf(find, i + find.length())) at.add(i);
                if (at.isEmpty()) return 0;
                long now = clock.getAsLong();
                List<Command> parts = new ArrayList<>();
                Selection before = sel;
                for (int k = at.size() - 1; k >= 0; k--) {
                    int p = at.get(k);
                    parts.add(new Delete(p, find.length(), k == at.size() - 1 ? before : Selection.caret(p), false, now));
                    parts.add(new Insert(p, with, Selection.caret(p), false, now));
                }
                run(new Group("replace all \"" + find + "\"", parts));
                history.seal();
                return at.size();
            }
        }

        boolean undo() {
            synchronized (lock) {
                Command c = history.undo();
                if (c == null) return false;                // empty stack: nothing happens, no error
                c.revert(buf);
                sel = c.before();                           // the cursor and selection come back too
                return true;
            }
        }
        boolean redo() {
            synchronized (lock) {
                Command c = history.redo();
                if (c == null) return false;
                c.apply(buf);
                sel = c.after();
                return true;
            }
        }

        /** For autosave: a copy taken under the lock. The slow write to disk happens outside it. */
        Snapshot snapshot() { synchronized (lock) { history.seal(); return new Snapshot(buf.text(), history.stateId()); } }
        /** Marks the state that was WRITTEN as saved, which may be older than the state now. */
        void markSaved(long stateId) { synchronized (lock) { history.markSaved(stateId); } }
        void save() { Snapshot s = snapshot(); /* write s.text() to disk here */ markSaved(s.stateId()); }

        String text() { synchronized (lock) { return buf.text(); } }
        Selection selection() { synchronized (lock) { return sel; } }
        boolean isDirty() { synchronized (lock) { return history.isDirty(); } }
        History history() { return history; }

        // grapheme clusters: what the reader sees as one character (an emoji with a skin tone, a flag, e + accent)
        private int previousBoundary(int head) {
            int from = Math.max(0, head - 64);              // a window is enough: clusters are short
            String w = buf.substring(from, head);
            BreakIterator it = BreakIterator.getCharacterInstance();
            it.setText(w);
            int b = it.preceding(w.length());
            return from + (b == BreakIterator.DONE ? 0 : b);
        }
        private int nextBoundary(int head) {
            int to = Math.min(buf.length(), head + 64);
            String w = buf.substring(head, to);
            BreakIterator it = BreakIterator.getCharacterInstance();
            it.setText(w);
            int b = it.following(0);
            return head + (b == BreakIterator.DONE ? w.length() : b);
        }
    }

    // ================================================================ checks

    /** A clock the test moves by hand: each key is 100 ms after the last, unless we pause. */
    static final class FakeClock implements LongSupplier {
        long now = 0;
        public long getAsLong() { return now; }
        void advance(long ms) { now += ms; }
    }

    static void typeKeys(Editor e, FakeClock clock, String keys) {
        for (int i = 0; i < keys.length(); ) {
            int n = Character.charCount(keys.codePointAt(i));
            clock.advance(100);
            e.type(keys.substring(i, i + n));
            i += n;
        }
    }

    static Editor fresh(FakeClock clock, int limit) { return new Editor(new GapBuffer(4), limit, new MemoryClipboard(), clock); }

    static void typingAndUndo() {
        FakeClock clock = new FakeClock();
        Editor e = fresh(clock, 100);
        typeKeys(e, clock, "hello");
        assert e.text().equals("hello");
        assert e.history().undoSize() == 1 : "five keys, one step: " + e.history().undoLabels();
        typeKeys(e, clock, " world");
        assert e.history().undoSize() == 2 : "a new word after a space is a new step: " + e.history().undoLabels();
        assert e.history().undoLabels().equals(List.of("insert \"hello \" at 0", "insert \"world\" at 6"));

        clock.advance(3000);                                 // a pause longer than the merge window
        typeKeys(e, clock, "!");
        assert e.history().undoSize() == 3;

        e.moveTo(0);                                         // a cursor jump: not undoable, but seals the step
        typeKeys(e, clock, ">");
        assert e.text().equals(">hello world!") && e.history().undoSize() == 4;

        assert e.undo() && e.text().equals("hello world!");
        assert e.selection().equals(Selection.caret(0)) : "undo puts the cursor where it was: " + e.selection();
        assert e.undo() && e.text().equals("hello world") && e.selection().equals(Selection.caret(11));
        assert e.redo() && e.text().equals("hello world!") && e.selection().equals(Selection.caret(12));
        assert e.history().redoSize() == 1;

        typeKeys(e, clock, "?");                             // a new edit: the redo stack is cleared
        assert e.history().redoSize() == 0 && !e.redo() : "redo reset";
        assert e.text().equals("hello world!?");

        while (e.undo()) { }
        assert e.text().isEmpty() && !e.undo() : "undo on an empty stack does nothing";

        // edge cases: backspace at the start and Delete at the end change nothing and record nothing
        Editor f = fresh(clock, 100);
        f.backspace(); f.deleteForward();
        assert f.text().isEmpty() && f.history().undoSize() == 0;
        typeKeys(f, clock, "abc");
        f.deleteForward();
        assert f.text().equals("abc") && f.history().undoSize() == 1;
        f.backspace(); f.backspace();                        // two backspaces merge into one step
        assert f.text().equals("a") && f.history().undoSize() == 2;
        assert f.undo() && f.text().equals("abc");
        System.out.println("typing: 5 keys = 1 step, new word / pause / cursor jump start a new step; undo restores the cursor; a new edit clears redo; edges: OK");
    }

    static void selectionAndClipboard() {
        FakeClock clock = new FakeClock();
        Editor e = fresh(clock, 100);
        typeKeys(e, clock, "the cat sat");
        e.select(4, 7);                                      // "cat", selected left to right
        e.copy();
        e.select(11, 8);                                     // "sat", selected right to left: anchor 11, head 8
        e.paste();                                           // paste over a selection: delete + insert, ONE step
        assert e.text().equals("the cat cat") : e.text();
        int steps = e.history().undoSize();
        assert e.undo() && e.text().equals("the cat sat");
        assert e.selection().equals(new Selection(11, 8)) : "the selection comes back exactly";
        assert e.redo() && e.text().equals("the cat cat") && e.history().undoSize() == steps;

        e.select(0, 3);
        e.cut();
        assert e.text().equals(" cat cat");
        e.moveTo(e.text().length());
        e.paste();
        assert e.text().equals(" cat catthe");

        e.select(1, 4);
        typeKeys(e, clock, "dog");                           // typing over a selection is one step too
        assert e.text().equals(" dog catthe") : e.text();
        assert e.undo() && e.text().equals(" cat catthe");

        int n = e.replaceAll("cat", "lion");
        assert n == 2 && e.text().equals(" lion lionthe");
        int before = e.history().undoSize();
        assert e.undo() && e.text().equals(" cat catthe") : "replace-all undoes as one step";
        assert e.history().undoSize() == before - 1;
        assert e.replaceAll("zebra", "x") == 0;
        System.out.println("selection: copy, cut, paste over a selection and typing over one are single steps; the selection is restored; replace-all is one step: OK");
    }

    static void savePointAndLimit() {
        FakeClock clock = new FakeClock();
        Editor e = fresh(clock, 100);
        assert !e.isDirty();
        typeKeys(e, clock, "draft");
        assert e.isDirty();
        e.save();
        assert !e.isDirty();
        typeKeys(e, clock, "s");                             // sealed at save, so this is a new step
        assert e.isDirty() && e.history().undoSize() == 2;
        assert e.undo() && !e.isDirty() : "undo back to the save point: clean again";
        assert e.redo() && e.isDirty();
        assert e.undo() && e.undo() && e.isDirty() : "undo past the save point: dirty";
        assert e.redo() && !e.isDirty();
        e.undo();                                            // back to "" (dirty), redo holds "draft" and "s"
        typeKeys(e, clock, "x");                             // redo reset: the save point is gone for good
        assert e.isDirty();
        while (e.undo()) { }
        assert e.isDirty() && e.text().isEmpty() : "the saved text can no longer be reached";

        // the history limit: keep the newest 3 steps, drop the oldest
        Editor l = fresh(clock, 3);
        for (String w : new String[]{"a", "b", "c", "d", "e"}) { clock.advance(5000); l.type(w); }
        assert l.text().equals("abcde") && l.history().undoSize() == 3;
        while (l.undo()) { }
        assert l.text().equals("ab") : "only 3 steps could be undone: " + l.text();
        assert l.isDirty() : "the empty, as-opened state was dropped, so this is not the saved state";
        System.out.println("save point: clean after save, clean again after undo or redo back to it, dirty after the redo reset; history limit drops the oldest: OK");
    }

    static void unicode() {
        FakeClock clock = new FakeClock();
        Editor e = fresh(clock, 100);
        String thumbs = "\uD83D\uDC4D";                       // one emoji, two Java chars (a surrogate pair)
        String thumbsDark = thumbs + "\uD83C\uDFFD";          // thumbs up + a skin tone: 2 code points, 4 chars
        String flag = "\uD83C\uDDEE\uD83C\uDDF3";             // a flag: two regional letters, 4 chars
        String accent = "e\u0301";                            // e + a combining accent: 2 code points
        typeKeys(e, clock, "a" + thumbs + thumbsDark + flag + accent);
        assert e.text().length() == 1 + 2 + 4 + 4 + 2;
        e.backspace();
        assert e.text().endsWith(flag) : "the accent and its letter go together";
        e.backspace();
        assert e.text().endsWith(thumbsDark) : "both halves of the flag go together";
        e.backspace();
        assert e.text().equals("a" + thumbs) : "the emoji and its skin tone go together";
        e.backspace();
        assert e.text().equals("a") : "never half a surrogate pair";
        e.moveTo(0);
        clock.advance(100); e.type(flag);
        e.moveTo(0);
        e.deleteForward();
        assert e.text().equals("a") : "Delete also removes a whole cluster";
        System.out.println("unicode: backspace and Delete remove a whole grapheme cluster (surrogate pair, emoji + skin tone, flag, e + accent): OK");
    }

    static void buffersAgree() {
        Random rnd = new Random(43);
        TextBuffer a = new SimpleBuffer(), b = new GapBuffer(2);
        for (int i = 0; i < 20_000; i++) {
            int n = a.length();
            if (n == 0 || rnd.nextInt(3) > 0) {
                int pos = rnd.nextInt(n + 1);
                String s = "xyz".substring(0, 1 + rnd.nextInt(3));
                a.insert(pos, s); b.insert(pos, s);
            } else {
                int pos = rnd.nextInt(n), len = 1 + rnd.nextInt(Math.min(4, n - pos));
                assert a.delete(pos, len).equals(b.delete(pos, len));
            }
            assert a.length() == b.length();
        }
        assert a.text().equals(b.text());
        // typing at one place moves the gap once; jumping back and forth moves it every time
        GapBuffer g = new GapBuffer(1);
        g.insert(0, "x".repeat(1000));
        g.moved = 0;
        for (int i = 0; i < 100; i++) g.insert(500 + i, "y");
        long typingMoves = g.moved;
        g.moved = 0;
        for (int i = 0; i < 100; i++) g.insert(i % 2 == 0 ? 0 : g.length(), "z");
        assert typingMoves == 500 && g.moved > 50_000 : typingMoves + " " + g.moved;
        System.out.println("buffers: gap buffer and StringBuilder agree on 20000 random edits; typing in one place copies " + typingMoves + " chars, jumping end to end copies " + g.moved + ": OK");
    }

    static void commandsAgainstMementos() {
        FakeClock clock = new FakeClock();
        Editor e = fresh(clock, 1000);
        clock.advance(5000);
        e.type("x".repeat(1000));                             // a 1,000-character document
        int snapshots = e.text().length();                    // a memento history keeps the whole text per step
        for (int i = 0; i < 100; i++) {
            clock.advance(5000);                             // 100 separate one-character edits
            e.moveTo(i * 7);
            e.type("y");
            snapshots += e.text().length();
        }
        int commands = e.history().held();
        assert commands == 1100 && snapshots == 1000 + (1001 + 1100) * 50 : commands + " " + snapshots;
        System.out.println("memory: 101 steps on a 1000-char text: commands hold " + commands + " chars, whole-text mementos " + snapshots + ": OK");
    }

    static void autosaveThread() throws Exception {
        // The UI thread replaces the whole text, "aaaa..." <-> "bbbb...", as one Group (delete, then insert).
        // Between the two parts the buffer is empty. The autosave thread must never see that, or a mix.
        int N = 200, EDITS = 20_000;
        Editor e = new Editor(new GapBuffer(), 50, new MemoryClipboard(), System::currentTimeMillis);
        e.type("a".repeat(N));
        AtomicBoolean done = new AtomicBoolean();
        AtomicInteger saves = new AtomicInteger(), torn = new AtomicInteger();
        AtomicLong lastWritten = new AtomicLong(-1);
        List<Throwable> failed = Collections.synchronizedList(new ArrayList<>());
        CountDownLatch go = new CountDownLatch(1);
        Thread ui = Thread.ofPlatform().start(() -> {
            try {
                go.await();
                for (int i = 0; i < EDITS; i++) {
                    String now = i % 2 == 0 ? "a" : "b", next = i % 2 == 0 ? "b" : "a";
                    e.replaceAll(now.repeat(N), next.repeat(N));
                    if (i % 97 == 0) { e.undo(); e.redo(); }
                }
            } catch (Throwable t) { failed.add(t); } finally { done.set(true); }
        });
        Thread autosave = Thread.ofPlatform().start(() -> {
            try {
                go.await();
                while (!done.get()) {
                    Snapshot s = e.snapshot();               // under the lock: a whole state, never half
                    String t = s.text();
                    boolean whole = t.length() == N && (t.chars().allMatch(c -> c == 'a') || t.chars().allMatch(c -> c == 'b'));
                    if (!whole) torn.incrementAndGet();
                    lastWritten.set(s.stateId());            // "write to disk", outside the lock
                    e.markSaved(s.stateId());
                    saves.incrementAndGet();
                }
            } catch (Throwable t) { failed.add(t); }
        });
        go.countDown();
        ui.join(TimeUnit.SECONDS.toMillis(60));
        autosave.join(TimeUnit.SECONDS.toMillis(60));
        assert !ui.isAlive() && !autosave.isAlive() : "a thread is stuck";
        assert failed.isEmpty() : failed;
        assert torn.get() == 0 : torn + " torn snapshots";
        assert saves.get() > 0;

        // marking the WRITTEN state as saved, not the current one: an edit after the snapshot stays dirty
        FakeClock clock = new FakeClock();
        Editor d = fresh(clock, 100);
        typeKeys(d, clock, "one");
        Snapshot s = d.snapshot();                           // autosave copies "one" ...
        typeKeys(d, clock, "two");                           // ... the user keeps typing while it writes ...
        d.markSaved(s.stateId());                            // ... and it marks what it wrote
        assert d.isDirty() : "\"onetwo\" is not on disk, so the editor must stay dirty";
        assert d.undo() && d.text().equals("one") && !d.isDirty();
        System.out.println("threads: " + saves.get() + " autosave snapshots during " + EDITS + " whole-text replacements: 0 torn; an edit typed during a save stays dirty: OK");
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false;
        assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        typingAndUndo();
        selectionAndClipboard();
        savePointAndLimit();
        unicode();
        buffersAgree();
        commandsAgainstMementos();
        autosaveThread();
        System.out.println("TextEditor: OK");
    }
}
