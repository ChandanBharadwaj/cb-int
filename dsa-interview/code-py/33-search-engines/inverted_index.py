"""A positional inverted index: term -> (doc id -> positions). AND, OR and phrase queries.

Mirrors code/33-search-engines/InvertedIndex.java and page 33 #index, #analysis and #boolean.
Python difference: plain dicts replace the TreeMaps. Doc ids are handed out in increasing
order, and dicts keep insertion order, so each postings list is already sorted by doc id.
"""
from __future__ import annotations

import re
from collections import defaultdict

STOP = frozenset({"a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "if", "in",
                  "into", "is", "it", "no", "not", "of", "on", "or", "that", "the", "their", "then", "there",
                  "these", "they", "this", "to", "was", "were", "will", "with"})


def analyze(text: str) -> list[str | None]:
    """Lower-case, split, drop stop words (as None, so positions keep their gaps), stem."""
    return [None if raw in STOP else stem(raw)
            for raw in re.split(r"[^a-z0-9']+", text.lower()) if raw]


def stem(w: str) -> str:
    """A deliberately small suffix stripper. Production engines use Porter or Snowball."""
    w = w.removesuffix("'s").replace("'", "")
    n = len(w)
    if n > 4 and w.endswith("ies"):
        return w[:-3] + "y"
    if n > 6 and w.endswith("ing"):
        return _undouble(w[:-3])
    if n > 4 and w.endswith(("sses", "xes", "ches", "shes")):
        return w[:-2]
    if n > 3 and w.endswith("s") and not w.endswith(("ss", "us", "is")):
        return w[:-1]
    return w


def _undouble(w: str) -> str:
    """runn -> run, but fall stays fall."""
    return w[:-1] if len(w) > 2 and w[-1] == w[-2] and w[-1] not in "lsz" else w


def intersect(a: list[int], b: list[int]) -> list[int]:
    """Two sorted lists, two pointers: advance whichever points at the smaller id. O(|a| + |b|)."""
    out: list[int] = []
    i = j = 0
    while i < len(a) and j < len(b):
        x, y = a[i], b[j]
        if x == y:
            out.append(x)
            i += 1
            j += 1
        elif x < y:
            i += 1
        else:
            j += 1
    return out


class InvertedIndex:
    def __init__(self) -> None:
        self.postings: defaultdict[str, dict[int, list[int]]] = defaultdict(dict)
        self._next_doc_id = 1

    def add(self, text: str) -> int:
        doc_id = self._next_doc_id
        self._next_doc_id += 1
        for pos, term in enumerate(analyze(text)):
            if term is not None:
                self.postings[term].setdefault(doc_id, []).append(pos)
        return doc_id

    def docs(self, term: str) -> list[int]:
        """The postings list of one term: sorted doc ids. Unknown term = empty list."""
        return list(self.postings.get(term, {}))

    def and_(self, query: str) -> list[int]:
        """AND: documents that contain every query term. Intersect the shortest list first."""
        lists = sorted((self.docs(t) for t in analyze(query) if t is not None), key=len)
        if not lists:
            return []
        result = lists[0]
        for other in lists[1:]:
            if not result:
                break
            result = intersect(result, other)
        return result

    def or_(self, query: str) -> list[int]:
        """OR: documents that contain at least one query term."""
        return sorted({d for t in analyze(query) if t is not None for d in self.docs(t)})

    def phrase(self, query: str) -> list[int]:
        """The terms must appear at the same distances from each other as in the query."""
        q = analyze(query)
        first = next((i for i, t in enumerate(q) if t is not None), None)
        if first is None:
            return []
        out: list[int] = []
        for doc in self.and_(query):
            for start in self.postings[q[first]][doc]:
                if all(start + k - first in self.postings[q[k]][doc]     # stop words leave a gap
                       for k in range(first + 1, len(q)) if q[k] is not None):
                    out.append(doc)
                    break
        return out


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert analyze("The Runner's SHOES were running") == [None, "runner", "shoe", None, "run"]
    assert stem("glasses") == "glass" and stem("string") == "string" and stem("cities") == "city"

    ix = InvertedIndex()
    ix.add("Red running shoes for men")        # 1
    ix.add("Running shorts, red and blue")     # 2
    ix.add("Blue trail running shoes")         # 3
    ix.add("The runner's guide to shoes")      # 4

    assert ix.docs("run") == [1, 2, 3], ix.docs("run")
    assert ix.docs("shoe") == [1, 3, 4]
    assert ix.postings["shoe"][1] == [2], "shoe is the third token of doc 1"

    assert ix.and_("running shoes") == [1, 3]
    assert ix.and_("Shoes RUNNING") == [1, 3], "same analysis on both sides"
    assert ix.and_("running sandals") == [], "an unknown term empties an AND"
    assert ix.or_("running shoes") == [1, 2, 3, 4]
    assert ix.or_("blue sandals") == [2, 3]

    assert ix.phrase("running shoes") == [1, 3]
    assert ix.and_("red shoes") == [1] and ix.phrase("red shoes") == [], "both words, but not adjacent"
    assert ix.phrase("shoes for men") == [1], "the stop word leaves a gap of one position"
    assert ix.phrase("shoes men") == [], "without the gap the phrase does not match"
    assert ix.and_("the of") == [] and ix.phrase("") == []
    print(f"InvertedIndex: OK ({len(ix.postings)} terms, run -> {ix.docs('run')})")
