IA.register({
  track: 'java',
  slug: 'java-operators-control-flow',
  title: 'Operators & control flow',
  tagline: 'Operators compute values. Control flow decides which lines run, and how often. Learn integer division and <code>%</code>, <code>&&</code>, <code>++</code> before vs after, <code>if/else</code>, the modern <b>switch expression</b>, and the four loops.',
  tldr: {
    problem: 'Most bugs here produce no error, only a wrong result. <code>7 / 2</code> is 3. An old-style <code>switch</code> keeps running into the next case. <code>i++</code> returns the old value. <code>&</code> runs both sides when you meant <code>&&</code>.',
    model: 'An expression computes with <b>the types of its operands</b>: <code>int / int</code> gives an <code>int</code>. Conditions must be real <code>boolean</code>s. Branches pick one path. Loops repeat while a condition holds. <code>while</code> and <code>for</code> check it before each pass. <code>do</code> checks it after.',
    hook: '“Arrow <code>switch</code> vs colon <code>switch</code>?” The arrow form (Java 14+) never runs into the next case. It can also return a value. A switch that returns a value must cover every possible input.',
    facts: [
      { v: 'Java 14', l: 'switch expressions became standard (JEP 361). Pattern matching for switch followed in Java 21 (JEP 441)' },
      { v: 'toward 0', l: 'integer <code>/</code> truncates toward zero: <code>-7 / 2 == -3</code>, and <code>-7 % 2 == -1</code>' },
      { v: '&&  ||', l: 'short-circuit: Java skips the right side when the left side already decides the result' }
    ]
  },
  intro: {
    what: '<b>Operators</b> are the symbols that compute:<ul><li><code>+ - * / %</code> for arithmetic.</li><li><code>== != &lt; &gt; &lt;= &gt;=</code> for comparisons.</li><li><code>&& || !</code> for logic.</li></ul><b>Control flow</b> chooses what runs. <code>if</code>/<code>else</code> and <code>switch</code> pick a branch. <code>for</code>, <code>while</code> and <code>do</code> repeat code. Without them, a program runs top to bottom once.',
    analogy: { icon: '🚦', title: 'Road signs for the computer', text: 'Your program is a car driving down the page. An <code>if</code> is a fork in the road: the car takes one way, never both. A <code>switch</code> is a roundabout with numbered exits. A loop is a lap around the block, repeated until the sign says “stop”.' },
    steps: [
      { t: 'Do arithmetic', d: 'With two ints, <code>/</code> drops the fraction. <code>%</code> gives the remainder.', code: 'int boxes = 17 / 5;     // 3\nint left  = 17 % 5;     // 2\ndouble avg = 17 / 5.0;  // 3.4' },
      { t: 'Compare and combine', d: 'Comparisons give a <code>boolean</code>. Combine them with <code>&&</code> (and), <code>||</code> (or) and <code>!</code> (not).', code: 'boolean adult = age >= 18;\nboolean canRent = adult && hasLicence;' },
      { t: 'Branch with if/else', d: 'Conditions go in parentheses and must be boolean. Always use braces.', code: 'if (temp > 30) {\n    System.out.println("hot");\n} else {\n    System.out.println("fine");\n}' },
      { t: 'Pick a value with switch', d: 'Java 14+ switch expressions return a value and need no <code>break</code>.', code: 'String name = switch (day) {\n    case 1 -> "Mon";\n    case 2 -> "Tue";\n    default -> "?";\n};' },
      { t: 'Repeat with a loop', d: 'Use <code>for</code> when you count, <code>while</code> when you wait for a condition, and enhanced <code>for</code> to visit every element.', code: 'for (int i = 1; i <= 3; i++) System.out.println(i);\nfor (String s : names) System.out.println(s);' }
    ],
    terms: [
      ['expression', 'Code that produces a value: <code>a + 1</code>, <code>x > 3</code>, a switch expression.'],
      ['integer division', '<code>int / int</code>: the fraction is dropped, so the result moves toward zero.'],
      ['short-circuit', '<code>&&</code> and <code>||</code> stop as soon as the answer is known.'],
      ['fall-through', 'In a colon-style switch, execution continues into the next case unless you <code>break</code>.'],
      ['enhanced for', '<code>for (T x : collection)</code>: loops over every element of an array or <code>Iterable</code>.'],
      ['<code>break</code> / <code>continue</code>', '<code>break</code> leaves the loop now. <code>continue</code> skips to the next pass.']
    ]
  },
  visual: {
    title: 'Trace the program line by line',
    caption: 'Pick <b>Division</b>, <b>if / else</b>, <b>switch</b> or <b>Loops</b>, then <b>Play</b> or <b>Step</b>. The highlighted line runs next. Boxes show variables and each condition’s value. Skipped branches turn dashed.'
  },
  gotchas: [
    { trap: 'Integer division before widening', code: `int done = 3, total = 4;
double pct = done / total * 100;          // 0.0
double ok  = (double) done / total * 100; // 75.0`, why: 'Java computes <code>3 / 4</code> in <code>int</code> first, which gives 0. Converting 0 to double afterwards doesn’t bring the fraction back.', fix: 'Cast an operand <b>before</b> dividing, or start with a double literal (<code>100.0 * done / total</code>).' },
    { trap: 'Fall-through in a colon switch', code: `switch (status) {
    case "NEW":     sendWelcome();
    case "ACTIVE":  bill();          // runs for NEW too!
        break;
}`, why: 'With <code>case X:</code> labels, execution starts at the matching label. It continues through every case below until it reaches a <code>break</code> or the end.', fix: 'Use the arrow form, <code>case "NEW" -> sendWelcome();</code>, which never falls through. If you use colons, end every case with <code>break</code>.' },
    { trap: '<code>=</code> vs <code>==</code>, and <code>==</code> on Strings', code: `if (x = 5) { }              // compile error: int is not boolean
if (name == "admin") { }    // compiles, compares references
if ("admin".equals(name)) { }   // compares text, null-safe`, why: 'Java rejects non-boolean conditions, so the C-style <code>=</code> typo fails to compile. But <code>==</code> on objects checks “same object”, not “same text”.', fix: 'Use <code>equals</code> for Strings and other objects. Put the literal first, so a null variable returns false instead of throwing <code>NullPointerException</code>.' },
    { trap: '<code>&</code> instead of <code>&&</code>', code: `if (user != null & user.isActive()) { }   // NPE when user is null
if (user != null && user.isActive()) { }  // safe`, why: 'On booleans, <code>&</code> and <code>|</code> do not short-circuit: both sides always run. So <code>user.isActive()</code> runs even when <code>user</code> is null, and throws <code>NullPointerException</code>.', fix: 'Use <code>&&</code> and <code>||</code> for conditions. Keep <code>&</code> and <code>|</code> for bit operations.' },
    { trap: '<code>x += 2.7</code> silently truncates', code: `int x = 10;
x += 2.7;       // compiles: x is 12
// x = x + 2.7; // compile error: possible lossy conversion`, why: 'A compound assignment includes a hidden cast: <code>x += y</code> means <code>x = (int)(x + y)</code>. The fraction is dropped with no warning.', fix: 'Watch the target type. Use a <code>double</code> variable if you need the fraction.' },
    { trap: 'Missing braces', code: `if (debug)
    log("a");
    log("b");      // always runs: indentation lies`, why: 'Without braces, an <code>if</code> or loop controls only the next single statement. The indentation of <code>log("b")</code> means nothing to the compiler.', fix: 'Always use braces. Formatters and linters can enforce it, e.g. the Checkstyle rule <code>NeedBraces</code>.' },
    { trap: 'Off-by-one loop bounds', code: `int[] a = new int[3];
for (int i = 0; i <= a.length; i++) a[i] = i;   // ArrayIndexOutOfBounds at i = 3
for (int i = 0; i < a.length; i++) a[i] = i;    // correct`, why: 'Valid indexes are 0 to <code>length - 1</code>. With <code>&lt;=</code>, the loop runs one extra pass and throws <code>ArrayIndexOutOfBoundsException</code>.', fix: 'Use <code>i &lt; length</code>. Or use the enhanced for loop when you don’t need the index.' }
  ],
  scenarios: [
    { title: 'Welcome emails sent to every paying customer', symptom: 'After a release, existing customers receive “Welcome!” emails on every billing run.', diagnose: 'switch (account.status()) {\n    case PAID:\n        charge(account);\n    case TRIAL:\n        sendWelcome(account);\n        break;\n}\n// someone reordered the cases: TRIAL used to come first', cause: 'A colon-style switch with no <code>break</code> after <code>charge(account)</code>. Before the reorder, <code>PAID</code> was the last case, so it needed no <code>break</code>. Now every PAID account falls through into the <code>TRIAL</code> case and gets <code>sendWelcome</code>. Fall-through made the order of cases matter.', fix: 'Rewrite with arrows. Each case then stands alone, so order no longer matters. If you also make it a switch <i>expression</i> (one that returns a value), the compiler reports any enum constant you forgot.', fixCode: `switch (account.status()) {
    case TRIAL -> sendWelcome(account);
    case PAID  -> charge(account);
    case CLOSED -> { }
}` },
    { title: 'Progress bar stuck at 0% until the end', symptom: 'An import job’s progress endpoint returns 0 for the whole run, then jumps to 100.', diagnose: 'int processed = 4_200, total = 10_000;\nint pct = processed / total * 100;   // 0', cause: 'Integer division: <code>4200 / 10000</code> is 0. The result stays 0 until <code>processed == total</code>.', fix: 'Multiply first, in <code>long</code> to avoid overflow with big numbers. Or compute in floating point.', fixCode: `int pct = (int) (processed * 100L / total);     // 42
// or
double pct2 = 100.0 * processed / total;        // 42.0` },
    { title: 'Batch job never finishes', symptom: 'A cleanup job runs forever at 100% CPU on one core.', diagnose: 'Thread dump shows the job stuck in:\nint page = 0;\nwhile (page < pages) {\n    if (skip(page)) continue;   // page++ never reached\n    process(page);\n    page++;\n}', cause: '<code>continue</code> jumps straight back to the condition and skips the <code>page++</code> at the end. So the first skipped page is checked again and again, forever.', fix: 'Put the update where <code>continue</code> can’t skip it. In a <code>for</code> loop, the update part runs even after <code>continue</code>.', fixCode: `for (int page = 0; page < pages; page++) {
    if (skip(page)) continue;   // page++ still happens
    process(page);
}` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print?', code: `public class Main {
    public static void main(String[] args) {
        System.out.println(7 / 2 + " " + 7 % 3 + " " + -7 / 2 + " " + -7 % 3 + " " + 7 / 2.0);
    }
}`, options: ['3 1 -4 2 3.5', '3 1 -3 -1 3.5', '3.5 1 -3.5 -1 3.5', '3 1 -3 2 3.5'], answer: 1, run: true, expect: '3 1 -3 -1 3.5', explain: 'Integer division cuts toward zero (−3.5 → −3). The remainder takes the sign of the left operand: −7 = −2 × 3 + (−1). One <code>double</code> operand makes it decimal division.' },
    { kind: 'predict', q: 'What does this print?', code: `public class Main {
    public static void main(String[] args) {
        int day = 2;
        switch (day) {
            case 1: System.out.println("one");
            case 2: System.out.println("two");
            case 3: System.out.println("three");
                break;
            default: System.out.println("other");
        }
    }
}`, options: ['two', 'two, three', 'two, three, other', 'one, two, three'], answer: 1, run: true, expect: 'two\nthree', explain: 'Execution jumps to <code>case 2</code>, then <b>falls through</b> into <code>case 3</code> until the <code>break</code>. <code>default</code> never runs.' },
    { kind: 'predict', q: 'What does this print?', code: `public class Main {
    public static void main(String[] args) {
        int i = 5;
        int a = i++;
        int b = ++i;
        System.out.println(a + " " + b + " " + i);
    }
}`, options: ['6 7 7', '5 7 7', '5 6 6', '6 6 7'], answer: 1, run: true, expect: '5 7 7', explain: '<code>i++</code> returns the <b>old</b> value (5), then increments i to 6. <code>++i</code> increments first (to 7), then returns the new value.' },
    { kind: 'predict', q: 'What does this print?', code: `public class Main {
    public static void main(String[] args) {
        int n = 10;
        do {
            System.out.println(n);
            n++;
        } while (n < 5);
        System.out.println("end " + n);
    }
}`, options: ['end 10', '10, then end 11', 'Nothing: the loop is skipped', 'An infinite loop'], answer: 1, run: true, expect: '10\nend 11', explain: 'A <code>do/while</code> runs its body once before checking the condition. Then 11 &lt; 5 is false, so it stops after one pass.' },
    { kind: 'predict', q: 'What does this print?', code: `public class Main {
    public static void main(String[] args) {
        for (int i = 0; i < 10; i++) {
            if (i % 2 == 0) continue;
            if (i > 7) break;
            System.out.println(i);
        }
    }
}`, options: ['1 3 5 7 9 (one per line)', '1 3 5 7 (one per line)', '0 2 4 6 (one per line)', '1 3 5 (one per line)'], answer: 1, run: true, expect: '1\n3\n5\n7', explain: '<code>continue</code> skips the even numbers. At i = 9, <code>9 > 7</code> triggers <code>break</code>, which leaves the loop before printing.' },
    { kind: 'predict', q: 'What does this print?', code: `public class Main {
    public static void main(String[] args) {
        int x = 0;
        if (x != 0 && 10 / x > 1) {
            System.out.println("big");
        } else {
            System.out.println("safe");
        }
        int y = 10;
        y += 2.7;
        System.out.println(y);
    }
}`, options: ['ArithmeticException: / by zero', 'safe, then 12', 'safe, then 12.7', 'Compile error on y += 2.7'], answer: 1, run: true, expect: 'safe\n12', explain: '<code>&&</code> stops early: <code>x != 0</code> is false, so <code>10 / x</code> never runs. <code>y += 2.7</code> compiles because <code>+=</code> casts back to <code>int</code>: 12.7 → 12.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.util.Arrays;

public class Main {
    public static void main(String[] args) {
        int[] arr = {1, 2, 3};
        for (int v : arr) {
            v = v * 2;
        }
        System.out.println(Arrays.toString(arr));
        String size = switch (arr.length) {
            case 0 -> "empty";
            case 1, 2, 3 -> "small";
            default -> "big";
        };
        System.out.println(size);
    }
}`, options: ['[2, 4, 6] and small', '[1, 2, 3] and small', '[1, 2, 3] and big', 'Compile error: cannot assign to loop variable'], answer: 1, run: true, expect: '[1, 2, 3]\nsmall', explain: 'In a for-each loop, <code>v</code> is a copy of each element. Changing <code>v</code> leaves the array alone. The switch expression matches <code>case 1, 2, 3</code> for length 3.' },
    { kind: 'concept', q: 'Which loop always runs its body at least once?', options: ['for', 'while', 'do / while', 'enhanced for'], answer: 2, explain: '<code>do { … } while (cond);</code> checks the condition after the body. The other loops check before the first pass.' }
  ],
  interview: [
    { q: 'What does <code>5 / 2</code> evaluate to in Java, and why?', a: '<p><code>2</code>. Both operands are <code>int</code>, so Java does integer division and cuts toward zero. To get 2.5, make an operand a <code>double</code>: <code>5 / 2.0</code> or <code>(double) 5 / 2</code>.</p>', lvl: 'core' },
    { q: 'What is the difference between <code>i++</code> and <code>++i</code>?', a: '<p>Both add one to <code>i</code>. Inside an expression, <code>i++</code> gives the old value and <code>++i</code> gives the new one. As a statement on its own line (<code>i++;</code>), they behave the same.</p>', fu: 'What does <code>i = i++;</code> leave in i? (The original value: <code>i++</code> returns the old value, which is then assigned back.)', lvl: 'core' },
    { q: 'What is short-circuit evaluation?', a: '<p><code>a && b</code> skips <code>b</code> when <code>a</code> is false. <code>a || b</code> skips <code>b</code> when <code>a</code> is true. That lets the left side guard the right: <code>s != null && s.isEmpty()</code> never calls a method on null. <code>&</code> and <code>|</code> always evaluate both sides.</p>', lvl: 'core' },
    { q: 'Compare the old switch statement with switch expressions.', a: '<ul><li><b>Colon form</b> (<code>case 1:</code>): a statement. It falls through to the next case without <code>break</code>.</li><li><b>Arrow form</b> (<code>case 1 -></code>, Java 14+): no fall-through, and several labels per case (<code>case 6, 7 -></code>). It can be an <b>expression</b> that returns a value.</li><li>A switch <i>expression</i> must be exhaustive: it covers every value, or has a <code>default</code>. Inside a block arm, <code>yield</code> returns the value.</li></ul>', lvl: 'core' },
    { q: 'What types can you switch on?', a: '<p>Classically: <code>byte</code>, <code>short</code>, <code>char</code>, <code>int</code> and their wrappers, plus <code>String</code> and enums. Java 21 added pattern matching for switch. You can switch on any object type, with cases like <code>case Circle c -></code>.</p><p>You still can’t switch on <code>long</code>, <code>float</code>, <code>double</code> or <code>boolean</code> in Java 21 or Java 25. Primitive types in patterns have been a preview feature since Java 23 (fourth preview in Java 26, JEP 530), off unless you pass <code>--enable-preview</code>.</p>', lvl: 'core' },
    { q: 'When would you choose <code>for</code>, <code>while</code>, <code>do/while</code> or enhanced <code>for</code>?', a: '<ul><li><b>for</b>: a known count, or you need the index.</li><li><b>while</b>: repeat until a condition changes (reading input, polling).</li><li><b>do/while</b>: the body must run at least once (show a menu, then ask again).</li><li><b>enhanced for</b>: read every element of an array or collection. It is the clearest form and has no index to get wrong.</li></ul>', lvl: 'core' },
    { q: 'What do <code>break</code> and <code>continue</code> do? What is a labeled break?', a: '<p><code>break</code> exits the innermost loop or switch. <code>continue</code> skips to the next iteration. A label lets you exit an outer loop from inside an inner one:</p><pre><code>outer:\nfor (int[] row : grid)\n    for (int v : row)\n        if (v == target) break outer;</code></pre>', lvl: 'core' },
    { q: 'Why can’t you write <code>if (count)</code> in Java?', a: '<p>Java conditions must be <code>boolean</code>. Ints, nulls and empty strings never count as true or false. Write <code>if (count != 0)</code>. This rule also turns the classic <code>if (x = 5)</code> typo into a compile error.</p>', lvl: 'core' },
    { q: 'Why is <code>a.equals(b)</code> used instead of <code>a == b</code> for Strings?', a: '<p><code>==</code> asks “same object?”. <code>equals</code> compares the characters. Two equal strings built at run time are usually different objects, so <code>==</code> returns false. String literals share one object, so <code>==</code> appears to work in small tests.</p>', lvl: 'core' },
    { q: 'Can modifying a collection inside an enhanced for loop cause problems?', a: '<p>Yes. The for-each loop uses a hidden iterator. If you add to or remove from an <code>ArrayList</code> inside the loop, the iterator detects the change on its next step. It then throws <code>ConcurrentModificationException</code>. (Removing the second-to-last element ends the loop early without an exception, which hides the bug.) Safe options:</p><ul><li><code>Iterator.remove()</code>.</li><li><code>removeIf</code>.</li><li>Collect the changes and apply them after the loop.</li></ul>', lvl: 'deep' },
    { q: 'How do you avoid overflow when computing a midpoint in binary search?', a: '<p><code>(lo + hi) / 2</code> overflows when the sum exceeds <code>Integer.MAX_VALUE</code>, giving a negative index. Use <code>lo + (hi - lo) / 2</code> or <code>(lo + hi) >>> 1</code> (an unsigned shift). This bug sat in the JDK’s own <code>Arrays.binarySearch</code> until Java 6.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Switch expressions with enums', lang: 'java', code: `enum Plan { FREE, PRO, ENTERPRISE }

static int seatLimit(Plan p) {
    return switch (p) {           // no default needed: all enum constants covered
        case FREE -> 1;
        case PRO -> 10;
        case ENTERPRISE -> {
            int base = 100;
            yield base * 2;       // yield returns a value from a block
        }
    };
}`, note: 'Add a new constant to <code>Plan</code>, and this method stops compiling until you handle it. Exhaustiveness turns a runtime bug into a compile error.' },
    { title: 'Guard clauses instead of deep nesting', lang: 'java', code: `ResponseEntity<?> transfer(Account from, Account to, long cents) {
    if (cents <= 0) return badRequest("amount must be positive");
    if (from.equals(to)) return badRequest("same account");
    if (from.balanceCents() < cents) return badRequest("insufficient funds");

    ledger.move(from, to, cents);          // the happy path, unindented
    return ResponseEntity.ok().build();
}`, note: 'A guard clause checks one bad case and returns early. Each condition stays flat and readable. Reviewers often ask for this style.' },
    { title: 'Loop with a retry limit', lang: 'java', code: `int attempt = 0;
while (true) {
    try {
        return client.fetch();
    } catch (IOException e) {
        if (++attempt >= 3) throw e;          // give up after 3 tries
        Thread.sleep(200L * attempt);         // 200 ms, 400 ms backoff
    }
}`, note: '<code>++attempt</code> increments first, so the check sees the new count. The wait grows with each attempt (backoff). In Spring Framework 7+ apps, prefer the built-in <code>@Retryable</code> support, or Resilience4j.' }
  ]
});
