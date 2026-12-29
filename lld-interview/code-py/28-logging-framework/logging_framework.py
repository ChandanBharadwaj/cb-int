"""Design a logging framework: a small Logback / Log4j 2 style library, built by hand.

Mirrors code/28-logging-framework/LoggingFramework.java and page 28 (Design a logging framework).
Python's own `logging` module already has this design (Logger, Handler, Formatter, Filter, propagate,
QueueHandler + QueueListener); this file builds it from scratch so each part can be seen and tested.
- Level               TRACE < DEBUG < INFO < WARN < ERROR (OFF turns a logger off).
- Log                 what application code sees (a typing.Protocol). NopLog is the null object.
- Logger              one named logger in a tree by dots: "com.shop.orders" is a child of "com.shop".
                      No level of its own: it uses its nearest ancestor's (the effective level). An event
                      goes to this logger's appenders, then its parent's, up to the root, unless a logger
                      on the way has additivity switched off (Python's logging calls it `propagate`).
- LogManager          the registry (factory) of loggers by name, with one root.
- LogEvent            one immutable record: time, level, logger, thread, formatted message, MDC copy, error.
- Appender            an output. AbstractAppender is a template method: started? -> filters -> layout ->
                      write under the appender's own lock. ListAppender, StreamAppender, FileAppender,
                      RollingFileAppender (by size).
- Layout              strategy: PatternLayout or JsonLayout (one line each).
- AsyncAppender       a bounded queue.Queue and one worker thread. When full: BLOCK, DROP_NEWEST or
                      DROP_LOW_LEVELS. stop() flushes.
- MDC                 per-context values (request id) copied into each event, kept in a contextvars.ContextVar.
                      In Python 3.13 a new thread or a pool task does not see the caller's values unless the
                      task is wrapped (MDC.wrap uses contextvars.copy_context()).
- LogConfig           a builder for levels, additivity and appenders.
What differs from Java: no `synchronized`, so each appender holds a threading.Lock; the GIL does not make
"write the start of a line, write the end" one step (brokenLinesWithoutLock shows it with a Barrier).
"""
from __future__ import annotations

import contextvars
import enum
import json
import os
import queue
import re
import shutil
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from types import MappingProxyType
from typing import Callable, Mapping, Protocol


class Level(enum.IntEnum):
    TRACE = 0
    DEBUG = 1
    INFO = 2
    WARN = 3
    ERROR = 4
    OFF = 5


@dataclass(frozen=True)
class LogEvent:
    time_ms: int
    level: Level
    logger: str
    thread: str
    message: str
    mdc: Mapping[str, str]
    error: BaseException | None = None


def format_message(pattern: str, args: tuple) -> tuple[str, BaseException | None]:
    """'{}' placeholders, filled only after the level check. A last exception with no {} left is the error."""
    error = args[-1] if args and isinstance(args[-1], BaseException) else None
    out, start, used = [], 0, 0
    while used < len(args):
        at = pattern.find("{}", start)
        if at < 0:
            break
        out.append(pattern[start:at])
        try:
            out.append(str(args[used]))              # str() runs only here
        except Exception:
            out.append("[FAILED str()]")             # a broken __str__ must not break the caller
        used += 1
        start = at + 2
    out.append(pattern[start:])
    if error is not None and used == len(args):
        error = None                                 # the exception filled a {}: it is an argument
    return "".join(out), error


class Log(Protocol):
    """The facade application code depends on."""
    name: str

    def is_enabled(self, level: Level) -> bool: ...
    def log(self, level: Level, fmt: str, *args) -> None: ...


class NopLog:
    """Null object: safe to call, does nothing."""
    name = "NOP"

    def is_enabled(self, level: Level) -> bool:
        return False

    def log(self, level: Level, fmt, *args) -> None:
        pass

    def info(self, fmt, *args) -> None:
        pass

    def error(self, fmt, *args) -> None:
        pass


NOP = NopLog()


class MDC:
    _values: contextvars.ContextVar[Mapping[str, str]] = contextvars.ContextVar("mdc", default=MappingProxyType({}))

    @classmethod
    def put(cls, key: str, value: str) -> None:
        if key is None or value is None:
            raise ValueError("MDC key and value must not be None")
        cls._values.set(MappingProxyType({**cls._values.get(), key: value}))   # copy on write: copies are free

    @classmethod
    def get(cls, key: str) -> str | None:
        return cls._values.get().get(key)

    @classmethod
    def remove(cls, key: str) -> None:
        d = dict(cls._values.get())
        d.pop(key, None)
        cls._values.set(MappingProxyType(d))

    @classmethod
    def clear(cls) -> None:
        cls._values.set(MappingProxyType({}))

    @classmethod
    def copy(cls) -> Mapping[str, str]:
        return cls._values.get()                     # immutable already: safe to hand to another thread

    @classmethod
    def scoped(cls, key: str, value: str):
        """with MDC.scoped("request_id", rid): ...  removes the key even when the code raises."""
        class _Scope:
            def __enter__(self):
                MDC.put(key, value)

            def __exit__(self, *exc):
                MDC.remove(key)
        return _Scope()

    @staticmethod
    def wrap(task: Callable[[], object]) -> Callable[[], object]:
        """Captures the caller's context now; the task runs in a copy of it, on any thread."""
        ctx = contextvars.copy_context()
        return lambda: ctx.run(task)


Filter = Callable[[LogEvent], bool]


def threshold(min_level: Level) -> Filter:
    return lambda e: e.level >= min_level


class Layout(Protocol):
    def format(self, e: LogEvent) -> str: ...


class PatternLayout:
    """%d %level %logger %thread %msg %X{key} %ex, compiled once into small functions."""
    TOKEN = re.compile(r"%(d|level|logger|thread|msg|ex|X\{([^}]+)\})")

    def __init__(self, pattern: str):
        self._parts: list[Callable[[LogEvent], str]] = []
        start = 0
        for m in self.TOKEN.finditer(pattern):
            text = pattern[start:m.start()]
            if text:
                self._parts.append(lambda e, t=text: t)
            tok, key = m.group(1), m.group(2)
            self._parts.append({
                "d": lambda e: time.strftime("%H:%M:%S", time.gmtime(e.time_ms / 1000)) + f".{e.time_ms % 1000:03d}",
                "level": lambda e: f"{e.level.name:<5}",
                "logger": lambda e: e.logger,
                "thread": lambda e: e.thread,
                "msg": lambda e: e.message,
                "ex": lambda e: "" if e.error is None else f" {type(e.error).__name__}: {e.error}",
            }.get(tok, lambda e, k=key: e.mdc.get(k, "-")))
            start = m.end()
        if pattern[start:]:
            self._parts.append(lambda e, t=pattern[start:]: t)

    def format(self, e: LogEvent) -> str:
        return "".join(p(e) for p in self._parts) + "\n"


class JsonLayout:
    """One JSON object per line, so a log shipper can parse each line on its own."""

    def format(self, e: LogEvent) -> str:
        d = {"ts": e.time_ms, "level": e.level.name, "logger": e.logger, "thread": e.thread, "msg": e.message}
        d.update(sorted(e.mdc.items()))
        if e.error is not None:
            d["error"] = f"{type(e.error).__name__}: {e.error}"
        return json.dumps(d, ensure_ascii=False) + "\n"


class Appender(Protocol):
    name: str

    def append(self, e: LogEvent) -> None: ...
    def start(self) -> None: ...
    def stop(self) -> None: ...
    def is_started(self) -> bool: ...


class AbstractAppender:
    """Template method: the fixed steps live here; a subclass writes only _write(line)."""

    def __init__(self, name: str, layout: Layout):
        self.name = name
        self._layout = layout
        self._filters: list[Filter] = []
        self._lock = threading.Lock()                # one lock per appender
        self._started = False
        self.written = 0
        self.failed = 0

    def add_filter(self, f: Filter) -> AbstractAppender:
        self._filters.append(f)
        return self

    def append(self, e: LogEvent) -> None:
        if not self._started:
            return
        if not all(f(e) for f in self._filters):     # 1. any "no" stops it here
            return
        line = self._layout.format(e)                # 2. format outside the lock
        with self._lock:                             # 3. one whole line at a time
            try:
                self._write(line)
                self.written += 1
            except Exception:                        # logging never raises into the app
                self.failed += 1

    def _write(self, line: str) -> None:
        raise NotImplementedError

    def _open(self) -> None:
        pass

    def _close(self) -> None:
        pass

    def is_started(self) -> bool:
        return self._started

    def start(self) -> None:
        with self._lock:
            self._open()
            self._started = True

    def stop(self) -> None:
        with self._lock:
            self._started = False
            self._close()


class ListAppender(AbstractAppender):
    def __init__(self, name: str, layout: Layout):
        super().__init__(name, layout)
        self.lines: list[str] = []

    def _write(self, line: str) -> None:
        self.lines.append(line)


class FileAppender(AbstractAppender):
    def __init__(self, name: str, layout: Layout, path: str):
        super().__init__(name, layout)
        self.path = path
        self._f = None
        self.size = 0

    def _open(self) -> None:
        self._f = open(self.path, "a", encoding="utf-8")
        self.size = os.path.getsize(self.path)

    def _write(self, line: str) -> None:
        self._f.write(line)
        self._f.flush()                              # immediate flush: a crash loses at most this line
        self.size += len(line.encode("utf-8"))

    def _close(self) -> None:
        if self._f:
            self._f.close()


def backup(path: str, i: int) -> str:
    base = path[:-4] if path.endswith(".log") else path
    return f"{base}.{i}.log"


class RollingFileAppender(FileAppender):
    """Rolls over by size: app.log -> app.1.log -> app.2.log ...; the oldest beyond max_files is deleted."""

    def __init__(self, name: str, layout: Layout, path: str, max_bytes: int, max_files: int):
        super().__init__(name, layout, path)
        if max_bytes < 1 or max_files < 1:
            raise ValueError("max_bytes and max_files must be positive")
        self.max_bytes, self.max_files, self.rollovers = max_bytes, max_files, 0

    def _write(self, line: str) -> None:
        n = len(line.encode("utf-8"))
        if self.size > 0 and self.size + n > self.max_bytes:   # never split a line across two files
            self._rollover()
        super()._write(line)

    def _rollover(self) -> None:                     # runs under the appender's lock
        self._f.close()
        if os.path.exists(backup(self.path, self.max_files - 1)):
            os.remove(backup(self.path, self.max_files - 1))
        for i in range(self.max_files - 2, 0, -1):
            if os.path.exists(backup(self.path, i)):
                os.replace(backup(self.path, i), backup(self.path, i + 1))
        if self.max_files > 1:
            os.replace(self.path, backup(self.path, 1))
        else:
            os.remove(self.path)
        self.rollovers += 1
        self._open()


class WhenFull(enum.Enum):
    BLOCK = "block"
    DROP_NEWEST = "drop newest"
    DROP_LOW_LEVELS = "drop low levels"


_STOP = LogEvent(0, Level.OFF, "", "", "", MappingProxyType({}))   # poison pill


class AsyncAppender:
    def __init__(self, name: str, target: Appender, capacity: int, policy: WhenFull, max_flush_s: float = 5.0):
        self.name = name
        self._target = target
        self._q: queue.Queue[LogEvent] = queue.Queue(maxsize=capacity)
        self._capacity = capacity
        self._policy = policy
        self._low_room = max(1, capacity // 5)       # Logback's default: a fifth of the queue
        self._max_flush_s = max_flush_s
        self._worker = threading.Thread(target=self._drain, name=f"async-{name}", daemon=True)
        self._started = False
        self._count = threading.Lock()
        self.dropped = 0
        self.waits = 0

    def _inc(self, attr: str) -> None:
        with self._count:
            setattr(self, attr, getattr(self, attr) + 1)

    def append(self, e: LogEvent) -> None:
        if not self._started:
            return
        if self._policy is WhenFull.BLOCK:
            self._put(e)
        elif self._policy is WhenFull.DROP_NEWEST:
            try:
                self._q.put_nowait(e)
            except queue.Full:
                self._inc("dropped")
        elif e.level >= Level.WARN:
            self._put(e)                             # WARN and ERROR are never dropped: they wait
        elif self._capacity - self._q.qsize() < self._low_room:
            self._inc("dropped")
        else:
            try:
                self._q.put_nowait(e)
            except queue.Full:
                self._inc("dropped")

    def _put(self, e: LogEvent) -> None:
        try:
            self._q.put_nowait(e)
        except queue.Full:
            self._inc("waits")                       # the caller's thread now waits for the disk
            self._q.put(e)

    def _drain(self) -> None:
        while True:
            e = self._q.get()
            if e is _STOP:
                return
            self._target.append(e)

    def queued(self) -> int:
        return self._q.qsize()

    def is_started(self) -> bool:
        return self._started

    def start(self) -> None:
        if not self._target.is_started():
            self._target.start()
        self._started = True
        self._worker.start()

    def stop(self) -> None:
        """Flush: everything already queued is written (up to max_flush_s), then the target is stopped."""
        if not self._started:
            return
        self._started = False
        self._q.put(_STOP)
        self._worker.join(self._max_flush_s)
        if not self._worker.is_alive():
            while True:                              # a late put after the STOP
                try:
                    e = self._q.get_nowait()
                except queue.Empty:
                    break
                if e is not _STOP:
                    self._target.append(e)
        self._target.stop()


class Logger:
    def __init__(self, name: str, parent: Logger | None, manager: LogManager):
        self.name, self.parent, self._manager = name, parent, manager
        self.level: Level | None = None              # None: inherit from the parent
        self.additive = True
        self._appenders: tuple[Appender, ...] = ()   # replaced, never changed in place: safe to read without a lock

    def set_level(self, level: Level | None) -> None:
        if level is None and self.parent is None:
            raise ValueError("the root logger must have a level")
        self.level = level

    def add_appender(self, a: Appender) -> None:
        self._appenders = self._appenders + (a,)

    def appenders(self) -> tuple[Appender, ...]:
        return self._appenders

    def effective_level(self) -> Level:
        node: Logger | None = self
        while node is not None:
            if node.level is not None:
                return node.level
            node = node.parent
        raise RuntimeError("root has no level")

    def is_enabled(self, level: Level) -> bool:
        return level != Level.OFF and level >= self.effective_level()

    def log(self, level: Level, fmt: str, *args) -> None:
        if not self.is_enabled(level):               # the cheap check first: nothing formatted yet
            return
        text, error = format_message(fmt, args)
        self._call(LogEvent(self._manager.now(), level, self.name, threading.current_thread().name, text, MDC.copy(), error))

    def log_lazy(self, level: Level, supplier: Callable[[], str]) -> None:
        if not self.is_enabled(level):               # the supplier never runs for a disabled level
            return
        self._call(LogEvent(self._manager.now(), level, self.name, threading.current_thread().name, supplier(), MDC.copy()))

    def trace(self, fmt: str, *args) -> None:
        self.log(Level.TRACE, fmt, *args)

    def debug(self, fmt: str, *args) -> None:
        self.log(Level.DEBUG, fmt, *args)

    def info(self, fmt: str, *args) -> None:
        self.log(Level.INFO, fmt, *args)

    def warn(self, fmt: str, *args) -> None:
        self.log(Level.WARN, fmt, *args)

    def error(self, fmt: str, *args) -> None:
        self.log(Level.ERROR, fmt, *args)

    def _call(self, e: LogEvent) -> None:
        """Up the tree: my appenders, then my parent's, ... until a logger with additivity off."""
        node: Logger | None = self
        while node is not None:
            for a in node._appenders:
                a.append(e)
            if not node.additive:
                break
            node = node.parent


class LogManager:
    """The registry of loggers by name: one Logger object per name, parents created on the way."""

    def __init__(self, clock: Callable[[], int] = lambda: time.time_ns() // 1_000_000):
        self._clock = clock
        self._lock = threading.Lock()
        self.root = Logger("ROOT", None, self)
        self.root.set_level(Level.INFO)
        self._loggers: dict[str, Logger] = {"ROOT": self.root}

    def now(self) -> int:
        return self._clock()

    def get_logger(self, name: str) -> Logger:
        if not name or name == "ROOT":
            return self.root
        found = self._loggers.get(name)
        if found is not None:
            return found
        with self._lock:                             # look up, else create, as one step
            return self._create(name)

    def _create(self, name: str) -> Logger:
        found = self._loggers.get(name)
        if found is not None:
            return found
        dot = name.rfind(".")
        parent = self.root if dot < 0 else self._create(name[:dot])
        made = Logger(name, parent, self)
        self._loggers[name] = made
        return made

    def set_level(self, name: str, level: Level | None) -> None:
        """The runtime admin call: "set com.shop.orders to DEBUG" (None clears it back to inherited)."""
        self.get_logger(name).set_level(level)

    def shutdown(self) -> None:
        seen: set[int] = set()
        for lg in list(self._loggers.values()):
            for a in lg.appenders():
                if id(a) not in seen:
                    seen.add(id(a))
                    a.stop()


@dataclass
class LogConfig:
    """Builder: chain calls, then apply_to(manager)."""
    levels: dict[str, Level | None] = field(default_factory=lambda: {"ROOT": Level.INFO})
    additivity: dict[str, bool] = field(default_factory=dict)
    attachments: list[tuple[str, Appender]] = field(default_factory=list)

    def level(self, logger: str, level: Level | None) -> LogConfig:
        self.levels[logger] = level
        return self

    def additive(self, logger: str, on: bool) -> LogConfig:
        self.additivity[logger] = on
        return self

    def appender(self, logger: str, a: Appender) -> LogConfig:
        self.attachments.append((logger, a))
        return self

    def apply_to(self, m: LogManager) -> None:
        for n, lv in self.levels.items():
            m.set_level(n, lv)
        for n, on in self.additivity.items():
            m.get_logger(n).additive = on
        for n, a in self.attachments:
            if not a.is_started():
                a.start()
            m.get_logger(n).add_appender(a)


FAKE_TIME = 1_700_000_000_000


def test_manager() -> LogManager:
    return LogManager(lambda: FAKE_TIME)


# ---------- 1. the tree: effective level, additivity, two layouts, filters ----------
def hierarchy() -> None:
    m = test_manager()
    orders, shop, root = m.get_logger("com.shop.orders"), m.get_logger("com.shop"), m.root
    assert orders.parent is shop and shop.parent is m.get_logger("com") and m.get_logger("com").parent is root
    assert m.get_logger("com.shop.orders") is orders
    assert orders.effective_level() == Level.INFO
    m.set_level("com.shop", Level.DEBUG)
    assert orders.effective_level() == Level.DEBUG and orders.level is None
    m.set_level("com.shop.orders", Level.WARN)
    assert orders.effective_level() == Level.WARN and shop.effective_level() == Level.DEBUG
    m.set_level("com.shop.orders", None)
    assert orders.effective_level() == Level.DEBUG
    try:
        m.set_level("ROOT", None)
        raise AssertionError("root must keep a level")
    except ValueError:
        pass

    console = ListAppender("console", PatternLayout("%level %logger - %msg"))
    js = ListAppender("json", JsonLayout())
    audit = ListAppender("audit", PatternLayout("AUDIT %msg"))
    errors = ListAppender("errors", PatternLayout("%level %msg"))
    errors.add_filter(threshold(Level.WARN))
    console.add_filter(lambda e: "password" not in e.message)
    (LogConfig().level("ROOT", Level.INFO).level("com.shop", Level.DEBUG)
     .appender("ROOT", console).appender("ROOT", errors).appender("com.shop", js)
     .appender("com.shop.audit", audit).additive("com.shop.audit", False)
     .apply_to(m))

    orders.info("order {} paid, {} items", 42, 3)
    orders.debug("cart {}", "c-7")
    m.get_logger("com.shop.audit").info("refund {} approved", 42)
    m.get_logger("org.db").debug("pool size {}", 10)
    m.get_logger("org.db").warn("slow query {} ms", 900)
    orders.info("user typed password hunter2")

    assert console.lines == ["INFO  com.shop.orders - order 42 paid, 3 items\n",
                             "DEBUG com.shop.orders - cart c-7\n",
                             "WARN  org.db - slow query 900 ms\n"], console.lines
    assert len(js.lines) == 3 and json.loads(js.lines[0])["msg"] == "order 42 paid, 3 items"
    assert "password" in js.lines[2]
    assert audit.lines == ["AUDIT refund 42 approved\n"]
    assert errors.lines == ["WARN  slow query 900 ms\n"]
    print("tree: com.shop.orders inherits INFO -> DEBUG -> own WARN -> DEBUG again; additivity off keeps audit "
          "lines out of console and JSON; threshold and lambda filters per appender: OK")
    print("  console: " + console.lines[0].strip() + "\n  json:    " + js.lines[0].strip())


# ---------- 2. parameterised messages ----------
def lazy_messages() -> None:
    m = test_manager()
    out = ListAppender("out", PatternLayout("%msg%ex"))
    LogConfig().appender("ROOT", out).apply_to(m)
    log = m.get_logger("app")
    calls = {"str": 0, "supplier": 0}

    class Expensive:
        def __str__(self):
            calls["str"] += 1
            return "big"

    def supplier():
        calls["supplier"] += 1
        return "built"

    big = Expensive()
    log.debug("state {}", big)
    log.log_lazy(Level.DEBUG, supplier)
    assert calls == {"str": 0, "supplier": 0} and out.lines == []
    log.info("state {}", big)
    assert calls["str"] == 1 and out.lines == ["state big\n"]
    log.error("payment {} failed", 7, RuntimeError("boom"))
    assert out.lines[1] == "payment 7 failed RuntimeError: boom\n", out.lines
    log.info("braces {} {} stay", 1)
    assert out.lines[2] == "braces 1 {} stay\n"

    class Bad:
        def __str__(self) -> str:
            raise ValueError("bad")

    log.info("order {}", Bad())
    assert out.lines[3] == "order [FAILED str()]\n"        # logging never throws into the app
    NOP.error("nothing {}", big)
    assert calls["str"] == 1 and not NOP.is_enabled(Level.ERROR)
    print("lazy: disabled debug never calls __str__ or the supplier; exception as last argument; NopLog: OK")


# ---------- 3. MDC across threads ----------
def mdc() -> None:
    m = test_manager()
    out = ListAppender("out", PatternLayout("%X{request_id} %msg"))
    LogConfig().appender("ROOT", out).apply_to(m)
    log = m.get_logger("web")
    with MDC.scoped("request_id", "r-1"):
        log.info("start")
    log.info("after")
    assert out.lines == ["r-1 start\n", "- after\n"], out.lines

    pool = ThreadPoolExecutor(max_workers=1)
    MDC.put("request_id", "r-2")
    pool.submit(lambda: log.info("plain task")).result()
    pool.submit(MDC.wrap(lambda: log.info("wrapped task"))).result()
    pool.submit(lambda: MDC.put("request_id", "r-leak")).result()
    pool.submit(lambda: log.info("next task")).result()
    MDC.clear()
    pool.shutdown()
    assert out.lines[2:5] == ["- plain task\n", "r-2 wrapped task\n", "r-leak next task\n"], out.lines
    print("mdc: the with block removes the key; a pool task sees nothing, a wrapped task sees r-2, "
          "and a forgotten put leaks into the next task: OK")


# ---------- 4. rotation by size ----------
def rotation() -> None:
    d = tempfile.mkdtemp()
    path = os.path.join(d, "app.log")
    m = test_manager()
    roll = RollingFileAppender("roll", PatternLayout("%msg"), path, 200, 3)
    LogConfig().appender("ROOT", roll).apply_to(m)
    log = m.get_logger("app")
    for i in range(40):
        log.info("line {} {}", f"{i:03d}", "x" * 20)
    roll.stop()
    b1, b2, b3 = backup(path, 1), backup(path, 2), backup(path, 3)
    assert os.path.exists(path) and os.path.exists(b1) and os.path.exists(b2) and not os.path.exists(b3)
    kept: list[str] = []
    for p in (b2, b1, path):
        assert os.path.getsize(p) <= 200
        with open(p, encoding="utf-8") as f:
            kept += f.read().splitlines()
    for i, line in enumerate(kept):
        assert line == f"line {40 - len(kept) + i:03d} " + "x" * 20, kept
    print(f"rotation: 40 lines of 30 bytes, 200-byte files, keep 3: {roll.rollovers} rollovers, newest "
          f"{len(kept)} lines kept whole and in order: OK")
    shutil.rmtree(d)


# ---------- 5. threads ----------
LINE = re.compile(r"INFO  \[(t\d)\] load - seq=(\d+) (p{60})")


def check_lines(lines: list[str], threads: int, each: int) -> None:
    assert len(lines) == threads * each, f"expected {threads * each} lines, got {len(lines)}"
    nxt: dict[str, int] = {}
    for line in lines:
        mt = LINE.fullmatch(line)
        assert mt, "broken line: " + line
        seq, want = int(mt.group(2)), nxt.get(mt.group(1), 0)
        assert seq == want, f"{mt.group(1)} expected seq {want} got {seq}"
        nxt[mt.group(1)] = seq + 1
    assert len(nxt) == threads and all(v == each for v in nxt.values())


def hammer(log: Logger, threads: int, each: int) -> None:
    go = threading.Barrier(threads)

    def work():
        go.wait()
        for i in range(each):
            log.info("seq={} {}", i, "p" * 60)
    ts = [threading.Thread(target=work, name=f"t{t}") for t in range(threads)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()


def broken_lines_without_lock() -> None:
    parts: list[str] = []
    between = threading.Barrier(2)

    def writer():
        parts.append(f"[{threading.current_thread().name}] order paid")   # write 1: the start of the line
        between.wait()
        parts.append(" ok\n")                                              # write 2: the end of the line
    a, b = threading.Thread(target=writer, name="A"), threading.Thread(target=writer, name="B")
    a.start(); b.start(); a.join(); b.join()
    first = "".join(parts).split("\n")[0]
    assert not re.fullmatch(r"\[[AB]\] order paid ok", first), parts


def threads() -> None:
    broken_lines_without_lock()
    d = tempfile.mkdtemp()
    path = os.path.join(d, "app.log")
    m = test_manager()
    fa = FileAppender("file", PatternLayout("%level [%thread] %logger - %msg"), path)
    LogConfig().appender("ROOT", fa).apply_to(m)
    hammer(m.get_logger("load"), 8, 1000)
    fa.stop()
    with open(path, encoding="utf-8") as f:
        check_lines(f.read().splitlines(), 8, 1000)
    print("threads, sync file: two writes per line without a lock break lines (forced with a barrier); "
          "8 threads x 1000 lines through one FileAppender: 8000 whole lines, per-thread order kept: OK")

    m2 = test_manager()
    sink = ListAppender("sink", PatternLayout("%level [%thread] %logger - %msg"))
    a = AsyncAppender("async", sink, 64, WhenFull.BLOCK, 10.0)
    LogConfig().appender("ROOT", a).apply_to(m2)
    hammer(m2.get_logger("load"), 8, 1000)
    a.stop()
    check_lines([s.rstrip("\n") for s in sink.lines], 8, 1000)
    assert a.dropped == 0
    print(f"threads, async BLOCK: 8 threads x 1000 through a 64-slot queue; callers waited {a.waits} times "
          "(varies by run); after stop(): 8000 lines, 0 dropped, none broken: OK")
    shutil.rmtree(d)


class GateAppender(AbstractAppender):
    """Holds the worker on its first event, so the queue fills on purpose."""

    def __init__(self):
        super().__init__("gate", PatternLayout("%msg"))
        self.entered, self.open, self.got = threading.Event(), threading.Event(), 0

    def _write(self, line: str) -> None:
        self.entered.set()
        self.open.wait()
        self.got += 1


def drop_policies() -> None:
    m = test_manager()
    gate = GateAppender()
    a = AsyncAppender("async", gate, 16, WhenFull.DROP_NEWEST)
    LogConfig().appender("ROOT", a).apply_to(m)
    log = m.get_logger("load")
    log.info("first")
    assert gate.entered.wait(5)
    ts = [threading.Thread(target=lambda: [log.info("e{}", i) for i in range(100)]) for _ in range(4)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    assert a.queued() == 16 and a.dropped == 400 - 16, a.dropped
    gate.open.set()
    a.stop()
    assert gate.got == 1 + 16 and a.waits == 0
    print("drop newest: worker stuck, 16-slot queue, 4 threads x 100 events: 16 queued, exactly 384 dropped, "
          "no caller ever waited; 17 written after stop(): OK")

    m2 = test_manager()
    gate2 = GateAppender()
    a2 = AsyncAppender("async2", gate2, 16, WhenFull.DROP_LOW_LEVELS)
    LogConfig().appender("ROOT", a2).apply_to(m2)
    log2 = m2.get_logger("load")
    log2.info("first")
    assert gate2.entered.wait(5)
    for i in range(200):
        log2.info("i{}", i)
    assert a2.queued() == 14 and a2.dropped == 186, (a2.queued(), a2.dropped)
    log2.warn("w1")
    log2.warn("w2")
    assert a2.queued() == 16
    err = threading.Thread(target=lambda: log2.error("disk almost full"))
    err.start()
    deadline = time.monotonic() + 5
    while a2.waits == 0 and time.monotonic() < deadline:
        time.sleep(0.001)
    assert a2.waits == 1 and err.is_alive()          # the ERROR waits; it is not dropped
    gate2.open.set()
    err.join()
    a2.stop()
    assert gate2.got == 1 + 14 + 2 + 1 and a2.dropped == 186
    print("drop low levels: 200 INFO from one thread with the worker stuck: 14 queued, exactly 186 dropped; 2 WARN queued; "
          "an ERROR on a full queue waited, then was written: OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    hierarchy()
    lazy_messages()
    mdc()
    rotation()
    threads()
    drop_policies()
    print("logging_framework: OK")
