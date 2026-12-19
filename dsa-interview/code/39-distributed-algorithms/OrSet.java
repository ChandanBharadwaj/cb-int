import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

/**
 * An observed-remove set (OR-set) CRDT. Every add gets a unique tag; a remove deletes only
 * the tags this replica has seen. After a merge, an element is present if any of its tags
 * survives, so a concurrent add and remove of the same element ends with the element present.
 */
public class OrSet<E> {
    private final String replica;
    private long counter;
    private final Map<E, Set<String>> adds = new HashMap<>();   // element -> tags of its adds
    private final Set<String> removed = new HashSet<>();          // tags deleted by some remove

    public OrSet(String replicaId) { this.replica = replicaId; }

    public void add(E e) {
        adds.computeIfAbsent(e, x -> new HashSet<>()).add(replica + ":" + (++counter));
    }

    /** Removes the element as this replica sees it now: only the tags it has observed. */
    public void remove(E e) {
        Set<String> tags = adds.get(e);
        if (tags != null) removed.addAll(tags);
    }

    public boolean contains(E e) {
        Set<String> tags = adds.get(e);
        if (tags == null) return false;
        for (String t : tags) if (!removed.contains(t)) return true;
        return false;
    }

    public Set<E> elements() {
        Set<E> out = new HashSet<>();
        for (E e : adds.keySet()) if (contains(e)) out.add(e);
        return out;
    }

    /** Union of the adds and union of the removed tags: commutative, associative, idempotent. */
    public void merge(OrSet<E> other) {
        other.adds.forEach((e, tags) -> adds.computeIfAbsent(e, x -> new HashSet<>()).addAll(tags));
        removed.addAll(other.removed);
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        OrSet<String> a = new OrSet<>("A"), b = new OrSet<>("B");
        a.add("milk");
        b.merge(a);
        assert b.contains("milk");

        // Concurrently: A removes milk, B adds milk again (a new tag A has never seen).
        a.remove("milk");
        b.add("milk");
        assert !a.contains("milk") && b.contains("milk");
        a.merge(b); b.merge(a);
        assert a.contains("milk") && b.contains("milk") : "add wins over a concurrent remove";

        // A remove that has seen every tag does delete the element everywhere.
        a.remove("milk");
        b.merge(a);
        assert !a.contains("milk") && !b.contains("milk");

        // Merge order and repetition do not matter.
        OrSet<String> c = new OrSet<>("C");
        c.add("eggs"); c.add("tea"); c.remove("tea");
        OrSet<String> x = new OrSet<>("X"), y = new OrSet<>("Y");
        x.merge(a); x.merge(c); x.merge(c);
        y.merge(c); y.merge(a);
        assert x.elements().equals(y.elements()) && x.elements().equals(Set.of("eggs")) : new TreeSet<>(x.elements()).toString();
        System.out.println("OrSet: all checks passed");
    }
}
