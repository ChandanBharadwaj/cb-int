IA.register({
  track: 'python',
  slug: 'operators-expressions',
  title: 'Operators & expressions',
  tagline: 'Most operators look like Java’s, but a few behave differently. <code>/</code> always gives a float. <code>//</code> and <code>%</code> round toward <b>minus infinity</b>. <code>**</code> is power, and comparisons <b>chain</b>. <code>and</code>/<code>or</code> return one of their <b>operands</b>, not a bool. Add <b>truthiness</b> (whether a value counts as true) and you can read any Python condition.',
  tldr: {
    problem: 'Java muscle memory gives wrong answers with no error. <code>7 / 2</code> is <code>3.5</code>, not 3. <code>-7 // 2</code> is −4, not −3. <code>-7 % 3</code> is 2, not −1. And <code>x or "default"</code> returns a string, not <code>true</code>.',
    model: '<b>Arithmetic:</b> <code>/</code> is true division, <code>//</code> is floor division, <code>%</code> is the matching remainder, <code>**</code> is power. <b>Logic:</b> the words <code>and</code>/<code>or</code>/<code>not</code>. They stop early (short-circuit) and use each object’s <b>truthiness</b>. <b>Comparisons:</b> <code>a &lt; b &lt; c</code> means <code>a &lt; b and b &lt; c</code>.',
    hook: '“What is <code>-7 // 2</code>?” −4. Python rounds down (floors); Java truncates toward zero. Both keep the identity <code>a == (a // b) * b + a % b</code>. That is why their <code>%</code> results differ too.',
    facts: [
      { v: '−4', l: '<code>-7 // 2</code> in Python. In Java, <code>-7 / 2</code> is −3, and <code>Math.floorDiv(-7, 2)</code> matches Python' },
      { v: '512', l: '<code>2 ** 3 ** 2</code>. <code>**</code> groups from the right (right-associative), so this is <code>2 ** 9</code>' },
      { v: 'no ++', l: 'Python has no <code>++</code>/<code>--</code> and no <code>?:</code>. Use <code>x += 1</code> and <code>a if cond else b</code>' }
    ]
  },
  intro: {
    what: 'An <b>expression</b> is any code that produces a value: <code>2 + 3</code>, <code>price * qty</code>, <code>age &gt;= 18</code>. <b>Operators</b> are the symbols that combine values. Python has the arithmetic operators you know, plus two kinds of division and a power operator. It also has comparisons and the logic words <code>and</code>, <code>or</code> and <code>not</code>. Any value can serve as a condition: empty values and zero count as false.',
    analogy: { icon: '🧮', title: 'A calculator that also reads intent', text: 'Python’s calculator has two division keys. <b>/</b> gives the exact answer with decimals. <b>//</b> gives “how many whole times, rounding down”. Its logic keys are lazy. <code>or</code> hands back the first value that looks like “something”. That makes it a natural way to say “use this, or else that”.' },
    steps: [
      { t: 'Arithmetic', d: '<code>+ - * /</code> work as usual. Python adds <code>//</code> (floor division), <code>%</code> (remainder) and <code>**</code> (power).', code: 'print(7 / 2, 7 // 2, 7 % 2, 2 ** 10)\n# 3.5 3 1 1024' },
      { t: 'Comparisons, chained', d: '<code>== != &lt; &lt;= &gt; &gt;=</code> return bools, and you can chain them.', code: 'age = 30\nprint(18 <= age < 65)   # True' },
      { t: 'Logic is spelled out', d: 'Python uses <code>and</code>, <code>or</code>, <code>not</code> instead of <code>&amp;&amp;</code>, <code>||</code>, <code>!</code>. <code>and</code> and <code>or</code> short-circuit: they skip the right side once the result is known.', code: 'if user is not None and user.active:\n    ...' },
      { t: 'Truthiness', d: 'Any object works as a condition. <code>0</code>, <code>0.0</code>, <code>""</code>, empty containers and <code>None</code> are falsy.', code: 'items = []\nif not items:\n    print("empty")' },
      { t: 'Augmented assignment and the conditional expression', d: 'There is no <code>++</code>. There is no <code>cond ? a : b</code> either; Python writes the condition in the middle.', code: 'count += 1\nlabel = "adult" if age >= 18 else "minor"' }
    ],
    terms: [
      ['expression', 'Code that evaluates to a value.'],
      ['operator precedence', 'Which operator binds first. The order is <code>**</code>, then unary <code>-</code>, then <code>* / // %</code>, then <code>+ -</code>. Comparisons, <code>not</code>, <code>and</code> and <code>or</code> come last.'],
      ['floor division <code>//</code>', 'Divide, then round down toward −∞.'],
      ['short-circuit', '<code>and</code>/<code>or</code> stop evaluating as soon as the result is known.'],
      ['truthy / falsy', 'Whether a value counts as True or False in a condition, as <code>bool(x)</code> reports.'],
      ['chained comparison', '<code>a &lt; b &lt; c</code>, evaluated as <code>a &lt; b and b &lt; c</code>, with <code>b</code> computed once.']
    ]
  },
  visual: {
    title: 'Watch an expression reduce',
    caption: 'Pick a scenario and press <b>Play</b> or <b>Step</b>. Each box is one rewrite of the expression, and the highlighted box is the current value. <b>/ vs // vs %</b> shows why Python and Java disagree on negative numbers. <b>and / or</b> shows short-circuiting that returns an operand.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'Division family', code: `for a, b in [(7, 2), (-7, 2), (7, -2), (6, 3)]:
    print(f"{a:>3} / {b:>2} = {a / b:<5} {a} // {b} = {a // b:>2}   {a} % {b} = {a % b:>2}")

a, b = -7, 2
print("identity holds:", a == (a // b) * b + a % b)
print("divmod:", divmod(-7, 2))`, note: 'Java gives <code>-7 / 2 == -3</code> and <code>-7 % 2 == -1</code>. Python gives −4 and 1.' },
      { label: 'Power & precedence', code: `print(2 ** 10, 2 ** 0.5, 2 ** -1)
print(2 ** 3 ** 2)        # right-associative: 2 ** 9
print(-2 ** 2)            # -(2 ** 2) = -4
print((-2) ** 2)          # 4
print(2 + 3 * 4 ** 2)     # 50
print(pow(2, 10, 1000))   # modular power: 24`, note: '<code>**</code> binds tighter than a minus sign on its left.' },
      { label: 'Chaining', code: `x = 5
print(1 < x < 10)
print(1 < x > 3)            # legal but confusing
print(1 == 1.0 == True)     # all equal
a = b = c = 7
print(a == b == c)

def noisy(v):
    print("  evaluated", v)
    return v

print(0 < noisy(5) < 10)    # middle evaluated once`, note: 'A chain evaluates each middle operand only once.' },
      { label: 'and / or return operands', code: `print(0 or "default")
print("" or None or [] or "last")
print(5 and 7)
print(0 and 1 / 0)          # short-circuits: no ZeroDivisionError

name = ""
display = name or "anonymous"
print(display)

count = 0
print(count or 10)          # trap: 0 is a valid count!
print(10 if count is None else count)`, note: '<code>x or default</code> treats every falsy value (0, "", []) as missing.' },
      { label: 'Truthiness table', code: `values = [0, 1, -1, 0.0, 1e-9, "", " ", "0", None, [], [0], {}, (), set(), range(0)]
for v in values:
    print(f"{v!r:>10} -> {'truthy' if v else 'falsy'}")`, note: 'Zero, empty values and <code>None</code> are falsy. Everything else is truthy.' },
      { label: 'Assignment ops & ternary', code: `n = 10
n += 5; n -= 3; n *= 2; n //= 5; n **= 2
print(n)

age = 17
print("adult" if age >= 18 else "minor")

# Walrus (3.8+): assign inside an expression
data = [3, 1, 4, 1, 5, 9]
if (size := len(data)) > 5:
    print("big list of", size)`, note: 'There is no <code>n++</code>. The walrus operator <code>:=</code> binds a name in the middle of an expression.' },
      { label: 'is vs ==, in', code: `a = [1, 2]
b = [1, 2]
print(a == b, a is b)
print(None is None)
print(3 in [1, 2, 3], "ell" in "hello", "x" not in "hello")
print(not 1 == 2)           # not (1 == 2) -> True`, note: '<code>==</code> compares values, like Java’s <code>.equals</code>. <code>is</code> compares identity, like Java’s <code>==</code> on references.' }
    ]
  },
  gotchas: [
    { trap: '<code>/</code> is not integer division', code: `items, per_page = 7, 2
pages = items / per_page       # 3.5, a float
pages = -(-items // per_page)  # 4: ceiling division
import math
pages = math.ceil(items / per_page)  # 4`, why: 'Since Python 3, <code>/</code> always returns a float. Using that float as a list index or a <code>range()</code> bound raises <code>TypeError</code>.', fix: 'Use <code>//</code> for whole-number division. For rounding up (ceiling), use <code>math.ceil</code> or the <code>-(-a // b)</code> idiom.' },
    { trap: 'Negative <code>//</code> and <code>%</code> differ from Java', code: `print(-7 // 2, -7 % 2)   # -4 1   (Java: -3 -1)
print(int(-7 / 2))       # -3, truncation like Java
import math
print(math.fmod(-7, 2))  # -1.0, C/Java-style remainder`, why: 'Python floors toward −∞, so <code>%</code> takes the sign of the divisor. This helps with wrap-around: for positive <code>n</code>, <code>i % n</code> is always in <code>0..n-1</code>. It breaks code ported from Java that expects negative remainders.', fix: 'When porting, decide which behavior you need. <code>math.fmod</code> or <code>int(a / b)</code> give Java-style results for floats and small ints.' },
    { trap: '<code>x or default</code> swallows valid falsy values', code: `def set_timeout(seconds=None):
    seconds = seconds or 30      # set_timeout(0) gives 30!
    seconds = 30 if seconds is None else seconds   # correct`, why: '<code>or</code> tests truthiness. <code>0</code>, <code>""</code> and <code>[]</code> are falsy even when they are legitimate values.', fix: 'Use <code>or</code> only when every falsy value really means “missing”. Otherwise test <code>is None</code>.' },
    { trap: '<code>-2 ** 2</code> is −4', code: `print(-2 ** 2)    # -4
print((-2) ** 2)  # 4`, why: '<code>**</code> binds tighter than a minus sign on its left, so this is <code>-(2 ** 2)</code>. Math notation uses the same rule.', fix: 'Put negative bases in parentheses.' },
    { trap: '<code>&amp;</code> and <code>|</code> are not <code>and</code> / <code>or</code>', code: `x = 5
print(x < 10 & x > 1)     # parsed as x < (10 & x) > 1 -> 5 < 0 > 1 -> False
print(x < 10 and x > 1)   # True
print(1 < x < 10)         # True, idiomatic`, why: '<code>&amp;</code> and <code>|</code> are bitwise operators. They bind <b>tighter</b> than comparisons, and they don’t short-circuit. Writing them like Java’s <code>&amp;&amp;</code> makes Python group the expression differently.', fix: 'Use the words <code>and</code>/<code>or</code>/<code>not</code> for logic. pandas masks are the exception: there you need <code>&amp;</code>, with parentheses around each comparison.' },
    { trap: '<code>round()</code> rounds half to even', code: `print(round(0.5), round(1.5), round(2.5))   # 0 2 2
print(round(2.675, 2))                       # 2.67 (binary float)`, why: 'Python 3 rounds a tie to the nearest even number (banker’s rounding), which reduces bias in sums. Also, floats like 2.675 are stored slightly below the decimal value. Java’s <code>Math.round</code> rounds half up.', fix: 'For business rounding, use <code>Decimal.quantize(..., rounding=ROUND_HALF_UP)</code>.' }
  ],
  scenarios: [
    { title: 'Pagination shows an empty last page', symptom: 'An API reports <code>total_pages: 4</code> for 6 items with 2 per page, and page 4 is empty. In another endpoint, <code>range(pages)</code> crashes with <code>TypeError: \'float\' object cannot be interpreted as an integer</code>.', diagnose: `# Ported from Java:
pages = total / per_page + 1
# total=6, per_page=2 -> 4.0 (a float, and one page too many)`, cause: 'In Java, int division plus 1 was a buggy attempt at rounding up. In Python, <code>6 / 2 + 1</code> is the float 4.0. It is still off by one, and now it is a float as well.', fix: 'Use ceiling division on ints.', fixCode: `def total_pages(total: int, per_page: int) -> int:
    return -(-total // per_page)   # ceil without floats

assert total_pages(6, 2) == 3
assert total_pages(7, 2) == 4
assert total_pages(0, 2) == 0` },
    { title: 'Retries disabled by configuration “0 means no delay”', symptom: 'Ops set <code>RETRY_DELAY=0</code> for a fast-failing test environment. Each retry still waits 5 seconds.', diagnose: `# The client reads the setting like this:
delay = config.get("retry_delay") or 5
# retry_delay = 0  ->  delay = 5`, cause: '<code>0</code> is falsy, so <code>or</code> replaced it with the default.', fix: 'Treat only “not set” as missing.', fixCode: `raw = config.get("retry_delay")
delay = 5 if raw is None else float(raw)` },
    { title: 'Hash-sharding sends data to a shard that doesn’t exist', symptom: 'A Java service and a Python worker disagree on which shard owns some keys. Errors mention shard −2.', diagnose: `# Both services compute, on a signed 32-bit hash h:
#   shard = h % num_shards
# Java sometimes returns a negative shard; Python never does.`, cause: 'Java’s <code>%</code> keeps the sign of the dividend. Python’s keeps the sign of the divisor. For negative hashes the two differ, and the Java side produced negative shard numbers.', fix: 'Define the mapping explicitly in both languages. <code>Math.floorMod</code> in Java matches Python’s <code>%</code>.', fixCode: `# Python: always 0..n-1 for n > 0
shard = h % num_shards
# Java equivalent: int shard = Math.floorMod(h, numShards);` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print?', code: `print(7 // 2, -7 // 2, 7 % 3, -7 % 3)`, options: ['3 -3 1 -1', '3 -4 1 2', '3 -4 1 -1', '3.5 -3.5 1 2'], answer: 1, run: true, expect: '3 -4 1 2', explain: '<code>//</code> floors, so −3.5 becomes −4. <code>%</code> follows from <code>a == (a // b) * b + a % b</code>: −7 − 3 × (−3) = 2. Java would print −3 and −1 for the negative cases.' },
    { kind: 'predict', q: 'What does this print?', code: `print(2 ** 3 ** 2, -2 ** 2)`, options: ['64 4', '512 4', '512 -4', '64 -4'], answer: 2, run: true, expect: '512 -4', explain: '<code>**</code> groups from the right: <code>2 ** (3 ** 2)</code> = 2⁹ = 512. It also binds tighter than a minus sign on its left: <code>-(2 ** 2)</code> = −4.' },
    { kind: 'predict', q: 'What does this print?', code: `print(1 < 2 < 3, 3 > 2 > 1 > 0, 1 < 3 > 2)`, options: ['True True True', 'True False True', 'False False False', 'SyntaxError'], answer: 0, run: true, expect: 'True True True', explain: 'Each chain expands into pairs joined by <code>and</code>. For example, <code>1&lt;3 and 3&gt;2</code> is True. In Java, <code>1 &lt; 2 &lt; 3</code> does not compile, because it compares a boolean with an int.' },
    { kind: 'predict', q: 'What does this print?', code: `print(0 or "default", 5 and 7, None or 0)`, options: ['True 7 False', 'default True 0', 'default 7 0', 'default 5 None'], answer: 2, run: true, expect: 'default 7 0', explain: '<code>or</code> returns the first truthy operand. If none is truthy, it returns the last one, so <code>None or 0</code> is <code>0</code>. <code>and</code> returns the first falsy operand. If all are truthy, it returns the last one, here <code>7</code>.' },
    { kind: 'predict', q: 'What does this print?', code: `print(10 / 5, type(10 / 5).__name__, 10 // 5)`, options: ['2 int 2', '2.0 float 2', '2.0 float 2.0', '2 float 2'], answer: 1, run: true, expect: '2.0 float 2', explain: '<code>/</code> always returns a float, even when the division is exact. <code>//</code> between two ints returns an int.' },
    { kind: 'predict', q: 'What does this print?', code: `x = 5
print(not x == 5, not x == 6)`, options: ['False True', 'True False', 'False False', 'TypeError'], answer: 0, run: true, expect: 'False True', explain: '<code>not</code> has lower precedence than <code>==</code>. So <code>not x == 5</code> means <code>not (x == 5)</code>, not <code>(not x) == 5</code>.' },
    { kind: 'predict', q: 'What does this print?', code: `print(round(2.5), round(3.5), round(-0.5))`, options: ['3 4 -1', '2 4 0', '3 4 0', '2 3 -1'], answer: 1, run: true, expect: '2 4 0', explain: 'With no digits argument, <code>round()</code> returns an int. It rounds a tie to the <b>even</b> neighbor: 2.5 → 2, 3.5 → 4, −0.5 → 0.' },
    { kind: 'predict', q: 'What does this print?', code: `def f():
    print("f called")
    return True

print(False and f())
print(True or f())`, options: ['f called<br>False<br>f called<br>True', 'False<br>True', 'f called<br>False<br>True', 'False<br>f called<br>True'], answer: 1, run: true, expect: 'False\nTrue', explain: 'Short-circuiting: <code>False and …</code> is already False, and <code>True or …</code> is already True. So Python never calls <code>f()</code>.' }
  ],
  interview: [
    { q: 'What is the difference between <code>/</code> and <code>//</code>?', a: '<p><code>/</code> is true division and always returns a float: <code>6 / 3 == 2.0</code>. <code>//</code> is floor division. It rounds toward negative infinity and returns an int for int operands: <code>-7 // 2 == -4</code>. In Python 2, <code>/</code> on ints was integer division. Python 3 changed it (Python Enhancement Proposal, PEP 238).</p>', lvl: 'core' },
    { q: 'Why is <code>-7 % 3</code> equal to 2 in Python but −1 in Java?', a: '<p>Both languages keep <code>a == (a / b) * b + a % b</code>. But Python’s integer division floors, while Java’s truncates. So Python’s remainder takes the sign of the divisor, and Java’s takes the sign of the dividend. Java’s <code>Math.floorMod</code> matches Python.</p>', fu: 'Why is Python’s choice handy for array wrap-around?', lvl: 'core' },
    { q: 'What do <code>and</code> and <code>or</code> return?', a: '<p>One of their operands, not necessarily a bool.</p><ul><li><code>a or b</code> returns <code>a</code> if <code>a</code> is truthy, else <code>b</code>.</li><li><code>a and b</code> returns <code>a</code> if <code>a</code> is falsy, else <code>b</code>.</li><li>Both short-circuit, so the right side may never run.</li><li><code>not</code> always returns a bool.</li></ul>', lvl: 'core' },
    { q: 'What values are falsy, and how can a class control truthiness?', a: '<p><code>None</code>, <code>False</code>, zeros of numeric types, and empty sequences and collections are falsy. A class can define <code>__bool__</code>. If it doesn’t, Python tries <code>__len__</code>. If a class has neither, its instances are truthy.</p>', lvl: 'core' },
    { q: 'How do chained comparisons work?', a: '<p><code>a op1 b op2 c</code> means <code>a op1 b and b op2 c</code>. Python evaluates <code>b</code> once and stops after the first False. So <code>0 &lt;= i &lt; n</code> is the idiomatic range check.</p>', fu: 'What does <code>1 &lt; 3 &gt; 2</code> evaluate to? (True.)', lvl: 'core' },
    { q: 'Python has no <code>++</code> or ternary <code>?:</code>. What do you use?', a: '<p><code>x += 1</code> increments. It is a statement, not an expression. The conditional expression is <code>a if cond else b</code>. Note that <code>++x</code> is legal: it applies unary plus twice and leaves <code>x</code> unchanged.</p>', lvl: 'core' },
    { q: 'What is the difference between <code>==</code> and <code>is</code>?', a: '<p><code>==</code> compares values by calling <code>__eq__</code>, like Java’s <code>.equals()</code>. <code>is</code> compares identity, like Java’s <code>==</code> on references. Use <code>is</code> only for singletons such as <code>None</code>.</p>', lvl: 'core' },
    { q: 'What is the precedence order of Python’s main operators?', a: '<p>From tightest to loosest:</p><ol><li><code>**</code></li><li>unary <code>+x -x ~x</code></li><li><code>* / // %</code></li><li><code>+ -</code></li><li>shifts, then <code>&amp;</code>, then <code>^</code>, then <code>|</code></li><li>comparisons, including <code>in</code> and <code>is</code></li><li><code>not</code>, then <code>and</code>, then <code>or</code></li><li>the conditional expression, then <code>:=</code> last</li></ol><p>Bitwise operators bind tighter than comparisons. Java’s <code>&amp;&amp;</code> habits suggest the opposite.</p>', lvl: 'deep' },
    { q: 'What does the walrus operator <code>:=</code> do?', a: '<p>It assigns a name inside an expression and returns the value, as in <code>while (line := f.readline()):</code>. It arrived in 3.8 (PEP 572). It avoids computing something twice, but heavy use makes code harder to read.</p>', lvl: 'deep' },
    { q: 'How does <code>round()</code> behave, and why might it surprise you?', a: '<p>It rounds a tie to even, so <code>round(2.5) == 2</code>. It also works on the binary float value, so <code>round(2.675, 2)</code> gives <code>2.67</code>. For decimal business rules, use <code>Decimal</code> with an explicit rounding mode.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Java vs Python: arithmetic', lang: 'java', code: `int a = -7, b = 2;
System.out.println(a / b);                 // -3  (truncates)
System.out.println(a % b);                 // -1
System.out.println(Math.floorDiv(a, b));   // -4  (Python's //)
System.out.println(Math.floorMod(a, b));   // 1   (Python's %)
System.out.println(Math.pow(2, 10));       // 1024.0 (double)
boolean ok = a < 0 && b > 0;
String label = a < 0 ? "neg" : "non-neg";
a++;`, note: 'The Python tab shows the same lines.' },
    { title: 'The same in Python', lang: 'python', code: `import math

a, b = -7, 2
print(int(a / b))     # -3  (Java-style truncation)
print(math.fmod(a, b))  # -1.0 (Java-style remainder)
print(a // b)         # -4
print(a % b)          # 1
print(2 ** 10)        # 1024 (exact int)
ok = a < 0 and b > 0
label = "neg" if a < 0 else "non-neg"
a += 1`, note: 'Python’s defaults are the floor versions. Use <code>math.fmod</code> or <code>int(a / b)</code> only when you need Java’s behavior.' },
    { title: 'Idiomatic conditions', lang: 'python', code: `def describe(order: dict) -> str:
    items = order.get("items") or []          # None or [] -> []
    if not items:                             # truthiness: empty list
        return "empty order"
    total = sum(i["qty"] * i["price"] for i in items)
    tier = "large" if total >= 1000 else "small"
    if 0 < total < 50:                        # chained comparison
        tier = "tiny"
    discount = order.get("discount")
    if discount is not None:                  # 0 is a valid discount
        total -= discount
    return f"{len(items)} items, {tier}, total {total}"`, note: 'Use truthiness for “empty or not”. Use <code>is None</code> for “missing or not”.' }
  ]
});
