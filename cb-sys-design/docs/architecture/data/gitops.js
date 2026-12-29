(function () {
  const hrs = (h) => (h < 1 ? Math.round(h * 60) + ' min' : h < 48 ? h.toFixed(1) + ' h' : (h / 24).toFixed(1) + ' days');

  SD.register({
    slug: 'gitops',
    domain: 6,
    title: 'GitOps',
    examples: 'Argo CD, Flux',
    tagline: 'A Git repository holds the <b>desired state</b>: a description of what should run in every environment. A program inside the cluster <b>pulls</b> that description and keeps changing the cluster until it matches (this is called <b>reconciling</b>). So a deploy is a merged pull request, a rollback is a <code>git revert</code>, and a change made by hand with <code>kubectl edit</code> is undone at the next check.',
    tldr: {
      problem: 'Many teams deploy from a continuous integration (CI) pipeline: the automated job that builds and tests code, and then runs <code>kubectl apply</code> or <code>helm upgrade</code> against the cluster. To do that the pipeline needs <b>administrator credentials for every cluster</b>. It leaves no clear record of what is running now. And it cannot see when someone changes the cluster by hand. Over months, production drifts away from anything that is written down.',
      idea: 'Store the complete description of what should run (Kubernetes manifests, Kustomize overlays, Helm values) in Git. Run a <b>controller in each cluster</b> (Argo CD or Flux). It pulls that description, compares it with the objects that really exist, and applies the difference, <b>again and again</b>. Every change, including moving a version from one environment to the next, is a pull request (PR): a proposed change that a colleague reviews before it is merged.',
      insight: 'GitOps is a <b>control loop</b>, like a thermostat, and not a pipeline that runs once. The real design questions are: what may the loop fix by itself (undo hand edits, called self-heal; delete removed objects, called prune), how often it runs, how passwords and keys stay out of Git, and how the folders for each environment are laid out so that a promotion is a small diff a reviewer can read.',
      numbers: [
        { v: '2017', l: 'Weaveworks names "GitOps": operations by pull request' },
        { v: '4', l: 'principles in OpenGitOps v1.0.0, published in 2021 by the App Delivery Technical Advisory Group (TAG) of the Cloud Native Computing Foundation (CNCF)' },
        { v: '2–3 min', l: 'Argo CD default: a 120 s reconciliation timeout (timeout.reconciliation, argocd-cm) plus up to 60 s of random delay' }
      ]
    },

    intro: {
      what: '<b>Kubernetes</b> is a system that runs your programs on a group of machines called a <b>cluster</b>. You do not start programs yourself. You give the cluster a file, called a <b>manifest</b>, that describes what you want: "run 3 copies of image <code>api:1.8.0</code>". This style is called <b>declarative</b>: you state the result, not the steps. The cluster stores these descriptions as objects, and the command-line tool <code>kubectl</code> reads and changes them.<br><br>Two terms follow from this. The <b>desired state</b> is what you want to be running. The <b>live state</b> is what the cluster holds right now. A deploy is anything that changes the live state.<br><br>The usual way to deploy is a <b>push</b>: a pipeline, or a person, runs <code>kubectl apply</code> from outside the cluster. That works once, at that moment. Afterwards nothing checks that the cluster still matches the files.<br><br><b>GitOps</b> turns this around. The desired state lives in a Git repository. A program inside the cluster, the <b>agent</b> (Argo CD and Flux are the two common ones), <b>pulls</b> the repository every few minutes, compares it with the live state and applies the difference. This repeated compare-and-fix is the <b>reconciliation loop</b>.<br><br>Three words describe what the loop meets. <b>Drift</b> is any difference between live and desired state, usually a change someone made by hand. <b>Self-heal</b> means the agent undoes drift automatically. <b>Prune</b> means the agent deletes objects whose files were removed from Git.<br><br>Why it matters: nobody logs in to change production. You change a file and open a pull request. The Git history is the record of who changed what, who approved it and why. A rollback is a <code>git revert</code>. And the build pipeline no longer needs the keys to production. One warning: the agent applies a bad file as faithfully as a good one, so review and automatic checks on the pull request are part of the design.',
      analogy: {
        icon: '🌡️',
        title: 'A thermostat that reads its setting from a shared notebook',
        text: 'You do not heat the room yourself. You write "21 °C" in a notebook everyone can see, and the thermostat keeps checking the room and the notebook. Open a window (a change by hand) and it heats back to 21. Want 23? Write it in the notebook, with your name and a reason, and the thermostat follows. The analogy breaks in one place: a thermostat only moves one number, while a GitOps agent replaces whole objects. So a bad line in the notebook is applied just as faithfully as a good one.'
      },
      problem: 'A team deploys with a CI job that holds an administrator token for the production cluster. The manifest in Git says <code>replicas: 3</code> (run 3 copies of the API).<br><br>During an incident the on-call engineer runs <code>kubectl scale deploy/api --replicas=8</code> and <code>kubectl set env LOG_LEVEL=debug</code> on production, and forgets to tell anyone. Git still says 3. The cluster runs 8, with debug logging on.<br><br><b>What goes wrong.</b> For weeks nobody knows why production behaves differently from staging. Then an unrelated deploy runs <code>kubectl apply</code> on the old file and silently puts the replicas back to 3, in the middle of a busy day. And one day a compromised plugin in the CI system reads the administrator token, which can change anything in production.<br><br>The question this page answers: <b>how do you make what runs in every cluster equal to something that was reviewed, is versioned and can be audited, and keep it equal?</b>',
      story: [
        {
          stage: 'naive',
          title: 'CI pushes to the cluster',
          text: 'The build pipeline ends with <code>kubectl apply</code>. It is simple and fast: merge, build, deploy. To do it, the <b>CI system holds credentials for every cluster</b>, and the deploy happens once, at the end of the pipeline. <b>This works until</b> someone changes the cluster by hand, or the CI system is broken into: the pipeline notices neither.',
          scene: {
            nodes: [
              { id: 'git', label: 'App repo', sub: 'code + YAML', kind: 'store', at: [70, 0] },
              { id: 'ci', label: 'CI pipeline', sub: 'cluster-admin key', kind: 'compute', at: [210, 110] },
              { id: 'k8s', label: 'Prod cluster', sub: 'live state', kind: 'service', at: [350, 220] }
            ],
            edges: [{ from: 'git', to: 'ci' }, { from: 'ci', to: 'k8s', label: 'kubectl apply' }],
            flow: ['git>ci', 'ci>k8s'],
            badges: { ci: ['push', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'Hand edits drift, keys leak',
          text: 'An on-call engineer fixes something with <code>kubectl edit</code> and never writes it back to Git. Nobody runs the pipeline again, so the cluster <b>silently differs from Git</b>: Git says 3 replicas, production runs 8. And the CI system, with its dozens of plugins, holds the keys to production. <b>This is the problem:</b> a push happens once, so nothing watches the cluster between deploys, and the credentials sit in the place that is easiest to attack.',
          scene: {
            nodes: [
              { id: 'git', label: 'App repo', sub: 'replicas: 3', kind: 'store', at: [70, 0] },
              { id: 'ci', label: 'CI pipeline', sub: 'key leaked?', kind: 'compute', at: [210, 110] },
              { id: 'ops', label: 'On-call', sub: 'kubectl edit', kind: 'person', at: [70, 220] },
              { id: 'k8s', label: 'Prod cluster', sub: 'replicas: 8', kind: 'service', at: [350, 220] }
            ],
            edges: [{ from: 'git', to: 'ci' }, { from: 'ci', to: 'k8s' }, { from: 'ops', to: 'k8s' }],
            flow: ['ops>k8s'],
            err: ['ci'], warn: ['k8s'],
            badges: { k8s: ['drift', 'warn'], ci: ['creds in CI', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'An agent pulls and reconciles',
          text: 'A controller <b>inside</b> the cluster pulls the configuration repository and compares it with the live objects every few minutes. Merged changes are applied. Hand edits are <b>undone</b> (self-heal). The CI system only builds images and opens pull requests, and never touches the cluster. <b>This is the fix because</b> the check never stops, the keys stay inside the cluster, and Git records every change. <b>Choose otherwise</b> for one small cluster or a target that is not Kubernetes: there a plain CI push is simpler and good enough.',
          scene: {
            nodes: [
              { id: 'git', label: 'Config repo', sub: 'desired state', kind: 'store', at: [70, 0] },
              { id: 'ci', label: 'CI pipeline', sub: 'build + PR only', kind: 'compute', at: [350, 0] },
              { id: 'agent', label: 'Argo CD / Flux', sub: 'in-cluster agent', kind: 'service', at: [210, 110] },
              { id: 'k8s', label: 'Prod cluster', sub: 'replicas: 3', kind: 'service', at: [210, 220] }
            ],
            edges: [{ from: 'ci', to: 'git', label: 'PR' }, { from: 'agent', to: 'git', label: 'pull' }, { from: 'agent', to: 'k8s' }],
            flow: ['ci>git', 'agent>git', 'agent>k8s'],
            ok: ['agent', 'k8s'],
            badges: { k8s: ['in sync', 'ok'] }
          }
        }
      ],
      usedBy: ['Intuit (created Argo CD)', 'Weaveworks (created Flux)', 'Red Hat OpenShift GitOps (Argo CD)', 'Microsoft Azure Arc / Azure Kubernetes Service (AKS) GitOps (Flux)', 'Amazon Web Services (AWS) Elastic Kubernetes Service (EKS) blueprints (Argo CD, Flux)', 'GitLab agent for Kubernetes (Flux)'],
      whenToUse: [
        'You run <b>Kubernetes</b> (or another API with a declarative, diffable state) across several environments or clusters',
        'You need an <b>audit trail</b> and four-eyes review of every production change (finance, health, regulated software as a service (SaaS))',
        'You want CI to stop holding <b>cluster credentials</b>, and drift from hand edits to be found and fixed automatically'
      ],
      whenNot: [
        'A single virtual machine (VM) or a hosted platform where <code>git push</code> already deploys the app: a reconciler adds little',
        'Cloud infrastructure with no in-cluster agent: use <a href="infrastructure-as-code.html">Infrastructure as Code</a> with plan/apply (GitOps-style workflow, push model)',
        'You need fine-grained progressive delivery by itself: GitOps decides <i>what</i>; <a href="deployment-strategies.html">deployment strategies</a> decide <i>how fast</i>'
      ],
      glossary: [
        { term: 'Manifest', def: 'A file, usually YAML, that describes one Kubernetes object: for example a Deployment that says which image to run and how many copies.' },
        { term: 'Declarative', def: 'You describe the result you want ("3 copies of version 1.8.0"), not the steps to get there. The system works out the steps.' },
        { term: 'Desired state', def: 'The complete description of what should run, stored as files in Git.' },
        { term: 'Live state', def: 'What the cluster really holds right now.' },
        { term: 'Agent / controller (Argo CD, Flux)', def: 'The program inside the cluster that pulls Git and applies it. In the name Argo CD, CD stands for continuous delivery: getting every change to its environment automatically.' },
        { term: 'Reconciliation loop', def: 'The agent repeatedly compares desired state with live state and applies the difference.' },
        { term: 'Sync / OutOfSync', def: 'To sync is to apply Git to the cluster. An app is Synced when live equals desired, and OutOfSync when they differ.' },
        { term: 'Drift', def: 'Any difference between live and desired state, usually from a change made by hand.' },
        { term: 'Self-heal', def: 'The agent undoes drift automatically, not only applies new commits.' },
        { term: 'Prune', def: 'The agent deletes live objects whose manifests were removed from Git.' },
        { term: 'Pull request (PR)', def: 'A proposed change to a Git repository that others review and approve before it is merged.' },
        { term: 'Kustomize base and overlay', def: 'Kustomize is a tool that builds manifests from layers. The base holds what all environments share. An overlay is a small layer for one environment that changes a few values (replicas, image tag, limits).' },
        { term: 'Helm chart and values', def: 'Helm is a packaging tool. A chart is a template for a set of manifests. A values file fills in the template for one environment.' },
        { term: 'Image tag / digest', def: 'A container image is the packaged program. A tag is a name for a version (<code>1.8.0</code>) and can be moved to another image. A digest is a hash of the exact content and can never point to anything else.' },
        { term: 'Promotion', def: 'Moving a tested version to the next environment (dev → staging → prod) by a pull request that changes the overlay of that environment.' },
        { term: 'CODEOWNERS', def: 'A file in the repository that says which people must approve changes to which folders.' },
        { term: 'Break-glass', def: 'A documented emergency procedure for bypassing the normal process, for example pausing automatic sync during an incident.' },
        { term: 'Horizontal Pod Autoscaler (HPA)', def: 'A Kubernetes controller that changes the number of copies of an app by itself, based on load.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Declarative</b>: the desired state is expressed as data (manifests), not a script of steps',
        '<b>Versioned and immutable</b>: stored so that history is kept and every version can be fetched again (Git, or an image registry that follows the Open Container Initiative (OCI) standard)',
        '<b>Pulled automatically</b>: agents fetch the desired state; nobody pushes into the cluster',
        '<b>Continuously reconciled</b>: agents observe live state and correct differences, not just at deploy time',
        '<b>Every change is a pull request (PR)</b>: review, automatic checks and policy rules on configuration, including promotion',
        '<b>Secrets never in plaintext</b>: encrypted in Git or referenced from a secrets manager'
      ],
      nonFunctional: [
        'Drift lifetime ≤ one sync interval (minutes) with self-heal on',
        'Rollback = <code>git revert</code> merged and applied in &lt; 10 min (<em>target</em>)',
        'Zero long-lived cluster credentials in CI',
        '100% of prod changes traceable to a commit, author and approver',
        'The agent handles hundreds of apps per cluster without being slowed down by API rate limits (split the work over several controller instances, cache results)',
        'Promotion dev → prod in hours, gated by checks, not tickets'
      ],
      outOfScope: [
        '<b>Branch per environment</b> (dev, staging, prod branches) that drift apart through cherry-picks',
        '<b>"Just this once" kubectl edits</b> in prod with self-heal off, never written back',
        '<b>One giant YAML monorepo</b> with no CODEOWNERS: every team can change every cluster',
        '<b>Plaintext Secrets</b> committed "temporarily", including base64 ones (base64 is an encoding anyone can reverse, not encryption)',
        '<b>Floating tags</b> (<code>:latest</code>) in Git: the commit no longer pins what runs'
      ]
    },

    calculator: {
      intro: 'This models two things: how long a change made by hand (<b>drift</b>) stays in a cluster, and how much work the agent does. The <b>sync interval</b> is how often the agent compares Git with the cluster. With <b>self-heal</b> on, a hand edit lives for about half an interval. With it off, the edit stays until that app is next deployed. Look at the two "how long" outputs first, then at how many comparisons per minute your clusters cause. Try this: raise hand edits per week to 100 and compare the number of drifted objects with and without self-heal.',
      inputs: [
        { id: 'clusters', label: 'Clusters', help: 'How many Kubernetes clusters the agent manages. More clusters mean more comparisons.', min: 1, max: 200, value: 6, log: true },
        { id: 'apps', label: 'Apps per cluster', help: 'How many separately deployed applications each cluster runs.', min: 1, max: 500, value: 40, log: true },
        { id: 'iv', label: 'Sync interval (how often Git is compared with the cluster)', help: 'A shorter interval finds drift sooner and causes more work. The Argo CD default is 3 minutes.', min: 1, max: 30, value: 3, unit: 'min' },
        { id: 'edits', label: 'Changes made by hand with kubectl per week (all clusters)', help: 'How often people change a cluster directly and not through Git. Each one creates drift. Lower is better.', min: 0, max: 200, value: 10 },
        { id: 'deploys', label: 'Deploys per app per week', help: 'How often each app gets a new version. Without self-heal, a hand edit usually survives until the next deploy.', min: 0.2, max: 20, value: 2, step: 0.2 },
        { id: 'review', label: 'Time for review and checks per promotion', help: 'How long a pull request waits for approval and automatic checks before it is merged. Lower is faster.', min: 0.25, max: 48, value: 4, unit: 'h', log: true }
      ],
      outputs: [
        { label: 'How long a hand edit survives with self-heal on (average)', help: 'About half a sync interval. Lower is better. Argo CD also watches the cluster, so in practice it reacts within seconds.', fmt: 'raw', f: (v) => '≈ ' + hrs(v.iv / 2 / 60) + ' (Argo CD watch-based: seconds)' },
        { label: 'How long a hand edit survives with self-heal off (average)', help: 'Until the next sync of that app, taken as the average gap between its deploys. Lower is better.', fmt: 'raw', f: (v) => '≈ ' + hrs(7 * 24 / v.deploys) + ' (until the next sync of that app)' },
        { label: 'Drifted objects at any moment (self-heal on · off)', help: 'How many objects differ from Git right now, on average. Lower is better: 0 means the cluster is what Git says.', fmt: 'raw', f: (v) => { const r = v.edits / (7 * 24 * 60); return (r * v.iv / 2).toFixed(2) + ' · ' + Math.round(r * 7 * 24 * 60 / v.deploys); } },
        { label: 'Comparisons per minute (apps × clusters ÷ interval)', help: 'How many times per minute the agent compares one app with Git. This is the load on the agent.', fmt: 'raw', f: (v) => Math.round(v.clusters * v.apps / v.iv).toLocaleString() },
        { label: 'Calls to the cluster API per minute (estimate)', help: 'About 10 calls per comparison. If this gets too high, the cluster API starts to slow the agent down.', fmt: 'raw', f: (v) => Math.round(v.clusters * v.apps / v.iv * 10).toLocaleString() },
        { label: 'Time to promote: one environment · dev to prod (3 environments)', help: 'Review time plus half a sync interval plus 15 minutes of rollout, per environment. Lower is faster.', fmt: 'raw', f: (v) => { const one = v.review + v.iv / 2 / 60 + 0.25; return hrs(one) + ' · ' + hrs(3 * one); } }
      ],
      note: '<b>How the numbers are worked out.</b> The number of drifted objects uses <b>Little\'s law</b>: count = how often they arrive × how long each one stays. Without self-heal a hand edit survives until the next sync of that app, modelled as the average gap between deploys (and only if that sync touches the same field). "10 API calls per comparison" assumes a trial apply (a server-side dry run) over about 10 objects per app. It is an <em>estimate</em>: Argo CD keeps a cached copy of the live state through watches, so its read load is far lower, and it polls Git per repository, not per app. A promotion adds 15 minutes for the rollout and a short observation period, also an <em>estimate</em>. <b>What to notice:</b> self-heal cuts the life of a hand edit from days to minutes. And the time to reach production is set by review time, not by the sync interval.'
    },

    api: [
      { m: 'YAML', p: 'Application / Kustomization (Argo CD / Flux)', d: 'The object that tells the agent what to sync: source repository, revision and path; target cluster and namespace; <code>syncPolicy.automated</code> with <code>selfHeal</code> and <code>prune</code>; sync options and retry.' },
      { m: 'YAML', p: 'overlays/&lt;env&gt;/kustomization.yaml', d: 'The per-environment layer on top of a shared base: image tag (in prod, the digest), replicas, resource limits, configuration. <b>A promotion edits this file.</b>' },
      { m: 'YAML', p: 'ApplicationSet (multi-cluster)', d: 'A template plus generators (by cluster, by Git directory, by list, or combined) that create one Application per cluster or per directory.' },
      { m: 'POLICY', p: 'CODEOWNERS + branch protection', d: 'Who may approve which path (<code>apps/payments/overlays/prod</code> → payments leads + the site reliability engineering (SRE) team). Required checks: schema validation, policy rules written for Kyverno or Open Policy Agent (OPA), and a preview of the diff.' },
      { m: 'YAML', p: 'ExternalSecret / SealedSecret', d: 'Either a reference to a secret kept in a secrets manager, resolved by the External Secrets Operator (ESO), or an encrypted value that only the cluster can decrypt (Sealed Secrets, SOPS). Never the readable value.' },
      { m: 'ADR', p: 'ADR: repo layout and promotion model', d: 'An architecture decision record: app repository or separate config repository, directories + overlays and not a branch per environment, who merges to prod, image updater on or off per environment, and the break-glass procedure.' }
    ],
    dataModel: [
      { name: 'git_commit (config repo)', store: 'Git', fields: [['sha', 'text', 'pk'], ['author', 'text'], ['approved_by', 'text[]'], ['paths_changed', 'text[]', 'idx'], ['message', 'text']], note: 'The audit log is the repo itself. Signed commits plus branch protection make it tamper-evident.' },
      { name: 'application_status', store: 'Status field of a Kubernetes custom resource, a type added by a custom resource definition (CRD)', fields: [['app', 'text', 'pk'], ['cluster', 'text', 'pk'], ['sync', 'Synced|OutOfSync'], ['health', 'Healthy|Progressing|Degraded|Missing'], ['revision', 'sha'], ['reconciled_at', 'timestamp']], note: 'Argo CD and Flux expose this on the Application / Kustomization object; alert on OutOfSync or Degraded lasting longer than N minutes.' },
      { name: 'drift_event', store: 'Metrics / event log', fields: [['id', 'uuid', 'pk'], ['app', 'text', 'idx'], ['resource', 'text'], ['field', 'text'], ['detected_at', 'timestamp'], ['healed_at', 'timestamp?']], note: 'Count and age of drift per team: a fitness metric for how often people bypass Git.' }
    ],

    architecture: {
      title: 'GitOps: pull-based delivery with reconciliation',
      nodes: [
        { id: 'dev', label: 'Developer', sub: 'commit + PR', kind: 'person', wide: [90, 0], tall: [70, 0], tip: 'Changes code in the app repo and config in the config repo, always through pull requests.' },
        { id: 'app', label: 'App repo', sub: 'source code', kind: 'store', wide: [290, 0], tall: [210, 0], tip: 'Application source. Its CI builds and tests images; it does not hold environment config.' },
        { id: 'ci', label: 'CI pipeline', sub: 'build · test · sign', kind: 'compute', wide: [490, 0], tall: [350, 0], tip: 'Builds, scans and signs the image, pushes it to the registry. It has no cluster credentials.' },
        { id: 'reg', label: 'Image registry', sub: 'immutable tags', kind: 'store', wide: [690, 0], tall: [350, 105], tip: 'Holds versioned, ideally signed images. Prod references images by digest.' },
        { id: 'cfg', label: 'Config repo', sub: 'base + overlays', kind: 'store', wide: [290, 110], tall: [70, 105], tip: 'Desired state for every environment: Kustomize base plus overlays per env (or Helm values per env). Protected by CODEOWNERS.' },
        { id: 'upd', label: 'Image updater', sub: 'tag → commit', kind: 'compute', wide: [690, 110], tall: [210, 105], tip: 'Flux image automation or Argo CD Image Updater: watches the registry and commits the new tag to Git (it does not deploy directly).' },
        { id: 'argo', label: 'Argo CD / Flux', sub: 'reconcile loop', kind: 'service', wide: [490, 220], tall: [210, 210], tip: 'The GitOps controller. Pulls Git, renders manifests, diffs with live objects, applies, reports Synced/OutOfSync and health.' },
        { id: 'ops', label: 'On-call', sub: 'kubectl edit', kind: 'person', wide: [90, 220], tall: [70, 210], tip: 'A human with cluster access. Any hand edit becomes drift that the controller detects (and with self-heal, reverts).' },
        { id: 'sm', label: 'Secrets manager', sub: 'Vault · AWS', kind: 'external', wide: [890, 220], tall: [350, 210], tip: 'The real secret values live here (for example HashiCorp Vault or AWS Secrets Manager), never in Git.' },
        { id: 'cdev', label: 'Dev cluster', sub: 'auto-sync', kind: 'service', wide: [90, 330], tall: [70, 315], tip: 'Lower environment: new tags land automatically.' },
        { id: 'cprod', label: 'Prod cluster', sub: 'live state', kind: 'service', wide: [690, 330], tall: [210, 315], tip: 'Production. Changes only through merged PRs to its overlay.' },
        { id: 'eso', label: 'External Secrets', sub: 'operator', kind: 'service', wide: [890, 330], tall: [350, 315], tip: 'External Secrets Operator reads an ExternalSecret from Git and creates a Kubernetes Secret from the manager\'s value.' }
      ],
      edges: [
        { from: 'dev', to: 'app' },
        { from: 'app', to: 'ci' },
        { from: 'ci', to: 'reg' },
        { from: 'reg', to: 'upd', dashed: true },
        { from: 'upd', to: 'cfg', label: 'commit' },
        { from: 'dev', to: 'cfg', label: 'PR' },
        { from: 'argo', to: 'cfg', label: 'pull', dashed: true },
        { from: 'argo', to: 'cdev' },
        { from: 'argo', to: 'cprod' },
        { from: 'ops', to: 'cprod', dashed: true },
        { from: 'sm', to: 'eso' },
        { from: 'eso', to: 'cprod' }
      ]
    },

    scenarios: [
      {
        id: 'deploy', title: 'A new version reaches the dev environment', tone: 'info',
        steps: [
          { text: 'A developer merges a fix into the <b>app repo</b>. The CI pipeline builds, tests, scans and signs the image <code>api:1.8.0</code> and pushes it to the registry (the store for images). The pipeline stops there. It has no access to any cluster.', flow: ['dev>app', 'app>ci', 'ci>reg'], badges: { reg: 'api:1.8.0' } },
          { text: 'The <b>image updater</b> sees a new tag that matches the rule for dev (any version <code>1.x</code>) and <b>commits</b> it to the folder <code>overlays/dev</code>. It does not deploy anything itself. Git is still the only input to the cluster, which is what you want.', status: 'correct', flow: ['reg>upd', 'upd>cfg'], badges: { cfg: 'dev: 1.8.0' } },
          { text: 'Within one sync interval the controller pulls the repo, builds the manifests and compares them with the cluster. The image differs, so the status becomes <b>OutOfSync</b>. Here that is not an error: it only means "Git is ahead of the cluster".', flow: ['argo>cfg'], warn: ['cdev'], badges: { argo: ['OutOfSync', 'warn'] } },
          { text: 'Automatic sync applies the change. The rollout finishes and the health checks pass: <b>Synced · Healthy</b>. The commit hash (SHA) that is now running is recorded on the Application object, so you can always tell which commit a cluster runs.', status: 'correct', flow: ['argo>cdev'], ok: ['cdev'], badges: { cdev: ['Synced', 'ok'] }, tone: 'ok' },
          { text: '<b>This is the right flow for a dev environment:</b> fast, with no human step, and still recorded in Git. <b>Choose automatic image updates</b> for dev and test. <b>Do not choose them for production</b> unless strong automatic checks replace the human review.', status: 'choose', nodes: ['upd', 'cdev'], ok: ['cdev'], badges: { upd: ['auto for dev', 'info'] } }
        ]
      },
      {
        id: 'promote', title: 'Moving a version to production with a pull request', tone: 'ok',
        steps: [
          { text: 'Version 1.8.0 has run in dev and staging without trouble. A pull request changes one line in <code>overlays/prod/kustomization.yaml</code>: <code>newTag: 1.8.0</code> (or the digest). The one-line diff <b>is</b> the change request. A reviewer can read all of it.', status: 'correct', flow: ['dev>cfg'], badges: { cfg: 'PR #412' } },
          { text: 'Automatic checks run on the pull request: the files are valid, the policy rules pass (no <code>:latest</code> tag, resource limits set), and a preview shows the exact objects that will change. CODEOWNERS requires approval from the payments lead and from the site reliability engineering (SRE) team.', status: 'correct', nodes: ['cfg'], badges: { cfg: ['2 approvals ✓', 'ok'] } },
          { text: 'It is merged. The controller for prod pulls, sees the new tag and syncs. <b>Sync waves</b> set the order: the database (DB) migration Job runs first (wave -1, a PreSync hook), then the Deployment (wave 0).', flow: ['argo>cfg', 'argo>cprod'], badges: { argo: 'wave -1 → 0' } },
          { text: 'Done. The audit question "who changed prod on Tuesday, and why?" is answered by <code>git log overlays/prod</code>: author, approvers and the linked ticket.', status: 'correct', nodes: ['cprod'], ok: ['cprod'], badges: { cprod: ['1.8.0 · Synced', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose a reviewed pull request for every production change</b> when you need to know who approved what: finance, health, any audited business. It costs review time, usually hours. <b>Skip the human approval</b> only when signed images and automatic test results in staging do the same job.', status: 'choose', nodes: ['cfg', 'cprod'], ok: ['cfg'], badges: { cfg: ['PR = change record', 'info'] } }
        ]
      },
      {
        id: 'drift', title: 'A change made by hand is undone (self-heal)', tone: 'err',
        steps: [
          { text: 'During an incident the on-call engineer runs <code>kubectl scale deploy/api --replicas=8</code> and <code>kubectl set env LOG_LEVEL=debug</code> on prod. Git still says 3 replicas and normal logging. The cluster and Git now disagree: this is <b>drift</b>.', status: 'problem', flow: ['ops>cprod'], err: ['cprod'], badges: { cprod: ['drift', 'err'] }, tone: 'err' },
          { text: 'At its next comparison the controller finds that live and desired state differ in two fields: <b>OutOfSync</b>. An alert names the object, the field and the time. Finding drift is already a gain: with a CI push nobody would know.', status: 'correct', flow: ['argo>cprod'], warn: ['argo'], badges: { argo: ['OutOfSync', 'warn'] }, tone: 'warn' },
          { text: 'With <b>selfHeal: true</b> the controller applies Git again within seconds: replicas back to 3, debug logging gone. The cluster is correct again. But the emergency fix has just disappeared, which surprises the engineer who made it.', status: 'tradeoff', flow: ['argo>cprod'], ok: ['cprod'], badges: { cprod: ['healed', 'ok'] } },
          { text: '<b>The right way to make an emergency change: commit it.</b> Or pause automatic sync for that one app, following a documented break-glass step, and commit afterwards. One special case: when a Horizontal Pod Autoscaler (HPA) sets the replica count, exclude that field with <code>ignoreDifferences</code>, or self-heal and the autoscaler undo each other forever.', status: 'fix', flow: ['dev>cfg', 'argo>cprod'], ok: ['cfg'], tone: 'ok' },
          { text: '<b>Choose self-heal on</b> as the default for every environment: Git stays true. <b>Turn it off</b> only for a short time, during a migration or an incident, and with an alert on apps that stay OutOfSync. With self-heal off, drift is only reported and stays until somebody acts.', status: 'choose', nodes: ['argo', 'cprod'], ok: ['argo'], badges: { argo: ['self-heal on', 'info'] } }
        ]
      },
      {
        id: 'rollback', title: 'A bad release is undone with git revert', tone: 'warn',
        steps: [
          { text: 'Prod runs <code>1.8.0</code> and the share of failed requests climbs to 3%. The release has to go.', status: 'problem', nodes: ['cprod'], err: ['cprod'], badges: { cprod: ['5xx 3%', 'err'] }, tone: 'err' },
          { text: 'Someone runs <code>git revert</code> on the promotion commit and the pull request is approved quickly. Git now says <code>1.7.4</code>. The history shows both the bad change and the undo, so nothing is hidden.', status: 'fix', flow: ['dev>cfg'], badges: { cfg: 'revert a1f3' } },
          { text: 'The controller pulls and syncs the old tag. No CI run and no rebuild are needed, because the old image is still in the registry. The rollback is as fast as a normal sync.', status: 'correct', flow: ['argo>cfg', 'argo>cprod'], ok: ['cprod'], badges: { cprod: ['1.7.4', 'ok'] }, tone: 'ok' },
          { text: 'The limit: rolling back code does not roll back <b>data</b>. If the database migration from wave -1 removed or renamed a column, the old version 1.7.4 can no longer read the database, and the revert fails too. Migrations must work with both the old and the new version (the expand-then-contract pattern).', status: 'tradeoff', nodes: ['cprod'], badges: { cprod: ['schema?', 'warn'] }, tone: 'warn' },
          { text: '<b>Choose git revert</b> to roll back code and configuration: it is fast, reviewed and recorded. <b>It is the wrong tool</b> for undoing a data change. For that you need migrations that stay compatible, or a restore from backup.', status: 'choose', nodes: ['cfg', 'cprod'], ok: ['cfg'], badges: { cfg: ['revert = rollback', 'info'] } }
        ]
      },
      {
        id: 'fleet', title: 'Many clusters: 60 at once', tone: 'warn',
        steps: [
          { text: 'The platform team runs 60 clusters. An <b>ApplicationSet</b>, a template with a cluster generator, creates one Application for every cluster labelled <code>env=prod</code>. Adding a cluster means adding a label, not copying files.', status: 'correct', flow: ['argo>cdev', 'argo>cprod'], badges: { argo: '60 × 40 apps' } },
          { text: '60 clusters × 40 apps = 2,400 Applications, each compared every 3 minutes. The controller and the component that builds the manifests (the repo server) run hot, and the Git hosting service starts to limit how often it may be polled.', status: 'problem', nodes: ['argo', 'cfg'], warn: ['argo', 'cfg'], badges: { argo: ['CPU · queue', 'warn'] }, tone: 'warn' },
          { text: 'The fixes: split the controller into several instances that share the apps (sharding). Let Git notify the controller of a change (a <b>webhook</b>) instead of polling often. Cache the built manifests. Split one huge repository so that one commit does not force everything to be rebuilt.', status: 'fix', nodes: ['argo'], ok: ['argo'], badges: { argo: ['sharded', 'ok'] } },
          { text: 'Send changes that affect every cluster out in stages: a few test clusters first (ring 0), then the rest, with one pull request per stage. Otherwise one bad change to the shared base reaches all 60 clusters within one sync interval.', status: 'fix', flow: ['argo>cdev'], badges: { cdev: 'ring 0' }, tone: 'ok' },
          { text: '<b>With many clusters, always</b> generate Applications from a template and roll out in stages. The speed that makes GitOps useful also spreads a mistake fast, so the stages are your safety net. With one or two clusters you need none of this.', status: 'choose', nodes: ['argo', 'cdev', 'cprod'], badges: { argo: ['stages, not all at once', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask three questions: <b>how many clusters and environments do you have, must every production change be traceable to an approver, and who should hold the keys to production?</b>', status: 'choose', nodes: ['cfg', 'argo'], badges: { cfg: ['start from the need', 'info'] } },
          { text: '<b>One small cluster, or a target that is not Kubernetes:</b> a push from CI is fine. It is simple, and you accept that CI holds the credentials and that nobody watches for drift.', status: 'tradeoff', nodes: ['ci', 'cprod'], warn: ['ci'], badges: { ci: ['holds the keys', 'warn'] } },
          { text: '<b>Several clusters or environments, or audit requirements:</b> choose GitOps pull with automatic sync and <b>self-heal on</b>. A cautious start is manual sync for prod. Switch it to automatic once alerts and a break-glass procedure exist.', status: 'correct', flow: ['argo>cfg', 'argo>cprod'], ok: ['argo', 'cprod'], badges: { cprod: ['in sync', 'ok'] }, tone: 'ok' },
          { text: '<b>Layout and promotion:</b> one branch, one directory per environment with overlays. Let the image updater commit new versions to dev automatically. Move to prod with a reviewed pull request.', status: 'correct', flow: ['reg>upd', 'upd>cfg', 'dev>cfg'], ok: ['cfg'], badges: { upd: ['auto: dev only', 'ok'], cfg: ['PR for prod', 'ok'] }, tone: 'ok' },
          { text: '<b>Secrets:</b> if you have a secrets manager, keep only a reference in Git and let the External Secrets Operator fetch the value. If you have none, store the secret encrypted in Git (Sealed Secrets or SOPS).', status: 'correct', flow: ['sm>eso', 'eso>cprod'], ok: ['eso', 'sm'], badges: { eso: ['reference only', 'ok'] }, tone: 'ok' },
          { text: '<b>Never:</b> a readable or base64 secret in Git; one branch per environment; the <code>:latest</code> tag in prod; or a hand edit in prod that is never committed.', status: 'wrong', nodes: ['cfg', 'ops'], err: ['ops'], badges: { cfg: ['no plain secrets', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are setting up deployment for about 10 teams, 3 environments (dev, staging, prod) and a few clusters. Each row is a real choice teams make when they adopt GitOps. Pick one option per row, then read the diagram, the meters and the verdict below it. A long green bar is good and a short red bar is bad. The scores are <em>illustrative</em>, not measurements.',
      meterHelp: {
        'Auditability': 'Can you tell who changed production, who approved it and why? A longer bar is better.',
        'Security': 'How well the keys to the cluster and the application secrets are protected. A longer bar is better.',
        'Speed to prod': 'How quickly a finished change reaches production. A longer bar means faster.',
        'Drift exposure': 'How well the setup finds and removes differences between the cluster and Git. A longer bar means less drift is left.',
        'Complexity': 'How many moving parts the team must run and understand. A longer bar means simpler.'
      },
      controls: [
        { id: 'model', label: 'How changes reach the cluster', hint: 'The main choice: does a pipeline push changes in, or does an agent in the cluster pull them from Git?', type: 'seg', value: 'heal', options: [
          { v: 'push', l: 'CI push (kubectl/helm)', hint: 'The build pipeline runs kubectl or helm against the cluster. Simple and fast. The pipeline holds administrator keys, and nothing notices hand edits.' }, { v: 'manual', l: 'GitOps pull, manual sync', hint: 'An agent in the cluster compares Git with the cluster and shows the difference, but a person must press Sync. Safe and visible; production tends to fall behind.' }, { v: 'heal', l: 'GitOps auto-sync + self-heal', hint: 'The agent applies every merged change and undoes hand edits by itself. Git is always true. A bad merge is applied just as quickly, so review matters.' }] },
        { id: 'layout', label: 'How the config repository is organised', hint: 'Where the files for dev, staging and prod live. This decides how readable a promotion is.', type: 'seg', value: 'dirs', options: [
          { v: 'branches', l: 'Branch per env', hint: 'A Git branch for each environment. Looks natural, but the branches grow apart through selective copying of commits, and a promotion becomes a merge nobody can read.' }, { v: 'dirs', l: 'Dirs + Kustomize overlays', hint: 'One branch, one folder per environment, each a small layer over a shared base. A promotion is a one-line diff. The usual recommendation.' }, { v: 'helm', l: 'Helm chart + values per env', hint: 'One template (chart) and one values file per environment. Good for packaged third-party software. One changed value can alter many objects, so review the built result.' }, { v: 'mono', l: 'One YAML monorepo, no owners', hint: 'Everything in one repository with no rule about who approves what. Easy to start. Any team can change any cluster.' }] },
        { id: 'secrets', label: 'Where passwords and keys are kept', hint: 'Kubernetes Secrets hold passwords and keys. Git is readable by many people and never forgets, so they need special handling.', type: 'seg', value: 'eso', options: [
          { v: 'plain', l: 'Base64 Secret in Git', hint: 'The normal Secret file, committed as it is. Base64 is an encoding, not encryption: everyone who can read the repository has the password. Never do this.' }, { v: 'sealed', l: 'Sealed Secrets', hint: 'The secret is encrypted with a public key of the cluster, and only a controller in that cluster can decrypt it. Safe to commit. Lose the cluster key without a backup and every secret is lost.' }, { v: 'sops', l: 'SOPS (KMS / age)', hint: 'SOPS (Secrets OPerationS) encrypts the values in a file, using a cloud key management service (KMS) or the age tool. Safe to commit. Changing a secret means encrypting the file again.' }, { v: 'eso', l: 'External Secrets Operator', hint: 'Git holds only a reference. The operator fetches the real value from a secrets manager such as Vault. Easy rotation; the cluster now depends on that manager being reachable.' }] },
        { id: 'promo', label: 'How a new version moves between environments', hint: 'Promotion means moving a tested version from dev to staging to prod.', type: 'seg', value: 'pr', options: [
          { v: 'pr', l: 'Manual PR per env', hint: 'A person opens a pull request for each environment. Every step is reviewed. Slower, also for dev.' }, { v: 'auto', l: 'Image updater (dev) + PR (prod)', hint: 'A bot commits each new image version to dev automatically, and prod still needs a reviewed pull request. Fast where mistakes are cheap, careful where they are expensive.' }, { v: 'autoall', l: 'Image updater everywhere', hint: 'The bot also commits to prod. Fastest. No person reviews production changes, so the audit trail is weak unless automatic checks replace the review.' }] }
      ],
      evaluate(s) {
        const c = (x) => Math.max(0.03, Math.min(0.97, x));
        const M = s.model, L = s.layout, S = s.secrets, P = s.promo;
        const push = M === 'push';
        let audit = { push: 0.45, manual: 0.75, heal: 0.9 }[M] + { branches: -0.1, dirs: 0.05, helm: 0.03, mono: -0.2 }[L] + (P === 'autoall' ? -0.1 : 0);
        let sec = { push: 0.3, manual: 0.75, heal: 0.8 }[M] + { plain: -0.55, sealed: 0.05, sops: 0.05, eso: 0.12 }[S] + (L === 'mono' ? -0.15 : 0);
        let speed = { push: 0.8, manual: 0.45, heal: 0.75 }[M] + { pr: -0.1, auto: 0.1, autoall: 0.2 }[P] + (L === 'branches' ? -0.1 : 0);
        let drift = { push: 0.15, manual: 0.45, heal: 0.92 }[M] + (L === 'branches' ? -0.25 : 0);
        let cx = { push: 0.75, manual: 0.6, heal: 0.55 }[M] + { branches: 0.05, dirs: 0, helm: -0.08, mono: -0.15 }[L] + { plain: 0.05, sealed: -0.05, sops: -0.08, eso: -0.12 }[S] + (P === 'pr' ? 0 : -0.06);
        const lead = { push: '≈ 1 h', manual: '≈ 1–2 days (waits for a human sync)', heal: '≈ hours (review-bound)' }[M];
        const metrics = [
          { k: 'Auditability', v: audit >= 0.8 ? 'every change = reviewed commit' : audit >= 0.55 ? 'commit trail, gaps' : 'pipeline logs only', s: c(audit) },
          { k: 'Security', v: push ? 'cluster creds live in CI' : S === 'plain' ? 'secrets readable in Git' : 'no creds in CI, no secrets in Git', s: c(sec) },
          { k: 'Speed to prod', v: lead, s: c(speed) },
          { k: 'Drift exposure', v: M === 'heal' ? (L === 'branches' ? 'clusters fixed, branches drift' : 'healed in one interval') : M === 'manual' ? 'detected, not fixed' : 'invisible until next deploy', s: c(drift) },
          { k: 'Complexity', v: cx >= 0.6 ? 'low' : cx >= 0.4 ? 'moderate: controllers + CRDs' : 'high: many moving parts', s: c(cx) }
        ];
        const notes = [];
        if (push) notes.push('Push deploys need <b>cluster credentials in CI</b>, and nothing watches the cluster between deploys. A compromised build plugin can change prod.');
        if (M === 'manual') notes.push('Pull with manual sync keeps creds out of CI and shows drift as <b>OutOfSync</b>, but someone must click Sync. Common for prod at first; it tends to make prod lag.');
        if (M === 'heal') notes.push('<b>selfHeal</b> reverts hand edits; <b>prune</b> deletes objects removed from Git. Exclude controller-owned fields (HPA replicas) with <code>ignoreDifferences</code>.');
        if (L === 'branches') notes.push('Env branches drift through cherry-picks and merge conflicts; promotion becomes a merge nobody can read. Prefer <b>directories + overlays on one branch</b>.');
        if (L === 'mono') notes.push('Without CODEOWNERS any team can change any cluster, and one commit re-renders everything. Split by team or add path ownership.');
        if (L === 'helm') notes.push('Helm values per env work well for third-party charts; review the <b>rendered</b> diff in CI, since a values change can alter many objects.');
        if (S === 'plain') notes.push('Base64 is encoding, not encryption. Anyone with repo read access (and its full history) has the secret. Rotate it now.');
        if (S === 'sealed') notes.push('Sealed Secrets: encrypted with the cluster\'s public key; only that controller can decrypt. Back up the sealing key, or a cluster rebuild loses every secret.');
        if (S === 'sops') notes.push('SOPS encrypts values with KMS/age; Flux decrypts natively, Argo CD needs a plugin. Rotation means re-encrypting files.');
        if (S === 'eso') notes.push('ESO keeps only a <b>reference</b> in Git; values and rotation stay in the secrets manager. Adds a dependency on that manager being reachable.');
        if (P === 'autoall') notes.push('Auto-updating prod removes the human review that makes GitOps auditable, unless prod is gated by a policy (signed images, passing staging analysis).');
        let verdict;
        if (S === 'plain') verdict = '❌ <b>Bad for every system: readable secrets in Git.</b> Base64 can be decoded by anyone who can read the repository or its history. Nothing else matters until this is fixed. <b>To fix it:</b> choose Sealed Secrets, SOPS or External Secrets Operator, and replace the leaked secrets with new ones.';
        else if (push && P !== 'pr') verdict = '⚠ <b>Fast, but this is not GitOps.</b> The CI system holds the keys to the cluster and nothing notices hand edits. Acceptable for one small cluster. <b>To fix it:</b> set "How changes reach the cluster" to a GitOps pull option.';
        else if (push) verdict = '⚠ <b>Weak for audited or multi-cluster systems.</b> A CI push with pull request review is traceable only at the moment of deploy. Hand edits and leaked CI credentials stay invisible. <b>To fix it:</b> move the deploy into an agent in the cluster (a GitOps pull option).';
        else if (L === 'branches' || L === 'mono') verdict = '👍 <b>Right model, risky layout.</b> ' + (L === 'branches' ? 'Environment branches grow apart, and promotions become unreadable merges.' : 'Without owners, any team can change any cluster.') + ' <b>To fix it:</b> choose "Dirs + Kustomize overlays", with CODEOWNERS for each folder.';
        else if (M === 'heal' && P === 'auto') verdict = '✅ <b>Good: the usual target for teams with several environments.</b> The agent pulls, undoes hand edits and removes deleted objects; overlays on one branch; secrets kept out of Git or encrypted; automatic updates to dev and a reviewed pull request to prod. This is the answer to give in an interview.';
        else if (M === 'manual') verdict = '👍 <b>A safe start, good for a first rollout to prod.</b> Drift is shown but a person must press Sync, so prod can fall behind. <b>Next step:</b> turn on auto-sync + self-heal for dev and staging first, then for prod once alerts and a break-glass procedure exist.';
        else verdict = '👍 <b>Good, solid GitOps.</b> Look at the shortest meter to see what this combination gives up' + (P === 'autoall' ? ': automatic updates to prod remove the human review, so use "Image updater (dev) + PR (prod)" if you need an audit trail.' : P === 'pr' ? ': manual pull requests for dev slow the team down, so consider "Image updater (dev) + PR (prod)".' : '.');
        const flow = push ? ['dev>app', 'app>ci', 'ci>reg', 'ci>cprod'] : ['dev>app', 'app>ci', 'ci>reg'].concat(P === 'pr' ? ['dev>cfg'] : ['reg>upd', 'upd>cfg']).concat(['argo>cfg', 'argo>cdev', 'argo>cprod']);
        if (S === 'eso') flow.push('sm>eso', 'eso>cprod');
        const hide = [];
        if (P === 'pr' || push) hide.push('upd');
        if (S !== 'eso') hide.push('eso', 'sm');
        if (push) hide.push('argo');
        const badges = {};
        badges.ci = push ? ['holds kubeconfig', 'err'] : ['no cluster creds', 'ok'];
        badges.cprod = M === 'heal' ? ['self-heal', 'ok'] : ['drift persists', 'warn'];
        if (S === 'plain') badges.cfg = ['secret in Git', 'err'];
        else badges.cfg = [{ branches: 'dev/stg/prod branches', dirs: 'overlays/env', helm: 'values-env.yaml', mono: 'no owners' }[L], L === 'branches' || L === 'mono' ? 'warn' : 'info'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), flow, hide, badges,
          labels: { ci: push ? { label: 'CI pipeline', sub: 'build + kubectl apply' } : { label: 'CI pipeline', sub: 'build · test · sign' }, argo: { label: 'Argo CD / Flux', sub: M === 'manual' ? 'manual sync' : 'auto-sync · selfHeal' } },
          err: S === 'plain' ? ['cfg'] : push ? ['ci'] : [],
          warn: M !== 'heal' ? ['cprod'] : [],
          ok: M === 'heal' && S !== 'plain' ? ['argo'] : []
        };
      }
    },

    widget: {
      title: 'Reconciler loop: drift, self-heal, promote, revert',
      caption: 'Three environments (dev, staging, prod), each with five settings. The <b>Git</b> column is the desired state, the <b>Live</b> column is what the cluster runs, and ≠ marks a difference. The bar at the bottom fills until the next sync. Try this order. (1) Click <b>prod</b>, press <b>Edit by hand</b>, and wait for the bar: with self-heal on, the edit is undone. That is the right result. (2) Turn <b>self-heal off</b> and edit again: the difference stays. That is the problem GitOps exists to solve. (3) Press <b>New version to dev</b>, then open a pull request to staging, merge it, and do the same for prod: this is a promotion. (4) Select an environment and press <b>git revert</b> to roll back. The log says after each action whether the result is right or a problem.'
    },

    realWorld: {
      intro: 'GitOps went from a vendor blog post to a CNCF standard and two graduated projects in five years. Its originating company did not survive; the idea and the tools did.',
      timeline: [
        { when: '2017', who: 'Weaveworks', title: '"Operations by pull request"', text: 'Weaveworks CEO <b>Alexis Richardson</b> coined "GitOps" and, with Ilya Dmitrichenko, wrote a series of posts: Git as the source of truth for desired state, every production change via pull request, and alerts on divergence. RedMonk\'s James Governor wrote it up in 2017.', src: 0 },
        { when: '2018', who: 'Intuit', title: 'Argo CD is born', text: 'After acquiring Applatix (the Argo Workflows team) in early 2018, Intuit built and open-sourced <b>Argo CD</b>, motivated by the lack of an open tool to manage many clusters from one control plane.', src: 2 },
        { when: '2019–2020', who: 'CNCF', title: 'Flux and Argo enter the CNCF incubator', text: 'Flux entered the CNCF incubator in 2019 and Argo in 2020 (Intuit donated it); both built large communities on the way to graduation.', src: 4 },
        { when: 'Oct 2021', who: 'OpenGitOps (CNCF App Delivery TAG)', title: 'Principles v1.0.0', text: 'The GitOps Working Group published four principles: desired state is <b>declarative</b>, <b>versioned and immutable</b>, <b>pulled automatically</b>, and <b>continuously reconciled</b>. Note what is <i>not</i> required: Git itself or Kubernetes.', src: 1 },
        { when: 'Nov 30, 2022', who: 'CNCF', title: 'Flux graduates', text: 'CNCF announced Flux\'s graduation, describing it as a pioneering GitOps project.', src: 3 },
        { when: 'Dec 6, 2022', who: 'CNCF', title: 'Argo graduates', text: 'A week later Argo graduated, covering Argo CD, Workflows, Rollouts and Events. Two GitOps engines reached the CNCF\'s top maturity level in the same month.', src: 4 },
        { when: 'Argo CD docs', who: 'Argo project', title: 'Automated sync, self-heal, prune', text: 'Automated sync applies new commits; it does <b>not</b> delete resources unless <code>prune</code> is set, and only reverts manual cluster changes when <code>selfHeal</code> is set. Hooks and sync waves order resources within a sync.', src: 5 },
        { when: 'Feb 5, 2024', who: 'Weaveworks', title: 'Weaveworks shuts down', text: 'Richardson announced on LinkedIn that Weaveworks was closing after a promising M&A process "fell through at the 11th hour". Flux, as a CNCF project, continued with other maintainers and vendors.', src: 7 }
      ],
      lessons: [
        'GitOps is a <b>control loop</b>: decide explicitly what the loop may fix (self-heal) and delete (prune).',
        'Pull beats push for <b>security</b>: the cluster reaches out; CI holds no keys.',
        'Use <b>directories and overlays</b>, not branches, for environments; promotion is a small diff.',
        'Keep <b>secrets out of Git</b> by reference (ESO) or strong encryption (SOPS, Sealed Secrets).',
        'Standards outlive vendors: OpenGitOps and CNCF governance kept Flux alive after Weaveworks.'
      ],
      sources: [
        { title: 'Oh hai GitOps: what is GitOps?', url: 'https://redmonk.com/jgovernor/oh-hai-gitops-what-is-gitops/', pub: 'James Governor, RedMonk, 2017' },
        { title: 'OpenGitOps', url: 'https://opengitops.dev/', pub: 'CNCF GitOps Working Group (principles v1.0.0)' },
        { title: 'Why We Created the Argo Project', url: 'https://akuity.io/blog/why-we-created-the-argo-project', pub: 'Akuity (Argo co-creators)' },
        { title: 'Flux graduates from CNCF incubator', url: 'https://www.cncf.io/announcements/2022/11/30/flux-graduates-from-cncf-incubator/', pub: 'CNCF, Nov 30 2022' },
        { title: 'Argo and Flux: grown-up GitOps for the cloud native generation', url: 'https://www.cncf.io/blog/2022/12/27/argo-and-flux-grown-up-gitops-for-cloud-native-generation/', pub: 'CNCF blog, Dec 2022' },
        { title: 'Automated Sync Policy', url: 'https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/', pub: 'Argo CD documentation' },
        { title: 'Resource Hooks', url: 'https://argo-cd.readthedocs.io/en/stable/user-guide/resource_hooks/', pub: 'Argo CD documentation' },
        { title: 'End of an era: Weaveworks closes shop', url: 'https://thenewstack.io/end-of-an-era-weaveworks-closes-shop-amid-cloud-native-turbulence/', pub: 'The New Stack, Feb 2024' },
        { title: 'Weaveworks shuts its doors', url: 'https://techcrunch.com/2024/02/05/cloud-native-container-management-platform-weaveworks-shuts-its-doors', pub: 'TechCrunch, Feb 5 2024' },
        { title: 'Intuit case study', url: 'https://www.cncf.io/case-studies/intuit/', pub: 'CNCF' },
        { title: 'Argo graduates from CNCF incubator', url: 'https://www.cncf.io/news/2022/12/06/itops-times-argo-graduates-from-cncf-incubator-following-massive-community-growth/', pub: 'CNCF news (ITOps Times), Dec 6 2022' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Deploy model', '<b>CI push</b>: simple, one pipeline', '<b>GitOps pull</b>: no cluster credentials in the continuous integration (CI) system, and hand edits are found', 'Push for a single small cluster or a target that is not Kubernetes. Pull once you have several clusters or must prove who changed what.'],
        ['Tool', '<b>Argo CD</b>: web interface, ApplicationSets, role-based access control (RBAC), many clusters managed from one central install', '<b>Flux</b>: a set of small controllers in each cluster, built-in SOPS decryption, image automation', 'Argo CD for a central platform team that wants a web interface. Flux for light per-cluster agents and a Git-only way of working.'],
        ['Repo split', '<b>Config in the app repo</b>: one pull request (PR) for code + config', '<b>Separate config repo</b>: a clean audit trail, and a config commit does not start the app build again', 'A separate repo once several teams or clusters share it, or when each image update would trigger the app pipeline again.'],
        ['Environments', '<b>Branch per environment</b>', '<b>Directory per environment + overlays</b> on the main branch', 'Almost always directories. Branches only for short-lived experiments.'],
        ['Self-heal', '<b>On</b>: hand edits are undone', '<b>Off</b>: differences are only reported', 'On by default, with a documented emergency procedure (pause automatic sync). Off only during a migration.'],
        ['Secrets', '<b>Encrypted in Git</b> (SOPS, Sealed Secrets)', '<b>Reference in Git</b> (External Secrets Operator)', 'Encrypt when you have no secrets manager. Use a reference when you have one and secrets must be replaced regularly.']
      ]
    },
    failures: [
      { f: 'Environment branches grow apart', detect: '<code>git diff prod..staging</code> shows differences that have nothing to do with the release; promotions need commits copied one by one (cherry-picks)', fix: 'One branch, one directory per environment with overlays. A promotion pull request changes only the tag or the values.' },
      { f: 'Hand edits with kubectl while self-heal is off', detect: 'Apps stay OutOfSync for days; the age of drift events keeps growing', fix: 'Turn on selfHeal. Alert when an app is OutOfSync for more than 15 minutes. Emergency procedure: pause, fix, commit, resume.' },
      { f: 'Self-heal fights another controller', detect: 'The replica count jumps back and forth; a sync every few seconds; events from the Horizontal Pod Autoscaler (HPA)', fix: 'Use <code>ignoreDifferences</code> for fields that an HPA, an operator or a mutating webhook sets. Leave replicas out of Git when an HPA owns them.' },
      { f: 'One huge YAML repository without owners', detect: 'Many teams commit to the same paths; reconciling is slow; one bad change to the shared base breaks every cluster', fix: 'CODEOWNERS per path, separate repositories per team or domain, and staged rollout (rings) for changes that affect all clusters.' },
      { f: 'Secrets leaked into Git history', detect: 'Secret scanning on push finds them; base64 Secret manifests are in the repository', fix: 'Replace the secret at once (rotate it), remove it from the history, and enforce External Secrets Operator or SOPS by policy (reject <code>kind: Secret</code> in pull requests).' },
      { f: 'Prune deletes something important', detect: 'An object is missing after a refactoring moved or renamed files', fix: 'Review the built diff in pull requests. Put the <code>Prune=false</code> annotation on objects that hold data (persistent volume claims, namespaces). Use deletion protection.' },
      { f: 'Movable tags make deploys unrepeatable', detect: '<code>:latest</code> or other movable tags in overlays; the same commit runs different images', fix: 'Use version tags that are never reused, or digests. A policy check in CI rejects movable tags.' }
    ],

    interview: [
      { q: 'What is GitOps, precisely?', a: '<p>The term came from Weaveworks (Alexis Richardson, 2017): "operations by pull request". The vendor-neutral definition is <b>OpenGitOps v1.0.0</b>, published in 2021 under the Cloud Native Computing Foundation (CNCF). The desired state is <b>declarative</b> (it describes the result, not the steps), <b>versioned and immutable</b>, <b>pulled automatically</b> by agents, and <b>continuously reconciled</b> (compared with the cluster and corrected, again and again).</p><p>A common misreading: "storing YAML in Git and running kubectl from the continuous integration (CI) pipeline" is <b>not</b> GitOps. It has no pull and no continuous reconciliation, so drift (hand changes in the cluster) goes unnoticed.</p>', fu: 'Does GitOps require Git or Kubernetes?', lvl: 'core' },
      { q: 'Push vs pull deployment: what changes for security?', a: '<p><b>Push</b>: the continuous integration (CI) system has credentials for every cluster. Everything an attacker could break into there (plugins, build runners, stored secrets) becomes a way into production. <b>Pull</b>: an agent inside the cluster fetches from Git and from the image registry with read-only credentials. CI only needs to push images and open pull requests (PRs).</p><p>The cluster API does not need to be reachable from CI at all: the agent makes outgoing connections. To change production, attackers must get a change merged, past review and branch protection.</p>', lvl: 'core' },
      { q: 'Explain the reconciliation loop. What do self-heal and prune do?', a: '<p>Every interval (about 3 minutes by default in Argo CD, and also when a Git webhook reports a change), the controller builds the manifests for one Git revision, compares them with the live objects in the cluster and, if automated sync is on, applies the difference.</p><ul><li><b>selfHeal</b>: also apply again when the <i>live</i> state changed (a hand edit), not only when Git changed.</li><li><b>prune</b>: delete live objects whose manifests were removed from Git. Off by default in Argo CD, as a safety measure.</li></ul>', fu: 'Why might self-heal fight a Horizontal Pod Autoscaler (HPA), the controller that changes the number of copies by load?', lvl: 'core' },
      { q: 'How would you lay out repos for 20 teams and 3 environments?', a: '<p>App repositories hold the code. A <b>config repository</b> (or one per business domain) holds what gets deployed. Inside it: <code>apps/&lt;app&gt;/base</code> plus <code>overlays/dev|staging|prod</code> with Kustomize (or a Helm chart plus <code>values-&lt;env&gt;.yaml</code>). One branch, a <b>CODEOWNERS rule per path</b> (who must approve changes there), and an ApplicationSet that generates the Argo CD Applications from the folder structure.</p><p>Avoid one branch per environment: the branches grow apart as commits are copied one by one (cherry-picks), and a promotion stops being a diff anyone can read.</p>', lvl: 'core' },
      { q: 'How does promotion from dev to prod work in GitOps?', a: '<p>A promotion is a <b>pull request (PR)</b> that changes one overlay: the image tag or digest (and maybe some configuration) in <code>overlays/prod</code>. The continuous integration (CI) checks on the PR validate the file format and the policy rules and show the built diff. The required approvers merge it, and the agent for prod syncs.</p><p>Lower environments often use an <b>image updater</b> (Flux image automation or Argo CD Image Updater) that commits new tags automatically. Production keeps a human review or an automatic policy check.</p>', lvl: 'core' },
      { q: 'How do you handle secrets if everything is in Git?', a: '<ul><li><b>Sealed Secrets</b>: encrypt with the public key of a controller in the cluster. Only that cluster can decrypt. Back up its key.</li><li><b>SOPS</b> (Secrets OPerationS): encrypt the values with a cloud key management service (KMS), with Pretty Good Privacy (PGP) or with the age tool. Flux decrypts it without a plugin.</li><li><b>External Secrets Operator</b>: Git holds only an <code>ExternalSecret</code> reference. The operator fetches the value from Vault, Amazon Web Services (AWS) Secrets Manager and similar. Best when secrets are replaced (rotated) often.</li></ul><p>Never commit base64 Secrets: base64 is an encoding anyone can reverse, not encryption.</p>', lvl: 'core' },
      { q: 'How do you roll back?', a: '<p>Run <code>git revert</code> on the promotion commit and merge it. The agent syncs the previous state, and the rollback is recorded like any other change. Argo CD also has a rollback button in its web interface, but with automatic sync on, Git would overwrite it at the next sync. So revert in Git.</p><p>Data does not roll back. For this to be safe, database migrations must work with both the old and the new version (the expand-then-contract pattern).</p>', lvl: 'core' },
      { q: 'Argo CD vs Flux: how would you choose?', a: '<p>Both are graduated projects of the Cloud Native Computing Foundation (CNCF): Flux in November 2022, Argo in December 2022. Both implement the same principles.</p><p><b>Argo CD</b>: a rich web interface, single sign-on (SSO) and role-based access control (RBAC), one central hub that manages many clusters, ApplicationSets, sync waves and hooks. <b>Flux</b>: a set of small controllers (source, kustomize, helm, notification, image automation), usually run in each cluster, with built-in SOPS decryption. Choose by operating model (one central hub, or an agent in each cluster) and by how much the team wants a web interface.</p>', lvl: 'deep' },
      { q: 'How do you manage 50+ clusters?', a: '<p>An <b>ApplicationSet</b> with a cluster generator (by label) or a Git directory generator creates one Application per cluster. Group the clusters into <b>rings</b> (canary, early, broad) and roll out changes that affect every cluster ring by ring.</p><p>Scale the controller: split the apps over several controller instances (sharding), let Git send webhooks instead of polling often, and split repositories so one commit does not force everything to be rebuilt. Or run Flux in each cluster to avoid a single central hub.</p>', lvl: 'deep' },
      { q: 'What are sync waves and hooks for?', a: '<p><b>Sync waves</b> (the annotation <code>argocd.argoproj.io/sync-wave</code>) set the order of resources inside one sync. Lower waves are applied and must become healthy first: for example custom resource definitions (CRDs) and namespaces before the workloads. <b>Hooks</b> (PreSync, Sync, PostSync, SyncFail) run Jobs at given phases: a database (DB) migration before, a quick smoke test after.</p><p>Keep them few. A lot of ordering logic is a sign that the system is not declarative enough.</p>', lvl: 'deep' },
      { q: 'An engineer says self-heal reverted their incident fix. How do you respond?', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: during an outage, on-call scaled a deployment by hand; self-heal reverted it within 5 seconds and the outage lasted 20 minutes longer. <b>Task</b>: keep the guarantees without slowing down incident response. <b>Action</b>: wrote a break-glass runbook (an emergency procedure: pause automatic sync for one app with one logged command), a one-click "commit this fix" pull request (PR) template, and an alert when automatic sync stays paused for more than 2 hours. Excluded the replica counts owned by the Horizontal Pod Autoscaler (HPA) with ignoreDifferences. <b>Result</b>: no incident lost to self-heal in the next two quarters, and drift events fell from ~15 to ~2 a month.</p>', lvl: 'core' },
      { q: 'What would you say about Weaveworks shutting down?', a: '<p>Weaveworks, which coined GitOps and created Flux, closed in February 2024 after an acquisition fell through. Flux continued as a <b>graduated project of the Cloud Native Computing Foundation (CNCF)</b>, with other maintainers and vendors.</p><p>The lesson for architects: pick tools by <b>governance and community</b>, not only by vendor; foundation-hosted projects with an open standard behind them (OpenGitOps) survive their originating company.</p>', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Argo CD Application: automated sync, selfHeal, prune', lang: 'yaml',
        code: `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: payments-api-prod
  namespace: argocd
  finalizers:
    - resources-finalizer.argocd.argoproj.io   # delete app = delete its resources
spec:
  project: payments
  source:
    repoURL: https://github.com/acme/platform-config.git
    targetRevision: main
    path: apps/payments-api/overlays/prod      # Kustomize overlay
  destination:
    server: https://kubernetes.default.svc
    namespace: payments
  syncPolicy:
    automated:
      prune: true        # remove objects deleted from Git
      selfHeal: true     # revert manual changes in the cluster
    syncOptions:
      - CreateNamespace=true
      - ServerSideApply=true
    retry:
      limit: 5
      backoff: { duration: 10s, factor: 2, maxDuration: 3m }
  ignoreDifferences:     # HPA owns replicas; do not fight it
    - group: apps
      kind: Deployment
      jsonPointers: [/spec/replicas]`,
        note: 'Promotion PRs change only the overlay this Application points at. Pair with an AppProject that restricts source repos and destination namespaces.'
      },
      {
        title: 'Kustomize overlay for prod (overlays/prod/kustomization.yaml)', lang: 'yaml',
        code: `apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: payments
resources:
  - ../../base                 # Deployment, Service, HPA, ConfigMap
  - external-secret.yaml
labels:
  - pairs: { env: prod }
    includeSelectors: false
images:
  - name: ghcr.io/acme/payments-api
    newTag: "1.8.0"            # promotion PR edits this line
    # or pin by digest: digest: sha256:4f1c...
patches:
  - target: { kind: HorizontalPodAutoscaler, name: payments-api }
    patch: |-
      - op: replace
        path: /spec/minReplicas
        value: 3
      - op: replace
        path: /spec/maxReplicas
        value: 30
configMapGenerator:
  - name: payments-api-config
    behavior: merge
    literals:
      - LOG_LEVEL=info
      - FEATURE_NEW_LEDGER=false`,
        note: 'Dev and staging overlays differ only in tag, limits and config. <code>git diff overlays/staging overlays/prod</code> shows exactly what promotion will change.'
      },
      {
        title: 'ExternalSecret: pull a DB password from AWS Secrets Manager', lang: 'yaml',
        code: `apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata:
  name: payments-db
  namespace: payments
spec:
  refreshInterval: 1h            # pick up rotations
  secretStoreRef:
    kind: ClusterSecretStore
    name: aws-secrets-manager    # IRSA / workload identity, no static keys
  target:
    name: payments-db            # Kubernetes Secret created by ESO
    creationPolicy: Owner
  data:
    - secretKey: DB_PASSWORD
      remoteRef:
        key: prod/payments/db
        property: password
    - secretKey: DB_USER
      remoteRef:
        key: prod/payments/db
        property: username`,
        note: 'Only this reference lives in Git. ESO v0.16+ serves <code>external-secrets.io/v1</code>; older installs use <code>v1beta1</code> with the same fields.'
      }
    ],

    related: ['infrastructure-as-code', 'deployment-strategies', 'platform-engineering', 'secrets-kms', 'twelve-factor', 'devsecops']
  });
})();
