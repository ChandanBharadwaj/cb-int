"""Sliding window log: remember the timestamp of every allowed request. Exact, memory grows with the limit.

Mirrors code/32-rate-limiting-scheduling/SlidingWindowLog.java and page 32 #sliding-log.
Python difference: collections.deque replaces ArrayDeque; a threading.Lock replaces `synchronized`.
"""
from __future__ import annotations

import random
import threading
import time
from collections import deque
from collections.abc import Callable


class SlidingWindowLog:
    def __init__(self, limit: int, window_nanos: int, clock: Callable[[], int] = time.monotonic_ns) -> None:
        self.limit = limit
        self.window_nanos = window_nanos
        self._clock = clock
        self._lock = threading.Lock()
        self._log: deque[int] = deque()     # oldest timestamp on the left

    def _evict(self, now: int) -> None:
        """Drop timestamps that have left the window (now - window, now]."""
        while self._log and self._log[0] <= now - self.window_nanos:
            self._log.popleft()

    def try_acquire(self) -> bool:
        with self._lock:
            now = self._clock()
            self._evict(now)
            if len(self._log) >= self.limit:
                return False                # rejected requests are NOT logged
            self._log.append(now)
            return True

    def nanos_until_available(self) -> int:
        """When the oldest request leaves the window and frees a place. 0 if there is room now."""
        with self._lock:
            now = self._clock()
            self._evict(now)
            return 0 if len(self._log) < self.limit else self._log[0] + self.window_nanos - now

    def stored(self) -> int:
        with self._lock:
            return len(self._log)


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
    w = SlidingWindowLog(100, 60 * SEC, clock)

    # The scenario that breaks the fixed window: 100 at 0:59, 100 more at 1:01.
    ok = sum(w.try_acquire() for _ in range(100))
    clock.now = 61 * SEC
    ok += sum(w.try_acquire() for _ in range(100))
    assert ok == 100, f"the second burst is fully rejected, got {ok}"
    assert w.nanos_until_available() == 58 * SEC, "the 0:59 requests leave the window at 1:59"

    # Exactly one window after the first burst, all 100 places are free again.
    clock.now = 119 * SEC - 1
    assert not w.try_acquire()
    clock.now = 119 * SEC
    assert sum(w.try_acquire() for _ in range(150)) == 100

    # Memory: never more than `limit` timestamps, however hard the client hammers.
    assert w.stored() == 100

    # Property: with random arrivals, no 60-second span ever holds more than 100 allowed requests.
    rnd = random.Random(32)
    t = FakeClock()
    p = SlidingWindowLog(100, 60 * SEC, t)
    allowed_at: list[int] = []
    for _ in range(20_000):
        t.now += rnd.randrange(200) * 1_000_000          # 0-199 ms between requests
        if p.try_acquire():
            allowed_at.append(t.now)
    for i in range(100, len(allowed_at)):
        assert allowed_at[i] - allowed_at[i - 100] >= 60 * SEC, "101 requests inside one window"

    print(f"SlidingWindowLog: OK (edge burst allowed {ok}, random run allowed {len(allowed_at)} of 20000)")
