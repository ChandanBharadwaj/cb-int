SD.register({
  slug: 'zero-trust',
  domain: 7,
  title: 'Zero Trust Architecture',
  examples: 'NIST 800-207, BeyondCorp, SPIFFE',
  tagline: 'Stop trusting a request just because it comes from <b>inside the company network</b>. Every request, from a person or from a program, must prove <b>who</b> it is and <b>what device or program</b> it comes from, and is checked against a written <b>policy</b> before it reaches anything.',
  tldr: {
    problem: 'Classic company networks are a hard shell with a soft centre. A firewall and a virtual private network (VPN) guard the edge, and everything inside is trusted. So once an attacker is inside (through a laptop tricked by a fake email, a login stolen from a supplier, or one vulnerable service), every internal system trusts them, and they move sideways from machine to machine until they reach the data.',
    idea: 'Remove the <b>automatic trust that comes from network location</b>. Each request is <b>authenticated</b> (it proves who is asking: the user <i>and</i> the device, or for a program a certificate checked with mutual TLS, written mTLS). Then it is <b>authorised</b> (a rule decides whether this caller may use this one resource). A component called the <b>Policy Engine</b> makes the decision, and a <b>Policy Enforcement Point (PEP)</b>, a gate in front of the resource, applies it. This happens on every request, not once at the VPN.',
    insight: 'Zero trust is <b>a strategy, not a product</b> you can buy. A good interview answer lists the parts: an identity for every user, device and workload (a workload is a running program or service); networks that block everything unless a rule allows it (default deny); mTLS plus an <b>authorisation</b> policy between services; access for people through an identity-aware proxy that looks at user, device and context, and not through a VPN; and a log of every decision. Then add: "we migrate one protected system at a time."',
    numbers: [
      { v: '7 tenets', l: 'the seven principles of zero trust in Special Publication (SP) 800-207 of the US National Institute of Standards and Technology (NIST), Aug 2020' },
      { v: '5 pillars', l: 'identity, devices, networks, apps &amp; workloads, data: the areas of the Zero Trust Maturity Model (ZTMM) v2.0 of the US Cybersecurity and Infrastructure Security Agency (CISA), Apr 2023' },
      { v: 'FY 2024', l: 'end of fiscal year (FY) 2024: the date by which US agencies had to meet the goals of memo M-22-09 from the Office of Management and Budget (OMB), Jan 2022' }
    ]
  },

  intro: {
    what: 'A company runs many internal systems: a payroll app, a build server, databases. The traditional way to protect them is <b>perimeter security</b>. A <b>firewall</b> blocks traffic from the internet, and staff connect through a <b>virtual private network (VPN)</b>, an encrypted tunnel that puts their laptop "inside" the company network. Everything inside is trusted. Internal services often do not check who is calling at all.<br><br>The weakness is that one way in is enough. An attacker who steals one VPN password, or takes over one internal service, is now "inside", and every other system trusts them. Moving from the first machine to others is called <b>lateral movement</b>. How much one break-in can reach is the <b>blast radius</b>. On a flat network, where every machine can connect to every other, the blast radius is almost everything.<br><br><b>Zero trust</b> removes the idea of a trusted inside. <b>No request is trusted because of where it comes from.</b> A call from an office desk, or from a program in the same cluster, is treated like a call from the internet. It must do two things, every time, for the one resource it asks for. It must <b>authenticate</b>: prove who it is. And it must be <b>authorised</b>: a written rule must allow this caller to do this action.<br><br>For <b>people</b>, an <b>identity provider</b> checks the user (a login with a second proof, called multi-factor authentication), and the company also checks the <b>device</b>: is it a managed laptop, patched, with its disk encrypted? An <b>identity-aware proxy</b> in front of each app checks user, device and policy on every request. It replaces the VPN.<br><br>For <b>services</b>, each running program (a <b>workload</b>) gets its own identity as a short-lived certificate. Services talk over <b>mutual TLS (mTLS)</b>, where both sides show a certificate, so each knows who the other is. Then an <b>authorisation policy</b> says which caller may use which service. The network itself also blocks every connection that no rule allows. This is <b>micro-segmentation</b>.<br><br>Why it matters: a stolen login or a compromised service now opens only the few things it was allowed to use, and every decision is logged. Zero trust does not stop every break-in. It makes each one small and visible. It is a design approach that you roll out one protected system at a time, not a box you buy.',
    analogy: {
      icon: '🏢',
      title: 'Badge readers on every door, not one guard at the gate',
      text: 'An old office has one guard at the front gate; past him, every door is open. A zero trust office has a <b>badge reader on every door</b>. Your badge says who you are, the reader checks a central rulebook (this person, this room, this hour), and the door logs every swipe. A thief who sneaks past reception still cannot open the server room. The analogy breaks in one way: in software the "badges" are cryptographic certificates and tokens that expire in minutes or hours, so they are re-issued constantly.'
    },
    problem: 'A company has 60 internal services on one flat network. Each service really needs to call about 4 others.<br><br>A contractor is tricked by a fake email (phishing) and the attacker gets the VPN login. The VPN checks the password once and puts the attacker on the internal network. Nothing inside asks again. The human resources (HR) server, the build system and the payments database (DB) all answer anyone on the network.<br><br>Count the paths. On the flat network any of the 60 services can connect to the other 59: 60 × 59 = <b>3,540 possible connections</b>, when only 60 × 4 = <b>240</b> are needed. From one compromised service the attacker can reach <b>59</b> others directly. Within days they reach the card data.<br><br>With zero trust the same break-in reaches only the <b>4</b> services that one was allowed to call, each refusal is logged, and an alarm goes off at the first denied attempt. The question: <b>how do you make one stolen login or one compromised service open only the few things it really needs, and make every step visible?</b>',
    story: [
      {
        stage: 'naive',
        title: 'A strong wall, a trusted inside',
        text: 'Staff connect through a <b>VPN</b>, and a firewall guards the edge. Inside, services talk to each other on a flat network with no check of who is calling, because "only our machines are in here". It is simple and fast. <b>This works until</b> one attacker gets inside. After that nothing stands between them and any system.',
        scene: {
          nodes: [
            { id: 'u', label: 'Employee', sub: 'VPN login', kind: 'person', at: [70, 0] },
            { id: 'fw', label: 'Firewall + VPN', sub: 'the perimeter', kind: 'edge', at: [210, 0] },
            { id: 'a', label: 'Web app', sub: 'trusts network', kind: 'service', at: [70, 110] },
            { id: 'b', label: 'HR service', sub: 'no auth', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'Card DB', sub: 'open port', kind: 'store', at: [350, 110] }
          ],
          edges: [{ from: 'u', to: 'fw' }, { from: 'fw', to: 'a' }, { from: 'a', to: 'b' }, { from: 'a', to: 'db' }],
          flow: ['u>fw', 'fw>a', ['a>b', 'a>db']]
        }
      },
      {
        stage: 'breaks',
        title: 'One foothold reaches everything',
        text: 'An attacker gets in with a <b>password stolen from a supplier</b>. The VPN lets them onto the network, and nothing inside asks again. They scan the network, find the port of the card database open, and move sideways from system to system. This is <b>lateral movement</b>. <b>This is the problem:</b> trust was given once, at the edge, for being "inside", so one stolen login reaches everything.',
        scene: {
          nodes: [
            { id: 'x', label: 'Attacker', sub: 'vendor login', kind: 'person', at: [70, 0] },
            { id: 'fw', label: 'Firewall + VPN', sub: 'login OK', kind: 'edge', at: [210, 0] },
            { id: 'a', label: 'Web app', sub: 'trusts network', kind: 'service', at: [70, 110] },
            { id: 'b', label: 'HR service', sub: 'no auth', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'Card DB', sub: 'open port', kind: 'store', at: [350, 110] }
          ],
          edges: [{ from: 'x', to: 'fw' }, { from: 'fw', to: 'a' }, { from: 'fw', to: 'b' }, { from: 'fw', to: 'db' }],
          flow: ['x>fw', ['fw>a', 'fw>b', 'fw>db']],
          err: ['a', 'b', 'db'],
          badges: { db: ['data stolen', 'err'], fw: ['trusted inside', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Check identity and policy at every door',
        text: 'People reach apps through an <b>identity-aware proxy</b> that checks the user, the health of the device and the policy on every request. Each service has a <b>workload identity</b> (a short-lived certificate), talks over mutual TLS, and accepts only the callers that a policy names. <b>This is the fix because</b> the stolen login now opens one app at most, and here not even that, because the attacker has no managed device. <b>Choose it step by step:</b> start with the most valuable data. A small system with a few services and one team may only need the proxy for users and simple network rules.',
        scene: {
          nodes: [
            { id: 'x', label: 'Attacker', sub: 'vendor login', kind: 'person', at: [70, 0] },
            { id: 'fw', label: 'Identity proxy', sub: 'user+device+policy', kind: 'policy', at: [210, 0] },
            { id: 'a', label: 'Web app', sub: 'mTLS + authz', kind: 'service', at: [70, 110] },
            { id: 'b', label: 'HR service', sub: 'mTLS + authz', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'Card DB', sub: 'payments only', kind: 'store', at: [350, 110] }
          ],
          edges: [{ from: 'x', to: 'fw' }, { from: 'fw', to: 'a' }, { from: 'a', to: 'db' }],
          flow: ['x>fw', 'fw>a', 'a>db'],
          ok: ['fw', 'b', 'db'],
          err: ['x'],
          badges: { fw: ['unmanaged device: deny', 'ok'], db: ['web not allowed', 'ok'] }
        }
      }
    ],
    usedBy: ['Google BeyondCorp and BeyondProd', 'US federal agencies (OMB M-22-09)', 'Istio and Linkerd service meshes (automatic mTLS)', 'SPIFFE / SPIRE workload identity', 'Cloudflare Access, Google IAP, Zscaler (identity-aware access)', 'Kubernetes NetworkPolicy and Cilium'],
    whenToUse: [
      'Users work from anywhere and apps live in several clouds, so there is no single "inside" to defend',
      'Many services share a network and one compromised service must not reach the rest',
      'You must prove to auditors who accessed what, from which device, under which policy'
    ],
    whenNot: [
      'As a product purchase that replaces design work: no vendor sells "zero trust in a box"',
      'User login and letting an app act for a user as such (the OAuth and OpenID Connect (OIDC) protocols): that is <a href="iam-oauth-oidc.html">Identity &amp; Access: OAuth, OIDC, JWT</a>',
      'Only moving mTLS and retries out of code, with no policy work: that is a <a href="service-mesh.html">Service Mesh</a> project, and only one piece of zero trust'
    ],
    glossary: [
      { term: 'Perimeter security', def: 'Trusting everything inside a network boundary (firewall, VPN) and defending only the edge.' },
      { term: 'VPN (virtual private network)', def: 'An encrypted tunnel from a laptop to the company network. Once connected, the laptop counts as "inside".' },
      { term: 'Authentication / authorisation (authz)', def: 'Authentication proves who is asking. Authorisation decides what that caller is allowed to do. Zero trust needs both on every request.' },
      { term: 'Lateral movement', def: 'An attacker hopping from the first compromised machine or service to others inside the network.' },
      { term: 'Blast radius', def: 'How much an attacker can reach or damage from one compromised identity, device or service.' },
      { term: 'Default deny / least privilege', def: 'Default deny: everything is blocked unless a rule allows it. Least privilege: each user or service gets only the access it needs for its job.' },
      { term: 'Micro-segmentation', def: 'Default-deny network rules for each workload, so each one can connect only to the few others it needs. A VLAN (virtual local area network) is the older, coarser version: a few large zones.' },
      { term: 'Workload', def: 'A running program or service: for example one Pod in Kubernetes.' },
      { term: 'mTLS (mutual TLS)', def: 'Transport Layer Security (TLS) is the encryption used by HTTPS. In mutual TLS both client and server present certificates, so each side knows the identity of the other.' },
      { term: 'Certificate authority (CA)', def: 'The service that signs certificates. Everyone who trusts the CA trusts the certificates it signed.' },
      { term: 'SPIFFE ID / SVID', def: 'SPIFFE (Secure Production Identity Framework For Everyone) is a standard for naming workloads. A SPIFFE ID is a name such as <code>spiffe://acme.com/ns/pay/sa/api</code>. An SVID (SPIFFE Verifiable Identity Document) is the short-lived certificate or token that proves it.' },
      { term: 'SPIRE (SPIFFE Runtime Environment)', def: 'The open-source server and agents that check what a workload is and hand it an SVID.' },
      { term: 'JWT (JSON Web Token)', def: 'A small signed piece of JSON that states who someone is. The receiver checks the signature to know it was not changed.' },
      { term: 'PDP / PEP', def: 'Policy Decision Point: the part that decides allow or deny. In the NIST model it has two halves, the Policy Engine (PE), which decides, and the Policy Administrator (PA), which tells the gates what to do. Policy Enforcement Point: the proxy or gateway in front of a resource that applies the decision.' },
      { term: 'Identity provider (IdP), SSO, MFA', def: 'The identity provider is the login service (Okta, Entra ID, Google). Single sign-on (SSO): one login for all apps. Multi-factor authentication (MFA): a second proof besides the password, such as a security key.' },
      { term: 'Identity-aware proxy (IAP)', def: 'A proxy in front of an app that checks user, device and policy on every request. It replaces the VPN.' },
      { term: 'Device posture, MDM, EDR', def: 'Posture is what is known about the device: managed or not, disk encrypted, system patched. It comes from mobile device management (MDM), which controls company devices, and endpoint detection and response (EDR), the security agent that watches a device for attacks.' },
      { term: 'SIEM (security information and event management)', def: 'The system that collects security logs from everywhere and raises alerts.' },
      { term: 'L3 / L4 / L7 (network layers 3, 4 and 7)', def: 'Rules at layer 3 (L3) and layer 4 (L4) see only IP addresses and ports. Rules at layer 7 (L7) understand the request itself: HTTP method and path.' },
      { term: 'Protect surface', def: 'One valuable thing you decide to protect first: a set of data, an application or a service.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Never trust, always verify</b>: no access is given because of network location (NIST 800-207 tenet 2: "all communication is secured regardless of network location")',
      'Access is granted <b>per session, per resource</b>, by dynamic policy over identity, device and context (tenets 3 and 4)',
      '<b>Least privilege</b>: default-deny networks and authorisation; each workload reaches only the calls it needs',
      '<b>Assume breach</b>: design so one compromised user, device or service has a small, measurable blast radius',
      'Every workload has a <b>cryptographic identity</b> (a SPIFFE SVID, or an identity from the identity and access management (IAM) service of the cloud provider) and services speak <b>mTLS plus authorisation</b>',
      '<b>Continuous verification and monitoring</b>: re-evaluate trust as signals change, log every decision (tenets 5–7)'
    ],
    nonFunctional: [
      'Blast radius of one compromised service: <b>its declared callees only</b>, not the whole cluster',
      'Workload certificates live <b>hours, not years</b> and are replaced automatically. The lifetime is often called the TTL (time to live). SPIRE default for an X.509 SVID: 1 h. Istio workload certificates: 24 h',
      'Added delay per hop from mTLS + policy: <b>about 1 ms or less</b> for the slowest 1% of requests (the 99th percentile, p99), when connections are reused and the policy is checked locally (<em>rule of thumb</em>; measure yours)',
      'Revoking a user or device takes effect on the <b>next request</b>, not the next VPN reconnect',
      '<b>100%</b> of access decisions logged with subject, device, resource, decision and policy version',
      'Users reach internal apps <b>without a VPN</b>, with fewer prompts on healthy managed devices'
    ],
    outOfScope: [
      '<b>"Zero trust" as a product</b>: buying a zero trust network access (ZTNA) product while the internal network stays flat',
      '<b>mTLS without authorisation</b>: every service with a valid cert may call every other service',
      'Network segments named by IP ranges that nobody keeps up to date, with "temporary" any-any rules',
      'One-time login at the VPN, then hours of unchecked access',
      'Long-lived shared API keys between services, copied into config files'
    ]
  },

  calculator: {
    intro: 'This models how much an attacker can reach from one compromised service. On a <b>flat network</b> every service can connect to every other. With <b>default deny</b>, a service can connect only to the services it really needs to call (its <b>callees</b>). It also shows the cost of short-lived certificates: the shorter the lifetime, the less time a stolen key is useful, and the more certificates must be issued. Look at the blast radius line first. Try this: raise services from 60 to 600 and see that the flat network gets far worse while the segmented one stays the same.',
    inputs: [
      { id: 'n', label: 'Services in the company', help: 'How many separate services run on the internal network.', min: 5, max: 2000, value: 60, log: true },
      { id: 'k', label: 'Services each one really needs to call (average)', help: 'The real number of callees per service. A policy allows only these. Lower means a smaller blast radius.', min: 1, max: 30, value: 4 },
      { id: 'pods', label: 'Running copies (replicas) per service', help: 'Each copy needs its own certificate, so more copies mean more certificates to issue.', min: 1, max: 50, value: 6 },
      { id: 'ttl', label: 'Lifetime of a workload certificate', help: 'How long a certificate is valid. Shorter is safer if a key is stolen, and means more work for the certificate authority.', min: 1, max: 720, value: 24, unit: 'h', log: true },
      { id: 'rot', label: 'Replace the certificate after this share of its lifetime', help: '50% means a 24 h certificate is renewed after 12 h, which leaves time to retry if the certificate authority is down.', min: 20, max: 90, value: 50, unit: '%' }
    ],
    outputs: [
      { label: 'Connections possible on a flat network: N × (N − 1)', help: 'Every service can reach every other one. Each possible connection is a path an attacker can use. Lower is better.', f: (v) => v.n * (v.n - 1) },
      { label: 'Connections allowed with default deny: N × callees', help: 'Only the calls that are really needed. Lower is better.', f: (v) => v.n * Math.min(v.k, v.n - 1) },
      { label: 'Share of connections removed', help: 'How much smaller the attack surface becomes. Higher is better.', fmt: 'raw', f: (v) => (100 * (1 - Math.min(v.k, v.n - 1) / (v.n - 1))).toFixed(1) + ' %' },
      { label: 'Services one compromised service can reach directly: flat vs default deny', help: 'The blast radius after one step. Lower is better.', fmt: 'raw', f: (v) => (v.n - 1) + ' vs ' + Math.min(v.k, v.n - 1) + ' services' },
      { label: 'Certificates issued per day (every copy renews)', help: 'The load on the certificate authority. It grows as the lifetime gets shorter.', f: (v) => v.n * v.pods * 24 / (v.ttl * v.rot / 100) },
      { label: 'Longest time a stolen workload key stays usable', help: 'Equal to the certificate lifetime. Lower is better.', fmt: 'raw', f: (v) => v.ttl >= 48 ? (v.ttl / 24).toFixed(1) + ' days' : v.ttl + ' h' }
    ],
    note: '<b>How the numbers are worked out.</b> On a flat network one compromised service can open <b>N − 1</b> connections. With default-deny network rules or an authorisation policy it can open only its <b>k</b> declared callees, so the attack surface shrinks by <b>1 − k/(N − 1)</b>. An attacker can still continue from a reached service to the next one (hop 2, 3 and so on), which can make the real blast radius larger; the widget below shows that. The connection counts are exact. The "one step" blast radius is the minimum, an <em>estimate</em>. Certificates per day = copies × 24 h ÷ (lifetime × renewal share): with a 1 h lifetime renewed at 50%, each copy gets 48 certificates a day. <b>What to notice:</b> default deny removes over 90% of the paths at the default settings. Shorter certificates narrow the window for a stolen key, and the issuing load rises in proportion.'
  },

  api: [
    { m: 'POLICY', p: 'Access policy (the input to the decision point, PDP)', d: 'For each resource: which <b>subjects</b> (user groups, SPIFFE IDs), from which <b>device posture</b> (managed, patched, security agent running), in which <b>context</b> (location, time, risk score) may do which <b>action</b>. Kept in Git with versions, and reviewed like code.' },
    { m: 'YAML', p: 'NetworkPolicy / security groups', d: 'Deny all incoming and outgoing traffic per namespace by default, then add one allow rule per real call path (by pod label and port). In the cloud, use security groups that refer to other groups, not to fixed IP address ranges (written in Classless Inter-Domain Routing (CIDR) notation, such as 10.0.0.0/16).' },
    { m: 'YAML', p: 'AuthorizationPolicy (mesh)', d: 'A request-level (layer 7, L7) rule at the proxy beside the called service: the allowed <b>principals</b> (SPIFFE IDs of callers), HTTP methods and paths. Use it together with <code>PeerAuthentication mode: STRICT</code> so that unencrypted calls are refused.' },
    { m: 'DOC', p: 'Protect surface & transaction flow map', d: 'The method of John Kindervag, who named zero trust: pick one protect surface (data, assets, apps, services), map who and what calls it, place the enforcement point, write the policy, monitor. One surface at a time.' },
    { m: 'HTTP', p: 'Identity-aware proxy headers', d: 'After the proxy has authenticated the user and the device, it passes a <b>signed statement</b> of who the user is (for example a JSON Web Token in a header) to the app. The app must check that signature. It must not trust a plain <code>X-User</code> header, which anyone could set.' },
    { m: 'SLO', p: 'Zero trust scorecard', d: 'A service level objective (SLO) is a measurable target. Here: share of services with a workload identity, share of traffic on mTLS, share of call paths covered by an explicit allow rule, apps behind the proxy and not the VPN, typical certificate lifetime. Mapped to the stages of the CISA ZTMM.' }
  ],
  dataModel: [
    { name: 'access_decision_log', store: 'SIEM / log pipeline', fields: [['decision_id', 'uuid', 'pk'], ['ts', 'timestamptz', 'idx'], ['subject', 'user or spiffe id', 'idx'], ['device_id', 'string'], ['resource', 'service + path'], ['decision', 'allow | deny'], ['reason', 'text'], ['policy_version', 'git sha']], note: 'NIST 800-207 tenet 7: collect as much information as possible about assets, network traffic and requests, and use it to improve posture.' },
    { name: 'workload_registration', store: 'SPIRE server datastore', fields: [['entry_id', 'uuid', 'pk'], ['spiffe_id', 'spiffe://td/ns/x/sa/y', 'idx'], ['parent_id', 'node agent id', 'fk'], ['selectors', 'k8s:ns, k8s:sa, image'], ['x509_svid_ttl', 'seconds']], note: 'Selectors are attested facts about the workload (namespace, service account, image), not secrets it presents.' },
    { name: 'device_posture', store: 'MDM / EDR inventory', fields: [['device_id', 'cert serial', 'pk'], ['owner', 'user id', 'idx'], ['managed', 'bool'], ['os_patch_age_days', 'int'], ['disk_encrypted', 'bool'], ['edr_healthy', 'bool'], ['last_seen', 'ts']], note: 'BeyondCorp\'s device inventory: access depends on what is known about the device, not only who the user is.' },
    { name: 'service_call_graph', store: 'Git (policy repo)', fields: [['caller', 'spiffe id', 'pk'], ['callee', 'spiffe id', 'pk'], ['methods', 'GET /x, POST /y'], ['owner_team', 'string'], ['reviewed_at', 'date']], note: 'The source of truth that generates NetworkPolicies and AuthorizationPolicies. Observed traffic is compared against it.' }
  ],

  architecture: {
    title: 'NIST 800-207 logical components: PDP (Policy Engine + Administrator) and PEPs for users and workloads',
    nodes: [
      { id: 'user', label: 'Employee', sub: 'subject', kind: 'person', wide: [90, 0], tall: [70, 0], tip: 'A person requesting access. In zero trust the user is only one input: the device and the context matter too.' },
      { id: 'idp', label: 'Identity provider', sub: 'SSO + MFA', kind: 'external', wide: [290, 0], tall: [210, 0], tip: 'Okta, Entra ID, Google: authenticates the user (phishing-resistant MFA per M-22-09) and supplies group membership to the Policy Engine.' },
      { id: 'pe', label: 'Policy Engine', sub: 'decides (PDP)', kind: 'policy', wide: [490, 0], tall: [210, 105], tip: 'NIST 800-207: the component that makes the grant/deny decision, using enterprise policy plus inputs such as identity, device posture and threat intelligence (the "trust algorithm").' },
      { id: 'pa', label: 'Policy Admin', sub: 'configures PEPs', kind: 'policy', wide: [690, 0], tall: [350, 105], tip: 'NIST 800-207: establishes or shuts down the path between subject and resource by commanding the PEPs, e.g. issuing session tokens or pushing proxy config. PE + PA together form the Policy Decision Point.' },
      { id: 'sig', label: 'Signals', sub: 'MDM · EDR · threat intel', kind: 'external', wide: [890, 0], tall: [350, 0], tip: 'Inputs to the policy decision: the device inventory and device posture, continuous checks of device health (NIST calls this continuous diagnostics and mitigation), threat intelligence, activity logs and the security log system (SIEM). These let the decision depend on context.' },
      { id: 'dev', label: 'Managed laptop', sub: 'device cert', kind: 'client', wide: [90, 110], tall: [70, 105], tip: 'The device presents its own certificate, so the proxy can look up its posture: managed, encrypted, patched, EDR healthy.' },
      { id: 'iap', label: 'Identity proxy', sub: 'PEP for users', kind: 'edge', wide: [290, 110], tall: [70, 210], tip: 'Identity-aware proxy (BeyondCorp access proxy, Google IAP, Cloudflare Access). Replaces the VPN: every request is checked against user, device and policy before it reaches the app.' },
      { id: 'spire', label: 'SPIRE server', sub: 'issues SVIDs', kind: 'compute', wide: [890, 110], tall: [350, 210], tip: 'Attests each workload (namespace, service account, image) and issues short-lived X.509 SVIDs. Istio\'s istiod plays the same CA role inside a mesh.' },
      { id: 'web', label: 'Orders service', sub: 'spiffe://…/orders', kind: 'service', wide: [290, 220], tall: [70, 315], tip: 'Receives the user request from the proxy, then calls Payments over mTLS with its own workload identity.' },
      { id: 'pep', label: 'Envoy sidecar', sub: 'PEP: mTLS + authz', kind: 'edge', wide: [490, 220], tall: [210, 315], tip: 'The enforcement point (PEP) for workloads, in front of Payments. It ends the mTLS connection, reads the SPIFFE ID of the caller from its certificate and checks the AuthorizationPolicy before passing the request on. It can also ask an external policy service such as Open Policy Agent (OPA).' },
      { id: 'pay', label: 'Payments service', sub: 'protect surface', kind: 'service', wide: [690, 220], tall: [350, 315], tip: 'The resource being protected. Only Orders, with method POST /charge, is allowed.' },
      { id: 'db', label: 'Card vault', sub: 'payments only', kind: 'store', wide: [690, 330], tall: [350, 420], tip: 'Reachable only from Payments\' identity; network policy blocks everything else even at L3/L4.' },
      { id: 'legacy', label: 'Report job', sub: 'compromised', kind: 'compute', wide: [290, 330], tall: [70, 420], tip: 'A legacy batch job with an old library. It has a valid workload identity, so mTLS alone would let it in. Authorisation policy is what stops it.' }
    ],
    edges: [
      { from: 'user', to: 'dev' },
      { from: 'dev', to: 'iap', label: 'HTTPS' },
      { from: 'user', to: 'idp', dashed: true },
      { from: 'idp', to: 'pe', dashed: true },
      { from: 'sig', to: 'pe', dashed: true, bend: -0.25 },
      { from: 'pe', to: 'pa' },
      { from: 'iap', to: 'pe', bidi: true },
      { from: 'pa', to: 'pep', dashed: true },
      { from: 'iap', to: 'web' },
      { from: 'web', to: 'pep', label: 'mTLS' },
      { from: 'pep', to: 'pay' },
      { from: 'pay', to: 'db' },
      { from: 'spire', to: 'pay', dashed: true },
      { from: 'spire', to: 'web', dashed: true, bend: -0.2 },
      { from: 'legacy', to: 'pep', label: 'mTLS' }
    ]
  },

  scenarios: [
    {
      id: 'user', title: 'A person opens an internal app, with no VPN', tone: 'ok',
      steps: [
        { text: 'An employee opens <code>orders.corp.example</code> from a laptop at home. There is <b>no VPN</b>. The address of the app leads to the <b>identity-aware proxy</b>, the gate (Policy Enforcement Point, PEP) for people.', flow: ['user>dev', 'dev>iap'] },
        { text: 'The proxy sends the browser to the company login (single sign-on, SSO). The <b>identity provider (IdP)</b> checks the user with multi-factor authentication (MFA) that a fake site cannot capture: a passkey or security key using FIDO2 (the Fast IDentity Online standard).', status: 'correct', flow: ['user>idp', 'idp>pe'], badges: { idp: 'MFA ✓' } },
        { text: 'The <b>Policy Engine</b> puts three things together: the groups the user belongs to; the <b>posture</b> of the device, looked up by its certificate in the device management systems (managed, disk encrypted, patched); and risk signals. Who you are is only one of the inputs.', status: 'correct', flow: ['iap>pe', 'sig>pe'], badges: { sig: 'patched · EDR on' } },
        { text: 'The decision: allow <b>this user, on this device, to this app</b>. The proxy passes the request on with a signed statement of who the user is, and the app checks that signature.', status: 'correct', flow: ['pe>iap', 'iap>web'], ok: ['iap', 'web'], badges: { iap: ['allow', 'ok'] }, tone: 'ok' },
        { text: 'Access is given per app and not per network. The same session cannot reach Payments or the card vault, because no policy allows it. With a VPN, the user would now be able to connect to all of them.', status: 'correct', nodes: ['pay', 'db'], ok: ['pay', 'db'], tone: 'ok' },
        { text: '<b>Choose an identity-aware proxy</b> for web apps and for staff who work from anywhere. <b>Keep a VPN only</b> for the few old protocols the proxy cannot carry, and limit what that VPN can reach.', status: 'choose', nodes: ['iap', 'web'], ok: ['iap'], badges: { iap: ['per app, per request', 'info'] } }
      ]
    },
    {
      id: 's2s', title: 'One service calls another: identity, encryption, permission', tone: 'info',
      steps: [
        { text: 'When the Orders service starts, a SPIRE agent on its machine checks facts about it (namespace <code>shop</code>, service account <code>orders</code>). This check is called <b>attestation</b>. SPIRE then issues a certificate (an <b>X.509 SVID</b>) for the identity <code>spiffe://acme.com/ns/shop/sa/orders</code>, valid for about an hour.', flow: ['spire>web'], badges: { web: 'SVID · 1 h' } },
        { text: 'Orders calls Payments. The proxies on both sides do <b>mutual TLS</b>: each proves its SPIFFE ID with its certificate. No password or API key is sent, so there is none to steal from a config file.', status: 'correct', flow: ['web>pep'], badges: { pep: 'mTLS ✓' } },
        { text: 'The proxy in front of Payments is the <b>PEP</b>. It checks the AuthorizationPolicy that the control plane sent it (the control plane plays the Policy Administrator role): the caller <code>…/sa/orders</code> may <code>POST /charge</code>. Allowed.', status: 'correct', flow: ['pa>pep'], ok: ['pep'], badges: { pep: ['allow', 'ok'] } },
        { text: 'Payments reaches the card vault. A NetworkPolicy also limits that connection at the network level (layers 3 and 4). Two independent controls protect the same path. This is called <b>defence in depth</b>: if one control fails, the other still holds.', status: 'correct', flow: ['pep>pay', 'pay>db'], ok: ['pay', 'db'], tone: 'ok' },
        { text: '<b>Use all three for sensitive services:</b> a workload identity, mTLS, and an authorisation policy. <b>Network rules alone are enough</b> only for low-value services, where it does not matter which API a permitted caller uses.', status: 'choose', nodes: ['pep', 'pay'], ok: ['pep'], badges: { pep: ['identity + mTLS + policy', 'info'] } }
      ]
    },
    {
      id: 'breach', title: 'The common mistake: encryption on, but no permission check', tone: 'err',
      steps: [
        { text: 'An old report job is taken over through a bug in an outdated library. The attacker can now run any code inside it, which is called remote code execution (RCE), <b>with the valid workload identity of the job</b>.', status: 'problem', nodes: ['legacy'], err: ['legacy'], badges: { legacy: ['RCE', 'err'] }, tone: 'err' },
        { text: 'The service mesh has <b>mTLS everywhere</b>, so the team felt safe. But mTLS only proves <i>who</i> is calling. There is no AuthorizationPolicy, so every caller with a valid certificate is let in. <b>This is wrong:</b> the report job has a valid certificate.', status: 'wrong', flow: ['legacy>pep'], warn: ['pep'], badges: { pep: ['mTLS ✓ · no policy', 'warn'] }, tone: 'warn' },
        { text: 'The attacker calls <code>POST /refund</code> on Payments and reads the card vault through it. Encryption on the wire did nothing against a caller that is <b>authenticated and inside</b>.', status: 'problem', flow: ['pep>pay', 'pay>db'], err: ['pay', 'db'], badges: { db: ['data exfiltrated', 'err'] }, tone: 'err' },
        { text: '<b>The fix:</b> a <b>default-deny</b> AuthorizationPolicy on Payments that allows only <code>…/sa/orders</code> to <code>POST /charge</code>. The next attempt gets <b>403 RBAC: access denied</b> (the message is named after the role-based access control (RBAC) filter of the proxy). The denial is logged and raises an alert.', status: 'fix', flow: ['legacy>pep'], ok: ['pep', 'pay'], err: ['legacy'], badges: { pep: ['deny: principal not allowed', 'ok'] }, tone: 'ok' },
        { text: '<b>Never stop at mTLS.</b> It answers "who is calling?" and not "may they?". Always add an authorisation policy that lists the allowed callers. mTLS alone is acceptable only as a step on the way, never as the end state.', status: 'choose', nodes: ['pep', 'legacy'], ok: ['pep'], badges: { pep: ['authn + authz', 'info'] } }
      ]
    },
    {
      id: 'posture', title: 'A laptop becomes unsafe in the middle of a session', tone: 'warn',
      steps: [
        { text: 'An hour into a session, the security agent on the laptop (EDR) reports <b>malware found</b>. The device management system (MDM) marks the device as no longer compliant.', status: 'problem', flow: ['sig>pe'], warn: ['dev'], badges: { dev: ['EDR alert', 'warn'] }, tone: 'warn' },
        { text: 'Trust is checked <b>on every request</b>, so the next call from that laptop is scored again by the Policy Engine. The risk is now above the limit for the orders app.', status: 'correct', flow: ['dev>iap', 'iap>pe'], badges: { pe: 'risk ↑' } },
        { text: 'The Policy Administrator tells the proxy to <b>end the session</b>. The user is asked to clean the device. Access from a healthy device still works, so the user is not locked out of work.', status: 'fix', flow: ['pe>pa', 'pe>iap'], err: ['dev'], ok: ['iap'], badges: { iap: ['session revoked', 'ok'] }, tone: 'ok' },
        { text: 'Compare a VPN: the tunnel would have stayed open until it timed out, often for a whole working day, and the infected laptop would have stayed on the internal network all that time.', status: 'wrong', nodes: ['iap'], tone: 'info' },
        { text: '<b>Choose checks on every request</b> (or very short sessions) for anything sensitive, and let the decision point receive device-health changes as they happen. Checking the device only at login is the weak version: it misses everything that goes wrong afterwards.', status: 'choose', nodes: ['pe', 'iap'], ok: ['pe'], badges: { pe: ['re-check each request', 'info'] } }
      ]
    },
    {
      id: 'scale', title: 'Large scale: certificates for 3,600 workloads', tone: 'warn',
      steps: [
        { text: '600 services × 6 copies = 3,600 workloads. With 1-hour certificates renewed at half their lifetime, SPIRE issues about <b>173,000 certificates a day</b>. With 24-hour certificates it is about 7,200. (Example arithmetic, see Model it.)', nodes: ['spire'], hot: ['spire'], badges: { spire: '≈ 2 certs/s' } },
        { text: 'Signing a certificate is cheap. The risk is elsewhere: the certificate authority (CA) is now a system that everything depends on (tier 0). If it is down for longer than the time the certificates have left, workloads cannot renew, and mTLS connections start to fail everywhere.', status: 'problem', nodes: ['spire', 'web', 'pay'], warn: ['spire'], badges: { spire: ['tier-0', 'warn'] }, tone: 'warn' },
        { text: '<b>The fix:</b> run several SPIRE servers so that one can fail. Renew at 50% of the lifetime so there is time to retry. Alert on certificates that are close to expiry. Keep the root key in a hardware security module (HSM), a device that never lets the key out, or in a separate upstream CA.', status: 'fix', nodes: ['spire'], ok: ['spire'], tone: 'ok' },
        { text: 'Policies also have to scale. Keep the reviewed list of who calls whom (the <b>call graph</b>) in Git and generate the NetworkPolicies and AuthorizationPolicies from it. Before enforcing, run in audit mode and compare the real traffic with the list, so that a missing rule does not cause an outage.', status: 'fix', nodes: ['pa', 'pep'], ok: ['pa'], tone: 'ok' },
        { text: '<b>Choose short certificates (1 to 24 hours)</b> wherever renewal is automatic: a stolen key soon stops working and you need no revocation lists. <b>Do not go shorter than your CA can survive:</b> the lifetime left after renewal must be longer than the worst CA outage you plan for.', status: 'choose', nodes: ['spire'], ok: ['spire'], badges: { spire: ['short + automatic', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Zero trust is built in layers, and you do not need all of them on day one. Ask: <b>what is the most valuable data, who and what really needs to reach it, and what would one break-in reach today?</b> Start there.', status: 'choose', nodes: ['pay', 'db'], badges: { pay: ['start with the crown jewels', 'info'] } },
        { text: '<b>For people:</b> choose an identity-aware proxy with a device check, per app and per request. Keep a VPN only for protocols the proxy cannot carry.', status: 'correct', flow: ['dev>iap', 'iap>web'], ok: ['iap'], badges: { iap: ['user + device', 'ok'] }, tone: 'ok' },
        { text: '<b>Between services that guard sensitive data:</b> choose mTLS <i>plus</i> an authorisation policy that lists the allowed callers and actions.', status: 'correct', flow: ['web>pep', 'pep>pay'], ok: ['pep', 'pay'], badges: { pep: ['allow orders only', 'ok'] }, tone: 'ok' },
        { text: '<b>For every workload, as a cheap base layer:</b> default-deny network rules (micro-segmentation). They work for any protocol. Use both layers for important services: network rules are the coarse backstop, the identity policy is the precise one.', status: 'correct', nodes: ['db', 'pay'], ok: ['db'], badges: { db: ['payments only', 'ok'] }, tone: 'ok' },
        { text: '<b>Rolling it out:</b> always start in audit mode, which logs what would be denied. Fix the call list, then enforce one protected system at a time. Switching everything on at once causes outages.', status: 'tradeoff', nodes: ['pa', 'pep'], badges: { pa: ['audit, then enforce', 'info'] } },
        { text: '<b>Never:</b> call mTLS alone "zero trust"; buy a product and leave the network flat; share long-lived API keys between services; or check the device only at login.', status: 'wrong', nodes: ['legacy', 'pep'], err: ['legacy'], badges: { legacy: ['mTLS alone lets it in', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are securing a company whose services include Orders, Payments and a card vault. One old service, the report job, has already been taken over by an attacker. Choose the network model, how services prove who they are, how staff get in, and how long workload certificates live. Then read the diagram, the meters and the verdict. A long green bar is good and a short red bar is bad. The scores are illustrative judgements based on NIST 800-207 and CISA ZTMM v2.0, not measurements.',
    diagram: null,
    meterHelp: {
      'Lateral movement risk': 'How easily an attacker who holds one service can reach others. The text says low to very high. A longer bar means lower risk, which is better.',
      'Ops complexity': 'How much there is to build and maintain: rules, certificates, policies. A longer bar means simpler.',
      'Latency per hop': 'Extra delay on each call between services from encryption and policy checks. A longer bar means less delay.',
      'User friction': 'How much the security gets in the way of staff. A longer bar means less trouble for users.',
      'Auditability': 'Can you tell afterwards who accessed what? A longer bar is better.',
      'Cert rotations / pod / day': 'How often each running copy gets a new certificate. More rotations mean a stolen key stops working sooner, and more load on the certificate authority.'
    },
    controls: [
      { id: 'net', label: 'How the internal network is divided', hint: 'Which machines can open a connection to which others at all.', type: 'seg', value: 'micro', options: [
        { v: 'flat', l: 'Flat perimeter', hint: 'One firewall at the edge and everything inside can connect to everything. Simple. One break-in can reach every system.' }, { v: 'vlan', l: 'VLAN segments', hint: 'The network is cut into a few large zones (virtual local area networks). Limits movement between zones, but everything inside a zone still trusts everything else.' }, { v: 'micro', l: 'Micro-segmentation', hint: 'Every workload is blocked by default and gets a rule only for the connections it needs. Smallest reach for an attacker; more rules to keep up to date.' }] },
      { id: 'svc', label: 'How one service proves itself to another', hint: 'What a service must show before another service answers it.', type: 'seg', value: 'authz', options: [
        { v: 'none', l: 'None', hint: 'No check at all. Any program that can connect is served. Zero effort, zero protection.' }, { v: 'key', l: 'Shared API key', hint: 'A password that several services know. Better than nothing, but it lives for months in config files, gets copied, and does not say which service is calling.' }, { v: 'mtls', l: 'mTLS', hint: 'Mutual TLS: each service has its own short-lived certificate, and calls are encrypted. Proves who is calling. Does not limit what that caller may do.' }, { v: 'authz', l: 'mTLS + authz policy', hint: 'Certificates plus a rule that lists which caller may use which API. A compromised service can reach only what it was allowed. Needs a maintained list of who calls whom.' }] },
      { id: 'usr', label: 'How staff reach internal apps', hint: 'What a person must pass through to open an internal application.', type: 'seg', value: 'iap', options: [
        { v: 'vpn', l: 'VPN', hint: 'One login, then the laptop is on the internal network for hours. Familiar. A stolen login lands the attacker on the network.' }, { v: 'iap', l: 'Identity proxy + device posture', hint: 'A proxy in front of each app checks the user and the health of the device on every request. Access is per app. Needs managed devices and a device inventory.' }] },
      { id: 'ttl', label: 'How long a workload certificate is valid', hint: 'Shorter means a stolen key is useful for less time, but the certificate authority must never be down for long. SPIRE defaults to 1 hour, Istio to 24 hours. Only matters with mTLS.', type: 'range', min: 1, max: 720, step: 1, value: 24, unit: 'h' }
    ],
    evaluate(s) {
      const c01 = (x) => Math.max(0, Math.min(1, x));
      const netScore = { flat: 0.1, vlan: 0.4, micro: 0.8 }[s.net];
      const svcScore = { none: 0, key: 0.25, mtls: 0.45, authz: 0.95 }[s.svc];
      const usrScore = s.usr === 'iap' ? 0.9 : 0.3;
      const ttlPen = s.svc === 'mtls' || s.svc === 'authz' ? Math.min(0.25, Math.log10(s.ttl) / 12) : 0;
      // lateral movement: best of network or identity controls stops a path; both = defence in depth
      const block = 1 - (1 - netScore) * (1 - svcScore);
      const lat = c01(block * 0.75 + usrScore * 0.25 - ttlPen);
      const ops = c01(1 - ({ flat: 0, vlan: 0.15, micro: 0.35 }[s.net] + { none: 0, key: 0.15, mtls: 0.25, authz: 0.4 }[s.svc] + (s.usr === 'iap' ? 0.1 : 0.05) + (s.ttl < 6 ? 0.1 : 0)));
      const ms = { none: 0, key: 0.05, mtls: 0.5, authz: 0.8 }[s.svc] + (s.net === 'micro' ? 0.05 : 0);
      const friction = s.usr === 'iap' ? 0.8 : 0.35;
      const audit = c01({ none: 0.05, key: 0.25, mtls: 0.55, authz: 0.9 }[s.svc] * 0.6 + (s.usr === 'iap' ? 0.4 : 0.1) + (s.net === 'micro' ? 0.05 : 0));
      const certsPerPodDay = 24 / (s.ttl * 0.5);
      const metrics = [
        { k: 'Lateral movement risk', v: lat > 0.75 ? 'low' : lat > 0.5 ? 'medium' : lat > 0.3 ? 'high' : 'very high', s: lat, hint: s.net === 'flat' && s.svc !== 'authz' ? 'one foothold reaches most services' : 'blast radius ≈ declared callees' },
        { k: 'Ops complexity', v: ops > 0.7 ? 'low' : ops > 0.45 ? 'moderate' : 'high', s: ops, hint: s.svc === 'authz' ? 'call graph + policies to own' : '' },
        { k: 'Latency per hop', v: { none: '+0 ms', key: '+0 ms', mtls: '≈ +0.5 ms (sidecar)', authz: '≈ +1 ms (sidecar + policy)' }[s.svc], s: c01(1 - ms), hint: 'rule of thumb, with session reuse' },
        { k: 'User friction', v: s.usr === 'iap' ? 'SSO per app, no tunnel' : 'connect VPN, hairpin traffic', s: friction },
        { k: 'Auditability', v: audit > 0.75 ? 'who → what, per request' : audit > 0.4 ? 'partial (IPs, some identities)' : 'IP addresses only', s: audit },
        { k: 'Cert rotations / pod / day', v: (s.svc === 'mtls' || s.svc === 'authz') ? certsPerPodDay.toFixed(certsPerPodDay < 1 ? 2 : 1) + ' (renew at 50%)' : 'n/a', s: (s.svc === 'mtls' || s.svc === 'authz') ? c01(1 - ttlPen * 4) : 0.2 }
      ];
      const notes = [];
      if (s.svc === 'mtls') notes.push('<b>mTLS without authorisation</b> authenticates and encrypts, but any service with a valid certificate may call any other. A compromised service keeps its identity, so lateral movement is barely reduced.');
      if (s.svc === 'key') notes.push('A <b>shared API key</b> is a long-lived bearer secret: copied into configs, rarely rotated, and it identifies "someone who has the key", not a workload.');
      if (s.svc === 'none' && s.net !== 'micro') notes.push('No service authentication on a ' + (s.net === 'flat' ? 'flat network' : 'VLAN') + ': this is the "chewy centre" Kindervag described in 2010.');
      if (s.net === 'vlan') notes.push('VLANs cut the network into a few large zones, but everything inside one zone still trusts everything else, and inter-VLAN firewall rules drift.');
      if (s.net === 'micro' && s.svc !== 'authz') notes.push('Micro-segmentation alone limits <b>which pods can connect</b>, by label and port; it cannot tell <code>GET /orders</code> from <code>POST /refund</code>. Add L7 authorisation for sensitive services.');
      if (s.usr === 'vpn') notes.push('A <b>VPN</b> authenticates once and then grants network-level access. NIST 800-207 and OMB M-22-09 move access decisions to the application, per request.');
      if (s.ttl > 168 && (s.svc === 'mtls' || s.svc === 'authz')) notes.push('A ' + Math.round(s.ttl / 24) + '-day certificate is a long window for a stolen key, and usually means rotation is manual. SPIRE defaults to 1 h, Istio to 24 h.');
      if (s.ttl < 6 && (s.svc === 'mtls' || s.svc === 'authz')) notes.push('Very short certs need a highly available CA: an outage longer than the remaining lifetime breaks every connection.');
      let verdict;
      if (s.svc === 'authz' && s.net === 'micro' && s.usr === 'iap' && s.ttl <= 48) verdict = '✅ <b>Good: zero trust in depth, right for systems that hold sensitive data.</b> The network denies by default, every workload has an identity and a permission check, staff are checked on every request, and certificates are short. The cost: the most rules and policies to maintain.';
      else if (s.svc === 'authz' && s.usr === 'iap') verdict = '👍 <b>Good: the identity checks are strong.</b> The compromised job is stopped by the authorisation policy. <b>To make it better:</b> set the network to Micro-segmentation as a second, independent layer' + (s.ttl > 48 ? ', and shorten the certificate lifetime to 48 hours or less.' : '.');
      else if (s.svc === 'mtls' && s.net !== 'micro') verdict = '⚠ <b>Bad for anything sensitive: mTLS alone is not zero trust.</b> Calls are encrypted and callers are known, but every service still accepts every other, so the compromised job gets in. <b>To fix it:</b> choose "mTLS + authz policy".';
      else if (s.net === 'flat' && (s.svc === 'none' || s.svc === 'key')) verdict = '❌ <b>Bad: this is plain perimeter security.</b> One compromised service or one stolen VPN login reaches almost everything, as in the Target breach. <b>To fix it:</b> start with "mTLS + authz policy" for services, then segment the network.';
      else if (s.usr === 'vpn') verdict = '⚠ <b>Half done: services are better protected, but staff still use a VPN.</b> One login stolen by a fake email still puts an attacker on the network. <b>To fix it:</b> set staff access to "Identity proxy + device posture".';
      else verdict = '👍 <b>Partly there.</b> Some layers are in place. Look at the "Lateral movement risk" meter and strengthen the weakest row next: for most systems that is "mTLS + authz policy".';
      const svcSub = { none: 'no caller check', key: 'shared API key', mtls: 'mTLS, allow all', authz: 'mTLS + authz' }[s.svc];
      const labels = {
        pep: { label: s.svc === 'none' ? 'No PEP' : 'Envoy sidecar', sub: svcSub },
        iap: { label: s.usr === 'iap' ? 'Identity proxy' : 'VPN gateway', sub: s.usr === 'iap' ? 'user + device per req' : 'network access' },
        db: { label: 'Card vault', sub: { flat: 'reachable by all', vlan: 'same VLAN reachable', micro: 'payments only' }[s.net] },
        spire: { label: 'SPIRE server', sub: (s.svc === 'mtls' || s.svc === 'authz') ? 'SVID TTL ' + (s.ttl >= 48 ? Math.round(s.ttl / 24) + ' d' : s.ttl + ' h') : 'not used' }
      };
      const err = [], warn = [], ok = [];
      const breach = s.svc !== 'authz' && s.net !== 'micro';
      if (breach) err.push('pay', 'db'); else if (s.svc !== 'authz') warn.push('pay'); else ok.push('pep', 'pay');
      if (s.usr === 'vpn') warn.push('iap'); else ok.push('iap');
      const hide = (s.svc === 'mtls' || s.svc === 'authz') ? [] : ['spire'];
      return {
        metrics, verdict, notes: notes.slice(0, 4), labels, hide, err, warn, ok, hot: ['legacy'],
        flow: ['user>dev', 'dev>iap', 'iap>web', 'web>pep', 'legacy>pep', 'pep>pay', 'pay>db'],
        badges: { legacy: ['compromised', 'err'], pep: s.svc === 'authz' ? ['deny legacy', 'ok'] : s.svc === 'none' ? ['open', 'err'] : ['allows legacy', 'warn'] }
      };
    }
  },

  widget: {
    title: 'Lateral movement: perimeter vs zero trust',
    caption: 'Twelve services. The grey lines show who is <i>supposed</i> to call whom. An attacker starts from one compromised service (the <b>foothold</b>, shown in red) and tries to connect to every other service. Each attempt can be stopped by one of three layers: the <b>network rules</b>, the <b>mTLS handshake</b> (no certificate, no connection) or the <b>permission check</b> (authorisation policy) at the service that is called. Any service the attacker reaches turns red and becomes a new starting point. Try this order. (1) Leave everything off and press <b>Attack</b>: all services fall. That is perimeter security. (2) Turn <b>mTLS on</b> and attack again: nothing changes, because a compromised service still holds a valid certificate. (3) Turn the <b>permission check</b> on: the attacker reaches only the services the foothold was allowed to call, and cannot continue from them. (4) Try the <b>rogue pod</b>, which has no certificate, with mTLS on. Watch the "Services reached" number: lower is better. The log explains each result.'
  },

  realWorld: {
    intro: 'Zero trust grew from an analyst\'s critique of perimeter security into Google\'s production practice and then into US federal policy.',
    timeline: [
      { when: 'Sep 2010', who: 'Forrester', title: '"No More Chewy Centers" (John Kindervag)', text: 'Kindervag named the <b>Zero Trust Model</b>: networks should not have a crunchy shell and a chewy, trusted centre. A follow-up the same year urged that security professionals "stop trusting packets as if they were people".', src: 0 },
      { when: 'Dec 2014', who: 'Google', title: 'BeyondCorp paper in USENIX ;login:', text: 'Rory Ward and Betsy Beyer described moving Google\'s employees off a privileged corporate network: access depends on <b>user and device credentials</b>, not on network location, through an access proxy.', src: 1 },
      { when: 'Dec 2013 / Mar 2014', who: 'US Senate Commerce Committee', title: 'Target breach "kill chain" analysis', text: 'Attackers entered with credentials stolen from an <b>HVAC vendor</b>, then moved from less sensitive parts of the network to systems with payment data. The report said vendor two-factor authentication and better segmentation could have stopped it.', src: 2 },
      { when: 'Dec 2019', who: 'Google', title: 'BeyondProd whitepaper', text: 'Extended BeyondCorp to workloads: no implicit trust between services, mutually authenticated service identities, isolation, and only centrally built code deployed.', src: 3 },
      { when: 'Aug 2020', who: 'NIST', title: 'SP 800-207 Zero Trust Architecture', text: 'Rose, Borchert, Mitchell and Connelly defined the <b>seven tenets</b> and the logical components: <b>Policy Engine</b> and <b>Policy Administrator</b> (together the PDP) and the <b>Policy Enforcement Point</b>.', src: 4 },
      { when: 'Jan 2022', who: 'US OMB', title: 'M-22-09 federal zero trust strategy', text: 'Required agencies to meet specific goals by the end of fiscal year 2024, including phishing-resistant MFA, device inventory, encrypted DNS and HTTP traffic, and treating internal applications as internet-accessible.', src: 5 },
      { when: 'Sep 2022', who: 'CNCF', title: 'SPIFFE and SPIRE graduate', text: 'The workload identity standard (SPIFFE IDs, SVIDs) and its reference implementation became CNCF graduated projects, used by companies such as Bloomberg, ByteDance, Pinterest and Twilio per the announcement.', src: 6 },
      { when: 'Apr 2023', who: 'CISA', title: 'Zero Trust Maturity Model v2.0', text: 'Five pillars (identity, devices, networks, applications and workloads, data), three cross-cutting capabilities (visibility and analytics, automation and orchestration, governance) and a new <b>Initial</b> stage between Traditional and Advanced.', src: 7 },
      { when: 'Sep 2023', who: 'NIST', title: 'SP 800-207A for cloud-native apps', text: 'Applies the model to multi-cloud microservices: identity-tier policies on workload identities, enforced by service mesh proxies, alongside network-tier policies.', src: 8 }
    ],
    lessons: [
      'Zero trust is a <b>strategy</b> (Kindervag): start from a protect surface and its real call flows, not from a product catalogue.',
      'Google\'s path was <b>users first (BeyondCorp), then workloads (BeyondProd)</b>; both replace network location with identity plus context.',
      'Breaches like Target\'s show the cost of a <b>flat inside</b>: the first credential is rarely the one that reaches the data.',
      'Measure progress with a maturity model (CISA ZTMM) per pillar, not as a single yes/no.'
    ],
    sources: [
      { title: 'No More Chewy Centers: Introducing The Zero Trust Model Of Information Security', url: 'https://www.forrester.com/report/No-More-Chewy-Centers/RES56682', pub: 'Forrester, John Kindervag, Sep 2010' },
      { title: 'BeyondCorp: A New Approach to Enterprise Security', url: 'https://research.google/pubs/pub43231/', pub: 'Ward & Beyer, ;login: Vol. 39 No. 6, Dec 2014' },
      { title: 'A "Kill Chain" Analysis of the 2013 Target Data Breach', url: 'https://commerce.senate.gov/services/files/6E528123-41FC-4C22-A696-A224BBADB6B5', pub: 'US Senate Committee on Commerce, Mar 2014' },
      { title: 'BeyondProd: How Google moved from perimeter-based to cloud-native security', url: 'https://cloud.google.com/blog/products/identity-security/beyondprod-whitepaper-discusses-cloud-native-security-at-google', pub: 'Google Cloud blog, Dec 2019' },
      { title: 'SP 800-207, Zero Trust Architecture', url: 'https://csrc.nist.gov/pubs/sp/800/207/final', pub: 'NIST, Aug 2020' },
      { title: 'M-22-09: Moving the U.S. Government Toward Zero Trust Cybersecurity Principles', url: 'https://www.whitehouse.gov/wp-content/uploads/2022/01/M-22-09.pdf', pub: 'OMB, Jan 2022' },
      { title: 'SPIFFE and SPIRE Projects Graduate from Cloud Native Computing Foundation Incubator', url: 'https://www.cncf.io/announcements/2022/09/20/spiffe-and-spire-projects-graduate-from-cloud-native-computing-foundation-incubator', pub: 'CNCF, Sep 2022' },
      { title: 'Zero Trust Maturity Model', url: 'https://cisa.gov/zero-trust-maturity-model', pub: 'CISA, v2.0 Apr 2023' },
      { title: 'NIST publishes SP 800-207A', url: 'https://csrc.nist.gov/News/2023/nist-publishes-sp-800-207a', pub: 'NIST, 2023' },
      { title: 'Istio Authorization Policy reference', url: 'https://istio.io/v1.17/docs/reference/config/security/authorization-policy', pub: 'Istio docs' },
      { title: 'Securing Spring Boot Applications With SSL', url: 'https://spring.io/blog/2023/06/07/securing-spring-boot-applications-with-ssl', pub: 'Spring blog, Jun 2023' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['User access', '<b>VPN</b> (virtual private network): familiar, access to a whole network, one login per session', '<b>Identity-aware proxy</b>: access per app and per request, checks user + device', 'A proxy for web apps, and for remote shell or remote desktop access through connectors. Keep a VPN only for the few protocols the proxy cannot carry, and reduce what it can reach.'],
      ['Segmentation layer', '<b>Network</b> (NetworkPolicy, security groups): works on addresses and ports (layers 3 and 4), cheap, works for any protocol', '<b>Identity</b> (mesh AuthorizationPolicy, Open Policy Agent): works on requests (layer 7), knows the caller, the method and the path', 'Both. Network default deny as the coarse backstop, identity policy for sensitive services. Neither is enough alone.'],
      ['Workload identity', '<b>Mesh certificate authority</b> (istiod, Linkerd): automatic, inside one mesh', '<b>SPIRE</b>: checks what the workload is, works across clusters, virtual machines and clouds', 'The mesh one for a single Kubernetes platform. SPIRE (alone or as the certificate authority of the mesh) when identities must also cover virtual machines, several clouds or workloads outside the mesh.'],
      ['Certificate lifetime', '<b>Short</b> (1–24 h): a stolen key soon stops working, no revocation lists needed', '<b>Long</b> (months): fewer moving parts, but needs a way to cancel certificates (a certificate revocation list (CRL) or the Online Certificate Status Protocol (OCSP)) and manual renewal', 'Short and automatic wherever an agent can renew. Long-lived only for root and intermediate certificates, kept offline or in a hardware security module (HSM).'],
      ['Where policy is decided', '<b>Central decision service</b> (an Open Policy Agent service, Envoy ext_authz): one place, one extra network call', '<b>Local</b> (policy in the sidecar, embedded Open Policy Agent): under a millisecond, policy shipped to each proxy as a bundle', 'Write policy and collect logs centrally, but decide locally. A central decision service on every call becomes a single point of failure.'],
      ['Rollout', '<b>Enforce everywhere at once</b>', '<b>Audit mode first</b>, then enforce one protect surface at a time', 'Always audit first: log what would be denied for a week, correct the call list, then enforce, starting with the most valuable data.']
    ]
  },

  failures: [
    { f: '<b>Zero trust as a product</b>: a zero trust network access (ZTNA) licence was bought, and the internal network is still flat', detect: 'Scorecard: the share of service-to-service paths with an explicit allow rule stays near 0%', fix: 'Define the protect surfaces and the call lists first, then buy tools to enforce them. Track the CISA maturity stages for each pillar.' },
    { f: '<b>mTLS without authorisation</b>: every certificate is accepted everywhere', detect: 'The mesh shows 100% mTLS but there is no AuthorizationPolicy, or policies say <code>principals: ["*"]</code> (anyone)', fix: 'A default-deny AuthorizationPolicy per namespace, then explicit allow rules by SPIFFE identity, method and path.' },
    { f: 'Policy enforced too early: an outage from a missing allow rule', detect: 'A jump in 403 responses or dropped connections right after the rollout', fix: 'Run in audit (dry-run) mode, compare the real traffic with the declared call list, and enforce service by service with a quick way back.' },
    { f: 'Certificate authority or SPIRE outage: certificates expire and mTLS fails everywhere', detect: 'Alerts on certificates with less than 25% of their lifetime left; error rate of the certificate authority', fix: 'Several SPIRE servers so one can fail, renewal at 50% of the lifetime, a lifetime longer than the worst outage you plan for, and a written procedure for replacing the root certificate.' },
    { f: 'The app trusts an identity header that anyone can forge', detect: 'Security test: a request sent straight to the app with <code>X-User: admin</code> succeeds', fix: 'The app checks the signed statement from the proxy (a JSON Web Token), and the network lets only the proxy reach the app.' },
    { f: 'Policy sprawl: thousands of rules that nobody owns', detect: 'Rules with no owner; allow rules that matched nothing in 90 days', fix: 'Generate policies from a reviewed call list in Git, name an owner for each rule, and remove unused allow rules automatically.' },
    { f: 'Device health checked only at login', detect: 'Sessions stay valid after device management marks a device as non-compliant', fix: 'Check again on every request or use short sessions, and send device-health changes to the decision point as they happen.' }
  ],

  interview: [
    { q: 'What is zero trust, and what does NIST SP 800-207 actually say?', a: '<p>Special Publication (SP) 800-207 of the US National Institute of Standards and Technology (NIST), by Rose, Borchert, Mitchell and Connelly (<b>August 2020</b>), describes zero trust as moving defences from static, network-based perimeters to <b>users, assets and resources</b>: no implicit trust is granted based on physical or network location.</p><p>Its seven tenets, in short: all data sources and services are resources; all communication is secured <b>regardless of network location</b>; access is granted <b>per session</b>; access is decided by <b>dynamic policy</b> (identity, device, behaviour, environment); the enterprise monitors the integrity and posture of all assets; authentication and authorisation are dynamic and strictly enforced before access; and it collects as much information as possible to improve its posture.</p><p>A common misreading: "zero trust means no trust". It means <b>no implicit trust</b>: trust is earned on each request and checked again and again.</p>', lvl: 'core' },
    { q: 'Name the logical components of a zero trust architecture.', a: '<ul><li><b>Policy Engine (PE)</b>: makes the allow or deny decision, using a trust algorithm over the policy and the inputs.</li><li><b>Policy Administrator (PA)</b>: carries out the decision by opening or closing the path, for example by issuing session credentials or configuring the enforcement point.</li><li>PE and PA together form the <b>Policy Decision Point (PDP)</b>.</li><li><b>Policy Enforcement Point (PEP)</b>: the gateway, proxy or sidecar in front of the resource. It opens, watches and closes connections.</li></ul><p>The inputs include the identity provider (IdP), the device inventory and device health (posture), threat intelligence, continuous diagnostics and mitigation (CDM), which means ongoing checks of device health, the security information and event management (SIEM) system and activity logs. In practice: Google Identity-Aware Proxy (IAP) or Cloudflare Access as the PEP for users, Envoy sidecars as the PEPs for workloads, and istiod or an Open Policy Agent (OPA) bundle server in the PA role.</p>', lvl: 'core' },
    { q: 'Where did zero trust come from? Who coined it and what did Google add?', a: '<p><b>John Kindervag</b>, then at Forrester, introduced the Zero Trust Model in <b>2010</b> ("No More Chewy Centers"): stop treating the internal network as trusted. He describes it as a strategy, not a product.</p><p><b>Google BeyondCorp</b> (Ward and Beyer, USENIX ;login:, <b>December 2014</b>) showed it at scale for employees. There is no privileged company network. Access goes through an access proxy and depends on the credentials of the user and of the <b>device</b>, and on the device inventory. <b>BeyondProd</b> (2019) applied the same ideas to traffic between services. Then NIST SP 800-207 (2020, from the US National Institute of Standards and Technology) and memo M-22-09 (2022, from the US Office of Management and Budget, OMB) turned it into a reference architecture and US federal policy.</p>', lvl: 'core' },
    { q: 'Why does perimeter security fail? Give a real example.', a: '<p>A perimeter assumes that whatever is inside is friendly. In reality, laptops taken over through fake emails (phishing), supplier accounts, vulnerable apps facing the internet and malicious insiders all start <b>inside</b>. Once there, a flat network lets an attacker move sideways from system to system (lateral movement).</p><p>The <b>Target breach of 2013</b>: the kill-chain analysis of the US Senate Commerce Committee (2014) says the attackers used credentials stolen from a <b>heating, ventilation and air conditioning (HVAC) supplier</b>. They then moved from less sensitive areas to the systems holding customer payment data. Multi-factor authentication (MFA) for suppliers, and segmentation between the supplier portal and the payment systems, were missed chances. Also: with cloud and remote work there is no single inside any more.</p>', lvl: 'core' },
    { q: 'mTLS is on everywhere in our mesh. Are we zero trust?', a: '<p>No, not by itself. Mutual TLS (mTLS, Transport Layer Security in which both sides show a certificate) gives <b>authentication</b> (each side proves a workload identity) and <b>encryption</b>. It does not say <b>who may call what</b>. If every service with a valid certificate can call every other, a compromised service keeps its valid certificate and moves sideways just as before.</p><p>You need <b>authorisation</b> on top. A default-deny AuthorizationPolicy for each service (or Open Policy Agent (OPA) through the Envoy ext_authz hook) that allows only named callers (SPIFFE identities), methods and paths. PeerAuthentication in STRICT mode, so plaintext calls cannot get around it. And network policy as a second layer.</p>', fu: 'How do you roll out default deny without an outage? (Audit or dry-run mode, compare the real traffic with the list of who calls whom, then enforce one namespace at a time.)', lvl: 'deep' },
    { q: 'What are SPIFFE and SPIRE, and why short-lived certificates?', a: '<p><b>SPIFFE</b> (Secure Production Identity Framework For Everyone) is a standard for workload identity. A <b>SPIFFE ID</b> is a URI (<code>spiffe://trust-domain/path</code>). An <b>SVID</b> (SPIFFE Verifiable Identity Document) proves it: either an X.509 certificate, with the ID in the subject alternative name (SAN) field, or a JSON Web Token (JWT). The Workload API hands SVIDs to a process without the process holding any starting secret.</p><p><b>SPIRE</b> (the SPIFFE Runtime Environment) is the reference implementation. Its agents <b>attest</b> the node and the workload: they check facts such as the Kubernetes namespace, service account, image, or the instance identity from Amazon Web Services (AWS). The server then issues SVIDs that match the registration entries. Both became graduated projects of the Cloud Native Computing Foundation (CNCF) in 2022.</p><p>Short lifetimes (the default time to live (TTL) of an X.509 SVID in SPIRE is one hour) mean a stolen key is useful only briefly, and you rarely need revocation lists. The cost: the certificate authority (CA) must be highly available.</p>', lvl: 'deep' },
    { q: 'How would you replace a VPN with zero trust user access?', a: '<ol><li>List the apps and users. Put an <b>identity-aware proxy</b> (BeyondCorp style: Google Identity-Aware Proxy (IAP), Cloudflare Access, Zscaler, Pomerium) in front of the web apps first.</li><li>Require <b>multi-factor authentication (MFA) that a fake site cannot capture</b> at the identity provider (IdP), and issue <b>device certificates</b> through mobile device management (MDM), so the policy can check the health of the device.</li><li>Write a policy per app: group, device managed, device patched. Ask for an extra check (step-up) for admin apps.</li><li>Move remote shell access (Secure Shell (SSH)) and remote desktop access (Remote Desktop Protocol (RDP)), and desktop client apps, through connectors. Keep a small virtual private network (VPN) for the rest and shrink what it can reach.</li><li>Log every decision. Measure the share of apps that no longer need the VPN.</li></ol><p>Google\'s own migration ran over years; plan in waves, not a cut-over.</p>', lvl: 'core' },
    { q: 'Design service-to-service security for 300 microservices on Kubernetes.', a: '<ul><li><b>Identity</b>: one Kubernetes service account per service. SPIFFE IDs (standard workload names) from the certificate authority (CA) of the mesh or from SPIRE. Certificates valid for 24 h or less, replaced automatically.</li><li><b>Transport</b>: <code>PeerAuthentication STRICT</code> for the whole mesh, so every call uses mutual TLS (mTLS).</li><li><b>Network</b>: a default-deny NetworkPolicy per namespace, with allow rules generated from the list of who calls whom. Outgoing traffic too, including the Domain Name System (DNS).</li><li><b>Authorisation</b>: a default-deny AuthorizationPolicy, with allow rules by caller identity, method and path. Open Policy Agent (OPA) for richer rules (tenant, class of data).</li><li><b>User context</b>: pass the end user along as a signed token (token exchange), so a called service can check both the calling service and the user.</li><li><b>Observability</b>: decision logs go to the security information and event management (SIEM) system, with alerts on denials of unexpected callers.</li></ul><p>Roll out in audit mode, crown-jewel services first.</p>', lvl: 'deep' },
    { q: 'What is the CISA Zero Trust Maturity Model and how would you use it?', a: '<p>The Zero Trust Maturity Model (ZTMM) of the US Cybersecurity and Infrastructure Security Agency (CISA), <b>v2.0 (April 2023)</b>, has <b>five pillars</b>: identity, devices, networks, applications and workloads, data; <b>three cross-cutting capabilities</b>: visibility and analytics, automation and orchestration, governance; and <b>four stages</b>: Traditional, Initial (new in v2), Advanced, Optimal.</p><p>Use it as a <b>scorecard</b>: rate each pillar today, pick the next stage for the pillar with the biggest risk, and report progress to leadership. Misreading: it is not a checklist to finish; pillars can and do sit at different stages.</p>', lvl: 'core' },
    { q: 'Network micro-segmentation or identity-based authorisation: which first?', a: '<p>They protect different layers. <b>Network segmentation</b> (NetworkPolicy, security groups) works at layers 3 and 4 (L3/L4, addresses and ports). It is cheap, works for any protocol, and stops port scans and traffic outside the mesh, but it knows only labels and ports. <b>Identity authorisation</b> works at layer 7 (L7, the request itself). It knows the cryptographic identity of the caller, the method and the path, but only for traffic that passes the Policy Enforcement Point (PEP).</p><p>If you already run a mesh, start with <b>identity authorisation on the crown jewels</b> (highest value per rule) and add default-deny networking namespace by namespace. Without a mesh, start with network default-deny: it needs no app changes. End state: both.</p>', lvl: 'deep' },
    { q: 'What are the common pitfalls of zero trust programmes?', a: '<ul><li>Treating it as a <b>product</b> purchase instead of an architecture change.</li><li><b>Mutual TLS (mTLS) without authorisation</b>, or <code>principals: ["*"]</code> (anyone).</li><li>Enforcing everything at once, which causes outages, followed by "temporary" allow-all rules that stay forever.</li><li>Apps behind the proxy that trust unsigned identity headers.</li><li>Ignoring <b>devices</b> and data, and only doing identity.</li><li>A certificate authority (CA) or Policy Decision Point (PDP) that is a single point of failure.</li><li>No owner for policies, so they rot.</li></ul>', lvl: 'core' },
    { q: 'Leadership asks: "Why spend a year on zero trust? We have a firewall." How do you convince them?', a: '<p>Start from <b>their risk</b>, not the standard. Draw the blast radius today: from one phished laptop or one exposed service, list what is reachable (usually "almost everything"). Point to the Target case: the entry point was a vendor login, the loss was payment data.</p><p>Then propose a small, measurable first step: one protect surface (payments), call graph mapped, default deny plus mutual TLS (mTLS) plus authorisation, and apps behind an identity proxy. Report the blast radius before and after, and the drop in virtual private network (VPN) tickets. Tie it to obligations they already have: the segmentation rules of the Payment Card Industry (PCI) Data Security Standard (DSS), memo M-22-09 for US federal suppliers, cyber insurance questionnaires. Record the decision in an architecture decision record (ADR).</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Kubernetes NetworkPolicy: default-deny, then allow orders → payments', lang: 'yaml',
      code: `# 1) Default-deny all ingress and egress for every pod in the namespace
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-all
  namespace: payments
spec:
  podSelector: {}            # selects every pod in the namespace
  policyTypes: ["Ingress", "Egress"]
---
# 2) Allow only pods labelled app=orders in namespace "shop" to reach payments on 8443
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-orders-to-payments
  namespace: payments
spec:
  podSelector:
    matchLabels: { app: payments }
  policyTypes: ["Ingress"]
  ingress:
    - from:
        - namespaceSelector:
            matchLabels: { kubernetes.io/metadata.name: shop }
          podSelector:
            matchLabels: { app: orders }   # same list item: AND, not OR
      ports:
        - { protocol: TCP, port: 8443 }
# Remember egress: payments also needs DNS (kube-dns :53) and its DB.
# Requires a CNI that enforces NetworkPolicy (Calico, Cilium, ...).`,
      note: 'Labels are not identities: anyone who can create a pod with <code>app: orders</code> in <code>shop</code> passes this rule. That is why it is paired with mTLS and an identity-based policy below.'
    },
    {
      title: 'Istio: STRICT mTLS and authorisation by SPIFFE principal', lang: 'yaml',
      code: `apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: default
  namespace: payments
spec:
  mtls:
    mode: STRICT                 # refuse plaintext to any pod in the namespace
---
# An ALLOW policy on a workload means: anything not matched is denied.
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: payments-allow-orders
  namespace: payments
spec:
  selector:
    matchLabels: { app: payments }
  action: ALLOW
  rules:
    - from:
        - source:
            # trust-domain/ns/<namespace>/sa/<service-account> from the peer cert
            principals: ["cluster.local/ns/shop/sa/orders"]
      to:
        - operation:
            methods: ["POST"]
            paths: ["/charge", "/charge/*"]
# A request from cluster.local/ns/reports/sa/report-job now gets
# HTTP 403 "RBAC: access denied" from the sidecar (the PEP).`,
      note: 'Principals come from the caller\'s mTLS certificate (its SPIFFE ID), so they cannot be forged by a header. Use <code>security.istio.io/v1</code> on Istio 1.22+; older meshes use <code>v1beta1</code>.'
    },
    {
      title: 'Spring Boot 3.1+: mTLS client with an SSL bundle', lang: 'java',
      code: `// application.yml (Spring Boot 3.1+ SSL bundles)
// spring:
//   ssl:
//     bundle:
//       pem:
//         payments-client:
//           reload-on-update: true            # Boot 3.2+: pick up rotated certs
//           keystore:
//             certificate: file:/run/svid/svid.pem   # this workload's cert chain
//             private-key: file:/run/svid/svid.key
//           truststore:
//             certificate: file:/run/svid/bundle.pem # trust bundle (CA)
@Configuration
class PaymentsClientConfig {

  @Bean
  RestClient paymentsClient(RestClient.Builder builder, RestClientSsl ssl) {
    return builder
        .baseUrl("https://payments.payments.svc:8443")
        .apply(ssl.fromBundle("payments-client"))   // presents client cert = mTLS
        .build();
  }
}

@Service
class ChargeService {
  private final RestClient payments;
  ChargeService(RestClient paymentsClient) { this.payments = paymentsClient; }

  ChargeResult charge(ChargeRequest req) {
    return payments.post().uri("/charge")
        .body(req)
        .retrieve()
        .body(ChargeResult.class);
  }
}`,
      note: '<code>spring.ssl.bundle.pem.*</code> arrived in Spring Boot 3.1; <code>RestClientSsl</code> with <code>RestClient</code> in 3.2, as does <code>reload-on-update</code> for hot reload when a SPIFFE helper or cert-manager rewrites the files. Without a mesh this is how the app itself does mTLS; the server side still needs an authorisation check on the caller\'s SPIFFE ID.'
    }
  ],

  related: ['iam-oauth-oidc', 'service-mesh', 'secrets-kms', 'threat-modeling', 'devsecops', 'sd:api-gateway']
});
