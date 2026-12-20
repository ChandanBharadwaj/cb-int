"""Open-addressing hash map with linear probing, the Robin Hood rule and backward-shift delete.

Mirrors code/29-hashing-at-scale/RobinHoodMap.java and page 29 #open.
Python differences: Java's String.hashCode and the 32-bit MurmurHash3 mixer are rebuilt
with & 0xFFFFFFFF (Python's own str hash is randomized per process). CPython's dict is
itself open addressing, but with perturbed probing instead of Robin Hood.
"""
from __future__ import annotations

import random

M32 = 0xFFFFFFFF


def java_string_hash(s: str) -> int:
    h = 0
    for ch in s:
        h = (31 * h + ord(ch)) & M32
    return h      # kept unsigned: the mixer below only uses >>> and *, so the bits match Java


def rh_hash(s: str) -> int:
    """String.hashCode has weak low bits, so finish it with the MurmurHash3 32-bit mixer."""
    h = java_string_hash(s)
    h ^= h >> 16
    h = (h * 0x85EBCA6B) & M32
    h ^= h >> 13
    h = (h * 0xC2B2AE35) & M32
    return (h ^ (h >> 16)) & 0x7FFFFFFF


class RobinHoodMap:
    def __init__(self) -> None:
        self.keys: list[str | None] = [None] * 16
        self.vals = [0] * 16
        self.hashes = [0] * 16       # cached, so distances need no re-hash
        self.size = 0

    def dist(self, i: int) -> int:
        """How many slots the entry in slot i is away from its home slot."""
        return (i - self.hashes[i]) & (len(self.keys) - 1)

    def _find(self, key: str) -> int:
        """Slot of key, or -1. Stops early: the key cannot sit behind an entry closer to home."""
        mask, h = len(self.keys) - 1, rh_hash(key)
        i, d = h & mask, 0
        while self.keys[i] is not None and self.dist(i) >= d:
            if self.hashes[i] == h and self.keys[i] == key:
                return i
            i, d = (i + 1) & mask, d + 1
        return -1

    def get(self, key: str) -> int | None:
        i = self._find(key)
        return None if i < 0 else self.vals[i]

    def put(self, key: str, val: int) -> None:
        at = self._find(key)
        if at >= 0:
            self.vals[at] = val
            return
        if (self.size + 1) * 8 > len(self.keys) * 7:      # keep the load at 7/8 or less
            self._grow()
        self._insert(key, val, rh_hash(key))
        self.size += 1

    def _insert(self, key: str, val: int, h: int) -> None:
        mask = len(self.keys) - 1
        i, d = h & mask, 0
        while True:
            if self.keys[i] is None:
                self.keys[i], self.vals[i], self.hashes[i] = key, val, h
                return
            there = self.dist(i)
            if there < d:                                  # resident is "richer": swap, carry it on
                key, self.keys[i] = self.keys[i], key
                val, self.vals[i] = self.vals[i], val
                h, self.hashes[i] = self.hashes[i], h
                d = there
            i, d = (i + 1) & mask, d + 1

    def remove(self, key: str) -> bool:
        i = self._find(key)
        if i < 0:
            return False
        mask = len(self.keys) - 1
        nxt = (i + 1) & mask
        while self.keys[nxt] is not None and self.dist(nxt) > 0:   # backward shift
            self.keys[i], self.vals[i], self.hashes[i] = self.keys[nxt], self.vals[nxt], self.hashes[nxt]
            i, nxt = nxt, (nxt + 1) & mask
        self.keys[i] = None
        self.size -= 1
        return True

    def _grow(self) -> None:
        old = list(zip(self.keys, self.vals, self.hashes))
        n = len(self.keys) * 2
        self.keys, self.vals, self.hashes = [None] * n, [0] * n, [0] * n
        for k, v, h in old:
            if k is not None:
                self._insert(k, v, h)

    def longest_probe(self) -> int:
        return max((self.dist(i) for i, k in enumerate(self.keys) if k is not None), default=0)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    m = RobinHoodMap()
    assert m.get("nobody") is None and not m.remove("nobody")
    m.put("a", 1)
    m.put("a", 2)
    assert m.get("a") == 2 and m.size == 1, "put on an existing key overwrites"

    # 50,000 random puts, gets and removes must agree with dict at every step.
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
    assert m.size == len(ref)
    for k, v in ref.items():
        assert m.get(k) == v, f"lost {k}"

    # The Robin Hood invariant: along a run, the distance grows by at most 1 per slot.
    mask = len(m.keys) - 1
    for i in range(len(m.keys)):
        nxt = (i + 1) & mask
        if m.keys[i] is not None and m.keys[nxt] is not None:
            assert m.dist(nxt) <= m.dist(i) + 1, f"invariant broken at {i}"
        if m.keys[i] is None and m.keys[nxt] is not None:
            assert m.dist(nxt) == 0, "entry after a gap must be at home"
    assert m.longest_probe() < 32, f"longest probe {m.longest_probe()} is far too long"
    print(f"RobinHoodMap: OK ({m.size} keys in {len(m.keys)} slots, longest probe {m.longest_probe()})")
