"""HyperLogLog: estimate how many DIFFERENT items a stream contained, in m small registers.

Mirrors code/28-probabilistic-structures/HyperLogLog.java and page 28 #hll.
Python differences: 64-bit hash math is masked; Long.numberOfLeadingZeros becomes
64 - x.bit_length(); Math.round becomes java_round (Python's round() rounds halves to even).
"""
from __future__ import annotations

import math

M64 = (1 << 64) - 1


def hash64(s: str) -> int:
    h = 0xCBF29CE484222325
    for ch in s:                                   # Java charAt: UTF-16 units, same as bytes for ASCII
        h = ((h ^ ord(ch)) * 0x100000001B3) & M64
    h ^= h >> 33
    h = (h * 0xFF51AFD7ED558CCD) & M64
    h ^= h >> 33
    h = (h * 0xC4CEB9FE1A85EC53) & M64
    return h ^ (h >> 33)


class HyperLogLog:
    def __init__(self, p: int) -> None:
        if not 4 <= p <= 16:
            raise ValueError("p must be 4..16")
        self.p = p
        self.m = 1 << p
        self.registers = bytearray(self.m)   # longest "run of zeros + 1" seen per register

    def add(self, item: str) -> None:
        self.add_hash(hash64(item))

    def add_hash(self, h: int) -> None:
        bucket = h >> (64 - self.p)                       # top p bits: which register
        rest = (h << self.p) & M64                        # the other 64 - p bits
        rank = min(64 - rest.bit_length(), 64 - self.p) + 1
        if rank > self.registers[bucket]:
            self.registers[bucket] = rank

    def estimate(self) -> int:
        m = self.m
        total = sum(2.0 ** -r for r in self.registers)    # harmonic-mean denominator
        empty = self.registers.count(0)
        alpha = 0.7213 / (1 + 1.079 / m)                   # bias correction (m >= 128)
        raw = alpha * m * m / total
        if raw <= 2.5 * m and empty > 0:                   # few items: linear counting
            return java_round(m * math.log(m / empty))
        return java_round(raw)

    def merge(self, other: HyperLogLog) -> None:
        """Union of two streams: keep the larger record in every register."""
        if other.p != self.p:
            raise ValueError("precision must match")
        self.registers = bytearray(map(max, self.registers, other.registers))

    def standard_error(self) -> float:
        return 1.04 / math.sqrt(self.m)


def java_round(x: float) -> int:
    """Math.round rounds halves up; Python's round() rounds halves to even."""
    return math.floor(x + 0.5)


def error_of(estimate: int, truth: int) -> float:
    return abs(estimate - truth) / truth


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    hll = HyperLogLog(12)                       # 4096 registers
    assert hll.estimate() == 0
    assert abs(hll.standard_error() - 0.01625) < 1e-9

    distinct = 1_000_000
    for i in range(distinct):
        hll.add(f"visitor-{i}")
    est = hll.estimate()
    tolerance = 3 * hll.standard_error()        # 3 standard errors = 4.9%
    assert error_of(est, distinct) < tolerance, f"estimate {est} is off by more than 4.9%"

    # Duplicates change nothing: the same item always produces the same hash.
    for i in range(0, distinct, 3):
        hll.add(f"visitor-{i}")
    assert hll.estimate() == est

    # Small counts use the "count the empty registers" formula and are very accurate.
    small = HyperLogLog(12)
    for i in range(500):
        small.add(f"u{i}")
    assert error_of(small.estimate(), 500) < 0.05, f"small-range estimate {small.estimate()}"

    # Merge: two servers each see part of the traffic, with overlap.
    a, b, both = HyperLogLog(12), HyperLogLog(12), HyperLogLog(12)
    for i in range(60_000):
        a.add(f"v{i}")
        both.add(f"v{i}")
    for i in range(40_000, 100_000):
        b.add(f"v{i}")
        both.add(f"v{i}")
    a.merge(b)
    assert a.registers == both.registers, "merge must equal one big sketch"
    assert error_of(a.estimate(), 100_000) < tolerance

    print(f"HyperLogLog: OK ({distinct:,} distinct estimated as {est:,}, error {error_of(est, distinct) * 100:.2f}%)")
