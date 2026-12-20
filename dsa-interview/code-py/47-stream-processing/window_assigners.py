"""Window assigners as Kafka Streams and Flink define them: tumbling, hopping, session.

Mirrors code/47-stream-processing/WindowAssigners.java and page 47 #windows.
Tumbling and hopping windows are aligned to time 0 and half-open: [start, end). Session
windows: each event opens [ts, ts + gap); windows that overlap or touch merge, so two events
are in one session when they are at most `gap` apart. Python differences: `//` is already
Math.floorDiv (correct for negative times); Java's TreeMap of sessions becomes a sorted list
of starts searched with bisect plus a dict, and hopping() is a generator.
"""
from __future__ import annotations

import bisect
import random
from collections.abc import Iterator
from typing import NamedTuple


class Window(NamedTuple):
    start: int
    end: int

    def touches(self, o: Window) -> bool:
        return self.start <= o.end and o.start <= self.end

    def span(self, o: Window) -> Window:
        return Window(min(self.start, o.start), max(self.end, o.end))

    def __repr__(self) -> str:
        return f"[{self.start},{self.end})"


def tumbling(ts: int, size: int) -> Window:
    """One window per event: the size-long slot that contains ts."""
    start = ts // size * size
    return Window(start, start + size)


def hopping(ts: int, size: int, advance: int) -> Iterator[Window]:
    """size / advance windows per event (rounded up), oldest first."""
    last = ts // advance * advance                      # newest window start <= ts
    first = last
    while first - advance > ts - size:
        first -= advance
    for s in range(first, last + 1, advance):
        yield Window(s, s + size)


class Sessions:
    """Session windows for one key. Events may arrive in any order."""

    def __init__(self, gap: int) -> None:
        self.gap = gap
        self._starts: list[int] = []                    # sorted starts of disjoint windows
        self._by_start: dict[int, Window] = {}

    def add(self, ts: int) -> Window:
        """Adds an event and returns the session it ends up in (after merging)."""
        w = Window(ts, ts + self.gap)
        i = bisect.bisect_right(self._starts, w.end) - 1    # last window starting at or before w.end
        while i >= 0:
            old = self._by_start[self._starts[i]]
            if not old.touches(w):
                break                                   # sorted and disjoint: nothing earlier touches
            w = w.span(old)                             # merge: the union of the two
            del self._by_start[old.start]
            del self._starts[i]
            i -= 1
        bisect.insort(self._starts, w.start)
        self._by_start[w.start] = w
        return w

    def windows(self) -> list[Window]:
        return [self._by_start[s] for s in self._starts]


def hopping_brute(ts: int, size: int, advance: int) -> list[Window]:
    s = (ts - size) // advance * advance - advance
    out = []
    while s <= ts:
        if s <= ts < s + size:
            out.append(Window(s, s + size))
        s += advance
    return out


def sessions_brute(ts: list[int], gap: int) -> list[Window]:
    t = sorted(ts)
    out = []
    first = prev = t[0]
    for x in t[1:]:
        if x - prev > gap:
            out.append(Window(first, prev + gap))
            first = x
        prev = x
    out.append(Window(first, prev + gap))
    return out


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert tumbling(17, 10) == Window(10, 20)
    assert tumbling(-3, 10) == Window(-10, 0)
    assert list(hopping(17, 10, 5)) == [Window(10, 20), Window(15, 25)]
    assert len(list(hopping(20, 30, 10))) == 3, "size 30, advance 10: three windows per event"

    rnd = random.Random(47)
    for trial in range(2000):
        size = 1 + rnd.randrange(20)
        advance, ts = 1 + rnd.randrange(size), rnd.randrange(200) - 50
        got = list(hopping(ts, size, advance))
        assert got == hopping_brute(ts, size, advance), f"hopping {ts} {size}/{advance}"
        assert len(got) in ((size + advance - 1) // advance, size // advance), "count"
        if advance == size:
            assert got == [tumbling(ts, size)], "advance == size is tumbling"
    for trial in range(2000):
        gap = 1 + rnd.randrange(8)
        ts = [rnd.randrange(80) for _ in range(1 + rnd.randrange(25))]
        s = Sessions(gap)
        for t in ts:                                    # arrival order is random
            w = s.add(t)
            assert w.start <= t < w.end, "event outside its session"
        assert s.windows() == sessions_brute(ts, gap), f"sessions differ, trial {trial}"

    demo = Sessions(5)
    for t in (1, 3, 20, 12):
        demo.add(t)
    assert len(demo.windows()) == 3
    assert demo.add(7) == Window(1, 17), "7 bridges [1,8) and [12,17)"
    print("WindowAssigners: OK (tumbling, hopping, session merging match brute force)")
