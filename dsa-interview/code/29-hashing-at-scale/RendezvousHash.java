import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Rendezvous hashing (highest random weight): score every server for the key
 * with hash(key, server) and pick the highest score. No ring, no table.
 */
public class RendezvousHash {
    private final List<String> servers = new ArrayList<>();

    public void addServer(String s) { servers.add(s); }
    public void removeServer(String s) { servers.remove(s); }

    /** O(servers): one hash per server. */
    public String serverFor(String key) {
        String best = null;
        long bestScore = 0;
        for (String s : servers) {
            long score = score(key, s);
            if (best == null || Long.compareUnsigned(score, bestScore) > 0) { best = s; bestScore = score; }
        }
        return best;
    }

    /** The n highest-scoring servers: the key's replicas, in order of preference. */
    public List<String> replicasFor(String key, int n) {
        List<String> sorted = new ArrayList<>(servers);
        sorted.sort(Comparator.comparing((String s) -> score(key, s), Long::compareUnsigned).reversed());
        return sorted.subList(0, Math.min(n, sorted.size()));
    }

    /** A hash of the pair (key, server). The separator stops ("ab","c") colliding with ("a","bc"). */
    static long score(String key, String server) {
        long h = 0xcbf29ce484222325L;
        for (byte b : (key + '\u0000' + server).getBytes(StandardCharsets.UTF_8)) { h ^= b & 0xff; h *= 0x100000001b3L; }
        h ^= h >>> 33; h *= 0xff51afd7ed558ccdL;
        h ^= h >>> 33; h *= 0xc4ceb9fe1a85ec53L;
        return h ^ (h >>> 33);
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        int n = 8, keys = 80_000;
        RendezvousHash r = new RendezvousHash();
        for (int s = 0; s < n; s++) r.addServer("cache-" + s);

        String[] before = new String[keys];
        int[] load = new int[n];
        for (int i = 0; i < keys; i++) {
            before[i] = r.serverFor("key-" + i);
            load[Integer.parseInt(before[i].substring(6))]++;
        }
        // Even load with no virtual nodes: every server within 5% of 10,000 keys.
        for (int c : load) assert Math.abs(c - keys / n) < keys / n * 0.05 : "uneven load: " + c;

        // Remove one server: exactly its keys move, nothing else does.
        r.removeServer("cache-3");
        int moved = 0;
        for (int i = 0; i < keys; i++) {
            String now = r.serverFor("key-" + i);
            if (before[i].equals("cache-3")) { moved++; assert !now.equals("cache-3"); }
            else assert now.equals(before[i]) : "a key moved although its server is still up";
        }
        assert moved == load[3];

        // The key's second choice is where it goes when its first choice dies.
        r.addServer("cache-3");
        for (int i = 0; i < 1_000; i++) {
            List<String> reps = r.replicasFor("key-" + i, 3);
            assert reps.size() == 3 && reps.get(0).equals(r.serverFor("key-" + i));
            if (reps.get(0).equals("cache-3")) {
                r.removeServer("cache-3");
                assert r.serverFor("key-" + i).equals(reps.get(1)) : "fail-over must go to the second-highest score";
                r.addServer("cache-3");
            }
        }

        // Add a 9th server: about 1/9 of the keys move, all of them onto the new server.
        r.addServer("cache-8");
        int toNew = 0;
        for (int i = 0; i < keys; i++) {
            String now = r.serverFor("key-" + i);
            if (!now.equals(before[i])) { toNew++; assert now.equals("cache-8"); }
        }
        double frac = (double) toNew / keys;
        assert frac > 0.10 && frac < 0.122 : "expected about 1/9 = 11.1%, got " + frac;

        System.out.printf("RendezvousHash: OK (remove 1 of 8 moved %.1f%%, add a 9th moved %.1f%%)%n", 100.0 * moved / keys, frac * 100);
    }
}
