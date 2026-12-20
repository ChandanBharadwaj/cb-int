"""LeetCode 1882. Process Tasks Using Servers: two heaps, free by (weight, index), busy by free time.

Mirrors code/48-scheduling-allocation/ProcessTasksUsingServers.java and page 48 #problems.
Python difference: heapq orders tuples lexicographically, so the Java comparators become
(weight, index) and (free_at, weight, index) tuples.
"""
from __future__ import annotations

import heapq
import random


def assign_tasks(servers: list[int], tasks: list[int]) -> list[int]:
    free = [(w, i) for i, w in enumerate(servers)]
    heapq.heapify(free)
    busy: list[tuple[int, int, int]] = []                     # (time it becomes free, weight, server)
    ans = []
    time = 0
    for j, d in enumerate(tasks):
        time = max(time, j)                                   # task j arrives at second j
        if not free:
            time = max(time, busy[0][0])                      # nobody free: wait for the first
        while busy and busy[0][0] <= time:
            _, w, i = heapq.heappop(busy)
            heapq.heappush(free, (w, i))
        w, s = heapq.heappop(free)
        ans.append(s)
        heapq.heappush(busy, (time + d, w, s))
    return ans


def brute(servers: list[int], tasks: list[int]) -> list[int]:
    """Second-by-second simulation."""
    free_at = [0] * len(servers)
    ans = []
    time = 0
    for j, d in enumerate(tasks):
        time = max(time, j)
        while True:
            pick = -1
            for i in range(len(servers)):
                if free_at[i] <= time and (pick < 0 or servers[i] < servers[pick]):
                    pick = i
            if pick >= 0:
                ans.append(pick)
                free_at[pick] = time + d
                break
            time += 1
    return ans


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert assign_tasks([3, 3, 2], [1, 2, 3, 2, 1, 2]) == [2, 2, 0, 2, 1, 2]
    assert assign_tasks([5, 1, 4, 3, 2], [2, 1, 2, 4, 5, 2, 1]) == [1, 4, 1, 4, 1, 3, 2]
    rnd = random.Random(1882)
    for trial in range(2000):
        s = [1 + rnd.randrange(4) for _ in range(1 + rnd.randrange(4))]
        t = [1 + rnd.randrange(6) for _ in range(1 + rnd.randrange(10))]
        assert assign_tasks(s, t) == brute(s, t), (s, t)
    print("ProcessTasksUsingServers: OK (examples and 2000 random cases match a second-by-second simulation)")
