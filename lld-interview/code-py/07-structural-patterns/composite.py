"""Composite: files and folders share one interface, so size() works on either.

Mirrors code/07-structural-patterns/Composite.java and page 07 (Structural patterns).
What differs in Python:
- The shared interface is an ABC here; a typing.Protocol would work as well.
- Python 3.10+ match statements give the "sealed types + switch" alternative shown in Java.
- Standard library composite: xml.etree.ElementTree.Element holds child Elements, and
  Element.iter() walks the whole tree from any node.
"""
from __future__ import annotations

import xml.etree.ElementTree as ET
from abc import ABC, abstractmethod
from dataclasses import dataclass, field


class FsNode(ABC):
    @property
    @abstractmethod
    def name(self) -> str: ...

    @abstractmethod
    def size(self) -> int: ...

    @abstractmethod
    def file_count(self) -> int: ...

    def render(self, indent: str = "") -> str:
        return f"{indent}{self.name} ({self.size()})"


class FileNode(FsNode):
    def __init__(self, name: str, size: int) -> None:
        self._name = name
        self._size = size

    @property
    def name(self) -> str:
        return self._name

    def size(self) -> int:
        return self._size

    def file_count(self) -> int:
        return 1


class Folder(FsNode):
    def __init__(self, name: str) -> None:
        self._name = name
        self._children: list[FsNode] = []

    @property
    def name(self) -> str:
        return self._name + "/"

    def add(self, child: FsNode) -> Folder:
        if child is self:
            raise ValueError("a folder cannot hold itself")
        self._children.append(child)
        return self

    def size(self) -> int:
        return sum(c.size() for c in self._children)  # a file answers; a folder recurses

    def file_count(self) -> int:
        return sum(c.file_count() for c in self._children)

    def render(self, indent: str = "") -> str:
        lines = [super().render(indent)] + [c.render(indent + "  ") for c in self._children]
        return "\n".join(lines)


class DiskUsage:
    """The client: it never asks whether a node is a file or a folder."""

    def report(self, node: FsNode) -> str:
        return f"{node.name} uses {node.size()} bytes"


# ---------------- pricing bundles ----------------
@dataclass(frozen=True)
class Item:
    name: str
    paise: int

    def price(self) -> int:
        return self.paise


@dataclass(frozen=True)
class Bundle:
    name: str
    discount_percent: int
    parts: tuple[Item | Bundle, ...] = field(default=())

    def price(self) -> int:
        return sum(p.price() for p in self.parts) * (100 - self.discount_percent) // 100


# ---------------- match-statement alternative ----------------
@dataclass(frozen=True)
class Leaf:
    size: int


@dataclass(frozen=True)
class Dir:
    kids: tuple[Leaf | Dir, ...]


def size_of(n: Leaf | Dir) -> int:
    match n:
        case Leaf(size=s):
            return s
        case Dir(kids=kids):
            return sum(size_of(k) for k in kids)
    raise TypeError(n)


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    root = (
        Folder("home")
        .add(FileNode("notes.txt", 3))
        .add(Folder("photos").add(FileNode("a.jpg", 5)).add(FileNode("b.jpg", 7)))
        .add(Folder("empty"))
    )
    assert root.size() == 15 and root.file_count() == 3
    selection: list[FsNode] = [FileNode("cv.pdf", 2), root]
    assert sum(n.size() for n in selection) == 17  # one file and a whole tree, treated alike
    assert DiskUsage().report(root) == "home/ uses 15 bytes"
    assert DiskUsage().report(FileNode("cv.pdf", 2)) == "cv.pdf uses 2 bytes"
    assert root.render() == "\n".join([
        "home/ (15)",
        "  notes.txt (3)",
        "  photos/ (12)",
        "    a.jpg (5)",
        "    b.jpg (7)",
        "  empty/ (0)",
    ])
    try:
        root.add(root)
        refused = False
    except ValueError:
        refused = True
    assert refused

    tea, mug, spoon = Item("tea", 25_000), Item("mug", 40_000), Item("spoon", 5_000)
    tea_set = Bundle("tea set", 10, (tea, mug))
    gift = Bundle("gift box", 20, (tea_set, spoon))
    assert tea_set.price() == 58_500 and gift.price() == 50_800

    assert size_of(Dir((Leaf(3), Dir((Leaf(5), Leaf(7)))))) == 15

    doc = ET.fromstring("<menu><item/><menu><item/><item/></menu></menu>")
    assert [e.tag for e in doc.iter()] == ["menu", "item", "menu", "item", "item"]
    assert len(list(doc.iter("item"))) == 3  # every item at any depth

    print(root.render())
    print("gift box price:", gift.price(), "paise")
    print("composite: OK")


if __name__ == "__main__":
    main()
