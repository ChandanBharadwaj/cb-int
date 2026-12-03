(function () {
/* calculator model: sidecar fleet vs ambient (per-node ztunnel) */
const ZT_MEM = 40, ZT_CPU = 60, WP_SHARE = 0.25;           // MiB, millicores per node; share of traffic needing a waypoint (estimates)
const PRICE_GIB = 3.5, PRICE_CORE = 25;                    // USD per month, list-price-ish estimate
function calc(v) {
  const memGiB = v.pods * v.mem / 1024, cores = v.pods * v.cpu / 1000;
  const p50 = v.hops * 2 * v.lat;                          // two proxy passes per hop (client side + server side)
  const ambMem = v.nodes * ZT_MEM / 1024 + memGiB * WP_SHARE * 0.1;
  const ambCores = v.nodes * ZT_CPU / 1000 + cores * WP_SHARE * 0.3;
  const cost = memGiB * PRICE_GIB + cores * PRICE_CORE, ambCost = ambMem * PRICE_GIB + ambCores * PRICE_CORE;
  return { memGiB, cores, p50, p99: p50 * 3, ambMem, ambCores, cost, ambCost, ambP50: v.hops * 2 * v.lat * 0.4 };
}

SD.register({
  slug: 'service-mesh',
  domain: 6,
  title: 'Service Mesh',
  examples: 'Istio, Linkerd, ambient mesh',
  tagline: 'A layer of small network helpers (proxies) that gives every call between your services <b>encryption, a verified caller identity, retries, traffic splitting and the same metrics</b> without changing application code. The price is <b>a proxy on every hop</b>.',
  tldr: {
    problem: 'Fifty services written in five languages each need the same things on every call to another service: encryption on the wire, proof of who is calling, timeouts, retries, a way to send a small share of traffic to a new version, and metrics. If every team writes that into its own code, the copies drift apart, and one security fix means redeploying every service.',
    idea: 'Take that work out of the services and give it to <b>proxies</b>: small programs that sit next to each service and carry its network traffic. All the proxies together are the <b>data plane</b>. They can be one proxy per Pod (a <b>sidecar</b>, usually Envoy or the Linkerd micro-proxy), or one shared proxy per machine (Istio calls it <b>ztunnel</b>) plus optional extra proxies called <b>waypoints</b>. A central service, the <b>control plane</b> (in Istio it is called istiod), gives the proxies their certificates and rules. The rules are written as configuration files (YAML), not as code.',
    insight: 'A mesh moves network behaviour from <i>libraries you compile into each service</i> to <i>infrastructure that a platform team runs</i>. You get the same encryption (mutual Transport Layer Security, written mTLS) and traffic control everywhere. You pay with extra delay on every hop, extra memory on every Pod (with sidecars) and a new system that every call depends on (a tier-0 system) and that must be upgraded with care. In an interview, explain <b>when a mesh is worth its cost</b>. Do not just describe how Istio works.',
    numbers: [
      { v: '0.20 vCPU · 60 MB', l: 'what one Istio sidecar used at 1,000 requests per second (req/s) with 1 KB payloads; a vCPU is one virtual CPU core (Istio 1.24 performance docs)' },
      { v: '> 90%', l: 'memory and CPU cut by ambient mode vs sidecars "in many cases" (Istio maintainers, 2024)' },
      { v: '2 proxies / hop', l: 'a sidecar mesh traverses the caller\'s and the callee\'s proxy on every call' }
    ]
  },

  intro: {
    what: 'A modern backend is often split into many small programs called <b>services</b> (orders, payments, search). They call each other over the network, usually with HTTP or with gRPC, a remote procedure call (RPC) framework. On Kubernetes each running copy of a service lives in a <b>Pod</b>. Every one of those calls has the same needs: encrypt it, know who is calling, give up after a time limit, retry a failure, and measure it.<br><br>A <b>proxy</b> is a small program that stands between two parties and forwards their traffic. A <b>service mesh</b> puts a proxy in front of every service, so that every call between services goes proxy to proxy. The application still makes a plain call to <code>http://orders</code>. The proxy on its side catches the call and does the network work for it.<br><br>The proxies are called the <b>data plane</b>, because the data passes through them. A separate service, the <b>control plane</b>, never touches a request. It only tells the proxies what to do: it hands out certificates and sends them routing and security rules. If the control plane stops, the proxies keep working with the last rules they received.<br><br>The first thing a mesh gives you is <b>mutual TLS (mTLS)</b>. Transport Layer Security (TLS) is the encryption behind HTTPS, where only the server shows a certificate. In <b>mutual</b> TLS both sides show one. So the call is encrypted, and each side knows which service is on the other end. The mesh creates these certificates and replaces them automatically, typically every 24 hours.<br><br>The second thing is <b>traffic control</b>: one retry and timeout policy for everyone, sending for example 10% of calls to a new version (a <b>canary</b> release), removing a broken copy from rotation, and the same request, error and duration metrics for every call.<br><br>The cost is real. In the classic <b>sidecar</b> design every Pod carries its own proxy, so every call passes two proxies and every Pod pays extra memory. The newer <b>ambient</b> design shares one proxy per machine to cut that cost. Whether the benefits are worth the cost depends on how many services, languages and teams you have. That decision is what this page teaches.',
    analogy: {
      icon: '🛂',
      title: 'Border posts on every road between towns',
      text: 'Picture every road between towns having a <b>border post at both ends</b> (the proxies). Each post checks passports (the identity proved by mutual TLS), applies the rules sent from the capital (the control plane), sends 10% of trucks over a new bridge (a canary release) and counts every vehicle (metrics). Drivers do not need to know the rules. The analogy breaks in one place: real border posts slow traffic by minutes, while a proxy adds well under a millisecond per pass. But you pay that small delay on <b>every</b> call.'
    },
    problem: 'A shop runs three services in a chain: <b>Frontend</b> (Node) calls <b>Orders</b> (Java), which calls <b>Payments</b> (Go). A fourth service, <b>Reports</b> (Python), should never call Payments. Each team wrote its own networking code.<br><br><b>Security goes wrong.</b> The Payments team never added encryption, so card data travels inside the cluster as readable text (plaintext). Nothing checks the caller either, so Reports, or an attacker who gets into any Pod, can call <code>POST /charges</code>.<br><b>Reliability goes wrong.</b> Payments has a bad deploy and fails. Frontend retries each request 3 times. Orders also retries 3 times. One user click becomes up to 3 × 3 = <b>9 calls</b> to a service that is already failing, which keeps it down.<br><b>Nobody can see it.</b> Each language names its metrics differently, so nobody can answer "who calls Payments, and how often does it fail?".<br><br>Then the security team asks for encryption and caller checks on <b>every</b> internal call by next quarter. Doing that in code means four implementations and a year of redeploys. The question a mesh answers is: <b>how do we give every call the same security and traffic rules without changing every service?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Every service does its own networking',
        text: 'Each team picks its own HTTP client library, writes its own retry loop, maybe adds encryption with one shared certificate, and invents its own metric names. <b>This works until</b> you have more than a handful of services or more than one team: after that nobody can be sure every service follows the same rules.',
        scene: {
          nodes: [
            { id: 'a', label: 'Frontend', sub: 'Node · own retry', kind: 'service', at: [70, 0] },
            { id: 'b', label: 'Orders', sub: 'Java · Resilience4j', kind: 'service', at: [210, 110] },
            { id: 'c', label: 'Payments', sub: 'Go · no TLS', kind: 'service', at: [350, 220] },
            { id: 'r', label: 'Reports', sub: 'Python', kind: 'service', at: [70, 220] }
          ],
          edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'r', to: 'c' }],
          flow: ['a>b', 'b>c']
        }
      },
      {
        stage: 'breaks',
        title: 'Policy drifts, plaintext leaks, retries multiply',
        text: 'Payments never got encryption, so its traffic is <b>plaintext</b> (readable by anyone on the network) inside the cluster. Any Pod, such as Reports or an attacker, can call it. Frontend and Orders both retry 3 times, so one bad deploy becomes a <b>retry storm</b>: 9 times the normal load on a service that is already failing. <b>This is the problem:</b> every service has its own network rules, so the rules differ, some are missing, and nobody can check them from one place.',
        scene: {
          nodes: [
            { id: 'a', label: 'Frontend', sub: 'retry ×3', kind: 'service', at: [70, 0] },
            { id: 'b', label: 'Orders', sub: 'retry ×3', kind: 'service', at: [210, 110] },
            { id: 'c', label: 'Payments', sub: 'plaintext', kind: 'service', at: [350, 220] },
            { id: 'r', label: 'Reports', sub: 'should not call', kind: 'service', at: [70, 220] }
          ],
          edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'r', to: 'c' }],
          flow: [['a>b', 'a>b'], ['b>c', 'b>c', 'r>c']],
          err: ['c'], warn: ['r', 'b'],
          badges: { c: ['9× load', 'err'], r: ['no authz', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Move the network rules into the mesh',
        text: 'A proxy next to each service (or one per machine) does <b>mutual TLS</b> with an identity for each service, enforces "only Orders may call Payments", applies one retry policy and reports the same metrics everywhere. A <b>control plane</b> sends the rules to the proxies, so changing a rule is a configuration change and not a redeploy. <b>This is the fix because</b> the rules now live in one place and apply to every language. <b>Choose otherwise</b> when you have a few services in one language: a shared library does the same job with no extra hop and nothing new to operate.',
        scene: {
          nodes: [
            { id: 'a', label: 'Frontend', sub: '+ proxy', kind: 'service', at: [70, 0] },
            { id: 'b', label: 'Orders', sub: '+ proxy', kind: 'service', at: [210, 110] },
            { id: 'c', label: 'Payments', sub: '+ proxy · mTLS', kind: 'service', at: [350, 220] },
            { id: 'r', label: 'Reports', sub: '+ proxy', kind: 'service', at: [70, 220] },
            { id: 'cp', label: 'Control plane', sub: 'certs · policy', kind: 'policy', at: [350, 0] }
          ],
          edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'r', to: 'c', dashed: true }, { from: 'cp', to: 'b', dashed: true }],
          flow: ['cp>b', 'a>b', 'b>c'],
          ok: ['c', 'b', 'a'], err: ['r'],
          badges: { c: ['mTLS ✓', 'ok'], r: ['403 denied', 'err'] }
        }
      }
    ],
    usedBy: ['Lyft (Envoy)', 'Airbnb (Istio)', 'Google Cloud Service Mesh', 'Microsoft, Expedia, Nordstrom (Linkerd)', 'Amazon Web Services (AWS) App Mesh users (Envoy)', 'Cilium users (eBPF dataplane)'],
    whenToUse: [
      'Many services in <b>several languages</b> need the same mTLS, authorization and traffic policy, and libraries would drift',
      'Security requires <b>encryption and workload identity</b> on every internal call (a zero-trust programme)',
      'You need <b>fine-grained traffic control</b> (weighted canaries, header routing, mirroring, fault injection) across many teams'
    ],
    whenNot: [
      'A handful of services in one language: a shared library (Resilience4j, gRPC interceptors) is cheaper; see <a href="resiliency-patterns.html">Resiliency Patterns</a>',
      'No platform team to own it: a mesh is a <b>tier-0 dependency</b> whose upgrades can break every call',
      'Ultra-low-latency paths (sub-millisecond budgets, trading, high-rate User Datagram Protocol (UDP) traffic) where even one extra pass hurts, or you only need edge routing (an <a href="../../system-design/systems/api-gateway.html">API Gateway</a>)'
    ],
    glossary: [
      { term: 'Proxy', def: 'A program that sits between a caller and a service and forwards the traffic. Because every request passes through it, it can encrypt, check, retry and count requests.' },
      { term: 'Pod / node', def: 'Kubernetes terms. A Pod is one running copy of a service (one or more containers that share a network address). A node is one machine that runs many Pods.' },
      { term: 'Data plane', def: 'All the proxies together. They sit on the request path and move, encrypt and measure every request.' },
      { term: 'Control plane', def: 'The service that configures the proxies. It watches Kubernetes, issues certificates and sends routes and policies to the proxies. In Istio it is called istiod. It is not on the request path.' },
      { term: 'xDS', def: 'The family of "discovery service" APIs (the x stands for any of several letters) that the control plane uses to send configuration to Envoy proxies while they run.' },
      { term: 'Sidecar', def: 'A proxy container added to every Pod. It catches all traffic going into and out of that Pod.' },
      { term: 'Envoy', def: 'The open-source proxy, first built at Lyft, that Istio and many other meshes use as their data plane.' },
      { term: 'L4 and L7 (layer 4 and layer 7)', def: 'Two levels at which a proxy can work. Layer 4 (L4) sees only connections and bytes: enough to encrypt and to allow or block by caller. Layer 7 (L7) understands HTTP requests: needed for retries, routing by path or header, and percentage splits. Layer 3 (L3) is the level below, plain IP addresses.' },
      { term: 'ztunnel / waypoint', def: 'The two proxies of Istio ambient mode. A ztunnel runs once per node and does L4 work (mutual TLS). A waypoint is an optional Envoy that adds L7 features for one namespace or service.' },
      { term: 'HBONE (HTTP-Based Overlay Network Environment)', def: 'The tunnel format ambient mode uses between ztunnels: mutual TLS carried over HTTP/2.' },
      { term: 'eBPF', def: 'A Linux feature that runs small checked programs inside the kernel. Cilium uses it to apply L3 and L4 network rules without a proxy per Pod.' },
      { term: 'mTLS (mutual TLS)', def: 'Transport Layer Security (TLS) where both client and server present certificates. The call is encrypted and each side knows who the other is.' },
      { term: 'PERMISSIVE / STRICT', def: 'The two Istio mTLS modes. PERMISSIVE accepts both encrypted and plaintext calls, for use while migrating. STRICT (encrypted calls only) refuses plaintext.' },
      { term: 'Certificate authority (CA)', def: 'The service that signs certificates. The mesh CA signs a short-lived certificate for every workload.' },
      { term: 'SPIFFE ID', def: 'SPIFFE (Secure Production Identity Framework For Everyone) is a standard for naming workloads. A SPIFFE ID is an identity written as a URI such as <code>spiffe://td/ns/shop/sa/orders</code>, carried inside the certificate. Here <code>sa</code> means the Kubernetes service account the Pod runs as.' },
      { term: 'Authentication / authorization (authz)', def: 'Authentication proves who the caller is. Authorization decides what that caller may do. mTLS gives the first. An AuthorizationPolicy gives the second.' },
      { term: 'Canary release', def: 'Sending a small share of traffic (for example 10%) to a new version to test it on real requests before everyone gets it.' },
      { term: 'Outlier detection', def: 'Passive health checking. After a number of errors in a row from one copy of a service, the proxy stops sending traffic to that copy for a while.' },
      { term: 'Golden metrics', def: 'The basic numbers for any service: request rate, error rate and duration. The mesh records them the same way for every call.' },
      { term: 'p50 / p99', def: 'Percentiles of response time. The 50th percentile (p50) is the typical request: half are faster. The 99th percentile (p99) is the slow tail: only 1% of requests are slower.' },
      { term: 'Gateway API / GAMMA', def: 'Gateway API is the standard Kubernetes way to describe routing (the HTTPRoute resource). GAMMA (Gateway API for Mesh Management and Administration) is the part that applies it to calls between services.' },
      { term: 'North-south / east-west', def: 'North-south traffic comes from outside users into the cluster. East-west traffic is calls between services inside it. A mesh is mainly about east-west.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Separate data plane and control plane</b>: proxies on the path, configuration and identity pushed from a central API',
      '<b>Identity per workload</b> (service account → SPIFFE ID) with short-lived, automatically rotated certificates',
      '<b>Secure by default</b>: STRICT mTLS (plaintext refused) and an authorization policy that denies every call unless a rule allows that caller',
      '<b>One owner per network concern</b>: retries and timeouts live in the mesh <i>or</i> the app, never both blindly',
      '<b>Traffic policy as configuration</b> (weights, timeouts, outlier detection), reviewed and deployed like code from a Git repository (this practice is called GitOps)',
      '<b>The same telemetry everywhere</b>: golden metrics for every hop. Apps must still pass trace headers on, so that the hops of one request can be joined into one trace',
    ],
    nonFunctional: [
      'Added delay per hop at most <b>1 ms for the typical request (p50) and 3 ms for the slowest 1% (p99)</b> (a target; measure with your own payloads)',
      'Mesh overhead ≤ <b>10–15% of cluster CPU and memory</b> (rule of thumb)',
      '<b>100%</b> of in-mesh service-to-service traffic encrypted, measured by the proxies\' connection security metric',
      'Config propagation to all proxies in <b>seconds</b>, with an alert on stale proxies',
      'Mesh upgrade with <b>zero dropped requests</b>, by running the new control-plane version (a revision) beside the old one and moving services over step by step',
      'Control-plane outage does not stop traffic: proxies keep the last known config'
    ],
    outOfScope: [
      '<b>Mesh as a hammer</b>: installing Istio for three services because "microservices need a mesh"',
      '<b>PERMISSIVE forever</b>: migration mode left on, so plaintext calls still succeed and mTLS is optional',
      '<b>Double retries</b>: app retries 3× and mesh retries 3× on the same call, 9 attempts on a sick service',
      '<b>Mesh replaces app code</b>: assuming tracing works without the app forwarding trace headers',
      '<b>Big-bang upgrades</b>: upgrading the control plane and every proxy at once, with no revision canary'
    ]
  },

  calculator: {
    intro: 'This models what a mesh costs. In a <b>sidecar</b> mesh every Pod runs its own proxy, so the memory and CPU cost grows with the number of <b>Pods</b>. In an <b>ambient</b> mesh one shared proxy (ztunnel) runs per machine, so the cost grows with the number of <b>nodes</b>. The other cost is delay: each call between two services (a <b>hop</b>) passes two proxies, and one user request usually needs several hops. Look at the total memory, the delay added to one user request, and the monthly cost of each design. Try this: raise Pods from 2,000 to 20,000 and watch the sidecar cost grow ten times while the ambient cost grows far less.',
    inputs: [
      { id: 'pods', label: 'Pods in the mesh', help: 'How many running copies of services get a proxy. In sidecar mode each one adds a proxy.', min: 10, max: 20000, value: 2000, log: true, fmt: 'num' },
      { id: 'nodes', label: 'Kubernetes nodes (machines)', help: 'How many machines run those Pods. Ambient mode runs one shared proxy per machine.', min: 2, max: 2000, value: 100, log: true, fmt: 'num' },
      { id: 'mem', label: 'Memory per sidecar proxy', help: 'Memory one sidecar uses, in mebibytes (MiB, about a megabyte). It grows with how many services the proxy has to know about. Lower is better.', min: 20, max: 500, step: 5, value: 80, unit: 'MiB' },
      { id: 'cpu', label: 'CPU per sidecar proxy (average use)', help: 'In millicores (m): 1000 m is one full CPU core. Busy proxies use more. Lower is better.', min: 10, max: 1000, step: 10, value: 100, unit: 'm' },
      { id: 'hops', label: 'Service-to-service calls per user request', help: 'How many calls between services one user request causes (hops). Every hop passes two proxies.', min: 1, max: 20, value: 5 },
      { id: 'lat', label: 'Delay added by one proxy pass (typical, p50)', help: 'Extra time each time a request goes through one proxy, for the typical request. Lower is better.', min: 0.05, max: 3, step: 0.05, value: 0.4, unit: 'ms' }
    ],
    outputs: [
      { label: 'Memory used by all sidecars', help: 'Pods × memory per sidecar. This memory does no business work. Lower is better.', f: (v) => calc(v).memGiB.toFixed(1) + ' GiB' },
      { label: 'CPU used by all sidecars', help: 'Pods × CPU per sidecar, in full cores. Lower is better.', f: (v) => calc(v).cores.toFixed(1) + ' cores' },
      { label: 'Delay added to one user request (typical p50 · slow p99)', help: 'p50 = hops × 2 proxies × delay per pass. The p99 (slowest 1%) is estimated as 3 times that. Lower is better.', f: (v) => { const c = calc(v); return c.p50.toFixed(1) + ' ms p50 · ≈ ' + c.p99.toFixed(1) + ' ms p99'; } },
      { label: 'Cost of the sidecars per month (estimate)', help: 'The memory and CPU above at example cloud prices, in US dollars. Lower is better.', f: (v) => '$' + SD.fmt.num(Math.round(calc(v).cost)) },
      { label: 'The same fleet in ambient mode: memory · CPU · cost', help: 'One ztunnel per node, plus waypoint proxies for the 25% of traffic assumed to need HTTP-level (L7) features. Compare it with the three sidecar numbers above.', f: (v) => { const c = calc(v); return c.ambMem.toFixed(1) + ' GiB · ' + c.ambCores.toFixed(1) + ' cores · $' + SD.fmt.num(Math.round(c.ambCost)); } },
      { label: 'Ambient saving compared with sidecars · delay added (p50)', help: 'How much cheaper ambient is, and the delay it adds to one user request. A higher saving and a lower delay are better.', f: (v) => { const c = calc(v); return Math.round(100 * (1 - c.ambCost / Math.max(c.cost, 1e-9))) + '% · ≈ ' + c.ambP50.toFixed(1) + ' ms'; } }
    ],
    note: '<b>How the numbers are worked out.</b> Sidecar model: every Pod pays for the memory and CPU of its own proxy, and every hop crosses <b>two</b> proxies (one on the calling side, one on the receiving side). Istio\'s 1.24 docs measured about <b>0.20 vCPU and 60 MB per sidecar at 1,000 req/s</b> and about 0.06 vCPU for ztunnel. Memory grows with how much configuration each proxy holds, so limit it with the <code>Sidecar</code> resource or discovery selectors. Ambient model: an <em>estimate</em> of 40 MiB and 60 m per node for ztunnel, plus waypoints sized as a share of the sidecar fleet for the 25% of traffic that needs layer 7 (L7) features. The p99 multiplier (3×), the ambient delay factor (0.4×) and the prices ($3.5 per GiB per month, $25 per core per month) are <em>rules of thumb</em>. Benchmark your own payloads. <b>What to notice:</b> sidecar cost follows the number of Pods and ambient cost follows the number of nodes, so the gap widens as the fleet grows. The added delay is small per pass but is multiplied by every hop.'
  },

  api: [
    { m: 'YAML', p: 'PeerAuthentication (mesh-wide STRICT)', d: 'The Istio resource that sets the mTLS mode. In the root namespace: <code>mtls.mode: STRICT</code>. Start in <b>PERMISSIVE</b> while migrating, watch the connection security metric until plaintext is zero, then switch.' },
    { m: 'POLICY', p: 'AuthorizationPolicy per service', d: 'Deny by default, then ALLOW (permit) rules by <b>source principal</b> (the SPIFFE ID of the caller), HTTP method and path: "only <code>sa/orders</code> may POST <code>/charges</code>".' },
    { m: 'YAML', p: 'HTTPRoute (GAMMA) / VirtualService', d: 'The routing rule for one service: weighted backends for canaries, a request timeout, and retries with a time limit per attempt. For traffic between services (east-west), an HTTPRoute names a <b>Service</b> as its parentRef.' },
    { m: 'YAML', p: 'DestinationRule', d: 'Named versions of a service (subsets v1, v2), connection pool limits and <b>outlierDetection</b>: remove a copy after N errors in a row (HTTP 5xx) for a base ejection time.' },
    { m: 'ADR', p: 'ADR: mesh adoption and data-plane mode', d: 'An architecture decision record: why a mesh (or not), sidecar or ambient or eBPF, who owns it, how often it is upgraded, and the <b>retry ownership rule</b> (mesh or app, per route).' },
    { m: 'SLO', p: 'Mesh platform SLO', d: 'A service level objective (SLO) is a measurable target you promise to keep. Here: added p99 delay per hop, time for a config change to reach all proxies, certificate rotation success and control-plane availability, each with an alert.' }
  ],
  dataModel: [
    { name: 'workload_identity', store: 'Mesh CA / certificates', fields: [['spiffe_id', 'text', 'pk'], ['namespace', 'text', 'idx'], ['service_account', 'text'], ['cert_serial', 'text'], ['not_after', 'timestamptz', 'idx'], ['trust_domain', 'text']], note: 'Certificates are short-lived (Istio defaults to 24 h) and rotated by the proxy agent. Identity comes from the Kubernetes service account, not the IP address.' },
    { name: 'route_policy', store: 'Git → Kubernetes custom resource definitions (CRDs)', fields: [['service', 'text', 'pk'], ['owner_team', 'text'], ['weights', 'jsonb'], ['timeout_ms', 'int'], ['retry_owner', 'enum(app,mesh)'], ['mesh_attempts', 'int'], ['outlier_5xx', 'int'], ['allowed_principals', 'text[]']], note: 'The architect\'s artefact: one row per service. The continuous integration (CI) pipeline turns it into HTTPRoute, DestinationRule and AuthorizationPolicy, so nobody edits YAML by hand in production.' },
    { name: 'hop_metrics', store: 'Prometheus', fields: [['ts', 'timestamp', 'pk'], ['source_workload', 'text', 'idx'], ['destination_workload', 'text', 'idx'], ['response_code', 'int'], ['connection_security_policy', 'text'], ['latency_bucket', 'histogram']], note: 'Golden metrics per edge (Istio: <code>istio_requests_total</code>, <code>istio_request_<wbr>duration_<wbr>milliseconds</code>). The security label proves mTLS coverage.' }
  ],

  architecture: {
    title: 'Sidecar mesh: data plane on the path, control plane beside it',
    nodes: [
      { id: 'client', label: 'Users', sub: 'web · mobile', kind: 'client', wide: [90, 50], tall: [70, 0], tip: 'External traffic enters through the ingress gateway, which is itself an Envoy managed by the mesh.' },
      { id: 'gw', label: 'Ingress gateway', sub: 'Envoy · TLS edge', kind: 'edge', wide: [280, 50], tall: [210, 0], tip: 'North-south entry. Configured with Gateway API Gateway + HTTPRoute. Hands traffic into the mesh with mTLS.' },
      { id: 'cp', label: 'istiod', sub: 'control plane · xDS', kind: 'policy', wide: [470, 50], tall: [350, 105], tip: 'Watches Kubernetes, turns routes and policies into Envoy configuration and sends it over xDS (the Envoy configuration APIs). Not on the request path: if it dies, proxies keep their last config.' },
      { id: 'ca', label: 'Mesh CA', sub: 'SPIFFE certs · 24 h', kind: 'policy', wide: [680, 50], tall: [350, 210], tip: 'The certificate authority (CA). It signs short-lived workload certificates. The subject alternative name (SAN) field of each certificate holds a SPIFFE ID derived from the service account. Can be backed by an external CA.' },
      { id: 'obs', label: 'Telemetry', sub: 'Prometheus · traces', kind: 'store', wide: [880, 50], tall: [350, 0], tip: 'Proxies emit golden metrics and spans for every hop. Apps must still forward trace headers or spans will not join into one trace.' },
      { id: 'a', label: 'Frontend', sub: 'app container', kind: 'service', wide: [90, 170], tall: [70, 105], tip: 'The app calls http://orders. It has no TLS code and no retry loop for mesh-owned routes.' },
      { id: 'pa', label: 'Sidecar A', sub: 'Envoy · outbound', kind: 'compute', wide: [280, 170], tall: [210, 105], tip: 'Catches the outgoing call (iptables rules or the Container Network Interface (CNI) plugin redirect it to the proxy), picks a copy of the target service, applies the timeout and retry policy, and opens an mTLS connection.' },
      { id: 'pb', label: 'Sidecar B', sub: 'Envoy · in + out', kind: 'compute', wide: [470, 170], tall: [210, 210], tip: 'Terminates mTLS, checks the AuthorizationPolicy against the caller\'s SPIFFE ID, then forwards to the app on localhost.' },
      { id: 'b', label: 'Orders', sub: 'app container', kind: 'service', wide: [660, 170], tall: [70, 210], tip: 'Business logic only. It forwards traceparent / x-b3 headers on its outbound call to Payments.' },
      { id: 'pol', label: 'AuthorizationPolicy', sub: 'allow sa/orders only', kind: 'policy', wide: [880, 170], tall: [350, 315], tip: 'Default deny for payments; only the orders service account may POST /charges. Enforced by the server-side proxy.' },
      { id: 'pc', label: 'Sidecar C', sub: 'Envoy · 90/10 split', kind: 'compute', wide: [470, 290], tall: [210, 315], tip: 'Sidecar B\'s outbound config does the weighted split; drawn here as the payments-side proxy for clarity. Outlier detection ejects bad endpoints.' },
      { id: 'c1', label: 'Payments v1', sub: 'stable · 90%', kind: 'service', wide: [660, 290], tall: [70, 420], tip: 'Stable version, receives 90% of traffic.' },
      { id: 'c2', label: 'Payments v2', sub: 'canary · 10%', kind: 'service', wide: [660, 400], tall: [350, 420], tip: 'Canary version. If its error rate rises, shift the weight back to 0 with one config change.' }
    ],
    edges: [
      { from: 'client', to: 'gw' },
      { from: 'gw', to: 'pa' },
      { from: 'pa', to: 'a', bidi: true },
      { from: 'pa', to: 'pb', label: 'mTLS' },
      { from: 'pb', to: 'b', bidi: true },
      { from: 'pb', to: 'pc', label: 'mTLS' },
      { from: 'pc', to: 'c1' },
      { from: 'pc', to: 'c2' },
      { from: 'cp', to: 'pa', dashed: true, label: 'xDS' },
      { from: 'cp', to: 'pb', dashed: true },
      { from: 'cp', to: 'pc', dashed: true, bend: 0.35 },
      { from: 'ca', to: 'cp', dashed: true },
      { from: 'cp', to: 'pol', dashed: true, bend: -0.2 },
      { from: 'pa', to: 'obs', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'mtls', title: 'A normal call: who are you, and encrypted', tone: 'info',
      steps: [
        { text: 'When a Pod starts, the proxy beside it asks the <b>mesh CA</b> (certificate authority) for a certificate. It proves who it is with the Kubernetes service-account token of the Pod. It gets back a certificate valid for 24 hours that carries the identity (SPIFFE ID) ending in <code>ns/shop/sa/orders</code>.', flow: ['ca>cp', 'cp>pb'], badges: { pb: 'cert 24 h' } },
        { text: 'The control plane, istiod, sends routes, addresses and policies to every proxy over <b>xDS</b>, its configuration API. The control plane is <b>not</b> on the request path. If it stops, calls keep flowing with the last rules, which is the behaviour you want.', status: 'correct', flow: [['cp>pa', 'cp>pb', 'cp>pc']], badges: { cp: 'xDS push' } },
        { text: 'A user request enters at the gateway. Frontend calls <code>http://orders</code> as plain HTTP. It has no encryption code. <b>Sidecar A</b>, the proxy in the same Pod, catches the call.', flow: ['client>gw', 'gw>pa', 'pa>a', 'a>pa'] },
        { text: 'Sidecar A opens a <b>mutual TLS</b> connection to Sidecar B. Each side checks the certificate of the other. The call is now encrypted, and B knows the caller is <code>sa/frontend</code>, a proven identity and not just an IP address that anyone could have.', status: 'correct', flow: ['pa>pb'], ok: ['pa', 'pb'], badges: { pb: ['mTLS ✓ sa/frontend', 'ok'] } },
        { text: 'B passes the request to Orders inside the Pod. Both proxies record the same <b>golden metrics</b> for this call: request rate, errors and duration. Every service now reports the same numbers, whatever language it is written in.', status: 'correct', flow: ['pb>b', 'pa>obs'], ok: ['b'], badges: { obs: 'req · 5xx · p99' }, tone: 'ok' },
        { text: '<b>This is the right result:</b> the call is encrypted, the caller is known and the call is measured, and no application code changed. <b>Choose a mesh for this</b> when many services in several languages need it. With a few services in one language, TLS in a shared library gives the same result with less to operate.', status: 'choose', nodes: ['pa', 'pb', 'cp'], ok: ['pa', 'pb'], badges: { cp: ['no code change', 'info'] } }
      ]
    },
    {
      id: 'canary', title: 'Testing a new version on 10% of traffic (canary)', tone: 'ok',
      steps: [
        { text: 'A route change sets Payments to <b>90% version 1 and 10% version 2</b>. Sending a small share of real traffic to a new version is called a <b>canary</b> release. Nothing is redeployed: istiod sends the new weights to the proxies within seconds.', flow: ['cp>pc'], badges: { pc: '90 / 10' } },
        { text: 'Orders calls Payments. The proxy picks a version <b>for each request</b> by weight, so about one call in ten reaches v2. The split is exact even if v2 has only one Pod, because it counts requests and not Pods.', status: 'correct', flow: ['b>pb', 'pb>pc', ['pc>c1', 'pc>c2']], badges: { c2: '10%' } },
        { text: 'One v2 Pod starts answering with error 503. After 5 errors in a row the proxy removes that Pod from rotation for 30 seconds. This is <b>outlier detection</b>. Traffic goes to the healthy Pods instead of being retried into the broken one.', status: 'fix', nodes: ['c2'], warn: ['c2'], badges: { c2: ['1 pod ejected', 'warn'] } },
        { text: 'The error rate of v2 is still above the target (the service level objective, SLO). The rollout tool (Argo Rollouts or Flagger) sets the weights back to <b>100 / 0</b>. Rolling back is a configuration change that takes seconds, not a new deploy.', status: 'fix', flow: ['cp>pc', 'pc>c1'], ok: ['c1'], badges: { pc: ['100 / 0', 'ok'] }, tone: 'ok' },
        { text: '<b>This went right:</b> only about 10% of requests ever saw the bad version, and it was removed in seconds. <b>Choose a mesh canary</b> when you want an exact percentage and automatic rollback across many teams. If you deploy rarely or have few services, a plain Kubernetes rolling update is simpler and good enough.', status: 'choose', nodes: ['pc', 'c1', 'c2'], ok: ['c1'], badges: { pc: ['split by request', 'info'] } }
      ]
    },
    {
      id: 'double', title: 'The classic mistake: app and mesh both retry', tone: 'err',
      steps: [
        { text: 'Payments slows down and fails 50% of its calls. The Orders code retries a failed call, up to <b>3 attempts</b>, using the Java library Resilience4j.', status: 'problem', flow: ['b>pb', 'pb>pc', 'pc>c1'], warn: ['c1'], badges: { c1: ['50% 5xx', 'warn'] } },
        { text: 'The mesh route <i>also</i> retries, up to 3 attempts, on a server error (HTTP 5xx). Each attempt by the app becomes up to 3 attempts by the proxy: <b>3 × 3 = 9 calls</b> for one request. <b>This is wrong:</b> a struggling service gets the most traffic exactly when it can handle the least.', status: 'wrong', flow: [['pc>c1', 'pc>c1', 'pc>c1'], ['pc>c1', 'pc>c1', 'pc>c1']], err: ['c1'], badges: { c1: ['9× load', 'err'], pb: ['retry ×3', 'warn'], b: ['retry ×3', 'warn'] } },
        { text: 'The ingress gateway has a retry policy too, so the number multiplies again. The load on Payments is now far above what it can serve and it fails <b>every</b> request. This is called a <b>retry storm</b>.', status: 'problem', nodes: ['gw', 'c1', 'c2'], err: ['c1', 'c2'], warn: ['gw'], badges: { gw: ['retry ×2', 'warn'] }, tone: 'err' },
        { text: '<b>The fix: one owner of retries per route.</b> Here the mesh retries, with 2 attempts and a time limit per attempt. If your mesh supports it, add a retry budget: a cap on the share of traffic that may be retries. Linkerd has one built in; Istio has no budget setting, only a per-request attempt count, so keep that count low. The app sets <code>maxAttempts: 1</code>. Outlier detection removes bad Pods so that retries do not go to them.', status: 'fix', flow: ['pb>pc', 'pc>c1'], ok: ['c1', 'pb'], badges: { pb: ['mesh owns retries', 'ok'], b: ['app: 1 attempt', 'ok'] }, tone: 'ok' },
        { text: '<b>Let the mesh retry</b> reads and connection failures, which are safe to repeat. <b>Let the app retry</b> writes such as a payment, because only the app can attach an idempotency key (an ID that lets the server recognise a repeated request and not charge twice). <b>Never let both retry the same call.</b>', status: 'choose', nodes: ['pb', 'b'], ok: ['pb'], badges: { pb: ['one owner', 'info'] } }
      ]
    },
    {
      id: 'authz', title: 'A caller that should not get in', tone: 'warn',
      steps: [
        { text: 'An attacker controls a Pod in another namespace and sends <code>POST /charges</code> to Payments. The mesh is in <b>PERMISSIVE</b> mode, which accepts plaintext as well as mTLS, and there is no policy. <b>This is wrong:</b> the call succeeds, although a mesh is installed.', status: 'wrong', flow: ['a>pa', 'pa>pc'], warn: ['pc'], badges: { pc: ['PERMISSIVE', 'warn'] }, labels: { a: { label: 'Rogue pod', sub: 'ns/batch' } } },
        { text: 'First fix: the platform team turns on <b>STRICT</b> mTLS for the whole mesh. A plaintext connection is now refused during the handshake, before any request is read.', status: 'fix', flow: ['cp>pc'], badges: { pc: ['STRICT', 'ok'] }, labels: { a: { label: 'Rogue pod', sub: 'ns/batch' } } },
        { text: 'That is not enough. An attacker who takes over a workload <i>inside</i> the mesh has a valid certificate. mTLS proves who is calling (authentication). It does not decide what they may do (<b>authorization</b>). Second fix: an <b>AuthorizationPolicy</b> that allows only <code>sa/orders</code>. The proxy answers 403 "RBAC: access denied". The message is named after the role-based access control (RBAC) filter in Envoy that enforces the policy.', status: 'fix', flow: ['cp>pol', 'pa>pc'], err: ['a'], badges: { pc: ['403 RBAC denied', 'err'] }, labels: { a: { label: 'Rogue pod', sub: 'sa/batch-job' } } },
        { text: 'The refusal is recorded: a 403 with the identity of the caller appears in the access logs and metrics. That is the audit trail the security team asked for.', status: 'correct', flow: ['pa>obs'], ok: ['pol', 'obs'], badges: { obs: ['denied: sa/batch-job', 'ok'] }, tone: 'ok', labels: { a: { label: 'Rogue pod', sub: 'sa/batch-job' } } },
        { text: '<b>Always use both:</b> STRICT mTLS, so that every caller has a proven identity, and a deny-by-default AuthorizationPolicy, so that only the callers you list get in. <b>Use PERMISSIVE only</b> as a short migration step with a deadline. Left on, it gives the feeling of security without the protection.', status: 'choose', nodes: ['pol', 'pc'], ok: ['pol'], badges: { pol: ['STRICT + allow list', 'info'] } }
      ]
    },
    {
      id: 'scale', title: 'A very large mesh: memory and risky upgrades', tone: 'warn',
      steps: [
        { text: 'The mesh now has <b>tens of thousands of Pods</b>. Every change to any Service makes istiod send new configuration to every proxy that might call it. The control plane is busy all the time and proxies can lag behind.', status: 'problem', flow: [['cp>pa', 'cp>pb', 'cp>pc']], warn: ['cp'], badges: { cp: ['push storm', 'warn'] } },
        { text: 'By default each sidecar is told about every service in the mesh, so memory per proxy grows with the size of the cluster. <b>The fix:</b> limit what each proxy learns, with the Istio <code>Sidecar</code> resource or discovery selectors, so that it only holds the services it really calls.', status: 'fix', nodes: ['pa', 'pb'], warn: ['pa', 'pb'], badges: { pa: ['config 200 MB?', 'warn'] } },
        { text: 'Upgrading the mesh touches <b>every call path</b> at once. The safe way is to run the new control-plane version (a <b>revision</b>) beside the old one and move namespaces over one by one. The cost: a sidecar only gets the new version when its Pod restarts, so an upgrade means restarting everything.', status: 'tradeoff', nodes: ['cp'], badges: { cp: ['rev 1-24 + 1-25', 'info'] } },
        { text: 'Ambient mode removes the restarts: the ztunnel is upgraded per node and waypoints per namespace. The cost moves: a bad ztunnel now affects every Pod on that node and not just one Pod, so upgrade nodes slowly.', status: 'tradeoff', nodes: ['pa', 'pb', 'pc'], ok: ['pa', 'pb', 'pc'], labels: { pa: { label: 'ztunnel node 1', sub: 'L4 · mTLS' }, pb: { label: 'Waypoint', sub: 'L7 for orders' }, pc: { label: 'ztunnel node 2', sub: 'L4 · mTLS' } }, tone: 'ok' },
        { text: '<b>At this size, always</b> limit proxy configuration and upgrade with revisions, a few namespaces at a time. <b>Choose ambient</b> for a large fleet that mainly needs mTLS. <b>Stay on sidecars</b> when most services need HTTP-level (L7) rules or one tenant must be isolated from another Pod by Pod.', status: 'choose', nodes: ['cp', 'pa', 'pb'], badges: { cp: ['revisions, in waves', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Start from the requirement, not from the tool. Ask: <b>how many services, in how many languages, and is encryption between services mandatory?</b> Then pick the smallest design that meets it.', status: 'choose', nodes: ['cp'], badges: { cp: ['requirement first', 'info'] } },
        { text: '<b>A few services in one language, one team:</b> choose <b>no mesh</b>. A shared library (Resilience4j, gRPC interceptors) gives retries and TLS with no extra hop and nothing new to run.', status: 'correct', nodes: ['a', 'b'], ok: ['a', 'b'], badges: { a: ['library is enough', 'ok'] }, tone: 'ok' },
        { text: '<b>Many services, and most need HTTP-level (L7) rules</b> such as canaries, path-based access rules or routing by header: choose a <b>sidecar mesh</b>. It is the most complete and most proven option, and it costs the most memory and upgrade effort.', status: 'correct', nodes: ['pa', 'pb', 'pc'], ok: ['pa', 'pb', 'pc'], badges: { pc: ['full L7', 'ok'] }, tone: 'ok' },
        { text: '<b>A large fleet whose first need is encryption and identity:</b> choose <b>ambient</b> mode (one ztunnel per node, a waypoint only where L7 is needed), or eBPF if you already run Cilium. The cost follows the number of nodes, not the number of Pods.', status: 'correct', nodes: ['pa', 'pb', 'pc'], ok: ['pa', 'pc'], labels: { pa: { label: 'ztunnel node 1', sub: 'L4 · mTLS' }, pb: { label: 'Waypoint', sub: 'only where L7 is needed' }, pc: { label: 'ztunnel node 2', sub: 'L4 · mTLS' } }, tone: 'ok' },
        { text: '<b>Whichever mesh you choose:</b> STRICT mTLS, a deny-by-default AuthorizationPolicy, and exactly one owner of retries for each route.', status: 'correct', nodes: ['pol', 'pb'], ok: ['pol', 'pb'], badges: { pol: ['STRICT + allow list', 'ok'] }, tone: 'ok' },
        { text: '<b>Never:</b> a mesh for three services "because microservices need one"; PERMISSIVE mode left on for good; retries in the app and in the mesh on the same call; or upgrading the control plane and every proxy in one step.', status: 'wrong', nodes: ['cp', 'c1'], err: ['c1'], badges: { c1: ['no 3 × 3 retries', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are choosing the mesh design for a company with <b>300 services, 3,000 Pods on 150 machines (nodes)</b>. One user request causes 5 calls between services (5 hops), and the security team requires encryption on every internal call. Pick one option in each row, then read the diagram, the meters and the verdict below it. A green bar is good and a red bar is bad. The numbers are an <em>illustrative model</em> built on the per-proxy costs Istio has published. The directions are real.',
    meterHelp: {
      'Security': 'How well calls between services are protected: encrypted, caller identified, caller checked against a policy. Higher is better.',
      'Added latency (5 hops, p50)': 'Extra delay the proxies add to one typical user request that makes 5 calls between services. Lower is better.',
      'Resource cost': 'Memory, CPU and monthly cost of the proxies alone. Lower is better.',
      'Ops complexity': 'How much work it is to run and upgrade this design. Lower is better (a longer green bar means less work).',
      'Retry amplification': 'How many calls one user request can turn into when a service is failing. Lower is better: 3 is fine, 9 can keep a sick service down.',
      'L7 features': 'Where HTTP-level features (canary splits, retries, path rules) come from in this design. A longer bar means they are easier to get.'
    },
    controls: [
      { id: 'mesh', label: 'Where the network rules run (data plane)', hint: 'The main design choice: who does encryption, retries and routing for each call.', type: 'seg', value: 'sidecar', options: [
        { v: 'none', l: 'No mesh (libraries)', hint: 'Each service does it in its own code with a library. No extra hop and no proxy cost, but every language needs its own implementation and nobody can prove they all match.' }, { v: 'sidecar', l: 'Sidecar mesh', hint: 'One Envoy proxy inside every Pod. Every feature works everywhere. Costs memory on all 3,000 Pods, two proxy passes per call, and Pod restarts to upgrade.' }, { v: 'ambient', l: 'Ambient (ztunnel + waypoint)', hint: 'One shared proxy (ztunnel) per machine does encryption. An extra proxy (waypoint) is added only for services that need HTTP-level features. Far less memory; newer, and a node-level fault affects every Pod on that node.' }, { v: 'ebpf', l: 'eBPF (Cilium)', hint: 'Network rules run inside the Linux kernel through eBPF. Very low overhead for simple rules. HTTP-level features still need an Envoy per node, and its way of authenticating differs from mTLS on every connection.' }] },
      { id: 'mtls', label: 'Is encryption enforced? (mTLS mode)', hint: 'Mutual TLS (mTLS) encrypts calls and proves who the caller is. This sets whether unencrypted calls are still accepted.', type: 'seg', value: 'permissive', options: [
        { v: 'permissive', l: 'PERMISSIVE', hint: 'Accepts encrypted and plaintext calls. Nothing breaks during migration, but an attacker can still call in plaintext.' }, { v: 'strict', l: 'STRICT', hint: 'Refuses plaintext. Every caller must present a certificate. A service that is not yet in the mesh can no longer call in.' }] },
      { id: 'retry', label: 'Who retries a failed call', hint: 'A retry repeats a failed call. If two layers both retry, the attempts multiply.', type: 'seg', value: 'both', options: [
        { v: 'app', l: 'App only', hint: 'The service code retries, up to 3 attempts. It knows which calls are safe to repeat, but every language implements it separately.' }, { v: 'mesh', l: 'Mesh only', hint: 'The proxy retries, up to 3 attempts. One policy for all languages. It cannot know whether repeating a write is safe.' }, { v: 'both', l: 'Both (3 × 3)', hint: 'App and proxy each retry 3 times: up to 9 calls per request against a failing service. This is the mistake to avoid.' }] },
      { id: 'l7', label: 'How much HTTP-level (L7) control you need', hint: 'Layer 4 (L4) handles connections: enough for encryption. Layer 7 (L7) understands HTTP requests: needed for splits, retries and rules by path.', type: 'seg', value: 'split', options: [
        { v: 'l4', l: 'mTLS only (L4)', hint: 'Only encryption and identity. The cheapest need: a shared per-node proxy is enough.' }, { v: 'split', l: '+ canary split, retries', hint: 'Also split traffic between versions and retry in the proxy. Needs a proxy that reads HTTP.' }, { v: 'full', l: '+ path authz, header routing', hint: 'Also allow or deny by HTTP path and method, and route by header. The most control and the most proxy work.' }] }
    ],
    evaluate(s) {
      const PODS = 3000, NODES = 150, HOPS = 5;
      const none = s.mesh === 'none', side = s.mesh === 'sidecar', amb = s.mesh === 'ambient', ebpf = s.mesh === 'ebpf';
      const needL7 = s.l7 !== 'l4';
      // resources (GiB, cores)
      let mem = 0, cpu = 0;
      if (side) { mem = PODS * 80 / 1024; cpu = PODS * 0.1; }
      if (amb) { mem = NODES * 40 / 1024 + (needL7 ? (s.l7 === 'full' ? 60 : 30) * 0.12 : 0); cpu = NODES * 0.06 + (needL7 ? (s.l7 === 'full' ? 60 : 30) * 0.25 : 0); }
      if (ebpf) { mem = NODES * 60 / 1024 + (needL7 ? NODES * 80 / 1024 : 0); cpu = NODES * 0.05 + (needL7 ? NODES * 0.1 : 0); }
      const cost = mem * 3.5 + cpu * 25;
      // latency per user request (ms, p50)
      let lat = 0;
      if (side) lat = HOPS * 2 * 0.4;
      if (amb) lat = HOPS * 2 * 0.15 + (needL7 ? HOPS * 0.4 : 0);
      if (ebpf) lat = HOPS * 0.1 + (needL7 ? HOPS * 2 * 0.3 : 0);
      if (none) lat = 0;
      // security
      let sec, secS;
      if (none) { sec = s.mtls === 'strict' ? 'library TLS where teams added it' : 'mostly plaintext'; secS = s.mtls === 'strict' ? 0.35 : 0.15; }
      else if (s.mtls === 'permissive') { sec = 'mTLS optional: plaintext accepted'; secS = 0.4; }
      else if (ebpf && !needL7) { sec = 'encrypted (WireGuard/IPsec or mTLS), L3/L4 policy'; secS = 0.7; }
      else { sec = 'STRICT mTLS + identity-based authz'; secS = s.l7 === 'full' ? 0.95 : 0.85; }
      // retries
      const att = s.retry === 'both' ? 9 : 3;
      const retryV = s.retry === 'both' ? '9 attempts worst case' : s.retry === 'mesh' && none ? 'no mesh: falls back to app' : '3 attempts, one owner';
      const retryS = s.retry === 'both' ? 0.1 : 0.85;
      // ops
      const ops = none ? 'libraries per language' : side ? 'high: injection, restarts to upgrade' : amb ? 'medium: node DaemonSet + waypoints' : 'medium: kernel and CNI coupling';
      const opsS = none ? (s.l7 === 'l4' ? 0.6 : 0.3) : side ? 0.3 : amb ? 0.6 : 0.5;
      const l7ok = none ? 'per-language code' : s.l7 === 'l4' ? 'not needed' : amb ? 'via waypoint' : ebpf ? 'via per-node Envoy' : 'native in sidecar';
      const metrics = [
        { k: 'Security', v: sec, s: secS },
        { k: 'Added latency (5 hops, p50)', v: none ? '≈ 0 ms' : '≈ ' + lat.toFixed(1) + ' ms', s: lat <= 1 ? 0.9 : lat <= 3 ? 0.7 : lat <= 5 ? 0.45 : 0.2 },
        { k: 'Resource cost', v: none ? 'none (in-process)' : mem.toFixed(0) + ' GiB · ' + cpu.toFixed(0) + ' cores · $' + SD.fmt.num(Math.round(cost)) + '/mo', s: none ? 0.95 : cost < 1000 ? 0.85 : cost < 5000 ? 0.6 : 0.25 },
        { k: 'Ops complexity', v: ops, s: opsS },
        { k: 'Retry amplification', v: retryV, s: retryS, hint: att + '× on a failing service' },
        { k: 'L7 features', v: l7ok, s: none ? 0.3 : s.l7 === 'l4' ? 0.8 : side ? 0.9 : 0.7 }
      ];
      const notes = [];
      if (side) notes.push('3,000 sidecars × ~80 MiB ≈ <b>' + mem.toFixed(0) + ' GiB</b> of RAM that does no business work. Istio measured ~0.20 vCPU and 60 MB per sidecar at 1,000 req/s; idle sidecars use far less CPU but still hold config in memory.');
      if (amb) notes.push('ztunnel runs once per node (150 instances, not 3,000). ' + (needL7 ? 'L7 features need a <b>waypoint</b>, which adds one extra Envoy hop for those services.' : 'With L4 only, no waypoint is deployed.'));
      if (ebpf) notes.push('eBPF handles L3/L4 in the kernel; L7 work (retries, HTTP routing) still goes to an <b>Envoy per node</b>. Cilium\'s mutual authentication differs from per-connection mTLS; check it meets your compliance wording.');
      if (s.mtls === 'permissive' && !none) notes.push('PERMISSIVE accepts plaintext <i>and</i> mTLS. It is a migration mode: watch the connection-security metric reach 100% mTLS, then flip to STRICT.');
      if (s.retry === 'both') notes.push('App 3 attempts × mesh 3 attempts = <b>9 calls</b> on a failing service per request. Pick one owner: disable app retries for mesh-owned routes, or set mesh <code>retries.attempts: 0</code>.');
      if (none && s.l7 !== 'l4') notes.push('Without a mesh, canaries and retries live in each language\'s library and your deploy tool. Fine for one language; painful for five.');
      let verdict;
      if (s.retry === 'both') verdict = '❌ <b>Bad for any system: retries multiply.</b> The app and the mesh both retry, so a failing service gets up to 9 times its normal load and stays down. <b>To fix it:</b> set "Who retries a failed call" to App only or Mesh only before changing anything else.';
      else if (none && s.l7 === 'l4' && s.mtls === 'permissive') verdict = '⚠ <b>Cheap but unprotected.</b> No mesh and no enforced encryption. Acceptable only for a small system with no rule that internal traffic must be encrypted. It does not meet the mandate here. <b>To fix it:</b> choose Ambient with STRICT.';
      else if (none) verdict = '👍 <b>Fine for a few services in one language.</b> Libraries can do this. <b>Not a good fit here:</b> with 300 services you cannot easily prove that every one encrypts and checks callers. <b>To fix it:</b> choose Ambient or Sidecar with STRICT.';
      else if (s.mtls === 'permissive') verdict = '⚠ <b>Bad value: you pay for a mesh and plaintext calls still succeed.</b> PERMISSIVE is only for the migration period. <b>To fix it:</b> switch mTLS mode to STRICT, then add AuthorizationPolicies.';
      else if (side && s.l7 === 'l4') verdict = '⚠ <b>Works, but you overpay.</b> A sidecar on every Pod only to get mTLS. <b>To fix it:</b> choose Ambient or eBPF, which give the same encryption for a small part of the memory.';
      else if (amb) verdict = '✅ <b>Good default for a large fleet that must encrypt everything.</b> STRICT mTLS everywhere from one ztunnel per node, waypoints only where HTTP-level (L7) features are needed, and one owner of retries. The cost: a newer design, and a ztunnel fault affects a whole node.';
      else if (side) verdict = '👍 <b>Good when most services need HTTP-level (L7) rules.</b> The most proven and complete option. The cost: the highest memory use and Pod restarts on every upgrade. If only a few services need L7, Ambient is cheaper.';
      else verdict = '👍 <b>Good if you already run Cilium for networking.</b> Lean encryption and L3/L4 rules in the kernel. Check first that its authentication model satisfies your auditors, and remember that L7 features go through an Envoy on each node.';
      const lbl = none ? {
        pa: { label: 'HTTP client lib', sub: 'in-process' }, pb: { label: 'HTTP client lib', sub: 'in-process' }, pc: { label: 'HTTP client lib', sub: 'in-process' }
      } : amb ? {
        pa: { label: 'ztunnel node 1', sub: 'L4 · HBONE mTLS' }, pb: { label: needL7 ? 'Waypoint (Envoy)' : 'ztunnel node 2', sub: needL7 ? 'L7 for payments' : 'L4 · HBONE mTLS' }, pc: { label: 'ztunnel node 3', sub: 'L4 · HBONE mTLS' }
      } : ebpf ? {
        pa: { label: 'eBPF (kernel)', sub: 'L3/L4 policy' }, pb: { label: needL7 ? 'Envoy per node' : 'eBPF (kernel)', sub: needL7 ? 'L7 routing' : 'L3/L4 policy' }, pc: { label: 'eBPF (kernel)', sub: 'L3/L4 policy' }
      } : {
        pa: { label: 'Sidecar A', sub: 'Envoy · outbound' }, pb: { label: 'Sidecar B', sub: 'Envoy · in + out' }, pc: { label: 'Sidecar C', sub: s.l7 === 'l4' ? 'Envoy · L4 only' : 'Envoy · 90/10 split' }
      };
      lbl.cp = none ? { label: 'Shared libraries', sub: 'per language' } : { label: ebpf ? 'Cilium agent' : 'istiod', sub: 'control plane · ' + s.mtls };
      return {
        metrics, verdict, notes,
        labels: lbl,
        hide: (none ? ['ca', 'pol', 'gw'] : []).concat(s.l7 === 'l4' ? ['c2'] : []),
        err: s.retry === 'both' ? ['c1'] : [],
        warn: s.mtls === 'permissive' && !none ? ['pb'] : [],
        ok: s.mtls === 'strict' && !none ? ['pb', 'pol'] : [],
        badges: { c1: [s.retry === 'both' ? '9× on failure' : '3× max', s.retry === 'both' ? 'err' : 'ok'], pb: [none ? 'plaintext?' : s.mtls, s.mtls === 'strict' && !none ? 'ok' : 'warn'] },
        flow: none ? ['a>pa', 'pa>pb', 'pb>b', 'b>pb', 'pb>pc', 'pc>c1'] : ['client>gw', 'gw>pa', 'pa>a', 'a>pa', 'pa>pb', 'pb>b', 'b>pb', 'pb>pc', s.l7 === 'l4' ? 'pc>c1' : ['pc>c1', 'pc>c2']]
      };
    }
  },

  widget: {
    title: 'A request through three services, with and without a mesh',
    caption: 'Requests flow <b>Frontend → Orders → Payments</b>, one about every second. The dots are calls: green succeeded, red failed. Try this order. (1) Switch <b>Where the rules run</b> between No mesh, Sidecars and Ambient and watch where the proxies sit and how much delay each hop adds. (2) Press the two <b>Call from…</b> buttons: with encryption optional and no access rule, both callers get in, which is wrong. Turn on <b>STRICT</b> and the access rule and press them again: both are blocked, which is right. (3) Make Payments fail, then set retries to <b>Both</b>: one request becomes up to 9 calls. That is the mistake. Set it back to one owner. (4) Drag the split slider and watch the share that reaches version 2. The log explains after each action whether the result is right or a problem.'
  },

  realWorld: {
    intro: 'The mesh grew out of one company\'s proxy, got its name from a startup, and is now moving away from the sidecar. Every card links to its source.',
    timeline: [
      { when: '2016', who: 'Lyft', title: 'Envoy open-sourced', text: 'Lyft built Envoy, led by Matt Klein, to make the network transparent to applications while it moved off a monolith. CNCF\'s journey report dates the open-source release to <b>September 2016</b>; CNCF accepted it as a hosted project in September 2017.', src: 0 },
      { when: '2017', who: 'Buoyant · William Morgan', title: '"What\'s a service mesh?"', text: 'Buoyant, makers of Linkerd (the project that coined the term), defined the service mesh as a dedicated infrastructure layer for making service-to-service communication safe, fast and reliable. The post was republished on the CNCF blog in April 2017.', src: 1 },
      { when: '2017', who: 'Google, IBM, Lyft', title: 'Istio launched', text: 'Istio launched in <b>May 2017</b> as a control plane for Envoy sidecars, adding mTLS, policy and telemetry. The project marked its seventh birthday in May 2024.', src: 2 },
      { when: '2019', who: 'Airbnb', title: 'AirMesh on Istio', text: 'After running its own Smartstack discovery system, Airbnb invested in 2019 in a service mesh called <b>AirMesh</b>, built on Istio, and later wrote about reducing Istio\'s config propagation delay.', src: 3 },
      { when: '2021', who: 'CNCF', title: 'Linkerd graduates first', text: 'On <b>28 July 2021</b> Linkerd became the first service mesh to graduate in the CNCF. The announcement lists production users including Expedia, JPMC, Microsoft and Nordstrom.', src: 4 },
      { when: '2021 · 2022', who: 'Cilium / Isovalent', title: 'Sidecar-free eBPF mesh', text: 'Cilium announced a beta of <b>Cilium Service Mesh</b> in December 2021: L3/L4 in eBPF, with L7 falling back to an Envoy per node. It became stable in <b>Cilium 1.12</b> (July 2022), offering sidecar or sidecar-less modes.', src: 5 },
      { when: '2022', who: 'Istio', title: 'Ambient mesh introduced', text: 'Istio announced <b>ambient mesh</b>: a shared per-node <b>ztunnel</b> for L4 mTLS and optional <b>waypoint</b> proxies for L7, so users can forgo sidecars and get fewer, more predictable resources.', src: 6 },
      { when: '2023', who: 'CNCF', title: 'Istio graduates', text: 'Istio graduated in the CNCF on <b>12 July 2023</b>, joining Envoy, Kubernetes and Prometheus at the top maturity level.', src: 7 },
      { when: '2024', who: 'Kubernetes SIG Network', title: 'Gateway API for mesh (GAMMA) GA', text: 'Gateway API <b>v1.1</b> (May 2024) moved service-mesh support to the Standard channel: an HTTPRoute can use a <b>Service</b> as its parentRef to configure east-west traffic, with no new resources.', src: 8 },
      { when: '2024', who: 'Istio', title: 'Ambient mode GA in 1.24', text: 'In November 2024 Istio 1.24 marked ztunnel, waypoints and the ambient APIs <b>Stable</b>. The maintainers say sidecar mode remains supported. The 1.22 beta post said ambient cut memory and CPU overhead by <b>over 90% in many cases</b>.', src: 9 },
      { when: '2025', who: 'Airbnb', title: 'Seamless Istio upgrades at scale', text: 'Airbnb described upgrading Istio across <b>tens of thousands of Pods</b> on dozens of clusters using side-by-side control-plane revisions and gradual rollout, and said it plans to explore ambient mode.', src: 10 }
    ],
    lessons: [
      'The proxy (Envoy) came first; the mesh is the <b>control plane</b> that makes a fleet of proxies manageable.',
      'Sidecars made adoption easy and operations expensive; the industry is moving to <b>per-node L4 plus optional L7</b>.',
      'Upgrades are the long-term cost: plan for <b>revisioned, gradual</b> control-plane rollouts from day one.',
      'Standard APIs (Gateway API / GAMMA) reduce lock-in between Istio, Linkerd and Cilium.'
    ],
    sources: [
      { title: 'Envoy Project Journey Report', url: 'https://www.cncf.io/cncf-envoy-project-journey/', pub: 'CNCF, 2019' },
      { title: 'What\'s a service mesh? And why do I need one?', url: 'https://www.cncf.io/blog/2017/04/26/service-mesh-critical-component-cloud-native-stack/', pub: 'William Morgan (Buoyant), CNCF blog, April 2017' },
      { title: 'Happy 7th Birthday, Istio!', url: 'https://cncf.io/blog/2024/05/24/happy-7th-birthday-istio', pub: 'Lin Sun for the Istio Steering Committee, CNCF blog, May 2024' },
      { title: 'Improving Istio Propagation Delay', url: 'https://airbnb.tech/?p=284', pub: 'The Airbnb Tech Blog' },
      { title: 'Announcing Linkerd\'s Graduation', url: 'https://linkerd.io/2021/07/28/announcing-cncf-graduation/', pub: 'Linkerd blog, July 2021' },
      { title: 'Cilium 1.12 GA: Cilium Service Mesh and other major new features', url: 'https://www.cncf.io/blog/2022/07/20/cilium-1-12-ga-cilium-service-mesh-and-other-major-new-features-for-enterprise-kubernetes/', pub: 'CNCF blog, July 2022' },
      { title: 'Introducing Ambient Mesh', url: 'https://istio.io/latest/blog/2022/introducing-ambient-mesh/', pub: 'Istio blog, September 2022' },
      { title: 'Istio has graduated within the CNCF', url: 'https://istio.io/latest/blog/2023/istio-graduates-within-cncf/', pub: 'Craig Box, Istio blog, July 2023' },
      { title: 'Gateway API v1.1: Service mesh, GRPCRoute, and a whole lot more', url: 'https://kubernetes.io/blog/2024/05/09/gateway-api-v1-1/', pub: 'Kubernetes blog, May 2024' },
      { title: 'Fast, Secure, and Simple: Istio\'s Ambient Mode Reaches General Availability in v1.24', url: 'https://istio.io/blog/2024/ambient-reaches-ga/', pub: 'Istio blog, November 2024' },
      { title: 'Seamless Istio Upgrades at Scale', url: 'https://airbnb.tech/uncategorized/seamless-istio-upgrades-at-scale/', pub: 'The Airbnb Tech Blog, 2025' },
      { title: 'Performance and Scalability', url: 'https://istio.io/docs/ops/performance-and-scalability', pub: 'Istio documentation' },
      { title: 'Say goodbye to your sidecars: Istio\'s ambient mode reaches Beta in v1.22', url: 'https://istio.io/latest/blog/2024/ambient-reaches-beta/', pub: 'Istio blog, 2024' },
      { title: 'Gateway API for Service Mesh (GAMMA)', url: 'https://gateway-api.sigs.k8s.io/docs/mesh/', pub: 'Kubernetes SIG Network' },
      { title: 'Cilium Service Mesh: everything you need to know', url: 'https://isovalent.com/blog/post/cilium-service-mesh/', pub: 'Isovalent blog' },
      { title: 'Envoy Proxy', url: 'https://www.envoyproxy.io/', pub: 'envoyproxy.io' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Mesh or libraries', '<b>Libraries</b> (Resilience4j, gRPC interceptors, Spring Cloud): no extra hop, and you can debug them inside the service', '<b>Mesh</b>: one policy for every language, enforced outside the app', 'Libraries for a few services in one language. A mesh when there are many teams, many languages, or a firm rule that every call uses mutual TLS (mTLS).'],
      ['Data-plane mode', '<b>Sidecar</b>: a proxy in each Pod, so Pods are isolated from each other; full HTTP-level (layer 7, L7) features everywhere; long proven', '<b>Ambient</b> (ztunnel + waypoint) or <b>eBPF</b>: cost per node instead of per Pod, no Pod restarts', 'Ambient or eBPF when encryption is the first goal and the fleet is big. Sidecar when nearly every service needs L7 policy, or tenants must be isolated Pod by Pod.'],
      ['Istio vs Linkerd', '<b>Istio</b>: built on Envoy, the widest feature set, has ambient mode', '<b>Linkerd</b>: its own small proxy written in Rust, fewer settings, simpler to run', 'Linkerd when "mTLS + golden metrics + retries" is the whole list. Istio when you need rich L7 rules, several clusters or virtual machines in the mesh.'],
      ['Retry owner', '<b>Mesh</b>: the same for all services, configuration only, a time limit per attempt', '<b>App</b>: knows which calls are safe to repeat and the business context', 'Mesh for reads that are safe to repeat and for connection errors. App for writes that carry an idempotency key. Never both on the same call.'],
      ['mTLS rollout', '<b>PERMISSIVE</b> first: nothing breaks', '<b>STRICT</b> immediately: secure from day one', 'PERMISSIVE per namespace while migrating, with a deadline. STRICT as soon as the plaintext metric reads zero.'],
      ['Config API', '<b>Istio custom resources</b> (VirtualService, DestinationRule): every feature', '<b>Gateway API / GAMMA</b> HTTPRoute: works across meshes', 'Gateway API for new routes. Istio resources only for features Gateway API does not have yet (outlier detection, some retry settings).']
    ]
  },
  failures: [
    { f: 'Double retries (app + mesh + gateway)', detect: 'The request rate at the called service is a multiple of the user request rate; the header <code>x-envoy-<wbr>attempt-count</code> is above 1 while the app also reports retries', fix: 'One retry owner per route. Set app <code>maxAttempts: 1</code> on routes the mesh owns. Give the mesh a low attempt count, a time limit per attempt and, where supported (Linkerd), a retry budget.' },
    { f: 'PERMISSIVE left on forever', detect: 'The connection security metric still shows plaintext; no STRICT PeerAuthentication in the root namespace', fix: 'Show the plaintext connections per namespace on a dashboard, set a deadline, switch to STRICT, and alert if plaintext comes back.' },
    { f: 'Sidecar memory grows with the cluster', detect: 'Proxy memory use rises as the cluster grows; Kubernetes kills istio-proxy containers for running out of memory (OOMKilled)', fix: 'Limit what each proxy knows with the <code>Sidecar</code> resource or discovery selectors; consider ambient mode.' },
    { f: 'Startup and shutdown order problems', detect: 'The app fails its first calls on start, because the proxy is not ready yet; batch Jobs never finish because the sidecar keeps running', fix: 'Native sidecars (Kubernetes 1.29+ init containers with <code>restartPolicy: Always</code>) or <code>holdApplication<wbr>UntilProxyStarts</code>. Ambient mode avoids the problem.' },
    { f: 'Broken traces despite the mesh', detect: 'Each hop shows up as its own trace with a single span', fix: 'Apps must copy the trace headers (traceparent or x-b3-*) from the incoming request to their outgoing calls. OpenTelemetry or Micrometer Tracing auto-instrumentation does this.' },
    { f: 'An upgrade breaks every call path', detect: 'Errors across all services right after a control-plane or proxy upgrade', fix: 'Upgrade with a second control-plane revision, one namespace at a time. Keep proxy and control-plane versions within the supported version gap.' },
    { f: 'Control plane overloaded, proxies hold old config', detect: 'istiod takes longer to send config and rejects more of it; proxies send traffic to Pods that no longer exist', fix: 'Add istiod capacity, reduce how often config changes, limit what each proxy knows, and alert on push time and on proxies that are behind.' }
  ],

  interview: [
    { q: 'What is a service mesh, and what are the data plane and control plane?', a: 'A <b>dedicated infrastructure layer</b> for traffic between services. The <b>data plane</b> is the set of proxies on the request path (Envoy sidecars, Linkerd2-proxy, ztunnel, waypoints). They encrypt, route, retry and measure every call. The <b>control plane</b> (istiod, the Linkerd control plane) watches the platform, issues certificates to each workload and pushes configuration to the proxies through APIs such as xDS (the Envoy discovery service APIs). The key property: the control plane is <b>not</b> on the request path. If it fails, traffic keeps flowing with the last configuration.', lvl: 'core' },
    { q: 'Does mTLS in a mesh give you zero trust?', a: 'Mutual Transport Layer Security (mTLS) gives you two of the pieces: <b>encryption in transit</b> and a <b>proven identity for each workload</b> (a SPIFFE ID, the standard workload name, inside a short-lived certificate). It does <b>not</b> authorize anything: an attacker who takes over a workload inside the mesh has a valid identity. You also need <b>AuthorizationPolicies</b> (deny by default, then allow by caller identity, method and path), STRICT mode so plaintext is refused, and end-user authentication at the edge, for example with a JSON Web Token (JWT). The common misreading is "mTLS on = secure".', fu: 'How do you move from PERMISSIVE mode (plaintext still accepted) to STRICT mode safely?', lvl: 'core' },
    { q: 'Sidecar, ambient or eBPF: how do they differ?', a: '<b>Sidecar</b>: one Envoy proxy per Pod. You get full HTTP-level (layer 7, L7) features everywhere and isolation per Pod. The costs: memory on every Pod, two proxy passes per hop, and Pod restarts to upgrade. <b>Istio ambient</b> (generally available (GA) in Istio 1.24, November 2024): a <b>ztunnel</b> on each node does connection-level (layer 4, L4) mutual TLS (mTLS) through HBONE tunnels (HTTP-Based Overlay Network Environment). An optional <b>waypoint</b> Envoy per namespace or service adds L7. <b>eBPF (Cilium)</b>: rules at the IP and connection levels (layer 3 and 4, L3/L4) run inside the Linux kernel through eBPF, with an Envoy per node for L7. Choose by how much traffic needs L7, and how much you care about the cost per Pod and the effort of upgrades.', lvl: 'core' },
    { q: 'Where should retries live: the app or the mesh?', a: 'In <b>one</b> place per call. Retries multiply: 3 app attempts × 3 mesh attempts = 9 calls to a failing service, and more if the gateway retries too. Rule of thumb: the <b>mesh owns</b> retries for idempotent reads (safe to repeat) and for connection-level failures (connect-failure, reset, 503 with no response), with a time limit per attempt. The <b>app owns</b> retries for writes, because only the app knows the idempotency key (the ID that lets the server spot a repeated request). Turn the other side off explicitly, for example Resilience4j <code>maxAttempts: 1</code>.', fu: 'What is the x-envoy-attempt-count header used for?', lvl: 'core' },
    { q: 'How does a mesh do a canary release?', a: 'A canary release sends a small share of traffic to a new version first. The route has weighted backends (HTTPRoute <code>backendRefs</code> weights or VirtualService weights), for example 90/10. The proxy on the calling side chooses for each request, so the split counts <b>requests</b>, not Pods, and does not depend on how many copies each version runs. A controller (Argo Rollouts, Flagger) shifts the weights based on the golden metrics (request rate, errors, duration) and rolls back by setting the weight to 0. Routing by header lets testers reach version 2 while its public weight is still 0%.', lvl: 'core' },
    { q: 'What is outlier detection and how does it relate to circuit breaking?', a: '<b>Outlier detection</b> is passive health checking. After N server errors (HTTP 5xx, or gateway errors) in a row, one copy of a service is <b>ejected</b>: removed from the load-balancing pool for a base ejection time. That time grows if it happens again, and <code>maxEjectionPercent</code> caps how many copies can be removed. What Envoy calls "circuit breaking" is different: <b>connection-pool limits</b> (maximum connections, maximum pending requests) that fail fast when exceeded. Neither is the same as a circuit breaker in the app, which knows the business fallback to use.', lvl: 'deep' },
    { q: 'If the mesh gives tracing for free, why do apps still need code?', a: 'The proxies record a span (one timed step of a trace) for each hop. But they cannot know that the <b>outgoing</b> call Orders makes to Payments belongs to the <b>incoming</b> request Orders is serving. The app must copy the trace context (<code>traceparent</code> or <code>x-b3-*</code>, plus <code>x-request-id</code>) from the incoming request to its outgoing requests. Instrumentation libraries (OpenTelemetry, Micrometer Tracing in Spring Boot 3) do it automatically if you use their HTTP clients.', lvl: 'core' },
    { q: 'What does a mesh cost? How would you size it?', a: 'Four costs. <b>Latency</b>: two proxy passes per hop in sidecar mode, often under a millisecond each for the typical request (50th percentile, p50) and more for the slowest 1% (99th percentile, p99). <b>Resources</b>: Istio measured about 0.20 virtual CPU cores (vCPU) and 60 MB per sidecar at 1,000 requests per second, and memory grows with the size of the configuration. <b>Operations</b>: a tier-0 system (one every call depends on) with its own upgrades, custom resource definitions (CRDs) and on-call rota. And the <b>blast radius of an upgrade</b>. I size it as Pods × memory and CPU per proxy, compare that with ambient mode (cost per node), and benchmark p99 with real payloads before committing.', lvl: 'deep' },
    { q: 'When would you NOT use a service mesh?', a: 'When there are few services or one language: libraries are cheaper and easier to debug. When no platform team can own the upgrades. When latency budgets are so tight that a millisecond matters. For workloads the mesh handles poorly, such as heavy User Datagram Protocol (UDP) traffic and some stateful protocols. And when the real need is <b>north-south</b> routing or authentication (traffic from outside users coming in): an API gateway or ingress solves that. Say: "I start from the requirement (a rule that every call uses mutual TLS (mTLS), one policy across languages, canaries) and adopt the smallest data plane that meets it."', lvl: 'core' },
    { q: 'How do you upgrade a mesh across hundreds of services safely?', a: 'Run the new control plane as a <b>revision</b> beside the old one. Label one low-risk namespace to use the new revision, restart its Pods (in sidecar mode) and watch the golden metrics (request rate, errors, duration). Then move namespaces over in waves. Keep proxy versions within the supported version gap from the control plane, and keep a way back (relabel and restart). Ambient mode changes the unit of the rollout to nodes (ztunnel) and namespaces (waypoints). Airbnb described this revision-based approach for tens of thousands of Pods.', lvl: 'deep' },
    { q: 'What is Gateway API / GAMMA and why should an architect care?', a: 'Gateway API is the Kubernetes successor to Ingress, with resources split by role (GatewayClass, Gateway, HTTPRoute). <b>GAMMA</b> (Gateway API for Mesh Management and Administration) extends it to mesh traffic: an HTTPRoute whose <code>parentRef</code> is a <b>Service</b> configures routing between services (east-west). It became generally available (GA) in version 1.1 (May 2024). Writing routes against a standard API reduces lock-in to the custom resource definitions (CRDs) of one mesh, and the same skills cover both ingress and mesh.', lvl: 'deep' },
    { q: 'You must convince leadership to adopt (or not adopt) a mesh. How?', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S (situation):</b> 120 services in four languages. An audit required encryption in transit within two quarters. <b>T (task):</b> recommend an approach, with its cost and risk. <b>A (action):</b> compared libraries (four implementations, about 9 months) with Istio ambient mode (connection-level (L4) mutual TLS (mTLS) without restarts, and waypoints only for the 15 services that needed canaries). Ran a two-week pilot on two namespaces, measuring the added delay for the slowest 1% of requests (p99: +0.6 ms) and the memory per node. Wrote an architecture decision record (ADR) naming the platform team as owner, with a rule for who owns retries and an upgrade plan based on revisions. <b>R (result):</b> 100% mTLS in 10 weeks, verified by the connection-security metric. Incidents from double retries dropped, because ownership was explicit.', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Istio: STRICT mTLS mesh-wide + default-deny AuthorizationPolicy', lang: 'yaml',
      code: `# Mesh-wide: refuse plaintext between workloads
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: default
  namespace: istio-system        # root namespace = mesh-wide
spec:
  mtls:
    mode: STRICT
---
# Payments: an ALLOW policy denies everything it does not match
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: payments-allow-orders
  namespace: shop
spec:
  selector:
    matchLabels:
      app: payments
  action: ALLOW
  rules:
  - from:
    - source:
        principals: ["cluster.local/ns/shop/sa/orders"]
    to:
    - operation:
        methods: ["POST"]
        paths: ["/charges", "/charges/*"]`,
      note: 'Principals come from the caller\'s mTLS certificate, so this only works with mTLS on; a plaintext caller has no principal and is denied. Path rules need L7: in ambient mode they require a <b>waypoint</b> for payments (ztunnel enforces only L4 rules).'
    },
    {
      title: 'Canary 90/10 with timeout, retries and outlier detection', lang: 'yaml',
      code: `apiVersion: networking.istio.io/v1
kind: VirtualService
metadata: { name: payments, namespace: shop }
spec:
  hosts: [payments]
  http:
  - timeout: 2s                       # whole request, all attempts
    retries:
      attempts: 2                     # mesh owns retries for this route
      perTryTimeout: 600ms
      retryOn: connect-failure,refused-stream,reset,unavailable,503
    route:
    - destination: { host: payments, subset: v1 }
      weight: 90
    - destination: { host: payments, subset: v2 }
      weight: 10
---
apiVersion: networking.istio.io/v1
kind: DestinationRule
metadata: { name: payments, namespace: shop }
spec:
  host: payments
  trafficPolicy:
    outlierDetection:
      consecutive5xxErrors: 5
      interval: 10s
      baseEjectionTime: 30s
      maxEjectionPercent: 50
  subsets:
  - { name: v1, labels: { version: v1 } }
  - { name: v2, labels: { version: v2 } }`,
      note: 'Portable alternative (GAMMA): an <code>HTTPRoute</code> with <code>parentRefs: [{group: "", kind: Service, name: payments}]</code>, two <code>backendRefs</code> with weights 90/10 pointing at <code>payments-v1</code> / <code>payments-v2</code> Services, and <code>timeouts.request: 2s</code>. HTTPRoute retries are still experimental in Gateway API, so many teams keep retries in vendor CRDs for now.'
    },
    {
      title: 'Spring Boot 3: let the mesh retry, keep trace headers flowing', lang: 'yaml',
      code: `# application.yml (Spring Boot 3.x, Resilience4j 2.x, Micrometer Tracing)
resilience4j:
  retry:
    instances:
      payments:
        max-attempts: 1               # mesh owns retries for this route: no app retry
  timelimiter:
    instances:
      payments:
        timeout-duration: 2500ms      # slightly above the mesh's 2s route timeout
  circuitbreaker:
    instances:
      payments:                       # app breaker kept: it owns the business fallback
        failure-rate-threshold: 50
        minimum-number-of-calls: 20
        wait-duration-in-open-state: 10s

management:
  tracing:
    sampling:
      probability: 0.1
    propagation:
      type: w3c,b3                    # read and write traceparent and x-b3-* headers
# Build clients from the auto-configured RestClient.Builder / WebClient.Builder,
# so Micrometer copies trace context from the inbound request to outbound calls.`,
      note: 'Requires <code>micrometer-tracing-<wbr>bridge-otel</code> (or <code>-brave</code>) on the classpath. A <code>new RestTemplate()</code> created by hand is <b>not</b> instrumented and breaks the trace at that hop. The app timeout sits just above the mesh timeout so the mesh decides first.'
    },
    {
      title: 'Spring Boot: what the app still does inside the mesh', lang: 'java',
      code: `// With a sidecar, the app calls plain http://payments: the mesh adds mTLS,
// retries and timeouts. No keystore, no retry loop. The app's one job is to
// forward context headers so Envoy and the tracer can join the hops.
@Configuration
class PaymentsClientConfig {
  private static final List<String> FORWARD = List.of("x-request-id");  // Envoy's correlation id

  @Bean   // Boot's builder is instrumented: Micrometer adds traceparent itself
  RestClient paymentsClient(RestClient.Builder builder) {
    return builder
        .baseUrl("http://payments.payments.svc.cluster.local:8080")    // mesh upgrades to mTLS
        .requestInterceptor((request, body, execution) -> {
          if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            HttpServletRequest inbound = attrs.getRequest();
            for (String name : FORWARD) {
              String value = inbound.getHeader(name);
              if (value != null && request.getHeaders().getFirst(name) == null) {
                request.getHeaders().set(name, value);
              }
            }
          }
          return execution.execute(request, body);
        })
        .build();
  }
}

@Service
class PaymentsGateway {
  private final RestClient payments;
  PaymentsGateway(RestClient paymentsClient) { this.payments = paymentsClient; }

  ChargeResult charge(ChargeRequest req) {      // one attempt: the mesh owns retries
    return payments.post().uri("/charges").body(req).retrieve().body(ChargeResult.class);
  }
}`,
      note: 'Istio needs the app to copy <code>x-request-id</code> and the trace headers from inbound to outbound calls; Micrometer handles <code>traceparent</code>, the interceptor handles the rest. Request attributes are thread-bound, so copy them yourself before going async.'
    }
  ],

  related: ['zero-trust', 'container-patterns', 'resiliency-patterns', 'observability-pillars', 'deployment-strategies', 'sd:api-gateway']
});
})();
