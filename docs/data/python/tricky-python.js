IA.register({
  track: 'python',
  slug: 'tricky-python',
  title: '★ Tricky Python (timed)',
  tagline: 'Forty-six timed “what does this print?” and “what happens?” questions from across the Python track. Each one is a trap that has caused real production bugs.',
  tldr: {
    problem: 'Senior Python interviews rarely ask you to write a program from scratch. They show you eight lines and ask what they print, or why a service stalls. The obvious answer is wrong, for one specific reason.',
    model: 'Almost every trick falls into one of six groups:<ul><li><b>Names vs objects</b>: two names for one object (aliasing), mutation, shared defaults.</li><li><b>When code runs</b>: definition time vs call time, lazy generators, coroutines nobody awaits.</li><li><b>Lookup rules</b>: scope order (LEGB), the method resolution order (MRO), <code>sys.path</code>, where <code>patch</code> looks.</li><li><b>Protocols</b>: special methods that work in pairs. <code>__eq__</code> needs a matching <code>__hash__</code>. Truthiness falls back from <code>__bool__</code> to <code>__len__</code>.</li><li><b>Error flow</b>: exception chaining, exception groups, <code>finally</code>.</li><li><b>Who holds the thread</b>: the Global Interpreter Lock (GIL), the event loop, the threadpool.</li></ul>',
    hook: '<code>[lambda: i for i in range(3)]</code> builds three functions, and all three return 2. If you can explain why in one sentence, start the drill.',
    facts: [
      { v: '46', l: 'questions from 21 topics of the track: language core, internals, concurrency and practice' },
      { v: '33', l: 'are complete programs. The answer is their exact output under CPython 3.12' },
      { v: '60 s', l: 'per question by default. Slow mode gives 90 s, Fast mode 30 s. Skips and timeouts count as misses' }
    ]
  },
  intro: {
    what: 'This page is a <b>drill</b>, not a lesson. Each question shows a short program or situation, a timer and four answers. Answer in your head, as in an interview, then read the explanation. At the end you see your score per topic, weakest first. Every miss links to the topic page that explains it.',
    analogy: { icon: '⏱️', title: 'Chess puzzles for Python', text: 'Chess players improve by solving positions quickly, not by re-reading opening theory. Each question here is a “position”: a few lines where the obvious reading is wrong for one specific reason. Interviewers test how fast you spot that reason.' },
    steps: [
      { t: 'Track names, not values', d: 'Draw arrows from names to objects. For each line ask: does it <b>rebind</b> a name to another object, or <b>mutate</b> an object that other names share?', code: 'a = [1]; b = a\na += [2]     # mutates: b sees it\na = a + [3]  # rebinds: b does not' },
      { t: 'Ask “when does this run?”', d: '<ul><li>Default arguments and decorators: when the <code>def</code> runs.</li><li>Generator bodies: on each <code>next()</code>.</li><li>Coroutines: only when awaited or scheduled as a task.</li><li>Closures (inner functions that use outer variables): they read those variables when called.</li></ul>' },
      { t: 'Follow the lookup', d: '<ul><li>Names: local → enclosing → global → builtins (LEGB). The compiler decides the scope of each name.</li><li>Attributes: the instance, then its class and the class’s method resolution order (MRO).</li><li>Imports: the module cache <code>sys.modules</code>, then each folder on <code>sys.path</code> in order.</li></ul>' },
      { t: 'For async and threads, ask who holds the thread', d: 'An <code>await</code> that yields lets other tasks run; a blocking call does not. With the GIL, one thread runs Python bytecode at a time. Even so, <code>+=</code> is not guaranteed to be atomic: another thread may run between its read and its write.' }
    ],
    terms: [
      ['aliasing', 'Two names bound to the same mutable object. A change through one name is visible through the other.'],
      ['late binding', 'A closure reads a variable’s value when it runs, not when it was created.'],
      ['one-shot iterator', 'An iterator you can consume only once. Generators and most iterators work this way.'],
      ['implicit chaining', 'Raising inside an <code>except</code> block stores the exception being handled in the new one’s <code>__context__</code>.'],
      ['propagation', 'A log record is passed up the logger tree to the handlers of every ancestor logger.']
    ]
  },
  visual: {
    title: 'The drill',
    caption: 'Pick a module (or All), the number of questions and the time per question. Then press <b>Start</b>. Answers show each printed line on its own line. <b>Skip</b> counts as a miss. At the end you get a per-topic breakdown, weakest first, and every miss with its explanation and topic link.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'Names vs objects', code: `a = [1, 2, 3]
b = a
a += [4]          # list.__iadd__: in place
print("after +=      ", a, b, a is b)
a = a + [5]       # new list, rebinds a only
print("after a = a+[5]", a, b, a is b)

t = ([1],)
try:
    t[0] += [2]
except TypeError as e:
    print("TypeError:", e, "| but t is now", t)

grid = [[0] * 3] * 2      # the inner list is shared
grid[0][0] = 9
print(grid)` },
      { label: 'When code runs', code: `def tag(name):
    print(f"  tag({name!r}) evaluated")
    def deco(fn):
        print(f"  applying {name}")
        return fn
    return deco

print("defining f:")
@tag("outer")
@tag("inner")
def f(x, seen=print("  default evaluated") or []):
    return x

print("calling f twice:")
f(1); f(2)

def gen():
    print("  generator body starts")
    yield 1

print("making a generator:")
g = gen()
print("first next():")
next(g)` },
      { label: 'Late binding', code: `fs = [lambda: i for i in range(3)]
print("late binding:   ", [f() for f in fs])

fs = [lambda i=i: i for i in range(3)]
print("default capture:", [f() for f in fs])

from functools import partial
fs = [partial(lambda i: i, i) for i in range(3)]
print("partial:        ", [f() for f in fs])` },
      { label: 'Event-loop ordering', code: `import asyncio

async def job(n):
    print("start", n)
    await asyncio.sleep(0)      # yield to the loop once
    print("end", n)

async def main():
    t = asyncio.create_task(job(1))
    print("created")
    await job(2)                # runs inline, no new task
    await t

await main()     # top-level await works in this playground; in a script: asyncio.run(main())` },
      { label: 'Equality, hashing, keys', code: `print({1: "a", 1.0: "b", True: "c"})        # one key

class P:
    def __init__(self, x): self.x = x
    def __eq__(self, o): return isinstance(o, P) and self.x == o.x

print("hash is None:", P.__hash__ is None)
try:
    {P(1)}
except TypeError as e:
    print("TypeError:", e)

from dataclasses import dataclass
@dataclass(frozen=True)
class Q:
    x: int
print(len({Q(1), Q(1)}), Q(1) == Q(1), Q(1) is Q(1))` }
    ]
  },
  gotchas: [
    { trap: 'Answering from Java (or JavaScript) rules', why: 'Rules from other languages produce confident wrong answers. In Python:<ul><li><code>-7 // 2</code> is −4, not −3.</li><li><code>==</code> compares values, not identity.</li><li>Integers never overflow.</li><li><code>round(2.5)</code> is 2 (round half to even).</li></ul>', fix: 'Say “in CPython 3.12” and reason from Python’s rules. If you know the Java behavior, mention the contrast. Interviewers value it.' },
    { trap: 'Forgetting that <code>print</code> evaluates all its arguments first', code: `def add(x, acc=[]):
    acc.append(x); return acc
print(add(1), add(2))      # [1, 2] [1, 2], not [1] [1, 2]`, why: 'Python evaluates both calls before <code>print</code> outputs anything. Both arguments are the same shared list, so both show its final state.', fix: 'When arguments share an object, evaluate all of them first. Then work out what prints.' },
    { trap: 'Relying on behavior that isn’t guaranteed', why: 'Some results vary by build and by run:<ul><li><code>id()</code> values.</li><li>Interning (reusing one object for equal small ints and strings), so <code>is</code> on equal strings can be True or False.</li><li>The order of a set of strings, which changes per run because of hash randomization.</li><li>Thread timing.</li></ul>Good interview questions avoid these, and so does this drill.', fix: 'If a question depends on them, say so: “that is a CPython implementation detail; the language doesn’t promise it”.' },
    { trap: 'Missing stderr vs stdout', why: 'Some output goes to <b>stderr</b>, not stdout. Examples: warnings such as “coroutine … was never awaited”, tracebacks, and logging’s “last resort” handler (used when no handler is configured). A question about stdout may exclude them.', fix: 'Read the wording: “on stdout”, “what is printed”, or “what happens”.' }
  ],
  interview: [
    { q: 'How do you approach a “what does this print?” question?', a: '<p>Work out loud, line by line:</p><ol><li>Which objects exist, and which names point at them? Draw arrows.</li><li>When does each piece of code run: at definition, import, call, <code>next()</code> or <code>await</code>?</li><li>How is each name looked up?</li></ol><p>Write the output as you go. Check it against the exact wording (stdout only? the last line?). If the answer hinges on an implementation detail, say so.</p>', lvl: 'core' },
    { q: 'You don’t know the answer. What do you say?', a: '<p>Narrow it down and say how you would check it. Example: “Either the default is evaluated once or per call. I’m fairly sure it’s once, when the <code>def</code> runs. Then the list is shared and both prints show [1, 2]. I’d confirm it in a REPL in ten seconds.” That is a strong senior answer.</p>', lvl: 'core' },
    { q: 'Which trick categories cause the most production bugs in Python services?', a: '<ol><li><b>Shared mutable state</b>: default arguments, class attributes, module globals (each worker process has its own copy).</li><li><b>Async misuse</b>: blocking calls in <code>async def</code>, coroutines nobody awaits, sequential awaits that should run concurrently.</li><li><b>Error handling</b>: broad <code>except</code> blocks, lost tracebacks, exception groups that a plain <code>except</code> does not match.</li><li><b>Tests that test the mocks</b>: patching the wrong namespace, or a <code>MagicMock</code> that accepts any call.</li></ol>', lvl: 'deep' },
    { q: 'How do you verify a tricky claim quickly during a real code review?', a: '<p>Write a five-line script or run <code>python -c</code>. Useful tools:</p><ul><li><code>dis.dis</code> shows the bytecode.</li><li><code>sys.getrefcount</code> or <code>weakref</code> show object lifetimes.</li><li><code>PYTHONASYNCIODEBUG=1</code> logs slow callbacks that stall the event loop.</li><li><code>python -v</code> or <code>python -X importtime</code> show what is imported, and from where.</li><li><code>py-spy dump</code> shows what each thread is doing right now.</li></ul>', lvl: 'core' },
    { q: 'Which Python versions matter for these questions?', a: '<p>The drill assumes CPython 3.12. Version-sensitive points:</p><ul><li><b>3.11+</b>: exception groups with <code>except*</code>, <code>add_note</code>, TaskGroup.</li><li><b>3.12</b>: comprehensions are inlined (PEP 709), but their scoping rules do not change. Type-parameter syntax (<code>def f[T]</code>) arrives.</li><li><b>3.13</b>: an optional free-threaded build without the GIL, experimental.</li><li><b>3.14</b>: the free-threaded build is officially supported. <code>return</code> in <code>finally</code> triggers a <code>SyntaxWarning</code> (PEP 765). Annotations are evaluated lazily (PEP 649/749).</li><li><b>3.15</b>: UTF-8 is the default text encoding (PEP 686). <code>lazy import</code> (PEP 810) and <code>frozendict</code> (PEP 814) arrive.</li></ul>', lvl: 'deep' }
  ]
});
