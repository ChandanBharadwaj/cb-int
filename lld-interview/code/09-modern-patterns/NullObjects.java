import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.PrintStream;
import java.io.Serializable;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Optional;

/* Page 09 · Modern code patterns: null object.
   Before       a checkout that may have no discount and no notifier checks for null before every
                use; the receipt line forgot one check and throws.
   Null object  NoDiscount and the silent notifier do nothing, safely. The checkout has one path.
   JDK          Collections.emptyList(), OutputStream.nullOutputStream(), InputStream.nullInputStream()
                (Java 11+) are null objects you already have.
   Optional     the alternative when the caller must decide what "missing" means; its limits.
   Misuse       a do-nothing payment gateway "succeeds" and hides a real failure.
   main() asserts each claim the page makes. */
public class NullObjects {

    interface Discount {
        long off(long subtotalPaise);
        String label();
    }

    record PercentOff(int percent) implements Discount {
        public long off(long s) { return s * percent / 100; }
        public String label() { return percent + "% off"; }
    }

    /* the null object: a real Discount that takes nothing off */
    enum NoDiscount implements Discount {
        INSTANCE;
        public long off(long s) { return 0; }
        public String label() { return "no discount"; }
    }

    interface Notifier { void send(String text); }
    static final Notifier SILENT = text -> { };                 // a null object as a lambda

    /* ---------------- before: null checks everywhere ---------------- */
    static final class CheckoutBefore {
        private final Discount discount;   // may be null
        private final Notifier notifier;   // may be null
        CheckoutBefore(Discount d, Notifier n) { discount = d; notifier = n; }
        long total(long subtotal) {
            long t = subtotal;
            if (discount != null) t -= discount.off(subtotal);
            if (notifier != null) notifier.send("total " + t);
            return t;
        }
        String receiptLine() { return "Discount: " + discount.label(); }   // the forgotten check
    }

    /* ---------------- after: never null ---------------- */
    static final class Checkout {
        private final Discount discount;
        private final Notifier notifier;
        Checkout(Discount d, Notifier n) { discount = d; notifier = n; }
        long total(long subtotal) {
            long t = subtotal - discount.off(subtotal);
            notifier.send("total " + t);
            return t;
        }
        String receiptLine() { return "Discount: " + discount.label(); }
    }

    /* Optional: the lookup can miss; the caller chooses what missing means */
    static final Map<String, Discount> COUPONS = Map.of("TEN", new PercentOff(10));
    static Optional<Discount> findCoupon(String code) { return Optional.ofNullable(COUPONS.get(code)); }

    /* misuse: a null object for something that must not silently do nothing */
    interface PaymentGateway { boolean charge(String orderId, long paise); }
    static final PaymentGateway NO_GATEWAY = (id, p) -> true;  // "succeeds" without charging

    public static void main(String[] args) throws IOException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before: works until someone forgets one check
        CheckoutBefore before = new CheckoutBefore(null, null);
        assert before.total(50_000) == 50_000;
        try { before.receiptLine(); assert false; } catch (NullPointerException e) { /* the forgotten check */ }

        // after: one path, no checks
        Checkout plain = new Checkout(NoDiscount.INSTANCE, SILENT);
        assert plain.total(50_000) == 50_000 && plain.receiptLine().equals("Discount: no discount");
        List<String> sent = new ArrayList<>();
        Checkout coupon = new Checkout(new PercentOff(10), sent::add);
        assert coupon.total(50_000) == 45_000 && sent.equals(List.of("total 45000"));

        // Optional at the edge, a null object inside: the caller decides once
        Discount d = findCoupon("NOPE").orElse(NoDiscount.INSTANCE);
        assert d == NoDiscount.INSTANCE;
        assert findCoupon("TEN").map(Discount::label).orElse("-").equals("10% off");
        try { findCoupon("NOPE").get(); assert false; } catch (NoSuchElementException e) { /* get() on empty throws */ }
        assert !Serializable.class.isAssignableFrom(Optional.class);         // not for fields you serialise

        // JDK null objects
        List<String> none = Collections.emptyList();
        assert none.isEmpty();
        for (String s : none) throw new AssertionError(s);                   // the loop body never runs
        try { none.add("x"); assert false; } catch (UnsupportedOperationException e) { /* immutable */ }

        OutputStream sink = OutputStream.nullOutputStream();
        new PrintStream(sink).println("discarded");                         // writes go nowhere
        InputStream empty = InputStream.nullInputStream();
        assert empty.read() == -1;

        ByteArrayOutputStream real = new ByteArrayOutputStream();
        new PrintStream(real, true).print("kept");
        assert real.toString().equals("kept");

        // misuse: the order looks paid and nobody was charged
        boolean shipped = NO_GATEWAY.charge("O-1", 99_900);
        assert shipped;                                                      // the bug the null object hid

        System.out.println("before: receiptLine() threw NullPointerException; after: NoDiscount, one path");
        System.out.println("Optional.orElse(NoDiscount.INSTANCE) at the edge; Optional is not Serializable");
        System.out.println("emptyList, nullOutputStream, nullInputStream behave as null objects");
        System.out.println("a do-nothing payment gateway reported success: never use a null object there");
        System.out.println("NullObjects: OK");
    }
}
