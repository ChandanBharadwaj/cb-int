"""IVF (inverted file) index: k-means into nlist clusters, then scan only the nprobe nearest clusters.

Mirrors code/34-vector-search/IvfIndex.java and page 34 #ivf.
Python differences: math.dist (written in C) does the distance work, mapped over the
centroids for speed; random.Random replaces java.util.Random, so clusters differ from the Java
run but the asserted recall and scan shares are the same.
"""
from __future__ import annotations

import math
import random
from collections.abc import Sequence
from itertools import repeat

Vector = Sequence[float]


def nearest(centres: Sequence[Vector], p: Vector) -> int:
    dists = list(map(math.dist, centres, repeat(p)))
    return min(range(len(dists)), key=dists.__getitem__)


def k_means(pts: Sequence[Vector], k: int, iterations: int, seed: int) -> list[tuple[float, ...]]:
    """Lloyd's k-means: assign each point to its nearest centre, move centres to the mean, repeat."""
    rnd = random.Random(seed)
    centres = [tuple(pts[i]) for i in rnd.sample(range(len(pts)), k)]   # k distinct data points
    d = len(pts[0])
    for _ in range(iterations):
        sums = [[0.0] * d for _ in range(k)]
        counts = [0] * k
        for p in pts:
            c = nearest(centres, p)
            counts[c] += 1
            s = sums[c]
            for j in range(d):
                s[j] += p[j]
        centres = [tuple(x / counts[c] for x in sums[c]) if counts[c] else centres[c]   # empty: stay put
                   for c in range(k)]
    return centres


class IvfIndex:
    def __init__(self, data: Sequence[Vector], nlist: int, iterations: int, seed: int) -> None:
        self.data = data
        self.centroids = k_means(data, nlist, iterations, seed)
        self.lists: list[list[int]] = [[] for _ in range(nlist)]   # lists[c] = ids in cluster c
        for vid, v in enumerate(data):
            self.lists[nearest(self.centroids, v)].append(vid)
        self.scanned = 0                                           # vectors compared by the last search

    def search(self, q: Vector, k: int, nprobe: int) -> list[int]:
        """k nearest ids among the nprobe clusters closest to the query."""
        order = sorted(range(len(self.centroids)), key=lambda c: math.dist(self.centroids[c], q))
        candidates = [vid for c in order[:nprobe] for vid in self.lists[c]]
        self.scanned = len(candidates)
        candidates.sort(key=lambda vid: math.dist(self.data[vid], q))   # exact, but only for candidates
        return candidates[:k]


def recall(truth: Sequence[int], got: Sequence[int]) -> float:
    """Fraction of the true top-k that the approximate answer also contains."""
    return len(set(truth) & set(got)) / len(truth)


def brute_force(data: Sequence[Vector], q: Vector, k: int) -> list[int]:
    return sorted(range(len(data)), key=lambda i: math.dist(data[i], q))[:k]


def clustered(n: int, d: int, topics: int, rnd: random.Random) -> list[tuple[float, ...]]:
    """Test data shaped like real embeddings: points scattered around topic centres."""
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
    n, d, nlist, k = 4000, 16, 32, 10
    everything = clustered(n + 100, d, 50, rnd)
    data, queries = everything[:n], everything[n:]
    ivf = IvfIndex(data, nlist, 10, 7)
    assert sum(len(lst) for lst in ivf.lists) == n, "every vector is in exactly one cluster"

    truth = [brute_force(data, q, k) for q in queries]

    probes = (1, 2, 4, 8, 16, 32)
    rec, frac = [], []
    for nprobe in probes:
        hits = scanned_total = 0
        for q, t in zip(queries, truth):
            hits += round(k * recall(t, ivf.search(q, k, nprobe)))
            scanned_total += ivf.scanned
        rec.append(hits / (k * len(queries)))
        frac.append(scanned_total / (n * len(queries)))
        if len(rec) > 1:
            assert rec[-1] >= rec[-2], "more clusters probed can only find more true neighbours"
    assert rec[0] < 1.0, f"one cluster misses neighbours across a cell border, got {rec[0]}"
    assert rec[2] > 0.97, f"4 of 32 clusters should find nearly all neighbours, got {rec[2]}"
    assert frac[2] < 0.20, f"while scanning under a fifth of the data, got {frac[2]}"
    assert rec[5] == 1.0 and frac[5] == 1.0, "nprobe = nlist scans everything, so it is exact"

    summary = "".join(f"  {p} -> {r:.2f} ({f * 100:.0f}%)" for p, r, f in zip(probes, rec, frac))
    print(f"IvfIndex: OK  nprobe -> recall@10 (share scanned):{summary}")
