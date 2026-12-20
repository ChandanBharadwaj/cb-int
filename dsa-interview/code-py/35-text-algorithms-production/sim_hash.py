"""SimHash: a 64-bit fingerprint where similar documents differ in few bits, plus a 4-block index.

Mirrors code/35-text-algorithms-production/SimHash.java and page 35 #simhash.
Python differences: 64-bit hash math is masked with & (2**64 - 1) and fingerprints are
unsigned ints; int.bit_count() (3.10+) is Long.bitCount; the tokenizer drops trailing empty
strings like Java's String.split so the features, and the fingerprints, match the Java run.
"""
from __future__ import annotations

import random
import re
from collections import Counter, defaultdict

M64 = (1 << 64) - 1


def hash64(s: str) -> int:
    """FNV-1a over the characters, then a finishing mix."""
    h = 0xCBF29CE484222325
    for ch in s:
        h = ((h ^ ord(ch)) * 0x100000001B3) & M64
    h ^= h >> 33
    h = (h * 0xFF51AFD7ED558CCD) & M64
    h ^= h >> 33
    h = (h * 0xC4CEB9FE1A85EC53) & M64
    return h ^ (h >> 33)


def java_split(pattern: str, text: str) -> list[str]:
    parts = re.split(pattern, text)
    while len(parts) > 1 and parts[-1] == "":
        parts.pop()
    return parts


def fingerprint(text: str) -> int:
    w = java_split(r"[^a-z0-9]+", text.lower())
    weight = Counter(f"{w[i]} {w[i + 1]}" for i in range(len(w) - 1))   # features: word pairs
    if len(w) == 1:
        weight[w[0]] = 1
    votes = [0] * 64
    for feature, wt in weight.items():
        h = hash64(feature)
        for bit in range(64):
            votes[bit] += wt if (h >> bit) & 1 else -wt
    return sum(1 << bit for bit in range(64) if votes[bit] > 0)


def distance(a: int, b: int) -> int:
    """Number of bit positions where the two fingerprints differ."""
    return (a ^ b).bit_count()


class Index:
    """Find fingerprints within 3 bits without a full scan: 4 blocks of 16 bits, at least one
    block must be identical, so look each block up exactly."""

    def __init__(self) -> None:
        self.tables: list[defaultdict[int, list[int]]] = [defaultdict(list) for _ in range(4)]

    @staticmethod
    def _block(fp: int, t: int) -> int:
        return (fp >> (16 * t)) & 0xFFFF

    def add(self, fp: int) -> None:
        for t, table in enumerate(self.tables):
            table[self._block(fp, t)].append(fp)

    def near(self, query: int) -> set[int]:
        return {cand for t, table in enumerate(self.tables)
                for cand in table.get(self._block(query, t), ())
                if distance(cand, query) <= 3}               # verify: sharing a block is only a hint


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    base = ("Engineers restarted the payment service at noon after the database failover finished. "
            "Latency returned to normal within four minutes and no orders were lost during the incident. "
            "The team will publish a full review on Friday with the timeline, the root cause and the follow up work.")
    edited = base.replace("four minutes", "five minutes")
    other = ("Heavy rain is expected across the northern hills this weekend, with strong winds near the coast. "
             "Ferry operators have cancelled the early sailings and drivers are asked to allow extra time. "
             "Schools in the valley remain open, and the forecast improves from Tuesday onwards.")

    f1, f2, f3 = fingerprint(base), fingerprint(edited), fingerprint(other)
    assert distance(f1, fingerprint(base)) == 0, "same text, same fingerprint"
    assert distance(f1, fingerprint(base.upper())) == 0, "case is normalised away"
    assert distance(f1, f2) <= 6, f"one changed word moves few bits, got {distance(f1, f2)}"
    assert distance(f1, f3) >= 20, f"unrelated text differs in about half the bits, got {distance(f1, f3)}"

    # The block index returns exactly the fingerprints within 3 bits.
    rnd = random.Random(35)
    index = Index()
    everything = [rnd.getrandbits(64) for _ in range(20_000)]
    for fp in everything:
        index.add(fp)
    stored = everything[1234]
    query = stored ^ (1 << 3) ^ (1 << 40) ^ (1 << 63)     # 3 bits away, in 3 different blocks
    assert stored in index.near(query)
    for _ in range(200):
        q = rnd.choice(everything) ^ (1 << rnd.randrange(64)) ^ (1 << rnd.randrange(64))
        slow = {fp for fp in everything if distance(fp, q) <= 3}
        assert index.near(q) == slow, "index must agree with a full scan"

    print(f"SimHash: OK (one word changed: {distance(f1, f2)} bits; unrelated text: {distance(f1, f3)} bits)")
