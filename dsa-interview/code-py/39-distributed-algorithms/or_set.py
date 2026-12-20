"""An observed-remove set (OR-set) CRDT: a concurrent add wins over a remove.

Mirrors code/39-distributed-algorithms/OrSet.java and page 39 #crdt.
Every add gets a unique tag; a remove deletes only the tags this replica has seen. After a
merge an element is present if any of its tags survives. Python differences: generic over any
hashable element (typing.Generic), dict of sets replaces Map<E, Set<String>>.
"""
from __future__ import annotations

from collections.abc import Hashable
from typing import Generic, TypeVar

E = TypeVar("E", bound=Hashable)


class OrSet(Generic[E]):
    def __init__(self, replica_id: str) -> None:
        self._replica = replica_id
        self._counter = 0
        self._adds: dict[E, set[str]] = {}       # element -> tags of its adds
        self._removed: set[str] = set()          # tags deleted by some remove

    def add(self, e: E) -> None:
        self._counter += 1
        self._adds.setdefault(e, set()).add(f"{self._replica}:{self._counter}")

    def remove(self, e: E) -> None:
        """Removes the element as this replica sees it now: only the tags it has observed."""
        self._removed |= self._adds.get(e, set())

    def contains(self, e: E) -> bool:
        return bool(self._adds.get(e, set()) - self._removed)

    def elements(self) -> set[E]:
        return {e for e in self._adds if self.contains(e)}

    def merge(self, other: OrSet[E]) -> None:
        """Union of the adds and union of the removed tags: commutative, associative, idempotent."""
        for e, tags in other._adds.items():
            self._adds.setdefault(e, set()).update(tags)
        self._removed |= other._removed


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    a, b = OrSet[str]("A"), OrSet[str]("B")
    a.add("milk")
    b.merge(a)
    assert b.contains("milk")

    # Concurrently: A removes milk, B adds milk again (a new tag A has never seen).
    a.remove("milk")
    b.add("milk")
    assert not a.contains("milk") and b.contains("milk")
    a.merge(b); b.merge(a)
    assert a.contains("milk") and b.contains("milk"), "add wins over a concurrent remove"

    # A remove that has seen every tag does delete the element everywhere.
    a.remove("milk")
    b.merge(a)
    assert not a.contains("milk") and not b.contains("milk")

    # Merge order and repetition do not matter.
    c = OrSet[str]("C")
    c.add("eggs"); c.add("tea"); c.remove("tea")
    x, y = OrSet[str]("X"), OrSet[str]("Y")
    x.merge(a); x.merge(c); x.merge(c)
    y.merge(c); y.merge(a)
    assert x.elements() == y.elements() == {"eggs"}, sorted(x.elements())
    print("OrSet: OK (add wins over a concurrent remove; merges commute)")
