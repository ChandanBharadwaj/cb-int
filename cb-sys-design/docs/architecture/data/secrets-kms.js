SD.register({
  slug: 'secrets-kms',
  domain: 7,
  title: 'Secrets & Key Management',
  examples: 'Vault, AWS KMS, HSM',
  tagline: 'Keep passwords and keys <b>out of code</b>, give running programs <b>short-lived credentials</b> they never have to store, and encrypt data with <b>data keys that are themselves locked by a master key</b> that never leaves the key management service (KMS).',
  tldr: {
    problem: 'Every service needs database passwords, API keys and encryption keys. When they are pasted into code, <code>.env</code> files or the logs of the build system called continuous integration (CI), they leak, they stay valid for years, and nobody knows who else has a copy.',
    idea: 'Four parts. Store secrets in a <b>secrets manager</b>, a service built for that (Vault, AWS Secrets Manager, Secret Manager on Google Cloud Platform (GCP), Azure Key Vault). Let each program log in to it with its <b>identity</b>, which the platform vouches for, instead of with yet another stored key. Prefer <b>dynamic credentials</b>: created on request for one program and deleted after a set time (a lease). And encrypt data with <b>envelope encryption</b>: a data encryption key (<b>DEK</b>) encrypts the data, and a key encryption key (<b>KEK</b>), which stays inside a key management service (KMS) or a hardware security module (HSM), encrypts the DEK.',
    insight: 'In an interview say: "No long-lived secrets that sit in a file. Workloads log in with their platform identity. They get dynamic credentials with a time to live (TTL), the time after which the credential stops working. Data uses envelope encryption with a KMS, so changing or cancelling the master key touches 32-byte DEKs, not terabytes of data. And there is a practised plan for the leak that will still happen: revoke, rotate, audit."',
    numbers: [
      { v: '12.8 M', l: 'new secrets leaked on public GitHub in 2023, +28% on 2022 (GitGuardian, 2024)' },
      { v: '> 90%', l: 'of those leaked secrets still valid 5 days later (GitGuardian, 2024)' },
      { v: '~5 years', l: 'Toyota T-Connect access key sat in a public GitHub repo, Dec 2017 to Sep 2022' }
    ]
  },

  intro: {
    what: 'A <b>secret</b> is any value that grants access: a database password, an API key, a cloud access key, the private key of a certificate. Programs need secrets all the time. To read from the database, the orders service must present a password. The question is where that password lives.<br><br>The easy answer is a config file or the source code. Such a secret is <b>static</b>: it stays the same until a person changes it, often for years. It gets copied to every laptop, every build and every backup. When one copy leaks, an attacker can use it for as long as it stays valid, and you cannot tell which copy leaked.<br><br><b>Secrets management</b> fixes this in three steps. First, a <b>secrets manager</b> is the one place secrets are stored, encrypted, with a rule for who may read each one and a log of every read. Second, a program proves who it is with a <b>workload identity</b>: a short-lived token that the platform (Kubernetes or the cloud) signs for it. So the program needs no password to fetch its passwords. Third, the manager hands out <b>dynamic credentials</b>: it creates a new database user for this one program, valid for a short time called a <b>lease</b>, and deletes it afterwards. Changing a secret for a new one is called <b>rotation</b>; a one-hour lease is rotation every hour, done by a machine.<br><br><b>Key management</b> is the same job for encryption keys. A key management service (<b>KMS</b>) keeps master keys inside tamper-resistant hardware, a hardware security module (<b>HSM</b>). The key cannot be copied out. You send a small piece of data in, and get it back encrypted or decrypted.<br><br>You do not send all your data to the KMS. You use <b>envelope encryption</b>. Each record is encrypted with its own small key, the data encryption key (<b>DEK</b>). The DEK is then encrypted ("<b>wrapped</b>") by the master key, called the key encryption key (<b>KEK</b>), and the wrapped DEK is stored next to the record. To read, you ask the KMS to unwrap the DEK. Replacing the master key then means re-wrapping the small DEKs, not re-encrypting the data.<br><br>The main idea: <b>assume a secret will leak one day</b>. Design so that the leaked secret works for an hour, opens one thing, and leaves a trace in a log.',
    analogy: {
      icon: '🏦',
      title: 'Bank safe-deposit boxes and a vault master key',
      text: 'Each customer box has its own key (a <b>data key</b>). Those box keys are kept in a cabinet locked with the bank\'s <b>master key</b>, which never leaves the vault room (the <b>KMS</b>). Changing the master key means re-locking the small cabinet, not re-locking every box. Visitors get a <b>day pass</b> (a dynamic credential) at the desk after showing ID, rather than copying a permanent key. The analogy breaks in one place: a copied digital key leaves no trace, so you only know it leaked if you look.'
    },
    problem: 'A developer commits <code>AWS_SECRET_ACCESS_KEY=...</code>, a long-lived cloud access key, to a repository "just for the demo". Later the repository is made public.<br><br>Automated bots scan GitHub for strings that look like keys, and find this one within minutes. The key is static, so it still works months later, because nobody has changed it. The attacker uses it like the real application would, so nothing looks unusual.<br><br>When the leak is finally noticed, there is a second problem. Ten services use the same key, and nobody can say which ten. Changing the key will break all of them at once, so the change is put off.<br><br><b>How do apps get the credentials they need without anyone storing a long-lived copy, and how do we limit the damage when one leaks anyway?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Password in the code',
        text: 'The database password sits in <code>application.yml</code> or a <code>.env</code> file. Every deploy has it, every developer laptop has it, and the build log prints it when a step fails. It is simple and it works on day one. <b>This works until</b> any one of those copies gets out: a public fork, a stolen laptop, a shared log.',
        scene: {
          nodes: [
            { id: 'dev', label: 'Developer', sub: 'commits .env', kind: 'person', at: [70, 0] },
            { id: 'repo', label: 'Git repo', sub: 'DB_PASS=hunter2', kind: 'store', at: [210, 110] },
            { id: 'app', label: 'Orders app', sub: 'reads the file', kind: 'service', at: [350, 220] },
            { id: 'db', label: 'Database', sub: 'same password', kind: 'store', at: [70, 220] }
          ],
          edges: [{ from: 'dev', to: 'repo' }, { from: 'repo', to: 'app' }, { from: 'app', to: 'db' }],
          flow: ['dev>repo', 'repo>app', 'app>db']
        }
      },
      {
        stage: 'breaks',
        title: 'One leak, years of access',
        text: 'The repository is forked or made public, or a laptop is stolen. The password is <b>valid for ever</b> and shared by many apps. Changing it means a coordinated outage, so nobody does. An attacker logs in as the app, and nothing looks unusual. <b>This is the problem:</b> one leaked copy gives years of access, and you can neither see it nor cancel it cheaply.',
        scene: {
          nodes: [
            { id: 'dev', label: 'Developer', sub: 'public fork', kind: 'person', at: [70, 0] },
            { id: 'repo', label: 'Git repo', sub: 'scraped by bots', kind: 'store', at: [210, 110] },
            { id: 'atk', label: 'Attacker', sub: 'valid password', kind: 'external', at: [350, 0] },
            { id: 'app', label: 'Orders app', sub: 'cannot rotate', kind: 'service', at: [350, 220] },
            { id: 'db', label: 'Database', sub: 'dumped', kind: 'store', at: [70, 220] }
          ],
          edges: [{ from: 'dev', to: 'repo' }, { from: 'repo', to: 'atk' }, { from: 'atk', to: 'db', dashed: true }, { from: 'app', to: 'db' }],
          flow: ['dev>repo', 'repo>atk', 'atk>db'],
          err: ['repo', 'db'],
          badges: { atk: ['works for years', 'err'] }
        }
      },
      {
        stage: 'fix',
        title: 'Identity in, short-lived credential out',
        text: 'The app proves <b>what it is</b> with its platform identity (a Kubernetes service account token or a cloud role). The <b>secrets manager</b> creates a database user just for this app, valid for one hour, and deletes it afterwards. Nothing long-lived is stored anywhere, and every request is logged. <b>This is the fix because</b> a stolen credential is worth at most an hour and opens one app only. For a third-party API key that cannot be created on demand, <b>choose instead</b> a stored secret with automatic rotation.',
        scene: {
          nodes: [
            { id: 'app', label: 'Orders app', sub: 'pod identity', kind: 'service', at: [70, 0] },
            { id: 'vault', label: 'Secrets manager', sub: 'Vault / cloud', kind: 'policy', at: [350, 0] },
            { id: 'db', label: 'Database', sub: 'user v-orders-x7', kind: 'store', at: [210, 220] },
            { id: 'audit', label: 'Audit log', sub: 'who got what', kind: 'store', at: [350, 220] }
          ],
          edges: [{ from: 'app', to: 'vault', bidi: true }, { from: 'vault', to: 'db' }, { from: 'app', to: 'db' }, { from: 'vault', to: 'audit' }],
          flow: ['app>vault', 'vault>db', 'vault>app', 'app>db', 'vault>audit'],
          ok: ['vault', 'db'],
          badges: { app: ['TTL 1 h', 'ok'] }
        }
      }
    ],
    usedBy: ['HashiCorp Vault / OpenBao', 'AWS Secrets Manager and AWS KMS', 'Google Cloud Secret Manager and Cloud KMS', 'Azure Key Vault', 'Kubernetes External Secrets Operator', 'GitHub secret scanning and push protection'],
    whenToUse: [
      'Any service that talks to a database, a cloud API or a third party with a credential',
      'Regulated data (cards, health, personal data) that must be encrypted with keys you can rotate, audit and destroy',
      'Many teams and environments, where "who has the prod password?" has no answer today'
    ],
    whenNot: [
      'Authenticating users and delegating access to apps: that is <a href="iam-oauth-oidc.html">Identity &amp; Access: OAuth, OIDC, JWT</a>',
      'Non-sensitive configuration (feature flags, URLs, timeouts): keep it in plain config, see <a href="twelve-factor.html">The Twelve-Factor App</a>',
      'Network-level identity between workloads, such as certificates that both sides present (mutual TLS, where TLS (Transport Layer Security) is the protocol behind HTTPS) and the SPIFFE (Secure Production Identity Framework for Everyone) identity standard: see <a href="zero-trust.html">Zero Trust Architecture</a>'
    ],
    glossary: [
      { term: 'Secret / credential', def: 'A value that grants access: a password, an API key, a token, a private key. "Credential" means the same thing here.' },
      { term: 'Static secret', def: 'A secret that stays the same until someone changes it. The opposite of a dynamic secret.' },
      { term: 'Secrets manager', def: 'A service that stores secrets encrypted, hands them out after checking who is asking and whether the rules allow it, keeps old versions, and logs every read.' },
      { term: 'Rotation', def: 'Replacing a secret or key with a new one, so that a copy stolen earlier stops working.' },
      { term: 'Revoke', def: 'Cancelling a credential at the system that accepts it, so that it stops working at once. Deleting the file that contained it does not revoke it.' },
      { term: 'Dynamic secret', def: 'A credential created on request for one client (for example a new database (DB) user) that expires and is deleted when its lease ends.' },
      { term: 'Lease / TTL', def: 'The lease is the lifetime attached to a dynamic secret; its length is the time to live (TTL). The client may renew it up to a maximum. When it ends or is revoked, the credential is destroyed.' },
      { term: 'Workload identity', def: 'An identity that the platform issues to a running program (a pod or a virtual machine) as a short-lived signed token. It is exchanged for short-lived credentials. Cloud names: IRSA (IAM Roles for Service Accounts, where IAM is the AWS identity and access management system) and EKS (Elastic Kubernetes Service) Pod Identity on AWS, GKE (Google Kubernetes Engine) Workload Identity on Google Cloud.' },
      { term: 'Secret zero', def: 'The problem that a program needs a first secret to log in to the secrets manager. Workload identity solves it: the platform vouches for the program, so nothing is stored.' },
      { term: 'KMS', def: 'Key management service: holds master keys inside HSMs and performs encrypt, decrypt and generate-data-key operations without ever giving the key out.' },
      { term: 'HSM', def: 'Hardware security module: tamper-resistant hardware that creates and uses keys. It is tested against the US standard FIPS (Federal Information Processing Standards) 140-2 or 140-3.' },
      { term: 'DEK / KEK', def: 'Data encryption key (encrypts the data) and key encryption key (encrypts, or "wraps", the DEK). Envelope encryption uses both.' },
      { term: 'Envelope encryption / wrap', def: 'Encrypt the data with a DEK, then encrypt ("wrap") the DEK with a KEK and store the wrapped DEK next to the data. Unwrapping is the reverse.' },
      { term: 'AES-256-GCM', def: 'The usual cipher for the data itself: the Advanced Encryption Standard (AES) with a 256-bit key, in a mode (GCM) that also detects any change to the data.' },
      { term: 'TDE', def: 'Transparent data encryption: the database or disk encrypts its files by itself. It protects a stolen disk or backup, not a query by someone who is logged in.' },
      { term: 'Role-based access control (RBAC)', def: 'Rules that say which user or program may do what, for example who may read Secrets in Kubernetes.' },
      { term: 'OIDC / JWT', def: 'OpenID Connect (OIDC) is a standard for proving identity with a signed token. The token format is a JSON Web Token (JWT).' },
      { term: 'Crypto-shredding', def: 'Making data permanently unreadable by destroying the key that encrypts it, instead of finding and deleting every copy.' }
    ]
  },

  requirements: {
    functional: [
    '<b>No secrets in code, images, env files or CI logs</b>; scan every commit and block pushes that contain one',
    'One <b>secrets manager</b> as the single place that is right, with a policy per app and with versions',
    'Workloads log in with <b>workload identity</b> (a Kubernetes service account, or a role in the cloud identity and access management (IAM) system), not with a stored first key',
    'Prefer <b>dynamic credentials with a lease</b>; static secrets get <b>automatic rotation</b>',
    '<b>Envelope encryption</b>: a DEK per object or per tenant, and KEKs that never leave the KMS or HSM',
    'A written <b>leak plan</b>: revoke, rotate, check the logs for what the secret was used for, then find the root cause'
    ],
    nonFunctional: [
    'A leaked credential is usable for <b>no longer than its TTL</b>: minutes to hours, not years',
    'Time from noticing a leak to a revoked credential <b>&lt; 15 min</b> (<em>target, rule of thumb</em>)',
    '<b>100%</b> of secret reads and key uses are in an audit log with the identity of the caller',
    'Rotation causes <b>zero downtime</b>: two valid versions overlap during the switch',
    'A KMS call on every request adds <b>&lt; 10 ms</b> for 99% of requests (the 99th percentile, p99). Or avoid the call by keeping DEKs in memory for a short time (<em>estimate</em>)',
    'Keys in modules validated to <b>FIPS 140-2/140-3</b> where rules demand it: the Payment Card Industry Data Security Standard (PCI DSS), or FedRAMP, the US government cloud programme'
    ],
    outOfScope: [
    '<b>base64 in a Kubernetes Secret</b> treated as encryption. base64 is only a way of writing bytes as text; anyone can reverse it',
    'One shared "god" credential used by every service and every environment',
    'Writing your own cryptography, or one AES key for all data that can never be rotated',
    'Secrets passed as command-line arguments or printed in logs and stack traces',
    'Rotation "planned for next quarter" with no automation'
    ]
  },

  calculator: {
    intro: 'Two small models. <b>The first four inputs</b> are about rotation: how many stored (static) secrets you have, how often you replace them, and how much of that work is done by hand. Watch two outputs pull against each other: rotating more often shortens the time a leaked secret stays usable, and multiplies the work. <b>The last two inputs</b> are about envelope encryption: how many objects you encrypt, and how many objects share one data key (DEK). Sharing a key saves calls to the key service and widens the damage if that key leaks. <b>Try this:</b> lower the rotation interval from 90 to 30 days. The exposure drops from 45 to 15 days, and the manual hours triple. Then raise "rotations automated" to 100%.',
    inputs: [
      { id: 'secrets', label: 'Static secrets you have', help: 'Passwords and keys that stay the same until someone changes them. Fewer is better.', min: 10, max: 20000, value: 400, log: true },
      { id: 'days', label: 'Days between rotations', help: 'How often each secret is replaced by a new one. Shorter is safer and means more work.', min: 1, max: 365, value: 90, unit: 'days', log: true },
      { id: 'apps', label: 'Apps that use each secret', help: 'Every app that uses a secret must be updated when it changes. Fewer is better.', min: 1, max: 20, value: 3 },
      { id: 'mins', label: 'Minutes of manual work per app per rotation', help: 'Human time to update one app with the new secret. Lower is better.', min: 1, max: 120, value: 20, unit: 'min' },
      { id: 'auto', label: 'Share of rotations that are automated', help: 'Rotations done by a script or the secrets manager with no human work. Higher is better.', min: 0, max: 100, value: 40, unit: '%' },
      { id: 'objs', label: 'Objects encrypted per month (millions)', help: 'How many records or files you encrypt with envelope encryption each month.', min: 0.01, max: 10000, value: 50, log: true },
      { id: 'reuse', label: 'Objects that share one data key (DEK)', help: '1 means every object has its own key. A higher number means fewer KMS calls, and more objects exposed if one key leaks.', min: 1, max: 100000, value: 1000, log: true }
    ],
    outputs: [
      { label: 'Rotations per month', help: 'How many secret changes happen each month across all secrets.', f: (v) => v.secrets * 30 / v.days },
      { label: 'Manual rotation work per month', help: 'Hours people spend changing secrets by hand, and how many full-time people that is (full-time equivalent (FTE)). Lower is better.', fmt: 'raw', f: (v) => { const h = v.secrets * 30 / v.days * v.apps * v.mins * (1 - v.auto / 100) / 60; return (h < 10 ? h.toFixed(1) : Math.round(h).toLocaleString('en-US')) + ' h (' + (h / 140).toFixed(1) + ' FTE)'; } },
      { label: 'Average time a leaked secret stays usable if nobody notices', help: 'Half the rotation interval: on average the leak happens halfway between two rotations. Lower is better.', fmt: 'raw', f: (v) => (v.days / 2 < 1 ? Math.round(v.days * 12) + ' h' : (v.days / 2).toFixed(v.days < 20 ? 1 : 0) + ' days') },
      { label: 'KMS calls per month to create data keys (GenerateDataKey)', help: 'One call per new data key. Lower is cheaper and puts less load on the KMS.', f: (v) => Math.ceil(v.objs * 1e6 / v.reuse) },
      { label: 'KMS request cost per month (illustrative $0.03 / 10k)', help: 'What those calls cost at an example price. Lower is better.', fmt: 'raw', f: (v) => '$' + (Math.ceil(v.objs * 1e6 / v.reuse) / 1e4 * 0.03).toFixed(2) },
      { label: 'Objects an attacker can read with one leaked data key', help: 'The damage if one unwrapped DEK is stolen from memory. Lower is better; 1 is best.', f: (v) => v.reuse }
    ],
    note: '<b>How the numbers are worked out.</b> There are two models. <b>Rotation work</b> = secrets × apps per secret × minutes, once per interval, for the share that is not automated. A leak that nobody notices stays usable until the next rotation, on average <b>half the interval</b>. <b>Envelope encryption</b>: each new DEK costs one KMS call. Using one DEK for N objects divides the calls by N, but one leaked unwrapped DEK then exposes N objects. The $0.03 per 10,000 requests is an <em>illustrative</em> list price for symmetric KMS calls; check current pricing. 140 working hours per full-time person per month is an <em>estimate</em>. <b>What to notice:</b> halving the interval doubles the manual work. So short rotation is only realistic with automation, or with dynamic secrets, which need no rotation work at all.'
  },

  api: [
    { m: 'POLICY', p: 'vault policy: orders-app.hcl', d: '<code>path "database/creds/orders-rw" { capabilities = ["read"] }</code>. One policy per app. It is tied to the app\'s Kubernetes service account, so only that app can read this path.' },
    { m: 'POST', p: 'kms:GenerateDataKey', d: 'Asks the KMS for a new data key. Inputs: <code>KeyId</code> (the name of the KEK), <code>KeySpec=AES_256</code>, <code>EncryptionContext={"tenant":"acme"}</code>. Returns the DEK twice: as a <b>plaintext DEK</b> (use it, then wipe it from memory) and <b>encrypted under the KEK</b> (store this next to the data).' },
    { m: 'POST', p: 'kms:Decrypt / ReEncrypt', d: '<code>Decrypt</code> unwraps a stored DEK; the encryption context must be the same as when it was created. <code>ReEncrypt</code> wraps a DEK again under a new key inside the KMS, without ever showing the plaintext. This is the <b>re-wrap</b> step.' },
    { m: 'GET', p: 'database/creds/orders-rw', d: 'A Vault dynamic secret. Returns <code>username</code>, <code>password</code>, <code>lease_id</code>, <code>lease_duration</code>. Extend it with <code>sys/leases/renew</code>; cancel it with <code>sys/leases/revoke</code>.' },
    { m: 'YAML', p: 'EncryptionConfiguration (kube-apiserver)', d: 'Tells the Kubernetes API server to encrypt <code>secrets</code>: provider <code>kms</code> (apiVersion v2, plugin socket) first, then <code>identity</code> so old unencrypted data can still be read. After this, the cluster database (etcd) holds only envelope-encrypted Secrets.' },
    { m: 'DOC', p: 'Leaked-secret runbook', d: 'The written plan for a leak. Who is called, how to <b>revoke</b> (not just delete from Git), the order in which apps move to the new secret, which audit logs to search (CloudTrail, Vault audit), and who decides whether to tell customers.' }
  ],
  dataModel: [
    { name: 'secret (secrets manager)', store: 'Vault KV v2 / Secrets Manager', fields: [['path', 'prod/orders/stripe', 'pk'], ['version', 'int', 'pk'], ['value', 'encrypted blob'], ['created_by', 'identity'], ['rotation_lambda', 'arn nullable'], ['stage', 'AWSCURRENT | AWSPREVIOUS']], note: 'Two staged versions let consumers switch over with no downtime.' },
    { name: 'lease', store: 'Vault', fields: [['lease_id', 'database/creds/orders-rw/abc', 'pk'], ['issued_to', 'k8s sa orders/default', 'idx'], ['db_user', 'v-k8s-orders-x7Q'], ['ttl', '1h'], ['max_ttl', '24h'], ['expires_at', 'ts', 'idx']], note: 'Revoking the lease drops the DB user. <code>revoke -prefix</code> kills every credential a role issued.' },
    { name: 'encrypted_object', store: 'App DB / S3 object metadata', fields: [['object_id', 'uuid', 'pk'], ['ciphertext', 'AES-256-GCM bytes'], ['nonce', '12 bytes'], ['wrapped_dek', 'KMS CiphertextBlob'], ['kek_id', 'key ARN / version', 'idx'], ['enc_context', 'tenant=acme']], note: 'The wrapped DEK travels with the data. Rotating the KEK only rewrites <code>wrapped_dek</code>.' },
    { name: 'kms_key', store: 'KMS (in HSMs)', fields: [['key_id', 'uuid', 'pk'], ['alias', 'alias/orders-data', 'idx'], ['versions', 'key material v1..vN'], ['rotation', 'enabled, 365 d'], ['policy', 'who may Encrypt / Decrypt'], ['state', 'Enabled | Disabled | PendingDeletion']], note: 'Old versions stay for decrypt; new encryptions use the newest.' }
  ],

  architecture: {
    title: 'Workload identity, a secrets manager, dynamic credentials and envelope encryption',
    nodes: [
      { id: 'dev', label: 'Developer', sub: 'pushes code', kind: 'person', wide: [90, 0], tall: [70, 0], tip: 'Writes code. Never needs the production password: secrets are referenced by path, not value.' },
      { id: 'git', label: 'Git + scanner', sub: 'push protection', kind: 'store', wide: [290, 0], tall: [210, 0], tip: 'Secret scanning (GitHub push protection, gitleaks, GitGuardian) blocks commits containing key-shaped strings before they land.' },
      { id: 'ci', label: 'CI pipeline', sub: 'OIDC, no stored keys', kind: 'compute', wide: [490, 0], tall: [350, 0], tip: 'The build system (CI) logs in to the cloud and Vault with its own OpenID Connect (OIDC) token, a short-lived signed proof of identity (for example GitHub Actions OIDC), so there is no long-lived deploy key to leak from CI settings.' },
      { id: 'eso', label: 'ESO / CSI driver', sub: 'sync into the pod', kind: 'edge', wide: [690, 0], tall: [350, 210], tip: 'The External Secrets Operator (ESO) copies values into Kubernetes Secrets; the Secrets Store CSI driver mounts them as files without (by default) creating a Secret.' },
      { id: 'etcd', label: 'etcd', sub: 'KMS v2 encrypted', kind: 'store', wide: [890, 0], tall: [350, 315], tip: 'Kubernetes Secrets are only base64 in the API. Encryption at rest needs an EncryptionConfiguration with a KMS provider; access needs tight access rules (RBAC) on who may get or list secrets.' },
      { id: 'wi', label: 'Workload identity', sub: 'IRSA · Pod Identity', kind: 'policy', wide: [90, 110], tall: [70, 105], tip: 'The platform signs a short-lived identity token for the pod (a projected service account (SA) token). The AWS Security Token Service (STS), GCP or Vault exchange it for credentials. This solves "secret zero".' },
      { id: 'app', label: 'Orders service', sub: 'no stored secrets', kind: 'service', wide: [290, 110], tall: [210, 105], tip: 'Logs in with its identity, receives a leased DB credential, renews it, and asks KMS for data keys to encrypt records.' },
      { id: 'vault', label: 'Secrets manager', sub: 'Vault / cloud service', kind: 'policy', wide: [490, 110], tall: [350, 105], tip: 'Authenticates the workload, checks policy, issues dynamic credentials with leases or returns a static secret version. Its own storage is encrypted with a key from KMS (auto-unseal).' },
      { id: 'audit', label: 'Audit log', sub: 'Vault audit · CloudTrail', kind: 'store', wide: [890, 110], tall: [70, 315], tip: 'Every login, secret read, lease and KMS call, with caller identity. The first place you look after a leak: what did the key do?' },
      { id: 'db', label: 'Postgres', sub: 'per-lease users', kind: 'store', wide: [290, 220], tall: [70, 210], tip: 'Vault holds a privileged connection and creates a role per lease (VALID UNTIL the expiry), dropping it on revoke.' },
      { id: 'blob', label: 'Encrypted data', sub: 'ciphertext + wrapped DEK', kind: 'store', wide: [490, 220], tall: [210, 210], tip: 'Each record or object stores AES-GCM ciphertext, its nonce and the DEK wrapped by the KEK. Useless without a KMS Decrypt call.' },
      { id: 'kms', label: 'KMS / HSM', sub: 'KEK never leaves', kind: 'external', wide: [690, 220], tall: [210, 315], tip: 'AWS KMS, Cloud KMS, Azure Key Vault, or an on-prem HSM. Holds key-encryption keys with versions, enforces key policy, and is FIPS 140 validated.' }
    ],
    edges: [
      { from: 'dev', to: 'git' },
      { from: 'git', to: 'ci' },
      { from: 'ci', to: 'vault', dashed: true, label: 'OIDC' },
      { from: 'app', to: 'wi', bidi: true, label: 'SA token' },
      { from: 'app', to: 'vault', bidi: true, label: 'login' },
      { from: 'vault', to: 'db', label: 'CREATE ROLE' },
      { from: 'app', to: 'db' },
      { from: 'app', to: 'blob', bend: 0.25 },
      { from: 'app', to: 'kms', bend: 0.3 },
      { from: 'vault', to: 'kms', dashed: true },
      { from: 'vault', to: 'audit', bend: 0.15 },
      { from: 'eso', to: 'vault' },
      { from: 'eso', to: 'etcd' }
    ]
  },

  scenarios: [
    {
      id: 'dyn', title: 'App start: log in with identity, get a one-hour database user', tone: 'ok',
      steps: [
        { text: 'A new pod (a running copy of the app) starts with <b>no secret in its image or its environment</b>. Kubernetes gives it a short-lived <b>service account token</b>: a signed note, in JSON Web Token (JWT) format, that says "this is the orders app" and is valid for one audience only.', status: 'correct', flow: ['app>wi', 'wi>app'], badges: { wi: 'JWT · 1 h' } },
        { text: 'The app logs in to Vault (the secrets manager) with that token. Vault asks the cluster whether the token is real, then maps the service account <code>orders</code> to the policy <code>orders-app</code>. <b>This removes "secret zero"</b>: the app needed no stored password to reach its passwords.', status: 'fix', flow: ['app>vault'], ok: ['vault'], badges: { vault: ['policy orders-app', 'ok'] } },
        { text: 'The app reads <code>database/creds/orders-rw</code>. Vault runs <code>CREATE ROLE "v-orders-x7Q" ... VALID UNTIL</code> in Postgres. That creates a new database user with an end time. Vault returns the user name, the password and a <b>1-hour lease</b>.', status: 'correct', flow: ['vault>db', 'vault>app'], badges: { db: 'new user' } },
        { text: 'The app connects with a user that only this pod has. So the database log shows exactly which pod did what. Every step is also written to the <b>audit log</b>.', status: 'correct', flow: ['app>db', 'vault>audit'], ok: ['db', 'audit'] },
        { text: 'Before the hour ends, the app <b>renews</b> the lease (up to a maximum, <code>max_ttl</code>) or fetches a new credential. When the pod stops, the lease runs out and Vault deletes the database user.', status: 'correct', nodes: ['app', 'vault'], ok: ['app'], badges: { app: ['renew ✓', 'ok'] }, tone: 'ok' },
        { text: '<b>This is the right design:</b> nothing long-lived exists to steal, and a stolen credential dies within the hour. <b>Choose dynamic credentials</b> for databases and cloud APIs that support them. The cost: the secrets manager must be up for apps to start, so run it with redundancy.', status: 'choose', nodes: ['vault', 'wi'], ok: ['vault', 'wi'], badges: { vault: ['TTL 1 h', 'ok'] } }
      ]
    },
    {
      id: 'env', title: 'Envelope encryption: writing and reading one record', tone: 'info',
      steps: [
        { text: 'The app wants to store a customer document encrypted. It calls <code>GenerateDataKey</code> on the master key (the KEK), with a label that says whose data this is: <code>EncryptionContext={tenant: acme}</code>.', flow: ['app>kms'], badges: { kms: 'GenerateDataKey' } },
        { text: 'The KMS returns a 256-bit data key (DEK) in two forms: <b>plaintext</b>, ready to use, and <b>wrapped</b>, which means encrypted by the KEK. The KEK itself never leaves the hardware security module (HSM).', status: 'correct', flow: ['kms>app'], badges: { app: 'DEK + wrapped DEK' } },
        { text: 'The app encrypts the document itself with <b>AES-256-GCM</b>, which is fast and works for any size. It stores three things: the encrypted document (ciphertext), a one-time random number used in the encryption (the nonce), and the wrapped DEK. Then it <b>wipes the plaintext DEK</b> from memory.', status: 'correct', flow: ['app>blob'], ok: ['blob'], badges: { blob: 'ciphertext' } },
        { text: 'To read: fetch the record, send only the <b>wrapped DEK</b> (a few hundred bytes) to KMS <code>Decrypt</code> with the same label, and decrypt the document locally with the DEK that comes back. The document never goes to the KMS.', status: 'correct', flow: ['app>blob', 'app>kms', 'kms>app'], ok: ['app'], tone: 'ok' },
        { text: '<b>Choose envelope encryption</b> for sensitive fields: personal data, payment data, data kept per tenant. A stolen database dump or backup is then useless without a KMS call, and every KMS call is logged. The cost is one KMS call per data key, which you reduce by keeping DEKs in memory for a short time.', status: 'choose', nodes: ['kms', 'blob'], ok: ['kms', 'blob'], badges: { blob: ['useless without KMS', 'ok'] } }
      ]
    },
    {
      id: 'rotate', title: 'Changing the master key for 2 PB of data', tone: 'warn',
      steps: [
        { text: 'An audit rule asks for a new master key every year. The data is 2 petabytes (PB). The naive way is to <b>decrypt and re-encrypt every byte</b>: petabytes of reads and writes, and weeks of disk work.', status: 'problem', nodes: ['blob'], warn: ['blob'], badges: { blob: ['2 PB to rewrite?', 'warn'] }, tone: 'warn' },
        { text: 'With envelope encryption, the automatic rotation of the KMS simply adds a new version of the key, <b>v2</b>. New data keys are wrapped with v2. The old version v1 is <b>kept, to unwrap the old DEKs</b>. No data is touched.', status: 'fix', nodes: ['kms'], ok: ['kms'], badges: { kms: 'v1 + v2' } },
        { text: 'If the rule also wants old data under the new version, a batch job calls <code>ReEncrypt</code> on each <b>wrapped DEK</b>, which is a few hundred bytes. The large data files stay as they are.', status: 'fix', flow: ['app>blob', 'app>kms', 'app>blob'], badges: { blob: ['DEKs re-wrapped', 'ok'] } },
        { text: 'Replacing a <b>DEK</b> does mean re-encrypting its data. That is needed only when a DEK may have leaked, or when one key has encrypted so much that it nears the safe limit of the cipher. It is a targeted job, not a yearly routine.', status: 'tradeoff', nodes: ['blob', 'kms'], ok: ['blob', 'kms'], tone: 'ok' },
        { text: '<b>Wrong:</b> one key that encrypts all data directly, because it can never be changed cheaply. <b>Right:</b> envelope encryption, where changing the master key rewrites only the small wrapped keys. <b>Choose it</b> for any data set too large to re-encrypt in a night.', status: 'choose', nodes: ['kms', 'blob'], ok: ['kms'], badges: { kms: ['rotation is cheap', 'ok'] } }
      ]
    },
    {
      id: 'leak', title: 'Failure: a long-lived key leaked on GitHub', tone: 'err',
      steps: [
        { text: 'A contractor pushes a test script that contains a <b>long-lived cloud access key</b> to a public repository. The company scanner never saw it, because it was a personal repository outside the company account.', status: 'problem', nodes: ['git'], err: ['git'], badges: { git: ['key public', 'err'] }, tone: 'err' },
        { text: 'Automated programs find new keys on public GitHub within minutes and start using them. The key is <b>still valid</b>, and it can read the data storage.', status: 'problem', nodes: ['blob'], err: ['blob'], badges: { blob: ['downloaded', 'err'] }, tone: 'err' },
        { text: '<b>Step 1, revoke first:</b> switch the key off at the cloud provider. <b>Deleting the commit is the wrong first move.</b> Forks, caches and clones still have the key, and it still works.', status: 'fix', nodes: ['vault'], warn: ['vault'], badges: { vault: ['key disabled', 'warn'] }, tone: 'warn' },
        { text: '<b>Step 2, rotate:</b> move every app that used the key to a new credential. <b>Step 3, audit:</b> search the logs (CloudTrail for the cloud, the Vault audit log) for every call the key made since it leaked. That tells you what the attacker reached.', status: 'fix', flow: ['vault>audit'], badges: { audit: 'what did it touch?' } },
        { text: '<b>Step 4, root cause:</b> replace the static key with workload identity and dynamic credentials. The next leak is then worth an hour, not years.', status: 'fix', nodes: ['wi', 'app'], ok: ['wi', 'app'], badges: { wi: ['no static key', 'ok'] }, tone: 'ok' },
        { text: 'The order matters: <b>revoke, rotate, audit, then fix the cause</b>. Practise it before you need it. And <b>never choose a long-lived key</b> where a short-lived credential is possible.', status: 'choose', nodes: ['vault', 'audit'], ok: ['audit'], badges: { vault: ['revoke first', 'info'] } }
      ]
    },
    {
      id: 'k8s', title: 'Kubernetes Secrets: base64 is not encryption', tone: 'warn',
      steps: [
        { text: 'The team copies secrets from Vault into the cluster with the <b>External Secrets Operator (ESO)</b>, so apps read ordinary Kubernetes Secrets and need no code change.', flow: ['eso>vault', 'eso>etcd'] },
        { text: 'By default, Kubernetes stores a Secret in its database (etcd) only as <b>base64</b>. That is a way of writing bytes as text, not encryption. Anyone with a backup of etcd can read it. So can anyone whose access rules (role-based access control, RBAC) allow <code>get/list secrets</code> in the namespace.', status: 'problem', nodes: ['etcd'], warn: ['etcd'], badges: { etcd: ['base64 only', 'warn'] }, tone: 'warn' },
        { text: '<b>Fix for stored data:</b> an <code>EncryptionConfiguration</code> with the <b>KMS v2 provider</b>. The API server then envelope-encrypts each Secret with a KEK held in the KMS, and an etcd backup is unreadable on its own.', status: 'fix', flow: ['vault>kms'], nodes: ['etcd', 'kms'], ok: ['etcd'], badges: { etcd: ['KMS v2', 'ok'] } },
        { text: '<b>Fix for access:</b> narrow the RBAC rules, and give no person <code>list secrets</code>. Where possible, use the <b>Secrets Store CSI (Container Storage Interface) driver</b>, which puts the values into the pod as files without creating a Secret object at all.', status: 'fix', nodes: ['eso', 'app'], ok: ['eso'], tone: 'ok' },
        { text: '<b>Choose ESO with KMS encryption</b> when existing apps expect Kubernetes Secrets. <b>Choose the CSI driver, or a direct call to the secrets manager,</b> for the most sensitive values. <b>Never</b> treat a plain Kubernetes Secret as protected.', status: 'choose', nodes: ['eso', 'etcd'], ok: ['eso'], badges: { etcd: ['encrypt it', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Ask two questions for each secret: <b>can the system that accepts it create credentials on demand?</b> And <b>who must not be able to read the data, even with a copy of the disk?</b> The answers pick the options below.', status: 'choose', nodes: ['vault'], badges: { vault: ['per secret', 'info'] } },
        { text: '<b>The target system can create credentials on demand</b> (most databases, cloud APIs): choose <b>workload identity + dynamic credentials</b>. Nothing is stored, and a leak is worth one lease.', status: 'correct', flow: ['app>wi', 'app>vault', 'vault>db'], ok: ['wi', 'vault', 'db'], badges: { vault: ['TTL 1 h', 'ok'] }, tone: 'ok' },
        { text: '<b>It cannot</b> (a third-party API key): choose a <b>secrets manager with automatic rotation</b>, with two valid versions during the switch so nothing breaks. Manual rotation is the weaker choice: it gets skipped.', status: 'correct', flow: ['app>vault'], ok: ['vault'], badges: { vault: ['auto-rotate', 'ok'] }, tone: 'ok' },
        { text: '<b>Data.</b> Disk or database encryption (TDE) everywhere as the minimum: it protects stolen disks. Add <b>envelope encryption with a KMS</b> for personal, payment and per-tenant data: it also protects against someone who can run queries, and lets you destroy one key to destroy the data.', status: 'correct', flow: ['app>kms', 'app>blob'], ok: ['kms', 'blob'], badges: { blob: ['wrapped DEK', 'ok'] }, tone: 'ok' },
        { text: '<b>One data key per object, or shared?</b> One per object means the smallest damage from a leaked key, and one KMS call each. A key shared for a few minutes or per tenant means few calls, and more data behind each key. Choose per object at low volume, shared at high volume.', status: 'tradeoff', nodes: ['kms'], badges: { kms: ['calls vs damage', 'info'] } },
        { text: '<b>Never:</b> secrets in code or <code>.env</code> files; a secret that is never rotated; base64 treated as encryption; or deleting a leaked key from Git without revoking it.', status: 'wrong', nodes: ['git', 'etcd'], err: ['git'], badges: { git: ['no secrets in code', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are deciding how one service gets its database password and how its data is encrypted. Pick one option in each row and move the slider, then read the diagram, the meters and the verdict. A green bar is good and a red bar is bad. The meters are illustrative judgements based on the mechanisms on this page, not measurements.',
    meterHelp: {
      'Leak blast radius': 'How much an attacker can reach with one leaked secret. A longer, greener bar means a smaller area of damage, which is better.',
      'Exposure window': 'How long a leaked secret keeps working. Shorter is better.',
      'Ops effort': 'The ongoing work to run this setup. A greener bar means less work.',
      'Latency added': 'Extra delay on requests caused by the encryption choice. A greener bar means less delay.',
      'Compliance posture': 'How the setup would look to an auditor. "Audit-ready" is best; "fails audit" is worst.',
      'Stolen backup readable?': 'Whether someone who steals a database backup can read the data. "No" is good.'
    },
    diagram: null,
    controls: [
      { id: 'store', label: 'Where secrets live', hint: 'Where the app finds its database password.', type: 'seg', value: 'sm', options: [
        { v: 'code', l: 'Code / .env files', hint: 'In the repository or a config file. Simplest. Copied to every laptop, build and backup; cannot be recalled.' }, { v: 'k8s', l: 'Kubernetes Secrets', hint: 'Stored in the cluster. Out of the code, but only base64 text unless you turn on encryption, and readable by anyone with access to Secrets.' }, { v: 'sm', l: 'Secrets manager', hint: 'A dedicated service: encrypted, with an access rule per app and a log of every read. The secret is still long-lived unless you rotate it.' }, { v: 'dyn', l: 'Dynamic + workload identity', hint: 'The app logs in with its platform identity and gets a database user of its own for one hour. Nothing is stored. Needs platform setup.' }] },
      { id: 'rot', label: 'How secrets are rotated', hint: 'Who replaces a secret with a new one, if anyone.', type: 'seg', value: 'auto', options: [
        { v: 'never', l: 'Never', hint: 'No work. A leaked secret works until someone notices, often for years.' }, { v: 'manual', l: 'Manual', hint: 'A person changes it on a schedule. Limits the damage, but it is slow, gets skipped, and can break apps.' }, { v: 'auto', l: 'Automatic', hint: 'The secrets manager changes it on a schedule, with the old and new versions both valid during the switch. Needs a rotation script per kind of secret.' }] },
      { id: 'enc', label: 'How stored data is encrypted', hint: 'What protects the data in the database and its backups.', type: 'seg', value: 'env', options: [
        { v: 'none', l: 'None in the app', hint: 'Data is stored readable. Fastest. A stolen dump or backup exposes everything.' }, { v: 'tde', l: 'DB / disk (TDE)', hint: 'Transparent data encryption: the database or disk encrypts its files. No code change. Protects a stolen disk, not a query by someone who is logged in.' }, { v: 'env', l: 'Envelope with KMS', hint: 'The app encrypts each record with a data key that the KMS master key wraps. Protects against stolen backups and against query access. Costs KMS calls.' }] },
      { id: 'days', label: 'Days between rotations (the credential lifetime)', hint: 'How long one secret stays valid before it is replaced. Shorter means a leak is useful for less time, and manual rotation means more work. Ignored for dynamic credentials, which last 1 hour.', type: 'range', min: 1, max: 365, step: 1, value: 30, unit: 'days' }
    ],
    evaluate(s) {
      const c01 = (x) => Math.max(0, Math.min(1, x));
      const dyn = s.store === 'dyn';
      // exposure window in days
      let win;
      if (dyn) win = 1 / 24;
      else if (s.rot === 'never') win = 3650;
      else win = s.days / 2 * (s.rot === 'manual' ? 1.5 : 1);
      const winTxt = win < 1 ? '≈ 1 h (lease TTL)' : win >= 3650 ? 'until noticed (years)' : '≈ ' + Math.round(win) + ' days avg';
      const winS = c01(1 - Math.log10(win * 24 + 1) / Math.log10(3650 * 24));
      const blast = { code: 0.1, k8s: 0.35, sm: 0.65, dyn: 0.9 }[s.store] + (s.enc === 'env' ? 0.1 : s.enc === 'tde' ? 0.02 : -0.05);
      const rotPerMonth = 30 / s.days;
      let ops = dyn ? 0.75 : s.rot === 'never' ? 0.8 : s.rot === 'auto' ? 0.85 : c01(0.9 - rotPerMonth * 0.25);
      if (s.store === 'code' && s.rot !== 'never') ops -= 0.25;
      if (s.enc === 'env') ops -= 0.1;
      const lat = s.enc === 'env' ? 0.7 : 0.95;
      let comp = { code: 0.05, k8s: 0.35, sm: 0.7, dyn: 0.85 }[s.store] + (s.rot === 'auto' || dyn ? 0.1 : s.rot === 'never' ? -0.2 : 0) + { none: -0.2, tde: 0.05, env: 0.15 }[s.enc];
      const metrics = [
        { k: 'Leak blast radius', v: blast >= 0.8 ? 'one app, one hour' : blast >= 0.55 ? 'one app, scoped' : blast >= 0.3 ? 'namespace / cluster' : 'every copy, everywhere', s: c01(blast) },
        { k: 'Exposure window', v: winTxt, s: winS },
        { k: 'Ops effort', v: dyn ? 'platform setup, then none' : s.rot === 'auto' ? 'rotation functions' : s.rot === 'manual' ? SD.fmt.num(rotPerMonth) + ' rotations/secret/mo by hand' : 'none (until the breach)', s: c01(ops) },
        { k: 'Latency added', v: s.enc === 'env' ? '+1 KMS call per DEK (cache it)' : s.enc === 'tde' ? '≈ 0 (storage layer)' : 'none', s: lat, hint: dyn ? 'plus login at startup' : '' },
        { k: 'Compliance posture', v: comp >= 0.8 ? 'audit-ready' : comp >= 0.5 ? 'defensible' : comp >= 0.25 ? 'findings likely' : 'fails audit', s: c01(comp) },
        { k: 'Stolen backup readable?', v: s.enc === 'env' ? 'no: needs KMS Decrypt' : s.enc === 'tde' ? 'no for disk, yes via SQL' : 'yes', s: s.enc === 'env' ? 0.9 : s.enc === 'tde' ? 0.55 : 0.1 }
      ];
      const notes = [];
      if (s.store === 'code') notes.push('Secrets in code or <code>.env</code> files are copied to every clone, every image layer, every CI cache and every laptop. You cannot cancel a copy you do not know exists.');
      if (s.store === 'k8s') notes.push('Kubernetes Secrets are <b>base64</b> text, not encrypted, unless the API server has an <code>EncryptionConfiguration</code> (KMS v2 provider). Anyone allowed to <code>get secrets</code> in the namespace reads them.');
      if (s.store === 'sm' && s.rot !== 'auto') notes.push('A secrets manager without rotation is a safer box for the same <b>password that never changes</b>. Turn on its rotation (for example the rotation functions of AWS Secrets Manager).');
      if (dyn) notes.push('Dynamic credentials: each pod gets its own database user with a lease. A leak is worth one lease, and the audit log names the pod. The rotation setting hardly matters here: the lease is the rotation.');
      if (s.rot === 'manual' && s.days < 30 && !dyn) notes.push('Manual rotation every ' + s.days + ' days does not last in practice: teams skip it, or they rotate and break the apps that use the secret. Automate before you shorten the interval.');
      if (s.enc === 'tde') notes.push('Transparent data encryption (TDE) protects stolen disks and backups. But anyone who can run SQL, including an attacker with the app\'s password, sees readable data.');
      if (s.enc === 'env') notes.push('Envelope encryption: changing the master key (KEK) re-wraps the data keys (DEKs) only. Destroying it makes everything under it unreadable for good (crypto-shredding). Keep unwrapped DEKs in memory for a short time, so that not every request calls the KMS.');
      let verdict;
      if (s.store === 'code') verdict = '❌ <b>Bad for anything beyond a throwaway demo.</b> Secrets in code leak; the only question is when. <b>To fix it:</b> move them to a secrets manager, and scan every push for secrets.';
      else if (s.rot === 'never' && !dyn) verdict = '❌ <b>Bad for any production system.</b> A secret that is never rotated turns one leak into years of access. <b>To fix it:</b> choose automatic rotation, or dynamic credentials.';
      else if (s.store === 'k8s' && s.enc === 'none') verdict = '⚠ <b>Weak: base64 in the cluster database is not protection, and the data is readable too.</b> <b>To fix it:</b> turn on KMS encryption for Secrets and narrow who may read them, or take secrets from a secrets manager. Then encrypt the data.';
      else if (s.enc === 'none') verdict = '⚠ <b>Half done: the credentials are handled well, the data is still readable.</b> Fine for data that is not sensitive. For personal or payment data, <b>fix it</b> with envelope encryption, so that a dump or backup is useless.';
      else if (dyn && s.enc === 'env') verdict = '✅ <b>Good for production systems with sensitive data.</b> No stored secrets, credentials that expire in an hour, and data keys wrapped by a KMS key you can rotate or destroy. The cost is platform setup and a KMS call per data key.';
      else if (s.rot === 'manual' && !dyn) verdict = '👍 <b>Secrets are in the right place, but the process is fragile.</b> Manual rotation gets skipped. <b>To fix it:</b> choose automatic rotation.';
      else verdict = '👍 <b>Good baseline for most services.</b> <b>To make it better:</b> ' + (dyn ? 'add envelope encryption for sensitive data, so that query access alone does not reveal it' : 'replace stored secrets with workload identity and dynamic credentials') + '.';
      const labels = {
        vault: { label: dyn ? 'Vault (dynamic)' : s.store === 'sm' ? 'Secrets manager' : s.store === 'k8s' ? 'Kubernetes Secret' : '.env file', sub: dyn ? 'leases · 1 h TTL' : s.rot === 'auto' ? 'auto-rotate ' + s.days + ' d' : s.rot === 'manual' ? 'manual rotation' : 'never rotated' },
        blob: { label: 'Stored data', sub: { none: 'plaintext rows', tde: 'disk-encrypted', env: 'ciphertext + wrapped DEK' }[s.enc] },
        db: { label: 'Postgres', sub: dyn ? 'per-lease users' : 'one shared user' }
      };
      const hide = [];
      if (s.enc !== 'env') hide.push('kms');
      if (!dyn) hide.push('wi');
      if (s.store !== 'k8s') hide.push('eso', 'etcd');
      let flow;
      if (dyn) flow = ['app>wi', 'app>vault', 'vault>db', 'app>db'];
      else if (s.store === 'k8s') flow = ['eso>etcd', 'app>vault', 'app>db'];
      else if (s.store === 'code') flow = ['dev>git', 'git>ci', 'app>db'];
      else flow = ['app>vault', 'app>db'];
      if (s.enc === 'env') flow.push('app>kms', 'app>blob');
      else flow.push('app>blob');
      const err = [], warn = [], ok = [];
      if (s.store === 'code') err.push('git', 'vault');
      if (s.rot === 'never' && !dyn) err.push('vault');
      if (s.store === 'k8s' && s.enc === 'none') warn.push('etcd');
      if (s.enc === 'none') warn.push('blob'); else ok.push('blob');
      if (dyn) ok.push('wi', 'db');
      return {
        metrics, verdict, notes: notes.slice(0, 4), labels, flow, hide, err, warn, ok,
        hot: ['app'],
        badges: { vault: [dyn ? 'TTL 1 h' : s.rot === 'never' ? 'forever' : s.days + ' d', dyn ? 'ok' : s.rot === 'never' ? 'err' : 'info'] }
      };
    }
  },

  widget: {
    title: 'Envelope encryption lab and leaked-secret timeline',
    caption: 'Two tabs. <b>① Envelope encryption</b> runs real AES-256-GCM encryption in your browser. Six records each get their own data key (DEK), and each DEK is wrapped by the master key (KEK v1) into 40 bytes. <b>Try this order:</b> press <b>Rotate master key</b> and compare the two byte counts: only the small wrapped keys are rewritten, not the data. Press <b>Decrypt all</b> to check that everything still opens. Then press <b>Destroy master key</b> and <b>Decrypt all</b> again: every record is unreadable for good. That is crypto-shredding, which is right when you mean to erase and a disaster when it is a mistake. <b>② Leaked-secret timeline</b>: move the sliders for when a key leaks and when someone notices. Compare how long a stored key stays usable (red, bad) with a 1-hour dynamic credential (green, good). The text under each tab says which result is right and why.'
  },

  realWorld: {
    intro: 'Most secret incidents are not clever crypto attacks: a key sat somewhere public and kept working. The standards and platform features below are the industry\'s response.',
    timeline: [
      { when: 'Nov 2016', who: 'Uber', title: 'AWS key on GitHub, 2016 breach', text: 'The FTC\'s revised complaint (2018) says intruders used an <b>AWS access key posted in a GitHub repository</b> to reach Uber\'s S3 data, downloading files with about <b>25 million names and emails</b>. Uber paid the intruders $100,000 through its bug bounty and did not disclose until Nov 2017.', src: 0 },
      { when: 'Mar 2019', who: 'NIST', title: 'FIPS 140-3 approved', text: 'FIPS 140-3, "Security Requirements for Cryptographic Modules", was approved on 22 March 2019 and took effect on 22 September 2019, superseding FIPS 140-2 and aligning with ISO/IEC 19790. Both define <b>security levels 1–4</b>; cloud KMS HSMs are typically validated at level 2 or 3.', src: 1 },
      { when: 'Sep 2022', who: 'Toyota', title: 'T-Connect access key public for ~5 years', text: 'A subcontractor uploaded T-Connect source code containing an <b>access key to a customer data server</b> to public GitHub in Dec 2017. Toyota closed the repo on 15 Sep 2022 and changed the key two days later; <b>296,019</b> email addresses and customer numbers were potentially exposed.', src: 2 },
      { when: 'May 2023', who: 'Kubernetes', title: 'KMS v2 moves to beta', text: 'KMS v2 for encrypting Secrets at rest went beta in v1.27 and later GA; v1 is deprecated since v1.28. The API server envelope-encrypts with locally derived DEKs and calls the KMS plugin far less often than v1.', src: 3 },
      { when: 'Nov 2023', who: 'AWS', title: 'EKS Pod Identity', text: 'A second way, alongside IRSA, for pods to get <b>short-lived IAM credentials</b> from their service account, through a node agent, with no keys stored in the pod.', src: 4 },
      { when: 'Mar 2024', who: 'GitGuardian', title: 'State of Secrets Sprawl 2024', text: 'Reported <b>12.8 million</b> new secret occurrences on public GitHub in 2023, up 28% on 2022, and that over 90% of exposed secrets were still valid five days after the leak. Vendor research: the trend matters more than the exact count.', src: 5 },
      { when: 'ongoing', who: 'AWS', title: 'KMS automatic rotation keeps old material', text: 'With rotation enabled, KMS generates new key material on schedule and <b>keeps all previous versions</b> to decrypt existing ciphertext; it does not re-encrypt data. This is why envelope rotation is cheap.', src: 6 },
      { when: 'ongoing', who: 'Google Cloud', title: 'Envelope encryption guidance', text: 'Cloud KMS documents the DEK/KEK pattern: generate a DEK locally, encrypt data, wrap the DEK with a KEK that never leaves KMS, store the wrapped DEK with the data; KMS encrypt calls are size-limited (64 KiB), which is part of the reason.', src: 7 },
      { when: 'ongoing', who: 'HashiCorp', title: 'Vault dynamic secrets', text: 'Vault\'s validated design describes dynamic secrets: credentials generated on request, tied to a <b>lease</b> that sets their lifetime, and revoked by Vault when the lease ends.', src: 8 }
    ],
    lessons: [
      'Assume secrets <b>will</b> leak. Design for a small blast radius and a short life, then detect fast.',
      'Remove the static secret rather than guarding it better: <b>workload identity + dynamic credentials</b>.',
      'A leak response is <b>revoke → rotate → audit</b>. Deleting the commit is not a response.',
      'Envelope encryption makes key rotation and deletion cheap: rotate KEKs, re-wrap DEKs, crypto-shred by destroying keys.'
    ],
    sources: [
      { title: 'FTC: Uber agrees to expanded settlement (revised complaint on the 2016 breach)', url: 'https://www.ftc.gov/node/45780', pub: 'US Federal Trade Commission, Apr 2018' },
      { title: 'Announcing Approval and Issuance of FIPS 140-3', url: 'https://csrc.nist.gov/News/2019/approval-and-issuance-of-fips-140-3', pub: 'NIST CSRC, 2019' },
      { title: 'Toyota says customer email addresses exposed for five years', url: 'https://techcrunch.com/2022/10/12/toyota-customer-email-addresses-exposed/', pub: 'TechCrunch, Oct 2022' },
      { title: 'Kubernetes 1.27: KMS V2 Moves to Beta', url: 'https://kubernetes.io/blog/2023/05/16/kms-v2-moves-to-beta/', pub: 'Kubernetes blog, May 2023' },
      { title: 'Amazon EKS Pod Identity: a new way for applications on EKS to obtain IAM credentials', url: 'https://aws.amazon.com/blogs/containers/amazon-eks-pod-identity-a-new-way-for-applications-on-eks-to-obtain-iam-credentials', pub: 'AWS Containers Blog, Nov 2023' },
      { title: 'The State of Secrets Sprawl 2024', url: 'https://blog.gitguardian.com/the-state-of-secrets-sprawl-2024/', pub: 'GitGuardian, Mar 2024' },
      { title: 'Rotate AWS KMS keys', url: 'https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html', pub: 'AWS KMS Developer Guide' },
      { title: 'Envelope encryption', url: 'https://docs.cloud.google.com/kms/docs/envelope-encryption', pub: 'Google Cloud KMS documentation' },
      { title: 'Dynamic secrets management', url: 'https://developer.hashicorp.com/validated-designs/vault/administration-guide/dynamic-secrets-management', pub: 'HashiCorp Validated Designs' },
      { title: 'Using a KMS provider for data encryption', url: 'https://www.kubernetes.io/docs/tasks/administer-cluster/kms-provider/', pub: 'Kubernetes documentation' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Kind of secret', '<b>Static</b> secret, rotated on a schedule: works with anything', '<b>Dynamic</b> credential per client with a lease: a leak reaches very little', 'Dynamic for databases and cloud APIs that support it. Static with automatic rotation for third-party API keys that cannot be created on demand'],
      ['Secrets manager', '<b>Vault / OpenBao</b>: works across clouds, many kinds of dynamic secret, can issue certificates. You run it yourself: redundancy, unlocking after a restart ("unseal"), upgrades', '<b>Cloud native</b> (AWS Secrets Manager, GCP Secret Manager, Azure Key Vault): run for you, tied into the cloud access rules (IAM), priced per secret', 'Cloud native when you live in one cloud. Vault when you span clouds and your own data centres, or need many kinds of dynamic secret'],
      ['Delivery to pods', '<b>External Secrets Operator (ESO)</b>: copies into Kubernetes (K8s) Secrets; apps need no change', '<b>CSI driver or SDK</b>: files mounted into the pod, or direct API calls from the code through the software development kit (SDK); no Secret object', 'ESO for compatibility (environment variables, existing deployment templates), with KMS encryption of etcd. CSI or SDK for the most sensitive values'],
      ['Data encryption', '<b>TDE / disk encryption</b>: no code change, protects disks and backups', '<b>Envelope encryption in the application</b>: keys per field or per tenant; still protects when someone has SQL access', 'TDE everywhere as the minimum. Envelope encryption for personal data, payment data, and per-tenant data that must be erasable by destroying a key'],
      ['Who holds the keys', '<b>Cloud KMS</b>: HSMs shared between customers; in the major clouds the HSMs are validated to FIPS 140 level 3', '<b>Dedicated HSM or external key store</b>: your hardware, your control', 'Cloud KMS by default. Dedicated or external keys only when a regulation or a national data rule demands it; you accept more cost and a higher risk of outages'],
      ['How many objects per DEK', '<b>One per object</b>: one KMS call each, and a leaked key opens one object', '<b>Shared</b> (kept in memory for a while, or one per tenant): few KMS calls, and a leaked DEK opens many objects', 'One per object at low volume. At high volume, share a DEK for minutes or per tenant, with a limit on both the count and the time']
    ]
  },
  failures: [
    { f: 'Secret committed to Git (or built into a layer of a container image)', detect: 'Scanners that block pushes on every repository, including personal forks. Alerts from providers (AWS, GitHub secret-scanning partners).', fix: 'Revoke at the provider first, then rotate, then check the logs for use. Rewriting Git history is tidying up; it does not make the secret safe again.' },
    { f: 'Secrets printed in CI or app logs', detect: 'Scan logs for strings that look like keys. Watch CI warnings about masked variables.', fix: 'Let CI log in with OpenID Connect (OIDC) tokens instead of stored keys. Mask secrets in output. Never pass secrets as command-line arguments. Use structured logging that hides secret fields.' },
    { f: 'Rotation breaks production', detect: 'A jump in login failures right after a rotation', fix: 'Two valid versions during the switch (AWSCURRENT / AWSPREVIOUS, or two database users). Apps read the secret again when a login fails. Test rotation in staging.' },
    { f: 'An outage of the secrets manager or the KMS stops every service', detect: 'Error rates rise for login and Decrypt calls. Apps fail to start.', fix: 'A redundant (high-availability) cluster, or keys copied to several regions. Keep leases and DEKs in memory for a limited time. Renew leases well before they end.' },
    { f: 'Kubernetes Secrets readable in etcd backups, or through access rules that are too wide', detect: 'Check who may <code>get/list secrets</code>. Look inside an etcd snapshot.', fix: 'Turn on KMS v2 encryption of stored Secrets. Write RBAC rules that give each user and app only what it needs. Use the CSI driver for sensitive values.' },
    { f: 'The master key (KEK) is deleted or disabled by mistake', detect: 'Decrypt calls fail. Alarms fire on the state of the KMS key.', fix: 'Use a waiting period before deletion (AWS: 7–30 days). Limit in the key policy who may schedule deletion. Alarm on DisableKey and ScheduleKeyDeletion.' },
    { f: 'Secret zero: a first login token stored next to the app', detect: 'Long-lived Vault tokens or AppRole secret IDs in config files', fix: 'Use platform identity, so that nothing has to be stored: Kubernetes auth, IAM auth, IRSA or Pod Identity on AWS, GKE Workload Identity on Google Cloud.' }
  ],

  interview: [
    { q: 'What is envelope encryption and why does every KMS use it?', a: '<p>Data is encrypted with a <b>data encryption key (DEK)</b>, usually AES-256-GCM, locally in the app. The DEK is then encrypted ("wrapped") by a <b>key encryption key (KEK)</b>. The KEK lives in the key management service (KMS) or a hardware security module (HSM) and never leaves it. You store the ciphertext with the wrapped DEK.</p><ul><li><b>Performance</b>: bulk data is encrypted locally; only a small DEK goes to KMS (KMS APIs cap input size, for example 4 KB on AWS and 64 KiB on Google Cloud Platform, GCP).</li><li><b>Rotation</b>: a new KEK version only needs DEKs re-wrapped, not data re-encrypted.</li><li><b>Blast radius and deletion</b>: per-object or per-tenant DEKs; destroying a KEK crypto-shreds everything under it.</li></ul>', lvl: 'core' },
    { q: 'How does KMS key rotation work, and does it re-encrypt my data?', a: '<p>Automatic rotation in AWS Key Management Service (KMS) creates <b>new key material</b> under the same key ID on a schedule (yearly by default). It <b>keeps every old version</b>, so existing ciphertext still decrypts. The ciphertext records which version was used. New encryptions use the newest material. It does <b>not</b> re-encrypt existing data.</p><p>If policy requires old data under new material, re-wrap the data encryption keys (DEKs) with <code>ReEncrypt</code>. Re-encrypting the data itself is needed only if a DEK may have leaked.</p>', fu: 'Why is rotation then still useful? (It limits how much data any one key version protects and the cryptoperiod, per NIST Special Publication (SP) 800-57.)', lvl: 'core' },
    { q: 'What are dynamic secrets? Walk through Vault\'s database secrets engine.', a: '<p>Vault holds a privileged connection to Postgres. A <b>role</b> defines the SQL statements that create a user, and the times to live (TTLs). When an authenticated client reads <code>database/creds/role</code>, Vault creates a <b>unique user</b> with a random password and returns it with a <b>lease</b> (for example 1 h, renewable to 24 h). On expiry or revoke, Vault drops the user.</p><p>Benefits: every pod has its own credential, so the database logs show who did what. A leak is worth one TTL, and <code>vault lease revoke -prefix</code> kills them all at once in an incident.</p>', lvl: 'core' },
    { q: 'What is the "secret zero" problem and how do you solve it?', a: '<p>To fetch secrets from a secrets manager, the app must authenticate, and that credential is itself a secret: who protects it? Storing a Vault token in an environment variable just moves the problem.</p><p>Solve it with <b>platform identity</b>: the platform already knows the workload. Kubernetes projects a signed service-account token; AWS (IRSA, EKS Pod Identity), GCP Workload Identity and Azure workload identity exchange it for short-lived cloud credentials; Vault\'s Kubernetes or JSON Web Token (JWT) auth accepts it. Nothing long-lived is ever written to the pod.</p>', lvl: 'core' },
    { q: 'Are Kubernetes Secrets secure?', a: '<p>Not by default. Values are <b>base64-encoded, not encrypted</b>, stored in etcd, readable by anyone with <code>get</code> or <code>list</code> on secrets in the namespace, and by anyone who can create a pod that mounts them.</p><p>Hardening: an <code>EncryptionConfiguration</code> with the <b>KMS v2</b> provider (key management service; the API server then uses envelope encryption), least-privilege role-based access control (RBAC), no human <code>list secrets</code>, and the External Secrets Operator or the Secrets Store CSI (Container Storage Interface) driver to source values from a real secrets manager.</p>', lvl: 'core' },
    { q: 'An AWS access key was just pushed to a public GitHub repo. What do you do, in order?', a: '<ol><li><b>Revoke</b>: deactivate the key in identity and access management (IAM) immediately. Assume it was scraped within minutes.</li><li><b>Rotate</b>: issue a replacement (better: move the consumer to a role) and redeploy consumers.</li><li><b>Audit</b>: search CloudTrail for every call by that key ID since the commit time; look for new IAM users, keys, instances, data reads.</li><li><b>Contain</b>: remove anything the attacker created; consider disclosure obligations if data was read.</li><li><b>Fix the cause</b>: push protection, pre-commit scanning, and no static keys.</li></ol><p>Removing the commit comes last: forks and clones already have it.</p>', lvl: 'core' },
    { q: 'What do FIPS 140-2 / 140-3 levels mean, and when do you need an HSM?', a: '<p>FIPS 140 (Federal Information Processing Standard 140, from the US National Institute of Standards and Technology (NIST)) validates cryptographic modules at <b>four levels</b>. Level 1: approved algorithms. Level 2 adds tamper evidence and role-based authentication. Level 3 adds tamper resistance and response, and identity-based authentication. Level 4 protects against environmental attacks. FIPS 140-3 (effective Sep 2019) replaced 140-2 and aligns with ISO/IEC 19790.</p><p>You need a hardware security module (HSM) when regulation demands a validated module (FedRAMP, the US government cloud programme; PCI DSS, the card-payment standard, for some keys) or when keys must never be exported. Cloud KMS already runs on validated HSMs; a dedicated HSM is for single-tenant control.</p>', lvl: 'deep' },
    { q: 'How do you rotate a database password without downtime?', a: '<p>Use <b>two valid credentials</b> during the switch. Pattern: create the new password (or a second DB user), store it as the pending version, test it, promote it to current, let consumers pick it up (they re-read on auth failure or on a schedule), then retire the old one after the longest consumer refresh interval. AWS Secrets Manager rotation functions follow createSecret → setSecret → testSecret → finishSecret with <code>AWSCURRENT</code>/<code>AWSPREVIOUS</code> labels.</p><p>Better: dynamic credentials, where every pod already has its own user and rotation is just expiry.</p>', lvl: 'deep' },
    { q: 'What is crypto-shredding and where does it help?', a: '<p>Encrypt data with keys scoped to a tenant or a person, then <b>destroy the key</b> to make every copy (including backups and replicas) unreadable. It is a practical answer to erasure requests under the EU General Data Protection Regulation (GDPR) when backups and logs cannot be changed, and to removing a tenant who leaves.</p><p>Caveats: the key must be truly destroyed (deletion in the key management service, KMS, after its waiting period), plaintext must never have been copied elsewhere, and regulators may still expect primary data deleted.</p>', lvl: 'deep' },
    { q: 'Design secrets for 300 microservices across two clouds.', a: '<p>One control plane, local delivery: <b>Vault</b> (or OpenBao) clusters per region with performance replication, auto-unseal via each cloud\'s key management service (KMS). Workloads authenticate with Kubernetes or cloud identity and access management (IAM) auth. Databases use the <b>database engine</b>; cloud APIs use the cloud secrets engines or native workload identity directly. Third-party keys live in the key-value (KV) v2 store with rotation jobs.</p><p>Data: envelope encryption with per-tenant key encryption keys (KEKs) in each cloud\'s KMS. Push protection on every repo. CI logs in with OpenID Connect (OIDC). Vault audit logs go to the security information and event management (SIEM) system. A leak drill runs every quarter.</p>', fu: 'What breaks if Vault is down? (New pods cannot start; cache leases, renew early, run with high availability (HA), and keep emergency break-glass procedures.)', lvl: 'deep' },
    { q: 'Teams resist moving off <code>.env</code> files. How do you convince them?', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: 40 services kept secrets in <code>.env</code> files; a scan found 120 secrets in Git history, 30 still valid. <b>Task</b>: move to a secrets manager without stalling delivery. <b>Action</b>: showed each team its own findings, revoked the live ones, built a paved road (a Helm value that wires Vault Kubernetes auth plus a Spring config import, 10 lines), enabled push protection, migrated the payment path first. <b>Result</b>: in two quarters 90% of services used it, leaked-valid secrets dropped to zero in scans, and rotation became a config change.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Python: envelope encryption with AWS KMS GenerateDataKey + AES-GCM', lang: 'python',
      code: `# pip install boto3 cryptography      (Python 3.11+)
import os, boto3
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

kms = boto3.client("kms")
KEK = "alias/orders-data"                      # KMS key; never leaves the HSM

def encrypt(plaintext: bytes, tenant: str) -> dict:
    ctx = {"tenant": tenant}                   # bound to the wrapped DEK, logged in CloudTrail
    dk = kms.generate_data_key(KeyId=KEK, KeySpec="AES_256", EncryptionContext=ctx)
    dek = dk["Plaintext"]                      # 32 bytes, use then drop
    nonce = os.urandom(12)                     # 96-bit nonce, never reuse with the same DEK
    aad = tenant.encode()
    ct = AESGCM(dek).encrypt(nonce, plaintext, aad)
    del dek                                    # best effort: Python cannot truly zero bytes
    return {"ciphertext": ct, "nonce": nonce, "tenant": tenant,
            "wrapped_dek": dk["CiphertextBlob"], "kek": dk["KeyId"]}

def decrypt(rec: dict, tenant: str) -> bytes:
    dek = kms.decrypt(CiphertextBlob=rec["wrapped_dek"],
                      EncryptionContext={"tenant": tenant})["Plaintext"]
    return AESGCM(dek).decrypt(rec["nonce"], rec["ciphertext"], tenant.encode())

def rewrap(rec: dict, new_kek: str) -> dict:
    """Move a DEK under another key. Data bytes are untouched."""
    out = kms.re_encrypt(CiphertextBlob=rec["wrapped_dek"],
                         SourceEncryptionContext={"tenant": rec["tenant"]},
                         DestinationKeyId=new_kek,
                         DestinationEncryptionContext={"tenant": rec["tenant"]})
    return {**rec, "wrapped_dek": out["CiphertextBlob"], "kek": out["KeyId"]}`,
      note: 'For high throughput, use the AWS Encryption SDK (or Google Tink) which caches DEKs with limits on age and message count, instead of one KMS call per object. AES-GCM nonces must be unique per key: random 96-bit nonces are fine up to about 2<sup>32</sup> messages per DEK (NIST SP 800-38D). The record keeps <code>tenant</code> so <code>rewrap</code> can rebuild the encryption context.'
    },
    {
      title: 'Spring Boot 3: secrets via config import (AWS Secrets Manager or Vault)', lang: 'yaml',
      code: `# Option A: AWS Secrets Manager
# dependency: io.awspring.cloud:spring-cloud-aws-starter-secrets-manager (3.x)
# credentials come from the pod's IAM role (EKS Pod Identity / IRSA), not a key.
spring:
  config:
    import: "aws-secretsmanager:prod/orders/db;optional:aws-secretsmanager:prod/orders/stripe"
  # a JSON secret {"username": "...", "password": "..."} becomes the properties
  # username / password; map them explicitly:
  datasource:
    url: jdbc:postgresql://orders-db:5432/orders
    username: \${username}
    password: \${password}
---
# Option B: HashiCorp Vault dynamic DB credentials
# dependencies: spring-cloud-starter-vault-config, spring-cloud-vault-config-databases
spring:
  config:
    import: "vault://"
  cloud:
    vault:
      uri: https://vault.internal:8200
      authentication: KUBERNETES          # service-account token, no stored Vault token
      kubernetes:
        role: orders-app
      database:
        enabled: true
        role: orders-rw                    # sets spring.datasource.username/password
        backend: database
      config:
        lifecycle:
          enabled: true                    # renews the lease before it expires`,
      note: 'Pick one option per application. Spring Cloud Vault renews leases, but a credential that reaches <code>max_ttl</code> is not swapped into an existing Hikari pool by itself: size <code>max_ttl</code> above your pod lifetime or rotate pods. Secrets named in <code>spring.config.import</code> are resolved before the context starts, so a missing required secret fails fast.'
    },
    {
      title: 'Vault: a Postgres dynamic-secret role bound to a Kubernetes service account', lang: 'bash',
      code: `# 1. Database secrets engine with a privileged connection Vault owns
vault secrets enable database
vault write database/config/orders \\
    plugin_name=postgresql-database-plugin \\
    connection_url="postgresql://{{username}}:{{password}}@orders-db:5432/orders" \\
    allowed_roles="orders-rw" username="vault_admin" password="bootstrap-only"
vault write -force database/rotate-root/orders     # now only Vault knows it

# 2. Role: SQL run for every lease
cat > create.sql <<'SQL'
CREATE ROLE "{{name}}" WITH LOGIN PASSWORD '{{password}}' VALID UNTIL '{{expiration}}';
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO "{{name}}";
SQL
vault write database/roles/orders-rw db_name=orders \\
    creation_statements=@create.sql default_ttl=1h max_ttl=24h

# 3. Policy + Kubernetes auth: no secret zero
vault policy write orders-app - <<'HCL'
path "database/creds/orders-rw" { capabilities = ["read"] }
HCL
vault auth enable kubernetes
vault write auth/kubernetes/config kubernetes_host="https://kubernetes.default.svc"
vault write auth/kubernetes/role/orders-app \\
    bound_service_account_names=orders bound_service_account_namespaces=shop \\
    token_policies=orders-app token_ttl=1h

# 4. Use and, in an incident, kill every credential the role issued
vault read database/creds/orders-rw
vault lease revoke -prefix database/creds/orders-rw`,
      note: '<code>rotate-root</code> means the bootstrap password in step 1 stops working immediately. Running Vault inside the same cluster lets <code>auth/kubernetes/config</code> use the pod\'s own service account to call TokenReview.'
    },
    {
      title: 'Spring Boot: envelope encryption with AWS KMS and AES-GCM', lang: 'java',
      code: `// Envelope encryption with AWS SDK for Java 2.x (software.amazon.awssdk:kms).
// The KMS key never leaves KMS; we store only the wrapped data key next to the data.
@Service
class FieldEncryptor {
  record Sealed(byte[] wrappedKey, byte[] iv, byte[] ciphertext) {}
  private final KmsClient kms;          // credentials from the pod's IAM role
  private final String keyArn;
  private final SecureRandom random = new SecureRandom();

  FieldEncryptor(KmsClient kms, Environment env) {
    this.kms = kms;
    this.keyArn = env.getRequiredProperty("app.kms.key-arn");
  }

  Sealed encrypt(byte[] plaintext, String tenant) throws GeneralSecurityException {
    var dk = kms.generateDataKey(r -> r.keyId(keyArn).keySpec(DataKeySpec.AES_256)
        .encryptionContext(Map.of("tenant", tenant)));    // bound to the key, logged in CloudTrail
    byte[] key = dk.plaintext().asByteArray();
    byte[] iv = new byte[12];             // fresh 96-bit nonce per message
    random.nextBytes(iv);
    try {
      return new Sealed(dk.ciphertextBlob().asByteArray(), iv,
          aesGcm(Cipher.ENCRYPT_MODE, key, iv, tenant).doFinal(plaintext));
    } finally {
      Arrays.fill(key, (byte) 0);                        // drop the plaintext key at once
    }
  }

  byte[] decrypt(Sealed s, String tenant) throws GeneralSecurityException {
    byte[] key = kms.decrypt(r -> r.ciphertextBlob(SdkBytes.fromByteArray(s.wrappedKey()))
        .encryptionContext(Map.of("tenant", tenant))).plaintext().asByteArray();
    try {
      return aesGcm(Cipher.DECRYPT_MODE, key, s.iv(), tenant).doFinal(s.ciphertext());
    } finally { Arrays.fill(key, (byte) 0); }
  }

  private static Cipher aesGcm(int mode, byte[] key, byte[] iv, String aad) throws GeneralSecurityException {
    Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
    c.init(mode, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
    c.updateAAD(aad.getBytes(StandardCharsets.UTF_8));   // ciphertext only opens for this tenant
    return c;
  }
}`,
      note: 'One KMS call per encrypt is fine for low volume; for hot paths cache data keys for a short time (the AWS Encryption SDK does this). The encryption context must match on decrypt, which stops one tenant\'s ciphertext being opened as another\'s.'
    }
  ],

  related: ['zero-trust', 'iam-oauth-oidc', 'data-privacy', 'devsecops', 'gitops', 'twelve-factor']
});
