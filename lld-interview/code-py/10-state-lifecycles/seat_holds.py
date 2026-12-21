"""Seat holds that expire, with an injected clock.

Mirrors code/10-state-lifecycles/SeatHolds.java and page 10 (State and lifecycles).
A hold is HELD for 10 minutes, then CONFIRMED, RELEASED or EXPIRED. Lazy expiry (whoever
reads a stale hold expires it) and a sweeper (one pass over every stale hold) both turn a
stale HELD into EXPIRED. Every change is a compare-and-set, move(expected, nxt).
The confirm-vs-expire race: a plain write after a slow card payment sells the seat twice;
a compare-and-set write loses and voids the card.
What differs in Python:
- The clock is a callable returning a datetime; the test passes a FakeClock.
- Each hold has a threading.Lock for its compare-and-set. The GIL does not make
  "check status, then set it" one step, so the lock is still needed.
"""
from __future__ import annotations

import itertools
import threading
from datetime import datetime, timedelta, timezone
from enum import Enum
from typing import Callable


class HoldStatus(Enum):
    HELD = "HELD"
    CONFIRMED = "CONFIRMED"
    EXPIRED = "EXPIRED"
    RELEASED = "RELEASED"


class Hold:
    def __init__(self, hid: str, seat: str, customer: str, expires_at: datetime) -> None:
        self.id, self.seat, self.customer, self.expires_at = hid, seat, customer, expires_at
        self._status = HoldStatus.HELD
        self._lock = threading.Lock()

    @property
    def status(self) -> HoldStatus:
        return self._status

    def move(self, expected: HoldStatus, nxt: HoldStatus) -> bool:
        """Compare-and-set: UPDATE holds SET status = nxt WHERE id = ? AND status = expected."""
        with self._lock:
            if self._status is not expected:
                return False
            self._status = nxt
            return True

    def overwrite(self, nxt: HoldStatus) -> None:  # the bug: no check
        self._status = nxt


class BookingService:
    def __init__(self, now: Callable[[], datetime], hold_for: timedelta) -> None:
        self.now, self.hold_for = now, hold_for
        self.holds: dict[str, Hold] = {}
        self.log: list[str] = []
        self._seq = itertools.count(1)
        self._lock = threading.Lock()

    def live(self, h: Hold) -> bool:
        return self.now() < h.expires_at

    def expire(self, h: Hold, by: str) -> None:
        if h.move(HoldStatus.HELD, HoldStatus.EXPIRED):
            self.log.append(f"{h.id} EXPIRED by {by}")

    def read(self, hid: str) -> Hold:
        """Lazy expiry: reading a stale hold expires it."""
        h = self.holds[hid]
        if h.status is HoldStatus.HELD and not self.live(h):
            self.expire(h, "read")
        return h

    def owners(self, seat: str) -> list[Hold]:
        out = []
        for h in list(self.holds.values()):
            if h.seat != seat:
                continue
            self.read(h.id)
            if h.status in (HoldStatus.HELD, HoldStatus.CONFIRMED):
                out.append(h)
        return out

    def hold(self, seat: str, customer: str) -> Hold | None:
        with self._lock:
            if self.owners(seat):
                return None
            h = Hold(f"h-{next(self._seq)}", seat, customer, self.now() + self.hold_for)
            self.holds[h.id] = h
            self.log.append(f"{h.id} HELD {seat} for {customer}")
            return h

    def confirm(self, hid: str) -> str:
        return self.confirm_safe(hid, lambda: None, lambda: None)

    def release(self, hid: str) -> str:
        return "released" if self.holds[hid].move(HoldStatus.HELD, HoldStatus.RELEASED) else "refused"

    def sweep(self) -> int:
        n = 0
        for h in list(self.holds.values()):
            if h.status is HoldStatus.HELD and not self.live(h):
                self.expire(h, "sweeper")
                n += 1
        return n

    def confirm_plain(self, hid: str, charge_card: Callable[[], None]) -> str:
        """BAD: check, charge, then write without checking again."""
        h = self.read(hid)
        if h.status is not HoldStatus.HELD:
            return f"refused: hold is {h.status.value}"
        charge_card()
        h.overwrite(HoldStatus.CONFIRMED)
        return "confirmed"

    def confirm_safe(self, hid: str, charge_card: Callable[[], None], void_card: Callable[[], None]) -> str:
        """GOOD: the final write is a compare-and-set; the loser undoes its side effect."""
        h = self.read(hid)
        if h.status is not HoldStatus.HELD:
            return f"refused: hold is {h.status.value}"
        charge_card()
        if h.move(HoldStatus.HELD, HoldStatus.CONFIRMED):
            self.log.append(f"{h.id} CONFIRMED")
            return "confirmed"
        void_card()
        return f"refused: hold became {h.status.value} during payment"


class FakeClock:
    def __init__(self, start: datetime) -> None:
        self.t = start

    def __call__(self) -> datetime:
        return self.t

    def advance(self, d: timedelta) -> None:
        self.t += d


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    clock = FakeClock(datetime(2026, 3, 2, 18, 0, tzinfo=timezone.utc))
    b = BookingService(clock, timedelta(minutes=10))

    # 1. confirm inside the 10 minutes
    a5 = b.hold("A5", "asha")
    assert a5 is not None and b.hold("A5", "ravi") is None
    clock.advance(timedelta(minutes=9))
    assert b.confirm(a5.id) == "confirmed" and a5.status is HoldStatus.CONFIRMED

    # 2. at exactly 10 minutes the hold has expired
    b1 = b.hold("B1", "asha")
    assert b1 is not None
    clock.advance(timedelta(minutes=10))
    assert b.confirm(b1.id) == "refused: hold is EXPIRED"

    # 3. lazy expiry
    c1 = b.hold("C1", "asha")
    assert c1 is not None
    clock.advance(timedelta(minutes=11))
    assert c1.status is HoldStatus.HELD, "nothing ran at 10 minutes"
    assert not b.owners("C1") and c1.status is HoldStatus.EXPIRED, "the read expired it"
    assert b.hold("C1", "ravi") is not None

    # 4. the sweeper
    d1, d2 = b.hold("D1", "asha"), b.hold("D2", "meera")
    assert d1 is not None and d2 is not None
    clock.advance(timedelta(minutes=12))
    swept = b.sweep()
    assert d1.status is HoldStatus.EXPIRED and d2.status is HoldStatus.EXPIRED and swept >= 2
    assert b.sweep() == 0

    # 5. release, then a late confirm
    e1 = b.hold("E1", "asha")
    assert e1 is not None
    assert b.release(e1.id) == "released" and b.confirm(e1.id) == "refused: hold is RELEASED"

    # 6. the race, step by step
    for safe in (False, True):
        s = BookingService(clock, timedelta(minutes=10))
        mine = s.hold("A7", "asha")
        assert mine is not None
        clock.advance(timedelta(minutes=9, seconds=59))
        voided = []

        def slow_card(s: BookingService = s) -> None:
            clock.advance(timedelta(seconds=2))
            s.sweep()
            assert s.hold("A7", "ravi") is not None, "the seat looked free, so ravi took it"

        if safe:
            r = s.confirm_safe(mine.id, slow_card, lambda: voided.append(1))
            assert r == "refused: hold became EXPIRED during payment"
            assert len(s.owners("A7")) == 1 and voided == [1]
        else:
            r = s.confirm_plain(mine.id, slow_card)
            assert r == "confirmed" and len(s.owners("A7")) == 2, "plain write: A7 sold twice"

    # 7. real threads: confirm and the sweeper hit the same hold at once
    wins = {"confirmed": 0, "expired": 0}
    for rnd in range(300):
        s = BookingService(clock, timedelta(minutes=10))
        h = s.hold(f"Z{rnd}", "asha")
        assert h is not None
        charged, voided2, result = [], [], []
        go = threading.Event()

        def payer(s: BookingService = s, h: Hold = h) -> None:
            go.wait()
            result.append(s.confirm_safe(h.id, lambda: charged.append(1), lambda: voided2.append(1)))

        def sweeper(s: BookingService = s, h: Hold = h) -> None:
            go.wait()
            s.expire(h, "sweeper")

        ts = [threading.Thread(target=payer), threading.Thread(target=sweeper)]
        for t in ts:
            t.start()
        go.set()
        for t in ts:
            t.join()
        end = h.status
        assert end in (HoldStatus.CONFIRMED, HoldStatus.EXPIRED)
        assert (end is HoldStatus.CONFIRMED) == (result[0] == "confirmed")
        assert len(charged) - len(voided2) == (1 if end is HoldStatus.CONFIRMED else 0)
        wins["confirmed" if end is HoldStatus.CONFIRMED else "expired"] += 1
    assert sum(wins.values()) == 300

    print("confirm at 9 min: confirmed; at 10 min: refused (expired)")
    print("lazy: HELD until read at 11 min; sweeper: 2 expired, second pass 0")
    print("race: plain write sells A7 twice; compare-and-set refuses and voids the card")
    print(f"threads: 300 rounds, exactly one winner each ({wins['confirmed']} confirmed, {wins['expired']} expired)")
    print("seat_holds: OK")


if __name__ == "__main__":
    main()
