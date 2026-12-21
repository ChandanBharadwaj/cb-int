"""Optimistic versioning, pessimistic locking and immutable snapshots.

Mirrors code/11-concurrency/OptimisticWallet.java and page 11 (Concurrency in LLD).
- Wallet (optimistic, in memory): the state is a frozen dataclass (balance, version) in a
  compare-and-set cell. A withdrawal reads it, checks, builds the next state and swaps it in
  only if nobody swapped first; otherwise it re-reads and retries.
- VersionedTable: the database form, using sqlite3 from the standard library:
  UPDATE wallets SET balance = ?, version = version + 1 WHERE id = ? AND version = ?.
  Two requests read version 0; the first update changes 1 row, the second 0 rows.
- LockedWallet (pessimistic): a threading.Lock; nobody retries, others wait.
- PriceBoard: an immutable snapshot (a frozen dataclass holding a MappingProxyType, a
  read-only view of a dict nobody else holds) published by replacing one attribute.
What differs in Python:
- Assigning one attribute is a single step for readers in CPython, so readers see the old
  snapshot or the new one, never a mix. Java needs `volatile` for the same promise.
"""
from __future__ import annotations

import sqlite3
import threading
from dataclasses import dataclass
from types import MappingProxyType
from typing import Mapping


@dataclass(frozen=True)
class Account:
    balance: int
    version: int


class Wallet:
    def __init__(self, balance: int) -> None:
        self._state = Account(balance, 0)
        self._lock = threading.Lock()  # only for the compare-and-set itself
        self.retries = 0

    def get(self) -> Account:
        return self._state

    def _compare_and_set(self, expected: Account, new: Account) -> bool:
        with self._lock:
            if self._state is not expected:
                return False
            self._state = new
            return True

    def withdraw(self, amount: int) -> bool:
        while True:
            seen = self.get()  # read
            if seen.balance < amount:  # check
                return False
            nxt = Account(seen.balance - amount, seen.version + 1)
            if self._compare_and_set(seen, nxt):  # write if unchanged
                return True
            with self._lock:
                self.retries += 1  # lost: read again


class LockedWallet:
    def __init__(self, balance: int) -> None:
        self._balance = balance  # guarded by _lock
        self._lock = threading.Lock()

    def withdraw(self, amount: int) -> bool:
        with self._lock:
            if self._balance < amount:
                return False
            self._balance -= amount
            return True

    def balance(self) -> int:
        with self._lock:
            return self._balance


class VersionedTable:
    """A real table with a version column, in an in-memory SQLite database."""

    def __init__(self) -> None:
        self.db = sqlite3.connect(":memory:")
        self.db.execute("CREATE TABLE wallets (id TEXT PRIMARY KEY, balance INTEGER NOT NULL,"
                        " version INTEGER NOT NULL DEFAULT 0)")

    def insert(self, wid: str, balance: int) -> None:
        self.db.execute("INSERT INTO wallets (id, balance) VALUES (?, ?)", (wid, balance))

    def select(self, wid: str) -> Account:
        bal, ver = self.db.execute("SELECT balance, version FROM wallets WHERE id = ?", (wid,)).fetchone()
        return Account(bal, ver)

    def update(self, wid: str, new_balance: int, expected_version: int) -> int:
        cur = self.db.execute("UPDATE wallets SET balance = ?, version = version + 1"
                              " WHERE id = ? AND version = ?", (new_balance, wid, expected_version))
        return cur.rowcount  # rows changed: 0 means someone else wrote first


@dataclass(frozen=True)
class PriceList:
    version: int
    prices: Mapping[str, int]


class PriceBoard:
    def __init__(self) -> None:
        self.current = PriceList(0, MappingProxyType({"car": 0, "bike": 0}))

    def read(self) -> PriceList:
        return self.current  # no lock: the object never changes

    def publish(self, version: int) -> None:
        self.current = PriceList(version, MappingProxyType({"car": version * 40, "bike": version * 10}))


def in_threads(n: int, body) -> None:
    go = threading.Event()

    def run() -> None:
        go.wait()
        body()

    ts = [threading.Thread(target=run) for _ in range(n)]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join()


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. optimistic in memory: 8 threads x 250 withdrawals of 1 from 1,000
    w = Wallet(1_000)
    results: list[bool] = []
    in_threads(8, lambda: results.extend(w.withdraw(1) for _ in range(250)))
    assert results.count(True) == 1_000 and results.count(False) == 1_000
    assert w.get() == Account(0, 1_000), "one version per successful write"

    # 2. pessimistic: same load, same answer, threads wait instead of retrying
    lw = LockedWallet(1_000)
    res2: list[bool] = []
    in_threads(8, lambda: res2.extend(lw.withdraw(1) for _ in range(250)))
    assert res2.count(True) == 1_000 and lw.balance() == 0

    # 3. the database form, step by step: two requests read version 0
    t = VersionedTable()
    t.insert("W-1", 500)
    ravi, meera = t.select("W-1"), t.select("W-1")
    assert t.update("W-1", ravi.balance - 300, ravi.version) == 1, "first write wins: version 0 -> 1"
    assert t.update("W-1", meera.balance - 300, meera.version) == 0, "second write matches 0 rows"
    again = t.select("W-1")
    assert again == Account(200, 1) and again.balance < 300, "after re-reading, 300 is refused"

    # 4. immutable snapshots: readers always see a matching set of prices
    board = PriceBoard()
    stop = threading.Event()
    torn: list[PriceList] = []

    def reader() -> None:
        while not stop.is_set():
            p = board.read()
            if p.prices["car"] != p.version * 40 or p.prices["bike"] != p.version * 10:
                torn.append(p)

    readers = [threading.Thread(target=reader) for _ in range(3)]
    for r in readers:
        r.start()
    for v in range(1, 20_001):
        board.publish(v)
    stop.set()
    for r in readers:
        r.join()
    assert not torn, "no reader saw prices from two versions"
    try:
        board.read().prices["car"] = 1  # type: ignore[index]
        frozen = False
    except TypeError:
        frozen = True
    assert frozen, "a published snapshot cannot be changed"

    print(f"optimistic wallet: 1000 of 2000 withdrawals succeed, balance 0, version 1000, "
          f"{w.retries} retries (changes from run to run)")
    print("locked wallet: 1000 succeed, balance 0, no retries")
    print("version column (sqlite3): second UPDATE changed 0 rows; re-read shows 200 at version 1")
    print("snapshots: 20000 publishes, readers never saw a mixed price list")
    print("optimistic_wallet: OK")


if __name__ == "__main__":
    main()
