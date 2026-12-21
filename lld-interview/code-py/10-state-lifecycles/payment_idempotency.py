"""A payment lifecycle and idempotency keys.

Mirrors code/10-state-lifecycles/PaymentIdempotency.java and page 10 (State and lifecycles).
Payment: CREATED -> AUTHORISED -> CAPTURED -> REFUNDED, with FAILED and VOIDED.
- pay: creates, authorises and captures in one call. Without a key, a retry charges twice.
- capture: without a key, the state machine refuses the retry with 409; with a key, the
  retry gets the stored 200.
- Same key, different request: 422. Same key while the first is still running: 409.
- 8 real threads send one key at once: one capture.
- An at-least-once consumer dedupes by event id.
What differs in Python:
- The key store claims a key with dict.setdefault under a threading.Lock; Java uses
  ConcurrentHashMap.putIfAbsent. The GIL alone does not make check-then-insert atomic.
"""
from __future__ import annotations

import threading
import time
from dataclasses import dataclass, replace
from enum import Enum
from typing import Callable


class PayStatus(Enum):
    CREATED = "CREATED"
    AUTHORISED = "AUTHORISED"
    CAPTURED = "CAPTURED"
    VOIDED = "VOIDED"
    FAILED = "FAILED"
    REFUNDED = "REFUNDED"


class PayEvent(Enum):
    AUTHORISE = "AUTHORISE"
    DECLINE = "DECLINE"
    CAPTURE = "CAPTURE"
    VOID = "VOID"
    EXPIRE = "EXPIRE"
    REFUND = "REFUND"


TABLE = {
    (PayStatus.CREATED, PayEvent.AUTHORISE): PayStatus.AUTHORISED,
    (PayStatus.CREATED, PayEvent.DECLINE): PayStatus.FAILED,
    (PayStatus.AUTHORISED, PayEvent.CAPTURE): PayStatus.CAPTURED,
    (PayStatus.AUTHORISED, PayEvent.VOID): PayStatus.VOIDED,
    (PayStatus.AUTHORISED, PayEvent.EXPIRE): PayStatus.VOIDED,
    (PayStatus.CAPTURED, PayEvent.REFUND): PayStatus.REFUNDED,
}


class Payment:
    def __init__(self, pid: str, amount: int) -> None:
        self.id = pid
        self.amount = amount
        self.status = PayStatus.CREATED
        self.lock = threading.Lock()

    def move(self, e: PayEvent) -> None:
        to = TABLE.get((self.status, e))
        if to is None:
            raise RuntimeError(f"cannot {e.value} when {self.status.value}")
        self.status = to


class FakeBank:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.captures = 0
        self.taken = 0

    def capture(self, amount: int) -> None:
        with self._lock:
            self.captures += 1
            self.taken += amount


@dataclass(frozen=True)
class Response:
    status: int
    body: str
    replayed: bool = False


@dataclass(frozen=True)
class _Entry:
    fingerprint: str
    response: Response | None  # None = still running


class IdempotencyStore:
    def __init__(self) -> None:
        self._entries: dict[str, _Entry] = {}
        self._lock = threading.Lock()

    def run(self, key: str | None, fingerprint: str, work: Callable[[], Response]) -> Response:
        if key is None:
            return work()  # no key: no protection
        mine = _Entry(fingerprint, None)
        with self._lock:  # claim the key atomically
            seen = self._entries.setdefault(key, mine)
        if seen is not mine:
            if seen.fingerprint != fingerprint:
                return Response(422, f"key {key} was used for a different request")
            if seen.response is None:
                return Response(409, f"a request with key {key} is still running")
            return replace(seen.response, replayed=True)  # the stored answer
        try:
            r = work()
        except Exception:
            with self._lock:
                del self._entries[key]  # nothing done: a retry is safe
            raise
        with self._lock:
            self._entries[key] = _Entry(fingerprint, r)
        return r


class PaymentApi:
    def __init__(self) -> None:
        self.bank = FakeBank()
        self.keys = IdempotencyStore()
        self.payments: dict[str, Payment] = {}
        self._seq = 0
        self._seq_lock = threading.Lock()
        self.work_seconds = 0.0

    def _new_payment(self, amount: int) -> Payment:
        with self._seq_lock:
            self._seq += 1
            p = Payment(f"P-{self._seq}", amount)
            self.payments[p.id] = p
        return p

    def pay(self, key: str | None, order: str, amount: int) -> Response:
        def work() -> Response:
            p = self._new_payment(amount)
            p.move(PayEvent.AUTHORISE)
            if self.work_seconds:
                time.sleep(self.work_seconds)
            self.bank.capture(amount)
            p.move(PayEvent.CAPTURE)
            return Response(201, f"{p.id} CAPTURED {amount}")
        return self.keys.run(key, f"POST /payments order={order} amount={amount}", work)

    def authorise(self, key: str | None, order: str, amount: int) -> Response:
        def work() -> Response:
            p = self._new_payment(amount)
            p.move(PayEvent.AUTHORISE)
            return Response(201, f"{p.id} AUTHORISED {amount}")
        return self.keys.run(key, f"POST /payments/authorise order={order} amount={amount}", work)

    def capture(self, key: str | None, pid: str) -> Response:
        def work() -> Response:
            p = self.payments[pid]
            with p.lock:
                if (p.status, PayEvent.CAPTURE) not in TABLE:
                    return Response(409, f"cannot CAPTURE when {p.status.value}")
                self.bank.capture(p.amount)
                p.move(PayEvent.CAPTURE)
            return Response(200, f"{p.id} CAPTURED {p.amount}")
        return self.keys.run(key, f"POST /payments/{pid}/capture", work)


@dataclass(frozen=True)
class PaymentCaptured:
    event_id: str
    payment_id: str
    amount: int


class LoyaltyPoints:
    def __init__(self) -> None:
        self.points: dict[str, int] = {}
        self._handled: set[str] = set()  # a table with a unique key, in a database

    def on(self, e: PaymentCaptured, customer: str) -> None:
        if e.event_id in self._handled:
            return
        self._handled.add(e.event_id)
        self.points[customer] = self.points.get(customer, 0) + e.amount // 10_000


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 0. lifecycle
    p0 = Payment("P-0", 100)
    for e in (PayEvent.AUTHORISE, PayEvent.CAPTURE, PayEvent.REFUND):
        p0.move(e)
    assert p0.status is PayStatus.REFUNDED
    p1 = Payment("P-x", 100)
    p1.move(PayEvent.AUTHORISE)
    p1.move(PayEvent.EXPIRE)
    assert p1.status is PayStatus.VOIDED
    try:
        p1.move(PayEvent.CAPTURE)
        assert False
    except RuntimeError as e:
        assert str(e) == "cannot CAPTURE when VOIDED"

    # 1. no key: the retry charges twice
    no_keys = PaymentApi()
    no_keys.pay(None, "O-1", 49_900)  # reply lost
    again = no_keys.pay(None, "O-1", 49_900)
    assert again.status == 201 and again.body.startswith("P-2")
    assert (no_keys.bank.captures, no_keys.bank.taken) == (2, 99_800), "double charge"

    # 2. with a key: one payment, the retry gets the stored response
    api = PaymentApi()
    first = api.pay("k-7f3", "O-1", 49_900)
    retry = api.pay("k-7f3", "O-1", 49_900)
    assert first.status == 201 and not first.replayed
    assert retry.replayed and retry.body == first.body
    assert api.bank.captures == 1 and len(api.payments) == 1

    # 3. same key, different request
    assert api.pay("k-7f3", "O-1", 59_900).status == 422 and api.bank.captures == 1

    # 4. a new key is a new request
    assert api.pay("k-8a1", "O-1", 49_900).status == 201 and api.bank.captures == 2

    # 5. capture twice, no key: refused by the state machine
    c = PaymentApi()
    pid = c.authorise(None, "O-2", 49_900).body.split()[0]
    assert c.capture(None, pid).status == 200
    dup = c.capture(None, pid)
    assert dup == Response(409, "cannot CAPTURE when CAPTURED") and c.bank.captures == 1

    # 6. capture twice, with a key
    ck = PaymentApi()
    pid2 = ck.authorise("a-1", "O-3", 49_900).body.split()[0]
    c1, c2 = ck.capture("c-1", pid2), ck.capture("c-1", pid2)
    assert c1.status == c2.status == 200 and c2.replayed and ck.bank.captures == 1

    # 7. real threads, one key
    race = PaymentApi()
    race.work_seconds = 0.03
    answers: list[Response] = []
    go = threading.Event()

    def client() -> None:
        go.wait()
        answers.append(race.pay("k-race", "O-9", 49_900))

    threads = [threading.Thread(target=client) for _ in range(8)]
    for t in threads:
        t.start()
    go.set()
    for t in threads:
        t.join()
    assert sum(1 for r in answers if r.status == 201 and not r.replayed) == 1
    assert all(r.status in (201, 409) for r in answers)
    assert race.bank.captures == 1 and len(race.payments) == 1

    # ...and without a key, 8 captures
    race2 = PaymentApi()
    ts = [threading.Thread(target=race2.pay, args=(None, "O-9", 49_900)) for _ in range(8)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    assert race2.bank.captures == 8

    # 8. at-least-once delivery
    lp = LoyaltyPoints()
    ev = PaymentCaptured("evt-1", "P-1", 49_900)
    lp.on(ev, "asha")
    lp.on(ev, "asha")
    assert lp.points["asha"] == 4

    print("pay twice, no key: 2 payments, 99800 paise taken")
    print("pay twice, key k-7f3: 1 payment, retry replayed; changed amount -> 422")
    print("capture twice, no key: 409 cannot CAPTURE when CAPTURED; with key: 200 replayed")
    print("8 threads, one key: 1 capture; no key: 8 captures")
    print("payment_idempotency: OK")


if __name__ == "__main__":
    main()
