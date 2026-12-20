"""Event-time tumbling-window counts driven by a bounded-out-of-orderness watermark.

Mirrors code/47-stream-processing/WatermarkWindows.java and page 47 #watermarks.
Each partition tracks the largest event time it has seen; its watermark is max - delay. The
operator's watermark is the minimum over partitions that are not idle, and never goes back.
A window [s, e) fires when the watermark reaches e. An event for a fired window still counts
(a "late firing" updates the result) until the watermark reaches e + allowed_lateness; after
that its state is gone and the event goes to a side output. Times are whole seconds.

Python differences: ints are unbounded, so Java's Long.MIN_VALUE / MAX_VALUE sentinels become
plain large ints; `//` is already Math.floorDiv. The operator is also offered as a generator,
results(), which takes any iterable of events (a Kafka consumer loop, a file) and yields each
window result the moment it fires or is updated: the natural Python shape for a stream.
"""
from __future__ import annotations

import random
from collections.abc import Iterable, Iterator

NEG_INF = -(1 << 63)
FOREVER = (1 << 63) // 4                          # Java: Long.MAX_VALUE / 4


class Watermarks:
    def __init__(self, partitions: int, delay: int, idle_timeout: int) -> None:
        self.delay, self.idle_timeout = delay, idle_timeout
        self.max_ts = [NEG_INF // 2] * partitions
        self.last_event_at = [0] * partitions       # processing time
        self.current = NEG_INF

    def on_event(self, p: int, ts: int, now: int) -> None:
        self.max_ts[p] = max(self.max_ts[p], ts)
        self.last_event_at[p] = now

    def advance(self, now: int) -> int:
        """Recomputed on a timer (Flink: every 200 ms by default)."""
        live = [m - self.delay for m, last in zip(self.max_ts, self.last_event_at)
                if now - last < self.idle_timeout]
        if live:                                    # all idle: hold
            self.current = max(self.current, min(live))
        return self.current


class TumblingCount:
    def __init__(self, size: int, lateness: int) -> None:
        self.size, self.lateness = size, lateness
        self.open: dict[int, int] = {}              # window start -> count
        self.fired: set[int] = set()
        self.emitted: dict[int, int] = {}           # last result per window
        self.side_output: list[int] = []
        self.late_firings = 0

    def on_event(self, ts: int, watermark: int) -> tuple[int, int] | None:
        start = ts // self.size * self.size
        if start + self.size + self.lateness <= watermark:
            self.side_output.append(ts)             # state already purged
            return None
        self.open[start] = self.open.get(start, 0) + 1
        if start in self.fired:                     # updated result
            self.emitted[start] = self.open[start]
            self.late_firings += 1
            return start, self.open[start]
        return None

    def on_watermark(self, watermark: int) -> list[tuple[int, int]]:
        fired_now = []
        for start in sorted(self.open):
            if start + self.size <= watermark and start not in self.fired:
                self.fired.add(start)
                self.emitted[start] = self.open[start]
                fired_now.append((start, self.open[start]))
        for start in [s for s in self.open if s <= watermark - self.lateness - self.size]:
            del self.open[start]                    # end + lateness <= watermark
        return fired_now


Event = tuple[int, int, int]                        # (partition, event time, arrival time)


def results(events: Iterable[Event], parts: int, delay: int, size: int, lateness: int, idle: int,
            win: TumblingCount | None = None) -> Iterator[tuple[int, int]]:
    """Yields (window start, count) each time a window fires or a late event updates it."""
    wm = Watermarks(parts, delay, idle)
    win = win if win is not None else TumblingCount(size, lateness)
    last_wm = NEG_INF
    for p, ts, arrival in events:
        wm.on_event(p, ts, arrival)
        if (update := win.on_event(ts, last_wm)) is not None:
            yield update
        w = wm.advance(arrival)
        assert w >= last_wm, "watermark went backwards"
        last_wm = w
        yield from win.on_watermark(w)
    yield from win.on_watermark(FOREVER)            # end of input flushes everything


def run(events: Iterable[Event], parts: int, delay: int, size: int, lateness: int, idle: int) -> TumblingCount:
    win = TumblingCount(size, lateness)
    for _ in results(events, parts, delay, size, lateness, idle, win):
        pass
    return win


def random_events(rnd: random.Random, n: int, parts: int, max_disorder: int) -> list[Event]:
    ev = []
    for i in range(n):
        arrival = i * 2
        ts = max(0, arrival - rnd.randrange(max_disorder + 1))   # event time <= arrival
        ev.append((rnd.randrange(parts), ts, arrival))
    return ev


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    rnd = random.Random(7)
    for trial in range(500):
        parts, disorder, n = 1 + rnd.randrange(3), rnd.randrange(15), 5 + rnd.randrange(60)
        ev = random_events(rnd, n, parts, disorder)
        batch: dict[int, int] = {}
        for _, ts, _ in ev:
            batch[ts // 10 * 10] = batch.get(ts // 10 * 10, 0) + 1

        # 1. delay large enough for the worst disorder (plus the partition skew): exact, nothing late
        safe = run(ev, parts, disorder + 2 * parts + 20, 10, 0, FOREVER)
        assert not safe.side_output and safe.late_firings == 0, "late event with a safe delay"
        assert safe.emitted == batch, "watermark result differs from batch result"

        # 2. any delay and lateness: every event is counted once or sent to the side output
        delay, lateness = rnd.randrange(6), rnd.randrange(3) * 5
        t = run(iter(ev), parts, delay, 10, lateness, FOREVER)
        assert sum(t.emitted.values()) + len(t.side_output) == n, "an event was lost or counted twice"
        for ts in t.side_output:
            assert ts // 10 * 10 in batch
        # the generator's last word on each window is the final result
        assert dict(results(ev, parts, delay, 10, lateness, FOREVER)) == t.emitted

    # 3. an idle partition holds the watermark back, unless an idle timeout excludes it
    ev = [(1, 0, 0)] + [(0, i * 2, i * 2) for i in range(1, 31)]   # partition 1 sends once, then stops
    stuck, freed = Watermarks(2, 2, FOREVER), Watermarks(2, 2, 10)
    for p, ts, now in ev:
        stuck.on_event(p, ts, now)
        freed.on_event(p, ts, now)
    assert stuck.advance(60) == -2, "stuck at partition 1's max (0) minus the delay"
    assert freed.advance(60) == 58, "partition 1 idle: watermark follows partition 0"
    print("WatermarkWindows: OK (exact with a safe delay; every event counted once or side-output; idleness)")
