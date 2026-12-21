"""Design a vending machine: coins in, a product and change out.

Mirrors code/20-vending-machine/VendingMachine.java and page 20 (Design a vending machine).
- Coin, rs()          money is whole paise in an int, never a float
- Slot, Inventory     one slot per product position: code, product, price, count
- CashBox             the coin tubes the machine pays change from
- ChangeMaker         a strategy (typing.Protocol): GreedyChange or BoundedChange
- MachineState        the state pattern: Idle, HasMoney, Dispensing, OutOfService.
                      The base class refuses every event; each state overrides what it allows.
- VendingMachine      the context. Every public method holds one lock, because the panel
                      thread and a remote thread (price changes, telemetry) share the
                      inventory and the cash box.
What differs in Python:
- There are no sealed types; the four state classes are listed in a union alias.
- The GIL does not make "check the price, then charge it" atomic: a thread can be switched
  out between the two lines, so the lock is still needed.
- Python ints never overflow, but they are still whole paise: 0.1 + 0.2 != 0.3 in floats.
"""
from __future__ import annotations

import threading
from dataclasses import dataclass, field
from enum import Enum
from math import gcd
from typing import Callable, Protocol


# ================= money =================
class Coin(Enum):
    TEN = 1000      # paise, largest first
    FIVE = 500
    TWO = 200
    ONE = 100


COINS = list(Coin)


def rs(paise: int) -> str:
    return f"₹{paise // 100}" if paise % 100 == 0 else f"₹{paise // 100}.{paise % 100:02d}"


def value(coins: dict[Coin, int] | list[Coin]) -> int:
    if isinstance(coins, dict):
        return sum(c.value * n for c, n in coins.items())
    return sum(c.value for c in coins)


# ================= inventory =================
@dataclass
class Slot:
    code: str
    product: str
    price: int      # paise
    count: int


class Inventory:
    def __init__(self) -> None:
        self._slots: dict[str, Slot] = {}

    def add(self, s: Slot) -> None:
        self._slots[s.code] = s

    def get(self, code: str) -> Slot | None:
        return self._slots.get(code)

    def all_empty(self) -> bool:
        return all(s.count == 0 for s in self._slots.values())

    def items_left(self) -> int:
        return sum(s.count for s in self._slots.values())


# ================= cash box =================
class CashBox:
    def __init__(self, start: dict[Coin, int]) -> None:
        self._tubes = {c: start.get(c, 0) for c in COINS}

    def add(self, c: Coin) -> None:
        self._tubes[c] += 1

    def take(self, coins: dict[Coin, int]) -> None:
        for c, n in coins.items():
            if self._tubes[c] < n:
                raise RuntimeError(f"tube {c.name} would go negative")
        for c, n in coins.items():
            self._tubes[c] -= n

    def counts(self) -> dict[Coin, int]:
        return dict(self._tubes)

    def value(self) -> int:
        return value(self._tubes)


# ================= change-making =================
class ChangeMaker(Protocol):
    def change(self, amount: int, available: dict[Coin, int]) -> dict[Coin, int] | None: ...


def greedy(amount: int, values: list[int], counts: list[int]) -> list[int] | None:
    """Largest coin first, as many as fit and as the tube holds. values: largest first."""
    used = []
    for v, have in zip(values, counts):
        n = min(amount // v, have)
        used.append(n)
        amount -= n * v
    return used if amount == 0 else None


def fewest_coins(amount: int, values: list[int], counts: list[int]) -> list[int] | None:
    """Fewest coins with limited counts (bounded coin change), or None if no mix works."""
    g = 0
    for v in values:
        g = gcd(g, v)
    if amount % g:
        return None
    n, INF = amount // g, float("inf")
    best = [0] + [INF] * n                       # best[a] = fewest coins for a * g paise
    take = [[0] * (n + 1) for _ in values]       # how many of coin i the best mix for a uses
    for i, (v0, have) in enumerate(zip(values, counts)):
        v = v0 // g
        for a in range(n, 0, -1):                # downwards: best[a - k*v] still means "coins before i"
            for k in range(1, have + 1):
                if k * v > a:
                    break
                if best[a - k * v] + k < best[a]:
                    best[a] = best[a - k * v] + k
                    take[i][a] = k
    if best[n] == INF:
        return None
    used, a = [0] * len(values), n
    for i in range(len(values) - 1, -1, -1):
        used[i] = take[i][a]
        a -= used[i] * (values[i] // g)
    return used


VALUES = [c.value for c in COINS]


def _as_coins(used: list[int] | None) -> dict[Coin, int] | None:
    if used is None:
        return None
    return {c: n for c, n in zip(COINS, used) if n}


class GreedyChange:
    def change(self, amount: int, available: dict[Coin, int]) -> dict[Coin, int] | None:
        return _as_coins(greedy(amount, VALUES, [available.get(c, 0) for c in COINS]))


class BoundedChange:
    def change(self, amount: int, available: dict[Coin, int]) -> dict[Coin, int] | None:
        return _as_coins(fewest_coins(amount, VALUES, [available.get(c, 0) for c in COINS]))


# ================= what the machine says, and what falls out of it =================
@dataclass(frozen=True)
class Reply:
    ok: bool
    text: str


@dataclass
class Tray:
    """The coin return and the product bin: what the customer can take away."""
    coins: list[Coin] = field(default_factory=list)
    products: list[str] = field(default_factory=list)


# ================= the states =================
class MachineState:
    name = "?"

    def insert(self, m: VendingMachine, c: Coin) -> Reply:
        m.tray.coins.append(c)                   # a refused coin drops straight back
        return Reply(False, f"coin returned: machine is {self.name}")

    def select(self, m: VendingMachine, code: str) -> Reply:
        return Reply(False, f"cannot select while {self.name}")

    def cancel(self, m: VendingMachine) -> Reply:
        return Reply(False, f"nothing to cancel while {self.name}")

    def dropped(self, m: VendingMachine) -> Reply:
        return Reply(False, f"no sale in progress while {self.name}")

    def open_service(self, m: VendingMachine) -> Reply:
        return Reply(False, f"cannot open the door while {self.name}")

    def close_service(self, m: VendingMachine) -> Reply:
        return Reply(False, f"the door is not open while {self.name}")


class Idle(MachineState):
    name = "Idle"

    def insert(self, m: VendingMachine, c: Coin) -> Reply:
        m.escrow.append(c)
        m.touch()
        m.state = HasMoney()
        return Reply(True, f"credit {rs(m.credit())}")

    def open_service(self, m: VendingMachine) -> Reply:
        m.state = OutOfService("service")
        return Reply(True, "door open")


class HasMoney(MachineState):
    name = "HasMoney"

    def insert(self, m: VendingMachine, c: Coin) -> Reply:
        m.escrow.append(c)
        m.touch()
        return Reply(True, f"credit {rs(m.credit())}")

    def cancel(self, m: VendingMachine) -> Reply:
        m.refund()
        m.state = Idle()
        return Reply(True, "cancelled: coins returned")

    def select(self, m: VendingMachine, code: str) -> Reply:
        s = m.inventory.get(code)
        if s is None:
            return Reply(False, f"no slot {code}")
        if s.count == 0:
            return Reply(False, f"{code} is sold out: pick another or cancel")
        credit = m.credit()
        if credit < s.price:
            return Reply(False, f"insert {rs(s.price - credit)} more")
        due = credit - s.price
        pool = m.cash.counts()
        for c in m.escrow:                       # inserted coins can go back as change
            pool[c] += 1
        change = m.change_maker.change(due, pool)
        if change is None:
            m.refund()
            m.state = Idle()
            return Reply(False, f"cannot make {rs(due)} change: coins returned")
        m.commit_sale(s, change)
        m.state = Dispensing(s.product)
        return Reply(True, f"{s.product}, change {rs(due)}")


@dataclass(frozen=True)
class Dispensing(MachineState):
    product: str                                 # data only this state has
    name = "Dispensing"

    def dropped(self, m: VendingMachine) -> Reply:
        m.tray.products.append(self.product)
        m.state = OutOfService("sold out") if m.inventory.all_empty() else Idle()
        return Reply(True, f"{self.product} dropped")


@dataclass(frozen=True)
class OutOfService(MachineState):
    reason: str
    name = "OutOfService"

    def open_service(self, m: VendingMachine) -> Reply:
        m.state = OutOfService("service")
        return Reply(True, "door open")

    def close_service(self, m: VendingMachine) -> Reply:
        if m.inventory.all_empty():
            return Reply(False, "still sold out: restock first")
        m.state = Idle()
        return Reply(True, "back in service")


AnyState = Idle | HasMoney | Dispensing | OutOfService


# ================= the machine (the context) =================
TIMEOUT_MS = 30_000


@dataclass(frozen=True)
class Snapshot:
    state: str
    items_left: int
    loaded: int
    sold: int
    revenue: int
    cash: int
    start_cash: int
    collected: int
    tubes: dict[Coin, int]

    def consistent(self) -> bool:
        return (self.items_left + self.sold == self.loaded
                and self.cash + self.collected == self.start_cash + self.revenue
                and all(n >= 0 for n in self.tubes.values()))


class VendingMachine:
    def __init__(self, tubes: dict[Coin, int], change_maker: ChangeMaker,
                 clock: Callable[[], int], *slots: Slot) -> None:
        self.inventory = Inventory()
        self.cash = CashBox(tubes)
        self.change_maker = change_maker
        self.tray = Tray()
        self.escrow: list[Coin] = []             # this customer's coins, not yet the machine's
        self.state: AnyState = Idle()
        self._clock = clock
        self._lock = threading.Lock()
        self._start_cash = self.cash.value()
        self._last_touch = self._loaded = self._sold = self._revenue = self._collected = 0
        for s in slots:
            self.inventory.add(s)
            self._loaded += s.count

    def credit(self) -> int:
        return value(self.escrow)

    def touch(self) -> None:
        self._last_touch = self._clock()

    def refund(self) -> None:
        self.tray.coins.extend(self.escrow)
        self.escrow.clear()

    def commit_sale(self, s: Slot, change: dict[Coin, int]) -> None:
        for c in self.escrow:                    # the customer's coins become the machine's
            self.cash.add(c)
        self.escrow.clear()
        self.cash.take(change)
        for c, n in change.items():
            self.tray.coins.extend([c] * n)
        s.count -= 1
        self._sold += 1
        self._revenue += s.price

    # every entry point takes the same lock: state, inventory and cash box change together
    def insert(self, c: Coin) -> Reply:
        with self._lock:
            return self.state.insert(self, c)

    def select(self, code: str) -> Reply:
        with self._lock:
            return self.state.select(self, code)

    def cancel(self) -> Reply:
        with self._lock:
            return self.state.cancel(self)

    def dropped(self) -> Reply:
        with self._lock:
            return self.state.dropped(self)

    def open_service(self) -> Reply:
        with self._lock:
            return self.state.open_service(self)

    def close_service(self) -> Reply:
        with self._lock:
            return self.state.close_service(self)

    def state_name(self) -> str:
        with self._lock:
            return self.state.name

    def check_timeout(self) -> Reply:
        """Called by a timer every second or so."""
        with self._lock:
            if not isinstance(self.state, HasMoney) or self._clock() - self._last_touch < TIMEOUT_MS:
                return Reply(False, "no timeout")
            self.refund()
            self.state = Idle()
            return Reply(True, "timed out: coins returned")

    def restock(self, code: str, n: int) -> Reply:
        with self._lock:
            if not isinstance(self.state, OutOfService):
                return Reply(False, "open the door first")
            s = self.inventory.get(code)
            if s is None or n <= 0:
                return Reply(False, "bad restock")
            s.count += n
            self._loaded += n
            return Reply(True, f"{code} now {s.count}")

    def collect(self, keep: int) -> dict[Coin, int]:
        """Takes coins out of the tubes, leaving `keep` of each for change."""
        with self._lock:
            if not isinstance(self.state, OutOfService):
                return {}
            out = {c: n - keep for c, n in self.cash.counts().items() if n > keep}
            self.cash.take(out)
            self._collected += value(out)
            return out

    def set_price(self, code: str, paise: int) -> Reply:
        """A remote price change: allowed in any state, used by the next select."""
        with self._lock:
            s = self.inventory.get(code)
            if s is None or paise <= 0:
                return Reply(False, "bad price")
            s.price = paise
            return Reply(True, f"{code} now {rs(paise)}")

    def snapshot(self) -> Snapshot:
        """What telemetry reports. Taken under the lock, so it never shows half a sale."""
        with self._lock:
            return Snapshot(self.state.name, self.inventory.items_left(), self._loaded, self._sold,
                            self._revenue, self.cash.value(), self._start_cash, self._collected,
                            self.cash.counts())


# ================= checks =================
def tubes(tens: int, fives: int, twos: int, ones: int) -> dict[Coin, int]:
    return {Coin.TEN: tens, Coin.FIVE: fives, Coin.TWO: twos, Coin.ONE: ones}


def standard(t: dict[Coin, int], cm: ChangeMaker, clock: Callable[[], int]) -> VendingMachine:
    return VendingMachine(t, cm, clock,
                          Slot("A1", "Cola", 1200, 5),
                          Slot("A2", "Chips", 2000, 1),
                          Slot("A3", "Water", 1000, 0))


def flows() -> None:
    now = [0]
    m = standard(tubes(2, 2, 2, 2), BoundedChange(), lambda: now[0])

    # 1. exact money: ₹10 + ₹2 for a ₹12 cola, no change
    assert m.insert(Coin.TEN).ok and m.state_name() == "HasMoney"
    assert m.insert(Coin.TWO).text == "credit ₹12"
    r = m.select("A1")
    assert r.ok and r.text == "Cola, change ₹0" and m.state_name() == "Dispensing"
    assert not m.insert(Coin.FIVE).ok and m.tray.coins == [Coin.FIVE]   # refused while the motor runs
    assert not m.cancel().ok
    assert m.dropped().ok and m.state_name() == "Idle" and m.tray.products == ["Cola"]
    m.tray.coins.clear()

    # 2. with change: ₹20 for ₹12 gives back ₹8 as 5 + 2 + 1
    m.insert(Coin.TEN); m.insert(Coin.TEN)
    assert m.select("A1").text == "Cola, change ₹8"
    assert m.tray.coins == [Coin.FIVE, Coin.TWO, Coin.ONE]
    m.dropped(); m.tray.coins.clear()

    # 3. sold out: the machine keeps the credit and lets the customer choose again or cancel
    m.insert(Coin.TEN); m.insert(Coin.FIVE)
    r = m.select("A3")
    assert not r.ok and r.text == "A3 is sold out: pick another or cancel" and m.state_name() == "HasMoney"
    assert m.cancel().ok and m.tray.coins == [Coin.TEN, Coin.FIVE] and m.state_name() == "Idle"
    m.tray.coins.clear()

    # 4. not enough credit, and select with no money at all
    assert m.select("A1").text == "cannot select while Idle"
    m.insert(Coin.TEN)
    assert m.select("A2").text == "insert ₹10 more" and m.state_name() == "HasMoney"
    assert m.select("Z9").text == "no slot Z9"

    # 5. timeout: 30 s with no action returns the coins
    now[0] += 29_000
    assert not m.check_timeout().ok
    now[0] += 1_000
    assert m.check_timeout().ok and m.state_name() == "Idle" and m.tray.coins == [Coin.TEN]
    m.tray.coins.clear()

    # 6. the last bag of chips: the machine still has cola, so back to Idle
    m.insert(Coin.TEN); m.insert(Coin.TEN)
    assert m.select("A2").ok and m.dropped().ok and m.state_name() == "Idle"
    assert m.inventory.get("A2").count == 0

    # 7. a price change applies to the next sale
    assert m.set_price("A1", 1500).ok
    m.insert(Coin.TEN); m.insert(Coin.FIVE)
    assert m.select("A1").text == "Cola, change ₹0"
    m.dropped()
    assert m.snapshot().consistent()
    print("flows: exact, change 5+2+1, sold out kept credit, short credit, timeout, price change: OK")


def cannot_make_change() -> None:
    # tubes hold one ₹5 and nothing smaller; ₹15 for a ₹12 cola needs ₹3 back
    m = standard(tubes(0, 1, 0, 0), BoundedChange(), lambda: 0)
    m.insert(Coin.TEN); m.insert(Coin.FIVE)
    r = m.select("A1")
    assert not r.ok and r.text == "cannot make ₹3 change: coins returned"
    assert m.state_name() == "Idle" and m.tray.coins == [Coin.TEN, Coin.FIVE]
    assert m.inventory.get("A1").count == 5 and m.cash.value() == 500   # nothing sold, nothing kept
    m.tray.coins.clear()
    m.insert(Coin.TEN); m.insert(Coin.TWO)
    assert m.select("A1").ok                     # exact money still works

    # greedy fails with limited coins where a mix exists: ₹6 from {5 x1, 2 x3}
    t = tubes(0, 1, 3, 0)
    assert GreedyChange().change(600, t) is None
    assert BoundedChange().change(600, t) == {Coin.TWO: 3}
    for bounded in (False, True):
        g = VendingMachine(tubes(0, 1, 3, 0), BoundedChange() if bounded else GreedyChange(),
                           lambda: 0, Slot("B1", "Juice", 1400, 2))
        g.insert(Coin.TEN); g.insert(Coin.TEN)
        assert g.select("B1").ok == bounded
    # the inserted coins count: ₹10 + ₹5 for ₹10 with empty tubes gives the ₹5 back
    e = standard(tubes(0, 0, 0, 0), BoundedChange(), lambda: 0)
    e.insert(Coin.TEN); e.insert(Coin.FIVE)
    assert e.select("A3").text.startswith("A3 is sold out")
    e.set_price("A1", 1000)
    assert e.select("A1").ok and e.tray.coins == [Coin.FIVE]

    # a coin system where greedy is not optimal: 4, 3, 1 for 6
    assert greedy(6, [4, 3, 1], [9, 9, 9]) == [1, 0, 2]          # 4 + 1 + 1: three coins
    assert fewest_coins(6, [4, 3, 1], [9, 9, 9]) == [0, 2, 0]    # 3 + 3: two coins
    assert fewest_coins(7, [5], [9]) is None
    print("change: refund when impossible; greedy fails on {5x1, 2x3} for 6, bounded gives 2+2+2; 4-3-1 counter-example: OK")


def sold_out_and_service() -> None:
    m = VendingMachine(tubes(0, 2, 2, 2), BoundedChange(), lambda: 0, Slot("A1", "Cola", 1200, 1))
    m.insert(Coin.TEN); m.insert(Coin.TWO)
    m.select("A1")
    assert m.dropped().ok and m.state_name() == "OutOfService"
    assert not m.insert(Coin.TEN).ok and m.tray.coins == [Coin.TEN]
    assert m.close_service().text == "still sold out: restock first"
    assert m.restock("A1", 4).ok and m.close_service().ok and m.state_name() == "Idle"
    assert not m.restock("A1", 1).ok             # door closed
    m.insert(Coin.FIVE)
    assert not m.open_service().ok               # a customer with money blocks service mode
    m.cancel()
    assert m.open_service().ok
    took = m.collect(1)
    assert value(took) == 500 + 400 + 100        # tubes were 1/2/3/2: one of each kind stays for change
    assert m.close_service().ok and m.snapshot().consistent()
    print("sold out -> OutOfService, restock, collect: OK")


def every_pair() -> None:
    """Every (state, event) pair: which ones the machine accepts."""
    expected = {"Idle": {"insert", "open"}, "HasMoney": {"insert", "select", "cancel"},
                "Dispensing": {"dropped"}, "OutOfService": {"open", "close"}}
    for st, allowed in expected.items():
        for ev in ("insert", "select", "cancel", "dropped", "open", "close"):
            m = VendingMachine(tubes(5, 5, 5, 5), BoundedChange(), lambda: 0, Slot("A1", "Cola", 1200, 5))
            if st in ("HasMoney", "Dispensing"):
                m.insert(Coin.TEN); m.insert(Coin.TWO)
            if st == "Dispensing":
                m.select("A1")
            if st == "OutOfService":
                m.open_service()
            assert m.state_name() == st
            r = {"insert": lambda: m.insert(Coin.TEN), "select": lambda: m.select("A1"),
                 "cancel": m.cancel, "dropped": m.dropped,
                 "open": m.open_service, "close": m.close_service}[ev]()
            assert r.ok == (ev in allowed), f"{st} + {ev} gave {r}"
    print("every pair: 4 states x 6 events match the table: OK")


def concurrency() -> None:
    """Real threads: the panel buys while a remote thread changes the price and reads telemetry."""
    SALES = 1500
    m = VendingMachine(tubes(0, SALES, SALES, SALES), BoundedChange(), lambda: 0,
                       Slot("A1", "Cola", 1200, SALES + 100))
    done = threading.Event()
    start = threading.Barrier(2)
    paid: list[int] = []
    counts = {"snapshots": 0, "torn": 0}

    def panel() -> None:
        start.wait()
        for _ in range(SALES):
            m.insert(Coin.TEN); m.insert(Coin.TEN)
            r = m.select("A1")
            assert r.ok, r.text
            paid.append(2000 - int(r.text.rsplit("₹", 1)[1]) * 100)
            m.dropped()
        done.set()

    def remote() -> None:
        start.wait()
        high = False
        while not done.is_set():
            high = not high
            m.set_price("A1", 1500 if high else 1200)
            s = m.snapshot()
            counts["snapshots"] += 1
            if not s.consistent():
                counts["torn"] += 1

    threads = [threading.Thread(target=panel), threading.Thread(target=remote)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    s = m.snapshot()
    assert s.sold == SALES and s.consistent() and counts["torn"] == 0
    assert s.revenue == sum(paid)                              # each sale paid the price it saw
    assert value(m.tray.coins) == SALES * 2000 - sum(paid)     # the rest came back as change
    assert all(p in (1200, 1500) for p in paid)
    print(f"threads: {SALES} sales during {counts['snapshots']} price changes and snapshots; "
          "money and stock add up in every snapshot: OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    flows()
    cannot_make_change()
    sold_out_and_service()
    every_pair()
    concurrency()
    print("vending_machine: OK")
