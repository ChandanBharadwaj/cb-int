"""Two ways to write one lifecycle, after a new state "on hold" was added.

Mirrors code/10-state-lifecycles/OrderStates.java and page 10 (State and lifecycles).
A. Enum + transition table: ON_HOLD is one member, two events and three table rows.
B. State objects: one frozen dataclass per state, carrying only that state's data.
   OnHold is one new class plus hold() on Paid.
What differs in Python:
- There are no sealed types. The union alias `OrderState` lists the classes, and a type
  checker such as mypy can flag a `match` that misses one (with assert_never); plain
  Python only finds out when the missing case runs.
- Enum members cannot override methods one by one, so the enum version keeps the table.
- Python Enums are stored by value (a string here), so there is no ordinal trap; the
  file still shows why a position number is a bad column value.
"""
from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import assert_never


# ================= A. enum + table =================
class Status(Enum):
    PLACED = "PLACED"
    PAID = "PAID"
    ON_HOLD = "ON_HOLD"
    PACKED = "PACKED"
    SHIPPED = "SHIPPED"
    DELIVERED = "DELIVERED"
    CANCELLED = "CANCELLED"


class Event(Enum):
    PAY = "PAY"
    HOLD = "HOLD"
    RELEASE = "RELEASE"
    PACK = "PACK"
    SHIP = "SHIP"
    DELIVER = "DELIVER"
    CANCEL = "CANCEL"


TABLE = {
    (Status.PLACED, Event.PAY): Status.PAID,
    (Status.PLACED, Event.CANCEL): Status.CANCELLED,
    (Status.PAID, Event.PACK): Status.PACKED,
    (Status.PAID, Event.CANCEL): Status.CANCELLED,
    (Status.PAID, Event.HOLD): Status.ON_HOLD,          # new
    (Status.ON_HOLD, Event.RELEASE): Status.PAID,       # new
    (Status.ON_HOLD, Event.CANCEL): Status.CANCELLED,   # new
    (Status.PACKED, Event.SHIP): Status.SHIPPED,
    (Status.SHIPPED, Event.DELIVER): Status.DELIVERED,
}


def transition(s: Status, e: Event) -> Status:
    to = TABLE.get((s, e))
    if to is None:
        raise RuntimeError(f"cannot {e.value} when {s.value}")
    return to


LABELS = {
    Status.PLACED: "Waiting for payment",
    Status.PAID: "Paid",
    Status.ON_HOLD: "Being checked",
    Status.PACKED: "Packed",
    Status.SHIPPED: "On its way",
    Status.DELIVERED: "Delivered",
    Status.CANCELLED: "Cancelled",
}
assert set(LABELS) == set(Status), "every state needs a label"


# ================= B. state objects =================
class _State:
    def pay(self, amount: int) -> OrderState:
        raise self._refuse("pay")

    def hold(self, why: str) -> OrderState:
        raise self._refuse("hold")

    def release(self) -> OrderState:
        raise self._refuse("release")

    def pack(self) -> OrderState:
        raise self._refuse("pack")

    def ship(self, tracking: str) -> OrderState:
        raise self._refuse("ship")

    def deliver(self) -> OrderState:
        raise self._refuse("deliver")

    def cancel(self) -> OrderState:
        raise self._refuse("cancel")

    def _refuse(self, what: str) -> RuntimeError:
        return RuntimeError(f"cannot {what} when {type(self).__name__}")


@dataclass(frozen=True)
class Placed(_State):
    def pay(self, amount: int) -> OrderState:
        return Paid(amount)

    def cancel(self) -> OrderState:
        return Cancelled(0)


@dataclass(frozen=True)
class Paid(_State):
    amount: int

    def pack(self) -> OrderState:
        return Packed(self.amount)

    def cancel(self) -> OrderState:
        return Cancelled(self.amount)

    def hold(self, why: str) -> OrderState:  # new
        return OnHold(self.amount, why)


@dataclass(frozen=True)
class OnHold(_State):  # new
    amount: int
    why: str

    def release(self) -> OrderState:
        return Paid(self.amount)

    def cancel(self) -> OrderState:
        return Cancelled(self.amount)


@dataclass(frozen=True)
class Packed(_State):
    amount: int

    def ship(self, tracking: str) -> OrderState:
        return Shipped(self.amount, tracking)


@dataclass(frozen=True)
class Shipped(_State):
    amount: int
    tracking: str

    def __post_init__(self) -> None:  # the invariant lives in the type
        if not self.tracking or not self.tracking.strip():
            raise ValueError("a shipped order needs a tracking id")

    def deliver(self) -> OrderState:
        return Delivered(self.amount, self.tracking)


@dataclass(frozen=True)
class Delivered(_State):
    amount: int
    tracking: str


@dataclass(frozen=True)
class Cancelled(_State):
    refunded: int


OrderState = Placed | Paid | OnHold | Packed | Shipped | Delivered | Cancelled


def label(s: OrderState) -> str:
    match s:
        case Placed():
            return "Waiting for payment"
        case Paid():
            return "Paid"
        case OnHold(why=why):
            return f"Being checked: {why}"
        case Packed():
            return "Packed"
        case Shipped(tracking=t):
            return f"On its way, tracking {t}"
        case Delivered():
            return "Delivered"
        case Cancelled(refunded=r):
            return "Cancelled and refunded" if r > 0 else "Cancelled"
        case _:
            assert_never(s)


# ================= storing the state in a column =================
@dataclass(frozen=True)
class Row:
    status: str
    amount: int = 0
    tracking: str | None = None
    hold_reason: str | None = None


def to_row(s: OrderState) -> Row:
    match s:
        case Placed():
            return Row("PLACED")
        case Paid(amount=a):
            return Row("PAID", a)
        case OnHold(amount=a, why=w):
            return Row("ON_HOLD", a, hold_reason=w)
        case Packed(amount=a):
            return Row("PACKED", a)
        case Shipped(amount=a, tracking=t):
            return Row("SHIPPED", a, t)
        case Delivered(amount=a, tracking=t):
            return Row("DELIVERED", a, t)
        case Cancelled(refunded=r):
            return Row("CANCELLED", r)
        case _:
            assert_never(s)


def from_row(r: Row) -> OrderState:
    match r.status:
        case "PLACED":
            return Placed()
        case "PAID":
            return Paid(r.amount)
        case "ON_HOLD":
            assert r.hold_reason is not None
            return OnHold(r.amount, r.hold_reason)
        case "PACKED":
            return Packed(r.amount)
        case "SHIPPED":
            assert r.tracking is not None
            return Shipped(r.amount, r.tracking)
        case "DELIVERED":
            assert r.tracking is not None
            return Delivered(r.amount, r.tracking)
        case "CANCELLED":
            return Cancelled(r.amount)
    raise ValueError(f"unknown status {r.status}")


def refused(fn) -> bool:
    try:
        fn()
        return False
    except RuntimeError:
        return True


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # A. enum + table
    s = transition(transition(Status.PLACED, Event.PAY), Event.HOLD)
    assert s is Status.ON_HOLD and LABELS[s] == "Being checked"
    assert refused(lambda: transition(Status.ON_HOLD, Event.PACK))
    s = transition(transition(s, Event.RELEASE), Event.PACK)
    assert s is Status.PACKED
    assert refused(lambda: transition(Status.PACKED, Event.HOLD))

    # B. state objects
    o = Placed().pay(49_900).hold("card used in two cities")
    assert o == OnHold(49_900, "card used in two cities")
    assert label(o) == "Being checked: card used in two cities"
    assert refused(o.pack)
    o = o.release().pack().ship("TRK-7")
    assert isinstance(o, Shipped) and o.tracking == "TRK-7"
    assert label(o) == "On its way, tracking TRK-7"
    try:
        Placed().pay(1).pack().ship(" ")
        assert False
    except ValueError as e:
        assert "tracking id" in str(e)
    assert Placed().pay(49_900).cancel() == Cancelled(49_900)

    # the column round trip
    for st in (Placed(), OnHold(100, "check"), Shipped(100, "TRK-1"), Cancelled(0)):
        assert from_row(to_row(st)) == st, st
    assert to_row(OnHold(49_900, "check")) == Row("ON_HOLD", 49_900, None, "check")

    # a position number changes meaning when a member is inserted; the name does not
    members = list(Status)
    stored_before_on_hold = 2  # meant PACKED when the row was written
    assert members[stored_before_on_hold] is Status.ON_HOLD
    assert Status("PACKED") is Status.PACKED

    print("enum: PLACED -> PAID -> ON_HOLD -> PAID -> PACKED; pack when ON_HOLD refused")
    print("objects: OnHold(why) -> Paid -> Packed -> Shipped(TRK-7); blank tracking rejected")
    print("column: stored by name; position 2 changed meaning when ON_HOLD was added")
    print("order_states: OK")


if __name__ == "__main__":
    main()
