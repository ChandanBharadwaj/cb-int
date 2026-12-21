import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/* Page 08 · Behavioural patterns: strategy.
   A checkout applies one discount, picked by a code the customer types.
   Before        a switch on the code inside checkout: every new discount edits checkout.
   Strategy      DiscountRule is one interface; each discount is a class or a lambda.
   Registry      a map from code to rule replaces the switch, so a new discount is one
                 register(...) call and Checkout is not edited.
   Real uses     Comparator given to List.sort; the RejectedExecutionHandler of a
                 ThreadPoolExecutor (AbortPolicy, CallerRunsPolicy).
   Amounts are in paise (1/100 of a rupee), as whole numbers.
   main() asserts each claim the page makes. */
public class Strategies {

    /* ---------------- before: the discount rules live inside checkout ---------------- */
    static long totalBefore(long subtotal, String code) {
        long discount;
        switch (code) {
            case "FLAT100" -> discount = 10_000;                        // ₹100 off
            case "PCT10"   -> discount = subtotal * 10 / 100;            // 10% off
            case "NONE"    -> discount = 0;
            default        -> throw new IllegalArgumentException("unknown code " + code);
        }
        return subtotal - Math.min(discount, subtotal);
    }

    /* ---------------- strategy: one interface, one class (or lambda) per rule ---------------- */
    @FunctionalInterface
    interface DiscountRule {
        long discount(long subtotal);
    }

    record FlatOff(long amount) implements DiscountRule {
        public long discount(long subtotal) { return Math.min(amount, subtotal); }
    }

    record PercentOff(int percent, long cap) implements DiscountRule {
        public long discount(long subtotal) { return Math.min(subtotal * percent / 100, cap); }
    }

    /* the registry: a map from code to rule replaces the switch */
    static final class DiscountRegistry {
        private final Map<String, DiscountRule> rules = new HashMap<>();
        DiscountRegistry register(String code, DiscountRule rule) { rules.put(code, rule); return this; }
        DiscountRule find(String code) {
            DiscountRule r = rules.get(code);
            if (r == null) throw new IllegalArgumentException("unknown code " + code);
            return r;
        }
    }

    /* the context: holds no discount logic at all */
    static final class Checkout {
        private final DiscountRegistry registry;
        Checkout(DiscountRegistry registry) { this.registry = registry; }
        long total(long subtotal, String code) {
            long d = registry.find(code).discount(subtotal);
            return subtotal - Math.min(d, subtotal);
        }
    }

    record Item(String name, long price, double rating) {}

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before: works, but a new code means editing totalBefore
        assert totalBefore(50_000, "FLAT100") == 40_000;
        assert totalBefore(50_000, "PCT10") == 45_000;
        try { totalBefore(50_000, "FESTIVE"); assert false; } catch (IllegalArgumentException e) { /* not known yet */ }

        // strategy with a registry: classes and lambdas are both rules
        DiscountRegistry reg = new DiscountRegistry()
                .register("FLAT100", new FlatOff(10_000))
                .register("PCT10", new PercentOff(10, Long.MAX_VALUE))
                .register("NONE", subtotal -> 0);                       // a lambda is a strategy too
        Checkout checkout = new Checkout(reg);
        assert checkout.total(50_000, "FLAT100") == 40_000;
        assert checkout.total(50_000, "PCT10") == 45_000;
        assert checkout.total(50_000, "NONE") == 50_000;
        assert checkout.total(5_000, "FLAT100") == 0;                     // never below zero

        // a new discount: one register call, Checkout is not edited
        reg.register("FESTIVE", new PercentOff(15, 30_000));             // 15%, at most ₹300
        assert checkout.total(100_000, "FESTIVE") == 85_000;
        assert checkout.total(400_000, "FESTIVE") == 370_000;            // capped at ₹300
        reg.register("BIGSPEND", s -> s >= 200_000 ? 25_000 : 0);        // ₹250 off above ₹2000
        assert checkout.total(250_000, "BIGSPEND") == 225_000;
        assert checkout.total(150_000, "BIGSPEND") == 150_000;

        // JDK: Comparator is a strategy for List.sort
        List<Item> items = new ArrayList<>(List.of(
                new Item("mug", 40_000, 4.1), new Item("tea", 25_000, 4.7), new Item("pot", 90_000, 3.9)));
        items.sort(Comparator.comparingLong(Item::price));
        assert items.get(0).name().equals("tea");
        items.sort(Comparator.comparingDouble(Item::rating).reversed());
        assert items.get(0).name().equals("tea") && items.get(2).name().equals("pot");
        items.sort(Comparator.comparing(Item::name));
        assert items.get(0).name().equals("mug");

        // JDK: what a full thread pool does with one more task is a strategy
        ThreadPoolExecutor pool = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS,
                new ArrayBlockingQueue<>(1), new ThreadPoolExecutor.CallerRunsPolicy());
        try {
            pool.execute(() -> sleep(200));          // the one worker is busy
            pool.execute(() -> sleep(200));          // the queue of 1 is full
            String[] ranOn = new String[1];
            pool.execute(() -> ranOn[0] = Thread.currentThread().getName());   // rejected
            assert ranOn[0].equals(Thread.currentThread().getName());          // CallerRunsPolicy ran it here
        } finally {
            pool.shutdown();
        }

        System.out.println("before: a switch in checkout; FESTIVE needs an edit there");
        System.out.println("strategy: FLAT100, PCT10, NONE (a lambda), then FESTIVE and BIGSPEND registered");
        System.out.println("Comparator and CallerRunsPolicy are strategies in the JDK");
        System.out.println("Strategies: OK");
    }

    static void sleep(long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }
}
