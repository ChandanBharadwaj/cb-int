import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalLong;
import java.util.Random;
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.DelayQueue;
import java.util.concurrent.Delayed;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/* Page 32 · Design a notification service: one service that other services call (or that reads events from a
   pub-sub topic) to tell a user something, on email, SMS, push and in-app.
   - NotificationRequest  idempotency key, event type, user, data for the template, optional send time.
   - EventType            what the event is: its Category (SECURITY, TRANSACTIONAL, MARKETING), its channels, a TTL.
   - Preferences          per user: channels switched off, (category, channel) pairs switched off, quiet hours.
                          SECURITY ignores opt-outs and quiet hours; TRANSACTIONAL ignores quiet hours only.
   - TemplateStore        a template per (event type, channel, locale), with fallback hi-IN -> hi -> en;
                          Renderer fills {{variables}} and refuses to send text with a hole in it.
   - Channel              strategy for one way of reaching a person: EMAIL, SMS, PUSH (ProviderChannel: a primary
                          and a secondary Provider, each behind a CircuitBreaker) and IN_APP (an inbox).
   - Provider             adapter around one vendor's API; SendResult = Accepted | TempFailure | PermFailure.
   - Delivery             one message on one channel; DeliveryStatus is its lifecycle with a transition table:
                          CREATED -> QUEUED -> SENDING -> SENT -> DELIVERED, SENDING -> RETRYING -> SENDING,
                          SENDING -> DEAD (tries used up), SENDING or SENT -> FAILED. Illegal events are refused.
   - NotificationService  submit(): validate -> dedup (putIfAbsent on the key) -> preferences -> render -> one
                          DelayQueue per channel; worker threads per channel take due deliveries, claim them
                          (QUEUED -> SENDING, only one thread can win), send, then retry with backoff and jitter,
                          fail over, or dead-letter. runDue() does the same on the caller's thread for tests.
   - FixedWindowLimiter   per-user caps (marketing per channel per day) and per-channel throughput (SMS per second).
   - Clock                injected time: SystemClock (monotonic, epoch-based) or FakeClock.
   Run: javac -d out NotificationService.java && java -ea -cp out NotificationService */

/* ============================== time ============================== */
interface Clock { long millis(); }

final class SystemClock implements Clock {
    private final long epochAtStart = System.currentTimeMillis(), nanoAtStart = System.nanoTime();
    public long millis() { return epochAtStart + (System.nanoTime() - nanoAtStart) / 1_000_000; }   // never goes back
}

final class FakeClock implements Clock {
    private final AtomicLong now;
    FakeClock(long start) { now = new AtomicLong(start); }
    public long millis() { return now.get(); }
    void set(long t) { now.set(t); }
    void advance(long ms) { now.addAndGet(ms); }
}

/* ============================== requests, users, preferences ============================== */
enum Category {
    SECURITY(true, true),          // OTP, password changed: always sent, at any hour
    TRANSACTIONAL(false, true),    // order shipped: the user may turn a channel off; time-sensitive, so no quiet hours
    MARKETING(false, false);       // offers: opt-outs, quiet hours and frequency caps all apply
    final boolean ignoresOptOut, ignoresQuietHours;
    Category(boolean o, boolean q) { ignoresOptOut = o; ignoresQuietHours = q; }
}

record EventType(String name, Category category, List<String> channels, long ttlMs) {}

record NotificationRequest(String idempotencyKey, String eventType, long userId, Map<String, String> data, long sendAt) {
    NotificationRequest(String key, String type, long user, Map<String, String> data) { this(key, type, user, data, 0); }
}

record UserProfile(long id, String email, String phone, String pushToken, String locale, ZoneId zone) {}

final class Preferences {
    final Set<String> channelsOff = new HashSet<>();           // "SMS": no SMS at all
    final Set<String> categoryChannelOff = new HashSet<>();    // "MARKETING:SMS": no marketing by SMS
    LocalTime quietStart, quietEnd;                            // null: no quiet hours

    boolean allows(Category c, String channel) {
        return !channelsOff.contains(channel) && !categoryChannelOff.contains(c + ":" + channel);
    }

    /** The first moment at or after `at` that is outside quiet hours, in the user's own time zone. */
    long quietUntil(long at, ZoneId zone) {
        if (quietStart == null) return at;
        ZonedDateTime t = Instant.ofEpochMilli(at).atZone(zone);
        LocalTime lt = t.toLocalTime();
        boolean crossesMidnight = quietStart.isAfter(quietEnd);                    // 22:00 to 08:00
        boolean inside = crossesMidnight ? !lt.isBefore(quietStart) || lt.isBefore(quietEnd)
                                         : !lt.isBefore(quietStart) && lt.isBefore(quietEnd);
        if (!inside) return at;
        LocalDate day = crossesMidnight && !lt.isBefore(quietStart) ? t.toLocalDate().plusDays(1) : t.toLocalDate();
        return ZonedDateTime.of(day, quietEnd, zone).toInstant().toEpochMilli();
    }
}

final class Users {
    private final Map<Long, UserProfile> profiles = new ConcurrentHashMap<>();
    private final Map<Long, Preferences> prefs = new ConcurrentHashMap<>();
    Preferences add(UserProfile u) { profiles.put(u.id(), u); Preferences p = new Preferences(); prefs.put(u.id(), p); return p; }
    Optional<UserProfile> user(long id) { return Optional.ofNullable(profiles.get(id)); }
    Preferences prefs(long id) { return prefs.get(id); }
}

/* ============================== templates ============================== */
record Template(String eventType, String channel, String locale, String subject, String body) {}

final class MissingVariable extends RuntimeException {
    MissingVariable(String name) { super("missing variable {{" + name + "}}"); }
}

final class Renderer {
    static final Pattern VAR = Pattern.compile("\\{\\{(\\w+)\\}\\}");

    static String render(String text, Map<String, String> data) {
        Matcher m = VAR.matcher(text);
        StringBuilder out = new StringBuilder();
        while (m.find()) {
            String v = data.get(m.group(1));
            if (v == null) throw new MissingVariable(m.group(1));       // never send "Hi {{name}}"
            m.appendReplacement(out, Matcher.quoteReplacement(v));
        }
        m.appendTail(out);
        return out.toString();
    }

    static Set<String> variables(String text) {
        Set<String> s = new TreeSet<>();
        for (Matcher m = VAR.matcher(text == null ? "" : text); m.find(); ) s.add(m.group(1));
        return s;
    }
}

final class TemplateStore {
    private final Map<String, Template> byKey = new ConcurrentHashMap<>();

    void add(Template t) { byKey.put(t.eventType() + "|" + t.channel() + "|" + t.locale(), t); }

    /** Exact locale, then its language, then English: hi-IN -> hi -> en. */
    Optional<Template> find(String type, String channel, String locale) {
        String lang = locale.contains("-") ? locale.substring(0, locale.indexOf('-')) : locale;
        for (String l : List.of(locale, lang, "en")) {
            Template t = byKey.get(type + "|" + channel + "|" + l);
            if (t != null) return Optional.of(t);
        }
        return Optional.empty();
    }

    /** Every variable any template of this event uses: the request must carry all of them. */
    Set<String> variablesOf(String type) {
        Set<String> s = new TreeSet<>();
        for (Template t : byKey.values())
            if (t.eventType().equals(type)) { s.addAll(Renderer.variables(t.subject())); s.addAll(Renderer.variables(t.body())); }
        return s;
    }
}

/* ============================== channels and providers ============================== */
record OutboundMessage(String dedupKey, String to, String subject, String body, String preferProvider) {}

sealed interface SendResult permits Accepted, TempFailure, PermFailure {}
record Accepted(String provider, String providerMessageId) implements SendResult {}
/** maybeSent: a timeout. The provider may have taken the message, so do not hand it to another provider now. */
record TempFailure(String provider, String reason, boolean maybeSent) implements SendResult {}
record PermFailure(String provider, String reason) implements SendResult {}

/** Strategy: one way of reaching a person. */
interface Channel {
    String id();
    Optional<String> addressOf(UserProfile u);
    boolean interruptive();                       // makes a sound: SMS and push respect quiet hours
    SendResult send(OutboundMessage m);
}

/** Adapter around one vendor's API (an SMS gateway, an email service, a push service). */
interface Provider {
    String name();
    SendResult send(OutboundMessage m);
}

/** Closed: calls pass. After `threshold` failures in a row: open, calls skip this provider for `coolMs`.
    Then half-open: one probe call is let through; success closes it, failure opens it again. */
final class CircuitBreaker {
    private final int threshold;
    private final long coolMs;
    private final Clock clock;
    private int failures;
    private long openUntil;

    CircuitBreaker(int threshold, long coolMs, Clock clock) { this.threshold = threshold; this.coolMs = coolMs; this.clock = clock; }

    synchronized boolean allow() {
        long now = clock.millis();
        if (failures < threshold) return true;                 // closed
        if (now < openUntil) return false;                      // open
        openUntil = now + coolMs;                               // half-open: this caller is the one probe
        return true;
    }
    synchronized void success() { failures = 0; openUntil = 0; }
    synchronized void failure() { if (++failures >= threshold) openUntil = clock.millis() + coolMs; }
    synchronized boolean isOpen() { return failures >= threshold && clock.millis() < openUntil; }
}

/** EMAIL, SMS and PUSH: the same failover logic, a different address and providers. */
final class ProviderChannel implements Channel {
    private final String id;
    private final boolean interruptive;
    private final Function<UserProfile, String> address;
    private final List<Provider> providers;                    // primary first
    private final Map<String, CircuitBreaker> breakers = new HashMap<>();

    ProviderChannel(String id, boolean interruptive, Function<UserProfile, String> address, long coolMs, Clock clock, Provider... providers) {
        this.id = id; this.interruptive = interruptive; this.address = address; this.providers = List.of(providers);
        for (Provider p : providers) breakers.put(p.name(), new CircuitBreaker(3, coolMs, clock));   // open after 3 failures in a row
    }
    public String id() { return id; }
    public boolean interruptive() { return interruptive; }
    public Optional<String> addressOf(UserProfile u) { return Optional.ofNullable(address.apply(u)); }
    CircuitBreaker breaker(String provider) { return breakers.get(provider); }

    public SendResult send(OutboundMessage m) {
        List<Provider> order = new ArrayList<>(providers);
        if (m.preferProvider() != null)                         // after a timeout: same provider, same key
            order.sort((a, b) -> Boolean.compare(!a.name().equals(m.preferProvider()), !b.name().equals(m.preferProvider())));
        SendResult last = new TempFailure("none", "no provider", false);
        for (Provider p : order) {
            CircuitBreaker b = breakers.get(p.name());
            if (!b.allow()) { last = new TempFailure(p.name(), "circuit open", false); continue; }
            SendResult r;
            try { r = p.send(m); } catch (RuntimeException e) { r = new TempFailure(p.name(), String.valueOf(e.getMessage()), false); }
            switch (r) {
                case Accepted a -> { b.success(); return a; }
                case PermFailure f -> { b.success(); return f; }         // the provider works; the address is bad
                case TempFailure t -> {
                    b.failure();
                    if (t.maybeSent()) return t;                         // do not risk a second copy via another provider
                    last = t;                                            // definitely not sent: try the next provider
                }
            }
        }
        return last;
    }
}

/** IN_APP: the message goes into the user's inbox, read the next time they open the app. */
final class InAppChannel implements Channel {
    final Map<String, List<String>> inbox = new ConcurrentHashMap<>();
    private final Set<String> seen = ConcurrentHashMap.newKeySet();
    public String id() { return "IN_APP"; }
    public boolean interruptive() { return false; }
    public Optional<String> addressOf(UserProfile u) { return Optional.of("user:" + u.id()); }
    public SendResult send(OutboundMessage m) {
        if (seen.add(m.dedupKey())) inbox.computeIfAbsent(m.to(), k -> new CopyOnWriteArrayList<>()).add(m.body());
        return new Accepted("inbox", m.dedupKey());
    }
}

/* ============================== limits and retries ============================== */
/** Fixed window counter (page 27 has better algorithms). tryAcquire returns 0 if allowed, else ms to wait. */
final class FixedWindowLimiter {
    private final int limit;
    private final long windowMs;
    private final ConcurrentHashMap<String, long[]> windows = new ConcurrentHashMap<>();   // key -> {window index, count}

    FixedWindowLimiter(int limit, long windowMs) { this.limit = limit; this.windowMs = windowMs; }

    long tryAcquire(String key, long now) {
        long[] wait = new long[1];
        windows.compute(key, (k, w) -> {                       // atomic per key
            long idx = now / windowMs;
            if (w == null || w[0] != idx) w = new long[] { idx, 0 };
            if (w[1] < limit) { w[1]++; wait[0] = 0; } else wait[0] = (idx + 1) * windowMs - now;
            return w;
        });
        return wait[0];
    }
}

interface RetryPolicy { OptionalLong delayAfter(int attempts, Random random); }

/** Wait a random time between 0 and base * 2^(attempts-1), capped; give up after maxAttempts. */
record BackoffWithJitter(long baseMs, long capMs, int maxAttempts) implements RetryPolicy {
    public OptionalLong delayAfter(int attempts, Random random) {
        if (attempts >= maxAttempts) return OptionalLong.empty();
        int shift = Math.min(30, attempts - 1);
        long ceiling = Math.min(capMs, baseMs << shift);
        return OptionalLong.of(random.nextLong(ceiling + 1));
    }
}

/* ============================== delivery and its lifecycle ============================== */
enum Ev { ENQUEUE, CLAIM, ACCEPT, RETRY, GIVE_UP, PERM_FAIL, RECEIPT, BOUNCE }

enum DeliveryStatus {
    CREATED, QUEUED, SENDING, SENT, DELIVERED, RETRYING, FAILED, DEAD;
    private static final Map<DeliveryStatus, Map<Ev, DeliveryStatus>> T = new EnumMap<>(DeliveryStatus.class);
    private static void allow(DeliveryStatus from, Ev e, DeliveryStatus to) { T.computeIfAbsent(from, k -> new EnumMap<>(Ev.class)).put(e, to); }
    static {
        allow(CREATED, Ev.ENQUEUE, QUEUED);
        allow(QUEUED, Ev.CLAIM, SENDING);
        allow(RETRYING, Ev.CLAIM, SENDING);
        allow(SENDING, Ev.ACCEPT, SENT);
        allow(SENDING, Ev.RETRY, RETRYING);          // temporary failure, tries left
        allow(SENDING, Ev.GIVE_UP, DEAD);            // temporary failure, no tries left: dead letter
        allow(SENDING, Ev.PERM_FAIL, FAILED);        // bad address, rejected, expired
        allow(SENT, Ev.RECEIPT, DELIVERED);
        allow(SENT, Ev.BOUNCE, FAILED);
    }
    boolean allows(Ev e) { return T.getOrDefault(this, Map.of()).containsKey(e); }
    DeliveryStatus on(Ev e) {
        DeliveryStatus to = T.getOrDefault(this, Map.of()).get(e);
        if (to == null) throw new IllegalStateException("no " + e + " from " + this);
        return to;
    }
    boolean settled() { return this == SENT || this == DELIVERED || this == FAILED || this == DEAD; }
}

final class Delivery {
    final long id, notificationId, userId, expiresAt;
    final String channel, eventType, to, subject, body, locale;
    private DeliveryStatus status = DeliveryStatus.CREATED;   // guarded by this
    int attempts;
    long notBefore;
    String provider, providerMessageId, lastError, stickyProvider;
    final List<String> history = new ArrayList<>();

    Delivery(long id, long notificationId, long userId, String channel, String eventType, String to, String subject,
             String body, String locale, long notBefore, long expiresAt) {
        this.id = id; this.notificationId = notificationId; this.userId = userId; this.channel = channel;
        this.eventType = eventType; this.to = to; this.subject = subject; this.body = body; this.locale = locale;
        this.notBefore = notBefore; this.expiresAt = expiresAt;
    }

    synchronized DeliveryStatus status() { return status; }

    /** The one place a status changes. Refused (false) if the table has no arrow: the caller lost a race. */
    synchronized boolean move(Ev e, long now, String why) {
        if (!status.allows(e)) return false;
        DeliveryStatus from = status;
        status = status.on(e);
        history.add(now + " " + from + " -> " + status + ": " + why);
        return true;
    }

    /** QUEUED or RETRYING -> SENDING. Of two threads holding the same delivery, exactly one gets true. */
    synchronized boolean claim(long now) {
        if (!move(Ev.CLAIM, now, "claimed by " + Thread.currentThread().getName())) return false;
        attempts++;
        return true;
    }
}

record DeadLetter(long deliveryId, String channel, int attempts, String lastError, long at) {}

final class Notification {
    final long id;
    final NotificationRequest request;
    final Map<String, String> channels = new LinkedHashMap<>();   // channel -> "queued ..." or "skipped: why"
    final List<Delivery> deliveries = new ArrayList<>();
    Notification(long id, NotificationRequest r) { this.id = id; this.request = r; }
}

record SubmitResult(boolean accepted, long notificationId, boolean duplicate, String reason, Map<String, String> channels) {
    static SubmitResult rejected(String why) { return new SubmitResult(false, 0, false, why, Map.of()); }
}

/* ============================== the service ============================== */
public final class NotificationService {
    /** One channel's queue: due deliveries first. */
    private record Entry(Delivery d, long at, long seq, Clock clock) implements Delayed {
        public long getDelay(TimeUnit unit) { return unit.convert(at - clock.millis(), TimeUnit.MILLISECONDS); }
        public int compareTo(Delayed o) {
            Entry e = (Entry) o;
            return at != e.at ? Long.compare(at, e.at) : Long.compare(seq, e.seq);
        }
    }
    private static final class Lane {
        final DelayQueue<Entry> queue = new DelayQueue<>();
        FixedWindowLimiter throughput;                            // null: no channel-wide limit
    }

    private final Clock clock;
    private final Users users;
    private final TemplateStore templates;
    private final RetryPolicy retry;
    private final Random random;
    private final Map<String, EventType> types = new ConcurrentHashMap<>();
    private final Map<String, Channel> channels = new ConcurrentHashMap<>();
    private final Map<String, Lane> lanes = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Long> byKey = new ConcurrentHashMap<>();
    private final Map<Long, Notification> notifications = new ConcurrentHashMap<>();
    private final Map<String, Delivery> byProviderMessage = new ConcurrentHashMap<>();
    private final List<DeadLetter> deadLetters = new CopyOnWriteArrayList<>();
    private final List<Thread> workers = new ArrayList<>();
    private final AtomicLong ids = new AtomicLong(), seq = new AtomicLong();
    private FixedWindowLimiter marketingCap = new FixedWindowLimiter(Integer.MAX_VALUE, 86_400_000);

    NotificationService(Clock clock, Users users, TemplateStore templates, RetryPolicy retry, Random random) {
        this.clock = clock; this.users = users; this.templates = templates; this.retry = retry; this.random = random;
    }

    void register(Channel c) { channels.put(c.id(), c); lanes.put(c.id(), new Lane()); }   // a new channel: one line
    void define(EventType t) { types.put(t.name(), t); }
    void marketingCapPerDay(int n) { marketingCap = new FixedWindowLimiter(n, 86_400_000); }
    void throughput(String channel, int perSecond) { lanes.get(channel).throughput = new FixedWindowLimiter(perSecond, 1000); }
    List<DeadLetter> deadLetters() { return deadLetters; }
    Notification notification(long id) { return notifications.get(id); }

    /** validate -> dedup -> preferences -> render -> enqueue one delivery per allowed channel. */
    public SubmitResult submit(NotificationRequest r) {
        EventType type = types.get(r.eventType());
        if (type == null) return SubmitResult.rejected("unknown event type " + r.eventType());
        if (r.idempotencyKey() == null || r.idempotencyKey().isBlank()) return SubmitResult.rejected("an idempotency key is required");
        Set<String> missing = new TreeSet<>(templates.variablesOf(type.name()));
        missing.removeAll(r.data().keySet());
        if (!missing.isEmpty()) return SubmitResult.rejected("missing variables " + missing);
        Optional<UserProfile> user = users.user(r.userId());
        if (user.isEmpty()) return SubmitResult.rejected("unknown user " + r.userId());

        long id = ids.incrementAndGet();
        Long first = byKey.putIfAbsent(r.idempotencyKey(), id);   // atomic: of two equal requests, one wins
        if (first != null) return new SubmitResult(true, first, true, "duplicate of notification " + first, Map.of());

        Notification n = new Notification(id, r);
        long now = clock.millis();
        List<Entry> toQueue = new ArrayList<>();
        synchronized (n) {
            for (String ch : type.channels()) n.channels.put(ch, plan(n, type, user.get(), ch, now, toQueue));
            notifications.put(id, n);
        }
        for (Entry e : toQueue) lanes.get(e.d().channel).queue.put(e);
        return new SubmitResult(true, id, false, "accepted", Map.copyOf(n.channels));
    }

    private String plan(Notification n, EventType type, UserProfile u, String ch, long now, List<Entry> out) {
        Channel c = channels.get(ch);
        Category cat = type.category();
        Preferences p = users.prefs(u.id());
        if (c == null) return "skipped: no channel " + ch;
        if (!cat.ignoresOptOut && !p.allows(cat, ch)) return "skipped: opted out of " + cat + " on " + ch;
        Optional<String> to = c.addressOf(u);
        if (to.isEmpty()) return "skipped: no address";
        Optional<Template> t = templates.find(type.name(), ch, u.locale());
        if (t.isEmpty()) return "skipped: no template";
        long base = Math.max(now, n.request.sendAt());              // a scheduled send waits until sendAt
        long at = c.interruptive() && !cat.ignoresQuietHours ? p.quietUntil(base, u.zone()) : base;
        if (cat == Category.MARKETING && marketingCap.tryAcquire(u.id() + ":" + ch, at) > 0) return "skipped: frequency cap";
        String subject = t.get().subject() == null ? null : Renderer.render(t.get().subject(), n.request.data());
        String body = Renderer.render(t.get().body(), n.request.data());
        Delivery d = new Delivery(ids.incrementAndGet(), n.id, u.id(), ch, type.name(), to.get(), subject, body,
                                  t.get().locale(), at, base + type.ttlMs());
        d.move(Ev.ENQUEUE, now, "queued for " + at);
        n.deliveries.add(d);
        out.add(new Entry(d, at, seq.incrementAndGet(), clock));
        return at > now ? "queued for " + at + " (" + (at - now) / 60_000 + " min)" : "queued";
    }

    /** A worker took this delivery from its channel's queue. */
    void process(Delivery d) {
        long now = clock.millis();
        Lane lane = lanes.get(d.channel);
        long wait = lane.throughput == null ? 0 : lane.throughput.tryAcquire(d.channel, now);
        if (wait > 0) { lane.queue.put(new Entry(d, now + wait, seq.incrementAndGet(), clock)); return; }   // wait, no attempt used
        if (!d.claim(now)) return;                                  // another thread has it, or it is finished
        if (now > d.expiresAt) { d.move(Ev.PERM_FAIL, now, "expired before it could be sent"); return; }
        SendResult r = channels.get(d.channel).send(new OutboundMessage("d-" + d.id, d.to, d.subject, d.body, d.stickyProvider));
        now = clock.millis();
        switch (r) {
            case Accepted a -> {
                d.provider = a.provider();
                d.providerMessageId = a.providerMessageId();
                byProviderMessage.put(a.provider() + ":" + a.providerMessageId(), d);
                d.move(Ev.ACCEPT, now, "accepted by " + a.provider());
            }
            case PermFailure f -> { d.lastError = f.reason(); d.move(Ev.PERM_FAIL, now, f.provider() + ": " + f.reason()); }
            case TempFailure t -> {
                d.lastError = t.reason();
                if (t.maybeSent()) d.stickyProvider = t.provider();      // next try: same provider, same key
                OptionalLong w = retry.delayAfter(d.attempts, random);
                if (w.isPresent() && now + w.getAsLong() < d.expiresAt) {
                    d.move(Ev.RETRY, now, t.reason() + "; retry in " + w.getAsLong() + " ms");
                    lane.queue.put(new Entry(d, now + w.getAsLong(), seq.incrementAndGet(), clock));
                } else {
                    d.move(Ev.GIVE_UP, now, t.reason() + "; gave up after " + d.attempts + " attempts");
                    deadLetters.add(new DeadLetter(d.id, d.channel, d.attempts, t.reason(), now));
                }
            }
        }
    }

    /** The provider's delivery report (a webhook). A repeated report is refused by the state table. */
    boolean onReceipt(String provider, String providerMessageId, boolean delivered) {
        Delivery d = byProviderMessage.get(provider + ":" + providerMessageId);
        return d != null && d.move(delivered ? Ev.RECEIPT : Ev.BOUNCE, clock.millis(), delivered ? "handset reported delivered" : "bounced");
    }

    /** Used by a recovery sweep: put a delivery back in its queue. The claim makes a duplicate entry harmless. */
    void requeue(Delivery d) { lanes.get(d.channel).queue.put(new Entry(d, clock.millis(), seq.incrementAndGet(), clock)); }

    /** Deterministic tests: process every due delivery on this thread. */
    void runDue() {
        for (boolean progress = true; progress; ) {
            progress = false;
            for (Lane lane : lanes.values())
                for (Entry e; (e = lane.queue.poll()) != null; progress = true) process(e.d());
        }
    }

    OptionalLong nextDueAt() {
        OptionalLong best = OptionalLong.empty();
        for (Lane lane : lanes.values()) {
            Entry e = lane.queue.peek();
            if (e != null && (best.isEmpty() || e.at() < best.getAsLong())) best = OptionalLong.of(e.at());
        }
        return best;
    }

    /** A worker pool per channel: a slow SMS provider cannot hold up email. */
    void start(int perChannel) {
        for (String ch : lanes.keySet())
            for (int i = 0; i < perChannel; i++) {
                Lane lane = lanes.get(ch);
                Thread t = new Thread(() -> {
                    try { while (true) process(lane.queue.take().d()); }
                    catch (InterruptedException e) { /* shutdown */ }
                }, ch + "-worker-" + i);
                t.start();
                workers.add(t);
            }
    }

    void shutdown() throws InterruptedException {
        for (Thread t : workers) t.interrupt();
        for (Thread t : workers) t.join();
        workers.clear();
    }

    boolean awaitSettled(long timeoutMs) throws InterruptedException {
        long end = System.currentTimeMillis() + timeoutMs;
        while (System.currentTimeMillis() < end) {
            boolean all = true;
            for (Notification n : notifications.values())
                synchronized (n) { for (Delivery d : n.deliveries) if (!d.status().settled()) { all = false; break; } }
            if (all) return true;
            Thread.sleep(5);
        }
        return false;
    }

    /* ============================== demo and checks ============================== */
    /** A fake vendor. Remembers keys it accepted, as many real providers do with an idempotency key. */
    static final class FakeProvider implements Provider {
        enum Mode { OK, DOWN, TIMEOUT_ONCE, FLAKY }
        final String name;
        volatile Mode mode = Mode.OK;
        final Set<String> invalid = ConcurrentHashMap.newKeySet();
        final AtomicInteger calls = new AtomicInteger();
        final Map<String, String> acceptedKeys = new ConcurrentHashMap<>();
        final Map<String, AtomicInteger> phone;                     // what reached the user's device, by key
        final List<Long> callTimes = new CopyOnWriteArrayList<>();
        final Clock clock;
        FakeProvider(String name, Map<String, AtomicInteger> phone, Clock clock) { this.name = name; this.phone = phone; this.clock = clock; }
        public String name() { return name; }
        public SendResult send(OutboundMessage m) {
            calls.incrementAndGet();
            callTimes.add(clock.millis());
            if (invalid.contains(m.to())) return new PermFailure(name, "invalid number " + m.to());
            if (mode == Mode.DOWN) return new TempFailure(name, name + " returned 503", false);
            if (mode == Mode.FLAKY && ThreadLocalRandom.current().nextInt(100) < 30) return new TempFailure(name, name + " returned 503", false);
            String[] fresh = { null };
            String pid = acceptedKeys.computeIfAbsent(m.dedupKey(), k -> fresh[0] = name + "-" + calls.get());
            if (fresh[0] != null) phone.computeIfAbsent(m.dedupKey(), k -> new AtomicInteger()).incrementAndGet();
            if (mode == Mode.TIMEOUT_ONCE && fresh[0] != null) return new TempFailure(name, name + " timed out", true);
            return new Accepted(name, pid);
        }
    }

    static final long T0 = ZonedDateTime.of(2026, 3, 10, 10, 0, 0, 0, ZoneId.of("Asia/Kolkata")).toInstant().toEpochMilli();

    /** One world for a test: users, templates, event types, channels with fake providers. */
    static final class World {
        final Map<String, AtomicInteger> phone = new ConcurrentHashMap<>();
        final Clock clock;
        final Users users = new Users();
        final TemplateStore templates = new TemplateStore();
        final FakeProvider smsA, smsB, mail, push;
        final ProviderChannel sms;
        final InAppChannel inApp = new InAppChannel();
        final NotificationService svc;
        final Preferences asha, ben;

        World(Clock clock, RetryPolicy retry) { this(clock, retry, 30_000); }

        World(Clock clock, RetryPolicy retry, long coolMs) {
            this.clock = clock;
            smsA = new FakeProvider("sms-primary", phone, clock);
            smsB = new FakeProvider("sms-secondary", phone, clock);
            mail = new FakeProvider("mail", phone, clock);
            push = new FakeProvider("push", phone, clock);
            asha = users.add(new UserProfile(1, "asha@example.com", "+919800000001", "tok-asha", "hi-IN", ZoneId.of("Asia/Kolkata")));
            asha.categoryChannelOff.add("MARKETING:SMS");
            asha.quietStart = LocalTime.of(22, 0);
            asha.quietEnd = LocalTime.of(8, 0);
            ben = users.add(new UserProfile(2, "ben@example.com", null, "tok-ben", "en-GB", ZoneId.of("Europe/London")));
            templates.add(new Template("OTP", "SMS", "en", null, "{{code}} is your login code. It expires in 5 minutes."));
            templates.add(new Template("OTP", "SMS", "hi", null, "{{code}} aapka login code hai. Yeh 5 minute mein khatam hoga."));
            templates.add(new Template("ORDER_SHIPPED", "EMAIL", "en", "Order {{order_id}} is on its way", "Hi {{name}}, order {{order_id}} has shipped. Track it: {{link}}"));
            templates.add(new Template("ORDER_SHIPPED", "PUSH", "en", null, "Order {{order_id}} has shipped"));
            templates.add(new Template("ORDER_SHIPPED", "IN_APP", "en", null, "Order {{order_id}} has shipped. Arriving {{eta}}."));
            templates.add(new Template("WEEKLY_OFFER", "EMAIL", "en", "{{discount}} off this week", "Hi {{name}}, {{discount}} off everything until Sunday."));
            templates.add(new Template("WEEKLY_OFFER", "SMS", "en", null, "{{discount}} off until Sunday. Reply STOP to opt out."));
            templates.add(new Template("WEEKLY_OFFER", "PUSH", "en", null, "{{discount}} off this week"));
            svc = new NotificationService(clock, users, templates, retry, new Random(7));
            sms = new ProviderChannel("SMS", true, UserProfile::phone, coolMs, clock, smsA, smsB);
            svc.register(sms);
            svc.register(new ProviderChannel("EMAIL", false, UserProfile::email, coolMs, clock, mail));
            svc.register(new ProviderChannel("PUSH", true, UserProfile::pushToken, coolMs, clock, push));
            svc.register(inApp);
            svc.define(new EventType("OTP", Category.SECURITY, List.of("SMS"), 5 * 60_000));
            svc.define(new EventType("ORDER_SHIPPED", Category.TRANSACTIONAL, List.of("PUSH", "EMAIL", "IN_APP"), 86_400_000));
            svc.define(new EventType("WEEKLY_OFFER", Category.MARKETING, List.of("EMAIL", "SMS", "PUSH"), 3 * 86_400_000L));
        }
    }

    static Delivery only(World w, SubmitResult r, String ch) {
        for (Delivery d : w.svc.notification(r.notificationId()).deliveries) if (d.channel.equals(ch)) return d;
        throw new AssertionError("no " + ch + " delivery: " + r.channels());
    }
    static Map<String, String> otp(String code) { return Map.of("code", code); }
    static Map<String, String> shipped(String order) { return Map.of("name", "Ben", "order_id", order, "link", "https://example.com/t/" + order, "eta", "Thursday"); }
    static Map<String, String> offer() { return Map.of("name", "Asha", "discount", "20%"); }

    static void flowsAndPreferences() {
        FakeClock c = new FakeClock(T0);
        World w = new World(c, new BackoffWithJitter(1000, 60_000, 4));
        SubmitResult r = w.svc.submit(new NotificationRequest("login-1", "OTP", 1, otp("482913")));
        w.svc.runDue();
        Delivery d = only(w, r, "SMS");
        assert d.status() == DeliveryStatus.SENT && d.provider.equals("sms-primary") : d.history;
        assert d.body.equals("482913 aapka login code hai. Yeh 5 minute mein khatam hoga.") && d.locale.equals("hi") : d.body;
        SubmitResult s = w.svc.submit(new NotificationRequest("order-77-shipped", "ORDER_SHIPPED", 2, shipped("77")));
        w.svc.runDue();
        assert s.channels().keySet().equals(Set.of("PUSH", "EMAIL", "IN_APP")) && only(w, s, "EMAIL").locale.equals("en") : s;
        assert only(w, s, "EMAIL").subject.equals("Order 77 is on its way") && w.inApp.inbox.get("user:2").size() == 1;
        System.out.println("flows: OTP sent in Hindi via sms-primary; order shipped to Ben on push, email and in-app, in en (no en-GB template): OK");

        c.set(ZonedDateTime.of(2026, 3, 10, 23, 30, 0, 0, ZoneId.of("Asia/Kolkata")).toInstant().toEpochMilli());
        SubmitResult o = w.svc.submit(new NotificationRequest("offer-wk11-asha", "WEEKLY_OFFER", 1, offer()));
        w.svc.runDue();
        assert o.channels().get("SMS").equals("skipped: opted out of MARKETING on SMS") : o;
        assert only(w, o, "EMAIL").status() == DeliveryStatus.SENT : "email makes no sound, so quiet hours do not hold it";
        Delivery p = only(w, o, "PUSH");
        long eight = ZonedDateTime.of(2026, 3, 11, 8, 0, 0, 0, ZoneId.of("Asia/Kolkata")).toInstant().toEpochMilli();
        assert p.status() == DeliveryStatus.QUEUED && p.notBefore == eight : p.notBefore;
        w.asha.channelsOff.add("SMS");
        SubmitResult late = w.svc.submit(new NotificationRequest("login-2", "OTP", 1, otp("100200")));
        w.svc.runDue();
        assert only(w, late, "SMS").status() == DeliveryStatus.SENT : "security ignores opt-out and quiet hours";
        c.set(eight);
        w.svc.runDue();
        assert p.status() == DeliveryStatus.SENT;
        System.out.println("preferences: offer at 23:30 IST -> email now, SMS skipped (opted out), push held until 08:00 IST; an OTP ignores SMS off and quiet hours: OK");

        int before = w.smsA.calls.get();
        SubmitResult bad = w.svc.submit(new NotificationRequest("order-78-shipped", "ORDER_SHIPPED", 2, Map.of("name", "Ben", "order_id", "78")));
        assert !bad.accepted() && bad.reason().equals("missing variables [eta, link]") : bad;
        SubmitResult again = w.svc.submit(new NotificationRequest("login-2", "OTP", 1, otp("100200")));
        w.svc.runDue();
        assert again.duplicate() && again.notificationId() == late.notificationId() && w.smsA.calls.get() == before;
        System.out.println("validation and dedup: missing {{eta}} and {{link}} rejected before anything is queued; the same key twice -> one notification, one SMS: OK");

        w.svc.marketingCapPerDay(2);
        c.set(T0 + 86_400_000L * 2);
        String[] got = new String[3];
        for (int i = 0; i < 3; i++) got[i] = w.svc.submit(new NotificationRequest("offer-b-" + i, "WEEKLY_OFFER", 2, offer())).channels().get("EMAIL");
        assert got[0].equals("queued") && got[1].equals("queued") && got[2].equals("skipped: frequency cap") : List.of(got);
        System.out.println("frequency cap: 2 marketing emails a day; the third the same day is skipped: OK");

        Delivery e = only(w, s, "EMAIL");
        assert w.svc.onReceipt("mail", e.providerMessageId, true) && e.status() == DeliveryStatus.DELIVERED;
        assert !w.svc.onReceipt("mail", e.providerMessageId, true) : "a repeated webhook changes nothing";
        assert w.svc.onReceipt("push", only(w, s, "PUSH").providerMessageId, false) && only(w, s, "PUSH").status() == DeliveryStatus.FAILED;
        System.out.println("receipts: delivered -> DELIVERED, the same receipt again refused, bounce -> FAILED: OK");
    }

    static void failoverRetriesAndExpiry() {
        FakeClock c = new FakeClock(T0);
        World w = new World(c, new BackoffWithJitter(1000, 60_000, 4));
        w.smsA.mode = FakeProvider.Mode.DOWN;
        for (int i = 0; i < 10; i++) w.svc.submit(new NotificationRequest("f" + i, "OTP", 1, otp("1" + i)));
        w.svc.runDue();
        assert w.smsB.calls.get() == 10 && w.smsA.calls.get() == 3 && w.sms.breaker("sms-primary").isOpen() : w.smsA.calls;
        c.advance(30_001);
        w.smsA.mode = FakeProvider.Mode.OK;
        w.svc.submit(new NotificationRequest("f-probe", "OTP", 1, otp("99")));
        w.svc.runDue();
        assert w.smsA.calls.get() == 4 && !w.sms.breaker("sms-primary").isOpen() : "the probe went to the primary and closed it";
        System.out.println("failover: primary down -> 10 SMS via the secondary; the primary was called 3 times, then its breaker opened; one probe after 30 s closed it: OK");

        w.smsA.mode = FakeProvider.Mode.DOWN;
        w.smsB.mode = FakeProvider.Mode.DOWN;
        SubmitResult r = w.svc.submit(new NotificationRequest("down-1", "OTP", 1, otp("7")));
        long start = c.millis();
        List<Long> tries = new ArrayList<>();
        for (OptionalLong n; (n = w.svc.nextDueAt()).isPresent(); ) {
            c.set(Math.max(c.millis(), n.getAsLong()));
            tries.add(c.millis() - start);
            w.svc.runDue();
        }
        Delivery d = only(w, r, "SMS");
        assert d.status() == DeliveryStatus.DEAD && d.attempts == 4 && tries.size() == 4 : d.history;
        assert w.svc.deadLetters().size() == 1 && w.svc.deadLetters().get(0).deliveryId() == d.id;
        w.smsA.mode = FakeProvider.Mode.OK;
        w.smsB.mode = FakeProvider.Mode.OK;
        c.advance(60_000);                                              // let both breakers cool down
        w.smsA.invalid.add("+919800000009");
        w.users.add(new UserProfile(9, null, "+919800000009", null, "en", ZoneId.of("Asia/Kolkata")));
        int b = w.smsB.calls.get();
        SubmitResult bad = w.svc.submit(new NotificationRequest("bad-1", "OTP", 9, otp("5")));
        w.svc.runDue();
        assert only(w, bad, "SMS").status() == DeliveryStatus.FAILED && only(w, bad, "SMS").attempts == 1 && w.smsB.calls.get() == b;
        System.out.println("retries: both providers down -> 4 attempts at " + tries + " ms then a dead letter; an invalid number -> FAILED after 1 call, no failover: OK");

        World t = new World(new FakeClock(T0), new BackoffWithJitter(1000, 60_000, 4));
        t.smsA.mode = FakeProvider.Mode.TIMEOUT_ONCE;
        SubmitResult x = t.svc.submit(new NotificationRequest("t-1", "OTP", 1, otp("31")));
        t.svc.runDue();
        Delivery td = only(t, x, "SMS");
        assert td.status() == DeliveryStatus.RETRYING && td.stickyProvider.equals("sms-primary") && t.smsB.calls.get() == 0;
        ((FakeClock) t.clock).set(t.svc.nextDueAt().getAsLong());
        t.svc.runDue();
        assert td.status() == DeliveryStatus.SENT && td.attempts == 2 && t.phone.get("d-" + td.id).get() == 1 : t.phone;
        System.out.println("timeout: the primary took the SMS but timed out -> retried on the same provider with the same key; 1 SMS on the phone: OK");

        World e = new World(new FakeClock(T0), new BackoffWithJitter(1000, 60_000, 4));
        SubmitResult old = e.svc.submit(new NotificationRequest("slow-1", "OTP", 1, otp("8")));
        ((FakeClock) e.clock).advance(6 * 60_000);                       // a backlog: it waited 6 minutes
        e.svc.runDue();
        assert only(e, old, "SMS").status() == DeliveryStatus.FAILED && e.smsA.calls.get() == 0;
        System.out.println("expiry: an OTP that waited 6 minutes in the queue -> FAILED (expired), never sent: OK");

        World q = new World(new FakeClock(T0), new BackoffWithJitter(1000, 60_000, 4));
        q.svc.throughput("SMS", 2);
        for (int i = 0; i < 5; i++) q.svc.submit(new NotificationRequest("rl" + i, "OTP", 1, otp("4" + i)));
        FakeClock qc = (FakeClock) q.clock;
        for (OptionalLong n; (n = q.svc.nextDueAt()).isPresent(); ) { qc.set(Math.max(qc.millis(), n.getAsLong())); q.svc.runDue(); }
        List<Long> at = new ArrayList<>();
        for (long t1 : q.smsA.callTimes) at.add(t1 - T0);
        assert at.equals(List.of(0L, 0L, 1000L, 1000L, 2000L)) : at;
        System.out.println("rate limit: SMS channel at 2 per second; 5 OTPs sent at " + at + " ms, none dropped, no attempt used: OK");
    }

    static void stateTable() {
        int legal = 0, refused = 0;
        for (DeliveryStatus s : DeliveryStatus.values())
            for (Ev e : Ev.values()) {
                if (s.allows(e)) { legal++; s.on(e); continue; }
                refused++;
                try { s.on(e); throw new AssertionError(s + " allowed " + e); } catch (IllegalStateException ok) { /* refused */ }
            }
        assert legal == 9 && refused == 55 : legal + " " + refused;
        Delivery d = new Delivery(1, 1, 1, "SMS", "OTP", "x", null, "b", "en", 0, Long.MAX_VALUE);
        assert !d.claim(0) : "a delivery that was never queued cannot be claimed";
        assert d.move(Ev.ENQUEUE, 0, "q") && d.claim(0) && !d.claim(0) : "the second claim loses";
        System.out.println("states: 9 legal moves, the other 55 refused; a second claim of the same delivery loses: OK");
    }

    static void sameRequestFromManyThreads() throws Exception {
        World w = new World(new SystemClock(), new BackoffWithJitter(1, 8, 4), 2);
        w.svc.start(4);
        int threads = 8, keys = 500;
        CountDownLatch go = new CountDownLatch(1);
        AtomicInteger dups = new AtomicInteger(), fresh = new AtomicInteger();
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < threads; t++) {
            List<Integer> order = new ArrayList<>();
            for (int i = 0; i < keys; i++) order.add(i);
            Collections.shuffle(order, new Random(t));
            Thread th = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                for (int i : order) {
                    SubmitResult r = w.svc.submit(new NotificationRequest("k" + i, "OTP", 1, otp("" + i)));
                    (r.duplicate() ? dups : fresh).incrementAndGet();
                }
            });
            th.start();
            ts.add(th);
        }
        go.countDown();
        for (Thread th : ts) th.join();
        assert w.svc.awaitSettled(10_000);
        w.svc.shutdown();
        assert fresh.get() == keys && dups.get() == (threads - 1) * keys : fresh + " " + dups;
        assert w.phone.size() == keys && w.phone.values().stream().allMatch(n -> n.get() == 1) && w.smsA.calls.get() == keys;
        System.out.println("threads: 8 threads sent the same " + keys + " requests: " + fresh + " notifications, " + dups + " answered as duplicates, every SMS sent once: OK");
    }

    static void duplicateQueueEntriesAndFlakyProviders() throws Exception {
        World w = new World(new SystemClock(), new BackoffWithJitter(1, 8, 4), 2);
        w.mail.mode = FakeProvider.Mode.FLAKY;
        w.push.mode = FakeProvider.Mode.FLAKY;
        w.svc.start(4);
        List<Delivery> all = new CopyOnWriteArrayList<>();
        int n = 500;
        for (int i = 0; i < n; i++) {
            SubmitResult r = w.svc.submit(new NotificationRequest("o" + i, "ORDER_SHIPPED", 2, shipped("" + i)));
            all.addAll(w.svc.notification(r.notificationId()).deliveries);
        }
        Thread[] sweepers = new Thread[4];
        for (int t = 0; t < sweepers.length; t++) {
            sweepers[t] = new Thread(() -> { for (Delivery d : all) w.svc.requeue(d); });   // a sweep racing the workers
            sweepers[t].start();
        }
        for (Thread t : sweepers) t.join();
        assert w.svc.awaitSettled(20_000);
        Thread.sleep(30);                                               // let the leftover queue entries be refused
        w.svc.shutdown();
        int sent = 0, dead = 0;
        for (Delivery d : all) {
            DeliveryStatus s = d.status();
            assert s == DeliveryStatus.SENT || s == DeliveryStatus.DEAD : s + " " + d.history;
            assert d.attempts >= 1 && d.attempts <= 4 : d.attempts;
            AtomicInteger got = w.phone.get("d-" + d.id);
            if (s == DeliveryStatus.SENT) { sent++; assert d.channel.equals("IN_APP") || got.get() == 1 : d.history; }
            else { dead++; assert got == null : "a dead letter never reached the user"; }
        }
        assert sent + dead == 3 * n && w.svc.deadLetters().size() == dead;
        System.out.println("threads: 4 workers per channel, providers failing 30% of calls, every delivery queued 4 more times by sweepers: "
                + all.size() + " deliveries, " + sent + " sent, " + dead + " dead letters (numbers vary), none sent twice: OK");
    }

    /** The bug the putIfAbsent fixes: check, then insert. Shown, not asserted: a race may or may not happen on a run. */
    static void naiveDedupForComparison() throws Exception {
        Map<String, Long> seen = new ConcurrentHashMap<>();
        AtomicInteger created = new AtomicInteger();
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < 8; t++) {
            Thread th = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                for (int i = 0; i < 500; i++) {
                    String k = "k" + i;
                    if (!seen.containsKey(k)) {                          // check ...
                        Thread.yield();                                  // ... (another thread runs here) ...
                        seen.put(k, (long) i);                           // ... then act
                        created.incrementAndGet();
                    }
                }
            });
            th.start();
            ts.add(th);
        }
        go.countDown();
        for (Thread th : ts) th.join();
        System.out.println("threads, for comparison: check-then-insert dedup created " + created + " notifications for 500 keys (varies; putIfAbsent always gives 500)");
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        flowsAndPreferences();
        failoverRetriesAndExpiry();
        stateTable();
        sameRequestFromManyThreads();
        duplicateQueueEntriesAndFlakyProviders();
        naiveDedupForComparison();
        System.out.println("NotificationService: OK");
    }
}
