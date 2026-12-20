"""Bump-pointer allocation with TLABs, the way a JVM fills its young generation.

Mirrors code/41-memory-management/BumpAllocator.java and page 41 #bump.
The free space is one range [top, end); allocating moves top forward. A shared Eden hands out
whole TLABs (thread-local allocation buffers) with one CAS; inside its TLAB a thread bumps a
plain field. Addresses only, no backing memory, as in the Java.

Python differences: no user-level CAS, so Eden.claim emulates it with a lock (the retry loop
is kept to mirror the Java). CPython itself does not bump-allocate: small objects come from
pymalloc, which carves 16-byte size classes out of pools and arenas (closer to a slab
allocator), and objects never move. sys.getsizeof shows what one object costs; the test
prints a few values (they vary between CPython versions, so they are not asserted exactly).
"""
from __future__ import annotations

import sys
import threading

ALIGN = 8                                           # HotSpot aligns objects to 8 bytes


def align(n: int) -> int:
    return (n + ALIGN - 1) & -ALIGN


class Eden:
    """The shared space. Many threads take TLAB-sized chunks from it."""

    def __init__(self, size: int) -> None:
        self.end = size
        self.top = 0
        self._lock = threading.Lock()

    def _cas_top(self, expect: int, update: int) -> bool:
        with self._lock:                            # CAS emulation
            if self.top == expect:
                self.top = update
                return True
            return False

    def claim(self, size: int) -> int:
        """Claim [start, start + size) or return -1 when eden is full."""
        while True:
            t = self.top
            if t + size > self.end:
                return -1                           # full: time for a young GC
            if self._cas_top(t, t + size):
                return t

    def reset(self) -> None:
        self.top = 0                                # after a copying GC, eden is empty again


class Tlab:
    """One thread's buffer. Not shared, so top is a plain attribute."""

    def __init__(self, eden: Eden, tlab_size: int) -> None:
        self.eden, self.tlab_size = eden, tlab_size
        self.top = self.end = 0                     # empty until the first refill
        self.refills = self.wasted = 0

    def allocate(self, n: int) -> int:
        """Returns the address of a new object, or -1 if eden is exhausted."""
        size = align(n)
        if self.top + size <= self.end:             # fast path: a compare and an add
            addr = self.top
            self.top += size
            return addr
        if size > self.tlab_size // 2:
            return self.eden.claim(size)            # big object: straight to eden
        self.wasted += self.end - self.top          # the unused tail of the old TLAB
        start = self.eden.claim(self.tlab_size)     # slow path: one CAS for a new TLAB
        if start < 0:
            return -1
        self.refills += 1
        self.top, self.end = start + size, start + self.tlab_size
        return start


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert align(1) == 8 and align(8) == 8 and align(12) == 16 and align(24) == 24

    # 1. One thread: addresses are consecutive and aligned.
    eden = Eden(1024)
    t = Tlab(eden, 256)
    assert t.allocate(12) == 0                      # 12 -> 16 bytes
    assert t.allocate(24) == 16
    assert t.allocate(16) == 40 and t.refills == 1

    # 2. A big object bypasses the TLAB.
    big = t.allocate(240)                           # does not fit in the 200 bytes left
    assert big == 256, "claimed from eden after the first TLAB"

    # 3. Running out: allocate until -1, then a "GC" resets eden.
    n = 0
    while t.allocate(32) >= 0:
        n += 1
    assert n > 0 and eden.top <= eden.end
    eden.reset()
    t.top = t.end = 0
    assert t.allocate(32) == 0

    # 4. Four threads allocate at once. No two objects may overlap.
    shared = Eden(1 << 20)
    spans: list[tuple[int, int]] = []               # list.append is atomic in CPython

    def work() -> None:
        mine = Tlab(shared, 4096)
        for j in range(2000):
            sz = 8 + (j % 5) * 8
            a = mine.allocate(sz)
            if a >= 0:
                spans.append((a, a + align(sz)))

    ts = [threading.Thread(target=work) for _ in range(4)]
    for th in ts:
        th.start()
    for th in ts:
        th.join()
    spans.sort()
    for (_, prev_end), (start, _) in zip(spans, spans[1:]):
        assert prev_end <= start, f"overlap at {start}"
    assert len(spans) == 8000

    # What CPython objects cost (64-bit build; the numbers vary by version, so only printed).
    sizes = {"object()": sys.getsizeof(object()), "int 1": sys.getsizeof(1),
             "empty list": sys.getsizeof([]), "empty dict": sys.getsizeof({})}
    assert all(s > 0 for s in sizes.values())
    print(f"BumpAllocator: OK ({len(spans)} objects, no overlap; CPython sizes in bytes: {sizes})")
