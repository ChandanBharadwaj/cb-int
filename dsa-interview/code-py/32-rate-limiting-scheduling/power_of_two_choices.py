"""The power of two random choices: sample two servers, send the request to the less loaded one.

Mirrors code/32-rate-limiting-scheduling/PowerOfTwoChoices.java and page 32 #balancing.
Python difference: random.Random(seed) replaces java.util.Random(seed), so exact loads differ;
the asserted bounds (and the "every seed 1..20" check) are the same.
"""
from __future__ import annotations

import random


class PowerOfTwoChoices:
    def __init__(self, servers: int, seed: int) -> None:
        self.load = [0] * servers        # open requests per server
        self.random = random.Random(seed)

    def acquire(self) -> int:
        """Pick a server for a new request and count the request against it."""
        n = len(self.load)
        a, b = self.random.randrange(n), self.random.randrange(n)
        pick = a if self.load[a] <= self.load[b] else b   # two samples, one comparison
        self.load[pick] += 1
        return pick

    def release(self, server: int) -> None:
        """Call when the request finishes."""
        self.load[server] -= 1

    def max_load(self) -> int:
        return max(self.load)


def max_load_with_one_choice(n: int, seed: int) -> int:
    """Baseline: n balls into n bins, one random bin each."""
    bins = [0] * n
    rnd = random.Random(seed)
    for _ in range(n):
        bins[rnd.randrange(n)] += 1
    return max(bins)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # n requests onto n servers, nothing finishes: the classic balls-into-bins experiment.
    n = 100_000
    one = max_load_with_one_choice(n, 32)
    two = PowerOfTwoChoices(n, 32)
    for _ in range(n):
        two.acquire()
    assert two.max_load() < one, "best of two must beat one random choice"
    assert one >= 7, f"one choice: about ln n / ln ln n, got {one}"
    assert two.max_load() <= 4, f"two choices: about log2(ln n) + 1, got {two.max_load()}"

    # It holds for every seed tried, not for one lucky seed.
    for seed in range(1, 21):
        t = PowerOfTwoChoices(10_000, seed)
        for _ in range(10_000):
            t.acquire()
        assert t.max_load() < max_load_with_one_choice(10_000, seed), f"seed {seed}"

    # Heavier load: 20 requests per server. The gap above the average stays small.
    heavy = PowerOfTwoChoices(1000, 7)
    for _ in range(20_000):
        heavy.acquire()
    assert heavy.max_load() <= 20 + 3, f"max load {heavy.max_load()}"

    # release() balances acquire().
    lb = PowerOfTwoChoices(8, 1)
    lb.release(lb.acquire())
    assert lb.max_load() == 0

    print(f"PowerOfTwoChoices: OK ({n} requests on {n} servers: busiest has {one} with one choice, {two.max_load()} with two)")
