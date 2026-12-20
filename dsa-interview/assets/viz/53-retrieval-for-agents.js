/* Widgets for pages/53-retrieval-for-agents.html
   p53-chunker  chunk the reader's text: fixed with overlap, recursive by structure, sentence windows, parent-child
   p53-hybrid   BM25 and a toy dense model on a 30-document corpus, fused by RRF or weighted scores
   p53-mmr      maximal marginal relevance picking 5 chunks step by step, with a lambda slider
   p53-packer   pack chunks into a token budget: greedy by score, by score per token, exact (DP); ordering
   p53-eval     mark relevant results; recall@k, precision@k, MRR and nDCG with every term shown
   p53-filter   pgvector: an approximate index with a WHERE filter, ef_search, LIMIT and iterative scans
   Every widget runs the real algorithm on the reader's input. The dense model is a deterministic toy
   (concept table + hashed character trigrams), not a trained embedding model; the page says so. */

(function () {
  if (document.getElementById('p53-style')) return;
  var st = document.createElement('style');
  st.id = 'p53-style';
  st.textContent =
    '.p53-out{font:500 .84rem var(--sans);color:var(--text-soft);margin:8px 2px 0;line-height:1.55}' +
    '.p53-out b{color:var(--text)}.p53-out .bad{color:var(--red);font-weight:600}.p53-out .ok{color:var(--green);font-weight:600}' +
    '.p53-out code{font-size:.8rem}' +
    '.p53-text{white-space:pre-wrap;overflow-wrap:anywhere;font:400 .8rem/1.65 var(--mono);background:var(--bg-inset);border:1px solid var(--border);border-radius:8px;padding:10px 12px;max-height:300px;overflow:auto;color:var(--text)}' +
    '.p53-c{border-radius:3px;cursor:pointer}' +
    '.p53-c.c0{background:var(--accent-soft)}.p53-c.c1{background:var(--amber-soft)}' +
    '.p53-c.ov{background:var(--purple-soft);box-shadow:inset 0 -2px 0 var(--purple)}' +
    '.p53-c.win{background:var(--green-soft)}' +
    '.p53-c.sel{outline:2px solid var(--accent);outline-offset:0}' +
    '.p53-c.gap{background:none;color:var(--text-soft)}' +
    '.p53-mk{display:inline-block;font:700 .66rem var(--sans);color:var(--bg-card);background:var(--accent);border-radius:4px;padding:0 4px;margin:0 2px 0 1px;vertical-align:1px;cursor:pointer}' +
    '.p53-mk.par{background:var(--purple)}' +
    '.p53-tbl{width:100%;border-collapse:collapse;table-layout:fixed;font:500 .78rem var(--sans);margin-top:8px}' +
    '.p53-tbl th{font:700 .66rem var(--sans);text-transform:uppercase;letter-spacing:.04em;color:var(--text-soft);text-align:left;padding:4px 5px;border-bottom:1px solid var(--border)}' +
    '.p53-tbl td{padding:5px 5px;border-bottom:1px solid var(--border);vertical-align:middle;overflow-wrap:anywhere;color:var(--text)}' +
    '.p53-tbl tr.sel td{background:var(--accent-soft)}.p53-tbl tr.click{cursor:pointer}' +
    '.p53-tbl tr.out td{opacity:.5}.p53-tbl tr.pick td{background:var(--green-soft)}' +
    '.p53-tbl td.n{text-align:right;font-family:var(--mono);white-space:nowrap}' +
    '.p53-tbl .mono{font-family:var(--mono);font-size:.74rem}' +
    '.p53-tbl .soft{color:var(--text-soft)}' +
    '.p53-bar{display:flex;height:10px;border-radius:99px;background:var(--bg-inset);overflow:hidden;min-width:40px}' +
    '.p53-bar i{display:block;height:100%}.p53-bar i.b{background:var(--amber)}.p53-bar i.d{background:var(--accent)}' +
    '.p53-bar i.r{background:var(--v-bad)}.p53-bar i.g{background:var(--v-done)}' +
    '.p53-lists{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}' +
    '@media (max-width:560px){.p53-lists{grid-template-columns:1fr}}' +
    '.p53-list{border:1px solid var(--border);border-radius:8px;padding:6px 8px;background:var(--bg-card)}' +
    '.p53-list h5{margin:0 0 4px;font:700 .7rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft)}' +
    '.p53-list ol{margin:0;padding-left:1.4em;font:500 .78rem/1.5 var(--sans)}' +
    '.p53-list li .s{font-family:var(--mono);font-size:.72rem;color:var(--text-soft);margin-left:4px}' +
    '.p53-ok{color:var(--green);font-weight:700}' +
    '.p53-tag{display:inline-block;font:700 .64rem var(--sans);border-radius:4px;padding:0 4px;margin-right:3px;vertical-align:1px}' +
    '.p53-tag.b{background:var(--amber-soft);color:var(--text)}.p53-tag.d{background:var(--accent-soft);color:var(--text)}' +
    '.p53-win{display:flex;height:34px;border:1px solid var(--border-strong);border-radius:6px;overflow:hidden;margin-top:8px;background:var(--bg-inset)}' +
    '.p53-win>div{display:flex;align-items:center;justify-content:center;font:700 .7rem var(--sans);color:var(--text);border-right:1px solid var(--bg-card);overflow:hidden;white-space:nowrap;min-width:0}' +
    '.p53-win .sys{background:var(--purple-soft)}.p53-win .ch{background:var(--accent-soft)}.p53-win .ch.top{background:var(--green-soft)}' +
    '.p53-win .free{background:none;color:var(--text-soft);font-weight:500}' +
    '.p53-ta{width:100%;min-height:90px;font:400 .78rem/1.5 var(--mono);border:1px solid var(--border-strong);border-radius:8px;padding:8px;background:var(--bg-card);color:var(--text);box-sizing:border-box;resize:vertical}' +
    '.p53-grade{display:inline-block;min-width:22px;text-align:center;border-radius:4px;font:700 .72rem var(--mono);padding:1px 3px;background:var(--bg-inset);border:1px solid var(--border)}' +
    '.p53-grade.g1{background:var(--green-soft);border-color:var(--green)}.p53-grade.g2{background:var(--green);color:var(--bg-card);border-color:var(--green)}' +
    '.p53-lab{font:600 12px var(--mono);fill:var(--text-soft);dominant-baseline:central}' +
    '.p53-lab.mid{text-anchor:middle}.p53-lab.end{text-anchor:end}.p53-lab.acc{fill:var(--accent)}.p53-lab.bad{fill:var(--red)}.p53-lab.ok{fill:var(--green)}' +
    '.p53-grid{stroke:var(--v-gridline);stroke-width:1}' +
    '.p53-axis{stroke:var(--text-soft);stroke-width:1.2;fill:none}' +
    '.p53-line{fill:none;stroke-width:2.4;stroke-linejoin:round;stroke-linecap:round}' +
    '.p53-line.acc{stroke:var(--accent)}.p53-line.ok{stroke:var(--v-done)}.p53-line.bad{stroke:var(--v-bad)}' +
    '.p53-cur{stroke:var(--accent);stroke-width:1.6;stroke-dasharray:3 3}' +
    '.p53-dot{stroke:var(--bg-card);stroke-width:1.5}.p53-dot.bad{fill:var(--v-bad)}.p53-dot.ok{fill:var(--v-done)}';
  document.head.appendChild(st);
})();

/* ------------------------------------------------------------------
   The corpus: 30 short runbook pages a support agent might search.
   [id, title, section path, text]. d01/d02 and d03/d04 are near-duplicates on purpose.
   ------------------------------------------------------------------ */
var P53_DOCS = [
  ['d01', 'Too many clients (53300)', 'PostgreSQL › Errors', 'PostgreSQL rejects new connections with SQLSTATE 53300 too_many_connections once max_connections is reached. The usual cause is pods times pool size during a rolling deploy. Lower maximum-pool-size or put PgBouncer in front.'],
  ['d02', 'Too many clients (53300), old copy', 'Wiki › Archive', 'When PostgreSQL reaches max_connections it rejects new connections with error 53300 too_many_connections. Usually pods times pool size during a deploy is the cause. Reduce maximum-pool-size or add PgBouncer.'],
  ['d03', 'Connection pool exhausted', 'Spring Boot › HikariCP', 'HikariPool-1 - Connection is not available, request timed out after 30000ms means every pooled connection is busy. Look for slow queries and connections held across HTTP calls before raising the pool size.'],
  ['d04', 'Pool exhausted, wiki copy', 'Wiki › Archive', 'Connection is not available, request timed out after 30000ms from HikariPool-1 means all pooled connections are busy. Check slow queries and connections held during HTTP calls before you raise the pool size.'],
  ['d05', 'Serialization failure (40001)', 'PostgreSQL › Errors', 'Under SERIALIZABLE isolation PostgreSQL aborts a transaction with SQLSTATE 40001 serialization_failure when it cannot order it safely. Retry the whole transaction with backoff, not the single statement.'],
  ['d06', 'Deadlock detected (40P01)', 'PostgreSQL › Errors', 'Two transactions that wait for each other\u2019s row locks end with 40P01 deadlock_detected, and PostgreSQL aborts one of them. Lock rows in a consistent order, for example by primary key.'],
  ['d07', 'Statement timeout (57014)', 'PostgreSQL › Errors', 'canceling statement due to statement timeout is SQLSTATE 57014 query_canceled. Set statement_timeout per role, and read the plan with EXPLAIN before you raise the limit.'],
  ['d08', 'Lock not available (55P03)', 'PostgreSQL › Errors', 'A lock_timeout or NOWAIT that expires gives 55P03 lock_not_available. Migrations that need an ACCESS EXCLUSIVE lock should set a short lock_timeout and retry.'],
  ['d09', 'Duplicate key (23505)', 'PostgreSQL › Errors', 'Inserting a row whose key already exists raises 23505 unique_violation. Idempotent consumers use INSERT ON CONFLICT DO NOTHING so a redelivered message is harmless.'],
  ['d10', 'Slow queries after a release', 'PostgreSQL › Performance', 'If latency jumps right after a release, compare query plans: a new ORM query may miss an index. pg_stat_statements lists the statements with the most total time.'],
  ['d11', 'Pods crash at startup', 'Kubernetes › Deploys', 'New pods crash during startup because the database will not accept more sessions. Count the sessions each pod opens and how many replicas run during the rollout.'],
  ['d12', 'Retry storms', 'Resilience', 'Retries multiply load when a dependency is down: three retries is four times the traffic. Cap them with a retry budget of about ten percent and add jitter to the backoff.'],
  ['d13', 'Timeouts in layers', 'Resilience', 'Inner timeouts must be shorter than outer ones: statement_timeout below the pool connectionTimeout, and both below the gateway timeout, or the server keeps working for callers who left.'],
  ['d14', 'Changing the embedding model', 'Search › Operations', 'Vectors from two embedding models are not comparable. When you change the model, re-embed every chunk into a new column or table, and switch reads only after the backfill is complete.'],
  ['d15', 'Assistant cites outdated pages', 'Search › Operations', 'If the assistant quotes an old version of a page, the old chunks were never deleted. On re-index, delete chunks by document id and insert the new ones in one transaction.'],
  ['d16', 'pgvector HNSW index', 'Search › pgvector', 'CREATE INDEX USING hnsw (embedding vector_cosine_ops) builds a graph index. Raise hnsw.ef_search for better recall at the cost of latency.'],
  ['d17', 'Filtered vector search returns few rows', 'Search › pgvector', 'With an approximate index the WHERE clause is applied after the index scan, so a tenant filter can return fewer rows than LIMIT. Use iterative scans, partitions or a partial index.'],
  ['d18', 'Full-text search in PostgreSQL', 'Search › Keyword', 'to_tsvector with a GIN index gives keyword search, and ts_rank orders the matches. Keep the tsvector in a generated column so it never goes stale.'],
  ['d19', 'Kafka consumer lag', 'Kafka', 'Lag grows when consumers are slower than producers. Check max.poll.records and the processing time per record before adding partitions.'],
  ['d20', 'Rebalance storms', 'Kafka', 'A consumer that exceeds max.poll.interval.ms is removed from the group, which triggers a rebalance. Long processing inside the poll loop is the usual cause.'],
  ['d21', 'OutOfMemoryError: Java heap space', 'JVM', 'java.lang.OutOfMemoryError: Java heap space. Enable -XX:+HeapDumpOnOutOfMemoryError and look for unbounded caches and queues in the heap dump.'],
  ['d22', 'Virtual threads and the pool', 'Spring Boot › Threads', 'With spring.threads.virtual.enabled the Tomcat thread cap no longer limits concurrency. Guard the database with a semaphore sized near the pool.'],
  ['d23', 'Rotating database passwords', 'Security', 'Rotate database credentials with two valid passwords at once, so pods using the old secret keep working until they restart.'],
  ['d24', 'Replica lag and stale reads', 'PostgreSQL › Replication', 'A read from a replica can miss a write made a moment ago on the primary. Read your own writes from the primary for a short time after a change.'],
  ['d25', 'Vacuum and table bloat', 'PostgreSQL › Maintenance', 'A long open transaction stops VACUUM from removing dead rows, so tables and indexes bloat. Set idle_in_transaction_session_timeout.'],
  ['d26', 'Model API returns 429', 'AI › Operations', 'When the model provider answers HTTP 429 Too Many Requests, back off using the Retry-After header and lower the number of concurrent calls.'],
  ['d27', 'Agent keeps calling search', 'AI › Agents', 'An agent that keeps calling the search tool with similar queries needs a budget: a maximum number of calls, and a stop when a search returns nothing new.'],
  ['d28', 'Choosing a chunk size', 'Search › Ingest', 'Chunks of a few hundred tokens with a small overlap suit manuals. Split on headings and paragraphs first so a chunk does not start in the middle of a step.'],
  ['d29', 'Caching embeddings', 'AI › Operations', 'Cache query embeddings by the normalised query text and the model version, so a repeated question skips the embedding call.'],
  ['d30', 'Permissions in retrieval', 'Search › Security', 'Filter by tenant and access list inside the retrieval query. A chunk the user may not read must never reach the prompt, not even to be removed later.']
];

/* Graded judgments (2 = answers it, 1 = useful) for the preset queries. */
var P53_PRESETS = [
  { id: 'code', label: 'Error code', q: 'SQLSTATE 53300', rel: { d01: 2, d02: 2, d11: 1 } },
  { id: 'para', label: 'Paraphrase', q: 'database turns away extra logins while upgrading', rel: { d01: 2, d02: 2, d11: 2, d03: 1 } },
  { id: 'stale', label: 'Stale answers', q: 'why does the bot quote old documentation', rel: { d15: 2, d14: 1 } },
  { id: 'hikari', label: 'Pool timeout', q: 'HikariPool connection not available timeout', rel: { d03: 2, d04: 2, d13: 1, d22: 1 } }
];

/* ---------- text: tokens for BM25 ---------- */
var P53_STOP = {};
'a an the and or of to in on for with by is are be it its at as from that this was were will not no so if then than when how why what does do i my our your you can may must should into after before about one'.split(' ').forEach(function (w) { P53_STOP[w] = 1; });
function p53terms(text) {
  return (String(text).toLowerCase().match(/[a-z0-9_]+/g) || []).filter(function (t) { return !P53_STOP[t]; });
}

/* ---------- BM25 (Lucene's idf, k1 = 1.2, b = 0.75 by default) ---------- */
function p53bm25(docs, k1, b) {
  k1 = k1 == null ? 1.2 : k1; b = b == null ? 0.75 : b;
  var tf = [], len = [], df = {}, total = 0;
  docs.forEach(function (d) {
    var m = {}, ts = p53terms(d[1] + ' ' + d[3]);
    ts.forEach(function (t) { m[t] = (m[t] || 0) + 1; });
    Object.keys(m).forEach(function (t) { df[t] = (df[t] || 0) + 1; });
    tf.push(m); len.push(ts.length); total += ts.length;
  });
  var N = docs.length, avg = total / N;
  function idf(t) { var n = df[t] || 0; return Math.log(1 + (N - n + 0.5) / (n + 0.5)); }
  return {
    idf: idf, avg: avg,
    score: function (q) {
      var qs = p53terms(q), out = [];
      docs.forEach(function (d, i) {
        var s = 0;
        qs.forEach(function (t) {
          var f = tf[i][t] || 0; if (!f) return;
          s += idf(t) * f * (k1 + 1) / (f + k1 * (1 - b + b * len[i] / avg));
        });
        if (s > 0) out.push({ id: d[0], i: i, s: s });
      });
      return out.sort(function (x, y) { return y.s - x.s || x.i - y.i; });
    }
  };
}

/* ---------- the toy dense model ----------
   Each known word maps to a concept (paraphrases share one); any other word adds hashed character
   trigrams with a small weight; any token containing a digit lands in one of 3 shared "some code"
   features. Then the vector is L2-normalised, so a dot product is the cosine. */
var P53_CONCEPTS = {
  conn: 'connection connections session sessions client clients pooled pool sockets login logins connect',
  reject: 'reject rejects rejected refuse refuses refused deny denies turn away accept kicked removed',
  many: 'many max maximum max_connections exhausted full capacity reached limit limits exceeds too_many_connections busy',
  db: 'database databases postgresql postgres db sql',
  slow: 'slow slower latency sluggish lag timeout timed timeouts time wait waiting',
  retry: 'retry retries retrying backoff jitter again',
  lock: 'lock locks deadlock deadlock_detected lock_timeout nowait blocked',
  dup: 'duplicate unique unique_violation conflict exists idempotent redelivered',
  start: 'startup start crash crashes boot',
  deploy: 'deploy deploys release rollout rolling replicas pods pod restart upgrade upgrading',
  embed: 'embedding embeddings vector vectors model semantic',
  index: 'index indexes reindex re hnsw gin ivfflat',
  stale: 'stale old outdated previous archive obsolete',
  cite: 'cite cites citing quote quotes answer answers assistant bot documentation docs page pages',
  search: 'search searching retrieval retrieve find keyword tsvector ts_rank',
  mem: 'memory heap outofmemoryerror oom dump',
  kafka: 'kafka consumer consumers producer producers partition partitions rebalance poll',
  tenant: 'tenant tenants permission permissions access acl customer',
  agent: 'agent agents tool tools loop budget calls calling',
  txn: 'transaction transactions serializable isolation commit abort aborts',
  error: 'error errors fails failure exception raises',
  chunk: 'chunk chunks split overlap tokens',
  cache: 'cache caches caching cached',
  secret: 'password passwords credentials secret rotate',
  thread: 'thread threads virtual concurrency semaphore tomcat',
  rate: 'rate requests throttle 429',
  plan: 'plan plans explain query queries statement statements'
};
var P53_CMAP = {}, P53_CNAMES = Object.keys(P53_CONCEPTS);
P53_CNAMES.forEach(function (c, i) { P53_CONCEPTS[c].split(' ').forEach(function (w) { P53_CMAP[w] = i; }); });
var P53_HASH_DIMS = 24, P53_CODE_DIMS = 3, P53_DIM = P53_CNAMES.length + P53_HASH_DIMS + P53_CODE_DIMS;
function p53hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function p53embed(text) {
  var v = new Float64Array(P53_DIM), C = P53_CNAMES.length;
  (String(text).toLowerCase().match(/[a-z0-9_]+/g) || []).forEach(function (w) {
    if (P53_STOP[w]) return;
    var stem = w.length > 4 && w.slice(-1) === 's' ? w.slice(0, -1) : w;
    if (w in P53_CMAP) { v[P53_CMAP[w]] += 1; return; }
    if (stem in P53_CMAP) { v[P53_CMAP[stem]] += 1; return; }
    if (/\d/.test(w)) { v[C + P53_HASH_DIMS + p53hash(w) % P53_CODE_DIMS] += 0.6; return; }
    var g = '#' + w + '#', n = Math.max(1, g.length - 2);
    for (var i = 0; i + 3 <= g.length; i++) v[C + p53hash(g.substr(i, 3)) % P53_HASH_DIMS] += 0.3 / n;
  });
  var norm = 0; for (var j = 0; j < P53_DIM; j++) norm += v[j] * v[j];
  norm = Math.sqrt(norm) || 1;
  for (var t = 0; t < P53_DIM; t++) v[t] /= norm;
  return v;
}
function p53dot(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
var P53_VEC = P53_DOCS.map(function (d) { return p53embed(d[1] + ' ' + d[3]); });
var P53_BM = p53bm25(P53_DOCS);
var P53_BYID = {}; P53_DOCS.forEach(function (d, i) { P53_BYID[d[0]] = i; });

function p53dense(q, n) {
  var qv = p53embed(q);
  var out = P53_DOCS.map(function (d, i) { return { id: d[0], i: i, s: p53dot(qv, P53_VEC[i]) }; });
  out.sort(function (x, y) { return y.s - x.s || x.i - y.i; });
  return out.slice(0, n || out.length);
}
/* Reciprocal rank fusion: score = sum over lists of 1 / (k + rank), rank from 1. */
function p53rrf(lists, k) {
  var acc = {};
  lists.forEach(function (L, li) {
    L.forEach(function (r, pos) {
      var a = acc[r.id] || (acc[r.id] = { id: r.id, i: r.i, s: 0, ranks: [null, null], parts: [0, 0] });
      a.ranks[li] = pos + 1; a.parts[li] = 1 / (k + pos + 1); a.s += a.parts[li];
    });
  });
  return Object.keys(acc).map(function (id) { return acc[id]; }).sort(function (x, y) { return y.s - x.s || x.i - y.i; });
}
/* Weighted score fusion after normalising each list's raw scores: min-max or z-score. */
function p53weighted(lists, alpha, mode) {
  var w = [1 - alpha, alpha], acc = {};
  lists.forEach(function (L, li) {
    var xs = L.map(function (r) { return r.s; });
    var mn = Math.min.apply(null, xs), mx = Math.max.apply(null, xs);
    var mean = xs.reduce(function (a, b) { return a + b; }, 0) / (xs.length || 1);
    var sd = Math.sqrt(xs.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / (xs.length || 1)) || 1;
    L.forEach(function (r, pos) {
      var nrm = mode === 'z' ? (r.s - mean) / sd : (mx > mn ? (r.s - mn) / (mx - mn) : 1);
      var a = acc[r.id] || (acc[r.id] = { id: r.id, i: r.i, s: 0, ranks: [null, null], parts: [0, 0] });
      a.ranks[li] = pos + 1; a.parts[li] = w[li] * nrm; a.s += a.parts[li];
    });
  });
  return Object.keys(acc).map(function (id) { return acc[id]; }).sort(function (x, y) { return y.s - x.s || x.i - y.i; });
}
/* the hybrid used by later widgets: BM25 top 20 + dense top 20, RRF k = 60 */
function p53hybrid(q, depth, k) {
  depth = depth || 20;
  return p53rrf([P53_BM.score(q).slice(0, depth), p53dense(q, depth)], k == null ? 60 : k);
}

/* toy token count: about 4 characters per token, at least one per word, one per punctuation mark */
function p53tokens(text) {
  var n = 0;
  (String(text).match(/[A-Za-z0-9_]+|[^\sA-Za-z0-9_]/g) || []).forEach(function (w) { n += /\w/.test(w) ? Math.max(1, Math.round(w.length / 4)) : 1; });
  return n;
}
function p53short(s, n) { return s.length > n ? s.slice(0, n - 1) + '\u2026' : s; }
function p53narrow() { return (window.innerWidth || 1000) < 560; }
function p53lab(k, x, y, txt, cls) { return k.s('text', { class: 'p53-lab' + (cls ? ' ' + cls : ''), x: x, y: y, text: txt }); }
function p53path(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }

/* ------------------------------------------------------------------
   1. Chunker
   ------------------------------------------------------------------ */
var P53_SAMPLES = {
  runbook: '# Connection pool runbook\n\n## Symptoms\nRequests fail with HikariPool-1 - Connection is not available, request timed out after 30000ms. Latency climbs for every endpoint, not only the slow one. The pending-threads metric stays above zero.\n\n## Diagnosis\n1. Open the dashboard for hikaricp.connections.usage. If connections are held longer than usual, the pool is not too small: something is holding them.\n2. Run the query below to see what each backend is doing.\n\n```sql\nSELECT pid, state, now() - xact_start AS age, query\nFROM pg_stat_activity\nWHERE datname = \'shop\'\nORDER BY age DESC;\n```\n\n3. Look for sessions in "idle in transaction". They hold a connection and do nothing.\n\n## Fix\nMove remote calls out of @Transactional methods. Set statement_timeout per role. Lower connectionTimeout to about one second so requests fail fast with a 503 instead of waiting.\n\n## Do not\nDo not raise maximum-pool-size to match the thread count. A bigger pool adds backends that compete for the same CPU cores, and every query gets slower.',
  prose: 'Vectors from two embedding models live in different spaces, so a similarity between them means nothing. When the team moved to a new model last spring, the search service kept answering, but the answers got worse in a way no alert caught. Half the chunks had new vectors and half had old ones. A question embedded with the new model was compared with old vectors, and the scores were noise. The fix was to add a model column, write new vectors next to the old ones, and switch reads only after every chunk had a new vector. The old column was dropped a week later. Since then every row records the model name and version, and the query path refuses to compare vectors from different models. The same rule applies to the chunker: if the chunk size changes, every document is chunked again, because a mix of old and new chunks makes duplicates and gaps.'
};
function p53tokSpans(text) {
  var out = [], re = /[A-Za-z0-9_]+|[^\sA-Za-z0-9_]/g, m;
  while ((m = re.exec(text))) {
    var w = m[0];
    if (!/\w/.test(w)) { out.push([m.index, m.index + 1]); continue; }
    var n = Math.max(1, Math.round(w.length / 4)), step = w.length / n;
    for (var i = 0; i < n; i++) out.push([m.index + Math.round(i * step), m.index + Math.round((i + 1) * step)]);
  }
  return out;
}
function p53trim(text, a, b) { while (a < b && /\s/.test(text[a])) a++; while (b > a && /\s/.test(text[b - 1])) b--; return [a, b]; }
function p53fences(text) {
  var out = [], re = /```[\s\S]*?```/g, m;
  while ((m = re.exec(text))) out.push([m.index, m.index + m[0].length]);
  return out;
}
/* fixed-size windows of `size` tokens, moving by size - overlap */
function p53fixed(text, size, overlap, from, to) {
  var toks = p53tokSpans(text).filter(function (t) { return t[0] >= (from || 0) && t[1] <= (to == null ? text.length : to); });
  var out = [], step = Math.max(1, size - overlap);
  for (var i = 0; i < toks.length; i += step) {
    var j = Math.min(toks.length, i + size);
    out.push([toks[i][0], toks[j - 1][1]]);
    if (j >= toks.length) break;
  }
  return out;
}
/* recursive: try the strongest separator first; never merge across headings */
var P53_SEPS = [['\n# ', 1, 'h'], ['\n## ', 1, 'h'], ['\n\n', 0, 'p'], ['\n', 0, 'l'], ['. ', 1, 's'], [' ', 0, 'w']];
function p53recursive(text, size) {
  var fences = p53fences(text);
  function inFence(p) { return fences.some(function (f) { return p > f[0] && p < f[1]; }); }
  function ntok(a, b) { return p53tokens(text.slice(a, b)); }
  function split(a, b, lvl) {
    var r = p53trim(text, a, b); a = r[0]; b = r[1];
    if (b <= a) return [];
    if (ntok(a, b) <= size || lvl >= P53_SEPS.length) return [[a, b]];
    var sep = P53_SEPS[lvl], cuts = [], p = text.indexOf(sep[0], a);
    while (p !== -1 && p < b) {
      if (p > a && !(sep[2] !== 'l' && sep[2] !== 's' && sep[2] !== 'w' && inFence(p))) cuts.push(p + sep[1]);
      p = text.indexOf(sep[0], p + 1);
    }
    if (!cuts.length) return split(a, b, lvl + 1);
    var pieces = [], prev = a;
    cuts.concat([b]).forEach(function (c) { var t = p53trim(text, prev, c); if (t[1] > t[0]) pieces.push(t); prev = c; });
    var out = [], cur = null;
    pieces.forEach(function (pc) {
      if (ntok(pc[0], pc[1]) > size) { if (cur) { out.push(cur); cur = null; } out = out.concat(split(pc[0], pc[1], lvl + 1)); return; }
      if (sep[2] === 'h') { out.push(pc); return; }          // one section, one chunk (or more)
      if (cur && ntok(cur[0], pc[1]) <= size) cur = [cur[0], pc[1]];
      else { if (cur) out.push(cur); cur = pc; }
    });
    if (cur) out.push(cur);
    return out;
  }
  return split(0, text.length, 0);
}
function p53sentences(text) {
  var fences = p53fences(text), out = [], i = 0;
  function push(a, b) { var t = p53trim(text, a, b); if (t[1] > t[0]) out.push(t); }
  while (i < text.length) {
    var f = fences.filter(function (x) { return x[0] === i; })[0];
    if (f) { out.push([f[0], f[1]]); i = f[1]; continue; }
    var p = i, end = text.length;
    for (; p < text.length; p++) {
      var ch = text[p];
      if (ch === '`' && fences.some(function (x) { return x[0] === p; })) { end = p; break; }
      if (ch === '\n') { end = p + 1; break; }
      if ((ch === '.' || ch === '!' || ch === '?') && (p + 1 >= text.length || /\s/.test(text[p + 1])) && !/^\s*\d+$/.test(text.slice(i, p))) { end = p + 1; break; }
    }
    push(i, end);
    i = Math.max(end, i + 1);
  }
  return out;
}
function p53section(text, pos) {
  var h1 = '', h2 = '', re = /^(#{1,3}) (.+)$/gm, m;
  while ((m = re.exec(text)) && m.index <= pos) { if (m[1].length === 1) { h1 = m[2]; h2 = ''; } else h2 = m[2]; }
  return [h1, h2].filter(Boolean).join(' \u203a ') || '(top)';
}

DSA.viz('p53-chunker', function (body, k) {
  var src = 'runbook', text = P53_SAMPLES.runbook, mode = 'recursive', size = 60, overlap = 10, win = 1, sel = 0;   // overlap 10 tokens and a ±1 sentence window: fixed
  var view = k.h('div', { class: 'p53-text', style: { overflow: 'auto' } });
  var tbl = k.h('div', { style: { overflowX: 'auto' } });
  var vars = k.vars();
  var out = k.h('div', { class: 'p53-out' });
  var ta = k.h('textarea', { class: 'p53-ta', spellcheck: 'false', 'aria-label': 'Your own text to chunk', placeholder: 'Paste a document here (Markdown headings, blank lines between paragraphs, ``` code fences)' });
  ta.addEventListener('keydown', function (e) { e.stopPropagation(); });
  var tmr = 0;
  ta.addEventListener('input', function () { clearTimeout(tmr); tmr = setTimeout(function () { text = ta.value.slice(0, 6000) || ' '; sel = 0; render(); }, 250); });
  var taWrap = k.h('div', { style: { display: 'none', marginTop: '6px' } }, ta);
  var chunks = [], parents = [];
  function compute() {
    parents = [];
    if (mode === 'fixed') chunks = p53fixed(text, size, Math.min(overlap, size - 1));
    else if (mode === 'recursive') chunks = p53recursive(text, size);
    else if (mode === 'sentence') chunks = p53sentences(text);
    else {
      parents = p53recursive(text, size * 4);
      chunks = [];
      parents.forEach(function (p, pi) { p53fixed(text, size, Math.min(overlap, size - 1), p[0], p[1]).forEach(function (c) { chunks.push([c[0], c[1], pi]); }); });
    }
    if (sel >= chunks.length) sel = 0;
  }
  function esc(s) { return k.esc(s).replace(/"/g, '&quot;'); }
  function render() {
    compute();
    var starts = {}, pstart = {};
    chunks.forEach(function (c, i) { (starts[c[0]] = starts[c[0]] || []).push(i); });
    parents.forEach(function (p, i) { pstart[p[0]] = i; });
    var pts = [0, text.length];
    chunks.forEach(function (c) { pts.push(c[0], c[1]); });
    parents.forEach(function (p) { pts.push(p[0]); });
    pts = pts.filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
    var winLo = sel - win, winHi = sel + win, html = '';
    for (var s = 0; s < pts.length - 1; s++) {
      var a = pts[s], b = pts[s + 1];
      if (a in pstart) html += '<span class="p53-mk par" title="parent">P' + (pstart[a] + 1) + '</span>';
      if (starts[a]) starts[a].forEach(function (i) { html += '<span class="p53-mk" data-c="' + i + '">' + (i + 1) + '</span>'; });
      var cov = [];
      chunks.forEach(function (c, i) { if (c[0] <= a && a < c[1]) cov.push(i); });
      var seg = esc(text.slice(a, b));
      if (!cov.length) { html += seg; continue; }
      var cls = cov.length > 1 ? 'ov' : 'c' + (cov[0] % 2);
      if (mode === 'sentence' && cov[0] !== sel && cov[0] >= winLo && cov[0] <= winHi) cls = 'win';
      if (cov.indexOf(sel) >= 0) cls += ' sel';
      html += '<span class="p53-c ' + cls + '" data-c="' + cov[cov.length - 1] + '">' + seg + '</span>';
    }
    view.innerHTML = html;
    // table
    var docTok = p53tokens(text), sum = 0, maxT = 0, cuts = 0;
    var fences = p53fences(text), splitCode = false;
    var rows = chunks.map(function (c, i) {
      var t = p53tokens(text.slice(c[0], c[1])); sum += t; maxT = Math.max(maxT, t);
      var endOk = /[.!?:;`)\]"]$/.test(text.slice(c[0], c[1])) || c[1] >= text.length || text[c[1]] === '\n';
      if (!endOk) cuts++;
      fences.forEach(function (f) { if ((c[0] > f[0] && c[0] < f[1] - 1) || (c[1] > f[0] + 1 && c[1] < f[1])) splitCode = true; });
      return '<tr class="click' + (i === sel ? ' sel' : '') + '" data-c="' + i + '"><td class="n">' + (i + 1) + (c.length > 2 ? '<span class="soft"> P' + (c[2] + 1) + '</span>' : '') + '</td><td class="n">' + t + '</td><td>' + esc(p53section(text, c[0])) + '</td><td class="n mono">' + c[0] + '\u2013' + c[1] + '</td></tr>';
    });
    tbl.innerHTML = '<table class="p53-tbl"><colgroup><col style="width:17%"><col style="width:15%"><col><col style="width:26%"></colgroup><tr><th>Chunk</th><th>Tokens</th><th>Section path</th><th>Chars</th></tr>' + rows.join('') + '</table>';
    var dup = Math.max(0, sum - docTok);
    vars.set({ chunks: chunks.length, 'largest': maxT + ' tok', 'document': docTok + ' tok', 'embedded': sum + ' tok' + (dup ? ' (+' + Math.round(dup / Math.max(1, docTok) * 100) + '%)' : ''), 'cut mid-sentence': cuts + ' / ' + chunks.length, 'code block split': fences.length ? (splitCode ? 'yes' : 'no') : 'none' });
    var sc = chunks[sel], st = sc ? p53tokens(text.slice(sc[0], sc[1])) : 0;
    var msg = {
      fixed: 'Fixed windows of ' + size + ' tokens, each starting ' + Math.max(1, size - Math.min(overlap, size - 1)) + ' tokens after the last. Boundaries ignore the text: ' + cuts + ' of ' + chunks.length + ' chunks end mid-sentence' + (fences.length ? ', and the code block is ' + (splitCode ? '<span class="bad">cut</span>' : 'intact by luck') : '') + '. The purple stretches are the overlap: stored and embedded twice, so a sentence on a boundary is whole in one of them.',
      recursive: 'Recursive split: a section that fits in ' + size + ' tokens stays one chunk; a longer one is cut at blank lines, then line breaks, then sentence ends, and small neighbours are merged back up to ' + size + ' tokens. Chunks never cross a heading' + (fences.length ? ', and the code block ' + (splitCode ? 'is split only because it alone is larger than the size' : 'stays whole') : '') + '.',
      sentence: 'Sentence windows: each sentence is embedded on its own (sharp matching), and when sentence ' + (sel + 1) + ' matches, the prompt gets it plus ' + win + ' sentence' + (win === 1 ? '' : 's') + ' either side (green). Click a sentence to move the window.',
      parent: 'Parent-child: ' + parents.length + ' parents of up to ' + size * 4 + ' tokens (purple P markers), each cut into children of ' + size + '. The children are embedded and searched; when child ' + (sel + 1) + ' matches, the prompt gets its whole parent' + (sc && sc.length > 2 ? ' P' + (sc[2] + 1) + ' (' + p53tokens(text.slice(parents[sc[2]][0], parents[sc[2]][1])) + ' tokens)' : '') + '.'
    }[mode];
    out.innerHTML = msg + (sc ? ' Selected chunk ' + (sel + 1) + ': ' + st + ' tokens, chars ' + sc[0] + '\u2013' + sc[1] + ' (the offsets a citation points to).' : '');
    fSize.style.display = mode === 'sentence' ? 'none' : '';
  }
  function pick(e) {
    var t = e.target.closest('[data-c]'); if (!t) return;
    sel = +t.getAttribute('data-c'); render();
  }
  view.addEventListener('click', pick);
  tbl.addEventListener('click', pick);
  var sSrc = k.seg([['runbook', 'Markdown runbook'], ['prose', 'Plain prose'], ['own', 'Your text']], src, function (v) {
    src = v; taWrap.style.display = v === 'own' ? '' : 'none';
    if (v === 'own') { if (!ta.value) ta.value = P53_SAMPLES.runbook; text = ta.value.slice(0, 6000) || ' '; } else text = P53_SAMPLES[v];
    sel = 0; render();
  });
  var docBox = k.h('div', k.tools(sSrc), taWrap);
  k.explain('Document', 'What gets chunked. The <b>Markdown runbook</b> has headings and a SQL block, which a good splitter keeps whole; <b>plain prose</b> has only paragraphs and sentences. <b>Your text</b> opens a box: paste up to 6,000 characters of your own.', docBox);
  var sMode = k.seg([['fixed', 'Fixed + overlap'], ['recursive', 'Recursive'], ['sentence', 'Sentence window'], ['parent', 'Parent-child']], mode, function (v) { mode = v; sel = 0; render(); },
    { name: 'Strategy', help: '<b>Fixed + overlap</b> cuts every N tokens, wherever that lands, and repeats 10 tokens across each cut (purple). <b>Recursive</b> cuts at headings, then blank lines, then sentence ends, so chunks end cleanly. <b>Sentence window</b> embeds single sentences and hands the model ±1 around a match. <b>Parent-child</b> searches small chunks but returns the larger parent.' });
  var fSize = k.slider({ label: 'Chunk size', min: 20, max: 200, step: 5, value: size, width: 140, fmt: function (v) { return v + ' tok'; }, on: function (v) { size = v; render(); },
    help: 'The most tokens one chunk may hold (parents in Parent-child hold 4 times as many). Smaller chunks match a question more sharply but carry less context, and more of them end mid-sentence in Fixed mode; larger ones keep whole sections together but dilute the match.' });
  k.explain('Click a chunk', 'Selects a chunk in the text or the table: you see its token count and the character offsets a citation would point to. In Sentence window the green sentences around it are what the model gets; in Parent-child its parent is named.');
  body.appendChild(docBox);
  body.appendChild(k.tools(sMode));
  body.appendChild(k.tools(fSize));
  body.appendChild(view);
  body.appendChild(p53legend(k, [['var(--accent-soft)', 'chunk'], ['var(--amber-soft)', 'next chunk'], ['var(--purple-soft)', 'overlap: in two chunks'], ['var(--green-soft)', 'window around the match']]));
  body.appendChild(vars.el);
  body.appendChild(out);
  body.appendChild(tbl);
  render();
});

function p53legend(k, items) {
  return k.h('div', { class: 'viz-legend' }, items.map(function (it) { return k.h('span', k.h('i', { style: { background: it[0], borderColor: it[0] } }), it[1]); }));
}
function p53recall(list, rel, n) {
  var all = Object.keys(rel).length; if (!all) return null;
  var hit = list.slice(0, n).filter(function (r) { return rel[r.id]; }).length;
  return hit + '/' + all;
}

/* ------------------------------------------------------------------
   2. Hybrid search lab
   ------------------------------------------------------------------ */
DSA.viz('p53-hybrid', function (body, k) {
  var preset = P53_PRESETS[0], q = preset.q, mode = 'rrf', K = 60, alpha = 0.5, DEPTH = 20;   // RRF k = 60: fixed
  var lists = k.h('div', { class: 'p53-lists' });
  var tbl = k.h('div', { style: { overflowX: 'auto' } });
  var vars = k.vars();
  var out = k.h('div', { class: 'p53-out' });
  var fQ = k.input({ label: 'Query', value: q, width: 220, on: function (v) { q = v.trim().slice(0, 120); preset = null; sP.set(null); render(); },
    help: 'Type your own question against the 30 sample pages. Exact rare words (an error code, a setting name) favour BM25; a question in other words than the pages use favours the dense model. Your own query has no relevance marks, so recall is not shown.' });
  var sP = k.seg(P53_PRESETS.map(function (p) { return [p.id, p.label]; }), preset.id, function (v) {
    preset = P53_PRESETS.filter(function (p) { return p.id === v; })[0]; q = preset.q; fQ.input.value = q; render();
  }, { name: 'Example queries', help: 'Queries with the relevant pages marked ✓. <b>Error code</b> needs an exact rare token, which the dense model blurs; <b>Paraphrase</b> uses none of the pages\' words, so BM25 finds only 1 of 4. Compare recall@5 of the three lists.' });
  var sM = k.seg([['rrf', 'RRF'], ['mm', 'Weighted, min-max'], ['z', 'Weighted, z-score']], mode, function (v) { mode = v; render(); },
    { name: 'Fusion', help: '<b>RRF</b> uses only ranks: each list adds 1 ÷ (60 + rank), so a page both lists rank fairly high wins. <b>Weighted</b> rescales each list\'s scores (min-max or z-score) and adds them with weight α, so it rewards how far ahead a page is, not just its place.' });
  var fA = k.slider({ label: 'Dense weight \u03b1', name: 'Dense weight α', min: 0, max: 1, step: 0.05, value: alpha, width: 150, fmt: function (v) { return v.toFixed(2); }, on: function (v) { alpha = v; render(); },
    help: 'Weighted fusion only: the share of the dense score, the rest is BM25. At 0 only BM25 counts, at 1 only dense. On Paraphrase with min-max, move it to 0.8: the top 3 are all relevant and recall@5 reaches 4/4.' });
  function li(r, rel, kind) {
    var d = P53_DOCS[r.i];
    return '<li>' + k.esc(p53short(d[1], 34)) + (rel && rel[r.id] ? ' <span class="p53-ok">\u2713</span>' : '') + '<span class="s">' + r.s.toFixed(kind === 'b' ? 2 : 3) + '</span></li>';
  }
  function render() {
    var rel = preset ? preset.rel : {};
    var B = P53_BM.score(q).slice(0, DEPTH), D = p53dense(q, DEPTH).filter(function (r) { return r.s > 0; });
    var F = mode === 'rrf' ? p53rrf([B, D], K) : p53weighted([B, D], alpha, mode === 'z' ? 'z' : 'mm');
    lists.innerHTML =
      '<div class="p53-list"><h5><span class="p53-tag b">B</span>BM25 top 5</h5>' + (B.length ? '<ol>' + B.slice(0, 5).map(function (r) { return li(r, rel, 'b'); }).join('') + '</ol>' : '<p class="small muted" style="margin:4px 0">No document contains any query term.</p>') + '</div>' +
      '<div class="p53-list"><h5><span class="p53-tag d">D</span>Dense (toy model) top 5</h5><ol>' + D.slice(0, 5).map(function (r) { return li(r, rel, 'd'); }).join('') + '</ol></div>';
    var top = F.length ? F[0].s : 1, lo = Math.min(0, Math.min.apply(null, F.map(function (r) { return Math.min(r.parts[0], r.parts[1]); })));
    var rows = F.slice(0, 8).map(function (r, i) {
      var d = P53_DOCS[r.i];
      var w0 = Math.max(0, (r.parts[0] - (mode === 'z' ? lo : 0)) / Math.max(1e-9, top - (mode === 'z' ? 2 * lo : 0)) * 100);
      var w1 = Math.max(0, (r.parts[1] - (mode === 'z' ? lo : 0)) / Math.max(1e-9, top - (mode === 'z' ? 2 * lo : 0)) * 100);
      return '<tr><td class="n">' + (i + 1) + '</td><td>' + k.esc(p53short(d[1], 40)) + (rel[r.id] ? ' <span class="p53-ok">\u2713</span>' : '') + '</td>' +
        '<td class="n mono">' + (r.ranks[0] || '\u2013') + '</td><td class="n mono">' + (r.ranks[1] || '\u2013') + '</td>' +
        '<td><div class="p53-bar"><i class="b" style="width:' + Math.min(100, w0).toFixed(1) + '%"></i><i class="d" style="width:' + Math.min(100, w1).toFixed(1) + '%"></i></div><div class="mono soft" style="font-size:.7rem">' + r.s.toFixed(mode === 'rrf' ? 4 : 3) + '</div></td></tr>';
    });
    tbl.innerHTML = '<table class="p53-tbl"><colgroup><col style="width:8%"><col><col style="width:11%"><col style="width:11%"><col style="width:27%"></colgroup><tr><th>#</th><th>Fused result</th><th>B</th><th>D</th><th>Score parts</th></tr>' + rows.join('') + '</table>';
    var rb = p53recall(B, rel, 5), rd = p53recall(D, rel, 5), rf = p53recall(F, rel, 5);
    vars.set(preset ? { 'recall@5 BM25': rb, 'recall@5 dense': rd, 'recall@5 fused': rf } : { 'BM25 matches': B.length, 'fused list': F.length });
    var msg = '';
    if (mode === 'rrf') msg = 'Each list gives a document 1 \u00f7 (' + K + ' + rank). ' + (F[0] ? 'The top result gets ' + (F[0].ranks[0] ? '1/(' + K + '+' + F[0].ranks[0] + ')' : '0') + ' + ' + (F[0].ranks[1] ? '1/(' + K + '+' + F[0].ranks[1] + ')' : '0') + ' = ' + F[0].s.toFixed(4) + '. ' : '') + 'With k = ' + K + ', ranks 1 and 5 differ by little, so a document that both lists rank fairly well beats one that only one list ranks first.';
    else msg = 'Each list\u2019s raw scores are rescaled (' + (mode === 'z' ? 'z-score: minus the mean, divided by the standard deviation' : 'min-max: the best becomes 1, the worst in the list 0') + '), then fused = ' + (1 - alpha).toFixed(2) + ' \u00d7 BM25 + ' + alpha.toFixed(2) + ' \u00d7 dense. Raw BM25 here runs from 0 to about ' + (B[0] ? B[0].s.toFixed(1) : '0') + ' and cosine from 0 to ' + (D[0] ? D[0].s.toFixed(2) : '0') + ': added raw, BM25 would decide alone.';
    if (preset && preset.id === 'code') msg += ' <b>Error code:</b> BM25 puts both 53300 pages first because the rare term has a high idf; the toy dense model sees \u201csome code\u201d and ranks another error first.';
    if (preset && preset.id === 'para') msg += ' <b>Paraphrase:</b> no page says \u201cturns away\u201d or \u201clogins\u201d, so BM25 finds only pages that share \u201cdatabase\u201d; dense maps the words to the same ideas and finds all three.' + (mode === 'rrf' ? ' Notice that RRF still puts BM25\u2019s top two pages, both irrelevant, at ranks 2 and 3: try weighted fusion with \u03b1 = 0.8.' : '');
    out.innerHTML = msg;
    fA.style.display = mode === 'rrf' ? 'none' : '';
  }
  body.appendChild(k.tools(sP));
  body.appendChild(k.tools(fQ));
  body.appendChild(k.tools(sM));
  body.appendChild(k.tools(fA));
  body.appendChild(lists);
  body.appendChild(tbl);
  body.appendChild(p53legend(k, [['var(--amber)', 'BM25 part'], ['var(--accent)', 'dense part'], ['var(--green)', '\u2713 judged relevant']]));
  body.appendChild(vars.el);
  body.appendChild(out);
  render();
});

/* ------------------------------------------------------------------
   3. MMR, step by step
   ------------------------------------------------------------------ */
function p53mmr(cands, lambda, n) {
  var frames = [], chosen = [], left = cands.slice();
  function snap(note, best) {
    frames.push({ chosen: chosen.slice(), rows: cands.map(function (c) {
      /* a picked row is scored as it was when picked: against the picks before it, never against itself */
      var at = chosen.indexOf(c), ms = 0;
      chosen.slice(0, at >= 0 ? at : chosen.length).forEach(function (s) { ms = Math.max(ms, p53dot(P53_VEC[c.i], P53_VEC[s.i])); });
      return { id: c.id, i: c.i, rel: c.rel, maxSim: ms, mmr: lambda * c.rel - (1 - lambda) * ms, pick: at };
    }), best: best, note: note });
  }
  snap(null, null);
  while (chosen.length < n && left.length) {
    var best = null, bv = -Infinity;
    left.forEach(function (c) {
      var ms = 0; chosen.forEach(function (s) { ms = Math.max(ms, p53dot(P53_VEC[c.i], P53_VEC[s.i])); });
      var v = lambda * c.rel - (1 - lambda) * ms;
      if (v > bv + 1e-12) { bv = v; best = c; }
    });
    chosen.push(best); left.splice(left.indexOf(best), 1);
    snap(null, best.id);
  }
  return frames;
}
DSA.viz('p53-mmr', function (body, k) {
  var QS = { size: 'pool size and max_connections', exh: 'pool exhausted connection not available' };
  var qid = 'size', lambda = 0.6, N = 5;
  var tbl = k.h('div', { style: { overflowX: 'auto' } });
  var vars = k.vars();
  var cands = [];
  function build() {
    var q = QS[qid], qv = p53embed(q);
    cands = p53hybrid(q).slice(0, 8).map(function (r) { return { id: r.id, i: r.i, rel: p53dot(qv, P53_VEC[r.i]) }; });
    cands.sort(function (a, b) { return b.rel - a.rel || a.i - b.i; });
    player.set(p53mmr(cands, lambda, N));
  }
  function draw(f, i, frames, say) {
    var rows = f.rows.map(function (r) {
      var d = P53_DOCS[r.i], picked = r.pick >= 0, isNew = f.best === r.id;
      return '<tr class="' + (isNew ? 'sel' : picked ? 'pick' : '') + '"><td class="n">' + (picked ? '<b>' + (r.pick + 1) + '</b>' : '') + '</td><td>' + k.esc(p53short(d[1], 34)) + '</td>' +
        '<td><div class="p53-bar"><i class="g" style="width:' + (lambda * r.rel * 100).toFixed(1) + '%"></i></div><div class="mono soft" style="font-size:.7rem">' + lambda.toFixed(2) + '\u00d7' + r.rel.toFixed(2) + '</div></td>' +
        '<td><div class="p53-bar"><i class="r" style="width:' + ((1 - lambda) * r.maxSim * 100).toFixed(1) + '%"></i></div><div class="mono soft" style="font-size:.7rem">' + (1 - lambda).toFixed(2) + '\u00d7' + r.maxSim.toFixed(2) + '</div></td>' +
        '<td class="n mono">' + (picked && !isNew ? '' : r.mmr.toFixed(3)) + '</td></tr>';
    });
    tbl.innerHTML = '<table class="p53-tbl"><colgroup><col style="width:7%"><col><col style="width:22%"><col style="width:22%"><col style="width:14%"></colgroup><tr><th>#</th><th>Candidate</th><th title="\u03bb \u00d7 relevance">Relevance</th><th title="(1\u2212\u03bb) \u00d7 max similarity to picked">Penalty</th><th>MMR</th></tr>' + rows.join('') + '</table>';
    var relOrder = cands.slice(0, N).map(function (c) { return c.id; });
    var dups = f.chosen.filter(function (c, j) { return f.chosen.some(function (o, m) { return m < j && p53dot(P53_VEC[c.i], P53_VEC[o.i]) > 0.9; }); }).length;
    vars.set({ '\u03bb': lambda.toFixed(2), picked: f.chosen.length + ' / ' + N, 'near-duplicates picked': dups });
    if (i === 0) { say('Eight candidates from the hybrid search, sorted by relevance (cosine with the query). Nothing is picked yet. Each step scores every remaining candidate: <b>MMR = \u03bb \u00d7 relevance \u2212 (1 \u2212 \u03bb) \u00d7 its highest similarity to anything already picked</b>.'); return; }
    var b = f.rows.filter(function (r) { return r.id === f.best; })[0], d = P53_DOCS[b.i];
    var txt = 'Pick ' + i + ': <b>' + k.esc(d[1]) + '</b>, MMR = ' + lambda.toFixed(2) + ' \u00d7 ' + b.rel.toFixed(2) + ' \u2212 ' + (1 - lambda).toFixed(2) + ' \u00d7 ' + b.maxSim.toFixed(2) + ' = ' + b.mmr.toFixed(3) + ', the highest of the rest. ';
    var twin = f.rows.filter(function (r) { return r.pick < 0 && p53dot(P53_VEC[r.i], P53_VEC[b.i]) > 0.9; })[0];
    if (twin) txt += 'Its near-copy <b>' + k.esc(P53_DOCS[twin.i][1]) + '</b> now has max sim ' + p53dot(P53_VEC[twin.i], P53_VEC[b.i]).toFixed(2) + (lambda < 0.95 ? ', a penalty that pushes it down.' : ', but with \u03bb = ' + lambda.toFixed(2) + ' the penalty is almost nothing.');
    if (i === frames.length - 1) txt += ' Relevance alone would have taken ' + relOrder.length + ' in the order ' + relOrder.map(function (id) { return P53_DOCS[P53_BYID[id]][1].split(/[,(]/)[0].trim(); }).join(', ') + '.';
    say(txt);
  }
  var sQ = k.seg([['size', 'Query: pool size and max_connections'], ['exh', 'Query: pool exhausted']], qid, function (v) { qid = v; build(); },
    { name: 'Query', help: 'Two questions over the same sample pages. Each brings back near-copies (a page and its archived or wiki copy) among its eight candidates, which is exactly what MMR is for.' });
  var fL = k.slider({ label: '\u03bb (relevance weight)', name: 'λ', min: 0, max: 1, step: 0.05, value: lambda, width: 170, fmt: function (v) { return v.toFixed(2); }, on: function (v) { lambda = v; build(); },
    help: 'How much relevance counts against redundancy. At 1 MMR is plain ranking by relevance, so both copies of a page take two of the five slots. Lower it and a candidate pays for being similar to what is already picked: copies drop back, other pages move up. Too low and barely relevant pages get in just for being different.' });
  body.appendChild(k.tools(sQ));
  body.appendChild(k.tools(fL));
  body.appendChild(tbl);
  body.appendChild(p53legend(k, [['var(--v-done)', 'relevance term'], ['var(--v-bad)', 'redundancy penalty'], ['var(--green-soft)', 'picked']]));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], draw: draw, interval: 1600 });
  build();
});

/* ------------------------------------------------------------------
   4. Context packer
   ------------------------------------------------------------------ */
var P53_OVERHEAD = 60;   // instructions + the question, in tokens
function p53pack(items, budget, how) {
  var room = budget - P53_OVERHEAD, chosen = [];
  if (room <= 0) return [];
  if (how === 'dp') {
    var n = items.length, best = [];
    for (var c = 0; c <= room; c++) best.push(0);
    var keep = items.map(function () { return new Uint8Array(room + 1); });
    items.forEach(function (it, i) {
      for (var c2 = room; c2 >= it.tok; c2--) if (best[c2 - it.tok] + it.score > best[c2] + 1e-12) { best[c2] = best[c2 - it.tok] + it.score; keep[i][c2] = 1; }
    });
    for (var i = n - 1, c3 = room; i >= 0; i--) if (keep[i][c3]) { chosen.push(items[i]); c3 -= items[i].tok; }
    return chosen.sort(function (a, b) { return b.score - a.score; });
  }
  var order = items.slice().sort(how === 'density' ? function (a, b) { return b.score / b.tok - a.score / a.tok; } : function (a, b) { return b.score - a.score; });
  order.forEach(function (it) { if (it.tok <= room) { chosen.push(it); room -= it.tok; } });
  return chosen.sort(function (a, b) { return b.score - a.score; });
}
/* best first and second-best last, the weakest in the middle */
function p53edges(chosen) {
  var front = [], back = [];
  chosen.forEach(function (c, i) { if (i % 2 === 0) front.push(c); else back.unshift(c); });
  return front.concat(back);
}
DSA.viz('p53-packer', function (body, k) {
  var qid = 'hikari', budget = 300, how = 'greedy', order = 'score';   // the pool-timeout query: fixed
  var bar = k.h('div', { class: 'p53-win', role: 'img', 'aria-label': 'the context window filled with chunks' });
  var tbl = k.h('div', { style: { overflowX: 'auto' } });
  var vars = k.vars();
  var out = k.h('div', { class: 'p53-out' });
  function render() {
    var p = P53_PRESETS.filter(function (x) { return x.id === qid; })[0];
    var F = p53hybrid(p.q).slice(0, 10), top = F[0].s;
    var items = F.map(function (r, i) { var d = P53_DOCS[r.i]; return { id: r.id, i: r.i, rank: i + 1, score: Math.round(r.s / top * 100) / 100, tok: p53tokens(d[1] + ' ' + d[3]) + 8 }; });
    // larger chunks for a few, as real chunks vary in size
    items.forEach(function (it, i) { if (i % 3 === 1) it.tok = it.tok * 2; });
    var chosen = p53pack(items, budget, how), opt = p53pack(items, budget, 'dp');
    var placed = order === 'edges' ? p53edges(chosen) : chosen;
    var used = chosen.reduce(function (s, c) { return s + c.tok; }, 0), val = chosen.reduce(function (s, c) { return s + c.score; }, 0);
    var optV = opt.reduce(function (s, c) { return s + c.score; }, 0);
    bar.textContent = '';
    bar.appendChild(k.h('div', { class: 'sys', style: { flex: P53_OVERHEAD + ' 0 0' }, text: 'Q' , title: 'instructions and question: ' + P53_OVERHEAD + ' tokens' }));
    placed.forEach(function (c) { bar.appendChild(k.h('div', { class: 'ch' + (c.rank <= 2 ? ' top' : ''), style: { flex: c.tok + ' 0 0' }, text: '#' + c.rank, title: P53_DOCS[c.i][1] + ': ' + c.tok + ' tokens' })); });
    var free = budget - P53_OVERHEAD - used;
    if (free > 0) bar.appendChild(k.h('div', { class: 'free', style: { flex: free + ' 0 0' }, text: free > 40 ? free + ' free' : '' }));
    var rows = items.map(function (it) {
      var inn = chosen.indexOf(it) >= 0, pos = placed.indexOf(it);
      return '<tr class="' + (inn ? 'pick' : 'out') + '"><td class="n">#' + it.rank + '</td><td>' + k.esc(p53short(P53_DOCS[it.i][1], 34)) + '</td><td class="n mono">' + it.score.toFixed(2) + '</td><td class="n mono">' + it.tok + '</td><td class="n mono">' + (it.score / it.tok * 100).toFixed(2) + '</td><td class="n">' + (inn ? (pos + 1) : '\u2013') + '</td></tr>';
    });
    tbl.innerHTML = '<table class="p53-tbl"><colgroup><col style="width:10%"><col><col style="width:13%"><col style="width:11%"><col style="width:17%"><col style="width:10%"></colgroup><tr><th>#</th><th>Chunk</th><th>Score</th><th>Tok</th><th title="score per 100 tokens">/100 tok</th><th title="position in the prompt">Pos</th></tr>' + rows.join('') + '</table>';
    vars.set({ budget: budget + ' tok', 'chunks in': chosen.length + ' / ' + items.length, used: (used + P53_OVERHEAD) + ' tok', 'total score': val.toFixed(2), 'best possible': optV.toFixed(2) });
    var gap = optV - val;
    out.innerHTML = (how === 'dp' ? 'The exact answer (0/1 knapsack by dynamic programming over the ' + (budget - P53_OVERHEAD) + ' free tokens): no other set of chunks that fits has a higher total score.' :
      how === 'density' ? 'Greedy by score per token: takes the chunks that give the most score per token first, skipping any that no longer fit.' :
        'Greedy by score: takes chunks in rank order, skipping any that no longer fit.') +
      (how !== 'dp' ? (gap > 0.005 ? ' <span class="bad">It reaches ' + val.toFixed(2) + ' where the best possible is ' + optV.toFixed(2) + '.</span>' : ' <span class="ok">Here it matches the best possible total, ' + optV.toFixed(2) + '.</span>') : '') +
      (order === 'edges' ? ' Order: the best chunk first, the second best last, the weakest in the middle (the green blocks are ranks 1 and 2).' : ' Order: by score, best first.');
  }
  var fB = k.slider({ label: 'Token budget', min: 100, max: 900, step: 10, value: budget, width: 170, fmt: function (v) { return v + ' tok'; }, on: function (v) { budget = v; render(); },
    help: 'The tokens the prompt may use, including 60 for the instructions and the question. Each chunk has a score and a size, so this is a knapsack problem: at 300 tokens one long chunk can crowd out two short ones that together score more.' });
  var sH = k.seg([['greedy', 'Greedy by score'], ['density', 'Greedy by score per token'], ['dp', 'Exact (DP)']], how, function (v) { how = v; render(); },
    { name: 'Packing rule', help: '<b>Greedy by score</b> takes the best chunks first and stops caring about size. <b>Score per token</b> prefers small, useful chunks and usually comes close. <b>Exact (DP)</b> is the 0/1 knapsack: it finds the best total score that fits, which is cheap here because there are only a few chunks and a few hundred tokens.' });
  var sO = k.seg([['score', 'Order by score'], ['edges', 'Best at both ends']], order, function (v) { order = v; render(); },
    { name: 'Order', help: 'Where the chosen chunks go in the prompt. Models use the start and the end of a long context better than the middle, so <b>Best at both ends</b> puts rank 1 first, rank 2 last and the weakest in the middle. The chunks chosen do not change, only their places.' });
  body.appendChild(k.tools(fB));
  body.appendChild(k.tools(sH));
  body.appendChild(k.tools(sO));
  body.appendChild(bar);
  body.appendChild(p53legend(k, [['var(--purple-soft)', 'Q: instructions + question'], ['var(--green-soft)', 'rank 1 and 2'], ['var(--accent-soft)', 'other chunks']]));
  body.appendChild(vars.el);
  body.appendChild(out);
  body.appendChild(tbl);
  render();
});

/* ------------------------------------------------------------------
   5. Evaluation: recall@k, precision@k, MRR, nDCG
   ------------------------------------------------------------------ */
DSA.viz('p53-eval', function (body, k) {
  var qid = 'para', how = 'bm25', K = 5, grades = {};   // metrics at k = 5: fixed
  var tbl = k.h('div', { style: { overflowX: 'auto' } });
  var form = k.h('div', { class: 'p53-out' });
  var vars = k.vars();
  function preset() { return P53_PRESETS.filter(function (x) { return x.id === qid; })[0]; }
  function reset() { grades = {}; var r = preset().rel; Object.keys(r).forEach(function (id) { grades[id] = r[id]; }); }
  function ranked() {
    var q = preset().q;
    if (how === 'bm25') return P53_BM.score(q).slice(0, 10);
    if (how === 'dense') return p53dense(q, 10);
    return p53hybrid(q).slice(0, 10);
  }
  function render() {
    var L = ranked(), shown = {};
    L.forEach(function (r) { shown[r.id] = 1; });
    var missing = Object.keys(grades).filter(function (id) { return grades[id] > 0 && !shown[id]; });
    var R = Object.keys(grades).filter(function (id) { return grades[id] > 0; }).length;
    var kk = Math.min(K, L.length), hits = 0, first = 0, dcg = 0;
    var rows = L.map(function (r, i) {
      var g = grades[r.id] || 0, inK = i < K, term = g / Math.log2(i + 2);
      if (inK && g > 0) { hits++; if (!first) first = i + 1; dcg += term; }
      return '<tr class="click' + (inK ? '' : ' out') + '" data-id="' + r.id + '"><td class="n">' + (i + 1) + '</td><td>' + k.esc(p53short(P53_DOCS[r.i][1], 36)) + '</td><td class="n"><span class="p53-grade g' + g + '">' + g + '</span></td><td class="n mono">' + (inK ? g + '/log\u2082' + (i + 2) + ' = ' + term.toFixed(2) : '') + '</td></tr>';
    });
    tbl.innerHTML = '<table class="p53-tbl"><colgroup><col style="width:8%"><col><col style="width:14%"><col style="width:34%"></colgroup><tr><th>#</th><th>Result (tap to regrade)</th><th>Grade</th><th>DCG term</th></tr>' + rows.join('') + '</table>' +
      (missing.length ? '<p class="small muted" style="margin:6px 2px 0">Relevant but not in this top 10: ' + missing.map(function (id) { return k.esc(P53_DOCS[P53_BYID[id]][1]) + ' (grade ' + grades[id] + ')'; }).join(', ') + '. They still count in recall and in the ideal ranking.</p>' : '');
    var ideal = Object.keys(grades).map(function (id) { return grades[id]; }).filter(function (g) { return g > 0; }).sort(function (a, b) { return b - a; });
    var idcg = 0, idTerms = [];
    ideal.slice(0, K).forEach(function (g, i) { var t = g / Math.log2(i + 2); idcg += t; idTerms.push(g + '/log\u2082' + (i + 2)); });
    var recall = R ? hits / R : 0, prec = hits / K, rr = first ? 1 / first : 0, ndcg = idcg ? dcg / idcg : 0;
    vars.set({ ['recall@' + K]: recall.toFixed(2), ['precision@' + K]: prec.toFixed(2), 'RR': rr.toFixed(2), ['nDCG@' + K]: ndcg.toFixed(2) });
    form.innerHTML =
      '<b>recall@' + K + '</b> = relevant in the top ' + K + ' \u00f7 all relevant = ' + hits + ' \u00f7 ' + R + ' = ' + recall.toFixed(2) + '<br>' +
      '<b>precision@' + K + '</b> = relevant in the top ' + K + ' \u00f7 ' + K + ' = ' + hits + ' \u00f7 ' + K + ' = ' + prec.toFixed(2) + (kk < K ? ' (the list has only ' + L.length + ' results; empty slots count as misses)' : '') + '<br>' +
      '<b>reciprocal rank</b> = 1 \u00f7 rank of the first relevant = ' + (first ? '1 \u00f7 ' + first + ' = ' + rr.toFixed(2) : '0 (none in the top ' + K + ')') + '; MRR is its mean over all test queries<br>' +
      '<b>DCG@' + K + '</b> = sum of the terms in the table = ' + dcg.toFixed(2) + '; <b>ideal DCG</b> = ' + (idTerms.join(' + ') || '0') + ' = ' + idcg.toFixed(2) + '<br>' +
      '<b>nDCG@' + K + '</b> = ' + dcg.toFixed(2) + ' \u00f7 ' + idcg.toFixed(2) + ' = ' + ndcg.toFixed(2);
  }
  tbl.addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-id]'); if (!tr) return;
    var id = tr.getAttribute('data-id'); grades[id] = ((grades[id] || 0) + 1) % 3; render();
  });
  var sQ = k.seg(P53_PRESETS.map(function (p) { return [p.id, p.label]; }), qid, function (v) { qid = v; reset(); render(); },
    { name: 'Test query', help: 'Loads a query with its judged grades (2 = answers it, 1 = helps, 0 = no use). The metrics compare the retriever\'s top 5 against these grades, the way an evaluation set of real questions would.' });
  var sH = k.seg([['bm25', 'BM25'], ['dense', 'Dense'], ['hybrid', 'Hybrid (RRF)']], how, function (v) { how = v; render(); },
    { name: 'Retriever', help: 'Which ranked list is graded. Same query, same grades: only the order changes, and each metric reacts differently. Recall@5 counts how many relevant pages made the top 5; nDCG@5 also cares whether the best ones are near the top.' });
  var bR = k.button('Reset', function () { reset(); render(); });
  k.explain('Click a row', 'Changes that result\'s grade: 0, 1, 2, then back to 0. A grade-2 page at rank 1 adds 2/log₂2 = 2 to DCG, the same page at rank 4 only 2/log₂5 = 0.86, which is why nDCG rewards putting the best pages first.');
  body.appendChild(k.tools(sQ));
  body.appendChild(k.tools(sH, bR));
  body.appendChild(tbl);
  body.appendChild(vars.el);
  body.appendChild(form);
  reset(); render();
});

/* ------------------------------------------------------------------
   6. pgvector: a WHERE filter after an approximate index scan
   ------------------------------------------------------------------ */
/* E[min(L, Binomial(n, p))], exactly, by the pmf (n up to 20000) */
function p53expMin(n, p, L) {
  if (p >= 1) return Math.min(L, n);
  var e = 0, pmf = Math.pow(1 - p, n), cum = 0;
  if (pmf === 0) {   // underflow: use logs
    var lg = n * Math.log(1 - p);
    for (var j = 0; j < L; j++) { var pj = Math.exp(lg); e += j * pj; cum += pj; lg += Math.log((n - j) / (j + 1)) + Math.log(p / (1 - p)); }
    return e + L * Math.max(0, 1 - cum);
  }
  for (var i = 0; i < L && i <= n; i++) { e += i * pmf; cum += pmf; pmf *= (n - i) / (i + 1) * p / (1 - p); }
  return e + L * Math.max(0, 1 - cum);
}
DSA.viz('p53-filter', function (body, k) {
  var NARROW = p53narrow(), W = NARROW ? 340 : 440, H = 230, XL = 40, XR = W - 12, YT = 34, YB = 180;
  var sel = 2, ef = 40, LIM = 10, iter = true, ROWS = 1000000, MAXT = 20000;   // sel in percent; LIMIT 10: fixed
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'rows returned against the share of rows that pass the filter' });
  var vars = k.vars();
  var out = k.h('div', { class: 'p53-out' });
  var LO = Math.log10(0.01), HI = Math.log10(100);
  function sx(pct) { return XL + (XR - XL) * (Math.log10(pct) - LO) / (HI - LO); }
  function sy(v) { return YB - (YB - YT) * v / LIM; }
  function rowsOff(pct) { return p53expMin(ef, pct / 100, LIM); }
  function rowsIter(pct) { return p53expMin(Math.max(ef, MAXT), pct / 100, LIM); }
  function render() {
    svg.textContent = '';
    for (var g = 0; g <= LIM; g += LIM / 2) {
      svg.appendChild(k.s('line', { class: 'p53-grid', x1: XL, x2: XR, y1: sy(g), y2: sy(g) }));
      svg.appendChild(p53lab(k, XL - 5, sy(g), String(g), 'end'));
    }
    [0.01, 0.1, 1, 10, 100].forEach(function (pct) { svg.appendChild(p53lab(k, sx(pct), YB + 14, pct + '%', pct === 0.01 ? '' : pct === 100 ? 'end' : 'mid')); });
    svg.appendChild(p53lab(k, (XL + XR) / 2, YB + 33, 'share of rows that pass the WHERE filter', 'mid'));
    var a = [], b = [];
    for (var t = LO; t <= HI + 1e-9; t += 0.05) { var pct = Math.pow(10, t); a.push([sx(pct), sy(rowsOff(pct))]); b.push([sx(pct), sy(rowsIter(pct))]); }
    svg.appendChild(k.s('path', { class: 'p53-line ok', d: p53path(b) }));
    svg.appendChild(k.s('path', { class: 'p53-line bad', d: p53path(a) }));
    svg.appendChild(k.s('line', { class: 'p53-cur', x1: sx(sel), x2: sx(sel), y1: YT, y2: YB }));
    var ro = rowsOff(sel), ri = rowsIter(sel);
    svg.appendChild(k.s('circle', { class: 'p53-dot ok', cx: sx(sel), cy: sy(ri), r: 5 }));
    svg.appendChild(k.s('circle', { class: 'p53-dot bad', cx: sx(sel), cy: sy(ro), r: 5 }));
    svg.appendChild(p53lab(k, XL + 4, 12, 'rows returned (LIMIT ' + LIM + ')', ''));
    var visited = Math.min(MAXT, Math.max(ef, Math.ceil(LIM / (sel / 100))));
    var exact = Math.round(ROWS * sel / 100);
    var shown = iter ? ri : ro;
    vars.set({ 'passes filter': (sel < 0.1 ? sel.toFixed(2) : sel < 1 ? sel.toFixed(1) : Math.round(sel)) + '%', 'returned, one pass': ro.toFixed(1), 'returned, iterative': ri.toFixed(1), 'tuples visited (iterative)': '\u2248 ' + visited.toLocaleString('en-US'), 'exact scan of matches': exact.toLocaleString('en-US') + ' distances' });
    var msg = 'The index walk collects <code>hnsw.ef_search = ' + ef + '</code> nearest candidates; the filter then keeps about ' + ef + ' \u00d7 ' + (sel / 100).toFixed(sel < 1 ? 4 : 2) + ' = ' + (ef * sel / 100).toFixed(1) + ' of them. ';
    if (!iter) msg += (ro < LIM - 0.5 ? '<span class="bad">On average only ' + ro.toFixed(1) + ' of the ' + LIM + ' rows you asked for come back, with no error.</span> ' : '<span class="ok">Enough survive.</span> ') + 'This is pgvector before 1.0 with iterative scans off.';
    else msg += 'With iterative scans (the default for HNSW from pgvector 1.0) the scan continues until ' + LIM + ' rows pass or about ' + MAXT.toLocaleString('en-US') + ' tuples (<code>hnsw.max_scan_tuples</code>) have been visited: ' + (ri >= LIM - 0.05 ? '<span class="ok">all ' + LIM + ' rows come back</span>, after visiting about ' + visited.toLocaleString('en-US') + ' tuples.' : '<span class="bad">only ' + ri.toFixed(1) + ' come back</span>: the filter is so selective that the cap stops the scan.');
    if (sel <= 0.5) msg += ' At this selectivity an exact search is the better plan: a B-tree on the filter column finds the ' + exact.toLocaleString('en-US') + ' matching rows and computes ' + exact.toLocaleString('en-US') + ' distances.';
    out.innerHTML = msg;
  }
  var fS = k.slider({ label: 'Rows passing the filter', name: 'Rows passing', min: -2, max: 2, step: 0.1, value: Math.log10(sel), width: 170, fmt: function (v) { var p = Math.pow(10, v); return (p < 0.1 ? p.toFixed(2) : p < 1 ? p.toFixed(1) : Math.round(p)) + '%'; }, on: function (v) { sel = Math.pow(10, v); render(); },
    help: 'The share of the 1 million rows that match the WHERE clause, on a log scale. The index does not know about the filter, so the more selective it is, the fewer of the nearest neighbours it finds survive. Below about 0.5% an exact search on a B-tree index is the better plan.' });
  var fE = k.slider({ label: 'hnsw.ef_search', min: 10, max: 400, step: 10, value: ef, width: 150, on: function (v) { ef = v; render(); },
    help: 'How many nearest candidates one index pass collects before the filter runs. In one pass only ef_search × (share passing) survive on average, so the red curve moves left as you raise it: more rows come back for a selective filter, at the cost of a slower search.' });
  var sI = k.seg([[false, 'One pass (iterative off)'], [true, 'Iterative scan']], iter, function (v) { iter = v; render(); },
    { name: 'Scan', help: '<b>One pass</b>: walk the index once, then filter; if too few rows pass you silently get fewer than 10. <b>Iterative scan</b>: keep walking until 10 rows pass or 20,000 tuples have been visited, so the green curve stays at 10 until the filter becomes very selective.' });
  body.appendChild(k.tools(fS));
  body.appendChild(k.tools(fE));
  body.appendChild(k.tools(sI));
  body.appendChild(k.stage(svg));
  body.appendChild(p53legend(k, [['var(--v-bad)', 'one pass: ef_search candidates, then filter'], ['var(--v-done)', 'iterative scan, capped at max_scan_tuples']]));
  body.appendChild(vars.el);
  body.appendChild(out);
  render();
});
