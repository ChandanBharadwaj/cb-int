IA.register({
  track: 'java',
  slug: 'java-classes-objects',
  title: 'Classes & objects',
  tagline: 'A <b>class</b> lists data (fields) and behaviour (methods). <code>new</code> builds an <b>object</b>, runs its setup code (the <b>constructor</b>), and gives you a <b>reference</b> to it. <code>this</code> means “the current object”. <code>static</code> means “shared by the class”. Access modifiers and packages decide who sees what.',
  tldr: {
    problem: 'Common mistakes: forgetting <code>this.</code> in a constructor, so fields stay <code>null</code>. Losing the default constructor by adding your own. Sharing state by accident through <code>static</code>. Making every field <code>public</code>.',
    model: 'Class = blueprint. Object = one thing built from it, with its own copy of every non-static field. A variable holds a <b>reference</b> (an arrow), never the object itself. <code>static</code> fields exist once, on the class.',
    hook: '“What are the four access levels?” <code>private</code> (class), package-private (no keyword: same package), <code>protected</code> (package + subclasses), <code>public</code> (everyone).',
    facts: [
      { v: 'default ctor', l: 'is generated only if you write no constructor at all. Add any constructor and the no-arg one disappears' },
      { v: '0 / false / null', l: 'are the default values of fields. Local variables have no default and must be assigned before use' },
      { v: 'java.lang', l: 'is imported automatically. <code>import</code> only enables short names; it does not load or include code' }
    ]
  },
  intro: {
    what: 'Everything you write in Java lives in a <b>class</b>. A class describes a kind of thing: what it knows (<b>fields</b>) and what it can do (<b>methods</b>). Each time you write <code>new Account(...)</code> you get a separate <b>object</b> with its own field values. A <b>constructor</b> is the special method that sets up a new object. <b>Access modifiers</b> like <code>private</code> hide the inside. <b>Packages</b> group related classes, like folders.',
    analogy: { icon: '🏠', title: 'A house plan and houses', text: 'The class is the architect’s plan. Each object is one house built from it, with its own paint colour (fields). The constructor is the build crew that sets everything up on day one. A variable is the street address on a card: copying the card doesn’t copy the house. <code>static</code> things belong to the plan itself, like the architect’s name.' },
    steps: [
      { t: 'Declare fields', d: 'Each field has a type and usually <code>private</code>.', code: 'public class Account {\n    private final String owner;\n    private long balance;\n}' },
      { t: 'Write a constructor', d: 'Same name as the class, no return type. <code>this.x</code> is the field; plain <code>x</code> is the parameter.', code: 'public Account(String owner, long balance) {\n    this.owner = owner;\n    this.balance = balance;\n}' },
      { t: 'Create objects', d: '<code>new</code> allocates and runs the constructor. The variable stores a reference.', code: 'Account a = new Account("Asha", 100);\nAccount b = new Account("Ben", 0);' },
      { t: 'Add behaviour', d: 'Methods read and change the object’s own fields.', code: 'public void deposit(long amt) {\n    if (amt <= 0) throw new IllegalArgumentException("amt");\n    balance += amt;          // this.balance\n}' },
      { t: 'Put it in a package', d: 'First line of the file. The folder path must match.', code: 'package com.shop.billing;   // file: com/shop/billing/Account.java\nimport java.util.List;' }
    ],
    terms: [
      ['class / object', 'The blueprint, and one instance made from it with <code>new</code>.'],
      ['field', 'A variable declared in the class body. One copy per object (or one per class if <code>static</code>).'],
      ['constructor', 'Initialises a new object. Same name as the class, no return type.'],
      ['this', 'A reference to the current object. Also <code>this(...)</code> to call another constructor.'],
      ['static', 'Belongs to the class itself, shared by all objects.'],
      ['package', 'A namespace for classes, e.g. <code>java.util</code>. Matches the folder structure.']
    ]
  },
  visual: {
    title: 'Objects, references, static and visibility',
    caption: 'Pick a scenario and press <b>Play</b> or <b>Step</b>. <b>new &amp; constructor</b> shows default field values, <code>this</code> and a reference being copied. <b>static members</b> shows one shared counter. <b>Access modifiers</b> shows what each kind of class can see. <b>Packages &amp; imports</b> shows what an import really does.'
  },
  gotchas: [
    { trap: 'Forgetting <code>this.</code> when the parameter has the field’s name', code: `public class User {
    private String name;
    public User(String name) {
        name = name;          // assigns the parameter to itself
    }
}
new User("Ann").getName();    // null`, why: 'Inside the constructor, <code>name</code> means the closest one: the parameter. The field is never touched and stays <code>null</code>.', fix: 'Write <code>this.name = name;</code>. Make the field <code>final</code>. Then the compiler reports “variable name might not have been initialized” if you forget.' },
    { trap: 'Adding a constructor removes the default one', code: `public class Point {
    int x, y;
    public Point(int x, int y) { this.x = x; this.y = y; }
}
new Point();   // compile error: constructor Point in class Point cannot be applied`, why: 'The compiler supplies a no-arg constructor only when the class declares none. Frameworks such as JPA and Jackson often need one.', fix: 'Declare <code>public Point() {}</code> explicitly if you need both.' },
    { trap: 'A <code>static</code> field used as per-object state', code: `public class Cart {
    private static List<String> items = new ArrayList<>();   // BUG
    public void add(String s) { items.add(s); }
}`, why: '<code>static</code> means one list for every cart (and, in a web app, every user and every thread).', fix: 'Remove <code>static</code>: <code>private final List&lt;String&gt; items = new ArrayList&lt;&gt;();</code>. Reserve static for constants and stateless helpers.' },
    { trap: 'Public mutable fields', code: `public class Order {
    public List<Line> lines;   // anyone can replace or modify it
    public int total;          // can drift out of sync with lines
}`, why: 'Callers can put the object into an invalid state, and you can never add validation later without breaking them.', fix: 'Make fields <code>private</code> (and <code>final</code> where possible), expose behaviour (<code>addLine</code>) and keep the invariant inside the class. For plain data, a <a href="immutability-records.html">record</a> does this for you.' },
    { trap: 'Expecting a wildcard import to include subpackages', code: `import java.util.*;
Function<String, Integer> f = String::length;   // compile error: cannot find symbol`, why: '<code>java.util.function</code> is a different package. Packages are not nested in the language; the dots are just part of the name.', fix: '<code>import java.util.function.Function;</code>. Most teams prefer explicit single-class imports anyway.' },
    { trap: 'Reading a local variable before assigning it', code: `int count;
System.out.println(count);   // compile error: variable count might not have been initialized`, why: 'Fields get default values; local variables do not.', fix: 'Initialise locals where you declare them.' }
  ],
  scenarios: [
    { title: 'Users see each other’s shopping cart', symptom: 'After a deploy, customers report items they never added appearing in their cart. It only happens under load.', diagnose: 'A heap dump shows a single <code>ArrayList</code> holding thousands of items. The field is declared <code>static</code> in <code>CartService</code>.', cause: 'Someone made the field <code>static</code> to “keep it between requests”. Now one list was shared by every request and every thread. And <code>ArrayList</code> isn’t thread-safe.', fix: 'Keep per-user state per user (session or database), never in a static field. Spring beans are single shared objects by default too. Changeable fields in a <code>@Service</code> have the same problem.', fixCode: `@Service
public class CartService {
    private final CartRepository repo;            // stateless service
    public CartService(CartRepository repo) { this.repo = repo; }

    public void add(UUID userId, String sku) {
        Cart cart = repo.findByUser(userId);      // state lives per user
        cart.add(sku);
        repo.save(cart);
    }
}` },
    { title: 'Jackson fails to read a request body', symptom: 'A POST endpoint returns 400 with “Cannot construct instance of <code>CreateOrder</code> (no Creators, like default constructor, exist)”.', diagnose: 'The DTO class recently gained a constructor with arguments for convenience in tests.', cause: 'Adding that constructor removed the implicit no-arg constructor that Jackson used to create the object before setting fields.', fix: 'Add an explicit no-arg constructor, or better, turn the DTO into a record, which Jackson (2.12+) can bind through its canonical constructor.', fixCode: `public record CreateOrder(String sku, int qty) {}` }
  ],
  puzzles: [
    { kind: 'predict', q: 'A constructor without <code>this.</code>. What does this print?', code: `public class Main {
    static class Person {
        String name;
        Person(String name) { name = name; }
    }

    public static void main(String[] args) {
        System.out.println(new Person("Ann").name);
    }
}`, options: ['Ann', 'null', 'Compile error', '"" (empty)'], answer: 1, explain: '<code>name = name</code> assigns the parameter to itself. The field stays <code>null</code>. It compiles fine, so it is a classic bug.', run: true, expect: 'null' },
    { kind: 'predict', q: 'Fields you never assigned. What does this print?', code: `public class Main {
    static class Box {
        int n;
        boolean b;
        String s;
        double d;
    }

    public static void main(String[] args) {
        Box box = new Box();
        System.out.println(box.n + " " + box.b + " " + box.s + " " + box.d);
    }
}`, options: ['0 false null 0.0', 'Compile error: not initialized', '0 false  0', 'null null null null'], answer: 0, explain: 'Fields get defaults: <code>0</code> for numbers (<code>0.0</code> for double), <code>false</code> for boolean and <code>null</code> for references. Only <i>local</i> variables must be assigned before use.', run: true, expect: '0 false null 0.0' },
    { kind: 'predict', q: 'Two variables, one object. What does this print?', code: `public class Main {
    static class Person {
        String name;
        Person(String name) { this.name = name; }
    }

    public static void main(String[] args) {
        Person a = new Person("A");
        Person b = a;
        b.name = "B";
        b = new Person("C");
        System.out.println(a.name + " " + b.name);
    }
}`, options: ['A C', 'B C', 'C C', 'B B'], answer: 1, explain: '<code>b = a</code> copies the reference, so <code>b.name = "B"</code> changes the one shared object. Then <code>b</code> is pointed at a new object; <code>a</code> still points to the first one.', run: true, expect: 'B C' },
    { kind: 'predict', q: 'A static counter in a constructor. What does this print?', code: `public class Main {
    static class Ticket {
        static int next = 1;
        final int id;
        Ticket() { id = next++; }
    }

    public static void main(String[] args) {
        Ticket t1 = new Ticket();
        Ticket t2 = new Ticket();
        Ticket t3 = new Ticket();
        System.out.println(t1.id + " " + t3.id + " " + Ticket.next);
    }
}`, options: ['1 3 3', '1 3 4', '1 1 1', '0 2 3'], answer: 1, explain: '<code>next++</code> returns the old value, then adds one. Each object keeps its own <code>id</code> (1, 2, 3). The shared <code>next</code> ends at 4.', run: true, expect: '1 3 4' },
    { kind: 'predict', q: 'Constructor chaining with <code>this(...)</code>. What does this print?', code: `public class Main {
    static class C {
        C() {
            this(1);
            System.out.print("A");
        }
        C(int x) {
            System.out.print("B" + x);
        }
    }

    public static void main(String[] args) {
        new C();
        System.out.println();
    }
}`, options: ['AB1', 'B1A', 'A', 'B1'], answer: 1, explain: '<code>this(1)</code> must be the first statement (Java 25 allows some statements before it, JEP 513), and it runs the other constructor to completion before the rest of <code>C()</code> continues.', run: true, expect: 'B1A' },
    { kind: 'predict', q: 'Field initialiser, initialiser block, constructor. What does this print?', code: `public class Main {
    static class D {
        int x = 1;
        { x = x * 10; System.out.print("init" + x + " "); }
        D() { x++; System.out.print("ctor" + x); }
    }

    public static void main(String[] args) {
        new D();
        System.out.println();
    }
}`, options: ['ctor2 init20', 'init10 ctor11', 'init0 ctor1', 'init10 ctor2'], answer: 1, explain: 'Field initialisers and <code>{ }</code> blocks run in source order. They run after the parent constructor and before the constructor body. So x becomes 1, then 10, then 11.', run: true, expect: 'init10 ctor11' },
    { kind: 'concept', q: 'In <code>class Account { private long balance; boolean richerThan(Account other) { return balance &gt; other.balance; } }</code>, does <code>other.balance</code> compile?', options: ['Yes: private means private to the class, not to the object', 'No: you can only read your own private fields', 'Only if <code>other</code> is <code>this</code>', 'Only with a getter'], answer: 0, explain: 'Java checks access per <b>class</b>, not per object. Code inside <code>Account</code> can read the private fields of any <code>Account</code>. That’s how <code>equals</code> compares fields directly.' }
  ],
  interview: [
    { q: 'What is the difference between a class and an object?', a: '<p>A class defines a type: fields, constructors and methods. An object is one instance of it, made with <code>new</code>, with its own field values. Many objects, one class.</p>', lvl: 'core' },
    { q: 'What does <code>this</code> mean, and where can you use it?', a: '<ul><li><code>this.field</code>: the current object’s field, needed when a parameter has the same name.</li><li><code>this(...)</code>: call another constructor of the same class (first statement only up to Java 24; Java 25’s flexible constructor bodies, JEP 513, allow statements before it that don’t use <code>this</code>).</li><li>Passing <code>this</code>: hand the current object to another method.</li></ul><p>There is no <code>this</code> in a static method.</p>', lvl: 'core' },
    { q: 'When does Java give you a default constructor?', a: '<p>Only if the class declares no constructor at all. Java then adds a no-arg one that calls <code>super()</code>. Once you write any constructor, you must write the no-arg one yourself.</p>', lvl: 'core' },
    { q: 'Explain the four access levels.', a: '<ul><li><code>private</code>: only inside the same top-level class.</li><li>package-private (no keyword): any class in the same package.</li><li><code>protected</code>: same package, plus subclasses in other packages.</li><li><code>public</code>: everywhere (subject to modules, if used).</li></ul><p>A top-level class can only be <code>public</code> or package-private. A file has at most one public top-level class, named like the file.</p>', lvl: 'core' },
    { q: 'What is the difference between static and instance fields?', a: '<p>An instance field has one copy per object. A static field has one copy per class, shared by all objects. You reach it as <code>ClassName.field</code>, with no object. Changeable static fields are global state: shared across threads and hard to test. Typical static fields are constants: <code>static final int MAX = 10;</code>.</p>', fu: 'When is a static field set up? When the class is first used, e.g. on the first <code>new</code> or static method call.', lvl: 'core' },
    { q: 'What is encapsulation and why make fields private?', a: '<p>Encapsulation means hiding the inside and exposing only safe operations. With private fields, the class can enforce rules (balance never negative). It can change its inside later. And it can add checks or logging in one place.</p>', lvl: 'core' },
    { q: 'What does <code>import</code> actually do? And <code>import static</code>?', a: '<p><code>import</code> is only a compile-time shortcut. It lets you write <code>List</code> instead of <code>java.util.List</code>. Nothing is loaded or copied. Classes load when first used. <code>import static</code> does the same for static members, e.g. <code>import static java.lang.Math.max;</code>. <code>java.lang</code> and the current package are always visible.</p>', lvl: 'core' },
    { q: 'In what order is a new object initialised?', a: '<ol><li>Memory is allocated and every field set to its default (0/false/null).</li><li>The constructor is called; it first runs <code>this(...)</code> or <code>super(...)</code> (implicit <code>super()</code> if neither is written).</li><li>After the superclass constructor returns, field initialisers and instance initialiser blocks run in source order.</li><li>The rest of the constructor body runs.</li></ol>', fu: 'Why is calling an overridable method from a constructor risky? The subclass override runs before the subclass’s fields are initialised.', lvl: 'deep' },
    { q: 'Should you use a class or a record?', a: '<p>Use a <code>record</code> (Java 16+) for plain immutable data carriers: it generates the constructor, accessors, <code>equals</code>, <code>hashCode</code> and <code>toString</code>. Use a regular class when the object has mutable state, behaviour that protects invariants over time, or needs to extend another class. See <a href="immutability-records.html">Immutability &amp; records</a>.</p>', lvl: 'core' },
    { q: 'What is the difference between a static nested class and an inner class?', a: '<p>A <b>static nested</b> class is a class named inside another. It needs no outer object. An <b>inner</b> (non-static) class holds a hidden reference to an outer object and can read its fields. Prefer static nested. The hidden reference can keep the outer object alive too long.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'A well-encapsulated class', lang: 'java', code: `// Java 21
package com.shop.billing;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

public final class Invoice {
    private final String number;
    private final List<Line> lines = new ArrayList<>();

    public Invoice(String number) {
        this.number = Objects.requireNonNull(number, "number");
    }

    public void addLine(String sku, int qty, long unitCents) {
        if (qty <= 0) throw new IllegalArgumentException("qty must be positive");
        lines.add(new Line(sku, qty, unitCents));
    }

    public long totalCents() {
        long t = 0;
        for (Line l : lines) t += l.qty() * l.unitCents();
        return t;
    }

    public List<Line> lines() { return List.copyOf(lines); }   // read-only copy

    public record Line(String sku, int qty, long unitCents) {}
}`, note: 'Private final fields, validation in the constructor and methods, and no way for callers to break the invariant.' },
    { title: 'Static factory and constants', lang: 'java', code: `public final class Temperature {
    public static final double ABSOLUTE_ZERO_C = -273.15;   // constant

    private final double celsius;

    private Temperature(double celsius) { this.celsius = celsius; }   // hidden

    public static Temperature ofCelsius(double c) {
        if (c < ABSOLUTE_ZERO_C) throw new IllegalArgumentException("below absolute zero");
        return new Temperature(c);
    }
    public static Temperature ofFahrenheit(double f) {
        return ofCelsius((f - 32) * 5 / 9);
    }
    public double celsius() { return celsius; }
}`, note: 'A private constructor plus named static factories reads better than overloaded constructors with the same parameter types.' },
    { title: 'Encapsulation 1: the mutable JavaBean', lang: 'java', code: `// Java 21: encapsulation, variation 1 - the mutable JavaBean
import java.util.ArrayList;
import java.util.List;

public class Main {
    // Classic bean: private fields, no-arg constructor, getters AND setters.
    // Frameworks (JPA entities, Jackson, form binding) love this shape.
    static class Account {
        private String owner;
        private long balanceCents;
        private List<String> tags = new ArrayList<>();

        public Account() {}                       // required by JPA / old Jackson

        public String getOwner() { return owner; }
        public void setOwner(String owner) { this.owner = owner; }
        public long getBalanceCents() { return balanceCents; }
        public void setBalanceCents(long c) { this.balanceCents = c; }   // no rules!
        public List<String> getTags() { return tags; }                   // leaks the list
    }

    public static void main(String[] args) {
        Account a = new Account();
        a.setOwner("Ann");
        a.setBalanceCents(-500);                  // nothing stops an invalid state
        a.getTags().add("vip");                   // caller mutates internals directly
        System.out.println(a.getOwner() + " " + a.getBalanceCents() + " " + a.getTags());
        // prints: Ann -500 [vip]

        Account half = new Account();             // half-built object is legal
        System.out.println(half.getOwner());
        // prints: null
    }
}`, note: 'Fits JPA entities and framework-bound form objects that need a no-arg constructor and setters. The cost: nothing stops invalid or half-built objects, and the getter leaks the internal list.' },
    { title: 'Encapsulation 2: hand-written immutable class', lang: 'java', code: `// Java 21: encapsulation, variation 2 - a hand-written immutable class with invariants
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

public class Main {
    static final class Account {                  // final: no subclass can add mutability
        private final String owner;
        private final long balanceCents;
        private final List<String> tags;

        Account(String owner, long balanceCents, List<String> tags) {
            this.owner = Objects.requireNonNull(owner, "owner");
            if (balanceCents < 0) throw new IllegalArgumentException("negative balance");
            this.balanceCents = balanceCents;
            this.tags = List.copyOf(tags);        // defensive copy IN
        }

        String owner() { return owner; }
        long balanceCents() { return balanceCents; }
        List<String> tags() { return tags; }      // already unmodifiable: safe to share

        Account deposit(long cents) {             // "withers" return a NEW object
            if (cents <= 0) throw new IllegalArgumentException("deposit must be > 0");
            return new Account(owner, balanceCents + cents, tags);
        }
    }

    public static void main(String[] args) {
        List<String> src = new ArrayList<>(List.of("vip"));
        Account a = new Account("Ann", 1_000, src);
        src.add("hacked");                        // does not affect a
        Account b = a.deposit(500);
        System.out.println(a.balanceCents() + " " + b.balanceCents() + " " + a.tags());
        // prints: 1000 1500 [vip]

        try {
            a.tags().add("x");
        } catch (UnsupportedOperationException e) {
            System.out.println("tags are read-only");
            // prints: tags are read-only
        }
        try {
            new Account("Bob", -1, List.of());
        } catch (IllegalArgumentException e) {
            System.out.println("rejected: " + e.getMessage());
            // prints: rejected: negative balance
        }
    }
}`, note: 'Fits domain values with rules (money, accounts) on older code bases or when you need a non-record shape (hidden fields, inheritance from a non-record type). Validate in the constructor, copy collections in, return new objects instead of setters.' },
    { title: 'Encapsulation 3: record with compact constructor', lang: 'java', code: `// Java 21: encapsulation, variation 3 - a record with a compact constructor
import java.util.List;
import java.util.Objects;

public class Main {
    // Fields, constructor, accessors, equals/hashCode/toString: all generated.
    record Account(String owner, long balanceCents, List<String> tags) {
        Account {                                  // compact constructor: validate + normalise
            Objects.requireNonNull(owner, "owner");
            if (balanceCents < 0) throw new IllegalArgumentException("negative balance");
            tags = List.copyOf(tags);              // reassigns the parameter before the field is set
        }
        Account deposit(long cents) { return new Account(owner, balanceCents + cents, tags); }
    }

    public static void main(String[] args) {
        Account a = new Account("Ann", 1_000, List.of("vip"));
        Account b = a.deposit(500);
        System.out.println(b);
        // prints: Account[owner=Ann, balanceCents=1500, tags=[vip]]
        System.out.println(a.equals(new Account("Ann", 1_000, List.of("vip"))));
        // prints: true
        System.out.println(a.owner());             // accessor is owner(), not getOwner()
        // prints: Ann
    }
}`, note: 'The Java 16+ default for DTOs, value objects and Spring <code>@ConfigurationProperties</code>. The compact constructor is where validation and defensive copies go. Not for JPA entities (they need mutability and a no-arg constructor).' },
    { title: 'Constructors 1: overloading and this(...) chaining', lang: 'java', code: `// Java 21: constructors, variation 1 - overloading and chaining with this(...)
public class Main {
    static class HttpClientConfig {
        final String baseUrl;
        final int timeoutMs;
        final int retries;

        // The "full" constructor holds all validation: one place to get it right.
        HttpClientConfig(String baseUrl, int timeoutMs, int retries) {
            if (timeoutMs <= 0) throw new IllegalArgumentException("timeout");
            this.baseUrl = baseUrl;
            this.timeoutMs = timeoutMs;
            this.retries = retries;
            System.out.println("full(" + baseUrl + ", " + timeoutMs + ", " + retries + ")");
        }
        HttpClientConfig(String baseUrl, int timeoutMs) {
            this(baseUrl, timeoutMs, 3);           // this(...) must be the FIRST statement
            System.out.println("  then 2-arg body");
        }
        HttpClientConfig(String baseUrl) {
            this(baseUrl, 5_000);                  // chains to 2-arg, which chains to full
            System.out.println("  then 1-arg body");
        }
    }

    public static void main(String[] args) {
        new HttpClientConfig("https://api");
        // prints: full(https://api, 5000, 3)
        // prints:   then 2-arg body
        // prints:   then 1-arg body
        HttpClientConfig c = new HttpClientConfig("https://x", 100, 0);
        // prints: full(https://x, 100, 0)
        System.out.println(c.retries);
        // prints: 0
    }
}`, note: 'Fits a few optional parameters with sensible defaults. Funnel every overload into one “full” constructor so validation lives in one place. With more than ~3 optional parameters, switch to a builder.' },
    { title: 'Constructors 2: private constructor + static factories', lang: 'java', code: `// Java 21: constructors, variation 2 - static factories instead of ambiguous overloads
public class Main {
    static final class Money {
        private static final Money ZERO = new Money(0);   // cached instance
        private final long cents;

        private Money(long cents) { this.cents = cents; } // hidden: callers use names

        // Two "constructors" with the same parameter type are impossible;
        // two named factories are fine.
        static Money ofCents(long cents) { return cents == 0 ? ZERO : new Money(cents); }
        static Money ofEuros(long euros) { return ofCents(Math.multiplyExact(euros, 100)); }
        static Money parse(String s) {                     // "12.34"
            String[] p = s.split("\\\\.");
            return ofCents(Long.parseLong(p[0]) * 100 + (p.length > 1 ? Long.parseLong(p[1]) : 0));
        }
        @Override public String toString() { return cents / 100 + "." + String.format("%02d", cents % 100); }
    }

    public static void main(String[] args) {
        System.out.println(Money.ofEuros(12));
        // prints: 12.00
        System.out.println(Money.parse("3.07"));
        // prints: 3.07
        System.out.println(Money.ofCents(0) == Money.ofCents(0));   // factory may reuse instances
        // prints: true
    }
}`, note: 'Fits when overloads would share a parameter type (<code>ofCents(long)</code> vs <code>ofEuros(long)</code>), when you want to cache instances, or return a subtype. The JDK does this everywhere: <code>List.of</code>, <code>Optional.of</code>, <code>Duration.ofSeconds</code>.' },
    { title: 'Constructors 3: static init, instance init, constructor order', lang: 'java', code: `// Java 21: constructors, variation 3 - initialisation order (static, instance, constructor)
public class Main {
    static class Widget {
        static int created;                               // one per class
        static { System.out.println("static init (once, on first use)"); }

        final int id;
        { System.out.println("instance initializer"); }   // runs before the constructor body

        Widget() {
            id = ++created;
            System.out.println("constructor, id=" + id);
        }
    }

    public static void main(String[] args) {
        System.out.println("main starts");
        // prints: main starts
        new Widget();
        // prints: static init (once, on first use)
        // prints: instance initializer
        // prints: constructor, id=1
        new Widget();
        // prints: instance initializer
        // prints: constructor, id=2
    }
}`, note: 'Know this order for interviews and for debugging “why is this null?”. In real code prefer plain field initialisers and constructors over initializer blocks.' },
    { title: 'Static vs instance members and counters', lang: 'java', code: `// Java 21: static vs instance members, and three kinds of counters
import java.util.concurrent.atomic.AtomicLong;

public class Main {
    static class Order {
        static int naiveCount;                            // shared by ALL orders; races under threads
        static final AtomicLong SEQ = new AtomicLong();   // shared and thread-safe
        final long id;                                    // per object
        int views;                                        // per object, mutable

        Order() {
            naiveCount++;
            id = SEQ.incrementAndGet();
        }
        void view() { views++; }
        static String describeCount() {                   // static: no 'this'
            // return "" + views;   // compile error: non-static field from static context
            return "orders=" + naiveCount + " seq=" + SEQ.get();
        }
    }

    public static void main(String[] args) throws Exception {
        Order a = new Order(), b = new Order();
        a.view(); a.view(); b.view();
        System.out.println(a.id + " " + a.views + " | " + b.id + " " + b.views);
        // prints: 1 2 | 2 1
        System.out.println(Order.describeCount());
        // prints: orders=2 seq=2

        // 4 threads x 10_000 creations: AtomicLong is exact; the int++ usually loses updates.
        Order.naiveCount = 0; Order.SEQ.set(0);
        Thread[] ts = new Thread[4];
        for (int i = 0; i < ts.length; i++) {
            ts[i] = new Thread(() -> { for (int j = 0; j < 10_000; j++) new Order(); });
            ts[i].start();
        }
        for (Thread t : ts) t.join();
        System.out.println("seq=" + Order.SEQ.get());
        // prints: seq=40000
        System.out.println("naive<=40000: " + (Order.naiveCount <= 40_000));   // value varies per run
        // prints: naive<=40000: true
    }
}`, note: 'Instance fields are per object; static fields are one per class, shared by every thread. Use an <code>AtomicLong</code> (or a DB sequence) for shared counters; a plain <code>static int++</code> loses updates under load.' },
    { title: 'Access modifiers in practice', lang: 'java', code: `// Java 21: access modifiers - private, package-private, protected, public
// One file = one package, so the "other package" cases are shown as comments.
public class Main {
    public static class Repo {
        public String name = "orders";        // everyone
        protected int poolSize = 10;          // same package + subclasses anywhere
        int timeoutMs = 500;                  // (no keyword) package-private: same package only
        private String password = "s3cret";   // this top-level class's nest only

        private void connect() { System.out.println("connect as " + name); }
        public void start() { connect(); }    // public API calls private helper
    }

    public static class CachedRepo extends Repo {
        void tune() {
            poolSize = 20;                    // protected: OK in subclass
            // password = "x";                // compile error if CachedRepo were a separate top-level class
        }
    }

    public static void main(String[] args) {
        Repo r = new Repo();
        r.start();
        // prints: connect as orders
        CachedRepo c = new CachedRepo();
        c.tune();
        System.out.println(c.poolSize + " " + c.timeoutMs);
        // prints: 20 500

        // Nested classes share private access with their enclosing class ("nestmates", Java 11+):
        System.out.println(r.password.length());
        // prints: 6
        /* From a class in another package:
             r.name        OK  (public)
             r.poolSize    error, unless inside a subclass, through a subclass reference
             r.timeoutMs   error (package-private)
             r.password    error (private)                                              */
    }
}`, note: 'Default to <code>private</code>, widen only when needed. Package-private is great for classes that only one package (and its tests) should see; <code>protected</code> is an API promise to subclasses.' },
    { title: 'Nested classes 1: static nested vs inner', lang: 'java', code: `// Java 21: nested classes, variation 1 - static nested vs inner (non-static)
import java.util.Iterator;
import java.util.NoSuchElementException;

public class Main {
    static class Range implements Iterable<Integer> {
        private final int from, to;
        Range(int from, int to) { this.from = from; this.to = to; }

        // Static nested: no hidden link to an outer instance. Use it by default.
        static Range of(int from, int to) { return new Range(from, to); }
        record Bounds(int from, int to) {}            // nested records are implicitly static
        Bounds bounds() { return new Bounds(from, to); }

        // Inner class: each instance holds a hidden reference Range.this,
        // so it can read from/to directly.
        class Cursor implements Iterator<Integer> {
            private int next = from;
            public boolean hasNext() { return next < to; }
            public Integer next() {
                if (!hasNext()) throw new NoSuchElementException();
                return next++;
            }
        }
        public Iterator<Integer> iterator() { return new Cursor(); }
    }

    public static void main(String[] args) {
        Range r = Range.of(1, 4);
        for (int i : r) System.out.print(i + " ");
        System.out.println();
        // prints: 1 2 3 
        System.out.println(r.bounds());
        // prints: Bounds[from=1, to=4]

        Range.Cursor c = r.new Cursor();            // odd syntax: inner needs an outer instance
        System.out.println(c.next() + c.next());
        // prints: 3
    }
}`, note: 'Use static nested classes (and nested records) by default. Use an inner class only when it really needs the outer instance, like an iterator over its parent. Inner instances keep the outer object alive (a classic memory leak with long-lived listeners).' },
    { title: 'Nested classes 2: local, anonymous, lambda', lang: 'java', code: `// Java 21: nested classes, variation 2 - local class, anonymous class, lambda
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public class Main {
    interface Greeter { String greet(String name); }

    static List<String> run(String prefix) {
        List<String> out = new ArrayList<>();

        // Local class: declared inside a method; sees effectively-final locals.
        class Polite implements Greeter {
            public String greet(String n) { return prefix + " " + n; }
        }

        // Anonymous class: one-off implementation; can hold state; 'this' = the anonymous object.
        Greeter counting = new Greeter() {
            private int calls;
            public String greet(String n) { return n + " #" + (++calls); }
        };

        // Lambda: only for functional interfaces (one abstract method); no own state, no own 'this'.
        Greeter shout = n -> n.toUpperCase() + "!";

        for (Greeter g : List.of(new Polite(), counting, counting, shout)) out.add(g.greet("ann"));
        // prefix = "x";   // compile error: prefix must be effectively final to be captured
        return out;
    }

    public static void main(String[] args) {
        System.out.println(run("Hello"));
        // prints: [Hello ann, ann #1, ann #2, ANN!]

        // Everyday use: anonymous Comparator vs lambda vs method reference - same behaviour.
        List<String> names = new ArrayList<>(List.of("bob", "Al", "carla"));
        names.sort(new Comparator<String>() {
            public int compare(String a, String b) { return Integer.compare(a.length(), b.length()); }
        });
        names.sort((a, b) -> Integer.compare(a.length(), b.length()));
        names.sort(Comparator.comparingInt(String::length));
        System.out.println(names);
        // prints: [Al, bob, carla]
    }
}`, note: 'Lambda when the target is a functional interface and you need no state; anonymous class when you need fields or several methods; local class when the helper is reused within one method. All three capture only effectively-final locals.' },
    { title: 'equals / hashCode / toString: forgotten vs hand-written vs record', lang: 'java', code: `// Java 21: equals / hashCode / toString - hand-written class vs record
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

public class Main {
    // 1) Forgot equals/hashCode: identity semantics from Object.
    static class SkuV1 {
        final String code;
        SkuV1(String code) { this.code = code; }
    }

    // 2) Hand-written, the correct way.
    static final class SkuV2 {
        private final String code;
        private final int size;
        SkuV2(String code, int size) { this.code = code; this.size = size; }

        @Override public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof SkuV2 other)) return false;     // pattern matching (Java 16+)
            return size == other.size && code.equals(other.code);
        }
        @Override public int hashCode() { return Objects.hash(code, size); }  // same fields as equals
        @Override public String toString() { return "SkuV2{" + code + "/" + size + "}"; }
    }

    // 3) Record: the compiler writes all three from the components.
    record SkuV3(String code, int size) {}

    public static void main(String[] args) {
        Set<Object> s1 = new HashSet<>();
        s1.add(new SkuV1("A")); s1.add(new SkuV1("A"));
        System.out.println(s1.size());
        // prints: 2

        Set<SkuV2> s2 = new HashSet<>();
        s2.add(new SkuV2("A", 42)); s2.add(new SkuV2("A", 42));
        System.out.println(s2.size() + " " + s2);
        // prints: 1 [SkuV2{A/42}]

        Set<SkuV3> s3 = new HashSet<>();
        s3.add(new SkuV3("A", 42)); s3.add(new SkuV3("A", 42));
        System.out.println(s3.size() + " " + s3);
        // prints: 1 [SkuV3[code=A, size=42]]

        System.out.println(new SkuV1("A").toString().startsWith("Main$SkuV1@"));   // ClassName@hexHash
        // prints: true
    }
}`, note: 'Records are the default for value types (Java 16+). Hand-write when you must exclude a field, compare case-insensitively, or can’t use a record (JPA entities: base equality on the id, carefully). Never write equals without hashCode.' }
  ]
});
