"""Product quantization: cut vectors into m chunks, store one byte (a centre id) per chunk.

Mirrors code/34-vector-search/ProductQuantizer.java and page 34 #pq.
Python differences: codes are `bytes` (unsigned, so no & 0xff); math.dist does the distance
work. Training 256-centre codebooks is the slow part in pure Python, so k-means runs 5
iterations here instead of Java's 8 (about 5 s instead of 7 s; recall barely changes).
"""
from __future__ import annotations

import math
import random
from collections.abc import Sequence
from itertools import repeat

KS = 256   # centres per chunk: an id fits in one byte
Vector = Sequence[float]


def _nearest(centres: Sequence[Vector], p: Vector) -> int:
    dists = list(map(math.dist, centres, repeat(p)))
    return min(range(len(dists)), key=dists.__getitem__)


def k_means(pts: Sequence[Vector], k: int, iterations: int, seed: int) -> list[tuple[float, ...]]:
    rnd = random.Random(seed)
    centres = [tuple(pts[rnd.randrange(len(pts))]) for _ in range(k)]
    d = len(pts[0])
    for _ in range(iterations):
        sums = [[0.0] * d for _ in range(k)]
        counts = [0] * k
        for p in pts:
            c = _nearest(centres, p)
            counts[c] += 1
            s = sums[c]
            for i in range(d):
                s[i] += p[i]
        centres = [tuple(x / counts[c] for x in sums[c]) if counts[c] else centres[c] for c in range(k)]
    return centres


class ProductQuantizer:
    def __init__(self, training: Sequence[Vector], m: int, iterations: int, seed: int) -> None:
        """Learn one codebook per chunk by running k-means on that chunk of the training vectors."""
        self.m = m
        self.sub = len(training[0]) // m
        self.codebooks = [k_means([tuple(v[j * self.sub:(j + 1) * self.sub]) for v in training],
                                  KS, iterations, seed + j) for j in range(m)]

    def _chunks(self, v: Vector):
        return (v[j * self.sub:(j + 1) * self.sub] for j in range(self.m))

    def encode(self, v: Vector) -> bytes:
        """Compress: for each chunk, the id of its nearest centre."""
        return bytes(_nearest(book, chunk) for book, chunk in zip(self.codebooks, self._chunks(v)))

    def distance_table(self, q: Vector) -> list[list[float]]:
        """Once per query: squared distance from each query chunk to each of its 256 centres."""
        return [[math.dist(c, chunk) ** 2 for c in book] for book, chunk in zip(self.codebooks, self._chunks(q))]


def approx_distance(table: list[list[float]], code: bytes) -> float:
    """Estimated squared distance: m table lookups and m additions."""
    return sum(row[c] for row, c in zip(table, code))


def l2(a: Vector, b: Vector) -> float:
    return math.dist(a, b) ** 2


def clustered(n: int, d: int, topics: int, rnd: random.Random) -> list[tuple[float, ...]]:
    centres = [[rnd.gauss(0, 1) for _ in range(d)] for _ in range(topics)]
    out = []
    for _ in range(n):
        c = centres[rnd.randrange(topics)]
        out.append(tuple(x + 0.6 * rnd.gauss(0, 1) for x in c))
    return out


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    rnd = random.Random(34)
    n, d, m, k, nq = 5000, 32, 8, 10, 50
    everything = clustered(n + nq, d, 50, rnd)
    data = everything[:n]
    pq = ProductQuantizer(data, m, 5, 1)   # Java: 8 iterations (scaled down for CPython speed)

    codes = [pq.encode(v) for v in data]
    assert len(codes[0]) == 8 and d * 4 // len(codes[0]) == 16, "128 bytes -> 8 bytes is 16x smaller"

    hit_raw = hit_rerank = 0
    rel_error = 0.0
    for qi in range(nq):
        q = everything[n + qi]
        table = pq.distance_table(q)
        truth = sorted(range(n), key=lambda i: l2(data[i], q))[:k]
        truth_set = set(truth)

        shortlist = sorted(range(n), key=lambda i: approx_distance(table, codes[i]))[:100]   # codes only
        hit_raw += sum(i in truth_set for i in shortlist[:k])
        reranked = sorted(shortlist, key=lambda i: l2(data[i], q))[:k]                       # 100 full vectors
        hit_rerank += sum(i in truth_set for i in reranked)

        exact = l2(data[truth[0]], q)
        rel_error += abs(approx_distance(table, codes[truth[0]]) - exact) / exact / nq
    raw, rer = hit_raw / (k * nq), hit_rerank / (k * nq)
    assert raw > 0.5, f"the estimate alone ranks most true neighbours in the top 10, got {raw}"
    assert raw < 1.0, "but not all: 8 bytes cannot hold 128 bytes of detail"
    assert rer > 0.95, f"re-ranking a shortlist of 100 with full vectors repairs it, got {rer}"
    assert rel_error < 0.5, f"estimated distances stay near the true ones, got {rel_error}"

    print(f"ProductQuantizer: OK (16x smaller; recall@10 from codes {raw:.2f}, after re-ranking 100 {rer:.2f}; "
          f"distance error {rel_error * 100:.0f}%)")
