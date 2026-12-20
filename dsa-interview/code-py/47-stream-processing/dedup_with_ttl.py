"""An idempotent consumer: drop an event whose id was already accepted less than `ttl` ago.

Mirrors code/47-stream-processing/DedupWithTtl.java and page 47 #delivery.
State is bounded: ids are forgotten ttl after they were first accepted, oldest first, so
memory holds only the ids of the last ttl of traffic. A duplicate arriving later than ttl
after the original is NOT caught. Python difference: collections.OrderedDict plays
LinkedHashMap. A plain dict also keeps insertion order, but repeatedly deleting its first key
leaves holes that next(iter(d)) must skip, which can make expiry quadratic; OrderedDict's
popitem(last=False) is O(1).
"""
from __future__ import annotations

import random
from collections import OrderedDict


class DedupWithTtl:
    def __init__(self, ttl: int) -> None:
        self.ttl = ttl
        self._seen: OrderedDict[str, int] = OrderedDict()   # id -> accepted at, in accept order

    def accept(self, id: str, now: int) -> bool:
        """now = processing time, non-decreasing. True if the event should be applied."""
        while self._seen:                                   # expire from the old end only
            oldest_at = next(iter(self._seen.values()))
            if now - oldest_at < self.ttl:
                break                                       # everything after is younger
            self._seen.popitem(last=False)
        if id in self._seen:
            return False                                    # duplicate within ttl
        self._seen[id] = now
        return True

    def __len__(self) -> int:
        return len(self._seen)


def brute(ids: list[str], times: list[int], ttl: int) -> list[bool]:
    """Accepted iff no accepted event with this id lies within the last ttl."""
    out: list[bool] = []
    for i in range(len(ids)):
        dup = any(out[j] and ids[j] == ids[i] and times[i] - times[j] < ttl for j in range(i))
        out.append(not dup)
    return out


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    rnd = random.Random(5)
    for trial in range(500):
        ttl, now = 1 + rnd.randrange(20), 0
        ids, times = [], []
        for _ in range(20 + rnd.randrange(80)):
            now += rnd.randrange(4)
            ids.append(f"e{rnd.randrange(15)}")                 # few ids: many redeliveries
            times.append(now)
        d = DedupWithTtl(ttl)
        got, max_size = [], 0
        for i, t in zip(ids, times):
            got.append(d.accept(i, t))
            max_size = max(max_size, len(d))
        assert got == brute(ids, times, ttl), f"dedup differs from brute force, trial {trial}"
        assert max_size <= 15, "never more entries than distinct ids"

    d = DedupWithTtl(60)
    assert d.accept("pay-1", 0) and not d.accept("pay-1", 30), "redelivery after 30 s is dropped"
    assert d.accept("pay-1", 61), "after the ttl the id is forgotten: a very late duplicate gets through"
    print("DedupWithTtl: OK (matches brute force on 500 streams; memory bounded by the ttl)")
