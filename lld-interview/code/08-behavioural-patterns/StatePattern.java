import java.util.ArrayList;
import java.util.List;

/* Page 08 · Behavioural patterns: state.
   An order is Placed, then Paid, then Shipped, then Delivered; it can be Cancelled only
   before it ships. What pay(), ship() and cancel() do depends on where the order is.
   Before        a status field and an if/switch on it inside every method.
   Enum states   each enum constant overrides the methods it allows (states with no data).
   State objects one class per state; a state can carry its own data (Shipped has a
                 tracking id). The state returns the next state, so the transitions live
                 in the states; the Order only holds the current one.
   Page 10 goes deeper into lifecycles and transition tables.
   main() asserts each claim the page makes. */
public class StatePattern {

    /* ---------------- before: if/switch on a status in every method ---------------- */
    static final class OrderBefore {
        String status = "PLACED";
        void pay() {
            if (status.equals("PLACED")) status = "PAID";
            else throw new IllegalStateException("cannot pay when " + status);
        }
        void ship() {
            if (status.equals("PAID")) status = "SHIPPED";
            else throw new IllegalStateException("cannot ship when " + status);
        }
        void cancel() {
            if (status.equals("PLACED") || status.equals("PAID")) status = "CANCELLED";   // and refund if PAID...
            else throw new IllegalStateException("cannot cancel when " + status);
        }
        // deliver(), return(), and every new state adds a branch to each of these
    }

    /* ---------------- enum states: one constant per state, overriding what it allows ---------------- */
    enum Status {
        PLACED {
            @Override Status pay() { return PAID; }
            @Override Status cancel() { return CANCELLED; }
        },
        PAID {
            @Override Status ship() { return SHIPPED; }
            @Override Status cancel() { return CANCELLED; }      // the refund is the Order's job
        },
        SHIPPED {
            @Override Status deliver() { return DELIVERED; }
        },
        DELIVERED, CANCELLED;

        Status pay()     { throw refuse("pay"); }
        Status ship()    { throw refuse("ship"); }
        Status deliver() { throw refuse("deliver"); }
        Status cancel()  { throw refuse("cancel"); }
        IllegalStateException refuse(String what) { return new IllegalStateException("cannot " + what + " when " + this); }
    }

    /* ---------------- state objects: one class per state ---------------- */
    interface OrderState {
        String name();
        default OrderState pay(Order o)     { throw refuse("pay"); }
        default OrderState ship(Order o, String tracking) { throw refuse("ship"); }
        default OrderState deliver(Order o) { throw refuse("deliver"); }
        default OrderState cancel(Order o)  { throw refuse("cancel"); }
        private IllegalStateException refuse(String what) { return new IllegalStateException("cannot " + what + " when " + name()); }
    }

    static final class Placed implements OrderState {
        public String name() { return "Placed"; }
        public OrderState pay(Order o)    { o.log("charged " + o.total); return new Paid(); }
        public OrderState cancel(Order o) { return new Cancelled(false); }
    }

    static final class Paid implements OrderState {
        public String name() { return "Paid"; }
        public OrderState ship(Order o, String tracking) { return new Shipped(tracking); }
        public OrderState cancel(Order o) { o.log("refunded " + o.total); return new Cancelled(true); }
    }

    static final class Shipped implements OrderState {
        final String tracking;                                // data only this state has
        Shipped(String tracking) { this.tracking = tracking; }
        public String name() { return "Shipped"; }
        public OrderState deliver(Order o) { o.log("delivered " + tracking); return new Delivered(); }
    }

    static final class Delivered implements OrderState { public String name() { return "Delivered"; } }

    record Cancelled(boolean refunded) implements OrderState { public String name() { return "Cancelled"; } }

    /* the context: hands every call to its current state */
    static final class Order {
        final long total;
        private OrderState state = new Placed();
        final List<String> history = new ArrayList<>();
        Order(long total) { this.total = total; }
        void pay()                 { state = state.pay(this); }
        void ship(String tracking) { state = state.ship(this, tracking); }
        void deliver()             { state = state.deliver(this); }
        void cancel()              { state = state.cancel(this); }
        String state()             { return state.name(); }
        void log(String s)         { history.add(s); }
    }

    static boolean refused(Runnable r) {
        try { r.run(); return false; } catch (IllegalStateException e) { return true; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before
        OrderBefore ob = new OrderBefore();
        ob.pay(); ob.ship();
        assert ob.status.equals("SHIPPED") && refused(ob::cancel);

        // enum states
        Status s = Status.PLACED;
        s = s.pay();
        s = s.ship();
        assert s == Status.SHIPPED;
        Status shipped = s;
        assert refused(shipped::cancel) && refused(shipped::pay);
        assert Status.PAID.cancel() == Status.CANCELLED;
        try { Status.DELIVERED.ship(); assert false; }
        catch (IllegalStateException e) { assert e.getMessage().equals("cannot ship when DELIVERED"); }

        // state objects: happy path
        Order o = new Order(49_900);
        o.pay();
        o.ship("TRK-7");
        assert o.state().equals("Shipped") && refused(o::cancel);
        o.deliver();
        assert o.state().equals("Delivered");
        assert o.history.equals(List.of("charged 49900", "delivered TRK-7"));

        // state objects: cancelling a paid order refunds, cancelling a placed one does not
        Order p = new Order(10_000);
        p.pay();
        p.cancel();
        assert p.state().equals("Cancelled") && p.history.contains("refunded 10000");
        Order q = new Order(10_000);
        q.cancel();
        assert q.state().equals("Cancelled") && q.history.isEmpty();
        assert refused(q::pay);
        try { q.pay(); } catch (IllegalStateException e) { assert e.getMessage().equals("cannot pay when Cancelled"); }

        System.out.println("before: if/else on a status string in pay, ship and cancel");
        System.out.println("enum: PLACED -> PAID -> SHIPPED; cancel when SHIPPED is refused");
        System.out.println("objects: Placed -> Paid -> Shipped(TRK-7) -> Delivered; cancel of Paid refunds");
        System.out.println("StatePattern: OK");
    }
}
