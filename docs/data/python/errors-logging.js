IA.register({
  track: 'python',
  slug: 'errors-logging',
  title: 'Exceptions & logging',
  tagline: 'Every exception carries its history. <code>raise … from e</code> records the cause in <code>__cause__</code>. Raising one exception while handling another records the first in <code>__context__</code>. Since 3.11, several exceptions can travel together in an <code>ExceptionGroup</code>, caught with <code>except*</code>. A log call creates a <b>record</b> that flows logger → handlers → formatter, then up the dotted logger tree. Know both pipelines, and incidents become readable.',
  tldr: {
    problem: 'Typical failures:<ul><li>errors that vanish (<code>except Exception: pass</code>);</li><li>log lines without tracebacks;</li><li>the real cause hidden under “During handling of the above exception…”;</li><li>retry logic that stopped matching after a move to <code>TaskGroup</code>;</li><li>duplicate log lines;</li><li>library logs that disappear after a config change.</li></ul>',
    model: '<b>Exceptions:</b> all exceptions form one class hierarchy rooted at <code>BaseException</code>. An <code>except</code> clause matches by <code>isinstance</code>. Chaining links exceptions into a list, and the traceback prints it oldest first. <b>Logging:</b> <code>logger.info()</code> first checks the logger’s effective level. It then builds a <code>LogRecord</code> and hands it to this logger’s handlers. With <code>propagate=True</code>, every ancestor’s handlers get it too. Each handler has its own level and one formatter.',
    hook: '“Why do I get every log line twice?” Your <code>app</code> logger has a handler, the root logger has one too, and records propagate upwards. During propagation, Python does not check the ancestor logger’s <i>level</i>. It checks only the levels of its handlers.',
    facts: [
      { v: 'from e / from None', l: '<code>raise X from e</code> sets <code>X.__cause__</code> (the “direct cause”). <code>from None</code> hides the implicit <code>__context__</code> in the traceback' },
      { v: '3.11', l: 'added <code>ExceptionGroup</code> and <code>except*</code> (PEP 654), plus <code>add_note()</code> (PEP 678). It also added <code>asyncio.TaskGroup</code>, which raises groups' },
      { v: 'WARNING', l: 'the root logger’s default level. With no handlers configured, the “last resort” handler prints WARNING and above to stderr' }
    ]
  },
  intro: {
    what: 'When something goes wrong, Python <b>raises an exception</b>: an object that describes the error. It travels up through the calling functions until a <code>try/except</code> catches it. If nothing catches it, the program prints a <b>traceback</b> and stops. (For <code>try</code>/<code>except</code>/<code>finally</code> basics, see <a href="exceptions-basics.html">Errors & exceptions</a>.) <b>Logging</b> is how a running program reports what it is doing. You call <code>logger.info(...)</code>, and configuration decides where messages go (console, file, a log service) and in what format.',
    analogy: { icon: '📮', title: 'Incident reports and the mail room', text: 'An exception is an incident report passed up the management chain until someone handles it. If a manager writes a new report, they staple the old one behind it (“caused by”). A log record is a letter dropped in your department’s outbox. The mail room (handlers) of your department, and of every parent department, may each copy and file it in their own format.' },
    steps: [
      { t: 'Catch what you can handle', d: 'Name the specific exception. Let the rest propagate to the caller.', code: 'try:\n    cfg = json.loads(text)\nexcept json.JSONDecodeError as e:\n    raise ConfigError("config.json is not valid JSON") from e' },
      { t: 'Clean up with finally (or with)', d: '<code>finally</code> runs whether or not an exception happened.', code: 'conn = pool.get()\ntry:\n    conn.execute(sql)\nfinally:\n    pool.put(conn)' },
      { t: 'Get a logger per module', d: 'Logger names follow the module path, so loggers form a tree.', code: 'import logging\nlog = logging.getLogger(__name__)     # e.g. "app.orders"\n\nlog.info("order %s paid", order_id)  # args formatted lazily' },
      { t: 'Log exceptions with their traceback', d: 'Inside <code>except</code>, <code>log.exception</code> logs at ERROR level and attaches the traceback.', code: 'try:\n    charge(order)\nexcept PaymentError:\n    log.exception("charge failed for order %s", order.id)\n    raise' },
      { t: 'Configure once, at startup', d: 'Only the application entry point configures handlers and formats. Libraries only create loggers.', code: 'logging.basicConfig(level=logging.INFO,\n    format="%(asctime)s %(levelname)s %(name)s %(message)s")' }
    ],
    terms: [
      ['traceback', 'The printed call stack of an exception. The oldest call comes first, and the line that raised comes last.'],
      ['exception chaining', 'Linking a new exception to the one that caused it. <code>__cause__</code> holds an explicit link, <code>__context__</code> an implicit one.'],
      ['ExceptionGroup', 'One exception that carries several others, for example from parallel tasks. You handle it with <code>except*</code>.'],
      ['logger', 'A named source of log records, in a dotted hierarchy. <code>app.orders</code> is a child of <code>app</code>, which is a child of root.'],
      ['handler', 'Sends records somewhere: <code>StreamHandler</code> (console), <code>FileHandler</code>, <code>QueueHandler</code> and others.'],
      ['formatter', 'Turns a record into text, using a format string or JSON (for structured logs).']
    ]
  },
  visual: {
    title: 'Exception chains and ExceptionGroup splitting',
    caption: '<b>Chaining:</b> pick how <code>ConfigError</code> is raised (<code>from e</code>, no <code>from</code>, <code>from None</code>), then press Play. Watch the links form, and see the traceback that results. <b>except*:</b> a group of four errors passes through two <code>except*</code> clauses. Each clause takes its matching subgroup, and Python re-raises what is left.'
  },
  extras: [
    { id: 'errors-logging-flow', title: 'A log record’s journey', label: 'Logging flow', caption: 'Pick a log call and the <code>propagate</code> setting of the <code>app</code> logger, then press <b>Play</b> or <b>Step</b>. Follow the record through level checks, handlers and formatters, and see what reaches stdout.' }
  ],
  playground: {
    kind: 'python',
    presets: [
      { label: 'Chaining: cause vs context', code: `import sys, traceback

class ConfigError(Exception):
    pass

def load(style):
    try:
        {}["db_url"]                       # KeyError
    except KeyError as e:
        if style == "from e":
            raise ConfigError("db_url missing") from e
        if style == "from None":
            raise ConfigError("db_url missing") from None
        raise ConfigError("db_url missing")  # implicit chaining

for style in ["from e", "implicit", "from None"]:
    try:
        load(style)
    except ConfigError as err:
        print(f"=== {style}: cause={err.__cause__!r} context={err.__context__!r} "
              f"suppress={err.__suppress_context__}")
        traceback.print_exception(err, file=sys.stdout, limit=1)`, note: 'Compare the joining sentence: “direct cause” vs “During handling of the above exception”. With <code>from None</code>, the KeyError is still stored in <code>__context__</code>. It is only hidden from the printed traceback.' },
      { label: 'ExceptionGroup + except*', code: `def validate(rows):
    errors = []
    for i, row in enumerate(rows):
        try:
            if "id" not in row:
                raise KeyError("id")
            if not isinstance(row["qty"], int):
                raise TypeError(f"qty must be int, got {type(row['qty']).__name__}")
            if row["qty"] <= 0:
                raise ValueError("qty must be positive")
        except Exception as e:
            e.add_note(f"row {i}: {row}")          # 3.11+: extra context, shown in tracebacks
            errors.append(e)
    if errors:
        raise ExceptionGroup(f"{len(errors)} rows invalid", errors)

rows = [{"id": 1, "qty": 2}, {"qty": 1}, {"id": 3, "qty": -1}, {"id": 4, "qty": "2"}, {"id": 5, "qty": 0}]
try:
    validate(rows)
except* ValueError as eg:
    print("ValueErrors:", [(str(e), e.__notes__[0]) for e in eg.exceptions])
except* KeyError as eg:
    print("KeyErrors  :", len(eg.exceptions))
except* TypeError as eg:
    print("TypeErrors :", [str(e) for e in eg.exceptions])

eg = ExceptionGroup("batch", [ValueError(1), KeyError(2), ValueError(3)])
match, rest = eg.split(ValueError)
print("split ->", match.exceptions, "| rest:", rest.exceptions)`, note: 'Each <code>except*</code> clause runs at most once, with a group of all matching exceptions. Several clauses can run for one group.' },
      { label: 'Logger tree & propagation', code: `import logging, sys

def show(tag):
    return logging.Formatter(f"[{tag}] %(name)s %(levelname)s %(message)s")

root = logging.getLogger()
h_root = logging.StreamHandler(sys.stdout); h_root.setFormatter(show("root handler"))
root.addHandler(h_root)                      # root level stays WARNING

app = logging.getLogger("app")
app.setLevel(logging.INFO)
h_app = logging.StreamHandler(sys.stdout); h_app.setFormatter(show("app handler"))
app.addHandler(h_app)

orders = logging.getLogger("app.orders")     # no level, no handlers
print("effective level of app.orders:", logging.getLevelName(orders.getEffectiveLevel()))

orders.debug("dropped: below INFO")
orders.info("paid")          # app handler AND root handler: root's WARNING level is not checked
logging.getLogger("urllib3").info("dropped: urllib3 inherits root's WARNING")

app.propagate = False
orders.info("paid again")    # now only the app handler`, note: 'Propagation passes the record straight to ancestor <b>handlers</b>. It skips the ancestor loggers’ levels and filters.' },
      { label: 'Structured JSON logs', code: `import contextvars, json, logging, sys, uuid

request_id = contextvars.ContextVar("request_id", default="-")

class RequestIdFilter(logging.Filter):
    def filter(self, record):
        record.request_id = request_id.get()     # stamp every record
        return True

class JsonFormatter(logging.Formatter):
    RESERVED = set(vars(logging.makeLogRecord({})))
    def format(self, record):
        doc = {"ts": self.formatTime(record, "%Y-%m-%dT%H:%M:%S"), "level": record.levelname,
               "logger": record.name, "msg": record.getMessage(), "request_id": record.request_id}
        doc |= {k: v for k, v in vars(record).items() if k not in self.RESERVED and k not in doc}
        if record.exc_info:
            doc["exc"] = self.formatException(record.exc_info).splitlines()[-1]
        return json.dumps(doc, default=str)

h = logging.StreamHandler(sys.stdout)
h.setFormatter(JsonFormatter()); h.addFilter(RequestIdFilter())
log = logging.getLogger("app.orders"); log.addHandler(h); log.setLevel(logging.INFO); log.propagate = False

request_id.set(uuid.uuid4().hex[:8])            # a middleware would do this per request
log.info("order paid", extra={"order_id": 42, "amount_cents": 1999})
try:
    1 / 0
except ZeroDivisionError:
    log.exception("pricing failed", extra={"order_id": 42})`, note: 'One JSON object per line, with fields a log platform can index. <code>contextvars</code> values follow asyncio tasks, the way MDC values follow a thread in SLF4J.' },
      { label: 'What does except catch?', code: `import asyncio

def classify(exc):
    try:
        raise exc
    except Exception:
        return "caught by except Exception"
    except BaseException:
        return "only BaseException"

for e in [ValueError(), KeyError("k"), TimeoutError(), KeyboardInterrupt(),
          SystemExit(0), asyncio.CancelledError(), ExceptionGroup("g", [ValueError()])]:
    print(f"{type(e).__name__:18} {classify(e):28} mro: {[c.__name__ for c in type(e).__mro__[1:-1]]}")`, note: 'KeyboardInterrupt, SystemExit and <code>asyncio.CancelledError</code> (since 3.8) skip <code>except Exception</code> on purpose. That keeps Ctrl-C, <code>sys.exit()</code> and task cancellation working.' },
      { label: 'Lazy log formatting', code: `import logging

class Expensive:
    calls = 0
    def __str__(self):
        Expensive.calls += 1
        return "<big object dump>"

log = logging.getLogger("perf")
log.setLevel(logging.INFO)
obj = Expensive()

for _ in range(1000):
    log.debug("state: %s", obj)          # level check first: never formatted
print("%-style calls to __str__:", Expensive.calls)

for _ in range(1000):
    log.debug(f"state: {obj}")           # f-string is built before the call
print("f-string calls to __str__:", Expensive.calls)` }
    ]
  },
  gotchas: [
    { trap: 'Logging the exception without its traceback', code: `except Exception as e:
    log.error(f"failed: {e}")      # for KeyError('customer_id') prints: failed: 'customer_id'`, why: '<code>str(e)</code> is often useless: for a <code>KeyError</code> it prints only the key. And the traceback, which says <i>where</i> the error happened, is lost.', fix: '<ul><li>Inside <code>except</code>, use <code>log.exception("charge failed")</code>, which logs at ERROR with the traceback.</li><li>Or use <code>log.warning(..., exc_info=True)</code> for a lower level.</li><li>Add context as structured fields, not by gluing strings together.</li></ul>' },
    { trap: '<code>except Exception: pass</code> (or a bare <code>except:</code>)', code: `try:
    sync_inventory()
except:          # also swallows KeyboardInterrupt and SystemExit
    pass`, why: 'Silently swallowed errors turn bugs into wrong data. A bare <code>except:</code> catches <code>BaseException</code>. So it also breaks Ctrl-C, <code>sys.exit()</code>, and the cleanup of generators and tasks.', fix: '<ul><li>Catch the narrowest exception you can actually handle.</li><li>If you must catch broadly at a boundary (a worker loop, a request handler), log with the traceback. Then re-raise, or at least count it.</li><li>The Ruff linter rules <code>E722</code>, <code>BLE001</code> and <code>S110</code> flag these patterns.</li></ul>' },
    { trap: '<code>except Exception</code> around a TaskGroup', code: `try:
    async with asyncio.TaskGroup() as tg:
        tg.create_task(fetch(a)); tg.create_task(fetch(b))
except TimeoutError:          # never matches: TaskGroup raises ExceptionGroup
    retry()`, why: '<code>TaskGroup</code> wraps task failures in an <code>ExceptionGroup</code>, even when only one task failed. A plain <code>except TimeoutError</code> doesn’t match a group, so the group propagates.', fix: 'Use <code>except* TimeoutError as eg:</code>. It matches any group that contains a TimeoutError, and also a bare TimeoutError. Inspect <code>eg.exceptions</code> for the individual errors.' },
    { trap: 'Duplicate log lines', code: `logging.basicConfig(level=logging.INFO)          # handler on root
log = logging.getLogger("app")
log.addHandler(logging.StreamHandler())          # and one on "app"
log.info("hi")                                   # printed twice`, why: 'Records propagate to every ancestor’s handlers. A handler on both <code>app</code> and root means two copies, and twice the log ingestion bill. A “setup logger” function called on every import adds yet another handler each time.', fix: '<ul><li>Attach handlers in one place at startup, usually only on the root logger.</li><li>Library and module code calls <code>getLogger(__name__)</code> and nothing else.</li><li>If a subtree must log elsewhere, give it its own handlers and set <code>propagate = False</code>.</li></ul>' },
    { trap: '<code>dictConfig</code> silences existing loggers', code: `# settings.py imported first: its modules already called getLogger(__name__)
logging.config.dictConfig({"version": 1, "handlers": {...}, "root": {...}})
# sqlalchemy and app.* loggers created earlier are now disabled`, why: '<code>disable_existing_loggers</code> defaults to <b>True</b> in <code>dictConfig</code> and <code>fileConfig</code>. So every non-root logger that already exists, and is not named in the config, is disabled.', fix: 'Always set <code>"disable_existing_loggers": False</code>. Configure logging as early as possible in the entry point.' },
    { trap: 'f-strings and work in disabled log calls', code: `log.debug(f"payload={json.dumps(payload)}")    # serialised even when DEBUG is off
log.debug("payload=%s", payload)               # formatted only if emitted`, why: 'Python evaluates arguments before the call. The level check happens inside the call, too late to skip an f-string or a <code>json.dumps</code>. In a hot path, that wastes real CPU time.', fix: 'Use %-style arguments. Or guard expensive work with <code>if log.isEnabledFor(logging.DEBUG):</code>. Ruff’s rule <code>G004</code> flags f-strings in logging calls.' },
    { trap: '<code>return</code> in <code>finally</code> swallows the exception', code: `def save():
    try:
        write()                 # raises
    finally:
        return "ok"             # the exception is discarded`, why: 'A <code>return</code>, <code>break</code> or <code>continue</code> in <code>finally</code> discards the in-flight exception, so the caller sees success. Python 3.14 emits a <code>SyntaxWarning</code> for this (PEP 765).', fix: 'Keep <code>finally</code> for cleanup only. Put the return after the <code>try</code> statement.' }
  ],
  scenarios: [
    { title: 'On-call sees only <code>ERROR failed: \'customer_id\'</code>',
      symptom: 'A batch job failed every night. The only log line was <code>ERROR failed: \'customer_id\'</code>. It had no stack trace and no record id. Nothing said which of 40 steps broke.',
      diagnose: `try:
    run_step(step, record)
except Exception as e:
    log.error(f"failed: {e}")          # str(KeyError('customer_id')) == "'customer_id'"`,
      cause: 'The handler logged <code>str(e)</code>, which for a <code>KeyError</code> is only the missing key. It dropped both the traceback and the context (step, record).',
      fix: 'Log with the traceback and structured context. When you translate the exception, keep the chain with <code>from e</code>.',
      fixCode: `try:
    run_step(step, record)
except Exception as e:
    e.add_note(f"step={step.name} record_id={record.id}")          # 3.11+
    log.exception("step failed", extra={"step": step.name, "record_id": record.id})
    raise StepFailed(step.name) from e` },
    { title: 'Retries stopped working after “modernizing” to TaskGroup',
      symptom: 'An agent called three tools concurrently. The team switched from <code>asyncio.gather</code> to <code>asyncio.TaskGroup</code>. After that, transient tool timeouts failed whole requests instead of being retried.',
      diagnose: `try:
    async with asyncio.TaskGroup() as tg:
        for t in tools:
            tg.create_task(t.call(query))
except TimeoutError:              # matched with gather(); never matches now
    return await retry_slow_tools()
# traceback: ExceptionGroup: unhandled errors in a TaskGroup (1 sub-exception)`,
      cause: '<code>gather</code> re-raised the first exception as-is. <code>TaskGroup</code> cancels the remaining tasks and raises an <code>ExceptionGroup</code> that contains every failure. So the plain <code>except TimeoutError</code> never matched.',
      fix: 'Handle groups with <code>except*</code>. Decide explicitly what happens when timeouts and other errors arrive together.',
      fixCode: `try:
    async with asyncio.TaskGroup() as tg:
        tasks = {t.name: tg.create_task(t.call(query)) for t in tools}
except* TimeoutError as eg:
    log.warning("tool timeouts: %d", len(eg.exceptions))
    return await retry_slow_tools()
except* ToolError as eg:
    raise AgentError("tool failed") from eg` },
    { title: 'Every log line appears twice, and the log bill doubled',
      symptom: 'After the service moved to a shared logging setup, each event appeared twice in Datadog: once as JSON and once as plain text.',
      diagnose: `import logging
for name in ["", "app", "uvicorn", "uvicorn.access"]:
    lg = logging.getLogger(name)
    print(repr(name), lg.level, lg.propagate, lg.handlers)
# ''    30 True  [<StreamHandler <stderr> (NOTSET)>]       <- added by basicConfig in a library
# 'app' 20 True  [<StreamHandler <stdout> (INFO)>]         <- our JSON handler`,
      lang: 'python',
      cause: 'The <code>app</code> logger had a JSON handler and propagated to root. On root, an imported library had called <code>basicConfig()</code>, which added a plain-text handler. Both handlers emitted every record.',
      fix: 'Configure logging once at the entry point with <code>dictConfig</code>:<ul><li>handlers only on root;</li><li><code>disable_existing_loggers: False</code>;</li><li>the uvicorn loggers pointed at the same handler.</li></ul>Libraries must never call <code>basicConfig</code>.',
      fixCode: `LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"json": {"()": "app.logjson.JsonFormatter"}},
    "handlers": {"stdout": {"class": "logging.StreamHandler", "stream": "ext://sys.stdout", "formatter": "json"}},
    "root": {"level": "INFO", "handlers": ["stdout"]},
    "loggers": {
        "uvicorn.access": {"level": "WARNING"},
        "sqlalchemy.engine": {"level": "WARNING"},
    },
}
logging.config.dictConfig(LOGGING)` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print?', code: `try:
    try:
        1 / 0
    except ZeroDivisionError as e:
        raise ValueError("bad input") from e
except ValueError as v:
    print(type(v.__cause__).__name__, type(v.__context__).__name__, v.__suppress_context__)`, options: ['ZeroDivisionError NoneType False', 'ZeroDivisionError ZeroDivisionError True', 'NoneType ZeroDivisionError False', 'ZeroDivisionError ZeroDivisionError False'], answer: 1, run: true, expect: 'ZeroDivisionError ZeroDivisionError True', explain: '<code>raise … from e</code> sets <code>__cause__</code> and sets <code>__suppress_context__ = True</code>. The raise happens inside an <code>except</code> block, so Python also sets <code>__context__</code> automatically. The traceback shows the cause (“direct cause of the following exception”), not the context.' },
    { kind: 'predict', q: 'What does this print?', code: `try:
    try:
        {}["k"]
    except KeyError:
        raise LookupError("missing setting") from None
except LookupError as e:
    print(e.__cause__, type(e.__context__).__name__, e.__suppress_context__)`, options: ['None NoneType True', 'None KeyError True', 'None KeyError False', 'KeyError KeyError True'], answer: 1, run: true, expect: 'None KeyError True', explain: '<code>from None</code> sets <code>__cause__ = None</code> and <code>__suppress_context__ = True</code>. The original KeyError is <b>still stored</b> in <code>__context__</code>, where debuggers can see it. It is only left out of the printed traceback.' },
    { kind: 'predict', q: 'What does this print?', code: `def f():
    raise ExceptionGroup("batch", [ValueError(1), TypeError(2), ValueError(3)])

try:
    f()
except* ValueError as eg:
    print("V", [e.args[0] for e in eg.exceptions])
except* TypeError as eg:
    print("T", len(eg.exceptions))`, options: ['V [1]<br>V [3]<br>T 1', 'V [1, 3]<br>T 1', 'V [1, 3]', 'V [1, 3, 2]'], answer: 1, run: true, expect: 'V [1, 3]\nT 1', explain: 'Each <code>except*</code> clause runs <b>at most once</b>. It receives a subgroup with all the exceptions it matches. Unlike <code>except</code>, several clauses can run for one raise. Here both handlers run.' },
    { kind: 'predict', q: 'What does this print?', code: `try:
    try:
        raise ExceptionGroup("g", [ValueError("a"), KeyError("b")])
    except* ValueError:
        print("handled V")
except ExceptionGroup as rest:
    print("left:", [type(e).__name__ for e in rest.exceptions], rest.message)`, options: ["handled V<br>left: ['KeyError'] g", "handled V<br>left: ['ValueError', 'KeyError'] g", "handled V", "left: ['KeyError'] g"], answer: 0, run: true, expect: "handled V\nleft: ['KeyError'] g", explain: 'Python re-raises whatever no <code>except*</code> clause matched, at the end of the <code>try</code> statement. The leftovers travel as a group with the same message. The outer handler sees only the KeyError.' },
    { kind: 'predict', q: 'Which exceptions does <code>except Exception</code> catch?', code: `import asyncio

def classify(exc):
    try:
        raise exc
    except Exception:
        return "Exception"
    except BaseException:
        return "BaseException only"

for e in (ValueError(), KeyboardInterrupt(), asyncio.CancelledError(), SystemExit(0)):
    print(type(e).__name__, "->", classify(e))`, options: ['All four: Exception', 'ValueError → Exception; the other three → BaseException only', 'ValueError and CancelledError → Exception; the others → BaseException only', 'ValueError and SystemExit → Exception'], answer: 1, run: true, expect: 'ValueError -> Exception\nKeyboardInterrupt -> BaseException only\nCancelledError -> BaseException only\nSystemExit -> BaseException only', explain: 'KeyboardInterrupt, SystemExit and <code>asyncio.CancelledError</code> (since 3.8) derive directly from <code>BaseException</code>. So broad <code>except Exception</code> handlers don’t break Ctrl-C, <code>sys.exit()</code> or task cancellation. If you catch CancelledError yourself, re-raise it.' },
    { kind: 'predict', q: 'Root has a handler; only <code>app</code> sets a level. What is printed?', code: `import logging, sys

root = logging.getLogger()
h = logging.StreamHandler(sys.stdout)
h.setFormatter(logging.Formatter("%(name)s:%(levelname)s:%(message)s"))
root.addHandler(h)             # root's level stays WARNING

log = logging.getLogger("app")
log.setLevel(logging.INFO)
log.info("hello")
logging.getLogger("other").info("ignored?")`, options: ['Nothing: root is WARNING', 'app:INFO:hello', 'app:INFO:hello<br>other:INFO:ignored?', 'INFO:app:hello'], answer: 1, run: true, expect: 'app:INFO:hello', explain: 'The level of <code>app</code> (INFO) lets the record through. Propagation then hands it to root’s <b>handler</b>, and root’s <i>level</i> is not consulted. <code>other</code> has no level, so its effective level is root’s WARNING. Its INFO call is dropped before a record is even created.' },
    { kind: 'bug', q: 'A helper is called from two modules. What is printed?', code: `import logging, sys

def get_logger():
    log = logging.getLogger("svc")
    h = logging.StreamHandler(sys.stdout)
    h.setFormatter(logging.Formatter("%(message)s"))
    log.addHandler(h)
    log.setLevel(logging.INFO)
    return log

get_logger().info("one")
get_logger().info("two")`, options: ['one<br>two', 'one<br>two<br>two', 'one<br>one<br>two<br>two', 'two'], answer: 1, run: true, expect: 'one\ntwo\ntwo', explain: '<code>getLogger("svc")</code> always returns the <b>same</b> logger object, so each call adds another handler. After the second call there are two handlers, and every record prints twice. Configure handlers once, at startup.' },
    { kind: 'predict', q: 'What does this print?', code: `def save():
    try:
        raise RuntimeError("disk full")
    finally:
        return "saved"

print(save())`, options: ['RuntimeError: disk full', 'saved', 'saved, then RuntimeError', 'None'], answer: 1, run: true, expect: 'saved', explain: 'A <code>return</code> in <code>finally</code> discards the in-flight exception. The caller thinks the save worked. Python 3.14 warns about this (PEP 765), and linters already flag it.' }
  ],
  interview: [
    { q: 'Explain <code>__cause__</code>, <code>__context__</code> and <code>__suppress_context__</code>.', a: '<ul><li>When an exception is raised while another is being handled, Python stores the handled one in the new exception’s <code>__context__</code> automatically. The traceback says “During handling of the above exception, another exception occurred”.</li><li><code>raise X from Y</code> sets <code>__cause__ = Y</code> and <code>__suppress_context__ = True</code>. The traceback says “The above exception was the direct cause”.</li><li><code>raise X from None</code> hides the context in the output but keeps it stored.</li></ul><p>Use <code>from e</code> when translating exceptions across layers, so the root cause survives.</p>', lvl: 'core' },
    { q: 'How should a service design its exceptions?', a: '<ul><li>Use a small hierarchy per domain, such as <code>class OrdersError(Exception)</code>. Give specific subclasses (<code>OrderNotFound</code>, <code>PaymentDeclined</code>) structured attributes, not only message strings.</li><li>Translate third-party exceptions at the boundary: <code>raise PaymentDeclined(code) from stripe_err</code>. Callers then don’t depend on vendor types.</li><li>Map them to HTTP status codes in one place, such as a FastAPI exception handler.</li><li>Don’t subclass <code>BaseException</code>, and don’t use exceptions for normal control flow across layers.</li></ul>', lvl: 'core' },
    { q: 'What problem do <code>ExceptionGroup</code> and <code>except*</code> solve?', a: '<p>Concurrent or batch work can fail in several ways at once. Before 3.11 you could raise only one exception, so the others were lost (<code>gather</code> reports only the first). An <code>ExceptionGroup</code> carries all of them, possibly nested. <code>except* T</code> splits the group:</p><ul><li>the clause runs once, with the subgroup of matching exceptions;</li><li>other clauses handle other types;</li><li>Python re-raises the unhandled leftovers.</li></ul><p><code>asyncio.TaskGroup</code> and <code>anyio</code> task groups raise groups. You can’t mix <code>except</code> and <code>except*</code> in one <code>try</code>. <code>return</code>, <code>break</code> and <code>continue</code> inside an <code>except*</code> block are a <code>SyntaxError</code>.</p>', lvl: 'deep' },
    { q: 'How do checked exceptions in Java compare with Python?', a: '<p>Python has no checked exceptions: nothing forces callers to handle or declare them. Document what a function raises, for example in a <code>Raises:</code> docstring section. Rely on tests and a deliberate domain hierarchy. The upside: no wrapping only to satisfy the compiler. The risk: you forget a failure mode. So catch at boundaries (request handler, worker loop, CLI main), where you can log and translate.</p>', lvl: 'core' },
    { q: 'Walk through what happens when you call <code>log.info("x %s", v)</code>.', a: '<ol><li><code>isEnabledFor(INFO)</code> compares with the logger’s <b>effective</b> level: its own, or the first ancestor’s that is set. If INFO is disabled, the call returns immediately and nothing is formatted.</li><li>Python makes a <code>LogRecord</code>. It holds name, level, msg, args, pathname, lineno, thread, taskName (3.12+), exc_info and any <code>extra</code> fields.</li><li>It applies this logger’s filters.</li><li>For each handler of this logger, it checks the handler’s level and filters. Then the handler formats the record with its formatter and calls <code>emit</code>.</li><li>If <code>propagate</code> is true, step 4 repeats for the parent’s handlers, up to root. The parents’ levels are not checked.</li><li>If no handler was found anywhere, <code>logging.lastResort</code> prints WARNING and above to stderr.</li></ol>', lvl: 'deep' },
    { q: 'Where should logging be configured, and how?', a: '<p>Configure it only in the application entry point (the <code>main</code>, the ASGI app factory, the CLI), once, before other modules log. Use <code>logging.config.dictConfig</code> with:</p><ul><li><code>disable_existing_loggers: False</code>;</li><li>handlers on root;</li><li>per-library level overrides (<code>sqlalchemy.engine</code>, <code>httpx</code>, <code>uvicorn.access</code>).</li></ul><p>Libraries only call <code>logging.getLogger(__name__)</code>. They may add a <code>NullHandler</code> to their top-level logger.</p>', lvl: 'core' },
    { q: 'What are structured logs and how do you produce them in Python?', a: '<p>Structured logs have one machine-parseable event per line, usually JSON, with stable keys. Typical keys are timestamp, level, logger and message, plus fields such as <code>order_id</code> or <code>request_id</code>. Platforms index the fields, so you can query instead of grepping. In standard-library logging you need three parts:</p><ul><li>a JSON <code>Formatter</code>;</li><li>data passed through <code>extra={...}</code>;</li><li>a <code>Filter</code> that stamps context from <code>contextvars</code>.</li></ul><p>Libraries such as structlog or python-json-logger package this up. Keep messages constant (“order paid”) and put variables in fields.</p>', lvl: 'core' },
    { q: 'How do you add a request ID to every log line in an async service?', a: '<p>Set a <code>contextvars.ContextVar</code> in middleware at the start of each request. Take the value from an incoming <code>X-Request-ID</code> or trace header, or generate a new UUID. A logging <code>Filter</code> on the handler copies it onto each record. Each asyncio task gets its own copy of the context, so concurrent requests don’t mix. A thread-local would mix them, because one thread runs many requests under asyncio. With OpenTelemetry, use the trace and span IDs from the current span instead.</p>', lvl: 'deep' },
    { q: 'How do you keep logging from slowing down a hot path or an event loop?', a: '<ul><li>Use lazy %-style arguments, set sensible levels, and avoid expensive <code>extra</code> values.</li><li>Handlers that do network I/O (HTTP, syslog over TCP) can block. On an event loop, that stalls every request.</li><li>Put a <code>QueueHandler</code> on the logger, and run the real handlers in a <code>QueueListener</code> thread.</li><li>In containers, log to stdout and let the platform ship the logs.</li></ul>', lvl: 'deep' },
    { q: '<code>raise</code> vs <code>raise e</code> vs <code>raise NewError() from e</code>?', a: '<ul><li>A bare <code>raise</code> inside <code>except</code> re-raises the current exception unchanged.</li><li><code>raise e</code> re-raises the same object. Its traceback gains the current line but otherwise keeps its history.</li><li><code>raise NewError(...) from e</code> creates a new exception that names <code>e</code> as its cause. It is the right choice for translating between layers.</li></ul><p>To add context without changing the type, use <code>e.add_note(...)</code> (3.11+) and a bare <code>raise</code>.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Logging setup (JSON + request id)', lang: 'python', code: `# app/logsetup.py: call configure() once, at the very start of main / the app factory
import contextvars
import json
import logging
import logging.config

request_id: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")

class ContextFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id.get()
        return True

_RESERVED = set(vars(logging.makeLogRecord({}))) | {"message", "asctime"}

class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        doc = {
            "ts": self.formatTime(record),
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
        }
        doc.update({k: v for k, v in vars(record).items() if k not in _RESERVED})
        if record.exc_info:
            doc["exc_info"] = self.formatException(record.exc_info)
        return json.dumps(doc, default=str)

def configure(level: str = "INFO") -> None:
    logging.config.dictConfig({
        "version": 1,
        "disable_existing_loggers": False,
        "filters": {"ctx": {"()": ContextFilter}},
        "formatters": {"json": {"()": JsonFormatter}},
        "handlers": {"stdout": {"class": "logging.StreamHandler", "stream": "ext://sys.stdout",
                                "formatter": "json", "filters": ["ctx"]}},
        "root": {"level": level, "handlers": ["stdout"]},
        "loggers": {"uvicorn.access": {"level": "WARNING"}, "httpx": {"level": "WARNING"}},
    })

# FastAPI middleware:
# @app.middleware("http")
# async def add_request_id(request, call_next):
#     token = request_id.set(request.headers.get("x-request-id") or uuid.uuid4().hex)
#     try:
#         return await call_next(request)
#     finally:
#         request_id.reset(token)` },
    { title: 'Domain errors at the boundary', lang: 'python', code: `import logging
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

log = logging.getLogger(__name__)

class OrdersError(Exception):
    status = 500
    code = "internal"

class OrderNotFound(OrdersError):
    status, code = 404, "order_not_found"
    def __init__(self, order_id: int):
        super().__init__(f"order {order_id} not found")
        self.order_id = order_id

class PaymentDeclined(OrdersError):
    status, code = 402, "payment_declined"

def charge(order, psp):
    try:
        return psp.charge(order.total_cents, order.card_token)
    except psp.CardError as e:                       # vendor type stays at the edge
        raise PaymentDeclined(str(e)) from e

def install_handlers(app: FastAPI) -> None:
    @app.exception_handler(OrdersError)
    async def orders_error(request: Request, exc: OrdersError) -> JSONResponse:
        if exc.status >= 500:
            log.error("unhandled domain error", exc_info=exc)
        return JSONResponse({"type": exc.code, "detail": str(exc)}, status_code=exc.status)` },
    { title: 'except* with TaskGroup', lang: 'python', code: `import asyncio
import logging

log = logging.getLogger(__name__)

async def call_tools(query: str, tools) -> dict[str, str]:
    results: dict[str, str] = {}
    try:
        async with asyncio.TaskGroup() as tg:
            tasks = {t.name: tg.create_task(t.call(query)) for t in tools}
    except* TimeoutError as eg:
        log.warning("%d tool(s) timed out", len(eg.exceptions))
        for exc in eg.exceptions:
            log.warning("timeout detail: %s", getattr(exc, "__notes__", []))
        raise ToolsUnavailable("retry later") from eg
    except* ValueError as eg:
        raise BadToolOutput(eg.exceptions[0]) from eg
    for name, task in tasks.items():
        results[name] = task.result()
    return results` },
    { title: 'Java comparison', lang: 'java', code: `// Java                                         // Python
try { load(); }                                 // try:
catch (IOException e) {                         //     load()
  throw new ConfigException("bad", e);          // except OSError as e:
}                                               //     raise ConfigError("bad") from e
// e.getCause()                                 // err.__cause__  (and implicit __context__)
// e.addSuppressed(other)                       // ExceptionGroup / e.add_note(...)
// checked exceptions: compiler-enforced        // none: document & test failure modes
// catch (Exception e) also catches             // except Exception does NOT catch
//   InterruptedException (checked)              //   KeyboardInterrupt, SystemExit, CancelledError

// SLF4J + Logback                              // logging
Logger log = LoggerFactory.getLogger(X.class);  // log = logging.getLogger(__name__)
log.info("order {} paid", id);                  // log.info("order %s paid", id)
log.error("charge failed", e);                  // log.exception("charge failed")
MDC.put("requestId", rid);                      // contextvars + logging.Filter
// logback.xml appenders / encoders             // dictConfig handlers / formatters
// additivity="false"                           // logger.propagate = False`, note: 'Logback’s additivity and Python’s propagation are the same idea. By default an event goes to the appenders (handlers) of every ancestor.' }
  ]
});
