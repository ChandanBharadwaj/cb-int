"""A fixed grid for "find everything within r km": a dict from cell to the points inside it.

Mirrors code/38-geospatial-indexing/GridNearby.java and page 38 #grid.
A query looks only at the cells that overlap the circle's bounding box; a point can move (a
driver's position update) in O(1). Python's % is already Java's Math.floorMod, which makes the
wrap across the 180 degree line one operator. The dict is keyed by a (row, col) tuple instead
of a packed long, which is the usual Python idiom.
"""
from __future__ import annotations

import math
import random
from typing import NamedTuple

R = 6371.0088                                      # mean Earth radius, km


class Pt(NamedTuple):
    id: int
    lat: float
    lng: float


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    s1, s2 = math.sin(math.radians(lat2 - lat1) / 2), math.sin(math.radians(lng2 - lng1) / 2)
    a = s1 * s1 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * s2 * s2
    return 2 * R * math.asin(min(1.0, math.sqrt(a)))


class GridNearby:
    def __init__(self, cell_deg: float) -> None:
        self.cell_deg = cell_deg
        self.cols = math.ceil(360 / cell_deg)      # cells around the globe
        self.rows = math.ceil(180 / cell_deg)      # cells pole to pole
        self.cells: dict[tuple[int, int], list[Pt]] = {}
        self.by_id: dict[int, Pt] = {}

    def col(self, lng: float) -> int:
        return math.floor((lng + 180) / self.cell_deg) % self.cols

    def row(self, lat: float) -> int:
        return min(self.rows - 1, math.floor((lat + 90) / self.cell_deg))

    def put(self, id: int, lat: float, lng: float) -> None:
        """Add a point, or move it if the id is already known."""
        old = self.by_id.get(id)
        if old is not None:
            self.cells[(self.row(old.lat), self.col(old.lng))].remove(old)
        p = Pt(id, lat, lng)
        self.by_id[id] = p
        self.cells.setdefault((self.row(lat), self.col(lng)), []).append(p)

    def within(self, lat: float, lng: float, radius_km: float) -> list[Pt]:
        """Every point within radius_km of (lat, lng)."""
        d_lat = math.degrees(radius_km / R)
        cos = math.cos(math.radians(lat))
        all_lng = lat + d_lat >= 90 or lat - d_lat <= -90 or cos < 1e-9
        d_lng = 180 if all_lng else math.degrees(math.asin(min(1.0, math.sin(radius_km / R) / cos)))
        r0, r1 = self.row(max(-90, lat - d_lat)), self.row(min(90, lat + d_lat))
        c0 = math.floor((lng - d_lng + 180) / self.cell_deg)
        c1 = math.floor((lng + d_lng + 180) / self.cell_deg)
        if all_lng or c1 - c0 + 1 >= self.cols:                # the box goes all the way round
            c0, c1 = 0, self.cols - 1
        out = []
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):                        # % wraps across the 180 degree line
                for p in self.cells.get((r, c % self.cols), ()):
                    if haversine_km(lat, lng, p.lat, p.lng) <= radius_km:
                        out.append(p)
        return out


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # a small hand-checked case around Bengaluru: 0.01 degrees of latitude is 1.11 km
    g = GridNearby(0.02)
    g.put(1, 12.9716, 77.5946)
    g.put(2, 12.9816, 77.5946)     # 1.11 km north
    g.put(3, 13.0016, 77.5946)     # 3.34 km north
    assert len(g.within(12.9716, 77.5946, 2)) == 2
    g.put(3, 12.9726, 77.5950)     # driver 3 drives close: moved, not duplicated
    assert len(g.within(12.9716, 77.5946, 2)) == 3 and len(g.by_id) == 3

    # random points, compared with a full scan, including queries near the poles and the 180 degree line
    rnd = random.Random(38)
    for cell in (0.05, 0.5, 5):
        grid = GridNearby(cell)
        everything = []
        for i in range(20_000):
            if i % 2 == 0:                                               # a dense city
                lat, lng = 12 + rnd.random(), 77 + rnd.random()
            else:                                                        # uniform on the sphere
                lat, lng = math.degrees(math.asin(2 * rnd.random() - 1)), rnd.random() * 360 - 180
            grid.put(i, lat, lng)
            everything.append(Pt(i, lat, lng))
        queries = ((12.5, 77.5, 3), (12.5, 77.5, 40), (0, 179.9, 300), (0, -179.95, 50),
                   (89.5, 0, 200), (-89.9, 10, 100), (40, -74, 1500))
        for qlat, qlng, qr in queries:
            expect = sum(haversine_km(qlat, qlng, p.lat, p.lng) <= qr for p in everything)
            got = grid.within(qlat, qlng, qr)
            assert len(got) == expect, f"cell {cell} query {qlat},{qlng} r={qr}: {len(got)} vs {expect}"

    # moving every point many times keeps exactly one copy of each
    m = GridNearby(0.01)
    for step in range(50):
        for id in range(1000):
            m.put(id, 12 + rnd.random() * 0.2, 77 + rnd.random() * 0.2)
    stored = sum(len(v) for v in m.cells.values())
    assert stored == 1000, stored

    print("GridNearby: OK (matches a full scan on 7 queries x 3 cell sizes, and moves keep one copy per point)")
