IA.register({
  track: 'java',
  slug: 'java-inheritance-interfaces',
  title: 'Inheritance & interfaces',
  tagline: '<code>extends</code> lets a class reuse a parent’s behavior and replace parts of it (<b>override</b>). <code>implements</code> lets it promise to provide an <b>interface’s</b> methods. A variable of the parent type can hold any child object. At run time, the JVM runs the <b>real object’s</b> method. That is polymorphism.',
  tldr: {
    problem: 'Four common mix-ups:<ul><li>overloading vs overriding,</li><li>forgetting that the parent constructor runs first,</li><li>expecting fields to be picked at run time like methods,</li><li>not knowing when to pick an abstract class over an interface.</li></ul>',
    model: 'A class can <code>extend</code> one class but <code>implement</code> many interfaces. The <b>declared</b> type decides what you may call, at compile time. The <b>actual</b> object decides which override runs, at run time. Choosing the method at run time is called dynamic dispatch.',
    hook: '“Abstract class or interface?” Use an interface for a skill many unrelated types share (<code>Comparable</code>, <code>Runnable</code>). Use an abstract class when subclasses share state and code. Since Java 8, interfaces can have <code>default</code> method bodies. They still can’t have instance fields.',
    facts: [
      { v: '1 + n', l: 'a class extends exactly one class (<code>Object</code> if you write none). It may implement any number of interfaces' },
      { v: '@Override', l: 'is optional. With it, the compiler checks that you really override something, so a typo fails to compile' },
      { v: 'Java 8 / 9', l: 'interfaces gained <code>default</code> and <code>static</code> methods in Java 8, and <code>private</code> methods in Java 9' }
    ]
  },
  intro: {
    what: '<b>Inheritance</b> means one class builds on another. <code>class Dog extends Animal</code> gets all of Animal’s fields and methods, and can <b>override</b> (replace) some of them. An <b>interface</b> is a list of methods a class promises to provide, without saying how. A class <code>implements</code> it. Both let you write code against a general type (<code>Animal</code>, <code>List</code>). That code then works with any specific type. This is <b>polymorphism</b>.',
    analogy: { icon: '🔌', title: 'Plugs and appliances', text: 'An interface is the wall socket shape. Anything with the right plug works, whether it’s a lamp or a kettle. Inheritance is a product line: the “Deluxe Kettle” is built from the basic kettle design and changes a few parts. You plug in without caring which model it is. Each appliance does its own thing.' },
    steps: [
      { t: 'Extend a class', d: 'The child inherits fields and methods. Call the parent constructor with <code>super(...)</code>.', code: 'class Animal {\n    final String name;\n    Animal(String name) { this.name = name; }\n    String speak() { return "..."; }\n}\nclass Dog extends Animal {\n    Dog(String name) { super(name); }\n}' },
      { t: 'Override a method', d: 'Write a method with the same signature in the child. <code>@Override</code> asks the compiler to check that it really overrides.', code: 'class Dog extends Animal {\n    Dog(String n) { super(n); }\n    @Override String speak() { return "Woof"; }\n}' },
      { t: 'Use the parent type', d: 'The variable type is Animal. The object is a Dog. So Dog’s method runs.', code: 'Animal a = new Dog("Rex");\na.speak();   // "Woof"' },
      { t: 'Make it abstract', d: 'You can’t create an object of an abstract class with <code>new</code>. It may leave methods without a body for subclasses to fill in.', code: 'abstract class Shape {\n    abstract double area();\n}' },
      { t: 'Define an interface', d: 'An interface is a contract: a list of methods. A class can implement several interfaces.', code: 'interface Payable { long amountCents(); }\nrecord Invoice(long amountCents) implements Payable {}' }
    ],
    terms: [
      ['superclass / subclass', 'Parent and child in an <code>extends</code> relationship.'],
      ['super', '<code>super(...)</code> calls the parent constructor. <code>super.m()</code> calls the parent’s version of a method.'],
      ['override', 'A subclass method with the same signature that replaces the inherited one at run time.'],
      ['abstract', 'A class that can’t be created directly, or a method with no body.'],
      ['interface', 'A named contract of methods. It can have <code>default</code> and <code>static</code> methods, but no instance fields.'],
      ['polymorphism', 'One variable type, many object types, each running its own override.']
    ]
  },
  visual: {
    title: 'super, dynamic dispatch, abstract classes and default methods',
    caption: 'Pick a scenario, then press <b>Play</b> or <b>Step</b>.<ul><li><b>extends &amp; super</b>: the parent constructor runs first, then <code>super.speak()</code> reuses the parent method.</li><li><b>Polymorphism</b>: one line of code runs against three object types.</li><li><b>Abstract class</b>: a template method (the parent fixes the steps, subclasses fill them in).</li><li><b>Interfaces &amp; default</b>: a record implementing two interfaces.</li></ul>'
  },
  gotchas: [
    { trap: 'Overloading when you meant to override', code: `class Point {
    int x, y;
    public boolean equals(Point other) {   // overload, not override!
        return x == other.x && y == other.y;
    }
}
Set<Point> s = new HashSet<>();   // uses equals(Object): your method is ignored`, why: '<code>Object.equals</code> takes an <code>Object</code>. A method taking <code>Point</code> has a different signature. It is an overload, and collections never call it.', fix: 'Always write <code>@Override</code>. Here it would fail with “method does not override or implement a method from a supertype”. Use <code>equals(Object o)</code> and see <a href="equals-hashcode.html">equals &amp; hashCode</a>.' },
    { trap: 'Expecting fields to be polymorphic', code: `class P { String name = "P"; }
class Q extends P { String name = "Q"; }   // hides, doesn't override
P p = new Q();
p.name;   // "P"`, why: 'Only instance methods are picked at run time. Fields and static methods follow the <b>declared</b> type. A same-named field in a subclass creates a second field that hides the parent’s.', fix: 'Keep fields private and expose them through methods. Never redeclare a parent’s field.' },
    { trap: 'Calling an overridable method from a constructor', code: `class Base {
    Base() { init(); }
    void init() { }
}
class Sub extends Base {
    private final List<String> items = new ArrayList<>();
    @Override void init() { items.add("x"); }   // NPE: items is still null
}`, why: 'The parent constructor runs <i>before</i> the subclass’s field initializers. So the override runs on a half-built object, and <code>items.add</code> throws <code>NullPointerException</code> (NPE).', fix: 'Don’t call overridable methods from constructors. Make such methods <code>private</code> or <code>final</code>. Or use a static factory that calls <code>init()</code> after construction.' },
    { trap: 'Forgetting the parent has no no-arg constructor', code: `class Animal { Animal(String name) { } }
class Dog extends Animal {
    Dog() { }   // compile error: constructor Animal cannot be applied to given types
}`, why: 'Every constructor calls a parent constructor with <code>super(...)</code>. If you don’t write one, the compiler inserts <code>super()</code>. <code>Animal</code> has no no-argument constructor, so that call fails.', fix: 'Call the right parent constructor explicitly: <code>Dog() { super("dog"); }</code>.' },
    { trap: 'Narrowing visibility or forgetting <code>public</code> when implementing an interface', code: `interface Greeter { String greet(); }
class Hi implements Greeter {
    String greet() { return "hi"; }   // compile error: attempting to assign weaker access privileges
}`, why: 'Interface methods are implicitly <code>public</code>. An override can’t be less visible than the method it overrides. Without a modifier, <code>greet()</code> is package-private.', fix: 'Declare it <code>public String greet()</code>.' },
    { trap: 'Deep inheritance for code reuse', code: `class BaseService { … }
class AuditedService extends BaseService { … }
class CachedAuditedService extends AuditedService { … }
class OrderService extends CachedAuditedService { … }`, why: 'Each level depends on the internals of the one above. This is the “fragile base class” problem: a change at the top can break every child.', fix: 'Prefer <b>composition</b> (holding other objects as fields). Give <code>OrderService</code> an <code>AuditLog</code> and a <code>Cache</code> as fields. Use inheritance only for real “is-a” relationships.' }
  ],
  scenarios: [
    { title: 'Duplicate orders in a HashSet', symptom: 'De-duplicating orders with a <code>HashSet&lt;OrderKey&gt;</code> lets duplicates through. Yet unit tests that call <code>a.equals(b)</code> directly pass.', diagnose: 'The test passes because it calls the overload that takes an OrderKey. HashSet calls equals(Object) and hashCode(). The class overrode neither.', cause: '<code>public boolean equals(OrderKey other)</code> overloaded <code>Object.equals</code> instead of overriding it. <code>hashCode</code> was missing too.', fix: 'Turn the key into a record, which generates <code>equals</code> and <code>hashCode</code>. Or override both properly, with <code>@Override</code>.', fixCode: `public record OrderKey(String customerId, String sku) {}` },
    { title: 'NullPointerException only in one subclass', symptom: 'A new <code>PdfExporter</code> throws <code>NullPointerException</code> as soon as it is constructed. Other exporters work.', diagnose: 'The stack trace shows AbstractExporter.<init> (its constructor) calling configure(). PdfExporter overrides configure(), and the override reads a field that PdfExporter sets.', cause: 'The parent constructor called an overridable method before the subclass fields were initialized.', fix: 'Move the hook out of the constructor. Call it from a final method once the object is fully built.', fixCode: `public abstract class AbstractExporter {
    protected AbstractExporter() { }                 // no overridable calls here
    public final void export(Report r) {
        configure();                                  // object is fully built now
        write(r);
    }
    protected abstract void configure();
    protected abstract void write(Report r);
}` }
  ],
  puzzles: [
    { kind: 'predict', q: 'Parent type, child object. What does this print?', code: `public class Main {
    static class Animal { String speak() { return "..."; } }
    static class Dog extends Animal {
        @Override String speak() { return "Woof"; }
    }

    public static void main(String[] args) {
        Animal a = new Dog();
        System.out.println(a.speak());
    }
}`, options: ['...', 'Woof', 'Compile error: Animal has no Dog methods', 'ClassCastException'], answer: 1, explain: 'The declared type <code>Animal</code> only decides that <code>speak()</code> may be called. At run time, the JVM looks at the actual object, a <code>Dog</code>, and runs its override.', run: true, expect: 'Woof' },
    { kind: 'predict', q: 'Three levels of constructors. What does this print?', code: `public class Main {
    static class A { A() { System.out.print("A"); } }
    static class B extends A { B() { System.out.print("B"); } }
    static class C extends B { C() { System.out.print("C"); } }

    public static void main(String[] args) {
        new C();
        System.out.println();
    }
}`, options: ['CBA', 'ABC', 'C', 'AC'], answer: 1, explain: 'Each constructor implicitly starts with <code>super()</code>. So each call first goes up the chain, and the bodies run from the top down: A, then B, then C.', run: true, expect: 'ABC' },
    { kind: 'predict', q: 'A field and a method with the same name in parent and child. What does this print?', code: `public class Main {
    static class P {
        String name = "P";
        String get() { return name; }
    }
    static class Q extends P {
        String name = "Q";
        @Override String get() { return name; }
    }

    public static void main(String[] args) {
        P p = new Q();
        System.out.println(p.name + " " + p.get());
    }
}`, options: ['Q Q', 'P P', 'P Q', 'Q P'], answer: 2, explain: 'Field access uses the declared type (<code>P</code>), so <code>p.name</code> is "P". The method is overridden, so the JVM runs the real object’s (<code>Q</code>) version, which reads Q’s <code>name</code>: "Q". Fields hide. Methods override.', run: true, expect: 'P Q' },
    { kind: 'predict', q: 'Overloading meets overriding. What does this print?', code: `public class Main {
    static class Animal { String speak() { return "..."; } }
    static class Dog extends Animal {
        @Override String speak() { return "Woof"; }
    }
    static String who(Animal a) { return "animal"; }
    static String who(Dog d)    { return "dog"; }

    public static void main(String[] args) {
        Animal a = new Dog();
        System.out.println(who(a) + " " + a.speak());
    }
}`, options: ['dog Woof', 'animal Woof', 'animal ...', 'dog ...'], answer: 1, explain: 'The compiler picks the overload <code>who(...)</code> from the declared type <code>Animal</code>. The JVM picks the override <code>speak()</code> at run time from the object, a Dog.', run: true, expect: 'animal Woof' },
    { kind: 'predict', q: 'Calling an interface’s default from an override. What does this print?', code: `public class Main {
    interface Greeter {
        default String greet() { return "Hello"; }
    }
    static class Polite implements Greeter {
        @Override public String greet() { return Greeter.super.greet() + ", please"; }
    }

    public static void main(String[] args) {
        Greeter g = new Polite();
        System.out.println(g.greet());
    }
}`, options: ['Hello', 'Hello, please', ', please', 'Compile error: super in interface'], answer: 1, explain: '<code>Greeter.super.greet()</code> calls that interface’s default version. The same syntax settles a clash when two interfaces provide the same default method.', run: true, expect: 'Hello, please' },
    { kind: 'predict', q: 'An override called from the parent constructor. What does this print?', code: `public class Main {
    static class Base {
        Base() { System.out.print(describe() + " "); }
        String describe() { return "base"; }
    }
    static class Sub extends Base {
        String label = "sub";
        @Override String describe() { return label; }
    }

    public static void main(String[] args) {
        new Sub();
        System.out.println("done");
    }
}`, options: ['base done', 'sub done', 'null done', 'NullPointerException'], answer: 2, explain: 'Java picks <code>Sub.describe()</code> even inside <code>Base</code>’s constructor. But <code>label</code> isn’t set yet, because field initializers run after <code>super()</code> returns. So the method returns <code>null</code>, which prints as “null”.', run: true, expect: 'null done' },
    { kind: 'predict', q: 'Static methods with the same signature. What does this print?', code: `public class Main {
    static class A { static String id() { return "A"; } }
    static class B extends A { static String id() { return "B"; } }

    public static void main(String[] args) {
        A x = new B();
        System.out.println(x.id() + " " + B.id());
    }
}`, options: ['B B', 'A B', 'A A', 'Compile error'], answer: 1, explain: 'Static methods are not overridden, only <b>hidden</b>. The compiler binds <code>x.id()</code> to the declared type <code>A</code>. Calling a static method through an object is legal but misleading.', run: true, expect: 'A B' },
    { kind: 'concept', q: 'Interfaces vs abstract classes: which statement is true?', options: ['An interface can have instance fields', 'A class can implement several interfaces but extend only one class', 'An interface can have a constructor', 'Abstract classes cannot have concrete methods'], answer: 1, explain: 'The key difference: a class can inherit several <b>types</b> through interfaces. Interfaces have no instance fields (only <code>static final</code> constants) and no constructors. Abstract classes can have fields, constructors and full methods.' }
  ],
  interview: [
    { q: 'Overloading vs overriding?', a: '<ul><li><b>Overloading</b>: same name, different parameters. The compiler picks one at <b>compile time</b> from declared types.</li><li><b>Overriding</b>: same signature in a subclass. The JVM picks one at <b>run time</b> from the object’s class.</li></ul><p>An override may return a subtype (a covariant return). It may not reduce visibility or throw broader checked exceptions.</p>', lvl: 'core' },
    { q: 'Abstract class vs interface: when do you use each?', a: '<ul><li><b>Interface</b>: a contract, often shared by unrelated classes. A class can implement many. No instance state.</li><li><b>Abstract class</b>: a half-built class for close relatives that share fields, constructors or helpers. A class can extend only one.</li></ul><p>Start with interfaces. Use an abstract class when you need shared state or a template method (a fixed algorithm with steps that subclasses fill in).</p>', lvl: 'core' },
    { q: 'What is polymorphism?', a: '<p>Code written for a general type works with any subtype. Each object brings its own behavior. With <code>List&lt;String&gt; l = new ArrayList&lt;&gt;();</code>, <code>l.add(...)</code> runs ArrayList’s code. Swap in <code>LinkedList</code>, and the calling code stays the same.</p>', lvl: 'core' },
    { q: 'What does <code>super</code> do?', a: '<ul><li><code>super(args)</code> in a constructor calls the parent constructor. If you leave it out, the compiler adds <code>super()</code>. Up to Java 24 it must be the first statement. Java 25+ allows some statements before it.</li><li><code>super.method()</code> calls the parent’s implementation from inside an override.</li><li><code>Iface.super.method()</code> calls a specific interface’s default method.</li></ul>', lvl: 'core' },
    { q: 'Why were default methods added to interfaces?', a: '<p>Java 8 had to add methods like <code>Collection.stream()</code> to old interfaces. Adding an abstract method would have broken every class that implemented them. A default method gives those classes a working body without any change. If a class gets the same default from two interfaces, it must override it. The override can delegate with <code>A.super.m()</code>.</p>', fu: 'Class vs interface conflict? A method from a superclass always wins over an interface default (“class wins”).', lvl: 'core' },
    { q: 'Can you override a static, private or final method?', a: '<ul><li><code>static</code>: no. A static method with the same signature in a subclass <b>hides</b> it.</li><li><code>private</code>: no. It isn’t inherited, so a same-named method in the subclass is unrelated.</li><li><code>final</code>: no. That is what <code>final</code> forbids. A <code>final</code> class can’t be extended at all (e.g. <code>String</code>).</li></ul>', lvl: 'core' },
    { q: 'What is the “is-a” vs “has-a” rule, and why prefer composition?', a: '<p>Use <code>extends</code> only when the child truly <i>is a</i> parent and works anywhere the parent does. Otherwise, keep the other object as a field (<i>has a</i>). Composition avoids fragile parent classes and lets you swap parts. Classic counter-example: <code>Stack extends Vector</code>. It exposes Vector methods like <code>add(index, e)</code> that let callers insert into the middle of the stack.</p>', lvl: 'core' },
    { q: 'How do you check and cast a type safely?', a: '<p>Since Java 16, pattern matching for <code>instanceof</code> checks the type and binds a typed variable in one step: <code>if (shape instanceof Circle c) { c.radius(); }</code>. A plain cast to the wrong type throws <code>ClassCastException</code> at run time. If you find many <code>instanceof</code> branches, consider an overridden method. Or use sealed types with a <code>switch</code> (Java 21+): see <a href="sealed-pattern-matching.html">Sealed types &amp; pattern matching</a>.</p>', lvl: 'core' },
    { q: 'How does the JVM find the method to run for a virtual call?', a: '<p>The compiler emits an <code>invokevirtual</code> (or <code>invokeinterface</code>) bytecode instruction with the method’s signature. At run time, the JVM looks the method up from the object’s actual class, usually through a per-class method table (vtable). If only one version is loaded, the just-in-time (JIT) compiler often inlines it, so the call costs nothing extra.</p>', lvl: 'deep' },
    { q: 'What do <code>equals</code>, <code>hashCode</code> and <code>toString</code> do if you don’t override them?', a: '<p>They come from <code>Object</code>:</p><ul><li><code>equals</code> checks identity (<code>==</code>).</li><li><code>hashCode</code> is identity-based.</li><li><code>toString</code> prints <code>ClassName@hexHash</code>.</li></ul><p>To compare by value, override <code>equals</code> and <code>hashCode</code> together, or use a record.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Strategy via an interface', lang: 'java', code: `// Java 21
public interface PricingRule {
    long apply(long cents);

    static PricingRule none() { return c -> c; }               // static factory
    default PricingRule then(PricingRule next) {               // default combinator
        return c -> next.apply(apply(c));
    }
}

public record PercentOff(int pct) implements PricingRule {
    public long apply(long cents) { return cents * (100 - pct) / 100; }
}
public record FlatOff(long off) implements PricingRule {
    public long apply(long cents) { return Math.max(0, cents - off); }
}

PricingRule rule = new PercentOff(10).then(new FlatOff(500));
long price = rule.apply(10_000);   // 10000 → 9000 → 8500`, note: 'Callers depend on <code>PricingRule</code>, never on concrete classes. Adding a new rule needs no changes elsewhere.' },
    { title: 'Template method in an abstract class', lang: 'java', code: `public abstract class ImportJob {
    public final ImportResult run(Path file) {          // final: the algorithm is fixed
        List<String> lines = read(file);
        int ok = 0;
        for (String line : lines) {
            if (validate(line)) { save(line); ok++; }
        }
        return new ImportResult(lines.size(), ok);
    }
    protected List<String> read(Path file) {
        try { return Files.readAllLines(file); }
        catch (IOException e) { throw new UncheckedIOException(e); }
    }
    protected abstract boolean validate(String line);   // subclasses fill in
    protected abstract void save(String line);
}
public record ImportResult(int total, int imported) {}`, note: 'Subclasses customize the steps. The parent controls their order.' },
    { title: 'The four OOP pillars in one example', lang: 'java', code: `// Java 21: the four OOP pillars in one small payment example
import java.util.List;

public class Main {
    // ABSTRACTION: callers see "a payment method that can pay", not how it works.
    interface PaymentMethod {
        String pay(long cents);
    }

    // INHERITANCE: shared state and code live once in a base class.
    static abstract class Card implements PaymentMethod {
        // ENCAPSULATION: the number is private; only a masked view leaves the object.
        private final String number;
        Card(String number) { this.number = number; }
        protected String masked() { return "****" + number.substring(number.length() - 4); }
        protected abstract long feeCents(long cents);       // subclasses fill in
        public final String pay(long cents) {                // fixed algorithm
            return getClass().getSimpleName() + " " + masked() + " charged " + (cents + feeCents(cents));
        }
    }
    static class DebitCard extends Card {
        DebitCard(String n) { super(n); }
        protected long feeCents(long c) { return 0; }
    }
    static class CreditCard extends Card {
        CreditCard(String n) { super(n); }
        protected long feeCents(long c) { return c * 2 / 100; }   // 2 %
    }
    record Wallet(String email) implements PaymentMethod {
        public String pay(long cents) { return "Wallet " + email + " charged " + cents; }
    }

    public static void main(String[] args) {
        // POLYMORPHISM: one loop, one call, three behaviors chosen at run time.
        List<PaymentMethod> methods = List.of(
            new DebitCard("4111111111111111"), new CreditCard("5500000000000004"), new Wallet("a@x.io"));
        for (PaymentMethod m : methods) System.out.println(m.pay(10_000));
        // prints: DebitCard ****1111 charged 10000
        // prints: CreditCard ****0004 charged 10200
        // prints: Wallet a@x.io charged 10000
    }
}`, note: 'A compact answer to “explain object-oriented programming (OOP)”:<ul><li>encapsulation: a private number, a masked view,</li><li>abstraction: the interface,</li><li>inheritance: shared Card code,</li><li>polymorphism: one loop, three behaviors.</li></ul>' },
    { title: 'Overloading vs overriding', lang: 'java', code: `// Java 21: overloading (compile time) vs overriding (run time)
public class Main {
    static class Printer {
        // OVERLOADS: same name, different parameter lists. The COMPILER picks one
        // from the declared (static) types of the arguments.
        String print(Object o)  { return "Object"; }
        String print(String s)  { return "String"; }
        String print(Integer i) { return "Integer"; }
        String print(long l)    { return "long"; }

        String who() { return "Printer"; }      // will be overridden
    }
    static class FancyPrinter extends Printer {
        @Override String who() { return "FancyPrinter"; }     // OVERRIDE: same signature
        @Override String print(Object o) { return "Fancy-Object"; }
    }

    public static void main(String[] args) {
        Printer p = new FancyPrinter();
        Object o = "hello";                       // declared Object, actually a String

        System.out.println(p.print(o));           // overload chosen by DECLARED type (Object),
        // prints: Fancy-Object
        //                                           then override chosen by RUNTIME type (Fancy)
        System.out.println(p.print("hello"));     // String overload; FancyPrinter doesn't override it
        // prints: String
        System.out.println(p.print(5));           // int: widening to long beats boxing to Integer
        // prints: long
        System.out.println(p.print((String) null));   // null needs a cast when two overloads fit
        // prints: String
        System.out.println(p.who());
        // prints: FancyPrinter
    }
}`, note: 'The compiler picks the overload from declared argument types. Widening beats boxing, and boxing beats varargs. The JVM picks the override at run time from the object. Interviewers often mix both on one call.' },
    { title: 'Static method hiding and covariant returns', lang: 'java', code: `// Java 21: static methods are HIDDEN, not overridden; covariant return types
public class Main {
    static class Parent {
        static String kind() { return "static Parent"; }
        String name() { return "instance Parent"; }
        Parent copy() { return new Parent(); }
    }
    static class Child extends Parent {
        static String kind() { return "static Child"; }   // hides Parent.kind(); no @Override allowed
        @Override String name() { return "instance Child"; }
        @Override Child copy() { return new Child(); }    // covariant return: Child is-a Parent
        void childOnly() { System.out.println("childOnly()"); }
    }

    public static void main(String[] args) {
        Parent p = new Child();
        System.out.println(p.kind());            // static: bound to DECLARED type (IDE warns)
        // prints: static Parent
        System.out.println(Child.kind());        // always call statics via the class name
        // prints: static Child
        System.out.println(p.name());            // instance: dynamic dispatch
        // prints: instance Child

        Child c = new Child();
        c.copy().childOnly();                    // no cast needed thanks to covariant return
        // prints: childOnly()
        Parent viaParent = p.copy();             // still a Child at run time
        System.out.println(viaParent.getClass().getSimpleName());
        // prints: Child
    }
}`, note: 'Static methods are never picked at run time, so always call them via the class name. A covariant return lets a subclass narrow the return type (<code>clone()</code>, builders, fluent APIs). Callers then need no cast.' },
    { title: 'Abstract class vs interface, side by side', lang: 'java', code: `// Java 21: abstract class vs interface - same problem, both tools
import java.util.List;

public class Main {
    // INTERFACE: a capability; no instance state; many per class.
    interface Exporter {
        String export(List<String> rows);
        default String contentType() { return "text/plain"; }
    }

    // ABSTRACT CLASS: shared state + constructor + protected helpers; one per class.
    static abstract class AbstractExporter implements Exporter {
        private int exported;                          // state: impossible in an interface
        protected final String separator;
        protected AbstractExporter(String separator) { this.separator = separator; }

        @Override public final String export(List<String> rows) {   // template method
            exported += rows.size();
            return header() + String.join(separator, rows);
        }
        protected abstract String header();
        int exported() { return exported; }
    }

    static class CsvExporter extends AbstractExporter {
        CsvExporter() { super(","); }
        protected String header() { return "id,"; }
        @Override public String contentType() { return "text/csv"; }
    }
    static class PipeExporter extends AbstractExporter {
        PipeExporter() { super("|"); }
        protected String header() { return ""; }
    }
    // A record can't extend a class, but it can implement interfaces.
    record JsonExporter() implements Exporter {
        public String export(List<String> rows) { return "[\\"" + String.join("\\",\\"", rows) + "\\"]"; }
        public String contentType() { return "application/json"; }
    }

    public static void main(String[] args) {
        List<String> rows = List.of("a", "b");
        for (Exporter e : List.of(new CsvExporter(), new PipeExporter(), new JsonExporter()))
            System.out.println(e.contentType() + " -> " + e.export(rows));
        // prints: text/csv -> id,a,b
        // prints: text/plain -> a|b
        // prints: application/json -> ["a","b"]
        CsvExporter csv = new CsvExporter();
        csv.export(rows); csv.export(List.of("c"));
        System.out.println(csv.exported());
        // prints: 3
    }
}`, note: '<ul><li>Interface: unrelated types share a capability. Records and enums can implement it too.</li><li>Abstract class: subclasses share state, a constructor or protected helpers.</li></ul>A common combination: an interface for callers plus an abstract base class for implementers (<code>List</code> + <code>AbstractList</code>).' },
    { title: 'Interface default, static, private methods and the diamond', lang: 'java', code: `// Java 21: interface default, static and private methods; diamond conflict resolution
public class Main {
    interface Named {
        String name();
        default String greet() { return "Hi " + clean(name()); }       // Java 8+
        static Named of(String n) { return () -> n; }                  // Java 8+, called as Named.of
        private String clean(String s) { return s.strip(); }           // Java 9+, helper for defaults
    }
    interface Polite {
        default String greet() { return "Good day"; }
    }

    // Both interfaces supply greet(): the compiler REFUSES until the class decides.
    record Guest(String name) implements Named, Polite {
        @Override public String greet() {
            return Named.super.greet() + " / " + Polite.super.greet();   // pick or combine
        }
    }

    // Rule 1: a class method beats any interface default ("class wins").
    static class Base { public String greet() { return "from Base"; } }
    static class Staff extends Base implements Polite {}

    // Rule 2: a more specific interface beats its parent.
    interface VeryPolite extends Polite { default String greet() { return "Most honoured guest"; } }
    static class Vip implements Polite, VeryPolite {}

    public static void main(String[] args) {
        System.out.println(Named.of("  Ann ").greet());
        // prints: Hi Ann
        System.out.println(new Guest("Bob").greet());
        // prints: Hi Bob / Good day
        System.out.println(new Staff().greet());
        // prints: from Base
        System.out.println(new Vip().greet());
        // prints: Most honoured guest
    }
}`, note: 'Default methods let you add to an interface without breaking implementers. On a conflict:<ul><li>a class method wins,</li><li>else a more specific interface wins,</li><li>else you must override, and may pick one with <code>X.super.m()</code>.</li></ul>' },
    { title: 'Dynamic dispatch: methods yes, fields and arguments no', lang: 'java', code: `// Java 21: dynamic dispatch - methods are virtual, fields and statics are not
public class Main {
    static class Shape {
        String label = "shape";                         // field
        String label() { return "shape"; }              // method
        String describe() { return "I am a " + label(); }   // calls the virtual method
    }
    static class Circle extends Shape {
        String label = "circle";                        // HIDES Shape.label (two fields now!)
        @Override String label() { return "circle"; }
    }

    // Overload resolution uses static types even when the object is a Circle.
    static String kind(Shape s)  { return "kind(Shape)"; }
    static String kind(Circle c) { return "kind(Circle)"; }

    public static void main(String[] args) {
        Shape s = new Circle();
        System.out.println(s.label);                // field: declared type Shape
        // prints: shape
        System.out.println(s.label());              // method: runtime type Circle
        // prints: circle
        System.out.println(((Circle) s).label);     // cast changes the declared type
        // prints: circle
        System.out.println(s.describe());           // inherited code still dispatches down
        // prints: I am a circle
        System.out.println(kind(s));                // single dispatch: args use static type
        // prints: kind(Shape)

        // Java 21 pattern matching is the usual fix when behavior depends on the arg's real type:
        String k = switch (s) {
            case Circle c -> "pattern: Circle";
            default -> "pattern: other";
        };
        System.out.println(k);
        // prints: pattern: Circle
    }
}`, note: 'Java picks the method at run time from the receiver (the object before the dot) only. This is single dispatch. Fields, statics and the overload choice follow declared types. A Java 21+ pattern-matching <code>switch</code> covers cases where behavior depends on an argument’s real type.' },
    { title: 'Inheritance gone wrong: the InstrumentedHashSet bug', lang: 'java', code: `// Java 21: why "favor composition over inheritance" - the broken subclass (Effective Java item 18)
import java.util.Collection;
import java.util.HashSet;
import java.util.List;

public class Main {
    // Goal: count how many elements were ever added.
    static class InstrumentedHashSet<E> extends HashSet<E> {
        private int addCount = 0;

        @Override public boolean add(E e) {
            addCount++;
            return super.add(e);
        }
        @Override public boolean addAll(Collection<? extends E> c) {
            addCount += c.size();
            return super.addAll(c);     // HashSet.addAll is inherited from AbstractCollection,
        }                               // which calls add() for each element -> our add() again!
        int getAddCount() { return addCount; }
    }

    public static void main(String[] args) {
        InstrumentedHashSet<String> s = new InstrumentedHashSet<>();
        s.addAll(List.of("a", "b", "c"));
        System.out.println(s.getAddCount());   // expected 3
        // prints: 6
        // The subclass depends on an undocumented SELF-USE detail of its parent.
        // "Fix" it by removing the addCount += line and a future JDK that stops calling add()
        // from addAll() breaks it the other way. Inheritance breaks encapsulation.
    }
}`, note: 'Extending a concrete class you don’t control ties you to its self-use: which of its own methods it calls internally. Extend only classes designed for it (documented hooks, abstract bases), or your own code.' },
    { title: 'Composition fix: forwarding wrapper', lang: 'java', code: `// Java 21: the composition fix - a forwarding wrapper ("decorator")
import java.util.Collection;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

public class Main {
    // Reusable forwarding class: implements the INTERFACE, holds a Set, delegates every call.
    static class ForwardingSet<E> implements Set<E> {
        private final Set<E> s;
        ForwardingSet(Set<E> s) { this.s = s; }
        public int size() { return s.size(); }
        public boolean isEmpty() { return s.isEmpty(); }
        public boolean contains(Object o) { return s.contains(o); }
        public Iterator<E> iterator() { return s.iterator(); }
        public Object[] toArray() { return s.toArray(); }
        public <T> T[] toArray(T[] a) { return s.toArray(a); }
        public boolean add(E e) { return s.add(e); }
        public boolean remove(Object o) { return s.remove(o); }
        public boolean containsAll(Collection<?> c) { return s.containsAll(c); }
        public boolean addAll(Collection<? extends E> c) { return s.addAll(c); }
        public boolean retainAll(Collection<?> c) { return s.retainAll(c); }
        public boolean removeAll(Collection<?> c) { return s.removeAll(c); }
        public void clear() { s.clear(); }
        @Override public boolean equals(Object o) { return s.equals(o); }
        @Override public int hashCode() { return s.hashCode(); }
        @Override public String toString() { return s.toString(); }
    }

    static class InstrumentedSet<E> extends ForwardingSet<E> {
        private int addCount = 0;
        InstrumentedSet(Set<E> s) { super(s); }
        @Override public boolean add(E e) { addCount++; return super.add(e); }
        @Override public boolean addAll(Collection<? extends E> c) { addCount += c.size(); return super.addAll(c); }
        int getAddCount() { return addCount; }
    }

    public static void main(String[] args) {
        InstrumentedSet<String> s = new InstrumentedSet<>(new HashSet<>());
        s.addAll(List.of("a", "b", "c"));        // inner HashSet calls ITS OWN add(), not ours
        System.out.println(s.getAddCount());
        // prints: 3

        // Bonus: works with ANY Set implementation, chosen at run time.
        InstrumentedSet<String> sorted = new InstrumentedSet<>(new TreeSet<>());
        sorted.add("z"); sorted.add("a");
        System.out.println(sorted + " " + sorted.getAddCount());
        // prints: [a, z] 2
    }
}`, note: 'Wrap and delegate instead of extending. The wrapper works with any implementation and survives changes to it. Spring AOP (aspect-oriented programming) proxies and <code>Collections.unmodifiableList</code> use the same idea.' },
    { title: 'Constructor order across a hierarchy and super calls', lang: 'java', code: `// Java 21: construction order across a hierarchy, super calls, and the overridable-call trap
public class Main {
    static String log(String s) { System.out.println(s); return s; }

    static class Base {
        static { log("1. Base static init"); }
        String baseField = log("3. Base field init");
        Base() {
            log("4. Base constructor body");
            hook();                                   // DANGER: virtual call from a constructor
        }
        void hook() { log("Base.hook"); }
        String hello() { return "hello from Base"; }
    }

    static class Derived extends Base {
        static { log("2. Derived static init"); }
        String name = log("6. Derived field init");   // not yet set when hook() runs!
        Derived() {
            super();                                  // implicit if omitted; first up to Java 24
            log("7. Derived constructor body");
        }
        @Override void hook() { log("5. Derived.hook sees name=" + name); }
        @Override String hello() { return super.hello() + " + Derived"; }   // reuse parent
    }

    public static void main(String[] args) {
        new Derived();
        // prints: 1. Base static init
        // prints: 2. Derived static init
        // prints: 3. Base field init
        // prints: 4. Base constructor body
        // prints: 5. Derived.hook sees name=null
        // prints: 6. Derived field init
        // prints: 7. Derived constructor body
        System.out.println(new Derived().hello().length() > 0 ? "second object: no static init again" : "");
        // prints: 3. Base field init
        // prints: 4. Base constructor body
        // prints: 5. Derived.hook sees name=null
        // prints: 6. Derived field init
        // prints: 7. Derived constructor body
        // prints: second object: no static init again
    }
}`, note: 'Static initializers run once per class, parent first. Then, for each object:<ol><li>parent fields,</li><li>parent constructor,</li><li>child fields,</li><li>child constructor.</li></ol>Never call overridable methods from a constructor. The child’s fields still hold default values (null, 0).' }
  ]
});
