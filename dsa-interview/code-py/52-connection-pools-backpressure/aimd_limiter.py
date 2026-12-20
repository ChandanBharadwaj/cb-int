"""An adaptive concurrency limit with AIMD (additive increase, multiplicative decrease).

Mirrors code/52-connection-pools-backpressure/AimdLimiter.java and page 52 #limits.
The rule of Netflix concurrency-limits' AIMDLimit: on a drop or a too-slow response,
limit = limit x 0.9; otherwise, if the limit is actually being used (inflight x 2 >= limit),
limit = limit + 1. A gauge of in-flight calls rejects new calls at the limit.
Python differences: a dataclass for the rule and a threading.Lock around the gauge (the
Java version uses synchronized methods); int() truncates like Java's (int) cast for positives;
Math.round becomes floor(x + 0.5), because Python's round() rounds halves to even.
"""
from __future__ import annotations

import math
import threading
from dataclasses import dataclass
from statistics import fmean


@dataclass
class AimdLimit:
    limit: int
    min: int
    max: int
    backoff: float
    too_slow_ms: int

    def on_sample(self, rtt_ms: int, inflight: int, dropped: bool) -> None:
        """One sample (or one sampling window): its latency, calls in flight, and whether any failed."""
        if dropped or rtt_ms > self.too_slow_ms:
            self.limit = max(self.min, int(self.limit * self.backoff))
        elif inflight * 2 >= self.limit:
            self.limit = min(self.max, self.limit + 1)


class AimdLimiter:
    def __init__(self, limit: AimdLimit) -> None:
        self.limit = limit
        self._inflight = 0
        self._lock = threading.Lock()

    def try_acquire(self) -> bool:
        """True if the call may start now; the caller must call done(...) exactly once afterwards."""
        with self._lock:
            if self._inflight >= self.limit.limit:
                return False                  # shed: reject at once instead of queueing
            self._inflight += 1
            return True

    def done(self, rtt_ms: int, dropped: bool) -> None:
        with self._lock:
            self.limit.on_sample(rtt_ms, self._inflight, dropped)
            self._inflight -= 1


def latency_ms(concurrent: int, capacity: int, base_ms: int) -> int:
    """A server that works on `capacity` calls at once; beyond that, calls share it and each gets slower."""
    return math.floor(base_ms * max(1.0, concurrent / capacity) + 0.5)   # Java Math.round, not banker's rounding


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The gauge: limit 3 admits 3, rejects the 4th, admits again after one finishes.
    g = AimdLimiter(AimdLimit(3, 1, 3, 0.9, 1000))
    assert g.try_acquire() and g.try_acquire() and g.try_acquire() and not g.try_acquire()
    g.done(5, False)
    assert g.try_acquire(), "a finished call frees a slot"

    # Simulation in rounds (one sampling window each). Demand is unlimited; the server's true capacity changes.
    base, too_slow = 10, 15                   # "too slow" = 1.5 x the healthy latency
    lim = AimdLimit(20, 5, 200, 0.9, too_slow)
    limit_at: list[int] = []
    rtt_at: list[int] = []
    for rnd in range(700):
        capacity = 40 if rnd < 300 else 10 if rnd < 500 else 40   # slows down at 300, recovers at 500
        n = lim.limit                         # as many calls as the limit allows
        rtt = latency_ms(n, capacity, base)
        lim.on_sample(rtt, n, False)
        limit_at.append(lim.limit)
        rtt_at.append(rtt)
    # Steady state: a sawtooth just under the point where latency passes 15 ms (1.5 x 40 = 60 calls).
    avg = fmean(limit_at[150:300])
    assert 50 < avg <= 61, f"steady limit should sit near 60, got {avg}"
    # Capacity falls to 10: multiplicative decrease brings the limit under 16 within 20 rounds.
    r = next(i for i in range(300, 700) if limit_at[i] <= 16)
    assert r - 300 <= 20, f"decrease took {r - 300} rounds"
    slow_avg = fmean(rtt_at[340:500])
    assert slow_avg <= 16, f"latency must stay near healthy while the limit adapts, got {slow_avg}"
    # A fixed limit of 60 would have made every call 6 times slower.
    assert latency_ms(60, 10, base) == 60
    # Capacity recovers: additive increase climbs one per round, so it takes tens of rounds.
    assert limit_at[510] < 30 and limit_at[560] >= 50, f"slow climb back: {limit_at[510]} then {limit_at[560]}"
    print(f"AimdLimiter: OK (steady limit {round(avg)}, cut to 16 in {r - 300} rounds, "
          f"latency {round(slow_avg)} ms while the server was slow)")
