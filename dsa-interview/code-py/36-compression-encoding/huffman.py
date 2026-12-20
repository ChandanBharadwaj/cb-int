"""Huffman coding: frequent symbols get short codes, no code is a prefix of another.

Mirrors code/36-compression-encoding/Huffman.java and page 36 #huffman.
Python difference: heapq on (weight, order, node) tuples replaces the PriorityQueue with a
comparator; `order` breaks ties exactly as in Java, so the codes are identical. Bits are a
str of '0'/'1' for readability; a real encoder packs them eight to a byte.
"""
from __future__ import annotations

import heapq
import math
from collections import Counter
from dataclasses import dataclass


@dataclass(eq=False)
class Node:
    weight: int
    symbol: str = ""
    left: Node | None = None
    right: Node | None = None

    def is_leaf(self) -> bool:
        return self.left is None


class Huffman:
    def __init__(self, text: str) -> None:
        if not text:
            raise ValueError("nothing to encode")
        counts = Counter(text)
        # Smallest weight first. Ties: the node made earlier wins, so the result is repeatable.
        heap = [(w, order, Node(w, sym)) for order, (sym, w) in enumerate(sorted(counts.items()))]
        heapq.heapify(heap)
        order = len(heap)
        while len(heap) > 1:                       # n - 1 merges, each O(log n)
            wa, _, a = heapq.heappop(heap)         # the two rarest things left
            wb, _, b = heapq.heappop(heap)
            heapq.heappush(heap, (wa + wb, order, Node(wa + wb, left=a, right=b)))
            order += 1
        self.root = heap[0][2]
        self.codes: dict[str, str] = {}
        self._assign(self.root, "")
        self.codes = dict(sorted(self.codes.items()))

    def _assign(self, n: Node, path: str) -> None:
        """Going left appends 0, going right appends 1. A leaf's path is its code."""
        if n.is_leaf():
            self.codes[n.symbol] = path or "0"     # a one-symbol text still needs 1 bit
            return
        self._assign(n.left, path + "0")
        self._assign(n.right, path + "1")

    def encode(self, text: str) -> str:
        return "".join(self.codes[c] for c in text)

    def decode(self, bits: str) -> str:
        """Follow one bit at a time from the root; emit a symbol at each leaf."""
        out = []
        n = self.root
        for b in bits:
            if not n.is_leaf():
                n = n.left if b == "0" else n.right
            if n.is_leaf():
                out.append(n.symbol)
                n = self.root
        return "".join(out)


def entropy(text: str) -> float:
    """Shannon entropy in bits per symbol: sum of p * log2(1 / p)."""
    return sum(c / len(text) * math.log2(len(text) / c) for c in Counter(text).values())


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    text = "abracadabra"
    h = Huffman(text)
    bits = h.encode(text)
    assert len(h.codes["a"]) == 1, "the most common symbol gets the shortest code"
    assert len(bits) == 23, f"abracadabra needs 23 bits, got {len(bits)}"
    assert h.decode(bits) == text, "round trip failed"

    # No code is a prefix of another, otherwise decoding would be ambiguous.
    for a in h.codes.values():
        for b in h.codes.values():
            assert a == b or not b.startswith(a), f"{a} is a prefix of {b}"

    # Huffman is never below the entropy and less than 1 bit per symbol above it.
    for s in (text, "she sells sea shells", "mississippi river", "aaaaaaaaab",
              "the quick brown fox jumps over the lazy dog"):
        hs = Huffman(s)
        per_symbol, ent = len(hs.encode(s)) / len(s), entropy(s)
        assert ent - 1e-9 <= per_symbol < ent + 1, f"{s}: {per_symbol} vs entropy {ent}"
        assert hs.decode(hs.encode(s)) == s

    one = Huffman("aaaa")                          # edge case: a single distinct symbol
    assert one.encode("aaaa") == "0000" and one.decode("0000") == "aaaa"

    # Equal frequencies with a power-of-two alphabet give a fixed-width code.
    assert all(len(c) == 2 for c in Huffman("abcdabcd").codes.values())

    print(f"Huffman: all checks passed. abracadabra -> {bits} ({len(bits)} bits, entropy bound "
          f"{entropy(text) * len(text):.1f})")
