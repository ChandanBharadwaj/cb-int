"""LeetCode 2392. Build a Matrix With Conditions: two independent topological sorts.

Mirrors code/49-builds-dependencies/BuildMatrix.java and page 49 #problems.
Row conditions and column conditions are two dependency graphs over 1..k. A topological order
of each gives every number its row and its column; a cycle in either means no answer.
Python differences: Kahn's algorithm with a deque; the independent cycle check uses DFS
colouring, like the Java. graphlib.TopologicalSorter would raise graphlib.CycleError instead.
"""
from __future__ import annotations

import random
from collections import deque


def order(k: int, conds: list[tuple[int, int]]) -> list[int] | None:
    """position[v] for v in 1..k from Kahn's algorithm, or None on a cycle."""
    nxt: list[list[int]] = [[] for _ in range(k + 1)]
    indeg = [0] * (k + 1)
    for a, b in conds:
        nxt[a].append(b)
        indeg[b] += 1
    q = deque(v for v in range(1, k + 1) if indeg[v] == 0)
    pos = [0] * (k + 1)
    p = 0
    while q:
        v = q.popleft()
        pos[v] = p
        p += 1
        for w in nxt[v]:
            indeg[w] -= 1
            if indeg[w] == 0:
                q.append(w)
    return pos if p == k else None


def build_matrix(k: int, row_conditions: list[tuple[int, int]], col_conditions: list[tuple[int, int]]) -> list[list[int]]:
    row, col = order(k, row_conditions), order(k, col_conditions)
    if row is None or col is None:
        return []
    m = [[0] * k for _ in range(k)]
    for v in range(1, k + 1):
        m[row[v]][col[v]] = v
    return m


def valid(k: int, rc: list[tuple[int, int]], cc: list[tuple[int, int]], m: list[list[int]]) -> bool:
    r, c = [0] * (k + 1), [0] * (k + 1)
    seen = 0
    for i in range(k):
        for j in range(k):
            if m[i][j]:
                r[m[i][j]], c[m[i][j]] = i, j
                seen += 1
    return seen == k and all(r[a] < r[b] for a, b in rc) and all(c[a] < c[b] for a, b in cc)


def dfs_cycle(k: int, conds: list[tuple[int, int]]) -> bool:
    """Brute-force cycle check by DFS colouring, independent of Kahn's algorithm."""
    colour = [0] * (k + 1)

    def visit(v: int) -> bool:
        colour[v] = 1
        for a, b in conds:
            if a == v:
                if colour[b] == 1 or (colour[b] == 0 and visit(b)):
                    return True
        colour[v] = 2
        return False

    return any(colour[v] == 0 and visit(v) for v in range(1, k + 1))


def rand(rnd: random.Random, k: int) -> list[tuple[int, int]]:
    out = []
    for _ in range(rnd.randrange(k + 2)):
        a, c = 1 + rnd.randrange(k), 1 + rnd.randrange(k)
        if a == c:
            c = a % k + 1
        out.append((a, c))
    return out


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    rc, cc = [(1, 2), (3, 2)], [(2, 1), (3, 2)]
    assert valid(3, rc, cc, build_matrix(3, rc, cc))
    assert build_matrix(3, [(1, 2), (2, 3), (3, 1), (2, 3)], [(2, 1)]) == []

    rnd = random.Random(2392)
    for trial in range(3000):
        k = 2 + rnd.randrange(6)
        r, c = rand(rnd, k), rand(rnd, k)
        m = build_matrix(k, r, c)
        impossible = dfs_cycle(k, r) or dfs_cycle(k, c)
        assert (m == []) == impossible, f"trial {trial}"
        if not impossible:
            assert valid(k, r, c, m)
    print("BuildMatrix: OK (examples and 3000 random condition sets)")
