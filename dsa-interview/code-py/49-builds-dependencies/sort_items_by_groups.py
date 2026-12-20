"""LeetCode 1203. Sort Items by Groups Respecting Dependencies: two topological sorts.

Mirrors code/49-builds-dependencies/SortItemsByGroups.java and page 49 #problems.
Like a build that orders modules first and then the tasks inside each module: one sort over
groups (an edge for every cross-group dependency), one over items. Items without a group get a
fresh group of their own. Returns [] when there is a cycle. Python difference:
itertools.permutations drives the brute force instead of an in-place swap recursion.
"""
from __future__ import annotations

import itertools
import random
from collections import deque


def topo(nxt: list[list[int]], indeg: list[int]) -> list[int] | None:
    """Kahn's algorithm: None if some node never reaches in-degree 0 (a cycle)."""
    deg = list(indeg)
    q = deque(v for v in range(len(deg)) if deg[v] == 0)
    order = []
    while q:
        v = q.popleft()
        order.append(v)
        for w in nxt[v]:
            deg[w] -= 1
            if deg[w] == 0:
                q.append(w)
    return order if len(order) == len(deg) else None


def sort_items(n: int, m: int, group: list[int], before_items: list[list[int]]) -> list[int]:
    g = list(group)
    groups = m
    for i in range(n):
        if g[i] == -1:                                      # a lone item is its own group
            g[i] = groups
            groups += 1
    item_next: list[list[int]] = [[] for _ in range(n)]
    group_next: list[list[int]] = [[] for _ in range(groups)]
    item_in, group_in = [0] * n, [0] * groups
    for i in range(n):
        for b in before_items[i]:
            item_next[b].append(i)
            item_in[i] += 1
            if g[b] != g[i]:
                group_next[g[b]].append(g[i])
                group_in[g[i]] += 1
    item_order, group_order = topo(item_next, item_in), topo(group_next, group_in)
    if item_order is None or group_order is None:
        return []
    in_group: list[list[int]] = [[] for _ in range(groups)]
    for i in item_order:
        in_group[g[i]].append(i)                            # keeps the item order inside a group
    return [i for gr in group_order for i in in_group[gr]]


def valid(n: int, group: list[int], before: list[list[int]], out: list[int]) -> bool:
    if len(out) != n or sorted(out) != list(range(n)):
        return False
    at = {item: p for p, item in enumerate(out)}
    if any(at[b] > at[i] for i in range(n) for b in before[i]):
        return False
    for p in range(n):                                      # each real group is one contiguous run
        for q in range(p + 1, n):
            if group[out[p]] != -1 and group[out[p]] == group[out[q]]:
                if any(group[out[r]] != group[out[p]] for r in range(p + 1, q)):
                    return False
    return True


def any_valid(n: int, group: list[int], before: list[list[int]]) -> bool:
    """Brute force for tiny n: does any valid order exist?"""
    return any(valid(n, group, before, list(p)) for p in itertools.permutations(range(n)))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    g1 = [-1, -1, 1, 0, 0, 1, 0, -1]
    b1 = [[], [6], [5], [6], [3, 6], [], [], []]
    assert valid(8, g1, b1, sort_items(8, 2, g1, b1))
    b2 = [[], [6], [5], [6], [3], [], [4], []]
    assert sort_items(8, 2, g1, b2) == []                   # 3 -> 4 -> 6 -> 3 inside group 0

    rnd = random.Random(1203)
    for trial in range(1500):
        n, m = 1 + rnd.randrange(6), 1 + rnd.randrange(3)
        g = [rnd.randrange(m + 1) - 1 for _ in range(n)]
        b = [[j for j in range(n) if j != i and rnd.randrange(5) == 0] for i in range(n)]
        out = sort_items(n, m, g, b)
        if out == []:
            assert not any_valid(n, g, b), f"trial {trial}"
        else:
            assert valid(n, g, b, out), f"trial {trial}"
    print("SortItemsByGroups: OK (examples and 1500 random cases checked against brute force)")
