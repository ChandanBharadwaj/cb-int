"""Tarjan's strongly connected components without recursion, plus 2-SAT on top of it.

Mirrors code/37-graphs-at-scale/TarjanScc.java and page 37 #scc.
Python differences: iterative for the same reason as the Java (CPython's default recursion
limit is 1,000 frames); Python lists serve as both stacks. Component ids come out in
reverse topological order.
"""
from __future__ import annotations

import random
from collections.abc import Sequence


def components(adj: Sequence[Sequence[int]]) -> list[int]:
    """comp[v] = component id of v. O(V + E)."""
    n = len(adj)
    disc, low, comp, next_edge = [0] * n, [0] * n, [0] * n, [0] * n
    on_stack = [False] * n
    stack: list[int] = []                        # Tarjan's stack
    time = comps = 0
    for root in range(n):
        if disc[root]:
            continue
        time += 1
        disc[root] = low[root] = time
        stack.append(root)
        on_stack[root] = True
        call = [root]                            # the DFS "call stack"
        while call:
            v = call[-1]
            if next_edge[v] < len(adj[v]):       # v still has arrows to look at
                w = adj[v][next_edge[v]]
                next_edge[v] += 1
                if disc[w] == 0:                 # tree edge: "recurse" into w
                    time += 1
                    disc[w] = low[w] = time
                    stack.append(w)
                    on_stack[w] = True
                    call.append(w)
                elif on_stack[w]:                # arrow back into the open group
                    low[v] = min(low[v], disc[w])
            else:                                # v is finished: "return" to its parent
                call.pop()
                if call:
                    p = call[-1]
                    low[p] = min(low[p], low[v])
                if low[v] == disc[v]:            # v is the first node of its component
                    while True:
                        w = stack.pop()
                        on_stack[w] = False
                        comp[w] = comps
                        if w == v:
                            break
                    comps += 1
    return comp


def two_sat(n_vars: int, clauses: Sequence[tuple[int, int]]) -> list[bool] | None:
    """Literal 2i = x_i, 2i+1 = not x_i. Each clause (a, b) means (a or b). None if unsatisfiable."""
    adj: list[list[int]] = [[] for _ in range(2 * n_vars)]
    for a, b in clauses:                         # (a or b) == (not a -> b) and (not b -> a)
        adj[a ^ 1].append(b)
        adj[b ^ 1].append(a)
    comp = components(adj)
    value = []
    for i in range(n_vars):
        if comp[2 * i] == comp[2 * i + 1]:
            return None                          # x implies not x and back: contradiction
        value.append(comp[2 * i] < comp[2 * i + 1])   # the literal later in topological order wins
    return value


def count(comp: Sequence[int]) -> int:
    return max(comp, default=-1) + 1


def satisfies(clauses: Sequence[tuple[int, int]], mask: int) -> bool:
    def lit(l: int) -> bool:
        x = bool(mask >> (l // 2) & 1)
        return x if l % 2 == 0 else not x
    return all(lit(a) or lit(b) for a, b in clauses)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The page's "build graph": A..H = 0..7. Components {A,B,C} {D} {E,F} {G,H}.
    g = [[1, 4], [2, 5], [0, 3], [7], [5], [4, 6], [7], [6]]
    c = components(g)
    assert count(c) == 4
    assert c[0] == c[1] == c[2] and c[4] == c[5] and c[6] == c[7] and c[3] != c[7]
    for u, outs in enumerate(g):
        for v in outs:
            assert c[u] >= c[v], "ids must be in reverse topological order"

    assert count(components([[1], [2], []])) == 3

    # A cycle of one million nodes: one component, and no RecursionError.
    n = 1_000_000
    assert count(components([[(i + 1) % n] for i in range(n)])) == 1

    # 2-SAT against brute force on random formulas.
    rnd = random.Random(37)
    for _ in range(500):
        n_vars, m = 1 + rnd.randrange(5), 1 + rnd.randrange(8)
        cl = [(rnd.randrange(2 * n_vars), rnd.randrange(2 * n_vars)) for _ in range(m)]
        brute = any(satisfies(cl, mask) for mask in range(1 << n_vars))
        got = two_sat(n_vars, cl)
        assert (got is not None) == brute
        if got is not None:
            assert satisfies(cl, sum(1 << i for i, x in enumerate(got) if x))
    print("TarjanScc: all checks passed")
