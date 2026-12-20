"""Exact k-nearest-neighbour search: compare the query with every stored vector.

Mirrors code/34-vector-search/BruteForceKnn.java and page 34 #exact (and #distance).
Python differences: vectors are tuples of 64-bit floats (Java uses float32); heapq.nsmallest
does the size-k heap. In real Python code this is one numpy/BLAS matrix product; the standard
library version below is for reading, not for speed.
"""
from __future__ import annotations

import heapq
import math
import random
from collections.abc import Callable, Sequence
from operator import mul

Vector = Sequence[float]
Distance = Callable[[Vector, Vector], float]   # smaller means more similar


def l2_squared(a: Vector, b: Vector) -> float:
    """Squared Euclidean distance. Skipping the square root does not change the ranking."""
    return math.dist(a, b) ** 2


def dot(a: Vector, b: Vector) -> float:
    return sum(map(mul, a, b))


def negative_dot(a: Vector, b: Vector) -> float:
    """A bigger dot product means more similar, so negate it to get "smaller is closer"."""
    return -dot(a, b)


def cosine_distance(a: Vector, b: Vector) -> float:
    """1 - cos(angle). 0 = same direction, 1 = right angles, 2 = opposite."""
    return 1.0 - dot(a, b) / (math.sqrt(dot(a, a)) * math.sqrt(dot(b, b)))


def normalize(v: Vector) -> tuple[float, ...]:
    """Scale a vector to length 1, keeping its direction."""
    length = math.sqrt(dot(v, v))
    return tuple(x / length for x in v)


def search(data: Sequence[Vector], query: Vector, k: int, dist: Distance) -> list[int]:
    """Ids of the k nearest vectors, nearest first. O(n * d) distances + O(n log k) heap."""
    return heapq.nsmallest(k, range(len(data)), key=lambda i: dist(query, data[i]))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The hand-made example from the page. Dimensions: animals, food, money.
    docs = [
        (0.9, 0.1, 0.0),   # 0 kitten care guide
        (0.8, 0.0, 0.1),   # 1 dog training tips
        (0.0, 0.9, 0.1),   # 2 pasta recipe
        (0.5, 0.4, 0.6),   # 3 pet food prices
        (0.0, 0.0, 0.9),   # 4 stock market news
    ]
    puppy = (0.85, 0.05, 0.0)
    assert search(docs, puppy, 2, l2_squared) == [0, 1]
    assert search(docs, puppy, 2, cosine_distance) == [0, 1]
    assert abs(math.sqrt(l2_squared(puppy, docs[0])) - 0.0707) < 1e-3

    # Length matters to the dot product, not to cosine: a long vector wins on dot alone.
    loud = (3.0, 3.0, 3.0)
    assert negative_dot(puppy, loud) < negative_dot(puppy, docs[0]), "dot product rewards length"
    assert cosine_distance(puppy, loud) > cosine_distance(puppy, docs[0]), "cosine ignores length"

    # The heap must give the same answer as sorting all n distances.
    rnd = random.Random(34)
    n, d = 2000, 32
    data = [tuple(rnd.gauss(0, 1) for _ in range(d)) for _ in range(n)]
    q = tuple(rnd.gauss(0, 1) for _ in range(d))
    everything = sorted(range(n), key=lambda i: l2_squared(q, data[i]))
    assert search(data, q, 10, l2_squared) == everything[:10]

    # After normalising to length 1, Euclidean, cosine and dot product give the same ranking.
    unit = [normalize(v) for v in data]
    uq = normalize(q)
    by_l2 = search(unit, uq, 10, l2_squared)
    assert by_l2 == search(unit, uq, 10, cosine_distance)
    assert by_l2 == search(unit, uq, 10, negative_dot)
    # ...and the identity behind it: |a - b|^2 = 2 - 2 (a . b) when both have length 1.
    assert abs(l2_squared(unit[0], uq) - (2 - 2 * dot(unit[0], uq))) < 1e-9

    assert len(search(docs, puppy, 99, l2_squared)) == 5, "k larger than n returns everything"
    print("BruteForceKnn: OK (top-10 of 2,000 matches a full sort; three metrics agree on unit vectors)")
