(function () {
  // Staleness model: an instance dies silently. The registry notices after `miss` missed heartbeats,
  // then clients notice after their next cache refresh. Until then 1/N of requests go to the dead instance.
  const win = (v) => v.hb * Math.round(v.miss) + v.refresh;
  const fmtS = (s) => (s >= 120 ? (s / 60).toFixed(1) + ' min' : Math.round(s) + ' s');
  const big = (x) => (x >= 100 ? Math.round(x).toLocaleString('en-US') : x >= 10 ? x.toFixed(0) : x.toFixed(1));

  SD.register({
    slug: 'ms-discovery-config-security',
    domain: 10,
    title: 'Service Discovery, Config & Service-to-Service Trust',
    examples: 'Kubernetes DNS, Consul, SPIFFE, Envoy',
    tagline: 'Three questions every service asks at runtime: <b>where is the other service</b> right now, <b>what are my settings and secrets</b>, and <b>who is really calling me</b>. The answers are a registry with health checks, a central config and secret store, and short-lived workload identities with audience-scoped tokens.',
    tldr: {
      problem: 'A system built from many small services runs each service as several copies, called <b>instances</b>. Instances are started and stopped all day, so their network addresses keep changing and cannot be written in a file. Settings and passwords differ per environment and must change without a rebuild. And inside the network, "the request came from our own subnet" proves nothing about who is calling.',
      idea: '<b>Discovery:</b> a <b>registry</b> keeps a live list of the instances of each service. Instances register (or the platform registers them), <b>health checks</b> remove broken ones, and callers look up a name instead of an address. <b>Config:</b> settings and secrets live outside the built program and are delivered when it runs. <b>Trust:</b> each running service gets a short-lived cryptographic identity. Calls use <b>mutual TLS (mTLS)</b>: Transport Layer Security (TLS), the encryption behind HTTPS, with a certificate shown by both sides. The identity of the user travels as a token <b>scoped to the one service</b> that should accept it.',
      insight: 'All three are <b>copies of a truth that keeps changing</b>, so the design question is always the same: <b>how out of date (stale) can the copy be, and what happens when it is wrong?</b> A dead instance keeps receiving requests until the health check notices. A leaked credential is useful to a thief for as long as it stays valid. A bad setting reaches every instance as fast as your rollout allows.',
      numbers: [
        { v: '30 s / 90 s', l: 'Eureka defaults: an instance sends an "I am alive" signal (a heartbeat) every 30 s, and is removed after 90 s without one (as documented for Spring Cloud Netflix)' },
        { v: '1 / N', l: 'share of requests sent to one dead instance out of N until it is removed (math)' },
        { v: 'Jan 2020', l: 'RFC 8693, OAuth 2.0 Token Exchange, published. An RFC (Request for Comments) is a standard document of the Internet Engineering Task Force (IETF)' }
      ]
    },

    intro: {
      what: 'In a <b>microservice</b> system, one application is split into many small programs called <b>services</b>, for example Orders and Payments. They call each other over the network. Each service runs as several copies, called <b>instances</b>, so it survives a crash and can handle more load. Instances are created and destroyed automatically, and every new one gets a new network address.<br><br>This raises three questions that every service must answer while it runs.<br><br><b>1. Where is the other service right now?</b> This is <b>service discovery</b>: finding a live instance of another service by <b>name</b>. A <b>service registry</b> keeps the live list of instances and their addresses. A <b>health check</b> is a small test request sent to each instance every few seconds. An instance that fails it is taken off the list.<br><br><b>2. What are my settings and secrets?</b> This is <b>central configuration</b>. Settings (a timeout, an address) and secrets (a database password) are kept in a store outside the program and handed to it when it starts or while it runs. The same built program can then run in test and in production.<br><br><b>3. Who is really calling me?</b> This is <b>service-to-service trust</b>. Each running service, called a <b>workload</b>, gets a certificate that states its name and expires after hours. With <b>mutual TLS (mTLS)</b> both sides of a connection show their certificate, so each knows which service the other is. The user is carried separately, as a signed <b>token</b> that names the one service allowed to accept it.<br><br>Why it matters: all three answers are copies that can be out of date. A stale address sends requests to a dead instance. A stale secret is a stolen password that still works. So for each one you must decide how old the copy may get and what happens when it is wrong.',
      analogy: {
        icon: '🏢',
        title: 'A large office building',
        text: 'You do not memorise which desk a colleague sits at; you ask reception, which keeps a live list of who is in today. That is discovery with health checks. Your badge is issued by security, expires tonight, and opens only the rooms you need. That is a workload identity and a scoped token. The building rules are posted centrally, not printed inside each employee\'s notebook. That is central config. Unlike an office, software asks reception thousands of times a second, so it keeps a short-lived copy of the list, and that copy can be out of date.'
      },
      problem: 'The Orders service must call Payments. Payments runs as <b>five instances</b>, and their addresses change on every deploy. Follow one bad minute.<br><br><b>Finding:</b> one Payments instance crashes. It cannot announce that it died. If Orders spreads its calls evenly over the five addresses it knows, <b>one call in five (20%) fails</b> until something removes the dead address. With a registry that expects a heartbeat every 30 s and removes an instance after 90 s of silence (the Eureka defaults), that can last a minute and a half, plus the time until Orders refreshes its own copy of the list.<br><br><b>Settings:</b> Orders also needs the database password. If the password is built into the program, changing it means rebuilding and redeploying every service that uses it.<br><br><b>Trust:</b> Payments must be sure the caller is really Orders acting for a real customer, and not a hacked reporting job on the same network.<br><br>The question is: <b>how does a service find a healthy peer, get its settings, and prove who it is, when everything keeps moving?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Addresses and passwords in a properties file',
          text: 'Orders has the Payments address and an API key (a shared password) in its config file. The file is built into the <b>image</b>, the packaged program that gets deployed. Payments accepts any request that carries the key. <b>This works while you have two servers that rarely change.</b> It stops working as soon as addresses change on their own or a second team shares the network.',
          scene: {
            nodes: [
              { id: 'ord', label: 'Orders', sub: 'payments=10.0.3.7', kind: 'service', at: [70, 110] },
              { id: 'p1', label: 'Payments A', sub: '10.0.3.7', kind: 'service', at: [350, 40] },
              { id: 'p2', label: 'Payments B', sub: '10.0.3.8', kind: 'service', at: [350, 180] }
            ],
            edges: [{ from: 'ord', to: 'p1' }, { from: 'ord', to: 'p2', dashed: true }],
            flow: ['ord>p1'],
            badges: { ord: ['key in image', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'The address moved and the key leaked',
          text: 'A deploy replaces Payments A with a new instance at a new address. Orders keeps calling the old address and fails until someone edits the file and redeploys. The API key is in every image and never changes, so a hacked job on the same network can <b>call Payments as if it were Orders</b>. <b>This is the problem:</b> a fixed address goes stale within minutes, and a fixed shared key proves only that the caller has the key, not who the caller is.',
          scene: {
            nodes: [
              { id: 'ord', label: 'Orders', sub: 'calls 10.0.3.7', kind: 'service', at: [70, 40] },
              { id: 'bad', label: 'Reporting job', sub: 'compromised', kind: 'service', at: [70, 180] },
              { id: 'p1', label: 'Payments A', sub: 'gone', kind: 'service', at: [350, 40] },
              { id: 'p2', label: 'Payments C', sub: 'new: 10.0.5.2', kind: 'service', at: [350, 180] }
            ],
            edges: [{ from: 'ord', to: 'p1' }, { from: 'bad', to: 'p2' }],
            flow: ['ord>p1', 'bad>p2'],
            err: ['p1', 'bad'], warn: ['ord'],
            badges: { p1: ['connection refused', 'err'], bad: ['has the key', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'Look up by name, prove identity per call',
          text: 'Orders asks for <code>payments</code> by <b>name</b>. A registry, kept up to date by health checks, answers with live instances only. Each workload holds a <b>short-lived certificate</b> issued by the platform, so both sides prove who they are with mutual TLS. Settings and secrets come from a central store when the program runs. <b>This is the fix because</b> nothing that changes is fixed in the program any more: addresses, passwords and identities are all looked up or issued fresh. <b>Choose something simpler</b> (one DNS name and a load balancer) when you have a handful of long-lived servers run by one team.',
          scene: {
            nodes: [
              { id: 'reg', label: 'Registry', sub: 'name → live copies', kind: 'store', at: [210, 0] },
              { id: 'ord', label: 'Orders', sub: 'cert: orders', kind: 'service', at: [70, 110] },
              { id: 'p2', label: 'Payments C', sub: 'cert: payments', kind: 'service', at: [350, 110] },
              { id: 'ca', label: 'Identity CA', sub: 'certs for hours', kind: 'policy', at: [70, 220] },
              { id: 'cfg', label: 'Config store', sub: 'settings + secrets', kind: 'store', at: [350, 220] }
            ],
            edges: [{ from: 'ord', to: 'reg' }, { from: 'p2', to: 'reg', dashed: true }, { from: 'ord', to: 'p2' }, { from: 'ca', to: 'ord', dashed: true }, { from: 'cfg', to: 'p2', dashed: true }],
            flow: ['p2>reg', 'ord>reg', 'ord>p2'],
            ok: ['ord', 'p2'],
            badges: { p2: ['mTLS: caller = orders', 'ok'], reg: ['healthy only', 'ok'] }
          }
        }
      ],
      usedBy: ['Kubernetes (Services, CoreDNS, ConfigMaps, Secrets)', 'Netflix Eureka (client-side discovery)', 'HashiCorp Consul and Vault', 'Envoy and Istio (xDS, mTLS)', 'SPIFFE / SPIRE (the SPIFFE Runtime Environment) workload identity', 'Google (Application Layer Transport Security (ALTS), BeyondProd)'],
      whenToUse: [
        'Instances are <b>created and destroyed automatically</b> (autoscaling, rolling deploys, containers)',
        'The same build must run in <b>several environments</b> with different settings and secrets',
        'More than one team\'s code runs on the same network, so <b>network location is not enough</b> to trust a caller'
      ],
      whenNot: [
        'A handful of long-lived servers behind one load balancer: a DNS record and the load balancer\'s health check are enough',
        'You already run a <a href="service-mesh.html">service mesh</a>: it provides discovery, mTLS and identity; do not also build them into every service',
        'User login and consent flows: that is <a href="iam-oauth-oidc.html">OAuth and OpenID Connect (OIDC)</a>; this page covers what happens after the token exists'
      ],
      glossary: [
        { term: 'Instance (pod)', def: 'One running copy of a service. In Kubernetes a copy is called a pod. A service usually runs several.' },
        { term: 'Service registry', def: 'A live database of which instances of each service exist and where they are.' },
        { term: 'Heartbeat and lease', def: 'A heartbeat is an "I am alive" message an instance sends to the registry every few seconds. The lease is how long the registry keeps an instance listed without hearing one.' },
        { term: 'Health check (readiness probe)', def: 'A periodic test of an instance. An instance that fails is taken out of the list but is not killed. Kubernetes calls the "can you take traffic?" test a readiness probe.' },
        { term: 'Client-side discovery', def: 'The caller fetches the list of instances and picks one itself.' },
        { term: 'Server-side discovery', def: 'The caller sends to one stable address; a load balancer or proxy picks the instance.' },
        { term: 'Virtual IP (VIP)', def: 'One stable address that stands in front of all instances of a service. It never changes when instances do.' },
        { term: 'Outlier detection (passive health check)', def: 'A proxy watches real requests and stops sending to an instance after a few errors in a row. It reacts in milliseconds, without waiting for the registry.' },
        { term: 'Sidecar proxy', def: 'A small network proxy that runs next to each instance and handles its calls: finding instances, balancing, encryption. Envoy is a common one.' },
        { term: 'Config and secrets', def: 'Config is a non-secret setting such as a timeout. A secret is a value that must stay private, such as a password or a key.' },
        { term: 'Workload identity', def: 'A cryptographic identity given to a running service by the platform, not a secret a human configured.' },
        { term: 'Certificate and certificate authority (CA)', def: 'A certificate is a signed document that says "this key belongs to this name". The certificate authority is the trusted party that signs it.' },
        { term: 'Mutual TLS (mTLS)', def: 'Transport Layer Security (TLS) where both sides present a certificate, so each knows who the other is. Ordinary TLS, as in HTTPS, only proves the server.' },
        { term: 'SPIFFE ID', def: 'A standard name for a workload, written as a URI: spiffe://trust-domain/path. SPIFFE stands for Secure Production Identity Framework For Everyone.' },
        { term: 'Audience-scoped token', def: 'A token whose audience claim names the one service allowed to accept it, so it is useless anywhere else.' },
        { term: 'Token exchange', def: 'Swapping the token a service received for a new, short-lived one that only the next service accepts (RFC 8693).' }
      ]
    },

    requirements: {
      functional: [
        '<b>Call by name, never by address</b>: addresses are resolved at runtime',
        '<b>Only healthy instances receive traffic</b>: readiness decides membership, and callers still retry elsewhere',
        '<b>Config and secrets live outside the image</b>: one build runs in every environment',
        '<b>Every workload has its own identity</b>, issued automatically and short-lived',
        '<b>Authenticate both ends of every call</b> (mTLS) and decide what a caller may do from its identity, not from its IP address',
        '<b>Propagate the user\'s identity explicitly</b>, as a token scoped to the next service only'
      ],
      nonFunctional: [
        'A dead instance stops receiving traffic within seconds (<em>example target</em>: &lt; 10 s)',
        'Zero failed requests during a planned rolling deploy (the instance removes itself from the list before it stops; this is called graceful deregistration)',
        'Discovery keeps working from cache when the registry is down',
        'Certificates and tokens live hours or minutes, not months; rotation needs no human',
        'A config change reaches the fleet in a staged way and can be rolled back in one step',
        'Every secret read and every denied call is in an audit log'
      ],
      outOfScope: [
        '<b>Hard-coded addresses</b> or IPs in config files',
        '<b>Secrets in images, repos or plain environment files</b> shared across services',
        '<b>Trusting the network</b>: "it is inside our private cloud network, the virtual private cloud (VPC), so it is us"',
        '<b>Forwarding the user\'s original token everywhere</b>, so any service can replay it to any other',
        '<b>One shared API key</b> for all internal calls'
      ]
    },

    calculator: {
      intro: 'This models one bad moment: an instance of the called service <b>crashes without saying goodbye</b>. Two timers decide how long it keeps receiving requests. First the registry must miss several <b>heartbeats</b> (the "I am alive" signals) before it removes the instance. Then the caller must <b>refresh its own copy</b> of the list. Until both happen, the dead instance still gets its share of requests, and those fail. Look at the first three results: lower is better. Try this: set the caller refresh to 0 (changes are pushed to the caller at once) and watch the window shrink from 60 s to 30 s. The last input is separate: it shows how long a stolen certificate or password keeps working.',
      inputs: [
        { id: 'n', label: 'Instances of the called service', help: 'How many copies of the service are running. With more copies, one dead copy receives a smaller share of the requests.', min: 2, max: 200, value: 10, log: true },
        { id: 'hb', label: 'Seconds between heartbeats (or health checks)', help: 'How often each instance tells the registry it is alive, or how often the platform tests it. Shorter finds a crash sooner and costs more registry work.', min: 1, max: 60, value: 10, unit: 's' },
        { id: 'miss', label: 'Missed checks before removal', help: 'How many checks in a row must fail before the instance is taken off the list. Fewer is faster, but one lost message can then remove a healthy instance.', min: 1, max: 5, value: 3 },
        { id: 'refresh', label: 'Caller\'s list refresh interval (0 = pushed)', help: 'How often the caller fetches a fresh copy of the instance list. 0 means the registry pushes every change to the caller at once. Lower is better.', min: 0, max: 60, value: 30, unit: 's' },
        { id: 'rps', label: 'Requests per second to the service', help: 'How busy the called service is. More traffic means more failed requests in the same window.', min: 10, max: 100000, value: 2000, log: true, fmt: 'num' },
        { id: 'ttl', label: 'Certificate or credential lifetime', help: 'How long a certificate, token or password stays valid after it is issued. Shorter is safer, and needs automatic renewal.', min: 1, max: 2160, value: 24, unit: 'h', log: true }
      ],
      outputs: [
        { label: 'Longest time a crashed instance keeps receiving requests', help: 'Heartbeat interval × missed checks, plus the caller refresh interval. Lower is better.', fmt: 'raw', f: (v) => fmtS(win(v)) },
        { label: 'Share of requests that fail during that time (no retries)', help: 'One dead instance out of N gets 1/N of the requests. Lower is better; a retry on another instance brings it close to zero.', fmt: 'pct', f: (v) => 1 / Math.round(v.n) },
        { label: 'Requests sent to the dead instance per crash', help: 'Requests per second ÷ instances × the window above. Each one is an error unless the caller retries. Lower is better.', fmt: 'raw', f: (v) => big(v.rps / Math.round(v.n) * win(v)) },
        { label: 'Registry updates caused by heartbeats', help: 'Instances ÷ heartbeat interval. This is the price of a short interval: lower is cheaper.', fmt: 'raw', f: (v) => big(Math.round(v.n) / v.hb) + ' / s for this service' },
        { label: 'Certificate renewals per day (renewed at half the lifetime)', help: 'How much work the certificate issuer does. It rises as lifetimes get shorter, which is why renewal must be automatic.', fmt: 'raw', f: (v) => big(Math.round(v.n) * 24 / (v.ttl / 2)) + ' / day' },
        { label: 'How long a stolen credential stays usable (worst case)', help: 'A thief can use a stolen certificate or password until it expires. Lower is better.', fmt: 'raw', f: (v) => (v.ttl >= 48 ? (v.ttl / 24).toFixed(0) + ' days' : v.ttl + ' h') }
      ],
      note: '<b>How the numbers are worked out.</b> A crashed instance sends no goodbye, so the registry removes it only after <i>interval × missed checks</i>. A caller that keeps its own copy of the list adds its refresh interval on top. Requests are assumed to be spread evenly, so 1/N of them go to the dead instance. Renewing a certificate at half its lifetime is a common default, used here as an <em>assumption</em>. <b>What to notice:</b> even with fast settings the window is seconds long, and thousands of requests fit into it. This is why callers also need a <b>retry on another instance</b> and <b>outlier detection</b> (the proxy stops using an instance after a few errors in a row). Both act in milliseconds, long before the registry catches up. A planned shutdown should remove itself from the list first and then needs none of this.'
    },

    api: [
      { m: 'YAML', p: 'Kubernetes Service + readinessProbe', d: 'The Service gives a stable name (<code>payments.shop.svc.cluster.local</code>) and a virtual IP (VIP): one address in front of all instances. The readiness probe decides which pods are in its endpoints. A <b>headless</b> Service (<code>clusterIP: None</code>) returns the pod IPs instead, so the caller can balance between them itself.' },
      { m: 'HTTP', p: 'Consul: register a service', d: 'Self-registration in a registry: name, address, port, tags and a <b>health check</b> (an HTTP request, a gRPC request, or a time-to-live (TTL) that the service must keep renewing). Eureka is similar: register, then renew the lease with heartbeats.' },
      { m: 'POLICY', p: 'AuthorizationPolicy: who may call Payments', d: 'Allow <code>POST /payments</code> only from the Orders workload identity (its SPIFFE ID, tied to the <code>orders</code> service account). Default deny. The rule names an identity, never an IP range.' },
      { m: 'POST', p: '/oauth2/token (RFC 8693 token exchange)', d: '<code>grant_type</code> = the token-exchange identifier (a fixed string, a Uniform Resource Name), <code>subject_token</code> = the user\'s token, <code>audience=payments</code>, <code>scope=payments:charge</code>. Returns a short-lived token only Payments accepts.' },
      { m: 'YAML', p: 'Config and secret references', d: 'ConfigMap for non-secret settings; secrets pulled from a secret manager (Vault, or a cloud store backed by a key management service (KMS)) by reference, mounted as files so they can rotate without a restart. Detail on the <a href="secrets-kms.html">secrets page</a>.' },
      { m: 'ADR', p: 'ADR: service identity and internal authentication', d: 'An architecture decision record (ADR) that states: the trust domain name, how identities map to service accounts, certificate lifetime, the mTLS mode and the migration (permissive, where plain connections are still accepted, → strict), which token carries the user, and in which order services switch to "deny unless allowed".' }
    ],
    dataModel: [
      { name: 'service_instance (registry entry)', store: 'Registry: Kubernetes EndpointSlice · Consul · Eureka', fields: [['service', 'text', 'pk'], ['instance_id', 'text', 'pk'], ['address', 'ip:port'], ['status', 'ready | not_ready | draining'], ['zone', 'text', 'idx'], ['last_heartbeat', 'timestamptz'], ['metadata', 'version, weight']], note: 'In Kubernetes the platform writes this from the pod\'s readiness. In Consul or Eureka the instance (or an agent beside it) registers and heartbeats.' },
      { name: 'X.509-SVID (workload certificate)', store: 'In memory in the workload or its proxy', fields: [['uri_san', 'spiffe://shop.example/ns/shop/sa/orders', 'pk'], ['not_after', 'now + hours'], ['issuer', 'trust domain CA'], ['private_key', 'never leaves the node']], note: 'The identity is the URI in the certificate\'s subject alternative name. It is renewed automatically well before expiry.' },
      { name: 'Internal access token: JSON Web Token (JWT) claims', store: 'Authorization header, per request', fields: [['iss', 'token service URL'], ['sub', 'user id', 'idx'], ['aud', 'payments', 'idx'], ['scope', 'payments:charge'], ['exp', 'now + 5 min'], ['act', '{ sub: orders } (who acts for the user)']], note: 'Payments rejects any token whose <code>aud</code> is not itself. <code>act</code> is the RFC 8693 actor claim: the service acting on the user\'s behalf.' },
      { name: 'config_entry', store: 'Config store: ConfigMap · Consul KV (key-value store) · Git', fields: [['service', 'text', 'pk'], ['key', 'text', 'pk'], ['value', 'text'], ['version', 'int'], ['rollout', 'canary % | zone'], ['changed_by', 'text'], ['changed_at', 'timestamptz']], note: 'Config is code: versioned, reviewed, validated before rollout, and staged like a deploy.' }
    ],

    architecture: {
      title: 'Find a healthy peer, load settings, prove identity',
      nodes: [
        { id: 'sts', label: 'Token service', sub: 'OAuth token exchange', kind: 'policy', wide: [90, 40], tall: [70, 0], tip: 'Swaps the user\'s incoming token for a short-lived one whose audience is the next service only (RFC 8693).' },
        { id: 'dns', label: 'Cluster DNS', sub: 'CoreDNS', kind: 'compute', wide: [290, 40], tall: [210, 0], tip: 'Answers payments.shop.svc.cluster.local with the Service\'s virtual IP, or with all pod IPs for a headless Service.' },
        { id: 'reg', label: 'Service registry', sub: 'K8s API · Consul', kind: 'store', wide: [490, 40], tall: [350, 0], tip: 'The live list of instances per service. In Kubernetes: EndpointSlices written from pod readiness. Elsewhere: Consul or Eureka with heartbeats.' },
        { id: 'cfg', label: 'Config store', sub: 'ConfigMap · Consul KV', kind: 'store', wide: [90, 170], tall: [70, 105], tip: 'Non-secret settings per environment, versioned. Delivered as files or watched at runtime.' },
        { id: 'orders', label: 'Orders', sub: 'caller', kind: 'service', wide: [290, 170], tall: [210, 105], tip: 'Calls Payments by name. Holds its own short-lived certificate and the user\'s token for this request.' },
        { id: 'lb', label: 'Service VIP', sub: 'kube-proxy · Envoy', kind: 'edge', wide: [490, 170], tall: [350, 105], tip: 'Server-side discovery: one stable address in front of the instances. Gets the endpoint list pushed from the registry.' },
        { id: 'ca', label: 'Identity CA', sub: 'SPIRE · mesh CA', kind: 'policy', wide: [490, 310], tall: [70, 210], tip: 'Verifies what a workload is (node and pod attestation) and issues it a certificate carrying its SPIFFE ID, valid for hours.' },
        { id: 'payA', label: 'Payments A', sub: 'ready', kind: 'service', wide: [690, 100], tall: [210, 210], tip: 'Checks the caller\'s certificate identity, then the token\'s audience and scope, before doing any work.' },
        { id: 'payB', label: 'Payments B', sub: 'ready', kind: 'service', wide: [690, 240], tall: [350, 210], tip: 'A second instance. When it fails its readiness check it leaves the endpoint list.' },
        { id: 'sec', label: 'Secret manager', sub: 'Vault · cloud KMS', kind: 'store', wide: [890, 100], tall: [210, 315], tip: 'Holds database passwords and API keys, or issues short-lived ones on demand. Access is by workload identity and audited.' },
        { id: 'health', label: 'Health checks', sub: 'readiness probes', kind: 'compute', wide: [890, 240], tall: [350, 315], tip: 'The kubelet (or the registry agent) probes each instance. Failing readiness removes it from the list without killing it.' }
      ],
      edges: [
        { from: 'orders', to: 'dns' },
        { from: 'dns', to: 'reg', dashed: true },
        { from: 'reg', to: 'lb', dashed: true },
        { from: 'orders', to: 'lb' },
        { from: 'lb', to: 'payA' },
        { from: 'lb', to: 'payB' },
        { from: 'orders', to: 'sts' },
        { from: 'cfg', to: 'orders', dashed: true },
        { from: 'ca', to: 'orders', dashed: true },
        { from: 'ca', to: 'payA', dashed: true },
        { from: 'sec', to: 'payA', dashed: true },
        { from: 'health', to: 'payA', dashed: true },
        { from: 'health', to: 'payB', dashed: true }
      ]
    },

    scenarios: [
      {
        id: 'find', title: 'Normal day: find a service by name and call it', tone: 'ok',
        steps: [
          { text: 'Payments starts as two copies. In Kubernetes (K8s) one running copy is called a <b>pod</b>. The platform tests each pod with a <b>readiness probe</b>: a small request that asks "can you take traffic?". When the probe passes, the pod is added to the <b>endpoint list</b>, the registry\'s list of live addresses for the name <code>payments</code>.', status: 'correct', flow: [['health>payA', 'health>payB']], nodes: ['reg'], ok: ['payA', 'payB'], badges: { reg: ['2 endpoints', 'ok'] } },
          { text: 'Orders calls <code>http://payments</code>. Cluster DNS, the name lookup service inside the cluster, turns the name into the Service\'s <b>virtual IP (VIP)</b>: one stable address that stands in front of all the pods. This address never changes, so it is safe for Orders to remember it.', status: 'correct', flow: ['orders>dns', 'dns>reg'], badges: { dns: 'payments → 10.96.4.17' } },
          { text: 'This is <b>server-side discovery</b>: something on the network side picks the instance. The registry pushes the endpoint list to a proxy on the node, and the proxy picks a ready pod. Orders knows nothing about individual instances. This is the simplest set-up for the caller.', status: 'correct', flow: ['reg>lb', 'orders>lb', 'lb>payA'], ok: ['payA'], badges: { lb: 'picks a ready pod' } },
          { text: 'One catch. A plain virtual IP picks a pod once per <b>connection</b>, not once per request. gRPC, a common way for services to call each other, keeps one HTTP/2 connection open and sends every request over it. So all of them land on the same pod, and the other pod sits idle. This is a problem.', status: 'problem', flow: ['orders>lb', 'lb>payA', 'orders>lb', 'lb>payA'], warn: ['payA'], badges: { payA: ['all the traffic', 'warn'], payB: 'idle' }, tone: 'warn' },
          { text: '<b>Choose a name plus a virtual IP as the default</b>: callers stay simple and it works in any language. <b>Choose per-request balancing</b> when callers hold long-lived connections such as gRPC: either a headless Service with balancing inside the caller, or a proxy such as Envoy that understands single HTTP requests (a layer 7 (L7) proxy; a plain virtual IP works at layer 4 (L4) and only sees connections).', status: 'choose', nodes: ['lb', 'orders'], badges: { lb: ['default: name + VIP', 'info'] } }
        ]
      },
      {
        id: 'client', title: 'Other option: the caller keeps the list itself (client-side discovery)', tone: 'info',
        steps: [
          { text: 'In <b>client-side discovery</b> the caller holds the list of instances. With a <b>headless</b> Service, DNS returns every pod address instead of one virtual IP. With the registries Eureka or Consul, a library inside the caller fetches the instance list.', flow: ['orders>dns', 'dns>reg'], hidden: ['lb'], badges: { orders: 'cached: A, B' } },
          { text: 'Orders now picks an instance for <b>every request</b> itself: in turn (round robin), the least busy, or one in its own zone first. The gain: no extra network hop, and full control. The cost: this logic must be written and kept correct in <b>every programming language</b> your services use.', status: 'tradeoff', flow: ['orders>payA', 'orders>payB', 'orders>payA'], hidden: ['lb'], ok: ['payA', 'payB'] },
          { text: 'The list in Orders is a <b>cache</b>: a local copy. Orders refreshes it on a timer or gets changes pushed. If the registry goes down, Orders keeps using the last list it has. This is the correct behaviour: a registry outage should not stop traffic between healthy services.', status: 'correct', nodes: ['orders', 'reg'], hidden: ['lb'], warn: ['reg'], badges: { reg: ['down', 'warn'], orders: ['serving from cache', 'ok'] } },
          { text: 'A <b>sidecar proxy</b> is the same idea moved out of the application. A small proxy (Envoy) runs next to each instance. It receives the endpoint list over <b>xDS</b>, the Envoy discovery protocol, and balances per request for any language. This fixes the "every language" cost. See <a href="service-mesh.html">service mesh</a>.', status: 'fix', flow: ['reg>lb', 'orders>lb', ['lb>payA', 'lb>payB']], labels: { lb: { label: 'Sidecar proxy', sub: 'Envoy · xDS' } }, ok: ['lb'] },
          { text: '<b>Choose client-side discovery</b> when you need per-request balancing or same-zone routing and you use one or two languages. <b>Choose a sidecar proxy</b> when you have many languages or also want mTLS from the same tool. <b>Stay with the virtual IP</b> when plain HTTP calls with short connections are all you have.', status: 'choose', nodes: ['orders', 'reg'], hidden: ['lb'], badges: { orders: ['holds the list', 'info'] } }
        ]
      },
      {
        id: 'stale', title: 'An instance crashes: requests go to a dead address', tone: 'err',
        steps: [
          { text: 'Payments B is killed without warning (its machine fails, or it runs out of memory). It cannot say goodbye, so the registry still lists it. The list is now wrong, or <b>stale</b>.', status: 'problem', nodes: ['payB', 'reg'], err: ['payB'], badges: { payB: ['dead', 'err'], reg: ['still lists B', 'warn'] }, tone: 'err' },
          { text: 'For the next few seconds, half of the requests from Orders are sent to a dead address and fail, because one of two listed instances is dead. With 10 instances it would be one request in ten. Users see errors although a healthy instance is available.', status: 'wrong', flow: ['orders>lb', 'lb>payB'], err: ['payB'], warn: ['lb'], badges: { lb: ['50% errors', 'err'] }, tone: 'err' },
          { text: 'The health checker fails B several times in a row, and the registry removes it. That takes <b>check interval × number of failures</b>. A caller with its own cached list adds its refresh interval on top. The list is correct again, but only after seconds of errors.', status: 'tradeoff', flow: ['health>payB'], nodes: ['reg', 'lb'], err: ['payB'], ok: ['reg'], badges: { reg: ['B removed', 'ok'] }, labels: { payB: { sub: 'not ready' } } },
          { text: 'The fix is not to wait for the registry. <b>Retry</b> a failed call on another instance (only if the call is <b>idempotent</b>, meaning that doing it twice has the same effect as doing it once). And let the proxy <b>eject</b> an instance after a few errors in a row; this is called outlier detection. Both act within milliseconds.', status: 'fix', flow: ['orders>lb', 'lb>payA'], ok: ['payA', 'lb'], err: ['payB'], badges: { lb: ['B ejected', 'ok'] }, tone: 'ok' },
          { text: 'For a <b>planned</b> shutdown, such as a deploy, avoid the window completely: the instance is removed from the list first, keeps serving for a few seconds while callers catch up, and only then exits. Done this way, a deploy causes no failed requests.', status: 'fix', nodes: ['payB', 'reg'], warn: ['payB'], labels: { payB: { sub: 'draining' } }, badges: { payB: ['deregister, then stop', 'ok'] }, tone: 'ok' },
          { text: '<b>The result:</b> health checks alone are right but slow, so they are never enough. <b>Always combine three things</b>: health checks to keep the list correct, retries plus outlier ejection to cover the seconds before the list catches up, and deregister-first for every planned stop. Do not retry calls that are not idempotent, such as a payment without an idempotency key.', status: 'choose', nodes: ['health', 'lb', 'reg'], ok: ['lb'], badges: { lb: ['checks + retry + eject', 'ok'] } }
        ]
      },
      {
        id: 'trust', title: 'Who is calling? Proving the service and the user', tone: 'ok',
        steps: [
          { text: 'When a workload starts, the platform checks what it really is (which machine, which pod, which service account). This check is called <b>attestation</b>. The identity <b>certificate authority (CA)</b> then gives it a certificate that is valid for hours. The name in the certificate is a SPIFFE ID such as <code>spiffe://shop.example/ns/shop/sa/orders</code>. No human ever handled a secret.', status: 'correct', flow: [['ca>orders', 'ca>payA']], ok: ['orders', 'payA'], badges: { ca: 'valid for hours' } },
          { text: 'Orders holds the customer\'s token that arrived from the edge of the system. It does <b>not</b> pass that token on. It asks the token service to <b>exchange</b> it for a new token that says "only Payments may accept this" (<code>aud=payments</code>, where <code>aud</code> is the audience field) and that carries only the permission needed. This fixes the replay problem shown in the last step.', status: 'fix', flow: ['orders>sts', 'sts>orders'], badges: { sts: ['aud = payments, 5 min', 'ok'] } },
          { text: 'Orders opens a <b>mutual TLS</b> connection. Both sides present their certificates. Payments now knows the caller is the Orders workload, and Orders knows it reached the real Payments.', status: 'correct', flow: ['orders>lb', 'lb>payA'], ok: ['payA'], badges: { payA: ['peer = orders ✓', 'ok'] } },
          { text: 'Payments checks three things before it does any work: the <b>caller identity</b> from the certificate is allowed to call this endpoint, the token\'s <b>audience</b> is "payments", and the token\'s <b>scope</b> (the list of allowed actions) covers this action. Then it applies its own business rules for that user.', status: 'correct', nodes: ['payA'], ok: ['payA'], badges: { payA: ['caller ✓ aud ✓ scope ✓', 'ok'] }, tone: 'ok' },
          { text: 'Now suppose Payments is hacked. The token it holds is useless anywhere else: Inventory rejects it because the audience is wrong. If Orders had forwarded the original edge token, the attacker could have used it at every service.', status: 'correct', nodes: ['payA', 'sts'], warn: ['payA'], badges: { payA: ['token replay blocked', 'ok'] } },
          { text: '<b>Choose mTLS between all services first</b>: it answers "which service is calling" and removes shared keys. <b>Add token exchange</b> where the next service makes decisions based on the user, such as charging a card. <b>Never</b> trust a caller because of its network address, and never forward one user token to every service.', status: 'choose', nodes: ['ca', 'sts', 'payA'], badges: { ca: ['mTLS first', 'info'], sts: ['then scoped tokens', 'info'] } }
        ]
      },
      {
        id: 'config', title: 'A settings change reaches every instance at once', tone: 'warn',
        steps: [
          { text: 'Someone changes the timeout that Orders uses for calls to Payments. The value lives in the config store. <b>Dynamic config</b> means running instances read the new value without a redeploy: every Orders instance picks it up within seconds. Fast, and for that reason risky.', status: 'tradeoff', flow: ['cfg>orders'], badges: { cfg: 'v42 → v43' } },
          { text: 'The value has a typo: 30 instead of 3000 ms. All 200 instances apply it together. Every call to Payments now times out. This is wrong: <b>a dynamic config change is a deploy with no test group</b>, unless you build one.', status: 'wrong', flow: ['orders>lb', 'lb>payA'], err: ['orders'], hot: ['cfg'], badges: { orders: ['all calls time out', 'err'], cfg: ['200 instances at once', 'err'] }, tone: 'err' },
          { text: 'The fix is in the process. Check each value against a schema (allowed type and range) before it is accepted. Send it to 1% of instances or to one zone first; this small first group is called a <b>canary</b>. Watch the error rate, then continue. Keep the previous version one click away.', status: 'fix', flow: ['cfg>orders'], ok: ['cfg'], badges: { cfg: ['staged: 1% → 100%', 'ok'] }, tone: 'ok' },
          { text: 'Secrets follow the same rule. To replace (rotate) a database password, the secret manager issues a new one. Old and new both work for an overlap period. Workloads reload the new one from a mounted file, and only then is the old one cancelled. Nothing breaks at any point.', status: 'fix', flow: ['sec>payA'], ok: ['sec', 'payA'], badges: { sec: ['rotate with overlap', 'ok'] } },
          { text: '<b>Choose config set at deploy time</b> for most settings: a change then goes through the normal, staged deploy. <b>Choose dynamic config</b> only for values you must be able to change in seconds, such as feature switches and rate limits, and give it validation, a staged rollout and one-step rollback. <b>Never</b> build settings or secrets into the image.', status: 'choose', nodes: ['cfg', 'sec'], badges: { cfg: ['stage every change', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'There are four separate decisions. For each one ask the same question: <b>how out of date can this copy be, and what happens when it is wrong?</b>', status: 'choose', nodes: ['reg', 'cfg', 'ca'], badges: { reg: ['addresses', 'info'], cfg: ['settings', 'info'], ca: ['identity', 'info'] } },
          { text: '<b>Finding a service:</b> choose a name plus a virtual IP (server-side discovery) by default. Choose client-side discovery or a sidecar proxy when you need per-request balancing for gRPC or same-zone routing. Let the platform register instances whenever you have one such as Kubernetes.', status: 'correct', flow: ['orders>dns', 'reg>lb', 'orders>lb', ['lb>payA', 'lb>payB']], ok: ['lb'], badges: { lb: ['default', 'ok'] }, tone: 'ok' },
          { text: '<b>Dead instances:</b> always use health checks <b>and</b> retries on another instance <b>and</b> outlier ejection. Checks keep the list right over seconds. Retries and ejection protect users in the milliseconds before that.', status: 'correct', nodes: ['health', 'lb', 'payA', 'payB'], ok: ['health', 'lb'], badges: { health: ['keeps the list right', 'ok'], lb: ['retry + eject', 'ok'] }, tone: 'ok' },
          { text: '<b>Trust:</b> choose mTLS with a short-lived certificate per workload everywhere. Add an audience-scoped token (token exchange) on every call where the user\'s rights matter at the next service, for example payments.', status: 'correct', flow: [['ca>orders', 'ca>payA'], 'orders>sts'], ok: ['payA'], badges: { payA: ['caller ✓ aud ✓', 'ok'] }, tone: 'ok' },
          { text: '<b>Settings and secrets:</b> choose "injected at deploy" for most values. Choose a dynamic central store for the few values you must change in seconds, with a staged rollout. Keep secrets in a secret manager, short-lived where possible.', status: 'correct', flow: ['cfg>orders', 'sec>payA'], ok: ['cfg', 'sec'], badges: { cfg: ['staged', 'ok'], sec: ['rotated', 'ok'] }, tone: 'ok' },
          { text: '<b>Never:</b> addresses written in a file; one shared API key for all internal calls; "it is on our network, so it is us"; the user\'s original token forwarded to every service; secrets inside the image. Each one works on day one and fails the first time something moves or leaks.', status: 'wrong', nodes: ['orders', 'payA'], err: ['orders'], badges: { orders: ['no fixed address or key', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are setting up how Orders calls Payments. Each row is one real platform decision: how Orders finds Payments, how dead instances are noticed, how Payments knows who is calling, and where settings and secrets come from. Pick one option in each row, then read the diagram, the meters and the verdict. A long green bar is good and a short red bar is bad. The meter values are <em>illustrative</em> judgements, not measurements.',
      meterHelp: {
        'Stale-endpoint window': 'How long a crashed instance keeps receiving requests. Shorter is better (longer bar).',
        'Load balancing': 'How evenly requests are spread over the instances. Per request is better than per connection.',
        'Caller identity': 'How surely Payments knows which service, and which user, is behind a call. Higher is better.',
        'Stolen-credential blast radius': 'How much damage a stolen key, certificate or token can do. A longer bar means less damage.',
        'Config change': 'How fast and how safely a setting can be changed. Higher is better.',
        'Platform effort': 'How much there is to build and run. A shorter bar means more work for a platform team.'
      },
      controls: [
        { id: 'disc', label: 'How Orders finds Payments (discovery)', hint: 'Where the list of live Payments instances lives, and who picks one for each call.', type: 'seg', value: 'dns', options: [
          { v: 'static', l: 'Addresses in config', hint: 'A fixed address is written in a file. Nothing to run, but it breaks the first time an instance moves.' },
          { v: 'dns', l: 'DNS + virtual IP', hint: 'Orders calls a name; one stable address in front of the instances picks a pod. Simple for callers in any language. It balances per connection, so long-lived gRPC connections stick to one pod.' },
          { v: 'client', l: 'Client-side library', hint: 'A library inside Orders fetches the list and picks an instance per request. No extra hop and full control. The library must exist in every language you use.' },
          { v: 'mesh', l: 'Sidecar proxy (xDS)', hint: 'A proxy next to each instance gets the list pushed (over xDS, the Envoy discovery protocol) and balances per request for any language. The most to run.' }] },
        { id: 'health', label: 'How dead instances are noticed (health signal)', hint: 'What takes a broken instance out of use, and how fast.', type: 'seg', value: 'probe', options: [
          { v: 'none', l: 'None', hint: 'The list only knows that an instance started. A crashed or hung instance keeps its share of requests.' },
          { v: 'probe', l: 'Readiness checks', hint: 'The platform tests each instance every few seconds and removes one that fails. Correct, but there are seconds of errors before it reacts.' },
          { v: 'outlier', l: 'Checks + outlier ejection + retry', hint: 'Checks as before. In addition the proxy drops an instance after a few errors in a row, and a failed call is retried on another instance. Covers the gap in milliseconds.' }] },
        { id: 'trust', label: 'How Payments knows who is calling (trust)', hint: 'What a request must show before Payments will act on it.', type: 'seg', value: 'mtls', options: [
          { v: 'net', l: 'Network location', hint: 'Any request from inside the network is accepted. Nothing to build. One hacked workload can then call everything.' },
          { v: 'key', l: 'Shared API key', hint: 'Callers send one shared password. It proves "has the key", not who. It is hard to replace because every caller must change at once.' },
          { v: 'mtls', l: 'mTLS workload identity', hint: 'Mutual TLS: each service has its own certificate that expires in hours. Payments knows which service calls. It does not know for which user.' },
          { v: 'both', l: 'mTLS + audience-scoped token', hint: 'mTLS, plus a short-lived user token that only Payments accepts. Proves the service and the user. Needs a token service on the call path.' }] },
        { id: 'cfg', label: 'Where settings and secrets come from', hint: 'How a timeout or a database password reaches the running program.', type: 'seg', value: 'env', options: [
          { v: 'baked', l: 'Built into the image', hint: 'Values are inside the packaged program. Every change is a rebuild, and secrets sit in every copy of the image.' },
          { v: 'env', l: 'Injected at deploy', hint: 'Values are handed to the program when it starts. One build runs in every environment. A change is a normal, reviewed rollout.' },
          { v: 'central', l: 'Central store, dynamic', hint: 'Running instances read changes from a store within seconds, with no redeploy. Fast, so it needs its own staged rollout.' }] }
      ],
      evaluate(s) {
        const D = s.disc, Hh = s.health, T = s.trust, C = s.cfg;
        const clamp = (x) => Math.max(0.04, Math.min(0.96, x));
        let stale;
        if (D === 'static') stale = [0.05, 'until a human edits the config'];
        else if (Hh === 'none') stale = [0.15, 'dead instances stay in the list'];
        else if (Hh === 'outlier') stale = [D === 'client' ? 0.82 : 0.92, 'milliseconds: ejected after a few errors'];
        else stale = D === 'client' ? [0.4, 'heartbeat expiry + cache refresh (tens of seconds)'] : D === 'mesh' ? [0.7, 'check window, then pushed in about a second'] : [0.6, 'check interval × failures (seconds)'];
        const lbq = { static: [0.2, 'fixed list, no balancing'], dns: [0.5, 'per connection: long-lived gRPC sticks to one pod'], client: [0.85, 'per request, coded in every language'], mesh: [0.9, 'per request, in the proxy'] }[D];
        const idn = { net: [0.12, 'any workload on the network is trusted'], key: [0.3, 'proves "has the key", not who'], mtls: [0.82, 'cryptographic workload identity'], both: [0.95, 'workload identity + user, per service'] }[T];
        let blast = { net: 0.15, key: 0.2, mtls: 0.8, both: 0.93 }[T];
        if (T === 'key' && C === 'baked') blast = 0.05;
        if (C === 'central' && (T === 'mtls' || T === 'both')) blast += 0.03;
        const blastV = T === 'net' ? 'one compromised pod can call everything' : T === 'key' ? (C === 'baked' ? 'key is in every image, forever' : 'long-lived key works from anywhere') : T === 'mtls' ? 'certificate expires in hours' : 'token is useless at any other service';
        const chg = { baked: [0.2, 'rebuild and redeploy to change a value'], env: [0.6, 'redeploy; versioned and reviewed'], central: [0.8, 'seconds, so it needs a staged rollout'] }[C];
        let effort = { static: 0, dns: 0.08, client: 0.25, mesh: 0.32 }[D] + { none: 0, probe: 0.05, outlier: D === 'mesh' ? 0.05 : 0.12 }[Hh]
          + { net: 0, key: 0.05, mtls: D === 'mesh' ? 0.08 : 0.22, both: D === 'mesh' ? 0.18 : 0.32 }[T] + { baked: 0, env: 0.05, central: 0.15 }[C];
        const metrics = [
          { k: 'Stale-endpoint window', v: stale[1], s: stale[0] },
          { k: 'Load balancing', v: lbq[1], s: lbq[0] },
          { k: 'Caller identity', v: idn[1], s: idn[0] },
          { k: 'Stolen-credential blast radius', v: blastV, s: clamp(blast) },
          { k: 'Config change', v: chg[1], s: chg[0] },
          { k: 'Platform effort', v: effort < 0.2 ? 'low' : effort < 0.5 ? 'moderate' : 'high: needs a platform team', s: clamp(1 - effort), hint: 'lower bar = more to build and run' }
        ];
        const notes = [];
        if (D === 'static') notes.push('Fixed addresses break on the first reschedule. Even without a registry, put a DNS name and a load balancer in between.');
        if (D === 'dns') notes.push('A Kubernetes Service name resolves to a stable virtual IP, so remembering the DNS answer is harmless. Balancing is per connection. For gRPC, which keeps one connection open, use a proxy that balances per request (a layer 7 proxy) or a headless Service.');
        if (D === 'client') notes.push('Client-side discovery (Eureka style) removes a hop but puts registry, caching and balancing code into every service and language.');
        if (D === 'mesh') notes.push('A sidecar gets endpoints, certificates and access rules from one central controller (the control plane). If you choose it for mTLS, you get discovery and outlier detection with it.');
        if (Hh === 'none') notes.push('Without health checks the registry only knows an instance <i>started</i>. A hung process keeps receiving traffic.');
        if (Hh === 'probe') notes.push('Readiness checks are periodic, so there is always a window. Add retries on another instance and outlier ejection to cover it.');
        if (T === 'net') notes.push('Firewalls and network policies limit reach, but they do not identify a caller. One compromised workload inherits the whole subnet\'s trust.');
        if (T === 'key') notes.push('A shared key cannot tell Orders from a thief, and rotating it means touching every caller at once.');
        if (T === 'mtls') notes.push('mTLS says <b>which service</b> is calling, not <b>for which user</b>. If the user\'s token is forwarded unchanged, any service can replay it to any other.');
        if (T === 'both') notes.push('Token exchange (RFC 8693) creates a token whose audience field (<code>aud</code>) is the next service. Keep exchanged tokens for a short time and reuse them, or the token service becomes a bottleneck.');
        if (C === 'baked') notes.push('Config in the image breaks "one build, many environments" and puts secrets in the registry and in every laptop that pulls the image.');
        if (C === 'central') notes.push('Treat a config change like a deploy: check it against a schema, try it on a small group first (a canary), and roll back automatically. Several large public outages began as a config change sent everywhere at once.');
        let verdict;
        if (D === 'static') verdict = '❌ <b>Bad for any system where instances move</b>, which is every system with deploys or autoscaling. A hard-coded address fails on the first rolling deploy. <b>To fix it:</b> call by name. Choose "DNS + virtual IP".';
        else if (C === 'baked' && T === 'key') verdict = '❌ <b>Bad for every system.</b> A shared key built into the image means everyone who can download the image holds a key that never expires. <b>To fix it:</b> inject secrets at deploy time or use a central store, and move trust to mTLS workload identity.';
        else if (T === 'net') verdict = '⚠ <b>Risky as soon as more than one team or workload shares the network.</b> A network address is not an identity: any workload that gets onto the subnet can call Payments as anyone. <b>To fix it:</b> choose "mTLS workload identity".';
        else if (Hh === 'none') verdict = '⚠ <b>Bad for anything users depend on.</b> With no health signal, crashed or hung instances keep receiving their share of requests. <b>To fix it:</b> choose readiness checks, or better, checks plus outlier ejection and retry.';
        else if (T === 'key') verdict = '⚠ <b>Acceptable only as a first step.</b> A shared API key is better than nothing, but it identifies nobody and is painful to replace. <b>To fix it:</b> give each workload its own identity with mTLS.';
        else if (C === 'baked') verdict = '⚠ <b>Bad once you have more than one environment.</b> With config in the image, every setting change is a rebuild, and test and production drift apart. <b>To fix it:</b> choose at least "Injected at deploy".';
        else if (Hh === 'outlier' && T === 'both' && C !== 'baked') verdict = '✅ <b>Good for a production system with many services and teams.</b> Callers use a name, a dead instance is bypassed in milliseconds, each workload is authenticated, and the user\'s token works at one service only. The cost is platform work: this needs a team to run it.';
        else if (T === 'mtls') verdict = '👍 <b>Good base for most internal services.</b> Workloads are authenticated. One gap remains: if the user\'s edge token is forwarded unchanged, any service can reuse it at any other. <b>To close it:</b> choose "mTLS + audience-scoped token" where the user\'s rights matter.';
        else verdict = '👍 <b>Good, with one gap.</b> Identity and config are sound, but a crashed instance still receives requests for seconds. <b>To fix it:</b> choose "Checks + outlier ejection + retry".';
        const hide = [];
        if (D === 'static') hide.push('dns', 'reg', 'lb');
        if (D === 'client') hide.push('lb');
        if (Hh === 'none') hide.push('health');
        if (T === 'net' || T === 'key') hide.push('ca');
        if (T !== 'both') hide.push('sts');
        if (C === 'baked') hide.push('cfg', 'sec');
        const flow = [];
        if (C !== 'baked') flow.push('cfg>orders');
        if (T === 'both') flow.push('orders>sts');
        if (D === 'static') flow.push('orders>payA');
        else if (D === 'client') flow.push('orders>dns', 'dns>reg', 'orders>payA', 'orders>payB');
        else flow.push('orders>dns', 'reg>lb', 'orders>lb', ['lb>payA', 'lb>payB']);
        const labels = {
          lb: D === 'mesh' ? { label: 'Sidecar proxies', sub: 'Envoy · xDS' } : { label: 'Service VIP', sub: 'kube-proxy (L4)' },
          reg: D === 'client' ? { label: 'Service registry', sub: 'Eureka · Consul' } : { label: 'Service registry', sub: 'K8s API · Consul' },
          orders: { label: 'Orders', sub: D === 'static' ? 'payments=10.0.3.7' : D === 'client' ? 'caches instance list' : 'caller' },
          cfg: C === 'env' ? { label: 'Config', sub: 'env vars at deploy' } : { label: 'Config store', sub: 'watched at runtime' },
          sec: C === 'env' ? { label: 'Secrets', sub: 'injected at deploy' } : { label: 'Secret manager', sub: 'short-lived creds' }
        };
        const badges = {};
        if (D === 'static') badges.orders = ['fixed IP', 'err'];
        if (T === 'net') badges.payA = ['trusts the subnet', 'err'];
        if (T === 'key') badges.payA = ['shared key', 'warn'];
        if (T === 'mtls') badges.payA = ['peer = orders ✓', 'ok'];
        if (T === 'both') badges.payA = ['peer ✓ aud ✓', 'ok'];
        if (Hh === 'none' && D !== 'static') badges.reg = ['no health data', 'warn'];
        if (Hh === 'outlier' && D !== 'static' && D !== 'client') badges.lb = ['ejects bad pods', 'ok'];
        if (C === 'baked') badges.orders = badges.orders || ['secrets in image', 'err'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          err: (D === 'static' ? ['orders'] : []).concat(T === 'net' ? ['payA'] : []),
          warn: (T === 'key' ? ['payA'] : []).concat(Hh === 'none' && D !== 'static' ? ['reg'] : []),
          ok: T === 'mtls' || T === 'both' ? ['payA'] : [],
          hot: []
        };
      }
    },

    widget: {
      title: 'Discovery lab: heartbeats, eviction and stale caches',
      caption: 'Four Payments instances (<b>pay-1</b> to <b>pay-4</b>) send a <b>heartbeat</b>, an "I am alive" signal, to a registry. The caller keeps its own <b>cached copy</b> of the list and sends 4 requests per second, to each listed instance in turn. Each row shows three views of one instance: the <b>truth</b> (is it running?), what the <b>registry</b> lists, and what the <b>caller</b> lists. Green means the view is right, and "stale" means the view still lists a dead instance. Try this order: press <b>Crash a pod</b> and watch the three views disagree while the "failed" count rises. That is the problem. Then turn on <b>Retry on another pod</b> and crash again: the same requests now succeed. Then press <b>Stop a pod gracefully</b>: it leaves the list first, so nothing fails. Last, set the caller list to <b>pushed</b> or shorten the heartbeat, and compare "last removal took". The log says after each event whether the result is right or a problem.'
    },

    realWorld: {
      intro: 'Discovery started as a library problem and moved into the platform. Identity is following the same path: from secrets that people configure to identities the platform issues.',
      timeline: [
        { when: '2012 →', who: 'Netflix', title: 'Eureka: a registry with client-side balancing', text: 'Netflix describes Eureka as a REST-based service used mainly in the AWS cloud for discovery, load balancing and failover of middle-tier servers. Instances register and renew a lease with heartbeats; clients cache the registry and pick an instance themselves. Its "self-preservation" mode stops expiring instances when many heartbeats vanish at once, on the theory that the network, not the fleet, has failed.', src: 1 },
        { when: '2015', who: 'Chris Richardson (NGINX blog)', title: 'Client-side vs server-side discovery', text: 'The article that fixed the vocabulary: in client-side discovery the client queries a service registry and load-balances itself; in server-side discovery a router or load balancer does it. It also separates self-registration from third-party registration.', src: 3 },
        { when: 'ongoing', who: 'Kubernetes', title: 'DNS names for Services', text: 'A normal Service gets a DNS A/AAAA record that resolves to its cluster IP. A headless Service resolves to the IPs of all the pods it selects, and SRV records exist for named ports. Discovery becomes a platform feature instead of a library.', src: 0 },
        { when: 'ongoing', who: 'Envoy', title: 'Eventually consistent discovery + health checking', text: 'Envoy\'s documentation treats service discovery as eventually consistent and pairs it with active health checking: health data is assumed to be more accurate than discovery data when the two disagree. Endpoints arrive from a management server over the Endpoint Discovery Service (EDS).', src: 4 },
        { when: 'ongoing', who: 'SPIFFE (CNCF)', title: 'A standard for workload identity', text: 'SPIFFE defines the SPIFFE ID (<code>spiffe://trust-domain/workload-identifier</code>), the SVID that carries it as an X.509 certificate or a JWT, and the Workload API through which a workload obtains its SVID without holding a long-lived secret.', src: 5 },
        { when: '2019', who: 'Google', title: 'BeyondProd', text: 'Google\'s paper on its production security model: trust between services depends on code provenance, trusted hardware and <b>service identity</b>, not on IP address or hostname. Its ALTS system provides RPC authentication, integrity, encryption and service identities.', src: 8 },
        { when: 'Jan–Feb 2020', who: 'IETF', title: 'RFC 8693 and RFC 8705', text: 'RFC 8693 defines OAuth 2.0 Token Exchange: how to trade one token for another, for example one aimed at a specific downstream service. RFC 8705 defines mutual-TLS client authentication and certificate-bound access tokens, usable only by the holder of the matching private key.', src: 6 },
        { when: '2019–21', who: 'Netflix', title: 'Edge authentication and "Passport"', text: 'In a QCon San Francisco talk (and a 2021 tech-blog post), Netflix engineers describe moving authentication to the edge and passing an integrity-protected, token-agnostic identity object called Passport to backend services, so internal services receive one uniform identity structure instead of many external token types.', src: 9 },
        { when: 'ongoing', who: 'Kubernetes', title: 'Secrets are not encrypted by default', text: 'The Kubernetes documentation states that without an encryption configuration the API server stores resources, Secrets included, as plain text in etcd. Encryption at rest must be switched on, and many teams keep the real secrets in an external manager.', src: 10 }
      ],
      lessons: [
        'Discovery data is <b>eventually consistent</b>. Health checks narrow the window; retries and outlier ejection cover it.',
        'When the registry is unreachable, <b>keep the last known list</b>. Losing discovery must not mean losing traffic.',
        'Identity should be <b>issued by the platform</b> and expire in hours, not configured by people and kept for years.',
        'mTLS answers "which service". A <b>scoped token</b> answers "for which user, to do what, at which service".',
        'A dynamic config change is a <b>deployment</b>. Validate it, stage it, and keep rollback one step away.'
      ],
      sources: [
        { title: 'DNS for Services and Pods', url: 'https://www.kubernetes.io/docs/concepts/services-networking/dns-pod-service/', pub: 'Kubernetes documentation' },
        { title: 'Netflix/eureka (README)', url: 'https://github.com/Netflix/eureka', pub: 'Netflix, GitHub' },
        { title: 'Understanding Eureka Peer to Peer Communication', url: 'https://github.com/Netflix/eureka/wiki/Understanding-Eureka-Peer-to-Peer-Communication', pub: 'Netflix Eureka wiki' },
        { title: 'Service Discovery in a Microservices Architecture', url: 'https://www.f5.com/company/blog/nginx/service-discovery-in-a-microservices-architecture', pub: 'Chris Richardson, NGINX blog (now F5), 2015' },
        { title: 'Service discovery (architecture overview)', url: 'https://envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/service_discovery', pub: 'Envoy documentation' },
        { title: 'SPIFFE Concepts', url: 'https://www.spiffe.io/docs/latest/spiffe-about/spiffe-concepts/', pub: 'SPIFFE documentation' },
        { title: 'RFC 8693: OAuth 2.0 Token Exchange', url: 'https://www.rfc-editor.org/rfc/rfc8693', pub: 'IETF, January 2020' },
        { title: 'RFC 8705: OAuth 2.0 Mutual-TLS Client Authentication and Certificate-Bound Access Tokens', url: 'https://rfc-editor.org/rfc/rfc8705', pub: 'IETF, February 2020' },
        { title: 'BeyondProd', url: 'https://docs.cloud.google.com/docs/security/beyondprod', pub: 'Google Cloud documentation (whitepaper first published 2019)' },
        { title: 'User & Device Identity for Microservices @ Netflix Scale', url: 'https://www.infoq.com/presentations/netflix-user-identity', pub: 'Satyajit Thadeshwar, InfoQ / QCon San Francisco' },
        { title: 'Encrypting Confidential Data at Rest', url: 'https://www.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/', pub: 'Kubernetes documentation' },
        { title: 'PeerAuthentication reference', url: 'https://istio.io/docs/reference/config/security/peer_authentication', pub: 'Istio documentation' },
        { title: 'Spring Cloud Netflix reference', url: 'https://docs.spring.io/spring-cloud-netflix/reference/4.2/spring-cloud-netflix.html', pub: 'Spring documentation' },
        { title: 'Health checking (architecture overview)', url: 'https://envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/health_checking', pub: 'Envoy documentation' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Who picks the instance', '<b>Client-side</b>: caller holds the list; no extra hop; logic in every language', '<b>Server-side</b>: stable address, proxy picks; simple clients; one more hop', 'Server-side (DNS + virtual IP or a proxy) by default; client-side for gRPC without a proxy, or when calls should stay in the caller\'s own zone'],
        ['Who registers', '<b>Self-registration</b>: the service registers and heartbeats (Eureka, Consul agent)', '<b>Platform registration</b>: the orchestrator does it from readiness (Kubernetes)', 'Platform registration whenever a platform such as Kubernetes starts your instances (an orchestrator); self-registration on plain virtual machines and mixed set-ups'],
        ['Registry consistency', '<b>Available first</b> (Eureka): keeps answering, possibly with old data, when registry nodes cannot reach each other (a network partition)', '<b>Consistent first</b> (Consul, etcd, ZooKeeper): refuses to answer unless a majority of its nodes agree (a quorum)', 'A slightly old list that is always available suits discovery, as long as callers keep a copy and check health themselves; choose consistency for locks and leader election'],
        ['Health signal', '<b>Active checks</b>: periodic probes; slow but sees idle instances', '<b>Passive checks</b> (outlier detection): the proxy watches real requests and reacts to errors in milliseconds', 'Both: active checks decide who is on the list; passive checks plus retry cover the seconds before the list is updated'],
        ['Config delivery', '<b>At deploy</b> (environment variables, mounted files): fixed while the program runs; a change is a rollout', '<b>Dynamic</b> (the program watches a store): instant, so it needs its own safety checks', 'Deploy-time for most settings; dynamic for feature switches and limits you must change within seconds'],
        ['Caller trust', '<b>Mutual TLS (mTLS) only</b>: proves which service calls; the user is whatever token gets forwarded', '<b>mTLS + exchanged token</b>: proves the service and the user, with a token valid for the next service only', 'mTLS everywhere first; add token exchange where the user\'s rights matter downstream'],
        ['Where mTLS lives', '<b>In the app</b> (library, SPIFFE Workload API)', '<b>In a sidecar or node proxy</b> (mesh)', 'Proxy for many languages and uniform policy; in-app for few services or when a mesh is too heavy']
      ]
    },
    failures: [
      { f: 'Stale endpoint after a crash', detect: 'Burst of connection errors to one address right after an instance dies; error share ≈ 1/N', fix: 'Use a shorter check interval, retry on another instance, and eject instances after repeated errors (outlier ejection). Push endpoint changes to callers instead of letting them fetch on a timer.' },
      { f: 'Errors during every deploy', detect: 'Bursts of HTTP 502 and 503 errors that line up with rolling updates', fix: 'Deregister first, then drain: the instance reports "not ready" (or waits in a preStop delay, a pause Kubernetes runs before stopping a pod) so it leaves the list, finishes the requests it already has, then exits.' },
      { f: 'Registry outage stops traffic', detect: 'All calls fail though the instances are healthy; clients log lookup errors', fix: 'Callers keep the last good list, and the registry runs as several copies. Never clear the cache on an empty or failed response.' },
      { f: 'Mass eviction in a network partition', detect: 'Registry drops most instances at once while they are still serving', fix: 'Limit how many instances may be removed at once (Eureka calls this self-preservation); proxies keep sending to the last known endpoints when too many look unhealthy ("panic" thresholds).' },
      { f: 'Readiness depends on a shared dependency', detect: 'One database blip marks every instance not ready; the whole service vanishes from discovery', fix: 'Readiness tests only what this one instance needs in order to serve; handle a failing dependency with a circuit breaker (stop calling it for a while), not by leaving the list.' },
      { f: 'Certificate expiry', detect: 'Connection set-up (TLS handshake) failures start at the same minute across a service', fix: 'Renew certificates automatically well before expiry, and alert on the remaining lifetime. When the certificate authority changes, trust the old and new ones (both trust bundles) for an overlap period.' },
      { f: 'Confused deputy: a service is tricked into using a token at another service (token replay)', detect: 'A service accepts tokens issued for another audience; audit shows calls the user never made', fix: 'Check the audience field (<code>aud</code>) in every service, exchange tokens on every hop, keep scopes narrow and lifetimes short.' },
      { f: 'Global bad config push', detect: 'Error rate jumps on every instance within seconds of a config version change', fix: 'Check values against a schema, roll out in stages and stop automatically on errors, and fall back to the last good version when a value cannot be read.' }
    ],

    interview: [
      { q: 'Client-side vs server-side discovery: what is the difference and which do you choose?', a: '<p><b>Client-side:</b> the caller gets the instance list from the registry (or a headless DNS name) and picks one. No extra hop, and it can do smart balancing, but every language needs the library. Netflix Eureka with a client load balancer is the classic example.</p><p><b>Server-side:</b> the caller sends to one stable address; a load balancer or proxy that knows the instances picks one. Clients stay simple. A Kubernetes Service is this.</p><p>I default to server-side on Kubernetes. I move to client-side, or to a layer 7 (L7) proxy that understands single HTTP requests, when I need per-request balancing for gRPC, or routing that prefers the caller\'s own zone.</p>', fu: 'Is a sidecar proxy client-side or server-side?', lvl: 'core' },
      { q: 'How does discovery work in Kubernetes?', a: '<p>A <b>Service</b> selects pods by label. The control plane keeps the list of <b>ready</b> pod addresses in EndpointSlices. Cluster DNS gives the Service a name, <code>service.namespace.svc.cluster.local</code>, which resolves to a stable virtual IP; the node\'s proxy forwards each new connection to one ready pod.</p><p>A <b>headless</b> Service has no virtual IP: DNS returns the pod IPs themselves, for clients that balance on their own. Readiness probes control membership, so a pod that fails readiness stops receiving traffic without being restarted.</p>', lvl: 'core' },
      { q: 'Why does gRPC often balance badly behind a Kubernetes Service, and how do you fix it?', a: '<p>A Service virtual IP balances at layer 4, <b>per connection</b>. gRPC uses HTTP/2 and keeps one long-lived connection carrying many requests, so all of a client\'s requests go to whichever pod that connection landed on. New pods get no traffic.</p><p>Fixes: a <b>headless Service</b> with gRPC\'s client-side round-robin policy; a <b>layer 7 (L7) proxy</b> (Envoy sidecar or gateway) that balances per request; or, as a blunt tool, a maximum connection age on the server so clients reconnect.</p>', lvl: 'deep' },
      { q: 'An instance crashes. Walk me through what callers see and how you limit the damage.', a: '<p>The crash sends no deregistration. The registry removes the instance only after <i>check interval × failure threshold</i>. Callers with a cached list add their refresh interval. Until then about 1/N of requests fail.</p><p>Limit it with: shorter intervals (within reason), <b>retries on a different instance</b> for idempotent calls, <b>outlier detection</b> that ejects an instance after a few consecutive errors, connection timeouts measured in hundreds of milliseconds, and pushed (not polled) endpoint updates. For planned stops, deregister first and drain.</p>', lvl: 'core' },
      { q: 'Liveness vs readiness: why does the distinction matter for discovery?', a: '<p><b>Readiness</b> answers "should this instance receive traffic now?" and controls membership in the endpoint list. <b>Liveness</b> answers "is this process broken beyond recovery?" and triggers a restart.</p><p>Mixing them causes outages. If readiness checks a shared database, one database blip removes every instance at once. If liveness checks a slow dependency, the platform restarts healthy pods in a loop. Readiness should test only what this instance needs to serve.</p>', lvl: 'core' },
      { q: 'Should a service registry be consistent or available?', a: '<p>For discovery, <b>available</b>. A slightly stale list is still useful, because callers health-check and retry; no list at all stops traffic. Eureka makes this choice explicitly, and its self-preservation mode refuses to expire instances when many heartbeats stop at once.</p><p>Consul, etcd and ZooKeeper are consensus stores: their nodes vote on every change. They are consistent, and refuse writes when a majority of nodes (a quorum) cannot be reached. They work for discovery if clients cache the last answer. The rule either way: <b>a registry failure must not empty the caller\'s cache</b>.</p>', lvl: 'deep' },
      { q: 'Where should configuration and secrets live?', a: '<ul><li><b>Not in the image.</b> One build runs in every environment (a rule from the Twelve-Factor App guidelines).</li><li><b>Non-secret config:</b> versioned in Git, delivered as environment variables or mounted files (ConfigMaps), or watched from a store for the few values that must change quickly.</li><li><b>Secrets:</b> in a secret manager, fetched by workload identity, mounted as files so they can rotate. Prefer short-lived, dynamically issued credentials. Note that Kubernetes Secrets are plain text in etcd unless encryption at rest is enabled.</li><li>Treat dynamic config changes as deployments: validate and stage them.</li></ul>', lvl: 'core' },
      { q: 'What is workload identity and what is SPIFFE?', a: '<p><b>Workload identity</b> means the platform gives each running service a cryptographic identity based on what it <i>is</i> (which node, namespace, service account, image), not on a password someone configured.</p><p><b>SPIFFE</b> standardises this: a <b>SPIFFE ID</b> is a URI, <code>spiffe://trust-domain/path</code>; an <b>SVID</b> (SPIFFE Verifiable Identity Document) is the document that carries it, an X.509 certificate or a JSON Web Token (JWT); the <b>Workload API</b> is how a workload gets and renews its SVID. SPIRE is the reference implementation, and meshes such as Istio issue SPIFFE-format identities too.</p>', lvl: 'core' },
      { q: 'If every call uses mTLS, why do you still need tokens?', a: '<p>Mutual TLS (mTLS) authenticates the <b>workloads</b> at both ends of a connection and encrypts it. It says "this is Orders". It does not say <b>which user</b> the request is for, or what that user allowed.</p><p>The user\'s identity must travel in the request, as a token. And mTLS alone does not authorise anything: you still need a policy saying Orders may call <code>POST /payments</code>. So: mTLS for service identity and transport, a token for the user, and an authorisation check that uses both.</p>', lvl: 'core' },
      { q: 'How should a user\'s identity be propagated through a chain of services?', a: '<p>Do not forward the edge token unchanged: every service on the path could replay it to any other service, the "confused deputy" problem.</p><ul><li>At each hop, or at the edge, <b>exchange</b> it (RFC 8693) for a short-lived token whose <code>aud</code> is the next service and whose scope is the minimum needed. The <code>act</code> claim can record which service is acting.</li><li>Every service <b>validates</b> issuer, signature, expiry and <b>audience</b>.</li><li>Alternative used by some large systems: the edge converts external tokens into one signed internal identity object (Netflix calls its version Passport).</li></ul>', fu: 'How do you keep the token service from becoming a bottleneck?', lvl: 'deep' },
      { q: 'How would you roll out mTLS across 150 existing services without an outage?', a: '<ol><li>Issue identities to every workload first (mesh sidecars or SPIRE). Mutual TLS (mTLS) needs them. Nothing is enforced yet.</li><li>Turn on <b>permissive</b> mode: servers accept both plain text and mTLS; clients start using mTLS where the peer supports it.</li><li>Measure: a dashboard of plain-text connections per service until it reads zero.</li><li>Switch to <b>strict</b> namespace by namespace, least critical first.</li><li>Only then add authorisation policies, starting in audit (log-only) mode, then default deny.</li></ol><p>Each step is reversible, and the order avoids the outage where a strict server meets a client with no certificate.</p>', lvl: 'deep' },
      { q: 'Teams resist replacing their shared internal API key with workload identity: "it works and we are busy". How do you get it adopted?', a: '<p><em>Sample story with illustrative numbers. Use your own.</em><br><b>Situation:</b> about 40 services shared one internal API key, stored in every repo\'s deploy config; it had not been rotated in three years because rotation needed a coordinated release. <b>Task:</b> replace it without stopping feature work. <b>Action:</b> framed it as risk and toil, not purity: showed that one leaked continuous integration (CI) build log exposed every internal API, and that the last rotation attempt was abandoned. Made the new path the easy path: the platform issued identities automatically and a service template set up mutual TLS (mTLS) with no code. Ran it on two volunteer teams first, kept the key working in parallel, and published a weekly count of services still on the key. <b>Result:</b> most services moved within a quarter through template upgrades alone; the key was then scoped down and finally revoked with one day of follow-up fixes.</p>', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Kubernetes: name, readiness and graceful removal', lang: 'yaml',
        code: `apiVersion: v1
kind: Service
metadata: { name: payments, namespace: shop }   # payments.shop.svc.cluster.local
spec:
  selector: { app: payments }
  ports: [{ name: http, port: 80, targetPort: 8080 }]
  # clusterIP: None   # headless: DNS returns pod IPs for client-side balancing (gRPC)
---
apiVersion: apps/v1
kind: Deployment
metadata: { name: payments, namespace: shop }
spec:
  replicas: 4
  selector: { matchLabels: { app: payments } }
  template:
    metadata: { labels: { app: payments } }
    spec:
      serviceAccountName: payments          # the workload identity is tied to this
      terminationGracePeriodSeconds: 40
      containers:
        - name: app
          image: registry.example/payments:1.42.0
          ports: [{ containerPort: 8080 }]
          envFrom: [{ configMapRef: { name: payments-config } }]   # config outside the image
          readinessProbe:                   # decides membership in the Service
            httpGet: { path: /readyz, port: 8080 }
            periodSeconds: 5
            failureThreshold: 2             # out of rotation after about 10 s
          livenessProbe:                    # restarts a stuck process; keep it cheap
            httpGet: { path: /livez, port: 8080 }
            periodSeconds: 10
            failureThreshold: 3
          lifecycle:
            preStop: { exec: { command: ["sleep", "10"] } }   # let endpoints update first
          volumeMounts: [{ name: db-creds, mountPath: /var/run/secrets/db, readOnly: true }]
      volumes:
        - name: db-creds
          secret: { secretName: payments-db }   # synced from a secret manager; rotates as a file`,
        note: 'On deletion Kubernetes removes the pod from the endpoints and sends SIGTERM <b>at the same time</b>. The <code>preStop</code> sleep keeps the pod serving while proxies learn it is gone, which is what makes rolling deploys error-free. The container image must contain a <code>sleep</code> binary (or use the built-in sleep action on recent Kubernetes versions).'
      },
      {
        title: 'Spring Boot: accept only tokens meant for this service', lang: 'java',
        code: `// Spring Boot 3.3+, spring-boot-starter-oauth2-resource-server (Spring Security 6)
@Configuration
@EnableWebSecurity
class SecurityConfig {
  private static final String ISSUER = "https://sts.shop.example";
  private static final String AUDIENCE = "payments";

  @Bean
  SecurityFilterChain api(HttpSecurity http) throws Exception {
    http.csrf(csrf -> csrf.disable())      // stateless API, no browser session
        .authorizeHttpRequests(a -> a
            .requestMatchers("/livez", "/readyz").permitAll()
            .requestMatchers(HttpMethod.POST, "/payments/**").hasAuthority("SCOPE_payments:charge")
            .anyRequest().authenticated())
        .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()));
    return http.build();
  }

  @Bean
  JwtDecoder jwtDecoder() {
    NimbusJwtDecoder decoder = JwtDecoders.fromIssuerLocation(ISSUER);   // fetches + caches JWKS
    OAuth2TokenValidator<Jwt> audience = new JwtClaimValidator<List<String>>(
        JwtClaimNames.AUD, aud -> aud != null && aud.contains(AUDIENCE));
    decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
        JwtValidators.createDefaultWithIssuer(ISSUER),   // signature, exp, nbf, iss
        audience));                                      // reject tokens minted for others
    return decoder;
  }
}`,
        note: 'Signature and expiry checks are not enough: without the audience check, a token issued for Inventory would be accepted here. The same can be configured with the <code>spring.security.oauth2.resourceserver.jwt.audiences</code> property. Which <b>service</b> is calling is checked separately, by mTLS in the mesh or in the server\'s TLS configuration.'
      },
      {
        title: 'Go: mTLS server that admits one SPIFFE identity', lang: 'go',
        code: `// github.com/spiffe/go-spiffe/v2 ; the SPIRE agent socket comes from SPIFFE_ENDPOINT_SOCKET
package main

import (
	"context"
	"log"
	"net/http"

	"github.com/spiffe/go-spiffe/v2/spiffeid"
	"github.com/spiffe/go-spiffe/v2/spiffetls/tlsconfig"
	"github.com/spiffe/go-spiffe/v2/workloadapi"
)

func main() {
	ctx := context.Background()
	// Fetches this workload's X.509-SVID and trust bundle, and keeps them rotated.
	source, err := workloadapi.NewX509Source(ctx)
	if err != nil {
		log.Fatalf("workload API: %v", err)
	}
	defer source.Close()

	orders := spiffeid.RequireFromString("spiffe://shop.example/ns/shop/sa/orders")
	// Present our SVID, require a client SVID, and accept only the Orders identity.
	tlsCfg := tlsconfig.MTLSServerConfig(source, source, tlsconfig.AuthorizeID(orders))

	mux := http.NewServeMux()
	mux.HandleFunc("POST /payments", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusAccepted) // token audience + scope checks go here
	})
	srv := &http.Server{Addr: ":8443", Handler: mux, TLSConfig: tlsCfg}
	log.Fatal(srv.ListenAndServeTLS("", "")) // certificates come from the source
}`,
        note: 'No certificate files and no secrets in config: the workload asks the local Workload API and receives a certificate that is replaced before it expires. In a mesh the sidecar does the same job and the application stays plain HTTP. See <a href="zero-trust.html">zero trust</a> and <a href="service-mesh.html">service mesh</a> for the wider design.'
      }
    ],

    related: ['service-mesh', 'zero-trust', 'iam-oauth-oidc', 'secrets-kms', 'ms-communication', 'ms-operations', 'sd:api-gateway']
  });
})();
