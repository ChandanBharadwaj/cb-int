"""Design a library management system: titles and their copies, members and loans, reservations with a hold
shelf, fines with a cap, a catalogue index, notifications, and real-thread tests.

Mirrors code/39-library/Library.java and page 39 (Design a library management system). It finishes the small
library that page 04 modelled (Title, Copy, Member, Loan, MemberType, MediaType, FinePolicy).
- Rules                 the EXAMPLE numbers as data: renewals, the fine level that blocks borrowing, hold pickup
                        days, the "due soon" notice, the lost-copy fee.
- MemberType, MediaType loan limit per member type; loan days and fine per day per media type (page 04 values).
- CappedDailyFine,      fine strategies (typing.Protocol). A Fine is a frozen dataclass, created once, when the
  Amnesty               copy comes back.
- CopyStatus, NEXT      the copy lifecycle as a table: AVAILABLE, ON_LOAN, ON_HOLD_SHELF, IN_REPAIR, LOST,
                        WITHDRAWN. Every other move is refused.
- Title                 owns its copies, its FIFO reservation queue and ONE LOCK that guards all of them.
- Member, Loan          the member aggregate with its own lock; the rules live on the objects
                        (Member.why_not_borrow, Loan.renew).
- Catalogue             index dicts: title word, author word and subject to a set of ISBNs.
- LibraryService        the front door. Lock order is always title, then member. Events are collected under the
                        locks and sent to listeners after the locks are released.
Amounts are whole rupees. Every number is an example, not any real library's rule.
What differs in Python:
- The clock is a callable returning a datetime.date (a TestClock object in the tests), not java.time.Clock.
- threading.Lock does not know its owner, so OwnedLock wraps one and records the owning thread; the test that
  checks "no listener runs under a lock" asks it.
- The GIL does not make "check the copy is available, then mark it on hold" one step: a thread can be switched
  out between the two, so the locks are needed exactly as in Java.
"""
from __future__ import annotations

import itertools
import re
import threading
from collections import deque
from dataclasses import dataclass, field
from datetime import date, timedelta
from enum import Enum
from typing import Callable, Protocol


# ================= example values =================
@dataclass(frozen=True)
class Rules:
    """EXAMPLE rules, as data: change a number, not the code."""
    max_renewals: int = 2
    block_at_rupees: int = 100
    hold_days: int = 3
    due_soon_days: int = 2
    lost_fee_rupees: int = 500


RULES = Rules()


class MemberType(Enum):          # only data differs: an enum with a value (page 04)
    STUDENT = 3
    STAFF = 5

    @property
    def max_loans(self) -> int:
        return self.value


class MediaType(Enum):           # loan days and fine per day: EXAMPLE values from page 04
    BOOK = ("book", 14, 5)
    DVD = ("dvd", 7, 20)
    REFERENCE = ("reference", 0, 0)

    def __init__(self, label: str, loan_days: int, fine_per_day: int) -> None:
        self.label, self.loan_days, self.fine_per_day = label, loan_days, fine_per_day

    def lendable(self) -> bool:
        return self is not MediaType.REFERENCE


# ================= values =================
@dataclass(frozen=True)
class Isbn:
    value: str

    def __post_init__(self) -> None:
        if not re.fullmatch(r"\d{13}", self.value):
            raise ValueError("ISBN must be 13 digits")


@dataclass(frozen=True)
class Result:
    ok: bool
    reason: str


@dataclass(frozen=True)
class Event:
    kind: str
    member_id: str
    text: str


Listener = Callable[[Event], None]


@dataclass(frozen=True)
class Fine:
    """A fine is a fact: created once, never edited. Paying it is a separate record."""
    id: int
    member_id: str
    loan_id: int
    rupees: int
    reason: str
    on: date


@dataclass(frozen=True)
class Payment:
    member_id: str
    rupees: int
    on: date


# ================= fines: a strategy =================
class FinePolicy(Protocol):
    def fine_for(self, media: MediaType, due: date, returned: date) -> int: ...


@dataclass(frozen=True)
class CappedDailyFine:
    """EXAMPLE: the media type's rate per day late, capped at `cap` rupees per loan."""
    cap: int

    def fine_for(self, media: MediaType, due: date, returned: date) -> int:
        days_late = max(0, (returned - due).days)
        return min(days_late * media.fine_per_day, self.cap)


class Amnesty:
    """Amnesty week (page 04): the librarian swaps the policy; nothing else changes."""

    def fine_for(self, media: MediaType, due: date, returned: date) -> int:
        return 0


# ================= the copy and its lifecycle =================
class CopyStatus(Enum):
    AVAILABLE = "AVAILABLE"
    ON_LOAN = "ON_LOAN"
    ON_HOLD_SHELF = "ON_HOLD_SHELF"
    IN_REPAIR = "IN_REPAIR"
    LOST = "LOST"
    WITHDRAWN = "WITHDRAWN"


S = CopyStatus
NEXT: dict[CopyStatus, frozenset[CopyStatus]] = {
    S.AVAILABLE: frozenset({S.ON_LOAN, S.ON_HOLD_SHELF, S.IN_REPAIR}),
    S.ON_LOAN: frozenset({S.AVAILABLE, S.ON_HOLD_SHELF, S.IN_REPAIR, S.LOST}),
    S.ON_HOLD_SHELF: frozenset({S.ON_LOAN, S.AVAILABLE, S.ON_HOLD_SHELF}),
    S.IN_REPAIR: frozenset({S.AVAILABLE, S.WITHDRAWN}),
    S.LOST: frozenset({S.AVAILABLE, S.WITHDRAWN}),
    S.WITHDRAWN: frozenset(),
}


def legal(frm: CopyStatus, to: CopyStatus) -> bool:
    return to in NEXT[frm]


class OwnedLock:
    """A threading.Lock that remembers which thread holds it."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._owner: int | None = None

    def __enter__(self) -> OwnedLock:
        self._lock.acquire()
        self._owner = threading.get_ident()
        return self

    def __exit__(self, *exc: object) -> None:
        self._owner = None
        self._lock.release()

    def held_by_me(self) -> bool:
        return self._owner == threading.get_ident()


class ResStatus(Enum):
    WAITING = "WAITING"
    READY = "READY"
    FULFILLED = "FULFILLED"
    CANCELLED = "CANCELLED"
    EXPIRED = "EXPIRED"


@dataclass(eq=False)
class Reservation:
    id: int
    member_id: str
    isbn: Isbn
    status: ResStatus = ResStatus.WAITING
    copy: str | None = None          # the barcode on the hold shelf, once READY
    pickup_by: date | None = None


@dataclass(eq=False)
class Copy:
    barcode: str
    isbn: Isbn
    shelf: str
    status: CopyStatus = CopyStatus.AVAILABLE
    borrower: str | None = None      # set while ON_LOAN
    hold: Reservation | None = None  # set while ON_HOLD_SHELF

    def move(self, to: CopyStatus) -> None:
        if not legal(self.status, to):
            raise ValueError(f"{self.barcode}: {self.status.value} -> {to.value} is not allowed")
        self.status = to


@dataclass(eq=False)
class Title:
    isbn: Isbn
    name: str
    authors: tuple[str, ...]
    subjects: frozenset[str]
    media: MediaType
    copies: list[Copy] = field(default_factory=list)
    queue: deque[Reservation] = field(default_factory=deque)   # WAITING only, oldest first
    lock: OwnedLock = field(default_factory=OwnedLock)         # guards copies, queue and holds

    def first_available(self) -> Copy | None:
        return next((c for c in self.copies if c.status is CopyStatus.AVAILABLE), None)


# ================= the member aggregate: rules live with the data =================
@dataclass(eq=False)
class Loan:
    id: int
    barcode: str
    isbn: Isbn
    media: MediaType
    member_id: str
    borrowed_on: date
    due: date = field(init=False)
    renewals: int = 0
    returned_on: date | None = None
    overdue_sent: bool = False

    def __post_init__(self) -> None:
        self.due = self.borrowed_on + timedelta(days=self.media.loan_days)

    def overdue(self, today: date) -> bool:
        return self.returned_on is None and today > self.due

    def renew(self, today: date, someone_waiting: bool, rules: Rules) -> str | None:
        """Renew: the rule lives on the loan. Returns None when renewed, or the reason it is refused."""
        if self.returned_on is not None:
            return "this loan is closed"
        if self.overdue(today):
            return "an overdue loan cannot be renewed; return it first"
        if self.renewals >= rules.max_renewals:
            return f"already renewed {self.renewals} times (the limit)"
        if someone_waiting:
            return "another member has reserved this title"
        self.due += timedelta(days=self.media.loan_days)   # EXAMPLE: one more loan period on the due date
        self.renewals += 1
        return None


@dataclass(eq=False)
class Member:
    id: str
    name: str
    type: MemberType
    open: dict[str, Loan] = field(default_factory=dict)        # by barcode
    fines: list[Fine] = field(default_factory=list)
    payments: list[Payment] = field(default_factory=list)
    lock: OwnedLock = field(default_factory=OwnedLock)

    def owes(self) -> int:
        return sum(f.rupees for f in self.fines) - sum(p.rupees for p in self.payments)

    def accruing(self, today: date, policy: FinePolicy) -> int:
        """Fines still growing on loans not yet returned: computed on demand, never stored."""
        return sum(policy.fine_for(l.media, l.due, today) for l in self.open.values())

    def why_not_borrow(self, today: date, rules: Rules) -> str | None:
        if len(self.open) >= self.type.max_loans:
            return f"loan limit {self.type.max_loans} reached"
        if self.owes() >= rules.block_at_rupees:
            return f"fines of Rs {self.owes()} unpaid (limit Rs {rules.block_at_rupees})"
        for l in self.open.values():
            if l.overdue(today):
                return f"an overdue loan ({l.barcode}) must come back first"
        return None

    def holds_copy_of(self, isbn: Isbn) -> bool:
        return any(l.isbn == isbn for l in self.open.values())


# ================= catalogue search: index dicts =================
class Field(Enum):
    TITLE = "title"
    AUTHOR = "author"
    SUBJECT = "subject"


def words(s: str) -> list[str]:
    return [w for w in re.split(r"[^\w]+", s.lower()) if w]


class Catalogue:
    def __init__(self) -> None:
        self.by_isbn: dict[Isbn, Title] = {}
        self.index: dict[Field, dict[str, set[Isbn]]] = {f: {} for f in Field}
        self._lock = threading.Lock()

    def add(self, t: Title) -> None:
        with self._lock:
            self.by_isbn[t.isbn] = t
            for w in words(t.name):
                self._put(Field.TITLE, w, t.isbn)
            for a in t.authors:
                for w in words(a):
                    self._put(Field.AUTHOR, w, t.isbn)
            for s in t.subjects:
                self._put(Field.SUBJECT, s.lower(), t.isbn)

    def _put(self, f: Field, key: str, isbn: Isbn) -> None:
        self.index[f].setdefault(key, set()).add(isbn)

    def search(self, f: Field, query: str) -> list[Title]:
        """Every word of the query must match (an AND); each word is one dict lookup."""
        ws = [query.lower().strip()] if f is Field.SUBJECT else words(query)
        ws = [w for w in ws if w]
        if not ws:
            return []
        with self._lock:
            hits = set.intersection(*(self.index[f].get(w, set()) for w in ws))
            return sorted((self.by_isbn[i] for i in hits), key=lambda t: t.name)


# ================= the service =================
class LibraryService:
    def __init__(self, clock: Callable[[], date], rules: Rules, fines: FinePolicy) -> None:
        self.clock, self.rules, self.fines = clock, rules, fines
        self.catalogue = Catalogue()
        self.members: dict[str, Member] = {}
        self.copies: dict[str, Copy] = {}
        self.reservations: dict[int, Reservation] = {}
        self.listeners: list[Listener] = []
        self._ids = itertools.count(1)
        self._id_lock = threading.Lock()

    def next_id(self) -> int:
        with self._id_lock:
            return next(self._ids)

    def today(self) -> date:
        return self.clock()

    def add_title(self, isbn: str, name: str, authors: tuple[str, ...], subjects: frozenset[str],
                  media: MediaType) -> Title:
        t = Title(Isbn(isbn), name, authors, subjects, media)
        self.catalogue.add(t)
        return t

    def add_copy(self, isbn: str, barcode: str, shelf: str) -> Copy:
        t = self.catalogue.by_isbn[Isbn(isbn)]
        c = Copy(barcode, t.isbn, shelf)
        with t.lock:
            t.copies.append(c)
            self.copies[barcode] = c
        return c

    def join(self, mid: str, name: str, mtype: MemberType) -> Member:
        m = Member(mid, name, mtype)
        self.members[mid] = m
        return m

    def title_of(self, barcode: str) -> Title:
        return self.catalogue.by_isbn[self.copies[barcode].isbn]

    def borrow(self, member_id: str, barcode: str) -> Result:
        """Borrow one copy. Lock order: the title, then the member."""
        m, c = self.members.get(member_id), self.copies.get(barcode)
        if m is None or c is None:
            return Result(False, "no such member or copy")
        t = self.title_of(barcode)
        events: list[Event] = []
        with t.lock, m.lock:
            today = self.today()
            if not t.media.lendable():
                return Result(False, "reference copies stay in the library")
            my_hold = c.status is S.ON_HOLD_SHELF and c.hold is not None and c.hold.member_id == member_id
            if c.status is S.ON_HOLD_SHELF and not my_hold:
                return Result(False, f"{barcode} is on the hold shelf for another member")
            if c.status is not S.AVAILABLE and not my_hold:
                return Result(False, f"{barcode} is {c.status.value}")
            if my_hold and today > c.hold.pickup_by:        # decided by the date, even if the job is late
                return Result(False, f"your hold ended on {c.hold.pickup_by}")
            why = m.why_not_borrow(today, self.rules)
            if why is not None:
                return Result(False, why)
            if my_hold:
                c.hold.status = ResStatus.FULFILLED
                c.hold = None
            c.move(S.ON_LOAN)
            c.borrower = member_id
            loan = Loan(self.next_id(), barcode, t.isbn, t.media, member_id, today)
            m.open[barcode] = loan
            events.append(Event("BORROWED", member_id, f"{barcode} due {loan.due}"))
            r = Result(True, f"due {loan.due}")
        self.publish(events)
        return r

    def give_back(self, barcode: str, damaged: bool = False) -> Result:
        """Return a copy at the desk: close the loan, record any fine, then shelve the copy."""
        c = self.copies.get(barcode)
        if c is None:
            return Result(False, "no such copy")
        t = self.title_of(barcode)
        events: list[Event] = []
        with t.lock:
            if c.status is not S.ON_LOAN:
                return Result(False, f"{barcode} is not on loan")
            m = self.members[c.borrower]
            with m.lock:
                today = self.today()
                loan = m.open.pop(barcode)
                loan.returned_on = today
                fine = self.fines.fine_for(loan.media, loan.due, today)
                if fine > 0:
                    m.fines.append(Fine(self.next_id(), m.id, loan.id, fine, "LATE", today))
            c.borrower = None
            if damaged:
                c.move(S.IN_REPAIR)
            else:
                self._shelve(t, c, events)
            r = Result(True, f"late: fine Rs {fine}" if fine > 0 else "on time")
        self.publish(events)
        return r

    def _shelve(self, t: Title, c: Copy, events: list[Event]) -> None:
        """A free copy goes to the first member waiting for its title, with a pickup deadline; if nobody waits,
        it goes back on the open shelf. The title lock is held."""
        if not t.queue:
            if c.status is not S.AVAILABLE:
                c.move(S.AVAILABLE)
            return
        nxt = t.queue.popleft()
        c.move(S.ON_HOLD_SHELF)
        c.hold = nxt
        nxt.status, nxt.copy = ResStatus.READY, c.barcode
        nxt.pickup_by = self.today() + timedelta(days=self.rules.hold_days)
        events.append(Event("HOLD_READY", nxt.member_id, f"{t.name} ({c.barcode}) is ready; pick up by {nxt.pickup_by}"))

    def renew(self, member_id: str, barcode: str) -> Result:
        m, c = self.members.get(member_id), self.copies.get(barcode)
        if m is None or c is None:
            return Result(False, "no such member or copy")
        t = self.title_of(barcode)
        with t.lock, m.lock:                 # the queue is read, so the title lock is needed too
            l = m.open.get(barcode)
            if l is None:
                return Result(False, f"no open loan of {barcode}")
            why = l.renew(self.today(), bool(t.queue), self.rules)
            return Result(True, f"due {l.due}") if why is None else Result(False, why)

    def reserve(self, member_id: str, isbn: str) -> Result:
        """Reserve a title (not a copy). If a copy is on the shelf it goes to the hold shelf at once."""
        m, t = self.members.get(member_id), self.catalogue.by_isbn.get(Isbn(isbn))
        if m is None or t is None:
            return Result(False, "no such member or title")
        events: list[Event] = []
        with t.lock:
            if not t.media.lendable():
                return Result(False, "reference titles cannot be reserved")
            if any(x.member_id == member_id for x in t.queue):
                return Result(False, "already in the queue")
            if any(c.status is S.ON_HOLD_SHELF and c.hold.member_id == member_id for c in t.copies):
                return Result(False, "a copy is already waiting for you")
            with m.lock:
                if m.holds_copy_of(t.isbn):
                    return Result(False, "you already have a copy of this title")
            res = Reservation(self.next_id(), member_id, t.isbn)
            self.reservations[res.id] = res
            t.queue.append(res)
            free = t.first_available()
            if free is not None:
                self._shelve(t, free, events)     # takes the first in the queue: FIFO holds
            r = Result(True, f"ready now: {res.copy}" if res.status is ResStatus.READY
                       else f"number {len(t.queue)} in the queue")
        self.publish(events)
        return r

    def cancel(self, reservation_id: int) -> Result:
        res = self.reservations.get(reservation_id)
        if res is None:
            return Result(False, "no such reservation")
        t = self.catalogue.by_isbn[res.isbn]
        events: list[Event] = []
        with t.lock:
            if res.status is ResStatus.WAITING:
                t.queue.remove(res)
            elif res.status is ResStatus.READY:
                c = self.copies[res.copy]
                c.hold = None
                res.status = ResStatus.CANCELLED
                self._shelve(t, c, events)
            else:
                return Result(False, f"reservation is {res.status.value}")
            res.status = ResStatus.CANCELLED
        self.publish(events)
        return Result(True, "cancelled")

    def tick(self) -> None:
        """The daily job: expire holds not picked up, then send "due soon" and "overdue" notices."""
        events: list[Event] = []
        today = self.today()
        for t in list(self.catalogue.by_isbn.values()):
            with t.lock:
                for c in t.copies:
                    if c.status is S.ON_HOLD_SHELF and today > c.hold.pickup_by:
                        gone = c.hold
                        gone.status = ResStatus.EXPIRED
                        c.hold = None
                        events.append(Event("HOLD_EXPIRED", gone.member_id, f"{t.name} was not picked up"))
                        self._shelve(t, c, events)
        for m in list(self.members.values()):
            with m.lock:
                for l in m.open.values():
                    if l.due - timedelta(days=self.rules.due_soon_days) == today:
                        events.append(Event("DUE_SOON", m.id, f"{l.barcode} is due {l.due}"))
                    if l.overdue(today) and not l.overdue_sent:
                        l.overdue_sent = True
                        events.append(Event("OVERDUE", m.id, f"{l.barcode} was due {l.due}"))
        self.publish(events)

    def pay(self, member_id: str, rupees: int) -> Result:
        m = self.members[member_id]
        with m.lock:
            if rupees <= 0 or rupees > m.owes():
                return Result(False, f"pay between Rs 1 and Rs {m.owes()}")
            m.payments.append(Payment(member_id, rupees, self.today()))
            return Result(True, f"owes Rs {m.owes()}")

    def report_lost(self, member_id: str, barcode: str) -> Result:
        """The member reports a borrowed copy lost: the loan closes with an EXAMPLE replacement fee."""
        m, c, t = self.members[member_id], self.copies[barcode], self.title_of(barcode)
        with t.lock, m.lock:
            l = m.open.pop(barcode, None)
            if l is None:
                return Result(False, f"no open loan of {barcode}")
            l.returned_on = self.today()
            c.move(S.LOST)
            c.borrower = None
            m.fines.append(Fine(self.next_id(), member_id, l.id, self.rules.lost_fee_rupees, "LOST", self.today()))
            return Result(True, f"replacement fee Rs {self.rules.lost_fee_rupees}")

    def librarian(self, barcode: str, to: CopyStatus) -> Result:
        """Librarian moves: damaged, repaired, found, withdrawn. Repaired and found copies are shelved."""
        c, t = self.copies[barcode], self.title_of(barcode)
        events: list[Event] = []
        with t.lock:
            if not legal(c.status, to) or c.status in (S.ON_LOAN, S.ON_HOLD_SHELF):
                return Result(False, f"{c.status.value} -> {to.value} is not a librarian move")
            c.move(to)
            if to is S.AVAILABLE:
                self._shelve(t, c, events)       # someone may be waiting
        self.publish(events)
        return Result(True, f"{barcode} is {c.status.value}")

    def publish(self, events: list[Event]) -> None:   # after every lock is released
        for e in events:
            for listener in self.listeners:
                listener(e)

    def check_title(self, t: Title) -> str | None:
        """Invariants of one title, checked by the tests."""
        with t.lock:
            available = False
            for c in t.copies:
                if c.status is S.AVAILABLE:
                    available = True
                if c.status is S.ON_HOLD_SHELF and (c.hold is None or c.hold.status is not ResStatus.READY
                                                    or c.hold.copy != c.barcode):
                    return f"{c.barcode} is on the hold shelf without a ready reservation"
                if c.status is not S.ON_HOLD_SHELF and c.hold is not None:
                    return f"{c.barcode} has a hold but is {c.status.value}"
                if (c.status is S.ON_LOAN) != (c.borrower is not None):
                    return f"{c.barcode} borrower does not match status"
            if available and t.queue:
                return f"a member is waiting while a copy of {t.name} is on the shelf"
            if any(r.status is not ResStatus.WAITING for r in t.queue):
                return "queue holds a reservation that is not waiting"
            return None


# ================= for comparison: the anaemic version of renew =================
@dataclass
class LoanData:
    """A data bag: every field can be set by anyone, no rules."""
    due: date
    renewals: int = 0


def desk_renew(l: LoanData, today: date, someone_waiting: bool) -> str | None:   # the desk wrote every check
    if today > l.due:
        return "overdue"
    if l.renewals >= 2:
        return "limit"
    if someone_waiting:
        return "reserved"
    l.due += timedelta(days=14)
    l.renewals += 1
    return None


def app_renew(l: LoanData, today: date, someone_waiting: bool) -> str | None:    # the app copied two of three
    if today > l.due:
        return "overdue"
    if l.renewals >= 2:
        return "limit"
    l.due += timedelta(days=14)
    l.renewals += 1
    return None


# ================= a clock the tests can move =================
class TestClock:
    def __init__(self, start: date) -> None:
        self.now = start

    def __call__(self) -> date:
        return self.now

    def plus_days(self, n: int) -> None:
        self.now += timedelta(days=n)


# ================= demo and checks =================
HOBBIT, DUNE, ATLAS = "9780261102217", "9780441172719", "9780199543458"
DAY1 = date(2026, 3, 2)


def library(clock: TestClock, log: list[Event] | None) -> LibraryService:
    s = LibraryService(clock, RULES, CappedDailyFine(200))
    s.add_title(HOBBIT, "The Hobbit", ("J. R. R. Tolkien",), frozenset({"fantasy", "classics"}), MediaType.BOOK)
    s.add_title(DUNE, "Dune", ("Frank Herbert",), frozenset({"science fiction", "classics"}), MediaType.BOOK)
    s.add_title(ATLAS, "Oxford Atlas of the World", ("Oxford",), frozenset({"geography"}), MediaType.REFERENCE)
    s.add_copy(HOBBIT, "C-17", "F-TOL")
    s.add_copy(HOBBIT, "C-18", "F-TOL")
    s.add_copy(DUNE, "C-30", "SF-HER")
    s.add_copy(ATLAS, "C-90", "REF-1")
    s.join("M-1", "Asha", MemberType.STUDENT)
    s.join("M-2", "Ben", MemberType.STAFF)
    s.join("M-3", "Chen", MemberType.STUDENT)
    if log is not None:
        s.listeners.append(log.append)
    return s


def kinds(log: list[Event], member: str | None) -> list[str]:
    return [e.kind for e in log if member is None or e.member_id == member]


def flows() -> None:
    clock, log = TestClock(DAY1), []
    s = library(clock, log)
    asha = s.members["M-1"]

    assert s.borrow("M-1", "C-17").ok
    assert asha.open["C-17"].due == DAY1 + timedelta(days=14)
    assert s.borrow("M-1", "C-90").reason == "reference copies stay in the library"
    assert not s.borrow("M-2", "C-17").ok, "a copy on loan cannot be lent again"

    assert s.renew("M-1", "C-17").ok and s.renew("M-1", "C-17").ok
    assert asha.open["C-17"].due == DAY1 + timedelta(days=42)
    assert s.renew("M-1", "C-17").reason.startswith("already renewed 2 times")

    assert s.borrow("M-2", "C-18").ok
    assert s.reserve("M-3", HOBBIT).reason == "number 1 in the queue"
    assert s.renew("M-2", "C-18").reason == "another member has reserved this title"
    assert s.reserve("M-1", HOBBIT).reason == "you already have a copy of this title"
    assert s.reserve("M-3", HOBBIT).reason == "already in the queue"

    clock.plus_days(10)
    assert s.give_back("C-18").reason == "on time"
    c18 = s.copies["C-18"]
    assert c18.status is S.ON_HOLD_SHELF and c18.hold.member_id == "M-3"
    assert c18.hold.pickup_by == DAY1 + timedelta(days=13)
    assert "HOLD_READY" in kinds(log, "M-3")
    assert s.borrow("M-1", "C-18").reason == "C-18 is on the hold shelf for another member"
    assert s.borrow("M-3", "C-18").ok, "the holder picks it up"

    clock.plus_days(37)
    s.tick()
    assert "OVERDUE" in kinds(log, "M-1")
    assert asha.accruing(s.today(), s.fines) == 25, "computed on demand while still out"
    assert s.borrow("M-1", "C-30").reason.startswith("an overdue loan")
    assert s.give_back("C-17").reason == "late: fine Rs 25"
    assert asha.owes() == 25 and asha.fines[0].reason == "LATE"
    assert s.copies["C-17"].status is S.AVAILABLE, "nobody waiting: back on the shelf"

    capped = CappedDailyFine(200)
    assert capped.fine_for(MediaType.DVD, DAY1, DAY1 + timedelta(days=30)) == 200
    assert capped.fine_for(MediaType.BOOK, DAY1, DAY1 + timedelta(days=3)) == 15
    assert capped.fine_for(MediaType.BOOK, DAY1, DAY1 - timedelta(days=3)) == 0, "early is free"

    assert s.borrow("M-1", "C-30").ok
    clock.plus_days(30)
    assert s.give_back("C-30").reason == "late: fine Rs 80"
    assert asha.owes() == 105
    assert s.borrow("M-1", "C-17").reason.startswith("fines of Rs 105 unpaid")
    assert not s.pay("M-1", 200).ok
    assert s.pay("M-1", 10).ok and asha.owes() == 95
    assert s.borrow("M-1", "C-17").ok, "below Rs 100 again"

    s.fines = Amnesty()
    clock.plus_days(40)
    assert s.give_back("C-17").reason == "on time" and asha.owes() == 95
    s.fines = CappedDailyFine(200)
    assert s.members["M-2"].type.max_loans == 5 and asha.type.max_loans == 3
    print("flows: borrow, renew x2 then refused, reserved title not renewable, return -> hold shelf for Chen, "
          "late fine Rs 25, cap Rs 200, blocked at Rs 105 until paid, amnesty: OK")


def holds() -> None:
    clock, log = TestClock(DAY1), []
    s = library(clock, log)
    assert s.borrow("M-1", "C-17").ok and s.borrow("M-1", "C-18").ok
    assert s.reserve("M-2", HOBBIT).ok and s.reserve("M-3", HOBBIT).ok
    ben = next(r for r in s.reservations.values() if r.member_id == "M-2")
    chen = next(r for r in s.reservations.values() if r.member_id == "M-3")

    assert s.give_back("C-17").ok
    assert ben.status is ResStatus.READY and ben.copy == "C-17"
    clock.plus_days(3)
    s.tick()
    assert ben.status is ResStatus.READY, "the last pickup day still counts"
    clock.plus_days(1)
    assert s.borrow("M-2", "C-17").reason.startswith("your hold ended"), "lapsed before the job ran"
    s.tick()
    assert ben.status is ResStatus.EXPIRED and chen.status is ResStatus.READY and chen.copy == "C-17"
    assert "HOLD_EXPIRED" in kinds(log, "M-2")

    assert s.cancel(chen.id).ok
    assert s.copies["C-17"].status is S.AVAILABLE and chen.status is ResStatus.CANCELLED
    assert not s.cancel(chen.id).ok

    assert s.reserve("M-3", HOBBIT).reason == "ready now: C-17"
    assert s.reserve("M-2", HOBBIT).reason == "number 1 in the queue"
    again = next(r for r in s.reservations.values() if r.member_id == "M-2" and r.status is ResStatus.WAITING)
    assert s.cancel(again.id).ok
    assert not s.title_of("C-17").queue

    assert s.reserve("M-2", HOBBIT).ok
    assert s.give_back("C-18", damaged=True).ok and s.copies["C-18"].status is S.IN_REPAIR
    assert s.librarian("C-18", S.AVAILABLE).ok
    assert s.copies["C-18"].status is S.ON_HOLD_SHELF and s.copies["C-18"].hold.member_id == "M-2"

    assert s.borrow("M-1", "C-30").ok
    assert s.report_lost("M-1", "C-30").reason == "replacement fee Rs 500"
    assert s.copies["C-30"].status is S.LOST and s.members["M-1"].owes() == 500
    assert s.librarian("C-30", S.AVAILABLE).ok and s.copies["C-30"].status is S.AVAILABLE
    assert not s.librarian("C-17", S.WITHDRAWN).ok, "a held copy cannot be withdrawn"

    c2, log2 = TestClock(DAY1), []
    s2 = library(c2, log2)
    s2.borrow("M-2", "C-30")
    c2.plus_days(12)
    s2.tick()
    assert kinds(log2, "M-2") == ["BORROWED", "DUE_SOON"]
    for t in s.catalogue.by_isbn.values():
        assert s.check_title(t) is None, s.check_title(t)
    print("holds: Ben's hold expires after 3 days -> Chen; Chen cancels -> shelf; reserve with a copy on the shelf "
          "-> ready now; damaged -> repair -> next in queue; lost fee Rs 500; due-soon notice: OK")


def table_and_search() -> None:
    illegal = 0
    for a in CopyStatus:
        for b in CopyStatus:
            c = Copy("C-1", Isbn(HOBBIT), "X", a)
            try:
                c.move(b)
                ok = True
            except ValueError:
                ok = False
            assert ok == legal(a, b)
            illegal += not ok
    assert illegal == 22, illegal

    cat = library(TestClock(DAY1), None).catalogue
    assert cat.search(Field.AUTHOR, "tolkien")[0].name == "The Hobbit"
    assert len(cat.search(Field.SUBJECT, "Classics")) == 2
    assert len(cat.search(Field.TITLE, "the hobbit")) == 1
    assert not cat.search(Field.TITLE, "hobbit dune"), "every word must match"
    assert not cat.search(Field.TITLE, "  ")

    d = LoanData(DAY1 + timedelta(days=14))
    assert desk_renew(d, DAY1, True) == "reserved"
    assert app_renew(d, DAY1, True) is None, "the app renews a reserved book"
    print(f"table: {illegal} illegal (from, to) pairs refused; search by author, subject and every title word: OK; "
          "anaemic app renewed a reserved loan")


# ---------------- real-thread tests ----------------
def run_all(jobs: list[Callable[[], None]]) -> None:
    go = threading.Barrier(len(jobs))

    def wrap(j: Callable[[], None]) -> Callable[[], None]:
        def run() -> None:
            go.wait()
            j()
        return run
    ts = [threading.Thread(target=wrap(j)) for j in jobs]
    for t in ts:
        t.start()
    for t in ts:
        t.join()


def same_copy_two_desks() -> None:
    rounds, desks = 100, 8
    for _ in range(rounds):
        s = library(TestClock(DAY1), None)
        for i in range(desks):
            s.join(f"M-{10 + i}", f"m{i}", MemberType.STAFF)
        ok: list[int] = []
        jobs = [(lambda mid=f"M-{10 + i}": ok.append(1) if s.borrow(mid, "C-30").ok else None) for i in range(desks)]
        run_all(jobs)
        assert len(ok) == 1 and sum(len(m.open) for m in s.members.values()) == 1, "one copy, one loan"
    print(f"threads: {rounds} rounds x {desks} desks scanning the same copy: exactly one loan each time: OK")


def last_copies() -> None:
    rounds, people = 60, 20
    for _ in range(rounds):
        s = library(TestClock(DAY1), None)
        s.add_copy(HOBBIT, "C-19", "F-TOL")
        for i in range(people):
            s.join(f"M-{10 + i}", f"m{i}", MemberType.STUDENT)
        run_all([(lambda mid=f"M-{10 + i}": s.reserve(mid, HOBBIT)) for i in range(people)])
        t = s.catalogue.by_isbn[Isbn(HOBBIT)]
        ready = [r for r in s.reservations.values() if r.status is ResStatus.READY]
        assert len(ready) == 3 and len({r.copy for r in ready}) == 3, "3 copies, 3 holds, no copy held twice"
        assert len(t.queue) == people - 3
        ids = [r.id for r in t.queue]
        assert ids == sorted(ids)
        assert s.check_title(t) is None, s.check_title(t)
    print(f"threads: {rounds} rounds x {people} members reserving 3 copies at once: 3 holds on 3 different copies, "
          "17 waiting in order: OK")


def returns_racing_reservations() -> None:
    rounds, walk_total = 80, 0
    cs = ["C-17", "C-18", "C-19", "C-20"]
    for _ in range(rounds):
        s = library(TestClock(DAY1), None)
        s.add_copy(HOBBIT, "C-19", "F-TOL")
        s.add_copy(HOBBIT, "C-20", "F-TOL")
        for i, c in enumerate(cs):
            s.join(f"M-{20 + i}", f"out{i}", MemberType.STAFF)
            assert s.borrow(f"M-{20 + i}", c).ok
        for i in range(6):
            s.join(f"M-{30 + i}", f"res{i}", MemberType.STUDENT)
        s.join("M-99", "walk-in", MemberType.STAFF)

        def walk_in() -> None:
            for _ in range(50):
                for c in cs:
                    s.borrow("M-99", c)
        jobs: list[Callable[[], None]] = [(lambda c=c: s.give_back(c)) for c in cs]
        jobs += [(lambda mid=f"M-{30 + i}": s.reserve(mid, HOBBIT)) for i in range(6)]
        jobs.append(walk_in)
        run_all(jobs)
        t = s.catalogue.by_isbn[Isbn(HOBBIT)]
        assert s.check_title(t) is None, s.check_title(t)
        walk = len(s.members["M-99"].open)
        ready = sum(r.status is ResStatus.READY for r in s.reservations.values())
        avail = sum(c.status is S.AVAILABLE for c in t.copies)
        assert walk + ready + avail == 4, "every copy is lent, held or on the shelf"
        assert ready + len(t.queue) == 6, "no reservation lost"
        walk_total += walk
    print(f"threads: {rounds} rounds of 4 returns, 6 reservations and a walk-in at once: no hold lost, nobody waits "
          f"while a copy is on the shelf (walk-in got {walk_total} copies in total): OK")


def one_member_many_desks() -> None:
    rounds = 60
    for _ in range(rounds):
        s = library(TestClock(DAY1), None)
        barcodes = []
        for i in range(8):
            isbn = f"978000000{i:04d}"
            s.add_title(isbn, f"Book {i}", ("A",), frozenset({"x"}), MediaType.BOOK)
            s.add_copy(isbn, f"C-{100 + i}", "X")
            barcodes.append(f"C-{100 + i}")
        run_all([(lambda b=b: s.borrow("M-1", b)) for b in barcodes])
        assert len(s.members["M-1"].open) == 3, "student limit 3"
    print(f"threads: {rounds} rounds of one student at 8 desks: never more than 3 loans: OK")


def listeners_outside_locks() -> None:
    clock = TestClock(DAY1)
    s = library(clock, None)
    calls, bad = [0], [0]

    def listener(e: Event) -> None:
        calls[0] += 1
        bad[0] += sum(t.lock.held_by_me() for t in s.catalogue.by_isbn.values())
        bad[0] += sum(m.lock.held_by_me() for m in s.members.values())
    s.listeners.append(listener)
    s.borrow("M-1", "C-17")
    s.borrow("M-2", "C-18")
    run_all([lambda: s.reserve("M-3", HOBBIT), lambda: s.give_back("C-17"), lambda: s.give_back("C-18")])
    clock.plus_days(30)
    s.tick()
    assert calls[0] >= 4 and bad[0] == 0, (calls, bad)
    print(f"threads: {calls[0]} notices, none sent while a title or member lock was held: OK")


def double_hold_without_lock() -> int:
    """The bug on purpose: two reservations read the same AVAILABLE copy with no lock, then both write."""
    c = Copy("C-17", Isbn(HOBBIT), "F-TOL")
    both_read = threading.Barrier(2)
    held_for: list[str] = []

    def reserve(who: str) -> Callable[[], None]:
        def run() -> None:
            free = c.status is S.AVAILABLE                # check
            both_read.wait()
            if free:                                      # act
                c.status = S.ON_HOLD_SHELF
                held_for.append(who)
        return run
    run_all([reserve("Asha"), reserve("Ben")])
    return len(held_for)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    flows()
    holds()
    table_and_search()
    same_copy_two_desks()
    last_copies()
    returns_racing_reservations()
    one_member_many_desks()
    listeners_outside_locks()
    n = double_hold_without_lock()
    assert n == 2
    print(f"for comparison: no lock, both reservations saw C-17 AVAILABLE, and the one copy was put on the hold "
          f"shelf for {n} members")
    print("library: OK")
