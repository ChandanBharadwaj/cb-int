"""Design an elevator system: several cars, hall calls and car calls, run in ticks.

Mirrors code/22-elevator/ElevatorSystem.java and page 22 (Design an elevator system).
- Direction, Motion, Doors   enums; Motion and Doors are the two halves of a car's state
- HallCall, CarCall          the two kinds of request (a union alias, Request). Each has an id
                             and the riders waiting on it (riders only matter to the simulation)
- CarScheduler (Protocol)    the stop order inside one car: Look (up stops and down stops, two
                             dicts from floor to requests), Look in SCAN mode, Fcfs
- Car                        floor, heading, motion, doors, a scheduler and an inbox. Only the
                             car's own thread (or the tick loop) touches its fields; everyone
                             else puts a command in its queue.SimpleQueue.
- DispatchStrategy (Protocol) NearestCar, SameDirection (an estimate of arrival time), RoundRobin
- Dispatcher                 one lit button = one request (setdefault under a lock), then a car
- Building                   the clock, the cars, the dispatcher, fire recall, statistics
What differs in Python:
- There is no TreeMap. With ten floors, "is there a stop above floor f?" scans at most ten keys,
  so plain dicts are fine. For a 200-floor tower, keep sorted key lists with bisect, or a
  min-heap of up stops and a max-heap of down stops (heapq with negated floors).
- The GIL does not make "is this button lit? then light it" atomic: a thread can be switched out
  between the two steps, so the dispatcher holds a lock around them.
"""
from __future__ import annotations

import queue
import random
import threading
from dataclasses import dataclass, field
from enum import Enum
from itertools import count
from typing import Protocol, Union


# ================= values =================
class Direction(Enum):
    UP = 1
    DOWN = -1

    def flip(self) -> Direction:
        return Direction.DOWN if self is Direction.UP else Direction.UP


class Motion(Enum):
    IDLE = "idle"
    MOVING_UP = "moving up"
    MOVING_DOWN = "moving down"
    STOPPED = "stopped"
    EMERGENCY = "emergency"
    MAINTENANCE = "maintenance"


class Doors(Enum):
    CLOSED = "closed"
    OPENING = "opening"
    OPEN = "open"
    CLOSING = "closing"


MOVING = (Motion.MOVING_UP, Motion.MOVING_DOWN)


@dataclass(eq=False)
class Rider:
    src: int
    dst: int
    appeared_at: int
    boarded_at: int = -1
    arrived_at: int = -1


@dataclass(eq=False)
class HallCall:
    id: int
    floor: int
    dir: Direction
    pressed_at: int
    riders: list[Rider] = field(default_factory=list)


@dataclass(eq=False)
class CarCall:
    id: int
    floor: int
    pressed_at: int
    riders: list[Rider] = field(default_factory=list)


Request = Union[HallCall, CarCall]


# ================= the stop order inside one car =================
OPEN, MOVE, REST = "open", "move", "rest"


class CarScheduler(Protocol):
    def add(self, r: Request, floor: int, heading: Direction | None, passing: bool) -> None: ...
    def stop_here(self, f: int, heading: Direction) -> bool: ...
    def work_ahead(self, f: int, heading: Direction | None) -> bool: ...
    def decide(self, f: int, heading: Direction | None) -> tuple[str, Direction | None]: ...
    def serve(self, f: int, heading: Direction) -> list[Request]: ...
    def take_hall_calls(self) -> list[HallCall]: ...
    def all(self) -> list[Request]: ...
    def farthest(self, heading: Direction) -> int | None: ...


class Look:
    """LOOK: serve every stop ahead, turn round at the last request. scan=True: ride to the end floor first."""

    def __init__(self, top: int, scan: bool = False) -> None:
        self.top, self.scan = top, scan
        self.up: dict[int, list[Request]] = {}
        self.down: dict[int, list[Request]] = {}

    def side(self, d: Direction) -> dict[int, list[Request]]:
        return self.up if d is Direction.UP else self.down

    def add(self, r: Request, floor: int, heading: Direction | None, passing: bool) -> None:
        if isinstance(r, HallCall):
            s = r.dir                                   # a hall call is served going its way
        elif r.floor > floor:
            s = Direction.UP
        elif r.floor < floor:
            s = Direction.DOWN
        elif passing:
            s = heading.flip()                          # too late to stop: on the way back
        else:
            s = heading or Direction.UP                 # this floor: open again
        self.side(s).setdefault(r.floor, []).append(r)

    def work_ahead(self, f: int, h: Direction | None) -> bool:
        if h is None:
            return False
        keys = list(self.up) + list(self.down)
        return any(k > f for k in keys) if h is Direction.UP else any(k < f for k in keys)

    def at_end(self, f: int, h: Direction) -> bool:
        return f >= self.top if h is Direction.UP else f <= 0

    def turns_here(self, f: int, h: Direction) -> bool:
        return self.at_end(f, h) if self.scan else not self.work_ahead(f, h)

    def keep_going(self, f: int, h: Direction) -> bool:
        return (not self.at_end(f, h) and bool(self.all())) if self.scan else self.work_ahead(f, h)

    def stop_here(self, f: int, h: Direction) -> bool:
        return f in self.side(h) or (self.turns_here(f, h) and f in self.side(h.flip()))

    def decide(self, f: int, h: Direction | None) -> tuple[str, Direction | None]:
        if not self.all():
            return REST, None
        if h is None:                                   # idle: open here, or head for the oldest request
            if f in self.up:
                return OPEN, Direction.UP
            if f in self.down:
                return OPEN, Direction.DOWN
            first = min(self.all(), key=lambda r: r.id)
            return MOVE, Direction.UP if first.floor > f else Direction.DOWN
        if f in self.side(h):
            return OPEN, h
        if self.keep_going(f, h):
            return MOVE, h
        o = h.flip()
        if f in self.side(o):
            return OPEN, o
        return MOVE, o                                  # what is left lies the other way

    def serve(self, f: int, h: Direction) -> list[Request]:
        out = self.side(h).pop(f, [])
        if self.turns_here(f, h):                       # turning round: the other side boards too
            out = out + self.side(h.flip()).pop(f, [])
        return out

    def take_hall_calls(self) -> list[HallCall]:
        out: list[HallCall] = []
        for m in (self.up, self.down):
            for f in list(m):
                out += [r for r in m[f] if isinstance(r, HallCall)]
                m[f] = [r for r in m[f] if not isinstance(r, HallCall)]
                if not m[f]:
                    del m[f]
        return out

    def all(self) -> list[Request]:
        return [r for m in (self.up, self.down) for rs in m.values() for r in rs]

    def farthest(self, h: Direction) -> int | None:
        keys = list(self.up) + list(self.down)
        if not keys:
            return None
        return max(keys) if h is Direction.UP else min(keys)


class Fcfs:
    """First come, first served: go to the oldest request, ignore everything passed on the way."""

    def __init__(self) -> None:
        self.queue: list[Request] = []

    def add(self, r: Request, floor: int, heading: Direction | None, passing: bool) -> None:
        self.queue.append(r)

    def stop_here(self, f: int, h: Direction) -> bool:
        return bool(self.queue) and self.queue[0].floor == f

    def work_ahead(self, f: int, h: Direction | None) -> bool:
        if not self.queue or h is None:
            return False
        t = self.queue[0].floor
        return t > f if h is Direction.UP else t < f

    def decide(self, f: int, h: Direction | None) -> tuple[str, Direction | None]:
        if not self.queue:
            return REST, None
        t = self.queue[0].floor
        if t == f:
            return OPEN, h or Direction.UP
        return MOVE, Direction.UP if t > f else Direction.DOWN

    def serve(self, f: int, h: Direction) -> list[Request]:
        out = [r for r in self.queue if r.floor == f]   # everyone at this floor gets on or off
        self.queue = [r for r in self.queue if r.floor != f]
        return out

    def take_hall_calls(self) -> list[HallCall]:
        out = [r for r in self.queue if isinstance(r, HallCall)]
        self.queue = [r for r in self.queue if not isinstance(r, HallCall)]
        return out

    def all(self) -> list[Request]:
        return list(self.queue)

    def farthest(self, h: Direction) -> int | None:
        return self.queue[-1].floor if self.queue else None


# ================= commands a car receives =================
@dataclass(frozen=True)
class Assign:
    call: HallCall


@dataclass(frozen=True)
class Press:
    call: CarCall


@dataclass(frozen=True)
class EmergencyStop:
    pass


@dataclass(frozen=True)
class ResetEmergency:
    pass


@dataclass(frozen=True)
class Service:
    on: bool


@dataclass(frozen=True)
class Recall:
    on: bool
    floor: int = 0


@dataclass(frozen=True)
class DoorBlocked:
    pass


Command = Union[Assign, Press, EmergencyStop, ResetEmergency, Service, Recall, DoorBlocked]


class CarListener(Protocol):
    """Observers: a floor display in the car, a lantern in each hall."""

    def on_floor(self, car: Car, floor: int, heading: Direction) -> None: ...


# ================= one car =================
MOTION_NEXT = {
    Motion.IDLE: {Motion.STOPPED, Motion.MAINTENANCE},          # a call wakes it into STOPPED
    Motion.MOVING_UP: {Motion.STOPPED, Motion.EMERGENCY},
    Motion.MOVING_DOWN: {Motion.STOPPED, Motion.EMERGENCY},
    Motion.STOPPED: {Motion.MOVING_UP, Motion.MOVING_DOWN, Motion.IDLE},
    Motion.EMERGENCY: {Motion.STOPPED},
    Motion.MAINTENANCE: {Motion.IDLE},
}
DOORS_NEXT = {
    Doors.CLOSED: {Doors.OPENING},
    Doors.OPENING: {Doors.OPEN},
    Doors.OPEN: {Doors.CLOSING},
    Doors.CLOSING: {Doors.CLOSED, Doors.OPENING},
}


@dataclass(frozen=True)
class Status:
    """What the dispatcher may read from another thread: an immutable snapshot."""
    id: int
    floor: int
    heading: Direction | None
    motion: Motion
    pending: int
    farthest: int | None
    available: bool


class Car:
    def __init__(self, cid: int, b: Building, stops: CarScheduler, floor: int) -> None:
        self.id, self.name, self.b, self.stops = cid, chr(ord("A") + cid), b, stops
        self.inbox: queue.SimpleQueue[Command] = queue.SimpleQueue()
        # owned by the car: only tick() and the methods it calls touch these
        self.floor = floor
        self.heading: Direction | None = None
        self.motion = Motion.IDLE
        self.doors = Doors.CLOSED
        self.recall = False
        self.recall_floor = 0
        self.floors_travelled = 0
        self.last_refusal = ""
        self.status = self._snapshot()

    def send(self, c: Command) -> None:
        self.inbox.put(c)

    # ----- guarded state changes: an illegal one is refused and remembered -----
    def set_motion(self, to: Motion) -> bool:
        why = None
        if to not in MOTION_NEXT[self.motion]:
            why = f"no {self.motion.name} -> {to.name} transition"
        elif to in (*MOVING, Motion.IDLE, Motion.MAINTENANCE) and self.doors is not Doors.CLOSED:
            why = f"{to.name} refused: doors are {self.doors.name}"
        if why:
            self.last_refusal = why
            return False
        self.motion = to
        return True

    def set_doors(self, to: Doors) -> bool:
        why = None
        if to not in DOORS_NEXT[self.doors]:
            why = f"no {self.doors.name} -> {to.name} transition"
        elif to is Doors.OPENING and self.motion is not Motion.STOPPED:
            why = f"doors stay shut while {self.motion.name}"
        if why:
            self.last_refusal = why
            return False
        self.doors = to
        return True

    # ----- one tick: read the inbox, then take one step -----
    def tick(self) -> None:
        while True:
            try:
                self.handle(self.inbox.get_nowait())
            except queue.Empty:
                break
        if self.motion in MOVING:
            self.move_one_floor()
        elif self.motion in (Motion.STOPPED, Motion.IDLE):
            self.at_floor()
        assert self.motion not in MOVING or self.doors is Doors.CLOSED, f"moving with doors {self.doors}"
        self.status = self._snapshot()

    def handle(self, c: Command) -> None:
        match c:
            case Assign(call):
                if not self.available():
                    self.b.dispatcher.assign(call)          # stopped meanwhile: give it back
                else:
                    self.stops.add(call, self.floor, self.heading, self.passing())
            case Press(call):
                if self.recall or self.motion is Motion.MAINTENANCE:
                    self.last_refusal = "car buttons are off"
                else:
                    self.stops.add(call, self.floor, self.heading, self.passing())
            case EmergencyStop():
                if self.set_motion(Motion.EMERGENCY):
                    for h in self.stops.take_hall_calls():
                        self.b.dispatcher.assign(h)
            case ResetEmergency():
                self.set_motion(Motion.STOPPED)
            case Service(on):
                if on and self.set_motion(Motion.MAINTENANCE):
                    for h in self.stops.take_hall_calls():
                        self.b.dispatcher.assign(h)
                elif not on and self.motion is Motion.MAINTENANCE:
                    self.set_motion(Motion.IDLE)
            case Recall(on, floor):
                self.recall, self.recall_floor = on, floor
                if on:                                      # every call is cancelled
                    for r in self.stops.all():
                        self.stops.serve(r.floor, Direction.UP)
                        self.stops.serve(r.floor, Direction.DOWN)
            case DoorBlocked():
                self.set_doors(Doors.OPENING)               # only legal while CLOSING

    def passing(self) -> bool:
        return self.motion in MOVING

    def available(self) -> bool:
        return not self.recall and self.motion not in (Motion.EMERGENCY, Motion.MAINTENANCE)

    def move_one_floor(self) -> None:
        self.floor += self.heading.value
        self.floors_travelled += 1
        for listener in self.b.listeners:
            listener.on_floor(self, self.floor, self.heading)
        if self.recall:
            if self.floor == self.recall_floor:
                self.set_motion(Motion.STOPPED)
                self.set_doors(Doors.OPENING)
            elif (self.recall_floor > self.floor) != (self.heading is Direction.UP):
                self.set_motion(Motion.STOPPED)             # wrong way: stop, then reverse
            return
        if self.stops.stop_here(self.floor, self.heading):
            self.set_motion(Motion.STOPPED)
            self.set_doors(Doors.OPENING)
        elif not self.stops.work_ahead(self.floor, self.heading):
            self.set_motion(Motion.STOPPED)                 # its calls were taken away

    def at_floor(self) -> None:
        if self.doors is Doors.OPENING:
            self.set_doors(Doors.OPEN)
            if not self.recall:
                self.serve()
        elif self.doors is Doors.OPEN:
            if not (self.recall and self.floor == self.recall_floor):   # fire recall: hold them open
                self.set_doors(Doors.CLOSING)
        elif self.doors is Doors.CLOSING:
            self.set_doors(Doors.CLOSED)                    # shut: leave in the same tick
            self.decide()
        else:
            self.decide()

    def decide(self) -> None:
        if self.recall:
            if self.floor == self.recall_floor:
                if self.motion is Motion.IDLE:
                    self.set_motion(Motion.STOPPED)
                self.set_doors(Doors.OPENING)
                return
            self.heading = Direction.UP if self.recall_floor > self.floor else Direction.DOWN
            self.depart()
            return
        action, self.heading = self.stops.decide(self.floor, self.heading)
        if action == OPEN:
            if self.motion is Motion.IDLE:
                self.set_motion(Motion.STOPPED)
            self.set_doors(Doors.OPENING)
        elif action == MOVE:
            self.depart()
        elif self.motion is not Motion.IDLE:
            self.set_motion(Motion.IDLE)

    def depart(self) -> None:
        """Leave the floor in the current heading: IDLE wakes into STOPPED first, then the move is checked."""
        if self.motion is Motion.IDLE:
            self.set_motion(Motion.STOPPED)
        if self.set_motion(Motion.MOVING_UP if self.heading is Direction.UP else Motion.MOVING_DOWN):
            self.move_one_floor()

    def serve(self) -> None:
        """The doors are open: everyone this stop answers gets on or off."""
        b = self.b
        for r in self.stops.serve(self.floor, self.heading or Direction.UP):
            b.served(r)
            for p in r.riders:
                if isinstance(r, HallCall):
                    p.boarded_at = b.now
                    b.waits.append(p.boarded_at - p.appeared_at)
                    self.stops.add(CarCall(next(b.ids), p.dst, b.now, [p]), self.floor, self.heading, False)
                else:
                    p.arrived_at = b.now
                    b.rides.append(p.arrived_at - p.boarded_at)

    def _snapshot(self) -> Status:
        far = self.stops.farthest(self.heading) if self.heading else None
        return Status(self.id, self.floor, self.heading, self.motion, len(self.stops.all()), far, self.available())

    # ----- run on a thread of its own -----
    def start(self, stop: threading.Event, failures: list[BaseException]) -> threading.Thread:
        def loop() -> None:
            try:
                while not stop.is_set():
                    if self.motion is Motion.IDLE and self.doors is Doors.CLOSED and not self.stops.all():
                        try:                                # nothing to do: wait for a command
                            self.handle(self.inbox.get(timeout=0.002))
                        except queue.Empty:
                            pass
                    self.tick()
            except BaseException as e:                     # noqa: BLE001 - reported to the test
                failures.append(e)
        t = threading.Thread(target=loop, name=f"car-{self.name}")
        t.start()
        return t


# ================= choosing a car =================
class DispatchStrategy(Protocol):
    def choose(self, call: HallCall, cars: list[Status]) -> int:
        """The id of the car that should answer this hall call, or -1 if no car is available."""
        ...


class NearestCar:
    """The car with the fewest floors between it and the call, whatever it is doing."""

    def choose(self, call: HallCall, cars: list[Status]) -> int:
        free = [c for c in cars if c.available]
        return min(free, key=lambda c: (abs(c.floor - call.floor), c.id)).id if free else -1


class SameDirection:
    """An estimate of arrival time: a car already heading to the call, the same way, costs only the
    floors between; any other car must finish its run first. Each planned stop adds two ticks."""

    @staticmethod
    def cost(c: Status, call: HallCall) -> int:
        f, cur, h = call.floor, c.floor, c.heading
        moving = c.motion in MOVING
        if h is None:
            dist = abs(f - cur)
        elif h is call.dir and ((f > cur if h is Direction.UP else f < cur) or (f == cur and not moving)):
            dist = abs(f - cur)                         # on the way
        else:
            far = cur if c.farthest is None else c.farthest
            turn = max(far, f, cur) if h is Direction.UP else min(far, f, cur)
            dist = abs(turn - cur) + abs(turn - f)      # finish the run, then come back
        return dist + 2 * c.pending

    def choose(self, call: HallCall, cars: list[Status]) -> int:
        free = [c for c in cars if c.available]
        return min(free, key=lambda c: (self.cost(c, call), c.id)).id if free else -1


class RoundRobin:
    """Take turns, ignoring where the cars are. A baseline to beat."""

    def __init__(self) -> None:
        self.next = 0
        self.lock = threading.Lock()

    def choose(self, call: HallCall, cars: list[Status]) -> int:
        for _ in cars:
            with self.lock:
                c = cars[self.next % len(cars)]
                self.next += 1
            if c.available:
                return c.id
        return -1


# ================= the dispatcher =================
class Dispatcher:
    def __init__(self, b: Building, strategy: DispatchStrategy) -> None:
        self.b, self.strategy = b, strategy
        self.lit: dict[tuple[int, Direction], HallCall] = {}   # lit buttons: one request each
        self.lock = threading.Lock()
        self.waiting: queue.SimpleQueue[HallCall] = queue.SimpleQueue()   # no car free yet
        self.fire_mode = False

    def hall_call(self, floor: int, d: Direction, rider: Rider | None = None) -> HallCall | None:
        """A hall button was pressed, on any thread. Returns the request it joined, or None if refused."""
        b = self.b
        if self.fire_mode or not 0 <= floor < b.floors:
            return None
        if (d is Direction.UP and floor == b.floors - 1) or (d is Direction.DOWN and floor == 0):
            return None
        with self.lock:                                 # check and light in one step
            old = self.lit.get((floor, d))
            if old is not None:                         # already lit: same request
                if rider:
                    old.riders.append(rider)
                return old
            call = HallCall(next(b.ids), floor, d, b.now, [rider] if rider else [])
            self.lit[(floor, d)] = call
        self.assign(call)
        return call

    def assign(self, call: HallCall) -> None:
        if self.fire_mode:
            return
        cid = self.strategy.choose(call, [c.status for c in self.b.cars])   # snapshots: may be a tick old
        if cid < 0:
            self.waiting.put(call)
        else:
            self.b.cars[cid].send(Assign(call))

    def retry(self) -> None:
        """Called every tick: calls that found no car try again."""
        again = []
        while not self.waiting.empty():
            again.append(self.waiting.get_nowait())
        for c in again:
            self.assign(c)

    def served(self, call: HallCall) -> bool:
        """The doors opened for this call: its button goes dark. False if the button held another request."""
        with self.lock:
            if self.lit.get((call.floor, call.dir)) is call:
                del self.lit[(call.floor, call.dir)]
                return True
            return False


# ================= the building =================
class Building:
    def __init__(self, floors: int, strategy: DispatchStrategy, *start: int, scan: bool = False) -> None:
        self.floors = floors
        self.ids = count(1)                             # next() on itertools.count is atomic in CPython
        self.dispatcher = Dispatcher(self, strategy)
        self.listeners: list[CarListener] = []
        self.served_count: dict[int, int] = {}
        self.served_lock = threading.Lock()
        self.waits: list[int] = []
        self.rides: list[int] = []
        self.now = 0
        self.cars = [Car(i, self, Look(floors - 1, scan), f) for i, f in enumerate(start)]

    def tick(self) -> None:
        """One step of the simulation: deterministic, no wall clock."""
        self.now += 1
        self.dispatcher.retry()
        for c in self.cars:
            c.tick()

    def run(self, ticks: int) -> None:
        for _ in range(ticks):
            self.tick()

    def press(self, car: int, floor: int) -> CarCall:
        """Car call: a button inside car `car`."""
        call = CarCall(next(self.ids), floor, self.now, [])
        self.cars[car].send(Press(call))
        return call

    def spawn(self, r: Rider) -> None:
        self.dispatcher.hall_call(r.src, Direction.UP if r.dst > r.src else Direction.DOWN, r)

    def served(self, r: Request) -> None:
        with self.served_lock:
            self.served_count[r.id] = self.served_count.get(r.id, 0) + 1
        if isinstance(r, HallCall):
            assert self.dispatcher.served(r), f"two requests were live for button {r.floor} {r.dir.name}"

    def fire_recall(self, on: bool) -> None:
        """Fire recall: every car goes to the lobby without stopping and waits there with its doors open."""
        self.dispatcher.fire_mode = on
        if on:
            with self.dispatcher.lock:
                self.dispatcher.lit.clear()
            while not self.dispatcher.waiting.empty():
                self.dispatcher.waiting.get_nowait()
        for c in self.cars:
            c.send(Recall(on, 0))

    def idle(self) -> bool:
        return self.dispatcher.waiting.empty() and all(
            c.inbox.empty() and not c.stops.all() and c.doors is Doors.CLOSED for c in self.cars)

    def floors_travelled(self) -> int:
        return sum(c.floors_travelled for c in self.cars)


def avg(xs: list[int]) -> float:
    return sum(xs) / len(xs) if xs else 0.0


# ================= one car, three stop orders =================
def single_car(order: CarScheduler, start: int, requests: list[int]) -> tuple[int, float, int, list[int]]:
    """Single car, every request known at tick 0, the same tick rules as the building."""
    b = Building(10, NearestCar(), start)
    solo = Car(0, b, order, start)
    b.cars[0] = solo
    for f in requests:
        solo.send(Press(CarCall(next(b.ids), f, 0, [])))
    waits, last, path = [], 0, [start]
    while len(b.served_count) < len(requests):
        before = len(b.served_count)
        b.tick()
        path.append(solo.floor)
        if len(b.served_count) > before:
            waits += [b.now] * (len(b.served_count) - before)
            last = b.now
        assert b.now < 500, "did not finish"
    return solo.floors_travelled, avg(waits), last, path


# ================= checks =================
def scripted_flow() -> None:
    # Cars A at 0, B at 4, C at 9. A person on 6 wants to go down.
    b = Building(10, SameDirection(), 0, 4, 9)
    seen: list[str] = []

    class Lantern:
        def on_floor(self, car: Car, floor: int, heading: Direction) -> None:
            if floor == 6:
                seen.append(car.name + heading.name)

    b.listeners.append(Lantern())
    p = Rider(6, 1, 0)
    b.spawn(p)
    b.tick()
    assert b.cars[1].status.heading is Direction.UP and b.cars[1].floor == 5, "B (2 floors away, idle) answers 6 down"
    b.tick()
    assert b.cars[1].floor == 6 and b.cars[1].doors is Doors.OPENING, "B reaches 6 in 2 floors"
    b.tick()                                            # doors open: the rider gets in
    assert p.boarded_at == 3 and not b.dispatcher.lit, "button goes dark when the doors open"
    b.run(30)
    assert p.arrived_at > 0 and b.cars[1].floor == 1, "rider delivered to 1"
    assert b.waits == [3], "waited 3 ticks: two floors and the doors"
    assert b.cars[0].floors_travelled == 0 and b.cars[2].floors_travelled == 0, "A and C never moved"
    assert "BUP" in seen, "the display saw B arrive at 6"
    print(f"flow: 6 down goes to B (idle, 2 floors away); doors open at tick 3; rider reaches 1 at tick {p.arrived_at}: OK")


def edge_cases() -> None:
    # 1. A call on the floor where an idle car stands: no travel, the doors open.
    b = Building(10, NearestCar(), 4)
    c = b.dispatcher.hall_call(4, Direction.UP)
    b.run(2)
    assert b.cars[0].doors is Doors.OPEN and b.served_count[c.id] == 1 and b.cars[0].floors_travelled == 0
    b.run(2)
    again = b.dispatcher.hall_call(4, Direction.UP)     # pressed again later: a new request, reopen
    assert again.id != c.id
    b.run(6)
    assert b.served_count[again.id] == 1 and b.cars[0].floors_travelled == 0

    # 2. Two people press 7-up before any car moves: one request.
    b2 = Building(10, NearestCar(), 0, 9)
    assert b2.dispatcher.hall_call(7, Direction.UP) is b2.dispatcher.hall_call(7, Direction.UP)

    # 3. A car call for the floor the car is passing: too late to stop, served on the way back.
    b3 = Building(10, NearestCar(), 0)
    b3.press(0, 8)
    b3.run(4)
    assert b3.cars[0].floor == 4 and b3.cars[0].motion is Motion.MOVING_UP
    late = b3.press(0, 4)
    b3.run(40)
    assert b3.served_count[late.id] == 1 and b3.cars[0].floor == 4, "served after the turn at 8"

    # 4. Emergency stop: the car freezes, its hall call moves to another car, its car call waits.
    b4 = Building(10, SameDirection(), 0, 9)
    inside = b4.press(0, 9)
    b4.run(3)
    h = b4.dispatcher.hall_call(5, Direction.UP)
    b4.tick()
    assert h in b4.cars[0].stops.all()
    b4.cars[0].send(EmergencyStop())
    b4.tick()
    stuck = b4.cars[0].floor
    assert b4.cars[0].motion is Motion.EMERGENCY and h not in b4.cars[0].stops.all()
    b4.run(20)
    assert b4.cars[0].floor == stuck and b4.served_count[h.id] == 1 and inside.id not in b4.served_count
    b4.cars[0].send(ResetEmergency())
    b4.run(30)
    assert b4.served_count[inside.id] == 1, "after reset, A finishes its car call"

    # 5. Illegal events are refused: every pair of both tables.
    refused = 0
    car = Building(10, NearestCar(), 3).cars[0]
    for a in Motion:
        for z in Motion:
            car.motion, car.doors = a, Doors.CLOSED
            ok = car.set_motion(z)
            assert ok == (z in MOTION_NEXT[a]), f"{a} -> {z}"
            refused += not ok
    for a in Doors:
        for z in Doors:
            car.motion, car.doors = Motion.STOPPED, a
            ok = car.set_doors(z)
            assert ok == (z in DOORS_NEXT[a]), f"{a} -> {z}"
            refused += not ok
    car.motion, car.doors = Motion.STOPPED, Doors.OPEN
    assert not car.set_motion(Motion.MOVING_UP) and "doors are OPEN" in car.last_refusal
    car.motion, car.doors = Motion.MOVING_DOWN, Doors.CLOSED
    assert not car.set_doors(Doors.OPENING) and "MOVING_DOWN" in car.last_refusal
    car.motion = Motion.IDLE
    assert not car.set_motion(Motion.EMERGENCY), "the emergency stop is for a moving car"

    # 6. Fire recall: every car to the lobby, doors held open, hall calls refused.
    b6 = Building(10, SameDirection(), 2, 7, 9)
    b6.press(2, 3)
    b6.dispatcher.hall_call(6, Direction.DOWN)
    b6.run(2)
    b6.fire_recall(True)
    b6.run(20)
    assert all(k.floor == 0 and k.doors is Doors.OPEN for k in b6.cars)
    assert b6.dispatcher.hall_call(5, Direction.UP) is None, "hall buttons are off"
    b6.fire_recall(False)
    b6.run(5)
    assert all(k.motion is Motion.IDLE and k.doors is Doors.CLOSED for k in b6.cars)
    print(f"edge cases: call on this floor, duplicate press, passing floor, emergency stop, "
          f"{refused} illegal transitions refused, fire recall: OK")


def compare_orders() -> None:
    lst = [6, 1, 5, 2, 0, 3]
    runs = {"FCFS": single_car(Fcfs(), 4, lst), "SCAN": single_car(Look(9, True), 4, lst),
            "LOOK": single_car(Look(9, False), 4, lst)}
    for name, (floors, wait, last, _) in runs.items():
        print(f"  {name:4} floors {floors:2}  average wait {wait:.1f} ticks  last stop at tick {last}")
    assert [r[0] for r in runs.values()] == [19, 14, 8]
    assert [r[2] for r in runs.values()] == [30, 25, 19]
    assert runs["LOOK"][1] < runs["SCAN"][1] < runs["FCFS"][1]
    print("stop order: start 4, requests 6 1 5 2 0 3; FCFS 19 floors, SCAN 14, LOOK 8: OK")


def simulate(s: DispatchStrategy, seed: int, ticks: int) -> Building:
    """Random traffic from one seed: the same riders for every strategy."""
    b = Building(10, s, 0, 0, 0)
    rnd = random.Random(seed)
    for _ in range(ticks):
        if rnd.random() < 0.25:
            src = 0 if rnd.random() < 0.4 else rnd.randint(1, 9)
            dst = src
            while dst == src:
                dst = rnd.randrange(10)
            b.spawn(Rider(src, dst, b.now))
        b.tick()
    for _ in range(400):
        if b.idle():
            break
        b.tick()
    assert b.idle(), "every rider delivered"
    return b


def compare_strategies() -> None:
    runs = {"nearest car": simulate(NearestCar(), 22, 600), "same direction": simulate(SameDirection(), 22, 600),
            "round robin": simulate(RoundRobin(), 22, 600)}
    for name, b in runs.items():
        print(f"  {name:15} riders {len(b.waits)}  average wait {avg(b.waits):.1f}  "
              f"average ride {avg(b.rides):.1f}  floors {b.floors_travelled()}")
    sizes = {len(b.waits) for b in runs.values()}
    assert len(sizes) == 1
    same = avg(runs["same direction"].waits)
    assert same < avg(runs["round robin"].waits) and same < avg(runs["nearest car"].waits)
    print("dispatch: same riders for each strategy; same direction waits least: OK")


def threads() -> None:
    """Real threads: each car on a thread, four threads pressing buttons. Every request served exactly once."""
    b = Building(10, SameDirection(), 0, 5, 9)
    stop, failures = threading.Event(), []
    car_threads = [c.start(stop, failures) for c in b.cars]
    pressers, each = 4, 300
    issued: set[int] = set()
    issued_lock = threading.Lock()
    go = threading.Barrier(pressers)

    def press(seed: int) -> None:
        rnd = random.Random(seed)
        go.wait()
        for _ in range(each):
            f = rnd.randrange(10)
            if rnd.random() < 0.5:
                d = Direction.UP if f == 0 else Direction.DOWN if f == 9 else rnd.choice(list(Direction))
                rid = b.dispatcher.hall_call(f, d).id
            else:
                rid = b.press(rnd.randrange(3), f).id
            with issued_lock:
                issued.add(rid)

    ts = [threading.Thread(target=press, args=(i,)) for i in range(pressers)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    deadline = threading.Event()
    for _ in range(4000):                                   # up to about 20 seconds
        if failures or issued <= b.served_count.keys():
            break
        deadline.wait(0.005)
    stop.set()
    for t in car_threads:
        t.join()
    assert not failures, f"a car thread failed: {failures[0]!r}"
    assert issued <= b.served_count.keys(), "every request served"
    assert all(n == 1 for n in b.served_count.values()), "no request served twice"
    assert set(b.served_count) == issued, "nothing served that was not asked for"
    assert not b.dispatcher.lit, "every hall button went dark"
    print(f"threads: {pressers * each} presses from {pressers} threads became {len(issued)} requests; "
          f"3 car threads served each exactly once: OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    scripted_flow()
    edge_cases()
    compare_orders()
    compare_strategies()
    threads()
    print("elevator_system: OK")
