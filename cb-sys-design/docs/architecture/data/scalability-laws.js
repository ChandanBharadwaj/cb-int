(function () {
/* Shared maths for the calculator and the knobs. */
const usl = (n, a, b) => n / (1 + a * (n - 1) + b * n * (n - 1));
const amdahl = (n, s) => 1 / (s + (1 - s) / n);
const peakN = (a, b) => (b > 0 ? Math.sqrt((1 - a) / b) : Infinity);
/* Model used by the calculator: N nodes, each with mean service time S when alone.
   Cluster capacity X(N) = C(N) / S. Each node is an M/M/1 queue whose effective
   service time is stretched by contention and coherency: S_eff = S · N / C(N). */
function model(v) {
  const a = v.a / 100, b = v.b / 10000, S = v.S / 1000;
  const C = usl(v.N, a, b), X = C / S, rho = v.lam / X, Seff = S * v.N / C;
  const R = rho < 1 ? Seff / (1 - rho) : Infinity;
  return { a, b, C, X, rho, Seff, R };
}

SD.register({
  slug: 'scalability-laws',
  domain: 1,
  title: 'Scalability Laws',
  examples: "Amdahl, Gunther's USL, Little",
  tagline: 'Five small formulas that tell you <b>how much faster more machines make you</b>, why throughput can <b>go down</b> when you add nodes, and why latency <b>explodes</b> long before a server reaches 100% busy.',
  tldr: {
    problem: 'Teams assume that twice the machines give twice the capacity, pick pool sizes by gut feel, and run servers "efficiently" at 90% busy. Then the 2× bigger cluster is only 1.3× faster, the bigger database connection pool makes the database slower, and the slowest 1% of requests (the 99th percentile, written <b>p99</b>) take three times longer during a 10% traffic bump.',
    idea: 'Five small formulas explain all of this. <b>Amdahl\'s law</b>: the part of the work that cannot run in parallel (the <b>serial fraction</b>) caps how much faster more machines can make you. <b>The Universal Scalability Law (USL)</b>, by Neil Gunther, adds the cost of machines keeping each other in sync, which makes throughput <b>peak and then fall</b> as you add machines. <b>Little\'s Law</b>, written L = λW, says the number of requests in the system (L) equals the arrival rate (λ, "lambda") times the time each one spends there (W). It sizes every pool and queue. <b>Queueing theory</b> says waiting time grows like ρ/(1−ρ), where ρ ("rho") is <b>utilisation</b>, the share of time a server is busy. <b>The tail at scale</b> says that when one request calls many servers in parallel (<b>fan-out</b>), rare slowness becomes the common case.',
    insight: 'Interviewers want you to say: "Scaling is limited by what is <b>shared</b>: a lock, a leader, a database, a round of coordination. I would <b>measure throughput at 1, 2, 4 and 8 nodes and fit the USL curve to those points</b>, plan to run below about 70% utilisation, and size pools with Little\'s Law, not intuition."',
    numbers: [
      { v: '20×', l: 'maximum speed-up when 5% of the work is serial, however many cores you add (Amdahl, 1967)' },
      { v: '63%', l: 'requests slower than 1 s when each one calls 100 servers that are each slow 1% of the time (Dean & Barroso, 2013)' },
      { v: '(2 × cores) + spindles', l: 'HikariCP\'s starting point for a database connection pool (spindles = spinning disks), a <em>rule of thumb</em> to load-test' }
    ]
  },

  intro: {
    what: 'A service gets <b>requests</b>, and <b>workers</b> handle them. A worker can be a processor core, a thread or a whole machine (a <b>node</b>). Two numbers describe how well it goes. <b>Throughput</b> is how many requests are finished per second. <b>Latency</b> is how long one request takes. "Scaling" means adding workers to get more throughput. The scalability laws are short formulas that predict what really happens when you add workers or add load.<br><br><b>Law 1, Amdahl\'s law.</b> Some work can be split among workers, and some cannot: only one worker at a time can hold a lock, or be the leader. The part that cannot be split is the <b>serial fraction</b>. If 5% of the work is serial, then even with unlimited workers you are at most 1/0.05 = <b>20× faster</b>, because that 5% still runs one at a time. With 32 workers you get 12.5×, not 32×.<br><br><b>Law 2, the Universal Scalability Law (USL).</b> It adds a second cost. Workers also spend time keeping each other up to date, for example telling every other node that a cached value changed. This is called <b>coherency</b> (or crosstalk). It grows with the number of <i>pairs</i> of workers, so roughly with N². The result: throughput rises, reaches a <b>peak</b>, and then <b>falls</b> when you add more nodes. The USL uses two measured numbers: <b>α</b> ("alpha", contention: the waiting for a shared thing, the same as Amdahl\'s serial fraction) and <b>β</b> ("beta", coherency).<br><br><b>Law 3, Little\'s Law: L = λW.</b> <b>λ</b> is the arrival rate (requests per second). <b>W</b> is the time one request spends in the system. <b>L</b> is how many requests are inside at the same moment. At 800 requests a second, each taking 0.05 s, 800 × 0.05 = 40 requests are in progress on average. That tells you how many threads or database connections you need.<br><br><b>Law 4, the queueing knee.</b> <b>Utilisation</b>, written <b>ρ</b>, is the share of time a server is busy. Requests do not arrive evenly, so a busy server makes some of them wait in a queue. For the simplest queue model, response time = service time ÷ (1 − ρ). At 50% busy that is 2× the service time, at 90% it is 10×, at 99% it is 100×. The curve bends sharply upward around 70 to 80%, and that bend is called the <b>knee</b>.<br><br><b>Law 5, the tail at scale.</b> The <b>tail</b> is the slowest few percent of responses. If one user request calls 100 servers in parallel (a <b>fan-out</b>) and must wait for all of them, it is as slow as the slowest one. Each server is slow only 1% of the time, but the chance that at least one of 100 is slow is 63%.<br><br>Why this matters: together the laws turn "will it scale?" into numbers you can check before you buy machines. They also say where to look when scaling stops: at whatever the workers <b>share</b>.',
    analogy: {
      icon: '🍳',
      title: 'A restaurant kitchen',
      text: 'Add cooks and dishes come out faster, until they all queue for the <b>one oven</b> (contention, Amdahl). Add even more and they spend their time <b>asking each other</b> what is done (coherency), so output actually falls. At the front, the number of diners waiting equals arrival rate × time each spends (<b>Little\'s Law</b>), and when the kitchen is almost fully busy, the queue at the door grows <b>much faster than the load</b>. The analogy is loose on one point: computers can sometimes remove the oven (split the lock into several); kitchens rarely can.'
    },
    problem: 'Your search service handles <b>2,000 requests a second on 10 nodes</b>, so 200 per node. Marketing plans a launch at 4,000 requests a second. The obvious sum is 4,000 ÷ 200 = 20 nodes, so you order 10 more.<br><br>On launch day three things go wrong. <b>Throughput tops out at 2,700</b>, not 4,000: the 10 new nodes added only 700, because every request takes the same database row lock and the nodes spend time keeping a shared cache in sync. <b>The p99 latency goes from 120 ms to 900 ms</b>: the nodes are 90% busy, so every small burst turns into a long queue. And the 200 extra database connections you added "to be safe" make it <b>worse</b>: 400 connections now compete for 16 processor cores.<br><br>Nothing was broken. The plan assumed a straight line, and real systems follow a curve. So the questions are: <b>how much capacity does each extra node really add, and how busy can a server run before latency breaks?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Twice the nodes, twice the throughput',
        text: 'The obvious plan: measure one node (200 requests a second), multiply by the number of nodes, and run them 90% busy to save money. Make the thread pool and the database connection pool "big, to be safe". <b>This works until the nodes share something</b>, such as a lock or a database, or until traffic comes in bursts. Both are almost always true.',
        scene: {
          nodes: [
            { id: 'u', label: 'Traffic', sub: '4,000 req/s', kind: 'client', at: [210, 0] },
            { id: 'a', label: 'Node 1..10', sub: '200 req/s each', kind: 'compute', at: [70, 110] },
            { id: 'b', label: 'Node 11..20', sub: 'just added', kind: 'compute', at: [350, 110] },
            { id: 'db', label: 'Database', sub: 'pool = 200', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'u', to: 'a' }, { from: 'u', to: 'b' }, { from: 'a', to: 'db' }, { from: 'b', to: 'db' }],
          flow: [['u>a', 'u>b'], ['a>db', 'b>db']],
          badges: { b: ['+2,000?', 'info'] }
        }
      },
      {
        stage: 'breaks',
        title: 'Shared things set the ceiling',
        text: 'Every request takes the same row lock, and the nodes keep a shared cache in sync. So each new node adds less than the one before, and then starts to <b>slow the others down</b>. The servers are 90% busy, so small bursts become long queues. The 400 database connections fight over 16 cores. <b>This is the problem: capacity does not grow in a straight line</b>, and a server that is nearly full has no room for a burst.',
        scene: {
          nodes: [
            { id: 'u', label: 'Traffic', sub: 'p99 900 ms', kind: 'client', at: [210, 0] },
            { id: 'a', label: 'Node 1..10', sub: '90% busy', kind: 'compute', at: [70, 110] },
            { id: 'b', label: 'Node 11..20', sub: 'adds only 35%', kind: 'compute', at: [350, 110] },
            { id: 'db', label: 'Database', sub: '400 conns, 16 cores', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'u', to: 'a' }, { from: 'u', to: 'b' }, { from: 'a', to: 'db' }, { from: 'b', to: 'db' }, { from: 'a', to: 'b', bidi: true, dashed: true }],
          flow: [['u>a', 'u>b'], ['a>b'], ['a>db', 'b>db']],
          err: ['db'], warn: ['a', 'b'],
          badges: { db: ['lock queue', 'err'], u: ['2,700 max', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Measure, fit, remove the shared part',
        text: 'Measure throughput at a few cluster sizes and fit the USL curve, so you know where it peaks. Split the hot lock so that each group of nodes has its own (<b>sharding</b>). Keep utilisation near 60 to 70%. Size the database pool from <b>Little\'s Law</b>: busy connections = queries per second × seconds each one holds a connection. <b>This is the fix because</b> it removes what the nodes were queueing for, and leaves room for bursts. Choose a higher utilisation (80 to 90%) only for batch work, where nobody is waiting for the answer.',
        scene: {
          nodes: [
            { id: 'u', label: 'Traffic', sub: 'p99 130 ms', kind: 'client', at: [210, 0] },
            { id: 'a', label: 'Shard A', sub: '65% busy', kind: 'compute', at: [70, 110] },
            { id: 'b', label: 'Shard B', sub: '65% busy', kind: 'compute', at: [350, 110] },
            { id: 'db', label: 'Database', sub: 'pool = λ × W', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'u', to: 'a' }, { from: 'u', to: 'b' }, { from: 'a', to: 'db' }, { from: 'b', to: 'db' }],
          flow: [['u>a', 'u>b'], ['a>db', 'b>db']],
          ok: ['a', 'b', 'db'],
          badges: { db: ['33 conns', 'ok'], u: ['4,000 ✓', 'ok'] }
        }
      }
    ],
    usedBy: ['Google (The Tail at Scale)', 'HikariCP and Spring Boot pool sizing', 'Java 21 virtual threads (Java enhancement proposal (JEP) 444)', 'Performance Dynamics (USL capacity planning)', 'Database and high-performance computing (HPC) benchmarking', 'Cloud autoscaling targets'],
    whenToUse: [
      '<b>Capacity planning</b>: how many nodes for next year\'s traffic, and where the curve stops paying',
      '<b>Sizing</b> thread pools, connection pools, queues, Kafka consumers and autoscaling targets',
      'Explaining why a system <b>stopped scaling</b> or why p99 latency jumped with only a small traffic increase'
    ],
    whenNot: [
      'As a replacement for a <b>load test</b>: the formulas need measured inputs and they are best-case models',
      'For availability questions: use <a href="reliability-math.html">Reliability Math</a> for nines and chains of dependencies',
      'For cost alone: the laws tell you efficiency per node, but pricing and commitments live in <a href="finops.html">FinOps</a>'
    ],
    glossary: [
      { term: 'Throughput and latency', def: 'Throughput: requests finished per second. Latency (response time): how long one request takes, including any waiting.' },
      { term: 'Node / worker', def: 'One unit that does work in parallel with others: a machine, a core or a thread.' },
      { term: 'Speed-up', def: 'Time on 1 worker divided by time on N workers (or throughput on N divided by throughput on 1).' },
      { term: 'Serial fraction', def: 'The share of the work that cannot run in parallel, such as a single lock or a single leader.' },
      { term: 'Universal Scalability Law (USL)', def: 'Gunther\'s formula for the capacity of N workers: C(N) = N / (1 + α(N−1) + βN(N−1)). C(N) is capacity relative to one worker.' },
      { term: 'Contention (α, alpha)', def: 'Time lost queueing for a shared resource; grows linearly with the number of workers.' },
      { term: 'Coherency (β, beta)', def: 'Time lost keeping workers consistent with each other (crosstalk); grows with the number of pairs, about N².' },
      { term: 'Peak N*', def: 'The number of workers at which USL throughput is highest. Beyond it, adding workers lowers throughput (retrograde scaling).' },
      { term: 'Arrival rate (λ, lambda)', def: 'How many requests arrive per second.' },
      { term: 'Service time (S)', def: 'How long a worker needs to handle one request when nothing else is waiting.' },
      { term: 'Utilisation (ρ, rho)', def: 'The fraction of time a server is busy: arrival rate × service time ÷ number of servers.' },
      { term: 'Little\'s Law', def: 'L = λW: the average number of items in a stable system equals the arrival rate times the average time each item spends there.' },
      { term: 'M/M/1 queue', def: 'The simplest queue model: requests arrive at random moments, service times vary at random, and there is 1 server. Its mean response time is S / (1 − ρ).' },
      { term: 'Kingman\'s formula', def: 'An estimate of waiting time for less tidy queues: the M/M/1 waiting time multiplied by a variability factor. Burstier arrivals or more uneven service times mean longer waits at the same utilisation.' },
      { term: 'The knee', def: 'The part of the latency curve, around 70 to 80% utilisation, where waiting time starts to rise steeply.' },
      { term: 'Percentile (p50, p95, p99)', def: 'p99 is the latency that 99% of requests beat; the slowest 1% are worse. p50 is the median, the typical request.' },
      { term: 'Tail latency', def: 'The slowest responses, usually measured as the 99th or 99.9th percentile (p99, p99.9).' },
      { term: 'Fan-out, root and leaf', def: 'One request (handled by the root) sends sub-requests to many servers (the leaves) in parallel and waits for all the answers.' },
      { term: 'Hedged request', def: 'A second copy of a request sent to another replica if the first has not answered within a short delay; the first reply wins.' },
      { term: 'Pool (thread pool, connection pool)', def: 'A fixed set of reusable threads or database connections. Its size limits how many requests can be in progress at once.' },
      { term: 'Shard', def: 'To split data or work into independent groups, each with its own lock and storage, so the groups do not wait for each other.' },
      { term: 'Headroom', def: 'Spare capacity kept free for bursts and for the extra load when a node fails.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Amdahl (1967)</b>: with serial fraction s, speed-up on N workers is <code>1 / (s + (1−s)/N)</code>, and can never exceed <code>1/s</code>',
      '<b>Gustafson (1988)</b>: if the problem grows with the machine (more workers are given more data), the scaled speed-up is <code>N − s(N−1)</code>, close to a straight line',
      '<b>Universal Scalability Law, USL (Gunther, 1993)</b>: <code>C(N) = N / (1 + α(N−1) + βN(N−1))</code>; with β &gt; 0 throughput <b>peaks</b> at <code>N* = √((1−α)/β)</code> and then falls',
      '<b>Little (1961)</b>: <code>L = λW</code> for any stable system, whatever the pattern of arrivals: requests in progress = throughput × time in system',
      '<b>Queueing</b>: in an M/M/1 queue (random arrivals, random service times, 1 server) the time in the system is <code>W = 1/(μ−λ)</code>, where μ ("mu") is the rate at which the server can finish requests. Waiting grows like <code>ρ/(1−ρ)</code>, and <b>Kingman</b> multiplies it by the variability <code>(c<sub>a</sub>² + c<sub>s</sub>²)/2</code> (how uneven the arrivals and the service times are)',
      '<b>Tail at scale (2013)</b>: a request that waits for N parallel calls, each slow with probability p, is slow with probability <code>1 − (1−p)<sup>N</sup></code>'
    ],
    nonFunctional: [
      '<b>Scaling efficiency</b> C(N)/N ≥ 0.7 at the planned cluster size (each node delivers at least 70% of what one node alone does), measured, not assumed',
      'Planned cluster size well below the fitted <b>peak N*</b> (e.g. ≤ 0.5·N*)',
      'Steady-state utilisation ≤ <b>60–70%</b> for latency-sensitive services (<em>rule of thumb</em>), leaving room for bursts and failover',
      'Every pool sized from <b>Little\'s Law</b> with measured λ and W, plus headroom, and bounded by what the downstream system can serve',
      'Fan-out services meet their latency target, the service level objective (SLO), at the <b>p99 of the leaves</b>, not the median, with hedged or tied requests where needed (tied: send to two replicas at once and cancel the slower)',
      'A capacity model reviewed whenever a load test, release or traffic forecast changes it'
    ],
    outOfScope: [
      '<b>Straight-line extrapolation</b>: "1 node does 200 req/s, so 50 nodes do 10,000"',
      '<b>Running hot to save money</b>: 90–95% average utilisation on an interactive service',
      '<b>"Bigger pool = faster"</b>: hundreds of database (DB) connections per app instance against a database with a few dozen cores',
      '<b>Averages only</b>: planning with mean latency when users feel p99 and fan-out multiplies it',
      'Using Little\'s Law on a system that is <b>not stable</b> (arrivals above capacity, queue growing without bound)'
    ]
  },

  calculator: {
    intro: 'This models a cluster of identical nodes behind a load balancer. You set how much the nodes get in each other\'s way (<b>α</b>, contention, and <b>β</b>, coherency), how many nodes there are, how much traffic arrives and how long one request takes. The outputs show the capacity you really get, how busy the nodes are, the resulting response time, and how many requests are in progress at once. Watch two things: the <b>peak N*</b> (more nodes than this makes things worse) and <b>utilisation</b> (above about 70% the response time climbs fast). Try raising the nodes from 16 to 128 with the default values: eight times the nodes give slightly <b>less</b> capacity (8.6× falls to 8.3×), because the peak is at about 44 nodes.',
    inputs: [
      { id: 'a', label: 'Work that cannot run in parallel (contention α)', help: 'Share of each request spent waiting for something only one worker can use at a time, such as a lock. This is Amdahl\'s serial fraction. Lower is better.', min: 0, max: 30, step: 0.5, value: 5, unit: '%' },
      { id: 'b', label: 'Cost of nodes keeping each other in sync (coherency β)', help: 'Extra work per pair of nodes, such as telling each other that cached data changed. Shown in units of one ten-thousandth, so 5 means β = 0.0005. Lower is better; 0 means no peak.', min: 0, max: 50, step: 0.5, value: 5, unit: '× 10⁻⁴' },
      { id: 'N', label: 'Number of nodes (or cores, or workers)', help: 'How many workers share the load.', min: 1, max: 256, value: 16 },
      { id: 'lam', label: 'Traffic: requests arriving per second (λ)', help: 'The arrival rate, written λ (lambda).', min: 10, max: 20000, value: 800, log: true, unit: 'req/s' },
      { id: 'S', label: 'Time to serve one request on an idle node', help: 'The service time S: how long a request takes when there is no queue and no other node. One node alone can then do 1000 ÷ S requests a second.', min: 1, max: 200, value: 10, unit: 'ms' },
      { id: 'M', label: 'Parallel calls made by one request (fan-out)', help: 'How many servers one user request calls at the same time and must wait for.', min: 1, max: 500, value: 50, log: true }
    ],
    outputs: [
      { label: 'Speed-up by Amdahl\'s law (contention only)', help: 'How many times faster than one node, if only α mattered. The bracket is the ceiling 1/α that no number of nodes can pass. Higher is better.', f: (v) => { const s = v.a / 100; return amdahl(v.N, s).toFixed(1) + '×' + (s > 0 ? ' (max ' + (1 / s).toFixed(0) + '×)' : ''); } },
      { label: 'Real capacity by the USL, and the best cluster size N*', help: 'Capacity as a multiple of one node, with both α and β. N* is the number of nodes where capacity is highest; beyond it, more nodes give less.', f: (v) => { const m = model(v), p = peakN(m.a, m.b); return m.C.toFixed(1) + '× · peak at N* ≈ ' + (isFinite(p) ? Math.round(p) : '∞'); } },
      { label: 'How busy the nodes are (utilisation ρ)', help: 'Traffic divided by the capacity of the cluster. Keep it under about 70% for services where people wait for the answer. At 100% or more the queue never empties.', fmt: 'pct', f: (v) => model(v).rho },
      { label: 'Average response time', help: 'Service time plus time spent waiting in the queue. Lower is better. It rises steeply as utilisation approaches 100%.', f: (v) => { const m = model(v); return isFinite(m.R) ? SD.fmt.dur(m.R * 1000) : 'unstable: queue grows forever'; } },
      { label: 'Requests in progress at once (Little\'s Law, L = λW)', help: 'Arrival rate times response time. This is how many threads or connections are in use on average, so it is the starting point for pool sizes.', f: (v) => { const m = model(v); return isFinite(m.R) ? Math.ceil(v.lam * m.R) + ' in flight' : '∞'; } },
      { label: 'Requests that hit at least one slow server', help: 'If each called server is slow 1% of the time, this share of requests waits for at least one slow one. Lower is better; it grows quickly with fan-out.', fmt: 'pct', f: (v) => 1 - Math.pow(0.99, v.M) }
    ],
    note: '<b>How the numbers are worked out.</b> There are N identical nodes. Contention and coherency stretch the time each request takes, from S on a single node to S × N ÷ C(N) on N nodes, where C(N) is the USL capacity. The whole cluster can therefore serve C(N) ÷ S requests a second, and utilisation is the traffic divided by that. Each node is treated as the simplest queue (an <b>M/M/1</b> queue: random arrivals, random service times, one server), so the average response time is the stretched service time ÷ (1 − ρ). Real traffic is usually burstier, which makes the <i>waiting</i> part longer (Kingman\'s formula multiplies it by a variability factor). The Amdahl line uses the same slider as α, because Gunther shows that Amdahl\'s law is the USL with β = 0. The fan-out line assumes the servers are slow independently of each other; when they are slow together (a shared garbage-collection (GC) pause, a noisy neighbour on the same hardware) it is worse. All outputs are <em>estimates</em> for reasoning, not a substitute for a load test. <b>What to notice:</b> more nodes help only up to N*, and the response time depends far more on how busy the nodes are than on how many there are.'
  },

  api: [
    { m: 'DOC', p: 'Capacity model', d: 'Measured throughput at N = 1, 2, 4, 8, 16 nodes, the fitted <b>α, β and peak N*</b>, the planned size, the utilisation target and the date of the load test it came from.' },
    { m: 'YAML', p: 'spring.datasource.hikari.*', d: '<code>maximum-pool-size</code> derived from Little\'s Law (queries per second × time each holds a connection) and capped by the number of cores in the database, with <code>connection-timeout</code> as the back-pressure signal (callers get a quick error when the pool is full, so load does not pile up).' },
    { m: 'SLO', p: 'Latency SLO at the tail', d: 'A service level objective (SLO) is a measurable target you promise to keep. Set it on p99 (and p99.9 for services that fan out) per endpoint, and state the <b>utilisation ceiling</b> it assumes, e.g. "p99 ≤ 200 ms at ≤ 70% processor (CPU) use".' },
    { m: 'POLICY', p: 'Autoscaling target', d: 'Target utilisation (e.g. 60% CPU, or requests in progress per instance from Little\'s Law), how early to scale up, and the maximum size beyond which the USL fit says adding instances stops helping.' },
    { m: 'ADR', p: 'Scale up, out or shard', d: 'An architecture decision record (ADR): which shared resource sets α and β today (a lock, a leader, a global counter, cache invalidation), and the chosen remedy: a bigger machine, more nodes, partitioning, or removing the coordination.' },
    { m: 'HTTP', p: 'Hedged / tied request policy', d: 'Which idempotent reads (safe to send twice) may be hedged, the delay before the second copy is sent (e.g. the p95 of that call), the budget for extra load, and cancelling the copy that loses.' }
  ],

  dataModel: [
    { name: 'load_test_run', store: 'Postgres / sheet', fields: [['run_id', 'uuid', 'pk'], ['git_sha', 'text'], ['nodes', 'int', 'idx'], ['offered_rps', 'numeric'], ['throughput_rps', 'numeric'], ['p50_ms', 'numeric'], ['p99_ms', 'numeric'], ['cpu_util', 'numeric']], note: 'One row per step of a stepped load test. The USL fit and the latency-vs-utilisation curve are both computed from these rows.' },
    { name: 'usl_fit', store: 'Postgres / sheet', fields: [['service', 'text', 'pk'], ['fitted_at', 'timestamptz', 'pk'], ['lambda1_rps', 'numeric'], ['alpha', 'numeric'], ['beta', 'numeric'], ['peak_n', 'numeric'], ['r_squared', 'numeric']], note: 'Keep the history: a release that raises β (new cache invalidation, a chatty protocol) shows up here before it shows up in an outage.' },
    { name: 'pool_sizing', store: 'Config repo', fields: [['pool', 'text', 'pk'], ['arrival_rps', 'numeric'], ['hold_time_ms', 'numeric'], ['littles_l', 'numeric'], ['headroom', 'numeric'], ['max_size', 'int'], ['downstream_limit', 'int']], note: 'The audit trail for every pool: L = λW, times headroom, but never above what the downstream (database cores, partner rate limit) can serve.' }
  ],

  architecture: {
    title: 'Where each law bites in a request path',
    nodes: [
      { id: 'users', label: 'Arrivals λ', sub: 'requests / s', kind: 'client', wide: [90, 150], tall: [210, 0], tip: 'The arrival rate, written λ (lambda): how many requests arrive per second. Little\'s Law and every queueing formula start here.' },
      { id: 'lb', label: 'Load balancer', sub: 'spreads λ over N', kind: 'edge', wide: [280, 150], tall: [210, 105], tip: 'Divides the arriving requests across N nodes. How busy each node is (its utilisation, ρ) is the traffic it gets times the service time S.' },
      { id: 'q', label: 'Request queue', sub: 'wait grows as ρ/(1−ρ)', kind: 'queue', wide: [480, 150], tall: [210, 210], tip: 'Requests wait here when all workers are busy. This is where latency hides: as utilisation (ρ) approaches 100%, the waiting time grows without limit.' },
      { id: 'workers', label: 'Workers × N', sub: 'service time S', kind: 'compute', wide: [680, 150], tall: [210, 315], tip: 'The part that runs in parallel. Each worker needs service time S per request. Amdahl\'s law and the Universal Scalability Law (USL) say how much capacity N of them really give.' },
      { id: 'lock', label: 'Shared lock', sub: 'contention α', kind: 'policy', wide: [680, 40], tall: [70, 315], tip: 'Anything only one worker can use at a time: a row lock, a single leader, a global counter. Waiting for it is called contention (α). It is Amdahl\'s serial fraction.' },
      { id: 'coh', label: 'Coherency', sub: 'sync cost β, grows with N²', kind: 'cache', wide: [880, 40], tall: [70, 420], tip: 'Work done to keep the workers consistent with each other: telling others that cached data changed, tracking who is in the cluster, distributed locks. It is called coherency (β) and grows with the number of pairs of workers.' },
      { id: 'pool', label: 'Database pool', sub: 'size = λ × W', kind: 'service', wide: [680, 260], tall: [350, 420], tip: 'A fixed set of database connections shared by the workers. Connections in use = queries per second (λ) × time each holds a connection (W), by Little\'s Law. More connections than the database can run at once only add queueing inside the database.' },
      { id: 'db', label: 'Postgres', sub: 'cores × 2 + disks', kind: 'store', wide: [880, 260], tall: [350, 525], tip: 'A database has a fixed number of cores and disks. HikariCP\'s rule of thumb starts the pool at (2 × cores) + effective spindles (a spindle is one spinning disk).' },
      { id: 'agg', label: 'Fan-out root', sub: 'waits for slowest', kind: 'service', wide: [480, 260], tall: [210, 420], tip: 'Sends one sub-request to every shard (this is fan-out) and must wait for all of them, so it is as slow as the slowest leaf.' },
      { id: 'leaves', label: 'Leaf shards × M', sub: '1% slow each', kind: 'compute', wide: [480, 370], tall: [210, 525], tip: 'The servers that each answer one part of the request. Each is slow only 1% of the time. With M leaves, the chance that at least one is slow is 1 − 0.99^M.' },
      { id: 'hedge', label: 'Hedged request', sub: 'after p95 delay', kind: 'policy', wide: [280, 370], tall: [70, 525], tip: 'If a leaf has not answered by the time 95% of its answers normally arrive (its p95), send the same read to another copy and take whichever answers first.' }
    ],
    edges: [
      { from: 'users', to: 'lb' },
      { from: 'lb', to: 'q' },
      { from: 'q', to: 'workers' },
      { from: 'workers', to: 'lock', bidi: true },
      { from: 'workers', to: 'coh', dashed: true, bidi: true, label: 'sync' },
      { from: 'workers', to: 'pool' },
      { from: 'pool', to: 'db' },
      { from: 'workers', to: 'agg' },
      { from: 'agg', to: 'leaves' },
      { from: 'agg', to: 'hedge', dashed: true },
      { from: 'hedge', to: 'leaves', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'little', title: 'How big should a pool be? (Little\'s Law)', tone: 'info',
      steps: [
        { text: 'Traffic arrives at <b>λ = 800 requests a second</b>. Each request spends <b>W = 50 ms</b> (0.05 s) in the service. Little\'s Law: requests in progress <b>L = λ × W = 800 × 0.05 = 40</b>. On average 40 requests are being handled at any moment.', flow: ['users>lb', 'lb>q', 'q>workers'], badges: { workers: 'L = 40' } },
        { text: 'The law holds for any pattern of arrivals. It needs only a <b>stable</b> system: requests must not arrive faster than they are finished. 40 is the average, so give the worker pool room for bursts, about 2× (80 threads). <b>This is right.</b> 10× (400 threads) would only hide a problem.', status: 'correct', nodes: ['workers'], badges: { workers: ['80 threads', 'ok'] } },
        { text: 'The same sum sizes the database pool. Each request runs 1.5 queries, and each query holds a connection for 8 ms (0.008 s): 800 × 1.5 × 0.008 = <b>9.6 connections busy</b> on average, across all app instances together.', status: 'correct', flow: ['workers>pool', 'pool>db'], badges: { pool: 'L ≈ 10' } },
        { text: 'Check it against what the database can do. It has 8 cores. HikariCP\'s starting point is (2 × cores) + disks = (2 × 8) + 1 = <b>17 connections in total</b>, which covers the 10 busy ones with room to spare. Share those 17 among the app instances.', status: 'correct', nodes: ['db', 'pool'], ok: ['db', 'pool'], badges: { db: ['17 total', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose a pool size of about L = λW plus some headroom</b>, and never more than the system behind it can run at once. <b>Do not</b> give every instance 100 connections "to be safe": the last scenario shows how that makes things slower.', status: 'choose', nodes: ['pool'], badges: { pool: ['size = λ × W + headroom', 'info'] } }
      ]
    },
    {
      id: 'knee', title: 'Running too busy: a small rise in traffic doubles latency', tone: 'err',
      steps: [
        { text: 'Each node serves a request in <b>10 ms</b> and is busy <b>70%</b> of the time (utilisation ρ = 0.7). For the simplest queue model, response time = service time ÷ (1 − ρ) = 10 ÷ 0.3 = <b>33 ms</b>. So on average 23 ms of a request is spent waiting in the queue.', flow: ['users>lb', 'lb>q', 'q>workers'], badges: { q: '70% busy' } },
        { text: 'A campaign adds <b>20%</b> more traffic. Utilisation becomes 84%. Response time becomes 10 ÷ (1 − 0.84) = <b>63 ms</b>: almost double, for a fifth more load. The closer to 100%, the steeper it gets.', status: 'problem', flow: [['users>lb', 'users>lb'], 'lb>q'], warn: ['q'], badges: { q: ['84% busy · 63 ms', 'warn'] } },
        { text: 'Then one node of six fails. The other five must take its share, which puts them at about <b>100%</b>. Requests now arrive faster than they can be served, so the queue grows <b>without limit</b>, and by Little\'s Law so does the number of requests in progress. <b>This is an outage</b>, caused by one lost node.', status: 'wrong', nodes: ['q', 'workers'], err: ['q', 'workers'], badges: { q: ['queue grows forever', 'err'], workers: ['1 node down', 'err'] }, tone: 'err' },
        { text: 'Real traffic is burstier than the simple model assumes. <b>Kingman\'s formula</b> says the waiting time is multiplied by a variability factor. With a factor of 2, requests wait twice as long at every utilisation, so the trouble starts even earlier.', status: 'problem', nodes: ['q'], err: ['q'], badges: { q: ['×2 for bursts', 'err'] } },
        { text: 'The fix is <b>headroom</b>: spare capacity. Plan so that utilisation is still at or below 70% <b>after</b> losing a node. Add nodes automatically (autoscale) at a target well below the knee, and reject excess requests early so the queue cannot grow without limit.', status: 'fix', nodes: ['lb', 'workers'], ok: ['lb', 'workers'], badges: { workers: ['plan ≤ 70%', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose 50 to 70% utilisation</b> for services where a person waits for the answer. <b>Choose 80 to 90%</b> only for batch jobs and background queues, where a longer wait costs nothing. <b>Never</b> plan an interactive service at 90% to save money.', status: 'choose', nodes: ['q'], badges: { q: ['interactive: ≤ 70%', 'info'] } }
      ]
    },
    {
      id: 'usl', title: 'Adding nodes: less and less gain, then a loss', tone: 'warn',
      steps: [
        { text: 'You run load tests at 1, 2, 4 and 8 nodes and measure 1,000, 1,940, 3,650 and 6,460 requests a second. Eight nodes give about 6.5×, not 8×. Fitting the USL curve to these points gives contention <b>α ≈ 3%</b> and coherency <b>β ≈ 0.0005</b>.', flow: ['q>workers'], badges: { workers: 'fit α, β' } },
        { text: 'α is the <b>shared lock</b>: every request updates the same inventory row, one at a time. By Amdahl\'s law it caps the speed-up at 1/α ≈ 33×, however many nodes you add.', status: 'problem', flow: ['workers>lock'], warn: ['lock'], badges: { lock: ['α 3%', 'warn'] } },
        { text: 'β is <b>coherency</b>: on every write, each node tells every other node to drop its cached copy. The number of such messages grows with the number of pairs of nodes, N × (N − 1).', status: 'problem', flow: ['workers>coh'], warn: ['coh'], badges: { coh: ['grows with N²', 'warn'] } },
        { text: 'The curve peaks at N* = √((1 − α) ÷ β) ≈ <b>44 nodes</b>. At 64 nodes throughput is <b>lower</b> than at 44, because each added node now costs more in cross-talk than it contributes in work. This is called <b>retrograde scaling</b>. <b>Buying more nodes here is wrong.</b>', status: 'wrong', nodes: ['workers', 'coh'], err: ['coh', 'workers'], badges: { workers: ['64 nodes < 44 nodes', 'err'] }, tone: 'err' },
        { text: 'Remove the shared parts instead. <b>Shard</b> the inventory row into several buckets, so requests no longer queue for one lock (α goes down). Give each cache key one owner node, so a write notifies one node, not all of them (β goes down).', status: 'fix', nodes: ['lock', 'coh'], ok: ['lock', 'coh'], badges: { lock: ['sharded', 'ok'], coh: ['one owner per key', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose more nodes</b> while you are well below the peak and each node still adds at least about 70% of a full node. <b>Choose sharding or less coordination</b> once the measured curve flattens. <b>Never</b> extend a straight line from one node to fifty.', status: 'choose', nodes: ['workers'], badges: { workers: ['stay below N*', 'info'] } }
      ]
    },
    {
      id: 'tail', title: 'One request, 100 servers: the rare slow case becomes normal', tone: 'warn',
      steps: [
        { text: 'A search request is sent to <b>100 leaf servers</b> at once (a fan-out), each holding a slice of the index. A leaf answers in 10 ms, except that 1% of the time it takes 1 s, for example during a garbage-collection (GC) pause or disk maintenance.', flow: ['workers>agg', 'agg>leaves'], badges: { leaves: '1% slow' } },
        { text: 'The root must wait for <b>all</b> the leaves, so it is as slow as the slowest. The chance that at least one of 100 is slow is 1 − 0.99<sup>100</sup> = <b>63%</b>. Most users now wait 1 s, although every single server is fast 99% of the time. <b>This is the problem.</b>', status: 'wrong', nodes: ['agg'], err: ['agg'], badges: { agg: ['63% slow', 'err'] }, tone: 'err' },
        { text: 'The fix is a <b>hedged request</b>. If a leaf has not answered by the time 95% of its answers normally arrive (its p95), send the same read to another copy of that leaf and use whichever answer comes first.', status: 'fix', flow: ['agg>hedge', 'hedge>leaves'], ok: ['hedge'], badges: { hedge: ['after p95', 'ok'] } },
        { text: 'Only about 5% of the sub-requests get a second copy, so the extra load is about 5%. But a leaf is now slow only if <b>both</b> copies are slow, which is far less likely. Dean and Barroso report a large cut in p99.9 latency for about <b>2%</b> extra requests.', status: 'correct', nodes: ['agg', 'leaves'], ok: ['agg', 'leaves'], badges: { agg: ['slow cases cut', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose hedging</b> for reads that are safe to send twice. <b>Choose a narrower fan-out</b>, or return partial results at a deadline, when requests cannot be repeated. <b>Do not</b> hedge writes that are not idempotent, and do not judge a fan-out service by its average latency.', status: 'choose', nodes: ['hedge', 'agg'], badges: { hedge: ['reads only', 'info'] } }
      ]
    },
    {
      id: 'pool', title: 'A bigger database pool makes it slower', tone: 'err',
      steps: [
        { text: '20 app instances each get <code>maximum-pool-size: 50</code> "to be safe". That allows up to <b>1,000 connections</b> to a Postgres database with 16 cores.', status: 'problem', flow: ['workers>pool', 'pool>db'], warn: ['pool'], badges: { pool: ['1,000 connections', 'warn'] } },
        { text: 'Under load all of them are active. The database can really run only about 16 queries at once. The others take turns on the cores (<b>context switching</b>), compete for the same locks and memory, and each connection uses memory of its own. <b>This is wrong:</b> the pool lets in far more work than the database can do.', status: 'wrong', nodes: ['db'], err: ['db'], badges: { db: ['16 cores', 'err'] }, tone: 'err' },
        { text: 'The time per query, W, rises from 5 ms to 60 ms. By Little\'s Law, connections in use = λ × W, so they rise 12× as well. The pool fills even faster, which slows the queries further: a <b>feedback loop</b>.', status: 'problem', nodes: ['pool', 'db'], err: ['pool', 'db'], badges: { pool: ['in use = λ × W ↑', 'err'] } },
        { text: 'Shrink the pool so that the total number of connections is close to what the database can run. Requests then <b>wait in the app</b>, which costs almost nothing, instead of inside Postgres, where waiting slows everyone. Throughput rises and p99 latency falls.', status: 'fix', nodes: ['pool', 'db'], ok: ['pool', 'db'], badges: { pool: ['2 × 20 = 40', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose a small pool</b>: about λ × W plus headroom, capped at a small multiple of the database cores, counted over all instances together. <b>A large pool is almost never right.</b> If you have very many instances, put a connection pooler such as PgBouncer in front of the database.', status: 'choose', nodes: ['pool'], badges: { pool: ['small pool', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'First <b>measure</b>. Run a load test at 1, 2, 4 and 8 nodes and fit the USL curve. The two numbers you get, α and β, tell you which of the choices below applies. Without them you are guessing.', status: 'choose', flow: ['users>lb', 'lb>q', 'q>workers'], badges: { workers: ['measure first', 'info'] } },
        { text: '<b>The curve is nearly a straight line</b> (α and β close to 0): choose <b>more nodes</b> (scale out). Each node adds almost a full node of capacity.', status: 'correct', nodes: ['workers'], ok: ['workers'], badges: { workers: ['add nodes', 'ok'] }, tone: 'ok' },
        { text: '<b>The curve flattens</b> (α is large: a shared lock or a single leader): more nodes are wasted money. Choose to <b>shard</b> the shared thing, or shorten the time the lock is held.', status: 'correct', flow: ['workers>lock'], warn: ['lock'], badges: { lock: ['shard it', 'ok'] }, tone: 'ok' },
        { text: '<b>The curve bends down</b> (β above 0: nodes keep each other in sync): <b>never add nodes past the peak N*</b>. Choose one bigger machine if the work fits in it, or partition the work so each change concerns one owner.', status: 'wrong', flow: ['workers>coh'], err: ['coh'], badges: { coh: ['stop at N*', 'err'] }, tone: 'err' },
        { text: '<b>How busy to run:</b> choose 50 to 70% for interactive services, with enough spare capacity to lose one node. Choose 80 to 90% only for batch work.', status: 'correct', nodes: ['q', 'lb'], ok: ['q'], badges: { q: ['≤ 70% when people wait', 'ok'] }, tone: 'ok' },
        { text: '<b>Pools:</b> size them with Little\'s Law (λ × W plus headroom) and cap them at what the next system can run. <b>Fan-out:</b> keep it narrow, or hedge reads after the p95. Judge both by p99 latency, never by the average.', status: 'correct', flow: ['workers>pool', 'pool>db', 'workers>agg', 'agg>leaves'], ok: ['pool', 'hedge'], badges: { pool: ['λ × W', 'ok'], hedge: ['hedge reads', 'ok'] }, tone: 'ok' }
      ]
    }
  ],

  knobs: {
    intro: 'The situation: a service must handle <b>2,000 requests a second</b>. One node alone serves 100 requests a second (10 ms each), so in a perfect world 20 nodes would do. You choose what kind of work it is, how to add capacity, how busy the nodes may run, and how many servers each request calls in parallel. The panel then finds the <b>smallest cluster</b> that meets your busy-ness target, and shows what it costs. A green bar is good and a red bar is bad. The numbers come from an <em>illustrative model</em> (the Universal Scalability Law for capacity, the simplest queue model for latency).',
    meterHelp: {
      'Throughput': 'Requests per second the cluster can actually serve, against the 2,000 that arrive. It must reach 2,000; less means requests are dropped or queue forever.',
      'Cluster size': 'How many nodes (or cores) are needed to hit your target. Fewer is better. "Peak N*" is the size beyond which adding nodes lowers throughput.',
      'p99 latency': 'The response time that 99% of requests beat; the slowest 1% are worse. Lower is better. With fan-out it is the latency of the slowest of the parallel calls.',
      'Cost efficiency': 'Share of the capacity you pay for that does useful work. The rest is lost to waiting for shared things, to keeping nodes in sync, or sits idle. Higher is better.',
      'Headroom': 'How much more traffic the cluster can take before it is full. Higher is safer; under 20% a burst or one failed node causes trouble.',
      'Tail exposure': 'Share of requests that call at least one server during its slowest 1% of moments. Lower is better; it rises quickly with fan-out.'
    },
    controls: [
      { id: 'w', label: 'What kind of work is it?', hint: 'How much the nodes get in each other\'s way. This sets contention (α) and coherency (β).', type: 'seg', value: 'lock', options: [
        { v: 'cpu', l: 'Independent computation', hint: 'Each request is computed on its own, with nothing shared (α 0.5%, β 0.000001). Scales almost in a straight line.' },
        { v: 'lock', l: 'Shared lock / hot row', hint: 'Every request must briefly hold the same lock or update the same row (α 3%, β 0.00002). Each extra node adds less than the one before.' },
        { v: 'chatty', l: 'Nodes keep each other in sync', hint: 'Nodes exchange messages on every change, such as cache invalidation (α 2%, β 0.0005). Throughput peaks and then falls as nodes are added.' }] },
      { id: 'st', label: 'How to add capacity', hint: 'A bigger machine, more machines, or independent groups of machines.', type: 'seg', value: 'out', options: [
        { v: 'up', l: 'Scale up (one big box, ≤ 128 cores)', hint: 'One larger machine. Cores share memory, so staying in sync is cheap. But it stops at 128 cores, costs more per core, and is a single point of failure.' },
        { v: 'out', l: 'Scale out (more nodes)', hint: 'Add more machines of the same size. No hardware limit and failures are isolated, but every node pays the full contention and coherency cost.' },
        { v: 'shard', l: 'Shard (groups of 8, nothing shared)', hint: 'Split the data into independent groups of 8 nodes, each with its own lock. Capacity grows almost in a straight line. Requests that need several groups become fan-out.' }] },
      { id: 'u', label: 'How busy the nodes may run (target utilisation)', hint: 'The share of time a node is allowed to be busy. Higher needs fewer nodes but leaves less room for bursts, so requests queue longer.', type: 'range', min: 30, max: 95, step: 5, value: 85, unit: '%', kind: 'raw', fmt: (v) => v + '%' },
      { id: 'm', label: 'Parallel calls per request (fan-out)', hint: 'How many servers one request calls at once and must wait for. 1 means no fan-out. Wider fan-out makes it more likely that one of the calls is slow.', type: 'range', min: 1, max: 200, step: 1, value: 1, kind: 'raw', fmt: (v) => v === 1 ? '1 (no fan-out)' : v + ' calls' }
    ],
    evaluate(s) {
      const LAM = 2000, X1 = 100, S = 10;
      const W = { cpu: [0.005, 0.000001], lock: [0.03, 0.00002], chatty: [0.02, 0.0005] }[s.w];
      let a = W[0], b = W[1], cost = 1, maxN = 1000;
      if (s.st === 'up') { b = b / 3; cost = 1.6; maxN = 128; }            // in-box coherency is cheaper; big boxes cost more per core (estimate)
      const cap = (n) => {
        if (s.st === 'shard') { const g = Math.ceil(n / 8), per = n / g; return X1 * g * usl(per, a, b) * (s.w === 'lock' ? 1 : 0.97); }
        return X1 * usl(n, a, b);
      };
      let n = 1, best = 1;
      for (let k = 1; k <= maxN; k++) { if (cap(k) > cap(best)) best = k; if (LAM / cap(k) <= s.u / 100) { n = k; break; } n = k; }
      const feasible = LAM / cap(n) <= s.u / 100;
      if (!feasible) n = best;
      const C = cap(n), rho = Math.min(LAM / C, 0.999), seff = S * n * X1 / C;
      const pNode = (q) => -Math.log(1 - q) * seff / (1 - rho);     // M/M/1 response-time quantile
      const over = LAM > C;
      const p99 = over ? Infinity : pNode(Math.pow(0.99, 1 / s.m));
      const tail = 1 - Math.pow(0.99, s.m);
      const eff = Math.min(LAM, C) / (n * X1 * cost), scaleEff = C / (n * X1 * cost);
      const head = C / LAM - 1;
      const pk = s.st === 'shard' ? Infinity : peakN(a, b);
      const unit = s.st === 'up' ? ' cores' : ' nodes';
      const metrics = [
        { k: 'Throughput', v: Math.round(Math.min(LAM, C)).toLocaleString() + ' / 2,000 req/s', s: Math.min(1, C / LAM) * (over ? 0.6 : 1), hint: over ? 'cannot meet demand' : 'meets demand' },
        { k: 'Cluster size', v: n + (s.st === 'up' ? ' cores, 1 box' : ' nodes') + (isFinite(pk) ? ' · peak N* ≈ ' + Math.round(pk) : ' · no peak'), s: over ? 0.1 : n <= 80 ? 0.85 : n <= 200 ? 0.55 : 0.3 },
        { k: 'p99 latency', v: isFinite(p99) ? SD.fmt.dur(p99) : 'unbounded', s: !isFinite(p99) ? 0 : p99 <= 100 ? 0.9 : p99 <= 250 ? 0.65 : p99 <= 600 ? 0.35 : 0.1, hint: s.m > 1 ? 'slowest of ' + s.m + ' calls' : 'one call' },
        { k: 'Cost efficiency', v: Math.round(eff * 100) + '% of paid capacity does useful work', s: Math.max(0.05, Math.min(1, eff)), hint: 'scaling efficiency ' + Math.round(100 * scaleEff) + '%' },
        { k: 'Headroom', v: over ? 'none: overloaded' : '+' + Math.round(head * 100) + '% burst', s: over ? 0 : head >= 0.4 ? 0.9 : head >= 0.2 ? 0.6 : 0.25 },
        { k: 'Tail exposure', v: Math.round(tail * 100) + '% of requests touch a slow (p99) server', s: 1 - tail }
      ];
      const notes = [];
      if (s.w === 'chatty' && s.st === 'out') notes.push('With coherency β = 0.0005 the USL curve peaks at N* = √((1−α)/β) ≈ <b>' + Math.round(peakN(a, b)) + ' nodes</b>. Past that, each node costs more in cross-talk than it adds in work.');
      if (s.w === 'lock' && s.st !== 'shard') notes.push('A shared lock with contention α = 3% caps the speed-up at 1/α ≈ <b>33×</b> (Amdahl), so the last nodes add very little: at ' + n + unit + ' each one delivers only ' + Math.round(100 * C / (n * X1)) + '% of what a single node does alone.');
      if (s.st === 'shard') notes.push('Sharding keeps contention and coherency <b>inside a group of 8</b>, so capacity grows almost in a straight line. The price: a query that needs several shards now fans out, so watch the slow tail.');
      if (s.st === 'up') notes.push('One machine keeps its cores in sync cheaply (shared memory), but stops at 128 cores and costs more per core (<em>estimate</em>: 1.6×). It is also a single point of failure.');
      if (s.u >= 85 && !over) notes.push('At ' + s.u + '% utilisation, the average wait in the queue is ρ/(1−ρ) = <b>' + (rho / (1 - rho)).toFixed(1) + '×</b> the service time, before any burst.');
      if (s.m >= 20) notes.push('With a fan-out of ' + s.m + ', the p99 of the whole request equals the p' + (100 * Math.pow(0.99, 1 / s.m)).toFixed(2) + ' of a single call: you are exposed to the very rarest slow moments of each server. Hedge reads after the p95 to cut it.');
      let verdict;
      if (over) verdict = '❌ <b>Bad: this design cannot reach 2,000 requests a second at all.</b> Capacity peaks at ' + Math.round(C).toLocaleString() + ' req/s with ' + n + unit + ', and more ' + unit.trim() + ' make it worse. <b>To fix it:</b> choose "Shard", which removes what the nodes share.';
      else if (!feasible) verdict = '⚠ <b>Bad for an interactive service: the ' + s.u + '% target cannot be met.</b> Even at the best size (' + n + unit + ') the cluster runs ' + Math.round(rho * 100) + '% busy, because the shared parts use up every extra node. <b>To fix it:</b> choose "Shard", or accept a higher utilisation only if this is batch work.';
      else if (scaleEff < 0.5) verdict = '⚠ <b>It works, but it is wasteful.</b> Only ' + Math.round(100 * scaleEff) + '% of each node you pay for turns into capacity; the rest is lost to waiting for shared things. Acceptable as a stopgap. <b>To fix it:</b> shard, or remove the coordination between nodes. That is cheaper than buying more nodes.';
      else if (s.u >= 90) verdict = '⚠ <b>Cheap but fragile: fine for batch jobs, bad for a service people wait on.</b> Demand is met, but at ' + s.u + '% busy a small burst or one failed node sends latency up steeply. <b>To fix it:</b> lower the target utilisation to 60–70%.';
      else if (p99 > 250) verdict = '⚠ <b>Enough capacity, but the slowest requests are too slow</b> (p99 above 250 ms). Bad for anything interactive. <b>To fix it:</b> lower the target utilisation, reduce the fan-out, or hedge the parallel calls.';
      else if (s.u <= 50) verdict = '👍 <b>Good for a service where latency matters most; expensive otherwise.</b> At ' + s.u + '% busy it is fast and safe, but you pay for a lot of idle capacity. <b>To save money:</b> raise the target to 60–70%, the usual compromise.';
      else verdict = '✅ <b>Good for an interactive service.</b> The cluster is below the size where adding nodes stops helping, utilisation leaves room for bursts, and the slowest requests stay acceptable.';
      return {
        metrics, verdict, notes,
        flow: ['users>lb', 'lb>q', 'q>workers', s.w === 'lock' ? 'workers>lock' : s.w === 'chatty' ? 'workers>coh' : 'workers>pool'].concat(s.m > 1 ? ['workers>agg', 'agg>leaves'] : []),
        labels: {
          workers: { label: s.st === 'up' ? 'One big box' : s.st === 'shard' ? 'Shards of 8' : 'Workers × N', sub: n + (s.st === 'up' ? ' cores' : ' nodes') + ' · ' + Math.round(rho * 100) + '% busy' },
          lock: { label: 'Shared lock', sub: 'α = ' + (a * 100).toFixed(0) + '%' + (s.st === 'shard' ? ' per shard' : '') },
          coh: { label: 'Coherency', sub: 'β = ' + b.toFixed(5).replace(/0+$/, '') },
          leaves: { label: 'Leaf shards × ' + s.m, sub: Math.round(tail * 100) + '% hit a slow one' }
        },
        hide: s.m > 1 ? [] : ['agg', 'leaves', 'hedge'],
        err: over ? ['workers', 'q'] : [],
        warn: (s.u >= 85 ? ['q'] : []).concat(s.w === 'lock' && s.st !== 'shard' ? ['lock'] : []).concat(s.w === 'chatty' && s.st !== 'shard' ? ['coh'] : []),
        ok: !over && s.u <= 75 ? ['workers'] : [],
        badges: { q: [Math.round(rho * 100) + '% busy', rho >= 0.85 ? 'warn' : 'info'], workers: [n + (s.st === 'up' ? ' cores' : ' nodes'), over ? 'err' : 'info'] }
      };
    }
  },

  widget: {
    title: 'Speed-up curves, the queueing knee and the tail at scale',
    caption: 'Three small models, top to bottom, each with a line under it that says whether the current setting is good or bad. <b>Top: how much do more nodes help?</b> The chart shows capacity (as a multiple of one node) for 1 to 64 nodes. The grey dotted line is the ideal, where every node adds a full node. <b>Amdahl</b> flattens because part of the work cannot run in parallel. The <b>Universal Scalability Law (USL)</b> also charges for nodes keeping each other in sync; its dot marks the peak, and right of the dot more nodes mean less throughput. <b>Gustafson</b> is the hopeful case where the job grows with the machine. Try: raise β and watch the dot move left. <b>Middle: how busy can a server be?</b> Response time against utilisation. Try: move utilisation from 70% to 90% and read the "+10% traffic" figure. <b>Bottom: one request, many servers.</b> A simulation of 2,000 requests that each call M servers, every server being slow 1% of the time. Try: set M to 100, compare the slowest 1% (p99) with <b>hedging</b> off and on.'
  },

  realWorld: {
    intro: 'The laws come from a 1960s mainframe debate, operations research and Google-scale serving. Every card links to its source.',
    timeline: [
      { when: '1961', who: 'John D. C. Little', title: 'A proof for L = λW', text: 'Little proves in <i>Operations Research</i> that if the long-run averages exist and the system is stationary, <b>L = λW</b>. It needs no assumption about arrival or service distributions, which is why it applies to thread pools, connection pools and Kafka consumers alike.', src: 0 },
      { when: '1961', who: 'J. F. C. Kingman', title: 'The single server queue in heavy traffic', text: 'Kingman\'s heavy-traffic approximation for a G/G/1 queue: waiting ≈ <b>ρ/(1−ρ) × (c<sub>a</sub>² + c<sub>s</sub>²)/2 × service time</b>. Utilisation, variability and time multiply, so burstiness matters as much as load.', src: 1 },
      { when: '1967', who: 'Gene Amdahl (IBM)', title: 'Validity of the single processor approach', text: 'A three-page AFIPS paper with no equations argues that the sequential "housekeeping" part of a workload limits what multiprocessors can deliver. The formula 1/(s + (1−s)/N) was written down later by others from this argument.', src: 2 },
      { when: '1988', who: 'John Gustafson (Sandia)', title: 'Reevaluating Amdahl\'s Law', text: 'A one-page <i>Communications of the ACM</i> note: in practice users <b>grow the problem</b> with the machine, so the serial part shrinks as a share and <b>scaled speed-up</b> N − s(N−1) stays near linear. It reframes Amdahl rather than refuting it.', src: 3 },
      { when: '1993 · 2008', who: 'Neil Gunther', title: 'Universal Scalability Law', text: 'First presented at the 1993 CMG conference, the USL adds a <b>coherency</b> term β·N(N−1) to Amdahl\'s contention term. With β &gt; 0 capacity has a maximum and then goes retrograde. Gunther\'s 2008 paper shows it is a rational function that includes Amdahl (β = 0) as a special case.', src: 4 },
      { when: '2011', who: 'John Little', title: 'Little\'s Law at 50', text: 'Little\'s retrospective in <i>Operations Research</i> explains how the law moved from queueing theory into operations management and computing, and stresses that it is about <b>long-run averages</b> of a stable system.', src: 5 },
      { when: '2013', who: 'Jeff Dean & Luiz André Barroso (Google)', title: 'The Tail at Scale', text: 'If a server is slow 1 in 100 times, a request fanning out to 100 such servers is slow <b>63%</b> of the time. Remedies: <b>hedged</b> and <b>tied requests</b>, micro-partitions and selective replication. In their BigTable example, hedging after 10 ms cut p99.9 latency for a 1,000-key read from 1,800 ms to 74 ms with about <b>2%</b> more requests.', src: 6 },
      { when: '2010s', who: 'HikariCP (Brett Wooldridge)', title: 'About Pool Sizing', text: 'The HikariCP wiki argues that a database connection pool should be <b>small</b>: start at <code>(core_count × 2) + effective_spindle_count</code>, count physical cores only, and tune with a load test. Many more connections than cores only adds context switching.', src: 7 },
      { when: '2017', who: 'Baron Schwartz (VividCortex)', title: 'Scalability is quantifiable', text: 'A USENIX LISA talk and free e-book that brought the USL to operations teams: fit α and β from production throughput and concurrency, and treat the fit as a <b>best case</b> when forecasting beyond what you have measured.', src: 8 },
      { when: '2023', who: 'OpenJDK', title: 'JEP 444: Virtual Threads (Java 21)', text: 'The JEP argues that in thread-per-request servers, concurrency must grow with throughput (Little\'s Law), and that platform threads cap throughput below what the hardware supports. Virtual threads make that many threads cheap; the downstream still needs a <b>limit</b>.', src: 9 }
    ],
    lessons: [
      'Capacity is limited by what is <b>shared</b>. Find the lock, leader or coordination round before you buy nodes.',
      'Fit the USL to <b>measured</b> points; if β &gt; 0, know your peak and stay well below it.',
      'Size every pool with <b>L = λW</b>, then cap it at what the downstream can actually run in parallel.',
      'Plan utilisation for the <b>bad day</b> (a node lost, a burst), and measure latency at the tail, multiplied by fan-out.'
    ],
    sources: [
      { title: 'A Proof for the Queuing Formula: L = λW', url: 'https://econpapers.repec.org/RePEc:inm:oropre:v:9:y:1961:i:3:p:383-387', pub: 'John D. C. Little, Operations Research 9(3), 1961' },
      { title: 'Kingman\'s formula', url: 'https://en.wikipedia.org/wiki/Kingman%27s_formula', pub: 'Wikipedia summary of Kingman, Proc. Cambridge Phil. Soc. 57(4), 1961 (secondary source)' },
      { title: 'Validity of the single processor approach to achieving large scale computing capabilities', url: 'https://www3.cs.stonybrook.edu/~rezaul/Spring-2019/CSE613/reading/Amdahl-1967.pdf', pub: 'Gene M. Amdahl, AFIPS Spring Joint Computer Conference, 1967 (IEEE SSCS News reprint, 2007)' },
      { title: 'Reevaluating Amdahl\'s Law', url: 'https://users.cs.utah.edu/~hari/teaching/paralg/Gustafson88.pdf', pub: 'John L. Gustafson, Communications of the ACM 31(5), 1988' },
      { title: 'A General Theory of Computational Scalability Based on Rational Functions', url: 'https://arxiv.org/pdf/0808.1431', pub: 'Neil J. Gunther, arXiv, 2008' },
      { title: 'Little\'s Law as Viewed on Its 50th Anniversary (reprint)', url: 'https://projectproduction.org/journal/reprint-littles-law-as-viewed-on-its-50th-anniversary/', pub: 'John D. C. Little, Operations Research 59(3), 2011' },
      { title: 'The Tail at Scale', url: 'https://research.google/pubs/pub40801/', pub: 'Jeffrey Dean, Luiz André Barroso, Communications of the ACM 56(2), 2013' },
      { title: 'About Pool Sizing', url: 'https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing', pub: 'HikariCP wiki' },
      { title: 'Scalability Is Quantifiable: The Universal Scalability Law', url: 'https://www.usenix.org/conference/lisa17/conference-program/presentation/schwartz', pub: 'Baron Schwartz, USENIX LISA17, 2017' },
      { title: 'JEP 444: Virtual Threads', url: 'https://openjdk.org/jeps/444', pub: 'OpenJDK, delivered in JDK 21 (2023)' },
      { title: 'How to Quantify Scalability', url: 'https://www.perfdynamics.com/Manifesto/USLscalability.html', pub: 'Neil Gunther, Performance Dynamics' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['How to add capacity', '<b>Scale up</b>: one bigger machine, shared memory keeps the sync cost (β) low', '<b>Scale out</b>: more nodes, no hardware ceiling, more failure domains', 'Up while it fits in one box and the workload is chatty; out when it is parallel or you need fault isolation.'],
      ['Remove the shared part', '<b>Shard / partition</b>: contention (α) and coherency (β) stay inside each partition', '<b>Keep one shared store</b> and scale around it', 'Shard when the fit shows α or β dominate; accept cross-shard queries and their fan-out tail.'],
      ['Utilisation target', '<b>High (80–90%)</b>: cheaper', '<b>Moderate (50–70%)</b>: headroom for bursts and failover', 'High for batch work and background queues; moderate for interactive traffic with a latency target (<em>rule of thumb</em>).'],
      ['Pool size', '<b>Small</b>: requests in flight from L = λW, plus headroom, capped by downstream cores', '<b>Large</b>: "never wait for a connection"', 'Almost always small: waiting in the app is cheaper than thrashing inside the database.'],
      ['Fan-out', '<b>Wide</b>: more parallelism, lower median', '<b>Narrow</b> or two-level: fewer leaves to wait on', 'Wide only with hedging, tied requests or partial results; narrow when the slowest requests (p99) matter more than the typical one (p50).'],
      ['Concurrency model', '<b>Platform-thread pool</b>: the pool size is the limit', '<b>Virtual threads</b>: cheap threads, explicit limits (semaphores) per downstream', 'Virtual threads for Java 21 services that mostly wait on the network or the database, always with a semaphore (a counter that limits how many may enter) per scarce resource.']
    ]
  },
  failures: [
    { f: '<b>Retrograde scaling</b>: adding nodes lowers throughput', detect: 'Load tests at several sizes; throughput per node falls and total throughput drops past a point. The USL fit gives β &gt; 0.', fix: 'Stop adding nodes. Find what the nodes do to stay in sync (cache invalidation, membership messages between nodes, distributed locks) and partition it so each write talks to one owner.' },
    { f: '<b>Running past the knee</b>', detect: 'p99 rises sharply with small traffic increases; queue length and in-flight requests grow while throughput is flat.', fix: 'Set utilisation targets that still hold with one node lost, autoscale earlier, and reject or rate-limit excess requests before the queue grows without limit.' },
    { f: '<b>Oversized connection pool</b>', detect: 'Database processor load and context switches high, far more active connections than cores, query latency rises with pool size.', fix: 'Total connections ≈ a small multiple of database cores (HikariCP heuristic), shared across instances; a proxy pooler (PgBouncer) if instances are many.' },
    { f: '<b>Little\'s Law on an unstable system</b>', detect: 'Arrival rate exceeds completion rate; the queue grows over the measurement window.', fix: 'Little\'s Law only holds when the system is stable. Fix capacity first, then size with L = λW.' },
    { f: '<b>Fan-out tail amplification</b>', detect: 'Root p99 far above leaf p99; latency correlates with the number of shards touched.', fix: 'Hedge or tie idempotent reads, return partial results by deadline, reduce fan-out with better partitioning or a two-level tree.' },
    { f: '<b>Extrapolating a fit too far</b>', detect: 'Forecast for 64 nodes from points measured at 1–4 nodes; real results fall short.', fix: 'Measure at least 4–6 points spread over the range, treat the USL as a best case, and re-test before each big step.' }
  ],

  interview: [
    { q: 'State Amdahl\'s Law. What does it say about a job that is 95% parallel?', a: '<b>Gene Amdahl, 1967</b>: speed-up on N processors is <code>1 / (s + (1−s)/N)</code>, where s is the serial fraction. With s = 5% the limit as N → ∞ is <b>1/s = 20×</b>. At 64 cores you get about 15×, so the last 48 cores buy you only a few ×. Common misreading: Amdahl is not "parallelism is useless", it says <b>shrink the serial part first</b>.', lvl: 'core' },
    { q: 'How does Gustafson\'s Law differ from Amdahl\'s? Which applies to a web service?', a: '<b>Amdahl</b> fixes the problem size and asks how much faster it runs. <b>Gustafson (1988)</b> fixes the run time and lets the problem grow with N, giving scaled speed-up <code>N − s(N−1)</code>. They are two views of the same arithmetic. A web service with growing traffic is closer to Gustafson for <b>throughput</b> (more independent requests), but each <b>single request\'s latency</b> obeys Amdahl.', lvl: 'core' },
    { q: 'What is the Universal Scalability Law and what do α and β mean?', a: 'Neil Gunther\'s model: <code>C(N) = N / (1 + α(N−1) + βN(N−1))</code>. <b>α</b> is contention (queueing for a shared resource, the Amdahl term). <b>β</b> is coherency or crosstalk: the cost of workers keeping each other consistent, which grows with pairs. With β &gt; 0 throughput <b>peaks at N* = √((1−α)/β)</b> and then falls (retrograde). I fit it with non-linear least squares to load-test points.', fu: 'What would you change in the system if β is large?', lvl: 'core' },
    { q: 'Explain Little\'s Law and use it to size a thread pool.', a: '<b>L = λW</b> (John Little, 1961): the average number in a stable system equals arrival rate times average time in system, with no assumption about distributions. If a service gets 500 req/s and each request takes 80 ms, <b>40</b> are in flight on average, so a worker pool of 40 is the floor; add headroom for bursts (e.g. 2×). If the pool is smaller, requests wait in a queue and W grows until the equation balances.', lvl: 'core' },
    { q: 'Why does latency explode near 100% utilisation?', a: 'For an M/M/1 queue (random arrivals, random service times, one server) the mean response time is <code>W = 1/(μ − λ) = S/(1−ρ)</code>, so waiting is <b>ρ/(1−ρ)</b> service times: 1× at 50%, 4× at 80%, 9× at 90%, 19× at 95%. The curve is flat then vertical. <b>Kingman\'s</b> approximation adds a variability factor (c<sub>a</sub>² + c<sub>s</sub>²)/2, so bursty traffic hits the knee earlier. That is why interactive services plan for ~60–70% (a rule of thumb, not a law).', lvl: 'core' },
    { q: 'Your 20 app instances each have a HikariCP pool of 50 and Postgres is slow. What do you do?', a: 'That is up to 1,000 connections to a database that can run maybe 16–32 queries at once. Extra connections add context switching and lock contention, so query time W rises, and by Little\'s Law more connections are busy. I would <b>shrink the pools</b>: start from HikariCP\'s rule of thumb, (2 × cores) + effective spindles for the <i>whole</i> database, check it against λW from metrics, and split it across instances, or put PgBouncer in front if there are many instances. Then load-test.', lvl: 'deep' },
    { q: 'What is "the tail at scale" and how would you mitigate it?', a: 'Dean and Barroso (2013): when a request fans out to many servers, the slowest one sets its latency. With 100 leaves each slow 1% of the time, <code>1 − 0.99<sup>100</sup> ≈ 63%</code> of requests are slow. Mitigations: <b>hedged requests</b> (send a duplicate after the 95th-percentile (p95) delay), <b>tied requests</b> (enqueue on two servers that cancel each other), micro-partitioning, returning partial results by a deadline, and removing sources of variability (garbage-collection (GC) pauses, background jobs).', fu: 'When is hedging dangerous?', lvl: 'core' },
    { q: 'When is hedging a bad idea?', a: 'When the request is <b>not idempotent</b>, when the slowness is caused by <b>overload</b> (duplicates add load to a saturated system and can cause a metastable failure), or when replicas share the same bottleneck so the duplicate is just as slow. Limit hedges to a small budget (a few % of requests), send them only after a delay, and cancel the loser.', lvl: 'deep' },
    { q: 'You are asked: "If we double the nodes, will we double throughput?" How do you answer in a design review?', a: '"Only if nothing is shared." I would ask for throughput measured at 1, 2, 4, 8 nodes, fit the Universal Scalability Law (USL) parameters α and β, and show the predicted curve with N* marked. If the plan is beyond ~half of N*, or the efficiency C(N)/N is under ~0.7, buying nodes is the wrong lever: we should <b>remove the shared resource</b> (shard the hot row, partition the cache, avoid cluster-wide coordination). Then I would name the risk: a USL fit is a best case outside the measured range.', lvl: 'deep' },
    { q: 'Do virtual threads in Java 21 make Little\'s Law irrelevant?', a: 'No, they make it <b>affordable</b>. JEP 444 (the Java enhancement proposal that added virtual threads) argues that thread-per-request needs L = λW threads, which platform threads cannot supply at high λ or long W. Virtual threads remove the thread limit, but the database, a partner API or a CPU still has a fixed capacity, so <b>the limit moves to a semaphore</b> per scarce resource. Without one, a million virtual threads will happily open a million connections.', lvl: 'deep' },
    { q: 'Tell me about a time you used capacity modelling to change a scaling decision.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S (situation):</b> Our order service was at 2,400 req/s on 12 pods and the plan for peak season was to go to 36 pods. <b>T (task):</b> I owned the capacity sign-off. <b>A (action):</b> I ran stepped load tests at 3, 6, 12 and 24 pods, fitted the Universal Scalability Law (USL: α ≈ 4%, β ≈ 0.0008, peak ≈ 35 pods) and showed that 36 pods would give only ~4% more than 24. The β came from a cache that broadcast invalidations to every pod; we partitioned it by order id so each write notified one owner. <b>R (result):</b> The refit (β ≈ 0.0001) put the peak near 100 pods, 24 pods handled the 3,500 req/s peak at about 65% CPU, and we cancelled the extra 12 pods.', lvl: 'deep' },
    { q: 'Tell me about a time a system fell over well below its "max capacity".', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S (situation):</b> A search API sized for 90% CPU started missing its 300 ms 99th-percentile (p99) service level objective (SLO) every Monday morning at ~75% of tested max throughput. <b>T (task):</b> Explain it and fix it without doubling the fleet. <b>A (action):</b> I plotted p99 against utilisation from our metrics: a classic knee, made worse by bursty arrivals (Kingman) and a 40-shard fan-out where one slow shard set the latency. We lowered the autoscaling target to 65%, added hedged reads after the shard 95th-percentile (p95) latency, and capped the batch reindex job\'s concurrency. <b>R (result):</b> p99 dropped from ~900 ms to ~220 ms at peak, with about 20% more pods rather than 100%.', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Spring Boot 3: HikariCP pool sized with Little\'s Law',
      lang: 'yaml',
      code: `# Measured at peak (per app instance, 3 instances):
#   λ = 200 queries/s,  W = 12 ms average connection hold time
#   Little: busy connections L = λ × W = 200 × 0.012 = 2.4
#   Bursts and p99 hold times: × 2.5 headroom  -> 6
# Database side: Postgres on 8 physical cores, data set cached.
#   HikariCP rule of thumb (whole DB): (2 × 8) + 0 = 16 connections
#   3 instances × 6 = 18 ≈ 16, so 6 per instance is within budget.
spring:
  datasource:
    url: jdbc:postgresql://orders-db:5432/orders
    username: orders_app
    hikari:
      pool-name: orders
      maximum-pool-size: 6        # L = λW with headroom, capped by DB cores
      minimum-idle: 6             # fixed-size pool, as HikariCP recommends
      connection-timeout: 500     # ms: fail fast instead of queueing forever
      max-lifetime: 1800000       # 30 min, below any proxy / DB idle cutoff
      validation-timeout: 250
  threads:
    virtual:
      enabled: true               # Spring Boot 3.2+: request threads are virtual,
                                  # so the pool (not the thread count) is the limit
management:
  metrics:
    enable:
      hikaricp: true              # watch pending threads and usage time (= W)`,
      note: 'Re-derive the number when traffic or query time changes: <code>hikaricp.connections.usage</code> is W and the query rate is λ. If <code>hikaricp.connections.pending</code> is often above zero at normal load, the database is the bottleneck, not the pool size.'
    },
    {
      title: 'Python: fit the Universal Scalability Law to load-test results',
      lang: 'python',
      code: `import numpy as np
from scipy.optimize import curve_fit

# Stepped load test: nodes -> max throughput (req/s) at the latency SLO
n = np.array([1, 2, 4, 8, 16, 24, 32], dtype=float)
x = np.array([980, 1890, 3560, 6150, 9300, 10400, 10600], dtype=float)

def usl(n, lam1, alpha, beta):
    """Gunther's USL: X(N) = λ1·N / (1 + α(N−1) + βN(N−1))."""
    return lam1 * n / (1 + alpha * (n - 1) + beta * n * (n - 1))

(lam1, alpha, beta), cov = curve_fit(
    usl, n, x,
    p0=[x[0], 0.02, 0.0005],
    bounds=([0, 0, 0], [np.inf, 1, 1]),   # α, β must be non-negative
)
resid = x - usl(n, lam1, alpha, beta)
r2 = 1 - (resid ** 2).sum() / ((x - x.mean()) ** 2).sum()

peak_n = np.sqrt((1 - alpha) / beta) if beta > 0 else float("inf")
print(f"λ1={lam1:.0f} req/s  α={alpha:.4f}  β={beta:.6f}  R²={r2:.3f}")
print(f"peak at N*≈{peak_n:.1f} nodes, X(N*)≈{usl(peak_n, lam1, alpha, beta):.0f} req/s")
for target in (48, 64):
    eff = usl(target, lam1, alpha, beta) / (lam1 * target)
    print(f"N={target}: {usl(target, lam1, alpha, beta):.0f} req/s, efficiency {eff:.0%}")`,
      note: 'Measure throughput at a fixed latency SLO, not at "whatever it does when saturated". Use 5+ points spread over the range, and treat predictions beyond the largest measured N as a <b>best case</b>.'
    },
    {
      title: 'Java 21: virtual threads with a semaphore bulkhead',
      lang: 'java',
      code: `import java.util.concurrent.*;

public final class InventoryClient {
    // Little: 300 calls/s × 40 ms = 12 in flight on average; allow 24.
    private final Semaphore permits = new Semaphore(24);
    private final HttpLikeApi api;

    public InventoryClient(HttpLikeApi api) { this.api = api; }

    public Stock fetch(String sku) throws InterruptedException {
        // Bound the wait: being rejected fast beats queueing past the knee.
        if (!permits.tryAcquire(20, TimeUnit.MILLISECONDS)) {
            throw new RejectedExecutionException("inventory bulkhead full");
        }
        try {
            return api.get(sku);            // blocking call: cheap on a virtual thread
        } finally {
            permits.release();
        }
    }

    public static void main(String[] args) throws Exception {
        var client = new InventoryClient(sku -> new Stock(sku, 3));
        try (ExecutorService exec = Executors.newVirtualThreadPerTaskExecutor()) {
            var futures = java.util.stream.IntStream.range(0, 10_000)
                .mapToObj(i -> exec.submit(() -> client.fetch("sku-" + i)))
                .toList();                  // 10,000 threads, at most 24 calls in flight
            for (var f : futures) f.get();
        }
    }

    public record Stock(String sku, int qty) {}
    @FunctionalInterface public interface HttpLikeApi { Stock get(String sku); }
}`,
      note: 'Virtual threads remove the thread-count limit, so the <b>semaphore</b> becomes the place where Little\'s Law is enforced. Size it from λ × W of the downstream, not from the number of requests you can accept.'
    }
  ],

  related: ['reliability-math', 'resiliency-patterns', 'finops', 'sd:distributed-cache', 'sd:llm-inference', 'sd:search-engine']
});
})();
