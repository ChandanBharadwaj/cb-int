(function () {
  // Plan time model (estimate): fixed start-up + one refresh API call per resource, run with -parallelism=10, ~0.5 s per call.
  const planSecs = (res) => 8 + res * 0.5 / 10;
  const fmtS = (s) => (s < 90 ? Math.round(s) + ' s' : (s / 60).toFixed(1) + ' min');

  SD.register({
    slug: 'infrastructure-as-code',
    domain: 6,
    title: 'Infrastructure as Code & Drift',
    examples: 'Terraform, Pulumi, OPA',
    tagline: 'Describe every network, database and storage bucket <b>in code that is reviewed</b>, let a tool work out the difference between that code and the real cloud, and treat any change made outside the code (<b>drift</b>) as a bug: undo it, or write it into the code.',
    tldr: {
      problem: 'Cloud infrastructure (servers, networks, databases) is easy to create by clicking in a web console. Environments built that way become <b>snowflakes</b>: each one is unique and nobody can rebuild it. Staging quietly differs from production (prod), and an emergency click at 2 a.m. is never written down. An auditor asks "who opened port 22 to the internet?" and nobody knows.',
      idea: '<b>Infrastructure as Code (IaC)</b>: write what should exist (the <b>desired state</b>) in text files, using a tool such as Terraform, OpenTofu, Pulumi, the AWS Cloud Development Kit (CDK) or Crossplane. The tool compares the files with the real cloud and shows a <b>plan</b>: <code>+</code> create, <code>~</code> change, <code>-</code> destroy. After a person reviews the plan, the tool <b>applies</b> it. A <b>state file</b> records which real resource belongs to which line of code, and a <b>lock</b> stops two applies from running at the same time.',
      insight: 'The code is only true while it is the <b>only</b> way to change things. If people still click in the console, code and reality move apart. So close the loop three ways. Run a <b>scheduled drift check</b> (or a tool that corrects continuously). Check every plan against written rules, called <b>policy as code</b>. And keep <b>state files small</b>, so one bad apply cannot damage everything.',
      numbers: [
        { v: 'exit 2', l: 'the result code of <code>terraform plan -detailed-exitcode</code>: 0 = code and cloud match, 1 = error, 2 = there are differences (a planned change or drift)' },
        { v: 'Aug 2023', l: 'HashiCorp moves Terraform from the open-source Mozilla Public License (MPL) 2.0 to the Business Source License (BSL); the OpenTofu fork follows (Linux Foundation, Sept 2023)' },
        { v: '1.11', l: 'Terraform version where state locking built into Amazon S3 storage (<code>use_lockfile</code>) became generally available (GA); locking through a DynamoDB table is deprecated' }
      ]
    },

    intro: {
      what: 'An application needs <b>infrastructure</b> to run on: servers, networks, databases, storage buckets and the permissions between them. In a cloud such as Amazon Web Services (AWS) each of these is a <b>resource</b> that you create with a call to the cloud\'s API. The easiest way is the cloud\'s web page, the <b>console</b>: click, fill in a form, done. Building things this way is nicknamed <b>click-ops</b>.<br><br><b>Infrastructure as Code (IaC)</b> replaces the clicks with text files kept in Git. The files are <b>declarative</b>: they say <i>what should exist</i> ("a database of this size, in this network"), not the steps to create it. A tool such as Terraform reads the files and makes the cloud match. Because the files are code, a change goes through a pull request, a review and a history, like any other code.<br><br>Keep three things apart. The <b>code</b> is what you want. The <b>cloud</b> is what really exists. The <b>state file</b> is the tool\'s notebook: it records which real resource (by its cloud ID) belongs to which block of code, and what its settings were last time. Two commands connect them. <b>Plan</b> compares code with cloud and prints the difference: <code>+</code> create, <code>~</code> change, <code>-</code> destroy. It changes nothing. <b>Apply</b> carries out exactly that plan. A <b>state lock</b> makes sure only one apply writes the state at a time.<br><br><b>Drift</b> is any difference between the code and the real cloud. The usual cause is a person changing something by hand in the console, often during an incident. Drift is dangerous because the code now describes a system that does not exist. There are two correct answers to drift. <b>Revert</b>: apply the code again so the hand-made change disappears. Or <b>codify</b>: the change was right, so write it into the code. Leaving it is the wrong answer.<br><br>Three more ideas keep IaC healthy. <b>Policy as code</b>: rules such as "no storage bucket may be public" are written as code and checked against every plan automatically. <b>Small state files</b>: one state per environment and component, so a mistake can only touch a small part (a small <b>blast radius</b>). <b>Immutable infrastructure</b>: to change a server, build a new one from a prepared image and replace the old one. Do not patch the running server.<br><br>Why it matters: with IaC you can rebuild an environment from scratch, see every change before it happens, and answer "who changed this, and why?" from the Git history.',
      analogy: {
        icon: '🏗️',
        title: 'An architect\'s blueprint and a building inspector',
        text: 'The blueprint (code) says where every wall and pipe goes. The builder (the IaC tool) builds exactly that, and the building register (the state file) records which real wall matches which line of the drawing. If a tenant knocks down a wall without asking, the inspector (drift detection) compares the building with the blueprint and flags it. You then either rebuild the wall or update the blueprint. Unlike a building, cloud resources can be torn down and rebuilt in minutes, which is why "replace instead of repair" works so well.'
      },
      problem: 'A team runs three environments (development, staging, production) that were all built by hand. One firewall rule (in AWS, a <b>security group</b>) allows remote login over Secure Shell (SSH, port 22) only from the company network: <code>10.0.0.0/8</code>.<br><br>During an incident at 2 a.m. someone changes that rule in the console to <code>0.0.0.0/0</code>, which means "from anywhere on the internet", so they can debug from home. The incident ends. The rule stays. Nothing records the change, so nobody knows the login port of a production server is now open to the world. An audit finds it three months later.<br><br>The same team has other hidden differences. Staging has a bigger database than prod. The person who built the private network (the virtual private cloud (VPC)) left last year. When a whole cloud region fails, prod has to be rebuilt elsewhere, and nobody can do it.<br><br><b>With IaC and a nightly drift check</b> the open port is found within 24 hours. The check prints <code>~ aws_security_group.web: "0.0.0.0/0" → "10.0.0.0/8"</code> and ends with exit code 2, which opens a ticket. The question this page answers is: <b>how do you make infrastructure reproducible, reviewable and still correct a month after the last change?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Click it together in the console',
          text: 'An engineer creates the network, the database and the storage buckets by clicking in the cloud console, and later adds a firewall rule while debugging. It is fast, it works, and there is nothing to learn. <b>This works until</b> you need a second identical environment, a rebuild after a failure, or an answer to "who changed this?".',
          scene: {
            nodes: [
              { id: 'eng', label: 'Engineer', sub: 'console clicks', kind: 'person', at: [70, 0] },
              { id: 'cloud', label: 'Prod account', sub: 'network · database · storage', kind: 'external', at: [210, 110] },
              { id: 'stg', label: 'Staging', sub: 'built by hand too', kind: 'external', at: [350, 220] }
            ],
            edges: [{ from: 'eng', to: 'cloud' }, { from: 'eng', to: 'stg', dashed: true }],
            flow: ['eng>cloud', 'eng>stg'],
            badges: { cloud: ['works today', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'Snowflakes nobody can rebuild',
          text: 'Months later prod and staging differ in dozens of settings. A storage bucket is <b>public</b> because of a debugging click. A region fails, and there is no record of how prod was built, so recovery takes days of guessing. <b>This is the problem:</b> the only description of the system is the system itself, and it changes without review or record.',
          scene: {
            nodes: [
              { id: 'eng', label: 'Engineer', sub: 'left the company', kind: 'person', at: [70, 0] },
              { id: 'cloud', label: 'Prod account', sub: 'unknown config', kind: 'external', at: [210, 110] },
              { id: 'stg', label: 'Staging', sub: '≠ prod', kind: 'external', at: [350, 220] }
            ],
            edges: [{ from: 'eng', to: 'cloud', dashed: true }, { from: 'cloud', to: 'stg', dashed: true }],
            flow: ['cloud>stg'],
            err: ['cloud'], warn: ['stg'],
            badges: { cloud: ['public bucket 💥', 'err'], stg: ['drifted', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'Code, plan, review, apply, check',
          text: 'The infrastructure is described in <b>Git</b>. A pipeline runs <b>plan</b>, checks the plan against policy rules, and applies it after a review. A scheduled plan flags anything that was changed by hand, and the team <b>reverts or codifies</b> it. <b>This is the fix because</b> every change is seen before it happens, recorded afterwards, and repeatable in another environment. Choose otherwise only for a throwaway experiment you will delete today.',
          scene: {
            nodes: [
              { id: 'eng', label: 'Engineer', sub: 'pull request', kind: 'person', at: [70, 0] },
              { id: 'git', label: 'Git + CI', sub: 'plan · policy', kind: 'service', at: [210, 0] },
              { id: 'cloud', label: 'Prod account', sub: 'matches code', kind: 'external', at: [210, 110] },
              { id: 'stg', label: 'Staging', sub: 'same modules', kind: 'external', at: [350, 220] },
              { id: 'drift', label: 'Drift check', sub: 'nightly plan', kind: 'compute', at: [70, 220] }
            ],
            edges: [{ from: 'eng', to: 'git' }, { from: 'git', to: 'cloud' }, { from: 'git', to: 'stg' }, { from: 'drift', to: 'cloud' }],
            flow: ['eng>git', ['git>cloud', 'git>stg'], 'drift>cloud'],
            ok: ['cloud', 'stg'],
            badges: { drift: ['exit 0: no drift', 'ok'] }
          }
        }
      ],
      usedBy: ['Terraform / OpenTofu', 'Pulumi', 'AWS CloudFormation and CDK', 'Crossplane (CNCF)', 'Azure Bicep', 'Google Cloud Infrastructure Manager'],
      whenToUse: [
        'More than one environment must look <b>the same</b> (development, staging, production, and a spare region for disaster recovery)',
        'You need <b>review and audit</b> of infrastructure changes (who, what, why, when)',
        'You want to rebuild an environment from scratch, quickly, after a disaster'
      ],
      whenNot: [
        'A throwaway experiment you will delete today (still script it if you might repeat it)',
        'Things that change many times per minute at runtime (autoscaled instance counts, pod replicas): let the controller own them and <code>ignore_changes</code> them in IaC',
        'Application deployment and rollout: hand that to <a href="gitops.html">GitOps</a> or a deploy pipeline rather than a Terraform apply per release'
      ],
      glossary: [
        { term: 'Infrastructure / resource', def: 'The things an application runs on: servers, networks, databases, storage, permissions. Each single one in the cloud is called a resource.' },
        { term: 'Console / click-ops', def: 'The console is the cloud provider\'s web page for creating resources by hand. Click-ops is the habit of running infrastructure that way.' },
        { term: 'Declarative vs imperative', def: 'Declarative: you describe the end result ("3 subnets exist") and the tool works out the steps. Imperative: you write the steps yourself ("create subnet"), as in a script.' },
        { term: 'Terraform / OpenTofu', def: 'The most widely used IaC tool and its open-source fork. Their file language is the HashiCorp Configuration Language (HCL).' },
        { term: 'State file', def: 'The tool\'s record that maps each resource in the code to the real cloud ID and its last known settings.' },
        { term: 'Backend', def: 'Where the state file is stored and locked, for example a bucket in Amazon S3 (Simple Storage Service).' },
        { term: 'Plan / apply', def: 'Plan works out and shows the difference between code and reality without changing anything. Apply carries out exactly that difference.' },
        { term: 'State lock', def: 'A lock taken on the state before it is written, so two applies cannot run against the same state at once.' },
        { term: 'Drift', def: 'Any difference between the code (desired state) and the real infrastructure, usually from a change made by hand.' },
        { term: 'Revert / codify', def: 'The two ways to end drift. Revert: apply the code so the hand-made change is undone. Codify: change the code so it matches the hand-made change.' },
        { term: 'Import', def: 'Bringing a resource that already exists in the cloud under the control of the code, without recreating it.' },
        { term: 'Idempotent', def: 'Running the same thing twice gives the same result as running it once. Applying unchanged code changes nothing.' },
        { term: 'Module', def: 'A reusable, versioned package of infrastructure code, such as "a database with backups". Each environment calls it with different inputs.' },
        { term: 'Immutable infrastructure', def: 'Never patch a running server. Build a new one from an image and replace the old one.' },
        { term: 'Snowflake server', def: 'A server changed by hand so often that it is unique and nobody can rebuild it.' },
        { term: 'Policy as code', def: 'Rules such as "no public buckets", written as code and checked automatically against every plan. Open Policy Agent (OPA) is a common tool for it.' },
        { term: 'Blast radius', def: 'How much infrastructure one mistaken apply can damage. It is mostly set by how many resources share one state file.' },
        { term: 'Pull request (PR)', def: 'A proposed code change that a colleague reviews before it is merged.' },
        { term: 'Continuous integration (CI)', def: 'The automated pipeline that runs checks, and here also plan and apply, on every code change.' },
        { term: 'Break-glass', def: 'An emergency permission to change production by hand. Using it is logged and creates a ticket to put the change into code.' },
        { term: 'Disaster recovery (DR)', def: 'Rebuilding the system somewhere else after a whole site or region is lost.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Declarative desired state</b> in version control is the single source of truth',
        '<b>Every change goes through a plan</b> that a human (or policy) reviews before apply',
        '<b>Idempotent</b> (safe to repeat): applying the same code twice changes nothing the second time',
        '<b>Immutable where possible</b>: replace servers and images rather than patch them in place',
        '<b>Same modules, different inputs</b> per environment; promote the same version dev → staging → prod',
        '<b>Close the loop</b>: detect drift continuously and either revert it (undo the hand-made change) or codify it (write it into the code)'
      ],
      nonFunctional: [
        'Rebuild a full environment from code in hours, not days (measured by a regular disaster recovery rebuild)',
        'Zero untracked production changes older than one detection interval (e.g. 24 h)',
        '100% of applies come from the pipeline (CI) with a stored plan and an approver',
        'Plan time per state file under ~2 minutes (<em>rule of thumb</em>: split state when it grows past this)',
        'No secrets in plain text in code or state; state encrypted at rest with restricted access',
        'Policy violations (public buckets, a login port open to the internet, resources with no owner tag) blocked before apply, not found after'
      ],
      outOfScope: [
        '<b>Click-ops in production</b>: "just this once" fixes made by hand in the console that never reach the code',
        '<b>One giant state file</b> for every environment and component: slow plans, huge blast radius',
        '<b>Apply from laptops</b> with personal admin credentials and no lock',
        '<b>Copy-paste environments</b>: three diverging folders instead of one module with inputs',
        '<b>Ignoring drift</b> until the next apply silently reverts someone\'s hotfix'
      ]
    },

    calculator: {
      intro: 'This models two things. First, <b>drift</b>: people make changes by hand at some rate, a scheduled check finds them, and someone fixes them. The inputs are how many hand-made changes happen per week, how often the check runs, and how long a fix takes. Second, <b>state layout</b>: the same resources kept in one big state file, one per environment, or one per environment and component. The last four rows show three values each, in that order. Look for how long a hand-made change survives, and how the plan time and the damage of one mistake shrink as the state is split. Try this: change the check interval from 24 h to 1 h and watch the open drift fall.',
      inputs: [
        { id: 'res', label: 'Resources managed per environment', help: 'How many cloud resources (servers, rules, databases…) one environment has. More resources mean slower plans.', min: 50, max: 10000, value: 1500, log: true },
        { id: 'envs', label: 'Environments', help: 'How many copies of the system you run, for example development, staging and production.', min: 1, max: 12, value: 3 },
        { id: 'comps', label: 'Components per environment, if you split (network, data, app…)', help: 'Into how many separate parts, each with its own state file, you divide one environment. More parts mean smaller, faster, safer states and more wiring between them.', min: 2, max: 40, value: 8 },
        { id: 'manual', label: 'Changes made by hand per week', help: 'Changes made in the console or by other tools, outside the code. Each one is drift. Lower is better; only removing console write access lowers it.', min: 0, max: 100, value: 10 },
        { id: 'interval', label: 'Hours between drift checks', help: 'How often the scheduled plan runs. A hand-made change waits on average half this time before it is found. Lower is better.', min: 1, max: 720, value: 24, unit: 'h', log: true },
        { id: 'fix', label: 'Time to decide and fix after a drift is found', help: 'Hours from the alert until the change is reverted or written into code. Lower is better.', min: 1, max: 168, value: 8, unit: 'h', log: true }
      ],
      outputs: [
        { label: 'Average time a hand-made change survives', help: 'Half the check interval plus the fix time. During this time the code does not describe reality. Lower is better.', fmt: 'raw', f: (v) => { const h = v.interval / 2 + v.fix; return h < 48 ? h.toFixed(1) + ' h' : (h / 24).toFixed(1) + ' days'; } },
        { label: 'Unresolved hand-made changes at any moment', help: 'Changes per hour multiplied by how long each survives (this rule is called Little\'s law). Lower is better; 0 means code and cloud agree.', fmt: 'raw', f: (v) => (v.manual / 168 * (v.interval / 2 + v.fix)).toFixed(1) },
        { label: 'Number of state files: one for everything · one per environment · one per environment and component', help: 'How many separate state files each layout has. More files mean more to wire together, and less damage per mistake.', fmt: 'raw', f: (v) => '1 · ' + v.envs + ' · ' + v.envs * v.comps },
        { label: 'Time for one plan: one for everything · per environment · per component', help: 'How long engineers wait for a plan in each layout. Lower is better; above about 2 minutes people start to avoid running it.', fmt: 'raw', f: (v) => [v.res * v.envs, v.res, v.res / v.comps].map((r) => fmtS(planSecs(r))).join(' · ') },
        { label: 'Resources one mistaken apply can touch: one for everything · per environment · per component', help: 'The blast radius: how many resources share the state that a single apply works on. Lower is better.', fmt: 'raw', f: (v) => ctxNum(v.res * v.envs) + ' · ' + ctxNum(v.res) + ' · ' + ctxNum(Math.ceil(v.res / v.comps)) },
        { label: 'Drift checks run per day (per-component layout)', help: 'One scheduled plan per state file per interval. This is the cost of checking often: more pipeline runs and more cloud API calls.', fmt: 'raw', f: (v) => Math.round(v.envs * v.comps * 24 / v.interval * 10) / 10 + '' }
      ],
      note: '<b>How the numbers are worked out.</b> Drift behaves like a queue. Hand-made changes arrive at a steady rate, and each one lives on average <b>half a check interval</b> plus your fix time. The number open at any moment is the arrival rate multiplied by that lifetime (Little\'s law). Plan time assumes one read call to the cloud per resource at about 0.5 s, ten in parallel (Terraform\'s default <code>-parallelism=10</code>), plus about 8 s to start. This is an <em>estimate</em>: cloud providers limit how fast you may call them, which often makes large states slower. Blast radius is the count of resources one apply can touch. <b>What to notice:</b> halving the interval or the fix time halves the open drift, but only taking away console write access lowers the arrival rate. And splitting the state shrinks plan time and blast radius together.'
    },

    api: [
      { m: 'HCL', p: 'modules/network, modules/db…', d: 'Written in the HashiCorp Configuration Language (HCL). Versioned, reusable <b>modules</b> (packages of infrastructure code) with typed inputs, validation and outputs. Each environment is a thin top-level folder (a root module) that calls them with different inputs.' },
      { m: 'YAML', p: 'backend + state layout', d: 'The backend is where the state file is stored and locked. One remote backend per root module: Amazon S3 with <code>use_lockfile</code>, Google Cloud Storage (GCS), azurerm, or the hosted HashiCorp Cloud Platform (HCP) Terraform. Key naming such as <code>prod/network/terraform.tfstate</code> encodes the state split.' },
      { m: 'POLICY', p: 'policy/*.rego (OPA / Conftest)', d: 'Rules for Open Policy Agent (OPA). Deny public buckets, the login port (SSH) open to 0.0.0.0/0, unencrypted volumes, missing <code>owner</code> tags. Evaluated against <code>terraform show -json</code> of every plan. Sentinel and Checkov fill the same slot.' },
      { m: 'YAML', p: '.github/workflows/terraform.yml', d: 'On a pull request (PR): format check, validate, test, plan, policy check, and the plan is posted as a comment. On merge: apply the <b>saved plan</b>. On a schedule: <code>plan -detailed-exitcode</code> per state to find drift.' },
      { m: 'ADR', p: 'ADR-012: Drift handling policy', d: 'Which resources may be changed by hand (none, or only with an emergency "break-glass" permission), the detection interval, who triages, and the rule: <b>revert</b> unless the change is wanted, then <b>codify within N days</b>.' },
      { m: 'DOC', p: 'Break-glass runbook', d: 'How to make an emergency console change: who can, how it is logged (CloudTrail, the AWS record of every API call), and the ticket that forces it back into code.' }
    ],
    dataModel: [
      { name: 'terraform.tfstate (JSON)', store: 'S3 / GCS / HCP Terraform', fields: [['version', 'int (format, 4)'], ['terraform_version', 'text'], ['serial', 'int', 'idx'], ['lineage', 'uuid', 'pk'], ['resources[].type/name', 'text', 'sk'], ['resources[].instances[].attributes', 'json'], ['outputs', 'json']], note: '<b>serial</b> increases on every write and <b>lineage</b> identifies the state\'s history, so Terraform refuses to overwrite a newer or unrelated state. Attributes can hold secrets (database passwords): encrypt it and restrict reads.' },
      { name: 'lock (terraform.tfstate.tflock)', store: 'S3 object beside the state', fields: [['ID', 'uuid', 'pk'], ['Operation', 'OperationTypeApply|Plan'], ['Who', 'user@host'], ['Version', 'text'], ['Created', 'timestamp'], ['Path', 'text']], note: 'Created with an S3 conditional write; a second writer gets "Error acquiring the state lock" with this info. <code>terraform force-unlock ID</code> removes a stale lock after a crash.' },
      { name: 'drift_finding', store: 'Postgres / ticket system', fields: [['id', 'bigint', 'pk'], ['state_key', 'text', 'idx'], ['address', 'text'], ['action', 'update|delete|create'], ['detected_at', 'timestamptz', 'idx'], ['resolution', 'revert|codify|accepted'], ['resolved_at', 'timestamptz']], note: 'One row per drifted resource from the scheduled plan. Mean of resolved_at − detected_at is your drift persistence metric.' }
    ],

    architecture: {
      title: 'IaC pipeline with drift detection',
      nodes: [
        { id: 'dev', label: 'Engineer', sub: 'edits the code', kind: 'person', wide: [90, 60], tall: [70, 0], tip: 'Changes infrastructure only by editing code and opening a pull request.' },
        { id: 'git', label: 'Git repo', sub: 'PR · review · history', kind: 'service', wide: [290, 60], tall: [210, 0], tip: 'The single source of truth for desired state. History doubles as the audit log.' },
        { id: 'ci', label: 'CI runner', sub: 'plan → policy → apply', kind: 'compute', wide: [500, 60], tall: [210, 105], tip: 'The pipeline machine. It runs terraform init and plan on pull requests, posts the plan, and applies the saved plan after merge. It logs in to the cloud with short-lived credentials (through OpenID Connect (OIDC)), not with stored keys.' },
        { id: 'opa', label: 'Policy as code', sub: 'OPA · Sentinel · Checkov', kind: 'policy', wide: [710, 60], tall: [350, 0], tip: 'Checks the plan against written rules (no public buckets, no login port open to the internet, owner tags present). A "deny" blocks the apply.' },
        { id: 'mods', label: 'Module registry', sub: 'versioned modules', kind: 'store', wide: [900, 200], tall: [70, 105], tip: 'Reusable, versioned modules (network, database, service). Environments pin versions and promote them.' },
        { id: 'vault', label: 'Secrets manager', sub: 'Vault · AWS Secrets Mgr', kind: 'store', wide: [90, 200], tall: [350, 105], tip: 'Secrets are generated or read at runtime by the app, not passed through Terraform variables, so they never land in state.' },
        { id: 'state', label: 'State backend', sub: 'S3 + lockfile', kind: 'store', wide: [500, 200], tall: [70, 210], tip: 'Remote, versioned, encrypted state per root module, with a lock (S3 use_lockfile, GCS, or HCP Terraform).' },
        { id: 'cloud', label: 'Cloud APIs', sub: 'AWS · Google · Azure', kind: 'external', wide: [710, 200], tall: [210, 210], tip: 'Providers call these APIs to refresh (read) and to create, update or delete resources.' },
        { id: 'res', label: 'Real resources', sub: 'network · database · storage', kind: 'service', wide: [710, 340], tall: [210, 315], tip: 'What actually exists. Anything here that the code does not describe is drift or unmanaged.' },
        { id: 'console', label: 'Console user', sub: 'click-ops · hotfix', kind: 'client', wide: [900, 340], tall: [70, 315], tip: 'The main source of drift: an emergency or convenience change made outside the pipeline.' },
        { id: 'drift', label: 'Drift check', sub: 'scheduled plan', kind: 'compute', wide: [500, 340], tall: [350, 210], tip: 'A scheduled job that runs plan -detailed-exitcode (or -refresh-only) for each state. Exit code 2 means "differences found" and opens an issue.' }
      ],
      edges: [
        { from: 'dev', to: 'git' },
        { from: 'git', to: 'ci' },
        { from: 'opa', to: 'ci', dashed: true },
        { from: 'mods', to: 'ci', dashed: true },
        { from: 'vault', to: 'ci', dashed: true },
        { from: 'ci', to: 'state', bidi: true },
        { from: 'ci', to: 'cloud' },
        { from: 'cloud', to: 'res' },
        { from: 'console', to: 'res' },
        { from: 'drift', to: 'cloud' },
        { from: 'drift', to: 'state', bend: 0.3 },
        { from: 'drift', to: 'git', dashed: true }
      ]
    },

    scenarios: [
      {
        id: 'change', title: 'A normal change: propose, plan, review, apply', tone: 'info',
        steps: [
          { text: 'An engineer wants a second, read-only copy of the database (a read replica). The database is described by a reusable <b>module</b>, so the change is one line: module version <code>v1.4</code> becomes <code>v1.5</code>. The engineer opens a <b>pull request</b> (PR): a proposed change for a colleague to review.', flow: ['dev>git'], badges: { git: 'PR #418' } },
          { text: 'The pipeline (continuous integration, CI) checks out the code, downloads the pinned module version, and reads the <b>state file</b> for <code>prod/data</code>: the record of which real resources this code owns.', flow: ['git>ci', 'mods>ci', 'state>ci'], badges: { mods: 'db v1.5' } },
          { text: '<b>Plan</b> asks the cloud what really exists and prints the difference: <code>+ aws_db_instance.replica</code> (one resource to create) and <code>~ parameter_group</code> (one to change). <b>Nothing has been changed yet.</b> This is the safety of plan: you see the effect before it happens.', status: 'correct', flow: ['ci>cloud', 'cloud>res'], badges: { ci: '+1 ~1 -0' } },
          { text: '<b>Policy as code</b> checks the plan against written rules: encryption on, owner tags present, nothing public. It passes. A reviewer reads the plan posted on the pull request and approves it. Two checks, one by a machine and one by a person.', status: 'correct', flow: ['opa>ci'], ok: ['opa'], badges: { opa: ['0 violations', 'ok'] } },
          { text: 'After the merge the pipeline takes the <b>lock</b>, applies exactly the saved plan, writes the new state (its version counter, the serial, goes from 42 to 43) and releases the lock. Code, state and cloud agree again. This is the right result.', status: 'correct', flow: ['ci>state', 'ci>cloud', 'cloud>res', 'ci>state'], ok: ['res'], badges: { state: ['serial 43', 'ok'] }, tone: 'ok' },
          { text: '<b>Use this path for every change</b> to infrastructure that lives longer than a day. <b>The cost:</b> a change takes minutes to hours (review included), not seconds. For a real emergency, keep a logged "break-glass" permission to act by hand, and put that change into code afterwards.', status: 'choose', nodes: ['git', 'ci'], badges: { ci: ['the only writer', 'info'] } }
        ]
      },
      {
        id: 'drift', title: 'A fix made by hand: find the drift, then undo it or write it down', tone: 'warn',
        steps: [
          { text: 'During an incident someone opens <b>port 22</b> (remote login, SSH) to <code>0.0.0.0/0</code>, meaning the whole internet, on a firewall rule in the console, to debug. The incident ends. The rule stays. This is <b>drift</b>: the cloud no longer matches the code, and nobody knows.', status: 'problem', flow: ['console>res'], warn: ['res'], badges: { res: ['sg: 0.0.0.0/0 :22', 'warn'] }, tone: 'warn' },
          { text: 'That night the scheduled <b>drift check</b> runs <code>terraform plan -detailed-exitcode</code>. It reads the real rule from the cloud and compares it with the code, which does not have it. The command ends with exit code <b>2</b>: differences found. The check did its job.', status: 'correct', flow: ['drift>state', 'drift>cloud', 'cloud>res'], badges: { drift: ['exit 2', 'warn'] } },
          { text: 'The job opens an issue that shows the difference: <code>~ aws_security_group.web: ingress - 0.0.0.0/0</code>. The open port was found within one check interval (here, at most 24 hours), not at the next audit.', status: 'correct', flow: ['drift>git'], badges: { git: 'issue: drift in prod/app' } },
          { text: 'Now decide: was the change wanted? Here it was not, so <b>revert</b>: run apply from the pipeline and the rule is removed. If it had been wanted (a real new port for a real service), you would <b>codify</b> it: add it to the code in a pull request, so the next plan shows no difference.', status: 'fix', flow: ['git>ci', 'ci>cloud', 'cloud>res'], ok: ['res'], badges: { res: ['matches code', 'ok'] }, tone: 'ok' },
          { text: 'Then fix the cause, not only this case. Make console access read-only, and allow hand-made changes only through a <b>break-glass</b> role: an emergency permission whose use is logged and creates a ticket.', status: 'fix', nodes: ['console'], badges: { console: ['read-only + break-glass', 'info'] } },
          { text: '<b>Revert by default</b>, and always for security changes (open ports, public access, permissions): the code was reviewed and the click was not. <b>Codify</b> when the change was a correct, deliberate fix, such as more capacity during an incident. <b>Never ignore drift:</b> the next apply would undo the hand-made fix without warning, in the middle of some other change.', status: 'choose', nodes: ['drift', 'git'], badges: { drift: ['revert or codify', 'info'] } }
        ]
      },
      {
        id: 'lock', title: 'Two people apply at once: why the state needs a lock', tone: 'err',
        steps: [
          { text: 'Alice and Bob both run <code>terraform apply</code> on <code>prod/network</code> within seconds of each other. Both read the same state, version (serial) <b>17</b>. Each plans a change on top of it. Two writers on one file: this is the risk.', status: 'problem', flow: [['dev>ci', 'console>res']], nodes: ['state'], badges: { state: 'serial 17' } },
          { text: '<b>With a lock.</b> The run for Alice creates the lock file <code>terraform.tfstate.tflock</code> first. Bob gets <code>Error acquiring the state lock</code>, with the ID of the lock Alice holds, and waits. When she is done, he plans again on top of her result. This is correct: both changes are kept.', status: 'correct', flow: ['ci>state'], ok: ['state'], badges: { state: ['locked: alice', 'ok'] } },
          { text: '<b>Without a lock</b> (state on a laptop, or a backend with locking turned off) both applies run. Bob writes serial 18 last and <b>overwrites</b> the state Alice wrote. The subnet she created now exists in the cloud, but no state file knows it. This is wrong: a lost update.', status: 'wrong', nodes: ['state', 'res'], err: ['state'], warn: ['res'], badges: { state: ['lost update', 'err'], res: ['orphaned subnet', 'warn'] }, tone: 'err' },
          { text: 'Such an orphan costs money and no plan will ever show it. To recover, bring it back under the code with an <code>import</code> block. Then prevent a repeat: make the <b>lock mandatory</b> and run applies only from the pipeline, one at a time per state.', status: 'fix', flow: ['git>ci', 'ci>state'], ok: ['state'], badges: { ci: 'import {}' }, tone: 'ok' },
          { text: '<b>Always keep locking on</b>, and keep the state in a shared remote backend. There is no case where turning the lock off is the better choice. <b>Never apply from a laptop</b> against shared infrastructure.', status: 'choose', nodes: ['state', 'ci'], badges: { state: ['lock: always on', 'info'] } }
        ]
      },
      {
        id: 'scale', title: 'Growing up: one huge state file for everything', tone: 'warn',
        steps: [
          { text: 'Three years in, one folder of code and one state file hold <b>6,000 resources</b> for every environment. A plan has to ask the cloud about each of them. It takes many minutes and runs into the limits on how fast the cloud API may be called.', status: 'problem', nodes: ['state', 'ci'], hot: ['ci'], badges: { ci: ['plan ~6 min', 'warn'] }, tone: 'warn' },
          { text: 'One state means <b>one lock</b>, so every team waits in the same queue. Worse: a typing mistake in a small DNS change could, in the same apply, touch the production database. The <b>blast radius</b> of every change is everything.', status: 'problem', nodes: ['state', 'res'], err: ['res'], badges: { state: ['1 lock, 30 teams', 'err'] }, tone: 'err' },
          { text: 'The fix: split the state by <b>environment and component</b> (network, data, application), following who owns what and how often it changes. One state reads values it needs from another (through outputs or data sources). Two states never write the same resource.', status: 'fix', nodes: ['state'], badges: { state: ['24 states', 'ok'] } },
          { text: 'Resources can be moved without destroying them: a <code>moved</code> block inside one state, or <code>removed</code> plus <code>import</code> between two states. Afterwards a plan takes seconds and teams no longer block each other.', status: 'fix', flow: ['git>ci', 'ci>state'], ok: ['state', 'ci'], tone: 'ok' },
          { text: '<b>Split the state</b> once a plan takes more than about 2 minutes or teams queue for the lock (a rule of thumb). <b>Keep one state per environment</b> while the system is small and one team owns it: every split adds wiring between states that someone has to maintain. <b>Never share one state across environments</b>, or a test change can break production.', status: 'choose', nodes: ['state'], badges: { state: ['split by owner + change rate', 'info'] } }
        ]
      },
      {
        id: 'immutable', title: 'Updating servers: replace them, do not patch them', tone: 'ok',
        steps: [
          { text: 'A security patch for the operating system is due. The <b>mutable</b> way: log in to each server, or let a configuration tool do it, and patch it in place. After a few rounds every server is a little different from the others (a <b>snowflake</b>), and a failed patch leaves a half-changed server. This is the problem.', status: 'problem', nodes: ['res'], warn: ['res'], badges: { res: ['patched in place', 'warn'] } },
          { text: 'The <b>immutable</b> way: the pipeline builds a new server <b>image</b> with the patch included (for example with the tool Packer). The code change is one variable: the ID of the image. The plan shows <code>-/+ replace</code>, not <code>~ update</code>.', status: 'fix', flow: ['dev>git', 'git>ci'], badges: { ci: '-/+ launch template' } },
          { text: 'The setting <code>create_before_destroy</code> (or an instance refresh of an autoscaling group) starts the new servers first, waits until their health checks pass, and only then destroys the old ones. Users notice nothing.', status: 'correct', flow: ['ci>cloud', 'cloud>res'], ok: ['res'], badges: { res: ['new image, healthy', 'ok'] } },
          { text: 'Rollback is the same move with the previous image ID. No server carries hand-made changes worth keeping, so any of them can be thrown away. People describe this as treating servers as <b>cattle, not pets</b>.', status: 'correct', nodes: ['res'], ok: ['res'], tone: 'ok' },
          { text: '<b>Choose replace (immutable)</b> for servers that hold no data of their own, such as web and application servers. <b>Choose change-in-place, but through code,</b> for databases and other data stores: you cannot cheaply throw them away, so protect them from deletion and back them up.', status: 'choose', nodes: ['res', 'ci'], badges: { res: ['replace compute, protect data', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask two questions: <b>who or what is allowed to change the cloud, and how fast do you find out when reality differs from the code?</b> The answers pick the tool, the state layout and the drift rule.', status: 'choose', nodes: ['git', 'res'], badges: { git: ['source of truth', 'info'] } },
          { text: '<b>Clicking in the console</b>: fine for an experiment you delete today. <b>Wrong for production</b>: nothing is reviewed, recorded or repeatable.', status: 'wrong', flow: ['console>res'], err: ['res'], badges: { res: ['snowflake', 'err'] }, tone: 'err' },
          { text: '<b>Scripts with explicit steps</b> (imperative): choose them only for one-off operations that a declarative tool cannot express. They cannot show a difference against reality, and running them twice fails or creates duplicates.', status: 'tradeoff', flow: ['dev>git', 'git>ci', 'ci>cloud'], nodes: ['ci'], badges: { ci: ['no plan, no state', 'warn'] } },
          { text: '<b>Declarative code with plan and apply</b>, run only from the pipeline: the default for infrastructure that lives long. You get a reviewed plan before every change.', status: 'correct', flow: ['dev>git', 'git>ci', 'opa>ci', 'ci>state', 'ci>cloud', 'cloud>res'], ok: ['ci', 'res'], badges: { ci: ['plan → policy → apply', 'ok'] }, tone: 'ok' },
          { text: '<b>A tool that corrects continuously</b> (such as Crossplane): choose it when you already run Kubernetes as your control system and want drift fixed automatically. The price: no explicit plan to review, and it needs a pause switch for incidents.', status: 'tradeoff', flow: ['drift>cloud', 'cloud>res'], nodes: ['drift'], badges: { drift: ['corrects by itself', 'info'] } },
          { text: '<b>State layout:</b> one state per environment while small; one per environment and component once plans are slow or teams queue. <b>Drift:</b> check on a schedule, revert by default, codify what was wanted. <b>Servers:</b> replace, do not patch.', status: 'correct', nodes: ['state', 'drift'], ok: ['state', 'drift'], badges: { state: ['small states', 'ok'], drift: ['scheduled check', 'ok'] }, tone: 'ok' },
          { text: '<b>Never:</b> apply from a laptop without a lock; put passwords in code or state; keep one giant state for every environment; or leave drift until the next apply undoes it by surprise.', status: 'wrong', nodes: ['state', 'vault', 'console'], err: ['state'], badges: { state: ['no lock = lost updates', 'err'] }, tone: 'err' }
        ]
      }
    ],
    knobs: {
      intro: 'You are deciding how a company manages its cloud infrastructure: a few thousand resources, 3 environments, several teams. Pick one option in each row, then read the diagram, the meters and the verdict below it. A green bar is good and a red bar is bad. The meter values are <em>illustrative</em>. Note: the state layout, drift and policy rows only matter when the first row is one of the two "as code" options.',
      diagram: null,
      meterHelp: {
        'Reproducibility': 'Can you rebuild the environment from scratch and get the same thing? A fuller bar is better.',
        'Blast radius': 'How much one mistaken change can damage. A fuller green bar means a mistake stays small.',
        'Change speed': 'How quickly a normal change gets from idea to production, including the wait for plans and locks. A fuller bar is faster.',
        'Drift risk': 'How long hand-made, unreviewed changes can stay unnoticed. A fuller green bar means less risk.',
        'Compliance': 'Can you show who changed what, and are rule violations stopped before they happen? A fuller bar is better.',
        'Plan time': 'How long engineers wait to see what a change will do. Shorter is better.'
      },
      controls: [
        { id: 'tool', label: 'How infrastructure is changed', hint: 'The basic working method: by hand, by script, or by code that a tool compares with reality.', type: 'seg', value: 'iac', options: [
          { v: 'click', l: 'By hand in the console (click-ops)', hint: 'People create and change resources in the cloud web page. Fastest for one person once. Cost: no review, no record, no way to rebuild, and environments drift apart.' }, { v: 'script', l: 'Scripts with explicit steps (imperative)', hint: 'Shell scripts or programs that call the cloud step by step, using its command-line tool or its software development kit (SDK). Repeatable in principle. Cost: no state and no plan, so a second run fails or duplicates, and drift stays invisible.' }, { v: 'iac', l: 'Declarative code (plan / apply)', hint: 'Describe the end result in code; a tool such as Terraform shows the difference (plan) and applies it after review. Reviewable and repeatable. Cost: a state file to look after, and drift is only seen when a plan runs.' }, { v: 'gitops', l: 'Declarative code + continuous correction', hint: 'As before, but a controller keeps comparing code and cloud and corrects differences by itself, so the drift row below acts as "auto-revert". Drift lives only minutes. Cost: it can undo an emergency fix, so it needs a pause switch.' }] },
        { id: 'layout', label: 'How the state is divided', hint: 'The state file records what the tool owns. Everything in one state shares one lock, one plan and one blast radius.', type: 'seg', value: 'env', options: [
          { v: 'mono', l: 'One state for everything', hint: 'All environments and components in one state file. Simplest wiring. Cost: slow plans, every team queues on one lock, and one mistake can touch anything.' }, { v: 'env', l: 'One per environment', hint: 'Development, staging and production each have their own state. A mistake stays inside one environment. Cost: within an environment, a network change can still hit the database.' }, { v: 'comp', l: 'One per environment and component', hint: 'Network, data and application are separate states in each environment. Plans take seconds and a mistake touches one component. Cost: states must pass values to each other, which is wiring to maintain.' }] },
        { id: 'drift', label: 'What happens to changes made by hand (drift)', hint: 'Someone will change something in the console one day. This row decides how long that stays unnoticed.', type: 'seg', value: 'detect', options: [
          { v: 'ignore', l: 'Nothing (found at the next apply)', hint: 'No check. Nothing to run or triage. Cost: the next apply undoes the hand-made change without warning, possibly an emergency fix, in the middle of another change.' }, { v: 'detect', l: 'Detect and alert (scheduled plan)', hint: 'A scheduled plan compares code and cloud and opens a ticket when they differ. A person decides to revert or codify. Cost: drift lives up to one interval plus the fix time.' }, { v: 'auto', l: 'Revert automatically', hint: 'Differences are applied away without a person. Drift lives minutes. Cost: an unattended apply can undo a deliberate emergency change while the incident is still going on.' }] },
        { id: 'policy', label: 'Automatic rule checks on every plan (policy as code)', hint: 'Rules such as "no public bucket" can be checked by a machine before apply, or left to the human reviewer.', type: 'seg', value: 'on', options: [
          { v: 'off', l: 'Off (human review only)', hint: 'A reviewer reads the plan. Nothing to set up. Cost: one dangerous line in a 300-line plan is easy to miss.' }, { v: 'on', l: 'On (OPA / Sentinel / Checkov)', hint: 'Tools such as Open Policy Agent (OPA), Sentinel or Checkov test every plan against written rules and block violations. Cost: rules to write and maintain, and a slightly slower pipeline.' }] }
      ],
      evaluate(s) {
        const c = (x) => Math.max(0.03, Math.min(0.97, x));
        const T = s.tool, L = s.layout, D = s.drift, P = s.policy === 'on';
        const code = T === 'iac' || T === 'gitops';
        const effD = T === 'gitops' ? 'auto' : D;
        const repro = { click: 0.08, script: 0.4, iac: 0.85, gitops: 0.92 }[T] - (code && effD === 'ignore' ? 0.15 : 0);
        const blast = code ? { mono: 0.15, env: 0.55, comp: 0.88 }[L] : { click: 0.5, script: 0.3 }[T];
        let speed = { click: 0.7, script: 0.6, iac: 0.6, gitops: 0.62 }[T];
        if (code) speed += { mono: -0.3, env: 0, comp: 0.15 }[L] + (P ? -0.03 : 0);
        let driftR = code ? { ignore: 0.3, detect: 0.7, auto: 0.88 }[effD] : (T === 'click' ? 0.05 : 0.15);
        const comp = (code ? 0.55 : T === 'script' ? 0.25 : 0.05) + (P ? 0.35 : 0) + (code && effD !== 'ignore' ? 0.05 : 0);
        const plan = code ? { mono: ['many minutes, one lock queue', 0.2], env: ['1–3 min', 0.6], comp: ['seconds per state', 0.9] }[L] : ['no plan: changes are blind', 0.1];
        const metrics = [
          { k: 'Reproducibility', v: repro > 0.8 ? 'rebuild from code' : repro > 0.5 ? 'mostly, with surprises' : repro > 0.3 ? 'scripts rot, partial' : 'tribal memory', s: c(repro) },
          { k: 'Blast radius', v: code ? { mono: 'one apply touches everything', env: 'one environment', comp: 'one component' }[L] : T === 'click' ? 'one click, but unreviewed' : 'whatever the script hits', s: c(blast) },
          { k: 'Change speed', v: speed > 0.65 ? 'fast' : speed > 0.45 ? 'steady, reviewed' : 'slow: big plans, lock queue', s: c(speed) },
          { k: 'Drift risk', v: !code ? 'drift is the norm' : { ignore: 'found at next apply (surprise revert)', detect: 'found within an interval', auto: 'reverted within minutes' }[effD], s: c(driftR) },
          { k: 'Compliance', v: comp > 0.8 ? 'blocked before apply + audit trail' : comp > 0.5 ? 'audit trail, human review' : 'after-the-fact audits', s: c(comp) },
          { k: 'Plan time', v: plan[0], s: plan[1] }
        ];
        const notes = [];
        if (T === 'click') notes.push('Changes by hand are fast for one person, once. Nothing records <b>why</b>, staging and production move apart, and a rebuild after losing a region means guessing.');
        if (T === 'script') notes.push('Imperative scripts say <b>how</b> ("create subnet"), not <b>what</b> should exist. Run twice they fail or create duplicates, and they cannot work out a difference against reality.');
        if (code && L === 'mono') notes.push('One state file means one lock, slow plans, and an apply that can touch the database while you only meant to change DNS. Split by environment and component.');
        if (code && L === 'comp') notes.push('States per component must be wired together explicitly (outputs, data sources, or tools such as Terragrunt or Stacks). Keep the chain of dependencies short.');
        if (T === 'iac' && D === 'ignore') notes.push('Ignored drift is found at the next apply, which <b>undoes someone\'s emergency fix without warning</b>, often in the middle of a different change.');
        if (T === 'iac' && D === 'auto') notes.push('Automatic revert with plain Terraform means applies that nobody watches. Limit it to safe settings or run it as a reviewed pull request. Otherwise an emergency (break-glass) fix may be undone while the incident is still going on.');
        if (T === 'gitops') notes.push('A reconciler (Crossplane, a Kubernetes operator, or an automated apply loop) is a program that corrects drift continuously. Give it a pause switch for incidents.');
        if (!P) notes.push('Without policy as code, catching a public bucket or a login port open to the internet depends on a reviewer spotting one line in a 300-line plan.');
        let verdict;
        if (T === 'click') verdict = '❌ <b>Bad for production; acceptable only for a sandbox you will delete.</b> Changes by hand cannot be rebuilt or reviewed, and drift is built in. <b>To fix it:</b> choose declarative code in the first row.';
        else if (T === 'script') verdict = '⚠ <b>Better than clicking, still weak for long-lived infrastructure.</b> Without a state file and a plan you cannot see drift, or what a change will do before it happens. Fine for one-off operations. <b>To fix it:</b> choose declarative code.';
        else if (L === 'mono') verdict = '⚠ <b>Right tool, risky layout.</b> With one state for everything, every apply can touch the whole system, plans are slow and all teams queue on one lock. Acceptable only for a very small system. <b>To fix it:</b> split the state per environment, or per environment and component.';
        else if (effD === 'ignore') verdict = '⚠ <b>Bad for anything audited or security-sensitive.</b> Nobody checks whether the cloud still matches the code, so the code describes the past. <b>To fix it:</b> set the drift row to "detect and alert" (a scheduled <code>plan -detailed-exitcode</code>).';
        else if (P && L === 'comp' && effD !== 'ignore') verdict = '✅ <b>Good for a production system with several teams.</b> Small states, every plan checked by rules, and drift found or reverted quickly. This is the answer to give in an interview. The cost: more states to wire together and rules to maintain.';
        else if (!P) verdict = '👍 <b>Good for a small team; weak where rules must be proven.</b> The setup is sound, but catching a public bucket depends on a reviewer reading every plan line. <b>To improve it:</b> turn the policy row on.';
        else verdict = '👍 <b>Good for a small or medium system.</b> Reviewed plans, rule checks and a drift answer are all in place. <b>To improve it</b> as the system grows: one state per environment and component shrinks blast radius and plan time further.';
        const hide = [];
        if (!code) hide.push('state', 'mods', 'drift');
        if (!P) hide.push('opa');
        if (code && effD === 'ignore') hide.push('drift');
        const labels = {
          ci: { click: { label: 'Nothing', sub: 'no pipeline' }, script: { label: 'Script runner', sub: 'shell scripts' }, iac: { label: 'CI runner', sub: 'plan → policy → apply' }, gitops: { label: 'Reconciler', sub: 'continuous apply' } }[T],
          state: { label: 'State backend', sub: { mono: '1 state', env: '1 per env', comp: 'per env × comp' }[L] },
          drift: { label: effD === 'auto' ? 'Auto-revert' : 'Drift check', sub: effD === 'auto' ? 'reconcile loop' : 'scheduled plan' }
        };
        const flow = T === 'click' ? ['console>res'] : ['dev>git', 'git>ci'];
        if (code) flow.push('ci>state', P ? 'opa>ci' : 'mods>ci', 'ci>cloud', 'cloud>res');
        else if (T === 'script') flow.push('ci>cloud', 'cloud>res');
        if (code && effD !== 'ignore') flow.push('drift>cloud', effD === 'auto' ? 'drift>state' : 'drift>git');
        const badges = {};
        if (code) badges.state = [{ mono: '1 lock, 6k res', env: '3 states', comp: '24 states' }[L], L === 'mono' ? 'err' : 'ok'];
        if (P) badges.opa = ['deny public', 'ok'];
        if (!code) badges.res = ['snowflake', 'err'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          err: T === 'click' ? ['res'] : [], warn: code && L === 'mono' ? ['state'] : [],
          hot: code && L === 'mono' ? ['ci'] : [], ok: code && P && L !== 'mono' ? ['res'] : []
        };
      }
    },

    widget: {
      title: 'Plan / apply simulator: drift, locks and replacements',
      caption: 'Each row is one cloud resource. The three columns show what the <b>code</b> says, what the <b>state</b> file remembers, and what really exists in the <b>cloud</b>. All three should be equal. A red box means the cloud differs from the code (drift). An amber box means the state file is out of date.<br><br><b>Try this order.</b> 1) Press <b>Change by hand</b>: one cloud value turns red, and the state still shows the old value. 2) Press <b>Plan</b>: it prints the difference and exit code 2. 3) Press <b>Apply</b> to put the cloud back to the code (right for an unwanted change, such as an open port), or <b>Codify</b> to make the code follow the cloud (right only when the change was wanted). 4) Turn <b>Locking off</b> and press <b>Two people apply at once</b>: one update is lost and a resource is left that no state knows. Repeat with locking on. 5) Press <b>Code change: resize server</b>, then Plan and Apply, once with updates <b>in place</b> (about 60 s of downtime) and once with <b>replace</b> (none). The log says after each action whether the result is right or a problem.'
    },

    realWorld: {
      intro: 'The ideas are older than the tools: Fowler\'s 2012 bliki entries named the problem, and the tools since have mostly changed where state lives and how drift is found.',
      timeline: [
        { when: '2012–13', who: 'Martin Fowler / Kief Morris', title: 'Snowflake, Phoenix and Immutable servers', text: 'A <b>snowflake server</b> is hand-tuned until nobody can reproduce it. A <b>phoenix server</b> is burned down and rebuilt regularly to fight <b>configuration drift</b>, "ad-hoc changes to a systems configuration that go unrecorded". The <b>immutable server</b> (2013) is the logical end: never modify a deployed server, only replace it.', src: 0 },
        { when: '2016', who: 'Randy Bias', title: 'The history of pets vs cattle', text: 'Bias credits the analogy to Microsoft\'s Bill Baker and clarifies the point is <b>disposability</b>: pets are unique and nursed back to health, cattle are interchangeable and replaced. Common misreading: it is not "stateless vs stateful".', src: 3 },
        { when: 'Nov 2018', who: 'AWS', title: 'CloudFormation drift detection', text: 'CloudFormation added detection of configuration changes made to stack resources <b>outside CloudFormation</b> (console, CLI, SDKs), reporting each resource as in sync or modified, plus an AWS Config rule to check stacks for drift.', src: 4 },
        { when: '2021–23', who: 'HashiCorp', title: 'moved, import and test as first-class language', text: '<code>moved</code> blocks (Terraform 1.1) let you refactor addresses without destroy/create. Terraform 1.5 added config-driven <code>import</code> blocks with <code>-generate-config-out</code>, and 1.6 shipped the <code>terraform test</code> framework for HCL unit and integration tests.', src: 6 },
        { when: 'Aug 2023', who: 'HashiCorp', title: 'Terraform moves to the Business Source License', text: 'On 10 August 2023 HashiCorp announced future releases of Terraform and its other products would use <b>BSL 1.1</b> instead of MPL 2.0. The BSL is source-available, not an OSI open-source licence; it restricts offering competing products.', src: 8 },
        { when: 'Sept 2023 → Jan 2024', who: 'Linux Foundation', title: 'OpenTofu fork, then GA', text: 'After the OpenTF manifesto, the Linux Foundation launched <b>OpenTofu</b> as an open-source Terraform alternative (20 Sept 2023). OpenTofu 1.6 went GA on 10 January 2024 as a drop-in replacement for Terraform 1.6; later releases added features such as client-side state encryption.', src: 9 },
        { when: '2024–25', who: 'HashiCorp', title: 'S3 native state locking', text: 'S3 backend locking via <code>use_lockfile = true</code> arrived as experimental in Terraform 1.10 and GA in 1.11, writing a lock file next to the state. The DynamoDB-based lock arguments are <b>deprecated</b>; both can be set during migration.', src: 10 },
        { when: 'ongoing', who: 'HashiCorp', title: 'HCP Terraform health assessments', text: 'HCP Terraform runs periodic <b>drift detection</b> and continuous validation per workspace. It only covers resources and attributes Terraform manages: a hand-made resource nobody imported is invisible to it.', src: 11 },
        { when: 'Oct–Nov 2025', who: 'CNCF', title: 'Crossplane graduates', text: 'Crossplane, a Kubernetes-based control plane that <b>continuously reconciles</b> cloud resources (no plan/apply step), moved to CNCF Graduated status. Pulumi takes another route: general-purpose languages (TypeScript, Python, Go, .NET, Java) with an on-demand preview/refresh.', src: 12 },
        { when: '2016 → 2025', who: 'Kief Morris (Thoughtworks)', title: 'Infrastructure as Code, 3rd edition', text: 'The standard book on the practice; the 3rd edition (O\'Reilly, 2025) widens from tools to how infrastructure design supports an organisation\'s goals: foundations, design and delivery.', src: 2 }
      ],
      lessons: [
        'Make the <b>pipeline the only writer</b>; humans get read-only plus logged break-glass.',
        'Run <b>plan on a schedule</b>; drift found in hours is a ticket, drift found at the next apply is an incident.',
        'Split <b>state by environment and component</b>; it bounds blast radius, plan time and lock contention.',
        'Prefer <b>replace over patch</b> for compute; keep data stores mutable but protected (<code>prevent_destroy</code>, backups).',
        'Licences are architecture: the 2023 BSL change made <b>tool choice</b> a build-vs-buy decision.'
      ],
      sources: [
        { title: 'Phoenix Server', url: 'https://www.martinfowler.com/bliki/PhoenixServer.html', pub: 'Martin Fowler, bliki (2012)' },
        { title: 'Immutable Server', url: 'https://martinfowler.com/bliki/ImmutableServer.html', pub: 'Kief Morris on martinfowler.com bliki (2013)' },
        { title: 'Infrastructure as Code, 3rd edition', url: 'https://www.thoughtworks.com/insights/books/infrastructure-as-code-3rd-ed', pub: 'Kief Morris, O\'Reilly / Thoughtworks (2025)' },
        { title: 'The History of Pets vs Cattle and How to Use the Analogy Properly', url: 'https://cloudscaling.com/blog/cloud-computing/the-history-of-pets-vs-cattle/', pub: 'Randy Bias, Cloudscaling (2016)' },
        { title: 'AWS CloudFormation Now Supports Drift Detection', url: 'https://aws.amazon.com/about-aws/whats-new/2018/11/aws-cloudformation-now-supports-drift-detection', pub: 'AWS What\'s New (Nov 2018)' },
        { title: 'Snowflake Server', url: 'https://martinfowler.com/bliki/SnowflakeServer.html', pub: 'Martin Fowler, bliki (2012)' },
        { title: 'Terraform 1.5 brings config-driven import and checks', url: 'https://hashicorp.com/ar/blog/terraform-1-5-brings-config-driven-import-and-checks', pub: 'HashiCorp blog (2023)' },
        { title: 'Terraform 1.6 adds a test framework for enhanced code validation', url: 'https://www.hashicorp.com/blog/terraform-1-6-adds-a-test-framework-for-enhanced-code-validation', pub: 'HashiCorp blog (2023)' },
        { title: 'The HashiCorp BSL move (coverage)', url: 'https://lwn.net/Articles/942346', pub: 'LWN.net (Aug 2023)' },
        { title: 'Linux Foundation Launches OpenTofu', url: 'https://www.linuxfoundation.org/press/announcing-opentofu', pub: 'Linux Foundation press release (Sept 2023)' },
        { title: 'Backend type: s3', url: 'https://developer.hashicorp.com/terraform/language/backend/s3', pub: 'HashiCorp Terraform docs' },
        { title: 'Health assessments (drift detection)', url: 'https://developer.hashicorp.com/terraform/enterprise/workspaces/health', pub: 'HashiCorp docs' },
        { title: 'CNCF announces graduation of Crossplane', url: 'https://www.cncf.io/announcements/2025/11/06/cloud-native-computing-foundation-announces-graduation-of-crossplane/', pub: 'CNCF (Nov 2025)' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Style', '<b>Declarative</b> (Terraform, CloudFormation): you write the end state, and the tool works out the difference.', '<b>Imperative</b> (command-line scripts, SDK calls): you write each step.', 'Declarative for long-lived infrastructure. Imperative only for one-off operations, or glue the tool cannot express.'],
        ['Language', '<b>Domain-specific language (DSL)</b> such as HCL or YAML: limited on purpose, so it is easy to review and check automatically.', '<b>General-purpose language</b> (Pulumi, CDK): loops, types, unit tests and full editor support.', 'A DSL when many teams must read each other\'s code. A general-purpose language when a platform team builds rich building blocks and already tests software well.'],
        ['Server lifecycle', '<b>Mutable</b>: patch servers in place (with a configuration management tool).', '<b>Immutable</b>: build a new image and replace the servers.', 'Immutable for servers that hold no data. Change-in-place, but through code, for data stores you cannot cheaply replace.'],
        ['State layout', '<b>Few large states</b>: little wiring between them.', '<b>Many small states</b>: one per environment and component.', 'Split by owner and by how often things change, once plans take more than about 2 minutes or teams queue for the lock (<em>rule of thumb</em>).'],
        ['Drift response', '<b>Revert</b>: the code wins. Apply it again.', '<b>Codify</b>: the change was right. Update the code.', 'Revert by default, and always for security changes. Codify when the change was a deliberate, approved fix.'],
        ['Engine', '<b>Run on demand</b> (Terraform, OpenTofu, Pulumi).', '<b>Correct continuously</b> (Crossplane, Kubernetes operators).', 'Continuous correction when you already run Kubernetes as your control system and want drift fixed automatically. On demand when you want an explicit plan that people review.']
      ]
    },
    failures: [
      { f: 'Unnoticed drift from emergency fixes in the console', detect: 'The scheduled <code>plan -detailed-exitcode</code> returns 2. CloudTrail (the AWS log of every API call) shows changes not made by the pipeline\'s role.', fix: 'Revert or codify within an agreed time, written down as a service level agreement (SLA). Allow console changes only through break-glass roles, with alerts.' },
      { f: 'Two applies at once corrupt the state', detect: 'Resources exist that no state knows about (orphans). The state serial jumps, or Terraform reports a lineage mismatch.', fix: 'A remote backend with locking that cannot be turned off. Applies only from the pipeline, one job per state. Bring orphans back with <code>import</code> blocks.' },
      { f: 'Secrets leaked through the state file', detect: 'A secret scanner finds them in state buckets. Database passwords are visible in <code>terraform show</code>.', fix: 'Encrypt the state and restrict who can read it. Let the database manage its own password (for example a managed master password), or use ephemeral values, so secrets never pass through Terraform.' },
      { f: 'A data store destroyed by accident', detect: 'The plan shows <code>-/+</code> (replace) or <code>-</code> (destroy) on a database or bucket. A policy rule flags deletes.', fix: 'Set <code>prevent_destroy</code> and the resource\'s own deletion protection. Require a second approver for any delete. Test backups by restoring them.' },
      { f: 'One giant state: slow plans and a huge blast radius', detect: 'Plans take longer and longer. The cloud API slows down (throttles) the calls. Pipelines wait for the lock.', fix: 'Split by environment and component, using <code>removed</code> + <code>import</code> or state moves. Connect the parts through outputs.' },
      { f: 'Environments drift apart (copy-pasted folders)', detect: 'Comparing the development, staging and production folders shows more than different inputs.', fix: 'One versioned module per component, a thin top-level folder per environment, and the same module version promoted from one environment to the next.' },
    ],

    interview: [
      { q: 'Declarative vs imperative infrastructure: what is the difference and why does it matter?', a: '<p><b>Declarative</b> code states the end result ("this bucket exists, versioned, private"). The tool reads reality, computes a diff and applies only what is missing. Running it twice changes nothing: it is <b>idempotent</b>.</p><p><b>Imperative</b> code lists steps ("create bucket, enable versioning"). It has no memory of what exists, so running it again fails or creates duplicates, and it cannot show what a change will do.</p><p>A common misreading: Pulumi and the AWS Cloud Development Kit (CDK) use imperative languages but a <b>declarative engine</b>. The program builds a graph of the desired state, and the engine compares that graph with reality.</p>', lvl: 'core' },
      { q: 'What is the Terraform state file for, and how do you store it in a team?', a: '<p>State maps each resource address in code to a <b>real ID</b> and its last known attributes. Terraform needs it to know what it owns, to compute diffs, and to order deletes.</p><p>In a team: a <b>remote backend</b> (Amazon S3, Google Cloud Storage (GCS), azurerm, or HashiCorp Cloud Platform (HCP) Terraform) with <b>versioning</b>, <b>encryption</b>, restricted access and a <b>lock</b>. On S3 since Terraform 1.10/1.11 that is <code>use_lockfile = true</code>; the DynamoDB lock table is deprecated. One state per root module, and applies only from continuous integration (CI).</p>', fu: 'What do serial and lineage protect against?', lvl: 'core' },
      { q: 'What is configuration drift, and how do you detect it?', a: '<p>Drift is any difference between desired state (code) and real infrastructure. Fowler\'s 2012 Phoenix Server entry calls it "ad-hoc changes to a systems configuration that go unrecorded". Causes: console clicks, emergency hotfixes, other tools or autoscalers changing the same settings, and provider defaults changing.</p><p>Detect: run <code>terraform plan -detailed-exitcode</code> (or <code>-refresh-only</code>) on a schedule for each state. Exit 0 = clean, 2 = differences, 1 = error. Or use HashiCorp Cloud Platform (HCP) Terraform health assessments, CloudFormation drift detection, or a tool that corrects continuously. Pair it with CloudTrail, the AWS log of every API call, to find <b>who</b> made the change.</p>', fu: 'What can plan not see?', lvl: 'core' },
      { q: 'You found drift. Do you revert it or codify it?', a: '<p><b>Default is revert</b>: the code was reviewed, the click was not. Security-relevant drift (open ports, public access, identity and access management (IAM) permissions) is always reverted first and discussed after.</p><p><b>Codify</b> when the change was a correct, deliberate fix, e.g. a capacity bump during an incident. Open a pull request (PR) that matches reality, so the next plan is clean.</p><p>Either way, fix the cause: who could click, and why was the pipeline too slow for the hotfix?</p>', lvl: 'core' },
      { q: 'Mutable vs immutable infrastructure: explain phoenix servers and "cattle not pets".', a: '<p><b>Mutable</b>: servers are patched in place, and over time each becomes a unique <b>snowflake</b>. <b>Phoenix server</b> (Fowler, 2012): burn servers down and rebuild them from code regularly, so drift cannot build up. <b>Immutable server</b> (2013): never modify a deployed server, only replace it from a new image.</p><p>"Pets vs cattle" (Randy Bias, crediting Bill Baker): pets are unique and nursed back to health, cattle are identical and replaced. The point is <b>disposability</b>, not statelessness: databases still need care, so keep data stores mutable but codified and protected.</p>', lvl: 'core' },
      { q: 'How do you lay out state for 3 environments and 10 teams?', a: '<ul><li>One <b>module</b> per component (network, data, service), versioned in a registry.</li><li>One <b>root module and state per environment × component</b>, e.g. <code>prod/network</code>, <code>prod/data</code>, owned by one team each.</li><li>Connect states through outputs and data sources, never by two states writing the same thing. Keep the chain of dependencies short (network → data → app).</li><li>Promote the same module version from development to staging to production.</li></ul><p>Terraform command-line (CLI) workspaces are fine for identical short-lived copies. Separate root folders and backends per environment give stronger isolation: different credentials and different approvers.</p>', fu: 'When are command-line (CLI) workspaces the right choice?', lvl: 'deep' },
      { q: 'How do you refactor or adopt existing resources without destroying them?', a: '<p><b>Rename, or move into a module</b>: a <code>moved</code> block (Terraform 1.1+) tells plan the address changed, so it updates the state instead of destroying and recreating the resource.</p><p><b>Adopt resources made by hand in the console</b>: an <code>import</code> block (1.5+) plus <code>terraform plan -generate-config-out=gen.tf</code> drafts the config; review until the plan shows no changes.</p><p><b>Move across states</b>: <code>removed { lifecycle { destroy = false } }</code> in the old root and <code>import</code> in the new one.</p>', lvl: 'deep' },
      { q: 'How do you keep secrets out of Terraform state?', a: '<p>The state stores every attribute in plain JSON, including any database password you passed in. So <b>do not pass secrets through Terraform</b>. Let the service create and keep them (for example the managed master password of Amazon Relational Database Service (RDS), kept in Secrets Manager), or have the app read them from Vault at runtime.</p><p>Where it cannot be avoided: encrypt the state, restrict who can read it, mark values <code>sensitive</code> (this hides them in output only, not in the state), and use ephemeral values where your version supports them. OpenTofu adds client-side state encryption.</p>', lvl: 'deep' },
      { q: 'Where does policy as code fit, and which tools would you use?', a: '<p>Between plan and apply. Convert the plan to JSON (<code>terraform show -json</code>) and evaluate rules: no public buckets, no 0.0.0.0/0 on admin ports, encryption on, tags present, instance types allowed.</p><p>Tools: <b>OPA / Conftest</b> (Rego, tool-agnostic), <b>Sentinel</b> (HCP Terraform / Enterprise), <b>Checkov</b> or similar static scanners on the code. Start in advisory mode (warn only), then make violations fail the build. Add guardrails in the cloud too (service control policies (SCPs), S3 Block Public Access), because infrastructure as code (IaC) is not the only thing that writes to the cloud.</p>', lvl: 'core' },
      { q: 'Terraform, OpenTofu, Pulumi, CDK or Crossplane: how do you choose?', a: '<ul><li><b>Terraform</b>: the biggest set of providers. Its Business Source License (BSL), used since August 2023, matters if you build a competing product.</li><li><b>OpenTofu</b>: the fork under the open-source Mozilla Public License (MPL), run by the Linux Foundation. A drop-in replacement at the 1.6 fork point, with open governance.</li><li><b>Pulumi / AWS Cloud Development Kit (CDK)</b>: general-purpose languages and unit tests. CDK generates CloudFormation and works only on Amazon Web Services (AWS).</li><li><b>CloudFormation</b>: AWS-managed state and rollbacks, no state file to run.</li><li><b>Crossplane</b>: Kubernetes control plane with continuous reconciliation; worth it if you already run a platform on Kubernetes.</li></ul><p>Decide on team skills, clouds, governance and licence, as a <a href="build-vs-buy.html">build vs buy</a> decision; switching later is a migration.</p>', lvl: 'core' },
      { q: 'How would you test infrastructure code?', a: '<ul><li><b>Static checks</b>: <code>fmt</code>, <code>validate</code>, tflint, Checkov or Conftest on every pull request (PR).</li><li><b>Close to unit tests</b>: <code>terraform test</code> (1.6+) with <code>command = plan</code> and mocked providers, to check module logic cheaply.</li><li><b>Integration</b>: <code>terraform test</code> with a real apply in a sandbox account, or <b>Terratest</b> (Go), which deploys, probes (over HTTP or Secure Shell (SSH)) and destroys.</li><li><b>Production</b>: the drift check is a continuous test that reality still matches code.</li></ul>', lvl: 'deep' },
      { q: 'Tell me about a time you moved a team off click-ops onto IaC.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: about 400 Amazon Web Services (AWS) resources made by hand. Staging differed from production, and an audit found an open firewall rule (security group). <b>Task</b>: get to reviewed, reproducible infrastructure without freezing changes. <b>Action</b>: imported production one component at a time with <code>import</code> blocks until plans showed no changes. Split the state per environment and component. Made continuous integration (CI) the only writer, logging in through OpenID Connect (OIDC) instead of stored keys. Added a nightly drift check and Conftest rules, and kept a logged break-glass role. <b>Result</b>: a full staging rebuild from code in about two hours, drift tickets down from several a week to one or two a month, and the next audit traced every change to a pull request (PR).</p>', lvl: 'core' }
    ],

    code: [
      {
        title: 'Terraform: root module with S3 native locking + versioned module', lang: 'bash',
        code: `# envs/prod/data/main.tf  (Terraform >= 1.11; OpenTofu also supports use_lockfile)
terraform {
  required_version = ">= 1.11"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
  backend "s3" {
    bucket       = "acme-tfstate-prod"          # versioned, encrypted, private bucket
    key          = "prod/data/terraform.tfstate" # one state per env x component
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true   # writes prod/data/terraform.tfstate.tflock (S3 conditional write)
    # dynamodb_table = "tf-locks"  # deprecated; set both only while migrating
  }
}

provider "aws" {
  region = "eu-west-1"
  default_tags { tags = { env = "prod", owner = "team-data", managed_by = "terraform" } }
}

module "orders_db" {
  source  = "app.terraform.io/acme/postgres/aws"   # private registry, pinned
  version = "1.5.2"
  name             = "orders"
  instance_class   = "db.r6g.large"
  multi_az         = true
  manage_password  = true    # RDS keeps it in Secrets Manager: never in state
  network          = data.terraform_remote_state.network.outputs.private_subnets
}

moved {                       # refactor without destroy/create
  from = aws_db_instance.orders
  to   = module.orders_db.aws_db_instance.this
}`,
        note: '<code>use_lockfile</code> was experimental in 1.10 and GA in 1.11. Inside the module, put <code>lifecycle { prevent_destroy = true }</code> and <code>deletion_protection = true</code> on the database. Reading another state via <code>terraform_remote_state</code> needs read access to that bucket; an SSM parameter or data source lookup keeps teams more decoupled.'
      },
      {
        title: 'GitHub Actions: nightly drift check with -detailed-exitcode', lang: 'yaml',
        code: `name: drift-check
on:
  schedule: [{ cron: "17 3 * * *" }]   # nightly, off the hour
  workflow_dispatch:
permissions: { id-token: write, contents: read, issues: write }
jobs:
  plan:
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix: { stack: [prod/network, prod/data, prod/app] }
    steps:
      - uses: actions/checkout@v4
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: "arn:aws:iam::123456789012:role/tf-readonly", aws-region: eu-west-1 }
      - uses: hashicorp/setup-terraform@v3
        with: { terraform_wrapper: false }   # wrapper would hide exit code 2
      - name: plan
        working-directory: envs/\${{ matrix.stack }}
        run: |
          terraform init -input=false
          set +e
          terraform plan -input=false -lock=false -detailed-exitcode -no-color > plan.txt
          code=$?
          set -e
          echo "exit=$code"
          if [ "$code" -eq 1 ]; then exit 1; fi           # real error
          if [ "$code" -eq 2 ]; then
            gh issue create --title "Drift in \${{ matrix.stack }}" \\
              --label drift --body "$(tail -c 60000 plan.txt)"
          fi
        env: { GH_TOKEN: "\${{ github.token }}" }`,
        note: 'Exit 0 = no changes, 1 = error, 2 = changes present. Exit 2 also fires for <b>unapplied merged code</b>, not only drift; <code>plan -refresh-only -detailed-exitcode</code> isolates changes made outside Terraform. <code>-lock=false</code> is safe here because a read-only plan writes no state.'
      },
      {
        title: 'OPA / Conftest (Rego v1): deny public S3 buckets in the plan', lang: 'js',
        code: `# policy/s3_public.rego
# terraform show -json tfplan > plan.json && conftest test plan.json
package main

import rego.v1

changes contains rc if {
  some rc in input.resource_changes
  some a in rc.change.actions
  a in {"create", "update"}
}

deny contains msg if {
  some rc in changes
  rc.type == "aws_s3_bucket_acl"
  rc.change.after.acl in {"public-read", "public-read-write"}
  msg := sprintf("%s: public ACL '%s' is not allowed", [rc.address, rc.change.after.acl])
}

deny contains msg if {
  some rc in changes
  rc.type == "aws_s3_bucket_public_access_block"
  some flag in ["block_public_acls", "block_public_policy",
                "ignore_public_acls", "restrict_public_buckets"]
  rc.change.after[flag] == false
  msg := sprintf("%s: %s must be true", [rc.address, flag])
}

warn contains msg if {
  some rc in changes
  rc.type == "aws_s3_bucket"
  not rc.change.after.tags.owner
  msg := sprintf("%s: missing 'owner' tag", [rc.address])
}`,
        note: 'Uses OPA 1.0 syntax (<code>contains</code> / <code>if</code>); older examples write <code>deny[msg] { … }</code>. A bucket with <b>no</b> public access block resource at all is not caught here: pair the rule with account-level S3 Block Public Access, which also stops console clicks.'
      }
    ],

    related: ['gitops', 'twelve-factor', 'platform-engineering', 'secrets-kms', 'build-vs-buy', 'devsecops']
  });

  function ctxNum(n) { return n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k' : String(Math.round(n)); }

  const a = SD.data ? SD.data.architecture : null;   // SD.data is set by the page engine; absent in static checks
  if (a) SD.data.knobs.diagram = { title: a.title, nodes: a.nodes, edges: a.edges };
})();
