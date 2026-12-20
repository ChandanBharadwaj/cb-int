"""A simplified LongAdder: one base counter, plus striped cells once threads collide.

Mirrors code/40-concurrent-structures/StripedCounter.java and page 40 #counters.
Uncontended, every add goes to base. After a thread loses a CAS on base, it adds to one of
several cells picked by a per-thread hash; losing a CAS on a cell moves it to another cell.
sum() adds base and all cells.

What carries over: the algorithm and why it works. What does not: the reason it exists.
Python has no user-level compare-and-swap, so AtomicLong/AtomicLongArray below emulate CAS
with a lock (the retry logic reads like the Java, but nothing here is lock-free), and with
the GIL only one thread runs at a time, so there is no cache-line contention to spread out and
no padding to do. In Python the honest answer is a lock around an int (or itertools.count(),
whose next() is atomic in CPython). The test keeps the racy `plain += 1` to show that it can
lose updates: `x += 1` is a read, an add and a store, and a thread switch can fall in
between. Under the GIL the CAS on base loses only when a thread switch falls between get()
and compare_and_set(), so whether `contended` flips varies by run; the printed line shows it.
"""
from __future__ import annotations

import itertools
import threading


class AtomicLong:
    """CAS emulation with a lock: Python has no compare-and-swap on plain objects."""

    def __init__(self, value: int = 0) -> None:
        self._value = value
        self._lock = threading.Lock()

    def get(self) -> int:
        return self._value

    def compare_and_set(self, expect: int, update: int) -> bool:
        with self._lock:
            if self._value == expect:
                self._value = update
                return True
            return False

    def increment_and_get(self) -> int:
        with self._lock:
            self._value += 1
            return self._value


class AtomicLongArray:
    def __init__(self, n: int) -> None:
        self._values = [0] * n
        self._lock = threading.Lock()             # one lock for all cells: it is an emulation

    def get(self, i: int) -> int:
        return self._values[i]

    def compare_and_set(self, i: int, expect: int, update: int) -> bool:
        with self._lock:
            if self._values[i] == expect:
                self._values[i] = update
                return True
            return False


class StripedCounter:
    def __init__(self, stripes: int) -> None:
        if stripes.bit_count() != 1:
            raise ValueError("power of two")
        self._base = AtomicLong()
        self._cells = AtomicLongArray(stripes)    # Java pads 16 longs apart; layout is not ours to choose
        self._mask = stripes - 1
        self.contended = False
        self._probe = threading.local()

    def _hash(self) -> int:
        h = getattr(self._probe, "h", None)
        if h is None:
            h = (threading.get_ident() * 0x9E3779B9 | 1) & 0xFFFFFFFF
        return h

    def add(self, x: int) -> None:
        if not self.contended:
            b = self._base.get()
            if self._base.compare_and_set(b, b + x):
                return                            # the cheap path while nobody competes
            self.contended = True                 # a CAS lost: switch to cells for good
        h = self._hash()
        while True:
            i = h & self._mask
            c = self._cells.get(i)
            if self._cells.compare_and_set(i, c, c + x):
                self._probe.h = h
                return
            h ^= (h << 13) & 0xFFFFFFFF           # collided: rehash (32-bit xorshift)
            h ^= h >> 17
            h ^= (h << 5) & 0xFFFFFFFF

    def increment(self) -> None:
        self.add(1)

    def sum(self) -> int:
        """Not an atomic snapshot: adds that run during sum() may or may not be counted."""
        return self._base.get() + sum(self._cells.get(i) for i in range(self._mask + 1))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    one = StripedCounter(4)
    for _ in range(1000):
        one.increment()
    assert one.sum() == 1000 and not one.contended, "a single thread never leaves base"
    one.add(-1000)
    assert one.sum() == 0

    threads, per = 8, 200_000
    striped = StripedCounter(8)
    atomic = AtomicLong()
    counter = itertools.count(1)                  # next() is one C call: atomic in CPython
    last = [0] * threads
    plain = [0]
    start = threading.Barrier(threads)

    def work(t: int) -> None:
        start.wait()
        for _ in range(per):
            striped.increment()
            atomic.increment_and_get()
            last[t] = max(last[t], next(counter))
            plain[0] += 1                         # the broken one: read, add, store

    ts = [threading.Thread(target=work, args=(t,)) for t in range(threads)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()                                  # join: every add is visible after this line
    expected = threads * per
    assert striped.sum() == expected, striped.sum()
    assert atomic.get() == expected and max(last) == expected
    assert plain[0] <= expected, "a racy counter can only lose updates"
    print(f"StripedCounter: OK (plain += 1 reached {plain[0]} of {expected}; contended={striped.contended})")
