"""GCRA, the generic cell rate algorithm: a token bucket that stores ONE number (the TAT).

Mirrors code/32-rate-limiting-scheduling/Gcra.java and page 32 #gcra.
Python difference: a threading.Lock replaces `synchronized`; the clock is injected
(time.monotonic_ns in production). Integer nanoseconds keep the math exact.
"""
from __future__ import annotations

import random
import threading
import time
from collections.abc import Callable


class Gcra:
    def __init__(self, requests_per_second: int, burst: int,
                 clock: Callable[[], int] = time.monotonic_ns) -> None:
        self.interval = 1_000_000_000 // requests_per_second   # T = 1 second / rate
        self.tolerance = (burst - 1) * self.interval           # how far ahead of schedule a client may run
        self._clock = clock
        self._lock = threading.Lock()
        self._tat = clock()                                    # "due now": a new client is on schedule

    def try_acquire(self) -> int:
        """0 if allowed, otherwise the nanoseconds to wait before trying again."""
        with self._lock:
            now = self._clock()
            earliest = self._tat - self.tolerance              # earliest acceptable moment
            if now < earliest:
                return earliest - now                          # too early: reject, change nothing
            self._tat = max(self._tat, now) + self.interval    # a late client gets no credit
            return 0


class FakeClock:
    def __init__(self, now: int = 0) -> None:
        self.now = now

    def __call__(self) -> int:
        return self.now


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    MS, SEC = 1_000_000, 1_000_000_000
    clock = FakeClock()
    g = Gcra(10, 5, clock)                         # 10 per second, burst of 5

    # Burst of 5, then the sixth is told to wait one interval.
    for i in range(5):
        assert g.try_acquire() == 0, f"burst request {i}"
    assert g.try_acquire() == 100 * MS, "retry after exactly 100 ms"
    assert g.try_acquire() == 100 * MS, "a rejected request does not push the schedule back"

    # At the allowed rate every request passes.
    for i in range(1, 51):
        clock.now = i * 100 * MS
        assert g.try_acquire() == 0
    assert g.try_acquire() > 0

    # A long idle period restores the burst and no more.
    clock.now += 3600 * SEC
    burst = 0
    while g.try_acquire() == 0:
        burst += 1
    assert burst == 5

    # GCRA makes the same decisions as a token bucket of capacity `burst`, on random traffic.
    rnd = random.Random(32)
    t = FakeClock()
    gcra = Gcra(10, 5, t)
    credit, last = 5 * 100 * MS, 0                 # reference bucket holds time; one token = 100 ms
    allowed = 0
    for i in range(50_000):
        t.now += rnd.randrange(400) * MS if rnd.randrange(3) == 0 else rnd.randrange(20) * MS
        credit = min(5 * 100 * MS, credit + (t.now - last))
        last = t.now
        bucket_says = credit >= 100 * MS
        if bucket_says:
            credit -= 100 * MS
        gcra_says = gcra.try_acquire() == 0
        assert bucket_says == gcra_says, f"request {i} at {t.now}"
        allowed += gcra_says

    print(f"Gcra: OK (one timestamp of state; agreed with a token bucket on 50000 requests, {allowed} allowed)")
