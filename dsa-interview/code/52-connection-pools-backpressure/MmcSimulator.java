import java.util.*;

/**
 * A discrete-event simulation of an M/M/c queue (Poisson arrivals, exponential service times, c servers,
 * one shared FIFO queue), checked against the exact Erlang C formula and against Little's law.
 * This is the model of a connection pool: c = pool size, service time = how long a request holds a connection.
 */
public class MmcSimulator {
    record Result(double meanWait, double meanResponse, double p99Response, double timeAvgInSystem, double throughput) {}

    /** Erlang C: the chance that an arrival must wait, for c servers and offered load a = lambda / mu (a < c). */
    static double erlangC(int c, double a) {
        double b = 1.0;                                   // Erlang B by its stable recurrence
        for (int k = 1; k <= c; k++) b = a * b / (k + a * b);
        double rho = a / c;
        return b / (1 - rho + rho * b);
    }

    /** Mean time in the queue (excluding service): P(wait) / (c * mu - lambda). */
    static double meanWait(int c, double lambda, double mu) { return erlangC(c, lambda / mu) / (c * mu - lambda); }

    static double exp(Random r, double rate) { return -Math.log(1 - r.nextDouble()) / rate; }

    /** Runs `customers` arrivals through the queue. An event is {time, type (0 arrival, 1 departure), customer id}. */
    static Result simulate(int c, double lambda, double mu, int customers, long seed) {
        Random rnd = new Random(seed);
        PriorityQueue<double[]> events = new PriorityQueue<>(Comparator.comparingDouble(e -> e[0]));
        ArrayDeque<Integer> queue = new ArrayDeque<>();   // ids of waiting customers, first come first served
        double[] arrivalOf = new double[customers], response = new double[customers];
        int arrived = 0, done = 0, busy = 0, inSystem = 0;
        double now = 0, area = 0, sumWait = 0;
        events.add(new double[]{exp(rnd, lambda), 0, 0});
        while (done < customers) {
            double[] e = events.poll();
            area += inSystem * (e[0] - now);              // integral of "number in system" over time
            now = e[0];
            int id = (int) e[2];
            if (e[1] == 0) {                              // arrival: take a free server or join the queue
                arrivalOf[id] = now; inSystem++; arrived++;
                if (arrived < customers) events.add(new double[]{now + exp(rnd, lambda), 0, arrived});
                if (busy < c) { busy++; events.add(new double[]{now + exp(rnd, mu), 1, id}); }
                else queue.add(id);
            } else {                                      // departure: the server takes the next waiter
                response[id] = now - arrivalOf[id]; done++; inSystem--;
                Integer next = queue.poll();
                if (next != null) { sumWait += now - arrivalOf[next]; events.add(new double[]{now + exp(rnd, mu), 1, next}); }
                else busy--;
            }
        }
        double sumResp = 0;
        for (double x : response) sumResp += x;
        double[] sorted = response.clone(); Arrays.sort(sorted);
        return new Result(sumWait / customers, sumResp / customers, sorted[(int) (0.99 * customers)], area / now, customers / now);
    }

    static void near(double got, double want, double tol, String what) {
        assert Math.abs(got - want) <= tol * Math.abs(want) : what + ": got " + got + ", want " + want;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // M/M/1: W = 1 / (mu - lambda), and the response time is exponential, so p99 = ln(100) / (mu - lambda).
        for (double rho : new double[]{0.5, 0.8, 0.9}) {
            Result r = simulate(1, rho, 1.0, 600_000, 52);
            near(r.meanResponse(), 1 / (1 - rho), 0.05, "M/M/1 mean response at rho " + rho);
            near(r.p99Response(), Math.log(100) / (1 - rho), 0.06, "M/M/1 p99 at rho " + rho);
        }
        // M/M/c against Erlang C, for pool-like sizes.
        int[][] cases = {{10, 80}, {10, 95}, {40, 90}};   // {servers, utilisation %}
        for (int[] cs : cases) {
            int c = cs[0]; double mu = 1.0, lambda = c * mu * cs[1] / 100.0;
            Result r = simulate(c, lambda, mu, 600_000, 7 + c);
            double wq = meanWait(c, lambda, mu);
            near(r.meanWait(), wq, 0.08, "M/M/" + c + " mean wait at " + cs[1] + "%");
            near(r.meanResponse(), wq + 1 / mu, 0.03, "M/M/" + c + " mean response");
            // Little's law: time-average number in system = throughput x mean time in system.
            near(r.timeAvgInSystem(), r.throughput() * r.meanResponse(), 0.01, "Little's law");
        }
        // The hockey stick: at the same utilisation, more servers wait far less; and waits explode near 100%.
        assert meanWait(10, 9.0, 1.0) < meanWait(1, 0.9, 1.0) / 10 : "pooling many servers must cut the wait";
        assert meanWait(1, 0.99, 1.0) > 9 * meanWait(1, 0.9, 1.0) : "0.9 -> 0.99 must multiply the wait by about 10";
        near(erlangC(1, 0.7), 0.7, 1e-12, "Erlang C for one server is rho");
        System.out.println("MmcSimulator: OK (M/M/1 mean and p99, Erlang C for c = 10 and 40, Little's law)");
    }
}
