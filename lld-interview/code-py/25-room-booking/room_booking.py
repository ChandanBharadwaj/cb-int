"""Design a hotel or meeting-room booking system: time ranges without overlaps, search, series, hotel nights.

Mirrors code/25-room-booking/RoomBooking.java and page 25 (Design a hotel or meeting-room booking system).
- Interval            a half-open range [start, end) in epoch minutes (UTC). Two ranges clash when
                      a.start < b.end and b.start < a.end, so 14:00-15:00 and 15:00-16:00 do NOT clash.
- Building, Room      a building has a time zone; a room has seats and equipment
- RoomSchedule        one room's calendar: its active bookings in a list sorted by start (bisect)
                      and the room's lock. Active bookings never overlap, so only the two neighbours
                      of the new start can clash: O(log n) to find them instead of scanning them all.
- Booking             TENTATIVE -> CONFIRMED -> CHECKED_IN -> COMPLETED, and CANCELLED or NO_SHOW
- SearchCriteria, RoomSpec   specification objects for the filters; RoomChooser ranks (smallest fit)
- Recurrence          "every Monday 10:00 for 4 weeks", expanded in the building's time zone
- BookingPolicy, CancellationPolicy, BookingListener (observer)
- BookingService      search, book, hold, confirm, book_best, book_series, cancel, check_in, sweep
- Hotel               nights as dates; a room type sells a count per night up to an
                      OverbookingPolicy limit; guests who do not fit on the night are walked
Concurrency: one threading.Lock per room; "does anything clash? then insert" happens under it.
What differs in Python:
- No TreeMap in the standard library. A list kept sorted with bisect finds the neighbours in
  O(log n); inserting into the list shifts items, O(n), which is fine for one room's calendar.
- sqlite3 is in the standard library, so the database fix runs for real: a conditional insert
  (INSERT ... WHERE NOT EXISTS an overlapping row) inside BEGIN IMMEDIATE, one connection per
  thread. SQLite lets one writer in at a time, which makes that check-and-insert one step.
  PostgreSQL does not serialise writers like this: use its exclusion constraint there.
- The GIL does not make "check, then insert" one step: a thread can be switched out between them.
"""
from __future__ import annotations

import bisect
import itertools
import os
import random
import sqlite3
import sys
import tempfile
import threading
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from enum import Enum, auto
from typing import Callable, Protocol
from zoneinfo import ZoneInfo


# ================= time =================
@dataclass(frozen=True, order=True)
class Interval:
    """A half-open range [start, end) in epoch minutes, UTC. The start belongs to it, the end does not."""
    start: int
    end: int

    def __post_init__(self) -> None:
        if self.start >= self.end:
            raise ValueError("start must be before end")

    def overlaps(self, o: Interval) -> bool:
        return self.start < o.end and o.start < self.end

    def minutes(self) -> int:
        return self.end - self.start


def minute_of(zone: ZoneInfo, local_iso: str) -> int:
    return int(datetime.fromisoformat(local_iso).replace(tzinfo=zone).timestamp()) // 60


def local(zone: ZoneInfo, minute: int) -> str:
    return datetime.fromtimestamp(minute * 60, zone).strftime("%Y-%m-%d %H:%M")


def hhmm(zone: ZoneInfo, minute: int) -> str:
    return local(zone, minute)[11:]


# ================= rooms =================
class Equipment(Enum):
    PROJECTOR = auto()
    VIDEO = auto()
    WHITEBOARD = auto()


@dataclass(frozen=True)
class Building:
    id: str
    name: str
    zone: ZoneInfo


@dataclass(frozen=True)
class Room:
    id: str
    building: Building
    seats: int
    equipment: frozenset[Equipment]


# ================= bookings and their lifecycle =================
class Status(Enum):
    TENTATIVE = auto()
    CONFIRMED = auto()
    CHECKED_IN = auto()
    COMPLETED = auto()
    CANCELLED = auto()
    NO_SHOW = auto()


S = Status
ALLOWED: dict[Status, frozenset[Status]] = {
    S.TENTATIVE: frozenset({S.CONFIRMED, S.CANCELLED}),
    S.CONFIRMED: frozenset({S.CHECKED_IN, S.CANCELLED, S.NO_SHOW}),
    S.CHECKED_IN: frozenset({S.COMPLETED}),
    S.COMPLETED: frozenset(),
    S.CANCELLED: frozenset(),
    S.NO_SHOW: frozenset(),
}


@dataclass(eq=False)
class Booking:
    id: str
    room_id: str
    organizer: str
    when: Interval
    status: Status
    series_id: str | None = None
    expires_at: float = float("inf")                 # only for TENTATIVE
    reason: str = ""

    def active(self) -> bool:
        return self.status in (S.TENTATIVE, S.CONFIRMED, S.CHECKED_IN)

    def move(self, to: Status) -> None:
        if to not in ALLOWED[self.status]:
            raise RuntimeError(f"booking {self.id}: {self.status.name} -> {to.name} is not allowed")
        self.status = to


class ConflictError(Exception):
    def __init__(self, asked: Interval, with_: Booking) -> None:
        super().__init__(f"clashes with {with_.id}: {asked.start} < {with_.when.end} and {with_.when.start} < {asked.end}")
        self.with_ = with_


# ================= one room's calendar =================
class RoomSchedule:
    """The active bookings of one room, sorted by start, and the lock that guards them."""

    def __init__(self, room: Room) -> None:
        self.room = room
        self.lock = threading.Lock()
        self.starts: list[int] = []                  # sorted; parallel to self.items
        self.items: list[Booking] = []

    def conflict(self, iv: Interval, now: int) -> Booking | None:
        """The booking that clashes with iv, or None. Only the two neighbours can clash: O(log n). Call under the lock."""
        while True:
            i = bisect.bisect_right(self.starts, iv.start)       # items[i-1] starts at or before iv; items[i] after
            hit = None
            if i > 0 and self.items[i - 1].when.end > iv.start:
                hit = self.items[i - 1]
            elif i < len(self.items) and self.starts[i] < iv.end:
                hit = self.items[i]
            if hit is None or not self.expire_if_stale(hit, now):
                return hit                                       # a stale hold is not a clash: drop it, look again

    def conflict_by_scan(self, iv: Interval) -> Booking | None:
        """The same answer by looking at every booking: O(n)."""
        return next((b for b in self.items if b.when.overlaps(iv)), None)

    def expire_if_stale(self, b: Booking, now: int) -> bool:
        if b.status is not S.TENTATIVE or now < b.expires_at:
            return False
        b.move(S.CANCELLED)
        b.reason = "hold expired"
        self.remove(b)
        return True

    def insert(self, b: Booking) -> None:
        i = bisect.bisect_left(self.starts, b.when.start)
        self.starts.insert(i, b.when.start)
        self.items.insert(i, b)

    def remove(self, b: Booking) -> None:
        i = bisect.bisect_left(self.starts, b.when.start)
        if i < len(self.items) and self.items[i] is b:
            del self.starts[i], self.items[i]

    def overlaps_inside(self) -> int:
        """Invariant: sorted by start, each booking ends at or before the next starts. Call under the lock."""
        bad = sum(1 for b in self.items if not b.active())
        bad += sum(1 for a, b in zip(self.items, self.items[1:]) if a.when.end > b.when.start)
        return bad


# ================= search: specification + strategy =================
class RoomSpec:
    """A specification: one rule a room meets or not. Rules combine with &."""

    def __init__(self, test: Callable[[Room], bool]) -> None:
        self.test = test

    def __and__(self, o: RoomSpec) -> RoomSpec:
        return RoomSpec(lambda r: self.test(r) and o.test(r))

    @staticmethod
    def min_seats(n: int) -> RoomSpec:
        return RoomSpec(lambda r: r.seats >= n)

    @staticmethod
    def has(need: frozenset[Equipment]) -> RoomSpec:
        return RoomSpec(lambda r: need <= r.equipment)

    @staticmethod
    def in_building(bid: str | None) -> RoomSpec:
        return RoomSpec(lambda r: bid is None or r.building.id == bid)


@dataclass(frozen=True)
class SearchCriteria:
    when: Interval
    min_seats: int
    equipment: frozenset[Equipment]
    building_id: str | None

    def spec(self) -> RoomSpec:
        return RoomSpec.min_seats(self.min_seats) & RoomSpec.has(self.equipment) & RoomSpec.in_building(self.building_id)


class RoomChooser(Protocol):
    def rank(self, free: list[Room], c: SearchCriteria) -> list[Room]: ...


class SmallestFit:
    """The smallest room that fits first, so a 20-seat room is not used by 3 people."""

    def rank(self, free: list[Room], c: SearchCriteria) -> list[Room]:
        return sorted(free, key=lambda r: (r.seats, r.id))


# ================= policies =================
@dataclass(frozen=True)
class BookingPolicy:
    max_minutes: int
    max_days_ahead: int

    def check(self, iv: Interval, now: int) -> None:
        if iv.start < now:
            raise ValueError("cannot book in the past")
        if iv.minutes() > self.max_minutes:
            raise ValueError(f"longer than {self.max_minutes} minutes")
        if iv.start - now > self.max_days_ahead * 24 * 60:
            raise ValueError(f"more than {self.max_days_ahead} days ahead")


class CancellationPolicy(Protocol):
    def fee_percent(self, b: Booking, now: int) -> int: ...


class FreeUntilStart:
    """Meeting rooms: free to cancel until the meeting starts; after that it is refused."""

    def fee_percent(self, b: Booking, now: int) -> int:
        if now >= b.when.start and b.status is not S.TENTATIVE:
            raise RuntimeError("the meeting has started")
        return 0


@dataclass(frozen=True)
class Recurrence:
    """'Every 7 days at 10:00 local time, 4 times.' Expanded in the building's zone, so 10:00 stays 10:00."""
    first_start: datetime                              # naive local time
    length: timedelta
    every_days: int
    count: int

    def expand(self, zone: ZoneInfo) -> list[Interval]:
        out = []
        for i in range(self.count):
            start = int((self.first_start + timedelta(days=i * self.every_days)).replace(tzinfo=zone).timestamp()) // 60
            out.append(Interval(start, start + int(self.length.total_seconds()) // 60))
        return out


class SeriesMode(Enum):
    ALL_OR_NOTHING = auto()
    SKIP_CONFLICTS = auto()


@dataclass
class SeriesResult:
    booked: list[Booking]
    conflicts: list[Interval]


BookingListener = Callable[[str, Booking], None]   # observer: calendar sync, e-mails


# ================= the service =================
class BookingService:
    HOLD_MINUTES, CHECK_IN_GRACE, EARLY_CHECK_IN = 15, 10, 5

    def __init__(self, clock: Callable[[], int], policy: BookingPolicy, cancellation: CancellationPolicy,
                 chooser: RoomChooser) -> None:
        self.rooms: dict[str, RoomSchedule] = {}
        self.bookings: dict[str, Booking] = {}
        self.listeners: list[BookingListener] = []
        self._ids = itertools.count(1)
        self._ids_lock = threading.Lock()
        self.clock, self.policy, self.cancellation, self.chooser = clock, policy, cancellation, chooser

    def _id(self, prefix: str) -> str:
        with self._ids_lock:
            return f"{prefix}{next(self._ids)}"

    def add_room(self, r: Room) -> None:
        self.rooms[r.id] = RoomSchedule(r)

    def schedule(self, room_id: str) -> RoomSchedule:
        if room_id not in self.rooms:
            raise ValueError(f"no room {room_id}")
        return self.rooms[room_id]

    def booking(self, bid: str) -> Booking:
        if bid not in self.bookings:
            raise ValueError(f"no booking {bid}")
        return self.bookings[bid]

    def _tell(self, event: str, b: Booking) -> None:
        for listener in self.listeners:
            listener(event, b)

    def search(self, c: SearchCriteria) -> list[Room]:
        """Rooms that match the filters and are free for the whole interval, best first. Advisory: book() decides."""
        spec, now, free = c.spec(), self.clock(), []
        for s in list(self.rooms.values()):
            if not spec.test(s.room):                    # cheap filters first, no lock
                continue
            with s.lock:
                if s.conflict(c.when, now) is None:
                    free.append(s.room)
        return self.chooser.rank(free, c)

    def book(self, organizer: str, room_id: str, when: Interval) -> Booking:
        return self._create(organizer, room_id, when, S.CONFIRMED)

    def hold(self, organizer: str, room_id: str, when: Interval) -> Booking:
        """A tentative booking that blocks the slot for HOLD_MINUTES unless confirmed."""
        return self._create(organizer, room_id, when, S.TENTATIVE)

    def _create(self, organizer: str, room_id: str, when: Interval, status: Status) -> Booking:
        s = self.schedule(room_id)
        with s.lock:
            now = self.clock()
            self.policy.check(when, now)
            clash = s.conflict(when, now)
            if clash is not None:
                raise ConflictError(when, clash)         # nothing has changed
            b = Booking(self._id("B"), room_id, organizer, when, status)
            if status is S.TENTATIVE:
                b.expires_at = now + self.HOLD_MINUTES
            s.insert(b)
            self.bookings[b.id] = b
            self._tell("held" if status is S.TENTATIVE else "booked", b)
            return b

    def confirm(self, bid: str) -> Booking:
        b = self.booking(bid)
        s = self.schedule(b.room_id)
        with s.lock:
            s.expire_if_stale(b, self.clock())
            b.move(S.CONFIRMED)                          # raises if the hold already expired
            self._tell("booked", b)
            return b

    def book_best(self, organizer: str, c: SearchCriteria) -> Booking | None:
        """Search, then try the best room; if someone took it in between, try the next one."""
        for r in self.search(c):
            try:
                return self.book(organizer, r.id, c.when)
            except ConflictError:
                pass                                     # lost a race for this room: try the next
        return None

    def book_series(self, organizer: str, room_id: str, rec: Recurrence, mode: SeriesMode) -> SeriesResult:
        """Book every occurrence of a series in one room, under that room's lock."""
        s = self.schedule(room_id)
        every = rec.expand(s.room.building.zone)
        with s.lock:
            now = self.clock()
            free, clashes = [], []
            for iv in every:
                self.policy.check(iv, now)
                (free if s.conflict(iv, now) is None else clashes).append(iv)
            if mode is SeriesMode.ALL_OR_NOTHING and clashes:
                return SeriesResult([], clashes)
            series, made = self._id("S"), []
            for iv in free:
                b = Booking(self._id("B"), room_id, organizer, iv, S.CONFIRMED, series)
                s.insert(b)
                self.bookings[b.id] = b
                made.append(b)
                self._tell("booked", b)
            return SeriesResult(made, clashes)

    def cancel(self, bid: str) -> int:
        """Cancel: the slot is free the moment this returns. Returns the fee in percent."""
        b = self.booking(bid)
        s = self.schedule(b.room_id)
        with s.lock:
            now = self.clock()
            if s.expire_if_stale(b, now) or b.status not in (S.TENTATIVE, S.CONFIRMED):
                raise RuntimeError(f"booking {b.id} is {b.status.name}")
            fee = self.cancellation.fee_percent(b, now)
            b.move(S.CANCELLED)
            s.remove(b)
            self._tell("cancelled", b)
            return fee

    def check_in(self, bid: str) -> None:
        b = self.booking(bid)
        s = self.schedule(b.room_id)
        with s.lock:
            now = self.clock()
            if now < b.when.start - self.EARLY_CHECK_IN or now >= b.when.start + self.CHECK_IN_GRACE:
                raise RuntimeError("check in from 5 minutes before to 10 minutes after the start")
            b.move(S.CHECKED_IN)

    def sweep(self) -> int:
        """No check-in 10 minutes after the start -> NO_SHOW and the room is free; checked in and past the
        end -> COMPLETED; stale holds -> CANCELLED. Returns how many changed."""
        now, changed = self.clock(), 0
        for s in list(self.rooms.values()):
            with s.lock:
                started = s.items[:bisect.bisect_right(s.starts, now)]   # only bookings that have started
                for b in started:
                    if s.expire_if_stale(b, now):
                        changed += 1
                        self._tell("expired", b)
                    elif b.status is S.CONFIRMED and now >= b.when.start + self.CHECK_IN_GRACE:
                        b.move(S.NO_SHOW)
                        s.remove(b)
                        changed += 1
                        self._tell("released", b)
                    elif b.status is S.CHECKED_IN and now >= b.when.end:
                        b.move(S.COMPLETED)
                        s.remove(b)
                        changed += 1
        return changed

    def active_in(self, room_id: str) -> list[Booking]:
        s = self.schedule(room_id)
        with s.lock:
            return list(s.items)


# ================= hotel nights =================
class OverbookingPolicy(Protocol):
    def limit(self, rooms: int) -> int: ...


class NoOverbooking:
    def limit(self, rooms: int) -> int:
        return rooms


@dataclass(frozen=True)
class PercentOver:
    """'Up to N% more than the rooms we have': a business choice, because some guests cancel late or never come."""
    percent: int

    def limit(self, rooms: int) -> int:
        return rooms + rooms * self.percent // 100


@dataclass(frozen=True)
class Stay:
    id: str
    guest: str
    room_type: str
    check_in: date
    check_out: date

    def __post_init__(self) -> None:
        if self.check_in >= self.check_out:
            raise ValueError("check-out must be after check-in")

    def nights(self) -> list[date]:
        """Nights are the dates [check_in, check_out): leaving on the 12th does not use the night of the 12th."""
        return [self.check_in + timedelta(days=i) for i in range((self.check_out - self.check_in).days)]


@dataclass
class RoomType:
    name: str
    rooms: int
    rate_paise: int
    overbooking: OverbookingPolicy
    lock: threading.Lock = field(default_factory=threading.Lock)
    sold: dict[date, int] = field(default_factory=dict)

    def sold_on(self, d: date) -> int:
        return self.sold.get(d, 0)


@dataclass(frozen=True)
class NightReport:
    sold: int
    arrived: int
    rooms: int
    walked: int


class Hotel:
    def __init__(self) -> None:
        self.types: dict[str, RoomType] = {}
        self.stays: dict[str, Stay] = {}
        self._ids = itertools.count(1)
        self._lock = threading.Lock()

    def add_type(self, t: RoomType) -> None:
        self.types[t.name] = t

    def reserve(self, guest: str, type_: str, check_in: date, check_out: date) -> Stay:
        """Every night must have room, or nothing is sold: checked and written under the type's lock."""
        t = self.types[type_]
        with self._lock:
            sid = f"H{next(self._ids)}"
        s = Stay(sid, guest, type_, check_in, check_out)
        with t.lock:
            limit = t.overbooking.limit(t.rooms)
            for d in s.nights():
                if t.sold_on(d) >= limit:
                    raise RuntimeError(f"{type_} is full on {d} ({t.sold_on(d)} of {limit})")
            for d in s.nights():
                t.sold[d] = t.sold_on(d) + 1
            with self._lock:
                self.stays[s.id] = s
            return s

    def cancel(self, stay_id: str, today: date) -> int:
        """Free until 2 days before check-in; after that the first night is charged. Returns the fee in paise."""
        with self._lock:
            s = self.stays.pop(stay_id, None)
        if s is None:
            raise ValueError(f"no stay {stay_id}")
        t = self.types[s.room_type]
        with t.lock:
            for d in s.nights():
                t.sold[d] -= 1
        return 0 if today < s.check_in - timedelta(days=2) else t.rate_paise

    def night(self, type_: str, d: date, no_shows: int) -> NightReport:
        """On the night: guests who come and need a bed, against the rooms there are. The rest are walked."""
        t = self.types[type_]
        with t.lock:
            sold = t.sold_on(d)
            arrived = sold - no_shows
            return NightReport(sold, arrived, t.rooms, max(0, arrived - t.rooms))


# ================= demo and checks =================
BLR, LON = ZoneInfo("Asia/Kolkata"), ZoneInfo("Europe/London")
HQ, LB = Building("HQ", "Bengaluru HQ", BLR), Building("LB", "London Bridge", LON)
E = Equipment


def office(now: list[int]) -> BookingService:
    svc = BookingService(lambda: now[0], BookingPolicy(4 * 60, 90), FreeUntilStart(), SmallestFit())
    svc.add_room(Room("Cedar", HQ, 4, frozenset({E.WHITEBOARD})))
    svc.add_room(Room("Maple", HQ, 8, frozenset({E.PROJECTOR, E.WHITEBOARD})))
    svc.add_room(Room("Oak", HQ, 12, frozenset({E.PROJECTOR, E.VIDEO})))
    svc.add_room(Room("Teak", HQ, 20, frozenset(E)))
    svc.add_room(Room("Thames", LB, 6, frozenset({E.VIDEO})))
    return svc


def at(day: str, frm: str, to: str) -> Interval:
    return Interval(minute_of(BLR, f"{day}T{frm}"), minute_of(BLR, f"{day}T{to}"))


def refused(exc: type[BaseException], fn: Callable[[], object]) -> BaseException:
    try:
        fn()
    except exc as e:
        return e
    raise AssertionError(f"expected {exc.__name__}, nothing was raised")


def overlap_rule() -> None:
    a = Interval(600, 660)                                   # 10:00-11:00 as minutes of the day
    assert not a.overlaps(Interval(480, 540)) and not Interval(480, 540).overlaps(a)   # before
    assert not a.overlaps(Interval(660, 720)) and not Interval(660, 720).overlaps(a)   # touching end: allowed
    assert not a.overlaps(Interval(540, 600))                                          # touching start: allowed
    assert a.overlaps(Interval(630, 690)) and Interval(630, 690).overlaps(a)           # partial
    assert a.overlaps(Interval(615, 645)) and Interval(615, 645).overlaps(a)           # inside
    assert a.overlaps(Interval(540, 720)) and a.overlaps(a)                            # around, identical
    refused(ValueError, lambda: Interval(600, 600))
    rnd, checks = random.Random(25), 0
    for _ in range(300):
        s = RoomSchedule(Room("R", HQ, 4, frozenset()))
        for i in range(40):
            st, ln = rnd.randrange(96) * 15, (1 + rnd.randrange(8)) * 15
            iv = Interval(st, st + ln)
            if s.conflict_by_scan(iv) is None:
                s.insert(Booking(f"b{i}", "R", "x", iv, S.CONFIRMED))
        for _ in range(100):
            st, ln = rnd.randrange(100) * 15, (1 + rnd.randrange(8)) * 15
            iv = Interval(st, st + ln)
            assert (s.conflict(iv, 0) is None) == (s.conflict_by_scan(iv) is None), f"bisect and scan disagree on {iv}"
            checks += 1
        assert s.overlaps_inside() == 0
    print(f"overlap rule: before, touching ends allowed, partial, inside, around; bisect check = full scan on {checks} random queries: OK")


def flows() -> None:
    now = [minute_of(BLR, "2026-03-02T09:00")]
    svc = office(now)
    events: list[str] = []
    svc.listeners.append(lambda e, b: events.append(f"{e} {b.id}"))

    two = at("2026-03-02", "14:00", "15:00")
    crit = SearchCriteria(two, 8, frozenset({E.PROJECTOR}), "HQ")
    assert [r.id for r in svc.search(crit)] == ["Maple", "Oak", "Teak"]
    asha = svc.book("asha", "Maple", two)
    assert asha.status is S.CONFIRMED
    nxt = svc.book("dev", "Maple", at("2026-03-02", "15:00", "16:00"))      # back-to-back is fine
    before = svc.book("li", "Maple", at("2026-03-02", "13:00", "14:00"))
    c = refused(ConflictError, lambda: svc.book("ravi", "Maple", at("2026-03-02", "14:30", "15:30")))
    assert c.with_ in (asha, nxt) and len(svc.active_in("Maple")) == 3
    assert [r.id for r in svc.search(crit)] == ["Oak", "Teak"]
    ravi = svc.book_best("ravi", crit)
    assert ravi is not None and ravi.room_id == "Oak"
    assert svc.cancel(asha.id) == 0 and asha.status is S.CANCELLED
    meera = svc.book("meera", "Maple", two)
    assert meera.status is S.CONFIRMED and len(svc.active_in("Maple")) == 3
    refused(RuntimeError, lambda: svc.cancel(asha.id))
    print("flows: search 8+ seats with projector 14:00-15:00 -> Maple, Oak, Teak; book Maple; 13:00-14:00 and "
          "15:00-16:00 back-to-back accepted; 14:30-15:30 refused; book_best -> Oak; cancel frees 14:00 for Meera: OK")

    refused(ValueError, lambda: svc.book("x", "Teak", at("2026-03-02", "08:00", "08:30")))
    refused(ValueError, lambda: svc.book("x", "Teak", at("2026-03-02", "10:00", "15:00")))
    refused(ValueError, lambda: svc.book("x", "Teak", at("2026-07-01", "10:00", "11:00")))
    refused(ValueError, lambda: svc.book("x", "Nowhere", two))
    hold = svc.hold("asha", "Cedar", at("2026-03-02", "11:00", "11:30"))
    assert hold.status is S.TENTATIVE
    refused(ConflictError, lambda: svc.book("dev", "Cedar", at("2026-03-02", "11:15", "11:45")))
    now[0] = minute_of(BLR, "2026-03-02T09:15")
    dev = svc.book("dev", "Cedar", at("2026-03-02", "11:15", "11:45"))
    assert hold.status is S.CANCELLED and hold.reason == "hold expired" and dev.status is S.CONFIRMED
    refused(RuntimeError, lambda: svc.confirm(hold.id))
    hold2 = svc.hold("asha", "Cedar", at("2026-03-02", "12:00", "12:30"))
    assert svc.confirm(hold2.id).status is S.CONFIRMED
    print("policies and holds: past, 5 hours, July, unknown room refused; a hold blocks 11:15 until 09:15, "
          "then lapses; a second hold is confirmed: OK")

    taken = svc.book("li", "Maple", at("2026-03-16", "10:30", "11:00"))
    weekly = Recurrence(datetime.fromisoformat("2026-03-02T10:00"), timedelta(hours=1), 7, 4)
    none = svc.book_series("team", "Maple", weekly, SeriesMode.ALL_OR_NOTHING)
    assert not none.booked and len(none.conflicts) == 1 and local(BLR, none.conflicts[0].start) == "2026-03-16 10:00"
    some = svc.book_series("team", "Maple", weekly, SeriesMode.SKIP_CONFLICTS)
    assert len(some.booked) == 3 and len(some.conflicts) == 1
    assert [local(BLR, b.when.start) for b in some.booked] == ["2026-03-02 10:00", "2026-03-09 10:00", "2026-03-23 10:00"]
    assert len({b.series_id for b in some.booked}) == 1 and taken.status is S.CONFIRMED
    print("series: Mondays 10:00 x 4, 16 Mar clashes; all-or-nothing books none, skip-conflicts books 2, 9 and "
          "23 Mar and reports 16 Mar: OK")

    now[0] = minute_of(BLR, "2026-03-02T13:00")
    svc.check_in(before.id)
    now[0] = minute_of(BLR, "2026-03-02T13:50")
    refused(RuntimeError, lambda: svc.check_in(ravi.id))
    now[0] = minute_of(BLR, "2026-03-02T13:57")
    svc.check_in(ravi.id)
    now[0] = minute_of(BLR, "2026-03-02T14:10")
    changed = svc.sweep()
    assert before.status is S.COMPLETED and meera.status is S.NO_SHOW
    assert ravi.status is S.CHECKED_IN and dev.status is S.NO_SHOW and hold2.status is S.NO_SHOW
    assert some.booked[0].status is S.NO_SHOW and changed == 5
    refused(RuntimeError, lambda: svc.check_in(meera.id))
    walk_in = svc.book("sam", "Maple", at("2026-03-02", "14:15", "15:00"))
    svc.check_in(walk_in.id)
    now[0] = minute_of(BLR, "2026-03-02T15:05")
    refused(RuntimeError, lambda: svc.cancel(nxt.id))
    svc.sweep()
    assert ravi.status is S.COMPLETED and walk_in.status is S.COMPLETED
    assert f"booked {asha.id}" in events and f"cancelled {asha.id}" in events and f"released {meera.id}" in events
    print("check-in: early refused, 3 minutes early allowed; at 14:10 the sweeper marks 4 no-shows and 1 "
          "completed; Maple 14:15 rebooked; no cancel after the start: OK")

    london = Recurrence(datetime.fromisoformat("2026-03-16T09:00"), timedelta(minutes=30), 7, 4)
    ldn = svc.book_series("emma", "Thames", london, SeriesMode.ALL_OR_NOTHING)
    assert [hhmm(LON, b.when.start) for b in ldn.booked] == ["09:00"] * 4
    assert [hhmm(BLR, b.when.start) for b in ldn.booked] == ["14:30", "14:30", "13:30", "13:30"]
    naive = ldn.booked[0].when.start + 3 * 7 * 24 * 60
    assert hhmm(LON, naive) == "10:00"
    print("time zones: London 09:00 every Monday stays 09:00 local; Bengaluru sees 14:30, 14:30, 13:30, 13:30; "
          "adding 7x24 hours in UTC would drift to 10:00: OK")


def tables() -> None:
    pairs = legal = 0
    for frm in Status:
        for to in Status:
            b = Booking("t", "R", "x", Interval(0, 1), frm)
            try:
                b.move(to)
                ok = True
            except RuntimeError:
                ok = False
            assert ok == (to in ALLOWED[frm])
            pairs += 1
            legal += ok
    assert pairs == 36 and legal == 6
    print("booking table: 36 pairs checked, 6 legal moves: OK")


def hotel() -> None:
    h = Hotel()
    h.add_type(RoomType("DELUXE", 10, 800000, PercentOver(10)))
    h.add_type(RoomType("SUITE", 2, 2000000, NoOverbooking()))
    d10, day = date(2026, 3, 10), timedelta(days=1)
    sold = [h.reserve(f"g{i}", "DELUXE", d10, d10 + day) for i in range(11)]
    full = refused(RuntimeError, lambda: h.reserve("g11", "DELUXE", d10, d10 + day))
    assert "11 of 11" in str(full)
    early = h.reserve("ana", "DELUXE", d10 - 2 * day, d10)
    assert len(early.nights()) == 2 and h.types["DELUXE"].sold_on(d10) == 11
    refused(RuntimeError, lambda: h.reserve("bo", "DELUXE", d10 - day, d10 + 2 * day))
    assert h.types["DELUXE"].sold_on(d10 - day) == 1 and h.types["DELUXE"].sold_on(d10 + day) == 0
    assert h.night("DELUXE", d10, 1) == NightReport(11, 10, 10, 0)
    assert h.night("DELUXE", d10, 0) == NightReport(11, 11, 10, 1)
    assert h.cancel(sold[0].id, date(2026, 3, 7)) == 0
    assert h.cancel(sold[1].id, date(2026, 3, 9)) == 800000
    assert h.types["DELUXE"].sold_on(d10) == 9
    h.reserve("g11", "DELUXE", d10, d10 + day)
    h.reserve("s1", "SUITE", d10, d10 + 3 * day)
    h.reserve("s2", "SUITE", d10, d10 + day)
    refused(RuntimeError, lambda: h.reserve("s3", "SUITE", d10, d10 + 2 * day))
    assert h.types["SUITE"].sold_on(d10) == 2 and h.types["SUITE"].sold_on(d10 + day) == 1
    print("hotel: 10 deluxe rooms with 10% overbooking sell 11 for 10 Mar and refuse a 12th guest; a 3-night stay "
          "is all or nothing; 1 no-show fits, 0 no-shows walks 1; cancel free 3 days before, first night 1 day before: OK")


# ================= real threads =================
def race_meeting_rooms() -> None:
    now = [minute_of(BLR, "2026-03-02T07:00")]
    svc = BookingService(lambda: now[0], BookingPolicy(4 * 60, 90), FreeUntilStart(), SmallestFit())
    names = ["Cedar", "Maple", "Oak", "Teak"]
    for i, n in enumerate(names):
        svc.add_room(Room(n, HQ, 4 + 4 * i, frozenset({E.PROJECTOR})))
    day = minute_of(BLR, "2026-03-02T08:00")
    threads, tries = 16, 800
    stats = {"ok": 0, "clash": 0, "cancelled": 0, "series": 0}
    stats_lock = threading.Lock()
    problems: list[str] = []
    done = threading.Event()
    go = threading.Barrier(threads + 1)

    def bump(key: str) -> None:
        with stats_lock:
            stats[key] += 1

    def user(who: str, seed: int) -> None:
        r = random.Random(seed)
        mine: list[Booking] = []
        go.wait()
        for _ in range(tries):
            start, ln = day + r.randrange(40) * 15, (1 + r.randrange(6)) * 15
            iv = Interval(start, start + ln)
            what = r.randrange(10)
            try:
                if what < 5:
                    mine.append(svc.book(who, r.choice(names), iv))
                    bump("ok")
                elif what < 7:
                    b = svc.book_best(who, SearchCriteria(iv, 1, frozenset({E.PROJECTOR}), "HQ"))
                    if b:
                        mine.append(b)
                        bump("ok")
                    else:
                        bump("clash")
                elif what == 7:
                    first = datetime.fromtimestamp(start * 60, BLR).replace(tzinfo=None)
                    s = svc.book_series(who, r.choice(names), Recurrence(first, timedelta(minutes=ln), 1, 3),
                                        SeriesMode.ALL_OR_NOTHING)
                    if s.booked:
                        mine.extend(s.booked)
                        bump("series")
                    else:
                        bump("clash")
                elif mine:
                    svc.cancel(mine.pop(r.randrange(len(mine))).id)
                    bump("cancelled")
            except ConflictError:
                bump("clash")

    def checker() -> None:
        passes = 0
        while not done.is_set():
            for s in list(svc.rooms.values()):
                with s.lock:
                    if s.overlaps_inside():
                        problems.append(f"overlap in {s.room.id}")
            passes += 1
        stats["passes"] = passes

    ts = [threading.Thread(target=user, args=(f"u{t}", t)) for t in range(threads)]
    chk = threading.Thread(target=checker)
    old = sys.getswitchinterval()
    sys.setswitchinterval(1e-5)                          # switch threads often, so a gap in the locking would show
    for t in ts:
        t.start()
    chk.start()
    go.wait()
    for t in ts:
        t.join()
    done.set()
    chk.join()
    sys.setswitchinterval(old)
    assert not problems, problems[0]
    active = 0
    for s in svc.rooms.values():
        for i, a in enumerate(s.items):
            for b in s.items[i + 1:]:
                assert not a.when.overlaps(b.when), f"two bookings overlap in {s.room.id}: {a.id} and {b.id}"
        active += len(s.items)
    confirmed = sum(1 for b in svc.bookings.values() if b.status is S.CONFIRMED)
    cancelled = sum(1 for b in svc.bookings.values() if b.status is S.CANCELLED)
    assert active == confirmed and cancelled == stats["cancelled"] and len(svc.bookings) == active + cancelled
    assert stats["ok"] > 0 and stats["clash"] > 0 and stats["series"] > 0
    print(f"threads: {threads} x {tries} requests on 4 rooms (book, book_best, 3-day series, cancel), "
          f"{stats['passes']} checker passes: {stats['ok']} single bookings, {stats['series']} series, "
          f"{stats['clash']} refused, {stats['cancelled']} cancelled; no two active bookings overlap in any room: OK")


def race_hotel() -> None:
    h = Hotel()
    h.add_type(RoomType("DELUXE", 20, 800000, PercentOver(10)))
    first = date(2026, 4, 1)
    ledger: dict[str, Stay] = {}
    ledger_lock = threading.Lock()
    go = threading.Barrier(16)

    def guest(seed: int) -> None:
        r = random.Random(seed)
        mine: list[Stay] = []
        go.wait()
        for _ in range(600):
            if r.randrange(4) == 0 and mine:
                s = mine.pop(r.randrange(len(mine)))
                h.cancel(s.id, first - timedelta(days=10))
                with ledger_lock:
                    del ledger[s.id]
                continue
            cin = first + timedelta(days=r.randrange(14))
            try:
                s = h.reserve("g", "DELUXE", cin, cin + timedelta(days=1 + r.randrange(3)))
            except RuntimeError:
                continue                                 # that week is full
            mine.append(s)
            with ledger_lock:
                ledger[s.id] = s

    ts = [threading.Thread(target=guest, args=(i,)) for i in range(16)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    t = h.types["DELUXE"]
    limit, full_nights = t.overbooking.limit(t.rooms), 0
    for i in range(17):
        d = first + timedelta(days=i)
        staying = sum(1 for s in ledger.values() if d in s.nights())
        assert t.sold_on(d) == staying <= limit, f"{d}: sold {t.sold_on(d)}, stays {staying}, limit {limit}"
        full_nights += staying == limit
    assert full_nights > 0
    print(f"threads: 16 x 600 hotel reservations and cancellations on 20 deluxe rooms (limit 22): every night sold = "
          f"stays that cover it, never above 22; {full_nights} nights full: OK")


SCHEMA = """CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY, room_id TEXT NOT NULL, starts INTEGER NOT NULL, ends INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1, CHECK (starts < ends))"""

CONDITIONAL_INSERT = """INSERT INTO bookings (room_id, starts, ends)
SELECT ?, ?, ? WHERE NOT EXISTS (
  SELECT 1 FROM bookings WHERE room_id = ? AND active AND starts < ? AND ? < ends)"""


def book_in_db(con: sqlite3.Connection, room: str, iv: Interval) -> bool:
    """One conditional insert inside BEGIN IMMEDIATE, which takes SQLite's single write lock first."""
    con.execute("BEGIN IMMEDIATE")
    try:
        cur = con.execute(CONDITIONAL_INSERT, (room, iv.start, iv.end, room, iv.end, iv.start))
        con.execute("COMMIT")
        return cur.rowcount == 1
    except BaseException:
        con.execute("ROLLBACK")
        raise


def race_database(tmp: str) -> None:
    path = os.path.join(tmp, "rooms.db")
    with sqlite3.connect(path) as con:
        con.execute(SCHEMA)
    wins = [0] * 8
    go = threading.Barrier(8)

    def worker(n: int) -> None:
        con = sqlite3.connect(path, timeout=30, isolation_level=None)   # one connection per thread
        r = random.Random(100 + n)
        go.wait()
        for _ in range(150):
            st = r.randrange(60) * 15
            if book_in_db(con, f"R{r.randrange(2)}", Interval(st, st + 15 * (1 + r.randrange(4)))):
                wins[n] += 1
            if r.randrange(3) == 0:
                con.execute("UPDATE bookings SET active = 0 WHERE id = (SELECT id FROM bookings WHERE active "
                            "ORDER BY random() LIMIT 1)")
        con.close()

    ts = [threading.Thread(target=worker, args=(i,)) for i in range(8)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    with sqlite3.connect(path) as con:
        bad = con.execute("""SELECT count(*) FROM bookings a JOIN bookings b
                             ON a.room_id = b.room_id AND a.id < b.id AND a.active AND b.active
                             AND a.starts < b.ends AND b.starts < a.ends""").fetchone()[0]
    assert bad == 0, f"{bad} overlapping pairs in the database"
    assert sum(wins) > 0
    print(f"database: 8 threads x 150 conditional inserts into sqlite3 (BEGIN IMMEDIATE): {sum(wins)} booked, "
          "no two active rows overlap in a room: OK")


def race_unsafe() -> None:
    """The bug, for contrast: "anything clash? then insert" as two steps. Printed, not asserted."""
    cal: dict[int, Interval] = {}
    doubled = [0]
    go = threading.Barrier(8)
    old = sys.getswitchinterval()
    sys.setswitchinterval(1e-6)                          # switch threads often, so the gap shows up in a short run

    def worker(seed: int) -> None:
        r = random.Random(seed)
        go.wait()
        for _ in range(4000):
            st = r.randrange(200) * 15
            iv = Interval(st, st + 60)
            clash = any(iv.overlaps(o) for o in list(cal.values()))      # step 1: check
            if not clash and cal.setdefault(st, iv) is iv:               # step 2: insert; someone may have booked in between
                if any(o is not iv and iv.overlaps(o) for o in list(cal.values())):
                    doubled[0] += 1
            if r.randrange(2) == 0:
                cal.pop(r.randrange(200) * 15, None)

    ts = [threading.Thread(target=worker, args=(i,)) for i in range(8)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    sys.setswitchinterval(old)
    print(f"for contrast, check then insert with no lock: {doubled[0]} bookings overlapped another one in this run "
          "(not asserted)")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    overlap_rule()
    flows()
    tables()
    hotel()
    race_meeting_rooms()
    race_hotel()
    with tempfile.TemporaryDirectory() as tmp:
        race_database(tmp)
    race_unsafe()
    print("room_booking: OK")
