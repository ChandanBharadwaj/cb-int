"""Prototype in Python: copy.copy, copy.deepcopy, copy hooks and dataclasses.replace.

Mirrors code/06-creational-patterns/Prototypes.java and page 06 (Creational patterns).
What differs in Python:
- The copy module copies any object: copy.copy is shallow, copy.deepcopy copies what the object
  holds, all the way down, and keeps a memo so shared and cyclic references survive.
- A class can control its copies with __copy__ and __deepcopy__ (used below to give each copy a
  fresh id instead of a duplicate).
- For frozen dataclasses, dataclasses.replace(obj, field=value) is the "with-er" (and copy.replace
  does the same from Python 3.13).
"""
from __future__ import annotations

import copy
import dataclasses
import itertools
import sys
from dataclasses import dataclass


class Shape:
    _ids = itertools.count(1)

    def __init__(self, x: int) -> None:
        self.id = next(Shape._ids)
        self.x = x

    def copy(self) -> Shape:
        """The prototype method: a deep copy, with a fresh id."""
        return copy.deepcopy(self)

    def __deepcopy__(self, memo: dict[int, object]) -> Shape:
        clone = copy.copy(self)  # same class, same fields (shallow)
        memo[id(self)] = clone
        for k, v in vars(self).items():
            setattr(clone, k, copy.deepcopy(v, memo))
        clone.id = next(Shape._ids)  # a copy is a new shape, not the same one
        return clone

    def move_by(self, dx: int) -> None:
        self.x += dx


class Circle(Shape):
    def __init__(self, x: int, r: int, color: str) -> None:
        super().__init__(x)
        self.r = r
        self.color = color

    def describe(self) -> str:
        return f"Circle(x={self.x},r={self.r},{self.color})"


class Label(Shape):
    def __init__(self, x: int, text: str) -> None:
        super().__init__(x)
        self.text = text

    def describe(self) -> str:
        return f"Label(x={self.x},{self.text})"


class Group(Shape):
    def __init__(self, name: str, children: list[Shape]) -> None:
        super().__init__(0)
        self.name = name
        self.children = children

    def move_by(self, dx: int) -> None:
        for c in self.children:
            c.move_by(dx)

    def describe(self) -> str:
        return self.name + "[" + ", ".join(c.describe() for c in self.children) + "]"  # type: ignore[attr-defined]


@dataclass(frozen=True)
class Style:
    color: str
    stroke: int


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # Shallow: a new Group object, the same list and the same children.
    logo = Group("logo", [Circle(10, 4, "red"), Label(20, "Tea")])
    shallow = copy.copy(logo)
    assert shallow is not logo and shallow.children is logo.children
    shallow.move_by(100)
    assert logo.describe() == "logo[Circle(x=110,r=4,red), Label(x=120,Tea)]"
    shallow.name = "copy"
    assert logo.name == "logo"

    # Deep: everything copied; the original does not move.
    logo2 = Group("logo", [Circle(10, 4, "red"), Label(20, "Tea")])
    deep = logo2.copy()
    deep.move_by(100)
    assert logo2.describe() == "logo[Circle(x=10,r=4,red), Label(x=20,Tea)]"
    assert deep.describe() == "logo[Circle(x=110,r=4,red), Label(x=120,Tea)]"  # type: ignore[attr-defined]
    assert deep.id != logo2.id and deep.children[0].id != logo2.children[0].id  # type: ignore[attr-defined]

    # deepcopy keeps sharing and cycles: one object referenced twice stays one object.
    dot = Circle(0, 1, "red")
    twin = Group("twin", [dot, dot])
    t2 = copy.deepcopy(twin)
    assert t2.children[0] is t2.children[1] and t2.children[0] is not dot
    loop: list[object] = [1]
    loop.append(loop)
    l2 = copy.deepcopy(loop)
    assert l2[1] is l2

    # Plain containers: the same shallow trap as Java's ArrayList copy.
    order = {"items": ["tea"]}
    again = dict(order)  # also shallow, like copy.copy
    again["items"].append("cake")
    assert order["items"] == ["tea", "cake"]

    # Frozen dataclasses: a copy with one change.
    s1 = Style("red", 1)
    s2 = dataclasses.replace(s1, color="blue")
    assert s1.color == "red" and s2 == Style("blue", 1)
    if sys.version_info >= (3, 13):
        assert copy.replace(s1, stroke=3) == Style("red", 3)  # type: ignore[attr-defined]

    print("shallow: moving the copy moved the original; deep: original untouched, fresh ids")
    print("deepcopy keeps shared objects shared and handles cycles")
    print("dataclasses.replace: a new value with one field changed")
    print("prototypes: OK")


if __name__ == "__main__":
    main()
