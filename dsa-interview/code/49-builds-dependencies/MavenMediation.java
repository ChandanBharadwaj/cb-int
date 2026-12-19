import java.util.*;

/**
 * Version mediation on a dependency graph, three ways:
 *  - Maven "nearest wins": breadth-first from the project; the first occurrence of an artifact
 *    (smallest depth, then declaration order) fixes its version, and only that occurrence is expanded.
 *  - Maven with dependencyManagement: a managed version replaces the nearest one.
 *  - Gradle "highest wins": every requested version counts; the highest is selected.
 * Dependencies are keyed by artifact name (all versions of an artifact share them), which keeps the model small.
 */
public class MavenMediation {
    record Edge(String from, String to, String version) {}

    static int cmp(String a, String b) {                        // "2.12" > "2.9": compare number by number
        String[] x = a.split("\\."), y = b.split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? Integer.parseInt(x[i]) : 0, q = i < y.length ? Integer.parseInt(y[i]) : 0;
            if (p != q) return Integer.compare(p, q);
        }
        return 0;
    }

    static Map<String, String> nearestWins(String root, List<Edge> edges, Map<String, String> managed) {
        Map<String, String> picked = new LinkedHashMap<>();
        Deque<Edge> queue = new ArrayDeque<>();
        for (Edge e : edges) if (e.from().equals(root)) queue.add(e);            // depth 1, in declaration order
        while (!queue.isEmpty()) {
            Edge e = queue.poll();
            if (e.to().equals(root) || picked.containsKey(e.to())) continue;    // a nearer one already won
            picked.put(e.to(), managed.getOrDefault(e.to(), e.version()));
            for (Edge c : edges) if (c.from().equals(e.to())) queue.add(c);     // expand only the winner
        }
        return picked;
    }

    static Map<String, String> highestWins(String root, List<Edge> edges) {
        Map<String, String> picked = new LinkedHashMap<>();
        Set<String> expanded = new HashSet<>(Set.of(root));
        Deque<String> queue = new ArrayDeque<>(List.of(root));
        while (!queue.isEmpty()) {
            String from = queue.poll();
            for (Edge e : edges) {
                if (!e.from().equals(from) || e.to().equals(root)) continue;
                picked.merge(e.to(), e.version(), (old, now) -> cmp(now, old) > 0 ? now : old);
                if (expanded.add(e.to())) queue.add(e.to());
            }
        }
        return picked;
    }

    /** Edges whose consumer runs with an older version than it declared: NoSuchMethodError candidates. */
    static List<String> downgrades(List<Edge> edges, Map<String, String> picked) {
        List<String> out = new ArrayList<>();
        for (Edge e : edges) {
            String got = picked.get(e.to());
            if (got != null && picked.containsKey(e.from()) && cmp(got, e.version()) < 0)
                out.add(e.from() + " wants " + e.to() + " " + e.version() + " but gets " + got);
        }
        return out;
    }

    static List<Edge> parse(String... lines) {
        List<Edge> out = new ArrayList<>();
        for (String l : lines) { String[] p = l.split("\\s*>\\s*|\\s+"); out.add(new Edge(p[0], p[1], p[2])); }
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The example from Maven's own guide: A -> B -> C -> D 2.0 and A -> E -> D 1.0 resolves D to 1.0.
        List<Edge> guide = parse("A > B 1.0", "A > E 1.0", "B > C 1.0", "C > D 2.0", "E > D 1.0");
        assert nearestWins("A", guide, Map.of()).get("D").equals("1.0");
        assert highestWins("A", guide).get("D").equals("2.0");
        // "You can always guarantee a version by declaring it explicitly": a direct dependency is the nearest.
        List<Edge> direct = new ArrayList<>(guide); direct.add(new Edge("A", "D", "2.0"));
        assert nearestWins("A", direct, Map.of()).get("D").equals("2.0");

        // Same depth: the first declaration wins, whatever the numbers say.
        List<Edge> tie = parse("app > x 1.0", "app > y 1.0", "x > json 2.9", "y > json 2.17");
        assert nearestWins("app", tie, Map.of()).get("json").equals("2.9");
        List<Edge> swapped = parse("app > y 1.0", "app > x 1.0", "x > json 2.9", "y > json 2.17");
        assert nearestWins("app", swapped, Map.of()).get("json").equals("2.17");
        assert highestWins("app", tie).get("json").equals("2.17");          // order does not matter to Gradle

        // The page's example: nearest wins picks the older jackson and yaml for core.
        List<Edge> page = parse("app > sdk 1.4", "app > client 3.0", "sdk > jackson 2.12", "sdk > yaml 1.33",
                                "client > core 3.0", "core > jackson 2.17", "core > yaml 2.2");
        Map<String, String> mvn = nearestWins("app", page, Map.of());
        assert mvn.get("jackson").equals("2.12") && mvn.get("yaml").equals("1.33");
        assert downgrades(page, mvn).equals(List.of("core wants jackson 2.17 but gets 2.12", "core wants yaml 2.2 but gets 1.33"));
        Map<String, String> managed = nearestWins("app", page, Map.of("jackson", "2.17"));
        assert managed.get("jackson").equals("2.17") && downgrades(page, managed).size() == 1;
        Map<String, String> gradle = highestWins("app", page);
        assert gradle.get("jackson").equals("2.17") && gradle.get("yaml").equals("2.2") && downgrades(page, gradle).isEmpty();

        // Cycles do not loop.
        assert nearestWins("a", parse("a > b 1", "b > a 1", "b > c 2"), Map.of()).equals(Map.of("b", "1", "c", "2"));
        assert cmp("2.12", "2.9") > 0 && cmp("1.0", "1") == 0 && cmp("3.0.1", "3.1") < 0;
        System.out.println("MavenMediation: OK (Maven guide example, ties by declaration order, dependencyManagement, highest wins)");
    }
}
