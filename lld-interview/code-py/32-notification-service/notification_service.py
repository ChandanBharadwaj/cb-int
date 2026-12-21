"""Design a notification service: one service that tells a user something on email, SMS, push and in-app.

Mirrors code/32-notification-service/NotificationService.java and page 32 (Design a notification service).
- NotificationRequest  idempotency key, event type, user, data for the template, optional send time.
- EventType            its Category (SECURITY, TRANSACTIONAL, MARKETING), its channels and a time to live.
- Preferences          per user: channels off, (category, channel) pairs off, quiet hours in the user's zone.
                       SECURITY ignores opt-outs and quiet hours; TRANSACTIONAL ignores quiet hours only.
- TemplateStore        a template per (event type, channel, locale), fallback hi-IN -> hi -> en; render() refuses
                       to send text with a {{hole}} in it.
- Channel              strategy (a typing.Protocol): ProviderChannel (a primary and a secondary Provider, each
                       behind a CircuitBreaker) for EMAIL, SMS and PUSH; InAppChannel (an inbox).
- Provider             adapter around one vendor's API; send() returns Accepted | TempFailure | PermFailure.
- Delivery             one message on one channel; DeliveryStatus and its transition table refuse illegal moves.
- NotificationService  submit(): validate -> dedup (setdefault under a lock) -> preferences -> render -> one
                       DelayQueue per channel; worker threads per channel claim, send, retry with backoff and
                       jitter, fail over, or dead-letter. run_due() does the same on the caller's thread for tests.
- FixedWindowLimiter   per-user caps (marketing per channel per day) and per-channel throughput.
What differs in Python:
- There is no DelayQueue in the standard library, so the file has a small one: heapq plus a threading.Condition.
- The dedup map is a dict guarded by a threading.Lock. dict.setdefault happens to be atomic for str keys in
  CPython, but the lock says what is meant and does not depend on the GIL.
- The sealed SendResult becomes three frozen dataclasses and a match statement.
"""
from __future__ import annotations

import heapq
import itertools
import random
import re
import threading
import time
from dataclasses import dataclass, field
from datetime import datetime, time as dtime, timedelta
from enum import Enum
from typing import Callable, Optional, Protocol, Union
from zoneinfo import ZoneInfo


# ============================== time ==============================
class Clock(Protocol):
    def millis(self) -> int: ...


class SystemClock:
    def __init__(self) -> None:
        self._epoch, self._mono = time.time_ns() // 1_000_000, time.monotonic_ns()

    def millis(self) -> int:                         # never goes back
        return self._epoch + (time.monotonic_ns() - self._mono) // 1_000_000


class FakeClock:
    def __init__(self, start: int) -> None:
        self.now = start

    def millis(self) -> int:
        return self.now


# ============================== requests, users, preferences ==============================
class Category(Enum):
    SECURITY = (True, True)              # OTP, password changed: always sent, at any hour
    TRANSACTIONAL = (False, True)        # order shipped: a channel can be turned off; no quiet hours
    MARKETING = (False, False)           # offers: opt-outs, quiet hours and frequency caps all apply

    def __init__(self, ignores_opt_out: bool, ignores_quiet_hours: bool) -> None:
        self.ignores_opt_out = ignores_opt_out
        self.ignores_quiet_hours = ignores_quiet_hours


@dataclass(frozen=True)
class EventType:
    name: str
    category: Category
    channels: tuple[str, ...]
    ttl_ms: int


@dataclass(frozen=True)
class NotificationRequest:
    idempotency_key: str
    event_type: str
    user_id: int
    data: dict[str, str]
    send_at: int = 0


@dataclass(frozen=True)
class UserProfile:
    id: int
    email: Optional[str]
    phone: Optional[str]
    push_token: Optional[str]
    locale: str
    zone: ZoneInfo


@dataclass
class Preferences:
    channels_off: set[str] = field(default_factory=set)              # "SMS": no SMS at all
    category_channel_off: set[str] = field(default_factory=set)      # "MARKETING:SMS"
    quiet_start: Optional[dtime] = None
    quiet_end: Optional[dtime] = None

    def allows(self, c: Category, channel: str) -> bool:
        return channel not in self.channels_off and f"{c.name}:{channel}" not in self.category_channel_off

    def quiet_until(self, at: int, zone: ZoneInfo) -> int:
        """The first moment at or after `at` that is outside quiet hours, in the user's own time zone."""
        if self.quiet_start is None:
            return at
        t = datetime.fromtimestamp(at / 1000, zone)
        lt = t.time()
        crosses = self.quiet_start > self.quiet_end                   # 22:00 to 08:00
        inside = (lt >= self.quiet_start or lt < self.quiet_end) if crosses else self.quiet_start <= lt < self.quiet_end
        if not inside:
            return at
        day = t.date() + timedelta(days=1) if crosses and lt >= self.quiet_start else t.date()
        return int(datetime.combine(day, self.quiet_end, zone).timestamp() * 1000)


class Users:
    def __init__(self) -> None:
        self._profiles: dict[int, UserProfile] = {}
        self._prefs: dict[int, Preferences] = {}

    def add(self, u: UserProfile) -> Preferences:
        self._profiles[u.id] = u
        p = self._prefs[u.id] = Preferences()
        return p

    def user(self, uid: int) -> Optional[UserProfile]:
        return self._profiles.get(uid)

    def prefs(self, uid: int) -> Preferences:
        return self._prefs[uid]


# ============================== templates ==============================
@dataclass(frozen=True)
class Template:
    event_type: str
    channel: str
    locale: str
    subject: Optional[str]
    body: str


class MissingVariable(Exception):
    pass


VAR = re.compile(r"\{\{(\w+)\}\}")


def render(text: str, data: dict[str, str]) -> str:
    def fill(m: re.Match[str]) -> str:
        if m.group(1) not in data:
            raise MissingVariable(f"missing variable {{{{{m.group(1)}}}}}")   # never send "Hi {{name}}"
        return data[m.group(1)]
    return VAR.sub(fill, text)


class TemplateStore:
    def __init__(self) -> None:
        self._by_key: dict[tuple[str, str, str], Template] = {}

    def add(self, t: Template) -> None:
        self._by_key[(t.event_type, t.channel, t.locale)] = t

    def find(self, type_: str, channel: str, locale: str) -> Optional[Template]:
        """Exact locale, then its language, then English: hi-IN -> hi -> en."""
        for loc in (locale, locale.split("-")[0], "en"):
            t = self._by_key.get((type_, channel, loc))
            if t is not None:
                return t
        return None

    def variables_of(self, type_: str) -> set[str]:
        out: set[str] = set()
        for t in self._by_key.values():
            if t.event_type == type_:
                out |= set(VAR.findall(t.subject or "")) | set(VAR.findall(t.body))
        return out


# ============================== channels and providers ==============================
@dataclass(frozen=True)
class OutboundMessage:
    dedup_key: str
    to: str
    subject: Optional[str]
    body: str
    prefer_provider: Optional[str]


@dataclass(frozen=True)
class Accepted:
    provider: str
    provider_message_id: str


@dataclass(frozen=True)
class TempFailure:
    provider: str
    reason: str
    maybe_sent: bool             # a timeout: the provider may have taken it, so do not use another provider now


@dataclass(frozen=True)
class PermFailure:
    provider: str
    reason: str


SendResult = Union[Accepted, TempFailure, PermFailure]


class Channel(Protocol):
    """Strategy: one way of reaching a person."""
    id: str
    interruptive: bool           # makes a sound: SMS and push respect quiet hours

    def address_of(self, u: UserProfile) -> Optional[str]: ...
    def send(self, m: OutboundMessage) -> SendResult: ...


class Provider(Protocol):
    """Adapter around one vendor's API."""
    name: str

    def send(self, m: OutboundMessage) -> SendResult: ...


class CircuitBreaker:
    """Closed, then open for cool_ms after `threshold` failures in a row, then one probe call (half-open)."""

    def __init__(self, threshold: int, cool_ms: int, clock: Clock) -> None:
        self.threshold, self.cool_ms, self.clock = threshold, cool_ms, clock
        self._failures, self._open_until = 0, 0
        self._lock = threading.Lock()

    def allow(self) -> bool:
        with self._lock:
            now = self.clock.millis()
            if self._failures < self.threshold:
                return True                          # closed
            if now < self._open_until:
                return False                         # open
            self._open_until = now + self.cool_ms    # half-open: this caller is the one probe
            return True

    def success(self) -> None:
        with self._lock:
            self._failures, self._open_until = 0, 0

    def failure(self) -> None:
        with self._lock:
            self._failures += 1
            if self._failures >= self.threshold:
                self._open_until = self.clock.millis() + self.cool_ms

    def is_open(self) -> bool:
        with self._lock:
            return self._failures >= self.threshold and self.clock.millis() < self._open_until


class ProviderChannel:
    """EMAIL, SMS and PUSH: the same failover logic, a different address and providers."""

    def __init__(self, id_: str, interruptive: bool, address: Callable[[UserProfile], Optional[str]],
                 cool_ms: int, clock: Clock, *providers: Provider) -> None:
        self.id, self.interruptive, self._address = id_, interruptive, address
        self.providers = list(providers)             # primary first
        self.breakers = {p.name: CircuitBreaker(3, cool_ms, clock) for p in providers}

    def address_of(self, u: UserProfile) -> Optional[str]:
        return self._address(u)

    def send(self, m: OutboundMessage) -> SendResult:
        order = sorted(self.providers, key=lambda p: p.name != m.prefer_provider)   # after a timeout: same provider
        last: SendResult = TempFailure("none", "no provider", False)
        for p in order:
            b = self.breakers[p.name]
            if not b.allow():
                last = TempFailure(p.name, "circuit open", False)
                continue
            try:
                r = p.send(m)
            except Exception as e:                   # a provider bug is a temporary failure, not a dead worker
                r = TempFailure(p.name, str(e), False)
            match r:
                case Accepted() | PermFailure():
                    b.success()                      # the provider works (a bad address is not its fault)
                    return r
                case TempFailure(maybe_sent=True):
                    b.failure()
                    return r                         # do not risk a second copy via another provider
                case TempFailure():
                    b.failure()
                    last = r                         # definitely not sent: try the next provider
        return last


class InAppChannel:
    id = "IN_APP"
    interruptive = False

    def __init__(self) -> None:
        self.inbox: dict[str, list[str]] = {}
        self._seen: set[str] = set()
        self._lock = threading.Lock()

    def address_of(self, u: UserProfile) -> Optional[str]:
        return f"user:{u.id}"

    def send(self, m: OutboundMessage) -> SendResult:
        with self._lock:
            if m.dedup_key not in self._seen:
                self._seen.add(m.dedup_key)
                self.inbox.setdefault(m.to, []).append(m.body)
        return Accepted("inbox", m.dedup_key)


# ============================== limits and retries ==============================
class FixedWindowLimiter:
    """Fixed window counter (page 27 has better algorithms). try_acquire: 0 if allowed, else ms to wait."""

    def __init__(self, limit: int, window_ms: int) -> None:
        self.limit, self.window_ms = limit, window_ms
        self._windows: dict[str, list[int]] = {}
        self._lock = threading.Lock()

    def try_acquire(self, key: str, now: int) -> int:
        with self._lock:
            idx = now // self.window_ms
            w = self._windows.get(key)
            if w is None or w[0] != idx:
                w = self._windows[key] = [idx, 0]
            if w[1] < self.limit:
                w[1] += 1
                return 0
            return (idx + 1) * self.window_ms - now


class RetryPolicy(Protocol):
    def delay_after(self, attempts: int, rnd: random.Random) -> Optional[int]: ...


@dataclass(frozen=True)
class BackoffWithJitter:
    """Wait a random time between 0 and base * 2^(attempts-1), capped; give up after max_attempts."""
    base_ms: int
    cap_ms: int
    max_attempts: int

    def delay_after(self, attempts: int, rnd: random.Random) -> Optional[int]:
        if attempts >= self.max_attempts:
            return None
        return rnd.randint(0, min(self.cap_ms, self.base_ms << (attempts - 1)))


# ============================== delivery and its lifecycle ==============================
class Ev(Enum):
    ENQUEUE = "enqueue"
    CLAIM = "claim"
    ACCEPT = "accept"
    RETRY = "retry"
    GIVE_UP = "give up"
    PERM_FAIL = "permanent failure"
    RECEIPT = "receipt"
    BOUNCE = "bounce"


class S(Enum):
    CREATED = "CREATED"
    QUEUED = "QUEUED"
    SENDING = "SENDING"
    SENT = "SENT"
    DELIVERED = "DELIVERED"
    RETRYING = "RETRYING"
    FAILED = "FAILED"
    DEAD = "DEAD"

    def allows(self, e: Ev) -> bool:
        return (self, e) in TABLE

    def on(self, e: Ev) -> "S":
        to = TABLE.get((self, e))
        if to is None:
            raise ValueError(f"no {e.name} from {self.name}")
        return to

    def settled(self) -> bool:
        return self in (S.SENT, S.DELIVERED, S.FAILED, S.DEAD)


TABLE: dict[tuple[S, Ev], S] = {
    (S.CREATED, Ev.ENQUEUE): S.QUEUED,
    (S.QUEUED, Ev.CLAIM): S.SENDING,
    (S.RETRYING, Ev.CLAIM): S.SENDING,
    (S.SENDING, Ev.ACCEPT): S.SENT,
    (S.SENDING, Ev.RETRY): S.RETRYING,       # temporary failure, tries left
    (S.SENDING, Ev.GIVE_UP): S.DEAD,         # temporary failure, none left: dead letter
    (S.SENDING, Ev.PERM_FAIL): S.FAILED,     # bad address, rejected, expired
    (S.SENT, Ev.RECEIPT): S.DELIVERED,
    (S.SENT, Ev.BOUNCE): S.FAILED,
}


class Delivery:
    def __init__(self, id_: int, notification_id: int, user_id: int, channel: str, event_type: str, to: str,
                 subject: Optional[str], body: str, locale: str, not_before: int, expires_at: int) -> None:
        self.id, self.notification_id, self.user_id = id_, notification_id, user_id
        self.channel, self.event_type, self.to = channel, event_type, to
        self.subject, self.body, self.locale = subject, body, locale
        self.not_before, self.expires_at = not_before, expires_at
        self._status = S.CREATED                 # guarded by _lock
        self._lock = threading.Lock()
        self.attempts = 0
        self.provider: Optional[str] = None
        self.provider_message_id: Optional[str] = None
        self.last_error: Optional[str] = None
        self.sticky_provider: Optional[str] = None
        self.history: list[str] = []

    @property
    def status(self) -> S:
        with self._lock:
            return self._status

    def move(self, e: Ev, now: int, why: str) -> bool:
        """The one place a status changes. False if the table has no arrow: the caller lost a race."""
        with self._lock:
            return self._move(e, now, why)

    def _move(self, e: Ev, now: int, why: str) -> bool:
        if not self._status.allows(e):
            return False
        old, self._status = self._status, self._status.on(e)
        self.history.append(f"{now} {old.name} -> {self._status.name}: {why}")
        return True

    def claim(self, now: int) -> bool:
        """QUEUED or RETRYING -> SENDING. Of two threads holding the same delivery, exactly one gets True."""
        with self._lock:
            if not self._move(Ev.CLAIM, now, f"claimed by {threading.current_thread().name}"):
                return False
            self.attempts += 1
            return True


@dataclass(frozen=True)
class DeadLetter:
    delivery_id: int
    channel: str
    attempts: int
    last_error: str
    at: int


@dataclass
class Notification:
    id: int
    request: NotificationRequest
    channels: dict[str, str] = field(default_factory=dict)    # channel -> "queued ..." or "skipped: why"
    deliveries: list[Delivery] = field(default_factory=list)
    lock: threading.Lock = field(default_factory=threading.Lock)


@dataclass(frozen=True)
class SubmitResult:
    accepted: bool
    notification_id: int
    duplicate: bool
    reason: str
    channels: dict[str, str]


def rejected(why: str) -> SubmitResult:
    return SubmitResult(False, 0, False, why, {})


# ============================== a small DelayQueue ==============================
class DelayQueue:
    """Entries come out in time order, and only once their time has come (like java.util.concurrent.DelayQueue)."""

    def __init__(self, clock: Clock) -> None:
        self._heap: list[tuple[int, int, Delivery]] = []
        self._seq = itertools.count()
        self._cond = threading.Condition()
        self.clock = clock

    def put(self, d: Delivery, at: int) -> None:
        with self._cond:
            heapq.heappush(self._heap, (at, next(self._seq), d))
            if self._heap[0][2] is d:
                self._cond.notify()                  # a new earliest entry: wake a waiting taker

    def poll(self) -> Optional[Delivery]:
        with self._cond:
            if self._heap and self._heap[0][0] <= self.clock.millis():
                return heapq.heappop(self._heap)[2]
            return None

    def peek_time(self) -> Optional[int]:
        with self._cond:
            return self._heap[0][0] if self._heap else None

    def take(self, stop: threading.Event) -> Optional[Delivery]:
        with self._cond:
            while not stop.is_set():
                if self._heap:
                    wait = self._heap[0][0] - self.clock.millis()
                    if wait <= 0:
                        return heapq.heappop(self._heap)[2]
                    self._cond.wait(min(wait / 1000, 0.05))
                else:
                    self._cond.wait(0.05)
            return None


@dataclass
class Lane:
    queue: DelayQueue
    throughput: Optional[FixedWindowLimiter] = None


# ============================== the service ==============================
class NotificationService:
    def __init__(self, clock: Clock, users: Users, templates: TemplateStore, retry: RetryPolicy,
                 rnd: random.Random) -> None:
        self.clock, self.users, self.templates, self.retry, self.rnd = clock, users, templates, retry, rnd
        self._rnd_lock = threading.Lock()
        self.types: dict[str, EventType] = {}
        self.channels: dict[str, Channel] = {}
        self.lanes: dict[str, Lane] = {}
        self._by_key: dict[str, int] = {}
        self._key_lock = threading.Lock()
        self.notifications: dict[int, Notification] = {}
        self._by_provider_message: dict[str, Delivery] = {}
        self.dead_letters: list[DeadLetter] = []
        self._ids = itertools.count(1)
        self._id_lock = threading.Lock()
        self._marketing_cap = FixedWindowLimiter(1 << 60, 86_400_000)
        self._workers: list[threading.Thread] = []
        self._stop = threading.Event()

    def register(self, c: Channel) -> None:              # a new channel: one line
        self.channels[c.id] = c
        self.lanes[c.id] = Lane(DelayQueue(self.clock))

    def define(self, t: EventType) -> None:
        self.types[t.name] = t

    def marketing_cap_per_day(self, n: int) -> None:
        self._marketing_cap = FixedWindowLimiter(n, 86_400_000)

    def throughput(self, channel: str, per_second: int) -> None:
        self.lanes[channel].throughput = FixedWindowLimiter(per_second, 1000)

    def _next_id(self) -> int:
        with self._id_lock:
            return next(self._ids)

    def submit(self, r: NotificationRequest) -> SubmitResult:
        """validate -> dedup -> preferences -> render -> enqueue one delivery per allowed channel."""
        type_ = self.types.get(r.event_type)
        if type_ is None:
            return rejected(f"unknown event type {r.event_type}")
        if not r.idempotency_key:
            return rejected("an idempotency key is required")
        missing = sorted(self.templates.variables_of(type_.name) - r.data.keys())
        if missing:
            return rejected(f"missing variables {missing}")
        user = self.users.user(r.user_id)
        if user is None:
            return rejected(f"unknown user {r.user_id}")

        nid = self._next_id()
        with self._key_lock:                                 # atomic: of two equal requests, one wins
            first = self._by_key.setdefault(r.idempotency_key, nid)
        if first != nid:
            return SubmitResult(True, first, True, f"duplicate of notification {first}", {})

        n = Notification(nid, r)
        now = self.clock.millis()
        to_queue: list[tuple[Delivery, int]] = []
        with n.lock:
            for ch in type_.channels:
                n.channels[ch] = self._plan(n, type_, user, ch, now, to_queue)
            self.notifications[nid] = n
        for d, at in to_queue:
            self.lanes[d.channel].queue.put(d, at)
        return SubmitResult(True, nid, False, "accepted", dict(n.channels))

    def _plan(self, n: Notification, type_: EventType, u: UserProfile, ch: str, now: int,
              out: list[tuple[Delivery, int]]) -> str:
        c = self.channels.get(ch)
        cat = type_.category
        p = self.users.prefs(u.id)
        if c is None:
            return f"skipped: no channel {ch}"
        if not cat.ignores_opt_out and not p.allows(cat, ch):
            return f"skipped: opted out of {cat.name} on {ch}"
        to = c.address_of(u)
        if to is None:
            return "skipped: no address"
        t = self.templates.find(type_.name, ch, u.locale)
        if t is None:
            return "skipped: no template"
        base = max(now, n.request.send_at)                   # a scheduled send waits until send_at
        at = p.quiet_until(base, u.zone) if c.interruptive and not cat.ignores_quiet_hours else base
        if cat is Category.MARKETING and self._marketing_cap.try_acquire(f"{u.id}:{ch}", at) > 0:
            return "skipped: frequency cap"
        subject = render(t.subject, n.request.data) if t.subject else None
        body = render(t.body, n.request.data)
        d = Delivery(self._next_id(), n.id, u.id, ch, type_.name, to, subject, body, t.locale, at, base + type_.ttl_ms)
        d.move(Ev.ENQUEUE, now, f"queued for {at}")
        n.deliveries.append(d)
        out.append((d, at))
        return f"queued for {at} ({(at - now) // 60_000} min)" if at > now else "queued"

    def process(self, d: Delivery) -> None:
        """A worker took this delivery from its channel's queue."""
        now = self.clock.millis()
        lane = self.lanes[d.channel]
        wait = lane.throughput.try_acquire(d.channel, now) if lane.throughput else 0
        if wait > 0:
            lane.queue.put(d, now + wait)                    # wait, no attempt used
            return
        if not d.claim(now):
            return                                           # another thread has it, or it is finished
        if now > d.expires_at:
            d.move(Ev.PERM_FAIL, now, "expired before it could be sent")
            return
        r = self.channels[d.channel].send(OutboundMessage(f"d-{d.id}", d.to, d.subject, d.body, d.sticky_provider))
        now = self.clock.millis()
        match r:
            case Accepted(provider=prov, provider_message_id=pid):
                d.provider, d.provider_message_id = prov, pid
                self._by_provider_message[f"{prov}:{pid}"] = d
                d.move(Ev.ACCEPT, now, f"accepted by {prov}")
            case PermFailure(provider=prov, reason=why):
                d.last_error = why
                d.move(Ev.PERM_FAIL, now, f"{prov}: {why}")
            case TempFailure(provider=prov, reason=why, maybe_sent=maybe):
                d.last_error = why
                if maybe:
                    d.sticky_provider = prov                 # next try: same provider, same key
                with self._rnd_lock:
                    w = self.retry.delay_after(d.attempts, self.rnd)
                if w is not None and now + w < d.expires_at:
                    d.move(Ev.RETRY, now, f"{why}; retry in {w} ms")
                    lane.queue.put(d, now + w)
                else:
                    d.move(Ev.GIVE_UP, now, f"{why}; gave up after {d.attempts} attempts")
                    self.dead_letters.append(DeadLetter(d.id, d.channel, d.attempts, why, now))

    def on_receipt(self, provider: str, provider_message_id: str, delivered: bool) -> bool:
        """The provider's delivery report (a webhook). A repeated report is refused by the state table."""
        d = self._by_provider_message.get(f"{provider}:{provider_message_id}")
        return d is not None and d.move(Ev.RECEIPT if delivered else Ev.BOUNCE, self.clock.millis(),
                                        "handset reported delivered" if delivered else "bounced")

    def requeue(self, d: Delivery) -> None:
        """Used by a recovery sweep. The claim makes a duplicate queue entry harmless."""
        self.lanes[d.channel].queue.put(d, self.clock.millis())

    def run_due(self) -> None:
        progress = True
        while progress:
            progress = False
            for lane in self.lanes.values():
                while (d := lane.queue.poll()) is not None:
                    self.process(d)
                    progress = True

    def next_due_at(self) -> Optional[int]:
        times = [t for lane in self.lanes.values() if (t := lane.queue.peek_time()) is not None]
        return min(times) if times else None

    def start(self, per_channel: int) -> None:
        """A worker pool per channel: a slow SMS provider cannot hold up email."""
        for ch, lane in self.lanes.items():
            for i in range(per_channel):
                def work(q: DelayQueue = lane.queue) -> None:
                    while (d := q.take(self._stop)) is not None:
                        self.process(d)
                t = threading.Thread(target=work, name=f"{ch}-worker-{i}", daemon=True)
                t.start()
                self._workers.append(t)

    def shutdown(self) -> None:
        self._stop.set()
        for t in self._workers:
            t.join()
        self._workers.clear()

    def await_settled(self, timeout_s: float) -> bool:
        end = time.monotonic() + timeout_s
        while time.monotonic() < end:
            done = True
            for n in list(self.notifications.values()):
                with n.lock:
                    if any(not d.status.settled() for d in n.deliveries):
                        done = False
                        break
            if done:
                return True
            time.sleep(0.005)
        return False


# ============================== demo and checks ==============================
class FakeProvider:
    """A fake vendor. Remembers keys it accepted, as many real providers do with an idempotency key."""
    OK, DOWN, TIMEOUT_ONCE, FLAKY = "ok", "down", "timeout once", "flaky"

    def __init__(self, name: str, phone: dict[str, int], clock: Clock) -> None:
        self.name, self.phone, self.clock = name, phone, clock
        self.mode = FakeProvider.OK
        self.invalid: set[str] = set()
        self.calls = 0
        self.call_times: list[int] = []
        self.accepted_keys: dict[str, str] = {}
        self._lock = threading.Lock()

    def send(self, m: OutboundMessage) -> SendResult:
        with self._lock:
            self.calls += 1
            self.call_times.append(self.clock.millis())
            if m.to in self.invalid:
                return PermFailure(self.name, f"invalid number {m.to}")
            if self.mode == FakeProvider.DOWN:
                return TempFailure(self.name, f"{self.name} returned 503", False)
            if self.mode == FakeProvider.FLAKY and random.random() < 0.3:
                return TempFailure(self.name, f"{self.name} returned 503", False)
            fresh = m.dedup_key not in self.accepted_keys
            if fresh:
                self.accepted_keys[m.dedup_key] = f"{self.name}-{self.calls}"
                self.phone[m.dedup_key] = self.phone.get(m.dedup_key, 0) + 1
            if self.mode == FakeProvider.TIMEOUT_ONCE and fresh:
                return TempFailure(self.name, f"{self.name} timed out", True)
            return Accepted(self.name, self.accepted_keys[m.dedup_key])


KOLKATA, LONDON = ZoneInfo("Asia/Kolkata"), ZoneInfo("Europe/London")
T0 = int(datetime(2026, 3, 10, 10, 0, tzinfo=KOLKATA).timestamp() * 1000)


class World:
    def __init__(self, clock: Clock, retry: RetryPolicy, cool_ms: int = 30_000) -> None:
        self.clock = clock
        self.phone: dict[str, int] = {}
        self.users = Users()
        self.templates = TemplateStore()
        self.sms_a = FakeProvider("sms-primary", self.phone, clock)
        self.sms_b = FakeProvider("sms-secondary", self.phone, clock)
        self.mail = FakeProvider("mail", self.phone, clock)
        self.push = FakeProvider("push", self.phone, clock)
        self.asha = self.users.add(UserProfile(1, "asha@example.com", "+919800000001", "tok-asha", "hi-IN", KOLKATA))
        self.asha.category_channel_off.add("MARKETING:SMS")
        self.asha.quiet_start, self.asha.quiet_end = dtime(22, 0), dtime(8, 0)
        self.ben = self.users.add(UserProfile(2, "ben@example.com", None, "tok-ben", "en-GB", LONDON))
        add = self.templates.add
        add(Template("OTP", "SMS", "en", None, "{{code}} is your login code. It expires in 5 minutes."))
        add(Template("OTP", "SMS", "hi", None, "{{code}} aapka login code hai. Yeh 5 minute mein khatam hoga."))
        add(Template("ORDER_SHIPPED", "EMAIL", "en", "Order {{order_id}} is on its way",
                     "Hi {{name}}, order {{order_id}} has shipped. Track it: {{link}}"))
        add(Template("ORDER_SHIPPED", "PUSH", "en", None, "Order {{order_id}} has shipped"))
        add(Template("ORDER_SHIPPED", "IN_APP", "en", None, "Order {{order_id}} has shipped. Arriving {{eta}}."))
        add(Template("WEEKLY_OFFER", "EMAIL", "en", "{{discount}} off this week", "Hi {{name}}, {{discount}} off everything until Sunday."))
        add(Template("WEEKLY_OFFER", "SMS", "en", None, "{{discount}} off until Sunday. Reply STOP to opt out."))
        add(Template("WEEKLY_OFFER", "PUSH", "en", None, "{{discount}} off this week"))
        self.svc = NotificationService(clock, self.users, self.templates, retry, random.Random(7))
        self.sms = ProviderChannel("SMS", True, lambda u: u.phone, cool_ms, clock, self.sms_a, self.sms_b)
        self.in_app = InAppChannel()
        self.svc.register(self.sms)
        self.svc.register(ProviderChannel("EMAIL", False, lambda u: u.email, cool_ms, clock, self.mail))
        self.svc.register(ProviderChannel("PUSH", True, lambda u: u.push_token, cool_ms, clock, self.push))
        self.svc.register(self.in_app)
        self.svc.define(EventType("OTP", Category.SECURITY, ("SMS",), 5 * 60_000))
        self.svc.define(EventType("ORDER_SHIPPED", Category.TRANSACTIONAL, ("PUSH", "EMAIL", "IN_APP"), 86_400_000))
        self.svc.define(EventType("WEEKLY_OFFER", Category.MARKETING, ("EMAIL", "SMS", "PUSH"), 3 * 86_400_000))

    def only(self, r: SubmitResult, ch: str) -> Delivery:
        for d in self.svc.notifications[r.notification_id].deliveries:
            if d.channel == ch:
                return d
        raise AssertionError(f"no {ch} delivery: {r.channels}")

    def run_until_idle(self) -> list[int]:
        times = []
        while (n := self.svc.next_due_at()) is not None:
            self.clock.now = max(self.clock.now, n)       # type: ignore[attr-defined]
            times.append(self.clock.now)                  # type: ignore[attr-defined]
            self.svc.run_due()
        return times


def otp(code: str) -> dict[str, str]:
    return {"code": code}


def shipped(order: str) -> dict[str, str]:
    return {"name": "Ben", "order_id": order, "link": f"https://example.com/t/{order}", "eta": "Thursday"}


OFFER = {"name": "Asha", "discount": "20%"}


def flows_and_preferences() -> None:
    c = FakeClock(T0)
    w = World(c, BackoffWithJitter(1000, 60_000, 4))
    r = w.svc.submit(NotificationRequest("login-1", "OTP", 1, otp("482913")))
    w.svc.run_due()
    d = w.only(r, "SMS")
    assert d.status is S.SENT and d.provider == "sms-primary", d.history
    assert d.body == "482913 aapka login code hai. Yeh 5 minute mein khatam hoga." and d.locale == "hi", d.body
    s = w.svc.submit(NotificationRequest("order-77-shipped", "ORDER_SHIPPED", 2, shipped("77")))
    w.svc.run_due()
    assert set(s.channels) == {"PUSH", "EMAIL", "IN_APP"} and w.only(s, "EMAIL").locale == "en", s
    assert w.only(s, "EMAIL").subject == "Order 77 is on its way" and len(w.in_app.inbox["user:2"]) == 1
    print("flows: OTP sent in Hindi via sms-primary; order shipped to Ben on push, email and in-app, in en (no en-GB template): OK")

    c.now = int(datetime(2026, 3, 10, 23, 30, tzinfo=KOLKATA).timestamp() * 1000)
    o = w.svc.submit(NotificationRequest("offer-wk11-asha", "WEEKLY_OFFER", 1, OFFER))
    w.svc.run_due()
    assert o.channels["SMS"] == "skipped: opted out of MARKETING on SMS", o
    assert w.only(o, "EMAIL").status is S.SENT, "email makes no sound, so quiet hours do not hold it"
    p = w.only(o, "PUSH")
    eight = int(datetime(2026, 3, 11, 8, 0, tzinfo=KOLKATA).timestamp() * 1000)
    assert p.status is S.QUEUED and p.not_before == eight, p.not_before
    w.asha.channels_off.add("SMS")
    late = w.svc.submit(NotificationRequest("login-2", "OTP", 1, otp("100200")))
    w.svc.run_due()
    assert w.only(late, "SMS").status is S.SENT, "security ignores opt-out and quiet hours"
    c.now = eight
    w.svc.run_due()
    assert p.status is S.SENT
    print("preferences: offer at 23:30 IST -> email now, SMS skipped (opted out), push held until 08:00 IST; "
          "an OTP ignores SMS off and quiet hours: OK")

    before = w.sms_a.calls
    bad = w.svc.submit(NotificationRequest("order-78-shipped", "ORDER_SHIPPED", 2, {"name": "Ben", "order_id": "78"}))
    assert not bad.accepted and bad.reason == "missing variables ['eta', 'link']", bad
    again = w.svc.submit(NotificationRequest("login-2", "OTP", 1, otp("100200")))
    w.svc.run_due()
    assert again.duplicate and again.notification_id == late.notification_id and w.sms_a.calls == before
    print("validation and dedup: missing {{eta}} and {{link}} rejected before anything is queued; "
          "the same key twice -> one notification, one SMS: OK")

    w.svc.marketing_cap_per_day(2)
    c.now = T0 + 86_400_000 * 2
    got = [w.svc.submit(NotificationRequest(f"offer-b-{i}", "WEEKLY_OFFER", 2, OFFER)).channels["EMAIL"] for i in range(3)]
    assert got == ["queued", "queued", "skipped: frequency cap"], got
    print("frequency cap: 2 marketing emails a day; the third the same day is skipped: OK")

    e = w.only(s, "EMAIL")
    assert w.svc.on_receipt("mail", e.provider_message_id, True) and e.status is S.DELIVERED
    assert not w.svc.on_receipt("mail", e.provider_message_id, True), "a repeated webhook changes nothing"
    assert w.svc.on_receipt("push", w.only(s, "PUSH").provider_message_id, False) and w.only(s, "PUSH").status is S.FAILED
    print("receipts: delivered -> DELIVERED, the same receipt again refused, bounce -> FAILED: OK")


def failover_retries_and_expiry() -> None:
    c = FakeClock(T0)
    w = World(c, BackoffWithJitter(1000, 60_000, 4))
    w.sms_a.mode = FakeProvider.DOWN
    for i in range(10):
        w.svc.submit(NotificationRequest(f"f{i}", "OTP", 1, otp(f"1{i}")))
    w.svc.run_due()
    assert w.sms_b.calls == 10 and w.sms_a.calls == 3 and w.sms.breakers["sms-primary"].is_open(), w.sms_a.calls
    c.now += 30_001
    w.sms_a.mode = FakeProvider.OK
    w.svc.submit(NotificationRequest("f-probe", "OTP", 1, otp("99")))
    w.svc.run_due()
    assert w.sms_a.calls == 4 and not w.sms.breakers["sms-primary"].is_open(), "the probe closed the breaker"
    print("failover: primary down -> 10 SMS via the secondary; the primary was called 3 times, then its breaker opened; "
          "one probe after 30 s closed it: OK")

    w.sms_a.mode = w.sms_b.mode = FakeProvider.DOWN
    r = w.svc.submit(NotificationRequest("down-1", "OTP", 1, otp("7")))
    start = c.now
    tries = [t - start for t in w.run_until_idle()]
    d = w.only(r, "SMS")
    assert d.status is S.DEAD and d.attempts == 4 and len(tries) == 4, d.history
    assert len(w.svc.dead_letters) == 1 and w.svc.dead_letters[0].delivery_id == d.id
    w.sms_a.mode = w.sms_b.mode = FakeProvider.OK
    c.now += 60_000                                     # let both breakers cool down
    w.sms_a.invalid.add("+919800000009")
    w.users.add(UserProfile(9, None, "+919800000009", None, "en", KOLKATA))
    b = w.sms_b.calls
    bad = w.svc.submit(NotificationRequest("bad-1", "OTP", 9, otp("5")))
    w.svc.run_due()
    assert w.only(bad, "SMS").status is S.FAILED and w.only(bad, "SMS").attempts == 1 and w.sms_b.calls == b
    print(f"retries: both providers down -> 4 attempts at {tries} ms then a dead letter; "
          "an invalid number -> FAILED after 1 call, no failover: OK")

    t = World(FakeClock(T0), BackoffWithJitter(1000, 60_000, 4))
    t.sms_a.mode = FakeProvider.TIMEOUT_ONCE
    x = t.svc.submit(NotificationRequest("t-1", "OTP", 1, otp("31")))
    t.svc.run_due()
    td = t.only(x, "SMS")
    assert td.status is S.RETRYING and td.sticky_provider == "sms-primary" and t.sms_b.calls == 0
    t.run_until_idle()
    assert td.status is S.SENT and td.attempts == 2 and t.phone[f"d-{td.id}"] == 1, t.phone
    print("timeout: the primary took the SMS but timed out -> retried on the same provider with the same key; "
          "1 SMS on the phone: OK")

    e = World(FakeClock(T0), BackoffWithJitter(1000, 60_000, 4))
    old = e.svc.submit(NotificationRequest("slow-1", "OTP", 1, otp("8")))
    e.clock.now += 6 * 60_000                           # type: ignore[attr-defined]
    e.svc.run_due()
    assert e.only(old, "SMS").status is S.FAILED and e.sms_a.calls == 0
    print("expiry: an OTP that waited 6 minutes in the queue -> FAILED (expired), never sent: OK")

    q = World(FakeClock(T0), BackoffWithJitter(1000, 60_000, 4))
    q.svc.throughput("SMS", 2)
    for i in range(5):
        q.svc.submit(NotificationRequest(f"rl{i}", "OTP", 1, otp(f"4{i}")))
    q.run_until_idle()
    at = [t1 - T0 for t1 in q.sms_a.call_times]
    assert at == [0, 0, 1000, 1000, 2000], at
    print(f"rate limit: SMS channel at 2 per second; 5 OTPs sent at {at} ms, none dropped, no attempt used: OK")


def state_table() -> None:
    legal = refused = 0
    for s in S:
        for e in Ev:
            if s.allows(e):
                legal += 1
                s.on(e)
                continue
            refused += 1
            try:
                s.on(e)
                raise AssertionError(f"{s} allowed {e}")
            except ValueError:
                pass
    assert (legal, refused) == (9, 55), (legal, refused)
    d = Delivery(1, 1, 1, "SMS", "OTP", "x", None, "b", "en", 0, 1 << 62)
    assert not d.claim(0), "a delivery that was never queued cannot be claimed"
    assert d.move(Ev.ENQUEUE, 0, "q") and d.claim(0) and not d.claim(0), "the second claim loses"
    print("states: 9 legal moves, the other 55 refused; a second claim of the same delivery loses: OK")


def same_request_from_many_threads() -> None:
    w = World(SystemClock(), BackoffWithJitter(1, 8, 4), cool_ms=2)
    w.svc.start(4)
    threads, keys = 8, 300
    go = threading.Event()
    counts = {"dups": 0, "fresh": 0}
    lock = threading.Lock()

    def caller(seed: int) -> None:
        order = list(range(keys))
        random.Random(seed).shuffle(order)
        go.wait()
        for i in order:
            r = w.svc.submit(NotificationRequest(f"k{i}", "OTP", 1, otp(str(i))))
            with lock:
                counts["dups" if r.duplicate else "fresh"] += 1

    ts = [threading.Thread(target=caller, args=(t,)) for t in range(threads)]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join()
    assert w.svc.await_settled(20)
    w.svc.shutdown()
    assert counts["fresh"] == keys and counts["dups"] == (threads - 1) * keys, counts
    assert len(w.phone) == keys and all(n == 1 for n in w.phone.values()) and w.sms_a.calls == keys
    print(f"threads: {threads} threads sent the same {keys} requests: {counts['fresh']} notifications, "
          f"{counts['dups']} answered as duplicates, every SMS sent once: OK")


def duplicate_queue_entries_and_flaky_providers() -> None:
    w = World(SystemClock(), BackoffWithJitter(1, 8, 4), cool_ms=2)
    w.mail.mode = w.push.mode = FakeProvider.FLAKY
    w.svc.start(4)
    every: list[Delivery] = []
    n = 300
    for i in range(n):
        r = w.svc.submit(NotificationRequest(f"o{i}", "ORDER_SHIPPED", 2, shipped(str(i))))
        every.extend(w.svc.notifications[r.notification_id].deliveries)

    def sweep() -> None:                                 # a recovery sweep racing the workers
        for d in every:
            w.svc.requeue(d)

    sweepers = [threading.Thread(target=sweep) for _ in range(4)]
    for t in sweepers:
        t.start()
    for t in sweepers:
        t.join()
    assert w.svc.await_settled(30)
    time.sleep(0.05)
    w.svc.shutdown()
    sent = dead = 0
    for d in every:
        assert d.status in (S.SENT, S.DEAD), (d.status, d.history)
        assert 1 <= d.attempts <= 4, d.attempts
        if d.status is S.SENT:
            sent += 1
            assert d.channel == "IN_APP" or w.phone[f"d-{d.id}"] == 1, d.history
        else:
            dead += 1
            assert f"d-{d.id}" not in w.phone, "a dead letter never reached the user"
    assert sent + dead == 3 * n and len(w.svc.dead_letters) == dead
    print(f"threads: 4 workers per channel, providers failing 30% of calls, every delivery queued 4 more times by "
          f"sweepers: {len(every)} deliveries, {sent} sent, {dead} dead letters (numbers vary), none sent twice: OK")


def naive_dedup_for_comparison() -> None:
    """The bug the locked setdefault fixes: check, then insert. Shown, not asserted."""
    seen: dict[str, int] = {}
    created = [0]
    lock = threading.Lock()
    go = threading.Event()

    def caller() -> None:
        go.wait()
        for i in range(300):
            k = f"k{i}"
            if k not in seen:                            # check ...
                time.sleep(0)                            # ... (another thread runs here) ...
                seen[k] = i                              # ... then act
                with lock:
                    created[0] += 1

    ts = [threading.Thread(target=caller) for _ in range(8)]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join()
    print(f"threads, for comparison: check-then-insert dedup created {created[0]} notifications for 300 keys "
          "(varies; the locked setdefault always gives 300)")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    flows_and_preferences()
    failover_retries_and_expiry()
    state_table()
    same_request_from_many_threads()
    duplicate_queue_entries_and_flaky_providers()
    naive_dedup_for_comparison()
    print("notification_service: OK")
