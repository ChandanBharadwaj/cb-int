"""A bounded single-producer single-consumer ring buffer, the core idea of the LMAX Disruptor.

Mirrors code/40-concurrent-structures/SpscRingBuffer.java and page 40 #disruptor.
Two counters only grow: tail (next sequence to write) and head (next sequence to read).
Slot = sequence & (capacity - 1), so capacity must be a power of two. Only the producer
writes tail and only the consumer writes head, so no CAS is needed.

What carries over: the index arithmetic, the cached copy of the other side's counter, and the
rule "write the slot first, then publish the counter". What does not: Java publishes with a
release write and reads with an acquire read (and pads the counters onto separate cache
lines). Python has no acquire/release, no `volatile` and no control over memory layout.
CPython executes the two stores in program order and the GIL (or the per-object locks of a
free-threaded build) makes each store atomic, which is what this code relies on; that is an
implementation property, not a documented memory model. The speed argument for a ring buffer
does not survive the GIL: in real code use queue.Queue(maxsize=...) or a collections.deque.
Thread.onSpinWait becomes time.sleep(0), which hands the GIL to the other thread.
"""
from __future__ import annotations

import threading
import time
from typing import Generic, TypeVar

T = TypeVar("T")


class SpscRingBuffer(Generic[T]):
    def __init__(self, capacity: int) -> None:
        if capacity < 2 or capacity.bit_count() != 1:
            raise ValueError("power of two")
        self._slots: list[T | None] = [None] * capacity
        self._mask = capacity - 1
        self._tail = 0            # written by the producer only
        self._head = 0            # written by the consumer only
        self._cached_head = 0     # the producer's possibly stale copy of head
        self._cached_tail = 0     # the consumer's possibly stale copy of tail

    def offer(self, value: T) -> bool:
        """Producer thread only. False when the buffer is full."""
        t = self._tail
        if t - self._cached_head == len(self._slots):     # looks full: refresh the consumer's position
            self._cached_head = self._head
            if t - self._cached_head == len(self._slots):
                return False
        self._slots[t & self._mask] = value               # write the slot first ...
        self._tail = t + 1                                # ... then publish it
        return True

    def poll(self) -> T | None:
        """Consumer thread only. None when the buffer is empty."""
        h = self._head
        if h == self._cached_tail:
            self._cached_tail = self._tail
            if h == self._cached_tail:
                return None
        i = h & self._mask
        v = self._slots[i]
        self._slots[i] = None                             # drop the reference: refcounting frees it
        self._head = h + 1                                # hand the slot back to the producer
        return v

    def __len__(self) -> int:
        return self._tail - self._head


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    r: SpscRingBuffer[int] = SpscRingBuffer(4)
    assert r.poll() is None
    for i in range(4):
        assert r.offer(i)
    assert not r.offer(99), "full: the producer may not lap the consumer"
    assert r.poll() == 0 and r.offer(4) and len(r) == 4
    for i in range(1, 5):
        assert r.poll() == i
    assert r.poll() is None

    # Wrap-around many times: the slot is always sequence & 3.
    for i in range(1_000_000):
        assert r.offer(i)
        assert r.poll() == i

    try:
        SpscRingBuffer(6)
        raise AssertionError("6 is not a power of two")
    except ValueError:
        pass

    # Two threads: the consumer must see 0, 1, 2, ... with no gap and no repeat.
    n = 2_000_000
    ring: SpscRingBuffer[int] = SpscRingBuffer(1024)
    result = [0, 0]

    def consumer() -> None:
        expect = 0
        while expect < n:
            v = ring.poll()
            if v is None:
                time.sleep(0)
                continue
            if v != expect:
                result[1] = -1
                return
            expect += 1
        result[0] = expect

    def producer() -> None:
        i = 0
        while i < n:
            if ring.offer(i):
                i += 1
            else:
                time.sleep(0)

    ts = [threading.Thread(target=consumer), threading.Thread(target=producer)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    assert result[1] == 0, "consumer saw a value out of order"
    assert result[0] == n and ring.poll() is None
    print(f"SpscRingBuffer: OK ({n} values from one producer thread to one consumer, in order)")
