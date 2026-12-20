"""LeetCode 1834. Single-Threaded CPU: non-preemptive shortest-job-first with a heap, ties by index.

Mirrors code/48-scheduling-allocation/SingleThreadedCpu.java and page 48 #problems.
Python difference: the heap holds (processing time, index) tuples, which is exactly the
Java comparator's order.
"""
from __future__ import annotations

import heapq
import random


def get_order(tasks: list[list[int]]) -> list[int]:
    n = len(tasks)
    by_time = sorted(range(n), key=lambda i: tasks[i][0])
    ready: list[tuple[int, int]] = []
    order = []
    time = nxt = 0
    while len(order) < n:
        if not ready and time < tasks[by_time[nxt]][0]:
            time = tasks[by_time[nxt]][0]                     # CPU idle: jump ahead
        while nxt < n and tasks[by_time[nxt]][0] <= time:
            i = by_time[nxt]
            heapq.heappush(ready, (tasks[i][1], i))
            nxt += 1
        d, t = heapq.heappop(ready)
        order.append(t)
        time += d
    return order


def brute(tasks: list[list[int]]) -> list[int]:
    """O(n^2): scan everything at every pick."""
    n = len(tasks)
    used = [False] * n
    order: list[int] = []
    time = 0
    while len(order) < n:
        pick = -1
        for i in range(n):
            if not used[i] and tasks[i][0] <= time and (pick < 0 or tasks[i][1] < tasks[pick][1]):
                pick = i
        if pick < 0:                                          # idle: move to the earliest arrival
            time = min(tasks[i][0] for i in range(n) if not used[i])
            continue
        used[pick] = True
        order.append(pick)
        time += tasks[pick][1]
    return order


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert get_order([[1, 2], [2, 4], [3, 2], [4, 1]]) == [0, 2, 3, 1]
    assert get_order([[7, 10], [7, 12], [7, 5], [7, 4], [7, 2]]) == [4, 3, 2, 0, 1]
    rnd = random.Random(1834)
    for trial in range(2000):
        t = [[1 + rnd.randrange(15), 1 + rnd.randrange(6)] for _ in range(1 + rnd.randrange(9))]
        assert get_order(t) == brute(t), t
    print("SingleThreadedCpu: OK (examples and 2000 random cases match the O(n^2) scan)")
