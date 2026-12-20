"""Typo-tolerant term lookup: a trigram index proposes candidates, edit distance confirms them.

Mirrors code/33-search-engines/FuzzyTerms.java and page 33 #fuzzy.
Python difference: none of substance; collections.Counter counts shared trigrams
(the stdlib's difflib uses a different similarity measure, not Levenshtein).
"""
from __future__ import annotations

from collections import Counter, defaultdict


def trigrams(term: str) -> set[str]:
    """"shoe" -> "  s", " sh", "sho", "hoe", "oe ". Padding marks the start and end."""
    padded = "  " + term + " "
    return {padded[i:i + 3] for i in range(len(padded) - 2)}


def edit_distance(a: str, b: str) -> int:
    """Levenshtein distance with two rows of the table."""
    prev = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        cur = [i] + [0] * len(b)
        for j in range(1, len(b) + 1):
            same = 0 if a[i - 1] == b[j - 1] else 1
            cur[j] = min(prev[j - 1] + same, min(prev[j], cur[j - 1]) + 1)
        prev = cur
    return prev[len(b)]


class FuzzyTerms:
    def __init__(self) -> None:
        self.by_trigram: defaultdict[str, list[str]] = defaultdict(list)   # trigram -> terms
        self.size = 0
        self.verified = 0                                                  # edit-distance calls

    def add(self, term: str) -> None:
        for g in trigrams(term):
            self.by_trigram[g].append(term)
        self.size += 1

    def lookup(self, word: str, max_edits: int) -> list[str]:
        """Dictionary terms within max_edits of the word, in alphabetical order."""
        grams = trigrams(word)
        shared = Counter(t for g in grams for t in self.by_trigram.get(g, ()))
        need = max(1, len(grams) - 3 * max_edits)   # one edit changes at most 3 trigrams
        out = set()
        for term, common in shared.items():
            if common < need:
                continue
            self.verified += 1
            if edit_distance(word, term) <= max_edits:
                out.add(term)
        return sorted(out)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert edit_distance("kitten", "sitting") == 3 and edit_distance("", "abc") == 3
    assert edit_distance("shoe", "shoe") == 0
    assert edit_distance("runing", "running") == 1 and edit_distance("shose", "shoes") == 2, "a swap costs two"
    assert trigrams("shoe") == {"  s", " sh", "sho", "hoe", "oe "}

    d = FuzzyTerms()
    words = ["running", "runner", "ruining", "raining", "shoes", "shows", "shorts", "red", "reed", "trail",
             "train", "leather", "weather", "glasses", "guide", "blue", "black", "socks", "wine", "price"]
    for t in words:
        d.add(t)

    assert d.lookup("runing", 1) == ["ruining", "running"], d.lookup("runing", 1)
    assert d.lookup("lether", 1) == ["leather"]
    assert d.lookup("shoes", 0) == ["shoes"]
    assert d.lookup("shoez", 1) == ["shoes"], d.lookup("shoez", 1)
    assert d.lookup("trian", 2) == ["train"], d.lookup("trian", 2)
    assert d.lookup("zzzzzz", 2) == []

    # The point of the index: far fewer full comparisons than one per dictionary term.
    d.verified = 0
    d.lookup("runing", 1)
    compared = d.verified
    assert compared <= 4, f"compared {compared} of {d.size} terms"

    # Same answers as checking every term.
    for w in ("runing", "wether", "gide", "blak", "sokcs"):
        brute = sorted(t for t in set(words) if edit_distance(w, t) <= 1)
        assert d.lookup(w, 1) == brute, f"{w} {d.lookup(w, 1)} vs {brute}"

    print(f'FuzzyTerms: OK ("runing" -> {d.lookup("runing", 1)}, {compared} of {d.size} terms compared in full)')
