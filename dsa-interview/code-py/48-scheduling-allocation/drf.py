"""Fair sharing: max-min "water filling" for one resource, Dominant Resource Fairness for several.

Mirrors code/48-scheduling-allocation/Drf.java and page 48 #fair.
DRF (Ghodsi et al., NSDI 2011) repeatedly gives one task to the user with the smallest
dominant share whose task still fits. Python differences: none of substance; floats are the
same IEEE doubles, and sorted() with a key replaces the boxed-index comparator sort.
"""
from __future__ import annotations

import math
import random


def max_min(capacity: float, demand: list[float]) -> list[float]:
    """Nobody gets more than asked; the smallest demands are met first."""
    n = len(demand)
    give = [0.0] * n
    left = capacity
    for k, i in enumerate(sorted(range(n), key=lambda i: demand[i])):
        equal = left / (n - k)                     # an equal split of what is left among those still waiting
        give[i] = min(demand[i], equal)
        left -= give[i]
    return give


def dominant_share(tasks: int, per_task: list[float], capacity: list[float]) -> float:
    return max(tasks * per_task[r] / capacity[r] for r in range(len(capacity)))


def drf(capacity: list[float], per_task: list[list[float]]) -> list[int]:
    """DRF progressive filling. Returns tasks per user."""
    users, res = len(per_task), len(capacity)
    tasks, used, blocked = [0] * users, [0.0] * res, [False] * users
    while True:
        pick, lowest = -1, math.inf
        for u in range(users):
            if blocked[u]:
                continue
            dom = dominant_share(tasks[u], per_task[u], capacity)
            if dom < lowest:
                lowest, pick = dom, u
        if pick < 0:
            return tasks
        if any(used[r] + per_task[pick][r] > capacity[r] + 1e-9 for r in range(res)):
            blocked[pick] = True                   # this user's next task fits nowhere: skip it from now on
            continue
        for r in range(res):
            used[r] += per_task[pick][r]
        tasks[pick] += 1


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # Max-min: 10 units, demands 2, 2.6, 4, 5 -> 2, 2.6, 2.7, 2.7.
    g = max_min(10, [2, 2.6, 4, 5])
    assert all(abs(x - y) < 1e-9 for x, y in zip(g, [2, 2.6, 2.7, 2.7]))

    # The DRF paper's example: 9 CPUs and 18 GB; A needs <1 CPU, 4 GB> per task, B needs <3 CPU, 1 GB>.
    t = drf([9, 18], [[1, 4], [3, 1]])
    assert t == [3, 2], t                          # A: 3 CPU 12 GB (2/3 of memory); B: 6 CPU 2 GB (2/3 of CPU)

    rnd = random.Random(48)
    for trial in range(500):
        # max-min: total given = min(capacity, total demand); no one below their demand gets less than anyone else
        n = 1 + rnd.randrange(6)
        d = [float(1 + rnd.randrange(9)) for _ in range(n)]
        cap = float(1 + rnd.randrange(30))
        m = max_min(cap, d)
        assert all(m[i] <= d[i] + 1e-9 for i in range(n))
        assert abs(sum(m) - min(cap, sum(d))) < 1e-9, "max-min must hand out everything it can"
        for i in range(n):
            if m[i] < d[i] - 1e-9:
                assert all(m[j] <= m[i] + 1e-9 for j in range(n)), "an unsatisfied user got less than another"

        # DRF: the allocation fits, and it stops only when no user's next task fits (Pareto efficient).
        users = 2 + rnd.randrange(2)
        capacity = [float(4 + rnd.randrange(13)), float(8 + rnd.randrange(25))]
        per = [[float(1 + rnd.randrange(4)), float(1 + rnd.randrange(6))] for _ in range(users)]
        a = drf(capacity, per)
        used = [sum(a[u] * per[u][r] for u in range(users)) for r in range(2)]
        assert used[0] <= capacity[0] + 1e-9 and used[1] <= capacity[1] + 1e-9, "DRF overallocated"
        for u in range(users):                     # Pareto: no user can get one more task
            fits = used[0] + per[u][0] <= capacity[0] + 1e-9 and used[1] + per[u][1] <= capacity[1] + 1e-9
            assert not fits, "DRF stopped while a task still fits"
        # Note: with whole tasks, the paper's "at least an equal split" guarantee holds only approximately
        # (6 CPU, 21 GB, A <2,2>, B <1,2> gives B 2 tasks where a third of the cluster would give it 3).
    print("Drf: OK (max-min water filling and DRF on the paper's example and 500 random cases)")
