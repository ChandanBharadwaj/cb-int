"""Maximal marginal relevance (Carbonell and Goldstein, 1998).

Mirrors code/53-retrieval-for-agents/Mmr.java and page 53 #mmr.
Pick n candidates one at a time; each step takes the one with the highest
    lambda x relevance(d) - (1 - lambda) x max over picked p of similarity(d, p).
lambda = 1 is plain relevance order; a lower lambda pushes near-duplicates of what was picked down.
Each candidate keeps its running max similarity, so a step costs one pass over the candidates.
Python differences: lists of floats instead of double[][]; max() with a key for the argmax.
"""
from __future__ import annotations

import math


def select(relevance: list[float], sim: list[list[float]], lam: float, n: int) -> list[int]:
    m = len(relevance)
    max_sim, taken, out = [0.0] * m, [False] * m, []
    while len(out) < min(n, m):
        best = max((i for i in range(m) if not taken[i]),
                   key=lambda i: (round(lam * relevance[i] - (1 - lam) * max_sim[i], 12), relevance[i], -i))
        taken[best] = True
        out.append(best)
        max_sim = [max(ms, sim[i][best]) for i, ms in enumerate(max_sim)]   # update the running max once
    return out


def cos(a: list[float], b: list[float]) -> float:
    d = sum(x * y for x, y in zip(a, b))
    return d / math.sqrt(sum(x * x for x in a) * sum(y * y for y in b))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # Five chunks in a 3-d toy space: 0 and 1 are near-copies (same page, two versions), 2 and 3 too.
    v = [[1, 0.1, 0], [1, 0.12, 0], [0.8, 0.6, 0], [0.8, 0.62, 0], [0.5, 0, 0.85]]
    q = [1, 0.3, 0.2]
    rel = [cos(q, x) for x in v]
    sim = [[cos(x, y) for y in v] for x in v]

    by_rel = sorted(range(len(v)), key=lambda i: -rel[i])
    assert select(rel, sim, 1.0, 5) == by_rel, "lambda = 1 is the relevance order"

    picks = select(rel, sim, 0.5, 3)
    first = by_rel[0]
    twin = {0: 1, 1: 0, 2: 3, 3: 2}.get(first)
    assert picks[0] == first
    assert twin not in picks[:2], f"near-duplicate must be pushed down: {picks}"
    assert len({0 if i <= 1 else 1 if i <= 3 else 2 for i in picks}) == 3, f"diverse picks: {picks}"
    assert sim[by_rel[0]][by_rel[1]] > 0.99, "relevance alone puts two copies in the top 2"
    print(f"Mmr: OK (relevance order {by_rel}, MMR lambda=0.5 picks {picks})")
