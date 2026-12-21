"""Repository: a collection-like interface per aggregate root, with an in-memory fake.

Mirrors code/09-modern-patterns/Repositories.java and page 09 (Modern code patterns).
What differs in Python:
- The interface is a typing.Protocol; the fake needs no "implements".
- The fake stores deep copies (copy.deepcopy), so a test cannot pass only because it changed an
  object it never saved.
- The DAO keeps rows as dicts, the shape a DB-API cursor would hand back.
"""
from __future__ import annotations

import copy
from dataclasses import dataclass, field
from enum import Enum
from typing import Protocol


class Status(Enum):
    PLACED = "PLACED"
    PAID = "PAID"
    CANCELLED = "CANCELLED"


@dataclass(frozen=True)
class Line:
    sku: str
    qty: int
    price_paise: int


@dataclass
class Order:  # the aggregate root
    id: str
    customer: str
    lines: tuple[Line, ...]
    status: Status = Status.PLACED

    def __post_init__(self) -> None:
        if not self.lines:
            raise ValueError("an order needs a line")

    @property
    def total_paise(self) -> int:
        return sum(l.qty * l.price_paise for l in self.lines)

    def pay(self) -> None:
        if self.status is not Status.PLACED:
            raise RuntimeError(f"cannot pay a {self.status.value} order")
        self.status = Status.PAID


class OrderRepository(Protocol):
    def find_by_id(self, oid: str) -> Order | None: ...
    def find_by_customer(self, customer: str) -> list[Order]: ...
    def save(self, order: Order) -> None: ...
    def next_id(self) -> str: ...


class InMemoryOrderRepository:
    def __init__(self) -> None:
        self._rows: dict[str, Order] = {}
        self._seq = 0

    def find_by_id(self, oid: str) -> Order | None:
        o = self._rows.get(oid)
        return copy.deepcopy(o) if o else None      # a fresh object, like a database

    def find_by_customer(self, customer: str) -> list[Order]:
        return [copy.deepcopy(o) for o in self._rows.values() if o.customer == customer]

    def save(self, order: Order) -> None:
        self._rows[order.id] = copy.deepcopy(order)

    def next_id(self) -> str:
        self._seq += 1
        return f"O-{self._seq}"


class SharingRepository:
    """The trap: hands out the stored object itself."""

    def __init__(self) -> None:
        self._rows: dict[str, Order] = {}

    def find_by_id(self, oid: str) -> Order | None:
        return self._rows.get(oid)

    def find_by_customer(self, customer: str) -> list[Order]:
        return []

    def save(self, order: Order) -> None:
        self._rows[order.id] = order

    def next_id(self) -> str:
        return f"X-{len(self._rows)}"


class OrderService:
    def __init__(self, orders: OrderRepository) -> None:
        self._orders = orders

    def place(self, customer: str, lines: list[Line]) -> str:
        o = Order(self._orders.next_id(), customer, tuple(lines))
        self._orders.save(o)
        return o.id

    def pay(self, oid: str) -> None:
        o = self._orders.find_by_id(oid)
        if o is None:
            raise KeyError(oid)
        o.pay()
        self._orders.save(o)

    def pay_but_forget_to_save(self, oid: str) -> None:  # a bug
        o = self._orders.find_by_id(oid)
        assert o is not None
        o.pay()


def contract(repo: OrderRepository) -> None:
    oid = repo.next_id()
    repo.save(Order(oid, "asha", (Line("TEA", 2, 25_000),)))
    back = repo.find_by_id(oid)
    assert back is not None and back.total_paise == 50_000
    back.pay()
    stored = repo.find_by_id(oid)
    assert stored is not None and stored.status is Status.PLACED, "a change is stored only by save"
    repo.save(back)
    stored = repo.find_by_id(oid)
    assert stored is not None and stored.status is Status.PAID
    assert repo.find_by_id("nope") is None
    assert len(repo.find_by_customer("asha")) == 1


@dataclass
class OrderDao:
    order_table: dict[str, dict[str, str]] = field(default_factory=dict)
    line_table: list[dict[str, object]] = field(default_factory=list)
    sql_log: list[str] = field(default_factory=list)

    def insert_order(self, row: dict[str, str]) -> None:
        self.order_table[row["id"]] = row
        self.sql_log.append("INSERT INTO orders ...")

    def insert_line(self, row: dict[str, object]) -> None:
        self.line_table.append(row)
        self.sql_log.append("INSERT INTO order_lines ...")

    def update_status(self, oid: str, status: str) -> None:
        self.order_table[oid] = {**self.order_table[oid], "status": status}
        self.sql_log.append("UPDATE orders SET status = ? WHERE id = ?")


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    repo = InMemoryOrderRepository()
    svc = OrderService(repo)
    oid = svc.place("asha", [Line("TEA", 2, 25_000), Line("MUG", 1, 39_900)])
    svc.pay(oid)
    stored = repo.find_by_id(oid)
    assert stored is not None and stored.status is Status.PAID and stored.total_paise == 89_900
    try:
        svc.pay(oid)
        raise AssertionError("expected RuntimeError")
    except RuntimeError:
        pass

    oid2 = svc.place("ravi", [Line("POT", 1, 99_900)])
    svc.pay_but_forget_to_save(oid2)
    stored = repo.find_by_id(oid2)
    assert stored is not None and stored.status is Status.PLACED    # bug visible

    sharing = SharingRepository()
    svc2 = OrderService(sharing)
    oid3 = svc2.place("ravi", [Line("POT", 1, 99_900)])
    svc2.pay_but_forget_to_save(oid3)
    stored = sharing.find_by_id(oid3)
    assert stored is not None and stored.status is Status.PAID      # bug hidden

    contract(InMemoryOrderRepository())

    dao = OrderDao()
    dao.insert_order({"id": "O-9", "customer": "meera", "status": "PLACED"})
    dao.insert_line({"order_id": "O-9", "sku": "TEA", "qty": 1, "price_paise": 25_000})
    dao.update_status("O-9", "CANCELLED")
    dao.update_status("O-9", "PAID")                                # nothing stops it
    assert dao.order_table["O-9"]["status"] == "PAID" and len(dao.sql_log) == 4

    print("service tested with an in-memory repository")
    print("copying fake shows a forgotten save; a sharing fake hides it")
    print("contract check passed; DAO let pay-after-cancel through")
    print("repositories: OK")


if __name__ == "__main__":
    main()
