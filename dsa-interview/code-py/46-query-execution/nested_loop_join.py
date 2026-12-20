"""Nested-loop join: plain (every pair) and with an index on the inner key.

Mirrors code/46-query-execution/NestedLoopJoin.java and page 46 #joins.
Rows are (key, payload); a result row is (key, outer_payload, inner_payload). Python
differences: Java's TreeMap stands in for a B+ tree; here a sorted list searched with bisect
plays the same role (an O(log n) descent, then a walk over equal keys).
"""
from __future__ import annotations

import bisect
import random

Row = tuple[int, int]


def plain(outer: list[Row], inner: list[Row]) -> tuple[list[tuple[int, int, int]], int]:
    """Returns (rows, comparisons)."""
    out = []
    comparisons = 0
    for r in outer:
        for s in inner:
            comparisons += 1
            if r[0] == s[0]:
                out.append((r[0], r[1], s[1]))
    return out, comparisons


def build_index(inner: list[Row]) -> list[Row]:
    """CREATE INDEX: built once, sorted by key."""
    return sorted(inner)


def with_index(outer: list[Row], idx: list[Row]) -> list[tuple[int, int, int]]:
    out = []
    for r in outer:
        i = bisect.bisect_left(idx, (r[0],))        # O(log n) descent to the first equal key
        while i < len(idx) and idx[i][0] == r[0]:
            out.append((r[0], r[1], idx[i][1]))
            i += 1
    return out


def random_table(rnd: random.Random, n: int, keys: int) -> list[Row]:
    return [(rnd.randrange(keys), i) for i in range(n)]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    rnd = random.Random(7)
    for trial in range(200):
        r = random_table(rnd, rnd.randrange(40), 1 + rnd.randrange(15))
        s = random_table(rnd, rnd.randrange(40), 1 + rnd.randrange(15))
        a, comparisons = plain(r, s)
        assert comparisons == len(r) * len(s), "plain NL compares every pair"
        b = with_index(r, build_index(s))
        assert sorted(a) == sorted(b), "index NL disagrees with plain NL"

    # the classic disaster: an outer table against an inner one without an index
    n = 5_000
    _, comparisons = plain(random_table(rnd, n, 1_000), random_table(rnd, n, 1_000))
    assert comparisons == n * n
    print(f"NestedLoopJoin: OK ({n:,} x {n:,} rows = {comparisons:,} comparisons without an index)")
