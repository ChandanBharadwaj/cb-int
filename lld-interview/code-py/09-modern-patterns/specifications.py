"""Specification: business rules as objects combined with &, | and ~.

Mirrors code/09-modern-patterns/Specifications.java and page 09 (Modern code patterns).
What differs in Python:
- and / or / not are spelled with the operators &, | and ~ (__and__, __or__, __invert__).
- The standard library has sqlite3, so this file runs the generated WHERE clause against a real
  in-memory database and asserts it returns the same orders as the in-memory check.
"""
from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from typing import Callable, Generic, TypeVar

T = TypeVar("T")


@dataclass(frozen=True)
class ShopOrder:
    id: str
    status: str
    total_paise: int
    payment: str
    city: str


@dataclass(frozen=True)
class Spec(Generic[T]):
    test: Callable[[T], bool]
    sql: str
    params: tuple[object, ...] = ()

    def is_satisfied_by(self, t: T) -> bool:
        return self.test(t)

    def __and__(self, other: Spec[T]) -> Spec[T]:
        return Spec(lambda t: self.test(t) and other.test(t), f"({self.sql} AND {other.sql})", self.params + other.params)

    def __or__(self, other: Spec[T]) -> Spec[T]:
        return Spec(lambda t: self.test(t) or other.test(t), f"({self.sql} OR {other.sql})", self.params + other.params)

    def __invert__(self) -> Spec[T]:
        return Spec(lambda t: not self.test(t), f"NOT {self.sql}", self.params)


def paid() -> Spec[ShopOrder]:
    return Spec(lambda o: o.status == "PAID", "status = ?", ("PAID",))


def total_at_least(paise: int) -> Spec[ShopOrder]:
    return Spec(lambda o: o.total_paise >= paise, "total_paise >= ?", (paise,))


def cash_on_delivery() -> Spec[ShopOrder]:
    return Spec(lambda o: o.payment == "COD", "payment = ?", ("COD",))


def in_city(city: str) -> Spec[ShopOrder]:
    return Spec(lambda o: o.city == city, "city = ?", (city,))


DATA = [
    ShopOrder("O-1", "PAID", 120_000, "CARD", "Pune"),
    ShopOrder("O-2", "PENDING", 45_000, "COD", "Pune"),
    ShopOrder("O-3", "PAID", 30_000, "UPI", "Mumbai"),
    ShopOrder("O-4", "CANCELLED", 150_000, "CARD", "Delhi"),
    ShopOrder("O-5", "PAID", 99_900, "COD", "Mumbai"),
    ShopOrder("O-6", "PENDING", 210_000, "UPI", "Pune"),
    ShopOrder("O-7", "PAID", 250_000, "COD", "Delhi"),
    ShopOrder("O-8", "PENDING", 15_000, "CARD", "Mumbai"),
]


def find_all(spec: Spec[ShopOrder]) -> list[str]:
    return [o.id for o in DATA if spec.is_satisfied_by(o)]


def query(db: sqlite3.Connection, spec: Spec[ShopOrder]) -> list[str]:
    rows = db.execute(f"SELECT id FROM orders WHERE {spec.sql} ORDER BY id", spec.params)
    return [r[0] for r in rows]


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE orders (id TEXT, status TEXT, total_paise INTEGER, payment TEXT, city TEXT)")
    db.executemany("INSERT INTO orders VALUES (?, ?, ?, ?, ?)",
                   [(o.id, o.status, o.total_paise, o.payment, o.city) for o in DATA])

    big = total_at_least(100_000)
    chase = big & ~paid()
    assert find_all(chase) == ["O-4", "O-6"]
    assert chase.sql == "(total_paise >= ? AND NOT status = ?)" and chase.params == (100_000, "PAID")
    assert query(db, chase) == find_all(chase)                       # same rule, same answer

    mix = (paid() & cash_on_delivery()) | in_city("Pune")
    assert find_all(mix) == ["O-1", "O-2", "O-5", "O-6", "O-7"]
    assert query(db, mix) == find_all(mix)

    for spec in [paid(), ~cash_on_delivery(), big | in_city("Mumbai"), ~(paid() | big)]:
        assert query(db, spec) == find_all(spec), spec.sql

    odd = in_city("Pune' OR '1'='1")
    assert odd.sql == "city = ?" and query(db, odd) == [] == find_all(odd)

    print("big and not paid ->", find_all(chase), " WHERE", chase.sql)
    print("(paid and COD) or Pune ->", find_all(mix))
    print("sqlite3 returned the same ids as the in-memory check for every rule")
    print("specifications: OK")


if __name__ == "__main__":
    main()
