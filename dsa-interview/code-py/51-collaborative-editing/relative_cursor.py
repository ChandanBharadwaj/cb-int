"""A cursor stored as "before character id X" survives remote edits; a plain index does not.

Mirrors code/51-collaborative-editing/RelativeCursor.java and page 51 #presence.
Characters keep ids and deleted ones stay as tombstones, so a relative position can always be
turned back into an index. Python differences: a small dataclass per character and a plain
list; None stands for "at the end", as null does in Java.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass
class Ch:
    id: str
    c: str
    deleted: bool = False


class RelativeCursor:
    def __init__(self, text: str) -> None:
        self.next = 0
        self.list: list[Ch] = []                       # characters in order, tombstones kept
        for c in text:
            self.next += 1
            self.list.append(Ch(f"S{self.next}", c))

    def slot(self, pos: int) -> int:
        """Index in list of the visible character number pos (len(list) for the end)."""
        seen = 0
        for i, ch in enumerate(self.list):
            if not ch.deleted:
                if seen == pos:
                    return i
                seen += 1
        return len(self.list)

    def insert(self, pos: int, s: str) -> None:
        at = self.slot(pos)
        for c in s:
            self.next += 1
            self.list.insert(at, Ch(f"R{self.next}", c))
            at += 1

    def delete(self, pos: int, length: int) -> None:
        for _ in range(length):
            self.list[self.slot(pos)].deleted = True

    def text(self) -> str:
        return "".join(ch.c for ch in self.list if not ch.deleted)

    def to_relative(self, index: int) -> str | None:
        """The id of the character right after the cursor, or None for the end."""
        i = self.slot(index)
        return None if i == len(self.list) else self.list[i].id

    def to_index(self, anchor: str | None) -> int:
        """Count visible characters before the anchor; a deleted anchor still marks its spot."""
        if anchor is None:
            return sum(not ch.deleted for ch in self.list)
        n = 0
        for ch in self.list:
            if ch.id == anchor:
                return n
            if not ch.deleted:
                n += 1
        raise KeyError(f"unknown id {anchor}")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    doc = RelativeCursor("The quick brown fox")
    index = 16                                          # before 'f'
    rel = doc.to_relative(index)
    assert rel == "S17"

    doc.insert(4, "big ")                               # a remote insert before the cursor
    assert doc.text() == "The big quick brown fox"
    assert doc.text()[index] == "o"                     # the plain index now points into "brown"
    assert doc.to_index(rel) == 20 and doc.text()[doc.to_index(rel)] == "f"

    doc.insert(23, "!")                                 # after the cursor: nothing moves
    assert doc.to_index(rel) == 20

    doc.delete(14, 7)                                   # deletes "brown f", including the anchor
    assert doc.text() == "The big quick ox!", doc.text()
    assert doc.to_index(rel) == 14                      # the tombstone keeps its place: before "ox"

    end = doc.to_relative(len(doc.text()))              # a cursor at the end stays at the end
    doc.insert(len(doc.text()), "?")
    assert end is None and doc.to_index(end) == len(doc.text())
    print(f'RelativeCursor: OK (final text "{doc.text()}", cursor survived inserts and a deleted anchor)')
