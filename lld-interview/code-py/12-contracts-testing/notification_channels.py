"""Extension points for the wallet: a switch, an open registry, a closed set, and hooks.

Mirrors code/12-contracts-testing/NotificationChannels.java and page 12 (Contracts, errors,
extensibility and testing). "Add a new X: which classes change?" is the test of a design.
What differs in Python:
- The channel interface is a typing.Protocol: any class with name, send and cost_paise fits,
  without inheriting from anything.
- The closed set of payment methods is a union of frozen dataclasses matched with `match`.
  Python does not refuse to run when a case is missing; a type checker such as mypy or
  pyright reports it through typing.assert_never.
- Hooks are plain callables in a list.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, Protocol, assert_never


@dataclass(frozen=True)
class Receipt:
    user: str
    paise: int

    def __post_init__(self) -> None:
        if self.paise <= 0:
            raise ValueError("receipt amount must be positive")

    def text(self) -> str:
        return f"You sent Rs {self.paise // 100}.{self.paise % 100:02d}"


# ---------------- before: a branch per channel, in every operation ----------------
class SwitchNotifier:
    def __init__(self) -> None:
        self.sent: list[str] = []

    def send(self, channel: str, r: Receipt) -> None:
        match channel:
            case "email":
                self.sent.append(f"email to {r.user}@mail: {r.text()}")
            case "sms":
                self.sent.append(f"sms to {r.user}: {r.text()}")
            case _:
                raise ValueError(f"unknown channel {channel}")

    def cost_paise(self, channel: str) -> int:
        match channel:
            case "email":
                return 0
            case "sms":
                return 25
            case _:
                raise ValueError(f"unknown channel {channel}")


# ---------------- after: an open extension point ----------------
class Channel(Protocol):
    name: str
    def send(self, r: Receipt) -> str: ...
    def cost_paise(self) -> int: ...


class EmailChannel:
    name = "email"
    def send(self, r: Receipt) -> str: return f"email to {r.user}@mail: {r.text()}"
    def cost_paise(self) -> int: return 0


class SmsChannel:
    name = "sms"
    def send(self, r: Receipt) -> str: return f"sms to {r.user}: {r.text()}"
    def cost_paise(self) -> int: return 25


class WhatsAppChannel:                     # the new requirement: one new class
    name = "whatsapp"
    def send(self, r: Receipt) -> str: return f"whatsapp to {r.user}: {r.text()}"
    def cost_paise(self) -> int: return 10


class ChannelRegistry:
    def __init__(self) -> None:
        self._by_name: dict[str, Channel] = {}

    def register(self, c: Channel) -> ChannelRegistry:
        if c.name in self._by_name:
            raise ValueError(f"channel {c.name!r} registered twice")
        self._by_name[c.name] = c
        return self

    def send(self, name: str, r: Receipt) -> str:
        return self._lookup(name).send(r)

    def cost_paise(self, name: str) -> int:
        return self._lookup(name).cost_paise()

    def names(self) -> frozenset[str]:
        return frozenset(self._by_name)

    def _lookup(self, name: str) -> Channel:
        try:
            return self._by_name[name]
        except KeyError:
            raise ValueError(f"unknown channel {name!r}; known: {list(self._by_name)}") from None


def channels(with_whatsapp: bool) -> ChannelRegistry:
    """The composition root: the only place that knows the list of channels."""
    reg = ChannelRegistry().register(EmailChannel()).register(SmsChannel())
    if with_whatsapp:
        reg.register(WhatsAppChannel())    # the one added line
    return reg


# ---------------- a closed point: a fixed union of kinds ----------------
@dataclass(frozen=True)
class Card:
    last4: str


@dataclass(frozen=True)
class Upi:
    vpa: str


@dataclass(frozen=True)
class WalletBalance:
    pass


PaymentMethod = Card | Upi | WalletBalance


def fee_paise(m: PaymentMethod, paise: int) -> int:
    match m:
        case Card():
            return paise * 2 // 100
        case Upi() | WalletBalance():
            return 0
        case other:
            assert_never(other)            # a type checker flags a missing kind here


def label(m: PaymentMethod) -> str:
    match m:
        case Card(last4):
            return f"card ending {last4}"
        case Upi(vpa):
            return f"UPI {vpa}"
        case WalletBalance():
            return "wallet balance"
        case other:
            assert_never(other)


# ---------------- hooks ----------------
@dataclass(frozen=True)
class TransferDone:
    src: str
    dst: str
    paise: int


class TransferHooks:
    def __init__(self) -> None:
        self._listeners: list[Callable[[TransferDone], None]] = []

    def on_done(self, fn: Callable[[TransferDone], None]) -> None:
        self._listeners.append(fn)

    def publish(self, e: TransferDone) -> None:
        for fn in self._listeners:
            fn(e)


def expect(kind: type[BaseException], fn, part: str) -> None:
    try:
        fn()
    except BaseException as e:
        assert isinstance(e, kind) and part in str(e), f"unexpected {e!r}"
        return
    raise AssertionError(f"expected {kind.__name__}")


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    r = Receipt("asha", 25_000)
    assert r.text() == "You sent Rs 250.00"
    expect(ValueError, lambda: Receipt("asha", 0), "positive")

    sw = SwitchNotifier()
    sw.send("sms", r)
    assert sw.sent == ["sms to asha: You sent Rs 250.00"] and sw.cost_paise("sms") == 25
    expect(ValueError, lambda: sw.send("whatsapp", r), "unknown channel")
    expect(ValueError, lambda: sw.cost_paise("whatsapp"), "unknown channel")
    print("switch: whatsapp unknown in send() and cost_paise(); 1 class, 2 places to edit")

    today, tomorrow = channels(False), channels(True)
    assert today.names() == {"email", "sms"}
    expect(ValueError, lambda: today.send("whatsapp", r), "known: ['email', 'sms']")
    assert tomorrow.send("whatsapp", r) == "whatsapp to asha: You sent Rs 250.00"
    assert tomorrow.cost_paise("whatsapp") == 10 and tomorrow.cost_paise("email") == 0
    assert tomorrow.send("email", r) == "email to asha@mail: You sent Rs 250.00"
    expect(ValueError, lambda: tomorrow.register(SmsChannel()), "registered twice")
    print("registry: whatsapp = 1 new class + 1 register line; registry, email, sms unchanged")

    ms: list[PaymentMethod] = [Card("4242"), Upi("asha@bank"), WalletBalance()]
    assert sum(fee_paise(m, 10_000) for m in ms) == 200
    assert label(ms[1]) == "UPI asha@bank"
    print("closed union: 3 kinds, 2 match statements; a type checker flags a 4th kind until handled")

    hooks = TransferHooks()
    audit: list[str] = []
    points = [0]
    hooks.on_done(lambda e: audit.append(f"{e.src}->{e.dst} {e.paise}"))
    hooks.on_done(lambda e: points.__setitem__(0, points[0] + e.paise // 10_000))
    hooks.publish(TransferDone("asha", "ravi", 25_000))
    assert audit == ["asha->ravi 25000"] and points[0] == 2
    print("hooks: audit and loyalty points both ran for one transfer")
    print("notification_channels: OK")


if __name__ == "__main__":
    main()
