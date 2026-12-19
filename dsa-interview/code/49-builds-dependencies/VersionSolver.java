import java.util.*;

/**
 * Version solving by backtracking: pick one version per needed package so every dependency range holds.
 * Highest version first, the package with the fewest allowed versions first (the same heuristics Cargo and
 * PubGrub use). Checked against brute force over every assignment on thousands of random small registries.
 */
public class VersionSolver {
    record Dep(String pkg, int lo, int hi) { boolean allows(int v) { return v >= lo && v <= hi; } }

    final Map<String, List<Integer>> versions = new TreeMap<>();     // package -> versions, highest first
    final Map<String, List<Dep>> deps = new HashMap<>();             // "pkg@v" -> its dependencies

    void add(String pkg, int v, Dep... ds) {
        versions.computeIfAbsent(pkg, p -> new ArrayList<>()).add(v);
        versions.get(pkg).sort(Comparator.reverseOrder());
        deps.put(pkg + "@" + v, List.of(ds));
    }
    List<Dep> depsOf(String p, int v) { return deps.getOrDefault(p + "@" + v, List.of()); }

    /** Returns package -> version, or null when no solution exists. */
    Map<String, Integer> solve(List<Dep> root) {
        return search(root, new LinkedHashMap<>());
    }

    private Map<String, Integer> search(List<Dep> root, Map<String, Integer> chosen) {
        String best = null; List<Integer> bestOk = null;
        for (String p : needed(root, chosen)) {
            if (chosen.containsKey(p)) continue;
            List<Integer> ok = new ArrayList<>();
            for (int v : versions.getOrDefault(p, List.of())) if (allowed(root, chosen, p, v)) ok.add(v);
            if (best == null || ok.size() < bestOk.size()) { best = p; bestOk = ok; }
        }
        if (best == null) return new TreeMap<>(chosen);              // nothing left to decide: solved
        for (int v : bestOk) {                                        // empty list = conflict, go back
            chosen.put(best, v);
            Map<String, Integer> r = search(root, chosen);
            if (r != null) return r;
            chosen.remove(best);
        }
        return null;
    }

    /** Packages some chosen version (or the root) depends on. */
    private Set<String> needed(List<Dep> root, Map<String, Integer> chosen) {
        Set<String> out = new TreeSet<>();
        for (Dep d : root) out.add(d.pkg());
        chosen.forEach((p, v) -> depsOf(p, v).forEach(d -> out.add(d.pkg())));
        return out;
    }

    /** p@v fits every range already imposed on p, and its own ranges fit what is chosen. */
    private boolean allowed(List<Dep> root, Map<String, Integer> chosen, String p, int v) {
        for (Dep d : root) if (d.pkg().equals(p) && !d.allows(v)) return false;
        for (var c : chosen.entrySet())
            for (Dep d : depsOf(c.getKey(), c.getValue())) if (d.pkg().equals(p) && !d.allows(v)) return false;
        for (Dep d : depsOf(p, v)) {
            Integer w = chosen.get(d.pkg());
            if (w != null && !d.allows(w)) return false;
        }
        return true;
    }

    /** Is this a valid solution? Every dependency of the root and of every chosen version holds. */
    boolean valid(List<Dep> root, Map<String, Integer> sol) {
        List<Dep> all = new ArrayList<>(root);
        sol.forEach((p, v) -> all.addAll(depsOf(p, v)));
        for (Dep d : all) { Integer w = sol.get(d.pkg()); if (w == null || !d.allows(w)) return false; }
        return true;
    }

    /** Brute force: try "absent or one of its versions" for every package. */
    boolean bruteHasSolution(List<Dep> root) {
        List<String> pk = new ArrayList<>(versions.keySet());
        return brute(root, pk, 0, new HashMap<>());
    }
    private boolean brute(List<Dep> root, List<String> pk, int i, Map<String, Integer> sol) {
        if (i == pk.size()) return valid(root, sol);
        if (brute(root, pk, i + 1, sol)) return true;
        for (int v : versions.get(pk.get(i))) {
            sol.put(pk.get(i), v);
            if (brute(root, pk, i + 1, sol)) { sol.remove(pk.get(i)); return true; }
            sol.remove(pk.get(i));
        }
        return false;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        // The page's example: app 2 needs json >= 2 and http; every http needs json 1. Only app 1 works.
        VersionSolver s = new VersionSolver();
        s.add("app", 2, new Dep("json", 2, 9), new Dep("http", 1, 9), new Dep("log", 1, 9));
        s.add("app", 1, new Dep("json", 1, 1));
        s.add("log", 1);
        s.add("http", 2, new Dep("json", 1, 1));
        s.add("http", 1, new Dep("json", 1, 1));
        s.add("json", 2); s.add("json", 1);
        assert s.solve(List.of(new Dep("app", 1, 9))).equals(Map.of("app", 1, "json", 1));

        // No solution: both app versions need json >= 2, cli needs json 1.
        VersionSolver f = new VersionSolver();
        f.add("app", 2, new Dep("json", 2, 9)); f.add("app", 1, new Dep("json", 2, 9));
        f.add("cli", 1, new Dep("json", 1, 1)); f.add("json", 2); f.add("json", 1);
        List<Dep> froot = List.of(new Dep("app", 1, 9), new Dep("cli", 1, 9));
        assert f.solve(froot) == null && !f.bruteHasSolution(froot);

        // Random small registries: the solver agrees with brute force, and its answers are valid.
        Random rnd = new Random(49);
        String[] names = {"a", "b", "c", "d", "e"};
        int sat = 0;
        for (int trial = 0; trial < 3000; trial++) {
            VersionSolver r = new VersionSolver();
            int n = 2 + rnd.nextInt(4);
            for (int i = 0; i < n; i++)
                for (int v = 1, k = 1 + rnd.nextInt(3); v <= k; v++) {
                    List<Dep> ds = new ArrayList<>();
                    for (int j = 0; j < n; j++) if (j != i && rnd.nextInt(10) < 3) ds.add(randomDep(rnd, names[j]));
                    r.add(names[i], v, ds.toArray(new Dep[0]));
                }
            List<Dep> root = new ArrayList<>();
            for (int j = 0; j < n; j++) if (rnd.nextInt(10) < 6) root.add(randomDep(rnd, names[j]));
            Map<String, Integer> sol = r.solve(root);
            assert (sol != null) == r.bruteHasSolution(root) : "trial " + trial;
            if (sol != null) { assert r.valid(root, sol); sat++; }
        }
        System.out.println("VersionSolver: OK (examples and 3000 random registries agree with brute force, " + sat + " solvable)");
    }

    static Dep randomDep(Random rnd, String p) {
        int lo = 1 + rnd.nextInt(3), hi = lo + rnd.nextInt(3);
        return rnd.nextInt(4) == 0 ? new Dep(p, 1, 9) : new Dep(p, lo, Math.min(hi, 3));
    }
}
