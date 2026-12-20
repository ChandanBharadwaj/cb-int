"""Max flow by Edmonds-Karp: augment along the shortest residual path (BFS). O(V E^2).

Mirrors code/37-graphs-at-scale/EdmondsKarp.java and page 37 #flow.
Python difference: edges live in parallel lists (to, cap, next) and are stored in pairs, so
edge e's reverse is e ^ 1, exactly as in the Java; capacities are unbounded Python ints.
"""
from __future__ import annotations

import random
from collections import deque
from collections.abc import Sequence


class EdmondsKarp:
    def __init__(self, n: int) -> None:
        self.n = n
        self.head = [-1] * n
        self.next: list[int] = []
        self.to: list[int] = []
        self.cap: list[int] = []       # residual capacity of each stored edge

    def add_edge(self, u: int, v: int, c: int) -> None:
        for a, b, room in ((u, v, c), (v, u, 0)):   # forward: room c; reverse: room 0 until flow is sent
            self.to.append(b)
            self.cap.append(room)
            self.next.append(self.head[a])
            self.head[a] = len(self.to) - 1

    def _edges(self, u: int):
        e = self.head[u]
        while e != -1:
            yield e
            e = self.next[e]

    def max_flow(self, s: int, t: int) -> int:
        total = 0
        while True:
            via = [-1] * self.n                     # via[v] = edge used to reach v in this BFS
            via[s] = -2
            q = deque([s])
            while q and via[t] == -1:
                u = q.popleft()
                for e in self._edges(u):
                    if self.cap[e] > 0 and via[self.to[e]] == -1:
                        via[self.to[e]] = e
                        q.append(self.to[e])
            if via[t] == -1:
                return total                        # no path with room: the flow is maximum
            path = []
            v = t
            while v != s:
                path.append(via[v])
                v = self.to[via[v] ^ 1]
            push = min(self.cap[e] for e in path)
            for e in path:
                self.cap[e] -= push                 # less room forward
                self.cap[e ^ 1] += push             # more room to undo it later
            total += push

    def source_side(self, s: int) -> list[bool]:
        """After max_flow: nodes reachable from s in the residual graph (one side of a minimum cut)."""
        seen = [False] * self.n
        seen[s] = True
        q = deque([s])
        while q:
            u = q.popleft()
            for e in self._edges(u):
                if self.cap[e] > 0 and not seen[self.to[e]]:
                    seen[self.to[e]] = True
                    q.append(self.to[e])
        return seen


def run(n: int, edges: Sequence[tuple[int, int, int]], s: int, t: int) -> int:
    f = EdmondsKarp(n)
    for u, v, c in edges:
        f.add_edge(u, v, c)
    flow = f.max_flow(s, t)
    side = f.source_side(s)
    cut = sum(c for u, v, c in edges if side[u] and not side[v])
    assert cut == flow, "max-flow min-cut theorem"
    assert side[s] and not side[t]
    return flow


def brute_min_cut(n: int, edges: Sequence[tuple[int, int, int]], s: int, t: int) -> int:
    """The cheapest cut over every split with s on one side and t on the other."""
    return min(sum(c for u, v, c in edges if mask >> u & 1 and not mask >> v & 1)
               for mask in range(1 << n) if mask >> s & 1 and not mask >> t & 1)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The page's two networks: s=0, a=1, b=2, c=3, d=4, t=5.
    assert run(6, [(0, 1, 6), (0, 2, 7), (1, 3, 4), (1, 2, 2), (2, 4, 6), (3, 5, 5), (4, 3, 3), (4, 5, 4)], 0, 5) == 9
    assert run(6, [(0, 1, 1), (0, 2, 1), (1, 4, 1), (1, 3, 1), (2, 4, 1), (3, 5, 1), (4, 5, 1)], 0, 5) == 2
    # The textbook network from CLRS: maximum flow 23.
    assert run(6, [(0, 1, 16), (0, 2, 13), (1, 3, 12), (2, 1, 4), (2, 4, 14), (3, 2, 9), (3, 5, 20),
                   (4, 3, 7), (4, 5, 4)], 0, 5) == 23
    # No path at all.
    assert run(3, [(1, 0, 5)], 0, 2) == 0

    rnd = random.Random(37)
    for _ in range(300):
        n, m = 2 + rnd.randrange(7), rnd.randrange(16)
        edges = [(rnd.randrange(n), rnd.randrange(n), rnd.randrange(10)) for _ in range(m)]
        assert run(n, edges, 0, n - 1) == brute_min_cut(n, edges, 0, n - 1)
    print("EdmondsKarp: all checks passed")
