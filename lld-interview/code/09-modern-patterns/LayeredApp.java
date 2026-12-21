import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/* Page 09 · Modern code patterns: a layered mini-app, wired as ports and adapters.
   Controller   turns an HTTP-shaped request (a map of strings) into a command, and an outcome or
                exception into a status code. No business rules.
   Service      one method per use case: load, ask the domain, save. The transaction would start here.
   Domain       Order and its rules (cash on delivery only up to ₹5,000). Knows nothing about HTTP or
                storage. It owns the OrderRepository interface (a port).
   Adapter      InMemoryOrderStore implements the port; a JPA one would too.
   Arch test    reflection lists the types each class mentions and asserts that no domain class
                mentions a controller or adapter type; a deliberately bad class is caught.
   main() asserts each claim the page makes. */
public class LayeredApp {

    /* ================= domain (inner ring): rules and the port it needs ================= */
    enum Payment { CARD, UPI, COD }

    static final class Order {
        static final long COD_LIMIT_PAISE = 500_000;                 // ₹5,000
        final String id, customer; final long totalPaise; final Payment payment;
        Order(String id, String customer, long totalPaise, Payment payment) {
            if (totalPaise <= 0) throw new IllegalArgumentException("total must be positive");
            if (payment == Payment.COD && totalPaise > COD_LIMIT_PAISE)
                throw new IllegalArgumentException("cash on delivery only up to ₹5,000");
            this.id = id; this.customer = customer; this.totalPaise = totalPaise; this.payment = payment;
        }
    }

    interface OrderRepository {                                     // a port, owned by the domain
        void save(Order o);
        Optional<Order> findById(String id);
        String nextId();
    }

    /* ================= application service: one method per use case ================= */
    record PlaceOrder(String customer, long totalPaise, Payment payment) {}

    static final class OrderApplicationService {
        private final OrderRepository orders;
        OrderApplicationService(OrderRepository orders) { this.orders = orders; }
        String place(PlaceOrder cmd) {                              // @Transactional would go here
            Order o = new Order(orders.nextId(), cmd.customer(), cmd.totalPaise(), cmd.payment());
            orders.save(o);
            return o.id;
        }
        Optional<Order> find(String id) { return orders.findById(id); }
    }

    /* ================= controller (outer ring): HTTP in, HTTP out ================= */
    record Response(int status, String body) {}

    static final class OrderController {
        private final OrderApplicationService service;
        OrderController(OrderApplicationService service) { this.service = service; }

        Response post(Map<String, String> body) {                  // POST /orders
            String customer = body.get("customer"), total = body.get("totalPaise"), pay = body.get("payment");
            if (customer == null || total == null || pay == null) return new Response(400, "missing field");
            long paise;
            Payment p;
            try { paise = Long.parseLong(total); p = Payment.valueOf(pay); }
            catch (IllegalArgumentException e) { return new Response(400, "bad field"); }
            try { return new Response(201, service.place(new PlaceOrder(customer, paise, p))); }
            catch (IllegalArgumentException e) { return new Response(422, e.getMessage()); }
        }
        Response get(String id) {                                   // GET /orders/{id}
            return service.find(id).map(o -> new Response(200, o.id + " " + o.totalPaise))
                    .orElse(new Response(404, "no order " + id));
        }
    }

    /* ================= adapter (outer ring): storage ================= */
    static final class InMemoryOrderStore implements OrderRepository {
        private final Map<String, Order> rows = new HashMap<>();
        private int seq;
        public void save(Order o) { rows.put(o.id, o); }
        public Optional<Order> findById(String id) { return Optional.ofNullable(rows.get(id)); }
        public String nextId() { return "O-" + (++seq); }
    }

    /* a domain class that reached outwards: the kind of import the arch test catches */
    static final class BadOrderView {
        final Order order;
        BadOrderView(Order o) { order = o; }
        Response toResponse() { return new Response(200, order.id); }  // domain -> controller type
    }

    /* ================= a tiny architecture test ================= */
    static Set<Class<?>> mentions(Class<?> c) {
        Set<Class<?>> out = new LinkedHashSet<>();
        for (Field f : c.getDeclaredFields()) out.add(f.getType());
        for (Constructor<?> k : c.getDeclaredConstructors()) out.addAll(List.of(k.getParameterTypes()));
        for (Method m : c.getDeclaredMethods()) { out.add(m.getReturnType()); out.addAll(List.of(m.getParameterTypes())); }
        return out;
    }

    static List<String> violations(Map<Class<?>, String> layerOf) {
        Map<String, Set<String>> allowed = Map.of(
                "controller", Set.of("controller", "service", "domain"),
                "service", Set.of("service", "domain"),
                "domain", Set.of("domain"),
                "adapter", Set.of("adapter", "domain"));
        List<String> bad = new ArrayList<>();
        layerOf.forEach((c, layer) -> {
            for (Class<?> used : mentions(c)) {
                String target = layerOf.get(used);
                if (target != null && !allowed.get(layer).contains(target))
                    bad.add(c.getSimpleName() + " (" + layer + ") -> " + used.getSimpleName() + " (" + target + ")");
            }
        });
        return bad;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // composition root: the outer ring is built last and knows everything
        OrderController api = new OrderController(new OrderApplicationService(new InMemoryOrderStore()));

        Response ok = api.post(Map.of("customer", "asha", "totalPaise", "49900", "payment", "UPI"));
        assert ok.status() == 201 && ok.body().equals("O-1");
        assert api.get("O-1").equals(new Response(200, "O-1 49900"));
        assert api.get("O-9").status() == 404;
        assert api.post(Map.of("customer", "asha")).status() == 400;                        // controller: shape
        assert api.post(Map.of("customer", "ravi", "totalPaise", "x", "payment", "UPI")).status() == 400;
        Response cod = api.post(Map.of("customer", "ravi", "totalPaise", "700000", "payment", "COD"));
        assert cod.status() == 422 && cod.body().contains("₹5,000");                        // domain: rule

        // the domain rule holds whoever calls it: no controller needed to test it
        try { new Order("T-1", "t", 600_000, Payment.COD); assert false; } catch (IllegalArgumentException e) { }

        Map<Class<?>, String> layers = new HashMap<>();
        layers.put(OrderController.class, "controller"); layers.put(Response.class, "controller");
        layers.put(OrderApplicationService.class, "service"); layers.put(PlaceOrder.class, "service");
        layers.put(Order.class, "domain"); layers.put(Payment.class, "domain"); layers.put(OrderRepository.class, "domain");
        layers.put(InMemoryOrderStore.class, "adapter");
        assert violations(layers).isEmpty() : violations(layers);

        layers.put(BadOrderView.class, "domain");
        List<String> bad = violations(layers);
        assert bad.equals(List.of("BadOrderView (domain) -> Response (controller)")) : bad;

        System.out.println("POST /orders -> 201 O-1; missing field -> 400; COD over Rs 5,000 -> 422");
        System.out.println("arch test: no violations; then caught " + bad.get(0));
        System.out.println("LayeredApp: OK");
    }
}
