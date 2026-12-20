"""The iterator ("Volcano") model: every plan node pulls one row at a time from its child.

Mirrors code/46-query-execution/VolcanoOperators.java and page 46 #iterator.
Scan, Filter and Limit pipeline (a row flows straight through); Sort is blocking (it must read
its whole input before returning the first row). The classes keep Java's open/next/close
shape, with None as the end marker. Python's own iterator protocol is the same model, and
generators make it one line per operator: the second half of the file builds the same plans
from generators, itertools.islice (LIMIT) and sorted() (a blocking Sort), and checks that they
read the same number of rows.
"""
from __future__ import annotations

import itertools
import random
from collections.abc import Callable, Iterable, Iterator

Row = tuple[int, int]                                 # (id, age)


class Operator:
    def open(self) -> None: ...
    def next(self) -> Row | None: ...
    def close(self) -> None: ...


class SeqScan(Operator):
    """Reads a table front to back. Counts how many rows were pulled out of it."""

    def __init__(self, table: list[Row]) -> None:
        self.table, self.pos, self.pulled = table, 0, 0

    def open(self) -> None:
        self.pos = self.pulled = 0

    def next(self) -> Row | None:
        if self.pos == len(self.table):
            return None
        self.pulled += 1
        self.pos += 1
        return self.table[self.pos - 1]


class Filter(Operator):
    """Pulls from the child until a row passes the predicate."""

    def __init__(self, child: Operator, pred: Callable[[Row], bool]) -> None:
        self.child, self.pred = child, pred

    def open(self) -> None:
        self.child.open()

    def next(self) -> Row | None:
        while (r := self.child.next()) is not None:
            if self.pred(r):
                return r
        return None

    def close(self) -> None:
        self.child.close()


class Limit(Operator):
    """Stops asking its child once it has returned n rows."""

    def __init__(self, child: Operator, n: int) -> None:
        self.child, self.n, self.done = child, n, 0

    def open(self) -> None:
        self.child.open()
        self.done = 0

    def next(self) -> Row | None:
        if self.done == self.n:
            return None                               # never touches the child again
        r = self.child.next()
        if r is not None:
            self.done += 1
        return r

    def close(self) -> None:
        self.child.close()


class Sort(Operator):
    """Blocking: open() drains the child completely, sorts, then next() hands rows out."""

    def __init__(self, child: Operator, key: Callable[[Row], object]) -> None:
        self.child, self.key = child, key
        self.buf: list[Row] = []
        self.pos = 0

    def open(self) -> None:
        self.child.open()
        self.buf = []
        while (r := self.child.next()) is not None:
            self.buf.append(r)
        self.buf.sort(key=self.key)
        self.pos = 0

    def next(self) -> Row | None:
        if self.pos < len(self.buf):
            self.pos += 1
            return self.buf[self.pos - 1]
        return None

    def close(self) -> None:
        self.child.close()
        self.buf = []


def run(root: Operator) -> list[Row]:
    out = []
    root.open()
    while (r := root.next()) is not None:
        out.append(r)
    root.close()
    return out


# The same operators as generators: each `yield` hands one row to the parent and pauses.
class CountingScan:
    def __init__(self, table: list[Row]) -> None:
        self.table, self.pulled = table, 0

    def __iter__(self) -> Iterator[Row]:
        for row in self.table:
            self.pulled += 1
            yield row


def gen_filter(rows: Iterable[Row], pred: Callable[[Row], bool]) -> Iterator[Row]:
    return (r for r in rows if pred(r))               # pipelined


def gen_sort(rows: Iterable[Row], key: Callable[[Row], object]) -> Iterator[Row]:
    yield from sorted(rows, key=key)                  # blocking: sorted() reads everything first


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    rnd = random.Random(46)
    users = [(uid, 18 + rnd.randrange(60)) for uid in range(10_000)]
    older = [r for r in users if r[1] > 30]

    def by_age(r: Row) -> tuple[int, int]:
        return r[1], r[0]

    # SELECT * FROM users WHERE age > 30 LIMIT 3  -> pipelined: stops early
    scan1 = SeqScan(users)
    got1 = run(Limit(Filter(scan1, lambda r: r[1] > 30), 3))
    assert got1 == older[:3]
    assert scan1.pulled < 20, f"a pipelined LIMIT should read only a few rows, read {scan1.pulled}"

    # SELECT * FROM users WHERE age > 30 ORDER BY age, id LIMIT 3  -> Sort blocks: reads everything
    scan2 = SeqScan(users)
    got2 = run(Limit(Sort(Filter(scan2, lambda r: r[1] > 30), by_age), 3))
    assert got2 == sorted(older, key=by_age)[:3]
    assert scan2.pulled == len(users), "Sort must drain its input before the first row"

    # The generator versions read exactly as many rows.
    g1 = CountingScan(users)
    assert list(itertools.islice(gen_filter(g1, lambda r: r[1] > 30), 3)) == got1 and g1.pulled == scan1.pulled
    g2 = CountingScan(users)
    assert list(itertools.islice(gen_sort(gen_filter(g2, lambda r: r[1] > 30), by_age), 3)) == got2
    assert g2.pulled == len(users)

    print(f"VolcanoOperators: OK (LIMIT over filter read {scan1.pulled} rows, LIMIT over sort read {scan2.pulled})")
