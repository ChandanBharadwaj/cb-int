"""Aho-Corasick: every occurrence of every pattern in one pass, via a trie with failure links.

Mirrors code/35-text-algorithms-production/AhoCorasick.java and page 35 #aho.
Python difference: the trie is a list of dicts (char -> child); random.Random replaces
java.util.Random, and str.find in a loop is the brute-force reference.
"""
from __future__ import annotations

import random
from collections import deque
from typing import NamedTuple


class Match(NamedTuple):
    start: int     # pattern occupies text[start:end]
    end: int
    pattern: int


class AhoCorasick:
    def __init__(self, *patterns: str) -> None:
        self.patterns = patterns
        self.next: list[dict[str, int]] = []   # trie edges
        self.fail: list[int] = []              # longest proper suffix that is also a trie path
        self.out: list[int] = []               # nearest node on the fail chain that ends a pattern
        self.word: list[int] = []              # pattern index ending here, or -1
        self._new_node()                       # node 0 is the root
        for p, pat in enumerate(patterns):
            if not pat:
                raise ValueError("empty pattern")
            node = 0
            for c in pat:
                child = self.next[node].get(c)
                if child is None:
                    child = self._new_node()
                    self.next[node][c] = child
                node = child
            self.word[node] = p                # duplicates: the last one wins
        self._build_links()

    def _new_node(self) -> int:
        self.next.append({})
        self.fail.append(0)
        self.out.append(-1)
        self.word.append(-1)
        return len(self.next) - 1

    def _build_links(self) -> None:
        """Breadth-first, so a node's parent and every shallower node already have their links."""
        queue = deque(self.next[0].values())   # depth 1: fail = root
        while queue:
            u = queue.popleft()
            for c, v in self.next[u].items():
                f = self.fail[u]
                while f != 0 and c not in self.next[f]:
                    f = self.fail[f]
                self.fail[v] = self.next[f].get(c, 0)
                fv = self.fail[v]
                self.out[v] = fv if self.word[fv] >= 0 else self.out[fv]
                queue.append(v)

    def search(self, text: str) -> list[Match]:
        found: list[Match] = []
        node = 0
        for i, c in enumerate(text):
            while node != 0 and c not in self.next[node]:
                node = self.fail[node]
            node = self.next[node].get(c, 0)
            n = node if self.word[node] >= 0 else self.out[node]
            while n > 0:
                p = self.word[n]
                found.append(Match(i + 1 - len(self.patterns[p]), i + 1, p))
                n = self.out[n]
        return found


def random_word(rnd: random.Random, length: int) -> str:
    return "".join(rnd.choice("abc") for _ in range(length))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    ac = AhoCorasick("he", "she", "his", "hers")
    m = ac.search("ushers")
    assert m == [Match(1, 4, 1), Match(2, 4, 0), Match(2, 6, 3)], m

    # Overlaps and patterns inside patterns are all reported.
    assert len(AhoCorasick("a", "aa", "aaa").search("aaaa")) == 4 + 3 + 2
    assert AhoCorasick("abc").search("ababab") == []
    assert len(AhoCorasick("abcd", "bc", "c").search("abcx")) == 2   # bc and c, via output links

    # Compare with the slow, certain method on random input.
    rnd = random.Random(35)
    for _ in range(500):
        pats = list(dict.fromkeys(random_word(rnd, 1 + rnd.randrange(4)) for _ in range(1 + rnd.randrange(6))))
        text = random_word(rnd, rnd.randrange(60))
        expected = 0
        for p in pats:
            at = text.find(p)
            while at >= 0:
                expected += 1
                at = text.find(p, at + 1)
        got = AhoCorasick(*pats).search(text)
        assert len(got) == expected, f"count differs for {pats} in {text}"
        for x in got:
            assert text[x.start:x.end] == pats[x.pattern]

    print(f"AhoCorasick: OK (ushers -> {[tuple(x) for x in m]})")
