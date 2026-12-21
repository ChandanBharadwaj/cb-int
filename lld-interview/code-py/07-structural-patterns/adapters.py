"""Adapter: make a third-party payment SDK fit the shop's own PaymentGateway interface.

Mirrors code/07-structural-patterns/Adapters.java and page 07 (Structural patterns).
What differs in Python:
- PaymentGateway is a typing.Protocol: any class with a matching pay() method fits, without
  naming the protocol. The adapter is still needed when the method has the wrong name, units
  or error style, which is the usual case with an SDK.
- A "class adapter" uses multiple inheritance: class AcmePayClassAdapter(AcmePaySdk). Python
  allows it for any number of base classes, and it has the same weakness as in Java: every
  SDK method leaks through the adapter.
- Standard library adapter: io.TextIOWrapper turns a binary stream (bytes) into a text stream
  (str), the job InputStreamReader does in Java.
"""
from __future__ import annotations

import io
from dataclasses import dataclass
from typing import Protocol


# ---------------- the interface our code wants (the "target") ----------------
@dataclass(frozen=True)
class PaymentResult:
    ok: bool
    reference: str | None = None
    error: str | None = None


class PaymentGateway(Protocol):
    def pay(self, order_id: str, paise: int) -> PaymentResult: ...


# ---------------- a third-party SDK we cannot edit (the "adaptee") ----------------
class AcmeError(Exception):
    pass


@dataclass(frozen=True)
class ChargeResponse:
    id: str
    status: str
    amount_charged_paise: int


class AcmePaySdk:
    def __init__(self) -> None:
        self.log: list[str] = []
        self.network_down = False
        self._next = 1

    def create_charge(self, params: dict[str, str]) -> ChargeResponse:
        """amount: rupees as a decimal string, "499.00"."""
        if self.network_down:
            raise AcmeError("connection reset")
        if "amount" not in params or "currency" not in params:
            raise AcmeError("missing parameter")
        paise = round(float(params["amount"]) * 100)
        self.log.append(f"charge {params['amount']} {params['currency']}")
        status = "declined" if paise > 5_000_000 else "succeeded"
        resp = ChargeResponse(f"acme_ch_{self._next}", status, paise)
        self._next += 1
        return resp

    def delete_all_customers(self) -> None:  # a method checkout must never call
        self.log.append("deleted every customer")


# ---------------- before: each caller converts units itself ----------------
def checkout_before(sdk: AcmePaySdk, paise: int) -> int:
    return sdk.create_charge({"amount": f"{paise // 100}.{paise % 100:02d}", "currency": "INR"}).amount_charged_paise


def renew_subscription_before(sdk: AcmePaySdk, paise: int) -> int:
    return sdk.create_charge({"amount": str(paise), "currency": "INR"}).amount_charged_paise  # bug: paise as rupees


# ---------------- object adapter ----------------
class AcmePayAdapter:
    def __init__(self, sdk: AcmePaySdk) -> None:
        self._sdk = sdk

    def pay(self, order_id: str, paise: int) -> PaymentResult:
        params = {
            "amount": f"{paise // 100}.{paise % 100:02d}",
            "currency": "INR",
            "metadata[order_id]": order_id,
        }
        try:
            r = self._sdk.create_charge(params)
        except AcmeError as e:
            return PaymentResult(False, error=f"acme: {e}")
        return PaymentResult(True, r.id) if r.status == "succeeded" else PaymentResult(False, error="declined")


# ---------------- class adapter (multiple inheritance) ----------------
class AcmePayClassAdapter(AcmePaySdk):
    def pay(self, order_id: str, paise: int) -> PaymentResult:
        try:
            r = self.create_charge({"amount": f"{paise // 100}.{paise % 100:02d}", "currency": "INR"})
        except AcmeError as e:
            return PaymentResult(False, error=f"acme: {e}")
        return PaymentResult(True, r.id) if r.status == "succeeded" else PaymentResult(False, error="declined")


# ---------------- a second provider ----------------
class ZetaClient:
    def __init__(self) -> None:
        self.calls = 0

    def submit(self, minor_units: int, reference: str) -> int:
        self.calls += 1
        return 0 if minor_units > 0 else 41


class ZetaAdapter:
    def __init__(self, zeta: ZetaClient) -> None:
        self._zeta = zeta

    def pay(self, order_id: str, paise: int) -> PaymentResult:
        code = self._zeta.submit(paise, order_id)
        return PaymentResult(True, f"zeta-{order_id}") if code == 0 else PaymentResult(False, error=f"zeta code {code}")


class Checkout:
    def __init__(self, gateway: PaymentGateway) -> None:
        self._gateway = gateway

    def place_order(self, order_id: str, paise: int) -> str:
        r = self._gateway.pay(order_id, paise)
        return f"PAID {r.reference}" if r.ok else f"FAILED {r.error}"


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    raw = AcmePaySdk()
    assert checkout_before(raw, 49_900) == 49_900
    assert renew_subscription_before(raw, 49_900) == 4_990_000  # 100 times too much
    assert raw.log[1] == "charge 49900 INR"

    sdk = AcmePaySdk()
    shop = Checkout(AcmePayAdapter(sdk))
    assert shop.place_order("O-1", 49_900) == "PAID acme_ch_1"
    assert sdk.log[0] == "charge 499.00 INR"
    assert shop.place_order("O-2", 6_000_000) == "FAILED declined"
    sdk.network_down = True
    assert shop.place_order("O-3", 100) == "FAILED acme: connection reset"

    ca = AcmePayClassAdapter()
    assert Checkout(ca).place_order("O-4", 5) == "PAID acme_ch_1"
    assert ca.log[0] == "charge 0.05 INR"
    assert isinstance(ca, AcmePaySdk)
    ca.delete_all_customers()  # reachable through the adapter
    assert ca.log[1] == "deleted every customer"

    zeta = ZetaClient()
    assert Checkout(ZetaAdapter(zeta)).place_order("O-5", 49_900) == "PAID zeta-O-5"
    assert Checkout(ZetaAdapter(zeta)).place_order("O-6", 0) == "FAILED zeta code 41"
    assert zeta.calls == 2

    # standard library adapter: bytes in, text out
    raw_bytes = io.BytesIO("é\nchai\n".encode("utf-8"))
    text = io.TextIOWrapper(raw_bytes, encoding="utf-8")
    assert len("é".encode("utf-8")) == 2
    assert text.readline() == "é\n"  # two bytes became one character
    assert text.buffer is raw_bytes  # the adapter keeps the wrapped stream

    print("before: renewal charged 49900 rupees instead of 499")
    print("object adapter: PAID acme_ch_1; declines and exceptions become results")
    print("class adapter: works, but delete_all_customers() is reachable")
    print("io.TextIOWrapper: bytes in, str out")
    print("adapters: OK")


if __name__ == "__main__":
    main()
