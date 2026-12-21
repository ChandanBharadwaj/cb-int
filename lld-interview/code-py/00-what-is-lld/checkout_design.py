"""The same checkout written twice: a tangled one and a small design.

Mirrors code/00-what-is-lld/CheckoutDesign.java and page 00 #solves.
Python has no interfaces, so PaymentMethod is a typing.Protocol: any class with
the three methods fits, without naming the protocol. Amounts are in paise (ints),
so the arithmetic is exact.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol


# ---------- 1. Tangled: if/else on a type string, repeated ----------
class TangledCheckout:
    @staticmethod
    def charge(kind: str, amount: int) -> int:
        if kind == "CARD":
            return amount + amount * 2 // 100  # 2% card fee
        elif kind == "WALLET":
            return amount
        raise ValueError(f"unknown type {kind}")

    @staticmethod
    def receipt_line(kind: str) -> str:
        if kind == "CARD":
            return "Paid by card"
        elif kind == "WALLET":
            return "Paid from wallet"
        raise ValueError(f"unknown type {kind}")

    @staticmethod
    def refundable(kind: str) -> bool:
        if kind in ("CARD", "WALLET"):
            return True
        raise ValueError(f"unknown type {kind}")


# ---------- 2. Designed: one protocol, one class per payment method ----------
class PaymentMethod(Protocol):
    def charge(self, amount: int) -> int: ...
    def receipt_line(self) -> str: ...
    def refundable(self) -> bool: ...


@dataclass(frozen=True)
class Card:
    def charge(self, amount: int) -> int:
        return amount + amount * 2 // 100

    def receipt_line(self) -> str:
        return "Paid by card"

    def refundable(self) -> bool:
        return True


@dataclass(frozen=True)
class Wallet:
    def charge(self, amount: int) -> int:
        return amount

    def receipt_line(self) -> str:
        return "Paid from wallet"

    def refundable(self) -> bool:
        return True


# The new requirement: one new class. Nothing above this line changed.
@dataclass(frozen=True)
class Upi:
    handle: str

    def charge(self, amount: int) -> int:
        return amount

    def receipt_line(self) -> str:
        return f"Paid by UPI ({self.handle})"

    def refundable(self) -> bool:
        return True


class Checkout:
    def pay(self, method: PaymentMethod, amount: int) -> int:
        if amount <= 0:
            raise ValueError("amount must be positive")
        return method.charge(amount)

    def receipt(self, method: PaymentMethod, amount: int) -> str:
        return f"{method.receipt_line()}: {self.pay(method, amount)}"


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The tangled version works for the two types it knows...
    assert TangledCheckout.charge("CARD", 50_000) == 51_000
    assert TangledCheckout.charge("WALLET", 50_000) == 50_000
    # ...and fails for UPI until someone edits all three methods.
    try:
        TangledCheckout.charge("UPI", 50_000)
        raise AssertionError("UPI should be unknown to the tangled checkout")
    except ValueError:
        pass

    checkout = Checkout()
    assert checkout.pay(Card(), 50_000) == 51_000
    assert checkout.pay(Wallet(), 50_000) == 50_000
    assert checkout.pay(Upi("asha@bank"), 50_000) == 50_000
    assert checkout.receipt(Upi("asha@bank"), 20_000) == "Paid by UPI (asha@bank): 20000"

    for m in (Card(), Wallet(), Upi("x@y")):
        assert m.charge(10_000) >= 10_000, "a charge never pays less than the bill"
        assert m.refundable()

    try:
        checkout.pay(Card(), 0)
        raise AssertionError("a zero bill must be refused")
    except ValueError:
        pass

    print("CheckoutDesign: OK")
