"""Decorator: logging, retry and caching stacked around a price client, in any order.

Mirrors code/07-structural-patterns/Decorators.java and page 07 (Structural patterns).
What differs in Python:
- Two different things share the name "decorator".
  The GoF decorator pattern wraps an OBJECT at run time in another object with the same
  interface (LoggingClient below). Python's @decorator syntax wraps a FUNCTION (or class)
  once, when the def statement runs: @log_calls above def f means f = log_calls(f).
  They share the idea (same call shape, extra behaviour around it, stackable) but not the
  mechanism. A function decorator cannot be switched off per object, or reordered at run time.
- functools.wraps copies the wrapped function's __name__, __doc__ and so on to the wrapper and
  sets __wrapped__; without it every decorated function reports the wrapper's name.
- functools.lru_cache is a ready-made caching decorator for functions.
"""
from __future__ import annotations

import functools
from collections.abc import Callable
from typing import Protocol


class PriceClient(Protocol):
    def price(self, sku: str) -> int: ...


class Timeout(Exception):
    pass


class RemotePriceClient:
    """Times out on the first call for each product."""

    PRICES = {"tea": 25_000, "mug": 39_900}

    def __init__(self) -> None:
        self.calls = 0
        self._failed_once: set[str] = set()

    def price(self, sku: str) -> int:
        self.calls += 1
        if sku not in self._failed_once:
            self._failed_once.add(sku)
            raise Timeout("timeout")
        return self.PRICES[sku]


# ---------------- GoF decorators: objects that hold the next object ----------------
class LoggingClient:
    def __init__(self, inner: PriceClient, log: list[str]) -> None:
        self._inner = inner
        self._log = log

    def price(self, sku: str) -> int:
        try:
            p = self._inner.price(sku)
        except Exception as e:
            self._log.append(f"price({sku}) failed: {e}")
            raise
        self._log.append(f"price({sku}) = {p}")
        return p


class RetryingClient:
    def __init__(self, inner: PriceClient, max_attempts: int) -> None:
        self._inner = inner
        self._max = max_attempts

    def price(self, sku: str) -> int:
        for attempt in range(1, self._max + 1):
            try:
                return self._inner.price(sku)
            except Timeout:
                if attempt == self._max:
                    raise
        raise AssertionError("unreachable")


class CachingClient:
    def __init__(self, inner: PriceClient) -> None:
        self._inner = inner
        self._cache: dict[str, int] = {}

    def price(self, sku: str) -> int:
        if sku in self._cache:
            return self._cache[sku]
        p = self._inner.price(sku)  # a failure is not cached
        self._cache[sku] = p
        return p


# ---------------- Python function decorators ----------------
CALLS: list[str] = []


def log_calls_no_wraps(fn: Callable[..., int]) -> Callable[..., int]:
    def wrapper(*args: object) -> int:
        CALLS.append(fn.__name__)
        return fn(*args)

    return wrapper


def log_calls(fn: Callable[..., int]) -> Callable[..., int]:
    @functools.wraps(fn)
    def wrapper(*args: object) -> int:
        CALLS.append(fn.__name__)
        return fn(*args)

    return wrapper


@log_calls_no_wraps
def gst_a(paise: int) -> int:
    """Add 18% GST."""
    return paise * 118 // 100


@log_calls
def gst_b(paise: int) -> int:
    """Add 18% GST."""
    return paise * 118 // 100


def raises(fn: Callable[[], object]) -> bool:
    try:
        fn()
    except Exception:
        return True
    return False


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert raises(lambda: RemotePriceClient().price("tea"))

    # order A: Logging(Retry(Cache(remote)))
    ra, log_a = RemotePriceClient(), []
    a = LoggingClient(RetryingClient(CachingClient(ra), 3), log_a)
    assert a.price("tea") == 25_000 and a.price("tea") == 25_000
    assert ra.calls == 2
    assert log_a == ["price(tea) = 25000", "price(tea) = 25000"]

    # order B: Retry(Logging(Cache(remote))): the failed attempt is logged
    rb, log_b = RemotePriceClient(), []
    b = RetryingClient(LoggingClient(CachingClient(rb), log_b), 3)
    assert b.price("tea") == 25_000 and b.price("tea") == 25_000
    assert log_b == ["price(tea) failed: timeout", "price(tea) = 25000", "price(tea) = 25000"]

    # order C: Cache(Logging(Retry(remote))): hits never reach the logger
    rc, log_c = RemotePriceClient(), []
    c = CachingClient(LoggingClient(RetryingClient(rc, 3), log_c))
    for _ in range(3):
        assert c.price("tea") == 25_000
    assert rc.calls == 2 and log_c == ["price(tea) = 25000"]

    # no retry: the timeout reaches the caller and is not cached
    rd = RemotePriceClient()
    d = CachingClient(rd)
    assert raises(lambda: d.price("mug"))
    assert d.price("mug") == 39_900 and rd.calls == 2

    # function decorators: @ is applied once, when def runs
    assert gst_a(100) == 118 and gst_b(100) == 118
    assert CALLS == ["gst_a", "gst_b"]
    assert gst_a.__name__ == "wrapper" and gst_a.__doc__ is None  # the original name and doc are lost
    assert gst_b.__name__ == "gst_b" and gst_b.__doc__ == "Add 18% GST."  # functools.wraps keeps them
    assert gst_b.__wrapped__(100) == 118  # type: ignore[attr-defined]  # reach the undecorated function
    assert CALLS == ["gst_a", "gst_b"]  # calling __wrapped__ skipped the logging

    # functools.lru_cache: a caching decorator from the standard library
    slow_calls = []

    @functools.lru_cache(maxsize=128)
    def rate(cur: str) -> float:
        slow_calls.append(cur)
        return 83.0

    for _ in range(4):
        assert rate("USD") == 83.0
    assert slow_calls == ["USD"]
    assert rate.cache_info().hits == 3

    print("Logging(Retry(Cache)): 2 log lines, 2 remote calls")
    print("Retry(Logging(Cache)): the failed attempt is logged too")
    print("Cache(Logging(Retry)): 3 requests, 1 log line")
    print("@log_calls without wraps renames the function to 'wrapper'")
    print("decorators: OK")


if __name__ == "__main__":
    main()
