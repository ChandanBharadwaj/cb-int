import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.LongSupplier;

/* Page 25 · Design a hotel or meeting-room booking system.
   Meeting rooms are the main example; hotel nights are the same core at a coarser grain.
   - Interval              a half-open range [start, end) in epoch minutes (UTC). Two ranges
                           clash when a.start < b.end && b.start < a.end, so 14:00-15:00 and
                           15:00-16:00 do NOT clash (back-to-back is allowed).
   - Building, Room        a building has a time zone; a room has seats and equipment
   - RoomSchedule          one room's calendar: a TreeMap of its active bookings by start time
                           and the room's lock. Active bookings never overlap, so the only
                           candidates for a clash are the two neighbours, floorEntry and
                           ceilingEntry: O(log n) instead of scanning every booking.
   - Booking               TENTATIVE -> CONFIRMED -> CHECKED_IN -> COMPLETED, and CANCELLED or
                           NO_SHOW. A table of allowed moves refuses the rest.
   - SearchCriteria, RoomSpec    specification objects for the filters (seats, equipment, building)
   - RoomChooser           strategy that ranks free rooms: SmallestFit keeps big rooms for big groups
   - Recurrence            "every Monday 10:00 for 4 weeks", expanded in the building's time zone
   - BookingPolicy         how long, how far ahead; CancellationPolicy: until when, at what fee
   - BookingListener       observer: calendar sync and notifications hear about every change
   - BookingService        the one entry point: search, book, hold, confirm, bookBest,
                           bookSeries, cancel, checkIn, sweep
   - Hotel                 nights as dates; a room TYPE sells a count per night, up to a limit set
                           by an OverbookingPolicy; rooms are assigned on the day, and guests who do
                           not fit are walked (moved to another hotel)
   Concurrency: one ReentrantLock per room. "Does anything clash? Then insert" happens under it,
   so two people can never book overlapping slots in the same room, and different rooms never
   wait for each other. A series in one room is checked and written under that one lock.
   main() runs the flows and real-thread tests: 16 threads booking random overlapping slots in
   4 rooms (plus series and cancellations) while a checker thread inspects every room; the test
   asserts that no room ever holds two overlapping active bookings. */
public class RoomBooking {

    /* ================= time ================= */
    /** A half-open range [start, end) in epoch minutes, UTC. The start belongs to it, the end does not. */
    record Interval(long start, long end) {          // [start, end), minutes since 1970, UTC
        Interval {
            if (start >= end) throw new IllegalArgumentException("start must be before end");
        }
        boolean overlaps(Interval o) { return start < o.end && o.start < end; }
        long minutes() { return end - start; }
    }

    static long minuteOf(ZoneId zone, String localDateTime) {
        return ZonedDateTime.of(LocalDateTime.parse(localDateTime), zone).toEpochSecond() / 60;
    }

    static String local(ZoneId zone, long minute) {
        LocalDateTime t = LocalDateTime.ofInstant(Instant.ofEpochSecond(minute * 60), zone);
        return t.toLocalDate() + " " + String.format("%02d:%02d", t.getHour(), t.getMinute());
    }

    static String hhmm(ZoneId zone, long minute) { return local(zone, minute).substring(11); }

    /* ================= rooms ================= */
    enum Equipment { PROJECTOR, VIDEO, WHITEBOARD }

    record Building(String id, String name, ZoneId zone) {}

    record Room(String id, Building building, int seats, Set<Equipment> equipment) {}

    /* ================= bookings and their lifecycle ================= */
    enum Status { TENTATIVE, CONFIRMED, CHECKED_IN, COMPLETED, CANCELLED, NO_SHOW }

    static final Map<Status, Set<Status>> ALLOWED = new EnumMap<>(Map.of(
        Status.TENTATIVE, EnumSet.of(Status.CONFIRMED, Status.CANCELLED),
        Status.CONFIRMED, EnumSet.of(Status.CHECKED_IN, Status.CANCELLED, Status.NO_SHOW),
        Status.CHECKED_IN, EnumSet.of(Status.COMPLETED),
        Status.COMPLETED, EnumSet.noneOf(Status.class),
        Status.CANCELLED, EnumSet.noneOf(Status.class),
        Status.NO_SHOW, EnumSet.noneOf(Status.class)));

    static final class Booking {
        final String id, roomId, organizer, seriesId;
        final Interval when;
        volatile Status status;
        long expiresAt = Long.MAX_VALUE;               // only for TENTATIVE
        String reason = "";

        Booking(String id, String roomId, String organizer, Interval when, Status status, String seriesId) {
            this.id = id; this.roomId = roomId; this.organizer = organizer; this.when = when; this.status = status; this.seriesId = seriesId;
        }

        /** Holds the room right now: it blocks other bookings. */
        boolean active() { return status == Status.TENTATIVE || status == Status.CONFIRMED || status == Status.CHECKED_IN; }

        void move(Status to) {
            if (!ALLOWED.get(status).contains(to)) throw new IllegalStateException("booking " + id + ": " + status + " -> " + to + " is not allowed");
            status = to;
        }

        @Override public String toString() { return id + " " + roomId + " " + status; }
    }

    static final class ConflictException extends RuntimeException {
        final Booking with;
        ConflictException(Interval asked, Booking with) {
            super("clashes with " + with.id + " " + with.when + ": " + asked.start() + " < " + with.when.end() + " && " + with.when.start() + " < " + asked.end());
            this.with = with;
        }
    }

    /* ================= one room's calendar ================= */
    /** The active bookings of one room, sorted by start, and the lock that guards them. */
    static final class RoomSchedule {
        final Room room;
        final ReentrantLock lock = new ReentrantLock();
        final TreeMap<Long, Booking> byStart = new TreeMap<>();   // active bookings only; they never overlap

        RoomSchedule(Room room) { this.room = room; }

        /** The booking that clashes with iv, or null. Only the two neighbours can clash: O(log n). Call under the lock. */
        Booking conflict(Interval iv, long now) {
            while (true) {
                Map.Entry<Long, Booking> before = byStart.floorEntry(iv.start());    // last booking starting at or before iv
                Booking hit = null;
                if (before != null && before.getValue().when.end() > iv.start()) hit = before.getValue();
                else {
                    Map.Entry<Long, Booking> after = byStart.ceilingEntry(iv.start()); // first booking starting at or after iv
                    if (after != null && after.getKey() < iv.end()) hit = after.getValue();
                }
                if (hit == null || !expireIfStale(hit, now)) return hit;          // a stale hold is not a clash: drop it, look again
            }
        }

        /** The same answer by looking at every booking: O(n). Used to check conflict() and to show the cost. */
        Booking conflictByScan(Interval iv) {
            for (Booking b : byStart.values()) if (b.when.overlaps(iv)) return b;
            return null;
        }

        boolean expireIfStale(Booking b, long now) {
            if (b.status != Status.TENTATIVE || now < b.expiresAt) return false;
            b.move(Status.CANCELLED);
            b.reason = "hold expired";
            byStart.remove(b.when.start());
            return true;
        }

        void insert(Booking b) { byStart.put(b.when.start(), b); }

        void remove(Booking b) { byStart.remove(b.when.start(), b); }

        /** Invariant: sorted by start, each booking ends at or before the next one starts. Call under the lock. */
        int overlapsInside() {
            int bad = 0; Booking prev = null;
            for (Booking b : byStart.values()) {
                if (!b.active()) bad++;
                if (prev != null && prev.when.end() > b.when.start()) bad++;
                prev = b;
            }
            return bad;
        }
    }

    /* ================= search: specification + strategy ================= */
    /** A specification: one rule a room meets or not. Rules combine with and(). */
    interface RoomSpec {
        boolean test(Room r);
        default RoomSpec and(RoomSpec o) { return r -> test(r) && o.test(r); }
        static RoomSpec minSeats(int n) { return r -> r.seats() >= n; }
        static RoomSpec has(Set<Equipment> need) { return r -> r.equipment().containsAll(need); }
        static RoomSpec inBuilding(String id) { return r -> id == null || r.building().id().equals(id); }
    }

    record SearchCriteria(Interval when, int minSeats, Set<Equipment> equipment, String buildingId) {
        RoomSpec spec() { return RoomSpec.minSeats(minSeats).and(RoomSpec.has(equipment)).and(RoomSpec.inBuilding(buildingId)); }
    }

    /** A strategy: in which order to offer the free rooms that fit. */
    interface RoomChooser { List<Room> rank(List<Room> free, SearchCriteria c); }

    /** The smallest room that fits first, so a 20-seat room is not used by 3 people. */
    static final RoomChooser SMALLEST_FIT = (free, c) -> free.stream()
        .sorted(Comparator.comparingInt(Room::seats).thenComparing(Room::id)).toList();

    /* ================= policies ================= */
    record BookingPolicy(long maxMinutes, long maxDaysAhead) {
        void check(Interval iv, long now) {
            if (iv.start() < now) throw new IllegalArgumentException("cannot book in the past");
            if (iv.minutes() > maxMinutes) throw new IllegalArgumentException("longer than " + maxMinutes + " minutes");
            if (iv.start() - now > maxDaysAhead * 24 * 60) throw new IllegalArgumentException("more than " + maxDaysAhead + " days ahead");
        }
    }

    /** May this booking be cancelled now, and what fraction is charged? */
    interface CancellationPolicy { int feePercent(Booking b, long now); }

    /** Meeting rooms: free to cancel until the meeting starts; after that, cancelling is refused (it is a no-show or an early end). */
    static final CancellationPolicy FREE_UNTIL_START = (b, now) -> {
        if (now >= b.when.start() && b.status != Status.TENTATIVE) throw new IllegalStateException("the meeting has started");
        return 0;
    };

    /** "Every 7 days at 10:00 local time, 4 times." Expanded in the building's zone, so 10:00 stays 10:00 across a clock change. */
    record Recurrence(LocalDateTime firstStart, Duration length, int everyDays, int count) {
        List<Interval> expand(ZoneId zone) {
            List<Interval> out = new ArrayList<>();
            for (int i = 0; i < count; i++) {
                ZonedDateTime s = ZonedDateTime.of(firstStart.plusDays((long) i * everyDays), zone);
                long start = s.toEpochSecond() / 60;
                out.add(new Interval(start, start + length.toMinutes()));
            }
            return out;
        }
    }

    enum SeriesMode { ALL_OR_NOTHING, SKIP_CONFLICTS }

    record SeriesResult(List<Booking> booked, List<Interval> conflicts) {}

    /** Observer: told about every change, e.g. to update calendars and send e-mails. */
    interface BookingListener { void on(String event, Booking b); }

    /* ================= the service ================= */
    static final class BookingService {
        static final long HOLD_MINUTES = 15, CHECK_IN_GRACE = 10, EARLY_CHECK_IN = 5;
        final Map<String, RoomSchedule> rooms = new LinkedHashMap<>();
        final Map<String, Booking> bookings = new ConcurrentHashMap<>();
        final List<BookingListener> listeners = new CopyOnWriteArrayList<>();
        final AtomicLong ids = new AtomicLong();
        final LongSupplier clock;
        final BookingPolicy policy;
        final CancellationPolicy cancellation;
        final RoomChooser chooser;

        BookingService(LongSupplier clock, BookingPolicy policy, CancellationPolicy cancellation, RoomChooser chooser) {
            this.clock = clock; this.policy = policy; this.cancellation = cancellation; this.chooser = chooser;
        }

        void addRoom(Room r) { rooms.put(r.id(), new RoomSchedule(r)); }

        RoomSchedule schedule(String roomId) {
            RoomSchedule s = rooms.get(roomId);
            if (s == null) throw new IllegalArgumentException("no room " + roomId);
            return s;
        }

        Booking booking(String id) {
            Booking b = bookings.get(id);
            if (b == null) throw new IllegalArgumentException("no booking " + id);
            return b;
        }

        private void tell(String event, Booking b) { for (BookingListener l : listeners) l.on(event, b); }

        /** Rooms that match the filters and are free for the whole interval, best first. Advisory: book() decides. */
        List<Room> search(SearchCriteria c) {
            RoomSpec spec = c.spec();
            long now = clock.getAsLong();
            List<Room> free = new ArrayList<>();
            for (RoomSchedule s : rooms.values()) {
                if (!spec.test(s.room)) continue;                  // cheap filters first, no lock
                s.lock.lock();
                try { if (s.conflict(c.when(), now) == null) free.add(s.room); }
                finally { s.lock.unlock(); }
            }
            return chooser.rank(free, c);
        }

        Booking book(String organizer, String roomId, Interval when) { return create(organizer, roomId, when, Status.CONFIRMED); }

        /** A tentative booking that blocks the slot for HOLD_MINUTES unless confirmed. */
        Booking hold(String organizer, String roomId, Interval when) { return create(organizer, roomId, when, Status.TENTATIVE); }

        private Booking create(String organizer, String roomId, Interval when, Status status) {
            RoomSchedule s = schedule(roomId);
            s.lock.lock();
            try {
                long now = clock.getAsLong();
                policy.check(when, now);
                Booking clash = s.conflict(when, now);
                if (clash != null) throw new ConflictException(when, clash);     // nothing has changed
                Booking b = new Booking("B" + ids.incrementAndGet(), roomId, organizer, when, status, null);
                if (status == Status.TENTATIVE) b.expiresAt = now + HOLD_MINUTES;
                s.insert(b);
                bookings.put(b.id, b);
                tell(status == Status.TENTATIVE ? "held" : "booked", b);
                return b;
            } finally {
                s.lock.unlock();
            }
        }

        Booking confirm(String bookingId) {
            Booking b = booking(bookingId);
            RoomSchedule s = schedule(b.roomId);
            s.lock.lock();
            try {
                s.expireIfStale(b, clock.getAsLong());
                b.move(Status.CONFIRMED);                     // throws if the hold already expired
                tell("booked", b);
                return b;
            } finally {
                s.lock.unlock();
            }
        }

        /** Search, then try the best room; if someone took it in between, try the next one. */
        Optional<Booking> bookBest(String organizer, SearchCriteria c) {
            for (Room r : search(c)) {
                try { return Optional.of(book(organizer, r.id(), c.when())); }
                catch (ConflictException taken) { /* lost a race for this room: try the next */ }
            }
            return Optional.empty();
        }

        /** Book every occurrence of a series in one room, under that room's lock. */
        SeriesResult bookSeries(String organizer, String roomId, Recurrence rec, SeriesMode mode) {
            RoomSchedule s = schedule(roomId);
            List<Interval> all = rec.expand(s.room.building().zone());
            s.lock.lock();
            try {
                long now = clock.getAsLong();
                List<Interval> free = new ArrayList<>(), clashes = new ArrayList<>();
                for (Interval iv : all) {
                    policy.check(iv, now);
                    (s.conflict(iv, now) == null ? free : clashes).add(iv);
                }
                if (mode == SeriesMode.ALL_OR_NOTHING && !clashes.isEmpty()) return new SeriesResult(List.of(), clashes);
                String series = "S" + ids.incrementAndGet();
                List<Booking> made = new ArrayList<>();
                for (Interval iv : free) {
                    Booking b = new Booking("B" + ids.incrementAndGet(), roomId, organizer, iv, Status.CONFIRMED, series);
                    s.insert(b);
                    bookings.put(b.id, b);
                    made.add(b);
                    tell("booked", b);
                }
                return new SeriesResult(made, clashes);
            } finally {
                s.lock.unlock();
            }
        }

        /** Cancel: the slot is free the moment this returns. Returns the fee in percent. */
        int cancel(String bookingId) {
            Booking b = booking(bookingId);
            RoomSchedule s = schedule(b.roomId);
            s.lock.lock();
            try {
                long now = clock.getAsLong();
                if (s.expireIfStale(b, now) || !(b.status == Status.TENTATIVE || b.status == Status.CONFIRMED))
                    throw new IllegalStateException("booking " + b.id + " is " + b.status);
                int fee = cancellation.feePercent(b, now);
                b.move(Status.CANCELLED);
                s.remove(b);
                tell("cancelled", b);
                return fee;
            } finally {
                s.lock.unlock();
            }
        }

        void checkIn(String bookingId) {
            Booking b = booking(bookingId);
            RoomSchedule s = schedule(b.roomId);
            s.lock.lock();
            try {
                long now = clock.getAsLong();
                if (now < b.when.start() - EARLY_CHECK_IN || now >= b.when.start() + CHECK_IN_GRACE)
                    throw new IllegalStateException("check in from 5 minutes before to 10 minutes after the start");
                b.move(Status.CHECKED_IN);
            } finally {
                s.lock.unlock();
            }
        }

        /** The sweeper: confirmed but nobody came 10 minutes after the start -> NO_SHOW and the room is free;
            checked in and past the end -> COMPLETED; stale holds -> CANCELLED. Returns how many changed. */
        int sweep() {
            long now = clock.getAsLong();
            int changed = 0;
            for (RoomSchedule s : rooms.values()) {
                s.lock.lock();
                try {
                    for (Booking b : new ArrayList<>(s.byStart.headMap(now, true).values())) {   // only bookings that have started
                        if (s.expireIfStale(b, now)) { changed++; tell("expired", b); }
                        else if (b.status == Status.CONFIRMED && now >= b.when.start() + CHECK_IN_GRACE) {
                            b.move(Status.NO_SHOW); s.remove(b); changed++; tell("released", b);
                        } else if (b.status == Status.CHECKED_IN && now >= b.when.end()) {
                            b.move(Status.COMPLETED); s.remove(b); changed++;
                        }
                    }
                } finally {
                    s.lock.unlock();
                }
            }
            return changed;
        }

        List<Booking> activeIn(String roomId) {
            RoomSchedule s = schedule(roomId);
            s.lock.lock();
            try { return List.copyOf(s.byStart.values()); }
            finally { s.lock.unlock(); }
        }
    }

    /* ================= hotel nights ================= */
    /** "Up to N% more than the rooms we have": a business choice, because some guests cancel late or never come. */
    interface OverbookingPolicy { int limit(int rooms); }

    static final OverbookingPolicy NO_OVERBOOKING = rooms -> rooms;

    record PercentOver(int percent) implements OverbookingPolicy {
        public int limit(int rooms) { return rooms + rooms * percent / 100; }
    }

    record Stay(String id, String guest, String roomType, LocalDate checkIn, LocalDate checkOut) {
        Stay {
            if (!checkIn.isBefore(checkOut)) throw new IllegalArgumentException("check-out must be after check-in");
        }
        /** Nights are the dates [checkIn, checkOut): a guest who leaves on the 12th does not use the night of the 12th. */
        List<LocalDate> nights() { return checkIn.datesUntil(checkOut).toList(); }
    }

    /** One room type: interchangeable rooms, sold as a count per night. */
    static final class RoomType {
        final String name;
        final int rooms;
        final long ratePaise;
        final OverbookingPolicy overbooking;
        final ReentrantLock lock = new ReentrantLock();
        final TreeMap<LocalDate, Integer> sold = new TreeMap<>();

        RoomType(String name, int rooms, long ratePaise, OverbookingPolicy overbooking) {
            this.name = name; this.rooms = rooms; this.ratePaise = ratePaise; this.overbooking = overbooking;
        }

        int soldOn(LocalDate d) { return sold.getOrDefault(d, 0); }
    }

    record NightReport(int sold, int arrived, int rooms, int walked) {}

    static final class Hotel {
        final Map<String, RoomType> types = new HashMap<>();
        final Map<String, Stay> stays = new ConcurrentHashMap<>();
        final AtomicLong ids = new AtomicLong();

        void addType(RoomType t) { types.put(t.name, t); }

        /** Every night must have room, or nothing is sold: checked and written under the type's lock. */
        Stay reserve(String guest, String type, LocalDate in, LocalDate out) {
            RoomType t = types.get(type);
            Stay s = new Stay("H" + ids.incrementAndGet(), guest, type, in, out);
            t.lock.lock();
            try {
                int limit = t.overbooking.limit(t.rooms);
                for (LocalDate d : s.nights())
                    if (t.soldOn(d) >= limit) throw new IllegalStateException(type + " is full on " + d + " (" + t.soldOn(d) + " of " + limit + ")");
                for (LocalDate d : s.nights()) t.sold.merge(d, 1, Integer::sum);
                stays.put(s.id(), s);
                return s;
            } finally {
                t.lock.unlock();
            }
        }

        /** Free until 2 days before check-in; after that the first night is charged. Returns the fee in paise. */
        long cancel(String stayId, LocalDate today) {
            Stay s = stays.remove(stayId);
            if (s == null) throw new IllegalArgumentException("no stay " + stayId);
            RoomType t = types.get(s.roomType());
            t.lock.lock();
            try {
                for (LocalDate d : s.nights()) t.sold.merge(d, -1, Integer::sum);
            } finally {
                t.lock.unlock();
            }
            return today.isBefore(s.checkIn().minusDays(2)) ? 0 : t.ratePaise;
        }

        /** On the night: guests who come and need a bed, against the rooms there are. The rest are walked. */
        NightReport night(String type, LocalDate d, int noShows) {
            RoomType t = types.get(type);
            t.lock.lock();
            try {
                int sold = t.soldOn(d), arrived = sold - noShows;
                return new NightReport(sold, arrived, t.rooms, Math.max(0, arrived - t.rooms));
            } finally {
                t.lock.unlock();
            }
        }
    }

    /* ================= demo and checks ================= */
    static final ZoneId BLR = ZoneId.of("Asia/Kolkata"), LON = ZoneId.of("Europe/London");
    static final Building HQ = new Building("HQ", "Bengaluru HQ", BLR), LB = new Building("LB", "London Bridge", LON);

    static BookingService office(AtomicLong now) {
        BookingService svc = new BookingService(now::get, new BookingPolicy(4 * 60, 90), FREE_UNTIL_START, SMALLEST_FIT);
        svc.addRoom(new Room("Cedar", HQ, 4, EnumSet.of(Equipment.WHITEBOARD)));
        svc.addRoom(new Room("Maple", HQ, 8, EnumSet.of(Equipment.PROJECTOR, Equipment.WHITEBOARD)));
        svc.addRoom(new Room("Oak", HQ, 12, EnumSet.of(Equipment.PROJECTOR, Equipment.VIDEO)));
        svc.addRoom(new Room("Teak", HQ, 20, EnumSet.allOf(Equipment.class)));
        svc.addRoom(new Room("Thames", LB, 6, EnumSet.of(Equipment.VIDEO)));
        return svc;
    }

    static Interval at(String date, String from, String to) { return new Interval(minuteOf(BLR, date + "T" + from), minuteOf(BLR, date + "T" + to)); }

    static <T extends Throwable> T refused(Class<T> type, Runnable r) {
        try { r.run(); } catch (Throwable t) { if (type.isInstance(t)) return type.cast(t); throw new AssertionError("expected " + type.getSimpleName() + " but got " + t, t); }
        throw new AssertionError("expected " + type.getSimpleName() + ", nothing was thrown");
    }

    static void overlapRule() {
        Interval a = new Interval(600, 660);                       // 10:00-11:00 as minutes of the day
        assert !a.overlaps(new Interval(480, 540)) && !new Interval(480, 540).overlaps(a);   // before
        assert !a.overlaps(new Interval(660, 720)) && !new Interval(660, 720).overlaps(a);   // touching end: allowed
        assert !a.overlaps(new Interval(540, 600));                                          // touching start: allowed
        assert a.overlaps(new Interval(630, 690)) && new Interval(630, 690).overlaps(a);     // partial
        assert a.overlaps(new Interval(615, 645)) && new Interval(615, 645).overlaps(a);     // inside
        assert a.overlaps(new Interval(540, 720)) && a.overlaps(a);                          // around, identical
        refused(IllegalArgumentException.class, () -> new Interval(600, 600));
        // the sorted-map check agrees with a scan of every booking, on random calendars
        Random rnd = new Random(25);
        int checks = 0;
        for (int round = 0; round < 300; round++) {
            RoomSchedule s = new RoomSchedule(new Room("R", HQ, 4, Set.of()));
            for (int i = 0; i < 40; i++) {
                long st = rnd.nextInt(96) * 15L, len = (1 + rnd.nextInt(8)) * 15L;
                Interval iv = new Interval(st, st + len);
                if (s.conflictByScan(iv) == null) s.insert(new Booking("b" + i, "R", "x", iv, Status.CONFIRMED, null));
            }
            for (int q = 0; q < 100; q++) {
                long st = rnd.nextInt(100) * 15L, len = (1 + rnd.nextInt(8)) * 15L;
                Interval iv = new Interval(st, st + len);
                assert (s.conflict(iv, 0) == null) == (s.conflictByScan(iv) == null) : "tree and scan disagree on " + iv;
                checks++;
            }
            assert s.overlapsInside() == 0;
        }
        System.out.println("overlap rule: before, touching ends allowed, partial, inside, around; tree check = full scan on " + checks + " random queries: OK");
    }

    static void flows() {
        AtomicLong now = new AtomicLong(minuteOf(BLR, "2026-03-02T09:00"));
        BookingService svc = office(now);
        List<String> events = new ArrayList<>();
        svc.listeners.add((e, b) -> events.add(e + " " + b.id));

        // search: 8+ seats with a projector, 14:00-15:00, smallest first
        Interval two = at("2026-03-02", "14:00", "15:00");
        SearchCriteria crit = new SearchCriteria(two, 8, EnumSet.of(Equipment.PROJECTOR), "HQ");
        assert svc.search(crit).stream().map(Room::id).toList().equals(List.of("Maple", "Oak", "Teak"));
        Booking asha = svc.book("asha", "Maple", two);
        assert asha.status == Status.CONFIRMED;
        // back-to-back is fine with half-open intervals
        Booking next = svc.book("dev", "Maple", at("2026-03-02", "15:00", "16:00"));
        Booking before = svc.book("li", "Maple", at("2026-03-02", "13:00", "14:00"));
        // an overlap is refused, and nothing changes
        ConflictException c = refused(ConflictException.class, () -> svc.book("ravi", "Maple", at("2026-03-02", "14:30", "15:30")));
        assert c.with == asha || c.with == next;
        assert svc.activeIn("Maple").size() == 3;
        // the same search now skips Maple; bookBest gives Ravi the next smallest room
        assert svc.search(crit).stream().map(Room::id).toList().equals(List.of("Oak", "Teak"));
        Booking ravi = svc.bookBest("ravi", crit).orElseThrow();
        assert ravi.roomId.equals("Oak");
        // cancel frees the slot at once
        assert svc.cancel(asha.id) == 0 && asha.status == Status.CANCELLED;
        Booking meera = svc.book("meera", "Maple", two);
        assert meera.status == Status.CONFIRMED && svc.activeIn("Maple").size() == 3;
        refused(IllegalStateException.class, () -> svc.cancel(asha.id));
        System.out.println("flows: search 8+ seats with projector 14:00-15:00 -> Maple, Oak, Teak; book Maple; 13:00-14:00 and 15:00-16:00 back-to-back accepted; 14:30-15:30 refused; bookBest -> Oak; cancel frees 14:00 for Meera: OK");

        // policies
        refused(IllegalArgumentException.class, () -> svc.book("x", "Teak", at("2026-03-02", "08:00", "08:30")));   // in the past
        refused(IllegalArgumentException.class, () -> svc.book("x", "Teak", at("2026-03-02", "10:00", "15:00")));   // 5 hours
        refused(IllegalArgumentException.class, () -> svc.book("x", "Teak", at("2026-07-01", "10:00", "11:00")));   // too far ahead
        refused(IllegalArgumentException.class, () -> svc.book("x", "Nowhere", two));

        // tentative hold: blocks the slot for 15 minutes, then lapses by itself
        Booking hold = svc.hold("asha", "Cedar", at("2026-03-02", "11:00", "11:30"));
        assert hold.status == Status.TENTATIVE;
        refused(ConflictException.class, () -> svc.book("dev", "Cedar", at("2026-03-02", "11:15", "11:45")));
        now.set(minuteOf(BLR, "2026-03-02T09:15"));                // 15 minutes later, nobody confirmed
        Booking dev = svc.book("dev", "Cedar", at("2026-03-02", "11:15", "11:45"));
        assert hold.status == Status.CANCELLED && hold.reason.equals("hold expired") && dev.status == Status.CONFIRMED;
        refused(IllegalStateException.class, () -> svc.confirm(hold.id));
        Booking hold2 = svc.hold("asha", "Cedar", at("2026-03-02", "12:00", "12:30"));
        assert svc.confirm(hold2.id).status == Status.CONFIRMED;
        System.out.println("policies and holds: past, 5 hours, July, unknown room refused; a hold blocks 11:15 until 09:15, then lapses; a second hold is confirmed: OK");

        // recurring: Mondays 10:00-11:00 x 4 in Maple; 16 March 10:30 is already taken
        Booking taken = svc.book("li", "Maple", at("2026-03-16", "10:30", "11:00"));
        Recurrence weekly = new Recurrence(LocalDateTime.parse("2026-03-02T10:00"), Duration.ofHours(1), 7, 4);
        SeriesResult none = svc.bookSeries("team", "Maple", weekly, SeriesMode.ALL_OR_NOTHING);
        assert none.booked().isEmpty() && none.conflicts().size() == 1;
        assert local(BLR, none.conflicts().get(0).start()).equals("2026-03-16 10:00");
        SeriesResult some = svc.bookSeries("team", "Maple", weekly, SeriesMode.SKIP_CONFLICTS);
        assert some.booked().size() == 3 && some.conflicts().size() == 1;
        assert some.booked().stream().map(b -> local(BLR, b.when.start())).toList().equals(List.of("2026-03-02 10:00", "2026-03-09 10:00", "2026-03-23 10:00"));
        assert some.booked().stream().map(b -> b.seriesId).distinct().count() == 1 && taken.status == Status.CONFIRMED;
        System.out.println("series: Mondays 10:00 x 4, 16 Mar clashes; all-or-nothing books none, skip-conflicts books 2, 9 and 23 Mar and reports 16 Mar: OK");

        // check in, no-shows, completion
        now.set(minuteOf(BLR, "2026-03-02T13:00"));
        svc.checkIn(before.id);                                   // Li, 13:00-14:00, arrives on time
        now.set(minuteOf(BLR, "2026-03-02T13:50"));
        refused(IllegalStateException.class, () -> svc.checkIn(ravi.id));   // 10 minutes early: too soon
        now.set(minuteOf(BLR, "2026-03-02T13:57"));
        svc.checkIn(ravi.id);                                     // Ravi, Oak 14:00, 3 minutes early: fine
        now.set(minuteOf(BLR, "2026-03-02T14:10"));
        int changed = svc.sweep();
        assert before.status == Status.COMPLETED : "Li's meeting ended at 14:00";
        assert meera.status == Status.NO_SHOW : "nobody checked in to Meera's 14:00 by 14:10";
        assert ravi.status == Status.CHECKED_IN && dev.status == Status.NO_SHOW && hold2.status == Status.NO_SHOW;
        assert some.booked().get(0).status == Status.NO_SHOW && changed == 5;
        refused(IllegalStateException.class, () -> svc.checkIn(meera.id));
        Booking walkIn = svc.book("sam", "Maple", at("2026-03-02", "14:15", "15:00"));   // the released slot is free again
        svc.checkIn(walkIn.id);
        now.set(minuteOf(BLR, "2026-03-02T15:05"));
        refused(IllegalStateException.class, () -> svc.cancel(next.id));                 // started: cannot cancel
        svc.sweep();
        assert ravi.status == Status.COMPLETED && walkIn.status == Status.COMPLETED;
        assert events.contains("booked " + asha.id) && events.contains("cancelled " + asha.id) && events.contains("released " + meera.id) && events.contains("expired " + hold.id) == false;
        System.out.println("check-in: early refused, 3 minutes early allowed; at 14:10 the sweeper marks 4 no-shows and 1 completed; Maple 14:15 rebooked; no cancel after the start: OK");

        // time zones: a weekly 09:00 London meeting across the UK clock change (29 March 2026)
        Recurrence london = new Recurrence(LocalDateTime.parse("2026-03-16T09:00"), Duration.ofMinutes(30), 7, 4);
        SeriesResult ldn = svc.bookSeries("emma", "Thames", london, SeriesMode.ALL_OR_NOTHING);
        List<String> inLondon = ldn.booked().stream().map(b -> hhmm(LON, b.when.start())).toList();
        List<String> inBlr = ldn.booked().stream().map(b -> hhmm(BLR, b.when.start())).toList();
        assert inLondon.equals(List.of("09:00", "09:00", "09:00", "09:00")) : inLondon;
        assert inBlr.equals(List.of("14:30", "14:30", "13:30", "13:30")) : inBlr;
        long naive = ldn.booked().get(0).when.start() + 3 * 7 * 24 * 60;                // "add 7 days of minutes" in UTC
        assert hhmm(LON, naive).equals("10:00") && ZonedDateTime.of(LocalDateTime.parse("2026-03-29T12:00"), LON).getDayOfWeek() == DayOfWeek.SUNDAY;
        System.out.println("time zones: London 09:00 every Monday stays 09:00 local; Bengaluru sees 14:30, 14:30, 13:30, 13:30; adding 7x24 hours in UTC would drift to 10:00: OK");
    }

    static void tables() {
        int pairs = 0, legal = 0;
        for (Status from : Status.values())
            for (Status to : Status.values()) {
                Booking b = new Booking("t", "R", "x", new Interval(0, 1), from, null);
                boolean ok;
                try { b.move(to); ok = true; } catch (IllegalStateException e) { ok = false; }
                assert ok == ALLOWED.get(from).contains(to);
                pairs++;
                if (ok) legal++;
            }
        assert pairs == 36 && legal == 6;
        System.out.println("booking table: 36 pairs checked, 6 legal moves: OK");
    }

    static void hotel() {
        Hotel h = new Hotel();
        h.addType(new RoomType("DELUXE", 10, 800000, new PercentOver(10)));      // 10 rooms, sell up to 11
        h.addType(new RoomType("SUITE", 2, 2000000, NO_OVERBOOKING));
        LocalDate d10 = LocalDate.parse("2026-03-10");
        List<Stay> sold = new ArrayList<>();
        for (int i = 0; i < 11; i++) sold.add(h.reserve("g" + i, "DELUXE", d10, d10.plusDays(1)));
        IllegalStateException full = refused(IllegalStateException.class, () -> h.reserve("g11", "DELUXE", d10, d10.plusDays(1)));
        assert full.getMessage().contains("11 of 11");
        // nights are [checkIn, checkOut): leaving on the 10th does not use the night of the 10th
        Stay early = h.reserve("ana", "DELUXE", d10.minusDays(2), d10);
        assert early.nights().size() == 2 && h.types.get("DELUXE").soldOn(d10) == 11;
        // a 3-night stay is all or nothing: the 10th is full, so the 9th and 11th are not taken either
        refused(IllegalStateException.class, () -> h.reserve("bo", "DELUXE", d10.minusDays(1), d10.plusDays(2)));
        assert h.types.get("DELUXE").soldOn(d10.minusDays(1)) == 1 && h.types.get("DELUXE").soldOn(d10.plusDays(1)) == 0;
        // on the night: one no-show and everyone fits; nobody missing and one guest is walked
        assert h.night("DELUXE", d10, 1).equals(new NightReport(11, 10, 10, 0));
        assert h.night("DELUXE", d10, 0).equals(new NightReport(11, 11, 10, 1));
        // cancellation policy: free until 2 days before, then the first night
        assert h.cancel(sold.get(0).id(), LocalDate.parse("2026-03-07")) == 0;
        assert h.cancel(sold.get(1).id(), LocalDate.parse("2026-03-09")) == 800000;
        assert h.types.get("DELUXE").soldOn(d10) == 9;
        h.reserve("g11", "DELUXE", d10, d10.plusDays(1));
        h.reserve("s1", "SUITE", d10, d10.plusDays(3));
        h.reserve("s2", "SUITE", d10, d10.plusDays(1));
        refused(IllegalStateException.class, () -> h.reserve("s3", "SUITE", d10, d10.plusDays(2)));   // no overbooking: 2 of 2 on the 10th
        assert h.types.get("SUITE").soldOn(d10) == 2 && h.types.get("SUITE").soldOn(d10.plusDays(1)) == 1;
        System.out.println("hotel: 10 deluxe rooms with 10% overbooking sell 11 for 10 Mar and refuse a 12th guest; a 3-night stay is all or nothing; 1 no-show fits, 0 no-shows walks 1; cancel free 3 days before, first night 1 day before: OK");
    }

    /* ================= real threads ================= */
    static void raceMeetingRooms() throws InterruptedException {
        AtomicLong now = new AtomicLong(minuteOf(BLR, "2026-03-02T07:00"));
        BookingService svc = new BookingService(now::get, new BookingPolicy(4 * 60, 90), FREE_UNTIL_START, SMALLEST_FIT);
        String[] names = { "Cedar", "Maple", "Oak", "Teak" };
        for (int i = 0; i < names.length; i++) svc.addRoom(new Room(names[i], HQ, 4 + 4 * i, EnumSet.of(Equipment.PROJECTOR)));
        long day = minuteOf(BLR, "2026-03-02T08:00");
        int threads = 16, tries = 3000;
        AtomicInteger ok = new AtomicInteger(), clash = new AtomicInteger(), cancelled = new AtomicInteger(), seriesOk = new AtomicInteger(), checks = new AtomicInteger();
        AtomicBoolean done = new AtomicBoolean();
        List<String> problems = new CopyOnWriteArrayList<>();
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < threads; t++) {
            String who = "u" + t;
            ts.add(new Thread(() -> {
                ThreadLocalRandom r = ThreadLocalRandom.current();
                try { go.await(); } catch (InterruptedException e) { return; }
                List<Booking> mine = new ArrayList<>();
                for (int i = 0; i < tries; i++) {
                    long start = day + r.nextInt(40) * 15L, len = (1 + r.nextInt(6)) * 15L;
                    Interval iv = new Interval(start, start + len);
                    int what = r.nextInt(10);
                    try {
                        if (what < 5) { mine.add(svc.book(who, names[r.nextInt(names.length)], iv)); ok.incrementAndGet(); }
                        else if (what < 7) {
                            Optional<Booking> b = svc.bookBest(who, new SearchCriteria(iv, 1, Set.of(Equipment.PROJECTOR), "HQ"));
                            if (b.isPresent()) { mine.add(b.get()); ok.incrementAndGet(); } else clash.incrementAndGet();
                        } else if (what == 7) {
                            LocalDateTime first = LocalDateTime.ofInstant(Instant.ofEpochSecond(start * 60), BLR);
                            SeriesResult s = svc.bookSeries(who, names[r.nextInt(names.length)], new Recurrence(first, Duration.ofMinutes(len), 1, 3), SeriesMode.ALL_OR_NOTHING);
                            if (s.booked().isEmpty()) clash.incrementAndGet(); else { mine.addAll(s.booked()); seriesOk.incrementAndGet(); }
                        } else if (!mine.isEmpty()) {
                            Booking b = mine.remove(r.nextInt(mine.size()));
                            svc.cancel(b.id); cancelled.incrementAndGet();
                        }
                    } catch (ConflictException e) { clash.incrementAndGet(); }
                }
            }));
        }
        Thread checker = new Thread(() -> {
            while (!done.get()) {
                for (RoomSchedule s : svc.rooms.values()) {
                    s.lock.lock();
                    try { if (s.overlapsInside() != 0) problems.add("overlap in " + s.room.id()); }
                    finally { s.lock.unlock(); }
                }
                checks.incrementAndGet();
            }
        });
        ts.forEach(Thread::start); checker.start();
        go.countDown();
        for (Thread t : ts) t.join();
        done.set(true); checker.join();
        assert problems.isEmpty() : problems.get(0);
        int active = 0;
        for (RoomSchedule s : svc.rooms.values()) {
            List<Booking> list = new ArrayList<>(s.byStart.values());
            for (int i = 0; i < list.size(); i++)
                for (int j = i + 1; j < list.size(); j++)
                    assert !list.get(i).when.overlaps(list.get(j).when) : "two bookings overlap in " + s.room.id() + ": " + list.get(i) + " and " + list.get(j);
            active += list.size();
        }
        long confirmed = svc.bookings.values().stream().filter(b -> b.status == Status.CONFIRMED).count();
        long cancelledAll = svc.bookings.values().stream().filter(b -> b.status == Status.CANCELLED).count();
        assert active == confirmed && cancelledAll == cancelled.get() && svc.bookings.size() == active + cancelledAll;
        assert ok.get() > 0 && clash.get() > 0 && seriesOk.get() > 0;
        System.out.println("threads: " + threads + " x " + tries + " requests on 4 rooms (book, bookBest, 3-day series, cancel), " + checks.get() + " checker passes: "
            + ok.get() + " single bookings, " + seriesOk.get() + " series, " + clash.get() + " refused, " + cancelled.get() + " cancelled; no two active bookings overlap in any room: OK");
    }

    /** The bug, for contrast: "anything clash? then insert" as two steps with no lock around both. Printed, not asserted. */
    static void raceUnsafe() throws InterruptedException {
        java.util.concurrent.ConcurrentSkipListMap<Long, Interval> cal = new java.util.concurrent.ConcurrentSkipListMap<>();
        AtomicInteger doubled = new AtomicInteger();
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < 8; t++) ts.add(new Thread(() -> {
            ThreadLocalRandom r = ThreadLocalRandom.current();
            try { go.await(); } catch (InterruptedException e) { return; }
            for (int i = 0; i < 20000; i++) {
                long st = r.nextInt(200) * 15L;
                Interval iv = new Interval(st, st + 60);
                boolean clash = cal.values().stream().anyMatch(iv::overlaps);          // step 1: check
                if (!clash && cal.putIfAbsent(st, iv) == null) {                      // step 2: insert; someone may have booked in between
                    Map.Entry<Long, Interval> lo = cal.lowerEntry(st), hi = cal.higherEntry(st);
                    if ((lo != null && lo.getValue().overlaps(iv)) || (hi != null && hi.getValue().overlaps(iv))) doubled.incrementAndGet();
                }
                if (r.nextInt(2) == 0) cal.remove(r.nextInt(200) * 15L);
            }
        }));
        ts.forEach(Thread::start);
        go.countDown();
        for (Thread t : ts) t.join();
        System.out.println("for contrast, check then insert with no lock: " + doubled.get() + " bookings overlapped another one in this run (not asserted; usually above 0)");
    }

    static void raceHotel() throws InterruptedException {
        Hotel h = new Hotel();
        h.addType(new RoomType("DELUXE", 20, 800000, new PercentOver(10)));
        LocalDate first = LocalDate.parse("2026-04-01");
        Map<String, Stay> ledger = new ConcurrentHashMap<>();
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < 16; t++) ts.add(new Thread(() -> {
            ThreadLocalRandom r = ThreadLocalRandom.current();
            try { go.await(); } catch (InterruptedException e) { return; }
            List<Stay> mine = new ArrayList<>();
            for (int i = 0; i < 2000; i++) {
                if (r.nextInt(4) == 0 && !mine.isEmpty()) {
                    Stay s = mine.remove(r.nextInt(mine.size()));
                    h.cancel(s.id(), first.minusDays(10)); ledger.remove(s.id());
                    continue;
                }
                LocalDate in = first.plusDays(r.nextInt(14));
                try {
                    Stay s = h.reserve("g", "DELUXE", in, in.plusDays(1 + r.nextInt(3)));
                    mine.add(s); ledger.put(s.id(), s);
                } catch (IllegalStateException full) { /* that week is full */ }
            }
        }));
        ts.forEach(Thread::start);
        go.countDown();
        for (Thread t : ts) t.join();
        RoomType t = h.types.get("DELUXE");
        int limit = t.overbooking.limit(t.rooms), fullNights = 0;
        for (int d = 0; d < 17; d++) {
            LocalDate day = first.plusDays(d);
            long staying = ledger.values().stream().filter(s -> s.nights().contains(day)).count();
            assert t.soldOn(day) == staying && staying <= limit : day + ": sold " + t.soldOn(day) + ", stays " + staying + ", limit " + limit;
            if (staying == limit) fullNights++;
        }
        assert fullNights > 0;
        System.out.println("threads: 16 x 2000 hotel reservations and cancellations on 20 deluxe rooms (limit 22): every night sold = stays that cover it, never above 22; " + fullNights + " nights full: OK");
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        overlapRule();
        flows();
        tables();
        hotel();
        raceMeetingRooms();
        raceHotel();
        raceUnsafe();
        System.out.println("RoomBooking: OK");
    }
}

