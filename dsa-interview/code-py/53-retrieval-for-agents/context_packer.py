"""Packing retrieved chunks into a token budget: greedy, greedy by density, exact DP; edge ordering.

Mirrors code/53-retrieval-for-agents/ContextPacker.java and page 53 #packing.
It is a 0/1 knapsack: score is the value, tokens the weight. The DP over the free tokens is exact in
O(chunks x budget). The chosen chunks are then placed with the strongest at both ends of the context.
Python differences: a NamedTuple for the chunk; itertools.combinations for the brute-force check;
random.Random differs from java.util.Random, so the random cases differ but check the same property.
"""
from __future__ import annotations

import itertools
import random
from typing import Callable, NamedTuple


class Chunk(NamedTuple):
    id: str
    score: float
    tokens: int


def greedy(cands: list[Chunk], budget: int, key: Callable[[Chunk], float]) -> list[Chunk]:
    out, left = [], budget
    for c in sorted(cands, key=key, reverse=True):
        if c.tokens <= left:                       # skip what does not fit, keep going
            out.append(c)
            left -= c.tokens
    return out


def by_score(c: Chunk) -> float:
    return c.score


def by_density(c: Chunk) -> float:
    return c.score / c.tokens


def exact(cands: list[Chunk], budget: int) -> list[Chunk]:
    best = [0.0] * (budget + 1)
    take = [[False] * (budget + 1) for _ in cands]
    for i, c in enumerate(cands):
        for cap in range(budget, c.tokens - 1, -1):     # downwards: each chunk used at most once
            if best[cap - c.tokens] + c.score > best[cap] + 1e-12:
                best[cap] = best[cap - c.tokens] + c.score
                take[i][cap] = True
    out, cap = [], budget
    for i in range(len(cands) - 1, -1, -1):
        if take[i][cap]:
            out.append(cands[i])
            cap -= cands[i].tokens
    return out


def edges_order(by_score_desc: list[Chunk]) -> list[Chunk]:
    """Strongest first, second strongest last, the weakest in the middle."""
    return by_score_desc[0::2] + by_score_desc[1::2][::-1]


def value(cs: list[Chunk]) -> float:
    return sum(c.score for c in cs)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    a = [Chunk("big", 1.0, 900), Chunk("s1", 0.8, 300), Chunk("s2", 0.8, 300), Chunk("s3", 0.7, 300)]
    assert value(greedy(a, 1000, by_score)) == 1.0
    assert abs(value(greedy(a, 1000, by_density)) - 2.3) < 1e-9
    assert abs(value(exact(a, 1000)) - 2.3) < 1e-9
    b = [Chunk("tiny", 0.3, 100), Chunk("x", 0.9, 500), Chunk("y", 0.9, 500)]
    assert abs(value(greedy(b, 1000, by_density)) - 1.2) < 1e-9
    assert abs(value(exact(b, 1000)) - 1.8) < 1e-9

    rnd = random.Random(53)
    for t in range(200):
        cs = [Chunk(f"c{i}", round(rnd.random(), 2), 20 + rnd.randrange(200)) for i in range(10)]
        budget = 100 + rnd.randrange(700)
        brute = max(value(list(sub)) for r in range(len(cs) + 1) for sub in itertools.combinations(cs, r)
                    if sum(c.tokens for c in sub) <= budget)
        ex = exact(cs, budget)
        assert sum(c.tokens for c in ex) <= budget and abs(value(ex) - brute) < 1e-9, f"case {t}"
        assert value(greedy(cs, budget, by_score)) <= brute + 1e-9

    five = [Chunk(f"r{i}", 1 / i, 10) for i in range(1, 6)]
    assert [c.id for c in edges_order(five)] == ["r1", "r3", "r5", "r4", "r2"]
    print(f"ContextPacker: OK (big-chunk case: greedy {value(greedy(a, 1000, by_score)):.1f}, "
          f"density {value(greedy(a, 1000, by_density)):.1f}, exact {value(exact(a, 1000)):.1f})")
