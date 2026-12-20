"""CLOCK (second chance) cache: one "used" bit per slot and a sweeping hand.

Mirrors code/31-caching-eviction/ClockCache.java and page 31 #clock.
Python differences: the exact-LRU reference is collections.OrderedDict (move_to_end /
popitem(last=False)) instead of an access-ordered LinkedHashMap; random.Random(31) replaces
java.util.Random(31), so hit rates differ slightly but the asserted gap is the same.
"""
from __future__ import annotations

import bisect
import random
from collections import OrderedDict
from typing import Generic, TypeVar

K = TypeVar("K")
V = TypeVar("V")


class ClockCache(Generic[K, V]):
    def __init__(self, capacity: int) -> None:
        if capacity < 1:
            raise ValueError("capacity must be at least 1")
        self.keys: list[K | None] = [None] * capacity
        self.values: list[V | None] = [None] * capacity
        self.used = [False] * capacity           # the reference bit of each slot
        self.slot_of: dict[K, int] = {}
        self.hand = 0                            # next slot the sweep will look at
        self.size = 0

    def get(self, key: K) -> V | None:
        """A hit writes one bit. Nothing moves."""
        slot = self.slot_of.get(key)
        if slot is None:
            return None
        self.used[slot] = True
        return self.values[slot]

    def put(self, key: K, value: V) -> None:
        have = self.slot_of.get(key)
        if have is not None:
            self.values[have] = value
            self.used[have] = True
            return
        n = len(self.keys)
        if self.size < n:
            slot = self.size                     # still filling up
            self.size += 1
        else:
            while self.used[self.hand]:          # second chance: clear the bit, move on
                self.used[self.hand] = False
                self.hand = (self.hand + 1) % n
            slot = self.hand                     # bit is clear: not used since the last sweep
            del self.slot_of[self.keys[slot]]
            self.hand = (self.hand + 1) % n
        self.keys[slot], self.values[slot] = key, value
        self.used[slot] = False                  # a newcomer must be used again to earn its chance
        self.slot_of[key] = slot

    def __contains__(self, key: object) -> bool:
        return key in self.slot_of


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    c: ClockCache[str, int] = ClockCache(4)
    for k, v in (("A", 1), ("B", 2), ("C", 3), ("D", 4)):
        c.put(k, v)
    assert c.get("A") == 1 and c.get("B") == 2   # A and B get their bit set
    c.put("E", 5)                                # hand: A (clear, skip), B (clear, skip), C: evict
    assert "C" not in c and "A" in c and "B" in c and "D" in c
    c.put("F", 6)                                # hand at D, bit clear: evict D at once
    assert "D" not in c and "E" in c
    c.put("G", 7)                                # hand wrapped to A, whose bit was cleared: evict A
    assert "A" not in c and "B" in c
    assert c.get("zzz") is None

    # On a skewed stream CLOCK lands close to exact LRU, without moving anything on a hit.
    capacity, requests, distinct = 100, 200_000, 5_000
    cdf, total = [], 0.0
    for r in range(distinct):
        total += 1.0 / (r + 1)
        cdf.append(total)
    clock: ClockCache[int, int] = ClockCache(capacity)
    lru: OrderedDict[int, int] = OrderedDict()
    rnd = random.Random(31)
    clock_hits = lru_hits = 0
    for _ in range(requests):
        key = bisect.bisect_left(cdf, rnd.random() * total)
        if clock.get(key) is not None:
            clock_hits += 1
        else:
            clock.put(key, key)
        if key in lru:
            lru.move_to_end(key)
            lru_hits += 1
        else:
            lru[key] = key
            if len(lru) > capacity:
                lru.popitem(last=False)
    ch, lh = clock_hits / requests, lru_hits / requests
    assert abs(ch - lh) < 0.03, f"CLOCK {ch} vs LRU {lh}"
    assert ch > 0.4, "a 100-entry cache should catch the head of this stream"

    print(f"ClockCache: OK (hit rate CLOCK {ch:.3f}, exact LRU {lh:.3f})")
