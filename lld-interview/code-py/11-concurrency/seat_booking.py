"""The double-booking race and four fixes.

Mirrors code/11-concurrency/SeatBooking.java and page 11 (Concurrency in LLD).
book(seat, user) is check-then-act. UnsafeBooking leaves a gap between the check and the
act; a threading.Barrier placed in that gap makes both threads finish the check before
either acts, so the unsafe version double-books every time (no luck needed).
The fixes make check-and-act one step:
- SyncBooking: one threading.Lock for the whole service;
- PerSeatLockBooking: one Lock per seat, made on demand under a small lock;
- CasBooking: a compare-and-set cell per seat (Python has no AtomicReference, so the cell
  is a tiny class with its own Lock);
- MapBooking: dict.setdefault, which runs as one call in CPython.
What differs in Python:
- The GIL lets one thread run Python code at a time, but it can switch threads between
  any two bytecodes, so "check, then put" is still two steps and still a race.
- dict.setdefault being one step is a CPython implementation detail, not a language rule;
  the lock-based fixes do not depend on it.
"""
from __future__ import annotations

import threading
import time
from dataclasses import dataclass
from typing import Callable, Protocol


@dataclass(frozen=True)
class Ticket:
    seat: str
    user: str


class Booking(Protocol):
    def book(self, seat: str, user: str) -> bool: ...
    def tickets(self) -> list[Ticket]: ...


def _nothing() -> None:
    pass


class UnsafeBooking:
    """BAD: the check and the act are two steps; another thread can run in between."""

    def __init__(self, gap: Callable[[], None] = _nothing) -> None:
        self.owner: dict[str, str] = {}
        self._tickets: list[Ticket] = []
        self.gap = gap

    def book(self, seat: str, user: str) -> bool:
        if self.owner.get(seat) is None:  # check
            self.gap()
            self.owner[seat] = user  # act: overwrites a rival
            self._tickets.append(Ticket(seat, user))
            return True
        return False

    def tickets(self) -> list[Ticket]:
        return list(self._tickets)


class SyncBooking:
    """FIX 1: one lock for the whole service."""

    def __init__(self, gap: Callable[[], None] = _nothing) -> None:
        self._owner: dict[str, str] = {}  # guarded by _lock
        self._tickets: list[Ticket] = []  # guarded by _lock
        self._lock = threading.Lock()
        self.gap = gap

    def book(self, seat: str, user: str) -> bool:
        with self._lock:
            if self._owner.get(seat) is None:
                self.gap()
                self._owner[seat] = user
                self._tickets.append(Ticket(seat, user))
                return True
            return False

    def tickets(self) -> list[Ticket]:
        with self._lock:
            return list(self._tickets)


class PerSeatLockBooking:
    """FIX 2: a lock per seat. A5 and A6 go in parallel; two users of A5 queue up."""

    def __init__(self, gap: Callable[[], None] = _nothing) -> None:
        self._locks: dict[str, threading.Lock] = {}
        self._locks_guard = threading.Lock()  # protects the dict of locks
        self._owner: dict[str, str] = {}
        self._tickets: list[Ticket] = []
        self.gap = gap

    def _lock_for(self, seat: str) -> threading.Lock:
        with self._locks_guard:
            return self._locks.setdefault(seat, threading.Lock())

    def book(self, seat: str, user: str) -> bool:
        with self._lock_for(seat):  # released on every exit, like try/finally
            if self._owner.get(seat) is None:
                self.gap()
                self._owner[seat] = user
                self._tickets.append(Ticket(seat, user))
                return True
            return False

    def tickets(self) -> list[Ticket]:
        return list(self._tickets)


class CasCell:
    """A compare-and-set cell, the Python stand-in for AtomicReference."""

    def __init__(self, value: str | None = None) -> None:
        self._value = value
        self._lock = threading.Lock()

    def get(self) -> str | None:
        return self._value

    def compare_and_set(self, expected: str | None, new: str) -> bool:
        with self._lock:
            if self._value != expected:
                return False
            self._value = new
            return True


class CasBooking:
    """FIX 3: set the owner to me only if it is still None, in one step."""

    def __init__(self) -> None:
        self._cells: dict[str, CasCell] = {}
        self._guard = threading.Lock()
        self._tickets: list[Ticket] = []

    def book(self, seat: str, user: str) -> bool:
        with self._guard:
            cell = self._cells.setdefault(seat, CasCell())
        if cell.compare_and_set(None, user):
            self._tickets.append(Ticket(seat, user))
            return True
        return False

    def tickets(self) -> list[Ticket]:
        return list(self._tickets)


class MapBooking:
    """FIX 4: setdefault returns the existing owner, or stores mine, as one call."""

    def __init__(self) -> None:
        self._owner: dict[str, str] = {}
        self._tickets: list[Ticket] = []

    def book(self, seat: str, user: str) -> bool:
        if self._owner.setdefault(seat, user) == user:
            self._tickets.append(Ticket(seat, user))
            return True
        return False

    def tickets(self) -> list[Ticket]:
        return list(self._tickets)


def count_for(b: Booking, seat: str) -> int:
    return sum(1 for t in b.tickets() if t.seat == seat)


def race(b: Booking, seat: str, n: int) -> int:
    """Start n threads together, all booking one seat; return how many were told yes."""
    go = threading.Event()
    yes: list[str] = []

    def run(user: str) -> None:
        go.wait()
        if b.book(seat, user):
            yes.append(user)  # list.append is one call

    ts = [threading.Thread(target=run, args=(f"u{i}",)) for i in range(n)]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join()
    return len(yes)


def in_parallel(make: Callable[[Callable[[], None]], Booking]) -> str:
    """Book A5 and A6 at once; the gap reports whether both bookings were inside it together."""
    meet = threading.Barrier(2)
    met: list[bool] = []

    def gap() -> None:
        try:
            meet.wait(timeout=1)
            met.append(True)
        except threading.BrokenBarrierError:
            pass  # timed out: the other booking was not inside

    b = make(gap)
    ts = [threading.Thread(target=b.book, args=("A5", "ravi")),
          threading.Thread(target=b.book, args=("A6", "meera"))]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    assert count_for(b, "A5") == 1 and count_for(b, "A6") == 1, "both seats were sold once"
    return "both inside at once" if len(met) == 2 else "one at a time"


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. the race, forced: both threads pass the check, then both act
    both_checked = threading.Barrier(2)
    unsafe = UnsafeBooking(lambda: both_checked.wait())
    ts = [threading.Thread(target=unsafe.book, args=("A5", u)) for u in ("ravi", "meera")]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    assert count_for(unsafe, "A5") == 2, "both passed the check, so A5 was sold twice"
    assert len(unsafe.owner) == 1, "the dict shows one owner: the second write overwrote the first"

    # 2. one thread at a time, the unsafe version is fine: why a single-threaded test passes
    quiet = UnsafeBooking()
    assert quiet.book("A5", "ravi") and not quiet.book("A5", "meera") and count_for(quiet, "A5") == 1

    # 3. every fix, 200 rounds of 8 threads; the locked ones sometimes sleep in the gap
    def slow_gap() -> None:
        time.sleep(0.001)

    rounds = 200
    for name in ("lock", "per-seat lock", "compare_and_set", "setdefault"):
        for r in range(rounds):
            gap = slow_gap if r % 10 == 0 else _nothing
            b: Booking
            if name == "lock":
                b = SyncBooking(gap)
            elif name == "per-seat lock":
                b = PerSeatLockBooking(gap)
            elif name == "compare_and_set":
                b = CasBooking()
            else:
                b = MapBooking()
            assert race(b, "A5", 8) == 1, f"{name}: exactly one user is told yes"
            assert count_for(b, "A5") == 1, f"{name}: exactly one ticket for A5"

    # 4. per-seat locks let different seats proceed together; one global lock does not
    per_seat = in_parallel(PerSeatLockBooking)
    glob = in_parallel(SyncBooking)
    assert per_seat == "both inside at once"
    assert glob == "one at a time"

    print("forced interleaving: unsafe check-then-act sold A5 twice; one thread at a time it never does")
    print(f"8 threads x {rounds} rounds: lock, per-seat lock, compare_and_set, setdefault each sold A5 once")
    print(f"A5 and A6 at once: per-seat locks -> {per_seat}; one global lock -> {glob}")
    print("seat_booking: OK")


if __name__ == "__main__":
    main()
