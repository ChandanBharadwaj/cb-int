"""MinHash: shrink a set to k numbers so that signature agreement estimates Jaccard similarity.

Mirrors code/28-probabilistic-structures/MinHash.java and page 28 #minhash.
Python differences: seeds come from random.Random(seed).getrandbits(64) instead of
java.util.Random.nextLong, and hashes are compared as unsigned 64-bit ints (Java compares
signed longs). Either order gives a valid min-hash; the asserted accuracy is the same.
"""
from __future__ import annotations

import random
import re

M64 = (1 << 64) - 1


def mix(h: int) -> int:
    h ^= h >> 33
    h = (h * 0xFF51AFD7ED558CCD) & M64
    h ^= h >> 33
    h = (h * 0xC4CEB9FE1A85EC53) & M64
    return h ^ (h >> 33)


def hash64(s: str) -> int:
    h = 0xCBF29CE484222325
    for ch in s:
        h = ((h ^ ord(ch)) * 0x100000001B3) & M64
    return mix(h)


class MinHash:
    def __init__(self, k: int, seed: int) -> None:
        rnd = random.Random(seed)       # fixed seed: every machine builds the same functions
        self.seeds = [rnd.getrandbits(64) for _ in range(k)]

    def signature(self, items: set[str]) -> list[int]:
        """signature[i] = the smallest value hash function i gives to any element of the set."""
        sig = [M64] * len(self.seeds)
        for element in items:
            base = hash64(element)
            sig = [min(s, mix(base ^ seed)) for s, seed in zip(sig, self.seeds)]
        return sig


def similarity(a: list[int], b: list[int]) -> float:
    """Fraction of positions where the two signatures hold the same minimum."""
    return sum(x == y for x, y in zip(a, b)) / len(a)


def jaccard(a: set[str], b: set[str]) -> float:
    """The exact answer: |A and B| / |A or B|."""
    either = a | b
    return len(a & b) / len(either) if either else 1.0


def shingles(text: str) -> set[str]:
    """Overlapping word pairs, so that word order matters. re.ASCII matches Java's \\W."""
    w = [x for x in re.split(r"\W+", text.lower(), flags=re.ASCII) if x]
    return {f"{w[i]} {w[i + 1]}" for i in range(len(w) - 1)}


def item_range(lo: int, hi: int) -> set[str]:
    return {f"item-{i}" for i in range(lo, hi)}


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    mh = MinHash(256, 7)
    a, b, c = item_range(0, 1000), item_range(500, 1500), item_range(5000, 6000)
    assert abs(jaccard(a, b) - 1 / 3) < 1e-9          # 500 shared of 1500 in total

    # Standard error is sqrt(J (1 - J) / k) = 0.03 here, so 0.09 is three standard errors.
    sig_a = mh.signature(a)
    est = similarity(sig_a, mh.signature(b))
    assert abs(est - 1 / 3) < 0.09, f"estimate {est} too far from 0.333"

    assert similarity(sig_a, mh.signature(item_range(0, 1000))) == 1.0, "equal sets, equal signatures"
    assert similarity(sig_a, mh.signature(c)) < 0.02, "disjoint sets share almost nothing"

    # Near-duplicate text: one word changed.
    d1 = shingles("the quick brown fox jumps over the lazy dog near the quiet river bank")
    d2 = shingles("the quick brown fox jumps over the lazy cat near the quiet river bank")
    true_j, est_j = jaccard(d1, d2), similarity(mh.signature(d1), mh.signature(d2))
    assert true_j > 0.7 and abs(est_j - true_j) < 0.1, f"text estimate {est_j} vs {true_j}"

    print(f"MinHash: OK (true 0.333 estimated {est:.3f}; text true {true_j:.3f} estimated {est_j:.3f})")
