"""A layered mini-app (controller -> service -> domain <- adapter), wired as ports and adapters.

Mirrors code/09-modern-patterns/LayeredApp.java and page 09 (Modern code patterns).
What differs in Python:
- Layers would normally be packages (app/web, app/service, app/domain, app/adapters). Here they
  are sections of one file, and the architecture test reads each class's type hints instead of
  Java reflection. In a real project, a tool that checks imports between packages does this job.
"""
from __future__ import annotations

import inspect
from dataclasses import dataclass
from enum import Enum
from typing import Protocol, get_type_hints

# ================= domain (inner ring) =================


class Payment(Enum):
    CARD = "CARD"
    UPI = "UPI"
    COD = "COD"


@dataclass(frozen=True)
class Order:
    COD_LIMIT_PAISE = 500_000          # ₹5,000 (a class attribute, not a field)
    id: str
    customer: str
    total_paise: int
    payment: Payment

    def __post_init__(self) -> None:
        if self.total_paise <= 0:
            raise ValueError("total must be positive")
        if self.payment is Payment.COD and self.total_paise > self.COD_LIMIT_PAISE:
            raise ValueError("cash on delivery only up to ₹5,000")


class OrderRepository(Protocol):        # a port, owned by the domain
    def save(self, o: Order) -> None: ...
    def find_by_id(self, oid: str) -> Order | None: ...
    def next_id(self) -> str: ...

# ================= application service =================


@dataclass(frozen=True)
class PlaceOrder:
    customer: str
    total_paise: int
    payment: Payment


class OrderApplicationService:
    def __init__(self, orders: OrderRepository) -> None:
        self._orders = orders

    def place(self, cmd: PlaceOrder) -> str:          # the transaction would start here
        o = Order(self._orders.next_id(), cmd.customer, cmd.total_paise, cmd.payment)
        self._orders.save(o)
        return o.id

    def find(self, oid: str) -> Order | None:
        return self._orders.find_by_id(oid)

# ================= controller (outer ring) =================


@dataclass(frozen=True)
class Response:
    status: int
    body: str


class OrderController:
    def __init__(self, service: OrderApplicationService) -> None:
        self._service = service

    def post(self, body: dict[str, str]) -> Response:   # POST /orders
        try:
            customer, total, pay = body["customer"], body["totalPaise"], body["payment"]
        except KeyError:
            return Response(400, "missing field")
        try:
            paise, payment = int(total), Payment(pay)
        except ValueError:
            return Response(400, "bad field")
        try:
            return Response(201, self._service.place(PlaceOrder(customer, paise, payment)))
        except ValueError as e:
            return Response(422, str(e))

    def get(self, oid: str) -> Response:                 # GET /orders/{id}
        o = self._service.find(oid)
        return Response(200, f"{o.id} {o.total_paise}") if o else Response(404, f"no order {oid}")

# ================= adapter (outer ring) =================


class InMemoryOrderStore:
    def __init__(self) -> None:
        self._rows: dict[str, Order] = {}
        self._seq = 0

    def save(self, o: Order) -> None:
        self._rows[o.id] = o

    def find_by_id(self, oid: str) -> Order | None:
        return self._rows.get(oid)

    def next_id(self) -> str:
        self._seq += 1
        return f"O-{self._seq}"


class BadOrderView:                      # a domain class that reached outwards
    def __init__(self, order: Order) -> None:
        self.order = order

    def to_response(self) -> Response:
        return Response(200, self.order.id)

# ================= a tiny architecture test =================


def mentions(cls: type) -> set[object]:
    out: set[object] = set()
    for _, fn in inspect.getmembers(cls, inspect.isfunction):
        out.update(get_type_hints(fn).values())
    return out


ALLOWED = {"controller": {"controller", "service", "domain"}, "service": {"service", "domain"},
           "domain": {"domain"}, "adapter": {"adapter", "domain"}}


def violations(layer_of: dict[type, str]) -> list[str]:
    bad = []
    for cls, layer in layer_of.items():
        for used in mentions(cls):
            target = layer_of.get(used)  # type: ignore[call-overload]
            if target and target not in ALLOWED[layer]:
                bad.append(f"{cls.__name__} ({layer}) -> {used.__name__} ({target})")  # type: ignore[attr-defined]
    return bad


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    api = OrderController(OrderApplicationService(InMemoryOrderStore()))
    ok = api.post({"customer": "asha", "totalPaise": "49900", "payment": "UPI"})
    assert ok == Response(201, "O-1")
    assert api.get("O-1") == Response(200, "O-1 49900") and api.get("O-9").status == 404
    assert api.post({"customer": "asha"}).status == 400
    assert api.post({"customer": "ravi", "totalPaise": "x", "payment": "UPI"}).status == 400
    cod = api.post({"customer": "ravi", "totalPaise": "700000", "payment": "COD"})
    assert cod.status == 422 and "₹5,000" in cod.body

    layers: dict[type, str] = {OrderController: "controller", Response: "controller",
                               OrderApplicationService: "service", PlaceOrder: "service",
                               Order: "domain", Payment: "domain", OrderRepository: "domain",
                               InMemoryOrderStore: "adapter"}
    assert violations(layers) == [], violations(layers)
    layers[BadOrderView] = "domain"
    assert violations(layers) == ["BadOrderView (domain) -> Response (controller)"], violations(layers)

    print("POST /orders -> 201; missing field -> 400; COD over Rs 5,000 -> 422")
    print("arch test caught BadOrderView (domain) -> Response (controller)")
    print("layered_app: OK")


if __name__ == "__main__":
    main()
