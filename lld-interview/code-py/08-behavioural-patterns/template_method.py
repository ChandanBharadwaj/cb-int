"""Template method: the steps of an export are fixed; subclasses fill in some of them.

Mirrors code/08-behavioural-patterns/TemplateMethod.java and page 08 (Behavioural patterns).
What differs in Python:
- Python has no final, so nothing stops a subclass from overriding export(); the
  convention (and a comment) does the job.
- collections.abc.Sequence is the standard library's template: write __getitem__ and
  __len__, and get __contains__, __iter__, __reversed__, index and count.
- unittest.TestCase runs setUp, the test, then tearDown: a template whose hooks you fill in.
"""
from __future__ import annotations

import io
import unittest
from abc import ABC, abstractmethod
from collections.abc import Sequence
from dataclasses import dataclass


@dataclass(frozen=True)
class Sale:
    sku: str
    qty: int
    paise: int


SALES = [Sale("tea", 2, 50_000), Sale("mug", 1, 40_000)]


class ReportExporter(ABC):
    def export(self, rows: list[Sale]) -> str:          # the template: do not override
        out = [self.header()]
        total = 0
        for s in rows:
            out.append(self.row(s))
            total += s.paise
        out.append(self.footer(total))
        return "".join(out)

    @abstractmethod
    def header(self) -> str: ...

    @abstractmethod
    def row(self, s: Sale) -> str: ...

    def footer(self, total: int) -> str:                 # a hook with a default
        return ""


class CsvExporter(ReportExporter):
    def header(self) -> str:
        return "sku,qty,paise\n"

    def row(self, s: Sale) -> str:
        return f"{s.sku},{s.qty},{s.paise}\n"

    def footer(self, total: int) -> str:
        return f"total,,{total}\n"


class MarkdownExporter(ReportExporter):
    def header(self) -> str:
        return "| sku | qty | paise |\n|---|---|---|\n"

    def row(self, s: Sale) -> str:
        return f"| {s.sku} | {s.qty} | {s.paise} |\n"


class Evens(Sequence):
    def __init__(self, n: int) -> None:
        self._n = n

    def __getitem__(self, i):
        if isinstance(i, slice):
            return [self[j] for j in range(*i.indices(self._n))]
        if not 0 <= i < self._n:
            raise IndexError(i)
        return 2 * i

    def __len__(self) -> int:
        return self._n


CALLS: list[str] = []


class CartTest(unittest.TestCase):
    def setUp(self) -> None:
        CALLS.append("setUp")

    def test_total(self) -> None:
        CALLS.append("test")

    def tearDown(self) -> None:
        CALLS.append("tearDown")


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    csv = CsvExporter().export(SALES)
    assert csv == "sku,qty,paise\ntea,2,50000\nmug,1,40000\ntotal,,90000\n"
    md = MarkdownExporter().export(SALES)
    assert md.startswith("| sku | qty | paise |\n|---|---|---|\n| tea | 2 | 50000 |") and "total" not in md
    try:
        ReportExporter()                                 # abstract steps not filled in
        assert False
    except TypeError:
        pass

    ev = Evens(5)
    assert 8 in ev and 3 not in ev                       # __contains__ inherited
    assert ev.index(6) == 3 and ev.count(4) == 1         # index, count inherited
    assert list(reversed(ev)) == [8, 6, 4, 2, 0]         # __reversed__ inherited
    assert sum(ev) == 20                                 # __iter__ inherited

    result = unittest.TextTestRunner(stream=io.StringIO()).run(
        unittest.defaultTestLoader.loadTestsFromTestCase(CartTest))
    assert result.wasSuccessful() and CALLS == ["setUp", "test", "tearDown"]

    print("template: CSV fills the footer hook, Markdown keeps the default")
    print("Sequence: __getitem__ + __len__ gave in, index, count, reversed, iteration")
    print("unittest: setUp, test, tearDown")
    print("template_method: OK")


if __name__ == "__main__":
    main()
