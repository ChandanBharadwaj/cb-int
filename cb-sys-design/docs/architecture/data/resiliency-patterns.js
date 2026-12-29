(function () {
/* expected calls on the failing dependency and end-to-end success, for the calculator */
function calc(v) {
  const q = v.p / 100;
  let f = q, load = 1;
  for (let k = 0; k < v.L; k++) {
    load *= f >= 1 ? v.r + 1 : (1 - Math.pow(f, v.r + 1)) / (1 - f);
    f = Math.pow(f, v.r + 1);
  }
  return { load, ok: 1 - f };
}

SD.register({
  slug: 'resiliency-patterns',
  domain: 6,
  title: 'Resiliency Patterns',
  examples: 'Resilience4j, Hystrix, AWS Builders’ Library',
  tagline: 'Limits on waiting (timeouts), careful retries with <b>growing, randomised pauses</b>, circuit breakers, bulkheads and load shedding: small, boring mechanisms that stop <b>one slow service</b> from becoming an outage of the whole site.',
  tldr: {
    problem: 'A service that calls another service over the network can get an error, a slow answer or no answer at all. Simple client code waits as long as it takes and tries again at every level of the system. So one sick service keeps the workers of every caller busy, and gets hit even harder while it is down.',
    idea: '<b>Put a limit on everything.</b> A <b>timeout</b> limits how long one call may wait, and a <b>deadline</b> passes the remaining time on to the next service. <b>Retry</b> only a few times, at one level only, and wait longer before each try (<b>exponential backoff</b>) by a random amount (<b>jitter</b>). A <b>retry budget</b> caps retries at a share of traffic. A <b>circuit breaker</b> stops calling a service that keeps failing. <b>Bulkheads</b> give each service you call its own limited set of workers. A <b>fallback</b> is the planned second-best answer.',
    insight: 'A retry is not a free fix. It is extra traffic, a <i>load multiplier</i>: 3 attempts at each of 5 levels is 3<sup>5</sup> = 243 calls on the service at the bottom for one user click. Resilience is mostly about <b>not adding load to something that is already failing</b>.',
    numbers: [
      { v: '243×', l: 'load on a database when each of 5 levels tries 3 times (Builders’ Library of Amazon Web Services (AWS))' },
      { v: '≈ 1.1×', l: 'traffic growth when each client may retry at most 10% of its calls (a retry budget), against about 3× without one (Google book on site reliability engineering (SRE))' },
      { v: '50%', l: 'share of failed calls at which the Resilience4j library opens a circuit breaker by default' }
    ]
  },

  intro: {
    what: 'A modern system is many services that call each other over the network. One click on "Pay" travels through a chain: the gateway calls the checkout service, which calls a payment provider. Each service that another one calls is a <b>dependency</b>. While a service waits for an answer it keeps one <b>thread</b> (a worker) busy, and it only has a limited number of them, its <b>thread pool</b>.<br><br>A call can go wrong in three ways: it returns an error, it answers slowly, or it never answers. Slow is the worst. An error frees the worker at once. A slow call holds the worker for the whole wait. If a dependency slows down and the caller waits patiently, every worker ends up stuck on that one dependency, and the caller stops serving even requests that have nothing to do with it. This spreading is a <b>cascading failure</b>.<br><br>Retrying makes it worse when done carelessly. A <b>retry</b> is trying the call again after it failed. If three levels each try 3 times, one click becomes up to 3 × 3 × 3 = 27 calls on the service at the bottom, exactly when it is weakest. And if every client retries at the same instant, the retries arrive as waves.<br><br><b>Resiliency patterns</b> are small rules in the calling code that decide what happens when a call goes wrong:<br>• <b>Timeout</b>: stop waiting after a fixed time. A <b>deadline</b> is the time left for the whole request, passed down the chain.<br>• <b>Retry with backoff and jitter</b>: try again a few times, wait longer each time (<b>exponential backoff</b>), and add randomness (<b>jitter</b>) so clients do not retry together. Retry at one level only.<br>• <b>Circuit breaker</b>: after too many failures, stop calling the dependency for a while and answer at once. Then test it with a few calls.<br>• <b>Bulkhead</b>: give each dependency its own small, limited set of workers, so one slow dependency cannot take them all.<br>• <b>Fallback</b>: a planned second-best answer, such as an older cached result or "order received, payment pending".<br>• <b>Load shedding</b>: when overloaded, refuse some requests early and cheaply so the rest finish on time.<br><br>The idea behind all of them: <b>limit every wait, fail fast when something is known to be broken, and never add load to a service that is already failing.</b> Then the system stays <b>partly working</b> when one of its parts is not, and the broken part gets room to recover.',
    analogy: {
      icon: '⚡',
      title: 'The fuse box and the redial button',
      text: 'When an appliance shorts, a <b>fuse</b> (circuit breaker) cuts that one circuit so the rest of the house keeps its lights. Separate circuits for the kitchen and the bedrooms are <b>bulkheads</b>. When a phone line is busy, you do not redial every second with the whole office; you wait a little longer each time and at a slightly random moment (<b>backoff with jitter</b>). Where it breaks down: a house fuse needs a person to reset it, while a software breaker tests the line by itself and closes again.'
    },
    problem: 'Your checkout service calls a payment provider. It has a pool of 200 threads and sends 50 payment calls a second. A normal call takes 200 ms, so about 10 threads are busy at any moment.<br><br>One afternoon the provider gets slow: calls now hang for 30 s. Nothing in the code limits the wait. New calls keep arriving at 50 a second and none finishes, so all <b>200 threads are stuck after 4 seconds</b>. Product pages, which never touch payments, fail too: they share the same pool.<br><br>Then the retries start. Checkout tries each failed call 3 times, and the gateway in front tries the whole request 3 times. That is 3 × 3 = <b>9 calls per click</b>, so the provider receives 9 times its normal traffic at the moment it is struggling, and cannot recover.<br><br>With the patterns on this page the same afternoon looks different. A timeout of 800 ms frees each thread quickly. A circuit breaker stops the calls after a few seconds. Payments have their own 20 threads, so product pages keep working. The user sees "order received, confirming payment". The question these patterns answer is: <b>how do we stop one failing dependency from taking everything down, and give it room to recover?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Call it, and retry if it fails',
        text: 'The obvious code: call the payment service and wait for the answer with the default wait limit of the HTTP library, which is very long or missing. On any error, <b>try again at once</b>, up to three times. Every level (gateway, checkout) does the same. <b>This works until</b> the payment service is slow for more than a moment: on a good day it only hides the occasional blip.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: 'tap Pay', kind: 'client', at: [70, 0] },
            { id: 'gw', label: 'Gateway', sub: 'retry ×3', kind: 'edge', at: [210, 0] },
            { id: 'app', label: 'Checkout', sub: 'retry ×3', kind: 'service', at: [210, 110] },
            { id: 'reco', label: 'Recommender', sub: 'same pool', kind: 'service', at: [350, 110] },
            { id: 'pay', label: 'Payment API', sub: '200 ms', kind: 'external', at: [210, 220] }
          ],
          edges: [{ from: 'u', to: 'gw' }, { from: 'gw', to: 'app' }, { from: 'app', to: 'pay' }, { from: 'app', to: 'reco' }],
          flow: ['u>gw', 'gw>app', 'app>pay'],
          ok: ['pay']
        }
      },
      {
        stage: 'breaks',
        title: 'The dependency slows down and everything piles on',
        text: 'The payment service starts to hang. Threads wait out the long default timeout, then retry, and the gateway retries the whole request too: <b>3 × 3 = 9 calls</b> per click. The shared thread pool fills up, so recommendations and product pages fail as well. <b>This is the problem:</b> waiting without a limit spreads the failure to everything, and retrying at every level multiplies the load on the one service that needs less of it.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: 'spinning…', kind: 'client', at: [70, 0] },
            { id: 'gw', label: 'Gateway', sub: 'retry ×3', kind: 'edge', at: [210, 0] },
            { id: 'app', label: 'Checkout', sub: 'all threads stuck', kind: 'service', at: [210, 110] },
            { id: 'reco', label: 'Recommender', sub: 'no threads left', kind: 'service', at: [350, 110] },
            { id: 'pay', label: 'Payment API', sub: 'hangs 30 s', kind: 'external', at: [210, 220] }
          ],
          edges: [{ from: 'u', to: 'gw' }, { from: 'gw', to: 'app' }, { from: 'app', to: 'pay' }, { from: 'app', to: 'reco' }],
          flow: [['u>gw', 'u>gw'], ['gw>app', 'gw>app'], ['app>pay', 'app>pay', 'app>pay']],
          err: ['pay', 'app', 'reco'],
          warn: ['gw'],
          badges: { pay: ['9× load', 'err'], app: ['pool full', 'err'], u: ['timeout', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Bound the wait, stop calling, degrade gracefully',
        text: 'Each call gets a <b>short timeout</b>. Only checkout retries, with growing random pauses. A <b>circuit breaker</b> notices that most payment calls fail and stops sending them for a while. Payments get <b>their own small pool</b> of threads, so recommendations keep working. The user sees "order received, confirming payment", not a spinner. <b>This is the fix because</b> every wait has a limit, the failing service gets less load, and the damage stays in one feature. Choose otherwise when the work does not need an answer right now: then put it on a queue and process it later.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: 'order received', kind: 'client', at: [70, 0] },
            { id: 'gw', label: 'Gateway', sub: 'no retries', kind: 'edge', at: [210, 0] },
            { id: 'app', label: 'Checkout', sub: 'timeout 800 ms', kind: 'service', at: [210, 110] },
            { id: 'reco', label: 'Recommender', sub: 'own pool', kind: 'service', at: [350, 110] },
            { id: 'pay', label: 'Payment API', sub: 'recovering', kind: 'external', at: [210, 220] },
            { id: 'fb', label: 'Pay-later queue', sub: 'fallback', kind: 'queue', at: [70, 220] }
          ],
          edges: [{ from: 'u', to: 'gw' }, { from: 'gw', to: 'app' }, { from: 'app', to: 'pay', dashed: true }, { from: 'app', to: 'reco' }, { from: 'app', to: 'fb' }],
          flow: ['u>gw', 'gw>app', ['app>fb', 'app>reco']],
          ok: ['app', 'reco', 'fb'],
          warn: ['pay'],
          badges: { pay: ['breaker open', 'warn'], fb: ['queued', 'ok'] }
        }
      }
    ],
    usedBy: ['Netflix (Hystrix)', 'Amazon / AWS SDKs', 'Google (SRE practices)', 'Resilience4j in Spring Cloud', 'Envoy, Istio and Linkerd', 'Stripe-style idempotency keys'],
    whenToUse: [
      'Any <b>synchronous call over a network</b>: another service, a database, a third-party API',
      'A request fans out to several dependencies and some of them are <b>optional</b> for the user',
      'Clients you do not control (mobile apps, partners) will retry, so you must <b>survive retry storms</b> (floods of retries)'
    ],
    whenNot: [
      'Work that can be made <b>asynchronous</b>: put it on a queue with its own retry and dead-letter queue (DLQ) instead (see <a href="../../system-design/systems/message-queue.html">Message Queue</a>)',
      'Calls inside one process: an in-memory call does not need a breaker, it needs a bug fix',
      'As a replacement for capacity: patterns buy time and limit blast radius, they do not make an undersized service big enough: add capacity or shed load first'
    ],
    glossary: [
      { term: 'Dependency', def: 'A service, database or outside API that your service calls and needs an answer from.' },
      { term: 'Thread pool', def: 'The fixed set of workers (threads) a service has for handling requests. A thread that waits for a slow call can do nothing else.' },
      { term: 'Cascading failure', def: 'A failure that spreads: one slow service makes its callers slow, then their callers, until the whole system is down.' },
      { term: 'Timeout / deadline', def: 'A timeout limits how long one call may wait. A deadline is a fixed "answer by" moment that is passed down the chain, so every service knows how much time is left.' },
      { term: 'Transient error', def: 'An error that goes away by itself, such as a dropped connection. Only these are worth retrying.' },
      { term: 'Idempotent / idempotency key', def: 'An operation is idempotent when doing it twice has the same effect as doing it once. An idempotency key is an ID the client sends with a write, so the server can recognise a repeat and not charge twice.' },
      { term: 'Exponential backoff', def: 'Waiting longer before each retry, typically base × 2^attempt (100 ms, 200 ms, 400 ms…), up to a maximum.' },
      { term: 'Jitter', def: 'Making the wait random, so that clients which failed together do not all retry at the same instant. Full jitter picks a random wait between 0 and the backoff value.' },
      { term: 'Retry storm', def: 'A flood of retries, from many clients or many levels at once, that puts more load on a failing service than normal traffic does.' },
      { term: 'Retry budget', def: 'A limit on retries as a share of traffic (for example 10%). When the budget is used up, failures are returned without a retry.' },
      { term: 'Circuit breaker', def: 'A switch in the caller that stops calling a dependency after too many failures, then lets a few test calls through to see if it has recovered.' },
      { term: 'Breaker states: CLOSED, OPEN, HALF-OPEN', def: 'CLOSED: calls pass through (normal). OPEN: calls are refused at once without reaching the dependency. HALF-OPEN: a few test calls (probes) are let through to decide between the other two.' },
      { term: 'Fail fast', def: 'Returning an error at once when success is unlikely, so the caller does not hold a worker while waiting.' },
      { term: 'Bulkhead', def: 'A separate, limited pool of threads or permits per dependency, so one slow dependency cannot use up every worker. Named after the walls that divide a ship into watertight sections.' },
      { term: 'Fallback / graceful degradation', def: 'A planned second-best answer when a dependency is unavailable, so the user gets less, not nothing.' },
      { term: 'Load shedding', def: 'Deliberately rejecting some requests early and cheaply when overloaded, so the rest still finish on time.' },
      { term: 'Goodput', def: 'The requests per second that finish successfully and in time. Under overload it can fall to zero even though the servers are fully busy.' },
      { term: 'Metastable failure', def: 'A bad state that keeps itself going (often through retries) even after the original cause has gone away.' },
      { term: 'p99 / p99.9 latency', def: 'The 99th percentile of response time: 99% of requests are faster. p99.9 is the same for 99.9%. They describe the slowest requests.' },
      { term: 'Dead-letter queue (DLQ)', def: 'A side queue where messages go after they have failed too many times, so they can be inspected and are not lost.' }
    ]
  },

  requirements: {
    functional: [
      'Every remote call has a <b>timeout</b>, and the caller\'s <b>deadline propagates</b> to every hop',
      'Retry only <b>transient</b> errors (ones that pass by themselves) on <b>idempotent</b> operations (safe to repeat), at <b>one layer</b>, with growing waits that have a maximum (capped exponential backoff) and randomness (jitter)',
      'Bound retries with a <b>retry budget</b> (a share of traffic), not just a per-request count',
      '<b>Fail fast</b> when a dependency is known to be failing (circuit breaker), and test it with a few calls (probes) to notice recovery',
      '<b>Isolate</b> resources per dependency (bulkheads), so a slow one cannot consume every worker',
      '<b>Degrade, don\'t die</b>: decide each dependency\'s fallback before the outage, and shed load early and cheaply'
    ],
    nonFunctional: [
      'Core flow stays available when an <b>optional</b> dependency is fully down (target: no user-visible error)',
      'The response time of the slowest 1% of requests (p99 latency) is bounded by the deadline (e.g. ≤ 2 s end to end) even when a dependency hangs',
      'Retry load on a failing dependency ≤ <b>1.1×</b> per caller (10% budget)',
      'Automatic recovery within <b>breaker wait + probe time</b> after the dependency heals, with no manual action',
      'Blast radius: a failing dependency affects only the features that need it',
      'Every breaker transition, rejected call and fallback is a metric with an alert'
    ],
    outOfScope: [
      '<b>Retries at every layer</b> ("3 tries everywhere" multiplies to 3<sup>depth</sup>)',
      '<b>No timeout</b>, or the library default, which for many HTTP clients is unbounded or very long',
      'Retrying a <b>write that is not safe to repeat</b> (a charge, an order) without an idempotency key',
      'A <b>fallback that calls the same failing dependency</b>, or one that was never tested',
      'A circuit breaker <b>shared across shards or hosts</b>, so one bad node blocks all of them'
    ]
  },

  calculator: {
    intro: 'This shows how retries multiply traffic. Picture a chain of services (the <b>layers</b>): each one calls the next, and only the last one, at the bottom, is failing. Each layer tries again a few times when its call fails. The inputs are how often the bottom service fails, how many retries each layer makes, and how many layers retry. Look at the first two rows: how many calls reach the failing service for one user request. Try this: set retries to 2 and move layers from 1 to 5. Then compare with the last row, where a retry budget caps the damage.',
    inputs: [
      { id: 'p', label: 'How often the bottom service fails (per attempt)', help: 'Chance that one call to the failing service fails. 60% means 6 in 10 attempts fail.', min: 0, max: 100, value: 60, unit: '%' },
      { id: 'r', label: 'Retries per layer (attempts = retries + 1)', help: 'How many times each layer tries again after a failure. 2 retries means up to 3 attempts. More retries hide more failures and add more load.', min: 0, max: 5, value: 2 },
      { id: 'L', label: 'Layers that retry (services in the chain)', help: 'How many services in the chain each retry by themselves, for example gateway, checkout and a client library = 3. Fewer is better; the safe number is 1.', min: 1, max: 6, value: 3 },
      { id: 'base', label: 'First wait before a retry (doubles each time)', help: 'The base of the exponential backoff: with 100 ms the waits are 100, 200, 400 ms. Longer waits give the failing service more room and make the user wait longer.', min: 10, max: 1000, step: 10, value: 100, unit: 'ms' },
      { id: 't', label: 'Timeout per attempt', help: 'How long one attempt may wait before it is counted as failed. Shorter frees workers sooner; too short fails healthy calls.', min: 100, max: 10000, step: 100, value: 1000, unit: 'ms' }
    ],
    outputs: [
      { label: 'Worst case: calls that reach the failing service for one user request', help: 'If every attempt fails, each layer multiplies the calls: (retries + 1) to the power of layers. Lower is better.', f: (v) => SD.fmt.num(Math.pow(v.r + 1, v.L)) + '×' },
      { label: 'Average calls that reach the failing service at this failure rate', help: 'The average over many requests when attempts fail independently. 1× would mean no extra load. Lower is better.', f: (v) => calc(v).load.toFixed(2) + '×' },
      { label: 'Extra traffic the retries add to the failing service', help: 'The row above as a percentage on top of normal traffic. This load arrives exactly when the service is weakest. Lower is better.', fmt: 'pct', f: (v) => calc(v).load - 1 },
      { label: 'Chance the user request succeeds in the end', help: 'What the retries buy: the chance that at least one attempt gets through. Higher is better, but compare it with the extra load it costs.', fmt: 'pct', f: (v) => calc(v).ok },
      { label: 'Longest wait at the top layer before it gives up', help: 'All attempts time out: (retries + 1) × timeout plus the waits in between. This is what the user sits through. Lower is better.', fmt: 'ms', f: (v) => (v.r + 1) * v.t + v.base * (Math.pow(2, v.r) - 1) },
      { label: 'Same chain when each layer may retry at most 10% of its calls', help: 'With a retry budget, each layer adds at most 10% traffic, so the total is capped near 1.1 to the power of layers. Compare with the second row.', f: (v) => Math.min(calc(v).load, Math.pow(1.1, v.L)).toFixed(2) + '×' }
    ],
    note: '<b>How the numbers are worked out.</b> Only the service at the bottom fails, and each attempt fails independently with the chance you set (call it p). A layer reports a failure upwards only if all of its attempts fail, so the failure rate seen by layer k+1 is f<sub>k</sub><sup>r+1</sup>, and the expected calls multiply layer by layer: Π (1 − f<sub>k</sub><sup>r+1</sup>)/(1 − f<sub>k</sub>). Real outages are <b>correlated</b>: the service is down for everyone at once, which pushes you toward the worst-case row. The waiting-time row assumes every layer uses the same timeout, so the top layer gives up while the inner layers are still retrying. That <b>orphaned work</b> is why the remaining time (the deadline) must be passed down. The sum of waits is without jitter or a maximum; jitter makes the expected wait roughly half. <b>What to notice:</b> success improves a little with each retry, while the load on the failing service grows with every layer. One retrying layer plus a budget gets most of the benefit for a fraction of the load.'
  },

  api: [
    { m: 'POLICY', p: 'Dependency resilience policy', d: 'One row per dependency: <b>criticality</b> (critical / degradable / optional), timeout, max attempts, retry budget, breaker thresholds, bulkhead size and the <b>fallback</b>. Reviewed like code.' },
    { m: 'YAML', p: 'resilience4j.* in application.yml', d: 'Named instances for <code>circuitbreaker</code>, <code>retry</code>, <code>bulkhead</code> and <code>timelimiter</code>, one per dependency, so tuning needs no code change. (Resilience4j is a Java library for these patterns.)' },
    { m: 'HTTP', p: 'Idempotency-Key: &lt;uuid&gt;', d: 'Client generates the key once per logical operation and reuses it on every retry. The server stores <code>key → result</code> and returns the stored result for duplicates.' },
    { m: 'HTTP', p: '503 / 429 + Retry-After', d: 'How a server says "back off": status 503 (unavailable) or 429 (too many requests), with a header that says when to try again. Clients must honour <code>Retry-After</code>, and must not retry 4xx errors (the request itself is wrong) other than 408/429.' },
    { m: 'RPC', p: 'grpc-timeout / x-request-deadline', d: 'For a remote procedure call (RPC), meaning a call from one service to another: the remaining deadline travels with the request. Each hop subtracts its own time and refuses work that cannot finish in time.' },
    { m: 'DOC', p: 'Runbook: "breaker open" alert', d: 'Which dependency, what users see in fallback mode, how to check the dependency, and when <b>not</b> to force-close the breaker.' }
  ],
  dataModel: [
    { name: 'dependency_policy', store: 'Config repo / table', fields: [['dependency', 'text', 'pk'], ['criticality', 'enum'], ['timeout_ms', 'int'], ['max_attempts', 'int'], ['retry_budget_pct', 'numeric'], ['breaker_failure_pct', 'int'], ['breaker_min_calls', 'int'], ['open_wait_ms', 'int'], ['bulkhead_max_concurrent', 'int'], ['fallback', 'text']], note: 'The architect\'s artefact. Generated into application.yml or mesh config so the documented policy and the running one cannot drift.' },
    { name: 'idempotency_keys', store: 'Postgres', fields: [['idem_key', 'uuid', 'pk'], ['request_hash', 'bytea'], ['status', 'enum'], ['response', 'jsonb'], ['created_at', 'timestamptz'], ['expires_at', 'timestamptz', 'idx']], note: 'Makes retries of writes safe. A different request body with the same key is rejected (422), not replayed.' },
    { name: 'breaker_events', store: 'Metrics / time series', fields: [['ts', 'timestamp', 'pk'], ['dependency', 'text', 'idx'], ['from_state', 'enum'], ['to_state', 'enum'], ['failure_rate', 'float'], ['slow_call_rate', 'float']], note: 'Resilience4j publishes these via Micrometer. Alert on OPEN, and on a breaker that flaps between states.' }
  ],

  architecture: {
    title: 'Where each resiliency pattern lives',
    nodes: [
      { id: 'users', label: 'Users', sub: 'web · mobile', kind: 'client', wide: [90, 150], tall: [210, 0], tip: 'Clients you do not control. The software development kit (SDK) inside a mobile app retries too, so the server side must be safe against floods of retries.' },
      { id: 'gw', label: 'API gateway', sub: 'deadline · shedding', kind: 'edge', wide: [280, 150], tall: [210, 105], tip: 'Sets the end-to-end deadline, applies rate limits and sheds low-priority traffic first when overloaded. Does not retry non-idempotent calls.' },
      { id: 'svc', label: 'Checkout service', sub: 'timeouts · retry', kind: 'service', wide: [480, 150], tall: [210, 210], tip: 'The one layer that retries, with capped exponential backoff, full jitter and a retry budget.' },
      { id: 'inv', label: 'Inventory', sub: 'critical dependency', kind: 'service', wide: [480, 40], tall: [70, 210], tip: 'Critical: no fallback, so a short timeout and a fast, clear error are the best we can do.' },
      { id: 'db', label: 'Orders database', sub: 'idempotency keys', kind: 'store', wide: [480, 260], tall: [350, 210], tip: 'Stores idempotency keys, so a retried "place order" returns the first result instead of creating a second order.' },
      { id: 'bh', label: 'Bulkheads', sub: 'pool per dependency', kind: 'compute', wide: [680, 150], tall: [210, 315], tip: 'A limited number of permits (a semaphore) or threads per dependency. When all are in use, extra calls are rejected at once and do not queue.' },
      { id: 'reco', label: 'Recommendations', sub: 'optional dependency', kind: 'service', wide: [680, 40], tall: [70, 315], tip: 'Optional: if it is slow or down, checkout continues without it.' },
      { id: 'fb', label: 'Fallback cache', sub: 'stale but safe', kind: 'cache', wide: [880, 40], tall: [70, 420], tip: 'Last good answer or a static default, served when a bulkhead rejects or a breaker is open.' },
      { id: 'q', label: 'Pay-later queue', sub: 'retry later · dead letters', kind: 'queue', wide: [680, 260], tall: [350, 315], tip: 'Graceful degradation for payments: accept the order and charge later, with the same idempotency key.' },
      { id: 'cb', label: 'Circuit breaker', sub: 'closed · open · half', kind: 'policy', wide: [880, 150], tall: [210, 420], tip: 'Counts the results of the most recent calls (a sliding window). When too many failed or were slow it opens: calls are rejected at once. After a wait it lets a few test calls (probes) through.' },
      { id: 'pay', label: 'Payment provider', sub: 'flaky dependency', kind: 'external', wide: [880, 260], tall: [210, 525], tip: 'Third-party API. It is the one we expect to fail, and the one we must not hammer while it does.' }
    ],
    edges: [
      { from: 'users', to: 'gw', bidi: true },
      { from: 'gw', to: 'svc' },
      { from: 'svc', to: 'inv' },
      { from: 'svc', to: 'db' },
      { from: 'svc', to: 'bh' },
      { from: 'bh', to: 'reco' },
      { from: 'bh', to: 'fb', dashed: true, label: 'fallback' },
      { from: 'bh', to: 'cb' },
      { from: 'cb', to: 'pay' },
      { from: 'svc', to: 'q', dashed: true },
      { from: 'q', to: 'pay' }
    ]
  },

  scenarios: [
    {
      id: 'happy', title: 'A normal request: every wait has a limit', tone: 'info',
      steps: [
        { text: 'A user taps Pay. The gateway stamps the request with a <b>deadline of 2 s</b>: the whole request must be answered by then. It passes the deadline on, so every service down the chain can work out how much time is left. This is right: no service will work on a request the user has already given up on.', status: 'correct', flow: ['users>gw', 'gw>svc'], badges: { gw: 'deadline 2 s' } },
        { text: 'Checkout first stores the <b>idempotency key</b> the client sent: an ID for this one order. If the same request arrives again because of a retry, it maps to the same row and no second order is created. This is what makes retrying a write safe.', status: 'correct', flow: ['svc>db'], badges: { db: 'key reserved' } },
        { text: 'Inventory answers in 15 ms. The call to recommendations goes through its own <b>bulkhead</b>: a limit of 10 calls at a time for this dependency, of which 3 are in use. Healthy.', status: 'correct', flow: ['svc>inv', 'svc>bh', 'bh>reco'], badges: { bh: 'reco 3/10' } },
        { text: 'The payment call gets a timeout of <b>min(800 ms, time left)</b>, so it can never outlive the deadline. The circuit breaker is <b>CLOSED</b>, which means calls pass through, and it records this success in its list of recent results.', status: 'correct', flow: ['bh>cb', 'cb>pay'], ok: ['cb', 'pay'], badges: { cb: ['CLOSED', 'ok'], pay: '180 ms' }, tone: 'ok' },
        { text: '<b>Put these limits on every call that crosses the network</b>, on good days too. They cost almost nothing while everything works, and they decide how the next four situations end. <b>Skip them only</b> for calls inside one process, which cannot hang on a network.', status: 'choose', nodes: ['gw', 'svc', 'cb'], badges: { svc: ['timeout on every call', 'info'] } }
      ]
    },
    {
      id: 'storm', title: 'No limits: retries pile up and take everything down', tone: 'err',
      steps: [
        { text: 'The payment provider slows from 200 ms to 10 s. There is no circuit breaker and the timeout is long, so each call <b>holds a thread</b> (a worker of the checkout service) for the whole wait.', status: 'problem', flow: ['svc>bh', 'bh>cb', 'cb>pay'], warn: ['pay'], badges: { pay: ['10 s', 'warn'] }, labels: { cb: { label: 'No breaker', sub: 'calls pass through' } } },
        { text: 'Checkout tries each call 3 times, and the gateway tries the whole request 3 times: <b>9 calls per click</b>. Nobody adds a random pause (jitter), so all the retries arrive at the same moments. This is wrong: the service that is struggling now gets 9 times its normal load.', status: 'wrong', flow: [['users>gw', 'users>gw'], ['gw>svc', 'gw>svc', 'gw>svc'], ['cb>pay', 'cb>pay', 'cb>pay']], err: ['pay'], badges: { pay: ['9× load', 'err'], gw: ['retry ×3', 'warn'] }, labels: { cb: { label: 'No breaker', sub: 'calls pass through' } } },
        { text: 'All services share <b>one thread pool</b>, and it fills with calls waiting on payments. Inventory and recommendation calls queue behind them. Pages that never touch payments fail too. The failure has spread (a <b>cascading failure</b>).', status: 'problem', nodes: ['svc', 'inv', 'reco'], err: ['svc', 'reco'], warn: ['inv'], badges: { svc: ['pool 200/200', 'err'], reco: ['starved', 'err'] }, tone: 'err' },
        { text: 'The provider repairs its fault. But it still receives 9 times its traffic, so it stays overloaded. This is a <b>metastable failure</b>: the slowdown started the outage, and now the retries alone keep it going.', status: 'problem', nodes: ['pay', 'gw', 'svc'], err: ['pay', 'svc', 'gw'], badges: { pay: ['still down', 'err'] }, tone: 'err' },
        { text: 'The only way out is to <b>remove load</b>: switch off retries at the gateway, refuse part of the traffic, or open the breakers by hand. When the provider has caught up, let traffic back in slowly.', status: 'fix', nodes: ['gw'], ok: ['gw'], badges: { gw: ['shed + no retry', 'ok'] }, tone: 'ok' },
        { text: '<b>Never choose this setup:</b> retries at every level, retries with no pause, a long or missing timeout, and one shared pool. Each looks harmless alone, and together they turn a slow dependency into a full outage. The next three situations show the fix for each.', status: 'wrong', nodes: ['gw', 'svc', 'pay'], err: ['pay'], badges: { svc: ['retry at one level only', 'info'] }, tone: 'err' }
      ]
    },
    {
      id: 'breaker', title: 'Circuit breaker: stop calling, then test and resume', tone: 'warn',
      steps: [
        { text: 'Payments start failing. The breaker counts the results of recent calls. It waits for a <b>minimum number of calls</b> (say 20) so it does not judge on too little evidence. Then it sees that 70% failed, which is above its <b>limit of 50%</b>.', status: 'problem', flow: ['bh>cb', 'cb>pay'], err: ['pay'], badges: { cb: ['70% fail', 'warn'] } },
        { text: 'The breaker goes <b>OPEN</b>. From now on calls are refused in microseconds with the error <code>CallNotPermittedException</code>. They never reach the provider and no thread waits. This is right: the provider gets rest, and checkout keeps its workers.', status: 'correct', nodes: ['cb'], err: ['cb'], badges: { cb: ['OPEN', 'err'] }, labels: { cb: { label: 'Circuit breaker', sub: 'OPEN · fast fail' } }, tone: 'warn' },
        { text: 'A refused call alone would only be a faster error. So the <b>fallback</b> runs: the order is accepted, and its charge is put on the <b>pay-later queue</b> with the same idempotency key. The user sees "order received, confirming payment". This is the fix the user actually notices.', status: 'fix', flow: ['svc>q'], ok: ['q', 'svc'], badges: { q: ['+1 queued', 'ok'], cb: ['OPEN', 'err'] } },
        { text: 'After a fixed <b>wait</b> (say 10 s) the breaker goes <b>HALF-OPEN</b>: it lets a few test calls through (say 5), called probes, to find out whether the provider is back. All other calls are still refused.', status: 'correct', flow: ['bh>cb', 'cb>pay'], warn: ['cb'], badges: { cb: ['HALF-OPEN 5 probes', 'warn'] }, labels: { cb: { label: 'Circuit breaker', sub: 'HALF-OPEN · probing' } } },
        { text: 'The probes succeed, so the breaker goes back to <b>CLOSED</b> and normal traffic resumes. The queue sends the postponed charges at a controlled pace, so the provider is not flooded again. Nobody had to do anything by hand.', status: 'correct', flow: ['cb>pay', 'q>pay'], ok: ['cb', 'pay', 'q'], badges: { cb: ['CLOSED', 'ok'], q: 'draining' }, tone: 'ok' },
        { text: '<b>Choose a circuit breaker</b> for any dependency that can be down for seconds or minutes, and pair it with a fallback. <b>Do not make it too sensitive:</b> a breaker that opens on 20% of 5 calls trips on normal noise. <b>Do not share one breaker</b> across many servers or data partitions, or one bad server blocks them all.', status: 'choose', nodes: ['cb', 'q'], badges: { cb: ['breaker + fallback', 'info'] } }
      ]
    },
    {
      id: 'bulkhead', title: 'Bulkhead: a slow extra feature cannot take the page down', tone: 'warn',
      steps: [
        { text: 'The recommendation service becomes slow: 2 s per call. Its bulkhead allows <b>10 calls at a time</b>, and all 10 slots are soon taken by slow calls.', status: 'problem', flow: ['svc>bh', 'bh>reco'], warn: ['reco'], badges: { bh: ['reco 10/10', 'warn'], reco: ['2 s', 'warn'] } },
        { text: 'The 11th call is <b>rejected at once</b> (<code>BulkheadFullException</code>). It does not queue behind the slow ones. This is right: at most 10 threads can ever be stuck on recommendations, however slow they get.', status: 'correct', nodes: ['bh'], warn: ['bh'], badges: { bh: ['full → reject', 'warn'] } },
        { text: 'For the rejected calls, checkout serves the <b>fallback</b>: the popular items of yesterday, from a cache. The page still renders on time, with slightly old suggestions.', status: 'fix', flow: ['bh>fb'], ok: ['fb'], badges: { fb: ['stale list', 'ok'] } },
        { text: 'Payments and inventory use <b>other pools</b>, so the checkout itself is not affected. The damage is one box on the page. Compare this with the shared pool in the previous situation, where the whole service failed.', status: 'correct', flow: ['svc>inv', 'bh>cb', 'cb>pay'], ok: ['inv', 'pay', 'svc'], badges: { svc: ['checkout OK', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose a bulkhead for every dependency</b>, and first for optional ones: the features a user can do without. Size it from the normal number of calls in flight plus some room. <b>The cost:</b> a limit set too low rejects calls on a healthy busy day, so watch the rejection count.', status: 'choose', nodes: ['bh', 'fb'], badges: { bh: ['one pool per dependency', 'info'] } }
      ]
    },
    {
      id: 'overload', title: 'Too much traffic: refuse some requests to save the rest', tone: 'warn',
      steps: [
        { text: 'A flash sale sends <b>4 times the normal traffic</b>. Requests queue up, and each one waits longer than its deadline. Without action the servers are fully busy and almost nothing finishes in time.', status: 'problem', flow: [['users>gw', 'users>gw', 'users>gw'], 'gw>svc'], warn: ['gw', 'svc'], badges: { gw: ['4× traffic', 'warn'] } },
        { text: 'The gateway <b>sheds load</b>: it refuses some requests early, before they cost any work. First browsing and recommendations, then any request whose deadline has already passed. It answers <b>503 + Retry-After</b>: "unavailable, try again in this many seconds". Some users get an error, and that is the trade.', status: 'tradeoff', nodes: ['gw'], warn: ['gw'], badges: { gw: ['shed 30%', 'warn'], users: ['503 Retry-After', 'warn'] } },
        { text: 'Checkout has a <b>retry budget</b>: retries may be at most 10% of its calls. The budget runs out, so new failures are returned at once without a retry. The load on the services behind it stays below about 1.1 times normal. This is right: retries must not add to an overload.', status: 'correct', nodes: ['svc'], badges: { svc: ['budget 10% used', 'warn'] } },
        { text: 'The checkouts that were accepted still finish inside their deadline. The number of requests completed in time (the <b>goodput</b>) stays near capacity and does not fall to zero. This is the point of the <b>AWS load-shedding</b> article.', status: 'correct', flow: ['gw>svc', 'svc>db', 'svc>bh', 'bh>cb', 'cb>pay'], ok: ['svc', 'db', 'pay'], badges: { svc: ['goodput ≈ capacity', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose shedding</b> for traffic where a person is waiting: a late answer is worthless to them anyway. Shed the least important requests first. <b>Choose a queue</b> for background work that can be done later, with a limit on how long the queue may grow.', status: 'choose', nodes: ['gw', 'q'], badges: { gw: ['shed early and cheaply', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'The patterns are not alternatives: most calls need several. Ask one question for each dependency: <b>can the user still finish the task without it?</b> The answer decides how much protection and which fallback it gets.', status: 'choose', nodes: ['svc'], badges: { svc: ['per dependency', 'info'] } },
        { text: '<b>Always, on every network call:</b> a timeout based on how long a healthy call takes, and a deadline passed down the chain.', status: 'correct', flow: ['users>gw', 'gw>svc'], ok: ['gw'], badges: { gw: ['deadline', 'ok'], svc: ['timeout', 'ok'] }, tone: 'ok' },
        { text: '<b>Retries:</b> choose them only for errors that pass by themselves and operations that are safe to repeat. Retry at <b>one</b> level, 2 or 3 attempts, with growing random pauses and a 10% budget. For a write such as a charge, send an idempotency key first.', status: 'correct', flow: ['svc>db'], ok: ['svc', 'db'], badges: { svc: ['one level + jitter + budget', 'ok'] }, tone: 'ok' },
        { text: '<b>A dependency that fails for seconds or minutes</b> (the payment provider): choose a circuit breaker plus a fallback that still serves the user, such as "accept the order, charge later".', status: 'correct', flow: ['bh>cb', 'svc>q'], ok: ['cb', 'q'], badges: { cb: ['breaker', 'ok'], q: ['charge later', 'ok'] }, tone: 'ok' },
        { text: '<b>An optional dependency</b> (recommendations): choose a bulkhead plus a cached or empty answer. The page must never wait for it.', status: 'correct', flow: ['svc>bh', 'bh>fb'], ok: ['bh', 'fb'], badges: { fb: ['old but on time', 'ok'] }, tone: 'ok' },
        { text: '<b>A critical dependency with no substitute</b> (inventory): no fallback is honest here. Choose a short timeout and a fast, clear error. A wrong "in stock" is worse than "try again".', status: 'tradeoff', flow: ['svc>inv'], warn: ['inv'], badges: { inv: ['fail fast, clear error', 'warn'] } },
        { text: '<b>Never:</b> retries at every level; a retry with no pause; a call with no timeout; one thread pool for all dependencies; a retried charge without an idempotency key; or a fallback that calls the same failing service.', status: 'wrong', nodes: ['gw', 'svc', 'pay'], err: ['pay'], badges: { pay: ['do not add load', 'err'] }, tone: 'err' }
      ]
    }
  ],
  knobs: {
    intro: 'The situation: the payment provider fails <b>70% of calls for 60 s</b>, and a failed call hangs until the timeout. Checkout sends 50 payment calls a second, and the service has one pool of 200 threads (workers). Pick one option in each row and set the timeout, then read the diagram, the meters and the verdict below it. A green bar is good and a red bar is bad. The numbers come from an <em>illustrative model</em>, but the directions are real. Start from the default, which is the naive setup, and repair it one row at a time.',
    meterHelp: {
      'Checkout success (outage)': 'Share of checkouts that end well for the user during the outage, including orders accepted now and charged later. Higher is better.',
      'p99 latency (outage)': 'How long the slowest 1% of users wait for any answer during the outage (p99 = 99th percentile). Lower is better.',
      'Load on failing dependency': 'Traffic the payment provider receives compared with normal (1×). Retries push it up. Lower is better: a failing service needs less load, not more.',
      'Recovery after fix': 'How soon things return to normal once the provider has repaired its fault. Shorter is better; "stuck" means the retries keep the outage alive.',
      'Blast radius': 'How much of the product is affected. "Payments only" is good; "whole service" means pages unrelated to payments fail too.',
      'User experience': 'What the user sees during the outage. A fuller bar is better.'
    },
    controls: [
      { id: 'retry', label: 'What happens after a failed call (retry policy)', hint: 'Whether and how the callers try again. Three levels of the system can retry here.', type: 'seg', value: 'immediate', options: [
        { v: 'none', l: 'No retries', hint: 'A failed call is reported at once. No extra load at all. Cost: even a short blip reaches the user as an error.' }, { v: 'immediate', l: 'Retry 3× at once, at every level', hint: 'Each of 3 levels tries up to 3 times with no pause. Hides single blips. Cost: up to 27 calls per click, all at the same instant, on a service that is already failing.' }, { v: 'backoff', l: 'Retry 3× with growing pauses, at every level', hint: 'Exponential backoff: wait longer before each try. The retries are spread out in time. Cost: still up to 27 calls per click, and clients that failed together still retry together.' }, { v: 'budget', l: 'Growing random pauses + 10% retry budget', hint: 'Full jitter makes each pause random, and a budget lets retries be at most 10% of calls. Load stays near normal. Cost: a few more requests fail than with unlimited retries.' }] },
      { id: 'cb', label: 'Circuit breaker (stop calling a failing service)', hint: 'A switch that refuses calls at once when too many recent calls failed. The two "on" options differ in how easily it opens.', type: 'seg', value: 'off', options: [
        { v: 'off', l: 'Off', hint: 'Every call goes to the provider and waits for the timeout. Nothing to tune. Cost: threads stay stuck and the provider gets no rest.' }, { v: 'std', l: 'On: opens at 50% failures of at least 20 calls', hint: 'A sensible setting. During the outage it opens, calls fail in microseconds and the provider only gets test calls. Cost: while open, even calls that would have worked are refused.' }, { v: 'twitchy', l: 'On: opens at 20% failures of at least 5 calls', hint: 'Too sensitive. It protects in the outage, but one slow call in five opens it on a healthy day. Cost: false alarms and a breaker that keeps opening and closing.' }] },
      { id: 'bh', label: 'Who shares the workers (thread isolation)', hint: 'Whether calls to all dependencies draw from one pool of threads or each dependency has its own.', type: 'seg', value: 'shared', options: [
        { v: 'shared', l: 'One shared pool', hint: 'All 200 threads serve every kind of call. Simple, nothing wasted. Cost: when payments hang, they can occupy all 200, and unrelated pages fail too.' }, { v: 'per', l: 'Bulkhead per dependency', hint: 'Payments may use at most 20 threads, recommendations 10. A stuck dependency can only fill its own pool. Cost: limits to choose, and calls are rejected when a pool is full.' }] },
      { id: 't', label: 'Timeout per attempt', hint: 'How long one call may wait before it counts as failed. A healthy payment call here takes up to about 450 ms. Set it too long and threads stay stuck; set it below 450 ms and healthy calls are cut off.', type: 'range', min: 100, max: 10000, step: 100, value: 3000, kind: 'ms' },
      { id: 'fb', label: 'What the user gets when payment fails (fallback)', hint: 'The planned second-best answer. It decides what an outage looks like from outside.', type: 'seg', value: 'none', options: [
        { v: 'none', l: 'None (error 500)', hint: 'The user gets a raw server error. Nothing to build. Cost: the order is lost and the user does not know what to do.' }, { v: 'msg', l: 'Friendly "try later"', hint: 'A clear message that payments are having trouble. Cheap and honest. Cost: the order is still lost unless the user comes back.' }, { v: 'queue', l: 'Accept order, charge later', hint: 'The order is stored and the charge is put on a queue for when the provider is back. Most orders survive. Cost: a queue to run, and a few charges will fail later and need follow-up.' }] }
    ],
    evaluate(s) {
      // Model constants: F = share of calls that fail, L = levels that retry, RPS (requests per second) = payment calls per second,
      // POOL (threads in the shared pool), HEAD (headroom: how many times normal load the dependency can take), healthy p99.9 in ms.
      const F = 0.7, L = 3, RPS = 50, POOL = 200, HEAD = 2, HEALTHY_P999 = 450;
      const breaker = s.cb !== 'off';
      const n = s.retry === 'none' ? 1 : 3;
      // expected calls on the failing dependency per user request (independent failures, L retrying layers)
      let mult = 1;
      if (s.retry === 'budget') mult = Math.pow(1.1, L);
      else if (n > 1) { let f = F; for (let k = 0; k < L; k++) { mult *= (1 - Math.pow(f, n)) / (1 - f); f = Math.pow(f, n); } }
      const effMult = breaker ? 0.08 : mult;                          // open breaker: only half-open probes reach the dependency
      const metastable = !breaker && mult > HEAD;                     // retries keep the dependency above its headroom
      const backoffMs = s.retry === 'backoff' || s.retry === 'budget' ? 300 : 0;
      // threads held by calls waiting on payments
      const held = RPS * effMult * s.t / 1000;
      const poolCap = s.bh === 'per' ? 20 : POOL;
      const saturated = held >= poolCap * 0.9;
      const falseTimeouts = s.t < 300 ? 0.15 : s.t < HEALTHY_P999 ? 0.01 : 0.001;
      // success of checkout requests during the outage
      let ok = s.retry === 'none' ? 1 - F : s.retry === 'budget' ? (1 - F) + 0.1 * (1 - F) : 1 - Math.pow(F, n);
      if (metastable) ok = 0.05;
      if (breaker) ok = 0.04;                                         // most calls are rejected while open
      if (saturated && s.bh === 'shared') ok *= 0.5;
      ok *= 1 - falseTimeouts;
      const served = s.fb === 'queue' ? ok + (1 - ok) * 0.95 * (saturated && s.bh === 'shared' ? 0.4 : 1) : ok;   // queued orders are charged after recovery; a saturated pool cannot even run the fallback
      // latency
      let p99 = breaker ? (s.fb === 'queue' ? 40 : 10) : (s.retry === 'budget' ? 2 * s.t + backoffMs : n * s.t + backoffMs);
      if (saturated && !breaker) p99 += 2000;                         // queueing for a thread
      // recovery after the dependency is fixed
      const rec = metastable ? (s.retry === 'immediate' ? 'stuck until load is cut by hand' : 'slow: synchronized waves keep it busy') : s.cb === 'twitchy' ? '≈ 10–15 s, then flaps on noise' : breaker ? '≈ open wait + probes (≈ 10–15 s)' : 'seconds';
      const recS = metastable ? (s.retry === 'immediate' ? 0.05 : 0.2) : s.cb === 'twitchy' ? 0.55 : breaker ? 0.85 : 0.9;
      const blast = saturated && s.bh === 'shared' ? 'whole service (browse fails too)' : saturated ? 'payments only (bulkhead full)' : 'payments only';
      const blastS = saturated && s.bh === 'shared' ? 0.1 : s.bh === 'per' ? 0.9 : 0.6;
      const ux = s.fb === 'queue' ? 'order placed, payment confirming' : s.fb === 'msg' ? 'clear message, user retries later' : p99 > 5000 ? 'long spinner, then 500' : 'error page';
      const uxS = (s.fb === 'queue' ? 0.9 : s.fb === 'msg' ? 0.55 : 0.15) * (p99 > 5000 ? 0.7 : 1);
      const metrics = [
        { k: 'Checkout success (outage)', v: Math.round(served * 100) + '%', s: served, hint: s.fb === 'queue' ? 'incl. charged later' : 'answered with a result' },
        { k: 'p99 latency (outage)', v: SD.fmt.dur(p99), s: p99 <= 1000 ? 0.9 : p99 <= 3000 ? 0.6 : p99 <= 8000 ? 0.3 : 0.08 },
        { k: 'Load on failing dependency', v: breaker ? '≈ probes only' : mult.toFixed(1) + '× (worst ' + (s.retry === 'budget' ? mult.toFixed(1) : Math.pow(n, L)) + '×)', s: breaker ? 0.95 : mult <= 1.4 ? 0.8 : mult <= HEAD ? 0.5 : 0.1, hint: s.retry === 'immediate' ? 'synchronized bursts' : s.retry === 'backoff' ? 'waves' : '' },
        { k: 'Recovery after fix', v: rec, s: recS },
        { k: 'Blast radius', v: blast, s: blastS, hint: Math.round(held) + ' threads waiting' },
        { k: 'User experience', v: ux, s: uxS }
      ];
      const notes = [];
      if (s.retry === 'immediate') notes.push('3 attempts at each of 3 levels is up to <b>27 calls</b> per click, all in the same instant. The AWS Builders\' Library gives the version with 5 levels: <b>243×</b>.');
      if (s.retry === 'backoff') notes.push('Growing pauses without randomness (backoff without jitter) space the retries out but keep them <b>in step</b>: clients that failed together retry together. The widget below shows the spikes.');
      if (s.retry === 'budget') notes.push('Full jitter spreads the retries over the whole pause, and the budget switches retries off once they exceed 10% of calls. That gives up a little success in return for a dependency that can recover.');
      if (s.cb === 'twitchy') notes.push('A limit of 20% of 5 calls opens on <b>normal noise</b> (one slow call in five). Expect it to open on healthy days. The Resilience4j defaults are a 50% limit over 100 calls.');
      if (breaker && s.fb === 'none') notes.push('A breaker protects the dependency and your threads, <b>not your success rate</b>: with no fallback, users simply get a faster error.');
      if (s.t >= 5000) notes.push('A timeout of ' + SD.fmt.dur(s.t) + ' keeps ' + Math.round(RPS * (breaker ? 0.08 : mult) * s.t / 1000) + ' threads waiting on a dead dependency. Set a timeout from how long the slowest healthy calls take (the healthy p99.9: the time 99.9% of calls beat), not from "what feels safe".');
      if (s.t < HEALTHY_P999) notes.push('The timeout is shorter than the slowest healthy calls (p99.9, about 450 ms here), so <b>' + (falseTimeouts * 100) + '% of calls time out on a good day</b>, and those timeouts become retries.');
      if (s.bh === 'per' && !breaker) notes.push('The bulkhead limits payments to 20 calls at a time, so browsing and inventory keep their threads even though payments are stuck.');
      let verdict;
      if (metastable && s.bh === 'shared') verdict = '❌ <b>Bad for any production service: the failure spreads and does not end by itself.</b> Retries multiply the load on the sick provider, and the shared pool lets it take the whole service down. <b>To fix it:</b> switch on the circuit breaker, or change retries to "growing random pauses + 10% budget", and give payments their own pool.';
      else if (metastable) verdict = '⚠ <b>Contained, but stuck.</b> The bulkhead keeps the rest of the service alive, which is good. But the retries keep the provider overloaded even after its fault is repaired, so payments stay down. <b>To fix it:</b> switch on the circuit breaker, or use the retry option with a budget.';
      else if (breaker && s.retry === 'budget' && s.bh === 'per' && s.fb === 'queue' && s.t <= 2000 && s.t >= HEALTHY_P999) verdict = '✅ <b>Good for a checkout or any flow where money depends on an outside service.</b> One careful retry policy, a breaker, a bulkhead, a tight timeout and a real fallback: users barely notice the outage. The cost: a queue to run and several settings to keep tuned.';
      else if (breaker && s.fb === 'queue') verdict = '👍 <b>Good for users: orders keep flowing.</b> The breaker takes the load off the provider and the fallback saves the orders. Some risk is left. <b>To improve it:</b> ' + [s.bh !== 'per' ? 'use a bulkhead per dependency' : '', s.retry !== 'budget' ? 'use the retry option with a budget' : '', (s.t > 2000 || s.t < HEALTHY_P999) ? 'set the timeout between 0.5 and 2 s' : ''].filter(Boolean).join(', ') + '.';
      else if (breaker) verdict = '👍 <b>Good for the system, still bad for the user.</b> The provider is protected and threads are freed, but almost every checkout ends in an error, only faster. <b>To fix it:</b> set the fallback to "accept order, charge later".';
      else if (saturated) verdict = '⚠ <b>Bad: the threads are used up.</b> Calls wait so long on the failing provider that the pool is full. <b>To fix it:</b> shorten the timeout, switch on the circuit breaker, or give payments their own pool (bulkhead).';
      else verdict = '⚠ <b>Survives, but wastes the outage.</b> Nothing collapses, yet every user still waits on a provider that is known to be failing. Acceptable for a low-traffic internal tool. <b>To fix it:</b> a circuit breaker plus a fallback turns the waiting into a fast, useful answer.';
      const flow = ['users>gw', 'gw>svc', 'svc>bh', 'bh>cb'].concat(breaker ? (s.fb === 'queue' ? ['svc>q'] : []) : ['cb>pay']);
      return {
        metrics, verdict, notes, flow,
        labels: {
          cb: breaker ? { label: 'Circuit breaker', sub: s.cb === 'std' ? 'OPEN · 50% / 20 calls' : 'OPEN · 20% / 5 calls' } : { label: 'No breaker', sub: 'calls pass through' },
          bh: s.bh === 'per' ? { label: 'Bulkheads', sub: 'pay 20 · reco 10' } : { label: 'Shared pool', sub: '200 threads for all' },
          svc: { label: 'Checkout service', sub: { none: 'no retries', immediate: 'retry ×3 at once', backoff: 'retry ×3 with pauses', budget: 'random pauses + budget' }[s.retry] }
        },
        hide: s.fb === 'queue' ? [] : ['q'],
        err: (metastable ? ['pay'] : []).concat(saturated && s.bh === 'shared' ? ['svc', 'inv', 'reco'] : []),
        warn: breaker ? ['cb'] : saturated ? ['bh'] : [],
        ok: s.fb === 'queue' ? ['q'] : [],
        badges: { pay: [breaker ? 'probes' : mult.toFixed(1) + '× load', metastable ? 'err' : 'info'], bh: [Math.round(Math.min(held, poolCap)) + '/' + poolCap, saturated ? 'err' : 'info'] }
      };
    }
  },

  widget: {
    title: 'Breaker state machine and a retry storm, simulated',
    caption: 'Two experiments run side by side when you press <b>Run outage</b>. A service you depend on (the dependency) is down for a few seconds.<br><br><b>Left: a circuit breaker.</b> A steady stream of calls goes to the dependency. The breaker watches the last 20 calls. When at least 10 have been made and 50% or more failed, it goes <b>OPEN</b>: calls are refused at once. After 2 s it goes <b>HALF-OPEN</b> and lets 4 test calls through. If they succeed it goes back to <b>CLOSED</b> (normal). Green squares are calls that worked, red squares are calls that failed.<br><br><b>Right: a retry storm.</b> 200 clients fail at the same instant and retry. The top chart uses growing pauses only: <code>sleep = min(cap, base·2^attempt)</code>. The bottom chart adds <b>full jitter</b>, a random pause: <code>sleep = random(0, min(cap, base·2^attempt))</code>. The dashed line is how many calls the dependency can serve.<br><br><b>Try this order.</b> 1) Run with the breaker on and read "refused at once" and "time stuck waiting". 2) Turn the breaker off and run again: every call waits for the timeout, which is the problem a breaker solves. 3) Compare the two charts: without jitter the retries arrive as tall spikes above the dashed line (bad), with jitter they are spread out (good). 4) Make the outage longer and see how many clients give up. The log states after each run which result is right and which is the problem.'
  },

  realWorld: {
    intro: 'The patterns were named in a book, popularised by Netflix, and refined by Amazon and Google writing about their own outages. Every card links to its source.',
    timeline: [
      { when: '2007 · 2018', who: 'Michael Nygard', title: 'Release It! names the stability patterns', text: 'Nygard\'s book describes <b>Timeouts, Circuit Breaker and Bulkheads</b> as stability patterns, next to anti-patterns such as cascading failures and integration points. The second edition (Pragmatic Bookshelf, 2018) adds cloud-native and chaos-engineering material.', src: 12 },
      { when: '2012', who: 'Netflix', title: 'Hystrix open-sourced', text: 'Hystrix grew out of resilience work the Netflix API team began in 2011: thread-pool or semaphore isolation per dependency, circuit breakers and fallbacks, plus a live dashboard. Netflix reported running <b>tens of billions of thread-isolated and hundreds of billions of semaphore-isolated calls a day</b> through it.', src: 4 },
      { when: '2014', who: 'Martin Fowler', title: 'CircuitBreaker bliki entry', text: 'Fowler\'s short write-up of the pattern (closed, open and half-open, with a reset timeout) became the standard reference people link to in design docs.', src: 11 },
      { when: '2015', who: 'AWS · Marc Brooker', title: 'Exponential Backoff and Jitter', text: 'A simulation of clients contending for one resource compares <b>no jitter, full jitter, equal jitter and decorrelated jitter</b>. Plain exponential backoff did worst, because clients stay clustered. The post was updated in 2023, noting that the approach still underpins how Amazon builds remote client libraries.', src: 0 },
      { when: '2016', who: 'Google SRE book', title: 'Cascading failures and retry budgets', text: 'Chapter 22 says the most common cause of cascading failure is <b>overload</b> and warns that retries amplify it. Chapter 21 combines a per-request cap of <b>3 attempts</b> with a <b>per-client retry budget of 10%</b>, which cuts traffic growth in their example from about 3× to about <b>1.1×</b>.', src: 8 },
      { when: '2018', who: 'Netflix', title: 'Hystrix enters maintenance mode', text: 'The README says Hystrix is no longer in active development and that version <b>1.5.18</b> is stable enough for Netflix\'s existing apps. For new projects Netflix pointed to actively maintained libraries such as <b>Resilience4j</b>.', src: 5 },
      { when: '2019', who: 'AWS Builders’ Library', title: 'Timeouts, retries, shedding, backlogs', text: 'A five-deep call stack with 3 tries per layer makes a struggling database see <b>243×</b> its load. Amazon\'s guidance: retry at <b>a single point</b> in the stack, cap retries with a token bucket, and use jitter. Companion articles cover <b>load shedding</b> and <b>queue backlogs</b> that make recovery slow.', src: 1 },
      { when: '2021', who: 'Bronson et al., HotOS', title: 'Metastable failures', text: 'Bronson, Aghayev, Charapko and Zhu describe failures where a trigger pushes a system into a bad state that a <b>sustaining effect</b>, often retries, keeps going after the trigger is gone. A 2022 OSDI follow-up studied <b>22 such incidents from 11 organizations</b>.', src: 9 },
      { when: '2026', who: 'AWS SDKs', title: 'Retry quota on by default', text: 'AWS moved most SDKs and the CLI to standard retry mode with a <b>retry quota</b> (a token bucket that retries spend and successes refill) by default on 10 November 2026; its table listed Java 2.x as "to be announced", so check your version. A retry after a transient error now costs <b>14 tokens</b> (up from 5), and one after throttling costs 5.', src: 13 }
    ],
    lessons: [
      'Retries are a <b>load multiplier</b>: allow them at one layer, with a budget, and with jitter.',
      'A timeout without a <b>propagated deadline</b> still leaves inner layers doing work nobody is waiting for.',
      'A circuit breaker protects the dependency and your threads; only a <b>fallback</b> protects the user.',
      'Watch for <b>metastable</b> states: if the system does not recover when the trigger is gone, cut load first and debug second.'
    ],
    sources: [
      { title: 'Exponential Backoff And Jitter', url: 'https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/', pub: 'AWS Architecture Blog, Marc Brooker, 2015 (updated 2023)' },
      { title: 'Timeouts, retries, and backoff with jitter', url: 'https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/', pub: 'Amazon Builders’ Library, Marc Brooker' },
      { title: 'Using load shedding to avoid overload', url: 'https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/', pub: 'Amazon Builders’ Library, David Yanacek' },
      { title: 'Avoiding insurmountable queue backlogs', url: 'https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/', pub: 'Amazon Builders’ Library, David Yanacek' },
      { title: 'Netflix Releases Hystrix, A Service For Making Apps In The Cloud More Resilient', url: 'https://techcrunch.com/2012/11/26/netflix-releases-hystrix-a-service-for-making-apps-in-the-cloud-more-resilient/', pub: 'TechCrunch, Nov 2012 (quotes the Netflix Tech Blog)' },
      { title: 'Netflix/Hystrix (README: maintenance mode)', url: 'https://github.com/Netflix/Hystrix', pub: 'GitHub, Netflix' },
      { title: 'Resilience4j CircuitBreaker documentation', url: 'https://resilience4j.readme.io/docs/circuitbreaker', pub: 'Resilience4j' },
      { title: 'Chapter 22: Addressing Cascading Failures', url: 'https://sre.google/sre-book/addressing-cascading-failures/', pub: 'Site Reliability Engineering, Google, 2016' },
      { title: 'Chapter 21: Handling Overload', url: 'https://sre.google/sre-book/handling-overload/', pub: 'Site Reliability Engineering, Google, 2016' },
      { title: 'Metastable Failures in Distributed Systems', url: 'https://doi.org/10.1145/3458336.3465286', pub: 'Bronson, Aghayev, Charapko, Zhu, HotOS 2021' },
      { title: 'Metastable Failures in the Wild', url: 'https://www.usenix.org/conference/osdi22/presentation/huang-lexiang', pub: 'Huang et al., OSDI 2022' },
      { title: 'CircuitBreaker', url: 'https://www.martinfowler.com/bliki/CircuitBreaker.html', pub: 'Martin Fowler, 2014' },
      { title: 'Release It!, 2nd Edition', url: 'https://www.oreilly.com/library/view/release-it-2nd/9781680504552/', pub: 'Michael T. Nygard, Pragmatic Bookshelf, 2018' },
      { title: 'Announcing updated retry behavior for AWS SDKs and tools', url: 'https://aws.amazon.com/blogs/developer/announcing-updated-retry-behavior-for-aws-sdks-and-tools/', pub: 'AWS Developer Tools Blog, 2026' },
      { title: 'Metastability and Distributed Systems', url: 'https://brooker.co.za/blog/2021/05/24/metastable/', pub: 'Marc Brooker\'s blog, 2021' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Where to retry', '<b>One layer</b>: the one closest to the user that knows the operation is safe to repeat (idempotent).', '<b>Every layer</b>: each hop hides its own short failures.', 'Almost always one layer. Inner layers fail fast and pass the error up.'],
      ['Backoff', '<b>Full jitter</b>: <code>rand(0, min(cap, b·2^n))</code>. The least total work.', '<b>Decorrelated or equal jitter</b>: never retries almost at once.', 'Full jitter by default. Equal jitter if a first retry with almost no wait is a problem.'],
      ['Retry limit', '<b>Maximum attempts per request</b>: simple, decided locally.', '<b>Retry budget</b> (often a token bucket): limits load across all servers.', 'Both: 2–3 attempts per request, plus a budget of about 10% per client.'],
      ['Bulkhead type', '<b>Semaphore</b> (a counter of free permits): cheap, runs on the caller\'s thread', '<b>Thread pool</b>: can abandon a hung call and enforce a timeout', 'Semaphore for non-blocking code or Java virtual threads. Thread pool for blocking libraries you cannot give a timeout.'],
      ['Breaker window', '<b>Count-based</b>: the last N calls.', '<b>Time-based</b>: the calls of the last N seconds.', 'Time-based for bursty or low traffic. Count-based when traffic is steady and high.'],
      ['On overload', '<b>Shed</b>: refuse early with 503 + Retry-After.', '<b>Queue</b>: keep the work and serve it later.', 'Shed when a person is waiting (their deadline passes anyway). Queue background work, with a limit on how long the queue may grow.']
    ]
  },
  failures: [
    { f: 'Retry storm: retries multiply the load', detect: 'Queries per second (QPS) on the dependency are far above the users\' QPS. Retry metrics per layer rise. Traffic arrives in bursts at fixed intervals.', fix: 'Retry at one layer only. Add full jitter and a retry budget. Honour Retry-After.' },
    { f: 'Metastable failure: the system does not recover', detect: 'The trigger is gone (the deploy was rolled back, the dependency is healthy), but errors stay high.', fix: 'Cut the load: shed traffic, switch off retries, open the breakers. Let queues drain, then let traffic back in slowly.' },
    { f: 'One slow dependency uses up the whole thread pool', detect: 'Busy threads at the maximum, requests waiting longer for a thread, and unrelated endpoints slowing down.', fix: 'A bulkhead per dependency, shorter timeouts, and a breaker that also counts slow calls.' },
    { f: 'Timeouts that do not fit inside each other (orphaned work)', detect: 'Inner services still work on requests whose caller has already given up.', fix: 'Pass the deadline down. Each hop uses min(own timeout, time left) and drops work whose time is up.' },
    { f: 'A retry repeats a side effect', detect: 'Double charges or double orders from the same client request.', fix: 'Idempotency keys stored with a unique constraint. Retry only operations that are safe to repeat.' },
    { f: 'Breaker keeps opening and closing, or opens for no reason', detect: 'Many OPEN↔HALF-OPEN switches. It opens when traffic is low.', fix: 'Raise the minimum number of calls. Use a time-based window. Use a separate breaker per shard or host.' },
    { f: 'The fallback fails too', detect: 'The fallback\'s error rate rises together with the main path\'s. The fallback has never actually been used.', fix: 'A fallback must not call the failing dependency. Test fallbacks by breaking things on purpose (fault injection) and in practice drills (game days).' }
  ],

  interview: [
    { q: 'Why are retries dangerous? Show me the math.', a: '<p>Each retrying layer multiplies the attempts below it. With <code>a</code> attempts per layer and depth <code>d</code>, a fully failing dependency sees <b>a<sup>d</sup></b> calls per user request: 3 attempts at 5 layers is <b>243×</b> (the example in the Builders\' Library of Amazon Web Services (AWS)).</p><p>That extra load arrives exactly when the dependency is weakest, so retries can turn a short failure into an outage. The rules: retry at one layer, cap the attempts, use a retry budget, and add jitter (a random pause).</p>', fu: 'What if the failures are independent, like 1% packet loss? (Then a retry is cheap and very effective: success goes from 99% to 99.99%.)', lvl: 'core' },
    { q: 'Explain exponential backoff with jitter. Which jitter would you use?', a: '<p><b>Exponential backoff</b> waits <code>min(cap, base·2^attempt)</code>: twice as long before each try, up to a maximum. On its own, clients that failed together retry together, so you get synchronized spikes. <b>Jitter</b> makes the wait random.</p><ul><li><b>Full jitter</b>: <code>random(0, min(cap, base·2^attempt))</code></li><li><b>Equal jitter</b>: half fixed, half random</li><li><b>Decorrelated</b>: <code>min(cap, random(base, prev·3))</code></li></ul><p>Marc Brooker\'s 2015 simulation for Amazon Web Services (AWS) found plain backoff worst, with full and decorrelated jitter close to each other. I default to <b>full jitter</b>.</p>', lvl: 'core' },
    { q: 'Walk me through a circuit breaker\'s states.', a: '<ul><li><b>CLOSED</b>: calls pass through. Their results go into a sliding window (the last N calls, or the last N seconds).</li><li>Once the window has at least <i>minimum calls</i> and the <b>failure rate</b> or <b>slow-call rate</b> passes the threshold → <b>OPEN</b>.</li><li><b>OPEN</b>: calls fail immediately (Resilience4j throws <code>CallNotPermittedException</code>) for the wait duration.</li><li><b>HALF-OPEN</b>: a few probe calls are allowed. If they succeed → CLOSED; if they fail → OPEN again.</li></ul><p>Resilience4j defaults: 50% failure threshold, window of 100 calls, minimum 100 calls, 60 s open, 10 calls in half-open.</p>', lvl: 'core' },
    { q: 'How do you choose a timeout value?', a: '<p>From <b>data</b>, not instinct. Start from the dependency\'s healthy latency at a high percentile, such as the 99.9th percentile (p99.9: the time 99.9% of calls beat), plus some margin, so a good day does not produce timeouts. Amazon Web Services (AWS) describes choosing an acceptable rate of false timeouts and reading the matching percentile.</p><p>Then make it fit the <b>caller\'s deadline</b>: the per-attempt timeout times attempts, plus backoff, must fit inside the time the user will wait. Propagate the remaining deadline so inner hops use <code>min(own, remaining)</code>.</p>', lvl: 'core' },
    { q: 'What is a retry budget and why is it better than "max 3 retries"?', a: '<p>A cap per request limits one request. It does nothing when <b>every</b> request is failing, so the load still triples. A <b>budget</b> limits retries to a share of traffic, for example retries ≤ 10% of requests. It is usually built as a token bucket: each success adds a fraction of a token, and each retry spends one.</p><p>When the dependency is healthy, nearly every retry is allowed. When it is down, the bucket empties and retries stop. Google\'s site reliability engineering (SRE) book reports the growth falling from about 3× to about 1.1×. The software development kits (SDKs) of Amazon Web Services (AWS) use the same idea, called a "retry quota".</p>', lvl: 'deep' },
    { q: 'Thread-pool bulkhead vs semaphore bulkhead?', a: '<p><b>Semaphore</b>: a counter of calls in progress. The call runs on the caller\'s own thread. Cheap, but it cannot interrupt a call that hangs inside a library with no timeout of its own.</p><p><b>Thread pool</b>: a fixed pool and queue per dependency. The caller can stop waiting and move on. It costs extra threads and switches between them. Hystrix used thread isolation by default. With Java virtual threads and non-blocking clients, semaphores plus proper client timeouts are usually enough.</p>', lvl: 'deep' },
    { q: 'How do you make retries of a payment safe?', a: '<p>Use an <b>idempotency key</b>: the client generates a universally unique identifier (UUID) for each charge and sends it on every attempt. The server inserts it with a unique constraint before doing any work. A duplicate gets the stored result back. A different request body with the same key is rejected.</p><p>Also, retry only errors where the outcome is known to be "not done", or operations that are safe to repeat. A timeout on a charge leaves the outcome unknown, so it needs the key, or a status check, before any retry.</p>', lvl: 'core' },
    { q: 'What is a metastable failure? Give an example.', a: '<p>Bronson and colleagues (HotOS 2021) describe it: a system in a <b>vulnerable</b> state is pushed by a <b>trigger</b> (a load spike, a slow deploy, a cache flush) into a bad state that a <b>sustaining effect</b> keeps going after the trigger is gone.</p><p>Example: a database slows briefly, clients time out and retry, the retries keep it overloaded, more timeouts follow. Fixing the trigger does nothing; you must <b>remove the sustaining load</b> (shed, disable retries, warm caches before admitting traffic).</p>', lvl: 'deep' },
    { q: 'Load shedding vs rate limiting vs backpressure?', a: '<ul><li><b>Rate limiting</b>: a fairness or contract limit per client, enforced even when the server has spare capacity (see the <a href="../../system-design/systems/rate-limiter.html">rate limiter</a> page).</li><li><b>Load shedding</b>: the server rejects work because <i>it</i> is overloaded, cheapest and lowest-priority first, so accepted work still meets its deadline.</li><li><b>Backpressure</b>: the receiver tells the sender to slow down (queues with a size limit, flow control, 429/503 + Retry-After).</li></ul>', lvl: 'core' },
    { q: 'Design: checkout calls payment, inventory, fraud and recommendations. What policies do you set?', a: '<p>First I classify dependencies: <b>inventory and payment are critical</b>, <b>fraud is degradable</b> (fall back to rules plus manual review for small amounts), and <b>recommendations are optional</b>.</p><ul><li>One deadline from the gateway, e.g. 2 s.</li><li>Checkout is the only layer that retries; payments use an idempotency key.</li><li>A bulkhead per dependency, with a breaker on each.</li><li>Fallbacks: payment → accept and charge later; recommendations → cached list.</li><li>Shed browse traffic before checkout traffic.</li></ul><p>I write this as a policy table and generate config from it.</p>', lvl: 'deep' },
    { q: 'Should resilience live in a library (Resilience4j) or in the service mesh?', a: '<p><b>Service mesh</b> (Envoy, Istio, Linkerd): the same timeouts, retries, retry budgets and outlier detection (removing a misbehaving server from rotation) for every language, changeable without a deploy. But it sees only HTTP status codes. It does not know which operations are safe to repeat or what the fallback is.</p><p><b>Library</b>: knows the business semantics, so it can do fallbacks, idempotency and per-operation breakers.</p><p>In practice: the mesh does timeouts and outlier removal, with <b>retries off or budgeted</b>, and the app owns retries and fallbacks, so you never retry in both.</p>', lvl: 'deep' },
    { q: 'Your team wants "retry 3 times everywhere" as a standard. How do you convince them otherwise?', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: a platform guild proposed a shared HTTP client with 3 retries by default. <b>Task</b>: keep the reliability gain without building in a retry storm.</p><p><b>Action</b>: I put the multiplication on one slide (3 tries × 4 hops = 81 calls when the bottom fails), replayed a past incident in a load test with and without layered retries, and proposed a default of <b>0 retries in shared clients</b>, with retries opt-in at the edge service, full jitter and a 10% budget.</p><p><b>Result</b>: the default shipped, and in the next dependency outage the failing service saw roughly 1.1× load instead of a spike, and recovered on its own.</p>', lvl: 'core' }
  ],

  code: [
    {
      title: 'Spring Boot 3: Resilience4j annotations + RestClient timeouts', lang: 'java',
      code: `// io.github.resilience4j:resilience4j-spring-boot3:2.3.0 + spring-boot-starter-aop
@Service
public class PaymentClient {
  private final RestClient rest;

  public PaymentClient(RestClient.Builder builder) {
    var http = HttpClient.newBuilder().connectTimeout(Duration.ofMillis(300)).build();
    var factory = new JdkClientHttpRequestFactory(http);
    factory.setReadTimeout(Duration.ofMillis(800));       // per-attempt timeout
    this.rest = builder.baseUrl("https://psp.example.com").requestFactory(factory).build();
  }

  // Default aspect order: Retry( CircuitBreaker( Bulkhead( call ) ) )
  @Retry(name = "payments", fallbackMethod = "payLater")  // outermost: fallback after retries
  @CircuitBreaker(name = "payments")
  @Bulkhead(name = "payments")                            // semaphore type by default
  public ChargeResult charge(ChargeRequest req, UUID idemKey) {
    return rest.post().uri("/v1/charges")
        .header("Idempotency-Key", idemKey.toString())    // same key on every retry
        .body(req)
        .retrieve()
        .body(ChargeResult.class);
  }

  // Same parameters + the exception. Runs on failure, breaker OPEN or bulkhead full.
  private ChargeResult payLater(ChargeRequest req, UUID idemKey, Throwable t) {
    deferredCharges.enqueue(req, idemKey);                // drained when the PSP is healthy
    return ChargeResult.pending(idemKey);
  }
}`,
      note: 'Put the fallback on the <b>outermost</b> aspect (Retry). On <code>@CircuitBreaker</code> it would turn every failed attempt into a success, so Retry would never retry. Configure <code>ignore-exceptions</code> so <code>CallNotPermittedException</code> and <code>BulkheadFullException</code> go straight to the fallback instead of being retried.'
    },
    {
      title: 'application.yml (resilience4j-spring-boot3)', lang: 'yaml',
      code: `resilience4j:
  circuitbreaker:
    instances:
      payments:
        sliding-window-type: COUNT_BASED
        sliding-window-size: 50
        minimum-number-of-calls: 20
        failure-rate-threshold: 50          # percent
        slow-call-duration-threshold: 700ms
        slow-call-rate-threshold: 80        # percent of calls slower than above
        wait-duration-in-open-state: 10s
        permitted-number-of-calls-in-half-open-state: 5
        automatic-transition-from-open-to-half-open-enabled: true
        record-exceptions:
          - java.io.IOException
          - org.springframework.web.client.ResourceAccessException
          - org.springframework.web.client.HttpServerErrorException
  retry:
    instances:
      payments:
        max-attempts: 3                     # includes the first call
        wait-duration: 100ms
        enable-exponential-backoff: true
        exponential-backoff-multiplier: 2
        exponential-max-wait-duration: 2s
        enable-randomized-wait: true        # jitter around each interval
        randomized-wait-factor: 0.5
        retry-exceptions:
          - org.springframework.web.client.ResourceAccessException
        ignore-exceptions:
          - io.github.resilience4j.circuitbreaker.CallNotPermittedException
          - io.github.resilience4j.bulkhead.BulkheadFullException
  bulkhead:
    instances:
      payments:
        max-concurrent-calls: 20
        max-wait-duration: 0                # reject at once when full`,
      note: 'Resilience4j\'s randomized wait is <code>interval ± factor·interval</code> (factor 0.5 gives 50–150%), which is close to <b>equal jitter</b>, not full jitter. It has no fleet-wide retry budget, so keep max-attempts low and retry at only one layer.'
    },
    {
      title: 'Python: full-jitter backoff with a token-bucket retry budget', lang: 'python',
      code: `import random, threading, time

class RetryBudget:
    """Retries may use at most ~ratio of successful traffic (plus a small floor)."""
    def __init__(self, ratio=0.1, max_tokens=10.0):
        self.ratio, self.max = ratio, max_tokens
        self.tokens, self.lock = max_tokens, threading.Lock()

    def on_success(self):
        with self.lock:
            self.tokens = min(self.max, self.tokens + self.ratio)

    def try_spend(self) -> bool:
        with self.lock:
            if self.tokens >= 1:
                self.tokens -= 1
                return True
            return False

def call_with_retry(fn, budget, attempts=3, base=0.1, cap=2.0, deadline=None):
    for attempt in range(attempts):
        try:
            result = fn()
            budget.on_success()
            return result
        except TransientError:                     # timeouts, 503, connection reset
            if attempt == attempts - 1 or not budget.try_spend():
                raise                              # budget empty: fail fast
            sleep = random.uniform(0, min(cap, base * 2 ** attempt))   # full jitter
            if deadline and time.monotonic() + sleep >= deadline:
                raise                              # would miss the caller's deadline
            time.sleep(sleep)`,
      note: 'Each success earns 0.1 token and each retry costs 1, so in steady state retries stay below about 10% of successful calls. Share one <code>RetryBudget</code> per dependency per process. <code>TransientError</code> is your own exception class for retryable failures.'
    }
  ],

  related: ['chaos-engineering', 'service-mesh', 'reliability-math', 'slo-error-budgets', 'sd:rate-limiter', 'sd:api-gateway', 'sd:payment-gateway']
});
})();
