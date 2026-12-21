import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

/* Page 09 · Anti-patterns, each with the refactor that fixes it.
   Singleton abuse     a global mutable cart: one test's leftovers break the next -> inject one instance.
   Service locator     the class asks a global registry for its helpers: it builds fine and fails later,
                       and every test edits global state -> constructor injection.
   Inheritance for     Cart extends ArrayList to reuse add/size, so callers can add() past the limit
   reuse               and clear() anything -> Cart has a private list (composition).
   Leaky abstraction   the repository returns a lazy list that only works while a session is open;
                       the caller iterates after it closed -> return loaded, immutable data.
   Speculative         a factory, an interface and a provider for one payment method -> one class.
   generality
   main() asserts each claim the page makes. */
public class AntiPatterns {

    interface Notifier { void send(String text); }

    /* ---------------- singleton abuse: global mutable state ---------------- */
    enum GlobalCart {
        INSTANCE;
        final List<String> items = new ArrayList<>();
    }
    static int itemsAfterAddingTea() { GlobalCart.INSTANCE.items.add("TEA"); return GlobalCart.INSTANCE.items.size(); }

    static final class CartHolder { final List<String> items = new ArrayList<>(); }
    static int itemsAfterAddingTea(CartHolder cart) { cart.items.add("TEA"); return cart.items.size(); }

    /* ---------------- service locator ---------------- */
    static final class ServiceLocator {
        private static final Map<Class<?>, Object> services = new HashMap<>();
        static <T> void register(Class<T> type, T impl) { services.put(type, impl); }
        static <T> T get(Class<T> type) {
            Object s = services.get(type);
            if (s == null) throw new IllegalStateException("no service registered for " + type.getSimpleName());
            return type.cast(s);
        }
        static void reset() { services.clear(); }
    }

    static final class LocatorOrderService {                 // its constructor says it needs nothing
        void place(String id) { ServiceLocator.get(Notifier.class).send("placed " + id); }
    }

    static final class InjectedOrderService {                // its constructor says what it needs
        private final Notifier notifier;
        InjectedOrderService(Notifier n) { notifier = java.util.Objects.requireNonNull(n); }
        void place(String id) { notifier.send("placed " + id); }
    }

    /* ---------------- inheritance for reuse ---------------- */
    static final class CartByInheritance extends ArrayList<String> {
        static final int MAX = 3;
        void addItem(String sku) {
            if (size() >= MAX) throw new IllegalStateException("cart is full");
            add(sku);
        }
    }

    static final class Cart {
        static final int MAX = 3;
        private final List<String> items = new ArrayList<>();
        void add(String sku) {
            if (items.size() >= MAX) throw new IllegalStateException("cart is full");
            items.add(sku);
        }
        List<String> items() { return List.copyOf(items); }
    }

    /* ---------------- leaky abstraction ---------------- */
    static final class Session { boolean open = true; }

    /* a list that loads from the session when first read, like a lazy ORM collection */
    static final class LazyLines implements Iterable<String> {
        private final Session session; private final List<String> rows;
        LazyLines(Session s, List<String> rows) { session = s; this.rows = rows; }
        public Iterator<String> iterator() {
            if (!session.open) throw new IllegalStateException("could not initialize lazy collection: session closed");
            return rows.iterator();
        }
    }

    static final class LeakyRepository {
        Iterable<String> linesOf(String orderId) {
            Session s = new Session();
            LazyLines lines = new LazyLines(s, List.of("TEA", "MUG"));
            s.open = false;                                   // the transaction ended when this method returned
            return lines;
        }
    }

    static final class SealedRepository {
        List<String> linesOf(String orderId) {
            Session s = new Session();
            List<String> loaded = new ArrayList<>();
            new LazyLines(s, List.of("TEA", "MUG")).forEach(loaded::add);   // read while open
            s.open = false;
            return List.copyOf(loaded);
        }
    }

    /* ---------------- speculative generality ---------------- */
    interface PaymentProcessor { String pay(long paise); }
    interface PaymentProcessorFactory { PaymentProcessor create(); }
    static final class PaymentProcessorFactoryProvider {
        PaymentProcessorFactory factory() { return UpiProcessor::new; }
    }
    static final class UpiProcessor implements PaymentProcessor { public String pay(long p) { return "UPI " + p; } }

    static final class UpiPayments { String pay(long p) { return "UPI " + p; } }    // what was needed

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // singleton abuse: the "same" test gives a different answer the second time
        assert itemsAfterAddingTea() == 1;
        assert itemsAfterAddingTea() == 2;                    // leftovers from the first run
        assert itemsAfterAddingTea(new CartHolder()) == 1;
        assert itemsAfterAddingTea(new CartHolder()) == 1;    // a fresh instance per test

        // service locator: constructs fine, fails when used
        LocatorOrderService loc = new LocatorOrderService();
        try { loc.place("O-1"); assert false; }
        catch (IllegalStateException e) { assert e.getMessage().equals("no service registered for Notifier"); }
        List<String> sent = new ArrayList<>();
        ServiceLocator.register(Notifier.class, sent::add);  // the test edits global state...
        loc.place("O-1");
        ServiceLocator.reset();                               // ...and must remember to undo it
        assert sent.equals(List.of("placed O-1"));

        List<String> sent2 = new ArrayList<>();
        new InjectedOrderService(sent2::add).place("O-2");
        assert sent2.equals(List.of("placed O-2"));
        try { new InjectedOrderService(null); assert false; } catch (NullPointerException e) { /* at construction */ }

        // inheritance for reuse: every ArrayList method is now part of the cart's API
        CartByInheritance inh = new CartByInheritance();
        inh.addItem("TEA"); inh.addItem("MUG"); inh.addItem("POT");
        inh.add("LID");                                        // skips the limit
        assert inh.size() == 4;
        Cart cart = new Cart();
        cart.add("TEA"); cart.add("MUG"); cart.add("POT");
        try { cart.add("LID"); assert false; } catch (IllegalStateException e) { }
        try { cart.items().add("LID"); assert false; } catch (UnsupportedOperationException e) { }
        assert cart.items().size() == 3;

        // leaky abstraction: the caller has to know about sessions
        Iterable<String> leaky = new LeakyRepository().linesOf("O-1");
        try { leaky.iterator(); assert false; }
        catch (IllegalStateException e) { assert e.getMessage().contains("session closed"); }
        assert new SealedRepository().linesOf("O-1").equals(List.of("TEA", "MUG"));

        // speculative generality: three types to say what one class says
        assert new PaymentProcessorFactoryProvider().factory().create().pay(100).equals(new UpiPayments().pay(100));

        System.out.println("global cart: 1 then 2 items for the same test; injected cart: 1 and 1");
        System.out.println("service locator: built fine, failed in place(); DI fails at construction");
        System.out.println("Cart extends ArrayList: add() skipped the limit; composition kept it");
        System.out.println("lazy list read after the session closed: " + "could not initialize lazy collection");
        System.out.println("AntiPatterns: OK");
    }
}
