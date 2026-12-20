"""A retry budget: retries may add at most `ratio` (say 10%) on top of the original requests.

Mirrors code/52-connection-pools-backpressure/RetryBudget.java and page 52 #retries.
Every original request earns `ratio` of a retry; a retry spends one. A small token bucket
adds a floor of retries per second so a quiet client can still retry. Without a budget, a
client that retries 3 times turns an overloaded server's 1,000 req/s into 4,000 req/s.
Python differences: dataclasses; time is passed in as milliseconds (no clock reads), so the
test is deterministic; random.Random differs from java.util.Random, so the test checks the
same bounds rather than the same counts.
"""
from __future__ import annotations

import random
from dataclasses import dataclass, field


@dataclass
class TokenBucket:
    """Holds up to `capacity` tokens, refilled at `per_second`."""
    capacity: float
    per_second: float
    last_ms: int = 0
    tokens: float = field(init=False)

    def __post_init__(self) -> None:
        self.tokens = self.capacity

    def try_take(self, now_ms: int) -> bool:
        self.tokens = min(self.capacity, self.tokens + (now_ms - self.last_ms) / 1000 * self.per_second)
        self.last_ms = now_ms
        if self.tokens < 1:
            return False
        self.tokens -= 1
        return True


class RetryBudget:
    def __init__(self, ratio: float, max_balance: float, floor_per_second: float, now_ms: int = 0) -> None:
        self.ratio, self.max_balance = ratio, max_balance
        self.balance = 0.0                    # retries earned by recent original requests
        self.floor = TokenBucket(floor_per_second, floor_per_second, now_ms)

    def on_request(self) -> None:
        """Call for every original request (not for retries)."""
        self.balance = min(self.max_balance, self.balance + self.ratio)

    def try_retry(self, now_ms: int) -> bool:
        """Call before a retry; False means "do not retry, fail now"."""
        if self.balance >= 1:
            self.balance -= 1
            return True
        return self.floor.try_take(now_ms)


def run(budget: RetryBudget | None, per_second: int, seconds: int, fail_rate: float,
        max_retries: int, seed: int) -> tuple[int, int, int]:
    """Returns (originals, attempts, failed_finally)."""
    rnd = random.Random(seed)
    originals = attempts = failed = 0
    for s in range(seconds):
        for i in range(per_second):
            now = s * 1000 + i * 1000 // per_second
            originals += 1
            attempts += 1
            if budget:
                budget.on_request()
            ok = rnd.random() >= fail_rate
            for _ in range(max_retries):
                if ok or (budget and not budget.try_retry(now)):
                    break
                attempts += 1
                ok = rnd.random() >= fail_rate
            failed += not ok
    return originals, attempts, failed


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # Token bucket: a burst of `capacity`, then `per_second`.
    tb = TokenBucket(5, 10)
    assert sum(tb.try_take(0) for _ in range(20)) == 5, "burst is the capacity"
    assert not tb.try_take(50) and tb.try_take(100), "one token per 100 ms at 10/s"

    # The storm: the server is down (every attempt fails). 3 retries each = 4x the load.
    naive = run(None, 1000, 10, 1.0, 3, 52)
    assert naive[1] == 4 * naive[0], "3 retries must quadruple the attempts"
    # With a 10% budget and a floor of 10 retries/s: at most about 1.1x + 10/s.
    capped = run(RetryBudget(0.1, 100, 10), 1000, 10, 1.0, 3, 52)
    amp = capped[1] / capped[0]
    assert amp <= 1.1 + (10 * 10 + 100 + 10) / capped[0], f"budget must cap the extra load, got {amp}"
    assert amp >= 1.09, f"the budget should still allow its 10%, got {amp}"

    # Healthy server with 2% random failures: the budget is not in the way, retries fix almost every failure.
    healthy = run(RetryBudget(0.1, 100, 10), 1000, 10, 0.02, 3, 52)
    assert healthy[2] == 0, f"independent failures at 2% should all be retried away, {healthy[2]} left"
    assert healthy[1] < healthy[0] * 1.03, "few retries needed"
    print(f"RetryBudget: OK (down server: {naive[1] / naive[0]:.2f}x load without budget, {amp:.2f}x with; "
          f"healthy: {healthy[2]} failures left)")
