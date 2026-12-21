"""Command: each edit is an object with execute() and undo(); two stacks give undo and redo.

Mirrors code/08-behavioural-patterns/Commands.java and page 08 (Behavioural patterns).
What differs in Python:
- Any callable can be a command when undo is not needed: functools.partial stores a call
  with its arguments, to run later.
- concurrent.futures executors take callables, as Java executors take Runnable and Callable.
"""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from functools import partial
from typing import Protocol


class Document:
    def __init__(self) -> None:
        self.text = ""

    def insert(self, pos: int, s: str) -> None:
        self.text = self.text[:pos] + s + self.text[pos:]

    def delete(self, pos: int, n: int) -> str:
        gone = self.text[pos:pos + n]
        self.text = self.text[:pos] + self.text[pos + n:]
        return gone


class Command(Protocol):
    def execute(self) -> None: ...
    def undo(self) -> None: ...


class InsertText:
    def __init__(self, doc: Document, pos: int, s: str) -> None:
        self.doc, self.pos, self.s = doc, pos, s

    def execute(self) -> None:
        self.doc.insert(self.pos, self.s)

    def undo(self) -> None:
        self.doc.delete(self.pos, len(self.s))


class DeleteText:
    def __init__(self, doc: Document, pos: int, n: int) -> None:
        self.doc, self.pos, self.n = doc, pos, n
        self.removed = ""                              # remembered so undo can put it back

    def execute(self) -> None:
        self.removed = self.doc.delete(self.pos, self.n)

    def undo(self) -> None:
        self.doc.insert(self.pos, self.removed)


class Macro:
    def __init__(self, steps: list[Command]) -> None:
        self.steps = list(steps)

    def execute(self) -> None:
        for c in self.steps:
            c.execute()

    def undo(self) -> None:
        for c in reversed(self.steps):                 # backwards
            c.undo()


class History:
    def __init__(self) -> None:
        self.undo_stack: list[Command] = []
        self.redo_stack: list[Command] = []

    def run(self, c: Command) -> None:
        c.execute()
        self.undo_stack.append(c)
        self.redo_stack.clear()                        # a new edit makes the old "future" invalid

    def undo(self) -> bool:
        if not self.undo_stack:
            return False
        c = self.undo_stack.pop()
        c.undo()
        self.redo_stack.append(c)
        return True

    def redo(self) -> bool:
        if not self.redo_stack:
            return False
        c = self.redo_stack.pop()
        c.execute()
        self.undo_stack.append(c)
        return True


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # the undo/redo test
    doc, h = Document(), History()
    h.run(InsertText(doc, 0, "hello"))
    h.run(InsertText(doc, 5, " world"))
    h.run(DeleteText(doc, 0, 6))
    assert doc.text == "world"
    assert h.undo() and doc.text == "hello world"
    assert h.undo() and doc.text == "hello"
    assert len(h.undo_stack) == 1 and len(h.redo_stack) == 2
    assert h.redo() and doc.text == "hello world"
    h.run(InsertText(doc, 11, "!"))
    assert doc.text == "hello world!" and h.redo_stack == [] and not h.redo()
    assert h.undo() and h.undo() and h.undo() and doc.text == "" and not h.undo()

    # macro
    d2, h2 = Document(), History()
    h2.run(InsertText(d2, 0, "Dear Sir,"))
    h2.run(Macro([DeleteText(d2, 5, 3), InsertText(d2, 5, "Asha")]))
    assert d2.text == "Dear Asha,"
    h2.undo()
    assert d2.text == "Dear Sir,"

    # stored calls, run later
    ran: list[str] = []
    jobs = [partial(ran.append, "mail sent"), partial(ran.append, "invoice made")]
    assert ran == []
    for job in jobs:
        job()
    assert ran == ["mail sent", "invoice made"]

    with ThreadPoolExecutor(max_workers=1) as pool:
        words = pool.submit(lambda: len("hello brave new world".split()))
        assert words.result() == 4

    print("undo/redo: world -> hello world -> hello -> redo -> hello world; a new edit cleared redo")
    print("commands: OK")


if __name__ == "__main__":
    main()
