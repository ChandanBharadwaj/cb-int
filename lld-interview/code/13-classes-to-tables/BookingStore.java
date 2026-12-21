import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.atomic.AtomicInteger;

/* Page 13 · From classes to tables, APIs and services: the storage side.
   There is no database driver in this repository, so Db below is a small in-memory stand-in
   for the PostgreSQL tables on the page. It enforces the same rules the DDL does, all or
   nothing per call, the way one statement or transaction does:
     bookings      PRIMARY KEY id, FOREIGN KEY customer_id, CHECK status IN (...),
                   UNIQUE idempotency_key, version column
     booking_seats UNIQUE (show_id, seat_no) WHERE active   (one_active_booking_per_seat)
   What it shows:
   1. Mapping: a Booking aggregate (entity + Money value object + enum + seat lines) becomes
      one bookings row and n booking_seats rows, and comes back equal. Status is stored by name.
   2. Constraints: an unknown status, an unknown customer or a reused idempotency key is refused.
   3. Optimistic locking: two users load version 0; the first save makes version 1; the second
      UPDATE ... WHERE id = ? AND version = 0 changes 0 rows, which becomes a conflict. A retry
      re-loads, re-checks the rule, and saves version 2.
   4. The last line of defence: 40 threads all check "is F9 free?" before any of them inserts
      (a barrier forces the worst timing). Without the unique index all 40 bookings are saved;
      with it, exactly one is, and 39 get "seat taken". */
public class BookingStore {

    enum Status { HELD, CONFIRMED, CANCELLED }

    /* value object: becomes two columns of its owner, total_amount and total_currency */
    record Money(long paise, String currency) {
        Money {
            if (paise < 0) throw new IllegalArgumentException("money cannot be negative");
            Objects.requireNonNull(currency, "currency");
            if (!currency.matches("[A-Z]{3}")) throw new IllegalArgumentException("currency like INR");
        }
        Money plus(Money o) {
            if (!currency.equals(o.currency)) throw new IllegalArgumentException("mixed currencies");
            return new Money(paise + o.paise, currency);
        }
    }

    /* association class Booking-Seat: a line with its own data (the price paid for that seat) */
    record BookingSeat(String seatNo, Money price) {}

    /* aggregate root: other aggregates (Customer, Show) are referenced by id only */
    static final class Booking {
        final UUID id; final UUID customerId; final long showId;
        final List<BookingSeat> seats;
        Status status; int version; final String idempotencyKey;

        Booking(UUID id, UUID customerId, long showId, List<BookingSeat> seats, Status status,
                int version, String idempotencyKey) {
            if (seats.isEmpty()) throw new IllegalArgumentException("a booking needs a seat");
            this.id = id; this.customerId = customerId; this.showId = showId;
            this.seats = List.copyOf(seats); this.status = status; this.version = version;
            this.idempotencyKey = idempotencyKey;
        }
        Money total() {
            Money t = new Money(0, seats.get(0).price().currency());
            for (BookingSeat s : seats) t = t.plus(s.price());
            return t;
        }
        void confirm() {
            if (status != Status.HELD) throw new IllegalStateException("only a HELD booking can be confirmed, not " + status);
            status = Status.CONFIRMED;
        }
        void cancel() {
            if (status == Status.CANCELLED) throw new IllegalStateException("already cancelled");
            status = Status.CANCELLED;
        }
        boolean active() { return status != Status.CANCELLED; }
    }

    /* the rows, exactly as the tables hold them */
    record BookingRow(String id, String customerId, long showId, String status,
                      long totalPaise, String totalCurrency, String idempotencyKey, int version) {}
    record SeatRow(String bookingId, long showId, String seatNo, long pricePaise, boolean active) {}

    static final class ConstraintViolation extends RuntimeException {
        final String constraint;
        ConstraintViolation(String constraint, String detail) { super(constraint + ": " + detail); this.constraint = constraint; }
    }
    static final class OptimisticConflict extends RuntimeException {
        OptimisticConflict(String id, int v) { super("booking " + id + " is no longer at version " + v); }
    }

    /* the tables; every public method is one all-or-nothing step, like one transaction */
    static final class Db {
        final boolean uniqueSeatIndex;
        final java.util.Set<String> customers = new java.util.HashSet<>();
        final Map<String, BookingRow> bookings = new HashMap<>();
        final List<SeatRow> seats = new ArrayList<>();
        Db(boolean uniqueSeatIndex) { this.uniqueSeatIndex = uniqueSeatIndex; }

        synchronized void insert(BookingRow b, List<SeatRow> lines) {
            if (bookings.containsKey(b.id())) throw new ConstraintViolation("bookings_pkey", b.id());
            if (!customers.contains(b.customerId())) throw new ConstraintViolation("bookings_customer_id_fkey", b.customerId());
            checkStatus(b.status());
            for (BookingRow o : bookings.values())
                if (b.idempotencyKey() != null && b.idempotencyKey().equals(o.idempotencyKey()))
                    throw new ConstraintViolation("bookings_idempotency_key_key", b.idempotencyKey());
            if (uniqueSeatIndex) for (SeatRow n : lines) checkSeatFree(n);
            bookings.put(b.id(), b);                         // all checks passed: write everything
            seats.addAll(lines);
        }
        /* UPDATE bookings SET status = ?, version = version + 1 WHERE id = ? AND version = ?
           plus UPDATE booking_seats SET active = ? WHERE booking_id = ?, in one transaction */
        synchronized int update(String id, int expectedVersion, String status, boolean active) {
            BookingRow b = bookings.get(id);
            if (b == null || b.version() != expectedVersion) return 0;   // 0 rows: someone else won
            checkStatus(status);
            bookings.put(id, new BookingRow(b.id(), b.customerId(), b.showId(), status, b.totalPaise(),
                    b.totalCurrency(), b.idempotencyKey(), b.version() + 1));
            for (int i = 0; i < seats.size(); i++) {
                SeatRow s = seats.get(i);
                if (s.bookingId().equals(id))
                    seats.set(i, new SeatRow(s.bookingId(), s.showId(), s.seatNo(), s.pricePaise(), active));
            }
            return 1;
        }
        synchronized BookingRow find(String id) { return bookings.get(id); }
        synchronized BookingRow findByKey(String key) {
            for (BookingRow b : bookings.values()) if (key.equals(b.idempotencyKey())) return b;
            return null;
        }
        synchronized List<SeatRow> seatsOf(String bookingId) {
            List<SeatRow> out = new ArrayList<>();
            for (SeatRow s : seats) if (s.bookingId().equals(bookingId)) out.add(s);
            return out;
        }
        synchronized boolean seatTaken(long showId, String seatNo) {
            for (SeatRow s : seats) if (s.active() && s.showId() == showId && s.seatNo().equals(seatNo)) return true;
            return false;
        }
        synchronized long activeRowsFor(long showId, String seatNo) {
            return seats.stream().filter(s -> s.active() && s.showId() == showId && s.seatNo().equals(seatNo)).count();
        }
        private void checkStatus(String s) {
            if (!s.equals("HELD") && !s.equals("CONFIRMED") && !s.equals("CANCELLED"))
                throw new ConstraintViolation("bookings_status_check", s);
        }
        private void checkSeatFree(SeatRow n) {
            if (n.active() && seatTaken(n.showId(), n.seatNo()))
                throw new ConstraintViolation("one_active_booking_per_seat", n.showId() + "/" + n.seatNo());
        }
    }

    /* the repository for the aggregate root: rows in, Booking out, and back */
    static final class BookingRepository {
        final Db db;
        BookingRepository(Db db) { this.db = db; }

        Booking findById(UUID id) {
            BookingRow r = db.find(id.toString());
            if (r == null) return null;
            List<BookingSeat> lines = new ArrayList<>();
            for (SeatRow s : db.seatsOf(r.id())) lines.add(new BookingSeat(s.seatNo(), new Money(s.pricePaise(), r.totalCurrency())));
            return new Booking(UUID.fromString(r.id()), UUID.fromString(r.customerId()), r.showId(), lines,
                    Status.valueOf(r.status()), r.version(), r.idempotencyKey());   // by name, never by ordinal
        }
        void insert(Booking b) {
            Money t = b.total();
            List<SeatRow> lines = new ArrayList<>();
            for (BookingSeat s : b.seats) lines.add(new SeatRow(b.id.toString(), b.showId, s.seatNo(), s.price().paise(), b.active()));
            db.insert(new BookingRow(b.id.toString(), b.customerId.toString(), b.showId, b.status.name(),
                    t.paise(), t.currency(), b.idempotencyKey, 0), lines);
        }
        /* what JPA does for a @Version field: the WHERE checks the version read at load time */
        void update(Booking b) {
            int rows = db.update(b.id.toString(), b.version, b.status.name(), b.active());
            if (rows == 0) throw new OptimisticConflict(b.id.toString(), b.version);
            b.version++;
        }
    }

    /* the application service: load, call the domain, save; retry the whole unit on a conflict */
    static final class BookingService {
        final BookingRepository repo;
        final AtomicInteger conflicts = new AtomicInteger();
        BookingService(BookingRepository repo) { this.repo = repo; }

        Booking cancel(UUID id) {
            for (int attempt = 1; ; attempt++) {
                Booking b = repo.findById(id);           // a fresh read on every attempt
                b.cancel();                              // the rule is checked again on fresh data
                try { repo.update(b); return b; }
                catch (OptimisticConflict e) { conflicts.incrementAndGet(); if (attempt == 3) throw e; }
            }
        }
    }

    static Booking newBooking(UUID customer, long show, String key, String... seatNos) {
        List<BookingSeat> lines = new ArrayList<>();
        for (String s : seatNos) lines.add(new BookingSeat(s, new Money(25000, "INR")));
        return new Booking(UUID.randomUUID(), customer, show, lines, Status.HELD, 0, key);
    }

    /* 40 threads book one seat. The check "is it free?" runs in every thread before any insert. */
    static int race(boolean uniqueIndex, int threads) throws Exception {
        Db db = new Db(uniqueIndex);
        UUID asha = UUID.randomUUID(); db.customers.add(asha.toString());
        BookingRepository repo = new BookingRepository(db);
        CyclicBarrier allChecked = new CyclicBarrier(threads);
        AtomicInteger saved = new AtomicInteger(), refused = new AtomicInteger();
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            ts.add(Thread.ofPlatform().start(() -> {
                try {
                    boolean free = !db.seatTaken(7, "F9");      // check ...
                    allChecked.await();                         // ... everyone has checked ...
                    if (!free) return;
                    repo.insert(newBooking(asha, 7, null, "F9"));   // ... then act
                    saved.incrementAndGet();
                } catch (ConstraintViolation e) {
                    assert e.constraint.equals("one_active_booking_per_seat");
                    refused.incrementAndGet();
                } catch (Exception e) { throw new RuntimeException(e); }
            }));
        }
        for (Thread t : ts) t.join();
        assert saved.get() + refused.get() == threads;
        assert db.activeRowsFor(7, "F9") == saved.get();
        return saved.get();
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        Db db = new Db(true);
        BookingRepository repo = new BookingRepository(db);
        UUID asha = UUID.randomUUID(), ravi = UUID.randomUUID();
        db.customers.add(asha.toString()); db.customers.add(ravi.toString());

        // 1. mapping: one aggregate, one bookings row, two booking_seats rows, and back
        Booking b = newBooking(asha, 7, "key-1", "F7", "F8");
        repo.insert(b);
        BookingRow row = db.find(b.id.toString());
        assert row.status().equals("HELD") && row.totalPaise() == 50000 && row.totalCurrency().equals("INR");
        assert db.seatsOf(b.id.toString()).size() == 2;
        Booking back = repo.findById(b.id);
        assert back.total().equals(new Money(50000, "INR")) && back.seats.equals(b.seats) && back.status == Status.HELD;
        System.out.println("mapping: Booking -> 1 bookings row + 2 booking_seats rows -> equal Booking; status stored as 'HELD'");

        // 2. constraints refuse what the domain should never send
        int refused = 0;
        try { db.update(b.id.toString(), 0, "SHIPPED", true); } catch (ConstraintViolation e) { refused++; assert e.constraint.equals("bookings_status_check"); }
        try { repo.insert(newBooking(UUID.randomUUID(), 7, null, "A1")); } catch (ConstraintViolation e) { refused++; assert e.constraint.equals("bookings_customer_id_fkey"); }
        try { repo.insert(newBooking(ravi, 7, "key-1", "A2")); } catch (ConstraintViolation e) { refused++; assert e.constraint.equals("bookings_idempotency_key_key"); }
        assert refused == 3 && db.find(b.id.toString()).version() == 0 && !db.seatTaken(7, "A2");
        System.out.println("constraints: status 'SHIPPED', unknown customer, reused idempotency key refused; nothing half-written");

        // 3. optimistic locking: two users load version 0
        Booking forAsha = repo.findById(b.id), forDesk = repo.findById(b.id);
        forAsha.confirm(); repo.update(forAsha);                 // version 0 -> 1
        assert db.find(b.id.toString()).version() == 1;
        forDesk.cancel();
        boolean conflict = false;
        try { repo.update(forDesk); } catch (OptimisticConflict e) { conflict = true; }
        assert conflict && db.find(b.id.toString()).status().equals("CONFIRMED");
        BookingService svc = new BookingService(repo);
        Booking cancelled = svc.cancel(b.id);                    // re-load at version 1, cancel, save version 2
        assert cancelled.status == Status.CANCELLED && db.find(b.id.toString()).version() == 2;
        assert !db.seatTaken(7, "F7");                           // the cancelled seats are free again
        System.out.println("optimistic: second UPDATE ... AND version = 0 changed 0 rows -> conflict; retry saved version 2");

        // 4. unique index: F7 can be booked again once the old line is inactive; twice it cannot
        Booking again = newBooking(ravi, 7, null, "F7");
        repo.insert(again);
        boolean taken = false;
        try { repo.insert(newBooking(asha, 7, null, "F7")); } catch (ConstraintViolation e) { taken = e.constraint.equals("one_active_booking_per_seat"); }
        assert taken && db.activeRowsFor(7, "F7") == 1;
        System.out.println("unique index: F7 re-booked after the cancel; a second active F7 refused");

        // 5. the race: check-then-act in 40 threads, with and without the index
        int without = race(false, 40), with = race(true, 40);
        assert without == 40 : "every thread saw F9 free, so every insert went through";
        assert with == 1;
        System.out.println("race, 40 threads: without the index " + without + " bookings of F9; with it " + with + " and 39 'seat taken'");
        System.out.println("BookingStore: OK");
    }
}
