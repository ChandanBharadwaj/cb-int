"""A small W-TinyLFU cache: LRU window, frequency-sketch admission duel, segmented-LRU main region.

Mirrors code/31-caching-eviction/TinyLfuCache.java and page 31 #tinylfu.
Python differences: access-ordered LinkedHashMaps become OrderedDicts with explicit
move_to_end; key hashes reproduce Java's hashCode (int value / String.hashCode) and the
32-bit slot mixer is masked with & 0xFFFFFFFF, because Python's str hash is randomized.
"""
from __future__ import annotations

import bisect
import random
from collections import OrderedDict
from typing import Generic, Hashable, TypeVar

K = TypeVar("K", bound=Hashable)
V = TypeVar("V")
M32 = 0xFFFFFFFF


def java_hash(key: object) -> int:
    """Java hashCode for the key types used here, as unsigned 32 bits."""
    if isinstance(key, int):
        return key & M32                     # Integer.hashCode() is the value
    if isinstance(key, str):
        h = 0
        for ch in key:
            h = (31 * h + ord(ch)) & M32
        return h
    return hash(key) & M32


def _touch(od: OrderedDict, key, value) -> None:
    """put() on an access-ordered LinkedHashMap: insert or overwrite, then mark newest."""
    od[key] = value
    od.move_to_end(key)


class TinyLfuCache(Generic[K, V]):
    def __init__(self, capacity: int) -> None:
        if capacity < 2:
            raise ValueError("capacity must be at least 2")
        self.window_cap = max(1, capacity // 100)                 # 1% window
        self.main_cap = capacity - self.window_cap
        self.protected_cap = max(1, self.main_cap * 8 // 10)      # 80% of main
        self.width = 1 << (max(16, capacity * 8) - 1).bit_length()   # power of two >= 8 x capacity
        self.sketch = [bytearray(self.width) for _ in range(4)]   # 4-bit-ish counters, capped at 15
        self.sample_size = capacity * 10
        self.additions = 0
        self.window: OrderedDict[K, V] = OrderedDict()            # oldest first
        self.probation: OrderedDict[K, V] = OrderedDict()
        self.protected: OrderedDict[K, V] = OrderedDict()

    def get(self, key: K) -> V | None:
        self._record(key)
        if key in self.window:
            self.window.move_to_end(key)
            return self.window[key]
        if key in self.protected:
            self.protected.move_to_end(key)
            return self.protected[key]
        if key not in self.probation:
            return None
        v = self.probation.pop(key)
        self.protected[key] = v                                    # second use in main: promote
        if len(self.protected) > self.protected_cap:               # demote the oldest protected
            old, old_v = self.protected.popitem(last=False)
            _touch(self.probation, old, old_v)
        return v

    def put(self, key: K, value: V) -> None:
        if key in self.protected:
            _touch(self.protected, key, value)
            return
        if key in self.probation:
            _touch(self.probation, key, value)
            return
        _touch(self.window, key, value)
        if len(self.window) <= self.window_cap:
            return
        candidate, candidate_value = self.window.popitem(last=False)   # pushed out of the window
        if len(self.probation) + len(self.protected) < self.main_cap:
            self.probation[candidate] = candidate_value
            return
        source = self.probation if self.probation else self.protected
        victim = next(iter(source))
        if self.estimate(candidate) > self.estimate(victim):       # the admission duel
            del source[victim]
            self.probation[candidate] = candidate_value
        # otherwise the candidate is dropped

    def _slot(self, key: K, row: int) -> int:
        h = (java_hash(key) * 0x9E3779B1 + row * 0x85EBCA6B) & M32
        h ^= h >> 15
        h = (h * 0x2C1B3C6D) & M32
        h ^= h >> 12
        return h & (self.width - 1)

    def _record(self, key: K) -> None:
        for row in range(4):
            i = self._slot(key, row)
            if self.sketch[row][i] < 15:
                self.sketch[row][i] += 1
        self.additions += 1
        if self.additions < self.sample_size:
            return
        self.additions = 0                                         # ageing: halve every counter
        self.sketch = [bytearray(c >> 1 for c in row) for row in self.sketch]

    def estimate(self, key: K) -> int:
        return min(15, *(self.sketch[row][self._slot(key, row)] for row in range(4)))

    def __contains__(self, key: object) -> bool:
        return key in self.window or key in self.probation or key in self.protected

    def __len__(self) -> int:
        return len(self.window) + len(self.probation) + len(self.protected)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # A one-hit wonder cannot push out a key that has been used many times.
    small: TinyLfuCache[str, int] = TinyLfuCache(3)              # window 1, main 2
    for k in ("A", "B", "C"):
        small.get(k)
        small.put(k, 1)
    for _ in range(5):
        assert small.get("A") is not None
        assert small.get("B") is not None
    for i in range(20):
        k = f"once-{i}"
        assert small.get(k) is None
        small.put(k, i)
    assert "A" in small and "B" in small and len(small) == 3

    # Skewed traffic with a scan of cold keys every 10,000 requests.
    capacity, distinct, requests = 200, 10_000, 300_000
    cdf, total = [], 0.0
    for r in range(distinct):
        total += 1.0 / (r + 1)
        cdf.append(total)
    tiny: TinyLfuCache[int, int] = TinyLfuCache(capacity)
    lru: OrderedDict[int, int] = OrderedDict()
    rnd = random.Random(31)
    tiny_hits = lru_hits = 0
    scan_key = 1_000_000
    for i in range(requests):
        if i % 10_000 >= 9_000:                                   # the last 1,000 of every 10,000: a scan
            key = scan_key
            scan_key += 1
        else:
            key = bisect.bisect_left(cdf, rnd.random() * total)
        if tiny.get(key) is not None:
            tiny_hits += 1
        else:
            tiny.put(key, key)
        if key in lru:
            lru.move_to_end(key)
            lru_hits += 1
        else:
            lru[key] = key
            if len(lru) > capacity:
                lru.popitem(last=False)
        assert len(tiny) <= capacity
    th, lh = tiny_hits / requests, lru_hits / requests
    assert th > lh + 0.05, f"W-TinyLFU {th} should clearly beat LRU {lh}"

    print(f"TinyLfuCache: OK (hit rate W-TinyLFU {th:.3f}, LRU {lh:.3f})")
