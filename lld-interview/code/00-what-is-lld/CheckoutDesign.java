import java.util.List;

/* Page 00 · What LLD is (#solves).
   The same checkout written twice:
   1. TangledCheckout: every method branches on a payment-type string.
      Adding UPI means editing every one of those branches.
   2. A small design: one PaymentMethod interface, one class per method.
      Adding UPI means writing one new class; Checkout does not change.
   Amounts are in paise (1 rupee = 100 paise), so long arithmetic is exact. */
public class CheckoutDesign {

    /* ---------- 1. Tangled: if/else on a type string, repeated ---------- */
    static final class TangledCheckout {
        static long charge(String type, long amount) {
            if (type.equals("CARD")) return amount + amount * 2 / 100; // 2% card fee
            else if (type.equals("WALLET")) return amount;
            else throw new IllegalArgumentException("unknown type " + type);
        }
        static String receiptLine(String type) {
            if (type.equals("CARD")) return "Paid by card";
            else if (type.equals("WALLET")) return "Paid from wallet";
            else throw new IllegalArgumentException("unknown type " + type);
        }
        static boolean refundable(String type) {
            if (type.equals("CARD")) return true;
            else if (type.equals("WALLET")) return true;
            else throw new IllegalArgumentException("unknown type " + type);
        }
    }

    /* ---------- 2. Designed: one interface, one class per payment method ---------- */
    interface PaymentMethod {
        long charge(long amount);
        String receiptLine();
        boolean refundable();
    }

    record Card() implements PaymentMethod {
        public long charge(long amount) { return amount + amount * 2 / 100; }
        public String receiptLine() { return "Paid by card"; }
        public boolean refundable() { return true; }
    }

    record Wallet() implements PaymentMethod {
        public long charge(long amount) { return amount; }
        public String receiptLine() { return "Paid from wallet"; }
        public boolean refundable() { return true; }
    }

    // The new requirement: one new class. Nothing above this line changed.
    record Upi(String handle) implements PaymentMethod {
        public long charge(long amount) { return amount; }
        public String receiptLine() { return "Paid by UPI (" + handle + ")"; }
        public boolean refundable() { return true; }
    }

    static final class Checkout {
        long pay(PaymentMethod method, long amount) {
            if (amount <= 0) throw new IllegalArgumentException("amount must be positive");
            return method.charge(amount);
        }
        String receipt(PaymentMethod method, long amount) {
            return method.receiptLine() + ": " + pay(method, amount);
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The tangled version works for the two types it knows...
        assert TangledCheckout.charge("CARD", 50_000) == 51_000;
        assert TangledCheckout.charge("WALLET", 50_000) == 50_000;
        // ...and fails for UPI until someone edits all three methods.
        boolean failed = false;
        try { TangledCheckout.charge("UPI", 50_000); } catch (IllegalArgumentException e) { failed = true; }
        assert failed : "UPI is unknown to the tangled checkout";

        // The designed version gives the same answers for the old methods...
        Checkout checkout = new Checkout();
        assert checkout.pay(new Card(), 50_000) == 51_000;
        assert checkout.pay(new Wallet(), 50_000) == 50_000;
        // ...and handles UPI with no edit to Checkout.
        assert checkout.pay(new Upi("asha@bank"), 50_000) == 50_000;
        assert checkout.receipt(new Upi("asha@bank"), 20_000).equals("Paid by UPI (asha@bank): 20000");

        // Every method keeps the same rules, checked in one loop.
        for (PaymentMethod m : List.of(new Card(), new Wallet(), new Upi("x@y"))) {
            assert m.charge(10_000) >= 10_000 : "a charge never pays less than the bill";
            assert m.refundable();
        }
        // An invariant the Checkout itself guards: no zero or negative bills.
        failed = false;
        try { checkout.pay(new Card(), 0); } catch (IllegalArgumentException e) { failed = true; }
        assert failed;

        System.out.println("CheckoutDesign: OK");
    }
}
