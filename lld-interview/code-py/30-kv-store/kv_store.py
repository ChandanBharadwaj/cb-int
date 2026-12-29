"""Design an in-memory key-value store with transactions: a small store library for one process.

Mirrors code/30-kv-store/KVStore.java and page 30 (Design an in-memory key-value store).
- Store            what callers see (a typing.Protocol): get, set (with an optional time to live), delete,
                   expire, begin() for a transaction, snapshot() for a consistent read-only view.
- MemoryStore      each key holds a chain of immutable Versions (value, expiry deadline, commit number).
                   A write never changes a Version: it puts a new one in front (copy-on-write per key).
                   Snapshots and transactions register the commit number they read at and then read
                   without the lock; old versions they need are kept until they close.
- Command          SetCmd and DeleteCmd: one write as an object. apply_to(dict) returns the command that
                   undoes it (the undo-log design); transactions buffer them; the log records them.
- Transaction      a stack of write-sets, one per BEGIN. COMMIT of an inner level merges into the level
                   below; COMMIT of the outermost level is optimistic: the store checks that no key the
                   transaction read has changed since, or raises ConflictError. transact() retries.
- Snapshot         a memento: a commit number plus a time. save() gives a SavedSnapshot (a backup).
- ExpiryPolicy     strategy: the deadline a write gets. Expiry is lazy on read, plus sweep() (page 26).
- Clock            injected time; FakeClock for tests.
- AppendOnlyLog    MemoryDisk (a fake disk that can tear a write in half) and ChecksumLog, a decorator
                   that adds a CRC32 to every record and ignores a torn tail when reading.
- UndoLogDb        the classic single-client design: writes change the dict at once; each open
                   transaction keeps an undo log. Same outputs as the real store.
What differs in Python:
- The standard library has no read-write lock, so short reads and commits share one threading.Lock.
  Under the GIL, a read lock would let little run in parallel anyway.
- A snapshot copies the list of (key, chain) pairs under the lock, because a dict must not change size
  while another thread iterates it. That copy holds references only; the values are read afterwards,
  without the lock, from the immutable version chains.
- zlib.crc32 gives the same checksum as java.util.zip.CRC32, so both write the same log lines.
"""
from __future__ import annotations

import random
import threading
import time
import zlib
from collections.abc import Callable
from dataclasses import dataclass
from enum import Enum
from typing import Protocol, TypeVar

T = TypeVar("T")


# ================= time and expiry =================
class Clock(Protocol):
    def millis(self) -> int: ...


class SystemClock:
    def millis(self) -> int:
        return time.time_ns() // 1_000_000


class FakeClock:
    def __init__(self) -> None:
        self._now = 1_000

    def millis(self) -> int:
        return self._now

    def advance(self, ms: int) -> None:
        self._now += ms


# Strategy: the deadline (epoch millis) a SET gets; 0 means it never expires.
ExpiryPolicy = Callable[["SetCmd", int], int]


def explicit_only(cmd: SetCmd, now: int) -> int:
    return now + cmd.ttl_millis if cmd.ttl_millis > 0 else 0


def default_ttl(ms: int) -> ExpiryPolicy:
    return lambda cmd, now: now + (cmd.ttl_millis if cmd.ttl_millis > 0 else ms)


# ================= commands =================
@dataclass(frozen=True)
class SetCmd:
    key: str
    value: str
    ttl_millis: int = 0

    def apply_to(self, data: dict[str, str]) -> Command:
        old = data.get(self.key)
        data[self.key] = self.value
        return DeleteCmd(self.key) if old is None else SetCmd(self.key, old)


@dataclass(frozen=True)
class DeleteCmd:
    key: str

    def apply_to(self, data: dict[str, str]) -> Command:
        old = data.pop(self.key, None)
        return DeleteCmd(self.key) if old is None else SetCmd(self.key, old)   # deleting nothing: undo is a no-op


Command = SetCmd | DeleteCmd


# ================= versions =================
@dataclass(frozen=True)
class Version:
    """One version of one key. Never changed: a write puts a NEW version in front. value None is a deletion."""
    value: str | None
    expires_at: int
    seq: int
    older: Version | None

    def live_at(self, now: int) -> bool:
        return self.value is not None and (self.expires_at == 0 or now < self.expires_at)

    def visible_at(self, read_seq: int) -> Version | None:   # the newest version committed at or before read_seq
        v: Version | None = self
        while v is not None and v.seq > read_seq:
            v = v.older
        return v

    def length(self) -> int:
        n, v = 0, self
        while v is not None:
            n, v = n + 1, v.older
        return n


class ConflictError(Exception):
    def __init__(self, key: str) -> None:
        super().__init__(f"conflict on key {key}: it changed after this transaction read it")
        self.key = key


@dataclass(frozen=True)
class ReadMark:
    seq: int
    live: bool


# ================= the write-ahead log =================
class AppendOnlyLog(Protocol):
    def append(self, record: str) -> None: ...
    def read_all(self) -> list[str]: ...
    def truncate(self, records: int) -> None: ...       # keep only the first records


class MemoryDisk:
    """A fake disk: lines of text. crash_during_next_write() makes the next append stop halfway."""

    def __init__(self) -> None:
        self._text: list[str] = []
        self._tear_next = False
        self._lock = threading.Lock()

    def append(self, record: str) -> None:
        with self._lock:
            line = record + "\n"
            if self._tear_next:
                self._tear_next = False
                self._text.append(line[: len(line) // 2])
                raise RuntimeError("crash: the process died halfway through a write")
            self._text.append(line)

    def crash_during_next_write(self) -> None:
        with self._lock:
            self._tear_next = True

    def read_all(self) -> list[str]:
        with self._lock:
            whole = "".join(self._text)
        lines = whole.split("\n")
        return lines[:-1] if lines[-1] == "" else lines   # a torn last line has no newline

    def truncate(self, records: int) -> None:
        with self._lock:
            whole = "".join(self._text).split("\n")
            self._text = [line + "\n" for line in whole[:records]]


class ChecksumLog:
    """Decorator: a CRC32 in front of every record; reading stops at the first record whose checksum fails."""

    def __init__(self, inner: AppendOnlyLog) -> None:
        self._inner = inner

    @staticmethod
    def crc(s: str) -> str:
        return f"{zlib.crc32(s.encode('utf-8')):08x}"

    def append(self, record: str) -> None:
        self._inner.append(self.crc(record) + " " + record)

    def read_all(self) -> list[str]:
        out = []
        for line in self._inner.read_all():
            if line.find(" ") != 8 or line[:8] != self.crc(line[9:]):
                break                                   # torn or corrupt: stop here
            out.append(line[9:])
        return out

    def truncate(self, records: int) -> None:
        self._inner.truncate(records)


class NoLog:                                            # null object: a store without a log
    def append(self, record: str) -> None:
        pass

    def read_all(self) -> list[str]:
        return []

    def truncate(self, records: int) -> None:
        pass


def escape(s: str) -> str:
    return s.replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n")


def unescape(s: str) -> str:
    out, i = [], 0
    while i < len(s):
        c = s[i]
        if c == "\\" and i + 1 < len(s):
            i += 1
            n = s[i]
            out.append("\t" if n == "t" else "\n" if n == "n" else n)
        else:
            out.append(c)
        i += 1
    return "".join(out)


def encode(seq: int, ops: list[tuple[str, ...]]) -> str:
    """One record per committed transaction: seq, then SET key value deadline / DEL key, tab-separated."""
    return "\t".join([str(seq)] + [escape(part) for op in ops for part in op])


# ================= the store =================
class Store(Protocol):
    def get(self, key: str) -> str | None: ...
    def set(self, key: str, value: str, ttl_millis: int = 0) -> None: ...
    def delete(self, key: str) -> bool: ...
    def expire(self, key: str, ttl_millis: int) -> bool: ...
    def begin(self) -> Transaction: ...
    def snapshot(self) -> Snapshot: ...


@dataclass(frozen=True)
class Saved:
    value: str
    expires_at: int


@dataclass(frozen=True)
class SavedSnapshot:
    """A snapshot written out: what a backup job stores, and what recovery starts from."""
    seq: int
    entries: dict[str, Saved]


def prune(chain: Version | None, readers_desc: list[int]) -> Version | None:
    """Keep only the versions an open reader still needs: for each reader, the newest version at or below its
    commit number. So a chain has at most (open readers + 1) versions. readers_desc: newest first."""
    keep: list[Version] = []
    i, v = 0, chain
    while v is not None and i < len(readers_desc):
        needed = False
        while i < len(readers_desc) and readers_desc[i] >= v.seq:
            needed, i = True, i + 1
        if needed:
            keep.append(v)
        v = v.older
    out: Version | None = None
    for v in reversed(keep):
        out = Version(v.value, v.expires_at, v.seq, out)
    return out


class MemoryStore:
    def __init__(self, clock: Clock | None = None, expiry: ExpiryPolicy = explicit_only,
                 log: AppendOnlyLog | None = None) -> None:
        self._data: dict[str, Version] = {}
        self._lock = threading.Lock()              # short reads, commits, registrations
        self._readers: dict[int, int] = {}         # commit number -> open snapshots and transactions
        self._seq = 0
        self.clock = clock or SystemClock()
        self._expiry = expiry
        self._log = log or NoLog()
        self.conflicts = 0

    # ---------- short reads ----------
    def get(self, key: str) -> str | None:
        with self._lock:
            v = self._data.get(key)
            return v.value if v is not None and v.live_at(self.clock.millis()) else None

    def get_all(self, *keys: str) -> dict[str, str | None]:
        """Several keys under ONE lock: never half of a commit."""
        with self._lock:
            now = self.clock.millis()
            out = {}
            for k in keys:
                v = self._data.get(k)
                out[k] = v.value if v is not None and v.live_at(now) else None
            return out

    # ---------- writes: each is a one-command transaction ----------
    def set(self, key: str, value: str, ttl_millis: int = 0) -> None:
        with self.begin() as tx:                   # a blind write: no reads, never conflicts
            tx.set(key, value, ttl_millis)
            tx.commit()

    def delete(self, key: str) -> bool:
        return self.transact(lambda tx: tx.delete(key), 100)

    def expire(self, key: str, ttl_millis: int) -> bool:
        return self.transact(lambda tx: tx.expire(key, ttl_millis), 100)

    def transact(self, work: Callable[[Transaction], T], max_attempts: int) -> T:
        """Run work in a transaction; on a conflict, start again with fresh reads (optimistic retry)."""
        attempt = 0
        while True:
            attempt += 1
            tx = self.begin()
            try:
                result = work(tx)
                tx.commit()
                return result
            except ConflictError:
                if attempt >= max_attempts:
                    raise
            finally:
                tx.close()

    # ---------- long reads: register a commit number, then read without the lock ----------
    def _register(self) -> int:
        with self._lock:
            self._readers[self._seq] = self._readers.get(self._seq, 0) + 1
            return self._seq

    def unregister(self, at: int) -> None:
        with self._lock:
            n = self._readers.get(at, 0)
            if n <= 1:
                self._readers.pop(at, None)
            else:
                self._readers[at] = n - 1

    def _open_readers(self) -> list[int]:         # call with the lock held; newest first
        return sorted(self._readers, reverse=True)

    def begin(self) -> Transaction:
        return Transaction(self, self._register())

    def snapshot(self) -> Snapshot:
        return Snapshot(self, self._register(), self.clock.millis())

    def read_at(self, key: str, at: int, reads: dict[str, ReadMark]) -> str | None:
        head = self._data.get(key)                # a single dict lookup is atomic under the GIL
        v = head.visible_at(at) if head is not None else None
        live = v is not None and v.live_at(self.clock.millis())
        reads.setdefault(key, ReadMark(v.seq if v is not None else 0, live))
        return v.value if live else None

    # ---------- commit: validate, log, install, publish ----------
    def commit(self, tx: Transaction, reads: dict[str, ReadMark], writes: list[Command]) -> None:
        with self._lock:
            now = self.clock.millis()
            for key, mark in reads.items():                                    # 1. optimistic check
                head = self._data.get(key)
                head_seq = head.seq if head is not None else 0
                live = head is not None and head.live_at(now)
                if head_seq != mark.seq or live != mark.live:
                    self.conflicts += 1
                    raise ConflictError(key)
            if not writes:
                return
            nxt = self._seq + 1
            ops: list[tuple[str, ...]] = []
            for c in writes:
                match c:
                    case SetCmd(key=k, value=v):
                        ops.append(("SET", k, v, str(self._expiry(c, now))))
                    case DeleteCmd(key=k):
                        ops.append(("DEL", k))
            self._log.append(encode(nxt, ops))                                 # 2. write-ahead: log first
            tx.release_locked()                                                # its own start no longer holds old versions
            self._apply(nxt, ops)                                              # 3. install new versions
            self._seq = nxt                                                    # 4. publish (still under the lock)

    def _apply(self, at: int, ops: list[tuple[str, ...]]) -> None:
        keep = self._open_readers()
        for op in ops:
            key = op[1]
            old = self._data.get(key)
            if op[0] == "SET":
                self._data[key] = Version(op[2], int(op[3]), at, prune(old, keep))
            elif old is not None:
                rest = prune(old, keep)
                if rest is None:
                    del self._data[key]                                        # nobody needs the old value
                else:
                    self._data[key] = Version(None, 0, at, rest)               # a tombstone hides it from new readers

    def sweep(self) -> int:
        """The cleaner's job (page 26): expired keys become deletions; versions no reader needs are dropped."""
        with self._lock:
            now, keep, nxt, expired = self.clock.millis(), self._open_readers(), self._seq + 1, 0
            for key, head in list(self._data.items()):
                if head.value is not None and not head.live_at(now):
                    expired += 1
                    rest = prune(head, keep)
                    if rest is None:
                        del self._data[key]
                    else:
                        self._data[key] = Version(None, 0, nxt, rest)
                    continue
                kept = Version(head.value, head.expires_at, head.seq, prune(head.older, keep))
                if kept.value is None and kept.older is None:
                    del self._data[key]                                        # a tombstone nobody needs
                elif kept.length() < head.length():
                    self._data[key] = kept
            if expired:
                self._seq = nxt                     # expiry is not logged: the deadline is in the log already
            return expired

    def versions_kept(self) -> int:
        with self._lock:
            return sum(v.length() for v in self._data.values())

    def last_commit(self) -> int:
        with self._lock:
            return self._seq

    def chains(self) -> list[tuple[str, Version]]:
        with self._lock:                            # references only; read the chains after the lock
            return list(self._data.items())

    @staticmethod
    def recover(base: SavedSnapshot, log: AppendOnlyLog, clock: Clock, expiry: ExpiryPolicy = explicit_only) -> MemoryStore:
        """Recovery after a crash: load the last saved snapshot, then replay every log record after it."""
        s = MemoryStore(clock, expiry, log)
        for k, saved in base.entries.items():
            s._data[k] = Version(saved.value, saved.expires_at, base.seq, None)
        s._seq = base.seq
        whole = log.read_all()                      # ChecksumLog stops before a torn record
        log.truncate(len(whole))                    # cut the torn tail, or the next commit is glued to it
        for rec in whole:
            parts = rec.split("\t")
            at = int(parts[0])
            if at <= s._seq:
                continue                            # already inside the snapshot
            ops: list[tuple[str, ...]] = []
            i = 1
            while i < len(parts):
                if parts[i] == "SET":
                    ops.append(("SET", unescape(parts[i + 1]), unescape(parts[i + 2]), parts[i + 3]))
                    i += 4
                else:
                    ops.append(("DEL", unescape(parts[i + 1])))
                    i += 2
            s._apply(at, ops)
            s._seq = at
        return s


# ================= transactions =================
class TxState(Enum):
    ACTIVE = "active"
    COMMITTED = "committed"
    ROLLED_BACK = "rolled back"
    ABORTED = "aborted"


class Transaction:
    def __init__(self, store: MemoryStore, start_seq: int) -> None:
        self._store = store
        self.start_seq = start_seq
        self._reads: dict[str, ReadMark] = {}
        self._levels: list[dict[str, Command]] = [{}]      # the last item is the top of the stack
        self.state = TxState.ACTIVE
        self._registered = True

    def __enter__(self) -> Transaction:
        return self

    def __exit__(self, *exc: object) -> None:
        self.close()

    def depth(self) -> int:
        return len(self._levels)

    def get(self, key: str) -> str | None:
        self._active()
        for level in reversed(self._levels):              # own writes first, newest level first
            c = level.get(key)
            if c is not None:
                return c.value if isinstance(c, SetCmd) else None
        return self._store.read_at(key, self.start_seq, self._reads)

    def set(self, key: str, value: str, ttl_millis: int = 0) -> None:
        self._active()
        self._levels[-1][key] = SetCmd(key, value, ttl_millis)

    def delete(self, key: str) -> bool:
        had = self.get(key) is not None
        self._levels[-1][key] = DeleteCmd(key)
        return had

    def expire(self, key: str, ttl_millis: int) -> bool:   # read the value, write it back with a deadline
        v = self.get(key)
        if v is None:
            return False
        self.set(key, v, ttl_millis)
        return True

    def begin(self) -> int:
        """Nested BEGIN: a new, empty write-set on top."""
        self._active()
        self._levels.append({})
        return len(self._levels)

    def commit(self) -> int:
        """Inner level: merge into the level below. Outermost: commit to the store. Returns the depth left."""
        self._active()
        if len(self._levels) > 1:
            top = self._levels.pop()
            self._levels[-1].update(top)
            return len(self._levels)
        try:
            self._store.commit(self, self._reads, list(self._levels[-1].values()))
            self.state = TxState.COMMITTED
        except ConflictError:
            self.state = TxState.ABORTED
            raise
        finally:
            if self.state is not TxState.ACTIVE:
                self.release()
        return 0

    def rollback(self) -> int:
        """Throw away the innermost level's writes. Returns the depth left."""
        self._active()
        self._levels.pop()
        if not self._levels:
            self.state = TxState.ROLLED_BACK
            self.release()
        return len(self._levels)

    def close(self) -> None:
        if self.state is TxState.ACTIVE:
            self.state = TxState.ROLLED_BACK
            self._levels.clear()
            self.release()

    def release(self) -> None:
        if self._registered:
            self._registered = False
            self._store.unregister(self.start_seq)

    def release_locked(self) -> None:                     # called by the store with its lock held
        if self._registered:
            self._registered = False
            st = self._store
            n = st._readers.get(self.start_seq, 0)
            if n <= 1:
                st._readers.pop(self.start_seq, None)
            else:
                st._readers[self.start_seq] = n - 1

    def _active(self) -> None:
        if self.state is not TxState.ACTIVE:
            raise RuntimeError(f"transaction is {self.state.value}")


# ================= snapshots =================
class Snapshot:
    """A memento: "the store as of commit seq, at time taken_at". Reads take no lock."""

    def __init__(self, store: MemoryStore, seq: int, taken_at: int) -> None:
        self._store = store
        self.seq = seq
        self.taken_at = taken_at
        self._open = True

    def __enter__(self) -> Snapshot:
        return self

    def __exit__(self, *exc: object) -> None:
        self.close()

    def get(self, key: str) -> str | None:
        head = self._store._data.get(key)
        v = head.visible_at(self.seq) if head is not None else None
        return v.value if v is not None and v.live_at(self.taken_at) else None

    def _visible(self) -> list[tuple[str, Version]]:
        out = []
        for key, head in self._store.chains():
            v = head.visible_at(self.seq)
            if v is not None and v.live_at(self.taken_at):
                out.append((key, v))
        return sorted(out, key=lambda kv: kv[0])

    def entries(self) -> dict[str, str]:
        return {k: v.value for k, v in self._visible() if v.value is not None}

    def save(self) -> SavedSnapshot:
        return SavedSnapshot(self.seq, {k: Saved(v.value, v.expires_at) for k, v in self._visible() if v.value is not None})

    def close(self) -> None:
        if self._open:
            self._open = False
            self._store.unregister(self.seq)


# ================= consoles: the classic interview script =================
class StoreConsole:
    """The real store behind the text protocol: one Transaction (with nested levels) while BEGIN is open."""

    def __init__(self, store: MemoryStore) -> None:
        self._store = store
        self._tx: Transaction | None = None

    def run(self, line: str) -> str:
        p = line.split()
        cmd, tx, s = p[0].upper(), self._tx, self._store
        if cmd == "SET":
            (tx.set if tx else s.set)(p[1], p[2])
            return "OK"
        if cmd == "GET":
            v = tx.get(p[1]) if tx else s.get(p[1])
            return "(nil)" if v is None else v
        if cmd == "DELETE":
            return "1" if (tx.delete(p[1]) if tx else s.delete(p[1])) else "0"
        if cmd == "BEGIN":
            if tx is None:
                self._tx = s.begin()
            else:
                tx.begin()
            return "OK"
        if cmd in ("ROLLBACK", "COMMIT"):
            if tx is None:
                return "NO TRANSACTION"
            if (tx.rollback() if cmd == "ROLLBACK" else tx.commit()) == 0:
                self._tx = None
            return "OK"
        return "ERR unknown command"


class UndoLogDb:
    """The classic single-client design: change the dict at once; each open transaction keeps an undo log."""

    def __init__(self) -> None:
        self._data: dict[str, str] = {}
        self._undo: list[list[Command]] = []           # one undo log per open level; the last is the top

    def _write(self, c: Command) -> None:
        inverse = c.apply_to(self._data)
        if self._undo:
            self._undo[-1].append(inverse)

    def run(self, line: str) -> str:
        p = line.split()
        cmd = p[0].upper()
        if cmd == "SET":
            self._write(SetCmd(p[1], p[2]))
            return "OK"
        if cmd == "GET":
            return self._data.get(p[1], "(nil)")
        if cmd == "DELETE":
            had = p[1] in self._data
            self._write(DeleteCmd(p[1]))
            return "1" if had else "0"
        if cmd == "BEGIN":
            self._undo.append([])
            return "OK"
        if cmd == "ROLLBACK":
            if not self._undo:
                return "NO TRANSACTION"
            for c in reversed(self._undo.pop()):        # newest first
                c.apply_to(self._data)
            return "OK"
        if cmd == "COMMIT":
            if not self._undo:
                return "NO TRANSACTION"
            log = self._undo.pop()
            if self._undo:
                self._undo[-1].extend(log)              # the parent can still undo these
            return "OK"
        return "ERR unknown command"


# ================= demo and checks =================
def crud() -> None:
    s = MemoryStore()
    s.set("user:1", "asha")
    s.set("user:2", "ravi")
    assert s.get("user:1") == "asha"
    s.set("user:1", "asha k")
    assert s.get("user:1") == "asha k"
    assert s.delete("user:2") and not s.delete("user:2") and s.get("user:2") is None
    assert s.get("nobody") is None
    print("crud: set, overwrite, get, delete (true, then false), missing key -> None: OK")


def ttl() -> None:
    clock = FakeClock()
    s = MemoryStore(clock)
    s.set("otp:42", "913204", 5_000)
    s.set("name", "asha")
    clock.advance(4_999)
    assert s.get("otp:42") == "913204"
    clock.advance(1)
    assert s.get("otp:42") is None                  # lazy: expired on read, still in the dict
    assert s.expire("name", 1_000) and not s.expire("otp:42", 1_000)
    clock.advance(1_000)
    assert s.get("name") is None
    swept = s.sweep()
    assert swept == 2 and s.versions_kept() == 0, (swept, s.versions_kept())
    sessions = MemoryStore(clock, default_ttl(30_000))
    sessions.set("session:a", "u1")
    clock.advance(30_000)
    assert sessions.get("session:a") is None
    print(f"ttl: otp lives 5000 ms (there at 4999, gone at 5000), expire() on a live key, sweep removed {swept}; "
          "default-ttl policy expires sessions after 30000 ms: OK")


SCRIPT = ["SET a 10", "BEGIN", "SET a 20", "GET a", "BEGIN", "SET a 30", "DELETE b", "GET a", "ROLLBACK", "GET a",
          "COMMIT", "GET a", "ROLLBACK",
          "BEGIN", "SET x 1", "BEGIN", "SET y 2", "COMMIT", "GET y", "ROLLBACK", "GET x", "GET y",
          "BEGIN", "DELETE a", "GET a", "COMMIT", "GET a"]
EXPECTED = ["OK", "OK", "OK", "20", "OK", "OK", "0", "30", "OK", "20",
            "OK", "20", "NO TRANSACTION",
            "OK", "OK", "OK", "OK", "OK", "2", "OK", "(nil)", "(nil)",
            "OK", "1", "(nil)", "OK", "(nil)"]


def nested_script() -> None:
    for console in (StoreConsole(MemoryStore()), UndoLogDb()):
        out = [console.run(line) for line in SCRIPT]
        assert out == EXPECTED, (type(console).__name__, out)
    print("nested script: SET a 10, BEGIN, SET a 20, BEGIN, SET a 30, ROLLBACK -> GET a = 20, COMMIT -> 20, "
          f"extra ROLLBACK -> NO TRANSACTION; inner COMMIT then outer ROLLBACK drops x and y; same {len(SCRIPT)} "
          "outputs from the write-set store and the undo-log design: OK")


def isolation() -> None:
    s = MemoryStore()
    s.set("x", "10")
    a = s.begin()
    a.set("x", "11")
    assert a.get("x") == "11"                       # a transaction sees its own writes
    assert s.get("x") == "10"                       # nobody else sees them before COMMIT
    a.commit()
    assert s.get("x") == "11" and a.state is TxState.COMMITTED
    print("isolation: inside the transaction x = 11, outside x = 10 until COMMIT, then 11: OK")


def conflict() -> None:
    s = MemoryStore()
    s.set("x", "10")
    a = s.begin()
    seen = int(a.get("x") or 0)                     # A reads 10 at version 1
    s.set("x", "50")                                # B commits in between: version 2
    a.set("x", str(seen + 1))
    refused = False
    try:
        a.commit()
    except ConflictError as e:
        refused = e.key == "x"
    assert refused and a.state is TxState.ABORTED and s.get("x") == "50"
    attempts = [0]

    def work(tx: Transaction) -> str:
        v = int(tx.get("x") or 0)
        attempts[0] += 1
        if attempts[0] == 1:
            s.set("x", "60")                        # another write sneaks in during the first try
        tx.set("x", str(v + 1))
        return str(v + 1)

    result = s.transact(work, 5)
    assert result == "61" and attempts[0] == 2 and s.get("x") == "61"
    print("optimistic: A read x = 10, B wrote 50, A's commit of 11 refused (no lost update); "
          "transact() retried after a second interfering write and stored 61 on attempt 2: OK")


def snapshot_while_writing() -> None:
    s = MemoryStore()
    for k in "abcd":
        s.set(k, "100")
    snap = s.snapshot()

    def transfer(tx: Transaction) -> None:
        tx.set("a", "90")
        tx.set("b", "110")

    s.transact(transfer, 3)
    s.delete("c")
    s.set("e", "5")
    assert snap.entries() == {"a": "100", "b": "100", "c": "100", "d": "100"}
    assert s.get("a") == "90" and s.get("c") is None
    during = s.versions_kept()
    seen = snap.entries()
    snap.close()
    s.sweep()
    assert during == 8 and s.versions_kept() == 4, (during, s.versions_kept())
    print(f"snapshot: taken at a=b=c=d=100; then a transfer, a delete and a new key; the snapshot still reads {seen} "
          f"({during} versions kept); after close and sweep, {s.versions_kept()} versions: OK")


def wal_replay() -> None:
    clock = FakeClock()
    disk = MemoryDisk()
    log = ChecksumLog(disk)
    s = MemoryStore(clock, explicit_only, log)
    s.set("a", "1")
    s.set("b", "2")
    with s.snapshot() as snap:
        backup = snap.save()                        # the periodic snapshot, at commit 2

    def move(tx: Transaction) -> None:
        tx.set("a", "x\ty")                         # a tab in a value: escaped
        tx.delete("b")

    s.transact(move, 3)
    s.set("otp", "777", 60_000)
    before = s.get_all("a", "b", "otp")
    disk.crash_during_next_write()
    crashed = False

    def lost(tx: Transaction) -> None:
        tx.set("a", "LOST")
        tx.set("c", "LOST")

    try:
        s.transact(lost, 1)
    except RuntimeError:
        crashed = True
    lines = disk.read_all()
    assert crashed and len(lines) == 5 and len(log.read_all()) == 4   # 4 whole records and a torn one
    r = MemoryStore.recover(backup, log, clock)
    assert r.get_all("a", "b", "otp") == before and r.get("c") is None and r.last_commit() == 4
    clock.advance(60_000)
    assert r.get("otp") is None                     # the deadline came back from the log, not a fresh 60 s
    shown = {k: (v.replace("\t", "\\t") if v else v) for k, v in before.items()}
    print(f"wal: backup at commit 2, then 2 more commits, then a crash halfway through commit 5; replay of "
          f"{len(log.read_all())} checksummed records (torn tail ignored) rebuilt {shown}, c never existed: OK")
    print("     a record looks like: " + lines[2].replace("\t", " | "))
    r.set("d", "4")                                 # written after the crash ...
    assert MemoryStore.recover(backup, log, clock).get("d") == "4"    # ... survives the next one


def increments_from_many_threads() -> None:
    s = MemoryStore()
    s.set("counter", "0")
    threads, each = 8, 300
    go = threading.Barrier(threads)

    def add_one(tx: Transaction) -> None:
        tx.set("counter", str(int(tx.get("counter") or 0) + 1))

    def worker() -> None:
        go.wait()
        for _ in range(each):
            s.transact(add_one, 100_000)

    ts = [threading.Thread(target=worker) for _ in range(threads)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    assert s.get("counter") == str(threads * each), s.get("counter")
    print(f"threads, increments: {threads} threads x {each} read-add-write transactions -> counter = "
          f"{s.get('counter')}, none lost ({s.conflicts} conflicts retried, varies): OK")


def readers_never_see_half_a_transfer() -> None:
    s = MemoryStore()
    acct = ["a", "b", "c", "d"]
    for k in acct:
        s.set(k, "1000")
    early = s.snapshot()                            # held open while every transfer below happens
    writers, transfers, readers = 4, 500, 3
    done = threading.Event()
    checks, bad = [0], [0]
    go = threading.Barrier(writers + readers)

    def writer(seed: int) -> None:
        rnd = random.Random(seed)
        go.wait()
        for _ in range(transfers):
            src, dst = rnd.sample(acct, 2)
            amount = rnd.randint(1, 50)

            def move(tx: Transaction) -> None:
                tx.set(src, str(int(tx.get(src) or 0) - amount))
                tx.set(dst, str(int(tx.get(dst) or 0) + amount))

            s.transact(move, 100_000)

    def reader(kind: int) -> None:
        go.wait()
        while not done.is_set():
            if kind == 0:
                total = sum(int(v or 0) for v in s.get_all(*acct).values())       # one lock
            elif kind == 1:
                with s.snapshot() as snap:
                    total = sum(int(v) for v in snap.entries().values())
            else:
                with s.begin() as tx:                                             # reads at its start
                    total = sum(int(tx.get(k) or 0) for k in acct)
            if total != 4000:
                bad[0] += 1
            checks[0] += 1

    ws = [threading.Thread(target=writer, args=(i,)) for i in range(writers)]
    rs = [threading.Thread(target=reader, args=(i,)) for i in range(readers)]
    for t in ws + rs:
        t.start()
    for t in ws:
        t.join()
    done.set()
    for t in rs:
        t.join()
    total = sum(int(v or 0) for v in s.get_all(*acct).values())
    assert bad[0] == 0 and total == 4000 and checks[0] > 0, (bad[0], total)
    assert early.entries() == {k: "1000" for k in acct}
    s.sweep()                                       # drop versions only the finished readers needed
    held = s.versions_kept()                        # per key: the newest version, plus the one the snapshot needs
    early.close()
    s.sweep()
    assert held == 8 and s.versions_kept() == 4, (held, s.versions_kept())
    print(f"threads, transfers: {writers} writers x {transfers} two-key transfers while {readers} readers summed the "
          f"accounts {checks[0]} times (varies) by lock, snapshot and transaction: always 4000; a snapshot held "
          f"throughout still reads 1000 each ({held} versions kept, 4 after it closed): OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    crud()
    ttl()
    nested_script()
    isolation()
    conflict()
    snapshot_while_writing()
    wal_replay()
    increments_from_many_threads()
    readers_never_see_half_a_transfer()
    print("kv_store: OK")
