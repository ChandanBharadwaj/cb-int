SD.register({
  slug: 'container-patterns',
  domain: 6,
  title: 'Advanced Container Patterns',
  examples: 'Kubernetes, Dapr, Envoy',
  tagline: 'Sidecar, ambassador, adapter, init container, leader election, work queue, scatter/gather. A Pod is a <b>small group of containers that share a network and a lifecycle</b>; the art is deciding what goes in the same Pod, what goes in a library, and what becomes its own service.',
  tldr: {
    problem: 'Every service needs the same supporting features: encrypted connections (Transport Layer Security, TLS), retries, sending logs to a central place, metrics, configuration, and sometimes a machine-learning (ML) model written in another language. If you copy all of that into every codebase as a library, it is tied to one programming language, and a fix means releasing every service again. If you put it in a separate service, every call crosses the network and there is one more thing to scale and keep alive.',
    idea: 'Package each of these jobs as its <b>own container</b> (a packaged program with everything it needs to run) and combine them. In Kubernetes, the system that runs containers on a group of machines, a <b>Pod</b> is a small group of containers that always run together on one machine. They share one network address, so they reach each other on <code>localhost</code>; they can share files; and they start and stop together. That allows four helper roles. A <b>sidecar</b> adds a feature to the app. An <b>ambassador</b> is a proxy for the app\'s outgoing calls. An <b>adapter</b> converts the app\'s output into a standard format. An <b>init container</b> runs once before the app starts. For each helper you choose between three places: a library inside the app, a sidecar next to it, or a separate service. You choose by <b>speed, whether it must scale with the app, programming language, and how many things an upgrade touches</b>.',
    insight: 'A sidecar is <b>copied, placed and restarted together with the app</b>. That is the whole trade. You get a helper that is always next to the app and answers in under a millisecond, because the call never leaves the machine. You pay for the helper\'s processor (CPU) and memory on <b>every copy</b> of the app. When the helper needs a different number of copies from the app, for example a model that needs a graphics processor (GPU) or a large cache, it should usually be its own service.',
    numbers: [
      { v: '2016', l: 'Burns & Oppenheimer publish the container design patterns paper (HotCloud)' },
      { v: 'v1.33', l: 'Kubernetes native sidecars (init containers with restartPolicy: Always) reach stable (2025)' },
      { v: '~0.1–1 ms', l: 'added per loopback hop to a sidecar (rule of thumb; measure your own)' }
    ]
  },

  intro: {
    what: 'A <b>container</b> is a program packaged together with everything it needs to run, so it behaves the same on any machine. <b>Kubernetes</b> is the system most companies use to run containers on a group of machines. A machine in that group is called a <b>node</b>.<br><br>Kubernetes does not run a container on its own. It runs a <b>Pod</b>: one or more containers that are always placed on the same node. Containers in one Pod share one network address, so they talk to each other on <code>localhost</code> without crossing the network. They can share a folder of files (a <b>volume</b>). And they share a <b>lifecycle</b>: they are started, stopped and copied together. Each running copy of a Pod is called a <b>replica</b>.<br><br>A <b>container pattern</b> is a reusable way to combine several small containers into one Pod. The main container runs your application. Helper containers next to it each do one job:<br>• <b>Sidecar</b>: adds a feature to the app, such as sending its logs away or serving a machine-learning model.<br>• <b>Ambassador</b>: a proxy for the app\'s outgoing calls. The app calls localhost, and the ambassador handles encryption, retries and finding the real address.<br>• <b>Adapter</b>: converts what the app produces (logs, metrics) into the format the rest of the company expects.<br>• <b>Init container</b>: runs once and finishes before the app starts, for example to update the database structure.<br><br>The main idea: do not build every supporting feature into the application. Put each one in a small container of its own, so any team in any programming language can reuse it, and it can be updated without rebuilding the app.<br><br>A helper can live in three places, and this is the decision the page teaches. As a <b>library</b>: code inside the app. Fastest, but tied to the app\'s language and release. As a <b>sidecar</b>: a container in the same Pod. Any language and very fast, but every replica of the app carries its own copy. As a <b>separate service</b>: its own Pods elsewhere. It scales on its own, but each call crosses the network and can fail.<br><br>Why it matters: the wrong place costs either money (a large helper copied onto every replica), speed (a network call on every request) or freedom (every team forced into one language and one release schedule).',
    analogy: {
      icon: '🏍️',
      title: 'A motorbike with a sidecar',
      text: 'The <b>sidecar</b> is bolted to the bike: it goes wherever the bike goes, at the same speed, and it carries something the bike cannot (a passenger, luggage). You can swap the sidecar without rebuilding the engine. But every bike in the fleet now carries the extra weight, and if you need ten times more luggage capacity than riders you are buying ten times more bikes. The analogy breaks in one place: a software sidecar can run in a completely different language from the app, which a real sidecar has no equivalent for.'
    },
    problem: 'A checkout service is written in Java. For every order it needs three things. A <b>fraud score</b> from a machine-learning model that the data team wrote in Python and that uses about 2 GiB of memory. An <b>encrypted connection</b> to the payment provider. And <b>logs</b> in the company\'s standard format.<br><br><b>Option 1: build it all into the Java app.</b> The model must be converted to run inside Java. The encryption code is written again in each of the company\'s 40 services, in 3 languages. A bug in the model code crashes the whole checkout, because they are one program.<br><br><b>Option 2: call a separate fraud service.</b> Now every checkout waits a few extra milliseconds for a network call, and checkout breaks when that service is down.<br><br>The question this page answers is: <b>where should each helper run? Inside the app, next to it in the same Pod, or as its own service?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Everything inside the app',
        text: 'The team runs the model inside the Java program through a binding (glue code between two languages), writes its own encryption and retry code, and formats logs by hand. One container, one release. <b>This works until</b> the model team wants to ship a new Python version, or a second service written in Go needs the same features.',
        scene: {
          nodes: [
            { id: 'u', label: 'Client', sub: 'checkout call', kind: 'client', at: [70, 0] },
            { id: 'app', label: 'App container', sub: 'Java + model + TLS', kind: 'service', at: [210, 110] },
            { id: 'ext', label: 'Payments API', sub: 'external', kind: 'external', at: [350, 220] }
          ],
          edges: [{ from: 'u', to: 'app' }, { from: 'app', to: 'ext' }],
          flow: ['u>app', 'app>ext']
        }
      },
      {
        stage: 'breaks',
        title: 'One language, one release schedule',
        text: 'The model needs Python libraries that do not exist for Java. An encryption bug fix means rebuilding and releasing 40 services in 3 languages. The model code slowly uses more and more memory (a leak), and the system kills the whole app for running out of memory (shown as <code>OOMKilled</code>). <b>This is the problem:</b> everything shares one program, so everything shares one language, one release and one crash.',
        scene: {
          nodes: [
            { id: 'u', label: 'Client', sub: 'checkout call', kind: 'client', at: [70, 0] },
            { id: 'app', label: 'App container', sub: 'OOM: model leak', kind: 'service', at: [210, 110] },
            { id: 'ext', label: 'Payments API', sub: 'external', kind: 'external', at: [350, 220] },
            { id: 'go', label: 'Go service', sub: 'needs same libs', kind: 'service', at: [70, 220] }
          ],
          edges: [{ from: 'u', to: 'app' }, { from: 'app', to: 'ext' }],
          flow: ['u>app'],
          err: ['app'], warn: ['go'],
          badges: { app: ['OOMKilled', 'err'], go: ['re-implement?', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Combine small containers in one Pod',
        text: 'The model runs in a <b>Python sidecar</b> that the app calls on <code>localhost</code>. Outgoing encrypted calls go through an <b>ambassador</b> proxy. An <b>init container</b> updates the database before the app starts. <b>This is the fix because</b> each piece has its own container image, its own memory limit and its own owner, so a crash or an upgrade of one does not touch the others, and a service in any language can reuse them. <b>Choose otherwise</b> when the helper needs far fewer or far more copies than the app (make it a separate service), or when everything is in one language and every microsecond counts (use a library).',
        scene: {
          nodes: [
            { id: 'u', label: 'Client', sub: 'checkout call', kind: 'client', at: [70, 0] },
            { id: 'app', label: 'App container', sub: 'Java only', kind: 'service', at: [210, 110] },
            { id: 'ml', label: 'Model sidecar', sub: 'Python, :8000', kind: 'ml', at: [70, 220] },
            { id: 'amb', label: 'Ambassador', sub: 'TLS + retries', kind: 'edge', at: [350, 110] },
            { id: 'ext', label: 'Payments API', sub: 'external', kind: 'external', at: [350, 220] }
          ],
          edges: [{ from: 'u', to: 'app' }, { from: 'app', to: 'ml' }, { from: 'app', to: 'amb' }, { from: 'amb', to: 'ext' }],
          flow: ['u>app', ['app>ml', 'app>amb'], 'amb>ext'],
          ok: ['app', 'ml', 'amb'],
          badges: { ml: ['localhost', 'ok'] }
        }
      }
    ],
    usedBy: ['Kubernetes (Pods, init and sidecar containers)', 'Istio and Linkerd (proxy sidecars)', 'Envoy (Lyft)', 'Dapr (sidecar runtime)', 'Fluent Bit / OpenTelemetry Collector (adapter and agent)', 'KEDA (event-driven autoscaling)'],
    whenToUse: [
      'A cross-cutting concern (TLS, telemetry, log shipping, config reload) must work the <b>same way across many languages</b>',
      'A helper must share the app\'s <b>local network or files</b> and live and die with it, such as a model sidecar or a log adapter',
      'Something must happen <b>before</b> the app starts: migrations, fetching secrets, warming a cache (init container)'
    ],
    whenNot: [
      'The helper needs very different resources or scale (GPUs, large caches): run it as a <b>separate service</b> and scale it on its own',
      'Every service is in one language and latency is critical: a <b>shared library</b> is cheaper and faster',
      'You want mutual TLS (mTLS, where both sides prove who they are) and retries everywhere with less cost per Pod: look at a node-level or ambient <a href="service-mesh.html">Service Mesh</a> instead of one proxy per Pod'
    ],
    glossary: [
      { term: 'Container', def: 'A program packaged with everything it needs to run. The package is called an image.' },
      { term: 'Kubernetes, node, kubelet', def: 'Kubernetes runs containers on a group of machines. Each machine is a node. The kubelet is the Kubernetes program on each node that starts and stops the containers there.' },
      { term: 'Pod', def: 'The smallest Kubernetes unit: one or more containers scheduled together on one node, sharing a network namespace (one IP, one localhost) and volumes.' },
      { term: 'Replica / Deployment', def: 'A replica is one running copy of a Pod. A Deployment is the Kubernetes object that says "keep N replicas of this Pod running".' },
      { term: 'Loopback (localhost)', def: 'The network address a machine uses to talk to itself. A call over loopback never leaves the machine, so it is very fast.' },
      { term: 'Sidecar', def: 'A helper container in the same Pod that extends or enhances the main container, such as a log shipper, proxy or model server.' },
      { term: 'Ambassador', def: 'A sidecar that proxies the app\'s outbound connections, so the app talks to localhost and the ambassador handles discovery, TLS, retries or sharding.' },
      { term: 'Adapter', def: 'A sidecar that translates the app\'s output (logs, metrics) into a standard format other systems expect.' },
      { term: 'Init container', def: 'A container that runs to completion before the app containers start; init containers run one at a time in order.' },
      { term: 'Native sidecar', def: 'An init container with <code>restartPolicy: Always</code>: it starts before the app, keeps running, and is stopped after the app.' },
      { term: 'Probe (startup, readiness)', def: 'A check Kubernetes runs against a container. The startup probe says "this container has finished starting". The readiness probe says "this Pod can take traffic now".' },
      { term: 'Request and limit', def: 'The request is the CPU and memory a container reserves; Kubernetes uses it to decide which node has room. The limit is the most it may use. A container over its memory limit is killed.' },
      { term: 'OOMKilled', def: 'Out of memory (OOM) killed: the system stopped a container because it used more memory than its limit.' },
      { term: 'CPU throttling', def: 'When a container has used up its CPU limit for the current short time slice, the system pauses it until the next slice. Requests wait during the pause.' },
      { term: 'TLS and mTLS', def: 'Transport Layer Security: encryption for network connections (the "s" in https). In mutual TLS (mTLS) both sides also prove who they are.' },
      { term: 'QoS class', def: 'Quality of service class: Guaranteed, Burstable or BestEffort, derived from requests and limits; decides who is evicted first when a node runs short of memory.' },
      { term: 'HPA / VPA / KEDA', def: 'Horizontal Pod Autoscaler (more replicas), Vertical Pod Autoscaler (bigger requests), and KEDA, which drives scaling from event sources such as queue lag. KEDA adds its own object types to Kubernetes, called custom resource definitions (CRDs).' },
      { term: 'Ingress / load balancer (LB)', def: 'The entry point that receives requests from outside and passes each one to a Pod that is ready.' },
      { term: 'DaemonSet', def: 'A Kubernetes object that runs exactly one copy of a Pod on every node, used for node-wide helpers such as log collectors.' },
      { term: 'PodDisruptionBudget (PDB)', def: 'A rule that says how many replicas must stay running while nodes are emptied for maintenance.' },
      { term: 'Blast radius', def: 'How many things are affected when one change or one failure happens.' }
    ]
  },

  requirements: {
    functional: [
      '<b>One concern per container</b>: each container has one job, one image, one owner and its own resource limits',
      '<b>Put in one Pod only what must live and die together</b>: things that need localhost, a shared volume, or the same lifecycle. Everything else is a separate Deployment',
      '<b>Explicit startup order</b>: init containers for "run once before", native sidecars for "run alongside, start first, stop last"',
      '<b>Every container has requests, limits and probes</b>: a sidecar without a memory limit can get the whole Pod killed',
      '<b>Scale on the right signal</b>: CPU for the app; queue lag or requests in progress for workers (with KEDA); and never let the Horizontal Pod Autoscaler (HPA) and the Vertical Pod Autoscaler (VPA) both act on the same CPU metric',
      '<b>Spread for failure</b>: PodDisruptionBudgets, topology spread (replicas placed in different zones) and anti-affinity (replicas kept off the same node), so losing one node or zone does not take all replicas'
    ],
    nonFunctional: [
      '<b>Latency</b>: the call to a sidecar adds less than 1 ms on loopback, even for the slowest 1% of requests (the 99th percentile, p99) (target; measure with your payloads)',
      '<b>Overhead</b>: sidecars use &lt; 15–20 % of Pod CPU and memory requests (rule of thumb), or move them out',
      '<b>Startup</b>: a new Pod is Ready within the time the autoscaler takes to react (e.g. &lt; 60 s), including the time to load the model',
      '<b>Availability</b>: at least N−1 replicas during planned maintenance (the PodDisruptionBudget (PDB) setting <code>minAvailable</code>)',
      '<b>Isolation</b>: a crashing helper restarts on its own without killing the app (separate container, own limit)',
      '<b>Upgrade blast radius</b>: a helper change rolls out once through its own pipeline, not 40 app rebuilds'
    ],
    outOfScope: [
      '<b>Fat sidecar</b>: a 2 GiB model sidecar on every replica of an app that only needs 5 % of requests scored',
      '<b>Startup race</b>: app starts before its proxy or model is ready and fails its first requests',
      '<b>Sidecar sprawl</b>: five helpers per Pod, nobody owns their versions or resource limits',
      '<b>Tight CPU limits on latency-sensitive containers</b>: the Linux scheduler, called the Completely Fair Scheduler (CFS), pauses a container that has used its limit, which makes the slowest requests much slower even at low average CPU',
      '<b>Distributed monolith in a Pod</b>: two business services put in one Pod because they call each other a lot'
    ]
  },

  calculator: {
    intro: 'This shows <b>what sidecars cost</b>. Every replica of your app carries its own copy of each sidecar, so the sidecar\'s CPU and memory are multiplied by the number of replicas. Kubernetes fills nodes by what containers <b>reserve</b> (their requests), not by what they really use. Enter what the app and the sidecars reserve, and compare <b>nodes needed without sidecars</b> with <b>nodes needed with sidecars</b>. CPU is measured in millicores: 1000m is one CPU core. Try this: the starting values describe a small app (500m) with a model sidecar (1000m, 2048 MiB). The cluster grows from 3 nodes to 9, about $1,400 more a month. Then set the sidecar to 100m and 128 MiB, the size of a small proxy, and only one extra node is needed.',
    inputs: [
      { id: 'pods', label: 'Copies of the app (replicas)', help: 'How many Pods of this app run at once. Each one carries all its sidecars.', min: 1, max: 500, value: 40, log: true },
      { id: 'acpu', label: 'CPU the app reserves, per Pod', help: 'The app container\'s CPU request in millicores. 500m is half a CPU core.', min: 50, max: 4000, step: 50, value: 500, unit: 'm' },
      { id: 'amem', label: 'Memory the app reserves, per Pod', help: 'The app container\'s memory request.', min: 64, max: 8192, step: 64, value: 768, unit: 'MiB' },
      { id: 'scpu', label: 'CPU all sidecars reserve, per Pod', help: 'The CPU requests of every sidecar in the Pod, added together. Lower is cheaper.', min: 0, max: 4000, step: 50, value: 1000, unit: 'm' },
      { id: 'smem', label: 'Memory all sidecars reserve, per Pod', help: 'The memory requests of every sidecar in the Pod, added together. Lower is cheaper.', min: 0, max: 8192, step: 64, value: 2048, unit: 'MiB' },
      { id: 'node', label: 'Size of one node (virtual CPUs, with 4 GiB memory each)', help: 'How big each machine in the cluster is. An 8 vCPU node here has 32 GiB of memory.', min: 2, max: 64, step: 2, value: 8, unit: 'vCPU' }
    ],
    outputs: [
      { label: 'Share of the Pod\'s CPU that goes to sidecars', help: 'Sidecar CPU divided by all CPU the Pod reserves. Above about 15–20% (rule of thumb), ask whether the helper belongs in the Pod. Lower is better.', fmt: 'pct', f: (v) => (v.scpu / (v.acpu + v.scpu)) * 100 },
      { label: 'Share of the Pod\'s memory that goes to sidecars', help: 'Sidecar memory divided by all memory the Pod reserves. Lower is better.', fmt: 'pct', f: (v) => (v.smem / (v.amem + v.smem)) * 100 },
      { label: 'Nodes needed without sidecars', help: 'Machines needed if the Pods held only the app.', f: (v) => { const c = v.node * 1000 * 0.9, m = v.node * 4096 * 0.85; return Math.ceil(Math.max(v.pods * v.acpu / c, v.pods * v.amem / m)); } },
      { label: 'Nodes needed with sidecars', help: 'Machines needed with the sidecars added. The difference from the line above is what the sidecars cost. Lower is better.', f: (v) => { const c = v.node * 1000 * 0.9, m = v.node * 4096 * 0.85; return Math.ceil(Math.max(v.pods * (v.acpu + v.scpu) / c, v.pods * (v.amem + v.smem) / m)); } },
      { label: 'Extra cost per month (estimate, $0.04 per vCPU-hour)', help: 'The price of the extra nodes. Lower is better.', f: (v) => { const c = v.node * 1000 * 0.9, m = v.node * 4096 * 0.85; const a = Math.ceil(Math.max(v.pods * v.acpu / c, v.pods * v.amem / m)); const b = Math.ceil(Math.max(v.pods * (v.acpu + v.scpu) / c, v.pods * (v.amem + v.smem) / m)); return '$' + Math.round((b - a) * v.node * 0.04 * 730).toLocaleString('en-US'); } },
      { label: 'Time added by each call to a helper (estimate)', help: 'A sidecar is reached over loopback, inside the machine. A separate service is reached over the network, which is slower.', f: (v) => v.scpu === 0 ? '0 ms (no sidecar)' : '≈ 0.1–1 ms loopback · 1–5 ms if remote' }
    ],
    note: '<b>How the numbers are worked out.</b> Kubernetes places Pods on nodes by their <b>requests</b>, not by real usage: it reserves what you ask for. Not all of a node can be used by Pods, because Kubernetes and the operating system need some. Here <em>90 % of the CPU and 85 % of the memory</em> are assumed to be usable (an <em>estimate</em>; check <code>kubectl describe node</code>). The node count is the larger of "CPU needed ÷ CPU per node" and "memory needed ÷ memory per node", rounded up. The price is an <em>illustrative</em> pay-as-you-go rate. The call time is a <em>rule of thumb</em> for a call inside the machine versus a call to another node; converting large messages can take longer than the call itself. <b>What to notice:</b> with a 1000m / 2048 MiB sidecar on a 500m app, the "small helper" is two thirds of the bill.'
  },

  api: [
    { m: 'YAML', p: 'Deployment with native sidecar', d: 'The file that describes the Pod. <code>initContainers</code> holds the database migration, then each sidecar as an init container with <code>restartPolicy: Always</code> and a <code>startupProbe</code>. The app comes after them. Every container sets requests, limits and probes.' },
    { m: 'YAML', p: 'PodDisruptionBudget + topology spread', d: 'Rules that keep the service up during maintenance. <code>minAvailable</code> or <code>maxUnavailable</code> say how many replicas may be down while nodes are emptied. Topology spread constraints with <code>maxSkew: 1</code> keep the replicas evenly spread over zones.' },
    { m: 'YAML', p: 'HPA / KEDA ScaledObject', d: 'What the autoscaler watches and what it changes: CPU use for the app, or queue lag and requests in progress for workers (through KEDA), with a minimum and maximum number of replicas and a waiting time that stops it from flapping up and down.' },
    { m: 'ADR', p: 'ADR: library vs sidecar vs service for inference', d: 'An architecture decision record (ADR): a short note of a decision and its reasons. It lists the time allowed per request, the share of requests that need the model, the model\'s memory, whether it needs a GPU, the language, the owning team and how often it is upgraded. It states the decision and what would change it (e.g. "scoring traffic diverges from app traffic by 3×").' },
    { m: 'RPC', p: 'localhost:8000 /v1/score (sidecar contract)', d: 'The interface between the app and the model sidecar, a remote procedure call (RPC). It defines a versioned request and response format, the timeout the caller enforces, the health endpoints (<code>/healthz</code>, and <code>/ready</code> once the model is loaded), and the port or Unix socket path.' },
    { m: 'POLICY', p: 'Resource and sidecar policy', d: 'Rules the cluster checks before it accepts a Pod (with the tools Kyverno or Open Policy Agent (OPA) Gatekeeper): every container must set memory requests and limits, only approved sidecar images, no sidecars with administrator rights, and a maximum number of sidecars per Pod.' }
  ],

  dataModel: [
    { name: 'pod_spec_container', store: 'Kubernetes API (etcd)', fields: [['name', 'string', 'pk'], ['kind', 'enum (init|sidecar|app)'], ['restartPolicy', 'Always | (unset)'], ['requests', '{cpu, memory}'], ['limits', '{cpu?, memory}'], ['startupProbe', 'probe?']], note: 'Order inside <code>initContainers</code> is the start order. Containers with <code>restartPolicy: Always</code> are sidecars; the others must exit 0 before the next one runs.' },
    { name: 'pod_qos', store: 'derived by kubelet', fields: [['pod', 'string', 'pk'], ['qosClass', 'Guaranteed|Burstable|BestEffort', 'idx'], ['oom_score_adj', 'int'], ['effective_request', 'sum or max rule']], note: 'Guaranteed only if <b>every</b> container (sidecars included) sets limits equal to requests for CPU and memory. One sidecar without limits makes the whole Pod Burstable.' },
    { name: 'scaled_object', store: 'KEDA CRD', fields: [['name', 'string', 'pk'], ['scaleTargetRef', 'Deployment'], ['triggers', '[{type, metadata}]'], ['minReplicaCount', 'int (0 allowed)'], ['maxReplicaCount', 'int'], ['cooldownPeriod', 'seconds']], note: 'KEDA creates and drives an HPA under the hood and adds scale-to-zero, using an external metric such as Kafka consumer lag.' },
    { name: 'container_metrics', store: 'Prometheus (cAdvisor)', fields: [['container', 'label', 'pk'], ['cpu_cfs_throttled_periods_total', 'counter'], ['memory_working_set_bytes', 'gauge'], ['restarts_total', 'counter'], ['last_terminated_reason', 'OOMKilled | Error']], note: 'Throttled periods divided by total periods shows CPU-limit pain; <code>OOMKilled</code> names which container hit its memory limit.' }
  ],

  architecture: {
    title: 'One Pod, many helpers: app, sidecars, init container and autoscaler',
    nodes: [
      { id: 'client', label: 'Client', sub: 'checkout request', kind: 'client', wide: [90, 90], tall: [70, 0], tip: 'Calls the checkout API through the ingress.' },
      { id: 'ing', label: 'Ingress / LB', sub: 'Service → Pod IP', kind: 'edge', wide: [280, 90], tall: [210, 0], tip: 'Routes to a ready Pod. A Pod receives traffic only when its readiness probe passes.' },
      { id: 'app', label: 'Spring Boot app', sub: 'main container', kind: 'service', wide: [470, 90], tall: [210, 105], tip: 'The business logic. Talks to its helpers on localhost because all containers in a Pod share one network namespace.' },
      { id: 'amb', label: 'Ambassador', sub: 'Envoy, outbound', kind: 'edge', wide: [660, 90], tall: [70, 105], tip: 'Ambassador pattern: the app calls localhost; the proxy does discovery, mTLS, retries and timeouts to the outside.' },
      { id: 'ext', label: 'Payments API', sub: 'external', kind: 'external', wide: [850, 90], tall: [70, 210], tip: 'A third-party dependency reached only through the ambassador.' },
      { id: 'init', label: 'Init: migrate', sub: 'runs once, exits 0', kind: 'compute', wide: [90, 210], tall: [350, 0], tip: 'Init container: runs to completion before any app container starts. Here: Flyway schema migration.' },
      { id: 'hpa', label: 'HPA / KEDA', sub: 'replicas from signal', kind: 'policy', wide: [280, 210], tall: [350, 315], tip: 'Scales the Deployment. Every replica carries all its sidecars, so sidecars scale with the app.' },
      { id: 'ml', label: 'Inference sidecar', sub: 'Python, :8000', kind: 'ml', wide: [470, 210], tall: [210, 210], tip: 'Sidecar pattern: a FastAPI model server next to the app, called over loopback HTTP/gRPC or a Unix socket.' },
      { id: 'log', label: 'Log adapter', sub: 'Fluent Bit', kind: 'service', wide: [660, 210], tall: [70, 315], tip: 'Adapter pattern: reads the app log files from a shared volume and ships them in the standard format.' },
      { id: 'obs', label: 'Logs / metrics', sub: 'central backend', kind: 'store', wide: [850, 210], tall: [70, 420], tip: 'The shared observability backend the adapter writes to.' },
      { id: 'q', label: 'Kafka topic', sub: 'scoring backlog', kind: 'queue', wide: [90, 330], tall: [350, 210], tip: 'A work queue. KEDA reads its consumer lag to scale workers, including to zero.' },
      { id: 'db', label: 'Postgres', sub: 'orders schema', kind: 'store', wide: [280, 330], tall: [350, 105], tip: 'The app database; the init container migrates it before the app starts.' },
      { id: 'remote', label: 'Model service', sub: 'separate Deployment', kind: 'ml', wide: [660, 330], tall: [210, 315], tip: 'The alternative to a sidecar: the model as its own service with its own replicas, GPUs and autoscaler.' }
    ],
    edges: [
      { from: 'client', to: 'ing', bidi: true },
      { from: 'ing', to: 'app' },
      { from: 'app', to: 'amb', label: 'localhost' },
      { from: 'amb', to: 'ext', label: 'mTLS' },
      { from: 'app', to: 'ml', label: 'loopback' },
      { from: 'app', to: 'log', dashed: true },
      { from: 'log', to: 'obs' },
      { from: 'init', to: 'db' },
      { from: 'app', to: 'db' },
      { from: 'app', to: 'remote', bend: 0.25, dashed: true },
      { from: 'q', to: 'hpa', dashed: true },
      { from: 'hpa', to: 'app', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'start', title: 'A Pod starts: helpers first, app last', tone: 'ok',
      steps: [
        { text: 'Kubernetes picks a node that has enough free CPU and memory for what all the containers <b>reserve</b> (their requests). <b>Init containers</b> run first, <b>one at a time</b>, and each must finish. Here a tool called Flyway updates the database structure and exits with code 0, which means success.', status: 'correct', flow: ['init>db'], ok: ['init'], badges: { init: ['exit 0', 'ok'] } },
        { text: 'Next come the <b>native sidecars</b>. In the Pod file they are init containers marked <code>restartPolicy: Always</code>, which means "start me before the app and keep me running". The kubelet (the Kubernetes program on the node) starts each one and waits for its <b>startup probe</b>, a check that says "I have finished starting", before it starts the next.', status: 'correct', nodes: ['amb', 'log'], ok: ['amb', 'log'], badges: { amb: ['started', 'ok'], log: ['started', 'ok'] } },
        { text: 'The model sidecar has to load a 1.5 GB model into memory, which takes about 20 seconds. Its startup probe passes only when the model is loaded. So the app <b>cannot start early</b> and call a model that is not there yet. The price is a slower start.', status: 'tradeoff', nodes: ['ml'], warn: ['ml'], badges: { ml: ['loading model', 'warn'] } },
        { text: 'Only now does the Spring Boot app container start. When its <b>readiness probe</b> passes ("I can take traffic"), Kubernetes adds the Pod to the list of Pods that receive requests, and traffic flows.', status: 'correct', flow: ['client>ing', 'ing>app', ['app>ml', 'app>amb']], ok: ['app', 'ml'], badges: { app: ['Ready', 'ok'] }, tone: 'ok' },
        { text: 'Stopping happens in the reverse order. The app gets the stop signal (SIGTERM) first and finishes the requests it is working on. The sidecars are stopped <b>after</b> it, so the log adapter can send the last log lines and the proxy can carry the app\'s final outgoing calls.', status: 'correct', nodes: ['app', 'log', 'amb'], badges: { log: ['flushed', 'ok'] } },
        { text: '<b>This order is right:</b> everything the app depends on is running before it starts and still running when it stops. <b>Choose an init container</b> for work that runs once and ends (database changes, fetching secrets). <b>Choose a native sidecar</b> for a helper that must run for as long as the app does.', status: 'choose', nodes: ['init', 'ml', 'app'], ok: ['app'], badges: { init: ['runs once', 'info'], ml: ['runs alongside', 'info'] } }
      ]
    },
    {
      id: 'path', title: 'One request, three places for the model', tone: 'info',
      steps: [
        { text: 'A checkout request arrives. The app needs a fraud score from the Python model. Where the model runs decides how long that call takes and what can go wrong.', flow: ['client>ing', 'ing>app'] },
        { text: '<b>Sidecar:</b> the app calls <code>localhost:8000</code>. The call never leaves the machine, so there is no name lookup and no load balancer. The trip adds <b>well under a millisecond</b> on top of the time the model itself needs (estimate). The cost: every replica of the app holds its own copy of the model.', status: 'tradeoff', flow: ['app>ml'], badges: { ml: ['+0.3 ms hop', 'ok'] } },
        { text: '<b>Separate service:</b> the call goes over the network to a Pod on another node. The trip takes a few milliseconds and can fail on its own. So the app needs a timeout, retries and a circuit breaker (a switch that stops calling a service that keeps failing). The gain: the model has its own number of copies.', status: 'tradeoff', flow: ['app>remote'], badges: { remote: ['+2–5 ms hop', 'warn'] }, hidden: [] },
        { text: '<b>Library:</b> no trip at all. But the model must run inside the Java virtual machine (JVM), for example with ONNX Runtime for Java. Its memory is part of the app\'s process, so a model crash is an app crash, and a new model version means a new app release.', status: 'tradeoff', nodes: ['app'], labels: { app: { label: 'App + model lib', sub: 'one process' } }, badges: { app: ['0 hops', 'info'] } },
        { text: 'Outgoing payment calls use the <b>ambassador</b>. The app sends plain HTTP to localhost. The proxy (Envoy) adds encryption in which both sides prove who they are (mutual TLS), limited retries and timeouts. The app contains none of that code.', status: 'correct', flow: ['app>amb', 'amb>ext'], ok: ['amb'] },
        { text: '<b>Choose a sidecar</b> when the helper is in another language and almost every request needs it. <b>Choose a separate service</b> when few requests need it, or it needs a GPU or a lot of memory. <b>Choose a library</b> when it is small, in the same language, and every microsecond counts.', status: 'choose', nodes: ['ml', 'remote', 'app'], badges: { ml: ['every request', 'info'], remote: ['few requests / GPU', 'info'] } }
      ]
    },
    {
      id: 'oom', title: 'A helper runs out of memory, and the app is slowed by its CPU limit', tone: 'err',
      steps: [
        { text: 'A new model version is 30 % larger. Nobody raised the sidecar\'s memory <b>limit</b>, the most memory it may use. Its memory use crosses the limit, and the operating system kills the container. Kubernetes reports this as <code>OOMKilled</code> (out of memory killed), exit code 137.', status: 'problem', nodes: ['ml'], err: ['ml'], badges: { ml: ['OOMKilled', 'err'] }, tone: 'err' },
        { text: 'The kubelet restarts <b>only the sidecar</b>, waiting a little longer after each failed try. The app keeps running, which is the benefit of separate containers. But until the model is back, every scoring call is refused, so the app must give up quickly and use a fallback score.', status: 'tradeoff', flow: ['app>ml'], err: ['ml'], warn: ['app'], badges: { app: ['fallback score', 'warn'] }, tone: 'err' },
        { text: 'A second problem: the app container has a CPU <b>limit</b> of 500m, half a core. Linux enforces this in slices of 100 ms: the app may use 50 ms of CPU in each slice. When the Java runtime cleans up memory, called garbage collection (GC), it uses those 50 ms early and is then <b>paused</b> for the rest of the slice. This is CPU throttling. The slowest requests get much slower although average CPU use is only 30 %.', status: 'problem', nodes: ['app'], err: ['app'], badges: { app: ['throttled 40 %', 'err'] }, tone: 'err' },
        { text: 'The fixes. For memory: set the sidecar\'s request equal to its limit, with spare room above real use, and raise an alert before it reaches the limit. For CPU: remove or raise the CPU limit on containers where response time matters, keep the request, and size the request from measured use (the Vertical Pod Autoscaler can recommend a value).', status: 'fix', nodes: ['ml', 'app'], ok: ['ml', 'app'], badges: { ml: ['limit 3Gi', 'ok'], app: ['no CPU limit', 'ok'] }, tone: 'ok' },
        { text: '<b>Always set a memory request and limit on every container</b>, sidecars included: one without a limit can get the whole Pod removed from the node. <b>Be careful with CPU limits</b> on anything where response time matters; a CPU request alone is usually the better choice there.', status: 'choose', nodes: ['ml', 'app'], badges: { ml: ['memory limit: always', 'ok'], app: ['CPU limit: careful', 'info'] } }
      ]
    },
    {
      id: 'scale', title: 'Busy day: every new copy of the app brings a copy of the model', tone: 'warn',
      steps: [
        { text: 'Traffic triples. The Horizontal Pod Autoscaler (HPA) adds replicas whenever average CPU use goes above 70 %, so it grows the app from 10 Pods to 30. Each new Pod brings <b>all</b> its sidecars, including the 2 GiB model server.', status: 'problem', flow: ['hpa>app'], warn: ['hpa'], badges: { hpa: ['10 → 30 Pods', 'warn'] }, tone: 'warn' },
        { text: 'Only 10 % of requests need a fraud score, yet 30 copies of the model now sit in memory: 60 GiB reserved for something that is rarely used. The nodes fill up on <b>memory requests</b>, and the cluster has to add machines.', status: 'wrong', nodes: ['ml'], warn: ['ml'], badges: { ml: ['30 × 2 GiB', 'warn'] } },
        { text: 'The better design: move scoring to a <b>separate model service</b> with its own number of replicas. Or make it asynchronous: the app writes scoring jobs to a Kafka topic (a queue), and <b>KEDA</b> adds or removes scoring workers according to how many jobs are waiting, down to zero at night.', status: 'fix', flow: ['app>remote', 'q>hpa'], ok: ['remote', 'q'], badges: { remote: ['4 replicas', 'ok'], q: ['lag-driven', 'ok'] }, tone: 'ok' },
        { text: 'Machines are taken out of service for the upgrade that follows. A <b>PodDisruptionBudget</b> (a rule such as "at least 80 % of replicas must stay up") and <b>topology spread</b> (replicas placed in different zones) keep enough replicas running while that happens.', status: 'correct', nodes: ['app', 'remote'], ok: ['app'], badges: { app: ['PDB minAvailable 80 %', 'ok'] } },
        { text: '<b>A sidecar is the wrong choice</b> when the helper needs a different number of copies from the app: few requests use it, or it needs a GPU. <b>Choose a separate service</b> there, scaled on its own signal. <b>A sidecar is right</b> when nearly every request uses the helper, because then the two grow together anyway.', status: 'choose', nodes: ['ml', 'remote'], ok: ['remote'], warn: ['ml'], badges: { remote: ['scales alone', 'ok'], ml: ['scales with app', 'warn'] } }
      ]
    },
    {
      id: 'race', title: 'Old-style sidecar: the app starts before its helper', tone: 'err',
      steps: [
        { text: 'Before native sidecars existed, a proxy or model was just one more entry in the Pod\'s <code>containers</code> list. All containers in that list start <b>at the same time</b>, and nothing says which must be ready first.', status: 'problem', nodes: ['app', 'amb', 'ml'], labels: { amb: { label: 'Ambassador', sub: 'regular container' } } },
        { text: 'The Java app is up in 8 seconds. The model needs 20. The app reports "ready" because it never checked its sidecar, and Kubernetes sends it traffic. For 12 seconds every request that needs a score fails.', status: 'wrong', flow: ['ing>app', 'app>ml'], err: ['ml'], warn: ['app'], badges: { ml: ['connection refused', 'err'] }, tone: 'err' },
        { text: 'Two more problems. In a Job (a Pod that should run a task and then end), the proxy never exits, so the Job never finishes. And when a Pod stops, the proxy may be stopped before the app has made its last outgoing call.', status: 'wrong', nodes: ['amb'], err: ['amb'], badges: { amb: ['blocks Job exit', 'err'] }, tone: 'err' },
        { text: 'Native sidecars fix all three. They start before the app and the app waits for their startup probe. They do not keep a Job from finishing. They are stopped after the main containers.', status: 'fix', nodes: ['amb', 'ml', 'app'], ok: ['amb', 'ml', 'app'], labels: { amb: { label: 'Ambassador', sub: 'restartPolicy: Always' } }, badges: { app: ['clean start/stop', 'ok'] }, tone: 'ok' },
        { text: '<b>Use native sidecars</b> wherever your Kubernetes version has them (stable since v1.33). <b>On older clusters</b>, make the app\'s readiness check include its helper, so the Pod is not marked ready until the helper answers.', status: 'choose', nodes: ['amb', 'ml'], ok: ['amb', 'ml'], badges: { ml: ['native sidecar', 'ok'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'For each helper ask three questions. <b>Does almost every request need it? Is it in the same language as the app? Does it need the same number of copies as the app?</b> The answers pick the place.', status: 'choose', nodes: ['app'], badges: { app: ['3 questions', 'info'] } },
        { text: '<b>Same language, every request, small:</b> choose a <b>library</b> inside the app. No extra call and nothing extra to run. The cost: a change to it means releasing the app again.', status: 'correct', nodes: ['app'], ok: ['app'], badges: { app: ['library', 'ok'] }, tone: 'ok' },
        { text: '<b>Another language, or shared by many teams, and nearly every request needs it:</b> choose a <b>sidecar</b> (or an ambassador for outgoing calls, an adapter for logs and metrics). The call stays on localhost. The cost: one copy per replica.', status: 'correct', flow: ['app>ml', 'app>amb', 'app>log'], ok: ['ml', 'amb', 'log'], badges: { ml: ['sidecar', 'ok'] }, tone: 'ok' },
        { text: '<b>Few requests need it, or it is heavy (GPU, gigabytes of memory):</b> choose a <b>separate service</b> with its own autoscaler. The cost: a few milliseconds per call, plus a timeout and a fallback for when it is down.', status: 'correct', flow: ['app>remote'], ok: ['remote'], badges: { remote: ['own service', 'ok'] }, tone: 'ok' },
        { text: '<b>Must run once before the app:</b> choose an <b>init container</b>. Keep it short and safe to run again; a long database change belongs in a separate Job, not in every Pod start.', status: 'correct', flow: ['init>db'], ok: ['init'], badges: { init: ['before the app', 'ok'] } },
        { text: '<b>Never:</b> a large sidecar on every replica when only a few requests use it; a container with no memory limit; a helper the app does not wait for at startup; or two business services placed in one Pod just because they call each other often.', status: 'wrong', nodes: ['ml', 'hpa'], err: ['ml'], badges: { ml: ['no fat sidecars', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'A checkout service written in Java (Spring Boot) needs a fraud-scoring model. You decide where the model runs. Pick one option in each row and set the number of app copies, then read the diagram, the meters and the verdict. On every meter a <b>longer, greener bar is better</b>. The numbers are <em>illustrative</em>; what matters is the direction each choice moves them.',
    meterHelp: {
      'Latency added': 'Extra time each request spends reaching the model, on top of the model\'s own work. A longer bar means less added time, which is better.',
      'Memory overhead': 'How many copies of the model are held in memory and how much memory that takes. Fewer copies and a longer bar are better.',
      'Independent scaling': 'Whether the model can have a different number of copies from the app. A longer bar means more freedom, which is better.',
      'Upgrade blast radius': 'How much must be redeployed to ship a new model version. A longer bar means a smaller, safer rollout, which is better.',
      'Polyglot freedom': 'Whether callers and the model can be written in different programming languages. A longer bar is better.',
      'Ops complexity': 'How much there is to operate: extra containers, checks, services, alerts. A longer bar means simpler, which is better.'
    },
    controls: [
      { id: 'mode', label: 'Where the model runs', hint: 'The main decision: inside the app, next to it, or somewhere else.', type: 'seg', value: 'sidecar', options: [
        { v: 'lib', l: 'Library in the app', hint: 'The model code runs inside the app\'s own process. No extra call; tied to the app\'s language, memory and release.' },
        { v: 'sidecar', l: 'Sidecar in the Pod', hint: 'The model runs in its own container next to the app and is called on localhost. Any language and a very short call; one copy on every replica.' },
        { v: 'remote', l: 'Separate service', hint: 'The model runs in its own Pods with its own autoscaler. Scales and upgrades on its own; every call crosses the network and can fail.' },
        { v: 'ds', l: 'One agent per node (DaemonSet)', hint: 'One copy on each machine, shared by all Pods there. Few copies; meant for machine-level jobs such as log collection, not for per-request business logic.' }] },
      { id: 'lang', label: 'Language of the model compared with the app', hint: 'Whether the helper is written in the app\'s language.', type: 'seg', value: 'diff', options: [
        { v: 'same', l: 'Same (Java)', hint: 'The model can be called as ordinary code, so a library is possible without tricks.' },
        { v: 'diff', l: 'Different (Python)', hint: 'The model cannot simply be linked into the app. A library then needs a conversion or glue code; a sidecar or a service does not care.' }] },
      { id: 'scale', label: 'How many requests need the model', hint: 'Whether the model\'s load rises and falls with the app\'s load.', type: 'seg', value: 'coupled', options: [
        { v: 'coupled', l: 'Every request needs it', hint: 'Model load follows app load, so one model copy per app copy wastes nothing.' },
        { v: 'divergent', l: 'Few requests, or it needs a GPU', hint: 'The model needs far fewer copies than the app, or special hardware. One copy per app replica is then mostly waste.' }] },
      { id: 'rep', label: 'Copies of the app (replicas)', hint: 'How many Pods of the app run. With a library or a sidecar, each one holds a copy of the model.', type: 'range', min: 2, max: 200, step: 1, value: 30 }
    ],
    evaluate(s) {
      const R = s.rep, clamp = (x) => Math.max(0.05, Math.min(1, x));
      const diff = s.lang === 'diff', div = s.scale === 'divergent';
      const nodes = Math.ceil(R / 6);
      const copies = { lib: R, sidecar: R, remote: div ? Math.max(2, Math.ceil(R / 8)) : Math.max(2, Math.ceil(R / 2)), ds: nodes }[s.mode];
      const memPer = s.mode === 'lib' ? (diff ? 2.0 : 1.5) : 2.0;
      const mem = copies * memPer;
      const latMs = { lib: diff ? 0.05 : 0.01, sidecar: 0.3, ds: 0.5, remote: 3 }[s.mode];
      const metrics = [
        { k: 'Latency added', v: s.mode === 'lib' ? (diff ? 'inside the process, through glue code' : 'inside the process') : '≈ ' + latMs + ' ms per call' + (s.mode === 'remote' ? ' + a new thing that can fail' : ''), s: clamp(1 - latMs / 4) },
        { k: 'Memory overhead', v: copies + ' model copies ≈ ' + mem.toFixed(0) + ' GiB', s: clamp(1 - mem / (R * 2.2)) },
        { k: 'Independent scaling', v: s.mode === 'remote' ? 'own replicas + autoscaler' : s.mode === 'ds' ? 'one per node, scales with nodes' : 'scales with every app Pod', s: s.mode === 'remote' ? 0.95 : s.mode === 'ds' ? 0.5 : (div ? 0.15 : 0.6) },
        { k: 'Upgrade blast radius', v: s.mode === 'lib' ? 'rebuild + redeploy the app' : s.mode === 'sidecar' ? 'restarts every app Pod' : s.mode === 'ds' ? 'node by node, every Pod on that node' : 'one service rollout', s: { lib: 0.2, sidecar: 0.5, ds: 0.45, remote: 0.9 }[s.mode] },
        { k: 'Polyglot freedom', v: s.mode === 'lib' ? (diff ? 'needs a conversion or glue code' : 'only Java callers') : 'any language over HTTP/gRPC', s: s.mode === 'lib' ? (diff ? 0.1 : 0.4) : 0.95 },
        { k: 'Ops complexity', v: { lib: 'one container', sidecar: 'probes + limits per container', ds: 'node agent, host access, shared by all Pods', remote: 'service, targets, breaker, autoscaler' }[s.mode], s: { lib: 0.9, sidecar: 0.65, ds: 0.45, remote: 0.4 }[s.mode] }
      ];
      const notes = [];
      if (s.mode === 'lib' && diff) notes.push('Running a Python model inside a Java virtual machine (JVM) means converting it to the ONNX format, writing glue code to native code through the Java Native Interface (JNI) or a foreign function interface (FFI), or starting a child process. All three tie model releases to app releases.');
      if (s.mode === 'sidecar' && div) notes.push('Only a few requests need the model, but every one of ' + R + ' replicas pays for a copy. That is the classic case for a <b>separate service</b>.');
      if (s.mode === 'sidecar' && !div) notes.push('Model load and app traffic move together, so scaling them together is fine. Use a native sidecar with a startup probe so the app never starts before the model is loaded.');
      if (s.mode === 'remote') notes.push('Add a timeout shorter than the time allowed for the request, a circuit breaker and a fallback score. Scale it on requests in progress or GPU use, not on the app\'s CPU.');
      if (s.mode === 'ds') notes.push('One agent per node fits <b>node-level</b> jobs: log collection, metrics, the network plug-in, the per-node proxy of an ambient service mesh. For model calls on every request, all Pods on the node share one copy and the load per node is uneven.');
      if (s.mode === 'lib' && !diff) notes.push('Same language and every request needs it: a library is the cheapest option. Keep it behind an interface so you can move it out later.');
      let verdict;
      if (s.mode === 'lib') verdict = diff ? '⚠ <b>Poor fit: a library across two languages.</b> You save the extra call, but you need a conversion or glue code, and every model update becomes an app release. <b>To fix it:</b> choose the sidecar' + (div ? ', or a separate service since few requests need the model.' : '.') : (div ? '👍 <b>Acceptable for a small model, wasteful for a large one.</b> A library is cheap to run, but every replica holds the model in memory for the few requests that use it. <b>To improve it:</b> move the model to a separate service.' : '✅ <b>Good for a small helper in the app\'s own language that every request uses.</b> Fastest call and nothing extra to operate. The cost: a model update means releasing the app.');
      else if (s.mode === 'sidecar') verdict = div ? '⚠ <b>Bad fit: a "fat sidecar".</b> ' + R + ' copies of the model run, but only a few requests use them, so most of that memory is wasted. <b>To fix it:</b> choose "Separate service" and scale the model on its own.' : '✅ <b>Good for a helper that nearly every request uses' + (diff ? ' and that is written in another language' : '') + '.</b> The call stays on localhost and takes under a millisecond, and the model has its own container and memory limit. The cost: one model copy per replica.';
      else if (s.mode === 'remote') verdict = div ? '✅ <b>Good for a heavy or rarely used helper.</b> The model scales and upgrades on its own, with far fewer copies. The cost: a few milliseconds per call, and you need a timeout, a circuit breaker and a fallback.' : '👍 <b>Works, but slower than it needs to be.</b> Every request now crosses the network to reach the model. <b>If response time is tight:</b> choose the sidecar, since every request needs the model anyway.';
      else verdict = '⚠ <b>Wrong tool for this job.</b> One agent per node is right for machine-level helpers such as log collection and metrics, and rarely for business logic on every request. <b>To fix it:</b> choose a sidecar or a separate service.';
      return {
        metrics, verdict, notes,
        labels: {
          ml: s.mode === 'lib' ? { label: 'Model in app', sub: diff ? 'binding / FFI' : 'Java library' } : s.mode === 'ds' ? { label: 'Node agent', sub: 'DaemonSet, 1 per node' } : { label: 'Inference sidecar', sub: diff ? 'Python, :8000' : 'Java, :8000' },
          app: s.mode === 'lib' ? { label: 'App + model', sub: 'one process' } : { label: 'Spring Boot app', sub: 'main container' }
        },
        hide: s.mode === 'remote' ? ['ml'] : ['remote'],
        ok: s.mode === 'remote' && div ? ['remote'] : [],
        warn: s.mode === 'sidecar' && div ? ['ml'] : [],
        err: [],
        badges: s.mode === 'remote' ? { remote: [copies + ' replicas', 'info'] } : { ml: [copies + ' copies', div && s.mode !== 'ds' ? 'warn' : 'info'] },
        flow: s.mode === 'remote' ? ['client>ing', 'ing>app', 'app>remote'] : ['client>ing', 'ing>app', 'app>ml']
      };
    }
  },

  widget: {
    title: 'Pod builder: startup order, packing and where the model runs',
    caption: 'The top chart is a timeline of one Pod starting: one bar per container, pale while it starts and solid once it runs. The squares below are the machines (nodes) needed for the current traffic. Try this order. <b>1.</b> Read the timeline as it is: the init container runs first, then each helper, and the app starts last, when the model is loaded. That is the correct order. <b>2.</b> Press <b>Helpers start first</b> to switch to the old style: a red band appears where the app is ready and the model is not. Requests fail there, which is wrong. Switch back. <b>3.</b> Move the model between <b>inside the app</b>, <b>next to the app</b> and <b>its own service</b>, and compare the number of model copies, the nodes and the time per request. <b>4.</b> Drag <b>Traffic</b> up and see how many Pods and nodes each choice needs. The notes under the chart say which result is right, which is a problem, and when to choose each option.'
  },

  realWorld: {
    intro: 'The patterns were named in 2016 by the people who built Borg and Kubernetes; the platform took until 2025 to make sidecars first-class. Meanwhile the industry moved some sidecars back out of the Pod (ambient mesh) when their per-Pod cost stopped paying.',
    timeline: [
      { when: 'Jun 2016', who: 'Brendan Burns & David Oppenheimer (Google)', title: '"Design patterns for container-based distributed systems"', text: 'HotCloud \'16 paper. Containers are to distributed systems what objects were to OO software. Three groups: <b>single-container</b> management patterns, <b>single-node</b> patterns of co-operating containers (sidecar, ambassador, adapter), and <b>multi-node</b> patterns (leader election, work queue, scatter/gather).', src: 0 },
      { when: 'Jun 2016', who: 'Kubernetes blog', title: 'Container Design Patterns', text: 'Burns summarises the paper and points out that the <b>Pod</b> abstraction is what makes the single-node and multi-node patterns possible: a group of containers scheduled together sharing network and volumes.', src: 1 },
      { when: 'Sep 2016', who: 'Lyft', title: 'Envoy released as open source', text: 'A C++ L7 proxy built to run next to every service, any language, during Lyft\'s move from a monolith to services. It became the sidecar data plane for Istio and many other meshes.', src: 2 },
      { when: 'Aug 2023', who: 'CNCF', title: 'KEDA graduates', text: 'Kubernetes Event-Driven Autoscaling becomes a CNCF graduated project: scale Deployments and Jobs on queue lag and other event sources, including <b>to zero</b>, by feeding the HPA external metrics.', src: 3 },
      { when: 'Nov 2024', who: 'Istio', title: 'Ambient mode GA in 1.24', text: 'A service mesh <b>without per-Pod sidecars</b>: a per-node ztunnel for L4/mTLS and optional waypoint proxies for L7. Sidecar mode stays supported. The trade: less per-Pod overhead and no app restarts for proxy upgrades.', src: 4 },
      { when: 'Nov 2024', who: 'CNCF', title: 'Dapr graduates', text: 'Dapr, a <b>sidecar runtime</b> that gives any language building blocks (state, pub/sub, service invocation, workflows) over HTTP/gRPC on localhost, becomes a CNCF graduated project.', src: 5 },
      { when: 'Apr 2025', who: 'Kubernetes (SIG Node)', title: 'Native sidecar containers stable in v1.33', text: 'KEP-753: sidecars are <b>init containers with <code>restartPolicy: Always</code></b>. They start before the app, keep running, do not block Pod completion and are stopped after the main containers. First available in 1.28 (alpha); stable in 1.33.', src: 6 },
      { when: 'Sep 2025', who: 'Kubernetes', title: 'Pod-level resources beta in v1.34', text: 'Requests and limits can be set for the <b>Pod as a whole</b>, so containers (sidecars included) share one budget instead of each needing a tight limit.', src: 7 }
    ],
    lessons: [
      '<b>The Pod is the unit of co-scheduling and co-scaling.</b> Put containers together only when they must share fate.',
      'Sidecars were a convention for years; the startup and shutdown races were real until <b>native sidecars</b> fixed them in the platform.',
      'Per-Pod helpers multiply cost by replica count. Meshes moved to <b>per-node</b> designs (ambient) once that bill got large.',
      'Scale on the <b>right signal</b>: CPU for request handlers, queue lag for workers (KEDA), and keep big helpers on their own scaling curve.'
    ],
    sources: [
      { title: 'Design patterns for container-based distributed systems (HotCloud \'16)', url: 'https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns', pub: 'Burns & Oppenheimer, USENIX, 2016' },
      { title: 'Container Design Patterns', url: 'https://kubernetes.io/blog/2016/06/container-design-patterns/', pub: 'Kubernetes blog, 2016' },
      { title: 'Envoy Project Journey Report', url: 'https://www.cncf.io/reports/envoy-project-journey-report/', pub: 'CNCF, 2020' },
      { title: 'CNCF announces graduation of Kubernetes autoscaler KEDA', url: 'https://www.cncf.io/announcements/2023/08/22/cloud-native-computing-foundation-announces-graduation-of-kubernetes-autoscaler-keda/', pub: 'CNCF, 2023' },
      { title: 'Istio\'s Ambient Mode Reaches General Availability in v1.24', url: 'https://istio.io/blog/2024/ambient-reaches-ga/', pub: 'Istio, 2024' },
      { title: 'CNCF announces Dapr graduation', url: 'https://cncf.io/announcements/2024/11/12/cloud-native-computing-foundation-announces-dapr-graduation', pub: 'CNCF, 2024' },
      { title: 'Kubernetes v1.33: Octarine (release blog)', url: 'https://kubernetes.io/blog/2025/04/23/kubernetes-v1-33-release/', pub: 'Kubernetes, 2025' },
      { title: 'Kubernetes v1.34: Pod Level Resources Graduated to Beta', url: 'https://kubernetes.io/blog/2025/09/22/kubernetes-v1-34-pod-level-resources/', pub: 'Kubernetes, 2025' },
      { title: 'Sidecar Containers (docs)', url: 'https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/', pub: 'Kubernetes documentation' },
      { title: 'KEP-753: Sidecar Containers', url: 'https://www.k8s.dev/resources/keps/753/', pub: 'Kubernetes SIG Node' }
    ]
  },

  tradeoffs: {
    headers: ['Option', 'Latency', 'Scaling', 'Language', 'Upgrade', 'Best for'],
    rows: [
      ['<b>Shared library</b>', 'None added: runs inside the app process.', 'Scales with the app.', 'Same language (or a binding).', 'Rebuild every app that uses it.', 'Small, frequently called logic in the same language.'],
      ['<b>Sidecar</b>', 'About 0.1–1 ms over localhost (estimate).', 'Tied to the app: one copy per replica.', 'Any.', 'Restarts every Pod.', 'Helpers used on every request that should live and die with the app: proxy, model, adapter.'],
      ['<b>Separate service</b>', 'About 1–5 ms, plus new ways to fail (estimate).', 'Scales on its own.', 'Any.', 'One rollout.', 'Heavy features, ones that need a graphics processor (GPU), or rarely used ones.'],
      ['<b>DaemonSet agent</b>', 'One hop on the same node.', 'One copy per node.', 'Any.', 'Node by node.', 'Node-level plumbing: logs, metrics, the container network interface (CNI) plugin, ztunnel.'],
      ['<b>Init container</b>', 'Adds to startup time only.', 'Does not apply: runs once each time a Pod starts.', 'Any.', 'With the Pod.', 'Fetching secrets, rendering config, warm-up, small migrations.']
    ]
  },

  failures: [
    { f: 'Startup race (old-style sidecar)', detect: 'Errors spike in the first seconds after each rollout, with "connection refused" to localhost.', fix: 'Use a native sidecar (an init container with restartPolicy: Always) plus a startupProbe. Or make the app\'s readiness check test the dependency.' },
    { f: 'Sidecar killed for running out of memory (OOMKilled)', detect: 'The last termination reason on one container is <code>OOMKilled</code>, and its restart count keeps rising.', fix: 'Size memory from the working set plus headroom. Set the memory request equal to the limit. Alert at 80 % of the limit.' },
    { f: 'CPU throttled even though average use is low', detect: 'More than about 5 % of the Linux scheduler\'s time slices (CFS periods) are throttled. The 99th-percentile latency (p99) rises while average CPU stays low.', fix: 'Remove CPU limits on containers where latency matters (keep the requests), or raise them. Size thread pools to the CPU request.' },
    { f: 'A large sidecar copied into every replica', detect: 'The sidecar\'s requests are a large share of the Pod\'s. Nodes fill up on memory, not CPU.', fix: 'Move the helper to its own Deployment or to a DaemonSet. Consider per-node designs such as Istio ambient mode.' },
    { f: 'The two autoscalers fight (HPA and VPA)', detect: 'Replica count and requests swing up and down. The Vertical Pod Autoscaler (VPA) evicts Pods while the Horizontal Pod Autoscaler (HPA) is adding them.', fix: 'Do not let both act on CPU or memory for the same workload. Run the VPA in recommend-only mode, or drive the HPA from a custom metric.' },
    { f: 'All replicas on one node or zone', detect: 'Draining one node, or losing one zone, leaves the service with zero ready Pods.', fix: 'Spread replicas across zones with topologySpreadConstraints and across nodes with Pod anti-affinity. Add a PodDisruptionBudget (PDB) with minAvailable.' },
    { f: 'Init container blocks forever', detect: 'Pods stuck in <code>Init:0/1</code> or <code>Init:CrashLoopBackOff</code>.', fix: 'Make init steps safe to repeat and give them timeouts. Run long migrations as a separate Job, not at every Pod start.' }
  ],

  interview: [
    { q: 'What are the sidecar, ambassador and adapter patterns?', a: '<p>All three are <b>single-node patterns</b> from Burns and Oppenheimer (HotCloud 2016): co-operating containers in one Pod sharing network and volumes.</p><ul><li><b>Sidecar</b>: extends or enhances the main container (log shipper, config reloader, model server).</li><li><b>Ambassador</b>: proxies the app\'s <b>outbound</b> connections. The app talks to localhost, and the ambassador handles discovery, sharding, encryption (Transport Layer Security, TLS) and retries.</li><li><b>Adapter</b>: presents a <b>standard interface outward</b>, such as converting app-specific metrics or logs into a common format.</li></ul><p>A common misreading: "sidecar" is used loosely for all three. In an interview, name the direction: the ambassador handles outbound calls, the adapter shapes what others read from you.</p>', lvl: 'core' },
    { q: 'What are the multi-node patterns in the paper?', a: '<ul><li><b>Leader election</b>: replicas compete for a lease (e.g. a Kubernetes Lease object); only the leader does the singleton work. Can be packaged as a sidecar so any language gets it.</li><li><b>Work queue</b>: a generic queue plus a user-supplied container that processes one item; the framework handles distribution and retries.</li><li><b>Scatter/gather</b>: a root fans a request out to many leaves (shards) and merges the results, as in search.</li></ul><p>The point of the paper is that containers make these <b>reusable, language-neutral building blocks</b>, as objects did for object-oriented (OO) programming.</p>', lvl: 'core' },
    { q: 'What is a native sidecar in Kubernetes and what problem does it solve?', a: '<p>Since Kubernetes Enhancement Proposal (KEP) 753 (alpha in 1.28, on by default from 1.29, stable in <b>v1.33</b>, 2025), a sidecar is an <b>init container with <code>restartPolicy: Always</code></b>.</p><ul><li>It starts in init order, and the next container waits until it has <b>started</b> (startup probe passed), so the app never races its proxy.</li><li>It keeps running and is restarted if it exits.</li><li>It does <b>not block Pod completion</b>, so Jobs with a mesh proxy finish.</li><li>It is <b>stopped after</b> the main containers on termination, so logs flush and outbound calls drain.</li></ul><p>Before this, teams used hacks: <code>postStart</code> hooks that wait, shell wrappers, or the proxy\'s "quit" endpoint at the end of a Job.</p>', lvl: 'core' },
    { q: 'A Spring Boot app needs a Python machine learning (ML) model. Library, sidecar or separate service?', a: '<p>Decide on five questions:</p><ul><li><b>Language</b>: for a Python-only model, a library means exporting to ONNX (Open Neural Network Exchange) or using a native binding. A sidecar or a service keeps it in Python.</li><li><b>Latency budget</b>: a sidecar adds roughly sub-millisecond transport over localhost (measure it). A remote service adds a few ms and a new way to fail.</li><li><b>Scaling together</b>: if every request needs a score, scaling the model with the app is fine. If only 5 % do, or the model needs a graphics processor (GPU), a sidecar wastes a model copy per replica: use a separate service.</li><li><b>Memory</b>: model size × app replicas for a library or sidecar, versus model size × model replicas for a service.</li><li><b>Upgrade blast radius and ownership</b>: a sidecar change restarts every app Pod. A service rolls out once and can be owned by the ML team.</li></ul><p>My default: sidecar for small CPU models on the hot path, separate service for big or GPU models, library only if it is the same language and tiny.</p>', fu: 'How would you call the sidecar safely from Java?', lvl: 'deep' },
    { q: 'How do requests and limits translate into quality-of-service (QoS) classes, and why does it matter for sidecars?', a: '<ul><li><b>Guaranteed</b>: every container in the Pod has CPU and memory limits equal to requests.</li><li><b>Burstable</b>: at least one container has a request or limit, but not Guaranteed.</li><li><b>BestEffort</b>: no container sets any.</li></ul><p>Under node memory pressure the kubelet evicts BestEffort first, then Burstable Pods using more than their requests. A single sidecar with no limits makes the whole Pod Burstable. Memory limits are enforced per container by the out-of-memory (OOM) killer (<code>OOMKilled</code>, exit 137). CPU limits are enforced by throttling, never by killing.</p>', lvl: 'core' },
    { q: 'Why do some teams remove CPU limits?', a: '<p>CPU limits use the quota of the Linux Completely Fair Scheduler (CFS). In each 100 ms period a container may use <code>limit × 100 ms</code> of CPU time. A multi-threaded Java virtual machine (JVM) can burn its quota in the first few ms of a period, during garbage collection (GC), just-in-time (JIT) compilation or a burst of requests. It is then <b>throttled</b> until the next period. That adds tens of ms to the 99th-percentile latency (p99), even at low average usage.</p><p>Many teams keep <b>CPU requests</b> (they drive scheduling and fair share under contention) and drop CPU limits on latency-sensitive services, while <b>keeping memory limits</b>. Watch the throttled-periods counter from cAdvisor. The trade-off: without limits a noisy neighbour can use idle CPU, but requests still guarantee each container its share.</p>', lvl: 'deep' },
    { q: 'HPA vs VPA vs KEDA: when do you use each?', a: '<ul><li><b>Horizontal Pod Autoscaler (HPA)</b>: changes the replica count from CPU, memory, or custom and external metrics. Good for stateless request handlers.</li><li><b>Vertical Pod Autoscaler (VPA)</b>: recommends or sets requests and limits per container. Good for right-sizing, and for workloads that cannot scale out. Do not run it in auto mode on the same CPU or memory metric as an HPA.</li><li><b>Kubernetes Event-Driven Autoscaling (KEDA)</b>, a Cloud Native Computing Foundation (CNCF) project that graduated in 2023: scales from queue lag, stream offsets, schedules and many other sources, including <b>scale to zero</b>. It feeds an HPA underneath.</li></ul><p>Remember that the HPA scales the <b>whole Pod</b>, so sidecars come along. Pod startup time (for example, loading a model) sets how fast scale-out can react.</p>', lvl: 'core' },
    { q: 'How do you keep a service available during node drains and zone failures?', a: '<ul><li><b>PodDisruptionBudget</b> (<code>minAvailable</code> or <code>maxUnavailable</code>) limits <b>voluntary</b> disruptions such as drains and cluster upgrades. It does nothing for node crashes.</li><li><b>topologySpreadConstraints</b> over the zone and hostname labels with <code>maxSkew: 1</code> spread replicas evenly.</li><li><b>Pod anti-affinity</b> (preferred) keeps replicas off the same node; required anti-affinity can make Pods unschedulable at scale.</li></ul><p>Pitfall: a PodDisruptionBudget (PDB) with <code>minAvailable</code> equal to the replica count blocks every drain.</p>', lvl: 'core' },
    { q: 'What is Dapr, and when would you choose it over a library?', a: '<p>Dapr is a <b>sidecar runtime</b> (a Cloud Native Computing Foundation (CNCF) project, graduated 2024). The app calls <code>localhost</code> over HTTP or gRPC for building blocks such as state, publish/subscribe messaging, service calls, secrets, bindings and workflows. The components behind them (Redis, Kafka, a cloud store) are configured in YAML.</p><p>Choose it when services are written in many languages and you want the same patterns in all of them, or to swap infrastructure without code changes. The cost: an extra process per Pod, one more hop, and an API limited to what every backend supports. A Java-only shop with Spring Cloud Stream and Resilience4j may not need it.</p>', lvl: 'deep' },
    { q: 'Startup ordering pitfalls: what goes wrong and how do you fix them?', a: '<ul><li><b>App before proxy/model</b>: first requests fail. Fix with native sidecars + startupProbe.</li><li><b>Migrations in every Pod</b>: an init container running Flyway in 30 replicas at once relies on a database lock and slows every rollout. Fix: run migrations as a one-off Job (or a Helm hook or Argo CD sync wave), and keep init containers fast and safe to repeat.</li><li><b>Readiness that lies</b>: readiness passes before caches or models are warm. Use a startupProbe for slow starts and readiness for "can serve now".</li><li><b>Shutdown order</b>: the proxy is killed before the app finishes its requests. Native sidecars stop after the main containers. Add a <code>preStop</code> sleep so endpoints are updated before the app handles the stop signal (SIGTERM).</li></ul>', lvl: 'deep' },
    { q: 'Sidecar mesh vs ambient / node-level mesh?', a: '<p>A proxy in every Pod costs CPU and memory times the replica count, needs a Pod restart to upgrade, and adds two proxy hops per call. Istio ambient mode (generally available (GA) in 1.24, 2024) splits the proxy. Connection-level work (layer 4 (L4): mutual TLS (mTLS) encryption and identity) moves into a per-node ztunnel. Request-level work (layer 7 (L7): routing, retries, policy) moves into optional waypoint proxies. The trade: lower overhead and independent upgrades, against a node component shared by many tenants and a newer way of operating. Many teams keep sidecars where they need L7 policy per workload.</p>', lvl: 'deep' },
    { q: 'Tell me about a time you moved a component in or out of a Pod.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: a checkout service ran a 2 GiB fraud-model sidecar on all 40 replicas. Nodes were full on memory, and only about 10 % of calls needed a score.<br><b>Task</b>: cut cost without breaking the 150 ms budget for 99th-percentile latency (p99).<br><b>Action</b>: measured the sidecar\'s share of requests (about 70 % of Pod memory). Wrote an architecture decision record (ADR) comparing sidecar and service. Moved the model to its own Deployment with 6 replicas, scaled by KEDA (Kubernetes Event-Driven Autoscaling) on in-flight requests. Added a 40 ms timeout, a circuit breaker and a fallback score in the app.<br><b>Result</b>: memory requests fell by more than half, with about 30 % fewer nodes. p99 rose about 3 ms and stayed within budget. The machine learning (ML) team now ships models without an app release.', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Deployment: init migration, native inference sidecar, resources and probes', lang: 'yaml',
      code: `apiVersion: apps/v1
kind: Deployment
metadata: { name: checkout }
spec:
  replicas: 6
  selector: { matchLabels: { app: checkout } }
  template:
    metadata: { labels: { app: checkout } }
    spec:
      initContainers:
        - name: migrate                      # runs once, must exit 0
          image: registry.example.com/checkout-migrate:1.8.0
          resources: { requests: { cpu: 100m, memory: 128Mi }, limits: { memory: 128Mi } }
        - name: fraud-model                  # native sidecar (K8s >= 1.29, stable 1.33)
          image: registry.example.com/fraud-model:3.2.0
          restartPolicy: Always
          ports: [{ containerPort: 8000 }]
          resources: { requests: { cpu: "1", memory: 2Gi }, limits: { memory: 2Gi } }
          startupProbe:                      # app starts only after the model is loaded
            httpGet: { path: /ready, port: 8000 }
            periodSeconds: 2
            failureThreshold: 30
      containers:
        - name: app
          image: registry.example.com/checkout:4.11.0
          env: [{ name: FRAUD_URL, value: "http://localhost:8000" }]
          resources: { requests: { cpu: 500m, memory: 768Mi }, limits: { memory: 768Mi } }
          readinessProbe: { httpGet: { path: /actuator/health/readiness, port: 8080 } }
          livenessProbe:  { httpGet: { path: /actuator/health/liveness,  port: 8080 } }
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: topology.kubernetes.io/zone
          whenUnsatisfiable: ScheduleAnyway
          labelSelector: { matchLabels: { app: checkout } }`,
      note: 'No CPU limits on purpose (requests still drive scheduling); memory request = limit per container. The Pod is <b>Burstable</b>; it would be Guaranteed only if every container set CPU and memory limits equal to requests. Add a <code>PodDisruptionBudget</code> with <code>minAvailable: 5</code> for drains.'
    },
    {
      title: 'Spring Boot 3: RestClient to the localhost sidecar with timeouts and fallback', lang: 'java',
      code: `@Configuration
class FraudClientConfig {
  @Bean
  RestClient fraudRestClient(@Value("\${FRAUD_URL}") String baseUrl) {
    var settings = ClientHttpRequestFactorySettings.defaults()   // org.springframework.boot.http.client, Boot 3.4+
        .withConnectTimeout(Duration.ofMillis(50))
        .withReadTimeout(Duration.ofMillis(80));                  // below the p99 budget
    return RestClient.builder()
        .baseUrl(baseUrl)
        .requestFactory(ClientHttpRequestFactoryBuilder.detect().build(settings))
        .build();
  }
}

record ScoreRequest(String orderId, BigDecimal amount, String country) {}
record ScoreResponse(double score, String modelVersion) {}

@Service
class FraudScorer {
  private static final Logger log = LoggerFactory.getLogger(FraudScorer.class);
  private final RestClient client;
  FraudScorer(RestClient fraudRestClient) { this.client = fraudRestClient; }

  double score(ScoreRequest req) {
    try {
      ScoreResponse r = client.post().uri("/v1/score")
          .contentType(MediaType.APPLICATION_JSON)
          .body(req)
          .retrieve()
          .body(ScoreResponse.class);
      return r.score();
    } catch (RestClientException e) {          // refused (sidecar restarting) or timed out
      log.warn("fraud sidecar unavailable, using rules fallback: {}", e.getMessage());
      return 0.5;                              // route to manual review rather than fail checkout
    }
  }
}`,
      note: 'Even on localhost, set timeouts: an OOMKilled or throttled sidecar must not hold request threads. The settings and builder classes are the Boot 3.4+ API in the <code>http.client</code> package; older 3.x versions use <code>ClientHttpRequestFactories</code>. Wrap with a Resilience4j circuit breaker if failures are frequent.'
    },
    {
      title: 'Python 3.11 FastAPI inference sidecar + KEDA ScaledObject for the async path', lang: 'python',
      code: `# app.py  -  run: uvicorn app:app --host 127.0.0.1 --port 8000 --workers 1
from contextlib import asynccontextmanager
from fastapi import FastAPI, Response
from pydantic import BaseModel
import onnxruntime as ort, numpy as np

state: dict = {}

@asynccontextmanager
async def lifespan(app: FastAPI):
    state["sess"] = ort.InferenceSession("/models/fraud.onnx")   # slow: startupProbe waits
    yield
    state.clear()

app = FastAPI(lifespan=lifespan)

class ScoreRequest(BaseModel):
    orderId: str
    amount: float
    country: str

@app.get("/ready")
def ready(resp: Response):
    if "sess" not in state:
        resp.status_code = 503
    return {"ready": "sess" in state}

@app.post("/v1/score")
def score(req: ScoreRequest):
    x = np.array([[req.amount, hash(req.country) % 1000]], dtype=np.float32)
    out = state["sess"].run(None, {state["sess"].get_inputs()[0].name: x})
    return {"score": float(out[0].ravel()[0]), "modelVersion": "3.2.0"}

# keda-scaledobject.yaml (async scoring workers, separate Deployment)
# apiVersion: keda.sh/v1alpha1
# kind: ScaledObject
# metadata: { name: fraud-workers }
# spec:
#   scaleTargetRef: { name: fraud-workers }
#   minReplicaCount: 0
#   maxReplicaCount: 20
#   triggers:
#     - type: kafka
#       metadata: { bootstrapServers: kafka:9092, consumerGroup: fraud, topic: score-requests, lagThreshold: "100" }`,
      note: 'Bind to <code>127.0.0.1</code>: only containers in the same Pod can reach it. <code>hash()</code> on strings is salted per process in Python, so a real model would use a stable encoding; it is kept here only to show the shape. Sync <code>def</code> endpoints run in FastAPI\'s thread pool, so CPU-bound inference does not block the event loop.'
    }
  ],

  related: ['service-mesh', 'twelve-factor', 'ai-architecture', 'platform-engineering', 'deployment-strategies', 'sd:llm-inference']
});
