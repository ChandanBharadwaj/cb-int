"""Locality-sensitive hashing for cosine similarity with random hyperplanes (one bit per plane).

Mirrors code/34-vector-search/HyperplaneLsh.java and page 34 #lsh.
Python differences: random.Random.gauss replaces nextGaussian (so the planes differ from the
Java run; the asserted rates are the same) and vectors are tuples of 64-bit floats.
"""
from __future__ import annotations

import math
import random
from collections import defaultdict
from collections.abc import Sequence
from operator import mul

Vector = Sequence[float]


def dot(a: Vector, b: Vector) -> float:
    return sum(map(mul, a, b))


def cosine(a: Vector, b: Vector) -> float:
    return dot(a, b) / math.sqrt(dot(a, a) * dot(b, b))


def code(table_planes: Sequence[Vector], v: Vector) -> int:
    """Bit b is 1 when v is on the positive side of hyperplane b (dot product >= 0)."""
    c = 0
    for b, plane in enumerate(table_planes):
        if dot(plane, v) >= 0:
            c |= 1 << b
    return c


class HyperplaneLsh:
    def __init__(self, dims: int, bits_per_table: int, table_count: int, seed: int) -> None:
        rnd = random.Random(seed)
        self.planes = [[tuple(rnd.gauss(0, 1) for _ in range(dims)) for _ in range(bits_per_table)]
                       for _ in range(table_count)]                       # planes[table][bit]
        self.tables: list[defaultdict[int, list[int]]] = [defaultdict(list) for _ in range(table_count)]
        self.vectors: list[Vector] = []

    def add(self, v: Vector) -> None:
        vid = len(self.vectors)
        self.vectors.append(v)
        for planes, table in zip(self.planes, self.tables):
            table[code(planes, v)].append(vid)

    def candidates(self, q: Vector) -> set[int]:
        """Every id that shares a bucket with the query in at least one table."""
        out: set[int] = set()
        for planes, table in zip(self.planes, self.tables):
            out.update(table.get(code(planes, q), ()))
        return out

    def nearest(self, q: Vector) -> int:
        """Best candidate by exact cosine similarity, or -1 when every bucket was empty."""
        return max(self.candidates(q), key=lambda i: cosine(q, self.vectors[i]), default=-1)


def gaussian(d: int, rnd: random.Random) -> tuple[float, ...]:
    return tuple(rnd.gauss(0, 1) for _ in range(d))


def nudge(v: Vector, amount: float, rnd: random.Random) -> tuple[float, ...]:
    """A copy of v with a little noise added: a near neighbour by construction."""
    return tuple(x + amount * rnd.gauss(0, 1) for x in v)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    rnd = random.Random(34)
    d = 64

    # 1. One bit agrees with probability 1 - angle / pi. Measure it with 20,000 hyperplanes.
    a = gaussian(d, rnd)
    b = nudge(a, 0.5, rnd)
    angle = math.acos(cosine(a, b))
    many = [gaussian(d, rnd) for _ in range(20_000)]
    same = sum((dot(p, a) >= 0) == (dot(p, b) >= 0) for p in many)
    measured, predicted = same / len(many), 1 - angle / math.pi
    assert abs(measured - predicted) < 0.015, f"{measured} vs {predicted}"

    # 2. Index 5,000 vectors. Query with a slightly moved copy of a stored vector.
    n, queries = 5000, 300
    data = [gaussian(d, rnd) for _ in range(n)]
    one, eight = HyperplaneLsh(d, 12, 1, 1), HyperplaneLsh(d, 12, 8, 1)
    for v in data:
        one.add(v)
        eight.add(v)
    hit_one = hit_eight = scanned_eight = 0
    for i in range(queries):
        q = nudge(data[i], 0.3, rnd)
        hit_one += one.nearest(q) == i
        hit_eight += eight.nearest(q) == i
        scanned_eight += len(eight.candidates(q))
    r1, r8, share = hit_one / queries, hit_eight / queries, scanned_eight / queries / n
    assert r8 > r1, "more tables give more chances to share a bucket"
    assert r8 > 0.85, f"8 tables should find most planted neighbours, got {r8}"
    assert r1 < 0.6, f"one table of 12 bits misses often, got {r1}"
    assert share < 0.05, f"and it still looks at a small share of the data, got {share}"

    print(f"HyperplaneLsh: OK (bit agreement {measured:.3f}, predicted {predicted:.3f}; found with 1 table "
          f"{r1:.2f}, with 8 tables {r8:.2f}, scanning {share * 100:.1f}%)")
