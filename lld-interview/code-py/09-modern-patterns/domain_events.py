"""Domain events, an in-process event bus, publish timing and the outbox.

Mirrors code/09-modern-patterns/DomainEvents.java and page 09 (Modern code patterns).
What differs in Python:
- The bus is keyed by the event's class; subscribe returns a function that unsubscribes.
- The "database" is a small class with a transaction; sqlite3 would behave the same way for
  the outbox, but plain dicts keep the flow easy to read.
- The asynchronous bus uses concurrent.futures.ThreadPoolExecutor; a handler's exception stays
  inside its Future and never reaches the publisher.
"""
from __future__ import annotations

import threading
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from typing import Callable


@dataclass(frozen=True)
class OrderPlaced:
    event_id: str
    order_id: str
    customer: str
    total_paise: int


@dataclass(frozen=True)
class OrderCancelled:
    event_id: str
    order_id: str


DomainEvent = OrderPlaced | OrderCancelled


@dataclass
class Order:
    id: str
    customer: str
    total_paise: int
    status: str = "NEW"
    _events: list[DomainEvent] = field(default_factory=list)

    def place(self) -> None:
        if self.status != "NEW":
            raise RuntimeError(f"already {self.status}")
        self.status = "PLACED"
        self._events.append(OrderPlaced(f"E-{self.id}-placed", self.id, self.customer, self.total_paise))

    def pull_events(self) -> list[DomainEvent]:
        out, self._events = self._events, []
        return out


class EventBus:
    def __init__(self) -> None:
        self._handlers: dict[type, list[Callable]] = {}

    def subscribe(self, typ: type, handler: Callable) -> Callable[[], None]:
        self._handlers.setdefault(typ, []).append(handler)
        return lambda: self._handlers[typ].remove(handler)

    def publish(self, e: DomainEvent) -> None:
        for h in list(self._handlers.get(type(e), [])):
            self._deliver(h, e)

    def _deliver(self, h: Callable, e: DomainEvent) -> None:
        h(e)                                            # same thread, in order


class AsyncEventBus(EventBus):
    def __init__(self, pool: ThreadPoolExecutor) -> None:
        super().__init__()
        self._pool = pool

    def _deliver(self, h: Callable, e: DomainEvent) -> None:
        self._pool.submit(h, e)                         # returns at once


class Db:
    def __init__(self) -> None:
        self.orders: dict[str, str] = {}
        self.outbox: dict[str, DomainEvent] = {}
        self.fail_next_commit = False

    def begin(self) -> Tx:
        return Tx(self)


class Tx:
    def __init__(self, db: Db) -> None:
        self.db, self.orders, self.outbox = db, {}, {}

    def commit(self) -> None:
        if self.db.fail_next_commit:
            self.db.fail_next_commit = False
            raise RuntimeError("commit failed")
        self.db.orders.update(self.orders)
        self.db.outbox.update(self.outbox)


class Crash(Exception):
    pass


class OrderService:
    def __init__(self, db: Db, bus: EventBus) -> None:
        self.db, self.bus, self.crash_after_commit = db, bus, False

    def place_publishing_before_commit(self, o: Order) -> None:
        tx = self.db.begin()
        o.place()
        tx.orders[o.id] = o.status
        for e in o.pull_events():
            self.bus.publish(e)                         # handlers run now...
        tx.commit()                                     # ...and this may still fail

    def place_publishing_after_commit(self, o: Order) -> None:
        tx = self.db.begin()
        o.place()
        tx.orders[o.id] = o.status
        tx.commit()
        if self.crash_after_commit:
            raise Crash()                               # events were only in memory
        for e in o.pull_events():
            self.bus.publish(e)

    def place_with_outbox(self, o: Order) -> None:
        tx = self.db.begin()
        o.place()
        tx.orders[o.id] = o.status
        for e in o.pull_events():
            tx.outbox[e.event_id] = e                   # same transaction as the order
        tx.commit()
        if self.crash_after_commit:
            raise Crash()


def relay(db: Db, bus: EventBus, crash_before_mark: bool) -> int:
    n = 0
    for e in list(db.outbox.values()):
        bus.publish(e)
        n += 1
        if crash_before_mark:
            return n                                    # published, not marked
        del db.outbox[e.event_id]
    return n


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    bus = EventBus()
    emails: list[str] = []
    stock: list[str] = []
    bus.subscribe(OrderPlaced, lambda e: emails.append(f"email {e.customer} about {e.order_id}"))
    stop_stock = bus.subscribe(OrderPlaced, lambda e: stock.append(f"reserve {e.order_id}"))
    bus.publish(OrderPlaced("E-0", "O-0", "asha", 1))
    assert len(emails) == 1 and len(stock) == 1
    stop_stock()
    bus.publish(OrderPlaced("E-00", "O-00", "asha", 1))
    assert len(emails) == 2 and len(stock) == 1
    emails.clear()

    db = Db()
    svc = OrderService(db, bus)
    db.fail_next_commit = True
    try:
        svc.place_publishing_before_commit(Order("O-1", "asha", 49_900))
        raise AssertionError("expected RuntimeError")
    except RuntimeError as e:
        assert str(e) == "commit failed"
    assert emails == ["email asha about O-1"] and "O-1" not in db.orders
    emails.clear()

    svc.crash_after_commit = True
    try:
        svc.place_publishing_after_commit(Order("O-2", "ravi", 10_000))
        raise AssertionError("expected Crash")
    except Crash:
        pass
    assert "O-2" in db.orders and emails == []

    try:
        svc.place_with_outbox(Order("O-3", "meera", 20_000))
        raise AssertionError("expected Crash")
    except Crash:
        pass
    assert "O-3" in db.orders and "E-O-3-placed" in db.outbox
    assert relay(db, bus, True) == 1 and relay(db, bus, False) == 1 and not db.outbox
    assert emails == ["email meera about O-3"] * 2      # at least once

    seen: set[str] = set()
    points: list[str] = []
    bus2 = EventBus()

    def add_points(e: OrderPlaced) -> None:
        if e.event_id not in seen:
            seen.add(e.event_id)
            points.append(f"+{e.total_paise // 10_000}")
    bus2.subscribe(OrderPlaced, add_points)
    p = OrderPlaced("E-7", "O-7", "asha", 50_000)
    bus2.publish(p)
    bus2.publish(p)
    assert points == ["+5"]

    done = threading.Event()

    def failing(e: OrderPlaced) -> None:
        raise RuntimeError("SMS gateway down")
    with ThreadPoolExecutor(max_workers=2) as pool:
        a = AsyncEventBus(pool)
        a.subscribe(OrderPlaced, failing)
        a.subscribe(OrderPlaced, lambda e: done.set())
        a.publish(OrderPlaced("E-8", "O-8", "ravi", 1))    # does not raise
        assert done.wait(2)

    print("before commit + failed commit: email sent for an order never saved")
    print("after commit + crash: order saved, email lost")
    print("outbox + crash: event kept, relayed twice, handler dedupes by event id")
    print("domain_events: OK")


if __name__ == "__main__":
    main()
