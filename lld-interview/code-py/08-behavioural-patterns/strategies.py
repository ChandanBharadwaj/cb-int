"""Strategy: discounts picked by a code, without a switch inside checkout.

Mirrors code/08-behavioural-patterns/Strategies.java and page 08 (Behavioural patterns).
What differs in Python:
- A strategy is often a plain function: any callable that takes a subtotal and returns a
  discount fits. A typing.Protocol names the shape for readers and type checkers.
- The registry is a dict from code to callable.
- sorted(key=...), min(key=...) and max(key=...) take a strategy as the key function.
Amounts are in paise (1/100 of a rupee), as whole numbers.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, Protocol


# ---------------- before: the rules live inside checkout ----------------
def total_before(subtotal: int, code: str) -> int:
    match code:
        case "FLAT100":
            discount = 10_000
        case "PCT10":
            discount = subtotal * 10 // 100
        case "NONE":
            discount = 0
        case _:
            raise ValueError(f"unknown code {code}")
    return subtotal - min(discount, subtotal)


# ---------------- strategy ----------------
class DiscountRule(Protocol):
    def __call__(self, subtotal: int) -> int: ...


@dataclass(frozen=True)
class FlatOff:
    amount: int

    def __call__(self, subtotal: int) -> int:
        return min(self.amount, subtotal)


@dataclass(frozen=True)
class PercentOff:
    percent: int
    cap: int | None = None

    def __call__(self, subtotal: int) -> int:
        d = subtotal * self.percent // 100
        return d if self.cap is None else min(d, self.cap)


class Checkout:
    def __init__(self, rules: dict[str, DiscountRule]) -> None:
        self._rules = rules                      # the registry: code -> rule

    def total(self, subtotal: int, code: str) -> int:
        rule = self._rules.get(code)
        if rule is None:
            raise ValueError(f"unknown code {code}")
        return subtotal - min(rule(subtotal), subtotal)


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert total_before(50_000, "FLAT100") == 40_000
    try:
        total_before(50_000, "FESTIVE")
        assert False
    except ValueError:
        pass

    rules: dict[str, DiscountRule] = {
        "FLAT100": FlatOff(10_000),
        "PCT10": PercentOff(10),
        "NONE": lambda subtotal: 0,              # a function is a strategy too
    }
    checkout = Checkout(rules)
    assert checkout.total(50_000, "FLAT100") == 40_000
    assert checkout.total(50_000, "PCT10") == 45_000
    assert checkout.total(50_000, "NONE") == 50_000
    assert checkout.total(5_000, "FLAT100") == 0

    # a new discount: one dict entry, Checkout is not edited
    rules["FESTIVE"] = PercentOff(15, cap=30_000)
    rules["BIGSPEND"] = lambda s: 25_000 if s >= 200_000 else 0
    assert checkout.total(100_000, "FESTIVE") == 85_000
    assert checkout.total(400_000, "FESTIVE") == 370_000
    assert checkout.total(250_000, "BIGSPEND") == 225_000

    # the standard library: key functions are strategies
    items = [("mug", 40_000, 4.1), ("tea", 25_000, 4.7), ("pot", 90_000, 3.9)]
    assert sorted(items, key=lambda i: i[1])[0][0] == "tea"
    assert max(items, key=lambda i: i[2])[0] == "tea"
    assert sorted(items, key=lambda i: i[0])[0][0] == "mug"
    by_rating: Callable[[tuple[str, int, float]], float] = lambda i: -i[2]
    assert [i[0] for i in sorted(items, key=by_rating)] == ["tea", "mug", "pot"]

    print("strategy: FLAT100, PCT10, NONE (a lambda), then FESTIVE and BIGSPEND added to the dict")
    print("strategies: OK")


if __name__ == "__main__":
    main()
