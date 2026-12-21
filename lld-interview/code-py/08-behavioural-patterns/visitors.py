"""Visitor: new operations over a fixed set of node types, without editing the nodes.

Mirrors code/08-behavioural-patterns/Visitors.java and page 08 (Behavioural patterns).
What differs in Python:
- The classic accept/visit pair works the same way.
- ast.NodeVisitor dispatches by name: visit() calls visit_<ClassName> if you wrote one,
  else generic_visit(), which visits the children.
- functools.singledispatch picks a function by the type of the first argument.
- The match statement with class patterns is Python's version of Java 21's
  pattern-matching switch, but nothing checks that every type is covered.
"""
from __future__ import annotations

import ast
from dataclasses import dataclass, field
from functools import singledispatch


# ---------------- classic visitor ----------------
class VFile:
    def __init__(self, name: str, size: int) -> None:
        self.name, self.size = name, size

    def accept(self, v):
        return v.visit_file(self)                    # "I am a file"


class VFolder:
    def __init__(self, name: str, *children) -> None:
        self.name, self.children = name, list(children)

    def accept(self, v):
        return v.visit_folder(self)                  # "I am a folder"


class SizeVisitor:
    def visit_file(self, f: VFile) -> int:
        return f.size

    def visit_folder(self, d: VFolder) -> int:
        return sum(c.accept(self) for c in d.children)


class CountFiles:
    def visit_file(self, f: VFile) -> int:
        return 1

    def visit_folder(self, d: VFolder) -> int:
        return sum(c.accept(self) for c in d.children)


# ---------------- data classes and match ----------------
@dataclass(frozen=True)
class File:
    name: str
    size: int


@dataclass(frozen=True)
class Dir:
    name: str
    children: list = field(default_factory=list)


def size(e) -> int:
    match e:
        case File(size=s):
            return s
        case Dir(children=cs):
            return sum(size(c) for c in cs)
        case _:
            raise TypeError(f"unknown entry {e!r}")    # a missing case shows up only at run time


@singledispatch
def describe(e) -> str:
    raise TypeError(e)


@describe.register
def _(e: File) -> str:
    return f"{e.name} ({e.size})"


@describe.register
def _(e: Dir) -> str:
    return f"{e.name}/ with {len(e.children)} entries"


# ---------------- the standard library: ast.NodeVisitor ----------------
class FunctionCounter(ast.NodeVisitor):
    def __init__(self) -> None:
        self.names: list[str] = []

    def visit_FunctionDef(self, node: ast.FunctionDef) -> None:
        self.names.append(node.name)
        self.generic_visit(node)                     # keep walking into nested functions


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    home = VFolder("home", VFile("notes.txt", 3),
                   VFolder("photos", VFile("a.jpg", 400), VFile("b.jpg", 600)),
                   VFile("todo.md", 7))
    assert home.accept(SizeVisitor()) == 1010 and home.accept(CountFiles()) == 4

    tree = Dir("home", [File("notes.txt", 3), Dir("photos", [File("a.jpg", 400), File("b.jpg", 600)]), File("todo.md", 7)])
    assert size(tree) == 1010
    try:
        size("a string")
        assert False
    except TypeError:
        pass
    assert describe(File("a.jpg", 400)) == "a.jpg (400)"
    assert describe(tree) == "home/ with 3 entries"

    source = "def total(xs):\n    def add(a, b):\n        return a + b\n    return 0\n\ndef tax(x):\n    return x\n"
    fc = FunctionCounter()
    fc.visit(ast.parse(source))
    assert fc.names == ["total", "add", "tax"]

    print("visitor: size 1010, 4 files; match and singledispatch give the same answers")
    print("ast.NodeVisitor found total, add, tax")
    print("visitors: OK")


if __name__ == "__main__":
    main()
