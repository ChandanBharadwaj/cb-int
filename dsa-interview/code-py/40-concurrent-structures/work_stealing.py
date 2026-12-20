"""A tiny work-stealing pool that sums an array, plus the concurrent.futures way to do it.

Mirrors code/40-concurrent-structures/WorkStealing.java and page 40 #stealing.
Each worker owns a deque. It pushes the halves it splits off onto the FRONT and takes its next
task from the FRONT (newest first). An idle worker steals from the BACK of another worker's
deque, where the oldest and biggest pieces sit. ForkJoinPool works the same way.

What carries over: the deque discipline and the split tree (the test checks that the number
of tasks is the same however the work is stolen). collections.deque stands in for
ConcurrentLinkedDeque: appendleft/popleft/pop are each atomic in CPython. What does not: the
speed-up. Summing is CPU-bound, and under the GIL four threads take turns rather than run in
parallel (free-threaded 3.13+ builds change that, but are optional); worker 0 often finishes
before the others get a turn, so a run may steal nothing. Python has no
ForkJoinPool; the counterpart shown is concurrent.futures: split into chunks up front and
executor.map them. Do not fork/join recursively inside a bounded ThreadPoolExecutor: a task
that waits for its own subtask can take the last worker and deadlock, which ForkJoinPool
avoids by running the joined task itself. For CPU-bound work use ProcessPoolExecutor.
`pending` is a lock-protected int, because Python has no AtomicInteger.
"""
from __future__ import annotations

import threading
import time
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from typing import NamedTuple

LEAF = 1_000


class Range(NamedTuple):
    lo: int
    hi: int


class Counter:
    """A lock-protected int: the Python stand-in for AtomicInteger/AtomicLong."""

    def __init__(self, v: int = 0) -> None:
        self.value = v
        self._lock = threading.Lock()

    def add(self, d: int) -> None:
        with self._lock:
            self.value += d


def run(data: list[int], workers: int) -> tuple[int, int, int]:
    """Returns (total, steals, tasks)."""
    deques: list[deque[Range]] = [deque() for _ in range(workers)]
    total, pending, steals, tasks = Counter(), Counter(1), Counter(), Counter()
    deques[0].appendleft(Range(0, len(data)))

    def worker(me: int) -> None:
        mine = deques[me]
        while pending.value > 0:
            r = None
            try:
                r = mine.popleft()                                  # own work: newest first
            except IndexError:
                for v in range(1, workers):
                    try:
                        r = deques[(me + v) % workers].pop()        # steal: oldest first
                        steals.add(1)
                        break
                    except IndexError:
                        pass
            if r is None:
                time.sleep(0)                                       # Thread.onSpinWait
                continue
            tasks.add(1)
            while r.hi - r.lo > LEAF:                               # split: keep the left half,
                mid = (r.lo + r.hi) // 2                            # offer the right half
                pending.add(1)
                mine.appendleft(Range(mid, r.hi))
                r = Range(r.lo, mid)
            total.add(sum(data[r.lo:r.hi]))
            pending.add(-1)                                         # this range is finished

    ts = [threading.Thread(target=worker, args=(w,)) for w in range(workers)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    return total.value, steals.value, tasks.value


def chunked_sum(data: list[int], workers: int) -> int:
    """The concurrent.futures counterpart: fixed chunks, no recursion inside the pool."""
    chunks = [(i, min(i + LEAF, len(data))) for i in range(0, len(data), LEAF)]
    with ThreadPoolExecutor(max_workers=workers) as pool:
        return sum(pool.map(lambda c: sum(data[c[0]:c[1]]), chunks))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    data = [i % 97 for i in range(100_000)]
    expected = sum(data)

    got, steals, one_worker_tasks = run(data, 1)
    assert got == expected and steals == 0, "one worker: nothing to steal"
    for _ in range(5):
        got, steals, tasks = run(data, 4)
        assert got == expected
        assert tasks == one_worker_tasks, "the same split tree, whoever runs each piece"
        assert steals <= tasks
    assert chunked_sum(data, 4) == expected
    print(f"WorkStealing: OK ({one_worker_tasks} tasks per run; last 4-worker run stole {steals})")
