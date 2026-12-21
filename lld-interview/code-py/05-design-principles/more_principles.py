"""DRY, the Law of Demeter and GRASP on the same shop checkout, each checked with assert.

Mirrors code/05-design-principles/MorePrinciples.java and page 05 (Design principles).
What differs in Python:
- Nothing is truly private. WalletA exposes a settable balance the way the Java getters and
  setters do; Wallet keeps _balance and offers debit(), which is the convention that matters.
- PaymentGateway and OrderRepository are typing.Protocol classes; a test passes any object
  with the right method, so the fake gateway is a small class with charge().
Money is a plain int of whole rupees.
"""
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Protocol

# ================= 1. DRY =================


def cart_banner(subtotal: int) -> str:
    """Before: the free-delivery rule, copy one."""
    return "Free delivery!" if subtotal >= 499 else f"Add Rs {499 - subtotal} for free delivery"


def delivery_fee_before(subtotal: int) -> int:
    """Before: copy two, and it already disagrees (> instead of >=)."""
    return 0 if subtotal > 499 else 40


class DeliveryPolicy:
    """After: the rule has one home."""
    FREE_FROM = 499
    FEE = 40

    @classmethod
    def is_free(cls, subtotal: int) -> bool:
        return subtotal >= cls.FREE_FROM

    @classmethod
    def fee(cls, subtotal: int) -> int:
        return 0 if cls.is_free(subtotal) else cls.FEE

    @classmethod
    def banner(cls, subtotal: int) -> str:
        if cls.is_free(subtotal):
            return "Free delivery!"
        return f"Add Rs {cls.FREE_FROM - subtotal} for free delivery"


MAX_SKU_LENGTH = 20     # the warehouse label printer's limit
MAX_COUPON_LENGTH = 20  # marketing's choice; equal today, separate knowledge

# ================= 2. Law of Demeter =================


class WalletA:
    def __init__(self, balance: int) -> None:
        self.balance = balance


class CustomerA:
    def __init__(self, wallet: WalletA) -> None:
        self.wallet = wallet


class OrderA:
    def __init__(self, customer: CustomerA, total: int) -> None:
        self.customer = customer
        self.total = total


def pay_from_wallet_before(order: OrderA) -> None:
    w = order.customer.wallet                     # a train wreck
    if w.balance < order.total:
        raise ValueError("not enough balance")
    w.balance -= order.total                      # the rule lives in the caller


class Wallet:
    def __init__(self, balance: int) -> None:
        self._balance = balance

    def debit(self, rupees: int) -> None:
        if rupees > self._balance:
            raise ValueError("not enough balance")
        self._balance -= rupees

    @property
    def balance(self) -> int:
        return self._balance


class Customer:
    def __init__(self, wallet: Wallet) -> None:
        self._wallet = wallet

    def pay(self, rupees: int) -> None:
        self._wallet.debit(rupees)


class OrderD:
    def __init__(self, customer: Customer, total: int) -> None:
        self._customer = customer
        self._total = total

    def pay_from_wallet(self) -> None:
        self._customer.pay(self._total)

# ================= 3. GRASP =================


@dataclass(frozen=True)
class Product:
    sku: str
    price_rupees: int


@dataclass(frozen=True)
class OrderLine:
    product: Product
    qty: int

    def amount(self) -> int:
        return self.product.price_rupees * self.qty


class Discount(Protocol):
    def apply(self, order: Order, subtotal: int) -> int: ...


@dataclass(frozen=True)
class PercentOff:
    percent: int

    def apply(self, order: Order, subtotal: int) -> int:
        return subtotal * (100 - self.percent) // 100


class NoDiscount:
    def apply(self, order: Order, subtotal: int) -> int:
        return subtotal


class Order:
    """Information expert for its total; creator of its lines."""

    def __init__(self, oid: str) -> None:
        self.id = oid
        self._lines: list[OrderLine] = []
        self._discount: Discount = NoDiscount()
        self._payment_ref: str | None = None

    def add(self, p: Product, qty: int) -> None:
        if qty <= 0:
            raise ValueError("qty must be positive")
        self._lines.append(OrderLine(p, qty))

    def use(self, d: Discount) -> None:
        self._discount = d

    def subtotal(self) -> int:
        return sum(l.amount() for l in self._lines)

    def total(self) -> int:
        return self._discount.apply(self, self.subtotal())

    def mark_paid(self, ref: str) -> None:
        self._payment_ref = ref

    @property
    def paid(self) -> bool:
        return self._payment_ref is not None


class OrderRepository(Protocol):
    """Pure fabrication: keeps storage out of Order."""

    def save(self, o: Order) -> None: ...
    def find(self, oid: str) -> Order | None: ...


class InMemoryOrderRepository:
    def __init__(self) -> None:
        self._by_id: dict[str, Order] = {}

    def save(self, o: Order) -> None:
        self._by_id[o.id] = o

    def find(self, oid: str) -> Order | None:
        return self._by_id.get(oid)


class PaymentGateway(Protocol):
    """Indirection + protected variations: the checkout never sees the provider's client."""

    def charge(self, order_id: str, rupees: int) -> str: ...


@dataclass(frozen=True)
class ChargeRequest:
    reference: str
    amount_paise: int


@dataclass
class AcmePayClient:
    """Stands in for a third-party SDK with its own names and units."""
    sent: list[ChargeRequest] = field(default_factory=list)

    def create_charge(self, r: ChargeRequest) -> str:
        self.sent.append(r)
        return f"acme_{len(self.sent)}"


class AcmePayGateway:
    def __init__(self, client: AcmePayClient) -> None:
        self._client = client

    def charge(self, order_id: str, rupees: int) -> str:
        return self._client.create_charge(ChargeRequest(order_id, rupees * 100))


class CheckoutController:
    """Controller: receives "place order" from the UI or HTTP layer and delegates."""

    def __init__(self, orders: OrderRepository, payments: PaymentGateway) -> None:
        self._orders = orders
        self._payments = payments

    def place_order(self, oid: str) -> str:
        o = self._orders.find(oid)
        if o is None:
            raise KeyError(oid)
        ref = self._payments.charge(o.id, o.total())
        o.mark_paid(ref)
        self._orders.save(o)
        return ref


@dataclass
class FakeGateway:
    charged: list[str] = field(default_factory=list)

    def charge(self, order_id: str, rupees: int) -> str:
        self.charged.append(f"{order_id}={rupees}")
        return "fake"


def raises(fn: Callable[[], object]) -> bool:
    try:
        fn()
    except ValueError:
        return True
    return False


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. DRY
    assert cart_banner(499) == "Free delivery!"
    assert delivery_fee_before(499) == 40              # the banner promised free delivery
    assert DeliveryPolicy.banner(499) == "Free delivery!" and DeliveryPolicy.fee(499) == 0
    assert DeliveryPolicy.fee(498) == 40
    assert DeliveryPolicy.banner(450) == "Add Rs 49 for free delivery"
    assert MAX_SKU_LENGTH == MAX_COUPON_LENGTH

    # 2. Demeter
    wa = WalletA(500)
    pay_from_wallet_before(OrderA(CustomerA(wa), 300))
    assert wa.balance == 200
    wa.balance = -1_000                                # and any caller can do this
    assert wa.balance == -1_000
    wd = Wallet(500)
    asha = Customer(wd)
    OrderD(asha, 300).pay_from_wallet()
    assert wd.balance == 200
    assert raises(lambda: OrderD(asha, 300).pay_from_wallet())
    assert wd.balance == 200

    # 3. GRASP
    o = Order("O-1")
    o.add(Product("tea", 200), 3)
    o.add(Product("mug", 150), 1)
    assert o.subtotal() == 750 and o.total() == 750
    o.use(PercentOff(10))
    assert o.total() == 675
    assert raises(lambda: o.add(Product("bad", 1), 0))
    repo = InMemoryOrderRepository()
    repo.save(o)
    acme = AcmePayClient()
    assert CheckoutController(repo, AcmePayGateway(acme)).place_order("O-1") == "acme_1"
    found = repo.find("O-1")
    assert found is not None and found.paid
    assert acme.sent[0].amount_paise == 67_500
    o2 = Order("O-2")
    o2.add(Product("tea", 200), 1)
    repo.save(o2)
    fake = FakeGateway()
    CheckoutController(repo, fake).place_order("O-2")
    assert fake.charged == ["O-2=200"]

    print("more_principles: OK")


if __name__ == "__main__":
    main()
