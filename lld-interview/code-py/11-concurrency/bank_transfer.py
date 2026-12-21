"""A money transfer that needs two locks, and deadlock.

Mirrors code/11-concurrency/BankTransfer.java and page 11 (Concurrency in LLD).
- transfer_naive locks "from" then "to". With A->B and B->A at the same moment each thread
  holds one lock and waits for the other for ever. The test forces that timing with a
  Barrier, then sees both threads still alive after half a second. They are daemon threads,
  so the stuck pair does not stop the program from exiting.
- transfer locks the account with the smaller id first, so no cycle of waiting can form:
  8 threads x 3,000 random transfers finish, no balance goes negative, the total is unchanged.
- transfer_try uses acquire(timeout=...): on failure it lets go, backs off a random time
  and retries, so the forced bad timing still ends with both transfers done.
What differs in Python:
- threading.Lock is not reentrant: the same thread acquiring it twice waits for itself.
  threading.RLock is reentrant (like Java's ReentrantLock and synchronized). Account uses
  an RLock so that balance() can be called while the transfer holds the lock.
- Python has no deadlock detector like Java's ThreadMXBean; the test uses a join timeout.
"""
from __future__ import annotations

import random
import threading
import time
from typing import Callable


class Account:
    def __init__(self, aid: int, balance: int) -> None:
        self.id = aid
        self._balance = balance  # guarded by lock
        self.lock = threading.RLock()

    def balance(self) -> int:
        with self.lock:
            return self._balance


def _move(frm: Account, to: Account, amount: int) -> bool:
    """Called with both locks held: the check and both writes are one step."""
    if amount <= 0 or frm._balance < amount:
        return False
    frm._balance -= amount
    to._balance += amount
    return True


def transfer_naive(frm: Account, to: Account, amount: int, between: Callable[[], None]) -> bool:
    """BAD: the lock order depends on the call, so A->B and B->A take them in opposite orders."""
    with frm.lock:
        between()
        with to.lock:
            return _move(frm, to, amount)


def transfer(frm: Account, to: Account, amount: int) -> bool:
    """GOOD: always lock the smaller id first."""
    if frm is to:
        raise ValueError("same account")
    first, second = (frm, to) if frm.id < to.id else (to, frm)
    with first.lock, second.lock:
        return _move(frm, to, amount)


def transfer_try(frm: Account, to: Account, amount: int, between: Callable[[], None],
                 rnd: random.Random) -> bool:
    """ALSO GOOD: never wait for ever. Let go of both, back off, retry."""
    while True:
        if frm.lock.acquire(timeout=0.05):
            try:
                between()
                if to.lock.acquire(timeout=0.05):
                    try:
                        return _move(frm, to, amount)
                    finally:
                        to.lock.release()
            finally:
                frm.lock.release()
        time.sleep(rnd.uniform(0.001, 0.02))  # random back-off, so the two do not retry in step


def wait_once(b: threading.Barrier) -> Callable[[], None]:
    """A hook that waits at the barrier the first time only, so a retry does not wait again."""
    used = [False]

    def hook() -> None:
        if not used[0]:
            used[0] = True
            b.wait()
    return hook


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. naive locking, forced timing: T1 holds A and wants B, T2 holds B and wants A
    a, b = Account(1, 10_000), Account(2, 10_000)
    both_hold_one = threading.Barrier(2)
    t1 = threading.Thread(target=transfer_naive, args=(a, b, 100, wait_once(both_hold_one)), daemon=True)
    t2 = threading.Thread(target=transfer_naive, args=(b, a, 200, wait_once(both_hold_one)), daemon=True)
    t1.start()
    t2.start()
    t1.join(0.5)
    t2.join(0.5)
    assert t1.is_alive() and t2.is_alive(), "neither transfer can finish: deadlock"

    # 2. lock ordering: 8 threads, 5 accounts, 3,000 random transfers each
    accts = [Account(10 + i, 1_000) for i in range(5)]
    done, refused = [0], [0]
    count_lock = threading.Lock()

    def worker(seed: int) -> None:
        rnd = random.Random(seed)
        for _ in range(3_000):
            x, y = rnd.choice(accts), rnd.choice(accts)
            if x is y:
                continue
            ok = transfer(x, y, rnd.randint(1, 300))
            with count_lock:
                (done if ok else refused)[0] += 1

    ts = [threading.Thread(target=worker, args=(w,), daemon=True) for w in range(8)]
    for t in ts:
        t.start()
    deadline = time.monotonic() + 8
    for t in ts:
        t.join(max(0.01, deadline - time.monotonic()))
    assert not any(t.is_alive() for t in ts), "all transfers finished in time: no deadlock"
    assert sum(x.balance() for x in accts) == 5_000, "money is neither made nor lost"
    assert all(x.balance() >= 0 for x in accts), "no balance below zero"

    # 3. acquire with a timeout and back-off: the same forced timing, both complete
    c, d = Account(3, 10_000), Account(4, 10_000)
    meet = threading.Barrier(2)
    ok = [False, False]

    def run(i: int, frm: Account, to: Account, amount: int, hook: Callable[[], None]) -> None:
        ok[i] = transfer_try(frm, to, amount, hook, random.Random(i))

    u1 = threading.Thread(target=run, args=(0, c, d, 100, wait_once(meet)), daemon=True)
    u2 = threading.Thread(target=run, args=(1, d, c, 200, wait_once(meet)), daemon=True)
    u1.start()
    u2.start()
    u1.join(5)
    u2.join(5)
    assert not u1.is_alive() and not u2.is_alive() and all(ok), "both try-lock transfers finished"
    assert c.balance() == 10_100 and d.balance() == 9_900

    print("naive A->B and B->A: both threads stuck after 0.5 s (deadlock)")
    print(f"lock by id: 8 threads, {done[0]} transfers, {refused[0]} refused (low balance), total still 5000")
    print("acquire(timeout) + back-off: both transfers done, balances 10100 / 9900")
    print("bank_transfer: OK")


if __name__ == "__main__":
    main()
