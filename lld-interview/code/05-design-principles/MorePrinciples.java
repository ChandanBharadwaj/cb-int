import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/* Page 05 · Design principles, part two. The same shop checkout as SolidCheckout.java.
   1. DRY: the "free delivery from Rs 499" rule copied in two places, and the copies disagree.
      After: one DeliveryPolicy. Two limits that only look alike stay separate.
   2. Law of Demeter: checkout reaches through order -> customer -> wallet and changes the
      balance itself (ask). After: it tells the order to pay, and the wallet guards its rule.
   3. GRASP: who gets each job in the final design. Order is the information expert for its
      total and the creator of its lines; CheckoutController receives the request; Discount is
      polymorphism; OrderRepository is a pure fabrication; PaymentGateway is an indirection that
      protects the checkout from a changing payment provider.
   Money is a plain long of whole rupees, as in SolidCheckout.java. */
public class MorePrinciples {

    /* ================= 1. DRY ================= */

    /* Before: one piece of knowledge, written twice, and already different (>= vs >). */
    static String cartBanner(long subtotal) {
        return subtotal >= 499 ? "Free delivery!" : "Add Rs " + (499 - subtotal) + " for free delivery";
    }
    static long deliveryFeeBefore(long subtotal) {
        return subtotal > 499 ? 0 : 40;
    }

    /* After: the rule has one home; both callers ask it. */
    static final class DeliveryPolicy {
        static final long FREE_FROM = 499;
        static final long FEE = 40;
        static boolean isFree(long subtotal) { return subtotal >= FREE_FROM; }
        static long fee(long subtotal) { return isFree(subtotal) ? 0 : FEE; }
        static String banner(long subtotal) {
            return isFree(subtotal) ? "Free delivery!" : "Add Rs " + (FREE_FROM - subtotal) + " for free delivery";
        }
    }

    /* Not duplication: two rules that happen to share a number today. Keep them apart. */
    static final int MAX_SKU_LENGTH = 20;       // the warehouse label printer's limit
    static final int MAX_COUPON_LENGTH = 20;    // marketing's choice; may change next month

    /* ================= 2. Law of Demeter ================= */

    /* Before: getters all the way down; the caller does the wallet's job. */
    static final class WalletA {
        private long balance;
        WalletA(long balance) { this.balance = balance; }
        long getBalance() { return balance; }
        void setBalance(long b) { balance = b; }
    }
    static final class CustomerA {
        private final WalletA wallet;
        CustomerA(WalletA wallet) { this.wallet = wallet; }
        WalletA getWallet() { return wallet; }
    }
    static final class OrderA {
        private final CustomerA customer;
        private final long total;
        OrderA(CustomerA customer, long total) { this.customer = customer; this.total = total; }
        CustomerA getCustomer() { return customer; }
        long getTotal() { return total; }
    }
    static void payFromWalletBefore(OrderA order) {
        WalletA w = order.getCustomer().getWallet();                 // a train wreck
        if (w.getBalance() < order.getTotal()) throw new IllegalStateException("not enough balance");
        w.setBalance(w.getBalance() - order.getTotal());            // the rule lives in the caller
    }

    /* After: tell, don't ask. Each object talks only to the object next to it. */
    static final class Wallet {
        private long balance;
        Wallet(long balance) { this.balance = balance; }
        void debit(long rupees) {
            if (rupees > balance) throw new IllegalStateException("not enough balance");
            balance -= rupees;
        }
        long balance() { return balance; }
    }
    static final class Customer {
        private final Wallet wallet;
        Customer(Wallet wallet) { this.wallet = wallet; }
        void pay(long rupees) { wallet.debit(rupees); }
    }
    static final class OrderD {
        private final Customer customer;
        private final long total;
        OrderD(Customer customer, long total) { this.customer = customer; this.total = total; }
        void payFromWallet() { customer.pay(total); }
    }

    /* ================= 3. GRASP in the final design ================= */

    record Product(String sku, long priceRupees) {}

    record OrderLine(Product product, int qty) {
        long amount() { return product.priceRupees() * qty; }
    }

    /* Polymorphism: each kind of discount answers in its own class (from page 05's O section). */
    interface Discount { long apply(Order order, long subtotal); }
    record PercentOff(int percent) implements Discount {
        public long apply(Order order, long subtotal) { return subtotal * (100 - percent) / 100; }
    }
    record NoDiscount() implements Discount {
        public long apply(Order order, long subtotal) { return subtotal; }
    }

    /* Information expert: Order has the lines, so Order works out the total.
       Creator: Order holds its lines, so Order creates them. */
    static final class Order {
        private final String id;
        private final List<OrderLine> lines = new ArrayList<>();
        private Discount discount = new NoDiscount();
        private String paymentRef;
        Order(String id) { this.id = id; }
        void add(Product p, int qty) {
            if (qty <= 0) throw new IllegalArgumentException("qty must be positive");
            lines.add(new OrderLine(p, qty));
        }
        void use(Discount d) { discount = d; }
        long subtotal() { return lines.stream().mapToLong(OrderLine::amount).sum(); }
        long total() { return discount.apply(this, subtotal()); }
        void markPaid(String ref) { paymentRef = ref; }
        boolean paid() { return paymentRef != null; }
        String id() { return id; }
    }

    /* Pure fabrication: no shop has a "repository", but it keeps storage out of Order. */
    interface OrderRepository {
        void save(Order o);
        Optional<Order> find(String id);
    }
    static final class InMemoryOrderRepository implements OrderRepository {
        private final Map<String, Order> byId = new HashMap<>();
        public void save(Order o) { byId.put(o.id(), o); }
        public Optional<Order> find(String id) { return Optional.ofNullable(byId.get(id)); }
    }

    /* Indirection + protected variations: the checkout talks to PaymentGateway, never to the
       provider's own client, whose API it does not control. */
    interface PaymentGateway { String charge(String orderId, long rupees); }

    /* Stands in for a third-party SDK with its own names and units (paise, a request object). */
    static final class AcmePayClient {
        record ChargeRequest(String reference, long amountPaise) {}
        final List<ChargeRequest> sent = new ArrayList<>();
        String createCharge(ChargeRequest r) { sent.add(r); return "acme_" + sent.size(); }
    }
    static final class AcmePayGateway implements PaymentGateway {
        private final AcmePayClient client;
        AcmePayGateway(AcmePayClient client) { this.client = client; }
        public String charge(String orderId, long rupees) {
            return client.createCharge(new AcmePayClient.ChargeRequest(orderId, rupees * 100));
        }
    }

    /* Controller: the first object behind the UI or HTTP layer that receives "place order".
       It holds no business rule; it delegates. */
    static final class CheckoutController {
        private final OrderRepository orders;
        private final PaymentGateway payments;
        CheckoutController(OrderRepository orders, PaymentGateway payments) {
            this.orders = orders;
            this.payments = payments;
        }
        String placeOrder(String orderId) {
            Order o = orders.find(orderId).orElseThrow();
            String ref = payments.charge(o.id(), o.total());
            o.markPaid(ref);
            orders.save(o);
            return ref;
        }
    }

    static boolean throwsOn(Runnable r) {
        try { r.run(); return false; } catch (RuntimeException e) { return true; }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. DRY: at exactly Rs 499 the two copies disagree.
        assert cartBanner(499).equals("Free delivery!");
        assert deliveryFeeBefore(499) == 40;                   // the banner promised free delivery
        assert DeliveryPolicy.banner(499).equals("Free delivery!") && DeliveryPolicy.fee(499) == 0;
        assert DeliveryPolicy.fee(498) == 40 && DeliveryPolicy.banner(450).equals("Add Rs 49 for free delivery");
        assert MAX_SKU_LENGTH == MAX_COUPON_LENGTH;              // equal today, separate knowledge

        // 2. Demeter: both pay; only the "after" keeps the rule in one place.
        WalletA wa = new WalletA(500);
        payFromWalletBefore(new OrderA(new CustomerA(wa), 300));
        assert wa.getBalance() == 200;
        wa.setBalance(-1_000);                                  // and any caller can do this
        assert wa.getBalance() == -1_000;
        Wallet wd = new Wallet(500);
        Customer asha = new Customer(wd);
        new OrderD(asha, 300).payFromWallet();
        assert wd.balance() == 200;
        assert throwsOn(() -> new OrderD(asha, 300).payFromWallet());
        assert wd.balance() == 200;                             // refused, unchanged

        // 3. GRASP: build an order, place it through the controller.
        Order o = new Order("O-1");
        o.add(new Product("tea", 200), 3);
        o.add(new Product("mug", 150), 1);
        assert o.subtotal() == 750 && o.total() == 750;
        o.use(new PercentOff(10));
        assert o.total() == 675;
        assert throwsOn(() -> o.add(new Product("bad", 1), 0));
        InMemoryOrderRepository repo = new InMemoryOrderRepository();
        repo.save(o);
        AcmePayClient acme = new AcmePayClient();
        CheckoutController controller = new CheckoutController(repo, new AcmePayGateway(acme));
        assert controller.placeOrder("O-1").equals("acme_1");
        assert repo.find("O-1").orElseThrow().paid();
        assert acme.sent.get(0).amountPaise() == 67_500;      // the adapter converts rupees to paise
        // a test swaps the provider without touching the controller
        List<String> charged = new ArrayList<>();
        Order o2 = new Order("O-2");
        o2.add(new Product("tea", 200), 1);
        repo.save(o2);
        new CheckoutController(repo, (id, rs) -> { charged.add(id + "=" + rs); return "fake"; }).placeOrder("O-2");
        assert charged.equals(List.of("O-2=200"));

        System.out.println("DRY: at Rs 499 the banner says free, the old fee says 40; one policy fixes it");
        System.out.println("Demeter: wallet guards its balance; overdraft refused");
        System.out.println("GRASP: order total 675, charged 67500 paise through the gateway");
        System.out.println("MorePrinciples: OK");
    }
}
