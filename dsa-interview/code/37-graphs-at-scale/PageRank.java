import java.util.*;

/**
 * PageRank by power iteration over a graph in CSR form (offset + nbr arrays).
 * Each round: every page keeps (1 - d) / N for random jumps, sends d * rank / outDegree
 * along each link, and dangling pages (no links out) share their rank with everyone.
 */
public class PageRank {

    record Result(double[] rank, int rounds) {}

    static Result compute(int n, int[] offset, int[] nbr, double d, double tolerance, int maxRounds) {
        double[] pr = new double[n], next = new double[n];
        Arrays.fill(pr, 1.0 / n);
        for (int round = 1; round <= maxRounds; round++) {
            double dangling = 0;
            Arrays.fill(next, 0);
            for (int u = 0; u < n; u++) {
                int deg = offset[u + 1] - offset[u];
                if (deg == 0) { dangling += pr[u]; continue; }
                double share = pr[u] / deg;
                for (int i = offset[u]; i < offset[u + 1]; i++) next[nbr[i]] += share;   // push along each link
            }
            double base = (1 - d) / n + d * dangling / n;    // random jump + dangling rank, same for every page
            double change = 0;
            for (int v = 0; v < n; v++) {
                next[v] = base + d * next[v];
                change += Math.abs(next[v] - pr[v]);
            }
            double[] t = pr; pr = next; next = t;
            if (change < tolerance) return new Result(pr, round);
        }
        return new Result(pr, maxRounds);
    }

    /** Edge list to CSR (see CsrGraph for the commented version). */
    static int[][] csr(int n, int[][] edges) {
        int[] offset = new int[n + 1], nbr = new int[edges.length];
        for (int[] e : edges) offset[e[0] + 1]++;
        for (int i = 0; i < n; i++) offset[i + 1] += offset[i];
        int[] pos = Arrays.copyOf(offset, n);
        for (int[] e : edges) nbr[pos[e[0]]++] = e[1];
        return new int[][]{offset, nbr};
    }

    static double[] rank(int n, int[][] edges, double d) {
        int[][] g = csr(n, edges);
        return compute(n, g[0], g[1], d, 1e-12, 10_000).rank();
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // A ring: every page is alike, so every rank is 1/N.
        double[] ring = rank(4, new int[][]{{0, 1}, {1, 2}, {2, 3}, {3, 0}}, 0.85);
        for (double r : ring) assert Math.abs(r - 0.25) < 1e-9;

        // A -> B, and B links nowhere. Solving the two equations by hand: A = 0.5 / 1.425.
        double[] two = rank(2, new int[][]{{0, 1}}, 0.85);
        assert Math.abs(two[0] - 0.5 / 1.425) < 1e-9 && Math.abs(two[0] + two[1] - 1) < 1e-9;

        // The page's small web: A..F = 0..5. C collects the most links, but A ranks first:
        // C's only link is to A, so A receives almost all of C's rank. E has no links in.
        int[][] web = {{0, 1}, {0, 2}, {1, 2}, {1, 5}, {2, 0}, {3, 2}, {3, 5}, {4, 3}, {4, 2}};
        double[] pr = rank(6, web, 0.85);
        assert Math.abs(Arrays.stream(pr).sum() - 1) < 1e-9 : "rank is a probability: it sums to 1";
        assert pr[0] > pr[2];
        for (int v = 1; v < 6; v++) if (v != 2) assert pr[2] > pr[v];
        double base = 0.15 / 6 + 0.85 * pr[5] / 6;          // random jump + F's dangling rank shared out
        assert Math.abs(pr[4] - base) < 1e-9 : "a page nobody links to gets only the shared part";

        // The error shrinks by about a factor of d per round: d closer to 1 needs more rounds.
        int[][] g = csr(6, web);
        int r85 = compute(6, g[0], g[1], 0.85, 1e-8, 10_000).rounds();
        int r99 = compute(6, g[0], g[1], 0.99, 1e-8, 10_000).rounds();
        assert r85 < r99 : r85 + " vs " + r99;

        // A random graph of 100,000 pages and 1 million links.
        int n = 100_000;
        Random rnd = new Random(37);
        int[][] edges = new int[1_000_000][];
        for (int i = 0; i < edges.length; i++) edges[i] = new int[]{rnd.nextInt(n), rnd.nextInt(n)};
        int[][] big = csr(n, edges);
        Result res = compute(n, big[0], big[1], 0.85, 1e-6, 200);
        assert Math.abs(Arrays.stream(res.rank()).sum() - 1) < 1e-6;
        System.out.printf("PageRank: all checks passed (d=0.85: %d rounds, d=0.99: %d rounds; 1M links: %d rounds)%n", r85, r99, res.rounds());
    }
}
