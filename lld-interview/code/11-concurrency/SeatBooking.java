import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.locks.ReentrantLock;

/* Page 11 · Concurrency in LLD: the double-booking race and four fixes.
   book(seat, user) is check-then-act: "is the seat free?" then "give it to me".
   UnsafeBooking leaves a gap between the two, and two users can both pass the check.
   The test does not hope for a bad timing: a CyclicBarrier placed in the gap makes both
   threads finish the check before either acts, so the unsafe version double-books every time.
   The four fixes make check-and-act one step:
   - SyncBooking:      synchronized method, one lock for the whole service;
   - PerSeatLockBooking: one ReentrantLock per seat, made on demand with computeIfAbsent;
   - CasBooking:       one AtomicReference per seat, compareAndSet(null, user);
   - MapBooking:       ConcurrentHashMap.putIfAbsent, atomic per key.
   Each safe version is run 300 rounds with 8 real threads racing for one seat (and a
   sleep inside the gap, to make the window wide); every round must sell exactly one ticket. */
public class SeatBooking {

    record Ticket(String seat, String user) {}

    interface Booking {
        boolean book(String seat, String user);
        List<Ticket> tickets();
    }

    /* BAD: the check and the act are two steps; another thread can run in between */
    static final class UnsafeBooking implements Booking {
        final Map<String, String> owner = new ConcurrentHashMap<>();
        final List<Ticket> tickets = Collections.synchronizedList(new ArrayList<>());
        final Runnable gap;                                   // test hook: runs between check and act
        UnsafeBooking(Runnable gap) { this.gap = gap; }
        public boolean book(String seat, String user) {
            if (owner.get(seat) == null) {                    // check
                gap.run();
                owner.put(seat, user);                        // act: overwrites a rival
                tickets.add(new Ticket(seat, user));
                return true;
            }
            return false;
        }
        public List<Ticket> tickets() { return tickets; }
    }

    /* FIX 1: synchronized. One lock for the whole service: simple, but bookings for
       different seats also wait for each other. */
    static final class SyncBooking implements Booking {
        private final Map<String, String> owner = new HashMap<>();   // guarded by this
        private final List<Ticket> tickets = new ArrayList<>();      // guarded by this
        final Runnable gap;
        SyncBooking(Runnable gap) { this.gap = gap; }
        public synchronized boolean book(String seat, String user) {
            if (owner.get(seat) == null) {
                gap.run();
                owner.put(seat, user);
                tickets.add(new Ticket(seat, user));
                return true;
            }
            return false;
        }
        public synchronized List<Ticket> tickets() { return List.copyOf(tickets); }
    }

    /* FIX 2: a lock per seat. Two users who want A5 queue up; A5 and A6 go in parallel. */
    static final class PerSeatLockBooking implements Booking {
        private final Map<String, ReentrantLock> locks = new ConcurrentHashMap<>();
        private final Map<String, String> owner = new ConcurrentHashMap<>();
        private final List<Ticket> tickets = Collections.synchronizedList(new ArrayList<>());
        final Runnable gap;
        PerSeatLockBooking(Runnable gap) { this.gap = gap; }
        public boolean book(String seat, String user) {
            ReentrantLock lock = locks.computeIfAbsent(seat, s -> new ReentrantLock());
            lock.lock();
            try {
                if (owner.get(seat) == null) {
                    gap.run();
                    owner.put(seat, user);
                    tickets.add(new Ticket(seat, user));
                    return true;
                }
                return false;
            } finally {
                lock.unlock();                                // always, even if the body throws
            }
        }
        public List<Ticket> tickets() { return tickets; }
    }

    /* FIX 3: compare-and-set. "Set the owner to me only if it is still null", in one step. */
    static final class CasBooking implements Booking {
        private final Map<String, AtomicReference<String>> owner = new ConcurrentHashMap<>();
        private final List<Ticket> tickets = Collections.synchronizedList(new ArrayList<>());
        public boolean book(String seat, String user) {
            AtomicReference<String> o = owner.computeIfAbsent(seat, s -> new AtomicReference<>());
            if (o.compareAndSet(null, user)) {
                tickets.add(new Ticket(seat, user));
                return true;
            }
            return false;
        }
        public List<Ticket> tickets() { return tickets; }
    }

    /* FIX 4: the map does the check-and-act. putIfAbsent returns null only to the first caller. */
    static final class MapBooking implements Booking {
        private final ConcurrentHashMap<String, String> owner = new ConcurrentHashMap<>();
        private final List<Ticket> tickets = Collections.synchronizedList(new ArrayList<>());
        public boolean book(String seat, String user) {
            if (owner.putIfAbsent(seat, user) == null) {
                tickets.add(new Ticket(seat, user));
                return true;
            }
            return false;
        }
        public List<Ticket> tickets() { return tickets; }
    }

    static long countFor(Booking b, String seat) {
        return b.tickets().stream().filter(t -> t.seat().equals(seat)).count();
    }

    /* start n threads at the same instant, all booking the same seat; return how many were told "yes" */
    static int race(Booking b, String seat, int n) throws InterruptedException {
        CountDownLatch go = new CountDownLatch(1);
        int[] yes = new int[1];
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            String user = "u" + i;
            Thread t = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                if (b.book(seat, user)) synchronized (yes) { yes[0]++; }
            });
            ts.add(t); t.start();
        }
        go.countDown();
        for (Thread t : ts) t.join();
        return yes[0];
    }

    /* book A5 and A6 at the same moment; the gap reports whether both bookings were inside it together */
    static String inParallel(java.util.function.Function<Runnable, Booking> make) throws InterruptedException {
        CyclicBarrier meet = new CyclicBarrier(2);
        boolean[] met = new boolean[2];
        int[] i = new int[1];
        Booking b = make.apply(() -> {
            int me; synchronized (i) { me = i[0]++; }
            try { meet.await(1, java.util.concurrent.TimeUnit.SECONDS); met[me] = true; }
            catch (Exception e) { /* timed out or broken: the other booking was not inside */ }
        });
        Thread a = new Thread(() -> b.book("A5", "ravi")), c = new Thread(() -> b.book("A6", "meera"));
        a.start(); c.start(); a.join(); c.join();
        assert countFor(b, "A5") == 1 && countFor(b, "A6") == 1 : "both seats were sold once";
        return met[0] && met[1] ? "both inside at once" : "one at a time";
    }

    static void sleepQuietly(long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. the race, forced: both threads pass the check, then both act
        CyclicBarrier bothChecked = new CyclicBarrier(2);
        UnsafeBooking unsafe = new UnsafeBooking(() -> {
            try { bothChecked.await(); } catch (Exception e) { throw new IllegalStateException(e); }
        });
        Thread ravi = new Thread(() -> unsafe.book("A5", "ravi"));
        Thread meera = new Thread(() -> unsafe.book("A5", "meera"));
        ravi.start(); meera.start(); ravi.join(); meera.join();
        assert countFor(unsafe, "A5") == 2 : "both passed the check, so A5 was sold twice";
        assert unsafe.owner.size() == 1 : "the map shows one owner: the second put overwrote the first";

        // 2. one thread at a time, the unsafe version is fine: this is why a single-threaded test passes
        UnsafeBooking quiet = new UnsafeBooking(() -> { });
        assert quiet.book("A5", "ravi") && !quiet.book("A5", "meera") && countFor(quiet, "A5") == 1;

        // 3. every fix, 300 rounds of 8 threads; the locked ones sleep in the gap to widen it
        Runnable slowGap = () -> sleepQuietly(1);
        int rounds = 300;
        for (String name : List.of("synchronized", "per-seat lock", "compareAndSet", "putIfAbsent")) {
            for (int r = 0; r < rounds; r++) {
                Booking b = switch (name) {
                    case "synchronized" -> new SyncBooking(r % 10 == 0 ? slowGap : () -> { });
                    case "per-seat lock" -> new PerSeatLockBooking(r % 10 == 0 ? slowGap : () -> { });
                    case "compareAndSet" -> new CasBooking();
                    default -> new MapBooking();
                };
                int yes = race(b, "A5", 8);
                assert yes == 1 : name + ": exactly one user is told yes";
                assert countFor(b, "A5") == 1 : name + ": exactly one ticket for A5";
            }
        }

        // 4. per-seat locks do not make different seats wait for each other.
        //    Inside the gap each booking waits (up to 1 s) for the other booking to be inside too.
        //    Under per-seat locks both get in; under one global lock the second is stuck outside.
        String perSeat = inParallel(g -> new PerSeatLockBooking(g));
        String global = inParallel(g -> new SyncBooking(g));
        assert perSeat.equals("both inside at once") : "A5 and A6 ran in parallel under per-seat locks";
        assert global.equals("one at a time") : "under one global lock A6 waited for A5";

        System.out.println("forced interleaving: unsafe check-then-act sold A5 twice; one thread at a time it never does");
        System.out.println("8 threads x " + rounds + " rounds: synchronized, per-seat lock, compareAndSet, putIfAbsent each sold A5 once");
        System.out.println("A5 and A6 at once: per-seat locks -> " + perSeat + "; one global lock -> " + global);
        System.out.println("SeatBooking: OK");
    }
}
