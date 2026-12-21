"""Observer: an order publishes OrderPlaced; listeners subscribe without the order knowing them.

Mirrors code/08-behavioural-patterns/Observers.java and page 08 (Behavioural patterns).
What differs in Python:
- A listener is any callable. subscribe() returns a function that unsubscribes.
- The asynchronous bus hands calls to a concurrent.futures.ThreadPoolExecutor.
- weakref.WeakMethod lets a bus hold a bound method without keeping its object alive,
  which is one cure for the forgotten-listener leak. Java has no direct equivalent in
  everyday use; there you unsubscribe.
"""
from __future__ import annotations

import gc
import threading
import time
import weakref
from concurrent.futures import ThreadPoolExecutor, wait
from dataclasses import dataclass
from typing import Callable


@dataclass(frozen=True)
class OrderPlaced:
    order_id: str
    total_paise: int


Listener = Callable[[OrderPlaced], None]


class EventBus:
    def __init__(self) -> None:
        self._listeners: list[Listener] = []

    def subscribe(self, listener: Listener) -> Callable[[], None]:
        self._listeners.append(listener)
        return lambda: self._listeners.remove(listener)

    def publish(self, e: OrderPlaced) -> None:
        for listener in list(self._listeners):   # a copy: a listener may unsubscribe meanwhile
            listener(e)                           # same thread, in order

    def count(self) -> int:
        return len(self._listeners)


class AsyncEventBus(EventBus):
    def __init__(self, pool: ThreadPoolExecutor) -> None:
        super().__init__()
        self._pool = pool
        self.futures = []

    def publish(self, e: OrderPlaced) -> None:
        for listener in list(self._listeners):
            self.futures.append(self._pool.submit(listener, e))   # returns at once


class OrderService:
    def __init__(self, bus: EventBus, out: list[str]) -> None:
        self._bus, self.out = bus, out

    def place(self, order_id: str, total: int) -> None:
        self.out.append(f"order {order_id} saved")
        self._bus.publish(OrderPlaced(order_id, total))   # does not know who listens


# ---------------- pull model ----------------
class Order:
    def __init__(self, order_id: str) -> None:
        self.order_id, self.status = order_id, "NEW"
        self._watchers: list[Callable[[Order], None]] = []

    def watch(self, w: Callable[[Order], None]) -> None:
        self._watchers.append(w)

    def set_status(self, s: str) -> None:
        self.status = s
        for w in self._watchers:
            w(self)                                # sends itself; the watcher reads what it needs


# ---------------- the leak, and a weak-reference bus ----------------
class OrderScreen:
    def __init__(self) -> None:
        self.shown: list[str] = []

    def on_placed(self, e: OrderPlaced) -> None:
        self.shown.append(e.order_id)


class WeakEventBus:
    """Holds bound methods weakly: a listener whose object is gone is dropped."""

    def __init__(self) -> None:
        self._refs: list[weakref.WeakMethod] = []

    def subscribe(self, method) -> None:
        self._refs.append(weakref.WeakMethod(method))

    def publish(self, e: OrderPlaced) -> None:
        alive = []
        for r in self._refs:
            m = r()
            if m is not None:
                m(e)
                alive.append(r)
        self._refs = alive

    def count(self) -> int:
        return len(self._refs)


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # push model
    out: list[str] = []
    bus = EventBus()
    svc = OrderService(bus, out)
    bus.subscribe(lambda e: out.append(f"email: thanks for {e.order_id}"))
    bus.subscribe(lambda e: out.append(f"points: +{e.total_paise // 10_000}"))
    svc.place("O-2", 49_900)
    assert out == ["order O-2 saved", "email: thanks for O-2", "points: +4"]
    unsubscribe_sms = bus.subscribe(lambda e: out.append(f"sms: {e.order_id} confirmed"))
    out.clear()
    svc.place("O-3", 120_000)
    assert out[3] == "sms: O-3 confirmed"
    unsubscribe_sms()
    assert bus.count() == 2

    # pull model
    o = Order("O-5")
    seen: list[str] = []
    o.watch(lambda src: seen.append(f"{src.order_id} is {src.status}"))
    o.set_status("PAID")
    o.set_status("SHIPPED")
    assert seen == ["O-5 is PAID", "O-5 is SHIPPED"]

    # synchronous: a slow listener blocks the publisher; an exception stops the rest
    sync = EventBus()
    sync.subscribe(lambda e: time.sleep(0.3))
    t0 = time.perf_counter()
    sync.publish(OrderPlaced("O-6", 1))
    assert time.perf_counter() - t0 >= 0.3

    fragile = EventBus()
    ran: list[str] = []

    def broken(e: OrderPlaced) -> None:
        raise RuntimeError("sms gateway down")

    fragile.subscribe(lambda e: ran.append("email"))
    fragile.subscribe(broken)
    fragile.subscribe(lambda e: ran.append("points"))
    try:
        fragile.publish(OrderPlaced("O-7", 1))
        assert False
    except RuntimeError as err:
        assert str(err) == "sms gateway down"
    assert ran == ["email"]

    # asynchronous: publish returns at once
    with ThreadPoolExecutor(max_workers=2) as pool:
        abus = AsyncEventBus(pool)
        threads: list[str] = []
        abus.subscribe(lambda e: (time.sleep(0.3), threads.append(threading.current_thread().name)))
        abus.subscribe(lambda e: threads.append(threading.current_thread().name))
        t0 = time.perf_counter()
        abus.publish(OrderPlaced("O-8", 1))
        assert time.perf_counter() - t0 < 0.1
        wait(abus.futures)
        assert len(threads) == 2 and threading.current_thread().name not in threads

    # the leak: a strong list keeps a closed screen alive and notified
    app = EventBus()
    screen = OrderScreen()
    app.subscribe(screen.on_placed)               # the bound method holds the screen
    ref = weakref.ref(screen)
    del screen
    gc.collect()
    assert ref() is not None
    app.publish(OrderPlaced("O-9", 1))
    assert ref().shown == ["O-9"]

    # a weak bus lets it go (CPython frees it as soon as the last strong reference is gone)
    weak = WeakEventBus()
    s2 = OrderScreen()
    weak.subscribe(s2.on_placed)
    weak.publish(OrderPlaced("O-10", 1))
    assert s2.shown == ["O-10"]
    del s2
    gc.collect()
    weak.publish(OrderPlaced("O-11", 1))
    assert weak.count() == 0

    print("push and pull models; unsubscribe removes the SMS listener")
    print("sync: a 0.3 s listener blocked publish; an exception stopped the rest")
    print("async: publish returned at once; listeners ran on pool threads")
    print("leak: a strong list kept the closed screen; WeakMethod let it go")
    print("observers: OK")


if __name__ == "__main__":
    main()
