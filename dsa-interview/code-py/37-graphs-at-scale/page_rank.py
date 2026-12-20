"""PageRank by power iteration over a CSR graph, with dangling pages sharing their rank.

Mirrors code/37-graphs-at-scale/PageRank.java and page 37 #pagerank.
Python differences: math.fsum gives an exactly rounded sum for the "ranks sum to 1" checks.
A pure-Python round touches every link, so the 1-million-link case takes a few seconds; with
numpy/scipy each round is one sparse matrix-vector product.
"""
from __future__ import annotations

import math
import random
from collections.abc import Sequence
from typing import NamedTuple


class Result(NamedTuple):
    rank: list[float]
    rounds: int


def compute(n: int, offset: Sequence[int], nbr: Sequence[int], d: float, tolerance: float, max_rounds: int) -> Result:
    pr = [1.0 / n] * n
    for rnd in range(1, max_rounds + 1):
        dangling = 0.0
        nxt = [0.0] * n
        for u in range(n):
            lo, hi = offset[u], offset[u + 1]
            if lo == hi:
                dangling += pr[u]
                continue
            share = pr[u] / (hi - lo)
            for i in range(lo, hi):
                nxt[nbr[i]] += share                  # push along each link
        base = (1 - d) / n + d * dangling / n         # random jump + dangling rank, same for every page
        nxt = [base + d * x for x in nxt]
        change = sum(abs(a - b) for a, b in zip(nxt, pr))
        pr = nxt
        if change < tolerance:
            return Result(pr, rnd)
    return Result(pr, max_rounds)


def csr(n: int, edges: Sequence[tuple[int, int]]) -> tuple[list[int], list[int]]:
    """Edge list to CSR (see csr_graph.py for the commented version)."""
    offset = [0] * (n + 1)
    for u, _ in edges:
        offset[u + 1] += 1
    for i in range(n):
        offset[i + 1] += offset[i]
    pos = offset[:n]
    nbr = [0] * len(edges)
    for u, v in edges:
        nbr[pos[u]] = v
        pos[u] += 1
    return offset, nbr


def rank(n: int, edges: Sequence[tuple[int, int]], d: float) -> list[float]:
    offset, nbr = csr(n, edges)
    return compute(n, offset, nbr, d, 1e-12, 10_000).rank


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # A ring: every page is alike, so every rank is 1/N.
    assert all(abs(r - 0.25) < 1e-9 for r in rank(4, [(0, 1), (1, 2), (2, 3), (3, 0)], 0.85))

    # A -> B, and B links nowhere. Solving the two equations by hand: A = 0.5 / 1.425.
    two = rank(2, [(0, 1)], 0.85)
    assert abs(two[0] - 0.5 / 1.425) < 1e-9 and abs(two[0] + two[1] - 1) < 1e-9

    # The page's small web: A..F = 0..5. C collects the most links, but A ranks first.
    web = [(0, 1), (0, 2), (1, 2), (1, 5), (2, 0), (3, 2), (3, 5), (4, 3), (4, 2)]
    pr = rank(6, web, 0.85)
    assert abs(math.fsum(pr) - 1) < 1e-9, "rank is a probability: it sums to 1"
    assert pr[0] > pr[2]
    assert all(pr[2] > pr[v] for v in (1, 3, 4, 5))
    base = 0.15 / 6 + 0.85 * pr[5] / 6              # random jump + F's dangling rank shared out
    assert abs(pr[4] - base) < 1e-9, "a page nobody links to gets only the shared part"

    # The error shrinks by about a factor of d per round: d closer to 1 needs more rounds.
    offset, nbr = csr(6, web)
    r85 = compute(6, offset, nbr, 0.85, 1e-8, 10_000).rounds
    r99 = compute(6, offset, nbr, 0.99, 1e-8, 10_000).rounds
    assert r85 < r99, f"{r85} vs {r99}"

    # A random graph of 100,000 pages and 1 million links.
    n = 100_000
    rnd = random.Random(37)
    edges = [(rnd.randrange(n), rnd.randrange(n)) for _ in range(1_000_000)]
    offset, nbr = csr(n, edges)
    res = compute(n, offset, nbr, 0.85, 1e-6, 200)
    assert abs(math.fsum(res.rank) - 1) < 1e-6
    print(f"PageRank: all checks passed (d=0.85: {r85} rounds, d=0.99: {r99} rounds; 1M links: {res.rounds} rounds)")
