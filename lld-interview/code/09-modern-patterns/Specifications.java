import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;

/* Page 09 · Modern code patterns: specification.
   Before       the rule "big unpaid orders" is written as an if in a service, as a stream filter
                in a report and as SQL in a repository; the three copies drift.
   Spec         a business rule as an object with isSatisfiedBy(order); and / or / not build new
                rules from old ones. Each leaf also knows its SQL, so one rule object answers both
                "does this order match?" and "fetch every order that matches".
   Parameters   values travel as ? placeholders, never pasted into the SQL text.
   main() asserts each claim the page makes, including that the in-memory answer and the
   SQL text come from the same rule. (The Python version runs the SQL in sqlite3.) */
public class Specifications {

    enum Status { PAID, PENDING, CANCELLED }
    enum Payment { CARD, UPI, COD }

    record ShopOrder(String id, Status status, long totalPaise, Payment payment, String city) {}

    /* a WHERE fragment with its parameters */
    record Where(String sql, List<Object> params) {
        static Where join(Where a, String op, Where b) {
            List<Object> p = new ArrayList<>(a.params); p.addAll(b.params);
            return new Where("(" + a.sql + " " + op + " " + b.sql + ")", List.copyOf(p));
        }
    }

    interface Spec<T> {
        boolean isSatisfiedBy(T t);
        Where where();

        default Spec<T> and(Spec<T> other) {
            Spec<T> self = this;
            return new Spec<>() {
                public boolean isSatisfiedBy(T t) { return self.isSatisfiedBy(t) && other.isSatisfiedBy(t); }
                public Where where() { return Where.join(self.where(), "AND", other.where()); }
            };
        }
        default Spec<T> or(Spec<T> other) {
            Spec<T> self = this;
            return new Spec<>() {
                public boolean isSatisfiedBy(T t) { return self.isSatisfiedBy(t) || other.isSatisfiedBy(t); }
                public Where where() { return Where.join(self.where(), "OR", other.where()); }
            };
        }
        default Spec<T> not() {
            Spec<T> self = this;
            return new Spec<>() {
                public boolean isSatisfiedBy(T t) { return !self.isSatisfiedBy(t); }
                public Where where() { return new Where("NOT " + self.where().sql(), self.where().params()); }
            };
        }
        static <T> Spec<T> leaf(Predicate<T> test, String sql, Object... params) {
            return new Spec<>() {
                public boolean isSatisfiedBy(T t) { return test.test(t); }
                public Where where() { return new Where(sql, List.of(params)); }
            };
        }
    }

    /* the business vocabulary: each rule written once */
    static final class OrderSpecs {
        static Spec<ShopOrder> paid() {
            return Spec.leaf(o -> o.status() == Status.PAID, "status = ?", "PAID");
        }
        static Spec<ShopOrder> totalAtLeast(long paise) {
            return Spec.leaf(o -> o.totalPaise() >= paise, "total_paise >= ?", paise);
        }
        static Spec<ShopOrder> cashOnDelivery() {
            return Spec.leaf(o -> o.payment() == Payment.COD, "payment = ?", "COD");
        }
        static Spec<ShopOrder> inCity(String city) {
            return Spec.leaf(o -> o.city().equals(city), "city = ?", city);
        }
    }

    /* one repository method serves every combination */
    static final class InMemoryShopOrders {
        final List<ShopOrder> rows;
        InMemoryShopOrders(List<ShopOrder> rows) { this.rows = rows; }
        List<String> findAll(Spec<ShopOrder> spec) {
            return rows.stream().filter(spec::isSatisfiedBy).map(ShopOrder::id).toList();
        }
    }

    static String select(Spec<ShopOrder> spec) { return "SELECT id FROM orders WHERE " + spec.where().sql(); }

    static final List<ShopOrder> DATA = List.of(
            new ShopOrder("O-1", Status.PAID, 120_000, Payment.CARD, "Pune"),
            new ShopOrder("O-2", Status.PENDING, 45_000, Payment.COD, "Pune"),
            new ShopOrder("O-3", Status.PAID, 30_000, Payment.UPI, "Mumbai"),
            new ShopOrder("O-4", Status.CANCELLED, 150_000, Payment.CARD, "Delhi"),
            new ShopOrder("O-5", Status.PAID, 99_900, Payment.COD, "Mumbai"),
            new ShopOrder("O-6", Status.PENDING, 210_000, Payment.UPI, "Pune"),
            new ShopOrder("O-7", Status.PAID, 250_000, Payment.COD, "Delhi"),
            new ShopOrder("O-8", Status.PENDING, 15_000, Payment.CARD, "Mumbai"));

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        InMemoryShopOrders orders = new InMemoryShopOrders(DATA);
        Spec<ShopOrder> big = OrderSpecs.totalAtLeast(100_000);              // ₹1,000 or more

        // big and not paid: the orders someone should chase
        Spec<ShopOrder> chase = big.and(OrderSpecs.paid().not());
        assert orders.findAll(chase).equals(List.of("O-4", "O-6"));
        assert select(chase).equals("SELECT id FROM orders WHERE (total_paise >= ? AND NOT status = ?)");
        assert chase.where().params().equals(List.of(100_000L, "PAID"));

        // paid cash-on-delivery orders, or anything in Pune
        Spec<ShopOrder> mix = OrderSpecs.paid().and(OrderSpecs.cashOnDelivery()).or(OrderSpecs.inCity("Pune"));
        assert orders.findAll(mix).equals(List.of("O-1", "O-2", "O-5", "O-6", "O-7"));
        assert mix.where().sql().equals("((status = ? AND payment = ?) OR city = ?)");

        // the same object checks a single order in a rule: no second copy of the logic
        ShopOrder o7 = DATA.get(6);
        assert OrderSpecs.paid().and(OrderSpecs.cashOnDelivery()).isSatisfiedBy(o7);
        assert !chase.isSatisfiedBy(o7);

        // a value with a quote stays a parameter, never part of the SQL text
        Spec<ShopOrder> odd = OrderSpecs.inCity("Pune' OR '1'='1");
        assert odd.where().sql().equals("city = ?") && orders.findAll(odd).isEmpty();

        System.out.println("big and not paid -> " + orders.findAll(chase) + "  " + select(chase));
        System.out.println("(paid and COD) or Pune -> " + orders.findAll(mix));
        System.out.println("one rule object answers isSatisfiedBy and builds the WHERE clause");
        System.out.println("Specifications: OK");
    }
}
