"""Design a text editor with undo/redo.

Mirrors code/43-text-editor/TextEditor.java and page 43 (Design a text editor with undo/redo).
- TextBuffer   where the characters live, behind a Protocol. Two versions: SimpleBuffer (one list of characters;
               an insert in the middle shifts everything after it) and GapBuffer (one list with an empty gap at
               the cursor; typing fills the gap).
- Selection    anchor (where the selection started) and head (where the cursor is); equal means no selection.
- Command      one undoable change that stores what it needs to reverse itself: Insert, Delete (keeps the removed
               text), Group (a macro that undoes as one step). Each keeps the selection before and after.
- History      two stacks; a new edit clears the redo stack; typing merges into the top step (coalescing) when
               the next key comes straight after it, within MERGE_WINDOW_MS, and is not a new word after a space.
               Cursor moves are not undoable; they seal the top step. The undo stack is capped. The save point
               is the id of the state that was saved, so undoing back to it makes the document clean again.
- Editor       the facade: type, backspace, delete_forward, move_to, select, copy, cut, paste, replace_all,
               undo, redo, snapshot, mark_saved. One lock: edits run under it; autosave copies under it.
What differs in Python:
- A str indexes code points, not UTF-16 units, so an emoji is one position and there is no half surrogate pair.
  The standard library has no grapheme cluster segmentation, so backspace removes one code point: a flag
  (two code points) or e + a combining accent takes two presses. Java uses BreakIterator and removes the cluster.
- The buffers are lists of one-character strings; str is immutable.
- The thread test runs fewer edits to keep the run short.
"""
from __future__ import annotations

import random
import threading
import time
from dataclasses import dataclass
from typing import Callable, Optional, Protocol

MERGE_WINDOW_MS = 1000


# ---------------------------------------------------------------- text storage

class TextBuffer(Protocol):
    def __len__(self) -> int: ...
    def insert(self, pos: int, s: str) -> None: ...
    def delete(self, pos: int, n: int) -> str: ...
    def text(self) -> str: ...


def _check(pos: int, n: int, length: int) -> None:
    if pos < 0 or n < 0 or pos + n > length:
        raise IndexError(f"range {pos}+{n} outside 0..{length}")


class SimpleBuffer:
    """The simple buffer: one list. Inserting in the middle shifts every character after it."""

    def __init__(self) -> None:
        self._chars: list[str] = []

    def __len__(self) -> int:
        return len(self._chars)

    def insert(self, pos: int, s: str) -> None:
        _check(pos, 0, len(self))
        self._chars[pos:pos] = list(s)

    def delete(self, pos: int, n: int) -> str:
        _check(pos, n, len(self))
        out = "".join(self._chars[pos:pos + n])
        del self._chars[pos:pos + n]
        return out

    def text(self) -> str:
        return "".join(self._chars)


class GapBuffer:
    """One list with a gap of free slots at the cursor: buf[:gap_start] is before it, buf[gap_end:] after it."""

    def __init__(self, capacity: int = 16) -> None:
        self.buf: list[str] = [""] * max(1, capacity)
        self.gap_start, self.gap_end = 0, len(self.buf)
        self.moved = 0                                    # characters copied by gap moves, for the page

    def __len__(self) -> int:
        return len(self.buf) - (self.gap_end - self.gap_start)

    def _move_gap(self, pos: int) -> None:
        if pos < self.gap_start:                          # characters in [pos, gap_start) jump to the right
            n = self.gap_start - pos
            self.buf[self.gap_end - n:self.gap_end] = self.buf[pos:self.gap_start]
            self.gap_start -= n
            self.gap_end -= n
            self.moved += n
        elif pos > self.gap_start:                        # characters after the gap jump to the left
            n = pos - self.gap_start
            self.buf[self.gap_start:self.gap_start + n] = self.buf[self.gap_end:self.gap_end + n]
            self.gap_start += n
            self.gap_end += n
            self.moved += n

    def _ensure_gap(self, need: int) -> None:
        if self.gap_end - self.gap_start >= need:
            return
        cap = max(len(self.buf) * 2, len(self) + need + 16)
        tail = self.buf[self.gap_end:]
        self.buf = self.buf[:self.gap_start] + [""] * (cap - self.gap_start - len(tail)) + tail
        self.gap_end = cap - len(tail)

    def insert(self, pos: int, s: str) -> None:
        _check(pos, 0, len(self))
        self._move_gap(pos)
        self._ensure_gap(len(s))
        self.buf[self.gap_start:self.gap_start + len(s)] = list(s)
        self.gap_start += len(s)

    def delete(self, pos: int, n: int) -> str:
        _check(pos, n, len(self))
        self._move_gap(pos)
        out = "".join(self.buf[self.gap_end:self.gap_end + n])
        self.gap_end += n                                 # the deleted characters become part of the gap
        return out

    def text(self) -> str:
        return "".join(self.buf[:self.gap_start]) + "".join(self.buf[self.gap_end:])


# ---------------------------------------------------------------- cursor, selection, clipboard

@dataclass(frozen=True)
class Selection:
    anchor: int                                           # where the selection started
    head: int                                             # where the cursor is now

    @staticmethod
    def caret(at: int) -> Selection:
        return Selection(at, at)

    @property
    def start(self) -> int:
        return min(self.anchor, self.head)

    @property
    def end(self) -> int:
        return max(self.anchor, self.head)

    def is_empty(self) -> bool:
        return self.anchor == self.head


class Clipboard:
    def __init__(self) -> None:
        self.value = ""


# ---------------------------------------------------------------- commands

class Command(Protocol):
    def apply(self, b: TextBuffer) -> None: ...
    def revert(self, b: TextBuffer) -> None: ...
    def before(self) -> Selection: ...
    def after(self) -> Selection: ...
    def label(self) -> str: ...
    def held(self) -> int: ...
    def absorb(self, nxt: Command) -> bool: ...


class Insert:
    def __init__(self, pos: int, text: str, before: Selection, typed: bool, at: int) -> None:
        self.pos, self.text, self._before, self.typed, self.last_at = pos, text, before, typed, at
        self._after = Selection.caret(pos + len(text))

    def apply(self, b: TextBuffer) -> None:
        b.insert(self.pos, self.text)

    def revert(self, b: TextBuffer) -> None:
        b.delete(self.pos, len(self.text))

    def before(self) -> Selection:
        return self._before

    def after(self) -> Selection:
        return self._after

    def label(self) -> str:
        return f'insert "{self.text}" at {self.pos}'

    def held(self) -> int:
        return len(self.text)

    def absorb(self, nxt: Command) -> bool:
        """The example coalescing rule: same kind, right after, soon after, and no new word after a space."""
        if not isinstance(nxt, Insert) or not self.typed or not nxt.typed:
            return False
        if nxt.pos != self.pos + len(self.text):          # the cursor jumped
            return False
        if nxt.last_at - self.last_at > MERGE_WINDOW_MS:  # the user paused
            return False
        if self.text[-1].isspace() and not nxt.text[0].isspace():  # a new word
            return False
        self.text += nxt.text
        self._after, self.last_at = nxt._after, nxt.last_at
        return True


class Delete:
    def __init__(self, pos: int, n: int, before: Selection, backspace: bool, at: int) -> None:
        self.pos, self.n, self._before, self.backspace, self.last_at = pos, n, before, backspace, at
        self.removed = ""                                 # captured when it runs, so undo can put it back
        self._after = Selection.caret(pos)

    def apply(self, b: TextBuffer) -> None:
        self.removed = b.delete(self.pos, self.n)

    def revert(self, b: TextBuffer) -> None:
        b.insert(self.pos, self.removed)

    def before(self) -> Selection:
        return self._before

    def after(self) -> Selection:
        return self._after

    def label(self) -> str:
        return f'delete "{self.removed}" at {self.pos}'

    def held(self) -> int:
        return len(self.removed)

    def absorb(self, nxt: Command) -> bool:
        """Backspace after backspace merges: the new deletion ends where this one starts."""
        if not isinstance(nxt, Delete) or not self.backspace or not nxt.backspace:
            return False
        if nxt.pos + nxt.n != self.pos or nxt.last_at - self.last_at > MERGE_WINDOW_MS:
            return False
        self.removed = nxt.removed + self.removed
        self.pos, self.n = nxt.pos, self.n + nxt.n
        self._after, self.last_at = nxt._after, nxt.last_at
        return True


class Group:
    """A macro: several commands that run in order and undo in reverse order, as one step."""

    def __init__(self, name: str, parts: list[Command]) -> None:
        self.name, self.parts = name, list(parts)

    def apply(self, b: TextBuffer) -> None:
        for c in self.parts:
            c.apply(b)

    def revert(self, b: TextBuffer) -> None:
        for c in reversed(self.parts):
            c.revert(b)

    def before(self) -> Selection:
        return self.parts[0].before()

    def after(self) -> Selection:
        return self.parts[-1].after()

    def label(self) -> str:
        return f"{self.name} ({len(self.parts)} parts)"

    def held(self) -> int:
        return sum(c.held() for c in self.parts)

    def absorb(self, nxt: Command) -> bool:
        return self.parts[-1].absorb(nxt)                 # typing over a selection keeps merging


# ---------------------------------------------------------------- history

class _Step:
    def __init__(self, cmd: Command, id_: int) -> None:
        self.cmd, self.id, self.sealed = cmd, id_, False


class History:
    def __init__(self, limit: int) -> None:
        self.limit = limit
        self.undo_stack: list[_Step] = []
        self.redo_stack: list[_Step] = []
        self._next_id = 1
        self.base_id = 0                                  # the state below the oldest step (0 = as opened)
        self.saved_id = 0                                 # the state that is on disk

    def state_id(self) -> int:
        return self.undo_stack[-1].id if self.undo_stack else self.base_id

    def push(self, c: Command) -> None:
        self.redo_stack.clear()                           # the redo reset
        top = self.undo_stack[-1] if self.undo_stack else None
        if top is not None and not top.sealed and top.cmd.absorb(c):
            top.id = self._new_id()
            return
        self.undo_stack.append(_Step(c, self._new_id()))
        if len(self.undo_stack) > self.limit:
            self.base_id = self.undo_stack.pop(0).id      # drop the oldest; it can never be undone

    def _new_id(self) -> int:
        i = self._next_id
        self._next_id += 1
        return i

    def undo(self) -> Optional[Command]:
        if not self.undo_stack:
            return None
        s = self.undo_stack.pop()
        s.sealed = True
        self.redo_stack.append(s)
        return s.cmd

    def redo(self) -> Optional[Command]:
        if not self.redo_stack:
            return None
        s = self.redo_stack.pop()
        self.undo_stack.append(s)
        return s.cmd

    def seal(self) -> None:
        if self.undo_stack:
            self.undo_stack[-1].sealed = True

    def is_dirty(self) -> bool:
        return self.state_id() != self.saved_id

    def held(self) -> int:
        return sum(s.cmd.held() for s in self.undo_stack + self.redo_stack)

    def labels(self) -> list[str]:
        return [s.cmd.label() for s in self.undo_stack]


# ---------------------------------------------------------------- the facade

@dataclass(frozen=True)
class Snapshot:
    text: str
    state_id: int


class Editor:
    def __init__(self, buf: Optional[TextBuffer] = None, limit: int = 1000,
                 clock: Callable[[], int] = lambda: int(time.monotonic() * 1000)) -> None:
        self.buf: TextBuffer = buf if buf is not None else GapBuffer()
        self.history = History(limit)
        self.clipboard = Clipboard()
        self.clock = clock                                # injected, so tests control "a pause"
        self.sel = Selection.caret(0)
        self._lock = threading.Lock()                     # the UI thread edits; autosave only reads a snapshot

    def _run(self, c: Command) -> None:
        c.apply(self.buf)
        self.sel = c.after()
        self.history.push(c)

    def _delete_selection(self, now: int) -> Delete:
        return Delete(self.sel.start, self.sel.end - self.sel.start, self.sel, False, now)

    def type(self, s: str) -> None:
        with self._lock:
            if not s:
                return
            now = self.clock()
            if self.sel.is_empty():
                self._run(Insert(self.sel.head, s, self.sel, True, now))
                return
            at = self.sel.start                           # typing over a selection: delete + insert, one step
            self._run(Group("type over selection", [self._delete_selection(now), Insert(at, s, Selection.caret(at), True, now)]))

    def backspace(self) -> None:
        with self._lock:
            now = self.clock()
            if not self.sel.is_empty():
                self._run(self._delete_selection(now))
                self.history.seal()
                return
            if self.sel.head == 0:                        # at the start: nothing to delete, nothing recorded
                return
            self._run(Delete(self.sel.head - 1, 1, self.sel, True, now))   # one code point

    def delete_forward(self) -> None:
        with self._lock:
            now = self.clock()
            if not self.sel.is_empty():
                self._run(self._delete_selection(now))
                self.history.seal()
                return
            if self.sel.head == len(self.buf):           # at the end: nothing to delete, nothing recorded
                return
            self._run(Delete(self.sel.head, 1, self.sel, False, now))
            self.history.seal()

    def move_to(self, pos: int) -> None:
        self.select(pos, pos)

    def select(self, anchor: int, head: int) -> None:
        """Cursor moves are not undoable. They seal the top step, so the next typing starts a new one."""
        with self._lock:
            n = len(self.buf)
            self.sel = Selection(max(0, min(n, anchor)), max(0, min(n, head)))
            self.history.seal()

    def _copy(self) -> None:
        if not self.sel.is_empty():
            self.clipboard.value = self.buf.text()[self.sel.start:self.sel.end]

    def copy(self) -> None:
        with self._lock:
            self._copy()

    def cut(self) -> None:
        with self._lock:
            if self.sel.is_empty():
                return
            self._copy()
            self._run(self._delete_selection(self.clock()))
            self.history.seal()

    def paste(self) -> None:
        with self._lock:
            s = self.clipboard.value
            if not s:
                return
            now = self.clock()
            if self.sel.is_empty():
                self._run(Insert(self.sel.head, s, self.sel, False, now))
            else:
                at = self.sel.start                       # paste over a selection: one step, not two
                self._run(Group("paste", [self._delete_selection(now), Insert(at, s, Selection.caret(at), False, now)]))
            self.history.seal()

    def replace_all(self, find: str, repl: str) -> int:
        """Replaces every match as ONE undo step. Works from the right so earlier positions stay valid."""
        with self._lock:
            if not find:
                return 0
            text, at, i = self.buf.text(), [], self.buf.text().find(find)
            while i >= 0:
                at.append(i)
                i = text.find(find, i + len(find))
            if not at:
                return 0
            now, before, parts = self.clock(), self.sel, []
            for k in range(len(at) - 1, -1, -1):
                p = at[k]
                parts.append(Delete(p, len(find), before if k == len(at) - 1 else Selection.caret(p), False, now))
                parts.append(Insert(p, repl, Selection.caret(p), False, now))
            self._run(Group(f'replace all "{find}"', parts))
            self.history.seal()
            return len(at)

    def undo(self) -> bool:
        with self._lock:
            c = self.history.undo()
            if c is None:
                return False                              # empty stack: nothing happens, no error
            c.revert(self.buf)
            self.sel = c.before()                         # the cursor and selection come back too
            return True

    def redo(self) -> bool:
        with self._lock:
            c = self.history.redo()
            if c is None:
                return False
            c.apply(self.buf)
            self.sel = c.after()
            return True

    def snapshot(self) -> Snapshot:
        """For autosave: a copy taken under the lock. The slow write to disk happens outside it."""
        with self._lock:
            self.history.seal()
            return Snapshot(self.buf.text(), self.history.state_id())

    def mark_saved(self, state_id: int) -> None:
        """Marks the state that was WRITTEN as saved, which may be older than the state now."""
        with self._lock:
            self.history.saved_id = state_id

    def save(self) -> None:
        s = self.snapshot()
        self.mark_saved(s.state_id)

    def text(self) -> str:
        with self._lock:
            return self.buf.text()

    def is_dirty(self) -> bool:
        with self._lock:
            return self.history.is_dirty()


# ================================================================ checks

class FakeClock:
    def __init__(self) -> None:
        self.now = 0

    def __call__(self) -> int:
        return self.now


def type_keys(e: Editor, clock: FakeClock, keys: str) -> None:
    for ch in keys:                                       # a str iterates code points
        clock.now += 100
        e.type(ch)


def fresh(clock: FakeClock, limit: int = 100) -> Editor:
    return Editor(GapBuffer(4), limit, clock)


def typing_and_undo() -> None:
    clock = FakeClock()
    e = fresh(clock)
    type_keys(e, clock, "hello")
    assert e.text() == "hello" and len(e.history.undo_stack) == 1, e.history.labels()
    type_keys(e, clock, " world")
    assert e.history.labels() == ['insert "hello " at 0', 'insert "world" at 6']
    clock.now += 3000                                     # a pause
    type_keys(e, clock, "!")
    assert len(e.history.undo_stack) == 3
    e.move_to(0)                                          # a cursor jump: not undoable, but seals the step
    type_keys(e, clock, ">")
    assert e.text() == ">hello world!" and len(e.history.undo_stack) == 4
    assert e.undo() and e.text() == "hello world!" and e.sel == Selection.caret(0)
    assert e.undo() and e.text() == "hello world" and e.sel == Selection.caret(11)
    assert e.redo() and e.text() == "hello world!" and e.sel == Selection.caret(12)
    type_keys(e, clock, "?")                              # a new edit clears the redo stack
    assert not e.history.redo_stack and not e.redo() and e.text() == "hello world!?"
    while e.undo():
        pass
    assert e.text() == "" and not e.undo()

    f = fresh(clock)
    f.backspace()
    f.delete_forward()
    assert f.text() == "" and not f.history.undo_stack
    type_keys(f, clock, "abc")
    f.delete_forward()
    assert f.text() == "abc" and len(f.history.undo_stack) == 1
    f.backspace()
    f.backspace()                                         # two backspaces merge into one step
    assert f.text() == "a" and len(f.history.undo_stack) == 2
    assert f.undo() and f.text() == "abc"
    print("typing: 5 keys = 1 step, new word / pause / cursor jump start a new step; undo restores the cursor; a new edit clears redo; edges: OK")


def selection_and_clipboard() -> None:
    clock = FakeClock()
    e = fresh(clock)
    type_keys(e, clock, "the cat sat")
    e.select(4, 7)
    e.copy()
    e.select(11, 8)                                       # selected right to left
    e.paste()
    assert e.text() == "the cat cat"
    steps = len(e.history.undo_stack)
    assert e.undo() and e.text() == "the cat sat" and e.sel == Selection(11, 8)
    assert e.redo() and e.text() == "the cat cat" and len(e.history.undo_stack) == steps
    e.select(0, 3)
    e.cut()
    assert e.text() == " cat cat"
    e.move_to(len(e.text()))
    e.paste()
    assert e.text() == " cat catthe"
    e.select(1, 4)
    type_keys(e, clock, "dog")                            # typing over a selection is one step too
    assert e.text() == " dog catthe"
    assert e.undo() and e.text() == " cat catthe"
    assert e.replace_all("cat", "lion") == 2 and e.text() == " lion lionthe"
    assert e.undo() and e.text() == " cat catthe"
    assert e.replace_all("zebra", "x") == 0
    print("selection: paste over a selection and typing over one are single steps; the selection is restored; replace-all is one step: OK")


def save_point_and_limit() -> None:
    clock = FakeClock()
    e = fresh(clock)
    assert not e.is_dirty()
    type_keys(e, clock, "draft")
    assert e.is_dirty()
    e.save()
    assert not e.is_dirty()
    type_keys(e, clock, "s")
    assert e.is_dirty() and len(e.history.undo_stack) == 2
    assert e.undo() and not e.is_dirty()
    assert e.redo() and e.is_dirty()
    assert e.undo() and e.undo() and e.is_dirty()
    assert e.redo() and not e.is_dirty()
    e.undo()
    type_keys(e, clock, "x")                              # the redo reset: the save point is gone for good
    while e.undo():
        pass
    assert e.is_dirty() and e.text() == ""

    lim = fresh(clock, 3)
    for w in "abcde":
        clock.now += 5000
        lim.type(w)
    assert lim.text() == "abcde" and len(lim.history.undo_stack) == 3
    while lim.undo():
        pass
    assert lim.text() == "ab" and lim.is_dirty()
    print("save point: clean after save and after undo or redo back to it, dirty after the redo reset; history limit drops the oldest: OK")


def unicode() -> None:
    clock = FakeClock()
    e = fresh(clock)
    thumbs, flag, accent = "\U0001F44D", "\U0001F1EE\U0001F1F3", "e\u0301"
    type_keys(e, clock, "a" + thumbs + flag + accent)
    assert len(e.text()) == 1 + 1 + 2 + 2                 # code points: an emoji is ONE position in Python
    e.backspace()
    assert e.text().endswith("e"), "only the accent went: no grapheme clusters in the standard library"
    e.backspace()
    e.backspace()
    assert e.text().endswith("\U0001F1EE"), "half a flag is left: one more press removes it"
    e.backspace()
    e.backspace()
    assert e.text() == "a", "the emoji goes in one press"
    print("unicode: Python indexes code points, so an emoji is one press; a flag or e + accent takes two (no grapheme support in the stdlib): OK")


def buffers_agree() -> None:
    rnd = random.Random(43)
    a, b = SimpleBuffer(), GapBuffer(2)
    for _ in range(5000):
        n = len(a)
        if n == 0 or rnd.randrange(3) > 0:
            pos, s = rnd.randrange(n + 1), "xyz"[: 1 + rnd.randrange(3)]
            a.insert(pos, s)
            b.insert(pos, s)
        else:
            pos = rnd.randrange(n)
            k = 1 + rnd.randrange(min(4, n - pos))
            assert a.delete(pos, k) == b.delete(pos, k)
        assert len(a) == len(b)
    assert a.text() == b.text()
    g = GapBuffer(1)
    g.insert(0, "x" * 1000)
    g.moved = 0
    for i in range(100):
        g.insert(500 + i, "y")
    typing = g.moved
    g.moved = 0
    for i in range(100):
        g.insert(0 if i % 2 == 0 else len(g), "z")
    assert typing == 500 and g.moved > 50_000, (typing, g.moved)
    print(f"buffers: gap buffer and list agree on 5000 random edits; typing in one place copies {typing} chars, jumping end to end {g.moved}: OK")


def commands_against_mementos() -> None:
    clock = FakeClock()
    e = fresh(clock, 1000)
    clock.now += 5000
    e.type("x" * 1000)
    snapshots = len(e.text())
    for i in range(100):
        clock.now += 5000
        e.move_to(i * 7)
        e.type("y")
        snapshots += len(e.text())
    commands = e.history.held()
    assert commands == 1100 and snapshots == 1000 + (1001 + 1100) * 50, (commands, snapshots)
    print(f"memory: 101 steps on a 1000-char text: commands hold {commands} chars, whole-text mementos {snapshots}: OK")


def autosave_thread() -> None:
    n, edits = 200, 3000
    e = Editor(GapBuffer(), 50)
    e.type("a" * n)
    done = threading.Event()
    torn, saves, failed = [0], [0], []
    go = threading.Barrier(2)

    def ui() -> None:
        try:
            go.wait()
            for i in range(edits):
                now, nxt = ("a", "b") if i % 2 == 0 else ("b", "a")
                e.replace_all(now * n, nxt * n)           # delete everything, then insert: empty in between
                if i % 97 == 0:
                    e.undo()
                    e.redo()
        except BaseException as ex:                       # noqa: BLE001 - report any failure to main
            failed.append(ex)
        finally:
            done.set()

    def autosave() -> None:
        try:
            go.wait()
            while not done.is_set():
                s = e.snapshot()                          # under the lock: a whole state, never half
                if not (len(s.text) == n and (set(s.text) == {"a"} or set(s.text) == {"b"})):
                    torn[0] += 1
                e.mark_saved(s.state_id)                  # "write to disk" happens outside the lock
                saves[0] += 1
        except BaseException as ex:                       # noqa: BLE001
            failed.append(ex)

    ts = [threading.Thread(target=ui), threading.Thread(target=autosave)]
    for t in ts:
        t.start()
    for t in ts:
        t.join(60)
        assert not t.is_alive(), "a thread is stuck"
    assert not failed, failed
    assert torn[0] == 0, f"{torn[0]} torn snapshots"

    clock = FakeClock()
    d = fresh(clock)
    type_keys(d, clock, "one")
    s = d.snapshot()                                      # autosave copies "one" ...
    type_keys(d, clock, "two")                            # ... the user keeps typing ...
    d.mark_saved(s.state_id)                              # ... and it marks what it wrote
    assert d.is_dirty()
    assert d.undo() and d.text() == "one" and not d.is_dirty()
    print(f"threads: {saves[0]} autosave snapshots during {edits} whole-text replacements: 0 torn; an edit typed during a save stays dirty: OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    typing_and_undo()
    selection_and_clipboard()
    save_point_and_limit()
    unicode()
    buffers_agree()
    commands_against_mementos()
    autosave_thread()
    print("TextEditor: OK")
