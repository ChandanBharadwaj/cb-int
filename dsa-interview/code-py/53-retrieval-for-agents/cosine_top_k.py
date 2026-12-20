"""Exact dense retrieval: normalise once, then cosine is a dot product; top k with a heap.

Mirrors code/53-retrieval-for-agents/CosineTopK.java and page 53 #dense.
Shows why an unnormalised inner product favours long vectors, and that a zero vector has no direction
(pgvector does not index zero vectors for cosine distance). With sentence-transformers you would pass
normalize_embeddings=True to encode(); with FAISS, normalise and use an inner-product index.
Python differences: plain lists and math.fsum instead of float[]; random.gauss instead of
java.util.Random.nextGaussian, so the random vectors differ and the test checks the same property
(heap top-k equals a full sort) rather than the same ids.
"""
from __future__ import annotations

import heapq
import math
import random
from typing import NamedTuple


class Hit(NamedTuple):
    id: int
    score: float


def dot(a: list[float], b: list[float]) -> float:
    if len(a) != len(b):
        raise ValueError(f"dimensions differ: {len(a)} vs {len(b)}")
    return math.fsum(x * y for x, y in zip(a, b))


def normalize(v: list[float]) -> list[float]:
    n = math.sqrt(dot(v, v))
    if n == 0:
        raise ValueError("zero vector has no direction")
    return [x / n for x in v]


def cosine(a: list[float], b: list[float]) -> float:
    return dot(a, b) / math.sqrt(dot(a, a) * dot(b, b))


def top_k(vectors: list[list[float]], query: list[float], k: int) -> list[Hit]:
    """vectors must already be normalised; the query is normalised here."""
    q = normalize(query)
    best = heapq.nlargest(k, ((dot(v, q), -i) for i, v in enumerate(vectors)))   # a size-k heap inside
    return [Hit(-neg_i, s) for s, neg_i in best]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    a, b = [3.0, 4.0, 0.0], [4.0, 3.0, 0.0]
    na, nb = normalize(a), normalize(b)
    assert abs(dot(na, na) - 1) < 1e-12
    assert abs(dot(na, nb) - cosine(a, b)) < 1e-12 and abs(cosine(a, b) - 0.96) < 1e-12
    # Cosine ignores length; the raw inner product does not.
    long_b = [40.0, 30.0, 0.0]
    assert abs(cosine(a, long_b) - cosine(a, b)) < 1e-12
    assert dot(a, long_b) == 10 * dot(a, b)

    # Inner product on raw vectors lets a long, off-topic vector win.
    q = [1.0, 0.0, 0.0]
    on_topic, long_vec = [0.9, 0.1, 0.0], [5.0, 5.0, 5.0]
    assert dot(long_vec, q) > dot(on_topic, q), "long vector wins by inner product"
    assert cosine(on_topic, q) > cosine(long_vec, q), "on-topic vector wins by cosine"

    # Heap top-k equals a full sort, on 2,000 random 64-dimensional vectors.
    rnd = random.Random(53)
    vs = [normalize([rnd.gauss(0, 1) for _ in range(64)]) for _ in range(2000)]
    query = [rnd.gauss(0, 1) for _ in range(64)]
    top = top_k(vs, query, 10)
    nq = normalize(query)
    every = sorted((Hit(i, dot(v, nq)) for i, v in enumerate(vs)), key=lambda h: (-h.score, h.id))
    assert top == every[:10], "heap must match the sort"

    # Mixed models: different dimensions must fail loudly, not compare garbage.
    for bad in (lambda: dot([0.0] * 384, [0.0] * 1536), lambda: normalize([0.0, 0.0, 0.0])):
        try:
            bad()
            raise AssertionError("expected ValueError")
        except ValueError:
            pass
    print(f"CosineTopK: OK (cos(a, b) = {cosine(a, b):.2f}; best of 2,000: id {top[0].id} at {top[0].score:.3f})")
