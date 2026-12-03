(function () {
/* rolling deploy + disposability model for the calculator */
function calc(v) {
  const surge = Math.max(1, Math.ceil(0.25 * v.N));
  const waves = Math.ceil(v.N / surge);
  const deployS = waves * (v.S + 10) + v.G;                 // +10 s readiness checks per wave (estimate)
  const D = v.D / 1000, LAG = 2;                            // ~2 s for endpoint removal to reach every proxy (estimate)
  const risk = v.R * (D + LAG);                             // in-flight + misrouted, summed over all pods
  const pre = Math.min(v.G, 5), drain = Math.max(0, v.G - pre);
  const lost = v.G <= 0 ? risk : v.R * Math.max(0, LAG - pre) + v.R * D * Math.max(0, 1 - drain / D);
  const scaleOut = 15 + 10 + v.S + 10;                      // HPA sync + schedule/pull + start + readiness
  return { waves, deployS, risk, lost, scaleOut };
}

SD.register({
  slug: 'twelve-factor',
  domain: 4,
  title: 'The 12-Factor App',
  examples: 'Heroku, Spring Boot, Kubernetes',
  tagline: 'Twelve rules from the hosting company Heroku (2011) for building a service that a cloud platform can <b>run anywhere, kill and replace at any moment, and copy to handle more load</b>: one codebase, settings supplied from outside, no data kept inside the running copy, fast start, clean stop, and logs written as a stream.',
  tldr: {
    problem: 'Many apps were written for one server that a person looks after by hand. They break when a platform such as Kubernetes starts, stops, copies and moves them automatically. Their settings are built into the app, logged-in users are remembered only in memory, logs go to a file on the local disk, and every deploy cuts off requests that were still running.',
    idea: 'Build <b>one unchangeable package</b> (an image) from one codebase. Combine it with <b>settings supplied by the environment</b> (config) to make a release. Run that release as <b>processes that keep nothing important inside themselves</b> (stateless) and that can be thrown away at any time (disposable). Each process listens on a network port, keeps its data in <b>backing services</b> (a database, a cache, file storage reached over the network), and writes its logs to <b>standard output (stdout)</b>, the normal output stream of a program, where the platform collects them.',
    insight: 'The twelve factors are a <b>contract between the app and the platform</b>. Kubernetes can only add copies, replace broken ones and roll out new versions if it is allowed to kill any copy at any moment. Most "Kubernetes problems" in interviews are really an app that breaks one of the twelve rules.',
    numbers: [
      { v: '2011', l: 'Adam Wiggins publishes 12factor.net, based on Heroku’s experience (12factor.net)' },
      { v: '30 s', l: 'how long Kubernetes waits by default after asking a process to stop (the SIGTERM signal) before it kills it by force (SIGKILL); the setting is terminationGracePeriodSeconds' },
      { v: '15', l: 'factors in Kevin Hoffman’s Beyond the Twelve-Factor App (O’Reilly, 2016)' }
    ]
  },

  intro: {
    what: 'For a long time a web application ran on <b>one server that someone set up by hand</b>. Its settings were in a file on that machine, logged-in users were remembered in its memory, and its logs were written to its disk. That is fine while there is exactly one copy and it never moves.<br><br>Today a <b>platform</b> runs the application for you. The best-known one is <b>Kubernetes</b>. You hand it a packaged application (an <b>image</b>), and it runs one or more copies. A running copy is called a <b>pod</b> in Kubernetes, and several identical copies are called <b>replicas</b>. The platform starts, stops, copies and moves these copies on its own: it adds copies when traffic grows (scaling out), replaces them one at a time when you ship a new version (a rolling deploy), and restarts them elsewhere when a machine fails.<br><br><b>The Twelve-Factor App</b> is a checklist for building applications that survive this treatment. Adam Wiggins, a co-founder of Heroku, wrote it in 2011. Heroku was an early <b>platform as a service (PaaS)</b>: a service that runs your code so you do not manage servers. Each factor is one rule, numbered I to XII.<br><br>The rules fall into four groups:<br>• <b>How it is built:</b> one codebase (I), all dependencies declared (II), and a strict order of build, release, run (V).<br>• <b>What comes from outside:</b> settings come from the environment (III), databases and similar services are attached by an address in those settings (IV), and development looks like production (X).<br>• <b>How it runs:</b> processes keep no state of their own (VI), listen on a port (VII), scale by adding more processes (VIII), and start fast and stop cleanly (IX).<br>• <b>How it is operated:</b> logs are a stream written to stdout (XI), and one-off tasks run the same way as the app (XII).<br><br>The idea behind all twelve: the app promises that <b>any copy can be killed, copied or moved at any time without anyone noticing</b>. In return, the platform can build once, configure per environment, scale, repair and deploy without a person logging in to a server.<br><br>Why it matters: an app that breaks these rules still starts on Kubernetes. It then fails in ways that look like platform bugs: users logged out at random, errors during every deploy, logs that vanish.',
    analogy: {
      icon: '🚚',
      title: 'Shipping containers instead of hand-loaded cargo',
      text: 'Before standard containers, every ship was loaded by hand and every port needed to know the cargo. A standard box with labels on the outside (<b>config</b>) can be moved by any crane, on any ship. The box carries nothing that depends on the ship (<b>no local state</b>), and it can be swapped if damaged (<b>disposable</b>). The analogy stops at state: a real app still needs a database, which is simply kept <b>outside</b> the box.'
    },
    problem: 'Your Spring Boot service (Spring Boot is a common Java framework) runs on one virtual machine (VM). Its settings are in a file that someone edited on that machine. The sessions of logged-in users live in the memory of the server. Logs go to <code>/var/log/app.log</code>. You move it to Kubernetes and run <b>three replicas</b>. Four things go wrong:<br><br><b>1. Users are logged out.</b> Alice logs in on pod 1. Her next click is sent to pod 2, which has never heard of her.<br><b>2. Staging and production differ.</b> Each was built with its own settings file, so staging never tested what production runs.<br><b>3. Every deploy shows errors.</b> Old pods are killed while requests are still running, so users see a burst of <b>502</b> errors (the HTTP code for "the server behind the proxy did not answer").<br><b>4. Logs disappear.</b> When a pod dies, its disk and its log file die with it.<br><br>The question the twelve factors answer is: <b>what must an app promise so that a platform can run many copies of it safely?</b>',
    story: [
      {
        stage: 'naive',
        title: 'A pet server',
        text: 'One virtual machine, set up by hand. The application file (a Java archive, JAR) reads <code>/etc/app/prod.properties</code>, keeps the <b>session of each logged-in user in memory</b>, and writes uploads and logs to the local disk. A deploy is "copy the new JAR and restart". People call this a <b>pet server</b>: it has a name and is cared for by hand. <b>This works until</b> you need a second copy, or the one copy is replaced.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: 'browser', kind: 'client', at: [70, 0] },
            { id: 'app', label: 'App VM', sub: 'session in RAM', kind: 'service', at: [210, 0] },
            { id: 'disk', label: 'Local disk', sub: 'logs + uploads', kind: 'store', at: [350, 0] },
            { id: 'cfg', label: 'prod.properties', sub: 'edited by hand', kind: 'policy', at: [210, 110] },
            { id: 'db', label: 'Postgres', sub: 'db01:5432', kind: 'store', at: [350, 110] }
          ],
          edges: [{ from: 'u', to: 'app' }, { from: 'app', to: 'disk' }, { from: 'cfg', to: 'app' }, { from: 'app', to: 'db' }],
          flow: ['u>app', ['app>disk', 'app>db']]
        }
      },
      {
        stage: 'breaks',
        title: 'Three copies, a scale-in and a deploy',
        text: 'On Kubernetes the platform <b>adds, removes and replaces</b> copies whenever it wants. The next request of a user lands on another pod, which has no session, so the user must log in again. Removing a pod (a scale-in) deletes its uploads and logs. A pod is killed in the middle of a request, so users see <b>502</b> errors. Staging was built with a different properties file, so it never tested what production runs. <b>This is the problem:</b> the app keeps things inside one copy (state, settings, logs) that the platform is free to destroy.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: 'logged out', kind: 'client', at: [70, 0] },
            { id: 'lb', label: 'Load balancer', sub: 'round robin', kind: 'edge', at: [210, 0] },
            { id: 'p1', label: 'Pod 1', sub: 'has session', kind: 'service', at: [70, 110] },
            { id: 'p2', label: 'Pod 2', sub: 'no session', kind: 'service', at: [210, 110] },
            { id: 'p3', label: 'Pod 3', sub: 'killed', kind: 'service', at: [350, 110] },
            { id: 'disk', label: 'Pod disk', sub: 'logs gone', kind: 'store', at: [350, 220] }
          ],
          edges: [{ from: 'u', to: 'lb' }, { from: 'lb', to: 'p1' }, { from: 'lb', to: 'p2' }, { from: 'lb', to: 'p3' }, { from: 'p3', to: 'disk' }],
          flow: ['u>lb', ['lb>p2', 'lb>p3']],
          err: ['p3', 'disk'], warn: ['p2', 'u'],
          badges: { p3: ['502', 'err'], p2: ['login again', 'warn'], disk: ['lost', 'err'] }
        }
      },
      {
        stage: 'fix',
        title: 'Disposable copies, state outside',
        text: 'One image is built once and moved unchanged from staging to production. Settings arrive as <b>environment variables</b> (named values the platform passes to the process) and secrets. Sessions and files go to <b>backing services</b> (Redis, object storage). Pods start fast, stop <b>gracefully</b> (they finish running requests first), and print logs to <b>stdout</b>, where a collector picks them up. <b>This is the fix because</b> nothing valuable lives inside a pod any more, so any pod can die at any time and no user notices. <b>Choose otherwise</b> for the database itself: it must keep its disk and identity, so run it as a managed service.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: 'stay logged in', kind: 'client', at: [70, 0] },
            { id: 'lb', label: 'Load balancer', sub: 'ready pods only', kind: 'edge', at: [210, 0] },
            { id: 'p1', label: 'Pod 1', sub: 'stateless', kind: 'service', at: [70, 110] },
            { id: 'p2', label: 'Pod 2', sub: 'stateless', kind: 'service', at: [210, 110] },
            { id: 'p3', label: 'Pod 3', sub: 'draining', kind: 'service', at: [350, 110] },
            { id: 'redis', label: 'Redis', sub: 'sessions', kind: 'cache', at: [70, 220] },
            { id: 'log', label: 'Log collector', sub: 'stdout stream', kind: 'queue', at: [350, 220] }
          ],
          edges: [{ from: 'u', to: 'lb' }, { from: 'lb', to: 'p1' }, { from: 'lb', to: 'p2' }, { from: 'p1', to: 'redis' }, { from: 'p2', to: 'redis' }, { from: 'p3', to: 'log' }],
          flow: ['u>lb', 'lb>p2', 'p2>redis', 'p3>log'],
          ok: ['p1', 'p2', 'redis', 'log'], warn: ['p3'],
          badges: { p3: ['graceful stop', 'ok'], redis: ['session kept', 'ok'] }
        }
      }
    ],
    usedBy: ['Heroku (origin of the method)', 'Spring Boot and Spring Cloud', 'Kubernetes Deployments', 'Cloud Foundry', 'Google Cloud Run', 'AWS (maintainer since 2024)'],
    whenToUse: [
      'Any <b>web service or background worker that keeps no data of its own</b> and will run as several replicas on Kubernetes, on a platform as a service, or on serverless containers',
      'You want <b>one build moved unchanged</b> through development, staging and production, with automatic rollouts and rollbacks',
      'You need <b>autoscaling</b> (the platform adds and removes copies with the load) or frequent deploys, so copies must start fast and die without losing work'
    ],
    whenNot: [
      'The <b>database itself</b> or other stateful systems (Kafka, Elasticsearch): they need stable identity and disks, so use StatefulSets or a managed service (see <a href="container-patterns.html">Advanced Container Patterns</a>)',
      'Desktop, mobile or embedded software: the factors assume a server platform that runs your processes',
      'As a <b>reason for a rewrite</b>: fix the violations that hurt (state, config, shutdown) first; the rest can wait'
    ],
    glossary: [
      { term: 'Container / image', def: 'An image is a packaged application with everything it needs to run. A container is one running instance of an image, isolated from other programs on the machine.' },
      { term: 'Kubernetes / pod / replica', def: 'Kubernetes is a platform that runs containers on a group of machines. A pod is its smallest unit: one running copy of your app. Replicas are identical pods of the same app.' },
      { term: 'Deployment / rolling deploy', def: 'A Deployment is the Kubernetes object that keeps N replicas of one version running. A rolling deploy replaces old pods with new ones a few at a time, so the service stays up.' },
      { term: 'Config / environment variable', def: 'Config is everything that differs between environments: addresses, passwords, sizes. An environment variable is a named value the platform passes to a process when it starts.' },
      { term: 'ConfigMap / Secret', def: 'Kubernetes objects that hold config values (ConfigMap) and sensitive values such as passwords (Secret), and hand them to pods.' },
      { term: 'Build, release, run', def: 'Build turns code into an image. Release combines that image with the config of one environment. Run starts processes from a release.' },
      { term: 'Image digest', def: 'A fingerprint (a hash such as sha256:9f3…) that identifies one exact image. Deploying by digest guarantees that every environment runs the same bytes.' },
      { term: 'Backing service', def: 'Any service the app reaches over the network: a database, a cache, a queue, a mail server. It is attached by an address in config and can be swapped without a code change.' },
      { term: 'Stateless process', def: 'A process that keeps nothing it needs for the next request in its memory or on its local disk. Everything that must last is in a backing service.' },
      { term: 'Sticky session', def: 'A load balancer setting that sends each user to the same pod every time. It hides in-memory state until that pod is removed.' },
      { term: 'Disposability', def: 'Processes start fast and stop cleanly, so the platform can kill or move them at any time.' },
      { term: 'SIGTERM / SIGKILL', def: 'Signals the operating system sends to a process. SIGTERM asks it politely to stop and can be handled; SIGKILL ends it at once and cannot.' },
      { term: 'Graceful shutdown', def: 'On SIGTERM, the app stops accepting new requests, finishes the ones in progress within a time limit, then exits.' },
      { term: 'Readiness probe', def: 'A check Kubernetes runs against a pod to decide whether to send it traffic. A pod that fails it is taken out of the list of targets (the Service endpoints) without being restarted.' },
      { term: 'stdout', def: 'Standard output: the normal output stream of a program, what it "prints". Platforms capture it, so an app that logs to stdout needs no log files.' },
      { term: 'Dev/prod parity', def: 'Keeping development and production alike in time, people and tools, for example the same Postgres version everywhere.' },
      { term: 'Admin process', def: 'A one-off task, such as a database migration, run with the same image and config as the app and not from the laptop of a developer.' },
      { term: 'JVM / JAR', def: 'Java programs run on the Java virtual machine (JVM). A JAR (Java archive) is the file that packages a Java application.' }
    ]
  },

  requirements: {
    functional: [
      '<b>I Codebase, II Dependencies:</b> one repository per deployable service, deployed many times; every library the app needs is declared and pinned in a lockfile (Maven or Gradle), and nothing is assumed to be installed on the machine',
      '<b>III Config, IV Backing services:</b> everything that differs between environments comes from the environment; databases and queues are attached resources named by an address (URL)',
      '<b>V Build, release, run:</b> build once into an image that never changes and has a version; a release = image digest + config; code is never changed while it runs',
      '<b>VI Processes, VII Port binding, VIII Concurrency:</b> processes keep no state and share nothing; the app serves HTTP itself by listening on a port; you handle more load by adding process types and replicas',
      '<b>IX Disposability, X Dev/prod parity:</b> fast start and a clean stop on SIGTERM; the same kinds and versions of backing services from laptop to production, with frequent deploys',
      '<b>XI Logs, XII Admin processes:</b> write log events straight to stdout as a stream; run one-off tasks as separate processes from the same release'
    ],
    nonFunctional: [
      '<b>Portability:</b> the same image runs in every environment; moving it to production changes config only (target: zero rebuilds between staging and production)',
      '<b>Deploy safety:</b> rolling deploys drop <b>0</b> requests; rolling back means running the previous release again, in minutes',
      '<b>Elasticity:</b> a new replica is ready in seconds, not minutes (rule of thumb: start + readiness check < 30 s for a service on the Java virtual machine, the JVM)',
      '<b>Resilience:</b> any single pod can be killed at any time with no lost session or data',
      '<b>Observability:</b> every log line reaches central storage even if the pod dies a second later',
      '<b>Security:</b> no secret in the image or the repository; the test is "could we publish this codebase as open source right now without leaking a password?"'
    ],
    outOfScope: [
      '<b>A separate build per environment</b> (<code>mvn -Pprod</code> produces a different JAR from the one staging tested)',
      '<b>Sticky sessions</b> used to hide in-memory state, and files written to the disk of the container',
      '<b>Database migrations that run at startup in every replica</b>, or are run by hand from a laptop',
      '<b>Log files inside the container</b>, with the app rotating them itself',
      '<b>Treating the twelve factors as law</b> for databases, message brokers and other systems whose job is to keep data'
    ]
  },

  calculator: {
    intro: 'This models factor IX, <b>disposability</b>: what it costs when pods start slowly or stop without care. A <b>rolling deploy</b> replaces every pod once. If a pod is killed at once, the requests it was working on fail, and so do the requests that proxies still send to it for a moment. The <b>shutdown budget</b> is the time you give a pod to stop cleanly. It starts at 0 here, which means "kill at once", so the third result shows failed requests. Try this: raise the shutdown budget to 10 s and watch the failed requests fall to 0. Then raise "Time for a new pod to become ready" and see deploys and scaling get slower.',
    inputs: [
      { id: 'N', label: 'Replicas (pods)', help: 'How many copies of the service run. A deploy replaces all of them, a quarter at a time.', min: 2, max: 60, value: 10 },
      { id: 'S', label: 'Time for a new pod to become ready', help: 'From container start until the app can serve traffic. Lower is better: it makes deploys and scaling faster.', min: 1, max: 120, value: 30, unit: 's' },
      { id: 'G', label: 'Shutdown budget (0 = kill at once)', help: 'Time a pod gets to stop cleanly: first a short wait so proxies stop sending it traffic (the preStop hook), then time to finish running requests (drain). Higher is safer, up to the length of your longest request.', min: 0, max: 60, value: 0, unit: 's' },
      { id: 'D', label: 'Typical length of a request', help: 'How long one request runs. Long requests are more likely to be cut by a kill and need a longer shutdown budget.', min: 20, max: 30000, value: 400, unit: 'ms', log: true },
      { id: 'R', label: 'Traffic to the whole service', help: 'Requests per second across all pods. More traffic means more requests hit by each pod kill.', min: 10, max: 20000, value: 1000, unit: 'req/s', log: true },
      { id: 'F', label: 'Deploys per week', help: 'How often you ship. Each deploy replaces every pod once, so losses per deploy add up.', min: 1, max: 100, value: 10 }
    ],
    outputs: [
      { label: 'Time for one rolling deploy', help: 'Pods are replaced in waves of 25% (the Kubernetes default maxSurge of 25%, with maxUnavailable set to 0 so no old pod is removed before its replacement is ready). Each wave waits for its new pods to be ready. Lower is better.', fmt: 'raw', f: (v) => SD.fmt.dur(calc(v).deployS * 1000) + ' · ' + calc(v).waves + ' waves' },
      { label: 'Requests at risk per deploy if pods are killed at once', help: 'Traffic × (request length + about 2 s in which proxies still send to the dead pod). This is what a clean shutdown has to protect.', fmt: 'num', f: (v) => Math.round(calc(v).risk) },
      { label: 'Failed requests per deploy with this shutdown budget', help: '0 is the goal. Above 0 means the budget is too short for the proxy delay plus your request length.', fmt: 'num', f: (v) => Math.round(calc(v).lost) },
      { label: 'Failed requests per year, from deploys alone', help: 'The number above × deploys per week × 52. Lower is better. Without a clean shutdown, shipping more often means more errors.', fmt: 'num', f: (v) => Math.round(calc(v).lost * v.F * 52) },
      { label: 'Time to add capacity when traffic jumps', help: 'Autoscaler reaction + placing the pod + start + readiness check. Lower is better; it is mostly the start time of your app.', fmt: 'raw', f: (v) => SD.fmt.dur(calc(v).scaleOut * 1000) },
      { label: 'Extra requests that must wait or be refused before new pods help (traffic doubles)', help: 'Traffic × the time above. During that time the existing pods are overloaded. Lower is better.', fmt: 'num', f: (v) => Math.round(v.R * calc(v).scaleOut) }
    ],
    note: '<b>How the numbers are worked out.</b> Every pod is replaced once per deploy. A pod killed at once loses the requests it was working on, and it keeps receiving new ones until every proxy has learned that it is gone, assumed to take <em>about 2 s</em> (an <em>estimate</em>; it varies by cluster and by the proxy in front, the ingress). With a shutdown budget, up to 5 s is spent in a <code>preStop</code> sleep that covers that delay, and the rest is used to finish running requests; requests longer than that remaining time are cut. Also <em>estimated</em>: 10 s of readiness checks per wave, 10 s to place a pod on a machine and download the image, and 15 s for the Horizontal Pod Autoscaler (HPA), the Kubernetes part that adds pods under load, to react (its default check interval). The deploy time ignores that stopping pods can overlap the next wave. <b>What to notice.</b> A few seconds of shutdown budget remove almost all deploy errors. Start time decides both how long a deploy takes and how late help arrives when traffic jumps.'
  },

  api: [
    { m: 'YAML', p: 'Deployment + Service (Kubernetes)', d: 'The file that tells Kubernetes how to run the app. It names the image by <b>digest</b>, loads config with <code>envFrom</code> from a ConfigMap and a Secret, sets a <code>readinessProbe</code> (may this pod get traffic?) and a <code>livenessProbe</code> (must this pod be restarted?) on the Spring Boot Actuator health endpoints, adds a <code>preStop</code> sleep, and sets <code>terminationGracePeriodSeconds</code> larger than the preStop sleep plus the drain time.' },
    { m: 'YAML', p: 'application.yml', d: 'The Spring Boot settings file inside the image. It holds only defaults and <code>${ENV_VAR}</code> placeholders that are filled from the environment. <code>server.shutdown: graceful</code>, <code>spring.lifecycle.timeout-per-shutdown-phase</code>, probes switched on, logs to the console. No separate profile per environment.' },
    { m: 'DOC', p: 'Dockerfile / buildpack config', d: 'How the image is built: a multi-stage build, a layered JAR or Cloud Native Buildpacks, a non-root user, and the exec form of <code>ENTRYPOINT</code>, so that the Java process is the first process in the container, with process id (PID) 1, and receives SIGTERM directly.' },
    { m: 'POLICY', p: 'Config & secrets policy', d: 'What counts as config (differs per environment) and what as code (the same everywhere); which values are secrets and must come from a secrets manager; who may change each; how a change reaches the pods.' },
    { m: 'HTTP', p: 'GET /actuator/health/readiness', d: 'Returns 200 when the app can take traffic. Spring sets it to OUT_OF_SERVICE during shutdown, and Kubernetes then stops sending requests to the pod.' },
    { m: 'ADR', p: 'Exception: stateful workload', d: 'An architecture decision record (ADR) for a component that has a good reason to break a factor (a cache with a local disk, a hub of long-lived WebSocket connections). It records why, how much breaks if it fails, and how it is operated.' }
  ],
  dataModel: [
    { name: 'release', store: 'Continuous delivery (CD) system / Git (GitOps)', fields: [['release_id', 'text', 'pk'], ['service', 'text', 'idx'], ['image_digest', 'text'], ['git_sha', 'text'], ['config_version', 'text'], ['env', 'enum'], ['created_at', 'timestamptz']], note: 'Factor V made concrete: a release is immutable. Rollback means deploying an older row, not rebuilding.' },
    { name: 'factor_audit', store: 'Architecture repo', fields: [['service', 'text', 'pk'], ['factor', 'smallint', 'pk'], ['status', 'enum'], ['evidence', 'text'], ['exception_adr', 'text', 'fk'], ['reviewed_at', 'date']], note: 'One row per service per factor (pass / partial / fail / exempt). Exceptions must link an ADR.' },
    { name: 'config_var', store: 'ConfigMap / secrets manager', fields: [['service', 'text', 'pk'], ['env', 'enum', 'pk'], ['key', 'text', 'pk'], ['is_secret', 'bool'], ['source', 'text'], ['rotated_at', 'timestamptz']], note: 'Values are never stored here for secrets, only a reference (e.g. a Vault path).' }
  ],

  architecture: {
    title: 'The twelve factors on Kubernetes',
    nodes: [
      { id: 'git', label: 'Git repo', sub: 'I · one codebase', kind: 'service', wide: [90, 50], tall: [210, 0], tip: 'Factor I: one codebase tracked in version control, many deploys. Shared code goes into libraries, not copies.' },
      { id: 'ci', label: 'CI build', sub: 'II · V build', kind: 'compute', wide: [280, 50], tall: [350, 0], tip: 'Factors II and V: dependencies come from the lockfile; the build produces one image. No environment-specific builds.' },
      { id: 'reg', label: 'Image registry', sub: 'immutable digest', kind: 'store', wide: [470, 50], tall: [350, 105], tip: 'Every image is addressed by digest. The same digest is promoted from staging to prod.' },
      { id: 'k8s', label: 'Deployment', sub: 'V · release + run', kind: 'policy', wide: [660, 50], tall: [210, 210], tip: 'A release is image digest + config. The Deployment rolls it out with readiness gates; rollback re-applies an older release.' },
      { id: 'cfg', label: 'ConfigMap/Secret', sub: 'III · config in env', kind: 'policy', wide: [850, 50], tall: [210, 105], tip: 'Factor III: config that varies per deploy, injected as env vars or mounted files; secrets from a secrets manager.' },
      { id: 'users', label: 'Users', sub: 'HTTPS', kind: 'client', wide: [90, 160], tall: [70, 0], tip: 'Clients never know which pod served them.' },
      { id: 'ing', label: 'Ingress/Service', sub: 'VII · port binding', kind: 'edge', wide: [280, 160], tall: [70, 105], tip: 'Factor VII: the app is self-contained and exports HTTP on a port; the platform routes to it.' },
      { id: 'pod', label: 'Web pods ×N', sub: 'VI · IX stateless', kind: 'service', wide: [470, 160], tall: [70, 210], tip: 'Factors VI and IX: share-nothing processes, fast start, graceful SIGTERM.' },
      { id: 'worker', label: 'Worker pods', sub: 'VIII · concurrency', kind: 'compute', wide: [660, 160], tall: [350, 210], tip: 'Factor VIII: scale out by process type. Web and workers scale independently.' },
      { id: 'job', label: 'Migration Job', sub: 'XII · admin', kind: 'compute', wide: [850, 160], tall: [350, 315], tip: 'Factor XII: one-off tasks run from the same release image and config, as a Job or init step, once.' },
      { id: 'logs', label: 'Log collector', sub: 'XI · stdout stream', kind: 'queue', wide: [280, 270], tall: [70, 315], tip: 'Factor XI: the app writes to stdout; a node agent ships the stream. The app never manages log files.' },
      { id: 'redis', label: 'Redis', sub: 'IV · sessions', kind: 'cache', wide: [470, 270], tall: [210, 315], tip: 'Factor IV/VI: session state lives in a backing service, attached by URL.' },
      { id: 'db', label: 'Postgres', sub: 'IV · X same version', kind: 'store', wide: [660, 270], tall: [210, 420], tip: 'Factor IV: an attached resource; swapping it is a config change. Factor X: the same major version in dev (Testcontainers) and prod.' }
    ],
    edges: [
      { from: 'git', to: 'ci' },
      { from: 'ci', to: 'reg' },
      { from: 'reg', to: 'k8s' },
      { from: 'cfg', to: 'k8s' },
      { from: 'k8s', to: 'pod' },
      { from: 'k8s', to: 'worker' },
      { from: 'k8s', to: 'job' },
      { from: 'users', to: 'ing', bidi: true },
      { from: 'ing', to: 'pod' },
      { from: 'pod', to: 'redis' },
      { from: 'pod', to: 'db', bend: 0.15 },
      { from: 'worker', to: 'db', bend: 0.2 },
      { from: 'job', to: 'db', dashed: true },
      { from: 'pod', to: 'logs', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'deploy', title: 'A good release: build once, configure, run', tone: 'info',
      steps: [
        { text: 'A developer merges a change into the main branch. This starts the automatic build, called continuous integration (CI). Libraries come from the lockfile, so the build is repeatable. It produces <b>one image</b>, stored under its fingerprint (digest). <b>This is correct:</b> there is exactly one package for every environment.', status: 'correct', flow: ['git>ci', 'ci>reg'], badges: { reg: 'sha256:9f3…' } },
        { text: 'A <b>release</b> is that digest plus the production config (a ConfigMap and a Secret). Staging ran the very same digest with its own config. So what was tested is, byte for byte, what goes live; only the settings differ.', status: 'correct', flow: ['reg>k8s', 'cfg>k8s'], badges: { k8s: 'release r42' } },
        { text: 'Before the new pods start, a <b>migration Job</b> updates the database schema. It runs once, from the same image and config as the app (factor XII), not once per pod and not from a laptop.', status: 'correct', flow: ['k8s>job', 'job>db'], ok: ['job'], badges: { job: ['once', 'ok'] } },
        { text: 'The Deployment replaces pods a few at a time. A new pod gets traffic only after its readiness check, <code>/actuator/health/readiness</code>, returns 200. Users never reach a pod that is still starting.', status: 'correct', flow: ['k8s>pod', 'users>ing', 'ing>pod'], ok: ['pod'], badges: { pod: ['ready', 'ok'] }, tone: 'ok' },
        { text: '<b>Always choose build once and promote the same image.</b> A rollback is then just running the previous release again. The only cost is discipline: no rebuild "just for production", and no fix made directly on a running pod.', status: 'choose', nodes: ['reg', 'k8s', 'cfg'], badges: { reg: ['one image, every environment', 'info'] } }
      ]
    },
    {
      id: 'kill', title: 'A pod is killed in the middle of a request', tone: 'err',
      steps: [
        { text: 'A rolling deploy deletes an old pod. Kubernetes does two things at the same moment: it sends the process <b>SIGTERM</b> ("please stop"), and it removes the pod from the list of targets that proxies send traffic to (the Service endpoints). Both take a second or two to reach every part of the cluster.', flow: ['k8s>pod'], warn: ['pod'], badges: { pod: ['SIGTERM', 'warn'] } },
        { text: 'This app exits the moment it gets SIGTERM. <b>Requests that were running are cut off.</b> For another second or two the ingress (the proxy at the front) still sends new requests to the pod that is gone. Users see <b>502</b> errors. <b>This is wrong:</b> a routine deploy has become visible to users.', status: 'wrong', flow: ['users>ing', 'ing>pod'], err: ['pod', 'ing'], badges: { ing: ['502', 'err'] } },
        { text: 'There is more damage. Sessions were held in the memory of the pod, so those users are <b>logged out</b>. The log file inside the container is deleted with the pod, so nobody can see what happened. <b>This is wrong too:</b> the pod held things that had to outlive it.', status: 'wrong', nodes: ['pod', 'logs'], err: ['pod', 'logs'], badges: { logs: ['nothing shipped', 'err'] }, labels: { pod: { label: 'Web pods ×N', sub: 'state in RAM' } } },
        { text: '<b>The fix</b> has four parts. Keep sessions in Redis. Write logs to stdout. Set <code>server.shutdown=graceful</code>, so the app finishes running requests before it exits. Add a <b>preStop sleep</b> (a short wait before the app is told to stop) that is longer than the time proxies need to notice. And give the pod a grace period longer than that sleep plus the time to finish requests.', status: 'fix', flow: ['pod>redis', 'pod>logs'], ok: ['pod', 'redis', 'logs'], badges: { pod: ['drains, then exits', 'ok'] }, tone: 'ok' },
        { text: '<b>Every web service needs this</b>, with no exception: the platform kills pods for deploys, scaling and machine failures many times a day. Choose a longer grace period only if your requests are long; the default limit is 30 seconds before Kubernetes kills the process by force.', status: 'choose', nodes: ['pod', 'ing'], badges: { pod: ['wait, drain, exit', 'info'] } }
      ]
    },
    {
      id: 'spike', title: 'Traffic triples: how fast can copies be added?', tone: 'warn',
      steps: [
        { text: 'Traffic triples. The Horizontal Pod Autoscaler (HPA), the part of Kubernetes that adds and removes pods with the load, sees processor use above its target and asks for more web replicas. Until they are ready, the existing pods are overloaded.', status: 'problem', flow: [['users>ing', 'users>ing'], 'ing>pod'], warn: ['pod'], badges: { pod: ['CPU 90%', 'warn'] } },
        { text: 'How long that lasts depends on start time. A large Java application that needs 60 to 90 seconds to start leaves users with slow responses for well over a minute. <b>This is the problem with a slow start:</b> help arrives after the peak. With a tuned start it is seconds. Tuning means, for example, class data sharing (CDS), a Java feature that saves a ready-made copy of loaded classes, and moving slow setup work out of startup.', status: 'problem', nodes: ['pod'], badges: { pod: ['+6 pods starting', 'warn'] } },
        { text: 'Different kinds of work run as different <b>process types</b> and scale separately (factor VIII). A growing job queue adds worker pods, not web pods. <b>This is correct:</b> each type gets exactly the capacity it needs.', status: 'correct', flow: ['k8s>worker', 'worker>db'], ok: ['worker'], badges: { worker: ['2 → 8', 'ok'] } },
        { text: 'The new web pods are useful the moment they are ready, because they are <b>stateless</b>. Any request can go to any pod. There are no sessions to copy over first, because sessions are in Redis.', status: 'correct', flow: ['ing>pod', 'pod>redis'], ok: ['pod', 'redis'], tone: 'ok' },
        { text: '<b>Choose stateless pods with a start time of seconds</b> whenever you rely on autoscaling. <b>If the start cannot be made fast,</b> keep spare replicas running all the time; that costs money and still copes with sudden jumps. A slow start combined with a low replica count is the combination to avoid.', status: 'choose', nodes: ['pod', 'worker'], badges: { pod: ['stateless + fast start', 'info'] } }
      ]
    },
    {
      id: 'drift', title: 'A different build per environment', tone: 'err',
      steps: [
        { text: 'The team builds twice, with <code>-Pstaging</code> and with <code>-Pprod</code>. Each build puts a different settings file (<code>application-*.yml</code>) inside the package, so there are two <b>different images</b>. <b>This is wrong:</b> staging now tests an image that production never runs.', status: 'wrong', flow: ['git>ci', 'ci>reg'], warn: ['ci'], badges: { reg: ['2 images', 'warn'] } },
        { text: 'The production image has a database connection pool size and a timeout that staging never ran with. At the first traffic peak the pods use up all database (DB) connections and requests start failing.', status: 'problem', flow: ['reg>k8s', 'k8s>pod', 'pod>db'], err: ['pod', 'db'], badges: { db: ['pool exhausted', 'err'] } },
        { text: 'A second problem: the database password is inside the JAR. Changing the password means rebuilding and redeploying every image. And anyone who can download the image can read the password.', status: 'problem', nodes: ['reg', 'cfg'], err: ['reg'], badges: { reg: ['secret in image', 'err'] }, tone: 'err' },
        { text: '<b>The fix:</b> one image, with all values that differ supplied from outside by a ConfigMap and a Secret (or a config server). Moving to production changes only config, and the difference between two environments is a small diff you can read in Git.', status: 'fix', flow: ['cfg>k8s', 'reg>k8s'], ok: ['cfg', 'reg'], badges: { cfg: ['diff in Git', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose environment variables</b> from a ConfigMap and Secret as the default: simple, and it works on any platform. <b>Choose a config server with a secrets manager</b> when you need to rotate passwords without a restart or to record who changed what. <b>Never</b> put settings or secrets into the image.', status: 'choose', nodes: ['cfg', 'reg'], badges: { cfg: ['config outside the image', 'info'] } }
      ]
    },
    {
      id: 'admin', title: 'A one-off data fix, done the right way', tone: 'info',
      steps: [
        { text: 'Some rows in the database need a one-time correction. The tempting way: open a shell inside a running pod with <code>kubectl exec</code> and paste SQL, or run a script from a laptop with local settings. <b>This is wrong:</b> nothing records what was run, the laptop may use different code or config, and nobody can repeat or review it.', status: 'wrong', nodes: ['pod'], warn: ['pod'], badges: { pod: ['exec + paste?', 'warn'] } },
        { text: '<b>The fix:</b> write the correction as a script with a version number in the same repository. It is built into the <b>same image</b> as the app and runs as a Kubernetes <b>Job</b> (a pod that runs a task once and then ends), with the config of the current release.', status: 'fix', flow: ['git>ci', 'ci>reg', 'k8s>job'], ok: ['job'] },
        { text: 'The Job runs once, writes its logs to stdout like everything else, and leaves a record in Git and in the cluster. It was reviewed like any other code change.', status: 'correct', flow: ['job>db'], ok: ['job', 'db'], badges: { job: ['completed', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose a Job from the release image</b> for every migration, data fix and scheduled clean-up. <b>Use an interactive shell</b> only to look, never to change, and only in an emergency that you write down afterwards.', status: 'choose', nodes: ['job', 'git'], badges: { job: ['same image, run once', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'The twelve factors are not all equally urgent. Three of them cause most of the pain on Kubernetes: <b>state inside the pod</b> (VI), <b>config inside the image</b> (III) and <b>careless shutdown</b> (IX). Fix those first; the rest can follow.', status: 'choose', nodes: ['pod', 'cfg'], badges: { pod: ['state, config, shutdown first', 'info'] } },
        { text: '<b>State.</b> Always choose an <b>external store</b> (Redis for sessions, object storage for files) for anything a user would miss. Sticky sessions with in-memory state are acceptable only for a single replica that never scales.', status: 'correct', flow: ['ing>pod', 'pod>redis'], ok: ['pod', 'redis'], badges: { redis: ['state lives here', 'ok'] }, tone: 'ok' },
        { text: '<b>Config.</b> Choose <b>environment variables</b> from a ConfigMap and Secret by default. Choose a <b>config server and secrets manager</b> when you need rotation and an audit trail, and accept one more service that must be up at startup.', status: 'correct', flow: ['cfg>k8s', 'reg>k8s', 'k8s>pod'], ok: ['cfg', 'reg'], badges: { reg: ['one image', 'ok'] }, tone: 'ok' },
        { text: '<b>Start and stop.</b> Always choose graceful shutdown with a preStop wait. For startup, choose a <b>tuned Java start</b> (about 10 seconds) for long-running services, and a <b>native executable</b> (under 1 second, but slower builds) when the service scales down to zero or must react to sudden jumps.', status: 'tradeoff', flow: ['k8s>pod', 'pod>logs'], ok: ['pod', 'logs'], badges: { pod: ['fast start, clean stop', 'ok'], logs: ['stdout', 'ok'] } },
        { text: '<b>When not to apply the twelve factors:</b> to the database, the message broker and other systems whose job is to keep data. They need a fixed identity and their own disks, so use a managed service or a StatefulSet (the Kubernetes object for such workloads). <b>Never</b> force them to be "stateless", and never use the checklist as a reason to rewrite a working app.', status: 'wrong', nodes: ['db', 'redis'], warn: ['db'], badges: { db: ['stateful: different rules', 'warn'] }, tone: 'warn' }
      ]
    }
  ],

  knobs: {
    intro: 'The service is a Spring Boot API on Kubernetes with 10 replicas, deployed every day. Choose how it handles its settings, its user sessions and files, its startup and its logs. Then read the diagram, the meters and the verdict. On every meter a <b>long green bar is good</b> and a short red bar is bad. The starting choices are the hand-tended "pet server" put into a container; improve them. The scores are an <em>illustrative model</em>; the directions are what matter.',
    meterHelp: {
      'Scalability': 'Whether copies can be added and removed freely without users noticing. A longer bar is better.',
      'Time to add a pod': 'Seconds from "we need more capacity" to a new pod serving traffic. Lower is better.',
      'Deploy safety': 'How likely a routine deploy is to go wrong or hurt users. A longer bar means safer.',
      'Portability': 'Whether the same image can run unchanged in every environment and on another platform. A longer bar is better.',
      'Ops effort': 'How much work the team has to run and maintain this setup. A longer bar means less effort.',
      'Security': 'How well passwords and other secrets are protected, and whether they can be changed easily. A longer bar is better.'
    },
    controls: [
      { id: 'cfg', label: 'Where settings (config) come from', hint: 'Factor III. Whether values that differ per environment, such as addresses and passwords, live inside the image or are supplied from outside.', type: 'seg', value: 'baked', options: [
        { v: 'baked', l: 'Built into a separate image per environment', hint: 'Each environment gets its own build with its own settings file inside. Nothing extra to set up. Staging never tests the production image, and secrets sit in the image.' }, { v: 'env', l: 'Environment variables (ConfigMap / Secret)', hint: 'One image; Kubernetes passes the values in when a pod starts. Simple and works everywhere. A change needs a pod restart, and values can show up in diagnostic output.' }, { v: 'server', l: 'Config server + secrets manager', hint: 'One image; the app fetches settings and secrets from dedicated services. Passwords can be rotated and every change is recorded. One more service that must be up when pods start.' }] },
      { id: 'state', label: 'Where sessions and files are kept', hint: 'Factor VI. Whether a pod holds data that users would miss if that pod were deleted.', type: 'seg', value: 'local', options: [
        { v: 'local', l: 'In the pod (memory / local disk, sticky sessions)', hint: 'Each user is always sent to the same pod, which remembers them. No extra service. When that pod is replaced or removed, its users are logged out and their files are gone.' }, { v: 'ext', l: 'External store (Redis, object storage)', hint: 'Sessions go to Redis and files to object storage such as Amazon S3. Any pod can serve any user, so pods can be killed freely. One more service to run, and a network call per request.' }] },
      { id: 'start', label: 'How fast a pod starts', hint: 'Factor IX. Start time decides how long deploys take and how quickly more copies can help when traffic jumps.', type: 'seg', value: 'fat', options: [
        { v: 'fat', l: 'Untuned Java start, ~60 s', hint: 'A large application on the Java virtual machine (JVM) with no tuning. No work needed. Deploys are slow, and new pods arrive after a traffic peak has passed.' }, { v: 'tuned', l: 'Tuned Java start, ~10 s', hint: 'The same app with class data sharing (CDS) and less work at startup. A small effort for a start in seconds. Still not instant.' }, { v: 'native', l: 'Native executable (GraalVM), < 1 s', hint: 'The app is compiled ahead of time into a native program with the GraalVM tool. Starts almost at once. Builds take minutes, some libraries need extra setup, and top speed can be lower.' }] },
      { id: 'logs', label: 'Where logs go', hint: 'Factor XI. Whether log lines survive the pod that wrote them.', type: 'seg', value: 'files', options: [
        { v: 'files', l: 'Files inside the container', hint: 'The app writes and rotates its own log files. Familiar. The files are deleted with the pod, and they can fill its disk.' }, { v: 'stdout', l: 'stdout → collector', hint: 'The app prints log lines to standard output and an agent on each machine ships them to central storage. Logs survive the pod. Needs a log collector in the cluster.' }] }
    ],
    evaluate(s) {
      const startS = { fat: 60, tuned: 10, native: 1 }[s.start];
      const scaleOut = 15 + 10 + startS + 5;
      const local = s.state === 'local';
      const scal = Math.max(0.05, (local ? 0.35 : 0.9) - (s.start === 'fat' ? 0.3 : s.start === 'tuned' ? 0.05 : 0));
      const safety = Math.max(0.05, 0.95 - (s.cfg === 'baked' ? 0.4 : 0) - (local ? 0.3 : 0) - (s.start === 'fat' ? 0.1 : 0));
      const port = Math.max(0.05, ({ baked: 0.3, env: 0.95, server: 0.75 }[s.cfg]) - (s.logs === 'files' ? 0.15 : 0) - (local ? 0.15 : 0) - (s.start === 'native' ? 0.05 : 0));
      const ops = Math.max(0.05, 0.85 - (s.cfg === 'server' ? 0.2 : 0) - (s.cfg === 'baked' ? 0.15 : 0) - (s.logs === 'files' ? 0.25 : 0) - (s.start === 'native' ? 0.2 : 0) - (local ? 0.1 : 0));
      const sec = { baked: 0.1, env: 0.55, server: 0.9 }[s.cfg] - (s.logs === 'files' ? 0.05 : 0);
      const metrics = [
        { k: 'Scalability', v: scal > 0.7 ? 'scale out freely' : scal > 0.4 ? 'limited' : 'scale-in hurts users', s: scal },
        { k: 'Time to add a pod', v: '≈ ' + scaleOut + ' s', s: scaleOut <= 35 ? 0.9 : scaleOut <= 45 ? 0.7 : 0.25, hint: 'HPA + schedule + start' },
        { k: 'Deploy safety', v: safety > 0.75 ? 'boring deploys' : safety > 0.45 ? 'some risk' : 'every deploy hurts', s: safety },
        { k: 'Portability', v: port > 0.75 ? 'same image anywhere' : port > 0.45 ? 'needs extra infra' : 'tied to one env', s: port },
        { k: 'Ops effort', v: ops > 0.7 ? 'low' : ops > 0.45 ? 'medium' : 'high', s: ops },
        { k: 'Security', v: sec > 0.8 ? 'rotatable, audited' : sec > 0.4 ? 'OK, watch env leaks' : 'secrets in image', s: Math.max(0.05, sec) }
      ];
      const notes = [];
      if (s.cfg === 'baked') notes.push('Each environment runs a <b>different artefact</b>, so staging never tests what prod runs, and a password rotation means a rebuild. Anyone who can pull the image can read the secrets.');
      if (s.cfg === 'env') notes.push('Env vars are the 12-factor default and portable. Watch out: they show up in <code>kubectl describe</code>, crash dumps and child processes, and changes need a pod restart.');
      if (s.cfg === 'server') notes.push('A config server (Spring Cloud Config, or Kubernetes plus a secrets manager such as Vault) adds rotation, audit and dynamic refresh, at the cost of <b>another critical dependency</b> at startup.');
      if (local) notes.push('Sticky sessions hide the state until a <b>scale-in or deploy</b> kills a pod: those users lose their session and any files on its disk. Autoscaling becomes something to fear.');
      if (s.start === 'fat') notes.push('A 60 s start makes rolling deploys slow and autoscaling late; the peak is over before help arrives. Spring Boot 3.3 and later support <b>class data sharing (CDS)</b>, and trimming the work done at startup is another cheap first step.');
      if (s.start === 'native') notes.push('A GraalVM native executable starts in well under a second, but builds take minutes, code that uses reflection needs extra hints, and peak throughput can be lower than a warmed-up JVM, whose just-in-time (JIT) compiler optimises code while it runs. Worth it for services that scale to zero, less so for long-lived pods.');
      if (s.logs === 'files') notes.push('Files inside the container vanish with the pod and can fill its ephemeral storage, which gets the pod <b>evicted</b>. Write to stdout and let the node agent ship it.');
      let verdict;
      if (s.cfg !== 'baked' && !local && s.start !== 'fat' && s.logs === 'stdout') verdict = '✅ <b>Good for any service that Kubernetes scales and redeploys.</b> One image, config from outside, no state in the pod, a fast start and logs on stdout. Pods can really be thrown away, so deploys and scaling are routine. The cost: a session store and a log collector to run.';
      else if (local && s.cfg === 'baked') verdict = '❌ <b>Bad for anything with more than one replica.</b> This is a hand-tended server put into a container. Kubernetes will scale and replace these pods, and users will notice every time: logouts, lost files, untested settings in production. <b>To fix it:</b> first move sessions and files to an external store, then take config out of the image.';
      else if (local) verdict = '⚠ <b>Bad for scaling and deploys: state in the pod is the blocker.</b> Every pod that is replaced or removed logs its users out and loses their files. <b>To fix it:</b> choose "External store" before you tune anything else.';
      else if (s.cfg === 'baked') verdict = '⚠ <b>Bad for safe releases.</b> Each environment runs a different image, so staging does not test what production runs, and secrets are inside the image. <b>To fix it:</b> choose environment variables or a config server.';
      else verdict = '👍 <b>Good basis, not finished.</b> State and config are right, so pods can be replaced safely. <b>To fix the rest:</b> ' + (s.start === 'fat' ? 'shorten the start time so scaling helps in time' : '') + (s.start === 'fat' && s.logs === 'files' ? ', and ' : '') + (s.logs === 'files' ? 'send logs to stdout so they survive the pod' : '') + '.';
      return {
        metrics, verdict, notes,
        labels: {
          cfg: { label: 'ConfigMap/Secret', sub: { baked: 'unused: in image', env: 'III · env vars', server: 'config srv + vault' }[s.cfg] },
          pod: { label: 'Web pods ×N', sub: (local ? 'sticky · state in RAM' : 'stateless') + ' · ' + startS + ' s' },
          logs: { label: 'Log collector', sub: s.logs === 'files' ? 'nothing to collect' : 'stdout stream' },
          reg: { label: 'Image registry', sub: s.cfg === 'baked' ? 'one image per env' : 'one digest, promoted' }
        },
        hide: local ? ['redis'] : [],
        err: (local ? ['pod'] : []).concat(s.logs === 'files' ? ['logs'] : []).concat(s.cfg === 'baked' ? ['reg'] : []),
        warn: s.start === 'fat' ? ['pod'] : [],
        ok: (s.cfg !== 'baked' ? ['cfg'] : []).concat(local ? [] : ['redis']),
        badges: { pod: ['ready in ' + startS + ' s', s.start === 'fat' ? 'warn' : 'ok'], cfg: [s.cfg === 'baked' ? 'drift' : 'one image', s.cfg === 'baked' ? 'err' : 'ok'] },
        flow: ['users>ing', 'ing>pod'].concat(local ? ['pod>db'] : ['pod>redis']).concat(s.logs === 'stdout' ? ['pod>logs'] : [])
      };
    }
  },

  widget: {
    title: 'Audit an app, then kill its pods',
    caption: '<b>Part 1</b> shows a small cluster: three environments, the build, the front proxy (ingress), four pods, the data stores and the log collector. Each button is one of the twelve factors: ✓ means the app follows it, ✗ means it breaks it. Switch a factor off and the part of the cluster that suffers turns red; the text below says what goes wrong and what the fix is. Every few seconds the platform does something normal (removes a pod, deploys, moves a pod), and the log says whether anyone noticed. Start by switching III, VI and XI back on, one at a time. <b>Part 2</b> replays a real rolling deploy of 4 pods: one new pod at a time, and no old pod removed before its replacement is ready (maxSurge 1, maxUnavailable 0). Requests are spread over the pods in turn, and proxies need 0.5 to 2.5 s to notice that a pod is gone. Press <b>Roll out</b> and count the red ticks, which are failed requests. Then switch <b>Graceful shutdown</b> on (a short wait before stopping, plus <code>server.shutdown=graceful</code>) and roll out again: no red ticks. Last, switch the <b>Readiness probe</b> off to see new pods get traffic before they can answer.'
  },

  realWorld: {
    intro: 'The method came from one platform company, was extended by the Pivotal / Cloud Foundry world, and was handed to the community in 2024. Spring Boot and Kubernetes added the hooks that make the factors easy.',
    timeline: [
      { when: '2011', who: 'Adam Wiggins · Heroku', title: 'The Twelve-Factor App published', text: 'Heroku co-founder Adam Wiggins writes up the practices Heroku saw across many apps on its platform, as twelve factors from <b>Codebase</b> to <b>Admin processes</b>. Factor III reads: "<b>Store config in the environment</b>", with the litmus test of whether the codebase could be made open source at any moment without compromising credentials.', src: 0 },
      { when: '2016', who: 'Kevin Hoffman · O’Reilly', title: 'Beyond the Twelve-Factor App', text: 'Hoffman, then at Pivotal, revisits the factors for cloud-native apps and proposes <b>15</b>: he adds <b>API first</b>, <b>telemetry</b> and <b>authentication and authorization</b>, and reworks others (for example "build, release, run" becomes "design, build, release, run").', src: 4 },
      { when: '2020', who: 'Spring team', title: 'Liveness, readiness and graceful shutdown in Spring Boot 2.3', text: 'Spring Boot 2.3 exposes <code>/actuator/health/liveness</code> and <code>/actuator/health/readiness</code> as health groups backed by <code>ApplicationAvailability</code>, so the app can tell Kubernetes when it is ready and when it is shutting down.', src: 5 },
      { when: 'Boot 3.x', who: 'Spring Boot docs', title: 'Graceful shutdown on all embedded servers', text: 'With <code>server.shutdown=graceful</code> the embedded Tomcat, Jetty, Undertow or Reactor Netty stops accepting requests and waits for active ones, up to <code>spring.lifecycle.timeout-per-shutdown-phase</code>. The docs warn that an IDE may kill the app without a proper SIGTERM.', src: 6 },
      { when: '2024', who: 'Spring Boot 3.3', title: 'CDS support and the tools jar mode', text: 'Boot 3.3 documents a <b>Class Data Sharing</b> training run to cut JVM startup time and memory, and the <code>-Djarmode=tools extract</code> layout for efficient, layered container images. Both target factor IX (fast startup) and factor V (cacheable, immutable builds).', src: 8 },
      { when: 'Nov 2024', who: 'Heroku · Salesforce', title: 'Twelve-Factor goes open source', text: 'Heroku announces the methodology is now an <b>open source project</b> with community governance, aimed at modernising it for containers and Kubernetes. Press coverage at KubeCon named maintainers from outside Heroku, including people from <b>AWS and Google</b>.', src: 2 },
      { when: '2025', who: 'Kubernetes v1.33', title: 'Native sidecars are stable', text: 'Sidecar containers (init containers with <code>restartPolicy: Always</code>) start before and stop after the app container. Log shippers and proxies no longer die before the app finishes draining, which closes a long-standing gap for factors IX and XI.', src: 7 }
    ],
    lessons: [
      '<b>The factors are a contract</b>: the platform promises to route, scale and restart; the app promises to be stateless, configurable and killable.',
      '<b>Config vs secrets</b>: env vars are fine for config, weaker for secrets (they leak into dumps and describe output). Use a secrets manager or mounted files, and still keep them out of the image.',
      '<b>Disposability needs both sides</b>: graceful shutdown in the app is not enough without a preStop delay that covers endpoint propagation.',
      '<b>Stdout is the interface, not the pipeline</b>: at scale the collector, buffering and structure (JSON) decide whether logs survive.',
      '<b>Stateful systems are exempt by design</b>: databases and brokers need StatefulSets or managed services; the app attaches to them as backing services.'
    ],
    sources: [
      { title: 'The Twelve-Factor App', url: 'https://12factor.net/', pub: '12factor.net (Adam Wiggins), 2011' },
      { title: 'Twelve-Factor App Methodology is now Open Source', url: 'https://12factor.net/blog/open-source-announcement', pub: '12factor.net blog, 2024' },
      { title: 'Heroku Open Sources the Twelve-Factor App Definition', url: 'https://www.heroku.com/blog/heroku-open-sources-twelve-factor-app-definition/', pub: 'Heroku blog, Nov 2024' },
      { title: 'Twelve-Factor project goes open source (KubeCon)', url: 'https://siliconangle.com/2024/11/15/twelve-factor-project-open-source-salesforce-kubecon', pub: 'SiliconANGLE, Nov 2024' },
      { title: 'Beyond the Twelve-Factor App', url: 'https://oreilly.com/library/view/beyond-the-twelve-factor/9781492042631', pub: 'Kevin Hoffman, O’Reilly, 2016' },
      { title: 'Liveness and Readiness Probes with Spring Boot', url: 'https://spring.io/blog/2020/03/25/liveness-and-readiness-probes-with-spring-boot/', pub: 'Spring blog, 2020' },
      { title: 'Graceful Shutdown', url: 'https://docs.spring.io/spring-boot/reference/web/graceful-shutdown.html', pub: 'Spring Boot reference' },
      { title: 'Sidecar Containers', url: 'https://kubernetes.io/docs/concepts/workloads/Pods/sidecar-containers/', pub: 'Kubernetes documentation' },
      { title: 'Class Data Sharing', url: 'https://docs.spring.io/spring-boot/3.3/reference/packaging/class-data-sharing.html', pub: 'Spring Boot 3.3 reference' },
      { title: 'Dockerfiles (efficient container images)', url: 'https://docs.spring.io/spring-boot/reference/packaging/container-images/dockerfiles.html', pub: 'Spring Boot reference' }
    ]
  },

  tradeoffs: {
    headers: ['Choice', 'What you get', 'What it costs', 'Pick it when'],
    rows: [
      ['<b>Environment variables from a ConfigMap / Secret</b>', 'Portable and simple; the twelve-factor default. The difference between environments is easy to see.', 'A change needs a pod restart. Secrets are visible to anyone who may inspect the pod (<code>kubectl describe</code>). All keys sit in one flat list.', 'Most services, for settings that are not secret'],
      ['<b>Config server + secrets manager</b>', 'Passwords can be rotated, every change is recorded, settings can refresh while running, and rules are kept in one place.', 'One more service that must be up when pods start. More moving parts.', 'Many services, regulated data, or secrets that are rotated often'],
      ['<b>Sticky sessions instead of an external store</b>', 'No Redis to run; fast reads from local memory.', 'Load spreads unevenly. Sessions are lost on every scale-in and every deploy.', 'Almost never; at most as a temporary step during a migration'],
      ['<b>Untuned JVM vs class data sharing (CDS) vs native image</b>', 'Untuned: the best top speed, because the just-in-time (JIT) compiler optimises code while it runs. CDS: a faster start with the same code. Native: a start under one second.', 'Untuned: slow to add pods. CDS: an extra training run in the build. Native: long builds and extra hints for code that uses reflection.', 'Untuned for long-lived pods. CDS for most services. Native for services that scale to zero, command-line tools and functions.'],
      ['<b>Logs to stdout vs the app shipping them itself</b>', 'Stdout: the app does not depend on the log system, and it works on any platform.', 'The collector must cope with the volume, with log entries that span several lines, and with slow storage (back-pressure).', 'Stdout by default. Ship directly only for audit logs that must never be dropped.']
    ]
  },

  failures: [
    { f: '<b>502 errors on every deploy</b>: the app exits on SIGTERM while proxies still send it traffic', detect: 'Error spikes that line up with rollouts. Ingress logs show "upstream connection refused" or "reset".', fix: 'Set <code>server.shutdown=graceful</code>. Add a preStop sleep (5–10 s). Make the grace period longer than the preStop sleep plus the drain time. Use the exec form of ENTRYPOINT, so the Java process itself receives the signal.' },
    { f: '<b>Users logged out on scale-in</b>: sessions in memory, with sticky routing', detect: 'Complaints about logins or lost carts after the autoscaler removes pods. Load is uneven across pods.', fix: 'Spring Session with Redis or a database, reached through Java Database Connectivity (JDBC). Or signed tokens that need no server state. Put files in object storage.' },
    { f: '<b>Config drift</b>: a separate build per environment, or settings files edited by hand', detect: 'Image digests differ between staging and production. "It works in staging."', fix: 'One image per commit. Settings in ConfigMaps and Secrets, kept in Git. Promote to production by digest.' },
    { f: '<b>Secrets leak</b> through the image or through dumps of environment variables', detect: 'Secret scanning of images and repositories finds them. The Actuator <code>/env</code> endpoint is exposed.', fix: 'Use a secrets manager or secrets mounted as files. Never expose <code>/env</code>. Rotate any secret that leaked.' },
    { f: '<b>Logs lost, or pods evicted, because of log files inside the container</b>', detect: 'Gaps in the central logs after crashes. Pods evicted because their temporary (ephemeral) storage is full.', fix: 'Log to the console in JSON format. Run a collector on each node. Use a native sidecar only for special cases.' },
    { f: '<b>Migrations race each other</b>: every replica runs Flyway at startup, or someone runs SQL from a laptop', detect: 'Lock waits at deploy time. Schema changes with no matching commit.', fix: 'Run one Job or init step per release. Keep migrations in the repository. Use expand/contract for zero downtime.' },
    { f: '<b>The liveness probe kills a healthy app</b> because it checks the database', detect: 'Waves of restarts whenever the database has a short outage.', fix: 'Liveness checks only that the process is alive. Readiness may include dependencies. Use a startupProbe for slow starts.' }
  ],

  interview: [
    { q: 'What is the Twelve-Factor App and where does it come from?', a: 'A method published by <b>Adam Wiggins of Heroku in 2011</b> on 12factor.net: twelve rules for building services that run well on a cloud platform. It sums up what Heroku saw across many apps on its platform. The twelve are: one codebase; declared dependencies; config in the environment; backing services as attached resources; a strict split of build, release and run; stateless processes; port binding; concurrency through processes; disposability; dev/prod parity; logs as streams; and admin tasks as one-off processes. In November 2024 Heroku made it an <b>open source project</b>, to update it for containers and Kubernetes.', lvl: 'core' },
    { q: 'Name the factors you consider most important in Kubernetes, and why.', a: '<b>VI processes (stateless)</b>, <b>IX disposability</b>, <b>III config</b> and <b>XI logs</b>. Kubernetes moves, scales and replaces pods all the time. So anything stored in a pod (sessions, files, logs) is lost, and any pod that does not stop cleanly drops requests. Config outside the image is what lets one image move unchanged across environments. The other factors (codebase, dependencies, port binding) are mostly enforced by containers already.', fu: 'Which factor do containers make obsolete?', lvl: 'core' },
    { q: '"Store config in the environment." What counts as config, and are env vars enough for secrets?', a: 'Config is <b>everything that differs between deploys</b>: addresses (URLs) of resources, credentials, hostnames, feature limits. Internal wiring that is the same everywhere (how Spring beans are set up) is not config. Environment variables are portable and work in any language. But for <b>secrets</b> they are weak. They show up in <code>kubectl describe</code>, in process listings, in crash dumps and in child processes, and they cannot be changed without a restart. I keep the principle (not in the code, not in the image), but deliver secrets from a <b>secrets manager</b> or as mounted files, with rotation and an audit trail.', lvl: 'core' },
    { q: 'Walk through what happens when Kubernetes terminates a Spring Boot pod, and how you avoid dropped requests.', a: 'The pod is marked Terminating. At the same time, the endpoints controller removes it from the Service, and every proxy (kube-proxy and the ingress) must catch up. The kubelet, the Kubernetes agent on the node, runs the <b>preStop</b> hook, then sends <b>SIGTERM</b> ("please stop"). It then waits up to <code>terminationGracePeriodSeconds</code> (default 30 s) before it sends <b>SIGKILL</b> (stop now). Without care, the Java virtual machine (JVM) exits on SIGTERM while traffic still arrives. The fix has four parts. A short <b>preStop sleep</b> that covers the time proxies need to notice. <code>server.shutdown=graceful</code>, so Tomcat stops accepting requests and finishes the running ones. <code>spring.lifecycle.timeout-per-shutdown-phase</code> set below the grace period. And the exec form of ENTRYPOINT, so the JVM is process id 1 (PID 1) and receives the signal itself.', fu: 'Why is graceful shutdown in Spring alone not enough?', lvl: 'deep' },
    { q: 'Liveness versus readiness probes: what should each check?', a: '<b>Readiness</b> asks: can this pod take traffic right now? It may consider warm-up and critical dependencies. Failing it removes the pod from the list of traffic targets, without a restart. <b>Liveness</b> asks: is the process stuck beyond repair? It should check only the app itself. If it checked the database, a short database outage would restart every pod at once. Spring Boot exposes both, as <code>/actuator/health/readiness</code> and <code>/liveness</code>. For slow starts, add a <b>startupProbe</b> instead of a long initial delay.', lvl: 'core' },
    { q: 'How do you implement build, release, run with a CI/CD pipeline?', a: '(CI/CD: continuous integration and continuous delivery, the automatic build-and-deploy pipeline.) CI builds <b>one image per commit</b> from the lockfile and pushes it under its <b>digest</b> (fingerprint). A release is that digest plus the config of one environment, recorded so it cannot change, for example as a commit in a GitOps repository. Staging and production deploy the <b>same digest</b>; only config differs. Rollback means applying an older release again; nothing is rebuilt. No <code>-Pprod</code> builds, and no patching inside a running container.', lvl: 'core' },
    { q: 'An app keeps HTTP sessions in memory and uses sticky sessions. The team says it is fine. How do you respond?', a: 'It works until the platform does what it was built to do: <b>scale in, move pods or roll out</b> a new version. Each of those logs out the users on that pod and loses the files on its disk. Sticky routing also spreads load unevenly. The options: Spring Session with Redis or a database, reached through Java Database Connectivity (JDBC); signed tokens for login that need no server state; object storage for uploads. The cost is a Redis to run and a few milliseconds per request. That is cheap compared with deploys that users notice.', lvl: 'core' },
    { q: 'Where does 12-factor not apply, or need adapting?', a: '<b>Stateful workloads</b> (databases, Kafka, search) need a stable identity and their own disks: use StatefulSets or managed services. <b>Secrets</b> in plain environment variables are a weak spot. <b>Logs to stdout</b> is the right interface, but at scale you need structured JSON, a robust collector, handling of back-pressure, and sometimes direct shipping for audit logs. Long-lived connections (WebSockets) make disposability harder and need logic to drain them. And the factors say little about <b>application programming interfaces (APIs), telemetry and security</b>. That is why Hoffman\'s 2016 book added API first, telemetry, and authentication and authorization.', lvl: 'deep' },
    { q: 'How should database migrations run in a 12-factor app on Kubernetes?', a: 'As an <b>admin process</b> from the same release: a Kubernetes Job (or a pre-deploy step or init container that runs once), with the same image and config. Not in every replica at startup: they race each other and slow the start. And not from a laptop. During a rolling deploy, migrations must be <b>backward compatible</b>, so use expand and contract: add the column, deploy code that writes both, backfill, then drop the old column later.', lvl: 'deep' },
    { q: 'How does startup time affect autoscaling and deploys, and how would you reduce it for a Spring Boot service?', a: 'The time to add capacity is roughly: the reaction of the Horizontal Pod Autoscaler (HPA) + placing the pod and pulling the image + the app start + the readiness check. A Java virtual machine (JVM) that needs 60–90 s to start means a spike is often over before new pods help, and rolling deploys take minutes. Steps: measure with the startup actuator endpoint. Remove work at startup (caches filled eagerly, remote calls). Use a layered image so pulls are small. Use <b>class data sharing (CDS)</b>, documented since Boot 3.3, or ahead-of-time (AOT) processing. Use a <b>GraalVM native</b> executable only where scaling to zero matters, because it costs build time and needs hints for reflection.', lvl: 'deep' },
    { q: 'Dev/prod parity: what gaps does it target, and how do you close them for a Java team?', a: 'Wiggins names three gaps between development and production. <b>Time</b>: code waits weeks to reach production. <b>People</b>: developers write the code, operations staff deploy it. <b>Tools</b>: for example the H2 in-memory database locally and Postgres in production. Close them with continuous deployment, with teams that deploy their own code, and with the <b>same backing services</b> everywhere, for example Testcontainers running the same Postgres major version as production.', lvl: 'core' },
    { q: 'You own the platform for 80 services with very mixed maturity. How do you drive 12-factor adoption without a rewrite?', a: 'Start with impact, not purity. Score each service in a <b>factor audit</b>: pass, partial, fail, or exempt with an architecture decision record (ADR). Fix first the factors that cause incidents: graceful shutdown, external state, config out of images, logs to stdout. Make the right thing the default on the <b>golden path</b>, the supported way to build a service: a base Helm chart (a Kubernetes deployment template) with probes, preStop and grace period; a Spring Boot starter with graceful shutdown and JSON console logging; and a pipeline that promotes by digest. Then track the deploy failure rate and the 5xx (server) errors during rollouts, so teams see the payoff.', lvl: 'deep' }
  ],

  code: [
    {
      title: 'application.yml: config from env, graceful shutdown, probes', lang: 'yaml',
      code: `server:
  port: \${PORT:8080}                   # VII: bind the port the platform gives us
  shutdown: graceful                   # IX: stop accepting, finish in-flight requests

spring:
  application:
    name: orders
  lifecycle:
    timeout-per-shutdown-phase: 20s    # must fit inside terminationGracePeriodSeconds
  datasource:                          # III + IV: backing service attached via env
    url: \${DB_URL}
    username: \${DB_USER}
    password: \${DB_PASSWORD}          # from a Secret / secrets manager, never in Git
    hikari:
      maximum-pool-size: \${DB_POOL_SIZE:10}
  data:
    redis:
      url: \${REDIS_URL}               # VI: sessions live outside the process
  session:
    redis:
      namespace: orders:session        # with spring-session-data-redis on the classpath

management:
  endpoint:
    health:
      probes:
        enabled: true                  # /actuator/health/liveness and /readiness
  endpoints:
    web:
      exposure:
        include: health,info,prometheus

logging:
  structured:
    format:
      console: ecs                     # XI: JSON lines to stdout (Boot 3.4+)`,
      note: 'No <code>application-prod.yml</code>: the same file is used everywhere and only environment values change. <code>logging.structured</code> exists from Spring Boot 3.4; on older versions use a JSON encoder in <code>logback-spring.xml</code> with a console appender. Spring Session needs the <code>spring-session-data-redis</code> dependency.'
    },
    {
      title: 'Kubernetes Deployment: probes, preStop, grace period', lang: 'yaml',
      code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders
spec:
  replicas: 4
  strategy:
    rollingUpdate: { maxSurge: 25%, maxUnavailable: 0 }
  selector:
    matchLabels: { app: orders }
  template:
    metadata:
      labels: { app: orders }
    spec:
      terminationGracePeriodSeconds: 40     # > preStop (10) + Spring drain (20) + margin
      containers:
        - name: app
          image: registry.example.com/orders@sha256:9f3c...   # V: promote by digest
          ports: [{ containerPort: 8080 }]
          envFrom:
            - configMapRef: { name: orders-config }     # III: non-secret config
            - secretRef: { name: orders-secrets }       # synced from a secrets manager
          startupProbe:
            httpGet: { path: /actuator/health/liveness, port: 8080 }
            periodSeconds: 2
            failureThreshold: 60                        # up to 120 s to start
          livenessProbe:
            httpGet: { path: /actuator/health/liveness, port: 8080 }
            periodSeconds: 10
          readinessProbe:
            httpGet: { path: /actuator/health/readiness, port: 8080 }
            periodSeconds: 5
          lifecycle:
            preStop:
              sleep: { seconds: 10 }   # let endpoint removal propagate before SIGTERM
          resources:
            requests: { cpu: 500m, memory: 768Mi }
            limits: { memory: 768Mi }`,
      note: 'The <code>sleep</code> preStop action is built into Kubernetes from v1.30 (beta, on by default); on older clusters use <code>exec: { command: ["sh", "-c", "sleep 10"] }</code>, which needs a shell in the image. The preStop time counts against the grace period.'
    },
    {
      title: 'Dockerfile: multi-stage build with layered JAR', lang: 'bash',
      code: `# syntax=docker/dockerfile:1
FROM eclipse-temurin:21-jdk AS build
WORKDIR /src
COPY mvnw pom.xml ./
COPY .mvn .mvn
RUN ./mvnw -B -q dependency:go-offline          # II: dependencies from the lockfile/pom
COPY src src
RUN ./mvnw -B -q package -DskipTests && \\
    cp target/*.jar application.jar && \\
    java -Djarmode=tools -jar application.jar extract --layers --launcher --destination extracted

FROM eclipse-temurin:21-jre
RUN useradd --system --uid 1001 app
USER 1001
WORKDIR /app
# least-changing layers first, so a code change re-pushes only the last layer
COPY --from=build /src/extracted/dependencies/ ./
COPY --from=build /src/extracted/spring-boot-loader/ ./
COPY --from=build /src/extracted/snapshot-dependencies/ ./
COPY --from=build /src/extracted/application/ ./
EXPOSE 8080
# exec form: the JVM is PID 1 and receives SIGTERM directly
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "org.springframework.boot.loader.launch.JarLauncher"]`,
      note: 'The <code>tools</code> jar mode with <code>--launcher</code> is Spring Boot 3.3+; older versions use <code>-Djarmode=layertools ... extract</code>. Alternative with no Dockerfile at all: <code>./mvnw spring-boot:build-image</code> (Cloud Native Buildpacks), which also produces a layered, non-root image. No config and no secrets are copied into the image.'
    },
    {
      title: 'Spring Boot: typed config, backing service and warm-up before readiness', lang: 'java',
      code: `// III Config: env vars (PAYMENTS_BASE_URL, PAYMENTS_TIMEOUT, PAYMENTS_API_KEY) bind
// to a typed, validated record. A missing or bad value stops startup, not a request.
@Validated
@ConfigurationProperties("payments")
record PaymentsProperties(@NotNull URI baseUrl,
                          @DefaultValue("2s") Duration timeout,
                          @NotBlank String apiKey) {}

@SpringBootApplication
@ConfigurationPropertiesScan
public class OrdersApplication {
  public static void main(String[] args) { SpringApplication.run(OrdersApplication.class, args); }

  @Bean   // IV Backing services: the payment API is an attached resource, swapped by config
  RestClient paymentsClient(RestClient.Builder builder, PaymentsProperties p) {
    var timeouts = new SimpleClientHttpRequestFactory();
    timeouts.setConnectTimeout(p.timeout());
    timeouts.setReadTimeout(p.timeout());
    return builder.baseUrl(p.baseUrl().toString())
        .defaultHeader("Authorization", "Bearer " + p.apiKey())
        .requestFactory(timeouts)
        .build();
  }
}

// IX Disposability: Boot reports readiness ACCEPTING_TRAFFIC only after all runners
// finish, so the pod gets no traffic until its cache is warm.
@Component
class CatalogWarmup implements ApplicationRunner {
  private final CatalogCache cache;
  CatalogWarmup(CatalogCache cache) { this.cache = cache; }

  @Override
  public void run(ApplicationArguments args) { cache.preload(); }
}`,
      note: 'Relaxed binding maps <code>PAYMENTS_BASE_URL</code> to <code>payments.base-url</code>, so the same jar runs in every environment. Keep the warm-up short and bounded, or the startup probe will kill the pod.'
    }
  ],

  related: ['container-patterns', 'deployment-strategies', 'infrastructure-as-code', 'secrets-kms', 'observability-pillars', 'gitops']
});
})();
