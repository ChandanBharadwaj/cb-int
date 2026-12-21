import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Function;
import java.util.function.LongSupplier;
import java.util.function.Supplier;

/* Page 24 · Design a movie ticket booking system.
   One booking service in memory: theatres, screens and their physical seats, shows with a
   ShowSeat per seat, holds that expire, payment through a gateway, cancellation and refund.
   - Seat, Screen, Theatre, Movie   the catalogue: physical things that do not change per show
   - Show, ShowSeat                 one seat for one show: AVAILABLE -> HELD -> BOOKED, and back
   - Booking                        PENDING_PAYMENT -> CONFIRMED | EXPIRED | CANCELLED;
                                    CONFIRMED -> CANCELLED -> REFUNDED. A pending booking IS the
                                    hold: it carries expiresAt. A table of allowed moves refuses the rest.
   - Payment, PaymentGateway        the gateway answers SUCCEEDED, DECLINED or UNKNOWN (timed out);
                                    a late success arrives later as a callback (a webhook)
   - PricingStrategy                CategoryPricing by seat category, MorningDiscount by show time
   - BookingService                 the one entry point: findShows, seatMap, hold, pay,
                                    onPaymentSucceeded, release, cancel, expireDue
   Concurrency in the service: FIX 1, one ReentrantLock per show. Every change to a show's seats
   and bookings happens under it, so "are all these seats free? then hold them all" is one step,
   and a multi-seat hold is all-or-nothing. The gateway call happens OUTSIDE the lock.
   The other fixes, side by side, as SeatGuard implementations on bare seats:
   - ShowLockGuard        one lock for the whole show (what the service does)
   - OrderedSeatLocks     a lock per seat, taken in seat-id order so two holds cannot deadlock
   - OptimisticSeats      FIX 2: a version per seat, claimed with compare-and-set; undo on failure
   - UniqueIndexGuard     FIX 3: what a unique index on (show, seat) does in a database, simulated:
                          insert every row or roll every row back
   - UnsafeGuard          check, then set: the bug. Its double sales are printed, not asserted.
   Money is whole paise in a long. Time is seconds from an injected clock, so no test sleeps.
   main() runs the flows (browse, hold, pay, overlap refused, expiry, decline and retry, timeout
   and late payment, refund, cancel), the tables, and real-thread tests: 16 users racing for the
   same 40 seats through the whole service while a sweeper expires holds, and every guard under
   the same race. It asserts that no seat is ever sold twice, that a refused multi-seat hold
   leaves none of its seats held, and that the money kept equals the confirmed bookings. */
public class MovieBooking {

    /* ================= the catalogue: physical things ================= */
    enum SeatCategory { REGULAR, PREMIUM, RECLINER }

    /** A physical chair in a screen. The same object for every show on that screen. */
    record Seat(String id, char row, int number, SeatCategory category) {}

    record Screen(String id, String name, List<Seat> seats) {}

    record Theatre(String id, String name, String city, List<Screen> screens) {}

    record Movie(String id, String title, int minutes) {}

    /** Rows A to E, seats 1 to 8: A-C regular, D premium, E recliners. 40 seats. */
    static Screen screen40(String id, String name) {
        List<Seat> seats = new ArrayList<>();
        for (char r = 'A'; r <= 'E'; r++)
            for (int n = 1; n <= 8; n++)
                seats.add(new Seat("" + r + n, r, n, r <= 'C' ? SeatCategory.REGULAR : r == 'D' ? SeatCategory.PREMIUM : SeatCategory.RECLINER));
        return new Screen(id, name, List.copyOf(seats));
    }

    /* ================= one show ================= */
    enum SeatStatus { AVAILABLE, HELD, BOOKED }

    /** One seat for one show. Changed only while holding the show's lock. */
    static final class ShowSeat {
        final Seat seat;
        SeatStatus status = SeatStatus.AVAILABLE;
        String bookingId;                          // the booking that holds or bought it; null when available
        ShowSeat(Seat seat) { this.seat = seat; }
    }

    static final class Show {
        final String id;
        final Movie movie;
        final Theatre theatre;
        final Screen screen;
        final long startsAt;                       // seconds on the injected clock
        final Map<String, ShowSeat> seats = new TreeMap<>();
        final ReentrantLock lock = new ReentrantLock();   // FIX 1: one lock per show

        Show(String id, Movie movie, Theatre theatre, Screen screen, long startsAt) {
            this.id = id; this.movie = movie; this.theatre = theatre; this.screen = screen; this.startsAt = startsAt;
            for (Seat s : screen.seats()) seats.put(s.id(), new ShowSeat(s));
        }
    }

    static int hourOf(long seconds) { return (int) (seconds / 3600 % 24); }

    /* ================= pricing ================= */
    interface PricingStrategy { long price(Show show, Seat seat); }

    record CategoryPricing(Map<SeatCategory, Long> paise) implements PricingStrategy {
        public long price(Show show, Seat seat) { return paise.get(seat.category()); }
    }

    /** A decorator: shows that start before noon cost percentOff less. */
    record MorningDiscount(PricingStrategy inner, int percentOff) implements PricingStrategy {
        public long price(Show show, Seat seat) {
            long p = inner.price(show, seat);
            return hourOf(show.startsAt) < 12 ? p * (100 - percentOff) / 100 : p;
        }
    }

    /* ================= bookings ================= */
    enum BookingStatus { PENDING_PAYMENT, CONFIRMED, EXPIRED, CANCELLED, REFUNDED }

    static final Map<BookingStatus, Set<BookingStatus>> ALLOWED = new EnumMap<>(Map.of(
        BookingStatus.PENDING_PAYMENT, EnumSet.of(BookingStatus.CONFIRMED, BookingStatus.EXPIRED, BookingStatus.CANCELLED),
        BookingStatus.CONFIRMED, EnumSet.of(BookingStatus.CANCELLED),
        BookingStatus.CANCELLED, EnumSet.of(BookingStatus.REFUNDED),
        BookingStatus.EXPIRED, EnumSet.noneOf(BookingStatus.class),
        BookingStatus.REFUNDED, EnumSet.noneOf(BookingStatus.class)));

    /** A pending booking is the hold: it names its seats and when the hold ends. */
    static final class Booking {
        final String id, userId;
        final Show show;
        final List<String> seatIds;
        final long amount, expiresAt;
        BookingStatus status = BookingStatus.PENDING_PAYMENT;
        String paymentId;                          // the payment that confirmed it

        Booking(String id, String userId, Show show, List<String> seatIds, long amount, long expiresAt) {
            this.id = id; this.userId = userId; this.show = show; this.seatIds = seatIds; this.amount = amount; this.expiresAt = expiresAt;
        }
        void move(BookingStatus next) {
            if (!ALLOWED.get(status).contains(next)) throw new IllegalStateException(id + ": cannot go from " + status + " to " + next);
            status = next;
        }
        /** Still held at time now? At exactly expiresAt the hold has ended. */
        boolean live(long now) { return status == BookingStatus.PENDING_PAYMENT && now < expiresAt; }
    }

    /* ================= payments ================= */
    enum ChargeStatus { SUCCEEDED, DECLINED, UNKNOWN }   // UNKNOWN: the gateway did not answer in time

    record Charge(ChargeStatus status, String paymentId) {}

    interface PaymentGateway {
        /** The same idempotency key never charges twice: it returns the first charge again. */
        Charge charge(String idempotencyKey, long amount);
        void refund(String paymentId, long amount);
    }

    enum PaymentStatus { CAPTURED, REFUNDED }

    record Payment(String id, String bookingId, long amount, PaymentStatus status) {}

    /** A test double: decides each key's answer with a function; counts money in and out. */
    static final class FakeGateway implements PaymentGateway {
        final Function<String, ChargeStatus> decide;
        final Map<String, Charge> byKey = new ConcurrentHashMap<>();
        final Map<String, Long> amountOf = new ConcurrentHashMap<>();
        final Set<String> refunds = ConcurrentHashMap.newKeySet();
        final AtomicLong charged = new AtomicLong(), refunded = new AtomicLong();
        final AtomicInteger calls = new AtomicInteger(), ids = new AtomicInteger();

        FakeGateway(Function<String, ChargeStatus> decide) { this.decide = decide; }

        public Charge charge(String key, long amount) {
            calls.incrementAndGet();
            return byKey.compute(key, (k, old) -> {
                if (old != null) return old;               // a retry with the same key: the first charge, never a second
                ChargeStatus st = decide.apply(k);
                String pid = "P" + ids.incrementAndGet();
                if (st == ChargeStatus.SUCCEEDED) { charged.addAndGet(amount); amountOf.put(pid, amount); }
                if (st == ChargeStatus.UNKNOWN) amountOf.put(pid, amount);              // the bank has it; answer comes later
                return new Charge(st, pid);
            });
        }
        /** The bank finally answers a charge that timed out: the money is taken now. */
        Charge completeLate(String key) {
            return byKey.computeIfPresent(key, (k, old) -> {
                if (old.status() != ChargeStatus.UNKNOWN) return old;
                charged.addAndGet(amountOf.get(old.paymentId()));
                return new Charge(ChargeStatus.SUCCEEDED, old.paymentId());
            });
        }
        public void refund(String paymentId, long amount) {
            if (!refunds.add(paymentId)) throw new IllegalStateException("refund twice: " + paymentId);
            if (amountOf.get(paymentId) != amount) throw new IllegalStateException("refund amount differs: " + paymentId);
            refunded.addAndGet(amount);
        }
        long kept() { return charged.get() - refunded.get(); }
    }

    enum Outcome { CONFIRMED, DECLINED, PENDING, EXPIRED_REFUNDED, REFUSED }

    record PayResult(Outcome outcome, String message) {}

    static final class SeatsTakenException extends RuntimeException {
        final List<String> taken;
        SeatsTakenException(List<String> taken) { super("seats taken: " + taken); this.taken = taken; }
    }

    /* ================= the service ================= */
    static final class BookingService {
        static final long HOLD_SECONDS = 10 * 60;
        static final int MAX_SEATS = 10;

        final Map<String, Show> shows = new LinkedHashMap<>();
        final Map<String, Booking> bookings = new ConcurrentHashMap<>();
        final Map<String, CompletableFuture<PayResult>> byKey = new ConcurrentHashMap<>();       // idempotency keys
        final Map<String, CompletableFuture<PayResult>> byPayment = new ConcurrentHashMap<>();   // each payment settled once
        final List<Payment> payments = Collections.synchronizedList(new ArrayList<>());
        final PricingStrategy pricing;
        final PaymentGateway gateway;
        final LongSupplier clock;
        final AtomicInteger ids = new AtomicInteger();

        BookingService(PricingStrategy pricing, PaymentGateway gateway, LongSupplier clock) {
            this.pricing = pricing; this.gateway = gateway; this.clock = clock;
        }

        void addShow(Show s) { shows.put(s.id, s); }   // set-up, before any thread starts

        /* ---- browse ---- */
        List<Show> findShows(String city, String movieId) {
            return shows.values().stream()
                .filter(s -> s.theatre.city().equals(city) && s.movie.id().equals(movieId))
                .sorted((a, b) -> Long.compare(a.startsAt, b.startsAt)).toList();
        }

        Map<String, SeatStatus> seatMap(String showId) {
            Show sh = show(showId);
            sh.lock.lock();
            try {
                expireStale(sh, clock.getAsLong());        // lazy expiry: a stale hold reads as free
                Map<String, SeatStatus> out = new TreeMap<>();
                sh.seats.forEach((id, ss) -> out.put(id, ss.status));
                return out;
            } finally {
                sh.lock.unlock();
            }
        }

        long price(String showId, String seatId) { Show sh = show(showId); return pricing.price(sh, sh.seats.get(seatId).seat); }

        /* ---- hold: all seats or none ---- */
        Booking hold(String userId, String showId, List<String> seatIds) {
            Show sh = show(showId);
            if (seatIds.isEmpty() || seatIds.size() > MAX_SEATS) throw new IllegalArgumentException("pick 1 to " + MAX_SEATS + " seats");
            if (new HashSet<>(seatIds).size() != seatIds.size()) throw new IllegalArgumentException("a seat is listed twice");
            for (String id : seatIds) if (!sh.seats.containsKey(id)) throw new IllegalArgumentException("no seat " + id);
            sh.lock.lock();
            try {
                long now = clock.getAsLong();
                if (now >= sh.startsAt) throw new IllegalStateException("the show has started");
                expireStale(sh, now);
                List<String> taken = seatIds.stream().filter(id -> sh.seats.get(id).status != SeatStatus.AVAILABLE).sorted().toList();
                if (!taken.isEmpty()) throw new SeatsTakenException(taken);   // nothing has changed yet
                long amount = 0;
                for (String id : seatIds) amount += pricing.price(sh, sh.seats.get(id).seat);
                Booking b = new Booking("B" + ids.incrementAndGet(), userId, sh, List.copyOf(seatIds), amount, now + HOLD_SECONDS);
                for (String id : seatIds) { ShowSeat ss = sh.seats.get(id); ss.status = SeatStatus.HELD; ss.bookingId = b.id; }
                bookings.put(b.id, b);
                return b;
            } finally {
                sh.lock.unlock();
            }
        }

        /* ---- pay: the idempotency key makes a retried request return the first answer ---- */
        PayResult pay(String bookingId, String idempotencyKey) {
            PayResult r = once(byKey, idempotencyKey, () -> payOnce(bookingId, idempotencyKey));
            if (r.outcome() == Outcome.PENDING) byKey.remove(idempotencyKey);   // not final: a retry asks the bank again
            return r;
        }

        private PayResult payOnce(String bookingId, String key) {
            Booking b = booking(bookingId);
            Show sh = b.show;
            sh.lock.lock();
            try {
                expireIfDue(b, clock.getAsLong());
                if (b.status != BookingStatus.PENDING_PAYMENT) return new PayResult(Outcome.REFUSED, "booking " + b.id + " is " + b.status + ": nothing charged");
            } finally {
                sh.lock.unlock();
            }
            Charge c = gateway.charge(key, b.amount);     // a slow remote call: never under the show lock
            return switch (c.status()) {
                case DECLINED -> new PayResult(Outcome.DECLINED, "declined: seats stay held until the hold ends");
                case UNKNOWN -> new PayResult(Outcome.PENDING, "no answer from the bank yet");
                case SUCCEEDED -> settle(b, c.paymentId());
            };
        }

        /** The gateway's callback for a charge that timed out and later succeeded. */
        PayResult onPaymentSucceeded(String bookingId, String paymentId) { return settle(booking(bookingId), paymentId); }

        /** Money has arrived. Confirm if the hold is still live; otherwise give the money back. Once per payment. */
        private PayResult settle(Booking b, String paymentId) {
            return once(byPayment, paymentId, () -> {
                Show sh = b.show;
                sh.lock.lock();
                try {
                    expireIfDue(b, clock.getAsLong());
                    if (b.status == BookingStatus.PENDING_PAYMENT) {
                        for (String id : b.seatIds) sh.seats.get(id).status = SeatStatus.BOOKED;
                        b.paymentId = paymentId;
                        b.move(BookingStatus.CONFIRMED);
                        payments.add(new Payment(paymentId, b.id, b.amount, PaymentStatus.CAPTURED));
                        return new PayResult(Outcome.CONFIRMED, "confirmed " + b.seatIds);
                    }
                } finally {
                    sh.lock.unlock();
                }
                gateway.refund(paymentId, b.amount);        // the hold ended first: the seats may be someone else's
                payments.add(new Payment(paymentId, b.id, b.amount, PaymentStatus.REFUNDED));
                return new PayResult(Outcome.EXPIRED_REFUNDED, "booking " + b.id + " is " + b.status + ": " + rs(b.amount) + " refunded");
            });
        }

        /* ---- the customer lets the seats go before paying ---- */
        boolean release(String bookingId) {
            Booking b = booking(bookingId);
            b.show.lock.lock();
            try {
                expireIfDue(b, clock.getAsLong());
                if (b.status != BookingStatus.PENDING_PAYMENT) return false;
                free(b);
                b.move(BookingStatus.CANCELLED);
                return true;
            } finally {
                b.show.lock.unlock();
            }
        }

        /* ---- cancel a confirmed booking before the show: seats back on sale, money back ---- */
        void cancel(String bookingId) {
            Booking b = booking(bookingId);
            b.show.lock.lock();
            try {
                if (b.status != BookingStatus.CONFIRMED) throw new IllegalStateException(b.id + " is " + b.status + ": only a confirmed booking can be cancelled");
                if (clock.getAsLong() >= b.show.startsAt) throw new IllegalStateException("the show has started");
                free(b);
                b.move(BookingStatus.CANCELLED);
            } finally {
                b.show.lock.unlock();
            }
            gateway.refund(b.paymentId, b.amount);          // outside the lock
            b.show.lock.lock();
            try {
                b.move(BookingStatus.REFUNDED);
                payments.add(new Payment(b.paymentId, b.id, b.amount, PaymentStatus.REFUNDED));
            } finally {
                b.show.lock.unlock();
            }
        }

        /* ---- expiry: lazily on every read and write of a show, and by a sweeper ---- */
        int expireDue() {
            int n = 0;
            long now = clock.getAsLong();
            for (Show sh : shows.values()) {
                sh.lock.lock();
                try { n += expireStale(sh, now); } finally { sh.lock.unlock(); }
            }
            return n;
        }

        private int expireStale(Show sh, long now) {      // caller holds sh.lock
            Set<String> seen = new HashSet<>();
            int n = 0;
            for (ShowSeat ss : sh.seats.values())
                if (ss.status == SeatStatus.HELD && seen.add(ss.bookingId) && expireIfDue(bookings.get(ss.bookingId), now)) n++;
            return n;
        }

        private boolean expireIfDue(Booking b, long now) { // caller holds b.show.lock
            if (b.status != BookingStatus.PENDING_PAYMENT || now < b.expiresAt) return false;
            free(b);
            b.move(BookingStatus.EXPIRED);
            return true;
        }

        private void free(Booking b) {                     // caller holds b.show.lock
            for (String id : b.seatIds) {
                ShowSeat ss = b.show.seats.get(id);
                if (!b.id.equals(ss.bookingId)) throw new IllegalStateException(id + " is not held by " + b.id);
                ss.status = SeatStatus.AVAILABLE;
                ss.bookingId = null;
            }
        }

        /** Runs work once per key; a second caller with the same key waits for and returns the first answer. */
        private static PayResult once(Map<String, CompletableFuture<PayResult>> seen, String key, Supplier<PayResult> work) {
            CompletableFuture<PayResult> mine = new CompletableFuture<>();
            CompletableFuture<PayResult> first = seen.putIfAbsent(key, mine);
            if (first != null) return first.join();
            try {
                PayResult r = work.get();
                mine.complete(r);
                return r;
            } catch (RuntimeException e) {
                seen.remove(key, mine);
                mine.completeExceptionally(e);
                throw e;
            }
        }

        Show show(String id) { Show s = shows.get(id); if (s == null) throw new IllegalArgumentException("no show " + id); return s; }
        Booking booking(String id) { Booking b = bookings.get(id); if (b == null) throw new IllegalArgumentException("no booking " + id); return b; }

        /** Every seat and booking agree: no seat sold twice, no partial hold. */
        void checkInvariants() {
            for (Show sh : shows.values()) {
                sh.lock.lock();
                try {
                    for (ShowSeat ss : sh.seats.values()) {
                        if (ss.status == SeatStatus.AVAILABLE) { assert ss.bookingId == null : ss.seat.id(); continue; }
                        Booking b = bookings.get(ss.bookingId);
                        assert b.seatIds.contains(ss.seat.id()) : ss.seat.id();
                        assert ss.status == SeatStatus.HELD ? b.status == BookingStatus.PENDING_PAYMENT : b.status == BookingStatus.CONFIRMED
                            : ss.seat.id() + " is " + ss.status + " for " + b.id + " which is " + b.status;
                    }
                    for (Booking b : bookings.values()) {
                        if (b.show != sh) continue;
                        boolean live = b.status == BookingStatus.PENDING_PAYMENT || b.status == BookingStatus.CONFIRMED;
                        for (String id : b.seatIds)
                            assert live == b.id.equals(sh.seats.get(id).bookingId) : b.id + " (" + b.status + ") and seat " + id;
                    }
                } finally {
                    sh.lock.unlock();
                }
            }
        }
    }

    static String rs(long paise) { return "₹" + paise / 100 + (paise % 100 == 0 ? "" : String.format(".%02d", paise % 100)); }

    /* ================= the three fixes, side by side, on bare seats ================= */
    interface SeatGuard {
        String name();
        /** Claim every seat for owner, or none of them. */
        boolean claim(List<String> seats, String owner);
        void free(List<String> seats, String owner);
        String ownerOf(String seat);
    }

    static List<String> seatIds40() { return screen40("x", "x").seats().stream().map(Seat::id).toList(); }

    /** FIX 1: one lock for the show. Check every seat, then take every seat. */
    static final class ShowLockGuard implements SeatGuard {
        private final Map<String, String> owner = new TreeMap<>();
        private final ReentrantLock lock = new ReentrantLock();
        public String name() { return "one lock per show"; }
        public boolean claim(List<String> seats, String who) {
            lock.lock();
            try {
                for (String s : seats) if (owner.get(s) != null) return false;
                for (String s : seats) owner.put(s, who);
                return true;
            } finally { lock.unlock(); }
        }
        public void free(List<String> seats, String who) {
            lock.lock();
            try { for (String s : seats) if (!owner.remove(s, who)) throw new IllegalStateException(s); } finally { lock.unlock(); }
        }
        public String ownerOf(String s) { lock.lock(); try { return owner.get(s); } finally { lock.unlock(); } }
    }

    /** A lock per seat. Always taken in seat-id order, so two holds can never wait for each other in a circle. */
    static final class OrderedSeatLocks implements SeatGuard {
        private final Map<String, ReentrantLock> locks = new TreeMap<>();
        private final Map<String, String> owner = new ConcurrentHashMap<>();
        OrderedSeatLocks(List<String> all) { for (String s : all) locks.put(s, new ReentrantLock()); }
        public String name() { return "seat locks in id order"; }
        public boolean claim(List<String> seats, String who) {
            List<String> sorted = seats.stream().sorted().toList();    // the fixed order
            for (String s : sorted) locks.get(s).lock();
            try {
                for (String s : sorted) if (owner.containsKey(s)) return false;
                for (String s : sorted) owner.put(s, who);
                return true;
            } finally {
                for (int i = sorted.size() - 1; i >= 0; i--) locks.get(sorted.get(i)).unlock();
            }
        }
        public void free(List<String> seats, String who) {
            for (String s : seats) { ReentrantLock l = locks.get(s); l.lock(); try { if (!owner.remove(s, who)) throw new IllegalStateException(s); } finally { l.unlock(); } }
        }
        public String ownerOf(String s) { return owner.get(s); }
    }

    /** FIX 2: optimistic. Each seat is (owner, version); a claim is a compare-and-set that bumps the version. */
    static final class OptimisticSeats implements SeatGuard {
        record Cell(String owner, long version) {}
        private final Map<String, AtomicReference<Cell>> cells = new TreeMap<>();
        final AtomicLong conflicts = new AtomicLong();
        OptimisticSeats(List<String> all) { for (String s : all) cells.put(s, new AtomicReference<>(new Cell(null, 0))); }
        public String name() { return "optimistic version (CAS)"; }
        public boolean claim(List<String> seats, String who) {
            List<String> sorted = seats.stream().sorted().toList();
            List<String> won = new ArrayList<>();
            for (String s : sorted) {
                AtomicReference<Cell> ref = cells.get(s);
                while (true) {
                    Cell seen = ref.get();                                        // read owner and version
                    if (seen.owner() != null) { undo(won, who); return false; }   // taken: give back what we won
                    if (ref.compareAndSet(seen, new Cell(who, seen.version() + 1))) { won.add(s); break; }
                    conflicts.incrementAndGet();                                  // someone wrote first: read again
                }
            }
            return true;
        }
        private void undo(List<String> won, String who) { free(won, who); }
        public void free(List<String> seats, String who) {
            for (String s : seats) {
                AtomicReference<Cell> ref = cells.get(s);
                Cell seen = ref.get();
                if (!who.equals(seen.owner()) || !ref.compareAndSet(seen, new Cell(null, seen.version() + 1)))
                    throw new IllegalStateException(s + " is not held by " + who);
            }
        }
        public String ownerOf(String s) { return cells.get(s).get().owner(); }
        long version(String s) { return cells.get(s).get().version(); }
    }

    /** FIX 3, simulated: a unique index on (show, seat) over active rows. A claim inserts one row per
        seat in one transaction; a duplicate key rolls the whole transaction back. */
    static final class UniqueIndexGuard implements SeatGuard {
        private final ConcurrentHashMap<String, String> index = new ConcurrentHashMap<>();   // seat -> owner: the index
        public String name() { return "unique constraint"; }
        public boolean claim(List<String> seats, String who) {
            List<String> inserted = new ArrayList<>();
            for (String s : seats.stream().sorted().toList()) {
                if (index.putIfAbsent(s, who) != null) {                 // duplicate key value violates unique constraint
                    for (String r : inserted) index.remove(r, who);      // ROLLBACK: every row of this transaction goes
                    return false;
                }
                inserted.add(s);
            }
            return true;                                                 // COMMIT
        }
        public void free(List<String> seats, String who) { for (String s : seats) if (!index.remove(s, who)) throw new IllegalStateException(s); }
        public String ownerOf(String s) { return index.get(s); }
    }

    /** The bug: check every seat, then take every seat, with nothing in between to stop another thread. */
    static final class UnsafeGuard implements SeatGuard {
        private final Map<String, String> owner = new ConcurrentHashMap<>();
        public String name() { return "no protection"; }
        public boolean claim(List<String> seats, String who) {
            for (String s : seats) if (owner.containsKey(s)) return false;   // check
            Thread.yield();                                                  // another thread can run here
            for (String s : seats) owner.put(s, who);                        // act: may overwrite a rival
            return true;
        }
        public void free(List<String> seats, String who) { for (String s : seats) owner.remove(s, who); }
        public String ownerOf(String s) { return owner.get(s); }
    }

    /* ================= demo ================= */
    static final long DAY = 24 * 3600;
    static long at(int day, int hour, int minute) { return day * DAY + hour * 3600L + minute * 60L; }

    static final class TestClock implements LongSupplier {
        final AtomicLong now;
        TestClock(long start) { now = new AtomicLong(start); }
        public long getAsLong() { return now.get(); }
        void advance(long seconds) { now.addAndGet(seconds); }
    }

    static final Movie FILM = new Movie("m1", "The Long Night", 150);
    static final PricingStrategy PRICES = new MorningDiscount(new CategoryPricing(Map.of(
        SeatCategory.REGULAR, 20000L, SeatCategory.PREMIUM, 30000L, SeatCategory.RECLINER, 50000L)), 20);

    static BookingService service(TestClock clock, FakeGateway gw) {
        Screen audi1 = screen40("S1", "Audi 1"), audi2 = screen40("S2", "Audi 2");
        Theatre blr = new Theatre("T1", "Central Cinemas", "Bengaluru", List.of(audi1, audi2));
        Theatre pune = new Theatre("T2", "River Mall", "Pune", List.of(screen40("S3", "Screen 1")));
        BookingService svc = new BookingService(PRICES, gw, clock);
        svc.addShow(new Show("SH1", FILM, blr, audi1, at(0, 18, 0)));
        svc.addShow(new Show("SH2", FILM, blr, audi2, at(1, 10, 0)));
        svc.addShow(new Show("SH3", FILM, pune, pune.screens().get(0), at(0, 19, 0)));
        return svc;
    }

    static ChargeStatus byKeyName(String key) {
        return key.contains("decline") ? ChargeStatus.DECLINED : key.contains("timeout") ? ChargeStatus.UNKNOWN : ChargeStatus.SUCCEEDED;
    }

    static void flows() {
        TestClock clock = new TestClock(at(0, 15, 0));
        FakeGateway gw = new FakeGateway(MovieBooking::byKeyName);
        BookingService svc = service(clock, gw);

        // browse, and prices by category and by time of day
        assert svc.findShows("Bengaluru", "m1").stream().map(s -> s.id).toList().equals(List.of("SH1", "SH2"));
        assert svc.price("SH1", "A1") == 20000 && svc.price("SH1", "D4") == 30000 && svc.price("SH1", "E1") == 50000;
        assert svc.price("SH2", "A1") == 16000 && svc.price("SH2", "D4") == 24000 : "a 10:00 show is 20% off";

        // hold -> pay -> confirmed; the same key again charges nothing more
        Booking asha = svc.hold("asha", "SH1", List.of("D4", "D5"));
        assert asha.amount == 60000 && asha.expiresAt == at(0, 15, 10);
        assert svc.seatMap("SH1").get("D4") == SeatStatus.HELD;
        PayResult r = svc.pay(asha.id, "k-asha-1");
        assert r.outcome() == Outcome.CONFIRMED && asha.status == BookingStatus.CONFIRMED;
        assert svc.pay(asha.id, "k-asha-1").equals(r) && gw.calls.get() == 1 && gw.kept() == 60000 : "a retry with the same key";
        assert svc.seatMap("SH1").get("D5") == SeatStatus.BOOKED;

        // overlap: all or nothing
        try { svc.hold("ravi", "SH1", List.of("D6", "D5")); assert false; }
        catch (SeatsTakenException e) { assert e.taken.equals(List.of("D5")); }
        assert svc.seatMap("SH1").get("D6") == SeatStatus.AVAILABLE : "a refused hold leaves no seat held";
        System.out.println("flows: browse 2 shows, prices ₹200/₹300/₹500 (₹160 at 10:00), hold D4 D5, pay ₹600, retry same key, overlap D5 refused and D6 untouched: OK");

        // the hold expires: the seats go back, and a late press of Pay charges nothing
        Booking ravi = svc.hold("ravi", "SH1", List.of("E1", "E2"));
        clock.advance(10 * 60 - 1);
        assert ravi.live(clock.getAsLong()) && svc.seatMap("SH1").get("E1") == SeatStatus.HELD : "one second before the end";
        clock.advance(1);
        assert svc.seatMap("SH1").get("E1") == SeatStatus.AVAILABLE && ravi.status == BookingStatus.EXPIRED : "at expiresAt the hold has ended";
        Booking meera = svc.hold("meera", "SH1", List.of("E1"));
        int calls = gw.calls.get();
        assert svc.pay(ravi.id, "k-ravi-1").outcome() == Outcome.REFUSED && gw.calls.get() == calls : "no charge after expiry";
        assert meera.status == BookingStatus.PENDING_PAYMENT;

        // declined, then another card
        Booking dev = svc.hold("dev", "SH1", List.of("A1"));
        assert svc.pay(dev.id, "k-dev-decline").outcome() == Outcome.DECLINED;
        assert dev.status == BookingStatus.PENDING_PAYMENT && svc.seatMap("SH1").get("A1") == SeatStatus.HELD;
        assert svc.pay(dev.id, "k-dev-2").outcome() == Outcome.CONFIRMED;
        System.out.println("expiry and declines: live at 15:09:59, gone at 15:10:00, E1 sold again, late Pay refused with no charge; declined card keeps the hold, second card confirms: OK");

        // the bank times out, answers after the hold has ended: refund
        Booking kim = svc.hold("kim", "SH1", List.of("B1", "B2"));
        assert svc.pay(kim.id, "k-kim-timeout").outcome() == Outcome.PENDING;
        clock.advance(10 * 60);
        assert svc.expireDue() >= 1 && kim.status == BookingStatus.EXPIRED;   // the sweeper
        long refundedBefore = gw.refunded.get();
        Charge late = gw.completeLate("k-kim-timeout");
        PayResult lr = svc.onPaymentSucceeded(kim.id, late.paymentId());
        assert lr.outcome() == Outcome.EXPIRED_REFUNDED && gw.refunded.get() - refundedBefore == 40000;
        assert svc.onPaymentSucceeded(kim.id, late.paymentId()).equals(lr) : "a repeated webhook refunds once";
        assert svc.seatMap("SH1").get("B1") == SeatStatus.AVAILABLE;

        // the bank times out, answers in time: confirmed; a retry with the same key finds the answer
        Booking lea = svc.hold("lea", "SH1", List.of("C3"));
        assert svc.pay(lea.id, "k-lea-timeout").outcome() == Outcome.PENDING;
        gw.completeLate("k-lea-timeout");
        assert svc.pay(lea.id, "k-lea-timeout").outcome() == Outcome.CONFIRMED && lea.status == BookingStatus.CONFIRMED;
        System.out.println("timeouts: answer after expiry -> EXPIRED and ₹400 refunded once; answer in time -> CONFIRMED by retrying the same key: OK");

        // release, cancel and refund, and moves the table refuses
        Booking sam = svc.hold("sam", "SH1", List.of("C7", "C8"));
        assert svc.release(sam.id) && sam.status == BookingStatus.CANCELLED && svc.seatMap("SH1").get("C7") == SeatStatus.AVAILABLE;
        assert !svc.release(sam.id);
        long kept = gw.kept();
        svc.cancel(asha.id);
        assert asha.status == BookingStatus.REFUNDED && gw.kept() == kept - 60000 && svc.seatMap("SH1").get("D4") == SeatStatus.AVAILABLE;
        try { svc.cancel(asha.id); assert false; } catch (IllegalStateException e) { assert e.getMessage().contains("REFUNDED"); }
        try { ravi.move(BookingStatus.CONFIRMED); assert false; } catch (IllegalStateException e) { assert e.getMessage().contains("EXPIRED to CONFIRMED"); }
        for (List<String> bad : List.of(List.<String>of(), List.of("A9"), List.of("A2", "A2"), svc.show("SH1").seats.keySet().stream().limit(11).toList()))
            try { svc.hold("x", "SH1", bad); assert false : bad; } catch (IllegalArgumentException e) { /* refused */ }
        clock.now.set(at(0, 18, 0));
        try { svc.hold("x", "SH1", List.of("A5")); assert false; } catch (IllegalStateException e) { assert e.getMessage().contains("started"); }
        svc.checkInvariants();
        System.out.println("release, cancel ₹600 refunded, second cancel refused, EXPIRED -> CONFIRMED refused, bad seat lists refused, no hold after the start: OK");
    }

    static void tables() {
        int legal = 0;
        for (BookingStatus a : BookingStatus.values())
            for (BookingStatus b : BookingStatus.values()) {
                Booking x = new Booking("t", "u", null, List.of(), 0, 0);
                x.status = a;
                boolean ok;
                try { x.move(b); ok = true; } catch (IllegalStateException e) { ok = false; }
                assert ok == ALLOWED.get(a).contains(b);
                if (ok) legal++;
            }
        assert legal == 5;
        System.out.println("booking table: 25 pairs checked, 5 legal moves: OK");
    }

    /* ================= real threads: many users, the same seats ================= */
    /** A thread whose failure (a broken assert included) is kept, so main can fail with it. */
    static Thread worker(AtomicReference<Throwable> failure, Runnable body) {
        return new Thread(() -> {
            try { body.run(); } catch (Throwable t) { failure.compareAndSet(null, t); }
        });
    }

    static void raceService() throws InterruptedException {
        TestClock clock = new TestClock(at(0, 9, 0));
        FakeGateway gw = new FakeGateway(MovieBooking::byKeyName);
        BookingService svc = service(clock, gw);
        Screen audi = screen40("S9", "Audi 9");
        svc.addShow(new Show("RACE", FILM, new Theatre("T9", "Race Cinema", "Bengaluru", List.of(audi)), audi, at(400, 18, 0)));
        int users = 16, rounds = 600;
        Map<String, String> sold = new ConcurrentHashMap<>();     // the test's own ledger: seat -> confirmed booking
        AtomicInteger soldTwice = new AtomicInteger(), confirmed = new AtomicInteger(), refused = new AtomicInteger(),
            lateRefunds = new AtomicInteger(), checks = new AtomicInteger();
        AtomicBoolean done = new AtomicBoolean();
        AtomicReference<Throwable> failure = new AtomicReference<>();
        CountDownLatch start = new CountDownLatch(1);
        Thread sweeper = worker(failure, () -> {
            while (!done.get()) {
                clock.advance(10);
                svc.expireDue();
                svc.checkInvariants();                    // during the race: every live booking owns all its seats
                checks.incrementAndGet();
                Thread.yield();
            }
        });
        List<Thread> ts = new ArrayList<>();
        for (int u = 0; u < users; u++) {
            final String user = "u" + u;
            ts.add(worker(failure, () -> {
                ThreadLocalRandom rnd = ThreadLocalRandom.current();
                try { start.await(); } catch (InterruptedException e) { return; }
                for (int i = 0; i < rounds; i++) {
                    char row = (char) ('A' + rnd.nextInt(5));
                    int from = 1 + rnd.nextInt(8), n = 1 + rnd.nextInt(4);
                    List<String> want = new ArrayList<>();
                    for (int c = from; c < from + n && c <= 8; c++) want.add("" + row + c);
                    Booking b;
                    try { b = svc.hold(user, "RACE", want); }
                    catch (SeatsTakenException e) { refused.incrementAndGet(); continue; }
                    int act = rnd.nextInt(10);
                    String key = user + "-" + i + (act == 0 ? "-decline" : act == 1 ? "-timeout" : "");
                    if (act >= 8) { svc.release(b.id); continue; }        // lets the seats go
                    PayResult r = svc.pay(b.id, key);
                    if (r.outcome() == Outcome.DECLINED) continue;          // walks away: the hold will expire
                    if (r.outcome() == Outcome.PENDING) {                   // the bank answers late, maybe after expiry
                        if (rnd.nextBoolean()) clock.advance(BookingService.HOLD_SECONDS);
                        Charge c = gw.completeLate(key);
                        r = svc.onPaymentSucceeded(b.id, c.paymentId());
                    }
                    if (r.outcome() == Outcome.EXPIRED_REFUNDED) lateRefunds.incrementAndGet();
                    if (r.outcome() == Outcome.CONFIRMED) {
                        confirmed.incrementAndGet();
                        for (String s : b.seatIds) if (sold.putIfAbsent(s, b.id) != null) soldTwice.incrementAndGet();
                        if (rnd.nextInt(20) > 0) {                            // cancel most, so seats come back and the fight goes on
                            for (String s : b.seatIds) sold.remove(s, b.id);
                            svc.cancel(b.id);
                        }
                    }
                }
            }));
        }
        ts.forEach(Thread::start);
        sweeper.start();
        start.countDown();
        for (Thread t : ts) t.join();
        done.set(true);
        sweeper.join();
        if (failure.get() != null) throw new AssertionError("a thread failed", failure.get());
        svc.checkInvariants();
        long confirmedMoney = svc.bookings.values().stream().filter(b -> b.status == BookingStatus.CONFIRMED).mapToLong(b -> b.amount).sum();
        long bookedSeats = svc.seatMap("RACE").values().stream().filter(s -> s == SeatStatus.BOOKED).count();
        long confirmedSeats = svc.bookings.values().stream().filter(b -> b.status == BookingStatus.CONFIRMED).mapToLong(b -> b.seatIds.size()).sum();
        assert soldTwice.get() == 0 : soldTwice + " seats sold twice";
        assert bookedSeats == confirmedSeats && bookedSeats == sold.size();
        assert gw.kept() == confirmedMoney : "money kept " + gw.kept() + " vs confirmed " + confirmedMoney;
        assert refused.get() > 0 && confirmed.get() > 0 && lateRefunds.get() > 0 && checks.get() > 0;
        System.out.println("threads: " + users + " users x " + rounds + " tries on 40 seats, a sweeper checking as it goes: " + confirmed + " confirmed, "
            + refused + " holds refused, " + lateRefunds + " late payments refunded; no seat sold twice, no partial hold, money kept = confirmed bookings: OK");
    }

    /** One guard under the same race: threads claim runs of 1-4 seats, keep some, free some. */
    static int[] raceGuard(SeatGuard g, int threads, int rounds) throws InterruptedException {
        Map<String, String> ledger = new ConcurrentHashMap<>();
        AtomicInteger twice = new AtomicInteger(), leaks = new AtomicInteger(), wins = new AtomicInteger();
        CountDownLatch start = new CountDownLatch(1);
        AtomicReference<Throwable> failure = new AtomicReference<>();
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < threads; t++) {
            final int me = t;
            ts.add(worker(failure, () -> {
                ThreadLocalRandom rnd = ThreadLocalRandom.current();
                List<List<String>> held = new ArrayList<>();
                List<String> owners = new ArrayList<>();
                try { start.await(); } catch (InterruptedException e) { return; }
                for (int i = 0; i < rounds; i++) {
                    String who = "t" + me + "-" + i;
                    char row = (char) ('A' + rnd.nextInt(5));
                    int from = 1 + rnd.nextInt(8), n = 1 + rnd.nextInt(4);
                    List<String> want = new ArrayList<>();
                    for (int c = from; c < from + n && c <= 8; c++) want.add("" + row + c);
                    if (rnd.nextBoolean()) Collections.reverse(want);          // users list seats in any order
                    if (g.claim(want, who)) {
                        wins.incrementAndGet();
                        for (String s : want) if (ledger.putIfAbsent(s, who) != null) twice.incrementAndGet();
                        held.add(want); owners.add(who);
                    } else {
                        for (String s : want) if (who.equals(g.ownerOf(s))) leaks.incrementAndGet();   // partial hold left behind
                    }
                    if (!held.isEmpty() && rnd.nextInt(3) > 0) {
                        int k = rnd.nextInt(held.size());
                        List<String> seats = held.remove(k);
                        String o = owners.remove(k);
                        for (String s : seats) ledger.remove(s, o);
                        g.free(seats, o);
                    }
                }
            }));
        }
        ts.forEach(Thread::start);
        start.countDown();
        for (Thread t : ts) t.join();
        if (failure.get() != null && !(g instanceof UnsafeGuard)) throw new AssertionError(g.name(), failure.get());
        for (Map.Entry<String, String> e : ledger.entrySet())
            if (!e.getValue().equals(g.ownerOf(e.getKey()))) twice.incrementAndGet();   // the guard lost a sale
        return new int[] { wins.get(), twice.get(), leaks.get() };
    }

    static void raceGuards() throws InterruptedException {
        List<String> all = seatIds40();
        StringBuilder sb = new StringBuilder("threads: 8 x 20000 claims per fix:");
        for (SeatGuard g : List.of(new ShowLockGuard(), new OrderedSeatLocks(all), new OptimisticSeats(all), new UniqueIndexGuard())) {
            int[] r = raceGuard(g, 8, 20000);
            assert r[1] == 0 : g.name() + ": " + r[1] + " seats sold twice";
            assert r[2] == 0 : g.name() + ": " + r[2] + " seats left from refused claims";
            assert r[0] > 0;
            sb.append(' ').append(g.name()).append(' ').append(r[0]).append(" won;");
        }
        System.out.println(sb + " none sold twice, no partial claims: OK");
        int[] u = raceGuard(new UnsafeGuard(), 8, 20000);
        System.out.println("for contrast, no protection: " + u[1] + " seats sold twice in this run (not asserted; usually far above 0)");
    }

    /* The optimistic seat on its own: the version is what a database row would carry. */
    static void optimisticDetail() {
        OptimisticSeats g = new OptimisticSeats(seatIds40());
        assert g.claim(List.of("A4", "A5"), "you") && g.version("A4") == 1;
        assert !g.claim(List.of("A3", "A4"), "bot") : "A4 is taken";
        assert g.ownerOf("A3") == null && g.version("A3") == 2 : "A3 was won, then given back: version 0 -> 1 -> 2";
        g.free(List.of("A4", "A5"), "you");
        assert g.claim(List.of("A3", "A4"), "bot");
        UniqueIndexGuard u = new UniqueIndexGuard();
        assert u.claim(List.of("A4", "A5"), "you") && !u.claim(List.of("A3", "A4"), "bot") && u.ownerOf("A3") == null;
        System.out.println("optimistic and unique index: bot's A3 is undone when A4 fails (A3 version 2), and the rolled-back insert leaves no row: OK");
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        flows();
        tables();
        optimisticDetail();
        raceService();
        raceGuards();
        System.out.println("MovieBooking: OK");
    }
}
