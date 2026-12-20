"""Geohash: a latitude/longitude pair as one short string.

Mirrors code/38-geospatial-indexing/Geohash.java and page 38 #geohash.
Halve the longitude range, then the latitude range, and repeat; every 5 bits become one
base-32 character, so a shared prefix means a shared cell. Python floats are IEEE doubles,
like Java's, so the hashes match the Java output character for character.
"""
from __future__ import annotations

import math

BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz"   # no a, i, l, o


def encode(lat: float, lng: float, length: int) -> str:
    lat_lo, lat_hi, lng_lo, lng_hi = -90.0, 90.0, -180.0, 180.0
    out: list[str] = []
    lng_turn = True                          # bit 0 is a longitude bit
    bits = ch = 0
    while len(out) < length:
        if lng_turn:
            mid = (lng_lo + lng_hi) / 2
            if lng >= mid:
                ch, lng_lo = ch << 1 | 1, mid
            else:
                ch, lng_hi = ch << 1, mid
        else:
            mid = (lat_lo + lat_hi) / 2
            if lat >= mid:
                ch, lat_lo = ch << 1 | 1, mid
            else:
                ch, lat_hi = ch << 1, mid
        lng_turn = not lng_turn
        bits += 1
        if bits == 5:
            out.append(BASE32[ch])
            bits = ch = 0
    return "".join(out)


def decode(h: str) -> tuple[float, float, float, float]:
    """The cell a geohash names: (lat_min, lat_max, lng_min, lng_max)."""
    lat_lo, lat_hi, lng_lo, lng_hi = -90.0, 90.0, -180.0, 180.0
    lng_turn = True
    for c in h:
        v = BASE32.find(c)
        if v < 0:
            raise ValueError(f"not a geohash character: {c}")
        for bit in range(4, -1, -1):
            one = (v >> bit) & 1 == 1
            if lng_turn:
                mid = (lng_lo + lng_hi) / 2
                if one:
                    lng_lo = mid
                else:
                    lng_hi = mid
            else:
                mid = (lat_lo + lat_hi) / 2
                if one:
                    lat_lo = mid
                else:
                    lat_hi = mid
            lng_turn = not lng_turn
    return lat_lo, lat_hi, lng_lo, lng_hi


def neighbours(h: str) -> list[str]:
    """The up to 8 touching cells, in the order N, NE, E, SE, S, SW, W, NW.

    Step one cell from the centre and encode again. Longitude wraps at 180; there is
    nothing north of the North Pole, so those steps are skipped.
    """
    b = decode(h)
    height, width = b[1] - b[0], b[3] - b[2]
    lat, lng = (b[0] + b[1]) / 2, (b[2] + b[3]) / 2
    steps = ((1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1))
    out = []
    for dlat, dlng in steps:
        la, ln = lat + dlat * height, lng + dlng * width
        if la > 90 or la < -90:
            continue
        if ln >= 180:
            ln -= 360
        if ln < -180:
            ln += 360
        out.append(encode(la, ln, len(h)))
    return out


def cell_size_km(length: int, lat: float) -> tuple[float, float]:
    """Cell (width_km, height_km) at a given latitude."""
    bits = 5 * length
    lng_bits, lat_bits = (bits + 1) // 2, bits // 2
    km_per_deg = math.radians(1) * 6371.0088
    return (360.0 / (1 << lng_bits) * km_per_deg * math.cos(math.radians(lat)),
            180.0 / (1 << lat_bits) * km_per_deg)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # the example from the original geohash.org description
    assert encode(57.64911, 10.40744, 11) == "u4pruydqqvj", encode(57.64911, 10.40744, 11)
    assert encode(12.9716, 77.5946, 6) == "tdr1v9"                 # Bengaluru
    assert encode(0, 0, 1) == "s" and encode(-90, -180, 3) == "000"

    # a shorter hash is a prefix of a longer one for the same point
    full = encode(48.8584, 2.2945, 12)
    for n in range(1, 12):
        assert full.startswith(encode(48.8584, 2.2945, n))

    # decode gives a box that contains the point and has the expected size
    box = decode("u4pruy")
    assert box[0] <= 57.64911 < box[1] and box[2] <= 10.40744 < box[3]
    assert abs((box[1] - box[0]) - 180.0 / (1 << 15)) < 1e-12, "6 characters = 15 latitude bits"
    assert abs((box[3] - box[2]) - 360.0 / (1 << 15)) < 1e-12, "6 characters = 15 longitude bits"

    # neighbours: 8 distinct cells, each touching the original
    nb = neighbours("tdr1v9")
    assert len(nb) == 8 and len(set(nb)) == 8 and "tdr1v9" not in nb
    me = decode("tdr1v9")
    for n in nb:
        o = decode(n)
        touches = o[0] <= me[1] + 1e-9 and o[1] >= me[0] - 1e-9 and o[2] <= me[3] + 1e-9 and o[3] >= me[2] - 1e-9
        assert touches, f"{n} does not touch tdr1v9"
    assert neighbours("dqcjq") == ["dqcjw", "dqcjx", "dqcjr", "dqcjp", "dqcjn", "dqcjj", "dqcjm", "dqcjt"], neighbours("dqcjq")

    # the edge problem: two points 14 metres apart across the Greenwich meridian share no prefix
    west, east = encode(51.4779, -0.0001, 8), encode(51.4779, 0.0001, 8)
    assert west[0] == "g" and east[0] == "u", f"{west} {east}"
    assert east in neighbours(west), "but each is in the other's neighbour list"

    # wrap-around at the 180 degree line, and no cell north of the pole
    assert encode(0.1, -179.99, 4) in neighbours(encode(0.1, 179.99, 4))
    assert len(neighbours(encode(89.99, 10, 3))) == 5

    w, h = cell_size_km(6, 0)
    assert abs(w - 1.22) < 0.01 and abs(h - 0.61) < 0.01, f"{w} x {h}"

    print(f"Geohash: OK (Bengaluru = {encode(12.9716, 77.5946, 8)}, neighbours of tdr1v9 = {nb})")
