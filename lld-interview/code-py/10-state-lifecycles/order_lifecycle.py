"""An order's lifecycle driven by one transition table.

Mirrors code/10-state-lifecycles/OrderLifecycle.java and page 10 (State and lifecycles).
Placed -> Paid -> Packed -> Shipped -> Delivered, with cancel (from Placed or Paid; a paid
order is refunded) and return (Delivered -> Refunded, only within 7 days).
What differs in Python:
- The table is a dict keyed by (Status, Event) tuples instead of an EnumMap of EnumMaps.
- The result is a small union of two frozen dataclasses (Moved | Refused), checked with
  match, in place of Java's sealed interface.
- There is no java.time.Clock; the order takes a `now` callable, and the test passes a
  FakeClock object whose __call__ returns a time it controls.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from enum import Enum
from typing import Callable


class Status(Enum):
    PLACED = "PLACED"
    PAID = "PAID"
    PACKED = "PACKED"
    SHIPPED = "SHIPPED"
    DELIVERED = "DELIVERED"
    CANCELLED = "CANCELLED"
    REFUNDED = "REFUNDED"


class Event(Enum):
    PAY = "PAY"
    PACK = "PACK"
    SHIP = "SHIP"
    DELIVER = "DELIVER"
    CANCEL = "CANCEL"
    RETURN = "RETURN"


# ---------------- the transition table ----------------
TABLE: dict[tuple[Status, Event], Status] = {
    (Status.PLACED, Event.PAY): Status.PAID,
    (Status.PLACED, Event.CANCEL): Status.CANCELLED,
    (Status.PAID, Event.PACK): Status.PACKED,
    (Status.PAID, Event.CANCEL): Status.CANCELLED,
    (Status.PACKED, Event.SHIP): Status.SHIPPED,
    (Status.SHIPPED, Event.DELIVER): Status.DELIVERED,
    (Status.DELIVERED, Event.RETURN): Status.REFUNDED,
}


def is_final(s: Status) -> bool:
    return not any(frm is s for frm, _ in TABLE)


@dataclass(frozen=True)
class Cmd:
    event: Event
    actor: str
    amount: int = 0
    tracking: str | None = None
    reason: str | None = None


@dataclass(frozen=True)
class Transition:
    seq: int
    at: datetime
    actor: str
    frm: Status
    to: Status
    event: Event
    amount: int
    tracking: str | None
    reason: str | None


@dataclass(frozen=True)
class Moved:
    frm: Status
    to: Status


@dataclass(frozen=True)
class Refused:
    state: Status
    event: Event
    reason: str


Result = Moved | Refused


class IllegalTransition(Exception):
    def __init__(self, refused: Refused) -> None:
        super().__init__(refused.reason)
        self.refused = refused


RETURN_WINDOW = timedelta(days=7)


# a guard returns None when the move may go ahead, else the reason it may not
def _pay_guard(o: Order, c: Cmd) -> str | None:
    return None if c.amount == o.total else f"amount {c.amount} does not match total {o.total}"


def _ship_guard(o: Order, c: Cmd) -> str | None:
    return None if c.tracking and c.tracking.strip() else "a shipped order needs a tracking id"


def _return_guard(o: Order, c: Cmd) -> str | None:
    assert o.delivered_at is not None
    return None if o.now() - o.delivered_at <= RETURN_WINDOW else "the 7-day return window has closed"


GUARDS: dict[Event, Callable[[Order, Cmd], str | None]] = {
    Event.PAY: _pay_guard,
    Event.SHIP: _ship_guard,
    Event.RETURN: _return_guard,
}


@dataclass
class Order:
    id: str
    total: int  # paise
    now: Callable[[], datetime]
    status: Status = Status.PLACED
    paid: int = 0
    refunded: int = 0
    tracking: str | None = None
    delivered_at: datetime | None = None
    history: list[Transition] = field(default_factory=list)

    def handle(self, c: Cmd) -> Result:
        to = TABLE.get((self.status, c.event))
        if to is None:
            return Refused(self.status, c.event, f"cannot {c.event.value} when {self.status.value}")
        guard = GUARDS.get(c.event)
        why = guard(self, c) if guard else None
        if why is not None:
            return Refused(self.status, c.event, why)
        t = Transition(len(self.history) + 1, self.now(), c.actor, self.status, to,
                       c.event, c.amount, c.tracking, c.reason)
        frm = self.status
        self.apply(t)
        self.history.append(t)  # same transaction as the status, in a database
        self.check_invariants()
        return Moved(frm, to)

    def fire(self, c: Cmd) -> None:
        match self.handle(c):
            case Refused() as r:
                raise IllegalTransition(r)

    def apply(self, t: Transition) -> None:
        """The actions: field changes for one accepted transition. No checks."""
        match t.event:
            case Event.PAY:
                self.paid = t.amount
            case Event.SHIP:
                self.tracking = t.tracking
            case Event.DELIVER:
                self.delivered_at = t.at
            case Event.CANCEL | Event.RETURN:
                self.refunded = self.paid
            case Event.PACK:
                pass
        self.status = t.to

    def check_invariants(self) -> None:
        s = self.status
        was_paid = s not in (Status.PLACED, Status.CANCELLED)
        if was_paid and self.paid != self.total:
            _broken(f"a {s.value} order is paid in full")
        if s in (Status.SHIPPED, Status.DELIVERED, Status.REFUNDED) and self.tracking is None:
            _broken(f"a {s.value} order has a tracking id")
        if s is Status.DELIVERED and self.delivered_at is None:
            _broken("a delivered order has a delivery time")
        if self.refunded > self.paid:
            _broken("never refund more than was paid")
        if s in (Status.REFUNDED, Status.CANCELLED) and self.refunded != self.paid:
            _broken("a closed order owes nothing")

    @staticmethod
    def replay(oid: str, total: int, now: Callable[[], datetime], history: list[Transition]) -> Order:
        """Event sourcing: the current state is a fold over the history."""
        o = Order(oid, total, now)
        for t in history:
            o.apply(t)
            o.history.append(t)
        return o


def _broken(rule: str) -> None:
    raise RuntimeError(f"invariant broken: {rule}")


class FakeClock:
    """A clock a test can move forward."""

    def __init__(self, start: datetime) -> None:
        self.t = start

    def __call__(self) -> datetime:
        return self.t

    def advance(self, d: timedelta) -> None:
        self.t += d


# ---------------- test helpers ----------------
TOTAL = 49_900  # ₹499


def valid_cmd(e: Event) -> Cmd:
    return {
        Event.PAY: Cmd(e, "asha", amount=TOTAL),
        Event.SHIP: Cmd(e, "warehouse", tracking="TRK-7"),
        Event.CANCEL: Cmd(e, "asha", reason="changed my mind"),
        Event.PACK: Cmd(e, "warehouse"),
        Event.DELIVER: Cmd(e, "courier"),
        Event.RETURN: Cmd(e, "asha"),
    }[e]


PATH = {
    Status.PLACED: [],
    Status.PAID: [Event.PAY],
    Status.PACKED: [Event.PAY, Event.PACK],
    Status.SHIPPED: [Event.PAY, Event.PACK, Event.SHIP],
    Status.DELIVERED: [Event.PAY, Event.PACK, Event.SHIP, Event.DELIVER],
    Status.CANCELLED: [Event.CANCEL],
    Status.REFUNDED: [Event.PAY, Event.PACK, Event.SHIP, Event.DELIVER, Event.RETURN],
}


def order_in(s: Status, clock: FakeClock) -> Order:
    o = Order("O-1", TOTAL, clock)
    for e in PATH[s]:
        o.fire(valid_cmd(e))
    assert o.status is s
    return o


# the spec, written out by hand: row = state, column = event in Event order, '-' = refused
EXPECTED = """
PLACED     PAID  -       -        -          CANCELLED  -
PAID       -     PACKED  -        -          CANCELLED  -
PACKED     -     -       SHIPPED  -          -          -
SHIPPED    -     -       -        DELIVERED  -          -
DELIVERED  -     -       -        -          -          REFUNDED
CANCELLED  -     -       -        -          -          -
REFUNDED   -     -       -        -          -          -
"""


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    clock = FakeClock(datetime(2026, 3, 2, 10, 0, tzinfo=timezone.utc))

    # 1. every (state, event) pair: 7 x 6 = 42, compared with the hand-written grid
    allowed = refused = 0
    for row in EXPECTED.strip().splitlines():
        cells = row.split()
        s = Status(cells[0])
        for i, e in enumerate(Event):
            want = cells[1 + i]
            o = order_in(s, clock)
            before = len(o.history)
            r = o.handle(valid_cmd(e))
            if want == "-":
                assert isinstance(r, Refused), f"{s} + {e} must be refused"
                assert o.status is s and len(o.history) == before, "a refusal changes nothing"
                refused += 1
            else:
                assert r == Moved(s, Status(want)), f"{s} + {e} -> {want}"
                assert len(o.history) == before + 1, "every move is audited"
                allowed += 1
    assert (allowed, refused) == (7, 35)
    assert is_final(Status.CANCELLED) and is_final(Status.REFUNDED) and not is_final(Status.DELIVERED)

    # 2. guards
    g = Order("O-2", TOTAL, clock)
    assert g.handle(Cmd(Event.PAY, "asha", amount=40_000)) == Refused(
        Status.PLACED, Event.PAY, "amount 40000 does not match total 49900")
    g.fire(Cmd(Event.PAY, "asha", amount=TOTAL))
    g.fire(Cmd(Event.PACK, "warehouse"))
    r2 = g.handle(Cmd(Event.SHIP, "warehouse", tracking=""))
    assert isinstance(r2, Refused) and r2.reason == "a shipped order needs a tracking id"
    g.fire(Cmd(Event.SHIP, "warehouse", tracking="TRK-9"))
    g.fire(Cmd(Event.DELIVER, "courier"))
    clock.advance(timedelta(days=8))
    r3 = g.handle(Cmd(Event.RETURN, "asha"))
    assert isinstance(r3, Refused) and r3.reason == "the 7-day return window has closed"
    w = order_in(Status.DELIVERED, clock)
    clock.advance(timedelta(days=7))
    assert isinstance(w.handle(Cmd(Event.RETURN, "asha")), Moved), "day 7 is still inside the window"

    # 3. exception style
    x = order_in(Status.PACKED, clock)
    try:
        x.fire(Cmd(Event.CANCEL, "asha", reason="too slow"))
        assert False
    except IllegalTransition as e:
        assert str(e) == "cannot CANCEL when PACKED" and e.refused.state is Status.PACKED

    # 4. actions
    c1 = order_in(Status.PAID, clock)
    c1.fire(Cmd(Event.CANCEL, "asha", reason="found it cheaper"))
    assert c1.refunded == TOTAL
    c2 = order_in(Status.PLACED, clock)
    c2.fire(Cmd(Event.CANCEL, "asha"))
    assert c2.refunded == 0 and c2.paid == 0

    # 5. invariants catch a status set directly
    bad = order_in(Status.PACKED, clock)
    bad.status = Status.SHIPPED
    try:
        bad.check_invariants()
        assert False
    except RuntimeError as e:
        assert "tracking id" in str(e)

    # 6. the audit trail
    clock.advance(timedelta(hours=1))
    a = Order("O-3", TOTAL, clock)
    a.fire(Cmd(Event.PAY, "asha", amount=TOTAL))
    clock.advance(timedelta(minutes=30))
    a.fire(Cmd(Event.CANCEL, "asha", reason="ordered twice by mistake"))
    last = a.history[1]
    assert len(a.history) == 2 and last.seq == 2 and last.actor == "asha"
    assert (last.frm, last.to) == (Status.PAID, Status.CANCELLED)
    assert last.reason == "ordered twice by mistake"
    assert last.at - a.history[0].at == timedelta(minutes=30)

    # 7. replay
    full = order_in(Status.REFUNDED, clock)
    back = Order.replay(full.id, full.total, clock, full.history)
    assert (back.status, back.paid, back.refunded) == (Status.REFUNDED, TOTAL, TOTAL)
    assert back.tracking == "TRK-7" and back.delivered_at == full.delivered_at
    back.check_invariants()
    half = Order.replay(full.id, full.total, clock, full.history[:3])
    assert half.status is Status.SHIPPED

    print("pairs: 42 tried, 7 allowed, 35 refused, refusals change nothing")
    print("guards: wrong amount, missing tracking id, return after 8 days refused")
    print("audit: PAID -> CANCELLED by asha, 30 min after paying")
    print("replay: 5 transitions rebuild REFUNDED; 3 rebuild SHIPPED")
    print("order_lifecycle: OK")


if __name__ == "__main__":
    main()
