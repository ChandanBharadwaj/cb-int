import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/* Page 12 · Contracts, errors, extensibility and testing: a testable transfer service, and a
   hand-written test suite that shows the four kinds of test double.
   - TransferService    receives everything that touches the outside world: a WalletStore, a
                        Notifier, a java.time.Clock and an IdGenerator. Those four are its seams.
                        Rules: daily limit Rs 10,000 per sender per UTC day; enough balance.
   - Fakes              InMemoryStore, Outbox, FakeClock, SequenceIds: small working versions.
   - Stubs              DownStore: canned answers, and a save that always fails. SILENT: a
                        notifier that does nothing (a stub of a void method; some call it a dummy).
   - Mock               MockNotifier: told in advance which call to expect; verify() checks it.
   - Spy                SpyNotifier: wraps a real notifier and records every call.
   main() is a tiny test runner (no JUnit here): it runs each test, then shows that a bug which
   sends the receipt twice passes the stub-based test and fails the fake, mock and spy tests,
   and that a receipt with the wrong text slips past the stub and the count-only spy test. */
public class WalletTests {

    /* ---------------- the code under test ---------------- */
    record Transfer(String id, String from, String to, long paise, Instant at) {}

    sealed interface Result permits Done, Rejected {}
    record Done(Transfer transfer) implements Result {}
    record Rejected(String reason) implements Result {}

    interface WalletStore {
        long balance(String account);
        long sentOn(String account, LocalDate day);
        void apply(Transfer t) throws StoreException;      // moves the money, all or nothing
    }
    interface Notifier { void send(String user, String text); }
    interface IdGenerator { String next(); }

    static final class StoreException extends Exception {  // checked: the low-level failure
        StoreException(String m) { super(m); }
    }
    static final class WalletUnavailableException extends RuntimeException {
        WalletUnavailableException(String m, Throwable cause) { super(m, cause); }
    }

    static class TransferService {
        static final long DAILY_LIMIT = 10_000_00;           // Rs 10,000 in paise
        private final WalletStore store;
        private final Notifier notifier;
        private final Clock clock;
        private final IdGenerator ids;

        TransferService(WalletStore store, Notifier notifier, Clock clock, IdGenerator ids) {
            this.store = Objects.requireNonNull(store, "store");
            this.notifier = Objects.requireNonNull(notifier, "notifier");
            this.clock = Objects.requireNonNull(clock, "clock");
            this.ids = Objects.requireNonNull(ids, "ids");
        }

        Result transfer(String from, String to, long paise) {
            Objects.requireNonNull(from, "from");
            Objects.requireNonNull(to, "to");
            if (paise <= 0) throw new IllegalArgumentException("amount must be positive: " + paise);
            if (from.equals(to)) throw new IllegalArgumentException("from and to are the same account");

            Instant now = clock.instant();                    // never Instant.now() in here
            LocalDate today = LocalDate.ofInstant(now, ZoneOffset.UTC);
            if (store.sentOn(from, today) + paise > DAILY_LIMIT) return new Rejected("daily limit");
            if (store.balance(from) < paise) return new Rejected("insufficient funds");

            Transfer t = new Transfer(ids.next(), from, to, paise, now);
            try {
                store.apply(t);
            } catch (StoreException e) {
                throw new WalletUnavailableException("transfer " + t.id() + " not saved", e);
            }
            notifyDone(t);
            return new Done(t);
        }

        void notifyDone(Transfer t) {
            notifier.send(t.from(), "Sent Rs " + t.paise() / 100 + " to " + t.to() + ", ref " + t.id());
        }
    }

    /* a bug a refactor might add: the receipt goes out twice */
    static final class BuggyTransferService extends TransferService {
        BuggyTransferService(WalletStore s, Notifier n, Clock c, IdGenerator i) { super(s, n, c, i); }
        @Override void notifyDone(Transfer t) { super.notifyDone(t); super.notifyDone(t); }
    }

    /* another bug: the reference is dropped from the receipt text */
    static final class WrongTextTransferService extends TransferService {
        private final Notifier n;
        WrongTextTransferService(WalletStore s, Notifier n, Clock c, IdGenerator i) { super(s, n, c, i); this.n = n; }
        @Override void notifyDone(Transfer t) { n.send(t.from(), "Sent Rs " + t.paise() / 100 + " to " + t.to()); }
    }

    /* ---------------- fakes: small working versions ---------------- */
    static final class InMemoryStore implements WalletStore {
        final Map<String, Long> balances = new HashMap<>();
        final List<Transfer> done = new ArrayList<>();
        InMemoryStore with(String acct, long paise) { balances.put(acct, paise); return this; }
        public long balance(String a) { return balances.getOrDefault(a, 0L); }
        public long sentOn(String a, LocalDate day) {
            long sum = 0;
            for (Transfer t : done)
                if (t.from().equals(a) && LocalDate.ofInstant(t.at(), ZoneOffset.UTC).equals(day)) sum += t.paise();
            return sum;
        }
        public void apply(Transfer t) {
            balances.merge(t.from(), -t.paise(), Long::sum);
            balances.merge(t.to(), t.paise(), Long::sum);
            done.add(t);
        }
    }

    static final class Outbox implements Notifier {
        final List<String> messages = new ArrayList<>();
        public void send(String user, String text) { messages.add(user + ": " + text); }
    }

    static final class FakeClock extends Clock {
        private Instant now;
        FakeClock(String iso) { now = Instant.parse(iso); }
        void advance(Duration d) { now = now.plus(d); }
        @Override public Instant instant() { return now; }
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
    }

    static final class SequenceIds implements IdGenerator {
        private int n;
        public String next() { return "TX-" + (++n); }
    }

    /* ---------------- stub: canned answers ---------------- */
    static final class DownStore implements WalletStore {
        public long balance(String a) { return 5_000_00; }           // everyone has Rs 5,000
        public long sentOn(String a, LocalDate d) { return 0; }      // nobody has sent anything
        public void apply(Transfer t) throws StoreException { throw new StoreException("disk full"); }
    }

    /* ---------------- stub of a void method: does nothing, records nothing ---------------- */
    static final Notifier SILENT = (user, text) -> { };

    /* ---------------- mock: expectations first, verify at the end ---------------- */
    static final class MockNotifier implements Notifier {
        private final List<String> expected = new ArrayList<>();
        private int calls;
        MockNotifier expect(String user, String text) { expected.add(user + ": " + text); return this; }
        public void send(String user, String text) {
            String got = user + ": " + text;
            if (calls >= expected.size()) throw new AssertionError("unexpected call " + (calls + 1) + ": " + got);
            if (!expected.get(calls).equals(got)) throw new AssertionError("expected " + expected.get(calls) + " but got " + got);
            calls++;
        }
        void verify() {
            if (calls != expected.size()) throw new AssertionError("expected " + expected.size() + " call(s), got " + calls);
        }
    }

    /* ---------------- spy: a real object, with a recorder in front ---------------- */
    static final class SpyNotifier implements Notifier {
        final Notifier real;
        final List<String> calls = new ArrayList<>();
        SpyNotifier(Notifier real) { this.real = real; }
        public void send(String user, String text) { calls.add(user + ": " + text); real.send(user, text); }
    }

    /* ---------------- a tiny test runner ---------------- */
    static int passed;
    static final List<String> failures = new ArrayList<>();

    static void test(String name, Runnable body) {
        try { body.run(); passed++; }
        catch (AssertionError e) { failures.add(name + ": " + e.getMessage()); }
    }
    static boolean passes(Runnable body) {
        try { body.run(); return true; } catch (AssertionError e) { return false; }
    }
    static void check(boolean ok, String what) { if (!ok) throw new AssertionError(what); }
    static <T extends Throwable> T assertThrows(Class<T> type, Runnable r) {
        try { r.run(); } catch (Throwable t) {
            if (type.isInstance(t)) return type.cast(t);
            throw new AssertionError("expected " + type.getSimpleName() + ", got " + t);
        }
        throw new AssertionError("expected " + type.getSimpleName() + ", nothing thrown");
    }

    static final String NOON = "2026-03-02T12:00:00Z";

    /* the same receipt test, written with each kind of double; run against any service maker */
    interface Maker { TransferService make(WalletStore s, Notifier n, Clock c, IdGenerator i); }

    static void receiptTestWithStub(Maker m) {             // checks state only
        InMemoryStore store = new InMemoryStore().with("asha", 1_000_00);
        TransferService svc = m.make(store, SILENT, new FakeClock(NOON), new SequenceIds());
        svc.transfer("asha", "ravi", 250_00);
        check(store.balance("ravi") == 250_00, "ravi got Rs 250");
    }
    static void receiptTestWithFake(Maker m) {              // checks the fake's state afterwards
        Outbox outbox = new Outbox();
        TransferService svc = m.make(new InMemoryStore().with("asha", 1_000_00), outbox, new FakeClock(NOON), new SequenceIds());
        svc.transfer("asha", "ravi", 250_00);
        check(outbox.messages.equals(List.of("asha: Sent Rs 250 to ravi, ref TX-1")), "outbox was " + outbox.messages);
    }
    static void receiptTestWithMock(Maker m) {              // expectations first, then verify
        MockNotifier mock = new MockNotifier().expect("asha", "Sent Rs 250 to ravi, ref TX-1");
        TransferService svc = m.make(new InMemoryStore().with("asha", 1_000_00), mock, new FakeClock(NOON), new SequenceIds());
        svc.transfer("asha", "ravi", 250_00);
        mock.verify();
    }
    static void receiptTestWithSpy(Maker m) {               // real behaviour, plus a record of calls
        Outbox real = new Outbox();
        SpyNotifier spy = new SpyNotifier(real);
        TransferService svc = m.make(new InMemoryStore().with("asha", 1_000_00), spy, new FakeClock(NOON), new SequenceIds());
        svc.transfer("asha", "ravi", 250_00);
        check(spy.calls.size() == 1, "send called " + spy.calls.size() + " times");
        check(real.messages.size() == spy.calls.size(), "the real notifier ran too");
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Maker real = TransferService::new, buggy = BuggyTransferService::new, noRef = WrongTextTransferService::new;

        test("moves money and records the transfer (fakes)", () -> {
            InMemoryStore store = new InMemoryStore().with("asha", 1_000_00);
            TransferService svc = new TransferService(store, new Outbox(), new FakeClock(NOON), new SequenceIds());
            Result r = svc.transfer("asha", "ravi", 250_00);
            check(r instanceof Done d && d.transfer().id().equals("TX-1"), "Done with TX-1");
            check(store.balance("asha") == 750_00 && store.balance("ravi") == 250_00, "balances");
        });

        test("insufficient funds: rejected, nothing changes, nobody is told (mock expecting no call)", () -> {
            InMemoryStore store = new InMemoryStore().with("asha", 100_00);
            MockNotifier mock = new MockNotifier();                 // no expectations = no calls allowed
            TransferService svc = new TransferService(store, mock, new FakeClock(NOON), new SequenceIds());
            check(svc.transfer("asha", "ravi", 250_00) instanceof Rejected r && r.reason().equals("insufficient funds"), "rejected");
            check(store.balance("asha") == 100_00 && store.done.isEmpty(), "unchanged");
            mock.verify();
        });

        test("daily limit resets at midnight UTC (fake clock)", () -> {
            FakeClock clock = new FakeClock("2026-03-02T23:59:00Z");
            InMemoryStore store = new InMemoryStore().with("asha", 50_000_00);
            TransferService svc = new TransferService(store, new Outbox(), clock, new SequenceIds());
            check(svc.transfer("asha", "ravi", 9_000_00) instanceof Done, "9,000 at 23:59 is fine");
            check(svc.transfer("asha", "ravi", 2_000_00) instanceof Rejected r && r.reason().equals("daily limit"), "11,000 in one day is not");
            clock.advance(Duration.ofMinutes(1));                    // 00:00 the next day, instantly
            check(svc.transfer("asha", "ravi", 2_000_00) instanceof Done, "a new day, a new limit");
        });

        test("ids and times are deterministic (sequence ids, fixed clock)", () -> {
            TransferService svc = new TransferService(new InMemoryStore().with("asha", 1_000_00), new Outbox(), new FakeClock(NOON), new SequenceIds());
            Done a = (Done) svc.transfer("asha", "ravi", 1_00), b = (Done) svc.transfer("asha", "ravi", 1_00);
            check(a.transfer().id().equals("TX-1") && b.transfer().id().equals("TX-2"), "TX-1, TX-2");
            check(a.transfer().at().equals(Instant.parse(NOON)), "the time is the fake clock's time");
        });

        test("store failure is translated, cause kept, no receipt sent (stub store, spy notifier)", () -> {
            SpyNotifier spy = new SpyNotifier(new Outbox());
            TransferService svc = new TransferService(new DownStore(), spy, new FakeClock(NOON), new SequenceIds());
            WalletUnavailableException e = assertThrows(WalletUnavailableException.class, () -> svc.transfer("asha", "ravi", 1_00));
            check(e.getCause() instanceof StoreException s && s.getMessage().equals("disk full"), "cause kept");
            check(spy.calls.isEmpty(), "no receipt for money that did not move");
        });

        test("bad input is a programming error: exceptions, not results", () -> {
            TransferService svc = new TransferService(new InMemoryStore(), SILENT, new FakeClock(NOON), new SequenceIds());
            assertThrows(IllegalArgumentException.class, () -> svc.transfer("asha", "ravi", 0));
            assertThrows(IllegalArgumentException.class, () -> svc.transfer("asha", "asha", 1_00));
            assertThrows(NullPointerException.class, () -> svc.transfer(null, "ravi", 1_00));
            assertThrows(NullPointerException.class, () -> new TransferService(null, SILENT, Clock.systemUTC(), new SequenceIds()));
        });

        test("receipt with a stub", () -> receiptTestWithStub(real));
        test("receipt with a fake", () -> receiptTestWithFake(real));
        test("receipt with a mock", () -> receiptTestWithMock(real));
        test("receipt with a spy", () -> receiptTestWithSpy(real));

        if (!failures.isEmpty()) throw new AssertionError("failing tests: " + failures);
        assert passed == 10 : "ran " + passed;
        System.out.println("10 tests passed against the real service");

        // the receipt-twice bug: which version of the same test notices?
        boolean stub = passes(() -> receiptTestWithStub(buggy));
        boolean fake = passes(() -> receiptTestWithFake(buggy));
        boolean mock = passes(() -> receiptTestWithMock(buggy));
        boolean spy = passes(() -> receiptTestWithSpy(buggy));
        assert stub : "the stub test checks balances only, so it passes";
        assert !fake && !mock && !spy : "the fake, mock and spy tests all catch the second receipt";
        System.out.println("receipt sent twice: stub test passes (misses it); fake, mock and spy tests fail (catch it)");

        // the wrong-text bug: the spy test counts calls only, so it misses this one
        assert passes(() -> receiptTestWithStub(noRef)) && passes(() -> receiptTestWithSpy(noRef));
        assert !passes(() -> receiptTestWithFake(noRef)) && !passes(() -> receiptTestWithMock(noRef));
        System.out.println("receipt without its ref: stub and spy (count only) tests pass; fake and mock tests fail");
        System.out.println("WalletTests: OK");
    }
}
