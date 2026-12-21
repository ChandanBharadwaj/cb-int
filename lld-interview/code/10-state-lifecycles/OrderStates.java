import java.util.EnumMap;
import java.util.Map;

/* Page 10 · State and lifecycles: two ways to write the same lifecycle, after a new
   state "on hold" was added (a fraud check pauses a paid order).
   A. Enum + transition table. Adding ON_HOLD = one constant, two events, three table rows,
      and one line in every exhaustive switch (the compiler lists them).
   B. Sealed state objects (records). Adding OnHold = one new record, one entry in
      `permits`, one hold() method in Paid, and one case in every pattern switch.
      Each record carries only the data its state has, so "a shipped order has a
      tracking id" is true by construction.
   Also: storing the state in a database column by name, and why not by ordinal. */
public class OrderStates {

    /* ================= A. enum + table ================= */
    enum Status { PLACED, PAID, ON_HOLD, PACKED, SHIPPED, DELIVERED, CANCELLED }
    enum Event { PAY, HOLD, RELEASE, PACK, SHIP, DELIVER, CANCEL }

    static final Map<Status, Map<Event, Status>> TABLE = new EnumMap<>(Status.class);
    static {
        for (Status s : Status.values()) TABLE.put(s, new EnumMap<>(Event.class));
        allow(Status.PLACED, Event.PAY, Status.PAID);
        allow(Status.PLACED, Event.CANCEL, Status.CANCELLED);
        allow(Status.PAID, Event.PACK, Status.PACKED);
        allow(Status.PAID, Event.CANCEL, Status.CANCELLED);
        allow(Status.PAID, Event.HOLD, Status.ON_HOLD);          // new
        allow(Status.ON_HOLD, Event.RELEASE, Status.PAID);       // new
        allow(Status.ON_HOLD, Event.CANCEL, Status.CANCELLED);   // new
        allow(Status.PACKED, Event.SHIP, Status.SHIPPED);
        allow(Status.SHIPPED, Event.DELIVER, Status.DELIVERED);
    }
    static void allow(Status from, Event e, Status to) { TABLE.get(from).put(e, to); }

    static Status transition(Status s, Event e) {
        Status to = TABLE.get(s).get(e);
        if (to == null) throw new IllegalStateException("cannot " + e + " when " + s);
        return to;
    }

    /* no default: when ON_HOLD was added, this switch stopped compiling until it was handled */
    static String label(Status s) {
        return switch (s) {
            case PLACED -> "Waiting for payment";
            case PAID -> "Paid";
            case ON_HOLD -> "Being checked";
            case PACKED -> "Packed";
            case SHIPPED -> "On its way";
            case DELIVERED -> "Delivered";
            case CANCELLED -> "Cancelled";
        };
    }

    /* ================= B. sealed state objects ================= */
    sealed interface OrderState permits Placed, Paid, OnHold, Packed, Shipped, Delivered, Cancelled {
        default OrderState pay(long amount)       { throw refuse("pay"); }
        default OrderState hold(String why)       { throw refuse("hold"); }
        default OrderState release()              { throw refuse("release"); }
        default OrderState pack()                 { throw refuse("pack"); }
        default OrderState ship(String tracking)  { throw refuse("ship"); }
        default OrderState deliver()              { throw refuse("deliver"); }
        default OrderState cancel()               { throw refuse("cancel"); }
        private IllegalStateException refuse(String what) {
            return new IllegalStateException("cannot " + what + " when " + getClass().getSimpleName());
        }
    }
    record Placed() implements OrderState {
        public OrderState pay(long amount) { return new Paid(amount); }
        public OrderState cancel() { return new Cancelled(0); }
    }
    record Paid(long amount) implements OrderState {
        public OrderState pack() { return new Packed(amount); }
        public OrderState cancel() { return new Cancelled(amount); }           // refund in full
        public OrderState hold(String why) { return new OnHold(amount, why); } // new
    }
    record OnHold(long amount, String why) implements OrderState {              // new
        public OrderState release() { return new Paid(amount); }
        public OrderState cancel() { return new Cancelled(amount); }
    }
    record Packed(long amount) implements OrderState {
        public OrderState ship(String tracking) { return new Shipped(amount, tracking); }
    }
    record Shipped(long amount, String tracking) implements OrderState {
        Shipped {                                     // the invariant lives in the type
            if (tracking == null || tracking.isBlank())
                throw new IllegalArgumentException("a shipped order needs a tracking id");
        }
        public OrderState deliver() { return new Delivered(amount, tracking); }
    }
    record Delivered(long amount, String tracking) implements OrderState {}
    record Cancelled(long refunded) implements OrderState {}

    /* a pattern switch over a sealed type: also no default, also checked by the compiler */
    static String label(OrderState s) {
        return switch (s) {
            case Placed p -> "Waiting for payment";
            case Paid p -> "Paid";
            case OnHold h -> "Being checked: " + h.why();
            case Packed p -> "Packed";
            case Shipped sh -> "On its way, tracking " + sh.tracking();
            case Delivered d -> "Delivered";
            case Cancelled c -> c.refunded() > 0 ? "Cancelled and refunded" : "Cancelled";
        };
    }

    /* ================= storing the state in a column ================= */
    record Row(String status, long amount, String tracking, String holdReason) {}

    static Row toRow(OrderState s) {
        return switch (s) {
            case Placed p -> new Row("PLACED", 0, null, null);
            case Paid p -> new Row("PAID", p.amount(), null, null);
            case OnHold h -> new Row("ON_HOLD", h.amount(), null, h.why());
            case Packed p -> new Row("PACKED", p.amount(), null, null);
            case Shipped sh -> new Row("SHIPPED", sh.amount(), sh.tracking(), null);
            case Delivered d -> new Row("DELIVERED", d.amount(), d.tracking(), null);
            case Cancelled c -> new Row("CANCELLED", c.refunded(), null, null);
        };
    }

    static OrderState fromRow(Row r) {
        return switch (r.status()) {
            case "PLACED" -> new Placed();
            case "PAID" -> new Paid(r.amount());
            case "ON_HOLD" -> new OnHold(r.amount(), r.holdReason());
            case "PACKED" -> new Packed(r.amount());
            case "SHIPPED" -> new Shipped(r.amount(), r.tracking());
            case "DELIVERED" -> new Delivered(r.amount(), r.tracking());
            case "CANCELLED" -> new Cancelled(r.amount());
            default -> throw new IllegalArgumentException("unknown status " + r.status());
        };
    }

    static boolean refused(Runnable r) {
        try { r.run(); return false; } catch (IllegalStateException e) { return true; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // A. enum + table
        Status s = Status.PLACED;
        s = transition(s, Event.PAY);
        s = transition(s, Event.HOLD);
        assert s == Status.ON_HOLD && label(s).equals("Being checked");
        final Status held = s;
        assert refused(() -> transition(held, Event.PACK)) : "a held order cannot be packed";
        s = transition(s, Event.RELEASE);
        s = transition(s, Event.PACK);
        assert s == Status.PACKED;
        final Status packed = s;
        assert refused(() -> transition(packed, Event.HOLD)) : "hold only from PAID";

        // B. sealed state objects: same lifecycle, data per state
        OrderState o = new Placed().pay(49_900).hold("card used in two cities");
        assert o instanceof OnHold h && h.why().equals("card used in two cities");
        assert label(o).equals("Being checked: card used in two cities");
        final OrderState onHold = o;
        assert refused(onHold::pack);
        o = o.release().pack().ship("TRK-7");
        assert o instanceof Shipped sh && sh.tracking().equals("TRK-7");
        assert label(o).equals("On its way, tracking TRK-7");
        try { new Placed().pay(1).pack().ship(" "); assert false; }
        catch (IllegalArgumentException e) { assert e.getMessage().contains("tracking id"); }
        assert new Placed().pay(49_900).cancel() instanceof Cancelled c && c.refunded() == 49_900;

        // the column round trip keeps the state and its data
        for (OrderState st : new OrderState[] { new Placed(), new OnHold(100, "check"), new Shipped(100, "TRK-1"), new Cancelled(0) }) {
            assert fromRow(toRow(st)).equals(st) : st;
        }
        Row row = toRow(new OnHold(49_900, "check"));
        assert row.status().equals("ON_HOLD") && row.holdReason().equals("check");

        // why store the name, not the ordinal: ON_HOLD went in after PAID and moved every later number
        int storedBeforeOnHold = 2;                     // meant PACKED when the row was written
        assert Status.values()[storedBeforeOnHold] == Status.ON_HOLD : "ordinal 2 now reads as ON_HOLD";
        assert Status.valueOf("PACKED") == Status.PACKED : "the name still means the same state";

        System.out.println("enum: PLACED -> PAID -> ON_HOLD -> PAID -> PACKED; pack when ON_HOLD refused");
        System.out.println("sealed: OnHold(why) -> Paid -> Packed -> Shipped(TRK-7); blank tracking rejected");
        System.out.println("column: stored by name; ordinal 2 changed meaning when ON_HOLD was added");
        System.out.println("OrderStates: OK");
    }
}
