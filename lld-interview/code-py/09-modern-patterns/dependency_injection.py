"""Dependency injection: OrderService receives its repository, notifier and clock.

Mirrors code/09-modern-patterns/DependencyInjection.java and page 09 (Modern code patterns).
What differs in Python:
- There is no field injection with annotations; the nearest thing is setting attributes after
  construction, which a test does with plain assignment (Python has no private fields to break).
- The clock is a plain callable that returns a datetime; a test passes a lambda.
- The tiny container reads constructor parameters from type hints (inspect + typing.get_type_hints),
  which is how Python containers such as FastAPI's Depends find what to build.
"""
from __future__ import annotations

import inspect
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Callable, Protocol, get_type_hints


@dataclass(frozen=True)
class Order:
    id: str
    customer: str
    total_paise: int
    placed_at: datetime


class OrderRepository(Protocol):
    def save(self, o: Order) -> None: ...
    def find_by_id(self, oid: str) -> Order | None: ...


class Notifier(Protocol):
    def send(self, customer: str, text: str) -> None: ...


Clock = Callable[[], datetime]


# ---------------- before: the service builds its own helpers ----------------
class SqlOrderRepository:
    def __init__(self, url: str) -> None:
        raise ConnectionError(f"cannot reach {url}")   # a real one would connect here


class OrderServiceBefore:
    def __init__(self) -> None:
        self._repo = SqlOrderRepository("db.prod:5432")   # hidden choice
        self._now = datetime.now                           # hidden clock


# ---------------- after: constructor injection ----------------
class OrderService:
    def __init__(self, repo: OrderRepository, notifier: Notifier, clock: Clock) -> None:
        if repo is None or notifier is None or clock is None:
            raise TypeError("every dependency is required")
        self._repo, self._notifier, self._clock = repo, notifier, clock
        self._next = 1

    def place(self, customer: str, total_paise: int) -> Order:
        if total_paise <= 0:
            raise ValueError("empty order")
        o = Order(f"O-{self._next}", customer, total_paise, self._clock())
        self._next += 1
        self._repo.save(o)
        self._notifier.send(customer, f"Order {o.id} placed")
        return o


class InMemoryOrderRepository:
    def __init__(self) -> None:
        self.rows: dict[str, Order] = {}

    def save(self, o: Order) -> None:
        self.rows[o.id] = o

    def find_by_id(self, oid: str) -> Order | None:
        return self.rows.get(oid)


class SmsNotifier:
    def __init__(self) -> None:
        self.sent: list[str] = []

    def send(self, customer: str, text: str) -> None:
        self.sent.append(f"SMS to {customer}: {text}")


class EmailNotifier:
    def __init__(self) -> None:
        self.sent: list[str] = []

    def send(self, customer: str, text: str) -> None:
        self.sent.append(f"email to {customer}: {text}")


# ---------------- setter-style injection, for comparison ----------------
class SetterInjectedService:
    repo: OrderRepository | None = None
    notifier: Notifier | None = None

    def place(self, customer: str) -> None:
        assert self.repo is not None
        self.repo.save(Order("S-1", customer, 100, datetime.fromtimestamp(0, timezone.utc)))
        self.notifier.send(customer, "placed")  # type: ignore[union-attr]  # AttributeError if never set


# ---------------- a tiny container ----------------
class MiniContainer:
    def __init__(self) -> None:
        self._bindings: dict[type, type] = {}
        self._instances: dict[object, object] = {}
        self._creating: list[type] = []

    def bind(self, typ: object, impl: type) -> MiniContainer:
        self._bindings[typ] = impl  # type: ignore[index]
        return self

    def instance(self, key: object, obj: object) -> MiniContainer:
        self._instances[key] = obj
        return self

    def get(self, typ: object) -> object:
        if typ in self._instances:
            return self._instances[typ]                    # one per type
        impl = self._bindings.get(typ, typ)  # type: ignore[call-overload]
        if impl in self._creating:
            path = [c.__name__ for c in self._creating] + [impl.__name__]
            raise RuntimeError("circular dependency: " + " -> ".join(path))
        self._creating.append(impl)
        try:
            hints = get_type_hints(impl.__init__)
            params = [p for p in inspect.signature(impl.__init__).parameters if p != "self"]
            obj = impl(*[self.get(hints[p]) for p in params])   # build parameters first
            self._instances[typ] = obj
            return obj
        finally:
            self._creating.pop()


class BillingService:
    def __init__(self, stock: StockService) -> None: ...


class StockService:
    def __init__(self, billing: BillingService) -> None: ...


class Greeter:
    def __init__(self, repo: OrderRepository, notifier: Notifier) -> None:
        self.repo, self.notifier = repo, notifier


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    try:
        OrderServiceBefore()
        raise AssertionError("expected ConnectionError")
    except ConnectionError as e:
        assert str(e) == "cannot reach db.prod:5432"

    fixed = datetime(2026, 3, 1, 10, 0, tzinfo=timezone.utc)
    memory, sms = InMemoryOrderRepository(), SmsNotifier()
    svc = OrderService(memory, sms, lambda: fixed)
    o = svc.place("asha", 49_900)
    assert memory.find_by_id("O-1") == o and o.placed_at == fixed
    assert sms.sent == ["SMS to asha: Order O-1 placed"]

    email = EmailNotifier()
    OrderService(memory, email, lambda: fixed).place("ravi", 10_000)
    assert email.sent == ["email to ravi: Order O-1 placed"]

    try:
        OrderService(memory, None, lambda: fixed)  # type: ignore[arg-type]
        raise AssertionError("expected TypeError")
    except TypeError:
        pass

    setter = SetterInjectedService()
    setter.repo = memory
    try:
        setter.place("asha")
        raise AssertionError("expected AttributeError")
    except AttributeError:
        pass                                   # the notifier was never set; S-1 was already saved
    assert memory.find_by_id("S-1") is not None

    box = MiniContainer().bind(OrderRepository, InMemoryOrderRepository).bind(Notifier, SmsNotifier)
    g1, g2 = box.get(Greeter), box.get(Greeter)
    assert g1 is g2 and isinstance(g1.repo, InMemoryOrderRepository)  # type: ignore[attr-defined]

    try:
        MiniContainer().get(BillingService)
        raise AssertionError("expected RuntimeError")
    except RuntimeError as e:
        assert str(e) == "circular dependency: BillingService -> StockService -> BillingService", e

    print("before: OrderServiceBefore cannot be built without a database")
    print("after: in-memory store, fixed clock, SMS; email swapped in at the root")
    print("constructor injection fails at construction; setter injection fails inside place()")
    print("container: one instance per type; circular dependency refused")
    print("dependency_injection: OK")


if __name__ == "__main__":
    main()
