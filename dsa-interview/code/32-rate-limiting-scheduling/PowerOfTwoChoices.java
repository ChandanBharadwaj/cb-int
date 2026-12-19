import java.util.Random;

/**
 * The power of two random choices: look at two random servers, use the less loaded one.
 * Compared with one random choice, the busiest server ends up far less busy.
 */
public class PowerOfTwoChoices {
    private final int[] load;      // open requests per server
    private final Random random;

    public PowerOfTwoChoices(int servers, long seed) {
        this.load = new int[servers];
        this.random = new Random(seed);
    }

    /** Pick a server for a new request and count the request against it. */
    public int acquire() {
        int a = random.nextInt(load.length);
        int b = random.nextInt(load.length);
        int pick = load[a] <= load[b] ? a : b;   // two samples, one comparison
        load[pick]++;
        return pick;
    }

    /** Call when the request finishes. */
    public void release(int server) { load[server]--; }

    public int maxLoad() {
        int max = 0;
        for (int v : load) max = Math.max(max, v);
        return max;
    }

    /** Baseline for comparison: n balls into n bins, one random bin each. */
    static int maxLoadWithOneChoice(int n, long seed) {
        int[] bins = new int[n];
        Random rnd = new Random(seed);
        int max = 0;
        for (int i = 0; i < n; i++) max = Math.max(max, ++bins[rnd.nextInt(n)]);
        return max;
    }

    // ---- test harness ----
    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // n requests onto n servers, nothing finishes: the classic balls-into-bins experiment.
        int n = 100_000;
        int one = maxLoadWithOneChoice(n, 32);
        PowerOfTwoChoices two = new PowerOfTwoChoices(n, 32);
        for (int i = 0; i < n; i++) two.acquire();
        assert two.maxLoad() < one : "best of two must beat one random choice";
        assert one >= 7 : "one choice: about ln n / ln ln n, got " + one;
        assert two.maxLoad() <= 4 : "two choices: about log2(ln n) + 1, got " + two.maxLoad();

        // It holds for every seed tried, not for one lucky seed.
        for (long seed = 1; seed <= 20; seed++) {
            PowerOfTwoChoices t = new PowerOfTwoChoices(10_000, seed);
            for (int i = 0; i < 10_000; i++) t.acquire();
            assert t.maxLoad() < maxLoadWithOneChoice(10_000, seed) : "seed " + seed;
        }

        // Heavier load: 20 requests per server. The gap above the average stays small.
        PowerOfTwoChoices heavy = new PowerOfTwoChoices(1000, 7);
        for (int i = 0; i < 20_000; i++) heavy.acquire();
        assert heavy.maxLoad() <= 20 + 3 : "max load " + heavy.maxLoad();

        // release() balances acquire().
        PowerOfTwoChoices lb = new PowerOfTwoChoices(8, 1);
        int s = lb.acquire();
        lb.release(s);
        assert lb.maxLoad() == 0;

        System.out.println("PowerOfTwoChoices: OK (" + n + " requests on " + n + " servers: busiest has " + one + " with one choice, " + two.maxLoad() + " with two)");
    }
}
