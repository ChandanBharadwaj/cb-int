import java.util.ArrayList;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Supplier;

/* Page 06 · Creational patterns: singleton, and why dependency injection usually replaces it.
   The "one thing" is an order-id generator: two of them would hand out the same order number.
   Naive lazy     check, then create, with no lock. Two threads can both see null and both create.
                  A test hook (a barrier between the check and the create) makes the race happen on
                  every run instead of once in a while.
   Synchronized   correct, and takes a lock on every call.
   Double-checked lock only on the first calls; the field MUST be volatile.
   Eager          created when the class is initialised; the JVM makes that thread-safe.
   Holder         created on the first getInstance(), by initialising a nested class: lazy and lock-free.
   Enum           one constant; the JVM refuses to make another, even by reflection.
   Injected       a plain class; the composition root makes one and passes it in. Tests make their own.
   main() runs each version on 16 real threads and asserts how many instances were created. */
public class Singletons {

    interface IdSource { String nextId(); }

    /* ---------------- naive lazy: broken ---------------- */
    static final class NaiveIdGen implements IdSource {
        static final AtomicInteger created = new AtomicInteger();
        static volatile CyclicBarrier pauseAfterCheck;      // test hook only; null in normal use
        private static NaiveIdGen instance;

        private final AtomicLong next = new AtomicLong(1);
        private NaiveIdGen() { created.incrementAndGet(); }

        static NaiveIdGen getInstance() {
            if (instance == null) {                         // two threads can both get here...
                pause();
                instance = new NaiveIdGen();                // ...and both create one
            }
            return instance;
        }

        public String nextId() { return "O-" + next.getAndIncrement(); }

        private static void pause() {
            CyclicBarrier b = pauseAfterCheck;
            if (b != null) try { b.await(); } catch (Exception e) { throw new IllegalStateException(e); }
        }

        static void resetForTest() { instance = null; created.set(0); }
    }

    /* ---------------- synchronized: correct, a lock on every call ---------------- */
    static final class SyncIdGen implements IdSource {
        static final AtomicInteger created = new AtomicInteger();
        private static SyncIdGen instance;
        private final AtomicLong next = new AtomicLong(1);
        private SyncIdGen() { created.incrementAndGet(); slowStart(); }

        static synchronized SyncIdGen getInstance() {
            if (instance == null) instance = new SyncIdGen();
            return instance;
        }

        public String nextId() { return "O-" + next.getAndIncrement(); }
    }

    /* ---------------- double-checked locking: volatile is required ---------------- */
    static final class DclIdGen implements IdSource {
        static final AtomicInteger created = new AtomicInteger();
        private static volatile DclIdGen instance;          // without volatile, a thread can see a half-built object
        private final AtomicLong next = new AtomicLong(1);
        private DclIdGen() { created.incrementAndGet(); slowStart(); }

        static DclIdGen getInstance() {
            DclIdGen local = instance;                      // one volatile read on the fast path
            if (local == null) {
                synchronized (DclIdGen.class) {
                    local = instance;
                    if (local == null) instance = local = new DclIdGen();
                }
            }
            return local;
        }

        public String nextId() { return "O-" + next.getAndIncrement(); }
    }

    /* ---------------- eager: made when the class is initialised ---------------- */
    static final class EagerIdGen implements IdSource {
        static final AtomicInteger created = new AtomicInteger();
        private static final EagerIdGen INSTANCE = new EagerIdGen();
        private final AtomicLong next = new AtomicLong(1);
        private EagerIdGen() { created.incrementAndGet(); }

        static EagerIdGen getInstance() { return INSTANCE; }

        public String nextId() { return "O-" + next.getAndIncrement(); }
    }

    /* ---------------- lazy holder: made on the first call, no lock in your code ---------------- */
    static final class HolderIdGen implements IdSource {
        static final AtomicInteger created = new AtomicInteger();
        private final AtomicLong next = new AtomicLong(1);
        private HolderIdGen() { created.incrementAndGet(); slowStart(); }

        private static final class Holder {                 // not initialised until first used
            static final HolderIdGen INSTANCE = new HolderIdGen();
        }

        static HolderIdGen getInstance() { return Holder.INSTANCE; }

        public String nextId() { return "O-" + next.getAndIncrement(); }
    }

    /* ---------------- enum: the shortest safe singleton ---------------- */
    enum EnumIdGen implements IdSource {
        INSTANCE;

        private final AtomicLong next = new AtomicLong(1);

        public String nextId() { return "O-" + next.getAndIncrement(); }
    }

    /* ---------------- what usually replaces all of the above ---------------- */
    static final class OrderService {
        private final IdSource ids;
        OrderService(IdSource ids) { this.ids = ids; }      // handed in; this class never says getInstance()
        String place() { return ids.nextId(); }
    }

    static final class OrderServiceGlobal {                 // reaches for the global itself
        String place() { return EagerIdGen.getInstance().nextId(); }
    }

    static final class AtomicIdGen implements IdSource {    // a plain class: no static state at all
        private final AtomicLong next = new AtomicLong(1);
        public String nextId() { return "O-" + next.getAndIncrement(); }
    }

    static void slowStart() {
        try { Thread.sleep(2); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }

    /* Starts n threads together; each calls get() many times. Returns the distinct objects seen. */
    static Set<Object> race(int n, Supplier<Object> get) throws InterruptedException {
        Set<Object> seen = Collections.synchronizedSet(Collections.newSetFromMap(new IdentityHashMap<>()));
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            Thread t = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                for (int j = 0; j < 1000; j++) seen.add(get.get());
            });
            ts.add(t);
            t.start();
        }
        go.countDown();
        for (Thread t : ts) t.join();
        return seen;
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Naive lazy: two threads pass the null check before either creates. Two instances.
        NaiveIdGen.resetForTest();
        NaiveIdGen.pauseAfterCheck = new CyclicBarrier(2);
        Thread a = new Thread(NaiveIdGen::getInstance), b = new Thread(NaiveIdGen::getInstance);
        a.start(); b.start(); a.join(); b.join();
        NaiveIdGen.pauseAfterCheck = null;
        assert NaiveIdGen.created.get() == 2 : "naive created " + NaiveIdGen.created.get();
        // Two generators means two counters: both hand out O-1.
        NaiveIdGen.resetForTest();
        NaiveIdGen first = NaiveIdGen.getInstance();
        NaiveIdGen.resetForTest();
        NaiveIdGen second = NaiveIdGen.getInstance();
        assert first.nextId().equals(second.nextId());       // "O-1" twice: a duplicate order number

        // The safe versions: 16 threads x 1000 calls, exactly one instance each.
        assert HolderIdGen.created.get() == 0;               // lazy: nothing made yet
        assert race(16, HolderIdGen::getInstance).size() == 1 && HolderIdGen.created.get() == 1;
        assert race(16, DclIdGen::getInstance).size() == 1 && DclIdGen.created.get() == 1;
        assert race(16, SyncIdGen::getInstance).size() == 1 && SyncIdGen.created.get() == 1;
        assert race(16, EagerIdGen::getInstance).size() == 1 && EagerIdGen.created.get() == 1;
        assert race(16, () -> EnumIdGen.INSTANCE).size() == 1;

        // Many threads sharing the one generator never get a duplicate id (the counter is atomic).
        Set<String> ids = Collections.synchronizedSet(new java.util.HashSet<>());
        race(8, () -> ids.add(HolderIdGen.getInstance().nextId()));
        assert ids.size() == 8 * 1000;

        // Enum: reflection cannot make a second one.
        boolean refused;
        try {
            var ctor = EnumIdGen.class.getDeclaredConstructors()[0];
            ctor.setAccessible(true);
            ctor.newInstance("SECOND", 1);
            refused = false;
        } catch (IllegalArgumentException e) {
            refused = e.getMessage().contains("Cannot reflectively create enum objects");
        }
        assert refused;
        // The holder version is not protected the same way: reflection can call the private constructor.
        var hc = HolderIdGen.class.getDeclaredConstructor();
        hc.setAccessible(true);
        assert hc.newInstance() != HolderIdGen.getInstance();

        // Why tests suffer: a global keeps its state from one test to the next.
        String test1 = new OrderServiceGlobal().place();
        String test2 = new OrderServiceGlobal().place();     // a "fresh" service, but not a fresh counter
        assert !test1.equals(test2);
        // With injection, each test makes its own generator, or a fake.
        assert new OrderService(new AtomicIdGen()).place().equals("O-1");
        assert new OrderService(new AtomicIdGen()).place().equals("O-1");
        assert new OrderService(() -> "T-1").place().equals("T-1");
        // Production makes exactly one and shares it, which is what Spring's singleton scope does.
        IdSource shared = new AtomicIdGen();
        OrderService web = new OrderService(shared), batch = new OrderService(shared);
        assert !web.place().equals(batch.place());

        System.out.println("naive lazy: 2 instances created by 2 threads; both hand out O-1");
        System.out.println("synchronized, double-checked + volatile, eager, holder, enum: 1 instance under 16 threads");
        System.out.println("enum refuses reflection; holder does not");
        System.out.println("injected: each test gets a fresh generator or a fake");
        System.out.println("Singletons: OK");
    }
}
