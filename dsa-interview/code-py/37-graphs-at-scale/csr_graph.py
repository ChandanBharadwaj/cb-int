"""A directed graph in CSR (compressed sparse row) form: an offset array and a neighbour array.

Mirrors code/37-graphs-at-scale/CsrGraph.java and page 37 #storage.
Python differences: array.array('i') stores 4-byte C ints like Java's int[] (a list of ints
costs 8 bytes per slot plus the int objects); the large test is 100,000 nodes and 1,000,000
edges instead of 1,000,000 and 10,000,000, which would take minutes in CPython.
"""
from __future__ import annotations

import random
import time
from array import array
from collections.abc import Sequence


class CsrGraph:
    def __init__(self, n: int, src: Sequence[int], dst: Sequence[int]) -> None:
        self.n = n
        offset = array("i", bytes(4 * (n + 1)))       # neighbours of u: nbr[offset[u]:offset[u + 1]]
        for u in src:                                  # pass 1: out-degrees, shifted by one
            offset[u + 1] += 1
        for i in range(n):                             # pass 2: running total = start positions
            offset[i + 1] += offset[i]
        nxt = offset[:n]                               # pass 3: next free slot per node
        nbr = array("i", bytes(4 * len(src)))
        for u, v in zip(src, dst):
            nbr[nxt[u]] = v
            nxt[u] += 1
        self.offset, self.nbr = offset, nbr

    def degree(self, u: int) -> int:
        return self.offset[u + 1] - self.offset[u]

    def neighbours(self, u: int) -> array:
        return self.nbr[self.offset[u]:self.offset[u + 1]]

    def reverse(self) -> CsrGraph:
        """The same edges pointing the other way."""
        src, dst = array("i"), array("i")
        for u in range(self.n):
            for v in self.neighbours(u):
                src.append(v)
                dst.append(u)
        return CsrGraph(self.n, src, dst)

    def bfs(self, s: int) -> list[int]:
        """BFS distances; the inner loop walks one unbroken stretch of nbr."""
        dist = [-1] * self.n
        dist[s] = 0
        queue = [s]
        off, nbr = self.offset, self.nbr
        for u in queue:                                # a list that grows while we walk it is a queue
            du = dist[u] + 1
            for i in range(off[u], off[u + 1]):
                v = nbr[i]
                if dist[v] < 0:
                    dist[v] = du
                    queue.append(v)
        return dist

    def bytes(self) -> int:
        return self.offset.itemsize * len(self.offset) + self.nbr.itemsize * len(self.nbr)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The page's widget example: 0>1 0>2 1>2 2>0 2>3 3>1 4>3 4>0.
    src, dst = [0, 0, 1, 2, 2, 3, 4, 4], [1, 2, 2, 0, 3, 1, 3, 0]
    g = CsrGraph(5, src, dst)
    assert list(g.offset) == [0, 2, 3, 5, 6, 8]
    assert list(g.nbr) == [1, 2, 2, 0, 3, 1, 3, 0]
    assert g.bfs(4) == [1, 2, 2, 1, 0]
    rev = g.reverse()
    assert rev.degree(0) == 2 and rev.degree(4) == 0   # 0 has in-edges from 2 and 4; nothing points at 4

    # Random graphs: CSR must hold exactly the same neighbour lists as a list of lists.
    rnd = random.Random(37)
    for _ in range(200):
        n, m = 1 + rnd.randrange(30), rnd.randrange(100)
        a = [rnd.randrange(n) for _ in range(m)]
        b = [rnd.randrange(n) for _ in range(m)]
        lists: list[list[int]] = [[] for _ in range(n)]
        for u, v in zip(a, b):
            lists[u].append(v)
        c = CsrGraph(n, a, b)
        twice = c.reverse().reverse()
        for u in range(n):
            assert list(c.neighbours(u)) == lists[u]   # same order as the input, too
            assert sorted(c.neighbours(u)) == sorted(twice.neighbours(u))

    # 100,000 nodes, 1 million edges: 4.4 MB as CSR. (Java: 1M nodes, 10M edges, 44 MB.)
    n, m = 100_000, 1_000_000
    a = array("i", (rnd.randrange(n) for _ in range(m)))
    b = array("i", (rnd.randrange(n) for _ in range(m)))
    t0 = time.perf_counter()
    big = CsrGraph(n, a, b)
    ms = (time.perf_counter() - t0) * 1000
    assert big.bytes() == 4 * (n + 1) + 4 * m
    reached = sum(1 for d in big.bfs(0) if d >= 0)
    assert reached > n * 9 // 10
    print(f"CsrGraph: all checks passed (built {m:,} edges in {ms:.0f} ms, {big.bytes():,} bytes)")
