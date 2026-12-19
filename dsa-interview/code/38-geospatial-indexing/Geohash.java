import java.util.ArrayList;
import java.util.List;

/**
 * Geohash: a latitude/longitude pair as one short string.
 * Halve the longitude range, then the latitude range, and repeat. Each halving gives one bit.
 * Every 5 bits become one base-32 character. A shared prefix means a shared cell.
 */
public class Geohash {
    private static final String BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";   // no a, i, l, o

    public static String encode(double lat, double lng, int length) {
        double latLo = -90, latHi = 90, lngLo = -180, lngHi = 180;
        StringBuilder sb = new StringBuilder();
        boolean lngTurn = true;                 // bit 0 is a longitude bit
        int bits = 0, ch = 0;
        while (sb.length() < length) {
            if (lngTurn) {
                double mid = (lngLo + lngHi) / 2;
                if (lng >= mid) { ch = ch << 1 | 1; lngLo = mid; } else { ch <<= 1; lngHi = mid; }
            } else {
                double mid = (latLo + latHi) / 2;
                if (lat >= mid) { ch = ch << 1 | 1; latLo = mid; } else { ch <<= 1; latHi = mid; }
            }
            lngTurn = !lngTurn;
            if (++bits == 5) { sb.append(BASE32.charAt(ch)); bits = 0; ch = 0; }
        }
        return sb.toString();
    }

    /** The cell a geohash names: {latMin, latMax, lngMin, lngMax}. */
    public static double[] decode(String hash) {
        double latLo = -90, latHi = 90, lngLo = -180, lngHi = 180;
        boolean lngTurn = true;
        for (char c : hash.toCharArray()) {
            int v = BASE32.indexOf(c);
            if (v < 0) throw new IllegalArgumentException("not a geohash character: " + c);
            for (int bit = 4; bit >= 0; bit--) {
                boolean one = (v >> bit & 1) == 1;
                if (lngTurn) { double mid = (lngLo + lngHi) / 2; if (one) lngLo = mid; else lngHi = mid; }
                else         { double mid = (latLo + latHi) / 2; if (one) latLo = mid; else latHi = mid; }
                lngTurn = !lngTurn;
            }
        }
        return new double[] { latLo, latHi, lngLo, lngHi };
    }

    /**
     * The up to 8 cells that touch this one, in the order N, NE, E, SE, S, SW, W, NW.
     * Step one cell width or height from the centre and encode again.
     * Longitude wraps around at 180. There is nothing north of the North Pole, so those are skipped.
     */
    public static List<String> neighbours(String hash) {
        double[] b = decode(hash);
        double h = b[1] - b[0], w = b[3] - b[2];
        double lat = (b[0] + b[1]) / 2, lng = (b[2] + b[3]) / 2;
        int[][] steps = { {1, 0}, {1, 1}, {0, 1}, {-1, 1}, {-1, 0}, {-1, -1}, {0, -1}, {1, -1} };
        List<String> out = new ArrayList<>();
        for (int[] s : steps) {
            double la = lat + s[0] * h, ln = lng + s[1] * w;
            if (la > 90 || la < -90) continue;
            if (ln >= 180) ln -= 360;
            if (ln < -180) ln += 360;
            out.add(encode(la, ln, hash.length()));
        }
        return out;
    }

    /** Cell width and height in kilometres at a given latitude: {widthKm, heightKm}. */
    public static double[] cellSizeKm(int length, double lat) {
        int bits = 5 * length, lngBits = (bits + 1) / 2, latBits = bits / 2;
        double kmPerDeg = Math.toRadians(1) * 6371.0088;
        return new double[] { 360.0 / (1L << lngBits) * kmPerDeg * Math.cos(Math.toRadians(lat)), 180.0 / (1L << latBits) * kmPerDeg };
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // the example from the original geohash.org description
        assert encode(57.64911, 10.40744, 11).equals("u4pruydqqvj") : encode(57.64911, 10.40744, 11);
        assert encode(12.9716, 77.5946, 6).equals("tdr1v9") : encode(12.9716, 77.5946, 6);   // Bengaluru
        assert encode(0, 0, 1).equals("s") && encode(-90, -180, 3).equals("000");

        // a shorter hash is a prefix of a longer one for the same point
        String full = encode(48.8584, 2.2945, 12);
        for (int len = 1; len < 12; len++) assert full.startsWith(encode(48.8584, 2.2945, len));

        // decode gives a box that contains the point and has the expected size
        double[] box = decode("u4pruy");
        assert box[0] <= 57.64911 && 57.64911 < box[1] && box[2] <= 10.40744 && 10.40744 < box[3];
        assert Math.abs((box[1] - box[0]) - 180.0 / (1 << 15)) < 1e-12 : "6 characters = 15 latitude bits";
        assert Math.abs((box[3] - box[2]) - 360.0 / (1 << 15)) < 1e-12 : "6 characters = 15 longitude bits";

        // neighbours: 8 distinct cells, each touching the original
        List<String> nb = neighbours("tdr1v9");
        assert nb.size() == 8 && nb.stream().distinct().count() == 8 && !nb.contains("tdr1v9");
        double[] me = decode("tdr1v9");
        for (String n : nb) {
            double[] o = decode(n);
            boolean touches = o[0] <= me[1] + 1e-9 && o[1] >= me[0] - 1e-9 && o[2] <= me[3] + 1e-9 && o[3] >= me[2] - 1e-9;
            assert touches : n + " does not touch tdr1v9";
        }
        assert neighbours("dqcjq").equals(List.of("dqcjw", "dqcjx", "dqcjr", "dqcjp", "dqcjn", "dqcjj", "dqcjm", "dqcjt")) : neighbours("dqcjq");

        // the edge problem: two points 14 metres apart across the Greenwich meridian share no prefix
        String west = encode(51.4779, -0.0001, 8), east = encode(51.4779, 0.0001, 8);
        assert west.charAt(0) == 'g' && east.charAt(0) == 'u' : west + " " + east;
        assert neighbours(west).contains(east) : "but each is in the other's neighbour list";

        // wrap-around at the 180 degree line, and no cell north of the pole
        assert neighbours(encode(0.1, 179.99, 4)).contains(encode(0.1, -179.99, 4));
        assert neighbours(encode(89.99, 10, 3)).size() == 5;

        double[] km = cellSizeKm(6, 0);
        assert Math.abs(km[0] - 1.22) < 0.01 && Math.abs(km[1] - 0.61) < 0.01 : km[0] + " x " + km[1];

        System.out.println("Geohash ok: Bengaluru = " + encode(12.9716, 77.5946, 8) + ", neighbours of tdr1v9 = " + nb);
    }
}
