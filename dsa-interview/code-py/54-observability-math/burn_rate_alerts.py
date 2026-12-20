"""Error budgets and multi-window, multi-burn-rate alerts (Google SRE workbook, "Alerting on SLOs").

Mirrors code/54-observability-math/BurnRateAlerts.java and page 54 #burn.
Budget over the SLO period = (1 - SLO) x valid events. Burn rate = error ratio / (1 - SLO): 1 spends the
budget exactly over the period. A rule fires when the burn rate is at least its factor over a long window
AND over a short window (1/12 of the long one), so it fires fast and stops soon after the errors stop.
The workbook's 30-day set: page 14.4x over 1 h (5 m), page 6x over 6 h (30 m), ticket 1x over 3 d (6 h).
Data is per minute: requests and errors.
Python differences: itertools.accumulate builds the prefix sums; otherwise the same arithmetic.
"""
from __future__ import annotations

from itertools import accumulate
from typing import NamedTuple


class Rule(NamedTuple):
    name: str
    long_min: int
    short_min: int
    factor: float


WORKBOOK = [Rule("page 1h/5m", 60, 5, 14.4), Rule("page 6h/30m", 360, 30, 6),
            Rule("ticket 1d/2h", 1440, 120, 3), Rule("ticket 3d/6h", 4320, 360, 1)]


def budget_minutes(slo: float, days: int) -> float:
    return (1 - slo) * days * 24 * 60


class BurnRateAlerts:
    def __init__(self, slo: float, requests: list[int], errors: list[int]) -> None:
        self.slo = slo
        self.req = [0, *accumulate(requests)]     # prefix sums, so any window costs O(1)
        self.err = [0, *accumulate(errors)]

    def burn(self, t: int, window: int) -> float:
        lo = max(0, t + 1 - window)
        req, err = self.req[t + 1] - self.req[lo], self.err[t + 1] - self.err[lo]
        return 0.0 if req == 0 else err / req / (1 - self.slo)

    def fires(self, r: Rule, t: int) -> bool:
        eps = 1e-9   # float noise
        return self.burn(t, r.long_min) >= r.factor - eps and self.burn(t, r.short_min) >= r.factor - eps

    def first_fire_and_clear(self, r: Rule, start: int = 0) -> tuple[int, int]:
        on = -1
        for t in range(start, len(self.req) - 1):
            f = self.fires(r, t)
            if on < 0 and f:
                on = t
            elif on >= 0 and not f:
                return on, t
        return on, -1

    def budget_left(self, t: int) -> float:
        allowed = (1 - self.slo) * self.req[-1]
        return 1 - self.err[t + 1] / allowed


def scenario(slo: float, base: float, incident: float, start: int, minutes: int) -> BurnRateAlerts:
    n = 30 * 1440
    req = [10_000] * n
    err = [round(10_000 * (incident if start <= t < start + minutes else base)) for t in range(n)]
    return BurnRateAlerts(slo, req, err)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert abs(budget_minutes(0.999, 30) - 43.2) < 1e-9, "99.9% over 30 days = 43.2 minutes"
    assert abs(budget_minutes(0.9999, 30) - 4.32) < 1e-9
    for r in WORKBOOK:
        spent = r.factor * r.long_min / (30 * 1440)
        assert any(abs(x - spent) < 1e-9 for x in (0.02, 0.05, 0.10)), f"{r} spends {spent}"

    day, start = 1440, 10 * 1440
    outage = scenario(0.999, 0.0001, 1.0, start, 20)
    page = outage.first_fire_and_clear(WORKBOOK[0])
    assert page[0] == start, f"detects in the first minute, got {page[0] - start}"
    assert page[1] - (start + 20) <= 5, "short window resets the alert"
    t = start + 20
    while outage.burn(t, 60) >= 14.4:
        t += 1
    assert t - (start + 20) > 30, f"1 h window alone stays high for {t - start - 20} min"
    expected = 1 - (20 * 10_000 + 1.0 * (30 * day - 20)) / (0.001 * 10_000 * 30 * day)
    assert abs(outage.budget_left(30 * day - 1) - expected) < 1e-6

    slow = scenario(0.999, 0.0, 0.002, start, 4 * day)
    assert slow.first_fire_and_clear(WORKBOOK[0])[0] < 0 and slow.first_fire_and_clear(WORKBOOK[1])[0] < 0
    assert slow.first_fire_and_clear(WORKBOOK[2])[0] < 0, "2x is under the 3x ticket"
    ticket = slow.first_fire_and_clear(WORKBOOK[3])[0]
    assert ticket - start == 36 * 60 - 1, f"3-day average reaches 1x after 36 h, got {ticket - start}"
    assert abs(slow.budget_left(30 * day - 1) - (1 - 0.002 * 4 / (0.001 * 30))) < 1e-9, "4 days at 2x eats 27%"

    medium = scenario(0.999, 0.0, 0.01, start, 240)
    assert medium.first_fire_and_clear(WORKBOOK[0])[0] < 0
    six = medium.first_fire_and_clear(WORKBOOK[1])[0]
    assert six - start == 215, f"6 h average reaches 6x after 216 minutes, got {six - start}"
    print(f"BurnRateAlerts: OK (outage page after {page[0] - start + 1} min; slow burn ticket after "
          f"{(ticket - start + 1) / 60} h; 10x page after {six - start + 1} min)")
