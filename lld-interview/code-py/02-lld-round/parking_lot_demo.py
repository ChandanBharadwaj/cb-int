"""The page's running example, a small parking lot, as a machine-coding round expects it.

Mirrors code/02-lld-round/ParkingLotDemo.java and page 02 (#key-code, #machine-coding).
Small classes, storage in memory, one Protocol where change is likely (pricing), and a
driver that runs the main flows and checks them. In a real round each class would sit in
its own module (model.py, fees.py, lot.py, main.py); here they share one file so it runs
on its own.

What differs in Python: FeePolicy is a typing.Protocol, so HourlyFee fits it without
naming it. The GIL does not make "find a free spot, then occupy it" one atomic step:
another thread can run between the two, so ParkingLot guards both with a threading.Lock.
Time is passed in as "minutes since opening", so every run is the same. Fees are rupees.
"""
from __future__ import annotations

import threading
from dataclasses import dataclass, field
from enum import Enum
from typing import Protocol


# ---------- model ----------
class VehicleType(Enum):
    BIKE = "bike"
    CAR = "car"
    TRUCK = "truck"


@dataclass(frozen=True)
class Vehicle:
    plate: str
    type: VehicleType


@dataclass(eq=False)
class Spot:
    id: str
    size: VehicleType
    parked: Vehicle | None = None  # None when the spot is free

    def is_free(self) -> bool:
        return self.parked is None

    def fits(self, v: Vehicle) -> bool:
        return self.size == v.type

    def occupy(self, v: Vehicle) -> None:
        if not self.is_free():
            raise RuntimeError(f"{self.id} is taken")
        self.parked = v

    def free(self) -> None:
        self.parked = None


@dataclass
class Floor:
    number: int
    spots: list[Spot]

    def find_free(self, v: Vehicle) -> Spot | None:
        return next((s for s in self.spots if s.is_free() and s.fits(v)), None)

    def free_count(self, t: VehicleType) -> int:
        return sum(1 for s in self.spots if s.is_free() and s.size == t)


@dataclass(frozen=True)
class Ticket:
    id: str
    vehicle: Vehicle
    spot: Spot
    entry_minute: int


# ---------- strategy: the part most likely to change ----------
class FeePolicy(Protocol):
    def fee(self, t: Ticket, exit_minute: int) -> int: ...


@dataclass(frozen=True)
class HourlyFee:
    per_hour: dict[VehicleType, int]

    def fee(self, t: Ticket, exit_minute: int) -> int:
        minutes = exit_minute - t.entry_minute
        hours = max(1, (minutes + 59) // 60)  # every started hour counts
        return hours * self.per_hour[t.vehicle.type]


class LotFullError(Exception):
    pass


# ---------- service: the one entry point the driver calls ----------
@dataclass
class ParkingLot:
    floors: list[Floor]
    fee_policy: FeePolicy
    _active: dict[str, Ticket] = field(default_factory=dict)  # in memory
    _next_id: int = 1
    _lock: threading.Lock = field(default_factory=threading.Lock)

    def park(self, v: Vehicle, now: int) -> Ticket:
        with self._lock:  # two gates must never get the same spot
            for f in self.floors:
                s = f.find_free(v)
                if s is not None:
                    s.occupy(v)
                    t = Ticket(f"T{self._next_id}", v, s, now)
                    self._next_id += 1
                    self._active[t.id] = t
                    return t
            raise LotFullError(f"no free spot for {v.type.value}")

    def leave(self, ticket_id: str, now: int) -> int:
        with self._lock:
            t = self._active.get(ticket_id)
            if t is None:
                raise ValueError(f"unknown ticket {ticket_id}")
            if now < t.entry_minute:
                raise ValueError("exit before entry")
            del self._active[ticket_id]
            t.spot.free()
            return self.fee_policy.fee(t, now)

    def free_spots(self, t: VehicleType) -> int:
        with self._lock:
            return sum(f.free_count(t) for f in self.floors)


# ---------- the driver: builds a lot, runs the flows, checks them ----------
def small_lot() -> ParkingLot:
    ground = Floor(0, [Spot("B-1", VehicleType.BIKE), Spot("C-1", VehicleType.CAR),
                       Spot("C-2", VehicleType.CAR)])
    first = Floor(1, [Spot("C-3", VehicleType.CAR), Spot("T-1", VehicleType.TRUCK)])
    rates = HourlyFee({VehicleType.BIKE: 10, VehicleType.CAR: 30, VehicleType.TRUCK: 60})
    return ParkingLot([ground, first], rates)


def raises(fn) -> bool:
    try:
        fn()
        return False
    except (ValueError, LotFullError, RuntimeError):
        return True


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    lot = small_lot()

    # Flow 1: a car parks, then leaves after 2.5 hours.
    car = lot.park(Vehicle("KA-01-1234", VehicleType.CAR), 0)
    print(f"parked {car.vehicle.plate} at {car.spot.id}, ticket {car.id}")
    assert car.spot.id == "C-1"
    assert lot.free_spots(VehicleType.CAR) == 2
    fee = lot.leave(car.id, 150)  # 3 started hours x 30
    print(f"left after 150 min, fee {fee}")
    assert fee == 90
    assert lot.free_spots(VehicleType.CAR) == 3

    # Flow 2: a short bike visit still pays one hour.
    bike = lot.park(Vehicle("KA-02-55", VehicleType.BIKE), 10)
    assert lot.leave(bike.id, 25) == 10

    # Edge cases: lot full, unknown ticket, the same ticket twice, time going back.
    truck = lot.park(Vehicle("KA-03-9", VehicleType.TRUCK), 30)
    assert truck.spot.id == "T-1"
    assert raises(lambda: lot.park(Vehicle("KA-03-10", VehicleType.TRUCK), 31)), "one truck spot"
    assert raises(lambda: lot.leave("T99", 40))
    assert raises(lambda: lot.leave(truck.id, 20)), "exit before entry"
    assert lot.leave(truck.id, 90) == 60
    assert raises(lambda: lot.leave(truck.id, 95)), "a ticket is used once"

    # Concurrency: 50 cars at 5 gates race for 10 car spots.
    busy = ParkingLot([Floor(0, [Spot(f"C-{i}", VehicleType.CAR) for i in range(1, 11)])],
                      HourlyFee({VehicleType.CAR: 30}))
    start = threading.Event()
    results: list[str] = []
    results_lock = threading.Lock()

    def gate(plate: str) -> None:
        start.wait()
        try:
            t = busy.park(Vehicle(plate, VehicleType.CAR), 0)
            outcome = t.spot.id
        except LotFullError:
            outcome = "refused"
        with results_lock:
            results.append(outcome)

    threads = [threading.Thread(target=gate, args=(f"CAR-{i}",)) for i in range(50)]
    for th in threads:
        th.start()
    start.set()
    for th in threads:
        th.join()
    given = [r for r in results if r != "refused"]
    assert len(given) == 10 and results.count("refused") == 40, results
    assert len(set(given)) == 10, "no spot is given twice"
    assert busy.free_spots(VehicleType.CAR) == 0
    print(f"50 cars, 10 spots: {len(given)} parked, {results.count('refused')} turned away")

    print("ParkingLotDemo: OK")


if __name__ == "__main__":
    main()
