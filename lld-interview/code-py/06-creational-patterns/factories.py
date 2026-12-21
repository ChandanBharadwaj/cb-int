"""The factory family on one report exporter: before, simple factory, factory method, registry.

Mirrors code/06-creational-patterns/Factories.java and page 06 (Creational patterns).
What differs in Python:
- A class is itself a callable object, so a "factory" is often just a dict from a name to a class
  (the registry below), and a simple factory is a function, not a class with a static method.
- Static factory methods are class methods: datetime.fromtimestamp, dict.fromkeys, int.from_bytes.
  Money.of_rupees below is one.
- The GoF factory method keeps its shape: a base class with an abstract create_writer().
"""
from __future__ import annotations

import json
from abc import ABC, abstractmethod
from collections.abc import Callable
from dataclasses import dataclass
from typing import ClassVar, Protocol


@dataclass(frozen=True)
class Row:
    sku: str
    qty: int


# ---------------- the products ----------------
class RowWriter(Protocol):
    def write(self, rows: list[Row]) -> str: ...


class CsvWriter:
    def write(self, rows: list[Row]) -> str:
        return "\n".join(["sku,qty"] + [f"{r.sku},{r.qty}" for r in rows])


class JsonWriter:
    def write(self, rows: list[Row]) -> str:
        return json.dumps([{"sku": r.sku, "qty": r.qty} for r in rows], separators=(",", ":"))


class XmlWriter:
    """The new product. Adding it is the test of each design below."""

    def write(self, rows: list[Row]) -> str:
        return "<rows>" + "".join(f'<row sku="{r.sku}" qty="{r.qty}"/>' for r in rows) + "</rows>"


# ---------------- before: every caller chooses the class ----------------
def nightly_job(fmt: str, rows: list[Row]) -> str:
    if fmt == "csv":
        w: RowWriter = CsvWriter()
    elif fmt == "json":
        w = JsonWriter()
    else:
        raise ValueError(f"unknown format {fmt}")
    return w.write(rows)


def download_report(fmt: str, rows: list[Row]) -> str:
    w: RowWriter = JsonWriter() if fmt == "json" else CsvWriter()  # copied, and already different
    return w.write(rows)


# ---------------- simple factory: one function knows the classes ----------------
def create_writer(fmt: str) -> RowWriter:
    match fmt:
        case "csv":
            return CsvWriter()
        case "json":
            return JsonWriter()
        case _:
            raise ValueError(f"unknown format {fmt}")


# ---------------- static factory method: a class method with a name ----------------
@dataclass(frozen=True)
class Money:
    paise: int

    def __post_init__(self) -> None:
        if self.paise < 0:
            raise ValueError("negative money")

    @classmethod
    def of_rupees(cls, rupees: int) -> Money:
        return cls(rupees * 100)

    @classmethod
    def of_paise(cls, paise: int) -> Money:
        return cls(paise)


# ---------------- factory method (GoF) ----------------
class ReportExporter(ABC):
    def __init__(self) -> None:
        self.audit: list[str] = []

    @abstractmethod
    def create_writer(self) -> RowWriter:
        """The factory method: each subclass decides which writer to make."""

    def export(self, rows: list[Row]) -> str:
        """The steps every export shares. They never name a concrete writer."""
        kept = sorted((r for r in rows if r.qty > 0), key=lambda r: r.sku)
        w = self.create_writer()
        self.audit.append(f"{type(self).__name__} wrote {len(kept)} rows")
        return w.write(kept)


class CsvExporter(ReportExporter):
    def create_writer(self) -> RowWriter:
        return CsvWriter()


class JsonExporter(ReportExporter):
    def create_writer(self) -> RowWriter:
        return JsonWriter()


class XmlExporter(ReportExporter):
    """Added later: one new subclass; nothing above is opened."""

    def create_writer(self) -> RowWriter:
        return XmlWriter()


# ---------------- registry: a dict from name to class ----------------
class WriterRegistry:
    def __init__(self) -> None:
        self._makers: dict[str, Callable[[], RowWriter]] = {}

    def register(self, fmt: str, maker: Callable[[], RowWriter]) -> None:
        if fmt in self._makers:
            raise ValueError(f"format already registered: {fmt}")
        self._makers[fmt] = maker

    def create(self, fmt: str) -> RowWriter:
        try:
            return self._makers[fmt]()
        except KeyError:
            raise ValueError(f"unknown format {fmt}") from None


# A self-registering variant: each subclass adds itself when its class statement runs.
class Plugin:
    registry: ClassVar[dict[str, type[Plugin]]] = {}
    name: ClassVar[str] = ""

    def __init_subclass__(cls, **kw: object) -> None:
        super().__init_subclass__(**kw)
        Plugin.registry[cls.name] = cls


class PdfPlugin(Plugin):
    name = "pdf"


def raises(fn: Callable[[], object]) -> bool:
    try:
        fn()
    except (ValueError, KeyError):
        return True
    return False


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    rows = [Row("tea", 3), Row("cup", 0), Row("mug", 1)]
    csv = "sku,qty\ntea,3\ncup,0\nmug,1"

    assert nightly_job("csv", rows) == csv
    assert raises(lambda: nightly_job("xml", rows))
    assert download_report("xml", rows) == csv  # silently CSV

    assert create_writer("csv").write(rows) == csv
    assert create_writer("json").write(rows).startswith('[{"sku":"tea"')
    assert raises(lambda: create_writer("xml"))

    assert Money.of_rupees(5) == Money.of_paise(500)

    sorted_csv = "sku,qty\nmug,1\ntea,3"
    csv_ex = CsvExporter()
    assert csv_ex.export(rows) == sorted_csv
    assert csv_ex.audit == ["CsvExporter wrote 2 rows"]
    assert JsonExporter().export(rows) == '[{"sku":"mug","qty":1},{"sku":"tea","qty":3}]'
    assert XmlExporter().export(rows) == '<rows><row sku="mug" qty="1"/><row sku="tea" qty="3"/></rows>'
    try:
        ReportExporter()  # type: ignore[abstract]
        made = True
    except TypeError:  # an ABC with an abstract method cannot be instantiated
        made = False
    assert not made

    reg = WriterRegistry()
    reg.register("csv", CsvWriter)  # a class is a callable that makes an instance
    reg.register("json", JsonWriter)
    assert raises(lambda: reg.create("xml"))
    reg.register("xml", XmlWriter)
    assert reg.create("xml").write([Row("tea", 3)]) == '<rows><row sku="tea" qty="3"/></rows>'
    assert raises(lambda: reg.register("csv", JsonWriter))

    assert Plugin.registry["pdf"] is PdfPlugin

    print("before: XML needs edits in 2 callers, and they already disagree")
    print("simple factory: one match, one edit for XML")
    print("factory method: XmlExporter added, base steps untouched")
    print("registry: XML is one register() line")
    print("factories: OK")


if __name__ == "__main__":
    main()
