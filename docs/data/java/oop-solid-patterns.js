IA.register({
  track: 'java',
  slug: 'oop-solid-patterns',
  title: 'SOLID & design patterns',
  tagline: '<b>SOLID</b> is five rules for code that is easy to change: one reason to change per class, extend without editing, honest subtypes, small interfaces, and depending on abstractions. <b>Design patterns</b> are named, reusable shapes (Singleton, Factory, Builder, Strategy, Observer, Decorator, Adapter, Template method). In Spring most of them are already built in.',
  tldr: {
    problem: 'Interviewers ask you to name a principle, spot the violation in a snippet and fix it, or write a thread-safe Singleton. Many candidates recite definitions but can’t show the before/after, or don’t see that Spring beans, proxies and events are these patterns.',
    model: 'Most of SOLID and most patterns come down to one move: <b>put an interface between the code that decides and the code that does</b>, then plug implementations in (by constructor, lambda, map or container). Composition over inheritance is the default.',
    hook: '“Where do you see these patterns in Spring?” Singleton = default bean scope. Factory = <code>@Bean</code> methods / <code>BeanFactory</code>. Decorator/Proxy = <code>@Transactional</code>, <code>@Cacheable</code>. Observer = <code>ApplicationEvent</code> + <code>@EventListener</code>. Template method = <code>JdbcTemplate</code>. Strategy = injecting a <code>List</code> or <code>Map</code> of beans behind one interface.',
    facts: [
      { v: '23', l: 'patterns in the 1994 “Gang of Four” book, grouped as creational, structural and behavioural' },
      { v: 'volatile', l: 'is required for correct double-checked locking; it works since the Java 5 memory model (JSR-133)' },
      { v: 'enum', l: 'singletons are protected by the JVM against reflective construction and duplicate deserialization (Effective Java, item 3)' }
    ]
  },
  intro: {
    what: '<b>SOLID</b> is five design guidelines. <b>S</b>ingle responsibility: a class has one reason to change. <b>O</b>pen/closed: add features by adding code, not editing working code. <b>L</b>iskov substitution: a subtype must work wherever its parent does. <b>I</b>nterface segregation: many small interfaces beat one fat one. <b>D</b>ependency inversion: depend on interfaces and receive implementations from outside. <b>Design patterns</b> are common solutions with names, so a team can say “wrap it in a decorator” and everyone knows the shape.',
    analogy: { icon: '🧰', title: 'A workshop with standard sockets', text: 'Good workshops don’t hard-wire a drill to the wall (DIP). Each tool does one job (SRP). New tools plug into the same socket (OCP). A cordless drill must still drill (LSP). The kitchen doesn’t need the welder’s socket (ISP). Patterns are the jigs everyone recognises: an adapter plug, an extension cable that adds a fuse (decorator), a doorbell that rings every listener (observer).' },
    steps: [
      { t: 'Spot the change axis', d: 'Ask “what will change, and why?”. Separate things that change for different reasons (SRP).', code: 'class OrderService {\n    // tax + DB + email in one class = three reasons to change\n}' },
      { t: 'Put an interface on it', d: 'Callers depend on the interface; implementations vary (OCP, DIP).', code: 'interface Notifier { void notify(String to, String body); }' },
      { t: 'Inject, don’t new', d: 'Receive the implementation through the constructor. Spring does the wiring.', code: 'class SignupService {\n    private final Notifier notifier;\n    SignupService(Notifier n) { this.notifier = n; }\n}' },
      { t: 'Pick a pattern for the shape', d: 'Creating objects: Factory, Builder, Singleton. Wrapping: Decorator, Adapter. Varying behaviour: Strategy, Template method, Observer.' },
      { t: 'Prefer lambdas for one-method patterns', d: 'Strategy, Observer and simple factories often need no class at all in Java 8+.', code: 'Map<String, Supplier<Notifier>> factory = Map.of("sms", SmsNotifier::new);' }
    ],
    terms: [
      ['SOLID', 'SRP, OCP, LSP, ISP, DIP: five guidelines for code that is easy to change.'],
      ['creational', 'Patterns about creating objects: Singleton, Factory, Builder.'],
      ['structural', 'Patterns about wrapping and combining objects: Decorator, Adapter, Proxy.'],
      ['behavioural', 'Patterns about varying behaviour and communication: Strategy, Observer, Template method.'],
      ['composition', 'Building behaviour by holding other objects (has-a) instead of extending them (is-a).'],
      ['dependency injection', 'Passing an object its collaborators from outside, usually through the constructor.']
    ]
  },
  visual: {
    title: 'DIP wiring, Singleton locking, Decorator chain and Observer fan-out',
    caption: 'Pick a pattern and press <b>Play</b> or <b>Step</b>. <b>DIP + OCP</b> wires one service to two implementations. <b>Singleton (DCL)</b> races two threads through double-checked locking. <b>Decorator chain</b> sends a call through logging and caching wrappers. <b>Observer</b> notifies three listeners, one of which fails.'
  },
  gotchas: [
    { trap: 'Double-checked locking without volatile', code: `private static Config instance;           // missing volatile
static Config get() {
    if (instance == null) {
        synchronized (Config.class) {
            if (instance == null) instance = new Config();
        }
    }
    return instance;                       // may be half-constructed!
}`, why: 'Without <code>volatile</code> there is no happens-before edge between the writer and an unlocked reader. The JIT or CPU may publish the reference before the constructor’s field writes are visible.', fix: 'Add <code>volatile</code>, or better use the holder idiom or an <code>enum</code>. In Spring, just make it a bean.' },
    { trap: 'Hand-rolled singletons inside a Spring app', code: `@Service
class PricingService {
    private final RateCache cache = RateCache.getInstance();   // hidden global
}`, why: 'A static singleton is invisible to the container: you can’t swap it in tests, configure it per profile, or have Spring manage its lifecycle. It is global mutable state with extra steps.', fix: 'Make it a <code>@Component</code>/<code>@Bean</code> (singleton scope by default) and inject it through the constructor.' },
    { trap: 'Observer leaks and self-removal during notify', code: `List<Listener> ls = new ArrayList<>();
for (Listener l : ls) l.on(e);   // a listener calls ls.remove(this)
// -> ConcurrentModificationException, or listeners silently skipped`, why: 'Modifying an <code>ArrayList</code> while iterating breaks the iterator. And listeners that are never removed keep their owners alive (memory leak).', fix: 'Use <code>CopyOnWriteArrayList</code> (iteration works on a snapshot), return an unsubscribe handle, and remove listeners when their owner shuts down.' },
    { trap: 'Builder that shares mutable state with what it builds', code: `Request build() { return new Request(url, headers); }   // same list!`, why: 'Reusing the builder changes objects that were already built, because they hold the builder’s list.', fix: 'Copy in <code>build()</code> (<code>List.copyOf</code>) or in the record’s compact constructor.' },
    { trap: 'Pattern for the sake of a pattern', code: `interface DiscountStrategyFactoryProvider { ... }   // for one if/else`, why: 'Every interface and indirection costs reading time. YAGNI: an <code>if</code> with two branches that never grows doesn’t need OCP.', fix: 'Introduce the abstraction when the second or third variant appears, or when you need a seam for tests. A lambda is often enough.' },
    { trap: '“Fixing” LSP with instanceof checks', code: `void resize(Rectangle r) {
    if (r instanceof Square) { ... } else { ... }
}`, why: 'Callers that need to know the real subtype prove the subtype isn’t substitutable. Every new subtype means editing callers (also breaks OCP).', fix: 'Change the hierarchy: immutable shapes, a sealed interface, or separate types that don’t pretend to be each other.' }
  ],
  scenarios: [
    { title: 'Every new payment provider is a risky deploy', symptom: 'Adding a provider touches <code>PaymentService</code>, a 600-line class with a <code>switch (provider)</code> in five methods. Two of the last three releases broke an existing provider.', diagnose: 'git log shows every provider change edits the same file. Tests for PayPal fail after a Stripe change.', cause: 'OCP and SRP violation: all variants live in one class, so changing one risks all.', fix: 'Extract a <code>PaymentProvider</code> interface with <code>supports(type)</code> and one <code>@Component</code> per provider. Inject <code>List&lt;PaymentProvider&gt;</code> and pick by <code>supports</code>. New providers are new classes only.', fixCode: `public interface PaymentProvider {
    boolean supports(String type);
    ChargeResult charge(ChargeRequest req);
}

@Service
class PaymentService {
    private final List<PaymentProvider> providers;
    PaymentService(List<PaymentProvider> providers) { this.providers = providers; }

    ChargeResult charge(ChargeRequest req) {
        return providers.stream().filter(p -> p.supports(req.type())).findFirst()
            .orElseThrow(() -> new IllegalArgumentException("no provider " + req.type()))
            .charge(req);
    }
}` },
    { title: 'Order flow fails when the analytics service is down', symptom: '<code>POST /orders</code> returns 500 whenever an analytics endpoint times out, even though orders are saved.', diagnose: 'The stack trace shows <code>AnalyticsClient.track</code> called directly from <code>OrderService.place</code> inside the transaction.', cause: 'The order service knows about every side effect (email, analytics, loyalty), so one failure aborts everything, and the transaction stays open during slow HTTP calls.', fix: 'Publish an <code>OrderPlaced</code> event (Observer). Side effects subscribe with <code>@TransactionalEventListener(phase = AFTER_COMMIT)</code>, optionally <code>@Async</code>, and handle their own errors.', fixCode: `@Service
class OrderService {
    private final ApplicationEventPublisher events;
    OrderService(ApplicationEventPublisher events) { this.events = events; }

    @Transactional
    public void place(Order o) {
        // ... save order ...
        events.publishEvent(new OrderPlaced(o.id()));
    }
}

@Component
class AnalyticsListener {
    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(OrderPlaced e) { /* call analytics; failures are logged, not propagated */ }
}` },
    { title: 'Unit tests need a real SMTP server', symptom: 'The signup test suite takes minutes and fails on CI without network access.', diagnose: '<code>SignupService</code> creates <code>new SmtpClient(host, port)</code> in its constructor.', cause: 'DIP violation: the high-level service depends on a concrete low-level class it creates itself.', fix: 'Introduce a <code>Notifier</code> interface, inject it, and give tests a fake or lambda. Production wiring stays in Spring config.', fixCode: `@Service
class SignupService {
    private final Notifier notifier;
    SignupService(Notifier notifier) { this.notifier = notifier; }
}

// test
var sent = new ArrayList<String>();
var svc = new SignupService((to, body) -> sent.add(to));` }
  ],
  puzzles: [
    { kind: 'predict', q: 'A one-shot listener removes itself while the subject iterates an <code>ArrayList</code>. What does this print?', code: `import java.util.ArrayList;
import java.util.List;

public class Main {
    interface Listener { void on(String e); }
    static final List<Listener> listeners = new ArrayList<>();

    public static void main(String[] args) {
        listeners.add(new Listener() {
            public void on(String e) {
                System.out.print("A");
                listeners.remove(this);          // one-shot listener
            }
        });
        listeners.add(e -> System.out.print("B"));
        for (Listener l : listeners) l.on("evt");
        System.out.println(" " + listeners.size());
    }
}`, options: ['AB 1', 'A 1', 'ConcurrentModificationException', 'AB 2'], answer: 1, explain: 'After A removes itself, the list size is 1 and the iterator’s cursor is 1. <code>hasNext()</code> checks <code>cursor != size</code>, which is false, so the loop ends quietly and <b>B is skipped</b>. (Remove from a longer list and you get a <code>ConcurrentModificationException</code> instead.) Use <code>CopyOnWriteArrayList</code> for listener lists.', run: true, expect: 'A 1' },
    { kind: 'predict', q: 'Two decorators, two orders. How many calls reach the counter?', code: `public class Main {
    interface Svc { int get(); }
    static int hits = 0;

    static Svc cached(Svc inner) {
        Integer[] memo = { null };
        return () -> memo[0] != null ? memo[0] : (memo[0] = inner.get());
    }
    static Svc counted(Svc inner) {
        return () -> { hits++; return inner.get(); };
    }

    public static void main(String[] args) {
        Svc base = () -> 42;
        Svc a = cached(counted(base));
        Svc b = counted(cached(base));
        for (int i = 0; i < 3; i++) { a.get(); }
        int afterA = hits;
        for (int i = 0; i < 3; i++) { b.get(); }
        System.out.println(afterA + " " + (hits - afterA));
    }
}`, options: ['3 3', '1 1', '1 3', '3 1'], answer: 2, explain: 'In <code>a</code> the cache is outermost, so only the first call goes through the counter: 1. In <code>b</code> the counter is outermost and counts every call before the cache answers: 3. Decorator order changes behaviour, just like the order of Spring proxies (e.g. retry outside or inside a transaction).', run: true, expect: '1 3' },
    { kind: 'predict', q: 'Holder-idiom singleton. In what order do things happen?', code: `public class Main {
    static class Config {
        static { System.out.print("[outer]"); }
        private Config() { System.out.print("[created]"); }
        private static class Holder { static final Config INSTANCE = new Config(); }
        static Config get() { return Holder.INSTANCE; }
        static void ping() { System.out.print("[ping]"); }
    }

    public static void main(String[] args) {
        Config.ping();
        System.out.print("[main]");
        Config a = Config.get();
        Config b = Config.get();
        System.out.println(a == b);
    }
}`, options: ['[outer][created][ping][main]true', '[outer][ping][main][created]true', '[ping][main][outer][created]true', '[outer][ping][main][created][created]false'], answer: 1, explain: 'Calling <code>ping()</code> initialises <code>Config</code> (static block), but not the nested <code>Holder</code>. <code>Holder</code> is initialised only on first access to <code>Holder.INSTANCE</code>, so the instance is created lazily, once, with JVM class-init guaranteeing thread safety.', run: true, expect: '[outer][ping][main][created]true' },
    { kind: 'predict', q: 'A builder is reused for a second request. What does this print?', code: `import java.util.ArrayList;
import java.util.List;

public class Main {
    record Request(String url, List<String> headers) {}

    static class Builder {
        private String url;
        private final List<String> headers = new ArrayList<>();
        Builder url(String u) { url = u; return this; }
        Builder header(String h) { headers.add(h); return this; }
        Request build() { return new Request(url, headers); }   // no copy!
    }

    public static void main(String[] args) {
        Builder b = new Builder().header("auth");
        Request r1 = b.url("/a").build();
        Request r2 = b.url("/b").header("trace").build();
        System.out.println(r1.url() + " " + r1.headers() + " | " + r2.url() + " " + r2.headers());
    }
}`, options: ['/a [auth] | /b [auth, trace]', '/a [auth, trace] | /b [auth, trace]', '/b [auth, trace] | /b [auth, trace]', '/a [auth] | /b [trace]'], answer: 1, explain: 'The <code>url</code> String was copied into each record, but both records hold the <b>same</b> <code>ArrayList</code> as the builder. Adding <code>trace</code> later changes r1 too. Fix: <code>List.copyOf(headers)</code> in <code>build()</code> or in the record’s compact constructor.', run: true, expect: '/a [auth, trace] | /b [auth, trace]' },
    { kind: 'concept', q: 'A <code>ReadOnlyRepository</code> implements <code>CrudRepository</code> and throws <code>UnsupportedOperationException</code> from <code>save</code> and <code>delete</code>. Which principles does this break?', options: ['Only SRP', 'ISP and LSP', 'Only DIP', 'OCP and DIP'], answer: 1, explain: 'ISP: the client was forced to depend on methods it can’t support. LSP: code holding a <code>CrudRepository</code> can’t safely call <code>save</code> on this subtype. Fix: split into <code>Reader</code>/<code>Writer</code> role interfaces.' },
    { kind: 'concept', q: 'How does a Spring singleton bean differ from a GoF Singleton?', options: ['They are identical', 'A Spring singleton is one instance per container (per bean definition), created and injected by Spring; GoF is one per class loader, enforced by the class itself', 'Spring singletons are one per thread', 'Spring singletons are lazily created on every request'], answer: 1, explain: 'Spring’s <code>singleton</code> scope means one shared instance per bean definition per <code>ApplicationContext</code>. You can still create other instances with <code>new</code>, have two beans of the same class, or replace it in tests. A GoF Singleton enforces “only one” via a private constructor and static access.' },
    { kind: 'concept', q: 'Which pattern is <code>JdbcTemplate.query(sql, rowMapper)</code> closest to?', options: ['Adapter', 'Template method (with a callback instead of a subclass)', 'Observer', 'Builder'], answer: 1, explain: 'JdbcTemplate owns the fixed workflow (get connection, prepare, execute, iterate, translate exceptions, close). You pass in only the varying step (<code>RowMapper</code>). It is the template-method idea done with composition instead of inheritance.' }
  ],
  interview: [
    { q: 'Explain SOLID in one line each.', a: '<ul><li><b>SRP</b>: a class should have one reason to change.</li><li><b>OCP</b>: add behaviour by adding code, not editing tested code.</li><li><b>LSP</b>: a subtype must work anywhere its parent is expected.</li><li><b>ISP</b>: clients shouldn’t depend on methods they don’t use.</li><li><b>DIP</b>: high-level policy and low-level details both depend on abstractions; details are injected.</li></ul>', fu: 'Give a violation you fixed in real code.', lvl: 'core' },
    { q: 'What is the difference between dependency inversion and dependency injection?', a: '<p>DIP is the design rule: depend on abstractions owned by the high-level module. DI is a technique for supplying those implementations from outside (constructor, setter, container). Spring’s IoC container automates DI; you still have to design the interfaces for DIP.</p>', lvl: 'core' },
    { q: 'Write a thread-safe lazy Singleton. Which variant would you choose?', a: '<p>Holder idiom: a private static nested class holding <code>static final INSTANCE</code>. Lazy, lock-free and thread-safe through JVM class-init guarantees. Enum when you also want protection from reflection and serialization. Double-checked locking needs <code>volatile</code>. In Spring apps, prefer a singleton-scoped bean.</p>', fu: 'Why does DCL need volatile?', lvl: 'core' },
    { q: 'Why does double-checked locking need volatile?', a: '<p><code>instance = new Config()</code> is allocate, run constructor, assign reference. Without a happens-before edge, another thread reading the field outside the lock may see the reference before the constructor’s writes. <code>volatile</code> write/read creates that edge (Java 5+ memory model).</p>', lvl: 'deep' },
    { q: 'How do you break a Singleton, and how do you protect it?', a: '<ul><li><b>Reflection</b>: <code>setAccessible(true)</code> on the private constructor. Guard by throwing if the instance exists, or use an enum.</li><li><b>Serialization</b>: deserializing creates a new object. Add <code>readResolve()</code> returning the instance, or use an enum.</li><li><b>Multiple class loaders</b>: one instance per loader.</li><li><b>Cloning</b>: don’t implement <code>Cloneable</code>.</li></ul>', lvl: 'deep' },
    { q: 'Factory method vs abstract factory vs simple factory?', a: '<p><b>Simple factory</b>: one static method picks the class (<code>List.of</code>). <b>Factory method</b>: a base class defines an overridable creation method subclasses implement. <b>Abstract factory</b>: an interface creating a <i>family</i> of related objects (e.g. a UI toolkit’s button + checkbox). In modern Java a <code>Map&lt;String, Supplier&lt;T&gt;&gt;</code> often replaces all three for keyed creation.</p>', lvl: 'core' },
    { q: 'When do you use a Builder instead of constructors?', a: '<p>Many optional parameters, several of the same type (unreadable positional calls), or cross-field validation. Build an immutable object and validate in <code>build()</code>. For records with 2–4 fields, the canonical constructor is usually enough.</p>', lvl: 'core' },
    { q: 'Strategy vs Template method?', a: '<p>Both vary part of an algorithm. Template method uses <b>inheritance</b>: the base class fixes the steps, subclasses override some. Strategy uses <b>composition</b>: the context holds an interface and you swap implementations at run time. Strategy is usually more flexible and testable; with lambdas it’s also lighter.</p>', lvl: 'core' },
    { q: 'Decorator vs Proxy vs Adapter?', a: '<p>All wrap an object. <b>Adapter</b> changes the interface so incompatible code fits. <b>Decorator</b> keeps the interface and adds behaviour, and can be stacked. <b>Proxy</b> keeps the interface and controls access (lazy loading, security, remote calls, transactions). Spring AOP proxies are often described as both proxy and decorator.</p>', fu: 'Why doesn’t @Transactional work on a self-invoked method?', lvl: 'deep' },
    { q: 'Why doesn’t @Transactional (or @Cacheable) work when a bean calls its own method?', a: '<p>Spring applies these as a proxy wrapped around the bean. <code>this.method()</code> calls the target directly and skips the proxy, so no decorator logic runs. Move the method to another bean, inject the proxy, or use AspectJ weaving.</p>', lvl: 'deep' },
    { q: 'Where is the Observer pattern in Spring, and what are its pitfalls?', a: '<p><code>ApplicationEventPublisher</code> + <code>@EventListener</code>. By default listeners run synchronously in the publisher’s thread and transaction, so a slow or failing listener affects the caller. Use <code>@TransactionalEventListener(AFTER_COMMIT)</code> to react only to committed data and <code>@Async</code> to decouple timing. Events are lost on crash: use an outbox table for must-deliver events.</p>', lvl: 'deep' },
    { q: 'Give a real LSP violation from the JDK.', a: '<p><code>List.of(...)</code> and <code>Collections.unmodifiableList</code> return <code>List</code>s whose <code>add</code> throws <code>UnsupportedOperationException</code>. The JDK documents these as “optional operations”, a pragmatic trade-off, but callers can’t treat every <code>List</code> as writable. <code>java.sql.Timestamp extends Date</code> with a non-symmetric <code>equals</code> is another.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'SRP: god service → focused collaborators', lang: 'java', code: `// Java 21: SRP - Single Responsibility Principle ("one reason to change")
import java.util.ArrayList;
import java.util.List;

public class Main {
    record Order(String id, long cents, String email) {}

    // VIOLATION: validation, pricing, persistence and e-mail in one class.
    // Tax rules, the DB and the mail template all change for different reasons, by different teams.
    static class OrderServiceGod {
        final List<String> db = new ArrayList<>();
        String place(Order o) {
            if (o.cents() <= 0) throw new IllegalArgumentException("bad amount");
            long total = o.cents() + o.cents() * 20 / 100;               // tax rule
            db.add(o.id() + ":" + total);                                // persistence
            return "mail to " + o.email() + ": total " + total;          // notification
        }
    }

    // FIX: each class has one job; the service only orchestrates.
    static class TaxCalculator { long withTax(long c) { return c + c * 20 / 100; } }
    static class OrderRepository {
        final List<String> rows = new ArrayList<>();
        void save(String id, long total) { rows.add(id + ":" + total); }
    }
    static class Mailer { String confirm(String to, long total) { return "mail to " + to + ": total " + total; } }

    static class OrderService {
        private final TaxCalculator tax; private final OrderRepository repo; private final Mailer mailer;
        OrderService(TaxCalculator t, OrderRepository r, Mailer m) { tax = t; repo = r; mailer = m; }
        String place(Order o) {
            if (o.cents() <= 0) throw new IllegalArgumentException("bad amount");
            long total = tax.withTax(o.cents());
            repo.save(o.id(), total);
            return mailer.confirm(o.email(), total);
        }
    }

    public static void main(String[] args) {
        Order o = new Order("o-1", 1_000, "ann@x.io");
        System.out.println(new OrderServiceGod().place(o));
        // prints: mail to ann@x.io: total 1200
        OrderRepository repo = new OrderRepository();
        OrderService svc = new OrderService(new TaxCalculator(), repo, new Mailer());
        System.out.println(svc.place(o) + " | saved " + repo.rows);
        // prints: mail to ann@x.io: total 1200 | saved [o-1:1200]
    }
}`, note: 'Split when a class changes for different reasons (tax rules, storage, mail). In Spring this is the normal shape: a thin <code>@Service</code> orchestrating injected beans. Don’t over-split tiny classes that always change together.' },
    { title: 'OCP: switch on type → pluggable rules', lang: 'java', code: `// Java 21: OCP - Open/Closed Principle ("open for extension, closed for modification")
import java.util.List;

public class Main {
    // VIOLATION: every new shipping option means editing (and re-testing) this switch.
    static long shippingViolation(String type, long weightG) {
        return switch (type) {
            case "STANDARD" -> 500;
            case "EXPRESS"  -> 500 + weightG / 100;
            // case "DRONE" -> ...   <- must modify this method again
            default -> throw new IllegalArgumentException(type);
        };
    }

    // FIX: depend on an abstraction; add behaviour by adding a class (or lambda).
    interface ShippingRule {
        boolean supports(String type);
        long cost(long weightG);
    }
    record Standard() implements ShippingRule {
        public boolean supports(String t) { return t.equals("STANDARD"); }
        public long cost(long w) { return 500; }
    }
    record Express() implements ShippingRule {
        public boolean supports(String t) { return t.equals("EXPRESS"); }
        public long cost(long w) { return 500 + w / 100; }
    }
    record Drone() implements ShippingRule {                       // NEW: no existing code touched
        public boolean supports(String t) { return t.equals("DRONE"); }
        public long cost(long w) { return w > 2_000 ? Long.MAX_VALUE : 900; }
    }

    static class ShippingCalculator {                               // closed for modification
        private final List<ShippingRule> rules;
        ShippingCalculator(List<ShippingRule> rules) { this.rules = rules; }
        long cost(String type, long w) {
            return rules.stream().filter(r -> r.supports(type)).findFirst()
                        .orElseThrow(() -> new IllegalArgumentException(type)).cost(w);
        }
    }

    public static void main(String[] args) {
        System.out.println(shippingViolation("EXPRESS", 1_500));
        // prints: 515
        var calc = new ShippingCalculator(List.of(new Standard(), new Express(), new Drone()));
        System.out.println(calc.cost("EXPRESS", 1_500) + " " + calc.cost("DRONE", 800));
        // prints: 515 900
    }
}`, note: 'Fits when new variants keep arriving (payment providers, shipping options). In Spring, inject <code>List&lt;ShippingRule&gt;</code> and every <code>@Component</code> implementing it is picked up automatically. For a small, closed set, a sealed interface plus an exhaustive <code>switch</code> is simpler.' },
    { title: 'LSP: Square/Rectangle and throwing subtypes → honest types', lang: 'java', code: `// Java 21: LSP - Liskov Substitution Principle ("subtypes must honour the parent's contract")
import java.util.List;

public class Main {
    // VIOLATION 1 (classic): Square extends Rectangle and changes what setWidth means.
    static class Rectangle {
        protected int w, h;
        void setWidth(int w) { this.w = w; }
        void setHeight(int h) { this.h = h; }
        int area() { return w * h; }
    }
    static class Square extends Rectangle {
        @Override void setWidth(int w) { this.w = w; this.h = w; }
        @Override void setHeight(int h) { this.w = h; this.h = h; }
    }
    static int stretch(Rectangle r) {           // written against Rectangle's contract
        r.setWidth(5); r.setHeight(4);
        return r.area();                         // a caller expects 20
    }

    // VIOLATION 2 (everyday Java): a subtype that throws on an inherited method.
    // List.of(...) is immutable, so List.add throws: callers must know which List they hold.

    // FIX: model what is really shared; make values immutable so no setter can break the contract.
    sealed interface Shape permits Rect, Sq { int area(); }
    record Rect(int w, int h) implements Shape { public int area() { return w * h; } }
    record Sq(int side) implements Shape { public int area() { return side * side; } }

    public static void main(String[] args) {
        System.out.println(stretch(new Rectangle()) + " " + stretch(new Square()));
        // prints: 20 16
        try {
            List<String> names = List.of("a");
            names.add("b");
        } catch (UnsupportedOperationException e) {
            System.out.println("List.of(...).add -> UnsupportedOperationException");
            // prints: List.of(...).add -> UnsupportedOperationException
        }
        List<Shape> shapes = List.of(new Rect(5, 4), new Sq(4));
        System.out.println(shapes.stream().mapToInt(Shape::area).sum());
        // prints: 36
    }
}`, note: 'A subtype must accept what the parent accepts and promise what the parent promises. Signs of trouble: overrides that throw <code>UnsupportedOperationException</code>, <code>instanceof</code> checks in callers, overrides that ignore arguments.' },
    { title: 'ISP: fat interface → role interfaces', lang: 'java', code: `// Java 21: ISP - Interface Segregation Principle ("no client should depend on methods it doesn't use")
public class Main {
    // VIOLATION: one fat interface; a read-only report client must implement writes.
    interface FatRepository {
        String findById(String id);
        void save(String id, String v);
        void delete(String id);
    }
    static class ReadOnlyReportRepo implements FatRepository {
        public String findById(String id) { return "report-" + id; }
        public void save(String id, String v) { throw new UnsupportedOperationException("read-only"); }
        public void delete(String id) { throw new UnsupportedOperationException("read-only"); }
    }

    // FIX: small role interfaces; combine them where needed.
    interface Reader { String findById(String id); }
    interface Writer { void save(String id, String v); void delete(String id); }
    interface CrudRepository extends Reader, Writer {}

    static class ReportRepo implements Reader {           // only what it can really do
        public String findById(String id) { return "report-" + id; }
    }
    static class MemoryRepo implements CrudRepository {
        private final java.util.Map<String, String> m = new java.util.HashMap<>();
        public String findById(String id) { return m.get(id); }
        public void save(String id, String v) { m.put(id, v); }
        public void delete(String id) { m.remove(id); }
    }

    // A client asks only for the role it needs, so both repos work here.
    static String render(Reader r, String id) { return "<h1>" + r.findById(id) + "</h1>"; }

    public static void main(String[] args) {
        try {
            new ReadOnlyReportRepo().delete("1");
        } catch (UnsupportedOperationException e) {
            System.out.println("fat interface: " + e.getMessage());
            // prints: fat interface: read-only
        }
        MemoryRepo mem = new MemoryRepo();
        mem.save("7", "invoice-7");
        System.out.println(render(new ReportRepo(), "1") + " " + render(mem, "7"));
        // prints: <h1>report-1</h1> <h1>invoice-7</h1>
    }
}`, note: 'Give clients the narrowest interface they need. Spring Data does this: <code>Repository</code>, <code>CrudRepository</code>, <code>ListCrudRepository</code>, <code>PagingAndSortingRepository</code>; extend only what you expose.' },
    { title: 'DIP: new inside the service → injected abstraction', lang: 'java', code: `// Java 21: DIP - Dependency Inversion Principle ("depend on abstractions, inject the details")
import java.util.ArrayList;
import java.util.List;

public class Main {
    // VIOLATION: high-level policy creates its low-level detail with 'new'. Untestable, unswappable.
    static class SmtpClient { String send(String to, String body) { return "SMTP->" + to; } }
    static class SignupServiceBad {
        private final SmtpClient smtp = new SmtpClient();          // hard-wired
        String signup(String email) { return smtp.send(email, "welcome"); }
    }

    // FIX: the HIGH-level module owns the interface; details implement it; the wiring is outside.
    interface Notifier { String notify(String to, String body); }
    static class SmtpNotifier implements Notifier {
        public String notify(String to, String body) { return "SMTP->" + to; }
    }
    static class FakeNotifier implements Notifier {                // test double, no mocking library
        final List<String> sent = new ArrayList<>();
        public String notify(String to, String body) { sent.add(to + ":" + body); return "FAKE->" + to; }
    }
    static class SignupService {
        private final Notifier notifier;
        SignupService(Notifier notifier) { this.notifier = notifier; }   // constructor injection
        String signup(String email) { return notifier.notify(email, "welcome"); }
    }

    public static void main(String[] args) {
        System.out.println(new SignupServiceBad().signup("a@x.io"));
        // prints: SMTP->a@x.io
        System.out.println(new SignupService(new SmtpNotifier()).signup("a@x.io"));   // "production" wiring
        // prints: SMTP->a@x.io
        FakeNotifier fake = new FakeNotifier();
        new SignupService(fake).signup("b@x.io");                                       // "test" wiring
        System.out.println(fake.sent);
        // prints: [b@x.io:welcome]
        Notifier lambda = (to, body) -> "LOG->" + to;                                   // even a lambda
        System.out.println(new SignupService(lambda).signup("c@x.io"));
        // prints: LOG->c@x.io
    }
}`, note: 'The policy owns the interface, the infrastructure implements it, and wiring happens outside. Spring’s constructor injection is DIP in practice; tests pass a fake or a lambda with no container.' },
    { title: 'Singleton 1–2: eager and synchronized lazy', lang: 'java', code: `// Java 21: Singleton, variations 1-2 - eager and synchronized lazy
public class Main {
    // 1) EAGER: created when the class initialises. Thread-safe for free (JVM class-init lock).
    static final class EagerConfig {
        private static final EagerConfig INSTANCE = new EagerConfig();
        private EagerConfig() { System.out.println("EagerConfig created"); }
        static EagerConfig getInstance() { return INSTANCE; }
    }

    // 2) LAZY + synchronized: created on first call; every call pays for the lock.
    static final class LazyConfig {
        private static LazyConfig instance;
        private static int created;
        private LazyConfig() { created++; }
        static synchronized LazyConfig getInstance() {
            if (instance == null) instance = new LazyConfig();
            return instance;
        }
    }

    public static void main(String[] args) throws Exception {
        System.out.println("before first use");
        // prints: before first use
        EagerConfig a = EagerConfig.getInstance();       // first use triggers class init
        // prints: EagerConfig created
        System.out.println(a == EagerConfig.getInstance());
        // prints: true

        Thread[] ts = new Thread[8];
        for (int i = 0; i < ts.length; i++) { ts[i] = new Thread(LazyConfig::getInstance); ts[i].start(); }
        for (Thread t : ts) t.join();
        System.out.println("LazyConfig created " + LazyConfig.created + " time(s)");
        // prints: LazyConfig created 1 time(s)
    }
}`, note: 'Eager is the simplest thread-safe choice when creation is cheap. Synchronized lazy is correct but locks on every call. In Spring you rarely write either: a bean is a singleton per container by default.' },
    { title: 'Singleton 3–4: double-checked locking and holder idiom', lang: 'java', code: `// Java 21: Singleton, variations 3-4 - double-checked locking and the holder idiom
public class Main {
    // 3) DOUBLE-CHECKED LOCKING: lock only on the first creation.
    //    'volatile' is REQUIRED: without it another thread may see a non-null reference
    //    to a not-yet-fully-constructed object (instruction reordering, JMM since Java 5).
    static final class Dcl {
        private static volatile Dcl instance;
        private Dcl() { System.out.println("Dcl created"); }
        static Dcl getInstance() {
            Dcl local = instance;                 // one volatile read on the fast path
            if (local == null) {
                synchronized (Dcl.class) {
                    local = instance;
                    if (local == null) instance = local = new Dcl();
                }
            }
            return local;
        }
    }

    // 4) INITIALIZATION-ON-DEMAND HOLDER: lazy AND lock-free; the JVM's class-init rules do the work.
    static final class Holder {
        private Holder() { System.out.println("Holder created"); }
        private static class Lazy { static final Holder INSTANCE = new Holder(); }   // loaded on first access
        static Holder getInstance() { return Lazy.INSTANCE; }
        static void unrelatedStatic() { System.out.println("unrelated call: no instance yet"); }
    }

    public static void main(String[] args) {
        Holder.unrelatedStatic();
        // prints: unrelated call: no instance yet
        Holder h = Holder.getInstance();
        // prints: Holder created
        System.out.println(h == Holder.getInstance());
        // prints: true
        Dcl d = Dcl.getInstance();
        // prints: Dcl created
        System.out.println(d == Dcl.getInstance());
        // prints: true
    }
}`, note: 'Holder idiom is the clean lazy choice: no locks, no <code>volatile</code>. Use DCL (with <code>volatile</code>!) only when the instance depends on runtime state a static holder can’t see, e.g. lazily caching a per-object field.' },
    { title: 'Singleton 5: enum, plus reflection and serialization', lang: 'java', code: `// Java 21: Singleton, variation 5 - enum; and how reflection / serialization break the others
import java.io.*;
import java.lang.reflect.Constructor;

public class Main {
    // 5) ENUM: one instance guaranteed by the JVM, safe against reflection and serialization.
    enum IdGenerator {
        INSTANCE;
        private long next = 1;
        synchronized long nextId() { return next++; }
    }

    // A classic eager singleton that is also Serializable.
    static final class Classic implements Serializable {
        static final Classic INSTANCE = new Classic();
        private Classic() {}
        // Uncomment to keep the singleton on deserialization:
        // private Object readResolve() { return INSTANCE; }
    }

    static Object roundTrip(Object o) throws Exception {
        var bytes = new ByteArrayOutputStream();
        try (var out = new ObjectOutputStream(bytes)) { out.writeObject(o); }
        try (var in = new ObjectInputStream(new ByteArrayInputStream(bytes.toByteArray()))) { return in.readObject(); }
    }

    public static void main(String[] args) throws Exception {
        System.out.println(IdGenerator.INSTANCE.nextId() + " " + IdGenerator.INSTANCE.nextId());
        // prints: 1 2

        // Reflection: a private constructor is only a speed bump for a class...
        Constructor<Classic> c = Classic.class.getDeclaredConstructor();
        c.setAccessible(true);
        System.out.println("reflection copy same? " + (c.newInstance() == Classic.INSTANCE));
        // prints: reflection copy same? false
        // ...but the JVM refuses to construct enums reflectively.
        try {
            Constructor<IdGenerator> ec = IdGenerator.class.getDeclaredConstructor(String.class, int.class);
            ec.setAccessible(true);
            ec.newInstance("COPY", 1);
        } catch (IllegalArgumentException e) {
            System.out.println("enum: " + e.getMessage());
            // prints: enum: Cannot reflectively create enum objects
        }

        // Serialization: a new Classic object unless readResolve() is defined; enums deserialize to the constant.
        System.out.println("classic same after deserialize? " + (roundTrip(Classic.INSTANCE) == Classic.INSTANCE));
        // prints: classic same after deserialize? false
        System.out.println("enum same after deserialize? " + (roundTrip(IdGenerator.INSTANCE) == IdGenerator.INSTANCE));
        // prints: enum same after deserialize? true
    }
}`, note: 'Enum is the most robust singleton (Effective Java item 3): the JVM blocks reflective construction and deserialization returns the same constant. Downsides: eager, can’t extend a class. Classic singletons need <code>readResolve()</code> if Serializable.' },
    { title: 'Factory 1–2: simple factory and factory method', lang: 'java', code: `// Java 21: Factory, variations 1-2 - simple (static) factory and factory method
public class Main {
    sealed interface Parser permits CsvParser, JsonParser { String parse(String raw); }
    record CsvParser() implements Parser { public String parse(String r) { return "csv" + r.split(",").length; } }
    record JsonParser() implements Parser { public String parse(String r) { return "json" + r.length(); } }

    // 1) SIMPLE FACTORY: one static method hides 'new' and the choice of class.
    static final class Parsers {
        private Parsers() {}
        static Parser forFileName(String name) {
            if (name.endsWith(".csv")) return new CsvParser();
            if (name.endsWith(".json")) return new JsonParser();
            throw new IllegalArgumentException("no parser for " + name);
        }
    }

    // 2) FACTORY METHOD: a base class defines the workflow; subclasses decide WHICH object to create.
    static abstract class Importer {
        protected abstract Parser createParser();               // the factory method
        final String importFile(String raw) { return "imported " + createParser().parse(raw); }
    }
    static class CsvImporter extends Importer { protected Parser createParser() { return new CsvParser(); } }
    static class JsonImporter extends Importer { protected Parser createParser() { return new JsonParser(); } }

    public static void main(String[] args) {
        System.out.println(Parsers.forFileName("a.csv").parse("x,y,z"));
        // prints: csv3
        System.out.println(new JsonImporter().importFile("{}") + " / " + new CsvImporter().importFile("a,b"));
        // prints: imported json2 / imported csv2
        // JDK examples: List.of, Optional.of, Path.of (simple factories); Collection.iterator() (factory method).
    }
}`, note: 'Simple factory: one place decides the class. Factory method: a base workflow lets subclasses choose the product. Spring’s <code>@Bean</code> methods and <code>FactoryBean</code> are factories the container calls.' },
    { title: 'Factory 3: Map<String, Supplier> registry', lang: 'java', code: `// Java 21: Factory, variation 3 - a registry Map<String, Supplier<T>> (no if/switch)
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.function.Supplier;

public class Main {
    interface Notifier { String send(String msg); }
    record EmailNotifier() implements Notifier { public String send(String m) { return "email: " + m; } }
    record SmsNotifier() implements Notifier { public String send(String m) { return "sms: " + m; } }
    record SlackNotifier(String channel) implements Notifier { public String send(String m) { return "slack#" + channel + ": " + m; } }

    static final class NotifierFactory {
        private final Map<String, Supplier<? extends Notifier>> registry = new TreeMap<>();
        NotifierFactory register(String key, Supplier<? extends Notifier> s) { registry.put(key, s); return this; }
        Notifier create(String key) {
            Supplier<? extends Notifier> s = registry.get(key);
            if (s == null) throw new IllegalArgumentException("unknown notifier '" + key + "', known: " + registry.keySet());
            return s.get();                                   // a NEW object each call
        }
        Set<String> keys() { return registry.keySet(); }
    }

    public static void main(String[] args) {
        NotifierFactory f = new NotifierFactory()
            .register("email", EmailNotifier::new)            // constructor reference = Supplier
            .register("sms", SmsNotifier::new)
            .register("slack", () -> new SlackNotifier("ops"));
        System.out.println(f.create("slack").send("deploy done"));
        // prints: slack#ops: deploy done
        try { f.create("fax"); }
        catch (IllegalArgumentException e) { System.out.println(e.getMessage()); }
        // prints: unknown notifier 'fax', known: [email, slack, sms]

        // Variation: the factory needs an argument -> Map<String, Function<A, T>>.
        Map<String, Function<String, Notifier>> withArg = Map.of("slack", SlackNotifier::new);
        System.out.println(withArg.get("slack").apply("dev").send("hi"));
        // prints: slack#dev: hi
    }
}`, note: 'Replaces a growing <code>if</code>/<code>switch</code> with a lookup; adding a type is one <code>register</code> line. In Spring, inject <code>Map&lt;String, Notifier&gt;</code> and you get every bean keyed by its bean name for free.' },
    { title: 'Builder 1–2: classic builder with validation', lang: 'java', code: `// Java 21: Builder, variations 1-2 - classic builder, and builder with validation in build()
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

public class Main {
    static final class HttpRequest {
        private final String method, url; private final int timeoutMs; private final List<String> headers;

        private HttpRequest(Builder b) {                 // only the builder can construct
            method = b.method; url = b.url; timeoutMs = b.timeoutMs; headers = List.copyOf(b.headers);
        }
        static Builder builder(String url) { return new Builder(url); }   // required arg up front
        @Override public String toString() { return method + " " + url + " timeout=" + timeoutMs + " " + headers; }

        static final class Builder {
            private final String url;
            private String method = "GET";               // sensible defaults
            private int timeoutMs = 5_000;
            private final List<String> headers = new ArrayList<>();
            private Builder(String url) { this.url = Objects.requireNonNull(url); }

            Builder method(String m) { this.method = m; return this; }      // fluent: return this
            Builder timeoutMs(int t) { this.timeoutMs = t; return this; }
            Builder header(String k, String v) { headers.add(k + "=" + v); return this; }

            HttpRequest build() {                         // validate the WHOLE object once
                if (timeoutMs <= 0) throw new IllegalStateException("timeoutMs must be > 0");
                if (method.equals("GET") && headers.contains("Content-Type=application/json"))
                    throw new IllegalStateException("GET with a body content type");
                return new HttpRequest(this);
            }
        }
    }

    public static void main(String[] args) {
        HttpRequest r = HttpRequest.builder("https://api/orders")
            .method("POST").header("Content-Type", "application/json").timeoutMs(2_000).build();
        System.out.println(r);
        // prints: POST https://api/orders timeout=2000 [Content-Type=application/json]
        System.out.println(HttpRequest.builder("https://api/ping").build());
        // prints: GET https://api/ping timeout=5000 []
        try {
            HttpRequest.builder("https://api").timeoutMs(0).build();
        } catch (IllegalStateException e) {
            System.out.println("invalid: " + e.getMessage());
            // prints: invalid: timeoutMs must be > 0
        }
    }
}`, note: 'Fits objects with many optional parameters or cross-field rules; validate once in <code>build()</code>. Lombok <code>@Builder</code> generates the boilerplate; Spring’s <code>RestClient.builder()</code> and <code>WebClient.builder()</code> are everyday examples.' },
    { title: 'Builder 3: record + nested builder + wither', lang: 'java', code: `// Java 21: Builder, variation 3 - a record with a nested builder and "withers"
import java.util.Objects;

public class Main {
    record Customer(String name, String email, int tier, boolean marketingOptIn) {
        Customer {                                         // invariants live in the record itself
            Objects.requireNonNull(name, "name");
            if (tier < 0 || tier > 3) throw new IllegalArgumentException("tier 0..3");
        }
        static Builder builder() { return new Builder(); }
        Customer withTier(int t) { return new Customer(name, email, t, marketingOptIn); }   // "wither"

        static final class Builder {
            private String name, email; private int tier; private boolean optIn;
            Builder name(String v) { name = v; return this; }
            Builder email(String v) { email = v; return this; }
            Builder tier(int v) { tier = v; return this; }
            Builder optIn(boolean v) { optIn = v; return this; }
            Customer build() { return new Customer(name, email, tier, optIn); }   // compact ctor validates
        }
    }

    public static void main(String[] args) {
        // vs new Customer("Ann", null, 2, true): which boolean/int was which?
        Customer c = Customer.builder().name("Ann").tier(2).optIn(true).build();
        System.out.println(c);
        // prints: Customer[name=Ann, email=null, tier=2, marketingOptIn=true]
        System.out.println(c.withTier(3).tier() + " " + c.tier());
        // prints: 3 2
        try { Customer.builder().tier(1).build(); }
        catch (NullPointerException e) { System.out.println("missing " + e.getMessage()); }
        // prints: missing name
    }
}`, note: 'Keep the record as the source of truth (validation in the compact constructor) and add a small builder only for readability at call sites with many same-typed arguments.' },
    { title: 'Strategy: interface, lambda, enum', lang: 'java', code: `// Java 21: Strategy - interface, lambdas, and an enum of strategies
import java.util.List;
import java.util.Map;
import java.util.function.LongUnaryOperator;

public class Main {
    // 1) CLASSIC: an interface + one class per algorithm; the context holds a reference.
    interface DiscountStrategy { long apply(long cents); }
    static class NoDiscount implements DiscountStrategy { public long apply(long c) { return c; } }
    static class PercentDiscount implements DiscountStrategy {
        private final int pct; PercentDiscount(int pct) { this.pct = pct; }
        public long apply(long c) { return c * (100 - pct) / 100; }
    }
    static class Checkout {
        private DiscountStrategy strategy;
        Checkout(DiscountStrategy s) { strategy = s; }
        void setStrategy(DiscountStrategy s) { strategy = s; }      // swap at run time
        long total(List<Long> items) { return strategy.apply(items.stream().mapToLong(Long::longValue).sum()); }
    }

    // 3) ENUM STRATEGY: a closed, named set; great for config values and DB columns.
    enum Rounding {
        UP   { long round(long c) { return (c + 99) / 100 * 100; } },
        DOWN { long round(long c) { return c / 100 * 100; } },
        NONE { long round(long c) { return c; } };
        abstract long round(long cents);
    }

    public static void main(String[] args) {
        List<Long> cart = List.of(1_999L, 3_001L);
        Checkout co = new Checkout(new NoDiscount());
        System.out.println(co.total(cart));
        // prints: 5000
        co.setStrategy(new PercentDiscount(10));
        System.out.println(co.total(cart));
        // prints: 4500

        // 2) LAMBDAS: a functional interface means no class per strategy.
        co.setStrategy(c -> Math.max(0, c - 1_000));
        System.out.println(co.total(cart));
        // prints: 4000
        Map<String, LongUnaryOperator> byCode = Map.of(
            "BLACKFRIDAY", c -> c / 2,
            "VIP", c -> c * 80 / 100);
        System.out.println(byCode.get("VIP").andThen(c -> c - 1).applyAsLong(5_000));   // compose
        // prints: 3999

        Rounding r = Rounding.valueOf("UP");                          // e.g. from application.yml
        System.out.println(r.round(4_501) + " " + Rounding.DOWN.round(4_501));
        // prints: 4600 4500
    }
}`, note: 'Interface + classes when strategies have state or dependencies (Spring beans). Lambdas for small stateless rules. Enum when the set is fixed and must be named in config or a DB column.' },
    { title: 'Observer: listener interface and functional event bus', lang: 'java', code: `// Java 21: Observer - hand-rolled interface listeners and functional (Consumer) listeners
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Consumer;

public class Main {
    record OrderPlaced(String id, long cents) {}

    // 1) HAND-ROLLED: a listener interface; the subject keeps a list and notifies all.
    interface OrderListener { void onOrderPlaced(OrderPlaced e); }

    static class OrderService {
        // CopyOnWriteArrayList: listeners may (un)subscribe while we iterate, from other threads too.
        private final List<OrderListener> listeners = new CopyOnWriteArrayList<>();
        void subscribe(OrderListener l) { listeners.add(l); }
        void unsubscribe(OrderListener l) { listeners.remove(l); }
        void place(String id, long cents) {
            OrderPlaced e = new OrderPlaced(id, cents);
            for (OrderListener l : listeners) {
                try { l.onOrderPlaced(e); }
                catch (RuntimeException ex) { System.out.println("listener failed: " + ex.getMessage()); }   // isolate
            }
        }
    }
    static class EmailListener implements OrderListener {
        public void onOrderPlaced(OrderPlaced e) { System.out.println("email for " + e.id()); }
    }

    // 2) FUNCTIONAL: a generic event bus of Consumer<T>; subscribe returns an "unsubscribe" handle.
    static class EventBus<T> {
        private final List<Consumer<? super T>> subs = new CopyOnWriteArrayList<>();
        Runnable subscribe(Consumer<? super T> c) { subs.add(c); return () -> subs.remove(c); }
        void publish(T event) { subs.forEach(s -> s.accept(event)); }
    }

    public static void main(String[] args) {
        OrderService svc = new OrderService();
        EmailListener email = new EmailListener();
        svc.subscribe(email);
        svc.subscribe(e -> System.out.println("audit " + e));              // the interface is functional too
        svc.subscribe(e -> { throw new IllegalStateException("metrics down"); });
        svc.place("o-1", 500);
        // prints: email for o-1
        // prints: audit OrderPlaced[id=o-1, cents=500]
        // prints: listener failed: metrics down
        svc.unsubscribe(email);
        svc.place("o-2", 700);
        // prints: audit OrderPlaced[id=o-2, cents=700]
        // prints: listener failed: metrics down

        EventBus<OrderPlaced> bus = new EventBus<>();
        Runnable cancel = bus.subscribe(e -> System.out.println("bus got " + e.id()));
        bus.publish(new OrderPlaced("o-3", 1));
        // prints: bus got o-3
        cancel.run();
        bus.publish(new OrderPlaced("o-4", 1));                          // nobody listening
        System.out.println("done");
        // prints: done
    }
}`, note: 'Fits “when X happens, several unrelated things react”. Isolate listener failures and use a thread-safe list. In Spring use <code>ApplicationEventPublisher</code> + <code>@EventListener</code> (or <code>@TransactionalEventListener</code> to fire after commit).' },
    { title: 'Decorator: caching and logging wrappers', lang: 'java', code: `// Java 21: Decorator - add behaviour by wrapping, keeping the same interface
import java.util.HashMap;
import java.util.Map;
import java.util.function.UnaryOperator;

public class Main {
    interface PriceService { long price(String sku); }

    static class DbPriceService implements PriceService {            // the real component
        int calls;
        public long price(String sku) { calls++; return sku.length() * 100L; }
    }

    // Each decorator IS-A PriceService and HAS-A PriceService.
    static class CachingPriceService implements PriceService {
        private final PriceService inner; private final Map<String, Long> cache = new HashMap<>();
        CachingPriceService(PriceService inner) { this.inner = inner; }
        public long price(String sku) { return cache.computeIfAbsent(sku, inner::price); }
    }
    static class LoggingPriceService implements PriceService {
        private final PriceService inner;
        LoggingPriceService(PriceService inner) { this.inner = inner; }
        public long price(String sku) {
            long p = inner.price(sku);
            System.out.println("price(" + sku + ")=" + p);
            return p;
        }
    }

    public static void main(String[] args) {
        DbPriceService db = new DbPriceService();
        PriceService svc = new LoggingPriceService(new CachingPriceService(db));   // order matters
        svc.price("apple"); svc.price("apple"); svc.price("kiwi");
        // prints: price(apple)=500
        // prints: price(apple)=500
        // prints: price(kiwi)=400
        System.out.println("db calls: " + db.calls);          // cache sits inside logging
        // prints: db calls: 2

        // Functional variation: decorators as UnaryOperator<PriceService>, composed in a list.
        UnaryOperator<PriceService> vat = inner -> sku -> inner.price(sku) * 120 / 100;
        UnaryOperator<PriceService> floor = inner -> sku -> Math.max(450, inner.price(sku));
        PriceService composed = floor.apply(vat.apply(new DbPriceService()));
        System.out.println(composed.price("kiwi") + " " + composed.price("ab"));
        // prints: 480 450
        // JDK: new BufferedInputStream(new FileInputStream(f)); Collections.unmodifiableList(list).
    }
}`, note: 'Add cross-cutting behaviour without touching the component; order of wrapping matters. Spring’s <code>@Cacheable</code>, <code>@Transactional</code> and <code>@Retryable</code> are decorators applied as proxies.' },
    { title: 'Adapter: third-party SDK → your port', lang: 'java', code: `// Java 21: Adapter - make an existing class fit the interface your code expects
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.Iterator;
import java.util.List;
import java.util.Vector;

public class Main {
    // Our application's port (the TARGET interface).
    interface PaymentGateway { String charge(String customerId, long cents); }

    // A third-party SDK we can't change (the ADAPTEE): different names, units and types.
    static class LegacyStripeLikeSdk {
        String createCharge(double amountInEuros, String currency, String accountRef) {
            return "ch_" + accountRef + "_" + String.format("%.2f", amountInEuros) + currency;
        }
    }

    // OBJECT ADAPTER: implements the target, wraps the adaptee, translates the call.
    static class LegacySdkAdapter implements PaymentGateway {
        private final LegacyStripeLikeSdk sdk;
        LegacySdkAdapter(LegacyStripeLikeSdk sdk) { this.sdk = sdk; }
        public String charge(String customerId, long cents) {
            return sdk.createCharge(cents / 100.0, "EUR", "acct-" + customerId);
        }
    }

    // Lambda adapter: when the target is a functional interface, a lambda is the whole adapter.
    static PaymentGateway fake() { return (id, cents) -> "fake_" + id + "_" + cents; }

    // JDK-style adapter: old Enumeration -> modern Iterator (the JDK ships Enumeration.asIterator(), Java 9+).
    static <T> Iterator<T> adapt(Enumeration<T> e) {
        return new Iterator<>() {
            public boolean hasNext() { return e.hasMoreElements(); }
            public T next() { return e.nextElement(); }
        };
    }

    public static void main(String[] args) {
        PaymentGateway gw = new LegacySdkAdapter(new LegacyStripeLikeSdk());
        System.out.println(gw.charge("42", 1_999));
        // prints: ch_acct-42_19.99EUR
        System.out.println(fake().charge("42", 1_999));
        // prints: fake_42_1999
        Vector<String> old = new Vector<>(List.of("a", "b"));
        List<String> out = new ArrayList<>();
        adapt(old.elements()).forEachRemaining(out::add);
        System.out.println(out);
        // prints: [a, b]
    }
}`, note: 'Wrap vendor APIs behind your own interface (hexagonal “ports and adapters”), so swapping vendors or faking them in tests is one class. Spring MVC’s <code>HandlerAdapter</code> uses the same idea.' },
    { title: 'Template method: abstract class vs passed-in steps', lang: 'java', code: `// Java 21: Template method - abstract class version and composition (lambda) version
import java.util.List;
import java.util.function.Function;
import java.util.function.Predicate;

public class Main {
    // 1) CLASSIC: final template method fixes the order; subclasses fill in steps; hooks are optional.
    static abstract class ReportJob {
        public final String run(List<String> rows) {          // final: subclasses can't reorder
            StringBuilder sb = new StringBuilder(header());
            for (String r : rows) if (include(r)) sb.append(formatRow(r));
            return sb.append(footer(rows.size())).toString();
        }
        protected abstract String header();                   // required step
        protected abstract String formatRow(String row);      // required step
        protected boolean include(String row) { return true; } // hook with a default
        protected String footer(int n) { return " (" + n + " rows)"; }
    }
    static class CsvReport extends ReportJob {
        protected String header() { return "name;"; }
        protected String formatRow(String r) { return r + ";"; }
    }
    static class HtmlReport extends ReportJob {
        protected String header() { return "<ul>"; }
        protected String formatRow(String r) { return "<li>" + r + "</li>"; }
        @Override protected boolean include(String r) { return !r.isBlank(); }
        @Override protected String footer(int n) { return "</ul>"; }
    }

    // 2) COMPOSITION: the same skeleton, steps passed in as functions (no subclass per variant).
    record Report(String header, Function<String, String> row, Predicate<String> include, String footer) {
        String run(List<String> rows) {
            StringBuilder sb = new StringBuilder(header);
            rows.stream().filter(include).map(row).forEach(sb::append);
            return sb.append(footer).toString();
        }
    }

    public static void main(String[] args) {
        List<String> rows = List.of("ann", " ", "bob");
        System.out.println(new CsvReport().run(rows));
        // prints: name;ann; ;bob; (3 rows)
        System.out.println(new HtmlReport().run(rows));
        // prints: <ul><li>ann</li><li>bob</li></ul>
        Report md = new Report("# Users\\n", r -> "- " + r + "\\n", r -> !r.isBlank(), "end");
        System.out.print(md.run(rows) + "\\n");
        // prints: # Users
        // prints: - ann
        // prints: - bob
        // prints: end
    }
}`, note: 'Abstract class when steps share state or there are few fixed variants; passing functions (composition) when variants multiply. Spring’s <code>JdbcTemplate</code>/<code>RestTemplate</code> are “template + callback” versions: the template owns the workflow, you pass the varying step.' }
  ]
});
