"""The library domain model from page 04, each rule checked with assert.

Mirrors code/04-modelling-a-domain/LibraryModel.java and page 04 (Modelling a domain).
What differs in Python:
- Value objects are frozen dataclasses; __post_init__ plays the part of the compact constructor.
- MediaType is an Enum whose members carry their numbers; the behaviour is a method that reads them.
  Java gives each constant its own method body instead.
- FinePolicy is a typing.Protocol: StandardFines and AmnestyWeek fit it by having fine_for().
- Nothing is truly private. Member keeps its loans in _loans and hands out a tuple of frozen
  LoanView snapshots, so a caller cannot add a loan by changing what loans returns.
Money is in paise (ints) so the sums are exact.
"""
from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, timedelta
from enum import Enum
from typing import Protocol


# ---------- 1. Value objects ----------
@dataclass(frozen=True)
class MemberId:
    value: str

    def __post_init__(self) -> None:
        if not re.fullmatch(r"M-\d+", self.value):
            raise ValueError(f"bad member id: {self.value}")


@dataclass(frozen=True)
class CopyId:
    value: str

    def __post_init__(self) -> None:
        if not re.fullmatch(r"C-\d+", self.value):
            raise ValueError(f"bad copy id: {self.value}")


@dataclass(frozen=True)
class Isbn:
    value: str

    def __post_init__(self) -> None:
        if not re.fullmatch(r"\d{13}", self.value):
            raise ValueError("ISBN must be 13 digits")


@dataclass(frozen=True)
class Money:
    paise: int

    def __post_init__(self) -> None:
        if self.paise < 0:
            raise ValueError("negative money")

    @staticmethod
    def rupees(r: int) -> Money:
        return Money(r * 100)

    def plus(self, other: Money) -> Money:
        return Money(self.paise + other.paise)

    def times(self, n: int) -> Money:
        return Money(self.paise * n)

    def at_least(self, other: Money) -> bool:
        return self.paise >= other.paise


ZERO = Money(0)


# ---------- 2. Kinds of things ----------
class MemberType(Enum):  # only data differs
    STUDENT = 3
    STAFF = 5

    @property
    def max_loans(self) -> int:
        return self.value


class MediaType(Enum):  # behaviour fixed per kind
    BOOK = ("book", 14, 5)
    DVD = ("dvd", 7, 20)
    REFERENCE = ("reference", 0, 0)

    def __init__(self, label: str, days: int, rupees_per_day: int) -> None:
        self.label, self._days, self._per_day = label, days, rupees_per_day

    def lendable(self) -> bool:
        return self is not MediaType.REFERENCE

    def loan_days(self) -> int:
        if not self.lendable():
            raise ValueError("reference copies never leave the library")
        return self._days

    def fine_per_day(self) -> Money:
        return Money.rupees(self._per_day)


class FinePolicy(Protocol):  # behaviour swapped at run time
    def fine_for(self, media: MediaType, days_late: int) -> Money: ...


class StandardFines:
    def fine_for(self, media: MediaType, days_late: int) -> Money:
        return media.fine_per_day().times(max(0, days_late))


class AmnestyWeek:
    def fine_for(self, media: MediaType, days_late: int) -> Money:
        return ZERO


# ---------- 3. Domain events ----------
@dataclass(frozen=True)
class BookBorrowed:
    member: MemberId
    copy: CopyId
    due: date


@dataclass(frozen=True)
class BookReturned:
    member: MemberId
    copy: CopyId
    fine: Money


LibraryEvent = BookBorrowed | BookReturned


class Refused(Exception):
    """A business rule said no."""


# ---------- 3. The Member aggregate ----------
class Loan:  # an entity inside the aggregate; only Member changes it
    def __init__(self, copy: CopyId, media: MediaType, due: date) -> None:
        self.copy, self.media, self.due, self.renewals = copy, media, due, 0

    def overdue_on(self, day: date) -> bool:
        return day > self.due

    def days_late_on(self, day: date) -> int:
        return max(0, (day - self.due).days)


@dataclass(frozen=True)
class LoanView:  # a read-only snapshot for callers
    copy: CopyId
    due: date
    renewals: int


class Member:  # the aggregate root
    FINE_LIMIT = Money.rupees(100)
    MAX_RENEWALS = 2

    def __init__(self, mid: MemberId, mtype: MemberType) -> None:
        self._id, self._type = mid, mtype
        self._loans: dict[CopyId, Loan] = {}
        self._fines = ZERO
        self._events: list[LibraryEvent] = []

    def borrow(self, copy: CopyId, media: MediaType, today: date) -> Loan:
        if not media.lendable():
            raise Refused("reference copies stay in the library")
        if copy in self._loans:
            raise Refused(f"already borrowed {copy.value}")
        if len(self._loans) >= self._type.max_loans:
            raise Refused(f"loan limit {self._type.max_loans} reached")
        if self._fines.at_least(self.FINE_LIMIT):
            raise Refused("fines of 100 rupees or more unpaid")
        if self.has_overdue_loan(today):
            raise Refused("an overdue loan must come back first")
        loan = Loan(copy, media, today + timedelta(days=media.loan_days()))
        self._loans[copy] = loan
        self._events.append(BookBorrowed(self._id, copy, loan.due))
        return loan

    def renew(self, copy: CopyId, today: date) -> None:
        loan = self._open_loan(copy)
        if loan.renewals >= self.MAX_RENEWALS:
            raise Refused("renewed twice already")
        if loan.overdue_on(today):
            raise Refused("cannot renew an overdue loan")
        loan.due += timedelta(days=loan.media.loan_days())
        loan.renewals += 1

    def give_back(self, copy: CopyId, today: date, policy: FinePolicy) -> Money:
        loan = self._open_loan(copy)
        fine = policy.fine_for(loan.media, loan.days_late_on(today))
        self._fines = self._fines.plus(fine)
        del self._loans[copy]
        self._events.append(BookReturned(self._id, copy, fine))
        return fine

    def pay_fines(self) -> None:
        self._fines = ZERO

    def has_overdue_loan(self, today: date) -> bool:
        return any(l.overdue_on(today) for l in self._loans.values())

    def _open_loan(self, copy: CopyId) -> Loan:
        loan = self._loans.get(copy)
        if loan is None:
            raise Refused(f"no open loan for {copy.value}")
        return loan

    @property
    def id(self) -> MemberId:
        return self._id

    @property
    def fines_owed(self) -> Money:
        return self._fines

    @property
    def loans(self) -> tuple[LoanView, ...]:  # snapshots, never the dict itself
        return tuple(LoanView(l.copy, l.due, l.renewals) for l in self._loans.values())

    def pull_events(self) -> list[LibraryEvent]:
        out, self._events = self._events, []
        return out


# ---------- 4. The Copy aggregate ----------
class Copy:
    def __init__(self, cid: CopyId, title: Isbn, media: MediaType) -> None:
        self.id, self.title, self.media = cid, title, media  # title: the Title aggregate's id
        self.on_loan = False
        self.borrower: MemberId | None = None

    def available(self) -> bool:
        return not self.on_loan and self.media.lendable()

    def lend_to(self, member: MemberId) -> None:
        if not self.media.lendable():
            raise Refused("reference copy")
        if self.on_loan:
            raise Refused(f"{self.id.value} is already on loan")
        self.on_loan, self.borrower = True, member

    def returned(self) -> None:
        self.on_loan, self.borrower = False, None


# ---------- 5. Repositories: one per aggregate ----------
class InMemoryMembers:
    def __init__(self) -> None:
        self._by_id: dict[MemberId, Member] = {}

    def find(self, mid: MemberId) -> Member | None:
        return self._by_id.get(mid)

    def save(self, m: Member) -> None:
        self._by_id[m.id] = m


class InMemoryCopies:
    def __init__(self) -> None:
        self._by_id: dict[CopyId, Copy] = {}

    def find(self, cid: CopyId) -> Copy | None:
        return self._by_id.get(cid)

    def save(self, c: Copy) -> None:
        self._by_id[c.id] = c


# ---------- 6. The application service ----------
class LendingService:
    def __init__(self, members: InMemoryMembers, copies: InMemoryCopies) -> None:
        self._members, self._copies = members, copies
        self._listeners: list[Callable[[LibraryEvent], None]] = []
        self._fines: FinePolicy = StandardFines()

    def on_event(self, listener: Callable[[LibraryEvent], None]) -> None:
        self._listeners.append(listener)

    def use_fine_policy(self, policy: FinePolicy) -> None:
        self._fines = policy

    def _load(self, mid: MemberId, cid: CopyId) -> tuple[Member, Copy]:
        member, copy = self._members.find(mid), self._copies.find(cid)
        if member is None or copy is None:
            raise KeyError("unknown member or copy")
        return member, copy

    def borrow(self, mid: MemberId, cid: CopyId, today: date) -> date:
        member, copy = self._load(mid, cid)
        if not copy.available():
            raise Refused(f"{cid.value} is not available")
        loan = member.borrow(cid, copy.media, today)  # the member's rules
        copy.lend_to(mid)                             # the copy's rule
        self._members.save(member)
        self._copies.save(copy)
        self._publish(member.pull_events())
        return loan.due

    def give_back(self, mid: MemberId, cid: CopyId, today: date) -> Money:
        member, copy = self._load(mid, cid)
        fine = member.give_back(cid, today, self._fines)
        copy.returned()
        self._members.save(member)
        self._copies.save(copy)
        self._publish(member.pull_events())
        return fine

    def _publish(self, events: list[LibraryEvent]) -> None:
        for e in events:
            for listener in self._listeners:
                listener(e)


# ---------- 7. The anaemic version ----------
class MemberData:  # a data bag: public attributes, no rules
    def __init__(self) -> None:
        self.open_loans = 0
        self.fines_paise = 0


def desk_borrow(m: MemberData) -> None:  # the desk team wrote both checks
    if m.open_loans >= 3:
        raise Refused("limit")
    if m.fines_paise >= 10_000:
        raise Refused("fines")
    m.open_loans += 1


def kiosk_borrow(m: MemberData) -> None:  # the kiosk team copied only one
    if m.open_loans >= 3:
        raise Refused("limit")
    m.open_loans += 1


def refuses(fn: Callable[[], object]) -> bool:
    try:
        fn()
        return False
    except (Refused, AttributeError, TypeError):
        return True


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    jan1 = date(2026, 1, 1)

    # 1. Value objects
    assert Money(500) == Money(500) and len({Money(500), Money(500)}) == 1
    assert Money.rupees(5).times(3) == Money.rupees(15)
    for bad in (lambda: Isbn("12-34"), lambda: Money(-1)):
        try:
            bad()
            raise AssertionError("must be refused")
        except ValueError:
            pass

    # 2. Kinds
    assert MemberType.STUDENT.max_loans == 3 and MemberType.STAFF.max_loans == 5
    assert MediaType.BOOK.loan_days() == 14 and MediaType.DVD.loan_days() == 7
    assert not MediaType.REFERENCE.lendable()
    assert StandardFines().fine_for(MediaType.DVD, 3) == Money.rupees(60)
    assert AmnestyWeek().fine_for(MediaType.DVD, 3) == ZERO

    # 3 to 6. Wire it up
    members, copies = InMemoryMembers(), InMemoryCopies()
    desk = LendingService(members, copies)
    seen: list[LibraryEvent] = []
    desk.on_event(seen.append)

    asha = MemberId("M-1")
    members.save(Member(asha, MemberType.STUDENT))
    hobbit = Isbn("9780261103344")
    for i in range(1, 6):
        copies.save(Copy(CopyId(f"C-{i}"), hobbit, MediaType.BOOK))
    copies.save(Copy(CopyId("C-9"), Isbn("9780000000009"), MediaType.DVD))
    copies.save(Copy(CopyId("C-0"), Isbn("9780198611868"), MediaType.REFERENCE))

    due = desk.borrow(asha, CopyId("C-1"), jan1)
    assert due == date(2026, 1, 15)
    desk.borrow(asha, CopyId("C-2"), jan1)
    desk.borrow(asha, CopyId("C-3"), jan1)
    assert len(seen) == 3 and isinstance(seen[0], BookBorrowed) and seen[0].copy == CopyId("C-1")
    m = members.find(asha)
    assert m is not None and len(m.loans) == 3

    # Loan limit: the fourth is refused and nothing changes.
    assert refuses(lambda: desk.borrow(asha, CopyId("C-4"), jan1))
    assert len(m.loans) == 3
    c4 = copies.find(CopyId("C-4"))
    assert c4 is not None and c4.available()

    # Snapshots: what loans returns cannot be changed.
    assert refuses(lambda: m.loans.append(LoanView(CopyId("C-5"), jan1, 0)))  # type: ignore[attr-defined]
    assert len(m.loans) == 3

    # One copy, one borrower; reference copies stay in.
    ravi = MemberId("M-2")
    members.save(Member(ravi, MemberType.STAFF))
    assert refuses(lambda: desk.borrow(ravi, CopyId("C-1"), jan1))
    assert refuses(lambda: desk.borrow(ravi, CopyId("C-0"), jan1))

    # Renewals: at most two.
    m.renew(CopyId("C-1"), jan1)
    m.renew(CopyId("C-1"), jan1)
    assert next(l for l in m.loans if l.copy == CopyId("C-1")).due == date(2026, 2, 12)
    assert refuses(lambda: m.renew(CopyId("C-1"), jan1))

    # Late return: 8 days on a book = 40 rupees.
    fine = desk.give_back(asha, CopyId("C-2"), date(2026, 1, 23))
    assert fine == Money.rupees(40) and m.fines_owed == Money.rupees(40)
    assert isinstance(seen[-1], BookReturned) and seen[-1].fine == Money.rupees(40)

    # Overdue loan blocks borrowing.
    assert m.has_overdue_loan(date(2026, 1, 23))
    assert refuses(lambda: desk.borrow(asha, CopyId("C-4"), date(2026, 1, 23)))

    # Amnesty week: swap the strategy.
    desk.use_fine_policy(AmnestyWeek())
    assert desk.give_back(asha, CopyId("C-3"), date(2026, 1, 30)) == ZERO
    desk.use_fine_policy(StandardFines())

    # Fines of 100 rupees block borrowing.
    desk.borrow(asha, CopyId("C-9"), date(2026, 1, 30))
    desk.give_back(asha, CopyId("C-9"), date(2026, 2, 9))
    assert m.fines_owed == Money.rupees(100)
    assert refuses(lambda: desk.borrow(asha, CopyId("C-4"), date(2026, 2, 9)))
    m.pay_fines()
    desk.borrow(asha, CopyId("C-4"), date(2026, 2, 9))
    assert len(m.loans) == 2
    assert len(seen) == 8

    # 7. Anaemic: the kiosk copy of the rule is missing the fine check.
    d = MemberData()
    d.fines_paise = 15_000
    assert refuses(lambda: desk_borrow(d))
    assert not refuses(lambda: kiosk_borrow(d))
    d.open_loans = 99  # and any caller can set anything
    assert d.open_loans == 99

    print(f"borrow: 3 loans, 4th refused; due {due}; events {len(seen)}")
    print("library_model: OK")


if __name__ == "__main__":
    main()
