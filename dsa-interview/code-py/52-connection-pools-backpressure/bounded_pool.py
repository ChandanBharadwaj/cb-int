"""A minimal connection pool: acquire with a timeout, and leak detection.

Mirrors code/52-connection-pools-backpressure/BoundedPool.java and page 52 #starvation.
A fixed set of connections; acquire() waits up to a timeout (HikariCP's connectionTimeout) and
then fails with HikariCP's message; leaks() reports leases held longer than a threshold
(HikariCP's leakDetectionThreshold), with the borrowing thread and stack. The tests show why a
thread that needs two connections at once can deadlock a small pool.
Python differences: threading.Condition replaces ReentrantLock + Condition (its waiters are
woken in FIFO order in CPython, like Java's fair lock); a lease is a context manager, so
`with pool.acquire(...) as conn:` plays the role of try-with-resources; the stack is captured
with traceback.extract_stack. Real Python pools: SQLAlchemy's QueuePool (pool_size,
max_overflow, pool_timeout) and psycopg_pool.ConnectionPool (timeout, max_waiting).
"""
from __future__ import annotations

import threading
import time
import traceback
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from typing import Callable, Generic, TypeVar

C = TypeVar("C")


class PoolTimeout(TimeoutError):
    pass


class Lease(Generic[C]):
    def __init__(self, pool: "BoundedPool[C]", conn: C, at_ms: int) -> None:
        self.pool, self.conn, self.borrowed_at = pool, conn, at_ms
        self.owner = threading.current_thread().name
        self.where = traceback.extract_stack()[:-2]
        self.returned = False

    def __enter__(self) -> C:
        return self.conn

    def __exit__(self, *exc: object) -> None:
        self.close()

    def close(self) -> None:
        self.pool.release(self)


class BoundedPool(Generic[C]):
    def __init__(self, connections: list[C], clock_ms: Callable[[], int]) -> None:
        self._idle: deque[C] = deque(connections)
        self._out: set[Lease[C]] = set()
        self._cond = threading.Condition()
        self._clock_ms = clock_ms              # for leak detection; tests pass a fake clock

    def acquire(self, timeout_ms: int) -> Lease[C]:
        """Waits up to timeout_ms for a free connection, then fails the way HikariCP does."""
        start = time.monotonic()
        deadline = start + timeout_ms / 1000
        with self._cond:
            while not self._idle:
                left = deadline - time.monotonic()
                if left <= 0:
                    waited = round((time.monotonic() - start) * 1000)
                    raise PoolTimeout(f"Connection is not available, request timed out after {waited}ms "
                                      f"(total={len(self._out)}, active={len(self._out)}, idle=0)")
                self._cond.wait(left)
            lease = Lease(self, self._idle.popleft(), self._clock_ms())
            self._out.add(lease)
            return lease

    def release(self, lease: Lease[C]) -> None:
        with self._cond:
            if lease.returned or lease not in self._out:
                raise RuntimeError("connection returned twice")
            lease.returned = True
            self._out.remove(lease)
            self._idle.appendleft(lease.conn)    # LIFO: the most recently used connection is reused first
            self._cond.notify()

    def leaks(self, threshold_ms: int) -> list[Lease[C]]:
        """Leases out for longer than threshold_ms: the pool's "apparent connection leak" log lines."""
        with self._cond:
            now = self._clock_ms()
            return [l for l in self._out if now - l.borrowed_at > threshold_ms]

    def in_use(self) -> int:
        with self._cond:
            return len(self._out)


def wall_ms() -> int:
    return int(time.monotonic() * 1000)


def nested_acquire_timeouts(pool_size: int, threads: int) -> int:
    """Each thread takes one connection, then asks for a second while still holding the first."""
    pool = BoundedPool(list(range(pool_size)), wall_ms)
    all_hold_one = threading.Barrier(threads)
    all_tried = threading.Barrier(threads)     # keep the first connection until everyone has tried for a second
    timeouts = 0
    count_lock = threading.Lock()

    def work() -> None:
        nonlocal timeouts
        with pool.acquire(1000):
            all_hold_one.wait()                  # everyone now holds one connection
            try:
                with pool.acquire(200):
                    time.sleep(0.005)
            except PoolTimeout:
                with count_lock:
                    timeouts += 1
            all_tried.wait()

    with ThreadPoolExecutor(threads) as ex:
        for f in [ex.submit(work) for _ in range(threads)]:
            f.result()
    return timeouts


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    fake_now = [0]
    pool: BoundedPool[str] = BoundedPool(["c1", "c2"], lambda: fake_now[0])
    a = pool.acquire(100)
    b = pool.acquire(100)
    t0 = time.monotonic()
    try:
        pool.acquire(60)
        raise AssertionError("a full pool must time out")
    except PoolTimeout as e:
        assert str(e).startswith("Connection is not available, request timed out after")
    assert time.monotonic() - t0 >= 0.060, "must wait the whole timeout"

    # A release wakes a waiting thread.
    got: list[str] = []

    def wait_for_one() -> None:
        with pool.acquire(2000) as conn:
            got.append(conn)

    waiter = threading.Thread(target=wait_for_one)
    waiter.start()
    time.sleep(0.03)
    b.close()
    waiter.join()
    assert got == ["c2"], f"the waiter must get the released connection, got {got}"

    # Leak detection with a fake clock: a lease held for 3 s is reported at a 2 s threshold, with its owner.
    fake_now[0] = 3000
    leaks = pool.leaks(2000)
    assert len(leaks) == 1 and leaks[0] is a and leaks[0].owner == threading.current_thread().name
    a.close()
    assert pool.leaks(2000) == [] and pool.in_use() == 0
    try:
        a.close()
        raise AssertionError("double return must fail")
    except RuntimeError:
        pass

    # Nested acquisition: 4 threads x 2 connections each. Pool 4 -> all hold one, all wait: every inner acquire
    # times out. HikariCP wiki's minimum to rule out deadlock: threads x (per_thread - 1) + 1 = 4 x 1 + 1 = 5.
    assert nested_acquire_timeouts(4, 4) == 4, "pool 4 with 4 nested threads must deadlock until timeouts"
    assert nested_acquire_timeouts(5, 4) == 0, "pool 5 must always let someone finish"

    # Many threads, a small pool: never more than the pool size in use, and everyone gets served.
    small = BoundedPool([1, 2, 3], wall_ms)
    max_seen = served = 0
    stats = threading.Lock()

    def job() -> None:
        global max_seen, served
        with small.acquire(5000):
            with stats:
                max_seen = max(max_seen, small.in_use())
            time.sleep(0.001)
            with stats:
                served += 1

    with ThreadPoolExecutor(12) as ex:
        for f in [ex.submit(job) for _ in range(240)]:
            f.result()
    assert served == 240 and max_seen <= 3, f"served {served}, max in use {max_seen}"
    print("BoundedPool: OK (timeout after 60 ms, wake on release, leak report, nested deadlock at 4, none at 5)")
