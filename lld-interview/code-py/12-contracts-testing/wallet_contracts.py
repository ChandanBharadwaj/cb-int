"""A small wallet that moves money: contracts, results, exceptions and their translation.

Mirrors code/12-contracts-testing/WalletContracts.java and page 12 (Contracts, errors,
extensibility and testing).
What differs in Python:
- Value objects are frozen dataclasses that check their rule in __post_init__; there is no
  compact constructor, but the effect is the same: an invalid Money cannot exist.
- The result is a union of two frozen dataclasses (Done | Rejected), checked with match.
  Python's type checkers (not the interpreter) can warn about an unhandled case via
  typing.assert_never.
- There are no checked exceptions. The low-level error is sqlite3.Error (from the standard
  library) and translation uses `raise ... from e`, which stores the original in __cause__.
- Python has no `private`: the ledger is `_ledger` by convention and entries() returns a tuple.
"""
from __future__ import annotations

import re
import sqlite3
from dataclasses import dataclass
from enum import Enum
from typing import Protocol, assert_never


# ---------------- value objects: valid by construction ----------------
@dataclass(frozen=True)
class Money:
    paise: int

    def __post_init__(self) -> None:
        if not isinstance(self.paise, int) or isinstance(self.paise, bool):
            raise TypeError(f"paise must be an int, got {self.paise!r}")
        if self.paise < 0:
            raise ValueError(f"money cannot be negative: {self.paise}")

    @staticmethod
    def of_rupees(rupees: int) -> Money:
        return Money(rupees * 100)

    @staticmethod
    def parse(text: str) -> Money:
        """Parse, don't validate: raw text in, a Money (or an exception) out."""
        if text is None:
            raise TypeError("amount text is required")
        t = text.strip()
        if not re.fullmatch(r"\d{1,9}(\.\d{1,2})?", t):
            raise ValueError(f"not an amount in rupees: {text!r}")
        whole, _, frac = t.partition(".")
        return Money(int(whole) * 100 + int((frac + "00")[:2]))

    def __add__(self, o: Money) -> Money:
        return Money(self.paise + o.paise)

    def __sub__(self, o: Money) -> Money:
        return Money(self.paise - o.paise)          # negative -> __post_init__ raises

    def __lt__(self, o: Money) -> bool:
        return self.paise < o.paise

    def __str__(self) -> str:
        return f"Rs {self.paise // 100}.{self.paise % 100:02d}"


ZERO = Money(0)


@dataclass(frozen=True)
class AccountId:
    value: str

    def __post_init__(self) -> None:
        if self.value is None:
            raise TypeError("account id is required")
        if not re.fullmatch(r"AC-\d{4}", self.value):
            raise ValueError(f"account id must look like AC-1234: {self.value!r}")


# ---------------- an entity with a class invariant ----------------
class Wallet:
    def __init__(self, account: AccountId) -> None:
        if account is None:
            raise TypeError("id is required")
        self.id = account
        self._balance = ZERO
        self.frozen = False
        self._ledger: list[int] = []          # + credit, - debit, in paise

    @property
    def balance(self) -> Money:
        return self._balance

    def credit(self, amount: Money) -> None:
        _require_positive(amount)
        self._balance = self._balance + amount
        self._ledger.append(amount.paise)
        self.check_invariant()

    def can_debit(self, amount: Money) -> bool:
        return not self.frozen and not (self._balance < amount)

    def debit(self, amount: Money) -> None:
        """Precondition: can_debit(amount). The service checks it first, so breaking it is a bug."""
        _require_positive(amount)
        if not self.can_debit(amount):
            raise RuntimeError(f"debit {amount} from {self.id.value} holding {self._balance}: "
                               "caller broke the precondition")
        before = self._balance
        self._balance = self._balance - amount
        self._ledger.append(-amount.paise)
        assert self._balance + amount == before, "postcondition: balance went down by exactly amount"
        self.check_invariant()

    def entries(self) -> tuple[int, ...]:
        return tuple(self._ledger)            # a read-only copy, never the live list

    def check_invariant(self) -> None:
        if self._balance.paise != sum(self._ledger):
            raise RuntimeError(f"invariant broken: balance {self._balance} "
                               f"but ledger sums to {sum(self._ledger)}")

    def corrupt_for_test(self) -> None:
        self._ledger.append(1)


def _require_positive(m: Money) -> None:
    if m is None:
        raise TypeError("amount is required")
    if m.paise == 0:
        raise ValueError("amount must be more than zero")


# ---------------- expected outcomes: a result type ----------------
class Reason(Enum):
    SAME_ACCOUNT = "SAME_ACCOUNT"
    ACCOUNT_FROZEN = "ACCOUNT_FROZEN"
    INSUFFICIENT_FUNDS = "INSUFFICIENT_FUNDS"


@dataclass(frozen=True)
class Done:
    from_balance: Money
    to_balance: Money


@dataclass(frozen=True)
class Rejected:
    reason: Reason
    detail: str


TransferResult = Done | Rejected


# ---------------- unexpected failures: a small hierarchy ----------------
class WalletError(Exception):
    """Base of every error this module raises on purpose."""


class AccountNotFound(WalletError):
    pass


class WalletUnavailable(WalletError):
    pass


# ---------------- storage, with translation at the boundary ----------------
class Wallets(Protocol):
    def find(self, account: AccountId) -> Wallet | None: ...
    def save(self, w: Wallet) -> None: ...


class FakeTable:
    def __init__(self) -> None:
        self.rows: dict[AccountId, Wallet] = {}
        self.down = False

    def select(self, account: AccountId) -> Wallet | None:
        if self.down:
            raise sqlite3.OperationalError("unable to open database file")
        return self.rows.get(account)

    def upsert(self, w: Wallet) -> None:
        if self.down:
            raise sqlite3.OperationalError("unable to open database file")
        self.rows[w.id] = w


class SqlWallets:
    def __init__(self, table: FakeTable) -> None:
        self._table = table

    def find(self, account: AccountId) -> Wallet | None:
        try:
            return self._table.select(account)
        except sqlite3.Error as e:                     # translate, and keep the cause
            raise WalletUnavailable(f"could not load {account.value}") from e

    def save(self, w: Wallet) -> None:
        try:
            self._table.upsert(w)
        except sqlite3.Error as e:
            raise WalletUnavailable(f"could not save {w.id.value}") from e


# ---------------- the service ----------------
class TransferService:
    def __init__(self, wallets: Wallets) -> None:
        if wallets is None:
            raise TypeError("wallets is required")
        self._wallets = wallets

    def transfer(self, src: AccountId, dst: AccountId, amount: Money) -> TransferResult:
        if src is None or dst is None or amount is None:
            raise TypeError("src, dst and amount are required")       # a bug in the caller
        if src == dst:
            return Rejected(Reason.SAME_ACCOUNT, "cannot send money to the same account")
        a = self._wallets.find(src)
        if a is None:
            raise AccountNotFound(f"no account {src.value}")
        b = self._wallets.find(dst)
        if b is None:
            raise AccountNotFound(f"no account {dst.value}")
        if a.frozen:
            return Rejected(Reason.ACCOUNT_FROZEN, f"{src.value} is frozen")
        if not a.can_debit(amount):
            return Rejected(Reason.INSUFFICIENT_FUNDS, f"balance {a.balance} is less than {amount}")
        a.debit(amount)
        b.credit(amount)
        self._wallets.save(a)
        self._wallets.save(b)
        return Done(a.balance, b.balance)

    def transfer_or_raise(self, src: AccountId, dst: AccountId, amount: Money) -> Done:
        match self.transfer(src, dst, amount):
            case Done() as d:
                return d
            case Rejected(reason, detail):
                raise RuntimeError(f"{reason.value}: {detail}")
            case other:
                assert_never(other)


# ---------------- the outer edge ----------------
@dataclass(frozen=True)
class Response:
    status: int
    body: str


class Api:
    def __init__(self, service: TransferService) -> None:
        self._service = service
        self.log: list[str] = []

    def post(self, src: str, dst: str, amount: str) -> Response:
        try:
            r = self._service.transfer(AccountId(src), AccountId(dst), Money.parse(amount))
            match r:
                case Done(from_balance=b):
                    return Response(200, f"sent; your balance is {b}")
                case Rejected(Reason.INSUFFICIENT_FUNDS, detail):
                    return Response(422, detail)
                case Rejected(_, detail):
                    return Response(409, detail)
                case other:
                    assert_never(other)
        except (ValueError, TypeError) as e:
            return Response(400, str(e))
        except AccountNotFound as e:
            return Response(404, str(e))
        except WalletUnavailable as e:
            self.log.append(f"ERROR {e} caused by {e.__cause__!r}")
            return Response(503, "try again later")


def swallowing(s: TransferService, a: AccountId, b: AccountId, m: Money) -> bool:
    """The anti-pattern: the error vanishes and the caller is told it worked."""
    try:
        s.transfer(a, b, m)
    except Exception:
        pass
    return True


def expect(kind: type[BaseException], fn, part: str = "") -> None:
    try:
        fn()
    except BaseException as e:
        assert isinstance(e, kind), f"expected {kind.__name__}, got {e!r}"
        assert part in str(e), f"message {str(e)!r} lacks {part!r}"
        return
    raise AssertionError(f"expected {kind.__name__}")


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. value objects
    assert Money.parse("250") == Money(25_000)
    assert Money.parse(" 250.5 ") == Money(25_050)
    assert Money.parse("0.07").paise == 7
    for bad in ("-5", "12.345", "abc"):
        expect(ValueError, lambda: Money.parse(bad), "not an amount")
    expect(TypeError, lambda: Money.parse(None), "required")
    expect(ValueError, lambda: Money(-1), "negative")
    expect(TypeError, lambda: Money(2.5), "int")
    expect(ValueError, lambda: AccountId("42"), "AC-1234")
    print(f"value objects: '250.5' -> {Money.parse('250.5')}; '-5', '12.345', 'abc', None refused")

    # 2. preconditions, postcondition, invariant
    asha, ravi, meera = AccountId("AC-0001"), AccountId("AC-0002"), AccountId("AC-0003")
    w = Wallet(asha)
    w.credit(Money.of_rupees(500))
    expect(ValueError, lambda: w.credit(ZERO), "more than zero")
    expect(TypeError, lambda: w.debit(None), "amount")
    expect(RuntimeError, lambda: w.debit(Money.of_rupees(600)), "precondition")
    assert w.balance == Money.of_rupees(500)
    w.debit(Money.of_rupees(200))
    assert w.balance == Money.of_rupees(300)
    assert w.entries() == (50_000, -20_000) and isinstance(w.entries(), tuple)
    broken = Wallet(meera)
    broken.credit(Money.of_rupees(10))
    broken.corrupt_for_test()
    expect(RuntimeError, broken.check_invariant, "invariant broken")
    print("wallet: debit 600 from 500 refused by the precondition; corrupted ledger caught by the invariant")

    # 3. results for expected outcomes, exceptions for bugs
    table = FakeTable()
    repo = SqlWallets(table)
    wa = Wallet(asha)
    wa.credit(Money.of_rupees(1000))
    repo.save(wa)
    wr = Wallet(ravi)
    repo.save(wr)
    svc = TransferService(repo)
    match svc.transfer(asha, ravi, Money.parse("250")):
        case Done(fb, tb):
            assert fb == Money.of_rupees(750) and tb == Money.of_rupees(250)
        case other:
            raise AssertionError(other)
    r = svc.transfer(asha, ravi, Money.of_rupees(5000))
    assert isinstance(r, Rejected) and r.reason is Reason.INSUFFICIENT_FUNDS
    assert wa.balance == Money.of_rupees(750)
    assert svc.transfer(asha, asha, Money.of_rupees(1)) == Rejected(Reason.SAME_ACCOUNT, "cannot send money to the same account")
    expect(TypeError, lambda: svc.transfer(asha, None, Money.of_rupees(1)), "required")
    expect(RuntimeError, lambda: svc.transfer_or_raise(asha, ravi, Money.of_rupees(5000)), "INSUFFICIENT_FUNDS")
    wr.frozen = True
    r3 = svc.transfer(ravi, asha, Money.of_rupees(1))
    assert isinstance(r3, Rejected) and r3.reason is Reason.ACCOUNT_FROZEN
    print("transfer: 250 Done; 5000 Rejected(INSUFFICIENT_FUNDS); same account and frozen Rejected; None 'dst' raises")

    # 4. the edge and the translation
    api = Api(svc)
    assert api.post("AC-0001", "AC-0002", "100").status == 200
    assert api.post("AC-0001", "AC-0002", "99999").status == 422
    assert api.post("AC-0001", "AC-0001", "1").status == 409
    assert api.post("AC-0001", "AC-0002", "ten").status == 400
    assert api.post("bob", "AC-0002", "1").status == 400
    assert api.post("AC-0001", "AC-0009", "1").status == 404
    table.down = True
    down = api.post("AC-0001", "AC-0002", "1")
    assert down == Response(503, "try again later")
    assert "OperationalError('unable to open database file')" in api.log[0]
    try:
        repo.find(asha)
        raise AssertionError("expected WalletUnavailable")
    except WalletUnavailable as e:
        assert isinstance(e.__cause__, sqlite3.OperationalError), "raise ... from e keeps the cause"
    print("api: 200, 422, 409, 400, 400, 404, 503 (OperationalError kept as __cause__ in the log)")

    # 5. swallowing
    assert swallowing(svc, asha, ravi, Money.of_rupees(1)) is True
    table.down = False
    assert repo.find(asha).balance == Money.of_rupees(650)
    print(f"swallowed exception: reported success, balance unchanged at {repo.find(asha).balance}")
    print("wallet_contracts: OK")


if __name__ == "__main__":
    main()
