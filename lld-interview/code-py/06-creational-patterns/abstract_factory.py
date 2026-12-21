"""Abstract factory: one payment provider makes a matching charger, refunder and webhook verifier.

Mirrors code/06-creational-patterns/AbstractFactory.java and page 06 (Creational patterns).
AcmePay and ZetaPay are made-up providers with toy id and signature formats.
What differs in Python:
- The products and the factory are typing.Protocol classes; the concrete classes fit them by
  having the right methods.
- A Python module often plays the part of one family (acme.charger(), acme.refunder()); a class
  is used here so the shape matches the Java file and a test can pass in its own family.
"""
from __future__ import annotations

from collections.abc import Callable
from typing import Protocol


class Charger(Protocol):
    def charge(self, order_id: str, rupees: int) -> str: ...


class Refunder(Protocol):
    def refund(self, charge_id: str, rupees: int) -> int: ...


class WebhookVerifier(Protocol):
    def verify(self, payload: str, signature: str) -> bool: ...


class AcmeCharger:
    def __init__(self) -> None:
        self._n = 0

    def charge(self, order_id: str, rupees: int) -> str:
        self._n += 1
        return f"acme_ch_{self._n}"


class AcmeRefunder:
    def refund(self, charge_id: str, rupees: int) -> int:
        if not charge_id.startswith("acme_ch_"):
            raise ValueError(f"Acme: unknown charge {charge_id}")
        return rupees


class AcmeVerifier:
    def verify(self, payload: str, signature: str) -> bool:
        return signature == f"acme:{len(payload)}"


class ZetaCharger:
    def __init__(self) -> None:
        self._n = 0

    def charge(self, order_id: str, rupees: int) -> str:
        self._n += 1
        return f"zt-{order_id}-{self._n}"


class ZetaRefunder:
    def refund(self, charge_id: str, rupees: int) -> int:
        if not charge_id.startswith("zt-"):
            raise ValueError(f"Zeta: unknown charge {charge_id}")
        return rupees


class ZetaVerifier:
    def verify(self, payload: str, signature: str) -> bool:
        return signature == f"zeta:{sum(map(ord, payload))}"


# ---------------- the abstract factory ----------------
class PaymentProvider(Protocol):
    def charger(self) -> Charger: ...
    def refunder(self) -> Refunder: ...
    def webhook_verifier(self) -> WebhookVerifier: ...


class AcmeProvider:
    def charger(self) -> Charger:
        return AcmeCharger()

    def refunder(self) -> Refunder:
        return AcmeRefunder()

    def webhook_verifier(self) -> WebhookVerifier:
        return AcmeVerifier()


class ZetaProvider:
    def charger(self) -> Charger:
        return ZetaCharger()

    def refunder(self) -> Refunder:
        return ZetaRefunder()

    def webhook_verifier(self) -> WebhookVerifier:
        return ZetaVerifier()


class Shop:
    """Sees only the protocols; it cannot end up with a mixed set."""

    def __init__(self, provider: PaymentProvider) -> None:
        self._charger = provider.charger()
        self._refunder = provider.refunder()
        self._verifier = provider.webhook_verifier()

    def charge_then_refund(self, order_id: str, rupees: int, back: int) -> int:
        cid = self._charger.charge(order_id, rupees)
        return self._refunder.refund(cid, back)

    def webhook_ok(self, payload: str, signature: str) -> bool:
        return self._verifier.verify(payload, signature)


PROVIDERS: dict[str, Callable[[], PaymentProvider]] = {"acme": AcmeProvider, "zeta": ZetaProvider}


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # Before: chosen one by one, a mixed set runs until the first refund.
    charger, refunder = AcmeCharger(), ZetaRefunder()
    cid = charger.charge("O-1", 500)
    try:
        refunder.refund(cid, 200)
        mixed_ok = True
    except ValueError:
        mixed_ok = False
    assert not mixed_ok

    # After: one choice of family.
    shops = {name: Shop(make()) for name, make in PROVIDERS.items()}
    assert shops["acme"].charge_then_refund("O-1", 500, 200) == 200
    assert shops["zeta"].charge_then_refund("O-1", 500, 200) == 200
    assert shops["acme"].webhook_ok("paid", "acme:4")
    assert not shops["zeta"].webhook_ok("paid", "acme:4")

    class TestProvider:  # a third family, written inline for a test
        def charger(self) -> Charger:
            return type("C", (), {"charge": lambda self, o, r: "t-1"})()

        def refunder(self) -> Refunder:
            return type("R", (), {"refund": lambda self, c, r: r})()

        def webhook_verifier(self) -> WebhookVerifier:
            return type("V", (), {"verify": lambda self, p, s: True})()

    assert Shop(TestProvider()).charge_then_refund("O-9", 100, 100) == 100

    print("before: Acme charger + Zeta refunder fails at the first refund")
    print("after: each provider makes a matching charger, refunder and verifier")
    print("abstract_factory: OK")


if __name__ == "__main__":
    main()
