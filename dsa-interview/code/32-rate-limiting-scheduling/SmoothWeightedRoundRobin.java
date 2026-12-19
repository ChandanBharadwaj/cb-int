import java.util.HashMap;
import java.util.Map;

/**
 * Smooth weighted round robin, the algorithm Nginx uses for weighted upstreams.
 * A server with weight 5 gets 5 of every 7 requests, spread out instead of 5 in a row.
 */
public class SmoothWeightedRoundRobin {
    private final String[] names;
    private final int[] weight;
    private final int[] current;   // each server's running score
    private final int total;

    public SmoothWeightedRoundRobin(String[] names, int[] weights) {
        this.names = names.clone();
        this.weight = weights.clone();
        this.current = new int[weights.length];
        int sum = 0;
        for (int w : weights) sum += w;
        this.total = sum;
    }

    public synchronized String next() {
        int best = 0;
        for (int i = 0; i < weight.length; i++) {
            current[i] += weight[i];                 // everyone earns its weight
            if (current[i] > current[best]) best = i;
        }
        current[best] -= total;                      // the winner pays the sum of all weights
        return names[best];
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        SmoothWeightedRoundRobin lb = new SmoothWeightedRoundRobin(new String[] {"A", "B", "C"}, new int[] {5, 1, 1});

        // One full cycle of 7 picks: A five times, never more than twice in a row.
        StringBuilder cycle = new StringBuilder();
        for (int i = 0; i < 7; i++) cycle.append(lb.next());
        assert cycle.toString().equals("AABACAA") : cycle;

        // The scores return to zero after a cycle, so the pattern repeats exactly.
        StringBuilder again = new StringBuilder();
        for (int i = 0; i < 7; i++) again.append(lb.next());
        assert again.toString().contentEquals(cycle);

        // Long run: shares match the weights exactly.
        Map<String, Integer> count = new HashMap<>();
        for (int i = 0; i < 7000; i++) count.merge(lb.next(), 1, Integer::sum);
        assert count.get("A") == 5000 && count.get("B") == 1000 && count.get("C") == 1000 : count;

        // Equal weights fall back to plain round robin.
        SmoothWeightedRoundRobin plain = new SmoothWeightedRoundRobin(new String[] {"x", "y", "z"}, new int[] {1, 1, 1});
        StringBuilder p = new StringBuilder();
        for (int i = 0; i < 6; i++) p.append(plain.next());
        assert p.toString().equals("xyzxyz") : p;

        System.out.println("SmoothWeightedRoundRobin: OK (weights 5,1,1 give " + cycle + ")");
    }
}
