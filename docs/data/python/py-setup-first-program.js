IA.register({
  track: 'python',
  slug: 'py-setup-first-program',
  title: 'Running Python',
  tagline: 'Python has no <code>public static void main</code>, no compile step and no braces. A Python file is a <b>script that runs top to bottom</b>, and <b>indentation is the syntax</b> that marks blocks. Install a 3.12+ interpreter, learn the interactive prompt and <code>print</code>, and you can run real code in minutes.',
  tldr: {
    problem: 'Java habits mislead you on day one. You look for a <code>main</code> method, a class to hold it, a build tool and braces. Python has none of these. One wrongly indented line changes what your program does, and Python reports no error.',
    model: '<code>python3 file.py</code> compiles the file to bytecode (instructions for Python’s virtual machine). It then runs every top-level statement in order. <code>def</code> and <code>class</code> are statements too: running them <i>creates</i> a function or class object. A colon opens a block, and the indented lines below it <i>are</i> the block.',
    hook: '“Where is <code>main</code>?” There isn’t one. The idiom <code>if __name__ == "__main__":</code> runs code only when you execute the file directly. It skips that code when another module imports the file.',
    facts: [
      { v: '2020-01-01', l: 'Python 2 reached end of life. Always use Python 3. On many systems the command is <code>python3</code>; on Windows it is the <code>py</code> launcher' },
      { v: '4 spaces', l: 'per indentation level, as recommended by Python Enhancement Proposal (PEP) 8, the style guide. Mixing tabs and spaces inconsistently raises <code>TabError</code> in Python 3' },
      { v: '3.13', l: 'the version that shipped a new interactive prompt with color and multi-line editing. 3.14 added syntax highlighting to it. The current release is 3.15 (October 2026)' }
    ]
  },
  intro: {
    what: 'Python is an <b>interpreted</b> language. You write a text file ending in <code>.py</code> and pass it to the <code>python3</code> program, which runs it immediately. There is no separate compile-and-package step like <code>javac</code> then <code>java</code>. You can also start <code>python3</code> with no file. That opens an interactive prompt, the Read-Eval-Print Loop (<b>REPL</b>), where you try one line at a time.',
    analogy: { icon: '📜', title: 'A recipe card, read aloud', text: 'A Java program is a building plan. The compiler checks the whole plan, then the Java Virtual Machine (JVM) enters through one front door, <code>main</code>. A Python script is a recipe card read aloud from the top. Each line is done as it is read. A <code>def</code> line writes a sub-recipe on a sticky note for later, without cooking it. Indentation shows which steps belong under “if the oven is hot”.' },
    steps: [
      { t: 'Install Python 3.12+', d: 'Get it from python.org, your OS package manager (<code>brew install python</code>, <code>apt install python3</code>) or a version manager such as <code>pyenv</code> or <code>uv</code>. Check with <code>python3 --version</code>.', code: '$ python3 --version\nPython 3.12.7', lang: 'bash' },
      { t: 'Try the REPL', d: 'Type <code>python3</code> on its own. At the <code>&gt;&gt;&gt;</code> prompt, Python evaluates each line and echoes the result. Exit with <code>exit()</code> or Ctrl-D (Ctrl-Z then Enter on Windows).', code: '>>> 2 + 3\n5\n>>> print("hi")\nhi' },
      { t: 'Write a script', d: 'Save a file and run it. Every top-level line runs in order. In a script, a bare expression like <code>2 + 3</code> prints nothing. Use <code>print</code> to show a value.', code: '# hello.py\nprint("Hello, world")' },
      { t: 'Indent to make blocks', d: 'A line ending in <code>:</code> (<code>if</code>, <code>for</code>, <code>while</code>, <code>def</code>, <code>class</code>) must be followed by an indented block. Use 4 spaces.', code: 'if 3 > 2:\n    print("yes")\nprint("done")' },
      { t: 'Add a main guard', d: 'Put the “run me” code under the guard. Then other code can import the file as a module without triggering that code.', code: 'def main():\n    print("running")\n\nif __name__ == "__main__":\n    main()' }
    ],
    terms: [
      ['interpreter', 'The <code>python3</code> program. The standard one is CPython, written in C. It compiles source to bytecode in memory and executes it.'],
      ['REPL', 'Read-Eval-Print Loop: the interactive <code>&gt;&gt;&gt;</code> prompt. It echoes the <code>repr()</code> of each expression, which is the developer view of a value.'],
      ['script', 'A <code>.py</code> file run with <code>python3 file.py</code>. Its statements run top to bottom.'],
      ['block', 'A group of statements that belong together. Indentation after a line ending in <code>:</code> marks it.'],
      ['comment', 'Text from <code>#</code> to the end of the line. Python ignores it.'],
      ['<code>__name__</code>', 'A variable every module has. It is <code>"__main__"</code> when you run the file directly, and the module name when the file is imported.']
    ]
  },
  visual: {
    title: 'How Python runs your file',
    caption: 'Pick a scenario, then press <b>Play</b> or <b>Step</b>. The highlighted line is the one running. The output box shows standard output (stdout). The right panel shows the names that exist so far. Notice that <code>def</code> creates a function but does not run its body. Indentation alone decides which lines are inside the <code>if</code>.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'Hello, print()', code: `print("Hello, world")
print("several", "args", 42)          # space-separated
print("a", "b", "c", sep="-")         # custom separator
print("no newline", end="")
print(" ...continued")
print()                               # empty line
print("done")`, note: '<code>print</code> takes any number of arguments. <code>sep</code> and <code>end</code> are keyword arguments: you pass them by name.' },
      { label: 'Top to bottom', code: `print("1. start")

def greet(who):
    print("3. inside greet, who =", who)

print("2. greet exists but has not run")
greet("Ada")
print("4. end")`, note: 'Python executes a <code>def</code> like any other statement: it creates the function. The body runs only when you call it.' },
      { label: 'Indentation', code: `x = 3
if x > 5:
    print("big")
    print("this line is inside the if too")
print("this always runs")

for i in range(3):
    print("loop", i)
print("after the loop")`, note: 'Indent the last line by 4 spaces and run again. It now prints once per loop pass.' },
      { label: 'Comments & docstrings', code: `# A comment runs to the end of the line.
x = 10  # inline comment

def area(r):
    """Return the area of a circle of radius r.

    The first string in a function is its docstring.
    """
    return 3.14159 * r * r

print(area(2))
print(area.__doc__.splitlines()[0])   # docstrings are kept at run time`, note: 'Python has no <code>/* */</code>. Put <code>#</code> on each line. A triple-quoted string that is the first statement of a function is its docstring (built-in documentation).' },
      { label: 'Main guard', code: `def main():
    print("main() ran")

print("__name__ is", repr(__name__))

if __name__ == "__main__":
    main()`, note: 'The playground runs this code as the main module, so the guard is true. If another file imported it, <code>__name__</code> would be the module name and <code>main()</code> would not run.' },
      { label: 'Errors are tracebacks', code: `print("before")
try:
    print(undefined_name)
except NameError as e:
    print("NameError:", e)

try:
    exec("if True:\\nprint('x')")     # body not indented
except IndentationError as e:
    print("IndentationError:", e.msg)`, note: 'Python finds a misspelled name only when that line <i>runs</i>. It finds syntax and indentation errors before any line runs.' },
      { label: 'Which Python?', code: `import sys, platform
print(sys.version_info[:3])
print(platform.python_implementation())
print(sys.version_info >= (3, 12))`, note: 'In the browser this is Pyodide: CPython compiled to WebAssembly.' }
    ]
  },
  gotchas: [
    { trap: 'Looking for <code>main</code>: top-level code also runs on import', code: `# utils.py
def helper(): ...
print("loading utils")     # runs every time someone imports utils
start_server()             # oops: importing this module starts a server`, why: 'Importing a module executes it top to bottom, once per process. Every top-level statement runs as a side effect of <code>import</code>.', fix: 'Keep the top level to definitions and constants. Put “run me” code inside <code>def main()</code>. Call it under <code>if __name__ == "__main__":</code>.' },
    { trap: 'An indentation slip changes logic without any error', code: `for order in orders:
    if order.paid:
        ship(order)
    notify(order)      # meant to be inside the if: now runs for every order`, why: 'Indentation <i>is</i> the block structure. No braces exist to contradict it. The program stays valid and does something different.', fix: '<ul><li>Use an editor that shows indentation guides.</li><li>Auto-format with Black or Ruff format.</li><li>Check indentation in code review diffs, not only the text.</li></ul>' },
    { trap: 'Mixing tabs and spaces', why: 'Python 3 raises <code>TabError</code> when tabs and spaces are mixed so that the meaning depends on the tab width. Code copied from the web is a common source.', fix: 'Set the editor to insert 4 spaces when you press Tab in <code>.py</code> files. A formatter fixes existing files.' },
    { trap: '<code>python</code> is not always Python 3', code: `$ python --version     # may be missing, or an old 2.7 on legacy systems
$ python3 --version    # explicit
$ py -3.12 --version   # Windows launcher`, lang: 'bash', why: 'Operating systems map the <code>python</code> command differently. Inside an activated virtual environment (venv, a per-project Python with its own packages), <code>python</code> is the venv’s interpreter.', fix: 'Outside a venv, type <code>python3</code> (or <code>py</code> on Windows). For project work, always use a virtual environment.' },
    { trap: 'Bare expressions print in the REPL but not in a script', code: `# script.py
total = 2 + 3
total            # prints 5 in the REPL, nothing in a script`, why: 'Only the REPL echoes expression values. A script computes them and throws them away.', fix: 'Use <code>print(total)</code>. For debugging, <code>print(f"{total=}")</code> (3.8+) prints <code>total=5</code>.' },
    { trap: 'Naming your file after a library module', code: `# random.py   <- your file
import random
random.randint(1, 6)   # AttributeError: module 'random' has no attribute 'randint'`, why: 'Python puts the script’s directory first on <code>sys.path</code>, the list of places it searches for modules. So <code>import random</code> loads <i>your</i> file instead of the standard library module.', fix: 'Don’t name scripts <code>random.py</code>, <code>json.py</code>, <code>email.py</code>, <code>test.py</code> and so on. Rename the file and delete any stale <code>__pycache__</code> folder.' }
  ],
  scenarios: [
    { title: 'A cron job sends every email twice', symptom: 'After a refactor, the nightly report job sends each email twice. The job runs <code>python3 send_report.py</code> once.', diagnose: `# New module report_tasks.py contains: from send_report import build
# Debug line added at the top of send_report.py:
print("loading", __name__)
# Output of one job run:
#   loading __main__
#   loading send_report`, cause: '<code>send_report.py</code> called <code>send_all()</code> at the top level. Running it as a script executed it once, as <code>__main__</code>. The import in <code>report_tasks</code> loaded the same file a second time, under the name <code>send_report</code>. That second load ran the top-level call again.', fix: 'Move the side effect under a main guard. Importing the file then sends nothing.', fixCode: `def send_all():
    ...

if __name__ == "__main__":
    send_all()` },
    { title: 'Discounts applied to everyone', symptom: 'A promotional discount shows up on every order, not only orders with a promo code. Nothing raises an exception, and the happy-path tests pass.', diagnose: `# git blame shows a merge that re-indented this block.
# The apply_discount(order) call moved one level left,
# out of the if.`, cause: 'Indentation is the block structure. A merge tool resolved whitespace changes and dedented one line. The result was still valid Python.', fix: '<ul><li>Restore the indentation.</li><li>Add a test for orders without a promo code.</li><li>Run a formatter and a linter in continuous integration (CI), so whitespace-only changes show up in review.</li></ul>', fixCode: `for order in orders:
    if order.promo_code:
        apply_discount(order)   # inside the if again
    total += order.amount` },
    { title: '“ModuleNotFoundError” only on the server', symptom: 'A script works on a laptop but fails in the container with <code>ModuleNotFoundError: No module named \'requests\'</code>.', diagnose: `$ which python3
$ python3 -c "import sys; print(sys.executable)"
# Laptop: the interpreter inside the activated .venv
# Container: the system python3`, cause: 'Each interpreter and each virtual environment has its own installed packages. The container used the system <code>python3</code>, which never had <code>requests</code> installed.', fix: 'Create a venv in the image and install dependencies into it. Or install with the same interpreter that runs the code: <code>python3 -m pip install …</code>.', fixCode: `python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python app.py`, lang: 'bash' }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this script print?', code: `print("a", "b", sep="-")
print("c", end="")
print("d")`, options: ['a b<br>c<br>d', 'a-b<br>cd', 'a-b<br>c d', 'ab-<br>cd'], answer: 1, run: true, expect: 'a-b\ncd', explain: '<code>sep</code> replaces the default single space between arguments. <code>end=""</code> replaces the default newline, so the next <code>print</code> continues on the same line.' },
    { kind: 'predict', q: 'What does this script print?', code: `def greet():
    print("hi")

print("start")
greet()`, options: ['hi<br>start', 'start<br>hi', 'start', 'hi<br>start<br>hi'], answer: 1, run: true, expect: 'start\nhi', explain: 'Running <code>def</code> only creates the function object. Its body runs when <code>greet()</code> is called, after <code>start</code> is printed.' },
    { kind: 'predict', q: 'What does this print?', code: `x = 2
if x > 5:
    print("big")
print("small")
print("end")`, options: ['big<br>end', 'small<br>end', 'end', 'big<br>small<br>end'], answer: 1, run: true, expect: 'small\nend', explain: 'Only <code>print("big")</code> is indented under the <code>if</code>. <code>print("small")</code> starts at column 0, so it runs whatever <code>x</code> is.' },
    { kind: 'predict', q: 'Run as <code>python3 main.py</code>. What does it print?', code: `print(__name__)`, options: ['main', 'main.py', '__main__', 'None'], answer: 2, run: true, expect: '__main__', explain: 'The file you run directly becomes the module <code>__main__</code>. If another file imported it, <code>__name__</code> would be <code>"main"</code>.' },
    { kind: 'predict', q: 'What does this print?', code: `print(1, 2)
print("1" + "2")
print(1 + 2)`, options: ['1 2<br>12<br>3', '12<br>12<br>3', '1 2<br>3<br>3', '(1, 2)<br>12<br>3'], answer: 0, run: true, expect: '1 2\n12\n3', explain: '<code>print</code> separates its two arguments with a space. <code>+</code> concatenates strings and adds ints.' },
    { kind: 'predict', q: 'What does this print?', code: `"""This string is not assigned to anything."""
x = 1  # x = 2
print(x)  # print(99)`, options: ['1', '2', '99', 'This string is not assigned to anything.<br>1'], answer: 0, run: true, expect: '1', explain: 'Everything after <code>#</code> is a comment. Python evaluates the lone string and discards it. A script echoes nothing.' },
    { kind: 'concept', q: 'What happens when you run this file?', code: `print("one")
if True:
print("two")`, options: ['Prints one, then two', 'Prints one, then raises IndentationError', 'Raises IndentationError before printing anything', 'Prints one and two, with a warning'], answer: 2, explain: 'Python compiles the whole file before running it. A missing indented block is a syntax-level error: <code>IndentationError: expected an indented block after \'if\' statement</code>. So not even the first line runs. A <code>NameError</code>, by contrast, appears only when its line executes.' },
    { kind: 'concept', q: 'You have a Java background. Which statement about running Python is true?', options: ['Every .py file needs a function called main', 'python3 file.py first writes a .class-like file, then you run it separately', 'Top-level statements in the file run in order when the file is executed or first imported', 'Indentation is only a style convention, like in Java'], answer: 2, explain: 'Python executes a module top to bottom when you run it or first import it. CPython does compile to bytecode, and caches it in <code>__pycache__</code> for imported modules. That happens automatically. Indentation is part of the grammar.' }
  ],
  interview: [
    { q: 'How does running a Python program differ from running a Java program?', a: '<p>In Java, <code>javac</code> compiles to <code>.class</code> files. The JVM then loads a class and calls <code>main</code>. In Python, <code>python3 app.py</code> compiles the source to bytecode in memory. It then executes the module top to bottom. No entry function or class is required.</p>', fu: 'Where does CPython cache bytecode? (In <code>__pycache__/*.pyc</code> for imported modules, not for the main script.)', lvl: 'core' },
    { q: 'What does <code>if __name__ == "__main__":</code> do and why use it?', a: '<p>Every module has a <code>__name__</code>. It is <code>"__main__"</code> for the file being run, and the module’s import name otherwise. The guard runs code only when you execute the file directly. Tests and other modules can then import the same file without side effects.</p>', lvl: 'core' },
    { q: 'Why is indentation significant in Python?', a: '<p>Python uses indentation instead of braces to mark blocks. A line ending in <code>:</code> must be followed by an indented block. The block ends when the indentation returns to the outer level. Indentation is part of the grammar, so a wrong indent has one of two results:</p><ul><li>the file fails to compile with <code>IndentationError</code>, or</li><li>the line silently moves into a different block.</li></ul>', fu: 'What is <code>pass</code> for? (It fills an empty block, since a block cannot be blank.)', lvl: 'core' },
    { q: 'What is the REPL and how does its output differ from a script?', a: '<p>The interactive prompt evaluates each input. It echoes the <code>repr()</code> of any expression result except <code>None</code>. A script prints only what you pass to <code>print</code>. That is why <code>"hi"</code> shows <code>\'hi\'</code> with quotes in the REPL, while <code>print("hi")</code> shows <code>hi</code>.</p>', lvl: 'core' },
    { q: 'What does <code>print</code> return, and what are <code>sep</code> and <code>end</code>?', a: '<p><code>print</code> returns <code>None</code>. Its keyword arguments:</p><ul><li><code>sep</code> (default <code>" "</code>) goes between arguments.</li><li><code>end</code> (default <code>"\\n"</code>) goes after the last one.</li><li><code>file=</code> redirects output, for example to <code>sys.stderr</code>.</li><li><code>flush=True</code> forces the write immediately.</li></ul>', lvl: 'core' },
    { q: 'How do you write comments and documentation in Python?', a: '<p><code>#</code> starts a comment that runs to the end of the line. Python has no block comment syntax. A string literal as the first statement of a module, function or class is its <b>docstring</b>. Python keeps it at run time in <code>__doc__</code>, and <code>help()</code> displays it. Think of Javadoc that your code can read.</p>', lvl: 'core' },
    { q: 'How do you make sure a script runs on the right Python version and packages?', a: '<ul><li>Create a virtual environment per project with <code>python3 -m venv .venv</code>, then activate it.</li><li>Install with <code>python -m pip</code> so pip matches the interpreter.</li><li>Pin the version, for example <code>requires-python = ">=3.12"</code> in <code>pyproject.toml</code>. Check <code>sys.version_info</code> in code if needed.</li></ul>', lvl: 'core' },
    { q: 'Is Python compiled or interpreted?', a: '<p>Both, loosely. CPython compiles source to bytecode. A virtual machine then interprets that bytecode. By default there is no ahead-of-time compilation to native code. CPython 3.13 added an experimental just-in-time (JIT) compiler that is off by default. It is still experimental in 3.15, so normal CPython does not run like the JVM with its JIT.</p>', lvl: 'deep' },
    { q: 'What changed in Python 3.13, 3.14 and 3.15?', a: '<ul><li><b>3.13</b> (October 2024): the new color REPL, an experimental free-threaded build without the Global Interpreter Lock (GIL, PEP 703), and an experimental JIT.</li><li><b>3.14</b> (October 2025): <ul><li>Annotations are evaluated lazily (PEP 649/749), so most quoted forward references are no longer needed.</li><li>Template strings, <code>t"…"</code> (PEP 750).</li><li>The free-threaded build is officially supported (PEP 779), still as a separate build.</li><li><code>concurrent.interpreters</code> and <code>InterpreterPoolExecutor</code> (PEP 734).</li><li><code>compression.zstd</code> (PEP 784).</li><li><code>except A, B:</code> without parentheses (PEP 758).</li><li>A <code>SyntaxWarning</code> for <code>return</code> in <code>finally</code> (PEP 765).</li><li>On Linux the default multiprocessing start method is <code>forkserver</code>.</li></ul></li><li><b>3.15</b> (October 2026): <ul><li>UTF-8 mode is on by default (PEP 686), so <code>open()</code> without <code>encoding=</code> uses UTF-8 on every OS.</li><li>Explicit lazy imports: <code>lazy import json</code> (PEP 810).</li><li>Unpacking in comprehensions: <code>[*xs for xs in lists]</code> (PEP 798).</li><li>A <code>profiling</code> package with a sampling profiler (PEP 799).</li><li>The JIT is faster but still experimental.</li></ul></li></ul><p>The pages in this track run on 3.12+ and say so when a newer version behaves differently. For the full tour with migration traps, see <a href="python-versions.html">Python 3.9 → 3.15 tour</a>.</p>', lvl: 'deep' },
    { q: 'When are errors detected: before running, or while running?', a: '<p>Python finds syntax errors, including indentation errors, when it compiles the file, before any line runs. It finds almost everything else only when that line executes: misspelled names, wrong types, missing attributes. So a branch your tests never run can hide a simple typo. Linters (Ruff, Pyflakes) and type checkers (mypy, pyright) catch many of these before run time.</p>', lvl: 'deep' },
    { q: 'Why can naming your script <code>json.py</code> break your program?', a: '<p>When you run a script, Python puts its directory first on <code>sys.path</code>. <code>import json</code> then finds your file before the standard library module, hiding it (shadowing). Rename the file and remove any stale <code>__pycache__</code>.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Hello world: Java vs Python', lang: 'python', code: `# hello.py  (run: python3 hello.py)
def main() -> None:
    name = "Ada"
    print(f"Hello, {name}!")


if __name__ == "__main__":
    main()`, note: 'The Java version is in the next tab. Python needs no class, no <code>static</code>, no semicolons and no build step.' },
    { title: 'The Java you already know', lang: 'java', code: `// Hello.java  (run: java Hello.java, JDK 11+ single-file launch)
public class Hello {
    public static void main(String[] args) {
        String name = "Ada";
        System.out.println("Hello, " + name + "!");
    }
}`, note: 'In Java, braces mark blocks. In Python, indentation does.' },
    { title: 'A small real CLI script', lang: 'python', code: `#!/usr/bin/env python3
"""Count lines in the files given on the command line."""
import sys
from pathlib import Path


def count_lines(path: Path) -> int:
    with path.open(encoding="utf-8") as f:
        return sum(1 for _ in f)


def main(argv: list[str]) -> int:
    if not argv:
        print("usage: count.py FILE...", file=sys.stderr)
        return 2
    for name in argv:
        print(f"{count_lines(Path(name)):>8}  {name}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))`, note: 'On Unix, the first line (the shebang) lets you run <code>./count.py</code> after <code>chmod +x</code>. <code>sys.exit(main(...))</code> passes the exit status to the shell.' }
  ]
});
