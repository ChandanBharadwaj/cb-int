"""Exponential backoff with full jitter: the ceiling doubles per attempt, the wait is uniform in [0, ceiling].

Mirrors code/32-rate-limiting-scheduling/Backoff.java and page 32 #backoff.
Python difference: ints never overflow, so the overflow guard is kept only to mirror Java
(and to avoid building a huge int for absurd attempt numbers); random.Random replaces java.util.Random.
"""
from __future__ import annotations

import random
from collections import Counter
from dataclasses import dataclass


@dataclass(frozen=True)
class Backoff:
    base_millis: int    # ceiling before the first retry
    cap_millis: int     # the ceiling never grows past this

    def ceiling(self, attempt: int) -> int:
        """Ceiling for retry number `attempt` (0 = first retry): min(cap, base x 2^attempt)."""
        if attempt >= 62 or self.base_millis > (self.cap_millis >> attempt):
            return self.cap_millis
        return self.base_millis << attempt

    def delay_without_jitter(self, attempt: int) -> int:
        """Plain exponential backoff: every client waits the same time. Kept for comparison."""
        return self.ceiling(attempt)

    def delay(self, attempt: int, rnd: random.Random) -> int:
        """Full jitter: uniform in [0, ceiling]."""
        return rnd.randint(0, self.ceiling(attempt))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    b = Backoff(100, 20_000)

    # The ceiling doubles, then stops at the cap. Huge attempt numbers are fine.
    expected = [100, 200, 400, 800, 1600, 3200, 6400, 12_800, 20_000, 20_000]
    for i, e in enumerate(expected):
        assert b.ceiling(i) == e, f"attempt {i}"
    assert b.ceiling(63) == 20_000 and b.ceiling(1_000_000) == 20_000

    # Every jittered delay is inside [0, ceiling], and the mean is about half the ceiling.
    rnd = random.Random(32)
    total = 0
    for _ in range(100_000):
        d = b.delay(4, rnd)
        assert 0 <= d <= 1600
        total += d
    mean = total / 100_000
    assert abs(mean - 800) < 10, f"mean {mean}"

    # 1,000 clients fail at the same instant and are on their 4th retry.
    clients = 1000
    plain = Counter(b.delay_without_jitter(4) // 10 for _ in range(clients))   # 10 ms buckets
    jitter = Counter(b.delay(4, rnd) // 10 for _ in range(clients))
    plain_peak, jitter_peak = max(plain.values()), max(jitter.values())
    assert plain_peak == clients, f"no jitter: one spike of all {clients}"
    assert jitter_peak < 25, f"full jitter: about 6 per bucket on average, peak {jitter_peak}"

    print(f"Backoff: OK (1000 clients, busiest 10 ms: {plain_peak} without jitter, {jitter_peak} with full jitter)")
