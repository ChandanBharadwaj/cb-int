import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/* Page 05 · Design principles. One small shop checkout, changed requirement by requirement.
   Each SOLID principle has a "before" (the version that hurts) and an "after", and main()
   asserts what each one does.
   S  OrderServiceV0 does pricing, storage and the receipt; CheckoutV1 splits them by reason to change.
   O  PriceCalculator branches on coupon codes; PriceCalculatorV2 takes Discount objects, so a new
      coupon type is a new class.
   L  PaymentMethod promises "refund any part of a charge, all of it comes back". Three subtypes
      break that promise; the fix splits Payment from Refundable and keeps every subtype honest.
   I  OrderRepositoryFat has five methods; the checkout needs one. Role interfaces fix it.
   D  CheckoutV1 creates its own store and mailer; Checkout receives interfaces it owns.
   Money is a plain long of whole rupees to keep the examples short; page 04 shows the Money value
   object you would use in real code. */
public class SolidCheckout {

    record Line(String sku, long unitRupees, int qty) {
        Line {
            if (qty <= 0 || unitRupees < 0) throw new IllegalArgumentException("bad line " + sku);
        }
        long amount() { return unitRupees * qty; }
    }

    record Cart(List<Line> lines) {
        Cart { lines = List.copyOf(lines); }
        long subtotal() { return lines.stream().mapToLong(Line::amount).sum(); }
    }

    /* ================= S: single responsibility ================= */

    /* Before: three jobs, three groups of people who ask for changes. */
    static final class OrderServiceV0 {
        final List<String> rows = new ArrayList<>();     // stands in for the database
        final List<String> outbox = new ArrayList<>();   // stands in for the mail server

        String placeOrder(Cart cart, String coupon, String email) {
            long total = 0;                                          // pricing: marketing's rules
            for (Line l : cart.lines()) total += l.unitRupees() * l.qty();
            if ("SAVE10".equals(coupon)) total = total * 90 / 100;
            else if ("FLAT50".equals(coupon)) total = Math.max(0, total - 50);
            String id = "O-" + (rows.size() + 1);                    // storage: the ops team's format
            rows.add(id + ";" + email + ";" + total);
            outbox.add(email + " | Order " + id + ": Rs " + total);  // receipt: support's wording
            return id;
        }
    }

    /* After: one class per reason to change, and a thin class that runs the use case. */
    static final class PriceCalculator {
        long total(Cart cart, String coupon) {
            long subtotal = cart.subtotal();
            if ("SAVE10".equals(coupon)) return subtotal * 90 / 100;
            if ("FLAT50".equals(coupon)) return Math.max(0, subtotal - 50);
            return subtotal;
        }
    }

    static final class OrderStore {
        final List<String> rows = new ArrayList<>();
        String save(String email, long total) {
            String id = "O-" + (rows.size() + 1);
            rows.add(id + ";" + email + ";" + total);
            return id;
        }
    }

    static final class ReceiptMailer {
        final List<String> outbox = new ArrayList<>();
        void send(String email, String orderId, long total) {
            outbox.add(email + " | Order " + orderId + ": Rs " + total);
        }
    }

    static final class CheckoutV1 {
        private final PriceCalculator prices = new PriceCalculator();
        final OrderStore store = new OrderStore();          // D, later: created here, fixed for ever
        final ReceiptMailer mailer = new ReceiptMailer();

        String placeOrder(Cart cart, String coupon, String email) {
            long total = prices.total(cart, coupon);
            String id = store.save(email, total);
            mailer.send(email, id, total);
            return id;
        }
    }

    /* ================= O: open/closed ================= */

    /* Contract: returns the new total, from 0 up to subtotal. */
    interface Discount {
        long apply(Cart cart, long subtotal);
    }

    record PercentOff(int percent) implements Discount {
        public long apply(Cart cart, long subtotal) { return subtotal * (100 - percent) / 100; }
    }

    record FlatOff(long rupees) implements Discount {
        public long apply(Cart cart, long subtotal) { return Math.max(0, subtotal - rupees); }
    }

    /* Added later, as a new class: every third unit of a line is free. Nothing above changed. */
    record BuyTwoGetOne() implements Discount {
        public long apply(Cart cart, long subtotal) {
            long free = 0;
            for (Line l : cart.lines()) free += (l.qty() / 3) * l.unitRupees();
            return subtotal - free;
        }
    }

    static final class PriceCalculatorV2 {
        private final Map<String, Discount> byCode;
        PriceCalculatorV2(Map<String, Discount> byCode) { this.byCode = Map.copyOf(byCode); }

        long total(Cart cart, String coupon) {
            long subtotal = cart.subtotal();
            Discount d = byCode.get(coupon);
            return d == null ? subtotal : d.apply(cart, subtotal);
        }
    }

    /* ================= L: Liskov substitution ================= */

    /* Before. The contract every caller relies on:
       refund: pre  1 <= rupees <= what is left of the charge (partial refunds allowed)
               post exactly rupees go back to the customer, and it returns rupees */
    interface PaymentMethod {
        String charge(long rupees);
        long refund(String chargeId, long rupees);
    }

    static class CardPayment implements PaymentMethod {
        final Map<String, Long> left = new HashMap<>();
        public String charge(long rupees) {
            String id = "ch-" + (left.size() + 1);
            left.put(id, rupees);
            return id;
        }
        public long refund(String chargeId, long rupees) {
            long rest = left.getOrDefault(chargeId, 0L);
            if (rupees < 1 || rupees > rest) throw new IllegalArgumentException("refund out of range");
            left.put(chargeId, rest - rupees);
            return rupees;
        }
    }

    /* Breaks it by throwing: a call the base type allows is refused. */
    static final class CashOnDelivery implements PaymentMethod {
        public String charge(long rupees) { return "cod-1"; }
        public long refund(String chargeId, long rupees) {
            throw new UnsupportedOperationException("cash cannot be refunded online");
        }
    }

    /* Breaks it by a stronger precondition: only the full amount. */
    static final class GiftCardPayment extends CardPayment {
        @Override public long refund(String chargeId, long rupees) {
            if (rupees != left.getOrDefault(chargeId, 0L))
                throw new IllegalArgumentException("gift cards refund the full amount only");
            return super.refund(chargeId, rupees);
        }
    }

    /* Breaks it by a weaker postcondition: keeps a fee, so less than asked comes back. */
    static final class WalletPayment extends CardPayment {
        @Override public long refund(String chargeId, long rupees) {
            super.refund(chargeId, rupees);
            return Math.max(0, rupees - 10);                 // a Rs 10 fee the caller never asked for
        }
    }

    /* A caller written against the contract. It refunds one returned item. */
    static final class ReturnsDesk {
        long refundItem(PaymentMethod p, String chargeId, long itemRupees) {
            return p.refund(chargeId, itemRupees);
        }
    }

    /* After: the type only promises what every subtype can keep. */
    interface Payment {
        String charge(long rupees);
    }

    /* pre: 1 <= rupees <= what is left; post: exactly rupees go back. */
    interface Refundable extends Payment {
        long refund(String chargeId, long rupees);
    }

    static final class Card implements Refundable {
        private final Map<String, Long> left = new HashMap<>();
        public String charge(long rupees) {
            String id = "ch-" + (left.size() + 1);
            left.put(id, rupees);
            return id;
        }
        public long refund(String chargeId, long rupees) {
            long rest = left.getOrDefault(chargeId, 0L);
            if (rupees < 1 || rupees > rest) throw new IllegalArgumentException("refund out of range");
            left.put(chargeId, rest - rupees);
            return rupees;
        }
    }

    /* Cash is a Payment only: there is no refund method to throw from. */
    static final class Cash implements Payment {
        public String charge(long rupees) { return "cod-1"; }
    }

    /* A partial refund goes back onto the card as balance: the base precondition is kept. */
    static final class GiftCard implements Refundable {
        long balance;
        private final Map<String, Long> left = new HashMap<>();
        GiftCard(long balance) { this.balance = balance; }
        public String charge(long rupees) {
            if (rupees > balance) throw new IllegalStateException("not enough on the card");
            balance -= rupees;
            String id = "gc-" + (left.size() + 1);
            left.put(id, rupees);
            return id;
        }
        public long refund(String chargeId, long rupees) {
            long rest = left.getOrDefault(chargeId, 0L);
            if (rupees < 1 || rupees > rest) throw new IllegalArgumentException("refund out of range");
            left.put(chargeId, rest - rupees);
            balance += rupees;
            return rupees;
        }
    }

    static final class ReturnsDeskV2 {
        long refundItem(Refundable p, String chargeId, long itemRupees) {   // Cash does not compile here
            return p.refund(chargeId, itemRupees);
        }
    }

    /* ================= I: interface segregation ================= */

    record OrderRow(String id, String email, long total, LocalDate day) {}

    /* Before: one wide interface. Checkout uses save; reports use two; a cleanup job uses one. */
    interface OrderRepositoryFat {
        String save(String email, long total);
        Optional<OrderRow> find(String orderId);
        List<OrderRow> byCustomer(String email);
        long salesFor(YearMonth month);
        int purgeBefore(LocalDate day);
    }

    /* A test fake for the checkout must still write all five. */
    static final class FakeOrdersFat implements OrderRepositoryFat {
        final List<String> saved = new ArrayList<>();
        public String save(String email, long total) { saved.add(email); return "O-" + saved.size(); }
        public Optional<OrderRow> find(String orderId) { throw new UnsupportedOperationException(); }
        public List<OrderRow> byCustomer(String email) { throw new UnsupportedOperationException(); }
        public long salesFor(YearMonth month) { throw new UnsupportedOperationException(); }
        public int purgeBefore(LocalDate day) { throw new UnsupportedOperationException(); }
    }

    /* After: one interface per kind of client. */
    interface OrderWriter {
        String save(String email, long total);
    }

    interface OrderReader {
        Optional<OrderRow> find(String orderId);
        List<OrderRow> byCustomer(String email);
    }

    interface OrderAdmin {
        long salesFor(YearMonth month);
        int purgeBefore(LocalDate day);
    }

    /* The real store still implements all three; each client sees only its slice. */
    static final class InMemoryOrders implements OrderWriter, OrderReader, OrderAdmin {
        private final List<OrderRow> rows = new ArrayList<>();
        LocalDate today = LocalDate.of(2026, 3, 1);
        public String save(String email, long total) {
            String id = "O-" + (rows.size() + 1);
            rows.add(new OrderRow(id, email, total, today));
            return id;
        }
        public Optional<OrderRow> find(String orderId) {
            return rows.stream().filter(r -> r.id().equals(orderId)).findFirst();
        }
        public List<OrderRow> byCustomer(String email) {
            return rows.stream().filter(r -> r.email().equals(email)).toList();
        }
        public long salesFor(YearMonth month) {
            return rows.stream().filter(r -> YearMonth.from(r.day()).equals(month)).mapToLong(OrderRow::total).sum();
        }
        public int purgeBefore(LocalDate day) {
            int before = rows.size();
            rows.removeIf(r -> r.day().isBefore(day));
            return before - rows.size();
        }
    }

    /* ================= D: dependency inversion ================= */

    /* Owned by the checkout: it says what the checkout needs, in its own words. */
    interface ReceiptSender {
        void send(String email, String orderId, long total);
    }

    static final class EmailReceipts implements ReceiptSender {
        final List<String> outbox = new ArrayList<>();
        public void send(String email, String orderId, long total) {
            outbox.add(email + " | Order " + orderId + ": Rs " + total);
        }
    }

    static final class SmsReceipts implements ReceiptSender {
        final List<String> texts = new ArrayList<>();
        public void send(String phone, String orderId, long total) {
            texts.add(phone + ": order " + orderId + " placed, Rs " + total);
        }
    }

    /* The final checkout: depends only on abstractions it owns, handed in from outside. */
    static final class Checkout {
        private final PriceCalculatorV2 prices;
        private final OrderWriter orders;
        private final ReceiptSender receipts;

        Checkout(PriceCalculatorV2 prices, OrderWriter orders, ReceiptSender receipts) {
            this.prices = prices;
            this.orders = orders;
            this.receipts = receipts;
        }

        String placeOrder(Cart cart, String coupon, String contact) {
            long total = prices.total(cart, coupon);
            String id = orders.save(contact, total);
            receipts.send(contact, id, total);
            return id;
        }
    }

    /* Injection without inversion: handed in, but still the concrete classes. */
    static final class CheckoutInjectedConcrete {
        private final OrderStore store;
        private final ReceiptMailer mailer;
        CheckoutInjectedConcrete(OrderStore store, ReceiptMailer mailer) { this.store = store; this.mailer = mailer; }
        String placeOrder(long total, String email) {
            String id = store.save(email, total);
            mailer.send(email, id, total);
            return id;
        }
    }

    static boolean throwsOn(Runnable r) {
        try { r.run(); return false; } catch (RuntimeException e) { return true; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Cart cart = new Cart(List.of(new Line("tea", 200, 3), new Line("mug", 150, 1)));   // 750
        assert cart.subtotal() == 750;

        // S: the split version gives the same results as the one big class.
        OrderServiceV0 v0 = new OrderServiceV0();
        CheckoutV1 v1 = new CheckoutV1();
        assert v0.placeOrder(cart, "SAVE10", "asha@x.in").equals(v1.placeOrder(cart, "SAVE10", "asha@x.in"));
        assert v0.rows.equals(v1.store.rows) && v0.outbox.equals(v1.mailer.outbox);
        assert v1.mailer.outbox.get(0).equals("asha@x.in | Order O-1: Rs 675");
        // and a receipt can now be tested on its own, with no pricing and no storage
        ReceiptMailer alone = new ReceiptMailer();
        alone.send("a@x.in", "O-7", 99);
        assert alone.outbox.get(0).equals("a@x.in | Order O-7: Rs 99");

        // O: the same answers, and a new coupon type is one new class plus one map entry.
        PriceCalculator old = new PriceCalculator();
        PriceCalculatorV2 prices = new PriceCalculatorV2(Map.of(
                "SAVE10", new PercentOff(10), "FLAT50", new FlatOff(50), "B2G1", new BuyTwoGetOne()));
        for (String code : new String[] {"SAVE10", "FLAT50", "NONE"})
            assert old.total(cart, code) == prices.total(cart, code) : code;
        assert prices.total(cart, "B2G1") == 550;          // one tea free
        assert old.total(cart, "B2G1") == 750;              // the old class knows nothing of it

        // L: a caller written for the contract, given each subtype.
        ReturnsDesk desk = new ReturnsDesk();
        CardPayment card = new CardPayment();
        String c1 = card.charge(500);
        assert desk.refundItem(card, c1, 200) == 200;       // keeps the contract
        CashOnDelivery cod = new CashOnDelivery();
        assert throwsOn(() -> desk.refundItem(cod, cod.charge(500), 200));       // throws
        GiftCardPayment gift = new GiftCardPayment();
        String g1 = gift.charge(500);
        assert throwsOn(() -> desk.refundItem(gift, g1, 200));                   // stronger precondition
        WalletPayment wallet = new WalletPayment();
        String w1 = wallet.charge(500);
        assert desk.refundItem(wallet, w1, 200) == 190;                          // weaker postcondition
        // after the fix
        ReturnsDeskV2 desk2 = new ReturnsDeskV2();
        Card card2 = new Card();
        assert desk2.refundItem(card2, card2.charge(500), 200) == 200;
        GiftCard gc = new GiftCard(1000);
        String gcId = gc.charge(500);
        assert desk2.refundItem(gc, gcId, 200) == 200 && gc.balance == 700;    // partial refund works
        Payment cash = new Cash();
        assert !(cash instanceof Refundable);               // desk2.refundItem(cash, ...) does not compile
        assert cash.charge(300).equals("cod-1");

        // I: the checkout's fake is one line; the real store serves every client.
        FakeOrdersFat fat = new FakeOrdersFat();
        assert fat.save("a@x.in", 10).equals("O-1");
        assert throwsOn(() -> fat.salesFor(YearMonth.of(2026, 3)));   // four stubs that only throw
        List<String> saved = new ArrayList<>();
        OrderWriter fake = (email, total) -> { saved.add(email); return "O-" + saved.size(); };
        assert fake.save("b@x.in", 20).equals("O-1") && saved.equals(List.of("b@x.in"));
        InMemoryOrders store = new InMemoryOrders();
        OrderWriter w = store;
        OrderReader r = store;
        OrderAdmin a = store;
        w.save("asha@x.in", 675);
        w.save("ravi@x.in", 300);
        assert r.byCustomer("asha@x.in").size() == 1 && r.find("O-2").orElseThrow().total() == 300;
        assert a.salesFor(YearMonth.of(2026, 3)) == 975;
        assert a.purgeBefore(LocalDate.of(2026, 3, 1)) == 0 && a.purgeBefore(LocalDate.of(2026, 4, 1)) == 2;

        // D: the same Checkout, wired three ways, with no edit to Checkout.
        InMemoryOrders orders = new InMemoryOrders();
        EmailReceipts email = new EmailReceipts();
        Checkout shop = new Checkout(prices, orders, email);                      // production wiring
        assert shop.placeOrder(cart, "SAVE10", "asha@x.in").equals("O-1");
        assert email.outbox.get(0).equals("asha@x.in | Order O-1: Rs 675");
        SmsReceipts sms = new SmsReceipts();
        new Checkout(prices, orders, sms).placeOrder(cart, "B2G1", "98450 00000");  // SMS receipts
        assert sms.texts.get(0).equals("98450 00000: order O-2 placed, Rs 550");
        List<String> seen = new ArrayList<>();
        Checkout test = new Checkout(prices, (e, t) -> "O-T", (to, id, t) -> seen.add(id + "=" + t));
        assert test.placeOrder(cart, "FLAT50", "x").equals("O-T") && seen.equals(List.of("O-T=700"));
        // injected but concrete: you can pass objects in, yet cannot pass anything else in
        CheckoutInjectedConcrete ic = new CheckoutInjectedConcrete(new OrderStore(), new ReceiptMailer());
        assert ic.placeOrder(100, "z@x.in").equals("O-1");

        System.out.println("S: same result after the split; receipt testable alone");
        System.out.println("O: B2G1 added as one class, total 550");
        System.out.println("L: card 200 back; cash throws; gift card refuses part; wallet gives 190");
        System.out.println("I: checkout fake is one lambda; store serves 3 role interfaces");
        System.out.println("D: one Checkout wired for email, SMS and a test");
        System.out.println("SolidCheckout: OK");
    }
}
