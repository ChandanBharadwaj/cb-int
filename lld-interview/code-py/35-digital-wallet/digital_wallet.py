"""Design a digital wallet and payments: wallets, top-ups through a payment provider, transfers between
users, merchant payments with a fee, refunds, withdrawals to a bank.

Mirrors code/35-digital-wallet/DigitalWallet.java and page 35 (Design a digital wallet and payments).
- Money                  whole minor units (paise) in an int, always with its currency. Rs 12.34 is 1234 INR.
- Posting, JournalEntry  the double-entry ledger: postings that add to zero in one currency. Entries are frozen
                         and never edited; a mistake is fixed by a new entry that reverses it.
- Account, Ledger        user, merchant and system accounts. post() locks every account it touches in id order,
                         refuses an overdraft, appends the entry and updates the cached balances in one step.
- IdempotencyStore       key -> fingerprint + result; retries get the stored result; keys expire.
- Payment, PayState      CREATED -> PENDING -> SUCCEEDED / FAILED, SUCCEEDED -> REFUNDED, CREATED -> SUCCEEDED.
- WalletService          top_up, transfer, pay, refund, withdraw, on_webhook, reconcile.
- LimitPolicy            a daily limit per KYC tier, checked under the sender's lock.
What differs in Python:
- Each account has a threading.Lock; locks are taken in sorted id order, the same rule as Java.
- The idempotency store keeps a concurrent.futures.Future per key, so a finished key can replay its result
  or its stored refusal, and a running key is reported as in progress.
- The GIL does not make "check the balance, then take it" one step: the comparison at the end overdraws.
"""
from __future__ import annotations

import random
import threading
from concurrent.futures import Future
from dataclasses import dataclass, field
from enum import Enum
from typing import Callable, TypeVar

R = TypeVar("R")


# ================= money =================
class Currency(Enum):
    INR = "INR"
    USD = "USD"


@dataclass(frozen=True)
class Money:
    """An amount in minor units (paise, cents) with its currency. Never a float."""
    minor: int
    currency: Currency

    @staticmethod
    def inr(rupees: int) -> Money:
        return Money(rupees * 100, Currency.INR)

    @staticmethod
    def paise(p: int) -> Money:
        return Money(p, Currency.INR)

    def _same(self, o: Money) -> None:
        if o.currency is not self.currency:
            raise ValueError(f"currency mismatch: {self.currency.value} and {o.currency.value}")

    def __add__(self, o: Money) -> Money:
        self._same(o)
        return Money(self.minor + o.minor, self.currency)

    def __sub__(self, o: Money) -> Money:
        self._same(o)
        return Money(self.minor - o.minor, self.currency)

    def __neg__(self) -> Money:
        return Money(-self.minor, self.currency)

    def __str__(self) -> str:
        a = abs(self.minor)
        sym = "Rs " if self.currency is Currency.INR else "$"
        return f"{'-' if self.minor < 0 else ''}{sym}{a // 100}.{a % 100:02d}"


def pct(amount: int, bp: int) -> int:
    """amount * bp / 10000, rounded half up. bp is basis points: 200 is 2%."""
    return (amount * bp * 2 + 10_000) // 20_000


# ================= refusals =================
class Refused(Exception):
    """A business rule said no. Stored with the idempotency key, so a retry gets the same answer."""


class InsufficientFunds(Refused):
    pass


class LimitExceeded(Refused):
    pass


class IllegalTransition(Refused):
    pass


class KeyReused(Exception):
    """The same key with a different request (HTTP 422). Not stored."""


class InProgress(Exception):
    """The first request with this key is still running (HTTP 409). Not stored."""


# ================= the double-entry ledger =================
class Kind(Enum):
    USER = "USER"
    MERCHANT = "MERCHANT"
    SYSTEM = "SYSTEM"


@dataclass(frozen=True)
class Posting:
    account: str
    amount: Money


@dataclass(frozen=True)
class JournalEntry:
    seq: int
    txn_id: str
    type: str
    memo: str
    postings: tuple[Posting, ...]
    reverses: str | None = None

    def __post_init__(self) -> None:
        if len(self.postings) < 2:
            raise ValueError("an entry needs at least two postings")
        c = self.postings[0].amount.currency
        if any(p.amount.currency is not c for p in self.postings):
            raise ValueError("one entry, one currency")
        if any(p.amount.minor == 0 for p in self.postings):
            raise ValueError("a posting of zero")
        s = sum(p.amount.minor for p in self.postings)
        if s != 0:
            raise ValueError(f"unbalanced entry: the postings add to {s}, not 0")


class Account:
    def __init__(self, id: str, owner: str, kind: Kind, currency: Currency) -> None:
        self.id, self.owner, self.kind, self.currency = id, owner, kind, currency
        self.lock = threading.Lock()
        self.balance = 0          # cached; guarded by lock; equals the sum of its postings

    def may_go_negative(self) -> bool:
        return self.kind is Kind.SYSTEM


class Ledger:
    def __init__(self) -> None:
        self._accounts: dict[str, Account] = {}
        self._journal: list[JournalEntry] = []          # append-only
        self._by_txn: dict[str, JournalEntry] = {}
        self._jlock = threading.Lock()

    def open(self, id: str, owner: str, kind: Kind, c: Currency) -> Account:
        if id in self._accounts:
            raise ValueError(f"account exists: {id}")
        a = Account(id, owner, kind, c)
        self._accounts[id] = a
        return a

    def account(self, id: str) -> Account:
        a = self._accounts.get(id)
        if a is None:
            raise Refused(f"no such account: {id}")
        return a

    def balance(self, id: str) -> Money:
        a = self.account(id)
        with a.lock:
            return Money(a.balance, a.currency)

    def post(self, txn_id: str, type: str, memo: str, postings: list[Posting], reverses: str | None = None,
             guard: Callable[[], None] | None = None) -> JournalEntry:
        """Posts one balanced entry, all or nothing, at most once per txn_id. Locks in account-id order."""
        draft = JournalEntry(0, txn_id, type, memo, tuple(postings), reverses)     # checks the sum is 0
        touched = sorted({p.account for p in draft.postings})
        accts = [self.account(i) for i in touched]
        for a in accts:                                                            # always in id order
            a.lock.acquire()
        try:
            done = self._by_txn.get(txn_id)
            if done is not None:
                return done
            delta: dict[str, int] = {}
            for p in draft.postings:
                a = self.account(p.account)
                if a.currency is not p.amount.currency:
                    raise Refused(f"{a.id} holds {a.currency.value}, not {p.amount.currency.value}")
                delta[a.id] = delta.get(a.id, 0) + p.amount.minor
            for a in accts:
                if not a.may_go_negative() and a.balance + delta[a.id] < 0:
                    raise InsufficientFunds(f"{a.id} has {Money(a.balance, a.currency)}, needs {Money(-delta[a.id], a.currency)}")
            if guard is not None:
                guard()                                                            # limits, under the same locks
            with self._jlock:
                e = JournalEntry(len(self._journal) + 1, txn_id, type, memo, draft.postings, reverses)
                self._journal.append(e)
                self._by_txn[txn_id] = e
            for a in accts:
                a.balance += delta[a.id]                                           # the cache, in the same step
            return e
        finally:
            for a in reversed(accts):
                a.lock.release()

    def entries(self) -> list[JournalEntry]:
        with self._jlock:
            return list(self._journal)

    def audit(self) -> int:
        """Cached = derived for every account, no user or merchant below zero, each currency adds to zero."""
        replay: dict[str, int] = {}
        for e in self.entries():
            for p in e.postings:
                replay[p.account] = replay.get(p.account, 0) + p.amount.minor
        total: dict[Currency, int] = {}
        for a in list(self._accounts.values()):
            cached = self.balance(a.id).minor
            assert cached == replay.get(a.id, 0), f"{a.id}: cached {cached} != derived {replay.get(a.id)}"
            assert a.may_go_negative() or cached >= 0, f"{a.id} is below zero"
            total[a.currency] = total.get(a.currency, 0) + cached
        assert all(t == 0 for t in total.values()), f"accounts do not add to zero: {total}"
        return len(self._accounts)


# ================= idempotency keys =================
@dataclass
class _KeyEntry:
    fingerprint: str
    created_at: int
    result: Future = field(default_factory=Future)


class IdempotencyStore:
    def __init__(self, ttl_seconds: int) -> None:
        self._ttl = ttl_seconds
        self._keys: dict[str, _KeyEntry] = {}
        self._lock = threading.Lock()

    def run(self, scope: str, key: str, fingerprint: str, now: int, work: Callable[[], R]) -> R:
        k = f"{scope}:{key}"                                       # keys are per caller
        with self._lock:
            old = self._keys.get(k)
            if old is not None and now - old.created_at < self._ttl:
                if old.fingerprint != fingerprint:
                    raise KeyReused(f"key {key} was used for a different request")
                if not old.result.done():
                    raise InProgress(f"key {key} is still being processed")
                return old.result.result()                         # the stored answer, or the stored refusal
            mine = _KeyEntry(fingerprint, now)                     # new or expired: we do the work
            self._keys[k] = mine
        try:
            r = work()
        except Refused as e:                                       # a business answer: keep it
            mine.result.set_exception(e)
            raise
        except Exception as e:                                     # nothing was done: let a retry run
            with self._lock:
                if self._keys.get(k) is mine:
                    del self._keys[k]
            mine.result.set_exception(e)
            raise
        mine.result.set_result(r)
        return r

    def purge(self, now: int) -> int:
        with self._lock:
            old = [k for k, e in self._keys.items() if now - e.created_at >= self._ttl and e.result.done()]
            for k in old:
                del self._keys[k]
            return len(old)


# ================= payments and their states =================
class PayState(Enum):
    CREATED = 0
    PENDING = 1
    SUCCEEDED = 2
    FAILED = 3
    REFUNDED = 4

    def can_move_to(self, nxt: PayState) -> bool:
        return nxt in _MOVES[self]

    def rank(self) -> int:
        return {PayState.CREATED: 0, PayState.PENDING: 1, PayState.SUCCEEDED: 2, PayState.FAILED: 2, PayState.REFUNDED: 3}[self]


_MOVES = {
    PayState.CREATED: {PayState.PENDING, PayState.SUCCEEDED},
    PayState.PENDING: {PayState.SUCCEEDED, PayState.FAILED},
    PayState.SUCCEEDED: {PayState.REFUNDED},
    PayState.FAILED: set(),
    PayState.REFUNDED: set(),
}


class PayKind(Enum):
    TOP_UP = "TOP_UP"
    TRANSFER = "TRANSFER"
    MERCHANT_PAY = "MERCHANT_PAY"
    WITHDRAWAL = "WITHDRAWAL"


class Payment:
    def __init__(self, id: str, kind: PayKind, frm: str, to: str, amount: Money, fee: Money) -> None:
        self.id, self.kind, self.frm, self.to, self.amount, self.fee = id, kind, frm, to, amount, fee
        self.state = PayState.CREATED
        self.provider_ref: str | None = None
        self.refunded = 0
        self.fee_refunded = 0
        self.lock = threading.RLock()
        self.history = ["CREATED"]

    def move(self, nxt: PayState, why: str) -> None:
        with self.lock:
            if not self.state.can_move_to(nxt):
                raise IllegalTransition(f"{self.id}: {self.state.name} cannot become {nxt.name}")
            self.state = nxt
            self.history.append(f"{nxt.name} ({why})")


@dataclass(frozen=True)
class Receipt:
    payment_id: str
    kind: PayKind
    state: PayState
    amount: Money
    entry_seq: int


# ================= the provider, faked =================
@dataclass(frozen=True)
class ProviderEvent:
    event_id: str
    provider_ref: str
    status: PayState
    amount: Money


@dataclass(frozen=True)
class StatementLine:
    provider_ref: str
    status: PayState
    amount: Money


class FakeProvider:
    def __init__(self) -> None:
        self._n = 0
        self._lock = threading.Lock()
        self.calls: list[str] = []

    def _next(self, prefix: str) -> str:
        with self._lock:
            self._n += 1
            return f"{prefix}_{self._n}"

    def charge(self, payment_id: str, card: str, amount: Money) -> str:
        self.calls.append(f"charge {payment_id} {amount}")
        return self._next("pr")

    def payout(self, payment_id: str, bank: str, amount: Money) -> str:
        self.calls.append(f"payout {payment_id} {amount}")
        return self._next("po")


# ================= limits =================
class Tier(Enum):
    """Example tiers. Real limits come from the regulator and the risk team, not from code."""
    MINIMUM = 10_000 * 100
    FULL = 100_000 * 100


DAY = 86_400


class LimitPolicy:
    def __init__(self) -> None:
        self._tiers: dict[str, Tier] = {}
        self._spent: dict[str, tuple[int, int]] = {}

    def set_tier(self, user: str, t: Tier) -> None:
        self._tiers[user] = t

    def check_and_record(self, user: str, amount: Money, now: int) -> None:
        """Called under the sender's account lock, so check and record are one step for that user."""
        t = self._tiers.get(user, Tier.MINIMUM)
        day = now // DAY
        d, s = self._spent.get(user, (day, 0))
        already = s if d == day else 0
        if already + amount.minor > t.value:
            raise LimitExceeded(f"{user} may send {Money.paise(t.value)} a day at tier {t.name}; already sent {Money.paise(already)}")
        self._spent[user] = (day, already + amount.minor)


# ================= the wallet service =================
CLEARING, FEES, PAYOUTS = "sys:topup-clearing", "sys:fees", "sys:payouts"
MERCHANT_FEE_BP = 200   # 2%, an example rate


class WalletService:
    def __init__(self, provider: FakeProvider) -> None:
        self.provider = provider
        self.ledger = Ledger()
        self.keys = IdempotencyStore(24 * 3600)     # 24 hours, an example window
        self.limits = LimitPolicy()
        self.payments: dict[str, Payment] = {}
        self.by_ref: dict[str, Payment] = {}
        self.seen_events: set[str] = set()
        self.review: list[str] = []
        self._ids = 0
        self._id_lock = threading.Lock()
        for a in (CLEARING, FEES, PAYOUTS):
            self.ledger.open(a, "company", Kind.SYSTEM, Currency.INR)

    def _new_id(self) -> str:
        with self._id_lock:
            self._ids += 1
            return f"pay{self._ids}"

    def open_wallet(self, user: str, tier: Tier) -> None:
        self.ledger.open(f"w:{user}", user, Kind.USER, Currency.INR)
        self.limits.set_tier(user, tier)

    def open_merchant(self, m: str) -> None:
        self.ledger.open(f"m:{m}", m, Kind.MERCHANT, Currency.INR)

    def balance(self, acct: str) -> Money:
        return self.ledger.balance(acct)

    @staticmethod
    def _positive(m: Money) -> None:
        if m.minor <= 0:
            raise Refused("the amount must be more than zero")

    @staticmethod
    def _receipt(p: Payment, seq: int) -> Receipt:
        return Receipt(p.id, p.kind, p.state, p.amount, seq)

    def top_up(self, user: str, key: str, amount: Money, card: str, now: int) -> Receipt:
        def work() -> Receipt:
            self._positive(amount)
            self.ledger.account(f"w:{user}")
            p = Payment(self._new_id(), PayKind.TOP_UP, CLEARING, f"w:{user}", amount, Money.paise(0))
            self.payments[p.id] = p
            p.provider_ref = self.provider.charge(p.id, card, amount)   # no entry yet: no money has arrived
            self.by_ref[p.provider_ref] = p
            p.move(PayState.PENDING, "sent to provider")
            return self._receipt(p, 0)
        return self.keys.run(user, key, f"topup|{amount}|{card}", now, work)

    def transfer(self, frm: str, to: str, key: str, amount: Money, now: int) -> Receipt:
        def work() -> Receipt:
            self._positive(amount)
            if frm == to:
                raise Refused("cannot send money to yourself")
            pid = self._new_id()
            e = self.ledger.post(pid, "TRANSFER", f"{frm} to {to}",
                                 [Posting(f"w:{frm}", -amount), Posting(f"w:{to}", amount)],
                                 guard=lambda: self.limits.check_and_record(frm, amount, now))
            p = Payment(pid, PayKind.TRANSFER, f"w:{frm}", f"w:{to}", amount, Money.paise(0))
            self.payments[pid] = p
            p.move(PayState.SUCCEEDED, f"posted as entry {e.seq}")
            return self._receipt(p, e.seq)
        return self.keys.run(frm, key, f"transfer|{to}|{amount}", now, work)

    def pay(self, user: str, merchant: str, key: str, amount: Money, now: int) -> Receipt:
        def work() -> Receipt:
            self._positive(amount)
            fee = Money.paise(pct(amount.minor, MERCHANT_FEE_BP))
            pid = self._new_id()
            e = self.ledger.post(pid, "MERCHANT_PAY", f"{user} pays {merchant}",
                                 [Posting(f"w:{user}", -amount), Posting(f"m:{merchant}", amount - fee), Posting(FEES, fee)],
                                 guard=lambda: self.limits.check_and_record(user, amount, now))
            p = Payment(pid, PayKind.MERCHANT_PAY, f"w:{user}", f"m:{merchant}", amount, fee)
            self.payments[pid] = p
            p.move(PayState.SUCCEEDED, f"posted as entry {e.seq}")
            return self._receipt(p, e.seq)
        return self.keys.run(user, key, f"pay|{merchant}|{amount}", now, work)

    def refund(self, merchant: str, payment_id: str, key: str, amount: Money, now: int) -> Receipt:
        """A NEW entry that reverses all or part of a merchant payment. The fee comes back in proportion."""
        def work() -> Receipt:
            self._positive(amount)
            p = self.payments.get(payment_id)
            if p is None or p.kind is not PayKind.MERCHANT_PAY or p.to != f"m:{merchant}":
                raise Refused(f"no payment {payment_id} to {merchant}")
            with p.lock:
                if p.state is not PayState.SUCCEEDED:
                    raise IllegalTransition(f"{payment_id} is {p.state.name}; only a succeeded payment can be refunded")
                left = p.amount.minor - p.refunded
                if amount.minor > left:
                    raise Refused(f"only {Money.paise(left)} of {payment_id} is left to refund")
                fee_back = (p.fee.minor - p.fee_refunded if amount.minor == left
                            else min(p.fee.minor - p.fee_refunded, p.fee.minor * amount.minor // p.amount.minor))
                legs = [Posting(p.to, Money.paise(-(amount.minor - fee_back)))]
                if fee_back:
                    legs.append(Posting(FEES, Money.paise(-fee_back)))
                legs.append(Posting(p.frm, amount))
                e = self.ledger.post(f"refund-{payment_id}-{p.refunded + amount.minor}", "REFUND",
                                     f"refund of {payment_id}", legs, payment_id)
                p.refunded += amount.minor
                p.fee_refunded += fee_back
                if p.refunded == p.amount.minor:
                    p.move(PayState.REFUNDED, "refunded in full")
                return Receipt(p.id, p.kind, p.state, amount, e.seq)
        return self.keys.run(merchant, key, f"refund|{payment_id}|{amount}", now, work)

    def withdraw(self, user: str, key: str, amount: Money, bank: str, now: int) -> Receipt:
        def work() -> Receipt:
            self._positive(amount)
            pid = self._new_id()
            e = self.ledger.post(pid, "WITHDRAWAL", f"{user} to bank",
                                 [Posting(f"w:{user}", -amount), Posting(PAYOUTS, amount)],
                                 guard=lambda: self.limits.check_and_record(user, amount, now))
            p = Payment(pid, PayKind.WITHDRAWAL, f"w:{user}", PAYOUTS, amount, Money.paise(0))
            self.payments[pid] = p
            p.provider_ref = self.provider.payout(pid, bank, amount)
            self.by_ref[p.provider_ref] = p
            p.move(PayState.PENDING, "payout sent")
            return self._receipt(p, e.seq)
        return self.keys.run(user, key, f"withdraw|{amount}|{bank}", now, work)

    def on_webhook(self, ev: ProviderEvent) -> str:
        """A provider callback: may come twice, late, or out of order. Each outcome is applied once."""
        if ev.event_id in self.seen_events:
            return "duplicate event, ignored"
        p = self.by_ref.get(ev.provider_ref)
        if p is None:
            self.review.append(f"unknown reference {ev.provider_ref}")
            return "unknown payment, sent to review"
        with p.lock:
            if ev.event_id in self.seen_events:
                return "duplicate event, ignored"
            self.seen_events.add(ev.event_id)
            now, nxt = p.state, ev.status
            if now is nxt:
                return f"already {now.name}, nothing to do"
            if nxt.rank() < now.rank():
                return f"stale: {now.name} is further along than {nxt.name}, ignored"
            if not now.can_move_to(nxt):
                self.review.append(f"{p.id}: {nxt.name} arrived after {now.name}")
                return f"conflict: {now.name} cannot become {nxt.name}, sent to review"
            if ev.amount != p.amount:
                self.review.append(f"{p.id}: provider says {ev.amount}, we asked for {p.amount}")
                return "amount differs, sent to review"
            if p.kind is PayKind.TOP_UP and nxt is PayState.SUCCEEDED:
                self.ledger.post(f"topup-{p.id}", "TOP_UP", f"card top-up {p.provider_ref}",
                                 [Posting(CLEARING, -p.amount), Posting(p.to, p.amount)])
            if p.kind is PayKind.WITHDRAWAL and nxt is PayState.FAILED:
                self.ledger.post(f"reversal-{p.id}", "REVERSAL", f"payout failed {p.provider_ref}",
                                 [Posting(PAYOUTS, -p.amount), Posting(p.frm, p.amount)], p.id)
            p.move(nxt, f"webhook {ev.event_id}")
            return f"applied: {now.name} -> {nxt.name}"

    def reconcile(self, statement: list[StatementLine]) -> list[str]:
        found: list[str] = []
        seen: set[str] = set()
        for s in statement:
            seen.add(s.provider_ref)
            p = self.by_ref.get(s.provider_ref)
            if p is None:
                found.append(f"provider has {s.provider_ref}, we do not")
                continue
            if s.amount != p.amount:
                found.append(f"{p.id}: amount {s.amount} vs {p.amount}")
                continue
            if p.state is s.status or (p.state is PayState.REFUNDED and s.status is PayState.SUCCEEDED):
                continue
            r = self.on_webhook(ProviderEvent(f"recon-{s.provider_ref}", s.provider_ref, s.status, s.amount))
            found.append(f"{p.id}: " + (f"missed webhook, {r}" if r.startswith("applied") else r))
        for p in list(self.payments.values()):
            if p.provider_ref and p.provider_ref not in seen and p.state is not PayState.PENDING:
                found.append(f"{p.id}: we say {p.state.name}, the statement has no line")
        self.review.extend(f for f in found if "missed webhook" not in f)
        return found


# ================= demo flows =================
T0 = 1_000 * DAY


def wallet() -> WalletService:
    w = WalletService(FakeProvider())
    w.open_wallet("asha", Tier.FULL)
    w.open_wallet("ravi", Tier.MINIMUM)
    w.open_merchant("cafe")
    return w


def ref_of(w: WalletService, r: Receipt) -> str:
    ref = w.payments[r.payment_id].provider_ref
    assert ref is not None
    return ref


def flows() -> None:
    w = wallet()
    t = w.top_up("asha", "k1", Money.inr(500), "card-4242", T0)
    assert t.state is PayState.PENDING and w.balance("w:asha").minor == 0
    assert w.on_webhook(ProviderEvent("ev1", ref_of(w, t), PayState.SUCCEEDED, Money.inr(500))).startswith("applied")
    assert w.balance("w:asha") == Money.inr(500) and w.balance(CLEARING) == Money.inr(-500)
    tr = w.transfer("asha", "ravi", "k2", Money.inr(200), T0 + 60)
    assert tr.state is PayState.SUCCEEDED and w.balance("w:ravi") == Money.inr(200)
    pay = w.pay("asha", "cafe", "k3", Money.inr(100), T0 + 120)
    assert w.balance("m:cafe") == Money.inr(98) and w.balance(FEES) == Money.inr(2)
    original = w.ledger.entries()[2]
    rf = w.refund("cafe", pay.payment_id, "r1", Money.inr(100), T0 + 180)
    assert rf.state is PayState.REFUNDED and w.balance("w:asha") == Money.inr(300) and w.balance("m:cafe").minor == 0
    assert w.ledger.entries()[2] == original and w.ledger.entries()[3].reverses == pay.payment_id
    wd = w.withdraw("ravi", "k4", Money.inr(150), "bank-ravi", T0 + 240)
    assert wd.state is PayState.PENDING and w.balance("w:ravi") == Money.inr(50) and w.balance(PAYOUTS) == Money.inr(150)
    n = w.ledger.audit()
    print(f"balances: asha {w.balance('w:asha')}, ravi {w.balance('w:ravi')}, cafe {w.balance('m:cafe')}, "
          f"clearing {w.balance(CLEARING)}, fees {w.balance(FEES)}, payouts {w.balance(PAYOUTS)}; {n} accounts add to Rs 0.00: OK")
    assert w.on_webhook(ProviderEvent("ev2", ref_of(w, wd), PayState.FAILED, Money.inr(150))).startswith("applied")
    assert w.balance("w:ravi") == Money.inr(200) and w.balance(PAYOUTS).minor == 0
    assert w.payments[wd.payment_id].state is PayState.FAILED
    w.ledger.audit()
    print("flows: top-up, transfer, merchant payment with fee, refund as a reversing entry, withdrawal, failed payout reversed: OK")


def expect(exc: type[BaseException], fn: Callable[[], object]) -> None:
    try:
        fn()
    except exc:
        return
    raise AssertionError(f"expected {exc.__name__}")


def edge_cases() -> None:
    w = wallet()
    ref = ref_of(w, w.top_up("asha", "k1", Money.inr(1_000), "card", T0))
    w.on_webhook(ProviderEvent("e1", ref, PayState.SUCCEEDED, Money.inr(1_000)))
    a = w.transfer("asha", "ravi", "t1", Money.inr(100), T0)
    b = w.transfer("asha", "ravi", "t1", Money.inr(100), T0 + 5)
    assert a == b and w.balance("w:ravi") == Money.inr(100)
    expect(KeyReused, lambda: w.transfer("asha", "ravi", "t1", Money.inr(300), T0 + 10))
    w.top_up("ravi", "t1", Money.inr(5), "card-r", T0)                          # another user's "t1"
    expect(InsufficientFunds, lambda: w.transfer("ravi", "asha", "t2", Money.inr(500), T0))
    w.transfer("asha", "ravi", "t3", Money.inr(500), T0)
    expect(InsufficientFunds, lambda: w.transfer("ravi", "asha", "t2", Money.inr(500), T0 + 30))   # stored refusal
    assert w.balance("w:ravi") == Money.inr(600)
    c = w.transfer("asha", "ravi", "t1", Money.inr(100), T0 + 25 * 3600)         # expired key: a new request
    assert c.payment_id != a.payment_id and w.balance("w:ravi") == Money.inr(700)
    assert w.keys.purge(T0 + 25 * 3600) > 0
    print("idempotency: retry returns the same receipt; other body refused; refusal stored; key expires after 24 h: OK")

    r2 = ref_of(w, w.top_up("asha", "k9", Money.inr(50), "card", T0))
    ok = ProviderEvent("e9", r2, PayState.SUCCEEDED, Money.inr(50))
    assert w.on_webhook(ok).startswith("applied")
    assert w.on_webhook(ok).startswith("duplicate")
    assert w.on_webhook(ProviderEvent("e10", r2, PayState.SUCCEEDED, Money.inr(50))).startswith("already")
    assert w.on_webhook(ProviderEvent("e8", r2, PayState.PENDING, Money.inr(50))).startswith("stale")
    assert w.on_webhook(ProviderEvent("e11", r2, PayState.FAILED, Money.inr(50))).startswith("conflict")
    assert w.on_webhook(ProviderEvent("e12", "pr_999", PayState.SUCCEEDED, Money.inr(1))).startswith("unknown")
    assert w.balance("w:asha") == Money.inr(1_000 - 100 - 500 - 100 + 50) and len(w.review) == 2
    print("webhooks: duplicate ignored, already-there is a no-op, stale ignored, conflict and unknown sent to review: OK")

    lost = w.top_up("ravi", "k10", Money.inr(70), "card-r", T0)
    found = w.reconcile([StatementLine(ref_of(w, lost), PayState.SUCCEEDED, Money.inr(70)),
                         StatementLine(ref, PayState.SUCCEEDED, Money.inr(1_000)),
                         StatementLine("pr_777", PayState.SUCCEEDED, Money.inr(9))])
    assert w.payments[lost.payment_id].state is PayState.SUCCEEDED
    assert any("missed webhook" in f for f in found) and any("pr_777" in f for f in found)
    print("reconcile: missed webhook applied from the statement, unknown line sent to review: OK")

    p = Payment("x", PayKind.TOP_UP, "a", "b", Money.inr(1), Money.inr(0))
    expect(IllegalTransition, lambda: p.move(PayState.REFUNDED, "t"))
    p.move(PayState.PENDING, "t")
    p.move(PayState.FAILED, "t")
    expect(IllegalTransition, lambda: p.move(PayState.SUCCEEDED, "t"))

    cafe = w.pay("asha", "cafe", "p1", Money.paise(33_333), T0)                   # fee 2% = Rs 6.67
    assert w.balance(FEES) == Money.paise(667)
    w.refund("cafe", cafe.payment_id, "r1", Money.paise(10_000), T0)
    expect(Refused, lambda: w.refund("cafe", cafe.payment_id, "r2", Money.paise(30_000), T0))
    rest = w.refund("cafe", cafe.payment_id, "r3", Money.paise(23_333), T0)
    assert rest.state is PayState.REFUNDED and w.balance("m:cafe").minor == 0 and w.balance(FEES).minor == 0
    expect(IllegalTransition, lambda: w.refund("cafe", cafe.payment_id, "r4", Money.paise(1), T0))

    v = wallet()
    rr = ref_of(v, v.top_up("ravi", "k", Money.inr(20_000), "card", T0))
    v.on_webhook(ProviderEvent("e", rr, PayState.SUCCEEDED, Money.inr(20_000)))
    v.transfer("ravi", "asha", "l1", Money.inr(9_000), T0 + 100)
    expect(LimitExceeded, lambda: v.transfer("ravi", "asha", "l2", Money.inr(2_000), T0 + 200))
    assert v.balance("w:ravi") == Money.inr(11_000)
    v.transfer("ravi", "asha", "l3", Money.inr(2_000), T0 + DAY + 1)
    expect(ValueError, lambda: JournalEntry(1, "bad", "X", "", (Posting("a", Money.inr(5)), Posting("b", Money.inr(-4)))))
    expect(ValueError, lambda: JournalEntry(1, "bad", "X", "", (Posting("a", Money.inr(5)), Posting("b", Money(-500, Currency.USD)))))
    expect(InsufficientFunds, lambda: v.transfer("asha", "ravi", "o1", Money.inr(1_000_000), T0))
    expect(Refused, lambda: v.transfer("asha", "asha", "o2", Money.inr(1), T0))
    w.ledger.audit()
    v.ledger.audit()
    print("edges: illegal states refused; partial refunds add up, fee returned; daily limit per tier; unbalanced or mixed-currency entry refused: OK")


# ================= real threads =================
def funded(users: int, rupees: int) -> WalletService:
    w = WalletService(FakeProvider())
    w.open_merchant("cafe")
    for i in range(users):
        w.open_wallet(f"u{i}", Tier.FULL)
        ref = ref_of(w, w.top_up(f"u{i}", "seed", Money.inr(rupees), "card", T0))
        w.on_webhook(ProviderEvent(f"seed{i}", ref, PayState.SUCCEEDED, Money.inr(rupees)))
    return w


def run_all(jobs: list[Callable[[], None]], seconds: float) -> bool:
    go = threading.Barrier(len(jobs))

    def wrap(fn: Callable[[], None]) -> Callable[[], None]:
        def run() -> None:
            go.wait()
            fn()
        return run
    ts = [threading.Thread(target=wrap(j), daemon=True) for j in jobs]
    for t in ts:
        t.start()
    for t in ts:
        t.join(seconds)
    return not any(t.is_alive() for t in ts)


def concurrency() -> None:
    # 1. 30 payments of Rs 100 from Rs 1,000 at once: exactly 10 succeed, never below zero
    w = funded(1, 1_000)
    won, lost = [], []

    def buy(i: int) -> Callable[[], None]:
        def run() -> None:
            try:
                w.pay("u0", "cafe", f"buy{i}", Money.inr(100), T0)
                won.append(i)
            except InsufficientFunds:
                lost.append(i)
        return run
    assert run_all([buy(i) for i in range(30)], 20)
    assert len(won) == 10 and len(lost) == 20 and w.balance("w:u0").minor == 0 and w.balance("m:cafe") == Money.inr(980)
    w.ledger.audit()
    print("threads: 30 payments of Rs 100 from Rs 1000 at once: 10 paid, 20 refused, balance Rs 0.00, never negative: OK")

    # 2. random transfers in both directions among eight wallets
    r = funded(8, 1_000)

    def mover(seed: int) -> Callable[[], None]:
        def run() -> None:
            rnd = random.Random(seed)
            for i in range(1_500):
                a = rnd.randrange(8)
                b = rnd.randrange(7)
                b += b >= a
                try:
                    r.transfer(f"u{a}", f"u{b}", f"t{seed}-{i}", Money.paise(100 + rnd.randrange(10_000)), T0)
                except Refused:
                    pass
        return run
    assert run_all([mover(s) for s in range(6)], 60), "a transfer thread did not finish: deadlock?"
    assert sum(r.balance(f"w:u{i}").minor for i in range(8)) == Money.inr(8_000).minor
    n = r.ledger.audit()
    print(f"threads: 6 threads x 1500 random transfers: users still hold Rs 8000.00, {n} accounts add to 0, every cached balance = its entries: OK")

    # 3. A -> B and B -> A at once: finishes, total unchanged
    o = funded(2, 1_000)

    def one_way(frm: str, to: str, tag: str) -> Callable[[], None]:
        def run() -> None:
            for i in range(3_000):
                try:
                    o.transfer(frm, to, f"{tag}{i}", Money.inr(1), T0)
                except InsufficientFunds:
                    pass
        return run
    assert run_all([one_way("u0", "u1", "ab"), one_way("u1", "u0", "ba")], 60), "opposite transfers deadlocked"
    assert o.balance("w:u0") + o.balance("w:u1") == Money.inr(2_000)
    o.ledger.audit()
    print("threads: A->B and B->A x 3000 each at once: finished, locks taken in id order, A + B = Rs 2000.00: OK")

    # 4. each request sent four times at once with the same key: money moves once per key
    d = funded(2, 1_000)
    got: dict[str, set[str]] = {}
    got_lock = threading.Lock()

    def tap(key: str) -> Callable[[], None]:
        def run() -> None:
            try:
                pid = d.transfer("u0", "u1", key, Money.inr(1), T0).payment_id
                with got_lock:
                    got.setdefault(key, set()).add(pid)
            except InProgress:
                pass
        return run
    assert run_all([tap(f"tap{i}") for i in range(50) for _ in range(4)], 20)
    for i in range(50):
        again = d.transfer("u0", "u1", f"tap{i}", Money.inr(1), T0 + 1)
        s = got.get(f"tap{i}", set())
        assert len(s) <= 1 and (not s or again.payment_id in s)
    assert d.balance("w:u1") == Money.inr(1_050) and sum(1 for e in d.ledger.entries() if e.type == "TRANSFER") == 50
    print("threads: 50 requests x 4 copies with the same key: 50 transfers, one receipt per key: OK")

    # 5. each success webhook delivered four times at once: credited once
    h = funded(1, 1)
    refs = [ref_of(h, h.top_up("u0", f"top{i}", Money.inr(10), "card", T0)) for i in range(30)]
    jobs: list[Callable[[], None]] = []
    for ref in refs:
        for c in range(4):
            eid = f"ev-{ref}" if c < 3 else f"ev2-{ref}"
            jobs.append(lambda ref=ref, eid=eid: (h.on_webhook(ProviderEvent(eid, ref, PayState.SUCCEEDED, Money.inr(10))), None)[1])
    assert run_all(jobs, 20)
    assert h.balance("w:u0") == Money.inr(1 + 300)
    h.ledger.audit()
    print("threads: 30 top-ups, each success webhook sent 4 times at once: each credited once, Rs 301.00: OK")


def overdraw_without_lock() -> int:
    """Check, then act, with no lock: both payments see Rs 500 before either takes Rs 400."""
    balance = [50_000]
    both_checked = threading.Barrier(2)
    lock = threading.Lock()

    def pay() -> None:
        if balance[0] >= 40_000:            # check
            both_checked.wait()
            with lock:
                balance[0] -= 40_000         # act, on an old answer
    assert run_all([pay, pay], 10)
    return balance[0]


def stuck_with_opposite_lock_order() -> int:
    a, b = threading.Lock(), threading.Lock()
    both_hold_one = threading.Barrier(2)
    both_tried = threading.Barrier(2)
    stuck = []

    def lock_both(first: threading.Lock, second: threading.Lock) -> None:
        with first:
            both_hold_one.wait()
            if second.acquire(timeout=0.2):
                second.release()
            else:
                stuck.append(1)
            both_tried.wait(timeout=1)       # hold the first lock until both have tried
    assert run_all([lambda: lock_both(a, b), lambda: lock_both(b, a)], 10)
    return len(stuck)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    flows()
    edge_cases()
    concurrency()
    left = overdraw_without_lock()
    assert left == -30_000
    print(f"for comparison: check, then pay, no lock: two Rs 400 payments from Rs 500 leave {Money.paise(left)}")
    s = stuck_with_opposite_lock_order()
    assert s == 2
    print(f"for comparison: A->B locks A then B, B->A locks B then A: {s} of 2 threads stuck waiting (deadlock)")
    print("digital_wallet: OK")
