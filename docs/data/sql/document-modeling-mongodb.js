IA.register({
  track: 'sql',
  slug: 'document-modeling-mongodb',
  title: 'Document modeling & MongoDB',
  tagline: 'In a document database you model for <b>how the application reads and writes</b>, not for normal form. <b>Embed</b> what is read together and bounded; <b>reference</b> what is shared, large or unbounded. Then pick a <b>shard key</b> that spreads writes and keeps reads targeted, because changing it later is expensive.',
  lang: 'java',
  tldr: {
    problem: 'Schemas get copied from the relational world (one collection per table, joins via <code>$lookup</code> everywhere) or swing to the other extreme (one giant document with unbounded arrays). Both end in slow reads, 16 MB errors or scatter-gather queries.',
    model: 'A single-document write is atomic, so the document is the natural unit of consistency. Embed child data that belongs to one parent and is bounded; reference by id when data is shared, updated independently or grows without limit. Multi-document ACID transactions exist (4.0 replica sets, 4.2 sharded) but cost more.',
    hook: 'Ask three questions per relationship: <b>Is it read together? Is it bounded? Is it shared?</b> Read together + bounded + owned → embed. Otherwise reference.',
    facts: [
      { v: '16 MB', l: 'maximum BSON document size; larger blobs need GridFS or object storage' },
      { v: '4.0', l: 'MongoDB version that added multi-document ACID transactions on replica sets (4.2: sharded clusters)' },
      { v: 'w: majority', l: 'default write concern since MongoDB 5.0 for most deployments: acknowledged after a majority of voting members have it' }
    ]
  },
  intro: {
    what: '<b>MongoDB</b> stores data as <b>documents</b>: JSON-like objects (BSON) that can nest objects and arrays. Instead of splitting an order into <code>orders</code> and <code>order_items</code> tables and joining them, you can store the order with its items inside one document and load it in one read. The main design decision is what to put <b>inside</b> a document (embed) and what to keep in a separate collection and point to by id (reference).',
    analogy: { icon: '🗂️', title: 'A folder per case', text: 'A lawyer keeps everything about one case in one folder: fast to grab. But the client’s address is not photocopied into every folder; it lives in the client file and each case notes the client number.' },
    steps: [
      { t: 'List the access patterns', d: '“Show order with items”, “list a customer’s last 20 orders”, “update customer email”. Frequency and latency targets drive the design.' },
      { t: 'Embed owned, bounded children', d: 'Line items belong to one order and there are a handful: embed them. One read, one atomic write.', code: '{ _id: 1001, customerId: 7, status: "paid",\n  items: [ { sku: "A1", qty: 2, price: 30 } ],\n  shipTo: { city: "Oslo" } }', lang: 'json' },
      { t: 'Reference shared or unbounded data', d: 'The customer is shared by many orders and changes independently: store <code>customerId</code>. Comments on a viral post are unbounded: separate collection.' },
      { t: 'Duplicate deliberately (extended reference)', d: 'Copy the few fields you display (customer name) into the order if staleness is acceptable, and know who updates them.' },
      { t: 'Index and shard for the queries', d: 'Compound indexes follow equality → sort → range. A shard key with high cardinality that appears in most queries keeps them targeted to one shard.' }
    ],
    widget: 'document-modeling-mongodb-intro',
    terms: [
      ['BSON', 'Binary JSON with extra types (ObjectId, Date, Decimal128). Max 16 MB per document.'],
      ['embed', 'Store the related data inside the parent document.'],
      ['reference', 'Store only the related document’s <code>_id</code> and look it up separately (or with <code>$lookup</code>).'],
      ['aggregation pipeline', 'A list of stages (<code>$match</code>, <code>$group</code>, <code>$lookup</code>, …) that transform documents step by step.'],
      ['shard key', 'The field(s) that decide which shard holds each document.'],
      ['write concern', 'How many replica-set members must acknowledge a write before the client is told it succeeded.']
    ]
  },
  visual: {
    title: 'Embed vs reference: what a read and an update touch',
    caption: 'Switch between the embedded and referenced order/customer model, then run an operation. Highlighted documents are what MongoDB must read or write. Watch how “read order” and “customer changes email” trade places.'
  },
  playground: {
    setup: `
CREATE TABLE customer (id int PRIMARY KEY, doc jsonb NOT NULL);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int REFERENCES customer(id), doc jsonb NOT NULL);
CREATE INDEX orders_doc_gin ON orders USING gin (doc jsonb_path_ops);
INSERT INTO customer VALUES
 (7, '{"name":"Asha","email":"asha@old.example","tier":"gold"}'),
 (8, '{"name":"Ben","email":"ben@example.com","tier":"basic"}');
INSERT INTO orders VALUES
 (1001, 7, '{"status":"paid","customer":{"name":"Asha"},"items":[{"sku":"A1","qty":2,"price":30},{"sku":"B2","qty":1,"price":15}]}'),
 (1002, 7, '{"status":"shipped","customer":{"name":"Asha"},"items":[{"sku":"C3","qty":1,"price":120}]}'),
 (1003, 8, '{"status":"paid","customer":{"name":"Ben"},"items":[{"sku":"A1","qty":5,"price":30}]}');`,
    presets: [
      { label: 'find({status:"paid"})', sql: `-- db.orders.find({ status: "paid" })\nSELECT id, doc FROM orders WHERE doc @> '{"status":"paid"}' ORDER BY id;`, note: '<code>@&gt;</code> is JSONB containment, the closest analogue of a Mongo equality filter, and can use the GIN index.' },
      { label: '$unwind + $group', sql: `-- db.orders.aggregate([{ $unwind: "$items" },\n--   { $group: { _id: "$items.sku", qty: { $sum: "$items.qty" } } }])\nSELECT i->>'sku' AS sku, sum((i->>'qty')::int) AS qty\nFROM orders, jsonb_array_elements(doc->'items') i\nGROUP BY 1 ORDER BY 1;`, note: '<code>jsonb_array_elements</code> plays the role of <code>$unwind</code>.' },
      { label: '$lookup (reference)', sql: `-- db.orders.aggregate([{ $lookup: { from: "customer", localField: "customerId",\n--   foreignField: "_id", as: "customer" } }])\nSELECT o.id, c.doc->>'email' AS email, o.doc->>'status' AS status\nFROM orders o JOIN customer c ON c.id = o.customer_id ORDER BY o.id;`, note: 'In Postgres the “reference” side is just a join with a real foreign key.' },
      { label: '$push to embedded array', sql: `-- db.orders.updateOne({ _id: 1003 }, { $push: { items: { sku: "D4", qty: 1, price: 9 } } })\nUPDATE orders SET doc = jsonb_set(doc, '{items}', (doc->'items') || '{"sku":"D4","qty":1,"price":9}')\nWHERE id = 1003 RETURNING doc->'items';`, note: 'Unlike Mongo’s in-place <code>$push</code>, Postgres writes a new row version of the whole JSONB value (MVCC).' },
      { label: 'Fan-out update of copied field', sql: `-- Customer 7 renamed: every order that embedded the name must change\nUPDATE orders SET doc = jsonb_set(doc, '{customer,name}', '"Asha K."')\nWHERE customer_id = 7 RETURNING id, doc->'customer';`, note: 'The cost of duplicating data: one logical change, many document writes.' },
      { label: 'Read order + total', sql: `SELECT id, doc->>'status' AS status,\n  (SELECT sum((i->>'qty')::int * (i->>'price')::numeric) FROM jsonb_array_elements(doc->'items') i) AS total\nFROM orders WHERE id = 1001;`, note: 'Embedded items: one row read, no join.' }
    ]
  },
  gotchas: [
    { trap: 'Unbounded arrays', code: '// every comment pushed into the post\ndb.posts.updateOne({ _id: p }, { $push: { comments: c } })', lang: 'js', why: 'The document grows on every write, each update rewrites and re-replicates a bigger document, array indexes (multikey) grow, and eventually the write fails at 16 MB.', fix: 'Put children in their own collection with the parent id and an index; or the <b>bucket pattern</b> (one doc per post per N comments); or keep only the latest N embedded with <code>$push: { $each: [c], $slice: -20 }</code>.' },
    { trap: 'Modelling one collection per table and <code>$lookup</code>-ing everything', why: '<code>$lookup</code> is a per-document join done in the aggregation engine. Doing it on every hot read gives you relational cost without relational optimizer, constraints or foreign keys. On sharded clusters, the joined (<code>from</code>) collection could only be unsharded before 5.1.', fix: 'Embed data read together. Use <code>$lookup</code> for occasional and analytical reads. If almost every query is a join, Postgres may be the better fit.' },
    { trap: 'Embedding shared, mutable data', why: 'Copying the customer’s email into every order means a change must update thousands of documents, and readers see a mix of old and new until it finishes.', fix: 'Reference shared entities. Copy only fields that are effectively immutable or that you <i>want</i> as a historical snapshot (shipping address at time of order).' },
    { trap: 'A monotonically increasing shard key (ObjectId, timestamp)', why: 'With a ranged shard key every new insert goes to the chunk holding the max value, so one shard takes all writes (hot shard) while the balancer moves chunks behind it.', fix: 'Use a high-cardinality key that spreads writes and matches queries, e.g. <code>{ customerId: 1, orderDate: 1 }</code>, or a hashed shard key when you only need even distribution (range queries then scatter).' },
    { trap: 'Assuming the default read sees your write', why: 'Reading from a secondary (<code>readPreference: secondary</code>) can return stale data, and <code>readConcern: local</code> can return data later rolled back after a failover.', fix: 'Read from the primary, or use causally consistent sessions with <code>w: majority</code> + <code>readConcern: majority</code> for read-your-writes across members.' },
    { trap: 'Long or large multi-document transactions', why: 'Transactions hold WiredTiger snapshots and locks; by default they are aborted after 60 s (<code>transactionLifetimeLimitSeconds</code>), and they cost more than single-document writes, especially across shards.', fix: 'Design so most invariants live in one document. Keep transactions short, retry on <code>TransientTransactionError</code>, and avoid touching many shards.' }
  ],
  scenarios: [
    { title: 'Writes fail: “BSONObjectTooLarge”',
      symptom: 'A popular device’s telemetry updates start erroring; other devices are fine.',
      cause: 'Each reading was <code>$push</code>ed into a single <code>device</code> document. After months it reached 16 MB.',
      fix: 'Bucket pattern: one document per device per hour (<code>{deviceId, hour, readings: [...], count}</code>), or MongoDB time-series collections (5.0+). Migrate by splitting the array in a background job.' },
    { title: 'Order history page is slow after sharding',
      symptom: '“Last 20 orders for customer 7” went from 5 ms to 300 ms after moving to 6 shards.',
      diagnose: '<code>explain()</code> shows <code>SHARD_MERGE</code> across all 6 shards.',
      cause: 'The shard key was hashed <code>_id</code>. The query filters on <code>customerId</code>, which is not in the shard key, so mongos broadcasts it to every shard.',
      fix: 'Shard on <code>{ customerId: 1, _id: 1 }</code> (or <code>customerId</code> hashed if customers are many and even). Since 5.0 <code>reshardCollection</code> can change the key online, at a cost; 4.4 can only refine it by adding suffix fields.' },
    { title: 'Customer sees an order “disappear” after a failover',
      symptom: 'The API returned 201 Created, the order was shown, then after a primary election it is gone.',
      cause: 'The app wrote with <code>w: 1</code>. The old primary acknowledged, crashed before replicating, and the write was rolled back when it rejoined.',
      fix: 'Use <code>w: "majority"</code> (default since 5.0 unless arbiters change it) with <code>j: true</code> for important writes, and <code>readConcern: "majority"</code> for reads that must not see rolled-back data.' }
  ],
  puzzles: [
    { kind: 'concept', q: 'A blog post has up to ~10 tags and potentially 500,000 comments. Best model?', options: ['Embed both', 'Embed tags, reference comments (separate collection keyed by postId)', 'Reference both', 'Embed comments, reference tags'], answer: 1, explain: 'Tags are small, bounded and read with the post. Comments are unbounded and paged independently.' },
    { kind: 'concept', q: 'Which write is atomic in MongoDB without a transaction?', options: ['Updating an order and decrementing stock in another collection', 'Updating two fields and pushing to an array in the same document', 'Updating all orders of a customer with updateMany', 'Inserting into two collections'], answer: 1, explain: 'A single-document write is atomic, including embedded arrays and subdocuments. <code>updateMany</code> is atomic per document only.' },
    { kind: 'predict', q: 'In the playground, how many rows does this return?', code: `SELECT id FROM orders WHERE doc @> '{"items":[{"sku":"A1"}]}';`, lang: 'sql', options: ['0', '1', '2', '3'], answer: 2, explain: 'Array containment matches if any element contains <code>{"sku":"A1"}</code>: orders 1001 and 1003. This mirrors Mongo’s <code>{ "items.sku": "A1" }</code>.' },
    { kind: 'concept', q: 'Which shard key is most likely to create a hot shard for inserts?', options: ['<code>{ customerId: "hashed" }</code>', '<code>{ createdAt: 1 }</code>', '<code>{ tenantId: 1, orderId: 1 }</code> with many tenants', '<code>{ _id: "hashed" }</code>'], answer: 1, explain: 'A ranged monotonically increasing key sends every new document to the last chunk.' },
    { kind: 'concept', q: 'What does <code>w: "majority"</code> guarantee?', options: ['The write is on every member', 'The write is acknowledged once a majority of voting members have applied it, so it survives a failover', 'The write is fsynced on the primary only', 'Reads from any secondary see it immediately'], answer: 1, explain: 'Majority-acknowledged writes will not be rolled back by an election. Secondaries may still lag; read concern controls what reads see.' },
    { kind: 'concept', q: 'Aggregation pipeline order: which is usually best for performance?', options: ['<code>$lookup</code> → <code>$match</code> → <code>$group</code>', '<code>$match</code> → <code>$lookup</code> → <code>$group</code>', '<code>$group</code> → <code>$match</code> → <code>$lookup</code>', 'Order does not matter'], answer: 1, explain: 'Filter first so an index can be used and fewer documents flow into the expensive join. The optimizer moves some stages, but don’t rely on it.' },
    { kind: 'concept', q: 'Biggest difference between Postgres JSONB updates and Mongo <code>$set</code> on a nested field?', options: ['JSONB cannot be indexed', 'Postgres writes a new version of the whole row/JSONB value (MVCC; TOAST for large values), while WiredTiger can apply small field updates more cheaply', 'Mongo writes are not atomic', 'There is no difference'], answer: 1, explain: 'Frequent small updates to large JSONB values cause write amplification and bloat in Postgres. Keep hot, changing fields as normal columns.' }
  ],
  interview: [
    { lvl: 'core', q: 'When do you embed and when do you reference?', a: '<p>Embed when the child is <b>owned</b> by one parent, <b>bounded</b> in size and usually <b>read together</b> (order lines, addresses). Reference when it is shared (customer, product), updated independently, unbounded (comments, events), or large. Middle ground: the extended-reference pattern copies a few display fields, and the subset pattern embeds the latest N items while the rest live elsewhere.</p>' },
    { lvl: 'core', q: 'What is the 16 MB limit and how do you avoid hitting it?', a: '<p>BSON documents are capped at 16 MB. You hit it with unbounded arrays, not normal entities. Avoid with separate collections, bucketing (one doc per time window or per N items), <code>$slice</code> on <code>$push</code>, time-series collections, and GridFS or object storage for files.</p>' },
    { lvl: 'core', q: 'Explain the aggregation pipeline.', a: '<p>An ordered list of stages, each transforming a stream of documents: <code>$match</code>, <code>$project</code>/<code>$set</code>, <code>$unwind</code>, <code>$group</code>, <code>$sort</code>, <code>$lookup</code>, <code>$facet</code>, <code>$merge</code>/<code>$out</code>. Put <code>$match</code> and <code>$sort</code> early to use indexes. Each stage is limited to 100 MB RAM unless <code>allowDiskUse</code> (default true since 6.0). In a sharded cluster, early stages run on shards and later ones merge.</p>' },
    { lvl: 'core', q: 'Does MongoDB support transactions?', a: '<p>Single-document operations have always been atomic. Multi-document ACID transactions arrived in 4.0 for replica sets and 4.2 for sharded clusters, with snapshot isolation. They have a 60 s default lifetime, add latency and should be retried on <code>TransientTransactionError</code>. Good modelling keeps most invariants inside one document so transactions are the exception.</p>' },
    { lvl: 'core', q: 'Write concern vs read concern vs read preference?', a: '<ul><li><b>Write concern</b> (<code>w</code>, <code>j</code>, <code>wtimeout</code>): how many members must acknowledge. <code>majority</code> survives failover.</li><li><b>Read concern</b> (<code>local</code>, <code>available</code>, <code>majority</code>, <code>linearizable</code>, <code>snapshot</code>): which data a read may return with respect to durability.</li><li><b>Read preference</b> (<code>primary</code>, <code>secondary</code>, <code>nearest</code>…): which member serves the read.</li></ul><p>Causally consistent sessions combine majority reads/writes for read-your-writes.</p>' },
    { lvl: 'deep', q: 'How do you choose a shard key?', a: '<p>High cardinality, even write distribution, low frequency of any single value, and present in most queries so mongos can target one shard. Avoid monotonically increasing ranged keys. Compound keys like <code>{tenantId, orderId}</code> combine targeting and spread; hashed keys spread evenly but make range queries scatter. Changing it: <code>refineCollectionShardKey</code> (4.4) adds suffix fields; <code>reshardCollection</code> (5.0) rewrites the collection online.</p>', fu: 'What is a jumbo chunk? (A chunk that cannot be split because all its documents share one shard-key value.)' },
    { lvl: 'deep', q: 'How is an index on an array field different?', a: '<p>It becomes a <b>multikey</b> index: one index entry per array element. Queries like <code>{"items.sku": "A1"}</code> use it. A compound index can include at most one array field per document. Large arrays mean many index entries and slower writes.</p>' },
    { lvl: 'deep', q: 'MongoDB vs Postgres JSONB: when each?', a: '<p>Postgres JSONB gives documents inside a relational, transactional database: GIN indexes for containment, expression indexes on paths, joins and constraints alongside (see <a href="jsonb-full-text-search.html">JSONB &amp; full-text search</a>). It suits mostly-relational data with a flexible tail of attributes. MongoDB suits aggregate-oriented apps that need built-in horizontal sharding, partial in-place updates of large documents, change streams and a document-native driver. JSONB downsides: whole-value rewrites on update, no per-path statistics for the planner, TOAST for large values.</p>' },
    { lvl: 'deep', q: 'What schema validation does MongoDB offer?', a: '<p>Collections can have a <code>$jsonSchema</code> validator with <code>validationLevel</code> (strict/moderate) and <code>validationAction</code> (error/warn). Unique indexes enforce uniqueness (on sharded collections only if they include the shard key prefix). There are no foreign keys: referential integrity is the application’s job.</p>' },
    { lvl: 'deep', q: 'Name some common document patterns.', a: '<ul><li><b>Bucket</b>: group time-series or child items into fixed-size documents.</li><li><b>Extended reference</b>: copy frequently displayed fields of a referenced entity.</li><li><b>Subset</b>: embed the most recent N, store the rest separately.</li><li><b>Computed</b>: maintain totals on write instead of aggregating on read.</li><li><b>Outlier</b>: flag the rare huge document and overflow it to extra docs.</li><li><b>Schema versioning</b>: a <code>schemaVersion</code> field and lazy migration on read/write.</li></ul>' }
  ],
  code: [
    { title: 'Spring Data MongoDB: embedded vs referenced', lang: 'java', code: `@Document("orders")
@CompoundIndex(def = "{ 'customerId': 1, 'createdAt': -1 }")
public record Order(
    @Id String id,
    String customerId,                 // reference: customer is shared and mutable
    String customerName,               // extended reference: display copy, may be stale
    List<LineItem> items,              // embedded: owned, bounded, read with the order
    Instant createdAt,
    @Version Long version) {}

public record LineItem(String sku, int qty, BigDecimal price) {}

public interface OrderRepo extends MongoRepository<Order, String> {
  List<Order> findTop20ByCustomerIdOrderByCreatedAtDesc(String customerId);
}

// Atomic in-place update of one document
mongoTemplate.updateFirst(
    query(where("_id").is(orderId).and("status").is("NEW")),
    new Update().push("items", item).inc("itemCount", 1),
    Order.class);`, note: 'Avoid <code>@DBRef</code> for hot paths: it resolves each reference with an extra query.' },
    { title: 'Multi-document transaction', lang: 'java', code: `@Bean
MongoTransactionManager txManager(MongoDatabaseFactory f) { return new MongoTransactionManager(f); }

@Transactional   // needs a replica set (4.0+) or sharded cluster (4.2+)
public void placeOrder(Order o) {
  orders.save(o);
  for (LineItem li : o.items()) {
    var r = mongoTemplate.updateFirst(
        query(where("_id").is(li.sku()).and("stock").gte(li.qty())),
        new Update().inc("stock", -li.qty()), "inventory");
    if (r.getModifiedCount() == 0) throw new OutOfStockException(li.sku());
  }
}`, note: 'Configure <code>WriteConcern.MAJORITY</code> on the client for writes that must survive failover.' }
  ]
});
