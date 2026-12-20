"""Haversine: the distance between two points on a sphere, measured along the surface.

Mirrors code/38-geospatial-indexing/Haversine.java and page 38 #distance.
Input is latitude and longitude in degrees, output is kilometres. math.radians/math.degrees
play Math.toRadians/Math.toDegrees; the arithmetic is the same IEEE double arithmetic.
"""
from __future__ import annotations

import math

EARTH_RADIUS_KM = 6371.0088   # mean radius of the Earth


def distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)
    s_lat, s_lng = math.sin(d_phi / 2), math.sin(d_lambda / 2)
    # a = (half the straight-line distance through the Earth, on a unit sphere) squared
    a = s_lat * s_lat + math.cos(phi1) * math.cos(phi2) * s_lng * s_lng
    return 2 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(a)))   # min: guards rounding


def km_per_degree_lng(lat: float) -> float:
    """Kilometres covered by one degree of longitude at this latitude."""
    return math.radians(1) * EARTH_RADIUS_KM * math.cos(math.radians(lat))


def bounding_box(lat: float, lng: float, radius_km: float) -> tuple[float, float, float, float]:
    """The smallest (lat_min, lat_max, lng_min, lng_max) box holding every point within radius_km."""
    d_lat = math.degrees(radius_km / EARTH_RADIUS_KM)
    lat_min, lat_max = lat - d_lat, lat + d_lat
    if lat_min <= -90 or lat_max >= 90:                     # the circle covers a pole
        return max(lat_min, -90), min(lat_max, 90), -180, 180
    # the widest point of the circle is not at the centre's latitude, hence asin and not a division
    d_lng = math.degrees(math.asin(math.sin(radius_km / EARTH_RADIUS_KM) / math.cos(math.radians(lat))))
    return lat_min, lat_max, lng - d_lng, lng + d_lng


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    quarter = math.pi * EARTH_RADIUS_KM / 2
    assert abs(distance_km(0, 0, 90, 0) - quarter) < 1e-6, "equator to pole is a quarter circle"
    assert abs(distance_km(0, 0, 0, 180) - 2 * quarter) < 1e-6, "opposite points are half a circle apart"
    assert distance_km(12.9716, 77.5946, 12.9716, 77.5946) == 0

    blr_del = distance_km(12.9716, 77.5946, 28.6139, 77.2090)    # Bengaluru to Delhi
    assert 1735 < blr_del < 1745, f"Bengaluru to Delhi is about 1,740 km, got {blr_del}"
    lon_nyc = distance_km(51.5074, -0.1278, 40.7128, -74.0060)   # London to New York
    assert 5560 < lon_nyc < 5580, f"London to New York is about 5,570 km, got {lon_nyc}"

    # crossing the 180 degree line: 179.9 E to 179.9 W on the equator is 0.2 degrees, not 359.8
    across = distance_km(0, 179.9, 0, -179.9)
    assert abs(across - 0.2 * km_per_degree_lng(0)) < 1e-6, f"got {across}"

    # one degree of longitude: 111 km at the equator, half that at 60 degrees
    assert abs(km_per_degree_lng(0) - 111.195) < 0.01
    assert abs(km_per_degree_lng(60) - 111.195 / 2) < 0.01

    # every point on the circle is inside the box
    box = bounding_box(60, 10, 50)
    for deg in range(360):
        t, d, p = math.radians(deg), 49.99 / EARTH_RADIUS_KM, math.radians(60)
        lat = math.asin(math.sin(p) * math.cos(d) + math.cos(p) * math.sin(d) * math.cos(t))
        lng = math.radians(10) + math.atan2(math.sin(t) * math.sin(d) * math.cos(p), math.cos(d) - math.sin(p) * math.sin(lat))
        la, ln = math.degrees(lat), math.degrees(lng)
        assert box[0] <= la <= box[1] and box[2] <= ln <= box[3], f"bearing {deg} escapes the box"
    assert bounding_box(89.9, 0, 50)[3] == 180, "a circle over the pole spans every longitude"

    print(f"Haversine: OK (Bengaluru-Delhi {round(blr_del)} km, London-New York {round(lon_nyc)} km)")
