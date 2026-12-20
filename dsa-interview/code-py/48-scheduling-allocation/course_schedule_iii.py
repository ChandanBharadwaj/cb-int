"""LeetCode 630. Course Schedule III: earliest deadline first, drop the longest when over.

Mirrors code/48-scheduling-allocation/CourseScheduleIII.java and page 48 #problems.
Take courses in deadline order (EDF); when the running total passes the current deadline,
drop the longest course taken so far (a max-heap). Checked against all subsets. Python
difference: heapq is a min-heap, so durations are stored negated.
"""
from __future__ import annotations

import heapq
import random


def schedule_course(courses: list[list[int]]) -> int:
    taken: list[int] = []                                   # negated durations: a max-heap
    total = 0
    for duration, deadline in sorted(courses, key=lambda c: c[1]):   # earliest deadline first
        heapq.heappush(taken, -duration)
        total += duration
        if total > deadline:
            total += heapq.heappop(taken)                   # over the deadline: drop the longest
    return len(taken)


def brute(courses: list[list[int]]) -> int:
    """A set of courses is doable iff taking them in deadline order meets every deadline."""
    c = sorted(courses, key=lambda x: x[1])
    best = 0
    for mask in range(1 << len(c)):
        t, ok = 0, True
        for i, (d, dl) in enumerate(c):
            if mask >> i & 1:
                t += d
                if t > dl:
                    ok = False
                    break
        if ok:
            best = max(best, mask.bit_count())
    return best


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert schedule_course([[100, 200], [200, 1300], [1000, 1250], [2000, 3200]]) == 3
    assert schedule_course([[1, 2]]) == 1
    assert schedule_course([[3, 2], [4, 3]]) == 0
    rnd = random.Random(630)
    for trial in range(3000):
        c = [[1 + rnd.randrange(8), 1 + rnd.randrange(25)] for _ in range(1 + rnd.randrange(10))]
        assert schedule_course(c) == brute(c), c
    print("CourseScheduleIII: OK (examples and 3000 random cases match the subset search)")
