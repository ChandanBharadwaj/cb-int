"""Design a food delivery order lifecycle: a customer orders from a restaurant's menu, the restaurant accepts
and cooks, a rider is found, picks the food up and delivers it; anyone may try to cancel.

Mirrors code/36-food-delivery/FoodDelivery.java and page 36 (Design a food delivery order lifecycle).
- Restaurant, MenuItem   a menu whose items can be switched off when they run out.
- Order, OrderItem       the order and its lines; Status is the state machine at the centre of the design.
- RULES                  the transition table: (status, event) -> next status, and which actor may fire it.
- CancellationPolicy     a strategy (typing.Protocol): who may cancel in which status, and the refund (example).
- OrderService.fire      every change goes through here, under the order's lock, optionally "only if the order is
                         still at the version I saw" (compare-and-set).
- Rider, Dispatcher      rider assignment: a strategy ranks free riders (nearest, best ETA); one offer at a time
                         with a timeout; Rider.claim() moves AVAILABLE -> OFFERED atomically; attach_rider() gives
                         an order at most one rider.
- EventBus, listeners    every change is an OrderEvent with a per-order sequence number; the Notifier sends each
                         message once, the TrackingView never lets an older event overwrite a newer one.
What differs in Python:
- Each order and each rider has a threading.Lock. Java's AtomicReference.compareAndSet becomes a short method
  that checks and sets under the rider's lock; the effect is the same: one caller wins.
- The GIL does not make "read the status, then write it" one step: the comparison at the end shows an order
  that is both refunded and accepted.
"""
from __future__ import annotations

import math
import random
import sys
import threading
from dataclasses import dataclass, field
from enum import Enum
from typing import Callable, Protocol


# ================= places, money, menu =================
@dataclass(frozen=True)
class Location:
    """A point on a flat city map, in km. Real systems use latitude, longitude and a road-distance service."""
    x: float
    y: float

    def km(self, o: Location) -> float:
        return math.hypot(self.x - o.x, self.y - o.y)


def rs(paise: int) -> str:
    """Money is whole paise in an int (page 33 explains why never a float)."""
    return f"Rs {paise // 100}.{paise % 100:02d}"


@dataclass
class MenuItem:
    id: str
    name: str
    price: int
    available: bool = True            # the restaurant switches it off when it runs out


@dataclass
class Restaurant:
    id: str
    name: str
    at: Location
    menu: dict[str, MenuItem] = field(default_factory=dict)
    open: bool = True

    def add(self, item_id: str, name: str, price: int) -> Restaurant:
        self.menu[item_id] = MenuItem(item_id, name, price)
        return self


@dataclass(frozen=True)
class OrderItem:
    """One line of an order. The price is copied at order time."""
    item_id: str
    name: str
    qty: int
    unit_price: int

    def total(self) -> int:
        return self.unit_price * self.qty


# ================= the state machine =================
class Actor(Enum):
    CUSTOMER = "CUSTOMER"
    RESTAURANT = "RESTAURANT"
    RIDER = "RIDER"
    SUPPORT = "SUPPORT"
    SYSTEM = "SYSTEM"


class Status(Enum):
    PLACED = 0
    ACCEPTED = 1
    PREPARING = 2
    READY_FOR_PICKUP = 3
    PICKED_UP = 4
    DELIVERED = 5
    REJECTED = 6
    CANCELLED = 7

    def is_final(self) -> bool:
        return self in (Status.DELIVERED, Status.REJECTED, Status.CANCELLED)

    def needs_rider(self) -> bool:
        return self in (Status.ACCEPTED, Status.PREPARING, Status.READY_FOR_PICKUP)


class Event(Enum):
    ACCEPT = "ACCEPT"
    REJECT = "REJECT"
    START_PREPARING = "START_PREPARING"
    MARK_READY = "MARK_READY"
    PICK_UP = "PICK_UP"
    DELIVER = "DELIVER"
    CANCEL = "CANCEL"


@dataclass(frozen=True)
class Rule:
    to: Status
    who: frozenset[Actor]
    assigned_rider_only: bool = False


# The order lifecycle as data. CANCEL is not here: the cancellation policy decides it.
RULES: dict[tuple[Status, Event], Rule] = {
    (Status.PLACED, Event.ACCEPT): Rule(Status.ACCEPTED, frozenset({Actor.RESTAURANT})),
    (Status.PLACED, Event.REJECT): Rule(Status.REJECTED, frozenset({Actor.RESTAURANT})),
    (Status.ACCEPTED, Event.START_PREPARING): Rule(Status.PREPARING, frozenset({Actor.RESTAURANT})),
    (Status.PREPARING, Event.MARK_READY): Rule(Status.READY_FOR_PICKUP, frozenset({Actor.RESTAURANT})),
    (Status.READY_FOR_PICKUP, Event.PICK_UP): Rule(Status.PICKED_UP, frozenset({Actor.RIDER}), True),
    (Status.PICKED_UP, Event.DELIVER): Rule(Status.DELIVERED, frozenset({Actor.RIDER}), True),
}


# ================= cancellation as a strategy =================
@dataclass(frozen=True)
class CancelDecision:
    allowed: bool
    refund_percent: int
    reason: str


def yes(pct: int, why: str) -> CancelDecision:
    return CancelDecision(True, pct, why)


def no(why: str) -> CancelDecision:
    return CancelDecision(False, 0, why)


class CancellationPolicy(Protocol):
    def decide(self, who: Actor, at: Status) -> CancelDecision: ...


class StandardCancellation:
    """An EXAMPLE policy: full refund before cooking starts, half while cooking, none after pickup."""

    def decide(self, who: Actor, at: Status) -> CancelDecision:
        if at.is_final():
            return no(f"the order is already {at.name}")
        if who is Actor.CUSTOMER:
            if at in (Status.PLACED, Status.ACCEPTED):
                return yes(100, "cooking has not started")
            if at in (Status.PREPARING, Status.READY_FOR_PICKUP):
                return yes(50, "the food is being made")
            return no("the food is on its way; the customer must ask support")
        if who is Actor.RESTAURANT:
            if at in (Status.ACCEPTED, Status.PREPARING):
                return yes(100, "the restaurant cannot make it")
            return no("the restaurant rejects a new order, and cannot cancel once it is ready")
        if who is Actor.SYSTEM:
            if at.value <= Status.READY_FOR_PICKUP.value:
                return yes(100, "a timer ran out (no accept, or no rider)")
            return no("timers do not cancel food that is on its way")
        if who is Actor.SUPPORT:
            return yes(0 if at is Status.PICKED_UP else 100, "support decided")
        return no("a rider declines an offer or calls support; never cancels")


# ================= the order and its events =================
@dataclass(frozen=True)
class OrderEvent:
    """One change to one order. seq counts the order's changes, so a reader can order them and spot repeats."""
    order_id: str
    seq: int
    frm: Status | None
    to: Status
    what: str
    by: Actor
    rider_id: str | None
    at: int


class Order:
    def __init__(self, oid: str, customer_id: str, r: Restaurant, items: list[OrderItem], drop_at: Location, now: int):
        self.id, self.customer_id, self.restaurant, self.items = oid, customer_id, r, tuple(items)
        self.drop_at, self.placed_at = drop_at, now
        self.total = sum(i.total() for i in items)
        self.lock = threading.Lock()                # guards everything below
        self.status = Status.PLACED
        self.rider_id: str | None = None
        self.seq = 0
        self.refunded = 0
        self.accepted_at = -1
        self.history: list[OrderEvent] = []

    def _record(self, frm: Status | None, to: Status, what: str, by: Actor, now: int) -> OrderEvent:
        """Caller holds the lock."""
        self.seq += 1
        e = OrderEvent(self.id, self.seq, frm, to, what, by, self.rider_id, now)
        self.history.append(e)
        return e


@dataclass(frozen=True)
class Result:
    ok: bool
    frm: Status
    to: Status
    refund: int = 0
    reason: str = ""


def refused(at: Status, why: str) -> Result:
    return Result(False, at, at, 0, why)


# ================= observers =================
Listener = Callable[[OrderEvent], None]


class EventBus:
    """In-process publish/subscribe (page 29 builds a real one). One failing listener does not stop the others."""

    def __init__(self) -> None:
        self._listeners: list[Listener] = []
        self.errors: list[str] = []

    def subscribe(self, fn: Listener) -> None:
        self._listeners.append(fn)

    def publish(self, e: OrderEvent) -> None:
        for fn in list(self._listeners):
            try:
                fn(e)
            except Exception as ex:                 # noqa: BLE001 - one bad listener must not stop the rest
                self.errors.append(f"{e.order_id}#{e.seq}: {ex}")


def straight_line_minutes(a: Location, b: Location, km_per_min: float) -> float:
    """Travel time. A real one asks a maps service."""
    return a.km(b) / km_per_min


class Notifier:
    """Tells each party what changed (page 32 does the sending). Events may arrive twice or out of order, so it
    remembers the newest seq sent to each recipient of each order and never sends an older or equal one."""

    def __init__(self, orders: Callable[[str], Order]):
        self._orders = orders
        self._newest_sent: dict[str, int] = {}     # "order>recipient" -> seq
        self._lock = threading.Lock()
        self.outbox: list[str] = []

    def __call__(self, e: OrderEvent) -> None:
        o = self._orders(e.order_id)
        cust, rest = f"customer:{o.customer_id}", f"restaurant:{o.restaurant.id}"
        msgs: dict[str, str] = {}
        if e.to is Status.PLACED:
            msgs[rest] = f"new order {o.id}"
        elif e.to in (Status.ACCEPTED, Status.PREPARING):
            msgs[cust] = (f"rider {e.rider_id} is on the way to the restaurant" if e.frm is e.to
                          else "accepted" if e.to is Status.ACCEPTED else "being prepared")
        elif e.to is Status.READY_FOR_PICKUP and e.rider_id:
            msgs[f"rider:{e.rider_id}"] = f"food ready at {o.restaurant.name}"
        elif e.to is Status.PICKED_UP:
            msgs[cust] = "on the way"
        elif e.to is Status.DELIVERED:
            msgs[cust] = "delivered"
        elif e.to is Status.REJECTED:
            msgs[cust] = "the restaurant could not take it; full refund"
        elif e.to is Status.CANCELLED:
            msgs[cust] = "cancelled"
            if e.by is not Actor.RESTAURANT:
                msgs[rest] = f"order {o.id} cancelled, stop cooking"
            if e.rider_id:
                msgs[f"rider:{e.rider_id}"] = f"order {o.id} cancelled"
        for to, text in msgs.items():
            key = f"{e.order_id}>{to}"
            with self._lock:
                if self._newest_sent.get(key, 0) >= e.seq:
                    continue                        # a repeat, or older than what they have
                self._newest_sent[key] = e.seq
                self.outbox.append(f"{to} <- {text}")


class TrackingView:
    """The customer's "track your order" screen. Events can arrive late or twice; the newest seq wins."""

    def __init__(self) -> None:
        self.lines: dict[str, OrderEvent] = {}
        self._lock = threading.Lock()

    def __call__(self, e: OrderEvent) -> None:
        with self._lock:
            old = self.lines.get(e.order_id)
            if old is None or e.seq > old.seq:      # an older event never wins
                self.lines[e.order_id] = e


class FakeRefunds:
    """The payment side (page 35). The key makes a repeated refund harmless."""

    def __init__(self) -> None:
        self.done: dict[str, int] = {}
        self._lock = threading.Lock()

    def refund(self, key: str, customer_id: str, paise: int) -> None:
        with self._lock:
            self.done.setdefault(key, paise)


# ================= riders and assignment =================
class RiderState(Enum):
    OFFLINE = "OFFLINE"
    AVAILABLE = "AVAILABLE"
    OFFERED = "OFFERED"
    BUSY = "BUSY"


class Rider:
    def __init__(self, rid: str, at: Location, km_per_min: float):
        self.id, self.at, self.km_per_min = rid, at, km_per_min     # 0.2 bicycle, 0.5 motorbike (examples)
        self.order_id: str | None = None
        self.state = RiderState.AVAILABLE
        self._lock = threading.Lock()

    def _cas(self, expect: RiderState, new: RiderState) -> bool:
        with self._lock:
            if self.state is not expect:
                return False
            self.state = new
            return True

    def claim(self) -> bool:
        """AVAILABLE -> OFFERED in one step: of two orders that want this rider, exactly one gets True."""
        return self._cas(RiderState.AVAILABLE, RiderState.OFFERED)

    def release(self) -> None:
        self._cas(RiderState.OFFERED, RiderState.AVAILABLE)

    def finish(self) -> None:
        self.order_id = None
        self._cas(RiderState.BUSY, RiderState.AVAILABLE)


@dataclass(frozen=True)
class Offer:
    order_id: str
    rider_id: str
    expires_at: int


class AssignmentStrategy(Protocol):
    def rank(self, pickup: Location, riders: list[Rider]) -> list[Rider]: ...


class NearestRider:
    """The closest free rider, in a straight line."""

    def rank(self, pickup: Location, riders: list[Rider]) -> list[Rider]:
        free = [r for r in riders if r.state is RiderState.AVAILABLE]
        return sorted(free, key=lambda r: (r.at.km(pickup), r.id))


class BestEta:
    """The free rider who can reach the restaurant soonest: distance and speed."""

    def rank(self, pickup: Location, riders: list[Rider]) -> list[Rider]:
        free = [r for r in riders if r.state is RiderState.AVAILABLE]
        return sorted(free, key=lambda r: (straight_line_minutes(r.at, pickup, r.km_per_min), r.id))


class Dispatcher:
    def __init__(self, strategy: AssignmentStrategy, offer_timeout: int):
        self.riders: dict[str, Rider] = {}
        self.offers: dict[str, Offer] = {}            # order id -> its one open offer
        self.asked: dict[str, set[str]] = {}          # order id -> riders already asked
        self.strategy, self.offer_timeout = strategy, offer_timeout
        self._lock = threading.Lock()                 # guards offers and asked
        self.orders: OrderService | None = None

    def add_rider(self, r: Rider) -> None:
        self.riders[r.id] = r

    def offer_next(self, o: Order, now: int) -> Offer | None:
        """Offers the order to the best rider not asked yet; a rider another order claimed a moment ago is skipped."""
        with o.lock:
            if not o.status.needs_rider() or o.rider_id is not None:
                return None
        with self._lock:
            if o.id in self.offers:
                return None                           # one open offer per order
            tried = set(self.asked.setdefault(o.id, set()))
        for r in self.strategy.rank(o.restaurant.at, list(self.riders.values())):
            if r.id in tried or not r.claim():
                continue                              # asked before, or taken a moment ago
            of = Offer(o.id, r.id, now + self.offer_timeout)
            with self._lock:
                if o.id in self.offers:
                    r.release()
                    return None
                self.offers[o.id] = of
                self.asked[o.id].add(r.id)
            return of
        return None                                   # nobody free: try again on the next tick

    def _take_offer(self, order_id: str, of: Offer) -> bool:
        with self._lock:
            if self.offers.get(order_id) is not of:
                return False
            del self.offers[order_id]
            return True

    def respond(self, rider_id: str, order_id: str, accept: bool, now: int) -> tuple[bool, str]:
        """The rider taps Accept or Decline. Only the rider holding the open offer, in time, counts."""
        assert self.orders is not None
        of = self.offers.get(order_id)
        if of is None or of.rider_id != rider_id:
            return False, f"no open offer of {order_id} for {rider_id}"
        if now >= of.expires_at:
            self.expire_offers(now)
            return False, "the offer expired"
        if not self._take_offer(order_id, of):
            return False, "the offer was withdrawn"
        r, o = self.riders[rider_id], self.orders.order(order_id)
        if not accept:
            r.release()
            self.offer_next(o, now)
            return True, f"{rider_id} declined; offered to the next rider"
        r.order_id = order_id
        r._cas(RiderState.OFFERED, RiderState.BUSY)
        if not self.orders.attach_rider(order_id, rider_id, now):
            r.finish()
            return False, f"{order_id} was cancelled or already has a rider"
        return True, f"{rider_id} accepted {order_id}"

    def expire_offers(self, now: int) -> None:
        """Timer: an offer nobody answered goes back, and the order is offered to the next rider."""
        assert self.orders is not None
        for of in list(self.offers.values()):
            if now >= of.expires_at and self._take_offer(of.order_id, of):
                self.riders[of.rider_id].release()
                self.offer_next(self.orders.order(of.order_id), now)

    def __call__(self, e: OrderEvent) -> None:
        """Listens: start looking for a rider on accept; free the rider when the order ends."""
        assert self.orders is not None
        if e.to is Status.ACCEPTED and e.frm is Status.PLACED:
            self.offer_next(self.orders.order(e.order_id), e.at)
        if e.to in (Status.DELIVERED, Status.CANCELLED, Status.REJECTED):
            with self._lock:
                of = self.offers.pop(e.order_id, None)
            if of is not None:
                self.riders[of.rider_id].release()
            if e.rider_id is not None:
                r = self.riders[e.rider_id]
                if e.to is Status.DELIVERED:
                    r.at = self.orders.order(e.order_id).drop_at
                r.finish()


# ================= the service =================
class OrderService:
    ACCEPT_TIMEOUT = 5 * 60             # seconds; example values
    NO_RIDER_TIMEOUT = 20 * 60

    def __init__(self, policy: CancellationPolicy, refunds: FakeRefunds, dispatcher: Dispatcher):
        self.orders: dict[str, Order] = {}
        self.restaurants: dict[str, Restaurant] = {}
        self.policy, self.refunds, self.dispatcher = policy, refunds, dispatcher
        self.bus = EventBus()
        self._ids = 0
        self._ids_lock = threading.Lock()
        dispatcher.orders = self
        self.bus.subscribe(dispatcher)

    def order(self, oid: str) -> Order:
        return self.orders[oid]

    def place(self, customer: str, restaurant_id: str, qty: dict[str, int], drop_at: Location, now: int) -> Order:
        """Place an order. Refused if the restaurant is closed or an item is unknown or sold out."""
        r = self.restaurants.get(restaurant_id)
        if r is None or not r.open:
            raise ValueError(f"{restaurant_id} is not taking orders")
        if not qty:
            raise ValueError("an order needs at least one item")
        lines = []
        for item_id, n in qty.items():
            m = r.menu.get(item_id)
            if m is None:
                raise ValueError(f"no item {item_id}")
            if not m.available:
                raise ValueError(f"{m.name} is sold out")
            if n <= 0:
                raise ValueError("quantity must be positive")
            lines.append(OrderItem(m.id, m.name, n, m.price))
        with self._ids_lock:
            self._ids += 1
            oid = f"o{self._ids}"
        o = Order(oid, customer, r, lines, drop_at, now)
        with o.lock:
            placed = o._record(None, Status.PLACED, "placed", Actor.CUSTOMER, now)
        self.orders[o.id] = o
        self.bus.publish(placed)
        return o

    def fire(self, order_id: str, event: Event, who: Actor, who_id: str, expect_seq: int, now: int) -> Result:
        """Every status change goes through here, under the order's lock. expect_seq >= 0 means "only if the
        order has not changed since I saw that version" (compare-and-set); -1 means "whatever it is"."""
        o = self.order(order_id)
        refund = 0
        with o.lock:                                             # one change at a time per order
            frm = o.status
            if expect_seq >= 0 and expect_seq != o.seq:
                return refused(frm, f"the order changed since you saw it (now {frm.name}, v{o.seq})")
            if event is Event.CANCEL:
                d = self.policy.decide(who, frm)
                if not d.allowed:
                    return refused(frm, f"{who.name} cannot cancel in {frm.name}: {d.reason}")
                to = Status.CANCELLED
                refund = o.total * d.refund_percent // 100
                what = f"cancelled by {who.name} ({d.reason}), refund {d.refund_percent}%"
            else:
                rule = RULES.get((frm, event))
                if rule is None:
                    return refused(frm, f"no {event.name} transition from {frm.name}")
                if who not in rule.who:
                    return refused(frm, f"{who.name} may not {event.name}; only {sorted(a.name for a in rule.who)}")
                if rule.assigned_rider_only and o.rider_id != who_id:
                    return refused(frm, f"{who_id} is not the rider assigned to {o.id}")
                to, what = rule.to, event.name
            o.status, o.refunded = to, refund
            if to is Status.ACCEPTED:
                o.accepted_at = now
            done = o._record(frm, to, what, who, now)
        if refund > 0:
            self.refunds.refund(f"refund-{o.id}", o.customer_id, refund)   # keyed: at most once
        self.bus.publish(done)                                               # outside the lock
        return Result(True, frm, to, refund, what)

    def attach_rider(self, order_id: str, rider_id: str, now: int) -> bool:
        """Gives the order its rider, once."""
        o = self.order(order_id)
        with o.lock:
            if o.rider_id is not None or not o.status.needs_rider():
                return False
            o.rider_id = rider_id
            e = o._record(o.status, o.status, f"rider {rider_id} assigned", Actor.SYSTEM, now)
        self.bus.publish(e)
        return True

    def tick(self, now: int) -> None:
        """The system timers; in production a scheduler (page 31) calls this."""
        self.dispatcher.expire_offers(now)
        for o in list(self.orders.values()):
            self.check_timers(o, now)

    def check_timers(self, o: Order, now: int) -> None:
        with o.lock:
            s, rider, seq, since = o.status, o.rider_id, o.seq, o.accepted_at
        if s is Status.PLACED and now - o.placed_at >= self.ACCEPT_TIMEOUT:
            self.fire(o.id, Event.CANCEL, Actor.SYSTEM, "accept-timer", seq, now)   # only if still version seq
        elif s.needs_rider() and rider is None and now - since >= self.NO_RIDER_TIMEOUT:
            self.fire(o.id, Event.CANCEL, Actor.SYSTEM, "no-rider-timer", seq, now)
        elif s.needs_rider() and rider is None:
            self.dispatcher.offer_next(o, now)


# ================= demo and checks =================
KITCHEN = Location(0, 0)


class World:
    def __init__(self, strategy: AssignmentStrategy):
        self.refunds = FakeRefunds()
        self.dispatcher = Dispatcher(strategy, 30)
        self.svc = OrderService(StandardCancellation(), self.refunds, self.dispatcher)
        self.notifier = Notifier(self.svc.order)
        self.tracking = TrackingView()
        self.svc.bus.subscribe(self.notifier)
        self.svc.bus.subscribe(self.tracking)
        r = Restaurant("spice", "Spice Route", KITCHEN)
        r.add("biryani", "Chicken biryani", 24_000).add("naan", "Butter naan", 4_000).add("lassi", "Mango lassi", 9_000)
        self.svc.restaurants[r.id] = r

    def order(self, customer: str) -> Order:
        return self.svc.place(customer, "spice", {"biryani": 1, "naan": 2}, Location(3, 4), 0)

    def fire(self, o: Order, e: Event, who: Actor, who_id: str, now: int) -> Result:
        return self.svc.fire(o.id, e, who, who_id, -1, now)


def run_all(jobs: list[Callable[[], None]], seconds: float) -> bool:
    go = threading.Event()
    errors: list[BaseException] = []

    def wrap(fn: Callable[[], None]) -> Callable[[], None]:
        def run() -> None:
            go.wait()
            try:
                fn()
            except BaseException as e:               # noqa: BLE001 - reported by the caller
                errors.append(e)
        return run
    ts = [threading.Thread(target=wrap(j), daemon=True) for j in jobs]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join(seconds)
    if errors:
        raise errors[0]
    return not any(t.is_alive() for t in ts)


def flows() -> None:
    w = World(NearestRider())
    w.dispatcher.add_rider(Rider("ravi", Location(0.6, 0), 0.2))
    w.dispatcher.add_rider(Rider("meena", Location(1.5, 0), 0.5))
    o = w.order("asha")
    assert o.total == 24_000 + 2 * 4_000
    assert w.fire(o, Event.ACCEPT, Actor.RESTAURANT, "spice", 60).ok
    of = w.dispatcher.offers.get(o.id)
    assert of is not None and of.rider_id == "ravi", "nearest rider first"
    assert w.dispatcher.respond("ravi", o.id, True, 70)[0]
    assert o.rider_id == "ravi" and w.dispatcher.riders["ravi"].state is RiderState.BUSY
    assert w.fire(o, Event.START_PREPARING, Actor.RESTAURANT, "spice", 80).ok
    assert w.fire(o, Event.MARK_READY, Actor.RESTAURANT, "spice", 900).ok
    assert w.fire(o, Event.PICK_UP, Actor.RIDER, "ravi", 960).ok
    assert w.fire(o, Event.DELIVER, Actor.RIDER, "ravi", 1_800).ok
    assert o.status is Status.DELIVERED and w.dispatcher.riders["ravi"].state is RiderState.AVAILABLE
    path = [e.to.name for e in o.history]
    assert path == ["PLACED", "ACCEPTED", "ACCEPTED", "PREPARING", "READY_FOR_PICKUP", "PICKED_UP", "DELIVERED"], path
    assert w.tracking.lines[o.id].to is Status.DELIVERED
    print("happy path: " + " -> ".join(path) + " (the second ACCEPTED is 'rider assigned'): OK")
    print(f"notifications: {w.notifier.outbox}")

    late = w.order("bina")
    w.svc.tick(OrderService.ACCEPT_TIMEOUT - 1)
    assert late.status is Status.PLACED
    w.svc.tick(OrderService.ACCEPT_TIMEOUT)
    assert late.status is Status.CANCELLED and w.refunds.done[f"refund-{late.id}"] == late.total
    print(f"accept timeout: no answer in 5 min -> CANCELLED by SYSTEM, full refund {rs(late.total)}: OK")

    v = World(NearestRider())
    v.dispatcher.add_rider(Rider("ravi", Location(0.6, 0), 0.2))
    v.dispatcher.add_rider(Rider("meena", Location(1.5, 0), 0.5))
    n = v.order("chen")
    v.fire(n, Event.ACCEPT, Actor.RESTAURANT, "spice", 0)
    assert v.dispatcher.offers[n.id].rider_id == "ravi"
    assert v.dispatcher.respond("ravi", n.id, False, 10)[0]
    assert v.dispatcher.offers[n.id].rider_id == "meena", "declined -> next rider"
    v.svc.tick(40)
    assert n.id not in v.dispatcher.offers and v.dispatcher.riders["meena"].state is RiderState.AVAILABLE
    assert not v.dispatcher.respond("meena", n.id, True, 41)[0], "a late accept is refused"
    v.svc.tick(OrderService.NO_RIDER_TIMEOUT)
    assert n.status is Status.CANCELLED and v.refunds.done[f"refund-{n.id}"] == n.total
    print("assignment: ravi declines -> meena; meena's offer times out; nobody left; 20 min -> CANCELLED, full refund: OK")

    e = World(BestEta())
    e.dispatcher.add_rider(Rider("ravi", Location(0.6, 0), 0.2))     # 3.0 min on a bicycle
    e.dispatcher.add_rider(Rider("meena", Location(1.2, 0), 0.5))    # 2.4 min on a motorbike
    b = e.order("dev")
    e.fire(b, Event.ACCEPT, Actor.RESTAURANT, "spice", 0)
    assert e.dispatcher.offers[b.id].rider_id == "meena"
    print("strategies: nearest offers ravi (0.6 km), best ETA offers meena (2.4 min vs 3.0 min): OK")


def last_for(outbox: list[str], who: str) -> str | None:
    found = [m for m in outbox if m.startswith(who + " ")]
    return found[-1] if found else None


def raises(fn: Callable[[], object]) -> bool:
    try:
        fn()
        return False
    except ValueError:
        return True


def edge_cases() -> None:
    w = World(NearestRider())
    w.dispatcher.add_rider(Rider("ravi", Location(0.6, 0), 0.2))
    spice = w.svc.restaurants["spice"]
    spice.menu["lassi"].available = False
    assert raises(lambda: w.svc.place("asha", "spice", {"lassi": 1}, KITCHEN, 0))
    assert raises(lambda: w.svc.place("asha", "spice", {"pizza": 1}, KITCHEN, 0))
    assert raises(lambda: w.svc.place("asha", "spice", {}, KITCHEN, 0))
    spice.open = False
    assert raises(lambda: w.order("asha"))
    spice.open = True

    o = w.order("asha")
    r = w.fire(o, Event.ACCEPT, Actor.RIDER, "ravi", 1)
    assert not r.ok and "only ['RESTAURANT']" in r.reason, r
    assert not w.fire(o, Event.PICK_UP, Actor.RIDER, "ravi", 1).ok
    assert not w.fire(o, Event.CANCEL, Actor.RIDER, "ravi", 1).ok
    assert not w.fire(o, Event.CANCEL, Actor.RESTAURANT, "spice", 1).ok
    assert w.fire(o, Event.ACCEPT, Actor.RESTAURANT, "spice", 2).ok
    w.dispatcher.respond("ravi", o.id, True, 3)
    w.fire(o, Event.START_PREPARING, Actor.RESTAURANT, "spice", 4)
    w.fire(o, Event.MARK_READY, Actor.RESTAURANT, "spice", 5)
    r = w.fire(o, Event.PICK_UP, Actor.RIDER, "meena", 6)
    assert not r.ok and "not the rider" in r.reason, r
    assert w.fire(o, Event.PICK_UP, Actor.RIDER, "ravi", 6).ok
    r = w.fire(o, Event.CANCEL, Actor.CUSTOMER, "asha", 7)
    assert not r.ok and "support" in r.reason, r
    r = w.fire(o, Event.CANCEL, Actor.SUPPORT, "agent1", 8)
    assert r.ok and r.refund == 0, "example policy: no refund after pickup"
    assert w.dispatcher.riders["ravi"].state is RiderState.AVAILABLE
    assert not w.fire(o, Event.DELIVER, Actor.RIDER, "ravi", 9).ok

    steps = [[], [Event.ACCEPT], [Event.ACCEPT, Event.START_PREPARING],
             [Event.ACCEPT, Event.START_PREPARING, Event.MARK_READY]]
    for i, (want, evs) in enumerate(zip([100, 100, 50, 50], steps)):
        c = w.order(f"c{i}")
        for ev in evs:
            assert w.fire(c, ev, Actor.RESTAURANT, "spice", 10).ok
        x = w.fire(c, Event.CANCEL, Actor.CUSTOMER, f"c{i}", 11)
        assert x.ok and x.refund == c.total * want // 100, x

    s = w.order("eve")
    seen = s.seq
    w.fire(s, Event.ACCEPT, Actor.RESTAURANT, "spice", 12)
    r = w.svc.fire(s.id, Event.CANCEL, Actor.CUSTOMER, "eve", seen, 13)
    assert not r.ok and "changed" in r.reason, r

    j = w.order("fay")
    assert w.fire(j, Event.REJECT, Actor.RESTAURANT, "spice", 14).ok and j.id not in w.dispatcher.offers

    tv, nt = TrackingView(), Notifier(w.svc.order)
    h = list(o.history)
    messy = h + h
    random.Random(7).shuffle(messy)
    for ev in messy:
        tv(ev)
        nt(ev)
    assert tv.lines[o.id].to is Status.CANCELLED and tv.lines[o.id].seq == len(h)
    assert len(set(nt.outbox)) == len(nt.outbox), "a message was sent twice"
    assert last_for(nt.outbox, "customer:asha") == "customer:asha <- cancelled"
    print("edges: sold-out, unknown item, closed restaurant; wrong actor, wrong rider, final status; "
          "refunds 100/100/50/50/0; stale view refused; repeated and shuffled events applied once: OK")


def concurrency() -> None:
    sys.setswitchinterval(1e-6)             # switch threads often, so the races really interleave
    n = 500
    w = World(NearestRider())
    os_ = [w.order(f"c{i}") for i in range(n)]
    both = threading.Barrier(2)
    cancels, accepts = [0], [0]

    def customer() -> None:
        for o in os_:
            both.wait(5)
            if w.svc.fire(o.id, Event.CANCEL, Actor.CUSTOMER, o.customer_id, 1, 10).ok:
                cancels[0] += 1

    def restaurant() -> None:
        for o in os_:
            both.wait(5)
            if w.svc.fire(o.id, Event.ACCEPT, Actor.RESTAURANT, "spice", 1, 10).ok:
                accepts[0] += 1
    assert run_all([customer, restaurant], 60)
    cancelled = 0
    for o in os_:
        assert len(o.history) == 2, "exactly one of the two changes happened"
        assert o.status in (Status.CANCELLED, Status.ACCEPTED)
        assert (o.status is Status.CANCELLED) == (o.refunded == o.total)
        cancelled += o.status is Status.CANCELLED
    assert cancels[0] + accepts[0] == n and cancelled == cancels[0] and len(w.refunds.done) == cancelled
    print(f"threads: {n} x (customer cancel | restaurant accept) at once: each order exactly one winner "
          f"({cancels[0]} cancelled, {accepts[0]} accepted), refunds only for the cancelled: OK")

    t = World(NearestRider())
    ts = [t.order(f"d{i}") for i in range(n)]

    def timer() -> None:
        for o in ts:
            both.wait(5)
            t.svc.check_timers(o, OrderService.ACCEPT_TIMEOUT)

    def accept() -> None:
        for o in ts:
            both.wait(5)
            t.svc.fire(o.id, Event.ACCEPT, Actor.RESTAURANT, "spice", 1, OrderService.ACCEPT_TIMEOUT)
    assert run_all([timer, accept], 60)
    assert all(len(o.history) == 2 and o.status in (Status.CANCELLED, Status.ACCEPTED) for o in ts)
    wins = sum(o.status is Status.CANCELLED for o in ts)
    print(f"threads: {n} x (accept timer | restaurant accept) at once: never both; timer won {wins}: OK")

    r = World(NearestRider())
    for i in range(50):
        r.dispatcher.add_rider(Rider(f"r{i:03d}", Location(0.5, 0), 0.3))
    rs_ = [r.order(f"e{i}") for i in range(200)]

    def worker(part: int) -> Callable[[], None]:
        def run() -> None:
            for o in rs_[part::8]:
                r.fire(o, Event.ACCEPT, Actor.RESTAURANT, "spice", 0)
                of = r.dispatcher.offers.get(o.id)
                if of is not None:
                    r.dispatcher.respond(of.rider_id, o.id, True, 1)
        return run
    assert run_all([worker(k) for k in range(8)], 60)
    rider_of: dict[str, str] = {}
    for o in rs_:
        if o.rider_id is not None:
            assert o.rider_id not in rider_of, f"{o.rider_id} has two orders"
            rider_of[o.rider_id] = o.id
    busy = sum(x.state is RiderState.BUSY for x in r.dispatcher.riders.values())
    assert len(rider_of) == 50 and busy == 50
    print("threads: 200 orders on 8 threads, 50 riders: 50 assigned, no rider on two orders, no order with two riders: OK")

    b = World(NearestRider())
    bs = []
    for i in range(300):
        o = b.order(f"f{i}")
        b.fire(o, Event.ACCEPT, Actor.RESTAURANT, "spice", 0)
        bs.append(o)
    wins_ = [0] * 4

    def rider(k: int) -> Callable[[], None]:
        def run() -> None:
            for o in bs:
                if b.svc.attach_rider(o.id, f"rider{k}", 1):
                    wins_[k] += 1
        return run
    assert run_all([rider(k) for k in range(4)], 60)
    assert sum(wins_) == len(bs) and all(o.rider_id is not None for o in bs)
    print("threads: 4 riders accept each of 300 orders at once: exactly one rider per order: OK")

    d = World(NearestRider())
    d.dispatcher.add_rider(Rider("ravi", Location(0.6, 0), 0.2))
    o = d.order("gita")
    d.fire(o, Event.ACCEPT, Actor.RESTAURANT, "spice", 0)
    d.dispatcher.respond("ravi", o.id, True, 1)
    d.fire(o, Event.START_PREPARING, Actor.RESTAURANT, "spice", 2)
    d.fire(o, Event.MARK_READY, Actor.RESTAURANT, "spice", 2)
    d.fire(o, Event.PICK_UP, Actor.RIDER, "ravi", 3)
    d.fire(o, Event.DELIVER, Actor.RIDER, "ravi", 4)
    in_order = len(d.notifier.outbox)
    nt, tv = Notifier(d.svc.order), TrackingView()
    h = list(o.history)

    def deliver(seed: int) -> Callable[[], None]:
        mine = list(h)
        random.Random(seed).shuffle(mine)

        def run() -> None:
            for e in mine:
                nt(e)
                tv(e)
        return run
    assert run_all([deliver(k) for k in range(4)], 20)
    assert len(set(nt.outbox)) == len(nt.outbox) <= in_order, "a message was sent twice"
    assert last_for(nt.outbox, "customer:gita") == "customer:gita <- delivered" and tv.lines[o.id].to is Status.DELIVERED
    print(f"threads: {len(h)} events x 4 copies, shuffled, on 4 threads: no message twice, "
          "the last one says delivered; view shows DELIVERED: OK")
    sys.setswitchinterval(0.005)


def cancel_vs_accept_without_lock() -> str:
    """Check-then-act on the status with no lock: both read PLACED, both write; the order is refunded AND cooked."""
    state = {"status": Status.PLACED, "refunded": 0}
    both_read = threading.Barrier(2)
    cancel_wrote = threading.Event()

    def cancel() -> None:
        ok = state["status"] in (Status.PLACED, Status.ACCEPTED)     # check
        both_read.wait(5)
        if ok:
            state["status"], state["refunded"] = Status.CANCELLED, 32_000   # act
        cancel_wrote.set()

    def accept() -> None:
        ok = state["status"] is Status.PLACED                       # check
        both_read.wait(5)
        cancel_wrote.wait(5)
        if ok:
            state["status"] = Status.ACCEPTED                       # act, on a stale check
    assert run_all([cancel, accept], 10)
    return f"{state['status'].name} with {rs(state['refunded'])} refunded"


def rider_taken_twice_without_cas() -> int:
    """Two orders both see the rider free and both take her."""
    ravi = {"state": RiderState.AVAILABLE, "orders": []}
    both_read = threading.Barrier(2)

    def take(oid: str) -> Callable[[], None]:
        def run() -> None:
            free = ravi["state"] is RiderState.AVAILABLE            # check
            both_read.wait(5)
            if free:
                ravi["state"] = RiderState.OFFERED                  # act
                ravi["orders"].append(oid)
        return run
    assert run_all([take("o1"), take("o2")], 10)
    return len(ravi["orders"])


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    flows()
    edge_cases()
    concurrency()
    s = cancel_vs_accept_without_lock()
    assert s == "ACCEPTED with Rs 320.00 refunded", s
    print(f"for comparison: cancel and accept with no lock: the order ends {s} (cooked and refunded)")
    taken = rider_taken_twice_without_cas()
    assert taken == 2
    print(f"for comparison: rider claimed by check-then-set, no compare-and-set: 1 rider, {taken} orders")
    print("food_delivery: OK")
