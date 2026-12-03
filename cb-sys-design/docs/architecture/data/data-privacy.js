(function () {
  const r1 = (x) => (x >= 100 ? Math.round(x).toLocaleString('en-US') : x.toFixed(1));

  SD.register({
    slug: 'data-privacy',
    domain: 7,
    title: 'Data Privacy & Regulation',
    examples: 'GDPR, DPDP Act, PCI-DSS',
    tagline: 'Design so that personal data is <b>known, minimised, protected and erasable</b>. Know where every copy lives, keep it in the right region, hide it in logs, and make "delete me" an automated workflow (or a destroyed encryption key), not a support ticket.',
    tldr: {
      problem: 'Personal data (anything about an identifiable person: name, email, card number) leaks into everything: service databases, search indexes, caches, the analytics warehouse, logs and backups. Laws such as the EU General Data Protection Regulation (<b>GDPR</b>) and India\'s Digital Personal Data Protection <b>(DPDP)</b> Act give people the right to have it erased, and punish breaches and unlawful transfers abroad. Nobody can erase what nobody has mapped.',
      idea: 'Treat privacy as a property of the architecture. GDPR Article 25 (written <b>Art. 25</b>) calls this "data protection by design and by default". The parts: a <b>data inventory</b> (a list of every place personal data lives, with a sensitivity class); <b>minimisation</b> (collect only what you need); <b>masking</b> (hide values, such as <code>j***@example.com</code>) and <b>tokenisation</b> (swap a value for a random stand-in) at the edges; <b>regional cells</b> (a full copy of the system per region) so data stays in its country; and an <b>erasure orchestrator</b>, a service that deletes from every store and keeps an audit trail. Encrypt each person\'s data with that person\'s own key, so that erasing can be done by destroying the key. This is <b>crypto-shredding</b>.',
      insight: 'Interviewers want to hear that deletion is a <b>distributed systems problem</b>: one request fans out to many stores, steps fail and are retried, a retry must be safe to repeat (idempotent), some stores lag, and backups cannot be edited. They also want to hear that <b>pseudonymised data is still personal data</b> (GDPR Recital 26). Pseudonymised means the name is replaced by a code that can be linked back. Only truly anonymous data, which cannot be linked back, is outside the GDPR.',
      numbers: [
        { v: '4% / €20M', l: 'the top GDPR fine, Art. 83(5): 4% of worldwide annual turnover or €20 million, whichever is higher' },
        { v: '72 h', l: 'GDPR Art. 33: time to tell the authority about a breach, where feasible' },
        { v: '€1.2B', l: 'fine for Meta for sending EU data to the US (the Irish Data Protection Commission (DPC), May 2023)' }
      ]
    },

    intro: {
      what: '<b>Personal data</b> is any information about a person who can be identified: a name, an email, a phone number, a card number, an order history. Engineers often call it personally identifiable information (<b>PII</b>). The person it describes is called the <b>data subject</b>.<br><br><b>Privacy laws</b> turn good manners into legal duties with fines. The main ones are the EU General Data Protection Regulation (<b>GDPR</b>), the California Consumer Privacy Act <b>(CCPA)</b> as amended by the California Privacy Rights Act <b>(CPRA)</b>, and India\'s Digital Personal Data Protection (<b>DPDP</b>) Act. They say roughly the same things. Collect data only for a stated purpose. Keep it only as long as needed. Protect it. Tell the authority about a breach. And let the person see, correct and <b>erase</b> their data.<br><br>This is an engineering problem because of <b>copies</b>. One sign-up writes a row in a database. That row is then copied to a search index, a cache, an analytics warehouse, application logs and nightly backups. Every copy must be protected, kept in the right country, and removed when the person asks.<br><br><b>Data privacy engineering</b> is the set of design choices that make this possible:<br>• A <b>data inventory</b>: a list of every store and field that holds personal data.<br>• <b>Minimisation</b>: do not collect or copy what you do not need.<br>• <b>Masking</b> and <b>tokenisation</b>: show <code>****1234</code> or a random stand-in instead of the real value.<br>• <b>Pseudonymisation</b>: use a code instead of a name in analytics.<br>• <b>Data residency</b>: store each user\'s data in the region the law requires.<br>• An <b>erasure orchestrator</b>: a service that sends a delete to every store and records the result.<br>• <b>Crypto-shredding</b>: encrypt each person\'s data with their own key, and erase by destroying the key.<br><br>The main idea is <b>privacy by design</b>: these parts are built into the architecture from the start. Added afterwards they do not work, because by then nobody knows where the copies are.',
      analogy: {
        icon: '🏦',
        title: 'Safe-deposit boxes with one key each',
        text: 'A bank keeps each customer\'s valuables in a separate box with its own key. If a customer leaves, the bank does not hunt through every photocopy of the box list: it destroys that customer\'s key, and the box can never be opened again. Crypto-shredding works the same way: each person\'s data is encrypted with their own key, and destroying the key makes every copy unreadable, including copies in backups. The analogy breaks in one place: data that was ever copied <b>in plain text</b> (a log line, a search index, a spreadsheet export) is not in the box, so it must be found and deleted separately.'
      },
      problem: 'A user of a shopping app asks to be forgotten. Support deletes her row in the customer database (DB) and closes the ticket. The profile page is gone, so it looks finished.<br><br>It is not. Her name is still in the search index, in last month\'s analytics tables, in 30 days of application logs and in 35 days of nightly backups. Twelve days later an incident corrupts the database. The on-call engineer restores a backup taken before her request, and <b>her account comes back</b>. The company told her she was erased, and it cannot prove it.<br><br>The question this page answers is <b>how do you design a system where "delete me" really means deleted, everywhere, provably and on time?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Delete the row and close the ticket',
          text: 'Erasure is a <b>manual ticket</b>. An engineer runs <code>DELETE FROM customers WHERE id = 42</code> in the main database. It feels done: the profile page is gone. <b>This works until</b> the data has been copied anywhere else, which in a real system is always.',
          scene: {
            nodes: [
              { id: 'u', label: 'Data subject', sub: '"forget me"', kind: 'client', at: [70, 0] },
              { id: 'op', label: 'Support ticket', sub: 'manual', kind: 'person', at: [210, 0] },
              { id: 'db', label: 'Customer DB', sub: 'row deleted', kind: 'store', at: [210, 110] },
              { id: 'idx', label: 'Search index', sub: 'still has her', kind: 'store', at: [70, 220] },
              { id: 'bk', label: 'Backups', sub: '35 days', kind: 'store', at: [350, 220] }
            ],
            edges: [{ from: 'u', to: 'op' }, { from: 'op', to: 'db' }, { from: 'db', to: 'idx', dashed: true }, { from: 'db', to: 'bk', dashed: true }],
            flow: ['u>op', 'op>db'],
            ok: ['db'],
            badges: { db: ['deleted', 'ok'] }
          }
        },
        {
          stage: 'breaks',
          title: 'Copies everywhere, and a backup brings her back',
          text: 'Her data was copied to search, the warehouse, logs and backups. Nobody had a <b>map of the copies</b>, so they survive. After an outage, a backup is restored and the deleted row silently comes back. The regulator asks for proof of erasure, and there is none. <b>This is the problem:</b> deleting one row does not delete a person, and a backup can undo the delete.',
          scene: {
            nodes: [
              { id: 'u', label: 'Data subject', sub: 'complains', kind: 'client', at: [70, 0] },
              { id: 'op', label: 'Support ticket', sub: 'closed ✓', kind: 'person', at: [210, 0] },
              { id: 'db', label: 'Customer DB', sub: 'row is back', kind: 'store', at: [210, 110] },
              { id: 'idx', label: 'Search index', sub: 'name + email', kind: 'store', at: [70, 220] },
              { id: 'bk', label: 'Backups', sub: 'restored', kind: 'store', at: [350, 220] }
            ],
            edges: [{ from: 'u', to: 'op' }, { from: 'op', to: 'db' }, { from: 'db', to: 'idx', dashed: true }, { from: 'bk', to: 'db' }],
            flow: ['bk>db', 'db>idx'],
            err: ['db', 'idx'], warn: ['bk'],
            badges: { db: ['resurrected', 'err'], bk: ['restore', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'Orchestrate the delete, shred the key',
          text: 'An <b>erasure orchestrator</b> looks up every store in the <b>data inventory</b>, sends each one a delete that is safe to repeat, and records each step in an <b>audit log</b>. Her fields were encrypted with a <b>key of her own</b>. Destroying that key makes every remaining copy unreadable at once, backups included. <b>This is the fix because</b> every copy is either deleted or unreadable, and there is a record to prove it. With few stores and short backups, orchestrated deletes alone are enough; add key destruction when copies are many or backups are kept long.',
          scene: {
            nodes: [
              { id: 'u', label: 'Data subject', sub: 'request id', kind: 'client', at: [70, 0] },
              { id: 'op', label: 'Orchestrator', sub: 'fan-out + audit', kind: 'service', at: [210, 0] },
              { id: 'kms', label: 'Key vault', sub: 'key 42 destroyed', kind: 'policy', at: [350, 0] },
              { id: 'db', label: 'Customer DB', sub: 'ciphertext only', kind: 'store', at: [210, 110] },
              { id: 'idx', label: 'Search index', sub: 'doc deleted', kind: 'store', at: [70, 220] },
              { id: 'bk', label: 'Backups', sub: 'unreadable', kind: 'store', at: [350, 220] }
            ],
            edges: [{ from: 'u', to: 'op' }, { from: 'op', to: 'kms' }, { from: 'op', to: 'db' }, { from: 'op', to: 'idx' }, { from: 'kms', to: 'bk', dashed: true }],
            flow: ['u>op', ['op>kms', 'op>db', 'op>idx']],
            ok: ['db', 'idx', 'bk', 'kms'],
            badges: { kms: ['shredded', 'ok'], bk: ['no key', 'ok'] }
          }
        }
      ],
      usedBy: ['EU GDPR (applies to anyone offering services to people in the EU)', 'California CCPA / CPRA', 'India DPDP Act 2023', 'US Health Insurance Portability and Accountability Act (HIPAA), for health data', 'Payment Card Industry (PCI) Data Security Standard (DSS), for card payments', 'Cloud key management services (KMS): Amazon Web Services (AWS) KMS, Google Cloud KMS, Azure Key Vault'],
      whenToUse: [
        'You store data about <b>identifiable people</b>: customers, employees, patients, card holders',
        'You serve users in jurisdictions with privacy law (EU, UK, California, India, …) or handle card or health data',
        'You are designing a platform where copies multiply: microservices, search, caches, a warehouse, machine-learning features'
      ],
      whenNot: [
        'Data that is truly <b>anonymous</b> (cannot reasonably be linked to a person) is outside GDPR, but prove it first: most "anonymised" data is only pseudonymised, which means it can still be linked back',
        'Pure security hardening (patching, network policy) belongs to <a href="zero-trust.html">Zero Trust</a> and <a href="threat-modeling.html">Threat Modeling</a>',
        'Key rotation and secret storage details live in <a href="secrets-kms.html">Secrets & Key Management</a>'
      ],
      glossary: [
        { term: 'Personal data / PII', def: 'Any information relating to an identified or identifiable natural person (GDPR Art. 4(1)); DPDP and CCPA use similar definitions. PII (personally identifiable information) is the common engineering word for it.' },
        { term: 'Data subject', def: 'The person the data is about. The DPDP Act calls this person the Data Principal.' },
        { term: 'GDPR / CCPA / CPRA / DPDP', def: 'The main privacy laws: the EU General Data Protection Regulation; the California Consumer Privacy Act and the California Privacy Rights Act that amended it; and India\'s Digital Personal Data Protection Act.' },
        { term: 'Art. / Recital', def: '"Art." is short for Article, a numbered rule of the GDPR. A Recital is a numbered explanation at the start of the law that says how to read the rules.' },
        { term: 'PCI DSS / HIPAA', def: 'Two rule sets for special kinds of data. PCI DSS (Payment Card Industry Data Security Standard) covers card numbers. HIPAA (the US Health Insurance Portability and Accountability Act) covers health data.' },
        { term: 'Controller / Data Fiduciary', def: 'The organisation that decides why and how personal data is processed (GDPR "controller", DPDP "Data Fiduciary").' },
        { term: 'Data inventory', def: 'A maintained list of every store and field that holds personal data, with its sensitivity class, its owner and where it was copied from (its lineage).' },
        { term: 'Minimisation', def: 'Collecting and keeping only the personal data that the stated purpose needs.' },
        { term: 'Masking', def: 'Hiding part or all of a value, such as <code>j***@example.com</code>, so that people and logs do not see the real value.' },
        { term: 'Pseudonymisation', def: 'Replacing identifiers so data cannot be tied to a person without extra information kept separately (Art. 4(5)); the data is still personal data.' },
        { term: 'Anonymisation', def: 'Processing so that a person is no longer identifiable by any means reasonably likely to be used (Recital 26); the result is outside GDPR.' },
        { term: 'Tokenisation', def: 'Swapping a sensitive value (a card number) for a random token, with the real value kept only in a secured vault.' },
        { term: 'Erasure orchestrator', def: 'A service that takes one "delete me" request, sends a delete step to every store in the inventory, retries failures and records the result of each step.' },
        { term: 'Idempotent', def: 'Safe to repeat: running the same delete twice has the same effect as running it once. Retries need this.' },
        { term: 'Crypto-shredding', def: 'Encrypting data with a key and later destroying the key, so every copy of the encrypted data (the ciphertext) becomes unreadable.' },
        { term: 'DEK / KMS', def: 'A DEK (data encryption key) is the key that encrypts the data itself; here there is one per person. A KMS (key management service) is a hardened service that keeps a master key and uses it to encrypt ("wrap") the DEKs.' },
        { term: 'Data residency', def: 'Keeping data stored (and often processed) inside a given country or region, by law, contract or choice.' },
        { term: 'Regional cell', def: 'A complete, separate copy of the system in one region. A user\'s data lives only in their home cell.' },
        { term: 'Tombstone', def: 'A record that says "subject X was erased", replayed after restores so deleted data stays deleted.' },
        { term: 'Retention', def: 'How long a store keeps data before deleting it automatically. A time to live (TTL) is a retention period set on a record or store.' },
        { term: 'CDC', def: 'Change data capture: a stream of every change made to a database, used to keep search indexes and the warehouse up to date.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Know your data</b>: an inventory of every store and field holding personal data, with a sensitivity class, an owner, and a record of where it was copied from (lineage)',
        '<b>Minimise by default</b> (Art. 5(1)(c), Art. 25(2)): collect only what the purpose needs, and share as little as possible unless the user chooses more',
        '<b>Purpose and lawful basis</b> (the legal reason you may use the data, such as consent or a contract) recorded for each processing activity (Art. 6, Art. 30 records)',
        '<b>Protect everywhere</b>: Transport Layer Security (TLS) on the network, encryption on disk, masking in logs, tokens instead of raw card numbers',
        '<b>Rights as workflows</b>: access, correction, erasure and opt-out run through an orchestrator with an audit trail',
        '<b>Residency by design</b>: route and store each user\'s data in the region the law or contract requires'
      ],
      nonFunctional: [
        'Answer a request from a data subject within <b>one month</b> (GDPR Art. 12(3), extendable by two months for complex cases)',
        'Live systems erased in &lt; 7 days; backups unreadable or expired within the stated retention (<em>target, not law</em>)',
        'Breach assessed and authority notified within <b>72 h</b> where feasible (Art. 33)',
        '0 raw PII values in logs and traces, measured by a scanner in the build pipeline, called continuous integration (CI), and on log samples',
        'The systems that touch card data (the "card data environment") shrunk to the tokenisation vault and the payment edge, so that fewer systems fall under PCI DSS',
        'Every erasure step auditable: who, what, when, result, without storing the erased data again'
      ],
      outOfScope: [
        '<b>"Delete the main row"</b> erasure that ignores search, caches, analytics, logs and backups',
        '<b>Pseudonymised = anonymous</b>: hashing an email and claiming the table is no longer personal data',
        '<b>Log everything, scrub later</b>: raw request bodies with PII in log pipelines and third-party tools',
        '<b>Consent theatre</b>: banners that set tracking cookies before the user chooses',
        '<b>Region by accident</b>: replicating EU data to a US analytics cluster because it was the default'
      ]
    },

    calculator: {
      intro: 'This compares two ways to handle "delete me" requests. <b>Manual</b>: a person opens each data store and deletes by hand. <b>Orchestrated</b>: a service does it, and people only handle the steps that fail. The work is the number of stores × the number of requests × the minutes each one takes. Compare that with the hours your team has, and with the legal deadline of one month. The last two outputs show the backup problem: a deleted person stays inside every backup until that backup expires. <b>Try this:</b> raise the engineers from 2 to 20. Deleting by hand still misses the deadline, while the orchestrated way already met it with 2.',
      inputs: [
        { id: 'stores', label: 'Data stores holding personal data', help: 'How many separate places hold personal data: databases, search indexes, caches, the warehouse and so on. Each one needs its own delete. Fewer is better.', min: 3, max: 200, value: 25, log: true },
        { id: 'req', label: 'Erasure requests per month', help: 'How many people ask to be deleted each month.', min: 10, max: 100000, value: 2000, log: true, fmt: 'num' },
        { id: 'manual', label: 'Engineer minutes per store, by hand', help: 'Time for a person to find and delete one person\'s data in one store. Lower is better.', min: 2, max: 60, value: 10, unit: 'min' },
        { id: 'auto', label: 'Engineer minutes per store, orchestrated (failures only)', help: 'Average human time per store when a service does the deletes and people only look at failed steps. Lower is better.', min: 0, max: 5, value: 0.2, step: 0.1, unit: 'min' },
        { id: 'backup', label: 'How long backups are kept', help: 'Days before a backup is deleted automatically (its retention). A deleted person stays inside each backup for this long.', min: 0, max: 400, value: 35, unit: 'days' },
        { id: 'team', label: 'Engineers available for erasure work', help: 'Counted in full-time equivalents (FTE): 1 FTE is one person working full time, about 140 focused hours a month.', min: 0.5, max: 20, value: 2, step: 0.5, unit: 'FTE' }
      ],
      outputs: [
        { label: 'Engineer-hours per month, by hand', help: 'Work needed if every delete is done manually, and how many full-time people that is. Lower is better.', fmt: 'raw', f: (v) => r1(v.stores * v.req * v.manual / 60) + ' h (' + (v.stores * v.req * v.manual / 60 / 140).toFixed(1) + ' FTE)' },
        { label: 'Engineer-hours per month, orchestrated', help: 'Human work left when a service does the deletes. Lower is better.', fmt: 'raw', f: (v) => r1(v.stores * v.req * v.auto / 60) + ' h (' + (v.stores * v.req * v.auto / 60 / 140).toFixed(2) + ' FTE)' },
        { label: 'By hand: days to finish one month of requests', help: 'How long your team needs for one month of requests. More than 30 days means the queue grows for ever.', fmt: 'raw', f: (v) => { const d = v.stores * v.req * v.manual / 60 / (v.team * 140) * 30; return d > 999 ? 'never (backlog grows)' : Math.ceil(d) + ' days'; } },
        { label: 'GDPR one-month deadline (by hand · orchestrated)', help: '"Met" means the team finishes a month of requests within the month. "Backlog" shows how fast the unfinished pile grows.', fmt: 'raw', f: (v) => { const m = v.stores * v.req * v.manual / 60 / (v.team * 140); const a = v.stores * v.req * v.auto / 60 / (v.team * 140); const t = (x) => (x <= 1 ? '✓ met' : '✗ backlog ' + Math.round((x - 1) * 100) + '%/mo'); return t(m) + ' · ' + t(a); } },
        { label: 'Longest time data survives in backups (delete · key destroyed)', help: 'With plain deletes, the data stays in backups until they expire. With crypto-shredding it is unreadable at once. Lower is better.', fmt: 'raw', f: (v) => v.backup + ' days · 0 days (key destroyed)' },
        { label: 'Erased people still inside backups at any moment', help: 'People who were told "you are deleted" but who would come back if a backup were restored. Lower is better.', fmt: 'raw', f: (v) => '≈ ' + Math.round(v.req * v.backup / 30).toLocaleString('en-US') + ' erased subjects still restorable' }
      ],
      note: '<b>How the numbers are worked out.</b> Hours = stores × requests × minutes per store. One full-time engineer (1 FTE) gives about 140 focused hours a month (<em>estimate</em>). "By hand" means a person checks and deletes in each store. "Orchestrated" counts only the human time spent on failed steps. With plain deletes, a nightly full backup keeps a copy until it expires, so the worst case equals the backup retention. Regulators generally accept backups that are <b>put beyond use</b> (never used for normal work) and that expire on schedule, provided every restore re-applies the list of erasures (<em>guidance varies by authority</em>). Crypto-shredding makes copies unreadable the moment the key is destroyed, as long as the key store itself is not kept in long-lived backups. <b>What to notice:</b> manual work grows with stores × requests, so it fails exactly when requests jump. And no amount of people fixes backups: only expiry or a destroyed key does.'
    },

    api: [
      { m: 'DOC', p: 'Record of processing activities (Art. 30) + data inventory', d: 'For each dataset: purpose, lawful basis, categories of data and of people, who receives it, transfers abroad, <b>retention</b>, security measures, owner, and the stores and fields where it lives (lineage).' },
      { m: 'POLICY', p: 'Data classification standard', d: 'Levels such as Public · Internal · Confidential · Restricted (health, card, government ID numbers and other specially protected data). Each level fixes the rules for encryption, masking, residency, retention and who may access.' },
      { m: 'HTTP', p: 'POST /privacy/requests  {type: "erasure", subject}', d: 'Verifies identity, records the request, starts the workflow, returns a request id and the legal deadline. Sending the same request twice does not create a second one: it is idempotent on <code>(subject, type, open)</code>.' },
      { m: 'EVENT', p: 'privacy.erasure.requested.v1', d: 'Published by the orchestrator. Every service that owns personal data subscribes, deletes or anonymises, and replies with <code>erasure.step.completed</code> including counts, never the data.' },
      { m: 'YAML', p: 'retention.yaml (per dataset)', d: 'A time to live (TTL) for each table, topic, index and log stream (e.g. app logs 30 d, backups 35 d, invoices 10 y for tax law). Enforced by jobs and storage lifecycle rules, checked in CI.' },
      { m: 'ADR', p: 'ADR-014: Crypto-shredding for customer PII', d: 'An architecture decision record. One data key per person, encrypted ("wrapped") by a key in a key management service (KMS). It states which fields are encrypted, why search and caches still need explicit deletes, how the key store is backed up, and how emergency access and recovery work.' }
    ],
    dataModel: [
      { name: 'subject_key', store: 'Postgres (key schema, short backup retention)', fields: [['subject_id', 'uuid', 'pk'], ['wrapped_dek', 'bytea'], ['kek_id', 'text', 'idx'], ['created_at', 'timestamptz'], ['shredded_at', 'timestamptz']], note: 'One data-encryption key per person, stored wrapped by a KMS key. Crypto-shred = delete the row (and keep only the shredded marker).' },
      { name: 'erasure_request', store: 'Postgres (orchestrator)', fields: [['id', 'uuid', 'pk'], ['subject_ref', 'text (hashed)', 'idx'], ['received_at', 'timestamptz'], ['due_at', 'timestamptz', 'idx'], ['state', 'OPEN|IN_PROGRESS|DONE|EXEMPT|FAILED']], note: 'The deadline is computed at intake (one month under GDPR, 45 days under CCPA). Store a keyed hash of the subject, not the email.' },
      { name: 'erasure_step', store: 'Postgres (orchestrator)', fields: [['request_id', 'uuid', 'pk'], ['store', 'text', 'pk'], ['status', 'PENDING|DONE|RETRY|NOT_FOUND'], ['attempts', 'int'], ['rows_affected', 'int'], ['finished_at', 'timestamptz']], note: 'One row per (request, store). The primary key makes each step idempotent and the table is the audit evidence.' },
      { name: 'erasure_tombstone', store: 'Postgres / object store (append-only)', fields: [['subject_ref', 'text', 'pk'], ['erased_at', 'timestamptz'], ['request_id', 'uuid']], note: 'Replayed after any restore so resurrected rows are deleted again before the system reopens.' }
    ],

    architecture: {
      title: 'Privacy by design: erasure, keys, residency',
      nodes: [
        { id: 'user', label: 'Data subject', sub: 'app · privacy portal', kind: 'client', wide: [90, 60], tall: [70, 0], tip: 'The person the data is about. Requests access, correction, erasure, or withdraws consent.' },
        { id: 'gw', label: 'Edge + consent', sub: 'region router · CMP', kind: 'edge', wide: [280, 60], tall: [210, 0], tip: 'Routes each user to their home region cell and enforces the consent state, kept by a consent management platform (CMP), before any tracking or optional processing.' },
        { id: 'orch', label: 'Erasure orchestrator', sub: 'workflow · deadlines', kind: 'service', wide: [490, 60], tall: [210, 105], tip: 'Reads the data inventory, fans out one idempotent step per store, retries, tracks the legal deadline and writes the audit trail.' },
        { id: 'audit', label: 'Audit log', sub: 'append-only · no PII', kind: 'policy', wide: [700, 60], tall: [350, 0], tip: 'Evidence for the regulator: request id, store, timestamp, result, row counts. Never the erased data itself.' },
        { id: 'kms', label: 'Key vault', sub: 'per-subject DEKs', kind: 'policy', wide: [900, 175], tall: [350, 105], tip: 'Holds one data encryption key (DEK) per subject, wrapped (encrypted) by a KMS master key. Destroying a subject\'s key is crypto-shredding.' },
        { id: 'svc', label: 'Service DBs', sub: 'orders · profile', kind: 'store', wide: [90, 190], tall: [70, 210], tip: 'Systems of record. PII columns encrypted with the subject key; non-PII columns in clear.' },
        { id: 'search', label: 'Search index', sub: 'OpenSearch', kind: 'store', wide: [280, 190], tall: [210, 210], tip: 'Derived copy. Encrypted fields cannot be searched, so documents must be deleted by id (or indexed on tokens).' },
        { id: 'cache', label: 'Cache', sub: 'Redis · TTL', kind: 'cache', wide: [490, 190], tall: [350, 210], tip: 'Holds decrypted values for speed. Evict on erasure and keep TTLs short.' },
        { id: 'wh', label: 'Warehouse', sub: 'pseudonymised', kind: 'store', wide: [700, 190], tall: [210, 315], tip: 'Analytics with a pseudonymous key instead of email or name. Still personal data; deletes run as batch jobs.' },
        { id: 'bus', label: 'Event bus', sub: 'Kafka · CDC', kind: 'queue', wide: [90, 320], tall: [70, 315], tip: 'Carries database changes, captured by change data capture (CDC), to search and the warehouse. Topics have retention; compacted topics need tombstones (null values) for the key.' },
        { id: 'logs', label: 'Logs & traces', sub: 'masked at source', kind: 'store', wide: [490, 320], tall: [350, 315], tip: 'Mask PII before it leaves the process. Logs that are append-only can only expire, not be edited.' },
        { id: 'backup', label: 'Backups', sub: '35-day retention', kind: 'store', wide: [700, 320], tall: [210, 420], tip: 'Immutable snapshots. Rows inside cannot be deleted one by one; they expire, or become unreadable when the key is shredded.' }
      ],
      edges: [
        { from: 'user', to: 'gw' },
        { from: 'gw', to: 'svc' },
        { from: 'gw', to: 'orch' },
        { from: 'orch', to: 'audit' },
        { from: 'orch', to: 'kms' },
        { from: 'orch', to: 'search' },
        { from: 'orch', to: 'cache' },
        { from: 'orch', to: 'wh' },
        { from: 'orch', to: 'svc' },
        { from: 'kms', to: 'backup', dashed: true },
        { from: 'svc', to: 'bus' },
        { from: 'bus', to: 'search', dashed: true },
        { from: 'bus', to: 'logs', dashed: true, bend: 0.15 },
        { from: 'svc', to: 'backup', dashed: true, bend: -0.25 }
      ]
    },

    scenarios: [
      {
        id: 'erase', title: 'A "delete me" request, handled by the orchestrator', tone: 'info',
        steps: [
          { text: 'A user asks to be forgotten. The edge checks that she is who she says. The orchestrator records the request with a <b>due date one month out</b>, the GDPR deadline in Art. 12(3).', status: 'correct', flow: ['user>gw', 'gw>orch', 'orch>audit'], badges: { orch: 'due in 30 d', audit: 'OPEN' } },
          { text: 'The orchestrator reads the <b>data inventory</b>, the list of every store holding personal data. It sends one delete step to each: service databases, search, cache, warehouse. Each step has the id <code>(request, store)</code>, so a retry does not do the work twice. This is called idempotent.', status: 'correct', flow: [['orch>svc', 'orch>search', 'orch>cache', 'orch>wh']], badges: { orch: '4 steps' } },
          { text: 'The service database and the cache finish in seconds. Search deletes her document. The warehouse deletes in a nightly batch job, so its step stays <b>PENDING</b> until tomorrow. Stores finishing at different times is normal; the orchestrator keeps track.', status: 'tradeoff', nodes: ['svc', 'cache', 'search', 'wh'], ok: ['svc', 'cache', 'search'], warn: ['wh'], badges: { wh: ['nightly', 'warn'] } },
          { text: 'Logs were <b>masked at source</b>: her email was hidden before the log line was written, so there is nothing to find there. Backups cannot be edited. She is told that they expire in 35 days and are never used for normal work. <b>This is the weak point of plain deletes:</b> the data still exists for 35 days.', status: 'tradeoff', nodes: ['logs', 'backup'], warn: ['backup'], badges: { logs: ['no PII', 'ok'], backup: ['expires d+35', 'warn'] } },
          { text: 'All live steps are <b>DONE</b>. The orchestrator writes a <b>tombstone</b> (a record that she was erased) and closes the request with evidence: stores, timestamps, row counts, and no personal data.', status: 'correct', flow: ['orch>audit'], ok: ['audit'], badges: { audit: ['DONE · 2 d', 'ok'] }, tone: 'ok' },
          { text: '<b>This is the right design for live stores:</b> complete, on time and provable. <b>Choose orchestrated deletes alone</b> when stores are few and backups are short. When backups are kept long or cannot be changed, add crypto-shredding (next scenario).', status: 'choose', nodes: ['orch', 'backup'], ok: ['orch'], badges: { orch: ['provable erasure', 'ok'] } }
        ]
      },
      {
        id: 'shred', title: 'Erase by destroying the key (crypto-shredding)', tone: 'ok',
        steps: [
          { text: 'At sign-up the service asks the key vault for a <b>data encryption key (DEK)</b> for this one person. Her personal columns are encrypted with it. The key itself is stored only in encrypted form (<b>wrapped</b>) under a master key in the key management service (KMS).', status: 'correct', flow: ['gw>svc', 'orch>kms'], badges: { kms: 'DEK #42' } },
          { text: 'The encrypted values (ciphertext) flow on to change data capture (CDC, the stream of database changes), the warehouse and the nightly backups. None of them ever sees the key, so none of them can read her data.', status: 'correct', flow: ['svc>bus', 'svc>backup'], badges: { backup: 'ciphertext' } },
          { text: 'She asks to be erased. The orchestrator <b>destroys key #42</b>. Every encrypted copy, in the database, on the event bus and in all 35 backups, is now unreadable noise. <b>This solves the backup problem</b> that plain deletes cannot.', status: 'fix', flow: ['orch>kms', 'kms>backup'], ok: ['kms', 'backup', 'svc'], badges: { kms: ['shredded', 'ok'], backup: ['unreadable', 'ok'] }, tone: 'ok' },
          { text: 'The orchestrator must still delete the <b>unencrypted (plaintext)</b> copies: the search document, because you cannot search encrypted text, and the cache entry. Destroying the key only covers what was encrypted with it.', status: 'tradeoff', flow: [['orch>search', 'orch>cache']], ok: ['search', 'cache'], badges: { search: 'deleted', cache: 'evicted' } },
          { text: '<b>A mistake to avoid:</b> if the table of keys sits in the same 35-day backups as the data, restoring a backup brings the key back, and nothing was erased. Keep keys in a KMS or in a key store with <b>short, separate backups</b>.', status: 'wrong', nodes: ['kms', 'backup'], warn: ['kms'], badges: { kms: ['own backup policy', 'warn'] }, tone: 'warn' },
          { text: '<b>Choose crypto-shredding</b> when copies are many, or backups are kept long or cannot be changed. The cost is a key lookup and a decrypt on every read. <b>It does not replace deletes:</b> plaintext copies in search, caches and logs still need them.', status: 'choose', nodes: ['kms', 'search', 'cache'], ok: ['kms'], badges: { kms: ['for long backups', 'ok'] } }
        ]
      },
      {
        id: 'resurrect', title: 'A backup restore brings deleted people back', tone: 'err',
        steps: [
          { text: 'An incident corrupts the orders database. The on-call engineer restores the snapshot from <b>12 days ago</b>.', status: 'problem', flow: ['backup>svc'], warn: ['svc'], badges: { backup: ['restore d-12', 'warn'] }, tone: 'warn' },
          { text: '300 people were erased in those 12 days. They are all back in the database. Change data capture at once copies them into search and the warehouse again. <b>This is wrong:</b> the company promised these people they were deleted.', status: 'wrong', flow: ['svc>bus', 'bus>search'], err: ['svc', 'search'], badges: { svc: ['300 resurrected', 'err'] }, tone: 'err' },
          { text: '<b>The fix:</b> the restore procedure <b>re-applies every tombstone</b> (the list of erasures) before the database takes traffic again and before change data capture restarts.', status: 'fix', flow: ['orch>audit', 'orch>svc'], ok: ['svc'], badges: { orch: 'replay tombstones' } },
          { text: 'With crypto-shredding the restored rows are harmless from the first second, because their keys are gone. You still replay the tombstones, to remove the rows that are now unreadable leftovers.', status: 'fix', nodes: ['kms', 'svc'], ok: ['kms', 'svc'], badges: { kms: ['keys gone', 'ok'] }, tone: 'ok' },
          { text: '<b>Always</b> keep a tombstone list and replay it in the restore procedure, whichever erasure method you use. <b>Add crypto-shredding</b> if even a short time with readable restored data is not acceptable.', status: 'choose', nodes: ['orch', 'backup'], ok: ['orch'], badges: { orch: ['replay on every restore', 'ok'] } }
        ]
      },
      {
        id: 'scale', title: 'Busy month: 50,000 requests', tone: 'warn',
        steps: [
          { text: 'After a news story, requests jump from 2,000 to <b>50,000 a month</b>. With 25 stores and manual tickets that is tens of thousands of engineer-hours. <b>Manual erasure cannot do this.</b>', status: 'problem', nodes: ['orch'], hot: ['orch'], badges: { orch: ['50k / mo', 'warn'] }, tone: 'warn' },
          { text: 'The orchestrator groups the work into batches: one warehouse <code>DELETE … WHERE subject_key IN (…)</code> per night, bulk deletes in search, and one key delete per person in the vault.', status: 'fix', flow: [['orch>wh', 'orch>search', 'orch>kms']], badges: { wh: 'batch 1/night' } },
          { text: 'One downstream system, an old customer relationship management (CRM) tool, fails for two days. Its steps go to <b>RETRY</b>, with a longer wait between attempts each time (backoff). A dashboard shows which requests may miss the deadline.', status: 'problem', nodes: ['orch', 'audit'], warn: ['orch'], badges: { audit: ['412 at risk', 'warn'] }, tone: 'warn' },
          { text: 'The system recovers. The retries succeed, and because each step is idempotent nothing is deleted twice or skipped. Every request closes inside the month. People spent time only on the failed steps.', status: 'correct', flow: ['orch>audit'], ok: ['audit', 'orch'], badges: { audit: ['100% on time', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose manual tickets</b> only for a very small product with a handful of requests. <b>Choose an orchestrator</b> as soon as requests or stores grow: its human cost stays almost flat, and it gives you the audit trail a regulator asks for.', status: 'choose', nodes: ['orch'], ok: ['orch'], badges: { orch: ['scales, audited', 'ok'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Start with one question: <b>do you know every place this person\'s data lives?</b> If not, build the data inventory first. Every other choice depends on it. Then decide the four things below.', status: 'choose', nodes: ['orch'], badges: { orch: ['inventory first', 'info'] } },
          { text: '<b>How to erase.</b> Manual tickets: only for a tiny product. <b>Orchestrated deletes</b>: the default for live stores. <b>Add crypto-shredding</b> when backups are long or unchangeable, or copies are many. It costs a decrypt per read.', status: 'correct', flow: [['orch>svc', 'orch>search', 'orch>cache', 'orch>wh'], 'orch>kms', 'kms>backup'], ok: ['orch', 'kms', 'backup'], badges: { backup: ['unreadable', 'ok'] }, tone: 'ok' },
          { text: '<b>What analytics may hold.</b> Choose <b>pseudonymised</b> data (a code instead of a name) for product analytics and machine learning: it is still personal data and must still be erased. Choose <b>aggregates only</b> (counts, no rows per person) for anything shared outside the team. Raw personal data in the warehouse is the wrong choice.', status: 'correct', nodes: ['wh'], ok: ['wh'], badges: { wh: ['pseudonymised', 'ok'] }, tone: 'ok' },
          { text: '<b>Where data lives.</b> One region is simpler and cheaper, and it depends on legal agreements for sending data abroad. Choose <b>regional cells</b> when a law, a large customer or the legal risk requires data to stay in its country. The cost is running the system several times.', status: 'tradeoff', flow: ['user>gw', 'gw>svc'], badges: { gw: ['home region', 'info'] } },
          { text: '<b>Logs:</b> always mask at source. A log cannot be edited later, only left to expire.', status: 'correct', nodes: ['logs'], ok: ['logs'], badges: { logs: ['masked at source', 'ok'] }, tone: 'ok' },
          { text: '<b>Never:</b> delete only the main row; call hashed emails "anonymous"; keep the keys in the same backups as the data; or restore a backup without replaying the tombstones.', status: 'wrong', nodes: ['svc', 'backup', 'kms'], err: ['backup'], badges: { backup: ['restore without replay', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are designing privacy for a consumer product with about 25 stores that hold personal data, users in the EU and India, and a few thousand "delete me" or "show me my data" requests a month. Pick one option in each row, then read the diagram, the meters and the verdict. A green bar is good and a red bar is bad. The meters are an <em>illustrative</em> model, not measurements.',
      meterHelp: {
        'Compliance risk': 'How likely the design is to break a privacy law or fail an audit. "Low" is good. A longer, greener bar means lower risk.',
        'Erasure completeness': 'How long a person\'s data stays readable after they ask to be deleted, in live systems and in backups. Shorter is better.',
        'Engineering effort': 'How much building and running work the design needs. A greener bar means less ongoing effort.',
        'Analytics value': 'How much the analysts can still learn from the data. Higher is better, and it usually costs privacy.',
        'Latency & cost': 'Extra delay per request and extra money to run. A greener bar means faster and cheaper.',
        'Breach blast radius': 'How much readable personal data an attacker gets if one part is broken into. "Small" is good.'
      },
      controls: [
        { id: 'erase', label: 'How "delete me" is carried out', hint: 'What happens when a person asks to be erased.', type: 'seg', value: 'orch', options: [
          { v: 'manual', l: 'Manual tickets', hint: 'A person deletes by hand in each store. Nothing to build. Slow, easy to miss a copy, and no proof.' }, { v: 'orch', l: 'Orchestrated deletes', hint: 'A service sends a delete to every store and records each result. Fast and provable. Backups still hold the data until they expire.' }, { v: 'shred', l: 'Crypto-shredding + deletes', hint: 'Each person\'s data is encrypted with their own key; erasing destroys the key. Backups become unreadable at once. Costs a decrypt on every read.' }] },
        { id: 'ana', label: 'Personal data in analytics', hint: 'What the analytics warehouse is allowed to hold.', type: 'seg', value: 'pseudo', options: [
          { v: 'raw', l: 'Raw', hint: 'Names and emails as they are. Most useful to analysts. Every table becomes a leak risk and an erasure target.' }, { v: 'pseudo', l: 'Pseudonymised', hint: 'A code replaces the name and email. Per-user analysis still works. It is still personal data and must still be erased.' }, { v: 'agg', l: 'Aggregated only', hint: 'Only counts and totals, no row per person. Safest, and can be truly anonymous. You lose per-user analysis.' }] },
        { id: 'res', label: 'Where the data is stored (residency)', hint: 'Whether user data stays in the user\'s own region.', type: 'seg', value: 'single', options: [
          { v: 'single', l: 'Single region', hint: 'Everything in one region. Simple and cheap. Data of EU and Indian users leaves their region, which needs legal cover.' }, { v: 'cells', l: 'Per-region cells', hint: 'A full copy of the system per region; each user\'s data stays at home. Meets residency rules and limits a breach to one region. Costs several systems to run.' }] },
        { id: 'log', label: 'What gets written to logs', hint: 'Whether personal values reach the log files.', type: 'seg', value: 'masked', options: [
          { v: 'raw', l: 'Raw PII in logs', hint: 'Log everything as it is. Easy debugging. Personal data spreads to every log tool and cannot be edited out.' }, { v: 'masked', l: 'Masked at source', hint: 'Personal values are hidden before the line is written. Nothing to erase later. Debugging needs ids instead of emails.' }] }
      ],
      evaluate(s) {
        const c = (x) => Math.max(0.03, Math.min(0.97, x));
        const E = s.erase, A = s.ana, R = s.res, L = s.log;
        let risk = { manual: 0.2, orch: 0.6, shred: 0.75 }[E] + { raw: -0.2, pseudo: 0.05, agg: 0.15 }[A] + (R === 'cells' ? 0.12 : -0.05) + (L === 'masked' ? 0.12 : -0.2);
        let effort = { manual: 0.15, orch: 0.6, shred: 0.5 }[E] + (R === 'cells' ? -0.2 : 0.1) + (A === 'pseudo' ? -0.05 : 0) + (L === 'masked' ? -0.03 : 0.05);
        const value = { raw: [0.95, 'full detail, joins on email'], pseudo: [0.8, 'per-user funnels, no names'], agg: [0.45, 'counts only, no cohorts'] }[A];
        let cost = 0.75 + (E === 'shred' ? -0.15 : 0) + (R === 'cells' ? -0.25 : 0) + (A === 'pseudo' ? -0.03 : 0);
        let blast = 0.3 + (E === 'shred' ? 0.25 : 0) + (R === 'cells' ? 0.2 : 0) + { raw: -0.15, pseudo: 0.1, agg: 0.2 }[A] + (L === 'masked' ? 0.15 : -0.15);
        const days = { manual: ['2–6 weeks, backups 35 d', 0.15], orch: ['~1–2 d live, backups 35 d', 0.6], shred: ['minutes, incl. backups', 0.95] }[E];
        const metrics = [
          { k: 'Compliance risk', v: risk >= 0.85 ? 'low' : risk >= 0.55 ? 'medium' : 'high', s: c(risk) },
          { k: 'Erasure completeness', v: days[0], s: days[1] },
          { k: 'Engineering effort', v: E === 'manual' ? 'grows with every request' : effort >= 0.55 ? 'moderate, one-off build' : 'high: platform work', s: c(effort) },
          { k: 'Analytics value', v: value[1], s: value[0] },
          { k: 'Latency & cost', v: (E === 'shred' ? '+decrypt per read · ' : '') + (R === 'cells' ? 'N regions to run' : 'one region'), s: c(cost) },
          { k: 'Breach blast radius', v: blast >= 0.75 ? 'small: one region, little plaintext' : blast >= 0.45 ? 'medium' : 'large: plaintext everywhere', s: c(blast) }
        ];
        const notes = [];
        if (E === 'manual') notes.push('Manual erasure work grows with requests × stores, and depends on someone remembering every copy. It fails exactly when the number of requests jumps.');
        if (E === 'orch') notes.push('Orchestrated deletes cover live stores, but <b>backups keep the data until they expire</b>. Write that down, never use backups for normal work, and re-apply the tombstones (the list of erasures) after every restore.');
        if (E === 'shred') notes.push('Crypto-shredding reaches backups and replicas at once, but costs a key lookup and a decrypt on every read. Search and caches hold unencrypted copies and still need explicit deletes.');
        if (A === 'raw') notes.push('Raw personal data in the warehouse makes every analyst a possible leak and every table something to erase.');
        if (A === 'pseudo') notes.push('Pseudonymised data is <b>still personal data</b> (GDPR Recital 26). It lowers risk and must still be erased, but by the code, not by email.');
        if (A === 'agg') notes.push('Totals can be anonymous if small groups are hidden (for example, show a count only when it covers at least 10 people, written k ≥ 10). You lose per-user funnels and machine-learning features.');
        if (R === 'single') notes.push('One region is simple. But serving EU or Indian users from elsewhere depends on legal tools for sending data abroad: an adequacy decision (the EU declares a country safe) or standard contractual clauses (SCCs). Courts have struck such tools down before.');
        if (R === 'cells') notes.push('Per-region cells keep data and access local and limit a breach to one region. The cost is running the system once per region, and features that span regions get harder.');
        if (L === 'raw') notes.push('Raw personal data in logs spreads to every log vendor, and cannot be edited out of storage that only allows appending.');
        let verdict;
        if (E === 'manual' && L === 'raw') verdict = '❌ <b>Bad for any product with real users.</b> Erasure by hand and personal data in logs: you cannot prove a deletion, and every log file is a breach waiting to happen. <b>To fix it:</b> mask logs at source first, then move to orchestrated deletes.';
        else if (E === 'manual') verdict = '⚠ <b>Acceptable only for a startup with a few requests a month.</b> It will not survive growth or an audit. <b>To fix it:</b> switch to orchestrated deletes.';
        else if (L === 'raw' || A === 'raw') verdict = '⚠ <b>The erasure workflow is good, the copies are not.</b> Raw personal data in ' + (L === 'raw' && A === 'raw' ? 'logs and analytics' : L === 'raw' ? 'logs' : 'analytics') + ' means erasure never really finishes. <b>To fix it:</b> ' + (L === 'raw' ? 'mask logs at source' : '') + (L === 'raw' && A === 'raw' ? ' and ' : '') + (A === 'raw' ? 'pseudonymise analytics' : '') + '.';
        else if (E === 'shred' && R === 'cells' && A !== 'raw') verdict = '✅ <b>Good for a product with users in several jurisdictions and long-lived backups.</b> This is privacy by design: regional cells, minimised analytics, masked logs and keys you can destroy. The cost is real: a decrypt per read and one system per region. Say both in the interview.';
        else verdict = '👍 <b>Good baseline for most products.</b> To improve it, look at the weakest meter: ' + (E !== 'shred' ? 'choose crypto-shredding if backups must be unreadable at once' : 'choose per-region cells if data must stay in its country') + (E !== 'shred' && R !== 'cells' ? ', and per-region cells if data must stay in its country' : '') + '.';
        const hide = [];
        if (E === 'manual') hide.push('orch');
        if (E !== 'shred') hide.push('kms');
        const flow = ['user>gw'];
        if (E !== 'manual') flow.push('gw>orch', ['orch>svc', 'orch>search', 'orch>cache', 'orch>wh'], 'orch>audit');
        else flow.push('gw>svc');
        if (E === 'shred') flow.push('orch>kms', 'kms>backup');
        return {
          metrics, verdict, notes: notes.slice(0, 4), hide, flow,
          labels: {
            wh: { label: 'Warehouse', sub: { raw: 'raw PII', pseudo: 'pseudonymised', agg: 'aggregates only' }[A] },
            logs: { label: 'Logs & traces', sub: L === 'raw' ? 'raw PII' : 'masked at source' },
            gw: { label: 'Edge + consent', sub: R === 'cells' ? 'routes to home cell' : 'one region' },
            backup: { label: 'Backups', sub: E === 'shred' ? 'ciphertext only' : '35-day retention' }
          },
          badges: Object.assign({ gw: [R === 'cells' ? 'EU · IN · US' : 'us-east only', R === 'cells' ? 'ok' : 'warn'] },
            E === 'shred' ? { backup: ['unreadable', 'ok'] } : { backup: ['readable 35 d', 'warn'] }),
          err: (L === 'raw' ? ['logs'] : []).concat(A === 'raw' ? ['wh'] : []),
          warn: E === 'manual' ? ['svc', 'search', 'wh'] : [],
          ok: E === 'shred' ? ['kms', 'backup'] : []
        };
      }
    },

    widget: {
      title: 'Erasure fan-out: orchestrated deletes vs crypto-shredding',
      caption: 'Six stores hold one person\'s data. Each bar shows how long her data stays <b>readable</b> in that store after she asks to be deleted: red = still readable (bad), green = gone or unreadable (good). The dashed line is the GDPR one-month deadline. <b>Try this order:</b> press <b>Submit erasure</b> in <b>Orchestrated deletes</b> mode and watch the raw logs stay readable for 30 days and the backups for 35, which is past the deadline. Switch <b>Logs</b> to masked and run again. Then switch to <b>Crypto-shredding</b>: destroying her key turns every encrypted store green at once. Press <b>Restore backup</b> in both modes to see when she comes back readable and when she does not. The log says after each step whether the result is right or a problem, and what fixes it.'
    },

    realWorld: {
      intro: 'Laws first, then the enforcement that shaped how architects design.',
      timeline: [
        { when: '27 Apr 2016 → 25 May 2018', who: 'European Union', title: 'GDPR adopted, then applies', text: 'Regulation (EU) 2016/679 (OJ L 119, 4.5.2016). Art. 5 principles, Art. 17 erasure, Art. 25 data protection by design and by default, Art. 32 security, Art. 33 72-hour breach notice, Chapter V transfers, Art. 83 fines up to €20M or 4% of worldwide annual turnover.', src: 0 },
        { when: '3 Nov 2020', who: 'California voters', title: 'CPRA (Proposition 24) amends the CCPA', text: 'Expanded the 2018 CCPA (rights to delete, correct, opt out of sale and <b>sharing</b>, limit use of sensitive data) and created the California Privacy Protection Agency. Most provisions became operative on 1 January 2023.', src: 5 },
        { when: '16 Jul 2020', who: 'CJEU', title: 'Schrems II (C-311/18)', text: 'The Court invalidated the EU-US Privacy Shield because of US surveillance access (FISA 702) and the lack of effective redress. SCCs stayed valid only if the exporter checks that protection is essentially equivalent, adding supplementary measures where needed.', src: 2 },
        { when: '7 Dec 2020', who: 'CNIL (France)', title: '€135M for cookies without consent', text: 'Google (€100M) and Amazon (€35M) were fined because advertising cookies were set on their French sites <b>before</b> visitors consented. A lesson for consent management: check the default state, not the banner.', src: 9 },
        { when: '31 Mar 2022', who: 'PCI SSC', title: 'PCI DSS v4.0 published', text: 'v3.2.1 retired on 31 March 2024; future-dated requirements became effective 31 March 2025. Tokenisation reduces the systems in scope, but the vault and every system that can detokenise stay in scope.', src: 6 },
        { when: '22 May 2023', who: 'Irish DPC · EDPB', title: 'Meta fined €1.2 billion', text: 'Following an EDPB binding decision of 13 April 2023, Meta Platforms Ireland was fined €1.2B for transferring Facebook users\' data to the US under SCCs after Schrems II, and ordered to suspend future transfers. The largest GDPR fine to date at the time.', src: 1 },
        { when: '10 Jul 2023', who: 'European Commission', title: 'EU-US Data Privacy Framework', text: 'A new adequacy decision for US organisations that self-certify with the Department of Commerce, backed by new US redress mechanisms. It replaced Privacy Shield; SCCs remain the fallback for non-certified recipients.', src: 3 },
        { when: 'Aug 2023 → 13 Nov 2025', who: 'Government of India', title: 'DPDP Act 2023 and DPDP Rules 2025', text: 'The Act defines Data Fiduciaries, Data Principals, consent managers and a right to erasure; penalties reach ₹250 crore for failing to take reasonable security safeguards. The Rules were notified in November 2025 with a <b>phased</b> commencement: Board provisions at once, most fiduciary duties later.', src: 4 },
        { when: 'Sep 2025', who: 'NIST', title: 'SP 800-88 Rev. 2: cryptographic erase', text: 'The media sanitisation guideline keeps a dedicated section on <b>cryptographic erase</b> (key types, key sanitisation, traceability): the same principle crypto-shredding applies per subject.', src: 7 },
        { when: 'Feb 2026', who: 'EDPB', title: 'Coordinated enforcement on the right to erasure', text: '32 authorities and 764 controllers took part in the 2025 action. Recurring problems included erasure procedures, retention, anonymisation and <b>backups</b>.', src: 8 }
      ],
      lessons: [
        'Erasure is a <b>fan-out</b> over every copy; you need the inventory before the workflow.',
        'Backups and logs cannot be edited: <b>expire, mask or shred</b> instead.',
        'Transfers are fragile: two EU-US frameworks were struck down in five years. <b>Residency by design</b> is insurance.',
        'Consent is checked by regulators in the <b>default state</b> of your product.',
        'Tokenise and pseudonymise to shrink scope, but remember what remains in scope.'
      ],
      sources: [
        { title: 'Regulation (EU) 2016/679 (GDPR), Official Journal text', url: 'https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng', pub: 'EUR-Lex' },
        { title: '1.2 billion euro fine for Facebook as a result of EDPB binding decision', url: 'https://www.edpb.europa.eu/node/6052_en', pub: 'EDPB, 22 May 2023' },
        { title: 'Schrems II: CJEU invalidates Privacy Shield, SCCs remain valid', url: 'https://www.hunton.com/privacy-and-cybersecurity-law-blog/2020/07/16/breaking-unexpected-outcome-of-schrems-ii-case-cjeu-invalidates-eu-u-s-privacy-shield-framework-but-standard-contractual-clauses-remain-valid/', pub: 'Hunton Andrews Kurth, 16 Jul 2020' },
        { title: 'European Commission adopts adequacy decision for EU-US Data Privacy Framework', url: 'https://www.mayerbrown.com/en/insights/publications/2023/07/eu-commission-adopts-adequacy-decision-for-euus-data-privacy-framework', pub: 'Mayer Brown, Jul 2023' },
        { title: 'MeitY notified Digital Personal Data Protection Rules 2025', url: 'https://www.scconline.com/blog/post/2025/11/14/meity-notified-digital-personal-data-protection-rules-2025/', pub: 'SCC Online, 14 Nov 2025' },
        { title: 'California\'s Prop 24, the CPRA, passed. What\'s next?', url: 'https://fpf.org/blog/californias-prop-24-the-california-privacy-rights-act-passed-whats-next/', pub: 'Future of Privacy Forum, Nov 2020' },
        { title: 'PCI SSC publishes PCI Data Security Standard v4.0', url: 'https://www.pcisecuritystandards.org/about_us/press_releases/securing-the-future-of-payments-pci-ssc-publishes-pci-data-security-standard-v4-0/', pub: 'PCI Security Standards Council, 31 Mar 2022' },
        { title: 'SP 800-88 Rev. 2, Guidelines for Media Sanitization', url: 'https://csrc.nist.gov/pubs/sp/800/88/r2/final', pub: 'NIST, Sep 2025' },
        { title: 'CEF 2025 report: implementation of the right to erasure', url: 'https://www.edpb.europa.eu/system/files/2026-02/edpb_cef-report_2025_right-to-erasure_en.pdf', pub: 'EDPB, Feb 2026' },
        { title: 'CNIL fines Google and Amazon for unlawful use of cookies', url: 'https://privacyinternational.org/news-analysis/4347/cnil-fines-google-and-amazon-unlawful-use-cookies', pub: 'Privacy International, Dec 2020' },
        { title: 'Is the use of encryption mandatory in the Security Rule?', url: 'https://hhs.gov/hipaa/for-professionals/faq/2001/is-the-use-of-encryption-mandatory-in-the-security-rule', pub: 'US HHS (HIPAA FAQ)' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['How to erase', '<b>Orchestrated deletes</b>: reads stay simple, with no decryption on every request', '<b>Crypto-shredding</b>: reaches backups and replicas at once', 'Deletes when backups are short and stores are few. Shredding when copies are many, or backups are long or cannot be changed (write once, read many (WORM) storage)'],
        ['Protecting analytics', '<b>Pseudonymise</b>: per-user analysis still works; the data is still personal data', '<b>Aggregate / anonymise</b>: outside the law if truly anonymous', 'Pseudonymise for product analytics and machine learning. Aggregate for anything shared outside the team or region'],
        ['Hiding values', '<b>Masking</b>: static (changed for good in test data) or dynamic (hidden at query time)', '<b>Tokenisation</b>, or format-preserving encryption (FPE), which keeps the shape of the value: an authorised service can get the real value back', 'Mask when nobody downstream needs the value. Tokenise when one system must recover it (card number, a national ID such as India\'s Aadhaar or a US Social Security number)'],
        ['Residency', '<b>Single region</b>, plus legal tools for sending data abroad', '<b>Per-region cells</b>', 'Single region early on, relying on an adequacy decision or standard contractual clauses (SCCs). Cells once a law that forces local storage (localisation), big customers or the legal risk demand it'],
        ['Encryption', '<b>On disk and on the network</b> (storage encryption and TLS)', '<b>Per field, or while in use</b>: keys held by the application, or a trusted execution environment (TEE), which is protected hardware', 'Storage encryption is the minimum everywhere. Per-field encryption for Restricted data. A TEE ("confidential computing") when even the cloud operator must not see the plaintext']
      ]
    },
    failures: [
      { f: 'Erasure misses copies made from the original', detect: 'A regular test (a canary): create a fake person, erase them, then scan every store in the inventory for their markers', fix: 'An orchestrator driven by the inventory. A new store cannot ship until it registers an erasure handler (checked in CI).' },
      { f: 'A backup restore brings erased people back', detect: 'A job after each restore counts rows whose subject is in the tombstone list', fix: 'The restore procedure replays tombstones before traffic and change data capture restart. Crypto-shred keys, so restored rows stay unreadable.' },
      { f: 'Keys restored together with the data', detect: 'The key table is found in the same backup set as the data it protects', fix: 'Keep data encryption keys (DEKs) in a KMS or a separate key store with short backup retention. A destroyed key must not be recoverable.' },
      { f: 'Personal data leaks into logs and traces', detect: 'Pattern and machine-learning scanners on log samples; alerts on emails, phone numbers and card numbers (found with the Luhn checksum that card numbers follow)', fix: 'Mask at source (a logging converter, structured fields), never log request bodies, keep logs for a short time.' },
      { f: '"Anonymised" data can be linked back to people', detect: 'Uniqueness tests: how many rows are unique on (postcode, birth date, gender)?', fix: 'Treat it as pseudonymised. Make values coarser, hide small groups, or use aggregation or differential privacy (adding calibrated random noise).' },
      { f: 'Unlawful transfer abroad by default', detect: 'The data-flow map shows EU or Indian data in a foreign region, vendor or support tool', fix: 'Fix the region in infrastructure as code (IaC), keep a register of transfers with their legal basis, use regional cells for restricted data.' },
      { f: 'Breach notice misses 72 hours', detect: 'In incident drills, measure the time from detection to the decision of the data protection officer (DPO)', fix: 'Privacy steps in the incident procedure, notices drafted in advance, and the data inventory to answer "whose data, how much" quickly.' }
    ],

    interview: [
      { q: 'What does GDPR actually require of a system architect?', a: '<p>The EU General Data Protection Regulation (GDPR) sets out the <b>principles of Article 5 (Art. 5)</b>: lawfulness, fairness and transparency; purpose limitation; data minimisation; accuracy; storage limitation; integrity and confidentiality; and <b>accountability</b> (you must be able to prove compliance).</p><p>Then concrete duties: a <b>lawful basis</b> per processing (Art. 6: consent, contract, legal obligation, vital interests, public task, legitimate interests); rights (access, rectification, <b>erasure</b> Art. 17, portability, objection); <b>Art. 25</b> data protection by design and by default; <b>Art. 32</b> security appropriate to risk (it names pseudonymisation and encryption); <b>Art. 33</b> breach notice to the authority within 72 h where feasible; and the Chapter V rules for sending data outside the EU.</p>', lvl: 'core' },
      { q: 'Design the right to be forgotten for a system with 30 microservices, search, a cache, a warehouse, logs and backups.', a: '<ol><li><b>Inventory</b>: every store that holds personal data, keyed by a stable id for the person (the subject).</li><li><b>Orchestrator</b>: one request becomes one step per store. Each step is idempotent (safe to repeat) on <code>(request, store)</code>, failed steps are retried with growing waits (backoff), and the one-month deadline is tracked.</li><li>Services subscribe to <code>erasure.requested</code> and reply with counts. Search deletes by id, caches evict, and the warehouse runs a batch delete by the pseudonymous key.</li><li><b>Logs</b>: masked at source, so there is nothing to delete. Short retention.</li><li><b>Backups</b>: destroy each person\'s key (crypto-shredding), or let backups expire and replay a <b>tombstone list</b> (the record of erasures) on every restore.</li><li><b>Audit</b>: evidence for each step, without storing the erased data.</li></ol><p>The platform that runs this at scale (data catalog, lineage, the erasure fan-out and its failure modes) is designed step by step in <a href="../../system-design/systems/privacy-data-platform.html">Privacy-Aware Data Platform</a>.</p>', fu: 'How do you know a new service did not add a copy?', lvl: 'core' },
      { q: 'What is crypto-shredding, and what are its limits?', a: '<p>Encrypt the personal fields of each person with a <b>data key for that person only</b>. This is envelope encryption: the data key is itself encrypted (wrapped) by a master key in a key management service (KMS). To erase, destroy the data key. Every encrypted copy (ciphertext), including replicas and backups, becomes unreadable.</p><p>The limits: <b>unencrypted copies</b> (search indexes, caches, exports, logs) are not covered. You cannot index or run range queries on ciphertext. Each read needs a key lookup and a decrypt. If the key store is backed up for 35 days, you have only moved the problem. And it relies on the cipher staying strong. It is an argument that regulators may accept as "put beyond use", not a safe harbour named in the law.</p>', lvl: 'deep' },
      { q: 'Pseudonymisation vs anonymisation: what is the difference, legally and technically?', a: '<p>Both terms come from the EU General Data Protection Regulation (GDPR). <b>Pseudonymisation</b> (Article 4(5)): data can no longer be attributed to a person <b>without additional information</b> kept separately (e.g. a hashed or tokenised id with a lookup table). <b>Recital 26</b>: it is still personal data, so all duties apply, though it counts as a security measure.</p><p><b>Anonymisation</b>: the person is no longer identifiable taking account of all means <b>reasonably likely to be used</b>; then GDPR does not apply. A hashed email is pseudonymous (anyone with the email can recompute it). Real anonymisation needs aggregation, generalisation, noise or differential privacy, and a re-identification risk test.</p>', fu: 'Is a salted hash of an email anonymous?', lvl: 'core' },
      { q: 'Masking, tokenisation and format-preserving encryption: when do you use each?', a: '<ul><li><b>Static masking</b>: irreversible substitution when copying production data to test or analytics.</li><li><b>Dynamic masking</b>: the store shows <code>****1234</code> to roles that do not need the full value; the data underneath is unchanged.</li><li><b>Tokenisation</b>: replace the value with a random token. Only the vault can map it back. Ideal for card numbers: systems that hold only tokens can leave the scope of the Payment Card Industry (PCI) Data Security Standard (DSS). The vault and the systems that can turn tokens back into numbers stay in scope.</li><li><b>Format-preserving encryption</b> (FF1, a method approved by the US National Institute of Standards and Technology (NIST)): the ciphertext keeps the format (16 digits stay 16 digits), so old database schemas and validations still work. It can be reversed with the key.</li></ul>', lvl: 'core' },
      { q: 'How do you handle backups for erasure requests?', a: '<p>You usually <b>cannot</b> edit an immutable backup. Options:</p><ol><li><b>Short retention</b> and document it: data is "put beyond use" (not used for any purpose) and expires on schedule.</li><li><b>Tombstone replay</b>: every restore re-applies erasures before the system reopens.</li><li><b>Crypto-shredding</b>: destroy the key of that person, so the encrypted copies in backups are useless at once.</li></ol><p>Tell the user in the response how and when the backup copies disappear. The 2025 coordinated enforcement action of the European Data Protection Board (EDPB) listed backups among the recurring weak spots.</p>', lvl: 'deep' },
      { q: 'What did Schrems II change, and how does it affect architecture?', a: '<p>On 16 July 2020 the Court of Justice of the European Union (CJEU), in case C-311/18, invalidated the <b>Privacy Shield</b>. It said standard contractual clauses (SCCs) are valid only if the exporter verifies the destination gives essentially equivalent protection, adding <b>supplementary measures</b> (e.g. encryption where the importer has no key) if not.</p><p>In July 2023 the Commission adopted the <b>EU-US Data Privacy Framework</b> for certified US recipients. For the architecture: know your transfers, prefer <b>regional storage and access</b>, encrypt with keys held in the EU, and design so that a future court ruling does not stop the business. The €1.2B fine for Meta (2023) was for continuing transfers under SCCs.</p>', lvl: 'deep' },
      { q: 'Data residency vs data localisation vs transfer rules: how would you design for EU, India and the US?', a: '<p><b>Residency</b> = where data is stored; <b>localisation</b> = a legal mandate to keep it (or a copy) in-country; <b>transfer rules</b> = conditions for sending it abroad. The EU General Data Protection Regulation (GDPR) restricts transfers rather than requiring localisation. Section 16 of the Digital Personal Data Protection (DPDP) Act of India allows transfers, except to countries the government restricts by notification. Sector rules can still require local storage, for example the payment data storage rule of the Reserve Bank of India (RBI).</p><p>Design: <b>per-region cells</b>, chosen by a home region stored on the account. Storage and key management service (KMS) keys pinned to the region in infrastructure as code (IaC). Global services that see only pseudonymous ids or aggregates. Support access controlled by region.</p>', lvl: 'deep' },
      { q: 'A breach is discovered on Friday night. What has to happen in the next 72 hours?', a: '<ol><li>Contain, preserve evidence, start the incident.</li><li>Use the <b>data inventory</b> to answer: which data, whose, how many, was it encrypted (and were keys exposed)?</li><li>The data protection officer (DPO) assesses the risk. The EU General Data Protection Regulation (GDPR), Article 33 (Art. 33): notify the lead authority <b>without undue delay and, where feasible, within 72 h of becoming aware</b>; late notices must explain the delay; information can be given in phases.</li><li>Art. 34: tell affected people without undue delay if <b>high risk</b> (not needed if data was encrypted and unintelligible).</li><li>Check the other rule sets: the rules under the Digital Personal Data Protection (DPDP) Act of India (report to the Data Protection Board), the US Health Insurance Portability and Accountability Act (HIPAA: tell individuals within 60 days of discovery), US state laws, contracts.</li></ol>', lvl: 'core' },
      { q: 'How do PCI DSS v4.0 and tokenisation shape a payments architecture?', a: '<p>The Payment Card Industry (PCI) Data Security Standard (DSS) applies to every system that stores, processes or sends cardholder data, or can affect its security. Put a <b>tokenisation vault</b> (or the hosted card fields of a payment service provider (PSP)) at the edge so the card number never reaches your services; they store only tokens and fall out of the cardholder data environment.</p><p>The vault, the detokenising services and their network segment remain in scope. Combine with network segmentation, Requirement 3 (protect stored account data) for anything left, and never store the card verification value (CVV), the three or four digit security code, after authorisation.</p>', lvl: 'deep' },
      { q: 'Your product team wants to keep raw user events forever "for ML". How do you push back?', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: a 4 TB table of raw events with emails and IP addresses, no retention limit, and 40 people with access. <b>Task</b>: keep machine learning (ML) useful while meeting the duties to limit storage and to erase. <b>Action</b>: showed that 90% of the model features used only the last 13 months. Proposed pseudonymous user keys, with the mapping held by the privacy service; IP addresses shortened when the events arrive; 13 months of raw retention and aggregated history beyond that. Ran a back-test of the model on the reduced data. <b>Result</b>: model quality within noise, erasure in the warehouse became one key delete per user, the access list dropped to 6, and the data protection officer (DPO) signed off the architecture decision record (ADR) on retention.</p>', lvl: 'core' },
      { q: 'How do you decide, and what do you say in the interview?', a: '<p>Start from the <b>data inventory and classification</b>: you cannot protect or erase what you have not mapped. Then: minimise at collection; mask logs at source; pseudonymise analytics; tokenise card and ID numbers; pick <b>orchestrated deletes</b> for live stores and <b>crypto-shredding</b> when copies and backups are many; choose <b>regional cells</b> when a law requires local storage (localisation) or the risk of sending data abroad is real.</p><p>Say it in one breath: <i>"Privacy by design: inventory, minimise, encrypt per subject, erase by orchestration with audit, shred for backups, and keep data in its home region. Pseudonymised is still personal data."</i></p>', lvl: 'core' }
    ],

    code: [
      {
        title: 'Postgres: per-subject keys with pgcrypto, and a crypto-shred', lang: 'sql',
        code: `CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Keys live in their own schema with a short, separate backup policy.
CREATE TABLE keys.subject_key (
  subject_id  uuid PRIMARY KEY,
  dek         bytea NOT NULL,        -- in production: wrapped by a KMS key, unwrapped in the app
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE customer (
  id          uuid PRIMARY KEY,
  country     text NOT NULL,         -- not PII on its own: stays in clear
  email_enc   bytea NOT NULL,        -- PII: encrypted with the subject's key
  phone_enc   bytea
);

-- Write: generate a 256-bit key for a new subject, encrypt with it.
INSERT INTO keys.subject_key (subject_id, dek)
VALUES ($1, gen_random_bytes(32));

INSERT INTO customer (id, country, email_enc)
SELECT $1, 'DE', pgp_sym_encrypt($2, encode(k.dek, 'hex'), 'cipher-algo=aes256')
FROM keys.subject_key k WHERE k.subject_id = $1;

-- Read: decrypt only while the key exists.
SELECT c.id, pgp_sym_decrypt(c.email_enc, encode(k.dek, 'hex')) AS email
FROM customer c JOIN keys.subject_key k ON k.subject_id = c.id
WHERE c.id = $1;

-- Crypto-shred: destroy the key. Every copy of email_enc, in replicas
-- and backups, is now unreadable. Then remove the orphaned row too.
BEGIN;
DELETE FROM keys.subject_key WHERE subject_id = $1;
DELETE FROM customer WHERE id = $1;
INSERT INTO erasure_tombstone (subject_ref, erased_at, request_id)
VALUES (encode(hmac($1::text, current_setting('app.tombstone_salt'), 'sha256'), 'hex'), now(), $2);
COMMIT;`,
        note: 'For production keep the DEK wrapped by a KMS key and decrypt in the application, so keys never sit in Postgres memory, statement logs or <code>pg_stat_statements</code>. The pattern only works if the key table is <b>not</b> retained in the same long-lived backups as the data.'
      },
      {
        title: 'Spring Boot 3: Logback converter that masks PII at source', lang: 'java',
        code: `// src/main/java/com/acme/logging/PiiMaskingConverter.java
package com.acme.logging;

import ch.qos.logback.classic.pattern.ClassicConverter;
import ch.qos.logback.classic.spi.ILoggingEvent;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class PiiMaskingConverter extends ClassicConverter {
  private static final Pattern EMAIL = Pattern.compile("([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*(@[A-Za-z0-9.-]+\\\\.[A-Za-z]{2,})");
  private static final Pattern CARD  = Pattern.compile("\\\\b(?:\\\\d[ -]?){12,15}(\\\\d{4})\\\\b");
  private static final Pattern PHONE = Pattern.compile("\\\\+?\\\\d[\\\\d -]{7,}(\\\\d{2})\\\\b");

  @Override
  public String convert(ILoggingEvent event) {
    String msg = event.getFormattedMessage();
    if (msg == null || msg.isEmpty()) return msg;
    msg = EMAIL.matcher(msg).replaceAll("$1***$2");               // j***@example.com
    msg = CARD.matcher(msg).replaceAll("****-****-****-$1");      // keep last 4 only
    Matcher m = PHONE.matcher(msg);
    return m.replaceAll(r -> "***" + r.group(1));
  }
}

/* src/main/resources/logback-spring.xml
<configuration>
  <conversionRule conversionWord="maskedMsg"
                  converterClass="com.acme.logging.PiiMaskingConverter"/>
  <appender name="CONSOLE" class="ch.qos.logback.core.ConsoleAppender">
    <encoder>
      <pattern>%d{ISO8601} %-5level [%X{traceId}] %logger{36} - %maskedMsg%n</pattern>
    </encoder>
  </appender>
  <root level="INFO"><appender-ref ref="CONSOLE"/></root>
</configuration> */`,
        note: 'Regex masking is a safety net, not the design: prefer structured logging where PII fields are never logged (or are logged as a token), and never log request bodies. Exception messages and stack traces also pass through <code>%ex</code>, which this converter does not touch.'
      },
      {
        title: 'Python 3.11: idempotent erasure orchestrator with audit', lang: 'python',
        code: `import asyncio, datetime as dt
from dataclasses import dataclass
from typing import Awaitable, Callable, Protocol

class StepStore(Protocol):      # backed by the erasure_step table
    async def status(self, req: str, store: str) -> str | None: ...
    async def record(self, req: str, store: str, status: str, rows: int, attempts: int) -> None: ...

Handler = Callable[[str], Awaitable[int]]   # subject_ref -> rows affected (0 = nothing found)

@dataclass(frozen=True)
class Request:
    id: str
    subject_ref: str            # pseudonymous id, never the email
    received_at: dt.datetime

    @property
    def due_at(self) -> dt.datetime:          # GDPR Art. 12(3): one month (simplified)
        return self.received_at + dt.timedelta(days=30)

async def run_step(steps: StepStore, req: Request, store: str, handler: Handler,
                   max_attempts: int = 5) -> str:
    if await steps.status(req.id, store) in ("DONE", "NOT_FOUND"):
        return "SKIPPED"                       # idempotent: safe to re-run the whole request
    for attempt in range(1, max_attempts + 1):
        try:
            rows = await handler(req.subject_ref)   # each handler must itself be idempotent
            status = "DONE" if rows else "NOT_FOUND"
            await steps.record(req.id, store, status, rows, attempt)
            return status
        except Exception:
            await steps.record(req.id, store, "RETRY", 0, attempt)
            await asyncio.sleep(min(2 ** attempt, 60))
    return "FAILED"                             # surfaces on the at-risk dashboard

async def erase(steps: StepStore, req: Request, handlers: dict[str, Handler]) -> dict[str, str]:
    # handlers come from the data inventory: one per store that holds personal data,
    # e.g. {"kms": shred_key, "orders_db": ..., "search": ..., "cache": ..., "warehouse": ...}
    async with asyncio.TaskGroup() as tg:
        tasks = {s: tg.create_task(run_step(steps, req, s, h)) for s, h in handlers.items()}
    result = {s: t.result() for s, t in tasks.items()}
    if any(v == "FAILED" for v in result.values()) and dt.datetime.now(dt.UTC) > req.due_at:
        raise RuntimeError(f"erasure {req.id} missed its deadline")
    return result`,
        note: 'Run the key shred first if you use crypto-shredding, so a partial failure still leaves the data unreadable. In production run this on a durable workflow engine (Temporal, Step Functions) so steps survive restarts.'
      }
    ],

    related: ['secrets-kms', 'multi-tenancy', 'threat-modeling', 'data-architecture', 'zero-trust', 'sd:payment-gateway']
  });

  SD.data.knobs.diagram = SD.data.architecture;
})();
