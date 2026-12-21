"""Classes to tables with real DDL: keys, foreign keys, CHECK, a partial unique index,
a version column and the three inheritance mappings.

Mirrors code/13-classes-to-tables/BookingStore.java and page 13 (From classes to tables,
APIs and services). The Java file needs an in-memory stand-in for the database; here the
standard library's sqlite3 runs the real statements:
1. Mapping: a Booking aggregate (entity + Money value object + enum + seat lines) is saved as
   one bookings row and n booking_seats rows and loaded back equal; the status is stored by name.
2. Constraints: CHECK refuses an unknown status, a FOREIGN KEY an unknown customer, UNIQUE a
   reused idempotency key, and a composite foreign key a seat line copied with the wrong show.
3. Optimistic locking: UPDATE ... SET version = version + 1 WHERE id = ? AND version = ?
   changes 0 rows for the second writer; a retry re-reads and wins.
4. The partial unique index one_active_booking_per_seat: 20 threads with their own connections
   all check "is F9 free?" before any inserts. Without the index 20 rows are saved; with it, 1.
5. Inheritance: the same payments stored as single table, joined and table per class, and the
   same polymorphic query ("all payments of booking B-1") written for each.
What differs from PostgreSQL:
- SQLite has no uuid, numeric(10,2), timestamptz, range types or EXCLUDE constraints. Money is
  stored in paise as an integer; the "no two shows overlap on a screen" rule is a trigger here.
  A trigger is only safe because SQLite lets one writer in at a time; in PostgreSQL use the
  EXCLUDE USING gist constraint shown on the page, which is safe under concurrency.
- Foreign keys are off by default in SQLite: PRAGMA foreign_keys = ON on every connection.
"""
from __future__ import annotations

import os
import sqlite3
import tempfile
import threading
import uuid
from dataclasses import dataclass
from enum import Enum

SCHEMA = """
CREATE TABLE customers (
  id    TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name  TEXT NOT NULL
);
CREATE TABLE screens (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE shows (
  id          INTEGER PRIMARY KEY,
  screen_id   INTEGER NOT NULL REFERENCES screens (id),
  starts_at   TEXT NOT NULL,
  ends_at     TEXT NOT NULL,
  price_paise INTEGER NOT NULL CHECK (price_paise >= 0),
  CHECK (ends_at > starts_at)
);
CREATE TRIGGER no_overlapping_shows BEFORE INSERT ON shows
WHEN EXISTS (SELECT 1 FROM shows s WHERE s.screen_id = NEW.screen_id
             AND s.starts_at < NEW.ends_at AND NEW.starts_at < s.ends_at)
BEGIN SELECT RAISE(ABORT, 'shows overlap on this screen'); END;
CREATE TABLE bookings (
  id              TEXT PRIMARY KEY,
  customer_id     TEXT NOT NULL REFERENCES customers (id),
  show_id         INTEGER NOT NULL REFERENCES shows (id),
  status          TEXT NOT NULL CHECK (status IN ('HELD', 'CONFIRMED', 'CANCELLED')),
  total_paise     INTEGER NOT NULL CHECK (total_paise >= 0),
  total_currency  TEXT NOT NULL CHECK (length(total_currency) = 3),
  idempotency_key TEXT UNIQUE,
  version         INTEGER NOT NULL DEFAULT 0,
  UNIQUE (id, show_id)
);
CREATE TABLE booking_seats (
  booking_id  TEXT NOT NULL,
  show_id     INTEGER NOT NULL,
  seat_no     TEXT NOT NULL,
  price_paise INTEGER NOT NULL,
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  PRIMARY KEY (booking_id, seat_no),
  FOREIGN KEY (booking_id, show_id) REFERENCES bookings (id, show_id)
);
"""
SEAT_INDEX = ("CREATE UNIQUE INDEX one_active_booking_per_seat "
              "ON booking_seats (show_id, seat_no) WHERE active = 1")


class Status(Enum):
    HELD = "HELD"
    CONFIRMED = "CONFIRMED"
    CANCELLED = "CANCELLED"


@dataclass(frozen=True)
class Money:
    paise: int
    currency: str

    def __post_init__(self) -> None:
        if self.paise < 0:
            raise ValueError("money cannot be negative")
        if len(self.currency) != 3 or not self.currency.isupper():
            raise ValueError("currency like INR")


@dataclass(frozen=True)
class BookingSeat:  # the association class Booking-Seat: a line with its own price
    seat_no: str
    price: Money


@dataclass
class Booking:  # the aggregate root; Customer and Show are referenced by id only
    id: str
    customer_id: str
    show_id: int
    seats: tuple[BookingSeat, ...]
    status: Status = Status.HELD
    version: int = 0
    idempotency_key: str | None = None

    def total(self) -> Money:
        return Money(sum(s.price.paise for s in self.seats), self.seats[0].price.currency)

    def confirm(self) -> None:
        if self.status is not Status.HELD:
            raise ValueError(f"only a HELD booking can be confirmed, not {self.status.name}")
        self.status = Status.CONFIRMED

    def cancel(self) -> None:
        if self.status is Status.CANCELLED:
            raise ValueError("already cancelled")
        self.status = Status.CANCELLED


class OptimisticConflict(Exception):
    pass


def connect(path: str = ":memory:", seat_index: bool = True, create: bool = True) -> sqlite3.Connection:
    db = sqlite3.connect(path, timeout=30, isolation_level=None, check_same_thread=False)
    db.execute("PRAGMA foreign_keys = ON")
    if create:
        db.executescript(SCHEMA)
        if seat_index:
            db.execute(SEAT_INDEX)
    return db


class BookingRepository:
    """One repository per aggregate root: it writes and reads the root and its lines together."""

    def __init__(self, db: sqlite3.Connection) -> None:
        self.db = db

    def insert(self, b: Booking) -> None:
        t = b.total()
        with self.db:  # one transaction: all rows or none
            self.db.execute("BEGIN")
            self.db.execute(
                "INSERT INTO bookings (id, customer_id, show_id, status, total_paise, total_currency,"
                " idempotency_key, version) VALUES (?, ?, ?, ?, ?, ?, ?, 0)",
                (b.id, b.customer_id, b.show_id, b.status.value, t.paise, t.currency, b.idempotency_key))
            self.db.executemany(
                "INSERT INTO booking_seats (booking_id, show_id, seat_no, price_paise, active)"
                " VALUES (?, ?, ?, ?, 1)",
                [(b.id, b.show_id, s.seat_no, s.price.paise) for s in b.seats])

    def find(self, booking_id: str) -> Booking | None:
        row = self.db.execute(
            "SELECT id, customer_id, show_id, status, total_currency, version, idempotency_key"
            " FROM bookings WHERE id = ?", (booking_id,)).fetchone()
        if row is None:
            return None
        lines = self.db.execute(
            "SELECT seat_no, price_paise FROM booking_seats WHERE booking_id = ? ORDER BY rowid",
            (booking_id,)).fetchall()
        seats = tuple(BookingSeat(no, Money(p, row[4])) for no, p in lines)
        return Booking(row[0], row[1], row[2], seats, Status(row[3]), row[5], row[6])  # by name

    def update(self, b: Booking) -> None:
        """What JPA does for a @Version field: the WHERE checks the version read at load time."""
        with self.db:
            self.db.execute("BEGIN")
            cur = self.db.execute(
                "UPDATE bookings SET status = ?, version = version + 1 WHERE id = ? AND version = ?",
                (b.status.value, b.id, b.version))
            if cur.rowcount == 0:
                raise OptimisticConflict(f"booking {b.id} is no longer at version {b.version}")
            self.db.execute("UPDATE booking_seats SET active = ? WHERE booking_id = ?",
                            (0 if b.status is Status.CANCELLED else 1, b.id))
        b.version += 1


def cancel_with_retry(repo: BookingRepository, booking_id: str, attempts: int = 3) -> tuple[Booking, int]:
    conflicts = 0
    for attempt in range(1, attempts + 1):
        b = repo.find(booking_id)  # a fresh read on every attempt
        assert b is not None
        b.cancel()                 # the rule is checked again on fresh data
        try:
            repo.update(b)
            return b, conflicts
        except OptimisticConflict:
            conflicts += 1
            if attempt == attempts:
                raise
    raise AssertionError("unreachable")


def new_booking(customer: str, show: int, *seats: str, key: str | None = None) -> Booking:
    return Booking(str(uuid.uuid4()), customer, show,
                   tuple(BookingSeat(s, Money(25000, "INR")) for s in seats), idempotency_key=key)


def seed(db: sqlite3.Connection) -> None:
    db.execute("INSERT INTO customers VALUES ('asha', 'asha@example.com', 'Asha'),"
               " ('ravi', 'ravi@example.com', 'Ravi')")
    db.execute("INSERT INTO screens VALUES (1, 'Screen 1')")
    db.execute("INSERT INTO shows VALUES (7, 1, '2026-12-24T18:00', '2026-12-24T21:00', 25000)")


def race(seat_index: bool, threads: int = 20) -> int:
    """Every thread checks 'is F9 free?' before any thread inserts: the worst timing, forced."""
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "race.db")
        setup = connect(path, seat_index)
        seed(setup)
        barrier = threading.Barrier(threads)
        saved, refused = [], []

        def worker() -> None:
            db = connect(path, create=False)
            repo = BookingRepository(db)
            free = db.execute("SELECT count(*) FROM booking_seats WHERE show_id = 7"
                              " AND seat_no = 'F9' AND active = 1").fetchone()[0] == 0   # check ...
            barrier.wait()                                                               # ... all checked ...
            if not free:
                return
            try:
                repo.insert(new_booking("asha", 7, "F9"))                                # ... then act
                saved.append(1)
            except sqlite3.IntegrityError as e:
                assert "UNIQUE" in str(e)
                refused.append(1)
            finally:
                db.close()

        ts = [threading.Thread(target=worker) for _ in range(threads)]
        for t in ts:
            t.start()
        for t in ts:
            t.join()
        rows = setup.execute("SELECT count(*) FROM booking_seats WHERE seat_no = 'F9' AND active = 1").fetchone()[0]
        setup.close()
        assert len(saved) + len(refused) == threads and rows == len(saved)
        return len(saved)


# ---------- inheritance: one class hierarchy, three table layouts ----------
SINGLE = """
CREATE TABLE payments (
  id TEXT PRIMARY KEY, booking_id TEXT NOT NULL, type TEXT NOT NULL CHECK (type IN ('CARD', 'UPI')),
  amount_paise INTEGER NOT NULL, card_last4 TEXT, upi_vpa TEXT,
  CHECK ((type = 'CARD') = (card_last4 IS NOT NULL)),
  CHECK ((type = 'UPI') = (upi_vpa IS NOT NULL))
);"""
JOINED = """
CREATE TABLE payments (id TEXT PRIMARY KEY, booking_id TEXT NOT NULL, amount_paise INTEGER NOT NULL);
CREATE TABLE card_payments (payment_id TEXT PRIMARY KEY REFERENCES payments (id), card_last4 TEXT NOT NULL);
CREATE TABLE upi_payments (payment_id TEXT PRIMARY KEY REFERENCES payments (id), upi_vpa TEXT NOT NULL);"""
PER_CLASS = """
CREATE TABLE card_payments (id TEXT PRIMARY KEY, booking_id TEXT NOT NULL, amount_paise INTEGER NOT NULL, card_last4 TEXT NOT NULL);
CREATE TABLE upi_payments (id TEXT PRIMARY KEY, booking_id TEXT NOT NULL, amount_paise INTEGER NOT NULL, upi_vpa TEXT NOT NULL);"""

QUERIES = {
    "single": "SELECT id, type, amount_paise FROM payments WHERE booking_id = ? ORDER BY id",
    "joined": ("SELECT p.id, CASE WHEN c.payment_id IS NOT NULL THEN 'CARD' ELSE 'UPI' END, p.amount_paise"
               " FROM payments p LEFT JOIN card_payments c ON c.payment_id = p.id"
               " LEFT JOIN upi_payments u ON u.payment_id = p.id WHERE p.booking_id = ? ORDER BY p.id"),
    "per_class": ("SELECT id, 'CARD', amount_paise FROM card_payments WHERE booking_id = ?"
                  " UNION ALL SELECT id, 'UPI', amount_paise FROM upi_payments WHERE booking_id = ? ORDER BY 1"),
}


def inheritance_demo() -> dict[str, list[tuple]]:
    out = {}
    for name, ddl in (("single", SINGLE), ("joined", JOINED), ("per_class", PER_CLASS)):
        db = sqlite3.connect(":memory:")
        db.execute("PRAGMA foreign_keys = ON")
        db.executescript(ddl)
        if name == "single":
            db.execute("INSERT INTO payments VALUES ('P1', 'B-1', 'CARD', 30000, '4242', NULL)")
            db.execute("INSERT INTO payments VALUES ('P2', 'B-1', 'UPI', 20000, NULL, 'asha@upi')")
            try:  # a card payment without its card number is refused by the CHECK
                db.execute("INSERT INTO payments VALUES ('P3', 'B-1', 'CARD', 100, NULL, NULL)")
                raise AssertionError("CHECK should refuse")
            except sqlite3.IntegrityError:
                pass
        elif name == "joined":
            db.execute("INSERT INTO payments VALUES ('P1', 'B-1', 30000)")
            db.execute("INSERT INTO card_payments VALUES ('P1', '4242')")
            db.execute("INSERT INTO payments VALUES ('P2', 'B-1', 20000)")
            db.execute("INSERT INTO upi_payments VALUES ('P2', 'asha@upi')")
        else:
            db.execute("INSERT INTO card_payments VALUES ('P1', 'B-1', 30000, '4242')")
            db.execute("INSERT INTO upi_payments VALUES ('P2', 'B-1', 20000, 'asha@upi')")
            db.execute("INSERT INTO upi_payments VALUES ('P1', 'B-1', 5, 'dup@upi')")  # same id in two tables
        args = ("B-1", "B-1") if name == "per_class" else ("B-1",)
        out[name] = db.execute(QUERIES[name], args).fetchall()
        db.close()
    return out


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    db = connect()
    seed(db)
    repo = BookingRepository(db)

    # 1. mapping
    b = new_booking("asha", 7, "F7", "F8", key="key-1")
    repo.insert(b)
    row = db.execute("SELECT status, total_paise, total_currency FROM bookings WHERE id = ?", (b.id,)).fetchone()
    assert row == ("HELD", 50000, "INR")
    back = repo.find(b.id)
    assert back == b
    print("mapping: Booking -> 1 bookings row + 2 booking_seats rows -> equal Booking; status stored as 'HELD'")

    # 2. constraints
    refused = []
    for sql, args in [
        ("UPDATE bookings SET status = 'SHIPPED' WHERE id = ?", (b.id,)),
        ("INSERT INTO bookings (id, customer_id, show_id, status, total_paise, total_currency)"
         " VALUES ('x', 'nobody', 7, 'HELD', 0, 'INR')", ()),
        ("INSERT INTO bookings (id, customer_id, show_id, status, total_paise, total_currency, idempotency_key)"
         " VALUES ('y', 'ravi', 7, 'HELD', 0, 'INR', 'key-1')", ()),
        ("INSERT INTO booking_seats VALUES (?, 8, 'A1', 100, 1)", (b.id,)),
        ("INSERT INTO shows VALUES (8, 1, '2026-12-24T20:30', '2026-12-24T23:00', 25000)", ()),
    ]:
        try:
            db.execute(sql, args)
        except sqlite3.IntegrityError as e:
            refused.append(str(e).split(":")[0])
    assert refused == ["CHECK constraint failed", "FOREIGN KEY constraint failed",
                       "UNIQUE constraint failed", "FOREIGN KEY constraint failed",
                       "shows overlap on this screen"], refused
    db.execute("INSERT INTO shows VALUES (8, 1, '2026-12-24T21:00', '2026-12-24T23:30', 25000)")  # touching is fine
    print("constraints: CHECK, FOREIGN KEY, UNIQUE key, composite FK and the overlap trigger each refused one bad write")

    # 3. optimistic locking
    for_asha, for_desk = repo.find(b.id), repo.find(b.id)
    assert for_asha and for_desk
    for_asha.confirm()
    repo.update(for_asha)
    for_desk.cancel()
    try:
        repo.update(for_desk)
        raise AssertionError("expected a conflict")
    except OptimisticConflict:
        pass
    assert db.execute("SELECT status, version FROM bookings WHERE id = ?", (b.id,)).fetchone() == ("CONFIRMED", 1)
    done, conflicts = cancel_with_retry(repo, b.id)
    assert done.status is Status.CANCELLED and done.version == 2 and conflicts == 0
    print("optimistic: second UPDATE ... AND version = 0 changed 0 rows -> conflict; retry saved version 2")

    # 4. the partial unique index
    repo.insert(new_booking("ravi", 7, "F7"))  # F7's old line is inactive now
    try:
        repo.insert(new_booking("asha", 7, "F7"))
        raise AssertionError("expected the unique index to refuse")
    except sqlite3.IntegrityError as e:
        assert "UNIQUE" in str(e)
    assert db.execute("SELECT count(*) FROM bookings").fetchone()[0] == 2  # the refused insert left nothing
    without, with_index = race(False), race(True)
    assert without == 20 and with_index == 1
    print(f"race, 20 threads: without the index {without} bookings of F9; with it {with_index}")

    # 5. inheritance
    res = inheritance_demo()
    assert res["single"] == res["joined"] == [("P1", "CARD", 30000), ("P2", "UPI", 20000)]
    assert len(res["per_class"]) == 3  # nothing stopped P1 from existing in both tables
    print("inheritance: single table and joined return the same 2 payments; "
          "table per class let id P1 exist twice (no shared key)")
    print("booking_schema: OK")


if __name__ == "__main__":
    main()
