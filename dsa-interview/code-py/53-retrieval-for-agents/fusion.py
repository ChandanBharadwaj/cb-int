"""Hybrid fusion: reciprocal rank fusion and weighted fusion of normalised scores.

Mirrors code/53-retrieval-for-agents/Fusion.java and page 53 #hybrid.
RRF (Cormack, Clarke and Buettcher, SIGIR 2009): score(d) = sum over lists of 1 / (k + rank), ranks from 1,
k = 60 by default; it ignores raw scores. Weighted fusion needs raw scores on one scale first (min-max or
z-score), then w1 x s1 + w2 x s2.
Python differences: dicts keep insertion order, so a sorted dict plays the part of the LinkedHashMap.
"""
from __future__ import annotations

import statistics
from collections import defaultdict


def ordered(acc: dict[str, float]) -> dict[str, float]:
    return dict(sorted(acc.items(), key=lambda e: (-e[1], e[0])))


def rrf(rankings: list[list[str]], k: int = 60) -> dict[str, float]:
    acc: dict[str, float] = defaultdict(float)
    for ranking in rankings:
        for rank, doc in enumerate(ranking, start=1):
            acc[doc] += 1 / (k + rank)
    return ordered(acc)


def normalize(scores: dict[str, float], mode: str) -> dict[str, float]:
    xs = list(scores.values())
    if mode == "minmax":
        lo, hi = min(xs), max(xs)
        return {d: (s - lo) / (hi - lo) if hi > lo else 1.0 for d, s in scores.items()}
    mean, sd = statistics.fmean(xs), statistics.pstdev(xs)
    return {d: (s - mean) / sd if sd > 0 else 0.0 for d, s in scores.items()}


def weighted(lists: list[dict[str, float]], weights: list[float], mode: str = "minmax") -> dict[str, float]:
    """A document missing from a list gets nothing from it."""
    acc: dict[str, float] = defaultdict(float)
    for scores, w in zip(lists, weights):
        for d, s in normalize(scores, mode).items():
            acc[d] += w * s
    return ordered(acc)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The example table on page 34: BM25 ranks A, D, B (C missing); vectors rank C, B, x, A.
    f = rrf([["A", "D", "B"], ["C", "B", "x", "A"]], 60)
    assert list(f)[:4] == ["A", "B", "C", "D"], f
    assert abs(f["A"] - (1 / 61 + 1 / 64)) < 1e-12 and abs(f["C"] - 1 / 61) < 1e-12

    # k sets how much rank 1 dominates. "solo" is first in one list only; "both" is fourth in both lists.
    two = [["solo", "p", "q", "both"], ["r", "s", "t", "both"]]
    assert rrf(two, 1)["solo"] > rrf(two, 1)["both"], "k = 1: 1/2 beats 2/5"
    assert rrf(two, 60)["both"] > rrf(two, 60)["solo"], "k = 60: 2/64 beats 1/61, agreement wins"

    # Raw scores are not comparable: BM25 runs to 14, cosine to 0.9. Added raw, BM25 decides alone.
    bm25 = {"err-code-page": 14.2, "related-page": 9.0, "generic-page": 2.1}
    cos = {"paraphrase-page": 0.83, "generic-page": 0.81, "related-page": 0.42}
    raw: dict[str, float] = defaultdict(float)
    for scores in (bm25, cos):
        for d, s in scores.items():
            raw[d] += s
    assert list(ordered(raw))[0] == "err-code-page"
    assert "paraphrase-page" not in list(ordered(raw))[:2], "dense signal drowned"
    mm = weighted([bm25, cos], [0.5, 0.5], "minmax")
    assert 0.49 < mm["paraphrase-page"] <= 0.5 + 1e-12
    z = normalize({"a": 10.0, "b": 1.0, "c": 1.1, "d": 0.9}, "z")
    assert abs(statistics.fmean(z.values())) < 1e-12, "z-scores have mean 0"
    print(f"Fusion: OK (RRF A = {f['A']:.4f}, B = {f['B']:.4f}; min-max top = {next(iter(mm))})")
