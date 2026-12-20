"""A discrete-event simulation of an M/M/c queue, checked against Erlang C and Little's law.

Mirrors code/52-connection-pools-backpressure/MmcSimulator.java and page 52 #queues.
Poisson arrivals, exponential service times, c servers, one shared FIFO queue: the model of a
connection pool, where c is the pool size and the service time is how long a request holds a
connection. Events are (time, kind, customer id) tuples in a heapq.
Python differences: random.Random is not java.util.Random, so the runs differ and the test
checks the same bounds with the same tolerances; expovariate replaces the Java -log(1 - u) / rate.
Same run sizes as Java (600,000 customers); it takes a few seconds.
"""
from __future__ import annotations

import heapq
import math
import random
from collections import deque
from typing import NamedTuple


class Result(NamedTuple):
    mean_wait: float
    mean_response: float
    p99_response: float
    time_avg_in_system: float
    throughput: float


def erlang_c(c: int, a: float) -> float:
    """Chance that an arrival must wait, for c servers and offered load a = lambda / mu (a < c)."""
    b = 1.0                                   # Erlang B by its stable recurrence
    for k in range(1, c + 1):
        b = a * b / (k + a * b)
    rho = a / c
    return b / (1 - rho + rho * b)


def mean_wait(c: int, lam: float, mu: float) -> float:
    """Mean time in the queue (excluding service): P(wait) / (c * mu - lambda)."""
    return erlang_c(c, lam / mu) / (c * mu - lam)


def simulate(c: int, lam: float, mu: float, customers: int, seed: int) -> Result:
    rnd = random.Random(seed)
    ARRIVAL, DEPARTURE = 0, 1
    events: list[tuple[float, int, int]] = [(rnd.expovariate(lam), ARRIVAL, 0)]
    queue: deque[int] = deque()               # ids of waiting customers, first come first served
    arrival_of = [0.0] * customers
    response = [0.0] * customers
    arrived = done = busy = in_system = 0
    now = area = sum_wait = 0.0
    while done < customers:
        t, kind, cid = heapq.heappop(events)
        area += in_system * (t - now)         # integral of "number in system" over time
        now = t
        if kind == ARRIVAL:                   # take a free server or join the queue
            arrival_of[cid] = now
            in_system += 1
            arrived += 1
            if arrived < customers:
                heapq.heappush(events, (now + rnd.expovariate(lam), ARRIVAL, arrived))
            if busy < c:
                busy += 1
                heapq.heappush(events, (now + rnd.expovariate(mu), DEPARTURE, cid))
            else:
                queue.append(cid)
        else:                                 # departure: the server takes the next waiter
            response[cid] = now - arrival_of[cid]
            done += 1
            in_system -= 1
            if queue:
                nxt = queue.popleft()
                sum_wait += now - arrival_of[nxt]
                heapq.heappush(events, (now + rnd.expovariate(mu), DEPARTURE, nxt))
            else:
                busy -= 1
    ordered = sorted(response)
    return Result(sum_wait / customers, sum(response) / customers, ordered[int(0.99 * customers)],
                  area / now, customers / now)


def near(got: float, want: float, tol: float, what: str) -> None:
    assert abs(got - want) <= tol * abs(want), f"{what}: got {got}, want {want}"


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    N = 600_000
    # M/M/1: W = 1 / (mu - lambda), and the response time is exponential, so p99 = ln(100) / (mu - lambda).
    for rho in (0.5, 0.8, 0.9):
        r = simulate(1, rho, 1.0, N, 52)
        near(r.mean_response, 1 / (1 - rho), 0.05, f"M/M/1 mean response at rho {rho}")
        near(r.p99_response, math.log(100) / (1 - rho), 0.06, f"M/M/1 p99 at rho {rho}")
    # M/M/c against Erlang C, for pool-like sizes.
    for c, pct in ((10, 80), (10, 95), (40, 90)):
        mu = 1.0
        lam = c * mu * pct / 100
        r = simulate(c, lam, mu, N, 7 + c)
        wq = mean_wait(c, lam, mu)
        near(r.mean_wait, wq, 0.08, f"M/M/{c} mean wait at {pct}%")
        near(r.mean_response, wq + 1 / mu, 0.03, f"M/M/{c} mean response")
        # Little's law: time-average number in system = throughput x mean time in system.
        near(r.time_avg_in_system, r.throughput * r.mean_response, 0.01, "Little's law")
    # The hockey stick: at the same utilisation, more servers wait far less; and waits explode near 100%.
    assert mean_wait(10, 9.0, 1.0) < mean_wait(1, 0.9, 1.0) / 10, "pooling many servers must cut the wait"
    assert mean_wait(1, 0.99, 1.0) > 9 * mean_wait(1, 0.9, 1.0), "0.9 -> 0.99 must multiply the wait by about 10"
    near(erlang_c(1, 0.7), 0.7, 1e-12, "Erlang C for one server is rho")
    print("MmcSimulator: OK (M/M/1 mean and p99, Erlang C for c = 10 and 40, Little's law)")
