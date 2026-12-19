import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Consistent hashing: servers and keys are hashed onto the same circle of 2^64 positions.
 * A key belongs to the first server point found clockwise from the key.
 * Each server appears at many points (virtual nodes), which evens out the load.
 */
public class ConsistentHashRing {
    private final TreeMap<Long, String> ring = new TreeMap<>();   // position on the circle -> server
    private final int vnodes;

    public ConsistentHashRing(int vnodesPerServer) { this.vnodes = vnodesPerServer; }

    public void addServer(String server) {
        for (int i = 0; i < vnodes; i++) ring.put(hash64(server + "#" + i), server);
    }

    public void removeServer(String server) {
        for (int i = 0; i < vnodes; i++) ring.remove(hash64(server + "#" + i));
    }

    /** O(log(servers x vnodes)): one search in a sorted map. */
    public String serverFor(String key) {
        Map.Entry<Long, String> e = ring.ceilingEntry(hash64(key));   // first point at or after the key
        return (e != null ? e : ring.firstEntry()).getValue();        // past the last point: wrap to the first
    }

    /** The n distinct servers met by walking clockwise from the key: the key's replicas, in order. */
    public List<String> replicasFor(String key, int n) {
        List<String> out = new ArrayList<>();
        long start = hash64(key);
        for (String s : ring.tailMap(start, true).values()) { if (!out.contains(s)) out.add(s); if (out.size() == n) return out; }
        for (String s : ring.headMap(start, false).values()) { if (!out.contains(s)) out.add(s); if (out.size() == n) return out; }
        return out;   // fewer than n servers exist
    }

    /** FNV-1a over the bytes, then a finishing mix so every input bit affects every output bit. */
    static long hash64(String s) {
        long h = 0xcbf29ce484222325L;
        for (byte b : s.getBytes(StandardCharsets.UTF_8)) { h ^= b & 0xff; h *= 0x100000001b3L; }
        h ^= h >>> 33; h *= 0xff51afd7ed558ccdL;
        h ^= h >>> 33; h *= 0xc4ceb9fe1a85ec53L;
        return h ^ (h >>> 33);
    }

    /** Largest server load divided by the average load, over the given keys. 1.0 is perfect. */
    static double peakToAverage(ConsistentHashRing r, int servers, int keys) {
        Map<String, Integer> load = new TreeMap<>();
        for (int i = 0; i < keys; i++) load.merge(r.serverFor("key-" + i), 1, Integer::sum);
        int max = load.values().stream().mapToInt(Integer::intValue).max().orElse(0);
        return max / ((double) keys / servers);
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        int servers = 10, keys = 100_000;
        ConsistentHashRing ring = new ConsistentHashRing(200);
        for (int s = 0; s < servers; s++) ring.addServer("server-" + s);

        String[] before = new String[keys];
        for (int i = 0; i < keys; i++) before[i] = ring.serverFor("key-" + i);

        // Add an 11th server. About 1/11 of the keys should move, and only onto the new server.
        ring.addServer("server-10");
        int moved = 0;
        for (int i = 0; i < keys; i++) {
            String now = ring.serverFor("key-" + i);
            if (!now.equals(before[i])) { moved++; assert now.equals("server-10") : "a key moved between two old servers"; }
        }
        double ringMoved = (double) moved / keys;
        assert ringMoved > 0.07 && ringMoved < 0.11 : "expected about 1/11 = 9.1% to move, got " + ringMoved;

        // The same change with hash mod N moves about 10/11 of the keys.
        int modMoved = 0;
        for (int i = 0; i < keys; i++) {
            long h = hash64("key-" + i);
            if (Long.remainderUnsigned(h, 10) != Long.remainderUnsigned(h, 11)) modMoved++;
        }
        double modFraction = (double) modMoved / keys;
        assert modFraction > 0.89 && modFraction < 0.93 : "mod N should move about 90.9%, got " + modFraction;

        // Removing the server again puts every key back where it was.
        ring.removeServer("server-10");
        for (int i = 0; i < keys; i++) assert ring.serverFor("key-" + i).equals(before[i]);

        // Virtual nodes even out the load: 200 points per server beats 1 point per server.
        double many = peakToAverage(ring, servers, keys);
        ConsistentHashRing bare = new ConsistentHashRing(1);
        for (int s = 0; s < servers; s++) bare.addServer("server-" + s);
        double one = peakToAverage(bare, servers, keys);
        assert many < 1.25 : "with 200 vnodes the busiest server should be within 25% of average, got " + many;
        assert one > 1.5 : "with 1 vnode the ring should be clearly uneven, got " + one;

        // Replicas: three different servers, the first one being the owner.
        for (int i = 0; i < 1_000; i++) {
            List<String> reps = ring.replicasFor("key-" + i, 3);
            assert reps.size() == 3 && reps.stream().distinct().count() == 3 : "replicas must be distinct";
            assert reps.get(0).equals(ring.serverFor("key-" + i)) : "the first replica is the owner";
        }
        assert ring.replicasFor("x", 99).size() == servers : "cannot return more replicas than servers";

        System.out.printf("ConsistentHashRing: OK (add 1 of 11: ring moved %.1f%%, mod N moved %.1f%%; peak/average %.2f with 200 vnodes, %.2f with 1)%n",
                ringMoved * 100, modFraction * 100, many, one);
    }
}
