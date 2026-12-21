import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/* Page 09 · Modern code patterns: dependency injection.
   Before       OrderService creates its own store, SMS sender and clock with new / Instant.now(),
                so a test cannot run without a database and cannot fix the time.
   After        OrderService receives an OrderRepository, a Notifier and a Clock in its constructor.
                The composition root (main) is the only place that names concrete classes.
   Swapping     production wiring and test wiring differ only in the composition root.
   Injection    constructor, setter and field injection: what a test must do for each, and what
                happens when one dependency is forgotten.
   Container    a 40-line container that does what Spring's does at its core: reads the single
                constructor, builds its parameters first, keeps one instance per type, and refuses
                a circular dependency.
   main() asserts each claim the page makes. */
public class DependencyInjection {

    record Order(String id, String customer, long totalPaise, Instant placedAt) {}

    interface OrderRepository {
        void save(Order o);
        Optional<Order> findById(String id);
    }

    interface Notifier {
        void send(String customer, String text);
    }

    /* ---------------- before: the service builds its own helpers ---------------- */
    static final class SqlOrderRepository implements OrderRepository {
        SqlOrderRepository(String url) {
            // a real one would open a connection here; this repository has no database to reach
            throw new IllegalStateException("cannot reach " + url);
        }
        public void save(Order o) { }
        public Optional<Order> findById(String id) { return Optional.empty(); }
    }

    static final class OrderServiceBefore {
        private final OrderRepository repo = new SqlOrderRepository("db.prod:5432");   // hidden choice
        private final Notifier sms = (c, t) -> { throw new IllegalStateException("real SMS sent to " + c); };
        private int next = 1;
        Order place(String customer, long totalPaise) {
            Order o = new Order("O-" + next++, customer, totalPaise, Instant.now());     // hidden clock
            repo.save(o);
            sms.send(customer, "Order " + o.id() + " placed");
            return o;
        }
    }

    /* ---------------- after: constructor injection ---------------- */
    static final class OrderService {
        private final OrderRepository repo;
        private final Notifier notifier;
        private final Clock clock;
        private int next = 1;

        OrderService(OrderRepository repo, Notifier notifier, Clock clock) {
            this.repo = java.util.Objects.requireNonNull(repo);
            this.notifier = java.util.Objects.requireNonNull(notifier);
            this.clock = java.util.Objects.requireNonNull(clock);
        }

        Order place(String customer, long totalPaise) {
            if (totalPaise <= 0) throw new IllegalArgumentException("empty order");
            Order o = new Order("O-" + next++, customer, totalPaise, clock.instant());
            repo.save(o);
            notifier.send(customer, "Order " + o.id() + " placed");
            return o;
        }
    }

    /* implementations the composition root can choose between */
    static final class InMemoryOrderRepository implements OrderRepository {
        final Map<String, Order> rows = new HashMap<>();
        public void save(Order o) { rows.put(o.id(), o); }
        public Optional<Order> findById(String id) { return Optional.ofNullable(rows.get(id)); }
    }

    static final class SmsNotifier implements Notifier {
        final List<String> sent = new ArrayList<>();
        public void send(String customer, String text) { sent.add("SMS to " + customer + ": " + text); }
    }

    static final class EmailNotifier implements Notifier {
        final List<String> sent = new ArrayList<>();
        public void send(String customer, String text) { sent.add("email to " + customer + ": " + text); }
    }

    /* ---------------- setter and field injection, for comparison ---------------- */
    static final class SetterInjectedService {
        private OrderRepository repo;
        private Notifier notifier;
        void setRepo(OrderRepository r) { repo = r; }
        void setNotifier(Notifier n) { notifier = n; }
        void place(String customer) {
            repo.save(new Order("S-1", customer, 100, Instant.EPOCH));
            notifier.send(customer, "placed");                     // NullPointerException if never set
        }
    }

    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.FIELD)
    @interface Inject {}                                            // stands in for @Autowired on a field

    static final class FieldInjectedService {
        @Inject private OrderRepository repo;
        @Inject private Notifier notifier;
        void place(String customer) {
            repo.save(new Order("F-1", customer, 100, Instant.EPOCH));
            notifier.send(customer, "placed");
        }
    }

    /* what a test of a field-injected class has to do without a container: reflection */
    static void injectFields(Object target, Map<Class<?>, Object> beans) throws IllegalAccessException {
        for (Field f : target.getClass().getDeclaredFields()) {
            if (!f.isAnnotationPresent(Inject.class)) continue;
            f.setAccessible(true);                                  // breaks private on purpose
            f.set(target, beans.get(f.getType()));
        }
    }

    /* ---------------- a tiny container: the core of what Spring adds ---------------- */
    static final class MiniContainer {
        private final Map<Class<?>, Class<?>> bindings = new HashMap<>();
        private final Map<Class<?>, Object> instances = new HashMap<>();
        private final Deque<Class<?>> creating = new ArrayDeque<>();

        <T> MiniContainer bind(Class<T> type, Class<? extends T> impl) { bindings.put(type, impl); return this; }
        <T> MiniContainer instance(Class<T> type, T obj) { instances.put(type, obj); return this; }

        <T> T get(Class<T> type) {
            Object done = instances.get(type);
            if (done != null) return type.cast(done);               // one per type: "singleton scope"
            Class<?> impl = bindings.getOrDefault(type, type);
            if (creating.contains(impl)) {
                List<String> path = new ArrayList<>();
                creating.descendingIterator().forEachRemaining(c -> path.add(c.getSimpleName()));
                path.add(impl.getSimpleName());
                throw new IllegalStateException("circular dependency: " + String.join(" -> ", path));
            }
            creating.push(impl);
            try {
                Constructor<?>[] cs = impl.getDeclaredConstructors();
                if (cs.length != 1) throw new IllegalStateException(impl.getSimpleName() + " needs one constructor");
                Constructor<?> c = cs[0];
                c.setAccessible(true);
                Object[] args = new Object[c.getParameterCount()];
                Class<?>[] ps = c.getParameterTypes();
                for (int i = 0; i < ps.length; i++) args[i] = get(ps[i]);   // build parameters first
                Object obj = c.newInstance(args);
                instances.put(type, obj);
                return type.cast(obj);
            } catch (ReflectiveOperationException e) {
                throw new IllegalStateException(e);
            } finally {
                creating.pop();
            }
        }
    }

    /* two services that need each other: the design smell */
    static final class BillingService { BillingService(StockService s) { } }
    static final class StockService { StockService(BillingService b) { } }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before: the service cannot even be created without a database
        try { new OrderServiceBefore(); assert false; }
        catch (IllegalStateException e) { assert e.getMessage().equals("cannot reach db.prod:5432"); }

        // after: the composition root picks the parts (here: a test wiring)
        Clock fixed = Clock.fixed(Instant.parse("2026-03-01T10:00:00Z"), ZoneOffset.UTC);
        InMemoryOrderRepository memory = new InMemoryOrderRepository();
        SmsNotifier sms = new SmsNotifier();
        OrderService svc = new OrderService(memory, sms, fixed);
        Order o = svc.place("asha", 49_900);
        assert memory.findById("O-1").orElseThrow().equals(o);
        assert o.placedAt().toString().equals("2026-03-01T10:00:00Z");      // the test controls time
        assert sms.sent.equals(List.of("SMS to asha: Order O-1 placed"));

        // swapping SMS for email changes the composition root only; OrderService is the same class
        EmailNotifier email = new EmailNotifier();
        new OrderService(memory, email, fixed).place("ravi", 10_000);
        assert email.sent.equals(List.of("email to ravi: Order O-1 placed"));

        // constructor injection: a missing dependency fails at once, at construction
        try { new OrderService(memory, null, fixed); assert false; }
        catch (NullPointerException e) { /* expected */ }

        // setter injection: forgetting a setter compiles and fails later, inside place()
        SetterInjectedService setter = new SetterInjectedService();
        setter.setRepo(memory);
        try { setter.place("asha"); assert false; }
        catch (NullPointerException e) { /* the notifier was never set */ }
        assert memory.findById("S-1").isPresent();                          // and half the work was done

        // field injection: new leaves both fields null; a test needs reflection (or a container)
        FieldInjectedService field = new FieldInjectedService();
        try { field.place("asha"); assert false; } catch (NullPointerException e) { /* expected */ }
        SmsNotifier sms2 = new SmsNotifier();
        injectFields(field, Map.of(OrderRepository.class, memory, Notifier.class, sms2));
        field.place("asha");
        assert sms2.sent.size() == 1;

        // the container: bindings replace the hand-written composition root
        MiniContainer box = new MiniContainer()
                .bind(OrderRepository.class, InMemoryOrderRepository.class)
                .bind(Notifier.class, SmsNotifier.class)
                .instance(Clock.class, fixed);
        OrderService a = box.get(OrderService.class), b = box.get(OrderService.class);
        assert a == b;                                                       // one instance per type
        a.place("meera", 20_000);
        assert ((SmsNotifier) box.get(Notifier.class)).sent.size() == 1;

        // a circular dependency is refused with the path, as Spring does at start-up
        try { new MiniContainer().get(BillingService.class); assert false; }
        catch (IllegalStateException e) {
            assert e.getMessage().equals("circular dependency: BillingService -> StockService -> BillingService") : e.getMessage();
        }

        System.out.println("before: OrderServiceBefore cannot be built without a database");
        System.out.println("after: test wiring with an in-memory store, a fixed clock and SMS; email swapped in at the root");
        System.out.println("constructor injection fails at construction; setter and field injection fail inside place()");
        System.out.println("container: one instance per type; BillingService <-> StockService refused as circular");
        System.out.println("DependencyInjection: OK");
    }
}
