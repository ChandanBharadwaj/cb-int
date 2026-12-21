"""Object pool in Python: a bounded pool of fake connections, and ThreadPoolExecutor.

Mirrors code/06-creational-patterns/ObjectPool.java and page 06 (Creational patterns).
What differs in Python:
- A threading.BoundedSemaphore counts how many objects may be lent out; a queue.SimpleQueue
  holds the idle ones.
- A context manager (with pool.lease() as conn:) plays the part of Java's try-with-resources: the
  connection goes back even when the work raises.
- The standard library has no general object pool. Database libraries bring their own (for example
  SQLAlchemy's connection pool), and concurrent.futures.ThreadPoolExecutor pools threads.
"""
from __future__ import annotations

import queue
import threading
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from typing import Generic, TypeVar

T = TypeVar("T")


class FakeConnection:
    opened = 0
    _lock = threading.Lock()

    def __init__(self) -> None:
        with FakeConnection._lock:
            FakeConnection.opened += 1
            self.id = FakeConnection.opened
        self.in_transaction = False

    def begin(self) -> None:
        self.in_transaction = True

    def rollback(self) -> None:
        self.in_transaction = False


class PoolExhausted(Exception):
    pass


class Pool(Generic[T]):
    def __init__(self, max_size: int, factory: Callable[[], T], reset: Callable[[T], None]) -> None:
        self._permits = threading.BoundedSemaphore(max_size)
        self._idle: queue.SimpleQueue[T] = queue.SimpleQueue()
        self._factory = factory
        self._reset = reset
        self.created = 0
        self._lock = threading.Lock()

    def borrow(self, wait: float) -> T:
        if not self._permits.acquire(timeout=wait):
            raise PoolExhausted(f"pool exhausted: waited {wait} s")
        try:
            return self._idle.get_nowait()
        except queue.Empty:
            with self._lock:
                self.created += 1
            return self._factory()

    def release(self, obj: T) -> None:
        self._reset(obj)  # never lend out a dirty object
        self._idle.put(obj)
        self._permits.release()

    @contextmanager
    def lease(self, wait: float = 5.0) -> Iterator[T]:
        obj = self.borrow(wait)
        try:
            yield obj
        finally:
            self.release(obj)


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    pool: Pool[FakeConnection] = Pool(3, FakeConnection, FakeConnection.rollback)
    state = {"in_use": 0, "max": 0, "dirty": 0}
    lock = threading.Lock()
    go = threading.Event()

    def work() -> None:
        go.wait()
        for _ in range(40):
            with pool.lease() as c:
                with lock:
                    if c.in_transaction:
                        state["dirty"] += 1
                    state["in_use"] += 1
                    state["max"] = max(state["max"], state["in_use"])
                c.begin()  # leave a transaction open on purpose
                with lock:
                    state["in_use"] -= 1

    ts = [threading.Thread(target=work) for _ in range(12)]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join()
    assert pool.created <= 3, pool.created
    assert state["max"] <= 3 and state["dirty"] == 0
    assert FakeConnection.opened == pool.created  # 480 borrows, at most 3 connections

    # All three lent out: the fourth caller waits, then gets a clear error.
    held = [pool.borrow(0.05) for _ in range(3)]
    try:
        pool.borrow(0.05)
        timed_out = False
    except PoolExhausted:
        timed_out = True
    assert timed_out
    for c in held:
        pool.release(c)

    # The work raises, and the connection still goes back.
    try:
        with pool.lease() as c:
            c.begin()
            raise RuntimeError("query failed")
    except RuntimeError:
        pass
    with pool.lease(0.05) as c:
        assert not c.in_transaction

    # Threads: 10 tasks, 2 threads, reused.
    names: set[str] = set()
    with ThreadPoolExecutor(max_workers=2) as ex:
        list(ex.map(lambda _: names.add(threading.current_thread().name), range(10)))
    assert len(names) <= 2

    print(f"pool of 3: 12 threads x 40 borrows, {pool.created} connections opened, max {state['max']} in use")
    print("4th borrow while 3 are out: PoolExhausted after 0.05 s")
    print(f"ThreadPoolExecutor: 10 tasks ran on {len(names)} threads")
    print("object_pool: OK")


if __name__ == "__main__":
    main()
