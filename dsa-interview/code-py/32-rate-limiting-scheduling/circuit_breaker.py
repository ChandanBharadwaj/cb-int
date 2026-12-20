"""Circuit breaker as a three-state machine: CLOSED, OPEN, HALF_OPEN.

Mirrors code/32-rate-limiting-scheduling/CircuitBreaker.java and page 32 #backoff (circuit breaker).
Python differences: an Enum for the states, a threading.Lock instead of `synchronized`, and
an injectable clock (time.monotonic_ns in production, a fake in the test).
"""
from __future__ import annotations

import enum
import threading
import time
from collections.abc import Callable


class State(enum.Enum):
    CLOSED = "closed"
    OPEN = "open"
    HALF_OPEN = "half_open"


class CircuitBreaker:
    def __init__(self, failure_threshold: int, open_nanos: int,
                 clock: Callable[[], int] = time.monotonic_ns) -> None:
        self.failure_threshold = failure_threshold   # failures in a row that open the breaker
        self.open_nanos = open_nanos                 # how long to stay open before a trial call
        self._clock = clock
        self._lock = threading.Lock()
        self._state = State.CLOSED
        self._failures = 0
        self._opened_at = 0

    def allow_request(self) -> bool:
        """Ask before each call. False means: do not call, fail fast or use a fallback."""
        with self._lock:
            if self._state is State.CLOSED:
                return True
            if self._state is State.OPEN and self._clock() - self._opened_at >= self.open_nanos:
                self._state = State.HALF_OPEN        # the wait is over: one trial call goes through
                return True
            return False                             # OPEN and waiting, or a trial already running

    def record_success(self) -> None:
        with self._lock:
            self._failures = 0
            self._state = State.CLOSED               # a successful trial closes the breaker

    def record_failure(self) -> None:
        with self._lock:
            self._failures += 1
            if self._state is State.HALF_OPEN or self._failures >= self.failure_threshold:
                self._state = State.OPEN             # a failed trial re-opens it for a full wait
                self._opened_at = self._clock()

    @property
    def state(self) -> State:
        with self._lock:
            return self._state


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
    cb = CircuitBreaker(3, 10 * SEC, clock)

    # Two failures and a success: the count resets, the breaker stays closed.
    cb.record_failure()
    cb.record_failure()
    cb.record_success()
    cb.record_failure()
    cb.record_failure()
    assert cb.state is State.CLOSED and cb.allow_request()

    # The third failure in a row opens it. Calls are now refused without being tried.
    cb.record_failure()
    assert cb.state is State.OPEN
    clock.now = 9 * SEC
    assert not cb.allow_request()

    # After the wait: exactly one trial call is let through.
    clock.now = 10 * SEC
    assert cb.allow_request() and cb.state is State.HALF_OPEN
    assert not cb.allow_request(), "only one trial at a time"

    # The trial fails: open again, and the wait starts from now.
    cb.record_failure()
    assert cb.state is State.OPEN
    clock.now = 19 * SEC
    assert not cb.allow_request()
    clock.now = 20 * SEC
    assert cb.allow_request()

    # The trial succeeds: closed, and the failure count starts from zero.
    cb.record_success()
    assert cb.state is State.CLOSED and cb.allow_request()
    cb.record_failure()
    cb.record_failure()
    assert cb.state is State.CLOSED

    print("CircuitBreaker: OK (closed -> open -> half-open -> open -> half-open -> closed)")
