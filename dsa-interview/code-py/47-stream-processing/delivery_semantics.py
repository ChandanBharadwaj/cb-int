"""A consume-process-produce loop with one crash, under at-most, at-least and exactly once.

Mirrors code/47-stream-processing/DeliverySemantics.java and page 47 #delivery.
Each input record i produces "out-i". After the crash the consumer restarts from the last
committed offset; a downstream reader counts what it sees.
  AT_MOST_ONCE   commit the offset, then produce   -> a crash in between loses a record
  AT_LEAST_ONCE  produce, then commit the offset   -> a crash in between duplicates one
  EXACTLY_ONCE   produce and commit in ONE transaction; the reader uses read_committed
`ack_lost` makes the broker store a write but lose the acknowledgement, so the producer
retries: without an idempotent producer (producer id + sequence number) that writes a duplicate.
Python differences: Enum and frozen dataclasses replace Java enums and records; the crash-point
grid is exhaustive, so the checks are identical to the Java ones.
"""
from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field
from enum import Enum, auto


class Mode(Enum):
    AT_MOST_ONCE = auto()
    AT_LEAST_ONCE = auto()
    EXACTLY_ONCE = auto()


class Crash(Enum):
    NONE = auto()
    BEFORE_FIRST = auto()
    BETWEEN = auto()
    AFTER_BOTH = auto()


@dataclass(frozen=True)
class Msg:
    value: str
    txn: int
    pid: int
    seq: int


@dataclass
class Broker:
    output: list[Msg] = field(default_factory=list)
    committed_txns: set[int] = field(default_factory=set)
    aborted_txns: set[int] = field(default_factory=set)
    last_seq: dict[int, int] = field(default_factory=dict)   # idempotence: per producer id
    committed_offset: int = 0

    def append(self, m: Msg, idempotent: bool) -> None:
        if idempotent and self.last_seq.get(m.pid, -1) >= m.seq:
            return                                           # retry of a stored batch
        self.last_seq[m.pid] = m.seq
        self.output.append(m)

    def read(self, read_committed: bool) -> list[str]:
        out = []
        for m in self.output:
            if m.txn >= 0 and m.txn in self.aborted_txns:
                continue                                     # never visible
            if read_committed and m.txn >= 0 and m.txn not in self.committed_txns:
                continue
            out.append(m.value)
        return out


def restart(b: Broker, mode: Mode, open_txn: int) -> int:
    """The new instance aborts the old open transaction (Kafka fences it by transactional.id)."""
    if mode is Mode.EXACTLY_ONCE and open_txn not in b.committed_txns:
        b.aborted_txns.add(open_txn)
    return b.committed_offset


def run(n: int, mode: Mode, crash_at: int, crash: Crash, ack_lost: bool, idempotent: bool) -> list[str]:
    b = Broker()
    pid, seq, txn = 1, 0, 0
    crashed = False
    offset = b.committed_offset
    while offset < n:
        hit = not crashed and offset == crash_at
        value = f"out-{offset}"
        if mode is Mode.EXACTLY_ONCE:
            txn += 1
            my_txn = txn
        else:
            my_txn = -1
        if hit and crash is Crash.BEFORE_FIRST:
            crashed = True
            offset = restart(b, mode, my_txn)
            pid, seq = pid + 1, 0
            continue
        m = Msg(value, my_txn, pid, seq)
        seq += 1
        for step in range(2):
            commit_now = (mode is Mode.AT_MOST_ONCE) == (step == 0)     # at-most commits first
            if commit_now:
                b.committed_offset = offset + 1
                if mode is Mode.EXACTLY_ONCE:
                    b.committed_txns.add(my_txn)                      # offset + output, atomically
            else:
                b.append(m, idempotent)
                if hit and ack_lost:
                    b.append(m, idempotent)                           # the producer's retry
            if step == 0 and hit and crash is Crash.BETWEEN:
                break
        if hit and crash is not Crash.NONE:
            crashed = True
            offset = restart(b, mode, my_txn)
            pid, seq = pid + 1, 0
            continue
        offset += 1
    return b.read(mode is Mode.EXACTLY_ONCE)


def loss_and_dup(seen: list[str], n: int) -> tuple[int, int]:
    c = Counter(seen)
    lost = sum(1 for i in range(n) if c[f"out-{i}"] == 0)
    dup = sum(c[f"out-{i}"] - 1 for i in range(n) if c[f"out-{i}"] > 0)
    return lost, dup


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    n = 6
    for at in range(n):
        for c in Crash:
            for ack in (False, True):
                most = loss_and_dup(run(n, Mode.AT_MOST_ONCE, at, c, ack, True), n)
                least = loss_and_dup(run(n, Mode.AT_LEAST_ONCE, at, c, ack, True), n)
                exact = loss_and_dup(run(n, Mode.EXACTLY_ONCE, at, c, ack, True), n)
                no_idem = loss_and_dup(run(n, Mode.EXACTLY_ONCE, at, c, ack, False), n)
                between = 1 if c is Crash.BETWEEN else 0
                assert most == (between, 0), "at-most-once: loses only if crash between"
                assert least == (0, between), "at-least-once: duplicates only if crash between"
                assert exact == (0, 0), f"exactly-once broken at {at} {c} ack {ack}"
                retry_dup = ack and c not in (Crash.BEFORE_FIRST, Crash.BETWEEN)   # retried write that commits
                assert no_idem[1] == (1 if retry_dup else 0), "without idempotence a retried write is duplicated"

    # at-least-once plus a sink that drops ids it has stored: "effectively once" at the sink
    seen = run(n, Mode.AT_LEAST_ONCE, 2, Crash.BETWEEN, True, False)
    assert len(seen) == n + 2, "one retry duplicate and one replay duplicate"
    assert len(dict.fromkeys(seen)) == n, "dedup by id leaves exactly n"
    print("DeliverySemantics: OK (every crash point: at-most loses, at-least duplicates, transactions do neither)")
