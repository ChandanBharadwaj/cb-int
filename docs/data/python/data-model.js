IA.register({
  track: 'python',
  slug: 'data-model',
  title: 'Everything is an object',
  tagline: 'A Python variable is a <b>name bound to an object</b>, not a box that holds a value. Assignment never copies. Once you see names as labels on heap objects, aliasing bugs, <code>is</code> vs <code>==</code>, and lists that “change by themselves” all make sense.',
  tldr: {
    problem: 'Java splits values into primitives (copied) and references (shared). Python has no primitives: <i>every</i> value is an object, and <i>every</i> assignment copies a reference. Forget this and data seems to change “by itself”: a mutation through one name shows up through another.',
    model: 'Every object has three things. Its <b>identity</b> is fixed for its lifetime. Its <b>type</b> is fixed too. Its <b>value</b> can change only if the type is mutable (changeable in place). Names live in namespaces (name-to-object tables). <code>=</code> binds a name to an object; it never copies the object.',
    hook: '“Why is <code>a is b</code> True for 256 but False for 257?” CPython, the standard Python interpreter, caches the small ints −5 to 256. That cache is an implementation detail. Compare values with <code>==</code>. Keep <code>is</code> for <code>None</code> and sentinels (unique marker objects).',
    facts: [
      { v: '−5 … 256', l: 'the ints CPython creates at start-up and reuses. Other implementations, such as PyPy, may differ. The language doesn’t promise it' },
      { v: '3', l: 'things every object has: identity, type and value. Only the value can change, and only for mutable types' },
      { v: '1 None', l: '<code>None</code> is a singleton (the only object of its type). PEP 8, the style guide (PEP = Python Enhancement Proposal), says test it with <code>is</code> or <code>is not</code>, never <code>==</code>' }
    ]
  },
  intro: {
    what: 'In Python every value is an <b>object</b> on the heap (the memory area where Python allocates objects). Numbers, strings, lists, functions, classes and even modules are objects. A variable is a <b>name</b> that points at an object. Two names can point at the same object. If you change that object through one name, the other name sees the change.',
    analogy: { icon: '🏷️', title: 'Luggage tags, not lockers', text: 'A Java <code>int</code> is a locker: <code>int b = a</code> puts a copy in a new locker. A Python name is a luggage tag tied to a suitcase. <code>b = a</code> ties a second tag to the <i>same</i> suitcase. Pack a shirt into it (mutation) and you find the shirt whichever tag you follow. Re-tie one tag to another suitcase (rebinding) and the other tag stays put.' },
    steps: [
      { t: 'Assignment binds a name', d: 'Python evaluates the right-hand side to an object, then points the name at it.', code: 'a = [1, 2]      # create a list, bind "a" to it' },
      { t: 'Assignment never copies', d: 'A second name for the same object is called an <b>alias</b>.', code: 'b = a\nb.append(3)\nprint(a)        # [1, 2, 3]' },
      { t: 'Mutable vs immutable', d: 'A mutable object can change in place: list, dict, set and most class instances. An immutable object cannot: int, float, str, tuple, frozenset and bytes. “Changing” an immutable value builds a new object.' },
      { t: 'Same value vs same object', d: '<code>==</code> asks “equal value?” by calling <code>__eq__</code>. <code>is</code> asks “the very same object?”.', code: '[1, 2] == [1, 2]   # True\n[1, 2] is [1, 2]   # False' },
      { t: 'Copies are explicit', d: 'A shallow copy copies only the outer container. <code>list(x)</code> and <code>x[:]</code> make shallow copies. So do <code>x.copy()</code> and <code>copy.copy(x)</code>. <code>copy.deepcopy</code> also copies every nested object.' }
    ],
    terms: [
      ['object', 'A value in memory with an identity, a type and a value.'],
      ['identity / id()', 'What makes an object “itself”. <code>id()</code> returns it as an integer; in CPython that is the memory address. It never changes while the object lives.'],
      ['name / binding', 'An entry in a namespace (a module’s globals, a function’s locals) that points at an object.'],
      ['alias', 'A second name bound to the same object.'],
      ['mutable', 'An object whose value can change in place: list, dict, set, most class instances.'],
      ['singleton', 'The only instance of its type, such as <code>None</code>. <code>True</code> and <code>False</code> are also unique objects.']
    ]
  },
  visual: {
    title: 'Names point, objects live',
    caption: 'Pick a scenario, then press <b>Play</b> or <b>Step</b>. Names are on the left. Objects are on the right, each labeled with identity, type and value. An orange outline marks an object the current line created or mutated. Watch which lines <b>mutate</b> an object and which <b>rebind</b> a name.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'Aliasing', code: `a = [1, 2]
b = a
b.append(3)
print("a:", a, "| b is a:", b is a)

b += [4]          # list.__iadd__ mutates in place
print("a:", a)

b = b + [5]       # + builds a NEW list, then rebinds b
print("a:", a, "| b:", b, "| b is a:", b is a)`, note: '<code>+=</code> and <code>= … +</code> look alike but do different things for a list. <code>+=</code> mutates the shared list. <code>b = b + [5]</code> builds a new list.' },
      { label: 'is vs ==', code: `a = [1, 2]
b = [1, 2]
print("a == b:", a == b, "| a is b:", a is b)

class AlwaysEqual:
    def __eq__(self, other):
        return True

x = AlwaysEqual()
print("x == None:", x == None)   # fooled by __eq__
print("x is None:", x is None)   # identity can't be fooled`, note: 'This is why PEP 8 says <code>is None</code>. <code>==</code> calls <code>__eq__</code>, which is user code and can return anything. <code>is</code> runs no user code.' },
      { label: 'Small-int cache', code: `import sys

a, b = int("256"), int("256")
c, d = int("257"), int("257")
print("256 is 256:", a is b)   # True on CPython (cached -5..256)
print("257 is 257:", c is d)   # False on CPython (two objects)
print("257 == 257:", c == d)

s1 = "".join(["hel", "lo"])    # built at run time
s2 = "hello"                   # literal: interned by the compiler
print(s1 == s2, s1 is s2, sys.intern(s1) is s2)`, note: 'Caching and interning (keeping one shared copy of equal strings) are CPython optimizations. Code that depends on them is a bug. Results also differ between a script and the REPL (the interactive prompt). The compiler stores equal constants once per code object, so <code>a = 257; b = 257</code> in a script makes <code>a is b</code> True. Typed as two REPL lines, it is False.' },
      { label: 'Shared rows', code: `grid = [[0] * 3] * 2
grid[0][0] = 9
print(grid)
print("rows are one object:", grid[0] is grid[1])

fixed = [[0] * 3 for _ in range(2)]
fixed[0][0] = 9
print(fixed)
print("rows are one object:", fixed[0] is fixed[1])`, note: '<code>* 2</code> repeats references to one row. The comprehension evaluates <code>[0] * 3</code> once per row, so each row is a new list.' },
      { label: 'copy vs deepcopy', code: `import copy

orig = {"tags": ["a"], "n": 1}
shallow = copy.copy(orig)
deep = copy.deepcopy(orig)

shallow["tags"].append("b")   # inner list is shared with orig
shallow["n"] = 2              # rebinding a key only affects shallow

print("orig:   ", orig)
print("shallow:", shallow)
print("deep:   ", deep)` },
      { label: 'Tuple holding a list', code: `t = (1, [2, 3])
t[1].append(4)            # the list inside can change
print(t)

try:
    t[1] += [5]           # mutates the list, THEN fails to assign t[1]
except TypeError as e:
    print("TypeError:", e)
print(t)                  # ...and the mutation stuck`, note: 'A tuple is immutable in its <i>references</i>: it always points at the same objects. Mutable objects inside can still change.' }
    ]
  },
  gotchas: [
    { trap: '<code>[[0] * n] * m</code> builds m references to one row', code: `board = [[None] * 3] * 3
board[0][0] = "X"
print(board)   # X in every row`, why: 'Sequence repetition (<code>*</code> on a list) copies references, not objects. All the outer slots point at the same inner list.', fix: 'Use a comprehension: <code>[[None] * 3 for _ in range(3)]</code>. The inner expression runs once per row, so each row is a new list.' },
    { trap: 'Using <code>is</code> to compare numbers or strings', code: `if status_code is 200:   # SyntaxWarning (3.8+)
    ...
if name is "admin":       # works in a REPL, fails on real input`, why: '<code>is</code> tests identity, not value. CPython caches small ints and interns many strings, so <code>is</code> <i>sometimes</i> gives the right answer in tests. It then fails on values read from a socket or a file, which are new objects. CPython 3.8+ emits <code>SyntaxWarning: "is" with a literal</code> when it compiles such code.', fix: 'Use <code>==</code> for values. Keep <code>is</code> for three cases:<ul><li><code>None</code></li><li><code>True</code>/<code>False</code> checks that must reject 1 and 0</li><li>your own sentinel objects</li></ul>' },
    { trap: 'A function mutates the caller’s list', code: `def normalise(tags):
    tags.sort()            # mutates the caller's list!
    return [t.lower() for t in tags]`, why: 'Python passes object references; this is called “call by sharing”. The parameter is a new name for the caller’s object. If the function mutates the object, the caller sees it. If it rebinds the parameter, the caller does not.', fix: 'Don’t mutate arguments unless the function documents that it does. Use <code>sorted(tags)</code>, which returns a new list, or copy the argument.' },
    { trap: 'Shallow copies share nested objects', code: `defaults = {"headers": {"Accept": "json"}}
cfg = defaults.copy()          # or dict(defaults), {**defaults}
cfg["headers"]["X-Tenant"] = "t1"
print(defaults)                # polluted`, why: 'All of these copy only one level (a shallow copy):<ul><li><code>dict.copy()</code> and <code>{**d}</code></li><li><code>list(x)</code> and <code>x[:]</code></li><li><code>copy.copy(x)</code></li></ul>The inner dicts and lists stay shared.', fix: '<ul><li>Use <code>copy.deepcopy</code> for nested mutable data, or build nested structures fresh.</li><li>Better still, make shared defaults immutable: tuples, <code>types.MappingProxyType</code> (a read-only view of a dict), or frozen dataclasses.</li></ul>' },
    { trap: '<code>+=</code> means different things for different types', code: `a = b = [1]
a += [2]      # list: mutates, b sees it
x = y = (1,)
x += (2,)     # tuple: new object, y unchanged`, why: '<code>+=</code> calls <code>__iadd__</code> (in-place add) if the type has one, as list, bytearray and deque do, and mutates the object. Otherwise <code>+=</code> falls back to <code>__add__</code>, builds a new object and rebinds the name.', fix: 'Know which types are mutable. When other names share the object and you want a new one, write <code>a = a + b</code>.' },
    { trap: 'Treating <code>id()</code> as a permanent key', code: `seen = {id(obj) for obj in make_temp_objects()}
# objects are freed; their ids can be reused by new objects`, why: 'An id is unique only among objects alive at the same time. In CPython it is a memory address, and CPython reuses freed memory. A new object can get the id of a freed one.', fix: 'Keep the object alive alongside its id. Or use <code>weakref.WeakKeyDictionary</code> or <code>WeakSet</code>, which drop an entry when its object is freed.' }
  ],
  scenarios: [
    { title: 'Granting admin to one user made everyone an admin',
      symptom: 'After a refactor, adding a role to one user added it to every user in the same request.',
      diagnose: `roles = dict.fromkeys(user_ids, [])     # the culprit
roles[42].append("admin")
print(roles[7])                         # ['admin']
print(roles[42] is roles[7])            # True`,
      cause: '<code>dict.fromkeys(keys, value)</code> stores the <i>same</i> value object under every key. All users shared one list.',
      fix: 'Build a new list per key with a comprehension, or use <code>defaultdict(list)</code>, which creates a fresh list per key. Add a test that mutates one entry and checks that another is unchanged.',
      fixCode: `roles = {uid: [] for uid in user_ids}
# or
from collections import defaultdict
roles = defaultdict(list)` },
    { title: 'A cached lookup slowly filled with other people’s data',
      symptom: 'An endpoint returned a list of feature flags that grew over the day. A restart cleared the extra flags for a few hours.',
      diagnose: `@functools.lru_cache(maxsize=1024)
def flags_for(plan: str) -> list[str]:
    return load_flags(plan)

f = flags_for("pro")
f.append("beta-export")    # a caller "customizing" its copy`,
      cause: '<code>lru_cache</code> (a least-recently-used cache) returns the <b>same list object</b> to every caller. One caller appended to it, so every later cache hit saw the extra flag. Nothing was copied anywhere.',
      fix: 'Return immutable values from caches (tuple, frozenset, frozen dataclass), or copy on the way out. Treat cached objects as shared read-only state.',
      fixCode: `@functools.lru_cache(maxsize=1024)
def flags_for(plan: str) -> frozenset[str]:
    return frozenset(load_flags(plan))` },
    { title: 'Tenant A’s settings appeared in tenant B’s requests',
      symptom: 'Under load, a request for one tenant sometimes used another tenant’s timeout and headers.',
      diagnose: `DEFAULTS = {"timeout": 5, "headers": {}}

def settings_for(tenant):
    s = DEFAULTS              # alias, not a copy
    s["headers"]["X-Tenant"] = tenant.id
    return s`,
      cause: 'Every request mutated the one module-level dict. Under concurrency, requests saw each other’s writes. A later “fix” with <code>DEFAULTS.copy()</code> still shared the nested <code>headers</code> dict.',
      fix: 'Build per-request settings fresh. Make the shared default read-only, so the next attempt to mutate it raises <code>TypeError</code>.',
      fixCode: `from types import MappingProxyType
DEFAULTS = MappingProxyType({"timeout": 5})

def settings_for(tenant):
    return {**DEFAULTS, "headers": {"X-Tenant": tenant.id}}` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print?', code: `a = [1, 2, 3]
b = a
a = a + [4]
print(b)`, options: ['[1, 2, 3]', '[1, 2, 3, 4]', '[4]', 'TypeError'], answer: 0, run: true, expect: '[1, 2, 3]', explain: '<code>a + [4]</code> builds a new list and <code>a</code> is rebound to it. <code>b</code> still points at the original, unchanged list.' },
    { kind: 'predict', q: 'One character changed. Now what?', code: `a = [1, 2, 3]
b = a
a += [4]
print(b)`, options: ['[1, 2, 3]', '[1, 2, 3, 4]', '[1, 2, 3, [4]]', 'TypeError'], answer: 1, run: true, expect: '[1, 2, 3, 4]', explain: 'For a list, <code>+=</code> calls <code>list.__iadd__</code>, which extends the list <b>in place</b> and returns the same object. <code>b</code> is an alias, so it sees the change.' },
    { kind: 'predict', q: 'What does this print?', code: `grid = [[0] * 2] * 3
grid[1][0] = 5
print(grid)`, options: ['[[0, 0], [5, 0], [0, 0]]', '[[5, 0], [5, 0], [5, 0]]', '[[5, 5], [5, 5], [5, 5]]', 'IndexError'], answer: 1, run: true, expect: '[[5, 0], [5, 0], [5, 0]]', explain: '<code>* 3</code> repeats the <i>reference</i> to one inner list. All three rows are the same object, so writing through <code>grid[1]</code> shows up in every row. Only column 0 changed.' },
    { kind: 'predict', q: 'What does this print?', code: `t = ([1],)
try:
    t[0] += [2]
except TypeError:
    print("error")
print(t)`, options: ['error<br>([1],)', 'error<br>([1, 2],)', '([1, 2],)', 'error'], answer: 1, run: true, expect: 'error\n([1, 2],)', explain: '<code>t[0] += [2]</code> runs in two steps. First <code>t[0].__iadd__([2])</code> extends the list in place, which succeeds. Then <code>t[0] = result</code> tries to assign into the tuple and raises <code>TypeError</code>. By then the mutation has already happened.' },
    { kind: 'predict', q: 'On CPython 3.12, what does this print?', code: `a = int("100")
b = int("100")
c = int("1000")
d = int("1000")
print(a is b, c is d, c == d)`, options: ['True True True', 'True False True', 'False False True', 'False False False'], answer: 1, run: true, expect: 'True False True', explain: 'CPython keeps one cached object for each int from −5 to 256, so both 100s are the same object. 1000 is outside the cache. <code>int()</code> parses at run time, so it allocates two separate objects. This is a <b>CPython implementation detail</b>; the language only promises <code>==</code>.' },
    { kind: 'predict', q: 'What does this print?', code: `def add(item, bag):
    bag.append(item)
    bag = ["new"]
    bag.append(item)
    return bag

mine = []
out = add(1, mine)
print(mine, out)`, options: ['[] [\'new\', 1]', '[1] [\'new\', 1]', '[\'new\', 1] [\'new\', 1]', '[1, 1] [\'new\', 1]'], answer: 1, run: true, expect: "[1] ['new', 1]", explain: 'This is call by sharing. <code>bag</code> starts as another name for <code>mine</code>, so the first <code>append</code> mutates the caller’s list. Then <code>bag = ["new"]</code> only rebinds the local name. The caller never sees the new list.' },
    { kind: 'predict', q: 'What does this print?', code: `d = dict.fromkeys(["a", "b"], [])
d["a"].append(1)
print(d)`, options: ["{'a': [1], 'b': []}", "{'a': [1], 'b': [1]}", "{'a': 1, 'b': []}", 'TypeError'], answer: 1, run: true, expect: "{'a': [1], 'b': [1]}", explain: '<code>fromkeys</code> evaluates the default once and stores that one list under every key. Use <code>{k: [] for k in keys}</code> instead.' }
  ],
  interview: [
    { q: 'What does “everything is an object” actually mean in Python?', a: '<p>Every value is a heap object with an <b>identity</b>, a <b>type</b> and a <b>value</b>. That includes ints, functions, classes and modules. There are no primitives. A variable is a name in a namespace that refers to an object. Functions and classes are ordinary objects, so you can pass them around and inspect them at run time.</p>', fu: 'Is a class an object? (Yes. It is an instance of its metaclass, usually <code>type</code>.)', lvl: 'core' },
    { q: 'Is Python pass-by-value or pass-by-reference?', a: '<p>Neither label fits. Python uses “call by sharing”, also called pass by object reference. The function’s parameter becomes a new name bound to the caller’s object. If the function mutates that object, the caller sees it. If it rebinds the parameter, the caller does not. Java does the same for object references. Python has no primitives, so the rule covers every value.</p>', lvl: 'core' },
    { q: 'When should you use <code>is</code> instead of <code>==</code>?', a: '<p><code>is</code> compares identity; <code>==</code> calls <code>__eq__</code>. Use <code>is</code> for singletons and sentinels:</p><ul><li><code>x is None</code></li><li><code>x is NotImplemented</code></li><li><code>value is _MISSING</code></li></ul><p>Use <code>==</code> for everything else. <code>is</code> can’t be overridden and is faster. For numbers and strings its result depends on caching.</p>', lvl: 'core' },
    { q: 'Why can <code>a is b</code> be True for 256 and False for 257?', a: '<p>CPython creates the ints −5 to 256 at start-up. Whenever code produces one of those values, it gets the cached object. Larger ints created at run time are new objects. Constants add a twist: the compiler stores equal constants only once per compiled code object. So <code>x = 257</code> and <code>y = 257</code> in one function or script give <code>x is y</code> True. Typed as two REPL lines, they give False. The language guarantees none of this.</p>', fu: 'Java’s equivalent? <code>Integer.valueOf</code> caches −128 to 127, so <code>==</code> on boxed Integers has the same trap.', lvl: 'core' },
    { q: 'What is string interning, and when would you call <code>sys.intern</code>?', a: '<p>Interning keeps one shared copy of equal strings. CPython interns identifiers and many identifier-like string constants at compile time. <code>sys.intern(s)</code> interns a string explicitly. It saves memory when you hold millions of repeated strings, such as keys parsed from a large file. Dict lookups get faster too: the identity check succeeds before any character comparison. Never rely on interning for correctness.</p>', lvl: 'deep' },
    { q: 'How do mutability and hashability relate?', a: '<p>A dict key or set member needs a hash that never changes while it is stored. So built-in mutable containers (list, dict, set) set <code>__hash__ = None</code>, which makes them unhashable. Immutable built-ins are hashable if their contents are. <code>(1, 2)</code> is hashable; hashing <code>(1, [2])</code> raises <code>TypeError</code>. User classes hash by identity by default. Define <code>__eq__</code> without <code>__hash__</code> and Python makes the class unhashable.</p>', lvl: 'core' },
    { q: 'Shallow vs deep copy?', a: '<p>A shallow copy creates a new outer container whose slots point at the <i>same</i> inner objects. <code>copy.copy(x)</code> and <code>list(x)</code> are examples. A deep copy (<code>copy.deepcopy</code>) copies recursively. It keeps a memo dict, so shared references and cycles are copied once. Classes can customize both with <code>__copy__</code> and <code>__deepcopy__</code>. Deep copies can be slow, and they fail on locks or open sockets.</p>', lvl: 'core' },
    { q: 'What is <code>id()</code> and what does it guarantee?', a: '<p>An integer that is unique and constant for an object <i>during its lifetime</i>. In CPython it is the memory address. Two objects whose lifetimes don’t overlap can share an id. So <code>id([]) == id([])</code> may well be True: CPython frees the first list before it allocates the second.</p>', lvl: 'deep' },
    { q: 'Why does <code>t[0] += [1]</code> on a tuple both fail and succeed?', a: '<p>Augmented assignment on a subscript runs three steps: get the item, operate in place, set the item. The list’s <code>__iadd__</code> mutates the list and returns it. Then <code>STORE_SUBSCR</code> (the bytecode instruction that assigns to <code>t[0]</code>) raises <code>TypeError</code> on the tuple. The exception is raised, but the list has already changed. It shows that a tuple’s immutability covers its references, not the objects they point to.</p>', lvl: 'deep' },
    { q: 'Where do names actually live?', a: '<p>Module and class namespaces are dicts (<code>module.__dict__</code>, <code>globals()</code>). Function locals live in a fixed array of “fast locals” in the frame (the record of one running call). That is why the compiler decides at compile time whether a name is local. Inside a function, <code>locals()</code> builds a dict from that array. Python 3.13 defined this precisely in PEP 667. <code>locals()</code> in a function returns an independent snapshot. <code>frame.f_locals</code> is a write-through proxy: writes to it change the real variables.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Defensive boundaries', lang: 'python', code: `from types import MappingProxyType

class Catalog:
    def __init__(self, items: list[str]) -> None:
        self._items = list(items)               # copy in: caller can't mutate us later
        self._meta = {"source": "db"}

    @property
    def items(self) -> tuple[str, ...]:
        return tuple(self._items)               # copy out, immutable

    @property
    def meta(self):
        return MappingProxyType(self._meta)     # read-only live view, no copy`, note: 'Copy mutable data when it crosses a boundary you don’t control, in either direction. An immutable return type needs no defensive copy, because callers can’t change it.' },
    { title: 'Sentinels with is', lang: 'python', code: `_MISSING = object()          # a unique object nothing else can equal

def get_setting(key: str, default=_MISSING):
    try:
        return _store[key]
    except KeyError:
        if default is _MISSING:          # None is a valid default, so test identity
            raise
        return default`, note: 'A private <code>object()</code> is the standard way to tell “not passed” apart from “passed None”.' },
    { title: 'Java comparison', lang: 'java', code: `// Same aliasing rules as Python for objects:
List<Integer> a = new ArrayList<>(List.of(1, 2));
List<Integer> b = a;          // alias
b.add(3);                     // a sees it

// Same identity trap, different cache range (-128..127):
Integer x = 127, y = 127;
System.out.println(x == y);   // true  (Integer cache)
Integer p = 128, q = 128;
System.out.println(p == q);   // false (two objects)
System.out.println(p.equals(q)); // true: Python's ==`, note: 'Python’s <code>is</code> ≈ Java’s <code>==</code> on references. Python’s <code>==</code> ≈ Java’s <code>.equals()</code>.' }
  ]
});
