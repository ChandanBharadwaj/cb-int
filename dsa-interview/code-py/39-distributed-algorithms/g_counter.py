"""A grow-only counter CRDT (G-counter), plus a PN-counter that also counts down.

Mirrors code/39-distributed-algorithms/GCounter.java and page 39 #crdt.
Each replica increments only its own slot; merge keeps the larger value of every slot; the
value is the sum of the slots. Python differences: a dict replaces the HashMap, and the nested
PNCounter class becomes a top-level class.
"""
from __future__ import annotations


class GCounter:
    def __init__(self, replica_id: str) -> None:
        self._me = replica_id
        self._slots: dict[str, int] = {}

    def increment(self, by: int) -> None:
        if by < 0:
            raise ValueError("a G-counter only grows; use PNCounter")
        self._slots[self._me] = self._slots.get(self._me, 0) + by

    def value(self) -> int:
        return sum(self._slots.values())

    def merge(self, other: GCounter) -> None:
        """Commutative, associative and idempotent: merge in any order, any number of times."""
        for rid, v in other._slots.items():
            self._slots[rid] = max(self._slots.get(rid, 0), v)

    def state(self) -> dict[str, int]:
        return dict(self._slots)


class PNCounter:
    """Increments and decrements: two G-counters, value = P - N."""

    def __init__(self, replica_id: str) -> None:
        self._p, self._n = GCounter(replica_id), GCounter(replica_id)

    def increment(self) -> None:
        self._p.increment(1)

    def decrement(self) -> None:
        self._n.increment(1)

    def value(self) -> int:
        return self._p.value() - self._n.value()

    def merge(self, other: PNCounter) -> None:
        self._p.merge(other._p)
        self._n.merge(other._n)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    a, b, c = GCounter("A"), GCounter("B"), GCounter("C")
    a.increment(3); b.increment(2); c.increment(1)           # concurrent, on three replicas
    a.merge(b); b.merge(a)
    assert a.value() == 5 and b.value() == 5, f"{a.value()} {b.value()}"
    a.merge(b); a.merge(b)
    assert a.value() == 5, "merging twice changes nothing (idempotent)"

    # Merge order does not matter.
    x, y = GCounter("X"), GCounter("Y")
    x.merge(c); x.merge(a)
    y.merge(a); y.merge(c)
    assert x.value() == 6 and y.value() == 6 and x.state() == y.state()

    # A plain number synced by "keep the larger" loses concurrent increments.
    plain_a, plain_b = 3, 2
    assert max(plain_a, plain_b) == 3 and a.value() == 5

    pa, pb = PNCounter("A"), PNCounter("B")
    for _ in range(5):
        pa.increment()
    pb.decrement(); pb.decrement()
    pa.merge(pb); pb.merge(pa)
    assert pa.value() == 3 and pb.value() == 3
    pb.decrement(); pa.merge(pb)
    assert pa.value() == 2

    try:
        a.increment(-1)
        raise AssertionError("negative increments must be refused")
    except ValueError:
        pass
    print("GCounter: OK (merge is idempotent and order-free; PN-counter counts down)")
