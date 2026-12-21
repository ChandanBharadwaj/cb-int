"""Why a transaction proxy does not see calls an object makes on itself.

Mirrors code/07-structural-patterns/SelfInvocation.java and page 07 (Structural patterns).
What differs in Python:
- There is no Spring here, and Python frameworks usually start transactions with a context
  manager (with session.begin(): ...) rather than a proxy. The pitfall is the same for any
  wrapper that sits OUTSIDE an object: inside a method, self is the real object, so
  self.save_order() never passes through the wrapper.
- @transactional marks a method by setting an attribute on the function; TxProxy reads it in
  __getattr__ and wraps the call in begin / commit / rollback.
"""
from __future__ import annotations

from collections.abc import Callable
from typing import Any


def transactional(fn: Callable[..., Any]) -> Callable[..., Any]:
    fn.__tx__ = True  # type: ignore[attr-defined]  # a marker only; the proxy does the work
    return fn


class TxManager:
    def __init__(self) -> None:
        self.table: list[str] = []
        self.events: list[str] = []
        self._buffer: list[str] | None = None

    def active(self) -> bool:
        return self._buffer is not None

    def begin(self) -> None:
        self._buffer = []
        self.events.append("begin")

    def commit(self) -> None:
        assert self._buffer is not None
        self.table.extend(self._buffer)
        self._buffer = None
        self.events.append("commit")

    def rollback(self) -> None:
        self._buffer = None
        self.events.append("rollback")

    def write(self, row: str) -> None:
        if self._buffer is not None:
            self._buffer.append(row)
        else:
            self.table.append(row)  # no transaction: written at once


class TxProxy:
    def __init__(self, target: object, tx: TxManager) -> None:
        self._target = target
        self._tx = tx

    def __getattr__(self, name: str) -> Any:
        attr = getattr(self._target, name)
        if not getattr(attr, "__tx__", False) or self._tx.active():
            return attr
        tx = self._tx

        def in_transaction(*args: Any, **kwargs: Any) -> Any:
            tx.begin()
            try:
                result = attr(*args, **kwargs)
            except BaseException:
                tx.rollback()
                raise
            tx.commit()
            return result

        return in_transaction


class OrderService:
    def __init__(self, tx: TxManager) -> None:
        self.tx = tx
        self.saw_transaction = False

    def place_order(self, oid: str, audit_fails: bool = False) -> None:
        self.save_order(oid, audit_fails)  # self is the real object: the proxy is skipped

    @transactional
    def save_order(self, oid: str, audit_fails: bool = False) -> None:
        self.saw_transaction = self.tx.active()
        self.tx.write(f"order {oid}")
        if audit_fails:
            raise RuntimeError("audit table is full")
        self.tx.write(f"audit {oid}")


class OrderWriter:
    def __init__(self, tx: TxManager) -> None:
        self.tx = tx
        self.saw_transaction = False

    @transactional
    def save_order(self, oid: str, audit_fails: bool = False) -> None:
        self.saw_transaction = self.tx.active()
        self.tx.write(f"order {oid}")
        if audit_fails:
            raise RuntimeError("audit table is full")
        self.tx.write(f"audit {oid}")


class CheckoutService:
    def __init__(self, writer: Any) -> None:
        self._writer = writer  # the proxy of OrderWriter

    def place_order(self, oid: str, audit_fails: bool = False) -> None:
        self._writer.save_order(oid, audit_fails)


def raises(fn: Callable[[], object]) -> bool:
    try:
        fn()
    except Exception:
        return True
    return False


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    tx = TxManager()
    real = OrderService(tx)
    bean = TxProxy(real, tx)
    bean.save_order("O-1")
    assert real.saw_transaction and tx.events == ["begin", "commit"]
    assert raises(lambda: bean.save_order("O-2", True))
    assert tx.events[-1] == "rollback" and tx.table == ["order O-1", "audit O-1"]

    tx2 = TxManager()
    real2 = OrderService(tx2)
    bean2 = TxProxy(real2, tx2)
    bean2.place_order("O-3")
    assert not real2.saw_transaction and tx2.events == []
    assert raises(lambda: bean2.place_order("O-4", True))
    assert tx2.table == ["order O-3", "audit O-3", "order O-4"]  # half an order stays

    tx3 = TxManager()
    writer = OrderWriter(tx3)
    checkout = CheckoutService(TxProxy(writer, tx3))
    checkout.place_order("O-7")
    assert writer.saw_transaction
    assert raises(lambda: checkout.place_order("O-8", True))
    assert tx3.table == ["order O-7", "audit O-7"]

    print("outside call: begin, commit; failure rolls back")
    print("self.save_order(): no transaction; 'order O-4' left behind")
    print("fix: the method in another object, called through its proxy")
    print("self_invocation: OK")


if __name__ == "__main__":
    main()
