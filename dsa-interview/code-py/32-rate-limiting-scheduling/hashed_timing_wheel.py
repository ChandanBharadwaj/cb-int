"""Hashed timing wheel: timers in a ring of slots, one clock hand. O(1) schedule and cancel.

Mirrors code/32-rate-limiting-scheduling/HashedTimingWheel.java and page 32 #wheel.
Python difference: tasks are plain callables; like the Java version it is single-threaded
(asyncio's loop uses a heap instead; a wheel pays off with very many short timers).
"""
from __future__ import annotations

import random
from collections.abc import Callable


class Timeout:
    __slots__ = ("task", "rounds", "prev", "next")

    def __init__(self, task: Callable[[], object] | None) -> None:
        self.task = task
        self.rounds = 0                          # full turns of the wheel still to wait
        self.prev: Timeout | None = None         # neighbours in the slot's doubly linked list
        self.next: Timeout | None = None

    def is_pending(self) -> bool:
        return self.prev is not None


class HashedTimingWheel:
    def __init__(self, slot_count: int) -> None:
        if slot_count <= 0 or slot_count & (slot_count - 1):
            raise ValueError("slot count must be a power of two")
        self.slots: list[Timeout] = []           # each slot: a circular list around a dummy head
        for _ in range(slot_count):
            h = Timeout(None)
            h.prev = h.next = h
            self.slots.append(h)
        self.mask = slot_count - 1
        self.tick = 0                            # ticks passed = where the hand is
        self.size = 0

    def schedule(self, task: Callable[[], object], delay_ticks: int) -> Timeout:
        """Run `task` after `delay_ticks` ticks (at least 1). O(1)."""
        delay = max(1, delay_ticks)
        t = Timeout(task)
        t.rounds = (delay - 1) // len(self.slots)            # 0 if reached within one turn
        head = self.slots[(self.tick + delay) & self.mask]   # the slot the hand is on when due
        t.prev, t.next = head.prev, head                     # append at the tail
        head.prev.next = t
        head.prev = t
        self.size += 1
        return t

    def cancel(self, t: Timeout) -> bool:
        """Remove a pending timer. O(1): unlink it, no search."""
        if t.prev is None:
            return False                                     # already fired or cancelled
        t.prev.next = t.next
        t.next.prev = t.prev
        t.prev = t.next = None
        self.size -= 1
        return True

    def advance(self) -> int:
        """Move the hand one slot and run every timer in it that has no rounds left."""
        self.tick += 1
        head = self.slots[self.tick & self.mask]
        due: list[Timeout] = []
        t = head.next
        while t is not head:
            if t.rounds == 0:
                due.append(t)
            else:
                t.rounds -= 1                                # not yet: one turn fewer to wait
            t = t.next
        for t in due:
            self.cancel(t)                                   # unlink first, so a task may schedule safely
        for t in due:
            t.task()
        return len(due)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    wheel = HashedTimingWheel(8)
    fired: list[str] = []
    wheel.schedule(lambda: fired.append(f"a@{wheel.tick}"), 3)
    wheel.schedule(lambda: fired.append(f"b@{wheel.tick}"), 8)    # one turn: same slot as the hand
    wheel.schedule(lambda: fired.append(f"c@{wheel.tick}"), 11)   # same slot as a, one round later
    gone = wheel.schedule(lambda: fired.append("never"), 5)
    assert wheel.cancel(gone) and not wheel.cancel(gone) and not gone.is_pending()
    for _ in range(12):
        wheel.advance()
    assert fired == ["a@3", "b@8", "c@11"], fired
    assert wheel.size == 0

    # A task may schedule a new timer into the slot being processed without it firing early.
    w2 = HashedTimingWheel(8)
    refired_at = [-1]

    def set_refired() -> None:
        refired_at[0] = w2.tick

    w2.schedule(lambda: w2.schedule(set_refired, 8), 4)
    w2.schedule(lambda: None, 4)
    for _ in range(20):
        w2.advance()
    assert refired_at[0] == 12, f"rescheduled timer fired at {refired_at[0]}"

    # 20,000 random timers on 64 slots: each fires at exactly its deadline, cancelled ones never.
    big = HashedTimingWheel(64)
    rnd = random.Random(32)
    n, cancelled = 20_000, 0
    fired_at, deadline = [-1] * n, [0] * n
    handles: list[Timeout] = []

    def make_task(i: int) -> Callable[[], None]:
        def task() -> None:
            fired_at[i] = big.tick
        return task

    for i in range(n):
        if i % 4 == 0:
            big.advance()                                    # timers arrive while the hand moves
        delay = 1 + rnd.randrange(1000)
        deadline[i] = big.tick + delay
        handles.append(big.schedule(make_task(i), delay))
    for i in range(0, n, 7):
        if big.cancel(handles[i]):
            cancelled += 1
            deadline[i] = -1
    while big.size > 0:
        big.advance()
    for i in range(n):
        assert fired_at[i] == deadline[i], f"timer {i} fired at {fired_at[i]}, due {deadline[i]}"

    print(f"HashedTimingWheel: OK ({n - cancelled} timers fired on their exact tick, {cancelled} cancelled in O(1))")
