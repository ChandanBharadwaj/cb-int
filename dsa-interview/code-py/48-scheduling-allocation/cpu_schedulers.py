"""Single-CPU scheduling policies simulated one tick at a time: FCFS, SJF, SRPT, RR, priority, MLFQ.

Mirrors code/48-scheduling-allocation/CpuSchedulers.java and page 48 #cpu.
FCFS and SJF never preempt; SRPT, RR, priority (with aging) and MLFQ can switch jobs at any
tick. The checks compare SRPT and SJF with a brute force over every non-preemptive order.
Python differences: Java's comparators become key tuples for min() (smaller key wins; the
running job wins a tie through the `j != running` element); itertools.permutations replaces
the hand-written nextPermutation; deque.remove plays Deque.remove(Object).
"""
from __future__ import annotations

import itertools
import random
from collections import deque
from enum import Enum, auto
from typing import NamedTuple


class Job(NamedTuple):
    arrival: int
    burst: int
    priority: int             # smaller number = more important


class Result(NamedTuple):
    gantt: list[int]          # gantt[t] = job index, or -1 when idle
    finish: list[int]
    first_run: list[int]


class Policy(Enum):
    FCFS = auto()
    SJF = auto()
    SRPT = auto()
    RR = auto()
    PRIORITY = auto()
    MLFQ = auto()


def run(jobs: list[Job], p: Policy, quantum: int, aging_every: int) -> Result:
    n = len(jobs)
    done = t = slice_ = 0
    cur = -1
    left = [j.burst for j in jobs]
    finish, first, level, waited = [0] * n, [-1] * n, [0] * n, [0] * n
    ready: deque[int] = deque()                              # FIFO order of arrival / requeue
    mlfq: list[deque[int]] = [deque(), deque(), deque()]
    mlfq_quantum = (1, 2, 4)
    gantt: list[int] = []
    while done < n:
        for i in range(n):
            if jobs[i].arrival == t:
                ready.append(i)
                mlfq[0].append(i)
        if p is Policy.MLFQ and t > 0 and t % 20 == 0:       # priority boost: everyone back to the top
            everyone = [j for q in mlfq for j in q]
            for q in mlfq:
                q.clear()
            for j in everyone:
                level[j] = 0
                mlfq[0].append(j)
            slice_ = 0
        running = cur
        if p is Policy.FCFS:
            pick = cur if cur >= 0 else (ready[0] if ready else -1)
        elif p is Policy.SJF:
            pick = cur if cur >= 0 else min(ready, key=lambda j: (jobs[j].burst, j), default=-1)
        elif p is Policy.SRPT:
            pick = min(ready, key=lambda j: (left[j], j != running, j), default=-1)
        elif p is Policy.PRIORITY:
            def effective(j: int) -> int:
                return jobs[j].priority - (waited[j] // aging_every if aging_every > 0 else 0)
            pick = min(ready, key=lambda j: (effective(j), j != running, j), default=-1)
        elif p is Policy.RR:
            if cur >= 0 and slice_ < quantum:
                pick = cur
            else:
                if cur >= 0:                                 # slice used up: to the back
                    ready.remove(cur)
                    ready.append(cur)
                slice_ = 0
                pick = ready[0] if ready else -1
        else:                                                # MLFQ
            pick = next((q[0] for q in mlfq if q), -1)
            if pick != cur:
                slice_ = 0                                   # a higher queue preempted, or cur left
        if pick != cur and p not in (Policy.MLFQ, Policy.RR):
            slice_ = 0
        if pick < 0:
            gantt.append(-1)
            t += 1
            continue
        cur = pick
        if first[cur] < 0:
            first[cur] = t
        for j in ready:
            if j != cur:
                waited[j] += 1
        waited[cur] = 0
        gantt.append(cur)
        left[cur] -= 1
        slice_ += 1
        t += 1
        if left[cur] == 0:
            finish[cur] = t
            done += 1
            ready.remove(cur)
            mlfq[level[cur]].remove(cur)
            cur, slice_ = -1, 0
        elif p is Policy.MLFQ and slice_ == mlfq_quantum[level[cur]]:
            mlfq[level[cur]].remove(cur)
            level[cur] = min(2, level[cur] + 1)              # used its whole quantum: move down
            mlfq[level[cur]].append(cur)
            cur, slice_ = -1, 0
    return Result(gantt, finish, first)


def metrics(jobs: list[Job], r: Result) -> tuple[float, float, float]:
    """Average waiting (turnaround minus burst), response (first run minus arrival), turnaround."""
    n = len(jobs)
    turn = [r.finish[i] - j.arrival for i, j in enumerate(jobs)]
    wait = sum(turn[i] - j.burst for i, j in enumerate(jobs))
    resp = sum(r.first_run[i] - j.arrival for i, j in enumerate(jobs))
    return wait / n, resp / n, sum(turn) / n


def best_non_preemptive(jobs: list[Job]) -> int:
    """Smallest total turnaround over every non-preemptive order (brute force, n! orders)."""
    best = None
    for order in itertools.permutations(range(len(jobs))):
        t = total = 0
        for i in order:
            t = max(t, jobs[i].arrival) + jobs[i].burst
            total += t - jobs[i].arrival
        best = total if best is None else min(best, total)
    return best


def total_turnaround(jobs: list[Job], r: Result) -> int:
    return sum(r.finish[i] - j.arrival for i, j in enumerate(jobs))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The page's default example: a long job first, then short ones.
    demo = [Job(0, 8, 3), Job(1, 4, 1), Job(2, 2, 2), Job(3, 1, 1), Job(6, 3, 2)]
    fcfs, srpt = run(demo, Policy.FCFS, 2, 0), run(demo, Policy.SRPT, 2, 0)
    assert fcfs.finish == [8, 12, 14, 15, 18], fcfs.finish
    assert metrics(demo, srpt)[2] < metrics(demo, fcfs)[2], "SRPT must beat FCFS here"

    rnd = random.Random(48)
    for trial in range(400):
        n = 2 + rnd.randrange(5)
        jobs = [Job(rnd.randrange(8), 1 + rnd.randrange(7), 1 + rnd.randrange(3)) for _ in range(n)]
        work = sum(j.burst for j in jobs)
        for p in Policy:
            r = run(jobs, p, 1 + rnd.randrange(3), rnd.randrange(2) * 4)
            ticks = [0] * n
            for g in r.gantt:
                if g >= 0:
                    ticks[g] += 1
            for i in range(n):
                assert ticks[i] == jobs[i].burst, f"{p}: job ran for the wrong number of ticks"
                assert r.first_run[i] >= jobs[i].arrival, f"{p}: job ran before it arrived"
            for t, g in enumerate(r.gantt):                  # never idle while some job is waiting
                if g < 0:
                    assert not any(jobs[i].arrival <= t < r.finish[i] for i in range(n)), f"{p}: idle with work waiting"
            assert len(r.gantt) >= work
        # SRPT is optimal for total turnaround among all schedules, so it beats every non-preemptive order.
        opt = best_non_preemptive(jobs)
        assert total_turnaround(jobs, run(jobs, Policy.SRPT, 1, 0)) <= opt, "SRPT lost to a non-preemptive order"
        # With every job present at time 0, SJF is the best non-preemptive order.
        at_zero = [Job(0, j.burst, j.priority) for j in jobs]
        assert total_turnaround(at_zero, run(at_zero, Policy.SJF, 1, 0)) == best_non_preemptive(at_zero), "SJF not optimal at time 0"
        # RR with a quantum longer than every job is FCFS.
        assert run(jobs, Policy.RR, 100, 0).gantt == run(jobs, Policy.FCFS, 1, 0).gantt, "RR(big q) != FCFS"
    print("CpuSchedulers: OK (6 policies on 400 random job sets; SRPT and SJF match the brute-force optimum)")
