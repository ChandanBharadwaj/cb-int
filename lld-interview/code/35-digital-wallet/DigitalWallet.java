import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Supplier;

/* Page 35 · Design a digital wallet and payments: users hold wallets, top up from a card through a payment
   provider, send money to each other, pay merchants, get refunds and withdraw to a bank account.
   - Money                 whole minor units (paise) in a long, always with its currency. Rs 12.34 is 1234 INR.
   - Posting, JournalEntry the double-entry ledger: an entry is two or more postings whose amounts add to zero,
                           in one currency. Entries are records: never edited, never deleted. A mistake is fixed
                           by a new entry that reverses it.
   - Account, Ledger       user wallets, merchant accounts and system accounts (top-up clearing, fees, payouts).
                           post() locks every account the entry touches in id order (no deadlock), refuses an
                           entry that would take a user or merchant below zero, appends the entry and updates the
                           cached balances, all in one step. audit() checks cached = derived and that the sum of
                           every account is zero.
   - IdempotencyStore      key -> fingerprint + result. A retry gets the stored result; the same key with a
                           different request is refused; a key still running is refused (409); keys expire.
   - Payment, PayState     CREATED -> PENDING -> SUCCEEDED / FAILED, SUCCEEDED -> REFUNDED; CREATED -> SUCCEEDED
                           for transfers inside the wallet. Illegal moves are refused.
   - PaymentProvider       the card and bank side, faked. Outcomes arrive later as webhooks: twice, late, or out
                           of order. onWebhook() applies each outcome once; reconcile() compares with a statement.
   - LimitPolicy           a daily limit per KYC tier, checked and recorded under the sender's lock.
   main() runs the flows, the edge cases, and real-thread tests: concurrent payments never overdraw, random
   transfers conserve money, opposite transfers never deadlock, retries and duplicate webhooks apply once.
   Run: java -ea DigitalWallet.java */
public class DigitalWallet {

    /* ================= money ================= */
    enum Currency { INR, USD }

    /** An amount in minor units (paise, cents) with its currency. Never a double. */
    record Money(long minor, Currency currency) {
        Money {
            if (currency == null) throw new IllegalArgumentException("an amount needs a currency");
        }
        static Money inr(long rupees) { return new Money(Math.multiplyExact(rupees, 100), Currency.INR); }
        static Money paise(long p) { return new Money(p, Currency.INR); }
        Money plus(Money o) { same(o); return new Money(Math.addExact(minor, o.minor), currency); }
        Money minus(Money o) { same(o); return new Money(Math.subtractExact(minor, o.minor), currency); }
        Money negate() { return new Money(Math.negateExact(minor), currency); }
        void same(Money o) {
            if (o.currency != currency) throw new IllegalArgumentException("currency mismatch: " + currency + " and " + o.currency);
        }
        public String toString() {
            long a = Math.abs(minor);
            String sym = currency == Currency.INR ? "Rs " : "$";
            return (minor < 0 ? "-" : "") + sym + a / 100 + "." + (a % 100 < 10 ? "0" : "") + a % 100;
        }
    }

    /** amount * bp / 10000, rounded half up. bp is basis points: 200 is 2%. amount >= 0. */
    static long pct(long amount, long bp) {
        return (Math.multiplyExact(amount, bp) * 2 + 10_000) / 20_000;
    }

    /* ================= refusals ================= */
    /** A business rule said no. Stored with the idempotency key, so a retry gets the same answer. */
    static class Refused extends RuntimeException {
        Refused(String message) { super(message); }
    }
    static final class InsufficientFunds extends Refused {
        InsufficientFunds(String m) { super(m); }
    }
    static final class LimitExceeded extends Refused {
        LimitExceeded(String m) { super(m); }
    }
    static final class IllegalTransition extends Refused {
        IllegalTransition(String m) { super(m); }
    }
    /** The same key was sent with a different request: a client bug (HTTP 422). Not stored. */
    static final class KeyReused extends RuntimeException {
        KeyReused(String m) { super(m); }
    }
    /** The first request with this key has not finished yet (HTTP 409, "try again shortly"). Not stored. */
    static final class InProgress extends RuntimeException {
        InProgress(String m) { super(m); }
    }

    /* ================= the double-entry ledger ================= */
    enum Kind { USER, MERCHANT, SYSTEM }

    /** One line of an entry: this account goes up (+) or down (-) by this amount. */
    record Posting(String account, Money amount) {}

    /** One balanced, immutable journal entry: the postings add to zero, in one currency. */
    record JournalEntry(long seq, String txnId, String type, String memo, List<Posting> postings, String reverses) {
        JournalEntry {
            postings = List.copyOf(postings);
            if (postings.size() < 2) throw new IllegalArgumentException("an entry needs at least two postings");
            Currency c = postings.get(0).amount().currency();
            long sum = 0;
            for (Posting p : postings) {
                if (p.amount().currency() != c) throw new IllegalArgumentException("one entry, one currency");
                if (p.amount().minor() == 0) throw new IllegalArgumentException("a posting of zero");
                sum = Math.addExact(sum, p.amount().minor());
            }
            if (sum != 0) throw new IllegalArgumentException("unbalanced entry: the postings add to " + sum + ", not 0");
        }
        Currency currency() { return postings.get(0).amount().currency(); }
    }

    static final class Account {
        final String id, owner;
        final Kind kind;
        final Currency currency;
        final ReentrantLock lock = new ReentrantLock();
        private long balance;                 // cached; guarded by lock; always equals the sum of its postings

        Account(String id, String owner, Kind kind, Currency currency) {
            this.id = id; this.owner = owner; this.kind = kind; this.currency = currency;
        }
        /** System accounts record where money came from or went; they may go below zero. */
        boolean mayGoNegative() { return kind == Kind.SYSTEM; }
    }

    /** Runs under the locks of every account in the entry, after the balance checks and before the write. */
    interface Guard { void check(); }

    static final class Ledger {
        private final Map<String, Account> accounts = new ConcurrentHashMap<>();
        private final List<JournalEntry> journal = new ArrayList<>();             // append-only; guarded by itself
        private final Map<String, JournalEntry> byTxn = new ConcurrentHashMap<>();
        private long seq;                                                          // guarded by journal

        Account open(String id, String owner, Kind kind, Currency c) {
            Account a = new Account(id, owner, kind, c);
            if (accounts.putIfAbsent(id, a) != null) throw new IllegalArgumentException("account exists: " + id);
            return a;
        }
        Account account(String id) {
            Account a = accounts.get(id);
            if (a == null) throw new Refused("no such account: " + id);
            return a;
        }
        Money balance(String id) {
            Account a = account(id);
            a.lock.lock();
            try { return new Money(a.balance, a.currency); } finally { a.lock.unlock(); }
        }

        /** Posts one balanced entry, all or nothing. A txnId is posted at most once: a repeat returns the
            entry already posted. Locks are taken in account-id order, so A->B and B->A cannot deadlock. */
        JournalEntry post(String txnId, String type, String memo, List<Posting> postings, String reverses, Guard guard) {
            JournalEntry draft = new JournalEntry(0, txnId, type, memo, postings, reverses);   // checks the sum is 0
            List<Account> touched = draft.postings().stream().map(p -> account(p.account()))
                    .distinct().sorted(Comparator.comparing(a -> a.id)).toList();
            for (Account a : touched) a.lock.lock();                       // always in id order
            try {
                JournalEntry done = byTxn.get(txnId);
                if (done != null) return done;                             // posted already: never twice
                Map<Account, Long> delta = new LinkedHashMap<>();
                for (Posting p : draft.postings()) {
                    Account a = account(p.account());
                    if (a.currency != p.amount().currency())
                        throw new Refused(a.id + " holds " + a.currency + ", not " + p.amount().currency());
                    delta.merge(a, p.amount().minor(), Math::addExact);
                }
                for (var d : delta.entrySet()) {
                    Account a = d.getKey();
                    if (!a.mayGoNegative() && a.balance + d.getValue() < 0)
                        throw new InsufficientFunds(a.id + " has " + new Money(a.balance, a.currency) + ", needs " + new Money(-d.getValue(), a.currency));
                }
                if (guard != null) guard.check();                          // limits, under the same locks
                JournalEntry e;
                synchronized (journal) {
                    e = new JournalEntry(++seq, txnId, type, memo, draft.postings(), reverses);
                    journal.add(e);
                }
                byTxn.put(txnId, e);
                delta.forEach((a, d) -> a.balance += d);                   // the cache, in the same step
                return e;
            } finally {
                for (int i = touched.size() - 1; i >= 0; i--) touched.get(i).lock.unlock();
            }
        }

        List<JournalEntry> entries() { synchronized (journal) { return List.copyOf(journal); } }
        int size() { synchronized (journal) { return journal.size(); } }

        /** The balance worked out from the entries alone. */
        long derived(String id) {
            long s = 0;
            for (JournalEntry e : entries()) for (Posting p : e.postings()) if (p.account().equals(id)) s += p.amount().minor();
            return s;
        }

        /** Checks the books: every cached balance equals the replay of the journal, no user or merchant is
            below zero, and every currency's accounts add to zero. Returns the number of accounts checked. */
        int audit() {
            Map<String, Long> replay = new ConcurrentHashMap<>();
            for (JournalEntry e : entries()) for (Posting p : e.postings()) replay.merge(p.account(), p.amount().minor(), Long::sum);
            Map<Currency, Long> total = new LinkedHashMap<>();
            for (Account a : accounts.values()) {
                long cached = balance(a.id).minor();
                assert cached == replay.getOrDefault(a.id, 0L) : a.id + ": cached " + cached + " != derived " + replay.get(a.id);
                assert a.mayGoNegative() || cached >= 0 : a.id + " is below zero";
                total.merge(a.currency, cached, Long::sum);
            }
            total.forEach((c, t) -> { assert t == 0 : "the " + c + " accounts add to " + t + ", not 0"; });
            return accounts.size();
        }
    }

    /* ================= idempotency keys ================= */
    static final class IdempotencyStore {
        private record Entry(String fingerprint, long createdAt, CompletableFuture<Object> result) {}
        private final ConcurrentHashMap<String, Entry> keys = new ConcurrentHashMap<>();
        private final long ttl;

        IdempotencyStore(long ttlSeconds) { this.ttl = ttlSeconds; }

        /** Runs work once per (scope, key). A retry with the same request gets the stored result, or the
            stored refusal. The same key with a different request is refused, and so is a key whose first
            request is still running. A key older than the ttl counts as new. */
        @SuppressWarnings("unchecked")
        <R> R run(String scope, String key, String fingerprint, long now, Supplier<R> work) {
            String k = scope + ":" + key;                                  // keys are per caller
            Entry mine = new Entry(fingerprint, now, new CompletableFuture<>());
            while (true) {
                Entry old = keys.putIfAbsent(k, mine);
                if (old == null) break;                                    // claimed: we do the work
                if (now - old.createdAt() >= ttl) {                        // expired: a new request
                    if (keys.replace(k, old, mine)) break;
                    continue;
                }
                if (!old.fingerprint().equals(fingerprint))
                    throw new KeyReused("key " + key + " was used for a different request");
                if (!old.result().isDone()) throw new InProgress("key " + key + " is still being processed");
                try {
                    return (R) old.result().join();                        // the stored answer
                } catch (CompletionException e) {
                    throw (RuntimeException) e.getCause();                 // the stored refusal
                }
            }
            try {
                R r = work.get();
                mine.result().complete(r);
                return r;
            } catch (Refused e) {                                          // a business answer: keep it
                mine.result().completeExceptionally(e);
                throw e;
            } catch (RuntimeException e) {                                 // nothing was done: let a retry run
                keys.remove(k, mine);
                mine.result().completeExceptionally(e);
                throw e;
            }
        }

        int purge(long now) {
            int before = keys.size();
            keys.values().removeIf(e -> now - e.createdAt() >= ttl && e.result().isDone());
            return before - keys.size();
        }
        int size() { return keys.size(); }
    }

    /* ================= payments and their states ================= */
    enum PayState {
        CREATED, PENDING, SUCCEEDED, FAILED, REFUNDED;

        boolean canMoveTo(PayState next) {
            return switch (this) {
                case CREATED -> next == PENDING || next == SUCCEEDED;
                case PENDING -> next == SUCCEEDED || next == FAILED;
                case SUCCEEDED -> next == REFUNDED;
                case FAILED, REFUNDED -> false;
            };
        }
        /** How far along a payment is. A webhook for an earlier step than the current one is stale. */
        int rank() {
            return switch (this) { case CREATED -> 0; case PENDING -> 1; case SUCCEEDED, FAILED -> 2; case REFUNDED -> 3; };
        }
    }
    enum PayKind { TOP_UP, TRANSFER, MERCHANT_PAY, WITHDRAWAL }

    static final class Payment {
        final String id, from, to;
        final PayKind kind;
        final Money amount, fee;
        private PayState state = PayState.CREATED;
        String providerRef;
        long refunded, feeRefunded;                                        // guarded by this
        final List<String> history = new ArrayList<>();

        Payment(String id, PayKind kind, String from, String to, Money amount, Money fee) {
            this.id = id; this.kind = kind; this.from = from; this.to = to; this.amount = amount; this.fee = fee;
            history.add("CREATED");
        }
        synchronized PayState state() { return state; }
        synchronized void move(PayState next, String why) {
            if (!state.canMoveTo(next)) throw new IllegalTransition(id + ": " + state + " cannot become " + next);
            state = next;
            history.add(next + " (" + why + ")");
        }
    }

    /** What a caller gets back. The same request with the same key gets the same receipt. */
    record Receipt(String paymentId, PayKind kind, PayState state, Money amount, long entrySeq) {}

    /* ================= the provider: cards and banks, faked ================= */
    interface PaymentProvider {
        /** Starts a card charge; the outcome arrives later as a webhook. Returns the provider's reference. */
        String charge(String paymentId, String cardToken, Money amount);
        /** Starts a bank payout; the outcome arrives later as a webhook. */
        String payout(String paymentId, String bankAccount, Money amount);
    }
    record ProviderEvent(String eventId, String providerRef, PayState status, Money amount) {}
    record StatementLine(String providerRef, PayState status, Money amount) {}

    static final class FakeProvider implements PaymentProvider {
        private final AtomicInteger ids = new AtomicInteger();
        final List<String> calls = Collections.synchronizedList(new ArrayList<>());
        public String charge(String paymentId, String card, Money amount) {
            calls.add("charge " + paymentId + " " + amount);
            return "pr_" + ids.incrementAndGet();
        }
        public String payout(String paymentId, String bank, Money amount) {
            calls.add("payout " + paymentId + " " + amount);
            return "po_" + ids.incrementAndGet();
        }
    }

    /* ================= limits ================= */
    /** Example tiers. Real limits come from the regulator and the company's risk team, not from code. */
    enum Tier {
        MINIMUM(Money.inr(10_000)), FULL(Money.inr(100_000));
        final Money dailyOut;
        Tier(Money d) { dailyOut = d; }
    }

    static final class LimitPolicy {
        private record Day(long day, long spent) {}
        private final Map<String, Tier> tiers = new ConcurrentHashMap<>();
        private final Map<String, Day> spent = new ConcurrentHashMap<>();
        static final long DAY = 86_400;

        void setTier(String user, Tier t) { tiers.put(user, t); }

        /** Called under the sender's account lock, so check and record are one step for that user. */
        void checkAndRecord(String user, Money amount, long now) {
            Tier t = tiers.getOrDefault(user, Tier.MINIMUM);
            long day = now / DAY;
            Day d = spent.get(user);
            long already = d != null && d.day() == day ? d.spent() : 0;
            if (already + amount.minor() > t.dailyOut.minor())
                throw new LimitExceeded(user + " may send " + t.dailyOut + " a day at tier " + t + "; already sent " + Money.paise(already));
            spent.put(user, new Day(day, already + amount.minor()));
        }
    }

    /* ================= the wallet service ================= */
    static final class WalletService {
        static final String CLEARING = "sys:topup-clearing", FEES = "sys:fees", PAYOUTS = "sys:payouts";
        static final long MERCHANT_FEE_BP = 200;                            // 2%, an example rate

        final Ledger ledger = new Ledger();
        final IdempotencyStore keys = new IdempotencyStore(24 * 3600);     // 24 hours, an example window
        final LimitPolicy limits = new LimitPolicy();
        final PaymentProvider provider;
        final Map<String, Payment> payments = new ConcurrentHashMap<>();
        final Map<String, Payment> byProviderRef = new ConcurrentHashMap<>();
        final Set<String> seenEvents = ConcurrentHashMap.newKeySet();
        final List<String> review = Collections.synchronizedList(new ArrayList<>());
        private final AtomicLong ids = new AtomicLong();

        WalletService(PaymentProvider provider) {
            this.provider = provider;
            ledger.open(CLEARING, "company", Kind.SYSTEM, Currency.INR);
            ledger.open(FEES, "company", Kind.SYSTEM, Currency.INR);
            ledger.open(PAYOUTS, "company", Kind.SYSTEM, Currency.INR);
        }

        void openWallet(String user, Tier tier) { ledger.open("w:" + user, user, Kind.USER, Currency.INR); limits.setTier(user, tier); }
        void openMerchant(String m) { ledger.open("m:" + m, m, Kind.MERCHANT, Currency.INR); }
        Money balance(String account) { return ledger.balance(account); }

        private static void positive(Money m) {
            if (m.minor() <= 0) throw new Refused("the amount must be more than zero");
        }
        private Payment record(PayKind kind, String from, String to, Money amount, Money fee) {
            Payment p = new Payment("pay" + ids.incrementAndGet(), kind, from, to, amount, fee);
            payments.put(p.id, p);
            return p;
        }
        private static Receipt receipt(Payment p, long seq) { return new Receipt(p.id, p.kind, p.state(), p.amount, seq); }

        /** Top-up: ask the provider to charge the card. No entry yet: no money has arrived. */
        Receipt topUp(String user, String key, Money amount, String card, long now) {
            return keys.run(user, key, "topup|" + amount + "|" + card, now, () -> {
                positive(amount);
                ledger.account("w:" + user);
                Payment p = record(PayKind.TOP_UP, CLEARING, "w:" + user, amount, Money.paise(0));
                p.providerRef = provider.charge(p.id, card, amount);
                byProviderRef.put(p.providerRef, p);
                p.move(PayState.PENDING, "sent to provider");
                return receipt(p, 0);
            });
        }

        /** P2P transfer inside the wallet: one entry, at once. */
        Receipt transfer(String from, String to, String key, Money amount, long now) {
            return keys.run(from, key, "transfer|" + to + "|" + amount, now, () -> {
                positive(amount);
                if (from.equals(to)) throw new Refused("cannot send money to yourself");
                String id = "pay" + ids.incrementAndGet();
                JournalEntry e = ledger.post(id, "TRANSFER", from + " to " + to,
                        List.of(new Posting("w:" + from, amount.negate()), new Posting("w:" + to, amount)), null,
                        () -> limits.checkAndRecord(from, amount, now));
                Payment p = new Payment(id, PayKind.TRANSFER, "w:" + from, "w:" + to, amount, Money.paise(0));
                payments.put(id, p);
                p.move(PayState.SUCCEEDED, "posted as entry " + e.seq());
                return receipt(p, e.seq());
            });
        }

        /** Pay a merchant. The merchant pays the fee: three postings, still adding to zero. */
        Receipt pay(String user, String merchant, String key, Money amount, long now) {
            return keys.run(user, key, "pay|" + merchant + "|" + amount, now, () -> {
                positive(amount);
                Money fee = Money.paise(pct(amount.minor(), MERCHANT_FEE_BP));
                String id = "pay" + ids.incrementAndGet();
                JournalEntry e = ledger.post(id, "MERCHANT_PAY", user + " pays " + merchant,
                        List.of(new Posting("w:" + user, amount.negate()),
                                new Posting("m:" + merchant, amount.minus(fee)),
                                new Posting(FEES, fee)), null,
                        () -> limits.checkAndRecord(user, amount, now));
                Payment p = new Payment(id, PayKind.MERCHANT_PAY, "w:" + user, "m:" + merchant, amount, fee);
                payments.put(id, p);
                p.move(PayState.SUCCEEDED, "posted as entry " + e.seq());
                return receipt(p, e.seq());
            });
        }

        /** Refund all or part of a merchant payment: a NEW entry that reverses it. The old entry stays.
            This page's policy gives the fee back in proportion; real fee policies vary. */
        Receipt refund(String merchant, String paymentId, String key, Money amount, long now) {
            return keys.run(merchant, key, "refund|" + paymentId + "|" + amount, now, () -> {
                positive(amount);
                Payment p = payments.get(paymentId);
                if (p == null || p.kind != PayKind.MERCHANT_PAY || !p.to.equals("m:" + merchant))
                    throw new Refused("no payment " + paymentId + " to " + merchant);
                synchronized (p) {
                    if (p.state() != PayState.SUCCEEDED) throw new IllegalTransition(paymentId + " is " + p.state() + "; only a succeeded payment can be refunded");
                    long left = p.amount.minor() - p.refunded;
                    if (amount.minor() > left) throw new Refused("only " + Money.paise(left) + " of " + paymentId + " is left to refund");
                    long feeBack = amount.minor() == left ? p.fee.minor() - p.feeRefunded
                            : Math.min(p.fee.minor() - p.feeRefunded, p.fee.minor() * amount.minor() / p.amount.minor());
                    List<Posting> legs = new ArrayList<>();
                    legs.add(new Posting(p.to, Money.paise(-(amount.minor() - feeBack))));
                    if (feeBack > 0) legs.add(new Posting(FEES, Money.paise(-feeBack)));
                    legs.add(new Posting(p.from, amount));
                    JournalEntry e = ledger.post("refund-" + paymentId + "-" + (p.refunded + amount.minor()), "REFUND",
                            "refund of " + paymentId, legs, paymentId, null);
                    p.refunded += amount.minor();
                    p.feeRefunded += feeBack;
                    if (p.refunded == p.amount.minor()) p.move(PayState.REFUNDED, "refunded in full");
                    return new Receipt(p.id, p.kind, p.state(), amount, e.seq());
                }
            });
        }

        /** Withdraw: take the money out of the wallet at once (so it cannot be spent twice), into payouts,
            then ask the provider to pay the bank. A failed payout is undone by a reversing entry. */
        Receipt withdraw(String user, String key, Money amount, String bank, long now) {
            return keys.run(user, key, "withdraw|" + amount + "|" + bank, now, () -> {
                positive(amount);
                String id = "pay" + ids.incrementAndGet();
                JournalEntry e = ledger.post(id, "WITHDRAWAL", user + " to bank",
                        List.of(new Posting("w:" + user, amount.negate()), new Posting(PAYOUTS, amount)), null,
                        () -> limits.checkAndRecord(user, amount, now));
                Payment p = new Payment(id, PayKind.WITHDRAWAL, "w:" + user, PAYOUTS, amount, Money.paise(0));
                payments.put(id, p);
                p.providerRef = provider.payout(id, bank, amount);
                byProviderRef.put(p.providerRef, p);
                p.move(PayState.PENDING, "payout sent");
                return receipt(p, e.seq());
            });
        }

        /** A provider callback. It may come twice, late, or out of order; each outcome is applied once. */
        String onWebhook(ProviderEvent ev) {
            if (seenEvents.contains(ev.eventId())) return "duplicate event, ignored";
            Payment p = byProviderRef.get(ev.providerRef());
            if (p == null) { review.add("unknown reference " + ev.providerRef()); return "unknown payment, sent to review"; }
            synchronized (p) {
                if (!seenEvents.add(ev.eventId())) return "duplicate event, ignored";
                PayState now = p.state(), next = ev.status();
                if (now == next) return "already " + now + ", nothing to do";
                if (next.rank() < now.rank()) return "stale: " + now + " is further along than " + next + ", ignored";
                if (!now.canMoveTo(next)) {
                    review.add(p.id + ": " + next + " arrived after " + now);
                    return "conflict: " + now + " cannot become " + next + ", sent to review";
                }
                if (!ev.amount().equals(p.amount)) {
                    review.add(p.id + ": provider says " + ev.amount() + ", we asked for " + p.amount);
                    return "amount differs, sent to review";
                }
                if (p.kind == PayKind.TOP_UP && next == PayState.SUCCEEDED)
                    ledger.post("topup-" + p.id, "TOP_UP", "card top-up " + p.providerRef,
                            List.of(new Posting(CLEARING, p.amount.negate()), new Posting(p.to, p.amount)), null, null);
                if (p.kind == PayKind.WITHDRAWAL && next == PayState.FAILED)
                    ledger.post("reversal-" + p.id, "REVERSAL", "payout failed " + p.providerRef,
                            List.of(new Posting(PAYOUTS, p.amount.negate()), new Posting(p.from, p.amount)), p.id, null);
                p.move(next, "webhook " + ev.eventId());
                return "applied: " + now + " -> " + next;
            }
        }

        /** Compares the provider's statement with our payments. A final outcome we missed is applied as if
            its webhook had come; anything else that differs goes to review for a person to look at. */
        List<String> reconcile(List<StatementLine> statement) {
            List<String> found = new ArrayList<>();
            Set<String> seen = new HashSet<>();
            for (StatementLine s : statement) {
                seen.add(s.providerRef());
                Payment p = byProviderRef.get(s.providerRef());
                if (p == null) { found.add("provider has " + s.providerRef() + ", we do not"); continue; }
                if (!s.amount().equals(p.amount)) { found.add(p.id + ": amount " + s.amount() + " vs " + p.amount); continue; }
                if (p.state() == s.status() || (p.state() == PayState.REFUNDED && s.status() == PayState.SUCCEEDED)) continue;
                String r = onWebhook(new ProviderEvent("recon-" + s.providerRef(), s.providerRef(), s.status(), s.amount()));
                found.add(p.id + ": " + (r.startsWith("applied") ? "missed webhook, " + r : r));
            }
            for (Payment p : payments.values())
                if (p.providerRef != null && !seen.contains(p.providerRef) && p.state() != PayState.PENDING)
                    found.add(p.id + ": we say " + p.state() + ", the statement has no line");
            review.addAll(found.stream().filter(f -> !f.contains("missed webhook")).toList());
            return found;
        }
    }

    /* ================= demo flows ================= */
    static long T0 = 1_000 * 86_400L;                                      // day 1000, 00:00

    static WalletService wallet() {
        WalletService w = new WalletService(new FakeProvider());
        w.openWallet("asha", Tier.FULL);
        w.openWallet("ravi", Tier.MINIMUM);
        w.openMerchant("cafe");
        return w;
    }
    static String last(WalletService w) {
        JournalEntry e = w.ledger.entries().get(w.ledger.size() - 1);
        return e.type() + " " + String.join(", ", e.postings().stream().map(p -> p.account() + " " + (p.amount().minor() > 0 ? "+" : "") + p.amount()).toList());
    }
    static Money bal(WalletService w, String acct) { return w.balance(acct); }

    static void flows() {
        WalletService w = wallet();
        // 1. top up Rs 500 by card: pending until the provider's webhook says it succeeded
        Receipt t = w.topUp("asha", "k1", Money.inr(500), "card-4242", T0);
        assert t.state() == PayState.PENDING && bal(w, "w:asha").minor() == 0;
        String ref = w.payments.get(t.paymentId()).providerRef;
        assert w.onWebhook(new ProviderEvent("ev1", ref, PayState.SUCCEEDED, Money.inr(500))).startsWith("applied");
        assert bal(w, "w:asha").equals(Money.inr(500)) && bal(w, WalletService.CLEARING).equals(Money.inr(-500));
        System.out.println("journal: " + last(w));
        // 2. Asha sends Ravi Rs 200
        Receipt tr = w.transfer("asha", "ravi", "k2", Money.inr(200), T0 + 60);
        assert tr.state() == PayState.SUCCEEDED && bal(w, "w:ravi").equals(Money.inr(200));
        System.out.println("journal: " + last(w));
        // 3. Asha pays the cafe Rs 100; the cafe pays a 2% fee
        Receipt pay = w.pay("asha", "cafe", "k3", Money.inr(100), T0 + 120);
        assert bal(w, "m:cafe").equals(Money.inr(98)) && bal(w, WalletService.FEES).equals(Money.inr(2));
        System.out.println("journal: " + last(w));
        // 4. the cafe refunds it: a new entry that reverses the old one; the old entry is untouched
        JournalEntry original = w.ledger.entries().get(2);
        Receipt rf = w.refund("cafe", pay.paymentId(), "r1", Money.inr(100), T0 + 180);
        assert rf.state() == PayState.REFUNDED && bal(w, "w:asha").equals(Money.inr(300)) && bal(w, "m:cafe").minor() == 0;
        assert w.ledger.entries().get(2).equals(original) && w.ledger.entries().get(3).reverses().equals(pay.paymentId());
        System.out.println("journal: " + last(w));
        // 5. Ravi withdraws Rs 150: out of the wallet at once, pending at the bank
        Receipt wd = w.withdraw("ravi", "k4", Money.inr(150), "bank-ravi", T0 + 240);
        assert wd.state() == PayState.PENDING && bal(w, "w:ravi").equals(Money.inr(50)) && bal(w, WalletService.PAYOUTS).equals(Money.inr(150));
        System.out.println("journal: " + last(w));
        int n = w.ledger.audit();
        System.out.println("balances: asha " + bal(w, "w:asha") + ", ravi " + bal(w, "w:ravi") + ", cafe " + bal(w, "m:cafe")
                + ", clearing " + bal(w, WalletService.CLEARING) + ", fees " + bal(w, WalletService.FEES) + ", payouts " + bal(w, WalletService.PAYOUTS)
                + "; " + n + " accounts add to Rs 0.00: OK");

        // the payout fails at the bank: a reversing entry puts the money back
        String po = w.payments.get(wd.paymentId()).providerRef;
        assert w.onWebhook(new ProviderEvent("ev2", po, PayState.FAILED, Money.inr(150))).startsWith("applied");
        assert bal(w, "w:ravi").equals(Money.inr(200)) && bal(w, WalletService.PAYOUTS).minor() == 0;
        assert w.payments.get(wd.paymentId()).state() == PayState.FAILED;
        w.ledger.audit();
        System.out.println("flows: top-up, transfer, merchant payment with fee, refund as a reversing entry, withdrawal, failed payout reversed: OK");
    }

    static void edgeCases() {
        WalletService w = wallet();
        String ref = w.payments.get(w.topUp("asha", "k1", Money.inr(1_000), "card", T0).paymentId()).providerRef;
        w.onWebhook(new ProviderEvent("e1", ref, PayState.SUCCEEDED, Money.inr(1_000)));

        // idempotency: a retry gets the same receipt and moves no more money
        Receipt a = w.transfer("asha", "ravi", "t1", Money.inr(100), T0);
        Receipt b = w.transfer("asha", "ravi", "t1", Money.inr(100), T0 + 5);
        assert a.equals(b) && bal(w, "w:ravi").equals(Money.inr(100));
        // the same key with a different body is refused
        try { w.transfer("asha", "ravi", "t1", Money.inr(300), T0 + 10); assert false; } catch (KeyReused e) { /* 422 */ }
        // the same key from another user is a different key
        w.topUp("ravi", "t1", Money.inr(5), "card-r", T0);
        // a refusal is stored too: retrying it gives the same refusal, even after money arrives
        try { w.transfer("ravi", "asha", "t2", Money.inr(500), T0); assert false; } catch (InsufficientFunds e) { /* stored */ }
        w.transfer("asha", "ravi", "t3", Money.inr(500), T0);
        try { w.transfer("ravi", "asha", "t2", Money.inr(500), T0 + 30); assert false; } catch (InsufficientFunds e) { /* same answer */ }
        assert bal(w, "w:ravi").equals(Money.inr(600));
        // after the key expires, the same key is a new request: the window must outlast every retry
        Receipt c = w.transfer("asha", "ravi", "t1", Money.inr(100), T0 + 25 * 3600);
        assert !c.paymentId().equals(a.paymentId()) && bal(w, "w:ravi").equals(Money.inr(700));
        assert w.keys.purge(T0 + 25 * 3600) > 0;
        System.out.println("idempotency: retry returns the same receipt; other body refused; refusal stored; key expires after 24 h: OK");

        // webhooks: twice, stale, conflicting, unknown
        String r2 = w.payments.get(w.topUp("asha", "k9", Money.inr(50), "card", T0).paymentId()).providerRef;
        ProviderEvent ok = new ProviderEvent("e9", r2, PayState.SUCCEEDED, Money.inr(50));
        assert w.onWebhook(ok).startsWith("applied");
        assert w.onWebhook(ok).startsWith("duplicate");
        assert w.onWebhook(new ProviderEvent("e10", r2, PayState.SUCCEEDED, Money.inr(50))).startsWith("already");
        assert w.onWebhook(new ProviderEvent("e8", r2, PayState.PENDING, Money.inr(50))).startsWith("stale");
        assert w.onWebhook(new ProviderEvent("e11", r2, PayState.FAILED, Money.inr(50))).startsWith("conflict");
        assert w.onWebhook(new ProviderEvent("e12", "pr_999", PayState.SUCCEEDED, Money.inr(1))).startsWith("unknown");
        assert bal(w, "w:asha").equals(Money.inr(1_000 - 100 - 500 - 100 + 50)) && w.review.size() == 2;
        System.out.println("webhooks: duplicate ignored, already-there is a no-op, stale ignored, conflict and unknown sent to review: OK");

        // reconciliation: a webhook that never came is found in the statement
        Receipt lost = w.topUp("ravi", "k10", Money.inr(70), "card-r", T0);
        String r3 = w.payments.get(lost.paymentId()).providerRef;
        List<String> found = w.reconcile(List.of(new StatementLine(r3, PayState.SUCCEEDED, Money.inr(70)),
                new StatementLine(ref, PayState.SUCCEEDED, Money.inr(1_000)), new StatementLine("pr_777", PayState.SUCCEEDED, Money.inr(9))));
        assert w.payments.get(lost.paymentId()).state() == PayState.SUCCEEDED;
        assert found.stream().anyMatch(f -> f.contains("missed webhook")) && found.stream().anyMatch(f -> f.contains("pr_777"));
        System.out.println("reconcile: missed webhook applied from the statement, unknown line sent to review: OK");

        // state machine: illegal moves are refused
        Payment p = new Payment("x", PayKind.TOP_UP, "a", "b", Money.inr(1), Money.inr(0));
        try { p.move(PayState.REFUNDED, "test"); assert false; } catch (IllegalTransition e) { /* CREATED cannot become REFUNDED */ }
        p.move(PayState.PENDING, "t"); p.move(PayState.FAILED, "t");
        try { p.move(PayState.SUCCEEDED, "t"); assert false; } catch (IllegalTransition e) { /* final */ }

        // refunds: partial, then the rest; never more than paid; not twice
        Receipt cafe = w.pay("asha", "cafe", "p1", Money.paise(33_333), T0);    // fee 2% = Rs 6.67
        assert bal(w, WalletService.FEES).equals(Money.paise(667));
        w.refund("cafe", cafe.paymentId(), "r1", Money.paise(10_000), T0);
        try { w.refund("cafe", cafe.paymentId(), "r2", Money.paise(30_000), T0); assert false; } catch (Refused e) { /* too much */ }
        Receipt rest = w.refund("cafe", cafe.paymentId(), "r3", Money.paise(23_333), T0);
        assert rest.state() == PayState.REFUNDED && bal(w, "m:cafe").minor() == 0 && bal(w, WalletService.FEES).minor() == 0;
        try { w.refund("cafe", cafe.paymentId(), "r4", Money.paise(1), T0); assert false; } catch (IllegalTransition e) { /* already refunded */ }

        // limits: Ravi is on the minimum tier (example: Rs 10,000 a day out)
        WalletService v = wallet();
        String rr = v.payments.get(v.topUp("ravi", "k", Money.inr(20_000), "card", T0).paymentId()).providerRef;
        v.onWebhook(new ProviderEvent("e", rr, PayState.SUCCEEDED, Money.inr(20_000)));
        v.transfer("ravi", "asha", "l1", Money.inr(9_000), T0 + 100);
        try { v.transfer("ravi", "asha", "l2", Money.inr(2_000), T0 + 200); assert false; } catch (LimitExceeded e) { /* over the day's limit */ }
        assert bal(v, "w:ravi").equals(Money.inr(11_000));                  // the refused transfer moved nothing
        v.transfer("ravi", "asha", "l3", Money.inr(2_000), T0 + LimitPolicy.DAY + 1);   // next day
        // the ledger refuses what does not add up, mixes currencies, or overdraws
        try { new JournalEntry(1, "bad", "X", "", List.of(new Posting("a", Money.inr(5)), new Posting("b", Money.inr(-4))), null); assert false; }
        catch (IllegalArgumentException e) { /* unbalanced */ }
        try { new JournalEntry(1, "bad", "X", "", List.of(new Posting("a", Money.inr(5)), new Posting("b", new Money(-500, Currency.USD))), null); assert false; }
        catch (IllegalArgumentException e) { /* two currencies */ }
        try { v.transfer("asha", "ravi", "o1", Money.inr(1_000_000), T0); assert false; } catch (InsufficientFunds e) { /* no overdraft */ }
        try { v.transfer("asha", "asha", "o2", Money.inr(1), T0); assert false; } catch (Refused e) { /* to yourself */ }
        w.ledger.audit();
        v.ledger.audit();
        System.out.println("edges: illegal states refused; partial refunds add up, fee returned; daily limit per tier; unbalanced or mixed-currency entry refused: OK");
    }

    /* ================= real threads ================= */
    static WalletService funded(int users, long rupeesEach) {
        WalletService w = new WalletService(new FakeProvider());
        w.openMerchant("cafe");
        for (int i = 0; i < users; i++) {
            w.openWallet("u" + i, Tier.FULL);
            String ref = w.payments.get(w.topUp("u" + i, "seed", Money.inr(rupeesEach), "card", T0).paymentId()).providerRef;
            w.onWebhook(new ProviderEvent("seed" + i, ref, PayState.SUCCEEDED, Money.inr(rupeesEach)));
        }
        return w;
    }
    static boolean runAll(List<Runnable> jobs, long seconds) throws InterruptedException {
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (Runnable r : jobs) {
            Thread t = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                r.run();
            });
            t.setDaemon(true);
            t.start();
            ts.add(t);
        }
        go.countDown();
        long end = System.nanoTime() + TimeUnit.SECONDS.toNanos(seconds);
        for (Thread t : ts) t.join(Math.max(1, TimeUnit.NANOSECONDS.toMillis(end - System.nanoTime())));
        return ts.stream().noneMatch(Thread::isAlive);
    }

    static void concurrency() throws InterruptedException {
        // 1. fifty payments of Rs 100 from a wallet holding Rs 1,000: exactly ten succeed, never below zero
        WalletService w = funded(1, 1_000);
        AtomicInteger ok = new AtomicInteger(), refused = new AtomicInteger();
        List<Runnable> jobs = new ArrayList<>();
        for (int i = 0; i < 50; i++) {
            String key = "buy" + i;
            jobs.add(() -> {
                try { w.pay("u0", "cafe", key, Money.inr(100), T0); ok.incrementAndGet(); }
                catch (InsufficientFunds e) { refused.incrementAndGet(); }
            });
        }
        assert runAll(jobs, 20);
        assert ok.get() == 10 && refused.get() == 40 && bal(w, "w:u0").minor() == 0 && bal(w, "m:cafe").equals(Money.inr(980));
        w.ledger.audit();
        System.out.println("threads: 50 payments of Rs 100 from Rs 1000 at once: 10 paid, 40 refused, balance Rs 0.00, never negative: OK");

        // 2. random transfers in both directions among ten wallets: no deadlock, no money made or lost
        WalletService r = funded(10, 1_000);
        AtomicInteger moved = new AtomicInteger();
        jobs = new ArrayList<>();
        for (int t = 0; t < 8; t++) {
            int seed = t;
            jobs.add(() -> {
                Random rnd = new Random(seed);
                for (int i = 0; i < 5_000; i++) {
                    int a = rnd.nextInt(10), b = rnd.nextInt(9);
                    if (b >= a) b++;
                    try { r.transfer("u" + a, "u" + b, "t" + seed + "-" + i, Money.paise(100 + rnd.nextInt(10_000)), T0); moved.incrementAndGet(); }
                    catch (Refused e) { /* fine: refused, nothing moved */ }
                }
            });
        }
        assert runAll(jobs, 60) : "a transfer thread did not finish: deadlock?";
        long users = 0;
        for (int i = 0; i < 10; i++) users += bal(r, "w:u" + i).minor();
        assert users == Money.inr(10_000).minor();
        int accounts = r.ledger.audit();
        System.out.println("threads: 8 threads x 5000 random transfers (" + moved.get() + " moved): users still hold Rs 10000.00, "
                + accounts + " accounts add to 0, every cached balance = its entries: OK");

        // 3. A -> B and B -> A at the same time, 20,000 times each: finishes (no deadlock), total unchanged
        WalletService o = funded(2, 1_000);
        jobs = List.of(
                () -> { for (int i = 0; i < 20_000; i++) try { o.transfer("u0", "u1", "ab" + i, Money.inr(1), T0); } catch (InsufficientFunds e) { /* */ } },
                () -> { for (int i = 0; i < 20_000; i++) try { o.transfer("u1", "u0", "ba" + i, Money.inr(1), T0); } catch (InsufficientFunds e) { /* */ } });
        assert runAll(jobs, 60) : "opposite transfers deadlocked";
        assert bal(o, "w:u0").plus(bal(o, "w:u1")).equals(Money.inr(2_000));
        o.ledger.audit();
        System.out.println("threads: A->B and B->A x 20000 each at once: finished, locks taken in id order, A + B = Rs 2000.00: OK");

        // 4. a hundred requests, each sent four times at once with the same key: each moves money once
        WalletService d = funded(2, 1_000);
        Map<String, Set<String>> receipts = new ConcurrentHashMap<>();
        AtomicInteger busy = new AtomicInteger();
        jobs = new ArrayList<>();
        for (int i = 0; i < 100; i++) {
            String key = "tap" + i;
            for (int c = 0; c < 4; c++)
                jobs.add(() -> {
                    try { receipts.computeIfAbsent(key, x -> ConcurrentHashMap.newKeySet()).add(d.transfer("u0", "u1", key, Money.inr(1), T0).paymentId()); }
                    catch (InProgress e) { busy.incrementAndGet(); }        // the client retries later
                });
        }
        assert runAll(jobs, 20);
        for (int i = 0; i < 100; i++) {
            Receipt again = d.transfer("u0", "u1", "tap" + i, Money.inr(1), T0 + 1);   // the later retry
            Set<String> got = receipts.getOrDefault("tap" + i, Set.of());
            assert got.size() <= 1 && (got.isEmpty() || got.contains(again.paymentId()));
        }
        assert bal(d, "w:u1").equals(Money.inr(1_100)) && d.ledger.entries().stream().filter(e -> e.type().equals("TRANSFER")).count() == 100;
        System.out.println("threads: 100 requests x 4 copies with the same key: 100 transfers, one receipt per key (" + busy.get() + " copies told 'in progress'): OK");

        // 5. each success webhook delivered three times at once, plus once more with a new event id: credited once
        WalletService h = funded(1, 1);
        List<String> refs = new ArrayList<>();
        for (int i = 0; i < 50; i++) refs.add(h.payments.get(h.topUp("u0", "top" + i, Money.inr(10), "card", T0).paymentId()).providerRef);
        jobs = new ArrayList<>();
        for (String ref : refs) {
            for (int c = 0; c < 3; c++) jobs.add(() -> h.onWebhook(new ProviderEvent("ev-" + ref, ref, PayState.SUCCEEDED, Money.inr(10))));
            jobs.add(() -> h.onWebhook(new ProviderEvent("ev2-" + ref, ref, PayState.SUCCEEDED, Money.inr(10))));
        }
        assert runAll(jobs, 20);
        assert bal(h, "w:u0").equals(Money.inr(1 + 500));
        h.ledger.audit();
        System.out.println("threads: 50 top-ups, each success webhook sent 4 times at once: each credited once, Rs 501.00: OK");
    }

    /* ================= for comparison: the two bugs ================= */
    /** Check, then act, with no lock: both payments see Rs 500 before either takes Rs 400. */
    static long overdrawWithoutLock() throws InterruptedException {
        long[] balance = { 50_000 };
        CyclicBarrier bothChecked = new CyclicBarrier(2);
        Runnable pay = () -> {
            if (balance[0] >= 40_000) {                                    // check
                try { bothChecked.await(); } catch (Exception e) { throw new RuntimeException(e); }
                synchronized (balance) { balance[0] -= 40_000; }           // act, on an old answer
            }
        };
        assert runAll(List.of(pay, pay), 10);
        return balance[0];
    }

    /** Opposite lock order: each thread holds its first lock and waits for the other's. Real lock() would
        wait for ever; tryLock with a timeout lets the demo report it and finish. */
    static int stuckWithOppositeLockOrder() throws InterruptedException {
        ReentrantLock a = new ReentrantLock(), b = new ReentrantLock();
        CyclicBarrier bothHoldOne = new CyclicBarrier(2);
        AtomicInteger stuck = new AtomicInteger();
        CountDownLatch bothTried = new CountDownLatch(2);
        Runnable aThenB = () -> lockBoth(a, b, bothHoldOne, bothTried, stuck), bThenA = () -> lockBoth(b, a, bothHoldOne, bothTried, stuck);
        assert runAll(List.of(aThenB, bThenA), 10);
        return stuck.get();
    }
    static void lockBoth(ReentrantLock first, ReentrantLock second, CyclicBarrier barrier, CountDownLatch bothTried, AtomicInteger stuck) {
        first.lock();
        try {
            barrier.await();
            if (second.tryLock(200, TimeUnit.MILLISECONDS)) second.unlock();
            else stuck.incrementAndGet();
            bothTried.countDown();
            bothTried.await(1, TimeUnit.SECONDS);                          // hold the first lock until both have tried
        } catch (Exception e) {
            throw new RuntimeException(e);
        } finally {
            first.unlock();
        }
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false;
        assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        flows();
        edgeCases();
        concurrency();
        long left = overdrawWithoutLock();
        assert left == -30_000;
        System.out.println("for comparison: check, then pay, no lock: two Rs 400 payments from Rs 500 leave " + Money.paise(left));
        int stuck = stuckWithOppositeLockOrder();
        assert stuck == 2;
        System.out.println("for comparison: A->B locks A then B, B->A locks B then A: " + stuck + " of 2 threads stuck waiting (deadlock)");
        System.out.println("DigitalWallet: OK");
    }
}
