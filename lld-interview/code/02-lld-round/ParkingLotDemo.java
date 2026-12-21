import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;

/* Page 02 · How an LLD round works (#key-code, #machine-coding).
   The page's running example, a small parking lot, written the way a
   machine-coding round expects: small classes, storage in memory, one
   interface where change is likely (pricing), and a driver main that runs
   the main flows and checks them.
   In a real round each type is its own file in packages (model, strategy,
   service); here they are nested so that this one file runs on its own.
   Time is passed in as "minutes since opening", so every run is the same.
   Fees are whole rupees. */
public class ParkingLotDemo {

    /* ---------- model ---------- */
    enum VehicleType { BIKE, CAR, TRUCK }

    record Vehicle(String plate, VehicleType type) {}

    static final class Spot {
        final String id;
        final VehicleType size;
        private Vehicle parked;                    // null when the spot is free

        Spot(String id, VehicleType size) { this.id = id; this.size = size; }

        boolean isFree() { return parked == null; }
        boolean fits(Vehicle v) { return size == v.type(); }
        void occupy(Vehicle v) {
            if (!isFree()) throw new IllegalStateException(id + " is taken");
            parked = v;
        }
        void free() { parked = null; }
    }

    static final class Floor {
        final int number;
        final List<Spot> spots;

        Floor(int number, List<Spot> spots) { this.number = number; this.spots = List.copyOf(spots); }

        Optional<Spot> findFree(Vehicle v) {
            return spots.stream().filter(s -> s.isFree() && s.fits(v)).findFirst();
        }
        long freeCount(VehicleType t) {
            return spots.stream().filter(s -> s.isFree() && s.size == t).count();
        }
    }

    record Ticket(String id, Vehicle vehicle, Spot spot, long entryMinute) {}

    /* ---------- strategy: the part most likely to change ---------- */
    interface FeePolicy {
        long fee(Ticket t, long exitMinute);
    }

    static final class HourlyFee implements FeePolicy {
        private final Map<VehicleType, Long> perHour;

        HourlyFee(Map<VehicleType, Long> perHour) { this.perHour = Map.copyOf(perHour); }

        public long fee(Ticket t, long exitMinute) {
            long minutes = exitMinute - t.entryMinute();
            long hours = Math.max(1, (minutes + 59) / 60); // every started hour counts
            return hours * perHour.get(t.vehicle().type());
        }
    }

    static final class LotFullException extends RuntimeException {
        LotFullException(VehicleType t) { super("no free spot for " + t); }
    }

    /* ---------- service: the one entry point the driver calls ---------- */
    static final class ParkingLot {
        private final List<Floor> floors;
        private final FeePolicy feePolicy;
        private final Map<String, Ticket> active = new HashMap<>(); // in memory
        private int nextId = 1;

        ParkingLot(List<Floor> floors, FeePolicy feePolicy) {
            this.floors = List.copyOf(floors);
            this.feePolicy = feePolicy;
        }

        // synchronized: two gates must never get the same spot
        synchronized Ticket park(Vehicle v, long now) {
            for (Floor f : floors) {
                Optional<Spot> s = f.findFree(v);
                if (s.isPresent()) {
                    s.get().occupy(v);
                    Ticket t = new Ticket("T" + nextId++, v, s.get(), now);
                    active.put(t.id(), t);
                    return t;
                }
            }
            throw new LotFullException(v.type());
        }

        synchronized long leave(String ticketId, long now) {
            Ticket t = active.get(ticketId);
            if (t == null) throw new IllegalArgumentException("unknown ticket " + ticketId);
            if (now < t.entryMinute()) throw new IllegalArgumentException("exit before entry");
            active.remove(ticketId);
            t.spot().free();
            return feePolicy.fee(t, now);
        }

        synchronized long freeSpots(VehicleType type) {
            long n = 0;
            for (Floor f : floors) n += f.freeCount(type);
            return n;
        }
    }

    /* ---------- the driver: builds a lot, runs the flows, checks them ---------- */
    static ParkingLot smallLot() {
        Floor ground = new Floor(0, List.of(
            new Spot("B-1", VehicleType.BIKE),
            new Spot("C-1", VehicleType.CAR),
            new Spot("C-2", VehicleType.CAR)));
        Floor first = new Floor(1, List.of(
            new Spot("C-3", VehicleType.CAR),
            new Spot("T-1", VehicleType.TRUCK)));
        FeePolicy rates = new HourlyFee(Map.of(
            VehicleType.BIKE, 10L, VehicleType.CAR, 30L, VehicleType.TRUCK, 60L));
        return new ParkingLot(List.of(ground, first), rates);
    }

    static boolean throwsOn(Runnable r) {
        try { r.run(); return false; } catch (RuntimeException e) { return true; }
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        ParkingLot lot = smallLot();

        // Flow 1: a car parks, then leaves after 2.5 hours.
        Ticket car = lot.park(new Vehicle("KA-01-1234", VehicleType.CAR), 0);
        System.out.println("parked " + car.vehicle().plate() + " at " + car.spot().id + ", ticket " + car.id());
        assert car.spot().id.equals("C-1");
        assert lot.freeSpots(VehicleType.CAR) == 2;
        long fee = lot.leave(car.id(), 150);           // 3 started hours x 30
        System.out.println("left after 150 min, fee " + fee);
        assert fee == 90;
        assert lot.freeSpots(VehicleType.CAR) == 3;

        // Flow 2: a short bike visit still pays one hour.
        Ticket bike = lot.park(new Vehicle("KA-02-55", VehicleType.BIKE), 10);
        assert lot.leave(bike.id(), 25) == 10;

        // Edge cases: lot full, unknown ticket, the same ticket twice, time going back.
        Ticket truck = lot.park(new Vehicle("KA-03-9", VehicleType.TRUCK), 30);
        assert truck.spot().id.equals("T-1");
        assert throwsOn(() -> lot.park(new Vehicle("KA-03-10", VehicleType.TRUCK), 31)) : "only one truck spot";
        assert throwsOn(() -> lot.leave("T99", 40));
        assert throwsOn(() -> lot.leave(truck.id(), 20)) : "exit before entry";
        assert lot.leave(truck.id(), 90) == 60;
        assert throwsOn(() -> lot.leave(truck.id(), 95)) : "a ticket is used once";

        // Concurrency: 50 cars at 5 gates race for 10 car spots.
        List<Spot> ten = new ArrayList<>();
        for (int i = 1; i <= 10; i++) ten.add(new Spot("C-" + i, VehicleType.CAR));
        ParkingLot busy = new ParkingLot(List.of(new Floor(0, ten)),
            new HourlyFee(Map.of(VehicleType.CAR, 30L)));
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger parked = new AtomicInteger(), refused = new AtomicInteger();
        Set<String> spotsGiven = java.util.Collections.synchronizedSet(new HashSet<>());
        List<Thread> gates = new ArrayList<>();
        for (int i = 0; i < 50; i++) {
            String plate = "CAR-" + i;
            Thread th = new Thread(() -> {
                try {
                    start.await();
                    Ticket t = busy.park(new Vehicle(plate, VehicleType.CAR), 0);
                    parked.incrementAndGet();
                    spotsGiven.add(t.spot().id);
                } catch (LotFullException e) {
                    refused.incrementAndGet();
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            });
            gates.add(th);
            th.start();
        }
        start.countDown();
        for (Thread th : gates) th.join();
        assert parked.get() == 10 && refused.get() == 40 : parked + " parked";
        assert spotsGiven.size() == 10 : "no spot is given twice";
        assert busy.freeSpots(VehicleType.CAR) == 0;
        System.out.println("50 cars, 10 spots: " + parked + " parked, " + refused + " turned away");

        System.out.println("ParkingLotDemo: OK");
    }
}
