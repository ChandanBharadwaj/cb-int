"""A parking lot with a fixed number of spots, guarded by a semaphore.

Mirrors code/11-concurrency/ParkingLot.java and page 11 (Concurrency in LLD).
A semaphore holds permits, one per free spot. A car with a permit is sure a spot is free
and takes one from a list of free spot numbers. Leaving gives the spot back, then the permit.
- 12 cars, 3 spots, real threads arriving together: never more than 3 inside, and no spot
  ever has two cars;
- enter with a timeout: when the lot stays full the car is turned away.
What differs in Python:
- threading.BoundedSemaphore raises ValueError if release() is called more times than
  acquire(), which catches a "left twice" bug. Java's Semaphore has no such check.
- threading.Semaphore makes no first-come, first-served promise; Java's Semaphore(n, true) does.
- The free-spot list is a plain list guarded by a Lock (Java uses ConcurrentLinkedDeque).
"""
from __future__ import annotations

import threading
import time


class ParkingLot:
    def __init__(self, spots: int) -> None:
        self._permits = threading.BoundedSemaphore(spots)
        self._lock = threading.Lock()
        self._free = list(range(spots))  # guarded by _lock
        self._owner: list[str | None] = [None] * spots  # guarded by _lock
        self.inside = 0
        self.max_inside = 0

    def enter(self, car: str, wait_s: float) -> int:
        """Return the spot number, or -1 if the lot stayed full for the whole wait."""
        if not self._permits.acquire(timeout=wait_s):
            return -1
        with self._lock:
            spot = self._free.pop()  # a permit means a free spot exists
            if self._owner[spot] is not None:
                raise RuntimeError(f"spot {spot} already taken")
            self._owner[spot] = car
            self.inside += 1
            self.max_inside = max(self.max_inside, self.inside)
        return spot

    def leave(self, car: str, spot: int) -> None:
        with self._lock:
            if self._owner[spot] != car:
                raise ValueError(f"{car} is not in spot {spot}")
            self._owner[spot] = None
            self.inside -= 1
            self._free.append(spot)  # give the spot back first,
        self._permits.release()  # then the permit

    def free_spots(self) -> int:
        with self._lock:
            return len(self._free)


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. 12 cars race for 3 spots; each parks for 5 ms and leaves
    lot = ParkingLot(3)
    go = threading.Event()
    parked: list[str] = []
    away: list[str] = []

    def car(name: str) -> None:
        go.wait()
        spot = lot.enter(name, 5.0)
        if spot < 0:
            away.append(name)
            return
        parked.append(name)
        time.sleep(0.005)
        lot.leave(name, spot)

    ts = [threading.Thread(target=car, args=(f"KA-01-{1000 + i}",)) for i in range(12)]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join()
    assert len(parked) == 12 and not away, "everyone parked in turn"
    assert lot.max_inside <= 3, "never more than 3 cars inside"
    assert lot.inside == 0 and lot.free_spots() == 3

    # 2. a full lot and a short wait: the 4th car is turned away
    small = ParkingLot(3)
    s1, s2, s3 = small.enter("A", 0), small.enter("B", 0), small.enter("C", 0)
    assert min(s1, s2, s3) >= 0
    assert small.enter("D", 0.03) == -1, "full for 30 ms: turned away"
    small.leave("B", s2)
    assert small.enter("D", 0.03) == s2, "D gets the spot B left"

    # 3. leaving with the wrong spot is refused and changes nothing
    try:
        small.leave("A", s3)
        refused = False
    except ValueError:
        refused = True
    assert refused and small.free_spots() == 0

    # 4. BoundedSemaphore catches a permit released twice
    sem = threading.BoundedSemaphore(1)
    sem.acquire()
    sem.release()
    try:
        sem.release()
        caught = False
    except ValueError:
        caught = True
    assert caught, "a second release is a bug, and BoundedSemaphore says so"

    print(f"12 cars, 3 spots: all parked, at most {lot.max_inside} inside at once")
    print("full lot: D turned away after 30 ms, then parks in B's spot")
    print("BoundedSemaphore: second release raises ValueError")
    print("parking_lot: OK")


if __name__ == "__main__":
    main()
