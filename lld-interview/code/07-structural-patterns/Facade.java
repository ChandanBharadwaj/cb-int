import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/* Page 07 · Structural patterns: facade.
   Placing an order touches four parts of the shop: Inventory, Payments, Shipping and Notifier.
   The steps must run in one order, and when payment fails the reserved stock must be released.
   Before        the web controller and the mobile controller each run the steps; the mobile
                 one forgets to release stock when payment fails, and stock leaks.
   Facade        CheckoutFacade.placeOrder(...) is the one entry point that knows the order of
                 the steps and the clean-up. The subsystem classes are unchanged and still
                 usable directly by code that needs their finer controls.
   main() asserts each claim the page makes. */
public class Facade {

    /* ---------------- the subsystem: four classes, each fine on its own ---------------- */
    static final class Inventory {
        final Map<String, Integer> stock = new HashMap<>(Map.of("tea", 2));

        boolean reserve(String sku, int qty) {
            int have = stock.getOrDefault(sku, 0);
            if (have < qty) return false;
            stock.put(sku, have - qty);
            return true;
        }

        void release(String sku, int qty) { stock.merge(sku, qty, Integer::sum); }
    }

    static final class Payments {
        String charge(String card, long paise) {
            if (card.startsWith("0000")) throw new IllegalStateException("card declined");
            return "pay-" + paise;
        }
    }

    static final class Shipping {
        final List<String> labels = new ArrayList<>();
        String createLabel(String orderId, String address) {
            String label = "LBL-" + orderId;
            labels.add(label + " to " + address);
            return label;
        }
    }

    static final class Notifier {
        final List<String> sent = new ArrayList<>();
        void send(String to, String text) { sent.add(to + ": " + text); }
    }

    /* ---------------- before: every caller runs the steps itself ---------------- */
    static String webCheckout(Inventory inv, Payments pay, Shipping ship, Notifier note,
                              String id, String sku, int qty, String card, String address) {
        if (!inv.reserve(sku, qty)) return "OUT_OF_STOCK";
        try {
            pay.charge(card, qty * 25_000L);
        } catch (IllegalStateException e) {
            inv.release(sku, qty);                            // remembered here...
            return "PAYMENT_FAILED";
        }
        ship.createLabel(id, address);
        note.send(address, "order " + id + " placed");
        return "PLACED";
    }

    static String mobileCheckout(Inventory inv, Payments pay, Shipping ship, Notifier note,
                                 String id, String sku, int qty, String card, String address) {
        if (!inv.reserve(sku, qty)) return "OUT_OF_STOCK";
        try {
            pay.charge(card, qty * 25_000L);
        } catch (IllegalStateException e) {
            return "PAYMENT_FAILED";                          // ...and forgotten here: stock leaks
        }
        ship.createLabel(id, address);
        note.send(address, "order " + id + " placed");
        return "PLACED";
    }

    /* ---------------- facade: one entry point, the steps in one place ---------------- */
    static final class CheckoutFacade {
        private final Inventory inventory;
        private final Payments payments;
        private final Shipping shipping;
        private final Notifier notifier;

        CheckoutFacade(Inventory i, Payments p, Shipping s, Notifier n) {
            inventory = i;
            payments = p;
            shipping = s;
            notifier = n;
        }

        String placeOrder(String id, String sku, int qty, String card, String address) {
            if (!inventory.reserve(sku, qty)) return "OUT_OF_STOCK";
            try {
                payments.charge(card, qty * 25_000L);
            } catch (IllegalStateException e) {
                inventory.release(sku, qty);
                return "PAYMENT_FAILED";
            }
            shipping.createLabel(id, address);
            notifier.send(address, "order " + id + " placed");
            return "PLACED";
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before: the two copies disagree
        Inventory inv = new Inventory();
        Payments pay = new Payments();
        Shipping ship = new Shipping();
        Notifier note = new Notifier();
        assert webCheckout(inv, pay, ship, note, "W-1", "tea", 1, "0000-bad", "asha").equals("PAYMENT_FAILED");
        assert inv.stock.get("tea") == 2;                     // web released the stock
        assert mobileCheckout(inv, pay, ship, note, "M-1", "tea", 1, "0000-bad", "ravi").equals("PAYMENT_FAILED");
        assert inv.stock.get("tea") == 1;                     // mobile did not: one tea is lost
        assert ship.labels.isEmpty() && note.sent.isEmpty();

        // facade: both apps call the same method
        Inventory inv2 = new Inventory();
        Shipping ship2 = new Shipping();
        Notifier note2 = new Notifier();
        CheckoutFacade checkout = new CheckoutFacade(inv2, new Payments(), ship2, note2);
        assert checkout.placeOrder("M-2", "tea", 1, "0000-bad", "ravi").equals("PAYMENT_FAILED");
        assert inv2.stock.get("tea") == 2;                    // released
        assert checkout.placeOrder("W-2", "tea", 2, "4111-ok", "asha").equals("PLACED");
        assert inv2.stock.get("tea") == 0;
        assert ship2.labels.equals(List.of("LBL-W-2 to asha"));
        assert note2.sent.equals(List.of("asha: order W-2 placed"));
        assert checkout.placeOrder("W-3", "tea", 1, "4111-ok", "asha").equals("OUT_OF_STOCK");

        // the subsystem is still there for code that needs a finer control
        inv2.release("tea", 5);                               // a warehouse restock job uses Inventory directly
        assert inv2.stock.get("tea") == 5;

        System.out.println("before: mobile checkout lost one tea when the card was declined");
        System.out.println("facade: declined -> stock released; placed -> label and message sent");
        System.out.println("Facade: OK");
    }
}
