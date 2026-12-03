(function () {
/* triage workload model for the calculator */
function calc(v) {
  const alerts = v.deps / 1000 * v.rate;                 // new findings per month
  const manual = alerts * (1 - v.af / 100);              // not closed by an auto-merged update
  const triageH = manual * v.tri / 60;
  const real = manual * (1 - v.fp / 100);                // true positives that need a code change
  const FIX_H = 3;                                       // estimate: hours per manual fix
  const load = triageH + real * FIX_H;
  const rho = load / v.cap;
  const perItem = manual > 0 ? load / manual : 1;
  return { alerts, manual, triageH, real, load, rho, backlog: Math.max(0, (load - v.cap) / perItem) };
}

SD.register({
  slug: 'devsecops',
  domain: 7,
  title: 'DevSecOps & Supply Chain Security',
  examples: 'SLSA, Sigstore, CycloneDX',
  tagline: 'Your own code is a few percent of what you ship. <b>Scan</b> what you write, <b>list</b> what you import in a software bill of materials (SBOM), <b>sign</b> what you build and record how it was built, and <b>verify</b> it all before it runs.',
  tldr: {
    problem: 'Most of the code in a modern service was written by strangers. It is downloaded from public package stores, called <b>registries</b> (npm, Maven Central), and built by automated build servers that hold the passwords to production. Attackers no longer need to break into your running app. They poison the <b>supply chain</b>: a library you import, the build server, or a script the build downloads.',
    idea: 'Put <b>automated checks (gates)</b> at each stage of the pipeline. At commit: secret scanning and static application security testing (<b>SAST</b>: a tool reads your source code for risky patterns). On imported libraries: software composition analysis (<b>SCA</b>: compare them against lists of known vulnerabilities). Later: container image scanning, scanning of infrastructure as code (<b>IaC</b>), and dynamic application security testing (<b>DAST</b>: attack the running app in staging). Keep a software bill of materials (<b>SBOM</b>: the list of every component) for each build output. Let the continuous integration (<b>CI</b>) system, the service that builds your code, <b>sign</b> each build and record how it was made (<b>provenance</b>) using the SLSA (Supply-chain Levels for Software Artifacts), in-toto and Sigstore standards. Finally, let the cluster <b>run only signed images</b> built by your pipeline.',
    insight: 'Scanners find <i>known bad</i> code: code with a published flaw, listed as a CVE (Common Vulnerabilities and Exposures) entry. They do nothing against a trusted maintainer who ships a backdoor (xz) or a hacked build server (SolarWinds). So you need both <b>detection</b> (scans, SBOM) and <b>integrity</b>, which means proof that nothing was swapped on the way (pinned versions, a private proxy, provenance, signature checks). And all of it fails if developers drown in false alarms.',
    numbers: [
      { v: '35+', l: 'organisations Alex Birsan reached with dependency confusion in 2021 (his write-up)' },
      { v: 'CVSS 10.0', l: 'the highest score on the Common Vulnerability Scoring System (CVSS), given to the xz-utils backdoor CVE-2024-3094, in releases 5.6.0 and 5.6.1 (2024)' },
      { v: 'L1–L3', l: 'the three Build levels of SLSA v1.0, from L1 (a build record exists) to L3 (a hardened build platform), published by the Open Source Security Foundation (OpenSSF), April 2023' }
    ]
  },

  intro: {
    what: 'When you write a service, you write only a small part of what runs. The rest is <b>dependencies</b>: open-source libraries you import, plus the libraries those import (called <b>transitive</b> dependencies). They are downloaded from public <b>registries</b>, which are package stores such as npm (JavaScript) and Maven Central (Java). Anyone can publish a package there.<br><br>Your code becomes something you can run through a <b>pipeline</b>: an automated sequence of build, test and deploy steps. The service that runs it is called continuous integration (<b>CI</b>). The output is an <b>artefact</b>, usually a container image. The CI system holds powerful credentials, because it must push images and deploy to production.<br><br>The <b>software supply chain</b> is everything on that path: your source code, the dependencies, the build tools, the CI system and the place images are stored. An attacker who changes any one link changes what runs in production, without touching your code or your servers.<br><br><b>DevSecOps</b> (development, security and operations done together) means building security checks <i>into</i> that pipeline, so they run on every change, instead of one security review at the end. The checks are of two kinds:<br>• <b>Detection</b> looks for known problems. Scanners read your code, compare your dependencies with lists of published vulnerabilities, and look for passwords committed by mistake. A software bill of materials (<b>SBOM</b>) lists every component inside each artefact, so you can later answer "where do we run library X?".<br>• <b>Integrity</b> proves that nothing was swapped along the way. You pin exact versions, fetch packages through a registry you control, <b>sign</b> each image, record how it was built (<b>provenance</b>), and let production refuse any image whose signature does not check out.<br><br>You need both kinds. A scanner cannot flag malicious code that nobody has reported yet. A signature cannot tell you that the signed code is safe. Together they answer one question: <b>is what we are about to run exactly what we meant to build, from parts we trust?</b>',
    analogy: {
      icon: '🥫',
      title: 'A food factory with labels and seals',
      text: 'A food factory checks every delivery of ingredients (<b>dependency scanning</b>), keeps an ingredient list on every package (<b>SBOM</b>), records which line and batch made it (<b>provenance</b>), and puts a tamper-evident seal on the lid (<b>signature</b>). The shop refuses any jar with a broken seal (<b>admission control</b>). Where it breaks down: a seal proves who packed the jar, not that the recipe was safe. A signed build of a backdoored library is still backdoored.'
    },
    problem: 'Your team uses <code>acme-auth</code> version 1.4.2, an internal package stored in your company registry. An attacker learns the name and publishes a package with the same name, <code>acme-auth</code> version <b>99.0.0</b>, on the public npm registry.<br><br>Your build tool is set up to look in both places. It finds 1.4.2 inside and 99.0.0 outside, and follows its normal rule: <b>take the highest version</b>. It installs the attacker\'s package. An npm package can run a script while it is being installed, so the attacker\'s code now runs on a CI machine that holds your cloud credentials.<br><br>No scanner raises an alarm. A vulnerability scanner looks for packages with a published flaw, listed as a CVE (Common Vulnerabilities and Exposures) entry. This package has none. It is not a flawed copy of your library; it is simply not yours. This attack is called <b>dependency confusion</b>.<br><br>The question this topic answers is: <b>how do you trust code you did not write, built on machines you do not watch?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Install from the internet, build, ship',
        text: 'The obvious pipeline: run <code>npm install</code> or <code>mvn package</code> straight from the public registries, build the image on a CI server that runs for months, push the image, deploy it. A security team runs a scan before each quarterly release. <b>This works until</b> someone publishes a bad package or reaches the build server. Nothing checks where a package came from, and nothing checks that the image in production is the one you built.',
        scene: {
          nodes: [
            { id: 'dev', label: 'Developer', sub: 'git push', kind: 'client', at: [70, 0] },
            { id: 'ci', label: 'CI server', sub: 'long-lived', kind: 'compute', at: [210, 0] },
            { id: 'pub', label: 'Public registry', sub: 'npm · Maven', kind: 'external', at: [350, 0] },
            { id: 'img', label: 'Image', sub: 'unsigned', kind: 'store', at: [210, 110] },
            { id: 'k8s', label: 'Production', sub: 'runs anything', kind: 'service', at: [210, 220] }
          ],
          edges: [{ from: 'dev', to: 'ci' }, { from: 'ci', to: 'pub' }, { from: 'ci', to: 'img' }, { from: 'img', to: 'k8s' }],
          flow: ['dev>ci', 'ci>pub', 'ci>img', 'img>k8s']
        }
      },
      {
        stage: 'breaks',
        title: 'Poisoned parts, no way to tell',
        text: 'A look-alike package gets installed, and so does a public package that copies an internal name. The CI server leaks its access tokens. Months later a critical vulnerability is published for a logging library, and nobody can say <b>which services contain it</b>, because there is no list of what is inside each image. <b>This is the problem:</b> the pipeline trusts every input, and you have no record of what you shipped.',
        scene: {
          nodes: [
            { id: 'dev', label: 'Developer', sub: 'git push', kind: 'client', at: [70, 0] },
            { id: 'ci', label: 'CI server', sub: 'tokens stolen', kind: 'compute', at: [210, 0] },
            { id: 'pub', label: 'Public registry', sub: 'acme-auth 99.0', kind: 'external', at: [350, 0] },
            { id: 'img', label: 'Image', sub: 'contents unknown', kind: 'store', at: [210, 110] },
            { id: 'k8s', label: 'Production', sub: 'runs malware', kind: 'service', at: [210, 220] }
          ],
          edges: [{ from: 'dev', to: 'ci' }, { from: 'ci', to: 'pub', bidi: true }, { from: 'ci', to: 'img' }, { from: 'img', to: 'k8s' }],
          flow: ['ci>pub', 'pub>ci', 'ci>img', 'img>k8s'],
          err: ['pub', 'ci', 'k8s'],
          warn: ['img'],
          badges: { pub: ['malicious', 'err'], k8s: ['compromised', 'err'], img: ['no SBOM', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Gate, inventory, sign, verify',
        text: 'Dependencies come only through a <b>private proxy</b>: a registry you run, which serves internal names itself and never looks for them outside. Each build runs on a <b>fresh runner</b> (a build machine that is created for one job and then deleted), scans code and dependencies, writes an <b>SBOM</b>, and signs the image together with a <b>provenance record</b>. The cluster runs only images whose signature it can verify. <b>This is the fix because</b> every attack now meets a check: a package from the wrong source is refused, a known flaw is found by a scan, a swapped image fails the signature check, and the SBOM tells you where to patch. If you cannot yet say what is deployed, <b>start smaller</b>: scanning and an SBOM first, signing afterwards.',
        scene: {
          nodes: [
            { id: 'dev', label: 'Developer', sub: 'git push', kind: 'client', at: [70, 0] },
            { id: 'ci', label: 'CI runner', sub: 'ephemeral · scans', kind: 'compute', at: [210, 0] },
            { id: 'pub', label: 'Private proxy', sub: 'scoped names', kind: 'store', at: [350, 0] },
            { id: 'img', label: 'Image', sub: 'SBOM · signed', kind: 'store', at: [210, 110] },
            { id: 'adm', label: 'Admission', sub: 'verify signature', kind: 'policy', at: [350, 110] },
            { id: 'k8s', label: 'Production', sub: 'signed only', kind: 'service', at: [210, 220] }
          ],
          edges: [{ from: 'dev', to: 'ci' }, { from: 'ci', to: 'pub' }, { from: 'ci', to: 'img' }, { from: 'img', to: 'adm' }, { from: 'adm', to: 'k8s' }],
          flow: ['dev>ci', 'ci>pub', 'ci>img', 'img>adm', 'adm>k8s'],
          ok: ['pub', 'img', 'adm', 'k8s'],
          badges: { adm: ['verified', 'ok'], img: ['provenance', 'ok'] }
        }
      }
    ],
    usedBy: ['Google (SLSA, Binary Authorization)', 'Kubernetes (signed releases, SBOMs)', 'npm and PyPI (Sigstore-based provenance)', 'GitHub (Dependabot, artifact attestations)', 'US federal software suppliers, under Executive Order (EO) 14028', 'Linux distributions (reproducible builds)'],
    whenToUse: [
      'Any team that ships software built from <b>open-source dependencies</b>, which is nearly every team',
      'You sell to <b>regulated or government customers</b> who ask for SBOMs, attestations or SLSA levels',
      'Your CI system holds <b>production credentials</b>, so a compromised build is a compromised company'
    ],
    whenNot: [
      'Do not start with signing everything if you cannot yet say <b>what is deployed</b>: inventory (SBOM) and patching come first',
      'Do not use gates as a substitute for design review: logic flaws and missing permission checks are found by <a href="threat-modeling.html">Threat Modeling</a>, not scanners',
      'Do not block every build on every "high" finding on day one: a gate that fails all the time gets switched off. Start by warning only, then tighten step by step'
    ],
    glossary: [
      { term: 'Dependency (direct, transitive)', def: 'A library your code imports. A direct dependency is one you chose. A transitive dependency is one that your dependencies import, often without you knowing.' },
      { term: 'Registry', def: 'A store that packages or images are downloaded from. Public: npm, Maven Central, PyPI. Private: one your company runs.' },
      { term: 'CI / pipeline / runner', def: 'Continuous integration (CI) is the service that builds and tests every change. The pipeline is its list of steps. A runner is the machine that executes one job; an ephemeral runner is created for one job and deleted after it.' },
      { term: 'Artefact / image / digest', def: 'An artefact is a build output, usually a container image. Its digest is a hash of its exact bytes: change one byte and the digest changes. A tag such as <code>api:1.4</code> is only a movable name.' },
      { term: 'CVE / CVSS', def: 'CVE (Common Vulnerabilities and Exposures) is the public catalogue that gives each known vulnerability an id such as CVE-2021-44228. CVSS (Common Vulnerability Scoring System) scores severity from 0 to 10.' },
      { term: 'KEV / EPSS', def: 'Two ways to rank findings by real danger. KEV (Known Exploited Vulnerabilities) is the catalogue of flaws that attackers are already using, kept by the US Cybersecurity and Infrastructure Security Agency (CISA). EPSS (Exploit Prediction Scoring System) estimates how likely a flaw is to be exploited soon.' },
      { term: 'SAST / DAST / IAST', def: 'Three ways to test your own code. SAST (static application security testing) reads the source without running it. DAST (dynamic application security testing) attacks the running app from outside. IAST (interactive application security testing) watches from inside the running app during tests.' },
      { term: 'SCA', def: 'Software composition analysis: matching your dependency tree against vulnerability and malware databases.' },
      { term: 'IaC', def: 'Infrastructure as code: servers, networks and permissions described in files (Terraform, Kubernetes YAML). IaC scanning looks for unsafe settings in those files.' },
      { term: 'SBOM', def: 'Software bill of materials: a machine-readable list of every component in an artefact. The two formats are SPDX (Software Package Data Exchange) and CycloneDX.' },
      { term: 'VEX', def: 'Vulnerability Exploitability eXchange: a statement that a product is or is not affected by a given CVE, and why. It stops the same false alarm from being investigated again.' },
      { term: 'Signature', def: 'A cryptographic stamp on an artefact. It proves who produced it and that it has not changed since. It does not prove the content is safe.' },
      { term: 'Provenance / attestation', def: 'Provenance is a signed record of how an artefact was built: source commit, builder, inputs and output digest. An attestation is any signed statement about an artefact (its provenance, its SBOM, its scan result).' },
      { term: 'SLSA', def: 'Supply-chain Levels for Software Artifacts: a framework from the Open Source Security Foundation (OpenSSF) with levels for how trustworthy a build process is.' },
      { term: 'OIDC', def: 'OpenID Connect: a standard for proving identity with a short-lived signed token. A CI job uses it to get temporary cloud access, so no long-lived password is stored in CI.' },
      { term: 'Keyless signing', def: 'Sigstore signing with a short-lived certificate tied to an OIDC identity (for example a CI workflow), recorded in a public log. There is no long-lived private key to steal.' },
      { term: 'Admission control', def: 'A check that Kubernetes runs before it starts a workload. Here it verifies the image signature and refuses the image if the check fails.' },
      { term: 'Dependency confusion', def: 'Tricking a build into installing a public package that has the same name as a private, internal one.' },
      { term: 'Typosquat', def: 'A malicious package whose name is a small misspelling of a popular one, such as <code>reqeusts</code> for <code>requests</code>.' },
      { term: 'Lockfile / pinning', def: 'A file that records the exact version and hash of every dependency, so each build installs the same bytes. Pinning means fixing an exact version instead of "latest".' },
      { term: 'False positive / triage', def: 'A false positive is a finding that is not a real risk for you. Triage is the work of deciding, for each finding, whether it is real and how urgent it is.' },
      { term: 'MTTR', def: 'Mean time to remediate: the average time from a finding being reported to its fix being deployed. Lower is better.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Shift left and shift everywhere</b>. "Shift left" means checking earlier: fast checks in the editor, the integrated development environment (IDE), and on every pull request (PR). "Shift everywhere" adds deeper checks in CI and continuous monitoring in production',
      'Every artefact has an <b>SBOM</b> stored next to it, and you can answer "where is library X version Y running?" in minutes',
      'Dependencies come from <b>one controlled path</b>: a private proxy, internal names in a reserved namespace (a scope), and lockfiles with hashes',
      'Builds run on <b>ephemeral, isolated runners</b> with tokens that expire quickly and allow only what the job needs (issued through OIDC, not stored secrets)',
      'Every image is <b>signed</b> and carries <b>provenance</b>; the cluster <b>verifies</b> both before it runs the image',
      'Findings are <b>triaged once</b>: duplicates are merged, findings are ranked by how exploitable they are (KEV, EPSS, and reachability: whether your code can reach the vulnerable part), and false alarms are suppressed with a VEX statement and an expiry date'
    ],
    nonFunctional: [
      'Security gates add ≤ <b>5 minutes</b> to a PR build (<em>rule of thumb</em>); deep scans run in parallel or nightly',
      'Share of findings shown to developers that are false positives ≤ <b>20%</b>, or they stop reading alerts (<em>rule of thumb</em>)',
      'Mean time to remediate (MTTR): critical and reachable from the internet ≤ <b>7 days</b>; high ≤ 30 days (typical policy, set your own)',
      'The SBOM query "which services ship log4j-core &lt; 2.17.1?" is answered in ≤ <b>1 hour</b>',
      '100% of production images are signed and admitted by policy; exceptions have an end date and are logged',
      'Build level: <b>SLSA Build L2</b> (level 2: built and signed by a hosted build service) as a baseline, L3 (level 3: a hardened, isolated builder) for artefacts shipped to customers'
    ],
    outOfScope: [
      '<b>Scan-and-dump</b>: a 4,000-row PDF of findings handed to developers with no ranking and no help',
      '<b>Gate everything to block</b> on day one, so the gate is bypassed or disabled within a month',
      '<b>Signing without verifying</b>: signatures nobody checks at deploy time prove nothing',
      '<b>Floating versions</b> (<code>^1.2</code>, <code>latest</code>) that are looked up fresh from public registries on every build',
      'A <b>long-lived CI server</b> with administrator cloud keys in environment variables'
    ]
  },

  calculator: {
    intro: 'This models the monthly work that security scanners create for a team. Scanners report <b>findings</b>: possible problems in your dependencies. Some findings are closed with no human work, because an update bot raises the version and the tests pass. Every other finding needs a person to <b>triage</b> it (decide whether it is real and urgent), and the real ones also need a fix. Compare the hours of work with the hours your team has. If the work needs more hours than you have, the backlog grows every month and the time to fix has no limit. <b>Try this:</b> raise the dependencies to 10,000 and watch the backlog start growing. Then raise "closed automatically" to 60% and watch it become stable again.',
    inputs: [
      { id: 'deps', label: 'Dependencies across all services (direct + transitive)', help: 'How many libraries your services import in total, counting the libraries those libraries import. More dependencies mean more findings.', min: 100, max: 20000, value: 3000, step: 100, log: true, fmt: 'num' },
      { id: 'rate', label: 'New scanner findings per 1,000 dependencies per month', help: 'How many new problems the scanners report each month for every 1,000 dependencies. Measure your own; this is an example value.', min: 1, max: 60, value: 12 },
      { id: 'tri', label: 'Time to triage one finding', help: 'Minutes a person needs to decide whether one finding is real and urgent. Lower is better.', min: 5, max: 120, value: 25, unit: 'min' },
      { id: 'af', label: 'Closed automatically by an update bot (Renovate / Dependabot)', help: 'Share of findings fixed by an automatic version update that passes the tests and merges with no human. Higher is better.', min: 0, max: 90, value: 30, unit: '%' },
      { id: 'fp', label: 'False positives (finding does not affect you)', help: 'Share of the remaining findings that turn out to be no real risk. They still cost triage time. Lower is better.', min: 0, max: 95, value: 60, unit: '%' },
      { id: 'cap', label: 'Engineer-hours per month available for security fixes', help: 'The time your team can actually spend on this work each month. Higher gives more room.', min: 10, max: 600, value: 80, unit: 'h' }
    ],
    outputs: [
      { label: 'New findings per month', help: 'Everything the scanners report in a month. Lower is less work.', f: (v) => Math.round(calc(v).alerts) },
      { label: 'Findings that need a person (not closed automatically)', help: 'What is left after the update bot has closed its share. Lower is better.', f: (v) => Math.round(calc(v).manual) },
      { label: 'Engineer-hours per month spent on triage alone', help: 'Time spent only on deciding what is real, before any fix. Lower is better.', f: (v) => Math.round(calc(v).triageH) + ' h' },
      { label: 'Total hours: triage + real fixes (3 h each, estimate)', help: 'All the work, and its share of the hours you have. Above 100% the team can never catch up.', f: (v) => Math.round(calc(v).load) + ' h (' + Math.round(calc(v).rho * 100) + '% of capacity)' },
      { label: 'Average time to fix a finding (estimate)', help: 'The mean time to remediate (MTTR). Lower is better. It rises steeply as the team gets close to 100% busy.', f: (v) => { const r = calc(v).rho; return r >= 1 ? 'unbounded: backlog grows' : '≈ ' + Math.round(3 / (1 - r)) + ' days'; } },
      { label: 'Backlog growth per month', help: 'Findings left unhandled each month. "Stable" is good; any plus number means the pile keeps growing.', f: (v) => { const b = calc(v).backlog; return b > 0 ? '+' + Math.round(b) + ' findings' : 'stable (0)'; } }
    ],
    note: '<b>How the numbers are worked out.</b> Findings = dependencies ÷ 1,000 × the finding rate. The update bot closes its share before anyone looks. Every remaining finding costs triage time, and the real ones (not false positives) also cost a fix of 3 hours (<em>estimate</em>). The time to fix uses a simple waiting-line estimate: 3 days × 1 ÷ (1 − the share of your hours that is used). At 80% used it is 15 days; at 95% it is 60. The finding rate is an <em>example input</em>; measure your own from the scanner. <b>What to notice:</b> two inputs move the result most. One is the share <b>closed automatically</b> (good update automation). The other is the share of <b>false positives</b>, which you lower with reachability analysis, VEX statements and merging duplicates.'
  },

  api: [
    { m: 'YAML', p: '.github/workflows/release.yml', d: 'The pipeline as code: scan jobs, SBOM generation, <code>id-token: write</code> so the job can get an identity token for keyless signing, and the smallest possible <code>permissions</code> for every other job.' },
    { m: 'DOC', p: 'bom.cdx.json / *.spdx.json', d: 'The <b>SBOM</b> for one artefact: components with name, version, supplier, package URL (PURL), a standard id for a package, and hashes, plus the dependency graph, author and timestamp. These are the minimum elements set by the US National Telecommunications and Information Administration (NTIA).' },
    { m: 'DOC', p: 'VEX statement (OpenVEX / CycloneDX)', d: 'Per CVE and product: <code>not_affected</code> + justification (e.g. vulnerable code not reachable), <code>affected</code> + action, <code>fixed</code>, or <code>under_investigation</code>.' },
    { m: 'EVENT', p: 'in-toto attestation (SLSA provenance)', d: 'A signed statement about one image. Subject = the image digest. Content = builder id, source repo and commit, build parameters, resolved dependencies. Stored next to the image in the image registry, which follows the Open Container Initiative (OCI) format.' },
    { m: 'POLICY', p: 'Kyverno ClusterPolicy verifyImages', d: 'Which image references must be signed, by which <b>identity</b> (workflow URL) and <b>issuer</b> (OIDC provider), and which attestations must be present.' },
    { m: 'POLICY', p: 'Vulnerability SLA & exception policy', d: 'The fix deadline you promise, called a service level agreement (SLA): severity × exposure → deadline. Also who may accept a risk, for how long, and where that is recorded. Gate thresholds per stage (warn or block).' }
  ],
  dataModel: [
    { name: 'sbom_component', store: 'Postgres / Dependency-Track', fields: [['artifact_digest', 'text', 'pk'], ['purl', 'text', 'pk'], ['name', 'text', 'idx'], ['version', 'text'], ['supplier', 'text'], ['sha256', 'text'], ['direct', 'bool'], ['service', 'text', 'idx']], note: 'One row per component per artefact. The Log4Shell question is <code>WHERE name = \'log4j-core\' AND version &lt; \'2.17.1\'</code> joined to what is deployed.' },
    { name: 'finding', store: 'Postgres', fields: [['id', 'uuid', 'pk'], ['artifact_digest', 'text', 'fk'], ['cve', 'text', 'idx'], ['severity', 'enum'], ['in_kev', 'bool'], ['epss', 'numeric'], ['reachable', 'bool'], ['status', 'enum'], ['vex_justification', 'text'], ['due_at', 'timestamptz', 'idx']], note: 'De-duplicated across scanners. Status: open, fixed, not_affected (with VEX), risk_accepted (with owner and expiry).' },
    { name: 'attestation', store: 'OCI registry + Rekor', fields: [['subject_digest', 'text', 'pk'], ['predicate_type', 'text', 'pk'], ['builder_id', 'text'], ['source_uri', 'text'], ['source_commit', 'text'], ['cert_identity', 'text'], ['rekor_log_index', 'bigint']], note: 'Provenance, SBOM and scan results attached as attestations to the same image digest.' }
  ],

  architecture: {
    title: 'A software supply chain with gates at every stage',
    nodes: [
      { id: 'dev', label: 'Developer', sub: 'IDE · pre-commit', kind: 'client', wide: [90, 50], tall: [70, 0], tip: 'Fast feedback: secrets scanning in a pre-commit hook, SAST and SCA hints in the IDE.' },
      { id: 'repo', label: 'Git repo / PR', sub: 'review · branch rules', kind: 'service', wide: [280, 50], tall: [210, 0], tip: 'Protected branches, required reviews, signed commits optional. PR checks run SAST, secrets and SCA on the diff.' },
      { id: 'ci', label: 'CI runner', sub: 'ephemeral · OIDC', kind: 'compute', wide: [480, 50], tall: [350, 105], tip: 'A fresh virtual machine (VM) or container per job, destroyed after. Gets short-lived cloud credentials through OIDC instead of stored secrets.' },
      { id: 'scan', label: 'Scanners', sub: 'SAST · SCA · image', kind: 'policy', wide: [680, 50], tall: [350, 210], tip: 'Semgrep/CodeQL (SAST), Trivy/Grype (SCA and image), Checkov/tfsec (IaC), gitleaks (secrets). Gate policy: warn or block by severity.' },
      { id: 'sbom', label: 'SBOM + VEX store', sub: 'Dependency-Track', kind: 'store', wide: [880, 50], tall: [350, 315], tip: 'CycloneDX or SPDX per artefact, continuously re-matched against new CVEs. VEX records which CVEs do not apply.' },
      { id: 'pub', label: 'Public registries', sub: 'npm · Maven Central', kind: 'external', wide: [90, 170], tall: [70, 105], tip: 'Where typosquats, protestware and dependency-confusion packages live.' },
      { id: 'reg', label: 'Private proxy', sub: 'scoped internal names', kind: 'store', wide: [280, 170], tall: [210, 105], tip: 'Artifactory/Nexus/CodeArtifact. Internal names resolve only internally; public packages are cached, scanned and can be quarantined.' },
      { id: 'sign', label: 'Sigstore', sub: 'Fulcio · Rekor', kind: 'external', wide: [680, 170], tall: [210, 210], tip: 'Fulcio issues a short-lived certificate for the CI workflow identity; Rekor records the signature in a transparency log.' },
      { id: 'dast', label: 'Staging + DAST', sub: 'DAST scanner · IAST agent', kind: 'service', wide: [880, 170], tall: [210, 315], tip: 'Dynamic scanning against a running build, for example with ZAP (Zed Attack Proxy, an open-source scanner): finds misconfigurations and injection that static tools miss.' },
      { id: 'oci', label: 'OCI registry', sub: 'image + attestations', kind: 'store', wide: [480, 290], tall: [70, 210], tip: 'Stores the image by digest, plus its signature, SBOM attestation and SLSA provenance.' },
      { id: 'adm', label: 'Admission control', sub: 'Kyverno verifyImages', kind: 'policy', wide: [680, 290], tall: [70, 315], tip: 'A Kubernetes admission webhook that checks the signature, signer identity and attestations before a pod is created.' },
      { id: 'k8s', label: 'Production', sub: 'Kubernetes', kind: 'service', wide: [880, 290], tall: [70, 420], tip: 'Only verified images run. Runtime monitoring and continuous SBOM matching catch what slipped through.' }
    ],
    edges: [
      { from: 'dev', to: 'repo' },
      { from: 'repo', to: 'ci' },
      { from: 'ci', to: 'reg' },
      { from: 'reg', to: 'pub', label: 'cache' },
      { from: 'ci', to: 'scan' },
      { from: 'scan', to: 'sbom' },
      { from: 'ci', to: 'sign' },
      { from: 'ci', to: 'oci' },
      { from: 'oci', to: 'adm' },
      { from: 'adm', to: 'sign', dashed: true, label: 'verify' },
      { from: 'adm', to: 'k8s' },
      { from: 'k8s', to: 'dast', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'happy', title: 'Normal day: a clean release passes every check', tone: 'info',
      steps: [
        { text: 'A developer pushes a change. A <b>pre-commit hook</b> (a script that runs before the commit is accepted) finds no passwords or keys. The pull request (PR) runs static analysis (SAST) on the changed code and a dependency check (SCA) in about two minutes. Nothing new is found.', status: 'correct', flow: ['dev>repo', 'repo>ci', 'ci>scan'], badges: { scan: ['0 new high', 'ok'] } },
        { text: 'A fresh build machine (runner) downloads dependencies <b>only through the private proxy</b>. It uses the lockfile, which lists the exact version and hash of every package. The hashes match, so the build gets the same bytes as last time.', status: 'correct', flow: ['ci>reg'], ok: ['reg'], badges: { reg: 'hashes match' } },
        { text: 'The build writes an <b>SBOM</b> in CycloneDX format: the list of every component in the image. It scans the image with Trivy, and stores the SBOM so it can be re-checked each time a new vulnerability is published.', status: 'correct', flow: ['ci>scan', 'scan>sbom'], badges: { sbom: '412 components' } },
        { text: 'The tool cosign signs the image with <b>keyless signing</b>. Fulcio (the Sigstore certificate service) issues a short-lived certificate that names this CI workflow. Rekor (the Sigstore public log) records the signature. The SBOM and the provenance are attached to the image as signed statements (attestations).', status: 'correct', flow: ['ci>sign', 'ci>oci'], ok: ['sign', 'oci'], badges: { oci: 'sig + 2 attestations' } },
        { text: 'On deploy, <b>Kyverno</b> (the admission controller) checks three things before it lets the pod start: the signature is valid, the signer is our release workflow, and the provenance is present. All pass, so the image runs.', status: 'correct', flow: ['oci>adm', 'adm>sign', 'adm>k8s'], ok: ['adm', 'k8s'], badges: { adm: ['verified', 'ok'] }, tone: 'ok' },
        { text: '<b>This is the result you want</b>: every stage added evidence, and production checked it. <b>Choose this full chain</b> for anything that runs in production or is shipped to customers. For a prototype that never leaves a laptop, scanning alone is enough.', status: 'choose', nodes: ['adm', 'k8s'], ok: ['adm', 'k8s'], badges: { adm: ['verified', 'ok'] } }
      ]
    },
    {
      id: 'confusion', title: 'Attack: a public package copies an internal name', tone: 'err',
      steps: [
        { text: 'An attacker sees the internal package name <code>acme-auth</code> in a leaked <code>package.json</code>. They publish <code>acme-auth@99.0.0</code> on public npm, with an install script that sends data to their server.', status: 'problem', nodes: ['pub'], err: ['pub'], badges: { pub: ['acme-auth 99.0', 'err'] } },
        { text: 'An old build job looks for packages in <b>both</b> the internal and the public registry. The tool picks the <b>highest version</b> it can see, and that is the attacker\'s. This is <b>dependency confusion</b>.', status: 'wrong', flow: ['ci>pub'], err: ['ci'], badges: { ci: ['postinstall runs', 'err'] }, labels: { reg: { label: 'Bypassed', sub: 'job uses both' } } },
        { text: 'The install script runs on the build machine and can read its environment, including tokens. The dependency scanner (SCA) reports nothing, because the package has <b>no CVE</b>. It is not a vulnerable copy of our library. It is simply not ours. <b>A scanner cannot fix this.</b>', status: 'wrong', nodes: ['scan'], warn: ['scan'], badges: { scan: ['no CVE → pass', 'warn'] }, tone: 'err' },
        { text: '<b>The fix</b> is a rule about where names come from. Internal packages live in a <b>scope</b>, a reserved name prefix such as <code>@acme/*</code>. The file <code>.npmrc</code> maps that scope to the private registry only, and the proxy refuses to fetch that scope from outside.', status: 'fix', flow: ['ci>reg'], ok: ['reg'], badges: { reg: ['@acme → internal only', 'ok'] } },
        { text: 'Add a second layer in case a bad package still gets in. Use an ephemeral runner, so nothing survives the job. Give each job an OpenID Connect (OIDC) token that works for that job only. Allow outbound network traffic only to listed hosts, so an install script cannot reach the internet.', status: 'fix', nodes: ['ci'], ok: ['ci'], badges: { ci: ['ephemeral · no egress', 'ok'] }, tone: 'ok' },
        { text: '<b>Wrong:</b> relying on a vulnerability scanner for this attack. <b>Right:</b> a private proxy with scoped internal names. <b>Choose the proxy</b> as soon as you have even one internal package.', status: 'choose', nodes: ['reg', 'pub'], ok: ['reg'], err: ['pub'], badges: { reg: ['owns internal names', 'ok'] } }
      ]
    },
    {
      id: 'log4shell', title: 'A critical flaw is published: where do we run it?', tone: 'warn',
      steps: [
        { text: 'December 2021: CVE-2021-44228, known as Log4Shell, is published for the Java logging library log4j-core, versions 2.0-beta9 to 2.14.1. The first question from leadership: <b>which of our 600 services are affected?</b> Without a list of components, answering means searching every repository by hand.', status: 'problem', nodes: ['sbom'], warn: ['sbom'], badges: { sbom: ['CVE published', 'warn'] } },
        { text: 'With an SBOM stored for every artefact, it is one query: find components named <code>log4j-core</code> below the fixed version, and join that to what is deployed. The answer comes in minutes and includes <b>transitive</b> copies, the ones pulled in by other libraries.', status: 'correct', nodes: ['sbom', 'k8s'], ok: ['sbom'], badges: { sbom: ['38 artefacts', 'ok'] } },
        { text: 'The update bot Renovate opens upgrade PRs across the repositories. Each one rebuilds, rescans and re-signs. Some services ship the library file but never pass user input to it. Those teams publish a <b>VEX</b> statement saying "not_affected", with the reason, so the finding stops coming back.', status: 'fix', flow: ['repo>ci', 'ci>scan', 'ci>sign', 'ci>oci'], badges: { repo: '38 PRs' } },
        { text: 'An admission policy can temporarily <b>refuse any image whose SBOM lists the vulnerable version</b>, so nobody redeploys an old build by accident.', status: 'fix', flow: ['oci>adm', 'adm>k8s'], warn: ['adm'], badges: { adm: ['deny log4j < 2.17.1', 'warn'] }, tone: 'ok' },
        { text: 'An SBOM does not prevent the flaw. <b>It is the right tool for fast response</b>: it turns weeks of searching into one query. <b>Choose to keep one per artefact</b>, built from the final image, before you invest in anything more advanced.', status: 'choose', nodes: ['sbom'], ok: ['sbom'], badges: { sbom: ['inventory first', 'ok'] } }
      ]
    },
    {
      id: 'tamper', title: 'A swapped image, and a backdoor from a trusted source', tone: 'err',
      steps: [
        { text: 'An attacker who can write to the image registry replaces <code>api:1.4</code> with a modified image. The tag (the name) is the same, but it now points to a different <b>digest</b>, the hash of the image contents.', status: 'problem', nodes: ['oci'], err: ['oci'], badges: { oci: ['tag swapped', 'err'] } },
        { text: 'Admission control looks for a signature on that digest made by <b>our release workflow</b>. There is none, so the pod is <b>rejected</b>. <b>This is the right result:</b> signing plus verification stops a swapped image.', status: 'correct', flow: ['oci>adm', 'adm>sign'], ok: ['adm'], err: ['oci'], badges: { adm: ['no valid signature', 'ok'] } },
        { text: 'Now the harder case, like <b>xz-utils in 2024</b>. A trusted maintainer of an outside project ships a backdoor in a signed, properly built release. Our build is honest, so our provenance is valid. Our SBOM lists the library. Scanners have no CVE for it yet. <b>Every check passes and the backdoor is inside.</b>', status: 'problem', nodes: ['pub', 'reg', 'sbom'], err: ['pub'], warn: ['reg', 'sbom'], badges: { pub: ['backdoored release', 'err'] }, tone: 'err' },
        { text: 'Nothing blocks this completely. What reduces the damage: <b>pin</b> versions and wait some days before adopting a new release (a cool-down); use a proxy that can <b>quarantine</b> (hold back) a release; and keep an SBOM, so that once the backdoor is disclosed you can find and roll back every copy within hours.', status: 'tradeoff', nodes: ['reg', 'sbom'], ok: ['reg', 'sbom'], badges: { reg: ['quarantine', 'ok'], sbom: ['find all copies', 'ok'] }, tone: 'warn' },
        { text: '<b>Signatures are the right defence</b> against an artefact changed after the build. <b>They are the wrong defence</b> against bad code from a trusted source, because that code is signed too. For that case, choose slow adoption of new versions and fast rollback.', status: 'choose', nodes: ['adm', 'reg'], ok: ['adm'], badges: { adm: ['stops swaps only', 'info'] } }
      ]
    },
    {
      id: 'scale', title: '400 repositories: too many alerts', tone: 'warn',
      steps: [
        { text: 'Scanners are switched on in all 400 repositories, set to block every "high" finding. Week one brings <b>thousands of findings</b>. Most are in test code or in code that can never be reached, and many are the same issue reported by two tools.', status: 'problem', flow: ['repo>ci', 'ci>scan'], err: ['scan'], badges: { scan: ['builds red', 'err'] } },
        { text: 'Teams add <code>--skip</code> flags and mark everything "won\'t fix". Real issues hide in the noise. <b>This is the wrong outcome:</b> the gate still exists, but it no longer stops anything. This state is called alert fatigue.', status: 'wrong', nodes: ['repo'], err: ['repo'], badges: { repo: ['gate bypassed', 'err'] } },
        { text: '<b>The fix:</b> block only on three things. <b>New</b> findings in the changed code. Critical findings that attackers are known to exploit, listed in the Known Exploited Vulnerabilities (KEV) catalogue kept by CISA. And committed secrets. Everything else becomes a ticket with a deadline.', status: 'fix', nodes: ['scan'], ok: ['scan'], badges: { scan: ['block: new crit / KEV', 'ok'] } },
        { text: 'Shrink the queue that people must handle. The update bot groups small patch updates and merges them automatically when tests pass. Reachability analysis removes findings in code that is never called. VEX statements stop the same false positive from coming back. Tighten the thresholds a little each quarter.', status: 'fix', flow: ['scan>sbom'], ok: ['sbom', 'repo'], badges: { sbom: ['VEX suppressions', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose warn-only</b> for the first weeks, while you measure the noise. <b>Choose to block</b> only on findings that are new, serious and real. <b>Never</b> block on everything from day one: a gate that is usually wrong gets switched off.', status: 'choose', nodes: ['scan'], ok: ['scan'], badges: { scan: ['few, correct blocks', 'ok'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'No single control covers every attack. Ask for each threat: <b>is it known bad code, code from the wrong place, or code changed after the build?</b> Each answer needs a different control. A mature pipeline uses all of them, added in the order below.', status: 'choose', nodes: ['ci'], badges: { ci: ['one control per threat', 'info'] } },
        { text: '<b>Known vulnerabilities and leaked secrets:</b> choose <b>scanners</b> (SAST, SCA, secret and image scans) plus an <b>SBOM</b> per artefact. Do this first. It is cheap, and the SBOM is what you need on the day a flaw like Log4Shell is published.', status: 'correct', flow: ['ci>scan', 'scan>sbom'], ok: ['scan', 'sbom'], badges: { sbom: ['what do we run?', 'ok'] }, tone: 'ok' },
        { text: '<b>Packages from the wrong place</b> (dependency confusion, typosquats): choose a <b>private proxy</b> with scoped internal names, lockfiles with hashes, and build machines with no general internet access. A scanner cannot do this job.', status: 'correct', flow: ['ci>reg'], ok: ['reg'], err: ['pub'], badges: { reg: ['one controlled path', 'ok'] }, tone: 'ok' },
        { text: '<b>Artefacts changed after the build</b> (swapped image, hacked registry): choose <b>signing with provenance</b>, and <b>verify</b> the signer at admission. Add this once the first two are in place, and first for what you ship to customers.', status: 'correct', flow: ['ci>sign', 'oci>adm', 'adm>k8s'], ok: ['sign', 'adm'], badges: { adm: ['signed by us only', 'ok'] }, tone: 'ok' },
        { text: '<b>How strict should a gate be?</b> Warn only while you tune it. Then block on secrets and on new critical or known-exploited findings. Automate updates so that fixes arrive as small, tested PRs. This is a trade: stricter gates stop more, and annoy more.', status: 'tradeoff', nodes: ['scan', 'repo'], badges: { scan: ['warn → block new', 'info'] } },
        { text: '<b>Never:</b> sign images that nobody verifies; block every build on every finding from day one; or believe that a scanner protects you from a trusted maintainer who ships a backdoor. For that last case, only slow adoption and fast rollback help.', status: 'wrong', nodes: ['pub', 'adm'], err: ['pub'], badges: { pub: ['trusted is not safe', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are setting up the pipeline for a mid-size organisation: 150 services, about 3,000 dependencies, 40 deploys a day. Pick one option in each row, then read the diagram, the meters and the verdict. A green bar is good and a red bar is bad. The meters are an <em>illustrative model</em>. They test your choices against six threats, the same six as in the widget below: a library with a known vulnerability (CVE), a leaked secret, a typosquat package, dependency confusion, an unsigned image, and a tampered artefact.',
    meterHelp: {
      'Threats stopped (of 6)': 'How many of the six threats your setup catches. "Blocked" means the build or deploy is stopped. "Warned" means it was reported but shipped anyway. More blocked is better.',
      'Build time added': 'Extra minutes that the checks add to every build. Lower is better.',
      'Developer friction': 'How often the checks get in the way of normal work. Lower is better: when friction is high, people start to bypass the gates.',
      'Mean time to remediate': 'Average days from a vulnerability being found to its fix being deployed. Lower is better.',
      'Compliance evidence': 'What you can show an auditor or a customer who asks for proof of how your software is built. More is better.',
      'Dependency-confusion exposure': 'Whether a public package can take the place of an internal one with the same name. "Closed" is good, "open" is bad.'
    },
    controls: [
      { id: 'gates', label: 'Checks in the pipeline (gates)', hint: 'Which automatic security checks run on every build.', type: 'seg', value: 'sca', options: [
        { v: 'none', l: 'None', hint: 'No checks. Fastest build. You find out about problems from the news.' }, { v: 'sca', l: 'SCA only', hint: 'Software composition analysis: compare your libraries with lists of known vulnerabilities. Cheap and quick. Misses secrets, swapped images and tampering.' }, { v: 'full', l: 'SAST + SCA + secrets + image', hint: 'Also read your own code for flaws (SAST), look for committed passwords, and scan the container image. Finds more, and adds minutes to each build.' }, { v: 'signed', l: '+ signing & provenance', hint: 'All scans, plus sign each image and record how it was built, and let production refuse unsigned images. The only option that stops a swapped or tampered image.' }] },
      { id: 'policy', label: 'What a finding does to the build', hint: 'Whether a finding only shows a warning or stops the build.', type: 'seg', value: 'warn', options: [
        { v: 'warn', l: 'Warn only', hint: 'Report the finding and ship anyway. No friction, and easy to ignore. Good while you are tuning.' }, { v: 'crit', l: 'Block critical', hint: 'Stop the build on critical findings only. Real protection with moderate friction.' }, { v: 'high', l: 'Block high+', hint: 'Stop the build on high and critical findings. Stops the most, and fails the most builds.' }] },
      { id: 'reg', label: 'Where packages come from', hint: 'The registry that the build downloads dependencies from.', type: 'seg', value: 'public', options: [
        { v: 'public', l: 'Public, direct', hint: 'Download straight from npm or Maven Central. No setup. A public package can pretend to be an internal one.' }, { v: 'proxy', l: 'Private proxy, scoped names', hint: 'A registry you run. It serves internal names itself and can hold back suspicious new packages. Needs setup and upkeep.' }] },
      { id: 'upd', label: 'How dependencies get updated', hint: 'Who raises library versions when a fix is released.', type: 'seg', value: 'none', options: [
        { v: 'none', l: 'Manual', hint: 'People update when they remember. No bot noise. Fixes take the longest to arrive.' }, { v: 'bot', l: 'Dependabot PRs', hint: 'A bot opens one pull request per update. Faster fixes, and many PRs to review.' }, { v: 'grouped', l: 'Renovate: grouped, auto-merge patches', hint: 'A bot groups small updates and merges them by itself when tests pass. Fastest fixes and least review work. Needs tests you trust.' }] }
    ],
    evaluate(s) {
      const G = { none: 0, sca: 1, full: 2, signed: 3 }[s.gates];
      const blockSev = { warn: 99, crit: 4, high: 3 }[s.policy];
      // threats: [name, severity (4 crit / 3 high), which control finds it]
      const T = [
        ['CVE in library', 3, G >= 1 ? 'scan' : null],
        ['Leaked secret', 3, G >= 2 ? 'scan' : null],
        ['Typosquat', 4, s.reg === 'proxy' ? 'proxy' : G >= 1 ? 'scan' : null],
        ['Dependency confusion', 4, s.reg === 'proxy' ? 'proxy' : null],
        ['Unsigned image', 3, G >= 3 ? 'adm' : null],
        ['Tampered artefact', 4, G >= 3 ? 'adm' : null]
      ];
      let blocked = 0, warned = 0;
      const missed = [];
      T.forEach(([n, sev, by]) => {
        if (!by) { missed.push(n); return; }
        if (by !== 'scan' || sev >= blockSev) blocked++; else warned++;
      });
      const caught = blocked + 0.4 * warned;
      const buildMin = [0, 1.5, 5, 6][G] + (s.reg === 'proxy' ? -0.5 : 0);
      let friction = (s.policy === 'high' ? 0.35 : s.policy === 'crit' ? 0.18 : 0.05) * (G === 0 ? 0 : G >= 2 ? 1.4 : 1);
      if (s.upd === 'bot') friction += 0.15; if (s.upd === 'grouped') friction += 0.05;
      friction = Math.min(1, friction);
      const mttr = s.upd === 'grouped' ? 6 : s.upd === 'bot' ? 18 : 60;
      const mttrV = G === 0 ? 'unknown (no scanning)' : '≈ ' + mttr + ' days';
      const comp = (G >= 1 ? 1 : 0) + (G >= 3 ? 2 : 0) + (s.policy !== 'warn' ? 1 : 0) + (s.reg === 'proxy' ? 1 : 0);
      const compV = G >= 3 && s.reg === 'proxy' ? 'SBOM + SLSA L2–3 evidence' : G >= 3 ? 'SBOM + provenance' : G >= 1 ? 'SBOM possible, no provenance' : 'nothing to show an auditor';
      const metrics = [
        { k: 'Threats stopped (of 6)', v: blocked + ' blocked · ' + warned + ' warned', s: caught / 6, hint: missed.length ? 'missed: ' + missed.join(', ') : 'all covered' },
        { k: 'Build time added', v: '+' + Math.max(0, buildMin).toFixed(1) + ' min', s: 1 - Math.max(0, buildMin) / 8 },
        { k: 'Developer friction', v: friction < 0.2 ? 'low' : friction < 0.45 ? 'moderate' : 'high: bypass risk', s: 1 - friction },
        { k: 'Mean time to remediate', v: mttrV, s: G === 0 ? 0.05 : mttr <= 7 ? 0.9 : mttr <= 20 ? 0.6 : 0.2 },
        { k: 'Compliance evidence', v: compV, s: comp / 5 },
        { k: 'Dependency-confusion exposure', v: s.reg === 'proxy' ? 'closed' : 'open', s: s.reg === 'proxy' ? 0.95 : 0.1 }
      ];
      const notes = [];
      if (s.policy === 'warn' && G > 0) notes.push('Warn-only gates <b>find</b> problems but ship them anyway. That is fine for the first month while you reduce the noise. It is not a final state.');
      if (s.policy === 'high' && s.upd === 'none') notes.push('Blocking on "high" with manual updates: every new CVE in an old dependency fails pull requests that have <b>nothing to do with it</b>. Teams will look for the skip flag. Block on <b>new</b> findings only, or automate updates.');
      if (s.reg === 'public') notes.push('No scanner catches dependency confusion, because the package has no CVE. Only <b>rules about where names come from</b> (scopes, a proxy that owns internal names) close it.');
      if (G < 3) notes.push('Without signing and a signature check at admission, anyone who can push to the image registry can change what runs in production.');
      if (s.upd === 'grouped') notes.push('Grouped patch updates that merge automatically (after tests pass) keep you close to the latest versions. A CVE fix is then usually a one-line version change instead of a large upgrade.');
      if (G >= 3 && s.reg === 'proxy' && s.policy !== 'warn') notes.push('The gap that remains: a <b>trusted</b> maintainer who ships a backdoor (xz-utils). Add a waiting period before adopting new releases, and quarantine in the proxy.');
      let verdict;
      if (G === 0) verdict = '❌ <b>Bad for any system that goes to production.</b> With no gates you learn about a compromise from the news, and you cannot say what you run. <b>To fix it:</b> turn on SCA at least, then add the other scans.';
      else if (G >= 3 && s.reg === 'proxy' && s.policy !== 'warn' && s.upd !== 'none') verdict = '✅ <b>Good for production services and for software shipped to customers.</b> You scan, you control where packages come from, you sign and verify at deploy, and automation keeps the backlog small. This is defence in depth: several layers, so one failure is not fatal.';
      else if (friction >= 0.45) verdict = '⚠ <b>Strong on paper, fragile in practice.</b> Friction is high, so teams will bypass the gates. <b>To fix it:</b> change the policy to Block critical, so that fewer builds fail for findings nobody can act on.';
      else if (s.reg === 'public' || G < 3) verdict = '⚠ <b>Only half the job: detection without integrity.</b> Known CVEs are found, but malicious or tampered code passes. Acceptable for internal tools; not enough for production. <b>To fix it:</b> ' + (s.reg === 'public' ? 'switch to a private proxy' : '') + (s.reg === 'public' && G < 3 ? ' and ' : '') + (G < 3 ? 'add signing and provenance' : '') + '.';
      else verdict = '👍 <b>Good coverage for production.</b> Every threat meets a control. <b>To make it better:</b> ' + (s.policy === 'warn' ? 'change the policy from warn to block critical, so findings stop the build' : 'automate updates to bring the time to fix down') + '.';
      const flow = ['dev>repo', 'repo>ci', s.reg === 'proxy' ? 'ci>reg' : 'ci>pub'].concat(G >= 1 ? ['ci>scan'] : []).concat(G >= 3 ? ['ci>sign', 'ci>oci', 'oci>adm', 'adm>k8s'] : ['ci>oci', 'oci>adm', 'adm>k8s']);
      return {
        metrics, verdict, notes, flow,
        hide: (s.reg === 'proxy' ? [] : ['reg']).concat(G >= 3 ? [] : ['sign']).concat(G >= 1 ? [] : ['sbom']),
        labels: {
          scan: { label: 'Scanners', sub: ['none', 'SCA', 'SAST·SCA·secrets·img', 'all + provenance'][G] + ' · ' + s.policy },
          adm: G >= 3 ? { label: 'Admission control', sub: 'verify sig + SLSA' } : { label: 'Admission', sub: 'no image checks' }
        },
        err: (s.reg === 'public' ? ['pub'] : []).concat(G < 3 ? ['adm'] : []),
        warn: s.policy === 'warn' && G > 0 ? ['scan'] : [],
        ok: (s.reg === 'proxy' ? ['reg'] : []).concat(G >= 3 ? ['adm', 'sign'] : []),
        badges: { k8s: [blocked + '/6 blocked', blocked >= 5 ? 'ok' : blocked >= 3 ? 'warn' : 'err'] }
      };
    }
  },

  widget: {
    title: 'Inject a threat into the pipeline',
    caption: 'A pipeline drawn as seven stages, from commit to production. A dashed stage is switched off. <b>Try this order:</b> keep the starting setup (SCA, warn, public registry) and press <b>Run all 6 threats</b>. Most reach production. Then switch the policy to <b>Block critical</b>, the registry to <b>Private proxy</b>, and the gates to <b>+ Signing</b>, running the threats again after each change. Each threat stops at the first stage that really catches it, and the log says whether that result is right or a problem, and which setting fixes it. <b>What to notice:</b> no scanner stops dependency confusion, only the proxy does; and only signing stops a swapped image. The checks are real: edit distance (Damerau-Levenshtein, the number of typing mistakes between two names) for typosquats, highest-version-wins for dependency confusion, and a digest comparison against the provenance record for tampering.'
  },

  realWorld: {
    intro: 'Each incident below changed how the industry builds software, and each standard is a direct response. Every card links to its source.',
    timeline: [
      { when: 'Nov 2018', who: 'npm · event-stream', title: 'A maintainer hand-off goes wrong', text: 'The original maintainer gave publish rights to a volunteer, who added a dependency, <code>flatmap-stream</code>, with encrypted code that targeted the <b>Copay bitcoin wallet</b>. It was found by a user on 20 November 2018; the fix was to go back to event-stream 3.3.4.', src: 0 },
      { when: 'Dec 2020', who: 'SolarWinds · CISA', title: 'A build system is compromised', text: 'CISA\'s alert AA20-352A describes a supply chain compromise of a <b>DLL in SolarWinds Orion</b> products, signed and shipped through normal updates, as one initial access vector into government and private networks. The lesson: protect the <b>build</b>, not only the source.', src: 1 },
      { when: 'Feb 2021', who: 'Alex Birsan', title: 'Dependency confusion', text: 'Birsan published packages on public npm, PyPI and RubyGems with names of companies\' <b>internal</b> packages. Build tools preferred the public, higher-version copy. He reported reaching <b>more than 35 organisations</b>, including Apple, Microsoft and PayPal, all through bug bounty programmes.', src: 2 },
      { when: 'Apr 2021', who: 'Codecov', title: 'A CI uploader script is modified', text: 'Codecov disclosed that its <b>Bash Uploader</b> had been altered from 31 January 2021 to export CI environment variables (tokens, keys). It was noticed by a customer who checked the script\'s <b>SHA sum</b> against the published one: hash verification works.', src: 3 },
      { when: 'May–Jul 2021', who: 'US EO 14028 · NTIA', title: 'SBOMs become policy', text: 'Executive Order 14028 (12 May 2021), section 4, directed guidance on software supply chain security, including giving purchasers an SBOM. NTIA published <b>The Minimum Elements for an SBOM</b> on 12 July 2021: data fields, automation support, and practices and processes.', src: 4 },
      { when: 'Dec 2021', who: 'Apache Log4j · CISA', title: 'Log4Shell', text: 'CVE-2021-44228 in log4j-core <b>2.0-beta9 to 2.14.1</b> allowed remote code execution through JNDI lookups in logged strings. CISA issued Emergency Directive 22-02 on 17 December 2021. Organisations without inventories spent weeks finding transitive copies.', src: 5 },
      { when: 'Apr 2023', who: 'OpenSSF', title: 'SLSA v1.0 and CISA VEX', text: 'SLSA v1.0 reduced the framework to one <b>Build track with levels 1–3</b> (provenance exists; hosted build with signed provenance; hardened, isolated builder). The same month CISA published the <b>Minimum Requirements for VEX</b>.', src: 6 },
      { when: 'Mar 2024', who: 'xz-utils · Andres Freund', title: 'A multi-year maintainer takeover', text: 'A co-maintainer known as "Jia Tan" planted a backdoor in xz-utils <b>5.6.0 and 5.6.1</b>, hidden in release tarballs rather than the git repo, targeting sshd through liblzma. Freund noticed slow SSH logins and reported it on 29 March 2024; it got <b>CVSS 10.0</b> (CVE-2024-3094).', src: 8 },
      { when: '2024', who: 'Ecma · ISO', title: 'Both SBOM formats are standards', text: '<b>SPDX</b> is ISO/IEC 5962:2021; <b>CycloneDX</b> became ECMA-424 in June 2024. Both are accepted for EO 14028 purposes; most tools emit either.', src: 9 }
    ],
    lessons: [
      'Scanners find <b>known</b> vulnerabilities. Malicious and tampered code needs <b>integrity</b> controls: scoped resolution, pinning, hashes, signatures.',
      'Protect the <b>build system</b> like production: ephemeral runners, short-lived OIDC tokens, minimal permissions.',
      'An SBOM is worth most on the day a Log4Shell lands: keep one per artefact and make it queryable.',
      'A signature only matters if something <b>verifies</b> it, with a pinned identity, at deploy time.'
    ],
    sources: [
      { title: 'A post-mortem of the malicious event-stream backdoor', url: 'https://snyk.io/blog/a-post-mortem-of-the-malicious-event-stream-backdoor', pub: 'Snyk, 2018' },
      { title: 'AA20-352A: Advanced Persistent Threat Compromise of Government Agencies, Critical Infrastructure, and Private Sector Organizations', url: 'https://www.cisa.gov/uscert/ncas/alerts/aa20-352a', pub: 'CISA, Dec 2020 (archived)' },
      { title: 'Dependency Confusion: How I Hacked Into Apple, Microsoft and Dozens of Other Companies', url: 'https://medium.com/@alex.birsan/dependency-confusion-4a5d60fec610', pub: 'Alex Birsan, Feb 2021' },
      { title: 'Bash Uploader Security Update', url: 'https://about.codecov.io/security-update/', pub: 'Codecov, 15 Apr 2021' },
      { title: 'The Minimum Elements For a Software Bill of Materials (SBOM)', url: 'https://www.ntia.gov/report/2021/minimum-elements-software-bill-materials-sbom', pub: 'NTIA, 12 Jul 2021' },
      { title: 'Apache Log4j Vulnerability Guidance', url: 'https://cisa.gov/uscert/apache-log4j-vulnerability-guidance', pub: 'CISA, Dec 2021' },
      { title: 'SLSA v1.0: Security levels', url: 'https://slsa.dev/spec/v1.0/levels', pub: 'OpenSSF SLSA, Apr 2023' },
      { title: 'Minimum Requirements for Vulnerability Exploitability eXchange (VEX)', url: 'https://cisa.gov/sites/default/files/2023-04/minimum-requirements-for-vex-508c.pdf', pub: 'CISA, Apr 2023' },
      { title: 'The xz backdoor (CVE-2024-3094)', url: 'https://snyk.io/blog/the-xz-backdoor-cve-2024-3094/', pub: 'Snyk, Mar 2024' },
      { title: 'ECMA-424: CycloneDX Bill of Materials Specification', url: 'https://ecma-international.org/publications-and-standards/standards/ecma-424/', pub: 'Ecma International, 2024' },
      { title: 'Sigstore: Cosign signing overview', url: 'https://docs.sigstore.dev/cosign/signing/overview/', pub: 'Sigstore docs' },
      { title: 'Kyverno: Verify Images with Sigstore', url: 'https://kyverno.io/docs/writing-policies/verify-images/sigstore', pub: 'Kyverno docs' },
      { title: 'OpenSSF Scorecard', url: 'https://securityscorecards.dev', pub: 'OpenSSF' },
      { title: 'Software Supply Chain Security Guidance (EO 14028 4c/4d)', url: 'https://www.nist.gov/itl/executive-order-14028-improving-nations-cybersecurity/software-security-supply-chains', pub: 'NIST' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Where to scan', '<b>Shift left</b>: in the editor, before commit, and on the pull request (PR). Fixes are cheap here.', '<b>Shift everywhere</b>: also scan in the registry, at admission and at runtime, and re-check the stored software bills of materials (SBOMs).', 'Both. New vulnerabilities are published after you ship, so a pass at build time goes out of date. Re-check SBOMs daily.'],
      ['Gate policy', '<b>Warn</b>: no friction, easy to ignore', '<b>Block</b> on severity: real control, real friction', 'Block on <b>new</b> criticals, entries in the Known Exploited Vulnerabilities (KEV) catalogue, and secrets. Warn on the rest, with a fix deadline. Tighten over time.'],
      ['Testing style', '<b>SAST</b> (static, reads the source): whole codebase, early, many false alarms', '<b>DAST / IAST</b> (dynamic and interactive, test the running app): fewer false positives, later and slower', 'SAST on every PR (changed code only). DAST nightly on staging. IAST where you already run integration tests.'],
      ['Dependency source', '<b>Public registries direct</b>: zero setup', '<b>Private proxy</b> with scoped internal names and quarantine', 'Proxy as soon as you have any internal packages, or more than a handful of teams.'],
      ['Signing keys', '<b>Long-lived key</b> kept in a key management service (KMS): works offline, or on a network with no internet access (air-gapped)', '<b>Keyless</b> (Fulcio + Rekor): no key to leak; the signer identity is the CI workflow', 'Keyless for CI on public infrastructure. KMS keys or a private Sigstore for air-gapped networks or identities that must stay out of a public log.'],
      ['Updating', '<b>Pin and update rarely</b>: stable, but big jumps later', '<b>Pin + bots</b>: frequent small version changes, needs good tests', 'Always pin. Let Renovate or Dependabot raise versions with grouped, tested, auto-merged patches and a short waiting period.']
    ]
  },
  failures: [
    { f: 'Alert fatigue: so many alerts that gates get bypassed', detect: 'Rising use of skip flags, findings older than their fix deadline (SLA), "won\'t fix" with no reason given', fix: 'Block only on new and exploitable findings, merge duplicates across tools, record a VEX statement for findings that do not affect you, fix automatically where possible.' },
    { f: 'Dependency confusion / typosquat installed', detect: 'Internal names downloaded from a public registry; unexpected install scripts; new outbound connections from build runners', fix: 'Scoped internal names, a proxy that owns them, lockfiles with integrity hashes, install scripts disabled where possible.' },
    { f: 'Leaked CI credential', detect: 'The secrets scanner finds it; cloud API calls come from unusual places; a token is used outside the time of the job', fix: 'Short-lived OpenID Connect (OIDC) tokens, the smallest possible <code>permissions:</code>, ephemeral runners, and replace the credential (rotate it) on any suspicion.' },
    { f: 'Signatures not verified', detect: 'Unsigned images, or images signed by someone else, running in production; admission control that only logs and does not block', fix: 'Enforce verifyImages with a fixed signer identity and issuer. Deploy by digest, not by tag.' },
    { f: 'SBOM drift: the inventory does not match what runs', detect: 'SBOM generated from source instead of the built image; SBOM missing for older releases', fix: 'Generate it at build time from the final artefact, attach it as an attestation, and re-scan the digests that are deployed.' },
    { f: 'Compromised trusted upstream project (xz-style)', detect: 'Unusual release files (the downloadable archive differs from the tagged source), a new maintainer, binary test files, unexplained slowness', fix: 'Wait before adopting new releases, prefer builds from source tags, run OpenSSF Scorecard on critical dependencies, roll back fast using the SBOM.' }
  ],

  interview: [
    { q: 'What do shift-left and shift-everywhere mean, and why is shift-left alone not enough?', a: '<p><b>Shift left</b> moves checks earlier: into the editor (the integrated development environment, IDE), into a pre-commit hook and onto the pull request (PR), where fixes are cheapest. <b>Shift everywhere</b> adds controls at every stage: registry, build, admission and runtime.</p><p>Shift-left alone is not enough, for two reasons. <b>New vulnerabilities (Common Vulnerabilities and Exposures entries, CVEs) are published after you ship</b>: Log4Shell hit code that had passed every scan. And some attacks happen <i>after</i> code review: in the build system (SolarWinds, Codecov) or in the registry (a swapped image tag). So you keep a software bill of materials (SBOM) for each artefact, match it against new CVEs continuously, and verify signatures at deploy.</p>', lvl: 'core' },
    { q: 'Compare SAST, DAST, IAST and SCA.', a: '<ul><li><b>Static application security testing (SAST)</b>: analyses source code or bytecode without running it. Early and broad, but noisy, and blind to configuration.</li><li><b>Dynamic application security testing (DAST)</b>: attacks the running app over HTTP. Finds real, exploitable issues and misconfigurations, but late and with limited coverage.</li><li><b>Interactive application security testing (IAST)</b>: an agent inside the running app watches how data flows during tests. Fewer false positives, but it needs a supported runtime.</li><li><b>Software composition analysis (SCA)</b>: matches your dependencies against databases of vulnerabilities (and malware). Most of your code is dependencies, so this usually finds the most.</li></ul><p>Add scanning for <b>secrets</b>, for <b>infrastructure as code (IaC)</b> and for <b>container images</b>. Each covers a different kind of artefact.</p>', lvl: 'core' },
    { q: 'What is an SBOM, which formats exist, and what are the NTIA minimum elements?', a: '<p>A software bill of materials (SBOM) is a machine-readable list of the components of an artefact and how they relate. Two main formats: <b>SPDX</b> (Software Package Data Exchange, from the Linux Foundation; an international standard, ISO/IEC 5962:2021; it grew out of licence compliance) and <b>CycloneDX</b> (from the Open Worldwide Application Security Project (OWASP); the Ecma International standard ECMA-424 since 2024; it grew out of security and can also carry Vulnerability Exploitability eXchange (VEX) statements).</p><p>The July 2021 report of the US National Telecommunications and Information Administration (NTIA), written under Executive Order (EO) 14028, defines minimum elements in three areas: <b>data fields</b> (supplier, component name, version, other unique identifiers, dependency relationship, SBOM author, timestamp), <b>automation support</b> (machine-readable formats), and <b>practices and processes</b> (when and how SBOMs are made and shared).</p><p>A common misreading: an SBOM is not a security control. It is an inventory that makes the response fast.</p>', lvl: 'core' },
    { q: 'What is VEX and why do you need it alongside an SBOM?', a: '<p>A software bill of materials (SBOM) tells a customer "this product contains library X 1.2". Their scanner then shows every known vulnerability (CVE, Common Vulnerabilities and Exposures entry) in X 1.2, and most may not apply. <b>Vulnerability Exploitability eXchange (VEX)</b> is a machine-readable statement from the supplier, one per CVE: <code>not_affected</code> (with a justification such as "vulnerable code not in execute path"), <code>affected</code> (with action), <code>fixed</code> or <code>under_investigation</code>. The US Cybersecurity and Infrastructure Security Agency (CISA) published minimum requirements for VEX in April 2023.</p><p>Internally it is how you suppress a false positive <b>once, with a reason and an owner</b>, instead of re-triaging it on every build.</p>', lvl: 'deep' },
    { q: 'Explain the SLSA v1.0 Build track levels.', a: '<p>SLSA (Supply-chain Levels for Software Artifacts) version 1.0 has three Build levels (L1 to L3).</p><ul><li><b>Build L1</b>: provenance exists, showing how the package was built. It may be unsigned; it prevents mistakes, not attacks.</li><li><b>Build L2</b>: builds run on a <b>hosted</b> build platform that generates and <b>signs</b> the provenance. Tampering after the build is detectable.</li><li><b>Build L3</b>: a <b>hardened</b> platform: builds are isolated from each other and the signing material is not reachable by user-defined build steps, so even a malicious build script cannot forge provenance.</li></ul><p>Misreading to avoid: SLSA v1.0 is about <b>build integrity</b>. It does not say your source or dependencies are safe; a backdoored dependency built at L3 is still backdoored.</p>', lvl: 'deep' },
    { q: 'How does Sigstore keyless signing work, and what must the verifier check?', a: '<p>In the continuous integration (CI) job, the tool cosign gets an <b>OpenID Connect (OIDC) token</b> that names the workflow. It sends this, with a freshly made public key, to <b>Fulcio</b>, which returns a short-lived certificate tying the key to that identity. cosign signs the image digest and records the signature in <b>Rekor</b>, a public transparency log, then throws the private key away.</p><p>The verifier must check: the signature, the certificate chain up to the root of Fulcio, that the entry is in Rekor, and above all the <b>identity and issuer</b>, for example "signed by <code>github.com/acme/api/.github/workflows/release.yml@refs/heads/main</code> via <code>token.actions.githubusercontent.com</code>". Checking only "is it signed" accepts anything anyone signed.</p>', lvl: 'deep' },
    { q: 'What is dependency confusion and how do you prevent it in npm and Maven?', a: '<p>Alex Birsan (2021): if a build can look up a package name in both a private and a public registry, an attacker publishes the internal name publicly with a higher version, and the build tool picks it.</p><ul><li><b>npm</b>: put internal packages in a <b>scope</b> (<code>@acme/</code>) and map that scope to the private registry in <code>.npmrc</code>; reserve the scope on public npm too.</li><li><b>Maven</b>: a single <b>mirror</b> (<code>mirrorOf *</code>) to a repository manager that serves internal group ids only from the internal repo and never proxies them upstream.</li><li>Everywhere: lockfiles with integrity hashes, and build runners that cannot reach the general internet.</li></ul>', lvl: 'core' },
    { q: 'Scanners would not have caught xz-utils or SolarWinds. What would have helped?', a: '<p>Both were <b>trusted channels delivering malicious code</b>: no published vulnerability (Common Vulnerabilities and Exposures entry, CVE) existed. Detection by known patterns fails, so integrity and fast response matter.</p><ul><li>SolarWinds: the <b>build</b> was compromised. Isolated, short-lived builders as in SLSA Build level 3 (L3, Supply-chain Levels for Software Artifacts), and <b>reproducible builds</b> compared across two builders, would make an injected change visible.</li><li>xz: the backdoor was in <b>release archives (tarballs)</b> that differed from the Git tag. Building from source tags, checking that the archive matches the tag, and treating a new maintainer on a critical dependency as a risk signal (OpenSSF Scorecard, review) all help.</li><li>Both: a software bill of materials (SBOM) per artefact, to <b>find and roll back</b> every copy within hours once the attack is disclosed.</li></ul>', lvl: 'deep' },
    { q: 'Your developers say security gates slow them down and are mostly false positives. What do you change?', a: '<p>Measure first: build-time added per gate, finding volume, and what fraction of findings were fixed vs dismissed. Then:</p><ul><li>Block only on <b>new</b> findings in the diff, on critical findings in the Known Exploited Vulnerabilities (KEV) catalogue, and on secrets. Everything else becomes a ticket with a fix deadline (a service level agreement, SLA).</li><li>Merge duplicates across tools. Rank by reachability (can your code reach the flaw?) and by the Exploit Prediction Scoring System (EPSS). Record a Vulnerability Exploitability eXchange (VEX) statement for each finding that does not affect you, so it never comes back.</li><li>Fix automatically: grouped Renovate or Dependabot updates, with automatic merge for patches.</li><li>Run slow scans (full static analysis (SAST), dynamic testing (DAST)) in parallel or nightly, not on the critical path of the pull request (PR).</li></ul><p>The goal is a gate that fails rarely and is <b>right when it fails</b>.</p>', lvl: 'core' },
    { q: 'How do you secure the CI system itself?', a: '<p>CI here means continuous integration: the system that builds every change.</p><ul><li><b>Ephemeral runners</b>: a fresh virtual machine (VM) per job, so nothing survives between builds.</li><li><b>OpenID Connect (OIDC) federation</b> to the cloud instead of stored keys. Limit the trust to one repository, branch and environment.</li><li>The smallest possible <code>permissions:</code> per job (read-only by default; <code>id-token: write</code> only for the signing job).</li><li>Pin third-party actions to a <b>commit hash (Secure Hash Algorithm (SHA) digest)</b>, not a tag.</li><li>Do not run untrusted pull-request code with secrets. Keep build and release separate.</li><li>Allow outgoing traffic only to listed hosts, and run OpenSSF Scorecard (from the Open Source Security Foundation) on your own repositories to check branch protection and tokens.</li></ul>', lvl: 'core' },
    { q: 'Design: a regulated customer asks for SBOMs and SLSA Level 3 for everything you ship. How do you get there?', a: '<p>Phase it, and show evidence at each step:</p><ol><li><b>Inventory</b>: generate software bills of materials (SBOMs) in CycloneDX format at build time from the final artefact, store them in Dependency-Track, and publish Vulnerability Exploitability eXchange (VEX) statements for known non-issues.</li><li><b>Control the inputs</b>: a private proxy with scoped names, lockfiles, Renovate.</li><li><b>Build level 2 (L2)</b>: move all release builds to hosted continuous integration (CI). Generate and sign provenance (the in-toto / SLSA format) with keyless cosign signing.</li><li><b>Build level 3 (L3)</b>: use an isolated builder where signing happens outside user steps (e.g. the SLSA GitHub generator or GitHub artifact attestations on hosted runners), then <b>enforce</b> at deploy with Kyverno.</li></ol><p>I would agree on scope with the customer: L3 for shipped artefacts first, internal tools later.</p>', lvl: 'deep' },
    { q: 'Tell me about a time you introduced a security gate that teams resisted.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: after a near-miss with a leaked cloud key, leadership wanted every build in 120 repositories to block on any high-severity finding. <b>Task</b>: get real protection without a revolt.</p><p><b>Action</b>: I ran the scanners in warn mode for four weeks and published the data: about 70% of findings were in test code or unreachable paths. We agreed a policy: block on secrets and on <b>new</b> critical findings, or findings in the Known Exploited Vulnerabilities (KEV) catalogue, only. False positives got a Vulnerability Exploitability eXchange (VEX) statement, and the rest a 30-day fix deadline (service level agreement, SLA). We turned on grouped Renovate updates first, so most fixes arrived as pull requests (PRs) with passing tests.</p><p><b>Result</b>: median gate time stayed under three minutes, blocked builds fell to a few a week, and the open high-severity backlog roughly halved in a quarter. No team asked for an exemption.</p>', lvl: 'core' }
  ],

  code: [
    {
      title: 'GitHub Actions: SBOM, scan, keyless sign and attest', lang: 'yaml',
      code: `name: release
on: { push: { branches: [main] } }
permissions: { contents: read }               # default for every job
jobs:
  build:
    runs-on: ubuntu-latest                     # ephemeral hosted runner
    permissions: { contents: read, packages: write, id-token: write }
    env: { IMAGE: ghcr.io/acme/api }
    steps:
      - uses: actions/checkout@<full-commit-sha>        # pin actions by SHA
      - uses: actions/setup-java@<full-commit-sha>
        with: { distribution: temurin, java-version: '21', cache: maven }
      - run: mvn -B -s .mvn/settings.xml verify org.cyclonedx:cyclonedx-maven-plugin:makeAggregateBom
      - name: Build and push
        id: push
        run: |
          docker build -t $IMAGE:\${{ github.sha }} .
          docker push $IMAGE:\${{ github.sha }}
          echo "digest=$(docker inspect --format='{{index .RepoDigests 0}}' $IMAGE:\${{ github.sha }} | cut -d@ -f2)" >> "$GITHUB_OUTPUT"
      - name: Scan image (fail on critical)
        uses: aquasecurity/trivy-action@<full-commit-sha>
        with: { image-ref: '\${{ env.IMAGE }}@\${{ steps.push.outputs.digest }}', severity: CRITICAL, exit-code: '1', ignore-unfixed: true }
      - uses: sigstore/cosign-installer@<full-commit-sha>
      - name: Sign and attest (keyless, OIDC)
        env: { REF: '\${{ env.IMAGE }}@\${{ steps.push.outputs.digest }}' }
        run: |
          cosign sign --yes "$REF"
          cosign attest --yes --type cyclonedx --predicate target/bom.json "$REF"`,
      note: 'Sign the <b>digest</b>, never a tag. <code>id-token: write</code> lets cosign get a Fulcio certificate for this workflow\'s identity; no keys are stored. Swap Trivy for <code>anchore/scan-action</code> (Grype) if you prefer. For SLSA provenance add <code>actions/attest-build-provenance</code> or the SLSA generator. Replace <code>&lt;full-commit-sha&gt;</code> with real pinned SHAs.'
    },
    {
      title: 'Dependency-confusion defence: Maven mirror and npm scope', lang: 'yaml',
      code: `# .mvn/settings.xml  (Maven: ONE mirror for everything)
<settings>
  <mirrors>
    <mirror>
      <id>acme-proxy</id>
      <mirrorOf>*</mirrorOf>              <!-- no build ever talks to Central directly -->
      <url>https://repo.acme.internal/maven-all/</url>
    </mirror>
  </mirrors>
</settings>
# On the repository manager: group "maven-all" = [maven-internal, central-proxy],
# with a routing rule so com.acme.* is served ONLY from maven-internal
# (never fetched from Central, even if someone publishes it there).

# .npmrc  (npm: internal packages live in a scope)
@acme:registry=https://repo.acme.internal/npm-internal/
registry=https://repo.acme.internal/npm-proxy/
always-auth=true
//repo.acme.internal/:_authToken=\${NPM_TOKEN}
ignore-scripts=true                  # no postinstall code on CI by default

# CI: install exactly the lockfile, verifying integrity hashes
#   npm ci            (fails if package-lock.json and package.json disagree)
#   mvn -B -s .mvn/settings.xml verify`,
      note: 'Also register the <code>@acme</code> scope on public npm so nobody else can. <code>ignore-scripts</code> may break packages with native builds; allow those explicitly. The routing rule name differs per product (Nexus "routing rules", Artifactory "exclude patterns", CodeArtifact upstream settings).'
    },
    {
      title: 'Kyverno: admit only images signed by our release workflow', lang: 'yaml',
      code: `apiVersion: kyverno.io/v1
kind: ClusterPolicy
metadata:
  name: verify-acme-images
spec:
  validationFailureAction: Enforce
  webhookTimeoutSeconds: 30
  rules:
    - name: signed-by-release-workflow
      match:
        any:
          - resources: { kinds: [Pod] }
      verifyImages:
        - imageReferences: ["ghcr.io/acme/*"]
          mutateDigest: true          # rewrite tag -> verified digest
          verifyDigest: true
          required: true
          attestors:
            - entries:
                - keyless:
                    subject: "https://github.com/acme/api/.github/workflows/release.yml@refs/heads/main"
                    issuer: "https://token.actions.githubusercontent.com"
                    rekor: { url: https://rekor.sigstore.dev }
          attestations:
            - type: https://cyclonedx.org/bom
              attestors:
                - entries:
                    - keyless:
                        subject: "https://github.com/acme/api/.github/workflows/release.yml@refs/heads/main"
                        issuer: "https://token.actions.githubusercontent.com"`,
      note: 'Pin <b>subject and issuer</b>: "any valid Sigstore signature" would accept images signed by anyone. Start in <code>Audit</code> mode to find unsigned workloads, then switch to <code>Enforce</code>. Newer Kyverno releases also offer an <code>ImageValidatingPolicy</code> type; check your version\'s docs. Sigstore\'s own policy-controller is an alternative.'
    }
  ],

  related: ['threat-modeling', 'secrets-kms', 'zero-trust', 'risk-management', 'gitops', 'infrastructure-as-code']
});
})();
