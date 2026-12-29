import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.LockSupport;
import java.util.concurrent.locks.ReentrantLock;

/* Page 29 · Design a pub-sub message broker: an IN-MEMORY, single-process broker with topics,
   partitions, consumer groups and committed offsets (the Kafka model, without disks or a network).
   - Message, ConsumerRecord   what a producer sends (key, value, headers) and what a consumer gets back
                               (the message plus topic, partition and offset).
   - Partition                 an append-only log. Appends take the partition's own lock, and the offset is
                               the log length read under that lock. Reads take no lock: they read the
                               published length (a volatile int), then the array.
   - Topic                     a fixed list of partitions, plus the push subscribers (observer).
   - Partitioner               strategy: which partition a message goes to. HashPartitioner hashes the key
                               (FNV-1a, so Java, Python and the page's widgets agree) and sends messages
                               without a key round robin.
   - Producer                  what publishers call: send(topic, key, value) -> RecordMetadata.
   - OffsetStore               committed offsets per (group, topic, partition): "the next offset to read".
   - PartitionAssignor         strategy: which member of a group reads which partitions. RangeAssignor,
                               RoundRobinAssignor.
   - ConsumerGroup             members, the current assignment and its generation number. Every join or
                               leave is a rebalance: a new generation and a new assignment. A commit from an
                               older generation is refused (CommitFailedException).
   - Consumer                  pull: poll(max) reads from its own positions, commit() saves them. One thread
                               per Consumer object, as with Kafka's KafkaConsumer.
   - DeadLetterHandler         decorator around a Handler: N attempts, then the record goes to a dead-letter
                               topic and the consumer moves on.
   - PushSubscription          push: a bounded queue per subscriber and its own worker thread. A full queue
                               drops (and counts) instead of blocking the publisher.
   main runs: keys and partitions, two groups, rebalances, at-least-once redelivery after a crash, at-most-
   once loss when committing first, a refused stale commit, dead letters, push vs pull with a slow
   subscriber, and real-thread tests. */
public class PubSubBroker {

    /* ================= messages ================= */
    record Message(String key, String value, Map<String, String> headers) {
        Message { headers = Map.copyOf(headers); }
        Message(String key, String value) { this(key, value, Map.of()); }
    }

    record ConsumerRecord(String topic, int partition, long offset, Message message) {
        String key() { return message.key(); }
        String value() { return message.value(); }
    }

    record RecordMetadata(String topic, int partition, long offset) {}

    /* ================= partitioner (strategy) ================= */
    interface Partitioner { int partition(String key, int partitions); }

    /** Same key, same partition, as long as the number of partitions does not change. */
    static final class HashPartitioner implements Partitioner {
        private final AtomicInteger next = new AtomicInteger();      // for messages without a key
        public int partition(String key, int partitions) {
            if (key == null) return Math.floorMod(next.getAndIncrement(), partitions);   // round robin
            return (int) (Integer.toUnsignedLong(fnv1a(key)) % partitions);
        }
        static int fnv1a(String s) {                                 // a stable hash: never String.hashCode across languages
            int h = 0x811c9dc5;
            for (byte b : s.getBytes(StandardCharsets.UTF_8)) { h ^= (b & 0xff); h *= 0x01000193; }
            return h;
        }
    }

    /* ================= partition: an append-only log ================= */
    static final class Partition {
        final String topic;
        final int id;
        private final ReentrantLock appendLock = new ReentrantLock();   // one lock per partition, not per broker
        private volatile Message[] log = new Message[16];
        private volatile int size;                                       // the published length

        Partition(String topic, int id) { this.topic = topic; this.id = id; }

        ConsumerRecord append(Message m, List<PushSubscription> subscribers) {
            appendLock.lock();
            try {
                Message[] a = log;
                int n = size;                                // the next offset, read under the lock
                if (n == a.length) { a = Arrays.copyOf(a, n * 2); log = a; }   // publish the bigger array first
                a[n] = m;
                size = n + 1;                                // volatile write: readers may now see offset n
                ConsumerRecord r = new ConsumerRecord(topic, id, n, m);
                for (PushSubscription s : subscribers) s.offer(r);   // never blocks; keeps offset order per partition
                return r;
            } finally {
                appendLock.unlock();
            }
        }

        List<ConsumerRecord> read(long from, int max) {     // no lock: appends never wait for readers
            int n = size;                                    // read the length first ...
            Message[] a = log;                               // ... then the array, which holds at least n messages
            List<ConsumerRecord> out = new ArrayList<>();
            for (long o = from; o < n && out.size() < max; o++) out.add(new ConsumerRecord(topic, id, o, a[(int) o]));
            return out;
        }

        long endOffset() { return size; }
    }

    /* ================= topic ================= */
    static final class Topic {
        final String name;
        private final List<Partition> partitions;
        private final List<PushSubscription> subscribers = new CopyOnWriteArrayList<>();   // observers

        Topic(String name, int count) {
            if (count < 1) throw new IllegalArgumentException("a topic needs at least one partition");
            this.name = name;
            List<Partition> ps = new ArrayList<>();
            for (int i = 0; i < count; i++) ps.add(new Partition(name, i));
            this.partitions = List.copyOf(ps);
        }
        int partitionCount() { return partitions.size(); }
        Partition partition(int p) { return partitions.get(p); }
        ConsumerRecord append(int p, Message m) { return partitions.get(p).append(m, subscribers); }
        long endOffset(int p) { return partitions.get(p).endOffset(); }
        void subscribe(PushSubscription s) { subscribers.add(s); }
        void unsubscribe(PushSubscription s) { subscribers.remove(s); }
    }

    /* ================= producer ================= */
    static final class Producer {
        private final Broker broker;
        private final Partitioner partitioner;
        Producer(Broker broker, Partitioner partitioner) { this.broker = broker; this.partitioner = partitioner; }

        RecordMetadata send(String topic, String key, String value) { return send(topic, key, value, Map.of()); }

        RecordMetadata send(String topic, String key, String value, Map<String, String> headers) {
            Topic t = broker.topic(topic);
            int p = partitioner.partition(key, t.partitionCount());
            ConsumerRecord r = t.append(p, new Message(key, value, headers));
            return new RecordMetadata(topic, p, r.offset());
        }
    }

    /* ================= committed offsets ================= */
    record GroupPartition(String group, String topic, int partition) {}

    static final class OffsetStore {
        private final ConcurrentHashMap<GroupPartition, Long> committed = new ConcurrentHashMap<>();
        void commit(String group, String topic, int p, long nextOffset) { committed.put(new GroupPartition(group, topic, p), nextOffset); }
        long committed(String group, String topic, int p) {           // nothing committed yet: start at the beginning
            return committed.getOrDefault(new GroupPartition(group, topic, p), 0L);
        }
    }

    /* ================= partition assignment (strategy) ================= */
    interface PartitionAssignor { Map<String, List<Integer>> assign(List<String> members, int partitions); }

    /** Consecutive blocks: 3 partitions, 2 members -> c1 [0, 1], c2 [2]. */
    static final class RangeAssignor implements PartitionAssignor {
        public Map<String, List<Integer>> assign(List<String> members, int partitions) {
            Map<String, List<Integer>> out = new LinkedHashMap<>();
            int n = members.size(), per = partitions / n, extra = partitions % n, p = 0;
            for (int i = 0; i < n; i++) {
                List<Integer> mine = new ArrayList<>();
                for (int j = 0; j < per + (i < extra ? 1 : 0); j++) mine.add(p++);
                out.put(members.get(i), mine);
            }
            return out;
        }
    }

    /** Dealt like cards: 3 partitions, 2 members -> c1 [0, 2], c2 [1]. */
    static final class RoundRobinAssignor implements PartitionAssignor {
        public Map<String, List<Integer>> assign(List<String> members, int partitions) {
            Map<String, List<Integer>> out = new LinkedHashMap<>();
            for (String m : members) out.put(m, new ArrayList<>());
            for (int p = 0; p < partitions; p++) out.get(members.get(p % members.size())).add(p);
            return out;
        }
    }

    /* ================= consumer group ================= */
    record Assignment(int generation, List<Integer> partitions) {}

    static final class CommitFailedException extends RuntimeException {
        CommitFailedException(String msg) { super(msg); }
    }

    static final class ConsumerGroup {
        final String id;
        final Topic topic;
        private final PartitionAssignor assignor;
        private final OffsetStore offsets;
        private final List<String> members = new ArrayList<>();          // guarded by this
        private Map<String, List<Integer>> assignment = Map.of();         // guarded by this
        private int generation;                                           // guarded by this

        ConsumerGroup(String id, Topic topic, PartitionAssignor assignor, OffsetStore offsets) {
            this.id = id; this.topic = topic; this.assignor = assignor; this.offsets = offsets;
        }

        synchronized void join(String member) {
            if (members.contains(member)) throw new IllegalStateException(member + " is already in " + id);
            members.add(member);
            rebalance();
        }

        synchronized void leave(String member) { if (members.remove(member)) rebalance(); }

        private void rebalance() {                                        // called with the group's lock held
            generation++;
            List<String> sorted = new ArrayList<>(members);
            Collections.sort(sorted);
            Map<String, List<Integer>> next = new HashMap<>();
            if (!sorted.isEmpty()) assignor.assign(sorted, topic.partitionCount()).forEach((m, ps) -> next.put(m, List.copyOf(ps)));
            assignment = Map.copyOf(next);
        }

        synchronized Assignment assignmentOf(String member) {
            return new Assignment(generation, assignment.getOrDefault(member, List.of()));
        }

        synchronized void commit(String member, int memberGeneration, Map<Integer, Long> positions) {
            if (memberGeneration != generation || !members.contains(member))
                throw new CommitFailedException(member + " has generation " + memberGeneration + ", the group is at " + generation);
            positions.forEach((p, next) -> offsets.commit(id, topic.name, p, next));
        }

        long committed(int p) { return offsets.committed(id, topic.name, p); }

        long lag() {                                                      // messages published but not yet committed
            long lag = 0;
            for (int p = 0; p < topic.partitionCount(); p++) lag += topic.endOffset(p) - committed(p);
            return lag;
        }

        synchronized int generation() { return generation; }
        synchronized Map<String, List<Integer>> assignment() { return new TreeMap<>(assignment); }
    }

    /* ================= consumer (pull) ================= */
    interface Handler { void handle(ConsumerRecord r) throws Exception; }

    static final class Consumer {
        final String id;
        final ConsumerGroup group;
        private int generation = -1;
        private List<Integer> owned = List.of();
        private final Map<Integer, Long> position = new HashMap<>();      // next offset to read, per owned partition
        private int start;                                                // the partition the next poll starts at

        Consumer(String id, ConsumerGroup group) { this.id = id; this.group = group; group.join(id); }

        List<ConsumerRecord> poll(int max) {
            Assignment a = group.assignmentOf(id);
            if (a.generation() != generation) {          // a rebalance happened: start again from the committed offsets
                generation = a.generation();
                owned = a.partitions();
                position.clear();
                for (int p : owned) position.put(p, group.committed(p));
            }
            List<ConsumerRecord> out = new ArrayList<>();
            for (int i = 0; i < owned.size() && out.size() < max; i++) {
                int p = owned.get((start + i) % owned.size());
                List<ConsumerRecord> got = group.topic.partition(p).read(position.get(p), max - out.size());
                if (!got.isEmpty()) { out.addAll(got); position.put(p, got.get(got.size() - 1).offset() + 1); }
            }
            if (!owned.isEmpty()) start = (start + 1) % owned.size();    // fairness: no partition always goes first
            return out;
        }

        void commit() { group.commit(id, generation, Map.copyOf(position)); }   // after processing: at-least-once

        /** Go back to the committed offsets. Without it, the next commit would skip what was read but not processed. */
        void rewind() { for (int p : owned) position.put(p, group.committed(p)); }

        /** Poll, process every record, then commit. A handler that throws stops before the commit: the batch comes again. */
        int consumeOnce(Handler h, int max) throws Exception {
            List<ConsumerRecord> batch = poll(max);
            try { for (ConsumerRecord r : batch) h.handle(r); }
            catch (Exception e) { rewind(); throw e; }
            if (!batch.isEmpty()) commit();
            return batch.size();
        }

        List<Integer> partitions() { return owned; }

        /** Leave the group. A crash looks the same to the group: the member is gone, nothing more is committed. */
        void close() { group.leave(id); }
    }

    /* ================= dead letters (decorator around a handler) ================= */
    static final class DeadLetterHandler implements Handler {
        private final Handler inner;
        private final int maxAttempts;
        private final Producer producer;
        private final String deadLetterTopic;

        DeadLetterHandler(Handler inner, int maxAttempts, Producer producer, String deadLetterTopic) {
            this.inner = inner; this.maxAttempts = maxAttempts; this.producer = producer; this.deadLetterTopic = deadLetterTopic;
        }

        public void handle(ConsumerRecord r) {
            Exception last = null;
            for (int attempt = 1; attempt <= maxAttempts; attempt++) {
                try { inner.handle(r); return; } catch (Exception e) { last = e; }
            }
            producer.send(deadLetterTopic, r.key(), r.value(), Map.of(       // park it, with the reason, and move on
                    "error", String.valueOf(last.getMessage()),
                    "source", r.topic() + "/" + r.partition() + "@" + r.offset(),
                    "attempts", String.valueOf(maxAttempts)));
        }
    }

    /* ================= push delivery ================= */
    static final class PushSubscription implements AutoCloseable {
        final String name;
        private final ArrayBlockingQueue<ConsumerRecord> queue;           // bounded: a slow subscriber cannot eat the heap
        private final Handler handler;
        final AtomicLong delivered = new AtomicLong(), dropped = new AtomicLong(), failed = new AtomicLong();
        private final Thread worker;

        PushSubscription(String name, int capacity, Handler handler) {
            this.name = name; this.queue = new ArrayBlockingQueue<>(capacity); this.handler = handler;
            this.worker = new Thread(this::run, "push-" + name);
            worker.setDaemon(true);
            worker.start();
        }

        void offer(ConsumerRecord r) { if (!queue.offer(r)) dropped.incrementAndGet(); }   // never blocks the publisher

        int queued() { return queue.size(); }

        private void run() {
            try {
                while (true) {
                    ConsumerRecord r = queue.take();
                    try { handler.handle(r); delivered.incrementAndGet(); }
                    catch (InterruptedException e) { return; }
                    catch (Exception e) { failed.incrementAndGet(); }
                }
            } catch (InterruptedException e) {
                // closed
            }
        }

        public void close() throws InterruptedException { worker.interrupt(); worker.join(1000); }
    }

    /* ================= broker ================= */
    static final class Broker {
        private final ConcurrentHashMap<String, Topic> topics = new ConcurrentHashMap<>();
        private final ConcurrentHashMap<String, ConsumerGroup> groups = new ConcurrentHashMap<>();
        final OffsetStore offsets = new OffsetStore();

        Topic createTopic(String name, int partitions) {
            Topic t = topics.computeIfAbsent(name, n -> new Topic(n, partitions));
            if (t.partitionCount() != partitions) throw new IllegalArgumentException(name + " exists with " + t.partitionCount() + " partitions");
            return t;
        }

        Topic topic(String name) {
            Topic t = topics.get(name);
            if (t == null) throw new IllegalArgumentException("no topic " + name);
            return t;
        }

        Producer producer() { return new Producer(this, new HashPartitioner()); }

        ConsumerGroup group(String id, String topic, PartitionAssignor assignor) {
            ConsumerGroup g = groups.computeIfAbsent(id, x -> new ConsumerGroup(x, topic(topic), assignor, offsets));
            if (!g.topic.name.equals(topic)) throw new IllegalArgumentException(id + " reads " + g.topic.name);
            return g;
        }

        Consumer consumer(String groupId, String topic, String consumerId) {
            return new Consumer(consumerId, group(groupId, topic, new RangeAssignor()));
        }

        PushSubscription subscribe(String topic, String name, int capacity, Handler h) {
            PushSubscription s = new PushSubscription(name, capacity, h);
            topic(topic).subscribe(s);
            return s;
        }
    }

    /* ================= demo and checks ================= */
    static List<String> values(List<ConsumerRecord> rs) { List<String> v = new ArrayList<>(); for (ConsumerRecord r : rs) v.add(r.value()); return v; }

    static List<ConsumerRecord> drain(Consumer c) {
        List<ConsumerRecord> all = new ArrayList<>();
        for (List<ConsumerRecord> b = c.poll(100); !b.isEmpty(); b = c.poll(100)) all.addAll(b);
        return all;
    }

    static void keysAndPartitions() {
        Broker b = new Broker();
        b.createTopic("orders", 3);
        Producer prod = b.producer();
        String[] keys = {"alice", "bob", "dave", "ivan"};
        for (int i = 0; i < 12; i++) prod.send("orders", keys[i % 4], keys[i % 4] + "-" + (i / 4 + 1));
        assert prod.send("orders", "alice", "alice-4").partition() == 2;
        assert prod.send("orders", "dave", "dave-4").partition() == 1;
        assert prod.send("orders", "ivan", "ivan-4").partition() == 0;
        Topic t = b.topic("orders");
        StringBuilder sb = new StringBuilder();
        for (int p = 0; p < 3; p++) {
            List<ConsumerRecord> rs = t.partition(p).read(0, 100);
            for (int i = 0; i < rs.size(); i++) assert rs.get(i).offset() == i;            // offsets 0, 1, 2 ... no gaps
            Map<String, Integer> last = new HashMap<>();
            for (ConsumerRecord r : rs) {                                                     // per-key order
                int n = Integer.parseInt(r.value().substring(r.value().indexOf('-') + 1));
                assert n > last.getOrDefault(r.key(), 0) : r;
                last.put(r.key(), n);
            }
            sb.append(" P").append(p).append(' ').append(values(rs));
        }
        int[] rr = new int[3];
        for (int i = 0; i < 3; i++) rr[i] = prod.send("orders", null, "nokey-" + i).partition();
        assert Arrays.equals(rr, new int[] {0, 1, 2}) : Arrays.toString(rr);              // no key: round robin
        System.out.println("keys -> partitions:" + sb + "; no key: round robin " + Arrays.toString(rr) + ": OK");
    }

    static void twoGroups() {
        Broker b = new Broker();
        b.createTopic("orders", 3);
        Producer prod = b.producer();
        for (int i = 1; i <= 12; i++) prod.send("orders", "c" + i, "o" + i);
        Consumer billing = b.consumer("billing", "orders", "b1");
        Consumer e1 = b.consumer("email", "orders", "e1"), e2 = b.consumer("email", "orders", "e2");
        List<ConsumerRecord> got = drain(billing);
        List<ConsumerRecord> g1 = drain(e1), g2 = drain(e2);
        assert got.size() == 12 : got.size();                                              // each group gets everything
        assert g1.size() + g2.size() == 12;
        assert e1.partitions().equals(List.of(0, 1)) && e2.partitions().equals(List.of(2)) : e1.partitions() + " " + e2.partitions();
        for (ConsumerRecord r : g1) assert r.partition() != 2;                              // a partition has one reader per group
        for (ConsumerRecord r : g2) assert r.partition() == 2;
        Set<String> union = new HashSet<>(values(g1)); union.addAll(values(g2));
        assert union.size() == 12;
        billing.commit(); e1.commit(); e2.commit();
        assert b.group("billing", "orders", null).lag() == 0 && b.group("email", "orders", null).lag() == 0;
        prod.send("orders", "c1", "o13");
        assert b.group("billing", "orders", null).lag() == 1 && b.group("email", "orders", null).lag() == 1;
        System.out.println("groups: billing (1 consumer) read 12; email e1 " + e1.partitions() + " read " + g1.size()
                + ", e2 " + e2.partitions() + " read " + g2.size() + "; separate offsets, lag 1 each after one more message: OK");
    }

    static void rebalance() {
        Broker b = new Broker();
        b.createTopic("orders", 3);
        ConsumerGroup g = b.group("email", "orders", new RangeAssignor());
        Consumer e1 = new Consumer("e1", g), e2 = new Consumer("e2", g);
        assert g.generation() == 2 && g.assignment().equals(Map.of("e1", List.of(0, 1), "e2", List.of(2)));
        Consumer e3 = new Consumer("e3", g);
        assert g.generation() == 3 && g.assignment().equals(Map.of("e1", List.of(0), "e2", List.of(1), "e3", List.of(2)));
        Consumer e4 = new Consumer("e4", g);
        assert g.assignment().get("e4").isEmpty();                                          // more members than partitions: one idles
        e4.close();
        e2.close();
        assert g.generation() == 6 && g.assignment().equals(Map.of("e1", List.of(0, 1), "e3", List.of(2)));
        ConsumerGroup rr = b.group("audit", "orders", new RoundRobinAssignor());
        new Consumer("a1", rr); new Consumer("a2", rr);
        assert rr.assignment().equals(Map.of("a1", List.of(0, 2), "a2", List.of(1)));
        System.out.println("rebalance: range {e1=[0, 1], e2=[2]} -> e3 joins {e1=[0], e2=[1], e3=[2]} -> e4 idle -> e2 leaves "
                + g.assignment() + "; round robin " + rr.assignment() + ": OK");
        e1.close(); e3.close();
    }

    static void crashBeforeCommit() throws Exception {
        Broker b = new Broker();
        b.createTopic("payments", 1);
        Producer prod = b.producer();
        for (int i = 1; i <= 3; i++) prod.send("payments", "u" + i, "pay-" + i);
        Map<String, Integer> receipts = new TreeMap<>();
        Handler sendReceipt = r -> receipts.merge(r.value(), 1, Integer::sum);

        Consumer r1 = b.consumer("receipts", "payments", "r1");
        for (ConsumerRecord r : r1.poll(10)) sendReceipt.handle(r);    // processed ...
        r1.close();                                                     // ... and crashed before commit()
        Consumer r2 = b.consumer("receipts", "payments", "r2");
        assert r2.consumeOnce(sendReceipt, 10) == 3;                     // redelivered from committed offset 0
        assert receipts.equals(Map.of("pay-1", 2, "pay-2", 2, "pay-3", 2)) : receipts;

        Map<String, Integer> once = new TreeMap<>();
        Set<String> seen = new HashSet<>();                             // an idempotent consumer: remember what was handled
        Handler idempotent = r -> { if (seen.add(r.topic() + "/" + r.partition() + "@" + r.offset())) once.merge(r.value(), 1, Integer::sum); };
        Consumer i1 = b.consumer("receipts-idem", "payments", "i1");
        for (ConsumerRecord r : i1.poll(10)) idempotent.handle(r);
        i1.close();
        b.consumer("receipts-idem", "payments", "i2").consumeOnce(idempotent, 10);
        assert once.equals(Map.of("pay-1", 1, "pay-2", 1, "pay-3", 1)) : once;
        System.out.println("at-least-once: crash after processing, before commit -> redelivered, receipts " + receipts
                + "; with an idempotent handler " + once + ": OK");
    }

    static void commitBeforeProcess() {
        Broker b = new Broker();
        b.createTopic("payments", 1);
        Producer prod = b.producer();
        for (int i = 1; i <= 3; i++) prod.send("payments", "u" + i, "pay-" + i);
        List<String> receipts = new ArrayList<>();
        Consumer r1 = b.consumer("receipts", "payments", "r1");
        List<ConsumerRecord> batch = r1.poll(10);
        r1.commit();                                                    // committed first ...
        r1.close();                                                     // ... and crashed before processing the batch
        assert batch.size() == 3;
        Consumer r2 = b.consumer("receipts", "payments", "r2");
        for (ConsumerRecord r : r2.poll(10)) receipts.add(r.value());
        assert receipts.isEmpty();                                      // nothing comes back: 3 receipts never sent
        System.out.println("at-most-once: commit, then crash before processing -> 3 messages lost, receipts " + receipts + ": OK");
    }

    static void staleCommit() {
        Broker b = new Broker();
        b.createTopic("orders", 2);
        Producer prod = b.producer();
        for (int i = 0; i < 6; i++) prod.send("orders", null, "o" + i);  // round robin: 3 per partition
        ConsumerGroup g = b.group("ship", "orders", new RangeAssignor());
        Consumer c1 = new Consumer("c1", g);
        assert c1.poll(10).size() == 6;                                  // c1 owns both partitions, reads everything
        Consumer c2 = new Consumer("c2", g);                             // rebalance: c1 [0], c2 [1]
        boolean refused = false;
        try { c1.commit(); } catch (CommitFailedException e) { refused = true; }
        assert refused;                                                  // a commit from the old generation is refused
        assert c2.poll(10).size() == 3;                                  // partition 1 is read again by its new owner
        assert c1.poll(10).size() == 3;                                  // c1 starts partition 0 again from offset 0
        System.out.println("stale commit: c1 read 6, c2 joined (generation " + g.generation()
                + "), c1's commit refused, both partitions re-read from offset 0: OK");
    }

    static void deadLetters() throws Exception {
        Broker b = new Broker();
        b.createTopic("payments", 1);
        b.createTopic("payments.dlt", 1);
        Producer prod = b.producer();
        for (String v : new String[] {"ok-1", "flaky", "bad-json", "ok-2"}) prod.send("payments", "u1", v);
        Map<String, Integer> tries = new HashMap<>();
        List<String> done = new ArrayList<>();
        Handler h = r -> {
            int n = tries.merge(r.value(), 1, Integer::sum);
            if (r.value().equals("bad-json")) throw new IllegalArgumentException("cannot parse");
            if (r.value().equals("flaky") && n == 1) throw new IllegalStateException("timeout");
            done.add(r.value());
        };
        Consumer bare = b.consumer("bare", "payments", "x1");             // no dead-letter decorator around it
        boolean[] down = { true };
        List<String> seen = new ArrayList<>();
        Handler once = r -> { if (down[0]) { down[0] = false; throw new IllegalStateException("db down"); } seen.add(r.value()); };
        try { bare.consumeOnce(once, 10); throw new AssertionError("the failure must reach the caller"); }
        catch (IllegalStateException expected) { /* nothing was committed */ }
        assert bare.consumeOnce(once, 10) == 4 && seen.size() == 4 : seen;   // the same consumer gets the whole batch again
        Consumer c = b.consumer("pay", "payments", "c1");
        assert c.consumeOnce(new DeadLetterHandler(h, 3, prod, "payments.dlt"), 10) == 4;
        assert done.equals(List.of("ok-1", "flaky", "ok-2")) : done;
        assert tries.get("flaky") == 2 && tries.get("bad-json") == 3;
        List<ConsumerRecord> dead = b.topic("payments.dlt").partition(0).read(0, 10);
        assert dead.size() == 1 && dead.get(0).value().equals("bad-json");
        Map<String, String> hd = dead.get(0).message().headers();
        assert hd.get("error").equals("cannot parse") && hd.get("source").equals("payments/0@2") && hd.get("attempts").equals("3");
        assert b.group("pay", "payments", null).lag() == 0;                // the consumer moved past it
        System.out.println("dead letters: flaky passed on attempt 2, bad-json failed 3 times -> payments.dlt " + new TreeMap<>(hd)
                + "; ok-2 processed, lag 0: OK");
    }

    static void pushVsPull() throws Exception {
        Broker b = new Broker();
        b.createTopic("prices", 1);
        Producer prod = b.producer();
        CountDownLatch entered = new CountDownLatch(1), release = new CountDownLatch(1);
        AtomicInteger fastGot = new AtomicInteger();
        PushSubscription fast = b.subscribe("prices", "fast", 64, r -> fastGot.incrementAndGet());
        PushSubscription slow = b.subscribe("prices", "slow", 4, r -> { entered.countDown(); release.await(); });
        Consumer puller = b.consumer("charts", "prices", "p1");
        long t0 = System.nanoTime();
        prod.send("prices", "AAPL", "p-1");
        assert entered.await(5, TimeUnit.SECONDS);                       // the slow subscriber is now stuck in its handler
        for (int i = 2; i <= 20; i++) prod.send("prices", "AAPL", "p-" + i);
        long publishMs = (System.nanoTime() - t0) / 1_000_000;
        assert slow.queued() == 4 && slow.dropped.get() == 15 : slow.queued() + " " + slow.dropped.get();
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        while (fastGot.get() < 20 && System.nanoTime() < deadline) LockSupport.parkNanos(1_000_000);
        assert fastGot.get() == 20 && fast.dropped.get() == 0;           // the fast one is not held back
        assert b.group("charts", "prices", null).lag() == 20;             // pull: nothing lost, it is behind
        assert drain(puller).size() == 20;
        release.countDown();
        fast.close(); slow.close();
        System.out.println("push vs pull: slow push subscriber stuck -> queue 4 full, 15 dropped; fast got 20; publisher never waited ("
                + publishMs + " ms, varies); pull consumer lag 20, then read all 20: OK");
    }

    /* ---------- real threads ---------- */
    static void appendsFromManyThreads() throws Exception {
        final int producers = 8, perProducer = 5_000, partitions = 4;
        Broker b = new Broker();
        b.createTopic("load", partitions);
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int p = 0; p < producers; p++) {
            final int me = p;
            Producer prod = b.producer();
            ts.add(new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                for (int j = 0; j < perProducer; j++) prod.send("load", "t" + me + "-k" + (j % 5), me + ":" + j);
            }));
        }
        ts.forEach(Thread::start);
        go.countDown();
        for (Thread t : ts) t.join();
        Set<String> seen = new HashSet<>();
        long total = 0;
        for (int p = 0; p < partitions; p++) {
            List<ConsumerRecord> rs = b.topic("load").partition(p).read(0, Integer.MAX_VALUE);
            total += rs.size();
            Map<String, Integer> last = new HashMap<>();
            for (int i = 0; i < rs.size(); i++) {
                ConsumerRecord r = rs.get(i);
                assert r.offset() == i && r.message() != null;              // contiguous offsets, no empty slot
                assert seen.add(r.value()) : "duplicate " + r.value();      // nothing twice
                int j = Integer.parseInt(r.value().substring(r.value().indexOf(':') + 1));
                assert j > last.getOrDefault(r.key(), -1) : "key order broken for " + r.key();
                last.put(r.key(), j);
            }
        }
        assert total == (long) producers * perProducer && seen.size() == producers * perProducer;
        System.out.println("threads, appends: " + producers + " producers x " + perProducer + " messages -> " + total
                + " in the log, offsets contiguous per partition, none lost or doubled, per-key order kept: OK");
    }

    static void groupConsumesEachOnce() throws Exception {
        final int producers = 4, perProducer = 3_000, partitions = 6, consumers = 3, total = producers * perProducer;
        Broker b = new Broker();
        b.createTopic("work", partitions);
        ConsumerGroup g = b.group("workers", "work", new RangeAssignor());
        List<Consumer> cs = new ArrayList<>();
        for (int i = 1; i <= consumers; i++) cs.add(new Consumer("w" + i, g));          // all join before the start: no rebalance
        ConcurrentHashMap<String, Integer> processed = new ConcurrentHashMap<>();
        AtomicInteger count = new AtomicInteger(), orderErrors = new AtomicInteger();
        CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int p = 0; p < producers; p++) {
            final int me = p;
            Producer prod = b.producer();
            ts.add(new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                for (int j = 0; j < perProducer; j++) prod.send("work", "t" + me + "-k" + (j % 7), me + ":" + j);
            }));
        }
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(20);
        for (Consumer c : cs) {
            ts.add(new Thread(() -> {
                Map<String, Integer> last = new HashMap<>();                 // this thread sees whole keys: one partition, one reader
                try { go.await(); } catch (InterruptedException e) { return; }
                while (count.get() < total && System.nanoTime() < deadline) {
                    List<ConsumerRecord> batch = c.poll(50);
                    if (batch.isEmpty()) { LockSupport.parkNanos(200_000); continue; }
                    for (ConsumerRecord r : batch) {
                        processed.merge(r.value(), 1, Integer::sum);
                        int j = Integer.parseInt(r.value().substring(r.value().indexOf(':') + 1));
                        if (j <= last.getOrDefault(r.key(), -1)) orderErrors.incrementAndGet();
                        last.put(r.key(), j);
                    }
                    c.commit();                                              // after processing
                    count.addAndGet(batch.size());
                }
            }));
        }
        ts.forEach(Thread::start);
        go.countDown();
        for (Thread t : ts) t.join();
        assert count.get() == total : count.get() + " of " + total;
        assert processed.size() == total : processed.size();
        for (int n : processed.values()) assert n == 1;                       // every message exactly once
        assert orderErrors.get() == 0 && g.lag() == 0;
        System.out.println("threads, group: " + producers + " producers x " + perProducer + " while " + consumers
                + " consumers (2 partitions each) poll, process, commit -> each of " + total + " processed once, per-key order kept, lag 0: OK");
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        keysAndPartitions();
        twoGroups();
        rebalance();
        crashBeforeCommit();
        commitBeforeProcess();
        staleCommit();
        deadLetters();
        pushVsPull();
        appendsFromManyThreads();
        groupConsumesEachOnce();
        System.out.println("PubSubBroker: OK");
    }
}
