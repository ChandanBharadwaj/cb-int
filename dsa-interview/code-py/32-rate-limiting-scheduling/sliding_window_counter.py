"""Sliding window counter: previous window's count x (share still inside) + current count.

Mirrors code/32-rate-limiting-scheduling/SlidingWindowCounter.java and page 32 #sliding-counter.
Python difference: a threading.RLock replaces `synchronized` (try_acquire calls estimate,
and Java monitors are re-entrant); the clock is injected.
"""
from __future__ import annotations

import threading
import time
from collections.abc import Callable


class SlidingWindowCounter:
    def __init__(self, limit: int, window_nanos: int, clock: Callable[[], int] = time.monotonic_ns) -> None:
        self.limit = limit
        self.window_nanos = window_nanos
        self._clock = clock
        self._lock = threading.RLock()
        self._current_index = -1    # the clock-aligned window that `current` counts
        self._current = 0
        self._previous = 0

    def try_acquire(self) -> bool:
        with self._lock:
            if self.estimate() + 1 > self.limit:
                return False
            self._current += 1
            return True

    def estimate(self) -> float:
        """The blended count for the window that ends now."""
        with self._lock:
            now = self._clock()
            self._roll(now // self.window_nanos)
            into_current = (now % self.window_nanos) / self.window_nanos   # 0.25 = 25% in
            return self._previous * (1.0 - into_current) + self._current

    def _roll(self, index: int) -> None:
        if index == self._current_index:
            return
        # skipped a whole window: nothing carries over
        self._previous = self._current if index == self._current_index + 1 else 0
        self._current = 0
        self._current_index = index


class FakeClock:
    def __init__(self, now: int = 0) -> None:
        self.now = now

    def __call__(self) -> int:
        return self.now


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    SEC = 1_000_000_000
    clock = FakeClock(59 * SEC)
    w = SlidingWindowCounter(100, 60 * SEC, clock)

    # The edge burst again: 100 at 0:59, then 100 more at 1:01.
    first = sum(w.try_acquire() for _ in range(100))
    clock.now = 61 * SEC
    # previous = 100, weight = 59/60, so the estimate starts at 98.33: room for exactly one.
    assert abs(w.estimate() - 100 * 59.0 / 60) < 1e-9
    second = sum(w.try_acquire() for _ in range(100))
    assert first == 100 and second == 1, f"101 in two seconds instead of 200, got {first + second}"

    # Half-way through the next window, half of the old count has faded.
    clock.now = 90 * SEC
    assert abs(w.estimate() - (100 * 0.5 + 1)) < 1e-9
    third = sum(w.try_acquire() for _ in range(100))
    assert third == 49

    # After two idle windows nothing is remembered.
    clock.now = 400 * SEC
    assert sum(w.try_acquire() for _ in range(150)) == 100

    # Steady traffic just under the limit (one request every 625 ms = 96 per minute) is never rejected.
    t = FakeClock()
    steady = SlidingWindowCounter(100, 60 * SEC, t)
    for i in range(1000):
        t.now = i * 625_000_000
        assert steady.try_acquire(), f"steady request {i}"

    print(f"SlidingWindowCounter: OK (edge burst allowed {first + second}, two counters of state)")
