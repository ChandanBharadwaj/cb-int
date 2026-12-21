"""Design a shopping cart and pricing engine: a cart, discount rules and coupons, shipping and tax,
a price breakdown the shopper can read, and a checkout that turns the cart into an order.

Mirrors code/34-cart-pricing/CartPricing.java and page 34 (Design a shopping cart and pricing engine).
- rs(), int paise        money is whole paise in an int, never a float. Rs 12.34 is 1234.
- pct(), allocate()      a percent rounds half up to the paisa once; an order-level amount is shared across
                         lines by largest remainder, so the parts add up exactly.
- Catalog, Product       live prices. The cart never stores the price it charges; the order does.
- Cart, CartStore        a frozen cart with a version; update() is compare-and-set on the version.
- Condition              the specification pattern: Is, All, Any, Not, composed with & | ~.
- Action                 the strategy: PercentOffItems, PercentOffOrder, FixedOffOrder, BuyXGetY, BundleOff,
                         Tiered, FreeShipping.
- Rule, RuleGroup        the composite: a rule is a leaf; a group applies ALL its children or the BEST one.
- PricingEngine          the pipeline: promotions, shipping, tax; returns a PriceBreakdown.
- Inventory, CouponLedger, CheckoutService
                         lock the cart, reprice, compare with the accepted total, reserve stock, redeem coupons
                         atomically, write the Order snapshot; any refusal undoes everything.
What differs in Python:
- Conditions compose with the operators & | ~ (__and__, __or__, __invert__) instead of and()/or()/negate().
- dict has no compare-and-set, so CartStore keeps one small lock around "check the version, then write".
  The lock is held only for that step, never while the caller works out the change.
- The GIL does not make "read the cart, change it, write it back" atomic: the comparison at the end loses
  updates without the version check.
"""
from __future__ import annotations

import random
import threading
import time
from dataclasses import dataclass, field, replace
from enum import Enum
from typing import Callable, Union


# ================= money and rounding =================
def rs(paise: int) -> str:
    a = abs(paise)
    return f"{'-' if paise < 0 else ''}Rs {a // 100}.{a % 100:02d}"


def pct(amount: int, bp: int) -> int:
    """amount * bp / 10000, rounded half up to the paisa. bp is basis points: 1000 is 10%."""
    return (amount * bp * 2 + 10_000) // 20_000


def allocate(total: int, w: list[int]) -> list[int]:
    """Shares total in proportion to the weights, adding up exactly: floor shares, then the leftover paise
    one each to the largest remainders, ties to the earlier line."""
    sum_w = sum(w)
    if sum_w == 0 or total == 0:
        return [0] * len(w)
    share = [total * x // sum_w for x in w]
    rem = [total * x % sum_w for x in w]
    order = sorted(range(len(w)), key=lambda i: (-rem[i], i))
    for k in range(total - sum(share)):
        share[order[k]] += 1
    return share


class Refused(Exception):
    """A business rule said no. The message says why."""


class StaleCart(Refused):
    pass


class OutOfStock(Refused):
    pass


class CouponRejected(Refused):
    pass


class PriceChanged(Refused):
    def __init__(self, fresh: "PriceBreakdown", accepted: int):
        super().__init__(f"the total is now {rs(fresh.total)}, not {rs(accepted)}: please confirm")
        self.fresh = fresh


# ================= catalog =================
class Category(Enum):
    APPAREL = "APPAREL"
    ELECTRONICS = "ELECTRONICS"
    GIFT_CARD = "GIFT_CARD"


@dataclass(frozen=True)
class Product:
    sku: str
    name: str
    price: int
    category: Category


class Catalog:
    def __init__(self) -> None:
        self._p: dict[str, Product] = {}
        self._lock = threading.Lock()

    def put(self, p: Product) -> None:
        with self._lock:
            self._p[p.sku] = p

    def get(self, sku: str) -> Product:
        p = self._p.get(sku)
        if p is None:
            raise Refused(f"no product {sku}")
        return p

    def set_price(self, sku: str, price: int) -> None:
        with self._lock:
            self._p[sku] = replace(self._p[sku], price=price)


# ================= cart =================
class CartStatus(Enum):
    ACTIVE = "ACTIVE"
    CHECKING_OUT = "CHECKING_OUT"
    ORDERED = "ORDERED"


@dataclass(frozen=True)
class CartLine:
    sku: str
    qty: int
    price_when_added: int   # only for the "price changed" notice; the charge uses the live price


@dataclass(frozen=True)
class Cart:
    id: str
    user_id: str
    version: int = 0
    status: CartStatus = CartStatus.ACTIVE
    lines: tuple[CartLine, ...] = ()
    coupons: tuple[str, ...] = ()

    def line(self, sku: str) -> CartLine | None:
        return next((l for l in self.lines if l.sku == sku), None)

    def with_qty(self, sku: str, qty: int, live_price: int) -> Cart:
        if not 0 <= qty <= 10:
            raise Refused("quantity must be 0 to 10")
        old = self.line(sku)
        new = CartLine(sku, qty, live_price if old is None else old.price_when_added)
        if old is None:
            lines = self.lines + ((new,) if qty else ())
        else:
            lines = tuple(new if l.sku == sku else l for l in self.lines if qty or l.sku != sku)
        return replace(self, lines=lines)

    def plus(self, sku: str, more: int, live_price: int) -> Cart:
        old = self.line(sku)
        return self.with_qty(sku, (old.qty if old else 0) + more, live_price)

    def with_coupon(self, code: str) -> Cart:
        return self if code in self.coupons else replace(self, coupons=self.coupons + (code,))

    def quantities(self) -> dict[str, int]:
        return {l.sku: l.qty for l in self.lines}


class CartStore:
    """Optimistic locking: a change names the version it started from and wins only if it is still current."""

    def __init__(self) -> None:
        self._carts: dict[str, Cart] = {}
        self._cas = threading.Lock()

    def create(self, c: Cart) -> None:
        self._carts[c.id] = c

    def get(self, cid: str) -> Cart:
        c = self._carts.get(cid)
        if c is None:
            raise Refused(f"no cart {cid}")
        return c

    def _replace(self, old: Cart, new: Cart) -> bool:
        with self._cas:   # compare-and-set: the only step under the lock
            if self._carts.get(old.id) is not old:
                return False
            self._carts[old.id] = new
            return True

    def update(self, cid: str, expected_version: int, change: Callable[[Cart], Cart]) -> Cart:
        cur = self.get(cid)
        if cur.version != expected_version:
            raise StaleCart(f"cart is at version {cur.version}, you sent {expected_version}")
        if cur.status is not CartStatus.ACTIVE:
            raise Refused(f"cart is {cur.status.value}, it cannot change now")
        nxt = replace(change(cur), version=cur.version + 1)
        if not self._replace(cur, nxt):
            raise StaleCart("cart changed while you were editing it")
        return nxt

    def move(self, frm: Cart, to: CartStatus) -> Cart:
        nxt = replace(frm, status=to, version=frm.version + 1)
        if not self._replace(frm, nxt):
            raise StaleCart("cart changed during checkout")
        return nxt

    def blind_add(self, cid: str, sku: str, price: int) -> None:
        """For comparison only: read, change, write without checking the version."""
        cur = self._carts[cid]
        l = cur.line(sku)
        time.sleep(0)   # the other device gets a turn here
        self._carts[cid] = replace(cur.with_qty(sku, (l.qty if l else 0) % 10 + 1, price), version=cur.version + 1)


# ================= what the conditions read =================
@dataclass(frozen=True)
class Shopper:
    id: str
    first_order: bool
    member: bool


@dataclass(frozen=True)
class Line:
    sku: str
    name: str
    category: Category
    qty: int
    unit: int

    @property
    def base(self) -> int:
        return self.unit * self.qty


@dataclass(frozen=True)
class PricingContext:
    lines: tuple[Line, ...]
    shopper: Shopper
    coupons: tuple[str, ...]
    now_minute: int

    def subtotal(self) -> int:
        return sum(l.base for l in self.lines)

    def qty(self, sku: str) -> int:
        return sum(l.qty for l in self.lines if l.sku == sku)

    def has(self, c: Category) -> bool:
        return any(l.category is c for l in self.lines)


# ================= Condition: the specification pattern =================
class Condition:
    def test(self, c: PricingContext) -> bool:
        raise NotImplementedError

    def __and__(self, o: Condition) -> Condition:
        return All((self, o))

    def __or__(self, o: Condition) -> Condition:
        return Any((self, o))

    def __invert__(self) -> Condition:
        return Not(self)


@dataclass(frozen=True, eq=False)
class Is(Condition):
    text: str
    p: Callable[[PricingContext], bool]

    def test(self, c: PricingContext) -> bool:
        return self.p(c)

    def __str__(self) -> str:
        return self.text


@dataclass(frozen=True, eq=False)
class All(Condition):
    parts: tuple[Condition, ...]

    def test(self, c: PricingContext) -> bool:
        return all(x.test(c) for x in self.parts)

    def __str__(self) -> str:
        return "(" + " and ".join(map(str, self.parts)) + ")"


@dataclass(frozen=True, eq=False)
class Any(Condition):
    parts: tuple[Condition, ...]

    def test(self, c: PricingContext) -> bool:
        return any(x.test(c) for x in self.parts)

    def __str__(self) -> str:
        return "(" + " or ".join(map(str, self.parts)) + ")"


@dataclass(frozen=True, eq=False)
class Not(Condition):
    inner: Condition

    def test(self, c: PricingContext) -> bool:
        return not self.inner.test(c)

    def __str__(self) -> str:
        return f"not {self.inner}"


def always() -> Condition: return Is("always", lambda c: True)
def entered(code: str) -> Condition: return Is(f"coupon {code}", lambda c: code in c.coupons)
def first_order() -> Condition: return Is("first order", lambda c: c.shopper.first_order)
def min_subtotal(p: int) -> Condition: return Is(f"subtotal >= {rs(p)}", lambda c: c.subtotal() >= p)
def has_qty(sku: str, n: int) -> Condition: return Is(f"{n}+ {sku}", lambda c: c.qty(sku) >= n)
def has(cat: Category) -> Condition: return Is(f"has {cat.value}", lambda c: c.has(cat))
def between(a: int, b: int) -> Condition: return Is("sale window", lambda c: a <= c.now_minute < b)


# ================= Action: the strategy =================
class Stage(Enum):
    ITEM = 0
    ORDER = 1
    SHIPPING = 2


@dataclass
class Work:
    """The working state of one pricing run."""
    lines: tuple[Line, ...]
    net: list[int] = field(default_factory=list)
    adjustments: list[Adjustment] = field(default_factory=list)
    applied: list[str] = field(default_factory=list)
    shipping: int = 0
    tax: list[int] = field(default_factory=list)

    def __post_init__(self) -> None:
        if not self.net:
            self.net = [l.base for l in self.lines]
            self.tax = [0] * len(self.lines)

    def net_total(self) -> int:
        return sum(self.net)

    def copy(self) -> Work:
        return Work(self.lines, list(self.net), list(self.adjustments), list(self.applied), self.shipping, list(self.tax))

    def take_from(self, o: Work) -> None:
        self.net[:], self.adjustments[:], self.applied[:] = o.net, o.adjustments, o.applied


@dataclass(frozen=True)
class PercentOffItems:
    category: Category
    bp: int
    stage = Stage.ITEM

    def discounts(self, w: Work, c: PricingContext) -> list[int]:
        return [pct(n, self.bp) if l.category is self.category else 0 for l, n in zip(w.lines, w.net)]


@dataclass(frozen=True)
class PercentOffOrder:
    bp: int
    stage = Stage.ORDER

    def discounts(self, w: Work, c: PricingContext) -> list[int]:
        return allocate(pct(w.net_total(), self.bp), list(w.net))


@dataclass(frozen=True)
class FixedOffOrder:
    paise: int
    stage = Stage.ORDER

    def discounts(self, w: Work, c: PricingContext) -> list[int]:
        return allocate(min(self.paise, w.net_total()), list(w.net))


@dataclass(frozen=True)
class BuyXGetY:
    sku: str
    buy: int
    get: int
    stage = Stage.ITEM

    def discounts(self, w: Work, c: PricingContext) -> list[int]:
        out = []
        for l, n in zip(w.lines, w.net):
            free = l.qty // (self.buy + self.get) * self.get if l.sku == self.sku else 0
            out.append(n * free // l.qty)
        return out


@dataclass(frozen=True)
class BundleOff:
    skus: tuple[str, ...]
    paise: int
    stage = Stage.ITEM

    def discounts(self, w: Work, c: PricingContext) -> list[int]:
        sets = min(c.qty(s) for s in self.skus)
        return allocate(self.paise * sets, [n if l.sku in self.skus else 0 for l, n in zip(w.lines, w.net)])


@dataclass(frozen=True)
class Tiered:
    tiers: tuple[tuple[int, int], ...]   # (threshold paise, bp), ascending
    stage = Stage.ORDER

    def discounts(self, w: Work, c: PricingContext) -> list[int]:
        bp = 0
        for threshold, b in self.tiers:
            if c.subtotal() >= threshold:
                bp = b
        return allocate(pct(w.net_total(), bp), list(w.net))


@dataclass(frozen=True)
class FreeShipping:
    stage = Stage.SHIPPING

    def discounts(self, w: Work, c: PricingContext) -> list[int]:
        return [0] * len(w.net)


Action = Union[PercentOffItems, PercentOffOrder, FixedOffOrder, BuyXGetY, BundleOff, Tiered, FreeShipping]


# ================= Promotion: the composite =================
@dataclass(frozen=True)
class Adjustment:
    rule_id: str
    label: str
    sku: str | None   # None = shipping
    amount: int


@dataclass(frozen=True, eq=False)
class Rule:
    id: str
    label: str
    when: Condition
    then: Action
    priority: int
    exclusive: bool = False
    coupon: str | None = None
    cap: int = 0

    def apply(self, w: Work, c: PricingContext) -> int:
        if not self.when.test(c):
            return 0
        d = [max(0, min(x, n)) for x, n in zip(self.then.discounts(w, c), w.net)]   # never below zero
        if self.cap and sum(d) > self.cap:
            d = allocate(self.cap, d)                                              # "up to Rs 600"
        if not sum(d):
            return 0
        for i, x in enumerate(d):
            if x:
                w.net[i] -= x
                w.adjustments.append(Adjustment(self.id, self.label, w.lines[i].sku, x))
        w.applied.append(self.id)
        return sum(d)


@dataclass(frozen=True, eq=False)
class RuleGroup:
    name: str
    best: bool
    children: tuple[Promotion, ...]

    def apply(self, w: Work, c: PricingContext) -> int:
        if not self.best:
            return sum(p.apply(w, c) for p in self.children)
        best_w, best_sum = None, -1
        for p in self.children:
            trial = w.copy()
            s = p.apply(trial, c)
            if s > best_sum:          # a tie keeps the earlier child
                best_w, best_sum = trial, s
        if best_w is not None:
            w.take_from(best_w)
        return max(0, best_sum)


Promotion = Union[Rule, RuleGroup]


class Stacking(Enum):
    STACK = "STACK"
    BEST_SINGLE = "BEST_SINGLE"
    APPLY_ALL = "APPLY_ALL"


def order_key(r: Rule) -> tuple[int, int, str]:
    return (r.then.stage.value, r.priority, r.id)


def tree(rules: list[Rule], policy: Stacking) -> Promotion:
    disc = sorted((r for r in rules if r.then.stage is not Stage.SHIPPING), key=order_key)
    if policy is Stacking.APPLY_ALL:
        return RuleGroup("everything", False, tuple(disc))
    if policy is Stacking.BEST_SINGLE:
        return RuleGroup("best single rule", True, tuple(disc))
    stackable = RuleGroup("stackable", False, tuple(r for r in disc if not r.exclusive))
    options = (stackable,) + tuple(r for r in disc if r.exclusive)
    return options[0] if len(options) == 1 else RuleGroup("best of", True, options)


# ================= the pipeline =================
@dataclass(frozen=True)
class LineOut:
    sku: str
    name: str
    qty: int
    unit: int
    base: int
    discount: int
    net: int
    tax: int


@dataclass(frozen=True)
class PriceBreakdown:
    lines: tuple[LineOut, ...]
    adjustments: tuple[Adjustment, ...]
    subtotal: int
    discount: int
    shipping: int
    tax: int
    tax_included: bool
    total: int
    applied_rules: tuple[str, ...]
    notes: tuple[str, ...]

    def explain(self) -> str:
        by_rule: dict[str, int] = {}
        labels: dict[str, str] = {}
        for a in self.adjustments:
            by_rule[a.rule_id] = by_rule.get(a.rule_id, 0) + a.amount
            labels[a.rule_id] = a.label
        parts = [f"Subtotal {rs(self.subtotal)}"] + [f"{labels[k]} -{rs(v)}" for k, v in by_rule.items()]
        parts.append(f"Shipping {rs(self.shipping)}")
        parts += [f"Total {rs(self.total)} (includes tax {rs(self.tax)})"] if self.tax_included else [f"Tax {rs(self.tax)}", f"Total {rs(self.total)}"]
        return " | ".join(parts)


class PricingEngine:
    def __init__(self, catalog: Catalog, rules: list[Rule], policy: Stacking, ship_fee: int, free_from: int,
                 tax_bp: dict[Category, int], tax_included: bool) -> None:
        self.catalog, self.rules, self.tax_included = catalog, list(rules), tax_included
        self.root = tree(rules, policy)
        self.ship_rules = sorted((r for r in rules if r.then.stage is Stage.SHIPPING), key=order_key)
        self.ship_fee, self.free_from, self.tax_bp = ship_fee, free_from, tax_bp

    def _shipping(self, w: Work, c: PricingContext) -> None:
        w.shipping = self.ship_fee
        if w.net_total() >= self.free_from:
            w.shipping = 0
            return
        for r in self.ship_rules:
            if r.when.test(c):
                w.adjustments.append(Adjustment(r.id, r.label, None, self.ship_fee))
                w.applied.append(r.id)
                w.shipping = 0
                return

    def _tax(self, w: Work, c: PricingContext) -> None:
        for i, l in enumerate(w.lines):
            r = self.tax_bp.get(l.category, 0)
            w.tax[i] = (w.net[i] * r * 2 + 10_000 + r) // (2 * (10_000 + r)) if self.tax_included else pct(w.net[i], r)

    def price(self, cart: Cart, shopper: Shopper, now: int) -> PriceBreakdown:
        lines, notes = [], []
        for cl in cart.lines:
            p = self.catalog.get(cl.sku)   # the live price, read now
            lines.append(Line(p.sku, p.name, p.category, cl.qty, p.price))
            if p.price != cl.price_when_added:
                notes.append(f"{p.name} was {rs(cl.price_when_added)} when you added it, now {rs(p.price)}")
        c = PricingContext(tuple(lines), shopper, cart.coupons, now)
        w = Work(c.lines)
        for step in (lambda: self.root.apply(w, c), lambda: self._shipping(w, c), lambda: self._tax(w, c)):
            step()
        for code in cart.coupons:
            r = next((x for x in self.rules if x.coupon == code), None)
            if r is None:
                notes.append(f"{code}: unknown coupon")
            elif r.id not in w.applied:
                notes.append(f"{code}: not applied, " + ("a better combination of offers was chosen" if r.when.test(c) else f"its conditions are not met {r.when}"))
        out = tuple(LineOut(l.sku, l.name, l.qty, l.unit, l.base, l.base - n, n, t) for l, n, t in zip(lines, w.net, w.tax))
        sub, net, tax = sum(l.base for l in lines), sum(w.net), sum(w.tax)
        total = net + w.shipping + (0 if self.tax_included else tax)
        return PriceBreakdown(out, tuple(w.adjustments), sub, sub - net, w.shipping, tax, self.tax_included, total, tuple(w.applied), tuple(notes))

    def coupons_used(self, b: PriceBreakdown) -> list[str]:
        return [r.coupon for r in self.rules if r.coupon and r.id in b.applied_rules]


# ================= checkout =================
class Inventory:
    def __init__(self) -> None:
        self._stock: dict[str, int] = {}
        self._lock = threading.Lock()

    def set(self, sku: str, n: int) -> None:
        with self._lock:
            self._stock[sku] = n

    def get(self, sku: str) -> int:
        return self._stock.get(sku, 0)

    def reserve(self, want: dict[str, int]) -> None:
        """All or nothing: check every line first, then take."""
        with self._lock:
            for sku, n in want.items():
                if self._stock.get(sku, 0) < n:
                    raise OutOfStock(f"only {self._stock.get(sku, 0)} left of {sku}")
            for sku, n in want.items():
                self._stock[sku] -= n

    def release(self, want: dict[str, int]) -> None:
        with self._lock:
            for sku, n in want.items():
                self._stock[sku] = self._stock.get(sku, 0) + n


@dataclass(frozen=True)
class Coupon:
    code: str
    total_limit: int
    per_user: int


class CouponLedger:
    """Check-and-record in one atomic step per coupon."""

    def __init__(self) -> None:
        self._coupons: dict[str, Coupon] = {}
        self._used: dict[str, list[tuple[str, str]]] = {}   # code -> [(order_id, user_id)]
        self._lock = threading.Lock()

    def add(self, c: Coupon) -> None:
        self._coupons[c.code] = c
        self._used[c.code] = []

    def redeem(self, code: str, user_id: str, order_id: str) -> None:
        c = self._coupons.get(code)
        if c is None:
            return
        with self._lock:
            used = self._used[code]
            if any(o == order_id for o, _ in used):
                return   # a retry: no second use
            if len(used) >= c.total_limit:
                raise CouponRejected(f"{code} has been used up")
            if sum(1 for _, u in used if u == user_id) >= c.per_user:
                raise CouponRejected(f"{code} was already used by this account")
            used.append((order_id, user_id))

    def release(self, code: str, order_id: str) -> None:
        with self._lock:
            if code in self._used:
                self._used[code] = [x for x in self._used[code] if x[0] != order_id]

    def uses(self, code: str) -> int:
        return len(self._used.get(code, []))


@dataclass(frozen=True)
class Order:
    id: str
    cart_id: str
    user_id: str
    cart_version: int
    price: PriceBreakdown
    coupons: tuple[str, ...]


class CheckoutService:
    def __init__(self, carts: CartStore, engine: PricingEngine, inventory: Inventory, coupons: CouponLedger) -> None:
        self.carts, self.engine, self.inventory, self.coupons = carts, engine, inventory, coupons
        self.by_key: dict[str, Order] = {}
        self._ids = 0
        self._id_lock = threading.Lock()

    def checkout(self, cart_id: str, expected_version: int, accepted_total: int, key: str, shopper: Shopper, now: int) -> Order:
        if key in self.by_key:
            return self.by_key[key]   # the same request again: same answer
        c = self.carts.get(cart_id)
        if c.version != expected_version or c.status is not CartStatus.ACTIVE:
            if key in self.by_key:
                return self.by_key[key]
            raise StaleCart(f"cart is at version {c.version} ({c.status.value}), you sent {expected_version}")
        if not c.lines:
            raise Refused("the cart is empty")
        locked = self.carts.move(c, CartStatus.CHECKING_OUT)   # edits now refused
        with self._id_lock:
            self._ids += 1
            order_id = f"o{self._ids}"
        redeemed: list[str] = []
        reserved = False
        try:
            b = self.engine.price(locked, shopper, now)
            if b.total != accepted_total:
                raise PriceChanged(b, accepted_total)
            self.inventory.reserve(locked.quantities())
            reserved = True
            for code in self.engine.coupons_used(b):
                self.coupons.redeem(code, shopper.id, order_id)
                redeemed.append(code)
            o = Order(order_id, cart_id, shopper.id, expected_version, b, tuple(redeemed))
            self.by_key[key] = o
            self.carts.move(locked, CartStatus.ORDERED)
            return o
        except Exception:
            for code in redeemed:
                self.coupons.release(code, order_id)
            if reserved:
                self.inventory.release(locked.quantities())
            self.carts.move(locked, CartStatus.ACTIVE)
            raise


# ================= the example store =================
TAX = {Category.APPAREL: 500, Category.ELECTRONICS: 1800, Category.GIFT_CARD: 0}


def catalog() -> Catalog:
    cat = Catalog()
    for p in (Product("TSHIRT", "T-shirt", 40_000, Category.APPAREL), Product("SOCKS", "Socks", 15_000, Category.APPAREL),
              Product("PHONES", "Headphones", 200_000, Category.ELECTRONICS), Product("CASE", "Headphone case", 30_000, Category.ELECTRONICS),
              Product("GIFT", "Gift card", 100_000, Category.GIFT_CARD)):
        cat.put(p)
    return cat


def rules(percent_first: bool = True) -> list[Rule]:
    return [
        Rule("B2G1", "Buy 2 T-shirts, get 1 free", has_qty("TSHIRT", 3), BuyXGetY("TSHIRT", 2, 1), 10),
        Rule("BUNDLE", "Headphones + case: Rs 150 off", has_qty("PHONES", 1) & has_qty("CASE", 1), BundleOff(("PHONES", "CASE"), 15_000), 20),
        Rule("SAVE10", "SAVE10: 10% off", entered("SAVE10"), PercentOffOrder(1000), 30 if percent_first else 50, coupon="SAVE10"),
        Rule("TIERED", "Spend Rs 5000: 5% off, Rs 10000: 10%", min_subtotal(500_000), Tiered(((500_000, 500), (1_000_000, 1000))), 35),
        Rule("FLAT200", "FLAT200: Rs 200 off", entered("FLAT200") & min_subtotal(200_000), FixedOffOrder(20_000), 40, coupon="FLAT200"),
        Rule("WELCOME20", "WELCOME20: 20% off, up to Rs 600", entered("WELCOME20") & first_order() & ~has(Category.GIFT_CARD),
             PercentOffOrder(2000), 60, exclusive=True, coupon="WELCOME20", cap=60_000),
        Rule("FREESHIP", "FREESHIP: free shipping", entered("FREESHIP"), FreeShipping(), 70, coupon="FREESHIP"),
    ]


def engine(cat: Catalog, policy: Stacking = Stacking.STACK, tax_included: bool = False, percent_first: bool = True) -> PricingEngine:
    return PricingEngine(cat, rules(percent_first), policy, 4_900, 99_900, TAX, tax_included)


def demo_cart(cat: Catalog, *coupons: str) -> Cart:
    c = Cart("c1", "u1").with_qty("TSHIRT", 3, cat.get("TSHIRT").price).with_qty("PHONES", 1, cat.get("PHONES").price).with_qty("CASE", 1, cat.get("CASE").price)
    for code in coupons:
        c = c.with_coupon(code)
    return c


NEW = Shopper("u1", True, False)


# ================= checks =================
def rounding() -> None:
    assert pct(2950_00, 1000) == 295_00
    assert pct(15, 1000) == 2 and pct(14, 1000) == 1
    assert allocate(15_000, [200_000, 30_000]) == [13_043, 1_957]
    assert allocate(0, [5, 0]) == [0, 0] and allocate(7, [0, 0]) == [0, 0]
    assert sum(allocate(100, [1, 1, 1])) == 100
    assert 3 * pct(10, 500) == 3 and pct(30, 500) == 2   # tax per line vs per order
    assert 0.1 + 0.2 != 0.3
    print("rounding: 10% of Rs 2950 = Rs 295; largest remainder adds up exactly; tax on 3 x Rs 0.10 at 5%: per line 3 paise, per order 2: OK")


def pricing() -> None:
    cat = catalog()
    e = engine(cat)
    none = e.price(demo_cart(cat), NEW, 0)
    assert (none.subtotal, none.discount, none.shipping, none.tax, none.total) == (350_000, 55_000, 0, 42_700, 337_700), none.explain()
    two = e.price(demo_cart(cat, "SAVE10", "FLAT200"), NEW, 0)
    assert (two.discount, two.tax, two.total) == (104_500, 35_535, 281_035), two.explain()
    assert two.applied_rules == ("B2G1", "BUNDLE", "SAVE10", "FLAT200")
    assert [l.net for l in two.lines] == [66_576, 155_586, 23_338]
    assert sum(a.amount for a in two.adjustments) == two.discount
    assert two == e.price(demo_cart(cat, "SAVE10", "FLAT200"), NEW, 0)   # deterministic
    assert engine(cat, percent_first=False).price(demo_cart(cat, "SAVE10", "FLAT200"), NEW, 0).discount == 102_500
    w = e.price(demo_cart(cat, "WELCOME20"), NEW, 0)
    assert w.applied_rules == ("WELCOME20",) and w.discount == 60_000
    al = e.price(demo_cart(cat, "SAVE10", "FLAT200", "WELCOME20"), NEW, 0)
    assert al.discount == 104_500 and any(n.startswith("WELCOME20: not applied, a better") for n in al.notes)
    old = e.price(demo_cart(cat, "WELCOME20"), Shopper("u2", False, False), 0)
    assert old.discount == 55_000 and "first order" in old.notes[0]
    single = engine(cat, Stacking.BEST_SINGLE).price(demo_cart(cat, "SAVE10", "FLAT200"), NEW, 0)
    assert single.applied_rules == ("B2G1",) and single.discount == 40_000
    leak = engine(cat, Stacking.APPLY_ALL).price(demo_cart(cat, "SAVE10", "FLAT200", "WELCOME20"), NEW, 0)
    assert leak.discount == 104_500 + 49_100
    inc = engine(cat, tax_included=True).price(demo_cart(cat, "SAVE10", "FLAT200"), NEW, 0)
    assert inc.total == 245_500 and inc.tax == 3_170 + 23_733 + 3_560
    small = Cart("c2", "u1").with_qty("SOCKS", 1, 15_000)
    s1 = e.price(small, NEW, 0)
    assert s1.shipping == 4_900 and s1.total == 15_000 + 4_900 + 750
    s2 = e.price(small.with_coupon("FREESHIP"), NEW, 0)
    assert s2.shipping == 0 and "FREESHIP" in s2.applied_rules
    big = PricingEngine(cat, [Rule("BIG", "Rs 500 off", always(), FixedOffOrder(50_000), 1)], Stacking.STACK, 4_900, 99_900, TAX, False)
    s3 = big.price(small, NEW, 0)
    assert s3.discount == 15_000 and s3.lines[0].net == 0 and s3.total == 4_900
    elec = PricingEngine(cat, [Rule("E10", "10% off electronics", has(Category.ELECTRONICS), PercentOffItems(Category.ELECTRONICS, 1000), 1)], Stacking.STACK, 4_900, 99_900, TAX, False)
    assert elec.price(demo_cart(cat), NEW, 0).discount == 23_000
    tees = Cart("c3", "u1").with_qty("TSHIRT", 10, 40_000).with_qty("SOCKS", 10, 15_000)
    t = e.price(tees, NEW, 0)
    assert t.applied_rules == ("B2G1", "TIERED") and t.discount == 120_000 + pct(430_000, 500)
    g = e.price(demo_cart(cat, "WELCOME20").with_qty("GIFT", 1, 100_000), NEW, 0)
    assert "WELCOME20" not in g.applied_rules and "not has GIFT_CARD" in g.notes[0]
    sale = between(600, 660) & has(Category.ELECTRONICS)
    at = PricingContext((Line("PHONES", "Headphones", Category.ELECTRONICS, 1, 200_000),), NEW, (), 630)
    assert sale.test(at) and not sale.test(replace(at, now_minute=700)) and str(sale) == "(sale window and has ELECTRONICS)"
    rnd = random.Random(34)
    for _ in range(600):
        c = Cart("r", "u")
        for s in ("TSHIRT", "SOCKS", "PHONES", "CASE", "GIFT"):
            if rnd.random() < 0.5:
                c = c.with_qty(s, rnd.randint(1, 6), cat.get(s).price)
        for code in ("SAVE10", "FLAT200", "WELCOME20", "FREESHIP"):
            if rnd.random() < 0.5:
                c = c.with_coupon(code)
        if not c.lines:
            continue
        b = engine(cat, rnd.choice([Stacking.STACK, Stacking.BEST_SINGLE]), rnd.random() < 0.5, rnd.random() < 0.5).price(c, Shopper("u", rnd.random() < 0.5, False), 0)
        assert b.total >= 0 and all(l.net >= 0 and l.tax >= 0 for l in b.lines)
        assert sum(a.amount for a in b.adjustments if a.sku) == b.discount
        assert sum(a.amount for a in b.adjustments if a.rule_id == "WELCOME20") <= 60_000
        if "WELCOME20" in b.applied_rules:
            assert set(b.applied_rules) <= {"WELCOME20", "FREESHIP"}
    print("pricing:", two.explain())
    print("pricing: percent then fixed saves Rs 1045, fixed then percent Rs 1025; exclusive coupon chosen only when it saves more; tax included and excluded; never below zero; random carts: OK")


def checkout_flows() -> None:
    cat = catalog()
    carts, inv, ledger = CartStore(), Inventory(), CouponLedger()
    for sku, n in (("TSHIRT", 10), ("PHONES", 1), ("CASE", 5), ("SOCKS", 5)):
        inv.set(sku, n)
    ledger.add(Coupon("WELCOME20", 1_000, 1))
    co = CheckoutService(carts, engine(cat), inv, ledger)
    carts.create(Cart("c1", "u1"))
    c = carts.update("c1", 0, lambda x: x.plus("TSHIRT", 3, cat.get("TSHIRT").price))
    c = carts.update("c1", c.version, lambda x: x.plus("PHONES", 1, cat.get("PHONES").price))
    c = carts.update("c1", c.version, lambda x: x.plus("CASE", 1, cat.get("CASE").price).with_coupon("WELCOME20"))
    assert c.version == 3
    seen = co.engine.price(c, NEW, 0).total
    cat.set_price("CASE", 35_000)
    try:
        co.checkout("c1", 3, seen, "k1", NEW, 0)
        assert False
    except PriceChanged as e:
        assert "was Rs 300.00 when you added it" in e.fresh.notes[0]
        seen = e.fresh.total
    assert carts.get("c1").status is CartStatus.ACTIVE and inv.get("CASE") == 5 and ledger.uses("WELCOME20") == 0
    v = carts.get("c1").version
    try:
        co.checkout("c1", 1, seen, "k2", NEW, 0)
        assert False
    except StaleCart:
        pass
    o = co.checkout("c1", v, seen, "k3", NEW, 0)
    assert o.coupons == ("WELCOME20",) and inv.get("PHONES") == 0 and ledger.uses("WELCOME20") == 1
    assert carts.get("c1").status is CartStatus.ORDERED
    assert co.checkout("c1", v, seen, "k3", NEW, 0) is o
    cat.set_price("PHONES", 1)
    assert o.price.total == seen
    try:
        carts.update("c1", carts.get("c1").version, lambda x: x.plus("SOCKS", 1, 15_000))
        assert False
    except Refused:
        pass
    cat.set_price("PHONES", 200_000)
    carts.create(Cart("c2", "u2"))
    c2 = carts.update("c2", 0, lambda x: x.plus("PHONES", 1, 200_000).plus("SOCKS", 2, 15_000))
    u2 = Shopper("u2", False, False)
    try:
        co.checkout("c2", c2.version, co.engine.price(c2, u2, 0).total, "k4", u2, 0)
        assert False
    except OutOfStock as e:
        assert "PHONES" in str(e)
    assert inv.get("SOCKS") == 5 and carts.get("c2").status is CartStatus.ACTIVE
    carts.create(Cart("c3", "u1"))
    c3 = carts.update("c3", 0, lambda x: x.plus("TSHIRT", 2, 40_000).with_coupon("WELCOME20"))
    try:
        co.checkout("c3", c3.version, co.engine.price(c3, NEW, 0).total, "k5", NEW, 0)
        assert False
    except CouponRejected as e:
        assert "already used" in str(e)
    assert inv.get("TSHIRT") == 7 and ledger.uses("WELCOME20") == 1
    print("checkout: price changed -> refused and reopened; stale version refused; order is a snapshot; retry returns the same order; out of stock and coupon limit undo everything: OK")


def run_threads(n: int, fn: Callable[[int, threading.Barrier], None]) -> None:
    go = threading.Barrier(n)
    ts = [threading.Thread(target=fn, args=(i, go)) for i in range(n)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()


def concurrency() -> None:
    cat = catalog()
    # 1. sixteen checkouts race for one single-use coupon
    carts, inv, ledger = CartStore(), Inventory(), CouponLedger()
    inv.set("TSHIRT", 1_000)
    ledger.add(Coupon("FLAT200", 1, 1))
    co = CheckoutService(carts, engine(cat), inv, ledger)
    n = 16
    totals = []
    for i in range(n):
        carts.create(Cart(f"c{i}", f"u{i}"))
        c = carts.update(f"c{i}", 0, lambda x: x.plus("TSHIRT", 6, 40_000).with_coupon("FLAT200"))
        totals.append(co.engine.price(c, Shopper(f"u{i}", False, False), 0).total)
    won, lost = [], []

    def buy(i: int, go: threading.Barrier) -> None:
        go.wait()
        try:
            co.checkout(f"c{i}", 1, totals[i], f"k{i}", Shopper(f"u{i}", False, False), 0)
            won.append(i)
        except CouponRejected:
            lost.append(i)
    run_threads(n, buy)
    assert len(won) == 1 and len(lost) == n - 1 and ledger.uses("FLAT200") == 1
    assert inv.get("TSHIRT") == 1_000 - 6
    print("threads: 16 checkouts raced for a single-use coupon: 1 order, 15 refused, stock released: OK")

    # 2. twenty buyers, five units left
    carts, inv = CartStore(), Inventory()
    inv.set("PHONES", 5)
    co = CheckoutService(carts, engine(cat), inv, CouponLedger())
    for i in range(20):
        carts.create(Cart(f"c{i}", f"u{i}"))
        c = carts.update(f"c{i}", 0, lambda x: x.plus("PHONES", 1, 200_000))
    total = co.engine.price(c, NEW, 0).total
    orders = []

    def buy_one(i: int, go: threading.Barrier) -> None:
        go.wait()
        try:
            orders.append(co.checkout(f"c{i}", 1, total, f"k{i}", NEW, 0))
        except OutOfStock:
            pass
    run_threads(20, buy_one)
    assert len(orders) == 5 and inv.get("PHONES") == 0
    print("threads: 20 buyers, 5 headphones: 5 orders, stock 0, never negative: OK")

    # 3. two devices edit one cart with a version check and retry
    carts = CartStore()
    carts.create(Cart("c", "u"))
    per = 2_000
    retries = [0]

    def device(i: int, go: threading.Barrier) -> None:
        sku = ("TSHIRT", "SOCKS")[i]
        go.wait()
        for _ in range(per):
            while True:
                cur = carts.get("c")
                try:
                    carts.update("c", cur.version, lambda x: x.with_qty(sku, ((x.line(sku).qty if x.line(sku) else 0) % 10) + 1, 1))
                    break
                except StaleCart:
                    retries[0] += 1
    run_threads(2, device)
    end = carts.get("c")
    assert end.version == 2 * per and end.line("TSHIRT").qty == 10 and end.line("SOCKS").qty == 10
    print(f"threads: 2 devices x {per} edits to one cart with a version check: version {end.version}, none lost ({retries[0]} retries): OK")

    # 4. the same checkout sent twice at once: one order
    carts, inv = CartStore(), Inventory()
    inv.set("SOCKS", 100)
    co = CheckoutService(carts, engine(cat), inv, CouponLedger())
    for r in range(100):
        cid = f"c{r}"
        carts.create(Cart(cid, "u"))
        c = carts.update(cid, 0, lambda x: x.plus("SOCKS", 1, 15_000))
        t = co.engine.price(c, NEW, 0).total
        got: list[Order | None] = [None, None]

        def tap(j: int, go: threading.Barrier) -> None:
            go.wait()
            try:
                got[j] = co.checkout(cid, 1, t, f"key-{cid}", NEW, 0)
            except StaleCart:
                got[j] = None
        run_threads(2, tap)
        assert got[0] is not None or got[1] is not None
        if got[0] is not None and got[1] is not None:
            assert got[0] is got[1]
    assert inv.get("SOCKS") == 0 and len(co.by_key) == 100
    print("threads: 100 double-tapped checkouts: 100 orders, never 2 for one key: OK")


def lost_updates_without_version() -> int:
    carts = CartStore()
    carts.create(Cart("c", "u"))
    per = 2_000

    def device(i: int, go: threading.Barrier) -> None:
        go.wait()
        for k in range(per):
            carts.blind_add("c", f"SOCKS{k % 2}", 1)
    run_threads(2, device)
    return 2 * per - carts.get("c").version


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    rounding()
    pricing()
    checkout_flows()
    concurrency()
    print(f"for comparison: 2 devices, no version check -> {lost_updates_without_version()} of 4000 edits lost (varies run to run)")
    print("cart_pricing: OK")
