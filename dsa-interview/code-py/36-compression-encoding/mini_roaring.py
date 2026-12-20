"""A small Roaring bitmap: top 16 bits pick a chunk; each chunk is an ARRAY, BITMAP or RUN container.

Mirrors code/36-compression-encoding/MiniRoaring.java and page 36 #roaring.
Python differences: a sorted list + bisect is the array container, a bytearray(8192) the
bitmap; a dict keyed by chunk replaces the TreeMap (order is not needed here). Sizes are the
same byte accounting as the Java (what a compact implementation would store), not CPython's
actual object overhead.
"""
from __future__ import annotations

import bisect
import random
from collections.abc import Iterator

ARRAY_MAX = 4096   # 4,096 values * 2 bytes = 8,192 bytes = one bitmap


class Container:
    def __init__(self) -> None:
        self.array: list[int] | None = []      # sorted low 16 bits, while not a bitmap or runs
        self.bitmap: bytearray | None = None   # 65,536 bits when dense
        self.runs: list[tuple[int, int]] | None = None   # (start, length - 1) pairs, read-only form
        self.size = 0

    def kind(self) -> str:
        return "RUN" if self.runs is not None else "BITMAP" if self.bitmap is not None else "ARRAY"

    def bytes(self) -> int:
        if self.runs is not None:
            return 2 + 4 * len(self.runs)
        return 8192 if self.bitmap is not None else 2 * self.size

    def contains(self, low: int) -> bool:
        if self.runs is not None:              # binary search over run starts
            i = bisect.bisect_right(self.runs, (low, 1 << 16)) - 1
            return i >= 0 and low <= self.runs[i][0] + self.runs[i][1]
        if self.bitmap is not None:
            return bool(self.bitmap[low >> 3] & (1 << (low & 7)))
        i = bisect.bisect_left(self.array, low)
        return i < len(self.array) and self.array[i] == low

    def values(self) -> Iterator[int]:
        if self.runs is not None:
            for start, extra in self.runs:
                yield from range(start, start + extra + 1)
        elif self.bitmap is not None:
            for byte_index, byte in enumerate(self.bitmap):
                while byte:
                    low_bit = byte & -byte
                    yield byte_index * 8 + low_bit.bit_length() - 1
                    byte ^= low_bit
        else:
            yield from self.array

    def add(self, low: int) -> None:
        if self.runs is not None:
            self._unrun()
        if self.bitmap is not None:
            mask = 1 << (low & 7)
            if not self.bitmap[low >> 3] & mask:
                self.bitmap[low >> 3] |= mask
                self.size += 1
            return
        i = bisect.bisect_left(self.array, low)
        if i < len(self.array) and self.array[i] == low:
            return                              # already present
        if self.size == ARRAY_MAX:              # the array would pass 8 KB: switch to bits
            self.bitmap = bytearray(8192)
            for v in self.array:
                self.bitmap[v >> 3] |= 1 << (v & 7)
            self.array = None
            self.add(low)
            return
        self.array.insert(i, low)               # insertion point keeps the array sorted
        self.size += 1

    def run_optimize(self) -> None:
        """Switch to run form if that is the smallest of the three."""
        if self.runs is not None:
            return
        runs: list[tuple[int, int]] = []
        for v in self.values():                 # values come out sorted
            if runs and runs[-1][0] + runs[-1][1] + 1 == v:
                runs[-1] = (runs[-1][0], runs[-1][1] + 1)
            else:
                runs.append((v, 0))
        if 2 + 4 * len(runs) < self.bytes():
            self.runs, self.array, self.bitmap = runs, None, None

    def _unrun(self) -> None:
        """Back to array or bitmap form so that add() can change it."""
        values = list(self.values())
        self.runs, self.array, self.size = None, [], 0
        for v in values:
            self.add(v)


class MiniRoaring:
    def __init__(self) -> None:
        self.chunks: dict[int, Container] = {}   # key = top 16 bits

    def add(self, x: int) -> None:
        self.chunks.setdefault(x >> 16, Container()).add(x & 0xFFFF)

    def __contains__(self, x: int) -> bool:
        c = self.chunks.get(x >> 16)
        return c is not None and c.contains(x & 0xFFFF)

    def cardinality(self) -> int:
        return sum(c.size for c in self.chunks.values())

    def bytes(self) -> int:
        return sum(4 + c.bytes() for c in self.chunks.values())   # 4 = key + count

    def run_optimize(self) -> None:
        for c in self.chunks.values():
            c.run_optimize()

    def kind_of(self, chunk: int) -> str:
        c = self.chunks.get(chunk)
        return "NONE" if c is None else c.kind()


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    r = MiniRoaring()
    # Chunk 0: 1,000 scattered values. Chunk 1: every other value. Chunk 2: one long run.
    for i in range(1000):
        r.add(i * 61)
    for i in range(0, 65536, 2):
        r.add(65536 + i)
    for i in range(100, 50_100):
        r.add(2 * 65536 + i)

    assert (r.kind_of(0), r.kind_of(1), r.kind_of(2), r.kind_of(3)) == ("ARRAY", "BITMAP", "BITMAP", "NONE")
    assert r.cardinality() == 1000 + 32_768 + 50_000
    r.run_optimize()
    assert r.kind_of(0) == "ARRAY", "1,000 separate values: 2,000 bytes as an array, 4,002 as runs"
    assert r.kind_of(1) == "BITMAP", "32,768 runs of length 1 would need 131,074 bytes"
    assert r.kind_of(2) == "RUN", "one run needs 6 bytes instead of 8,192"
    assert r.bytes() == (4 + 2000) + (4 + 8192) + (4 + 6), r.bytes()
    assert r.bytes() * 25 < 4 * r.cardinality(), "under 1/25 of a plain int[]"

    assert 61 in r and 62 not in r and 65536 in r and 65537 not in r
    assert 2 * 65536 + 100 in r and 2 * 65536 + 50_099 in r
    assert 2 * 65536 + 99 not in r and 2 * 65536 + 50_100 not in r
    r.add(2 * 65536 + 60_000)                  # adding to a run container converts it back first
    assert 2 * 65536 + 60_000 in r and 2 * 65536 + 25_000 in r and r.cardinality() == 83_769

    # The switch from array to bitmap happens on value number 4,097.
    edge = MiniRoaring()
    for i in range(4096):
        edge.add(i * 3)
    assert edge.kind_of(0) == "ARRAY" and edge.bytes() == 4 + 8192
    edge.add(65_000)
    assert edge.kind_of(0) == "BITMAP" and edge.bytes() == 4 + 8192 and edge.cardinality() == 4097

    # Agreement with a plain set on random data, before and after run_optimize.
    rnd = random.Random(36)
    m = MiniRoaring()
    truth = set()
    for _ in range(40_000):
        x = rnd.randrange(300_000)
        m.add(x)
        truth.add(x)
    for x in range(200_000, 230_000):
        m.add(x)
        truth.add(x)
    for pass_no in range(2):
        for x in range(300_000):
            assert (x in m) == (x in truth), f"mismatch at {x} in pass {pass_no}"
        m.run_optimize()

    print(f"MiniRoaring: all checks passed. {r.cardinality()} values in {r.bytes()} bytes "
          f"(plain int[]: {4 * r.cardinality()})")
