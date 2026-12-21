"""Memento: the editor makes a snapshot of itself; History stores snapshots without reading them.

Mirrors code/08-behavioural-patterns/Memento.java and page 08 (Behavioural patterns).
What differs in Python:
- Python cannot make a field truly private, so the snapshot is a frozen dataclass whose
  fields start with an underscore: "do not read this" by convention. History only
  stores and returns snapshots.
- copy.deepcopy is a quick way to snapshot a whole object, at the cost of copying
  everything, including parts that never change.
"""
from __future__ import annotations

import copy
from dataclasses import dataclass


class Editor:
    def __init__(self) -> None:
        self._text, self._cursor, self._bold = "", 0, False

    def type(self, s: str) -> None:
        self._text = self._text[:self._cursor] + s + self._text[self._cursor:]
        self._cursor += len(s)

    def move_to(self, pos: int) -> None:
        self._cursor = max(0, min(pos, len(self._text)))

    def toggle_bold(self) -> None:
        self._bold = not self._bold

    @property
    def text(self) -> str:
        return self._text

    @property
    def cursor(self) -> int:
        return self._cursor

    @property
    def bold(self) -> bool:
        return self._bold

    def save(self) -> Snapshot:
        return Snapshot(self._text, self._cursor, self._bold)

    def restore(self, s: Snapshot) -> None:
        self._text, self._cursor, self._bold = s._text, s._cursor, s._bold


@dataclass(frozen=True)
class Snapshot:
    _text: str
    _cursor: int
    _bold: bool


class History:
    def __init__(self, editor: Editor) -> None:
        self._editor = editor
        self._undo: list[Snapshot] = []

    def before_change(self) -> None:
        self._undo.append(self._editor.save())

    def undo(self) -> bool:
        if not self._undo:
            return False
        self._editor.restore(self._undo.pop())
        return True


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    ed = Editor()
    h = History(ed)
    h.before_change(); ed.type("Hello")
    h.before_change(); ed.toggle_bold()
    h.before_change(); ed.move_to(0); ed.type(">> ")
    assert (ed.text, ed.cursor, ed.bold) == (">> Hello", 3, True)
    h.undo()
    assert (ed.text, ed.cursor, ed.bold) == ("Hello", 5, True)
    h.undo()
    assert not ed.bold
    h.undo()
    assert (ed.text, ed.cursor) == ("", 0) and not h.undo()

    snap = ed.save()
    try:
        snap._text = "hacked"                            # frozen: cannot be changed
        assert False
    except AttributeError:
        pass

    # deepcopy as a quick snapshot
    ed.type("draft")
    saved = copy.deepcopy(ed)
    ed.type(" v2")
    assert saved.text == "draft" and ed.text == "draft v2"

    # memory: snapshots keep the whole text, commands keep the change
    doc_len, memento_chars, command_chars = 1000, 0, 0
    for _ in range(100):
        memento_chars += doc_len
        command_chars += 1
        doc_len += 1
    assert memento_chars == 104_950 and command_chars == 100

    print("three undos brought text, cursor and bold back; snapshots are frozen")
    print("memento: OK")


if __name__ == "__main__":
    main()
