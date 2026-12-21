"""Null object: a do-nothing implementation in place of None checks.

Mirrors code/09-modern-patterns/NullObjects.java and page 09 (Modern code patterns).
What differs in Python:
- The standard library's null objects are logging.NullHandler, contextlib.nullcontext and
  open(os.devnull, "w"); the JDK's are Collections.emptyList and OutputStream.nullOutputStream.
- Python has no Optional type; "may be missing" is spelled X | None, and the type checker (not
  the runtime) makes the caller handle None.
"""
from __future__ import annotations

import contextlib
import logging
import os
from dataclasses import dataclass
from typing import Callable, Protocol


class Discount(Protocol):
    def off(self, subtotal_paise: int) -> int: ...
    def label(self) -> str: ...


@dataclass(frozen=True)
class PercentOff:
    percent: int

    def off(self, subtotal_paise: int) -> int:
        return subtotal_paise * self.percent // 100

    def label(self) -> str:
        return f"{self.percent}% off"


class NoDiscount:
    """The null object: a real Discount that takes nothing off."""

    def off(self, subtotal_paise: int) -> int:
        return 0

    def label(self) -> str:
        return "no discount"


NO_DISCOUNT = NoDiscount()
Notifier = Callable[[str], None]


def silent(text: str) -> None:  # a null object as a function
    pass


class CheckoutBefore:
    def __init__(self, discount: Discount | None, notifier: Notifier | None) -> None:
        self._discount, self._notifier = discount, notifier

    def total(self, subtotal: int) -> int:
        t = subtotal
        if self._discount is not None:
            t -= self._discount.off(subtotal)
        if self._notifier is not None:
            self._notifier(f"total {t}")
        return t

    def receipt_line(self) -> str:
        return "Discount: " + self._discount.label()  # type: ignore[union-attr]  # the forgotten check


class Checkout:
    def __init__(self, discount: Discount, notifier: Notifier) -> None:
        self._discount, self._notifier = discount, notifier

    def total(self, subtotal: int) -> int:
        t = subtotal - self._discount.off(subtotal)
        self._notifier(f"total {t}")
        return t

    def receipt_line(self) -> str:
        return "Discount: " + self._discount.label()


COUPONS: dict[str, Discount] = {"TEN": PercentOff(10)}


def find_coupon(code: str) -> Discount | None:
    return COUPONS.get(code)


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    before = CheckoutBefore(None, None)
    assert before.total(50_000) == 50_000
    try:
        before.receipt_line()
        raise AssertionError("expected AttributeError")
    except AttributeError:
        pass                                            # 'NoneType' object has no attribute 'label'

    plain = Checkout(NO_DISCOUNT, silent)
    assert plain.total(50_000) == 50_000 and plain.receipt_line() == "Discount: no discount"
    sent: list[str] = []
    coupon = Checkout(PercentOff(10), sent.append)
    assert coupon.total(50_000) == 45_000 and sent == ["total 45000"]

    d = find_coupon("NOPE") or NO_DISCOUNT              # decide at the edge, once
    assert d is NO_DISCOUNT

    # standard-library null objects
    log = logging.getLogger("p09.library")
    log.addHandler(logging.NullHandler())
    log.propagate = False
    log.warning("goes nowhere")                         # no output, no error
    with contextlib.nullcontext("value") as v:          # a context manager that does nothing
        assert v == "value"
    with open(os.devnull, "w") as sink:
        sink.write("discarded")
    for _ in ():                                        # an empty tuple: the loop body never runs
        raise AssertionError

    # misuse: a do-nothing payment gateway "succeeds"
    def no_gateway(order_id: str, paise: int) -> bool:
        return True
    assert no_gateway("O-1", 99_900)                     # the bug the null object hid

    print("before: receipt_line() raised AttributeError; after: NoDiscount, one path")
    print("find_coupon(...) or NO_DISCOUNT at the edge")
    print("NullHandler, nullcontext, os.devnull behave as null objects")
    print("null_objects: OK")


if __name__ == "__main__":
    main()
