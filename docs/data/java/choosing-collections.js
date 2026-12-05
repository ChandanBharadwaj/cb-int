IA.register({
  track: 'java',
  slug: 'choosing-collections',
  title: 'Choosing collections',
  tagline: 'Pick a collection by the <b>operations you will run most</b>, not by habit.<ul><li>ArrayList for lists.</li><li>ArrayDeque for stacks and queues.</li><li>HashMap for lookup by key.</li><li>TreeMap for “nearest key” and ranges.</li><li>EnumMap/EnumSet for enum keys.</li><li>LinkedList almost never.</li></ul>',
  tldr: {
    problem: 'The wrong collection still works, so nobody notices. Then it shows up as one of these:<ul><li>A loop becomes O(n²) because it calls <code>get(i)</code> on a LinkedList.</li><li>A queue allocates a node object per element.</li><li>A “sorted” report depends on HashMap order.</li></ul>',
    model: 'Each collection is built on one data structure, and the structure decides what is cheap.<ul><li><b>Array</b>: ArrayList, ArrayDeque, PriorityQueue.</li><li><b>Linked nodes</b>: LinkedList.</li><li><b>Hash table</b>: HashMap/HashSet.</li><li><b>Red-black tree</b>: TreeMap/TreeSet.</li><li><b>Array or bits indexed by enum position</b>: EnumMap/EnumSet.</li></ul>',
    hook: '“When would you use LinkedList over ArrayList?” Almost never. An array keeps its elements side by side in memory, so it is faster to walk and smaller. LinkedList’s O(1) insert first needs an O(n) walk to reach the spot. For queue work, use ArrayDeque.',
    facts: [
      { v: '1.5×', l: 'how much ArrayList grows when full: the new length is <code>old + old/2</code>. A no-argument <code>new ArrayList&lt;&gt;()</code> creates its 10-slot array on the first add' },
      { v: '24 B', l: 'bytes per LinkedList node (header + item + next + prev, with compressed pointers), on top of the element itself. ArrayList pays ~4 bytes per slot' },
      { v: '64', l: 'enum constants fit an EnumSet in one <code>long</code> (RegularEnumSet). Larger enums use a <code>long[]</code> (JumboEnumSet)' }
    ]
  },
  intro: {
    what: 'Java ships many ready-made containers: lists, sets, maps and queues. Each is built differently inside, so each is fast at different things. To choose, ask which operation you will run most:<ul><li><b>Read by position</b>?</li><li><b>Look up by key</b>?</li><li><b>Add and remove at the ends</b>?</li><li><b>Keep elements sorted</b>?</li></ul>',
    analogy: { icon: '🧰', title: 'Containers in a kitchen', text: 'A spice rack (an array) lets you grab jar #7 at once. But a new jar at the front means sliding all the others along. A chain of paper clips (a linked list) is easy to splice. But finding clip #500 means counting from one end. Labeled drawers (a hash map) find “cumin” at once, in no particular order. An alphabetized shelf (a tree map) also tells you what comes right before and after “cumin”.' },
    steps: [
      { t: 'Program to the interface', d: 'Declare variables as <code>List</code>, <code>Map</code> or <code>Deque</code>. Name the concrete class in one place only, where you create it.', code: 'List<Order> orders = new ArrayList<>();\nDeque<Task> work = new ArrayDeque<>();\nMap<String, User> byId = new HashMap<>();' },
      { t: 'Ask what you do most', d: '<ul><li>Access by index → ArrayList.</li><li>Work at the ends only → ArrayDeque.</li><li>Look up by key → HashMap.</li><li>Sorted keys, or “first key after X” → TreeMap.</li><li>Always take the highest priority next → PriorityQueue.</li></ul>' },
      { t: 'Ask about order', d: '<ul><li>HashMap: no defined order.</li><li>LinkedHashMap: insertion order.</li><li>TreeMap: sorted order.</li><li>EnumMap: the order the enum declares its constants.</li></ul>' },
      { t: 'Prefer immutable results', d: 'Return <code>List.of</code>, <code>List.copyOf</code> or <code>stream.toList()</code> from methods. Callers then can’t change your data.' }
    ],
    terms: [
      ['O(1), O(log n), O(n)', 'Big-O notation: how the cost grows with the number of elements n. Constant; logarithmic (doubling n adds one step); linear.'],
      ['amortized', 'Usually cheap and occasionally costly (when the array grows), so cheap on average.'],
      ['Deque', 'A double-ended queue: add and remove at both ends. Also the modern way to build a stack.'],
      ['NavigableMap', 'A sorted map with “nearest key” methods: <code>floorKey</code>, <code>ceilingKey</code>, <code>headMap</code>, <code>tailMap</code> and more.'],
      ['view', 'A collection that looks into another one, such as <code>subMap</code>, <code>keySet</code> or <code>subList</code>. A change through either one shows in both.']
    ]
  },
  visual: {
    title: 'What one call really costs inside each structure',
    caption: 'Pick an operation and press Play. Highlighted cells show the memory each structure touches. The stats line keeps score. Then use the table below to compare all operations at once.'
  },
  extras: [
    { id: 'choosing-collections-bigo', title: 'Big-O and memory at a glance', label: 'Big-O table', caption: 'Click an operation to highlight its column. Memory figures are rough. They assume 64-bit HotSpot (the standard JVM) with compressed pointers (4-byte references).' }
  ],
  gotchas: [
    { trap: '<code>list.get(i)</code> in a loop over a LinkedList', code: `for (int i = 0; i < list.size(); i++)
    process(list.get(i));          // O(n²) on LinkedList`, why: 'Each <code>get(i)</code> walks node by node from the nearer end. For 10,000 elements the loop makes about 25 million hops. Most of them are slow reads from main memory, because the nodes are scattered.', fix: 'Loop with for-each or an <code>Iterator</code>. Better, use ArrayList. Code that accepts any <code>List</code> can check <code>instanceof RandomAccess</code> to see whether <code>get(i)</code> is cheap.' },
    { trap: '<code>remove(int)</code> vs <code>remove(Object)</code> on a List&lt;Integer&gt;', code: `List<Integer> ids = new ArrayList<>(List.of(5, 7, 9));
ids.remove(1);                   // removes index 1 (the 7)
ids.remove(Integer.valueOf(9));  // removes the value 9`, why: 'With an <code>int</code> argument, the compiler picks <code>remove(int index)</code>, because that overload needs no boxing.', fix: 'Pass <code>Integer.valueOf(x)</code> to remove a value. Or write <code>removeIf(v -&gt; v == x)</code> to make the intent clear.' },
    { trap: '<code>Arrays.asList</code> is fixed-size, and <code>List.of</code> is immutable and rejects null', code: `List<String> a = Arrays.asList("x", "y");
a.set(0, "z");        // OK: writes through to the array
a.add("w");           // UnsupportedOperationException
List.of("x").contains(null);   // NullPointerException`, why: '<code>Arrays.asList</code> returns a view over the array, so it can’t change size. <code>List.of</code> lists throw <code>NullPointerException</code> when you create them with a null. They also throw it from <code>contains(null)</code>.', fix: 'Copy the list when it must grow: <code>new ArrayList&lt;&gt;(Arrays.asList(…))</code>. Don’t pass a possibly-null value to <code>contains</code> on an immutable list.' },
    { trap: 'A TreeSet comparator that disagrees with equals', code: `Set<String> tags = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
tags.add("Java"); tags.add("JAVA");   // size 1: "JAVA" was a duplicate`, why: 'TreeMap and TreeSet treat <code>compare(a, b) == 0</code> as “equal”, and never call <code>equals</code>. A comparator that checks only some fields drops different elements without any warning.', fix: 'Make the comparator agree with <code>equals</code>, or add a tie-breaker: <code>comparing(User::name).thenComparing(User::id)</code>.' },
    { trap: 'Using Stack or Vector', why: 'Both are legacy classes from Java 1.0. Every method takes a lock, even on one thread. <code>Stack</code> extends <code>Vector</code>, so callers can insert into the middle of your “stack”.', fix: 'Use <code>Deque&lt;T&gt; stack = new ArrayDeque&lt;&gt;()</code> with <code>push</code>, <code>pop</code> and <code>peek</code>. Note that ArrayDeque throws <code>NullPointerException</code> on null elements.' },
    { trap: 'PriorityQueue iteration isn’t sorted', code: `PriorityQueue<Integer> pq = new PriorityQueue<>();
pq.add(3); pq.add(1); pq.add(2);
System.out.println(pq);   // [1, 3, 2]: heap order, not sorted order`, why: 'PriorityQueue is a binary heap: a tree stored in an array, where each parent is smaller than its children. It only promises that the head is the smallest. <code>toString</code>, for-each and streams walk the array in heap order.', fix: 'Take elements out with <code>poll()</code> to get sorted order. If you need sorted loops, use a <code>TreeSet</code> or <code>TreeMap</code>.' },
    { trap: '<code>subList</code> and <code>subMap</code> are views', why: 'Adding to or removing from the parent list invalidates a <code>subList</code>. Its next use throws <code>ConcurrentModificationException</code>. A small <code>subList</code> of a huge list also keeps the whole array in memory.', fix: 'Copy the view if it must outlive the parent: <code>List.copyOf(list.subList(0, 10))</code>. Use views on purpose, for example <code>list.subList(a, b).clear()</code> to delete a range.' }
  ],
  scenarios: [
    { title: 'Export job CPU-bound after “switching to LinkedList for faster inserts”',
      symptom: 'An export of 200k rows went from 2 s to several minutes. A flame graph (a chart of where CPU time goes) shows almost all time in <code>LinkedList.node(int)</code>.',
      diagnose: `// a profiler / JFR "hot methods" view:
// java.util.LinkedList.node(int)          91%
//   java.util.LinkedList.get(int)
//     com.acme.export.CsvWriter.writeRows`,
      cause: 'Someone changed the list type to speed up one insert at the front. The code still looped by index. Each <code>get(i)</code> became an O(n) walk, so the loop became O(n²).',
      fix: 'Go back to ArrayList and build it in order, or add at the end and reverse once. Loop with for-each, so any <code>List</code> type stays O(n).',
      fixCode: `List<Row> rows = new ArrayList<>(expected);
rows.addAll(fetchRows());
rows.add(0, header);          // one O(n) shift: fine
for (Row r : rows) writer.write(r);` },
    { title: 'Duplicate customers silently dropped from a sorted report',
      symptom: 'A report of customers sorted by name shows 9,870 rows, but the database has 10,000. No exceptions.',
      diagnose: `Set<Customer> sorted = new TreeSet<>(Comparator.comparing(Customer::name));
// two different customers named "Li Wei" → compare(...) == 0 → second add is ignored`,
      cause: 'The comparator looks only at names. TreeSet treats <code>compare == 0</code> as “same element”. So customers who share a name collapse into one entry.',
      fix: 'Add a unique tie-breaker such as the id, or sort a List instead of using a Set.',
      fixCode: `Comparator<Customer> byName = Comparator.comparing(Customer::name)
    .thenComparing(Customer::id);              // consistent with equals
List<Customer> report = customers.stream().sorted(byName).toList();` },
    { title: 'Scheduler picks the wrong “next run”',
      symptom: 'A home-grown job scheduler keeps a <code>HashMap&lt;Instant, Job&gt;</code>. On each tick it scans the map for the next job. With 50k jobs, each tick takes 30 ms and jobs fire late.',
      cause: 'Finding “the earliest key after now” in a hash map means scanning every entry. The data has a natural order, but the structure ignores it.',
      fix: 'Use a <code>TreeMap</code>, or a <code>ConcurrentSkipListMap</code> if threads share it. <code>ceilingEntry(now)</code> and <code>headMap(now, true)</code> then cost O(log n).',
      fixCode: `NavigableMap<Instant, List<Job>> due = new TreeMap<>();
NavigableMap<Instant, List<Job>> ready = due.headMap(Instant.now(), true);
ready.values().forEach(jobs -> jobs.forEach(this::run));
ready.clear();                                // removes them from 'due' too` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        List<Integer> l = new ArrayList<>(List.of(1, 2, 3));
        l.remove(1);
        l.remove(Integer.valueOf(1));
        System.out.println(l);
    }
}`, options: ['[3]', '[2, 3]', '[1, 3]', '[]'], answer: 0, run: true, expect: '[3]', explain: '<code>remove(1)</code> calls <code>remove(int index)</code> and removes the element at index 1 (the 2), leaving [1, 3]. <code>remove(Integer.valueOf(1))</code> removes the <i>value</i> 1, leaving <b>[3]</b>.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        List<String> l = Arrays.asList("a", "b");
        l.set(0, "z");
        try { l.add("c"); } catch (UnsupportedOperationException e) { System.out.print("UOE "); }
        System.out.println(l);
    }
}`, options: ['[z, b, c]', 'UOE [a, b]', 'UOE [z, b]', 'UOE on set, then [a, b]'], answer: 2, run: true, expect: 'UOE [z, b]', explain: '<code>Arrays.asList</code> returns a fixed-size view over the array. <code>set</code> is allowed, because it writes into the array. <code>add</code> would change the size, so it throws <code>UnsupportedOperationException</code> (UOE). Result: <b>UOE [z, b]</b>.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        TreeMap<Integer, String> t = new TreeMap<>(Map.of(10, "a", 20, "b", 30, "c"));
        System.out.println(t.floorKey(25) + " " + t.ceilingKey(25) + " "
            + t.headMap(20) + " " + t.tailMap(20, false));
    }
}`, options: ['20 30 {10=a} {30=c}', '20 30 {10=a, 20=b} {20=b, 30=c}', '10 30 {10=a} {30=c}', '20 30 {10=a} {20=b, 30=c}'], answer: 0, run: true, expect: '20 30 {10=a} {30=c}', explain: '<code>floorKey</code> is the largest key ≤ 25, so 20. <code>ceilingKey</code> is the smallest key ≥ 25, so 30. <code>headMap(20)</code> excludes 20 by default. <code>tailMap(20, false)</code> excludes it because you asked. Result: <b>20 30 {10=a} {30=c}</b>. The one-argument <code>tailMap(k)</code> would include k.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        Set<String> s = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        s.add("Java"); s.add("JAVA"); s.add("kotlin");
        System.out.println(s.size() + " " + s.contains("java") + " " + s);
    }
}`, options: ['3 false [JAVA, Java, kotlin]', '2 true [Java, kotlin]', '2 true [JAVA, kotlin]', '3 true [Java, JAVA, kotlin]'], answer: 1, run: true, expect: '2 true [Java, kotlin]', explain: 'The comparator says "Java" and "JAVA" are equal. So the set ignores the second add and keeps the <b>first</b> spelling. <code>contains("java")</code> also uses the comparator, so it returns true. Result: <b>2 true [Java, kotlin]</b>.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        Deque<Integer> d = new ArrayDeque<>();
        d.push(1); d.push(2); d.offer(3); d.addFirst(4);
        System.out.println(d + " " + d.pop() + " " + d.pollLast());
    }
}`, options: ['[1, 2, 3, 4] 1 4', '[4, 2, 1, 3] 4 3', '[4, 2, 1, 3] 3 4', '[2, 1, 3, 4] 2 4'], answer: 1, run: true, expect: '[4, 2, 1, 3] 4 3', explain: '<code>push</code> means <code>addFirst</code>, and <code>offer</code> means <code>addLast</code>. The deque builds up as [1] → [2, 1] → [2, 1, 3] → [4, 2, 1, 3]. Java builds the string left to right. So <code>toString</code> runs before <code>pop()</code> takes 4 from the front, and before <code>pollLast()</code> takes 3. Result: <b>[4, 2, 1, 3] 4 3</b>.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.util.*;

public class Main {
    enum Day { MON, TUE, WED }

    public static void main(String[] a) {
        Map<Day, Integer> m = new EnumMap<>(Day.class);
        m.put(Day.WED, 3);
        m.put(Day.MON, 1);
        System.out.println(m + " " + EnumSet.complementOf(EnumSet.of(Day.TUE)));
    }
}`, options: ['{WED=3, MON=1} [MON, WED]', '{MON=1, WED=3} [MON, WED]', '{MON=1, WED=3} [WED, MON]', 'Order varies between runs'], answer: 1, run: true, expect: '{MON=1, WED=3} [MON, WED]', explain: 'EnumMap and EnumSet always iterate in <b>declaration order</b>, whatever the insertion order. <code>complementOf</code> flips the bits, giving every constant except TUE.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        List<String> mutable = new ArrayList<>(List.of("x"));
        List<String> immutable = List.of("x");
        System.out.print(mutable.contains(null) + " ");
        try {
            System.out.println(immutable.contains(null));
        } catch (NullPointerException e) {
            System.out.println("NPE");
        }
    }
}`, options: ['false false', 'false NPE', 'NPE NPE', 'true NPE'], answer: 1, run: true, expect: 'false NPE', explain: 'ArrayList allows nulls and answers false. <code>List.of</code> lists reject nulls everywhere. Even <code>contains(null)</code> and <code>indexOf(null)</code> throw <code>NullPointerException</code> (<b>NPE</b>). So <code>contains(maybeNull)</code> crashes when the list came from <code>List.of</code> and the argument is null.' },
    { kind: 'concept', q: 'You need a first-in, first-out (FIFO) work queue on one thread, at 1M items per second. Which is the best default?', options: ['LinkedList', 'ArrayDeque', 'ArrayList with remove(0)', 'PriorityQueue'], answer: 1, explain: '<b>ArrayDeque</b> costs O(1) at both ends, using an array that wraps around (a <i>ring buffer</i>). It allocates no object per element, and its memory sits together.<ul><li>LinkedList allocates a node per element, which means more garbage.</li><li><code>ArrayList.remove(0)</code> shifts every element: O(n).</li><li>PriorityQueue orders by priority, not by arrival.</li></ul>Across threads, use a <a href="concurrent-collections.html">BlockingQueue</a>.' }
  ],
  interview: [
    { q: 'ArrayList vs LinkedList: when would you choose each?', a: '<p>ArrayList for nearly everything:</p><ul><li>index access is O(1);</li><li>appends are O(1) amortized;</li><li>memory is compact, and loops are fast.</li></ul><p>LinkedList only wins for inserts or removes in the middle <i>through an iterator you already hold</i>. Even then, ArrayList’s block copy is often faster at normal sizes. For queue or stack work, ArrayDeque beats both.</p>', fu: 'Why is looping over ArrayList faster, when both are O(n)? (Its references sit side by side, so the CPU prefetches them into cache. LinkedList follows pointers to nodes spread across the heap.)', lvl: 'core' },
    { q: 'How does ArrayList grow?', a: '<p>When the array is full, ArrayList allocates a new one of length <code>old + (old &gt;&gt; 1)</code>, which is 1.5×. It copies the elements with <code>Arrays.copyOf</code>. A no-argument ArrayList starts with a shared empty array and creates 10 slots on the first add. It never shrinks unless you call <code>trimToSize()</code>. Pass an initial capacity when you know the size.</p>', lvl: 'core' },
    { q: 'Why is ArrayDeque preferred over Stack and LinkedList?', a: '<p>ArrayDeque is a growable ring buffer. <code>push</code>, <code>pop</code>, <code>offer</code> and <code>poll</code> cost O(1) at both ends, allocate no extra objects, and keep memory together.</p><ul><li><code>Stack</code> locks on every call and extends <code>Vector</code>, which allows access by index.</li><li>LinkedList allocates a 24-byte node per element.</li></ul><p>One catch: ArrayDeque rejects nulls, because <code>poll</code> and <code>peek</code> return <code>null</code> to mean “empty”.</p>', lvl: 'core' },
    { q: 'What does NavigableMap give you over SortedMap?', a: '<ul><li>Nearest-key lookups: <code>floorKey</code>, <code>ceilingKey</code>, <code>lowerKey</code>, <code>higherKey</code>.</li><li>Range views where you choose whether each end is included: <code>subMap(a, true, b, false)</code>, <code>headMap(k, inclusive)</code>.</li><li><code>descendingMap()</code>, plus <code>pollFirstEntry</code> and <code>pollLastEntry</code>.</li></ul><p>TreeMap and ConcurrentSkipListMap implement it. All these operations are O(log n).</p>', lvl: 'core' },
    { q: 'Why use EnumMap and EnumSet?', a: '<p>They use each enum constant’s position (its <i>ordinal</i>) as an array index. EnumMap is a plain array of values. EnumSet is a set of bits: one <code>long</code> for up to 64 constants. There is no hashing and no per-entry object, and loops follow declaration order. They beat HashMap/HashSet for enum keys. EnumSet is also a type-safe replacement for <code>int</code> bit flags.</p>', lvl: 'core' },
    { q: 'Give the big-O of contains for List, HashSet and TreeSet.', a: '<ul><li><b>ArrayList / LinkedList</b>: O(n), a scan calling <code>equals</code>.</li><li><b>HashSet</b>: O(1) on average (hash → bucket → equals).</li><li><b>TreeSet</b>: O(log n), using <code>compareTo</code> or the comparator.</li></ul><p>Calling <code>contains</code> on a list inside a loop over another collection? Copy the searched list into a HashSet first. O(n·m) becomes O(n + m).</p>', lvl: 'core' },
    { q: 'What is the difference between Collections.unmodifiableList, List.copyOf and List.of?', a: '<ul><li><code>unmodifiableList</code> is a read-only <b>view</b>. Changes to the underlying list still show through.</li><li><code>List.copyOf</code> and <code>List.of</code> create lists that can never change, and they reject nulls. <code>copyOf</code> returns its argument unchanged if it already is such a list.</li><li><code>stream.toList()</code> (Java 16+) also returns an unmodifiable list, but it allows nulls.</li></ul>', lvl: 'deep' },
    { q: 'What is SequencedCollection (Java 21)?', a: '<p>Java 21 added interfaces for collections with a defined order: <code>SequencedCollection</code>, <code>SequencedSet</code> and <code>SequencedMap</code>. They provide <code>getFirst</code>, <code>getLast</code>, <code>addFirst</code>, <code>addLast</code>, <code>removeFirst</code>, <code>removeLast</code> and a <code>reversed()</code> view. List, Deque, LinkedHashSet, SortedSet, LinkedHashMap and SortedMap all implement them. So <code>list.getLast()</code> replaces <code>list.get(list.size() - 1)</code>.</p>', fu: 'What happens on unmodifiable lists? (<code>addFirst</code> and the other mutators throw <code>UnsupportedOperationException</code>.)', lvl: 'deep' },
    { q: 'When would you pick PriorityQueue, and what are its costs?', a: '<p>Pick it for “always take the smallest (or largest) next”: schedulers, top-k queries, Dijkstra’s shortest-path algorithm. It is a binary heap stored in an array.</p><ul><li><code>offer</code> and <code>poll</code>: O(log n). <code>peek</code>: O(1).</li><li><code>remove(Object)</code> and <code>contains</code>: O(n).</li><li>Iteration is not in sorted order.</li></ul><p>For the top k of a big stream, keep a heap of size k ordered so the weakest element is at the head.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Defaults that are rarely wrong', lang: 'java', code: `List<Order> orders = new ArrayList<>(expectedSize);           // index access, append
Deque<Node> stack = new ArrayDeque<>();                      // push / pop / peek
Queue<Task> fifo = new ArrayDeque<>();                       // offer / poll
Map<String, User> byId = HashMap.newHashMap(expectedSize);   // Java 19+
Map<String, Integer> ordered = new LinkedHashMap<>();        // insertion order
NavigableMap<Instant, Slot> calendar = new TreeMap<>();      // ranges, floor/ceiling
Set<Permission> perms = EnumSet.of(Permission.READ, Permission.WRITE);
Map<Status, Long> counts = new EnumMap<>(Status.class);`, note: 'Return copies that can’t change from public methods (<code>List.copyOf</code>, <code>stream.toList()</code>). Then callers can’t change your state.' },
    { title: 'Top-k with a bounded heap', lang: 'java', code: `static List<Product> topK(Iterable<Product> all, int k) {
    // min-heap of size k: the head is the weakest of the current top k
    PriorityQueue<Product> heap = new PriorityQueue<>(k, Comparator.comparingLong(Product::sales));
    for (Product p : all) {
        heap.offer(p);
        if (heap.size() > k) heap.poll();       // drop the weakest
    }
    List<Product> out = new ArrayList<>(heap);
    out.sort(Comparator.comparingLong(Product::sales).reversed());
    return out;                                  // O(n log k) time, O(k) memory
}` },
    { title: 'EnumMap in a Spring service', lang: 'java', code: `@Service
class OrderStats {
    private final OrderRepository repo;
    OrderStats(OrderRepository repo) { this.repo = repo; }

    Map<OrderStatus, Long> countsByStatus() {
        Map<OrderStatus, Long> out = new EnumMap<>(OrderStatus.class);
        for (OrderStatus s : OrderStatus.values()) out.put(s, 0L);   // stable, complete keys
        repo.countGroupedByStatus().forEach(r -> out.put(r.status(), r.count()));
        return out;     // JSON serialises in enum declaration order
    }
}` }
  ]
});
