IA.register({
  track: 'sql',
  slug: 'wide-column-modeling',
  title: 'Cassandra & DynamoDB modeling',
  tagline: 'In a wide-column or key-value store, you do not design tables first and write queries later. You <b>list the queries, then design one key layout per query</b>. Each layout has a partition key that spreads load and a clustering (sort) key that returns rows in the order you read them.',
  tldr: {
    problem: 'A relational schema ported to Cassandra or DynamoDB works in the demo. Then it meets queries nobody modeled, which need full scans or <code>ALLOW FILTERING</code>. Busy (hot) partitions get throttled, and some partitions grow until reads time out.',
    model: 'Every read must be served by <b>one partition</b> (equality on the partition key) and a <b>contiguous slice</b> of it (a range on the clustering or sort key). You copy data into extra tables or indexes, so each access pattern gets its own key layout.',
    hook: 'The primary key does two jobs: <code>PRIMARY KEY ((tenant, day), ts)</code>. The inner parentheses decide <i>where</i> data lives. The rest decides <i>in what order</i> rows are stored.',
    facts: [
      { v: '400 KB', l: 'maximum DynamoDB item size, attribute names included' },
      { v: '10 GB', l: 'DynamoDB limit per item collection (all items with one partition-key value) on a table that has an LSI' },
      { v: '~100 MB', l: 'common Cassandra guidance for maximum partition size (hard cap: 2 billion cells)' }
    ]
  },
  intro: {
    what: 'Cassandra and DynamoDB spread data across many servers by hashing a <b>partition key</b>. All rows with the same partition key live together. Inside the partition, rows are sorted by a <b>clustering key</b> (Cassandra) or <b>sort key</b> (DynamoDB). Reading one partition, or a range inside it, is fast. Anything else is slow or not allowed: filtering by a non-key column, joining, or sorting another way. So you design the keys around the questions the app will ask.',
    analogy: { icon: '🗄️', title: 'A filing cabinet per question', text: 'Picture a cabinet where each drawer is labeled with one customer (partition key). The folders inside are in date order (clustering key). “Show Asha’s orders, newest first” means one drawer, read front to back. “All orders over $100 from any customer” means opening every drawer. If you ask that question often, you build a second cabinet labeled by price band.' },
    steps: [
      { t: 'Write down the access patterns', d: '“Messages in a channel, newest first”, “orders for a customer in a date range”, “order by id”. Note the expected volume of each.' },
      { t: 'Pick the partition key from the equality filter', d: 'The value a query always pins (channel_id, customer_id) becomes the partition key. It should have many distinct values and spread traffic evenly.' },
      { t: 'Pick the clustering / sort key from the order', d: 'Range filters and ORDER BY become clustering columns. The result is then one contiguous slice of the partition.', code: "CREATE TABLE messages_by_channel (\n  channel_id uuid, day date, ts timeuuid, author text, body text,\n  PRIMARY KEY ((channel_id, day), ts)\n) WITH CLUSTERING ORDER BY (ts DESC);", lang: 'text' },
      { t: 'Bound the partition', d: 'If a partition could grow forever, add a time bucket (day, month) to the partition key.' },
      { t: 'Duplicate for the next query', d: 'A second access pattern gets a second table (Cassandra), or a global secondary index or overloaded key (DynamoDB). Writes do more work so that reads stay single-partition.' }
    ],
    terms: [
      ['partition key', 'Hashed to choose the node(s) or storage partition. Supports equality only.'],
      ['clustering / sort key', 'Orders rows inside a partition. Supports ranges and prefixes.'],
      ['hot partition', 'One key value that gets far more traffic than others and hits a per-partition limit.'],
      ['GSI', 'DynamoDB Global Secondary Index: a separately partitioned copy of the data with a different key. Eventually consistent: it may lag the table briefly.'],
      ['LSI', 'DynamoDB Local Secondary Index: same partition key, different sort key. You must create it with the table.'],
      ['single-table design', 'Several entity types in one DynamoDB table with generic keys (PK, SK), so related items share a partition.']
    ]
  },
  visual: {
    title: 'Access patterns → table designer',
    caption: 'Tick the queries your app needs. The designer derives a Cassandra table or DynamoDB key layout for each and merges those that share a key. It flags designs that would scan, grow without bound or create hot partitions.'
  },
  gotchas: [
    { trap: 'Filtering on a non-key column', code: "SELECT * FROM orders_by_customer\nWHERE status = 'SHIPPED' ALLOW FILTERING;", lang: 'text', why: 'Without the partition key, Cassandra must contact every token range (every node’s slice of the hash space) and read every row. <code>ALLOW FILTERING</code> only silences the error. DynamoDB’s equivalent is a <code>Scan</code> with a <code>FilterExpression</code>. You pay for every item read, not every item returned.', fix: 'Model the query: a table <code>orders_by_status_bucket</code> (Cassandra) or a GSI on <code>status#shard</code> (DynamoDB). Keep <code>ALLOW FILTERING</code> only for filters <i>within</i> one partition.' },
    { trap: 'Unbounded partitions', why: 'A partition keyed by <code>sensor_id</code> alone grows forever. Cassandra partitions of hundreds of MB cause garbage-collection (GC) pauses, slow repairs and compactions, and uneven node load. In DynamoDB, a table with an LSI rejects writes once an item collection reaches 10 GB.', fix: 'Add a time bucket: <code>PRIMARY KEY ((sensor_id, month), ts)</code>. Size the bucket so a partition stays well under ~100 MB. Read recent buckets in order.' },
    { trap: 'Low-cardinality or skewed partition keys', why: 'Keys like <code>status</code>, <code>country</code> or <code>today</code> put most traffic on a few partitions. One DynamoDB partition serves at most 3,000 read capacity units (RCU) and 1,000 write capacity units (WCU) per second. Adaptive capacity moves throughput to busy partitions, but it cannot raise one hot key past that ceiling.', fix: 'Use a high-cardinality key. For keys that are hot by nature, use write sharding: <code>PK = "2026-12-02#" + (hash % 10)</code>. On read, query all 10 shards in parallel.' },
    { trap: 'Expecting strong reads from a GSI', why: 'DynamoDB updates a GSI asynchronously, and GSIs support only eventually consistent reads. A GSI query right after a write may not see it. GSI keys need not be unique either.', fix: 'When you need to read your own writes, read the base table, or an LSI with <code>ConsistentRead</code>. Design the UI to tolerate GSI lag.' },
    { trap: 'Secondary indexes in Cassandra as a substitute for modeling', why: 'Legacy secondary indexes (2i) are local to each node, so a query by indexed value fans out to many nodes. They work poorly on both high- and very low-cardinality columns. Materialized views are still marked experimental and can drift out of sync with the base table.', fix: 'Prefer a denormalized query table, written in the same batch (a logged batch if they must not diverge). Storage-Attached Indexing (SAI, Cassandra 5.0+) is better. It still does not replace a partition-key query on hot paths.' },
    { trap: 'Big items and big rows', why: 'DynamoDB charges reads per 4 KB and writes per 1 KB. One strongly consistent read of a 300 KB item costs ~75 RCU. Every update rewrites the whole item. Items over 400 KB are rejected.', fix: 'Split large attributes into separate items (same PK, different SK), or store blobs in S3 with a pointer. Project only the attributes a GSI needs.' },
    { trap: 'Read-before-write patterns and deletes', why: 'Cassandra writes are blind upserts: they never check what exists. Reading first to check costs a read and still races with other writers. Deletes create tombstones (delete markers) that reads must skip. They stay until <code>gc_grace_seconds</code> (default 10 days) passes and compaction removes them.', fix: '<ul><li>Use lightweight transactions (LWT, <code>IF NOT EXISTS</code>) only where you truly need them.</li><li>Use TTLs (time-to-live) instead of explicit deletes.</li><li>Avoid queue-like tables.</li></ul>' }
  ],
  scenarios: [
    { title: 'IoT ingest throttles on DynamoDB at midnight',
      symptom: 'Every night from 00:00, writes fail for a few minutes with <code>ProvisionedThroughputExceededException</code>. Yet table-level consumed capacity is far below provisioned.',
      diagnose: '-- CloudWatch Contributor Insights:\n-- one partition key, 2026-12-02, takes almost all writes',
      cause: 'The table used <code>date</code> as partition key and <code>device#ts</code> as sort key, so “all readings for a day” was one query. But then every device writes to the same partition.',
      fix: '<ul><li>Write-shard the key (<code>date#0..19</code> by a hash of the device id). The daily report queries the 20 shards in parallel.</li><li>Or key by <code>device_id</code>, and build the daily view with a GSI or a stream into analytics.</li></ul>',
      fixCode: `String pk = day + "#" + Math.floorMod(deviceId.hashCode(), 20);
table.putItem(new Reading(pk, deviceId + "#" + ts, value));`, lang: 'java' },
    { title: 'Cassandra chat history: reads time out for big channels',
      symptom: 'p99 latency for “last 50 messages” on a few channels jumps to seconds. <code>nodetool tablehistograms</code> shows partitions over 1 GB, and compaction lags.',
      cause: 'The primary key was <code>PRIMARY KEY (channel_id, ts)</code>. Popular channels piled years of messages into one partition.',
      fix: '<ul><li>Migrate to <code>PRIMARY KEY ((channel_id, bucket), ts)</code> with a monthly or weekly bucket.</li><li>Backfill the old data.</li><li>Read the current bucket first, then earlier buckets until you have 50 rows.</li></ul>' },
    { title: 'Single-table design: the “new feature” query nobody modeled',
      symptom: 'Product asks for “all open orders across all customers, oldest first”. The team writes a Scan with a filter. Each call costs thousands of RCU and takes seconds.',
      cause: 'Single-table design optimizes for known access patterns. The new one matches neither PK/SK nor any GSI.',
      fix: 'Add a sparse GSI: only open orders carry <code>GSI1PK = "OPEN#" + shard</code> and <code>GSI1SK = createdAt</code>. Closing an order removes the attribute, so the order drops out of the index. Backfill with a one-off Scan or an export.' }
  ],
  puzzles: [
    { kind: 'concept', q: 'Which query does this table serve without <code>ALLOW FILTERING</code>?', code: "CREATE TABLE orders_by_customer (\n  customer_id uuid, order_date date, order_id uuid, total decimal,\n  PRIMARY KEY ((customer_id), order_date, order_id)\n) WITH CLUSTERING ORDER BY (order_date DESC, order_id ASC);", lang: 'text', options: ['WHERE order_date > \'2026-01-01\'', 'WHERE customer_id = ? AND order_date > \'2026-01-01\'', 'WHERE customer_id = ? AND order_id = ?', 'WHERE customer_id = ? AND total > 100'], answer: 1, explain: 'The query must pin the partition key by equality. It may restrict clustering columns only in their declared order, so a range on <code>order_date</code> is fine. Restricting <code>order_id</code> without <code>order_date</code> skips a clustering column. <code>total</code> is not a key column.' },
    { kind: 'concept', q: 'A DynamoDB table has an LSI. One customer’s items (same partition key) reach 10 GB. What happens on the next write for that customer?', options: ['DynamoDB splits the partition automatically', 'The write fails with an ItemCollectionSizeLimitExceededException', 'The LSI is dropped', 'Nothing; only GSIs have limits'], answer: 1, explain: 'With an LSI, the item collection (base items plus LSI entries for one PK) is capped at 10 GB. Tables without LSIs have no per-key size limit. That is one reason to prefer GSIs.' },
    { kind: 'concept', q: 'Why might a GSI query not return an item you wrote 50 ms ago?', options: ['GSIs only index items older than 1 s', 'GSIs are maintained asynchronously and only support eventually consistent reads', 'The item exceeds 400 KB', 'GSIs require a Scan'], answer: 1, explain: 'GSI updates usually arrive fast, but not synchronously. DynamoDB rejects <code>ConsistentRead=true</code> on a GSI.' },
    { kind: 'concept', q: 'You shard a hot DynamoDB key into <code>PK#0..PK#9</code>. What is the cost?', options: ['Writes become strongly consistent', 'Reads for that logical key must query all 10 shards and merge', 'The table needs an LSI', 'Items must be under 1 KB'], answer: 1, explain: 'Write sharding spreads writes across partitions. The price is a read that queries every shard and merges (scatter-gather). Choose the shard count from the peak write rate per key.' },
    { kind: 'concept', q: 'In single-table design, why do keys look like <code>PK = "CUST#42"</code>, <code>SK = "ORDER#2026-12-01#9001"</code>?', options: ['DynamoDB requires string keys with #', 'Prefixes let several entity types share one partition, and the sort key prefix + date supports <code>begins_with</code> and range queries', 'It encrypts the key', 'It avoids the 400 KB limit'], answer: 1, explain: 'A <code>Query</code> on <code>PK = CUST#42</code> with <code>begins_with(SK, "ORDER#2026")</code> fetches one customer’s 2026 orders. The customer profile (<code>SK = "PROFILE"</code>) lives in the same item collection.' },
    { kind: 'concept', q: 'Cassandra table for “last N readings per sensor”: which primary key is best for a sensor writing 1 reading/second for years?', options: ['PRIMARY KEY (sensor_id, ts)', 'PRIMARY KEY ((sensor_id, day), ts) with ts DESC', 'PRIMARY KEY (ts, sensor_id)', 'PRIMARY KEY ((day), sensor_id, ts)'], answer: 1, explain: '<ul><li>B: 86,400 rows per day per partition stays small, and a read is one slice of the current day.</li><li>A grows without bound.</li><li>C makes every timestamp its own partition, so no range reads.</li><li>D puts all sensors for a day on one hot partition.</li></ul>' }
  ],
  interview: [
    { q: 'Walk me through modeling a new feature in Cassandra.', a: '<ol><li>List the access patterns with their filters, sort order and volumes.</li><li>For each one, take the partition key from the equality filter: high cardinality, bounded size, even load. Take clustering columns from the range and sort needs.</li><li>Denormalize: one table per query, written together. Use a logged batch only for atomicity across tables, not for speed.</li><li>Estimate partition size (rows × row size). Add a time bucket if needed.</li><li>Choose consistency levels, TTLs and a compaction strategy (TWCS, time-window compaction, for time series).</li></ol>', lvl: 'core' },
    { q: 'Partition key vs clustering key vs primary key in Cassandra?', a: '<ul><li>The <b>primary key</b> is the full key: <code>((partition columns), clustering columns)</code>.</li><li>The <b>partition key</b> is hashed by the partitioner (Murmur3) into a token. The token decides which replicas own the data.</li><li><b>Clustering columns</b> sort rows within the partition on disk and make each row unique.</li></ul><p>A query must give the full partition key by equality. It can restrict clustering columns as a prefix, with a range only on the last one restricted.</p>', lvl: 'core' },
    { q: 'What is a hot partition and how do you fix it in DynamoDB?', a: '<p>One partition-key value gets more traffic than a partition can serve (3,000 RCU / 1,000 WCU per second). Fixes:</p><ul><li>A better key with higher cardinality.</li><li>Write sharding with a random or calculated suffix, plus parallel reads.</li><li>Caching hot reads with DynamoDB Accelerator (DAX).</li><li>A sharded counter instead of one counter item.</li></ul><p>Adaptive capacity and split-for-heat help with uneven load, but not with one extremely hot item.</p>', fu: 'How do you find it? (CloudWatch Contributor Insights for DynamoDB shows the most accessed and most throttled keys.)', lvl: 'core' },
    { q: 'GSI vs LSI?', a: '<ul><li><b>LSI</b>: same partition key, different sort key. You must create it with the table, and a table can have at most 5. It supports strongly consistent reads and shares the base table’s throughput. It imposes the 10 GB item-collection limit.</li><li><b>GSI</b>: any partition and sort key, and you can add it later. Default quota: 20 per table. Eventually consistent reads only. It has its own capacity: an under-provisioned GSI throttles writes to the base table.</li></ul>', lvl: 'core' },
    { q: 'What is single-table design and when would you avoid it?', a: '<p>All entity types live in one table with generic <code>PK</code>/<code>SK</code> attributes (plus <code>GSI1PK</code>/<code>GSI1SK</code> and so on). Related items share a partition, so one <code>Query</code> fetches a customer plus their orders, with no join. It minimizes round trips for well-known access patterns.</p><p>Avoid it when access patterns still change, when analytics needs a clean schema, or when the team is new to DynamoDB. Several tables are easier to reason about and still work fine. AWS now presents both as valid.</p>', lvl: 'deep' },
    { q: 'How do you size Cassandra partitions?', a: '<p>Size ≈ rows per partition × average row size, plus overhead. Stay well below ~100 MB, and far below the 2-billion-cell cap. For time series, pick the bucket period from the write rate. At 1 KB rows and 10 rows/s, a day is ~860 MB, so bucket by hour. Monitor with <code>nodetool tablehistograms</code> and the large-partition warnings in the logs.</p>', lvl: 'deep' },
    { q: 'How do you support a query that is not in the model?', a: '<p>In order of preference:</p><ul><li>Add a new table or GSI and backfill it (Spark, DynamoDB export, or a one-off scan).</li><li>Use SAI (Cassandra 5.0+) for moderate selectivity within a partition, or with modest fan-out.</li><li>Stream changes (CDC, change data capture, or DynamoDB Streams) to a search engine or warehouse for ad-hoc and analytical queries.</li></ul><p>Do not run scans on the online request path.</p>', lvl: 'core' },
    { q: 'How are multi-table writes kept consistent in Cassandra?', a: '<p>A <b>logged batch</b> first writes to a batch log, which guarantees that all statements eventually apply. It provides no isolation: a reader can see one table updated and the other not yet. Batches across many partitions are slow. Use them for atomicity, not throughput. For conditional updates within one partition, use LWT. DynamoDB has <code>TransactWriteItems</code>: up to 100 actions, fully ACID (atomic, consistent, isolated, durable), at twice the write cost.</p>', lvl: 'deep' },
    { q: 'DynamoDB costs: what drives them in a design?', a: '<ul><li>Item size: one RCU per 4 KB read, one WCU per 1 KB written.</li><li>Strong vs eventual reads: eventual costs half.</li><li>Transactions: 2×.</li><li>GSIs: each write that touches a projected attribute is written again to every such GSI.</li><li>Scans.</li></ul><p>Keep items small, project only what GSIs need, use sparse indexes, and prefer <code>Query</code> to <code>Scan</code>.</p>', lvl: 'core' },
    { q: 'When would you choose Postgres instead?', a: '<p>Choose Postgres when access patterns are unknown or change often. Also when you need ad-hoc joins and aggregates or multi-row transactions, or when the write rate fits one primary (often tens of thousands of writes/s). Wide-column stores win for very high, predictable write rates, writes in several regions at once (multi-region active-active) and linear horizontal scale. See <a href="sql-vs-nosql.html">SQL vs NoSQL</a> and <a href="sharding-strategies.html">sharding strategies</a>.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'CQL: one table per query', lang: 'text', code: `-- Q1: messages in a channel, newest first
CREATE TABLE messages_by_channel (
  channel_id uuid,
  bucket     text,          -- 'yyyy-MM' keeps partitions bounded
  ts         timeuuid,
  author_id  uuid,
  body       text,
  PRIMARY KEY ((channel_id, bucket), ts)
) WITH CLUSTERING ORDER BY (ts DESC)
  AND compaction = {'class': 'TimeWindowCompactionStrategy',
                    'compaction_window_unit': 'DAYS', 'compaction_window_size': 7};

-- Q2: messages by author (same data, different key)
CREATE TABLE messages_by_author (
  author_id uuid, bucket text, ts timeuuid, channel_id uuid, body text,
  PRIMARY KEY ((author_id, bucket), ts)
) WITH CLUSTERING ORDER BY (ts DESC);

SELECT * FROM messages_by_channel
WHERE channel_id = ? AND bucket = '2026-12' LIMIT 50;`, note: 'If the two tables must not diverge, write both in a logged batch. The batch gives atomicity, not isolation.' },
    { title: 'Spring Data Cassandra', lang: 'java', code: `@Table("messages_by_channel")
public record Message(
    @PrimaryKeyColumn(name = "channel_id", ordinal = 0, type = PrimaryKeyType.PARTITIONED) UUID channelId,
    @PrimaryKeyColumn(name = "bucket", ordinal = 1, type = PrimaryKeyType.PARTITIONED) String bucket,
    @PrimaryKeyColumn(name = "ts", ordinal = 2, type = PrimaryKeyType.CLUSTERED,
                      ordering = Ordering.DESCENDING) UUID ts,
    UUID authorId,
    String body) {}

public interface MessageRepo extends CassandraRepository<Message, MapId> {
  // derived query: partition key by equality, slice of the clustering column
  Slice<Message> findByChannelIdAndBucket(UUID channelId, String bucket, Pageable page);
}`, note: 'Spring Data Cassandra will not create tables for queries you did not model. A derived query on a non-key column fails, or needs <code>@AllowFiltering</code>, which is the warning sign. See <a href="../spring/spring-data.html">Spring Data</a>.' },
    { title: 'DynamoDB Enhanced Client: single table + GSI', lang: 'java', code: `@DynamoDbBean
public class Item {
  private String pk, sk, gsi1pk, gsi1sk, status;
  @DynamoDbPartitionKey public String getPk() { return pk; }
  @DynamoDbSortKey      public String getSk() { return sk; }
  @DynamoDbSecondaryPartitionKey(indexNames = "GSI1") public String getGsi1pk() { return gsi1pk; }
  @DynamoDbSecondarySortKey(indexNames = "GSI1")      public String getGsi1sk() { return gsi1sk; }
  // setters omitted
}

DynamoDbTable<Item> table = enhanced.table("app", TableSchema.fromBean(Item.class));

// customer 42's orders in 2026 (one partition, sort-key prefix)
var q = QueryConditional.sortBeginsWith(
    Key.builder().partitionValue("CUST#42").sortValue("ORDER#2026").build());
table.query(r -> r.queryConditional(q).consistentRead(true))
     .items().forEach(System.out::println);

// open orders across customers: sparse GSI, eventually consistent
table.index("GSI1").query(r -> r.queryConditional(
    QueryConditional.keyEqualTo(Key.builder().partitionValue("OPEN#3").build())));`, note: 'Only items that have <code>gsi1pk</code> appear in GSI1 (a sparse index). <code>consistentRead(true)</code> is not allowed on a GSI.' }
  ]
});
