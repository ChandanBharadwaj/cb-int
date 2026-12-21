"""Chain of responsibility: a request passes auth, rate-limit and validation checks.

Mirrors code/08-behavioural-patterns/Chain.java and page 08 (Behavioural patterns).
What differs in Python:
- The chain is often built from functions: each middleware receives the next handler and
  returns a new handler, the shape Django middleware uses (get_response).
- The logging module shows the same idea: a record goes to a logger's handlers and then
  up to its parent's, unless the logger sets propagate = False.
"""
from __future__ import annotations

import io
import logging
from dataclasses import dataclass
from typing import Callable


@dataclass(frozen=True)
class Request:
    token: str | None
    client_ip: str
    body: str


@dataclass(frozen=True)
class Response:
    status: int
    text: str


Handler = Callable[[Request], Response]


def controller(r: Request) -> Response:
    return Response(201, "order created")


def auth(next_handler: Handler, trace: list[str]) -> Handler:
    def handle(r: Request) -> Response:
        trace.append("auth")
        if r.token is None:
            return Response(401, "log in first")      # stop: next_handler not called
        return next_handler(r)
    return handle


def rate_limit(next_handler: Handler, trace: list[str], limit: int, hits: dict[str, int]) -> Handler:
    def handle(r: Request) -> Response:
        trace.append("rate_limit")
        hits[r.client_ip] = hits.get(r.client_ip, 0) + 1
        if hits[r.client_ip] > limit:
            return Response(429, "slow down")
        return next_handler(r)
    return handle


def validate(next_handler: Handler, trace: list[str]) -> Handler:
    def handle(r: Request) -> Response:
        trace.append("validate")
        if not r.body.strip():
            return Response(400, "empty body")
        return next_handler(r)
    return handle


def build(trace: list[str], hits: dict[str, int]) -> Handler:
    # built from the inside out: the last wrapper added is the first to run
    h: Handler = controller
    h = validate(h, trace)
    h = rate_limit(h, trace, 2, hits)
    h = auth(h, trace)
    return h


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    hits: dict[str, int] = {}
    t1: list[str] = []
    assert build(t1, hits)(Request(None, "9.9.9.9", "{}")).status == 401
    assert t1 == ["auth"]
    t2: list[str] = []
    assert build(t2, hits)(Request("t", "9.9.9.9", " ")).status == 400
    assert t2 == ["auth", "rate_limit", "validate"]
    t3: list[str] = []
    assert build(t3, hits)(Request("t", "9.9.9.9", '{"sku": "tea"}')).status == 201
    t4: list[str] = []
    assert build(t4, hits)(Request("t", "9.9.9.9", "{}")).status == 429
    assert "validate" not in t4

    # logging: a record travels up the logger tree until a logger stops it
    root_out, child_out = io.StringIO(), io.StringIO()
    root = logging.getLogger("p08shop")
    root.addHandler(logging.StreamHandler(root_out))
    root.setLevel(logging.INFO)
    child = logging.getLogger("p08shop.payments")
    child.addHandler(logging.StreamHandler(child_out))
    child.info("charged")
    assert child_out.getvalue() == "charged\n" and root_out.getvalue() == "charged\n"
    child.propagate = False                           # this logger now stops the chain
    child.info("refunded")
    assert "refunded" in child_out.getvalue() and "refunded" not in root_out.getvalue()

    print("no token stopped at auth; blank body at validate; third hit at rate_limit")
    print("logging: propagate = False stops a record at the child logger")
    print("chain: OK")


if __name__ == "__main__":
    main()
