IA.register({
  track: 'sql',
  slug: 'document-modeling-mongodb',
  title: 'Document modeling & MongoDB',
  tagline: 'In a document database you design around <b>how the app reads and writes</b>, not around normal form. <b>Embed</b> data that is read together and stays small. <b>Reference</b> data that is shared, large or grows without limit. Then pick a <b>shard key</b> that spreads writes and keeps reads on one shard, because changing it later is expensive.',
  lang: 'java',
  tldr: {
    problem: 'Teams often copy the relational schema: one collection per table, and a <code>$lookup</code> join on every read. Others build one giant document whose arrays never stop growing. The first gives slow reads. The second hits the 16 MB document limit or forces queries to ask every shard.',
    model: 'MongoDB writes one document atomically, so the document is the natural unit of consistency. Embed child data that belongs to one parent and stays small. Store a reference (the other document’s id) when data is shared, changes on its own, or grows without limit. Multi-document transactions with full ACID guarantees (Atomicity, Consistency, Isolation, Durability) exist since 4.0, but they cost more.',
    hook: 'Ask three questions per relationship: <b>Is it read together? Is it bounded? Is it shared?</b> Read together, bounded and owned by one parent → embed. Anything else → reference.',
    facts: [
      { v: '16 MB', l: 'maximum size of one BSON document. Larger files go to GridFS or object storage' },
      { v: '4.0', l: 'MongoDB version that added multi-document ACID transactions on replica sets (4.2 added sharded clusters)' },
      { v: 'w: majority', l: 'default write concern since MongoDB 5.0 for most deployments. The write is confirmed once most voting members have it' }
    ]
  },
  intro: {
    what: '<b>MongoDB</b> stores data as <b>documents</b>. A document is a JSON-like object, saved in a binary format called BSON (Binary JSON), that can nest objects and arrays. A relational design splits an order into <code>orders</code> and <code>order_items</code> tables and joins them. In MongoDB you can store the order and its items in one document and load it with one read. The main design decision is what goes <b>inside</b> a document (embed) and what lives in another collection, pointed to by id (reference).',
    analogy: { icon: '🗂️', title: 'A folder per case', text: 'A lawyer keeps everything about one case in one folder, so it is fast to grab. The client’s address is not photocopied into every folder. It lives in the client file, and each case folder notes the client number.' },
    steps: [
      { t: 'List the access patterns', d: 'Write down what the app does: “show an order with its items”, “list a customer’s last 20 orders”, “update a customer’s email”. How often each runs and how fast it must be drive the design.' },
      { t: 'Embed owned, bounded children', d: 'Line items belong to one order, and an order has only a handful. Embed them. Reading the order takes one read, and changing it takes one atomic write.', code: '{ _id: 1001, customerId: 7, status: "paid",\n  items: [ { sku: "A1", qty: 2, price: 30 } ],\n  shipTo: { city: "Oslo" } }', lang: 'json' },
      { t: 'Reference shared or unbounded data', d: 'Many orders share one customer, and the customer changes on its own schedule. Store only <code>customerId</code> in the order. A viral post can collect any number of comments, so comments get their own collection.' },
      { t: 'Copy a few fields on purpose (extended reference)', d: 'You may copy the few fields you display, such as the customer name, into the order. Do this only if a slightly stale copy is acceptable. Decide which code updates the copies.' },
      { t: 'Index and shard for the queries', d: 'In a compound index, put equality fields first, then sort fields, then range fields. A shard key is the field that decides which server holds a document. Pick one with many distinct values that appears in most queries, so each query goes to one shard.' }
    ],
    widget: 'document-modeling-mongodb-intro',
    terms: [
      ['BSON', 'Binary JSON: JSON plus extra types such as ObjectId, Date and Decimal128. A document can be at most 16 MB.'],
      ['embed', 'Store the related data inside the parent document.'],
      ['reference', 'Store only the related document’s <code>_id</code>. Fetch it with a second query or with <code>$lookup</code>.'],
      ['aggregation pipeline', 'A list of stages (<code>$match</code>, <code>$group</code>, <code>$lookup</code>, …). Each stage transforms the documents and passes them on.'],
      ['replica set', 'A group of servers holding copies of the same data. One primary takes writes; secondaries copy from it.'],
      ['shard key', 'The field(s) that decide which shard (server group) holds each document.'],
      ['write concern', 'How many replica-set members must confirm a write before the client hears it succeeded.']
    ]
  },
  visual: {
    title: 'Embed vs reference: what a read and an update touch',
    caption: 'Switch between the embedded and referenced model, then run an operation. Highlighted documents are the ones MongoDB must read or write. “Read order” and “customer changes email” swap costs between the two models.'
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
      { label: 'find({status:"paid"})', sql: `-- db.orders.find({ status: "paid" })\nSELECT id, doc FROM orders WHERE doc @> '{"status":"paid"}' ORDER BY id;`, note: '<code>@&gt;</code> tests JSONB containment (“does the left value contain the right one?”). It is the closest match to a Mongo equality filter, and it can use the GIN (Generalized Inverted Index) index.' },
      { label: '$unwind + $group', sql: `-- db.orders.aggregate([{ $unwind: "$items" },\n--   { $group: { _id: "$items.sku", qty: { $sum: "$items.qty" } } }])\nSELECT i->>'sku' AS sku, sum((i->>'qty')::int) AS qty\nFROM orders, jsonb_array_elements(doc->'items') i\nGROUP BY 1 ORDER BY 1;`, note: '<code>jsonb_array_elements</code> turns each array element into a row, like <code>$unwind</code>.' },
      { label: '$lookup (reference)', sql: `-- db.orders.aggregate([{ $lookup: { from: "customer", localField: "customerId",\n--   foreignField: "_id", as: "customer" } }])\nSELECT o.id, c.doc->>'email' AS email, o.doc->>'status' AS status\nFROM orders o JOIN customer c ON c.id = o.customer_id ORDER BY o.id;`, note: 'In Postgres the “reference” side is an ordinary join, backed by a real foreign key.' },
      { label: '$push to embedded array', sql: `-- db.orders.updateOne({ _id: 1003 }, { $push: { items: { sku: "D4", qty: 1, price: 9 } } })\nUPDATE orders SET doc = jsonb_set(doc, '{items}', (doc->'items') || '{"sku":"D4","qty":1,"price":9}')\nWHERE id = 1003 RETURNING doc->'items';`, note: 'Mongo’s <code>$push</code> logs and replicates only the change. Postgres writes a new version of the whole row, including the whole JSONB value (Multi-Version Concurrency Control, MVCC).' },
      { label: 'Fan-out update of copied field', sql: `-- Customer 7 renamed: every order that embedded the name must change\nUPDATE orders SET doc = jsonb_set(doc, '{customer,name}', '"Asha K."')\nWHERE customer_id = 7 RETURNING id, doc->'customer';`, note: 'This is the cost of copying data: one logical change becomes many document writes.' },
      { label: 'Read order + total', sql: `SELECT id, doc->>'status' AS status,\n  (SELECT sum((i->>'qty')::int * (i->>'price')::numeric) FROM jsonb_array_elements(doc->'items') i) AS total\nFROM orders WHERE id = 1001;`, note: 'Embedded items: one row read and no join.' }
    ]
  },
  gotchas: [
    { trap: 'Unbounded arrays', code: '// every comment pushed into the post\ndb.posts.updateOne({ _id: p }, { $push: { comments: c } })', lang: 'js', why: '<ul><li>The document grows on every write, so each update rewrites and replicates a bigger document.</li><li>An index on an array field (a multikey index) gets one entry per element, so it grows too.</li><li>At 16 MB the write fails.</li></ul>', fix: '<ul><li>Put children in their own collection, with the parent id and an index on it.</li><li>Or use the <b>bucket pattern</b>: one document per post per N comments.</li><li>Or keep only the latest N embedded with <code>$push: { $each: [c], $slice: -20 }</code>.</li></ul>' },
    { trap: 'Modeling one collection per table and <code>$lookup</code>-ing everything', why: '<code>$lookup</code> joins one document at a time inside the aggregation engine. On every hot read you pay join costs, but get no relational optimizer, constraints or foreign keys. Before 5.1, the joined (<code>from</code>) collection also could not be sharded.', fix: 'Embed data that is read together. Keep <code>$lookup</code> for occasional and analytical reads. If almost every query needs a join, Postgres may fit better.' },
    { trap: 'Embedding shared, mutable data', why: 'Say you copy the customer’s email into every order. One email change must then update thousands of documents. Until that finishes, readers see a mix of old and new values.', fix: 'Reference shared entities. Copy only fields that never really change, or that you <i>want</i> frozen as history (the shipping address at the time of the order).' },
    { trap: 'A shard key that only ever increases (ObjectId, timestamp)', why: 'With a ranged shard key, every new insert lands in the chunk (key range) that holds the highest value. One shard takes all the writes (a hot shard). The balancer, which moves chunks between shards, keeps falling behind.', fix: 'Use a key with many distinct values that spreads writes and matches queries, e.g. <code>{ customerId: 1, orderDate: 1 }</code>. If you only need even spread, use a hashed shard key; range queries then go to every shard.' },
    { trap: 'Assuming the default read sees your write', why: 'Secondaries copy from the primary with a delay. Reading from one (<code>readPreference: secondary</code>) can return stale data. <code>readConcern: local</code> can return a write that is later rolled back after a failover.', fix: 'Read from the primary. Or use causally consistent sessions with <code>w: majority</code> and <code>readConcern: majority</code>, which give read-your-writes across members.' },
    { trap: 'Long or large multi-document transactions', why: 'A transaction holds a snapshot and locks in WiredTiger, the storage engine. By default MongoDB aborts it after 60 s (<code>transactionLifetimeLimitSeconds</code>). Transactions cost more than single-document writes, and much more across shards.', fix: '<ul><li>Design so most rules live inside one document.</li><li>Keep transactions short.</li><li>Retry on <code>TransientTransactionError</code>.</li><li>Avoid touching many shards.</li></ul>' }
  ],
  scenarios: [
    { title: 'Writes fail: “BSONObjectTooLarge”',
      symptom: 'Telemetry updates for one popular device start failing. Other devices are fine.',
      cause: 'The app <code>$push</code>ed every reading into a single <code>device</code> document. After months, that document reached 16 MB.',
      fix: 'Use the bucket pattern: one document per device per hour (<code>{deviceId, hour, readings: [...], count}</code>). Or use MongoDB time-series collections (5.0+). Migrate by splitting the array in a background job.' },
    { title: 'Order history page is slow after sharding',
      symptom: '“Last 20 orders for customer 7” went from 5 ms to 300 ms after the move to 6 shards.',
      diagnose: '// explain() shows SHARD_MERGE across all 6 shards',
      cause: 'The shard key was hashed <code>_id</code>. The query filters on <code>customerId</code>, which is not in the shard key. So mongos, the query router, sends the query to every shard and merges the results.',
      fix: 'Shard on <code>{ customerId: 1, _id: 1 }</code>, or on hashed <code>customerId</code> if there are many customers of similar size. Since 5.0, <code>reshardCollection</code> changes the key online, but it copies the whole collection. 8.0 made resharding much faster. In 4.4 you can only refine the key by adding suffix fields.' },
    { title: 'Customer sees an order “disappear” after a failover',
      symptom: 'The API returned 201 Created and showed the order. After a new primary was elected, the order was gone.',
      cause: 'The app wrote with <code>w: 1</code>, so only the primary had to confirm. The old primary confirmed, then crashed before replicating. When it rejoined, MongoDB rolled the write back.',
      fix: 'Use <code>w: "majority"</code> with <code>j: true</code> (wait for the on-disk journal) for important writes. Majority is the default since 5.0 unless arbiters change it. Use <code>readConcern: "majority"</code> for reads that must never see rolled-back data.' }
  ],
  puzzles: [
    { kind: 'concept', q: 'A blog post has up to ~10 tags and possibly 500,000 comments. Best model?', options: ['Embed both', 'Embed tags, reference comments (separate collection keyed by postId)', 'Reference both', 'Embed comments, reference tags'], answer: 1, explain: 'Tags are few, bounded and read with the post. Comments have no limit and are paged on their own.' },
    { kind: 'concept', q: 'Which write is atomic in MongoDB without a transaction?', options: ['Updating an order and decrementing stock in another collection', 'Updating two fields and pushing to an array in the same document', 'Updating all orders of a customer with updateMany', 'Inserting into two collections'], answer: 1, explain: 'A write to one document is atomic, including its embedded arrays and subdocuments. <code>updateMany</code> is atomic only per document.' },
    { kind: 'predict', q: 'In the playground, how many rows does this return?', code: `SELECT id FROM orders WHERE doc @> '{"items":[{"sku":"A1"}]}';`, lang: 'sql', options: ['0', '1', '2', '3'], answer: 2, explain: 'Array containment matches if any element contains <code>{"sku":"A1"}</code>. Orders 1001 and 1003 match. This mirrors Mongo’s <code>{ "items.sku": "A1" }</code>.' },
    { kind: 'concept', q: 'Which shard key is most likely to create a hot shard for inserts?', options: ['<code>{ customerId: "hashed" }</code>', '<code>{ createdAt: 1 }</code>', '<code>{ tenantId: 1, orderId: 1 }</code> with many tenants', '<code>{ _id: "hashed" }</code>'], answer: 1, explain: 'With a ranged key that only increases, every new document goes to the last chunk, which lives on one shard.' },
    { kind: 'concept', q: 'What does <code>w: "majority"</code> guarantee?', options: ['The write is on every member', 'The write is acknowledged once a majority of voting members have it in their oplog, so it survives a failover', 'The write is fsynced on the primary only', 'Reads from any secondary see it immediately'], answer: 1, explain: 'An election will not roll back a majority-confirmed write. Secondaries may still lag: since MongoDB 8.0 the confirmation comes once the write is in the oplog, before they apply it. Read concern controls what reads see.' },
    { kind: 'concept', q: 'Aggregation pipeline order: which is usually fastest?', options: ['<code>$lookup</code> → <code>$match</code> → <code>$group</code>', '<code>$match</code> → <code>$lookup</code> → <code>$group</code>', '<code>$group</code> → <code>$match</code> → <code>$lookup</code>', 'Order does not matter'], answer: 1, explain: 'Filter first. Then <code>$match</code> can use an index, and fewer documents reach the expensive join. The optimizer reorders some stages, but do not rely on it.' },
    { kind: 'concept', q: 'Biggest difference between a Postgres JSONB update and a Mongo <code>$set</code> on a nested field?', options: ['JSONB cannot be indexed', 'Postgres writes a new version of the whole row/JSONB value (MVCC; TOAST for large values), while WiredTiger can apply small field updates more cheaply', 'Mongo writes are not atomic', 'There is no difference'], answer: 1, explain: 'In Postgres, frequent small updates to a large JSONB value rewrite the whole value each time. That multiplies write volume and leaves dead row versions (bloat). Keep hot, changing fields in normal columns.' }
  ],
  interview: [
    { lvl: 'core', q: 'When do you embed and when do you reference?', a: '<p>Embed when the child is <b>owned</b> by one parent, <b>bounded</b> in size and usually <b>read together</b> (order lines, addresses). Reference when the child is shared (customer, product), updated on its own, unbounded (comments, events) or large.</p><p>Two middle-ground patterns:</p><ul><li><b>Extended reference</b>: copy a few display fields of the referenced document.</li><li><b>Subset</b>: embed the latest N items and keep the rest elsewhere.</li></ul>' },
    { lvl: 'core', q: 'What is the 16 MB limit and how do you avoid hitting it?', a: '<p>A BSON document can be at most 16 MB. Normal entities never get close. Unbounded arrays do. Ways to avoid it:</p><ul><li>Move children to a separate collection.</li><li>Bucket them: one document per time window or per N items.</li><li>Cap arrays with <code>$slice</code> on <code>$push</code>.</li><li>Use time-series collections for measurements.</li><li>Store files in GridFS or object storage.</li></ul>' },
    { lvl: 'core', q: 'Explain the aggregation pipeline.', a: '<p>It is an ordered list of stages. Each stage takes a stream of documents, transforms it and passes it on. Common stages: <code>$match</code>, <code>$project</code>/<code>$set</code>, <code>$unwind</code>, <code>$group</code>, <code>$sort</code>, <code>$lookup</code>, <code>$facet</code>, <code>$merge</code>/<code>$out</code>.</p><ul><li>Put <code>$match</code> and <code>$sort</code> early so they can use indexes.</li><li>Each stage may use 100 MB of RAM. Beyond that it must spill to disk (<code>allowDiskUse</code>, on by default since 6.0).</li><li>In a sharded cluster, early stages run on each shard and later stages merge the results.</li></ul>' },
    { lvl: 'core', q: 'Does MongoDB support transactions?', a: '<p>Single-document writes have always been atomic. Multi-document ACID transactions came in 4.0 for replica sets and 4.2 for sharded clusters. They use snapshot isolation: each transaction reads from one consistent point in time.</p>They time out after 60 s by default, add latency, and clients should retry them on <code>TransientTransactionError</code>.<p>Good modeling keeps most rules inside one document, so transactions stay the exception.</p>' },
    { lvl: 'core', q: 'Write concern vs read concern vs read preference?', a: '<ul><li><b>Write concern</b> (<code>w</code>, <code>j</code>, <code>wtimeout</code>): how many members must confirm a write. <code>majority</code> survives a failover.</li><li><b>Read concern</b> (<code>local</code>, <code>available</code>, <code>majority</code>, <code>linearizable</code>, <code>snapshot</code>): how durable the data a read returns must be.</li><li><b>Read preference</b> (<code>primary</code>, <code>secondary</code>, <code>nearest</code>…): which member serves the read.</li></ul><p>Causally consistent sessions combine majority reads and writes to give read-your-writes.</p>' },
    { lvl: 'deep', q: 'How do you choose a shard key?', a: '<p>A good shard key:</p><ul><li>has many distinct values (high cardinality);</li><li>spreads writes evenly, with no single value that is very common;</li><li>appears in most queries, so mongos (the query router) can send each query to one shard.</li></ul><p>Avoid ranged keys that only increase. A compound key like <code>{tenantId, orderId}</code> gives both targeting and spread. Hashed keys spread evenly, but range queries then go to every shard.</p><p>Changing the key: <code>refineCollectionShardKey</code> (4.4) adds suffix fields. <code>reshardCollection</code> (5.0) rewrites the collection online. 8.0 made resharding much faster and added <code>moveCollection</code> and <code>unshardCollection</code>.</p>', fu: 'What is a jumbo chunk? (A chunk that cannot be split because all its documents share one shard-key value.)' },
    { lvl: 'deep', q: 'How is an index on an array field different?', a: '<p>It becomes a <b>multikey</b> index, with one index entry per array element. Queries like <code>{"items.sku": "A1"}</code> use it. In a compound index, at most one indexed field may be an array in any given document. Large arrays mean many index entries and slower writes.</p>' },
    { lvl: 'deep', q: 'MongoDB vs Postgres JSONB: when each?', a: '<p>Postgres JSONB puts documents inside a relational, transactional database. You get GIN indexes for containment, expression indexes on paths, and joins and constraints alongside (see <a href="jsonb-full-text-search.html">JSONB &amp; full-text search</a>). It suits mostly relational data with a flexible tail of attributes.</p><p>MongoDB suits apps built around whole aggregates. It offers built-in horizontal sharding, cheap partial updates to large documents (only the change is logged and replicated), change streams and a document-native driver.</p><p>JSONB downsides: every update rewrites the whole value. The planner keeps no statistics per JSON path, so it guesses row counts. Large values move to TOAST (The Oversized-Attribute Storage Technique) side storage.</p>' },
    { lvl: 'deep', q: 'What schema validation does MongoDB offer?', a: '<ul><li>A collection can have a <code>$jsonSchema</code> validator, with <code>validationLevel</code> (strict/moderate) and <code>validationAction</code> (error/warn).</li><li>Unique indexes enforce uniqueness. On a sharded collection, the index must start with the shard key.</li><li>There are no foreign keys. Referential integrity is the application’s job.</li></ul>' },
    { lvl: 'deep', q: 'Name some common document patterns.', a: '<ul><li><b>Bucket</b>: group time-series points or child items into fixed-size documents.</li><li><b>Extended reference</b>: copy often-displayed fields of a referenced entity.</li><li><b>Subset</b>: embed the latest N items and store the rest separately.</li><li><b>Computed</b>: update totals on write instead of aggregating on read.</li><li><b>Outlier</b>: flag the rare huge document and move its overflow to extra documents.</li><li><b>Schema versioning</b>: a <code>schemaVersion</code> field, and migrate each document lazily when it is next read or written.</li></ul>' }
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
    Order.class);`, note: 'Avoid <code>@DBRef</code> on hot paths. It loads each reference with an extra query.' },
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
}`, note: 'Set <code>WriteConcern.MAJORITY</code> on the client for writes that must survive a failover.' }
  ]
});
