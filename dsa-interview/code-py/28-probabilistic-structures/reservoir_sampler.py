"""Reservoir sampling (Algorithm R): k uniform picks from a stream of unknown length.

Mirrors code/28-probabilistic-structures/ReservoirSampler.java and page 28 #reservoir.
Python difference: random.Random replaces java.util.Random, so the exact picks differ;
the uniformity check is the same. (random.sample needs the whole sequence up front.)
"""
from __future__ import annotations

import random
from collections.abc import Iterable
from typing import Generic, TypeVar

T = TypeVar("T")


class ReservoirSampler(Generic[T]):
    def __init__(self, k: int, seed: int) -> None:
        self.k = k
        self.reservoir: list[T] = []
        self.random = random.Random(seed)
        self.seen = 0

    def offer(self, item: T) -> None:
        self.seen += 1
        if len(self.reservoir) < self.k:       # the first k items always get in
            self.reservoir.append(item)
            return
        j = self.random.randrange(self.seen)   # uniform in [0, seen)
        if j < self.k:                         # probability k / seen
            self.reservoir[j] = item

    def offer_all(self, items: Iterable[T]) -> None:
        for x in items:
            self.offer(x)

    def sample(self) -> list[T]:
        return list(self.reservoir)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # A stream shorter than k is kept whole.
    tiny: ReservoirSampler[int] = ReservoirSampler(5, 1)
    tiny.offer_all(range(3))
    assert tiny.sample() == [0, 1, 2]

    # The sample never grows past k, and holds only items that were in the stream.
    r: ReservoirSampler[int] = ReservoirSampler(10, 2)
    r.offer_all(range(100_000))
    assert len(r.sample()) == 10 and r.seen == 100_000
    assert all(0 <= v < 100_000 for v in r.sample())
    assert len(set(r.sample())) == 10, "no item is sampled twice"

    # Uniformity: stream 0..9, keep 3. Every item should be kept in 3/10 of the runs.
    trials, n, k = 60_000, 10, 3
    kept = [0] * n
    seeds = random.Random(99)
    for _ in range(trials):
        s: ReservoirSampler[int] = ReservoirSampler(k, seeds.getrandbits(64))
        s.offer_all(range(n))
        for v in s.sample():
            kept[v] += 1
    expected = trials * k / n   # 18,000
    for i in range(n):
        assert abs(kept[i] - expected) < 0.03 * expected, f"item {i} kept {kept[i]} times, expected about {expected}"

    print(f"ReservoirSampler: OK (each of 10 items kept ~30%: {kept})")
