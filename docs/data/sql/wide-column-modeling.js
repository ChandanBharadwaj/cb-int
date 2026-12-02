IA.register({
  track: 'sql',
  slug: 'wide-column-modeling',
  title: 'Cassandra & DynamoDB modeling',
  tagline: 'In a wide-column or key-value store you do not design tables and then write queries. You <b>list the queries, then design one key layout per query</b>: a partition key that spreads load and a clustering / sort key that gives you the order you read in.',
  tldr: {
    problem: 'A relational schema ported to Cassandra or DynamoDB works in the demo, then hits unmodelled queries (scans, <code>ALLOW FILTERING</code>), hot partitions that throttle, and partitions that grow until reads time out.',
    model: 'Every read must be answerable by <b>one partition</b> (equality on the partition key) and a <b>contiguous slice</b> of it (range on the clustering / sort key). Data is duplicated across tables or indexes so that each access pattern has its own key layout.',
    hook: 'The primary key is two things at once: <code>PRIMARY KEY ((tenant, day), ts)</code> — the inner parentheses decide <i>where</i> data lives, the rest decides <i>in what order</i>.',
    facts: [
      { v: '400 KB', l: 'maximum DynamoDB item size, attribute names included' },
      { v: '10 GB', l: 'DynamoDB limit per item collection (one partition-key value) on a table that has an LSI' },
      { v: '~100 MB', l: 'common Cassandra guidance for a maximum partition size (hard cap: 2 billion cells)' }
    ]
  },
  intro: {
    what: 'Cassandra and DynamoDB spread data across many servers by hashing a <b>partition key</b>. All rows with the same partition key live together, sorted by a <b>clustering key</b> (Cassandra) or <b>sort key</b> (DynamoDB). Reading one partition, or a range inside it, is fast. Anything else — filtering by a non-key column, joining, sorting differently — is slow or not allowed. So you design the keys around the questions the app will ask.',
    analogy: { icon: '🗄️', title: 'A filing cabinet per question', text: 'Imagine a cabinet where each drawer is labelled with one customer (partition key) and the folders inside are in date order (clustering key). “Show Asha’s orders, newest first” is one drawer, read front to back. “All orders over $100 from any customer” means opening every drawer. If you need that question often, you build a second cabinet labelled by price band.' },
    steps: [
      { t: 'Write down the access patterns', d: '“Messages in a channel, newest first”, “orders for a customer in a date range”, “order by id”. Include the expected volume of each.' },
      { t: 'Pick the partition key from the equality filter', d: 'Whatever the query always pins to one value (channel_id, customer_id) becomes the partition key. It should have many distinct values and spread traffic evenly.' },
      { t: 'Pick the clustering / sort key from the order', d: 'Range filters and ORDER BY become clustering columns, so the result is a contiguous slice of the partition.', code: "CREATE TABLE messages_by_channel (\n  channel_id uuid, day date, ts timeuuid, author text, body text,\n  PRIMARY KEY ((channel_id, day), ts)\n) WITH CLUSTERING ORDER BY (ts DESC);", lang: 'text' },
      { t: 'Bound the partition', d: 'Add a time bucket (day, month) to the partition key if a partition could grow forever.' },
      { t: 'Duplicate for the next query', d: 'A second access pattern gets a second table (Cassandra) or a GSI / overloaded key (DynamoDB). Writes do more work so reads stay single-partition.' }
    ],
    terms: [
      ['partition key', 'Hashed to choose the node(s) or storage partition. Equality only.'],
      ['clustering / sort key', 'Orders rows inside a partition; supports ranges and prefixes.'],
      ['hot partition', 'One key value that receives a disproportionate share of traffic and hits a per-partition limit.'],
      ['GSI', 'DynamoDB Global Secondary Index: a separately partitioned copy with a different key; eventually consistent.'],
      ['LSI', 'DynamoDB Local Secondary Index: same partition key, alternative sort key; created with the table.'],
      ['single-table design', 'Putting several entity types in one DynamoDB table with generic keys (PK, SK) so related items share a partition.']
    ]
  },
  visual: {
    title: 'Access patterns → table designer',
    caption: 'Tick the queries your app needs. The designer derives a Cassandra table or DynamoDB key layout for each, merges those that share a key, and flags designs that would scan, grow without bound or create hot partitions.'
  },
  gotchas: [
    { trap: 'Filtering on a non-key column', code: "SELECT * FROM orders_by_customer\nWHERE status = 'SHIPPED' ALLOW FILTERING;", lang: 'text', why: 'Without the partition key, Cassandra must contact every token range and read every row. <code>ALLOW FILTERING</code> just silences the warning. DynamoDB’s equivalent is a <code>Scan</code> with a <code>FilterExpression</code>: you pay for every item read, not every item returned.', fix: 'Model the query: a table <code>orders_by_status_bucket</code> (Cassandra) or a GSI on <code>status#shard</code> (DynamoDB). Keep <code>ALLOW FILTERING</code> only for filters <i>within</i> a single partition.' },
    { trap: 'Unbounded partitions', why: 'A partition keyed by <code>sensor_id</code> alone grows forever. Large Cassandra partitions (hundreds of MB) cause GC pressure, slow repairs and compactions, and uneven node load. In DynamoDB a table with an LSI fails writes once an item collection reaches 10 GB.', fix: 'Add a time bucket: <code>PRIMARY KEY ((sensor_id, month), ts)</code>. Choose the bucket so a partition stays well under ~100 MB, and read recent buckets in order.' },
    { trap: 'Low-cardinality or skewed partition keys', why: 'Keys like <code>status</code>, <code>country</code> or <code>today</code> put most traffic on a few partitions. A DynamoDB partition serves at most 3,000 RCU and 1,000 WCU; adaptive capacity rebalances but cannot split a single hot key’s throughput forever.', fix: 'Use a high-cardinality key. For keys that are hot by nature, use write sharding: <code>PK = "2026-12-02#" + (hash % 10)</code> and query all 10 shards in parallel on read.' },
    { trap: 'Expecting strong reads from a GSI', why: 'GSIs are updated asynchronously and support only eventually consistent reads. Right after a write, the GSI query may not see it. GSI keys need not be unique either.', fix: 'Read from the base table (or an LSI, which supports <code>ConsistentRead</code>) when you need read-your-writes; design UX to tolerate GSI lag.' },
    { trap: 'Secondary indexes in Cassandra as a substitute for modelling', why: 'Legacy 2i indexes are local to each node, so a query by indexed value fans out to many nodes. They are poor on high- and very low-cardinality columns. Materialized views are flagged experimental and can drift from the base table.', fix: 'Prefer a denormalised query table written in the same (logged, if needed) batch. SAI (Cassandra 5.0) is better but still not a replacement for a partition-key query on hot paths.' },
    { trap: 'Big items and big rows', why: 'DynamoDB charges read/write units per 4 KB / 1 KB, so a 300 KB item costs ~75 RCU for one strongly consistent read. Every update rewrites the whole item. Items over 400 KB are rejected.', fix: 'Split large attributes into separate items (same PK, different SK) or store blobs in S3 with a pointer. Project only needed attributes into GSIs.' },
    { trap: 'Read-before-write patterns and deletes', why: 'Cassandra writes are blind upserts; reading to check existence costs a read and still races. Deletes create tombstones that reads must skip until <code>gc_grace_seconds</code> (default 10 days) and compaction remove them.', fix: 'Use LWT (<code>IF NOT EXISTS</code>) only where you truly need it, TTLs instead of explicit deletes, and avoid queue-like tables.' }
  ],
  scenarios: [
    { title: 'IoT ingest throttles on DynamoDB at midnight',
      symptom: '<code>ProvisionedThroughputExceededException</code> on writes every night from 00:00 for a few minutes, while table-level consumed capacity is far below provisioned.',
      diagnose: 'CloudWatch Contributor Insights shows one partition key, <code>2026-12-02</code>, taking almost all writes.',
      cause: 'The table was keyed by <code>date</code> (PK) and <code>device#ts</code> (SK) so “all readings for a day” was one query. Every device writes to the same partition.',
      fix: 'Write-shard the key (<code>date#0..19</code> by hash of device id) and query the 20 shards in parallel for the daily report; or key by <code>device_id</code> and build the daily view with a GSI or a stream into analytics.',
      fixCode: `String pk = day + "#" + Math.floorMod(deviceId.hashCode(), 20);
table.putItem(new Reading(pk, deviceId + "#" + ts, value));`, lang: 'java' },
    { title: 'Cassandra chat history: reads time out for big channels',
      symptom: 'p99 for “last 50 messages” on a few channels jumps to seconds; <code>nodetool tablehistograms</code> shows partitions over 1 GB; compaction lags.',
      cause: 'The primary key was <code>PRIMARY KEY (channel_id, ts)</code>. Popular channels accumulated years of messages in one partition.',
      fix: 'Migrate to <code>PRIMARY KEY ((channel_id, bucket), ts)</code> with a monthly or weekly bucket, backfill, and read the current bucket first, falling back to earlier buckets until 50 rows are found.' },
    { title: 'Single-table design: the “new feature” query nobody modelled',
      symptom: 'Product asks for “all open orders across all customers, oldest first”. The team writes a Scan with a filter; it costs thousands of RCU per call and takes seconds.',
      cause: 'Single-table design optimises for known access patterns. The new one does not match PK/SK or any GSI.',
      fix: 'Add a sparse GSI: only open orders carry <code>GSI1PK = "OPEN#" + shard</code>, <code>GSI1SK = createdAt</code>. Closing an order removes the attribute, so it drops out of the index. Backfill via a one-off Scan or export.' }
  ],
  puzzles: [
    { kind: 'concept', q: 'Which query does this table serve without <code>ALLOW FILTERING</code>?', code: "CREATE TABLE orders_by_customer (\n  customer_id uuid, order_date date, order_id uuid, total decimal,\n  PRIMARY KEY ((customer_id), order_date, order_id)\n) WITH CLUSTERING ORDER BY (order_date DESC, order_id ASC);", lang: 'text', options: ['WHERE order_date > \'2026-01-01\'', 'WHERE customer_id = ? AND order_date > \'2026-01-01\'', 'WHERE customer_id = ? AND order_id = ?', 'WHERE customer_id = ? AND total > 100'], answer: 1, explain: 'The partition key must be pinned by equality, and clustering columns may be restricted only in order (a range on <code>order_date</code> is fine). Restricting <code>order_id</code> without <code>order_date</code> skips a clustering column, and <code>total</code> is not a key column.' },
    { kind: 'concept', q: 'A DynamoDB table has an LSI. One customer’s items (same partition key) reach 10 GB. What happens on the next write for that customer?', options: ['DynamoDB splits the partition automatically', 'The write fails with an ItemCollectionSizeLimitExceededException', 'The LSI is dropped', 'Nothing; only GSIs have limits'], answer: 1, explain: 'With an LSI, the item collection (base items + LSI entries for one PK) is capped at 10 GB. Tables without LSIs have no per-key size limit, which is one reason to prefer GSIs.' },
    { kind: 'concept', q: 'Why might a GSI query not return an item you wrote 50 ms ago?', options: ['GSIs only index items older than 1 s', 'GSIs are maintained asynchronously and only support eventually consistent reads', 'The item exceeds 400 KB', 'GSIs require a Scan'], answer: 1, explain: 'GSI propagation is usually fast but not synchronous. <code>ConsistentRead=true</code> is rejected on a GSI.' },
    { kind: 'concept', q: 'You shard a hot DynamoDB key into <code>PK#0..PK#9</code>. What is the cost?', options: ['Writes become strongly consistent', 'Reads for that logical key must query all 10 shards and merge', 'The table needs an LSI', 'Items must be under 1 KB'], answer: 1, explain: 'Write sharding spreads writes across partitions at the cost of a scatter-gather read. Choose the shard count from the peak write rate per key.' },
    { kind: 'concept', q: 'In single-table design, why do keys look like <code>PK = "CUST#42"</code>, <code>SK = "ORDER#2026-12-01#9001"</code>?', options: ['DynamoDB requires string keys with #', 'Prefixes let several entity types share one partition, and the sort key prefix + date supports <code>begins_with</code> and range queries', 'It encrypts the key', 'It avoids the 400 KB limit'], answer: 1, explain: 'A <code>Query</code> on <code>PK = CUST#42</code> with <code>begins_with(SK, "ORDER#2026")</code> fetches one customer’s 2026 orders; the customer profile (<code>SK = "PROFILE"</code>) lives in the same item collection.' },
    { kind: 'concept', q: 'Cassandra table for “last N readings per sensor”: which primary key is best for a sensor writing 1 reading/second for years?', options: ['PRIMARY KEY (sensor_id, ts)', 'PRIMARY KEY ((sensor_id, day), ts) with ts DESC', 'PRIMARY KEY (ts, sensor_id)', 'PRIMARY KEY ((day), sensor_id, ts)'], answer: 1, explain: '86,400 rows/day per partition stays small, reads are one slice of the current day. Option A grows unbounded; C makes every timestamp its own partition (no range reads); D puts all sensors for a day on one hot partition.' }
  ],
  interview: [
    { q: 'Walk me through modelling a new feature in Cassandra.', a: '<ol><li>List access patterns with their filters, sort order and volumes.</li><li>For each, choose the partition key from the equality filter (high cardinality, bounded size, even load) and clustering columns from range/sort needs.</li><li>Denormalise: one table per query, written together (logged batch only for atomicity across tables, not speed).</li><li>Estimate partition size (rows × row size) and add a time bucket if needed.</li><li>Choose consistency levels and TTL/compaction strategy (TWCS for time series).</li></ol>', lvl: 'core' },
    { q: 'Partition key vs clustering key vs primary key in Cassandra?', a: '<p>The primary key is the full key: <code>((partition columns), clustering columns)</code>. The partition key is hashed by the partitioner (Murmur3) to a token that decides which replicas own the data. Clustering columns sort rows within the partition on disk and make the row unique. Queries must give the full partition key by equality and can restrict clustering columns as a prefix, with a range on the last one restricted.</p>', lvl: 'core' },
    { q: 'What is a hot partition and how do you fix it in DynamoDB?', a: '<p>A single partition-key value receiving more traffic than one partition can serve (3,000 RCU / 1,000 WCU). Fixes: a better key with higher cardinality; write sharding with a random or calculated suffix plus parallel reads; caching hot reads with DAX; moving counters to a sharded counter. Adaptive capacity and split-for-heat help with uneven but not single-item extremes.</p>', fu: 'How do you find it? (CloudWatch Contributor Insights for DynamoDB shows the most accessed and throttled keys.)', lvl: 'core' },
    { q: 'GSI vs LSI?', a: '<ul><li><b>LSI</b>: same partition key, different sort key; must be created with the table; max 5; supports strongly consistent reads; shares the base table’s throughput; imposes the 10 GB item-collection limit.</li><li><b>GSI</b>: any partition and sort key; can be added later; default quota 20 per table; eventually consistent only; has its own capacity (an under-provisioned GSI back-pressures and throttles base-table writes).</li></ul>', lvl: 'core' },
    { q: 'What is single-table design and when would you avoid it?', a: '<p>All entity types in one table with generic <code>PK</code>/<code>SK</code> (and <code>GSI1PK</code>/<code>GSI1SK</code>…) attributes. Related items share a partition so one <code>Query</code> fetches a customer plus their orders, replacing joins. It minimises round trips for well-known access patterns. Avoid it when access patterns are still changing, when analytics needs a clean schema, or when the team is new to DynamoDB: several tables are easier to reason about and still fine. AWS now presents both as valid.</p>', lvl: 'deep' },
    { q: 'How do you size Cassandra partitions?', a: '<p>Rows per partition × average row size, plus overhead. Aim to stay well below ~100 MB (and far below the 2 billion cell cap). For time series, bucket by a period chosen from the write rate: at 1 KB rows and 10 rows/s, a day is ~860 MB, so bucket by hour. Monitor with <code>nodetool tablehistograms</code> and large-partition warnings in logs.</p>', lvl: 'deep' },
    { q: 'How do you support a query that is not in the model?', a: '<p>Options in order of preference: add a new table/GSI and backfill (Spark, DynamoDB export, or a one-off scan); use SAI (Cassandra 5.0) for moderate selectivity within a partition or with reasonable fan-out; stream changes (CDC, DynamoDB Streams) to a search engine or warehouse for ad-hoc and analytical queries. Do not run scans on the online path.</p>', lvl: 'core' },
    { q: 'How are multi-table writes kept consistent in Cassandra?', a: '<p>A <b>logged batch</b> guarantees that all statements eventually apply (it writes to a batch log first) but provides no isolation: a reader can see one table updated and not the other. Batches across many partitions are slow; they are for atomicity, not throughput. For conditional updates within one partition use LWT. DynamoDB has <code>TransactWriteItems</code> (up to 100 actions, ACID, at twice the write cost).</p>', lvl: 'deep' },
    { q: 'DynamoDB costs: what drives them in a design?', a: '<p>Item size (RCU per 4 KB, WCU per 1 KB), strong vs eventual reads (eventual costs half), transactions (2×), GSIs (every write to a projected attribute is written again to each GSI), and scans. Keep items small, project only what GSIs need, use sparse indexes, and prefer <code>Query</code> to <code>Scan</code>.</p>', lvl: 'core' },
    { q: 'When would you choose Postgres instead?', a: '<p>When access patterns are not yet known or change often, when you need ad-hoc joins and aggregates, multi-row transactions, or when the write rate fits one primary (often tens of thousands of writes/s). Wide-column stores win for very high, predictable write rates, multi-region active-active writes and linear horizontal scale. See <a href="sql-vs-nosql.html">SQL vs NoSQL</a> and <a href="sharding-strategies.html">sharding strategies</a>.</p>', lvl: 'core' }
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
WHERE channel_id = ? AND bucket = '2026-12' LIMIT 50;`, note: 'Write both tables in a logged batch if they must not diverge; the batch gives atomicity, not isolation.' },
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
}`, note: 'Spring Data Cassandra will not invent tables for queries you did not model; a derived query on a non-key column fails or requires <code>@AllowFiltering</code>, which is the warning sign. See <a href="../spring/spring-data.html">Spring Data</a>.' },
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
