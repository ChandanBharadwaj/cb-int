IA.register({
  track: 'java',
  slug: 'oop-solid-patterns',
  title: 'SOLID & design patterns',
  tagline: '<b>SOLID</b> is five rules for code that is easy to change: one reason to change per class, extend without editing, honest subtypes, small interfaces, and depending on abstractions. <b>Design patterns</b> are named, reusable code shapes (Singleton, Factory, Builder, Strategy, Observer, Decorator, Adapter, Template method). Spring already implements most of them for you.',
  tldr: {
    problem: 'Interviewers ask you to name a principle, spot the violation in a snippet and fix it, or write a thread-safe Singleton. Many candidates recite definitions but can’t show the before and after code. Others don’t see that Spring beans, proxies and events are these same patterns.',
    model: 'Most of SOLID and most patterns come down to one move: <b>put an interface between the code that decides and the code that does the work</b>. Then plug implementations in, through a constructor, a lambda, a map or the Spring container. Prefer composition (holding an object) over inheritance (extending a class) by default.',
    hook: '“Where do you see these patterns in Spring?”<ul><li>Singleton: the default bean scope.</li><li>Factory: <code>@Bean</code> methods and <code>BeanFactory</code>.</li><li>Decorator/Proxy: <code>@Transactional</code>, <code>@Cacheable</code>.</li><li>Observer: <code>ApplicationEvent</code> + <code>@EventListener</code>.</li><li>Template method: <code>JdbcTemplate</code>.</li><li>Strategy: injecting a <code>List</code> or <code>Map</code> of beans behind one interface.</li></ul>',
    facts: [
      { v: '23', l: 'patterns in the 1994 “Gang of Four” (GoF) book, grouped as creational, structural and behavioral' },
      { v: 'volatile', l: 'is required for correct double-checked locking. It works since the Java 5 memory model (JSR-133)' },
      { v: 'enum', l: 'singletons are protected by the JVM against creation through reflection and against duplicates from deserialization (Effective Java, item 3)' }
    ]
  },
  intro: {
    what: '<b>SOLID</b> is five design guidelines.<ul><li><b>S</b>ingle Responsibility Principle (SRP): a class has one reason to change.</li><li><b>O</b>pen/Closed Principle (OCP): add features by adding code, not by editing working code.</li><li><b>L</b>iskov Substitution Principle (LSP): a subtype must work wherever its parent does.</li><li><b>I</b>nterface Segregation Principle (ISP): many small interfaces beat one large one.</li><li><b>D</b>ependency Inversion Principle (DIP): depend on interfaces, and receive implementations from outside.</li></ul><b>Design patterns</b> are common solutions with names. A team can say “wrap it in a decorator”, and everyone knows the code shape.',
    analogy: { icon: '🧰', title: 'A workshop with standard sockets', text: 'Good workshops don’t hard-wire a drill to the wall (DIP). Each tool does one job (SRP). New tools plug into the same socket (OCP). A cordless drill must still drill (LSP). The kitchen doesn’t need the welder’s socket (ISP). Patterns are the standard fittings everyone recognizes: an adapter plug, an extension cable that adds a fuse (decorator), a doorbell that every listener hears (observer).' },
    steps: [
      { t: 'Spot the change axis', d: 'Ask “what will change, and why?” Separate code that changes for different reasons (SRP).', code: 'class OrderService {\n    // tax + DB + email in one class = three reasons to change\n}' },
      { t: 'Put an interface on it', d: 'Callers depend on the interface. Implementations can vary behind it (OCP, DIP).', code: 'interface Notifier { void notify(String to, String body); }' },
      { t: 'Inject, don’t new', d: 'Receive the implementation through the constructor instead of calling <code>new</code>. Spring does the wiring.', code: 'class SignupService {\n    private final Notifier notifier;\n    SignupService(Notifier n) { this.notifier = n; }\n}' },
      { t: 'Pick a pattern for the shape', d: '<ul><li>Creating objects: Factory, Builder, Singleton.</li><li>Wrapping objects: Decorator, Adapter.</li><li>Varying behavior: Strategy, Template method, Observer.</li></ul>' },
      { t: 'Prefer lambdas for one-method patterns', d: 'In Java 8+, Strategy, Observer and simple factories often need no class at all. A lambda implements the one method.', code: 'Map<String, Supplier<Notifier>> factory = Map.of("sms", SmsNotifier::new);' }
    ],
    terms: [
      ['SOLID', 'SRP, OCP, LSP, ISP, DIP: five guidelines for code that is easy to change.'],
      ['creational', 'Patterns about creating objects: Singleton, Factory, Builder.'],
      ['structural', 'Patterns about wrapping and combining objects: Decorator, Adapter, Proxy.'],
      ['behavioral', 'Patterns about varying behavior and how objects communicate: Strategy, Observer, Template method.'],
      ['composition', 'Building behaviour by holding other objects (has-a) instead of extending them (is-a).'],
      ['dependency injection', 'Passing an object its collaborators from outside, usually through the constructor.']
    ]
  },
  visual: {
    title: 'DIP wiring, Singleton locking, Decorator chain and Observer fan-out',
    caption: 'Pick a pattern and press <b>Play</b> or <b>Step</b>. <b>DIP + OCP</b> wires one service to two implementations. <b>Singleton (DCL)</b> races two threads through double-checked locking (DCL). <b>Decorator chain</b> sends a call through logging and caching wrappers. <b>Observer</b> notifies three listeners, and one of them fails.'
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
}`, why: 'A <b>happens-before</b> edge is the Java Memory Model’s guarantee that one thread’s writes are visible to another. Without <code>volatile</code>, there is no such edge between the writer and a reader that skips the lock. The just-in-time (JIT) compiler or the CPU may then publish the reference before the constructor’s field writes are visible. The reader gets an object with default (null or zero) fields.', fix: 'Add <code>volatile</code>. Better, use the holder idiom or an <code>enum</code>. In Spring, make it a bean instead.' },
    { trap: 'Hand-rolled singletons inside a Spring app', code: `@Service
class PricingService {
    private final RateCache cache = RateCache.getInstance();   // hidden global
}`, why: 'The Spring container can’t see a static singleton. You can’t swap it in tests or configure it per profile, and Spring can’t manage its lifecycle. It is global mutable state behind a method call.', fix: 'Make it a <code>@Component</code> or <code>@Bean</code> (singleton scope by default), and inject it through the constructor.' },
    { trap: 'Observer leaks and self-removal during notify', code: `List<Listener> ls = new ArrayList<>();
for (Listener l : ls) l.on(e);   // a listener calls ls.remove(this)
// -> ConcurrentModificationException, or listeners silently skipped`, why: 'Removing from an <code>ArrayList</code> during a for-each loop makes the next <code>next()</code> call throw <code>ConcurrentModificationException</code>. In some positions the loop ends early and skips listeners instead. Separately, listeners that are never removed keep their owners in memory (a memory leak).', fix: '<ul><li>Use <code>CopyOnWriteArrayList</code>: iteration works on a snapshot.</li><li>Return an unsubscribe handle from <code>subscribe</code>.</li><li>Remove listeners when their owner shuts down.</li></ul>' },
    { trap: 'Builder that shares mutable state with what it builds', code: `Request build() { return new Request(url, headers); }   // same list!`, why: 'Built objects hold the builder’s own list. Reusing the builder then changes objects that were already built.', fix: 'Copy the list with <code>List.copyOf</code>, either in <code>build()</code> or in the record’s compact constructor.' },
    { trap: 'Pattern for the sake of a pattern', code: `interface DiscountStrategyFactoryProvider { ... }   // for one if/else`, why: 'Every interface and extra layer costs reading time. Apply YAGNI (“You Aren’t Gonna Need It”): an <code>if</code> with two branches that never grows doesn’t need OCP.', fix: 'Introduce the abstraction when the second or third variant appears. Or introduce it when tests need a seam (a place to swap in a fake). A lambda is often enough.' },
    { trap: '“Fixing” LSP with instanceof checks', code: `void resize(Rectangle r) {
    if (r instanceof Square) { ... } else { ... }
}`, why: 'If callers must check the real subtype, the subtype isn’t substitutable for its parent. Every new subtype then means editing callers, which also breaks OCP.', fix: 'Change the hierarchy instead. Use immutable shapes, a sealed interface, or separate types that don’t pretend to be each other.' }
  ],
  scenarios: [
    { title: 'Every new payment provider is a risky deploy', symptom: 'Adding a provider means editing <code>PaymentService</code>, a 600-line class with a <code>switch (provider)</code> in five methods. Two of the last three releases broke an existing provider.', diagnose: 'git log shows every provider change edits the same file. Tests for PayPal fail after a Stripe change.', cause: 'The class violates OCP and SRP. All variants live in one class, so a change for one provider can break the others.', fix: '<ul><li>Extract a <code>PaymentProvider</code> interface with <code>supports(type)</code>.</li><li>Write one <code>@Component</code> per provider.</li><li>Inject <code>List&lt;PaymentProvider&gt;</code> and pick the one whose <code>supports</code> returns true.</li></ul>A new provider is then a new class, with no edits to existing ones.', fixCode: `public interface PaymentProvider {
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
    { title: 'Order flow fails when the analytics service is down', symptom: '<code>POST /orders</code> returns HTTP 500 whenever an analytics endpoint times out.', diagnose: 'The stack trace shows <code>AnalyticsClient.track</code> called directly from <code>OrderService.place</code> inside the transaction.', cause: 'The order service calls every side effect itself (email, analytics, loyalty). So one failing side effect aborts the whole request. The database transaction also stays open during slow HTTP calls.', fix: 'Publish an <code>OrderPlaced</code> event (Observer). Side effects subscribe with <code>@TransactionalEventListener(phase = AFTER_COMMIT)</code>, so they run only after the order is committed. Add <code>@Async</code> to run them on another thread. Each listener handles its own errors.', fixCode: `@Service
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
    { title: 'Unit tests need a real SMTP server', symptom: 'The signup test suite takes minutes. It fails on the continuous integration (CI) server, which has no network access.', diagnose: '<code>SignupService</code> creates <code>new SmtpClient(host, port)</code> in its constructor.', cause: 'This violates DIP. The high-level service depends on a concrete low-level mail (SMTP) client that it creates itself.', fix: 'Introduce a <code>Notifier</code> interface and inject it. Tests pass a fake or a lambda. Production wiring stays in the Spring configuration.', fixCode: `@Service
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
}`, options: ['AB 1', 'A 1', 'ConcurrentModificationException', 'AB 2'], answer: 1, explain: 'After A removes itself, the list size is 1 and the iterator’s cursor is 1. <code>hasNext()</code> checks <code>cursor != size</code>, which is false. So the loop ends with no error and <b>B is skipped</b>. Remove from a longer list and <code>next()</code> throws <code>ConcurrentModificationException</code> instead. Use <code>CopyOnWriteArrayList</code> for listener lists.', run: true, expect: 'A 1' },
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
}`, options: ['3 3', '1 1', '1 3', '3 1'], answer: 2, explain: 'In <code>a</code> the cache is outermost, so only the first call goes through the counter: 1. In <code>b</code> the counter is outermost and counts every call before the cache answers: 3. Decorator order changes behavior. The order of Spring proxies matters the same way, for example retry outside or inside a transaction.', run: true, expect: '1 3' },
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
}`, options: ['[outer][created][ping][main]true', '[outer][ping][main][created]true', '[ping][main][outer][created]true', '[outer][ping][main][created][created]false'], answer: 1, explain: 'Calling <code>ping()</code> initializes <code>Config</code> and runs its static block, but not the nested <code>Holder</code>. The JVM initializes <code>Holder</code> only on first access to <code>Holder.INSTANCE</code>. So the instance is created lazily and exactly once. The JVM’s class initialization lock makes this thread-safe.', run: true, expect: '[outer][ping][main][created]true' },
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
}`, options: ['/a [auth] | /b [auth, trace]', '/a [auth, trace] | /b [auth, trace]', '/b [auth, trace] | /b [auth, trace]', '/a [auth] | /b [trace]'], answer: 1, explain: 'Each record got its own <code>url</code> reference. But both records hold the <b>same</b> <code>ArrayList</code> as the builder. Adding <code>trace</code> later changes r1 too. Fix: call <code>List.copyOf(headers)</code> in <code>build()</code> or in the record’s compact constructor.', run: true, expect: '/a [auth, trace] | /b [auth, trace]' },
    { kind: 'concept', q: 'A <code>ReadOnlyRepository</code> implements <code>CrudRepository</code> and throws <code>UnsupportedOperationException</code> from <code>save</code> and <code>delete</code>. Which principles does this break?', options: ['Only SRP', 'ISP and LSP', 'Only DIP', 'OCP and DIP'], answer: 1, explain: 'ISP: the class was forced to implement methods it can’t support. LSP: code holding a <code>CrudRepository</code> can’t safely call <code>save</code> on this subtype. Fix: split it into <code>Reader</code> and <code>Writer</code> role interfaces.' },
    { kind: 'concept', q: 'How does a Spring singleton bean differ from a Gang of Four (GoF) Singleton?', options: ['They are identical', 'A Spring singleton is one instance per container (per bean definition), created and injected by Spring. A GoF Singleton is one per class loader, enforced by the class itself', 'Spring singletons are one per thread', 'Spring singletons are lazily created on every request'], answer: 1, explain: 'Spring’s <code>singleton</code> scope means one shared instance per bean definition per <code>ApplicationContext</code>. You can still create other instances with <code>new</code>, define two beans of the same class, or replace it in tests. A GoF Singleton enforces “only one” with a private constructor and static access.' },
    { kind: 'concept', q: 'Which pattern is <code>JdbcTemplate.query(sql, rowMapper)</code> closest to?', options: ['Adapter', 'Template method (with a callback instead of a subclass)', 'Observer', 'Builder'], answer: 1, explain: 'JdbcTemplate owns the fixed workflow: get a connection, prepare, execute, iterate, translate exceptions, close. You pass in only the step that varies (<code>RowMapper</code>). It is the template-method idea built with composition instead of inheritance.' }
  ],
  interview: [
    { q: 'Explain SOLID in one line each.', a: '<ul><li><b>Single Responsibility (SRP)</b>: a class should have one reason to change.</li><li><b>Open/Closed (OCP)</b>: add behavior by adding code, not by editing tested code.</li><li><b>Liskov Substitution (LSP)</b>: a subtype must work anywhere its parent is expected.</li><li><b>Interface Segregation (ISP)</b>: clients shouldn’t depend on methods they don’t use.</li><li><b>Dependency Inversion (DIP)</b>: high-level policy and low-level details both depend on abstractions. The details are injected.</li></ul>', fu: 'Give a violation you fixed in real code.', lvl: 'core' },
    { q: 'What is the difference between dependency inversion and dependency injection?', a: '<p>DIP is the design rule: depend on abstractions owned by the high-level module. Dependency injection (DI) is a technique for supplying those implementations from outside, through a constructor, a setter or a container. Spring’s Inversion of Control (IoC) container automates DI. You still have to design the interfaces yourself to get DIP.</p>', lvl: 'core' },
    { q: 'Write a thread-safe lazy Singleton. Which variant would you choose?', a: '<ul><li><b>Holder idiom</b>: a private static nested class holds <code>static final INSTANCE</code>. It is lazy, lock-free and thread-safe, because the JVM initializes a class only once.</li><li><b>Enum</b>: when you also want protection from reflection and serialization.</li><li><b>Double-checked locking</b>: works, but needs <code>volatile</code>.</li><li>In Spring apps, prefer a singleton-scoped bean.</li></ul>', fu: 'Why does double-checked locking (DCL) need volatile?', lvl: 'core' },
    { q: 'Why does double-checked locking need volatile?', a: '<p><code>instance = new Config()</code> has three steps: allocate memory, run the constructor, assign the reference. The compiler or CPU may reorder them. Without a happens-before edge (a visibility guarantee between threads), another thread reading the field outside the lock may see the reference before the constructor’s writes. It then uses an object whose fields still hold default values. A <code>volatile</code> write followed by a <code>volatile</code> read creates that edge (Java 5+ memory model).</p>', lvl: 'deep' },
    { q: 'How do you break a Singleton, and how do you protect it?', a: '<ul><li><b>Reflection</b>: <code>setAccessible(true)</code> on the private constructor. Guard by throwing if the instance exists, or use an enum.</li><li><b>Serialization</b>: deserializing creates a new object. Add <code>readResolve()</code> returning the instance, or use an enum.</li><li><b>Multiple class loaders</b>: each loader gets its own instance.</li><li><b>Cloning</b>: don’t implement <code>Cloneable</code>.</li></ul>', lvl: 'deep' },
    { q: 'Factory method vs abstract factory vs simple factory?', a: '<ul><li><b>Simple factory</b>: one static method picks the class (<code>List.of</code>).</li><li><b>Factory method</b>: a base class declares an overridable creation method, and subclasses implement it.</li><li><b>Abstract factory</b>: an interface that creates a <i>family</i> of related objects, for example a user-interface toolkit’s button and checkbox.</li></ul><p>In modern Java, a <code>Map&lt;String, Supplier&lt;T&gt;&gt;</code> often replaces all three when you create objects by key.</p>', lvl: 'core' },
    { q: 'When do you use a Builder instead of constructors?', a: '<p>Use one when the object has:</p><ul><li>many optional parameters;</li><li>several parameters of the same type, which make positional calls hard to read;</li><li>validation rules that span several fields.</li></ul><p>Build an immutable object and validate it in <code>build()</code>. For records with 2–4 fields, the canonical constructor is usually enough.</p>', lvl: 'core' },
    { q: 'Strategy vs Template method?', a: '<p>Both vary part of an algorithm. Template method uses <b>inheritance</b>: the base class fixes the steps, and subclasses override some of them. Strategy uses <b>composition</b>: the context holds an interface, and you swap implementations at run time. Strategy is usually more flexible and easier to test. With lambdas it also needs less code.</p>', lvl: 'core' },
    { q: 'Decorator vs Proxy vs Adapter?', a: '<p>All three wrap an object.</p><ul><li><b>Adapter</b> changes the interface so incompatible code fits.</li><li><b>Decorator</b> keeps the interface and adds behavior. You can stack several.</li><li><b>Proxy</b> keeps the interface and controls access: lazy loading, security, remote calls, transactions.</li></ul><p>Spring’s aspect-oriented programming (AOP) proxies are often described as both proxy and decorator.</p>', fu: 'Why doesn’t @Transactional work on a self-invoked method?', lvl: 'deep' },
    { q: 'Why doesn’t @Transactional (or @Cacheable) work when a bean calls its own method?', a: '<p>Spring applies these annotations through a proxy wrapped around the bean. <code>this.method()</code> calls the target object directly and skips the proxy, so no transaction or cache logic runs. Fixes:</p><ul><li>Move the method to another bean.</li><li>Inject the bean’s own proxy and call through it.</li><li>Use AspectJ weaving, which changes the class bytecode instead of using a proxy.</li></ul>', lvl: 'deep' },
    { q: 'Where is the Observer pattern in Spring, and what are its pitfalls?', a: '<p>Spring’s version is <code>ApplicationEventPublisher</code> + <code>@EventListener</code>. Pitfalls:</p><ul><li>By default, listeners run synchronously in the publisher’s thread and transaction. A slow or failing listener slows down or fails the caller.</li><li>Use <code>@TransactionalEventListener(AFTER_COMMIT)</code> to react only to committed data. Add <code>@Async</code> to run listeners on another thread.</li><li>In-memory events are lost if the process crashes. For events that must be delivered, write them to an outbox table in the same transaction.</li></ul>', lvl: 'deep' },
    { q: 'Give a real LSP violation from the JDK.', a: '<p><code>List.of(...)</code> and <code>Collections.unmodifiableList</code> return <code>List</code>s whose <code>add</code> throws <code>UnsupportedOperationException</code>. The JDK documents these as “optional operations”, a deliberate trade-off. Still, callers can’t treat every <code>List</code> as writable. Another example: <code>java.sql.Timestamp</code> extends <code>Date</code>, but its <code>equals</code> is not symmetric with Date’s.</p>', lvl: 'deep' }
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
}`, note: 'Split a class when parts of it change for different reasons (tax rules, storage, mail). In Spring this is the normal shape: a thin <code>@Service</code> that coordinates injected beans. Don’t split tiny classes that always change together.' },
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

    // FIX: depend on an abstraction; add behavior by adding a class (or lambda).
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
}`, note: 'Fits when new variants keep arriving (payment providers, shipping options). In Spring, inject <code>List&lt;ShippingRule&gt;</code>, and Spring adds every <code>@Component</code> that implements it. For a small, closed set, a sealed interface plus an exhaustive <code>switch</code> is simpler.' },
    { title: 'LSP: Square/Rectangle and throwing subtypes → honest types', lang: 'java', code: `// Java 21: LSP - Liskov Substitution Principle ("subtypes must honor the parent's contract")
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
}`, note: 'A subtype must accept everything the parent accepts and guarantee everything the parent guarantees. Warning signs:<ul><li>overrides that throw <code>UnsupportedOperationException</code>;</li><li><code>instanceof</code> checks in callers;</li><li>overrides that ignore their arguments.</li></ul>' },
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
}`, note: 'Give clients the narrowest interface they need. Spring Data does this with <code>Repository</code>, <code>CrudRepository</code>, <code>ListCrudRepository</code> and <code>PagingAndSortingRepository</code>. Extend only the ones whose methods you want to expose.' },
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
}`, note: 'The business logic owns the interface. The infrastructure code implements it. The wiring happens outside both. Spring’s constructor injection is DIP in practice. Tests pass a fake or a lambda and need no container.' },
    { title: 'Singleton 1–2: eager and synchronized lazy', lang: 'java', code: `// Java 21: Singleton, variations 1-2 - eager and synchronized lazy
public class Main {
    // 1) EAGER: created when the class initializes. Thread-safe for free (JVM class-init lock).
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
}`, note: 'Eager is the simplest thread-safe choice when creation is cheap. Synchronized lazy is correct, but it takes a lock on every call. In Spring you rarely write either, because a bean is a singleton per container by default.' },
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
}`, note: 'The holder idiom is the cleanest lazy choice: no locks, no <code>volatile</code>. Use double-checked locking (DCL), always with <code>volatile</code>, only when a static holder can’t work. Example: lazily caching a per-object field that depends on runtime state.' },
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
}`, note: 'Enum is the most robust singleton (Effective Java, item 3). The JVM blocks creation through reflection, and deserialization returns the same constant. Downsides: it is created eagerly, and it can’t extend a class. Classic singletons that are Serializable need <code>readResolve()</code>.' },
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
}`, note: 'Simple factory: one place decides the class. Factory method: a base class runs the workflow and lets subclasses choose the object it creates. Spring’s <code>@Bean</code> methods and <code>FactoryBean</code> are factories that the container calls.' },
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
}`, note: 'This replaces a growing <code>if</code>/<code>switch</code> with a lookup. Adding a type is one <code>register</code> line. In Spring, inject <code>Map&lt;String, Notifier&gt;</code>, and Spring fills it with every matching bean, keyed by bean name.' },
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
}`, note: 'Fits objects with many optional parameters or rules that span several fields. Validate once, in <code>build()</code>. Lombok’s <code>@Builder</code> generates the repetitive code. Spring’s <code>RestClient.builder()</code> and <code>WebClient.builder()</code> are everyday examples.' },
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
}`, note: 'Keep the record as the source of truth, with validation in its compact constructor. Add a small builder only to make call sites readable when there are many arguments of the same type.' },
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
}`, note: '<ul><li>Interface + classes: when strategies have state or dependencies (Spring beans).</li><li>Lambdas: for small stateless rules.</li><li>Enum: when the set is fixed and must be named in configuration or a database column.</li></ul>' },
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
}`, note: 'Fits “when X happens, several unrelated things react”. Catch each listener’s failures separately, and use a thread-safe list. In Spring, use <code>ApplicationEventPublisher</code> + <code>@EventListener</code>. Use <code>@TransactionalEventListener</code> to run listeners after the commit.' },
    { title: 'Decorator: caching and logging wrappers', lang: 'java', code: `// Java 21: Decorator - add behavior by wrapping, keeping the same interface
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
}`, note: 'Adds behavior that cuts across many classes (cross-cutting), without touching the component. The order of wrapping matters. Spring’s <code>@Cacheable</code>, <code>@Transactional</code> and <code>@Retryable</code> are decorators applied as proxies.' },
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
