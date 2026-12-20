"""Cuckoo hash map: two tables, two hash functions, one slot per position.

Mirrors code/29-hashing-at-scale/CuckooHashMap.java and page 29 #cuckoo.
Python differences: Python's own hash(str) is randomized per process (PYTHONHASHSEED), so
this file reimplements Java's String.hashCode for repeatable runs; 64-bit math is masked.
"""
from __future__ import annotations

import random

M64 = (1 << 64) - 1


def java_string_hash(s: str) -> int:
    """Java String.hashCode as a signed 32-bit int (UTF-16 units; same as code points for BMP text)."""
    h = 0
    for ch in s:
        h = (31 * h + ord(ch)) & 0xFFFFFFFF
    return h - (1 << 32) if h & 0x80000000 else h


def mix(h: int) -> int:
    """MurmurHash3's 64-bit finishing mix."""
    h ^= h >> 33
    h = (h * 0xFF51AFD7ED558CCD) & M64
    h ^= h >> 33
    h = (h * 0xC4CEB9FE1A85EC53) & M64
    return h ^ (h >> 33)


class CuckooHashMap:
    MAX_KICKS = 32

    def __init__(self) -> None:
        self.seed = 1            # changing it gives two new hash functions
        self.size = 0
        self.rehashes = 0
        self._alloc(8)

    def _alloc(self, n: int) -> None:
        self.k1: list[str | None] = [None] * n
        self.k2: list[str | None] = [None] * n
        self.v1 = [0] * n
        self.v2 = [0] * n

    def _mixed(self, key: str) -> int:
        return mix((java_string_hash(key) & M64) ^ self.seed)   # int sign-extends to long in Java

    def h1(self, key: str) -> int:
        return self._mixed(key) & (len(self.k1) - 1)

    def h2(self, key: str) -> int:
        return (self._mixed(key) >> 32) & (len(self.k2) - 1)

    def get(self, key: str) -> int | None:
        """Worst case: two array reads."""
        a = self.h1(key)
        if self.k1[a] == key:
            return self.v1[a]
        b = self.h2(key)
        if self.k2[b] == key:
            return self.v2[b]
        return None

    def remove(self, key: str) -> bool:
        a = self.h1(key)
        if self.k1[a] == key:
            self.k1[a] = None
            self.size -= 1
            return True
        b = self.h2(key)
        if self.k2[b] == key:
            self.k2[b] = None
            self.size -= 1
            return True
        return False

    def put(self, key: str, val: int) -> None:
        a = self.h1(key)
        if self.k1[a] == key:
            self.v1[a] = val
            return
        b = self.h2(key)
        if self.k2[b] == key:
            self.v2[b] = val
            return
        if self.size + 1 > len(self.k1) * 9 // 10:   # keep both tables under 45% full
            self._rebuild(len(self.k1) * 2)
        self._place(key, val)
        self.size += 1

    def _place(self, key: str, val: int) -> None:
        """Put a key that is not in the map into one of its two slots, kicking others out if needed."""
        while True:
            for _ in range(self.MAX_KICKS):
                i = self.h1(key)                                   # take the slot in table 1 ...
                ek, ev = self.k1[i], self.v1[i]
                self.k1[i], self.v1[i] = key, val
                if ek is None:
                    return
                j = self.h2(ek)                                    # ... evicted key goes to table 2 ...
                key, val = self.k2[j], self.v2[j]
                self.k2[j], self.v2[j] = ek, ev
                if key is None:
                    return                                         # ... whoever was there goes back
            self._rebuild(len(self.k1))                            # a loop: new hash functions, retry

    def _rebuild(self, n: int) -> None:
        """Re-place every stored key with two new hash functions (and maybe bigger tables)."""
        old = list(zip(self.k1, self.v1)) + list(zip(self.k2, self.v2))
        self.seed = mix((self.seed + 0x9E3779B97F4A7C15) & M64)
        self.rehashes += 1
        self._alloc(n)
        for k, v in old:
            if k is not None:
                self._place(k, v)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    m = CuckooHashMap()
    assert m.get("nobody") is None and not m.remove("nobody")
    m.put("a", 1)
    m.put("a", 2)
    assert m.get("a") == 2 and m.size == 1, "put on an existing key overwrites"

    ref: dict[str, int] = {"a": 2}
    rnd = random.Random(29)
    for op in range(50_000):
        key = f"k{rnd.randrange(6_000)}"
        r = rnd.randrange(10)
        if r < 6:
            m.put(key, op)
            ref[key] = op
        elif r < 8:
            assert (ref.pop(key, None) is not None) == m.remove(key), f"remove disagrees on {key}"
        else:
            assert ref.get(key) == m.get(key), f"get disagrees on {key}"
    assert m.size == len(ref), f"{m.size} vs {len(ref)}"

    # Every key sits in one of its two slots, and nowhere else.
    for key, val in ref.items():
        in1, in2 = m.k1[m.h1(key)] == key, m.k2[m.h2(key)] == key
        assert in1 != in2, f"{key} must be in exactly one of its two slots"
        assert m.get(key) == val
    slots = len(m.k1) * 2
    assert len(ref) == m.size and m.size * 2 <= slots, "two tables with one slot each must stay under half full"
    print(f"CuckooHashMap: OK ({m.size} keys in {slots} slots, {m.rehashes} rebuilds)")
