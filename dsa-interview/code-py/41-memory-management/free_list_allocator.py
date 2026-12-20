"""A free-list allocator over a flat int array, like a tiny malloc, with first fit and best fit.

Mirrors code/41-memory-management/FreeListAllocator.java and page 41 #freelist.
Every block starts with one header word holding its size (header included). Free blocks keep
the address of the next free block in their second word, so the free list lives inside the
free memory itself, sorted by address, which lets free() coalesce neighbours. Python
difference: array.array('i') is the int[] heap; the logic is index arithmetic, unchanged.
"""
from __future__ import annotations

from array import array
from enum import Enum

NIL, MIN = -1, 2                                       # a free block needs size + next


class Fit(Enum):
    FIRST = "first"
    BEST = "best"


class FreeListAllocator:
    def __init__(self, words: int, fit: Fit) -> None:
        self.heap = array("i", [0]) * words
        self.fit = fit
        self.heap[0], self.heap[1] = words, NIL        # one free block covers everything
        self.free_head = 0

    def _blocks(self):
        b = self.free_head
        while b != NIL:
            yield b
            b = self.heap[b + 1]

    def malloc(self, n: int) -> int:
        """Returns the address of n usable words, or NIL if no free block is big enough."""
        heap = self.heap
        need = max(MIN, n + 1)                         # + 1 for the header
        best = best_prev = NIL
        p = NIL
        for b in self._blocks():
            if heap[b] >= need:
                if best == NIL or heap[b] < heap[best]:
                    best, best_prev = b, p
                if self.fit is Fit.FIRST:
                    break                              # first fit: stop at the first that fits
            p = b
        if best == NIL:
            return NIL
        b, size, nxt = best, heap[best], heap[best + 1]
        if size - need >= MIN:                         # split: the tail stays free
            rest = b + need
            heap[rest], heap[rest + 1] = size - need, nxt
            nxt = rest
            heap[b] = need
        if best_prev == NIL:
            self.free_head = nxt
        else:
            heap[best_prev + 1] = nxt
        return b + 1                                   # the caller's words start after the header

    def free(self, p: int) -> None:
        heap = self.heap
        b, prev, cur = p - 1, NIL, self.free_head
        while cur != NIL and cur < b:
            prev, cur = cur, heap[cur + 1]
        heap[b + 1] = cur                              # insert in address order
        if prev == NIL:
            self.free_head = b
        else:
            heap[prev + 1] = b
        if cur != NIL and b + heap[b] == cur:          # merge with the block after
            heap[b] += heap[cur]
            heap[b + 1] = heap[cur + 1]
        if prev != NIL and prev + heap[prev] == b:     # merge with the block before
            heap[prev] += heap[b]
            heap[prev + 1] = heap[b + 1]

    def total_free(self) -> int:
        return sum(self.heap[b] for b in self._blocks())

    def largest_free(self) -> int:
        return max((self.heap[b] for b in self._blocks()), default=0)

    def free_blocks(self) -> int:
        return sum(1 for _ in self._blocks())


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. Fragmentation: 16 words free in total, but no single hole of 11.
    a = FreeListAllocator(32, Fit.FIRST)
    p1, p2, p3, p4 = a.malloc(7), a.malloc(7), a.malloc(7), a.malloc(7)
    assert (p1, p2, p3, p4) == (1, 9, 17, 25) and a.free_head == NIL
    a.free(p1); a.free(p3)
    assert a.total_free() == 16 and a.largest_free() == 8 and a.free_blocks() == 2
    assert a.malloc(10) == NIL, "enough memory in total, but it is in pieces"
    a.free(p2)                                         # neighbours on both sides are free
    assert a.free_blocks() == 1 and a.largest_free() == 24, "three blocks coalesced into one"
    assert a.malloc(10) == 1

    # 2. First fit and best fit choose different holes.
    for f in Fit:
        h = FreeListAllocator(40, f)
        x1, g1, x2, g2 = h.malloc(9), h.malloc(1), h.malloc(4), h.malloc(1)
        h.free(x1); h.free(x2)                         # holes of 10 and 5 words
        got = h.malloc(3)                              # needs 4
        if f is Fit.FIRST:
            assert got == x1, "first fit takes the 10-word hole"
        else:
            assert got == x2, "best fit takes the 5-word hole"
        assert g1 > 0 and g2 > 0

    # 3. Free everything in any order and one block remains.
    c = FreeListAllocator(64, Fit.BEST)
    ps = [c.malloc(1 + i * 2) for i in range(6)]
    for i in (3, 0, 5, 1, 4, 2):
        c.free(ps[i])
    assert c.free_blocks() == 1 and c.total_free() == 64
    print("FreeListAllocator: OK (fragmentation, coalescing, first fit vs best fit)")
