import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.atomic.LongAdder;

/* Page 11 · Concurrency in LLD: optimistic versioning, pessimistic locking and immutable snapshots.
   - Wallet (optimistic, in memory): the state is an immutable record (balance, version)
     inside an AtomicReference. A withdrawal reads it, checks the balance, builds the next
     record and swaps it in with compareAndSet. If another thread swapped first, it re-reads
     and tries again. 8 threads try 2,000 withdrawals of 1 from 1,000: exactly 1,000 succeed.
   - VersionedTable: the database form, UPDATE ... SET balance = ?, version = version + 1
     WHERE id = ? AND version = ?. Two requests read version 0; the first update matches one
     row, the second matches none and must re-read. That is what JPA's @Version does.
   - LockedWallet (pessimistic): synchronized; nobody retries, others wait.
   - PriceList: an immutable snapshot published through a volatile field. A writer builds a
     whole new list and swaps the reference; readers never see half an update. */
public class OptimisticWallet {

    record Account(long balance, long version) {}

    static final class Wallet {
        private final AtomicReference<Account> state;
        final LongAdder retries = new LongAdder();
        Wallet(long balance) { state = new AtomicReference<>(new Account(balance, 0)); }
        boolean withdraw(long amount) {
            while (true) {
                Account seen = state.get();                                   // read
                if (seen.balance() < amount) return false;                    // check
                Account next = new Account(seen.balance() - amount, seen.version() + 1);
                if (state.compareAndSet(seen, next)) return true;              // write if unchanged
                retries.increment();                                           // lost: read again
            }
        }
        Account get() { return state.get(); }
    }

    static final class LockedWallet {
        private long balance;                                                  // guarded by this
        LockedWallet(long balance) { this.balance = balance; }
        synchronized boolean withdraw(long amount) {
            if (balance < amount) return false;
            balance -= amount;
            return true;
        }
        synchronized long balance() { return balance; }
    }

    /* a stand-in for a table with a version column */
    static final class VersionedTable {
        private final Map<String, Account> rows = new HashMap<>();
        synchronized Account select(String id) { return rows.get(id); }
        synchronized void insert(String id, long balance) { rows.put(id, new Account(balance, 0)); }
        /* UPDATE wallets SET balance = ?, version = version + 1 WHERE id = ? AND version = ?  -> rows changed */
        synchronized int update(String id, long newBalance, long expectedVersion) {
            Account a = rows.get(id);
            if (a == null || a.version() != expectedVersion) return 0;
            rows.put(id, new Account(newBalance, a.version() + 1));
            return 1;
        }
    }

    /* an immutable snapshot: built whole, then published in one reference write */
    record PriceList(long version, Map<String, Long> prices) {
        PriceList { prices = Map.copyOf(prices); }                            // nobody can change it later
    }
    static final class PriceBoard {
        private volatile PriceList current = new PriceList(0, Map.of("car", 0L, "bike", 0L));
        PriceList read() { return current; }                                  // no lock: the object never changes
        void publish(long version) {
            current = new PriceList(version, Map.of("car", version * 40, "bike", version * 10));
        }
    }

    static void inThreads(int n, Runnable body) throws InterruptedException {
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            Thread t = new Thread(() -> { try { go.await(); } catch (InterruptedException e) { return; } body.run(); });
            ts.add(t); t.start();
        }
        go.countDown();
        for (Thread t : ts) t.join();
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. optimistic in memory: 8 threads x 250 withdrawals of 1 from a balance of 1,000
        Wallet w = new Wallet(1_000);
        AtomicInteger ok = new AtomicInteger(), no = new AtomicInteger();
        inThreads(8, () -> { for (int i = 0; i < 250; i++) { if (w.withdraw(1)) ok.incrementAndGet(); else no.incrementAndGet(); } });
        assert ok.get() == 1_000 && no.get() == 1_000 : "exactly the money that was there";
        assert w.get().balance() == 0 && w.get().version() == 1_000 : "one version per successful write";

        // 2. pessimistic: the same load, same answer, but threads wait instead of retrying
        LockedWallet lw = new LockedWallet(1_000);
        AtomicInteger ok2 = new AtomicInteger();
        inThreads(8, () -> { for (int i = 0; i < 250; i++) if (lw.withdraw(1)) ok2.incrementAndGet(); });
        assert ok2.get() == 1_000 && lw.balance() == 0;

        // 3. the database form, step by step: two requests read version 0
        VersionedTable t = new VersionedTable();
        t.insert("W-1", 500);
        Account ravi = t.select("W-1"), meera = t.select("W-1");
        assert t.update("W-1", ravi.balance() - 300, ravi.version()) == 1 : "first write wins: version 0 -> 1";
        assert t.update("W-1", meera.balance() - 300, meera.version()) == 0 : "second write matches 0 rows";
        Account again = t.select("W-1");                                       // re-read: 200 left, version 1
        assert again.balance() == 200 && again.version() == 1;
        assert again.balance() < 300 : "after re-reading, Meera's withdrawal of 300 is refused, not overdrawn";

        // 4. immutable snapshots: readers always see a matching set of prices
        PriceBoard board = new PriceBoard();
        AtomicBoolean stop = new AtomicBoolean(), torn = new AtomicBoolean();
        LongAdder reads = new LongAdder();
        Thread writer = new Thread(() -> { for (long v = 1; v <= 20_000; v++) board.publish(v); stop.set(true); });
        List<Thread> readers = new ArrayList<>();
        for (int r = 0; r < 4; r++) {
            Thread rd = new Thread(() -> {
                while (!stop.get()) {
                    PriceList p = board.read();                                // one read of one reference
                    if (p.prices().get("car") != p.version() * 40 || p.prices().get("bike") != p.version() * 10) torn.set(true);
                    reads.increment();
                }
            });
            readers.add(rd); rd.start();
        }
        writer.start(); writer.join();
        for (Thread rd : readers) rd.join();
        assert !torn.get() : "no reader saw a car price from one version and a bike price from another";
        boolean frozen = false;
        try { board.read().prices().put("car", 1L); } catch (UnsupportedOperationException e) { frozen = true; }
        assert frozen : "a published snapshot cannot be changed";

        System.out.println("optimistic wallet: 1000 of 2000 withdrawals succeed, balance 0, version 1000, "
                + w.retries.sum() + " retries (changes from run to run)");
        System.out.println("locked wallet: 1000 succeed, balance 0, no retries");
        System.out.println("version column: second UPDATE matched 0 rows; re-read shows 200 at version 1");
        System.out.println("snapshots: 20000 publishes, " + (reads.sum() > 0 ? "readers" : "no reads") + " never saw a mixed price list");
        System.out.println("OptimisticWallet: OK");
    }
}
