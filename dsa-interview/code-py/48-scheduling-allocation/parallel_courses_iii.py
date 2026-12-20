"""LeetCode 2050. Parallel Courses III: with unlimited workers, the finish time is the critical path.

Mirrors code/48-scheduling-allocation/ParallelCoursesIII.java and page 48 #problems.
Kahn's topological order carries the earliest finish of each course. Python difference: the
brute force memoises nothing, like the Java, so it stays a plain recursive definition.
"""
from __future__ import annotations

import random
from collections import deque


def minimum_time(n: int, relations: list[list[int]], time: list[int]) -> int:
    nxt: list[list[int]] = [[] for _ in range(n)]
    indeg, finish = [0] * n, [0] * n
    for a, b in relations:
        nxt[a - 1].append(b - 1)
        indeg[b - 1] += 1
    q = deque()
    for i in range(n):
        if indeg[i] == 0:
            q.append(i)
            finish[i] = time[i]
    best = 0
    while q:
        v = q.popleft()
        best = max(best, finish[v])
        for w in nxt[v]:
            finish[w] = max(finish[w], finish[v] + time[w])   # w can start when its last input is done
            indeg[w] -= 1
            if indeg[w] == 0:
                q.append(w)
    return best


def brute(n: int, rel: list[list[int]], time: list[int]) -> int:
    """Longest path ending at each node, by plain recursion."""
    def longest_ending_at(v: int) -> int:
        return max((longest_ending_at(a - 1) for a, b in rel if b - 1 == v), default=0) + time[v]
    return max(longest_ending_at(v) for v in range(n))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert minimum_time(3, [[1, 3], [2, 3]], [3, 2, 5]) == 8
    assert minimum_time(5, [[1, 5], [2, 5], [3, 5], [3, 4], [4, 5]], [1, 2, 3, 4, 5]) == 12
    rnd = random.Random(2050)
    for trial in range(2000):
        n = 1 + rnd.randrange(9)
        rel = [[a, b] for a in range(1, n + 1) for b in range(a + 1, n + 1) if rnd.randrange(3) == 0]
        t = [1 + rnd.randrange(9) for _ in range(n)]
        assert minimum_time(n, rel, t) == brute(n, rel, t)
    print("ParallelCoursesIII: OK (examples and 2000 random DAGs match the recursive longest path)")
