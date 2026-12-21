import java.lang.management.ManagementFactory;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.locks.ReentrantLock;

/* Page 11 · Concurrency in LLD: a money transfer that needs two locks, and deadlock.
   transfer(from, to) must lock both accounts, so the balance check and both writes happen
   as one step. If one thread moves A -> B and another B -> A, each can take its first lock
   and wait for ever for the other's: a deadlock.
   - transferNaive locks "from" then "to". The test forces the bad timing with a barrier
     between the two locks, then asks the JVM's ThreadMXBean, which reports both threads as
     deadlocked. The threads are daemon threads, so the stuck pair does not stop the JVM.
   - transfer locks the account with the smaller id first. Everybody takes locks in the
     same order, so no cycle of waiting can form. 8 threads x 5,000 random transfers finish
     within a timeout, no balance goes negative, and the total is unchanged.
   - transferTry uses tryLock with a timeout: on failure it lets go of what it holds, waits
     a short random time and tries again. The forced bad timing now ends in both transfers. */
public class BankTransfer {

    static final class Account {
        final int id;
        private long balance;                                      // guarded by lock
        final ReentrantLock lock = new ReentrantLock();
        Account(int id, long balance) { this.id = id; this.balance = balance; }
        long balance() { lock.lock(); try { return balance; } finally { lock.unlock(); } }
    }

    /* BAD: lock order depends on the call, so A->B and B->A take the locks in opposite orders */
    static boolean transferNaive(Account from, Account to, long amount, Runnable between) {
        from.lock.lock();
        try {
            between.run();
            to.lock.lock();
            try { return move(from, to, amount); } finally { to.lock.unlock(); }
        } finally { from.lock.unlock(); }
    }

    /* GOOD: always lock the smaller id first */
    static boolean transfer(Account from, Account to, long amount) {
        if (from == to) throw new IllegalArgumentException("same account");
        Account first = from.id < to.id ? from : to;
        Account second = first == from ? to : from;
        first.lock.lock();
        try {
            second.lock.lock();
            try { return move(from, to, amount); } finally { second.lock.unlock(); }
        } finally { first.lock.unlock(); }
    }

    /* ALSO GOOD: never wait for ever. Give up both locks, back off, retry. */
    static boolean transferTry(Account from, Account to, long amount, Runnable between, Random rnd)
            throws InterruptedException {
        while (true) {
            if (from.lock.tryLock(50, TimeUnit.MILLISECONDS)) {
                try {
                    between.run();
                    if (to.lock.tryLock(50, TimeUnit.MILLISECONDS)) {
                        try { return move(from, to, amount); } finally { to.lock.unlock(); }
                    }
                } finally { from.lock.unlock(); }
            }
            Thread.sleep(1 + rnd.nextInt(20));                       // random back-off, so the two do not retry in step
        }
    }

    /* called with both locks held: the check and both writes are one step */
    private static boolean move(Account from, Account to, long amount) {
        if (amount <= 0 || from.balance < amount) return false;
        from.balance -= amount;
        to.balance += amount;
        return true;
    }

    /* a hook that waits at the barrier the first time only, so a retry does not wait again */
    static Runnable await(CyclicBarrier b) {
        boolean[] used = new boolean[1];
        return () -> {
            if (used[0]) return;
            used[0] = true;
            try { b.await(); } catch (Exception e) { throw new IllegalStateException(e); }
        };
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. naive locking, forced timing: T1 holds A and wants B, T2 holds B and wants A
        Account a = new Account(1, 10_000), b = new Account(2, 10_000);
        CyclicBarrier bothHoldOne = new CyclicBarrier(2);
        Thread t1 = new Thread(() -> transferNaive(a, b, 100, await(bothHoldOne)), "T1 A->B");
        Thread t2 = new Thread(() -> transferNaive(b, a, 200, await(bothHoldOne)), "T2 B->A");
        t1.setDaemon(true); t2.setDaemon(true);
        t1.start(); t2.start();
        t1.join(500); t2.join(500);
        assert t1.isAlive() && t2.isAlive() : "neither transfer can finish";
        long[] stuck = ManagementFactory.getThreadMXBean().findDeadlockedThreads();
        assert stuck != null && stuck.length == 2 : "the JVM reports a deadlock between the two threads";

        // 2. lock ordering: 8 threads, 5 accounts, 5,000 random transfers each
        List<Account> accts = new ArrayList<>();
        for (int i = 0; i < 5; i++) accts.add(new Account(10 + i, 1_000));
        AtomicInteger done = new AtomicInteger(), refused = new AtomicInteger();
        List<Thread> ts = new ArrayList<>();
        for (int w = 0; w < 8; w++) {
            Random rnd = new Random(w);
            Thread t = new Thread(() -> {
                for (int n = 0; n < 5_000; n++) {
                    Account x = accts.get(rnd.nextInt(5)), y = accts.get(rnd.nextInt(5));
                    if (x == y) continue;
                    if (transfer(x, y, 1 + rnd.nextInt(300))) done.incrementAndGet(); else refused.incrementAndGet();
                }
            });
            t.setDaemon(true); ts.add(t); t.start();
        }
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        for (Thread t : ts) t.join(Math.max(1, (deadline - System.nanoTime()) / 1_000_000));
        for (Thread t : ts) assert !t.isAlive() : "all transfers finished within 5 s: no deadlock";
        long total = accts.stream().mapToLong(Account::balance).sum();
        assert total == 5_000 : "money is neither made nor lost: " + total;
        assert accts.stream().allMatch(x -> x.balance() >= 0) : "no balance below zero";

        // 3. tryLock with back-off: the same forced timing as step 1, but both transfers complete
        Account c = new Account(3, 10_000), d = new Account(4, 10_000);
        CyclicBarrier meet = new CyclicBarrier(2);
        boolean[] ok = new boolean[2];
        Thread u1 = new Thread(() -> { try { ok[0] = transferTry(c, d, 100, await(meet), new Random(1)); } catch (InterruptedException e) { } });
        Thread u2 = new Thread(() -> { try { ok[1] = transferTry(d, c, 200, await(meet), new Random(2)); } catch (InterruptedException e) { } });
        u1.setDaemon(true); u2.setDaemon(true);
        u1.start(); u2.start(); u1.join(5_000); u2.join(5_000);
        assert !u1.isAlive() && !u2.isAlive() && ok[0] && ok[1] : "both tryLock transfers finished";
        assert c.balance() == 10_100 && d.balance() == 9_900 : "A gets 200 - 100, B the opposite";

        System.out.println("naive A->B and B->A: deadlock reported for " + stuck.length + " threads");
        System.out.println("lock by id: 8 threads, " + done.get() + " transfers, " + refused.get() + " refused (low balance), total still 5000");
        System.out.println("tryLock + back-off: both transfers done, balances 10100 / 9900");
        System.out.println("BankTransfer: OK");
    }
}
