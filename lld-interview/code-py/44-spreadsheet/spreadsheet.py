"""Design a spreadsheet.

Mirrors code/44-spreadsheet/Spreadsheet.java and page 44 (Design a spreadsheet).
- Addr        a cell address as a value object (a frozen dataclass): "B3" is row 2, column 1, both from 0.
- Value       Num, Text, EMPTY, or an Err (#DIV/0!, #REF!, #CYCLE!, #VALUE!, #NAME?, #ERROR!).
- Expr        a formula as a tree (interpreter and composite): NumLit, Ref, Range, Neg, Binary, Call, RefError.
              Each node evaluates itself, lists the cells it reads, prints itself, and rewrites itself when a
              row is deleted.
- Parser      recursive descent: + - * / with the usual precedence, brackets, unary minus, references,
              ranges and function calls.
- Functions   a registry of SheetFunction strategies (SUM, AVG, MIN, MAX): a new function is one class and
              one register line.
- DependencyGraph  the edges both ways: precedents (the cells a cell reads) and dependents (the cells that
              read it). It swaps a cell's edges, finds what is downstream, and finds loops.
- Sheet       a sparse dict of cells and one DependencyGraph. An edit
              checks for a cycle before changing anything, swaps the cell's edges, then recalculates every
              cell downstream in topological order (Kahn's algorithm). Unchanged inputs are skipped; observers
              hear about each changed value once, after recalculation. Edits can be undone and redone.
- SheetService  many users, one sheet: every edit runs on one writer thread (a queue and a worker).
What differs in Python:
- Values are plain classes and dataclasses; the "sealed" set of node types is a convention, checked by match.
- The GIL lets one thread run Python code at a time, but a recalculation is many steps, so two threads
  editing the same Sheet could still interleave between them. The single writer thread is what keeps it whole.
- Python's float repr and Java's Double.toString print the numbers used here the same way.
"""
from __future__ import annotations

import math
import queue
import random
import re
import threading
from collections import deque
from concurrent.futures import Future
from dataclasses import dataclass, field
from enum import Enum
from typing import Callable, Iterable, Optional, Protocol


# ---------------------------------------------------------------- addresses

@dataclass(frozen=True, order=True)
class Addr:
    """A cell address. Frozen, so it can be a dict key; ordered row by row, left to right."""
    row: int
    col: int

    def __post_init__(self) -> None:
        if self.row < 0 or self.col < 0:
            raise ValueError("bad address")

    @staticmethod
    def of(text: str) -> "Addr":
        m = re.fullmatch(r"([A-Z]+)(\d{1,7})", text.strip().upper())
        if not m or int(m.group(2)) < 1:
            raise ValueError(f"not a cell address: {text}")
        col = 0
        for ch in m.group(1):
            col = col * 26 + (ord(ch) - ord("A") + 1)
        return Addr(int(m.group(2)) - 1, col - 1)

    def __str__(self) -> str:
        letters, c = "", self.col + 1
        while c > 0:
            letters = chr(ord("A") + (c - 1) % 26) + letters
            c = (c - 1) // 26
        return f"{letters}{self.row + 1}"

    __repr__ = __str__


# ---------------------------------------------------------------- values

@dataclass(frozen=True)
class Num:
    v: float

    def __str__(self) -> str:
        return str(int(self.v)) if math.isfinite(self.v) and self.v == int(self.v) and abs(self.v) < 1e15 else repr(self.v)


@dataclass(frozen=True)
class Text:
    s: str

    def __str__(self) -> str:
        return self.s


class Err(Enum):
    DIV0 = "#DIV/0!"
    REF = "#REF!"
    CYCLE = "#CYCLE!"
    VALUE = "#VALUE!"
    NAME = "#NAME?"
    PARSE = "#ERROR!"

    def __str__(self) -> str:
        return self.value


class _Empty:
    def __str__(self) -> str:
        return ""

    __repr__ = lambda self: "EMPTY"  # noqa: E731


EMPTY = _Empty()
Value = Num | Text | Err | _Empty


def number(v: Value) -> Optional[float]:
    """The example rule for arithmetic: an empty cell counts as 0, text is not a number (#VALUE!)."""
    if isinstance(v, Num):
        return v.v
    if v is EMPTY:
        return 0.0
    return None


# ---------------------------------------------------------------- formulas as trees

class Cells(Protocol):
    def value_of(self, a: Addr) -> Value: ...


class _Fn:
    """Wraps a plain function as a Cells source (used by tests and the from-scratch oracle)."""

    def __init__(self, f: Callable[[Addr], Value]) -> None:
        self.value_of = f


class Expr:
    prec = 9                                          # binding strength, for printing brackets

    def eval(self, cells: Cells) -> Value: raise NotImplementedError
    def reads(self) -> Iterable[Addr]: return ()     # every cell this formula reads
    def show(self) -> str: raise NotImplementedError
    def delete_row(self, row: int) -> "Expr": return self


@dataclass(frozen=True)
class NumLit(Expr):
    v: float

    def eval(self, cells: Cells) -> Value: return Num(self.v)
    def show(self) -> str: return str(Num(self.v))


@dataclass(frozen=True)
class Ref(Expr):
    at: Addr

    def eval(self, cells: Cells) -> Value: return cells.value_of(self.at)
    def reads(self) -> Iterable[Addr]: return (self.at,)
    def show(self) -> str: return str(self.at)

    def delete_row(self, row: int) -> Expr:
        if self.at.row == row:
            return RefError()                         # the cell is gone
        return Ref(Addr(self.at.row - 1, self.at.col)) if self.at.row > row else self


@dataclass(frozen=True)
class Range(Expr):
    """A rectangle of cells, top-left to bottom-right. Only meaningful inside a function."""
    start: Addr
    end: Addr

    def __post_init__(self) -> None:
        a, b = self.start, self.end
        object.__setattr__(self, "start", Addr(min(a.row, b.row), min(a.col, b.col)))
        object.__setattr__(self, "end", Addr(max(a.row, b.row), max(a.col, b.col)))

    def cells(self) -> list[Addr]:
        return [Addr(r, c) for r in range(self.start.row, self.end.row + 1)
                for c in range(self.start.col, self.end.col + 1)]

    def eval(self, cells: Cells) -> Value: return Err.VALUE   # "=A1:A3" alone is not a number
    def reads(self) -> Iterable[Addr]: return self.cells()
    def show(self) -> str: return f"{self.start}:{self.end}"

    def delete_row(self, row: int) -> Expr:
        if self.start.row == row and self.end.row == row:
            return RefError()
        r0 = self.start.row - 1 if self.start.row > row else self.start.row
        r1 = self.end.row - 1 if self.end.row >= row else self.end.row
        return Range(Addr(r0, self.start.col), Addr(r1, self.end.col))


@dataclass(frozen=True)
class Neg(Expr):
    e: Expr

    def eval(self, cells: Cells) -> Value:
        v = self.e.eval(cells)
        if isinstance(v, Err):
            return v
        x = number(v)
        return Err.VALUE if x is None else Num(-x)

    def reads(self) -> Iterable[Addr]: return self.e.reads()
    def show(self) -> str: return "-" + (f"({self.e.show()})" if self.e.prec < 9 else self.e.show())
    def delete_row(self, row: int) -> Expr: return Neg(self.e.delete_row(row))


@dataclass(frozen=True)
class Binary(Expr):
    op: str
    l: Expr
    r: Expr

    @property
    def prec(self) -> int:  # type: ignore[override]
        return 1 if self.op in "+-" else 2

    def eval(self, cells: Cells) -> Value:
        a, b = self.l.eval(cells), self.r.eval(cells)
        if isinstance(a, Err):
            return a                                  # errors flow upwards
        if isinstance(b, Err):
            return b
        x, y = number(a), number(b)
        if x is None or y is None:
            return Err.VALUE                          # text in arithmetic
        match self.op:
            case "+": return Num(x + y)
            case "-": return Num(x - y)
            case "*": return Num(x * y)
            case _: return Err.DIV0 if y == 0 else Num(x / y)

    def reads(self) -> Iterable[Addr]:
        yield from self.l.reads()
        yield from self.r.reads()

    def show(self) -> str:
        a = f"({self.l.show()})" if self.l.prec < self.prec else self.l.show()
        wrap = self.r.prec < self.prec or (self.r.prec == self.prec and self.op in "-/")
        return a + self.op + (f"({self.r.show()})" if wrap else self.r.show())

    def delete_row(self, row: int) -> Expr:
        return Binary(self.op, self.l.delete_row(row), self.r.delete_row(row))


@dataclass(frozen=True)
class Call(Expr):
    """A function call. fn is None when the name is unknown: the cell then shows #NAME?."""
    name: str
    fn: Optional["SheetFunction"]
    args: tuple[Expr, ...]

    def eval(self, cells: Cells) -> Value:
        if self.fn is None:
            return Err.NAME
        vals: list[Value] = []
        for a in self.args:
            if isinstance(a, Range):
                vals.extend(cells.value_of(x) for x in a.cells())   # a range gives many values
            else:
                vals.append(a.eval(cells))
        return self.fn.apply(vals)

    def reads(self) -> Iterable[Addr]:
        for a in self.args:
            yield from a.reads()

    def show(self) -> str: return f"{self.name}({','.join(a.show() for a in self.args)})"
    def delete_row(self, row: int) -> Expr: return Call(self.name, self.fn, tuple(a.delete_row(row) for a in self.args))


@dataclass(frozen=True)
class RefError(Expr):
    """What a reference becomes when its cell was deleted."""

    def eval(self, cells: Cells) -> Value: return Err.REF
    def show(self) -> str: return "#REF!"


# ---------------------------------------------------------------- functions: a registry of strategies

class SheetFunction(Protocol):
    def apply(self, args: list[Value]) -> Value: ...


def numbers(args: list[Value], f: Callable[[list[float]], Value]) -> Value:
    """The rule shared by SUM, AVG, MIN and MAX: an error wins; numbers count; empty cells and text are skipped."""
    xs: list[float] = []
    for v in args:
        if isinstance(v, Err):
            return v
        if isinstance(v, Num):
            xs.append(v.v)
    return f(xs)


class Avg:
    """AVG as its own class: adding a function is one class like this and one register line."""

    def apply(self, args: list[Value]) -> Value:
        return numbers(args, lambda xs: Err.DIV0 if not xs else Num(sum(xs) / len(xs)))


class _Lambda:
    def __init__(self, f: Callable[[list[Value]], Value]) -> None:
        self.apply = f


class Functions:
    def __init__(self) -> None:
        self._by_name: dict[str, SheetFunction] = {}

    def register(self, name: str, f: SheetFunction) -> "Functions":
        self._by_name[name.upper()] = f
        return self

    def find(self, name: str) -> Optional[SheetFunction]:
        return self._by_name.get(name.upper())

    @staticmethod
    def standard() -> "Functions":
        return (Functions()
                .register("SUM", _Lambda(lambda a: numbers(a, lambda xs: Num(sum(xs)))))
                .register("MIN", _Lambda(lambda a: numbers(a, lambda xs: Num(min(xs, default=0)))))
                .register("MAX", _Lambda(lambda a: numbers(a, lambda xs: Num(max(xs, default=0)))))
                .register("AVG", Avg())
                .register("AVERAGE", Avg()))          # the name spreadsheet apps use


# ---------------------------------------------------------------- the parser

class ParseError(Exception):
    pass


class Parser:
    """Recursive descent: one method per level of the grammar. A lower level binds tighter.
      expr   := term   (('+' | '-') term)*
      term   := factor (('*' | '/') factor)*
      factor := number | cell | cell ':' cell | NAME '(' [expr (',' expr)*] ')' | '(' expr ')' | '-' factor
    """

    def __init__(self, s: str, fns: Functions) -> None:
        self.s, self.fns, self.i = s, fns, 0

    @staticmethod
    def parse(text: str, fns: Functions) -> Expr:
        p = Parser(text, fns)
        e = p._expr()
        if p._peek():
            raise ParseError(f"unexpected {p.s[p.i]!r} at {p.i}")
        return e

    def _peek(self) -> str:
        while self.i < len(self.s) and self.s[self.i] == " ":
            self.i += 1
        return self.s[self.i] if self.i < len(self.s) else ""

    def _expect(self, c: str) -> None:
        if self._peek() != c:
            raise ParseError(f"expected {c!r} at {self.i}")
        self.i += 1

    def _expr(self) -> Expr:
        e = self._term()
        while self._peek() in ("+", "-"):
            op = self.s[self.i]
            self.i += 1
            e = Binary(op, e, self._term())
        return e

    def _term(self) -> Expr:
        e = self._factor()
        while self._peek() in ("*", "/"):
            op = self.s[self.i]
            self.i += 1
            e = Binary(op, e, self._factor())
        return e

    def _factor(self) -> Expr:
        c = self._peek()
        if c == "(":
            self.i += 1
            e = self._expr()
            self._expect(")")
            return e
        if c == "-":
            self.i += 1
            return Neg(self._factor())
        if c.isdigit() or c == ".":
            return self._number()
        if self.s.startswith("#REF!", self.i):
            self.i += 5
            return RefError()
        if c.isalpha():
            start = self.i
            while self.i < len(self.s) and self.s[self.i].isalpha():
                self.i += 1
            word = self.s[start:self.i].upper()
            if self._peek() == "(":
                self.i += 1
                return self._call(word)
            a = self._cell(start)
            if self._peek() == ":":
                self.i += 1
                self._peek()
                return Range(a, self._cell(self.i))
            return Ref(a)
        raise ParseError("the formula ends too early" if not c else f"unexpected {c!r} at {self.i}")

    def _cell(self, start: int) -> Addr:
        self.i = start
        while self.i < len(self.s) and self.s[self.i].isalpha():
            self.i += 1
        while self.i < len(self.s) and self.s[self.i].isdigit():
            self.i += 1
        try:
            return Addr.of(self.s[start:self.i])
        except ValueError as e:
            raise ParseError(str(e)) from None

    def _call(self, name: str) -> Expr:
        args: list[Expr] = []
        if self._peek() == ")":
            self.i += 1
            return Call(name, self.fns.find(name), ())
        while True:
            args.append(self._expr())
            if self._peek() != ",":
                break
            self.i += 1
        self._expect(")")
        return Call(name, self.fns.find(name), tuple(args))

    def _number(self) -> Expr:
        start = self.i
        while self.i < len(self.s) and (self.s[self.i].isdigit() or self.s[self.i] == "."):
            self.i += 1
        try:
            return NumLit(float(self.s[start:self.i]))
        except ValueError:
            raise ParseError(f"bad number {self.s[start:self.i]}") from None


# ---------------------------------------------------------------- the sheet

CellListener = Callable[[Addr, Value, Value], None]


class CycleError(Exception):
    def __init__(self, path: list[Addr]) -> None:
        super().__init__(f"circular reference {path}")
        self.path = path


class CyclePolicy(Enum):
    REJECT = 1
    MARK = 2


@dataclass(frozen=True)
class Edit:
    """One edit, kept for undo: the cell, its input before and after."""
    at: Addr
    before: str
    after: str


@dataclass
class Cell:
    """The raw input and what it means. formula is None for a typed value; then literal is the value."""
    raw: str
    formula: Optional[Expr]
    literal: Optional[Value]
    value: Value = field(default=EMPTY)


_NUMBER = re.compile(r"-?(\d+\.?\d*|\.\d+)")


class DependencyGraph:
    """Who reads whom, kept in both directions so both questions are one dict lookup.
    The inner dicts are ordered sets (dict keys keep insertion order)."""

    def __init__(self) -> None:
        self._precedents: dict[Addr, dict[Addr, None]] = {}   # A1 -> the cells A1 reads
        self._dependents: dict[Addr, dict[Addr, None]] = {}   # A1 -> the cells that read A1

    def precedents_of(self, a: Addr) -> list[Addr]:
        return list(self._precedents.get(a, {}))

    def dependents_of(self, a: Addr) -> list[Addr]:
        return list(self._dependents.get(a, {}))

    def clear(self) -> None:
        self._precedents.clear()
        self._dependents.clear()

    def set_precedents(self, at: Addr, reads: dict[Addr, None]) -> None:
        """Replace the edges of `at`: remove the old 'reads' edges in both maps, add the new ones."""
        for p in self.precedents_of(at):
            ds = self._dependents[p]
            del ds[at]
            if not ds:
                del self._dependents[p]
        if reads:
            self._precedents[at] = dict(reads)
        else:
            self._precedents.pop(at, None)
        for p in reads:
            self._dependents.setdefault(p, {})[at] = None

    def find_cycle(self, at: Addr, reads: dict[Addr, None]) -> Optional[list[Addr]]:
        """Would 'at reads `reads`' close a loop? Walk the dependents of at, depth first; meeting a cell in
        `reads` means yes, and the walk gives the loop."""
        if not reads:
            return None
        came_from: dict[Addr, Optional[Addr]] = {at: None}
        stack = [at]
        while stack:
            a = stack.pop()
            if a in reads:
                path: list[Addr] = []
                x: Optional[Addr] = a
                while x is not None:
                    path.insert(0, x)
                    x = came_from[x]
                return path + [at]
            for d in self.dependents_of(a):
                if d not in came_from:
                    came_from[d] = a
                    stack.append(d)
        return None

    def downstream(self, start: Iterable[Addr]) -> dict[Addr, None]:
        """Every cell downstream of `start` (included), by a breadth-first walk over the dependents."""
        seen: dict[Addr, None] = {}
        todo = deque(start)
        while todo:
            a = todo.popleft()
            if a not in seen:
                seen[a] = None
                todo.extend(self.dependents_of(a))
        return seen


class Sheet:
    def __init__(self, functions: Optional[Functions] = None, policy: CyclePolicy = CyclePolicy.REJECT) -> None:
        self._cells: dict[Addr, Cell] = {}                    # sparse: only cells that hold something
        self.graph = DependencyGraph()
        self._watchers: dict[Addr, list[CellListener]] = {}
        self._watch_all: list[CellListener] = []
        self._undo: list[Edit] = []
        self._redo: list[Edit] = []
        self.functions = functions or Functions.standard()
        self.policy = policy
        self.evaluations = 0                                   # how many formulas ran, for tests

    def value_of(self, a: Addr | str) -> Value:
        c = self._cells.get(Addr.of(a) if isinstance(a, str) else a)
        return EMPTY if c is None else c.value

    def raw(self, a: Addr | str) -> str:
        c = self._cells.get(Addr.of(a) if isinstance(a, str) else a)
        return "" if c is None else c.raw

    def values(self) -> dict[Addr, Value]:
        return {a: c.value for a, c in self._cells.items()}

    def subscribe(self, a: Addr, listener: CellListener) -> None:
        self._watchers.setdefault(a, []).append(listener)

    def subscribe_all(self, listener: CellListener) -> None:
        self._watch_all.append(listener)

    def edit(self, at: Addr | str, raw: str) -> list[Addr]:
        """Change one cell and record the change for undo. Returns the cells recalculated, in order."""
        at = Addr.of(at) if isinstance(at, str) else at
        before = self.raw(at)
        order = self._set(at, raw)                    # raises before any change on a cycle
        self._undo.append(Edit(at, before, raw))
        self._redo.clear()
        return order

    def undo(self) -> bool:
        if not self._undo:
            return False
        e = self._undo.pop()
        self._set(e.at, e.before)
        self._redo.append(e)
        return True

    def redo(self) -> bool:
        if not self._redo:
            return False
        e = self._redo.pop()
        self._set(e.at, e.after)
        self._undo.append(e)
        return True

    def _set(self, at: Addr, raw: str) -> list[Addr]:
        nxt = self._parse(raw)
        reads = dict.fromkeys(nxt.formula.reads()) if nxt.formula else {}
        cycle = self.graph.find_cycle(at, reads)           # 1. check before changing anything
        if cycle is not None and self.policy is CyclePolicy.REJECT:
            raise CycleError(cycle)
        nxt.value = self.value_of(at)                 # 2. commit: the old value, for comparing
        self._cells[at] = nxt
        self.graph.set_precedents(at, reads)          # 3. swap the edges
        order = self._recalc([at])                    # 4. recalculate downstream
        if raw == "":
            del self._cells[at]                       # a cleared cell takes no memory
        return order

    def _parse(self, raw: str) -> Cell:
        if raw.startswith("="):
            try:
                return Cell(raw, Parser.parse(raw[1:], self.functions), None)
            except ParseError:
                return Cell(raw, None, Err.PARSE)
        if raw == "":
            return Cell(raw, None, EMPTY)
        if _NUMBER.fullmatch(raw.strip()):
            return Cell(raw, None, Num(float(raw.strip())))
        return Cell(raw, None, Text(raw))

    def _recalc(self, edited: list[Addr]) -> list[Addr]:
        """Recalculate every cell downstream of `edited`, each once, after the cells it reads."""
        g = self.graph
        # 1. everything downstream of the edit
        affected = g.downstream(edited)
        # 2. Kahn's algorithm: count, for each cell, the affected cells it still waits for
        waiting = {a: sum(1 for p in g.precedents_of(a) if p in affected) for a in affected}
        ready = deque(a for a in affected if waiting[a] == 0)
        order: list[Addr] = []
        before: dict[Addr, Value] = {}                # cells whose value changed: old value
        edited_set = set(edited)
        while ready:
            a = ready.popleft()
            order.append(a)
            if a in edited_set or any(p in before for p in g.precedents_of(a)):
                self._store(a, self._evaluate(a), before)   # else: same inputs, same value
            for d in g.dependents_of(a):
                waiting[d] -= 1
                if waiting[d] == 0:
                    ready.append(d)
        # 3. cells still waiting are on a loop or read one (only possible with CyclePolicy.MARK)
        for a in affected:
            if waiting[a] > 0:
                self._store(a, Err.CYCLE, before)
        # 4. tell observers once per changed cell, after every value is final
        for a, old in before.items():
            self._notify(a, old, self.value_of(a))
        return order

    def _evaluate(self, a: Addr) -> Value:
        c = self._cells[a]
        if c.formula is None:
            return c.literal  # type: ignore[return-value]
        self.evaluations += 1
        return c.formula.eval(self)

    def _store(self, a: Addr, now: Value, before: dict[Addr, Value]) -> None:
        c = self._cells[a]
        if now == c.value:
            return
        before.setdefault(a, c.value)
        c.value = now

    def _notify(self, a: Addr, old: Value, now: Value) -> None:
        for listener in self._watchers.get(a, []) + self._watch_all:
            listener(a, old, now)

    def delete_row(self, row: int) -> None:
        """Delete one row: cells below move up, references to it become #REF!, references below shift.
        Kept small: the whole sheet is relinked and recalculated, and the undo history is cleared."""
        moved: dict[Addr, Cell] = {}
        for a, c in self._cells.items():
            if a.row == row:
                continue
            to = Addr(a.row - 1, a.col) if a.row > row else a
            n = c
            if c.formula is not None:
                f = c.formula.delete_row(row)
                n = Cell("=" + f.show(), f, None, c.value)
            moved[to] = n
        self._cells = moved
        self.graph.clear()
        for a in sorted(self._cells):
            f = self._cells[a].formula
            self.graph.set_precedents(a, dict.fromkeys(f.reads()) if f else {})
        self._undo.clear()
        self._redo.clear()
        self._recalc(sorted(self._cells))

    def from_scratch(self) -> dict[Addr, Value]:
        """Test oracle: every value computed again from nothing, by plain recursion (no loops allowed)."""
        memo: dict[Addr, Value] = {}

        def scratch(a: Addr) -> Value:
            if a in memo:
                return memo[a]
            c = self._cells.get(a)
            if c is None:
                v: Value = EMPTY
            elif c.formula is None:
                v = c.literal  # type: ignore[assignment]
            else:
                v = c.formula.eval(_Fn(scratch))
            memo[a] = v
            return v

        return {a: scratch(a) for a in self._cells}


# ---------------------------------------------------------------- many users: one writer thread

class SheetService:
    """Every edit runs on one writer thread, in arrival order. Readers ask the same thread, so they never see
    a half-finished recalculation. The log is the order the edits were applied in."""

    def __init__(self, sheet: Sheet) -> None:
        self._sheet = sheet
        self._jobs: queue.Queue[Optional[tuple[Callable[[], object], Future]]] = queue.Queue()
        self._log: list[Edit] = []                    # touched only by the writer thread
        self._writer = threading.Thread(target=self._run, daemon=True)
        self._writer.start()

    def _run(self) -> None:
        while (job := self._jobs.get()) is not None:
            fn, fut = job
            try:
                fut.set_result(fn())
            except Exception as e:  # noqa: BLE001 - handed to the caller through the future
                fut.set_exception(e)

    def _submit(self, fn: Callable[[], object]) -> Future:
        fut: Future = Future()
        self._jobs.put((fn, fut))
        return fut

    def edit(self, at: Addr, raw: str) -> Future:
        def job() -> Value:
            before = self._sheet.raw(at)
            self._sheet.edit(at, raw)                 # a cycle fails the future; nothing changes
            self._log.append(Edit(at, before, raw))
            return self._sheet.value_of(at)
        return self._submit(job)

    def query(self, q: Callable[[Sheet], object]) -> object:
        return self._submit(lambda: q(self._sheet)).result()

    def log(self) -> list[Edit]:
        return self.query(lambda s: list(self._log))  # type: ignore[return-value]

    def close(self) -> None:
        self._jobs.put(None)
        self._writer.join()


# ---------------------------------------------------------------- checks

def sheet(*pairs: str) -> Sheet:
    s = Sheet()
    for i in range(0, len(pairs), 2):
        s.edit(pairs[i], pairs[i + 1])
    return s


def v(s: Sheet, a: str) -> str:
    return str(s.value_of(a))


def names(xs: Iterable[Addr]) -> list[str]:
    return [str(x) for x in xs]


def ev(formula: str) -> Value:
    return Parser.parse(formula, Functions.standard()).eval(_Fn(lambda a: EMPTY))


def parsing() -> None:
    assert Addr.of("A1") == Addr(0, 0) and Addr.of("b3") == Addr(2, 1)
    assert str(Addr.of("AA10")) == "AA10" and str(Addr(0, 26)) == "AA1"
    assert ev("1+2*3") == Num(7), "* binds tighter than +"
    assert ev("(1+2)*3") == Num(9)
    assert ev("10-4-3") == Num(3), "left to right: (10-4)-3"
    assert ev("8/4/2") == Num(1)
    assert ev("-2*3") == Num(-6) and ev("2*-3") == Num(-6)
    assert ev("SUM(1, 2, 3) / 2") == Num(3)
    e = Parser.parse("SUM(A1:B2)*(C1-2)/-D4", Functions.standard())
    assert e.show() == "SUM(A1:B2)*(C1-2)/-D4", e.show()
    assert Parser.parse("1-(2-3)", Functions.standard()).show() == "1-(2-3)"
    assert Parser.parse("(1-2)-3", Functions.standard()).show() == "1-2-3"
    assert names(dict.fromkeys(e.reads())) == ["A1", "B1", "A2", "B2", "C1", "D4"]
    for bad in ["1+", "(1+2", "A", "1..2", "SUM(1,", "3 4", "A0+1"]:
        try:
            Parser.parse(bad, Functions.standard())
            raise AssertionError("should not parse: " + bad)
        except ParseError:
            pass
    print("parsing: precedence, left-to-right, unary minus, functions, printing back, bad input rejected: OK")


def example() -> Sheet:
    return sheet("A1", "10", "B1", "3", "C1", "=A1*B1",
                 "A2", "20", "B2", "2", "C2", "=A2*B2",
                 "A3", "5", "B3", "4", "C3", "=A3*B3",
                 "C4", "=SUM(C1:C3)", "D4", "=C4/10",
                 "A5", "=MAX(A1:A3)", "D5", "=C4+D4")


def recalculation() -> None:
    s = example()
    assert (v(s, "C4"), v(s, "D4"), v(s, "D5"), v(s, "A5")) == ("90", "9", "99", "20")
    assert names(s.graph.dependents_of(Addr.of("C4"))) == ["D4", "D5"]
    assert names(s.graph.precedents_of(Addr.of("D5"))) == ["C4", "D4"]
    s.evaluations = 0
    order = s.edit("A1", "12")
    assert names(order) == ["A1", "C1", "A5", "C4", "D4", "D5"], order
    assert s.evaluations == 5, "each formula downstream runs once"
    assert (v(s, "C1"), v(s, "C4"), v(s, "D4"), v(s, "D5")) == ("36", "96", "9.6", "105.6")
    s.edit("C4", "=C1+C2")
    assert not s.graph.dependents_of(Addr.of("C3")) and v(s, "C4") == "76"
    s.evaluations = 0
    assert names(s.edit("B3", "100")) == ["B3", "C3"] and s.evaluations == 1
    chain = Sheet()
    chain.edit("A1", "1")
    for r in range(2, 101):
        chain.edit(f"A{r}", f"=A{r - 1}+1")
    chain.evaluations = 0
    assert len(chain.edit("A1", "1000")) == 100 and chain.evaluations == 99 and v(chain, "A100") == "1099"
    print("recalculation: edges both ways, topological order, each cell once, edges move with the formula: OK")


def errors_and_empty_cells() -> None:
    s = sheet("A1", "6", "B1", "0", "C1", "=A1/B1", "D1", "=C1+1", "E1", "=SUM(A1:D1)")
    assert s.value_of("C1") is Err.DIV0 and s.value_of("D1") is Err.DIV0 and s.value_of("E1") is Err.DIV0
    s.edit("B1", "3")
    assert (v(s, "C1"), v(s, "D1"), v(s, "E1")) == ("2", "3", "14")
    s.edit("F1", "=Z99+1")
    assert v(s, "F1") == "1", "an empty cell counts as 0"
    s.edit("A2", "hello")
    s.edit("B2", "=A2+1")
    s.edit("C2", "=SUM(A1:A2, 4)")
    assert s.value_of("B2") is Err.VALUE and v(s, "C2") == "10"
    s.edit("D2", "=AVG(G1:G5)")
    assert s.value_of("D2") is Err.DIV0
    s.edit("E2", "=FOO(1)")
    s.edit("F2", "=1+*2")
    s.edit("G2", "=A1:A3")
    assert s.value_of("E2") is Err.NAME and s.value_of("F2") is Err.PARSE and s.value_of("G2") is Err.VALUE
    assert s.raw("F2") == "=1+*2"
    s.edit("A1", "")
    assert v(s, "C1") == "0" and s.raw("A1") == ""
    print("errors: #DIV/0! flows downstream and clears, empty = 0, text, #NAME?, #ERROR!, #VALUE!: OK")


def cycles() -> None:
    s = sheet("C1", "5", "B1", "=C1+1", "A1", "=B1+1")
    try:
        s.edit("C1", "=A1+1")
        raise AssertionError("cycle not found")
    except CycleError as e:
        assert names(e.path) == ["C1", "B1", "A1", "C1"], e.path
    assert s.raw("C1") == "5" and v(s, "A1") == "7" and not s.graph.dependents_of(Addr.of("A1"))
    try:
        s.edit("D1", "=D1*2")
        raise AssertionError("self-reference not found")
    except CycleError as e:
        assert names(e.path) == ["D1", "D1"]
    s.edit("C1", "=D9+1")
    assert v(s, "A1") == "3"
    m = Sheet(policy=CyclePolicy.MARK)
    m.edit("A1", "=B1+1")
    m.edit("C1", "=A1*2")
    m.edit("B1", "=A1+1")
    assert m.value_of("A1") is Err.CYCLE and m.value_of("B1") is Err.CYCLE and m.value_of("C1") is Err.CYCLE
    m.edit("B1", "5")
    assert v(m, "A1") == "6" and v(m, "C1") == "12"
    print("cycles: found before any change and rejected with the path, self-reference, or marked #CYCLE! and recovered: OK")


def observers() -> None:
    s = example()
    heard: list[str] = []
    d5 = [0]
    s.subscribe_all(lambda a, b, n: heard.append(f"{a}:{b}->{n}"))
    s.subscribe(Addr.of("D5"), lambda a, b, n: d5.__setitem__(0, d5[0] + 1))
    s.edit("A1", "12")
    assert heard == ["A1:10->12", "C1:30->36", "C4:90->96", "D4:9->9.6", "D5:99->105.6"], heard
    assert d5[0] == 1
    heard.clear()
    s.edit("C1", "=B1*A1")
    assert not heard, "no value changed, so no notification"
    c = sheet("A1", "5", "B1", "=MAX(A1,100)", "C1", "=B1+1")
    c.evaluations = 0
    c.edit("A1", "6")
    assert c.evaluations == 1 and v(c, "C1") == "101"
    print("observers: told once per changed value, after recalculation; unchanged values cut the work short: OK")


def one_pass_in_sheet_order(s: Sheet, start: dict[Addr, Value]) -> dict[Addr, Value]:
    """WRONG on purpose, for the comparison: one pass over the formulas in reading order, each reading
    whatever its inputs hold right now. A cell that reads a cell further down reads a stale value."""
    vals = dict(start)
    for a in sorted(s._cells):
        f = s._cells[a].formula
        if f is not None:
            vals[a] = f.eval(_Fn(lambda x: vals.get(x, EMPTY)))
    return vals


def order_matters() -> None:
    s = sheet("B2", "5", "A2", "=B2+1", "B1", "=A2*2", "A1", "=B1+A2")
    assert v(s, "A1") == "18"
    start = s.values()
    start[Addr.of("B2")] = Num(10)
    naive = one_pass_in_sheet_order(s, start)
    assert naive[Addr.of("A1")] == Num(18) and naive[Addr.of("B1")] == Num(12), "stale"
    s.evaluations = 0
    assert names(s.edit("B2", "10")) == ["B2", "A2", "B1", "A1"] and s.evaluations == 3
    assert (v(s, "A1"), v(s, "B1"), v(s, "A2")) == ("33", "22", "11")
    print("order: one pass in sheet order leaves A1 = 18 (stale); topological order gives 33 with 3 evaluations: OK")


def delete_row() -> None:
    s = sheet("A1", "1", "A2", "2", "A3", "3", "B1", "=A2*10", "B4", "=SUM(A1:A3)", "C4", "=A3+1")
    s.delete_row(1)
    assert s.raw("B1") == "=#REF!*10" and s.value_of("B1") is Err.REF
    assert s.raw("B3") == "=SUM(A1:A2)" and v(s, "B3") == "4"
    assert s.raw("C3") == "=A2+1" and v(s, "C3") == "4"
    assert v(s, "A2") == "3" and s.value_of("A3") is EMPTY
    s.edit("A2", "30")
    assert v(s, "C3") == "31" and v(s, "B3") == "31"
    print("delete a row: references to it become #REF!, ranges shrink, references below shift: OK")


def undo_redo() -> None:
    s = example()
    s.edit("A1", "12")
    s.edit("C4", "=C1")
    assert v(s, "D5") == "39.6"
    assert s.undo() and v(s, "C4") == "96" and v(s, "D5") == "105.6"
    assert s.undo() and v(s, "A1") == "10" and v(s, "D5") == "99"
    assert s.redo() and v(s, "D5") == "105.6"
    s.edit("B1", "1")
    assert not s.redo() and v(s, "C1") == "12"
    try:
        s.edit("A1", "=D5")
        raise AssertionError("cycle not found")
    except CycleError:
        pass
    assert s.undo() and v(s, "C1") == "36", "a rejected edit is not an undo step"
    print("undo/redo: each edit is a command (cell, input before, input after); redo is cleared by a new edit: OK")


def random_raw(r: random.Random, rows: int, cols: int) -> str:
    a, b = Addr(r.randrange(rows), r.randrange(cols)), Addr(r.randrange(rows), r.randrange(cols))
    k = r.randrange(7)
    return [str(r.randrange(20) - 5), f"={a}+{b}", f"={a}*2-{b}", f"=SUM({a}:{b})", f"={a}/{b}",
            f"=MAX({a},{b},1)", ""][k]


def random_edits_agree() -> None:
    r = random.Random(44)
    s = Sheet()
    rejected = 0
    for i in range(3000):
        at = Addr(r.randrange(6), r.randrange(4))
        try:
            s.edit(at, random_raw(r, 6, 4))
        except CycleError:
            rejected += 1
        assert s.values() == s.from_scratch(), f"edit {i} left a stale value"
    undone = 0
    while s.undo():
        undone += 1
        assert s.values() == s.from_scratch()
    assert not s.values() and rejected > 0 and undone == 3000 - rejected
    print(f"random: 3000 edits ({rejected} cycles rejected), after each one every value equals a from-scratch "
          "recompute; all undone: OK")


def concurrent_edits() -> None:
    threads_n, edits = 8, 200
    service = SheetService(Sheet())
    accepted, rejected, failed = [0], [0], []
    lock = threading.Lock()
    go = threading.Event()

    def user(seed: int) -> None:
        r = random.Random(seed)
        try:
            go.wait()
            mine = [service.edit(Addr(r.randrange(5), r.randrange(4)), random_raw(r, 5, 4)) for _ in range(edits)]
            for f in mine:
                try:
                    f.result()
                    with lock:
                        accepted[0] += 1
                except CycleError:
                    with lock:
                        rejected[0] += 1
        except Exception as e:  # noqa: BLE001
            failed.append(e)

    users = [threading.Thread(target=user, args=(1000 + t,)) for t in range(threads_n)]
    for u in users:
        u.start()
    go.set()
    for u in users:
        u.join(60)
    assert not failed, failed
    assert accepted[0] + rejected[0] == threads_n * edits
    log = service.log()
    assert len(log) == accepted[0], "every accepted edit was applied exactly once"
    live = service.query(Sheet.values)
    assert live == service.query(Sheet.from_scratch), "no stale value"
    replay = Sheet()
    for e in log:
        replay.edit(e.at, e.after)
    assert replay.values() == live, "the shared sheet equals a sequential replay of its log"
    service.close()
    print(f"threads: {threads_n} users sent {threads_n * edits} edits through one writer; {accepted[0]} applied, "
          f"{rejected[0]} cycles rejected; values equal a sequential replay and a from-scratch recompute: OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    parsing()
    recalculation()
    errors_and_empty_cells()
    cycles()
    observers()
    order_matters()
    delete_row()
    undo_redo()
    random_edits_agree()
    concurrent_edits()
    print("spreadsheet: OK")
