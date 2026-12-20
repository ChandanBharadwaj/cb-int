"""BM25 ranking over a tiny in-memory index, with top-k selection by a size-k heap.

Mirrors code/33-search-engines/Bm25.java and page 33 #ranking and #topk.
Python differences: heapq.nlargest replaces the hand-rolled PriorityQueue loop (same O(n log k));
the tokenizer drops trailing empty strings the way Java's String.split does, so document
lengths, and therefore the exact scores, match the Java run.
"""
from __future__ import annotations

import heapq
import math
import re
from collections import defaultdict
from typing import NamedTuple


class Hit(NamedTuple):
    doc: int
    score: float


def terms(text: str) -> list[str]:
    """Java: text.toLowerCase().trim().split("[^a-z0-9]+")."""
    parts = re.split(r"[^a-z0-9]+", text.lower().strip())
    while len(parts) > 1 and parts[-1] == "":     # Java's split drops trailing empty strings
        parts.pop()
    return parts


class Bm25:
    def __init__(self, k1: float, b: float) -> None:
        self.k1, self.b = k1, b
        self.tf: defaultdict[str, defaultdict[int, int]] = defaultdict(lambda: defaultdict(int))
        self.doc_length: list[int] = []
        self.total_length = 0

    def add(self, text: str) -> int:
        doc = len(self.doc_length)
        ts = terms(text)
        for t in ts:
            self.tf[t][doc] += 1
        self.doc_length.append(len(ts))
        self.total_length += len(ts)
        return doc

    def idf(self, term: str) -> float:
        """Rare terms count for more: ln(1 + (N - df + 0.5) / (df + 0.5))."""
        n, df = len(self.doc_length), len(self.tf.get(term, {}))
        return math.log(1 + (n - df + 0.5) / (df + 0.5))

    def term_score(self, term: str, doc: int) -> float:
        """One term's contribution to one document's score."""
        f = self.tf.get(term, {}).get(doc, 0)
        if f == 0:
            return 0.0
        avg_length = self.total_length / len(self.doc_length)
        length_norm = 1 - self.b + self.b * self.doc_length[doc] / avg_length   # 1 at average length
        return self.idf(term) * f * (self.k1 + 1) / (f + self.k1 * length_norm)  # saturates at idf*(k1+1)

    def top_k(self, query: str, k: int) -> list[Hit]:
        """The k best documents, best first; ties go to the lower doc id. O(matches * log k)."""
        scores: defaultdict[int, float] = defaultdict(float)      # only documents that match a term
        for t in terms(query):
            for doc in self.tf.get(t, {}):
                scores[doc] += self.term_score(t, doc)
        best = heapq.nlargest(k, scores.items(), key=lambda e: (e[1], -e[0]))
        return [Hit(doc, s) for doc, s in best]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    corpus = [
        "Red running shoes",                                                                        # 0
        "Trail running shoes, road running shoes, running socks",                                   # 1
        "Shoes shoes shoes! Cheap shoes, buy shoes",                                                # 2
        "Black leather shoes",                                                                      # 3
        "Complete guide: choosing running shoes, fit, cushioning, weight, price, durability, care",  # 4
        "Red wine glasses",                                                                         # 5
    ]
    ix = Bm25(1.2, 0.75)                     # the Lucene and Elasticsearch defaults
    for d in corpus:
        ix.add(d)

    assert abs(ix.idf("shoes") - math.log(1 + 1.5 / 5.5)) < 1e-12, "in 5 of 6 documents"
    assert abs(ix.idf("red") - math.log(2.8)) < 1e-12, "in 2 of 6 documents"
    assert ix.idf("red") > ix.idf("running") > ix.idf("shoes"), "rarer is worth more"

    everything = ix.top_k("red running shoes", 10)
    ids = [h.doc for h in everything]
    assert ids == [0, 1, 5, 4, 2, 3], ids
    assert [h.doc for h in ix.top_k("red running shoes", 3)] == [0, 1, 5], "top-k is a prefix"
    assert abs(everything[0].score - 2.4507) < 1e-3, everything[0].score

    # Saturation: "shoes" five times is worth less than twice "shoes" once.
    assert ix.term_score("shoes", 2) < 2 * ix.term_score("shoes", 3)
    assert ix.term_score("shoes", 2) < ix.idf("shoes") * (ix.k1 + 1), "the ceiling"
    # Length normalisation: one "running" in a 3-word title beats one in an 11-word title.
    assert ix.term_score("running", 0) > ix.term_score("running", 4)
    # With b = 0 length is ignored and those two are equal.
    flat = Bm25(1.2, 0)
    for d in corpus:
        flat.add(d)
    assert abs(flat.term_score("running", 0) - flat.term_score("running", 4)) < 1e-12
    assert ix.top_k("sandals", 3) == [] and len(ix.top_k("red", 1)) == 1

    ranking = "".join(f" d{h.doc}={h.score:.3f}" for h in everything)
    print(f'Bm25: OK (ranking for "red running shoes":{ranking})')
