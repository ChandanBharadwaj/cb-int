"""Maximum bipartite matching by Hopcroft-Karp: BFS layers, then vertex-disjoint shortest augmenting paths.

Mirrors code/37-graphs-at-scale/BipartiteMatching.java and page 37 #matching.
Python differences: the DFS is iterative (an explicit stack of (rider, next-edge) frames)
so long augmenting paths cannot hit the recursion limit. The 200,000-rider case takes a few
seconds in CPython instead of a few hundred milliseconds in Java.
"""
from __future__ import annotations

import random
import time
from collections import deque
from collections.abc import Sequence

FREE = -1
INF = float("inf")


class BipartiteMatching:
    """left = riders, right = drivers; adj[r] = drivers who can reach rider r."""

    def __init__(self, adj: Sequence[Sequence[int]], right: int) -> None:
        self.adj = adj
        self.match_l = [FREE] * len(adj)
        self.match_r = [FREE] * right
        self.dist: list[float] = [0] * len(adj)

    def solve(self) -> int:
        size = 0
        while self._bfs():                        # while some augmenting path exists
            for r in range(len(self.adj)):
                if self.match_l[r] == FREE and self._dfs(r):
                    size += 1
        return size

    def _bfs(self) -> bool:
        """Layer the left side by distance from the free riders."""
        q: deque[int] = deque()
        for r in range(len(self.adj)):
            if self.match_l[r] == FREE:
                self.dist[r] = 0
                q.append(r)
            else:
                self.dist[r] = INF
        found = False
        while q:
            r = q.popleft()
            for d in self.adj[r]:
                owner = self.match_r[d]
                if owner == FREE:
                    found = True                  # a free driver ends a shortest path
                elif self.dist[owner] == INF:
                    self.dist[owner] = self.dist[r] + 1
                    q.append(owner)
        return found

    def _dfs(self, root: int) -> bool:
        """Follow the layers one step deeper at a time; flip the path if it ends at a free driver."""
        stack = [[root, 0]]                       # frames: [rider, index of the next edge to try]
        while stack:
            frame = stack[-1]
            r, i = frame
            if i == len(self.adj[r]):
                self.dist[r] = INF                # dead end: skip r for the rest of this phase
                stack.pop()
                continue
            d = self.adj[r][i]
            frame[1] = i + 1
            owner = self.match_r[d]
            if owner == FREE:                     # augmenting path found: flip every edge on it
                for rr, nxt in stack:
                    dd = self.adj[rr][nxt - 1]
                    self.match_l[rr], self.match_r[dd] = dd, rr
                return True
            if self.dist[owner] == self.dist[r] + 1:
                stack.append([owner, 0])          # "recurse" into the driver's current rider
        return False


def brute(adj: Sequence[Sequence[int]], r: int = 0, used: int = 0) -> int:
    if r == len(adj):
        return 0
    best = brute(adj, r + 1, used)                # leave rider r unmatched
    for d in adj[r]:
        if not used >> d & 1:
            best = max(best, 1 + brute(adj, r + 1, used | 1 << d))
    return best


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The page's example: riders 1..5 = 0..4, drivers A..E = 0..4. Everyone can be served.
    ex = [[0, 1], [0], [1, 2, 4], [2, 3], [3]]
    bm = BipartiteMatching(ex, 5)
    assert bm.solve() == 5
    for r, options in enumerate(ex):              # every pair uses an allowed line, no driver twice
        d = bm.match_l[r]
        assert d in options and bm.match_r[d] == r
    # Without driver E, rider 3 has no way out and one rider is left over.
    assert BipartiteMatching([[0, 1], [0], [1, 2], [2, 3], [3]], 5).solve() == 4
    assert BipartiteMatching([[], []], 3).solve() == 0

    rnd = random.Random(37)
    for _ in range(400):
        L, R = 1 + rnd.randrange(7), 1 + rnd.randrange(7)
        adj = [list(dict.fromkeys(rnd.randrange(R) for _ in range(rnd.randrange(R + 1)))) for _ in range(L)]
        assert BipartiteMatching(adj, R).solve() == brute(adj)

    # A large random case: 200,000 riders and drivers, 1 million lines.
    big = 200_000
    adj = [[rnd.randrange(big) for _ in range(5)] for _ in range(big)]
    t0 = time.perf_counter()
    got = BipartiteMatching(adj, big).solve()
    assert got > big * 9 // 10, got
    print(f"BipartiteMatching: all checks passed ({got:,} of {big:,} matched in {(time.perf_counter() - t0) * 1000:.0f} ms)")
