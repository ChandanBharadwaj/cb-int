import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Predicate;
import java.util.function.UnaryOperator;

/* Page 34 · Design a shopping cart and pricing engine: a cart of products, discount rules and coupons,
   shipping and tax, a price breakdown the shopper can read, and a checkout that turns the cart into an order.
   - rs(), long paise       money is whole paise in a long, never a double. Rs 12.34 is 1234.
   - pct(), allocate()      the two rounding rules: a percent of an amount rounds half up to the paisa once;
                            an order-level amount is shared across lines by largest remainder, so it adds up exactly.
   - Catalog, Product       live prices. The cart never stores the price it charges; the order does.
   - Cart, CartStore        an immutable cart with a version. update() is compare-and-set on the version
                            (optimistic locking), so two devices editing one cart never lose an update.
   - Condition              the specification pattern: Is (a named test), All, Any, Not. Composable with and/or/not.
   - Action                 the strategy: PercentOffItems, PercentOffOrder, FixedOffOrder, BuyXGetY, BundleOff,
                            Tiered, FreeShipping. Each says how much to take off each line.
   - Rule, RuleGroup        Promotion is a composite: a Rule is a leaf (condition + action + priority + exclusive +
                            cap); a RuleGroup applies ALL its children in order, or the BEST one of them.
   - PricingStep            the pipeline: promotions, shipping, tax. PricingEngine runs the steps in order and
                            returns a PriceBreakdown: every line, every adjustment with its reason, the totals.
   - Inventory, CouponLedger, CheckoutService
                            checkout: lock the cart (Active -> CheckingOut), reprice with live prices, compare with
                            the total the shopper accepted, reserve stock, redeem coupons atomically, write the
                            Order snapshot. Any refusal undoes what was done and puts the cart back to Active.
   main() runs the pricing examples, the stacking policies, rounding, tax inclusive and exclusive, checkout flows,
   and real-thread tests (single-use coupon, last units of stock, two devices, a retried checkout).
   Run: java -ea CartPricing.java */
public class CartPricing {

    /* ================= money and rounding ================= */
    static String rs(long paise) {
        long a = Math.abs(paise);
        return (paise < 0 ? "-" : "") + "Rs " + a / 100 + "." + (a % 100 < 10 ? "0" : "") + a % 100;
    }

    /** amount * bp / 10000, rounded half up to the paisa. bp is basis points: 1000 is 10%. amount >= 0. */
    static long pct(long amount, long bp) {
        return (Math.multiplyExact(amount, bp) * 2 + 10_000) / 20_000;
    }

    /** Shares `total` in proportion to the weights, in whole paise, adding up to total exactly.
        Everyone gets floor(total * w / W); the paise left over go one each to the largest remainders,
        ties to the earlier line. Same input, same output. (The same method as page 33.) */
    static long[] allocate(long total, long[] w) {
        int n = w.length;
        long sumW = 0;
        for (long x : w) sumW += x;
        long[] share = new long[n], rem = new long[n];
        if (sumW == 0 || total == 0) return share;
        long given = 0;
        for (int i = 0; i < n; i++) {
            long p = Math.multiplyExact(total, w[i]);
            share[i] = p / sumW;
            rem[i] = p % sumW;
            given += share[i];
        }
        Integer[] order = new Integer[n];
        for (int i = 0; i < n; i++) order[i] = i;
        Arrays.sort(order, Comparator.<Integer>comparingLong(i -> -rem[i]).thenComparingInt(i -> i));
        for (int k = 0; k < total - given; k++) share[order[k]]++;
        return share;
    }

    /** A business rule said no. The message says why; the caller shows it. */
    static class Refused extends RuntimeException {
        Refused(String message) { super(message); }
    }
    static final class StaleCart extends Refused {
        StaleCart(String message) { super(message); }
    }
    static final class OutOfStock extends Refused {
        OutOfStock(String message) { super(message); }
    }
    static final class CouponRejected extends Refused {
        CouponRejected(String message) { super(message); }
    }
    static final class PriceChanged extends Refused {
        final PriceBreakdown fresh;
        PriceChanged(PriceBreakdown fresh, long accepted) {
            super("the total is now " + rs(fresh.total()) + ", not " + rs(accepted) + ": please confirm");
            this.fresh = fresh;
        }
    }

    /* ================= catalog: live prices ================= */
    enum Category { APPAREL, ELECTRONICS, GIFT_CARD }
    record Product(String sku, String name, long price, Category category) {}

    static final class Catalog {
        private final ConcurrentHashMap<String, Product> products = new ConcurrentHashMap<>();
        void put(Product p) { products.put(p.sku(), p); }
        Product get(String sku) {
            Product p = products.get(sku);
            if (p == null) throw new Refused("no product " + sku);
            return p;
        }
        void setPrice(String sku, long price) { products.computeIfPresent(sku, (k, p) -> new Product(k, p.name(), price, p.category())); }
    }

    /* ================= cart: immutable, versioned ================= */
    enum CartStatus { ACTIVE, CHECKING_OUT, ORDERED }

    /** priceWhenAdded is only for the "price changed since you added it" notice. The charge uses the live price. */
    record CartLine(String sku, int qty, long priceWhenAdded) {}

    record Cart(String id, String userId, long version, CartStatus status, Map<String, CartLine> lines, List<String> coupons) {
        Cart {
            lines = java.util.Collections.unmodifiableMap(new LinkedHashMap<>(lines));
            coupons = List.copyOf(coupons);
        }
        static Cart empty(String id, String userId) { return new Cart(id, userId, 0, CartStatus.ACTIVE, Map.of(), List.of()); }
        Cart withQty(String sku, int qty, long livePrice) {
            if (qty < 0 || qty > 10) throw new Refused("quantity must be 0 to 10");
            LinkedHashMap<String, CartLine> m = new LinkedHashMap<>(lines);
            CartLine old = m.get(sku);
            if (qty == 0) m.remove(sku);
            else m.put(sku, new CartLine(sku, qty, old == null ? livePrice : old.priceWhenAdded()));
            return new Cart(id, userId, version, status, m, coupons);
        }
        Cart plus(String sku, int more, long livePrice) {
            CartLine old = lines.get(sku);
            return withQty(sku, (old == null ? 0 : old.qty()) + more, livePrice);
        }
        Cart withCoupon(String code) {
            if (coupons.contains(code)) return this;
            List<String> c = new ArrayList<>(coupons);
            c.add(code);
            return new Cart(id, userId, version, status, lines, c);
        }
        Cart with(CartStatus s) { return new Cart(id, userId, version, s, lines, coupons); }
        Cart next() { return new Cart(id, userId, version + 1, status, lines, coupons); }
        Map<String, Integer> quantities() {
            Map<String, Integer> q = new LinkedHashMap<>();
            lines.values().forEach(l -> q.put(l.sku(), l.qty()));
            return q;
        }
    }

    /** Optimistic locking: a change names the version it started from, and wins only if that is still current. */
    static final class CartStore {
        private final ConcurrentHashMap<String, Cart> carts = new ConcurrentHashMap<>();
        Cart get(String id) {
            Cart c = carts.get(id);
            if (c == null) throw new Refused("no cart " + id);
            return c;
        }
        void create(Cart c) { carts.put(c.id(), c); }
        Cart update(String id, long expectedVersion, UnaryOperator<Cart> change) {
            Cart cur = get(id);
            if (cur.version() != expectedVersion) throw new StaleCart("cart is at version " + cur.version() + ", you sent " + expectedVersion);
            if (cur.status() != CartStatus.ACTIVE) throw new Refused("cart is " + cur.status() + ", it cannot change now");
            Cart next = change.apply(cur).next();
            if (!carts.replace(id, cur, next)) throw new StaleCart("cart changed while you were editing it");
            return next;
        }
        /** Status moves (checkout) use the same compare-and-set. */
        Cart move(Cart from, CartStatus to) {
            Cart next = from.with(to).next();
            if (!carts.replace(from.id(), from, next)) throw new StaleCart("cart changed during checkout");
            return next;
        }
        /** For comparison only: read, change, write without checking the version. Loses updates. */
        void blindAdd(String id, String sku, long price) {
            Cart cur = carts.get(id);
            CartLine l = cur.lines().get(sku);
            Thread.yield();                                               // the other device gets a turn here
            carts.put(id, cur.withQty(sku, (l == null ? 0 : l.qty()) % 10 + 1, price).next());
        }
    }

    /* ================= what the conditions read ================= */
    record Shopper(String id, boolean firstOrder, boolean member) {}

    /** The facts a rule may test: the cart's lines at live prices, the shopper, the coupons entered. */
    record PricingContext(List<Line> lines, Shopper shopper, List<String> coupons, long nowMinute) {
        long subtotal() { return lines.stream().mapToLong(Line::base).sum(); }
        int qty(String sku) { return lines.stream().filter(l -> l.sku().equals(sku)).mapToInt(Line::qty).sum(); }
        boolean has(Category c) { return lines.stream().anyMatch(l -> l.category() == c); }
    }
    record Line(String sku, String name, Category category, int qty, long unit) {
        long base() { return unit * qty; }
    }

    /* ================= Condition: the specification pattern ================= */
    sealed interface Condition permits Is, All, Any, Not {
        boolean test(PricingContext c);
        default Condition and(Condition o) { return new All(List.of(this, o)); }
        default Condition or(Condition o) { return new Any(List.of(this, o)); }
        default Condition negate() { return new Not(this); }
    }
    record Is(String text, Predicate<PricingContext> p) implements Condition {
        public boolean test(PricingContext c) { return p.test(c); }
        public String toString() { return text; }
    }
    record All(List<Condition> parts) implements Condition {
        public boolean test(PricingContext c) { return parts.stream().allMatch(x -> x.test(c)); }
        public String toString() { return "(" + String.join(" and ", parts.stream().map(Object::toString).toList()) + ")"; }
    }
    record Any(List<Condition> parts) implements Condition {
        public boolean test(PricingContext c) { return parts.stream().anyMatch(x -> x.test(c)); }
        public String toString() { return "(" + String.join(" or ", parts.stream().map(Object::toString).toList()) + ")"; }
    }
    record Not(Condition inner) implements Condition {
        public boolean test(PricingContext c) { return !inner.test(c); }
        public String toString() { return "not " + inner; }
    }
    static Condition always() { return new Is("always", c -> true); }
    static Condition entered(String code) { return new Is("coupon " + code, c -> c.coupons().contains(code)); }
    static Condition firstOrder() { return new Is("first order", c -> c.shopper().firstOrder()); }
    static Condition member() { return new Is("member", c -> c.shopper().member()); }
    static Condition minSubtotal(long paise) { return new Is("subtotal >= " + rs(paise), c -> c.subtotal() >= paise); }
    static Condition hasQty(String sku, int n) { return new Is(n + "+ " + sku, c -> c.qty(sku) >= n); }
    static Condition has(Category cat) { return new Is("has " + cat, c -> c.has(cat)); }
    static Condition between(long fromMinute, long toMinute) { return new Is("sale window", c -> c.nowMinute() >= fromMinute && c.nowMinute() < toMinute); }

    /* ================= Action: the strategy ================= */
    enum Stage { ITEM, ORDER, SHIPPING }

    /** How much to take off each line, given the lines' current net amounts. The engine clamps and caps. */
    sealed interface Action permits PercentOffItems, PercentOffOrder, FixedOffOrder, BuyXGetY, BundleOff, Tiered, FreeShipping {
        Stage stage();
        long[] discounts(Work w, PricingContext c);
    }
    /** bp off every line of one category, rounded per line. */
    record PercentOffItems(Category category, long bp) implements Action {
        public Stage stage() { return Stage.ITEM; }
        public long[] discounts(Work w, PricingContext c) {
            long[] d = new long[w.net.length];
            for (int i = 0; i < d.length; i++) if (w.lines.get(i).category() == category) d[i] = pct(w.net[i], bp);
            return d;
        }
    }
    /** bp off the whole order: rounded once, then shared across lines by largest remainder. */
    record PercentOffOrder(long bp) implements Action {
        public Stage stage() { return Stage.ORDER; }
        public long[] discounts(Work w, PricingContext c) { return allocate(pct(w.netTotal(), bp), w.net.clone()); }
    }
    /** A fixed amount off the order, never more than the order. */
    record FixedOffOrder(long paise) implements Action {
        public Stage stage() { return Stage.ORDER; }
        public long[] discounts(Work w, PricingContext c) { return allocate(Math.min(paise, w.netTotal()), w.net.clone()); }
    }
    /** For every buy + get units of one product, `get` of them are free. */
    record BuyXGetY(String sku, int buy, int get) implements Action {
        public Stage stage() { return Stage.ITEM; }
        public long[] discounts(Work w, PricingContext c) {
            long[] d = new long[w.net.length];
            for (int i = 0; i < d.length; i++) {
                Line l = w.lines.get(i);
                if (!l.sku().equals(sku)) continue;
                int free = l.qty() / (buy + get) * get;
                d[i] = w.net[i] * free / l.qty();
            }
            return d;
        }
    }
    /** paise off for every complete set of the listed products, shared across their lines. */
    record BundleOff(List<String> skus, long paise) implements Action {
        public Stage stage() { return Stage.ITEM; }
        public long[] discounts(Work w, PricingContext c) {
            int sets = skus.stream().mapToInt(c::qty).min().orElse(0);
            long[] weight = new long[w.net.length];
            for (int i = 0; i < weight.length; i++) if (skus.contains(w.lines.get(i).sku())) weight[i] = w.net[i];
            return allocate(paise * sets, weight);
        }
    }
    /** The highest tier whose threshold the subtotal reaches: tiers are {threshold paise, bp}, ascending. */
    record Tiered(List<long[]> tiers) implements Action {
        public Stage stage() { return Stage.ORDER; }
        public long[] discounts(Work w, PricingContext c) {
            long bp = 0;
            for (long[] t : tiers) if (c.subtotal() >= t[0]) bp = t[1];
            return allocate(pct(w.netTotal(), bp), w.net.clone());
        }
    }
    /** Waives the shipping fee. It takes nothing off the lines; the shipping step reads it. */
    record FreeShipping() implements Action {
        public Stage stage() { return Stage.SHIPPING; }
        public long[] discounts(Work w, PricingContext c) { return new long[w.net.length]; }
    }

    /* ================= Promotion: the composite ================= */
    /** One line of the explanation: which rule took how much off which line (sku null = shipping). */
    record Adjustment(String ruleId, String label, String sku, long amount) {}

    /** The working state of one pricing run: current net per line, the adjustments so far, shipping, tax. */
    static final class Work {
        final List<Line> lines;
        final long[] net;
        final List<Adjustment> adjustments = new ArrayList<>();
        final List<String> applied = new ArrayList<>();
        long shipping;
        long[] tax;
        Work(List<Line> lines) {
            this.lines = lines;
            this.net = lines.stream().mapToLong(Line::base).toArray();
            this.tax = new long[lines.size()];
        }
        long netTotal() { return Arrays.stream(net).sum(); }
        Work copy() {
            Work w = new Work(lines);
            System.arraycopy(net, 0, w.net, 0, net.length);
            w.adjustments.addAll(adjustments);
            w.applied.addAll(applied);
            return w;
        }
        void takeFrom(Work o) {
            System.arraycopy(o.net, 0, net, 0, net.length);
            adjustments.clear(); adjustments.addAll(o.adjustments);
            applied.clear(); applied.addAll(o.applied);
        }
    }

    sealed interface Promotion permits Rule, RuleGroup {
        /** Applies itself to w and returns how much it took off. */
        long apply(Work w, PricingContext c);
    }

    /** A leaf: when the condition holds, the action runs; each line is clamped to [0, its net], then the cap. */
    record Rule(String id, String label, Condition when, Action then, int priority, boolean exclusive, String coupon, long cap) implements Promotion {
        public long apply(Work w, PricingContext c) {
            if (!when.test(c)) return 0;
            long[] d = then.discounts(w, c);
            long sum = 0;
            for (int i = 0; i < d.length; i++) { d[i] = Math.max(0, Math.min(d[i], w.net[i])); sum += d[i]; }   // never below zero
            if (cap > 0 && sum > cap) { d = allocate(cap, d); sum = cap; }                                    // "up to Rs 600"
            if (sum == 0) return 0;
            for (int i = 0; i < d.length; i++) {
                if (d[i] == 0) continue;
                w.net[i] -= d[i];
                w.adjustments.add(new Adjustment(id, label, w.lines.get(i).sku(), d[i]));
            }
            w.applied.add(id);
            return sum;
        }
    }

    /** ALL: every child in order, each seeing the result of the ones before. BEST: try each child on a copy,
        keep the one that takes off the most (a tie keeps the earlier child). */
    record RuleGroup(String name, boolean best, List<Promotion> children) implements Promotion {
        public long apply(Work w, PricingContext c) {
            if (!best) {
                long sum = 0;
                for (Promotion p : children) sum += p.apply(w, c);
                return sum;
            }
            Work bestW = null;
            long bestSum = -1;
            for (Promotion p : children) {
                Work trial = w.copy();
                long s = p.apply(trial, c);
                if (s > bestSum) { bestSum = s; bestW = trial; }
            }
            if (bestW != null) w.takeFrom(bestW);
            return Math.max(0, bestSum);
        }
    }

    enum Stacking { STACK, BEST_SINGLE, APPLY_ALL }

    static final Comparator<Rule> ORDER = Comparator.<Rule>comparingInt(r -> r.then().stage().ordinal())
            .thenComparingInt(Rule::priority).thenComparing(Rule::id);

    /** STACK (the policy this page argues for): stackable rules all apply, in stage then priority order; each
        exclusive rule is tried alone; the best of those options wins. BEST_SINGLE: only the single best rule.
        APPLY_ALL: everything, ignoring "exclusive" (the bug the tests show). */
    static Promotion tree(List<Rule> rules, Stacking policy) {
        List<Rule> discountRules = rules.stream().filter(r -> r.then().stage() != Stage.SHIPPING).sorted(ORDER).toList();
        List<Promotion> stackable = new ArrayList<>(), options = new ArrayList<>();
        switch (policy) {
            case APPLY_ALL -> { return new RuleGroup("everything", false, new ArrayList<>(discountRules)); }
            case BEST_SINGLE -> { return new RuleGroup("best single rule", true, new ArrayList<>(discountRules)); }
            default -> {
                for (Rule r : discountRules) (r.exclusive() ? options : stackable).add(r);
                options.add(0, new RuleGroup("stackable", false, stackable));
                return options.size() == 1 ? options.get(0) : new RuleGroup("best of", true, options);
            }
        }
    }

    /* ================= the pricing pipeline ================= */
    interface PricingStep { void apply(Work w, PricingContext c); }

    record PromotionStep(Promotion root) implements PricingStep {
        public void apply(Work w, PricingContext c) { root.apply(w, c); }
    }

    /** A flat fee, waived above a threshold (after discounts) or by a FreeShipping rule. */
    record ShippingStep(long fee, long freeFrom, List<Rule> shippingRules) implements PricingStep {
        public void apply(Work w, PricingContext c) {
            w.shipping = fee;
            if (w.netTotal() >= freeFrom) { w.shipping = 0; return; }
            for (Rule r : shippingRules) {
                if (r.when().test(c)) {
                    w.adjustments.add(new Adjustment(r.id(), r.label(), null, fee));
                    w.applied.add(r.id());
                    w.shipping = 0;
                    return;
                }
            }
        }
    }

    /** Tax per line, on the line's net after discounts, rounded per line. inclusive: prices already contain
        the tax, so it is worked out from inside the price and the total does not grow. */
    record TaxStep(Map<Category, Long> bp, boolean inclusive) implements PricingStep {
        public void apply(Work w, PricingContext c) {
            for (int i = 0; i < w.net.length; i++) {
                long r = bp.getOrDefault(w.lines.get(i).category(), 0L);
                w.tax[i] = inclusive ? (w.net[i] * r * 2 + 10_000 + r) / (2 * (10_000 + r)) : pct(w.net[i], r);
            }
        }
    }

    record LineOut(String sku, String name, int qty, long unit, long base, long discount, long net, long tax) {}

    record PriceBreakdown(List<LineOut> lines, List<Adjustment> adjustments, long subtotal, long discount, long shipping,
                          long tax, boolean taxIncluded, long total, List<String> appliedRules, List<String> notes) {
        /** What the shopper sees, one line per step. */
        String explain() {
            StringBuilder b = new StringBuilder("Subtotal " + rs(subtotal));
            Map<String, Long> byRule = new LinkedHashMap<>();
            Map<String, String> labels = new LinkedHashMap<>();
            for (Adjustment a : adjustments) { byRule.merge(a.ruleId(), a.amount(), Long::sum); labels.put(a.ruleId(), a.label()); }
            byRule.forEach((id, amt) -> b.append(" | ").append(labels.get(id)).append(" -").append(rs(amt)));
            b.append(" | Shipping ").append(rs(shipping));
            b.append(taxIncluded ? " | Total " + rs(total) + " (includes tax " + rs(tax) + ")" : " | Tax " + rs(tax) + " | Total " + rs(total));
            return b.toString();
        }
    }

    static final class PricingEngine {
        final Catalog catalog;
        final List<Rule> rules;
        final List<PricingStep> steps;
        final boolean taxIncluded;

        PricingEngine(Catalog catalog, List<Rule> rules, Stacking policy, long shipFee, long freeFrom, Map<Category, Long> taxBp, boolean taxIncluded) {
            this.catalog = catalog;
            this.rules = List.copyOf(rules);
            this.taxIncluded = taxIncluded;
            List<Rule> ship = rules.stream().filter(r -> r.then().stage() == Stage.SHIPPING).sorted(ORDER).toList();
            this.steps = List.of(new PromotionStep(tree(rules, policy)), new ShippingStep(shipFee, freeFrom, ship), new TaxStep(taxBp, taxIncluded));
        }

        PriceBreakdown price(Cart cart, Shopper shopper, long nowMinute) {
            List<Line> lines = new ArrayList<>();
            List<String> notes = new ArrayList<>();
            for (CartLine cl : cart.lines().values()) {
                Product p = catalog.get(cl.sku());                       // the live price, read now
                lines.add(new Line(p.sku(), p.name(), p.category(), cl.qty(), p.price()));
                if (p.price() != cl.priceWhenAdded())
                    notes.add(p.name() + " was " + rs(cl.priceWhenAdded()) + " when you added it, now " + rs(p.price()));
            }
            PricingContext c = new PricingContext(List.copyOf(lines), shopper, cart.coupons(), nowMinute);
            Work w = new Work(c.lines());
            for (PricingStep s : steps) s.apply(w, c);

            for (String code : cart.coupons()) {
                Rule r = rules.stream().filter(x -> code.equals(x.coupon())).findFirst().orElse(null);
                if (r == null) notes.add(code + ": unknown coupon");
                else if (!w.applied.contains(r.id()))
                    notes.add(code + ": not applied, " + (r.when().test(c) ? "a better combination of offers was chosen" : "its conditions are not met " + r.when()));
            }
            List<LineOut> out = new ArrayList<>();
            long sub = 0, net = 0, tax = 0;
            for (int i = 0; i < lines.size(); i++) {
                Line l = lines.get(i);
                out.add(new LineOut(l.sku(), l.name(), l.qty(), l.unit(), l.base(), l.base() - w.net[i], w.net[i], w.tax[i]));
                sub += l.base(); net += w.net[i]; tax += w.tax[i];
            }
            long total = net + w.shipping + (taxIncluded ? 0 : tax);
            return new PriceBreakdown(List.copyOf(out), List.copyOf(w.adjustments), sub, sub - net, w.shipping, tax, taxIncluded, total,
                    List.copyOf(w.applied), List.copyOf(notes));
        }
        List<String> couponsUsed(PriceBreakdown b) {
            return rules.stream().filter(r -> r.coupon() != null && b.appliedRules().contains(r.id())).map(Rule::coupon).toList();
        }
    }

    /* ================= checkout ================= */
    static final class Inventory {
        private final Map<String, Integer> stock = new LinkedHashMap<>();
        synchronized void set(String sku, int n) { stock.put(sku, n); }
        synchronized int get(String sku) { return stock.getOrDefault(sku, 0); }
        /** All or nothing: check every line first, then take. */
        synchronized void reserve(Map<String, Integer> want) {
            for (var e : want.entrySet())
                if (stock.getOrDefault(e.getKey(), 0) < e.getValue())
                    throw new OutOfStock("only " + stock.getOrDefault(e.getKey(), 0) + " left of " + e.getKey());
            want.forEach((sku, n) -> stock.merge(sku, -n, Integer::sum));
        }
        synchronized void release(Map<String, Integer> want) { want.forEach((sku, n) -> stock.merge(sku, n, Integer::sum)); }
    }

    record Coupon(String code, int totalLimit, int perUser) {}
    record Redemption(String orderId, String userId) {}

    /** Redeeming is check-and-record in one atomic step per coupon (ConcurrentHashMap.compute holds that key). */
    static final class CouponLedger {
        private final Map<String, Coupon> coupons = new ConcurrentHashMap<>();
        private final ConcurrentHashMap<String, List<Redemption>> used = new ConcurrentHashMap<>();
        void add(Coupon c) { coupons.put(c.code(), c); used.put(c.code(), List.of()); }
        void redeem(String code, String userId, String orderId) {
            Coupon c = coupons.get(code);
            if (c == null) return;                                        // an automatic or unlimited rule
            used.compute(code, (k, list) -> {
                if (list.stream().anyMatch(r -> r.orderId().equals(orderId))) return list;          // a retry: no second use
                if (list.size() >= c.totalLimit()) throw new CouponRejected(code + " has been used up");
                if (list.stream().filter(r -> r.userId().equals(userId)).count() >= c.perUser())
                    throw new CouponRejected(code + " was already used by this account");
                List<Redemption> n = new ArrayList<>(list);
                n.add(new Redemption(orderId, userId));
                return List.copyOf(n);
            });
        }
        void release(String code, String orderId) {
            used.computeIfPresent(code, (k, list) -> list.stream().filter(r -> !r.orderId().equals(orderId)).toList());
        }
        int uses(String code) { return used.getOrDefault(code, List.of()).size(); }
    }

    /** The order is a snapshot: it copies every price, discount and tax, so later price changes never touch it. */
    record Order(String id, String cartId, String userId, long cartVersion, PriceBreakdown price, List<String> coupons) {}

    static final class CheckoutService {
        final CartStore carts;
        final PricingEngine engine;
        final Inventory inventory;
        final CouponLedger couponLedger;
        final ConcurrentHashMap<String, Order> byKey = new ConcurrentHashMap<>();
        final AtomicLong ids = new AtomicLong();

        CheckoutService(CartStore carts, PricingEngine engine, Inventory inventory, CouponLedger couponLedger) {
            this.carts = carts; this.engine = engine; this.inventory = inventory; this.couponLedger = couponLedger;
        }

        Order checkout(String cartId, long expectedVersion, long acceptedTotal, String idempotencyKey, Shopper shopper, long now) {
            Order done = byKey.get(idempotencyKey);
            if (done != null) return done;                                // the same request again: same answer
            Cart c = carts.get(cartId);
            if (c.version() != expectedVersion || c.status() != CartStatus.ACTIVE) {
                done = byKey.get(idempotencyKey);
                if (done != null) return done;
                throw new StaleCart("cart is at version " + c.version() + " (" + c.status() + "), you sent " + expectedVersion);
            }
            if (c.lines().isEmpty()) throw new Refused("the cart is empty");
            Cart locked = carts.move(c, CartStatus.CHECKING_OUT);         // Active -> CheckingOut: edits now refused
            String orderId = "o" + ids.incrementAndGet();
            List<String> redeemed = new ArrayList<>();
            boolean reserved = false;
            try {
                PriceBreakdown b = engine.price(locked, shopper, now);   // live prices, now
                if (b.total() != acceptedTotal) throw new PriceChanged(b, acceptedTotal);
                inventory.reserve(locked.quantities());
                reserved = true;
                for (String code : engine.couponsUsed(b)) { couponLedger.redeem(code, shopper.id(), orderId); redeemed.add(code); }
                Order o = new Order(orderId, cartId, shopper.id(), expectedVersion, b, List.copyOf(redeemed));
                byKey.put(idempotencyKey, o);
                carts.move(locked, CartStatus.ORDERED);
                return o;
            } catch (RuntimeException e) {                                // undo in reverse order, then reopen the cart
                for (String code : redeemed) couponLedger.release(code, orderId);
                if (reserved) inventory.release(locked.quantities());
                carts.move(locked, CartStatus.ACTIVE);
                throw e;
            }
        }
    }

    /* ================= the example store ================= */
    static final Map<Category, Long> TAX = Map.of(Category.APPAREL, 500L, Category.ELECTRONICS, 1800L, Category.GIFT_CARD, 0L);

    static Catalog catalog() {
        Catalog cat = new Catalog();
        cat.put(new Product("TSHIRT", "T-shirt", 40_000, Category.APPAREL));
        cat.put(new Product("SOCKS", "Socks", 15_000, Category.APPAREL));
        cat.put(new Product("PHONES", "Headphones", 200_000, Category.ELECTRONICS));
        cat.put(new Product("CASE", "Headphone case", 30_000, Category.ELECTRONICS));
        cat.put(new Product("GIFT", "Gift card", 100_000, Category.GIFT_CARD));
        return cat;
    }

    static List<Rule> rules(boolean percentFirst) {
        return List.of(
            new Rule("B2G1", "Buy 2 T-shirts, get 1 free", hasQty("TSHIRT", 3), new BuyXGetY("TSHIRT", 2, 1), 10, false, null, 0),
            new Rule("BUNDLE", "Headphones + case: Rs 150 off", hasQty("PHONES", 1).and(hasQty("CASE", 1)), new BundleOff(List.of("PHONES", "CASE"), 15_000), 20, false, null, 0),
            new Rule("SAVE10", "SAVE10: 10% off", entered("SAVE10"), new PercentOffOrder(1000), percentFirst ? 30 : 50, false, "SAVE10", 0),
            new Rule("TIERED", "Spend Rs 5000: 5% off, Rs 10000: 10%", minSubtotal(500_000), new Tiered(List.of(new long[]{500_000, 500}, new long[]{1_000_000, 1000})), 35, false, null, 0),
            new Rule("FLAT200", "FLAT200: Rs 200 off", entered("FLAT200").and(minSubtotal(200_000)), new FixedOffOrder(20_000), 40, false, "FLAT200", 0),
            new Rule("WELCOME20", "WELCOME20: 20% off, up to Rs 600", entered("WELCOME20").and(firstOrder()).and(has(Category.GIFT_CARD).negate()), new PercentOffOrder(2000), 60, true, "WELCOME20", 60_000),
            new Rule("FREESHIP", "FREESHIP: free shipping", entered("FREESHIP"), new FreeShipping(), 70, false, "FREESHIP", 0));
    }

    static PricingEngine engine(Catalog cat, Stacking policy, boolean taxIncluded, boolean percentFirst) {
        return new PricingEngine(cat, rules(percentFirst), policy, 4_900, 99_900, TAX, taxIncluded);
    }

    static Cart demoCart(Catalog cat, String... coupons) {
        Cart c = Cart.empty("c1", "u1")
                .withQty("TSHIRT", 3, cat.get("TSHIRT").price())
                .withQty("PHONES", 1, cat.get("PHONES").price())
                .withQty("CASE", 1, cat.get("CASE").price());
        for (String code : coupons) c = c.withCoupon(code);
        return c;
    }

    static final Shopper NEW = new Shopper("u1", true, false);

    /* ================= checks ================= */
    static void rounding() {
        assert pct(2950_00, 1000) == 295_00;
        assert pct(15, 1000) == 2 && pct(14, 1000) == 1;                       // 1.5 paise -> 2, 1.4 -> 1
        assert Arrays.equals(allocate(15_000, new long[]{200_000, 30_000}), new long[]{13_043, 1_957});   // 13043.47, 1956.52: +1 to the case
        assert Arrays.equals(allocate(0, new long[]{5, 0}), new long[]{0, 0}) && Arrays.equals(allocate(7, new long[]{0, 0}), new long[]{0, 0});
        assert Arrays.stream(allocate(100, new long[]{1, 1, 1})).sum() == 100;
        // tax per line vs per order: three lines of Rs 0.10 at 5%
        long perLine = 3 * pct(10, 500), perOrder = pct(30, 500);
        assert perLine == 3 && perOrder == 2 : perLine + " " + perOrder;
        // doubles drift
        assert 0.1 + 0.2 != 0.3;
        System.out.println("rounding: 10% of Rs 2950 = Rs 295; Rs 200 shared by largest remainder adds up exactly; tax on 3 x Rs 0.10 at 5%: per line 3 paise, per order 2 paise: OK");
    }

    static void pricing() {
        Catalog cat = catalog();
        PricingEngine e = engine(cat, Stacking.STACK, false, true);

        PriceBreakdown none = e.price(demoCart(cat), NEW, 0);
        assert none.subtotal() == 350_000 && none.discount() == 55_000 : none.explain();
        assert none.shipping() == 0 && none.tax() == 42_700 && none.total() == 337_700 : none.explain();

        PriceBreakdown two = e.price(demoCart(cat, "SAVE10", "FLAT200"), NEW, 0);
        assert two.discount() == 104_500 && two.tax() == 35_535 && two.total() == 281_035 : two.explain();
        assert two.appliedRules().equals(List.of("B2G1", "BUNDLE", "SAVE10", "FLAT200")) : two.appliedRules();
        long[] nets = two.lines().stream().mapToLong(LineOut::net).toArray();
        assert Arrays.equals(nets, new long[]{66_576, 155_586, 23_338}) : Arrays.toString(nets);
        assert two.adjustments().stream().mapToLong(Adjustment::amount).sum() == two.discount();
        assert two.equals(e.price(demoCart(cat, "SAVE10", "FLAT200"), NEW, 0));    // deterministic

        // fixed then percent: the shopper pays Rs 20 more (10% of the Rs 200)
        PriceBreakdown fixedFirst = engine(cat, Stacking.STACK, false, false).price(demoCart(cat, "SAVE10", "FLAT200"), NEW, 0);
        assert fixedFirst.discount() == 102_500 : fixedFirst.explain();

        // exclusive WELCOME20 alone beats the automatic offers (Rs 600 > Rs 550) ...
        PriceBreakdown w = e.price(demoCart(cat, "WELCOME20"), NEW, 0);
        assert w.appliedRules().equals(List.of("WELCOME20")) && w.discount() == 60_000 : w.explain();
        // ... but not the stack with two coupons (Rs 1045), and the note says why
        PriceBreakdown all = e.price(demoCart(cat, "SAVE10", "FLAT200", "WELCOME20"), NEW, 0);
        assert all.discount() == 104_500 && all.notes().stream().anyMatch(n -> n.startsWith("WELCOME20: not applied, a better")) : all.notes();
        // not a first order: the condition fails, the note says which
        PriceBreakdown old = e.price(demoCart(cat, "WELCOME20"), new Shopper("u2", false, false), 0);
        assert old.discount() == 55_000 && old.notes().get(0).contains("first order") : old.notes();

        // the other policies
        PriceBreakdown single = engine(cat, Stacking.BEST_SINGLE, false, true).price(demoCart(cat, "SAVE10", "FLAT200"), NEW, 0);
        assert single.appliedRules().equals(List.of("B2G1")) && single.discount() == 40_000 : single.explain();
        PriceBreakdown leak = engine(cat, Stacking.APPLY_ALL, false, true).price(demoCart(cat, "SAVE10", "FLAT200", "WELCOME20"), NEW, 0);
        assert leak.discount() == 104_500 + 49_100 : leak.explain();             // exclusivity ignored: Rs 491 given away

        // tax included in the price: the total is the net, the tax is worked out from inside it
        PriceBreakdown inc = engine(cat, Stacking.STACK, true, true).price(demoCart(cat, "SAVE10", "FLAT200"), NEW, 0);
        assert inc.total() == 245_500 && inc.tax() == 3_170 + 23_733 + 3_560 : inc.explain();

        // shipping below the threshold, and FREESHIP; a fixed coupon larger than the order never goes below zero
        Cart small = Cart.empty("c2", "u1").withQty("SOCKS", 1, 15_000);
        PriceBreakdown s1 = e.price(small, NEW, 0);
        assert s1.shipping() == 4_900 && s1.total() == 15_000 + 4_900 + 750 : s1.explain();
        PriceBreakdown s2 = e.price(small.withCoupon("FREESHIP"), NEW, 0);
        assert s2.shipping() == 0 && s2.appliedRules().contains("FREESHIP");
        PricingEngine big = new PricingEngine(cat, List.of(new Rule("BIG", "Rs 500 off", always(), new FixedOffOrder(50_000), 1, false, null, 0)), Stacking.STACK, 4_900, 99_900, TAX, false);
        PriceBreakdown s3 = big.price(small, NEW, 0);
        assert s3.discount() == 15_000 && s3.lines().get(0).net() == 0 && s3.total() == 4_900 : s3.explain();

        // percent off one category, rounded per line
        PricingEngine elec = new PricingEngine(cat, List.of(new Rule("E10", "10% off electronics", has(Category.ELECTRONICS), new PercentOffItems(Category.ELECTRONICS, 1000), 1, false, null, 0)), Stacking.STACK, 4_900, 99_900, TAX, false);
        assert elec.price(demoCart(cat), NEW, 0).discount() == 20_000 + 3_000;

        // tiered: Rs 6000 of T-shirts with nothing else -> 5% after the item rules
        Cart tees = Cart.empty("c3", "u1").withQty("TSHIRT", 10, 40_000).withQty("SOCKS", 10, 15_000);
        PriceBreakdown t = e.price(tees, NEW, 0);
        assert t.appliedRules().equals(List.of("B2G1", "TIERED")) : t.appliedRules();
        assert t.discount() == 120_000 + pct(550_000 - 120_000, 500) : t.explain();

        // gift cards are excluded from WELCOME20 by a NOT in its condition
        PriceBreakdown g = e.price(demoCart(cat, "WELCOME20").withQty("GIFT", 1, 100_000), NEW, 0);
        assert !g.appliedRules().contains("WELCOME20") && g.notes().get(0).contains("not has GIFT_CARD") : g.notes();

        // flash-sale condition reads the time from the context, so tests set it
        Condition sale = between(600, 660).and(has(Category.ELECTRONICS));
        PricingContext at = new PricingContext(List.of(new Line("PHONES", "Headphones", Category.ELECTRONICS, 1, 200_000)), NEW, List.of(), 630);
        assert sale.test(at) && !sale.test(new PricingContext(at.lines(), NEW, List.of(), 700));
        assert sale.toString().equals("(sale window and has ELECTRONICS)");

        // invariants on random carts: never negative, adjustments explain the whole discount, caps hold
        Random rnd = new Random(34);
        String[] skus = {"TSHIRT", "SOCKS", "PHONES", "CASE", "GIFT"};
        String[] codes = {"SAVE10", "FLAT200", "WELCOME20", "FREESHIP"};
        for (int k = 0; k < 2000; k++) {
            Cart c = Cart.empty("r", "u");
            for (String s : skus) if (rnd.nextBoolean()) c = c.withQty(s, 1 + rnd.nextInt(6), cat.get(s).price());
            for (String code : codes) if (rnd.nextBoolean()) c = c.withCoupon(code);
            if (c.lines().isEmpty()) continue;
            Stacking pol = Stacking.values()[rnd.nextInt(2)];
            PriceBreakdown b = engine(cat, pol, rnd.nextBoolean(), rnd.nextBoolean()).price(c, new Shopper("u", rnd.nextBoolean(), false), 0);
            assert b.total() >= 0 && b.lines().stream().allMatch(l -> l.net() >= 0 && l.tax() >= 0);
            assert b.adjustments().stream().filter(a -> a.sku() != null).mapToLong(Adjustment::amount).sum() == b.discount();
            assert b.adjustments().stream().filter(a -> a.ruleId().equals("WELCOME20")).mapToLong(Adjustment::amount).sum() <= 60_000;
            if (b.appliedRules().contains("WELCOME20")) assert b.appliedRules().stream().noneMatch(r -> !r.equals("WELCOME20") && !r.equals("FREESHIP"));
        }
        System.out.println("pricing: " + two.explain());
        System.out.println("pricing: percent then fixed saves Rs 1045, fixed then percent Rs 1025; WELCOME20 alone wins only without the other coupons; tax included and excluded; never below zero; 2000 random carts: OK");
    }

    static void checkoutFlows() {
        Catalog cat = catalog();
        CartStore carts = new CartStore();
        Inventory inv = new Inventory();
        inv.set("TSHIRT", 10); inv.set("PHONES", 1); inv.set("CASE", 5); inv.set("SOCKS", 5);
        CouponLedger ledger = new CouponLedger();
        ledger.add(new Coupon("WELCOME20", 1_000, 1));
        CheckoutService co = new CheckoutService(carts, engine(cat, Stacking.STACK, false, true), inv, ledger);

        carts.create(Cart.empty("c1", "u1"));
        Cart c = carts.update("c1", 0, x -> x.plus("TSHIRT", 3, cat.get("TSHIRT").price()));
        c = carts.update("c1", c.version(), x -> x.plus("PHONES", 1, cat.get("PHONES").price()));
        c = carts.update("c1", c.version(), x -> x.plus("CASE", 1, cat.get("CASE").price()).withCoupon("WELCOME20"));
        assert c.version() == 3;
        long seen = co.engine.price(c, NEW, 0).total();

        // the price changes while the cart waits: checkout refuses, the cart goes back to Active, nothing is taken
        cat.setPrice("CASE", 35_000);
        try { co.checkout("c1", 3, seen, "k1", NEW, 0); assert false; }
        catch (PriceChanged e) { assert e.fresh.notes().get(0).contains("was Rs 300.00 when you added it"); seen = e.fresh.total(); }
        assert carts.get("c1").status() == CartStatus.ACTIVE && inv.get("CASE") == 5 && ledger.uses("WELCOME20") == 0;
        long v = carts.get("c1").version();

        // a stale version is refused (another device changed the cart)
        try { co.checkout("c1", 1, seen, "k2", NEW, 0); assert false; } catch (StaleCart expected) { }

        // the shopper accepts the new total: one order, stock and coupon taken, cart Ordered
        Order o = co.checkout("c1", v, seen, "k3", NEW, 0);
        assert o.coupons().equals(List.of("WELCOME20")) && inv.get("PHONES") == 0 && ledger.uses("WELCOME20") == 1;
        assert carts.get("c1").status() == CartStatus.ORDERED;
        // the same request again returns the same order; the order keeps its prices after a later change
        assert co.checkout("c1", v, seen, "k3", NEW, 0) == o;
        cat.setPrice("PHONES", 1);
        assert o.price().total() == seen;
        // an ordered cart cannot change
        try { carts.update("c1", carts.get("c1").version(), x -> x.plus("SOCKS", 1, 15_000)); assert false; } catch (Refused expected) { }

        // out of stock at checkout (stock is not held while things sit in a cart): nothing is taken
        cat.setPrice("PHONES", 200_000);
        carts.create(Cart.empty("c2", "u2"));
        Cart c2 = carts.update("c2", 0, x -> x.plus("PHONES", 1, 200_000).plus("SOCKS", 2, 15_000));
        Shopper u2 = new Shopper("u2", false, false);
        try { co.checkout("c2", c2.version(), co.engine.price(c2, u2, 0).total(), "k4", u2, 0); assert false; }
        catch (OutOfStock e) { assert e.getMessage().contains("PHONES"); }
        assert inv.get("SOCKS") == 5 && carts.get("c2").status() == CartStatus.ACTIVE;

        // per-user limit: u1 used WELCOME20 already, a second order with it is refused and the stock comes back
        carts.create(Cart.empty("c3", "u1"));
        Cart c3 = carts.update("c3", 0, x -> x.plus("TSHIRT", 2, 40_000).withCoupon("WELCOME20"));
        long t3 = co.engine.price(c3, NEW, 0).total();
        try { co.checkout("c3", c3.version(), t3, "k5", NEW, 0); assert false; }
        catch (CouponRejected e) { assert e.getMessage().contains("already used"); }
        assert inv.get("TSHIRT") == 7 && ledger.uses("WELCOME20") == 1;
        System.out.println("checkout: price changed -> refused and reopened; stale version refused; order is a snapshot; retry returns the same order; out of stock and coupon limit undo everything: OK");
    }

    static void concurrency() throws InterruptedException {
        Catalog cat = catalog();

        // 1. sixteen checkouts race for one single-use coupon
        {
            CartStore carts = new CartStore();
            Inventory inv = new Inventory();
            inv.set("TSHIRT", 1_000);
            CouponLedger ledger = new CouponLedger();
            ledger.add(new Coupon("FLAT200", 1, 1));                    // a single-use code
            CheckoutService co = new CheckoutService(carts, engine(cat, Stacking.STACK, false, true), inv, ledger);
            int n = 16;
            long[] totals = new long[n];
            for (int i = 0; i < n; i++) {
                carts.create(Cart.empty("c" + i, "u" + i));
                Cart c = carts.update("c" + i, 0, x -> x.plus("TSHIRT", 6, 40_000).withCoupon("FLAT200"));
                totals[i] = co.engine.price(c, new Shopper("u" + i, false, false), 0).total();
            }
            CountDownLatch go = new CountDownLatch(1);
            AtomicInteger won = new AtomicInteger(), lost = new AtomicInteger();
            List<Thread> ts = new ArrayList<>();
            for (int i = 0; i < n; i++) {
                int id = i;
                Thread t = new Thread(() -> {
                    try {
                        go.await();
                        co.checkout("c" + id, 1, totals[id], "k" + id, new Shopper("u" + id, false, false), 0);
                        won.incrementAndGet();
                    } catch (CouponRejected e) { lost.incrementAndGet(); } catch (InterruptedException e) { throw new RuntimeException(e); }
                });
                ts.add(t); t.start();
            }
            go.countDown();
            for (Thread t : ts) t.join();
            assert won.get() == 1 && lost.get() == n - 1 && ledger.uses("FLAT200") == 1 : won + " " + lost;
            assert inv.get("TSHIRT") == 1_000 - 6 : inv.get("TSHIRT");     // the losers' stock came back
            System.out.println("threads: 16 checkouts raced for a single-use coupon: 1 order, 15 refused, stock released: OK");
        }

        // 2. twenty buyers, five units left
        {
            CartStore carts = new CartStore();
            Inventory inv = new Inventory();
            inv.set("PHONES", 5);
            CheckoutService co = new CheckoutService(carts, engine(cat, Stacking.STACK, false, true), inv, new CouponLedger());
            int n = 20;
            long total = 0;
            for (int i = 0; i < n; i++) {
                carts.create(Cart.empty("c" + i, "u" + i));
                Cart c = carts.update("c" + i, 0, x -> x.plus("PHONES", 1, 200_000));
                total = co.engine.price(c, NEW, 0).total();
            }
            long t0 = total;
            CountDownLatch go = new CountDownLatch(1);
            AtomicInteger orders = new AtomicInteger();
            List<Thread> ts = new ArrayList<>();
            for (int i = 0; i < n; i++) {
                int id = i;
                Thread t = new Thread(() -> {
                    try { go.await(); co.checkout("c" + id, 1, t0, "k" + id, NEW, 0); orders.incrementAndGet(); }
                    catch (OutOfStock e) { } catch (InterruptedException e) { throw new RuntimeException(e); }
                });
                ts.add(t); t.start();
            }
            go.countDown();
            for (Thread t : ts) t.join();
            assert orders.get() == 5 && inv.get("PHONES") == 0 : orders + " " + inv.get("PHONES");
            System.out.println("threads: 20 buyers, 5 headphones: 5 orders, stock 0, never negative: OK");
        }

        // 3. two devices add to one cart; the version check plus a retry loses nothing
        {
            CartStore carts = new CartStore();
            carts.create(Cart.empty("c", "u"));
            int per = 5_000;
            AtomicInteger retries = new AtomicInteger();
            CountDownLatch go = new CountDownLatch(1);
            List<Thread> ts = new ArrayList<>();
            for (String sku : List.of("TSHIRT", "SOCKS")) {
                Thread t = new Thread(() -> {
                    try { go.await(); } catch (InterruptedException e) { throw new RuntimeException(e); }
                    for (int k = 0; k < per; k++) {
                        while (true) {
                            Cart cur = carts.get("c");
                            try { carts.update("c", cur.version(), x -> x.withQty(sku, (x.lines().containsKey(sku) ? x.lines().get(sku).qty() : 0) % 10 + 1, 1)); break; }
                            catch (StaleCart e) { retries.incrementAndGet(); }
                        }
                    }
                });
                ts.add(t); t.start();
            }
            go.countDown();
            for (Thread t : ts) t.join();
            Cart end = carts.get("c");
            assert end.version() == 2L * per : end.version();
            assert end.lines().get("TSHIRT").qty() == 10 && end.lines().get("SOCKS").qty() == 10;   // 5000 steps of 1..10
            System.out.println("threads: 2 devices x " + per + " edits to one cart with a version check: version " + end.version() + ", none lost (" + retries.get() + " retries): OK");
        }

        // 4. the same checkout sent twice at once (a double tap): one order
        {
            CartStore carts = new CartStore();
            Inventory inv = new Inventory();
            inv.set("SOCKS", 100);
            CheckoutService co = new CheckoutService(carts, engine(cat, Stacking.STACK, false, true), inv, new CouponLedger());
            for (int round = 0; round < 200; round++) {
                String id = "c" + round;
                carts.create(Cart.empty(id, "u"));
                Cart c = carts.update(id, 0, x -> x.plus("SOCKS", 1, 15_000));
                long t = co.engine.price(c, NEW, 0).total();
                Order[] got = new Order[2];
                CountDownLatch go = new CountDownLatch(1);
                Thread[] th = new Thread[2];
                for (int j = 0; j < 2; j++) {
                    int jj = j;
                    th[j] = new Thread(() -> {
                        try { go.await(); got[jj] = co.checkout(id, 1, t, "key-" + id, NEW, 0); }
                        catch (StaleCart e) { got[jj] = null; } catch (InterruptedException e) { throw new RuntimeException(e); }
                    });
                    th[j].start();
                }
                go.countDown();
                th[0].join(); th[1].join();
                assert got[0] != null || got[1] != null;
                if (got[0] != null && got[1] != null) assert got[0] == got[1];
                if (round == 99) inv.release(Map.of("SOCKS", 100));
            }
            assert inv.get("SOCKS") == 100 + 100 - 200 : inv.get("SOCKS");
            assert co.byKey.size() == 200;
            System.out.println("threads: 200 double-tapped checkouts: 200 orders, never 2 for one key: OK");
        }
    }

    /** For comparison: two devices write the whole cart back without a version check. */
    static int lostUpdatesWithoutVersion() throws InterruptedException {
        CartStore carts = new CartStore();
        carts.create(Cart.empty("c", "u"));
        int per = 5_000;
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int d = 0; d < 2; d++) {
            Thread t = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { throw new RuntimeException(e); }
                for (int k = 0; k < per; k++) carts.blindAdd("c", "SOCKS" + (k % 2), 1);
            });
            ts.add(t); t.start();
        }
        go.countDown();
        for (Thread t : ts) t.join();
        return (int) (2L * per - carts.get("c").version());
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false;
        assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        rounding();
        pricing();
        checkoutFlows();
        concurrency();
        System.out.println("for comparison: 2 devices, no version check -> " + lostUpdatesWithoutVersion() + " of 10000 edits lost (varies run to run)");
        System.out.println("CartPricing: OK");
    }
}
