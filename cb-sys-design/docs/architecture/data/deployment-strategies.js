SD.register({
  slug: 'deployment-strategies',
  domain: 6,
  title: 'Deployment Strategies & Feature Flags',
  examples: 'Argo Rollouts, LaunchDarkly',
  tagline: 'Ship a new version to <b>a few users first</b>, let measurements decide whether it goes further, and keep <b>deploy</b> (the code is on the servers) separate from <b>release</b> (users can see the feature). Then a bad change costs minutes and a handful of requests, not a headline.',
  tldr: {
    problem: 'Most outages start with a change. If you replace every server at once, a bad build (a version with a bug) reaches <b>100% of users</b> before anyone has looked at a graph. Going back to the old version then takes as long as the deploy did.',
    idea: 'Limit the <b>blast radius</b>: the share of users a bad change can hurt. Four tools do it. A <b>canary</b> sends a small share of traffic to the new version and raises it in steps. <b>Blue-green</b> keeps the old version running next to the new one, so going back is one switch. An <b>automated analysis</b> compares the new version with the old one on error rate and speed, and rolls back by itself. <b>Feature flags</b> are on/off switches in the code, so putting code on servers (deploy) and showing a feature to users (release) become two separate decisions.',
    insight: 'Take one bug. A canary that gets 5% of traffic and is rolled back automatically after 3 minutes fails about <b>1/20 of the requests</b> that an all-at-once deploy would fail in the same 3 minutes. The tool is the easy part. The skill is choosing the step sizes, the measurements to watch and the limits that trigger a rollback.',
    numbers: [
      { v: '25% / 25%', l: 'Kubernetes defaults for a rolling update: up to 25% extra copies may be added (maxSurge) and up to 25% may be down (maxUnavailable) at any moment (Kubernetes API reference)' },
      { v: '> $460M', l: 'Knight Capital loss in about 45 minutes after one of eight servers missed a deploy (order of the US Securities and Exchange Commission (SEC), 2013)' },
      { v: '78 min', l: 'how long CrowdStrike Channel File 291 was live before it was reverted, 19 July 2024 (CrowdStrike root cause analysis (RCA))' }
    ]
  },

  intro: {
    what: 'A service in production does not run as one program. It runs as many identical copies, called <b>instances</b> (on Kubernetes, a common system for running services, each copy is a <b>pod</b>). A <b>load balancer</b> or <b>traffic router</b> in front spreads user requests over the copies. A <b>deployment</b> replaces the copies that run the old version (call it <b>v1</b>) with copies that run the new version (<b>v2</b>). The new version is usually built and shipped by an automated pipeline called continuous integration and continuous delivery (CI/CD).<br><br>Every deployment is a risk. Tests catch many bugs, but some only appear with real users, real data and real load. So the question is not "will a bad version ever ship?" but "how many users does it hurt, and for how long?". The share of users or requests a bad change can hurt is its <b>blast radius</b>. Going back to the old version is a <b>rollback</b>.<br><br>A <b>deployment strategy</b> is the order and pace of the replacement. There are four common ones:<br>• <b>Recreate</b>: stop all v1 copies, then start v2. Simple, but the service is down in between.<br>• <b>Rolling update</b>: replace a few copies at a time until all run v2. No downtime, but nothing checks whether v2 is correct.<br>• <b>Blue-green</b>: run a second full set of copies with v2 (green) next to v1 (blue), then switch all traffic at once. Going back is switching again.<br>• <b>Canary</b>: send a small share of real traffic (say 5%) to v2 and raise it in steps (25%, 50%, 100%) while v2 stays healthy.<br><br>Someone or something has to decide whether v2 is healthy. People watching dashboards are slow and miss things. An <b>automated analysis</b> does it better: every minute it measures v2 (how many requests fail, how slow the slowest requests are) and compares the result with v1 or with a fixed limit. If v2 is worse, the rollout is stopped and traffic goes back to v1 in seconds.<br><br><b>Feature flags</b> solve a different problem. A flag is an on/off switch that the code checks while it runs: "is the new checkout page on for this user?". With flags, new code can sit on the servers switched off. <b>Deploy</b> then means "the code is on the servers" and <b>release</b> means "users see the feature". A flag that exists to switch something off during an incident is called a <b>kill switch</b>.<br><br>Why it matters: with these tools a bad change hurts a few percent of users for a few minutes and is undone without a new build. Without them, the same bug reaches everyone and stays until someone notices.',
    analogy: {
      icon: '🍲',
      title: 'A restaurant changing a recipe',
      text: 'A careless kitchen swaps the recipe for every table on Friday night. A careful one serves the new dish to <b>two tables first</b>, watches their faces, and only then changes the menu. If those two diners wince, the old pot is still on the stove (that is blue-green: two pots, switch which one you serve from). A flag is the waiter being told "only offer the new dish to regulars". The analogy breaks in one place: diners notice a bad dish, but software needs <b>metrics</b> to notice for it.'
    },
    problem: 'A shop runs its checkout service as 40 pods and takes about 500 checkouts a minute. The team ships a new version with a <b>rolling update</b>: a few pods at a time, about ten minutes in total. The new version has a bug that only appears for one payment method.<br><br><b>What happens.</b> Each new pod starts correctly, so the rolling update carries on. After ten minutes all 40 pods run the bug and <b>4% of checkouts fail</b>: about 20 failed checkouts a minute. Someone notices on a dashboard some minutes later. Rolling back is another ten-minute rollout, and checkouts keep failing while it runs. Total: several hundred failed checkouts.<br><br><b>The same bug with a canary.</b> Only 5% of traffic goes to the new version first: 25 checkouts a minute, of which about 1 fails. An automated check sees the error rate within 3 minutes and sends all traffic back to the old version in seconds. Total: about 3 failed checkouts.<br><br>So the question this topic answers is: <b>how do we put new code in front of real users, limit how many can be hurt, and undo it in seconds?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Replace every server, then hope',
        text: 'The pipeline builds the new version (v2) and a deploy job replaces <b>all</b> servers with it. It is simple and fast, and on a good day nobody notices. <b>This works until</b> a build with a bug goes out: nothing limits who gets it and nothing checks it.',
        scene: {
          nodes: [
            { id: 'ci', label: 'CI/CD', sub: 'deploy v2', kind: 'service', at: [70, 0] },
            { id: 'lb', label: 'Load balancer', sub: '100% → v2', kind: 'edge', at: [210, 0] },
            { id: 'users', label: 'Users', sub: 'all of them', kind: 'client', at: [350, 0] },
            { id: 'v2', label: 'v2 pods', sub: '40 / 40', kind: 'service', at: [210, 110] }
          ],
          edges: [{ from: 'ci', to: 'v2' }, { from: 'users', to: 'lb' }, { from: 'lb', to: 'v2' }],
          flow: ['ci>v2', 'users>lb', 'lb>v2']
        }
      },
      {
        stage: 'breaks',
        title: 'A bug reaches everyone at once',
        text: 'The bug reaches <b>every user</b>. A person notices on a dashboard minutes later. Going back is another full deploy, so checkouts keep failing while it runs. <b>This is the problem:</b> 100% of users are exposed, a human has to notice, and the rollback is as slow as the deploy.',
        scene: {
          nodes: [
            { id: 'ci', label: 'CI/CD', sub: 'rollback = redeploy', kind: 'service', at: [70, 0] },
            { id: 'lb', label: 'Load balancer', sub: '100% → v2', kind: 'edge', at: [210, 0] },
            { id: 'users', label: 'Users', sub: '4% checkouts fail', kind: 'client', at: [350, 0] },
            { id: 'v2', label: 'v2 pods', sub: 'NullPointer', kind: 'service', at: [210, 110] }
          ],
          edges: [{ from: 'ci', to: 'v2' }, { from: 'users', to: 'lb' }, { from: 'lb', to: 'v2' }],
          flow: ['users>lb', 'lb>v2', 'ci>v2'],
          err: ['v2', 'users'],
          badges: { v2: ['100% exposed', 'err'], ci: ['10 min back', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Small slice first, metrics decide',
        text: 'Send <b>5%</b> of traffic to v2 while v1 keeps the rest. An analysis job compares the error rate of v2 with v1. It is worse, so the controller sets the share for v2 back to <b>0% in seconds</b>. 95% of users never met the bug. <b>This is the fix because</b> it limits who is exposed, lets measurements decide, and makes rollback a traffic change. Choose otherwise for a small internal tool with a maintenance window (a plain replace is fine there), or when traffic is so low that 5% of it tells you nothing.',
        scene: {
          nodes: [
            { id: 'users', label: 'Users', sub: 'checkout', kind: 'client', at: [70, 0] },
            { id: 'lb', label: 'Traffic split', sub: '95 / 5', kind: 'edge', at: [210, 0] },
            { id: 'v1', label: 'v1 (stable)', sub: '95%', kind: 'service', at: [70, 110] },
            { id: 'v2', label: 'v2 (canary)', sub: '5%', kind: 'service', at: [210, 110] },
            { id: 'an', label: 'Analysis', sub: 'v2 vs v1 errors', kind: 'compute', at: [350, 110] },
            { id: 'ctl', label: 'Controller', sub: 'auto-rollback', kind: 'policy', at: [350, 0] }
          ],
          edges: [{ from: 'users', to: 'lb' }, { from: 'lb', to: 'v1' }, { from: 'lb', to: 'v2' }, { from: 'v2', to: 'an' }, { from: 'an', to: 'ctl' }, { from: 'ctl', to: 'lb' }],
          flow: ['users>lb', ['lb>v1', 'lb>v2'], 'v2>an', 'an>ctl', 'ctl>lb'],
          ok: ['v1', 'ctl'], warn: ['v2'],
          badges: { ctl: ['weight → 0%', 'ok'], v1: ['95% safe', 'ok'] }
        }
      }
    ],
    usedBy: ['Google (canarying, SRE Workbook)', 'Netflix (Spinnaker, Kayenta)', 'Facebook (dark launch of Chat, 2008)', 'Argo Rollouts and Flagger users on Kubernetes', 'LaunchDarkly, Unleash and flagd (feature flags)', 'CrowdStrike (canary rings after July 2024)'],
    whenToUse: [
      'Any user-facing service that deploys often: canary or blue-green with automated rollback',
      'Features that need a dark launch, a gradual ramp or a quick off switch: feature flags',
      'Risky infrastructure or configuration changes that should go out region by region in rings'
    ],
    whenNot: [
      'Tiny internal tools with a maintenance window, where a simple recreate deploy is fine',
      'Breaking database changes: two versions run side by side, so first make the schema compatible with <a href="zero-downtime-migrations.html">Zero-Downtime Migrations</a>',
      'Traffic so low that a 5% slice gives no statistical signal: use longer steps, synthetic load or a staging soak'
    ],
    glossary: [
      { term: 'Instance / pod / replica', def: 'One running copy of a service. A service runs many identical copies. On Kubernetes a copy is called a pod, and the set of pods for one version is a ReplicaSet.' },
      { term: 'CI/CD', def: 'Continuous integration and continuous delivery: the automated pipeline that builds, tests and ships every code change.' },
      { term: 'Blast radius', def: 'The share of users or requests a bad change can hurt before it is stopped. Smaller is better.' },
      { term: 'Rollback', def: 'Going back to the previous version. Fast when it is only a traffic change, slow when it needs a new deploy.' },
      { term: 'Recreate', def: 'Stop every copy of the old version, then start the new one. The service is down in between.' },
      { term: 'Rolling update', def: 'Replacing instances a few at a time. Two Kubernetes settings bound it: maxSurge (how many extra pods may exist) and maxUnavailable (how many pods may be down).' },
      { term: 'Blue-green', def: 'Two full production environments, blue (old) and green (new). The router points at one, and a release switches it to the other.' },
      { term: 'Canary', def: 'A new version that gets a small, growing share of real traffic while it is compared with the stable version.' },
      { term: 'Automated canary analysis', def: 'A job that reads measurements for the canary and for the old version, applies pass/fail limits and tells the controller to continue (promote) or stop (abort).' },
      { term: 'Baseline', def: 'The old, stable version (v1). The canary is judged against how the baseline behaves at the same moment.' },
      { term: 'Promote / abort', def: 'Promote: move the canary to the next step or make it the new stable version. Abort: stop the rollout and send all traffic back to the old version.' },
      { term: 'Bake time', def: 'How long a version must run at one step, healthy, before it may go further.' },
      { term: 'p99 latency', def: 'The 99th percentile of response time: 99% of requests are faster than this. It shows how slow the slowest 1% are.' },
      { term: '5xx error', def: 'An HTTP status code from 500 to 599: the server failed to handle the request.' },
      { term: 'Dark launch', def: 'Running a new code path on real production traffic without showing the result to users, to test load and correctness.' },
      { term: 'Feature flag', def: 'An on/off switch the code checks while it runs, per request or per user. It separates deploy (code on servers) from release (users see it).' },
      { term: 'Kill switch', def: 'A long-lived flag that turns a feature or a dependency off instantly during an incident.' },
      { term: 'Expand / contract', def: 'A safe way to change a database while two versions run: first add the new column or table (expand), and remove the old one (contract) only after no running version uses it.' },
      { term: 'Rings', def: 'Groups that receive a change one after another, from small to large: own staff, then 1% of machines, then region by region.' },
      { term: 'Site reliability engineering (SRE)', def: 'The practice, started at Google, of running production systems with software engineering methods.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Limit blast radius</b>: no change reaches 100% of users before it has passed a smaller exposure',
      '<b>Decide with measurements, not by looking at graphs</b>: compare the canary with the baseline (the old version) on error rate, latency (response time) and saturation (how full the servers are), with the limits written down',
      '<b>Rollback is a traffic change</b>, not a rebuild: the previous version stays deployable or still running',
      '<b>Separate deploy from release</b>: code ships switched off ("dark") behind flags; turning it on is a product decision',
      '<b>Every version must coexist</b>: old and new run side by side, so APIs, messages and database schemas stay compatible. Change the database by adding first and removing later (expand / contract)',
      '<b>Flags have owners and expiry dates</b>; release flags are removed once the feature is at 100%'
    ],
    nonFunctional: [
      'Bad canary detected and rolled back within <b>~2–5 min</b> (analysis interval × failure limit), illustrative target',
      'Rollback to the previous version in <b>&lt; 1 min</b> (weight change or router switch)',
      'Requests affected by a bad build <b>&lt; 5%</b> of what a big-bang deploy would hurt',
      'Deployment frequency on demand, <b>change failure rate</b> and <b>failed deployment recovery time</b> tracked. These are metrics from the DevOps Research and Assessment (DORA) programme',
      'Extra capacity: a canary needs about its step % of extra replicas (copies); blue-green needs about <b>2×</b> during the switch',
      'Kill switch flips propagate to all instances in seconds, and fall back to a safe default if the flag service is down'
    ],
    outOfScope: [
      '<b>A canary judged by eye</b>: someone watches a graph for 10 minutes and clicks promote',
      '<b>Big-bang database change</b> in the same deploy as the code that needs it',
      '<b>Flag debt</b>: hundreds of stale flags nobody owns, and combinations nobody tested',
      '<b>Repurposing an old flag</b> for new behaviour (Knight Capital, 2012)',
      '<b>Global config push</b> that skips the rings code has to go through'
    ]
  },

  calculator: {
    intro: 'This compares the damage one bug does under two strategies. A <b>canary</b> gives the new version a small share of traffic and raises it by the <b>step size</b> after each <b>wait</b>. An automated check needs some minutes (the <b>detection time</b>) to notice a bad version, and then sends all traffic back. The alternative is a switch of 100% of traffic at once (blue-green or a plain replace). Look at the two "failed requests" rows: same bug, same detection time, very different damage. Try this: raise the step size from 5% to 50% and watch the canary lose most of its advantage.',
    inputs: [
      { id: 'replicas', label: 'Copies of the service (pods)', help: 'How many identical copies (pods) serve traffic. It only affects how many extra copies each strategy needs.', min: 2, max: 200, value: 20, log: true },
      { id: 'step', label: 'Canary step size', help: 'Share of traffic the new version gets first, and how much is added at each step. Smaller is safer and slower.', min: 1, max: 50, value: 5, unit: '%' },
      { id: 'dur', label: 'Wait at each step', help: 'How long the new version must stay healthy at one step before it gets more traffic. Longer is safer and slower.', min: 1, max: 60, value: 10, unit: 'min' },
      { id: 'detect', label: 'Time for the automated check to catch a bad version', help: 'Minutes from the first bad request until the check stops the rollout. Lower is better. A person watching graphs usually needs much longer.', min: 1, max: 30, value: 3, unit: 'min' },
      { id: 'err', label: 'Share of requests the bad version fails', help: 'How broken the new version is. 5% means 1 in 20 requests that reach it fail.', min: 0.001, max: 1, value: 0.05, log: true, fmt: 'pct' },
      { id: 'rps', label: 'Traffic (requests per second)', help: 'Requests per second across the whole service. More traffic means more failed requests in the same time.', min: 10, max: 100000, value: 1000, log: true, unit: 'req/s' }
    ],
    outputs: [
      { label: 'Canary steps and total rollout time when the version is healthy', help: 'How many steps it takes to reach 100% and how long that takes. This is the price of a canary: a good version ships more slowly.', f: (v) => { const n = Math.ceil(100 / v.step); return n + ' steps · ' + Math.round((n - 1) * v.dur) + ' min'; } },
      { label: 'Failed requests before the automatic rollback (canary)', help: 'Requests that fail while the bad version holds only its canary share. Lower is better.', fmt: 'num', f: (v) => {
        let t = v.detect, pct = v.step, sum = 0;
        while (t > 0) { const d = Math.min(t, v.dur); sum += d * Math.min(100, pct) / 100; t -= d; pct += v.step; }
        return v.rps * v.err * sum * 60;
      } },
      { label: 'Failed requests for the same bug when 100% is switched at once', help: 'The same bug and detection time, but every request reaches the bad version (blue-green or replace-everything). Compare with the row above.', fmt: 'num', f: (v) => v.rps * v.err * v.detect * 60 },
      { label: 'How much damage the canary avoids', help: 'The all-at-once number divided by the canary number. Higher is better.', f: (v) => {
        let t = v.detect, pct = v.step, sum = 0;
        while (t > 0) { const d = Math.min(t, v.dur); sum += d * Math.min(100, pct) / 100; t -= d; pct += v.step; }
        return (v.detect / sum).toFixed(1) + '× fewer failed requests';
      } },
      { label: 'Extra copies (pods) needed: canary vs blue-green', help: 'A canary needs a few extra copies for its first step. Blue-green needs a full second set, so twice the capacity. Lower is cheaper.', f: (v) => '+' + Math.ceil(v.replicas * v.step / 100) + ' vs +' + Math.round(v.replicas) + ' (2×)' },
      { label: 'Rolling update with the Kubernetes defaults (25% extra, 25% down)', help: 'For comparison: how many rounds a plain rolling update needs and how many copies change in each round. It has no traffic control and no automatic check.', f: (v) => { const r = Math.round(v.replicas), b = Math.ceil(r * 0.25) + Math.floor(r * 0.25); return '≈ ' + Math.ceil(r / Math.max(1, b)) + ' waves of ≤ ' + b + ' pods'; } }
    ],
    note: '<b>How the numbers are worked out.</b> The canary share grows by the step size each time (5, 10, 15 … 100%). The bad version fails the given share of whatever traffic it receives, until the check catches it. Then its share goes to 0% at once. Blue-green rolls back just as fast, but it has <b>100%</b> of traffic while the check is still detecting. The rolling-update rounds are an <em>estimate</em>: the extra-copies setting (maxSurge) rounds up, the allowed-down setting (maxUnavailable) rounds down, and each round waits until the new copies report ready. Real tools also allow uneven steps (5 → 25 → 50 → 100%). <b>What to notice:</b> the damage is roughly <i>first step size × detection time</i>. A small first step and a fast automatic check matter more than anything else.'
  },

  api: [
    { m: 'YAML', p: 'Rollout (Argo Rollouts) / Canary (Flagger)', d: 'Replaces the Deployment: <b>steps</b> (setWeight, pause), traffic router (Istio, NGINX, Gateway API, or the Amazon Application Load Balancer (ALB)), stable and canary Services, and which analysis runs at which step.' },
    { m: 'YAML', p: 'AnalysisTemplate', d: 'The measurements that decide. Prometheus is a common metrics database; the template holds a Prometheus (or Datadog, CloudWatch…) query, <b>interval</b>, <b>successCondition</b> / failureCondition, <b>failureLimit</b>, and arguments such as the canary service name.' },
    { m: 'POLICY', p: 'Release policy', d: 'Which services need canary vs blue-green, minimum bake time (healthy running time) per ring, who may skip a step, freeze rules tied to the <a href="slo-error-budgets.html">error budget</a>, and that config pushes follow the same rings as code.' },
    { m: 'DOC', p: 'Flag registry entry', d: 'Flag key, type (<b>release / experiment / ops / permission</b>), owner, default, targeting rules, creation date and <b>expiry date</b>; a linter fails the build when a release flag is past expiry.' },
    { m: 'ADR', p: 'Rollback vs roll-forward runbook', d: 'When to abort (any failed analysis, any data-corrupting bug), when to fix forward (schema already contracted, rollback would lose data), and who decides during an incident.' },
    { m: 'SQL', p: 'Expand / contract migration plan', d: 'Expand (add a column that may be empty, and write to both old and new) ships before the code; contract (drop old column) ships only after no running version reads it.' }
  ],
  dataModel: [
    { name: 'rollout_run', store: 'Kubernetes custom resource definition (CRD) status → Postgres audit', fields: [['rollout_id', 'uuid', 'pk'], ['service', 'text', 'idx'], ['from_version', 'text'], ['to_version', 'text'], ['current_step', 'int'], ['canary_weight', 'int'], ['phase', 'enum(Progressing, Paused, Degraded, Healthy)'], ['started_at', 'timestamptz']], note: 'Feeds DORA metrics: deployment frequency and lead time from commit to Healthy.' },
    { name: 'analysis_run', store: 'Kubernetes CRD', fields: [['analysis_id', 'uuid', 'pk'], ['rollout_id', 'uuid', 'fk'], ['metric', 'text'], ['measured_at', 'timestamptz'], ['value', 'float8'], ['phase', 'enum(Successful, Failed, Inconclusive, Error)'], ['consecutive_failures', 'int']], note: 'Inconclusive (e.g. no traffic, NaN) should pause, not promote.' },
    { name: 'feature_flag', store: 'Flag service (LaunchDarkly, Unleash, flagd)', fields: [['key', 'text', 'pk'], ['type', 'enum(release, experiment, ops, permission)'], ['owner_team', 'text', 'fk'], ['variants', 'jsonb'], ['targeting', 'jsonb'], ['default_variant', 'text'], ['expires_on', 'date', 'idx']], note: 'Evaluated in-process from a cached ruleset; the code always passes a safe default.' },
    { name: 'deploy_outcome', store: 'Postgres', fields: [['deploy_id', 'uuid', 'pk'], ['service', 'text', 'idx'], ['failed', 'boolean'], ['remediation', 'enum(rollback, roll_forward, flag_off)'], ['recovered_after', 'interval']], note: 'Change failure rate = failed ÷ all deploys; failed deployment recovery time = recovered_after.' }
  ],

  architecture: {
    title: 'Canary with automated analysis and feature flags',
    nodes: [
      { id: 'users', label: 'Users', sub: 'checkout traffic', kind: 'client', wide: [90, 0], tall: [70, 0], tip: 'Real users. The router picks the version from the user id (a sticky hash), so each user stays on one version during the canary.' },
      { id: 'lb', label: 'Traffic router', sub: 'mesh / ingress weights', kind: 'edge', wide: [290, 0], tall: [210, 0], tip: 'Istio, Linkerd, NGINX or Gateway API: splits by weight, header or cookie. Without one, Argo Rollouts approximates weights with pod counts.' },
      { id: 'stable', label: 'v1 stable', sub: 'ReplicaSet · 95%', kind: 'service', wide: [490, 0], tall: [70, 105], tip: 'Keeps serving most traffic and is the baseline the canary is compared with.' },
      { id: 'db', label: 'Database', sub: 'schema v1 + v2 compatible', kind: 'store', wide: [690, 0], tall: [70, 210], tip: 'Both versions read and write it at the same time, so changes must be expand / contract.' },
      { id: 'ci', label: 'CI / GitOps', sub: 'new image tag', kind: 'service', wide: [90, 110], tall: [350, 0], tip: 'Continuous integration (CI) builds the new version. GitOps means the wanted state lives in Git: a commit changes the version tag, and Argo CD or Flux applies it to the cluster.' },
      { id: 'ctl', label: 'Rollout controller', sub: 'Argo Rollouts / Flagger', kind: 'policy', wide: [290, 110], tall: [350, 105], tip: 'Walks the steps: set weight, pause, run analysis, promote or abort.' },
      { id: 'canary', label: 'v2 canary', sub: 'ReplicaSet · 5%', kind: 'service', wide: [490, 110], tall: [210, 105], tip: 'The new version, scaled to its share of traffic.' },
      { id: 'flags', label: 'Flag service', sub: 'OpenFeature provider', kind: 'compute', wide: [690, 110], tall: [350, 315], tip: 'Rules evaluated in-process from a cached ruleset. New code paths default to off.' },
      { id: 'prom', label: 'Prometheus', sub: 'canary vs stable', kind: 'store', wide: [490, 220], tall: [210, 210], tip: 'The metrics database. It holds request counts and response times for each version separately, so the two can be compared.' },
      { id: 'an', label: 'AnalysisRun', sub: 'errors · p99 · thresholds', kind: 'compute', wide: [290, 220], tall: [350, 210], tip: 'The automated check. It runs the queries every interval (for example every minute). After more failed checks than failureLimit allows, it aborts the rollout. p99 is the response time that 99% of requests beat.' },
      { id: 'oncall', label: 'On-call', sub: 'notified, not needed', kind: 'person', wide: [90, 220], tall: [70, 315], tip: 'Gets a notification after an automatic abort; investigates without time pressure.' }
    ],
    edges: [
      { from: 'users', to: 'lb' },
      { from: 'lb', to: 'stable' },
      { from: 'lb', to: 'canary' },
      { from: 'stable', to: 'db' },
      { from: 'canary', to: 'db' },
      { from: 'canary', to: 'flags' },
      { from: 'ci', to: 'ctl' },
      { from: 'ctl', to: 'lb' },
      { from: 'ctl', to: 'canary' },
      { from: 'canary', to: 'prom' },
      { from: 'stable', to: 'prom', bend: 0.35 },
      { from: 'prom', to: 'an' },
      { from: 'an', to: 'ctl' },
      { from: 'an', to: 'oncall' }
    ]
  },

  scenarios: [
    {
      id: 'happy', title: 'A healthy new version: 5%, 25%, 50%, then everyone', tone: 'ok',
      steps: [
        { text: 'A developer merges a change. The pipeline builds version 2 (v2) and updates the <b>Rollout</b>: the object that describes the wanted version and the steps to get there. The rollout controller starts a few v2 copies next to v1. No user reaches them yet.', flow: ['ci>ctl', 'ctl>canary'], badges: { canary: 'v2 starting' } },
        { text: 'Step 1 is <code>setWeight: 5</code>: the router sends <b>5%</b> of requests to v2. The choice is made from the user id, so one user always gets the same version. This is the safe way to start: if v2 is broken, 95% of users never meet it.', status: 'correct', flow: ['ctl>lb', 'users>lb', ['lb>stable', 'lb>canary']], badges: { lb: '95 / 5' } },
        { text: 'Every minute the automated check (an <b>AnalysisRun</b>) asks the metrics database, Prometheus, two things about v2. What share of its requests failed with a server error (a 5xx response)? And how slow is its 99th percentile (p99): the response time that 99% of requests beat? Both are inside the limits, so the check passes.', status: 'correct', flow: [['canary>prom', 'stable>prom'], 'prom>an'], badges: { an: ['0.2% · pass', 'ok'] } },
        { text: 'After the wait (the <b>bake time</b>) with every check passing, the controller raises the share to <b>25%, then 50%</b>. Each step has its own wait and its own checks. More traffic gives rare bugs a chance to show.', status: 'correct', flow: ['an>ctl', 'ctl>lb'], badges: { lb: '50 / 50' } },
        { text: 'At 100% the canary becomes the new <b>stable</b> version and the v1 copies are shut down. It took about 30 minutes and no person had to do anything. This is the right result for a good build.', status: 'correct', nodes: ['canary', 'stable'], ok: ['canary'], labels: { canary: { label: 'v2 stable', sub: '100%' }, stable: { label: 'v1', sub: 'scaled down' } }, tone: 'ok' },
        { text: '<b>Choose a canary with automated checks</b> for a service that users call directly, that has steady traffic and that deploys often. <b>The cost:</b> a good version takes about 30 minutes to ship, not 5, and you need a traffic router and separate measurements for each version. <b>Do not choose it</b> for a service with very little traffic: 5% of a few requests a minute tells the check nothing.', status: 'choose', nodes: ['ctl', 'an'], badges: { ctl: ['default for user traffic', 'info'] } }
      ]
    },
    {
      id: 'abort', title: 'A bad new version: caught and rolled back automatically', tone: 'err',
      steps: [
        { text: 'v2 has a bug in one payment method: <b>5% of the requests it handles fail</b>. But v2 only gets 5% of traffic, so only 0.25% of all checkouts are affected. The bug is live, and its reach is small.', status: 'problem', flow: ['users>lb', 'lb>canary', 'canary>db'], err: ['canary'], badges: { canary: ['5% errors', 'err'] }, tone: 'err' },
        { text: 'The check measures an error share of 0.05 (5%). The rule is <code>successCondition: result[0] &lt; 0.01</code>: pass only below 1%. So this check fails. The setting <b>failureLimit: 1</b> tolerates one failed check, because a single bad reading can be noise. The rollout continues for now.', status: 'correct', flow: ['canary>prom', 'prom>an'], warn: ['an'], badges: { an: ['fail 1/2', 'warn'] } },
        { text: 'One minute later the second check fails too. Two failures are more than the limit allows, so the AnalysisRun is marked <b>Failed</b> and the controller <b>aborts</b> the rollout.', status: 'correct', flow: ['prom>an', 'an>ctl'], err: ['an'], badges: { an: ['fail 2/2', 'err'] } },
        { text: 'Abort means: the share for v2 goes <b>back to 0% in seconds</b>. The v1 copies were never touched, so there is nothing to rebuild. The engineer on call gets a message to read in the morning, not an alarm at 3 a.m. This is the fix working.', status: 'fix', flow: ['ctl>lb', 'lb>stable', 'an>oncall'], ok: ['stable'], badges: { lb: ['100 / 0', 'ok'], oncall: 'told, not woken' }, tone: 'ok' },
        { text: 'The damage at 1,000 requests per second: about 2.5 minutes × 5% of traffic × 5% errors ≈ <b>375 failed requests</b>. The same bug with all traffic on v2 for the same time: about 7,500. The canary cut the damage 20 times.', status: 'correct', nodes: ['canary'], badges: { canary: ['≈ 375 failed', 'warn'] } },
        { text: '<b>Automatic rollback is the right choice</b> for any service where failed requests cost money or trust. <b>A person watching graphs is the wrong choice</b> for that job: people need many minutes to notice and they miss small rises. Keep people for setting the limits and for finding the cause afterwards.', status: 'choose', nodes: ['an', 'oncall'], badges: { an: ['machine decides', 'info'] } }
      ]
    },
    {
      id: 'flags', title: 'Ship the code switched off, turn it on with a flag', tone: 'info',
      steps: [
        { text: 'A new recommendation box ships inside v2, but its <b>release flag</b> (the on/off switch for this feature) is <b>off</b> by default. The deploy changes nothing that users can see. This is right: deploying the code and releasing the feature are now two separate, small decisions.', status: 'correct', flow: ['ctl>canary', 'canary>flags'], badges: { flags: 'off for all' } },
        { text: '<b>Dark launch</b>: for 10% of requests v2 calls the new recommender and throws the answer away. Users see nothing, but the team sees how the new code behaves under real load. One thing to watch: the hidden call must not have side effects, such as sending an email twice.', status: 'correct', flow: ['users>lb', 'lb>canary', 'canary>flags'], badges: { flags: 'shadow 10%' } },
        { text: 'The product team turns the feature on for <b>employees, then 1%, 10%, 50%</b> of users. Each change is an edit of the flag, with a record of who changed it. No deploy is needed, and turning it off again takes seconds.', status: 'correct', flow: ['canary>flags'], badges: { flags: ['on: 10% users', 'ok'] } },
        { text: 'The feature has been at 100% for two weeks. Now the team <b>deletes the flag and the old code path</b>. A release flag that is left behind is a problem waiting: nobody remembers what it does, and one day someone flips it. Removing it is the fix.', status: 'fix', nodes: ['flags'], ok: ['flags'], badges: { flags: ['flag removed', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose release flags</b> when a feature needs a gradual start, a test with real load, or a fast off switch. <b>Choose a kill switch</b> (a flag that stays) for anything you may need to turn off in an incident. <b>Do not use flags</b> as permanent configuration nobody owns, and <b>never</b> give an old flag a new meaning.', status: 'choose', nodes: ['flags'], badges: { flags: ['owner + expiry date', 'info'] } }
      ]
    },
    {
      id: 'db', title: 'Changing the database while two versions run', tone: 'warn',
      steps: [
        { text: 'v2 renames the column <code>addr</code> to <code>street</code>. Suppose the database change that ships with v2 (the migration) removes <code>addr</code> at once. The 95% of copies still on <b>v1 read a column that no longer exists and break instantly</b>. This is wrong: during a canary both versions use the same database.', status: 'wrong', flow: ['lb>stable', 'stable>db'], err: ['stable', 'db'], badges: { stable: ['column missing', 'err'] }, tone: 'err' },
        { text: 'The fix is to <b>expand</b> first: add <code>street</code> and keep <code>addr</code>. v2 writes both columns, and a background job copies old rows into <code>street</code> (a backfill). Now v1 and v2 both work on the same database.', status: 'fix', flow: [['stable>db', 'canary>db']], ok: ['db'], badges: { db: ['both columns', 'ok'] } },
        { text: 'Rollback stays safe. If v2 is aborted, v1 takes all traffic again and still finds <code>addr</code>, which v2 kept writing. No data is missing.', status: 'correct', flow: ['ctl>lb', 'lb>stable', 'stable>db'], ok: ['stable'] },
        { text: '<b>Contract</b> (remove <code>addr</code>) only in a later release, once no running version reads it. See Zero-Downtime Migrations for the full sequence.', status: 'correct', nodes: ['db'], badges: { db: 'drop addr later' }, tone: 'ok' },
        { text: '<b>Use expand / contract</b> whenever two versions run at the same time. That is true for a rolling update, for blue-green and for a canary. <b>Only a recreate deploy</b> (stop v1, then start v2) tolerates a breaking database change, and it pays with downtime.', status: 'choose', nodes: ['db', 'stable', 'canary'], badges: { db: ['add first, remove later', 'info'] } }
      ]
    },
    {
      id: 'scale', title: 'Millions of machines: roll out in rings', tone: 'warn',
      steps: [
        { text: 'A single configuration update is pushed to every machine in the world at once. It crashes the software that reads it. This is wrong: <b>no machine is left untouched</b>, so there is nothing healthy to compare with and nothing to fall back to (CrowdStrike, July 2024).', status: 'wrong', flow: ['ci>ctl', 'ctl>canary'], err: ['canary'], badges: { canary: ['100% of fleet', 'err'] }, tone: 'err' },
        { text: 'The fix is <b>rings</b>: groups that get the change one after another. First the machines of the company itself, then 1% of customers, then early adopters, then region by region. Configuration and data files follow the same rings as code.', status: 'fix', flow: ['ctl>lb', ['lb>canary', 'lb>stable']], badges: { lb: 'ring 1 of 4' } },
        { text: 'Each ring has a <b>bake time</b> (a minimum healthy running time) and its own automated check. With millions of machines, even 1% is a large and reliable sample.', status: 'correct', flow: [['canary>prom', 'stable>prom'], 'prom>an'], badges: { an: ['ring 1 healthy', 'ok'] } },
        { text: 'A failed check stops the rollout at that ring. Customers can also choose to stay one version behind (called n-1). The trade: the change takes hours or days to reach everyone, and in return a bad change <b>can only hurt one ring</b>.', status: 'tradeoff', flow: ['an>ctl'], ok: ['ctl'], badges: { ctl: ['halt at ring 2', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose rings</b> for anything that runs on a very large number of machines or in many regions, and for every kind of change: code, configuration and data. <b>A global push is never right</b> for a change that can crash the thing it updates, however small or "data only" it looks.', status: 'choose', nodes: ['ctl', 'lb'], badges: { ctl: ['every change, same rings', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Ask two questions for each service: <b>how many users may a bad version hurt, and how fast must you be able to undo it?</b> The answers pick the strategy. Most teams end up with a canary plus flags for services that users call, and something simpler for the rest.', status: 'choose', nodes: ['ctl'], badges: { ctl: ['per service', 'info'] } },
        { text: '<b>Recreate</b> (stop v1, start v2): choose it only for internal tools with a maintenance window, or when two versions truly cannot run together. It is simple and cheap. The price is downtime and every user exposed.', status: 'tradeoff', nodes: ['stable', 'canary'], warn: ['stable'], badges: { stable: ['stopped first', 'warn'] } },
        { text: '<b>Rolling update</b> (a few copies at a time): choose it for low-risk services where a short spell of errors is acceptable. It is built into Kubernetes and needs no extra tools. The price: nothing checks whether v2 is correct, and going back is another rollout.', status: 'tradeoff', flow: ['ctl>canary'], nodes: ['canary', 'stable'], badges: { canary: ['no traffic control', 'warn'] } },
        { text: '<b>Blue-green</b> (full second copy, one switch): choose it when you need an instant rollback and want to test the new version on real infrastructure before any user sees it. The price: twice the capacity, and every user is exposed at the moment of the switch.', status: 'correct', flow: ['ctl>lb', 'lb>canary'], ok: ['stable'], badges: { lb: ['switch 100%', 'warn'], stable: ['kept warm', 'ok'] } },
        { text: '<b>Canary with automated checks</b>: choose it for services that users call directly, with steady traffic and frequent deploys. It has the smallest blast radius and a rollback in seconds. The price: a router, measurements per version, and a slower rollout.', status: 'correct', flow: ['users>lb', ['lb>stable', 'lb>canary'], 'canary>prom', 'prom>an', 'an>ctl'], ok: ['ctl', 'an'], badges: { lb: ['95 / 5', 'ok'] }, tone: 'ok' },
        { text: '<b>Feature flags</b> go on top of any strategy: use them when a feature should reach users gradually or needs an off switch. Give every flag an owner and an expiry date, and delete release flags when the feature is fully on.', status: 'correct', flow: ['canary>flags'], ok: ['flags'], badges: { flags: ['deploy ≠ release', 'ok'] }, tone: 'ok' },
        { text: '<b>Never:</b> a breaking database change while two versions run; a canary that a person approves by glancing at a graph; an old flag reused for a new purpose; or a configuration push that skips the steps code has to pass. Each of these is behind a real outage described on this page.', status: 'wrong', nodes: ['db', 'flags', 'an'], err: ['db'], badges: { db: ['no breaking change', 'err'] }, tone: 'err' }
      ]
    }
  ],
  knobs: {
    intro: 'You are deciding how a checkout service ships a new version. Pick one option in each row, then read the diagram, the meters and the verdict below it. The meters answer one question: <b>if this version has a bug, how bad does it get?</b> A green bar is good and a red bar is bad. The values are <em>illustrative</em>: they are reasoned from how much traffic sees a bad version, how long going back takes, and what each option costs to run.',
    diagram: null,
    meterHelp: {
      'Blast radius (bad build)': 'Share of traffic that reaches a bad version before it is stopped. Lower is better.',
      'Damage before recovery': 'Blast radius multiplied by the minutes until the bad version is noticed and removed. 1.0 means the same harm as one minute with every request on the bad version. Lower is better.',
      'Rollback speed': 'How long it takes to get all users back on the old version. Lower is better.',
      'Rollout time (healthy)': 'How long a good version takes to reach every user. Lower is faster, but very fast usually means little checking.',
      'Infra cost during deploy': 'Server capacity needed while the deploy runs, compared with normal (1×). Lower is cheaper.',
      'Downtime': 'Is the service unreachable at any point during the deploy? "None" is best.',
      'Complexity': 'How many extra tools and habits the team must run and keep healthy. Lower is easier.'
    },
    controls: [
      { id: 'strategy', label: 'How the new version replaces the old one', hint: 'The deployment strategy: the order and pace in which copies of v1 are replaced by v2.', type: 'seg', value: 'canary', options: [
        { v: 'recreate', l: 'Recreate', hint: 'Stop every v1 copy, then start v2. Simplest and cheapest, and the only option where two versions never overlap. Cost: the service is down in between, and every user gets the new version at once.' },
        { v: 'rolling', l: 'Rolling update', hint: 'Replace a few copies at a time (Kubernetes default: up to 25% extra, up to 25% down). No downtime and no extra tools. Cost: nothing checks that v2 is correct, and going back is another rollout.' },
        { v: 'bluegreen', l: 'Blue-green', hint: 'Start a full second set of copies with v2, test it, then switch all traffic at once. Going back is one switch. Cost: twice the capacity, and every user is exposed at the switch.' },
        { v: 'canary', l: 'Canary 5→25→50→100', hint: 'Send 5% of traffic to v2, then 25%, 50% and 100% while it stays healthy. Smallest exposure and rollback in seconds. Cost: a traffic router, measurements per version, and a slower rollout.' }] },
      { id: 'analysis', label: 'Who decides that the new version may go further', hint: 'The promotion decision: after each step, something must judge whether v2 is healthy.', type: 'seg', value: 'auto', options: [
        { v: 'manual', l: 'A person watching graphs', hint: 'Someone looks at dashboards and clicks "continue". No setup needed. Cost: slow to notice (assumed 15 minutes here) and easy to miss a small rise in errors.' }, { v: 'auto', l: 'Automated metric analysis', hint: 'A job compares error rate and response time of v2 with limits every minute and rolls back by itself (assumed 3 minutes here). Cost: you must choose the measurements and limits, and keep them meaningful.' }] },
      { id: 'flags', label: 'Feature flags (on/off switches in the code)', hint: 'Whether new features ship switched off and are turned on separately from the deploy.', type: 'seg', value: 'kill', options: [
        { v: 'none', l: 'None', hint: 'Every deploy shows its changes to users at once. Nothing to maintain. Cost: unfinished work blocks deploys, and the only way to turn a feature off is another deploy.' }, { v: 'release', l: 'Release flags', hint: 'New features ship switched off and are turned on for a few users first. Fewer users meet a bug in new code. Cost: two code paths to test, and flags to delete afterwards.' }, { v: 'kill', l: 'Flags + kill switches', hint: 'Release flags, plus permanent off switches for risky features and dependencies. Turning a feature off takes seconds and no deploy. Cost: each switch needs an owner and a tested "off" path.' }] },
      { id: 'db', label: 'How the database is changed', hint: 'Old and new versions share one database, so a change to its structure affects both.', type: 'seg', value: 'expand', options: [
        { v: 'breaking', l: 'Breaking change in the same deploy', hint: 'Rename or remove a column together with the new code. One step, less work. Cost: the version that does not know the new structure breaks, and rollback stops working.' }, { v: 'expand', l: 'Expand / contract', hint: 'Add the new column first and remove the old one in a later release. Both versions keep working and rollback stays safe. Cost: more steps and a period of writing to both columns.' }] }
    ],
    evaluate(s) {
      const clamp = (x) => Math.max(0, Math.min(1, x));
      const st = s.strategy, auto = s.analysis === 'auto';
      // share of traffic exposed while a bad build is detected
      let blast = { recreate: 100, rolling: 60, bluegreen: 100, canary: 5 }[st];
      let detect = auto ? 3 : 15;                            // minutes until someone/something notices
      if (s.flags !== 'none') blast *= 0.5;                  // new code paths still off for most users
      let rollbackMin = { recreate: 8, rolling: 10, bluegreen: 0.5, canary: 0.3 }[st];
      if (s.flags === 'kill') rollbackMin = Math.min(rollbackMin, 0.2);
      const downtime = st === 'recreate';
      if (s.db === 'breaking' && st !== 'recreate') { blast = Math.max(blast, 95); }
      const rolloutMin = { recreate: 5, rolling: 10, bluegreen: 15, canary: 35 }[st] + (auto ? 0 : 15);
      const cost = { recreate: 1, rolling: 1.25, bluegreen: 2, canary: 1.1 }[st];
      let cx = { recreate: 0.1, rolling: 0.2, bluegreen: 0.45, canary: 0.6 }[st] + (auto ? 0.15 : 0) + { none: 0, release: 0.1, kill: 0.15 }[s.flags] + (s.db === 'expand' ? 0.1 : 0);
      const exposure = blast / 100 * (detect + rollbackMin);   // "100%-minutes"
      const dur = (m) => m < 1 ? Math.round(m * 60) + ' s' : Math.round(m) + ' min';

      const metrics = [
        { k: 'Blast radius (bad build)', v: '≈ ' + Math.round(blast) + '% of traffic', s: clamp(1 - blast / 100), hint: 'share exposed' },
        { k: 'Damage before recovery', v: '≈ ' + exposure.toFixed(1) + ' full-traffic minutes', s: clamp(1 - Math.log10(1 + exposure) / Math.log10(30)), hint: 'blast × (detect + rollback)' },
        { k: 'Rollback speed', v: (s.db === 'breaking' && st !== 'recreate') ? 'unsafe: old version breaks' : dur(rollbackMin), s: (s.db === 'breaking' && st !== 'recreate') ? 0.1 : clamp(1 - Math.log10(rollbackMin * 60) / Math.log10(900)) },
        { k: 'Rollout time (healthy)', v: '≈ ' + rolloutMin + ' min', s: clamp(1 - rolloutMin / 60) },
        { k: 'Infra cost during deploy', v: cost.toFixed(2).replace(/0$/, '') + '× capacity', s: clamp(1.6 - cost * 0.75) },
        { k: 'Downtime', v: downtime ? 'yes: v1 stops before v2 is ready' : 'none', s: downtime ? 0.05 : 1 },
        { k: 'Complexity', v: cx > 0.8 ? 'high: mesh, analysis, flag hygiene' : cx > 0.45 ? 'moderate' : 'low', s: clamp(1 - cx) }
      ];

      const notes = [];
      if (st === 'recreate') notes.push('Recreate is the only strategy that never runs two versions at once, which is why it tolerates breaking database changes. The price is <b>downtime</b> and a 100% blast radius.');
      if (st === 'rolling') notes.push('A rolling update has no traffic control. Its only check is the readiness probe: a test that a new copy has started, not that it gives right answers. By the time errors show, most copies may be on v2, and rollback is <b>another rollout</b>.');
      if (st === 'bluegreen') notes.push('Blue-green gives the fastest rollback (switch the router back) and lets you test green fully before any user reaches it. But the switch exposes <b>100% at once</b> and needs <b>2× capacity</b>.');
      if (st === 'canary') notes.push('A canary exposes only the first step (5%) while the check decides. It needs a traffic router for exact shares, and enough traffic that 5% of it is a meaningful sample.');
      if (!auto) notes.push('Manual promotion depends on someone watching the right graph. Google\'s Customer Reliability Engineering (CRE) team notes that manual inspection is not reliable enough to catch rises in error rate or latency.');
      if (s.flags === 'kill') notes.push('Kill switches turn a feature off without any deploy. That is often the fastest repair of all, but each switch needs an owner and a tested "off" path.');
      if (s.flags === 'none') notes.push('Without flags every deploy is also a release, so a half-finished feature blocks the pipeline or has to wait on a long-lived branch.');
      if (s.db === 'breaking' && st !== 'recreate') notes.push('Two versions share the database. A breaking change breaks the version that is still running, and makes <b>rollback impossible</b>.');

      let verdict;
      if (s.db === 'breaking' && st !== 'recreate') verdict = '❌ <b>Bad for any service: a breaking database change while two versions run.</b> Whichever version does not know the new structure fails, and you cannot roll back. <b>To fix it:</b> set the database row to expand / contract.';
      else if (st === 'recreate') verdict = '⚠ <b>Only acceptable for internal tools with a maintenance window.</b> Recreate means downtime, and every user gets the new version at once. <b>To fix it</b> for a service users depend on: choose rolling, blue-green or canary.';
      else if (st === 'rolling' && !auto) verdict = '⚠ <b>Fine for low-risk services, risky for checkout.</b> This is the plain Kubernetes default with nobody guarding it: a bad version reaches most copies before a person reacts. <b>To fix it:</b> turn on automated analysis, or choose canary.';
      else if (st === 'canary' && auto && s.flags !== 'none' && s.db === 'expand') verdict = '✅ <b>Good for services that users call directly and that deploy often.</b> Small steps, an automated check, flags to release and to switch off, and a database both versions understand. This combination is called progressive delivery and is a sound default answer in an interview. The cost: more tooling and a slower rollout.';
      else if (st === 'bluegreen' && auto) verdict = '👍 <b>Good when you need an instant rollback and can pay for double capacity.</b> The automated check runs after the switch, so a bad version still reaches everyone for a few minutes. <b>To improve it:</b> add flags, or put a canary step before the switch.';
      else verdict = '👍 <b>Workable for a low to medium risk service, but not yet as safe as it could be.</b> Look at the red and amber meters. <b>To improve it:</b> automated analysis and feature flags are the cheapest ways to cut the damage, and a canary shrinks the exposure most.';

      const w = { recreate: '0 → 100', rolling: 'pods in waves', bluegreen: 'blue ⇄ green', canary: '95 / 5' }[st];
      return {
        metrics, verdict, notes,
        labels: {
          lb: { label: 'Traffic router', sub: w },
          canary: { label: st === 'canary' ? 'v2 canary' : st === 'bluegreen' ? 'v2 green' : 'v2 pods', sub: st === 'canary' ? 'ReplicaSet · 5%' : st === 'bluegreen' ? 'full copy, idle' : 'replacing v1' },
          stable: { label: st === 'bluegreen' ? 'v1 blue' : 'v1 stable', sub: st === 'recreate' ? 'stopped first' : st === 'bluegreen' ? 'live · 100%' : 'serving' },
          an: auto ? { label: 'AnalysisRun', sub: 'automated check · errors · p99' } : { label: 'Human check', sub: 'a person looks at graphs' },
          db: { label: 'Database', sub: s.db === 'expand' ? 'expand / contract' : 'breaking migration' }
        },
        hide: s.flags === 'none' ? ['flags'] : [],
        err: (s.db === 'breaking' && st !== 'recreate' ? ['db'] : []).concat(st === 'recreate' ? ['stable'] : []),
        warn: auto ? [] : ['an'],
        ok: st === 'canary' && auto ? ['ctl'] : [],
        badges: { lb: [Math.round(blast) + '% exposed', blast > 50 ? 'err' : blast > 10 ? 'warn' : 'ok'], canary: [cost + '× pods', cost >= 2 ? 'warn' : 'info'] },
        flow: ['ci>ctl', 'ctl>lb', 'users>lb', st === 'canary' ? ['lb>stable', 'lb>canary'] : 'lb>canary', 'canary>prom', 'prom>an', 'an>ctl']
      };
    }
  },

  widget: {
    title: 'Canary simulator with automated analysis',
    caption: 'You are watching a new version (v2) go out while v1 keeps serving. The bars at the top show the share of traffic on v2. The chart below shows the error rate of v2 against v1 (the baseline) and the red dashed limit. One step lasts 4 simulated minutes. Every simulated minute an automated check compares v2 with v1: errors must stay under <b>max(1%, 2× baseline)</b> and the 99th percentile response time (p99) under <b>baseline + 100 ms</b>. Two failed checks in a row abort the rollout and set the share to 0%.<br><br><b>Try this order.</b> 1) Let it run with no fault: every check passes and v2 is promoted. That is the right result for a good version. 2) Press Restart, then pick <b>v2 errors: +5%</b> while the share is 5%: the check fails twice and rolls back. Compare "failed on v2" with "same fault at 100%". 3) Restart and pick <b>+0.5%</b>: the check never fails, because the fault is under the limit, and a slightly broken version is promoted. That is a problem only tighter limits can catch. 4) Switch to <b>Blue-green</b> and inject +5% again: the rollback is just as fast, but every request was exposed. The log says after each event whether the result is right or a problem.'
  },

  realWorld: {
    intro: 'The patterns were named in the 2000s and 2010s and are now built into Kubernetes controllers. The incidents show what happens when a change skips them.',
    timeline: [
      { when: '2008', who: 'Facebook', title: 'Dark launch of Facebook Chat', text: 'Before Chat had any UI, Facebook pages silently connected to the chat servers, queried presence and simulated message sends, so the backend saw <b>real load from real users</b> before launch to 70 million users. The engineering note made "dark launch" a common term.', src: 0 },
      { when: '2010', who: 'Martin Fowler', title: 'BlueGreenDeployment', text: 'Fowler\'s bliki entry, written as Humble and Farley finished <i>Continuous Delivery</i>, describes two identical environments behind a router: release by switching, roll back by switching back. Blue and green can also be slices of one environment.', src: 1 },
      { when: '2012', who: 'Knight Capital', title: '$460M in 45 minutes from a partial deploy', text: 'New code was deployed to seven of eight servers; the eighth still held dead "Power Peg" code, and the new release <b>repurposed the flag</b> that used to activate it. That server flooded the market with orders. The SEC found Knight lost over $460 million and fined it $12 million (order dated 16 Oct 2013).', src: 2 },
      { when: '2014', who: 'martinfowler.com bliki', title: 'CanaryRelease', text: 'Defines canary release as rolling a change out to a small subset of users before making it available to everybody, with routing and rollback as the key mechanics, and relates it to blue-green.', src: 3 },
      { when: '2016', who: 'Pete Hodgson (martinfowler.com)', title: 'Feature Toggles taxonomy', text: 'Classifies flags by <b>longevity and dynamism</b> into release, experiment, ops and permission toggles, and warns that toggles are inventory with a carrying cost: keep few, remove them promptly.', src: 4 },
      { when: '2018', who: 'Google & Netflix', title: 'Kayenta: open automated canary analysis', text: 'Netflix\'s internal canary judge, rebuilt with Google and integrated into Spinnaker, compares canary and baseline metrics statistically and returns a score that decides promotion. Released as open source on 10 April 2018.', src: 5 },
      { when: '2018', who: 'Google (SRE Workbook)', title: 'Canarying Releases', text: 'Chapter 16 treats canarying as an A/B test of the new release against the old on a small slice of production, and covers picking metrics, canary size and duration, and why canary and control must run at the same time.', src: 6 },
      { when: '2018', who: 'James Governor (RedMonk)', title: '"Progressive delivery" named', text: 'Groups canarying, feature flags and traffic routing under one name, built on decoupling <b>deploy from release</b>. Argo Rollouts and Flagger later describe themselves as progressive delivery controllers.', src: 7 },
      { when: '2023', who: 'CNCF', title: 'OpenFeature becomes incubating', text: 'A vendor-neutral flag evaluation API and SDKs (Java, Go, .NET, JS…) with pluggable providers for LaunchDarkly, Flagsmith, flagd and others, so application code does not lock into one vendor.', src: 8 },
      { when: '2024', who: 'CrowdStrike', title: 'Channel File 291 and the move to rings', text: 'A content update crashed Windows hosts worldwide; it was live from 04:09 to 05:27 UTC on 19 July. The RCA commits to staggered deployment: canary first, then <b>successive rings</b>, rolled back if problems are detected.', src: 9 }
    ],
    lessons: [
      'Treat <b>every change</b> (code, config, content, flags) as a deploy that goes through rings.',
      'Let <b>metrics and thresholds</b> decide promotion; humans set the thresholds.',
      'Make rollback a <b>traffic change</b> and keep every version compatible with the data.',
      'Separate <b>deploy from release</b>, and delete release flags once the feature is done.',
      'Never reuse a flag name for new behaviour; remove dead code paths.'
    ],
    sources: [
      { title: 'Facebook Chat (dark launch)', url: 'https://engineering.fb.com/2008/05/13/web-development/facebook-chat/', pub: 'Facebook Engineering, Eugene Letuchy, May 2008' },
      { title: 'BlueGreenDeployment', url: 'https://www.martinfowler.com/bliki/BlueGreenDeployment.html', pub: 'Martin Fowler, bliki, 2010' },
      { title: 'SEC order: In the Matter of Knight Capital Americas LLC (summary)', url: 'https://www.jrvarma.in/blog/Y2013/Knight-Capital.html', pub: 'J. R. Varma, summarising SEC Release 34-70694, Oct 2013' },
      { title: 'CanaryRelease', url: 'https://www.martinfowler.com/bliki/CanaryRelease.html', pub: 'martinfowler.com bliki, 2014' },
      { title: 'Feature Toggles (aka Feature Flags)', url: 'https://www.martinfowler.com/articles/feature-toggles.html', pub: 'Pete Hodgson, martinfowler.com, 2016' },
      { title: 'Introducing Kayenta: an open automated canary analysis tool from Google and Netflix', url: 'https://cloud.google.com/blog/products/gcp/introducing-kayenta-an-open-automated-canary-analysis-tool-from-google-and-netflix', pub: 'Google Cloud blog, April 2018' },
      { title: 'Chapter 16 - Canarying Releases', url: 'https://sre.google/workbook/canarying-releases/', pub: 'Google, The Site Reliability Workbook (2018)' },
      { title: 'Towards Progressive Delivery', url: 'https://redmonk.com/jgovernor/towards-progressive-delivery/', pub: 'James Governor, RedMonk, 2018' },
      { title: 'OpenFeature becomes a CNCF incubating project', url: 'https://www.cncf.io/blog/2023/12/19/openfeature-becomes-a-cncf-incubating-project/', pub: 'CNCF blog, Dec 2023' },
      { title: 'Executive Summary: Root Cause Analysis, Channel File 291', url: 'https://crowdstrike.com/wp-content/uploads/2024/08/Executive-Summary_Root-Cause-Analysis_Channel-File-291.pdf', pub: 'CrowdStrike, Aug 2024' },
      { title: 'Analysis & Progressive Delivery', url: 'https://argo-rollouts.readthedocs.io/en/stable/features/analysis', pub: 'Argo Rollouts documentation' },
      { title: 'Flagger: progressive delivery Kubernetes operator', url: 'https://docs.flagger.app', pub: 'Flux project (CNCF)' },
      { title: 'DORA\'s software delivery performance metrics', url: 'https://dora.dev/guides/dora-metrics-four-keys', pub: 'DORA (Google Cloud)' },
      { title: 'A history of DORA\'s software delivery metrics', url: 'https://dora.dev/guides/dora-metrics/history/', pub: 'DORA' },
      { title: 'V1RollingUpdateDeployment (maxSurge / maxUnavailable defaults)', url: 'https://github.com/kubernetes-client/python/blob/master/kubernetes/docs/V1RollingUpdateDeployment.md', pub: 'Kubernetes API reference (client docs)' },
      { title: 'How release canaries can save your bacon: CRE life lessons', url: 'https://cloud.google.com/blog/products/gcp/how-release-canaries-can-save-your-bacon-cre-life-lessons', pub: 'Google Cloud blog' }
    ]
  },

  tradeoffs: {
    headers: ['Strategy', 'Exposure to a bad build', 'Rollback', 'Cost / needs', 'Pick when…'],
    rows: [
      ['<b>Recreate</b>', '100% of users, plus downtime.', 'Redeploy the old version (minutes).', '1× capacity. Nothing extra.', 'Internal tools, maintenance windows, or versions that truly cannot run side by side.'],
      ['<b>Rolling update</b>', 'Grows wave by wave. Often most pods are replaced before anyone reacts.', 'Another rollout (minutes).', 'About 1.25× with a 25% surge. Built into Kubernetes.', 'Low-risk stateless services. Add readiness probes and <code>minReadySeconds</code>.'],
      ['<b>Blue-green</b>', '100% at the switch, but green is smoke-tested first.', 'Switch back (seconds).', '2× capacity while both run. The shared database must work with both versions.', 'Fast, all-or-nothing releases. Easy testing on the real infrastructure before users see it.'],
      ['<b>Canary + analysis</b>', 'Only the first step (1–5%).', 'Set the canary\'s traffic weight to 0% (seconds).', 'A traffic router, metrics per version, and enough traffic to judge.', 'User-facing services with real traffic. The default for frequent deploys.'],
      ['<b>Feature flag</b>', 'Whoever the targeting picks (employees, 1%, one tenant).', 'Flip the flag (seconds). No deploy.', 'A flag service, the discipline to delete old flags, and tests for both code paths.', 'Separating release from deploy. Experiments. Kill switches.'],
      ['<b>A/B test vs canary</b>', 'A/B test: a chosen group of users, for weeks.', 'Does not apply: both variants are "good" builds.', 'Statistics on business metrics.', 'An A/B test answers "is the feature better?". A canary answers "is the build safe?".']
    ]
  },
  failures: [
    { f: 'Partial deploy: one server left on old code', detect: 'An inventory check shows mixed versions. One host has unusual errors or behaviour.', fix: 'Deploy through a controller that reports every instance\'s version. Fail the deploy if any instance does not reach the new version (the Knight Capital lesson).' },
    { f: 'Canary that cannot see the bug', detect: 'Rollouts always pass, yet incidents follow once the build is promoted.', fix: 'Compare the canary with a baseline over the same time window. Include business metrics (checkout success). Make steps long enough that the canary gets enough requests.' },
    { f: 'Inconclusive analysis promotes anyway', detect: 'At night (no traffic) the metric query returns NaN (not a number) or nothing, and the step passes.', fix: 'Treat no data as inconclusive and pause. Require a minimum request count. Send synthetic test traffic to low-volume services.' },
    { f: 'Rollback impossible after a schema change', detect: 'During rollback the old version fails on a missing column.', fix: 'Expand, then contract: run migrations that only add things first. Run ones that remove things only after no running version uses the old shape.' },
    { f: 'Flag debt and repurposed flags', detect: 'Hundreds of flags past their expiry date, flags with no owner, and combinations nobody tested.', fix: 'Give every flag an expiry date and an owner, and check them with a linter. Delete release flags after rollout. Never reuse a flag key.' },
    { f: 'Config or content bypasses the rings', detect: 'A global outage caused by a "data only" change.', fix: 'Send config, rules and content through the same canary rings and automated checks as code (lesson from the CrowdStrike root cause analysis (RCA), 2024).' },
    { f: 'Flag service outage takes down the app', detect: 'Flag evaluation errors or timeouts during the vendor\'s incident.', fix: 'Evaluate flags inside the app from a cached copy of the rules. Always pass a safe default. Alert on evaluation errors.' }
  ],

  interview: [
    { q: 'Compare recreate, rolling, blue-green and canary.', a: '<ul><li><b>Recreate</b>: stop v1, start v2. Downtime, 100% exposure, but versions never overlap.</li><li><b>Rolling</b>: replace pods in waves (the Kubernetes default, with maxSurge and maxUnavailable at 25%). No downtime, but no traffic control, and rollback is another rollout.</li><li><b>Blue-green</b>: a second full stack; switch the router. Instant rollback, 2× capacity, 100% exposure at the switch.</li><li><b>Canary</b>: a small, growing share of real traffic with analysis at each step. Smallest blast radius, needs a router and metrics.</li></ul>', fu: 'Which one tolerates a breaking schema change, and why?', lvl: 'core' },
    { q: 'What do maxSurge and maxUnavailable do?', a: '<p><b>maxSurge</b>: how many pods above the desired count may exist during the update. <b>maxUnavailable</b>: how many below it may be unready. Both default to <b>25%</b>; surge rounds up, unavailable rounds down; they cannot both be 0.</p><p>maxSurge 1 / maxUnavailable 0 is the safest (always full capacity, slow); a larger surge is faster but needs headroom. Readiness probes and <code>minReadySeconds</code> decide when a pod counts as available.</p>', lvl: 'core' },
    { q: 'How does automated canary analysis decide to roll back?', a: '<p>Each interval, query the same metrics for <b>canary and baseline</b> (ideally a baseline started fresh at the same time, so age and cache warmth match). Typical metrics: error ratio, 99th-percentile latency (p99), saturation, plus one business metric. Compare against thresholds (<code>successCondition</code>) or statistically (Kayenta scores each metric and combines them into one score).</p><p>After <b>failureLimit</b> failures the AnalysisRun fails, and the controller sets the canary\'s traffic weight to 0. No data, or NaN (not a number), should count as <b>inconclusive</b>: the rollout pauses rather than promotes.</p>', fu: 'Why compare against a baseline instead of a fixed threshold?', lvl: 'deep' },
    { q: 'How many failed requests does a 5% canary save versus a big-bang deploy?', a: '<p>Take 1,000 requests per second (req/s) and a bug that fails 5% of requests, detected in 3 min. big bang ≈ 1,000 × 0.05 × 180 = <b>9,000 failures</b>. A 5% canary ≈ 9,000 × 0.05 = <b>450</b>. Rolling back by changing the traffic weight is near-instant, so the damage scales with <b>first-step size × detection time</b>.</p><p>The catch: at 5% the canary gets only 50 req/s, so subtle regressions need longer steps to be statistically visible.</p>', lvl: 'core' },
    { q: 'What is the difference between deploy and release, and why separate them?', a: '<p><b>Deploy</b> = the new binary runs in production. <b>Release</b> = users experience the change. Feature flags separate them: code ships dark, and turning it on is a flag change with its own targeting (employees, 1%, one tenant) and an instant off.</p><p>Benefits: everyone commits to the main branch (trunk-based development) without long-lived branches, deploys are smaller, and product managers control launch timing. Costs: old flags pile up (flag debt), and there are two code paths to test.</p>', lvl: 'core' },
    { q: 'Name Pete Hodgson\'s four flag types and how they differ.', a: '<ul><li><b>Release toggles</b>: hide unfinished work; short-lived; remove after launch.</li><li><b>Experiment toggles</b>: A/B tests. Decided per request by user group, and live for the length of the experiment.</li><li><b>Ops toggles</b>: kill switches and degradation controls; some are long-lived.</li><li><b>Permission toggles</b>: premium or beta features for certain users; long-lived.</li></ul><p>He classifies them by <b>longevity</b> and <b>dynamism</b> (fixed config, or a decision per request). The type tells you who owns it and when to delete it.</p>', lvl: 'core' },
    { q: 'How do you change a database schema while two versions run?', a: '<p><b>Expand / contract</b> (also called parallel change): 1) add the new column or table, nullable; 2) deploy code that writes both and reads the old one; 3) backfill old rows; 4) switch reads to the new one; 5) stop writing the old one; 6) drop it in a later release.</p><p>Every step is backward compatible with the version before it, so a canary or rollback never meets a schema it does not understand.</p>', lvl: 'deep' },
    { q: 'Rollback or roll forward?', a: '<p><b>Roll back</b> by default: it returns to a known-good state and is fast when rollback is a traffic change. <b>Roll forward</b> when rollback is unsafe or slower: a contracted schema, data written in a new format, or a one-line fix that is faster through a healthy pipeline than a revert.</p><p>Decide the rule in advance, not during the incident; turning a flag off is often the third and quickest option.</p>', lvl: 'deep' },
    { q: 'Canary vs A/B test vs dark launch: what is each for?', a: '<ul><li><b>Canary</b>: is this <b>build</b> safe? Minutes to hours, judged on errors and latency, then rolled forward.</li><li><b>A/B test</b>: is this <b>feature</b> better? Days to weeks, random cohorts, judged on business metrics with statistical significance.</li><li><b>Dark launch / shadow traffic</b>: does the new path cope with real load and give the same answers? Users see nothing; responses are compared or discarded. Watch out for side effects (double writes, emails).</li></ul>', lvl: 'core' },
    { q: 'Which DORA metrics measure deployment health?', a: '<p>DORA (the DevOps Research and Assessment program) now uses five. Throughput: deployment frequency, change lead time and <b>failed deployment recovery time</b> (called mean time to restore (MTTR) until it was renamed in 2023). Instability: <b>change failure rate</b> and <b>deployment rework rate</b>, added in 2024. Many people still say "the four keys", which are the same list without rework rate. DORA\'s research shows speed and stability move together: small, frequent, automated deploys fail less and recover faster.</p><p>A canary with automatic rollback mostly improves recovery time and reduces the impact of each failure; flags reduce batch size.</p>', fu: 'How would you avoid teams gaming these metrics?', lvl: 'core' },
    { q: 'Behavioural: tell me about introducing canary deployments to a team that feared them.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: a payments team did rolling deploys on Friday mornings only; two bad releases in a quarter each failed about 3% of payments for 20 minutes.</p><p><b>Task</b>: deploy more often without more risk.</p><p><b>Action</b>: piloted Argo Rollouts on one service with steps 5 → 25 → 50 → 100 and an AnalysisTemplate on the share of server errors (5xx) and the 99th-percentile latency (p99). Ran it in "dry run" mode for two weeks, so people could see it would have caught both past incidents. Then enabled automatic abort.</p><p><b>Result</b>: deploys went from weekly to daily. The next bad build was aborted at 5% after 3 minutes with a few hundred failed requests, and nobody was paged.</p>', lvl: 'deep' },
    { q: 'Behavioural: how did you deal with feature flag debt?', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: a monolith had about 400 flags; nobody knew which were live, and a stale flag caused a production bug when someone toggled it.</p><p><b>Task</b>: reduce risk without blocking feature work.</p><p><b>Action</b>: added an owner, a type and an expiry date to every flag. A continuous integration (CI) check failed builds that kept release flags past expiry. Held a monthly "flag cleanup" hour. Adopted OpenFeature so the flag provider could change later.</p><p><b>Result</b>: down to about 90 flags in two quarters, all owned. Release flags now lived weeks, not years.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Argo Rollouts: canary steps + Prometheus AnalysisTemplate', lang: 'yaml',
      code: `apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata: { name: checkout }
spec:
  replicas: 20
  selector: { matchLabels: { app: checkout } }
  template:              # same pod template as a Deployment
    metadata: { labels: { app: checkout } }
    spec:
      containers:
      - { name: app, image: registry.example.com/checkout:2.4.0 }
  strategy:
    canary:
      canaryService: checkout-canary
      stableService: checkout-stable
      trafficRouting:
        nginx: { stableIngress: checkout }
      analysis:          # background analysis from step 1 onwards
        templates: [{ templateName: error-rate }]
        startingStep: 1
        args: [{ name: service, value: checkout-canary }]
      steps:
      - setWeight: 5
      - pause: { duration: 5m }
      - setWeight: 25
      - pause: { duration: 5m }
      - setWeight: 50
      - pause: { duration: 10m }
---
apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata: { name: error-rate }
spec:
  args: [{ name: service }]
  metrics:
  - name: error-rate
    interval: 1m
    failureLimit: 1            # a second failure aborts the rollout
    successCondition: len(result) > 0 && result[0] < 0.01
    failureCondition: len(result) > 0 && result[0] >= 0.01   # neither true (no data) = Inconclusive
    provider:
      prometheus:
        address: http://prometheus.monitoring:9090
        query: |
          (sum(rate(http_server_requests_seconds_count{service="{{args.service}}",status=~"5.."}[2m])) or vector(0))
          / sum(rate(http_server_requests_seconds_count{service="{{args.service}}"}[2m]))`,
      note: 'After the last step the Rollout goes to 100% and the canary becomes stable. A failed AnalysisRun aborts: the weight returns to 0% and the stable ReplicaSet keeps serving. <code>or vector(0)</code> matters: with no 5xx at all the top half would be empty, and a healthy canary would fail its check. With no traffic the result is empty or NaN, neither condition is true, and the rollout pauses as Inconclusive. The community <code>ingress-nginx</code> controller was retired in March 2026, so for a new cluster use a Gateway API implementation as the traffic router.'
    },
    {
      title: 'OpenFeature Java SDK in Spring Boot 3: release flag + kill switch', lang: 'java',
      code: `import dev.openfeature.sdk.*;
import dev.openfeature.contrib.providers.flagd.FlagdProvider;

@Configuration
class FeatureFlagConfig {
  @Bean
  Client featureClient() {
    OpenFeatureAPI api = OpenFeatureAPI.getInstance();
    api.setProviderAndWait(new FlagdProvider());   // swap for LaunchDarkly, Flagsmith...
    return api.getClient("checkout");
  }
}

@Service
class CheckoutService {
  private final Client flags;
  private final RecommendationClient recs;
  CheckoutService(Client flags, RecommendationClient recs) { this.flags = flags; this.recs = recs; }

  List<Item> suggestions(String userId, String plan) {
    EvaluationContext ctx = new ImmutableContext(userId, Map.of("plan", new Value(plan)));

    // ops toggle / kill switch: default TRUE means "disabled" if the flag service is down
    if (flags.getBooleanValue("recs-kill-switch", true, ctx)) return List.of();

    // release toggle: default FALSE keeps unfinished code dark
    if (flags.getBooleanValue("new-recs-widget", false, ctx)) {
      return recs.v2(userId);
    }
    return recs.v1(userId);
  }
}`,
      note: 'The targeting key (user id) makes percentage rollouts sticky per user. Defaults are the safe value when evaluation fails. Requires <code>dev.openfeature:sdk</code> and the <code>dev.openfeature.contrib.providers:flagd</code> provider; the flag rules live in flagd\'s JSON, not in code.'
    },
    {
      title: 'Kubernetes Deployment: safe rolling update settings', lang: 'yaml',
      code: `apiVersion: apps/v1
kind: Deployment
metadata: { name: orders }
spec:
  replicas: 12
  revisionHistoryLimit: 5          # keep old ReplicaSets for kubectl rollout undo
  progressDeadlineSeconds: 300     # mark the rollout failed if stuck
  minReadySeconds: 20              # pod must stay Ready 20 s before counting
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 25%                # up to 3 extra pods (rounded up)
      maxUnavailable: 0            # never drop below 12 ready pods
  selector: { matchLabels: { app: orders } }
  template:
    metadata: { labels: { app: orders } }
    spec:
      terminationGracePeriodSeconds: 30
      containers:
      - name: app
        image: registry.example.com/orders:3.1.0
        readinessProbe:
          httpGet: { path: /actuator/health/readiness, port: 8080 }
          periodSeconds: 5
        lifecycle:
          preStop: { sleep: { seconds: 5 } }   # let the LB drain first (K8s 1.30+)`,
      note: 'maxUnavailable 0 + maxSurge 25% keeps full capacity during the rollout. A failed rollout does <b>not</b> roll back by itself: <code>progressDeadlineSeconds</code> only marks it failed, and you run <code>kubectl rollout undo</code> (or use Argo Rollouts). On clusters older than 1.30 use an <code>exec</code> preStop with <code>sleep 5</code>.'
    }
  ],

  related: ['zero-downtime-migrations', 'slo-error-budgets', 'gitops', 'platform-engineering', 'strangler-fig', 'service-mesh']
});
