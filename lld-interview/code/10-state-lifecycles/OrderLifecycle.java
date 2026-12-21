import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/* Page 10 · State and lifecycles: an order's lifecycle driven by one transition table.
   Placed -> Paid -> Packed -> Shipped -> Delivered, with two side branches:
   cancel (from Placed or Paid; a paid order is refunded) and return (Delivered -> Refunded,
   only within 7 days).
   - TABLE           (state, event) -> next state. The single source of truth.
   - GUARDS          extra conditions an allowed move must pass (amount, tracking id, window).
   - handle(cmd)     checks the table and the guard; returns Moved or Refused (a result).
   - fire(cmd)       the same, but throws IllegalTransitionException (an exception).
   - apply(t)        changes the fields for one accepted transition; no checks (used by replay).
   - history         the audit trail: who, when, from, to, event, why. Append-only.
   - replay(...)     rebuilds an order from its history (event sourcing in brief).
   - checkInvariants rules tied to states, checked after every move.
   main() tests every (state, event) pair against a hand-written expected grid,
   every guard, the invariants, the audit trail and the replay. */
public class OrderLifecycle {

    enum Status { PLACED, PAID, PACKED, SHIPPED, DELIVERED, CANCELLED, REFUNDED }
    enum Event { PAY, PACK, SHIP, DELIVER, CANCEL, RETURN }

    /* ---------------- the transition table ---------------- */
    static final Map<Status, Map<Event, Status>> TABLE = new EnumMap<>(Status.class);
    static {
        for (Status s : Status.values()) TABLE.put(s, new EnumMap<>(Event.class));
        allow(Status.PLACED,    Event.PAY,     Status.PAID);
        allow(Status.PLACED,    Event.CANCEL,  Status.CANCELLED);
        allow(Status.PAID,      Event.PACK,    Status.PACKED);
        allow(Status.PAID,      Event.CANCEL,  Status.CANCELLED);
        allow(Status.PACKED,    Event.SHIP,    Status.SHIPPED);
        allow(Status.SHIPPED,   Event.DELIVER, Status.DELIVERED);
        allow(Status.DELIVERED, Event.RETURN,  Status.REFUNDED);
    }
    static void allow(Status from, Event e, Status to) { TABLE.get(from).put(e, to); }
    static boolean isFinal(Status s) { return TABLE.get(s).isEmpty(); }

    /* a command: what someone asks for, with the data the event needs */
    record Cmd(Event event, String actor, long amount, String tracking, String reason) {
        static Cmd of(Event e, String actor) { return new Cmd(e, actor, 0, null, null); }
        static Cmd pay(String actor, long amount) { return new Cmd(Event.PAY, actor, amount, null, null); }
        static Cmd ship(String actor, String tracking) { return new Cmd(Event.SHIP, actor, 0, tracking, null); }
        static Cmd cancel(String actor, String reason) { return new Cmd(Event.CANCEL, actor, 0, null, reason); }
    }

    /* one accepted transition: the audit row and the stored event */
    record Transition(int seq, Instant at, String actor, Status from, Status to,
                      Event event, long amount, String tracking, String reason) {}

    /* the answer to a command: a sealed result instead of an exception */
    sealed interface Result permits Moved, Refused {}
    record Moved(Status from, Status to) implements Result {}
    record Refused(Status state, Event event, String reason) implements Result {}

    static final class IllegalTransitionException extends RuntimeException {
        final Refused refused;
        IllegalTransitionException(Refused r) { super(r.reason()); refused = r; }
    }

    /* a guard returns null when the move may go ahead, else the reason it may not */
    interface Guard { String check(Order o, Cmd c); }
    static final Duration RETURN_WINDOW = Duration.ofDays(7);
    static final Map<Event, Guard> GUARDS = Map.of(
        Event.PAY, (o, c) -> c.amount() == o.total ? null
                : "amount " + c.amount() + " does not match total " + o.total,
        Event.SHIP, (o, c) -> c.tracking() != null && !c.tracking().isBlank() ? null
                : "a shipped order needs a tracking id",
        Event.RETURN, (o, c) -> Duration.between(o.deliveredAt, o.clock.instant())
                .compareTo(RETURN_WINDOW) <= 0 ? null : "the 7-day return window has closed");

    /* ---------------- the order ---------------- */
    static final class Order {
        final String id;
        final long total;                       // paise
        final Clock clock;
        Status status = Status.PLACED;
        long paid, refunded;
        String tracking;
        Instant deliveredAt;
        final List<Transition> history = new ArrayList<>();

        Order(String id, long total, Clock clock) { this.id = id; this.total = total; this.clock = clock; }

        Result handle(Cmd c) {
            Status to = TABLE.get(status).get(c.event());
            if (to == null) return new Refused(status, c.event(), "cannot " + c.event() + " when " + status);
            Guard g = GUARDS.get(c.event());
            String why = g == null ? null : g.check(this, c);
            if (why != null) return new Refused(status, c.event(), why);
            Transition t = new Transition(history.size() + 1, clock.instant(), c.actor(), status, to,
                    c.event(), c.amount(), c.tracking(), c.reason());
            Status from = status;
            apply(t);
            history.add(t);                     // same transaction as the status, in a database
            checkInvariants();
            return new Moved(from, to);
        }

        void fire(Cmd c) {
            if (handle(c) instanceof Refused r) throw new IllegalTransitionException(r);
        }

        /* the actions: field changes for one accepted transition. No checks: it already happened. */
        void apply(Transition t) {
            switch (t.event()) {
                case PAY -> paid = t.amount();
                case SHIP -> tracking = t.tracking();
                case DELIVER -> deliveredAt = t.at();
                case CANCEL -> refunded = paid;            // a paid order gets its money back
                case RETURN -> refunded = paid;
                case PACK -> { }
            }
            status = t.to();
        }

        /* rules that must hold in each state */
        void checkInvariants() {
            boolean wasPaid = status != Status.PLACED && status != Status.CANCELLED;
            if (wasPaid && paid != total) broken("a " + status + " order is paid in full");
            boolean leftWarehouse = status == Status.SHIPPED || status == Status.DELIVERED || status == Status.REFUNDED;
            if (leftWarehouse && tracking == null) broken("a " + status + " order has a tracking id");
            if (status == Status.DELIVERED && deliveredAt == null) broken("a delivered order has a delivery time");
            if (refunded > paid) broken("never refund more than was paid");
            if ((status == Status.REFUNDED || status == Status.CANCELLED) && refunded != paid) broken("a closed order owes nothing");
        }
        private static void broken(String rule) { throw new IllegalStateException("invariant broken: " + rule); }

        /* event sourcing: the current state is a fold over the history */
        static Order replay(String id, long total, Clock clock, List<Transition> history) {
            Order o = new Order(id, total, clock);
            for (Transition t : history) { o.apply(t); o.history.add(t); }
            return o;
        }
    }

    /* a clock a test can move forward */
    static final class TestClock extends Clock {
        private Instant now;
        TestClock(Instant start) { now = start; }
        void advance(Duration d) { now = now.plus(d); }
        @Override public Instant instant() { return now; }
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
    }

    /* ---------------- test helpers ---------------- */
    static final long TOTAL = 49_900;                    // ₹499
    static Cmd validCmd(Event e) {
        return switch (e) {
            case PAY -> Cmd.pay("asha", TOTAL);
            case SHIP -> Cmd.ship("warehouse", "TRK-7");
            case CANCEL -> Cmd.cancel("asha", "changed my mind");
            case PACK -> Cmd.of(e, "warehouse");
            case DELIVER -> Cmd.of(e, "courier");
            case RETURN -> Cmd.of(e, "asha");
        };
    }
    static final Map<Status, List<Event>> PATH = Map.of(
        Status.PLACED, List.of(),
        Status.PAID, List.of(Event.PAY),
        Status.PACKED, List.of(Event.PAY, Event.PACK),
        Status.SHIPPED, List.of(Event.PAY, Event.PACK, Event.SHIP),
        Status.DELIVERED, List.of(Event.PAY, Event.PACK, Event.SHIP, Event.DELIVER),
        Status.CANCELLED, List.of(Event.CANCEL),
        Status.REFUNDED, List.of(Event.PAY, Event.PACK, Event.SHIP, Event.DELIVER, Event.RETURN));
    static Order orderIn(Status s, Clock clock) {
        Order o = new Order("O-1", TOTAL, clock);
        for (Event e : PATH.get(s)) o.fire(validCmd(e));
        assert o.status == s;
        return o;
    }

    /* the spec, written out by hand: row = state, column = event in Event order, '-' = refused */
    static final String[] EXPECTED = {
        //          PAY   PACK    SHIP     DELIVER    CANCEL     RETURN
        "PLACED     PAID  -       -        -          CANCELLED  -",
        "PAID       -     PACKED  -        -          CANCELLED  -",
        "PACKED     -     -       SHIPPED  -          -          -",
        "SHIPPED    -     -       -        DELIVERED  -          -",
        "DELIVERED  -     -       -        -          -          REFUNDED",
        "CANCELLED  -     -       -        -          -          -",
        "REFUNDED   -     -       -        -          -          -",
    };

    static boolean throwsIllegalState(Runnable r) {
        try { r.run(); return false; } catch (IllegalStateException e) { return true; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        TestClock clock = new TestClock(Instant.parse("2026-03-02T10:00:00Z"));

        // 1. every (state, event) pair: 7 x 6 = 42, compared with the hand-written grid
        int allowed = 0, refused = 0;
        for (String row : EXPECTED) {
            String[] cell = row.trim().split("\\s+");
            Status s = Status.valueOf(cell[0]);
            for (Event e : Event.values()) {
                String want = cell[1 + e.ordinal()];
                Order o = orderIn(s, clock);
                int before = o.history.size();
                Result r = o.handle(validCmd(e));
                if (want.equals("-")) {
                    assert r instanceof Refused : s + " + " + e + " must be refused";
                    assert o.status == s && o.history.size() == before : "a refusal changes nothing";
                    refused++;
                } else {
                    assert r instanceof Moved m && m.to() == Status.valueOf(want) : s + " + " + e + " -> " + want;
                    assert o.history.size() == before + 1 : "every move is audited";
                    allowed++;
                }
            }
        }
        assert allowed == 7 && refused == 35;
        assert isFinal(Status.CANCELLED) && isFinal(Status.REFUNDED) && !isFinal(Status.DELIVERED);

        // 2. guards: same state, same event, refused for a reason other than the table
        Order g = new Order("O-2", TOTAL, clock);
        assert g.handle(Cmd.pay("asha", 40_000)) instanceof Refused r1
                && r1.reason().equals("amount 40000 does not match total 49900");
        g.fire(Cmd.pay("asha", TOTAL));
        g.fire(Cmd.of(Event.PACK, "warehouse"));
        assert g.handle(Cmd.ship("warehouse", "")) instanceof Refused r2
                && r2.reason().equals("a shipped order needs a tracking id");
        g.fire(Cmd.ship("warehouse", "TRK-9"));
        g.fire(Cmd.of(Event.DELIVER, "courier"));
        clock.advance(Duration.ofDays(8));
        assert g.handle(Cmd.of(Event.RETURN, "asha")) instanceof Refused r3
                && r3.reason().equals("the 7-day return window has closed");
        Order w = orderIn(Status.DELIVERED, clock);
        clock.advance(Duration.ofDays(7));
        assert w.handle(Cmd.of(Event.RETURN, "asha")) instanceof Moved : "day 7 is still inside the window";

        // 3. exception style: the same refusal, thrown
        Order x = orderIn(Status.PACKED, clock);
        try { x.fire(Cmd.cancel("asha", "too slow")); assert false; }
        catch (IllegalTransitionException e) {
            assert e.getMessage().equals("cannot CANCEL when PACKED") && e.refused.state() == Status.PACKED;
        }

        // 4. actions: cancelling a paid order refunds it; cancelling a placed one has nothing to refund
        Order c1 = orderIn(Status.PAID, clock);
        c1.fire(Cmd.cancel("asha", "found it cheaper"));
        assert c1.refunded == TOTAL;
        Order c2 = orderIn(Status.PLACED, clock);
        c2.fire(Cmd.cancel("asha", null));
        assert c2.refunded == 0 && c2.paid == 0;

        // 5. invariants: code that sets the status directly (a bad UPDATE) is caught
        Order bad = orderIn(Status.PACKED, clock);
        bad.status = Status.SHIPPED;                       // skipped ship(): no tracking id
        assert throwsIllegalState(bad::checkInvariants);

        // 6. the audit trail: who, when, from, to, why
        clock.advance(Duration.ofHours(1));
        Order a = new Order("O-3", TOTAL, clock);
        a.fire(Cmd.pay("asha", TOTAL));
        clock.advance(Duration.ofMinutes(30));
        a.fire(Cmd.cancel("asha", "ordered twice by mistake"));
        Transition last = a.history.get(1);
        assert a.history.size() == 2 && last.seq() == 2 && last.actor().equals("asha");
        assert last.from() == Status.PAID && last.to() == Status.CANCELLED;
        assert last.reason().equals("ordered twice by mistake");
        assert Duration.between(a.history.get(0).at(), last.at()).toMinutes() == 30;

        // 7. replay: the history alone rebuilds the same order
        Order full = orderIn(Status.REFUNDED, clock);
        Order back = Order.replay(full.id, full.total, clock, full.history);
        assert back.status == Status.REFUNDED && back.paid == TOTAL && back.refunded == TOTAL;
        assert back.tracking.equals("TRK-7") && back.deliveredAt.equals(full.deliveredAt);
        back.checkInvariants();
        Order half = Order.replay(full.id, full.total, clock, full.history.subList(0, 3));
        assert half.status == Status.SHIPPED : "replaying a prefix gives the state at that time";

        System.out.println("pairs: 42 tried, 7 allowed, 35 refused, refusals change nothing");
        System.out.println("guards: wrong amount, missing tracking id, return after 8 days refused");
        System.out.println("audit: PAID -> CANCELLED by asha, 30 min after paying");
        System.out.println("replay: 5 transitions rebuild REFUNDED; 3 rebuild SHIPPED");
        System.out.println("OrderLifecycle: OK");
    }
}
