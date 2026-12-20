"""LRU cache: a dict finds the node in O(1), a doubly linked list keeps last-use order.

Mirrors code/31-caching-eviction/LruCache.java and page 31 #lru.
Python note: in real code use collections.OrderedDict (move_to_end + popitem(last=False)) or
functools.lru_cache, both implemented in C; the explicit list here shows the mechanism.
"""
from __future__ import annotations

from typing import Generic, TypeVar

K = TypeVar("K")
V = TypeVar("V")


class _Node:
    __slots__ = ("key", "value", "prev", "next")

    def __init__(self, key, value) -> None:
        self.key, self.value = key, value
        self.prev: _Node | None = None
        self.next: _Node | None = None


class LruCache(Generic[K, V]):
    def __init__(self, capacity: int) -> None:
        if capacity < 1:
            raise ValueError("capacity must be at least 1")
        self.capacity = capacity
        self.map: dict[K, _Node] = {}
        self.head = _Node(None, None)    # sentinel before the newest node
        self.tail = _Node(None, None)    # sentinel after the oldest node
        self.head.next, self.tail.prev = self.tail, self.head
        self.hits = self.misses = 0

    def get(self, key: K) -> V | None:
        """Returns the value, or None on a miss. A hit moves the entry to the front."""
        n = self.map.get(key)
        if n is None:
            self.misses += 1
            return None
        self.hits += 1
        self._unlink(n)
        self._push_front(n)
        return n.value

    def put(self, key: K, value: V) -> None:
        n = self.map.get(key)
        if n is not None:                        # overwrite: also counts as a use
            n.value = value
            self._unlink(n)
            self._push_front(n)
            return
        if len(self.map) == self.capacity:       # full: drop the node at the back
            oldest = self.tail.prev
            self._unlink(oldest)
            del self.map[oldest.key]             # this is why a node stores its key
        n = _Node(key, value)
        self.map[key] = n
        self._push_front(n)

    @staticmethod
    def _unlink(n: _Node) -> None:               # two pointer writes, no search
        n.prev.next = n.next
        n.next.prev = n.prev

    def _push_front(self, n: _Node) -> None:     # four pointer writes
        n.next, n.prev = self.head.next, self.head
        self.head.next.prev = n
        self.head.next = n

    def __len__(self) -> int:
        return len(self.map)

    def __contains__(self, key: object) -> bool:  # does not count as a use
        return key in self.map

    def hit_rate(self) -> float:
        total = self.hits + self.misses
        return 0.0 if total == 0 else self.hits / total

    def order(self) -> str:
        """Keys from most to least recently used."""
        out, n = [], self.head.next
        while n is not self.tail:
            out.append(str(n.key))
            n = n.next
        return " ".join(out)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    c: LruCache[str, int] = LruCache(3)
    c.put("A", 1)
    c.put("B", 2)
    c.put("C", 3)
    assert c.order() == "C B A"
    assert c.get("A") == 1                        # A becomes the most recent
    assert c.order() == "A C B"
    c.put("D", 4)                                 # full: B is the oldest, so B goes
    assert "B" not in c and c.order() == "D A C"
    assert c.get("B") is None                     # a miss changes nothing
    c.put("C", 30)                                # overwrite moves C to the front
    assert c.order() == "C D A" and c.get("C") == 30
    c.put("E", 5)                                 # A is now the oldest
    assert c.order() == "E C D" and len(c) == 3

    one: LruCache[int, int] = LruCache(1)
    one.put(1, 1)
    one.put(2, 2)
    assert one.get(1) is None and one.get(2) == 2

    # The weakness: one scan of cold keys pushes out every hot key.
    hot: LruCache[int, int] = LruCache(100)
    for _ in range(50):
        for k in range(100):
            if hot.get(k) is None:
                hot.put(k, k)
    assert hot.hit_rate() == 0.98                 # 100 misses to fill, then 4,900 hits
    for k in range(1000, 1100):                   # scan: 100 keys, each read once
        if hot.get(k) is None:
            hot.put(k, k)
    for k in range(100):
        assert k not in hot, f"hot key {k} survived the scan"

    print("LruCache: OK (hit rate before the scan 0.98, hot keys left after it: 0)")
