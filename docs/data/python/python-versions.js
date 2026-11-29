IA.register({
  track: 'python',
  slug: 'python-versions',
  title: 'Python 3.9 → 3.15 tour',
  tagline: 'A new Python ships <b>every October</b>. From 3.9 to 3.15 the features interviewers ask about are: <b>pattern matching</b> (3.10), <b>exception groups and TaskGroup</b> (3.11), <b>new generics syntax and f-string grammar</b> (3.12), <b>experimental free-threading and JIT</b> (3.13), <b>deferred annotations and t-strings</b> (3.14), and <b>UTF-8 by default, lazy imports and frozendict</b> (3.15). Each hop also has a trap that breaks real code.',
  tldr: {
    problem: 'Interviewers ask “what changed recently?” and “what broke when you upgraded?”. Teams still pin 3.9–3.11, and upgrades fail in predictable ways: <code>distutils</code> gone in 3.12, “dead battery” modules gone in 3.13, a new multiprocessing default in 3.14, a new text encoding default in 3.15.',
    model: 'Group the versions by question. <b>Syntax</b>: <code>|</code> for dicts (3.9), <code>match</code> (3.10), <code>except*</code> (3.11), <code>type X[T] = …</code> and nested f-string quotes (3.12), <code>t"…"</code> (3.14), <code>lazy import</code> (3.15). <b>Runtime</b>: 10–60% faster (3.11), free-threaded build experimental (3.13) then supported (3.14). <b>Defaults that change behaviour</b>: deferred annotations (3.14), forkserver on POSIX (3.14), UTF-8 everywhere (3.15).',
    hook: '“Is the GIL gone?” Strong answer: <b>not by default</b>. 3.13 shipped an experimental free-threaded build (PEP 703) as a separate executable, usually <code>python3.13t</code>. 3.14 made that build officially <b>supported</b> (PEP 779), still separate. Making it the default is a later decision. Check at runtime with <code>sys._is_gil_enabled()</code>.',
    facts: [
      { v: '1.25×', l: 'average speedup of 3.11 over 3.10 on the standard benchmark suite (What’s New in 3.11)' },
      { v: '19', l: '“dead battery” stdlib modules removed in 3.13 (PEP 594), e.g. cgi, crypt, aifc' },
      { v: '9 Oct 2026', l: 'Python 3.15.0 released, with UTF-8 mode on by default (PEP 686)' }
    ]
  },
  intro: {
    what: 'Every year CPython gets a new minor version (3.12, 3.13, …). Each adds syntax, speeds things up, and sometimes changes a default or removes an old module. This page lists, version by version, what you are likely to be asked about, and what tends to break when you upgrade.',
    analogy: { icon: '🧳', title: 'Moving house once a year', text: 'Each October you move into a slightly better house. Most furniture fits. But each move, one thing changes: a socket type, a door width, the default language on the appliances. If you skip several moves at once, you hit all those changes on the same day. Read the moving notes (“What’s New”) before you pack.' },
    steps: [
      { t: 'Find your version', d: 'Run it and check. Code can also check at runtime.', code: `import sys
print(sys.version_info[:2])     # e.g. (3, 13)
print(sys.version_info >= (3, 11))`, lang: 'python' },
      { t: 'Know the headline per version', d: '3.10 <code>match</code>; 3.11 speed + exception groups; 3.12 <code>type</code> aliases and f-strings; 3.13 free-threaded and JIT (experimental); 3.14 deferred annotations and t-strings; 3.15 UTF-8 default and <code>lazy import</code>.' },
      { t: 'Declare your floor', d: 'Put the oldest supported version in <code>pyproject.toml</code> so tools refuse to install on older interpreters.', code: `[project]
requires-python = ">=3.11"`, lang: 'text' },
      { t: 'Upgrade in CI first', d: 'Run your test suite on the new version in a CI matrix before production. Read the “Removed” and “Porting” sections of What’s New.' }
    ],
    terms: [
      ['PEP', 'Python Enhancement Proposal: the design document for a change, e.g. PEP 634 for <code>match</code>.'],
      ['Soft keyword', 'A word that is a keyword only in one position (<code>match</code>, <code>case</code>, <code>type</code>), so old variables with that name still work.'],
      ['Free-threaded build', 'A separate CPython build without the GIL (PEP 703), usually named <code>python3.13t</code>.'],
      ['Exception group', 'One exception that carries several unrelated exceptions; handled with <code>except*</code>.'],
      ['UTF-8 mode', 'Python uses UTF-8 for files and pipes whatever the OS locale says. Default from 3.15 (PEP 686).']
    ]
  },
  visual: { title: 'Release timeline and upgrade hops', caption: 'In <b>timeline</b> mode press Play or Step, or tap a version dot to see what an interviewer asks about it. Switch to <b>upgrade hops</b> to walk 3.9 → 3.15 one hop at a time: first what breaks, then the fix.' },
  gotchas: [
    { trap: '<code>X | Y</code> in annotations crashes on 3.9', code: `def f(x: int | None) -> str: ...   # 3.9: TypeError at def time`, why: 'PEP 604 unions arrived in 3.10. On 3.9 annotations are evaluated when the function is defined, so <code>int | None</code> runs and fails.', fix: 'Use <code>Optional[int]</code>, add <code>from __future__ import annotations</code>, or raise <code>requires-python</code> to 3.10+.' },
    { trap: 'A bare name in <code>case</code> captures instead of comparing', code: `RED = "red"
match color:
    case RED:      # binds RED = color; matches anything
        ...`, why: 'In <code>match</code> (3.10) a bare name is a <b>capture pattern</b>. Only dotted names (<code>Color.RED</code>) and literals are compared by value.', fix: 'Use an <code>Enum</code> and <code>case Color.RED:</code>, or a guard: <code>case c if c == RED:</code>.' },
    { trap: '<code>except ValueError</code> doesn’t catch a TaskGroup failure', code: `async with asyncio.TaskGroup() as tg:
    tg.create_task(job())    # raises ValueError
# surfaces as ExceptionGroup([ValueError])`, why: 'TaskGroup (3.11) cancels the other tasks and raises an <code>ExceptionGroup</code>, even with one failure. A plain <code>except ValueError</code> doesn’t match it.', fix: 'Use <code>except* ValueError:</code>, or catch <code>ExceptionGroup</code> and inspect <code>eg.exceptions</code>.' },
    { trap: '<code>open()</code> without <code>encoding</code> changed meaning in 3.15', code: `open("report.csv").read()   # 3.14 on Windows: locale (often cp1252)
                             # 3.15: UTF-8 (PEP 686)`, why: 'UTF-8 mode is the default from 3.15. Files written in a legacy Windows code page can now fail with <code>UnicodeDecodeError</code> or read as mojibake.', fix: 'Always pass <code>encoding=</code>. Temporary escape hatch: <code>PYTHONUTF8=0</code> or <code>-X utf8=0</code>.' },
    { trap: 'Multiprocessing behaves differently on Linux in 3.14', code: `CONFIG = load()            # set in parent at runtime
Pool(4).map(work, items)   # 3.14 on POSIX: workers start via forkserver`, why: '3.14 changed the default start method on POSIX to <b>forkserver</b>. Children no longer inherit the parent’s memory state as with <code>fork</code>, and targets and arguments must be picklable.', fix: 'Pass state explicitly, guard with <code>if __name__ == "__main__":</code>, or choose a context: <code>multiprocessing.get_context("fork")</code> if you really need it.' },
    { trap: 'Assuming 3.13 “removed the GIL”', code: `python3.13 -c "import sys; print(sys._is_gil_enabled())"   # True`, why: 'The free-threaded build is a <b>separate</b> executable (<code>python3.13t</code>), experimental in 3.13 and supported from 3.14. The default build still has the GIL.', fix: 'Test on the <code>t</code> build explicitly; check <code>sys._is_gil_enabled()</code> at runtime.' },
    { trap: 'Code that reads <code>__annotations__</code> breaks on 3.14', why: 'Annotations are no longer evaluated eagerly (PEP 649/749). Libraries that read and evaluate them by hand can see different results, especially with forward references.', fix: 'Use <code>annotationlib.get_annotations()</code> (3.14+) or <code>typing.get_type_hints()</code>; upgrade Pydantic, dataclass-like and DI libraries first.' }
  ],
  scenarios: [
    { title: 'Build breaks after moving the base image to 3.12', symptom: '<code>ModuleNotFoundError: No module named \'distutils\'</code> during <code>pip install</code> of an old package.', diagnose: 'The traceback ends in a <code>setup.py</code> that imports <code>distutils</code>.', cause: 'PEP 632: <code>distutils</code> was removed from the standard library in 3.12.', fix: 'Upgrade the package; for your own code switch to <code>pyproject.toml</code> with setuptools (which still ships a <code>distutils</code> shim) or another build backend.', fixCode: `[build-system]
requires = ["setuptools>=69"]
build-backend = "setuptools.build_meta"`, lang: 'text' },
    { title: 'Nightly Windows job fails after 3.15 upgrade', symptom: '<code>UnicodeDecodeError: \'utf-8\' codec can\'t decode byte 0xe9</code> reading a CSV exported by a legacy tool.', diagnose: 'Same file, same code worked on 3.14. The code calls <code>open(path)</code> without <code>encoding</code>.', cause: 'PEP 686: UTF-8 mode is the default in 3.15, so the implicit encoding is UTF-8 instead of the Windows code page.', fix: 'State the real encoding of the file. Use <code>PYTHONUTF8=0</code> only as a short-term rollback.', fixCode: `with open(path, encoding="cp1252", newline="") as f:
    rows = list(csv.reader(f))`, lang: 'python' },
    { title: 'Workers see empty config on Linux after 3.14', symptom: 'Multiprocessing workers raise <code>KeyError</code> on a setting the parent loaded at startup. Fine on 3.13.', diagnose: '<code>multiprocessing.get_start_method()</code> returns <code>forkserver</code> on 3.14; it returned <code>fork</code> before.', cause: 'Workers no longer inherit the parent’s mutated module globals.', fix: 'Pass configuration through an <code>initializer</code> (or arguments) so every start method works.', fixCode: `def init(cfg):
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
        print("matched", RED)`, options: ['Nothing', 'matched red', 'matched blue', 'SyntaxError'], answer: 2, explain: 'A bare name in a <code>case</code> is a <b>capture pattern</b>. It always matches and binds <code>RED = color</code>, so it prints “matched blue”. Use <code>Color.RED</code> (a dotted name) to compare by value.', run: true, expect: 'matched blue' },
    { kind: 'output', q: 'What does this print (3.11+)?', code: `try:
    raise ExceptionGroup("g", [ValueError(1), TypeError(2), ValueError(3)])
except* ValueError as eg:
    print("V", len(eg.exceptions))
except* TypeError as eg:
    print("T", len(eg.exceptions))`, options: ['V 2 only', 'V 2 then T 1', 'V 1 then T 1', 'TypeError traceback'], answer: 1, explain: '<code>except*</code> splits the group. <b>Each</b> matching clause runs once with a subgroup: two ValueErrors, then one TypeError. Unlike <code>except</code>, several clauses can run.', run: true, expect: 'V 2\nT 1' },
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

asyncio.run(main())`, options: ['ValueError', "ExceptionGroup ['ValueError']", 'Nothing', 'RuntimeError'], answer: 1, explain: 'TaskGroup always wraps task failures in an <code>ExceptionGroup</code>, even a single one. So <code>except ValueError</code> doesn’t match; <code>except ExceptionGroup</code> does.', run: true, expect: "ExceptionGroup ['ValueError']" },
    { kind: 'output', q: 'What does this print (3.9+)?', code: `a = {"x": 1, "y": 2}
b = {"y": 3}
print(a | b, b | a)`, options: ["{'x': 1, 'y': 3} {'y': 2, 'x': 1}", "{'x': 1, 'y': 2} {'y': 3, 'x': 1}", "{'x': 1, 'y': 3} {'x': 1, 'y': 3}", 'TypeError'], answer: 0, explain: 'PEP 584 (3.9): <code>|</code> merges, and the <b>right</b> side wins on duplicate keys. Key order follows the left operand first, then new keys from the right.', run: true, expect: "{'x': 1, 'y': 3} {'y': 2, 'x': 1}" },
    { kind: 'output', q: 'Does this run on 3.12+, and what does it print?', code: `names = ["a", "b", "c"]
print(f"{"-".join(names)}")`, options: ['SyntaxError: the inner quotes end the string', 'a-b-c', "['a', 'b', 'c']", '-'], answer: 1, explain: 'PEP 701 (3.12) moved f-strings into the real grammar, so the expression can reuse the same quote type. Before 3.12 this was a SyntaxError.', run: true, expect: 'a-b-c' },
    { kind: 'output', q: 'What does this print (3.12+)?', code: `type Pair[T] = tuple[T, T]
print(type(Pair).__name__, Pair.__value__)`, options: ['type tuple[T, T]', 'TypeAliasType tuple[T, T]', 'GenericAlias tuple', 'NameError: T'], answer: 1, explain: 'PEP 695’s <code>type</code> statement creates a <code>typing.TypeAliasType</code>. Its value is evaluated lazily, on first access of <code>__value__</code>, and <code>T</code> is a type parameter scoped to the alias.', run: true, expect: 'TypeAliasType tuple[T, T]' },
    { kind: 'concept', q: 'Python 3.15: where can you write <code>lazy import json</code>?', options: ['Anywhere an import is allowed', 'Only at module scope; inside a function, class body or try/except it is a SyntaxError', 'Only inside functions', 'Only with a <code>from __future__</code> import'], answer: 1, explain: 'PEP 810 allows explicit lazy imports only at module level. The module loads when the name is first used, so an import error also shows up there, not on the import line.' },
    { kind: 'concept', q: 'Python 3.15 adds a built-in <code>frozendict</code> (PEP 814). Which is true?', options: ['It subclasses dict, so isinstance(fd, dict) is True', 'It inherits from object and is hashable if all keys and values are hashable', 'It is always hashable', 'It is an alias for types.MappingProxyType'], answer: 1, explain: 'frozendict is not a dict subclass. Like a tuple, it is hashable only when everything inside is hashable, so it can be a dict key or set member then.' }
  ],
  interview: [
    { q: 'What are the biggest changes from Python 3.9 to 3.15?', a: '<ul><li><b>3.9</b>: dict <code>|</code>, <code>removeprefix</code>, <code>list[int]</code> in annotations, <code>zoneinfo</code>, PEG parser.</li><li><b>3.10</b>: <code>match</code>, <code>X | Y</code> unions, <code>zip(strict=True)</code>.</li><li><b>3.11</b>: 10–60% faster, exception groups + <code>except*</code>, <code>TaskGroup</code>, <code>tomllib</code>, <code>Self</code>.</li><li><b>3.12</b>: PEP 695 generics, PEP 701 f-strings, <code>@override</code>, <code>distutils</code> removed.</li><li><b>3.13</b>: experimental free-threaded build and JIT, 19 old modules removed.</li><li><b>3.14</b>: deferred annotations, t-strings, free-threading supported, subinterpreters in the stdlib.</li><li><b>3.15</b>: UTF-8 by default, <code>lazy import</code>, <code>frozendict</code>, a sampling profiler.</li></ul>', lvl: 'core' },
    { q: 'How is <code>match</code> different from a Java or C switch?', a: '<p>It is <b>structural</b>: it matches shapes and binds names, e.g. <code>case {"type": "click", "x": x}:</code> or <code>case Point(x=0, y=y):</code>. There is no fall-through. Bare names <b>capture</b>, dotted names and literals compare. Guards use <code>if</code>.</p>', fu: 'How does a class pattern know which positional attributes to match? (<code>__match_args__</code>.)', lvl: 'core' },
    { q: 'Why were exception groups added, and how does <code>except*</code> differ from <code>except</code>?', a: '<p>Concurrent code can fail in several places at once; one exception can’t represent that. An <code>ExceptionGroup</code> carries many. <code>except*</code> matches <b>subgroups</b>: every matching clause runs with its part of the group, and unmatched parts are re-raised. You can’t mix <code>except</code> and <code>except*</code> in one <code>try</code>.</p>', lvl: 'core' },
    { q: 'TaskGroup vs <code>asyncio.gather</code>?', a: '<p><code>TaskGroup</code> (3.11) is <b>structured concurrency</b>: when one task fails, the others are cancelled and the block raises an <code>ExceptionGroup</code> after all tasks finish. <code>gather</code> by default propagates the first exception and leaves the other tasks running unless you cancel them yourself.</p>', lvl: 'deep' },
    { q: 'What did PEP 695 change about generics?', a: '<p>Since 3.12 you write <code>def first[T](xs: list[T]) -> T</code> and <code>class Box[T]:</code> without declaring <code>TypeVar</code>s, and <code>type Alias = …</code> creates a lazily evaluated alias that can reference names defined later. <code>Self</code> (3.11) covers “returns my own type” for fluent APIs.</p>', lvl: 'core' },
    { q: 'Is the GIL gone in modern Python?', a: '<p>Not by default. 3.13 added an <b>experimental</b> free-threaded build (PEP 703), a separate executable. 3.14 made it officially <b>supported</b> (PEP 779). Making it the default is a separate, later decision. 3.14 also exposed subinterpreters in the stdlib. See <a href="gil.html">The GIL &amp; free-threading</a>.</p>', lvl: 'deep' },
    { q: 'Does CPython have a JIT now?', a: '<p>3.13 added a basic JIT (PEP 744). It is <b>disabled by default</b> and the 3.13 docs call its gains modest.</p>', lvl: 'deep' },
    { q: 'What are deferred annotations (3.14) and what breaks?', a: '<p>PEP 649/749: annotations are no longer evaluated when the function or class is defined, only when someone asks for them. Forward references no longer need quotes. Code that reads <code>__annotations__</code> and evaluates it by hand may behave differently; use <code>annotationlib</code> or <code>typing.get_type_hints()</code>.</p>', lvl: 'deep' },
    { q: 'What is a t-string?', a: '<p>PEP 750 (3.14): <code>t"Hello {name}"</code> looks like an f-string but returns a <b>Template</b> object holding the static parts and the interpolations separately, not a <code>str</code>. A library can then escape values, for example for SQL or HTML, before building the final string.</p>', lvl: 'core' },
    { q: 'What changes with UTF-8 mode by default in 3.15?', a: '<p>PEP 686: text I/O without an explicit <code>encoding</code> uses UTF-8 regardless of locale. Linux and macOS with UTF-8 locales see no difference; Windows code that relied on the ANSI code page does. Opt out with <code>PYTHONUTF8=0</code> or <code>-X utf8=0</code>. The robust fix is to always pass <code>encoding=</code>.</p>', lvl: 'core' },
    { q: 'What problem do lazy imports (3.15) solve?', a: '<p>Start-up time. PEP 810’s <code>lazy import x</code> defers loading until the name is first used, so CLIs and serverless handlers don’t pay for modules they never touch. Only allowed at module scope; import errors surface at first use.</p>', lvl: 'deep' },
    { q: 'How do you plan an upgrade across several versions?', a: '<ol><li>Add the target version to the CI matrix and run tests with warnings as errors.</li><li>Read the “Removed” and “Porting” sections for <b>each</b> version you skip.</li><li>Upgrade dependencies first (C extensions need wheels for the new version).</li><li>Raise <code>requires-python</code>, then adopt new syntax.</li></ol>', lvl: 'core' }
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
    return url`, note: 'Pair with <code>requires-python = ">=3.11"</code>. On 3.9/3.10 this file does not even parse because of <code>except*</code>.' },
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
      - run: python -W error::DeprecationWarning -m pytest`, note: 'Run with deprecation warnings as errors so next year’s removals fail today.' },
    { title: 'Java developer’s map', lang: 'java', code: `// Python 3.10 match            ~ Java 21 pattern matching for switch + record patterns
// Python 3.11 TaskGroup        ~ Java structured concurrency (still preview in Java 25)
// Python 3.12 def f[T](x: T)   ~ Java generic methods <T> T f(T x)
// Python 3.13t free-threaded   ~ the JVM has always run threads in parallel
// Python 3.15 UTF-8 default    ~ Java 18 JEP 400: UTF-8 by default
// Python 3.15 frozendict       ~ Map.of(...) / Map.copyOf(...) (immutable maps)`, note: 'Useful when an interviewer asks you to compare the two ecosystems.' }
  ]
});
