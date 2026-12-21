"""A bounded queue between producers and consumers, and the same queue built with a Condition.

Mirrors code/11-concurrency/ProducerConsumer.java and page 11 (Concurrency in LLD).
- queue.Queue(maxsize=5): 2 producers x 200 orders, 3 consumers stopped by one poison pill
  each. put() waits while the queue is full (back-pressure); every order is handled once.
- put(timeout=...) raises queue.Full when the queue stays full, so a caller can answer
  "busy, try again" instead of waiting for ever.
- BoundedBuffer: the same idea written by hand with threading.Condition, to show what
  queue.Queue does for you: wait while full, wait while empty, notify the other side.
- The workers run in a ThreadPoolExecutor, used as a context manager so it is shut down
  and waited for at the end.
What differs in Python:
- No virtual threads. For thousands of tasks that mostly wait, Python uses asyncio
  (one thread, many coroutines); the last check runs 2,000 sleeping coroutines.
- Threads help I/O-bound work (waiting on the network or disk releases the GIL); for
  CPU-bound work on a GIL build, use processes (ProcessPoolExecutor).
"""
from __future__ import annotations

import asyncio
import queue
import threading
import time
from collections import deque
from concurrent.futures import ThreadPoolExecutor

POISON = -1  # "no more work": one per consumer


class BoundedBuffer:
    """A bounded queue written with a Condition, the way queue.Queue works inside."""

    def __init__(self, capacity: int) -> None:
        self._items: deque[int] = deque()
        self._capacity = capacity
        self._cond = threading.Condition()  # one lock, two kinds of waiter

    def put(self, item: int) -> None:
        with self._cond:
            self._cond.wait_for(lambda: len(self._items) < self._capacity)  # wait while full
            self._items.append(item)
            self._cond.notify_all()  # wake consumers waiting for an item

    def take(self) -> int:
        with self._cond:
            self._cond.wait_for(lambda: len(self._items) > 0)  # wait while empty
            item = self._items.popleft()
            self._cond.notify_all()  # wake producers waiting for space
            return item

    def size(self) -> int:
        with self._cond:
            return len(self._items)


def run_pipeline(put, take, size, capacity: int) -> tuple[set[int], int, int]:
    handled: set[int] = set()
    dup = [0]
    max_seen = [0]
    lock = threading.Lock()

    def producer(base: int) -> None:
        for i in range(200):
            put(base + i)  # waits while the queue is full
            with lock:
                max_seen[0] = max(max_seen[0], size())

    def consumer() -> None:
        while True:
            o = take()  # waits while the queue is empty
            if o == POISON:
                return
            with lock:
                if o in handled:
                    dup[0] += 1
                handled.add(o)
            time.sleep(0.0002)  # a payment call, 0.2 ms

    with ThreadPoolExecutor(max_workers=5) as pool:  # leaving the block waits for every task
        producers = [pool.submit(producer, p * 1000) for p in range(2)]
        consumers = [pool.submit(consumer) for _ in range(3)]
        for f in producers:
            f.result()
        for _ in consumers:
            put(POISON)
    assert max_seen[0] <= capacity
    return handled, dup[0], max_seen[0]


async def many_waits(n: int) -> int:
    async def task() -> int:
        await asyncio.sleep(0.02)
        return 1
    return sum(await asyncio.gather(*(task() for _ in range(n))))


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. queue.Queue with maxsize: back-pressure for free
    q: queue.Queue[int] = queue.Queue(maxsize=5)
    handled, dup, max_q = run_pipeline(q.put, q.get, q.qsize, 5)
    assert len(handled) == 400 and dup == 0, "every order handled exactly once"

    # 2. the same pipeline on the hand-written Condition buffer
    buf = BoundedBuffer(5)
    handled2, dup2, max_b = run_pipeline(buf.put, buf.take, buf.size, 5)
    assert len(handled2) == 400 and dup2 == 0

    # 3. put with a timeout on a full queue and nobody taking: queue.Full, not a hang
    full: queue.Queue[int] = queue.Queue(maxsize=2)
    full.put(1)
    full.put(2)
    t0 = time.monotonic()
    try:
        full.put(3, timeout=0.05)
        refused = False
    except queue.Full:
        refused = True
    assert refused and time.monotonic() - t0 >= 0.045, "still full after 50 ms: refused"

    # 4. many waiting tasks: asyncio coroutines, not one thread each
    t0 = time.monotonic()
    assert asyncio.run(many_waits(2_000)) == 2_000
    secs = time.monotonic() - t0
    assert secs < 5, "2,000 waits of 20 ms overlapped"

    print(f"queue.Queue(maxsize=5): 400 orders, each handled once, max size {max_q}")
    print(f"Condition buffer(5): 400 orders, each handled once, max size {max_b}")
    print("put(timeout=0.05) on a full queue: queue.Full")
    print(f"asyncio: 2000 coroutines x 20 ms sleep in {secs * 1000:.0f} ms")
    print("producer_consumer: OK")


if __name__ == "__main__":
    main()
