IA.register({
  track: 'java',
  slug: 'sealed-pattern-matching',
  title: 'Sealed types & pattern matching',
  tagline: 'A <b>sealed</b> type lists every subtype it allows. A <b>pattern switch</b> checks a value’s type and unpacks its fields in one step. Used together, they let the compiler prove you handled every case. A new variant then fails the build instead of failing in production.',
  tldr: {
    problem: 'You add a new subtype. Old <code>if (x instanceof …)</code> chains and <code>default -&gt;</code> branches send it down the wrong path, and the compiler says nothing. A refund for a new payment type throws “unsupported” in production.',
    model: '<code>sealed … permits A, B, C</code> fixes the list of subtypes. <code>switch</code> tries cases <b>top to bottom</b>. Each case checks the type, unpacks the record, then tests its <code>when</code> condition. The first full match wins. With no <code>default</code>, the compiler checks that some case covers every listed type (<b>exhaustiveness</b>).',
    hook: '“Why shouldn’t you add <code>default</code> to a switch over a sealed interface?” Because it turns off the coverage check. The next new subtype goes to <code>default</code> at runtime instead of failing the build.',
    facts: [
      { v: 'Java 17', l: 'made sealed classes and interfaces standard. Pattern matching for <code>instanceof</code> came in Java 16' },
      { v: 'Java 21', l: 'made pattern matching for switch and record patterns standard, including <code>when</code> guards and <code>case null</code>' },
      { v: 'MatchException', l: 'is thrown (Java 21+) when an exhaustive pattern switch meets a subtype that didn’t exist when it was compiled. Example: a library upgrade without recompiling your code' }
    ]
  },
  intro: {
    what: 'Sometimes a value is one of a fixed set of kinds. A payment is a card, a bank transfer or a voucher, nothing else. A <b>sealed interface</b> writes that rule into code. <b>Pattern matching</b> asks “which kind is this?” and pulls out its fields in one type-safe step, with no cast. The compiler reports an error if you forget a kind.',
    analogy: { icon: '🗂️', title: 'A form with fixed checkboxes', text: 'A paper form says “Payment type: ☐ Card ☐ Transfer ☐ Voucher”. The list is printed, so the clerk’s instructions can cover every box. Add “☐ Crypto”, and every instruction sheet without a crypto step is now visibly incomplete. Sealing plus a complete switch works the same way.' },
    steps: [
      { t: 'Close the hierarchy', d: 'Only the listed types may implement the interface. Records are always <code>final</code> (nobody can extend them), so they fit well.', code: 'sealed interface Payment permits Card, Transfer, Voucher {}\nrecord Card(String last4) implements Payment {}\nrecord Transfer(String iban) implements Payment {}\nrecord Voucher(String code, int cents) implements Payment {}' },
      { t: 'Test and bind in one step', d: 'A type pattern checks the type and gives you a new variable of that type, so you need no cast.', code: 'if (p instanceof Card c) {\n  log.info("card ending {}", c.last4());\n}' },
      { t: 'Switch over the shape', d: 'Each <code>case</code> is a pattern. Arrow cases (<code>-&gt;</code>) don’t fall through to the next case.', code: 'String label = switch (p) {\n  case Card c -> "card " + c.last4();\n  case Transfer t -> "bank transfer";\n  case Voucher(var code, var cents) -> code + " (" + cents + "¢)";\n};' },
      { t: 'Refine with guards', d: 'In <code>case Voucher v when v.cents() == 0 -&gt; …</code>, the pattern must match <i>and</i> the condition must be true.' },
      { t: 'Let the compiler check coverage', d: 'Leave out <code>default</code>. When someone adds a fourth payment type, every switch that misses it stops compiling.' }
    ],
    terms: [
      ['sealed / permits', 'A class or interface that names the only subtypes allowed to extend or implement it.'],
      ['non-sealed', 'A listed subtype that lets anyone extend it again.'],
      ['type pattern', '<code>Circle c</code>: matches if the value is a Circle, and binds it to the new variable <code>c</code>.'],
      ['record pattern', '<code>Rect(var w, var h)</code>: matches a record and binds its components (fields) to variables. Patterns can be nested.'],
      ['guard', 'A <code>when</code> condition attached to a case label.'],
      ['exhaustive', 'Some case handles every possible value. Switch expressions and pattern switches must be exhaustive.']
    ]
  },
  visual: {
    title: 'A pattern switch, one case at a time',
    caption: 'Choose an input and press <b>Play</b>. Each case tests its type, unpacks the record, then checks its guard. The first full match wins. Then click <b>+ add Triangle to permits</b> to see the exhaustiveness check fail.'
  },
  gotchas: [
    { trap: '<code>default</code> in a switch over a sealed type', code: `return switch (payment) {
  case Card c -> refundCard(c);
  case Transfer t -> refundTransfer(t);
  default -> throw new IllegalStateException("unsupported");   // Voucher, and every future type
};`, why: 'A <code>default</code> covers everything, so the compiler has nothing to check. A new subtype compiles, then lands in <code>default</code> and throws <code>IllegalStateException</code> at runtime.', fix: 'List every permitted type and leave out <code>default</code>. If an open (non-sealed) branch needs a catch-all, write a case for that branch’s type.' },
    { trap: 'Dominated case labels', code: `switch (o) {
  case CharSequence cs -> …;
  case String s -> …;          // error: this case label is dominated by a preceding case label
}`, why: 'An earlier case already matches every String. So this case can never run, and the compiler rejects it.', fix: 'Put specific types first and general ones after. A case with <code>when</code> doesn’t hide (dominate) the plain one. So <code>case Circle c when …</code> goes before <code>case Circle c</code>.' },
    { trap: 'A null selector throws', code: `switch (event) {          // event == null
  case Created c -> …;
  default -> …;            // default does NOT match null
}                          // NullPointerException`, why: 'A switch throws <code>NullPointerException</code> on a null selector unless it has a <code>case null</code> label (Java 21+). <code>default</code> alone doesn’t match null.', fix: 'Add <code>case null -&gt; …</code> (or <code>case null, default -&gt; …</code>) when null is a valid input. Otherwise check input at the edge, so null never reaches the switch.' },
    { trap: 'Separate compilation breaks exhaustiveness', code: `// events-lib 2.0 adds: record Archived(...) implements OrderEvent
// your service was compiled against 1.x and not rebuilt
switch (event) { case Created c -> …; case Shipped s -> …; }   // MatchException at runtime`, why: 'The compiler checks exhaustiveness at <b>compile time</b> only. At runtime the compiled switch has no case for the new class, so it throws <code>MatchException</code>.', fix: '<ul><li>Rebuild every user of a shared library when its sealed types change.</li><li>Treat a new subtype as a breaking change.</li><li>Where you read external data, map unknown types to an explicit <code>Unknown</code> variant.</li></ul>' },
    { trap: 'Permitted subtypes must declare their own openness', code: `sealed interface Vehicle permits Car, Truck {}
final class Car implements Vehicle {}
class Truck implements Vehicle {}     // error: must be final, sealed or non-sealed`, why: 'Every listed subclass must say whether others may extend it. Without modules, the subclasses must also share the sealed type’s package. With modules, they must share its module.', fix: 'Use records (always final), <code>final</code>, <code>sealed … permits</code> or <code>non-sealed</code>. If all subtypes are in the same file, you can leave out <code>permits</code>, and the compiler infers the list.' },
    { trap: 'Selector types Java 21 can’t switch on', code: `long id = …;
switch (id) { case 1L -> … }    // error in Java 21: long selector not allowed
switch (flag) { … }              // boolean selector: also not allowed`, why: 'Java 21 allows <code>char</code>, <code>byte</code>, <code>short</code>, <code>int</code>, their wrappers, <code>String</code>, enums and reference types (with patterns). Primitive type patterns, which would allow <code>long</code> and <code>boolean</code>, came later as a preview feature. They are not in 21, and are still a preview in 25, 26 and 27.', fix: 'Use <code>if</code>/<code>else</code>, or convert the value to an enum or an int first.' }
  ],
  scenarios: [
    { title: 'Voucher refunds failed with “unsupported payment”',
      symptom: 'After vouchers launched, refunds for voucher orders failed with <code>IllegalStateException: unsupported payment</code>. Checkout still worked.',
      diagnose: `// RefundService.java (written before vouchers existed)
return switch (payment) {
  case Card c     -> gateway.refund(c, amount);
  case Transfer t -> bank.reverse(t, amount);
  default         -> throw new IllegalStateException("unsupported payment");
};`,
      cause: 'Payment was sealed, but <code>default</code> covered everything. Adding <code>Voucher</code> compiled without errors, then hit <code>default</code> at runtime.',
      fix: 'Remove <code>default</code> from switches over sealed types. The compiler then lists every place a new variant needs handling. Search the codebase once for <code>default -&gt;</code> in such switches.',
      fixCode: `return switch (payment) {
  case Card c                   -> gateway.refund(c, amount);
  case Transfer t               -> bank.reverse(t, amount);
  case Voucher v                -> vouchers.reissue(v.code(), amount);
};   // adding a 4th Payment type is now a compile error here` },
    { title: '<code>MatchException</code> after a shared library upgrade',
      symptom: 'The order consumer started failing with <code>java.lang.MatchException</code>. The platform team had upgraded <code>events-lib</code> the same day. The consumer’s code hadn’t changed.',
      diagnose: `java.lang.MatchException
    at com.acme.consumer.OrderHandler.handle(OrderHandler.java:41)
// events-lib 2.3 added: record OrderArchived(long id) implements OrderEvent`,
      cause: 'The consumer jar was compiled against the old type hierarchy. Its exhaustive switch had no branch for <code>OrderArchived</code>. Java 21+ throws <code>MatchException</code> when an exhaustive pattern switch finds no matching case at runtime.',
      fix: '<ul><li>Rebuild and redeploy consumers whenever the sealed types change.</li><li>Enforce it with pinned library versions and contract tests.</li><li>For events from other services, read unknown types into an explicit variant that you handle on purpose.</li></ul>',
      fixCode: `sealed interface OrderEvent permits Created, Shipped, Archived, Unknown {}
record Unknown(String type, JsonNode raw) implements OrderEvent {}

switch (event) {
  case Created c  -> onCreated(c);
  case Shipped s  -> onShipped(s);
  case Archived a -> onArchived(a);
  case Unknown u  -> log.warn("skipping unknown event type {}", u.type());
}` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print?', code: `public class Main {
    sealed interface Shape permits Circle, Rect {}
    record Circle(double r) implements Shape {}
    record Rect(double w, double h) implements Shape {}

    static String f(Shape s) {
        return switch (s) {
            case Circle c when c.r() > 10 -> "big circle";
            case Circle c -> "circle";
            case Rect(double w, double h) when w == h -> "square " + w;
            case Rect r -> "rect";
        };
    }

    public static void main(String[] args) {
        System.out.println(f(new Circle(11)) + ", " + f(new Circle(1)) + ", " + f(new Rect(2, 2)) + ", " + f(new Rect(2, 3)));
    }
}`, options: ['big circle, circle, square 2.0, rect', 'big circle, big circle, square 2, rect', 'circle, circle, rect, rect', 'Compile error: switch is not exhaustive'], answer: 0, explain: 'Java tries cases in order. A false <code>when</code> moves on to the next case. <code>w</code> is a <code>double</code>, so it prints as <code>2.0</code>. The switch is exhaustive, because plain <code>Circle c</code> and <code>Rect r</code> cover both types. Prints <b>big circle, circle, square 2.0, rect</b>.', run: true, expect: 'big circle, circle, square 2.0, rect' },
    { kind: 'predict', q: 'A pattern switch with default, given null. What does this print?', code: `public class Main {
    static String f(Object o) {
        return switch (o) {
            case String s -> "string";
            default -> "other";
        };
    }

    public static void main(String[] args) {
        try {
            System.out.println(f(null));
        } catch (NullPointerException e) {
            System.out.println("NPE");
        }
    }
}`, options: ['other', 'string', 'NPE', 'null'], answer: 2, explain: '<code>default</code> doesn’t match null. Without a <code>case null</code> label, a switch on null throws <code>NullPointerException</code> (NPE), as switches always have. Prints <b>NPE</b>.', run: true, expect: 'NPE' },
    { kind: 'predict', q: 'Flow scoping. What does this print?', code: `public class Main {
    static int len(Object o) {
        if (!(o instanceof String s)) {
            return -1;
        }
        return s.length();
    }

    public static void main(String[] args) {
        System.out.println(len("abc") + " " + len(42));
    }
}`, options: ['3 -1', 'Compile error: s is not in scope', '-1 -1', '3 2'], answer: 0, explain: 'A pattern variable is usable wherever the compiler can prove the match succeeded (flow scoping). After <code>if (!(o instanceof String s)) return;</code>, the rest of the method runs only if it matched. Prints <b>3 -1</b>.', run: true, expect: '3 -1' },
    { kind: 'predict', q: 'Nested record patterns. What does this print?', code: `public class Main {
    record Point(int x, int y) {}
    record Line(Point from, Point to) {}

    public static void main(String[] args) {
        Object o = new Line(new Point(0, 0), new Point(3, 4));
        if (o instanceof Line(Point(var x1, var y1), Point(int x2, int y2))) {
            System.out.println(Math.hypot(x2 - x1, y2 - y1));
        }
    }
}`, options: ['5', '5.0', '7.0', 'Compile error: cannot mix var and int'], answer: 1, explain: 'Record patterns can nest (Java 21+). You can mix <code>var</code> and explicit types per field. <code>Math.hypot(3, 4)</code> returns the double 5.0. Prints <b>5.0</b>.', run: true, expect: '5.0' },
    { kind: 'predict', q: 'Old switch vs arrow switch. What does this print?', code: `public class Main {
    public static void main(String[] args) {
        int n = 1;
        switch (n) {
            case 1: System.out.println("one");
            case 2: System.out.println("two");
            default: System.out.println("many");
        }
        System.out.println("--");
        switch (n) {
            case 1 -> System.out.println("one");
            case 2 -> System.out.println("two");
            default -> System.out.println("many");
        }
    }
}`, options: ['one / -- / one', 'one / two / many / -- / one', 'one / two / many / -- / one / two / many', 'Compile error: mixing case styles'], answer: 1, explain: 'Colon-style cases <b>fall through</b> into the next case without <code>break</code>. Arrow cases (Java 14+) run exactly one branch. Each switch uses only one style, so it compiles. Prints <b>one, two, many, --, one</b>.', run: true, expect: 'one\ntwo\nmany\n--\none' },
    { kind: 'concept', q: 'What happens?', code: `static String kind(Object o) {
    return switch (o) {
        case CharSequence cs -> "chars";
        case String s -> "string";
        default -> "other";
    };
}`, options: ['“string” for Strings, because the more specific case wins', '“chars” for Strings, and the String case is never used', 'Compile error: the String case is dominated', 'Runtime MatchException'], answer: 2, explain: 'Every String is a CharSequence, so the second case can never match. The compiler reports “this case label is dominated by a preceding case label”. Order cases from specific to general.' },
    { kind: 'concept', q: 'Given <code>sealed interface Vehicle permits Car, Truck {}</code> in the same package, which declaration of Truck compiles?', options: ['<code>class Truck implements Vehicle {}</code>', '<code>abstract class Truck implements Vehicle {}</code>', '<code>non-sealed class Truck implements Vehicle {}</code>', '<code>class Truck extends Object implements Vehicle {}</code>'], answer: 2, explain: 'A permitted subclass must be <code>final</code>, <code>sealed</code> or <code>non-sealed</code>. <code>abstract</code> alone doesn’t count. Records are always final, so they meet the rule without a modifier.' },
    { kind: 'concept', q: 'A library adds a new permitted subtype, and your code (an exhaustive switch with no default) is <b>not</b> recompiled. What happens when the new type reaches your switch at runtime?', options: ['The switch returns null', 'The first case runs', 'A MatchException is thrown', 'The class fails to load with VerifyError'], answer: 2, explain: 'The compiler adds a hidden default branch that throws <code>MatchException</code> (Java 21+). The coverage check happens at compile time. It only protects code compiled against the current types.' }
  ],
  interview: [
    { q: 'What are sealed classes and why would you use them?', a: '<p>A sealed class or interface limits who may extend it (<code>permits</code>). It models a closed set of variants: <code>Result = Ok | Err</code>, or <code>Payment = Card | Transfer | Voucher</code>. Functional languages call this a sum type, a kind of algebraic data type (ADT). The benefit: the compiler knows the full list. So it can check that a switch covers every case, with no <code>default</code>.</p>', lvl: 'core' },
    { q: 'What rules apply to permitted subclasses?', a: '<ul><li>Each must directly extend or implement the sealed type.</li><li>Each must be <code>final</code>, <code>sealed</code> or <code>non-sealed</code>.</li><li>They must share a module, or a package if you don’t use modules.</li><li><code>permits</code> can be omitted if all subtypes are in the same source file.</li></ul>', lvl: 'core' },
    { q: 'Sealed interface vs enum: when do you pick each?', a: '<p>An <b>enum</b> is a fixed set of <i>objects</i>: one instance per constant, all with the same fields. A <b>sealed</b> type is a fixed set of <i>types</i>. Each type can carry different data (<code>Card(last4)</code> vs <code>Transfer(iban)</code>), with many instances of each. Both give exhaustive switches. Pick an enum when the variants carry no per-instance data.</p>', lvl: 'core' },
    { q: 'What did Java 21 add to switch?', a: '<p>Java 21 made these standard:</p><ul><li><b>Type patterns</b> in case labels: <code>case Circle c</code>.</li><li><b>Record patterns</b>, nested and with <code>var</code>: <code>case Line(Point(var x, var y), var to)</code>.</li><li><b>Guards</b>: <code>case Circle c when c.r() &gt; 10</code>.</li><li><code>case null</code>, and <code>case null, default</code>.</li><li><b>Exhaustiveness</b> checks for pattern switches over sealed types. At runtime, an unexpected subtype throws <code>MatchException</code>.</li></ul><p>Arrow labels and switch expressions with <code>yield</code> came earlier, in Java 14.</p>', lvl: 'core' },
    { q: 'What are the dominance rules?', a: '<ul><li>A case is “dominated” if an earlier case matches everything it would. That is a compile error, since the later case can never run.</li><li>Plain <code>case CharSequence cs</code> dominates <code>case String s</code>.</li><li>A guarded case (with <code>when</code>) doesn’t dominate. So <code>case String s when s.isEmpty()</code> may come before <code>case String s</code>.</li><li>Constant labels such as <code>case "x"</code> must come before a type pattern of the same type.</li></ul>', lvl: 'deep' },
    { q: 'How is a pattern switch compiled?', a: '<p>The compiler emits an <code>invokedynamic</code> instruction (a call linked at runtime) to <code>java.lang.runtime.SwitchBootstraps.typeSwitch</code>, passing the case types. That method returns the index of the first matching case, starting from a given position. A <code>tableswitch</code> bytecode then jumps on that index. If a <code>when</code> guard fails, the code calls it again from the next position. Constant labels inside a pattern switch go through the same kind of bootstrap method.</p>', lvl: 'deep' },
    { q: 'Does pattern matching replace the Visitor pattern?', a: '<p>For closed sets of types, mostly yes. A sealed interface plus exhaustive switches lets you add new <i>operations</i> without touching the types. That is what Visitor was for, and it takes far less code. The catch: a new <i>type</i> means updating every switch, though the compiler lists them for you. Open types with overridden methods make the opposite trade-off: new types are cheap, new operations touch every class.</p>', lvl: 'deep' },
    { q: 'Explain flow scoping of pattern variables.', a: '<p>A pattern variable is usable only where the match is certain. In <code>if (o instanceof String s &amp;&amp; s.length() &gt; 3)</code>, <code>s</code> is usable on the right of <code>&amp;&amp;</code>. With <code>||</code> it isn’t. After <code>if (!(o instanceof String s)) return;</code>, <code>s</code> is usable for the rest of the block. In switches, a pattern variable is in scope only inside its own case.</p>', lvl: 'core' },
    { q: 'How do you get an exhaustive switch on data from outside the JVM, like JSON events?', a: '<p>Read incoming data straight into the sealed types. For example, put Jackson’s <code>@JsonTypeInfo</code> and <code>@JsonSubTypes</code> on the interface. Add an explicit <code>Unknown</code> variant for type ids you don’t recognize. Inside the service, switches stay exhaustive with no default. Unknown input then goes to a case you wrote on purpose.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Domain events, handled exhaustively', lang: 'java', code: `public sealed interface OrderEvent permits OrderPlaced, OrderPaid, OrderCancelled {
    long orderId();
}
public record OrderPlaced(long orderId, List<Line> lines) implements OrderEvent {}
public record OrderPaid(long orderId, Money amount) implements OrderEvent {}
public record OrderCancelled(long orderId, String reason) implements OrderEvent {}

@Component
class OrderProjection {
    @Transactional
    @KafkaListener(topics = "orders")
    void on(OrderEvent e) {
        switch (e) {
            case OrderPlaced(var id, var lines)              -> views.create(id, lines);
            case OrderPaid(var id, var amt) when amt.isZero() -> views.markFree(id);
            case OrderPaid p                                 -> views.markPaid(p.orderId(), p.amount());
            case OrderCancelled c                            -> views.cancel(c.orderId(), c.reason());
        }   // no default: a 4th event type won't compile until it is handled here
    }
}` },
    { title: 'A Result type for service calls', lang: 'java', code: `public sealed interface Result<T> {
    record Ok<T>(T value) implements Result<T> {}
    record NotFound<T>(String what) implements Result<T> {}
    record Invalid<T>(List<String> errors) implements Result<T> {}
}

@GetMapping("/customers/{id}")
ResponseEntity<?> get(@PathVariable long id) {
    return switch (service.find(id)) {
        case Result.Ok<Customer>(var c)          -> ResponseEntity.ok(CustomerDto.from(c));
        case Result.NotFound<Customer> nf        -> ResponseEntity.notFound().build();
        case Result.Invalid<Customer>(var errs)  -> ResponseEntity.badRequest().body(errs);
    };
}`, note: 'Records nested in an interface are always static. They are in the same file as the interface, so <code>permits</code> can be left out.' },
    { title: 'Polymorphic JSON into a sealed type', lang: 'java', code: `@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type", defaultImpl = Unknown.class)
@JsonSubTypes({
    @JsonSubTypes.Type(value = Card.class, name = "card"),
    @JsonSubTypes.Type(value = Transfer.class, name = "transfer"),
    @JsonSubTypes.Type(value = Voucher.class, name = "voucher")
})
public sealed interface PaymentDto permits Card, Transfer, Voucher, Unknown {}

public record Card(String last4) implements PaymentDto {}
public record Transfer(String iban) implements PaymentDto {}
public record Voucher(String code, int cents) implements PaymentDto {}
@JsonIgnoreProperties(ignoreUnknown = true)
public record Unknown() implements PaymentDto {}       // unrecognized "type" lands here` }
  ]
});
