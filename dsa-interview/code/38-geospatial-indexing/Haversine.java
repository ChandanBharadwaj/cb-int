/**
 * Haversine: the distance between two points on a sphere, measured along the surface.
 * Input is latitude and longitude in degrees. Output is kilometres.
 */
public class Haversine {
    public static final double EARTH_RADIUS_KM = 6371.0088;   // mean radius of the Earth

    public static double distanceKm(double lat1, double lng1, double lat2, double lng2) {
        double phi1 = Math.toRadians(lat1), phi2 = Math.toRadians(lat2);
        double dPhi = Math.toRadians(lat2 - lat1);
        double dLambda = Math.toRadians(lng2 - lng1);
        double sLat = Math.sin(dPhi / 2), sLng = Math.sin(dLambda / 2);
        // a = (half the straight-line distance through the Earth, on a unit sphere) squared
        double a = sLat * sLat + Math.cos(phi1) * Math.cos(phi2) * sLng * sLng;
        return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));   // min: guards rounding
    }

    /** Kilometres covered by one degree of longitude at this latitude. */
    public static double kmPerDegreeLng(double lat) {
        return Math.toRadians(1) * EARTH_RADIUS_KM * Math.cos(Math.toRadians(lat));
    }

    /**
     * The smallest lat/lng box that contains every point within radiusKm of (lat, lng).
     * Returns {latMin, latMax, lngMin, lngMax}. An index filters by this box first.
     */
    public static double[] boundingBox(double lat, double lng, double radiusKm) {
        double dLat = Math.toDegrees(radiusKm / EARTH_RADIUS_KM);
        double latMin = lat - dLat, latMax = lat + dLat;
        if (latMin <= -90 || latMax >= 90)                       // the circle covers a pole
            return new double[] { Math.max(latMin, -90), Math.min(latMax, 90), -180, 180 };
        // widest point of the circle is not at the centre's latitude, hence asin and not a plain division
        double dLng = Math.toDegrees(Math.asin(Math.sin(radiusKm / EARTH_RADIUS_KM) / Math.cos(Math.toRadians(lat))));
        return new double[] { latMin, latMax, lng - dLng, lng + dLng };
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        double quarter = Math.PI * EARTH_RADIUS_KM / 2;
        assert Math.abs(distanceKm(0, 0, 90, 0) - quarter) < 1e-6 : "equator to pole is a quarter circle";
        assert Math.abs(distanceKm(0, 0, 0, 180) - 2 * quarter) < 1e-6 : "opposite points are half a circle apart";
        assert distanceKm(12.9716, 77.5946, 12.9716, 77.5946) == 0;

        double blrDel = distanceKm(12.9716, 77.5946, 28.6139, 77.2090);   // Bengaluru to Delhi
        assert blrDel > 1735 && blrDel < 1745 : "Bengaluru to Delhi is about 1,740 km, got " + blrDel;
        double lonNyc = distanceKm(51.5074, -0.1278, 40.7128, -74.0060);  // London to New York
        assert lonNyc > 5560 && lonNyc < 5580 : "London to New York is about 5,570 km, got " + lonNyc;

        // crossing the 180 degree line: 179.9 E to 179.9 W on the equator is 0.2 degrees, not 359.8
        double across = distanceKm(0, 179.9, 0, -179.9);
        assert Math.abs(across - 0.2 * kmPerDegreeLng(0)) < 1e-6 : "got " + across;

        // one degree of longitude: 111 km at the equator, half that at 60 degrees
        assert Math.abs(kmPerDegreeLng(0) - 111.195) < 0.01;
        assert Math.abs(kmPerDegreeLng(60) - 111.195 / 2) < 0.01;

        // every point on the circle is inside the box
        double[] box = boundingBox(60, 10, 50);
        for (int deg = 0; deg < 360; deg++) {
            double t = Math.toRadians(deg), d = 49.99 / EARTH_RADIUS_KM, p = Math.toRadians(60);
            double lat = Math.asin(Math.sin(p) * Math.cos(d) + Math.cos(p) * Math.sin(d) * Math.cos(t));
            double lng = Math.toRadians(10) + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(p), Math.cos(d) - Math.sin(p) * Math.sin(lat));
            double la = Math.toDegrees(lat), ln = Math.toDegrees(lng);
            assert la >= box[0] && la <= box[1] && ln >= box[2] && ln <= box[3] : "bearing " + deg + " escapes the box";
        }
        assert boundingBox(89.9, 0, 50)[3] == 180 : "a circle over the pole spans every longitude";

        System.out.println("Haversine ok: Bengaluru-Delhi " + Math.round(blrDel) + " km, London-New York " + Math.round(lonNyc) + " km");
    }
}
