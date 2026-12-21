"""Design an ATM: card, PIN, a withdrawal in two steps, and a cash dispenser chain.

Mirrors code/21-atm/Atm.java and page 21 (Design an ATM).
- rs(), Reply          money is whole paise in an int; refusals are values, not exceptions
- PinPad, PinBlock     the PIN leaves the keypad scrambled; only the bank checks it
- Bank, InMemoryBank   PIN check with a wrong-try counter, available balance, and a two-step
                       withdrawal: hold (reserve) -> confirm (debit) or reverse (release).
                       Every call carries a transaction id, so a retry never takes money twice.
                       One lock per account, because two ATMs and an online transfer can hit
                       the same account at once.
- Link                 the network: a test can lose the next request or the next reply
- Cassette, NoteHandler, CashDispenser
                       a chain of responsibility over the note cassettes (500, 200, 100)
- Journal              the ATM's append-only record, used by recover() after a lost reply
- AtmState             the state pattern: Idle, CardInserted, PinVerified, WithdrawSelected,
                       Dispensing, OutOfService. The base class refuses every event.
- Atm                  the context. Every public method holds the ATM's lock.
What differs in Python:
- There are no sealed types; the six state classes are listed in a union alias.
- The GIL does not make "check the balance, then hold" atomic: a thread can be switched out
  between the two lines, so each account still needs its own threading.Lock.
- hmac.compare_digest is the constant-time compare (Java: MessageDigest.isEqual).
"""
from __future__ import annotations

import hashlib
import hmac
import threading
import time
from dataclasses import dataclass, field
from datetime import date
from enum import Enum
from typing import Callable, Protocol


# ================= money and replies =================
def rs(paise: int) -> str:
    r = f"₹{paise // 100:,}"
    return r if paise % 100 == 0 else f"{r}.{paise % 100:02d}"


def rupees(r: int) -> int:
    return r * 100


@dataclass(frozen=True)
class Reply:
    ok: bool
    text: str


# ================= the PIN =================
@dataclass(frozen=True)
class PinBlock:
    """What leaves the keypad. The ATM software never sees or stores the digits."""
    data: bytes


class PinPad:
    # A real PIN pad encrypts the PIN inside tamper-resistant hardware with keys the ATM
    # software cannot read, and the bank's hardware security module checks it. A SHA-256 of
    # card number and PIN stands in for that here, only so the demo runs.
    @staticmethod
    def encrypt(card: str, digits: str) -> PinBlock:
        return PinBlock(hashlib.sha256(f"{card}:{digits}".encode()).digest())


# ================= the bank (host) side =================
class PinStatus(Enum):
    OK = "ok"
    WRONG = "wrong"
    BLOCKED = "blocked"


@dataclass(frozen=True)
class PinCheck:
    status: PinStatus
    tries_left: int


class Bank(Protocol):
    def verify_pin(self, card: str, pin: PinBlock) -> PinCheck: ...
    def available(self, card: str) -> int: ...
    def hold(self, txn: str, card: str, paise: int) -> Reply: ...
    def confirm(self, txn: str) -> Reply: ...
    def reverse(self, txn: str, card: str, paise: int) -> Reply: ...


class BankTimeout(Exception):
    """Raised by the network when a request or its reply does not arrive in time."""


@dataclass(eq=False)
class Account:
    id: str
    balance: int                                 # paise
    daily_limit: int
    held: int = 0
    withdrawn_today: int = 0
    day: date | None = None
    lock: threading.Lock = field(default_factory=threading.Lock)


@dataclass(eq=False)
class Card:
    number: str
    account: Account
    pin_check: bytes                             # stands in for the bank's PIN verification data
    wrong_tries: int = 0
    blocked: bool = False
    lock: threading.Lock = field(default_factory=threading.Lock)


class HoldStatus(Enum):
    HELD = "held"
    CONFIRMED = "confirmed"
    REVERSED = "reversed"


@dataclass(eq=False)
class Hold:
    txn: str
    amount: int
    status: HoldStatus
    account: Account


class _NoLock:
    def __enter__(self) -> None: ...
    def __exit__(self, *exc: object) -> None: ...


class InMemoryBank:
    MAX_TRIES = 3

    def __init__(self, today: Callable[[], date]) -> None:
        self.cards: dict[str, Card] = {}
        self.holds: dict[str, Hold] = {}         # by transaction id
        self.today = today
        self.lock_accounts = True                # False only in the race demo

    def issue(self, number: str, account: Account, pin: str) -> None:
        self.cards[number] = Card(number, account, PinPad.encrypt(number, pin).data)

    def _locked(self, a: Account) -> threading.Lock | _NoLock:
        return a.lock if self.lock_accounts else _NoLock()

    def _roll_day(self, a: Account) -> None:
        d = self.today()
        if d != a.day:
            a.day, a.withdrawn_today = d, 0

    def verify_pin(self, number: str, pin: PinBlock) -> PinCheck:
        c = self.cards.get(number)
        if c is None:
            return PinCheck(PinStatus.BLOCKED, 0)
        with c.lock:
            if c.blocked:
                return PinCheck(PinStatus.BLOCKED, 0)
            if hmac.compare_digest(c.pin_check, pin.data):     # constant-time compare
                c.wrong_tries = 0
                return PinCheck(PinStatus.OK, self.MAX_TRIES)
            c.wrong_tries += 1
            if c.wrong_tries >= self.MAX_TRIES:
                c.blocked = True
                return PinCheck(PinStatus.BLOCKED, 0)
            return PinCheck(PinStatus.WRONG, self.MAX_TRIES - c.wrong_tries)

    def available(self, number: str) -> int:
        a = self.cards[number].account
        with self._locked(a):
            return a.balance - a.held

    def hold(self, txn: str, number: str, amount: int) -> Reply:
        """Step 1: reserve the money. Nothing leaves the account yet."""
        a = self.cards[number].account
        with self._locked(a):
            h = self.holds.get(txn)
            if h is not None:                    # the same request again: the same answer
                if h.status is HoldStatus.REVERSED:
                    return Reply(False, f"{txn} was reversed")
                return Reply(True, "already held")
            self._roll_day(a)
            if amount > a.balance - a.held:
                return Reply(False, "insufficient funds")
            if a.withdrawn_today + amount > a.daily_limit:
                left = a.daily_limit - a.withdrawn_today
                return Reply(False, f"daily limit {rs(a.daily_limit)}: {rs(left)} left today")
            if not self.lock_accounts:
                time.sleep(0.001)                # widen the check-then-act gap so the demo shows it
            a.held += amount
            a.withdrawn_today += amount
            self.holds[txn] = Hold(txn, amount, HoldStatus.HELD, a)
            return Reply(True, f"held {rs(amount)}")

    def confirm(self, txn: str) -> Reply:
        """Step 2a: the cash went out, so turn the hold into a debit."""
        h = self.holds.get(txn)
        if h is None:
            return Reply(False, f"unknown transaction {txn}")
        a = h.account
        with self._locked(a):
            if h.status is HoldStatus.HELD:
                a.balance -= h.amount
                a.held -= h.amount
                h.status = HoldStatus.CONFIRMED
                return Reply(True, f"debited {rs(h.amount)}")
            if h.status is HoldStatus.CONFIRMED:
                return Reply(True, "already confirmed")
            return Reply(False, f"{txn} was reversed")

    def reverse(self, txn: str, number: str, amount: int) -> Reply:
        """Step 2b: no cash went out, so release the hold. Safe to send more than once."""
        a = self.cards[number].account
        with self._locked(a):
            h = self.holds.get(txn)
            if h is None:                        # the hold never arrived: remember the reversal,
                self.holds[txn] = Hold(txn, 0, HoldStatus.REVERSED, a)   # so a late hold is refused
                return Reply(True, f"nothing was held; {txn} marked reversed")
            if h.status is HoldStatus.HELD:
                a.held -= h.amount
                a.withdrawn_today -= h.amount
                h.status = HoldStatus.REVERSED
                return Reply(True, f"released {rs(h.amount)}")
            if h.status is HoldStatus.REVERSED:
                return Reply(True, "already reversed")
            return Reply(False, f"{txn} is complete: that needs a refund, not a reversal")


class Link:
    """The network between the ATM and the bank. A test can lose the next request or reply."""

    def __init__(self, bank: InMemoryBank) -> None:
        self.bank = bank
        self.lose_request: str | None = None     # "hold", "confirm" or "reverse"
        self.lose_reply: str | None = None

    def _call(self, op: str, fn: Callable[[], Reply]) -> Reply:
        if op == self.lose_request:
            self.lose_request = None
            raise BankTimeout(f"{op}: request lost")
        r = fn()
        if op == self.lose_reply:
            self.lose_reply = None
            raise BankTimeout(f"{op}: reply lost")
        return r

    def verify_pin(self, card: str, pin: PinBlock) -> PinCheck:
        return self.bank.verify_pin(card, pin)

    def available(self, card: str) -> int:
        return self.bank.available(card)

    def hold(self, txn: str, card: str, paise: int) -> Reply:
        return self._call("hold", lambda: self.bank.hold(txn, card, paise))

    def confirm(self, txn: str) -> Reply:
        return self._call("confirm", lambda: self.bank.confirm(txn))

    def reverse(self, txn: str, card: str, paise: int) -> Reply:
        return self._call("reverse", lambda: self.bank.reverse(txn, card, paise))


# ================= the cash dispenser: a chain of responsibility =================
@dataclass(eq=False)
class Cassette:
    note: int                                    # paise: 50000 is a ₹500 note
    count: int


class NoteHandler:
    def __init__(self, cassette: Cassette, nxt: NoteHandler | None) -> None:
        self.cassette = cassette
        self.next = nxt

    def plan(self, amount: int) -> dict[int, int] | None:
        """Notes for amount, or None. Take as many of my notes as fit and pass the rest on;
        if the rest of the chain cannot finish, try one note fewer. Changes nothing."""
        most = min(amount // self.cassette.note, self.cassette.count)
        for k in range(most, -1, -1):
            rest = amount - k * self.cassette.note
            tail = {} if rest == 0 else (self.next.plan(rest) if self.next else None)
            if tail is not None:
                if k:
                    tail[self.cassette.note] = k
                return tail
        return None


class DispenseFailed(Exception):
    pass


class CashDispenser:
    def __init__(self, notes: list[int], counts: list[int]) -> None:
        """notes largest first, e.g. [50000, 20000, 10000]; counts in the same order."""
        self.cassettes = [Cassette(n, c) for n, c in zip(notes, counts)]
        chain: NoteHandler | None = None
        for c in reversed(self.cassettes):
            chain = NoteHandler(c, chain)
        assert chain is not None
        self.chain = chain
        self.jam_next = False                    # a test switch for a note jam

    def plan(self, amount: int) -> dict[int, int] | None:
        return self.chain.plan(amount) if amount > 0 else None

    def dispense(self, plan: dict[int, int]) -> None:
        if self.jam_next:
            self.jam_next = False
            raise DispenseFailed("notes jammed")
        if any(plan.get(c.note, 0) > c.count for c in self.cassettes):
            raise RuntimeError("plan is stale")
        for c in self.cassettes:
            c.count -= plan.get(c.note, 0)

    def total(self) -> int:
        return sum(c.note * c.count for c in self.cassettes)


def notes(plan: dict[int, int]) -> str:
    return " + ".join(f"{rs(n)}×{k}" for n, k in sorted(plan.items(), reverse=True))


# ================= the ATM's journal =================
class Step(Enum):
    STARTED = 1
    REFUSED = 2
    HELD = 3
    DISPENSING = 4
    DISPENSED = 5
    DISPENSE_FAILED = 6
    CONFIRMED = 7
    REVERSED = 8
    CARD_RETAINED = 9


@dataclass(frozen=True)
class Entry:
    txn: str
    step: Step
    card: str
    amount: int


class Journal:
    def __init__(self) -> None:
        self.entries: list[Entry] = []

    def add(self, txn: str, step: Step, card: str, amount: int) -> None:
        self.entries.append(Entry(txn, step, card, amount))

    def last(self, txn: str) -> Step | None:
        s = None
        for e in self.entries:
            if e.txn == txn:
                s = e.step
        return s

    def unfinished(self) -> list[Entry]:
        """Withdrawals that the bank has not yet confirmed or reversed."""
        last_of: dict[str, Entry] = {}
        for e in self.entries:
            if e.amount > 0:
                last_of[e.txn] = e
        done = (Step.CONFIRMED, Step.REVERSED, Step.REFUSED)
        return [e for e in last_of.values() if e.step not in done]


# ================= the ATM's states =================
class AtmState:
    name = "?"

    def insert_card(self, m: Atm, card: str) -> Reply:
        return Reply(False, f"card not taken: the ATM is {self.name}")

    def enter_pin(self, m: Atm, pin: str) -> Reply:
        return Reply(False, f"no PIN expected while {self.name}")

    def balance(self, m: Atm) -> Reply:
        return Reply(False, f"enter your PIN first ({self.name})")

    def withdraw(self, m: Atm) -> Reply:
        return Reply(False, f"cannot start a withdrawal while {self.name}")

    def enter_amount(self, m: Atm, paise: int) -> Reply:
        return Reply(False, f"no amount expected while {self.name}")

    def cash_taken(self, m: Atm) -> Reply:
        return Reply(False, f"no cash is waiting while {self.name}")

    def cancel(self, m: Atm) -> Reply:
        return Reply(False, f"nothing to cancel while {self.name}")

    def service(self, m: Atm) -> Reply:
        return Reply(False, f"finish the customer's session first ({self.name})")

    def restore(self, m: Atm) -> Reply:
        return Reply(False, "the ATM is not out of service")


class Idle(AtmState):
    name = "Idle"

    def insert_card(self, m: Atm, card: str) -> Reply:
        m.state = CardInserted(card)
        return Reply(True, "enter PIN")

    def service(self, m: Atm) -> Reply:
        m.state = OutOfService("service")
        return Reply(True, "out of service")


@dataclass(frozen=True)
class CardInserted(AtmState):
    card: str
    name = "CardInserted"

    def enter_pin(self, m: Atm, digits: str) -> Reply:
        r = m.bank.verify_pin(self.card, PinPad.encrypt(self.card, digits))   # the digits go no further
        if r.status is PinStatus.OK:
            m.state = PinVerified(self.card)
            return Reply(True, "PIN accepted")
        if r.status is PinStatus.WRONG:
            word = "try" if r.tries_left == 1 else "tries"
            return Reply(False, f"wrong PIN: {r.tries_left} {word} left")
        m.retained.append(self.card)             # the card goes into the ATM's capture bin
        m.journal.add("-", Step.CARD_RETAINED, self.card, 0)
        m.state = Idle()
        return Reply(False, "card blocked and kept by the ATM: call your bank")

    def cancel(self, m: Atm) -> Reply:
        return m.end_session(self.card, "card returned")


@dataclass(frozen=True)
class PinVerified(AtmState):
    card: str
    name = "PinVerified"

    def balance(self, m: Atm) -> Reply:
        return Reply(True, f"available {rs(m.bank.available(self.card))}")

    def withdraw(self, m: Atm) -> Reply:
        m.state = WithdrawSelected(self.card)
        return Reply(True, "enter amount")

    def cancel(self, m: Atm) -> Reply:
        return m.end_session(self.card, "card returned")


@dataclass(frozen=True)
class WithdrawSelected(AtmState):
    card: str
    name = "WithdrawSelected"

    def enter_amount(self, m: Atm, amount: int) -> Reply:
        return m.withdraw_cash(self.card, amount)

    def cancel(self, m: Atm) -> Reply:
        m.state = PinVerified(self.card)
        return Reply(True, "back to the menu")


@dataclass(frozen=True)
class Dispensing(AtmState):
    card: str
    txn: str
    name = "Dispensing"

    def cash_taken(self, m: Atm) -> Reply:
        return m.end_session(self.card, "cash taken, card returned")


@dataclass(frozen=True)
class OutOfService(AtmState):
    reason: str
    name = "OutOfService"

    def restore(self, m: Atm) -> Reply:
        if m.dispenser.total() == 0:
            return Reply(False, "load cash first")
        m.state = Idle()
        return Reply(True, "in service")


AnyState = Idle | CardInserted | PinVerified | WithdrawSelected | Dispensing | OutOfService


# ================= the ATM (the context) =================
class Atm:
    MAX_PER_WITHDRAWAL = rupees(10_000)

    def __init__(self, atm_id: str, bank: Bank, dispenser: CashDispenser) -> None:
        self.id = atm_id
        self.bank = bank
        self.dispenser = dispenser
        self.journal = Journal()
        self.ejected: list[str] = []
        self.retained: list[str] = []
        self.state: AtmState = Idle()
        self._seq = 0
        self._lock = threading.RLock()

    def _do(self, fn: Callable[[], Reply]) -> Reply:
        with self._lock:
            return fn()

    def insert_card(self, card: str) -> Reply:
        return self._do(lambda: self.state.insert_card(self, card))

    def enter_pin(self, pin: str) -> Reply:
        return self._do(lambda: self.state.enter_pin(self, pin))

    def balance(self) -> Reply:
        return self._do(lambda: self.state.balance(self))

    def withdraw(self) -> Reply:
        return self._do(lambda: self.state.withdraw(self))

    def enter_amount(self, paise: int) -> Reply:
        return self._do(lambda: self.state.enter_amount(self, paise))

    def cash_taken(self) -> Reply:
        return self._do(lambda: self.state.cash_taken(self))

    def cancel(self) -> Reply:
        return self._do(lambda: self.state.cancel(self))

    def service(self) -> Reply:
        return self._do(lambda: self.state.service(self))

    def restore(self) -> Reply:
        return self._do(lambda: self.state.restore(self))

    def state_name(self) -> str:
        with self._lock:
            return self.state.name

    def end_session(self, card: str, text: str) -> Reply:
        self.ejected.append(card)
        self.state = Idle()
        return Reply(True, text)

    def withdraw_cash(self, card: str, amount: int) -> Reply:
        """The withdrawal: check locally, hold at the bank, dispense, then confirm or reverse."""
        if amount <= 0 or amount > self.MAX_PER_WITHDRAWAL:
            return Reply(False, f"amount must be up to {rs(self.MAX_PER_WITHDRAWAL)}")
        plan = self.dispenser.plan(amount)                        # 1. can I pay it?
        if plan is None:
            return Reply(False, f"this ATM cannot pay {rs(amount)} with its notes: try another amount")
        self._seq += 1
        txn = f"{self.id}-{self._seq}"
        self.journal.add(txn, Step.STARTED, card, amount)          # 2. write first
        try:
            held = self.bank.hold(txn, card, amount)               # 3. reserve
        except BankTimeout:
            self._undo(txn, card, amount)                          # unknown: reverse is safe
            return Reply(False, "no reply from the bank: nothing was taken")
        if not held.ok:
            self.journal.add(txn, Step.REFUSED, card, amount)
            return Reply(False, held.text)
        self.journal.add(txn, Step.HELD, card, amount)
        self.journal.add(txn, Step.DISPENSING, card, amount)
        try:
            self.dispenser.dispense(plan)                          # 4. cash out
        except DispenseFailed:
            self.journal.add(txn, Step.DISPENSE_FAILED, card, amount)
            self._undo(txn, card, amount)
            self.ejected.append(card)
            self.state = OutOfService("cash jam")
            return Reply(False, "could not dispense: nothing was taken, card returned")
        self.journal.add(txn, Step.DISPENSED, card, amount)
        self._finish(txn, card, amount)                            # 5. debit
        self.state = Dispensing(card, txn)
        return Reply(True, f"take {rs(amount)}: {notes(plan)}")

    def _undo(self, txn: str, card: str, amount: int) -> None:
        try:
            if self.bank.reverse(txn, card, amount).ok:
                self.journal.add(txn, Step.REVERSED, card, amount)
        except BankTimeout:
            pass                                 # left unfinished in the journal; recover() sends it again

    def _finish(self, txn: str, card: str, amount: int) -> None:
        try:
            if self.bank.confirm(txn).ok:
                self.journal.add(txn, Step.CONFIRMED, card, amount)
        except BankTimeout:
            pass                                 # the cash is out; recover() confirms later

    def recover(self) -> list[str]:
        """Run at start-up and on a timer: finish what the journal says is unfinished.
        Returns the transactions a person must settle (the journal cannot say if cash went out)."""
        with self._lock:
            suspects = []
            for e in self.journal.unfinished():
                if e.step is Step.DISPENSED:
                    self._finish(e.txn, e.card, e.amount)
                elif e.step is Step.DISPENSING:
                    suspects.append(e.txn)       # settled by counting the cash
                else:
                    self._undo(e.txn, e.card, e.amount)
            return suspects


# ================= demo and checks =================
NOTES = [50000, 20000, 10000]


def cash(fives: int, twos: int, ones: int) -> CashDispenser:
    return CashDispenser(NOTES, [fives, twos, ones])


class World:
    def __init__(self, d: CashDispenser) -> None:
        self.day = date(2026, 1, 5)
        self.bank = InMemoryBank(lambda: self.day)
        self.link = Link(self.bank)
        self.acc = Account("ACC-1", rupees(14_000), rupees(10_000))
        self.bank.issue("4111", self.acc, "1234")
        self.atm = Atm("ATM7", self.link, d)

    def login(self) -> None:
        assert self.atm.insert_card("4111").ok
        assert self.atm.enter_pin("1234").ok


def flows() -> None:
    w = World(cash(40, 10, 10))
    w.login()
    assert w.atm.withdraw().ok
    r = w.atm.enter_amount(rupees(2_500))
    assert r.ok and r.text == "take ₹2,500: ₹500×5", r
    assert w.atm.state_name() == "Dispensing"
    assert w.atm.cash_taken().ok and w.atm.state_name() == "Idle" and w.atm.ejected == ["4111"]
    assert w.acc.balance == rupees(11_500) and w.acc.held == 0
    w.login()
    assert w.atm.balance().text == "available ₹11,500"
    assert w.atm.withdraw().ok
    r = w.atm.enter_amount(rupees(9_000))
    assert not r.ok and r.text.startswith("daily limit") and w.atm.state_name() == "WithdrawSelected", r
    assert w.acc.held == 0
    w.day = date(2026, 1, 6)                     # the limit resets the next day
    assert w.atm.enter_amount(rupees(9_000)).ok
    assert w.atm.cash_taken().ok and w.acc.balance == rupees(2_500)
    w.login()
    w.atm.withdraw()
    r = w.atm.enter_amount(rupees(5_000))
    assert not r.ok and r.text == "insufficient funds"
    assert w.atm.cancel().ok and w.atm.state_name() == "PinVerified"
    assert w.atm.cancel().ok and w.atm.state_name() == "Idle"
    print("flows: withdraw ₹2,500 as ₹500×5, balance, daily limit then next day, no funds, cancel: OK")


def wrong_pins() -> None:
    w = World(cash(20, 10, 10))
    w.atm.insert_card("4111")
    assert w.atm.enter_pin("0000").text == "wrong PIN: 2 tries left"
    assert w.atm.enter_pin("1111").text == "wrong PIN: 1 try left"
    assert w.atm.enter_pin("1234").ok             # right PIN resets the counter
    w.atm.cancel()
    w.atm.insert_card("4111")
    w.atm.enter_pin("0000")
    w.atm.enter_pin("0001")
    r = w.atm.enter_pin("0002")
    assert not r.ok and r.text.startswith("card blocked") and w.atm.retained == ["4111"]
    assert w.atm.state_name() == "Idle" and w.atm.journal.last("-") is Step.CARD_RETAINED
    other = Atm("ATM8", w.bank, cash(5, 5, 5))   # the counter lives at the bank
    other.insert_card("4111")
    assert other.enter_pin("1234").text.startswith("card blocked")
    print("PIN: 2 tries left, 1 try left, right PIN resets, third wrong keeps the card, other ATM refuses: OK")


def dispenser() -> None:
    d = cash(1, 3, 0)
    p = d.plan(rupees(600))
    assert p is not None and notes(p) == "₹200×3"    # plain greedy would be stuck
    assert d.plan(rupees(300)) is None and cash(4, 0, 0).plan(rupees(300)) is None
    p = cash(20, 10, 10).plan(rupees(1_800))
    assert p is not None and notes(p) == "₹500×3 + ₹200×1 + ₹100×1"
    assert cash(2, 0, 5).plan(rupees(50)) is None
    w = World(cash(1, 3, 0))
    w.login()
    w.atm.withdraw()
    r = w.atm.enter_amount(rupees(1_000))
    assert not r.ok and r.text.startswith("this ATM cannot pay") and not w.atm.journal.entries and w.acc.held == 0
    assert w.atm.enter_amount(rupees(600)).ok and w.atm.dispenser.total() == rupees(500)
    print("dispenser: ₹600 from {500x1, 200x3} is 200x3; ₹300 from {500x4} refused before the bank: OK")


def failures() -> None:
    a = World(cash(20, 10, 10))                  # A. the hold request is lost
    a.login(); a.atm.withdraw()
    a.link.lose_request = "hold"
    r = a.atm.enter_amount(rupees(1_000))
    assert not r.ok and r.text.startswith("no reply") and a.acc.balance == rupees(14_000) and a.acc.held == 0
    assert a.atm.journal.last("ATM7-1") is Step.REVERSED and a.atm.dispenser.total() == rupees(13_000)
    assert not a.bank.hold("ATM7-1", "4111", rupees(1_000)).ok     # the late request is refused

    b = World(cash(20, 10, 10))                  # B. the hold reply is lost
    b.login(); b.atm.withdraw()
    b.link.lose_reply = "hold"
    assert not b.atm.enter_amount(rupees(1_000)).ok
    assert b.acc.held == 0 and b.acc.withdrawn_today == 0 and b.bank.holds["ATM7-1"].status is HoldStatus.REVERSED

    c = World(cash(20, 10, 10))                  # C. held, then the notes jam (and the reversal reply is lost)
    c.login(); c.atm.withdraw()
    c.atm.dispenser.jam_next = True
    c.link.lose_reply = "reverse"
    r = c.atm.enter_amount(rupees(1_000))
    assert not r.ok and c.atm.state_name() == "OutOfService" and c.atm.ejected == ["4111"]
    assert c.acc.held == 0 and c.atm.journal.last("ATM7-1") is Step.DISPENSE_FAILED
    assert c.atm.recover() == [] and c.atm.journal.last("ATM7-1") is Step.REVERSED
    assert c.acc.balance == rupees(14_000)

    d = World(cash(20, 10, 10))                  # D. cash out, the confirm reply is lost
    d.login(); d.atm.withdraw()
    d.link.lose_reply = "confirm"
    assert d.atm.enter_amount(rupees(1_000)).ok
    assert d.atm.journal.last("ATM7-1") is Step.DISPENSED and d.acc.balance == rupees(13_000)
    assert d.atm.recover() == [] and d.atm.journal.last("ATM7-1") is Step.CONFIRMED
    assert d.acc.balance == rupees(13_000) and d.acc.held == 0 and not d.atm.journal.unfinished()

    e = World(cash(20, 10, 10))                  # E. cash out, the confirm request is lost
    e.login(); e.atm.withdraw()
    e.link.lose_request = "confirm"
    assert e.atm.enter_amount(rupees(1_000)).ok and e.acc.held == rupees(1_000) and e.acc.balance == rupees(14_000)
    e.atm.recover()
    assert e.acc.balance == rupees(13_000) and e.acc.held == 0

    f = World(cash(20, 10, 10))                  # F. power lost while notes were moving
    f.bank.hold("ATM7-9", "4111", rupees(1_000))
    for s in (Step.STARTED, Step.HELD, Step.DISPENSING):
        f.atm.journal.add("ATM7-9", s, "4111", rupees(1_000))
    assert f.atm.recover() == ["ATM7-9"] and f.acc.held == rupees(1_000)   # left for the cash count
    print("failures: hold lost, hold reply lost, jam + reversal reply lost, confirm reply lost, "
          "confirm lost, power cut mid-dispense flagged: OK")


def every_pair() -> None:
    events = ["insert_card", "enter_pin", "balance", "withdraw", "enter_amount", "cash_taken", "cancel", "service", "restore"]
    allowed = {
        "Idle": {"insert_card", "service"},
        "CardInserted": {"enter_pin", "cancel"},
        "PinVerified": {"balance", "withdraw", "cancel"},
        "WithdrawSelected": {"enter_amount", "cancel"},
        "Dispensing": {"cash_taken"},
        "OutOfService": {"restore"},
    }
    pairs = 0
    for st, ok_events in allowed.items():
        for ev in events:
            w = World(cash(20, 10, 10))
            m = w.atm
            if st == "CardInserted":
                m.insert_card("4111")
            elif st == "PinVerified":
                w.login()
            elif st == "WithdrawSelected":
                w.login(); m.withdraw()
            elif st == "Dispensing":
                w.login(); m.withdraw(); m.enter_amount(rupees(500))
            elif st == "OutOfService":
                m.service()
            assert m.state_name() == st
            calls: dict[str, Callable[[], Reply]] = {
                "insert_card": lambda: m.insert_card("4111"),
                "enter_pin": lambda: m.enter_pin("1234"),
                "balance": m.balance,
                "withdraw": m.withdraw,
                "enter_amount": lambda: m.enter_amount(rupees(500)),
                "cash_taken": m.cash_taken,
                "cancel": m.cancel,
                "service": m.service,
                "restore": m.restore,
            }
            r = calls[ev]()
            assert r.ok == (ev in ok_events), f"{st} + {ev} gave {r}"
            pairs += 1
    print(f"every pair: 6 states x 9 events = {pairs} match the table: OK")


def concurrency() -> None:
    """Two ATMs and an online transfer withdraw from one account at the same time."""
    tries = 300
    bank = InMemoryBank(lambda: date(2026, 1, 5))
    acc = Account("ACC-2", rupees(40_000), rupees(1_000_000))
    bank.issue("5500", acc, "4321")
    atms = [Atm("A", bank, cash(0, 0, tries)), Atm("B", bank, cash(0, 0, tries))]
    wins = {"A": 0, "B": 0, "NET": 0}
    go = threading.Event()

    def customer(m: Atm) -> None:
        go.wait()
        for _ in range(tries):
            m.insert_card("5500")
            m.enter_pin("4321")
            m.withdraw()
            if m.enter_amount(rupees(100)).ok:
                wins[m.id] += 1
                m.cash_taken()
            else:
                m.cancel()
                m.cancel()

    def transfer() -> None:                      # an online transfer: the same two steps
        go.wait()
        for i in range(tries):
            if bank.hold(f"NET-{i}", "5500", rupees(100)).ok and bank.confirm(f"NET-{i}").ok:
                wins["NET"] += 1

    threads = [threading.Thread(target=customer, args=(m,)) for m in atms] + [threading.Thread(target=transfer)]
    for t in threads:
        t.start()
    go.set()
    for t in threads:
        t.join()
    total = sum(wins.values())
    assert total == 400, wins                    # ₹40,000 / ₹100, never more
    assert acc.balance == 0 and acc.held == 0
    for m in atms:                               # every note out was debited once
        assert rupees(tries * 100) - m.dispenser.total() == wins[m.id] * rupees(100)
        assert not m.journal.unfinished() and m.state_name() == "Idle"
    print(f"threads: 2 ATMs + 1 transfer, {3 * tries} tries of ₹100 on ₹40,000: exactly {total} succeeded, balance ₹0: OK")


def last_hundred() -> None:
    """The race at the boundary: three withdrawals of the last ₹100 at the same instant."""
    overdrawn = [0, 0]
    for mode in (0, 1):
        for rnd in range(50):
            bank = InMemoryBank(lambda: date(2026, 1, 5))
            bank.lock_accounts = mode == 0
            acc = Account("ACC-3", rupees(100), rupees(10_000))
            bank.issue("6000", acc, "1111")
            together = threading.Barrier(3)
            wins: list[str] = []

            def run(txn: str) -> None:
                together.wait()
                if bank.hold(txn, "6000", rupees(100)).ok and bank.confirm(txn).ok:
                    wins.append(txn)

            ts = [threading.Thread(target=run, args=(f"R{rnd}-{t}",)) for t in range(3)]
            for t in ts:
                t.start()
            for t in ts:
                t.join()
            if mode == 0:
                assert len(wins) == 1 and acc.balance == 0, f"locked round {rnd}"
            if acc.balance < 0:
                overdrawn[mode] += 1
    assert overdrawn[0] == 0
    print(f"last ₹100, 3 threads x 50 rounds: with the account lock overdrawn 0 times; "
          f"without it {overdrawn[1]} times (varies by run): OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    flows()
    wrong_pins()
    dispenser()
    failures()
    every_pair()
    concurrency()
    last_hundred()
    print("atm: OK")
