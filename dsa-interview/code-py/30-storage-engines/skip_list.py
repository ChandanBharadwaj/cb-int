"""Skip list: a sorted linked list with randomly built express lanes.

Mirrors code/30-storage-engines/SkipList.java and page 30 #skiplist.
Python differences: random.Random(seed).getrandbits(1) replaces nextBoolean(), so the
tower heights differ from the Java run; the asserted bounds are the same.
"""
from __future__ import annotations

import math
import random


class Node:
    __slots__ = ("key", "val", "next")

    def __init__(self, key: int, val: str | None, height: int) -> None:
        self.key, self.val = key, val
        self.next: list[Node | None] = [None] * height   # next[i] = next node in lane i


class SkipList:
    MAX_LEVEL = 20   # enough for about 2^20 = 1 million keys

    def __init__(self, seed: int) -> None:
        self.head = Node(-(1 << 63), None, self.MAX_LEVEL)   # a sentinel taller than everything
        self.rnd = random.Random(seed)
        self.level = 1          # lanes in use
        self.size = 0
        self.hops = 0           # steps taken by get(), for the test

    def _random_height(self) -> int:
        """Flip a coin until tails: height 1 with chance 1/2, height 2 with 1/4, and so on."""
        h = 1
        while h < self.MAX_LEVEL and self.rnd.getrandbits(1):
            h += 1
        return h

    def get(self, key: int) -> str | None:
        x = self.head
        for i in range(self.level - 1, -1, -1):          # start in the top lane
            while (nxt := x.next[i]) is not None and nxt.key < key:
                x = nxt
                self.hops += 1                           # go right
            self.hops += 1                               # then drop one lane
        x = x.next[0]
        return x.val if x is not None and x.key == key else None

    def _predecessors(self, key: int) -> list[Node]:
        update = [self.head] * self.MAX_LEVEL            # update[i] = last node before key in lane i
        x = self.head
        for i in range(self.level - 1, -1, -1):
            while (nxt := x.next[i]) is not None and nxt.key < key:
                x = nxt
            update[i] = x
        return update

    def put(self, key: int, val: str) -> None:
        update = self._predecessors(key)
        hit = update[0].next[0]
        if hit is not None and hit.key == key:
            hit.val = val
            return
        h = self._random_height()                        # new lanes start at the head (default)
        self.level = max(self.level, h)
        n = Node(key, val, h)
        for i in range(h):                               # splice into each lane it reaches
            n.next[i] = update[i].next[i]
            update[i].next[i] = n
        self.size += 1

    def remove(self, key: int) -> bool:
        update = self._predecessors(key)
        hit = update[0].next[0]
        if hit is None or hit.key != key:
            return False
        for i in range(len(hit.next)):                   # unlink from every lane
            update[i].next[i] = hit.next[i]
        while self.level > 1 and self.head.next[self.level - 1] is None:
            self.level -= 1
        self.size -= 1
        return True

    def keys(self) -> list[int]:
        """Lane 0 is a plain sorted linked list, so an in-order scan is a walk along it."""
        out, x = [], self.head.next[0]
        while x is not None:
            out.append(x.key)
            x = x.next[0]
        return out


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    s = SkipList(30)
    truth: dict[int, str] = {}
    rnd = random.Random(7)
    n = 100_000
    for i in range(n):
        k = rnd.randrange(1_000_000)
        s.put(k, f"v{i}")
        truth[k] = f"v{i}"
    assert s.size == len(truth)
    assert s.keys() == sorted(truth), "lane 0 must be sorted and complete"
    for k in range(0, 1_000_000, 997):
        assert s.get(k) == truth.get(k), f"get {k}"

    # Remove every third key and compare again.
    for c, k in enumerate(sorted(truth)):
        if c % 3 == 0:
            assert s.remove(k)
            del truth[k]
    assert not s.remove(-5), "removing a missing key reports false"
    assert s.keys() == sorted(truth)

    # Expected search cost is about 2 * log2(n) steps. Allow up to 4 * log2(n) on average.
    s.hops = 0
    probes = 10_000
    for _ in range(probes):
        s.get(rnd.randrange(1_000_000))
    avg, log2n = s.hops / probes, math.log2(s.size)
    assert avg < 4 * log2n, f"average {avg} steps is not logarithmic (log2 n = {log2n})"
    assert avg > log2n / 2, f"suspiciously few steps: {avg}"

    print(f"SkipList: OK ({s.size} keys, {avg:.1f} steps per search, log2 n = {log2n:.1f})")
