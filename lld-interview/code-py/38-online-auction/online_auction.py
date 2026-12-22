"""Design an online auction: sellers list items, bidders bid until an end time, the highest bid that meets
the reserve wins, and everyone who cares is told what happened.

Mirrors code/38-online-auction/OnlineAuction.java and page 38 (Design an online auction).
- Item, Bid                 a Bid is a frozen dataclass: sequence number, bidder, amount, hidden max, time.
- Status, NEXT              the auction lifecycle as a table: DRAFT -> SCHEDULED -> OPEN -> CLOSED ->
                            SOLD | UNSOLD, SOLD -> PAID | UNSOLD, SCHEDULED | OPEN -> CANCELLED. Every other
                            move is refused.
- rules()                   a list of bid rules; the first failure stops the bid: open and before the end,
                            not the seller, not banned, at least the minimum, funds (optional).
- tiered()                  the EXAMPLE increment table: the step grows with the price.
- Manual, Proxy             bidding strategies (typing.Protocol): the bid is the price, or automatic bidding
                            with a hidden maximum.
- Auction                   one threading.Lock per auction; rules, the new bid, its sequence number, the
                            soft-close extension and the close all happen under it.
- AuctionService            publish, place_bid, cancel, tick (the timer), pay, payment_failed (an EXAMPLE
                            second-chance policy), watch. Listeners are called after the lock is released.
- CasAuction, SingleWriter  two other fixes for the bid race.
Times are seconds, amounts whole rupees. Every number is an example, not any site's real value.
What differs in Python:
- There is no AtomicReference. CasAuction's compare_and_set is a tiny method that compares and swaps under a
  private lock: the same contract (one caller wins), and the bid logic around it still reads, checks, and retries.
- The GIL does not make "read the highest, check, write" one step: a thread can be switched out between the
  check and the write, so the lock is needed exactly as in Java.
- SingleWriter is one worker thread reading a queue.Queue; callers wait on a concurrent.futures.Future.
"""
from __future__ import annotations

import random
import threading
import time
from concurrent.futures import Future
from dataclasses import dataclass, field
from enum import Enum
from queue import Queue
from typing import Callable, Protocol

# ---- example values ----
SNIPE_WINDOW = 120          # soft close: a bid in the last 2 minutes moves the end to bid time + 2 minutes
ENDING_SOON = 600           # "ending soon" goes out 10 minutes before the end
PAY_WITHIN = 2 * 24 * 3600  # the winner has 2 days to pay


def rs(r: int) -> str:
    return f"Rs {r:,}"


# ================= values =================
@dataclass(frozen=True)
class Item:
    id: str
    title: str
    seller_id: str


@dataclass(frozen=True)
class Bid:
    """One accepted bid. Immutable: a new price is a new Bid."""
    seq: int
    bidder_id: str
    amount: int
    max: int
    at: int
    auto: bool = False

    def __str__(self) -> str:
        return f"{self.bidder_id} {rs(self.amount)}" + (" (auto)" if self.auto else "")


@dataclass(frozen=True)
class Result:
    ok: bool
    reason: str
    seq: int = -1


@dataclass(frozen=True)
class Event:
    kind: str
    auction_id: str
    user_id: str | None
    text: str


class Role(Enum):
    SELLER = "seller"
    BIDDER = "bidder"
    SYSTEM = "system"
    ADMIN = "admin"


# ================= the lifecycle =================
class Status(Enum):
    DRAFT = "DRAFT"
    SCHEDULED = "SCHEDULED"
    OPEN = "OPEN"
    CLOSED = "CLOSED"
    SOLD = "SOLD"
    UNSOLD = "UNSOLD"
    PAID = "PAID"
    CANCELLED = "CANCELLED"


NEXT: dict[Status, frozenset[Status]] = {
    Status.DRAFT: frozenset({Status.SCHEDULED}),
    Status.SCHEDULED: frozenset({Status.OPEN, Status.CANCELLED}),
    Status.OPEN: frozenset({Status.CLOSED, Status.CANCELLED}),
    Status.CLOSED: frozenset({Status.SOLD, Status.UNSOLD}),
    Status.SOLD: frozenset({Status.PAID, Status.UNSOLD}),
    Status.UNSOLD: frozenset(),
    Status.PAID: frozenset(),
    Status.CANCELLED: frozenset(),
}


def legal(frm: Status, to: Status) -> bool:
    return to in NEXT[frm]


# ================= increments and bidding strategies =================
def tiered(p: int) -> int:
    """EXAMPLE increment table: below Rs 1,000 +50; up to 4,999 +100; up to 19,999 +250; above +500."""
    return 50 if p < 1_000 else 100 if p < 5_000 else 250 if p < 20_000 else 500


class BiddingStrategy(Protocol):
    def minimum(self, a: Auction, bidder_id: str) -> int: ...
    def place(self, a: Auction, bidder_id: str, amount: int, now: int, seq: Callable[[], int]) -> list[Bid]: ...


class Manual:
    """A plain auction: the bid is the new price."""

    def minimum(self, a: Auction, bidder_id: str) -> int:
        return a.start_price if a.leader is None else a.price + a.inc(a.price)

    def place(self, a: Auction, bidder_id: str, amount: int, now: int, seq: Callable[[], int]) -> list[Bid]:
        a.price, a.leader = amount, bidder_id
        a.max_of[bidder_id] = max(a.max_of.get(bidder_id, 0), amount)
        return [Bid(seq(), bidder_id, amount, amount, now)]


class Proxy:
    """Automatic bidding: the system bids for the leader one increment above the best rival's maximum, never
    above the leader's own. A tie on the maximum goes to the bidder who reached it first."""

    def minimum(self, a: Auction, bidder_id: str) -> int:
        if a.leader is None:
            return a.start_price
        if a.leader == bidder_id:
            return a.max_of[bidder_id] + 1
        return a.price + a.inc(a.price)

    def place(self, a: Auction, x: str, mx: int, now: int, seq: Callable[[], int]) -> list[Bid]:
        out: list[Bid] = []
        if a.leader is None:
            a.leader, a.price = x, a.start_price
            a.max_of[x] = mx
            out.append(Bid(seq(), x, a.price, mx, now))
        elif a.leader == x:
            a.max_of[x] = mx                                   # a hidden raise: no public bid
        else:
            lm = a.max_of[a.leader]
            a.max_of[x] = max(a.max_of.get(x, 0), mx)
            if mx > lm:                                        # x takes the lead
                if lm > a.price:
                    out.append(Bid(seq(), a.leader, lm, lm, now, True))
                a.price, a.leader = min(mx, lm + a.inc(lm)), x
                out.append(Bid(seq(), x, a.price, mx, now, True))
            else:                                              # the leader's max covers it
                out.append(Bid(seq(), x, mx, mx, now))
                p = min(lm, mx + a.inc(mx))
                if p > mx:
                    out.append(Bid(seq(), a.leader, p, lm, now, True))
                a.price = p                                    # p == mx is a tie: the earlier max keeps the lead
        lead = a.max_of[a.leader]
        if lead >= a.reserve and a.price < a.reserve:          # a max that meets the reserve lifts the price to it
            a.price = a.reserve
            out.append(Bid(seq(), a.leader, a.price, lead, now, True))
        return out


# ================= the bid rules =================
@dataclass(frozen=True)
class BidRequest:
    a: Auction
    bidder_id: str
    amount: int
    now: int


BidRule = Callable[[BidRequest], "str | None"]        # None = passes, else the reason
Funds = Callable[[str, int], bool]


def rules(banned: set[str], funds: Funds) -> list[BidRule]:
    def is_open(r: BidRequest) -> str | None:
        if r.a.status is not Status.OPEN:
            return f"the auction is {r.a.status.value}"
        return "the auction has ended" if r.now >= r.a.end_at else None

    def not_seller(r: BidRequest) -> str | None:
        return "a seller cannot bid on their own item" if r.bidder_id == r.a.item.seller_id else None

    def not_banned(r: BidRequest) -> str | None:
        return f"{r.bidder_id} is banned from bidding" if r.bidder_id in banned else None

    def at_least(r: BidRequest) -> str | None:
        m = r.a.bidding.minimum(r.a, r.bidder_id)
        return f"the bid must be at least {rs(m)}" if r.amount < m else None

    def has_funds(r: BidRequest) -> str | None:
        return None if funds(r.bidder_id, r.amount) else f"not enough funds to hold {rs(r.amount)}"

    return [is_open, not_seller, not_banned, at_least, has_funds]


# ================= the auction =================
@dataclass(eq=False)
class Auction:
    id: str
    item: Item
    start_price: int
    reserve: int
    start_at: int
    end_at: int
    bidding: BiddingStrategy
    soft_close: bool
    inc: Callable[[int], int] = tiered
    lock: threading.Lock = field(default_factory=threading.Lock)
    watchers: set[str] = field(default_factory=set)
    # guarded by lock
    status: Status = Status.DRAFT
    price: int = 0
    close_seq: int = -1
    pay_by: int = 0
    leader: str | None = None
    winner: str | None = None
    sale_price: int = 0
    ending_soon_sent: bool = False
    bids: list[Bid] = field(default_factory=list)
    max_of: dict[str, int] = field(default_factory=dict)
    failed_payers: set[str] = field(default_factory=set)
    history: list[str] = field(default_factory=lambda: ["DRAFT"])

    def move(self, to: Status) -> None:
        if not legal(self.status, to):
            raise ValueError(f"{self.status.value} -> {to.value} is not allowed")
        self.status = to
        self.history.append(to.value)


class Seq:
    def __init__(self) -> None:
        self._n = 0
        self._lock = threading.Lock()

    def next(self) -> int:
        with self._lock:
            self._n += 1
            return self._n


# ================= the service =================
class AuctionService:
    def __init__(self, funds: Funds = lambda u, amt: True) -> None:
        self.auctions: dict[str, Auction] = {}
        self.banned: set[str] = set()
        self.listeners: list[Callable[[Event], None]] = []
        self.seq = Seq()
        self.rules = rules(self.banned, funds)
        self.second_chance = True                      # EXAMPLE policy: offer the item to the runner-up

    def create(self, id: str, item: Item, start: int, reserve: int, start_at: int, end_at: int,
               b: BiddingStrategy, soft: bool) -> Auction:
        a = Auction(id, item, start, reserve, start_at, end_at, b, soft)
        self.auctions[id] = a
        return a

    def watch(self, user_id: str, auction_id: str) -> None:
        a = self.auctions[auction_id]
        with a.lock:
            a.watchers.add(user_id)

    def publish(self, events: list[Event]) -> None:
        """Observers are called here, after the lock is released."""
        for e in events:
            for listener in self.listeners:
                listener(e)

    def publish_listing(self, auction_id: str, who: str) -> Result:
        a = self.auctions[auction_id]
        with a.lock:
            if who != a.item.seller_id:
                return Result(False, "only the seller can publish")
            if a.status is not Status.DRAFT:
                return Result(False, "only a draft can be published")
            if a.end_at <= a.start_at:
                return Result(False, "the end must be after the start")
            a.move(Status.SCHEDULED)
            return Result(True, "scheduled")

    def place_bid(self, auction_id: str, bidder_id: str, amount: int, now: int) -> Result:
        """Rules, the new bid, its sequence number and the soft-close extension: one step under the lock."""
        a = self.auctions.get(auction_id)
        if a is None:
            return Result(False, "no such auction")
        events: list[Event] = []
        with a.lock:
            req = BidRequest(a, bidder_id, amount, now)
            for rule in self.rules:
                why = rule(req)
                if why is not None:
                    return Result(False, why)
            before = a.leader
            first = self.seq.next()
            used = [False]

            def seq() -> int:
                if not used[0]:
                    used[0] = True
                    return first
                return self.seq.next()
            a.bids.extend(a.bidding.place(a, bidder_id, amount, now, seq))
            if a.soft_close and a.end_at - now < SNIPE_WINDOW:     # anti-sniping: a late bid moves the end
                a.end_at = now + SNIPE_WINDOW
                events.append(Event("EXTENDED", a.id, None, f"now ends at t={a.end_at}"))
            if before is not None and before != a.leader:
                events.append(Event("OUTBID", a.id, before, f"you were outbid: {rs(a.price)}"))
            if bidder_id != a.leader:
                events.append(Event("OUTBID", a.id, bidder_id, f"outbid at once by an automatic bid: {rs(a.price)}"))
            r = Result(True, f"you are the highest bidder at {rs(a.price)}" if bidder_id == a.leader
                       else "accepted, but another bidder's maximum is higher", first)
        self.publish(events)                                    # after the change is committed
        return r

    def cancel(self, auction_id: str, who: str, role: Role) -> Result:
        """Seller: SCHEDULED or OPEN with no bids yet (EXAMPLE rule). Admin: SCHEDULED or OPEN at any time."""
        a = self.auctions[auction_id]
        events: list[Event] = []
        with a.lock:
            if a.status not in (Status.SCHEDULED, Status.OPEN):
                return Result(False, f"cannot cancel when {a.status.value}")
            if role is Role.SELLER:
                if who != a.item.seller_id:
                    return Result(False, "not your auction")
                if a.bids:
                    return Result(False, "the seller cannot cancel after the first bid")
            elif role is not Role.ADMIN:
                return Result(False, f"{role.value} cannot cancel")
            a.move(Status.CANCELLED)
            events = [Event("CANCELLED", a.id, u, "the auction was cancelled") for u in a.max_of]
        self.publish(events)
        return Result(True, "cancelled")

    def tick(self, now: int) -> None:
        """The timer: opens auctions, sends "ending soon", closes at the end time, handles missed payments."""
        for a in list(self.auctions.values()):
            events: list[Event] = []
            with a.lock:
                if a.status is Status.SCHEDULED and now >= a.start_at:
                    a.move(Status.OPEN)
                if (a.status is Status.OPEN and not a.ending_soon_sent
                        and a.end_at - now <= ENDING_SOON and now < a.end_at):
                    a.ending_soon_sent = True
                    for u in sorted(a.watchers | set(a.max_of)):
                        events.append(Event("ENDING_SOON", a.id, u, f"ends at t={a.end_at}"))
                if a.status is Status.OPEN and now >= a.end_at:     # re-checks the end: it may have moved
                    self._close_locked(a, now, events)
                if a.status is Status.SOLD and now > a.pay_by:
                    self._fail_payment_locked(a, now, events)
            self.publish(events)

    def _close_locked(self, a: Auction, now: int, events: list[Event]) -> None:
        a.close_seq = self.seq.next()
        a.move(Status.CLOSED)
        if a.leader is not None and a.price >= a.reserve:
            a.move(Status.SOLD)
            a.winner, a.sale_price, a.pay_by = a.leader, a.price, now + PAY_WITHIN
            events.append(Event("WON", a.id, a.winner, f"you won at {rs(a.price)}"))
            events.append(Event("SOLD", a.id, a.item.seller_id, f"sold to {a.winner} at {rs(a.price)}"))
        else:
            a.move(Status.UNSOLD)
            events.append(Event("UNSOLD", a.id, a.item.seller_id, "no bids" if a.leader is None else "reserve not met"))
        for u in sorted((a.watchers | set(a.max_of)) - {a.winner}):
            events.append(Event("ENDED", a.id, u, "the auction ended"))

    def pay(self, auction_id: str, who: str) -> Result:
        a = self.auctions[auction_id]
        with a.lock:
            if a.status is not Status.SOLD:
                return Result(False, f"nothing to pay when {a.status.value}")
            if who != a.winner:
                return Result(False, f"{who} is not the winner")
            a.move(Status.PAID)
            return Result(True, f"paid {rs(a.sale_price)}")

    def payment_failed(self, auction_id: str, now: int) -> Result:
        a = self.auctions[auction_id]
        events: list[Event] = []
        with a.lock:
            if a.status is not Status.SOLD:
                return Result(False, f"no payment is due when {a.status.value}")
            self._fail_payment_locked(a, now, events)
            r = Result(True, f"offered to {a.winner}" if a.status is Status.SOLD else "unsold")
        self.publish(events)
        return r

    def _fail_payment_locked(self, a: Auction, now: int, events: list[Event]) -> None:
        """EXAMPLE second-chance policy: offer the item to the best other bidder at their own highest bid, if it
        meets the reserve; otherwise UNSOLD. The status stays SOLD while the winner changes."""
        a.failed_payers.add(a.winner or "")
        nxt: Bid | None = None
        if self.second_chance:
            for b in a.bids:
                if b.bidder_id not in a.failed_payers and b.amount >= a.reserve and (nxt is None or b.amount > nxt.amount):
                    nxt = b
        if nxt is None:
            a.move(Status.UNSOLD)
            events.append(Event("UNSOLD", a.id, a.item.seller_id, "the winner did not pay"))
        else:
            a.winner, a.sale_price, a.pay_by = nxt.bidder_id, nxt.amount, now + PAY_WITHIN
            events.append(Event("SECOND_CHANCE", a.id, a.winner, f"offered at your bid of {rs(a.sale_price)}"))


class Inbox:
    """Keeps every message per user, as a notification service would deliver them."""

    def __init__(self) -> None:
        self.by_user: dict[str, list[str]] = {}
        self.lock = threading.Lock()

    def __call__(self, e: Event) -> None:
        if e.user_id is not None:
            with self.lock:
                self.by_user.setdefault(e.user_id, []).append(e.kind)

    def of(self, u: str) -> list[str]:
        with self.lock:
            return list(self.by_user.get(u, []))


# ================= two other fixes for the bid race =================
@dataclass(frozen=True)
class Top:
    amount: int
    bidder_id: str | None
    seq: int
    closed: bool = False


class CasAuction:
    """Fix 2: compare-and-set on one immutable Top. Closing swaps in a closed Top. Manual bidding only."""

    def __init__(self, start: int, seq: Seq) -> None:
        self.start, self.seq = start, seq
        self._top = Top(0, None, 0)
        self._swap = threading.Lock()                  # stands in for the hardware compare-and-set

    def top(self) -> Top:
        return self._top

    def compare_and_set(self, expect: Top, new: Top) -> bool:
        with self._swap:
            if self._top is not expect:
                return False
            self._top = new
            return True

    def bid(self, bidder_id: str, amount: int) -> Result:
        while True:
            cur = self._top
            if cur.closed:
                return Result(False, "the auction has ended")
            m = self.start if cur.bidder_id is None else cur.amount + tiered(cur.amount)
            if amount < m:
                return Result(False, f"the bid must be at least {rs(m)}")
            nxt = Top(amount, bidder_id, self.seq.next())
            if self.compare_and_set(cur, nxt):
                return Result(True, "highest", nxt.seq)
            # someone changed the top since we read it: read again and re-check

    def close(self) -> int:
        while True:
            cur = self._top
            if cur.closed:
                return cur.seq
            done = Top(cur.amount, cur.bidder_id, self.seq.next(), True)
            if self.compare_and_set(cur, done):
                return done.seq


class SingleWriter:
    """Fix 3: every bid of the auction goes into one queue; one thread applies them in turn."""

    def __init__(self, svc: AuctionService) -> None:
        self.svc = svc
        self.q: Queue[tuple[Future[Result], tuple[str, str, int, int]] | None] = Queue()
        self.worker = threading.Thread(target=self._run, daemon=True)
        self.worker.start()

    def _run(self) -> None:
        while (job := self.q.get()) is not None:
            fut, args = job
            fut.set_result(self.svc.place_bid(*args))

    def bid(self, auction_id: str, bidder_id: str, amount: int, now: int) -> Future[Result]:
        f: Future[Result] = Future()
        self.q.put((f, (auction_id, bidder_id, amount, now)))
        return f

    def close(self) -> None:
        self.q.put(None)
        self.worker.join()


# ================= demo and checks =================
def fresh(inbox: Inbox | None) -> AuctionService:
    s = AuctionService()
    if inbox is not None:
        s.listeners.append(inbox)
    return s


def open_auction(s: AuctionService, id: str, start: int, reserve: int, end: int, b: BiddingStrategy, soft: bool) -> Auction:
    a = s.create(id, Item("i-" + id, "Old camera", "sara"), start, reserve, 0, end, b, soft)
    assert s.publish_listing(id, "sara").ok
    s.tick(0)
    assert a.status is Status.OPEN
    return a


def flows() -> None:
    inbox = Inbox()
    s = fresh(inbox)
    a = s.create("a1", Item("cam", "Old camera", "sara"), 1_000, 1_100, 100, 10_000, Manual(), False)
    assert not s.publish_listing("a1", "asha").ok
    assert s.place_bid("a1", "asha", 1_000, 50).reason == "the auction is DRAFT"
    assert s.publish_listing("a1", "sara").ok
    s.tick(99)
    assert a.status is Status.SCHEDULED
    s.tick(100)
    assert a.status is Status.OPEN
    s.watch("wes", "a1")
    assert s.place_bid("a1", "asha", 900, 200).reason == "the bid must be at least Rs 1,000"
    assert s.place_bid("a1", "asha", 1_000, 200).ok
    assert s.place_bid("a1", "ben", 1_050, 300).reason == "the bid must be at least Rs 1,100"
    assert s.place_bid("a1", "ben", 1_100, 300).ok
    assert s.place_bid("a1", "sara", 5_000, 310).reason == "a seller cannot bid on their own item"
    s.banned.add("bob")
    assert s.place_bid("a1", "bob", 5_000, 320).reason == "bob is banned from bidding"
    assert s.place_bid("a1", "asha", 1_200, 400).ok
    assert a.price == 1_200 and a.leader == "asha"
    assert inbox.of("asha") == ["OUTBID"] and inbox.of("ben") == ["OUTBID"]
    s.tick(9_400)
    assert inbox.of("wes") == ["ENDING_SOON"] and "ENDING_SOON" in inbox.of("ben")
    s.tick(9_500)
    assert len(inbox.of("wes")) == 1
    assert s.place_bid("a1", "ben", 1_300, 10_000).reason == "the auction has ended"
    s.tick(10_000)
    assert a.status is Status.SOLD and a.winner == "asha" and a.sale_price == 1_200
    assert "WON" in inbox.of("asha") and inbox.of("sara") == ["SOLD"] and "ENDED" in inbox.of("wes")
    assert s.place_bid("a1", "ben", 1_300, 10_001).reason == "the auction is SOLD"
    assert not s.pay("a1", "ben").ok
    assert s.pay("a1", "asha").ok and a.status is Status.PAID
    assert a.history == ["DRAFT", "SCHEDULED", "OPEN", "CLOSED", "SOLD", "PAID"]
    print(f"happy path: [{', '.join(map(str, a.bids))}], {' -> '.join(a.history)}: OK")

    b = open_auction(s, "a2", 1_000, 2_000, 500, Manual(), False)
    assert s.place_bid("a2", "asha", 1_500, 10).ok
    s.tick(500)
    assert b.status is Status.UNSOLD and b.winner is None
    c = open_auction(s, "a3", 1_000, 0, 500, Manual(), False)
    s.tick(500)
    assert c.status is Status.UNSOLD
    print("reserve: highest Rs 1,500 under a Rs 2,000 reserve -> UNSOLD; no bids -> UNSOLD: OK")

    d = open_auction(s, "a4", 1_000, 0, 500, Manual(), False)
    assert s.place_bid("a4", "asha", 1_000, 10).ok
    assert s.cancel("a4", "sara", Role.SELLER).reason == "the seller cannot cancel after the first bid"
    assert not s.cancel("a4", "asha", Role.BIDDER).ok
    n = len(inbox.of("asha"))
    assert s.cancel("a4", "root", Role.ADMIN).ok and d.status is Status.CANCELLED
    assert len(inbox.of("asha")) == n + 1
    e = open_auction(s, "a5", 1_000, 0, 500, Manual(), False)
    assert s.cancel("a5", "sara", Role.SELLER).ok and e.status is Status.CANCELLED
    assert not s.cancel("a5", "root", Role.ADMIN).ok
    print("cancel: seller refused after the first bid, admin allowed; seller allowed before any bid: OK")

    soft = open_auction(s, "a6", 1_000, 0, 1_000, Manual(), True)
    assert s.place_bid("a6", "asha", 1_000, 500).ok and soft.end_at == 1_000
    assert s.place_bid("a6", "ben", 1_100, 970).ok and soft.end_at == 1_090
    s.tick(1_000)
    assert soft.status is Status.OPEN
    assert s.place_bid("a6", "asha", 1_200, 1_080).ok and soft.end_at == 1_200
    s.tick(1_200)
    assert soft.status is Status.SOLD and soft.winner == "asha"
    hard = open_auction(s, "a7", 1_000, 0, 1_000, Manual(), False)
    assert s.place_bid("a7", "asha", 1_000, 999).ok and hard.end_at == 1_000
    assert not s.place_bid("a7", "ben", 1_100, 1_000).ok
    print("soft close: the end moves 1000 -> 1090 -> 1200; hard close: a bid at the end time is refused: OK")

    in2 = Inbox()
    s2 = fresh(in2)
    p = open_auction(s2, "p1", 1_000, 1_000, 500, Manual(), False)
    for who, amt, t in (("asha", 1_000, 10), ("ben", 1_100, 20), ("chen", 1_200, 30)):
        assert s2.place_bid("p1", who, amt, t).ok
    s2.tick(500)
    assert p.winner == "chen"
    assert s2.payment_failed("p1", 600).ok and p.status is Status.SOLD and p.winner == "ben" and p.sale_price == 1_100
    assert "SECOND_CHANCE" in in2.of("ben")
    s2.tick(600 + PAY_WITHIN + 1)
    assert p.winner == "asha" and p.sale_price == 1_000
    assert s2.payment_failed("p1", 700 + PAY_WITHIN).ok and p.status is Status.UNSOLD
    assert p.history == ["DRAFT", "SCHEDULED", "OPEN", "CLOSED", "SOLD", "UNSOLD"]
    print("payment: chen fails -> ben at Rs 1,100; ben misses the deadline -> asha at Rs 1,000; asha fails -> UNSOLD: OK")

    s3 = AuctionService(lambda u, amt: u != "poor" or amt <= 1_000)
    open_auction(s3, "f1", 1_000, 0, 500, Manual(), False)
    assert s3.place_bid("f1", "poor", 1_000, 10).ok
    assert s3.place_bid("f1", "poor", 1_100, 20).reason == "not enough funds to hold Rs 1,100"
    print("funds: a bid the wallet cannot hold is refused: OK")


def proxy() -> None:
    inbox = Inbox()
    s = fresh(inbox)
    a = open_auction(s, "x1", 1_000, 1_000, 500, Proxy(), False)
    assert s.place_bid("x1", "asha", 1_500, 10).ok
    assert a.price == 1_000 and a.leader == "asha"
    r = s.place_bid("x1", "ben", 1_250, 20)
    assert r.ok and not r.reason.startswith("you are")
    assert a.price == 1_350 and a.leader == "asha"
    assert inbox.of("ben") == ["OUTBID"] and inbox.of("asha") == []
    assert s.place_bid("x1", "ben", 1_600, 30).ok
    assert a.price == 1_600 and a.leader == "ben" and inbox.of("asha") == ["OUTBID"]
    assert s.place_bid("x1", "chen", 1_650, 40).reason == "the bid must be at least Rs 1,700"
    assert s.place_bid("x1", "ben", 1_600, 50).reason == "the bid must be at least Rs 1,601"
    shown = ", ".join(map(str, a.bids))
    assert shown == "asha Rs 1,000, ben Rs 1,250, asha Rs 1,350 (auto), asha Rs 1,500 (auto), ben Rs 1,600 (auto)"
    print(f"proxy: [{shown}]: OK")

    t = open_auction(s, "x2", 1_000, 0, 500, Proxy(), False)
    assert s.place_bid("x2", "asha", 1_500, 10).ok
    assert s.place_bid("x2", "ben", 1_500, 20).ok
    assert t.price == 1_500 and t.leader == "asha"
    print("proxy tie: both max Rs 1,500 -> asha keeps the lead (her max came first): OK")

    rv = open_auction(s, "x3", 1_000, 1_400, 500, Proxy(), False)
    assert s.place_bid("x3", "asha", 2_000, 10).ok and rv.price == 1_400
    assert s.place_bid("x3", "asha", 2_500, 20).ok and rv.price == 1_400
    s.tick(500)
    assert rv.status is Status.SOLD and rv.sale_price == 1_400
    print("proxy reserve: a lone max of Rs 2,000 with a Rs 1,400 reserve -> price Rs 1,400, sold: OK")


def rules_and_table() -> None:
    illegal = 0
    for f in Status:
        for t in Status:
            a = Auction("t", Item("i", "x", "s"), 1, 0, 0, 1, Manual(), False)
            a.status = f
            try:
                a.move(t)
                threw = False
            except ValueError:
                threw = True
            assert threw == (not legal(f, t))
            illegal += threw
    assert illegal == 55
    assert (tiered(999), tiered(1_000), tiered(5_000), tiered(20_000)) == (50, 100, 250, 500)
    print("rules: 55 illegal (from, to) pairs refused; increment table checked: OK")


def run_all(tasks: list[Callable[[], None]]) -> None:
    """Starts the tasks together (a barrier) and waits for all of them; re-raises the first failure."""
    go = threading.Barrier(len(tasks))
    errors: list[BaseException] = []

    def wrap(t: Callable[[], None]) -> Callable[[], None]:
        def run() -> None:
            go.wait()
            try:
                t()
            except BaseException as e:   # noqa: BLE001  (report it in the main thread)
                errors.append(e)
        return run
    ts = [threading.Thread(target=wrap(t)) for t in tasks]
    for th in ts:
        th.start()
    for th in ts:
        th.join()
    if errors:
        raise errors[0]


def check_manual(acc: list[tuple[int, str, int]], price: int, leader: str | None) -> None:
    """Accepted bids in sequence order have strictly rising amounts; the final price is the largest."""
    acc = sorted(acc)
    for x, y in zip(acc, acc[1:]):
        assert y[2] > x[2], "out of order"
    assert acc[-1][2] == price and acc[-1][1] == leader


def current_min(a: Auction) -> int:
    with a.lock:
        return a.start_price if a.leader is None else a.price + tiered(a.price)


def concurrency() -> None:
    s = fresh(None)
    a = open_auction(s, "hot", 1_000, 0, 1_000_000, Manual(), False)
    acc: list[tuple[int, str, int]] = []
    acc_lock = threading.Lock()

    def bidder(who: str, seed: int, n: int) -> Callable[[], None]:
        def run() -> None:
            rnd = random.Random(seed)
            for _ in range(n):
                amt = current_min(a) + rnd.randrange(3) * 50 - (100 if rnd.randrange(4) == 0 else 0)
                r = s.place_bid("hot", who, amt, 10)
                if r.ok:
                    with acc_lock:
                        acc.append((r.seq, who, amt))
        return run
    run_all([bidder(f"u{t}", t, 200) for t in range(8)])
    check_manual(acc, a.price, a.leader)
    assert len(acc) == len(a.bids)
    print(f"threads: 8 x 200 bids on one auction with a lock: {len(acc)} accepted, rising, final price = the largest: OK")

    late = total = 0
    for _ in range(40):
        s2 = fresh(None)
        b = open_auction(s2, "c", 1_000, 0, 100, Manual(), False)
        got: list[tuple[int, str, int]] = []
        closed = threading.Event()

        def bid_loop(who: str) -> Callable[[], None]:
            def run() -> None:
                for _ in range(40):
                    amt = current_min(b)
                    was_closed = closed.is_set()
                    r = s2.place_bid("c", who, amt, 99)
                    if r.ok:
                        assert not was_closed, "accepted after close"
                        with acc_lock:
                            got.append((r.seq, who, amt))
            return run

        def closer() -> None:
            time.sleep(random.uniform(0, 0.002))    # let some bids in first
            s2.tick(100)
            closed.set()
        run_all([bid_loop(f"b{t}") for t in range(4)] + [closer])
        assert b.status in (Status.SOLD, Status.UNSOLD)
        total += len(got)
        late += sum(1 for x in got if x[0] > b.close_seq)
        if got:
            check_manual(got, b.price, b.leader)
    assert late == 0
    print(f"threads: 40 rounds of 4 bidders racing the close: {total} accepted, every one before the close: OK")

    for rnd_round in range(20):
        s3 = fresh(None)
        p = open_auction(s3, "px", 1_000, 0, 1_000_000, Proxy(), False)
        best: dict[str, tuple[int, int]] = {}

        def proxy_bidder(who: str, seed: int) -> Callable[[], None]:
            def run() -> None:
                rnd = random.Random(seed)
                for _ in range(20):
                    m = 1_000 + rnd.randrange(80) * 50
                    r = s3.place_bid("px", who, m, 10)
                    if r.ok:
                        with acc_lock:
                            if who not in best or m > best[who][0]:
                                best[who] = (m, r.seq)
            return run
        run_all([proxy_bidder(f"p{t}", rnd_round * 100 + t) for t in range(6)])
        es = sorted(best.items(), key=lambda kv: (-kv[1][0], kv[1][1]))
        top = es[0][1][0]
        assert p.leader == es[0][0]
        if len(es) == 1:
            assert p.price == 1_000
        else:                                    # at least the best rival's max, at most one increment above it
            rival = es[1][1][0]
            assert rival <= p.price <= min(top, rival + tiered(rival))
        assert all(y.amount >= x.amount for x, y in zip(p.bids, p.bids[1:]))
    print("threads: 20 rounds x 6 proxy bidders: leader = highest max (earliest on a tie), "
          "best rival's max <= price <= min(top max, rival's max + increment): OK")

    seq = Seq()
    cas = CasAuction(1_000, seq)
    cacc: list[tuple[int, str, int]] = []
    cas_closed = threading.Event()
    close_seq = [10**18]

    def cas_bidder(who: str) -> Callable[[], None]:
        def run() -> None:
            for _ in range(500):
                cur = cas.top()
                amt = 1_000 if cur.bidder_id is None else cur.amount + tiered(cur.amount)
                was_closed = cas_closed.is_set()
                r = cas.bid(who, amt)
                if r.ok:
                    assert not was_closed
                    with acc_lock:
                        cacc.append((r.seq, who, amt))
        return run

    def cas_closer() -> None:
        time.sleep(0.003)
        close_seq[0] = cas.close()
        cas_closed.set()
    run_all([cas_bidder(f"c{t}") for t in range(6)] + [cas_closer])
    end = cas.top()
    if cacc:
        check_manual(cacc, end.amount, end.bidder_id)
    assert all(x[0] < close_seq[0] for x in cacc)
    print(f"threads: compare-and-set, 6 x 500 bids and a close: {len(cacc)} accepted, rising, all before the close: OK")

    s4 = fresh(None)
    w = open_auction(s4, "sw", 1_000, 0, 1_000_000, Manual(), False)
    wacc: list[tuple[int, str, int]] = []
    writer = SingleWriter(s4)

    def sw_bidder(who: str, seed: int) -> Callable[[], None]:
        def run() -> None:
            rnd = random.Random(seed)
            for i in range(150):
                amt = 1_000 + i * 400 + rnd.randrange(8) * 50
                r = writer.bid("sw", who, amt, 10).result(timeout=10)
                if r.ok:
                    with acc_lock:
                        wacc.append((r.seq, who, amt))
        return run
    run_all([sw_bidder(f"w{t}", t) for t in range(6)])
    writer.close()
    check_manual(wacc, w.price, w.leader)
    print(f"threads: single writer, 6 x 150 bids through one queue: {len(wacc)} accepted, rising: OK")

    s5 = fresh(None)
    o = open_auction(s5, "ob", 1_000, 0, 1_000_000, Manual(), False)
    held = [False]
    notices = [0]

    def listener(e: Event) -> None:
        # threading.Lock has no owner; place_bid's lock is released before publish, so the
        # calling thread must be able to take it again right now without waiting on itself
        if o.lock.acquire(timeout=1):
            o.lock.release()
        else:
            held[0] = True
        with acc_lock:
            notices[0] += 1
    s5.listeners.append(listener)

    def ob_bidder(who: str) -> Callable[[], None]:
        def run() -> None:
            for _ in range(150):
                s5.place_bid("ob", who, current_min(o), 10)
        return run
    run_all([ob_bidder(f"o{t}") for t in range(4)])
    assert not held[0] and notices[0] > 0
    print(f"threads: {notices[0]} outbid notices, each sent after the auction's lock was released: OK")


def lost_update_without_lock() -> int:
    """The bug for comparison: read, check, write, with no lock. The lower bid is written last."""
    price = [1_000]
    both_read = threading.Barrier(2)
    high_written = threading.Event()
    accepted: list[int] = []

    def low() -> None:
        seen = price[0]
        both_read.wait()
        high_written.wait()
        if 1_100 >= seen + tiered(seen):
            price[0] = 1_100
            accepted.append(1_100)

    def high() -> None:
        seen = price[0]
        both_read.wait()
        if 1_200 >= seen + tiered(seen):
            price[0] = 1_200
            accepted.append(1_200)
        high_written.set()
    run_all([low, high])
    assert len(accepted) == 2
    return price[0]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    flows()
    proxy()
    rules_and_table()
    concurrency()
    final = lost_update_without_lock()
    assert final == 1_100
    print(f"for comparison: no lock, both bids checked against Rs 1,000, both accepted, final price {rs(final)} "
          "though Rs 1,200 was bid")
    print("online_auction: OK")
