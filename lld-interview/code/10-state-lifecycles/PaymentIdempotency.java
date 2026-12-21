import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Supplier;

/* Page 10 · State and lifecycles: a payment lifecycle and idempotency keys.
   Payment: Created -> Authorised -> Captured -> Refunded, with Failed (declined),
   Voided (cancelled before capture, or the authorisation expired).
   The client's reply can be lost on the network, so it retries. Two requests:
   pay      creates a payment, authorises and captures it in one call ("a sale").
            Without a key, a retry creates a second payment: the customer pays twice.
   capture  captures an existing payment. Without a key, the state machine refuses the
            retry (409), so the money is safe, but the client is told its capture failed.
   With a key, the server stores key -> (fingerprint, response) and answers a repeat with
   the stored response. Same key, different request: 422. Same key while the first is
   still running: 409. A real-thread test sends one key from 8 threads at once.
   Last: an at-least-once consumer that dedupes by event id. */
public class PaymentIdempotency {

    enum PayStatus { CREATED, AUTHORISED, CAPTURED, VOIDED, FAILED, REFUNDED }
    enum PayEvent { AUTHORISE, DECLINE, CAPTURE, VOID, EXPIRE, REFUND }

    static final Map<PayStatus, Map<PayEvent, PayStatus>> TABLE = new EnumMap<>(PayStatus.class);
    static {
        for (PayStatus s : PayStatus.values()) TABLE.put(s, new EnumMap<>(PayEvent.class));
        TABLE.get(PayStatus.CREATED).put(PayEvent.AUTHORISE, PayStatus.AUTHORISED);
        TABLE.get(PayStatus.CREATED).put(PayEvent.DECLINE, PayStatus.FAILED);
        TABLE.get(PayStatus.AUTHORISED).put(PayEvent.CAPTURE, PayStatus.CAPTURED);
        TABLE.get(PayStatus.AUTHORISED).put(PayEvent.VOID, PayStatus.VOIDED);
        TABLE.get(PayStatus.AUTHORISED).put(PayEvent.EXPIRE, PayStatus.VOIDED);
        TABLE.get(PayStatus.CAPTURED).put(PayEvent.REFUND, PayStatus.REFUNDED);
    }

    static final class Payment {
        final String id; final long amount;
        private PayStatus status = PayStatus.CREATED;
        Payment(String id, long amount) { this.id = id; this.amount = amount; }
        synchronized PayStatus status() { return status; }
        synchronized void move(PayEvent e) {
            PayStatus to = TABLE.get(status).get(e);
            if (to == null) throw new IllegalStateException("cannot " + e + " when " + status);
            status = to;
        }
    }

    /* stands in for the card network: every capture takes real money */
    static final class FakeBank {
        final AtomicInteger captures = new AtomicInteger();
        final AtomicLong taken = new AtomicLong();
        void capture(long amount) { captures.incrementAndGet(); taken.addAndGet(amount); }
    }

    record Response(int status, String body, boolean replayed) {
        Response(int status, String body) { this(status, body, false); }
        Response asReplay() { return new Response(status, body, true); }
    }

    /* ---------------- the idempotency layer ---------------- */
    static final class IdempotencyStore {
        private record Entry(String fingerprint, Response response) {}   // response null = still running
        private final ConcurrentHashMap<String, Entry> entries = new ConcurrentHashMap<>();

        Response run(String key, String fingerprint, Supplier<Response> work) {
            if (key == null) return work.get();                           // no key: no protection
            Entry mine = new Entry(fingerprint, null);
            Entry seen = entries.putIfAbsent(key, mine);                  // claim the key atomically
            if (seen != null) {
                if (!seen.fingerprint().equals(fingerprint))
                    return new Response(422, "key " + key + " was used for a different request");
                if (seen.response() == null)
                    return new Response(409, "a request with key " + key + " is still running");
                return seen.response().asReplay();                         // the stored answer
            }
            Response r;
            try { r = work.get(); }
            catch (RuntimeException e) { entries.remove(key, mine); throw e; }   // nothing done: retry is safe
            entries.put(key, new Entry(fingerprint, r));
            return r;
        }
        int size() { return entries.size(); }
    }

    /* ---------------- the payment API ---------------- */
    static final class PaymentApi {
        final FakeBank bank = new FakeBank();
        final IdempotencyStore keys = new IdempotencyStore();
        final Map<String, Payment> payments = new ConcurrentHashMap<>();
        private final AtomicInteger seq = new AtomicInteger();
        volatile long workMillis = 0;                                     // how slow the bank is

        /* POST /payments {order, amount}: authorise and capture in one call */
        Response pay(String key, String order, long amount) {
            return keys.run(key, "POST /payments order=" + order + " amount=" + amount, () -> {
                Payment p = new Payment("P-" + seq.incrementAndGet(), amount);
                payments.put(p.id, p);
                p.move(PayEvent.AUTHORISE);
                slowBank();
                bank.capture(amount);
                p.move(PayEvent.CAPTURE);
                return new Response(201, p.id + " CAPTURED " + amount);
            });
        }

        /* POST /payments/{id}/authorise: puts a hold on the card, no money moves yet */
        Response authorise(String key, String order, long amount) {
            return keys.run(key, "POST /payments/authorise order=" + order + " amount=" + amount, () -> {
                Payment p = new Payment("P-" + seq.incrementAndGet(), amount);
                payments.put(p.id, p);
                p.move(PayEvent.AUTHORISE);
                return new Response(201, p.id + " AUTHORISED " + amount);
            });
        }

        /* POST /payments/{id}/capture: the state machine is checked before the bank is called */
        Response capture(String key, String paymentId) {
            return keys.run(key, "POST /payments/" + paymentId + "/capture", () -> {
                Payment p = payments.get(paymentId);
                synchronized (p) {
                    if (TABLE.get(p.status()).get(PayEvent.CAPTURE) == null)
                        return new Response(409, "cannot CAPTURE when " + p.status());
                    bank.capture(p.amount);
                    p.move(PayEvent.CAPTURE);
                }
                return new Response(200, p.id + " CAPTURED " + p.amount);
            });
        }

        private void slowBank() {
            if (workMillis == 0) return;
            try { Thread.sleep(workMillis); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        }
    }

    /* ---------------- at-least-once delivery: the consumer dedupes ---------------- */
    record PaymentCaptured(String eventId, String paymentId, long amount) {}

    static final class LoyaltyPoints {
        final Map<String, Long> points = new HashMap<>();
        private final Set<String> handled = new HashSet<>();     // a table with a unique key, in a database
        void on(PaymentCaptured e, String customer) {
            if (!handled.add(e.eventId())) return;                // seen it: do nothing
            points.merge(customer, e.amount() / 10_000, Long::sum); // 1 point per ₹100
        }
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 0. the payment lifecycle
        Payment p0 = new Payment("P-0", 100);
        p0.move(PayEvent.AUTHORISE); p0.move(PayEvent.CAPTURE); p0.move(PayEvent.REFUND);
        assert p0.status() == PayStatus.REFUNDED;
        Payment p1 = new Payment("P-x", 100);
        p1.move(PayEvent.AUTHORISE); p1.move(PayEvent.EXPIRE);
        assert p1.status() == PayStatus.VOIDED;
        try { p1.move(PayEvent.CAPTURE); assert false; }
        catch (IllegalStateException e) { assert e.getMessage().equals("cannot CAPTURE when VOIDED"); }

        // 1. pay, the reply is lost, the client retries. No key: two payments, charged twice.
        PaymentApi noKeys = new PaymentApi();
        noKeys.pay(null, "O-1", 49_900);                          // reply lost
        Response again = noKeys.pay(null, "O-1", 49_900);
        assert again.status() == 201 && again.body().startsWith("P-2");
        assert noKeys.bank.captures.get() == 2 && noKeys.bank.taken.get() == 99_800 : "double charge";

        // 2. the same with a key: one payment, the retry gets the stored response
        PaymentApi api = new PaymentApi();
        Response first = api.pay("k-7f3", "O-1", 49_900);
        Response retry = api.pay("k-7f3", "O-1", 49_900);
        assert first.status() == 201 && !first.replayed();
        assert retry.replayed() && retry.body().equals(first.body()) && retry.status() == 201;
        assert api.bank.captures.get() == 1 && api.payments.size() == 1;

        // 3. same key, different request: refused, not replayed
        Response changed = api.pay("k-7f3", "O-1", 59_900);
        assert changed.status() == 422 && api.bank.captures.get() == 1;

        // 4. a new key is a new request, even with the same body
        assert api.pay("k-8a1", "O-1", 49_900).status() == 201 && api.bank.captures.get() == 2;

        // 5. capture sent twice, no key: the state machine refuses the retry
        PaymentApi c = new PaymentApi();
        String pid = c.authorise(null, "O-2", 49_900).body().split(" ")[0];
        assert c.capture(null, pid).status() == 200;
        Response dup = c.capture(null, pid);
        assert dup.status() == 409 && dup.body().equals("cannot CAPTURE when CAPTURED");
        assert c.bank.captures.get() == 1 : "money moved once, but the client was told 409";

        // 6. capture sent twice, with a key: the retry gets the first 200 back
        PaymentApi ck = new PaymentApi();
        String pid2 = ck.authorise("a-1", "O-3", 49_900).body().split(" ")[0];
        Response c1 = ck.capture("c-1", pid2), c2 = ck.capture("c-1", pid2);
        assert c1.status() == 200 && c2.status() == 200 && c2.replayed() && ck.bank.captures.get() == 1;

        // 7. real threads: 8 copies of one request with one key, at the same moment
        PaymentApi race = new PaymentApi();
        race.workMillis = 30;
        int n = 8;
        CountDownLatch go = new CountDownLatch(1), done = new CountDownLatch(n);
        List<Response> answers = java.util.Collections.synchronizedList(new ArrayList<>());
        for (int i = 0; i < n; i++) {
            new Thread(() -> {
                try { go.await(); answers.add(race.pay("k-race", "O-9", 49_900)); }
                catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                finally { done.countDown(); }
            }).start();
        }
        go.countDown(); done.await();
        long created = answers.stream().filter(r -> r.status() == 201 && !r.replayed()).count();
        assert created == 1 : "exactly one thread did the work";
        assert answers.stream().allMatch(r -> r.status() == 201 || r.status() == 409);
        assert race.bank.captures.get() == 1 && race.payments.size() == 1;

        // ...and without a key, the same 8 requests charge 8 times
        PaymentApi raceNoKey = new PaymentApi();
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < n; i++) { Thread t = new Thread(() -> raceNoKey.pay(null, "O-9", 49_900)); ts.add(t); t.start(); }
        for (Thread t : ts) t.join();
        assert raceNoKey.bank.captures.get() == n;

        // 8. at-least-once delivery: the same event twice, points once
        LoyaltyPoints lp = new LoyaltyPoints();
        PaymentCaptured ev = new PaymentCaptured("evt-1", "P-1", 49_900);
        lp.on(ev, "asha");
        lp.on(ev, "asha");                                        // redelivered after a crash
        assert lp.points.get("asha") == 4;

        System.out.println("pay twice, no key: 2 payments, 99800 paise taken");
        System.out.println("pay twice, key k-7f3: 1 payment, retry replayed; changed amount -> 422");
        System.out.println("capture twice, no key: 409 cannot CAPTURE when CAPTURED; with key: 200 replayed");
        System.out.println("8 threads, one key: 1 capture; no key: 8 captures");
        System.out.println("PaymentIdempotency: OK");
    }
}
