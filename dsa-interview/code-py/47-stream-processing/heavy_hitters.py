"""Misra-Gries and Space-Saving: the most frequent items of a stream with k counters.

Mirrors code/47-stream-processing/HeavyHitters.java and page 47 #algorithms.
Misra-Gries never overestimates and undercounts by at most n / (k + 1). Space-Saving never
underestimates and overcounts by at most its smallest counter, which is <= n / k. Every item
seen more than n / k times (n / (k + 1) for Misra-Gries) is still tracked.
Python differences: the Zipf sampler uses bisect on the cumulative weights (Java walks the
array; same answer, faster); collections.Counter gives the exact counts and most_common().
The random streams differ from Java's, so the checks are the error bounds, not exact numbers.
"""
from __future__ import annotations

import bisect
import random
from collections import Counter


class SpaceSaving:
    def __init__(self, k: int) -> None:
        self.k = k
        self.slots: dict[str, list[int]] = {}           # item -> [count, error]

    def add(self, item: str) -> None:
        c = self.slots.get(item)
        if c is not None:
            c[0] += 1
            return
        if len(self.slots) < self.k:
            self.slots[item] = [1, 0]
            return
        victim = min(self.slots, key=lambda key: self.slots[key][0])   # a min-heap makes this O(log k)
        low = self.slots.pop(victim)[0]
        self.slots[item] = [low + 1, low]               # inherit the victim's count: it may have been us

    def min_count(self) -> int:
        return 0 if len(self.slots) < self.k else min(c[0] for c in self.slots.values())

    def top(self, m: int) -> list[str]:
        return sorted(self.slots, key=lambda key: -self.slots[key][0])[:m]


class MisraGries:
    def __init__(self, k: int) -> None:
        self.k = k
        self.counters: dict[str, int] = {}

    def add(self, item: str) -> None:
        if item in self.counters or len(self.counters) < self.k:
            self.counters[item] = self.counters.get(item, 0) + 1
            return
        # no room: this item and every tracked item each lose one (k + 1 occurrences cancelled)
        self.counters = {key: v - 1 for key, v in self.counters.items() if v > 1}

    def estimate(self, item: str) -> int:
        return self.counters.get(item, 0)


def skewed(rnd: random.Random, n: int, distinct: int, s: float) -> list[str]:
    """Zipf-like stream: item i appears with weight 1 / (i + 1)^s."""
    cum, total = [], 0.0
    for i in range(distinct):
        total += 1 / (i + 1) ** s
        cum.append(total)
    return [f"p{min(bisect.bisect_left(cum, rnd.random() * total), distinct - 1)}" for _ in range(n)]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    rnd = random.Random(2024)
    for trial in range(300):
        k, n = 2 + rnd.randrange(10), 1 + rnd.randrange(2000)
        stream = skewed(rnd, n, 3 + rnd.randrange(60), rnd.random() * 2)
        exact = Counter(stream)
        ss, mg = SpaceSaving(k), MisraGries(k)
        for x in stream:
            ss.add(x)
            mg.add(x)

        assert ss.min_count() * k <= n, "smallest Space-Saving counter must be <= n / k"
        for item, (est, err) in ss.slots.items():
            assert est >= exact[item] and est - err <= exact[item], f"Space-Saving bounds broken for {item}"
        for item, truth in exact.items():
            est = mg.estimate(item)
            assert est <= truth and truth - est <= n // (k + 1), "Misra-Gries bounds broken"
            if truth * k > n:
                assert item in ss.slots, "Space-Saving lost a heavy hitter"
            if truth * (k + 1) > n:
                assert est > 0, "Misra-Gries lost a heavy hitter"

    # skewed traffic: with 100 counters (1% of the products) the true top 5 of 100,000 events
    # over 10,000 products are found
    stream = skewed(rnd, 100_000, 10_000, 1.2)
    ss = SpaceSaving(100)
    for x in stream:
        ss.add(x)
    truth = [item for item, _ in Counter(stream).most_common(5)]
    assert set(ss.top(5)) == set(truth), "top 5 differ"
    print("HeavyHitters: OK (error bounds hold on 300 streams; top 5 of 100,000 events found with 100 counters)")
