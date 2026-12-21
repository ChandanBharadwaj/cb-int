"""Design Splitwise (expense sharing): who paid for what, who owes whom, and a short list of payments.

Mirrors code/33-splitwise/Splitwise.java and page 33 (Design Splitwise).
- rs(), int paise        money is whole paise in an int, never a float. Rs 12.34 is 1234.
- SplitStrategy          a strategy (typing.Protocol), one frozen dataclass per split type: EqualSplit,
                         ExactSplit, PercentSplit, ShareSplit. Each validates its own input and returns shares
                         that add up to the total exactly. by_weights() gives the leftover paise to the largest
                         remainders, ties to the earlier name.
- Expense                one immutable version of an expense: payer, amount, rule, the computed shares.
- Entry, Ledger          the append-only ledger of a group: ExpenseRecorded, ExpenseReversed, PaymentRecorded.
                         An edit is a reversal plus a new version; a delete is a reversal.
- BalanceSheet           a cache derived from the ledger: pairwise "a owes b" and each person's net balance.
- Group                  members, the ledger, the balance sheet, and one threading.Lock for every change.
- SplitService           the entry point: users, groups, overall balances across groups.
- simplify()             net balances, then the biggest creditor and the biggest debtor (two heapq heaps).
                         fewest_transfers() is the exact minimum by brute force over subsets, for tests only.
What differs in Python:
- heapq is a min-heap, so the heaps hold (-amount, user) to pop the biggest first.
- The GIL does not make "read the balance, add, write it back" atomic: a thread can be switched out between
  the read and the write, so the group lock is still needed (the comparison at the end shows the loss).
- Python ints never overflow, but they are still whole paise: 0.1 + 0.2 != 0.3 in floats.
"""
from __future__ import annotations

import heapq
import random
import threading
import time
from dataclasses import dataclass
from typing import Protocol, Union


# ================= money =================
def rs(paise: int) -> str:
    """Paise as rupees for people to read: 123456 -> "Rs 1234.56". Only for display."""
    a = abs(paise)
    return f"{'-' if paise < 0 else ''}Rs {a // 100}.{a % 100:02d}"


class Refused(Exception):
    """A business rule said no: bad split, not a member, leaving with a balance. The message says why."""


class InvalidSplit(Refused):
    pass


# ================= split rules (strategy) =================
class SplitStrategy(Protocol):
    participants: tuple[str, ...]

    def shares(self, total: int) -> dict[str, int]:
        """One share per participant, in paise, in participant order. They add up to total exactly."""
        ...


def checked(ids: tuple[str, ...]) -> tuple[str, ...]:
    if not ids:
        raise InvalidSplit("a split needs at least one person")
    if len(set(ids)) != len(ids):
        raise InvalidSplit("a person is listed twice")
    return tuple(ids)


def by_weights(total: int, ids: tuple[str, ...], w: list[int]) -> dict[str, int]:
    """Shares in proportion to the weights, in whole paise, adding up to total exactly.
    Everyone first gets floor(total * w / W). The paise left over (fewer than the number of people) go one
    each to the largest remainders; a tie goes to the person earlier in the list. Same input, same output."""
    sum_w = sum(w)
    share = [total * x // sum_w for x in w]
    rem = [total * x % sum_w for x in w]
    order = sorted(range(len(ids)), key=lambda i: (-rem[i], i))
    for k in range(total - sum(share)):
        share[order[k]] += 1
    return dict(zip(ids, share))


@dataclass(frozen=True)
class EqualSplit:
    participants: tuple[str, ...]

    def __post_init__(self) -> None:
        checked(self.participants)

    def shares(self, total: int) -> dict[str, int]:
        return by_weights(total, self.participants, [1] * len(self.participants))  # earlier names get +1 paisa


@dataclass(frozen=True)
class ExactSplit:
    """Each person's amount in paise. They must add up to the total."""
    participants: tuple[str, ...]
    amounts: tuple[int, ...]

    def __post_init__(self) -> None:
        checked(self.participants)
        if len(self.amounts) != len(self.participants):
            raise InvalidSplit("one value per person is needed")

    def shares(self, total: int) -> dict[str, int]:
        if any(a < 0 for a in self.amounts):
            raise InvalidSplit("an exact amount is negative")
        if sum(self.amounts) != total:
            raise InvalidSplit(f"exact amounts add up to {rs(sum(self.amounts))}, not {rs(total)}")
        return dict(zip(self.participants, self.amounts))


@dataclass(frozen=True)
class PercentSplit:
    """Percent in basis points (hundredths of a percent): 33.33% is 3333. They must add up to 10000."""
    participants: tuple[str, ...]
    basis_points: tuple[int, ...]

    def __post_init__(self) -> None:
        checked(self.participants)
        if len(self.basis_points) != len(self.participants):
            raise InvalidSplit("one value per person is needed")

    def shares(self, total: int) -> dict[str, int]:
        if any(b < 0 for b in self.basis_points):
            raise InvalidSplit("a percent is negative")
        s = sum(self.basis_points)
        if s != 10_000:
            raise InvalidSplit(f"percents add up to {s // 100}.{s % 100:02d}%, not 100%")
        return by_weights(total, self.participants, list(self.basis_points))


@dataclass(frozen=True)
class ShareSplit:
    """Whole-number shares: "Asha 2, Ben 1" means Asha pays two thirds."""
    participants: tuple[str, ...]
    weights: tuple[int, ...]

    def __post_init__(self) -> None:
        checked(self.participants)
        if len(self.weights) != len(self.participants):
            raise InvalidSplit("one value per person is needed")

    def shares(self, total: int) -> dict[str, int]:
        if any(x < 0 for x in self.weights):
            raise InvalidSplit("a share is negative")
        if sum(self.weights) == 0:
            raise InvalidSplit("the shares add up to 0")
        return by_weights(total, self.participants, list(self.weights))


Rule = Union[EqualSplit, ExactSplit, PercentSplit, ShareSplit]


# ================= expenses, payments and the ledger =================
@dataclass(frozen=True)
class Debt:
    """from_ owes to this much."""
    from_: str
    to: str
    amount: int

    def reversed(self) -> Debt:
        return Debt(self.to, self.from_, self.amount)


@dataclass(frozen=True)
class Expense:
    """One version of an expense. Never changed: an edit makes version + 1."""
    id: int
    version: int
    description: str
    paid_by: str
    amount: int
    rule: Rule
    shares: dict[str, int]

    def debts(self) -> list[Debt]:
        """Who owes the payer what. The payer's own share is not a debt."""
        return [Debt(u, self.paid_by, s) for u, s in self.shares.items() if u != self.paid_by and s > 0]


@dataclass(frozen=True)
class ExpenseRecorded:
    expense: Expense

    def debts(self) -> list[Debt]:
        return self.expense.debts()


@dataclass(frozen=True)
class ExpenseReversed:
    expense: Expense
    why: str

    def debts(self) -> list[Debt]:
        return [d.reversed() for d in self.expense.debts()]


@dataclass(frozen=True)
class PaymentRecorded:
    """from_ paid to: it cancels that much of what from_ owed to."""
    from_: str
    to: str
    amount: int

    def debts(self) -> list[Debt]:
        return [Debt(self.to, self.from_, self.amount)]


Entry = Union[ExpenseRecorded, ExpenseReversed, PaymentRecorded]


class Ledger:
    """Append-only. Entries are never edited or removed, so the history is the audit trail."""

    def __init__(self) -> None:
        self._entries: list[Entry] = []

    def append(self, e: Entry) -> None:
        self._entries.append(e)

    def __len__(self) -> int:
        return len(self._entries)

    def fold(self) -> BalanceSheet:
        """Rebuild the balances from nothing. The cached sheet must always equal this."""
        b = BalanceSheet()
        for e in self._entries:
            for d in e.debts():
                b.apply(d)
        return b


# ================= balances =================
class BalanceSheet:
    def __init__(self) -> None:
        self._net: dict[str, int] = {}               # + is owed money, - owes money
        self._pair: dict[tuple[str, str], int] = {}  # key (a, b) with a < b; + means a owes b

    def apply(self, d: Debt) -> None:
        self._net[d.from_] = self._net.get(d.from_, 0) - d.amount
        self._net[d.to] = self._net.get(d.to, 0) + d.amount
        if d.from_ < d.to:
            k, v = (d.from_, d.to), d.amount
        else:
            k, v = (d.to, d.from_), -d.amount
        self._pair[k] = self._pair.get(k, 0) + v

    def net(self, user: str) -> int:
        return self._net.get(user, 0)

    def owes(self, a: str, b: str) -> int:
        """How much a owes b; negative when b owes a."""
        return self._pair.get((a, b), 0) if a < b else -self._pair.get((b, a), 0)

    def nets(self) -> dict[str, int]:
        return {u: v for u, v in sorted(self._net.items()) if v}

    def pairwise(self) -> list[Debt]:
        out = []
        for (a, b), v in sorted(self._pair.items()):
            if v > 0:
                out.append(Debt(a, b, v))
            elif v < 0:
                out.append(Debt(b, a, -v))
        return out

    def settled(self, user: str) -> bool:
        return not any(user in (d.from_, d.to) for d in self.pairwise())

    def __eq__(self, other: object) -> bool:
        return isinstance(other, BalanceSheet) and self.nets() == other.nets() and self.pairwise() == other.pairwise()


# ================= a group: one lock around every change =================
class Group:
    def __init__(self, gid: str, name: str, members: list[str]) -> None:
        self.id, self.name = gid, name
        self._members: list[str] = list(members)
        self._live: dict[int, Expense] = {}   # the latest version of each expense not deleted
        self._ledger = Ledger()
        self._balances = BalanceSheet()       # a cache of ledger.fold()
        self._lock = threading.Lock()

    def add(self, eid: int, description: str, paid_by: str, amount: int, rule: Rule) -> Expense:
        """Validate, then append to the ledger and update the cache, all under this group's lock."""
        with self._lock:
            e = self._build(eid, 1, description, paid_by, amount, rule)
            self._record(ExpenseRecorded(e))
            self._live[eid] = e
            return e

    def edit(self, eid: int, description: str, paid_by: str, amount: int, rule: Rule) -> Expense:
        """An edit never changes the old version: it reverses it and records the new one."""
        with self._lock:
            old = self._live.get(eid)
            if old is None:
                raise Refused(f"no expense {eid} in {self.name}")
            e = self._build(eid, old.version + 1, description, paid_by, amount, rule)  # validate first
            self._record(ExpenseReversed(old, f"edited to version {e.version}"))
            self._record(ExpenseRecorded(e))
            self._live[eid] = e
            return e

    def delete(self, eid: int) -> None:
        with self._lock:
            old = self._live.pop(eid, None)
            if old is None:
                raise Refused(f"no expense {eid} in {self.name}")
            self._record(ExpenseReversed(old, "deleted"))

    def settle(self, from_: str, to: str, amount: int) -> None:
        with self._lock:
            if amount <= 0:
                raise Refused("a payment must be more than zero")
            if from_ == to:
                raise Refused("a person cannot pay themselves")
            self._member(from_)
            self._member(to)
            self._record(PaymentRecorded(from_, to, amount))

    def leave(self, user: str) -> None:
        """Refused while the person owes or is owed anything in this group, even if their net is zero."""
        with self._lock:
            self._member(user)
            if not self._balances.settled(user):
                raise Refused(f"{user} still has balances in {self.name}: settle up first")
            self._members.remove(user)

    def _build(self, eid: int, version: int, description: str, paid_by: str, amount: int, rule: Rule) -> Expense:
        if amount <= 0:
            raise Refused("an expense must be more than zero")
        self._member(paid_by)
        for p in rule.participants:
            self._member(p)
        shares = rule.shares(amount)  # raises InvalidSplit
        return Expense(eid, version, description, paid_by, amount, rule, shares)

    def _member(self, user: str) -> None:
        if user not in self._members:
            raise Refused(f"{user} is not in {self.name}")

    def _record(self, e: Entry) -> None:
        self._ledger.append(e)
        for d in e.debts():
            self._balances.apply(d)

    def net(self, user: str) -> int:
        with self._lock:
            return self._balances.net(user)

    def owes(self, a: str, b: str) -> int:
        with self._lock:
            return self._balances.owes(a, b)

    def nets(self) -> dict[str, int]:
        with self._lock:
            return self._balances.nets()

    def pairwise(self) -> list[Debt]:
        with self._lock:
            return self._balances.pairwise()

    def cache_matches_ledger(self) -> bool:
        with self._lock:
            return self._balances == self._ledger.fold() and sum(self._balances.nets().values()) == 0

    def ledger_size(self) -> int:
        with self._lock:
            return len(self._ledger)

    def members(self) -> list[str]:
        with self._lock:
            return list(self._members)


# ================= the service =================
class SplitService:
    def __init__(self) -> None:
        self.names: dict[str, str] = {}
        self.groups: dict[str, Group] = {}
        self._ids = 0
        self._ids_lock = threading.Lock()

    def add_user(self, uid: str, name: str) -> None:
        self.names[uid] = name

    def create_group(self, gid: str, name: str, *members: str) -> Group:
        for m in members:
            if m not in self.names:
                raise Refused(f"unknown user {m}")
        g = Group(gid, name, list(members))
        if self.groups.setdefault(gid, g) is not g:
            raise Refused(f"group {gid} exists")
        return g

    def group(self, gid: str) -> Group:
        g = self.groups.get(gid)
        if g is None:
            raise Refused(f"no group {gid}")
        return g

    def _next_id(self) -> int:
        with self._ids_lock:
            self._ids += 1
            return self._ids

    def add_expense(self, gid: str, description: str, paid_by: str, amount: int, rule: Rule) -> Expense:
        return self.group(gid).add(self._next_id(), description, paid_by, amount, rule)

    def edit_expense(self, gid: str, eid: int, description: str, paid_by: str, amount: int, rule: Rule) -> Expense:
        return self.group(gid).edit(eid, description, paid_by, amount, rule)

    def delete_expense(self, gid: str, eid: int) -> None:
        self.group(gid).delete(eid)

    def settle_up(self, gid: str, from_: str, to: str, amount: int) -> None:
        self.group(gid).settle(from_, to, amount)

    def leave(self, gid: str, user: str) -> None:
        self.group(gid).leave(user)

    def overall_net(self, user: str) -> int:
        """A person's balance across every group: the sum of their group balances."""
        return sum(g.net(user) for g in list(self.groups.values()))

    def overall_owes(self, a: str, b: str) -> int:
        return sum(g.owes(a, b) for g in list(self.groups.values()))

    def suggest_payments(self, gid: str) -> list[Transfer]:
        return simplify(self.group(gid).nets())


# ================= debt simplification =================
@dataclass(frozen=True)
class Transfer:
    from_: str
    to: str
    amount: int


def simplify(net: dict[str, int]) -> list[Transfer]:
    """Greedy: the biggest debtor pays the biggest creditor as much as one of them needs, repeat.
    Each step settles at least one person, so n people with a balance need at most n - 1 payments."""
    creditors = [(-v, u) for u, v in net.items() if v > 0]   # heapq is a min-heap: store -amount
    debtors = [(v, u) for u, v in net.items() if v < 0]      # v is already negative
    heapq.heapify(creditors)
    heapq.heapify(debtors)
    out: list[Transfer] = []
    while creditors and debtors:
        c, cu = heapq.heappop(creditors)
        d, du = heapq.heappop(debtors)
        m = min(-c, -d)
        out.append(Transfer(du, cu, m))
        if -c > m:
            heapq.heappush(creditors, (c + m, cu))
        if -d > m:
            heapq.heappush(debtors, (d + m, du))
    return out


def fewest_transfers(net: dict[str, int]) -> int:
    """The true minimum, for tests: n people minus the most groups the balances split into that each sum to 0.
    It tries every subset (2^n of them), so it is for a dozen people at most."""
    v = [x for x in net.values() if x]
    n = len(v)
    full = (1 << n) - 1
    total = [0] * (full + 1)
    groups = [0] * (full + 1)
    for m in range(1, full + 1):
        low = (m & -m).bit_length() - 1
        total[m] = total[m & (m - 1)] + v[low]
        groups[m] = max(groups[m ^ (1 << i)] for i in range(n) if m >> i & 1)
        if total[m] == 0:
            groups[m] += 1
    return n - groups[full]


# ================= checks =================
def refused(fn, part: str) -> bool:
    try:
        fn()
        return False
    except Refused as e:
        return part in str(e)


def settle_all(net: dict[str, int], ts: list[Transfer]) -> dict[str, int]:
    left = dict(net)
    for t in ts:
        left[t.from_] = left.get(t.from_, 0) + t.amount
        left[t.to] = left.get(t.to, 0) - t.amount
    return {u: v for u, v in left.items() if v}


def show(net: dict[str, int]) -> str:
    return ", ".join(f"{u} {'+' if v > 0 else ''}{rs(v)}" for u, v in net.items())


ABC = ("asha", "ben", "chen")
ALL = ("asha", "ben", "chen", "dev")


def splits() -> None:
    assert EqualSplit(ABC).shares(10_000) == {"asha": 3334, "ben": 3333, "chen": 3333}     # Rs 100 / 3
    assert EqualSplit(("chen", "ben", "asha")).shares(10_000)["chen"] == 3334              # list order decides
    assert EqualSplit(ABC).shares(10_001) == {"asha": 3334, "ben": 3334, "chen": 3333}
    assert PercentSplit(ABC, (3333, 3333, 3334)).shares(1_000) == {"asha": 333, "ben": 333, "chen": 334}
    assert ShareSplit(ABC, (1, 2, 3)).shares(1_000) == {"asha": 167, "ben": 333, "chen": 500}
    assert ExactSplit(ABC, (5_000, 3_000, 2_000)).shares(10_000)["ben"] == 3_000
    for total in (1, 2, 99, 10_000, 123_457):
        for r in (EqualSplit(ABC), PercentSplit(ABC, (3333, 3333, 3334)), ShareSplit(ABC, (1, 2, 3))):
            assert sum(r.shares(total).values()) == total
    assert refused(lambda: ExactSplit(ABC, (5_000, 3_000, 1_000)).shares(10_000), "add up to Rs 90.00, not Rs 100.00")
    assert refused(lambda: PercentSplit(ABC, (3000, 3000, 3000)).shares(10_000), "90.00%, not 100%")
    assert refused(lambda: ShareSplit(ABC, (0, 0, 0)).shares(10_000), "add up to 0")
    assert refused(lambda: EqualSplit(("asha", "asha")), "listed twice")
    each = round(100 / 3, 2)                           # what a float-based app would store: 33.33
    assert each * 3 != 100 and round(each * 3 * 100) == 9_999   # one paisa has gone
    assert 0.1 + 0.2 != 0.3
    print("splits: Rs 100 / 3 = 33.34 + 33.33 + 33.33; percent and shares by largest remainder; "
          "exact, percent and empty shares refused; floats lose a paisa: OK")


def trip() -> SplitService:
    s = SplitService()
    for uid, name in (("asha", "Asha"), ("ben", "Ben"), ("chen", "Chen"), ("dev", "Dev")):
        s.add_user(uid, name)
    s.create_group("goa", "Goa trip", *ALL)
    return s


def flows() -> None:
    s = trip()
    hotel = s.add_expense("goa", "Hotel", "asha", 600_000, EqualSplit(ALL))                 # Rs 6000, 1500 each
    s.add_expense("goa", "Dinner", "ben", 240_000, ShareSplit(ALL, (1, 1, 1, 1)))           # Rs 2400, 600 each
    s.add_expense("goa", "Scuba", "chen", 300_000, ExactSplit(("chen", "dev"), (100_000, 200_000)))
    g = s.group("goa")
    assert g.nets() == {"asha": 390_000, "ben": 30_000, "chen": -10_000, "dev": -410_000}, g.nets()
    assert g.owes("ben", "asha") == 90_000 and g.owes("asha", "ben") == -90_000   # 1500 one way, 600 the other
    assert g.owes("dev", "chen") == 200_000 and g.cache_matches_ledger()
    print(f"flows: 3 expenses (equal, shares, exact) -> nets {show(g.nets())}; pairwise and net agree: OK")

    s.settle_up("goa", "dev", "asha", 150_000)                                              # Dev pays Asha Rs 1500
    assert g.owes("dev", "asha") == 0 and g.net("dev") == -260_000 and g.cache_matches_ledger()
    assert refused(lambda: s.settle_up("goa", "dev", "asha", 0), "more than zero")

    before = g.ledger_size()
    hotel2 = s.edit_expense("goa", hotel.id, "Hotel", "asha", 640_000, EqualSplit(ALL))     # it was Rs 6400
    assert hotel2.version == 2 and g.ledger_size() == before + 2
    assert g.net("asha") == 240_000 + 30_000 and g.cache_matches_ledger()
    assert refused(lambda: s.edit_expense("goa", hotel.id, "Hotel", "asha", 640_000,
                                          PercentSplit(ALL, (2500, 2500, 2500, 2000))), "95.00%")
    assert g.ledger_size() == before + 2                                                     # a bad edit changes nothing

    dinner_id = hotel.id + 1
    s.delete_expense("goa", dinner_id)
    assert g.net("ben") == -160_000 and g.cache_matches_ledger()
    assert refused(lambda: s.delete_expense("goa", dinner_id), "no expense")
    assert refused(lambda: s.add_expense("goa", "Gift", "esha", 1_000, EqualSplit(ALL)), "esha is not in Goa trip")
    assert refused(lambda: s.add_expense("goa", "Nothing", "asha", 0, EqualSplit(ALL)), "more than zero")
    print("flows: settle up, edit as reversal + version 2, delete as reversal; cache == fold(ledger): OK")

    assert refused(lambda: s.leave("goa", "dev"), "settle up first")
    t = trip()
    t.add_expense("goa", "Taxi", "asha", 2_000, ExactSplit(("ben",), (2_000,)))   # ben owes asha 20
    t.add_expense("goa", "Chai", "ben", 2_000, ExactSplit(("chen",), (2_000,)))   # chen owes ben 20
    assert t.group("goa").net("ben") == 0
    assert refused(lambda: t.leave("goa", "ben"), "settle up first")             # net 0, pairs not
    t.settle_up("goa", "ben", "asha", 2_000)
    t.settle_up("goa", "chen", "ben", 2_000)
    t.leave("goa", "ben")
    assert "ben" not in t.group("goa").members()
    assert refused(lambda: t.add_expense("goa", "Lunch", "ben", 100, EqualSplit(("ben",))), "not in")
    print("leave: refused while owing, and while net is 0 but pairwise is not; allowed after settling: OK")


def groups_vs_overall() -> None:
    s = trip()
    s.create_group("flat", "Flat 4B", "asha", "ben")
    s.add_expense("goa", "Hotel", "asha", 400_000, EqualSplit(ALL))                  # ben owes asha 1000
    s.add_expense("flat", "Rent", "ben", 3_000_000, EqualSplit(("asha", "ben")))     # asha owes ben 15000
    assert s.group("goa").owes("ben", "asha") == 100_000
    assert s.group("flat").owes("asha", "ben") == 1_500_000
    assert s.overall_owes("asha", "ben") == 1_400_000                              # the groups net out overall
    assert s.overall_net("asha") == 300_000 - 1_500_000
    print(f"groups: Goa says Ben owes Asha Rs 1000, Flat says Asha owes Ben Rs 15000; overall Asha owes Ben "
          f"{rs(s.overall_owes('asha', 'ben'))}: OK")


def simplification() -> None:
    net = {"asha": -9_000, "ben": -8_000, "chen": 2_000, "dev": 7_000, "esha": 8_000}
    g = simplify(net)
    assert not settle_all(net, g)
    assert len(g) == 4 and fewest_transfers(net) == 3       # ben->esha 80, asha->dev 70, asha->chen 20
    assert g[0] == Transfer("asha", "esha", 8_000)

    s = trip()
    s.add_expense("goa", "Hotel", "asha", 600_000, EqualSplit(ALL))
    s.add_expense("goa", "Dinner", "ben", 200_000, EqualSplit(ALL))
    s.add_expense("goa", "Taxi", "chen", 90_000, EqualSplit(("asha", "chen", "dev")))
    s.add_expense("goa", "Scuba", "dev", 400_000, EqualSplit(("ben", "dev")))
    goa = s.group("goa")
    pay = s.suggest_payments("goa")
    assert not settle_all(goa.nets(), pay)
    assert len(pay) <= len(goa.nets()) - 1 and len(pay) < len(goa.pairwise())

    r = random.Random(33)
    worse = 0
    for _ in range(1_500):
        n = 2 + r.randrange(7)
        b = {f"u{i}": (r.randrange(11) - 5) * 1_000 for i in range(n - 1)}
        b[f"u{n - 1}"] = -sum(b.values())
        ts = simplify(b)
        best = fewest_transfers(b)
        non_zero = sum(1 for x in b.values() if x)
        assert not settle_all(b, ts) and len(ts) <= max(0, non_zero - 1) and len(ts) >= best
        worse += len(ts) > best
    print(f"simplify: greedy 4 payments vs minimum 3 on {{-90,-80,+20,+70,+80}}; trip: {len(goa.pairwise())} pairwise "
          f"debts -> {len(pay)} payments; 1500 random groups, greedy above the minimum in {worse}: OK")


def concurrency() -> None:
    """Threads add expenses to one group at once. Every update must survive."""
    s = trip()
    g = s.group("goa")
    threads, each = 8, 1_000
    go = threading.Event()
    expected: list[dict[str, int]] = [{} for _ in range(threads)]

    def work(t: int) -> None:
        r = random.Random(t)
        mine = expected[t]
        go.wait()
        for _ in range(each):
            payer = ALL[r.randrange(4)]
            amount = 100 + r.randrange(100_000)
            e = s.add_expense("goa", "e", payer, amount, EqualSplit(ALL))
            mine[payer] = mine.get(payer, 0) + amount
            for u, sh in e.shares.items():
                mine[u] = mine.get(u, 0) - sh

    ts = [threading.Thread(target=work, args=(t,)) for t in range(threads)]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join()
    want: dict[str, int] = {}
    for mp in expected:
        for u, v in mp.items():
            want[u] = want.get(u, 0) + v
    want = {u: v for u, v in sorted(want.items()) if v}
    assert g.ledger_size() == threads * each
    assert g.nets() == want and g.cache_matches_ledger()
    print("threads: 8 threads added 8000 expenses to one group: every net matches, nets sum to 0, cache == ledger: OK")

    s2 = trip()
    left = threading.Event()
    go2 = threading.Event()

    def leaver() -> None:
        go2.wait()
        for _ in range(100_000):
            if left.is_set():
                return
            try:
                owe = s2.group("goa").owes("dev", "asha")
                if owe > 0:
                    s2.settle_up("goa", "dev", "asha", owe)
                elif owe < 0:
                    s2.settle_up("goa", "asha", "dev", -owe)
                s2.leave("goa", "dev")
                left.set()
            except Refused:
                pass                       # a new expense arrived in between: try again

    def adder() -> None:
        go2.wait()
        for i in range(10_000):
            try:
                s2.add_expense("goa", "e", "asha" if i % 2 == 0 else "dev", 200, EqualSplit(("asha", "dev")))
            except Refused:
                pass

    pair = [threading.Thread(target=leaver), threading.Thread(target=adder)]
    for t in pair:
        t.start()
    go2.set()
    for t in pair:
        t.join()
    g2 = s2.group("goa")
    assert not left.is_set() or ("dev" not in g2.members() and g2.owes("dev", "asha") == 0 and g2.net("dev") == 0)
    assert g2.cache_matches_ledger()
    print(f"threads: leave raced 10000 adds; dev {'left, and only with a zero balance' if left.is_set() else 'never got a settled moment'}"
          "; nobody left owing: OK")


def broken_for_comparison() -> int:
    """For comparison only: the same work on a plain list with no lock loses updates. Not asserted."""
    net = [0, 0, 0, 0]
    go = threading.Event()

    def work() -> None:
        go.wait()
        for i in range(3_000):
            payer = i & 3
            for u in range(4):
                read = net[u]                              # read ...
                time.sleep(0)                              # let another thread run here, as a busy server would
                net[u] = read + (400 if u == payer else 0) - 100   # ... then write: a write in between is lost

    ts = [threading.Thread(target=work) for _ in range(8)]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join()
    return sum(net)   # 0 if no update was lost


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    splits()
    flows()
    groups_vs_overall()
    simplification()
    concurrency()
    print(f"for comparison: no lock, 8 threads -> nets sum to {broken_for_comparison()} paise instead of 0 (varies run to run)")
    print("splitwise: OK")
