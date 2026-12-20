"""A log-linear histogram in the style of HdrHistogram, with bounded relative error.

Mirrors code/54-observability-math/LogLinearHistogram.java and page 54 #loglinear.
Values below M = 2**k are counted exactly; above, each power-of-two range is split into M/2 equal
sub-buckets, so a bucket is never wider than 1 / (M/2) of its lowest value. M/2 >= 10**digits gives
"digits significant digits". Buckets are fixed by (digits, max value), so histograms merge by adding counts.
Python differences: int.bit_length() replaces Long.numberOfLeadingZeros; the random test is scaled down
from 200,000 to 50,000 values per digit setting to keep the run short.
"""
from __future__ import annotations

import math
import random


class LogLinearHistogram:
    def __init__(self, digits: int, max_value: int) -> None:
        if not 0 <= digits <= 5:
            raise ValueError("digits 0..5")
        self.digits = digits
        k = 1
        while (1 << k) < 2 * 10 ** digits:
            k += 1
        self.m, self.half, self.shift_base = 1 << k, 1 << (k - 1), k - 1
        self.max_value = max_value
        self.counts = [0] * (self.index(max_value) + 1)
        self.total = 0

    def index(self, v: int) -> int:
        if v < 0:
            raise ValueError("negative")
        if v < self.m:
            return v
        e = (v.bit_length() - 1) - self.shift_base          # v >> e lands in [half, m)
        return self.m + (e - 1) * self.half + ((v >> e) - self.half)

    def lowest(self, idx: int) -> int:
        if idx < self.m:
            return idx
        e, sub = divmod(idx - self.m, self.half)
        return (sub + self.half) << (e + 1)

    def width(self, idx: int) -> int:
        return 1 if idx < self.m else 1 << ((idx - self.m) // self.half + 1)

    def representative(self, idx: int) -> float:
        return idx if idx < self.m else self.lowest(idx) + (self.width(idx) - 1) / 2

    def record(self, v: int) -> None:
        self.counts[self.index(v)] += 1
        self.total += 1

    def merge(self, other: LogLinearHistogram) -> LogLinearHistogram:
        if other.digits != self.digits or len(other.counts) != len(self.counts):
            raise ValueError("layouts differ")
        r = LogLinearHistogram(self.digits, self.max_value)
        r.counts = [a + b for a, b in zip(self.counts, other.counts)]
        r.total = self.total + other.total
        return r

    def percentile(self, p: float) -> float:
        rank, run = max(1, math.ceil(p * self.total)), 0
        for i, c in enumerate(self.counts):
            run += c
            if run >= rank:
                return self.representative(i)
        return math.nan


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    HOUR_US = 3_600_000_000

    for d in (1, 2, 3):
        h = LogLinearHistogram(d, HOUR_US)
        bound = 10 ** -d
        assert h.half >= 10 ** d, f"enough sub-buckets for {d} digits"
        rnd = random.Random(d)
        for _ in range(50_000):                       # scaled down from 200,000 in the Java test
            v = int(math.exp(rnd.random() * math.log(HOUR_US)))
            idx = h.index(v)
            assert h.lowest(idx) <= v < h.lowest(idx) + h.width(idx), "v outside its bucket"
            assert abs(h.representative(idx) - v) <= bound * max(v, 1), "relative error too big"
        for i in range(len(h.counts) - 1):
            assert h.lowest(i) + h.width(i) == h.lowest(i + 1), "buckets are contiguous"

    a, b = LogLinearHistogram(2, HOUR_US), LogLinearHistogram(2, HOUR_US)
    rnd = random.Random(54)
    xs = []
    for i in range(100_000):
        x = int(40_000 * math.exp(0.7 * rnd.gauss(0, 1))) + (900_000 if rnd.random() < 0.02 else 0)
        xs.append(x)
        (a if i % 2 == 0 else b).record(x)
    everything = a.merge(b)
    s = sorted(xs)
    for p in (0.5, 0.9, 0.99, 0.999):
        exact = s[math.ceil(p * len(s)) - 1]
        est = everything.percentile(p)
        assert abs(est - exact) <= 0.01 * exact, f"p{p} {est} vs {exact}"
    assert everything.total == len(xs)
    used = sum(c > 0 for c in everything.counts)
    print(f"LogLinearHistogram: OK (2 digits: {len(everything.counts)} buckets cover 1 us..1 h, {used} used; "
          f"p99 {everything.percentile(0.99):.0f} us vs exact {s[math.ceil(0.99 * len(s)) - 1]})")
