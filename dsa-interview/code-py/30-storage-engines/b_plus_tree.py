"""B+ tree: wide sorted nodes ("pages"); inner nodes route, leaves hold values and are chained.

Mirrors code/30-storage-engines/BPlusTree.java and page 30 #btree.
Python differences: bisect replaces the linear child scan and Collections.binarySearch;
`order` is the most children an inner node may have (at most order - 1 keys per node).
"""
from __future__ import annotations

import bisect
import math
import random
from dataclasses import dataclass, field


@dataclass(slots=True, eq=False)
class Node:
    leaf: bool
    keys: list[int] = field(default_factory=list)
    vals: list[str] = field(default_factory=list)     # leaf only: vals[i] belongs to keys[i]
    kids: list[Node] = field(default_factory=list)    # inner only: len(keys) + 1 children
    next: Node | None = None                          # leaf only: the leaf to the right


Split = tuple[int, Node]   # what a full node hands its parent: separator key, new right node


class BPlusTree:
    def __init__(self, order: int) -> None:
        self.order = order
        self.root = Node(leaf=True)
        self.height = 1
        self.size = 0

    def _find_leaf(self, key: int) -> Node:
        n = self.root
        while not n.leaf:
            n = n.kids[bisect.bisect_right(n.keys, key)]   # skip every separator <= key
        return n

    def get(self, key: int) -> str | None:
        leaf = self._find_leaf(key)
        i = bisect.bisect_left(leaf.keys, key)
        return leaf.vals[i] if i < len(leaf.keys) and leaf.keys[i] == key else None

    def put(self, key: int, val: str) -> None:
        s = self._insert(self.root, key, val)
        if s is None:
            return
        sep, right = s                      # the root split: the tree grows at the top
        self.root = Node(leaf=False, keys=[sep], kids=[self.root, right])
        self.height += 1

    def _insert(self, n: Node, key: int, val: str) -> Split | None:
        if n.leaf:
            i = bisect.bisect_left(n.keys, key)
            if i < len(n.keys) and n.keys[i] == key:
                n.vals[i] = val             # key exists: overwrite
                return None
            n.keys.insert(i, key)
            n.vals.insert(i, val)
            self.size += 1
            return None if len(n.keys) < self.order else self._split_leaf(n)
        ci = bisect.bisect_right(n.keys, key)
        s = self._insert(n.kids[ci], key, val)
        if s is None:
            return None
        n.keys.insert(ci, s[0])             # the child split: adopt its new sibling
        n.kids.insert(ci + 1, s[1])
        return None if len(n.keys) < self.order else self._split_inner(n)

    @staticmethod
    def _split_leaf(n: Node) -> Split:
        mid = len(n.keys) // 2
        right = Node(leaf=True, keys=n.keys[mid:], vals=n.vals[mid:], next=n.next)
        del n.keys[mid:], n.vals[mid:]
        n.next = right                      # keep the leaf chain intact
        return right.keys[0], right         # COPY the first right key up

    @staticmethod
    def _split_inner(n: Node) -> Split:
        mid = len(n.keys) // 2
        sep = n.keys[mid]                   # MOVE the middle key up
        right = Node(leaf=False, keys=n.keys[mid + 1:], kids=n.kids[mid + 1:])
        del n.keys[mid:], n.kids[mid + 1:]
        return sep, right

    def range(self, lo: int, hi: int) -> list[int]:
        """All keys in [lo, hi], in order: one descent, then a walk along the leaf chain."""
        out: list[int] = []
        leaf: Node | None = self._find_leaf(lo)
        while leaf is not None:
            for k in leaf.keys:
                if k > hi:
                    return out
                if k >= lo:
                    out.append(k)
            leaf = leaf.next
        return out


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. A tiny tree whose shape can be checked by hand (order 4: at most 3 keys per node).
    t = BPlusTree(4)
    for k in (10, 20, 30):
        t.put(k, f"v{k}")
    assert t.height == 1, "3 keys fit in one leaf"
    t.put(40, "v40")
    assert t.height == 2, "the 4th key splits the root leaf"
    assert t.root.keys == [30], f"separator copied up: {t.root.keys}"
    assert t.get(30) == "v30" and t.get(35) is None
    assert t.range(15, 35) == [20, 30]

    # 2. Random inserts against a dict, for several orders.
    for order in (3, 4, 5, 64):
        b = BPlusTree(order)
        truth: dict[int, str] = {}
        rnd = random.Random(30)
        for i in range(20_000):
            k = rnd.randrange(50_000)
            b.put(k, f"v{i}")
            truth[k] = f"v{i}"
        assert b.size == len(truth)
        for k in range(0, 50_000, 7):
            assert b.get(k) == truth.get(k), f"get {k}"
        ordered = sorted(truth)
        assert b.range(0, 50_000) == ordered, "full scan must be sorted and complete"
        assert b.range(1000, 2000) == [k for k in ordered if 1000 <= k <= 2000]
        # Every node except the root keeps about half its slots, so each level
        # multiplies the reachable keys by at least min_fanout.
        min_fanout = (order + 1) // 2
        bound = math.ceil(math.log(len(truth)) / math.log(min_fanout)) + 1
        assert b.height <= bound, f"order {order}: height {b.height} > {bound}"

    # 3. Wide nodes keep the tree shallow: one million keys in order 128.
    wide = BPlusTree(128)
    for k in range(1_000_000):
        wide.put(k, "")
    assert wide.height <= 4, f"height {wide.height}"
    assert len(wide.range(999_990, 2_000_000)) == 10

    print(f"BPlusTree: OK (1,000,000 keys, order 128, height {wide.height})")
