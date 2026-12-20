"""A point quadtree on a flat square, with range queries and best-first k-nearest.

Mirrors code/38-geospatial-indexing/QuadTree.java and page 38 #quadtree and #knn.
A leaf holds up to CAPACITY points; one more and it splits into four quarters. k-nearest keeps
one heapq of quarters and points ordered by distance, so it opens only the quarters it must.
Python differences: heapq needs a tie-breaker (a counter) because nodes do not compare; the
brute-force check uses heapq.nsmallest instead of sorting the whole list (same answer, less work).
"""
from __future__ import annotations

import heapq
import itertools
import math
import random
from typing import NamedTuple

CAPACITY, MAX_DEPTH = 4, 24          # the depth cap stops endless splits on duplicates


class Pt(NamedTuple):
    x: float
    y: float
    id: int


class Node:
    __slots__ = ("x0", "y0", "x1", "y1", "depth", "pts", "kids")

    def __init__(self, x0: float, y0: float, x1: float, y1: float, depth: int) -> None:
        self.x0, self.y0, self.x1, self.y1, self.depth = x0, y0, x1, y1, depth
        self.pts: list[Pt] | None = []
        self.kids: list[Node] | None = None          # None while this is a leaf

    def insert(self, p: Pt) -> None:
        if self.kids is not None:
            self.child(p).insert(p)
            return
        self.pts.append(p)
        if len(self.pts) > CAPACITY and self.depth < MAX_DEPTH:
            mx, my, d = (self.x0 + self.x1) / 2, (self.y0 + self.y1) / 2, self.depth + 1
            self.kids = [Node(self.x0, self.y0, mx, my, d), Node(mx, self.y0, self.x1, my, d),
                         Node(self.x0, my, mx, self.y1, d), Node(mx, my, self.x1, self.y1, d)]
            for q in self.pts:
                self.child(q).insert(q)
            self.pts = None

    def child(self, p: Pt) -> Node:
        mx, my = (self.x0 + self.x1) / 2, (self.y0 + self.y1) / 2
        return self.kids[(1 if p.x >= mx else 0) + (2 if p.y >= my else 0)]

    def min_dist(self, x: float, y: float) -> float:
        """Distance from (x, y) to the nearest point of this square; 0 when inside."""
        dx = max(self.x0 - x, 0, x - self.x1)
        dy = max(self.y0 - y, 0, y - self.y1)
        return math.sqrt(dx * dx + dy * dy)


class QuadTree:
    def __init__(self, size: float) -> None:
        self.root = Node(0, 0, size, size, 0)
        self.visited = 0                              # nodes opened by the last query

    def insert(self, x: float, y: float, id: int) -> None:
        self.root.insert(Pt(x, y, id))

    def range(self, qx0: float, qy0: float, qx1: float, qy1: float) -> list[Pt]:
        """Every point with qx0 <= x <= qx1 and qy0 <= y <= qy1."""
        out: list[Pt] = []
        self.visited = 0
        stack = [self.root]                           # explicit stack: Python recursion is slow
        while stack:
            n = stack.pop()
            if n.x1 < qx0 or n.x0 > qx1 or n.y1 < qy0 or n.y0 > qy1:
                continue                              # the square misses the box
            self.visited += 1
            if n.kids is None:
                out.extend(p for p in n.pts if qx0 <= p.x <= qx1 and qy0 <= p.y <= qy1)
            else:
                stack.extend(n.kids)
        return out

    def nearest(self, x: float, y: float, k: int) -> list[Pt]:
        """The k points closest to (x, y), nearest first. Best-first search with one heap."""
        tie = itertools.count()
        pq: list[tuple[float, int, Node | None, Pt | None]] = [(self.root.min_dist(x, y), next(tie), self.root, None)]
        out: list[Pt] = []
        self.visited = 0
        while pq and len(out) < k:
            _, _, n, pt = heapq.heappop(pq)
            if pt is not None:                        # a point: nothing left in the heap is closer
                out.append(pt)
                continue
            self.visited += 1
            if n.kids is None:
                for p in n.pts:
                    heapq.heappush(pq, (math.hypot(p.x - x, p.y - y), next(tie), None, p))
            else:
                for c in n.kids:
                    heapq.heappush(pq, (c.min_dist(x, y), next(tie), c, None))
        return out


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    small = QuadTree(100)
    pts = ((10, 10), (12, 14), (80, 80), (82, 85), (15, 11), (11, 18))
    for i, (px, py) in enumerate(pts):
        small.insert(px, py, i)
    assert small.root.kids is not None, "5 points in one corner force a split"
    assert len(small.range(0, 0, 20, 20)) == 4
    assert small.nearest(79, 79, 1)[0].id == 2

    rnd = random.Random(38)
    n = 50_000
    t = QuadTree(10_000)
    everything = []
    for i in range(n):
        city = i % 3 != 0                             # two thirds of the points in one dense corner
        x = 2000 + rnd.gauss(0, 1) * 300 if city else rnd.random() * 10_000
        y = 3000 + rnd.gauss(0, 1) * 300 if city else rnd.random() * 10_000
        x, y = max(0, min(9999.9, x)), max(0, min(9999.9, y))
        t.insert(x, y, i)
        everything.append(Pt(x, y, i))
    for q in range(300):
        x, y, w = rnd.random() * 10_000, rnd.random() * 10_000, rnd.random() * 800
        expect = sum(x <= p.x <= x + w and y <= p.y <= y + w for p in everything)
        assert len(t.range(x, y, x + w, y + w)) == expect

        k = 1 + rnd.randrange(10)
        got = t.nearest(x, y, k)
        brute = heapq.nsmallest(k, everything, key=lambda p: math.hypot(p.x - x, p.y - y))
        for g, b in zip(got, brute, strict=True):
            assert abs(math.hypot(g.x - x, g.y - y) - math.hypot(b.x - x, b.y - y)) < 1e-9
        assert t.visited < 200, f"k-nearest opened {t.visited} nodes"

    # 1,000 copies of one point: the depth cap stops the splitting
    dup = QuadTree(1)
    for i in range(1000):
        dup.insert(0.5, 0.5, i)
    assert len(dup.range(0.4, 0.4, 0.6, 0.6)) == 1000

    print(f"QuadTree: OK (range and k-nearest match a full scan on {n} points)")
