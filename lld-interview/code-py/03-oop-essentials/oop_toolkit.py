"""OOP essentials and the Python toolkit, each claim checked with assert.

Mirrors code/03-oop-essentials/OopToolkit.java and page 03.
What differs in Python:
- Nothing is truly private. A leading underscore (_balance) is a convention that says
  "not part of the public surface"; a property gives read access without a setter.
- There is no overloading: a second def with the same name replaces the first.
  functools.singledispatch picks a function by the run-time type of the first argument.
- The fragile-base-class trap shows up the other way round: dict.update() and the dict
  constructor do not call an overridden __setitem__, so a dict subclass misses writes.
- Defining __eq__ without __hash__ makes instances unhashable (__hash__ is set to None).
- Sealed types do not exist. A union type plus match and typing.assert_never lets a type
  checker (mypy, pyright) report a missing case before the code runs; at run time,
  assert_never raises AssertionError only when an unhandled value actually reaches it.
Money is in paise (ints) so the sums are exact.
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from collections import UserDict
from dataclasses import FrozenInstanceError, dataclass
from enum import Enum
from functools import singledispatch
from typing import Protocol, assert_never, runtime_checkable


# ---------- 1. Encapsulation ----------
class Account:
    def __init__(self) -> None:
        self._balance = 0  # underscore: "do not touch from outside"

    @property
    def balance(self) -> int:  # read-only: there is no setter
        return self._balance

    def deposit(self, paise: int) -> None:
        if paise <= 0:
            raise ValueError("deposit must be positive")
        self._balance += paise

    def withdraw(self, paise: int) -> None:
        if paise <= 0:
            raise ValueError("withdraw must be positive")
        if paise > self._balance:
            raise ValueError("insufficient funds")
        self._balance -= paise


# ---------- 2. Overriding, and dispatch on the run-time type ----------
class Animal:
    def sound(self) -> str:
        return "..."


class Dog(Animal):
    def sound(self) -> str:
        return "woof"

    def fetch(self) -> str:
        return "fetching"


class Puppy(Dog):
    def sound(self) -> str:
        return "yip"


@singledispatch
def greet(a: Animal) -> str:
    return "greet(Animal)"


@greet.register
def _(d: Dog) -> str:
    return "greet(Dog)"


# ---------- 3. Fragile base class ----------
class CountingDictByInheritance(dict):
    """Counts writes by overriding __setitem__. dict.update() never calls it."""

    def __init__(self, *args, **kwargs) -> None:
        self.writes = 0
        super().__init__(*args, **kwargs)

    def __setitem__(self, key, value) -> None:
        self.writes += 1
        super().__setitem__(key, value)


class CountingDict:
    """Composition: holds a dict and decides itself what counts as a write."""

    def __init__(self) -> None:
        self._inner: dict = {}
        self.writes = 0

    def __setitem__(self, key, value) -> None:
        self.writes += 1
        self._inner[key] = value

    def update(self, other: dict) -> None:
        for k, v in other.items():
            self[k] = v

    def __len__(self) -> int:
        return len(self._inner)


class CountingUserDict(UserDict):
    """UserDict is written so that update() goes through __setitem__."""

    def __init__(self, *args, **kwargs) -> None:
        self.writes = 0
        super().__init__(*args, **kwargs)

    def __setitem__(self, key, value) -> None:
        self.writes += 1
        super().__setitem__(key, value)


# ---------- 4. Equality ----------
class MoneyEqOnly:
    """__eq__ without __hash__: Python sets __hash__ to None."""

    def __init__(self, paise: int, currency: str) -> None:
        self.paise, self.currency = paise, currency

    def __eq__(self, other: object) -> bool:
        return isinstance(other, MoneyEqOnly) and (self.paise, self.currency) == (other.paise, other.currency)


@dataclass(frozen=True)
class Money:
    """A value object: equal when all fields are equal; frozen, so hashable."""
    paise: int
    currency: str

    def __post_init__(self) -> None:
        if self.paise < 0:
            raise ValueError("negative money")

    def plus(self, other: Money) -> Money:
        if self.currency != other.currency:
            raise ValueError("currency mismatch")
        return Money(self.paise + other.paise, self.currency)


class Customer:
    """An entity: equal when the id is equal."""

    def __init__(self, cid: str, email: str) -> None:
        self._id, self.email = cid, email

    def __eq__(self, other: object) -> bool:
        return isinstance(other, Customer) and other._id == self._id

    def __hash__(self) -> int:
        return hash(self._id)


class MutableKey:
    def __init__(self, x: int) -> None:
        self.x = x

    def __eq__(self, other: object) -> bool:
        return isinstance(other, MutableKey) and other.x == self.x

    def __hash__(self) -> int:
        return hash(self.x)


# ---------- 5. Defensive copies ----------
class LeakyOrder:
    def __init__(self) -> None:
        self._items: list[str] = []

    def add_item(self, item: str) -> None:
        self._items.append(item)

    @property
    def items(self) -> list[str]:
        return self._items  # hands out the real list


class SafeOrder:
    def __init__(self, start: list[str]) -> None:
        self._items = list(start)  # copy in

    def add_item(self, item: str) -> None:
        self._items.append(item)

    @property
    def items(self) -> tuple[str, ...]:
        return tuple(self._items)  # copy out, and a tuple cannot be changed


# ---------- 6. Abstract class, Protocol, Enum, closed set of types ----------
class Report(ABC):
    """Abstract class: shared steps here, one step left to subclasses."""

    def render(self) -> str:
        return f"== {self.title()} ==\n{self.body()}"

    def title(self) -> str:
        return "Report"

    @abstractmethod
    def body(self) -> str: ...


class SalesReport(Report):
    def body(self) -> str:
        return "sales: 42"


class Notifier(Protocol):
    def send(self, to: str, msg: str) -> str: ...


@runtime_checkable
class CheckedNotifier(Protocol):
    def send(self, to: str, msg: str) -> str: ...


class SmsNotifier:  # never names Notifier: it fits because it has send()
    def send(self, to: str, msg: str) -> str:
        return f"SMS to {to}: {msg}"


def notify_all(n: Notifier, to: list[str], msg: str) -> list[str]:
    return [n.send(t, msg) for t in to]


class Shipping(Enum):
    STANDARD = ("standard", 5, 4_000, 1_000)
    EXPRESS = ("express", 1, 9_000, 2_000)
    PICKUP = ("pickup", 0, 0, 0)

    def __init__(self, label: str, days: int, base: int, per_kg: int) -> None:
        self.label, self.days, self.base, self.per_kg = label, days, base, per_kg

    def cost(self, kg: int) -> int:
        return self.base + self.per_kg * kg


@dataclass(frozen=True)
class Card:
    last4: str
    amount: int


@dataclass(frozen=True)
class Wallet:
    wallet_id: str
    amount: int


@dataclass(frozen=True)
class Upi:
    handle: str
    amount: int


Payment = Card | Wallet | Upi


def fee(p: Payment) -> int:
    match p:
        case Card(amount=amount):
            return amount * 2 // 100
        case Wallet() | Upi():
            return 0
        case _:
            assert_never(p)  # a type checker flags this line if a case is missing


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. Encapsulation
    acc = Account()
    acc.deposit(50_000)
    acc.withdraw(20_000)
    assert acc.balance == 30_000
    try:
        acc.withdraw(1_000_000)
        raise AssertionError("should refuse")
    except ValueError:
        pass
    try:
        acc.balance = 10**9  # type: ignore[misc]
        raise AssertionError("property without setter must refuse")
    except AttributeError:
        pass

    # 2. Dispatch
    a: Animal = Dog()
    assert a.sound() == "woof"  # the object decides
    assert greet(a) == "greet(Dog)"  # singledispatch looks at the run-time type, not the annotation
    assert Puppy().sound() == "yip" and greet(Puppy()) == "greet(Dog)"
    assert greet(Animal()) == "greet(Animal)"

    # 3. Fragile base class
    inh = CountingDictByInheritance(a=1)
    inh["b"] = 2
    inh.update({"c": 3, "d": 4})
    assert len(inh) == 4 and inh.writes == 1  # constructor and update skipped __setitem__
    comp = CountingDict()
    comp["a"] = 1
    comp.update({"b": 2, "c": 3})
    assert len(comp) == 3 and comp.writes == 3
    ud = CountingUserDict(a=1)
    ud["b"] = 2
    ud.update({"c": 3, "d": 4})
    assert ud.writes == 4
    print(f"fragile base: dict subclass counted {inh.writes} of 4 writes, composition {comp.writes} of 3")

    # 4. Equality
    assert MoneyEqOnly.__hash__ is None
    try:
        {MoneyEqOnly(50_000, "INR")}
        raise AssertionError("should be unhashable")
    except TypeError:
        pass
    s = {Money(50_000, "INR"), Money(50_000, "INR")}
    assert len(s) == 1 and Money(50_000, "INR") in s
    assert Money(100, "INR").plus(Money(250, "INR")) == Money(350, "INR")
    try:
        Money(1, "INR").paise = 2  # type: ignore[misc]
        raise AssertionError("frozen must refuse")
    except FrozenInstanceError:
        pass

    @dataclass
    class PlainPoint:
        x: int

    assert PlainPoint.__hash__ is None  # eq=True (default) and not frozen: unhashable

    c1 = Customer("C-7", "asha@old.example")
    tier = {c1: "gold"}
    c1.email = "asha@new.example"
    assert tier[Customer("C-7", "anything")] == "gold"

    key = MutableKey(1)
    ks = {key}
    key.x = 9
    assert key not in ks and MutableKey(1) not in ks and len(ks) == 1
    print("equality: __eq__ only -> unhashable; frozen dataclass -> 1 copy in a set")

    # 5. Defensive copies
    leaky = LeakyOrder()
    leaky.add_item("Dosa")
    leaky.items.append("Free cake")
    assert leaky.items == ["Dosa", "Free cake"]
    start = ["Dosa"]
    safe = SafeOrder(start)
    start.append("Free cake")
    snap = safe.items
    safe.add_item("Tea")
    assert safe.items == ("Dosa", "Tea") and snap == ("Dosa",)
    try:
        snap.append("x")  # type: ignore[attr-defined]
        raise AssertionError("tuple has no append")
    except AttributeError:
        pass

    # 6. ABC, Protocol, Enum, closed set of types
    try:
        Report()  # type: ignore[abstract]
        raise AssertionError("abstract class must refuse")
    except TypeError:
        pass
    assert SalesReport().render() == "== Report ==\nsales: 42"
    assert notify_all(SmsNotifier(), ["A", "B"], "hi") == ["SMS to A: hi", "SMS to B: hi"]
    assert isinstance(SmsNotifier(), CheckedNotifier)
    try:
        isinstance(SmsNotifier(), Notifier)
        raise AssertionError("plain Protocol must refuse isinstance")
    except TypeError:
        pass
    assert Shipping.STANDARD.cost(2) == 6_000 and Shipping.EXPRESS.cost(2) == 13_000
    assert Shipping.PICKUP.cost(50) == 0 and Shipping.EXPRESS.days == 1
    assert Shipping["EXPRESS"] is Shipping.EXPRESS and len(Shipping) == 3
    assert fee(Card("4242", 10_000)) == 200 and fee(Upi("asha@bank", 10_000)) == 0

    print("oop_toolkit: OK")


if __name__ == "__main__":
    main()
