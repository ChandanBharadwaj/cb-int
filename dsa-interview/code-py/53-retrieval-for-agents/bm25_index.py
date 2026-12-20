"""BM25 over a small in-memory inverted index.

Mirrors code/53-retrieval-for-agents/Bm25Index.java and page 53 #lexical.
Same formula as Lucene's BM25Similarity: idf = ln(1 + (N - n + 0.5) / (n + 0.5)), k1 = 1.2, b = 0.75.
(Lucene 8+ drops the constant (k1 + 1) from the numerator; that never changes the order.)
The popular rank_bm25 package's BM25Okapi uses k1 = 1.5 and an idf that can go negative for terms in
more than half the documents (it floors those at epsilon x the average idf), so its scores differ from these.
Python differences: dicts and collections.Counter for postings, heapq.nlargest for the top k.
"""
from __future__ import annotations

import heapq
import math
import re
from collections import Counter, defaultdict
from typing import NamedTuple

STOP = {"a", "an", "the", "and", "or", "of", "to", "in", "on", "for", "with", "is", "are", "it", "by"}


class Hit(NamedTuple):
    doc: int
    score: float


def terms(text: str) -> list[str]:
    return [t for t in re.split(r"[^a-z0-9_]+", text.lower()) if t and t not in STOP]


class Bm25Index:
    def __init__(self, k1: float = 1.2, b: float = 0.75) -> None:
        self.k1, self.b = k1, b
        self.postings: dict[str, dict[int, int]] = defaultdict(dict)   # term -> {doc: term frequency}
        self.lengths: list[int] = []

    def add(self, text: str) -> int:
        doc = len(self.lengths)
        ts = terms(text)
        for t, f in Counter(ts).items():
            self.postings[t][doc] = f
        self.lengths.append(len(ts))
        return doc

    def idf(self, term: str) -> float:
        n, big_n = len(self.postings.get(term, {})), len(self.lengths)
        return math.log(1 + (big_n - n + 0.5) / (n + 0.5))

    def term_score(self, term: str, tf: int, length: int) -> float:
        """idf x tf x (k1 + 1) / (tf + k1 x (1 - b + b x len / avg_len))."""
        avg = sum(self.lengths) / len(self.lengths)
        return self.idf(term) * tf * (self.k1 + 1) / (tf + self.k1 * (1 - self.b + self.b * length / avg))

    def search(self, query: str, k: int) -> list[Hit]:
        """Walk only the postings of the query terms, then keep the best k."""
        acc: dict[int, float] = defaultdict(float)
        for t in dict.fromkeys(terms(query)):
            for doc, tf in self.postings.get(t, {}).items():
                acc[doc] += self.term_score(t, tf, self.lengths[doc])
        return [Hit(d, s) for d, s in heapq.nlargest(k, acc.items(), key=lambda e: (e[1], -e[0]))]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    docs = [
        "PostgreSQL rejects new connections with SQLSTATE 53300 too_many_connections",
        "Under SERIALIZABLE PostgreSQL aborts with SQLSTATE 40001 serialization_failure, retry the transaction",
        "Connection is not available, request timed out: the pool is exhausted",
        "canceling statement due to statement timeout is SQLSTATE 57014",
        "Retry storms multiply load; add a retry budget and jitter",
        "timeout timeout timeout timeout timeout in a very long page about timeouts and nothing else at all here",
    ]
    ix = Bm25Index()
    for d in docs:
        ix.add(d)

    # The error code is in one document: it has the highest idf and wins outright.
    hits = ix.search("SQLSTATE 53300", 3)
    assert hits[0].doc == 0, f"the 53300 page must rank first, got {hits}"
    assert ix.idf("53300") > ix.idf("sqlstate") > 0, "rarer term, higher idf"

    # Hand-computed score of doc 0 for "53300": N = 6, n = 1, idf = ln(1 + 5.5 / 1.5).
    avg, length = sum(ix.lengths) / len(docs), ix.lengths[0]
    expected = math.log(1 + 5.5 / 1.5) * 2.2 / (1 + 1.2 * (0.25 + 0.75 * length / avg))
    assert abs(ix.term_score("53300", 1, length) - expected) < 1e-12

    # Saturation: each extra occurrence adds less, and the term never passes idf x (k1 + 1).
    a = int(avg)
    s1, s2, s9, s10 = (ix.term_score("timeout", tf, a) for tf in (1, 2, 9, 10))
    assert s2 - s1 > s10 - s9, "diminishing returns"
    assert ix.term_score("timeout", 1000, a) < ix.idf("timeout") * 2.2, "bounded by idf x (k1 + 1)"

    # Length normalisation: with b = 0.75 a shorter page with the same tf scores higher; with b = 0 it does not matter.
    assert ix.term_score("timeout", 1, 5) > ix.term_score("timeout", 1, 40)
    flat = Bm25Index(1.2, 0.0)
    for d in docs:
        flat.add(d)
    assert flat.term_score("timeout", 1, 5) == flat.term_score("timeout", 1, 40)

    # Top-k equals a full sort of every score.
    every = ix.search("timeout retry postgresql", 100)
    assert ix.search("timeout retry postgresql", 2) == every[:2]
    print(f'Bm25Index: OK ("SQLSTATE 53300" -> doc {hits[0].doc}, score {hits[0].score:.3f}; '
          f'idf(53300) = {ix.idf("53300"):.3f}, idf(sqlstate) = {ix.idf("sqlstate"):.3f})')
