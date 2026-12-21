"""State: what pay(), ship() and cancel() do depends on where the order is.

Mirrors code/08-behavioural-patterns/StatePattern.java and page 08 (Behavioural patterns).
What differs in Python:
- Enum members cannot override methods one by one as Java enum constants can, so the
  enum version keeps a small dict of allowed moves instead.
- The state-object version is the same as in Java: one class per state; each method
  returns the next state, and the base class refuses everything by default.
"""
from __future__ import annotations

from enum import Enum


# ---------------- before ----------------
class OrderBefore:
    def __init__(self) -> None:
        self.status = "PLACED"

    def pay(self) -> None:
        if self.status == "PLACED":
            self.status = "PAID"
        else:
            raise RuntimeError(f"cannot pay when {self.status}")

    def ship(self) -> None:
        if self.status == "PAID":
            self.status = "SHIPPED"
        else:
            raise RuntimeError(f"cannot ship when {self.status}")

    def cancel(self) -> None:
        if self.status in ("PLACED", "PAID"):
            self.status = "CANCELLED"
        else:
            raise RuntimeError(f"cannot cancel when {self.status}")


# ---------------- enum states: the moves in one table ----------------
class Status(Enum):
    PLACED = "placed"
    PAID = "paid"
    SHIPPED = "shipped"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"

    def on(self, event: str) -> Status:
        nxt = _MOVES.get((self, event))
        if nxt is None:
            raise RuntimeError(f"cannot {event} when {self.name}")
        return nxt


_MOVES = {
    (Status.PLACED, "pay"): Status.PAID,
    (Status.PLACED, "cancel"): Status.CANCELLED,
    (Status.PAID, "ship"): Status.SHIPPED,
    (Status.PAID, "cancel"): Status.CANCELLED,
    (Status.SHIPPED, "deliver"): Status.DELIVERED,
}


# ---------------- state objects ----------------
class OrderState:
    name = "?"

    def pay(self, o: Order) -> OrderState:
        raise self._refuse("pay")

    def ship(self, o: Order, tracking: str) -> OrderState:
        raise self._refuse("ship")

    def deliver(self, o: Order) -> OrderState:
        raise self._refuse("deliver")

    def cancel(self, o: Order) -> OrderState:
        raise self._refuse("cancel")

    def _refuse(self, what: str) -> RuntimeError:
        return RuntimeError(f"cannot {what} when {self.name}")


class Placed(OrderState):
    name = "Placed"

    def pay(self, o: Order) -> OrderState:
        o.history.append(f"charged {o.total}")
        return Paid()

    def cancel(self, o: Order) -> OrderState:
        return Cancelled(refunded=False)


class Paid(OrderState):
    name = "Paid"

    def ship(self, o: Order, tracking: str) -> OrderState:
        return Shipped(tracking)

    def cancel(self, o: Order) -> OrderState:
        o.history.append(f"refunded {o.total}")
        return Cancelled(refunded=True)


class Shipped(OrderState):
    name = "Shipped"

    def __init__(self, tracking: str) -> None:
        self.tracking = tracking                     # data only this state has

    def deliver(self, o: Order) -> OrderState:
        o.history.append(f"delivered {self.tracking}")
        return Delivered()


class Delivered(OrderState):
    name = "Delivered"


class Cancelled(OrderState):
    name = "Cancelled"

    def __init__(self, refunded: bool) -> None:
        self.refunded = refunded


class Order:
    def __init__(self, total: int) -> None:
        self.total = total
        self._state: OrderState = Placed()
        self.history: list[str] = []

    def pay(self) -> None:
        self._state = self._state.pay(self)

    def ship(self, tracking: str) -> None:
        self._state = self._state.ship(self, tracking)

    def deliver(self) -> None:
        self._state = self._state.deliver(self)

    def cancel(self) -> None:
        self._state = self._state.cancel(self)

    @property
    def state(self) -> str:
        return self._state.name


def refused(fn) -> bool:
    try:
        fn()
        return False
    except RuntimeError:
        return True


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    ob = OrderBefore()
    ob.pay()
    ob.ship()
    assert ob.status == "SHIPPED" and refused(ob.cancel)

    s = Status.PLACED.on("pay").on("ship")
    assert s is Status.SHIPPED and refused(lambda: s.on("cancel"))
    assert Status.PAID.on("cancel") is Status.CANCELLED

    o = Order(49_900)
    o.pay()
    o.ship("TRK-7")
    assert o.state == "Shipped" and refused(o.cancel)
    o.deliver()
    assert o.state == "Delivered" and o.history == ["charged 49900", "delivered TRK-7"]

    p = Order(10_000)
    p.pay()
    p.cancel()
    assert p.state == "Cancelled" and "refunded 10000" in p.history
    q = Order(10_000)
    q.cancel()
    assert q.state == "Cancelled" and q.history == []
    try:
        q.pay()
        assert False
    except RuntimeError as e:
        assert str(e) == "cannot pay when Cancelled"

    print("enum: PLACED -> PAID -> SHIPPED; cancel when SHIPPED is refused")
    print("objects: Placed -> Paid -> Shipped(TRK-7) -> Delivered; cancel of Paid refunds")
    print("state_pattern: OK")


if __name__ == "__main__":
    main()
