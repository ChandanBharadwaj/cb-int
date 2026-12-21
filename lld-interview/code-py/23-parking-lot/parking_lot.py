"""Design a parking lot: typed spots on floors, parallel gates, tickets, fees and payment.

Mirrors code/23-parking-lot/ParkingLot.java and page 23 (Design a parking lot).
- VehicleType, Vehicle  BIKE, CAR, TRUCK; a vehicle may be electric or carry a disabled permit
- SpotType.fits(v)      the one place that says which vehicle may use which spot
- Spot                  holds the id of the ticket parked in it; try_occupy is "check and set"
                        under the spot's own lock, so two gates can never win one spot
- SpotFinder            a strategy (typing.Protocol): NearestToGate, LowestLevel, BestFit
- Ticket, Status        ACTIVE -> PAID -> EXITED, ACTIVE -> LOST -> PAID, PAID -> ACTIVE after
                        the grace period; a table of allowed moves refuses the rest
- FeePolicy             a strategy: PerHourFee (page 02), TariffFee (first hour, later hours,
                        daily cap), PeakFee (busy hours cost more)
- ParkingLot            the one entry point: enter, quote, pay, exit, report_lost
- EntryGate, ExitGate   what runs on each gate's thread
- FreeSpotQueues        the other fix: one deque of free spots per type
- Charger, ChargingFee  the EV-charging extension
What differs in Python:
- There is no compare-and-set on a plain attribute. A small threading.Lock per spot makes
  "is it free? then take it" one step. The GIL alone does not: a thread can be switched out
  between the check and the assignment.
- collections.deque documents append and popleft as thread-safe, so the free-spot queues
  need no lock of their own.
- Counters (ticket ids, free spots per type) sit behind one small lock; += on a shared int is
  a read-modify-write that the GIL does not make atomic.
Money is whole paise in an int; time is minutes since the lot opened, from an injected clock.
"""
from __future__ import annotations

import itertools
import random
import threading
from collections import deque
from dataclasses import dataclass, field
from enum import Enum
from typing import Callable, Protocol


# ================= vehicles and spots =================
class VehicleType(Enum):
    BIKE = 1        # value: the size it needs
    CAR = 2
    TRUCK = 3

    @property
    def size(self) -> int:
        return self.value


@dataclass(frozen=True)
class Vehicle:
    plate: str
    type: VehicleType
    electric: bool = False
    permit: bool = False


def bike(p: str) -> Vehicle: return Vehicle(p, VehicleType.BIKE)
def car(p: str) -> Vehicle: return Vehicle(p, VehicleType.CAR)
def truck(p: str) -> Vehicle: return Vehicle(p, VehicleType.TRUCK)
def ev(p: str) -> Vehicle: return Vehicle(p, VehicleType.CAR, electric=True)
def permit_car(p: str) -> Vehicle: return Vehicle(p, VehicleType.CAR, permit=True)


class SpotType(Enum):
    SMALL = (1, "S")
    REGULAR = (2, "R")
    LARGE = (3, "L")
    EV = (2, "E")
    ACCESSIBLE = (2, "A")

    def __init__(self, size: int, code: str) -> None:
        self.size = size            # what it holds
        self.code = code

    def fits(self, v: Vehicle) -> bool:
        """The fit rule, in one place: big enough, and allowed to use this kind of spot."""
        if v.type.size > self.size:
            return False
        if self is SpotType.EV:
            return v.electric       # EV bays are kept for cars that charge
        if self is SpotType.ACCESSIBLE:
            return v.permit         # accessible bays need a permit
        return True

    @property
    def special(self) -> bool:
        return self in (SpotType.EV, SpotType.ACCESSIBLE)


class Spot:
    def __init__(self, level: int, pos: int, type: SpotType, charger: Charger | None = None) -> None:
        self.id = f"L{level}-{pos}"
        self.level, self.pos, self.type = level, pos, type
        self.charger = charger                  # extension: None when the spot has no charger
        self._ticket: str | None = None         # None = free
        self._lock = threading.Lock()

    def is_free(self) -> bool:
        return self._ticket is None

    @property
    def ticket_id(self) -> str | None:
        return self._ticket

    def try_occupy(self, ticket_id: str) -> bool:
        """Claim the spot for a ticket. The check and the set happen under one lock: one winner."""
        with self._lock:
            if self._ticket is not None:
                return False
            self._ticket = ticket_id
            return True

    def release(self, ticket_id: str) -> None:
        with self._lock:
            if self._ticket != ticket_id:
                raise RuntimeError(f"{self.id} is not held by {ticket_id} but by {self._ticket}")
            self._ticket = None

    def __repr__(self) -> str:
        return self.id


@dataclass(frozen=True)
class Floor:
    number: int
    spots: list[Spot]


class LotFullError(Exception):
    pass


# ================= gates =================
@dataclass(frozen=True)
class EntryGate:
    id: str
    pos: int                # where it stands on level 0
    lot: ParkingLot

    def admit(self, v: Vehicle) -> Ticket | None:
        """What the gate's own thread runs when a vehicle arrives. None = lot full for it."""
        try:
            return self.lot.enter(v, self)
        except LotFullError:
            return None     # barrier stays down


@dataclass(frozen=True)
class ExitGate:
    id: str
    lot: ParkingLot

    def leave(self, ticket_id: str, method: Method) -> Payment:
        """Scan, pay what is due, open the barrier."""
        for tries in range(3):
            due = self.lot.quote(ticket_id)
            try:
                p = self.lot.pay(ticket_id, due, method) if due > 0 else Payment(ticket_id, 0, method, -1)
                self.lot.exit(ticket_id)
                return p
            except ValueError:  # a new hour started between quote and pay: show the new amount
                if tries == 2:
                    raise
        raise AssertionError("unreachable")


# ================= which spot: a strategy =================
class SpotFinder(Protocol):
    name: str

    def key(self, s: Spot, v: Vehicle, gate: EntryGate) -> tuple:
        """Sort key: spots with a smaller key are tried first."""
        ...


class NearestToGate:
    """Shortest walk from the gate: each level up counts as 10 spots of walking."""
    name = "nearest"

    def key(self, s: Spot, v: Vehicle, gate: EntryGate) -> tuple:
        return (s.level * 10 + abs(s.pos - gate.pos), s.level, s.pos)


class LowestLevel:
    """Fill the ground floor first, then the next."""
    name = "lowest level"

    def key(self, s: Spot, v: Vehicle, gate: EntryGate) -> tuple:
        return (s.level, s.pos)


class BestFit:
    """The smallest spot that fits, and a special spot first if the vehicle may use it."""
    name = "best fit"

    def key(self, s: Spot, v: Vehicle, gate: EntryGate) -> tuple:
        return (s.type.size - v.type.size, 0 if s.type.special else 1, s.level, s.pos)


# ================= tickets =================
class Status(Enum):
    ACTIVE = "active"
    PAID = "paid"
    LOST = "lost"
    EXITED = "exited"


class Method(Enum):
    CASH = "cash"
    CARD = "card"
    UPI = "upi"


NEXT: dict[Status, set[Status]] = {
    Status.ACTIVE: {Status.PAID, Status.LOST},
    Status.LOST: {Status.PAID},
    Status.PAID: {Status.EXITED, Status.ACTIVE},     # ACTIVE again: stayed past the grace period
    Status.EXITED: set(),
}


@dataclass(eq=False)
class Ticket:
    id: str
    vehicle: Vehicle
    spot: Spot | None
    gate: str
    entry_minute: int
    status: Status = Status.ACTIVE
    paid: int = 0               # paise paid so far
    paid_at: int = -1
    watt_hours: int = 0         # extension: energy charged during this stay
    lock: threading.RLock = field(default_factory=threading.RLock, repr=False)

    def move(self, to: Status) -> None:
        """Every status change goes through the table, so an illegal move is refused in one place."""
        with self.lock:
            if to not in NEXT[self.status]:
                raise RuntimeError(f"ticket {self.id}: no {self.status.name} -> {to.name}")
            self.status = to


@dataclass(frozen=True)
class Payment:
    ticket_id: str
    amount: int
    method: Method
    minute: int


# ================= the fee: a strategy =================
class FeePolicy(Protocol):
    def fee(self, t: Ticket, exit_minute: int) -> int: ...      # paise


def started_hours(minutes: int) -> int:
    """Every started hour counts, and even a short stay pays one hour. 61 minutes = 2 hours."""
    return max(1, (minutes + 59) // 60)


@dataclass(frozen=True)
class PerHourFee:
    """Page 02's rule: started hours times a rate per vehicle type."""
    per_hour: dict[VehicleType, int]

    def fee(self, t: Ticket, exit_minute: int) -> int:
        return started_hours(exit_minute - t.entry_minute) * self.per_hour[t.vehicle.type]


@dataclass(frozen=True)
class Tariff:
    first_hour: int
    later_hour: int
    daily_cap: int


@dataclass(frozen=True)
class TariffFee:
    """First hour at one rate, later hours at another, never more than the cap per 24 hours."""
    tariffs: dict[VehicleType, Tariff]

    def fee(self, t: Ticket, exit_minute: int) -> int:
        r = self.tariffs[t.vehicle.type]
        days, rest = divmod(started_hours(exit_minute - t.entry_minute), 24)
        return sum(self.day(r, 24, d == 0) for d in range(days)) + self.day(r, rest, days == 0)

    @staticmethod
    def day(r: Tariff, hours: int, first_day: bool) -> int:
        if hours == 0:
            return 0
        raw = r.first_hour + (hours - 1) * r.later_hour if first_day else hours * r.later_hour
        return min(r.daily_cap, raw)


@dataclass(frozen=True)
class PeakFee:
    """Dynamic pricing in its simplest form: an hour that starts in the busy window costs factor x."""
    per_hour: dict[VehicleType, int]
    from_hour: int
    to_hour: int
    factor: int

    def fee(self, t: Ticket, exit_minute: int) -> int:
        rate, total = self.per_hour[t.vehicle.type], 0
        for i in range(started_hours(exit_minute - t.entry_minute)):
            hour_of_day = ((t.entry_minute + 60 * i) % 1440) // 60
            total += rate * self.factor if self.from_hour <= hour_of_day < self.to_hour else rate
        return total


# ================= extension: EV charging =================
class Charger:
    """A charger on a spot. Energy is counted in watt-hours (an integer), like money in paise."""

    def __init__(self, watts: int) -> None:
        self.watts = watts
        self._plugged: Ticket | None = None
        self._since = 0
        self._lock = threading.Lock()

    def plug_in(self, t: Ticket, minute: int) -> None:
        with self._lock:
            if t.spot is None or t.spot.charger is not self:
                raise RuntimeError(f"{t.id} is not parked at this charger")
            if self._plugged is not None:
                raise RuntimeError("charger busy")
            self._plugged, self._since = t, minute

    def unplug(self, minute: int) -> None:
        with self._lock:
            if self._plugged is None:
                return
            with self._plugged.lock:
                self._plugged.watt_hours += self.watts * (minute - self._since) // 60
            self._plugged = None


@dataclass(frozen=True)
class ChargingFee:
    """A decorator: the parking fee from any other policy, plus the energy."""
    parking: FeePolicy
    paise_per_kwh: int

    def fee(self, t: Ticket, exit_minute: int) -> int:
        return self.parking.fee(t, exit_minute) + (t.watt_hours * self.paise_per_kwh + 999) // 1000


# ================= the lot =================
GRACE_MINUTES = 15


class ParkingLot:
    def __init__(self, floors: list[Floor], finder: SpotFinder, fee_policy: FeePolicy,
                 lost_ticket_fee: dict[VehicleType, int], clock: Callable[[], int]) -> None:
        self.floors = list(floors)
        self.spots = [s for f in floors for s in f.spots]
        self._finder, self._fee_policy, self._lost_fee, self._clock = finder, fee_policy, dict(lost_ticket_fee), clock
        self._active: dict[str, Ticket] = {}
        self._plates: dict[str, str] = {}              # plate -> ticket id
        self._free = {t: 0 for t in SpotType}
        for s in self.spots:
            self._free[s.type] += 1
        self._ids = itertools.count(1)
        self._books = threading.Lock()                 # guards ids, the two maps and the counters, never a spot

    def enter(self, v: Vehicle, gate: EntryGate) -> Ticket:
        """A vehicle at an entry gate: try spots in the finder's order and claim the first one we win."""
        with self._books:
            tid = f"T{next(self._ids)}"
            if v.plate in self._plates:
                raise RuntimeError(f"{v.plate} is already inside")
            self._plates[v.plate] = tid
        order = sorted((s for s in self.spots if s.type.fits(v)), key=lambda s: self._finder.key(s, v, gate))
        for s in order:
            if s.try_occupy(tid):                      # one winner per spot; if another gate won, try the next
                t = Ticket(tid, v, s, gate.id, self._clock())
                with self._books:
                    self._free[s.type] -= 1
                    self._active[tid] = t
                return t
        with self._books:
            del self._plates[v.plate]
        raise LotFullError(f"no free spot fits {v.plate} ({v.type.name})")

    def quote(self, tid: str) -> int:
        """What the driver owes now. A paid ticket owes nothing until its grace period is over."""
        t = self._ticket(tid)
        with t.lock:
            now = self._clock()
            self._expire_grace(t, now)
            return 0 if t.status in (Status.PAID, Status.EXITED) else self._due(t, now)

    def pay(self, tid: str, amount: int, method: Method) -> Payment:
        t = self._ticket(tid)
        with t.lock:
            now = self._clock()
            self._expire_grace(t, now)
            if t.status not in (Status.ACTIVE, Status.LOST):
                raise RuntimeError(f"nothing to pay: {tid} is {t.status.name}")
            due = self._due(t, now)
            if amount != due:
                raise ValueError(f"{tid}: due {rs(due)}, offered {rs(amount)}")
            t.paid += amount
            t.paid_at = now
            t.move(Status.PAID)
            return Payment(tid, amount, method, now)

    def exit(self, tid: str) -> None:
        """The barrier opens only for a paid ticket inside its grace period. Frees the spot."""
        t = self._ticket(tid)
        with t.lock:
            self._expire_grace(t, self._clock())
            if t.status is not Status.PAID:
                raise RuntimeError(f"barrier stays shut: {tid} is {t.status.name}, pay first")
            t.move(Status.EXITED)                      # a second exit gate with the same ticket now fails here
        if t.spot.charger is not None:
            t.spot.charger.unplug(self._clock())
        with self._books:
            del self._active[tid]
            del self._plates[t.vehicle.plate]
        t.spot.release(tid)
        with self._books:
            self._free[t.spot.type] += 1

    def report_lost(self, plate: str) -> Ticket:
        """The attendant finds the ticket from the number plate."""
        with self._books:
            tid = self._plates.get(plate)
        if tid is None:
            raise KeyError(f"no vehicle {plate} inside")
        t = self._ticket(tid)
        t.move(Status.LOST)
        return t

    def free_count(self, t: SpotType) -> int:          # what a display board shows
        with self._books:
            return self._free[t]

    def active_tickets(self) -> int:
        with self._books:
            return len(self._active)

    def _ticket(self, tid: str) -> Ticket:
        with self._books:
            t = self._active.get(tid)
        if t is None:
            raise KeyError(f"unknown ticket {tid}")
        return t

    def _due(self, t: Ticket, now: int) -> int:
        fee = self._fee_policy.fee(t, now)
        if t.status is Status.LOST:
            fee = max(fee, self._lost_fee[t.vehicle.type])
        return max(0, fee - t.paid)

    @staticmethod
    def _expire_grace(t: Ticket, now: int) -> None:   # lazy: checked whenever the ticket is used
        if t.status is Status.PAID and now - t.paid_at > GRACE_MINUTES:
            t.move(Status.ACTIVE)


# ================= the other fix: a free-spot queue per type =================
class FreeSpotQueues:
    def __init__(self, spots: list[Spot]) -> None:
        self.free: dict[SpotType, deque[Spot]] = {t: deque() for t in SpotType}
        for s in sorted(spots, key=lambda s: (s.level, s.pos)):
            self.free[s.type].append(s)

    def take(self, v: Vehicle) -> Spot | None:
        """popleft removes the head in one step: two threads never get the same spot."""
        for t in self.types_for(v):
            try:
                return self.free[t].popleft()
            except IndexError:
                continue
        return None

    def give(self, s: Spot) -> None:
        self.free[s.type].append(s)

    @staticmethod
    def types_for(v: Vehicle) -> list[SpotType]:       # best fit, as a list of types
        return sorted((t for t in SpotType if t.fits(v)), key=lambda t: (t.size - v.type.size, 0 if t.special else 1))


# ================= building a lot =================
LAYOUT = ["ASSRRREL",       # one string per level; S R L E A = small, regular, large, EV, accessible
          "SSRRRRLL",
          "SRRRRREL"]
BY_CODE = {t.code: t for t in SpotType}

PER_HOUR = {VehicleType.BIKE: 1000, VehicleType.CAR: 3000, VehicleType.TRUCK: 5000}
TARIFFS = {VehicleType.BIKE: Tariff(2000, 1000, 10000),
           VehicleType.CAR: Tariff(4000, 3000, 30000),
           VehicleType.TRUCK: Tariff(6000, 5000, 50000)}
LOST_FEE = {VehicleType.BIKE: 10000, VehicleType.CAR: 30000, VehicleType.TRUCK: 50000}


def demo(finder: SpotFinder, fee: FeePolicy, clock: Callable[[], int], layout: list[str] = LAYOUT) -> ParkingLot:
    floors = []
    for level, row in enumerate(layout):
        spots = [Spot(level, i + 1, BY_CODE[c], Charger(7200) if c == "E" else None) for i, c in enumerate(row)]
        floors.append(Floor(level, spots))
    return ParkingLot(floors, finder, fee, LOST_FEE, clock)


def rs(paise: int) -> str:
    return f"₹{paise // 100}" if paise % 100 == 0 else f"₹{paise // 100}.{paise % 100:02d}"


# ================= checks =================
class FakeClock:
    def __init__(self) -> None:
        self.minute = 0

    def __call__(self) -> int:
        return self.minute


def flows() -> None:
    clock = FakeClock()
    lot = demo(BestFit(), TariffFee(TARIFFS), clock)
    a, out = EntryGate("A", 0, lot), ExitGate("X", lot)
    assert lot.free_count(SpotType.REGULAR) == 12 and len(lot.spots) == 24

    clock.minute = 9 * 60                                   # 09:00
    t = a.admit(car("KA01AB1234"))
    assert t is not None and t.spot.id == "L0-4", t
    assert lot.free_count(SpotType.REGULAR) == 11 and t.status is Status.ACTIVE
    try:
        lot.exit(t.id)                                      # no exit before paying
        raise AssertionError("exit before paying")
    except RuntimeError:
        pass
    clock.minute = 9 * 60 + 135                             # 2 h 15 min: 3 started hours
    assert lot.quote(t.id) == 4000 + 2 * 3000
    p = out.leave(t.id, Method.UPI)
    assert p.amount == 10000 and t.status is Status.EXITED and t.spot.is_free()
    assert lot.free_count(SpotType.REGULAR) == 12 and lot.active_tickets() == 0
    lot.enter(car("DUP1"), a)
    try:
        lot.enter(car("DUP1"), a)                           # the same plate cannot be inside twice
        raise AssertionError("same plate twice")
    except RuntimeError:
        pass
    print(f"flows: enter L0-4, no exit unpaid, 2 h 15 min = {rs(p.amount)}, pay, exit, spot free: OK")


def fits_and_strategies() -> None:
    b, c, tr, e, pc = bike("B1"), car("C1"), truck("T1"), ev("E1"), permit_car("P1")
    assert SpotType.SMALL.fits(b) and not SpotType.SMALL.fits(c)
    assert SpotType.REGULAR.fits(b) and SpotType.REGULAR.fits(c) and not SpotType.REGULAR.fits(tr)
    assert SpotType.LARGE.fits(tr) and SpotType.LARGE.fits(c) and SpotType.LARGE.fits(b)
    assert SpotType.EV.fits(e) and not SpotType.EV.fits(c)
    assert SpotType.ACCESSIBLE.fits(pc) and not SpotType.ACCESSIBLE.fits(c)

    clock = FakeClock()
    got = {}
    for f in (BestFit(), LowestLevel(), NearestToGate()):
        lot = demo(f, TariffFee(TARIFFS), clock)
        gate_b = EntryGate("B", 9, lot)                     # gate B stands at the right end of level 0
        got[f.name] = " ".join(lot.enter(v, gate_b).spot.id for v in (b, c, tr, e, pc))
    assert got["best fit"] == "L0-2 L0-4 L0-8 L0-7 L0-1", got
    assert got["lowest level"] == "L0-2 L0-4 L0-8 L0-5 L0-1", got     # the EV car is not sent to a charger
    assert got["nearest"] == "L0-8 L0-6 L1-8 L0-7 L0-5", got          # the bike takes the large spot

    for f, fourth in ((LowestLevel(), "L0-8"), (BestFit(), "L1-3")):
        lot = demo(f, TariffFee(TARIFFS), clock)
        a = EntryGate("A", 0, lot)
        for i in range(3):
            lot.enter(car(f"R{i}"), a)                     # L0-4, L0-5, L0-6
        assert lot.enter(car("R3"), a).spot.id == fourth
    print(f"fit rule and strategies: best fit {got['best fit']} | nearest to B {got['nearest']}: OK")


def full_lot() -> None:
    lot = demo(BestFit(), TariffFee(TARIFFS), FakeClock())
    a = EntryGate("A", 0, lot)
    for i in range(4):
        assert a.admit(truck(f"TR{i}")).spot.type is SpotType.LARGE
    assert a.admit(truck("TR4")) is None                    # only large spots fit a truck
    assert lot.free_count(SpotType.REGULAR) == 12 and lot.free_count(SpotType.LARGE) == 0
    try:
        lot.enter(truck("TR5"), a)
        raise AssertionError("expected LotFullError")
    except LotFullError:
        pass
    cars = 0
    while a.admit(car(f"C{cars}")) is not None:
        cars += 1
    assert cars == 12, cars                                 # regular only: EV and accessible are kept
    assert a.admit(ev("E0")) and a.admit(ev("E1")) and a.admit(ev("E2")) is None
    bikes = 0
    while a.admit(bike(f"B{bikes}")) is not None:
        bikes += 1
    assert bikes == 5, bikes
    assert a.admit(permit_car("P0")) is not None and lot.active_tickets() == 24
    assert all(lot.free_count(t) == 0 for t in SpotType)
    print("full lot: 4 trucks then refused with 12 regular spots free; 24 of 24 filled: OK")


def lost_ticket_and_grace() -> None:
    clock = FakeClock()
    lot = demo(BestFit(), TariffFee(TARIFFS), clock)
    a = EntryGate("A", 0, lot)
    t = lot.enter(car("KA05LOST"), a)
    clock.minute += 120                                     # 2 hours: ₹70
    assert lot.quote(t.id) == 7000
    assert lot.report_lost("KA05LOST") is t and t.status is Status.LOST
    assert lot.quote(t.id) == 30000                         # the lost fee, ₹300, is more
    try:
        lot.pay(t.id, 7000, Method.CASH)
        raise AssertionError("paid the wrong amount")
    except ValueError:
        pass
    ExitGate("X", lot).leave(t.id, Method.CASH)
    assert t.status is Status.EXITED and t.paid == 30000

    g = lot.enter(car("KA05LATE"), a)
    clock.minute += 50
    lot.pay(g.id, 4000, Method.CARD)                        # ₹40, first hour
    assert lot.quote(g.id) == 0 and g.status is Status.PAID
    clock.minute += 20                                      # 20 minutes > 15 minutes of grace
    assert lot.quote(g.id) == 3000 and g.status is Status.ACTIVE
    try:
        lot.exit(g.id)
        raise AssertionError("exit after the grace period")
    except RuntimeError:
        pass
    lot.pay(g.id, 3000, Method.CARD)
    clock.minute += 5
    lot.exit(g.id)
    assert g.paid == 7000 and g.status is Status.EXITED
    try:
        g.move(Status.PAID)                                 # the table refuses every other move
        raise AssertionError("moved out of EXITED")
    except RuntimeError:
        pass
    print("lost ticket: max(₹70, ₹300) = ₹300; paid, stayed 20 min, owes ₹30 more: OK")


def fees() -> None:
    c = Ticket("t", car("C"), None, "A", 0)
    b = Ticket("t", bike("B"), None, "A", 0)
    per_hour, tariff = PerHourFee(PER_HOUR), TariffFee(TARIFFS)
    assert per_hour.fee(c, 0) == 3000 and per_hour.fee(c, 60) == 3000 and per_hour.fee(c, 61) == 6000
    assert per_hour.fee(c, 150) == 9000                     # page 02's example: 3 hours x ₹30
    assert tariff.fee(c, 5) == 4000 and tariff.fee(c, 60) == 4000 and tariff.fee(c, 61) == 7000
    assert tariff.fee(c, 9 * 60) == 4000 + 8 * 3000 and tariff.fee(c, 9 * 60 + 1) == 30000   # 10 h would be ₹310
    assert tariff.fee(c, 24 * 60) == 30000 and tariff.fee(c, 26 * 60) == 30000 + 6000
    assert tariff.fee(c, 72 * 60) == 90000 and tariff.fee(b, 3 * 60) == 2000 + 2 * 1000
    peak = PeakFee(PER_HOUR, 8, 20, 2)
    assert peak.fee(Ticket("t", car("C"), None, "A", 7 * 60), 9 * 60 + 30) == 3000 + 6000 + 6000
    assert peak.fee(Ticket("t", car("C"), None, "A", 23 * 60), 25 * 60) == 6000
    print("fees: per started hour, first hour + daily cap, peak hours: OK")


def ev_charging() -> None:
    clock = FakeClock()
    lot = demo(BestFit(), ChargingFee(TariffFee(TARIFFS), 1500), clock)   # ₹15 per kWh
    t = lot.enter(ev("KA03EV"), EntryGate("A", 0, lot))
    assert t.spot.type is SpotType.EV and t.spot.charger is not None
    t.spot.charger.plug_in(t, 0)
    clock.minute = 100                                      # 100 min at 7.2 kW = 12 kWh
    t.spot.charger.unplug(100)
    assert t.watt_hours == 12000
    assert lot.quote(t.id) == 7000 + 18000                  # 2 hours ₹70 + 12 kWh x ₹15
    ExitGate("X", lot).leave(t.id, Method.CARD)
    assert t.spot.is_free()
    print("EV extension: ₹70 parking + 12 kWh x ₹15 = ₹250: OK")


def gates_in_parallel() -> None:
    """Many entry and exit gates on real threads, all at once."""
    lot = demo(NearestToGate(), TariffFee(TARIFFS), lambda: 0)   # minute 0: every stay pays the first hour
    gates, rounds = 8, 1500
    holder: dict[str, str] = {}                     # spot id -> ticket id, as the test sees it
    hl = threading.Lock()
    stats = {"issued": 0, "refused": 0, "exited": 0, "twice": 0}
    start = threading.Barrier(gates)

    def gate(gi: int) -> None:
        r = random.Random(gi)
        entry, out = EntryGate(f"G{gi}", 0 if gi % 2 == 0 else 9, lot), ExitGate(f"X{gi}", lot)
        mine: list[Ticket] = []
        start.wait()
        for i in range(rounds):
            k = r.randrange(10)
            v = (bike if k < 2 else car if k < 8 else truck if k < 9 else ev)(f"{gi}-{i}")
            t = entry.admit(v)
            with hl:
                if t is None:
                    stats["refused"] += 1
                else:
                    stats["issued"] += 1
                    if t.spot.id in holder:
                        stats["twice"] += 1
                    holder[t.spot.id] = t.id
            if t is not None:
                mine.append(t)
            if mine and r.randrange(3) > 0:         # about two exits per three arrivals
                x = mine.pop(r.randrange(len(mine)))
                with hl:
                    if holder.get(x.spot.id) != x.id:
                        stats["twice"] += 1
                    del holder[x.spot.id]
                out.leave(x.id, Method.CARD)
                with hl:
                    stats["exited"] += 1

    threads = [threading.Thread(target=gate, args=(g,)) for g in range(gates)]
    for th in threads:
        th.start()
    for th in threads:
        th.join()
    assert stats["twice"] == 0, f"{stats['twice']} times a spot was given to two tickets"
    assert stats["refused"] > 0, "the lot never filled"
    assert stats["issued"] - stats["exited"] == lot.active_tickets()
    for t in SpotType:
        really_free = sum(1 for s in lot.spots if s.type is t and s.is_free())
        assert lot.free_count(t) == really_free, (t, lot.free_count(t), really_free)
    occupied = [s for s in lot.spots if not s.is_free()]
    assert all(s.ticket_id == holder[s.id] for s in occupied)
    assert len(occupied) == lot.active_tickets() == len(holder)
    print(f"threads: {gates} gates, {stats['issued']} tickets, {stats['refused']} refused when full, "
          f"{stats['exited']} exits; no spot given twice, counts match the spots: OK")


def two_exits_one_ticket() -> None:
    """Two exit gates scan the same paid ticket at the same moment: one barrier opens."""
    for _ in range(100):
        lot = demo(BestFit(), TariffFee(TARIFFS), lambda: 0)
        t = lot.enter(car("KA09"), EntryGate("A", 0, lot))
        lot.pay(t.id, lot.quote(t.id), Method.CASH)
        res = {"opened": 0, "shut": 0}
        rl, go = threading.Lock(), threading.Barrier(2)

        def try_exit() -> None:
            go.wait()
            try:
                lot.exit(t.id)
                key = "opened"
            except (RuntimeError, KeyError):
                key = "shut"
            with rl:
                res[key] += 1

        ths = [threading.Thread(target=try_exit) for _ in range(2)]
        for th in ths:
            th.start()
        for th in ths:
            th.join()
        assert res == {"opened": 1, "shut": 1}, res
        assert lot.free_count(SpotType.REGULAR) == 12       # released once, counted once
    print("threads: two exit gates, one ticket, 100 rounds: one barrier opens, spot freed once: OK")


def free_queues() -> None:
    lot = demo(BestFit(), TariffFee(TARIFFS), lambda: 0)
    q = FreeSpotQueues(lot.spots)
    assert FreeSpotQueues.types_for(bike("b")) == [SpotType.SMALL, SpotType.REGULAR, SpotType.LARGE]
    assert q.take(truck("t")).id == "L0-8"
    q.give(lot.spots[7])
    held: set[str] = set()
    hl = threading.Lock()
    stats = {"takes": 0, "twice": 0}

    def worker(seed: int) -> None:
        r = random.Random(seed)
        mine: list[Spot] = []
        for _ in range(5000):
            s = q.take(car("c") if r.random() < 0.5 else bike("b"))
            if s is not None:
                with hl:
                    stats["takes"] += 1
                    if s.id in held:
                        stats["twice"] += 1
                    held.add(s.id)
                mine.append(s)
            if mine and r.random() < 0.5:
                x = mine.pop()
                with hl:
                    held.discard(x.id)
                q.give(x)
        for x in mine:
            with hl:
                held.discard(x.id)
            q.give(x)

    ths = [threading.Thread(target=worker, args=(g,)) for g in range(8)]
    for th in ths:
        th.start()
    for th in ths:
        th.join()
    assert stats["twice"] == 0
    back = [s.id for t in SpotType for s in q.free[t]]
    assert len(back) == len(set(back)) == 24                # every spot came back exactly once
    print(f"threads: free-spot queues, {stats['takes']} takes by 8 threads, none twice: OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    flows()
    fits_and_strategies()
    full_lot()
    lost_ticket_and_grace()
    fees()
    ev_charging()
    gates_in_parallel()
    two_exits_one_ticket()
    free_queues()
    print("parking_lot: OK")
