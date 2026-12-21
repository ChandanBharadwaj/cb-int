"""A request traced through the layers: controller, transactional service, domain, repository,
and one place that maps exceptions to HTTP statuses.

Mirrors code/13-classes-to-tables/BookingApi.java and page 13 (From classes to tables, APIs
and services). Plain Python stands in for a web framework so every request can be traced:
- BookingController (a FastAPI or Flask view in real code): reads the DTO, checks its
  format (400), calls one service method, maps the result to a DTO and a status.
- to_problem (an exception handler): maps each exception type to a problem body.
- BookingService: one method per use case; in_transaction() commits on success and rolls
  back on any exception, as a database transaction (or Spring's @Transactional) would.
- Booking: the domain object; refuses illegal changes (409) and broken rules (422).
- BookingRepository: one per aggregate root; update() checks the version (optimistic lock).
main asserts the trace and status for: 201 created, idempotent replay, 422 key reused,
400 validation, 409 seat taken, 412 stale If-Match, 422 too late, 409 cancel twice, 404, 503.
What differs in Python: the "transaction" is a snapshot and restore of dicts; with a real
database you would use the connection's transaction (with conn: ... in sqlite3) instead.
"""
from __future__ import annotations

import copy
import re
from collections.abc import Callable
from dataclasses import dataclass, fields
from datetime import datetime, timedelta, timezone
from enum import Enum
from typing import Any, TypeVar

T = TypeVar("T")


# ---------- the HTTP side ----------
@dataclass(frozen=True)
class CreateBookingRequest:
    show_id: int
    seats: tuple[str, ...]


@dataclass(frozen=True)
class BookingView:  # the DTO: what clients see; no version, no internal fields
    id: str
    show_id: int
    seats: tuple[str, ...]
    status: str
    total: str


@dataclass(frozen=True)
class Problem:
    status: int
    title: str
    detail: str


@dataclass(frozen=True)
class Response:
    status: int
    headers: dict[str, str]
    body: Any


# ---------- the domain ----------
class Status(Enum):
    HELD = "HELD"
    CONFIRMED = "CONFIRMED"
    CANCELLED = "CANCELLED"


class BookingRuleError(Exception): ...      # 422
class IllegalTransition(Exception): ...     # 409
class SeatTaken(Exception): ...             # 409
class NotFound(Exception): ...              # 404
class StaleVersion(Exception): ...          # 412
class KeyReused(Exception): ...             # 422
class StoreDown(Exception): ...             # 503


@dataclass
class Booking:
    id: str
    show_id: int
    seats: tuple[str, ...]
    total_paise: int
    status: Status = Status.HELD
    version: int = 0

    def confirm(self) -> None:
        if self.status is not Status.HELD:
            raise IllegalTransition(f"booking {self.id} is {self.status.name}, only HELD can be confirmed")
        self.status = Status.CONFIRMED

    def cancel(self, now: datetime, show_starts: datetime) -> None:
        if self.status is Status.CANCELLED:
            raise IllegalTransition(f"booking {self.id} is already CANCELLED")
        if now > show_starts - timedelta(hours=1):
            raise BookingRuleError("cancellation closes 1 hour before the show")
        self.status = Status.CANCELLED


# ---------- the repository ----------
class BookingRepository:
    def __init__(self, trace: list[str]) -> None:
        self.rows: dict[str, Booking] = {}
        self.by_key: dict[str, str] = {}
        self.trace = trace
        self.down = False

    def find(self, booking_id: str) -> Booking | None:
        self.trace.append("repo.find")
        b = self.rows.get(booking_id)
        return copy.deepcopy(b) if b else None

    def seat_free(self, show: int, seat: str) -> bool:
        return not any(b.show_id == show and b.status is not Status.CANCELLED and seat in b.seats
                       for b in self.rows.values())

    def insert(self, b: Booking, key: str | None) -> None:
        self.trace.append("repo.insert")
        if self.down:
            raise StoreDown("database unavailable")
        for s in b.seats:  # what the unique index does
            if not self.seat_free(b.show_id, s):
                raise SeatTaken(f"seat {s} is taken")
        self.rows[b.id] = copy.deepcopy(b)
        if key is not None:
            self.by_key[key] = b.id

    def update(self, b: Booking, read_version: int) -> None:
        self.trace.append("repo.update")
        if self.down:
            raise StoreDown("database unavailable")
        if self.rows[b.id].version != read_version:
            raise StaleVersion(f"booking changed since version {read_version}")
        b.version = read_version + 1
        self.rows[b.id] = copy.deepcopy(b)


# ---------- the application service ----------
class BookingService:
    def __init__(self, repo: BookingRepository, trace: list[str], clock: Callable[[], datetime]) -> None:
        self.repo, self.trace, self.clock = repo, trace, clock
        self.show_starts = {7: datetime(2026, 12, 24, 12, 30, tzinfo=timezone.utc)}
        self.next = 1

    def in_transaction(self, work: Callable[[], T]) -> T:
        self.trace.append("tx.begin")
        rows, keys = copy.deepcopy(self.repo.rows), dict(self.repo.by_key)
        try:
            result = work()
        except Exception:
            self.repo.rows, self.repo.by_key = rows, keys
            self.trace.append("tx.rollback")
            raise
        self.trace.append("tx.commit")
        return result

    def book(self, show_id: int, seats: tuple[str, ...], key: str | None) -> Booking:
        def work() -> Booking:
            if key is not None and key in self.repo.by_key:
                old = self.repo.find(self.repo.by_key[key])
                assert old is not None
                if old.show_id != show_id or old.seats != seats:
                    raise KeyReused(f"key {key} was used for a different request")
                self.trace.append("replay")
                return old
            if show_id not in self.show_starts:
                raise NotFound(f"show {show_id}")
            b = Booking(f"B-{self.next}", show_id, seats, 25000 * len(seats))
            self.next += 1
            self.trace.append("domain.new")
            self.repo.insert(b, key)
            return b
        return self.in_transaction(work)

    def confirm(self, booking_id: str, if_match: int) -> Booking:
        def work() -> Booking:
            b = self._load(booking_id)
            b.confirm()
            self.trace.append("domain.confirm")
            self.repo.update(b, if_match)
            return b
        return self.in_transaction(work)

    def cancel(self, booking_id: str, if_match: int) -> Booking:
        def work() -> Booking:
            b = self._load(booking_id)
            self.trace.append("domain.cancel")
            b.cancel(self.clock(), self.show_starts[b.show_id])
            self.repo.update(b, if_match)
            return b
        return self.in_transaction(work)

    def get(self, booking_id: str) -> Booking:
        return self._load(booking_id)

    def _load(self, booking_id: str) -> Booking:
        b = self.repo.find(booking_id)
        if b is None:
            raise NotFound(f"booking {booking_id}")
        return b


# ---------- the controller and the exception handler ----------
PROBLEMS: list[tuple[type[Exception], int, str]] = [
    (ValueError, 400, "Invalid request"),
    (NotFound, 404, "Not found"),
    (SeatTaken, 409, "Seat taken"),
    (IllegalTransition, 409, "Conflict with the booking's state"),
    (StaleVersion, 412, "Precondition failed"),
    (BookingRuleError, 422, "Business rule"),
    (KeyReused, 422, "Idempotency key reused"),
    (StoreDown, 503, "Try again later"),
]


def to_problem(e: Exception) -> Problem:
    for kind, status, title in PROBLEMS:
        if isinstance(e, kind):
            detail = "storage unavailable" if status == 503 else str(e)  # no internals leak
            return Problem(status, title, detail)
    return Problem(500, "Internal error", "see the logs")


class BookingController:
    SEAT = re.compile(r"[A-P]\d{1,2}")

    def __init__(self, svc: BookingService, trace: list[str]) -> None:
        self.svc, self.trace = svc, trace

    def create(self, show_id: int, req: CreateBookingRequest, key: str | None) -> Response:
        def call() -> Response:
            self.trace.append("controller.validate")
            if not 1 <= len(req.seats) <= 10:
                raise ValueError("seats: between 1 and 10 seats")
            for s in req.seats:
                if not self.SEAT.fullmatch(s):
                    raise ValueError(f"seats: {s!r} is not a seat like F7")
            b = self.svc.book(show_id, req.seats, key)
            return Response(201, {"Location": f"/bookings/{b.id}", "ETag": self.etag(b)}, self.view(b))
        return self.handle(call)

    def cancel(self, booking_id: str, if_match: str | None) -> Response:
        def call() -> Response:
            self.trace.append("controller.validate")
            b = self.svc.cancel(booking_id, self.parse_if_match(if_match))
            return Response(200, {"ETag": self.etag(b)}, self.view(b))
        return self.handle(call)

    def confirm(self, booking_id: str, if_match: str | None) -> Response:
        def call() -> Response:
            self.trace.append("controller.validate")
            b = self.svc.confirm(booking_id, self.parse_if_match(if_match))
            return Response(200, {"ETag": self.etag(b)}, self.view(b))
        return self.handle(call)

    def get(self, booking_id: str) -> Response:
        return self.handle(lambda: Response(200, {}, self.view(self.svc.get(booking_id))))

    @staticmethod
    def parse_if_match(h: str | None) -> int:
        if h is None or not re.fullmatch(r'"\d+"', h):
            raise ValueError('If-Match: send the ETag you read, like "0"')
        return int(h[1:-1])

    @staticmethod
    def etag(b: Booking) -> str:
        return f'"{b.version}"'

    @staticmethod
    def view(b: Booking) -> BookingView:
        return BookingView(b.id, b.show_id, b.seats, b.status.name, f"INR {b.total_paise // 100}.00")

    def handle(self, call: Callable[[], Response]) -> Response:
        try:
            r = call()
            self.trace.append(f"http.{r.status}")
            return r
        except Exception as e:  # the one place that turns exceptions into statuses
            p = to_problem(e)
            self.trace.append(f"advice.{p.status}")
            return Response(p.status, {}, p)


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    trace: list[str] = []
    now = [datetime(2026, 12, 24, 9, 0, tzinfo=timezone.utc)]
    repo = BookingRepository(trace)
    svc = BookingService(repo, trace, lambda: now[0])
    api = BookingController(svc, trace)
    statuses: dict[str, int] = {}

    r = api.create(7, CreateBookingRequest(7, ("F7", "F8")), "k-1")
    assert r.status == 201 and r.headers == {"Location": "/bookings/B-1", "ETag": '"0"'}
    assert trace == ["controller.validate", "tx.begin", "domain.new", "repo.insert", "tx.commit", "http.201"], trace
    assert r.body.total == "INR 500.00" and len(fields(BookingView)) == 5
    statuses["created"] = 201

    trace.clear()
    r = api.create(7, CreateBookingRequest(7, ("F7", "F8")), "k-1")
    assert r.status == 201 and r.body.id == "B-1" and len(repo.rows) == 1 and "replay" in trace
    assert api.create(7, CreateBookingRequest(7, ("A1",)), "k-1").status == 422
    statuses["replay"], statuses["key reused"] = 201, 422

    trace.clear()
    r = api.create(7, CreateBookingRequest(7, ("F7; DROP",)), None)
    assert r.status == 400 and trace == ["controller.validate", "advice.400"], trace
    statuses["bad seat"] = 400

    trace.clear()
    r = api.create(7, CreateBookingRequest(7, ("F9", "F7")), None)
    assert r.status == 409 and r.body.title == "Seat taken"
    assert trace == ["controller.validate", "tx.begin", "domain.new", "repo.insert", "tx.rollback", "advice.409"], trace
    assert len(repo.rows) == 1 and repo.seat_free(7, "F9")
    statuses["seat taken"] = 409

    assert api.confirm("B-1", '"0"').status == 200
    r = api.cancel("B-1", '"0"')
    assert r.status == 412 and repo.rows["B-1"].status is Status.CONFIRMED
    statuses["stale If-Match"] = 412

    now[0] = datetime(2026, 12, 24, 12, 0, tzinfo=timezone.utc)
    trace.clear()
    r = api.cancel("B-1", '"1"')
    assert r.status == 422 and "1 hour" in r.body.detail
    assert trace == ["controller.validate", "tx.begin", "repo.find", "domain.cancel", "tx.rollback", "advice.422"], trace
    statuses["too late"] = 422

    now[0] = datetime(2026, 12, 24, 10, 0, tzinfo=timezone.utc)
    trace.clear()
    r = api.cancel("B-1", '"1"')
    assert r.status == 200 and r.headers["ETag"] == '"2"'
    assert trace == ["controller.validate", "tx.begin", "repo.find", "domain.cancel", "repo.update",
                     "tx.commit", "http.200"], trace
    assert api.cancel("B-1", '"2"').status == 409
    statuses["cancelled"], statuses["cancel twice"] = 200, 409

    assert api.get("B-99").status == 404
    repo.down = True
    r = api.create(7, CreateBookingRequest(7, ("C3",)), None)
    assert r.status == 503 and r.body.detail == "storage unavailable" and len(repo.rows) == 1
    repo.down = False
    statuses["unknown id"], statuses["db down"] = 404, 503

    print("full path: controller.validate > tx.begin > domain.new > repo.insert > tx.commit > http.201")
    print(f"statuses: {statuses}")
    print("booking_api: OK")


if __name__ == "__main__":
    main()
