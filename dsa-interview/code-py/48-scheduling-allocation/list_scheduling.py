"""List scheduling of a task DAG on m identical workers, with "critical path first" priorities.

Mirrors code/48-scheduling-allocation/ListScheduling.java and page 48 #dag.
Whenever a worker is free it takes the ready task with the highest priority. Critical path
first uses each task's bottom level (longest path from the task to the end, itself
included). Graham (1966): any list schedule finishes within W/m + (1 - 1/m) * CP. Python
differences: heapq with key tuples replaces the PriorityQueue comparators;
graphlib.TopologicalSorter (3.9+) is the standard-library topological sort and is used as a
cross-check of the hand-written Kahn's algorithm.
"""
from __future__ import annotations

import graphlib
import heapq
import random
from collections import deque
from enum import Enum, auto


class Rule(Enum):
    CRITICAL_PATH = auto()
    SHORTEST_FIRST = auto()
    INPUT_ORDER = auto()


def reverse_topo(n: int, succ: list[list[int]]) -> list[int]:
    indeg = [0] * n
    for lst in succ:
        for s in lst:
            indeg[s] += 1
    q = deque(i for i in range(n) if indeg[i] == 0)
    order = []
    while q:
        v = q.popleft()
        order.append(v)
        for s in succ[v]:
            indeg[s] -= 1
            if indeg[s] == 0:
                q.append(s)
    if len(order) != n:
        raise ValueError("not a DAG")
    return order[::-1]


def bottom_levels(dur: list[int], succ: list[list[int]]) -> list[int]:
    """Bottom level of every task: duration + longest bottom level among its successors."""
    bl = [0] * len(dur)
    for v in reverse_topo(len(dur), succ):
        bl[v] = dur[v] + max((bl[s] for s in succ[v]), default=0)
    return bl


def schedule(dur: list[int], succ: list[list[int]], m: int, rule: Rule) -> list[int]:
    """Returns start times; the makespan is max(start + dur)."""
    n = len(dur)
    bl = bottom_levels(dur, succ)
    waiting, start = [0] * n, [0] * n
    for lst in succ:
        for s in lst:
            waiting[s] += 1

    def prio(v: int) -> tuple[int, int]:
        if rule is Rule.CRITICAL_PATH:
            return -bl[v], v
        if rule is Rule.SHORTEST_FIRST:
            return dur[v], v
        return v, v

    ready = [(prio(i), i) for i in range(n) if waiting[i] == 0]
    heapq.heapify(ready)
    running: list[tuple[int, int]] = []                      # (finish, task)
    t, free, done = 0, m, 0
    while done < n:
        while free > 0 and ready:                            # fill every free worker
            _, v = heapq.heappop(ready)
            start[v] = t
            free -= 1
            heapq.heappush(running, (t + dur[v], v))
        t = running[0][0]                                    # jump to the next finish
        while running and running[0][0] == t:
            _, v = heapq.heappop(running)
            free += 1
            done += 1
            for s in succ[v]:
                waiting[s] -= 1
                if waiting[s] == 0:
                    heapq.heappush(ready, (prio(s), s))
    return start


def makespan(start: list[int], dur: list[int]) -> int:
    return max(s + d for s, d in zip(start, dur))


def graph(n: int, edges: list[tuple[int, int]]) -> list[list[int]]:
    succ: list[list[int]] = [[] for _ in range(n)]
    for a, b in edges:
        succ[a].append(b)
    return succ


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The page's build DAG: A compile core, B api, C web, D core tests, E integration tests, F lint, G docs, H package.
    dur = [3, 2, 2, 4, 6, 1, 2, 2]
    succ = graph(8, [(0, 1), (0, 2), (0, 3), (1, 4), (2, 4), (3, 7), (4, 7)])
    assert bottom_levels(dur, succ)[0] == 13, "critical path A-B-E-H = 3+2+6+2"
    assert makespan(schedule(dur, succ, 2, Rule.CRITICAL_PATH), dur) == 13
    assert makespan(schedule(dur, succ, 2, Rule.SHORTEST_FIRST), dur) == 14, "starting F and G first delays A"

    rnd = random.Random(48)
    for trial in range(1000):
        n, m = 2 + rnd.randrange(12), 1 + rnd.randrange(4)
        d = [1 + rnd.randrange(9) for _ in range(n)]
        es = [(a, b) for a in range(n) for b in range(a + 1, n) if rnd.randrange(4) == 0]
        g = graph(n, es)
        # graphlib wants predecessors; its order must agree that every edge goes forward
        topo = list(graphlib.TopologicalSorter({b: {a for a, bb in es if bb == b} for b in range(n)}).static_order())
        pos = {v: i for i, v in enumerate(topo)}
        assert all(pos[a] < pos[b] for a, b in es)
        cp, work = max(bottom_levels(d, g)), sum(d)
        for r in Rule:
            st = schedule(d, g, m, r)
            t = makespan(st, d)
            for a, b in es:
                assert st[b] >= st[a] + d[a], "a task started before its input was done"
            for time in range(t):                            # never more than m tasks at once
                assert sum(st[i] <= time < st[i] + d[i] for i in range(n)) <= m, "more than m tasks running"
            assert t >= cp and t * m >= work, "faster than the lower bound"
            assert t <= work / m + (1 - 1 / m) * cp + 1e-9, "Graham's bound broken"
        if m == 1:
            assert makespan(schedule(d, g, 1, Rule.INPUT_ORDER), d) == work
    print("ListScheduling: OK (example: critical path first 13, shortest first 14; Graham's bound on 1000 random DAGs)")
