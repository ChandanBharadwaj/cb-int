IA.register({
  track: 'python',
  slug: 'strings',
  title: 'Strings',
  tagline: 'A Python <code>str</code> is an <b>immutable sequence of Unicode characters</b>, like Java’s <code>String</code>. It adds <b>slicing</b> with <code>[start:stop:step]</code>, negative indexes, <b>f-strings</b> for formatting, and <code>split</code>/<code>join</code> for turning text into lists and back.',
  tldr: {
    problem: 'Java habits make string code verbose and sometimes slow: <code>charAt</code> loops, <code>substring</code> arithmetic, <code>+</code> in loops, <code>String.format</code>. Python has shorter tools, but also traps. <code>s[0] = "x"</code> raises <code>TypeError</code>. <code>split()</code> with and without an argument return different lists.',
    model: 'Every character has an index from the front (0, 1, …) and from the back (−1, −2, …). A slice <code>s[a:b]</code> takes <code>a</code> up to but not including <code>b</code>, and clips out-of-range bounds. Methods never change the string; they return a new one. f-strings evaluate the expressions inside <code>{}</code>.',
    hook: '“Reverse a string in Python.” <code>s[::-1]</code>. Follow-up: “why does <code>s.upper()</code> on its own line do nothing?” Strings are immutable, so <code>upper()</code> returns a new string, and that line throws it away.',
    facts: [
      { v: 'no char', l: 'Python has no character type. <code>s[0]</code> is a str of length 1' },
      { v: 'code points', l: '<code>len()</code> counts Unicode code points (the numbers Unicode assigns to characters), not bytes or UTF-16 units. <code>len("😀")</code> is 1; Java’s <code>"😀".length()</code> is 2. <code>len("é")</code> is 1 for precomposed é (one code point, U+00E9). A decomposed <code>e</code> plus a combining accent looks the same but has <code>len</code> 2. <code>unicodedata.normalize</code> converts between the two forms' },
      { v: '3.12', l: 'f-strings became part of the formal grammar (PEP 701). You can now reuse the same quote type inside <code>{}</code>, as in <code>f"{d["key"]}"</code>' }
    ]
  },
  intro: {
    what: 'A <b>string</b> is text: a sequence of characters inside quotes. Single quotes <code>\'hi\'</code> and double quotes <code>"hi"</code> mean the same thing. Triple quotes <code>"""…"""</code> span several lines. You can pick out characters by position and cut out pieces (<b>slicing</b>). You can glue strings together, and fill values into a template with an <b>f-string</b>. You can never change a string in place. Every operation gives you a new string.',
    analogy: { icon: '📏', title: 'A ruler under the letters', text: 'Picture the word on a strip of paper with a ruler under it. The ruler marks the <i>gaps</i> between letters: 0 before the first letter, 1 after it, and so on. <code>s[1:4]</code> means “cut at mark 1 and at mark 4”. A second ruler runs backwards from the end with −1, −2… The strip is laminated: you can read and copy it, but not write on it.' },
    steps: [
      { t: 'Make strings', d: 'Single and double quotes make the same type. Use triple quotes for multi-line text. Add the prefix <code>r</code> for a raw string, where backslashes are not escapes.', code: 'a = "hello"\nb = \'it\\\'s\'\nc = """line 1\nline 2"""\npath = r"C:\\new\\dir"' },
      { t: 'Index and slice', d: '<code>s[i]</code> gives one character. <code>s[a:b]</code> gives a piece. <code>s[a:b:step]</code> skips characters or reverses.', code: 's = "Python"\nprint(s[0], s[-1], s[1:4], s[::-1])\n# P n yth nohtyP' },
      { t: 'Format with f-strings', d: 'Put an <code>f</code> before the opening quote and expressions inside <code>{}</code>. A <code>:</code> adds a format spec, such as the number of decimals.', code: 'name, price = "tea", 3.5\nprint(f"{name}: ${price:.2f}")\n# tea: $3.50' },
      { t: 'Use methods', d: 'Each returns a new value: <code>upper</code>, <code>lower</code>, <code>strip</code>, <code>replace</code>, <code>startswith</code>, <code>find</code>…', code: 'print("  Hi  ".strip().upper())   # HI' },
      { t: 'Split and join', d: '<code>split</code> breaks a string into a list. <code>sep.join(list)</code> glues a list back into one string, with <code>sep</code> between items.', code: 'parts = "a,b,c".split(",")   # [\'a\', \'b\', \'c\']\nprint("-".join(parts))      # a-b-c' }
    ],
    terms: [
      ['index', 'Position of a character: 0 is the first, −1 the last.'],
      ['slice', '<code>s[start:stop:step]</code>: a new string from start up to, but not including, stop.'],
      ['immutable', 'Cannot change after creation. Methods return new strings.'],
      ['f-string', 'A string literal prefixed with <code>f</code>. Python evaluates and formats its <code>{expr}</code> parts (3.6+).'],
      ['escape sequence', 'A backslash code inside a literal: <code>\\n</code> newline, <code>\\t</code> tab, <code>\\\\</code> backslash.'],
      ['Unicode code point', 'The number Unicode assigns to a character. A Python str is a sequence of these.']
    ]
  },
  visual: {
    title: 'Indexes, slices and new strings',
    caption: 'Pick a scenario and press <b>Play</b> or <b>Step</b>. The ruler shows each character with its positive index above and its negative index below. Highlighted boxes are the characters the current expression selects. In <b>Immutability</b>, watch a method create a new object while the original stays the same.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'Indexing & slicing', code: `s = "Python"
print(s[0], s[5], s[-1], s[-2])
print(s[1:4], s[:2], s[2:], s[:])
print(s[::2], s[1::2], s[::-1])
print(repr(s[10:]), s[-100:2])   # slices clip, never raise

try:
    s[10]
except IndexError as e:
    print("IndexError:", e)`, note: 'An out-of-range index raises <code>IndexError</code>. An out-of-range slice returns a shorter (or empty) string.' },
      { label: 'f-strings', code: `name, qty, price = "widget", 3, 4.5
print(f"{qty} x {name} = {qty * price}")
print(f"{price:.2f} | {qty:03d} | {name:>10}| {name:<10}| {name:^10}|")
print(f"{1234567.891:,.2f}  {0.256:.1%}  {255:x}  {255:b}")
print(f"{name!r}  {name.upper()}  {qty=}  {price * 2 = }")

d = {"key": "value"}
print(f"{d["key"]}")            # same quotes inside: 3.12+ only
print(f"{{literal braces}}")`, note: '<code>{x=}</code> (3.8+) prints the expression text and its value, which is useful for debugging.' },
      { label: 'Common methods', code: `s = "  Hello, World  "
print(repr(s.strip()), repr(s.lstrip()), repr(s.rstrip()))
t = s.strip()
print(t.lower(), t.upper(), t.title(), t.swapcase())
print(t.replace("World", "Python"), t.count("l"))
print(t.find("World"), t.find("xyz"))      # -1 when missing
print(t.startswith("Hell"), t.endswith("!"))
print("42".isdigit(), "abc".isalpha(), "  ".isspace())
print("report.csv".removesuffix(".csv"), "v1.2".removeprefix("v"))  # 3.9+`, note: '<code>find</code> returns −1 when the substring is missing. <code>index</code> raises <code>ValueError</code> instead.' },
      { label: 'Immutability', code: `s = "cat"
s.upper()                 # result thrown away
print(s)
s = s.upper()             # rebind to the new string
print(s)

try:
    s[0] = "B"
except TypeError as e:
    print("TypeError:", e)

s = "B" + s[1:]
print(s)`, note: 'Java’s <code>String</code> works the same way: <code>s.toUpperCase();</code> on its own changes nothing either.' },
      { label: 'split & join', code: `print("a,b,,c".split(","))        # keeps empty field
print("  a  b   c ".split())       # whitespace runs, no empties
print("a b c".split(" ", 1))       # maxsplit
print("k=v=w".partition("="))      # split once into 3 parts
print("line1\\nline2\\r\\nline3".splitlines())

words = ["fast", "safe", "simple"]
print(", ".join(words))
print("".join(reversed("stressed")))
nums = [1, 2, 3]
print(",".join(str(n) for n in nums))   # join needs strings`, note: 'You call <code>join</code> on the separator, and it accepts only strings.' },
      { label: 'Build strings fast', code: `import time

n = 200_000
t0 = time.perf_counter()
parts = []
for i in range(n):
    parts.append(str(i))
joined = "".join(parts)
t1 = time.perf_counter()
print(f"join: {len(joined)} chars in {t1 - t0:.3f}s")

print("-" * 20)
print("ab" * 3, "abc" in "xxabcxx", sorted("banana"))`, note: 'Collect pieces in a list and <code>join</code> once. This plays the role of Java’s <code>StringBuilder</code>.' },
      { label: 'Unicode & bytes', code: `s = "naïve café 😀"
print(len(s), s.upper())
b = s.encode("utf-8")
print(type(b).__name__, len(b))       # more bytes than characters
print(b.decode("utf-8") == s)
print(ord("A"), chr(97), ord("😀"))
print("straße".upper(), "STRASSE".casefold() == "straße".casefold())`, note: '<code>str</code> is text; <code>bytes</code> is raw data. Encode and decode at the edges of your program: files and network.' }
    ]
  },
  gotchas: [
    { trap: 'Calling a method and ignoring the result', code: `name = "  ada  "
name.strip()          # does nothing useful
name.title()
print(name)           # '  ada  '
name = name.strip().title()   # 'Ada'`, why: 'Strings are immutable. Every method returns a new string and leaves the original unchanged.', fix: 'Assign the result. Linters can’t always catch this, so check string code for missing assignments in review.' },
    { trap: '<code>split(" ")</code> vs <code>split()</code>', code: `print("a  b".split(" "))   # ['a', '', 'b']
print("a  b".split())      # ['a', 'b']
print("".split(","))       # ['']
print("".split())          # []`, why: 'With an explicit separator, every occurrence splits and empty fields are kept. With no argument, a run of whitespace counts as one separator, and leading or trailing whitespace is ignored.', fix: '<ul><li>Use <code>split()</code> for words.</li><li>Use <code>split(",")</code> for structured fields.</li><li>Use the <code>csv</code> module for real CSV, which can contain quotes and embedded commas.</li></ul>' },
    { trap: '<code>+=</code> in a loop to build big strings', code: `out = ""
for row in rows:
    out += format_row(row) + "\\n"     # may copy the whole string each time

out = "\\n".join(format_row(r) for r in rows)   # linear`, why: 'Each concatenation can create a new string and copy the old contents into it. The total work then grows with the square of the length. CPython sometimes optimizes <code>s += t</code> in place, but that is an implementation detail, not a guarantee.', fix: 'Collect pieces in a list and call <code>"".join(...)</code> once, or write to an <code>io.StringIO</code>.' },
    { trap: '<code>"".join(list_of_ints)</code> raises TypeError', code: `ids = [1, 2, 3]
",".join(ids)                      # TypeError: sequence item 0: expected str instance, int found
",".join(map(str, ids))            # '1,2,3'`, why: '<code>join</code> does not convert its items. This is strong typing again.', fix: 'Convert first, with <code>map(str, …)</code> or a generator expression.' },
    { trap: 'Backslashes in Windows paths and regexes', code: `path = "C:\\new\\table.txt"     # \\n is a newline, \\t a tab!
path = r"C:\\new\\table.txt"    # raw string: backslashes kept
import re
re.findall(r"\\d+", "a1b22")    # always use raw strings for regex`, why: 'In a normal literal, <code>\\n</code>, <code>\\t</code> and similar codes are escape sequences. Since Python 3.12, an unknown escape such as <code>"\\d"</code> produces a <code>SyntaxWarning</code>.', fix: 'Use raw strings (<code>r"…"</code>) for regular expressions and Windows paths. Better still, use <code>pathlib.Path</code> with forward slashes.' },
    { trap: '<code>is</code> on strings works… until it doesn’t', code: `a = "hello"
b = "".join(["hel", "lo"])
print(a == b, a is b)     # True False`, why: 'CPython interns some strings: it stores one shared copy and reuses it. So <code>is</code> sometimes appears to work. That is an implementation detail, and strings built at run time are often separate objects.', fix: 'Always compare strings with <code>==</code>. Java’s rule “use <code>.equals</code>, not <code>==</code>” becomes “use <code>==</code>, not <code>is</code>” in Python.' }
  ],
  scenarios: [
    { title: 'Log parser silently drops fields', symptom: 'The log format changed from single to double spaces between columns. Since then, a parser reports the wrong status code for every line.', diagnose: `parts = line.split(" ")
status = parts[3]
print(parts)   # empty strings '' now appear between columns`, cause: '<code>split(" ")</code> splits at every single space and keeps empty fields. When the spacing changes, every index after the first gap shifts.', fix: 'Split on runs of whitespace. Better still, parse with a regular expression or switch to a structured log format.', fixCode: `parts = line.split()              # whitespace runs, no empty fields
ip, _, _, status, *rest = parts

# or, robust:
import re
LINE = re.compile(r"(?P<ip>\\S+)\\s+\\S+\\s+\\S+\\s+(?P<status>\\d{3})")
m = LINE.match(line)` },
    { title: 'Report generation takes minutes', symptom: 'Building a 50 MB CSV export string takes far longer than expected, and memory spikes. It happens on PyPy and in some code paths on CPython.', diagnose: `# The profiler puts most of the time in this loop:
for row_text in rows:
    out = out + row_text`, cause: 'Concatenating in a loop can copy the growing string on every pass, so the work grows quadratically. CPython’s in-place optimization for <code>s += t</code> applies only in specific cases. Other implementations, such as PyPy, don’t do it.', fix: 'Build a list and join once, or stream rows directly to the file.', fixCode: `import csv

with open("export.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["id", "name", "total"])
    for r in rows:
        w.writerow([r.id, r.name, f"{r.total:.2f}"])` },
    { title: 'Customer names truncated mid-character', symptom: 'A notification service truncates names to fit a 20-byte SMS field. Some messages show garbage characters or fail to send.', diagnose: `short = name.encode("utf-8")[:20].decode("utf-8")
# name = "Zoë Ångström-Øverli" raises UnicodeDecodeError`, cause: 'Slicing <b>bytes</b> can cut a multi-byte UTF-8 character in half. Slicing a <b>str</b> works on whole code points.', fix: 'Truncate the str. If the limit really is in bytes, truncate the bytes and decode with <code>errors="ignore"</code>, which drops the partial character.', fixCode: `def truncate_utf8(text: str, max_bytes: int) -> str:
    return text.encode("utf-8")[:max_bytes].decode("utf-8", errors="ignore")

print(truncate_utf8("Zoë Ångström-Øverli", 20))` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print?', code: `s = "Python"
print(s[1:4], s[-2:], s[::-1])`, options: ['yth on nohtyP', 'ytho on nohtyP', 'yth ho nohtyP', 'Pyt on nohtyP'], answer: 0, run: true, expect: 'yth on nohtyP', explain: '<code>[1:4]</code> takes indexes 1, 2 and 3, because stop is excluded. <code>[-2:]</code> takes the last two characters. A step of −1 walks backwards over the whole string.' },
    { kind: 'predict', q: 'What does this print?', code: `s = "hello"
try:
    s[0] = "H"
except TypeError:
    print("immutable")
s.capitalize()
print(s)`, options: ['immutable<br>Hello', 'immutable<br>hello', 'Hello<br>Hello', 'hello'], answer: 1, run: true, expect: 'immutable\nhello', explain: 'Item assignment raises <code>TypeError</code>. <code>s.capitalize()</code> returns a new string, but nothing stores it. So <code>s</code> is still <code>"hello"</code>.' },
    { kind: 'predict', q: 'What does this print?', code: `print("a,b,,c".split(","), "a b  c".split())`, options: ["['a', 'b', 'c'] ['a', 'b', 'c']", "['a', 'b', '', 'c'] ['a', 'b', '', 'c']", "['a', 'b', '', 'c'] ['a', 'b', 'c']", "['a,b,,c'] ['a', 'b', 'c']"], answer: 2, run: true, expect: "['a', 'b', '', 'c'] ['a', 'b', 'c']", explain: 'With an explicit separator, two adjacent commas produce an empty field. With no argument, <code>split()</code> treats any run of whitespace as one separator.' },
    { kind: 'predict', q: 'What does this print?', code: `print("-".join(["x", "y", "z"]), "-".join("abc"))`, options: ['x-y-z abc', 'x-y-z a-b-c', '-x-y-z- -a-b-c-', 'TypeError'], answer: 1, run: true, expect: 'x-y-z a-b-c', explain: '<code>join</code> accepts any iterable of strings. A string is an iterable of one-character strings. So <code>"-".join("abc")</code> puts the separator between its characters.' },
    { kind: 'predict', q: 'What does this print?', code: `n = 3.14159
name = "pi"
print(f"{name}={n:.2f}|{name!r}|{n=}")`, options: ["pi=3.14|'pi'|n=3.14159", "pi=3.14|pi|3.14159", "pi=3.14159|'pi'|n=3.14", "{name}={n:.2f}|{name!r}|{n=}"], answer: 0, run: true, expect: "pi=3.14|'pi'|n=3.14159", explain: '<code>:.2f</code> formats to two decimals. <code>!r</code> uses <code>repr()</code>, which adds quotes. <code>{n=}</code> (3.8+) prints the expression text, then <code>=</code>, then the repr of the value.' },
    { kind: 'predict', q: 'What does this print?', code: `print("abc" * 2, "b" in "abc", len("héllo"))`, options: ['abcabc True 5', 'abcabc True 6', 'TypeError', 'abc2 True 5'], answer: 0, run: true, expect: 'abcabc True 5', explain: '<code>*</code> repeats a string, and <code>in</code> tests for a substring. <code>len</code> counts code points. The <code>é</code> here is the precomposed form, a single code point, so the length is 5. Its UTF-8 encoding would be 6 bytes.' },
    { kind: 'predict', q: 'What does this print?', code: `print(repr("Hello"[10:]), "Hello"[1:100], "Hello"[-3:-1])`, options: ["IndexError", "'' ello ll", "'' ello llo", "None ello ll"], answer: 1, run: true, expect: "'' ello ll", explain: 'Slices clip their bounds to the string, so an out-of-range slice never raises. <code>[10:]</code> is empty, and <code>[1:100]</code> runs to the end. <code>[-3:-1]</code> takes indexes 2 and 3: <code>"ll"</code>.' },
    { kind: 'predict', q: 'What does this print?', code: `s = "  Hi  "
t = s.strip()
print(repr(s), repr(t), t.lower() == "hi", s.find("x"))`, options: ["'  Hi  ' 'Hi' True -1", "'Hi' 'Hi' True -1", "'  Hi  ' 'Hi' False None", "'  Hi  ' 'Hi' True ValueError"], answer: 0, run: true, expect: "'  Hi  ' 'Hi' True -1", explain: '<code>strip</code> returns a new string and leaves <code>s</code> unchanged. <code>find</code> returns −1 when the substring is missing, where <code>index</code> would raise <code>ValueError</code>.' }
  ],
  interview: [
    { q: 'Are Python strings mutable? What does that mean in practice?', a: '<p>No. A str cannot change after creation. <code>s[0] = "x"</code> raises <code>TypeError</code>, and methods like <code>upper()</code> return new strings. In practice:</p><ul><li>Always assign method results.</li><li>Build big strings with <code>join</code>.</li><li>Strings are safe to use as dict keys.</li></ul>', lvl: 'core' },
    { q: 'Explain slicing: <code>s[start:stop:step]</code>.', a: '<p>It returns a new string from <code>start</code> up to but not including <code>stop</code>, taking every <code>step</code>-th character.</p><ul><li>Omitted parts default to the beginning, the end and 1.</li><li>Negative indexes count from the end.</li><li>A negative step walks backwards, so <code>s[::-1]</code> reverses.</li><li>Out-of-range bounds are clipped. Slicing never raises <code>IndexError</code>, unlike indexing.</li></ul>', fu: 'What is <code>s[:n] + s[n:]</code> for any n? (Always <code>s</code>.)', lvl: 'core' },
    { q: 'How do you reverse a string? Check for a palindrome?', a: '<p>Reverse with <code>s[::-1]</code> or <code>"".join(reversed(s))</code>. Check for a palindrome with <code>t = s.casefold(); return t == t[::-1]</code>. Optionally filter out non-alphanumeric characters first.</p>', lvl: 'core' },
    { q: 'What are f-strings and how do they compare with other formatting?', a: '<p>An f-string is a literal prefixed with <code>f</code> (3.6+). Python evaluates its <code>{expr}</code> parts at run time and formats each with an optional spec: <code>f"{price:.2f}"</code>, <code>f"{name!r}"</code>, <code>f"{x=}"</code> (3.8+). They are usually the clearest and fastest choice. The older styles are <code>"%s" % x</code> and <code>"{}".format(x)</code>. Since 3.12 (Python Enhancement Proposal, PEP 701), expressions inside f-strings can reuse the same quote type and contain backslashes and comments.</p>', fu: 'Why shouldn’t you build SQL with f-strings? (SQL injection: use query parameters.)', lvl: 'core' },
    { q: 'What is the difference between <code>split()</code> and <code>split(" ")</code>?', a: '<p><code>split()</code> splits on runs of any whitespace and drops leading and trailing whitespace. So it never returns empty strings for normal input. <code>split(" ")</code> splits at every single space and keeps empty fields. <code>"".split()</code> is <code>[]</code>, but <code>"".split(",")</code> is <code>[\'\']</code>.</p>', lvl: 'core' },
    { q: 'Why is <code>join</code> a method of the separator?', a: '<p><code>join</code> works on any iterable of strings: a list, tuple, generator or another string. So it belongs to str, not to each container type. Java made the same choice with the static <code>String.join(sep, items)</code>. It also lets <code>join</code> compute the final size and build the result in one pass.</p>', lvl: 'core' },
    { q: 'How do you build a large string efficiently?', a: '<p>Collect pieces in a list and call <code>"".join(pieces)</code> once. Or write to <code>io.StringIO</code>, or straight to a file. Repeated <code>+=</code> may copy the whole string each time. CPython sometimes optimizes it, but you should not rely on that.</p>', lvl: 'core' },
    { q: 'What is the difference between <code>str</code> and <code>bytes</code>?', a: '<p><code>str</code> is a sequence of Unicode code points (text). <code>bytes</code> is a sequence of integers 0–255 (raw data). Convert with <code>s.encode("utf-8")</code> and <code>b.decode("utf-8")</code>. Python 3 never mixes them implicitly: <code>"a" + b"b"</code> raises <code>TypeError</code>. Decode at input and encode at output.</p>', lvl: 'deep' },
    { q: 'What does <code>len()</code> return for a string with emoji or accents?', a: '<p>The number of code points. <code>len("😀")</code> is 1 in Python, but <code>"😀".length()</code> is 2 in Java, which counts UTF-16 units. One visible character can still be several code points:</p><ul><li>é can be <b>precomposed</b>: one code point, U+00E9, so <code>len</code> is 1.</li><li>é can also be <b>decomposed</b>: <code>e</code> plus a combining accent (U+0301), so <code>len</code> is 2. The two strings look identical but compare unequal.</li><li>Flag emoji are 2 code points.</li></ul><p><code>unicodedata.normalize("NFC", s)</code> converts to precomposed form, and <code>"NFD"</code> to decomposed form. Normalize text before you compare or count it.</p>', lvl: 'deep' },
    { q: 'Name some string methods you use all the time.', a: '<ul><li>Cleaning: <code>strip</code>, <code>lower</code>/<code>upper</code>/<code>casefold</code>, <code>replace</code>.</li><li>Testing: <code>startswith</code>/<code>endswith</code> (both accept tuples), <code>in</code>, <code>isdigit</code>.</li><li>Searching: <code>find</code> (returns −1) vs <code>index</code> (raises), and <code>count</code>.</li><li>Splitting: <code>split</code>, <code>rsplit</code>, <code>partition</code>, <code>splitlines</code>. Joining: <code>join</code>.</li><li>3.9+: <code>removeprefix</code>/<code>removesuffix</code>. They are safer than <code>strip</code>, which removes a set of characters, not a fixed prefix.</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Java String vs Python str', lang: 'java', code: `String s = "Python";
char c = s.charAt(0);                       // 'P' (a char)
String sub = s.substring(1, 4);             // "yth"
String last = s.substring(s.length() - 1);  // "n"
String rev = new StringBuilder(s).reverse().toString();
String msg = String.format("%s has %d chars", s, s.length());
String[] parts = "a,b,c".split(",");
String joined = String.join("-", parts);
boolean same = s.equals("Python");`, note: 'Each line has a one-line Python equivalent in the next tab.' },
    { title: 'The same in Python', lang: 'python', code: `s = "Python"
c = s[0]                        # 'P' (a str of length 1)
sub = s[1:4]                    # 'yth'
last = s[-1]                    # 'n'
rev = s[::-1]                   # 'nohtyP'
msg = f"{s} has {len(s)} chars"
parts = "a,b,c".split(",")      # a list, not an array
joined = "-".join(parts)
same = s == "Python"            # == compares values for str`, note: 'Java’s <code>split</code> takes a regular expression. Python’s takes a plain string. Use <code>re.split</code> for patterns.' },
    { title: 'Cleaning user input', lang: 'python', code: `def normalize_email(raw: str) -> str:
    email = raw.strip().lower()
    if email.count("@") != 1:
        raise ValueError(f"invalid email: {raw!r}")
    local, _, domain = email.partition("@")
    local = local.split("+", 1)[0]      # drop "+tag"
    return f"{local}@{domain}"

def slugify(title: str) -> str:
    words = "".join(ch if ch.isalnum() else " " for ch in title.lower()).split()
    return "-".join(words)

print(normalize_email("  Ada+news@Example.COM "))   # ada@example.com
print(slugify("Hello, World! Python 3.12"))         # hello-world-python-3-12`, note: 'Strip, normalize case, split and join: these cover most real text clean-up.' }
  ]
});
