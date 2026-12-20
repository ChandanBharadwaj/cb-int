"""Fixed window counter: one counter per clock-aligned window. Cheap, and wrong at the edges.

Mirrors code/32-rate-limiting-scheduling/FixedWindowCounter.java and page 32 #fixed-window.
Python difference: a threading.Lock replaces `synchronized`; the clock is injected
(time.monotonic_ns in production).
"""
from __future__ import annotations

import threading
import time
from collections.abc import Callable


class FixedWindowCounter:
    def __init__(self, limit: int, window_nanos: int, clock: Callable[[], int] = time.monotonic_ns) -> None:
        self.limit = limit
        self.window_nanos = window_nanos
        self._clock = clock
        self._lock = threading.Lock()
        self._window_index = -1     # which window the counter belongs to
        self._count = 0

    def try_acquire(self) -> bool:
        with self._lock:
            index = self._clock() // self.window_nanos   # 12:00:00-12:00:59 share one index
            if index != self._window_index:              # new window: forget the old count
                self._window_index = index
                self._count = 0
            if self._count >= self.limit:
                return False
            self._count += 1
            return True


class FakeClock:
    def __init__(self, now: int = 0) -> None:
        self.now = now

    def __call__(self) -> int:
        return self.now


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    SEC = 1_000_000_000
    clock = FakeClock()
    w = FixedWindowCounter(100, 60 * SEC, clock)

    # Inside one window the limit holds.
    assert sum(w.try_acquire() for _ in range(150)) == 100
    clock.now = 59 * SEC
    assert not w.try_acquire(), "still the same window"

    # The counter resets at the boundary.
    clock.now = 60 * SEC
    assert w.try_acquire()

    # The boundary burst: 100 requests at 0:59 and 100 more at 1:01.
    t = FakeClock(59 * SEC)
    edge = FixedWindowCounter(100, 60 * SEC, t)
    burst = sum(edge.try_acquire() for _ in range(100))
    t.now = 61 * SEC
    burst += sum(edge.try_acquire() for _ in range(100))
    assert burst == 200, "a limit of 100 per minute let 200 through in 2 seconds"

    print(f"FixedWindowCounter: OK (limit 100/min, yet {burst} allowed within 2 s across the edge)")
