import java.util.*;

/**
 * Deficit round robin (Shreedhar and Varghese, 1995): fair sharing of a link or a worker between queues
 * whose items have different sizes, in O(1) work per item. Each round a queue earns `quantum` bytes of credit
 * (its weight) and sends items from its head while the credit covers them; leftover credit carries over.
 */
public class DeficitRoundRobin {
    static final class Flow {
        final String name; final int quantum; final Deque<Integer> items = new ArrayDeque<>(); int deficit;
        Flow(String name, int quantum) { this.name = name; this.quantum = quantum; }
    }

    /** Serves until `budget` bytes are sent or all queues are empty; returns bytes sent per flow. */
    static Map<String, Integer> serve(List<Flow> flows, long budget) {
        Map<String, Integer> sent = new LinkedHashMap<>();
        for (Flow f : flows) sent.put(f.name, 0);
        long total = 0;
        boolean any = true;
        while (any && total < budget) {
            any = false;
            for (Flow f : flows) {
                if (f.items.isEmpty()) { f.deficit = 0; continue; }   // an idle flow does not bank credit
                any = true;
                f.deficit += f.quantum;
                while (!f.items.isEmpty() && f.items.peek() <= f.deficit) {
                    int size = f.items.poll();
                    f.deficit -= size;
                    sent.merge(f.name, size, Integer::sum);
                    total += size;
                }
            }
        }
        return sent;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // Tenant "big" sends 1500-byte requests, tenant "small" 100-byte requests, both always backlogged.
        // Plain round robin (one item each per turn) would give "big" 15 times the bandwidth. DRR gives equal bytes.
        Flow big = new Flow("big", 1500), small = new Flow("small", 1500);
        for (int i = 0; i < 100_000; i++) { big.items.add(1500); small.items.add(100); }
        Map<String, Integer> s = serve(List.of(big, small), 2_000_000);
        double ratio = (double) s.get("big") / s.get("small");
        assert Math.abs(ratio - 1) < 0.01 : "equal quanta must give equal bytes, got " + ratio;

        // Weights: quantum 3000 vs 1000 gives 3:1, for any item sizes up to the quantum.
        Random rnd = new Random(48);
        for (int trial = 0; trial < 100; trial++) {
            Flow a = new Flow("a", 3000), b = new Flow("b", 1000);
            for (int i = 0; i < 20_000; i++) { a.items.add(1 + rnd.nextInt(1000)); b.items.add(1 + rnd.nextInt(1000)); }
            Map<String, Integer> r = serve(List.of(a, b), 4_000_000);
            double q = (double) r.get("a") / r.get("b");
            assert Math.abs(q - 3) < 0.05 : "weights 3:1 gave " + q;
        }
        // A flow that empties loses its credit, so it cannot save up a burst.
        Flow idle = new Flow("idle", 1000), busy = new Flow("busy", 1000);
        idle.items.add(10);
        for (int i = 0; i < 100; i++) busy.items.add(500);
        serve(List.of(idle, busy), 50_000);
        assert idle.deficit == 0 : "an empty flow must not keep a deficit";
        System.out.println("DeficitRoundRobin: OK (equal bytes for 1500 vs 100-byte items; 3:1 weights within 5%)");
    }
}
