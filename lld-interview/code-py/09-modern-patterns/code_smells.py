"""Code smells, each with the refactoring that removes it; before and after give the same answers.

Mirrors code/09-modern-patterns/CodeSmells.java and page 09 (Modern code patterns).
What differs in Python:
- Value objects are frozen dataclasses with checks in __post_init__.
- "Switch on type" is an if/elif chain or a match statement on a kind string; the fix is the same:
  one class per kind (or a dict from kind to object).
- 0.1 + 0.2 != 0.3 holds in Python too; decimal.Decimal or integer paise fix it.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from enum import Enum


@dataclass(frozen=True)
class Line:
    sku: str
    qty: int
    price_paise: int

    def total(self) -> int:              # feature envy fixed: the data's owner computes
        return self.qty * self.price_paise

# ---------------- god class ----------------


class ShopManager:
    def __init__(self) -> None:
        self.stock = {"TEA": 5, "MUG": 1}
        self.saved: list[str] = []
        self.outbox: list[str] = []

    def checkout(self, customer: str, lines: list[Line], coupon: str | None) -> int:
        sub = sum(l.qty * l.price_paise for l in lines)
        off = sub // 10 if coupon == "TEN" else 0
        for l in lines:
            left = self.stock[l.sku] - l.qty
            if left < 0:
                raise RuntimeError(f"out of {l.sku}")
            self.stock[l.sku] = left
        total = sub - off
        self.saved.append(f"{customer}:{total}")
        self.outbox.append(f"Dear {customer}, you paid ₹{total // 100}")
        return total


class Pricing:
    def total(self, lines: list[Line], coupon: str | None) -> int:
        sub = sum(l.total() for l in lines)
        return sub - (sub // 10 if coupon == "TEN" else 0)


class Inventory:
    def __init__(self) -> None:
        self.stock = {"TEA": 5, "MUG": 1}

    def reserve(self, lines: list[Line]) -> None:
        for l in lines:
            if self.stock[l.sku] < l.qty:
                raise RuntimeError(f"out of {l.sku}")
        for l in lines:
            self.stock[l.sku] -= l.qty


class Receipts:
    def text(self, customer: str, total: int) -> str:
        return f"Dear {customer}, you paid ₹{total // 100}"


class Checkout:
    def __init__(self, pricing: Pricing, inventory: Inventory, receipts: Receipts) -> None:
        self.pricing, self.inventory, self.receipts = pricing, inventory, receipts
        self.saved: list[str] = []
        self.outbox: list[str] = []

    def checkout(self, customer: str, lines: list[Line], coupon: str | None) -> int:
        total = self.pricing.total(lines, coupon)
        self.inventory.reserve(lines)
        self.saved.append(f"{customer}:{total}")
        self.outbox.append(self.receipts.text(customer, total))
        return total

# ---------------- primitive obsession ----------------


@dataclass(frozen=True)
class Money:
    paise: int

    def __post_init__(self) -> None:
        if self.paise < 0:
            raise ValueError("negative money")

    def __add__(self, other: Money) -> Money:
        return Money(self.paise + other.paise)

    def __str__(self) -> str:
        return f"₹{self.paise // 100}.{self.paise % 100:02d}"

# ---------------- shotgun surgery ----------------


def discount_percent_before(tier: str) -> int:
    return 5 if tier == "SILVER" else 0


def free_shipping_before(tier: str) -> bool:
    return tier == "SILVER"


class Tier(Enum):
    BASIC = (0, False, "Member")
    SILVER = (5, True, "Silver member")
    GOLD = (10, True, "Gold member")       # one line

    def __init__(self, discount_percent: int, free_shipping: bool, label: str) -> None:
        self.discount_percent, self.free_shipping, self.label = discount_percent, free_shipping, label

# ---------------- long parameter list and data clumps ----------------


def book_before(guest: str, email: str, phone: str, start: date, end: date,
                adults: int, children: int, breakfast: bool) -> str:
    return f"{guest} {start}..{end} {adults + children}" + (" +bf" if breakfast else "")


@dataclass(frozen=True)
class Guest:
    name: str
    email: str
    phone: str


@dataclass(frozen=True)
class DateRange:
    start: date
    end: date

    def __post_init__(self) -> None:
        if self.end <= self.start:
            raise ValueError("end must be after start")


@dataclass(frozen=True)
class Party:
    adults: int
    children: int

    @property
    def size(self) -> int:
        return self.adults + self.children


def book(g: Guest, stay: DateRange, party: Party, breakfast: bool) -> str:
    return f"{g.name} {stay.start}..{stay.end} {party.size}" + (" +bf" if breakfast else "")


@dataclass(frozen=True)
class Address:
    street: str
    city: str
    pin: str

    def __post_init__(self) -> None:
        if not (len(self.pin) == 6 and self.pin.isdigit()):
            raise ValueError("PIN must be 6 digits")

# ---------------- switch on type ----------------


def fee_before(kind: str, grams: int) -> int:
    match kind:
        case "standard":
            return 4_000
        case "express":
            return 9_000
        case "heavy":
            return 4_000 + grams // 1000 * 2_000
    raise ValueError(kind)


class Standard:
    def fee(self, grams: int) -> int:
        return 4_000


class Express:
    def fee(self, grams: int) -> int:
        return 9_000


class Heavy:
    def fee(self, grams: int) -> int:
        return 4_000 + grams // 1000 * 2_000

# ---------------- divergent change ----------------


def sales_row_before(sku: str, net: int) -> str:
    return f"{sku},{net},{net * 18 // 100}"


class Tax:
    def gst(self, net: int) -> int:
        return net * 18 // 100


class CsvRow:
    def of(self, *cells: object) -> str:
        return ",".join(str(c) for c in cells)


class SalesReport:
    def __init__(self, tax: Tax, csv: CsvRow) -> None:
        self.tax, self.csv = tax, csv

    def row(self, sku: str, net: int) -> str:
        return self.csv.of(sku, net, self.tax.gst(net))


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    cart = [Line("TEA", 2, 25_000), Line("MUG", 1, 39_900)]
    god, split = ShopManager(), Checkout(Pricing(), Inventory(), Receipts())
    assert god.checkout("asha", cart, "TEN") == split.checkout("asha", cart, "TEN")
    assert god.outbox == split.outbox and god.saved == split.saved

    god2, inv = ShopManager(), Inventory()
    short = [Line("TEA", 1, 1), Line("MUG", 2, 1)]
    for f in (lambda: god2.checkout("x", short, None), lambda: inv.reserve(short)):
        try:
            f()
            raise AssertionError("expected RuntimeError")
        except RuntimeError:
            pass
    assert god2.stock["TEA"] == 4 and inv.stock["TEA"] == 5     # half reserved / nothing taken

    assert 0.1 + 0.2 != 0.3
    assert Money(10) + Money(20) == Money(30) and str(Money(49_900)) == "₹499.00"

    assert discount_percent_before("GOLD") == 0 and not free_shipping_before("GOLD")
    assert Tier.GOLD.discount_percent == 10 and Tier.GOLD.free_shipping

    d1, d2 = date(2026, 5, 1), date(2026, 5, 4)
    assert book_before("Asha", "a@x.in", "98", d2, d1, 2, 1, True) == "Asha 2026-05-04..2026-05-01 3 +bf"
    assert book(Guest("Asha", "a@x.in", "98"), DateRange(d1, d2), Party(2, 1), True) == "Asha 2026-05-01..2026-05-04 3 +bf"
    for bad in (lambda: DateRange(d2, d1), lambda: Address("MG Road", "Pune", "4110")):
        try:
            bad()
            raise AssertionError("expected ValueError")
        except ValueError:
            pass

    kinds = {"standard": Standard(), "express": Express(), "heavy": Heavy()}
    assert all(k.fee(3_500) == fee_before(name, 3_500) for name, k in kinds.items())

    assert sales_row_before("TEA", 10_000) == SalesReport(Tax(), CsvRow()).row("TEA", 10_000)

    print("god class split: same total and email; partial stock reservation fixed")
    print("Money in paise; GOLD tier is one enum line; swapped dates refused")
    print("code_smells: OK")


if __name__ == "__main__":
    main()
