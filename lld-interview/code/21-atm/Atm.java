import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Supplier;

/* Page 21 · Design an ATM.
   One ATM in memory, talking to a bank through an interface.
   - rs(), Reply          money is whole paise in a long; refusals are values, not exceptions
   - PinPad, PinBlock     the PIN leaves the keypad scrambled; only the bank checks it
   - Bank, InMemoryBank   PIN check with a wrong-try counter, balance, and a two-step withdrawal:
                          hold (reserve) -> confirm (debit) or reverse (release). Every call
                          carries a transaction id, so a retry never takes money twice.
                          One lock per account: two ATMs and an online transfer can hit the
                          same account at the same moment.
   - Link                 the network: a test can lose the next request or the next reply
   - Cassette, NoteHandler, CashDispenser
                          a chain of responsibility over the note cassettes (500, 200, 100):
                          each handler takes what it can and passes the rest on, and backs
                          off by one note when the rest of the chain cannot finish
   - Journal              the ATM's own append-only record of every step, used to finish or
                          undo a withdrawal after a lost reply or a restart (recover())
   - AtmState             the state pattern: Idle, CardInserted, PinVerified, WithdrawSelected,
                          Dispensing, OutOfService. The default for every event refuses it.
   - Atm                  the context. Its public methods hold the ATM's lock.
   main() runs the flows (withdraw, balance, three wrong PINs, daily limit, no funds, cannot
   dispense), every failure point of a withdrawal, every (state, event) pair, and two
   real-thread tests on one shared account. */
public class Atm {

    /* ================= money and replies ================= */
    static String rs(long paise) {
        String r = String.format("₹%,d", paise / 100);
        return paise % 100 == 0 ? r : r + String.format(".%02d", paise % 100);
    }

    static long rupees(long r) { return r * 100; }

    record Reply(boolean ok, String text) {
        static Reply ok(String t) { return new Reply(true, t); }
        static Reply no(String t) { return new Reply(false, t); }
    }

    /* ================= the PIN ================= */
    /** What leaves the keypad. The ATM software never sees or stores the digits. */
    record PinBlock(byte[] bytes) { }

    static final class PinPad {
        /* A real PIN pad encrypts the PIN inside tamper-resistant hardware with keys the ATM
           software cannot read, and the bank's hardware security module checks it.
           A SHA-256 of card number and PIN stands in for that here, only so the demo runs. */
        static PinBlock encrypt(String card, String digits) { return new PinBlock(sha256(card + ":" + digits)); }
    }

    static byte[] sha256(String s) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /* ================= the bank (host) side ================= */
    enum PinStatus { OK, WRONG, BLOCKED }

    record PinCheck(PinStatus status, int triesLeft) { }

    interface Bank {
        PinCheck verifyPin(String card, PinBlock pin);
        long available(String card);
        Reply hold(String txn, String card, long paise);
        Reply confirm(String txn);
        Reply reverse(String txn, String card, long paise);
    }

    /** Thrown by the network when a request or its reply does not arrive in time. */
    static final class BankTimeout extends RuntimeException {
        BankTimeout(String m) { super(m); }
    }

    static final class Account {
        final String id;
        final long dailyLimit;
        long balance, held, withdrawnToday;           // paise
        LocalDate day;
        final ReentrantLock lock = new ReentrantLock();
        Account(String id, long balance, long dailyLimit) { this.id = id; this.balance = balance; this.dailyLimit = dailyLimit; }
    }

    static final class Card {
        final String number;
        final Account account;
        final byte[] pinCheck;                       // stands in for the bank's PIN verification data
        int wrongTries;
        boolean blocked;
        Card(String number, Account account, String pin) {
            this.number = number; this.account = account; this.pinCheck = PinPad.encrypt(number, pin).bytes();
        }
    }

    enum HoldStatus { HELD, CONFIRMED, REVERSED }

    static final class Hold {
        final String txn;
        final long amount;
        HoldStatus status;
        Hold(String txn, long amount, HoldStatus status) { this.txn = txn; this.amount = amount; this.status = status; }
    }

    static final class InMemoryBank implements Bank {
        static final int MAX_TRIES = 3;
        final Map<String, Card> cards = new ConcurrentHashMap<>();
        final Map<String, Hold> holds = new ConcurrentHashMap<>();     // by transaction id
        final Map<String, Account> holdAccount = new ConcurrentHashMap<>();
        final Supplier<LocalDate> today;
        boolean lockAccounts = true;                 // false only in the race demo

        InMemoryBank(Supplier<LocalDate> today) { this.today = today; }

        Account open(String id, long balance, long dailyLimit) { return new Account(id, balance, dailyLimit); }

        void issue(String number, Account a, String pin) { cards.put(number, new Card(number, a, pin)); }

        private <T> T locked(Account a, Supplier<T> body) {
            if (!lockAccounts) return body.get();
            a.lock.lock();
            try { return body.get(); } finally { a.lock.unlock(); }
        }

        private void rollDay(Account a) {
            LocalDate d = today.get();
            if (!d.equals(a.day)) { a.day = d; a.withdrawnToday = 0; }
        }

        public PinCheck verifyPin(String number, PinBlock pin) {
            Card c = cards.get(number);
            if (c == null) return new PinCheck(PinStatus.BLOCKED, 0);
            synchronized (c) {
                if (c.blocked) return new PinCheck(PinStatus.BLOCKED, 0);
                if (MessageDigest.isEqual(c.pinCheck, pin.bytes())) {   // constant-time compare
                    c.wrongTries = 0;
                    return new PinCheck(PinStatus.OK, MAX_TRIES);
                }
                c.wrongTries++;
                if (c.wrongTries >= MAX_TRIES) { c.blocked = true; return new PinCheck(PinStatus.BLOCKED, 0); }
                return new PinCheck(PinStatus.WRONG, MAX_TRIES - c.wrongTries);
            }
        }

        public long available(String number) {
            Account a = cards.get(number).account;
            return locked(a, () -> a.balance - a.held);
        }

        /** Step 1: reserve the money. Nothing leaves the account yet. */
        public Reply hold(String txn, String number, long amount) {
            Account a = cards.get(number).account;
            return locked(a, () -> {
                Hold h = holds.get(txn);
                if (h != null)                       // the same request again: the same answer
                    return h.status == HoldStatus.REVERSED ? Reply.no(txn + " was reversed") : Reply.ok("already held");
                rollDay(a);
                if (amount > a.balance - a.held) return Reply.no("insufficient funds");
                if (a.withdrawnToday + amount > a.dailyLimit)
                    return Reply.no("daily limit " + rs(a.dailyLimit) + ": " + rs(a.dailyLimit - a.withdrawnToday) + " left today");
                if (!lockAccounts) pause();          // widen the check-then-act gap so the demo shows it
                a.held += amount;
                a.withdrawnToday += amount;
                holds.put(txn, new Hold(txn, amount, HoldStatus.HELD));
                holdAccount.put(txn, a);
                return Reply.ok("held " + rs(amount));
            });
        }

        /** Step 2a: the cash went out, so turn the hold into a debit. */
        public Reply confirm(String txn) {
            Hold h = holds.get(txn);
            if (h == null) return Reply.no("unknown transaction " + txn);
            Account a = holdAccount.get(txn);
            return locked(a, () -> switch (h.status) {
                case HELD -> {
                    a.balance -= h.amount;
                    a.held -= h.amount;
                    h.status = HoldStatus.CONFIRMED;
                    yield Reply.ok("debited " + rs(h.amount));
                }
                case CONFIRMED -> Reply.ok("already confirmed");
                case REVERSED -> Reply.no(txn + " was reversed");
            });
        }

        /** Step 2b: no cash went out, so release the hold. Safe to send more than once. */
        public Reply reverse(String txn, String number, long amount) {
            Account a = cards.get(number).account;
            return locked(a, () -> {
                Hold h = holds.get(txn);
                if (h == null) {                     // the hold never arrived: remember the reversal,
                    holds.put(txn, new Hold(txn, 0, HoldStatus.REVERSED));   // so a late hold is refused
                    holdAccount.put(txn, a);
                    return Reply.ok("nothing was held; " + txn + " marked reversed");
                }
                return switch (h.status) {
                    case HELD -> {
                        a.held -= h.amount;
                        a.withdrawnToday -= h.amount;
                        h.status = HoldStatus.REVERSED;
                        yield Reply.ok("released " + rs(h.amount));
                    }
                    case REVERSED -> Reply.ok("already reversed");
                    case CONFIRMED -> Reply.no(txn + " is complete: that needs a refund, not a reversal");
                };
            });
        }

        private static void pause() {
            try { Thread.sleep(1); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        }
    }

    /** The network between the ATM and the bank. A test can lose the next request or reply of one call. */
    static final class Link implements Bank {
        final Bank bank;
        String loseRequest, loseReply;               // "hold", "confirm" or "reverse"
        Link(Bank bank) { this.bank = bank; }

        private void send(String op) {
            if (op.equals(loseRequest)) { loseRequest = null; throw new BankTimeout(op + ": request lost"); }
        }

        private <T> T back(String op, T reply) {
            if (op.equals(loseReply)) { loseReply = null; throw new BankTimeout(op + ": reply lost"); }
            return reply;
        }

        public PinCheck verifyPin(String card, PinBlock pin) { return bank.verifyPin(card, pin); }
        public long available(String card) { return bank.available(card); }
        public Reply hold(String txn, String card, long p) { send("hold"); return back("hold", bank.hold(txn, card, p)); }
        public Reply confirm(String txn) { send("confirm"); return back("confirm", bank.confirm(txn)); }
        public Reply reverse(String txn, String card, long p) { send("reverse"); return back("reverse", bank.reverse(txn, card, p)); }
    }

    /* ================= the cash dispenser: a chain of responsibility ================= */
    static final class Cassette {
        final long note;                             // paise: 50000 is a ₹500 note
        int count;
        Cassette(long note, int count) { this.note = note; this.count = count; }
    }

    static final class NoteHandler {
        final Cassette cassette;
        final NoteHandler next;
        NoteHandler(Cassette cassette, NoteHandler next) { this.cassette = cassette; this.next = next; }

        /** Notes for `amount`, or null. Take as many of my notes as fit and pass the rest on;
            if the rest of the chain cannot finish, try one note fewer. Changes nothing. */
        Map<Long, Integer> plan(long amount) {
            int most = (int) Math.min(amount / cassette.note, cassette.count);
            for (int k = most; k >= 0; k--) {
                long rest = amount - k * cassette.note;
                Map<Long, Integer> tail = rest == 0 ? new LinkedHashMap<>() : next == null ? null : next.plan(rest);
                if (tail != null) {
                    if (k > 0) tail.put(cassette.note, k);
                    return tail;
                }
            }
            return null;
        }
    }

    static final class DispenseFailed extends RuntimeException {
        DispenseFailed(String m) { super(m); }
    }

    static final class CashDispenser {
        final List<Cassette> cassettes = new ArrayList<>();
        final NoteHandler chain;
        boolean jamNext;                             // a test switch for a note jam

        /** notes largest first, e.g. {50000, 20000, 10000}; counts in the same order. */
        CashDispenser(long[] notes, int[] counts) {
            NoteHandler h = null;
            for (int i = notes.length - 1; i >= 0; i--) {
                Cassette c = new Cassette(notes[i], counts[i]);
                cassettes.add(0, c);
                h = new NoteHandler(c, h);
            }
            chain = h;
        }

        Optional<Map<Long, Integer>> plan(long amount) {
            if (amount <= 0) return Optional.empty();
            return Optional.ofNullable(chain.plan(amount));
        }

        void dispense(Map<Long, Integer> plan) {
            if (jamNext) { jamNext = false; throw new DispenseFailed("notes jammed"); }
            for (Cassette c : cassettes) {
                int n = plan.getOrDefault(c.note, 0);
                if (n > c.count) throw new IllegalStateException("plan is stale");
            }
            for (Cassette c : cassettes) c.count -= plan.getOrDefault(c.note, 0);
        }

        long total() {
            long t = 0;
            for (Cassette c : cassettes) t += c.note * c.count;
            return t;
        }
    }

    static String notes(Map<Long, Integer> plan) {
        List<String> out = new ArrayList<>();
        plan.entrySet().stream().sorted((x, y) -> Long.compare(y.getKey(), x.getKey()))
                .forEach(e -> out.add(rs(e.getKey()) + "×" + e.getValue()));
        return String.join(" + ", out);
    }

    /* ================= the ATM's journal ================= */
    enum Step { STARTED, REFUSED, HELD, DISPENSING, DISPENSED, DISPENSE_FAILED, CONFIRMED, REVERSED, CARD_RETAINED }

    record Entry(String txn, Step step, String card, long amount) { }

    static final class Journal {
        final List<Entry> entries = new ArrayList<>();

        void add(String txn, Step step, String card, long amount) { entries.add(new Entry(txn, step, card, amount)); }

        Step last(String txn) {
            Step s = null;
            for (Entry e : entries) if (e.txn().equals(txn)) s = e.step();
            return s;
        }

        /** Withdrawals that the bank has not yet confirmed or reversed. */
        List<Entry> unfinished() {
            Map<String, Entry> lastOf = new LinkedHashMap<>();
            for (Entry e : entries) if (e.amount() > 0) lastOf.put(e.txn(), e);
            List<Entry> out = new ArrayList<>();
            for (Entry e : lastOf.values())
                if (e.step() != Step.CONFIRMED && e.step() != Step.REVERSED && e.step() != Step.REFUSED) out.add(e);
            return out;
        }
    }

    /* ================= the ATM's states ================= */
    sealed interface AtmState permits Idle, CardInserted, PinVerified, WithdrawSelected, Dispensing, OutOfService {
        String name();
        default Reply insertCard(Atm m, String card) { return Reply.no("card not taken: the ATM is " + name()); }
        default Reply enterPin(Atm m, String pin) { return Reply.no("no PIN expected while " + name()); }
        default Reply balance(Atm m) { return Reply.no("enter your PIN first (" + name() + ")"); }
        default Reply withdraw(Atm m) { return Reply.no("cannot start a withdrawal while " + name()); }
        default Reply enterAmount(Atm m, long paise) { return Reply.no("no amount expected while " + name()); }
        default Reply cashTaken(Atm m) { return Reply.no("no cash is waiting while " + name()); }
        default Reply cancel(Atm m) { return Reply.no("nothing to cancel while " + name()); }
        default Reply service(Atm m) { return Reply.no("finish the customer's session first (" + name() + ")"); }
        default Reply restore(Atm m) { return Reply.no("the ATM is not out of service"); }
    }

    record Idle() implements AtmState {
        public String name() { return "Idle"; }
        public Reply insertCard(Atm m, String card) {
            m.state = new CardInserted(card);
            return Reply.ok("enter PIN");
        }
        public Reply service(Atm m) {
            m.state = new OutOfService("service");
            return Reply.ok("out of service");
        }
    }

    record CardInserted(String card) implements AtmState {
        public String name() { return "CardInserted"; }
        public Reply enterPin(Atm m, String digits) {
            PinCheck r = m.bank.verifyPin(card, PinPad.encrypt(card, digits));   // the digits go no further
            return switch (r.status()) {
                case OK -> { m.state = new PinVerified(card); yield Reply.ok("PIN accepted"); }
                case WRONG -> Reply.no("wrong PIN: " + r.triesLeft() + " " + (r.triesLeft() == 1 ? "try" : "tries") + " left");
                case BLOCKED -> {
                    m.retained.add(card);            // the card goes into the ATM's capture bin
                    m.journal.add("-", Step.CARD_RETAINED, card, 0);
                    m.state = new Idle();
                    yield Reply.no("card blocked and kept by the ATM: call your bank");
                }
            };
        }
        public Reply cancel(Atm m) { return m.endSession(card, "card returned"); }
    }

    record PinVerified(String card) implements AtmState {
        public String name() { return "PinVerified"; }
        public Reply balance(Atm m) { return Reply.ok("available " + rs(m.bank.available(card))); }
        public Reply withdraw(Atm m) {
            m.state = new WithdrawSelected(card);
            return Reply.ok("enter amount");
        }
        public Reply cancel(Atm m) { return m.endSession(card, "card returned"); }
    }

    record WithdrawSelected(String card) implements AtmState {
        public String name() { return "WithdrawSelected"; }
        public Reply enterAmount(Atm m, long amount) { return m.withdrawCash(card, amount); }
        public Reply cancel(Atm m) {
            m.state = new PinVerified(card);
            return Reply.ok("back to the menu");
        }
    }

    record Dispensing(String card, String txn) implements AtmState {
        public String name() { return "Dispensing"; }
        public Reply cashTaken(Atm m) { return m.endSession(card, "cash taken, card returned"); }
    }

    record OutOfService(String reason) implements AtmState {
        public String name() { return "OutOfService"; }
        public Reply restore(Atm m) {
            if (m.dispenser.total() == 0) return Reply.no("load cash first");
            m.state = new Idle();
            return Reply.ok("in service");
        }
    }

    /* ================= the ATM (the context) ================= */
    static final long MAX_PER_WITHDRAWAL = rupees(10_000);

    final String id;
    final Bank bank;
    final CashDispenser dispenser;
    final Journal journal = new Journal();
    final List<String> ejected = new ArrayList<>(), retained = new ArrayList<>();
    AtmState state = new Idle();
    private int seq = 0;

    Atm(String id, Bank bank, CashDispenser dispenser) { this.id = id; this.bank = bank; this.dispenser = dispenser; }

    public synchronized Reply insertCard(String card) { return state.insertCard(this, card); }
    public synchronized Reply enterPin(String pin) { return state.enterPin(this, pin); }
    public synchronized Reply balance() { return state.balance(this); }
    public synchronized Reply withdraw() { return state.withdraw(this); }
    public synchronized Reply enterAmount(long paise) { return state.enterAmount(this, paise); }
    public synchronized Reply cashTaken() { return state.cashTaken(this); }
    public synchronized Reply cancel() { return state.cancel(this); }
    public synchronized Reply service() { return state.service(this); }
    public synchronized Reply restore() { return state.restore(this); }
    public synchronized String stateName() { return state.name(); }

    Reply endSession(String card, String text) {
        ejected.add(card);
        state = new Idle();
        return Reply.ok(text);
    }

    /** The withdrawal: check locally, hold at the bank, dispense, then confirm or reverse. */
    Reply withdrawCash(String card, long amount) {
        if (amount <= 0 || amount > MAX_PER_WITHDRAWAL)
            return Reply.no("amount must be up to " + rs(MAX_PER_WITHDRAWAL));
        Optional<Map<Long, Integer>> plan = dispenser.plan(amount);          // 1. can I pay it?
        if (plan.isEmpty()) return Reply.no("this ATM cannot pay " + rs(amount) + " with its notes: try another amount");
        String txn = id + "-" + (++seq);
        journal.add(txn, Step.STARTED, card, amount);                         // 2. write first
        Reply held;
        try {
            held = bank.hold(txn, card, amount);                              // 3. reserve
        } catch (BankTimeout e) {
            undo(txn, card, amount);                                          // unknown: reverse is safe
            return Reply.no("no reply from the bank: nothing was taken");
        }
        if (!held.ok()) {
            journal.add(txn, Step.REFUSED, card, amount);
            return Reply.no(held.text());
        }
        journal.add(txn, Step.HELD, card, amount);
        journal.add(txn, Step.DISPENSING, card, amount);
        try {
            dispenser.dispense(plan.get());                                   // 4. cash out
        } catch (DispenseFailed e) {
            journal.add(txn, Step.DISPENSE_FAILED, card, amount);
            undo(txn, card, amount);
            ejected.add(card);
            state = new OutOfService("cash jam");
            return Reply.no("could not dispense: nothing was taken, card returned");
        }
        journal.add(txn, Step.DISPENSED, card, amount);
        finish(txn, card, amount);                                            // 5. debit
        state = new Dispensing(card, txn);
        return Reply.ok("take " + rs(amount) + ": " + notes(plan.get()));
    }

    private void undo(String txn, String card, long amount) {
        try {
            if (bank.reverse(txn, card, amount).ok()) journal.add(txn, Step.REVERSED, card, amount);
        } catch (BankTimeout e) { /* left unfinished in the journal; recover() sends it again */ }
    }

    private void finish(String txn, String card, long amount) {
        try {
            if (bank.confirm(txn).ok()) journal.add(txn, Step.CONFIRMED, card, amount);
        } catch (BankTimeout e) { /* the cash is out; recover() confirms later */ }
    }

    /** Run at start-up and on a timer: finish what the journal says is unfinished.
        Returns the transactions a person must settle (the journal cannot say if cash went out). */
    public synchronized List<String> recover() {
        List<String> suspects = new ArrayList<>();
        for (Entry e : journal.unfinished()) {
            switch (e.step()) {
                case DISPENSED -> finish(e.txn(), e.card(), e.amount());
                case DISPENSING -> suspects.add(e.txn());     // settled by counting the cash
                default -> undo(e.txn(), e.card(), e.amount());
            }
        }
        return suspects;
    }

    /* ================= demo and checks ================= */
    static final long[] NOTES = {50000, 20000, 10000};

    static CashDispenser cash(int fives, int twos, int ones) { return new CashDispenser(NOTES, new int[]{fives, twos, ones}); }

    static final class World {
        final LocalDate[] day = {LocalDate.of(2026, 1, 5)};
        final InMemoryBank bank = new InMemoryBank(() -> day[0]);
        final Link link = new Link(bank);
        final Account acc = bank.open("ACC-1", rupees(14_000), rupees(10_000));
        final Atm atm;
        World(CashDispenser d) {
            bank.issue("4111", acc, "1234");
            atm = new Atm("ATM7", link, d);
        }
        void login() {
            assert atm.insertCard("4111").ok();
            assert atm.enterPin("1234").ok();
        }
    }

    static void flows() {
        World w = new World(cash(40, 10, 10));
        // withdraw: insert card, PIN, withdraw, amount, take cash
        w.login();
        assert w.atm.withdraw().ok();
        Reply r = w.atm.enterAmount(rupees(2_500));
        assert r.ok() && r.text().equals("take ₹2,500: ₹500×5") : r;
        assert w.atm.stateName().equals("Dispensing");
        assert w.atm.cashTaken().ok() && w.atm.stateName().equals("Idle") && w.atm.ejected.equals(List.of("4111"));
        assert w.acc.balance == rupees(11_500) && w.acc.held == 0;
        // balance enquiry
        w.login();
        assert w.atm.balance().text().equals("available ₹11,500");
        // daily limit: ₹2,500 used, ₹12,000 more would pass ₹10,000
        assert w.atm.withdraw().ok();
        r = w.atm.enterAmount(rupees(9_000));
        assert !r.ok() && r.text().startsWith("daily limit") && w.atm.stateName().equals("WithdrawSelected") : r;
        assert w.acc.held == 0;
        // the limit resets the next day
        w.day[0] = w.day[0].plusDays(1);
        assert w.atm.enterAmount(rupees(9_000)).ok();
        assert w.atm.cashTaken().ok() && w.acc.balance == rupees(2_500);
        // insufficient funds
        w.login();
        w.atm.withdraw();
        r = w.atm.enterAmount(rupees(5_000));
        assert !r.ok() && r.text().equals("insufficient funds");
        assert w.atm.cancel().ok() && w.atm.stateName().equals("PinVerified");
        assert w.atm.cancel().ok() && w.atm.stateName().equals("Idle");
        System.out.println("flows: withdraw ₹2,500 as ₹500×5, balance, daily limit then next day, no funds, cancel: OK");
    }

    static void wrongPins() {
        World w = new World(cash(20, 10, 10));
        w.atm.insertCard("4111");
        assert w.atm.enterPin("0000").text().equals("wrong PIN: 2 tries left");
        assert w.atm.enterPin("1111").text().equals("wrong PIN: 1 try left");
        assert w.atm.enterPin("1234").ok();                              // right PIN resets the counter
        w.atm.cancel();
        w.atm.insertCard("4111");
        w.atm.enterPin("0000");
        w.atm.enterPin("0001");
        Reply r = w.atm.enterPin("0002");
        assert !r.ok() && r.text().startsWith("card blocked") && w.atm.retained.equals(List.of("4111"));
        assert w.atm.stateName().equals("Idle") && w.atm.journal.last("-") == Step.CARD_RETAINED;
        // the counter lives at the bank: another ATM does not get three fresh tries
        Atm other = new Atm("ATM8", w.bank, cash(5, 5, 5));
        other.insertCard("4111");
        assert other.enterPin("1234").text().startsWith("card blocked");
        System.out.println("PIN: 2 tries left, 1 try left, right PIN resets, third wrong keeps the card, other ATM refuses: OK");
    }

    static void dispenser() {
        CashDispenser d = cash(1, 3, 0);
        assert notes(d.plan(rupees(600)).orElseThrow()).equals("₹200×3");      // plain greedy would be stuck
        assert d.plan(rupees(300)).isEmpty() && cash(4, 0, 0).plan(rupees(300)).isEmpty();
        assert notes(cash(20, 10, 10).plan(rupees(1_800)).orElseThrow()).equals("₹500×3 + ₹200×1 + ₹100×1");
        assert cash(2, 0, 5).plan(rupees(50)).isEmpty();
        // cannot dispense is refused before the bank is asked: no journal entry, no hold
        World w = new World(cash(1, 3, 0));
        w.login();
        w.atm.withdraw();
        Reply r = w.atm.enterAmount(rupees(1_000));
        assert !r.ok() && r.text().startsWith("this ATM cannot pay") && w.atm.journal.entries.isEmpty() && w.acc.held == 0;
        assert w.atm.enterAmount(rupees(600)).ok() && w.atm.dispenser.total() == rupees(500);
        System.out.println("dispenser: ₹600 from {500x1, 200x3} is 200x3; ₹300 from {500x4} refused before the bank: OK");
    }

    static void failures() {
        // A. the hold request is lost: reverse marks the id, so a late hold is refused
        World a = new World(cash(20, 10, 10));
        a.login(); a.atm.withdraw();
        a.link.loseRequest = "hold";
        Reply r = a.atm.enterAmount(rupees(1_000));
        assert !r.ok() && r.text().startsWith("no reply") && a.acc.balance == rupees(14_000) && a.acc.held == 0;
        assert a.atm.journal.last("ATM7-1") == Step.REVERSED && a.atm.dispenser.total() == rupees(13_000);
        assert !a.bank.hold("ATM7-1", "4111", rupees(1_000)).ok();      // the request arriving late is refused

        // B. the hold reply is lost: the hold exists, the reversal releases it
        World b = new World(cash(20, 10, 10));
        b.login(); b.atm.withdraw();
        b.link.loseReply = "hold";
        assert !b.atm.enterAmount(rupees(1_000)).ok();
        assert b.acc.held == 0 && b.acc.withdrawnToday == 0 && b.bank.holds.get("ATM7-1").status == HoldStatus.REVERSED;

        // C. held, then the notes jam: reverse, out of service, card back
        World c = new World(cash(20, 10, 10));
        c.login(); c.atm.withdraw();
        c.atm.dispenser.jamNext = true;
        c.link.loseReply = "reverse";                                  // and even the reversal's reply is lost
        r = c.atm.enterAmount(rupees(1_000));
        assert !r.ok() && c.atm.stateName().equals("OutOfService") && c.atm.ejected.equals(List.of("4111"));
        assert c.acc.held == 0 && c.atm.journal.last("ATM7-1") == Step.DISPENSE_FAILED;
        assert c.atm.recover().isEmpty() && c.atm.journal.last("ATM7-1") == Step.REVERSED;   // sent again: "already reversed"
        assert c.acc.balance == rupees(14_000);

        // D. cash out, the confirm reply is lost: the retry does not debit twice
        World d = new World(cash(20, 10, 10));
        d.login(); d.atm.withdraw();
        d.link.loseReply = "confirm";
        assert d.atm.enterAmount(rupees(1_000)).ok();
        assert d.atm.journal.last("ATM7-1") == Step.DISPENSED && d.acc.balance == rupees(13_000);
        assert d.atm.recover().isEmpty() && d.atm.journal.last("ATM7-1") == Step.CONFIRMED;
        assert d.acc.balance == rupees(13_000) && d.acc.held == 0 && d.atm.journal.unfinished().isEmpty();

        // E. cash out, the confirm request is lost: recover() confirms it once
        World e = new World(cash(20, 10, 10));
        e.login(); e.atm.withdraw();
        e.link.loseRequest = "confirm";
        assert e.atm.enterAmount(rupees(1_000)).ok() && e.acc.held == rupees(1_000) && e.acc.balance == rupees(14_000);
        e.atm.recover();
        assert e.acc.balance == rupees(13_000) && e.acc.held == 0;

        // F. power lost while the notes were moving: the journal says DISPENSING, nobody knows
        World f = new World(cash(20, 10, 10));
        f.bank.hold("ATM7-9", "4111", rupees(1_000));
        f.atm.journal.add("ATM7-9", Step.STARTED, "4111", rupees(1_000));
        f.atm.journal.add("ATM7-9", Step.HELD, "4111", rupees(1_000));
        f.atm.journal.add("ATM7-9", Step.DISPENSING, "4111", rupees(1_000));
        assert f.atm.recover().equals(List.of("ATM7-9")) && f.acc.held == rupees(1_000);   // left for the cash count
        System.out.println("failures: hold lost, hold reply lost, jam + reversal reply lost, confirm reply lost, "
                + "confirm lost, power cut mid-dispense flagged: OK");
    }

    static void everyPair() {
        String[] events = {"insertCard", "enterPin", "balance", "withdraw", "enterAmount", "cashTaken", "cancel", "service", "restore"};
        Map<String, String> allowed = Map.of(
                "Idle", "insertCard service",
                "CardInserted", "enterPin cancel",
                "PinVerified", "balance withdraw cancel",
                "WithdrawSelected", "enterAmount cancel",
                "Dispensing", "cashTaken",
                "OutOfService", "restore");
        int pairs = 0;
        for (String st : allowed.keySet()) {
            for (String ev : events) {
                World w = new World(cash(20, 10, 10));
                Atm m = w.atm;
                switch (st) {
                    case "CardInserted" -> m.insertCard("4111");
                    case "PinVerified" -> w.login();
                    case "WithdrawSelected" -> { w.login(); m.withdraw(); }
                    case "Dispensing" -> { w.login(); m.withdraw(); m.enterAmount(rupees(500)); }
                    case "OutOfService" -> m.service();
                    default -> { }
                }
                assert m.stateName().equals(st);
                Reply r = switch (ev) {
                    case "insertCard" -> m.insertCard("4111");
                    case "enterPin" -> m.enterPin("1234");
                    case "balance" -> m.balance();
                    case "withdraw" -> m.withdraw();
                    case "enterAmount" -> m.enterAmount(rupees(500));
                    case "cashTaken" -> m.cashTaken();
                    case "cancel" -> m.cancel();
                    case "service" -> m.service();
                    default -> m.restore();
                };
                boolean want = List.of(allowed.get(st).split(" ")).contains(ev);
                assert r.ok() == want : st + " + " + ev + " gave " + r;
                pairs++;
            }
        }
        System.out.println("every pair: 6 states x 9 events = " + pairs + " match the table: OK");
    }

    /** Two ATMs and an online transfer withdraw from one account at the same time. */
    static void concurrency() throws InterruptedException {
        final int TRIES = 400;
        InMemoryBank bank = new InMemoryBank(() -> LocalDate.of(2026, 1, 5));
        Account acc = bank.open("ACC-2", rupees(50_000), rupees(1_000_000));
        bank.issue("5500", acc, "4321");
        Atm[] atms = {new Atm("A", bank, cash(0, 0, TRIES)), new Atm("B", bank, cash(0, 0, TRIES))};
        AtomicInteger ok = new AtomicInteger(), byTransfer = new AtomicInteger();
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> threads = new ArrayList<>();
        for (Atm m : atms) {
            threads.add(new Thread(() -> {
                await(go);
                for (int i = 0; i < TRIES; i++) {
                    m.insertCard("5500");
                    m.enterPin("4321");
                    m.withdraw();
                    if (m.enterAmount(rupees(100)).ok()) { ok.incrementAndGet(); m.cashTaken(); }
                    else { m.cancel(); m.cancel(); }
                }
            }));
        }
        threads.add(new Thread(() -> {                // an online transfer: the same two steps
            await(go);
            for (int i = 0; i < TRIES; i++)
                if (bank.hold("NET-" + i, "5500", rupees(100)).ok() && bank.confirm("NET-" + i).ok()) { ok.incrementAndGet(); byTransfer.incrementAndGet(); }
        }));
        threads.forEach(Thread::start);
        go.countDown();
        for (Thread t : threads) t.join();
        long paidOut = 0;
        for (Atm m : atms) paidOut += rupees(TRIES * 100L) - m.dispenser.total();
        assert ok.get() == 500 : ok;                                     // ₹50,000 / ₹100, never more
        assert acc.balance == 0 && acc.held == 0;
        assert paidOut == (ok.get() - byTransfer.get()) * rupees(100);   // every note out was debited once
        for (Atm m : atms) assert m.journal.unfinished().isEmpty() && m.stateName().equals("Idle");
        System.out.println("threads: 2 ATMs + 1 transfer, " + (3 * TRIES) + " tries of ₹100 on ₹50,000: exactly "
                + ok.get() + " succeeded, balance ₹0: OK");
    }

    /** The race at the boundary: three withdrawals of the last ₹100 at the same instant. */
    static void lastHundred() throws Exception {
        int[] overdrawn = new int[2];
        for (int mode = 0; mode < 2; mode++) {
            for (int round = 0; round < 100; round++) {
                InMemoryBank bank = new InMemoryBank(() -> LocalDate.of(2026, 1, 5));
                bank.lockAccounts = mode == 0;
                Account acc = bank.open("ACC-3", rupees(100), rupees(10_000));
                bank.issue("6000", acc, "1111");
                CyclicBarrier together = new CyclicBarrier(3);
                AtomicInteger wins = new AtomicInteger();
                List<Thread> ts = new ArrayList<>();
                for (int t = 0; t < 3; t++) {
                    String txn = "R" + round + "-" + t;
                    ts.add(new Thread(() -> {
                        try { together.await(); } catch (Exception e) { return; }
                        if (bank.hold(txn, "6000", rupees(100)).ok() && bank.confirm(txn).ok()) wins.incrementAndGet();
                    }));
                }
                ts.forEach(Thread::start);
                for (Thread t : ts) t.join();
                if (mode == 0) assert wins.get() == 1 && acc.balance == 0 : "locked round " + round;
                if (acc.balance < 0) overdrawn[mode]++;
            }
        }
        assert overdrawn[0] == 0;
        System.out.println("last ₹100, 3 threads x 100 rounds: with the account lock overdrawn 0 times; "
                + "without it " + overdrawn[1] + " times (varies by run): OK");
    }

    private static void await(CountDownLatch l) {
        try { l.await(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        flows();
        wrongPins();
        dispenser();
        failures();
        everyPair();
        concurrency();
        lastHundred();
        System.out.println("Atm: OK");
    }
}
