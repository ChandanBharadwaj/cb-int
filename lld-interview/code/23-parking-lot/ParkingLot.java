import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.LongSupplier;

/* Page 23 · Design a parking lot.
   One lot in memory: floors of typed spots, entry and exit gates that run in parallel,
   tickets, fees and payment. The small version of this problem is page 02's running
   example (ParkingLotDemo.java); this file is the full design.
   - VehicleType, Vehicle  BIKE, CAR, TRUCK; a vehicle may be electric or carry a disabled permit
   - SpotType.fits(v)      the one place that says which vehicle may use which spot
   - Spot                  holds the id of the ticket parked in it, in an AtomicReference:
                           tryOccupy is one compare-and-set, so two gates can never win one spot
   - SpotFinder            a strategy for which free spot to give: NearestToGate, LowestLevel, BestFit
   - Ticket, Status        ACTIVE -> PAID -> EXITED, ACTIVE -> LOST -> PAID, PAID -> ACTIVE after
                           the grace period; a table of allowed moves refuses the rest
   - FeePolicy             a strategy for the fee: PerHourFee (page 02), TariffFee (first hour,
                           later hours, daily cap), PeakFee (busy hours cost more)
   - ParkingLot            the one entry point: enter, quote, pay, exit, reportLost
   - EntryGate, ExitGate   what runs on each gate's thread
   - FreeSpotQueues        the other fix for the gate race: one concurrent queue of free spots per type
   - Charger, ChargingFee  the EV-charging extension (marked "extension" below)
   Money is whole paise in a long. Time is "minutes since the lot opened", read from an
   injected clock, so every run is the same and no test sleeps.
   main() runs the flows, the fit rule, each strategy, a full lot, a lost ticket, the grace
   period, the fee rules, the EV extension, and real-thread tests: many gates assigning
   spots at once (no spot given twice, counts consistent), two exit gates on one ticket,
   and the free-spot queues. */
public class ParkingLot {

    /* ================= vehicles and spots ================= */
    enum VehicleType {
        BIKE(1), CAR(2), TRUCK(3);                 // size: what it needs
        final int size;
        VehicleType(int size) { this.size = size; }
    }

    record Vehicle(String plate, VehicleType type, boolean electric, boolean permit) {
        static Vehicle bike(String p) { return new Vehicle(p, VehicleType.BIKE, false, false); }
        static Vehicle car(String p) { return new Vehicle(p, VehicleType.CAR, false, false); }
        static Vehicle truck(String p) { return new Vehicle(p, VehicleType.TRUCK, false, false); }
        static Vehicle ev(String p) { return new Vehicle(p, VehicleType.CAR, true, false); }
        static Vehicle permitCar(String p) { return new Vehicle(p, VehicleType.CAR, false, true); }
    }

    enum SpotType {
        SMALL(1), REGULAR(2), LARGE(3), EV(2), ACCESSIBLE(2);
        final int size;                            // what it holds
        SpotType(int size) { this.size = size; }

        /** The fit rule, in one place: big enough, and allowed to use this kind of spot. */
        boolean fits(Vehicle v) {
            if (v.type().size > size) return false;
            return switch (this) {
                case EV -> v.electric();           // EV bays are kept for cars that charge
                case ACCESSIBLE -> v.permit();     // accessible bays need a permit
                default -> true;
            };
        }
        boolean special() { return this == EV || this == ACCESSIBLE; }
    }

    static final class Spot {
        final String id;
        final int level, pos;
        final SpotType type;
        final Charger charger;                     // extension: null when the spot has no charger
        private final AtomicReference<String> ticket = new AtomicReference<>();   // null = free

        Spot(int level, int pos, SpotType type, Charger charger) {
            this.id = "L" + level + "-" + pos; this.level = level; this.pos = pos; this.type = type; this.charger = charger;
        }
        boolean isFree() { return ticket.get() == null; }
        String ticketId() { return ticket.get(); }

        /** Claim the spot for a ticket: one atomic compare-and-set. Only one caller can win. */
        boolean tryOccupy(String ticketId) { return ticket.compareAndSet(null, ticketId); }

        void release(String ticketId) {
            if (!ticket.compareAndSet(ticketId, null))
                throw new IllegalStateException(id + " is not held by " + ticketId + " but by " + ticket.get());
        }
        @Override public String toString() { return id; }
    }

    record Floor(int number, List<Spot> spots) {}

    /* ================= gates ================= */
    record EntryGate(String id, int pos, ParkingLot lot) {    // pos: where it stands on level 0
        /** What the gate's own thread runs when a vehicle arrives. Empty = lot full for it. */
        Optional<Ticket> admit(Vehicle v) {
            try { return Optional.of(lot.enter(v, this)); }
            catch (LotFullException e) { return Optional.empty(); }    // barrier stays down
        }
    }

    record ExitGate(String id, ParkingLot lot) {
        /** Scan, pay what is due, open the barrier. Returns the payment (amount 0 inside the grace period). */
        Payment leave(String ticketId, Method m) {
            for (int tries = 0; ; tries++) {
                long due = lot.quote(ticketId);
                try {
                    Payment p = due > 0 ? lot.pay(ticketId, due, m) : new Payment(ticketId, 0, m, -1);
                    lot.exit(ticketId);
                    return p;
                } catch (IllegalArgumentException e) {   // a new hour started between quote and pay: show the new amount
                    if (tries == 2) throw e;
                }
            }
        }
    }

    static final class LotFullException extends RuntimeException {
        LotFullException(Vehicle v) { super("no free spot fits " + v.plate() + " (" + v.type() + ")"); }
    }

    /* ================= which spot: a strategy ================= */
    interface SpotFinder {
        /** The order in which to try spots for this vehicle at this gate. Earlier = better. */
        Comparator<Spot> order(Vehicle v, EntryGate gate);
        String name();
    }

    static final Comparator<Spot> BY_PLACE = Comparator.comparingInt((Spot s) -> s.level).thenComparingInt(s -> s.pos);

    /** Shortest walk from the gate: each level up counts as 10 spots of walking. */
    static final class NearestToGate implements SpotFinder {
        public Comparator<Spot> order(Vehicle v, EntryGate g) {
            return Comparator.comparingInt((Spot s) -> s.level * 10 + Math.abs(s.pos - g.pos())).thenComparing(BY_PLACE);
        }
        public String name() { return "nearest"; }
    }

    /** Fill the ground floor first, then the next: fewer cars driving up the ramps. */
    static final class LowestLevel implements SpotFinder {
        public Comparator<Spot> order(Vehicle v, EntryGate g) { return BY_PLACE; }
        public String name() { return "lowest level"; }
    }

    /** The smallest spot that fits, and a special spot first if the vehicle may use it,
        so big spots stay free for big vehicles. */
    static final class BestFit implements SpotFinder {
        public Comparator<Spot> order(Vehicle v, EntryGate g) {
            return Comparator.comparingInt((Spot s) -> s.type.size - v.type().size)
                    .thenComparingInt(s -> s.type.special() ? 0 : 1)
                    .thenComparing(BY_PLACE);
        }
        public String name() { return "best fit"; }
    }

    /* ================= tickets ================= */
    enum Status { ACTIVE, PAID, LOST, EXITED }
    enum Method { CASH, CARD, UPI }

    static final Map<Status, Set<Status>> NEXT = Map.of(
            Status.ACTIVE, Set.of(Status.PAID, Status.LOST),
            Status.LOST, Set.of(Status.PAID),
            Status.PAID, Set.of(Status.EXITED, Status.ACTIVE),   // ACTIVE again: stayed past the grace period
            Status.EXITED, Set.of());

    static final class Ticket {
        final String id, gate;
        final Vehicle vehicle;
        final Spot spot;
        final long entryMinute;
        private Status status = Status.ACTIVE;
        private long paid;                         // paise paid so far
        private long paidAt = -1;
        private long wattHours;                    // extension: energy charged during this stay

        Ticket(String id, Vehicle v, Spot spot, String gate, long entryMinute) {
            this.id = id; this.vehicle = v; this.spot = spot; this.gate = gate; this.entryMinute = entryMinute;
        }
        synchronized Status status() { return status; }
        synchronized long paid() { return paid; }
        synchronized long wattHours() { return wattHours; }
        synchronized void addEnergy(long wh) { wattHours += wh; }

        /** Every status change goes through the table, so an illegal move is refused in one place. */
        synchronized void move(Status to) {
            if (!NEXT.get(status).contains(to)) throw new IllegalStateException("ticket " + id + ": no " + status + " -> " + to);
            status = to;
        }
    }

    record Payment(String ticketId, long amount, Method method, long minute) {}

    /* ================= the fee: a strategy ================= */
    interface FeePolicy {
        long fee(Ticket t, long exitMinute);       // paise
    }

    /** Every started hour counts, and even a short stay pays one hour. 61 minutes = 2 hours. */
    static long startedHours(long minutes) { return Math.max(1, (minutes + 59) / 60); }

    /** Page 02's rule: started hours times a rate per vehicle type. */
    record PerHourFee(Map<VehicleType, Long> perHour) implements FeePolicy {
        public long fee(Ticket t, long exit) {
            return startedHours(exit - t.entryMinute) * perHour.get(t.vehicle.type());
        }
    }

    record Tariff(long firstHour, long laterHour, long dailyCap) {}

    /** First hour at one rate, later hours at another, never more than the cap per 24 hours. */
    record TariffFee(Map<VehicleType, Tariff> tariffs) implements FeePolicy {
        public long fee(Ticket t, long exit) {
            Tariff r = tariffs.get(t.vehicle.type());
            long hours = startedHours(exit - t.entryMinute);
            long days = hours / 24, rest = hours % 24;
            long fee = 0;
            for (long d = 0; d < days; d++) fee += day(r, 24, d == 0);
            return fee + day(r, rest, days == 0);
        }
        static long day(Tariff r, long hours, boolean firstDay) {
            if (hours == 0) return 0;
            long raw = firstDay ? r.firstHour() + (hours - 1) * r.laterHour() : hours * r.laterHour();
            return Math.min(r.dailyCap(), raw);
        }
    }

    /** Dynamic pricing in its simplest form: an hour that starts in the busy window costs factor x. */
    record PeakFee(Map<VehicleType, Long> perHour, int fromHour, int toHour, int factor) implements FeePolicy {
        public long fee(Ticket t, long exit) {
            long hours = startedHours(exit - t.entryMinute), rate = perHour.get(t.vehicle.type()), fee = 0;
            for (long i = 0; i < hours; i++) {
                long hourOfDay = ((t.entryMinute + 60 * i) % 1440) / 60;
                fee += hourOfDay >= fromHour && hourOfDay < toHour ? rate * factor : rate;
            }
            return fee;
        }
    }

    /* ================= extension: EV charging ================= */
    /** A charger on a spot. Energy is counted in watt-hours (an integer), like money in paise. */
    static final class Charger {
        final int watts;
        private Ticket pluggedIn;
        private long since;

        Charger(int watts) { this.watts = watts; }

        synchronized void plugIn(Ticket t, long minute) {
            if (t.spot.charger != this) throw new IllegalStateException(t.id + " is not parked at this charger");
            if (pluggedIn != null) throw new IllegalStateException("charger busy");
            pluggedIn = t; since = minute;
        }
        synchronized void unplug(long minute) {
            if (pluggedIn == null) return;
            pluggedIn.addEnergy(watts * (minute - since) / 60);
            pluggedIn = null;
        }
    }

    /** A decorator: the parking fee from any other policy, plus the energy. */
    record ChargingFee(FeePolicy parking, long paisePerKwh) implements FeePolicy {
        public long fee(Ticket t, long exit) {
            return parking.fee(t, exit) + (t.wattHours() * paisePerKwh + 999) / 1000;   // round up to a paisa
        }
    }

    /* ================= the lot ================= */
    static final long GRACE_MINUTES = 15;

    final List<Floor> floors;
    final List<Spot> spots;
    private final SpotFinder finder;
    private final FeePolicy feePolicy;
    private final Map<VehicleType, Long> lostTicketFee;
    private final LongSupplier clock;
    private final Map<String, Ticket> active = new ConcurrentHashMap<>();
    private final Map<String, String> plates = new ConcurrentHashMap<>();   // plate -> ticket id
    private final Map<SpotType, AtomicInteger> free = new EnumMap<>(SpotType.class);
    private final AtomicLong ids = new AtomicLong();

    ParkingLot(List<Floor> floors, SpotFinder finder, FeePolicy feePolicy, Map<VehicleType, Long> lostTicketFee, LongSupplier clock) {
        this.floors = List.copyOf(floors);
        this.spots = floors.stream().flatMap(f -> f.spots().stream()).toList();
        this.finder = finder; this.feePolicy = feePolicy; this.lostTicketFee = Map.copyOf(lostTicketFee); this.clock = clock;
        for (SpotType t : SpotType.values()) free.put(t, new AtomicInteger());
        for (Spot s : spots) free.get(s.type).incrementAndGet();
    }

    /** A vehicle at an entry gate: pick spots in the finder's order and claim the first one we win. */
    Ticket enter(Vehicle v, EntryGate gate) {
        String id = "T" + ids.incrementAndGet();
        if (plates.putIfAbsent(v.plate(), id) != null) throw new IllegalStateException(v.plate() + " is already inside");
        List<Spot> order = spots.stream().filter(s -> s.type.fits(v)).sorted(finder.order(v, gate)).toList();
        for (Spot s : order) {
            if (s.tryOccupy(id)) {                 // compare-and-set: if another gate won it, try the next
                free.get(s.type).decrementAndGet();
                Ticket t = new Ticket(id, v, s, gate.id(), clock.getAsLong());
                active.put(id, t);
                return t;
            }
        }
        plates.remove(v.plate(), id);
        throw new LotFullException(v);
    }

    /** What the driver owes now. A paid ticket owes nothing until its grace period is over. */
    long quote(String id) {
        Ticket t = ticket(id);
        synchronized (t) {
            long now = clock.getAsLong();
            expireGrace(t, now);
            return t.status == Status.PAID || t.status == Status.EXITED ? 0 : due(t, now);
        }
    }

    Payment pay(String id, long amount, Method m) {
        Ticket t = ticket(id);
        synchronized (t) {
            long now = clock.getAsLong();
            expireGrace(t, now);
            if (t.status != Status.ACTIVE && t.status != Status.LOST) throw new IllegalStateException("nothing to pay: " + id + " is " + t.status);
            long due = due(t, now);
            if (amount != due) throw new IllegalArgumentException(id + ": due " + rs(due) + ", offered " + rs(amount));
            t.paid += amount;
            t.paidAt = now;
            t.move(Status.PAID);
            return new Payment(id, amount, m, now);
        }
    }

    /** The barrier opens only for a paid ticket inside its grace period. Frees the spot. */
    void exit(String id) {
        Ticket t = ticket(id);
        synchronized (t) {
            expireGrace(t, clock.getAsLong());
            if (t.status != Status.PAID) throw new IllegalStateException("barrier stays shut: " + id + " is " + t.status + ", pay first");
            t.move(Status.EXITED);                 // a second exit gate with the same ticket now fails here
        }
        if (t.spot.charger != null) t.spot.charger.unplug(clock.getAsLong());
        active.remove(id);
        plates.remove(t.vehicle.plate(), id);
        t.spot.release(id);
        free.get(t.spot.type).incrementAndGet();
    }

    /** The attendant finds the ticket from the number plate. The driver pays the larger of
        the fee so far and the lost-ticket fee. */
    Ticket reportLost(String plate) {
        String id = plates.get(plate);
        if (id == null) throw new IllegalArgumentException("no vehicle " + plate + " inside");
        Ticket t = ticket(id);
        t.move(Status.LOST);
        return t;
    }

    int freeCount(SpotType type) { return free.get(type).get(); }   // what a display board shows
    int activeTickets() { return active.size(); }

    private Ticket ticket(String id) {
        Ticket t = active.get(id);
        if (t == null) throw new IllegalArgumentException("unknown ticket " + id);
        return t;
    }
    private long due(Ticket t, long now) {
        long fee = feePolicy.fee(t, now);
        if (t.status == Status.LOST) fee = Math.max(fee, lostTicketFee.get(t.vehicle.type()));
        return Math.max(0, fee - t.paid);
    }
    private void expireGrace(Ticket t, long now) {          // lazy: checked whenever the ticket is used
        if (t.status == Status.PAID && now - t.paidAt > GRACE_MINUTES) t.move(Status.ACTIVE);
    }

    /* ================= the other fix: a concurrent queue of free spots per type ================= */
    static final class FreeSpotQueues {
        private final Map<SpotType, ConcurrentLinkedQueue<Spot>> free = new EnumMap<>(SpotType.class);

        FreeSpotQueues(List<Spot> spots) {
            for (SpotType t : SpotType.values()) free.put(t, new ConcurrentLinkedQueue<>());
            spots.stream().sorted(BY_PLACE).forEach(s -> free.get(s.type).offer(s));
        }
        /** poll() removes the head atomically: two threads never get the same spot. */
        Optional<Spot> take(Vehicle v) {
            for (SpotType t : typesFor(v)) {
                Spot s = free.get(t).poll();
                if (s != null) return Optional.of(s);
            }
            return Optional.empty();
        }
        void give(Spot s) { free.get(s.type).offer(s); }
        int size(SpotType t) { return free.get(t).size(); }    // walks the queue; exact only when nobody is changing it

        static List<SpotType> typesFor(Vehicle v) {           // best fit, as a list of types
            List<SpotType> out = new ArrayList<>();
            for (SpotType t : SpotType.values()) if (t.fits(v)) out.add(t);
            out.sort(Comparator.comparingInt((SpotType t) -> t.size - v.type().size).thenComparingInt(t -> t.special() ? 0 : 1));
            return out;
        }
    }

    /* ================= building a lot ================= */
    static final String[] LAYOUT = {           // one string per level; S R L E A = small, regular, large, EV, accessible
            "ASSRRREL",
            "SSRRRRLL",
            "SRRRRREL"
    };

    static ParkingLot demo(SpotFinder finder, FeePolicy fee, LongSupplier clock) {
        return build(LAYOUT, finder, fee, clock);
    }

    static ParkingLot build(String[] layout, SpotFinder finder, FeePolicy fee, LongSupplier clock) {
        List<Floor> floors = new ArrayList<>();
        for (int level = 0; level < layout.length; level++) {
            List<Spot> spots = new ArrayList<>();
            for (int i = 0; i < layout[level].length(); i++) {
                SpotType t = switch (layout[level].charAt(i)) {
                    case 'S' -> SpotType.SMALL; case 'R' -> SpotType.REGULAR; case 'L' -> SpotType.LARGE;
                    case 'E' -> SpotType.EV; case 'A' -> SpotType.ACCESSIBLE;
                    default -> throw new IllegalArgumentException("spot code " + layout[level].charAt(i));
                };
                spots.add(new Spot(level, i + 1, t, t == SpotType.EV ? new Charger(7200) : null));
            }
            floors.add(new Floor(level, spots));
        }
        return new ParkingLot(floors, finder, fee, LOST_FEE, clock);
    }

    static final Map<VehicleType, Long> PER_HOUR = Map.of(VehicleType.BIKE, 1000L, VehicleType.CAR, 3000L, VehicleType.TRUCK, 5000L);
    static final Map<VehicleType, Tariff> TARIFFS = Map.of(
            VehicleType.BIKE, new Tariff(2000, 1000, 10000),
            VehicleType.CAR, new Tariff(4000, 3000, 30000),
            VehicleType.TRUCK, new Tariff(6000, 5000, 50000));
    static final Map<VehicleType, Long> LOST_FEE = Map.of(VehicleType.BIKE, 10000L, VehicleType.CAR, 30000L, VehicleType.TRUCK, 50000L);

    static String rs(long paise) {
        return paise % 100 == 0 ? "₹" + paise / 100 : String.format("₹%d.%02d", paise / 100, paise % 100);
    }

    /* ================= checks ================= */
    static final class FakeClock implements LongSupplier {
        final AtomicLong minute = new AtomicLong();
        public long getAsLong() { return minute.get(); }
        void set(long m) { minute.set(m); }
        void add(long m) { minute.addAndGet(m); }
    }

    static void flows() {
        FakeClock clock = new FakeClock();
        ParkingLot lot = demo(new BestFit(), new TariffFee(TARIFFS), clock);
        EntryGate a = new EntryGate("A", 0, lot);
        ExitGate out = new ExitGate("X", lot);
        assert lot.freeCount(SpotType.REGULAR) == 12 && lot.spots.size() == 24;

        clock.set(9 * 60);                                   // 09:00
        Ticket t = a.admit(Vehicle.car("KA01AB1234")).orElseThrow();
        assert t.spot.id.equals("L0-4") : t.spot;            // smallest that fits, lowest level, nearest the start
        assert lot.freeCount(SpotType.REGULAR) == 11;
        assert t.status() == Status.ACTIVE;

        boolean refused = false;                              // no exit before paying
        try { lot.exit(t.id); } catch (IllegalStateException e) { refused = true; }
        assert refused && !t.spot.isFree();

        clock.set(9 * 60 + 135);                             // 11:15, 2 h 15 min later: 3 started hours
        assert lot.quote(t.id) == 4000 + 2 * 3000 : rs(lot.quote(t.id));
        Payment p = out.leave(t.id, Method.UPI);
        assert p.amount() == 10000 && p.method() == Method.UPI;
        assert t.status() == Status.EXITED && t.spot.isFree() && lot.freeCount(SpotType.REGULAR) == 12;
        assert lot.activeTickets() == 0;

        refused = false;                                      // the same plate cannot be inside twice
        lot.enter(Vehicle.car("DUP1"), a);
        try { lot.enter(Vehicle.car("DUP1"), a); } catch (IllegalStateException e) { refused = true; }
        assert refused;
        System.out.println("flows: enter L0-4, no exit unpaid, 2 h 15 min = " + rs(p.amount()) + ", pay, exit, spot free: OK");
    }

    static void fitsAndStrategies() {
        Vehicle bike = Vehicle.bike("B1"), car = Vehicle.car("C1"), truck = Vehicle.truck("T1"), ev = Vehicle.ev("E1"), pc = Vehicle.permitCar("P1");
        assert SpotType.SMALL.fits(bike) && !SpotType.SMALL.fits(car);
        assert SpotType.REGULAR.fits(bike) && SpotType.REGULAR.fits(car) && !SpotType.REGULAR.fits(truck);
        assert SpotType.LARGE.fits(truck) && SpotType.LARGE.fits(car) && SpotType.LARGE.fits(bike);
        assert SpotType.EV.fits(ev) && !SpotType.EV.fits(car);
        assert SpotType.ACCESSIBLE.fits(pc) && !SpotType.ACCESSIBLE.fits(car);

        FakeClock clock = new FakeClock();
        Map<String, String> got = new java.util.LinkedHashMap<>();
        for (SpotFinder f : List.of(new BestFit(), new LowestLevel(), new NearestToGate())) {
            ParkingLot lot = demo(f, new TariffFee(TARIFFS), clock);
            EntryGate b = new EntryGate("B", 9, lot);         // gate B stands at the right end of level 0
            StringBuilder sb = new StringBuilder();
            for (Vehicle v : List.of(bike, car, truck, ev, pc)) sb.append(lot.enter(v, b).spot.id).append(' ');
            got.put(f.name(), sb.toString().trim());
        }
        assert got.get("best fit").equals("L0-2 L0-4 L0-8 L0-7 L0-1") : got;
        assert got.get("lowest level").equals("L0-2 L0-4 L0-8 L0-5 L0-1") : got;      // the EV car is not sent to a charger
        // Nearest to gate B gives the large spot L0-8 to the bike, so the truck must go upstairs.
        assert got.get("nearest").equals("L0-8 L0-6 L1-8 L0-7 L0-5") : got;

        ParkingLot lot = demo(new LowestLevel(), new TariffFee(TARIFFS), clock);
        EntryGate a = new EntryGate("A", 0, lot);
        for (int i = 0; i < 3; i++) lot.enter(Vehicle.car("R" + i), a);           // L0-4, L0-5, L0-6
        assert lot.enter(Vehicle.car("R3"), a).spot.id.equals("L0-8");             // lowest level takes the large spot
        ParkingLot lot2 = demo(new BestFit(), new TariffFee(TARIFFS), clock);
        EntryGate a2 = new EntryGate("A", 0, lot2);
        for (int i = 0; i < 3; i++) lot2.enter(Vehicle.car("R" + i), a2);
        assert lot2.enter(Vehicle.car("R3"), a2).spot.id.equals("L1-3");          // best fit keeps it
        System.out.println("fit rule and strategies: best fit " + got.get("best fit") + " | nearest to B " + got.get("nearest") + ": OK");
    }

    static void fullLot() {
        FakeClock clock = new FakeClock();
        ParkingLot lot = demo(new BestFit(), new TariffFee(TARIFFS), clock);
        EntryGate a = new EntryGate("A", 0, lot);
        for (int i = 0; i < 4; i++) assert a.admit(Vehicle.truck("TR" + i)).orElseThrow().spot.type == SpotType.LARGE;
        assert a.admit(Vehicle.truck("TR4")).isEmpty();                            // only large spots fit a truck
        assert lot.freeCount(SpotType.REGULAR) == 12 && lot.freeCount(SpotType.LARGE) == 0;
        boolean thrown = false;
        try { lot.enter(Vehicle.truck("TR5"), a); } catch (LotFullException e) { thrown = true; }
        assert thrown;
        int cars = 0;
        while (a.admit(Vehicle.car("C" + cars)).isPresent()) cars++;
        assert cars == 12 : cars;                                                  // regular only: EV and accessible are kept
        assert a.admit(Vehicle.ev("E0")).isPresent() && a.admit(Vehicle.ev("E1")).isPresent() && a.admit(Vehicle.ev("E2")).isEmpty();
        int bikes = 0;
        while (a.admit(Vehicle.bike("B" + bikes)).isPresent()) bikes++;
        assert bikes == 5 : bikes;
        assert a.admit(Vehicle.permitCar("P0")).isPresent() && lot.activeTickets() == 24;
        for (SpotType t : SpotType.values()) assert lot.freeCount(t) == 0;
        System.out.println("full lot: 4 trucks then refused with 12 regular spots free; 24 of 24 filled: OK");
    }

    static void lostTicketAndGrace() {
        FakeClock clock = new FakeClock();
        ParkingLot lot = demo(new BestFit(), new TariffFee(TARIFFS), clock);
        EntryGate a = new EntryGate("A", 0, lot);
        Ticket t = lot.enter(Vehicle.car("KA05LOST"), a);
        clock.add(120);                                                            // 2 hours: ₹70
        assert lot.quote(t.id) == 7000;
        Ticket same = lot.reportLost("KA05LOST");
        assert same == t && t.status() == Status.LOST;
        assert lot.quote(t.id) == 30000 : rs(lot.quote(t.id));                     // the lost fee, ₹300, is more
        boolean refused = false;
        try { lot.pay(t.id, 7000, Method.CASH); } catch (IllegalArgumentException e) { refused = true; }
        assert refused;
        new ExitGate("X", lot).leave(t.id, Method.CASH);
        assert t.status() == Status.EXITED && t.paid() == 30000;

        Ticket g = lot.enter(Vehicle.car("KA05LATE"), a);
        clock.add(50);
        lot.pay(g.id, 4000, Method.CARD);                                          // ₹40, first hour
        assert lot.quote(g.id) == 0 && g.status() == Status.PAID;
        clock.add(20);                                                             // 20 minutes > 15 minutes of grace
        assert lot.quote(g.id) == 3000 && g.status() == Status.ACTIVE;             // 70 minutes = 2 hours = ₹70, ₹40 paid
        refused = false;
        try { lot.exit(g.id); } catch (IllegalStateException e) { refused = true; }
        assert refused;
        lot.pay(g.id, 3000, Method.CARD);
        clock.add(5);
        lot.exit(g.id);
        assert g.paid() == 7000 && g.status() == Status.EXITED;

        refused = false;                                                          // the table refuses every other move
        try { g.move(Status.PAID); } catch (IllegalStateException e) { refused = true; }
        assert refused;
        System.out.println("lost ticket: max(₹70, ₹300) = ₹300; paid, stayed 20 min, owes ₹30 more: OK");
    }

    static void fees() {
        Ticket car = new Ticket("t", Vehicle.car("C"), null, "A", 0);
        Ticket bike = new Ticket("t", Vehicle.bike("B"), null, "A", 0);
        FeePolicy perHour = new PerHourFee(PER_HOUR), tariff = new TariffFee(TARIFFS);
        assert perHour.fee(car, 0) == 3000 && perHour.fee(car, 60) == 3000 && perHour.fee(car, 61) == 6000;
        assert perHour.fee(car, 150) == 9000;                                      // page 02's example: 3 hours x ₹30
        assert tariff.fee(car, 5) == 4000 && tariff.fee(car, 60) == 4000 && tariff.fee(car, 61) == 7000;
        assert tariff.fee(car, 9 * 60) == 4000 + 8 * 3000 && tariff.fee(car, 9 * 60 + 1) == 30000;   // 10 h would be ₹310: capped
        assert tariff.fee(car, 24 * 60) == 30000 && tariff.fee(car, 26 * 60) == 30000 + 6000;          // day 2: later-hour rate
        assert tariff.fee(car, 72 * 60) == 90000 && tariff.fee(bike, 3 * 60) == 2000 + 2 * 1000;
        FeePolicy peak = new PeakFee(PER_HOUR, 8, 20, 2);
        Ticket early = new Ticket("t", Vehicle.car("C"), null, "A", 7 * 60);      // 07:00 to 09:30: 07 off, 08 and 09 peak
        assert peak.fee(early, 9 * 60 + 30) == 3000 + 6000 + 6000;
        Ticket night = new Ticket("t", Vehicle.car("C"), null, "A", 23 * 60);     // 23:00 to 01:00 next day: off-peak
        assert peak.fee(night, 25 * 60) == 6000;
        System.out.println("fees: per started hour, first hour + daily cap, peak hours: OK");
    }

    static void evCharging() {
        FakeClock clock = new FakeClock();
        ParkingLot lot = demo(new BestFit(), new ChargingFee(new TariffFee(TARIFFS), 1500), clock);   // ₹15 per kWh
        Ticket t = lot.enter(Vehicle.ev("KA03EV"), new EntryGate("A", 0, lot));
        assert t.spot.type == SpotType.EV && t.spot.charger != null;
        t.spot.charger.plugIn(t, 0);
        clock.set(100);                                                            // 100 min at 7.2 kW = 12 kWh
        t.spot.charger.unplug(100);
        assert t.wattHours() == 12000;
        assert lot.quote(t.id) == 7000 + 18000 : rs(lot.quote(t.id));              // 2 hours ₹70 + 12 kWh x ₹15
        new ExitGate("X", lot).leave(t.id, Method.CARD);
        assert t.spot.isFree();
        System.out.println("EV extension: ₹70 parking + 12 kWh x ₹15 = ₹250: OK");
    }

    /* Many entry gates and exit gates on real threads, all at once. */
    static void gatesInParallel() throws InterruptedException {
        FakeClock clock = new FakeClock();                 // stays at minute 0: every stay pays the first hour
        ParkingLot lot = demo(new NearestToGate(), new TariffFee(TARIFFS), clock);
        int gates = 8, rounds = 3000;
        Map<String, String> holder = new ConcurrentHashMap<>();       // spot id -> ticket id, as the test sees it
        AtomicInteger issued = new AtomicInteger(), refused = new AtomicInteger(), exited = new AtomicInteger(), twice = new AtomicInteger();
        CountDownLatch start = new CountDownLatch(1), done = new CountDownLatch(gates);
        for (int g = 0; g < gates; g++) {
            final int gi = g;
            EntryGate in = new EntryGate("G" + g, g % 2 == 0 ? 0 : 9, lot);
            ExitGate out = new ExitGate("X" + g, lot);
            new Thread(() -> {
                ThreadLocalRandom r = ThreadLocalRandom.current();
                List<Ticket> mine = new ArrayList<>();
                try {
                    start.await();
                    for (int i = 0; i < rounds; i++) {
                        int k = r.nextInt(10);
                        Vehicle v = k < 2 ? Vehicle.bike("b" + gi + "-" + i) : k < 8 ? Vehicle.car("c" + gi + "-" + i) : k < 9 ? Vehicle.truck("t" + gi + "-" + i) : Vehicle.ev("e" + gi + "-" + i);
                        Optional<Ticket> t = in.admit(v);
                        if (t.isPresent()) {
                            issued.incrementAndGet();
                            if (holder.putIfAbsent(t.get().spot.id, t.get().id) != null) twice.incrementAndGet();
                            mine.add(t.get());
                        } else refused.incrementAndGet();
                        if (!mine.isEmpty() && r.nextInt(3) > 0) {            // about two exits per three arrivals
                            Ticket x = mine.remove(r.nextInt(mine.size()));
                            if (!holder.remove(x.spot.id, x.id)) twice.incrementAndGet();
                            out.leave(x.id, Method.CARD);
                            exited.incrementAndGet();
                        }
                    }
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                } finally {
                    done.countDown();
                }
            }).start();
        }
        start.countDown();
        done.await();
        assert twice.get() == 0 : twice.get() + " times a spot was given to two tickets";
        assert refused.get() > 0 : "the lot never filled; the test did not reach the full-lot path";
        assert issued.get() - exited.get() == lot.activeTickets();
        int occupied = 0;
        for (SpotType t : SpotType.values()) {
            int reallyFree = (int) lot.spots.stream().filter(s -> s.type == t && s.isFree()).count();
            assert lot.freeCount(t) == reallyFree : t + " board says " + lot.freeCount(t) + ", spots say " + reallyFree;
        }
        for (Spot s : lot.spots) if (!s.isFree()) { occupied++; assert s.ticketId().equals(holder.get(s.id)); }
        assert occupied == lot.activeTickets() && holder.size() == occupied;
        System.out.println("threads: " + gates + " gates, " + issued.get() + " tickets, " + refused.get() + " refused when full, "
                + exited.get() + " exits; no spot given twice, counts match the spots: OK");
    }

    /* Two exit gates scan the same paid ticket at the same moment: one barrier opens. */
    static void twoExitsOneTicket() throws InterruptedException {
        for (int round = 0; round < 200; round++) {
            FakeClock clock = new FakeClock();
            ParkingLot lot = demo(new BestFit(), new TariffFee(TARIFFS), clock);
            Ticket t = lot.enter(Vehicle.car("KA09"), new EntryGate("A", 0, lot));
            lot.pay(t.id, lot.quote(t.id), Method.CASH);
            AtomicInteger opened = new AtomicInteger(), shut = new AtomicInteger();
            CountDownLatch go = new CountDownLatch(1), done = new CountDownLatch(2);
            for (int i = 0; i < 2; i++) new Thread(() -> {
                try { go.await(); lot.exit(t.id); opened.incrementAndGet(); }
                catch (IllegalStateException | IllegalArgumentException e) { shut.incrementAndGet(); }
                catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                finally { done.countDown(); }
            }).start();
            go.countDown();
            done.await();
            assert opened.get() == 1 && shut.get() == 1 : opened + " opened";
            assert lot.freeCount(SpotType.REGULAR) == 12;      // released once, counted once
        }
        System.out.println("threads: two exit gates, one ticket, 200 rounds: one barrier opens, spot freed once: OK");
    }

    static void freeQueues() throws InterruptedException {
        ParkingLot lot = demo(new BestFit(), new TariffFee(TARIFFS), () -> 0);
        FreeSpotQueues q = new FreeSpotQueues(lot.spots);
        assert FreeSpotQueues.typesFor(Vehicle.bike("b")).equals(List.of(SpotType.SMALL, SpotType.REGULAR, SpotType.LARGE));
        assert q.take(Vehicle.truck("t")).orElseThrow().id.equals("L0-8");
        q.give(lot.spots.get(7));
        Set<String> held = ConcurrentHashMap.newKeySet();
        AtomicInteger twice = new AtomicInteger(), takes = new AtomicInteger();
        int threads = 8;
        CountDownLatch start = new CountDownLatch(1), done = new CountDownLatch(threads);
        for (int g = 0; g < threads; g++) new Thread(() -> {
            ThreadLocalRandom r = ThreadLocalRandom.current();
            List<Spot> mine = new ArrayList<>();
            try {
                start.await();
                for (int i = 0; i < 20000; i++) {
                    Optional<Spot> s = q.take(r.nextBoolean() ? Vehicle.car("c") : Vehicle.bike("b"));
                    if (s.isPresent()) { takes.incrementAndGet(); if (!held.add(s.get().id)) twice.incrementAndGet(); mine.add(s.get()); }
                    if (!mine.isEmpty() && r.nextBoolean()) { Spot x = mine.remove(mine.size() - 1); held.remove(x.id); q.give(x); }
                }
                for (Spot x : mine) { held.remove(x.id); q.give(x); }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            } finally {
                done.countDown();
            }
        }).start();
        start.countDown();
        done.await();
        assert twice.get() == 0;
        Set<String> all = new HashSet<>();
        for (SpotType t : SpotType.values()) for (int i = q.size(t); i > 0; i--) all.add(q.free.get(t).poll().id);
        assert all.size() == 24 : all.size();               // every spot came back exactly once
        System.out.println("threads: free-spot queues, " + takes.get() + " takes by " + threads + " threads, none twice: OK");
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        flows();
        fitsAndStrategies();
        fullLot();
        lostTicketAndGrace();
        fees();
        evCharging();
        gatesInParallel();
        twoExitsOneTicket();
        freeQueues();
        System.out.println("ParkingLot: OK");
    }
}
