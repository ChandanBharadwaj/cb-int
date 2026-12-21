"""A testable transfer service, and a hand-written test suite showing the kinds of test double.

Mirrors code/12-contracts-testing/WalletTests.java and page 12 (Contracts, errors,
extensibility and testing).
The service receives its four seams: a store, a notifier, a clock and an id generator.
Fakes (InMemoryStore, Outbox, FakeClock, sequence ids), stubs (DownStore, SILENT), a mock
(MockNotifier) and a spy (SpyNotifier) are written by hand, as in Java.
What differs in Python:
- The clock is any callable returning an aware datetime; the id generator is any callable
  returning a str. A test passes a FakeClock object and itertools.count.
- The standard library has unittest.mock, so the receipt test is also written with
  Mock(spec=...) (a mock) and Mock(wraps=...) (a spy) to show the same ideas in a library.
- There is no checked exception; the store raises StoreError and the service translates it
  with `raise ... from e`.
"""
from __future__ import annotations

import itertools
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from typing import Callable, Protocol
from unittest import mock


# ---------------- the code under test ----------------
@dataclass(frozen=True)
class Transfer:
    id: str
    src: str
    dst: str
    paise: int
    at: datetime


@dataclass(frozen=True)
class Done:
    transfer: Transfer


@dataclass(frozen=True)
class Rejected:
    reason: str


Result = Done | Rejected


class StoreError(Exception):
    pass


class WalletUnavailable(Exception):
    pass


class WalletStore(Protocol):
    def balance(self, account: str) -> int: ...
    def sent_on(self, account: str, day: date) -> int: ...
    def apply(self, t: Transfer) -> None: ...


class Notifier(Protocol):
    def send(self, user: str, text: str) -> None: ...


Clock = Callable[[], datetime]
IdGenerator = Callable[[], str]


class TransferService:
    DAILY_LIMIT = 10_000_00                  # Rs 10,000 in paise

    def __init__(self, store: WalletStore, notifier: Notifier, clock: Clock, ids: IdGenerator) -> None:
        for name, dep in (("store", store), ("notifier", notifier), ("clock", clock), ("ids", ids)):
            if dep is None:
                raise TypeError(f"{name} is required")
        self._store, self._notifier, self._clock, self._ids = store, notifier, clock, ids

    def transfer(self, src: str, dst: str, paise: int) -> Result:
        if src is None or dst is None:
            raise TypeError("src and dst are required")
        if paise <= 0:
            raise ValueError(f"amount must be positive: {paise}")
        if src == dst:
            raise ValueError("src and dst are the same account")

        now = self._clock()                      # never datetime.now() in here
        if self._store.sent_on(src, now.date()) + paise > self.DAILY_LIMIT:
            return Rejected("daily limit")
        if self._store.balance(src) < paise:
            return Rejected("insufficient funds")

        t = Transfer(self._ids(), src, dst, paise, now)
        try:
            self._store.apply(t)
        except StoreError as e:
            raise WalletUnavailable(f"transfer {t.id} not saved") from e
        self.notify_done(t)
        return Done(t)

    def notify_done(self, t: Transfer) -> None:
        self._notifier.send(t.src, f"Sent Rs {t.paise // 100} to {t.dst}, ref {t.id}")


class BuggyTransferService(TransferService):
    """A bug a refactor might add: the receipt goes out twice."""
    def notify_done(self, t: Transfer) -> None:
        super().notify_done(t)
        super().notify_done(t)


class WrongTextTransferService(TransferService):
    """Another bug: the reference is dropped from the receipt text."""
    def notify_done(self, t: Transfer) -> None:
        self._notifier.send(t.src, f"Sent Rs {t.paise // 100} to {t.dst}")


# ---------------- fakes ----------------
@dataclass
class InMemoryStore:
    balances: dict[str, int] = field(default_factory=dict)
    done: list[Transfer] = field(default_factory=list)

    def with_(self, account: str, paise: int) -> InMemoryStore:
        self.balances[account] = paise
        return self

    def balance(self, account: str) -> int:
        return self.balances.get(account, 0)

    def sent_on(self, account: str, day: date) -> int:
        return sum(t.paise for t in self.done if t.src == account and t.at.date() == day)

    def apply(self, t: Transfer) -> None:
        self.balances[t.src] = self.balance(t.src) - t.paise
        self.balances[t.dst] = self.balance(t.dst) + t.paise
        self.done.append(t)


class Outbox:
    def __init__(self) -> None:
        self.messages: list[str] = []

    def send(self, user: str, text: str) -> None:
        self.messages.append(f"{user}: {text}")


class FakeClock:
    def __init__(self, iso: str) -> None:
        self.now = datetime.fromisoformat(iso)

    def __call__(self) -> datetime:
        return self.now

    def advance(self, d: timedelta) -> None:
        self.now += d


def sequence_ids() -> IdGenerator:
    counter = itertools.count(1)
    return lambda: f"TX-{next(counter)}"


# ---------------- stubs ----------------
class DownStore:
    def balance(self, account: str) -> int:
        return 5_000_00

    def sent_on(self, account: str, day: date) -> int:
        return 0

    def apply(self, t: Transfer) -> None:
        raise StoreError("disk full")


class _Silent:
    def send(self, user: str, text: str) -> None:
        pass


SILENT = _Silent()


# ---------------- mock and spy, by hand ----------------
class MockNotifier:
    def __init__(self) -> None:
        self._expected: list[str] = []
        self._calls = 0

    def expect(self, user: str, text: str) -> MockNotifier:
        self._expected.append(f"{user}: {text}")
        return self

    def send(self, user: str, text: str) -> None:
        got = f"{user}: {text}"
        if self._calls >= len(self._expected):
            raise AssertionError(f"unexpected call {self._calls + 1}: {got}")
        if self._expected[self._calls] != got:
            raise AssertionError(f"expected {self._expected[self._calls]} but got {got}")
        self._calls += 1

    def verify(self) -> None:
        if self._calls != len(self._expected):
            raise AssertionError(f"expected {len(self._expected)} call(s), got {self._calls}")


class SpyNotifier:
    def __init__(self, real: Notifier) -> None:
        self.real = real
        self.calls: list[str] = []

    def send(self, user: str, text: str) -> None:
        self.calls.append(f"{user}: {text}")
        self.real.send(user, text)


# ---------------- a tiny test runner ----------------
NOON = "2026-03-02T12:00:00+00:00"
Maker = Callable[..., TransferService]


def passes(fn: Callable[[], None]) -> bool:
    try:
        fn()
        return True
    except AssertionError:
        return False


def raises(kind: type[BaseException], fn: Callable[[], object]) -> BaseException:
    try:
        fn()
    except kind as e:
        return e
    raise AssertionError(f"expected {kind.__name__}")


def receipt_test_with_stub(make: Maker) -> None:
    store = InMemoryStore().with_("asha", 1_000_00)
    make(store, SILENT, FakeClock(NOON), sequence_ids()).transfer("asha", "ravi", 250_00)
    assert store.balance("ravi") == 250_00


def receipt_test_with_fake(make: Maker) -> None:
    outbox = Outbox()
    make(InMemoryStore().with_("asha", 1_000_00), outbox, FakeClock(NOON), sequence_ids()).transfer("asha", "ravi", 250_00)
    assert outbox.messages == ["asha: Sent Rs 250 to ravi, ref TX-1"], outbox.messages


def receipt_test_with_mock(make: Maker) -> None:
    m = MockNotifier().expect("asha", "Sent Rs 250 to ravi, ref TX-1")
    make(InMemoryStore().with_("asha", 1_000_00), m, FakeClock(NOON), sequence_ids()).transfer("asha", "ravi", 250_00)
    m.verify()


def receipt_test_with_spy(make: Maker) -> None:
    real = Outbox()
    spy = SpyNotifier(real)
    make(InMemoryStore().with_("asha", 1_000_00), spy, FakeClock(NOON), sequence_ids()).transfer("asha", "ravi", 250_00)
    assert len(spy.calls) == 1, f"send called {len(spy.calls)} times"
    assert real.messages == spy.calls


def receipt_test_with_unittest_mock(make: Maker) -> None:
    m = mock.Mock(spec=Outbox)                       # a mock from the standard library
    make(InMemoryStore().with_("asha", 1_000_00), m, FakeClock(NOON), sequence_ids()).transfer("asha", "ravi", 250_00)
    m.send.assert_called_once_with("asha", "Sent Rs 250 to ravi, ref TX-1")


def receipt_test_with_unittest_spy(make: Maker) -> None:
    real = Outbox()
    spy = mock.Mock(wraps=real)                       # records calls, then runs the real method
    make(InMemoryStore().with_("asha", 1_000_00), spy, FakeClock(NOON), sequence_ids()).transfer("asha", "ravi", 250_00)
    assert spy.send.call_count == 1, f"send called {spy.send.call_count} times"
    assert real.messages == ["asha: Sent Rs 250 to ravi, ref TX-1"]


def test_moves_money() -> None:
    store = InMemoryStore().with_("asha", 1_000_00)
    r = TransferService(store, Outbox(), FakeClock(NOON), sequence_ids()).transfer("asha", "ravi", 250_00)
    assert isinstance(r, Done) and r.transfer.id == "TX-1"
    assert store.balance("asha") == 750_00 and store.balance("ravi") == 250_00


def test_insufficient_funds() -> None:
    store = InMemoryStore().with_("asha", 100_00)
    m = MockNotifier()                                 # no expectations = no calls allowed
    assert TransferService(store, m, FakeClock(NOON), sequence_ids()).transfer("asha", "ravi", 250_00) == Rejected("insufficient funds")
    assert store.balance("asha") == 100_00 and not store.done
    m.verify()


def test_daily_limit_resets_at_midnight() -> None:
    clock = FakeClock("2026-03-02T23:59:00+00:00")
    svc = TransferService(InMemoryStore().with_("asha", 50_000_00), Outbox(), clock, sequence_ids())
    assert isinstance(svc.transfer("asha", "ravi", 9_000_00), Done)
    assert svc.transfer("asha", "ravi", 2_000_00) == Rejected("daily limit")
    clock.advance(timedelta(minutes=1))
    assert isinstance(svc.transfer("asha", "ravi", 2_000_00), Done)


def test_deterministic_ids_and_times() -> None:
    svc = TransferService(InMemoryStore().with_("asha", 1_000_00), Outbox(), FakeClock(NOON), sequence_ids())
    a, b = svc.transfer("asha", "ravi", 100), svc.transfer("asha", "ravi", 100)
    assert isinstance(a, Done) and isinstance(b, Done)
    assert (a.transfer.id, b.transfer.id) == ("TX-1", "TX-2")
    assert a.transfer.at == datetime(2026, 3, 2, 12, tzinfo=timezone.utc)


def test_store_failure_translated() -> None:
    spy = SpyNotifier(Outbox())
    svc = TransferService(DownStore(), spy, FakeClock(NOON), sequence_ids())
    e = raises(WalletUnavailable, lambda: svc.transfer("asha", "ravi", 100))
    assert isinstance(e.__cause__, StoreError) and str(e.__cause__) == "disk full"
    assert spy.calls == []


def test_bad_input_raises() -> None:
    svc = TransferService(InMemoryStore(), SILENT, FakeClock(NOON), sequence_ids())
    raises(ValueError, lambda: svc.transfer("asha", "ravi", 0))
    raises(ValueError, lambda: svc.transfer("asha", "asha", 100))
    raises(TypeError, lambda: svc.transfer(None, "ravi", 100))
    raises(TypeError, lambda: TransferService(None, SILENT, FakeClock(NOON), sequence_ids()))


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    real: Maker = TransferService
    tests: list[tuple[str, Callable[[], None]]] = [
        ("moves money", test_moves_money),
        ("insufficient funds", test_insufficient_funds),
        ("daily limit resets at midnight", test_daily_limit_resets_at_midnight),
        ("deterministic ids and times", test_deterministic_ids_and_times),
        ("store failure translated", test_store_failure_translated),
        ("bad input raises", test_bad_input_raises),
        ("receipt with a stub", lambda: receipt_test_with_stub(real)),
        ("receipt with a fake", lambda: receipt_test_with_fake(real)),
        ("receipt with a mock", lambda: receipt_test_with_mock(real)),
        ("receipt with a spy", lambda: receipt_test_with_spy(real)),
        ("receipt with unittest.mock (mock)", lambda: receipt_test_with_unittest_mock(real)),
        ("receipt with unittest.mock (spy)", lambda: receipt_test_with_unittest_spy(real)),
    ]
    failures = [name for name, fn in tests if not passes(fn)]
    assert not failures, f"failing tests: {failures}"
    print(f"{len(tests)} tests passed against the real service")

    buggy: Maker = BuggyTransferService
    assert passes(lambda: receipt_test_with_stub(buggy)), "the stub test checks balances only"
    caught = [n for n, f in [("fake", receipt_test_with_fake), ("mock", receipt_test_with_mock),
                             ("spy", receipt_test_with_spy), ("unittest mock", receipt_test_with_unittest_mock),
                             ("unittest spy", receipt_test_with_unittest_spy)] if not passes(lambda f=f: f(buggy))]
    assert caught == ["fake", "mock", "spy", "unittest mock", "unittest spy"], caught
    print("receipt sent twice: stub test passes (misses it); fake, mock and spy tests fail (catch it)")

    no_ref: Maker = WrongTextTransferService
    assert passes(lambda: receipt_test_with_stub(no_ref)) and passes(lambda: receipt_test_with_spy(no_ref))
    assert not passes(lambda: receipt_test_with_fake(no_ref)) and not passes(lambda: receipt_test_with_mock(no_ref))
    print("receipt without its ref: stub and spy (count only) tests pass; fake and mock tests fail")
    print("wallet_tests: OK")


if __name__ == "__main__":
    main()
