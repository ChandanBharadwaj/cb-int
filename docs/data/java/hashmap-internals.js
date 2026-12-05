IA.register({
  track: 'java',
  slug: 'hashmap-internals',
  title: 'HashMap internals',
  tagline: 'A <code>HashMap</code> is an <b>array of slots</b> called <i>buckets</i>. The key’s hash picks the bucket. <code>equals</code> picks the entry inside it. When the map grows, about half the entries move to a new bucket. That array explains the odd behaviors: changing loop order, lost keys, trees in buckets, and <code>ConcurrentModificationException</code> (CME).',
  tldr: {
    problem: 'HashMap bugs rarely crash. Instead:<ul><li><code>get</code> returns <code>null</code> for a key you put a moment ago.</li><li>The loop order changes after a deploy.</li><li>One overfull bucket burns the processor (CPU).</li><li>A single thread gets a CME.</li></ul>',
    model: '<code>index = (n − 1) &amp; (h ^ (h &gt;&gt;&gt; 16))</code> picks one of <i>n</i> buckets, and n is always a power of two. Entries in the same bucket form a linked list. A list longer than 8 becomes a red-black tree. When <code>size &gt; 0.75 × n</code>, the table doubles. Each entry then stays at index <i>i</i> or moves to <i>i + oldN</i>.',
    hook: '“What happens if you change a key after putting it in the map?” The entry stays in the bucket chosen by its <i>old</i> hash. <code>get</code> computes the new hash, looks in the wrong bucket and returns <code>null</code>. <code>size()</code> still counts the entry.',
    facts: [
      { v: '16 × 0.75', l: 'default capacity and load factor. The 13th entry triggers the first resize. HashMap creates the array on the first <code>put</code>, not in the constructor' },
      { v: '8 / 64 / 6', l: 'a bucket becomes a red-black tree when it grows past 8 entries, but only if the table has ≥ 64 buckets. Below 64, HashMap resizes instead. A tree turns back into a list at ≤ 6 entries' },
      { v: 'Java 8', l: 'added trees for long buckets and started adding new entries at the end of a list. Java 7 added them at the front. Two threads resizing at once could then link a list into a loop, and any thread reading it spun forever' }
    ]
  },
  intro: {
    what: 'A <b>map</b> stores <i>key → value</i> pairs, like “user id → user”. <code>HashMap</code> finds a key without scanning every entry. It turns the key into a number, its <b>hash code</b>. That number picks one slot in an internal array, and the pair goes there. A lookup computes the same number and checks that slot.',
    analogy: { icon: '📮', title: 'Pigeonholes in a mail room', text: 'A mail room has 16 pigeonholes. The clerk files each letter by a quick rule, say the last digit of a code on the surname. Finding a letter then means checking one hole, not the whole room. Two surnames can share a hole, so the clerk reads each name in it. When the holes get too full, the clerk builds a wall twice as big and re-sorts. Rename a filed letter, and the clerk checks the wrong hole: “no such letter”.' },
    steps: [
      { t: 'The key becomes a number', d: 'Every object has a <code>hashCode()</code> method. An <code>Integer</code> returns its value. A <code>String</code> computes it from its characters.', code: '"cat".hashCode()   // 98262\nInteger.valueOf(42).hashCode()   // 42' },
      { t: 'The number picks a bucket', d: 'HashMap mixes the high bits into the low bits, then keeps only the low bits it needs. With 16 buckets, it keeps the last 4 bits.', code: 'int h = key.hashCode();\nint index = (h ^ (h >>> 16)) & (16 - 1);' },
      { t: 'Collisions are normal', d: 'Two different keys can land in the same bucket. HashMap keeps a short list there and calls <code>equals()</code> to find the right entry. That is why <code>equals</code> and <code>hashCode</code> must agree: equal objects must return equal hash codes.' },
      { t: 'It grows by doubling', d: 'When the map is 75% full, HashMap doubles the array and spreads the entries out again. Buckets stay short, so a lookup costs O(1) on average (constant time at any size).' }
    ],
    terms: [
      ['bucket / bin', 'One slot of the internal array. It holds zero, one or several entries.'],
      ['collision', 'Two different keys in the same bucket. Normal: HashMap handles it with a list or a tree.'],
      ['load factor', 'How full the map may get (entries ÷ buckets) before it doubles. Default 0.75.'],
      ['capacity', 'The number of buckets. Always a power of two in HashMap.'],
      ['treeify', 'Turning a long bucket list into a red-black tree (a self-balancing sorted tree). A crowded bucket then costs O(log n) per lookup, not O(n).'],
      ['modCount', 'A counter HashMap increments on every structural change: adding or removing an entry.'],
      ['fail-fast iterator', 'An iterator that throws <code>ConcurrentModificationException</code> when it sees <code>modCount</code> changed by something other than the iterator itself.']
    ]
  },
  visual: {
    title: 'Watch keys land, collide, resize and treeify',
    caption: 'Pick a scenario and press Play (or Step). <ul><li><b>put & resize</b> shows the index math and how a resize splits each bucket into a “lo” and a “hi” list.</li><li><b>collisions → tree</b> uses a <code>hashCode()</code> that always returns 7.</li><li>The two loop scenarios show why <code>map.remove</code> inside a for-each loop throws, and <code>iterator.remove()</code> doesn’t.</li></ul>'
  },
  gotchas: [
    { trap: 'Changing a key after it is in the map', code: `List<Integer> key = new ArrayList<>(List.of(1, 2));
map.put(key, "v");
key.add(3);
map.get(key);          // null: wrong bucket
map.containsKey(key);  // false, yet map.size() == 1`, why: 'Each entry stores the hash computed at <code>put</code> time and stays in that bucket. The changed key has a new hash, so <code>get</code> searches a different bucket. Even in the same bucket, the stored hash no longer matches.', fix: 'Use keys that can’t change:<ul><li><code>String</code> and boxed primitives such as <code>Integer</code>.</li><li><code>record</code>s whose fields can’t change.</li><li>Lists copied with <code>List.copyOf</code>.</li></ul>Never use Jakarta Persistence (JPA) entities as keys when their hash uses a database-generated id. The id is set on save, so the hash changes.' },
    { trap: 'Overriding equals but not hashCode', code: `class Sku { String code;
  @Override public boolean equals(Object o) { … }   // no hashCode()
}
set.add(new Sku("A1")); set.add(new Sku("A1"));   // size 2`, why: 'The default <code>hashCode</code> is tied to the object’s identity, not its fields. Two equal objects usually get different hashes and land in different buckets. So <code>equals</code> never runs.', fix: 'Always override both methods, or use a <code>record</code>, which generates both. See <a href="equals-hashcode.html">equals & hashCode</a>.' },
    { trap: 'Relying on HashMap iteration order', why: 'The loop order depends on hash values and capacity. It changes after a resize, with a different starting capacity, or when a new Java Development Kit (JDK) changes a <code>hashCode</code>. <code>Map.of</code> and <code>Set.of</code> go further: their order changes <b>on every start of the Java Virtual Machine (JVM)</b>.', fix: 'If order matters, pick a type that promises it:<ul><li><code>LinkedHashMap</code>: insertion or access order.</li><li><code>TreeMap</code>: sorted order.</li></ul>In tests, compare maps with <code>equals</code>, not with <code>toString()</code>.' },
    { trap: '<code>new HashMap&lt;&gt;(n)</code> sets a capacity, not an expected size', code: `new HashMap<>(1000)        // 1024 buckets, threshold 768 → resizes at entry 769
HashMap.newHashMap(1000)   // Java 19+: sized so 1000 entries fit without resizing`, why: 'HashMap rounds the number up to a power of two. That capacity times 0.75 is the resize point (the <i>threshold</i>).', fix: 'On Java 19+, use <code>HashMap.newHashMap(expected)</code>. The same exists as <code>LinkedHashMap.newLinkedHashMap</code> and <code>HashSet.newHashSet</code>. On older versions, pass <code>(int) (expected / 0.75f) + 1</code>.' },
    { trap: 'Removing inside a for-each loop', code: `for (String k : map.keySet())
    if (k.startsWith("tmp")) map.remove(k);   // CME, sometimes`, why: 'A for-each loop uses a hidden fail-fast iterator. <code>map.remove</code> increments <code>modCount</code>. The iterator’s next <code>next()</code> call sees the mismatch and throws CME. If you removed the last key, the loop ends before that check runs, so tests can pass.', fix: 'Remove through the collection or the iterator:<ul><li><code>map.keySet().removeIf(k -&gt; k.startsWith("tmp"))</code></li><li><code>map.entrySet().removeIf(…)</code></li><li>An explicit <code>Iterator</code> with <code>it.remove()</code>.</li></ul>' },
    { trap: 'Sharing a HashMap between threads', why: 'HashMap has no locking. When several threads call <code>put</code>, some entries are lost and <code>size()</code> returns wrong numbers. Two resizes at once can corrupt buckets. On Java 7 that could link a list into a loop, and a <code>get</code> then spun at 100% CPU forever. Java 8+ avoids the loop, but still loses entries.', fix: 'Use <a href="concurrent-collections.html">ConcurrentHashMap</a>. Or share a map that can’t change (<code>Map.copyOf</code>), and replace the whole reference when the data changes.' },
    { trap: 'A weak hashCode makes one bucket do all the work', why: 'Many keys can share one hash. That happens with a constant <code>hashCode</code>, or one built from a field with few distinct values. All those keys pile into one bucket. Treeifying limits each lookup to O(log n), but only if the keys implement <code>Comparable</code>. Otherwise a lookup may still scan the whole tree, O(n).', fix: 'Hash every field that <code>equals</code> compares (<code>Objects.hash</code>, or a record). If keys come from untrusted input, make them <code>Comparable</code>. <code>String</code> already is.' }
  ],
  scenarios: [
    { title: 'All request threads stuck at 100% CPU inside HashMap.get',
      symptom: 'An older service on Java 7 gets slower until every worker thread is busy. CPU is at 100%. The logs show no errors.',
      diagnose: `jstack <pid> | grep -A6 '"http-nio'
# "http-nio-8080-exec-17" RUNNABLE
#    at java.util.HashMap.get(HashMap.java:…)
#    at com.acme.pricing.RateCache.lookup(…)`,
      cause: 'Several threads wrote to a <code>static HashMap</code> used as a cache. Two threads resized it at the same time. Java 7’s resize reversed lists while copying, and the two resizes linked one list into a loop. Every <code>get</code> that reaches that bucket now loops forever.',
      fix: 'Switch to <code>ConcurrentHashMap</code>, or to the Caffeine library for a real cache. A newer JDK removes the endless loop but still loses updates. Changing the type is the real fix.',
      fixCode: `private static final Map<String, Rate> RATES = new ConcurrentHashMap<>();

Rate lookup(String key) {
    return RATES.computeIfAbsent(key, this::loadRate);   // atomic per key
}` },
    { title: 'Snapshot tests fail after a “no-op” refactor',
      symptom: 'A change replaced <code>new HashMap&lt;&gt;()</code> with <code>Map.of(…)</code> for some constants. Then the JSON snapshot tests and one partner integration broke. Locally, the tests pass on some runs and fail on others.',
      diagnose: `// same JVM: stable; across JVM runs: different
System.out.println(Map.of("a", 1, "b", 2, "c", 3));
// run 1: {c=3, b=2, a=1}   run 2: {a=1, c=3, b=2}   (example)`,
      cause: '<code>Map.of</code> collections pick a new iteration order on each JVM start, on purpose. That exposes code that depends on order. Here the JSON serializer wrote fields in map order, and the partner read them by position.',
      fix: 'Where order is part of a contract, make it explicit:<ul><li>a <code>LinkedHashMap</code> or a <code>TreeMap</code>;</li><li>or Jackson’s <code>ORDER_MAP_ENTRIES_BY_KEYS</code> feature.</li></ul>In tests, compare JSON by content, not as text. The code is for Spring Boot 3 (Jackson 2). Spring Boot 4 defaults to Jackson 3: use a <code>JsonMapperBuilderCustomizer</code>.',
      fixCode: `@Bean
Jackson2ObjectMapperBuilderCustomizer sortedMaps() {
    return b -> b.featuresToEnable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS);
}` },
    { title: 'A nightly reconciliation job became quadratic',
      symptom: 'A batch job dedupes ~200k order entities with a <code>HashSet</code>. It used to take seconds. Now it takes over an hour. A profiler shows most time in <code>HashMap.putVal</code> and <code>TreeNode.find</code>.',
      diagnose: `// entity equals/hashCode recently "fixed" for JPA:
@Override public int hashCode() { return getClass().hashCode(); }   // constant!`,
      cause: 'A constant <code>hashCode</code> is common advice for JPA entities. It works for small collections. Here it put all 200k entities in one bucket. The entities aren’t <code>Comparable</code>, so the tree can’t order them and falls back to scanning. Each insert costs O(n), so the whole job costs O(n²).',
      fix: 'Remove duplicates by a business key, not by the entity. Collect into a <code>Map&lt;String, Order&gt;</code> keyed by the order number, which never changes.',
      fixCode: `Map<String, Order> byNumber = orders.stream()
    .collect(Collectors.toMap(Order::getOrderNumber, o -> o, (a, b) -> a));` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print on JDK 21?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        Map<Integer, String> m = new HashMap<>();
        m.put(17, "a"); m.put(1, "b"); m.put(33, "c"); m.put(2, "d");
        System.out.println(m.keySet());
    }
}`, options: ['[1, 2, 17, 33]', '[17, 1, 33, 2]', '[33, 1, 17, 2]', 'Order is random on each run'], answer: 1, run: true, expect: '[17, 1, 33, 2]', explain: 'With 16 buckets, 17, 1 and 33 share the same low 4 bits (0001). So they share <b>bucket 1</b>, in insertion order, because Java 8+ adds at the end of the list. 2 goes to bucket 2. Iteration goes bucket by bucket: <b>[17, 1, 33, 2]</b>. Java 7 added at the front and would print [33, 1, 17, 2]. The order is deterministic, but Java does not promise it.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        Map<Integer, Integer> m = new HashMap<>();
        m.put(17, 0); m.put(2, 0);
        String before = m.keySet().toString();
        for (int i = 100; i < 111; i++) m.put(i, 0);   // 13 entries in total
        System.out.println(before + " " + m.keySet().iterator().next());
    }
}`, options: ['[17, 2] 17', '[17, 2] 2', '[2, 17] 2', '[17, 2] 100'], answer: 1, run: true, expect: '[17, 2] 2', explain: 'With 16 buckets, 17 goes to bucket 1 and 2 to bucket 2, so the keys print as <code>[17, 2]</code>. The 13th entry passes the threshold of 12, so the table doubles to 32. Now 17 sits in bucket 17. 2 stays in bucket 2, and 100–110 land in buckets 4–14. The first key is now <b>2</b>. A resize reordered keys you never touched.' },
    { kind: 'predict', q: 'What does this print?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        List<Integer> key = new ArrayList<>(List.of(1, 2));
        Map<List<Integer>, String> m = new HashMap<>();
        m.put(key, "v");
        key.add(3);
        System.out.println(m.get(key) + " " + m.get(List.of(1, 2)) + " " + m.size());
    }
}`, options: ['v v 1', 'v null 1', 'null v 1', 'null null 1'], answer: 3, run: true, expect: 'null null 1', explain: '<code>get(key)</code> hashes [1, 2, 3], which picks another bucket, so it returns <code>null</code>. <code>get(List.of(1, 2))</code> finds the right bucket, and the stored hash matches. But <code>equals</code> compares it with the <i>changed</i> key [1, 2, 3], so it also returns <code>null</code>. The entry is still in the map (size 1), but no lookup can reach it.' },
    { kind: 'predict', q: 'Single thread. What does this print?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        Map<Integer, String> m = new HashMap<>();
        for (int i = 0; i < 4; i++) m.put(i, "v" + i);
        try {
            for (Integer k : m.keySet()) if (k == 3) m.remove(k);
            System.out.println("ok " + m.size());
        } catch (ConcurrentModificationException e) {
            System.out.println("CME");
        }
    }
}`, options: ['CME', 'ok 3', 'ok 4', 'It depends on timing'], answer: 1, run: true, expect: 'ok 3', explain: 'Keys come out as 0, 1, 2, 3. When <code>next()</code> returns 3, the iterator’s <code>next</code> pointer is already <code>null</code>. After the remove, <code>hasNext()</code> checks only that pointer and returns false. The <code>modCount</code> check inside <code>next()</code> never runs, so it prints <b>ok 3</b>. With <code>k == 1</code> the loop throws CME. The check is best-effort.' },
    { kind: 'concept', q: 'A HashMap has the default capacity (16). Nine keys with the same <code>hashCode()</code> go in. What happens on the 9th put?', options: ['The bucket becomes a red-black tree', 'The table resizes to 32; the bucket stays a list', 'An exception: too many collisions', 'Nothing special; the list grows by one'], answer: 1, explain: 'The 9th entry pushes the list past 8, so <code>treeifyBin</code> runs. It first checks <code>MIN_TREEIFY_CAPACITY</code> (64). The table has fewer buckets, so HashMap <b>resizes</b> instead. Keys with identical hashes stay together, so the 10th put resizes again (32 → 64). Only the 11th put treeifies the bucket.' },
    { kind: 'concept', q: 'You will store exactly 1,000 entries. How many resizes does <code>new HashMap&lt;&gt;(1000)</code> do?', options: ['0', '1', '6', '7'], answer: 1, explain: 'The capacity rounds up to 1024. The threshold is 1024 × 0.75 = 768. So entry 769 doubles the table to 2048: <b>one</b> resize. A default map (16 buckets) would double 7 times to reach 2048. <code>HashMap.newHashMap(1000)</code> (Java 19+) does the division by 0.75 for you.' },
    { kind: 'concept', q: 'Why does HashMap compute <code>h ^ (h &gt;&gt;&gt; 16)</code> before masking?', options: ['To make hashes non-negative', 'So high bits influence the bucket, because the mask keeps only low bits', 'To randomize iteration order', 'For cryptographic strength against hash-flooding attacks'], answer: 1, explain: 'With n buckets, <code>(n − 1) &amp; h</code> keeps only the lowest log₂n bits. Hash codes that differ only in their high bits would all collide. XOR-ing the top half into the bottom half is a cheap fix. It doesn’t stop deliberate attacks; the trees do that.' }
  ],
  interview: [
    { q: 'Walk me through <code>put(k, v)</code> in a Java 8+ HashMap.', a: '<ol><li>If the table is null, allocate it (16 buckets by default).</li><li>Compute <code>hash = h ^ (h &gt;&gt;&gt; 16)</code> and <code>i = (n − 1) &amp; hash</code>.</li><li>If the bucket is empty, store a new entry. Otherwise walk the bucket. If an entry has the same hash and <code>equals</code> the key, replace its value and return the old value.</li><li>If nothing matches, add a node at the end of the list (or into the tree). If the list grows past 8, treeify it, or resize when n &lt; 64.</li><li>Increment <code>modCount</code>. If <code>++size &gt; threshold</code>, resize.</li></ol>', fu: 'What does <code>put</code> return? (The old value, or null. When the map allows null values, a null return doesn’t tell you whether the key existed.)', lvl: 'core' },
    { q: 'Why is the capacity always a power of two?', a: '<p>Then the bucket index is a cheap bit mask, <code>hash &amp; (n − 1)</code>, instead of a division. A resize can also split each bucket with one bit test. If <code>hash &amp; oldCap</code> is 0, the entry keeps its index. If it is 1, the entry moves to index + oldCap. The cost: only the low bits pick the bucket. That is why HashMap mixes the hash first.</p>', lvl: 'core' },
    { q: 'What happens during a resize?', a: '<p>HashMap allocates a new array twice as long. Each bucket splits into a “lo” list that stays at <i>i</i> and a “hi” list that moves to <i>i + oldCap</i>. Both lists keep their order. Tree buckets split the same way, and turn back into lists at 6 or fewer entries. A resize costs O(n), and the thread whose <code>put</code> triggered it pays the cost. So on hot paths, size the map up front.</p>', lvl: 'deep' },
    { q: 'When is a bucket treeified, and why does the 64 threshold exist?', a: '<p>When a bucket grows past 8 entries (TREEIFY_THRESHOLD) in a table of at least 64 buckets. Below 64, a long bucket more likely means “table too small” than “bad hash”, so HashMap resizes instead. Tree nodes use about twice the memory of list nodes. With a good hash and load factor 0.75, a bucket almost never reaches 8 entries, so trees are rare.</p>', fu: 'How does a tree order keys that aren’t Comparable? (By hash first. Ties are broken by class name, then by <code>identityHashCode</code>. A lookup among equal hashes may have to search both subtrees.)', lvl: 'deep' },
    { q: 'HashMap vs Hashtable vs ConcurrentHashMap vs Collections.synchronizedMap?', a: '<ul><li><b>HashMap</b>: not thread-safe. Allows one null key and null values.</li><li><b>Hashtable</b>: a legacy class from Java 1.0. Every method takes one shared lock. No nulls.</li><li><b>synchronizedMap</b>: one lock around a HashMap. You must hold that lock yourself while looping.</li><li><b>ConcurrentHashMap</b>: reads take no lock, and a write locks one bucket. It has atomic <code>compute*</code> and <code>merge</code> methods. Its iterators don’t throw on concurrent changes. No nulls.</li></ul>', lvl: 'core' },
    { q: 'Why does ConcurrentModificationException happen on a single thread?', a: '<p>“Concurrent” here means “during the loop”, not “from another thread”. HashMap counts structural changes in <code>modCount</code>. The iterator saves that number and compares it on each <code>next()</code>. Any add or remove not made through the iterator causes a mismatch, and <code>next()</code> throws. The check is best-effort, not a thread-safety tool.</p>', fu: 'Does <code>put</code> of an existing key cause the exception? (No. Replacing a value doesn’t add or remove an entry, so <code>modCount</code> stays the same.)', lvl: 'core' },
    { q: 'Is HashMap iteration order stable?', a: '<p>Within one JVM, the same inserts into the same capacity repeat the same order. But Java doesn’t promise it. The order changes with:</p><ul><li>a different capacity or a resize;</li><li>a <code>hashCode</code> that changes between JDK versions;</li><li><code>Map.of</code>, which reshuffles on every JVM start.</li></ul><p><code>LinkedHashMap</code> promises insertion (or access) order, and <code>TreeMap</code> promises sorted order. Java 21 added the <code>SequencedMap</code> interface to name that promise in the type.</p>', lvl: 'core' },
    { q: 'What is the time complexity of get and put?', a: '<p>O(1) on average, with a decent hash and the 0.75 load factor. A single bucket costs O(1) as a short list. As a tree it costs O(log n), when keys are Comparable. A resize costs O(n), but spread over all inserts it is O(1) per insert (<i>amortized</i>). A very bad hash with non-Comparable keys can still cost O(n) per lookup.</p>', lvl: 'core' },
    { q: 'What changed in HashMap between Java 7 and Java 8?', a: '<ul><li>Long bucket lists become trees. This mainly blunts hash-flooding attacks, where an attacker sends many keys with the same hash.</li><li>New entries go at the end of a list, and a resize keeps list order with the lo/hi split. That removed the endless loop when many threads write. Sharing a HashMap between writers is still wrong.</li><li>A simpler hash mix: one XOR with the high half.</li><li>New default methods: <code>compute</code>, <code>merge</code>, <code>getOrDefault</code>, <code>putIfAbsent</code>, <code>forEach</code>, <code>replaceAll</code>.</li></ul>', lvl: 'deep' },
    { q: 'How much memory does a HashMap entry cost?', a: '<p>On 64-bit HotSpot (the standard JVM) with compressed pointers, a <code>HashMap.Node</code> takes 32 bytes. (4-byte references, the default below ~32 GB of heap). It holds a 12-byte object header plus the hash, key, value and next fields. Add:</p><ul><li>the 4-byte array slot;</li><li>the key and value objects themselves (a boxed <code>Integer</code> is 16 bytes).</li></ul><p>Compact object headers (opt-in with <code>-XX:+UseCompactObjectHeaders</code> on Java 25 and 26, default from Java 27) cut the header to 8 bytes, a Node to 24. A <code>TreeNode</code> is about twice a Node. For millions of primitive keys, consider a primitive map (Eclipse Collections, fastutil).</p>', fu: 'How would you measure it? (The Java Object Layout (JOL) tool’s <code>GraphLayout</code>, or a heap histogram: <code>jcmd &lt;pid&gt; GC.class_histogram</code>.)', lvl: 'deep' }
  ],
  code: [
    { title: 'Pre-size, count, group', lang: 'java', code: `// Java 19+: sized for 'expected' entries, no resizes
Map<String, Order> byId = HashMap.newHashMap(orders.size());
for (Order o : orders) byId.put(o.id(), o);

// counting without get/put races or null checks
Map<String, Integer> hits = new HashMap<>();
for (String path : paths) hits.merge(path, 1, Integer::sum);

// multimap
Map<String, List<Order>> byCustomer = new HashMap<>();
for (Order o : orders)
    byCustomer.computeIfAbsent(o.customerId(), k -> new ArrayList<>()).add(o);`, note: 'Don’t change the same map from inside the <code>computeIfAbsent</code> function. Since Java 9, HashMap throws <code>ConcurrentModificationException</code> when it sees that.' },
    { title: 'Bounded LRU with LinkedHashMap', lang: 'java', code: `final class Lru<K, V> extends LinkedHashMap<K, V> {
    private final int max;
    Lru(int max) {
        super(16, 0.75f, true);          // accessOrder = true: get() moves an entry to the end
        this.max = max;
    }
    @Override protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
        return size() > max;             // evict the least recently used
    }
}
// not thread-safe: wrap with Collections.synchronizedMap, or use Caffeine in services`, note: 'LRU means least recently used. In an access-ordered LinkedHashMap, <code>get</code> moves the entry to the end. So calling <code>get</code> while looping throws CME.' },
    { title: 'Safe keys and safe removal', lang: 'java', code: `// immutable value-based key: equals/hashCode generated from all components
record CacheKey(String tenant, String sku, Locale locale) {}

Map<CacheKey, Price> prices = new ConcurrentHashMap<>();

// bulk removal without CME
sessions.values().removeIf(s -> s.expiresAt().isBefore(Instant.now()));
sessions.entrySet().removeIf(e -> e.getKey().startsWith("tmp:"));`, note: 'A record is only as fixed as its fields. A <code>record Key(List&lt;String&gt; parts)</code> needs <code>List.copyOf</code> in a compact constructor.' }
  ]
});
