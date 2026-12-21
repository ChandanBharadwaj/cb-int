import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/* Page 09 · Code smells, each with the refactoring that removes it.
   Every pair (before, after) is run on the same input and must give the same answer: a
   refactoring changes the structure, never the behaviour.
   God class            ShopManager prices, reserves stock, writes the email and stores the order
                        -> Extract Class: Pricing, Inventory, Receipts, and a thin Checkout.
   Feature envy         InvoicePrinter computes a line total from the line's fields -> Move Method.
   Primitive obsession  money as double and ids as String -> a Money value object in paise.
   Shotgun surgery      a new GOLD tier edits three switches in three classes -> one Tier enum.
   Long parameter list  eight arguments, two dates that can be swapped -> parameter objects.
   Data clumps          street, city, pin always travel together -> an Address record.
   Switch on type       the same switch on a kind string in every operation -> polymorphism.
   Divergent change     one class edited for tax reasons and for CSV reasons -> split by reason.
   main() asserts each claim the page makes. */
public class CodeSmells {

    record Line(String sku, int qty, long pricePaise) {
        long total() { return qty * pricePaise; }                    // feature envy fixed: the data's owner computes
    }

    /* ---------------- god class ---------------- */
    static final class ShopManager {
        final Map<String, Integer> stock = new HashMap<>(Map.of("TEA", 5, "MUG", 1));
        final List<String> saved = new ArrayList<>(), outbox = new ArrayList<>();
        long checkout(String customer, List<Line> lines, String coupon) {
            long sub = 0;
            for (Line l : lines) sub += l.qty() * l.pricePaise();
            long off = "TEN".equals(coupon) ? sub / 10 : 0;
            for (Line l : lines) {
                int left = stock.get(l.sku()) - l.qty();
                if (left < 0) throw new IllegalStateException("out of " + l.sku());
                stock.put(l.sku(), left);
            }
            long total = sub - off;
            saved.add(customer + ":" + total);
            outbox.add("Dear " + customer + ", you paid ₹" + total / 100);
            return total;
        }
    }

    static final class Pricing {
        long total(List<Line> lines, String coupon) {
            long sub = lines.stream().mapToLong(Line::total).sum();
            return sub - ("TEN".equals(coupon) ? sub / 10 : 0);
        }
    }
    static final class Inventory {
        final Map<String, Integer> stock = new HashMap<>(Map.of("TEA", 5, "MUG", 1));
        void reserve(List<Line> lines) {
            for (Line l : lines) if (stock.get(l.sku()) < l.qty()) throw new IllegalStateException("out of " + l.sku());
            for (Line l : lines) stock.merge(l.sku(), -l.qty(), Integer::sum);
        }
    }
    static final class Receipts {
        String text(String customer, long total) { return "Dear " + customer + ", you paid ₹" + total / 100; }
    }
    static final class Checkout {
        final Pricing pricing; final Inventory inventory; final Receipts receipts;
        final List<String> saved = new ArrayList<>(), outbox = new ArrayList<>();
        Checkout(Pricing p, Inventory i, Receipts r) { pricing = p; inventory = i; receipts = r; }
        long checkout(String customer, List<Line> lines, String coupon) {
            long total = pricing.total(lines, coupon);
            inventory.reserve(lines);
            saved.add(customer + ":" + total);
            outbox.add(receipts.text(customer, total));
            return total;
        }
    }

    /* ---------------- feature envy ---------------- */
    static final class InvoicePrinterBefore {
        long lineTotal(Line l) { return l.qty() * l.pricePaise(); }  // uses only the line's data
    }

    /* ---------------- primitive obsession ---------------- */
    record Money(long paise) {
        Money { if (paise < 0) throw new IllegalArgumentException("negative money"); }
        static Money rupees(long r, int p) { return new Money(r * 100 + p); }
        Money plus(Money o) { return new Money(paise + o.paise); }
        @Override public String toString() { return "₹" + paise / 100 + "." + String.format("%02d", paise % 100); }
    }

    /* ---------------- shotgun surgery ---------------- */
    static int discountPercentBefore(String tier) { return switch (tier) { case "SILVER" -> 5; default -> 0; }; }
    static boolean freeShippingBefore(String tier) { return switch (tier) { case "SILVER" -> true; default -> false; }; }
    static String labelBefore(String tier) { return switch (tier) { case "SILVER" -> "Silver member"; default -> "Member"; }; }

    enum Tier {
        BASIC(0, false, "Member"), SILVER(5, true, "Silver member"), GOLD(10, true, "Gold member");   // GOLD: one line
        final int discountPercent; final boolean freeShipping; final String label;
        Tier(int d, boolean f, String l) { discountPercent = d; freeShipping = f; label = l; }
    }

    /* ---------------- long parameter list and data clumps ---------------- */
    static String bookBefore(String guest, String email, String phone, LocalDate from, LocalDate to,
                             int adults, int children, boolean breakfast) {
        return guest + " " + from + ".." + to + " " + (adults + children) + (breakfast ? " +bf" : "");
    }
    record Guest(String name, String email, String phone) {}
    record DateRange(LocalDate from, LocalDate to) {
        DateRange { if (!to.isAfter(from)) throw new IllegalArgumentException("to must be after from"); }
    }
    record Party(int adults, int children) { int size() { return adults + children; } }
    static String book(Guest g, DateRange stay, Party party, boolean breakfast) {
        return g.name() + " " + stay.from() + ".." + stay.to() + " " + party.size() + (breakfast ? " +bf" : "");
    }

    record Address(String street, String city, String pin) {
        Address { if (!pin.matches("\\d{6}")) throw new IllegalArgumentException("PIN must be 6 digits"); }
    }

    /* ---------------- switch on type ---------------- */
    static long feeBefore(String kind, long weightGrams) {
        return switch (kind) {
            case "standard" -> 4_000;
            case "express" -> 9_000;
            case "heavy" -> 4_000 + weightGrams / 1000 * 2_000;
            default -> throw new IllegalArgumentException(kind);
        };
    }
    static String etaBefore(String kind) {                           // the same switch again
        return switch (kind) { case "standard" -> "5 days"; case "express" -> "1 day"; case "heavy" -> "7 days"; default -> "?"; };
    }
    interface Shipping { long fee(long weightGrams); String eta(); }
    record Standard() implements Shipping { public long fee(long w) { return 4_000; } public String eta() { return "5 days"; } }
    record Express() implements Shipping { public long fee(long w) { return 9_000; } public String eta() { return "1 day"; } }
    record Heavy() implements Shipping { public long fee(long w) { return 4_000 + w / 1000 * 2_000; } public String eta() { return "7 days"; } }

    /* ---------------- divergent change ---------------- */
    static final class SalesReportBefore {           // edited when GST changes AND when the CSV layout changes
        String row(String sku, long netPaise) { return sku + "," + netPaise + "," + netPaise * 18 / 100; }
    }
    static final class Tax { long gst(long net) { return net * 18 / 100; } }
    static final class CsvRow { String of(Object... cells) { return String.join(",", List.of(cells).stream().map(String::valueOf).toList()); } }
    static final class SalesReport {
        final Tax tax; final CsvRow csv;
        SalesReport(Tax t, CsvRow c) { tax = t; csv = c; }
        String row(String sku, long net) { return csv.of(sku, net, tax.gst(net)); }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        List<Line> cart = List.of(new Line("TEA", 2, 25_000), new Line("MUG", 1, 39_900));

        // god class -> extracted classes, same behaviour
        ShopManager god = new ShopManager();
        Checkout split = new Checkout(new Pricing(), new Inventory(), new Receipts());
        assert god.checkout("asha", cart, "TEN") == split.checkout("asha", cart, "TEN");
        assert god.outbox.equals(split.outbox) && god.saved.equals(split.saved);
        assert new Pricing().total(cart, null) == 89_900;                 // each part testable alone
        // a small difference the refactor fixed: the god class reserved TEA before finding MUG was short
        ShopManager god2 = new ShopManager();
        try { god2.checkout("x", List.of(new Line("TEA", 1, 1), new Line("MUG", 2, 1)), null); assert false; }
        catch (IllegalStateException e) { assert god2.stock.get("TEA") == 4; }  // half reserved
        Inventory inv = new Inventory();
        try { inv.reserve(List.of(new Line("TEA", 1, 1), new Line("MUG", 2, 1))); assert false; }
        catch (IllegalStateException e) { assert inv.stock.get("TEA") == 5; }   // checked first, nothing taken

        // feature envy
        assert new InvoicePrinterBefore().lineTotal(cart.get(0)) == cart.get(0).total();

        // primitive obsession: double cannot hold 0.10 exactly
        assert 0.1 + 0.2 != 0.3;
        assert Money.rupees(0, 10).plus(Money.rupees(0, 20)).equals(Money.rupees(0, 30));
        assert Money.rupees(499, 0).toString().equals("₹499.00");
        try { new Money(-1); assert false; } catch (IllegalArgumentException e) { }

        // shotgun surgery: GOLD needed three edits before, one line after
        assert discountPercentBefore("GOLD") == 0 && !freeShippingBefore("GOLD");   // forgotten switches
        assert Tier.GOLD.discountPercent == 10 && Tier.GOLD.freeShipping && Tier.GOLD.label.equals("Gold member");
        assert Tier.SILVER.discountPercent == discountPercentBefore("SILVER") && Tier.SILVER.label.equals(labelBefore("SILVER"));

        // long parameter list: swapped dates compile and run before; refused after
        LocalDate d1 = LocalDate.of(2026, 5, 1), d2 = LocalDate.of(2026, 5, 4);
        assert bookBefore("Asha", "a@x.in", "98", d2, d1, 2, 1, true).equals("Asha 2026-05-04..2026-05-01 3 +bf");
        assert book(new Guest("Asha", "a@x.in", "98"), new DateRange(d1, d2), new Party(2, 1), true)
                .equals("Asha 2026-05-01..2026-05-04 3 +bf");
        try { new DateRange(d2, d1); assert false; } catch (IllegalArgumentException e) { }
        try { new Address("MG Road", "Pune", "4110"); assert false; } catch (IllegalArgumentException e) { }

        // switch on type -> one class per kind, same answers
        Map<String, Shipping> kinds = Map.of("standard", new Standard(), "express", new Express(), "heavy", new Heavy());
        for (var e : kinds.entrySet()) {
            assert e.getValue().fee(3_500) == feeBefore(e.getKey(), 3_500);
            assert e.getValue().eta().equals(etaBefore(e.getKey()));
        }

        // divergent change -> split by reason to change, same rows
        assert new SalesReportBefore().row("TEA", 10_000).equals(new SalesReport(new Tax(), new CsvRow()).row("TEA", 10_000));

        System.out.println("god class split: same total, same email; partial stock reservation fixed");
        System.out.println("0.1 + 0.2 != 0.3 with double; Money in paise adds exactly");
        System.out.println("GOLD tier: three forgotten switches before, one enum line after");
        System.out.println("swapped dates accepted before, refused by DateRange after");
        System.out.println("CodeSmells: OK");
    }
}
