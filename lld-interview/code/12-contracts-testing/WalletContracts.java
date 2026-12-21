import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.regex.Pattern;

/* Page 12 · Contracts, errors, extensibility and testing: a small wallet that moves money.
   - Money, AccountId   value objects that cannot be invalid: the constructor checks the rule once
                        ("parse, don't validate"). Money.parse turns raw text into Money or throws.
   - Wallet             preconditions (guard clauses, Objects.requireNonNull), a postcondition and a
                        class invariant (balance >= 0 and balance == sum of the ledger), checked
                        after every change. entries() returns an unmodifiable copy.
   - TransferResult     a sealed result for expected business outcomes (Done or Rejected with a
                        Reason). Programming errors and broken invariants are exceptions instead.
   - JdbcWallets        exception translation: the low-level SQLException becomes a domain
                        WalletUnavailableException, with the original kept as the cause.
   - Api                the outer edge: parses raw text, maps results and exceptions to HTTP codes.
   main() asserts every contract, both error styles and the translation. */
public class WalletContracts {

    /* ---------------- value objects: valid by construction ---------------- */
    record Money(long paise) {
        static final Money ZERO = new Money(0);
        private static final Pattern TEXT = Pattern.compile("\\d{1,9}(\\.\\d{1,2})?");

        Money {                                            // compact constructor = the one gate
            if (paise < 0) throw new IllegalArgumentException("money cannot be negative: " + paise);
        }
        static Money ofRupees(long rupees) { return new Money(Math.multiplyExact(rupees, 100)); }

        /* parse, don't validate: raw text in, a Money (or an exception) out */
        static Money parse(String text) {
            Objects.requireNonNull(text, "amount text");
            String t = text.trim();
            if (!TEXT.matcher(t).matches())
                throw new IllegalArgumentException("not an amount in rupees: '" + text + "'");
            int dot = t.indexOf('.');
            if (dot < 0) return ofRupees(Long.parseLong(t));
            String frac = (t.substring(dot + 1) + "0").substring(0, 2);
            return new Money(Long.parseLong(t.substring(0, dot)) * 100 + Long.parseLong(frac));
        }
        Money plus(Money o) { return new Money(Math.addExact(paise, o.paise)); }
        Money minus(Money o) { return new Money(paise - o.paise); }   // negative -> constructor throws
        boolean isZero() { return paise == 0; }
        boolean lessThan(Money o) { return paise < o.paise; }
        @Override public String toString() { return String.format("Rs %d.%02d", paise / 100, paise % 100); }
    }

    record AccountId(String value) {
        private static final Pattern FORM = Pattern.compile("AC-\\d{4}");
        AccountId {
            Objects.requireNonNull(value, "account id");
            if (!FORM.matcher(value).matches())
                throw new IllegalArgumentException("account id must look like AC-1234: '" + value + "'");
        }
    }

    /* ---------------- an entity with a class invariant ---------------- */
    static final class Wallet {
        private final AccountId id;
        private Money balance = Money.ZERO;
        private boolean frozen;
        private final List<Long> ledger = new ArrayList<>();   // + credit, - debit, in paise

        Wallet(AccountId id) { this.id = Objects.requireNonNull(id, "id"); }

        AccountId id() { return id; }
        Money balance() { return balance; }
        boolean frozen() { return frozen; }
        void freeze() { frozen = true; }

        /* precondition: amount is not null and not zero */
        void credit(Money amount) {
            requirePositive(amount);
            balance = balance.plus(amount);
            ledger.add(amount.paise());
            checkInvariant();
        }

        boolean canDebit(Money amount) { return !frozen && !balance.lessThan(amount); }

        /* precondition: canDebit(amount). The service checks it first, so breaking it is a bug. */
        void debit(Money amount) {
            requirePositive(amount);
            if (!canDebit(amount))
                throw new IllegalStateException("debit " + amount + " from " + id.value() + " holding " + balance
                        + (frozen ? " (frozen)" : "") + ": caller broke the precondition");
            Money before = balance;
            balance = balance.minus(amount);
            ledger.add(-amount.paise());
            assert balance.plus(amount).equals(before) : "postcondition: balance went down by exactly amount";
            checkInvariant();
        }

        /* defensive API: callers get a read-only copy, never the live list */
        List<Long> entries() { return List.copyOf(ledger); }

        /* the class invariant: true after every public method */
        void checkInvariant() {
            long sum = 0;
            for (long e : ledger) sum += e;
            if (balance.paise() != sum)
                throw new IllegalStateException("invariant broken: balance " + balance + " but ledger sums to " + sum);
        }

        /* a test hook that breaks the invariant on purpose, to prove the check catches it */
        void corruptForTest() { ledger.add(1L); }

        private static void requirePositive(Money m) {
            Objects.requireNonNull(m, "amount");
            if (m.isZero()) throw new IllegalArgumentException("amount must be more than zero");
        }
    }

    /* ---------------- expected outcomes: a sealed result ---------------- */
    enum Reason { SAME_ACCOUNT, ACCOUNT_FROZEN, INSUFFICIENT_FUNDS }

    sealed interface TransferResult permits Done, Rejected {}
    record Done(Money fromBalance, Money toBalance) implements TransferResult {}
    record Rejected(Reason reason, String detail) implements TransferResult {}

    /* ---------------- unexpected failures: a small unchecked hierarchy ---------------- */
    static class WalletException extends RuntimeException {
        WalletException(String m, Throwable cause) { super(m, cause); }
    }
    static final class AccountNotFoundException extends WalletException {
        AccountNotFoundException(AccountId id) { super("no account " + id.value(), null); }
    }
    static final class WalletUnavailableException extends WalletException {
        WalletUnavailableException(String m, Throwable cause) { super(m, cause); }
    }

    /* ---------------- storage: low-level errors translated at the boundary ---------------- */
    interface Wallets {
        Optional<Wallet> find(AccountId id);
        void save(Wallet w);
    }

    /* pretend JDBC: a table that can go down, and throws the JDK's checked SQLException */
    static final class FakeTable {
        final Map<AccountId, Wallet> rows = new HashMap<>();
        boolean down;
        Wallet select(AccountId id) throws SQLException {
            if (down) throw new SQLException("connection refused", "08001");
            return rows.get(id);
        }
        void upsert(Wallet w) throws SQLException {
            if (down) throw new SQLException("connection refused", "08001");
            rows.put(w.id(), w);
        }
    }

    static final class JdbcWallets implements Wallets {
        private final FakeTable table;
        JdbcWallets(FakeTable t) { table = Objects.requireNonNull(t, "table"); }

        @Override public Optional<Wallet> find(AccountId id) {
            try {
                return Optional.ofNullable(table.select(id));
            } catch (SQLException e) {                     // translate, and keep the cause
                throw new WalletUnavailableException("could not load " + id.value(), e);
            }
        }
        @Override public void save(Wallet w) {
            try {
                table.upsert(w);
            } catch (SQLException e) {
                throw new WalletUnavailableException("could not save " + w.id().value(), e);
            }
        }
    }

    /* ---------------- the service: trusts its inputs, they are already valid types ---------------- */
    static final class TransferService {
        private final Wallets wallets;
        TransferService(Wallets w) { wallets = Objects.requireNonNull(w, "wallets"); }

        TransferResult transfer(AccountId from, AccountId to, Money amount) {
            Objects.requireNonNull(from, "from");                  // null here is a bug in the caller
            Objects.requireNonNull(to, "to");
            Objects.requireNonNull(amount, "amount");
            if (from.equals(to)) return new Rejected(Reason.SAME_ACCOUNT, "cannot send money to the same account");
            Wallet a = wallets.find(from).orElseThrow(() -> new AccountNotFoundException(from));
            Wallet b = wallets.find(to).orElseThrow(() -> new AccountNotFoundException(to));
            if (a.frozen()) return new Rejected(Reason.ACCOUNT_FROZEN, from.value() + " is frozen");
            if (!a.canDebit(amount))
                return new Rejected(Reason.INSUFFICIENT_FUNDS, "balance " + a.balance() + " is less than " + amount);
            a.debit(amount);
            b.credit(amount);
            wallets.save(a);
            wallets.save(b);
            return new Done(a.balance(), b.balance());
        }

        /* the throwing style, for callers who treat a refusal as a bug */
        Done transferOrThrow(AccountId from, AccountId to, Money amount) {
            return switch (transfer(from, to, amount)) {
                case Done d -> d;
                case Rejected r -> throw new IllegalStateException(r.reason() + ": " + r.detail());
            };
        }
    }

    /* ---------------- the outer edge: raw text in, an HTTP-like answer out ---------------- */
    record Response(int status, String body) {}

    static final class Api {
        private final TransferService service;
        final List<String> log = new ArrayList<>();
        Api(TransferService s) { service = s; }

        Response post(String from, String to, String amount) {
            try {
                TransferResult r = service.transfer(new AccountId(from), new AccountId(to), Money.parse(amount));
                return switch (r) {                          // exhaustive: a new result type will not compile here
                    case Done d -> new Response(200, "sent; your balance is " + d.fromBalance());
                    case Rejected x when x.reason() == Reason.INSUFFICIENT_FUNDS -> new Response(422, x.detail());
                    case Rejected x -> new Response(409, x.detail());
                };
            } catch (IllegalArgumentException | NullPointerException e) {
                return new Response(400, e.getMessage());     // bad input from outside
            } catch (AccountNotFoundException e) {
                return new Response(404, e.getMessage());
            } catch (WalletUnavailableException e) {
                log.add("ERROR " + e.getMessage() + " caused by " + e.getCause());   // logged with the cause
                return new Response(503, "try again later");
            }
        }
    }

    /* the anti-pattern: the error vanishes and the caller is told it worked */
    static boolean swallowing(TransferService s, AccountId a, AccountId b, Money m) {
        try {
            s.transfer(a, b, m);
        } catch (Exception e) {
            // nothing here: the money did not move, and nobody will ever know
        }
        return true;
    }

    static void expect(Class<? extends Throwable> type, Runnable r, String part) {
        try { r.run(); } catch (Throwable t) {
            assert type.isInstance(t) : "expected " + type.getSimpleName() + " but got " + t;
            assert part.isEmpty() || (t.getMessage() != null && t.getMessage().contains(part)) : "message '" + t.getMessage() + "' lacks '" + part + "'";
            return;
        }
        throw new AssertionError("expected " + type.getSimpleName());
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. value objects: the rule is checked once, at construction
        assert Money.parse("250").equals(new Money(25_000));
        assert Money.parse(" 250.5 ").equals(new Money(25_050));
        assert Money.parse("0.07").paise() == 7;
        expect(IllegalArgumentException.class, () -> Money.parse("-5"), "not an amount");
        expect(IllegalArgumentException.class, () -> Money.parse("12.345"), "not an amount");
        expect(IllegalArgumentException.class, () -> Money.parse("abc"), "not an amount");
        expect(NullPointerException.class, () -> Money.parse(null), "amount text");
        expect(IllegalArgumentException.class, () -> new Money(-1), "negative");
        expect(IllegalArgumentException.class, () -> new AccountId("42"), "AC-1234");
        expect(NullPointerException.class, () -> new AccountId(null), "account id");
        System.out.println("value objects: '250.5' -> " + Money.parse("250.5") + "; '-5', '12.345', 'abc', null refused");

        // 2. preconditions, postcondition, invariant on Wallet
        AccountId asha = new AccountId("AC-0001"), ravi = new AccountId("AC-0002"), meera = new AccountId("AC-0003");
        Wallet w = new Wallet(asha);
        w.credit(Money.ofRupees(500));
        expect(IllegalArgumentException.class, () -> w.credit(Money.ZERO), "more than zero");
        expect(NullPointerException.class, () -> w.debit(null), "amount");
        expect(IllegalStateException.class, () -> w.debit(Money.ofRupees(600)), "precondition");
        assert w.balance().equals(Money.ofRupees(500)) : "a refused debit changes nothing";
        w.debit(Money.ofRupees(200));
        assert w.balance().equals(Money.ofRupees(300));
        expect(UnsupportedOperationException.class, () -> w.entries().add(999L), "");
        assert w.entries().equals(List.of(50_000L, -20_000L)) : "the copy did not leak";
        Wallet broken = new Wallet(meera);
        broken.credit(Money.ofRupees(10));
        broken.corruptForTest();
        expect(IllegalStateException.class, broken::checkInvariant, "invariant broken");
        System.out.println("wallet: debit 600 from 500 refused by the precondition; corrupted ledger caught by the invariant");

        // 3. results for expected outcomes, exceptions for bugs
        FakeTable table = new FakeTable();
        JdbcWallets repo = new JdbcWallets(table);
        Wallet wa = new Wallet(asha); wa.credit(Money.ofRupees(1000)); repo.save(wa);
        Wallet wr = new Wallet(ravi); repo.save(wr);
        TransferService svc = new TransferService(repo);
        TransferResult ok = svc.transfer(asha, ravi, Money.parse("250"));
        assert ok instanceof Done d && d.fromBalance().equals(Money.ofRupees(750)) && d.toBalance().equals(Money.ofRupees(250));
        TransferResult tooMuch = svc.transfer(asha, ravi, Money.ofRupees(5000));
        assert tooMuch instanceof Rejected r && r.reason() == Reason.INSUFFICIENT_FUNDS;
        assert wa.balance().equals(Money.ofRupees(750)) : "a rejected transfer changes nothing";
        assert svc.transfer(asha, asha, Money.ofRupees(1)) instanceof Rejected r2 && r2.reason() == Reason.SAME_ACCOUNT;
        expect(NullPointerException.class, () -> svc.transfer(asha, null, Money.ofRupees(1)), "to");
        expect(IllegalStateException.class, () -> svc.transferOrThrow(asha, ravi, Money.ofRupees(5000)), "INSUFFICIENT_FUNDS");
        wr.freeze();
        assert svc.transfer(ravi, asha, Money.ofRupees(1)) instanceof Rejected r3 && r3.reason() == Reason.ACCOUNT_FROZEN;
        System.out.println("transfer: 250 Done; 5000 Rejected(INSUFFICIENT_FUNDS); same account and frozen Rejected; null 'to' throws");

        // 4. the edge: raw text -> types -> HTTP codes; exception translation keeps the cause
        Api api = new Api(svc);
        assert api.post("AC-0001", "AC-0002", "100").status() == 200;
        assert api.post("AC-0001", "AC-0002", "99999").status() == 422;
        assert api.post("AC-0001", "AC-0001", "1").status() == 409;
        assert api.post("AC-0001", "AC-0002", "ten").status() == 400;
        assert api.post("bob", "AC-0002", "1").status() == 400;
        assert api.post("AC-0001", "AC-0009", "1").status() == 404;
        table.down = true;
        Response down = api.post("AC-0001", "AC-0002", "1");
        assert down.status() == 503 && down.body().equals("try again later") : "no SQL detail leaks to the user";
        assert api.log.get(0).contains("java.sql.SQLException: connection refused") : "the cause is logged";
        try {
            repo.find(asha);
            throw new AssertionError("expected WalletUnavailableException");
        } catch (WalletUnavailableException e) {
            assert e.getCause() instanceof SQLException s && "08001".equals(s.getSQLState()) : "the original error travels as the cause";
        }
        System.out.println("api: 200, 422, 409, 400, 400, 404, 503 (SQLException kept as the cause in the log)");

        // 5. swallowing: the caller is told it worked although the store is down
        assert swallowing(svc, asha, ravi, Money.ofRupees(1)) : "returns true";
        table.down = false;
        assert repo.find(asha).orElseThrow().balance().equals(Money.ofRupees(650)) : "but no money moved in that call";
        System.out.println("swallowed exception: reported success, balance unchanged at " + repo.find(asha).orElseThrow().balance());
        System.out.println("WalletContracts: OK");
    }
}
