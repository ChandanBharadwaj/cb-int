"""Single flight: when many threads miss on the same key at once, one loads and the rest wait.

Mirrors code/31-caching-eviction/SingleFlight.java and page 31 #stampede.
Python differences: concurrent.futures.Future plays CompletableFuture and a Lock replaces
ConcurrentHashMap.putIfAbsent. Waiters get the loader's own exception (Java wraps it in
CompletionException). Threads still help here because the loader blocks on I/O, which releases
the GIL; in asyncio code the same idea is a dict of asyncio.Task objects.
"""
from __future__ import annotations

import threading
import time
from collections.abc import Callable
from concurrent.futures import Future, ThreadPoolExecutor
from typing import Generic, TypeVar

K = TypeVar("K")
V = TypeVar("V")


class SingleFlight(Generic[K, V]):
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._in_flight: dict[K, Future[V]] = {}
        self._waiting = 0

    def load(self, key: K, loader: Callable[[K], V]) -> V:
        with self._lock:                               # atomic: exactly one thread wins
            theirs = self._in_flight.get(key)
            if theirs is None:
                mine: Future[V] = Future()
                self._in_flight[key] = mine
            else:
                self._waiting += 1
        if theirs is not None:                         # someone is already loading this key
            try:
                return theirs.result()                 # their value, or their exception re-raised
            finally:
                with self._lock:
                    self._waiting -= 1
        try:
            value = loader(key)                        # the one real call to the database
            mine.set_result(value)
            return value
        except BaseException as e:
            mine.set_exception(e)                      # waiters fail too, instead of hanging
            raise
        finally:
            with self._lock:                           # the next miss starts a fresh load
                if self._in_flight.get(key) is mine:
                    del self._in_flight[key]

    def waiting(self) -> int:
        with self._lock:
            return self._waiting


def spin_until(cond: Callable[[], bool], timeout: float = 10.0) -> None:
    deadline = time.monotonic() + timeout
    while not cond():
        if time.monotonic() > deadline:
            raise AssertionError("timed out waiting for threads")
        time.sleep(0.001)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    flight: SingleFlight[str, str] = SingleFlight()
    db_calls = 0
    calls_lock = threading.Lock()
    release = threading.Event()

    def slow_loader(key: str) -> str:
        global db_calls
        with calls_lock:
            db_calls += 1
        release.wait()
        return f"value-of-{key}"

    threads = 8
    with ThreadPoolExecutor(max_workers=threads) as pool:
        results = [pool.submit(flight.load, "hot", slow_loader) for _ in range(threads)]
        spin_until(lambda: flight.waiting() >= threads - 1)   # 1 loader blocked, 7 waiting on it
        release.set()                                         # now let the database answer
        assert all(r.result(timeout=10) == "value-of-hot" for r in results)
    assert db_calls == 1, f"8 concurrent misses must cause 1 load, saw {db_calls}"

    # Nothing is remembered after the flight lands: the next miss loads again.
    def again(_: str) -> str:
        global db_calls
        db_calls += 1
        return "again"

    assert flight.load("hot", again) == "again"
    assert db_calls == 2

    # Different keys do not wait for each other.
    assert flight.load("other", lambda k: "x") == "x"

    # A failed load reaches the caller and is not kept.
    def down(_: str) -> str:
        raise RuntimeError("db down")

    try:
        flight.load("bad", down)
        raise AssertionError("expected the loader's error")
    except RuntimeError as e:
        assert str(e) == "db down"
    assert flight.load("bad", lambda k: "recovered") == "recovered"

    # Waiters see the loader's failure too.
    fail = threading.Event()

    def failing(_: str) -> str:
        fail.wait()
        raise RuntimeError("db down")

    with ThreadPoolExecutor(max_workers=2) as pool:
        a = pool.submit(flight.load, "k", failing)
        b = pool.submit(flight.load, "k", failing)
        spin_until(lambda: flight.waiting() >= 1)
        fail.set()
        failed = sum(isinstance(f.exception(timeout=10), RuntimeError) for f in (a, b))
    assert failed == 2

    print("SingleFlight: OK (8 concurrent misses, 1 load)")
