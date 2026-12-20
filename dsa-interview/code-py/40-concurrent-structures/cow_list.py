"""A minimal copy-on-write list, the idea behind Java's CopyOnWriteArrayList.

Mirrors code/40-concurrent-structures/CowList.java and page 40 #cow.
Readers read one reference to an immutable tuple and never lock. Every write copies the
tuple under a lock and publishes the copy with one attribute assignment. An iterator keeps
the tuple it started with, so it never sees a change.

What carries over to Python: the pattern itself. Rebinding an attribute is atomic in CPython
(with the GIL, and in free-threaded 3.13+ builds), so a reader always sees either the old or
the new tuple, never a half-built one; that plays the role of Java's `volatile` publish.
What does not: Python has no `volatile` and no documented memory model, and the threads run
one at a time under the GIL, so the reader threads below check correctness, not speed.
Also unlike Java, a plain list does NOT fail fast: appending during a for-loop silently
extends the loop (a dict or set does raise RuntimeError). The test shows both.
"""
from __future__ import annotations

import threading
from collections.abc import Iterator
from typing import Generic, TypeVar

T = TypeVar("T")


class CowList(Generic[T]):
    def __init__(self) -> None:
        self._array: tuple[T, ...] = ()
        self._write_lock = threading.Lock()

    def add(self, value: T) -> None:
        with self._write_lock:                        # writers queue up; readers never wait
            self._array = self._array + (value,)      # O(n) copy, then publish by rebinding

    def remove(self, value: T) -> bool:
        with self._write_lock:
            old = self._array
            for i, v in enumerate(old):
                if v == value:
                    self._array = old[:i] + old[i + 1:]
                    return True
            return False

    def __getitem__(self, i: int) -> T:
        return self._array[i]

    def __len__(self) -> int:
        return len(self._array)

    def __iter__(self) -> Iterator[T]:
        return iter(self._array)                      # one read, then a private snapshot


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # Python's list does not fail fast: the loop silently picks up the appended item.
    plain = ["a", "b", "c"]
    seen_plain = []
    for s in plain:
        seen_plain.append(s)
        if s == "a":
            plain.append("d")
    assert seen_plain == ["a", "b", "c", "d"], "a list grows under its own for-loop"
    # A dict does fail fast, like Java's ArrayList.
    d = dict.fromkeys("abc")
    try:
        for k in d:
            d["d"] = None
        raise AssertionError("expected RuntimeError")
    except RuntimeError:
        pass

    # The copy-on-write list keeps iterating over the snapshot.
    cow: CowList[str] = CowList()
    for s in "abc":
        cow.add(s)
    visited = 0
    for s in cow:
        visited += 1
        if s == "a":
            cow.add("d")
            cow.remove("b")
    assert visited == 3, "the loop sees the three items it started with, including b"
    assert len(cow) == 3 and (cow[0], cow[1], cow[2]) == ("a", "c", "d")

    # Threads: a writer adds 0..9999 while readers iterate. Each snapshot is a prefix 0..k-1.
    listeners: CowList[int] = CowList()
    n = 10_000
    go = threading.Event()                            # plays CountDownLatch(1)
    bad = [False]

    def writer() -> None:
        go.wait()
        for i in range(n):
            listeners.add(i)

    def reader() -> None:
        go.wait()
        for _ in range(200):
            for expect, v in enumerate(listeners):
                if v != expect:
                    bad[0] = True

    ts = [threading.Thread(target=writer)] + [threading.Thread(target=reader) for _ in range(3)]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join()
    assert not bad[0], "a reader saw a gap or a reordering"
    assert len(listeners) == n
    print(f"CowList: OK (iterators keep their snapshot; {n} concurrent adds, readers saw only prefixes)")
