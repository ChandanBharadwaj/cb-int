"""Count-Min Sketch with a small top-k tracker for heavy hitters.

Mirrors code/28-probabilistic-structures/CountMinSketch.java and page 28 #cms.
Python differences: 64/32-bit wrap-around is masked by hand; random.Random(42) replaces
java.util.Random(42), so the stream differs but the asserted properties are the same.
"""
from __future__ import annotations

import bisect
import math
import random
from collections import Counter

M64 = (1 << 64) - 1


def to_i32(x: int) -> int:
    x &= 0xFFFFFFFF
    return x - (1 << 32) if x & 0x80000000 else x


def hash64(s: str) -> int:
    """FNV-1a over UTF-16 code units (Java charAt; same as bytes for ASCII), then a finishing mix."""
    h = 0xCBF29CE484222325
    for ch in s:
        h = ((h ^ ord(ch)) * 0x100000001B3) & M64
    h ^= h >> 33
    h = (h * 0xFF51AFD7ED558CCD) & M64
    h ^= h >> 33
    h = (h * 0xC4CEB9FE1A85EC53) & M64
    return h ^ (h >> 33)


class CountMinSketch:
    """d rows of w counters. An estimate is never too low; it can be too high."""

    def __init__(self, epsilon: float, delta: float) -> None:
        self.w = math.ceil(math.e / epsilon)        # wider rows = smaller error
        self.d = math.ceil(math.log(1 / delta))     # more rows  = fewer unlucky answers
        self.table = [[0] * self.w for _ in range(self.d)]
        self.total = 0

    def _cols(self, item: str) -> list[int]:
        h = hash64(item)
        h1, h2 = to_i32(h), to_i32(h >> 32) | 1
        return [to_i32(h1 + row * h2) % self.w for row in range(self.d)]

    def add(self, item: str, count: int = 1) -> None:
        for row, col in enumerate(self._cols(item)):
            self.table[row][col] += count
        self.total += count

    def estimate(self, item: str) -> int:
        """The smallest of the item's d counters: the one polluted least by other items."""
        return min(self.table[row][col] for row, col in enumerate(self._cols(item)))


class TopK:
    """Heavy hitters: the sketch scores every item, a tiny dict remembers the k best.

    Java uses a PriorityQueue plus remove(); for small k a dict and min() is simpler
    and just as fast in Python. For large k use heapq with lazy deletion.
    """

    def __init__(self, k: int, sketch: CountMinSketch) -> None:
        self.k = k
        self.sketch = sketch
        self.best: dict[str, int] = {}

    def offer(self, item: str) -> None:
        self.sketch.add(item, 1)
        e = self.sketch.estimate(item)
        if item in self.best or len(self.best) < self.k:
            self.best[item] = e                          # refresh or fill
            return
        weakest = min(self.best, key=self.best.__getitem__)
        if e > self.best[weakest]:                       # beats the weakest candidate: swap them
            del self.best[weakest]
            self.best[item] = e


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    epsilon, delta = 0.001, 0.01
    cms = CountMinSketch(epsilon, delta)
    assert cms.w == 2719 and cms.d == 5
    top = TopK(5, cms)

    # A skewed stream: query number r is about 1/r as popular as query number 1.
    rnd = random.Random(42)
    distinct, n = 20_000, 200_000
    cdf: list[float] = []
    total = 0.0
    for r in range(distinct):
        total += 1.0 / (r + 1)
        cdf.append(total)
    truth: Counter[str] = Counter()
    for _ in range(n):
        q = f"query-{bisect.bisect_left(cdf, rnd.random() * total)}"   # first cdf >= u
        truth[q] += 1
        top.offer(q)
    assert cms.total == n

    bound = int(epsilon * n)   # 200 for this stream
    over_bound = 0
    for item, count in truth.items():
        est = cms.estimate(item)
        assert est >= count, "a Count-Min Sketch never under-counts"
        if est - count > bound:
            over_bound += 1
    assert over_bound <= delta * len(truth), f"{over_bound} items broke the error bound"
    assert cms.estimate("never-seen") <= bound

    for r in range(5):
        assert f"query-{r}" in top.best, f"missed heavy hitter {r}"
    print(f"CountMinSketch: OK (top 5 = {top.best}, items over bound: {over_bound})")
