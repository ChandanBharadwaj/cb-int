"""Online statistics for alerting on "unusual" rather than "above a fixed line".

Mirrors code/54-observability-math/AnomalyDetector.java and page 54 #anomaly.
Welford: one pass, O(1) memory, numerically stable mean and variance (the textbook E[x^2] - E[x]^2
loses every digit when the mean is large and the spread is small). EWMA: s = a x + (1 - a) s, with an
EW variance for a z-score. Seasonal: compare each hour with the same hour last week and score the difference.
Python differences: Python floats are the same IEEE doubles, so the cancellation example fails too, with a
different wrong number (sum() of floats is compensated since 3.12); statistics.variance computes it exactly. random.Random differs from
java.util.Random, so the noise differs and the test checks the same properties.
"""
from __future__ import annotations

import math
import random
import statistics
from collections import deque


class Welford:
    def __init__(self) -> None:
        self.n, self.mean, self.m2 = 0, 0.0, 0.0

    def add(self, x: float) -> None:
        self.n += 1
        d = x - self.mean
        self.mean += d / self.n
        self.m2 += d * (x - self.mean)

    def variance(self) -> float:
        return self.m2 / (self.n - 1) if self.n > 1 else 0.0   # sample variance

    def std(self) -> float:
        return math.sqrt(self.variance())


class Ewma:
    def __init__(self, a: float) -> None:
        self.a, self.mean, self.var, self.started = a, 0.0, 0.0, False

    def z(self, x: float) -> float:
        return (x - self.mean) / math.sqrt(self.var) if self.started and self.var > 0 else 0.0

    def add(self, x: float) -> None:
        if not self.started:
            self.mean, self.started = x, True
            return
        d = x - self.mean
        self.mean += self.a * d
        self.var = (1 - self.a) * (self.var + self.a * d * d)


def rolling_z(xs: list[float], w: int) -> list[float]:
    z = [0.0] * len(xs)
    win: deque[float] = deque()
    for i, x in enumerate(xs):
        if len(win) == w:
            s = Welford()
            for v in win:
                s.add(v)
            z[i] = (x - s.mean) / s.std() if s.std() > 0 else 0.0
            win.popleft()
        win.append(x)
    return z


def seasonal_z(xs: list[float], period: int, w: int) -> list[float]:
    resid = [xs[i] - xs[i - period] for i in range(period, len(xs))]
    return [0.0] * period + rolling_z(resid, w)


def traffic(seed: int, bad_hour: int, bad_factor: float) -> list[float]:
    rnd = random.Random(seed)
    xs = []
    for t in range(28 * 24):
        daily = 600 + 450 * math.cos(2 * math.pi * ((t % 24) - 14) / 24)
        x = daily * (1 + 0.04 * rnd.gauss(0, 1))
        xs.append(x * bad_factor if t == bad_hour else x)
    return xs


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    xs = [1e9 + 4, 1e9 + 7, 1e9 + 13, 1e9 + 16]
    w = Welford()
    for x in xs:
        w.add(x)
    assert abs(w.variance() - 30) < 1e-6 and abs(statistics.variance(xs) - 30) < 1e-6, "variance of 4, 7, 13, 16 is 30"
    s1, s2 = sum(xs), sum(x * x for x in xs)
    naive = (s2 - s1 * s1 / len(xs)) / (len(xs) - 1)
    assert abs(naive - 30) > 1, f"E[x^2] - E[x]^2 cancels catastrophically, got {naive}"

    e = Ewma(0.1)
    rnd = random.Random(1)
    for _ in range(200):
        e.add(100 + rnd.gauss(0, 1))
    assert abs(e.mean - 100) < 1 and e.z(200) > 20, "step is far outside the band"
    for _ in range(50):
        e.add(200)
    assert abs(e.mean - 200) < 100 * 0.9 ** 50 + 1e-6, "level converges as (1 - a)^n"

    bad = 25 * 24 + 14
    tr = traffic(54, bad, 0.55)
    static_night = sum(1 for t, x in enumerate(tr) if x < 400 and t != bad)
    assert static_night >= 27 * 4 and not tr[bad] < 400, f"static line: {static_night} false pages"
    sz = seasonal_z(tr, 168, 72)
    false_pos = sum(1 for t in range(len(tr)) if abs(sz[t]) > 4 and t not in (bad, bad + 168))
    assert sz[bad] < -4, f"seasonal detector must flag the drop, z = {sz[bad]}"
    assert false_pos <= 2, f"{false_pos} seasonal false alarms"
    rz = rolling_z(tr, 24)
    assert abs(rz[bad]) < 3, f"raw rolling z misses it, z = {rz[bad]}"
    print(f"AnomalyDetector: OK (naive variance {naive:.1f} vs 30; static line {static_night} night pages; "
          f"seasonal z {sz[bad]:.1f}, raw z {rz[bad]:.1f}, {false_pos} false)")
