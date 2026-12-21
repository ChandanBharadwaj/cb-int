import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;

/* Page 09 · Modern code patterns: domain events and an in-process event bus.
   Record       the Order aggregate records OrderPlaced while it changes; it does not know who listens.
   Bus          a typed, synchronous, in-process bus: subscribe by event class, publish to matching
                handlers, unsubscribe with the returned handle.
   Timing       publish BEFORE the commit: a failed commit leaves an email for an order that does
                not exist. Publish AFTER the commit: a crash in between loses the event.
   Outbox       write the event to an outbox table in the SAME transaction; a relay publishes it
                later and marks it sent. Delivery is at least once, so handlers skip event ids
                they have already seen.
   Async        an asynchronous handler runs on a pool thread; its exception never reaches the
                publisher.
   main() asserts each claim the page makes. */
public class DomainEvents {

    sealed interface DomainEvent permits OrderPlaced, OrderCancelled { String eventId(); }
    record OrderPlaced(String eventId, String orderId, String customer, long totalPaise) implements DomainEvent {}
    record OrderCancelled(String eventId, String orderId) implements DomainEvent {}

    /* the aggregate records events as part of its own change */
    static final class Order {
        final String id, customer; final long totalPaise;
        String status = "NEW";
        private final List<DomainEvent> events = new ArrayList<>();
        Order(String id, String customer, long totalPaise) { this.id = id; this.customer = customer; this.totalPaise = totalPaise; }
        void place() {
            if (!status.equals("NEW")) throw new IllegalStateException("already " + status);
            status = "PLACED";
            events.add(new OrderPlaced("E-" + id + "-placed", id, customer, totalPaise));
        }
        List<DomainEvent> pullEvents() { List<DomainEvent> out = List.copyOf(events); events.clear(); return out; }
    }

    /* ---------------- the in-process bus ---------------- */
    static class EventBus {
        private final Map<Class<?>, List<Consumer<Object>>> handlers = new HashMap<>();

        @SuppressWarnings("unchecked")
        <E extends DomainEvent> Runnable subscribe(Class<E> type, Consumer<E> h) {
            Consumer<Object> c = e -> h.accept((E) e);
            handlers.computeIfAbsent(type, t -> new CopyOnWriteArrayList<>()).add(c);
            return () -> handlers.get(type).remove(c);
        }
        void publish(DomainEvent e) {
            for (Consumer<Object> h : handlers.getOrDefault(e.getClass(), List.of())) deliver(h, e);
        }
        protected void deliver(Consumer<Object> h, DomainEvent e) { h.accept(e); }   // same thread
    }

    static final class AsyncEventBus extends EventBus {
        private final ExecutorService pool;
        AsyncEventBus(ExecutorService pool) { this.pool = pool; }
        @Override protected void deliver(Consumer<Object> h, DomainEvent e) { pool.submit(() -> h.accept(e)); }
    }

    /* ---------------- a database with transactions, and an outbox table ---------------- */
    static final class Db {
        final Map<String, String> orders = new LinkedHashMap<>();
        final Map<String, DomainEvent> outbox = new LinkedHashMap<>();       // event id -> event, unsent
        boolean failNextCommit;
        final class Tx {
            final Map<String, String> o = new LinkedHashMap<>();
            final Map<String, DomainEvent> ob = new LinkedHashMap<>();
            void commit() {
                if (failNextCommit) { failNextCommit = false; throw new IllegalStateException("commit failed"); }
                orders.putAll(o); outbox.putAll(ob);
            }
        }
        Tx begin() { return new Tx(); }
    }

    static final class Crash extends RuntimeException { Crash() { super("process died"); } }

    /* three ways to publish, one service */
    static final class OrderService {
        final Db db; final EventBus bus; boolean crashAfterCommit;
        OrderService(Db db, EventBus bus) { this.db = db; this.bus = bus; }

        void placePublishingBeforeCommit(Order o) {
            Db.Tx tx = db.begin();
            o.place();
            tx.o.put(o.id, o.status);
            o.pullEvents().forEach(bus::publish);       // handlers run now...
            tx.commit();                                // ...and this may still fail
        }
        void placePublishingAfterCommit(Order o) {
            Db.Tx tx = db.begin();
            o.place();
            tx.o.put(o.id, o.status);
            tx.commit();
            if (crashAfterCommit) throw new Crash();    // the events were only in memory
            o.pullEvents().forEach(bus::publish);
        }
        void placeWithOutbox(Order o) {
            Db.Tx tx = db.begin();
            o.place();
            tx.o.put(o.id, o.status);
            o.pullEvents().forEach(e -> tx.ob.put(e.eventId(), e));   // same transaction as the order
            tx.commit();
            if (crashAfterCommit) throw new Crash();    // nothing lost: the event is in the table
        }
    }

    /* the relay: reads the outbox, publishes, marks sent; may crash before marking */
    static int relay(Db db, EventBus bus, boolean crashBeforeMark) {
        int n = 0;
        for (DomainEvent e : List.copyOf(db.outbox.values())) {
            bus.publish(e);
            n++;
            if (crashBeforeMark) return n;              // published, not marked: it will go again
            db.outbox.remove(e.eventId());
        }
        return n;
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // the bus: handlers subscribe by type; unsubscribing removes one
        EventBus bus = new EventBus();
        List<String> emails = new ArrayList<>(), stock = new ArrayList<>(), log = new ArrayList<>();
        bus.subscribe(OrderPlaced.class, e -> emails.add("email " + e.customer() + " about " + e.orderId()));
        Runnable stopStock = bus.subscribe(OrderPlaced.class, e -> stock.add("reserve " + e.orderId()));
        bus.subscribe(OrderCancelled.class, e -> log.add("cancelled " + e.orderId()));
        bus.publish(new OrderPlaced("E-0", "O-0", "asha", 1));
        assert emails.size() == 1 && stock.size() == 1 && log.isEmpty();
        stopStock.run();
        bus.publish(new OrderPlaced("E-00", "O-00", "asha", 1));
        assert emails.size() == 2 && stock.size() == 1;
        emails.clear();

        // 1. publish before commit, commit fails: an email for an order that does not exist
        Db db = new Db();
        OrderService svc = new OrderService(db, bus);
        db.failNextCommit = true;
        try { svc.placePublishingBeforeCommit(new Order("O-1", "asha", 49_900)); assert false; }
        catch (IllegalStateException e) { assert e.getMessage().equals("commit failed"); }
        assert emails.equals(List.of("email asha about O-1")) && !db.orders.containsKey("O-1");
        emails.clear();

        // 2. publish after commit, crash in between: the order exists, the email is lost
        svc.crashAfterCommit = true;
        try { svc.placePublishingAfterCommit(new Order("O-2", "ravi", 10_000)); assert false; }
        catch (Crash e) { /* the process died */ }
        assert db.orders.containsKey("O-2") && emails.isEmpty();

        // 3. outbox: the event survives the crash; the relay delivers it
        try { svc.placeWithOutbox(new Order("O-3", "meera", 20_000)); assert false; }
        catch (Crash e) { /* the process died after the commit */ }
        assert db.orders.containsKey("O-3") && db.outbox.containsKey("E-O-3-placed");
        assert relay(db, bus, true) == 1;               // published, then the relay died
        assert relay(db, bus, false) == 1;              // a restart publishes it again
        assert db.outbox.isEmpty();
        assert emails.equals(List.of("email meera about O-3", "email meera about O-3"));   // at least once

        // handlers make at-least-once safe by remembering event ids
        Set<String> seen = new HashSet<>();
        List<String> points = new ArrayList<>();
        EventBus bus2 = new EventBus();
        bus2.subscribe(OrderPlaced.class, e -> { if (seen.add(e.eventId())) points.add("+" + e.totalPaise() / 10_000); });
        OrderPlaced p = new OrderPlaced("E-7", "O-7", "asha", 50_000);
        bus2.publish(p); bus2.publish(p);
        assert points.equals(List.of("+5"));

        // async: publish returns at once, and a handler's exception stays on the pool thread
        ExecutorService pool = Executors.newFixedThreadPool(2);
        AsyncEventBus async = new AsyncEventBus(pool);
        CountDownLatch done = new CountDownLatch(1);
        async.subscribe(OrderPlaced.class, e -> { throw new IllegalStateException("SMS gateway down"); });
        async.subscribe(OrderPlaced.class, e -> done.countDown());
        async.publish(new OrderPlaced("E-8", "O-8", "ravi", 1));    // does not throw
        assert done.await(2, TimeUnit.SECONDS);
        pool.shutdown();

        System.out.println("bus: typed subscribe, unsubscribe handle");
        System.out.println("before commit + failed commit: email sent for O-1, which was never saved");
        System.out.println("after commit + crash: O-2 saved, its email lost");
        System.out.println("outbox + crash: O-3's event kept, relayed twice, handler dedupes by event id");
        System.out.println("async: a throwing handler did not reach the publisher");
        System.out.println("DomainEvents: OK");
    }
}
