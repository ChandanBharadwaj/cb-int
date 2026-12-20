"""LFU cache with O(1) get and put: keys grouped by use count, min_freq names the lowest group.

Mirrors code/31-caching-eviction/LfuCache.java and page 31 #lfu.
Python difference: a plain dict keeps insertion order (3.7+), so dict[K, None] stands in for
Java's LinkedHashSet as an ordered set; next(iter(group)) is the oldest key.
"""
from __future__ import annotations

from typing import Generic, TypeVar

K = TypeVar("K")
V = TypeVar("V")


class LfuCache(Generic[K, V]):
    def __init__(self, capacity: int) -> None:
        if capacity < 1:
            raise ValueError("capacity must be at least 1")
        self.capacity = capacity
        self.values: dict[K, V] = {}
        self.freq: dict[K, int] = {}                 # key -> use count
        self.groups: dict[int, dict[K, None]] = {}   # use count -> keys, oldest first
        self.min_freq = 0

    def get(self, key: K) -> V | None:
        if key not in self.values:
            return None
        self._touch(key)
        return self.values[key]

    def put(self, key: K, value: V) -> None:
        if key in self.values:
            self.values[key] = value
            self._touch(key)
            return
        if len(self.values) == self.capacity:
            victim = next(iter(self.groups[self.min_freq]))   # lowest count; among those, the oldest
            self._remove(victim, self.min_freq)
            del self.values[victim], self.freq[victim]
        self.values[key] = value
        self.freq[key] = 1
        self.groups.setdefault(1, {})[key] = None
        self.min_freq = 1                                     # a new key always has the lowest count

    def _touch(self, key: K) -> None:
        """Move a key from group f to group f + 1."""
        f = self.freq[key]
        self._remove(key, f)
        if f == self.min_freq and f not in self.groups:       # its old group emptied
            self.min_freq = f + 1
        self.freq[key] = f + 1
        self.groups.setdefault(f + 1, {})[key] = None

    def _remove(self, key: K, f: int) -> None:
        g = self.groups[f]
        del g[key]
        if not g:
            del self.groups[f]

    def age(self) -> None:
        """Ageing: halve every count so that old popularity fades. O(n), so call it rarely."""
        fresh: dict[int, dict[K, None]] = {}
        for f in sorted(self.groups):                         # keep oldest-first inside a group
            for key in self.groups[f]:
                h = max(1, f // 2)
                self.freq[key] = h
                fresh.setdefault(h, {})[key] = None
        self.groups = fresh
        self.min_freq = min(fresh, default=0)

    def __contains__(self, key: object) -> bool:
        return key in self.values

    def frequency(self, key: K) -> int:
        return self.freq.get(key, 0)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The LeetCode 460 example.
    c: LfuCache[int, int] = LfuCache(2)
    c.put(1, 1)
    c.put(2, 2)
    assert c.get(1) == 1                    # counts: 1 -> 2, 2 -> 1
    c.put(3, 3)                             # evicts 2, the least used
    assert c.get(2) is None and c.get(3) == 3
    c.put(4, 4)                             # 1 and 3 both have count 2: evict the older, 1
    assert c.get(1) is None and c.get(3) == 3 and c.get(4) == 4

    # Ties are broken by age: the key that reached this count first goes first.
    t: LfuCache[str, int] = LfuCache(3)
    for i, k in enumerate("ABCD"):
        t.put(k, i + 1)
    assert "A" not in t and "B" in t

    # The weakness: a key that was popular once stays for ever.
    s: LfuCache[str, int] = LfuCache(3)
    s.put("old-hit", 0)
    for _ in range(100):
        s.get("old-hit")
    assert s.frequency("old-hit") == 101
    for i in range(1000):                   # today's traffic: each key used 3 times
        k = f"today-{i}"
        s.put(k, i)
        s.get(k)
        s.get(k)
    assert "old-hit" in s, "plain LFU never lets go of it"

    # The fix: halve the counts now and then. 101 -> 50 -> 25 -> 12 -> 6 -> 3 -> 1.
    for _ in range(6):
        s.age()
    assert s.frequency("old-hit") == 1
    for i in range(3):
        k = f"new-{i}"
        s.put(k, i)
        s.get(k)
    assert "old-hit" not in s, "after ageing it competes like any other key"

    print("LfuCache: OK (stale key survived 1000 newer keys, gone after 6 halvings)")
