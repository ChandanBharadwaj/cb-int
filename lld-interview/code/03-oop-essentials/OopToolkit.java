import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/* Page 03 · OOP essentials and the language toolkit.
   Every claim the page makes about Java behaviour is checked here with an assert:
   1. Encapsulation: an Account guards its own balance.
   2. Dynamic dispatch: overriding is chosen at run time, overloading at compile time.
   3. Fragile base class: a counting HashSet subclass counts addAll twice; the composed version does not.
   4. Equality: what a HashSet does when equals / hashCode are missing, and when a key changes.
   5. Defensive copies: a getter that leaks its list, an unmodifiable view, and a real copy.
   6. Java 21 tools: a record with a compact constructor, an enum with behaviour per constant,
      a sealed interface with an exhaustive switch, a default method, and bounded generics.
   Money is in paise (1 rupee = 100 paise) so the sums are exact. */
public class OopToolkit {

    /* ---------- 1. Encapsulation ---------- */
    static final class Account {
        private long balance;                       // nobody outside can set this

        void deposit(long paise) {
            if (paise <= 0) throw new IllegalArgumentException("deposit must be positive");
            balance += paise;
        }

        void withdraw(long paise) {
            if (paise <= 0) throw new IllegalArgumentException("withdraw must be positive");
            if (paise > balance) throw new IllegalStateException("insufficient funds");
            balance -= paise;
        }

        long balance() { return balance; }
    }

    /* ---------- 1b. Inheritance: an abstract class fixes the steps ---------- */
    abstract static class Report {
        // the fixed order of steps lives in one place
        final String render() {
            return "== " + title() + " ==\n" + body();
        }
        String title() { return "Report"; }      // a default a subclass may replace
        abstract String body();                  // every subclass must supply this
    }
    static final class SalesReport extends Report {
        @Override String title() { return "Sales"; }
        @Override String body()  { return "sales: 42"; }
    }

    /* ---------- 2. Overriding vs overloading (dynamic dispatch) ---------- */
    static class Animal {
        String sound() { return "..."; }
    }
    static class Dog extends Animal {
        @Override String sound() { return "woof"; }
        String fetch() { return "fetching"; }
    }
    static class Puppy extends Dog {
        @Override String sound() { return "yip"; }
    }
    // Two overloads: the compiler picks one from the DECLARED type of the argument.
    static String greet(Animal a) { return "greet(Animal)"; }
    static String greet(Dog d) { return "greet(Dog)"; }

    /* ---------- 3. Fragile base class ---------- */
    // Inheritance for reuse: depends on how HashSet.addAll is written inside.
    static final class CountingSetByInheritance<E> extends HashSet<E> {
        int added;
        @Override public boolean add(E e) { added++; return super.add(e); }
        @Override public boolean addAll(Collection<? extends E> c) {
            added += c.size();
            return super.addAll(c);                 // HashSet's addAll calls add(): counted again
        }
    }
    // Composition: holds a Set and forwards to it; only the Set interface matters.
    static final class CountingSet<E> {
        private final Set<E> inner = new HashSet<>();
        int added;
        boolean add(E e) { added++; return inner.add(e); }
        boolean addAll(Collection<? extends E> c) { added += c.size(); return inner.addAll(c); }
        int size() { return inner.size(); }
    }

    /* ---------- 4. Equality ---------- */
    // equals overridden, hashCode forgotten
    static final class MoneyNoHash {
        final long paise; final String currency;
        MoneyNoHash(long paise, String currency) { this.paise = paise; this.currency = currency; }
        @Override public boolean equals(Object o) {
            return o instanceof MoneyNoHash m && m.paise == paise && m.currency.equals(currency);
        }
    }
    // hashCode overridden, equals forgotten
    static final class MoneyNoEquals {
        final long paise; final String currency;
        MoneyNoEquals(long paise, String currency) { this.paise = paise; this.currency = currency; }
        @Override public int hashCode() { return Objects.hash(paise, currency); }
    }
    // A value object: equal when all fields are equal. The record writes equals and hashCode.
    record Money(long paise, String currency) {
        Money {                                     // compact constructor: checks before fields are set
            Objects.requireNonNull(currency, "currency");
            if (paise < 0) throw new IllegalArgumentException("negative money");
        }
        Money plus(Money other) {
            if (!currency.equals(other.currency)) throw new IllegalArgumentException("currency mismatch");
            return new Money(paise + other.paise, currency);
        }
    }
    // An entity: equal when the id is equal, whatever its other fields say right now.
    static final class Customer {
        private final String id;
        private String email;                       // can change; identity does not
        Customer(String id, String email) { this.id = id; this.email = email; }
        void changeEmail(String e) { this.email = e; }
        String email() { return email; }
        @Override public boolean equals(Object o) { return o instanceof Customer c && c.id.equals(id); }
        @Override public int hashCode() { return id.hashCode(); }
    }
    // A mutable key: hashCode depends on a field that can change.
    static final class MutableKey {
        int x;
        MutableKey(int x) { this.x = x; }
        @Override public boolean equals(Object o) { return o instanceof MutableKey m && m.x == x; }
        @Override public int hashCode() { return Integer.hashCode(x); }
    }

    /* ---------- 5. Defensive copies ---------- */
    static final class LeakyOrder {
        private final List<String> items = new ArrayList<>();
        void addItem(String item) { items.add(item); }
        List<String> items() { return items; }          // hands out the real list
    }
    static final class ViewOrder {
        private final List<String> items = new ArrayList<>();
        void addItem(String item) { items.add(item); }
        List<String> items() { return Collections.unmodifiableList(items); } // read-only window
    }
    static final class SafeOrder {
        private final List<String> items;
        SafeOrder(List<String> start) { this.items = new ArrayList<>(start); } // copy in
        void addItem(String item) { items.add(item); }
        List<String> items() { return List.copyOf(items); }                    // copy out
    }

    /* ---------- 6a. Enum with fields and behaviour per constant ---------- */
    enum Shipping {
        STANDARD(5) {
            long cost(int kg) { return 4_000 + 1_000L * kg; }   // ₹40 + ₹10 per kg
        },
        EXPRESS(1) {
            long cost(int kg) { return 9_000 + 2_000L * kg; }   // ₹90 + ₹20 per kg
        },
        PICKUP(0) {
            long cost(int kg) { return 0; }
        };

        final int days;
        Shipping(int days) { this.days = days; }
        abstract long cost(int kg);                  // every constant must implement it
    }

    /* ---------- 6b. Sealed interface + exhaustive switch ---------- */
    sealed interface Payment permits Card, Wallet, Upi {}
    record Card(String last4, long amount) implements Payment {}
    record Wallet(String id, long amount) implements Payment {}
    record Upi(String handle, long amount) implements Payment {}

    static long fee(Payment p) {
        return switch (p) {                          // no default: the compiler checks every case
            case Card c -> c.amount() * 2 / 100;     // 2% card fee
            case Wallet w -> 0;
            case Upi u -> 0;
        };
    }
    // Record patterns (Java 21) take the fields out in the case itself.
    static String describe(Payment p) {
        return switch (p) {
            case Card(String last4, long amount) -> "card ending " + last4;
            case Wallet(String id, long amount) -> "wallet " + id;
            case Upi(String handle, long amount) -> "UPI " + handle;
        };
    }

    /* ---------- 6c. Default method ---------- */
    interface Notifier {
        String send(String to, String msg);
        default List<String> sendAll(List<String> to, String msg) {   // new method, old classes still compile
            List<String> out = new ArrayList<>();
            for (String t : to) out.add(send(t, msg));
            return out;
        }
    }
    static final class SmsNotifier implements Notifier {
        public String send(String to, String msg) { return "SMS to " + to + ": " + msg; }
    }
    static final class EmailNotifier implements Notifier {
        public String send(String to, String msg) { return "Mail to " + to + ": " + msg; }
    }

    /* ---------- 6d. Generics in an API ---------- */
    interface Priced { long price(); }
    record Item(String name, long price) implements Priced, Comparable<Item> {
        public int compareTo(Item o) { return Long.compare(price, o.price); }
    }
    // "a list of anything that is Priced": accepts List<Item>, List<Priced>, ...
    static long total(List<? extends Priced> items) {
        long sum = 0;
        for (Priced p : items) sum += p.price();
        return sum;
    }
    // T must be comparable to itself; the result has the caller's exact type.
    static <T extends Comparable<T>> T max(List<? extends T> xs) {
        if (xs.isEmpty()) throw new IllegalArgumentException("empty list");
        T best = xs.get(0);
        for (T x : xs) if (x.compareTo(best) > 0) best = x;
        return best;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. Encapsulation: the only way to change the balance goes through the rules.
        Account acc = new Account();
        acc.deposit(50_000);
        acc.withdraw(20_000);
        assert acc.balance() == 30_000;
        boolean refused = false;
        try { acc.withdraw(1_000_000); } catch (IllegalStateException e) { refused = true; }
        assert refused && acc.balance() == 30_000;

        // 1b. Inheritance: the base class owns the steps, the subclass fills them in.
        assert new SalesReport().render().equals("== Sales ==\nsales: 42");

        // 2. Dispatch: the object decides which override runs; the declared type decides the overload.
        Animal a = new Dog();
        assert a.sound().equals("woof");            // run time: the object is a Dog
        assert greet(a).equals("greet(Animal)");    // compile time: a is declared Animal
        assert greet((Dog) a).equals("greet(Dog)");
        Animal p = new Puppy();
        assert p.sound().equals("yip");             // the nearest override wins
        Dog d = new Puppy();
        assert d.fetch().equals("fetching") && greet(d).equals("greet(Dog)");
        System.out.println("dispatch: Animal a = new Dog(); a.sound() = " + a.sound() + ", greet(a) = " + greet(a));

        // 3. Fragile base class: same call, two designs.
        CountingSetByInheritance<String> inh = new CountingSetByInheritance<>();
        inh.addAll(List.of("a", "b", "c"));
        CountingSet<String> comp = new CountingSet<>();
        comp.addAll(List.of("a", "b", "c"));
        assert inh.size() == 3 && inh.added == 6;   // counted twice: addAll + 3 x add
        assert comp.size() == 3 && comp.added == 3;
        System.out.println("fragile base: inheritance counts " + inh.added + ", composition counts " + comp.added);

        // 4. Equality in a HashSet.
        Set<MoneyNoHash> s1 = new HashSet<>();
        s1.add(new MoneyNoHash(50_000, "INR"));
        // equal objects, but different identity hash codes: almost always a different bucket
        assert new MoneyNoHash(50_000, "INR").equals(new MoneyNoHash(50_000, "INR"));
        assert !s1.contains(new MoneyNoHash(50_000, "INR"));

        Set<MoneyNoEquals> s2 = new HashSet<>();
        s2.add(new MoneyNoEquals(50_000, "INR"));
        s2.add(new MoneyNoEquals(50_000, "INR"));   // same bucket, but equals says "different object"
        assert s2.size() == 2;

        Set<Money> s3 = new HashSet<>();
        s3.add(new Money(50_000, "INR"));
        s3.add(new Money(50_000, "INR"));
        assert s3.size() == 1 && s3.contains(new Money(50_000, "INR"));
        assert new Money(100, "INR").plus(new Money(250, "INR")).equals(new Money(350, "INR"));
        boolean negRefused = false;
        try { new Money(-1, "INR"); } catch (IllegalArgumentException e) { negRefused = true; }
        assert negRefused;

        Customer c1 = new Customer("C-7", "asha@old.example");
        Map<Customer, String> tier = new HashMap<>();
        tier.put(c1, "gold");
        c1.changeEmail("asha@new.example");         // the entity changed, its identity did not
        assert tier.get(new Customer("C-7", "anything")).equals("gold");

        MutableKey key = new MutableKey(1);
        Set<MutableKey> s4 = new HashSet<>();
        s4.add(key);
        key.x = 9;                                  // the key now hashes to a different bucket
        assert !s4.contains(key) && !s4.contains(new MutableKey(1)) && s4.size() == 1;
        System.out.println("equality: no hashCode -> lookup fails; no equals -> 2 copies; record -> 1");

        // 5. Defensive copies.
        LeakyOrder leaky = new LeakyOrder();
        leaky.addItem("Dosa");
        leaky.items().add("Free cake");             // the caller changed the order from outside
        assert leaky.items().size() == 2;

        ViewOrder view = new ViewOrder();
        view.addItem("Dosa");
        List<String> seen = view.items();
        boolean uoe = false;
        try { seen.add("Free cake"); } catch (UnsupportedOperationException e) { uoe = true; }
        view.addItem("Tea");
        assert uoe && seen.size() == 2;             // a view: the caller cannot write, but sees later changes

        List<String> start = new ArrayList<>(List.of("Dosa"));
        SafeOrder safe = new SafeOrder(start);
        start.add("Free cake");                     // changing the caller's list does not reach the order
        List<String> snap = safe.items();
        safe.addItem("Tea");
        assert safe.items().equals(List.of("Dosa", "Tea")) && snap.equals(List.of("Dosa"));
        boolean uoe2 = false;
        try { snap.add("x"); } catch (UnsupportedOperationException e) { uoe2 = true; }
        assert uoe2;
        System.out.println("copies: leaky order now has " + leaky.items() + ", safe order has " + safe.items());

        // 6a. Enum with behaviour.
        assert Shipping.STANDARD.cost(2) == 6_000 && Shipping.EXPRESS.cost(2) == 13_000;
        assert Shipping.PICKUP.cost(50) == 0 && Shipping.EXPRESS.days == 1;
        assert Shipping.values().length == 3 && Shipping.valueOf("EXPRESS") == Shipping.EXPRESS;

        // 6b. Sealed interface + exhaustive switch.
        assert fee(new Card("4242", 10_000)) == 200;
        assert fee(new Upi("asha@bank", 10_000)) == 0;
        assert describe(new Card("4242", 1)).equals("card ending 4242");
        assert Payment.class.isSealed() && Payment.class.getPermittedSubclasses().length == 3;

        // 6c. Default method.
        List<String> sent = new SmsNotifier().sendAll(List.of("A", "B"), "hi");
        assert sent.equals(List.of("SMS to A: hi", "SMS to B: hi"));
        // Polymorphism: one loop, each object runs its own send.
        List<String> out = new ArrayList<>();
        for (Notifier n : List.of(new SmsNotifier(), new EmailNotifier())) out.add(n.send("asha", "Order 42 is on its way"));
        assert out.get(1).equals("Mail to asha: Order 42 is on its way");

        // 6d. Generics.
        List<Item> cart = List.of(new Item("pen", 1_000), new Item("book", 25_000));
        assert total(cart) == 26_000;               // List<Item> is accepted by List<? extends Priced>
        Item top = max(cart);                       // the result is an Item, no cast needed
        assert top.name().equals("book");

        System.out.println("OopToolkit: OK");
    }
}
