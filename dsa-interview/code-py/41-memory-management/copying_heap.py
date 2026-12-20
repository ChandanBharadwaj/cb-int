"""A semispace copying collector (C. J. Cheney, 1970) over a flat array of ints.

Mirrors code/41-memory-management/CopyingHeap.java and page 41 #tracing.
The array is two halves. New objects are bump-allocated in from-space. A collection copies
every reachable object into to-space, breadth first, using to-space itself as the queue (scan
chases free); then the halves swap roles. Garbage is never touched. An object is
[n, field1..fieldN]; a copied object's old header becomes -(new_address + 1), a forwarding
address. Python differences: array.array('i') is the int[] heap and slice assignment plays
System.arraycopy. CPython itself never moves an object (id() is its address and C extensions
hold raw pointers), so it cannot use a copying or compacting collector; PyPy can and does.
"""
from __future__ import annotations

from array import array

NIL = -1


class CopyingHeap:
    def __init__(self, semi_words: int) -> None:
        self.semi = semi_words
        self.mem = array("i", [0]) * (2 * semi_words)
        self.frm = 0                                   # from-space start (`from` is a keyword)
        self.top = 0                                   # bump pointer
        self.roots: list[int] = []
        self.copied = 0
        self._free = 0                                 # next free word in to-space during a collection

    def alloc(self, n_fields: int) -> int:
        if self.top + 1 + n_fields > self.frm + self.semi:
            self.collect()
            if self.top + 1 + n_fields > self.frm + self.semi:
                return NIL
        a = self.top
        self.top += 1 + n_fields                       # bump the pointer
        self.mem[a] = n_fields
        self.mem[a + 1:a + 1 + n_fields] = array("i", [NIL]) * n_fields
        return a

    def _copy(self, a: int) -> int:
        """Copy one object to to-space unless it was copied already. Returns its new address."""
        if a == NIL:
            return NIL
        mem = self.mem
        if mem[a] < 0:
            return -mem[a] - 1                         # forwarded: follow it
        n, to = mem[a], self._free
        mem[to:to + 1 + n] = mem[a:a + 1 + n]
        self._free += 1 + n
        self.copied += 1
        mem[a] = -to - 1                               # leave a forwarding address behind
        return to

    def collect(self) -> None:
        to_start = self.semi if self.frm == 0 else 0
        self._free = scan = to_start
        self.copied = 0
        self.roots = [self._copy(r) for r in self.roots]   # 1. copy what the roots point at
        mem = self.mem
        while scan < self._free:                       # 2. scan copied objects in order
            n = mem[scan]
            for i in range(1, n + 1):
                mem[scan + i] = self._copy(mem[scan + i])
            scan += 1 + n                              #    their children join the queue
        self.frm, self.top = to_start, self._free      # 3. swap: old from-space is all free


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    h = CopyingHeap(32)
    A, junk1, B, junk2, C = h.alloc(2), h.alloc(3), h.alloc(1), h.alloc(2), h.alloc(0)
    h.mem[A + 1], h.mem[A + 2], h.mem[B + 1] = B, C, A    # A <-> B cycle, A -> C
    h.mem[junk1 + 1] = junk2                              # garbage that points at garbage
    h.roots.append(A)
    assert h.top == 3 + 4 + 2 + 3 + 1
    h.collect()
    assert h.frm == 32 and h.copied == 3 and h.top == 32 + 3 + 2 + 1, "only A, B, C copied"
    a = h.roots[0]
    b, c = h.mem[a + 1], h.mem[a + 2]
    assert (a, b, c) == (32, 35, 37), "breadth-first order: A, then its children B and C"
    assert h.mem[b + 1] == a, "the cycle survives, pointing at the new A"

    # Allocation after a GC continues right after the survivors, and the halves swap back.
    d = h.alloc(1)
    h.mem[d + 1] = c
    h.mem[c] = 0
    h.roots.append(d)
    h.collect()
    assert h.frm == 0 and h.copied == 4
    a2, d2 = h.roots
    assert h.mem[h.mem[a2 + 2]] == 0 and h.mem[d2 + 1] == h.mem[a2 + 2], "C copied once, shared by A and D"

    # Filling from-space triggers a collection; garbage costs nothing to reclaim.
    g = CopyingHeap(16)
    keep = g.alloc(1)
    g.roots.append(keep)
    for _ in range(100):
        assert g.alloc(2) != NIL, "garbage is reclaimed on every GC"
    assert g.roots[0] == g.frm or g.copied >= 1
    print("CopyingHeap: OK (only live objects are copied, breadth first; cycles and sharing survive)")
