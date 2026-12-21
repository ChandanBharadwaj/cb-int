"""Builder in Python: usually keyword arguments and a dataclass; a fluent builder when it earns it.

Mirrors code/06-creational-patterns/Builders.java and page 06 (Creational patterns).
What differs in Python:
- Keyword arguments with defaults remove the telescoping problem: ApiRequest(url, retries=3,
  timeout=2.0) names every value and skips the rest. kw_only=True forbids passing them by position.
- __post_init__ plays the part of Java's compact constructor (or of build()): the cross-field rules
  are checked once, before anyone sees the object, and frozen=True keeps it unchangeable.
- A fluent builder is still useful when an object is assembled step by step across several places
  (a query built from optional filters); RequestBuilder shows the shape.
"""
from __future__ import annotations

import dataclasses
from dataclasses import dataclass, field
from types import MappingProxyType
from typing import Mapping


@dataclass(frozen=True, kw_only=True)
class ApiRequest:
    url: str
    method: str = "GET"
    body: str | None = None
    timeout: float | None = None  # seconds
    retries: int = 0
    headers: Mapping[str, str] = field(default_factory=dict)

    def __post_init__(self) -> None:
        if not self.url:
            raise ValueError("url is required")
        if self.retries < 0:
            raise ValueError("retries < 0")
        if self.body is not None and self.method == "GET":
            raise ValueError("a GET request has no body")
        if self.retries > 0 and self.timeout is None:
            raise ValueError("retries need a timeout")
        # frozen stops reassignment, not changes inside a dict: store a read-only view of a copy
        object.__setattr__(self, "headers", MappingProxyType(dict(self.headers)))


class RequestBuilder:
    """A fluent builder, for when the request is assembled in steps."""

    def __init__(self, url: str) -> None:
        self._url = url
        self._method = "GET"
        self._body: str | None = None
        self._timeout: float | None = None
        self._retries = 0
        self._headers: dict[str, str] = {}

    def method(self, m: str) -> RequestBuilder:
        self._method = m
        return self

    def body(self, b: str) -> RequestBuilder:
        self._body = b
        return self

    def timeout(self, seconds: float) -> RequestBuilder:
        self._timeout = seconds
        return self

    def retries(self, n: int) -> RequestBuilder:
        self._retries = n
        return self

    def header(self, k: str, v: str) -> RequestBuilder:
        self._headers[k] = v
        return self

    def build(self) -> ApiRequest:
        return ApiRequest(url=self._url, method=self._method, body=self._body,
                          timeout=self._timeout, retries=self._retries, headers=self._headers)


def refused(fn) -> bool:  # type: ignore[no-untyped-def]
    try:
        fn()
    except (ValueError, TypeError):
        return True
    return False


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    url = "https://api.shop.in/orders"
    r = ApiRequest(url=url, retries=3, timeout=2.0, headers={"Accept": "application/json"})
    b = RequestBuilder(url).retries(3).timeout(2.0).header("Accept", "application/json").build()
    assert r == b
    assert r.method == "GET" and r.body is None

    # The same two rules as the Java builder.
    assert refused(lambda: ApiRequest(url=url, retries=3))
    assert refused(lambda: ApiRequest(url=url, body="{}"))
    assert ApiRequest(url=url, method="POST", body="{}").body == "{}"
    assert refused(lambda: RequestBuilder(url).body("{}").build())
    # kw_only: passing by position is refused, so no caller can mix up timeout and retries.
    assert refused(lambda: ApiRequest(url, "GET"))  # type: ignore[misc]
    # frozen: no field can be reassigned, and the headers cannot be changed through the object.
    try:
        r.retries = 9  # type: ignore[misc]
        changed = True
    except dataclasses.FrozenInstanceError:
        changed = False
    assert not changed
    try:
        r.headers["X"] = "y"  # type: ignore[index]
        changed = True
    except TypeError:  # a MappingProxyType is read-only
        changed = False
    assert not changed
    # A changed copy is a new object, checked again by __post_init__.
    r2 = dataclasses.replace(r, retries=5)
    assert r2.retries == 5 and r.retries == 3
    assert refused(lambda: dataclasses.replace(r, timeout=None))

    print("kwargs: ApiRequest(url=..., retries=3, timeout=2.0); bad mixes refused in __post_init__")
    print("builder: RequestBuilder(url).retries(3).timeout(2.0).build() gives an equal object")
    print("builders: OK")


if __name__ == "__main__":
    main()
