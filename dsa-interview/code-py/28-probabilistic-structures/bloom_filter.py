"""Bloom filter: a set that answers "definitely not here" or "probably here".

Mirrors code/28-probabilistic-structures/BloomFilter.java and page 28 #bloom.
Python ints never overflow, so the 64-bit FNV-1a/mix and the 32-bit Kirsch-Mitzenmacher
sum are masked by hand to reproduce Java's wrap-around exactly.
"""
from __future__ import annotations

import math

M64 = (1 << 64) - 1


def to_i32(x: int) -> int:
    """Wrap to a signed 32-bit int, like a Java (int) cast."""
    x &= 0xFFFFFFFF
    return x - (1 << 32) if x & 0x80000000 else x


def hash64(s: str) -> int:
    """FNV-1a over the UTF-8 bytes, then the MurmurHash3 finishing mix. Unsigned 64-bit."""
    h = 0xCBF29CE484222325
    for b in s.encode("utf-8"):
        h = ((h ^ b) * 0x100000001B3) & M64
    h ^= h >> 33
    h = (h * 0xFF51AFD7ED558CCD) & M64
    h ^= h >> 33
    h = (h * 0xC4CEB9FE1A85EC53) & M64
    return h ^ (h >> 33)


class BloomFilter:
    def __init__(self, n: int, p: float) -> None:
        ln2 = math.log(2)
        self.m = math.ceil(-n * math.log(p) / (ln2 * ln2))   # m = -n ln p / (ln 2)^2
        self.k = max(1, round(self.m / n * ln2))             # k = (m / n) ln 2
        self.bits = bytearray((self.m + 7) // 8)              # a bytearray is Python's cheap bit array

    def _positions(self, key: str):
        h = hash64(key)
        h1 = to_i32(h)
        h2 = to_i32(h >> 32) | 1          # odd h2 never gets stuck
        for i in range(self.k):
            yield to_i32(h1 + i * h2) % self.m   # Python % is already floorMod

    def add(self, key: str) -> None:
        for pos in self._positions(key):
            self.bits[pos >> 3] |= 1 << (pos & 7)

    def might_contain(self, key: str) -> bool:
        """False = certainly never added. True = added, or an unlucky collision."""
        return all(self.bits[pos >> 3] & (1 << (pos & 7)) for pos in self._positions(key))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    n = 10_000
    f = BloomFilter(n, 0.01)
    assert f.k == 7, f"1% needs 7 hashes, got {f.k}"
    bits_per_key = f.m / n
    assert 9.5 < bits_per_key < 9.7, "1% needs about 9.6 bits per key"

    assert not f.might_contain("user-0"), "an empty filter contains nothing"
    for i in range(n):
        f.add(f"user-{i}")

    # Property 1: no false negatives, ever.
    for i in range(n):
        assert f.might_contain(f"user-{i}"), f"lost user-{i}"

    # Property 2: keys never added come back "maybe" about 1% of the time.
    probes = 100_000
    false_positives = sum(f.might_contain(f"stranger-{i}") for i in range(probes))
    rate = false_positives / probes
    assert 0.005 < rate < 0.02, f"false-positive rate {rate} is far from 1%"

    print(f"BloomFilter: OK (m={f.m} bits, k={f.k}, measured false-positive rate {rate * 100:.2f}%)")
