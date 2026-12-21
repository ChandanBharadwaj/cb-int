import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

/* Page 22 · Design an elevator system.
   A building with several cars, run in ticks (one tick is one floor of travel or one door step).
   - Direction, Motion, Doors   enums; Motion and Doors are the two halves of a car's state
   - Request                    sealed: HallCall (floor + direction, pressed in the hall) or
                                CarCall (floor only, pressed inside a car). Each has an id and
                                the riders waiting on it (riders only matter to the simulation).
   - CarScheduler               the stop order inside one car: Look (two sorted maps, up stops and
                                down stops), Look in SCAN mode (always ride to the end floor), Fcfs
   - Car                        one car: floor, heading, motion, doors, a scheduler and an inbox.
                                Only the car's own thread (or the tick loop) touches its fields;
                                everyone else sends it a Command through the inbox.
   - DispatchStrategy           which car answers a hall call: NearestCar, SameDirection (an
                                estimate of arrival time), RoundRobin
   - Dispatcher                 one lit button = one request (putIfAbsent), then pick a car
   - Building                   the clock, the cars, the dispatcher, fire recall, statistics
   - CarListener                observers: floor displays and hall lanterns
   main() runs a scripted flow, the edge cases (call on the current floor, a call for the floor the
   car is passing, emergency stop, fire recall, every illegal transition), SCAN vs LOOK vs FCFS on
   one list, the three dispatch strategies on the same random traffic, and a real-thread test where
   several threads press buttons while every car runs on its own thread. */
public class ElevatorSystem {

    /* ================= values ================= */
    enum Direction {
        UP, DOWN;
        int step() { return this == UP ? 1 : -1; }
        Direction flip() { return this == UP ? DOWN : UP; }
    }

    enum Motion { IDLE, MOVING_UP, MOVING_DOWN, STOPPED, EMERGENCY, MAINTENANCE }

    enum Doors { CLOSED, OPENING, OPEN, CLOSING }

    /** A person, used by the simulation to measure wait and ride time. */
    static final class Rider {
        final int from, to;
        final long appearedAt;
        long boardedAt = -1, arrivedAt = -1;
        Rider(int from, int to, long appearedAt) { this.from = from; this.to = to; this.appearedAt = appearedAt; }
    }

    /** What a car must do: stop at a floor. The command object that travels from a button to a car. */
    sealed interface Request permits HallCall, CarCall {
        long id();
        int floor();
        long pressedAt();
        List<Rider> riders();
    }
    record HallCall(long id, int floor, Direction dir, long pressedAt, List<Rider> riders) implements Request {}
    record CarCall(long id, int floor, long pressedAt, List<Rider> riders) implements Request {}

    /** The key of one hall button: floor 4, up. */
    record Button(int floor, Direction dir) {}

    /* ================= the stop order inside one car ================= */
    enum Action { OPEN, MOVE, REST }
    record Decision(Action action, Direction heading) {}

    interface CarScheduler {
        /** Store a request. passing = the car is moving through this floor and cannot stop. */
        void add(Request r, int floor, Direction heading, boolean passing);
        /** The car has just moved into floor f: should it stop? */
        boolean stopHere(int f, Direction heading);
        /** Is there a reason to keep moving in this direction? */
        boolean workAhead(int f, Direction heading);
        /** Doors are shut and the car stands at f: open here, move, or rest? */
        Decision decide(int f, Direction heading);
        /** The doors are open at f: remove and return the requests this stop answers. */
        List<Request> serve(int f, Direction heading);
        /** Hand back every hall call (emergency stop, service mode); car calls stay. */
        List<HallCall> takeHallCalls();
        List<Request> all();
        /** The farthest stop in this direction, or null. */
        Integer farthest(Direction heading);
        default int size() { return all().size(); }
        default boolean isEmpty() { return all().isEmpty(); }
    }

    /** LOOK: serve every stop ahead, turn round at the last request. In SCAN mode, ride to the end floor first. */
    static final class Look implements CarScheduler {
        final TreeMap<Integer, List<Request>> up = new TreeMap<>(), down = new TreeMap<>();
        final boolean scan;
        final int top;
        Look(int top, boolean scan) { this.top = top; this.scan = scan; }

        TreeMap<Integer, List<Request>> side(Direction d) { return d == Direction.UP ? up : down; }

        public void add(Request r, int floor, Direction heading, boolean passing) {
            Direction s;
            if (r instanceof HallCall h) s = h.dir();                     // a hall call is served going its way
            else if (r.floor() > floor) s = Direction.UP;
            else if (r.floor() < floor) s = Direction.DOWN;
            else if (passing) s = heading.flip();                         // too late to stop: on the way back
            else s = heading == null ? Direction.UP : heading;            // this floor: open again
            side(s).computeIfAbsent(r.floor(), k -> new ArrayList<>()).add(r);
        }

        public boolean workAhead(int f, Direction h) {
            if (h == null) return false;
            return h == Direction.UP ? up.higherKey(f) != null || down.higherKey(f) != null
                                     : up.lowerKey(f) != null || down.lowerKey(f) != null;
        }

        boolean atEnd(int f, Direction h) { return h == Direction.UP ? f >= top : f <= 0; }
        boolean turnsHere(int f, Direction h) { return scan ? atEnd(f, h) : !workAhead(f, h); }
        boolean keepGoing(int f, Direction h) { return scan ? !atEnd(f, h) && !isEmpty() : workAhead(f, h); }

        public boolean stopHere(int f, Direction h) {
            return side(h).containsKey(f) || (turnsHere(f, h) && side(h.flip()).containsKey(f));
        }

        public Decision decide(int f, Direction h) {
            if (isEmpty()) return new Decision(Action.REST, null);
            if (h == null) {                                              // idle: open here, or head for the oldest request
                if (up.containsKey(f)) return new Decision(Action.OPEN, Direction.UP);
                if (down.containsKey(f)) return new Decision(Action.OPEN, Direction.DOWN);
                Request first = all().stream().min((a, b) -> Long.compare(a.id(), b.id())).orElseThrow();
                return new Decision(Action.MOVE, first.floor() > f ? Direction.UP : Direction.DOWN);
            }
            if (side(h).containsKey(f)) return new Decision(Action.OPEN, h);
            if (keepGoing(f, h)) return new Decision(Action.MOVE, h);
            Direction o = h.flip();
            if (side(o).containsKey(f)) return new Decision(Action.OPEN, o);
            return new Decision(Action.MOVE, o);                          // what is left lies the other way
        }

        public List<Request> serve(int f, Direction h) {
            List<Request> out = new ArrayList<>();
            List<Request> a = side(h).remove(f);
            if (a != null) out.addAll(a);
            if (turnsHere(f, h)) {                                        // turning round: the other side boards too
                List<Request> b = side(h.flip()).remove(f);
                if (b != null) out.addAll(b);
            }
            return out;
        }

        public List<HallCall> takeHallCalls() {
            List<HallCall> out = new ArrayList<>();
            for (TreeMap<Integer, List<Request>> m : List.of(up, down)) {
                m.values().forEach(l -> l.removeIf(r -> r instanceof HallCall h && out.add(h)));
                m.values().removeIf(List::isEmpty);
            }
            return out;
        }

        public List<Request> all() {
            List<Request> out = new ArrayList<>();
            up.values().forEach(out::addAll);
            down.values().forEach(out::addAll);
            return out;
        }

        public Integer farthest(Direction h) {
            Integer a = h == Direction.UP ? lastKey(up) : firstKey(down), b = h == Direction.UP ? lastKey(down) : firstKey(up);
            if (a == null) return b;
            if (b == null) return a;
            return h == Direction.UP ? Math.max(a, b) : Math.min(a, b);
        }
        static Integer lastKey(TreeMap<Integer, ?> m) { return m.isEmpty() ? null : m.lastKey(); }
        static Integer firstKey(TreeMap<Integer, ?> m) { return m.isEmpty() ? null : m.firstKey(); }
    }

    /** First come, first served: go to the oldest request, ignore everything passed on the way. */
    static final class Fcfs implements CarScheduler {
        final List<Request> queue = new ArrayList<>();
        public void add(Request r, int floor, Direction heading, boolean passing) { queue.add(r); }
        public boolean stopHere(int f, Direction h) { return !queue.isEmpty() && queue.get(0).floor() == f; }
        public boolean workAhead(int f, Direction h) {
            if (queue.isEmpty() || h == null) return false;
            int t = queue.get(0).floor();
            return h == Direction.UP ? t > f : t < f;
        }
        public Decision decide(int f, Direction h) {
            if (queue.isEmpty()) return new Decision(Action.REST, null);
            int t = queue.get(0).floor();
            if (t == f) return new Decision(Action.OPEN, h == null ? Direction.UP : h);
            return new Decision(Action.MOVE, t > f ? Direction.UP : Direction.DOWN);
        }
        public List<Request> serve(int f, Direction h) {
            List<Request> out = new ArrayList<>();
            queue.removeIf(r -> r.floor() == f && out.add(r));             // everyone at this floor gets on or off
            return out;
        }
        public List<HallCall> takeHallCalls() {
            List<HallCall> out = new ArrayList<>();
            queue.removeIf(r -> r instanceof HallCall h && out.add(h));
            return out;
        }
        public List<Request> all() { return new ArrayList<>(queue); }
        public Integer farthest(Direction h) { return queue.isEmpty() ? null : queue.get(queue.size() - 1).floor(); }
    }

    /* ================= commands a car receives ================= */
    sealed interface Command permits Assign, Press, EmergencyStop, ResetEmergency, Service, Recall, DoorBlocked {}
    record Assign(HallCall call) implements Command {}
    record Press(CarCall call) implements Command {}
    record EmergencyStop() implements Command {}
    record ResetEmergency() implements Command {}
    record Service(boolean on) implements Command {}
    record Recall(boolean on, int floor) implements Command {}
    record DoorBlocked() implements Command {}

    /** Observers: a floor display in the car, a lantern in each hall. */
    interface CarListener {
        void onFloor(Car car, int floor, Direction heading);
        default void onDoors(Car car, Doors doors) {}
    }

    /* ================= one car ================= */
    static final class Car {
        /** The legal moves of each half of the state. Anything not listed is refused. */
        static final Map<Motion, Set<Motion>> MOTION = new EnumMap<>(Map.of(
            Motion.IDLE, EnumSet.of(Motion.STOPPED, Motion.MAINTENANCE),             // a call wakes it into STOPPED
            Motion.MOVING_UP, EnumSet.of(Motion.STOPPED, Motion.EMERGENCY),
            Motion.MOVING_DOWN, EnumSet.of(Motion.STOPPED, Motion.EMERGENCY),
            Motion.STOPPED, EnumSet.of(Motion.MOVING_UP, Motion.MOVING_DOWN, Motion.IDLE),
            Motion.EMERGENCY, EnumSet.of(Motion.STOPPED),
            Motion.MAINTENANCE, EnumSet.of(Motion.IDLE)));
        static final Map<Doors, Set<Doors>> DOORS = new EnumMap<>(Map.of(
            Doors.CLOSED, EnumSet.of(Doors.OPENING),
            Doors.OPENING, EnumSet.of(Doors.OPEN),
            Doors.OPEN, EnumSet.of(Doors.CLOSING),
            Doors.CLOSING, EnumSet.of(Doors.CLOSED, Doors.OPENING)));

        /** What the dispatcher may read from another thread: an immutable snapshot. */
        record Status(int id, int floor, Direction heading, Motion motion, int pending, Integer farthest, boolean available) {}

        final int id;
        final String name;
        final Building b;
        final CarScheduler stops;
        final BlockingQueue<Command> inbox = new LinkedBlockingQueue<>();
        // owned by the car: only tick() and the methods it calls touch these
        int floor;
        Direction heading;
        Motion motion = Motion.IDLE;
        Doors doors = Doors.CLOSED;
        boolean recall;
        int recallFloor;
        long floorsTravelled;
        String lastRefusal = "";
        volatile Status status;

        Car(int id, Building b, CarScheduler stops, int floor) {
            this.id = id; this.name = String.valueOf((char) ('A' + id)); this.b = b; this.stops = stops; this.floor = floor;
            publish();
        }

        void send(Command c) { inbox.add(c); }

        /* ----- guarded state changes: an illegal one is refused and remembered ----- */
        boolean setMotion(Motion to) {
            String why = null;
            if (!MOTION.get(motion).contains(to)) why = "no " + motion + " -> " + to + " transition";
            else if ((to == Motion.MOVING_UP || to == Motion.MOVING_DOWN || to == Motion.IDLE || to == Motion.MAINTENANCE)
                     && doors != Doors.CLOSED) why = to + " refused: doors are " + doors;
            if (why != null) { lastRefusal = why; return false; }
            motion = to;
            return true;
        }

        boolean setDoors(Doors to) {
            String why = null;
            if (!DOORS.get(doors).contains(to)) why = "no " + doors + " -> " + to + " transition";
            else if (to == Doors.OPENING && motion != Motion.STOPPED) why = "doors stay shut while " + motion;
            if (why != null) { lastRefusal = why; return false; }
            doors = to;
            for (CarListener l : b.listeners) l.onDoors(this, to);
            return true;
        }

        /* ----- one tick: read the inbox, then take one step ----- */
        void tick() {
            for (Command c; (c = inbox.poll()) != null; ) handle(c);
            switch (motion) {
                case EMERGENCY, MAINTENANCE -> { }
                case MOVING_UP, MOVING_DOWN -> moveOneFloor();
                case STOPPED, IDLE -> atFloor();
            }
            assert !(motion == Motion.MOVING_UP || motion == Motion.MOVING_DOWN) || doors == Doors.CLOSED : "moving with doors " + doors;
            publish();
        }

        void handle(Command c) {
            switch (c) {
                case Assign a -> {
                    if (!available()) b.dispatcher.reassign(a.call());       // stopped meanwhile: give it back
                    else stops.add(a.call(), floor, heading, passing());
                }
                case Press p -> {
                    if (recall || motion == Motion.MAINTENANCE) { lastRefusal = "car buttons are off"; return; }
                    stops.add(p.call(), floor, heading, passing());
                }
                case EmergencyStop e -> {
                    if (setMotion(Motion.EMERGENCY)) b.dispatcher.reassign(stops.takeHallCalls());
                }
                case ResetEmergency r -> setMotion(Motion.STOPPED);
                case Service s -> {
                    if (s.on() && setMotion(Motion.MAINTENANCE)) b.dispatcher.reassign(stops.takeHallCalls());
                    else if (!s.on() && motion == Motion.MAINTENANCE) setMotion(Motion.IDLE);
                }
                case Recall r -> {
                    recall = r.on(); recallFloor = r.floor();
                    if (recall) { stops.takeHallCalls(); clearAll(); }        // every call is cancelled
                }
                case DoorBlocked d -> setDoors(Doors.OPENING);               // only legal while CLOSING
            }
        }

        void clearAll() { while (!stops.isEmpty()) { Request r = stops.all().get(0); stops.serve(r.floor(), Direction.UP); stops.serve(r.floor(), Direction.DOWN); } }

        boolean passing() { return motion == Motion.MOVING_UP || motion == Motion.MOVING_DOWN; }
        boolean available() { return !recall && motion != Motion.EMERGENCY && motion != Motion.MAINTENANCE; }

        void moveOneFloor() {
            floor += heading.step();
            floorsTravelled++;
            for (CarListener l : b.listeners) l.onFloor(this, floor, heading);
            if (recall) {
                if (floor == recallFloor) { setMotion(Motion.STOPPED); setDoors(Doors.OPENING); }
                else if ((recallFloor > floor) != (heading == Direction.UP)) setMotion(Motion.STOPPED);   // wrong way: stop, then reverse
                return;
            }
            if (stops.stopHere(floor, heading)) { setMotion(Motion.STOPPED); setDoors(Doors.OPENING); }
            else if (!stops.workAhead(floor, heading)) setMotion(Motion.STOPPED);                       // its calls were taken away
        }

        void atFloor() {
            switch (doors) {
                case OPENING -> { setDoors(Doors.OPEN); if (!recall) serve(); }
                case OPEN -> { if (!(recall && floor == recallFloor)) setDoors(Doors.CLOSING); }   // fire recall: hold them open
                case CLOSING -> { setDoors(Doors.CLOSED); decide(); }      // shut: leave in the same tick
                case CLOSED -> decide();
            }
        }

        void decide() {
            if (recall) {
                if (floor == recallFloor) { if (motion == Motion.IDLE) setMotion(Motion.STOPPED); setDoors(Doors.OPENING); return; }
                heading = recallFloor > floor ? Direction.UP : Direction.DOWN;
                depart();
                return;
            }
            Decision d = stops.decide(floor, heading);
            heading = d.heading();
            switch (d.action()) {
                case OPEN -> { if (motion == Motion.IDLE) setMotion(Motion.STOPPED); setDoors(Doors.OPENING); }
                case MOVE -> depart();
                case REST -> { if (motion != Motion.IDLE) setMotion(Motion.IDLE); }
            }
        }

        /** Leave the floor in the current heading: IDLE wakes into STOPPED first, then the move is checked. */
        void depart() {
            if (motion == Motion.IDLE) setMotion(Motion.STOPPED);
            if (setMotion(heading == Direction.UP ? Motion.MOVING_UP : Motion.MOVING_DOWN)) moveOneFloor();
        }

        /** The doors are open: everyone this stop answers gets on or off. */
        void serve() {
            for (Request r : stops.serve(floor, heading == null ? Direction.UP : heading)) {
                b.served(this, r);
                for (Rider p : r.riders()) {
                    if (r instanceof HallCall) {
                        p.boardedAt = b.now;
                        b.waits.add(p.boardedAt - p.appearedAt);
                        List<Rider> one = new ArrayList<>(List.of(p));
                        stops.add(new CarCall(b.ids.incrementAndGet(), p.to, b.now, one), floor, heading, false);
                    } else {
                        p.arrivedAt = b.now;
                        b.rides.add(p.arrivedAt - p.boardedAt);
                    }
                }
            }
        }

        void publish() {
            status = new Status(id, floor, heading, motion, stops.size(), heading == null ? null : stops.farthest(heading), available());
        }

        /* ----- run on a thread of its own ----- */
        Thread start(AtomicReference<Throwable> failure) {
            Thread t = new Thread(() -> {
                try {
                    while (!Thread.currentThread().isInterrupted()) {
                        if (motion == Motion.IDLE && doors == Doors.CLOSED && stops.isEmpty()) {
                            Command c = inbox.poll(2, TimeUnit.MILLISECONDS);   // nothing to do: wait for a command
                            if (c != null) handle(c);
                        }
                        tick();
                    }
                } catch (InterruptedException stop) {
                    Thread.currentThread().interrupt();
                } catch (Throwable e) {
                    failure.compareAndSet(null, e);
                }
            }, "car-" + name);
            t.start();
            return t;
        }
    }

    /* ================= choosing a car ================= */
    interface DispatchStrategy {
        /** The id of the car that should answer this hall call, or -1 if no car is available. */
        int choose(HallCall call, List<Car.Status> cars);
    }

    /** The car with the fewest floors between it and the call, whatever it is doing. */
    static final class NearestCar implements DispatchStrategy {
        public int choose(HallCall call, List<Car.Status> cars) {
            int best = -1, bestCost = Integer.MAX_VALUE;
            for (Car.Status c : cars) {
                if (!c.available()) continue;
                int cost = Math.abs(c.floor() - call.floor());
                if (cost < bestCost) { best = c.id(); bestCost = cost; }
            }
            return best;
        }
    }

    /** An estimate of arrival time: a car already heading to the call, the same way, costs only the floors
        between; any other car must finish its run first. Each planned stop adds two ticks. */
    static final class SameDirection implements DispatchStrategy {
        static int cost(Car.Status c, HallCall call) {
            int f = call.floor(), cur = c.floor(), dist;
            Direction h = c.heading();
            boolean moving = c.motion() == Motion.MOVING_UP || c.motion() == Motion.MOVING_DOWN;
            if (h == null) dist = Math.abs(f - cur);
            else if (h == call.dir() && (h == Direction.UP ? f > cur || (f == cur && !moving) : f < cur || (f == cur && !moving)))
                dist = Math.abs(f - cur);                                   // on the way
            else {
                Integer far = c.farthest();
                int turn = h == Direction.UP ? Math.max(far == null ? cur : far, Math.max(f, cur))
                                             : Math.min(far == null ? cur : far, Math.min(f, cur));
                dist = Math.abs(turn - cur) + Math.abs(turn - f);           // finish the run, then come back
            }
            return dist + 2 * c.pending();
        }
        public int choose(HallCall call, List<Car.Status> cars) {
            int best = -1, bestCost = Integer.MAX_VALUE;
            for (Car.Status c : cars) {
                if (!c.available()) continue;
                int cost = cost(c, call);
                if (cost < bestCost) { best = c.id(); bestCost = cost; }
            }
            return best;
        }
    }

    /** Take turns, ignoring where the cars are. A baseline to beat. */
    static final class RoundRobin implements DispatchStrategy {
        final AtomicInteger next = new AtomicInteger();
        public int choose(HallCall call, List<Car.Status> cars) {
            for (int i = 0; i < cars.size(); i++) {
                Car.Status c = cars.get(Math.floorMod(next.getAndIncrement(), cars.size()));
                if (c.available()) return c.id();
            }
            return -1;
        }
    }

    /* ================= the dispatcher ================= */
    static final class Dispatcher {
        final Building b;
        final DispatchStrategy strategy;
        final Map<Button, HallCall> lit = new ConcurrentHashMap<>();       // lit buttons: one request each
        final ConcurrentLinkedQueue<HallCall> waiting = new ConcurrentLinkedQueue<>();   // no car free yet
        volatile boolean fireMode;

        Dispatcher(Building b, DispatchStrategy strategy) { this.b = b; this.strategy = strategy; }

        /** A hall button was pressed, on any thread. Returns the request it joined, or null if refused. */
        HallCall hallCall(int floor, Direction dir, Rider rider) {
            if (fireMode || floor < 0 || floor >= b.floors) return null;
            if ((dir == Direction.UP && floor == b.floors - 1) || (dir == Direction.DOWN && floor == 0)) return null;
            HallCall fresh = new HallCall(b.ids.incrementAndGet(), floor, dir, b.now, new CopyOnWriteArrayList<>());
            if (rider != null) fresh.riders().add(rider);
            HallCall old = lit.putIfAbsent(new Button(floor, dir), fresh);
            if (old != null) {                                               // already lit: same request
                if (rider != null) old.riders().add(rider);
                return old;
            }
            assign(fresh);
            return fresh;
        }

        void assign(HallCall call) {
            if (fireMode) return;
            List<Car.Status> view = new ArrayList<>();
            for (Car c : b.cars) view.add(c.status);                        // snapshots: may be a tick old
            int id = strategy.choose(call, view);
            if (id < 0) waiting.add(call);
            else b.cars.get(id).send(new Assign(call));
        }

        void reassign(HallCall call) { assign(call); }
        void reassign(Collection<HallCall> calls) { calls.forEach(this::assign); }

        /** Called every tick: calls that found no car try again. */
        void retry() {
            List<HallCall> again = new ArrayList<>();
            for (HallCall c; (c = waiting.poll()) != null; ) again.add(c);
            again.forEach(this::assign);
        }

        /** The doors opened for this call: its button goes dark. False if the button held another request. */
        boolean served(HallCall call) { return lit.remove(new Button(call.floor(), call.dir()), call); }
    }

    /* ================= the building ================= */
    static final class Building {
        final int floors;
        final List<Car> cars = new ArrayList<>();
        final Dispatcher dispatcher;
        final AtomicLong ids = new AtomicLong();
        final List<CarListener> listeners = new CopyOnWriteArrayList<>();
        final Map<Long, AtomicInteger> servedCount = new ConcurrentHashMap<>();
        final List<Long> waits = new ArrayList<>(), rides = new ArrayList<>();
        volatile long now;

        Building(int floors, DispatchStrategy strategy, int[] startFloors, boolean scan) {
            this.floors = floors;
            this.dispatcher = new Dispatcher(this, strategy);
            for (int i = 0; i < startFloors.length; i++) cars.add(new Car(i, this, new Look(floors - 1, scan), startFloors[i]));
        }

        Building(int floors, DispatchStrategy strategy, int... startFloors) { this(floors, strategy, startFloors, false); }

        /** One step of the simulation: deterministic, no wall clock. */
        void tick() {
            now++;
            dispatcher.retry();
            for (Car c : cars) c.tick();
        }

        void run(int ticks) { for (int i = 0; i < ticks; i++) tick(); }

        /** Car call: a button inside car c. Returns the request. */
        CarCall press(int car, int floor) {
            CarCall call = new CarCall(ids.incrementAndGet(), floor, now, new ArrayList<>());
            cars.get(car).send(new Press(call));
            return call;
        }

        void spawn(Rider r) { dispatcher.hallCall(r.from, r.to > r.from ? Direction.UP : Direction.DOWN, r); }

        void served(Car car, Request r) {
            servedCount.computeIfAbsent(r.id(), k -> new AtomicInteger()).incrementAndGet();
            if (r instanceof HallCall h) {
                boolean mine = dispatcher.served(h);
                assert mine : "two requests were live for button " + h.floor() + " " + h.dir();
            }
        }

        /** Fire recall: every car goes to the lobby without stopping and waits there with its doors open. */
        void fireRecall(boolean on) {
            dispatcher.fireMode = on;
            if (on) { dispatcher.lit.clear(); dispatcher.waiting.clear(); }
            for (Car c : cars) c.send(new Recall(on, 0));
        }

        boolean idle() {
            return dispatcher.waiting.isEmpty() && cars.stream().allMatch(c -> c.inbox.isEmpty() && c.stops.isEmpty() && c.doors == Doors.CLOSED);
        }
        long floorsTravelled() { return cars.stream().mapToLong(c -> c.floorsTravelled).sum(); }
        static double avg(List<Long> xs) { return xs.stream().mapToLong(Long::longValue).average().orElse(0); }
    }

    /* ================= one car, three stop orders ================= */
    record Run(String name, int floors, double avgWait, long lastServed, List<Integer> path) {}

    /** Single car, every request known at tick 0 (car calls), the same tick rules as the building. */
    static Run singleCar(String name, CarScheduler order, int start, int[] requests) {
        Building b = new Building(10, new NearestCar(), start);
        Car solo = new Car(0, b, order, start);
        b.cars.set(0, solo);
        List<Long> waits = new ArrayList<>();
        long[] last = {0};
        List<Integer> path = new ArrayList<>(List.of(start));
        Set<Long> ids = new HashSet<>();
        for (int f : requests) {
            CarCall c = new CarCall(b.ids.incrementAndGet(), f, 0, new ArrayList<>());
            ids.add(c.id());
            solo.send(new Press(c));
        }
        while (b.servedCount.size() < ids.size()) {
            int before = b.servedCount.size();
            b.tick();
            path.add(solo.floor);
            if (b.servedCount.size() > before) {
                for (int i = before; i < b.servedCount.size(); i++) waits.add(b.now);
                last[0] = b.now;
            }
            assert b.now < 500 : "did not finish";
        }
        return new Run(name, (int) solo.floorsTravelled, waits.stream().mapToLong(Long::longValue).average().orElse(0), last[0], path);
    }

    /* ================= checks ================= */
    static void scriptedFlow() {
        // Cars A at 0, B at 4, C at 9. A person on 6 wants to go down.
        Building b = new Building(10, new SameDirection(), 0, 4, 9);
        List<String> lantern = new ArrayList<>();
        b.listeners.add((car, floor, h) -> { if (floor == 6) lantern.add(car.name + h); });
        Rider p = new Rider(6, 1, 0);
        b.spawn(p);
        b.tick();
        assert b.cars.get(1).status.heading() == Direction.UP && b.cars.get(1).floor == 5 : "B (2 floors away, idle) answers 6 down";
        b.tick();
        assert b.cars.get(1).floor == 6 && b.cars.get(1).doors == Doors.OPENING : "B reaches 6 in 2 floors";
        b.tick();                                                          // doors open: the rider gets in
        assert p.boardedAt == 3 && b.dispatcher.lit.isEmpty() : "button goes dark when the doors open";
        b.run(30);
        assert p.arrivedAt > 0 && b.cars.get(1).floor == 1 : "rider delivered to 1";
        assert b.waits.equals(List.of(3L)) : "waited 3 ticks: two floors and the doors";
        assert b.rides.get(0) == p.arrivedAt - p.boardedAt;
        assert b.cars.get(0).floorsTravelled == 0 && b.cars.get(2).floorsTravelled == 0 : "A and C never moved";
        assert lantern.contains("BUP") : "the display saw B arrive at 6";
        System.out.println("flow: 6 down goes to B (idle, 2 floors away); doors open at tick 3; rider reaches 1 at tick " + p.arrivedAt + ": OK");
    }

    static void edgeCases() {
        // 1. A call on the floor where an idle car stands: no travel, the doors open.
        Building b = new Building(10, new NearestCar(), 4);
        HallCall c = b.dispatcher.hallCall(4, Direction.UP, null);
        b.run(2);
        assert b.cars.get(0).doors == Doors.OPEN && b.servedCount.get(c.id()).get() == 1 && b.cars.get(0).floorsTravelled == 0;
        // the same button pressed again while the doors are open: a new request, served by reopening
        b.run(2);
        HallCall again = b.dispatcher.hallCall(4, Direction.UP, null);
        assert again.id() != c.id();
        b.run(6);
        assert b.servedCount.get(again.id()).get() == 1 && b.cars.get(0).floorsTravelled == 0;

        // 2. Two people press 7-up before any car moves: one request.
        Building b2 = new Building(10, new NearestCar(), 0, 9);
        HallCall x = b2.dispatcher.hallCall(7, Direction.UP, null), y = b2.dispatcher.hallCall(7, Direction.UP, null);
        assert x == y && b2.dispatcher.lit.size() == 1;

        // 3. A car call for the floor the car is passing: too late to stop, served on the way back.
        Building b3 = new Building(10, new NearestCar(), 0);
        b3.press(0, 8);
        b3.run(4);                                                         // A is moving up, now at 4
        assert b3.cars.get(0).floor == 4 && b3.cars.get(0).motion == Motion.MOVING_UP;
        CarCall late = b3.press(0, 4);
        b3.run(40);
        assert b3.servedCount.get(late.id()).get() == 1 && b3.cars.get(0).floor == 4 : "served after the turn at 8";

        // 4. Emergency stop: the car freezes, its hall call moves to another car, its car call waits.
        Building b4 = new Building(10, new SameDirection(), 0, 9);
        CarCall inside = b4.press(0, 9);
        b4.run(3);
        HallCall h = b4.dispatcher.hallCall(5, Direction.UP, null);
        b4.tick();                                                         // A (on the way up) takes 5-up
        assert b4.cars.get(0).stops.all().contains(h);
        b4.cars.get(0).send(new EmergencyStop());
        b4.tick();
        int stuckAt = b4.cars.get(0).floor;
        assert b4.cars.get(0).motion == Motion.EMERGENCY && !b4.cars.get(0).stops.all().contains(h);
        b4.run(20);
        assert b4.cars.get(0).floor == stuckAt : "an emergency-stopped car does not move";
        assert b4.servedCount.get(h.id()).get() == 1 : "car B served 5-up instead";
        assert !b4.servedCount.containsKey(inside.id());
        b4.cars.get(0).send(new ResetEmergency());
        b4.run(30);
        assert b4.servedCount.get(inside.id()).get() == 1 : "after reset, A finishes its car call";

        // 5. Illegal events are refused: every pair of both tables.
        int refused = 0;
        Building b5 = new Building(10, new NearestCar(), 3);
        Car car = b5.cars.get(0);
        for (Motion from : Motion.values()) for (Motion to : Motion.values()) {
            car.motion = from; car.doors = Doors.CLOSED;
            boolean ok = car.setMotion(to);
            assert ok == Car.MOTION.get(from).contains(to) : from + " -> " + to;
            if (!ok) refused++;
        }
        for (Doors from : Doors.values()) for (Doors to : Doors.values()) {
            car.motion = Motion.STOPPED; car.doors = from;
            boolean ok = car.setDoors(to);
            assert ok == Car.DOORS.get(from).contains(to) : from + " -> " + to;
            if (!ok) refused++;
        }
        car.motion = Motion.STOPPED; car.doors = Doors.OPEN;
        assert !car.setMotion(Motion.MOVING_UP) && car.lastRefusal.contains("doors are OPEN") : "never move with the doors open";
        car.motion = Motion.MOVING_DOWN; car.doors = Doors.CLOSED;
        assert !car.setDoors(Doors.OPENING) && car.lastRefusal.contains("MOVING_DOWN") : "never open while moving";
        car.motion = Motion.IDLE;
        assert !car.setMotion(Motion.EMERGENCY) : "the emergency stop is for a moving car";

        // 6. Fire recall: every car to the lobby, doors held open, hall calls refused.
        Building b6 = new Building(10, new SameDirection(), 2, 7, 9);
        b6.press(2, 3);
        b6.dispatcher.hallCall(6, Direction.DOWN, null);
        b6.run(2);
        b6.fireRecall(true);
        b6.run(20);
        for (Car k : b6.cars) assert k.floor == 0 && k.doors == Doors.OPEN : "car " + k.name + " at the lobby, doors open";
        assert b6.dispatcher.hallCall(5, Direction.UP, null) == null : "hall buttons are off";
        b6.fireRecall(false);
        b6.run(5);
        for (Car k : b6.cars) assert k.motion == Motion.IDLE && k.doors == Doors.CLOSED;
        System.out.println("edge cases: call on this floor, duplicate press, passing floor, emergency stop, "
            + refused + " illegal transitions refused, fire recall: OK");
    }

    static void compareOrders() {
        int[] list = {6, 1, 5, 2, 0, 3};
        Run fcfs = singleCar("FCFS", new Fcfs(), 4, list);
        Run scan = singleCar("SCAN", new Look(9, true), 4, list);
        Run look = singleCar("LOOK", new Look(9, false), 4, list);
        for (Run r : List.of(fcfs, scan, look))
            System.out.printf("  %-4s floors %2d  average wait %.1f ticks  last stop at tick %d%n", r.name(), r.floors(), r.avgWait(), r.lastServed());
        assert fcfs.floors() == 19 && scan.floors() == 14 && look.floors() == 8;
        assert fcfs.lastServed() == 30 && scan.lastServed() == 25 && look.lastServed() == 19;
        assert look.avgWait() < scan.avgWait() && scan.avgWait() < fcfs.avgWait();
        assert look.lastServed() < scan.lastServed() && scan.lastServed() < fcfs.lastServed();
        System.out.println("stop order: start 4, requests 6 1 5 2 0 3; FCFS 19 floors, SCAN 14, LOOK 8: OK");
    }

    /** Random traffic from one seed: the same riders for every strategy. */
    static Building simulate(DispatchStrategy s, long seed, int ticks) {
        Building b = new Building(10, s, 0, 0, 0);
        Random rnd = new Random(seed);
        for (int t = 0; t < ticks; t++) {
            if (rnd.nextDouble() < 0.25) {
                int from = rnd.nextDouble() < 0.4 ? 0 : 1 + rnd.nextInt(9), to;
                do { to = rnd.nextInt(10); } while (to == from);
                b.spawn(new Rider(from, to, b.now));
            }
            b.tick();
        }
        for (int t = 0; t < 400 && !b.idle(); t++) b.tick();
        assert b.idle() : "every rider delivered";
        return b;
    }

    static void compareStrategies() {
        Building near = simulate(new NearestCar(), 22, 600), same = simulate(new SameDirection(), 22, 600), rr = simulate(new RoundRobin(), 22, 600);
        for (var e : List.of(Map.entry("nearest car", near), Map.entry("same direction", same), Map.entry("round robin", rr)))
            System.out.printf("  %-15s riders %d  average wait %.1f  average ride %.1f  floors %d%n", e.getKey(),
                e.getValue().waits.size(), Building.avg(e.getValue().waits), Building.avg(e.getValue().rides), e.getValue().floorsTravelled());
        assert near.waits.size() == same.waits.size() && same.waits.size() == rr.waits.size() && near.rides.size() == near.waits.size();
        assert Building.avg(same.waits) < Building.avg(rr.waits) && Building.avg(same.waits) < Building.avg(near.waits);
        System.out.println("dispatch: same riders for each strategy; same direction waits least: OK");
    }

    /** Real threads: three cars each on a thread, six threads pressing buttons. Every request served exactly once. */
    static void threads() throws InterruptedException {
        Building b = new Building(10, new SameDirection(), 0, 5, 9);
        AtomicReference<Throwable> failure = new AtomicReference<>();
        List<Thread> carThreads = new ArrayList<>();
        for (Car c : b.cars) carThreads.add(c.start(failure));
        int pressers = 6, each = 400;
        Set<Long> issued = ConcurrentHashMap.newKeySet();
        AtomicInteger presses = new AtomicInteger();
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int t = 0; t < pressers; t++) {
            final int seed = t;
            Thread th = new Thread(() -> {
                Random rnd = new Random(seed);
                try { go.await(); } catch (InterruptedException e) { return; }
                for (int i = 0; i < each; i++) {
                    int f = rnd.nextInt(10);
                    if (rnd.nextBoolean()) {
                        Direction d = f == 0 ? Direction.UP : f == 9 ? Direction.DOWN : rnd.nextBoolean() ? Direction.UP : Direction.DOWN;
                        issued.add(b.dispatcher.hallCall(f, d, null).id());
                    } else {
                        issued.add(b.press(rnd.nextInt(3), f).id());
                    }
                    presses.incrementAndGet();
                    if (i % 50 == 0) Thread.yield();
                }
            }, "presser-" + t);
            ts.add(th);
            th.start();
        }
        go.countDown();
        for (Thread th : ts) th.join();
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(20);
        while (!issued.stream().allMatch(b.servedCount::containsKey) && System.nanoTime() < deadline && failure.get() == null) Thread.sleep(5);
        for (Thread th : carThreads) th.interrupt();
        for (Thread th : carThreads) th.join();
        assert failure.get() == null : "a car thread failed: " + failure.get();
        assert issued.stream().allMatch(b.servedCount::containsKey) : "every request served";
        assert b.servedCount.values().stream().allMatch(n -> n.get() == 1) : "no request served twice";
        assert b.servedCount.keySet().equals(issued) : "nothing served that was not asked for";
        assert b.dispatcher.lit.isEmpty() : "every hall button went dark";
        System.out.println("threads: " + presses.get() + " presses from " + pressers + " threads became " + issued.size()
            + " requests; 3 car threads served each exactly once: OK");
    }

    public static void main(String[] args) throws InterruptedException {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        scriptedFlow();
        edgeCases();
        compareOrders();
        compareStrategies();
        threads();
        System.out.println("ElevatorSystem: OK");
    }
}
