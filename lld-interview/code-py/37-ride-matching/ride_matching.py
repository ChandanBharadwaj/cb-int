"""Design ride matching (ride hailing): a rider asks for a ride, the system finds a nearby free driver of the
right vehicle type, offers the trip, and follows the trip from pickup to drop.

Mirrors code/37-ride-matching/RideMatching.java and page 37 (Design ride matching).
- Location, cell_of, GridIndex  drivers send their location every few seconds; the index keeps each driver in one
                                square cell and searches ring by ring around the pickup.
- Driver                        vehicle type, rating, and a status OFFLINE / AVAILABLE / OFFERED / ON_TRIP; claim()
                                moves AVAILABLE -> OFFERED in one step, so two requests never take one driver.
- MatchStrategy                 nearest by straight line, or fastest by ETA (typing.Protocol).
- FarePolicy + decorators       a meter, wrapped by Surge, Promo and Tolls; surge_x10() is an EXAMPLE formula.
- Quote, Trip, RULES            the price shown before booking (it locks the surge and expires); the trip state
                                machine as a table; illegal events are refused.
- RideService                   quote, request, offer_next, respond (offer id and expiry), driver events,
                                complete, cancel (an example fee rule), tick() for the timers.
All times are seconds and all values are examples.
What differs in Python:
- There is no ConcurrentHashMap. Each cell's set is guarded by one of 16 stripe locks (lock striping): the
  search copies a cell's set under its stripe lock, so a location update can never change a set while a search
  walks it (which would raise "Set changed size during iteration").
- Java's AtomicReference.compareAndSet becomes a short method that checks and sets under the driver's lock.
"""
from __future__ import annotations

import math
import random
import threading
from dataclasses import dataclass, field
from enum import Enum
from typing import Callable, Protocol

# ---- example values ----
CELL_KM = 1.0
WANT, MAX_RING = 5, 3
OFFER_TIMEOUT, SEARCH_TIMEOUT, STALE_AFTER, QUOTE_TTL = 15, 120, 30, 120
FREE_CANCEL, CANCEL_FEE = 120, 5000
CITY_KMH = 24


# ================= the map and the location index =================
@dataclass(frozen=True)
class Location:                     # km on a flat map; a real system uses latitude and longitude
    x: float
    y: float

    def dist(self, o: Location) -> float:
        return math.hypot(self.x - o.x, self.y - o.y)


Cell = tuple[int, int]


def cell_of(p: Location) -> Cell:
    return (math.floor(p.x / CELL_KM), math.floor(p.y / CELL_KM))


class VehicleType(Enum):
    MINI = 100                      # fare multiplier in percent (example values)
    SEDAN = 130
    XL = 180


class DriverStatus(Enum):
    OFFLINE = 0
    AVAILABLE = 1
    OFFERED = 2
    ON_TRIP = 3


class Driver:
    def __init__(self, id: str, type: VehicleType, rating: float, speed_kmh: float) -> None:
        self.id, self.type, self.rating, self.speed_kmh = id, type, rating, speed_kmh
        self.status = DriverStatus.OFFLINE
        self.at: Location | None = None
        self.seen_at = 0
        self.lock = threading.Lock()        # guards status
        self.move_lock = threading.Lock()   # one driver's location updates apply in order

    def cas(self, expect: DriverStatus, new: DriverStatus) -> bool:
        with self.lock:
            if self.status is not expect:
                return False
            self.status = new
            return True

    def claim(self) -> bool:
        """The only way to take a free driver: AVAILABLE -> OFFERED in one step."""
        return self.cas(DriverStatus.AVAILABLE, DriverStatus.OFFERED)

    def release(self) -> None:
        self.cas(DriverStatus.OFFERED, DriverStatus.AVAILABLE)

    def fresh(self, now: int) -> bool:
        return now - self.seen_at <= STALE_AFTER

    def __repr__(self) -> str:
        return self.id


@dataclass
class SearchResult:
    drivers: list[Driver]
    rings: int
    cells_looked: int


class GridIndex:
    STRIPES = 16

    def __init__(self) -> None:
        self.cells: dict[Cell, set[Driver]] = {}
        self.locks = [threading.Lock() for _ in range(self.STRIPES)]

    def _lock(self, c: Cell) -> threading.Lock:
        return self.locks[hash(c) % self.STRIPES]

    def _add(self, c: Cell, d: Driver) -> None:
        with self._lock(c):
            self.cells.setdefault(c, set()).add(d)

    def _discard(self, c: Cell, d: Driver) -> None:
        with self._lock(c):
            s = self.cells.get(c)
            if s is not None:
                s.discard(d)

    def members(self, c: Cell) -> list[Driver]:
        with self._lock(c):
            return list(self.cells.get(c, ()))

    def update(self, d: Driver, to: Location, now: int) -> None:
        """A location update. Moves the driver to a new cell only when it crossed a cell edge."""
        with d.move_lock:
            frm = d.at
            d.at, d.seen_at = to, now
            a, b = (cell_of(frm) if frm else None), cell_of(to)
            if a == b:
                return
            self._add(b, d)                 # add first, then remove: seen twice for a moment, never zero times
            if a is not None:
                self._discard(a, d)

    def remove(self, d: Driver) -> None:
        with d.move_lock:
            if d.at is not None:
                self._discard(cell_of(d.at), d)

    def nearby(self, p: Location, want: int, max_ring: int, ok: Callable[[Driver], bool]) -> SearchResult:
        """Ring 0 is the pickup's cell, ring 1 the 8 around it, and so on. Stops one ring after it has `want`."""
        cx, cy = cell_of(p)
        found: dict[Driver, None] = {}       # an ordered set
        enough_at, rings, looked = -1, 0, 0
        for r in range(max_ring + 1):
            for dx in range(-r, r + 1):
                for dy in range(-r, r + 1):
                    if max(abs(dx), abs(dy)) != r:
                        continue
                    looked += 1
                    for d in self.members((cx + dx, cy + dy)):
                        if ok(d):
                            found[d] = None
            rings = r + 1
            if enough_at < 0 and len(found) >= want:
                enough_at = r
            if enough_at >= 0 and r >= enough_at + 1:
                break
        return SearchResult(list(found), rings, looked)

    def count_in(self, c: Cell, ok: Callable[[Driver], bool]) -> int:
        return sum(1 for d in self.members(c) if ok(d))


# ================= matching strategy =================
class MatchStrategy(Protocol):
    def rank(self, pickup: Location, candidates: list[Driver]) -> list[Driver]: ...


class Nearest:
    def rank(self, p: Location, ds: list[Driver]) -> list[Driver]:
        return sorted(ds, key=lambda d: d.at.dist(p))


def eta_minutes(d: Driver, p: Location) -> float:
    return d.at.dist(p) / d.speed_kmh * 60


class FastestEta:
    def rank(self, p: Location, ds: list[Driver]) -> list[Driver]:
        return sorted(ds, key=lambda d: eta_minutes(d, p))


# ================= pricing: a meter wrapped by decorators =================
@dataclass(frozen=True)
class TripFacts:
    type: VehicleType
    km: float
    minutes: float


@dataclass(frozen=True)
class Fare:
    paise: int
    lines: tuple[str, ...]

    def then(self, paise: int, line: str) -> Fare:
        return Fare(paise, self.lines + (line,))


class FarePolicy(Protocol):
    def price(self, t: TripFacts) -> Fare: ...


def rs(paise: int) -> str:
    return f"Rs {paise // 100}.{paise % 100:02d}"


class MeterFare:
    def __init__(self, base: int, per_km: int, per_min: int) -> None:
        self.base, self.per_km, self.per_min = base, per_km, per_min

    def price(self, t: TripFacts) -> Fare:
        meter = self.base + round(self.per_km * t.km) + round(self.per_min * t.minutes)
        p = meter * t.type.value // 100
        return Fare(p, (f"meter {rs(meter)} x {t.type.name} {t.type.value}% = {rs(p)}",))


class Surge:
    def __init__(self, inner: FarePolicy, x10: int) -> None:
        self.inner, self.x10 = inner, x10

    def price(self, t: TripFacts) -> Fare:
        f = self.inner.price(t)
        if self.x10 == 10:
            return f
        p = (f.paise * self.x10 + 5) // 10
        return f.then(p, f"surge x{self.x10 // 10}.{self.x10 % 10} = {rs(p)}")


class Promo:
    def __init__(self, inner: FarePolicy, pct: int, cap: int) -> None:
        self.inner, self.pct, self.cap = inner, pct, cap

    def price(self, t: TripFacts) -> Fare:
        f = self.inner.price(t)
        off = min(self.cap, f.paise * self.pct // 100)
        return f.then(f.paise - off, f"promo -{rs(off)} = {rs(f.paise - off)}")


class Tolls:
    """Added last, so surge and promos never change a toll."""

    def __init__(self, inner: FarePolicy, toll: int) -> None:
        self.inner, self.toll = inner, toll

    def price(self, t: TripFacts) -> Fare:
        f = self.inner.price(t)
        return f.then(f.paise + self.toll, f"toll +{rs(self.toll)} = {rs(f.paise + self.toll)}")


def surge_x10(demand: int, supply: int) -> int:
    """EXAMPLE rule, in tenths: 1.0 while supply covers demand, then 1 + 0.5 x (demand/supply - 1), capped at 2.5."""
    if demand <= supply:
        return 10
    if supply == 0:
        return 25
    return min(25, 10 + (5 * (demand - supply) + supply // 2) // supply)


@dataclass(frozen=True)
class Quote:
    id: str
    rider_id: str
    type: VehicleType
    pickup: Location
    drop: Location
    surge_x10: int
    estimate: int
    expires_at: int


# ================= the trip state machine =================
class TripStatus(Enum):
    REQUESTED = 0
    DRIVER_ASSIGNED = 1
    DRIVER_ARRIVED = 2
    IN_PROGRESS = 3
    COMPLETED = 4
    CANCELLED = 5
    NO_DRIVER_FOUND = 6


class TripEvent(Enum):
    ASSIGN = 0
    ARRIVE = 1
    START = 2
    COMPLETE = 3
    CANCEL = 4
    GIVE_UP = 5


class Actor(Enum):
    RIDER = 0
    DRIVER = 1
    SYSTEM = 2


S, E, A = TripStatus, TripEvent, Actor
RULES: dict[tuple[TripStatus, TripEvent], tuple[TripStatus, frozenset[Actor]]] = {
    (S.REQUESTED, E.ASSIGN): (S.DRIVER_ASSIGNED, frozenset({A.SYSTEM})),
    (S.REQUESTED, E.GIVE_UP): (S.NO_DRIVER_FOUND, frozenset({A.SYSTEM})),
    (S.REQUESTED, E.CANCEL): (S.CANCELLED, frozenset({A.RIDER})),
    (S.DRIVER_ASSIGNED, E.ARRIVE): (S.DRIVER_ARRIVED, frozenset({A.DRIVER})),
    (S.DRIVER_ASSIGNED, E.CANCEL): (S.CANCELLED, frozenset({A.RIDER, A.DRIVER})),
    (S.DRIVER_ARRIVED, E.START): (S.IN_PROGRESS, frozenset({A.DRIVER})),
    (S.DRIVER_ARRIVED, E.CANCEL): (S.CANCELLED, frozenset({A.RIDER, A.DRIVER})),
    (S.IN_PROGRESS, E.COMPLETE): (S.COMPLETED, frozenset({A.DRIVER})),
}


def cancel_fee(who: Actor, at: TripStatus, since_assigned: int) -> int:
    """EXAMPLE fee rule: free while searching and for 2 minutes after assignment; Rs 50 after that or once the
    driver has arrived. A driver who cancels never costs the rider anything."""
    if who is not Actor.RIDER:
        return 0
    if at is S.DRIVER_ARRIVED:
        return CANCEL_FEE
    if at is S.DRIVER_ASSIGNED and since_assigned > FREE_CANCEL:
        return CANCEL_FEE
    return 0


@dataclass(frozen=True)
class Offer:
    id: int
    trip_id: str
    driver_id: str
    expires_at: int


@dataclass
class Trip:
    id: str
    rider_id: str
    quote: Quote | None
    requested_at: int
    status: TripStatus = TripStatus.REQUESTED
    driver_id: str | None = None
    offer: Offer | None = None
    version: int = 1
    assigned_at: int = 0
    fee: int = 0
    fare: int = 0
    asked: set[str] = field(default_factory=set)
    lock: threading.Lock = field(default_factory=threading.Lock, repr=False)


@dataclass(frozen=True)
class Result:
    ok: bool
    msg: str
    id: str | None = None


# ================= the service =================
class RideService:
    def __init__(self, strategy: MatchStrategy, min_rating: float) -> None:
        self.drivers: dict[str, Driver] = {}
        self.trips: dict[str, Trip] = {}
        self.quotes: dict[str, Quote] = {}
        self.index = GridIndex()
        self.strategy, self.min_rating = strategy, min_rating
        self.meter = MeterFare(4000, 1000, 150)      # Rs 40 + Rs 10/km + Rs 1.50/min (examples)
        self._seq = 0
        self._seq_lock = threading.Lock()

    def next_id(self) -> int:
        with self._seq_lock:
            self._seq += 1
            return self._seq

    def add_driver(self, id: str, t: VehicleType, rating: float, kmh: float) -> Driver:
        d = Driver(id, t, rating, kmh)
        self.drivers[id] = d
        return d

    def go_online(self, id: str, at: Location, now: int) -> None:
        d = self.drivers[id]
        self.index.update(d, at, now)
        d.cas(DriverStatus.OFFLINE, DriverStatus.AVAILABLE)

    def update_location(self, id: str, at: Location, now: int) -> None:
        self.index.update(self.drivers[id], at, now)

    def free_here(self, d: Driver, now: int) -> bool:
        return d.status is DriverStatus.AVAILABLE and d.fresh(now)

    def demand_supply(self, p: Location, now: int) -> tuple[int, int]:
        cx, cy = cell_of(p)
        demand = sum(1 for t in list(self.trips.values()) if t.status is S.REQUESTED
                     and abs(cell_of(t.quote.pickup)[0] - cx) <= 1 and abs(cell_of(t.quote.pickup)[1] - cy) <= 1)
        supply = sum(self.index.count_in((cx + dx, cy + dy), lambda d: self.free_here(d, now))
                     for dx in (-1, 0, 1) for dy in (-1, 0, 1))
        return demand + 1, supply           # + 1: this rider is asking too

    def policy(self, x10: int) -> FarePolicy:
        return Surge(self.meter, x10)

    def quote(self, rider_id: str, pickup: Location, drop: Location, t: VehicleType, now: int) -> Quote:
        sx = surge_x10(*self.demand_supply(pickup, now))
        km = pickup.dist(drop)
        f = self.policy(sx).price(TripFacts(t, km, km / CITY_KMH * 60))
        q = Quote(f"q{self.next_id()}", rider_id, t, pickup, drop, sx, f.paise, now + QUOTE_TTL)
        self.quotes[q.id] = q
        return q

    def request(self, rider_id: str, quote_id: str, now: int) -> Result:
        q = self.quotes.get(quote_id)
        if q is None or q.rider_id != rider_id:
            return Result(False, f"no such quote for {rider_id}")
        if now >= q.expires_at:
            return Result(False, "the quote expired: ask for a new price")
        if self.quotes.pop(quote_id, None) is None:
            return Result(False, "this quote was already used")
        t = Trip(f"t{self.next_id()}", rider_id, q, now)
        self.trips[t.id] = t
        self.offer_next(t, now)
        return Result(True, "searching", t.id)

    def eligible(self, d: Driver, t: Trip, now: int) -> bool:
        return d.type is t.quote.type and d.rating >= self.min_rating and self.free_here(d, now) and d.id not in t.asked

    def offer_next(self, t: Trip, now: int) -> Offer | None:
        """Finds candidates ring by ring, ranks them, and claims the first one still free."""
        with t.lock:
            if t.status is not S.REQUESTED or t.offer is not None:
                return None
            asked = set(t.asked)
        sr = self.index.nearby(t.quote.pickup, WANT, MAX_RING,
                               lambda d: d.id not in asked and self.eligible(d, t, now))
        for d in self.strategy.rank(t.quote.pickup, sr.drivers):
            if not d.claim():
                continue                    # another trip took this driver a moment ago
            with t.lock:
                if t.status is not S.REQUESTED or t.offer is not None:
                    d.release()
                    return None
                t.offer = Offer(self.next_id(), t.id, d.id, now + OFFER_TIMEOUT)
                t.asked.add(d.id)
                return t.offer
        return None

    def move(self, t: Trip, e: TripEvent, who: Actor, who_id: str) -> Result:
        """Moves the trip by the table. The caller holds the trip's lock."""
        rule = RULES.get((t.status, e))
        if rule is None:
            return Result(False, f"no {e.name} from {t.status.name}")
        to, allowed = rule
        if who not in allowed:
            return Result(False, f"{who.name} may not {e.name}")
        if who is Actor.DRIVER and who_id != t.driver_id:
            return Result(False, f"{who_id} is not this trip's driver")
        frm = t.status
        t.status = to
        t.version += 1
        return Result(True, f"{frm.name} -> {to.name}", t.id)

    def respond(self, driver_id: str, trip_id: str, offer_id: int, accept: bool, now: int) -> Result:
        """The driver answers. Only the open offer, by its id, before it expires, counts."""
        t, d = self.trips[trip_id], self.drivers[driver_id]
        with t.lock:
            o = t.offer
            if o is None or o.id != offer_id or o.driver_id != driver_id:
                return Result(False, f"offer {offer_id} is no longer open")
            if now >= o.expires_at:
                self.expire(t, now)
                r = Result(False, "the offer expired")
            else:
                t.offer = None
                if not accept:
                    d.release()
                    r = Result(True, f"{driver_id} declined", t.id)
                else:
                    d.cas(DriverStatus.OFFERED, DriverStatus.ON_TRIP)
                    t.driver_id, t.assigned_at = driver_id, now
                    return self.move(t, E.ASSIGN, Actor.SYSTEM, "matcher")
        self.offer_next(t, now)             # outside the lock
        return r

    def expire(self, t: Trip, now: int) -> None:
        """Withdraws an offer that ran out. The caller holds the trip's lock."""
        if t.offer is not None and now >= t.offer.expires_at:
            self.drivers[t.offer.driver_id].release()
            t.offer = None

    def driver_event(self, trip_id: str, driver_id: str, e: TripEvent) -> Result:
        t = self.trips[trip_id]
        with t.lock:
            return self.move(t, e, Actor.DRIVER, driver_id)

    def complete(self, trip_id: str, driver_id: str, km: float, minutes: float) -> Result:
        t = self.trips[trip_id]
        with t.lock:
            r = self.move(t, E.COMPLETE, Actor.DRIVER, driver_id)
            if not r.ok:
                return r
            t.fare = self.policy(t.quote.surge_x10).price(TripFacts(t.quote.type, km, minutes)).paise
            self.drivers[driver_id].cas(DriverStatus.ON_TRIP, DriverStatus.AVAILABLE)
            return Result(True, f"{r.msg}, fare {rs(t.fare)}", t.id)

    def cancel(self, trip_id: str, who: Actor, who_id: str, now: int) -> Result:
        t = self.trips[trip_id]
        with t.lock:
            if who is Actor.RIDER and t.rider_id != who_id:
                return Result(False, f"{who_id} is not this trip's rider")
            at = t.status
            r = self.move(t, E.CANCEL, who, who_id)
            if not r.ok:
                return r
            t.fee = cancel_fee(who, at, now - t.assigned_at)
            if t.offer is not None:
                self.drivers[t.offer.driver_id].release()
                t.offer = None
            if t.driver_id is not None:
                self.drivers[t.driver_id].cas(DriverStatus.ON_TRIP, DriverStatus.AVAILABLE)
            return Result(True, f"{r.msg}, fee {rs(t.fee)}", t.id)

    def tick(self, now: int) -> None:
        for t in list(self.trips.values()):
            with t.lock:
                self.expire(t, now)
                if t.status is S.REQUESTED and t.offer is None and now - t.requested_at >= SEARCH_TIMEOUT:
                    self.move(t, E.GIVE_UP, Actor.SYSTEM, "timer")
                look = t.status is S.REQUESTED and t.offer is None
            if look:
                self.offer_next(t, now)
        for d in list(self.drivers.values()):
            if not d.fresh(now) and d.cas(DriverStatus.AVAILABLE, DriverStatus.OFFLINE):
                self.index.remove(d)


# ================= demo and checks =================
PICKUP, DROP = Location(5.0, 5.0), Location(11.0, 13.0)


def city(strategy: MatchStrategy) -> RideService:
    s = RideService(strategy, 4.5)
    for id, t, rating, kmh, x, y in [("ravi", VehicleType.MINI, 4.8, 12, 5.6, 5.0),
                                     ("meena", VehicleType.MINI, 4.9, 30, 4.0, 4.2),
                                     ("arjun", VehicleType.SEDAN, 4.7, 30, 6.5, 6.5),
                                     ("sara", VehicleType.XL, 4.6, 30, 7.4, 3.2),
                                     ("kiran", VehicleType.MINI, 4.2, 30, 5.2, 5.1)]:
        s.add_driver(id, t, rating, kmh)
        s.go_online(id, Location(x, y), 0)
    return s


def book(s: RideService, rider: str, t: VehicleType, now: int, pickup: Location = PICKUP) -> Trip:
    return s.trips[s.request(rider, s.quote(rider, pickup, DROP, t, now).id, now).id]


def flows() -> None:
    s = city(Nearest())
    q = s.quote("asha", PICKUP, DROP, VehicleType.MINI, 0)
    assert q.surge_x10 == 10 and q.estimate == 4000 + 10000 + 3750, q
    t = s.trips[s.request("asha", q.id, 5).id]
    assert t.offer is not None and t.offer.driver_id == "ravi", t.offer
    assert s.respond("ravi", t.id, t.offer.id, True, 10).ok
    assert t.status is S.DRIVER_ASSIGNED and t.driver_id == "ravi"
    assert s.driver_event(t.id, "ravi", E.ARRIVE).ok and s.driver_event(t.id, "ravi", E.START).ok
    r = s.complete(t.id, "ravi", 11.0, 30)
    assert r.ok and t.status is S.COMPLETED and t.fare == 4000 + 11000 + 4500, r
    assert s.drivers["ravi"].status is DriverStatus.AVAILABLE
    print(f"happy path: quote {rs(q.estimate)}, offered to ravi (kiran is nearer but rated 4.2), "
          f"REQUESTED -> ... -> COMPLETED, fare {rs(t.fare)}: OK")

    ravi, meena = s.drivers["ravi"], s.drivers["meena"]
    assert Nearest().rank(PICKUP, [ravi, meena])[0] is ravi
    assert FastestEta().rank(PICKUP, [ravi, meena])[0] is meena
    assert book(city(FastestEta()), "asha", VehicleType.MINI, 0).offer.driver_id == "meena"
    print(f"strategies: nearest offers ravi, fastest ETA offers meena "
          f"({eta_minutes(meena, PICKUP):.1f} min vs {eta_minutes(ravi, PICKUP):.1f} min): OK")

    assert book(s, "bo", VehicleType.XL, 20).offer.driver_id == "sara"

    f = city(Nearest())
    tf = book(f, "asha", VehicleType.MINI, 0)
    first = tf.offer.id
    assert f.respond("ravi", tf.id, first, False, 3).ok
    assert tf.offer.driver_id == "meena" and f.drivers["ravi"].status is DriverStatus.AVAILABLE
    second = tf.offer.id
    f.update_location("ravi", Location(5.6, 5.0), 10)
    f.update_location("meena", Location(4.0, 4.2), 10)
    f.tick(3 + OFFER_TIMEOUT)
    assert tf.offer is None and f.drivers["meena"].status is DriverStatus.AVAILABLE
    assert not f.respond("meena", tf.id, second, True, 20).ok and tf.status is S.REQUESTED
    assert not f.respond("ravi", tf.id, first, True, 20).ok
    f.tick(SEARCH_TIMEOUT)
    assert tf.status is S.NO_DRIVER_FOUND
    print("offers: decline -> next; silent 15 s -> withdrawn; late and old accepts refused; 120 s -> NO_DRIVER_FOUND: OK")

    g = city(Nearest())
    for id, x, y in [("meena", 4.0, 4.2), ("sara", 7.4, 3.2), ("arjun", 6.5, 6.5), ("kiran", 5.2, 5.1)]:
        g.update_location(id, Location(x, y), 40)
    assert book(g, "asha", VehicleType.MINI, 40).offer.driver_id == "meena"
    g.tick(45)
    assert g.drivers["ravi"].status is DriverStatus.OFFLINE
    assert g.index.count_in(cell_of(Location(5.6, 5.0)), lambda d: d.id == "ravi") == 0
    print("stale: ravi silent for 40 s is skipped, then set OFFLINE and removed from the index: OK")


def ring_search() -> None:
    ix = GridIndex()
    p = Location(5.5, 5.5)
    for n, (x, y) in enumerate([(5.2, 5.8), (6.4, 5.5), (3.9, 6.6), (8.1, 5.0), (5.5, 2.2), (8.6, 8.7), (1.2, 1.1)]):
        d = Driver(f"d{n}", VehicleType.MINI, 5, 30)
        d.status = DriverStatus.AVAILABLE
        ix.update(d, Location(x, y), 0)
    one = ix.nearby(p, 1, 3, lambda d: True)
    assert (one.rings, one.cells_looked, len(one.drivers)) == (2, 9, 2), one
    two = ix.nearby(p, 2, 3, lambda d: True)
    assert (two.rings, two.cells_looked, len(two.drivers)) == (3, 25, 3), two
    every = ix.nearby(p, 50, 3, lambda d: True)
    assert (every.rings, every.cells_looked, len(every.drivers)) == (4, 49, 6), every
    d0 = next(iter(ix.cells[(5, 5)]))
    ix.update(d0, Location(5.4, 5.9), 1)
    ix.update(d0, Location(6.1, 5.9), 2)
    assert d0 not in ix.cells[(5, 5)] and d0 in ix.cells[(6, 5)]
    print("rings: want 1 -> 2 rings, 9 cells; want 2 -> 3 rings, 25 cells; everything -> 4 rings, 49 cells: OK")


def rules_and_money() -> None:
    s = city(Nearest())
    t = book(s, "asha", VehicleType.MINI, 0)
    assert not s.driver_event(t.id, "ravi", E.START).ok
    s.respond("ravi", t.id, t.offer.id, True, 1)
    assert not s.driver_event(t.id, "ravi", E.START).ok
    assert not s.driver_event(t.id, "meena", E.ARRIVE).ok
    with t.lock:
        assert not s.move(t, E.ARRIVE, Actor.RIDER, "asha").ok
    s.driver_event(t.id, "ravi", E.ARRIVE)
    s.driver_event(t.id, "ravi", E.START)
    assert not s.cancel(t.id, Actor.RIDER, "asha", 50).ok
    s.complete(t.id, "ravi", 3, 10)
    assert not s.complete(t.id, "ravi", 3, 10).ok
    assert not s.cancel(t.id, Actor.RIDER, "asha", 60).ok
    refused = 0
    for st in TripStatus:
        for ev in TripEvent:
            x = Trip("x", "r", None, 0, status=st)
            res = s.move(x, ev, Actor.SYSTEM, "s")
            if (st, ev) not in RULES:
                assert not res.ok
                refused += 1
    assert refused == 7 * 6 - len(RULES)

    fees = []
    for i in range(4):
        c = city(Nearest())
        tc = book(c, "asha", VehicleType.MINI, 0)
        if i > 0:
            c.respond("ravi", tc.id, tc.offer.id, True, 10)
        if i == 3:
            c.driver_event(tc.id, "ravi", E.ARRIVE)
        res = c.cancel(tc.id, Actor.DRIVER if i == 3 else Actor.RIDER, "ravi" if i == 3 else "asha", 60 if i == 1 else 400)
        assert res.ok and tc.status is S.CANCELLED, res
        assert c.drivers["ravi"].status is DriverStatus.AVAILABLE
        fees.append(tc.fee)
    assert fees == [0, 0, CANCEL_FEE, 0], fees

    q = s.quote("bo", PICKUP, DROP, VehicleType.SEDAN, 1000)
    assert not s.request("bo", q.id, 1000 + QUOTE_TTL).ok
    assert not s.request("cy", q.id, 1001).ok
    assert s.request("bo", q.id, 1001).ok
    assert not s.request("bo", q.id, 1002).ok

    assert [surge_x10(*x) for x in [(0, 0), (4, 4), (6, 4), (12, 4), (20, 2), (3, 0)]] == [10, 10, 13, 20, 25, 25]
    tf = TripFacts(VehicleType.SEDAN, 10, 30)
    fare = Tolls(Promo(Surge(MeterFare(4000, 1000, 150), 15), 20, 5000), 6000).price(tf)
    assert fare.paise == 37075, fare
    assert Surge(Tolls(MeterFare(4000, 1000, 150), 6000), 15).price(tf).paise == 45075
    print(f"rules: {refused} illegal pairs refused; fees {[rs(x) for x in fees]}; quotes checked; {list(fare.lines)}: OK")


# ---- real-thread tests ----
def run_all(jobs: list[Callable[[], None]]) -> None:
    barrier = threading.Barrier(len(jobs))
    errors: list[BaseException] = []

    def wrap(j: Callable[[], None]) -> Callable[[], None]:
        def go() -> None:
            try:
                barrier.wait()
                j()
            except BaseException as e:          # noqa: BLE001 - report any failure from the thread
                errors.append(e)
        return go

    ts = [threading.Thread(target=wrap(j)) for j in jobs]
    for th in ts:
        th.start()
    for th in ts:
        th.join()
    if errors:
        raise AssertionError(errors[0])


def concurrency() -> None:
    s = RideService(Nearest(), 0)
    for i in range(50):
        s.add_driver(f"d{i}", VehicleType.MINI, 5, 30)
        s.go_online(f"d{i}", Location(5.5, 5.5), 0)
    ids: list[str] = []
    ids_lock = threading.Lock()

    def requester(me: int) -> Callable[[], None]:
        def run() -> None:
            for i in range(25):
                r = f"r{me}-{i}"
                tid = s.request(r, s.quote(r, Location(5.4, 5.6), DROP, VehicleType.MINI, 1).id, 1).id
                with ids_lock:
                    ids.append(tid)
        return run
    run_all([requester(m) for m in range(8)])
    offered = [s.trips[i].offer.driver_id for i in ids if s.trips[i].offer]
    assert len(offered) == 50 and len(set(offered)) == 50, len(offered)
    print("threads: 200 requests on 8 threads, 50 drivers: 50 offers, no driver offered twice: OK")

    for rnd_ in range(200):
        one = RideService(Nearest(), 0)
        one.add_driver("solo", VehicleType.MINI, 5, 30)
        one.go_online("solo", PICKUP, 0)
        qa, qb = (one.quote(x, PICKUP, DROP, VehicleType.MINI, 0) for x in "ab")
        out: dict[str, str] = {}
        run_all([lambda: out.__setitem__("a", one.request("a", qa.id, 1).id),
                 lambda: out.__setitem__("b", one.request("b", qb.id, 1).id)])
        n = sum(1 for k in "ab" if one.trips[out[k]].offer)
        assert n == 1, f"round {rnd_}: {n} offers"
    print("threads: 2 requests for 1 driver at once, 200 rounds: exactly one offer each time: OK")

    m = RideService(Nearest(), 0)
    for i in range(100):
        m.add_driver(f"m{i}", VehicleType.MINI, 5, 30)
        m.go_online(f"m{i}", Location(5, 5), 0)
    moving = threading.Event()
    moving.set()
    counts = {"moves": 0, "searches": 0}

    def mover(me: int) -> Callable[[], None]:
        def run() -> None:
            rnd = random.Random(me)
            for _ in range(5000):
                m.update_location(f"m{me * 25 + rnd.randrange(25)}", Location(rnd.random() * 10, rnd.random() * 10), 1)
                counts["moves"] += 1            # a rough count; only for the message
            moving.clear()
        return run

    def searcher(me: int) -> Callable[[], None]:
        def run() -> None:
            rnd = random.Random(100 + me)
            while moving.is_set():
                sr = m.index.nearby(Location(rnd.random() * 10, rnd.random() * 10), 5, 3, lambda d: True)
                assert len(set(sr.drivers)) == len(sr.drivers)
                counts["searches"] += 1
        return run
    run_all([mover(i) for i in range(4)] + [searcher(i) for i in range(4)])
    seen: dict[Driver, int] = {}
    for c, members in m.index.cells.items():
        for d in members:
            seen[d] = seen.get(d, 0) + 1
            assert cell_of(d.at) == c, f"{d} in the wrong cell"
    assert len(seen) == 100 and all(v == 1 for v in seen.values())
    print(f"threads: about {counts['moves']} location updates during {counts['searches']} searches: no error, "
          f"every driver in exactly one cell, the right one: OK")

    def one_per_cell(prefix: str) -> tuple[RideService, list[Trip]]:
        x = RideService(Nearest(), 0)
        trips = []
        for i in range(300):
            x.add_driver(f"{prefix}{i}", VehicleType.MINI, 5, 30)
            spot = Location(i % 20 + 0.5, i // 20 + 0.5)
            x.go_online(f"{prefix}{i}", spot, 0)
            t = book(x, f"r{i}", VehicleType.MINI, 0, spot)
            assert t.offer is not None and t.offer.driver_id == f"{prefix}{i}"
            trips.append(t)
        return x, trips

    def timer_fires(svc: RideService, t: Trip) -> None:
        with t.lock:
            svc.expire(t, OFFER_TIMEOUT)

    x, raced = one_per_cell("x")
    for i in range(0, 300, 25):
        jobs: list[Callable[[], None]] = []
        for t in raced[i:i + 25]:
            o = t.offer
            jobs.append(lambda t=t, o=o: x.respond(o.driver_id, t.id, o.id, True, OFFER_TIMEOUT - 1))
            jobs.append(lambda t=t: timer_fires(x, t))
        run_all(jobs)
    acc = exp = 0
    for t in raced:
        d = x.drivers[next(iter(t.asked))]
        if t.status is S.DRIVER_ASSIGNED:
            acc += 1
            assert d.status is DriverStatus.ON_TRIP and d.id == t.driver_id
        else:
            exp += 1
            assert t.status is S.REQUESTED and t.offer is None and d.status is DriverStatus.AVAILABLE
    print(f"threads: 300 x (accept | offer timeout) at once: never both; {acc} accepted, {exp} expired: OK")

    y, ys = one_per_cell("y")
    for i in range(0, 300, 25):
        jobs = []
        for t in ys[i:i + 25]:
            o = t.offer
            jobs.append(lambda t=t, o=o: y.respond(o.driver_id, t.id, o.id, True, 5))
            jobs.append(lambda t=t: y.cancel(t.id, Actor.RIDER, t.rider_id, 5))
        run_all(jobs)
    for t in ys:
        d = y.drivers[next(iter(t.asked))]
        assert t.status is S.CANCELLED and d.status is DriverStatus.AVAILABLE and t.offer is None and t.fee == 0
    print("threads: 300 x (rider cancel | driver accept) at once: every trip cancelled, free, driver AVAILABLE: OK")


def driver_taken_twice_without_cas() -> int:
    """The bug for comparison: "is the driver free?" and "take the driver" as two steps."""
    d = Driver("solo", VehicleType.MINI, 5, 30)
    d.status = DriverStatus.AVAILABLE
    offers: list[int] = []
    both_checked = threading.Barrier(2)

    def take() -> None:
        if d.status is DriverStatus.AVAILABLE:      # check
            both_checked.wait()
            d.status = DriverStatus.OFFERED         # then act
            offers.append(1)
    run_all([take, take])
    return len(offers)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    flows()
    ring_search()
    rules_and_money()
    concurrency()
    n = driver_taken_twice_without_cas()
    assert n == 2
    print(f"for comparison: driver claimed by check-then-set, no compare-and-set: 1 driver, {n} offers")
    print("ride_matching: OK")
