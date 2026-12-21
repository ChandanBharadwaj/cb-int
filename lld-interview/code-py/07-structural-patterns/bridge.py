"""Bridge: notification types and delivery channels vary independently.

Mirrors code/07-structural-patterns/Bridge.java and page 07 (Structural patterns).
What differs in Python:
- The channel side is a typing.Protocol; any object with deliver(to, text) is a channel.
- The rest has the same shape: the notification holds a channel (the bridge) and calls it.
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Protocol


class Channel(Protocol):
    def deliver(self, to: str, text: str) -> None: ...


class EmailChannel:
    def __init__(self, outbox: list[str]) -> None:
        self.outbox = outbox

    def deliver(self, to: str, text: str) -> None:
        self.outbox.append(f"email {to}: {text}")


class SmsChannel:
    LIMIT = 40  # real SMS allows 160; small here to show the rule

    def __init__(self, outbox: list[str]) -> None:
        self.outbox = outbox

    def deliver(self, to: str, text: str) -> None:
        body = text if len(text) <= self.LIMIT else text[: self.LIMIT - 3] + "..."
        self.outbox.append(f"sms {to}: {body}")


class SlackChannel:
    def __init__(self, outbox: list[str]) -> None:
        self.outbox = outbox

    def deliver(self, to: str, text: str) -> None:
        self.outbox.append(f"slack #{to}: {text}")


class Notification(ABC):
    def __init__(self, channel: Channel) -> None:
        self._channel = channel  # the bridge

    @abstractmethod
    def compose(self) -> str: ...

    def send(self, to: str) -> None:
        self._channel.deliver(to, self.compose())


class Alert(Notification):
    def __init__(self, channel: Channel, what: str) -> None:
        super().__init__(channel)
        self._what = what

    def compose(self) -> str:
        return f"[ALERT] {self._what}"


class Reminder(Notification):
    def __init__(self, channel: Channel, task: str, when: str) -> None:
        super().__init__(channel)
        self._task, self._when = task, when

    def compose(self) -> str:
        return f"Reminder: {self._task} at {self._when}"


class Promo(Notification):
    def __init__(self, channel: Channel, percent: int) -> None:
        super().__init__(channel)
        self._percent = percent

    def compose(self) -> str:
        return f"{self._percent}% off everything this weekend only, use code SAVE{self._percent}"


def classes_with_subclassing(types: int, channels: int) -> int:
    return types * channels


def classes_with_bridge(types: int, channels: int) -> int:
    return types + channels


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert classes_with_subclassing(3, 3) == 9 and classes_with_bridge(3, 3) == 6
    assert classes_with_subclassing(3, 4) - classes_with_subclassing(3, 3) == 3
    assert classes_with_bridge(3, 4) - classes_with_bridge(3, 3) == 1

    out: list[str] = []
    email, sms = EmailChannel(out), SmsChannel(out)
    Alert(sms, "Your card was used abroad").send("98450")
    Reminder(email, "Pay rent", "9am").send("asha@x.in")
    Promo(sms, 20).send("98450")
    assert out[0] == "sms 98450: [ALERT] Your card was used abroad"
    assert out[1] == "email asha@x.in: Reminder: Pay rent at 9am"
    assert out[2] == "sms 98450: 20% off everything this weekend only,..."

    slack = SlackChannel(out)
    Alert(slack, "Deploy failed").send("ops")
    assert out[3] == "slack #ops: [ALERT] Deploy failed"

    print("subclassing: 3 x 3 = 9 classes; bridge: 3 + 3 = 6; Slack adds 1")
    print("bridge: OK")


if __name__ == "__main__":
    main()
