import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;

/* Page 08 · Behavioural patterns: observer.
   When an order is placed, an email goes out, loyalty points are added and an SMS is sent.
   Before        OrderService calls each of them by name: every new reaction edits it.
   Observer      OrderService publishes OrderPlaced to an EventBus; listeners subscribe.
   Push / pull   push: the event carries the data. pull: the listener gets the source and
                 asks it for what it needs.
   Sync / async  a synchronous bus runs listeners one after another on the publisher's thread,
                 so a slow listener blocks the publisher and an exception stops the rest.
                 An asynchronous bus hands each call to a thread pool.
   Leaks         a listener that is never removed keeps its owner reachable.
   java.util.Observable is deprecated since Java 9 (checked by reflection).
   main() asserts each claim the page makes. */
public class Observers {

    /* ---------------- before: the publisher knows every reaction ---------------- */
    static final class OrderServiceBefore {
        final List<String> out;
        OrderServiceBefore(List<String> out) { this.out = out; }
        void place(String id, long total) {
            out.add("order " + id + " saved");
            out.add("email: thanks for " + id);          // EmailService, by name
            out.add("points: +" + total / 10_000);       // LoyaltyService, by name
            out.add("sms: " + id + " confirmed");        // SmsService, by name: the third edit
        }
    }

    /* ---------------- observer: push model ---------------- */
    record OrderPlaced(String orderId, long totalPaise) {}

    interface Subscription extends AutoCloseable { @Override void close(); }

    static class EventBus {
        // a copy-on-write list: a listener may unsubscribe while publish() is looping
        protected final List<Consumer<OrderPlaced>> listeners = new CopyOnWriteArrayList<>();

        Subscription subscribe(Consumer<OrderPlaced> l) {
            listeners.add(l);
            return () -> listeners.remove(l);
        }
        void publish(OrderPlaced e) {
            for (Consumer<OrderPlaced> l : listeners) l.accept(e);   // same thread, in order
        }
        int count() { return listeners.size(); }
    }

    static final class AsyncEventBus extends EventBus {
        private final ExecutorService pool;
        AsyncEventBus(ExecutorService pool) { this.pool = pool; }
        @Override
        void publish(OrderPlaced e) {
            for (Consumer<OrderPlaced> l : listeners) pool.submit(() -> l.accept(e));   // returns at once
        }
    }

    static final class OrderService {
        private final EventBus bus;
        final List<String> out;
        OrderService(EventBus bus, List<String> out) { this.bus = bus; this.out = out; }
        void place(String id, long total) {
            out.add("order " + id + " saved");
            bus.publish(new OrderPlaced(id, total));    // does not know who listens
        }
    }

    /* ---------------- pull model: the listener asks the source ---------------- */
    static final class Order {
        private final String id; private String status = "NEW";
        private final List<Consumer<Order>> watchers = new ArrayList<>();
        Order(String id) { this.id = id; }
        String id() { return id; }
        String status() { return status; }
        void watch(Consumer<Order> w) { watchers.add(w); }
        void setStatus(String s) { status = s; watchers.forEach(w -> w.accept(this)); }   // sends itself
    }

    /* ---------------- the leak: a screen that never unsubscribes ---------------- */
    static final class OrderScreen {
        final List<String> shown = new ArrayList<>();
        final byte[] bigBuffer = new byte[1 << 20];      // 1 MB the screen holds on to
        Subscription sub;
        void open(EventBus bus) { sub = bus.subscribe(e -> shown.add(e.orderId())); }   // captures this
        void close(boolean unsubscribe) { if (unsubscribe) sub.close(); }
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // before
        List<String> b = new ArrayList<>();
        new OrderServiceBefore(b).place("O-1", 49_900);
        assert b.size() == 4 && b.get(3).equals("sms: O-1 confirmed");

        // observer, push model: OrderService does not change when SMS is added
        List<String> out = Collections.synchronizedList(new ArrayList<>());
        EventBus bus = new EventBus();
        OrderService svc = new OrderService(bus, out);
        bus.subscribe(e -> out.add("email: thanks for " + e.orderId()));
        bus.subscribe(e -> out.add("points: +" + e.totalPaise() / 10_000));
        svc.place("O-2", 49_900);
        assert out.equals(List.of("order O-2 saved", "email: thanks for O-2", "points: +4"));
        Subscription sms = bus.subscribe(e -> out.add("sms: " + e.orderId() + " confirmed"));
        out.clear();
        svc.place("O-3", 120_000);
        assert out.get(3).equals("sms: O-3 confirmed");
        sms.close();                                      // unsubscribe
        out.clear();
        svc.place("O-4", 10_000);
        assert out.size() == 3 && bus.count() == 2;

        // pull model: the watcher gets the Order and reads what it needs
        Order o = new Order("O-5");
        List<String> seen = new ArrayList<>();
        o.watch(src -> seen.add(src.id() + " is " + src.status()));
        o.setStatus("PAID");
        o.setStatus("SHIPPED");
        assert seen.equals(List.of("O-5 is PAID", "O-5 is SHIPPED"));

        // synchronous: a slow listener blocks the publisher
        EventBus sync = new EventBus();
        sync.subscribe(e -> sleep(300));                  // a slow SMS gateway
        long t0 = System.nanoTime();
        sync.publish(new OrderPlaced("O-6", 1));
        long syncMs = (System.nanoTime() - t0) / 1_000_000;
        assert syncMs >= 300 : syncMs;

        // synchronous: an exception stops the listeners after it and reaches the publisher
        EventBus fragile = new EventBus();
        List<String> ran = new ArrayList<>();
        fragile.subscribe(e -> ran.add("email"));
        fragile.subscribe(e -> { throw new IllegalStateException("sms gateway down"); });
        fragile.subscribe(e -> ran.add("points"));
        try { fragile.publish(new OrderPlaced("O-7", 1)); assert false; }
        catch (IllegalStateException e) { assert e.getMessage().equals("sms gateway down"); }
        assert ran.equals(List.of("email"));              // points never ran

        // asynchronous: publish returns at once; listeners finish later on other threads
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            AsyncEventBus async = new AsyncEventBus(pool);
            CountDownLatch done = new CountDownLatch(2);
            String main = Thread.currentThread().getName();
            List<String> threads = Collections.synchronizedList(new ArrayList<>());
            async.subscribe(e -> { sleep(300); threads.add(Thread.currentThread().getName()); done.countDown(); });
            async.subscribe(e -> { threads.add(Thread.currentThread().getName()); done.countDown(); });
            t0 = System.nanoTime();
            async.publish(new OrderPlaced("O-8", 1));
            long asyncMs = (System.nanoTime() - t0) / 1_000_000;
            assert asyncMs < 100 : asyncMs;
            assert done.await(5, TimeUnit.SECONDS);
            assert threads.size() == 2 && !threads.contains(main);
        } finally {
            pool.shutdown();
        }

        // the leak: a closed screen that did not unsubscribe stays in memory
        EventBus app = new EventBus();
        OrderScreen leaky = new OrderScreen();
        leaky.open(app);
        leaky.close(false);
        WeakReference<OrderScreen> ref = new WeakReference<>(leaky);
        leaky = null;
        System.gc();
        assert ref.get() != null;                         // still reachable through the bus
        app.publish(new OrderPlaced("O-9", 1));
        assert ref.get().shown.equals(List.of("O-9"));    // and still receiving events
        OrderScreen tidy = new OrderScreen();
        tidy.open(app);
        tidy.close(true);
        assert app.count() == 1;                          // only the leaky one is left

        // java.util.Observable: deprecated since Java 9 (looked up by name to avoid the warning)
        Deprecated d = Class.forName("java.util.Observable").getAnnotation(Deprecated.class);
        assert d != null && d.since().equals("9");
        assert Class.forName("java.util.Observer").getAnnotation(Deprecated.class).since().equals("9");

        System.out.println("push: OrderService unchanged when SMS subscribes; unsubscribe removes it");
        System.out.println("pull: the watcher reads id and status from the Order itself");
        System.out.println("sync publish with a 300 ms listener took " + syncMs + " ms; an exception stopped the rest");
        System.out.println("async publish returned at once; listeners ran on pool threads");
        System.out.println("a screen that never unsubscribed is still reachable and still notified");
        System.out.println("java.util.Observable: @Deprecated(since=\"9\")");
        System.out.println("Observers: OK");
    }

    static void sleep(long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }
}
