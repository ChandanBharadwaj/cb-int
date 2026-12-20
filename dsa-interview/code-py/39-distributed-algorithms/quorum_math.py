"""Quorum arithmetic for N replicas, W write acks and R read replies, checked by brute force.

Mirrors code/39-distributed-algorithms/QuorumMath.java and page 39 #quorum.
Python differences: math.comb would replace the hand-written choose (kept to mirror the Java;
the test checks the two agree),
int.bit_count (3.10+) replaces Integer.bitCount, and Fraction would make missProbability exact;
the float version is kept to match the Java.
"""
from __future__ import annotations

import math


def reads_see_latest_write(n: int, r: int, w: int) -> bool:
    """Every read set meets every write set exactly when R + W > N."""
    return r + w > n


def min_overlap(n: int, r: int, w: int) -> int:
    """The smallest possible overlap between a read set and a write set."""
    return max(0, r + w - n)


def writes_overlap(n: int, w: int) -> bool:
    """Two writes always share a replica when 2W > N, so one replica can order them."""
    return 2 * w > n


def write_failures_tolerated(n: int, w: int) -> int:
    return n - w


def read_failures_tolerated(n: int, r: int) -> int:
    return n - r


def choose(n: int, k: int) -> int:
    if k < 0 or k > n:
        return 0
    c = 1
    for i in range(1, k + 1):
        c = c * (n - k + i) // i              # exact at every step
    return c


def miss_probability(n: int, r: int, w: int) -> float:
    """Chance that a random read set misses a random write set completely: C(N-W, R) / C(N, R)."""
    return choose(n - w, r) / choose(n, r)


def brute_min_overlap(n: int, r: int, w: int) -> int:
    """The smallest overlap over all read sets of size r and write sets of size w."""
    reads = [a for a in range(1 << n) if a.bit_count() == r]
    writes = [b for b in range(1 << n) if b.bit_count() == w]
    return min((a & b).bit_count() for a in reads for b in writes)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    for n in range(1, 8):
        for r in range(1, n + 1):
            for w in range(1, n + 1):
                brute = brute_min_overlap(n, r, w)
                assert brute == min_overlap(n, r, w), f"{n} {r} {w}"
                assert (brute > 0) == reads_see_latest_write(n, r, w)
                assert (miss_probability(n, r, w) == 0) == reads_see_latest_write(n, r, w)
                assert choose(n, r) == math.comb(n, r)

    assert reads_see_latest_write(3, 2, 2) and min_overlap(3, 2, 2) == 1       # the usual Dynamo setting
    assert not reads_see_latest_write(3, 1, 1)
    assert abs(miss_probability(3, 1, 1) - 2 / 3) < 1e-12, "R=W=1 of 3 misses 2 times in 3"
    assert reads_see_latest_write(3, 1, 3) and write_failures_tolerated(3, 3) == 0, "write-all: no write availability"
    assert writes_overlap(5, 3) and not writes_overlap(4, 2), "majorities overlap; halves need not"
    assert write_failures_tolerated(5, 3) == 2 and read_failures_tolerated(5, 3) == 2
    assert choose(7, 3) == 35 and choose(3, 5) == 0
    print("QuorumMath: OK (R + W > N matches brute force for every N up to 7)")
