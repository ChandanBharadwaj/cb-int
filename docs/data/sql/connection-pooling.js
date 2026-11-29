IA.register({
  track: 'sql',
  slug: 'connection-pooling',
  title: 'Connection pooling: HikariCP & PgBouncer',
  tagline: 'A Postgres connection is an operating-system process. You want <b>few of them, kept busy</b>. HikariCP does that inside one JVM, PgBouncer does it across all of them, and each has rules you break at your peril.',
  tldr: {
    problem: 'Opening a connection per request is slow, and thousands of open connections hurt the server. So every app pools. Then the pool itself becomes the failure point: it runs dry, it deadlocks, or a pooler in the middle quietly changes what “a session” means.',
    model: 'Two layers. <b>HikariCP</b>: a small fixed set of connections per JVM; a thread borrows one for a transaction and gives it back. <b>PgBouncer</b>: many client connections share a few server connections. In <b>transaction mode</b> a client keeps a backend only from BEGIN to COMMIT, so nothing that lives in the session survives.',
    hook: '“The pool is exhausted, let’s raise it from 10 to 100.” The pool was exhausted because each request held a connection during a 3-second HTTP call. A bigger pool moves the queue into the database.',
    facts: [
      { v: '1 process', l: 'per connection: Postgres forks a backend for every client. <code>max_connections</code> defaults to 100' },
      { v: '1.21 / 1.24', l: 'PgBouncer: prepared statements in transaction mode since 1.21, on by default (<code>max_prepared_statements = 200</code>) since 1.24' },
      { v: 'Tn × (Cm − 1) + 1', l: 'HikariCP’s minimum pool size to avoid pool deadlock: Tn threads each needing Cm connections at once' }
    ]
  },
  intro: {
    what: 'A <b>connection pool</b> keeps database connections open and lends them out. Your Spring Boot app already has one (HikariCP). When many app instances together want more connections than Postgres should have, a second pooler, usually <b>PgBouncer</b>, sits between them and the database and shares a small number of real connections among everybody.',
    analogy: { icon: '🚕', title: 'Taxis, not private cars', text: 'Giving every employee a company car (a connection each) fills the car park, and most cars sit idle. A taxi rank with a few cars serves everyone, as long as rides are short. But you cannot leave your coat in a taxi and expect to find it in the next one: that is session state under transaction pooling. And if one passenger keeps a taxi waiting outside a shop, everyone else queues.' },
    steps: [
      { t: 'A connection is a process', d: 'For each client, Postgres forks a backend process with its own memory and caches. Creating one costs a fork, authentication and often a TLS handshake.' },
      { t: 'The app pools connections', d: 'HikariCP opens a fixed number at startup. <code>@Transactional</code> borrows one, runs the transaction and returns it.', code: 'spring.datasource.hikari.maximum-pool-size=10\nspring.datasource.hikari.connection-timeout=3000', lang: 'text' },
      { t: 'Pods multiply pools', d: '40 pods × 10 connections = 400 backends, most of them idle. That is when a shared pooler goes in front of the database.' },
      { t: 'PgBouncer multiplexes', d: 'Clients connect to PgBouncer. In transaction mode it lends a server connection per transaction, so hundreds of clients fit into a few dozen backends.', code: '[pgbouncer]\npool_mode = transaction\ndefault_pool_size = 20\nmax_client_conn = 2000', lang: 'text' },
      { t: 'Keep state inside the transaction', d: 'Under transaction pooling the next transaction may run on another backend. Use <code>SET LOCAL</code> and transaction-level advisory locks.' }
    ],
    terms: [
      ['backend', 'The Postgres server process that serves one connection.'],
      ['pool exhaustion', 'All pooled connections are borrowed. New requests wait and then time out.'],
      ['session pooling', 'A client keeps one server connection for as long as it stays connected.'],
      ['transaction pooling', 'A client holds a server connection only while a transaction is open.'],
      ['session state', 'Anything that outlives a transaction on a connection: SET values, prepared statements, session advisory locks, temp tables, LISTEN.'],
      ['multiplexing', 'Serving many client connections with fewer server connections.']
    ]
  },
  visual: {
    title: 'Four clients, two backends: what each pool mode does',
    caption: 'Step through <b>Session pooling</b>, then <b>Transaction pooling</b>, then the third mode to watch a <code>SET</code> and an advisory lock end up on the wrong backend. Colours follow each client’s connection.'
  },
  playground: {
    setup: `CREATE TABLE jobs (id int PRIMARY KEY, state text NOT NULL);
INSERT INTO jobs VALUES (1, 'queued'), (2, 'queued');`,
    presets: [
      { label: 'SET survives COMMIT, SET LOCAL does not', sql: `SET statement_timeout = '5s';            -- session level: stays on this backend\nBEGIN;\nSET LOCAL lock_timeout = '2s';           -- transaction level\nSELECT current_setting('statement_timeout') AS statement_timeout,\n       current_setting('lock_timeout')      AS lock_timeout;\nCOMMIT;\nSELECT current_setting('statement_timeout') AS statement_timeout,\n       current_setting('lock_timeout')      AS lock_timeout;\nRESET statement_timeout;`, note: 'The playground is one session, so think of it as one backend in the pool. After COMMIT, <code>lock_timeout</code> is back to 0 but <code>statement_timeout</code> is still 5s: under transaction pooling, the next client to get this backend inherits it.' },
      { label: 'Prepared statements belong to a backend', sql: `PREPARE job_by_id (int) AS SELECT id, state FROM jobs WHERE id = $1;\nSELECT name, parameter_types::text AS params FROM pg_prepared_statements;\nEXECUTE job_by_id(2);\nDEALLOCATE ALL;\nSELECT count(*) AS prepared_left FROM pg_prepared_statements;`, note: 'A prepared statement exists only on the backend that prepared it. Route the <code>EXECUTE</code> to another backend and you get <code>prepared statement "job_by_id" does not exist</code>. PgBouncer 1.21+ solves this for <b>protocol-level</b> prepares (what JDBC drivers send), not for SQL <code>PREPARE</code>.' },
      { label: 'Advisory locks: session vs transaction', sql: `BEGIN;\nSELECT pg_advisory_xact_lock(1);     -- released at COMMIT\nSELECT pg_advisory_lock(2);          -- released at unlock or disconnect\nCOMMIT;\nSELECT objid AS still_held, mode FROM pg_locks WHERE locktype = 'advisory';\nSELECT pg_advisory_unlock_all();`, note: 'After COMMIT only lock 2 remains, attached to the backend. Behind a transaction pooler the unlock may go to a different backend, and the lock stays until that server connection is closed. Use the <code>_xact_</code> variants.' },
      { label: 'Temp tables: ON COMMIT DROP', sql: `BEGIN;\nCREATE TEMP TABLE scratch_tx (x int) ON COMMIT DROP;\nCOMMIT;\nCREATE TEMP TABLE IF NOT EXISTS scratch_session (x int);\nSELECT relname FROM pg_class WHERE relname LIKE 'scratch%';\nDROP TABLE scratch_session;`, note: 'A plain temp table lives until the session ends, so it lingers on a pooled backend and the next client can see it. <code>ON COMMIT DROP</code> keeps it inside the transaction.' },
      { label: 'The connection budget', sql: `SELECT name, setting, unit\nFROM pg_settings\nWHERE name IN ('max_connections', 'superuser_reserved_connections', 'work_mem',\n               'idle_in_transaction_session_timeout', 'idle_session_timeout')\nORDER BY name;`, note: 'Budget = <code>max_connections</code> minus the reserved slots, minus what migrations, monitoring and admins need. Divide the rest among pods, or give it to PgBouncer. <code>work_mem</code> is per sort or hash node, per backend: more active connections means more memory at risk.' }
    ]
  },
  gotchas: [
    { trap: 'Holding a connection while doing something else', code: `@Transactional\npublic Order checkout(Cart cart) {\n    Order o = orders.save(new Order(cart));\n    PaymentResult r = paymentClient.charge(o);   // 2 s HTTP call, connection held\n    o.markPaid(r);\n    return o;\n}`, lang: 'java', why: 'The connection is borrowed when the transaction starts and returned when it ends. A 2-second remote call inside turns a 5 ms transaction into a 2 s one, and a pool of 10 can then serve only 5 requests per second.', fix: 'Do remote calls outside the transaction: save, commit, call, then update in a second short transaction (with an idempotency key). Also set <code>spring.jpa.open-in-view=false</code>: it defaults to true and keeps the connection until the response is rendered.' },
    { trap: 'Pool deadlock with nested connections', why: 'A thread that already holds a connection asks for a second one (<code>REQUIRES_NEW</code>, an ID generator using its own connection, a nested call through another DataSource bean). If all pool connections are held by threads in the same position, nobody can proceed. It looks like exhaustion, but no query is running.', fix: 'Avoid needing two connections per thread. If you must, size the pool at least <code>Tn × (Cm − 1) + 1</code> (HikariCP’s formula: Tn threads, Cm connections each).' },
    { trap: 'Session SET behind a transaction pooler', code: `-- lands on whichever backend, stays there for the next client\nSET statement_timeout = '5s';\n-- safe: ends with the transaction\nBEGIN;\nSET LOCAL statement_timeout = '5s';\n…\nCOMMIT;`, why: 'PgBouncer lists <code>SET</code>/<code>RESET</code> as unsupported in transaction mode. It only tracks a short list of parameters that the server reports back to it; <code>statement_timeout</code> is not one of them. PgBouncer 1.26 tracks <code>search_path</code> on PG18+ servers.', fix: '<code>SET LOCAL</code> or <code>set_config(name, value, true)</code> inside the transaction, or defaults per role: <code>ALTER ROLE app SET statement_timeout = \'30s\'</code>. Beware Hikari’s <code>connection-init-sql</code>: it runs once per client connection, on one backend.' },
    { trap: '“prepared statement "S_1" does not exist”', why: 'pgJDBC switches to a named server-side prepared statement after a statement has been executed <code>prepareThreshold</code> times (default 5). Behind transaction pooling without prepared-statement support, the next execution may hit a backend that never saw the Parse. The error appears only under load and only after warm-up.', fix: 'PgBouncer 1.21+ with <code>max_prepared_statements &gt; 0</code> (the default is 200 since 1.24). On older versions set <code>prepareThreshold=0</code> in the JDBC URL. SQL-level <code>PREPARE</code>/<code>EXECUTE</code> is still unsupported.' },
    { trap: 'Session advisory locks for “only one instance runs this job”', why: '<code>pg_advisory_lock</code> belongs to the session. In transaction mode the lock is taken on one backend, the transaction ends, and the client moves on. The unlock goes elsewhere and the lock leaks.', fix: '<code>pg_advisory_xact_lock</code> / <code>pg_try_advisory_xact_lock</code> inside the job’s transaction, or connect such tools (schedulers, Flyway, Liquibase) directly to Postgres or through a session-mode pool.' },
    { trap: 'maxLifetime longer than the network allows', why: 'A firewall, load balancer or PgBouncer’s <code>server_idle_timeout</code> silently drops idle connections. Hikari hands out a dead one and the first query fails with <code>This connection has been closed</code> or an I/O error.', fix: 'Set Hikari <code>max-lifetime</code> (default 30 minutes) below every idle or lifetime limit between the app and the database.' },
    { trap: 'Pooling in session mode and expecting savings', why: 'Hikari keeps its connections open for minutes. In session mode each of them pins a backend for that whole time, so 400 client connections still need 400 backends.', fix: 'Transaction mode for the application. Keep a separate session-mode pool (or a direct connection) for tools that need real sessions.' }
  ],
  scenarios: [
    { title: 'Every request fails after exactly 30 seconds',
      symptom: 'During a partner API slowdown, all endpoints (including ones that never call the partner) return 500 with <code>SQLTransientConnectionException: HikariPool-1 - Connection is not available, request timed out after 30000ms</code>. The database is nearly idle.',
      diagnose: `-- on the database: connections are open but doing nothing\nSELECT state, count(*), max(now() - state_change) AS longest\nFROM pg_stat_activity WHERE usename = 'app' GROUP BY state;\n-- idle in transaction | 10 | 00:00:27`,
      cause: 'A <code>@Transactional</code> service method called the partner API. Each call held a connection for the full HTTP timeout. Ten slow calls drained the pool, and every other request queued for Hikari’s default <code>connectionTimeout</code> of 30 s.',
      fix: 'Move the HTTP call out of the transaction and give it a short timeout and a circuit breaker. Lower <code>connection-timeout</code> so overload fails in seconds instead of piling up threads. Turn on leak detection to find other offenders, and add a server-side safety net.',
      fixCode: `spring.datasource.hikari.connection-timeout=3000\nspring.datasource.hikari.leak-detection-threshold=10000\nspring.jpa.open-in-view=false\n# safety net on the server, per role:\n# ALTER ROLE app SET idle_in_transaction_session_timeout = '15s';`, lang: 'text' },
    { title: 'Random “prepared statement does not exist” after adding PgBouncer',
      symptom: 'After moving to PgBouncer in transaction mode, about 1 in 200 requests fails with <code>ERROR: prepared statement "S_3" does not exist</code>. Integration tests pass. It starts a minute after each deploy.',
      diagnose: `-- pgbouncer admin console\nSHOW VERSION;\nSHOW CONFIG;      -- look for max_prepared_statements\nSHOW POOLS;`,
      cause: 'An old PgBouncer (before 1.21) with no prepared-statement tracking. pgJDBC promoted hot statements to named server-side statements after five executions, and later executions were routed to backends that had never prepared them.',
      fix: 'Upgrade PgBouncer and set <code>max_prepared_statements</code>; it then rewrites statement names and prepares them on each backend as needed. As a stop-gap, disable server-side prepares in the driver.',
      fixCode: `; pgbouncer.ini (1.21+; the default is 200 since 1.24)\nmax_prepared_statements = 200\n\n# stop-gap in the JDBC URL\njdbc:postgresql://pgbouncer:6432/shop?prepareThreshold=0`, lang: 'text' },
    { title: 'A Lambda burst took the database down',
      symptom: 'A marketing e-mail triggered 900 concurrent Lambda invocations. Postgres logged <code>FATAL: sorry, too many clients already</code>; the main application lost its connections too.',
      diagnose: `SELECT application_name, count(*) FROM pg_stat_activity GROUP BY 1 ORDER BY 2 DESC;\nSHOW max_connections;`,
      cause: 'Each function instance is its own process with its own pool, and instances cannot share connections. 900 instances × even one connection is 900 backends, opened within seconds, many left idle while instances were frozen.',
      fix: 'Put a pooler between the functions and the database (PgBouncer in transaction mode, or a managed proxy such as RDS Proxy). Inside the function use a pool of 1, created outside the handler. Cap the function’s concurrency to what the database can absorb, and give the main application its own reserved share of connections.',
      fixCode: `; pgbouncer.ini: the functions get a bounded slice\n[databases]\nshop = host=pg-primary dbname=shop pool_size=30\n\n[pgbouncer]\npool_mode = transaction\nmax_client_conn = 5000\nquery_wait_timeout = 10`, lang: 'text' }
  ],
  puzzles: [
    { kind: 'predict', q: 'What is statement_timeout after this, on the same connection?', code: `SET statement_timeout = '5s';\nBEGIN;\nSET LOCAL statement_timeout = '1s';\nCOMMIT;\nSELECT current_setting('statement_timeout') AS t;`, options: ['0', '1s', '5s', 'Error: SET LOCAL after SET'], answer: 2, explain: '<code>SET LOCAL</code> ends with the transaction and the value falls back to the <b>session</b> setting, 5s. That session value stays on the backend, which is the part a transaction pooler will hand to a stranger.' },
    { kind: 'predict', q: 'How many advisory locks does the session hold at the end?', code: `BEGIN;\nSELECT pg_advisory_xact_lock(1);\nSELECT pg_advisory_lock(2);\nCOMMIT;\nSELECT count(*) AS held FROM pg_locks WHERE locktype = 'advisory';`, options: ['0', '1', '2', 'Error: cannot mix lock types'], answer: 1, explain: 'The transaction-level lock is released at COMMIT. The <b>session-level</b> lock 2 survives until it is unlocked or the connection closes.' },
    { kind: 'concept', q: '8 worker threads. Each opens a transaction and, inside it, calls a method marked <code>REQUIRES_NEW</code>. Hikari pool size is 8. What happens under full load?', options: ['It works: REQUIRES_NEW reuses the connection', 'All 8 threads hold one connection and wait for a second: pool deadlock until connectionTimeout', 'Hikari grows the pool automatically', 'Postgres raises a deadlock error (40P01)'], answer: 1, explain: '<code>REQUIRES_NEW</code> suspends the outer transaction and needs a <b>second</b> connection. With Tn = 8 and Cm = 2 the minimum pool is 8 × (2 − 1) + 1 = 9. Postgres sees no deadlock: the waiting happens inside the JVM.' },
    { kind: 'concept', q: '50 pods, each with a Hikari pool of 10, connect through PgBouncer in <b>session</b> mode with <code>default_pool_size = 40</code>. How many pods’ connections can be served at once?', options: ['All 500', '40 client connections; the rest wait', '50, one per pod', '400'], answer: 1, explain: 'In session mode a client connection pins a server connection while it stays connected, and Hikari keeps connections open. Only 40 get a backend. Transaction mode is what lets 500 mostly idle clients share 40.' },
    { kind: 'concept', q: 'Which of these is safe behind PgBouncer in transaction mode?', options: ['LISTEN order_events', "SET search_path = tenant_42 (then query in a later transaction)", 'BEGIN; SET LOCAL lock_timeout = \'3s\'; ALTER TABLE …; COMMIT;', 'DECLARE c CURSOR WITH HOLD FOR SELECT …'], answer: 2, explain: 'Everything in option 3 happens inside one transaction, on one backend. <code>LISTEN</code>, session-level <code>SET</code> and <code>WITH HOLD</code> cursors need a session that the pooler does not give you.' },
    { kind: 'concept', q: 'The DB server has 8 cores. p99 latency is bad and Hikari reports many pending threads. Total pool size across pods is 400. Best first move?', options: ['Raise the pools to 800', 'Raise max_connections to 2000', 'Find out what holds connections (long transactions, remote calls) and shrink toward a few dozen active backends', 'Switch PgBouncer to statement mode'], answer: 2, explain: 'An 8-core server does useful work for a few dozen active queries at most. Beyond that, extra backends only add context switching and lock contention. Pending threads mean connections are held too long, not that there are too few.' },
    { kind: 'concept', q: 'Why does a serverless function usually use a pool size of 1?', options: ['Postgres limits serverless clients to one connection', 'An instance handles one request at a time, so extra connections would only sit idle and count against max_connections', 'Pools are not allowed outside a JVM', 'To enable prepared statements'], answer: 1, explain: 'Concurrency comes from the number of <b>instances</b>, not from threads within one. Each instance needs one connection, and a shared external pooler turns those into a bounded number of backends.' }
  ],
  interview: [
    { q: 'Why is a Postgres connection expensive?', a: '<p>Postgres uses a <b>process per connection</b>. Connecting means a fork, authentication, often a TLS handshake, and filling per-backend caches (catalog and relation caches, prepared plans). Each backend holds memory, and each active one can use <code>work_mem</code> per sort or hash node. Shared structures such as the lock table are sized by <code>max_connections</code>, which needs a restart to change. Many active backends on few cores means context switching and contention. PG14 made large numbers of <i>idle</i> connections much cheaper for snapshot computation, but the advice is unchanged: few, busy connections.</p>', lvl: 'core' },
    { q: 'How do you size a HikariCP pool?', a: '<p>From the database’s capacity, not from the request rate. Start from HikariCP’s guidance, about <code>(cores × 2) + effective spindles</code> active connections for the <b>whole database</b>, and divide by the number of app instances. Use a fixed-size pool (leave <code>minimumIdle</code> unset). Then measure: active vs pending connections and acquisition time. If threads wait, find out what holds connections before adding more. If a thread can need two connections, respect <code>Tn × (Cm − 1) + 1</code>.</p><p>The pods × pool arithmetic is animated on <a href="postgres-in-production.html">Postgres in production</a>.</p>', fu: 'Why can a smaller pool be faster? (Less contention on CPU, locks and cache in the database; the queue waits in the app, where it is cheap.)', lvl: 'core' },
    { q: 'Which Hikari settings matter in production?', a: '<ul><li><code>maximumPoolSize</code> (default 10): the budget per instance.</li><li><code>connectionTimeout</code> (default 30 s): how long a thread waits for a connection. Lower it so overload fails fast.</li><li><code>maxLifetime</code> (default 30 min): retire connections before the network or pooler does.</li><li><code>leakDetectionThreshold</code> (off by default): logs a stack trace when a connection is held longer than the threshold.</li><li>Metrics: active, idle, pending, acquire time, usage time, timeouts.</li></ul>', lvl: 'core' },
    { q: 'PgBouncer pool modes: session, transaction, statement?', a: '<p><b>Session</b>: a server connection is assigned when the client connects and released when it disconnects. Everything works; little multiplexing with long-lived clients. <b>Transaction</b>: assigned per transaction and released at COMMIT/ROLLBACK. High multiplexing; session features break. <b>Statement</b>: released after every statement, so multi-statement transactions are not allowed. Applications use transaction mode. Pools are kept per (database, user) pair, each up to <code>default_pool_size</code>.</p>', lvl: 'core' },
    { q: 'What breaks in transaction mode, and what are the fixes?', a: '<ul><li>Session <code>SET</code>/<code>RESET</code> → <code>SET LOCAL</code>, <code>set_config(…, true)</code>, or role-level defaults.</li><li>Session advisory locks → <code>pg_advisory_xact_lock</code>.</li><li>SQL <code>PREPARE</code>/<code>DEALLOCATE</code> → unsupported. Protocol-level prepared statements work from PgBouncer 1.21 with <code>max_prepared_statements</code> (default 200 since 1.24).</li><li><code>LISTEN</code> → needs a session; use a direct connection. (<code>NOTIFY</code> works.)</li><li><code>WITH HOLD</code> cursors, session temp tables → keep them inside one transaction (<code>ON COMMIT DROP</code>).</li></ul><p>Also remember: a long or idle-in-transaction client still pins a backend.</p>', lvl: 'deep' },
    { q: 'How does PgBouncer make prepared statements work in transaction mode?', a: '<p>It intercepts the protocol-level Parse, Bind, Execute and Close messages. It remembers each client’s named statements, gives them its own internal names, and when a client executes one on a backend that does not have it yet, PgBouncer prepares it there first. <code>max_prepared_statements</code> bounds how many it keeps per server connection. It cannot see inside SQL text, so <code>PREPARE</code>/<code>EXECUTE</code> statements are not covered.</p>', lvl: 'deep' },
    { q: 'How do you diagnose pool exhaustion?', a: '<p>App side: Hikari metrics (pending &gt; 0, rising acquire time), the timeout exception, leak detection stack traces, a thread dump showing where connection holders are parked. Database side: <code>pg_stat_activity</code> grouped by <code>state</code>. Many <b>idle in transaction</b> means the app holds connections while doing other work. Many <b>active</b> with a wait event means lock or I/O trouble. Many <b>idle</b> while the app starves means the pool is too small or leaking. PgBouncer: <code>SHOW POOLS</code> (<code>cl_waiting</code>, <code>maxwait</code>).</p>', lvl: 'core' },
    { q: 'Which timeouts protect the system, and in what order should they fire?', a: '<p>From inside out: <code>lock_timeout</code> and <code>statement_timeout</code> on the role; <code>idle_in_transaction_session_timeout</code> for abandoned transactions (PG17 adds <code>transaction_timeout</code>); PgBouncer <code>query_wait_timeout</code> for clients waiting for a backend; Hikari <code>connectionTimeout</code> for threads waiting for a pool connection; then the HTTP request timeout. Each outer timeout should be a little longer than the inner ones it wraps, so the inner layer reports the real cause.</p>', lvl: 'deep' },
    { q: 'How do you handle connections from serverless functions?', a: '<p>Instances scale out fast, each with its own connection, and cannot share a pool. So: an external pooler in transaction mode (PgBouncer, or a managed one such as RDS Proxy), a pool of 1 per instance created outside the handler so warm invocations reuse it, a concurrency limit derived from the database’s budget, and short idle timeouts so frozen instances do not hoard connections. Managed proxies can “pin” a client to a backend when it uses session state, which removes the multiplexing, so the same no-session-state rules apply.</p>', lvl: 'core' },
    { q: 'Do virtual threads (Java 21) change pool sizing?', a: '<p>No. Virtual threads make <i>waiting</i> cheap, so you can have tens of thousands of concurrent requests, but the database can still only run a few dozen queries at once. The pool becomes the deliberate bottleneck: keep it small, keep <code>connectionTimeout</code> short, and make sure requests do not hold a connection while blocked on something else, because now there can be far more of them queued.</p>', lvl: 'deep' },
    { q: 'Where should PgBouncer run?', a: '<p>Common placements: next to the database (one place to enforce the server-side budget), as a sidecar per pod (no extra hop, but it does not cap the total), or as a shared service behind a load balancer. PgBouncer is single-threaded, so one process is limited to one core; run several for high throughput. It is also a hop that must be made highly available and included in failover: after a database failover, PgBouncer has to point at the new primary (see <a href="replication-failover.html">Replication & failover</a>).</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Keep the transaction short', lang: 'java', code: `@Service
public class CheckoutService {
    private final TransactionTemplate tx;
    private final PaymentClient payments;
    private final OrderRepository orders;

    public Order checkout(Cart cart, String idempotencyKey) {
        // 1) short transaction: connection held for milliseconds
        Order order = tx.execute(s -> orders.save(Order.pending(cart, idempotencyKey)));

        // 2) slow remote call: NO connection held
        PaymentResult result = payments.charge(order.getId(), order.getTotal(), idempotencyKey);

        // 3) second short transaction
        return tx.execute(s -> {
            Order o = orders.findById(order.getId()).orElseThrow();
            o.markPaid(result.reference());
            return o;
        });
    }
}`, note: 'With <code>spring.jpa.open-in-view=false</code>. The idempotency key makes a retry safe if the process dies between steps 2 and 3.' },
    { title: 'Hikari + pgJDBC behind PgBouncer', lang: 'yaml', code: `spring:
  jpa:
    open-in-view: false
  datasource:
    url: jdbc:postgresql://pgbouncer:6432/shop?ApplicationName=checkout
    hikari:
      maximum-pool-size: 10          # fixed-size: minimum-idle left unset
      connection-timeout: 3000       # fail fast when the pool is empty
      max-lifetime: 600000           # below PgBouncer / network idle limits
      leak-detection-threshold: 10000
      # no connection-init-sql with SET: it would land on one arbitrary backend`, note: 'Per-role defaults replace session SETs: <code>ALTER ROLE app SET statement_timeout = \'30s\'</code>.' },
    { title: 'pgbouncer.ini for an application pool', lang: 'text', code: `[databases]
shop = host=pg-primary port=5432 dbname=shop

[pgbouncer]
listen_port = 6432
pool_mode = transaction
max_client_conn = 2000          ; client side: cheap
default_pool_size = 40          ; server side, per (database, user) pair
max_db_connections = 80         ; hard cap towards Postgres
max_prepared_statements = 200   ; protocol-level prepared statements (1.21+)
query_wait_timeout = 15         ; seconds a client may wait for a server connection
server_idle_timeout = 600
idle_transaction_timeout = 60   ; close clients that sit idle in a transaction`, note: 'Migration tools and anything using <code>LISTEN</code> or session advisory locks connect straight to Postgres, or to a second database entry with <code>pool_mode = session</code>.' },
    { title: 'Transaction-scoped settings and locks', lang: 'java', code: `@Transactional
public void runNightlyRollup() {
    // one instance at a time, released automatically at commit/rollback
    Boolean got = jdbc.queryForObject(
        "SELECT pg_try_advisory_xact_lock(hashtext('nightly-rollup'))", Boolean.class);
    if (!Boolean.TRUE.equals(got)) return;

    // applies to this transaction only: safe behind transaction pooling
    jdbc.execute("SET LOCAL statement_timeout = '10min'");
    jdbc.update("INSERT INTO daily_totals SELECT … ON CONFLICT (day) DO UPDATE SET …");
}`, note: 'Both the lock and the setting disappear at COMMIT, so nothing is left behind on the pooled backend.' }
  ]
});
