"""HNSW (hierarchical navigable small world): a layered proximity graph for approximate k-NN.

Mirrors code/34-vector-search/Hnsw.java and page 34 #hnsw.
Python differences: heapq is a min-heap only, so the "worst on top" heap stores negated
distances; math.dist (Euclidean, in C) replaces squared L2, which ranks the same; vectors are
64-bit float tuples and random.Random replaces java.util.Random, so exact numbers differ.
"""
from __future__ import annotations

import heapq
import math
import random
from collections.abc import Sequence

Vector = Sequence[float]


class Hnsw:
    def __init__(self, m: int, ef_construction: int, seed: int) -> None:
        self.m = m
        self.ef_construction = ef_construction
        self.vectors: list[Vector] = []
        self.links: list[list[list[int]]] = []   # links[node][layer] = neighbour ids
        self.rnd = random.Random(seed)
        self.entry = -1
        self.top_layer = -1
        self.distance_count = 0                  # distance computations, for the demo

    def _dist(self, q: Vector, node: int) -> float:
        self.distance_count += 1
        return math.dist(q, self.vectors[node])

    def _search_layer(self, q: Vector, entry_points: list[int], ef: int, layer: int) -> list[int]:
        """Keep the best `ef` nodes found, always expanding the closest unexpanded one."""
        visited = set(entry_points)
        to_expand: list[tuple[float, int]] = []   # min-heap: closest first
        best: list[tuple[float, int]] = []        # max-heap via negation: worst on top
        for ep in entry_points:
            d = self._dist(q, ep)
            heapq.heappush(to_expand, (d, ep))
            heapq.heappush(best, (-d, ep))
        while to_expand:
            d_cur, cur = heapq.heappop(to_expand)
            if d_cur > -best[0][0]:
                break                              # closest open node is worse than all we hold
            for nb in self.links[cur][layer]:
                if nb in visited:
                    continue
                visited.add(nb)
                d = self._dist(q, nb)
                if len(best) < ef or d < -best[0][0]:
                    heapq.heappush(to_expand, (d, nb))
                    heapq.heappush(best, (-d, nb))
                    if len(best) > ef:
                        heapq.heappop(best)        # drop the worst
        return [node for _, node in sorted((-nd, node) for nd, node in best)]   # nearest first

    def _select_neighbours(self, base: Vector, candidates_nearest_first: list[int], limit: int) -> list[int]:
        """Walk candidates nearest first; skip one closer to an already chosen link than to `base`.
        That keeps links pointing in different directions."""
        chosen: list[int] = []
        for c in candidates_nearest_first:
            if len(chosen) == limit:
                break
            to_base = self._dist(base, c)
            if all(self._dist(self.vectors[c], r) >= to_base for r in chosen):
                chosen.append(c)
        return chosen

    def add(self, v: Vector) -> None:
        node = len(self.vectors)
        layer = int(-math.log(1 - self.rnd.random()) / math.log(self.m))   # most nodes get 0
        self.vectors.append(v)
        mine: list[list[int]] = [[] for _ in range(layer + 1)]
        self.links.append(mine)
        if self.entry < 0:
            self.entry, self.top_layer = node, layer
            return

        eps = [self.entry]
        for lyr in range(self.top_layer, layer, -1):                  # greedy descent above my top layer
            eps = self._search_layer(v, eps, 1, lyr)
        for lyr in range(min(layer, self.top_layer), -1, -1):
            found = self._search_layer(v, eps, self.ef_construction, lyr)
            max_links = 2 * self.m if lyr == 0 else self.m             # layer 0 allows twice as many
            for nb in self._select_neighbours(v, found, self.m):
                mine[lyr].append(nb)
                theirs = self.links[nb][lyr]
                theirs.append(node)                                    # links go both ways
                if len(theirs) > max_links:                            # too many: re-select the best
                    nv = self.vectors[nb]
                    theirs.sort(key=lambda x: self._dist(nv, x))
                    theirs[:] = self._select_neighbours(nv, list(theirs), max_links)
            eps = found
        if layer > self.top_layer:
            self.top_layer, self.entry = layer, node

    def search(self, q: Vector, k: int, ef_search: int) -> list[int]:
        """k nearest ids, nearest first. ef_search >= k is the width of the search on layer 0."""
        eps = [self.entry]
        for lyr in range(self.top_layer, 0, -1):
            eps = self._search_layer(q, eps, 1, lyr)
        return self._search_layer(q, eps, max(ef_search, k), 0)[:k]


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
    n, d, k, nq = 5000, 32, 10, 200
    everything = clustered(n + nq, d, 50, rnd)
    index = Hnsw(16, 100, 7)
    for i in range(n):
        index.add(everything[i])
    for node in index.links:
        for lyr, nbs in enumerate(node):
            assert len(nbs) <= (32 if lyr == 0 else 16), "link limit respected"

    truths = []
    for qi in range(nq):                       # brute force: the truth, computed once per query
        q = everything[n + qi]
        truths.append(set(sorted(range(n), key=lambda i: math.dist(q, everything[i]))[:k]))

    efs = (10, 40, 160)
    recall, work = [], []
    for ef in efs:
        hits = 0
        index.distance_count = 0
        for qi in range(nq):
            got = index.search(everything[n + qi], k, ef)
            hits += sum(i in truths[qi] for i in got)
        recall.append(hits / (k * nq))
        work.append(index.distance_count / nq)
    assert recall[1] >= 0.95, f"recall@10 with efSearch = 40 should be at least 0.95, got {recall[1]}"
    assert recall[2] >= recall[1] >= recall[0], "a wider search never does worse here"
    assert work[2] > work[0], "and it pays for that in distance computations"
    assert work[1] < n / 4, f"efSearch = 40 compares with far fewer than n vectors, got {work[1]}"

    summary = "  ".join(f"{e} -> {r:.3f} ({w:.0f})" for e, r, w in zip(efs, recall, work))
    print(f"Hnsw: OK  efSearch -> recall@10 (distance computations, of {n}):  {summary}")
