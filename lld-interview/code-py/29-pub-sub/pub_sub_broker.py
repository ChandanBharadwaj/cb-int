"""Design a pub-sub message broker: an IN-MEMORY, single-process broker with topics, partitions,
consumer groups and committed offsets (the Kafka model, without disks or a network).

Mirrors code/29-pub-sub/PubSubBroker.java and page 29 (Design a pub-sub message broker).
- Message, ConsumerRecord   what a producer sends (key, value, headers) and what a consumer gets back.
- Partition                 an append-only log. Appends take the partition's own lock; the offset is the
                            length read under that lock. Reads take no lock: they read the published length.
- Topic                     a fixed list of partitions, plus the push subscribers (observer).
- Partitioner               strategy: HashPartitioner hashes the key with FNV-1a (the same numbers as the
                            Java file and the page's widgets) and sends messages without a key round robin.
- Producer                  send(topic, key, value) -> RecordMetadata.
- OffsetStore               committed offsets per (group, topic, partition): "the next offset to read".
- PartitionAssignor         strategy: range_assignor, round_robin_assignor.
- ConsumerGroup             members, assignment and generation. A commit from an older generation is refused.
- Consumer                  pull: poll(max), commit(). One thread per Consumer object.
- DeadLetterHandler         decorator: N attempts, then the record goes to a dead-letter topic.
- PushSubscription          push: a bounded queue.Queue per subscriber and its own worker thread.
What differs in Python:
- Never partition with hash(key): Python salts str hashes per process (PYTHONHASHSEED), so the same key
  would land in a different partition after a restart. FNV-1a is stable.
- The GIL makes list.append atomic, but "read the length, store the message, count it" is still three
  steps a thread switch can split, so the partition keeps its lock. Readers read self._size first, then
  slice the list, which only ever grows.
"""
from __future__ import annotations

import threading
import time
import queue
from dataclasses import dataclass, field
from types import MappingProxyType
from typing import Callable, Mapping, Protocol


# ================= messages =================
@dataclass(frozen=True)
class Message:
    key: str | None
    value: str
    headers: Mapping[str, str] = field(default_factory=dict)

    def __post_init__(self):
        object.__setattr__(self, "headers", MappingProxyType(dict(self.headers)))


@dataclass(frozen=True)
class ConsumerRecord:
    topic: str
    partition: int
    offset: int
    message: Message

    @property
    def key(self):
        return self.message.key

    @property
    def value(self):
        return self.message.value


@dataclass(frozen=True)
class RecordMetadata:
    topic: str
    partition: int
    offset: int


# ================= partitioner (strategy) =================
class Partitioner(Protocol):
    def partition(self, key: str | None, partitions: int) -> int: ...


def fnv1a(s: str) -> int:
    h = 0x811C9DC5
    for b in s.encode("utf-8"):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return h


class HashPartitioner:
    """Same key, same partition, as long as the number of partitions does not change."""

    def __init__(self):
        self._next = 0
        self._lock = threading.Lock()

    def partition(self, key: str | None, partitions: int) -> int:
        if key is None:                                  # no key: round robin
            with self._lock:
                n = self._next
                self._next += 1
            return n % partitions
        return fnv1a(key) % partitions


# ================= partition: an append-only log =================
class Partition:
    def __init__(self, topic: str, pid: int):
        self.topic = topic
        self.id = pid
        self._lock = threading.Lock()                   # one lock per partition, not per broker
        self._log: list[Message] = []
        self._size = 0                                  # the published length

    def append(self, m: Message, subscribers) -> ConsumerRecord:
        with self._lock:
            n = self._size                              # the next offset, read under the lock
            self._log.append(m)
            self._size = n + 1                          # readers may now see offset n
            r = ConsumerRecord(self.topic, self.id, n, m)
            for s in subscribers:                       # never blocks; keeps offset order per partition
                s.offer(r)
            return r

    def read(self, start: int, max_records: int) -> list[ConsumerRecord]:
        n = self._size                                  # no lock: appends never wait for readers
        end = min(n, start + max_records)
        return [ConsumerRecord(self.topic, self.id, o, m)
                for o, m in zip(range(start, end), self._log[start:end])]

    def end_offset(self) -> int:
        return self._size


# ================= topic =================
class Topic:
    def __init__(self, name: str, count: int):
        if count < 1:
            raise ValueError("a topic needs at least one partition")
        self.name = name
        self._partitions = tuple(Partition(name, i) for i in range(count))
        self._subscribers: tuple = ()                   # replaced, never changed in place (copy on write)
        self._sub_lock = threading.Lock()

    def partition_count(self) -> int:
        return len(self._partitions)

    def partition(self, p: int) -> Partition:
        return self._partitions[p]

    def append(self, p: int, m: Message) -> ConsumerRecord:
        return self._partitions[p].append(m, self._subscribers)

    def end_offset(self, p: int) -> int:
        return self._partitions[p].end_offset()

    def subscribe(self, s) -> None:
        with self._sub_lock:
            self._subscribers = self._subscribers + (s,)

    def unsubscribe(self, s) -> None:
        with self._sub_lock:
            self._subscribers = tuple(x for x in self._subscribers if x is not s)


# ================= producer =================
class Producer:
    def __init__(self, broker: "Broker", partitioner: Partitioner):
        self._broker = broker
        self._partitioner = partitioner

    def send(self, topic: str, key: str | None, value: str, headers: Mapping[str, str] | None = None) -> RecordMetadata:
        t = self._broker.topic(topic)
        p = self._partitioner.partition(key, t.partition_count())
        r = t.append(p, Message(key, value, headers or {}))
        return RecordMetadata(topic, p, r.offset)


# ================= committed offsets =================
class OffsetStore:
    def __init__(self):
        self._committed: dict[tuple[str, str, int], int] = {}
        self._lock = threading.Lock()

    def commit(self, group: str, topic: str, p: int, next_offset: int) -> None:
        with self._lock:
            self._committed[(group, topic, p)] = next_offset

    def committed(self, group: str, topic: str, p: int) -> int:
        with self._lock:                                 # nothing committed yet: start at the beginning
            return self._committed.get((group, topic, p), 0)


# ================= partition assignment (strategy) =================
PartitionAssignor = Callable[[list[str], int], dict[str, list[int]]]


def range_assignor(members: list[str], partitions: int) -> dict[str, list[int]]:
    """Consecutive blocks: 3 partitions, 2 members -> c1 [0, 1], c2 [2]."""
    out, n, p = {}, len(members), 0
    per, extra = divmod(partitions, n)
    for i, m in enumerate(members):
        take = per + (1 if i < extra else 0)
        out[m] = list(range(p, p + take))
        p += take
    return out


def round_robin_assignor(members: list[str], partitions: int) -> dict[str, list[int]]:
    """Dealt like cards: 3 partitions, 2 members -> c1 [0, 2], c2 [1]."""
    out = {m: [] for m in members}
    for p in range(partitions):
        out[members[p % len(members)]].append(p)
    return out


# ================= consumer group =================
@dataclass(frozen=True)
class Assignment:
    generation: int
    partitions: tuple[int, ...]


class CommitFailedError(RuntimeError):
    pass


class ConsumerGroup:
    def __init__(self, gid: str, topic: Topic, assignor: PartitionAssignor, offsets: OffsetStore):
        self.id = gid
        self.topic = topic
        self._assignor = assignor
        self._offsets = offsets
        self._lock = threading.Lock()
        self._members: list[str] = []
        self._assignment: dict[str, tuple[int, ...]] = {}
        self._generation = 0

    def join(self, member: str) -> None:
        with self._lock:
            if member in self._members:
                raise ValueError(f"{member} is already in {self.id}")
            self._members.append(member)
            self._rebalance()

    def leave(self, member: str) -> None:
        with self._lock:
            if member in self._members:
                self._members.remove(member)
                self._rebalance()

    def _rebalance(self) -> None:                         # called with the group's lock held
        self._generation += 1
        ms = sorted(self._members)
        got = self._assignor(ms, self.topic.partition_count()) if ms else {}
        self._assignment = {m: tuple(ps) for m, ps in got.items()}

    def assignment_of(self, member: str) -> Assignment:
        with self._lock:
            return Assignment(self._generation, self._assignment.get(member, ()))

    def commit(self, member: str, member_generation: int, positions: dict[int, int]) -> None:
        with self._lock:
            if member_generation != self._generation or member not in self._members:
                raise CommitFailedError(f"{member} has generation {member_generation}, the group is at {self._generation}")
            for p, nxt in positions.items():
                self._offsets.commit(self.id, self.topic.name, p, nxt)

    def committed(self, p: int) -> int:
        return self._offsets.committed(self.id, self.topic.name, p)

    def lag(self) -> int:
        return sum(self.topic.end_offset(p) - self.committed(p) for p in range(self.topic.partition_count()))

    def generation(self) -> int:
        with self._lock:
            return self._generation

    def assignment(self) -> dict[str, list[int]]:
        with self._lock:
            return {m: list(ps) for m, ps in sorted(self._assignment.items())}


# ================= consumer (pull) =================
Handler = Callable[[ConsumerRecord], None]


class Consumer:
    def __init__(self, cid: str, group: ConsumerGroup):
        self.id = cid
        self.group = group
        self._generation = -1
        self._owned: tuple[int, ...] = ()
        self._position: dict[int, int] = {}           # next offset to read, per owned partition
        self._start = 0
        group.join(cid)

    def poll(self, max_records: int) -> list[ConsumerRecord]:
        a = self.group.assignment_of(self.id)
        if a.generation != self._generation:          # a rebalance happened: start again from the committed offsets
            self._generation = a.generation
            self._owned = a.partitions
            self._position = {p: self.group.committed(p) for p in self._owned}
        out: list[ConsumerRecord] = []
        for i in range(len(self._owned)):
            if len(out) >= max_records:
                break
            p = self._owned[(self._start + i) % len(self._owned)]
            got = self.group.topic.partition(p).read(self._position[p], max_records - len(out))
            if got:
                out.extend(got)
                self._position[p] = got[-1].offset + 1
        if self._owned:
            self._start = (self._start + 1) % len(self._owned)
        return out

    def commit(self) -> None:                          # after processing: at-least-once
        self.group.commit(self.id, self._generation, dict(self._position))

    def rewind(self) -> None:
        """Go back to the committed offsets. Without it, the next commit would skip what was read but not processed."""
        self._position = {p: self.group.committed(p) for p in self._owned}

    def consume_once(self, handler: Handler, max_records: int) -> int:
        """Poll, process every record, then commit. A handler that raises stops before the commit: the batch comes again."""
        batch = self.poll(max_records)
        try:
            for r in batch:
                handler(r)
        except Exception:
            self.rewind()
            raise
        if batch:
            self.commit()
        return len(batch)

    def partitions(self) -> list[int]:
        return list(self._owned)

    def close(self) -> None:
        """Leave the group. A crash looks the same to the group: nothing more is committed."""
        self.group.leave(self.id)


# ================= dead letters (decorator around a handler) =================
class DeadLetterHandler:
    def __init__(self, inner: Handler, max_attempts: int, producer: Producer, dead_letter_topic: str):
        self._inner = inner
        self._max = max_attempts
        self._producer = producer
        self._dlt = dead_letter_topic

    def __call__(self, r: ConsumerRecord) -> None:
        last: Exception | None = None
        for _ in range(self._max):
            try:
                self._inner(r)
                return
            except Exception as e:  # noqa: BLE001 - any failure counts as an attempt
                last = e
        self._producer.send(self._dlt, r.key, r.value, {   # park it, with the reason, and move on
            "error": str(last), "source": f"{r.topic}/{r.partition}@{r.offset}", "attempts": str(self._max)})


# ================= push delivery =================
class PushSubscription:
    def __init__(self, name: str, capacity: int, handler: Handler):
        self.name = name
        self._q: queue.Queue = queue.Queue(maxsize=capacity)   # bounded: a slow subscriber cannot eat the heap
        self._handler = handler
        self.delivered = self.dropped = self.failed = 0
        self._count_lock = threading.Lock()
        self._worker = threading.Thread(target=self._run, name=f"push-{name}", daemon=True)
        self._worker.start()

    def offer(self, r: ConsumerRecord) -> None:
        try:
            self._q.put_nowait(r)                          # never blocks the publisher
        except queue.Full:
            with self._count_lock:
                self.dropped += 1

    def queued(self) -> int:
        return self._q.qsize()

    def _run(self) -> None:
        while True:
            r = self._q.get()
            if r is None:
                return
            try:
                self._handler(r)
                with self._count_lock:
                    self.delivered += 1
            except Exception:  # noqa: BLE001
                with self._count_lock:
                    self.failed += 1

    def close(self) -> None:
        try:
            self._q.put_nowait(None)
        except queue.Full:
            pass                                          # the worker is a daemon; it dies with the process


# ================= broker =================
class Broker:
    def __init__(self):
        self._topics: dict[str, Topic] = {}
        self._groups: dict[str, ConsumerGroup] = {}
        self._lock = threading.Lock()
        self.offsets = OffsetStore()

    def create_topic(self, name: str, partitions: int) -> Topic:
        with self._lock:
            t = self._topics.setdefault(name, Topic(name, partitions))
        if t.partition_count() != partitions:
            raise ValueError(f"{name} exists with {t.partition_count()} partitions")
        return t

    def topic(self, name: str) -> Topic:
        t = self._topics.get(name)
        if t is None:
            raise KeyError(f"no topic {name}")
        return t

    def producer(self) -> Producer:
        return Producer(self, HashPartitioner())

    def group(self, gid: str, topic: str, assignor: PartitionAssignor | None = None) -> ConsumerGroup:
        with self._lock:
            g = self._groups.get(gid)
            if g is None:
                g = self._groups[gid] = ConsumerGroup(gid, self.topic(topic), assignor or range_assignor, self.offsets)
        if g.topic.name != topic:
            raise ValueError(f"{gid} reads {g.topic.name}")
        return g

    def consumer(self, gid: str, topic: str, cid: str) -> Consumer:
        return Consumer(cid, self.group(gid, topic))

    def subscribe(self, topic: str, name: str, capacity: int, handler: Handler) -> PushSubscription:
        s = PushSubscription(name, capacity, handler)
        self.topic(topic).subscribe(s)
        return s


# ================= demo and checks =================
def drain(c: Consumer) -> list[ConsumerRecord]:
    out = []
    while batch := c.poll(100):
        out.extend(batch)
    return out


def keys_and_partitions():
    b = Broker()
    b.create_topic("orders", 3)
    prod = b.producer()
    keys = ["alice", "bob", "dave", "ivan"]
    for i in range(12):
        prod.send("orders", keys[i % 4], f"{keys[i % 4]}-{i // 4 + 1}")
    assert prod.send("orders", "alice", "alice-4").partition == 2
    assert prod.send("orders", "dave", "dave-4").partition == 1
    assert prod.send("orders", "ivan", "ivan-4").partition == 0
    parts = []
    for p in range(3):
        rs = b.topic("orders").partition(p).read(0, 100)
        assert [r.offset for r in rs] == list(range(len(rs)))      # offsets 0, 1, 2 ... no gaps
        last: dict[str, int] = {}
        for r in rs:                                                # per-key order
            n = int(r.value.split("-")[1])
            assert n > last.get(r.key, 0), r
            last[r.key] = n
        parts.append(f"P{p} {[r.value for r in rs]}")
    rr = [prod.send("orders", None, f"nokey-{i}").partition for i in range(3)]
    assert rr == [0, 1, 2], rr                                      # no key: round robin
    print("keys -> partitions:", "; ".join(parts), f"; no key: round robin {rr}: OK")


def two_groups():
    b = Broker()
    b.create_topic("orders", 3)
    prod = b.producer()
    for i in range(1, 13):
        prod.send("orders", f"c{i}", f"o{i}")
    billing = b.consumer("billing", "orders", "b1")
    e1, e2 = b.consumer("email", "orders", "e1"), b.consumer("email", "orders", "e2")
    got, g1, g2 = drain(billing), drain(e1), drain(e2)
    assert len(got) == 12 and len(g1) + len(g2) == 12               # each group gets everything
    assert e1.partitions() == [0, 1] and e2.partitions() == [2]
    assert all(r.partition != 2 for r in g1) and all(r.partition == 2 for r in g2)
    assert len({r.value for r in g1} | {r.value for r in g2}) == 12
    billing.commit(); e1.commit(); e2.commit()
    assert b.group("billing", "orders").lag() == 0 and b.group("email", "orders").lag() == 0
    prod.send("orders", "c1", "o13")
    assert b.group("billing", "orders").lag() == 1 and b.group("email", "orders").lag() == 1
    print(f"groups: billing read 12; email e1 {e1.partitions()} read {len(g1)}, e2 {e2.partitions()} read {len(g2)};"
          " separate offsets, lag 1 each after one more message: OK")


def rebalance():
    b = Broker()
    b.create_topic("orders", 3)
    g = b.group("email", "orders", range_assignor)
    e1, e2 = Consumer("e1", g), Consumer("e2", g)
    assert g.generation() == 2 and g.assignment() == {"e1": [0, 1], "e2": [2]}
    e3 = Consumer("e3", g)
    assert g.generation() == 3 and g.assignment() == {"e1": [0], "e2": [1], "e3": [2]}
    e4 = Consumer("e4", g)
    assert g.assignment()["e4"] == []                                 # more members than partitions: one idles
    e4.close()
    e2.close()
    assert g.generation() == 6 and g.assignment() == {"e1": [0, 1], "e3": [2]}
    rr = b.group("audit", "orders", round_robin_assignor)
    Consumer("a1", rr); Consumer("a2", rr)
    assert rr.assignment() == {"a1": [0, 2], "a2": [1]}
    print(f"rebalance: e3 joins -> {{e1: [0], e2: [1], e3: [2]}}, e4 idle, e2 leaves -> {g.assignment()};"
          f" round robin {rr.assignment()}: OK")
    e1.close(); e3.close()


def crash_before_commit():
    b = Broker()
    b.create_topic("payments", 1)
    prod = b.producer()
    for i in range(1, 4):
        prod.send("payments", f"u{i}", f"pay-{i}")
    receipts: dict[str, int] = {}

    def send_receipt(r):
        receipts[r.value] = receipts.get(r.value, 0) + 1

    r1 = b.consumer("receipts", "payments", "r1")
    for r in r1.poll(10):
        send_receipt(r)                                               # processed ...
    r1.close()                                                        # ... and crashed before commit()
    r2 = b.consumer("receipts", "payments", "r2")
    assert r2.consume_once(send_receipt, 10) == 3                     # redelivered from committed offset 0
    assert receipts == {"pay-1": 2, "pay-2": 2, "pay-3": 2}, receipts

    once: dict[str, int] = {}
    seen: set[str] = set()                                            # an idempotent consumer

    def idempotent(r):
        k = f"{r.topic}/{r.partition}@{r.offset}"
        if k not in seen:
            seen.add(k)
            once[r.value] = once.get(r.value, 0) + 1

    i1 = b.consumer("receipts-idem", "payments", "i1")
    for r in i1.poll(10):
        idempotent(r)
    i1.close()
    b.consumer("receipts-idem", "payments", "i2").consume_once(idempotent, 10)
    assert once == {"pay-1": 1, "pay-2": 1, "pay-3": 1}, once
    print(f"at-least-once: crash before commit -> redelivered, receipts {receipts}; idempotent {once}: OK")


def commit_before_process():
    b = Broker()
    b.create_topic("payments", 1)
    prod = b.producer()
    for i in range(1, 4):
        prod.send("payments", f"u{i}", f"pay-{i}")
    r1 = b.consumer("receipts", "payments", "r1")
    batch = r1.poll(10)
    r1.commit()                                                       # committed first ...
    r1.close()                                                        # ... and crashed before processing
    assert len(batch) == 3
    r2 = b.consumer("receipts", "payments", "r2")
    assert r2.poll(10) == []                                          # nothing comes back: 3 receipts never sent
    print("at-most-once: commit, then crash before processing -> 3 messages lost: OK")


def stale_commit():
    b = Broker()
    b.create_topic("orders", 2)
    prod = b.producer()
    for i in range(6):
        prod.send("orders", None, f"o{i}")                            # round robin: 3 per partition
    g = b.group("ship", "orders", range_assignor)
    c1 = Consumer("c1", g)
    assert len(c1.poll(10)) == 6
    c2 = Consumer("c2", g)                                            # rebalance: c1 [0], c2 [1]
    try:
        c1.commit()
        raise AssertionError("stale commit accepted")
    except CommitFailedError:
        pass                                                          # a commit from the old generation is refused
    assert len(c2.poll(10)) == 3 and len(c1.poll(10)) == 3            # both partitions re-read from offset 0
    print(f"stale commit: c2 joined (generation {g.generation()}), c1's commit refused, re-read from offset 0: OK")


def dead_letters():
    b = Broker()
    b.create_topic("payments", 1)
    b.create_topic("payments.dlt", 1)
    prod = b.producer()
    for v in ["ok-1", "flaky", "bad-json", "ok-2"]:
        prod.send("payments", "u1", v)
    tries: dict[str, int] = {}
    done: list[str] = []

    def handler(r):
        tries[r.value] = n = tries.get(r.value, 0) + 1
        if r.value == "bad-json":
            raise ValueError("cannot parse")
        if r.value == "flaky" and n == 1:
            raise TimeoutError("timeout")
        done.append(r.value)

    bare = b.consumer("bare", "payments", "x1")                       # no dead-letter decorator around it
    seen: list[str] = []
    down = [True]

    def once(r):
        if down[0]:
            down[0] = False
            raise RuntimeError("db down")
        seen.append(r.value)

    try:
        bare.consume_once(once, 10)
        raise AssertionError("the failure must reach the caller")
    except RuntimeError:
        pass                                                          # nothing was committed
    assert bare.consume_once(once, 10) == 4 and len(seen) == 4        # the same consumer gets the whole batch again
    c = b.consumer("pay", "payments", "c1")
    assert c.consume_once(DeadLetterHandler(handler, 3, prod, "payments.dlt"), 10) == 4
    assert done == ["ok-1", "flaky", "ok-2"] and tries["flaky"] == 2 and tries["bad-json"] == 3
    dead = b.topic("payments.dlt").partition(0).read(0, 10)
    assert len(dead) == 1 and dead[0].value == "bad-json"
    assert dict(dead[0].message.headers) == {"error": "cannot parse", "source": "payments/0@2", "attempts": "3"}
    assert b.group("pay", "payments").lag() == 0
    print(f"dead letters: flaky passed on attempt 2, bad-json -> payments.dlt {dict(dead[0].message.headers)}: OK")


def push_vs_pull():
    b = Broker()
    b.create_topic("prices", 1)
    prod = b.producer()
    entered, release = threading.Event(), threading.Event()
    fast_got = [0]
    lock = threading.Lock()

    def fast_handler(r):
        with lock:
            fast_got[0] += 1

    def slow_handler(r):
        entered.set()
        release.wait()

    fast = b.subscribe("prices", "fast", 64, fast_handler)
    slow = b.subscribe("prices", "slow", 4, slow_handler)
    puller = b.consumer("charts", "prices", "p1")
    prod.send("prices", "AAPL", "p-1")
    assert entered.wait(5)                                            # the slow subscriber is stuck in its handler
    for i in range(2, 21):
        prod.send("prices", "AAPL", f"p-{i}")
    assert slow.queued() == 4 and slow.dropped == 15, (slow.queued(), slow.dropped)
    deadline = time.monotonic() + 5
    while fast_got[0] < 20 and time.monotonic() < deadline:
        time.sleep(0.001)
    assert fast_got[0] == 20 and fast.dropped == 0                    # the fast one is not held back
    assert b.group("charts", "prices").lag() == 20                    # pull: nothing lost, it is behind
    assert len(drain(puller)) == 20
    release.set()
    fast.close(); slow.close()
    print("push vs pull: slow push subscriber stuck -> queue 4 full, 15 dropped; fast got 20;"
          " pull consumer lag 20, then read all 20: OK")


# ---------- real threads ----------
def appends_from_many_threads():
    producers, per, partitions = 8, 1000, 4
    b = Broker()
    b.create_topic("load", partitions)
    go = threading.Barrier(producers)

    def run(me):
        prod = b.producer()
        go.wait()
        for j in range(per):
            prod.send("load", f"t{me}-k{j % 5}", f"{me}:{j}")

    ts = [threading.Thread(target=run, args=(p,)) for p in range(producers)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    seen, total = set(), 0
    for p in range(partitions):
        rs = b.topic("load").partition(p).read(0, 10**9)
        total += len(rs)
        last: dict[str, int] = {}
        for i, r in enumerate(rs):
            assert r.offset == i and r.message is not None           # contiguous offsets
            assert r.value not in seen, f"duplicate {r.value}"
            seen.add(r.value)
            j = int(r.value.split(":")[1])
            assert j > last.get(r.key, -1), f"key order broken for {r.key}"
            last[r.key] = j
    assert total == producers * per == len(seen)
    print(f"threads, appends: {producers} producers x {per} -> {total} in the log, contiguous, none lost or doubled,"
          " per-key order kept: OK")


def group_consumes_each_once():
    producers, per, partitions, consumers = 4, 1000, 6, 3
    total = producers * per
    b = Broker()
    b.create_topic("work", partitions)
    g = b.group("workers", "work", range_assignor)
    cs = [Consumer(f"w{i}", g) for i in range(1, consumers + 1)]     # all join before the start: no rebalance
    processed: dict[str, int] = {}
    plock = threading.Lock()
    count = [0]
    order_errors = [0]
    go = threading.Barrier(producers + consumers)
    deadline = time.monotonic() + 30

    def produce(me):
        prod = b.producer()
        go.wait()
        for j in range(per):
            prod.send("work", f"t{me}-k{j % 7}", f"{me}:{j}")

    def consume(c: Consumer):
        last: dict[str, int] = {}
        go.wait()
        while True:
            with plock:
                if count[0] >= total:
                    return
            if time.monotonic() > deadline:
                return
            batch = c.poll(50)
            if not batch:
                time.sleep(0.0002)
                continue
            with plock:
                for r in batch:
                    processed[r.value] = processed.get(r.value, 0) + 1
            for r in batch:
                j = int(r.value.split(":")[1])
                if j <= last.get(r.key, -1):
                    order_errors[0] += 1
                last[r.key] = j
            c.commit()                                                # after processing
            with plock:
                count[0] += len(batch)

    ts = [threading.Thread(target=produce, args=(p,)) for p in range(producers)]
    ts += [threading.Thread(target=consume, args=(c,)) for c in cs]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    assert count[0] == total, count[0]
    assert len(processed) == total and all(n == 1 for n in processed.values())   # every message exactly once
    assert order_errors[0] == 0 and g.lag() == 0
    print(f"threads, group: {producers} producers x {per} while {consumers} consumers poll, process, commit ->"
          f" each of {total} processed once, per-key order kept, lag 0: OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    keys_and_partitions()
    two_groups()
    rebalance()
    crash_before_commit()
    commit_before_process()
    stale_commit()
    dead_letters()
    push_vs_pull()
    appends_from_many_threads()
    group_consumes_each_once()
    print("pub_sub_broker: OK")
