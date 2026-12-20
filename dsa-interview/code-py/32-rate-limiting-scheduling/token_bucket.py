"""Token bucket rate limiter with lazy refill: two stored numbers, no background thread.

Mirrors code/32-rate-limiting-scheduling/TokenBucket.java and page 32 #token-bucket.
Python difference: a threading.Lock replaces `synchronized`; integer nanoseconds from an
injected clock (time.monotonic_ns in production) keep the arithmetic exact, as in Java.
"""
from __future__ import annotations

import threading
import time
from collections.abc import Callable


class TokenBucket:
    def __init__(self, capacity: int, tokens_per_second: int,
                 clock: Callable[[], int] = time.monotonic_ns) -> None:
        self.capacity = capacity                               # largest burst
        self.nanos_per_token = 1_000_000_000 // tokens_per_second
        self._clock = clock
        self._lock = threading.Lock()
        self._tokens = capacity                                # start full: a new client may burst
        self._last = clock()                                   # earned tokens counted up to here

    def try_acquire(self, permits: int = 1) -> bool:
        """Take `permits` tokens if they are all there. Never waits."""
        with self._lock:
            self._refill()
            if self._tokens < permits:
                return False
            self._tokens -= permits
            return True

    def nanos_until_available(self, permits: int = 1) -> int:
        """How long until `permits` tokens will be there (for a Retry-After header)."""
        with self._lock:
            self._refill()
            if self._tokens >= permits:
                return 0
            return (permits - self._tokens) * self.nanos_per_token - (self._clock() - self._last)

    def _refill(self) -> None:
        now = self._clock()
        earned = (now - self._last) // self.nanos_per_token    # whole tokens earned since `last`
        if earned > 0:
            self._tokens = min(self.capacity, self._tokens + min(earned, self.capacity))
            self._last += earned * self.nanos_per_token        # keep the unused part of a token's time
        if self._tokens == self.capacity:
            self._last = now                                   # a full bucket earns nothing while waiting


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
    b = TokenBucket(5, 10, clock)          # burst 5, then 10 per second

    # A full bucket allows a burst of exactly `capacity`.
    for i in range(5):
        assert b.try_acquire(1), f"burst request {i}"
    assert not b.try_acquire(1), "the sixth request finds the bucket empty"
    assert b.nanos_until_available(1) == 100 * MS, "one token takes 100 ms at 10 per second"

    # Lazy refill: 99 ms earns nothing, 1 ms more earns one token.
    clock.now = 99 * MS
    assert not b.try_acquire(1)
    assert b.nanos_until_available(1) == MS
    clock.now = 100 * MS
    assert b.try_acquire(1) and not b.try_acquire(1)

    # Part of a token's time is not lost: 150 ms + 50 ms = 2 tokens, not 1.
    clock.now = 250 * MS
    assert b.try_acquire(1) and not b.try_acquire(1)
    clock.now = 300 * MS
    assert b.try_acquire(1) and not b.try_acquire(1)

    # A long idle period never stores more than `capacity`.
    clock.now = 3600 * SEC
    burst = 0
    while b.try_acquire(1):
        burst += 1
    assert burst == 5, f"after an hour idle the burst is still 5, got {burst}"

    # Weighted requests: an expensive call can cost several tokens.
    clock.now += 300 * MS                  # 3 tokens
    assert not b.try_acquire(4) and b.try_acquire(3)

    # Long run: 10 seconds of a client asking every millisecond gets rate * time + burst.
    t = FakeClock()
    steady = TokenBucket(5, 10, t)
    allowed = 0
    for ms in range(10_000):
        t.now = ms * MS
        allowed += steady.try_acquire(1)
    assert allowed == 5 + 99, f"5 burst + one per 100 ms for 9.999 s, got {allowed}"

    print(f"TokenBucket: OK (burst 5, then 10/s; 10 s of hammering allowed {allowed})")
