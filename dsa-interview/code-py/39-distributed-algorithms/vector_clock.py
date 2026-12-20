"""Vector clocks and Lamport clocks for a fixed group of n processes.

Mirrors code/39-distributed-algorithms/VectorClock.java and page 39 #clocks.
A stamp is a tuple of n ints: slot i counts the events of process i this process has heard of.
Python difference: stamps are immutable tuples, so tick()/receive() return them without the
defensive clone() the Java int[] needs.
"""
from __future__ import annotations

from enum import Enum


class Order(Enum):
    BEFORE = "before"
    AFTER = "after"
    EQUAL = "equal"
    CONCURRENT = "concurrent"


class VectorClock:
    def __init__(self, n: int, me: int) -> None:
        self._v = [0] * n
        self._me = me

    def tick(self) -> tuple[int, ...]:
        """A local event or a send: add 1 to our own slot. Returns the stamp for the message."""
        self._v[self._me] += 1
        return tuple(self._v)

    def receive(self, other: tuple[int, ...]) -> tuple[int, ...]:
        """Receiving a message stamped `other`: keep the larger value in every slot, then tick."""
        self._v = [max(x, y) for x, y in zip(self._v, other, strict=True)]
        self._v[self._me] += 1
        return tuple(self._v)


def compare(a: tuple[int, ...], b: tuple[int, ...]) -> Order:
    """BEFORE means a happened before b: a <= b in every slot and smaller in at least one."""
    less = any(x < y for x, y in zip(a, b))
    greater = any(x > y for x, y in zip(a, b))
    if less and greater:
        return Order.CONCURRENT
    if less:
        return Order.BEFORE
    if greater:
        return Order.AFTER
    return Order.EQUAL


class Lamport:
    """A Lamport clock: one counter per process."""

    def __init__(self) -> None:
        self._t = 0

    def tick(self) -> int:                       # local event or send
        self._t += 1
        return self._t

    def receive(self, stamp: int) -> int:
        self._t = max(self._t, stamp) + 1
        return self._t


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The example from the page: three processes P1, P2, P3.
    p1, p2, p3 = VectorClock(3, 0), VectorClock(3, 1), VectorClock(3, 2)
    l1, l2, l3 = Lamport(), Lamport(), Lamport()
    a1 = p1.tick();      la1 = l1.tick()
    a2 = p1.tick();      la2 = l1.tick()                 # A2 sends to P2
    b1 = p2.receive(a2); lb1 = l2.receive(la2)
    c1 = p3.tick();      lc1 = l3.tick()
    b2 = p2.tick();      lb2 = l2.tick()
    b3 = p2.tick();      lb3 = l2.tick()                 # B3 sends to P3
    c2 = p3.receive(b3); lc2 = l3.receive(lb3)
    c3 = p3.tick();      lc3 = l3.tick()                 # C3 sends to P1
    a3 = p1.receive(c3); la3 = l1.receive(lc3)
    b4 = p2.tick()

    assert b1 == (2, 1, 0), b1
    assert c2 == (2, 3, 2), c2
    assert a3 == (3, 3, 3), a3
    assert (lb1, lc2, la3) == (3, 6, 8), f"Lamport values {lb1} {lc2} {la3}"

    assert compare(a1, b1) is Order.BEFORE, "A1 reached P2 through A2's message"
    assert compare(c2, b3) is Order.AFTER
    assert compare(c1, a2) is Order.CONCURRENT, "no chain of messages links C1 and A2"
    assert compare(a3, b4) is Order.CONCURRENT
    assert compare(b2, tuple(b2)) is Order.EQUAL

    # Lamport order does not prove causality: C1 has a smaller number than B2, yet they are concurrent.
    assert lc1 < lb2 and compare(c1, b2) is Order.CONCURRENT
    # But causality always implies Lamport order.
    assert la1 < lb1 and lb3 < lc2 and lc3 < la3
    print(f"VectorClock: OK (P1 ends at {a3}, Lamport {la3}; C1 and A2 are concurrent)")
