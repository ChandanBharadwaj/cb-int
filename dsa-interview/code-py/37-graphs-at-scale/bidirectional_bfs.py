"""Bidirectional BFS: grow the smaller frontier one full layer at a time until the searches touch.

Mirrors code/37-graphs-at-scale/BidirectionalBfs.java and page 37 #routing.
Python difference: frontiers and distance tables are plain lists; the 1000 x 1000 grid
(a million adjacency lists) takes about 2 s and a few hundred MB in CPython.
"""
from __future__ import annotations

import random
from collections import deque
from collections.abc import Sequence

Adj = Sequence[Sequence[int]]


def search(adj: Adj, s: int, t: int) -> tuple[int, int]:
    """(distance, nodes visited); distance is -1 if t cannot be reached."""
    if s == t:
        return 0, 1
    n = len(adj)
    dist_s, dist_t = [-1] * n, [-1] * n
    dist_s[s] = dist_t[t] = 0
    front_s, front_t = [s], [t]
    visited = 2
    while front_s and front_t:
        from_s = len(front_s) <= len(front_t)                 # grow the cheaper side
        mine, other = (dist_s, dist_t) if from_s else (dist_t, dist_s)
        nxt: list[int] = []
        best = None
        for u in (front_s if from_s else front_t):
            for v in adj[u]:
                if mine[v] >= 0:
                    continue
                mine[v] = mine[u] + 1
                if other[v] >= 0:                             # the searches touch at v
                    total = mine[v] + other[v]
                    best = total if best is None else min(best, total)
                else:
                    nxt.append(v)
                    visited += 1
        # Finish the whole layer before answering: a later node in it may give a shorter total.
        if best is not None:
            return best, visited
        if from_s:
            front_s = nxt
        else:
            front_t = nxt
    return -1, visited


def plain_bfs(adj: Adj, s: int, t: int) -> tuple[int, int]:
    dist = [-1] * len(adj)
    dist[s] = 0
    q = deque([s])
    visited = 1
    while q:
        u = q.popleft()
        if u == t:
            return dist[u], visited
        for v in adj[u]:
            if dist[v] < 0:
                dist[v] = dist[u] + 1
                q.append(v)
                visited += 1
    return -1, visited


def undirected(n: int, edges: Sequence[tuple[int, int]]) -> list[list[int]]:
    adj: list[list[int]] = [[] for _ in range(n)]
    for a, b in edges:
        adj[a].append(b)
        adj[b].append(a)
    return adj


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # Random graphs: same distance as plain BFS, including "unreachable".
    rnd = random.Random(37)
    for trial in range(2000):
        n = 2 + rnd.randrange(40)
        m = rnd.randrange(3 * n)
        adj = undirected(n, [(rnd.randrange(n), rnd.randrange(n)) for _ in range(m)])
        s, t = rnd.randrange(n), rnd.randrange(n)
        assert search(adj, s, t)[0] == plain_bfs(adj, s, t)[0], f"trial {trial}"

    # A 1000 x 1000 grid, corner to corner region: far fewer nodes visited.
    W = 1000
    grid = [(r * W + c, r * W + c + 1) for r in range(W) for c in range(W - 1)]
    grid += [(r * W + c, (r + 1) * W + c) for r in range(W - 1) for c in range(W)]
    adj = undirected(W * W, grid)
    s, t = 500 * W + 200, 500 * W + 800                   # 600 steps apart on the same row
    two, one = search(adj, s, t), plain_bfs(adj, s, t)
    assert two[0] == 600 and one[0] == 600
    assert two[1] * 1.5 < one[1], f"{two[1]} vs {one[1]}"
    print(f"BidirectionalBfs: all checks passed (grid: {two[1]:,} nodes visited vs {one[1]:,} one-way)")
