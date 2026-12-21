import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/* Page 09 · Modern code patterns: repository.
   Repository   a collection-like interface per aggregate root: findById, save, a few finders.
                The service code reads like working with a list in memory.
   In-memory    a fake for tests that stores COPIES, as a database would, so a test cannot pass
                only because it changed an object it never saved.
   Contract     one check that every OrderRepository must pass; the same check would run against
                the database-backed one in an integration test.
   DAO          the table-shaped alternative: one method per SQL statement, rows in and out.
                The service must assemble the order and can skip its rules.
   main() asserts each claim the page makes. */
public class Repositories {

    enum Status { PLACED, PAID, CANCELLED }

    record Line(String sku, int qty, long pricePaise) {}

    /* the aggregate root: rules live here */
    static final class Order {
        private final String id;
        private final String customer;
        private final List<Line> lines;
        private Status status = Status.PLACED;

        Order(String id, String customer, List<Line> lines) {
            if (lines.isEmpty()) throw new IllegalArgumentException("an order needs a line");
            this.id = id; this.customer = customer; this.lines = List.copyOf(lines);
        }
        String id() { return id; }
        String customer() { return customer; }
        Status status() { return status; }
        long totalPaise() { return lines.stream().mapToLong(l -> l.qty() * l.pricePaise()).sum(); }
        void pay() {
            if (status != Status.PLACED) throw new IllegalStateException("cannot pay a " + status + " order");
            status = Status.PAID;
        }
        void cancel() {
            if (status == Status.CANCELLED) throw new IllegalStateException("already cancelled");
            status = Status.CANCELLED;
        }
        Order copy() { Order o = new Order(id, customer, lines); o.status = status; return o; }
    }

    /* the repository: shaped like a collection of orders, not like a table */
    interface OrderRepository {
        Optional<Order> findById(String id);
        List<Order> findByCustomer(String customer);
        void save(Order order);                 // insert or update: the caller does not care which
        String nextId();
    }

    static final class InMemoryOrderRepository implements OrderRepository {
        private final Map<String, Order> rows = new HashMap<>();
        private int seq = 0;
        public Optional<Order> findById(String id) {
            return Optional.ofNullable(rows.get(id)).map(Order::copy);   // a fresh object, like a database
        }
        public List<Order> findByCustomer(String c) {
            return rows.values().stream().filter(o -> o.customer().equals(c)).map(Order::copy).toList();
        }
        public void save(Order o) { rows.put(o.id(), o.copy()); }
        public String nextId() { return "O-" + (++seq); }
        int size() { return rows.size(); }
    }

    /* an in-memory fake that hands out the stored object itself: a trap */
    static final class SharingRepository implements OrderRepository {
        private final Map<String, Order> rows = new HashMap<>();
        public Optional<Order> findById(String id) { return Optional.ofNullable(rows.get(id)); }
        public List<Order> findByCustomer(String c) { return List.of(); }
        public void save(Order o) { rows.put(o.id(), o); }
        public String nextId() { return "X-" + rows.size(); }
    }

    /* the application service uses only the interface */
    static final class OrderService {
        private final OrderRepository orders;
        OrderService(OrderRepository orders) { this.orders = orders; }

        String place(String customer, List<Line> lines) {
            Order o = new Order(orders.nextId(), customer, lines);
            orders.save(o);
            return o.id();
        }
        void pay(String id) {
            Order o = orders.findById(id).orElseThrow(() -> new IllegalArgumentException("no order " + id));
            o.pay();                            // the rule lives in Order
            orders.save(o);
        }
        void payButForgetToSave(String id) { orders.findById(id).orElseThrow().pay(); }   // a bug
    }

    /* every implementation must pass this; run it on the fake here, on the database in CI */
    static void contract(OrderRepository repo) {
        String id = repo.nextId();
        Order o = new Order(id, "asha", List.of(new Line("TEA", 2, 25_000)));
        repo.save(o);
        Order back = repo.findById(id).orElseThrow();
        assert back.totalPaise() == 50_000 && back.status() == Status.PLACED;
        back.pay();
        assert repo.findById(id).orElseThrow().status() == Status.PLACED : "a change is stored only by save";
        repo.save(back);
        assert repo.findById(id).orElseThrow().status() == Status.PAID;
        assert repo.findById("nope").isEmpty();
        assert repo.findByCustomer("asha").size() == 1;
    }

    /* ---------------- the DAO alternative: one method per statement, rows in and out ---------------- */
    record OrderRow(String id, String customer, String status) {}
    record LineRow(String orderId, String sku, int qty, long pricePaise) {}

    static final class OrderDao {
        final Map<String, OrderRow> orderTable = new HashMap<>();
        final List<LineRow> lineTable = new ArrayList<>();
        final List<String> sqlLog = new ArrayList<>();
        void insertOrder(OrderRow r) { orderTable.put(r.id(), r); sqlLog.add("INSERT INTO orders ..."); }
        void insertLine(LineRow r) { lineTable.add(r); sqlLog.add("INSERT INTO order_lines ..."); }
        void updateStatus(String id, String status) {
            OrderRow r = orderTable.get(id);
            orderTable.put(id, new OrderRow(id, r.customer(), status));
            sqlLog.add("UPDATE orders SET status = ? WHERE id = ?");
        }
        List<LineRow> selectLines(String orderId) {
            sqlLog.add("SELECT * FROM order_lines WHERE order_id = ?");
            return lineTable.stream().filter(l -> l.orderId().equals(orderId)).toList();
        }
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // the service is tested with no database at all
        InMemoryOrderRepository repo = new InMemoryOrderRepository();
        OrderService svc = new OrderService(repo);
        String id = svc.place("asha", List.of(new Line("TEA", 2, 25_000), new Line("MUG", 1, 39_900)));
        svc.pay(id);
        assert repo.findById(id).orElseThrow().status() == Status.PAID;
        assert repo.findById(id).orElseThrow().totalPaise() == 89_900;
        try { svc.pay(id); assert false; } catch (IllegalStateException e) { /* the order's own rule */ }

        // the copying fake catches a forgotten save; the sharing fake hides it
        String id2 = svc.place("ravi", List.of(new Line("POT", 1, 99_900)));
        svc.payButForgetToSave(id2);
        assert repo.findById(id2).orElseThrow().status() == Status.PLACED;   // bug visible in the test

        SharingRepository sharing = new SharingRepository();
        OrderService svc2 = new OrderService(sharing);
        String id3 = svc2.place("ravi", List.of(new Line("POT", 1, 99_900)));
        svc2.payButForgetToSave(id3);
        assert sharing.findById(id3).orElseThrow().status() == Status.PAID;  // test passes, production would not

        // one contract, any implementation
        contract(new InMemoryOrderRepository());

        // the DAO: the service must assemble rows and can skip the rules
        OrderDao dao = new OrderDao();
        dao.insertOrder(new OrderRow("O-9", "meera", "PLACED"));
        dao.insertLine(new LineRow("O-9", "TEA", 1, 25_000));
        dao.updateStatus("O-9", "CANCELLED");
        dao.updateStatus("O-9", "PAID");                                     // nothing stops pay-after-cancel
        assert dao.orderTable.get("O-9").status().equals("PAID");
        long total = dao.selectLines("O-9").stream().mapToLong(l -> l.qty() * l.pricePaise()).sum();
        assert total == 25_000 && dao.sqlLog.size() == 5;

        System.out.println("service tested with an in-memory repository: place, pay, refuse a second pay");
        System.out.println("copying fake shows a forgotten save; a sharing fake hides it");
        System.out.println("contract check passed on the in-memory repository");
        System.out.println("DAO: pay after cancel went through, " + dao.sqlLog.size() + " statements");
        System.out.println("Repositories: OK");
    }
}
