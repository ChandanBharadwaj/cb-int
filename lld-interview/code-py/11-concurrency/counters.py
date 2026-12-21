"""Read-modify-write, compare-and-set, per-key counting, and the same race in asyncio.

Mirrors code/11-concurrency/Counters.java and page 11 (Concurrency in LLD).
- count += 1 is read, add, write. A Barrier between the read and the write makes two
  threads both read 0 and both write 1: one update is lost, every time.
- A compare-and-set retry loop (CasInt) and a plain Lock both count 8 x 20,000 exactly.
- Per-key counts: "get then set" on a dict loses a sale when forced; doing the whole
  read-add-write under one lock (the Python form of ConcurrentHashMap.merge) does not.
- asyncio: one thread, but a coroutine that awaits between its read and its write lets
  another coroutine run in the gap. asyncio.Lock closes the gap.
What differs in Python:
- There is no AtomicInteger or LongAdder in the standard library. CasInt is a small class
  with its own Lock, so it shows the retry loop's shape, not its speed.
- With the GIL a plain `x += 1` race is rare to observe on recent CPython versions, because
  thread switches happen only at certain points; it is still not one step. On the
  free-threaded build, or with a forced gap as here, the update is lost.
- asyncio.Lock is for coroutines in one event loop and is not thread-safe; threading.Lock
  is for threads. Do not mix them up.
"""
from __future__ import annotations

import asyncio
import threading
from typing import Callable


def _nothing() -> None:
    pass


class PlainCounter:
    """BAD: read, then write."""

    def __init__(self, gap: Callable[[], None] = _nothing) -> None:
        self.value = 0
        self.gap = gap

    def increment(self) -> None:
        seen = self.value  # read
        self.gap()
        self.value = seen + 1  # write: overwrites anyone who wrote in between


class CasInt:
    """An integer with compare_and_set, the stand-in for AtomicInteger."""

    def __init__(self) -> None:
        self._v = 0
        self._lock = threading.Lock()
        self.retries = 0

    def get(self) -> int:
        return self._v

    def compare_and_set(self, expected: int, new: int) -> bool:
        with self._lock:
            if self._v != expected:
                return False
            self._v = new
            return True

    def increment(self) -> int:
        while True:
            seen = self.get()
            if self.compare_and_set(seen, seen + 1):
                return seen + 1
            with self._lock:
                self.retries += 1  # someone else won; read again and retry


class LockedCounts:
    """GOOD: per-key counts with the whole read-add-write under one lock."""

    def __init__(self) -> None:
        self._counts: dict[str, int] = {}
        self._lock = threading.Lock()

    def sell(self, show: str) -> None:
        with self._lock:
            self._counts[show] = self._counts.get(show, 0) + 1

    def snapshot(self) -> dict[str, int]:
        with self._lock:
            return dict(self._counts)


def sell_get_set(sold: dict[str, int], show: str, gap: Callable[[], None]) -> None:
    """BAD: each dict call is fine; the pair is not."""
    n = sold.get(show, 0)
    gap()
    sold[show] = n + 1


def in_threads(n: int, body: Callable[[int], None]) -> None:
    go = threading.Event()

    def run(i: int) -> None:
        go.wait()
        body(i)

    ts = [threading.Thread(target=run, args=(i,)) for i in range(n)]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join()


async def async_counts() -> tuple[int, int]:
    """Two coroutines add 1 to a shared balance, with an await between read and write."""
    state = {"plain": 0, "locked": 0}
    lock = asyncio.Lock()

    async def add_plain() -> None:
        seen = state["plain"]
        await asyncio.sleep(0)  # e.g. a database call: the other coroutine runs here
        state["plain"] = seen + 1

    async def add_locked() -> None:
        async with lock:
            seen = state["locked"]
            await asyncio.sleep(0)
            state["locked"] = seen + 1

    await asyncio.gather(add_plain(), add_plain())
    await asyncio.gather(add_locked(), add_locked())
    return state["plain"], state["locked"]


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. lost update, forced: both threads read 0 before either writes
    barrier = threading.Barrier(2)
    plain = PlainCounter(lambda: barrier.wait())
    in_threads(2, lambda i: plain.increment())
    assert plain.value == 1, "two increments, but one was lost"

    # 2. the CAS loop and a plain lock: 8 threads x 20,000 increments, none lost
    cas = CasInt()
    in_threads(8, lambda i: [cas.increment() for _ in range(20_000)])
    assert cas.get() == 160_000

    # 3. get-then-set on a dict loses a sale, forced with a barrier
    racy: dict[str, int] = {}
    b2 = threading.Barrier(2)
    in_threads(2, lambda i: sell_get_set(racy, "show-7", lambda: b2.wait()))
    assert racy["show-7"] == 1, "two sales, one lost"

    # 4. the locked read-add-write: 8 threads x 5,000 sales over 4 shows
    counts = LockedCounts()
    in_threads(8, lambda i: [counts.sell(f"show-{n % 4}") for n in range(5_000)])
    snap = counts.snapshot()
    assert sum(snap.values()) == 40_000 and all(v == 10_000 for v in snap.values())

    # 5. asyncio: one thread, the same lost update across an await, fixed by asyncio.Lock
    lost, kept = asyncio.run(async_counts())
    assert lost == 1 and kept == 2

    print("count += 1 with a forced gap: 2 increments, value 1 (lost update)")
    print(f"CAS loop: 160000 of 160000, {cas.retries} retries (changes from run to run)")
    print("dict get+set: 2 sales, 1 counted; locked read-add-write: 4 shows x 10000 = 40000")
    print("asyncio: await between read and write -> 1 of 2; with asyncio.Lock -> 2 of 2")
    print("counters: OK")


if __name__ == "__main__":
    main()
