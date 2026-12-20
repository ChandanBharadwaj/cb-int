"""Deadline propagation: pass the time that is left, not a fixed timeout per hop.

Mirrors code/52-connection-pools-backpressure/DeadlinePropagation.java and page 52 #deadlines.
A request arrives with a budget; each downstream call gets min(its own timeout, what is left
minus a small reserve); the database gets the rest as statement_timeout; work whose budget is
already spent is refused instead of done for nobody. The budget travels as a relative
"ms left" header (as gRPC's grpc-timeout does), so clock skew between machines does not matter.
Python differences: a frozen dataclass with an injected clock function; asyncio users get the
same effect from asyncio.timeout() / asyncio.wait_for with the remaining time.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, NamedTuple

Clock = Callable[[], int]


@dataclass(frozen=True)
class Deadline:
    expires_at_ms: int
    clock: Clock

    @staticmethod
    def within(budget_ms: int, clock: Clock) -> "Deadline":
        return Deadline(clock() + budget_ms, clock)

    @staticmethod
    def from_header(ms_left: str, clock: Clock) -> "Deadline":
        return Deadline.within(max(0, int(ms_left.strip())), clock)

    def left_ms(self) -> int:
        return max(0, self.expires_at_ms - self.clock())

    def expired(self) -> bool:
        return self.left_ms() == 0

    def header(self) -> str:
        return str(self.left_ms())

    def timeout_for(self, own_timeout_ms: int, reserve_ms: int) -> int:
        """Never longer than the call's own limit or than what is left (minus reserve)."""
        return max(0, min(own_timeout_ms, self.left_ms() - reserve_ms))

    def statement_timeout_sql(self, reserve_ms: int) -> str:
        """The same budget handed to PostgreSQL for the statements of the current transaction."""
        return f"SET LOCAL statement_timeout = '{max(1, self.left_ms() - reserve_ms)}ms'"


class Outcome(NamedTuple):
    ok: bool
    spent_ms: int


def call(clock: list[int], timeout_ms: int, took_ms: int, min_useful_ms: int) -> Outcome:
    """A fake downstream: it takes took_ms; if the timeout is shorter, the caller gives up at the timeout."""
    if timeout_ms < min_useful_ms:
        return Outcome(False, 0)              # not worth starting: fail fast, no load sent
    spent = min(timeout_ms, took_ms)
    clock[0] += spent
    return Outcome(took_ms <= timeout_ms, spent)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    now = [0]
    clock = lambda: now[0]

    # The edge gives the request 1,000 ms. Service A calls B (own timeout 800 ms), then C (own timeout 800 ms).
    d = Deadline.within(1000, clock)
    b = call(now, d.timeout_for(800, 20), 700, 50)
    assert b.ok and d.left_ms() == 300
    c_timeout = d.timeout_for(800, 20)
    assert c_timeout == 280, f"C gets what is left, not its own 800 ms: {c_timeout}"
    c = call(now, c_timeout, 400, 50)
    assert not c.ok and now[0] == 980, "C is cut off at 280 ms, before the caller's deadline"

    # Without propagation C would run its full 400 ms and answer at 1,100 ms: after the edge already gave up.
    assert 700 + 400 > 1000

    # Nothing worth doing is left: refuse at once, spend nothing.
    late = call(now, d.timeout_for(800, 20), 10, 50)
    assert not late.ok and late.spent_ms == 0 and now[0] == 980

    # The header carries "ms left", and the receiver starts its own clock from it.
    now[0] = 0
    edge = Deadline.within(250, clock)
    now[0] = 40                               # 40 ms of local work before the call
    hdr = edge.header()
    assert hdr == "210"
    remote = [5_000_000]                      # the other machine's clock is far off: it does not matter
    there = Deadline.from_header(hdr, lambda: remote[0])
    assert there.left_ms() == 210
    remote[0] += 150                          # it waited 150 ms in a queue before a worker picked it up
    assert there.left_ms() == 60 and not there.expired()
    assert there.statement_timeout_sql(10) == "SET LOCAL statement_timeout = '50ms'"
    remote[0] += 100
    assert there.expired(), "a request whose deadline passed while queued must be dropped, not processed"
    print("DeadlinePropagation: OK (C capped at 280 ms, late call refused, header survives clock skew)")
