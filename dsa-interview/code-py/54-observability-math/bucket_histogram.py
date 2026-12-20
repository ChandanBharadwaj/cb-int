"""A fixed-bucket histogram as Prometheus "classic" histograms store it, with histogram_quantile.

Mirrors code/54-observability-math/BucketHistogram.java and page 54 #buckets.
One counter per upper bound (le, "less than or equal"), plus +Inf. Same bounds merge by adding counts,
which is why histograms aggregate across pods and percentiles do not. quantile() follows PromQL's
histogram_quantile (promql/quantile.go, BucketQuantile): find the bucket holding rank q x total,
interpolate linearly inside it; the lowest bucket starts at 0; a rank in +Inf returns the highest finite bound.
Python differences: bisect_left plays Arrays.binarySearch; random.Random differs from java.util.Random,
so the sample differs and the test checks the same bounds.
"""
from __future__ import annotations

import math
import random
from bisect import bisect_left
from itertools import accumulate


class BucketHistogram:
    def __init__(self, bounds: list[float]) -> None:
        if any(b <= a for a, b in zip(bounds, bounds[1:])):
            raise ValueError("bounds must increase")
        self.bounds = list(bounds)                 # finite upper bounds; +Inf is implicit
        self.counts = [0] * (len(bounds) + 1)      # per bucket; the last one is +Inf
        self.sum = 0.0

    def observe(self, v: float) -> None:
        self.counts[bisect_left(self.bounds, v)] += 1   # le: v == bound belongs to that bucket
        self.sum += v

    def cumulative(self) -> list[int]:
        return list(accumulate(self.counts))

    def merge(self, other: BucketHistogram) -> BucketHistogram:
        if self.bounds != other.bounds:
            raise ValueError("bucket bounds differ")
        m = BucketHistogram(self.bounds)
        m.counts = [a + b for a, b in zip(self.counts, other.counts)]
        m.sum = self.sum + other.sum
        return m

    def quantile(self, q: float) -> float:
        cum = self.cumulative()
        n = cum[-1]
        if n == 0:
            return math.nan
        rank = q * n
        b = 0
        while b < len(self.bounds) and cum[b] < rank:      # search the finite buckets only
            b += 1
        if b == len(self.bounds):
            return self.bounds[-1]                          # rank is in +Inf: best we can say
        if b == 0 and self.bounds[0] <= 0:
            return self.bounds[0]
        start = 0.0 if b == 0 else self.bounds[b - 1]
        below = 0 if b == 0 else cum[b - 1]
        return start + (self.bounds[b] - start) * ((rank - below) / (cum[b] - below))

    def fraction_at_most(self, x: float) -> float:
        """Exact when x is a bucket bound; interpolated (a guess) otherwise."""
        cum = self.cumulative()
        n = cum[-1]
        b = bisect_left(self.bounds, x)
        if b < len(self.bounds) and self.bounds[b] == x:
            return cum[b] / n
        if b == len(self.bounds):
            return cum[b - 1] / n
        start = 0.0 if b == 0 else self.bounds[b - 1]
        below = 0 if b == 0 else cum[b - 1]
        return (below + (cum[b] - below) * (x - start) / (self.bounds[b] - start)) / n


def exact_nearest_rank(xs: list[float], q: float) -> float:
    s = sorted(xs)
    return s[max(0, math.ceil(q * len(s)) - 1)]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    DEF = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000]   # client default buckets, in ms

    h0 = BucketHistogram(DEF)
    for v in (100, 100.0001, 20000):
        h0.observe(v)
    assert h0.counts[4] == 1 and h0.counts[5] == 1 and h0.counts[11] == 1, "le is inclusive"

    same = BucketHistogram(DEF)
    for _ in range(100):
        same.observe(260)
    assert abs(same.quantile(0.99) - 497.5) < 1e-9, "estimate spreads the bucket evenly: 250 + 250 x 0.99"
    assert abs(same.quantile(0.5) - 375) < 1e-9

    rnd = random.Random(54)
    xs = [80 * math.exp(0.6 * rnd.gauss(0, 1)) for _ in range(20000)]
    a, b, everything = BucketHistogram(DEF), BucketHistogram(DEF), BucketHistogram(DEF)
    for i, x in enumerate(xs):
        (a if i % 3 == 0 else b).observe(x)
        everything.observe(x)
    true_p99, est = exact_nearest_rank(xs, 0.99), everything.quantile(0.99)
    k = bisect_left(DEF, true_p99)
    lo, hi = (0 if k == 0 else DEF[k - 1]), DEF[k]
    assert lo <= est <= hi, f"estimate {est} outside [{lo}, {hi}]"
    assert abs(est - true_p99) <= hi - lo, "error is bounded by the bucket width"

    merged = a.merge(b)
    assert merged.counts == everything.counts and merged.quantile(0.99) == everything.quantile(0.99)
    try:
        a.merge(BucketHistogram([1, 2, 3]))
        raise AssertionError("different bounds must not merge")
    except ValueError:
        pass

    slow = BucketHistogram(DEF)
    for i in range(100):
        slow.observe(50 if i < 95 else 60000)
    assert slow.quantile(0.99) == 10000, "cannot see past the last finite bucket"

    s = BucketHistogram([5, 10, 25, 50, 100, 250, 300, 500, 1000, 2500, 5000, 10000])
    for x in xs:
        s.observe(x)
    exact = sum(x <= 300 for x in xs) / len(xs)
    assert s.fraction_at_most(300) == exact, "boundary at 300 ms gives the exact ratio"
    guess = everything.fraction_at_most(300)
    assert guess != exact and abs(guess - exact) < 0.05
    print(f"BucketHistogram: OK (true p99 {true_p99:.1f} ms, histogram_quantile {est:.1f} ms in bucket ({lo}, {hi}]; "
          f"under 300 ms exact {exact:.4f}, guessed {guess:.4f})")
