import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Function;

/* Page 36 · Design a food delivery order lifecycle: a customer orders from a restaurant's menu, the restaurant
   accepts and cooks, a rider is found, picks the food up and delivers it; anyone may try to cancel.
   - Restaurant, MenuItem   a menu whose items can be switched off when they run out.
   - Order, OrderItem       the order and its lines; Status is the state machine at the centre of the design.
   - Lifecycle              the transition table: (status, event) -> next status, and which actor may fire it.
   - CancellationPolicy     a strategy: who may cancel in which status, and how much is refunded (example policy).
   - OrderService.fire      every change goes through here, under the order's lock, optionally "only if the order
                            is still at the version I saw" (compare-and-set), so a cancel and an accept that
                            arrive together cannot both win.
   - Rider, Dispatcher      rider assignment: an AssignmentStrategy ranks free riders (nearest, best ETA); an offer
                            goes to one rider at a time with a timeout; Rider.claim() is a compare-and-set
                            AVAILABLE -> OFFERED, so two orders cannot take the same rider; attachRider() gives an
                            order at most one rider.
   - EventBus, listeners    every change is published as an OrderEvent with a per-order sequence number. The
                            Notifier sends each message once even if an event repeats; the TrackingView never lets
                            an older event overwrite a newer one. The Dispatcher listens too.
   - tick(now)              the system timers: accept timeout, offer timeout, no-rider timeout. Times are seconds;
                            the values are examples.
   main() runs the flows, the edge cases, and real-thread tests: cancel vs accept, timer vs accept, many orders
   grabbing the same riders, two riders accepting one order, and repeated events. */
public class FoodDelivery {

    // ================= places, money, menu =================
    /** A point on a flat city map, in km. Real systems use latitude and longitude and a road-distance service. */
    record Location(double x, double y) {
        double km(Location o) { return Math.hypot(x - o.x, y - o.y); }
    }

    /** Money is whole paise in a long (page 33 explains why never a double). */
    static String rs(long paise) { return String.format("Rs %d.%02d", paise / 100, paise % 100); }

    static final class MenuItem {
        final String id, name;
        final long price;
        volatile boolean available = true;           // the restaurant switches it off when it runs out
        MenuItem(String id, String name, long price) { this.id = id; this.name = name; this.price = price; }
    }

    static final class Restaurant {
        final String id, name;
        final Location at;
        final Map<String, MenuItem> menu = new LinkedHashMap<>();
        volatile boolean open = true;
        Restaurant(String id, String name, Location at) { this.id = id; this.name = name; this.at = at; }
        Restaurant add(String itemId, String name, long price) { menu.put(itemId, new MenuItem(itemId, name, price)); return this; }
    }

    /** One line of an order. The price is copied at order time, so a later menu change does not alter it. */
    record OrderItem(String itemId, String name, int qty, long unitPrice) {
        long total() { return Math.multiplyExact(unitPrice, (long) qty); }
    }

    // ================= the state machine =================
    enum Actor { CUSTOMER, RESTAURANT, RIDER, SUPPORT, SYSTEM }

    enum Status {
        PLACED, ACCEPTED, PREPARING, READY_FOR_PICKUP, PICKED_UP, DELIVERED, REJECTED, CANCELLED;
        boolean isFinal() { return this == DELIVERED || this == REJECTED || this == CANCELLED; }
        boolean needsRider() { return this == ACCEPTED || this == PREPARING || this == READY_FOR_PICKUP; }
    }

    enum Event { ACCEPT, REJECT, START_PREPARING, MARK_READY, PICK_UP, DELIVER, CANCEL }

    /** The order lifecycle as data: from a status, on an event, to a status, and who may fire it.
        CANCEL is not in the table: the CancellationPolicy decides it. */
    static final class Lifecycle {
        record Rule(Status from, Event event, Status to, Set<Actor> who, boolean assignedRiderOnly) {}

        static final List<Rule> RULES = List.of(
                new Rule(Status.PLACED, Event.ACCEPT, Status.ACCEPTED, EnumSet.of(Actor.RESTAURANT), false),
                new Rule(Status.PLACED, Event.REJECT, Status.REJECTED, EnumSet.of(Actor.RESTAURANT), false),
                new Rule(Status.ACCEPTED, Event.START_PREPARING, Status.PREPARING, EnumSet.of(Actor.RESTAURANT), false),
                new Rule(Status.PREPARING, Event.MARK_READY, Status.READY_FOR_PICKUP, EnumSet.of(Actor.RESTAURANT), false),
                new Rule(Status.READY_FOR_PICKUP, Event.PICK_UP, Status.PICKED_UP, EnumSet.of(Actor.RIDER), true),
                new Rule(Status.PICKED_UP, Event.DELIVER, Status.DELIVERED, EnumSet.of(Actor.RIDER), true));

        static Rule find(Status from, Event e) {
            for (Rule r : RULES) if (r.from() == from && r.event() == e) return r;
            return null;
        }
    }

    // ================= cancellation as a strategy =================
    record CancelDecision(boolean allowed, int refundPercent, String reason) {
        static CancelDecision yes(int pct, String why) { return new CancelDecision(true, pct, why); }
        static CancelDecision no(String why) { return new CancelDecision(false, 0, why); }
    }

    /** Who may cancel at which status, and how much comes back. Swap the policy without touching the order. */
    interface CancellationPolicy {
        CancelDecision decide(Actor who, Status at);
    }

    /** An EXAMPLE policy: full refund before cooking starts, half while cooking, none after pickup. */
    static final class StandardCancellation implements CancellationPolicy {
        public CancelDecision decide(Actor who, Status at) {
            if (at.isFinal()) return CancelDecision.no("the order is already " + at);
            return switch (who) {
                case CUSTOMER -> switch (at) {
                    case PLACED, ACCEPTED -> CancelDecision.yes(100, "cooking has not started");
                    case PREPARING, READY_FOR_PICKUP -> CancelDecision.yes(50, "the food is being made");
                    default -> CancelDecision.no("the food is on its way; the customer must ask support");
                };
                case RESTAURANT -> at == Status.ACCEPTED || at == Status.PREPARING
                        ? CancelDecision.yes(100, "the restaurant cannot make it")
                        : CancelDecision.no("the restaurant rejects a new order, and cannot cancel once it is ready");
                case SYSTEM -> at.ordinal() <= Status.READY_FOR_PICKUP.ordinal()
                        ? CancelDecision.yes(100, "a timer ran out (no accept, or no rider)")
                        : CancelDecision.no("timers do not cancel food that is on its way");
                case SUPPORT -> CancelDecision.yes(at == Status.PICKED_UP ? 0 : 100, "support decided");
                case RIDER -> CancelDecision.no("a rider declines an offer or calls support; never cancels");
            };
        }
    }

    // ================= the order and its events =================
    /** One change to one order. seq counts the order's changes: 1, 2, 3 ... so a reader can put events in order
        and spot repeats. from == to for a change that is not a status change (a rider was assigned). */
    record OrderEvent(String orderId, long seq, Status from, Status to, String what, Actor by, String riderId, long at) {}

    static final class Order {
        final String id, customerId;
        final Restaurant restaurant;
        final List<OrderItem> items;
        final Location dropAt;
        final long total, placedAt;
        // everything below is guarded by the order's own lock (synchronized (order))
        private Status status = Status.PLACED;
        private String riderId;
        private long seq, refunded, acceptedAt = -1;
        private final List<OrderEvent> history = new ArrayList<>();

        Order(String id, String customerId, Restaurant r, List<OrderItem> items, Location dropAt, long now) {
            this.id = id; this.customerId = customerId; this.restaurant = r; this.items = List.copyOf(items);
            this.dropAt = dropAt; this.placedAt = now;
            this.total = items.stream().mapToLong(OrderItem::total).sum();
        }
        synchronized Status status() { return status; }
        synchronized String riderId() { return riderId; }
        synchronized long seq() { return seq; }
        synchronized long refunded() { return refunded; }
        synchronized List<OrderEvent> history() { return List.copyOf(history); }

        /** Caller holds the lock. */
        private OrderEvent record(Status from, Status to, String what, Actor by, long now) {
            OrderEvent e = new OrderEvent(id, ++seq, from, to, what, by, riderId, now);
            history.add(e);
            return e;
        }
    }

    record Result(boolean ok, Status from, Status to, long refund, String reason) {
        static Result refused(Status at, String why) { return new Result(false, at, at, 0, why); }
    }

    // ================= observers =================
    interface OrderListener { void on(OrderEvent e); }

    /** In-process publish/subscribe (page 29 builds a real one). One failing listener does not stop the others. */
    static final class EventBus {
        private final List<OrderListener> listeners = new CopyOnWriteArrayList<>();
        final List<String> errors = Collections.synchronizedList(new ArrayList<>());
        void subscribe(OrderListener l) { listeners.add(l); }
        void publish(OrderEvent e) {
            for (OrderListener l : listeners) {
                try { l.on(e); } catch (RuntimeException ex) { errors.add(e.orderId() + "#" + e.seq() + ": " + ex.getMessage()); }
            }
        }
    }

    /** Travel time. A real one asks a maps service; this one is straight line at the rider's speed. */
    interface EtaService { double minutes(Location from, Location to, double kmPerMin); }
    static final class StraightLineEta implements EtaService {
        public double minutes(Location a, Location b, double kmPerMin) { return a.km(b) / kmPerMin; }
    }

    /** Tells each party what changed (page 32 does the sending). Events may arrive twice or out of order, so
        it remembers the newest seq it sent each recipient of each order, and never sends an older or equal one:
        no message twice, and no "on the way" after "delivered". */
    static final class Notifier implements OrderListener {
        private final Function<String, Order> orders;
        private final Map<String, Long> newestSent = new ConcurrentHashMap<>();   // "order>recipient" -> seq
        final List<String> outbox = Collections.synchronizedList(new ArrayList<>());
        Notifier(Function<String, Order> orders) { this.orders = orders; }

        public void on(OrderEvent e) {
            Order o = orders.apply(e.orderId());
            Map<String, String> msgs = new LinkedHashMap<>();
            String cust = "customer:" + o.customerId, rest = "restaurant:" + o.restaurant.id;
            switch (e.to()) {
                case PLACED -> msgs.put(rest, "new order " + o.id);
                case ACCEPTED -> msgs.put(cust, e.from() == Status.ACCEPTED ? "rider " + e.riderId() + " is on the way to the restaurant" : "accepted");
                case PREPARING -> msgs.put(cust, e.from() == Status.PREPARING ? "rider " + e.riderId() + " is on the way to the restaurant" : "being prepared");
                case READY_FOR_PICKUP -> { if (e.riderId() != null) msgs.put("rider:" + e.riderId(), "food ready at " + o.restaurant.name); }
                case PICKED_UP -> msgs.put(cust, "on the way");
                case DELIVERED -> msgs.put(cust, "delivered");
                case REJECTED -> msgs.put(cust, "the restaurant could not take it; full refund");
                case CANCELLED -> {
                    msgs.put(cust, "cancelled");
                    if (e.by() != Actor.RESTAURANT) msgs.put(rest, "order " + o.id + " cancelled, stop cooking");
                    if (e.riderId() != null) msgs.put("rider:" + e.riderId(), "order " + o.id + " cancelled");
                }
            }
            msgs.forEach((to, text) -> newestSent.compute(e.orderId() + ">" + to, (key, last) -> {
                if (last != null && last >= e.seq()) return last;       // a repeat, or older than what they have
                outbox.add(to + " <- " + text);
                return e.seq();
            }));
        }
    }

    /** The customer's "track your order" screen. Events can arrive late or twice; the newest seq wins. */
    static final class TrackingView implements OrderListener {
        record Line(long seq, Status status, String riderId) {}
        final Map<String, Line> lines = new ConcurrentHashMap<>();
        public void on(OrderEvent e) {
            lines.merge(e.orderId(), new Line(e.seq(), e.to(), e.riderId()),
                    (old, now) -> now.seq() > old.seq() ? now : old);       // an older event never wins
        }
    }

    /** The payment side (page 35). The key makes a repeated refund harmless. */
    interface RefundGateway { void refund(String key, String customerId, long paise); }
    static final class FakeRefunds implements RefundGateway {
        final Map<String, Long> done = new ConcurrentHashMap<>();
        final AtomicInteger calls = new AtomicInteger();
        public void refund(String key, String customerId, long paise) { calls.incrementAndGet(); done.putIfAbsent(key, paise); }
    }

    // ================= riders and assignment =================
    enum RiderState { OFFLINE, AVAILABLE, OFFERED, BUSY }

    static final class Rider {
        final String id;
        final double kmPerMin;                       // 0.2 on a bicycle, 0.5 on a motorbike (examples)
        volatile Location at;
        volatile String orderId;                     // the order they carry, once they accept
        final AtomicReference<RiderState> state = new AtomicReference<>(RiderState.AVAILABLE);
        Rider(String id, Location at, double kmPerMin) { this.id = id; this.at = at; this.kmPerMin = kmPerMin; }

        /** The only way to take a free rider: AVAILABLE -> OFFERED in one atomic step. Two orders that both
            want this rider call it at once; exactly one gets true. */
        boolean claim() { return state.compareAndSet(RiderState.AVAILABLE, RiderState.OFFERED); }
        void release() { state.compareAndSet(RiderState.OFFERED, RiderState.AVAILABLE); }
        void finish() { orderId = null; state.compareAndSet(RiderState.BUSY, RiderState.AVAILABLE); }
    }

    record Offer(String orderId, String riderId, long expiresAt) {}
    record Answer(boolean ok, String text) {}

    /** Ranks the free riders for one pickup, best first. */
    interface AssignmentStrategy { List<Rider> rank(Location pickup, Collection<Rider> riders); }

    /** The closest free rider, in a straight line. */
    static final class NearestRider implements AssignmentStrategy {
        public List<Rider> rank(Location pickup, Collection<Rider> riders) {
            return riders.stream().filter(r -> r.state.get() == RiderState.AVAILABLE)
                    .sorted(Comparator.comparingDouble((Rider r) -> r.at.km(pickup)).thenComparing(r -> r.id)).toList();
        }
    }

    /** The free rider who can reach the restaurant soonest: distance and speed (in real life, traffic too). */
    static final class BestEta implements AssignmentStrategy {
        private final EtaService eta;
        BestEta(EtaService eta) { this.eta = eta; }
        public List<Rider> rank(Location pickup, Collection<Rider> riders) {
            return riders.stream().filter(r -> r.state.get() == RiderState.AVAILABLE)
                    .sorted(Comparator.comparingDouble((Rider r) -> eta.minutes(r.at, pickup, r.kmPerMin)).thenComparing(r -> r.id)).toList();
        }
    }

    static final class Dispatcher implements OrderListener {
        final Map<String, Rider> riders = new ConcurrentHashMap<>();
        final Map<String, Offer> offers = new ConcurrentHashMap<>();          // order id -> its one open offer
        final Map<String, Set<String>> asked = new ConcurrentHashMap<>();     // order id -> riders already asked
        volatile AssignmentStrategy strategy;
        final long offerTimeout;
        OrderService orders;                                                   // set by OrderService

        Dispatcher(AssignmentStrategy s, long offerTimeout) { this.strategy = s; this.offerTimeout = offerTimeout; }
        void addRider(Rider r) { riders.put(r.id, r); }

        /** Offers the order to the best rider not asked yet. If another order claims that rider a moment
            earlier, claim() fails and the loop moves on to the next one. */
        Optional<Offer> offerNext(Order o, long now) {
            synchronized (o) { if (!o.status.needsRider() || o.riderId != null) return Optional.empty(); }
            if (offers.containsKey(o.id)) return Optional.empty();             // one open offer per order
            Set<String> tried = asked.computeIfAbsent(o.id, k -> ConcurrentHashMap.newKeySet());
            for (Rider r : strategy.rank(o.restaurant.at, riders.values())) {
                if (tried.contains(r.id) || !r.claim()) continue;              // asked before, or taken a moment ago
                Offer of = new Offer(o.id, r.id, now + offerTimeout);
                if (offers.putIfAbsent(o.id, of) != null) { r.release(); return Optional.empty(); }
                tried.add(r.id);
                return Optional.of(of);
            }
            return Optional.empty();                                           // nobody free: try again on the next tick
        }

        /** The rider taps Accept or Decline. Only the rider holding the open offer, in time, counts. */
        Answer respond(String riderId, String orderId, boolean accept, long now) {
            Offer of = offers.get(orderId);
            if (of == null || !of.riderId().equals(riderId))
                return new Answer(false, "no open offer of " + orderId + " for " + riderId);
            if (now >= of.expiresAt()) { expireOffers(now); return new Answer(false, "the offer expired"); }
            if (!offers.remove(orderId, of)) return new Answer(false, "the offer was withdrawn");
            Rider r = riders.get(riderId);
            Order o = orders.order(orderId);
            if (!accept) {
                r.release();
                offerNext(o, now);
                return new Answer(true, riderId + " declined; offered to the next rider");
            }
            r.orderId = orderId;
            r.state.compareAndSet(RiderState.OFFERED, RiderState.BUSY);
            if (!orders.attachRider(orderId, riderId, now)) {                 // cancelled meanwhile, or taken
                r.finish();
                return new Answer(false, orderId + " was cancelled or already has a rider");
            }
            return new Answer(true, riderId + " accepted " + orderId);
        }

        /** Timer: an offer nobody answered goes back, and the order is offered to the next rider. */
        void expireOffers(long now) {
            for (Offer of : List.copyOf(offers.values())) {
                if (now >= of.expiresAt() && offers.remove(of.orderId(), of)) {
                    riders.get(of.riderId()).release();
                    offerNext(orders.order(of.orderId()), now);
                }
            }
        }

        /** Listens to the order: start looking for a rider when the restaurant accepts; free the rider when
            the order ends. */
        public void on(OrderEvent e) {
            if (e.to() == Status.ACCEPTED && e.from() == Status.PLACED) offerNext(orders.order(e.orderId()), e.at());
            if (e.to() == Status.DELIVERED || e.to() == Status.CANCELLED || e.to() == Status.REJECTED) {
                Offer of = offers.remove(e.orderId());
                if (of != null) riders.get(of.riderId()).release();
                if (e.riderId() != null) {
                    Rider r = riders.get(e.riderId());
                    if (e.to() == Status.DELIVERED) r.at = orders.order(e.orderId()).dropAt;
                    r.finish();
                }
            }
        }
    }

    // ================= the service =================
    static final class OrderService {
        static final long ACCEPT_TIMEOUT = 5 * 60, NO_RIDER_TIMEOUT = 20 * 60;   // seconds; example values

        final Map<String, Order> orders = new ConcurrentHashMap<>();
        final Map<String, Restaurant> restaurants = new ConcurrentHashMap<>();
        final CancellationPolicy policy;
        final RefundGateway refunds;
        final EventBus bus = new EventBus();
        final Dispatcher dispatcher;
        private final AtomicInteger ids = new AtomicInteger();

        OrderService(CancellationPolicy policy, RefundGateway refunds, Dispatcher dispatcher) {
            this.policy = policy; this.refunds = refunds; this.dispatcher = dispatcher;
            dispatcher.orders = this;
            bus.subscribe(dispatcher);
        }
        Order order(String id) {
            Order o = orders.get(id);
            if (o == null) throw new IllegalArgumentException("no order " + id);
            return o;
        }
        void addRestaurant(Restaurant r) { restaurants.put(r.id, r); }

        /** Place an order. Refused if the restaurant is closed or an item is unknown or sold out. */
        Order place(String customer, String restaurantId, Map<String, Integer> qty, Location dropAt, long now) {
            Restaurant r = restaurants.get(restaurantId);
            if (r == null || !r.open) throw new IllegalStateException(restaurantId + " is not taking orders");
            if (qty.isEmpty()) throw new IllegalArgumentException("an order needs at least one item");
            List<OrderItem> lines = new ArrayList<>();
            qty.forEach((itemId, n) -> {
                MenuItem m = r.menu.get(itemId);
                if (m == null) throw new IllegalArgumentException("no item " + itemId);
                if (!m.available) throw new IllegalStateException(m.name + " is sold out");
                if (n <= 0) throw new IllegalArgumentException("quantity must be positive");
                lines.add(new OrderItem(m.id, m.name, n, m.price));
            });
            Order o = new Order("o" + ids.incrementAndGet(), customer, r, lines, dropAt, now);
            OrderEvent placed;
            synchronized (o) { placed = o.record(null, Status.PLACED, "placed", Actor.CUSTOMER, now); }
            orders.put(o.id, o);
            bus.publish(placed);
            return o;
        }

        /** Every status change goes through here, under the order's lock. expectSeq >= 0 means "only if the
            order has not changed since I saw version expectSeq" (compare-and-set); -1 means "whatever it is". */
        Result fire(String orderId, Event event, Actor who, String whoId, long expectSeq, long now) {
            Order o = order(orderId);
            OrderEvent done;
            long refund = 0;
            synchronized (o) {                                               // one change at a time per order
                Status from = o.status;
                if (expectSeq >= 0 && expectSeq != o.seq)
                    return Result.refused(from, "the order changed since you saw it (now " + from + ", v" + o.seq + ")");
                Status to;
                String what;
                if (event == Event.CANCEL) {
                    CancelDecision d = policy.decide(who, from);
                    if (!d.allowed())
                        return Result.refused(from, who + " cannot cancel in " + from + ": " + d.reason());
                    to = Status.CANCELLED;
                    refund = o.total * d.refundPercent() / 100;
                    what = "cancelled by " + who + " (" + d.reason() + "), refund " + d.refundPercent() + "%";
                } else {
                    Lifecycle.Rule rule = Lifecycle.find(from, event);
                    if (rule == null) return Result.refused(from, "no " + event + " transition from " + from);
                    if (!rule.who().contains(who))
                        return Result.refused(from, who + " may not " + event + "; only " + rule.who());
                    if (rule.assignedRiderOnly() && (o.riderId == null || !o.riderId.equals(whoId)))
                        return Result.refused(from, whoId + " is not the rider assigned to " + o.id);
                    to = rule.to();
                    what = event.toString();
                }
                o.status = to;
                o.refunded = refund;
                if (to == Status.ACCEPTED) o.acceptedAt = now;
                done = o.record(from, to, what, who, now);
            }
            if (refund > 0) refunds.refund("refund-" + o.id, o.customerId, refund);   // keyed: at most once
            bus.publish(done);                                                       // outside the lock
            return new Result(true, done.from(), done.to(), refund, done.what());
        }

        /** Gives the order its rider, once. Refused if it has one already or no longer needs one. */
        boolean attachRider(String orderId, String riderId, long now) {
            Order o = order(orderId);
            OrderEvent e;
            synchronized (o) {
                if (o.riderId != null || !o.status.needsRider()) return false;
                o.riderId = riderId;
                e = o.record(o.status, o.status, "rider " + riderId + " assigned", Actor.SYSTEM, now);
            }
            bus.publish(e);
            return true;
        }

        /** The system timers; in production a scheduler (page 31) calls this. Each timer passes the version it
            read, so a timer that read PLACED cannot cancel an order the restaurant accepted a moment ago. */
        void tick(long now) {
            dispatcher.expireOffers(now);
            for (Order o : orders.values()) checkTimers(o, now);
        }

        /** One order's timers. In production each is a scheduled job for that order. */
        void checkTimers(Order o, long now) {
            Status s; String rider; long seq, since;
            synchronized (o) { s = o.status; rider = o.riderId; seq = o.seq; since = o.acceptedAt; }
            if (s == Status.PLACED && now - o.placedAt >= ACCEPT_TIMEOUT)
                fire(o.id, Event.CANCEL, Actor.SYSTEM, "accept-timer", seq, now);      // only if still version seq
            else if (s.needsRider() && rider == null && now - since >= NO_RIDER_TIMEOUT)
                fire(o.id, Event.CANCEL, Actor.SYSTEM, "no-rider-timer", seq, now);
            else if (s.needsRider() && rider == null)
                dispatcher.offerNext(o, now);                                    // a rider may have become free
        }
    }

    // ================= demo and checks =================
    static final Location KITCHEN = new Location(0, 0);

    static final class World {
        final FakeRefunds refunds = new FakeRefunds();
        final Dispatcher dispatcher;
        final OrderService svc;
        final Notifier notifier;
        final TrackingView tracking = new TrackingView();
        World(AssignmentStrategy s) {
            dispatcher = new Dispatcher(s, 30);
            svc = new OrderService(new StandardCancellation(), refunds, dispatcher);
            notifier = new Notifier(svc::order);
            svc.bus.subscribe(notifier);
            svc.bus.subscribe(tracking);
            svc.addRestaurant(new Restaurant("spice", "Spice Route", KITCHEN)
                    .add("biryani", "Chicken biryani", 24_000).add("naan", "Butter naan", 4_000).add("lassi", "Mango lassi", 9_000));
        }
        Order order(String customer) { return svc.place(customer, "spice", Map.of("biryani", 1, "naan", 2), new Location(3, 4), 0); }
        Result fire(Order o, Event e, Actor who, String whoId, long now) { return svc.fire(o.id, e, who, whoId, -1, now); }
    }

    static void flows() {
        World w = new World(new NearestRider());
        w.dispatcher.addRider(new Rider("ravi", new Location(0.6, 0), 0.2));
        w.dispatcher.addRider(new Rider("meena", new Location(1.5, 0), 0.5));

        // the happy path
        Order o = w.order("asha");
        assert o.total == 24_000 + 2 * 4_000;
        assert w.fire(o, Event.ACCEPT, Actor.RESTAURANT, "spice", 60).ok();
        Offer of = w.dispatcher.offers.get(o.id);
        assert of != null && of.riderId().equals("ravi") : "nearest rider first";
        assert w.dispatcher.respond("ravi", o.id, true, 70).ok();
        assert o.riderId().equals("ravi") && w.dispatcher.riders.get("ravi").state.get() == RiderState.BUSY;
        assert w.fire(o, Event.START_PREPARING, Actor.RESTAURANT, "spice", 80).ok();
        assert w.fire(o, Event.MARK_READY, Actor.RESTAURANT, "spice", 900).ok();
        assert w.fire(o, Event.PICK_UP, Actor.RIDER, "ravi", 960).ok();
        assert w.fire(o, Event.DELIVER, Actor.RIDER, "ravi", 1_800).ok();
        assert o.status() == Status.DELIVERED && w.dispatcher.riders.get("ravi").state.get() == RiderState.AVAILABLE;
        List<String> path = o.history().stream().map(e -> e.to().toString()).toList();
        assert path.equals(List.of("PLACED", "ACCEPTED", "ACCEPTED", "PREPARING", "READY_FOR_PICKUP", "PICKED_UP", "DELIVERED")) : path;
        assert w.tracking.lines.get(o.id).status() == Status.DELIVERED;
        System.out.println("happy path: " + String.join(" -> ", path) + " (the second ACCEPTED is 'rider assigned'): OK");
        System.out.println("notifications: " + w.notifier.outbox);

        // restaurant never answers: the accept timer cancels with a full refund
        Order late = w.order("bina");
        w.svc.tick(OrderService.ACCEPT_TIMEOUT - 1);
        assert late.status() == Status.PLACED;
        w.svc.tick(OrderService.ACCEPT_TIMEOUT);
        assert late.status() == Status.CANCELLED && w.refunds.done.get("refund-" + late.id) == late.total;
        System.out.println("accept timeout: no answer in 5 min -> CANCELLED by SYSTEM, full refund " + rs(late.total) + ": OK");

        // rider declines, the next offer times out, then nobody is left; the no-rider timer cancels
        World v = new World(new NearestRider());
        v.dispatcher.addRider(new Rider("ravi", new Location(0.6, 0), 0.2));
        v.dispatcher.addRider(new Rider("meena", new Location(1.5, 0), 0.5));
        Order n = v.order("chen");
        v.fire(n, Event.ACCEPT, Actor.RESTAURANT, "spice", 0);
        assert v.dispatcher.offers.get(n.id).riderId().equals("ravi");
        assert v.dispatcher.respond("ravi", n.id, false, 10).ok();
        assert v.dispatcher.offers.get(n.id).riderId().equals("meena") : "declined -> next rider";
        v.svc.tick(40);                                                    // meena's offer (sent at 10) expires at 40
        assert v.dispatcher.offers.get(n.id) == null && v.dispatcher.riders.get("meena").state.get() == RiderState.AVAILABLE;
        assert !v.dispatcher.respond("meena", n.id, true, 41).ok() : "a late accept is refused";
        v.svc.tick(OrderService.NO_RIDER_TIMEOUT);
        assert n.status() == Status.CANCELLED && v.refunds.done.get("refund-" + n.id) == n.total;
        System.out.println("assignment: ravi declines -> meena; meena's offer times out; nobody left; 20 min -> CANCELLED, full refund: OK");

        // best ETA picks the faster rider who is a little further away
        World e = new World(new BestEta(new StraightLineEta()));
        e.dispatcher.addRider(new Rider("ravi", new Location(0.6, 0), 0.2));    // 3.0 min on a bicycle
        e.dispatcher.addRider(new Rider("meena", new Location(1.2, 0), 0.5));   // 2.4 min on a motorbike
        Order b = e.order("dev");
        e.fire(b, Event.ACCEPT, Actor.RESTAURANT, "spice", 0);
        assert e.dispatcher.offers.get(b.id).riderId().equals("meena");
        System.out.println("strategies: nearest offers ravi (0.6 km), best ETA offers meena (2.4 min vs 3.0 min): OK");
    }

    static void edgeCases() {
        World w = new World(new NearestRider());
        w.dispatcher.addRider(new Rider("ravi", new Location(0.6, 0), 0.2));
        Restaurant spice = w.svc.restaurants.get("spice");

        spice.menu.get("lassi").available = false;
        assert throwsAny(() -> w.svc.place("asha", "spice", Map.of("lassi", 1), KITCHEN, 0));
        assert throwsAny(() -> w.svc.place("asha", "spice", Map.of("pizza", 1), KITCHEN, 0));
        assert throwsAny(() -> w.svc.place("asha", "spice", Map.of(), KITCHEN, 0));
        spice.open = false;
        assert throwsAny(() -> w.order("asha"));
        spice.open = true;

        Order o = w.order("asha");
        Result r = w.fire(o, Event.ACCEPT, Actor.RIDER, "ravi", 1);
        assert !r.ok() && r.reason().contains("only [RESTAURANT]") : r;
        assert !w.fire(o, Event.PICK_UP, Actor.RIDER, "ravi", 1).ok() : "no PICK_UP from PLACED";
        assert !w.fire(o, Event.CANCEL, Actor.RIDER, "ravi", 1).ok();
        assert !w.fire(o, Event.CANCEL, Actor.RESTAURANT, "spice", 1).ok() : "in PLACED the restaurant rejects";
        assert w.fire(o, Event.ACCEPT, Actor.RESTAURANT, "spice", 2).ok();
        w.dispatcher.respond("ravi", o.id, true, 3);
        w.fire(o, Event.START_PREPARING, Actor.RESTAURANT, "spice", 4);
        w.fire(o, Event.MARK_READY, Actor.RESTAURANT, "spice", 5);
        r = w.fire(o, Event.PICK_UP, Actor.RIDER, "meena", 6);
        assert !r.ok() && r.reason().contains("not the rider") : r;
        assert w.fire(o, Event.PICK_UP, Actor.RIDER, "ravi", 6).ok();
        r = w.fire(o, Event.CANCEL, Actor.CUSTOMER, "asha", 7);
        assert !r.ok() && r.reason().contains("support") : r;
        r = w.fire(o, Event.CANCEL, Actor.SUPPORT, "agent1", 8);
        assert r.ok() && r.refund() == 0 : "example policy: no refund after pickup";
        assert w.dispatcher.riders.get("ravi").state.get() == RiderState.AVAILABLE : "rider freed when the order ends";
        assert !w.fire(o, Event.DELIVER, Actor.RIDER, "ravi", 9).ok() : "CANCELLED is final";

        // refunds by status for the customer: 100, 100, 50, 50
        long[] want = { 100, 100, 50, 50 };
        Event[][] steps = { {}, { Event.ACCEPT }, { Event.ACCEPT, Event.START_PREPARING }, { Event.ACCEPT, Event.START_PREPARING, Event.MARK_READY } };
        for (int i = 0; i < 4; i++) {
            Order c = w.order("c" + i);
            for (Event ev : steps[i]) assert w.fire(c, ev, Actor.RESTAURANT, "spice", 10).ok();
            Result x = w.fire(c, Event.CANCEL, Actor.CUSTOMER, "c" + i, 11);
            assert x.ok() && x.refund() == c.total * want[i] / 100 : x;
        }

        // the customer cancels on what they saw; if cooking has started since, they are asked again
        Order s = w.order("eve");
        long seen = s.seq();
        w.fire(s, Event.ACCEPT, Actor.RESTAURANT, "spice", 12);
        r = w.svc.fire(s.id, Event.CANCEL, Actor.CUSTOMER, "eve", seen, 13);
        assert !r.ok() && r.reason().contains("changed") : r;

        // a restaurant rejects: no rider is looked for, nothing to refund here (the payment is voided upstream)
        Order j = w.order("fay");
        assert w.fire(j, Event.REJECT, Actor.RESTAURANT, "spice", 14).ok() && w.dispatcher.offers.get(j.id) == null;

        // events delivered late and twice: the tracking view keeps the newest, the notifier sends once
        TrackingView tv = new TrackingView();
        Notifier nt = new Notifier(w.svc::order);
        List<OrderEvent> h = new ArrayList<>(o.history());
        List<OrderEvent> messy = new ArrayList<>(h);
        messy.addAll(h);
        Collections.shuffle(messy, new Random(7));
        messy.forEach(tv::on);
        messy.forEach(nt::on);
        assert tv.lines.get(o.id).status() == Status.CANCELLED && tv.lines.get(o.id).seq() == h.size();
        assert Set.copyOf(nt.outbox).size() == nt.outbox.size() : "a message was sent twice";
        assert lastFor(nt.outbox, "customer:asha").equals("customer:asha <- cancelled");
        System.out.println("edges: sold-out, unknown item, closed restaurant; wrong actor, wrong rider, final status; "
                + "refunds 100/100/50/50/0; stale view refused; repeated and shuffled events applied once: OK");
    }

    static String lastFor(List<String> outbox, String who) {
        String last = null;
        for (String m : outbox) if (m.startsWith(who + " ")) last = m;
        return last;
    }

    static boolean throwsAny(Runnable r) {
        try { r.run(); return false; } catch (RuntimeException e) { return true; }
    }

    static boolean runAll(List<Runnable> jobs, long seconds) throws InterruptedException {
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (Runnable r : jobs) {
            Thread t = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                r.run();
            });
            t.setDaemon(true);
            t.start();
            ts.add(t);
        }
        go.countDown();
        long end = System.nanoTime() + TimeUnit.SECONDS.toNanos(seconds);
        for (Thread t : ts) t.join(Math.max(1, TimeUnit.NANOSECONDS.toMillis(end - System.nanoTime())));
        return ts.stream().noneMatch(Thread::isAlive);
    }

    static void await(CyclicBarrier b) {
        try { b.await(5, TimeUnit.SECONDS); } catch (Exception e) { throw new IllegalStateException(e); }
    }

    static void concurrency() throws InterruptedException {
        // 1. the customer cancels while the restaurant accepts, both on what they saw (version 1)
        int n = 2_000;
        World w = new World(new NearestRider());
        List<Order> os = new ArrayList<>();
        for (int i = 0; i < n; i++) os.add(w.order("c" + i));
        CyclicBarrier both = new CyclicBarrier(2);
        AtomicInteger cancels = new AtomicInteger(), accepts = new AtomicInteger();
        assert runAll(List.of(
                () -> { for (Order o : os) { await(both); if (w.svc.fire(o.id, Event.CANCEL, Actor.CUSTOMER, o.customerId, 1, 10).ok()) cancels.incrementAndGet(); } },
                () -> { for (Order o : os) { await(both); if (w.svc.fire(o.id, Event.ACCEPT, Actor.RESTAURANT, "spice", 1, 10).ok()) accepts.incrementAndGet(); } }), 60);
        int cancelled = 0;
        for (Order o : os) {
            assert o.history().size() == 2 : "exactly one of the two changes happened";
            Status s = o.status();
            assert s == Status.CANCELLED || s == Status.ACCEPTED;
            assert (s == Status.CANCELLED) == (o.refunded() == o.total) : "refunded exactly when cancelled";
            if (s == Status.CANCELLED) cancelled++;
        }
        assert cancels.get() + accepts.get() == n && cancelled == cancels.get() && w.refunds.done.size() == cancelled;
        System.out.println("threads: " + n + " x (customer cancel | restaurant accept) at once: each order exactly one winner ("
                + cancels.get() + " cancelled, " + accepts.get() + " accepted), refunds only for the cancelled: OK");

        // 2. the accept timer fires as the restaurant accepts: never "cancelled and cooking"
        World t = new World(new NearestRider());
        List<Order> ts = new ArrayList<>();
        for (int i = 0; i < n; i++) ts.add(t.order("d" + i));
        AtomicInteger timerWins = new AtomicInteger();
        assert runAll(List.of(
                () -> { for (Order o : ts) { await(both); t.svc.checkTimers(o, OrderService.ACCEPT_TIMEOUT); } },
                () -> { for (Order o : ts) { await(both); t.svc.fire(o.id, Event.ACCEPT, Actor.RESTAURANT, "spice", 1, OrderService.ACCEPT_TIMEOUT); } }), 120);
        for (Order o : ts) {
            List<OrderEvent> h = o.history();
            assert h.size() == 2 && (o.status() == Status.CANCELLED || o.status() == Status.ACCEPTED);
            if (o.status() == Status.CANCELLED) timerWins.incrementAndGet();
        }
        System.out.println("threads: " + n + " x (accept timer | restaurant accept) at once: never both; timer won " + timerWins.get() + ": OK");

        // 3. 400 orders on 8 threads compete for 100 riders standing at the same spot
        World r = new World(new NearestRider());
        for (int i = 0; i < 100; i++) r.dispatcher.addRider(new Rider(String.format("r%03d", i), new Location(0.5, 0), 0.3));
        List<Order> rs = new ArrayList<>();
        for (int i = 0; i < 400; i++) rs.add(r.order("e" + i));
        List<Runnable> jobs = new ArrayList<>();
        for (int k = 0; k < 8; k++) {
            int part = k;
            jobs.add(() -> {
                for (int i = part; i < rs.size(); i += 8) {
                    Order o = rs.get(i);
                    r.fire(o, Event.ACCEPT, Actor.RESTAURANT, "spice", 0);          // the dispatcher offers a rider
                    Offer of = r.dispatcher.offers.get(o.id);
                    if (of != null) r.dispatcher.respond(of.riderId(), o.id, true, 1);
                }
            });
        }
        assert runAll(jobs, 60);
        Map<String, String> riderOf = new HashMap<>();
        for (Order o : rs) {
            String rid = o.riderId();
            if (rid != null) assert riderOf.put(rid, o.id) == null : rid + " has two orders";
        }
        long busy = r.dispatcher.riders.values().stream().filter(x -> x.state.get() == RiderState.BUSY).count();
        assert riderOf.size() == 100 && busy == 100;
        System.out.println("threads: 400 orders on 8 threads, 100 riders: 100 assigned, no rider on two orders, no order with two riders: OK");

        // 4. two riders accept the same order at the same moment (an offer sent to several riders)
        World b = new World(new NearestRider());
        List<Order> bs = new ArrayList<>();
        for (int i = 0; i < 500; i++) { Order o = b.order("f" + i); b.fire(o, Event.ACCEPT, Actor.RESTAURANT, "spice", 0); bs.add(o); }
        AtomicInteger wins = new AtomicInteger();
        jobs = new ArrayList<>();
        for (int k = 0; k < 4; k++) {
            String rider = "rider" + k;
            jobs.add(() -> { for (Order o : bs) if (b.svc.attachRider(o.id, rider, 1)) wins.incrementAndGet(); });
        }
        assert runAll(jobs, 60);
        assert wins.get() == bs.size() && bs.stream().allMatch(o -> o.riderId() != null);
        System.out.println("threads: 4 riders accept each of 500 orders at once: exactly one rider per order: OK");

        // 5. every event published 4 times at once from 4 threads: each message sent once, the view ends at the newest
        World d = new World(new NearestRider());
        d.dispatcher.addRider(new Rider("ravi", new Location(0.6, 0), 0.2));
        Order o = d.order("gita");
        d.fire(o, Event.ACCEPT, Actor.RESTAURANT, "spice", 0);
        d.dispatcher.respond("ravi", o.id, true, 1);
        for (Event ev : List.of(Event.START_PREPARING, Event.MARK_READY)) d.fire(o, ev, Actor.RESTAURANT, "spice", 2);
        d.fire(o, Event.PICK_UP, Actor.RIDER, "ravi", 3);
        d.fire(o, Event.DELIVER, Actor.RIDER, "ravi", 4);
        int inOrder = d.notifier.outbox.size();
        Notifier nt = new Notifier(d.svc::order);
        TrackingView tv = new TrackingView();
        List<OrderEvent> h = o.history();
        jobs = new ArrayList<>();
        for (int k = 0; k < 4; k++) {
            List<OrderEvent> mine = new ArrayList<>(h);
            Collections.shuffle(mine, new Random(k));
            jobs.add(() -> mine.forEach(e -> { nt.on(e); tv.on(e); }));
        }
        assert runAll(jobs, 20);
        assert Set.copyOf(nt.outbox).size() == nt.outbox.size() && nt.outbox.size() <= inOrder : "a message was sent twice";
        assert lastFor(nt.outbox, "customer:gita").equals("customer:gita <- delivered") && tv.lines.get(o.id).status() == Status.DELIVERED;
        System.out.println("threads: " + h.size() + " events x 4 copies, shuffled, on 4 threads: no message twice, "
                + "the last one says delivered; view shows DELIVERED: OK");
    }

    // ================= the bugs, for comparison =================
    /** Check-then-act on the status with no lock: both read PLACED, both write. The cancel refunds, then the
        accept overwrites CANCELLED with ACCEPTED, so the kitchen cooks an order that was refunded. */
    static String cancelVsAcceptWithoutLock() throws InterruptedException {
        final class Unsafe { volatile Status status = Status.PLACED; volatile long refunded; }
        Unsafe u = new Unsafe();
        CyclicBarrier bothRead = new CyclicBarrier(2);
        CountDownLatch cancelWrote = new CountDownLatch(1);
        Runnable cancel = () -> {
            boolean ok = u.status == Status.PLACED || u.status == Status.ACCEPTED;   // check
            await(bothRead);
            if (ok) { u.status = Status.CANCELLED; u.refunded = 32_000; }           // act
            cancelWrote.countDown();
        };
        Runnable accept = () -> {
            boolean ok = u.status == Status.PLACED;                                  // check
            await(bothRead);
            try { cancelWrote.await(); } catch (InterruptedException e) { return; }
            if (ok) u.status = Status.ACCEPTED;                                      // act, on a stale check
        };
        assert runAll(List.of(cancel, accept), 10);
        return u.status + " with " + rs(u.refunded) + " refunded";
    }

    /** Check-then-act on the rider with no compare-and-set: two orders both see the rider free and both take her. */
    static int riderTakenTwiceWithoutCas() throws InterruptedException {
        final class Unsafe { volatile RiderState state = RiderState.AVAILABLE; final List<String> orders = Collections.synchronizedList(new ArrayList<>()); }
        Unsafe ravi = new Unsafe();
        CyclicBarrier bothRead = new CyclicBarrier(2);
        List<Runnable> two = new ArrayList<>();
        for (String id : List.of("o1", "o2")) {
            two.add(() -> {
                boolean free = ravi.state == RiderState.AVAILABLE;                   // check
                await(bothRead);
                if (free) { ravi.state = RiderState.OFFERED; ravi.orders.add(id); }   // act
            });
        }
        assert runAll(two, 10);
        return ravi.orders.size();
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false;
        assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        flows();
        edgeCases();
        concurrency();
        String s = cancelVsAcceptWithoutLock();
        assert s.equals("ACCEPTED with Rs 320.00 refunded") : s;
        System.out.println("for comparison: cancel and accept with no lock: the order ends " + s + " (cooked and refunded)");
        int taken = riderTakenTwiceWithoutCas();
        assert taken == 2;
        System.out.println("for comparison: rider claimed by check-then-set, no compare-and-set: 1 rider, " + taken + " orders");
        System.out.println("FoodDelivery: OK");
    }
}
