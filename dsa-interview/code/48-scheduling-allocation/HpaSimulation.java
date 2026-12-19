import java.util.*;
import java.util.function.IntToDoubleFunction;

/**
 * A Horizontal Pod Autoscaler control loop, simulated every 15 seconds:
 *   desired = ceil(current * currentUtilization / targetUtilization)
 * skipped when the ratio is within the tolerance (default 0.1), scale-up limited to max(+4 pods, +100%)
 * per period, scale-down smoothed by a stabilization window (default 300 s: use the highest recommendation
 * of the window). Pods take `startup` seconds to become ready. Compare with a naive loop that ignores
 * pods that are still starting.
 */
public class HpaSimulation {
    record Config(double capacityPerPod, double target, double tolerance, int stabilizationSec, int startupSec,
                  int minPods, int maxPods, boolean countStartingPods) {}
    record Run(int[] replicas, int[] ready, int scaleEvents, int overloadedSec, long podSeconds) {}

    static final int PERIOD = 15;

    /** One HPA decision, as in the Kubernetes docs: returns the raw recommendation before policies and stabilization. */
    static int recommend(int current, int ready, double load, Config c) {
        if (ready == 0) return current;
        double util = load / (ready * c.capacityPerPod());               // average over ready pods
        double ratio = util / c.target();
        int base = ready;
        if (ratio > 1 && c.countStartingPods()) {                         // scale up: starting pods count as 0% busy
            ratio = (util * ready / current) / c.target();
            base = current;
            if (ratio <= 1) return current;                               // they would absorb it: no change
        } else if (!c.countStartingPods()) base = current;                // naive: multiply everything by the hot ratio
        if (Math.abs(ratio - 1) <= c.tolerance()) return current;
        return (int) Math.ceil(base * ratio - 1e-9);
    }

    static Run simulate(IntToDoubleFunction loadAt, int seconds, Config c, int startPods) {
        List<Integer> readyAt = new ArrayList<>();                        // one entry per pod: when it becomes ready
        for (int i = 0; i < startPods; i++) readyAt.add(0);
        Deque<int[]> history = new ArrayDeque<>();                        // {time, recommendation}
        int steps = seconds / PERIOD, events = 0, overloaded = 0;
        long podSeconds = 0;
        int[] reps = new int[steps], rdy = new int[steps];
        for (int s = 0; s < steps; s++) {
            int t = s * PERIOD;
            double load = loadAt.applyAsDouble(t);
            final int now = t;
            int current = readyAt.size(), ready = (int) readyAt.stream().filter(r -> r <= now).count();
            int rec = Math.max(c.minPods(), Math.min(c.maxPods(), recommend(current, ready, load, c)));
            history.addLast(new int[]{t, rec});
            while (history.size() > 1 && history.peekFirst()[0] <= t - c.stabilizationSec()) history.pollFirst();
            int desired = rec;
            if (rec < current) {                                          // scale down: highest recommendation in the window
                for (int[] h : history) desired = Math.max(desired, h[1]);
                desired = Math.min(desired, current);
            } else if (rec > current) {
                desired = Math.min(rec, Math.max(current + 4, current * 2));   // default scale-up policies, selectPolicy Max
            }
            if (desired != current) events++;
            while (readyAt.size() < desired) readyAt.add(t + c.startupSec());
            while (readyAt.size() > desired) readyAt.remove(readyAt.size() - 1);   // the newest pods go first
            final int t2 = t;
            int readyNow = (int) readyAt.stream().filter(r -> r <= t2).count();
            if (load > readyNow * c.capacityPerPod()) overloaded += PERIOD;
            podSeconds += (long) readyAt.size() * PERIOD;
            reps[s] = readyAt.size(); rdy[s] = readyNow;
        }
        return new Run(reps, rdy, events, overloaded, podSeconds);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        Config hpa = new Config(100, 0.6, 0.1, 300, 60, 1, 50, true);

        // The formula: 4 pods at 120% of a 60% target (ratio 2) -> 8 pods. Ratio 1.05 is inside the tolerance.
        assert recommend(4, 4, 4 * 100 * 1.2, hpa) == 8;
        assert recommend(4, 4, 4 * 100 * 0.63, hpa) == 4 : "5% off target must not scale";
        assert recommend(4, 4, 4 * 100 * 0.3, hpa) == 2 : "half the target halves the pods";

        // A step from 300 to 1200 req/s at t = 300 s. Ideal: ceil(1200 / (100 * 0.6)) = 20 pods.
        IntToDoubleFunction step = t -> t < 300 ? 300 : 1200;
        Run r = simulate(step, 1800, hpa, 5);
        assert r.replicas()[r.replicas().length - 1] == 20 : "should settle at 20, got " + r.replicas()[r.replicas().length - 1];
        assert Arrays.stream(r.replicas()).max().getAsInt() == 20 : "the real HPA should not overshoot";

        Config naive = new Config(100, 0.6, 0.1, 300, 60, 1, 50, false);
        Run n = simulate(step, 1800, naive, 5);
        assert Arrays.stream(n.replicas()).max().getAsInt() > 20 : "ignoring starting pods should overshoot";

        // Noisy load: no tolerance and no stabilization flaps; the defaults damp it.
        Random rnd = new Random(48);
        double[] noise = new double[200];
        for (int i = 0; i < noise.length; i++) noise[i] = 600 * (1 + 0.15 * rnd.nextGaussian());
        IntToDoubleFunction noisy = t -> noise[t / PERIOD];
        Run flappy = simulate(noisy, 3000, new Config(100, 0.6, 0.0, 0, 30, 1, 50, true), 10);
        Run calm = simulate(noisy, 3000, new Config(100, 0.6, 0.1, 300, 30, 1, 50, true), 10);
        assert calm.scaleEvents() * 3 < flappy.scaleEvents() : "defaults should cut scaling events: " + calm.scaleEvents() + " vs " + flappy.scaleEvents();
        assert calm.podSeconds() >= flappy.podSeconds() * 0.9 : "the price of calm is (a bit) more capacity";
        System.out.println("HpaSimulation: OK (formula and tolerance; step load settles at 20 with no overshoot; scale events "
                + flappy.scaleEvents() + " -> " + calm.scaleEvents() + " with tolerance and stabilization)");
    }
}
