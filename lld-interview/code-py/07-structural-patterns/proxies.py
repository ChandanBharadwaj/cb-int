"""Proxy: virtual (lazy), protection, caching and remote proxies, and a generic __getattr__ proxy.

Mirrors code/07-structural-patterns/Proxies.java and page 07 (Structural patterns).
What differs in Python:
- Python has no java.lang.reflect.Proxy. The usual generic proxy is a class with __getattr__,
  which Python calls only when normal attribute lookup fails, so every method the proxy does
  not define itself is fetched from the target and can be wrapped.
- Special methods (len(), ==, iteration, +) are looked up on the TYPE, not the instance, so
  __getattr__ never sees them: len(proxy) fails unless the proxy defines __len__ itself.
- Standard library proxies: types.MappingProxyType (a read-only view of a dict, a protection
  proxy) and weakref.proxy (a stand-in that does not keep its target alive).
"""
from __future__ import annotations

import time
import types
import weakref
from collections.abc import Callable
from typing import Any, Protocol


# ---------------- virtual proxy ----------------
class Report(Protocol):
    def title(self) -> str: ...
    def render(self) -> str: ...


class RealReport:
    built = 0

    def __init__(self, title: str) -> None:
        RealReport.built += 1
        self._title = title
        self._body = f"rows for {title}"  # imagine a slow query here

    def title(self) -> str:
        return self._title

    def render(self) -> str:
        return f"{self._title}: {self._body}"


class LazyReport:
    def __init__(self, title: str) -> None:
        self._title = title
        self._real: RealReport | None = None

    def title(self) -> str:
        return self._title

    def render(self) -> str:
        if self._real is None:
            self._real = RealReport(self._title)
        return self._real.render()


# ---------------- protection proxy ----------------
class RealPayroll:
    def salary_of(self, employee: str) -> int:
        return 9_000_000 if employee == "asha" else 6_500_000


class GuardedPayroll:
    def __init__(self, real: RealPayroll, roles: set[str]) -> None:
        self._real = real
        self._roles = roles

    def salary_of(self, employee: str) -> int:
        if "HR" not in self._roles:
            raise PermissionError("HR role needed")
        return self._real.salary_of(employee)


# ---------------- caching proxy ----------------
class SlowExchangeRates:
    def __init__(self) -> None:
        self.calls = 0

    def rate(self, src: str, dst: str) -> float:
        self.calls += 1
        return 83.0 if src == "USD" else 1.0


class CachedExchangeRates:
    def __init__(self, real: SlowExchangeRates) -> None:
        self._real = real
        self._cache: dict[tuple[str, str], float] = {}

    def rate(self, src: str, dst: str) -> float:
        key = (src, dst)
        if key not in self._cache:
            self._cache[key] = self._real.rate(src, dst)
        return self._cache[key]


# ---------------- remote proxy ----------------
class StockServer:
    def handle(self, message: str) -> str:
        cmd, sku = message.split(" ")
        return ("OK 12" if sku == "tea" else "OK 0") if cmd == "AVAILABLE" else "ERR"


class StockServiceStub:
    def __init__(self, wire: StockServer) -> None:
        self._wire = wire
        self.sent: list[str] = []

    def available(self, sku: str) -> int:
        request = f"AVAILABLE {sku}"
        self.sent.append(request)
        reply = self._wire.handle(request)
        if not reply.startswith("OK "):
            raise RuntimeError(f"server said {reply}")
        return int(reply[3:])


# ---------------- generic proxy with __getattr__ ----------------
class TimingProxy:
    def __init__(self, target: object) -> None:
        self._target = target
        self.calls: list[str] = []
        self.seconds: list[float] = []

    def __getattr__(self, name: str) -> Any:
        attr = getattr(self._target, name)  # only reached for names the proxy lacks
        if not callable(attr):
            return attr

        def timed(*args: Any, **kwargs: Any) -> Any:
            start = time.perf_counter()
            try:
                return attr(*args, **kwargs)
            finally:
                self.calls.append(name)
                self.seconds.append(time.perf_counter() - start)

        return timed


def raises(fn: Callable[[], object], kind: type[BaseException] = Exception) -> bool:
    try:
        fn()
    except kind:
        return True
    return False


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    reports = [LazyReport("Jan"), LazyReport("Feb"), LazyReport("Mar")]
    assert all(r.title() for r in reports)
    assert RealReport.built == 0
    assert reports[1].render() == "Feb: rows for Feb"
    reports[1].render()
    assert RealReport.built == 1

    assert GuardedPayroll(RealPayroll(), {"HR"}).salary_of("asha") == 9_000_000
    assert raises(lambda: GuardedPayroll(RealPayroll(), {"DEV"}).salary_of("asha"), PermissionError)

    slow = SlowExchangeRates()
    rates = CachedExchangeRates(slow)
    for _ in range(5):
        assert rates.rate("USD", "INR") == 83.0
    assert slow.calls == 1

    stub = StockServiceStub(StockServer())
    assert stub.available("tea") == 12 and stub.sent == ["AVAILABLE tea"]

    # one generic proxy class wraps any object
    p_pay = TimingProxy(RealPayroll())
    p_rates = TimingProxy(slow)
    assert p_pay.salary_of("ravi") == 6_500_000
    assert p_rates.rate("EUR", "INR") == 1.0
    assert p_pay.calls == ["salary_of"] and p_rates.calls == ["rate"]
    assert not isinstance(p_pay, RealPayroll)  # like a JDK proxy, it is not the real class

    # special methods skip __getattr__
    p_list = TimingProxy([1, 2, 3])
    assert p_list.count(2) == 1  # a normal method: forwarded
    assert raises(lambda: len(p_list), TypeError)  # len() looks on the type: not forwarded

    # standard library proxies
    prices = {"tea": 25_000}
    read_only = types.MappingProxyType(prices)
    try:
        read_only["tea"] = 1  # type: ignore[index]
        wrote = True
    except TypeError:  # protection: 'mappingproxy' object does not support item assignment
        wrote = False
    assert not wrote
    prices["mug"] = 39_900
    assert read_only["mug"] == 39_900  # a live view of the dict

    class Session:
        user = "asha"

    s = Session()
    ref = weakref.proxy(s)
    assert ref.user == "asha"
    del s  # the proxy did not keep it alive (CPython frees it at once)
    assert raises(lambda: ref.user, ReferenceError)

    print("virtual: 3 reports listed, 1 built")
    print("protection: DEV refused; caching: 5 questions, 1 slow call")
    print("__getattr__ proxy forwards methods, but not len()")
    print("MappingProxyType refuses writes; weakref.proxy does not keep its target alive")
    print("proxies: OK")


if __name__ == "__main__":
    main()
