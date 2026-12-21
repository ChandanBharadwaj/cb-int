"""Mediator: checkout form parts talk to the form, not to each other.

Mirrors code/08-behavioural-patterns/Mediator.java and page 08 (Behavioural patterns).
What differs in Python: nothing in the shape. The parts hold the form; the form holds the
rules. A chat room is the second example.
"""
from __future__ import annotations


def links_direct(n: int) -> int:
    return n * (n - 1) // 2


def links_with_mediator(n: int) -> int:
    return n


class Component:
    def __init__(self, form: CheckoutForm) -> None:
        self.form = form


class AddressField(Component):
    text = ""

    def type(self, t: str) -> None:
        self.text = t
        self.form.changed(self)                          # tells the form, nobody else

    def valid(self) -> bool:
        return len(self.text) >= 10


class PaymentPicker(Component):
    method = ""

    def pick(self, m: str) -> None:
        self.method = m
        self.form.changed(self)


class CouponBox(Component):
    code = ""
    locked = False

    def enter(self, c: str) -> None:
        if self.locked:
            return
        self.code = c
        self.form.changed(self)


class PayButton(Component):
    enabled = False


class CheckoutForm:
    def __init__(self, subtotal: int) -> None:
        self.address = AddressField(self)
        self.payment = PaymentPicker(self)
        self.coupon = CouponBox(self)
        self.pay = PayButton(self)
        self.subtotal = self.total = subtotal
        self.trace: list[str] = []

    def changed(self, sender: Component) -> None:        # the one place with the rules
        self.trace.append(type(sender).__name__)
        if sender is self.payment:
            self.coupon.locked = self.payment.method == "COD"
            if self.coupon.locked:
                self.coupon.code = ""
        self.total = self.subtotal * 90 // 100 if self.coupon.code == "SAVE10" else self.subtotal
        self.pay.enabled = self.address.valid() and self.payment.method != ""


class ChatRoom:
    def __init__(self) -> None:
        self.users: list[User] = []

    def send(self, sender: User, text: str) -> None:
        for u in self.users:
            if u is not sender:
                u.inbox.append(f"{sender.name}: {text}")


class User:
    def __init__(self, name: str, room: ChatRoom) -> None:
        self.name, self.room, self.inbox = name, room, []
        room.users.append(self)

    def say(self, text: str) -> None:
        self.room.send(self, text)


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert links_direct(4) == 6 and links_with_mediator(4) == 4
    assert links_direct(10) == 45

    f = CheckoutForm(100_000)
    f.coupon.enter("SAVE10")
    assert f.total == 90_000 and not f.pay.enabled
    f.address.type("12 MG Road, Pune")
    f.payment.pick("CARD")
    assert f.pay.enabled and f.total == 90_000
    f.payment.pick("COD")
    assert f.coupon.locked and f.coupon.code == "" and f.total == 100_000
    f.coupon.enter("SAVE10")
    assert f.total == 100_000
    f.address.type("short")
    assert not f.pay.enabled
    assert f.trace == ["CouponBox", "AddressField", "PaymentPicker", "PaymentPicker", "AddressField"]

    room = ChatRoom()
    asha, ravi, meera = User("asha", room), User("ravi", room), User("meera", room)
    asha.say("lunch?")
    assert ravi.inbox == ["asha: lunch?"] == meera.inbox and asha.inbox == []

    print("form: SAVE10 -> 90000; COD clears and locks the coupon; Pay needs address + method")
    print("mediator: OK")


if __name__ == "__main__":
    main()
