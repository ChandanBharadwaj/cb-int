"""Snowflake-style 64-bit ids: 41 bits of milliseconds, 10 of machine id, 12 of sequence.

Mirrors code/39-distributed-algorithms/SnowflakeId.java and page 39 #ids.
Ids from one generator increase strictly; ids from different machines never collide.
Python differences: a threading.Lock replaces `synchronized`; ints are unbounded, so the
sign bit staying 0 is checked as id < 2**63 rather than id > 0; the clock is any callable
returning milliseconds (time.time_ns() // 1_000_000 in production).
"""
from __future__ import annotations

import threading
from collections.abc import Callable

EPOCH = 1288834974657                 # Twitter's epoch: 4 Nov 2010 UTC
MACHINE_BITS, SEQ_BITS = 10, 12
MAX_MACHINE, MAX_SEQ = (1 << MACHINE_BITS) - 1, (1 << SEQ_BITS) - 1


class ClockMovedBackwards(RuntimeError):
    pass


class SnowflakeId:
    def __init__(self, machine: int, clock: Callable[[], int], max_backwards_wait_ms: int) -> None:
        if not 0 <= machine <= MAX_MACHINE:
            raise ValueError(f"machine id must be 0..{MAX_MACHINE}")
        self._machine, self._clock, self._max_wait = machine, clock, max_backwards_wait_ms
        self._last_ms, self._seq = -1, 0
        self._lock = threading.Lock()

    def next(self) -> int:
        with self._lock:
            now = self._clock()
            if now < self._last_ms:                              # the wall clock moved backwards
                if self._last_ms - now > self._max_wait:
                    raise ClockMovedBackwards(f"clock moved backwards by {self._last_ms - now} ms")
                while now < self._last_ms:                       # a small jump: wait until we pass it
                    now = self._clock()
            if now == self._last_ms:
                self._seq = (self._seq + 1) & MAX_SEQ
                if self._seq == 0:                               # 4,096 used: wait for the next ms
                    while now <= self._last_ms:
                        now = self._clock()
            else:
                self._seq = 0
            self._last_ms = now
            return (now - EPOCH) << (MACHINE_BITS + SEQ_BITS) | self._machine << SEQ_BITS | self._seq


def timestamp_ms(id: int) -> int:
    return (id >> (MACHINE_BITS + SEQ_BITS)) + EPOCH


def machine_of(id: int) -> int:
    return (id >> SEQ_BITS) & MAX_MACHINE


def sequence_of(id: int) -> int:
    return id & MAX_SEQ


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    start = 1797638400000                            # 2026-12-19 00:00:00 UTC
    t = [start]
    g = SnowflakeId(37, lambda: t[0], 5)
    id1, id2 = g.next(), g.next()
    assert id2 > id1 and sequence_of(id1) == 0 and sequence_of(id2) == 1
    assert timestamp_ms(id1) == start and machine_of(id1) == 37
    assert 0 < id1 < 1 << 63, "the sign bit stays 0"
    t[0] += 1
    id3 = g.next()
    assert id3 > id2 and sequence_of(id3) == 0 and timestamp_ms(id3) == start + 1

    # Two machines in the same millisecond never collide.
    other = SnowflakeId(38, lambda: t[0], 5)
    assert other.next() != g.next()

    # 4,097 ids in one millisecond: the last one waits for the next millisecond.
    calls = [0]

    def busy_clock() -> int:
        calls[0] += 1
        return start + (calls[0] - 1) // 5000

    busy = SnowflakeId(1, busy_clock, 5)
    prev = last = -1
    for _ in range(4097):
        last = busy.next()
        assert last > prev
        prev = last
    assert timestamp_ms(last) == start + 1 and sequence_of(last) == 0, "sequence ran out, so the clock moved on"

    # A big backward jump is refused; a small one is waited out.
    t[0] = start + 100
    g.next()
    t[0] = start + 90
    try:
        g.next()
        raise AssertionError("a 10 ms backward jump must be refused")
    except ClockMovedBackwards:
        pass
    base, c2 = [start + 98], [0]

    def slow_clock() -> int:
        c2[0] += 1
        return base[0] + (c2[0] - 1) // 100

    slow = SnowflakeId(2, slow_clock, 5)
    base[0] = start + 100
    before = slow.next()
    base[0] = start + 98 - c2[0] // 100              # the clock now reads 2 ms earlier
    after = slow.next()
    assert after > before, "ids stay increasing across a small backward jump"

    # 41 bits of milliseconds last about 69.7 years from the epoch.
    years = (1 << 41) / (1000.0 * 60 * 60 * 24 * 365.25)
    assert 69.6 < years < 69.8, years
    print(f"SnowflakeId: OK (first id {id1}, 41 bits of ms last {years:.1f} years)")
