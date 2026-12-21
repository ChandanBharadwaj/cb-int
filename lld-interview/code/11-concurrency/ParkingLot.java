import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReferenceArray;

/* Page 11 · Concurrency in LLD: a parking lot with a fixed number of spots, guarded by a Semaphore.
   A semaphore holds permits, one per free spot. A car that gets a permit is sure a spot
   is free; it then takes one from a concurrent stack of free spot numbers. Leaving gives the
   spot back first, then the permit.
   - 12 cars, 3 spots, real threads arriving together: never more than 3 cars inside, and no
     spot ever has two cars (each spot is claimed with compareAndSet as a double check);
   - enter with a timeout: when the lot stays full the car is turned away instead of
     waiting at the gate for ever;
   - fair = true: waiting cars get permits in arrival order (first come, first served). */
public class ParkingLot {

    private final Semaphore permits;
    private final ConcurrentLinkedDeque<Integer> freeSpots = new ConcurrentLinkedDeque<>();
    private final AtomicReferenceArray<String> spotOwner;
    final AtomicInteger inside = new AtomicInteger(), maxInside = new AtomicInteger();

    ParkingLot(int spots) {
        permits = new Semaphore(spots, true);
        spotOwner = new AtomicReferenceArray<>(spots);
        for (int i = 0; i < spots; i++) freeSpots.push(i);
    }

    /* returns the spot number, or -1 if the lot stayed full for the whole wait */
    int enter(String car, long waitMs) throws InterruptedException {
        if (!permits.tryAcquire(waitMs, TimeUnit.MILLISECONDS)) return -1;
        Integer spot = freeSpots.pop();                            // a permit means a free spot exists
        if (!spotOwner.compareAndSet(spot, null, car)) throw new IllegalStateException("spot " + spot + " already taken");
        maxInside.accumulateAndGet(inside.incrementAndGet(), Math::max);
        return spot;
    }

    void leave(String car, int spot) {
        if (!spotOwner.compareAndSet(spot, car, null)) throw new IllegalStateException(car + " is not in spot " + spot);
        inside.decrementAndGet();
        freeSpots.push(spot);                                      // give the spot back first,
        permits.release();                                         // then the permit
    }

    int freePermits() { return permits.availablePermits(); }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // 1. 12 cars race for 3 spots; each parks for 5 ms and leaves
        ParkingLot lot = new ParkingLot(3);
        AtomicInteger parked = new AtomicInteger(), turnedAway = new AtomicInteger();
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> cars = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            String car = "KA-01-" + (1000 + i);
            Thread t = new Thread(() -> {
                try {
                    go.await();
                    int spot = lot.enter(car, 5_000);
                    if (spot < 0) { turnedAway.incrementAndGet(); return; }
                    parked.incrementAndGet();
                    Thread.sleep(5);
                    lot.leave(car, spot);
                } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            });
            cars.add(t); t.start();
        }
        go.countDown();
        for (Thread t : cars) t.join();
        assert parked.get() == 12 && turnedAway.get() == 0 : "everyone parked in turn";
        assert lot.maxInside.get() <= 3 : "never more than 3 cars inside";
        assert lot.inside.get() == 0 && lot.freePermits() == 3 : "all permits back at the end";

        // 2. a full lot and a short wait: the 4th car is turned away
        ParkingLot small = new ParkingLot(3);
        int s1 = small.enter("A", 0), s2 = small.enter("B", 0), s3 = small.enter("C", 0);
        assert s1 >= 0 && s2 >= 0 && s3 >= 0 && small.freePermits() == 0;
        assert small.enter("D", 30) == -1 : "full for 30 ms: turned away";
        small.leave("B", s2);
        assert small.enter("D", 30) == s2 : "D gets the spot B left";

        // 3. leaving with the wrong spot is refused and changes nothing
        boolean refused = false;
        try { small.leave("A", s3); } catch (IllegalStateException e) { refused = true; }
        assert refused && small.freePermits() == 0;

        System.out.println("12 cars, 3 spots: all parked, at most " + lot.maxInside.get() + " inside at once");
        System.out.println("full lot: D turned away after 30 ms, then parks in B's spot");
        System.out.println("ParkingLot: OK");
    }
}
