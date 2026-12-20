"""A Horizontal Pod Autoscaler control loop, simulated every 15 seconds.

Mirrors code/48-scheduling-allocation/HpaSimulation.java and page 48 #autoscale.
  desired = ceil(current * current_utilization / target_utilization)
skipped within the tolerance (default 0.1), scale-up limited to max(+4 pods, +100%) per
period, scale-down smoothed by a stabilization window (default 300 s: use the highest
recommendation in the window). Pods take `startup` seconds to become ready. Compared with a
naive loop that ignores pods that are still starting. Python differences: the load is any
callable of time; random.gauss replaces nextGaussian, so the noisy run's event counts differ
from the Java output while the checked ratios hold.
"""
from __future__ import annotations

import math
import random
from collections import deque
from collections.abc import Callable
from typing import NamedTuple

PERIOD = 15


class Config(NamedTuple):
    capacity_per_pod: float
    target: float
    tolerance: float
    stabilization_sec: int
    startup_sec: int
    min_pods: int
    max_pods: int
    count_starting_pods: bool


class Run(NamedTuple):
    replicas: list[int]
    ready: list[int]
    scale_events: int
    overloaded_sec: int
    pod_seconds: int


def recommend(current: int, ready: int, load: float, c: Config) -> int:
    """One HPA decision, as in the Kubernetes docs: the raw recommendation before policies."""
    if ready == 0:
        return current
    util = load / (ready * c.capacity_per_pod)                # average over ready pods
    ratio = util / c.target
    base = ready
    if ratio > 1 and c.count_starting_pods:                   # scale up: starting pods count as 0% busy
        ratio = (util * ready / current) / c.target
        base = current
        if ratio <= 1:
            return current                                    # they would absorb it: no change
    elif not c.count_starting_pods:
        base = current                                        # naive: multiply everything by the hot ratio
    if abs(ratio - 1) <= c.tolerance:
        return current
    return math.ceil(base * ratio - 1e-9)


def simulate(load_at: Callable[[int], float], seconds: int, c: Config, start_pods: int) -> Run:
    ready_at = [0] * start_pods                               # one entry per pod: when it becomes ready
    history: deque[tuple[int, int]] = deque()                 # (time, recommendation)
    events = overloaded = pod_seconds = 0
    reps, rdy = [], []
    for s in range(seconds // PERIOD):
        t = s * PERIOD
        load = load_at(t)
        current, ready = len(ready_at), sum(r <= t for r in ready_at)
        rec = max(c.min_pods, min(c.max_pods, recommend(current, ready, load, c)))
        history.append((t, rec))
        while len(history) > 1 and history[0][0] <= t - c.stabilization_sec:
            history.popleft()
        desired = rec
        if rec < current:                                     # scale down: highest recommendation in the window
            desired = min(max(h[1] for h in history), current)
        elif rec > current:
            desired = min(rec, max(current + 4, current * 2))     # default scale-up policies, selectPolicy Max
        if desired != current:
            events += 1
        while len(ready_at) < desired:
            ready_at.append(t + c.startup_sec)
        del ready_at[desired:]                                # the newest pods go first
        ready_now = sum(r <= t for r in ready_at)
        if load > ready_now * c.capacity_per_pod:
            overloaded += PERIOD
        pod_seconds += len(ready_at) * PERIOD
        reps.append(len(ready_at))
        rdy.append(ready_now)
    return Run(reps, rdy, events, overloaded, pod_seconds)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    hpa = Config(100, 0.6, 0.1, 300, 60, 1, 50, True)

    # The formula: 4 pods at 120% of a 60% target (ratio 2) -> 8 pods. Ratio 1.05 is inside the tolerance.
    assert recommend(4, 4, 4 * 100 * 1.2, hpa) == 8
    assert recommend(4, 4, 4 * 100 * 0.63, hpa) == 4, "5% off target must not scale"
    assert recommend(4, 4, 4 * 100 * 0.3, hpa) == 2, "half the target halves the pods"

    # A step from 300 to 1200 req/s at t = 300 s. Ideal: ceil(1200 / (100 * 0.6)) = 20 pods.
    def step(t: int) -> float:
        return 300 if t < 300 else 1200

    r = simulate(step, 1800, hpa, 5)
    assert r.replicas[-1] == 20, f"should settle at 20, got {r.replicas[-1]}"
    assert max(r.replicas) == 20, "the real HPA should not overshoot"

    naive = hpa._replace(count_starting_pods=False)
    n = simulate(step, 1800, naive, 5)
    assert max(n.replicas) > 20, "ignoring starting pods should overshoot"

    # Noisy load: no tolerance and no stabilization flaps; the defaults damp it.
    rnd = random.Random(48)
    noise = [600 * (1 + 0.15 * rnd.gauss(0, 1)) for _ in range(200)]

    def noisy(t: int) -> float:
        return noise[t // PERIOD]

    flappy = simulate(noisy, 3000, Config(100, 0.6, 0.0, 0, 30, 1, 50, True), 10)
    calm = simulate(noisy, 3000, Config(100, 0.6, 0.1, 300, 30, 1, 50, True), 10)
    assert calm.scale_events * 3 < flappy.scale_events, f"defaults should cut scaling events: {calm.scale_events} vs {flappy.scale_events}"
    assert calm.pod_seconds >= flappy.pod_seconds * 0.9, "the price of calm is (a bit) more capacity"
    print(f"HpaSimulation: OK (formula and tolerance; step load settles at 20 with no overshoot; "
          f"scale events {flappy.scale_events} -> {calm.scale_events} with tolerance and stabilization)")
