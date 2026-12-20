"""Prometheus-style increase(), rate() and irate() over scraped samples of a counter.

Mirrors code/54-observability-math/CounterRate.java and page 54 #rates.
Follows extrapolatedRate and instantValue in promql/functions.go (classic float samples, no start timestamps):
1. delta = last - first, plus the value before every drop (a drop means the counter restarted from 0);
2. extrapolate to the window edges if the first/last sample is within 1.1 average intervals of them,
   else by half an interval; never extrapolate the start below the counter's zero point;
3. rate = increase / window seconds. irate uses only the last two samples.
The window (end - range, end] is open on the left, as in Prometheus 3.
Python differences: math.nan stands for "no value"; samples are a NamedTuple.
"""
from __future__ import annotations

import math
from typing import NamedTuple


class Sample(NamedTuple):
    t: float
    v: float


def in_window(samples: list[Sample], end: float, rng: float) -> list[Sample]:
    return [s for s in samples if end - rng < s.t <= end]


def increase(samples: list[Sample], end: float, rng: float) -> float:
    s = in_window(samples, end, rng)
    if len(s) < 2:
        return math.nan
    first, last = s[0], s[-1]
    result = last.v - first.v
    result += sum(prev.v for prev, cur in zip(s, s[1:]) if cur.v < prev.v)   # resets
    to_start, to_end = first.t - (end - rng), end - last.t
    sampled = last.t - first.t
    avg = sampled / (len(s) - 1)
    threshold = avg * 1.1
    if to_start >= threshold:
        to_start = avg / 2
    if result > 0 and first.v >= 0:
        to_start = min(to_start, sampled * (first.v / result))    # do not go below the zero point
    if to_end >= threshold:
        to_end = avg / 2
    return result * (sampled + to_start + to_end) / sampled


def rate(samples: list[Sample], end: float, rng: float) -> float:
    return increase(samples, end, rng) / rng


def irate(samples: list[Sample], end: float, rng: float) -> float:
    s = in_window(samples, end, rng)
    if len(s) < 2:
        return math.nan
    a, b = s[-2], s[-1]
    d = b.v if b.v < a.v else b.v - a.v        # after a reset, count from 0
    return d / (b.t - a.t)


def scrape(per_second: float, start: float, stop: float, every: float, reset_at: float = math.inf) -> list[Sample]:
    out, t = [], start
    while t <= stop + 1e-9:
        v = per_second * t if t < reset_at else per_second * (t - reset_at)
        out.append(Sample(t, math.floor(v)))
        t += every
    return out


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    steady = scrape(1, 0, 900, 15)
    assert len(in_window(steady, 600, 60)) == 4
    assert abs(increase(steady, 600, 60) - 60) < 1e-9, "45 seen, extrapolated by 15 s to 60"
    assert abs(rate(steady, 600, 60) - 1) < 1e-9
    assert abs(increase(steady, 607, 60) - 60) < 1e-9 and abs(rate(steady, 607, 60) - 1) < 1e-9

    ints = [Sample(10, 100), Sample(25, 103), Sample(40, 106), Sample(55, 110)]
    i2 = increase(ints, 60, 60)
    assert i2 != round(i2), f"extrapolation gives fractions, got {i2}"
    assert abs(i2 - 10 * 60 / 45) < 1e-9, "10 seen over 45 s, scaled to 60 s"

    reset = [Sample(15, 100), Sample(30, 110), Sample(45, 120), Sample(60, 5), Sample(75, 15)]
    assert abs(increase(reset, 75, 75) - 35 * 75 / 60) < 1e-9, "35 over 60 s sampled, extrapolated to 75 s"
    assert irate(reset, 60, 60) == 5 / 15, "irate across the reset counts from 0"
    assert irate(reset, 75, 75) == 10 / 15

    fresh = [Sample(50, 2), Sample(65, 17), Sample(80, 32), Sample(95, 47)]
    f = increase(fresh, 100, 60)
    assert abs(f - 52) < 1e-9, f"zero-point clamp, got {f}"

    assert math.isnan(rate(steady, 600, 15)), "[15s] at 15 s scrapes holds one sample"
    assert not math.isnan(rate(steady, 600, 30))

    gap = [s for s in steady if s.t != 585]
    assert abs(rate(gap, 600, 60) - 1) < 1e-9
    print(f"CounterRate: OK (steady 1/s -> rate {rate(steady, 600, 60):.3f}; reset case increase "
          f"{increase(reset, 75, 75):.2f}; fresh series {f:.1f}; ints {i2:.2f})")
