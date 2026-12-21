"""Anti-patterns, each with the refactor that fixes it.

Mirrors code/09-modern-patterns/AntiPatterns.java and page 09 (Modern code patterns).
What differs in Python:
- A module-level object is Python's usual singleton; the abuse is the same (global mutable state).
- "Inheritance for reuse" is shown with Cart(list): every list method, including append and
  clear, becomes part of the cart.
- The leaky abstraction is a generator that reads from a session; iterating it after the
  session closed fails, as a lazy ORM collection does.
"""
from __future__ import annotations

from typing import Callable, Iterator

Notifier = Callable[[str], None]

# ---------------- singleton abuse ----------------
GLOBAL_CART: list[str] = []


def items_after_adding_tea() -> int:
    GLOBAL_CART.append("TEA")
    return len(GLOBAL_CART)


def items_after_adding_tea_to(cart: list[str]) -> int:
    cart.append("TEA")
    return len(cart)

# ---------------- service locator ----------------


class ServiceLocator:
    _services: dict[str, object] = {}

    @classmethod
    def register(cls, name: str, impl: object) -> None:
        cls._services[name] = impl

    @classmethod
    def get(cls, name: str) -> object:
        if name not in cls._services:
            raise LookupError(f"no service registered for {name}")
        return cls._services[name]

    @classmethod
    def reset(cls) -> None:
        cls._services.clear()


class LocatorOrderService:
    def place(self, oid: str) -> None:
        notify = ServiceLocator.get("notifier")
        notify(f"placed {oid}")  # type: ignore[operator]


class InjectedOrderService:
    def __init__(self, notifier: Notifier) -> None:
        if notifier is None:
            raise TypeError("notifier is required")
        self._notifier = notifier

    def place(self, oid: str) -> None:
        self._notifier(f"placed {oid}")

# ---------------- inheritance for reuse ----------------


class CartByInheritance(list[str]):
    MAX = 3

    def add_item(self, sku: str) -> None:
        if len(self) >= self.MAX:
            raise RuntimeError("cart is full")
        self.append(sku)


class Cart:
    MAX = 3

    def __init__(self) -> None:
        self._items: list[str] = []

    def add(self, sku: str) -> None:
        if len(self._items) >= self.MAX:
            raise RuntimeError("cart is full")
        self._items.append(sku)

    @property
    def items(self) -> tuple[str, ...]:
        return tuple(self._items)

# ---------------- leaky abstraction ----------------


class Session:
    def __init__(self) -> None:
        self.open = True


def lazy_lines(session: Session, rows: list[str]) -> Iterator[str]:
    if not session.open:
        raise RuntimeError("could not initialize lazy collection: session closed")
    yield from rows


class LeakyRepository:
    def lines_of(self, oid: str) -> Iterator[str]:
        s = Session()
        lines = lazy_lines(s, ["TEA", "MUG"])          # nothing read yet
        s.open = False                                 # the transaction ended
        return lines


class SealedRepository:
    def lines_of(self, oid: str) -> tuple[str, ...]:
        s = Session()
        loaded = tuple(lazy_lines(s, ["TEA", "MUG"]))  # read while open
        s.open = False
        return loaded


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert items_after_adding_tea() == 1
    assert items_after_adding_tea() == 2               # leftovers from the first run
    assert items_after_adding_tea_to([]) == 1 and items_after_adding_tea_to([]) == 1

    loc = LocatorOrderService()
    try:
        loc.place("O-1")
        raise AssertionError("expected LookupError")
    except LookupError as e:
        assert str(e) == "no service registered for notifier"
    sent: list[str] = []
    ServiceLocator.register("notifier", sent.append)
    loc.place("O-1")
    ServiceLocator.reset()
    assert sent == ["placed O-1"]
    sent2: list[str] = []
    InjectedOrderService(sent2.append).place("O-2")
    assert sent2 == ["placed O-2"]

    inh = CartByInheritance()
    for s in ("TEA", "MUG", "POT"):
        inh.add_item(s)
    inh.append("LID")                                  # skips the limit
    assert len(inh) == 4
    cart = Cart()
    for s in ("TEA", "MUG", "POT"):
        cart.add(s)
    try:
        cart.add("LID")
        raise AssertionError("expected RuntimeError")
    except RuntimeError:
        pass
    assert cart.items == ("TEA", "MUG", "POT")

    leaky = LeakyRepository().lines_of("O-1")
    try:
        list(leaky)
        raise AssertionError("expected RuntimeError")
    except RuntimeError as e:
        assert "session closed" in str(e)
    assert SealedRepository().lines_of("O-1") == ("TEA", "MUG")

    print("global cart: 1 then 2; injected list: 1 and 1")
    print("service locator failed at call time; DI fails at construction")
    print("Cart(list): append skipped the limit; composition kept it")
    print("lazy generator read after the session closed raised; loaded tuple works")
    print("anti_patterns: OK")


if __name__ == "__main__":
    main()
