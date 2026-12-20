"""A tracing heap over a flat int array, collected by mark-sweep or by mark-compact (LISP2).

Mirrors code/41-memory-management/MarkSweepHeap.java and page 41 #tracing.
Every block starts with a header (size << 2) | FREE | MARK, where size counts the words after
the header; an object's words are its fields (addresses of other objects, or NIL). Because
every block has a header, the heap can be walked from address 0 to the end.

Python notes: array.array('i') is the int[] heap, and a list is the mark stack. CPython's own
collector is different: reference counting frees most objects at once, and the `gc` module
adds a cycle detector that only looks at container objects and finds unreachable cycles by
subtracting internal references (trial deletion) rather than marking from roots; it never
compacts, because CPython objects never move. gc.get_count()/gc.collect() expose it.
"""
from __future__ import annotations

import gc
from array import array

NIL, MARK, FREE = -1, 1, 2


def size(h: int) -> int:
    return h >> 2


class MarkSweepHeap:
    def __init__(self, words: int) -> None:
        self.heap = array("i", [0]) * words
        self.heap[0] = ((words - 1) << 2) | FREE
        self.roots: list[int] = []

    def next(self, a: int) -> int:
        return a + 1 + size(self.heap[a])

    def _walk(self):
        a = 0
        while a < len(self.heap):
            yield a
            a = self.next(a)

    def alloc(self, n_fields: int) -> int:
        """First fit over the whole heap. Returns NIL when no free block is big enough."""
        heap = self.heap
        for a in self._walk():
            h = heap[a]
            if not h & FREE or size(h) < n_fields:
                continue
            rest = size(h) - n_fields
            heap[a] = n_fields << 2                    # an object, not marked
            if rest > 0:
                heap[a + 1 + n_fields] = ((rest - 1) << 2) | FREE   # split off the tail
            for i in range(1, n_fields + 1):
                heap[a + i] = NIL
            return a
        return NIL

    def mark(self) -> int:
        """Mark everything reachable from the roots, with an explicit stack (no recursion)."""
        heap = self.heap
        stack = [r for r in self.roots if r != NIL]
        marked = 0
        while stack:
            a = stack.pop()
            if heap[a] & MARK:
                continue                               # already marked: cycles stop here
            heap[a] |= MARK
            marked += 1
            stack.extend(heap[a + i] for i in range(1, size(heap[a]) + 1) if heap[a + i] != NIL)
        return marked

    def sweep(self) -> int:
        """Walk every block; unmarked objects become free; neighbours merge."""
        heap = self.heap
        freed, last_free = 0, NIL
        for a in self._walk():
            h = heap[a]
            if not h & FREE and not h & MARK:
                heap[a] = h | FREE
                freed += 1
            else:
                heap[a] = h & ~MARK                    # survivor: clear the mark for next time
            if not heap[a] & FREE:
                last_free = NIL
                continue
            if last_free != NIL:                       # merge with the free block just before
                heap[last_free] = ((size(heap[last_free]) + 1 + size(heap[a])) << 2) | FREE
            else:
                last_free = a
        return freed

    def compact(self) -> int:
        """Mark-compact (LISP2): slide live objects to the start of the heap in address order."""
        self.mark()
        heap = self.heap
        fwd: dict[int, int] = {}                       # side table of new addresses
        to = 0
        for a in self._walk():                         # pass 1: compute new addresses
            if heap[a] & MARK:
                fwd[a] = to
                to += 1 + size(heap[a])
        self.roots = [NIL if r == NIL else fwd[r] for r in self.roots]
        for a in self._walk():                         # pass 2: rewrite every reference
            if heap[a] & MARK:
                for i in range(1, size(heap[a]) + 1):
                    if heap[a + i] != NIL:
                        heap[a + i] = fwd[heap[a + i]]
        a = 0
        while a < len(heap):                           # pass 3: move, lowest address first
            n = self.next(a)
            if heap[a] & MARK:
                dst = fwd[a]
                heap[a] &= ~MARK
                heap[dst:dst + n - a] = heap[a:n]
            a = n
        if to < len(heap):
            heap[to] = ((len(heap) - to - 1) << 2) | FREE   # one free block
        return len(fwd)

    def largest_free(self) -> int:
        return max((size(self.heap[a]) for a in self._walk() if self.heap[a] & FREE), default=0)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # Graph: root -> A -> B -> A (cycle), A -> C. D and E are garbage; E -> D.
    h = MarkSweepHeap(40)
    A, D, B, E, C = h.alloc(2), h.alloc(1), h.alloc(1), h.alloc(1), h.alloc(0)
    h.heap[A + 1], h.heap[A + 2], h.heap[B + 1], h.heap[E + 1] = B, C, A, D
    h.roots.append(A)
    assert h.mark() == 3, "A, B, C are reachable; the A-B cycle is marked once"
    assert h.sweep() == 2, "D and E freed"
    assert h.heap[D] & FREE and not h.heap[A] & MARK
    # Free space is now in three pieces: D (2 words), E (2 words), the tail.
    before = h.largest_free()
    assert h.alloc(before + 1) == NIL, "a bigger request fails although enough is free in total"

    # Mark-compact the same heap: live objects slide down, one free block remains.
    h.roots.append(B)
    assert h.compact() == 3
    a2, b2 = h.roots
    assert a2 == 0 and h.heap[a2 + 1] == b2 and h.heap[b2 + 1] == a2, "references rewritten"
    c2 = h.heap[a2 + 2]
    assert size(h.heap[c2]) == 0 and h.next(c2) == 3 + 2 + 1, "A, B, C packed into 6 words"
    assert h.largest_free() == 40 - 6 - 1, "all free space in one block after the objects"
    assert h.alloc(20) == 6

    # Garbage only: everything is freed and merged into one block.
    g = MarkSweepHeap(30)
    for i in range(5):
        g.alloc(i % 3)
    assert g.mark() == 0 and g.sweep() == 5 and g.largest_free() == 29

    # CPython's collector exposes three generation thresholds and counters.
    assert len(gc.get_threshold()) == 3 and len(gc.get_count()) == 3
    print("MarkSweepHeap: OK (mark-sweep frees garbage and cycles; mark-compact leaves one free block)")
