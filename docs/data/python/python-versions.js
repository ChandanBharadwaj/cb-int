IA.register({
  track: 'python',
  slug: 'python-versions',
  title: 'Python 3.9 → 3.15 tour',
  tagline: 'The version changes interviewers ask about, from 3.9 to 3.15, and the upgrade traps that break real code.',
  tldr: {
    problem: 'Interviewers ask “what changed recently?” and “what broke when you upgraded?”. Many teams still pin 3.9–3.11. Their upgrades fail in predictable ways:<ul><li>3.12 removed <code>distutils</code>.</li><li>3.13 removed 19 old “dead battery” modules.</li><li>3.14 changed how multiprocessing starts workers on Linux.</li><li>3.15 made UTF-8 the default text encoding.</li></ul>',
    model: 'Group the changes by the question they answer.<ul><li><b>Syntax</b>: dict merge (3.9), <code>match</code> (3.10), <code>except*</code> (3.11), new generics syntax and freer f-strings (3.12), t-strings (3.14), lazy imports (3.15).</li><li><b>Runtime</b>: 10–60% faster (3.11). A build without the Global Interpreter Lock (GIL): experimental in 3.13, supported in 3.14.</li><li><b>Changed defaults</b>: deferred annotations (3.14), the forkserver start method on Linux (3.14), UTF-8 text encoding (3.15).</li></ul>',
    hook: '“Is the GIL gone?” Strong answer: <b>not by default</b>. The GIL lets only one thread run Python bytecode at a time. 3.13 shipped an experimental free-threaded build without it (PEP 703). It is a separate executable, usually <code>python3.13t</code>. 3.14 made that build officially <b>supported</b> (PEP 779), but it is still separate in 3.15. Check at runtime with <code>sys._is_gil_enabled()</code>.',
    facts: [
      { v: '1.25×', l: 'average speedup of 3.11 over 3.10 on the pyperformance benchmark suite (What’s New in 3.11)' },
      { v: '19', l: 'old “dead battery” standard-library modules removed in 3.13 (PEP 594), such as cgi, crypt and aifc' },
      { v: '9 Oct 2026', l: 'Python 3.15.0 released. UTF-8 mode is on by default (PEP 686)' }
    ]
  },
  intro: {
    what: 'CPython, the standard Python interpreter, gets a new minor version every October (3.12, 3.13, …). Each adds syntax and usually speed. Some also change a default or remove an old module. This page lists what interviewers ask about per version, and what tends to break when you upgrade.',
    analogy: { icon: '🧳', title: 'Moving house once a year', text: 'Each October you move into a slightly better house. Most furniture fits. But on each move one thing changes: a socket type, a door width, the default language on the appliances. Skip several moves and you hit all those changes on the same day. Read the moving notes (“What’s New”) before you pack.' },
    steps: [
      { t: 'Find your version', d: 'Run Python and check. Code can also check the version at runtime.', code: `import sys
print(sys.version_info[:2])     # e.g. (3, 13)
print(sys.version_info >= (3, 11))`, lang: 'python' },
      { t: 'Know the headline per version', d: '<ul><li><b>3.9</b>: dict merge with <code>|</code>.</li><li><b>3.10</b>: <code>match</code> statements.</li><li><b>3.11</b>: a faster runtime, exception groups, TaskGroup.</li><li><b>3.12</b>: <code>type</code> aliases, new generics syntax, freer f-strings.</li><li><b>3.13</b>: experimental free-threaded build and JIT compiler.</li><li><b>3.14</b>: deferred annotations and t-strings.</li><li><b>3.15</b>: UTF-8 by default, <code>lazy import</code>, <code>frozendict</code>.</li></ul>' },
      { t: 'Declare your floor', d: 'Put the oldest supported version in <code>pyproject.toml</code>. Installers such as pip then refuse to install on older interpreters.', code: `[project]
requires-python = ">=3.11"`, lang: 'text' },
      { t: 'Upgrade in CI first', d: 'Add the new version to your CI test matrix before production. Read the “Removed” and “Porting” sections of What’s New for that version.' }
    ],
    terms: [
      ['PEP', 'Python Enhancement Proposal: the design document for a change. Example: PEP 634 specifies <code>match</code>.'],
      ['Soft keyword', 'A word that is a keyword only in one position, such as <code>match</code> or <code>type</code>. Old variables with that name still work.'],
      ['Free-threaded build', 'A separate CPython build without the GIL (PEP 703). Its executable is usually named <code>python3.13t</code> or <code>python3.14t</code>.'],
      ['JIT compiler', 'Just-in-time compiler: turns hot bytecode into machine code while the program runs.'],
      ['Exception group', 'One exception object that carries several unrelated exceptions. You handle it with <code>except*</code>.'],
      ['UTF-8 mode', 'Python uses UTF-8 for files and standard streams, whatever the OS locale says. On by default from 3.15 (PEP 686).']
    ]
  },
  visual: { title: 'Release timeline and upgrade hops', caption: 'In <b>timeline</b> mode, press Play or Step, or tap a version dot. Each version shows what an interviewer asks about it. Switch to <b>upgrade hops</b> to walk from 3.9 to 3.15 one hop at a time. Each hop shows what breaks first, then the fix.' },
  gotchas: [
    { trap: '<code>X | Y</code> in annotations crashes on 3.9', code: `def f(x: int | None) -> str: ...   # 3.9: TypeError at def time`, why: 'The <code>X | Y</code> union syntax (PEP 604) arrived in 3.10. On 3.9, Python evaluates annotations when the <code>def</code> runs. So <code>int | None</code> executes and raises <code>TypeError: unsupported operand type(s) for |</code>.', fix: '<ul><li>Use <code>Optional[int]</code>. It works on every version.</li><li>Or add <code>from __future__ import annotations</code>. Annotations then stay strings, so the <code>def</code> line works. It does <b>not</b> help runtime uses on 3.9: <code>isinstance(x, int | None)</code> still raises <code>TypeError</code>, and Pydantic models still fail.</li><li>Or raise <code>requires-python</code> to 3.10+.</li></ul>' },
    { trap: 'A bare name in <code>case</code> captures instead of comparing', code: `RED = "red"
match color:
    case RED:      # binds RED = color; matches anything
        ...`, why: 'In a <code>match</code> statement (3.10+), a bare name such as <code>RED</code> is a <b>capture pattern</b>. It matches any value and assigns that value to the name. Only dotted names (<code>Color.RED</code>) and literals compare by value. With another <code>case</code> after it, you get <code>SyntaxError: name capture \'RED\' makes remaining patterns unreachable</code>.', fix: 'Use an <code>Enum</code> and write <code>case Color.RED:</code>. Or add a guard: <code>case c if c == RED:</code>.' },
    { trap: '<code>except ValueError</code> doesn’t catch a TaskGroup failure', code: `async with asyncio.TaskGroup() as tg:
    tg.create_task(job())    # raises ValueError
# surfaces as ExceptionGroup([ValueError])`, why: 'When a task fails, a TaskGroup (3.11+) cancels the others and raises an <code>ExceptionGroup</code>, even for one failure. A plain <code>except ValueError</code> does not match it.', fix: 'Use <code>except* ValueError:</code>. Or catch <code>ExceptionGroup</code> and inspect <code>eg.exceptions</code>.' },
    { trap: '<code>open()</code> without <code>encoding</code> changed meaning in 3.15', code: `open("report.csv").read()   # 3.14 on Windows: locale (often cp1252)
                             # 3.15: UTF-8 (PEP 686)`, why: 'From 3.15, UTF-8 mode is on by default. Before, Windows used the locale’s code page, often cp1252. Files saved in that code page now raise <code>UnicodeDecodeError</code> or decode to garbled text (mojibake).', fix: 'Always pass <code>encoding=</code> to <code>open()</code>. As a temporary rollback, set <code>PYTHONUTF8=0</code> or run with <code>-X utf8=0</code>.' },
    { trap: 'Multiprocessing behaves differently on Linux in 3.14', code: `CONFIG = load()            # set in parent at runtime
Pool(4).map(work, items)   # 3.14 on POSIX: workers start via forkserver`, why: '3.14 changed how multiprocessing starts workers on Linux (the start method): <b>forkserver</b> replaced <code>fork</code>. With fork, children copied the parent’s memory, including globals set at runtime. With forkserver they do not. Targets and arguments must also be picklable.', fix: '<ul><li>Pass state as arguments or via a Pool <code>initializer</code>.</li><li>Guard the entry point with <code>if __name__ == "__main__":</code>.</li><li>If you need fork, ask for it: <code>get_context("fork")</code>.</li></ul>' },
    { trap: 'Assuming 3.13 “removed the GIL”', code: `python3.13 -c "import sys; print(sys._is_gil_enabled())"   # True`, why: 'The free-threaded build is a <b>separate</b> executable (<code>python3.13t</code>). It was experimental in 3.13 and is supported from 3.14. The default build still has the GIL, so the command above prints <code>True</code>.', fix: 'Run your tests on the <code>t</code> build explicitly. Check <code>sys._is_gil_enabled()</code> at runtime.' },
    { trap: 'Code that reads <code>__annotations__</code> breaks on 3.14', why: 'Since 3.14, Python evaluates annotations only when code asks for them, not at definition time (PEP 649/749). Libraries that evaluate them by hand can get different results, mostly with forward references (names defined later).', fix: 'Read annotations with <code>annotationlib.get_annotations()</code> (3.14+) or <code>typing.get_type_hints()</code>. Upgrade Pydantic, dataclass-like and dependency-injection (DI) libraries before the interpreter.' }
  ],
  scenarios: [
    { title: 'Build breaks after moving the base image to 3.12', symptom: '<code>pip install</code> of an old package fails with <code>ModuleNotFoundError: No module named \'distutils\'</code>.', diagnose: 'The traceback ends in a <code>setup.py</code> that imports <code>distutils</code>.', cause: 'PEP 632 removed <code>distutils</code> from the standard library in 3.12.', fix: 'Upgrade the package. For your own code, switch to <code>pyproject.toml</code> with a build backend such as setuptools, which still ships a <code>distutils</code> shim.', fixCode: `[build-system]
requires = ["setuptools>=69"]
build-backend = "setuptools.build_meta"`, lang: 'text' },
    { title: 'Nightly Windows job fails after 3.15 upgrade', symptom: 'Reading a CSV exported by a legacy tool fails with <code>UnicodeDecodeError: \'utf-8\' codec can\'t decode byte 0xe9</code>.', diagnose: 'Same file, same code worked on 3.14. The code calls <code>open(path)</code> without <code>encoding</code>.', cause: 'PEP 686 made UTF-8 mode the default in 3.15. Without <code>encoding=</code>, <code>open()</code> now decodes UTF-8 instead of the Windows code page. Byte 0xe9 is “é” in cp1252, but it is not valid on its own in UTF-8.', fix: 'Pass the file’s real encoding. Use <code>PYTHONUTF8=0</code> only as a short-term rollback.', fixCode: `with open(path, encoding="cp1252", newline="") as f:
    rows = list(csv.reader(f))`, lang: 'python' },
    { title: 'Workers see empty config on Linux after 3.14', symptom: 'Multiprocessing workers raise <code>KeyError</code> for a setting the parent loaded at startup. The same code worked on 3.13.', diagnose: '<code>multiprocessing.get_start_method()</code> returns <code>forkserver</code> on 3.14; it returned <code>fork</code> before.', cause: 'With forkserver, workers no longer inherit module globals that the parent changed at runtime.', fix: 'Pass configuration through a Pool <code>initializer</code> or as arguments. That works with every start method.', fixCode: `def init(cfg):
    global CONFIG
    CONFIG = cfg

if __name__ == "__main__":
    with Pool(4, initializer=init, initargs=(load(),)) as pool:
        pool.map(work, items)`, lang: 'python' }
  ],
  puzzles: [
    { kind: 'output', q: 'What does this print (3.10+)?', code: `RED = "red"
color = "blue"
match color:
    case RED:
        print("matched", RED)`, options: ['Nothing', 'matched red', 'matched blue', 'SyntaxError'], answer: 2, explain: 'A bare name in a <code>case</code> is a <b>capture pattern</b>. It always matches and assigns the subject to <code>RED</code>, so it prints “matched blue”. To compare by value, use a dotted name such as <code>Color.RED</code>.', run: true, expect: 'matched blue' },
    { kind: 'output', q: 'What does this print (3.11+)?', code: `try:
    raise ExceptionGroup("g", [ValueError(1), TypeError(2), ValueError(3)])
except* ValueError as eg:
    print("V", len(eg.exceptions))
except* TypeError as eg:
    print("T", len(eg.exceptions))`, options: ['V 2 only', 'V 2 then T 1', 'V 1 then T 1', 'TypeError traceback'], answer: 1, explain: '<code>except*</code> splits the group by type. <b>Each</b> matching clause runs once with its own subgroup: first the two ValueErrors, then the one TypeError. With plain <code>except</code>, only one clause can run.', run: true, expect: 'V 2\nT 1' },
    { kind: 'output', q: 'What does this print (3.11+)?', code: `import asyncio

async def bad():
    raise ValueError("boom")

async def main():
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(bad())
    except ValueError:
        print("ValueError")
    except ExceptionGroup as eg:
        print(type(eg).__name__, [type(e).__name__ for e in eg.exceptions])

asyncio.run(main())`, options: ['ValueError', "ExceptionGroup ['ValueError']", 'Nothing', 'RuntimeError'], answer: 1, explain: 'A TaskGroup always wraps task failures in an <code>ExceptionGroup</code>, even a single failure. So <code>except ValueError</code> does not match, and <code>except ExceptionGroup</code> does.', run: true, expect: "ExceptionGroup ['ValueError']" },
    { kind: 'output', q: 'What does this print (3.9+)?', code: `a = {"x": 1, "y": 2}
b = {"y": 3}
print(a | b, b | a)`, options: ["{'x': 1, 'y': 3} {'y': 2, 'x': 1}", "{'x': 1, 'y': 2} {'y': 3, 'x': 1}", "{'x': 1, 'y': 3} {'x': 1, 'y': 3}", 'TypeError'], answer: 0, explain: 'PEP 584 (3.9) added <code>|</code> to merge dicts. On duplicate keys the <b>right</b> operand wins. Key order follows the left operand first, then new keys from the right.', run: true, expect: "{'x': 1, 'y': 3} {'y': 2, 'x': 1}" },
    { kind: 'output', q: 'Does this run on 3.12+, and what does it print?', code: `names = ["a", "b", "c"]
print(f"{"-".join(names)}")`, options: ['SyntaxError: the inner quotes end the string', 'a-b-c', "['a', 'b', 'c']", '-'], answer: 1, explain: 'PEP 701 (3.12) moved f-strings into the real Python grammar. The expression inside can reuse the same quote character. Before 3.12 this was a <code>SyntaxError</code>.', run: true, expect: 'a-b-c' },
    { kind: 'output', q: 'What does this print (3.12+)?', code: `type Pair[T] = tuple[T, T]
print(type(Pair).__name__, Pair.__value__)`, options: ['type tuple[T, T]', 'TypeAliasType tuple[T, T]', 'GenericAlias tuple', 'NameError: T'], answer: 1, explain: 'The <code>type</code> statement (PEP 695) creates a <code>typing.TypeAliasType</code> object. Python evaluates its value lazily, on the first access of <code>__value__</code>. <code>T</code> is a type parameter that exists only inside the alias.', run: true, expect: 'TypeAliasType tuple[T, T]' },
    { kind: 'concept', q: 'Python 3.15: where can you write <code>lazy import json</code>?', options: ['Anywhere an import is allowed', 'Only at module scope; inside a function, class body or try/except it is a SyntaxError', 'Only inside functions', 'Only with a <code>from __future__</code> import'], answer: 1, explain: 'PEP 810 allows explicit lazy imports only at module level. Python loads the module when code first uses the name, so an import error appears there, not on the import line.' },
    { kind: 'concept', q: 'Python 3.15 adds a built-in <code>frozendict</code> (PEP 814). Which is true?', options: ['It subclasses dict, so isinstance(fd, dict) is True', 'It inherits from object and is hashable if all keys and values are hashable', 'It is always hashable', 'It is an alias for types.MappingProxyType'], answer: 1, explain: '<code>frozendict</code> is not a <code>dict</code> subclass. Like a tuple, it is hashable only when all its keys and values are hashable. Only then can it be a dict key or a set member.' }
  ],
  interview: [
    { q: 'What are the biggest changes from Python 3.9 to 3.15?', a: '<ul><li><b>3.9</b>: dict <code>|</code>, <code>removeprefix</code>, <code>list[int]</code> in annotations, <code>zoneinfo</code>, PEG parser.</li><li><b>3.10</b>: <code>match</code>, <code>X | Y</code> unions, <code>zip(strict=True)</code>.</li><li><b>3.11</b>: 10–60% faster, exception groups + <code>except*</code>, <code>TaskGroup</code>, <code>tomllib</code>, <code>Self</code>.</li><li><b>3.12</b>: PEP 695 generics, PEP 701 f-strings, <code>@override</code>, <code>distutils</code> removed.</li><li><b>3.13</b>: experimental free-threaded build and JIT, 19 old modules removed.</li><li><b>3.14</b>: deferred annotations, t-strings, free-threading supported, subinterpreters in the standard library, forkserver default on Linux.</li><li><b>3.15</b>: UTF-8 by default, <code>lazy import</code>, <code>frozendict</code>, a sampling profiler (PEP 799), a Stable ABI for free-threaded builds (PEP 803).</li></ul>', lvl: 'core' },
    { q: 'How is <code>match</code> different from a Java or C switch?', a: '<p>It is <b>structural</b>: it matches the shape of the data and binds names. Examples: <code>case {"type": "click", "x": x}:</code> and <code>case Point(x=0, y=y):</code>. There is no fall-through between cases. Bare names <b>capture</b>; dotted names and literals compare by value. A guard adds a condition with <code>if</code>.</p>', fu: 'How does a class pattern know which attributes to match by position? (The class’s <code>__match_args__</code> tuple.)', lvl: 'core' },
    { q: 'Why were exception groups added, and how does <code>except*</code> differ from <code>except</code>?', a: '<p>Concurrent code can fail in several places at once, and one exception cannot represent that. An <code>ExceptionGroup</code> carries many exceptions. <code>except*</code> matches <b>subgroups</b>:</p><ul><li>Every matching clause runs with its part of the group.</li><li>Python re-raises the parts that no clause matched.</li><li>You cannot mix <code>except</code> and <code>except*</code> in one <code>try</code>.</li></ul>', lvl: 'core' },
    { q: 'TaskGroup vs <code>asyncio.gather</code>?', a: '<p><code>TaskGroup</code> (3.11+) gives <b>structured concurrency</b>: tasks cannot outlive their block. When one task fails, the group cancels the others, waits for them, then raises an <code>ExceptionGroup</code>. By default, <code>gather</code> propagates the first exception and leaves the other tasks running until you cancel them.</p>', lvl: 'deep' },
    { q: 'What did PEP 695 change about generics?', a: '<p>Since 3.12 you write <code>def first[T](xs: list[T]) -> T</code> and <code>class Box[T]:</code>. You no longer declare <code>TypeVar</code>s first. <code>type Alias = …</code> creates an alias that Python evaluates lazily, so it can reference names defined later. Separately, <code>Self</code> (3.11) types a method that returns its own class, as in fluent APIs.</p>', lvl: 'core' },
    { q: 'Is the GIL gone in modern Python?', a: '<p>Not by default. 3.13 added an <b>experimental</b> free-threaded build (PEP 703) as a separate executable. 3.14 made it officially <b>supported</b> (PEP 779). In 3.15 it is still a separate build; making it the default is a later decision. 3.14 also added subinterpreters to the standard library (PEP 734). See <a href="gil.html">The GIL &amp; free-threading</a>.</p>', lvl: 'deep' },
    { q: 'Does CPython have a JIT now?', a: '<p>3.13 added an experimental just-in-time (JIT) compiler (PEP 744). It is <b>disabled by default</b>: in 3.13 you must build CPython with <code>--enable-experimental-jit</code>. The 3.13 docs describe its speedups as modest.</p>', lvl: 'deep' },
    { q: 'What are deferred annotations (3.14) and what breaks?', a: '<p>PEP 649/749: Python evaluates annotations only when code asks for them, not when it defines the function or class. Forward references no longer need quotes. Code that evaluates <code>__annotations__</code> by hand may behave differently. Use <code>annotationlib</code> or <code>typing.get_type_hints()</code>.</p>', lvl: 'deep' },
    { q: 'What is a t-string?', a: '<p>PEP 750 (3.14): <code>t"Hello {name}"</code> looks like an f-string. It returns a <b>Template</b> object instead of a <code>str</code>. It keeps the fixed text and the inserted values apart, so a library can escape each value (for SQL or HTML) before building the string.</p>', lvl: 'core' },
    { q: 'What changes with UTF-8 mode by default in 3.15?', a: '<p>PEP 686: text I/O without an explicit <code>encoding</code> uses UTF-8, whatever the locale says. Linux and macOS with UTF-8 locales see no change. Windows code that relied on the ANSI code page (often cp1252) does. Opt out with <code>PYTHONUTF8=0</code> or <code>-X utf8=0</code>. The robust fix is to always pass <code>encoding=</code>.</p>', lvl: 'core' },
    { q: 'What problem do lazy imports (3.15) solve?', a: '<p>Start-up time. With PEP 810, <code>lazy import x</code> defers loading until code first uses the name. Command-line tools and serverless handlers then skip modules they never touch. It is allowed only at module scope. Import errors appear at first use.</p>', lvl: 'deep' },
    { q: 'How do you plan an upgrade across several versions?', a: '<ol><li>Add the target version to the CI matrix and run tests with warnings as errors.</li><li>Read the “Removed” and “Porting” sections for <b>each</b> version you skip.</li><li>Upgrade dependencies first. C extensions need wheels (prebuilt binary packages) for the new version.</li><li>Raise <code>requires-python</code>, then adopt new syntax.</li></ol>', lvl: 'core' }
  ],
  code: [
    { title: 'Version-safe code you can run on 3.11–3.15', lang: 'python', code: `import asyncio
import sys
from pathlib import Path

def read_text(p: Path) -> str:
    # explicit encoding: same result before and after PEP 686 (3.15)
    return p.read_text(encoding="utf-8")

async def fetch_all(urls: list[str]) -> list[str]:
    results: list[str] = []
    try:
        async with asyncio.TaskGroup() as tg:          # 3.11+
            tasks = [tg.create_task(fetch(u)) for u in urls]
    except* TimeoutError as eg:                         # 3.11+
        print(f"{len(eg.exceptions)} timed out", file=sys.stderr)
        raise
    results = [t.result() for t in tasks]
    return results

async def fetch(url: str) -> str:
    await asyncio.sleep(0.01)
    return url`, note: 'Pair it with <code>requires-python = ">=3.11"</code>. On 3.9 and 3.10 this file does not even parse, because of <code>except*</code>.' },
    { title: 'CI matrix across versions (GitHub Actions)', lang: 'yaml', code: `jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        python: ["3.11", "3.12", "3.13", "3.14", "3.15"]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: \${{ matrix.python }}
          allow-prereleases: true
      - run: pip install -e ".[test]"
      - run: python -W error::DeprecationWarning -m pytest`, note: 'Treat deprecation warnings as errors, so next year’s removals fail today.' },
    { title: 'Java developer’s map', lang: 'java', code: `// Python 3.10 match            ~ Java 21 pattern matching for switch + record patterns
// Python 3.11 TaskGroup        ~ Java structured concurrency (still preview in Java 25)
// Python 3.12 def f[T](x: T)   ~ Java generic methods <T> T f(T x)
// Python 3.13t free-threaded   ~ the JVM has always run threads in parallel
// Python 3.15 UTF-8 default    ~ Java 18 JEP 400: UTF-8 by default
// Python 3.15 frozendict       ~ Map.of(...) / Map.copyOf(...) (immutable maps)`, note: 'Useful when an interviewer asks you to compare the two ecosystems.' }
  ]
});
