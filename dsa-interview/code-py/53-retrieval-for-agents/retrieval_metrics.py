"""Offline retrieval metrics: recall@k, precision@k, reciprocal rank / MRR, nDCG@k.

Mirrors code/53-retrieval-for-agents/RetrievalMetrics.java and page 53 #eval.
Grades: 0 = not relevant, 1 = useful, 2 = answers it. Recall, precision and reciprocal rank count any
grade > 0 as relevant. nDCG@k = DCG@k / ideal DCG@k, DCG@k = sum over ranks i of gain(grade_i) / log2(i + 1).
Python differences: math.log2 directly; statistics.fmean for MRR.
"""
from __future__ import annotations

import math
import statistics


def recall_at_k(ranked: list[str], grades: dict[str, int], k: int) -> float:
    relevant = sum(1 for g in grades.values() if g > 0)
    return sum(1 for d in ranked[:k] if grades.get(d, 0) > 0) / relevant if relevant else 0.0


def precision_at_k(ranked: list[str], grades: dict[str, int], k: int) -> float:
    return sum(1 for d in ranked[:k] if grades.get(d, 0) > 0) / k        # empty slots are misses


def reciprocal_rank(ranked: list[str], grades: dict[str, int], k: int) -> float:
    return next((1 / i for i, d in enumerate(ranked[:k], start=1) if grades.get(d, 0) > 0), 0.0)


def gain(grade: int, exponential: bool) -> float:
    return 2 ** grade - 1 if exponential else grade


def dcg(grades_in_order: list[int], k: int, exponential: bool = False) -> float:
    return sum(gain(g, exponential) / math.log2(i + 1) for i, g in enumerate(grades_in_order[:k], start=1))


def ndcg_at_k(ranked: list[str], grades: dict[str, int], k: int, exponential: bool = False) -> float:
    ideal = sorted((g for g in grades.values() if g > 0), reverse=True)   # includes judged docs never retrieved
    idcg = dcg(ideal, k, exponential)
    return dcg([grades.get(d, 0) for d in ranked], k, exponential) / idcg if idcg else 0.0


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The worked example on the page: "database turns away extra logins while upgrading".
    g = {"d01": 2, "d02": 2, "d11": 2, "d03": 1}
    bm25 = ["d23", "d22", "d11"]
    dense = ["d11", "d02", "d01", "d03", "d04"]
    assert recall_at_k(bm25, g, 5) == 0.25 and precision_at_k(bm25, g, 5) == 0.2
    assert abs(reciprocal_rank(bm25, g, 5) - 1 / 3) < 1e-12
    idcg = 2 + 2 / math.log2(3) + 2 / 2 + 1 / math.log2(5)
    assert abs(idcg - 4.693) < 1e-3
    assert abs(ndcg_at_k(bm25, g, 5) - 1 / idcg) < 1e-12              # only d11, at rank 3: 2 / log2(4) = 1
    assert abs(ndcg_at_k(dense, g, 5) - 1.0) < 1e-12, "dense found all four in the ideal order"
    assert recall_at_k(dense, g, 3) == 0.75 and reciprocal_rank(dense, g, 5) == 1.0

    # Order matters to nDCG and MRR, not to recall.
    worse = ["d03", "d02", "d01", "d11", "d04"]
    assert recall_at_k(worse, g, 5) == recall_at_k(dense, g, 5)
    assert ndcg_at_k(worse, g, 5) < ndcg_at_k(dense, g, 5)
    assert ndcg_at_k(worse, g, 5, exponential=True) < ndcg_at_k(worse, g, 5)

    mrr = statistics.fmean([reciprocal_rank(bm25, g, 10), reciprocal_rank(dense, g, 10)])
    assert abs(mrr - (1 / 3 + 1) / 2) < 1e-12
    assert ndcg_at_k(bm25, {}, 5) == 0 and recall_at_k(bm25, {}, 5) == 0
    print(f"RetrievalMetrics: OK (BM25 nDCG@5 = {ndcg_at_k(bm25, g, 5):.3f}, "
          f"dense nDCG@5 = {ndcg_at_k(dense, g, 5):.3f}, MRR over both = {mrr:.3f})")
