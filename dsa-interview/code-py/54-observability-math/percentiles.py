"""Exact percentiles, two definitions, and the two mistakes dashboards make with them.

Mirrors code/54-observability-math/Percentiles.java and page 54 #averages.
Nearest rank: the smallest value with at least p of the data at or below it (an observed value).
Linear interpolation (R-7): position h = (n - 1) p, blend the two neighbours; this is what
statistics.quantiles(method="inclusive") and numpy's default compute.
Percentiles cannot be averaged across pods or time windows: merge the data (or mergeable histograms)
and take the percentile of the merge. Fan-out: P(at least one slow) = 1 - (1 - p) ** n.
Python differences: random.Random differs from java.util.Random, so the pod and hour samples differ
and the test checks the same relationships rather than the same numbers.
"""
from __future__ import annotations

import math
import random
import statistics


def nearest_rank(sorted_xs: list[float], p: float) -> float:
    if not sorted_xs:
        raise ValueError("no data")
    rank = math.ceil(p * len(sorted_xs))  # 1-based
    return sorted_xs[max(0, rank - 1)]


def interpolated(sorted_xs: list[float], p: float) -> float:
    if not sorted_xs:
        raise ValueError("no data")
    h = (len(sorted_xs) - 1) * p
    lo = math.floor(h)
    hi = min(lo + 1, len(sorted_xs) - 1)
    return sorted_xs[lo] + (h - lo) * (sorted_xs[hi] - sorted_xs[lo])


def fan_out_slow(p: float, n: int) -> float:
    """Chance that a request fanning out to n backends meets at least one slow reply."""
    return 1 - (1 - p) ** n


def lognormal(n: int, median: float, sigma: float, seed: int) -> list[float]:
    rnd = random.Random(seed)
    return [median * math.exp(sigma * rnd.gauss(0, 1)) for _ in range(n)]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    ten = [1.0, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    assert nearest_rank(ten, 0.5) == 5 and interpolated(ten, 0.5) == 5.5, "median of 1..10"
    assert nearest_rank(ten, 0.9) == 9 and abs(interpolated(ten, 0.9) - 9.1) < 1e-12, "p90 of 1..10"
    assert nearest_rank(ten, 1.0) == 10 and interpolated(ten, 1.0) == 10 and nearest_rank(ten, 0) == 1
    # The standard library agrees with the R-7 definition.
    assert abs(statistics.quantiles(ten, n=10, method="inclusive")[8] - 9.1) < 1e-12

    # Skew: 98 fast requests and 2 very slow ones. The mean describes nobody.
    s = sorted([10.0] * 98 + [1000.0, 1000.0])
    assert abs(statistics.fmean(s) - 29.8) < 1e-9, "mean is pulled up by 2 requests"
    assert nearest_rank(s, 0.5) == 10 and nearest_rank(s, 0.98) == 10 and nearest_rank(s, 0.99) == 1000

    # Averaging p99s across pods is wrong. Pod A: 1,000 fast requests. Pod B (busy, so slow): 9,000.
    pod_a, pod_b = lognormal(1000, 40, 0.4, 1), lognormal(9000, 200, 0.5, 2)
    p99_a, p99_b = nearest_rank(sorted(pod_a), 0.99), nearest_rank(sorted(pod_b), 0.99)
    avg_of_p99 = (p99_a + p99_b) / 2
    true_p99 = nearest_rank(sorted(pod_a + pod_b), 0.99)
    assert abs(avg_of_p99 - true_p99) / true_p99 > 0.2, "average of p99s should be far from the true p99"
    assert p99_a < true_p99 < p99_b, "the merged p99 lies between the pods' p99s"
    assert max(p99_a, p99_b) >= true_p99

    # Same for time windows: the p99 of a day is not the average of 24 hourly p99s.
    hours = [lognormal(20000 if h == 12 else 1000, 90 if h == 12 else 50, 0.45, 100 + h) for h in range(24)]
    mean_hourly = statistics.fmean(nearest_rank(sorted(hr), 0.99) for hr in hours)
    day_p99 = nearest_rank(sorted(x for hr in hours for x in hr), 0.99)
    assert abs(mean_hourly - day_p99) / day_p99 > 0.15, "busy hour dominates the day's p99"

    assert abs(fan_out_slow(0.01, 100) - 0.634) < 0.001
    assert abs(fan_out_slow(0.01, 1) - 0.01) < 1e-12
    print(f"Percentiles: OK (avg of pod p99s {avg_of_p99:.0f} ms, true p99 {true_p99:.0f} ms; day p99 {day_p99:.0f} "
          f"vs mean of hourly {mean_hourly:.0f}; fan-out 100 -> {100 * fan_out_slow(0.01, 100):.1f}%)")
