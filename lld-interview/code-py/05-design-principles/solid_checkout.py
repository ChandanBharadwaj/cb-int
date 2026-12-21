"""One small shop checkout, changed requirement by requirement, with each SOLID step checked.

Mirrors code/05-design-principles/SolidCheckout.java and page 05 (Design principles).
What differs in Python:
- Interfaces are typing.Protocol classes. A class fits one by having the right methods; it does
  not have to name the protocol. @runtime_checkable lets the checks below use isinstance.
- The "does not compile" of the Java LSP fix becomes "has no refund method": a type checker such
  as mypy reports ReturnsDeskV2.refund_item(Cash(), ...) as an error; at run time it would fail.
- A one-method protocol is often a plain function: the test fakes for OrderWriter and
  ReceiptSender are a lambda and a small class.
Money is a plain int of whole rupees, as in the Java file.
"""
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import date
from typing import Protocol, runtime_checkable


@dataclass(frozen=True)
class Line:
    sku: str
    unit_rupees: int
    qty: int

    def __post_init__(self) -> None:
        if self.qty <= 0 or self.unit_rupees < 0:
            raise ValueError(f"bad line {self.sku}")

    def amount(self) -> int:
        return self.unit_rupees * self.qty


@dataclass(frozen=True)
class Cart:
    lines: tuple[Line, ...]

    def subtotal(self) -> int:
        return sum(l.amount() for l in self.lines)


# ================= S: single responsibility =================

class OrderServiceV0:
    """Before: pricing, storage and the receipt in one class."""

    def __init__(self) -> None:
        self.rows: list[str] = []    # stands in for the database
        self.outbox: list[str] = []  # stands in for the mail server

    def place_order(self, cart: Cart, coupon: str, email: str) -> str:
        total = 0                                         # pricing: marketing's rules
        for l in cart.lines:
            total += l.unit_rupees * l.qty
        if coupon == "SAVE10":
            total = total * 90 // 100
        elif coupon == "FLAT50":
            total = max(0, total - 50)
        oid = f"O-{len(self.rows) + 1}"                   # storage: the ops team's format
        self.rows.append(f"{oid};{email};{total}")
        self.outbox.append(f"{email} | Order {oid}: Rs {total}")  # receipt: support's wording
        return oid


class PriceCalculator:
    def total(self, cart: Cart, coupon: str) -> int:
        subtotal = cart.subtotal()
        if coupon == "SAVE10":
            return subtotal * 90 // 100
        if coupon == "FLAT50":
            return max(0, subtotal - 50)
        return subtotal


class OrderStore:
    def __init__(self) -> None:
        self.rows: list[str] = []

    def save(self, email: str, total: int) -> str:
        oid = f"O-{len(self.rows) + 1}"
        self.rows.append(f"{oid};{email};{total}")
        return oid


class ReceiptMailer:
    def __init__(self) -> None:
        self.outbox: list[str] = []

    def send(self, email: str, order_id: str, total: int) -> None:
        self.outbox.append(f"{email} | Order {order_id}: Rs {total}")


class CheckoutV1:
    """After S: one class per reason to change. Still creates its own helpers (see D)."""

    def __init__(self) -> None:
        self._prices = PriceCalculator()
        self.store = OrderStore()
        self.mailer = ReceiptMailer()

    def place_order(self, cart: Cart, coupon: str, email: str) -> str:
        total = self._prices.total(cart, coupon)
        oid = self.store.save(email, total)
        self.mailer.send(email, oid, total)
        return oid


# ================= O: open/closed =================

class Discount(Protocol):
    """Contract: returns the new total, from 0 up to subtotal."""

    def apply(self, cart: Cart, subtotal: int) -> int: ...


@dataclass(frozen=True)
class PercentOff:
    percent: int

    def apply(self, cart: Cart, subtotal: int) -> int:
        return subtotal * (100 - self.percent) // 100


@dataclass(frozen=True)
class FlatOff:
    rupees: int

    def apply(self, cart: Cart, subtotal: int) -> int:
        return max(0, subtotal - self.rupees)


@dataclass(frozen=True)
class BuyTwoGetOne:
    """Added later, as a new class: every third unit of a line is free."""

    def apply(self, cart: Cart, subtotal: int) -> int:
        free = sum((l.qty // 3) * l.unit_rupees for l in cart.lines)
        return subtotal - free


class PriceCalculatorV2:
    def __init__(self, by_code: dict[str, Discount]) -> None:
        self._by_code = dict(by_code)

    def total(self, cart: Cart, coupon: str) -> int:
        subtotal = cart.subtotal()
        d = self._by_code.get(coupon)
        return subtotal if d is None else d.apply(cart, subtotal)


# ================= L: Liskov substitution =================
# Contract of refund: pre 1 <= rupees <= what is left of the charge (partial refunds allowed);
#                     post exactly rupees go back, and it returns rupees.

class CardPayment:
    def __init__(self) -> None:
        self.left: dict[str, int] = {}

    def charge(self, rupees: int) -> str:
        cid = f"ch-{len(self.left) + 1}"
        self.left[cid] = rupees
        return cid

    def refund(self, charge_id: str, rupees: int) -> int:
        rest = self.left.get(charge_id, 0)
        if rupees < 1 or rupees > rest:
            raise ValueError("refund out of range")
        self.left[charge_id] = rest - rupees
        return rupees


class CashOnDelivery(CardPayment):
    """Breaks the contract by throwing."""

    def refund(self, charge_id: str, rupees: int) -> int:
        raise NotImplementedError("cash cannot be refunded online")


class GiftCardPayment(CardPayment):
    """Breaks it with a stronger precondition: the full amount only."""

    def refund(self, charge_id: str, rupees: int) -> int:
        if rupees != self.left.get(charge_id, 0):
            raise ValueError("gift cards refund the full amount only")
        return super().refund(charge_id, rupees)


class WalletPayment(CardPayment):
    """Breaks it with a weaker postcondition: keeps a Rs 10 fee."""

    def refund(self, charge_id: str, rupees: int) -> int:
        super().refund(charge_id, rupees)
        return max(0, rupees - 10)


class ReturnsDesk:
    def refund_item(self, p: CardPayment, charge_id: str, item_rupees: int) -> int:
        return p.refund(charge_id, item_rupees)


@runtime_checkable
class Payment(Protocol):
    def charge(self, rupees: int) -> str: ...


@runtime_checkable
class Refundable(Payment, Protocol):
    def refund(self, charge_id: str, rupees: int) -> int: ...


class Card:
    def __init__(self) -> None:
        self._left: dict[str, int] = {}

    def charge(self, rupees: int) -> str:
        cid = f"ch-{len(self._left) + 1}"
        self._left[cid] = rupees
        return cid

    def refund(self, charge_id: str, rupees: int) -> int:
        rest = self._left.get(charge_id, 0)
        if rupees < 1 or rupees > rest:
            raise ValueError("refund out of range")
        self._left[charge_id] = rest - rupees
        return rupees


class Cash:
    """A Payment only: there is no refund method to throw from."""

    def charge(self, rupees: int) -> str:
        return "cod-1"


class GiftCard:
    """A partial refund goes back onto the card: the base precondition is kept."""

    def __init__(self, balance: int) -> None:
        self.balance = balance
        self._left: dict[str, int] = {}

    def charge(self, rupees: int) -> str:
        if rupees > self.balance:
            raise ValueError("not enough on the card")
        self.balance -= rupees
        cid = f"gc-{len(self._left) + 1}"
        self._left[cid] = rupees
        return cid

    def refund(self, charge_id: str, rupees: int) -> int:
        rest = self._left.get(charge_id, 0)
        if rupees < 1 or rupees > rest:
            raise ValueError("refund out of range")
        self._left[charge_id] = rest - rupees
        self.balance += rupees
        return rupees


class ReturnsDeskV2:
    def refund_item(self, p: Refundable, charge_id: str, item_rupees: int) -> int:
        return p.refund(charge_id, item_rupees)


# ================= I: interface segregation =================

@dataclass(frozen=True)
class OrderRow:
    id: str
    email: str
    total: int
    day: date


class OrderRepositoryFat(Protocol):
    def save(self, email: str, total: int) -> str: ...
    def find(self, order_id: str) -> OrderRow | None: ...
    def by_customer(self, email: str) -> list[OrderRow]: ...
    def sales_for(self, year: int, month: int) -> int: ...
    def purge_before(self, day: date) -> int: ...


class FakeOrdersFat:
    """A checkout test fake that must still write all five methods."""

    def __init__(self) -> None:
        self.saved: list[str] = []

    def save(self, email: str, total: int) -> str:
        self.saved.append(email)
        return f"O-{len(self.saved)}"

    def find(self, order_id: str) -> OrderRow | None:
        raise NotImplementedError

    def by_customer(self, email: str) -> list[OrderRow]:
        raise NotImplementedError

    def sales_for(self, year: int, month: int) -> int:
        raise NotImplementedError

    def purge_before(self, day: date) -> int:
        raise NotImplementedError


class OrderWriter(Protocol):
    def save(self, email: str, total: int) -> str: ...


class OrderReader(Protocol):
    def find(self, order_id: str) -> OrderRow | None: ...
    def by_customer(self, email: str) -> list[OrderRow]: ...


class OrderAdmin(Protocol):
    def sales_for(self, year: int, month: int) -> int: ...
    def purge_before(self, day: date) -> int: ...


class InMemoryOrders:
    """Fits all three role protocols; each client is typed against its own slice."""

    def __init__(self) -> None:
        self._rows: list[OrderRow] = []
        self.today = date(2026, 3, 1)

    def save(self, email: str, total: int) -> str:
        oid = f"O-{len(self._rows) + 1}"
        self._rows.append(OrderRow(oid, email, total, self.today))
        return oid

    def find(self, order_id: str) -> OrderRow | None:
        return next((r for r in self._rows if r.id == order_id), None)

    def by_customer(self, email: str) -> list[OrderRow]:
        return [r for r in self._rows if r.email == email]

    def sales_for(self, year: int, month: int) -> int:
        return sum(r.total for r in self._rows if (r.day.year, r.day.month) == (year, month))

    def purge_before(self, day: date) -> int:
        before = len(self._rows)
        self._rows = [r for r in self._rows if r.day >= day]
        return before - len(self._rows)


# ================= D: dependency inversion =================

class ReceiptSender(Protocol):
    """Owned by the checkout: what it needs, in its own words."""

    def send(self, to: str, order_id: str, total: int) -> None: ...


class EmailReceipts:
    def __init__(self) -> None:
        self.outbox: list[str] = []

    def send(self, to: str, order_id: str, total: int) -> None:
        self.outbox.append(f"{to} | Order {order_id}: Rs {total}")


class SmsReceipts:
    def __init__(self) -> None:
        self.texts: list[str] = []

    def send(self, to: str, order_id: str, total: int) -> None:
        self.texts.append(f"{to}: order {order_id} placed, Rs {total}")


class Checkout:
    """Depends only on abstractions it owns, handed in from outside."""

    def __init__(self, prices: PriceCalculatorV2, orders: OrderWriter, receipts: ReceiptSender) -> None:
        self._prices = prices
        self._orders = orders
        self._receipts = receipts

    def place_order(self, cart: Cart, coupon: str, contact: str) -> str:
        total = self._prices.total(cart, coupon)
        oid = self._orders.save(contact, total)
        self._receipts.send(contact, oid, total)
        return oid


@dataclass
class FnWriter:
    """Adapts a plain function to OrderWriter, for tests."""
    fn: Callable[[str, int], str]

    def save(self, email: str, total: int) -> str:
        return self.fn(email, total)


@dataclass
class ListReceipts:
    seen: list[str] = field(default_factory=list)

    def send(self, to: str, order_id: str, total: int) -> None:
        self.seen.append(f"{order_id}={total}")


def raises(fn: Callable[[], object]) -> bool:
    try:
        fn()
    except (ValueError, NotImplementedError):
        return True
    return False


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    cart = Cart((Line("tea", 200, 3), Line("mug", 150, 1)))  # 750
    assert cart.subtotal() == 750

    # S: same results; a receipt can be tested on its own.
    v0, v1 = OrderServiceV0(), CheckoutV1()
    assert v0.place_order(cart, "SAVE10", "asha@x.in") == v1.place_order(cart, "SAVE10", "asha@x.in")
    assert v0.rows == v1.store.rows and v0.outbox == v1.mailer.outbox
    assert v1.mailer.outbox[0] == "asha@x.in | Order O-1: Rs 675"
    alone = ReceiptMailer()
    alone.send("a@x.in", "O-7", 99)
    assert alone.outbox == ["a@x.in | Order O-7: Rs 99"]

    # O: same answers; B2G1 is one new class plus one dict entry.
    old = PriceCalculator()
    prices = PriceCalculatorV2({"SAVE10": PercentOff(10), "FLAT50": FlatOff(50), "B2G1": BuyTwoGetOne()})
    for code in ("SAVE10", "FLAT50", "NONE"):
        assert old.total(cart, code) == prices.total(cart, code), code
    assert prices.total(cart, "B2G1") == 550
    assert old.total(cart, "B2G1") == 750

    # L: one caller, four subtypes.
    desk = ReturnsDesk()
    card = CardPayment()
    assert desk.refund_item(card, card.charge(500), 200) == 200
    cod = CashOnDelivery()
    assert raises(lambda: desk.refund_item(cod, cod.charge(500), 200))
    gift = GiftCardPayment()
    g1 = gift.charge(500)
    assert raises(lambda: desk.refund_item(gift, g1, 200))
    wallet = WalletPayment()
    assert desk.refund_item(wallet, wallet.charge(500), 200) == 190
    desk2 = ReturnsDeskV2()
    card2 = Card()
    assert desk2.refund_item(card2, card2.charge(500), 200) == 200
    gc = GiftCard(1000)
    gid = gc.charge(500)
    assert desk2.refund_item(gc, gid, 200) == 200 and gc.balance == 700
    cash = Cash()
    assert isinstance(cash, Payment) and not isinstance(cash, Refundable)
    assert isinstance(gc, Refundable) and isinstance(card2, Refundable)

    # I: the fat fake has four methods that only throw; the slim fake is one function.
    fat = FakeOrdersFat()
    assert fat.save("a@x.in", 10) == "O-1"
    assert raises(lambda: fat.sales_for(2026, 3))
    saved: list[str] = []
    fake = FnWriter(lambda e, t: (saved.append(e), f"O-{len(saved)}")[1])
    assert fake.save("b@x.in", 20) == "O-1" and saved == ["b@x.in"]
    store = InMemoryOrders()
    w: OrderWriter = store
    r: OrderReader = store
    a: OrderAdmin = store
    w.save("asha@x.in", 675)
    w.save("ravi@x.in", 300)
    assert len(r.by_customer("asha@x.in")) == 1
    row = r.find("O-2")
    assert row is not None and row.total == 300
    assert a.sales_for(2026, 3) == 975
    assert a.purge_before(date(2026, 3, 1)) == 0 and a.purge_before(date(2026, 4, 1)) == 2

    # D: one Checkout, wired three ways.
    orders = InMemoryOrders()
    email = EmailReceipts()
    assert Checkout(prices, orders, email).place_order(cart, "SAVE10", "asha@x.in") == "O-1"
    assert email.outbox == ["asha@x.in | Order O-1: Rs 675"]
    sms = SmsReceipts()
    Checkout(prices, orders, sms).place_order(cart, "B2G1", "98450 00000")
    assert sms.texts == ["98450 00000: order O-2 placed, Rs 550"]
    seen = ListReceipts()
    test = Checkout(prices, FnWriter(lambda e, t: "O-T"), seen)
    assert test.place_order(cart, "FLAT50", "x") == "O-T" and seen.seen == ["O-T=700"]

    print("L: card 200 back; cash throws; gift card refuses part; wallet gives 190")
    print("solid_checkout: OK")


if __name__ == "__main__":
    main()
