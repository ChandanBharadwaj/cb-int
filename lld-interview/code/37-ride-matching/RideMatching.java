import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Predicate;

/* Page 37 · Design ride matching (ride hailing): a rider asks for a ride, the system finds a nearby free driver
   of the right vehicle type, offers the trip, and follows the trip from pickup to drop.
   - Location, Cell, GridIndex  drivers send their location every few seconds; the index keeps each driver in
                                one square cell of a grid and searches ring by ring around the pickup, so it
                                never measures the distance to every driver. Cells are ConcurrentHashMap sets,
                                so location updates and searches run at the same time.
   - Driver                     vehicle type, rating, and a status OFFLINE / AVAILABLE / OFFERED / ON_TRIP that
                                changes only by compare-and-set: claim() is AVAILABLE -> OFFERED in one atomic
                                step, so two requests can never take the same driver.
   - MatchStrategy              nearest by straight line, or fastest by ETA; filters (type, rating, fresh
                                location, not asked before) run first.
   - FarePolicy + decorators    a meter (base + per km + per minute, times a vehicle-type multiplier), wrapped by
                                Surge, Promo and Tolls. surgeX10() is an EXAMPLE demand/supply formula, capped.
   - Quote                      the price shown before booking; it locks the surge and expires.
   - Trip, RULES                the trip state machine as a table; illegal events are refused.
   - RideService                quote, request, offerNext, respond (checks the offer id and expiry), arrive,
                                start, complete, cancel (an example fee rule), and tick() for the timers.
   All times are seconds and all values (rates, timeouts, cell size) are examples, not any company's numbers.
   main() runs the flows, the edge cases, and real-thread tests: many requests for few drivers, two requests for
   one driver, location updates during searches, an accept racing the offer timeout, a cancel racing an accept. */
public class RideMatching {

    // ---- example values ----
    static final double CELL_KM = 1.0;                 // grid cell side
    static final int WANT = 5, MAX_RING = 3;           // stop when 5 candidates are found (plus one ring), at most 3 rings out
    static final long OFFER_TIMEOUT = 15, SEARCH_TIMEOUT = 120, STALE_AFTER = 30, QUOTE_TTL = 120;
    static final long FREE_CANCEL = 120, CANCEL_FEE = 5000; // free for 2 minutes after assignment, then Rs 50
    static final double CITY_KMH = 24;                 // to estimate trip minutes from km for the quote

    // ================= the map and the location index =================
    record Location(double x, double y) {                // km on a flat map; a real system uses latitude and longitude
        double dist(Location o) { return Math.hypot(x - o.x, y - o.y); }
    }

    record Cell(int cx, int cy) {
        static Cell of(Location l) { return new Cell((int) Math.floor(l.x() / CELL_KM), (int) Math.floor(l.y() / CELL_KM)); }
    }

    enum VehicleType {
        MINI(100), SEDAN(130), XL(180);                  // fare multiplier in percent (example values)
        final int pct;
        VehicleType(int pct) { this.pct = pct; }
    }

    enum DriverStatus { OFFLINE, AVAILABLE, OFFERED, ON_TRIP }

    static final class Driver {
        final String id;
        final VehicleType type;
        final double rating, speedKmh;
        final AtomicReference<DriverStatus> status = new AtomicReference<>(DriverStatus.OFFLINE);
        volatile Location at;
        volatile long seenAt;
        Driver(String id, VehicleType type, double rating, double speedKmh) {
            this.id = id; this.type = type; this.rating = rating; this.speedKmh = speedKmh;
        }
        /** The only way to take a free driver: AVAILABLE -> OFFERED in one atomic step. */
        boolean claim() { return status.compareAndSet(DriverStatus.AVAILABLE, DriverStatus.OFFERED); }
        void release() { status.compareAndSet(DriverStatus.OFFERED, DriverStatus.AVAILABLE); }
        boolean fresh(long now) { return now - seenAt <= STALE_AFTER; }
        @Override public String toString() { return id; }
    }

    record SearchResult(List<Driver> drivers, int rings, int cellsLooked) {}

    /** A grid of square cells. Each cell holds the drivers whose last location is inside it. */
    static final class GridIndex {
        final ConcurrentHashMap<Cell, Set<Driver>> cells = new ConcurrentHashMap<>();

        /** A location update. Moves the driver to a new cell only when it crossed a cell edge. */
        void update(Driver d, Location to, long now) {
            synchronized (d) {                                    // one driver's updates apply in order
                Location from = d.at;
                d.at = to;
                d.seenAt = now;
                Cell a = from == null ? null : Cell.of(from), b = Cell.of(to);
                if (b.equals(a)) return;                          // most updates: same cell, nothing to move
                cells.computeIfAbsent(b, c -> ConcurrentHashMap.newKeySet()).add(d);   // add first, then remove:
                if (a != null) cells.get(a).remove(d);            // a search may see the driver twice, never zero times
            }
        }

        void remove(Driver d) {
            synchronized (d) {
                if (d.at != null) { Set<Driver> s = cells.get(Cell.of(d.at)); if (s != null) s.remove(d); }
            }
        }

        /** Ring 0 is the pickup's cell, ring 1 the 8 cells around it, ring 2 the 16 around those, and so on.
            Stops one ring after it has `want` candidates: a driver just over the edge of the next ring can be
            nearer than one in the far corner of this ring. */
        SearchResult nearby(Location p, int want, int maxRing, Predicate<Driver> ok) {
            Cell c = Cell.of(p);
            Set<Driver> found = new LinkedHashSet<>();            // a set: a moving driver may be in two cells for a moment
            int enoughAt = -1, rings = 0, looked = 0;
            for (int r = 0; r <= maxRing; r++) {
                for (int dx = -r; dx <= r; dx++)
                    for (int dy = -r; dy <= r; dy++) {
                        if (Math.max(Math.abs(dx), Math.abs(dy)) != r) continue;   // only the ring's edge
                        looked++;
                        Set<Driver> s = cells.get(new Cell(c.cx() + dx, c.cy() + dy));
                        if (s != null) for (Driver d : s) if (ok.test(d)) found.add(d);   // weakly consistent: no exception
                    }
                rings = r + 1;
                if (enoughAt < 0 && found.size() >= want) enoughAt = r;
                if (enoughAt >= 0 && r >= enoughAt + 1) break;
            }
            return new SearchResult(new ArrayList<>(found), rings, looked);
        }

        int countIn(Cell c, Predicate<Driver> ok) {
            Set<Driver> s = cells.get(c);
            int n = 0;
            if (s != null) for (Driver d : s) if (ok.test(d)) n++;
            return n;
        }
    }

    // ================= matching strategy =================
    interface MatchStrategy { List<Driver> rank(Location pickup, List<Driver> candidates); }

    /** Straight-line distance: easy to explain, ignores roads and traffic. */
    static final class Nearest implements MatchStrategy {
        public List<Driver> rank(Location p, List<Driver> ds) {
            List<Driver> out = new ArrayList<>(ds);
            out.sort(Comparator.comparingDouble(d -> d.at.dist(p)));
            return out;
        }
    }

    /** Estimated time to reach the pickup. Here distance / the driver's current speed; a maps service in real life. */
    static final class FastestEta implements MatchStrategy {
        public List<Driver> rank(Location p, List<Driver> ds) {
            List<Driver> out = new ArrayList<>(ds);
            out.sort(Comparator.comparingDouble(d -> etaMinutes(d, p)));
            return out;
        }
    }

    static double etaMinutes(Driver d, Location p) { return d.at.dist(p) / d.speedKmh * 60; }

    // ================= pricing: a meter wrapped by decorators =================
    record TripFacts(VehicleType type, double km, double minutes) {}

    record Fare(long paise, List<String> lines) {
        Fare then(long newPaise, String line) {
            List<String> l = new ArrayList<>(lines);
            l.add(line);
            return new Fare(newPaise, l);
        }
    }

    interface FarePolicy { Fare price(TripFacts t); }

    /** Base + per km + per minute, times the vehicle-type multiplier. Example rates. */
    static final class MeterFare implements FarePolicy {
        final long base, perKm, perMin;
        MeterFare(long base, long perKm, long perMin) { this.base = base; this.perKm = perKm; this.perMin = perMin; }
        public Fare price(TripFacts t) {
            long meter = base + Math.round(perKm * t.km()) + Math.round(perMin * t.minutes());
            long p = meter * t.type().pct / 100;
            return new Fare(p, List.of("meter " + rs(meter) + " x " + t.type() + " " + t.type().pct + "% = " + rs(p)));
        }
    }

    static final class Surge implements FarePolicy {
        final FarePolicy inner; final int x10;
        Surge(FarePolicy inner, int x10) { this.inner = inner; this.x10 = x10; }
        public Fare price(TripFacts t) {
            Fare f = inner.price(t);
            if (x10 == 10) return f;
            long p = (f.paise() * x10 + 5) / 10;
            return f.then(p, "surge x" + (x10 / 10) + "." + (x10 % 10) + " = " + rs(p));
        }
    }

    static final class Promo implements FarePolicy {
        final FarePolicy inner; final int pct; final long cap;
        Promo(FarePolicy inner, int pct, long cap) { this.inner = inner; this.pct = pct; this.cap = cap; }
        public Fare price(TripFacts t) {
            Fare f = inner.price(t);
            long off = Math.min(cap, f.paise() * pct / 100);
            return f.then(f.paise() - off, "promo -" + rs(off) + " = " + rs(f.paise() - off));
        }
    }

    /** Added last, so surge and promos never change a toll. */
    static final class Tolls implements FarePolicy {
        final FarePolicy inner; final long toll;
        Tolls(FarePolicy inner, long toll) { this.inner = inner; this.toll = toll; }
        public Fare price(TripFacts t) {
            Fare f = inner.price(t);
            return f.then(f.paise() + toll, "toll +" + rs(toll) + " = " + rs(f.paise() + toll));
        }
    }

    /** EXAMPLE surge rule, in tenths: 1.0 while supply covers demand, then 1 + 0.5 x (demand/supply - 1),
        rounded to 0.1 and capped at 2.5. Real companies use their own models; this one is for the interview. */
    static int surgeX10(int demand, int supply) {
        if (demand <= supply) return 10;
        if (supply == 0) return 25;
        int x10 = 10 + (5 * (demand - supply) + supply / 2) / supply;
        return Math.min(25, x10);
    }

    record Quote(String id, String riderId, VehicleType type, Location pickup, Location drop,
                 int surgeX10, long estimate, long expiresAt) {}

    // ================= the trip state machine =================
    enum TripStatus {
        REQUESTED, DRIVER_ASSIGNED, DRIVER_ARRIVED, IN_PROGRESS, COMPLETED, CANCELLED, NO_DRIVER_FOUND;
        boolean isFinal() { return this == COMPLETED || this == CANCELLED || this == NO_DRIVER_FOUND; }
    }
    enum TripEvent { ASSIGN, ARRIVE, START, COMPLETE, CANCEL, GIVE_UP }
    enum Actor { RIDER, DRIVER, SYSTEM }

    record Rule(TripStatus from, TripEvent event, TripStatus to, Set<Actor> who) {}

    static final List<Rule> RULES = List.of(
            new Rule(TripStatus.REQUESTED, TripEvent.ASSIGN, TripStatus.DRIVER_ASSIGNED, EnumSet.of(Actor.SYSTEM)),
            new Rule(TripStatus.REQUESTED, TripEvent.GIVE_UP, TripStatus.NO_DRIVER_FOUND, EnumSet.of(Actor.SYSTEM)),
            new Rule(TripStatus.REQUESTED, TripEvent.CANCEL, TripStatus.CANCELLED, EnumSet.of(Actor.RIDER)),
            new Rule(TripStatus.DRIVER_ASSIGNED, TripEvent.ARRIVE, TripStatus.DRIVER_ARRIVED, EnumSet.of(Actor.DRIVER)),
            new Rule(TripStatus.DRIVER_ASSIGNED, TripEvent.CANCEL, TripStatus.CANCELLED, EnumSet.of(Actor.RIDER, Actor.DRIVER)),
            new Rule(TripStatus.DRIVER_ARRIVED, TripEvent.START, TripStatus.IN_PROGRESS, EnumSet.of(Actor.DRIVER)),
            new Rule(TripStatus.DRIVER_ARRIVED, TripEvent.CANCEL, TripStatus.CANCELLED, EnumSet.of(Actor.RIDER, Actor.DRIVER)),
            new Rule(TripStatus.IN_PROGRESS, TripEvent.COMPLETE, TripStatus.COMPLETED, EnumSet.of(Actor.DRIVER)));

    static Rule find(TripStatus from, TripEvent e) {
        for (Rule r : RULES) if (r.from() == from && r.event() == e) return r;
        return null;
    }

    /** EXAMPLE fee rule: free while searching and for 2 minutes after a driver is assigned; Rs 50 after that or
        once the driver has arrived. A driver who cancels never costs the rider anything. */
    static long cancelFee(Actor who, TripStatus at, long sinceAssigned) {
        if (who != Actor.RIDER) return 0;
        if (at == TripStatus.DRIVER_ARRIVED) return CANCEL_FEE;
        if (at == TripStatus.DRIVER_ASSIGNED && sinceAssigned > FREE_CANCEL) return CANCEL_FEE;
        return 0;
    }

    record Offer(long id, String tripId, String driverId, long expiresAt) {}

    static final class Trip {
        final String id, riderId;
        final Quote quote;
        final long requestedAt;
        final Set<String> asked = ConcurrentHashMap.newKeySet();
        volatile TripStatus status = TripStatus.REQUESTED;   // written under synchronized (this)
        String driverId;
        Offer offer;
        long version = 1, assignedAt, fee, fare;
        Trip(String id, String riderId, Quote q, long now) { this.id = id; this.riderId = riderId; this.quote = q; this.requestedAt = now; }
    }

    record Result(boolean ok, String msg, String id) {
        static Result yes(String msg, String id) { return new Result(true, msg, id); }
        static Result no(String msg) { return new Result(false, msg, null); }
    }

    // ================= the service =================
    static final class RideService {
        final Map<String, Driver> drivers = new ConcurrentHashMap<>();
        final Map<String, Trip> trips = new ConcurrentHashMap<>();
        final Map<String, Quote> quotes = new ConcurrentHashMap<>();
        final GridIndex index = new GridIndex();
        final AtomicLong seq = new AtomicLong();
        final MatchStrategy strategy;
        final double minRating;
        final FarePolicy meter = new MeterFare(4000, 1000, 150);   // Rs 40 + Rs 10/km + Rs 1.50/min (examples)

        RideService(MatchStrategy strategy, double minRating) { this.strategy = strategy; this.minRating = minRating; }

        Driver addDriver(String id, VehicleType t, double rating, double kmh) {
            Driver d = new Driver(id, t, rating, kmh);
            drivers.put(id, d);
            return d;
        }
        void goOnline(String id, Location at, long now) {
            Driver d = drivers.get(id);
            index.update(d, at, now);
            d.status.compareAndSet(DriverStatus.OFFLINE, DriverStatus.AVAILABLE);
        }
        void updateLocation(String id, Location at, long now) { index.update(drivers.get(id), at, now); }

        boolean freeHere(Driver d, long now) { return d.status.get() == DriverStatus.AVAILABLE && d.fresh(now); }

        /** Demand and supply in the pickup's cell and the 8 around it. */
        int[] demandSupply(Location p, long now) {
            Cell c = Cell.of(p);
            int demand = 0, supply = 0;
            for (Trip t : trips.values())
                if (Math.abs(Cell.of(t.quote.pickup()).cx() - c.cx()) <= 1 && Math.abs(Cell.of(t.quote.pickup()).cy() - c.cy()) <= 1
                        && t.status == TripStatus.REQUESTED) demand++;
            for (int dx = -1; dx <= 1; dx++)
                for (int dy = -1; dy <= 1; dy++) supply += index.countIn(new Cell(c.cx() + dx, c.cy() + dy), d -> freeHere(d, now));
            return new int[]{demand + 1, supply};          // + 1: this rider is asking too
        }

        FarePolicy policy(int surgeX10) { return new Surge(meter, surgeX10); }

        Quote quote(String riderId, Location pickup, Location drop, VehicleType type, long now) {
            int[] ds = demandSupply(pickup, now);
            int sx = surgeX10(ds[0], ds[1]);
            double km = pickup.dist(drop);
            Fare f = policy(sx).price(new TripFacts(type, km, km / CITY_KMH * 60));
            Quote q = new Quote("q" + seq.incrementAndGet(), riderId, type, pickup, drop, sx, f.paise(), now + QUOTE_TTL);
            quotes.put(q.id(), q);
            return q;
        }

        /** The rider books the price they were shown. An old quote is refused, so the price cannot change silently. */
        Result request(String riderId, String quoteId, long now) {
            Quote q = quotes.get(quoteId);
            if (q == null || !q.riderId().equals(riderId)) return Result.no("no such quote for " + riderId);
            if (now >= q.expiresAt()) return Result.no("the quote expired: ask for a new price");
            if (quotes.remove(quoteId) == null) return Result.no("this quote was already used");   // one trip per quote
            Trip t = new Trip("t" + seq.incrementAndGet(), riderId, q, now);
            trips.put(t.id, t);
            offerNext(t, now);
            return Result.yes("searching", t.id);
        }

        boolean eligible(Driver d, Trip t, long now) {
            return d.type == t.quote.type() && d.rating >= minRating && freeHere(d, now) && !t.asked.contains(d.id);
        }

        /** Finds candidates ring by ring, ranks them, and claims the first one still free. One open offer per trip. */
        Optional<Offer> offerNext(Trip t, long now) {
            synchronized (t) { if (t.status != TripStatus.REQUESTED || t.offer != null) return Optional.empty(); }
            SearchResult sr = index.nearby(t.quote.pickup(), WANT, MAX_RING, d -> eligible(d, t, now));
            for (Driver d : strategy.rank(t.quote.pickup(), sr.drivers())) {
                if (!d.claim()) continue;                            // another trip took this driver a moment ago
                synchronized (t) {
                    if (t.status != TripStatus.REQUESTED || t.offer != null) { d.release(); return Optional.empty(); }
                    t.offer = new Offer(seq.incrementAndGet(), t.id, d.id, now + OFFER_TIMEOUT);
                    t.asked.add(d.id);
                    return Optional.of(t.offer);
                }
            }
            return Optional.empty();                                 // nobody free nearby: try again on the next tick
        }

        /** Moves the trip by the table. The caller holds the trip's lock. */
        Result move(Trip t, TripEvent e, Actor who, String whoId) {
            Rule rule = find(t.status, e);
            if (rule == null) return Result.no("no " + e + " from " + t.status);
            if (!rule.who().contains(who)) return Result.no(who + " may not " + e + " (only " + rule.who() + ")");
            if (who == Actor.DRIVER && !whoId.equals(t.driverId)) return Result.no(whoId + " is not this trip's driver");
            TripStatus from = t.status;
            t.status = rule.to();
            t.version++;
            return Result.yes(from + " -> " + t.status, t.id);
        }

        /** The driver answers an offer. Only the open offer, by its id, before it expires, counts. */
        Result respond(String driverId, String tripId, long offerId, boolean accept, long now) {
            Trip t = trips.get(tripId);
            Driver d = drivers.get(driverId);
            Result r;
            synchronized (t) {
                Offer o = t.offer;
                if (o == null || o.id() != offerId || !o.driverId().equals(driverId))
                    return Result.no("offer " + offerId + " is no longer open");
                if (now >= o.expiresAt()) { expire(t, now); r = Result.no("the offer expired"); }
                else {
                    t.offer = null;
                    if (!accept) { d.release(); r = Result.yes(driverId + " declined", t.id); }
                    else {
                        d.status.compareAndSet(DriverStatus.OFFERED, DriverStatus.ON_TRIP);
                        t.driverId = driverId;
                        t.assignedAt = now;
                        return move(t, TripEvent.ASSIGN, Actor.SYSTEM, "matcher");
                    }
                }
            }
            offerNext(t, now);                                       // outside the lock: look for the next driver
            return r;
        }

        /** Withdraws an offer that ran out. The caller holds the trip's lock. */
        void expire(Trip t, long now) {
            if (t.offer != null && now >= t.offer.expiresAt()) {
                drivers.get(t.offer.driverId()).release();
                t.offer = null;
            }
        }

        Result driverEvent(String tripId, String driverId, TripEvent e) {
            Trip t = trips.get(tripId);
            synchronized (t) { return move(t, e, Actor.DRIVER, driverId); }
        }

        /** The driver ends the trip. The final fare uses the real distance and time with the surge locked at quote time. */
        Result complete(String tripId, String driverId, double km, double minutes) {
            Trip t = trips.get(tripId);
            synchronized (t) {
                Result r = move(t, TripEvent.COMPLETE, Actor.DRIVER, driverId);
                if (!r.ok()) return r;
                t.fare = policy(t.quote.surgeX10()).price(new TripFacts(t.quote.type(), km, minutes)).paise();
                drivers.get(driverId).status.compareAndSet(DriverStatus.ON_TRIP, DriverStatus.AVAILABLE);
                return Result.yes(r.msg() + ", fare " + rs(t.fare), t.id);
            }
        }

        Result cancel(String tripId, Actor who, String whoId, long now) {
            Trip t = trips.get(tripId);
            synchronized (t) {
                if (who == Actor.RIDER && !t.riderId.equals(whoId)) return Result.no(whoId + " is not this trip's rider");
                TripStatus at = t.status;
                Result r = move(t, TripEvent.CANCEL, who, whoId);
                if (!r.ok()) return r;
                t.fee = cancelFee(who, at, now - t.assignedAt);
                if (t.offer != null) { drivers.get(t.offer.driverId()).release(); t.offer = null; }
                if (t.driverId != null) drivers.get(t.driverId).status.compareAndSet(DriverStatus.ON_TRIP, DriverStatus.AVAILABLE);
                return Result.yes(r.msg() + ", fee " + rs(t.fee), t.id);
            }
        }

        /** The timers: expired offers move on, long searches give up, silent drivers go offline. */
        void tick(long now) {
            for (Trip t : trips.values()) {
                boolean look;
                synchronized (t) {
                    expire(t, now);
                    if (t.status == TripStatus.REQUESTED && t.offer == null && now - t.requestedAt >= SEARCH_TIMEOUT)
                        move(t, TripEvent.GIVE_UP, Actor.SYSTEM, "timer");
                    look = t.status == TripStatus.REQUESTED && t.offer == null;
                }
                if (look) offerNext(t, now);
            }
            for (Driver d : drivers.values())
                if (!d.fresh(now) && d.status.compareAndSet(DriverStatus.AVAILABLE, DriverStatus.OFFLINE)) index.remove(d);
        }

        Trip trip(String id) { return trips.get(id); }
    }

    static String rs(long paise) { return String.format("Rs %d.%02d", paise / 100, paise % 100); }

    // ================= demo and checks =================
    static RideService city(MatchStrategy s) {
        RideService rs = new RideService(s, 4.5);
        rs.addDriver("ravi", VehicleType.MINI, 4.8, 12);      // 0.6 km away, stuck in traffic
        rs.addDriver("meena", VehicleType.MINI, 4.9, 30);     // 1.3 km away, clear road
        rs.addDriver("arjun", VehicleType.SEDAN, 4.7, 30);
        rs.addDriver("sara", VehicleType.XL, 4.6, 30);
        rs.addDriver("kiran", VehicleType.MINI, 4.2, 30);     // rated below 4.5
        rs.goOnline("ravi", new Location(5.6, 5.0), 0);
        rs.goOnline("meena", new Location(4.0, 4.2), 0);
        rs.goOnline("arjun", new Location(6.5, 6.5), 0);
        rs.goOnline("sara", new Location(7.4, 3.2), 0);
        rs.goOnline("kiran", new Location(5.2, 5.1), 0);
        return rs;
    }

    static final Location PICKUP = new Location(5.0, 5.0), DROP = new Location(11.0, 13.0);

    static void flows() {
        // happy path
        RideService s = city(new Nearest());
        Quote q = s.quote("asha", PICKUP, DROP, VehicleType.MINI, 0);
        assert q.surgeX10() == 10 : q;                                  // 1 request, 3 free minis nearby
        assert q.estimate() == 4000 + 10000 + 3750 : rs(q.estimate());   // 10 km, 25 min at 24 km/h
        Result r = s.request("asha", q.id(), 5);
        Trip t = s.trip(r.id());
        assert t.offer != null && t.offer.driverId().equals("ravi") : t.offer;   // kiran is nearer but rated 4.2
        assert s.drivers.get("ravi").status.get() == DriverStatus.OFFERED;
        assert s.respond("ravi", t.id, t.offer.id(), true, 10).ok();
        assert t.status == TripStatus.DRIVER_ASSIGNED && "ravi".equals(t.driverId);
        assert s.driverEvent(t.id, "ravi", TripEvent.ARRIVE).ok();
        assert s.driverEvent(t.id, "ravi", TripEvent.START).ok();
        r = s.complete(t.id, "ravi", 11.0, 30);
        assert r.ok() && t.status == TripStatus.COMPLETED && t.fare == 4000 + 11000 + 4500 : r;
        assert s.drivers.get("ravi").status.get() == DriverStatus.AVAILABLE;
        System.out.println("happy path: quote " + rs(q.estimate()) + ", offered to ravi (kiran is nearer but rated 4.2), "
                + "REQUESTED -> DRIVER_ASSIGNED -> DRIVER_ARRIVED -> IN_PROGRESS -> COMPLETED, fare " + rs(t.fare) + ": OK");

        // strategies: the same candidates, a different order
        Driver ravi = s.drivers.get("ravi"), meena = s.drivers.get("meena");
        List<Driver> both = List.of(ravi, meena);
        assert new Nearest().rank(PICKUP, both).get(0) == ravi;
        assert new FastestEta().rank(PICKUP, both).get(0) == meena;      // 2.6 min against 3.0 min
        RideService e = city(new FastestEta());
        Trip te = e.trip(e.request("asha", e.quote("asha", PICKUP, DROP, VehicleType.MINI, 0).id(), 0).id());
        assert te.offer.driverId().equals("meena");
        System.out.println("strategies: nearest offers ravi (0.60 km), fastest ETA offers meena ("
                + String.format("%.1f", etaMinutes(meena, PICKUP)) + " min vs " + String.format("%.1f", etaMinutes(ravi, PICKUP)) + " min): OK");

        // filters: vehicle type
        Trip tx = s.trip(s.request("bo", s.quote("bo", PICKUP, DROP, VehicleType.XL, 20).id(), 20).id());
        assert tx.offer.driverId().equals("sara");

        // decline, timeout, nobody left, give up
        RideService f = city(new Nearest());
        Trip tf = f.trip(f.request("asha", f.quote("asha", PICKUP, DROP, VehicleType.MINI, 0).id(), 0).id());
        long first = tf.offer.id();
        assert f.respond("ravi", tf.id, first, false, 3).ok();          // ravi declines
        assert tf.offer.driverId().equals("meena") && f.drivers.get("ravi").status.get() == DriverStatus.AVAILABLE;
        long second = tf.offer.id();
        f.updateLocation("ravi", new Location(5.6, 5.0), 10);
        f.updateLocation("meena", new Location(4.0, 4.2), 10);
        f.tick(3 + OFFER_TIMEOUT);                                       // meena never answers
        assert tf.offer == null && f.drivers.get("meena").status.get() == DriverStatus.AVAILABLE;
        Result late = f.respond("meena", tf.id, second, true, 20);
        assert !late.ok() && tf.status == TripStatus.REQUESTED : late;   // a late accept is refused
        Result old = f.respond("ravi", tf.id, first, true, 20);
        assert !old.ok() : old;                                          // an old offer id is refused
        f.tick(SEARCH_TIMEOUT);
        assert tf.status == TripStatus.NO_DRIVER_FOUND : tf.status;
        System.out.println("offers: ravi declines -> meena; meena silent 15 s -> withdrawn; late and old accepts refused; "
                + "nobody left after 120 s -> NO_DRIVER_FOUND: OK");

        // stale locations
        RideService g = city(new Nearest());
        g.updateLocation("meena", new Location(4.0, 4.2), 40);
        g.updateLocation("sara", new Location(7.4, 3.2), 40);
        g.updateLocation("arjun", new Location(6.5, 6.5), 40);
        g.updateLocation("kiran", new Location(5.2, 5.1), 40);
        Trip tg = g.trip(g.request("asha", g.quote("asha", PICKUP, DROP, VehicleType.MINI, 40).id(), 40).id());
        assert tg.offer.driverId().equals("meena") : tg.offer;           // ravi last spoke at 0: stale
        g.tick(45);
        assert g.drivers.get("ravi").status.get() == DriverStatus.OFFLINE;
        assert g.index.countIn(Cell.of(new Location(5.6, 5.0)), d -> d.id.equals("ravi")) == 0;
        System.out.println("stale: ravi silent for 40 s is skipped, then set OFFLINE and removed from the index: OK");
    }

    static void ringSearch() {
        GridIndex ix = new GridIndex();
        Location p = new Location(5.5, 5.5);
        int n = 0;
        for (double[] xy : new double[][]{{5.2, 5.8}, {6.4, 5.5}, {3.9, 6.6}, {8.1, 5.0}, {5.5, 2.2}, {8.6, 8.7}, {1.2, 1.1}}) {
            Driver d = new Driver("d" + n++, VehicleType.MINI, 5, 30);
            d.status.set(DriverStatus.AVAILABLE);
            ix.update(d, new Location(xy[0], xy[1]), 0);
        }
        SearchResult one = ix.nearby(p, 1, 3, d -> true);
        assert one.rings() == 2 && one.cellsLooked() == 9 && one.drivers().size() == 2 : one;
        SearchResult two = ix.nearby(p, 2, 3, d -> true);
        assert two.rings() == 3 && two.cellsLooked() == 25 && two.drivers().size() == 3 : two;
        SearchResult all = ix.nearby(p, 50, 3, d -> true);
        assert all.rings() == 4 && all.cellsLooked() == 49 && all.drivers().size() == 6 : all;   // (1.2, 1.1) is 4 rings out
        Driver d0 = ix.cells.get(new Cell(5, 5)).iterator().next();
        ix.update(d0, new Location(5.4, 5.9), 1);                       // same cell: nothing moves
        ix.update(d0, new Location(6.1, 5.9), 2);                       // crossed an edge: moves
        assert !ix.cells.get(new Cell(5, 5)).contains(d0) && ix.cells.get(new Cell(6, 5)).contains(d0);
        System.out.println("rings: want 1 -> 2 rings, 9 cells, 2 found; want 2 -> 3 rings, 25 cells, 3 found; everything -> 4 rings, 49 cells, 6 found, "
                + "the driver 4 rings out is never found; a move across an edge changes cell: OK");
    }

    static void rulesAndMoney() {
        RideService s = city(new Nearest());
        Trip t = s.trip(s.request("asha", s.quote("asha", PICKUP, DROP, VehicleType.MINI, 0).id(), 0).id());
        assert !s.driverEvent(t.id, "ravi", TripEvent.START).ok();       // no driver yet
        s.respond("ravi", t.id, t.offer.id(), true, 1);
        assert !s.driverEvent(t.id, "ravi", TripEvent.START).ok();       // must arrive first
        assert !s.driverEvent(t.id, "meena", TripEvent.ARRIVE).ok();     // not this trip's driver
        synchronized (t) { assert !s.move(t, TripEvent.ARRIVE, Actor.RIDER, "asha").ok(); }
        s.driverEvent(t.id, "ravi", TripEvent.ARRIVE);
        s.driverEvent(t.id, "ravi", TripEvent.START);
        assert !s.cancel(t.id, Actor.RIDER, "asha", 50).ok();            // no cancel once the ride started
        s.complete(t.id, "ravi", 3, 10);
        assert !s.complete(t.id, "ravi", 3, 10).ok();                    // twice
        assert !s.cancel(t.id, Actor.RIDER, "asha", 60).ok();            // final
        // every (status, event) pair not in the table is refused
        int refused = 0;
        for (TripStatus st : TripStatus.values())
            for (TripEvent ev : TripEvent.values()) {
                Trip x = new Trip("x", "r", null, 0);
                x.status = st;
                boolean legal = find(st, ev) != null;
                Result rr = s.move(x, ev, Actor.SYSTEM, "s");
                if (!legal) { assert !rr.ok(); refused++; }
            }
        assert refused == 7 * 6 - RULES.size();

        // cancellation fees (example rule)
        long[] fees = new long[4];
        String[] who = {"asha", "asha", "asha", "ravi"};
        for (int i = 0; i < 4; i++) {
            RideService c = city(new Nearest());
            Trip tc = c.trip(c.request("asha", c.quote("asha", PICKUP, DROP, VehicleType.MINI, 0).id(), 0).id());
            if (i > 0) c.respond("ravi", tc.id, tc.offer.id(), true, 10);
            if (i == 3) c.driverEvent(tc.id, "ravi", TripEvent.ARRIVE);
            long at = i == 1 ? 60 : 400;
            Result rr = c.cancel(tc.id, i == 3 ? Actor.DRIVER : Actor.RIDER, who[i], at);
            assert rr.ok() && tc.status == TripStatus.CANCELLED : rr;
            assert c.drivers.get("ravi").status.get() == DriverStatus.AVAILABLE;
            fees[i] = tc.fee;
        }
        assert fees[0] == 0 && fees[1] == 0 && fees[2] == CANCEL_FEE && fees[3] == 0 : java.util.Arrays.toString(fees);

        // quotes
        Quote q = s.quote("bo", PICKUP, DROP, VehicleType.SEDAN, 1000);
        assert !s.request("bo", q.id(), 1000 + QUOTE_TTL).ok();         // expired
        assert !s.request("cy", q.id(), 1001).ok();                      // someone else's
        assert s.request("bo", q.id(), 1001).ok();
        assert !s.request("bo", q.id(), 1002).ok();                      // used once

        // surge (example formula) and decorator order
        assert surgeX10(0, 0) == 10 && surgeX10(4, 4) == 10 && surgeX10(6, 4) == 13 && surgeX10(12, 4) == 20;
        assert surgeX10(20, 2) == 25 && surgeX10(3, 0) == 25;
        TripFacts tf = new TripFacts(VehicleType.SEDAN, 10, 30);         // meter 40 + 100 + 45 = Rs 185, sedan x1.3 = Rs 240.50
        FarePolicy chain = new Tolls(new Promo(new Surge(new MeterFare(4000, 1000, 150), 15), 20, 5000), 6000);
        Fare fare = chain.price(tf);
        assert fare.paise() == 24050 * 15 / 10 - 5000 + 6000 : fare;     // 360.75 - 50 (cap) + 60 = Rs 370.75
        FarePolicy wrong = new Surge(new Tolls(new MeterFare(4000, 1000, 150), 6000), 15);
        assert wrong.price(tf).paise() == (24050 + 6000) * 15 / 10;      // surging the toll: Rs 450.75
        System.out.println("rules: " + refused + " illegal (status, event) pairs refused; wrong driver, rider as driver, start before arrive: OK");
        System.out.println("fees: searching Rs 0, 1 min after assign Rs 0, after arrival " + rs(CANCEL_FEE) + ", driver cancels Rs 0: OK");
        System.out.println("quotes: expired, someone else's and reused quotes refused: OK");
        System.out.println("pricing: surge 4/4 -> 1.0, 6/4 -> 1.3, 12/4 -> 2.0, 20/2 -> 2.5 (cap); " + fare.lines() + ": OK");
    }

    // ---- real-thread tests ----
    static boolean runAll(List<Runnable> jobs) throws InterruptedException {
        CyclicBarrier start = new CyclicBarrier(jobs.size());
        AtomicReference<Throwable> err = new AtomicReference<>();
        List<Thread> ts = new ArrayList<>();
        for (Runnable j : jobs) {
            Thread th = new Thread(() -> {
                try { start.await(); j.run(); } catch (Throwable e) { err.compareAndSet(null, e); }
            });
            ts.add(th);
            th.start();
        }
        for (Thread th : ts) th.join();
        if (err.get() != null) throw new AssertionError(err.get());
        return true;
    }

    static void concurrency() throws InterruptedException {
        // 1. many requests, few drivers, all in one spot
        RideService s = new RideService(new Nearest(), 0);
        for (int i = 0; i < 100; i++) { s.addDriver("d" + i, VehicleType.MINI, 5, 30); s.goOnline("d" + i, new Location(5.5, 5.5), 0); }
        List<String> ids = Collections.synchronizedList(new ArrayList<>());
        List<Runnable> jobs = new ArrayList<>();
        for (int th = 0; th < 8; th++) {
            int me = th;
            jobs.add(() -> {
                for (int i = 0; i < 50; i++) {
                    String rider = "r" + me + "-" + i;
                    ids.add(s.request(rider, s.quote(rider, new Location(5.4, 5.6), DROP, VehicleType.MINI, 1).id(), 1).id());
                }
            });
        }
        runAll(jobs);
        Set<String> offered = new HashSet<>();
        int withOffer = 0;
        for (String id : ids) { Offer o = s.trip(id).offer; if (o != null) { withOffer++; assert offered.add(o.driverId()) : "driver offered twice: " + o.driverId(); } }
        assert withOffer == 100 && offered.size() == 100 : withOffer;
        for (Driver d : s.drivers.values()) assert d.status.get() == DriverStatus.OFFERED;
        System.out.println("threads: 400 requests on 8 threads, 100 drivers: 100 offers, no driver offered twice: OK");

        // 2. two requests, one driver, at the same instant, 500 times
        int wins = 0;
        for (int round = 0; round < 500; round++) {
            RideService one = new RideService(new Nearest(), 0);
            one.addDriver("solo", VehicleType.MINI, 5, 30);
            one.goOnline("solo", PICKUP, 0);
            Quote qa = one.quote("a", PICKUP, DROP, VehicleType.MINI, 0), qb = one.quote("b", PICKUP, DROP, VehicleType.MINI, 0);
            String[] t = new String[2];
            runAll(List.of(() -> t[0] = one.request("a", qa.id(), 1).id(), () -> t[1] = one.request("b", qb.id(), 1).id()));
            int n = (one.trip(t[0]).offer != null ? 1 : 0) + (one.trip(t[1]).offer != null ? 1 : 0);
            assert n == 1 : "round " + round + ": " + n + " offers for one driver";
            wins++;
        }
        System.out.println("threads: 2 requests for 1 driver at once, " + wins + " rounds: exactly one offer each time: OK");

        // 3. location updates while searches read the index
        RideService m = new RideService(new Nearest(), 0);
        for (int i = 0; i < 200; i++) { m.addDriver("m" + i, VehicleType.MINI, 5, 30); m.goOnline("m" + i, new Location(5, 5), 0); }
        AtomicBoolean moving = new AtomicBoolean(true);
        AtomicInteger moves = new AtomicInteger(), searches = new AtomicInteger();
        List<Runnable> mix = new ArrayList<>();
        for (int th = 0; th < 4; th++) {
            int me = th;
            mix.add(() -> {
                Random rnd = new Random(me);
                for (int i = 0; i < 25_000; i++) {
                    String id = "m" + (me * 50 + rnd.nextInt(50));       // each mover owns 50 drivers
                    m.updateLocation(id, new Location(rnd.nextDouble() * 10, rnd.nextDouble() * 10), 1);
                    moves.incrementAndGet();
                }
                moving.set(false);
            });
            mix.add(() -> {
                Random rnd = new Random(100 + me);
                while (moving.get()) {
                    Location p = new Location(rnd.nextDouble() * 10, rnd.nextDouble() * 10);
                    SearchResult sr = m.index.nearby(p, 5, 3, d -> true);
                    assert new HashSet<>(sr.drivers()).size() == sr.drivers().size();
                    searches.incrementAndGet();
                }
            });
        }
        runAll(mix);
        Map<Driver, Integer> seen = new java.util.HashMap<>();
        m.index.cells.forEach((c, set) -> set.forEach(d -> { seen.merge(d, 1, Integer::sum); assert Cell.of(d.at).equals(c) : d + " in the wrong cell"; }));
        assert seen.size() == 200 && seen.values().stream().allMatch(v -> v == 1) : seen.size();
        System.out.println("threads: " + moves.get() + " location updates during " + searches.get() + " searches: no exception, "
                + "every driver in exactly one cell, the right one: OK");

        // 4. an accept racing the offer timeout
        int accepted = 0, expired = 0;
        RideService x = new RideService(new Nearest(), 0);
        List<Trip> raced = new ArrayList<>();
        for (int i = 0; i < 1000; i++) {
            String id = "x" + i;
            x.addDriver(id, VehicleType.MINI, 5, 30);
            x.goOnline(id, new Location(i % 40 + 0.5, i / 40 + 0.5), 0);  // one driver per cell, at the pickup
            Trip t = x.trip(x.request("r" + i, x.quote("r" + i, new Location(i % 40 + 0.5, i / 40 + 0.5), DROP, VehicleType.MINI, 0).id(), 0).id());
            assert t.offer != null && t.offer.driverId().equals(id);
            raced.add(t);
        }
        for (int i = 0; i < 1000; i += 50) {
            List<Runnable> pair = new ArrayList<>();
            for (int j = i; j < i + 50; j++) {
                Trip t = raced.get(j);
                Offer o = t.offer;
                pair.add(() -> x.respond(o.driverId(), t.id, o.id(), true, OFFER_TIMEOUT - 1));   // just in time
                pair.add(() -> { synchronized (t) { x.expire(t, OFFER_TIMEOUT); } });              // the timer fires
            }
            runAll(pair);
        }
        for (Trip t : raced) {
            Driver d = x.drivers.get(t.asked.iterator().next());
            if (t.status == TripStatus.DRIVER_ASSIGNED) { accepted++; assert d.status.get() == DriverStatus.ON_TRIP && d.id.equals(t.driverId); }
            else { expired++; assert t.status == TripStatus.REQUESTED && t.offer == null && d.status.get() == DriverStatus.AVAILABLE; }
        }
        System.out.println("threads: 1000 x (accept | offer timeout) at once: never both; " + accepted + " accepted, " + expired + " expired: OK");

        // 5. a rider cancel racing a driver accept
        int cancelled = 0;
        RideService y = new RideService(new Nearest(), 0);
        List<Trip> ys = new ArrayList<>();
        for (int i = 0; i < 1000; i++) {
            String id = "y" + i;
            y.addDriver(id, VehicleType.MINI, 5, 30);
            y.goOnline(id, new Location(i % 40 + 0.5, i / 40 + 0.5), 0);
            ys.add(y.trip(y.request("r" + i, y.quote("r" + i, new Location(i % 40 + 0.5, i / 40 + 0.5), DROP, VehicleType.MINI, 0).id(), 0).id()));
        }
        for (int i = 0; i < 1000; i += 50) {
            List<Runnable> pair = new ArrayList<>();
            for (int j = i; j < i + 50; j++) {
                Trip t = ys.get(j);
                Offer o = t.offer;
                pair.add(() -> y.respond(o.driverId(), t.id, o.id(), true, 5));
                pair.add(() -> y.cancel(t.id, Actor.RIDER, t.riderId, 5));
            }
            runAll(pair);
        }
        for (Trip t : ys) {
            Driver d = y.drivers.get(t.asked.iterator().next());
            assert t.status == TripStatus.CANCELLED : t.status;                // the cancel always lands, before or after
            assert d.status.get() == DriverStatus.AVAILABLE : d + " stuck in " + d.status.get();
            assert t.offer == null && t.fee == 0;
            cancelled++;
        }
        System.out.println("threads: 1000 x (rider cancel | driver accept) at once: every trip cancelled, free, and its driver "
                + "AVAILABLE again (" + cancelled + "): OK");
    }

    /** The bug for comparison: "is the driver free?" and "take the driver" as two steps. */
    static int driverTakenTwiceWithoutCas() throws InterruptedException {
        Driver d = new Driver("solo", VehicleType.MINI, 5, 30);
        d.status.set(DriverStatus.AVAILABLE);
        AtomicInteger offers = new AtomicInteger();
        CyclicBarrier bothChecked = new CyclicBarrier(2);
        Runnable take = () -> {
            if (d.status.get() == DriverStatus.AVAILABLE) {             // check
                try { bothChecked.await(); } catch (Exception e) { throw new RuntimeException(e); }
                d.status.set(DriverStatus.OFFERED);                     // then act
                offers.incrementAndGet();
            }
        };
        runAll(List.of(take, take));
        return offers.get();
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false;
        assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        flows();
        ringSearch();
        rulesAndMoney();
        concurrency();
        int n = driverTakenTwiceWithoutCas();
        assert n == 2;
        System.out.println("for comparison: driver claimed by check-then-set, no compare-and-set: 1 driver, " + n + " offers");
        System.out.println("RideMatching: OK");
    }
}
