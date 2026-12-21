"""Design a movie ticket booking system: shows, seat holds that expire, payment, refunds.

Mirrors code/24-movie-booking/MovieBooking.java and page 24 (Design a movie ticket booking system).
- Seat, Screen, Theatre, Movie   the catalogue: physical things that do not change per show
- Show, ShowSeat                 one seat for one show: AVAILABLE -> HELD -> BOOKED, and back
- Booking                        PENDING_PAYMENT -> CONFIRMED | EXPIRED | CANCELLED;
                                 CONFIRMED -> CANCELLED -> REFUNDED. A pending booking IS the hold.
- Payment, PaymentGateway        the gateway answers SUCCEEDED, DECLINED or UNKNOWN (timed out);
                                 a late success arrives later as a callback (a webhook)
- PricingStrategy                CategoryPricing by seat category, MorningDiscount by show time
- BookingService                 find_shows, seat_map, hold, pay, on_payment_succeeded,
                                 release, cancel, expire_due
Concurrency in the service: one threading.Lock per show. Every change to a show's seats and
bookings happens under it, so a multi-seat hold is all-or-nothing. The gateway call is made
outside the lock.
The other fixes, side by side, as SeatGuard classes on bare seats:
- ShowLockGuard, OrderedSeatLocks (a lock per seat, taken in seat-id order)
- OptimisticSeats: a version per seat; a claim writes only if the version is still the one read
- UniqueIndexGuard: a REAL partial unique index in sqlite3, one connection per thread
- UnsafeGuard: check, then set. Its double sales are printed, not asserted.
What differs in Python:
- There is no compare-and-set on an attribute. OptimisticSeats does what a database does for
  "UPDATE ... WHERE version = ?": the compare and the write happen together under a tiny lock,
  and nothing is held between the read and the write.
- sqlite3 is in the standard library, so the unique-constraint fix runs against a real
  database: CREATE UNIQUE INDEX ... WHERE active, and a duplicate key rolls back the insert.
- The GIL does not make "check, then set" one step: a thread can be switched out between them.
Money is whole paise in an int. Time is seconds from an injected clock, so no test sleeps.
"""
from __future__ import annotations

import itertools
import os
import random
import sqlite3
import tempfile
import threading
from dataclasses import dataclass, field
from enum import Enum
from typing import Callable, Protocol


# ================= the catalogue: physical things =================
class SeatCategory(Enum):
    REGULAR = "regular"
    PREMIUM = "premium"
    RECLINER = "recliner"


@dataclass(frozen=True)
class Seat:
    """A physical chair in a screen. The same object for every show on that screen."""
    id: str
    row: str
    number: int
    category: SeatCategory


@dataclass(frozen=True)
class Screen:
    id: str
    name: str
    seats: tuple[Seat, ...]


@dataclass(frozen=True)
class Theatre:
    id: str
    name: str
    city: str
    screens: tuple[Screen, ...]


@dataclass(frozen=True)
class Movie:
    id: str
    title: str
    minutes: int


def screen40(sid: str, name: str) -> Screen:
    """Rows A to E, seats 1 to 8: A-C regular, D premium, E recliners. 40 seats."""
    seats = []
    for r in "ABCDE":
        cat = SeatCategory.REGULAR if r <= "C" else SeatCategory.PREMIUM if r == "D" else SeatCategory.RECLINER
        seats += [Seat(f"{r}{n}", r, n, cat) for n in range(1, 9)]
    return Screen(sid, name, tuple(seats))


# ================= one show =================
class SeatStatus(Enum):
    AVAILABLE = "available"
    HELD = "held"
    BOOKED = "booked"


@dataclass
class ShowSeat:
    """One seat for one show. Changed only while holding the show's lock."""
    seat: Seat
    status: SeatStatus = SeatStatus.AVAILABLE
    booking_id: str | None = None


class Show:
    def __init__(self, sid: str, movie: Movie, theatre: Theatre, screen: Screen, starts_at: int):
        self.id, self.movie, self.theatre, self.screen, self.starts_at = sid, movie, theatre, screen, starts_at
        self.seats = {s.id: ShowSeat(s) for s in screen.seats}
        self.lock = threading.Lock()              # FIX 1: one lock per show


def hour_of(seconds: int) -> int:
    return seconds // 3600 % 24


# ================= pricing =================
class PricingStrategy(Protocol):
    def price(self, show: Show, seat: Seat) -> int: ...


@dataclass(frozen=True)
class CategoryPricing:
    paise: dict[SeatCategory, int]

    def price(self, show: Show, seat: Seat) -> int:
        return self.paise[seat.category]


@dataclass(frozen=True)
class MorningDiscount:
    """A decorator: shows that start before noon cost percent_off less."""
    inner: PricingStrategy
    percent_off: int

    def price(self, show: Show, seat: Seat) -> int:
        p = self.inner.price(show, seat)
        return p * (100 - self.percent_off) // 100 if hour_of(show.starts_at) < 12 else p


# ================= bookings =================
class BookingStatus(Enum):
    PENDING_PAYMENT = "pending payment"
    CONFIRMED = "confirmed"
    EXPIRED = "expired"
    CANCELLED = "cancelled"
    REFUNDED = "refunded"


B = BookingStatus
ALLOWED: dict[BookingStatus, set[BookingStatus]] = {
    B.PENDING_PAYMENT: {B.CONFIRMED, B.EXPIRED, B.CANCELLED},
    B.CONFIRMED: {B.CANCELLED},
    B.CANCELLED: {B.REFUNDED},
    B.EXPIRED: set(),
    B.REFUNDED: set(),
}


@dataclass(eq=False)
class Booking:
    """A pending booking is the hold: it names its seats and when the hold ends."""
    id: str
    user_id: str
    show: Show | None
    seat_ids: tuple[str, ...]
    amount: int
    expires_at: int
    status: BookingStatus = B.PENDING_PAYMENT
    payment_id: str | None = None

    def move(self, nxt: BookingStatus) -> None:
        if nxt not in ALLOWED[self.status]:
            raise RuntimeError(f"{self.id}: cannot go from {self.status.name} to {nxt.name}")
        self.status = nxt

    def live(self, now: int) -> bool:
        """Still held at time now? At exactly expires_at the hold has ended."""
        return self.status is B.PENDING_PAYMENT and now < self.expires_at


# ================= payments =================
class ChargeStatus(Enum):
    SUCCEEDED = "succeeded"
    DECLINED = "declined"
    UNKNOWN = "unknown"          # the gateway did not answer in time


@dataclass(frozen=True)
class Charge:
    status: ChargeStatus
    payment_id: str


class PaymentGateway(Protocol):
    def charge(self, idempotency_key: str, amount: int) -> Charge: ...
    def refund(self, payment_id: str, amount: int) -> None: ...


class PaymentStatus(Enum):
    CAPTURED = "captured"
    REFUNDED = "refunded"


@dataclass(frozen=True)
class Payment:
    id: str
    booking_id: str
    amount: int
    status: PaymentStatus


class FakeGateway:
    """A test double: decides each key's answer with a function; counts money in and out."""

    def __init__(self, decide: Callable[[str], ChargeStatus]):
        self.decide = decide
        self.by_key: dict[str, Charge] = {}
        self.amount_of: dict[str, int] = {}
        self.refunds: set[str] = set()
        self.charged = self.refunded = self.calls = 0
        self._ids = itertools.count(1)
        self._lock = threading.Lock()

    def charge(self, key: str, amount: int) -> Charge:
        with self._lock:
            self.calls += 1
            old = self.by_key.get(key)
            if old is not None:                   # a retry with the same key: the first charge, never a second
                return old
            st = self.decide(key)
            pid = f"P{next(self._ids)}"
            if st is not ChargeStatus.DECLINED:
                self.amount_of[pid] = amount
            if st is ChargeStatus.SUCCEEDED:
                self.charged += amount
            self.by_key[key] = c = Charge(st, pid)
            return c

    def complete_late(self, key: str) -> Charge:
        """The bank finally answers a charge that timed out: the money is taken now."""
        with self._lock:
            old = self.by_key[key]
            if old.status is not ChargeStatus.UNKNOWN:
                return old
            self.charged += self.amount_of[old.payment_id]
            self.by_key[key] = c = Charge(ChargeStatus.SUCCEEDED, old.payment_id)
            return c

    def refund(self, payment_id: str, amount: int) -> None:
        with self._lock:
            if payment_id in self.refunds:
                raise RuntimeError(f"refund twice: {payment_id}")
            if self.amount_of[payment_id] != amount:
                raise RuntimeError(f"refund amount differs: {payment_id}")
            self.refunds.add(payment_id)
            self.refunded += amount

    def kept(self) -> int:
        with self._lock:
            return self.charged - self.refunded


class Outcome(Enum):
    CONFIRMED = "confirmed"
    DECLINED = "declined"
    PENDING = "pending"
    EXPIRED_REFUNDED = "expired, refunded"
    REFUSED = "refused"


@dataclass(frozen=True)
class PayResult:
    outcome: Outcome
    message: str


class SeatsTakenError(Exception):
    def __init__(self, taken: list[str]):
        super().__init__(f"seats taken: {taken}")
        self.taken = taken


class _Answer:
    """The first answer for a key; later callers with the same key wait for it."""

    def __init__(self) -> None:
        self.done = threading.Event()
        self.result: PayResult | None = None
        self.error: BaseException | None = None

    def get(self) -> PayResult:
        self.done.wait()
        if self.error is not None:
            raise self.error
        return self.result


def rs(paise: int) -> str:
    return f"₹{paise // 100}" + ("" if paise % 100 == 0 else f".{paise % 100:02d}")


# ================= the service =================
class BookingService:
    HOLD_SECONDS = 10 * 60
    MAX_SEATS = 10

    def __init__(self, pricing: PricingStrategy, gateway: PaymentGateway, clock: Callable[[], int]):
        self.pricing, self.gateway, self.clock = pricing, gateway, clock
        self.shows: dict[str, Show] = {}
        self.bookings: dict[str, Booking] = {}
        self.payments: list[Payment] = []
        self._by_key: dict[str, _Answer] = {}        # idempotency keys
        self._by_payment: dict[str, _Answer] = {}    # each payment settled once
        self._books = threading.Lock()               # guards the maps above, never held for long
        self._ids = itertools.count(1)

    def add_show(self, s: Show) -> None:             # set-up, before any thread starts
        self.shows[s.id] = s

    # ---- browse ----
    def find_shows(self, city: str, movie_id: str) -> list[Show]:
        return sorted((s for s in self.shows.values() if s.theatre.city == city and s.movie.id == movie_id),
                      key=lambda s: s.starts_at)

    def seat_map(self, show_id: str) -> dict[str, SeatStatus]:
        sh = self.show(show_id)
        with sh.lock:
            self._expire_stale(sh, self.clock())     # lazy expiry: a stale hold reads as free
            return {k: v.status for k, v in sh.seats.items()}

    def price(self, show_id: str, seat_id: str) -> int:
        sh = self.show(show_id)
        return self.pricing.price(sh, sh.seats[seat_id].seat)

    # ---- hold: all seats or none ----
    def hold(self, user_id: str, show_id: str, seat_ids: list[str]) -> Booking:
        sh = self.show(show_id)
        if not 1 <= len(seat_ids) <= self.MAX_SEATS:
            raise ValueError(f"pick 1 to {self.MAX_SEATS} seats")
        if len(set(seat_ids)) != len(seat_ids):
            raise ValueError("a seat is listed twice")
        for sid in seat_ids:
            if sid not in sh.seats:
                raise ValueError(f"no seat {sid}")
        with sh.lock:
            now = self.clock()
            if now >= sh.starts_at:
                raise RuntimeError("the show has started")
            self._expire_stale(sh, now)
            taken = sorted(s for s in seat_ids if sh.seats[s].status is not SeatStatus.AVAILABLE)
            if taken:
                raise SeatsTakenError(taken)          # nothing has changed yet
            amount = sum(self.pricing.price(sh, sh.seats[s].seat) for s in seat_ids)
            with self._books:
                b = Booking(f"B{next(self._ids)}", user_id, sh, tuple(seat_ids), amount, now + self.HOLD_SECONDS)
                self.bookings[b.id] = b
            for s in seat_ids:
                sh.seats[s].status, sh.seats[s].booking_id = SeatStatus.HELD, b.id
            return b

    # ---- pay: the idempotency key makes a retried request return the first answer ----
    def pay(self, booking_id: str, key: str) -> PayResult:
        r = self._once(self._by_key, key, lambda: self._pay_once(booking_id, key))
        if r.outcome is Outcome.PENDING:              # not final: a retry asks the bank again
            with self._books:
                self._by_key.pop(key, None)
        return r

    def _pay_once(self, booking_id: str, key: str) -> PayResult:
        b = self.booking(booking_id)
        with b.show.lock:
            self._expire_if_due(b, self.clock())
            if b.status is not B.PENDING_PAYMENT:
                return PayResult(Outcome.REFUSED, f"booking {b.id} is {b.status.name}: nothing charged")
        c = self.gateway.charge(key, b.amount)        # a slow remote call: never under the show lock
        if c.status is ChargeStatus.DECLINED:
            return PayResult(Outcome.DECLINED, "declined: seats stay held until the hold ends")
        if c.status is ChargeStatus.UNKNOWN:
            return PayResult(Outcome.PENDING, "no answer from the bank yet")
        return self._settle(b, c.payment_id)

    def on_payment_succeeded(self, booking_id: str, payment_id: str) -> PayResult:
        """The gateway's callback for a charge that timed out and later succeeded."""
        return self._settle(self.booking(booking_id), payment_id)

    def _settle(self, b: Booking, payment_id: str) -> PayResult:
        """Money has arrived. Confirm if the hold is still live; otherwise give it back. Once per payment."""
        def work() -> PayResult:
            with b.show.lock:
                self._expire_if_due(b, self.clock())
                if b.status is B.PENDING_PAYMENT:
                    for s in b.seat_ids:
                        b.show.seats[s].status = SeatStatus.BOOKED
                    b.payment_id = payment_id
                    b.move(B.CONFIRMED)
                    self.payments.append(Payment(payment_id, b.id, b.amount, PaymentStatus.CAPTURED))
                    return PayResult(Outcome.CONFIRMED, f"confirmed {list(b.seat_ids)}")
            self.gateway.refund(payment_id, b.amount)  # the hold ended first: the seats may be someone else's
            self.payments.append(Payment(payment_id, b.id, b.amount, PaymentStatus.REFUNDED))
            return PayResult(Outcome.EXPIRED_REFUNDED, f"booking {b.id} is {b.status.name}: {rs(b.amount)} refunded")
        return self._once(self._by_payment, payment_id, work)

    # ---- the customer lets the seats go before paying ----
    def release(self, booking_id: str) -> bool:
        b = self.booking(booking_id)
        with b.show.lock:
            self._expire_if_due(b, self.clock())
            if b.status is not B.PENDING_PAYMENT:
                return False
            self._free(b)
            b.move(B.CANCELLED)
            return True

    # ---- cancel a confirmed booking before the show: seats back on sale, money back ----
    def cancel(self, booking_id: str) -> None:
        b = self.booking(booking_id)
        with b.show.lock:
            if b.status is not B.CONFIRMED:
                raise RuntimeError(f"{b.id} is {b.status.name}: only a confirmed booking can be cancelled")
            if self.clock() >= b.show.starts_at:
                raise RuntimeError("the show has started")
            self._free(b)
            b.move(B.CANCELLED)
        self.gateway.refund(b.payment_id, b.amount)    # outside the lock
        with b.show.lock:
            b.move(B.REFUNDED)
            self.payments.append(Payment(b.payment_id, b.id, b.amount, PaymentStatus.REFUNDED))

    # ---- expiry: lazily on every read and write of a show, and by a sweeper ----
    def expire_due(self) -> int:
        n, now = 0, self.clock()
        for sh in list(self.shows.values()):
            with sh.lock:
                n += self._expire_stale(sh, now)
        return n

    def _expire_stale(self, sh: Show, now: int) -> int:   # caller holds sh.lock
        held = {ss.booking_id for ss in sh.seats.values() if ss.status is SeatStatus.HELD}
        return sum(1 for bid in held if self._expire_if_due(self.bookings[bid], now))

    def _expire_if_due(self, b: Booking, now: int) -> bool:   # caller holds b.show.lock
        if b.status is not B.PENDING_PAYMENT or now < b.expires_at:
            return False
        self._free(b)
        b.move(B.EXPIRED)
        return True

    @staticmethod
    def _free(b: Booking) -> None:                       # caller holds b.show.lock
        for s in b.seat_ids:
            ss = b.show.seats[s]
            if ss.booking_id != b.id:
                raise RuntimeError(f"{s} is not held by {b.id}")
            ss.status, ss.booking_id = SeatStatus.AVAILABLE, None

    def _once(self, seen: dict[str, _Answer], key: str, work: Callable[[], PayResult]) -> PayResult:
        """Runs work once per key; a second caller with the same key waits for and returns the first answer."""
        with self._books:
            first = seen.get(key)
            if first is None:
                seen[key] = mine = _Answer()
        if first is not None:
            return first.get()
        try:
            mine.result = work()
        except BaseException as e:
            with self._books:
                seen.pop(key, None)
            mine.error = e
            raise
        finally:
            mine.done.set()
        return mine.result

    def show(self, sid: str) -> Show:
        if sid not in self.shows:
            raise ValueError(f"no show {sid}")
        return self.shows[sid]

    def booking(self, bid: str) -> Booking:
        with self._books:
            if bid not in self.bookings:
                raise ValueError(f"no booking {bid}")
            return self.bookings[bid]

    def check_invariants(self) -> None:
        """Every seat and booking agree: no seat sold twice, no partial hold."""
        with self._books:
            all_bookings = list(self.bookings.values())
        for sh in list(self.shows.values()):
            with sh.lock:
                for ss in sh.seats.values():
                    if ss.status is SeatStatus.AVAILABLE:
                        assert ss.booking_id is None, ss.seat.id
                        continue
                    b = self.bookings[ss.booking_id]
                    assert ss.seat.id in b.seat_ids
                    want = B.PENDING_PAYMENT if ss.status is SeatStatus.HELD else B.CONFIRMED
                    assert b.status is want, f"{ss.seat.id} is {ss.status.name} for {b.id} which is {b.status.name}"
                for b in all_bookings:
                    if b.show is not sh:
                        continue
                    live = b.status in (B.PENDING_PAYMENT, B.CONFIRMED)
                    for s in b.seat_ids:
                        assert live == (sh.seats[s].booking_id == b.id), f"{b.id} ({b.status.name}) and seat {s}"


# ================= the three fixes, side by side, on bare seats =================
class SeatGuard(Protocol):
    name: str
    def claim(self, seats: list[str], owner: str) -> bool: ...
    def free(self, seats: list[str], owner: str) -> None: ...
    def owner_of(self, seat: str) -> str | None: ...


SEATS40 = [s.id for s in screen40("x", "x").seats]


class ShowLockGuard:
    """FIX 1: one lock for the show. Check every seat, then take every seat."""
    name = "one lock per show"

    def __init__(self):
        self._owner: dict[str, str] = {}
        self._lock = threading.Lock()

    def claim(self, seats: list[str], who: str) -> bool:
        with self._lock:
            if any(s in self._owner for s in seats):
                return False
            for s in seats:
                self._owner[s] = who
            return True

    def free(self, seats: list[str], who: str) -> None:
        with self._lock:
            for s in seats:
                assert self._owner.pop(s) == who, s

    def owner_of(self, s: str) -> str | None:
        with self._lock:
            return self._owner.get(s)


class OrderedSeatLocks:
    """A lock per seat, always taken in seat-id order, so two holds cannot wait for each other in a circle."""
    name = "seat locks in id order"

    def __init__(self, all_seats: list[str]):
        self._locks = {s: threading.Lock() for s in all_seats}
        self._owner: dict[str, str] = {}

    def claim(self, seats: list[str], who: str) -> bool:
        order = sorted(seats)                         # the fixed order
        for s in order:
            self._locks[s].acquire()
        try:
            if any(s in self._owner for s in order):
                return False
            for s in order:
                self._owner[s] = who
            return True
        finally:
            for s in reversed(order):
                self._locks[s].release()

    def free(self, seats: list[str], who: str) -> None:
        for s in seats:
            with self._locks[s]:
                assert self._owner.pop(s) == who, s

    def owner_of(self, s: str) -> str | None:
        return self._owner.get(s)


class OptimisticSeats:
    """FIX 2: each seat is (owner, version); a claim writes only if the version is still the one it read."""
    name = "optimistic version"

    def __init__(self, all_seats: list[str]):
        self._cells = {s: (None, 0) for s in all_seats}
        self._cas = threading.Lock()                 # makes compare-and-write one step, like UPDATE ... WHERE version = ?
        self.conflicts = 0

    def _compare_and_set(self, s: str, seen: tuple, new: tuple) -> bool:
        with self._cas:
            if self._cells[s] != seen:
                return False
            self._cells[s] = new
            return True

    def claim(self, seats: list[str], who: str) -> bool:
        won: list[str] = []
        for s in sorted(seats):
            while True:
                seen = self._cells[s]                 # read owner and version, no lock held
                if seen[0] is not None:
                    self.free(won, who)               # taken: give back what we won
                    return False
                if self._compare_and_set(s, seen, (who, seen[1] + 1)):
                    won.append(s)
                    break
                self.conflicts += 1                   # someone wrote first: read again
        return True

    def free(self, seats: list[str], who: str) -> None:
        for s in seats:
            seen = self._cells[s]
            if seen[0] != who or not self._compare_and_set(s, seen, (None, seen[1] + 1)):
                raise RuntimeError(f"{s} is not held by {who}")

    def owner_of(self, s: str) -> str | None:
        return self._cells[s][0]

    def version(self, s: str) -> int:
        return self._cells[s][1]


class UniqueIndexGuard:
    """FIX 3, for real: a partial unique index in sqlite3. A claim inserts one row per seat in one
    transaction; a duplicate key rolls the whole transaction back."""
    name = "unique constraint (sqlite3)"

    def __init__(self, path: str):
        self.path = path
        self._local = threading.local()
        db = self._db()
        db.executescript("""
            CREATE TABLE booking_seats (seat_no TEXT NOT NULL, owner TEXT NOT NULL, active INTEGER NOT NULL);
            CREATE UNIQUE INDEX one_active_booking_per_seat ON booking_seats (seat_no) WHERE active = 1;
        """)

    def _db(self) -> sqlite3.Connection:
        db = getattr(self._local, "db", None)
        if db is None:                                # one connection per thread
            db = sqlite3.connect(self.path, timeout=30, isolation_level=None)
            db.execute("PRAGMA journal_mode=WAL")
            db.execute("PRAGMA synchronous=OFF")
            self._local.db = db
        return db

    def claim(self, seats: list[str], who: str) -> bool:
        db = self._db()
        db.execute("BEGIN IMMEDIATE")
        try:
            db.executemany("INSERT INTO booking_seats VALUES (?, ?, 1)", [(s, who) for s in sorted(seats)])
        except sqlite3.IntegrityError:                # UNIQUE constraint failed: booking_seats.seat_no
            db.execute("ROLLBACK")                    # every row of this transaction goes
            return False
        db.execute("COMMIT")
        return True

    def free(self, seats: list[str], who: str) -> None:
        db = self._db()
        db.execute("BEGIN IMMEDIATE")
        n = db.executemany("UPDATE booking_seats SET active = 0 WHERE seat_no = ? AND owner = ? AND active = 1",
                           [(s, who) for s in seats]).rowcount
        db.execute("COMMIT")
        assert n == len(seats), (seats, who)

    def owner_of(self, s: str) -> str | None:
        row = self._db().execute("SELECT owner FROM booking_seats WHERE seat_no = ? AND active = 1", (s,)).fetchone()
        return row[0] if row else None


class UnsafeGuard:
    """The bug: check every seat, then take every seat, with nothing to stop another thread in between."""
    name = "no protection"

    def __init__(self):
        self._owner: dict[str, str] = {}

    def claim(self, seats: list[str], who: str) -> bool:
        if any(s in self._owner for s in seats):      # check
            return False
        threading.Event().wait(0.00001)               # another thread can run here
        for s in seats:
            self._owner[s] = who                      # act: may overwrite a rival
        return True

    def free(self, seats: list[str], who: str) -> None:
        for s in seats:
            if self._owner.get(s) == who:
                del self._owner[s]

    def owner_of(self, s: str) -> str | None:
        return self._owner.get(s)


# ================= demo =================
DAY = 24 * 3600


def at(day: int, hour: int, minute: int) -> int:
    return day * DAY + hour * 3600 + minute * 60


class TestClock:
    def __init__(self, start: int):
        self.now = start
        self._lock = threading.Lock()

    def __call__(self) -> int:
        return self.now

    def advance(self, seconds: int) -> None:
        with self._lock:                              # += is read-modify-write: not atomic under the GIL
            self.now += seconds


FILM = Movie("m1", "The Long Night", 150)
PRICES = MorningDiscount(CategoryPricing({SeatCategory.REGULAR: 20000, SeatCategory.PREMIUM: 30000,
                                          SeatCategory.RECLINER: 50000}), 20)


def make_service(clock: TestClock, gw: FakeGateway) -> BookingService:
    audi1, audi2 = screen40("S1", "Audi 1"), screen40("S2", "Audi 2")
    blr = Theatre("T1", "Central Cinemas", "Bengaluru", (audi1, audi2))
    pune = Theatre("T2", "River Mall", "Pune", (screen40("S3", "Screen 1"),))
    svc = BookingService(PRICES, gw, clock)
    svc.add_show(Show("SH1", FILM, blr, audi1, at(0, 18, 0)))
    svc.add_show(Show("SH2", FILM, blr, audi2, at(1, 10, 0)))
    svc.add_show(Show("SH3", FILM, pune, pune.screens[0], at(0, 19, 0)))
    return svc


def by_key_name(key: str) -> ChargeStatus:
    if "decline" in key:
        return ChargeStatus.DECLINED
    return ChargeStatus.UNKNOWN if "timeout" in key else ChargeStatus.SUCCEEDED


def flows() -> None:
    clock = TestClock(at(0, 15, 0))
    gw = FakeGateway(by_key_name)
    svc = make_service(clock, gw)

    # browse, and prices by category and by time of day
    assert [s.id for s in svc.find_shows("Bengaluru", "m1")] == ["SH1", "SH2"]
    assert (svc.price("SH1", "A1"), svc.price("SH1", "D4"), svc.price("SH1", "E1")) == (20000, 30000, 50000)
    assert (svc.price("SH2", "A1"), svc.price("SH2", "D4")) == (16000, 24000), "a 10:00 show is 20% off"

    # hold -> pay -> confirmed; the same key again charges nothing more
    asha = svc.hold("asha", "SH1", ["D4", "D5"])
    assert asha.amount == 60000 and asha.expires_at == at(0, 15, 10)
    assert svc.seat_map("SH1")["D4"] is SeatStatus.HELD
    r = svc.pay(asha.id, "k-asha-1")
    assert r.outcome is Outcome.CONFIRMED and asha.status is B.CONFIRMED
    assert svc.pay(asha.id, "k-asha-1") == r and gw.calls == 1 and gw.kept() == 60000, "a retry with the same key"
    assert svc.seat_map("SH1")["D5"] is SeatStatus.BOOKED

    # overlap: all or nothing
    try:
        svc.hold("ravi", "SH1", ["D6", "D5"])
        raise AssertionError("D5 is taken")
    except SeatsTakenError as e:
        assert e.taken == ["D5"]
    assert svc.seat_map("SH1")["D6"] is SeatStatus.AVAILABLE, "a refused hold leaves no seat held"
    print("flows: browse 2 shows, prices ₹200/₹300/₹500 (₹160 at 10:00), hold D4 D5, pay ₹600, retry same key, "
          "overlap D5 refused and D6 untouched: OK")

    # the hold expires: the seats go back, and a late press of Pay charges nothing
    ravi = svc.hold("ravi", "SH1", ["E1", "E2"])
    clock.advance(10 * 60 - 1)
    assert ravi.live(clock()) and svc.seat_map("SH1")["E1"] is SeatStatus.HELD, "one second before the end"
    clock.advance(1)
    assert svc.seat_map("SH1")["E1"] is SeatStatus.AVAILABLE and ravi.status is B.EXPIRED, "at expires_at the hold has ended"
    meera = svc.hold("meera", "SH1", ["E1"])
    calls = gw.calls
    assert svc.pay(ravi.id, "k-ravi-1").outcome is Outcome.REFUSED and gw.calls == calls, "no charge after expiry"
    assert meera.status is B.PENDING_PAYMENT

    # declined, then another card
    dev = svc.hold("dev", "SH1", ["A1"])
    assert svc.pay(dev.id, "k-dev-decline").outcome is Outcome.DECLINED
    assert dev.status is B.PENDING_PAYMENT and svc.seat_map("SH1")["A1"] is SeatStatus.HELD
    assert svc.pay(dev.id, "k-dev-2").outcome is Outcome.CONFIRMED
    print("expiry and declines: live at 15:09:59, gone at 15:10:00, E1 sold again, late Pay refused with no charge; "
          "declined card keeps the hold, second card confirms: OK")

    # the bank times out, answers after the hold has ended: refund
    kim = svc.hold("kim", "SH1", ["B1", "B2"])
    assert svc.pay(kim.id, "k-kim-timeout").outcome is Outcome.PENDING
    clock.advance(10 * 60)
    assert svc.expire_due() >= 1 and kim.status is B.EXPIRED        # the sweeper
    before = gw.refunded
    late = gw.complete_late("k-kim-timeout")
    lr = svc.on_payment_succeeded(kim.id, late.payment_id)
    assert lr.outcome is Outcome.EXPIRED_REFUNDED and gw.refunded - before == 40000
    assert svc.on_payment_succeeded(kim.id, late.payment_id) == lr, "a repeated webhook refunds once"
    assert svc.seat_map("SH1")["B1"] is SeatStatus.AVAILABLE

    # the bank times out, answers in time: confirmed; a retry with the same key finds the answer
    lea = svc.hold("lea", "SH1", ["C3"])
    assert svc.pay(lea.id, "k-lea-timeout").outcome is Outcome.PENDING
    gw.complete_late("k-lea-timeout")
    assert svc.pay(lea.id, "k-lea-timeout").outcome is Outcome.CONFIRMED and lea.status is B.CONFIRMED
    print("timeouts: answer after expiry -> EXPIRED and ₹400 refunded once; answer in time -> CONFIRMED "
          "by retrying the same key: OK")

    # release, cancel and refund, and moves the table refuses
    sam = svc.hold("sam", "SH1", ["C7", "C8"])
    assert svc.release(sam.id) and sam.status is B.CANCELLED and svc.seat_map("SH1")["C7"] is SeatStatus.AVAILABLE
    assert not svc.release(sam.id)
    kept = gw.kept()
    svc.cancel(asha.id)
    assert asha.status is B.REFUNDED and gw.kept() == kept - 60000 and svc.seat_map("SH1")["D4"] is SeatStatus.AVAILABLE
    try:
        svc.cancel(asha.id)
        raise AssertionError("second cancel")
    except RuntimeError as e:
        assert "REFUNDED" in str(e)
    try:
        ravi.move(B.CONFIRMED)
        raise AssertionError("expired -> confirmed")
    except RuntimeError as e:
        assert "EXPIRED to CONFIRMED" in str(e)
    for bad in ([], ["A9"], ["A2", "A2"], list(svc.show("SH1").seats)[:11]):
        try:
            svc.hold("x", "SH1", bad)
            raise AssertionError(bad)
        except ValueError:
            pass
    clock.now = at(0, 18, 0)
    try:
        svc.hold("x", "SH1", ["A5"])
        raise AssertionError("after the start")
    except RuntimeError as e:
        assert "started" in str(e)
    svc.check_invariants()
    print("release, cancel ₹600 refunded, second cancel refused, EXPIRED -> CONFIRMED refused, bad seat lists "
          "refused, no hold after the start: OK")


def tables() -> None:
    legal = 0
    for a in BookingStatus:
        for b in BookingStatus:
            x = Booking("t", "u", None, (), 0, 0, status=a)
            try:
                x.move(b)
                ok = True
            except RuntimeError:
                ok = False
            assert ok == (b in ALLOWED[a])
            legal += ok
    assert legal == 5
    print("booking table: 25 pairs checked, 5 legal moves: OK")


def optimistic_detail(tmp: str) -> None:
    g = OptimisticSeats(SEATS40)
    assert g.claim(["A4", "A5"], "you") and g.version("A4") == 1
    assert not g.claim(["A3", "A4"], "bot"), "A4 is taken"
    assert g.owner_of("A3") is None and g.version("A3") == 2, "A3 was won, then given back: version 0 -> 1 -> 2"
    g.free(["A4", "A5"], "you")
    assert g.claim(["A3", "A4"], "bot")
    u = UniqueIndexGuard(os.path.join(tmp, "detail.db"))
    assert u.claim(["A4", "A5"], "you") and not u.claim(["A3", "A4"], "bot") and u.owner_of("A3") is None
    print("optimistic and unique index: bot's A3 is undone when A4 fails (A3 version 2), and the rolled-back "
          "insert leaves no row: OK")


# ================= real threads: many users, the same seats =================
def run_threads(bodies: list[Callable[[], None]]) -> None:
    """Start every body on its own thread at once; re-raise the first failure (a broken assert included)."""
    failure: list[BaseException] = []
    start = threading.Barrier(len(bodies))

    def wrap(body: Callable[[], None]) -> Callable[[], None]:
        def go() -> None:
            try:
                start.wait()
                body()
            except BaseException as e:            # noqa: BLE001 - handed to the main thread
                failure.append(e)
        return go

    ts = [threading.Thread(target=wrap(b)) for b in bodies]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    if failure:
        raise failure[0]


def race_service() -> None:
    clock = TestClock(at(0, 9, 0))
    gw = FakeGateway(by_key_name)
    svc = make_service(clock, gw)
    audi = screen40("S9", "Audi 9")
    svc.add_show(Show("RACE", FILM, Theatre("T9", "Race Cinema", "Bengaluru", (audi,)), audi, at(400, 18, 0)))
    users, rounds = 12, 300
    sold: dict[str, str] = {}                        # the test's own ledger: seat -> confirmed booking
    ledger = threading.Lock()
    stats = {"twice": 0, "confirmed": 0, "refused": 0, "late": 0, "checks": 0}
    done = threading.Event()

    def sweeper() -> None:
        while not done.is_set():
            clock.advance(10)
            svc.expire_due()
            svc.check_invariants()                   # during the race: every live booking owns all its seats
            stats["checks"] += 1

    def user(name: str) -> Callable[[], None]:
        def go() -> None:
            rnd = random.Random()
            for i in range(rounds):
                row, frm, n = rnd.choice("ABCDE"), rnd.randint(1, 8), rnd.randint(1, 4)
                want = [f"{row}{c}" for c in range(frm, min(frm + n, 9))]
                try:
                    b = svc.hold(name, "RACE", want)
                except SeatsTakenError:
                    with ledger:
                        stats["refused"] += 1
                    continue
                act = rnd.randrange(10)
                key = f"{name}-{i}" + ("-decline" if act == 0 else "-timeout" if act == 1 else "")
                if act >= 8:
                    svc.release(b.id)
                    continue
                r = svc.pay(b.id, key)
                if r.outcome is Outcome.DECLINED:
                    continue                             # walks away: the hold will expire
                if r.outcome is Outcome.PENDING:         # the bank answers late, maybe after expiry
                    if rnd.random() < 0.5:
                        clock.advance(BookingService.HOLD_SECONDS)
                    r = svc.on_payment_succeeded(b.id, gw.complete_late(key).payment_id)
                with ledger:
                    if r.outcome is Outcome.EXPIRED_REFUNDED:
                        stats["late"] += 1
                    if r.outcome is Outcome.CONFIRMED:
                        stats["confirmed"] += 1
                        for s in b.seat_ids:
                            if sold.setdefault(s, b.id) != b.id:
                                stats["twice"] += 1
                if r.outcome is Outcome.CONFIRMED and rnd.randrange(20) > 0:   # cancel most, so the fight goes on
                    with ledger:
                        for s in b.seat_ids:
                            if sold.get(s) == b.id:
                                del sold[s]
                    svc.cancel(b.id)
        return go

    sw = threading.Thread(target=sweeper)
    sw.start()
    try:
        run_threads([user(f"u{k}") for k in range(users)])
    finally:
        done.set()
        sw.join()
    svc.check_invariants()
    confirmed = [b for b in svc.bookings.values() if b.status is B.CONFIRMED]
    booked = sum(1 for v in svc.seat_map("RACE").values() if v is SeatStatus.BOOKED)
    assert stats["twice"] == 0, f"{stats['twice']} seats sold twice"
    assert booked == sum(len(b.seat_ids) for b in confirmed) == len(sold)
    assert gw.kept() == sum(b.amount for b in confirmed), "money kept equals the confirmed bookings"
    assert stats["refused"] > 0 and stats["confirmed"] > 0 and stats["checks"] > 0
    print(f"threads: {users} users x {rounds} tries on 40 seats, a sweeper checking as it goes: {stats['confirmed']} "
          f"confirmed, {stats['refused']} holds refused, {stats['late']} late payments refunded; no seat sold twice, "
          f"no partial hold, money kept = confirmed bookings: OK")


def race_guard(g: SeatGuard, threads: int, rounds: int) -> tuple[int, int, int]:
    ledger: dict[str, str] = {}
    lk = threading.Lock()
    res = {"wins": 0, "twice": 0, "leaks": 0}

    def body(me: int) -> Callable[[], None]:
        def go() -> None:
            rnd = random.Random()
            held: list[tuple[list[str], str]] = []
            for i in range(rounds):
                who = f"t{me}-{i}"
                row, frm, n = rnd.choice("ABCDE"), rnd.randint(1, 8), rnd.randint(1, 4)
                want = [f"{row}{c}" for c in range(frm, min(frm + n, 9))]
                if rnd.random() < 0.5:
                    want.reverse()                       # users list seats in any order
                if g.claim(want, who):
                    with lk:
                        res["wins"] += 1
                        for s in want:
                            if ledger.setdefault(s, who) != who:
                                res["twice"] += 1
                    held.append((want, who))
                else:
                    leaked = sum(1 for s in want if g.owner_of(s) == who)   # partial hold left behind
                    if leaked:
                        with lk:
                            res["leaks"] += leaked
                if held and rnd.random() < 2 / 3:
                    seats, o = held.pop(rnd.randrange(len(held)))
                    with lk:
                        for s in seats:
                            if ledger.get(s) == o:
                                del ledger[s]
                    g.free(seats, o)
        return go

    run_threads([body(t) for t in range(threads)])
    for s, o in ledger.items():
        if g.owner_of(s) != o:
            res["twice"] += 1                            # the guard lost a sale
    return res["wins"], res["twice"], res["leaks"]


def race_guards(tmp: str) -> None:
    parts = []
    for g, rounds in ((ShowLockGuard(), 3000), (OrderedSeatLocks(SEATS40), 3000), (OptimisticSeats(SEATS40), 3000),
                      (UniqueIndexGuard(os.path.join(tmp, "race.db")), 300)):
        wins, twice, leaks = race_guard(g, 8, rounds)
        assert twice == 0, f"{g.name}: {twice} seats sold twice"
        assert leaks == 0, f"{g.name}: {leaks} seats left from refused claims"
        assert wins > 0
        parts.append(f"{g.name} {wins} won")
    print("threads: 8 threads per fix: " + "; ".join(parts) + "; none sold twice, no partial claims: OK")
    _, twice, _ = race_guard(UnsafeGuard(), 8, 3000)
    print(f"for contrast, no protection: {twice} seats sold twice in this run (not asserted)")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    flows()
    tables()
    with tempfile.TemporaryDirectory() as tmp:
        optimistic_detail(tmp)
        race_service()
        race_guards(tmp)
    print("movie_booking: OK")
