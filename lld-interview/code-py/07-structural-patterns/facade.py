"""Facade: one place_order() in front of inventory, payments, shipping and notifications.

Mirrors code/07-structural-patterns/Facade.java and page 07 (Structural patterns).
What differs in Python:
- A facade is often a module-level function rather than a class.
- Standard library facade: subprocess.run() creates a Popen object, waits, collects the output
  and returns one CompletedProcess. The file checks that run() is written on top of Popen.
"""
from __future__ import annotations

import inspect
import subprocess
import sys


class Inventory:
    def __init__(self) -> None:
        self.stock = {"tea": 2}

    def reserve(self, sku: str, qty: int) -> bool:
        if self.stock.get(sku, 0) < qty:
            return False
        self.stock[sku] -= qty
        return True

    def release(self, sku: str, qty: int) -> None:
        self.stock[sku] = self.stock.get(sku, 0) + qty


class CardDeclined(Exception):
    pass


class Payments:
    def charge(self, card: str, paise: int) -> str:
        if card.startswith("0000"):
            raise CardDeclined("card declined")
        return f"pay-{paise}"


class Shipping:
    def __init__(self) -> None:
        self.labels: list[str] = []

    def create_label(self, order_id: str, address: str) -> str:
        self.labels.append(f"LBL-{order_id} to {address}")
        return f"LBL-{order_id}"


class Notifier:
    def __init__(self) -> None:
        self.sent: list[str] = []

    def send(self, to: str, text: str) -> None:
        self.sent.append(f"{to}: {text}")


def mobile_checkout(inv: Inventory, pay: Payments, ship: Shipping, note: Notifier,
                    oid: str, sku: str, qty: int, card: str, address: str) -> str:
    """Before: a copy of the steps that forgot the clean-up."""
    if not inv.reserve(sku, qty):
        return "OUT_OF_STOCK"
    try:
        pay.charge(card, qty * 25_000)
    except CardDeclined:
        return "PAYMENT_FAILED"  # stock is never released
    ship.create_label(oid, address)
    note.send(address, f"order {oid} placed")
    return "PLACED"


class CheckoutFacade:
    def __init__(self, inv: Inventory, pay: Payments, ship: Shipping, note: Notifier) -> None:
        self._inv, self._pay, self._ship, self._note = inv, pay, ship, note

    def place_order(self, oid: str, sku: str, qty: int, card: str, address: str) -> str:
        if not self._inv.reserve(sku, qty):
            return "OUT_OF_STOCK"
        try:
            self._pay.charge(card, qty * 25_000)
        except CardDeclined:
            self._inv.release(sku, qty)
            return "PAYMENT_FAILED"
        self._ship.create_label(oid, address)
        self._note.send(address, f"order {oid} placed")
        return "PLACED"


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    inv = Inventory()
    assert mobile_checkout(inv, Payments(), Shipping(), Notifier(), "M-1", "tea", 1, "0000-bad", "ravi") == "PAYMENT_FAILED"
    assert inv.stock["tea"] == 1  # one tea lost

    inv2, ship2, note2 = Inventory(), Shipping(), Notifier()
    checkout = CheckoutFacade(inv2, Payments(), ship2, note2)
    assert checkout.place_order("M-2", "tea", 1, "0000-bad", "ravi") == "PAYMENT_FAILED"
    assert inv2.stock["tea"] == 2
    assert checkout.place_order("W-2", "tea", 2, "4111-ok", "asha") == "PLACED"
    assert inv2.stock["tea"] == 0
    assert ship2.labels == ["LBL-W-2 to asha"] and note2.sent == ["asha: order W-2 placed"]
    assert checkout.place_order("W-3", "tea", 1, "4111-ok", "asha") == "OUT_OF_STOCK"

    # standard library: subprocess.run() is a facade over Popen
    done = subprocess.run([sys.executable, "-c", "print('hi')"], capture_output=True, text=True, check=True)
    assert done.stdout == "hi\n" and done.returncode == 0
    assert "Popen(" in inspect.getsource(subprocess.run)

    print("before: the mobile copy lost one tea on a declined card")
    print("facade: stock released on decline; label and message on success")
    print("subprocess.run: one call over Popen")
    print("facade: OK")


if __name__ == "__main__":
    main()
