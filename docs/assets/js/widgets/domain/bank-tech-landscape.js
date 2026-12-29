/* Technology radar: 6 areas x 4 rings, filters, a problem chooser and one detail card per item. Status as of December 2026. */
IA.widget('bank-tech-landscape', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-btl-style')) document.head.append(el('style', { id: 'w-btl-style', html: `
.w-btl-f { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-bottom: 10px; }
.w-btl-f label { font-size: 12px; color: var(--text-3); display: block; min-width: 0; } .w-btl-f label:first-child { grid-column: 1 / -1; }
.w-btl-f select { width: 100%; margin-top: 3px; padding: 7px 8px; border: 1px solid var(--border); border-radius: 9px; background: var(--surface-2); color: var(--text); font-size: 13.5px; }
.w-btl-g { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px; } @media (max-width: 860px) { .w-btl-g { grid-template-columns: minmax(0, 1fr); } }
.w-btl-g svg { max-width: 440px; margin: 0 auto; } .w-btl-g svg text { font-size: 10.5px; fill: var(--text-3); } .w-btl-g svg .ar { font-size: 12px; font-weight: 700; fill: var(--text-2); }
.w-btl-g svg .it { cursor: pointer; } .w-btl-g svg .it text { fill: var(--text); font-weight: 700; font-size: 11px; } .w-btl-g svg .it.off { opacity: .16; }
.w-btl-g svg .it:focus-visible circle { stroke: var(--text); stroke-width: 3; }
.w-btl-l { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 10px; } .w-btl-l button { border: 1px solid var(--border); background: var(--surface-2); color: var(--text-2); border-radius: 8px; padding: 5px 8px; font-size: 12px; cursor: pointer; text-align: left; } .w-btl-l button.on { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); font-weight: 600; }
.w-btl-c { border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; background: var(--surface); font-size: 13.5px; color: var(--text-2); } .w-btl-c + .w-btl-c { margin-top: 8px; }
.w-btl-c h5 { margin: 0 0 6px; font-size: 15px; color: var(--text); } .w-btl-c dl { margin: 8px 0 0; } .w-btl-c dt { font-size: 11.5px; font-weight: 700; color: var(--text-3); margin-top: 7px; } .w-btl-c dd { margin: 1px 0 0; }
.w-btl-c .pill { margin-right: 5px; }
` }));
  const AREA = { pay: 'Payments', open: 'Open & embedded', mon: 'Forms of money', ai: 'AI', eng: 'Platform & data', sec: 'Security' };
  const RING = ['', 'Announced', 'Pilot', 'Live in some banks', 'Live at scale'];
  const EV = { A: 'Authority or standard body', B: 'Bank or operator’s own statement', V: 'Vendor, survey or press' };
  // [area, ring, evidence, name, problem, how, status, learn, hype, link]
  const I = [
    ['pay', 4, 'A', 'Instant payments, 24x7', 'Money arrives days later, and never on a Sunday.', 'Each payment is cleared and settled alone, within seconds. The receiving bank must accept or refuse at once.', 'Euro area: receiving and sending are mandatory, 25% of transfers by number in the second half of 2025. FedNow: 5.0 million payments in Q2 2026. UPI: 24.72 billion in November 2026.', 'Idempotency, time budgets, stand-in processing, liquidity at night.', 'That speed alone creates revenue. It is becoming basic equipment.', 'bank-payments'],
    ['pay', 4, 'A', 'ISO 20022 data', 'Free text stops automatic processing and causes false sanctions hits.', 'Messages have named fields for parties, addresses, purpose and references. The same model serves many rails.', 'Parallel use with MT for cross-border payment instructions ended in November 2025. The address rule planned for November 2026 was postponed by Swift in August 2026; a written rule now follows on 20 November 2027, full removal later.', 'Schemas, versioning, mapping without losing data, address quality.', 'That a new envelope gives better data. The content must be collected.', 'bank-payments'],
    ['pay', 4, 'A', 'Payee name check', 'Money goes to the wrong or a false account.', 'Before approval the payer’s bank asks the payee’s bank whether name and account match. The payer sees match, close match or no match.', 'Euro area: mandatory for euro transfers since 9 October 2025. UK: Confirmation of Payee is older.', 'Name matching, privacy, strict response times, storing the answer as evidence.', 'That it ends scams. A criminal can own an account in the right name.', 'bank-cards-open-banking'],
    ['open', 4, 'A', 'Open banking APIs', 'Customers gave apps their bank password.', 'The customer agrees at the bank, the app gets a limited token. The bank checks consent on each call.', 'Law in the EU and UK for years. The successor PSD3/PSR passed the EU Parliament on 15 December 2026 and applies much later. The US rule is blocked.', 'OAuth, FAPI, consent as an entity.', 'That sharing alone makes money. Uses with a clear benefit do.', 'bank-cards-open-banking'],
    ['open', 1, 'A', 'Open finance (FIDA)', 'Savings, investment and insurance data stay locked in.', 'The same idea as open banking for more products, with schemes that set interfaces and fees.', 'EU proposal of 2023. Council paper of 2026: still in negotiation. No final law found.', 'Product data models, permission dashboards.', 'Any fixed go-live date.', 'bank-cards-open-banking'],
    ['open', 3, 'A', 'Embedded finance / BaaS', 'Companies want accounts and cards inside their own product.', 'A licensed bank provides accounts by API, and a partner owns the customer screen. The bank remains responsible.', 'Live, with tighter supervision since the Synapse bankruptcy of April 2024 and its gap of 65 to 96 million dollars.', 'Customer-level sub-ledgers, daily proof, exit without the partner.', 'That the partner can keep the books for the bank.', 'bank-accounts-ledger'],
    ['mon', 3, 'B', 'Tokenised deposits', 'Transfers between banks and time zones wait for opening hours.', 'The bank records the deposit on a shared programmable ledger. Payment and condition can happen together.', 'Live at a few large banks: J.P. Morgan’s Kinexys states about 7 billion dollars a day. Swift opened a shared ledger in July 2026 with 17 banks preparing pilots.', 'Finality, reconciliation with the core, key custody.', 'That it replaces the core. The deposit is still a line in the bank’s books.', 'sanc-payments-crypto'],
    ['mon', 3, 'A', 'Stablecoins', 'Dollar payments at any hour, also where banks are slow or absent.', 'An issuer holds reserves and promises redemption at face value. Tokens move on public chains.', 'About 320 billion dollars at the end of May 2026, mainly for crypto trading (BIS). US rules take effect on 18 January 2027. EU: under MiCA.', 'Reserve and redemption flows, screening of wallets, accounting.', 'That transfer volume equals payments for goods.', 'sanc-payments-crypto'],
    ['mon', 2, 'A', 'Central bank money for ledgers', 'Securities on a new ledger still need safe money to settle.', 'The central bank links outside ledgers to its settlement system, or puts reserves on a shared platform. Both legs settle or none.', 'Eurosystem Pontes started on 21 September 2026 with a first group. BIS Agorá tests with real value after its report of May 2026.', 'Delivery versus payment, hash locks, settlement finality.', 'That it will be cheaper by itself. The gain needs many participants.', 'bank-trade-lifecycle'],
    ['mon', 1, 'A', 'Retail CBDC', 'Public money for digital payments, without a foreign card scheme.', 'The central bank issues, banks distribute wallets with holding limits. An offline form works from device to device.', 'Digital euro: provisional agreement on 10 December 2026, pilot planned for 2027, first issue mentioned for 2029. e-rupee: pilot, about ₹772 crore retail in March 2026.', 'Wallet limits, automatic funding, offline reconciliation.', 'That it replaces accounts or arrives next year.', 'bank-payments'],
    ['ai', 4, 'A', 'Classic machine learning', 'Rules miss new fraud and refuse good customers.', 'A model learns from past cases and gives a score. A policy turns score, amount and context into an action.', 'Long in production for fraud, credit and alerts. 86% of 196 UK firms use AI of some kind (survey, October 2026).', 'Features in time order, thresholds by cost, drift, explanation.', 'Accuracy in percent.', 'sanc-ai-model-governance'],
    ['ai', 4, 'B', 'Copilots and coding assistants', 'Staff search, summarise and write boilerplate.', 'A language model proposes text or code from context, and a person accepts, changes or rejects it.', 'Broad use. American Express: about 11,000 engineers and over 30% less coding time, by its own statement.', 'Review habits, tests first, data rules, measuring delivery and not typing.', 'Productivity numbers without a definition.', 'sanc-ai-model-governance'],
    ['ai', 3, 'A', 'AI agents on bank processes', 'Cases need five systems and forty minutes.', 'A model chooses tools step by step. Code around it limits rights, amounts and steps and asks people for approval.', 'UK survey 2026: 80% deploy agents, 2% with broad autonomy. FSB published sound practices in October 2026.', 'Tool design, approval bound to the action, replayable logs, injection tests.', '“Autonomous bank”. Decisions about money remain with people and rules.', 'sanc-ai-model-governance'],
    ['ai', 2, 'V', 'Payments by shopping agents', 'A person wants an assistant to buy for them.', 'The customer grants a limited, signed permission. The agent shows it, and network and bank check it.', 'Several competing protocols, live transactions in some markets, bank test programmes. Liability is an open question for the UK regulator.', 'Mandates, expiry, revocation, dispute evidence.', 'Market forecasts and “first ever” transactions.', 'bank-cards-open-banking'],
    ['eng', 3, 'A', 'Public cloud', 'Capacity, speed of delivery, old data centres.', 'Rented, automated infrastructure in several zones. The provider runs the platform, the bank stays responsible for the service.', 'Widely used, full ledgers less often. EU and UK authorities now oversee the largest providers directly (lists of December and November 2026).', 'Failure domains, exit plans, identity, cost per transaction.', 'That moving old code to rented servers is modernisation.', 'bank-core-modernisation'],
    ['eng', 2, 'V', 'Sovereign cloud', 'Another state could demand data or stop the service.', 'Separate operation, staff and legal entity inside one jurisdiction, with keys under the customer’s control.', 'Offers exist, one large provider opened its European cloud in January 2026. The EU proposed a law with levels on 3 June 2026. No bank statistics found.', 'Data residency against control, external key management.', 'The word itself. Ask who operates, who owns, who holds the keys.', 'bank-core-modernisation'],
    ['eng', 2, 'V', 'Confidential computing', 'Data is readable in memory while it is processed.', 'The processor runs code in an encrypted, isolated area and proves by attestation which code it is.', 'Products are available. For use in banks I found vendor material only.', 'Attestation, key release, threat models.', 'That it removes the need for access control.', ''],
    ['eng', 3, 'V', 'Platform engineering, FinOps', 'Each team builds its own pipeline, and nobody knows what a service costs.', 'An internal platform offers tested templates and policies. Costs are tagged and shown per service.', 'Common in large banks by their own accounts and surveys. No authority measures it.', 'Kubernetes basics, policy as code, unit costs.', 'A portal without a paved road behind it.', ''],
    ['eng', 3, 'V', 'Distributed SQL', 'One primary database limits writes or recovery.', 'Rows are split into groups that are replicated by consensus. SQL and transactions work across them.', 'Used in some new cores and payment systems, mostly reported by vendors.', 'Commit latency, retries, key design.', 'As a default. Postgres carries a lot of bank.', ''],
    ['eng', 4, 'A', 'Current Java and Spring', 'Unsupported versions are a security and audit risk.', 'A long-term support release every two years, upgrades in small steps with automated tests.', 'Java 25 is the LTS, Java 27 the latest, 29 planned as next LTS for September 2027. Spring Boot 4.1 since June 2026, PostgreSQL 19 since November 2026.', 'Records, sealed types, virtual threads, upgrade tools.', 'Rewriting in another language for speed you do not need.', ''],
    ['eng', 3, 'V', 'Streaming and live ledger data', 'Risk, treasury and customers see yesterday.', 'Postings are published as events. Read models and aggregates are updated within seconds.', 'Established for fraud and notifications, growing for liquidity and finance. Evidence from vendors and practitioners.', 'Outbox, CDC, ordering, late events, reconciliation.', 'Real time for reports that are read once a month.', 'bank-core-modernisation'],
    ['eng', 3, 'V', 'Lakehouse, data products, features', 'Ten copies of the customer, ten different numbers.', 'Table formats add transactions to cheap storage. Owners publish datasets with a contract. Features are shared by training and scoring.', 'In use, mostly described in vendor case studies.', 'Lineage, data contracts, point-in-time joins.', 'Buying a data mesh. It is mainly organisation.', 'bank-regulatory-reporting'],
    ['sec', 3, 'A', 'Passkeys', 'Codes and passwords are given to fake sites and callers.', 'The device keeps a private key that answers only the real site or app. The user unlocks it with finger, face or PIN.', 'Being rolled out. UAE ended text-message codes as only factor by 31 March 2026, India’s new rules apply since April 2026 (press reports).', 'WebAuthn, device change, account recovery.', 'That it stops scams in which the customer pays willingly.', 'bank-cards-open-banking'],
    ['sec', 4, 'A', 'HSM and zero trust', 'Stolen keys, and trust in everyone inside the network.', 'Keys live in hardware that only uses them. Every call is authenticated and authorised, wherever it comes from.', 'HSMs are standard for cards and payments. Zero trust is a direction, reached in parts.', 'Key ceremonies, rotation, workload identity, mutual TLS.', 'Zero trust as a product you can buy.', ''],
    ['sec', 2, 'A', 'Post-quantum migration', 'Traffic recorded today could be read later.', 'New algorithms such as ML-KEM replace RSA and elliptic curves, first together with them as a hybrid.', 'Standards since 2024. Dates: EU start by end of 2026 and high risk by 2030, UK 2028/2031/2035, G7 for finance 2030 to 2032 for critical systems, not binding.', 'Crypto inventory, agility, larger keys and signatures.', 'Quantum key devices and panic. The inventory comes first.', ''],
    ['sec', 3, 'A', 'Software supply chain', 'One poisoned library reaches every service.', 'Builds are signed, components listed in an SBOM, versions pinned and checked before release.', 'EU Cyber Resilience Act: reporting of exploited vulnerabilities since 11 September 2026, most duties from December 2027.', 'SBOM tools, signing, private registries, fast patching.', 'A list that nobody reads.', '']
  ];
  const P = [
    ['', 'Which problem do I have? (choose one)', [], ''],
    ['scam', 'Customers are tricked into sending money to criminals', [3, 11, 23], 'First: clear warnings, a delay for first payments to new payees, and a fast contact to the receiving bank.'],
    ['night', 'Payments fail while the nightly batch runs', [1, 21, 15], 'First: a stand-in ledger with limits for the batch window. Then shorten the batch.'],
    ['prod', 'A new product takes nine months', [15, 18, 20], 'First: take product rules out of the posting code. That is design work, see “Modernising the core”.'],
    ['cross', 'Cross-border payments are slow and nobody knows where they are', [2, 7, 9], 'First: use payment tracking and clean party data. Much delay is screening and missing information, not the ledger.'],
    ['case', 'Staff copy data between five systems for each enquiry', [13, 12, 2], 'First: one screen with the facts, by ordinary API calls. An agent on top is the second step.'],
    ['conc', 'We cannot say which services stop with a certain provider', [15, 16, 26], 'First: a register of services, suppliers and the platform behind the supplier. It is one table and a lot of asking.'],
    ['secret', 'Data we send today must stay secret for 25 years', [25, 24, 17], 'First: a crypto inventory by scanning, and shorter retention. What is deleted needs no protection.'],
    ['part', 'A partner’s app holds money of our customers', [6, 21], 'First: an own list of owners and a daily proof against the pooled account.'],
    ['num', 'Finance, risk and sales show different numbers', [22, 21], 'First: agree on one definition and one owner per number. No platform does that for you.'],
    ['chain', 'The board asks for a blockchain strategy', [7, 8, 9, 10], 'First: name the parties that must settle together and the hours they lose. If all are inside one bank, a normal ledger is enough.']
  ];
  const S = { p: '', area: '', ring: '', ev: '', sel: 13, all: false };
  const mk = (label, opts, key) => {
    const s = el('select', { 'aria-label': label }, opts.map(([v, t]) => el('option', { value: v, text: t })));
    s.addEventListener('change', () => { S[key] = s.value; if (key === 'p' && s.value) { ['area', 'ring', 'ev'].forEach((k) => { S[k] = ''; F[k].value = ''; }); } const v = shown(); if (v.length && !v.includes(S.sel)) S.sel = v[0]; draw(); });
    return s;
  };
  const F = {
    p: mk('Problem', P.map(([v, t]) => [v, t]), 'p'),
    area: mk('Area', [['', 'All areas'], ...Object.entries(AREA)], 'area'),
    ring: mk('Maturity', [['', 'Any maturity'], ...[4, 3, 2, 1].map((r) => [String(r), RING[r]])], 'ring'),
    ev: mk('Evidence', [['', 'Any evidence'], ...Object.entries(EV)], 'ev')
  };
  const pic = el('div'), det = el('div'), list = el('div', { class: 'w-btl-l' });
  const all = el('button', { type: 'button', class: 'btn' }), reset = el('button', { type: 'button', class: 'btn', text: '↺ Reset' });
  all.addEventListener('click', () => { S.all = !S.all; draw(); });
  reset.addEventListener('click', () => { Object.assign(S, { p: '', area: '', ring: '', ev: '', all: false }); Object.values(F).forEach((s) => { s.value = ''; }); draw(); });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'w-btl-f' }, el('label', {}, 'Start from a problem', F.p), el('label', {}, 'Area', F.area), el('label', {}, 'Maturity', F.ring), el('label', {}, 'Evidence', F.ev)),
    el('div', { class: 'w-btl-g' }, el('div', {}, pic, list), el('div', {}, det)), el('div', { class: 'w-controls', style: { margin: '12px 0 0' } }, all, reset)), cap);

  const shown = () => { const pr = P.find((x) => x[0] === S.p); return I.map((_, i) => i + 1).filter((n) => { const t = I[n - 1]; return (!S.p || pr[2].includes(n)) && (!S.area || t[0] === S.area) && (!S.ring || String(t[1]) === S.ring) && (!S.ev || t[2] === S.ev); }).sort((a, b) => (S.p ? pr[2].indexOf(a) - pr[2].indexOf(b) : a - b)); };
  const R = [0, 178, 136, 94, 52], CX = 210, CY = 210, keys = Object.keys(AREA), W = Math.PI * 2 / keys.length;
  const pt = (r, a) => [CX + r * Math.cos(a), CY + r * Math.sin(a)];
  function pos(n) {                                       // spread the items of one area and ring evenly over the sector
    const t = I[n - 1], mates = I.map((x, i) => [x, i + 1]).filter(([x]) => x[0] === t[0] && x[1] === t[1]).map(([, i]) => i), k = mates.indexOf(n), m = mates.length;
    const wide = t[0] === 'eng' && t[1] === 3 && m > 3, r = wide ? R[3] + (k % 2 ? 11 : -9) : t[1] === 4 && m > 2 ? (k % 2 ? 34 : 60) : R[t[1]];
    return pt(r, -Math.PI / 2 + keys.indexOf(t[0]) * W + W * (k + 0.5) / m);
  }
  function card(n) {
    const [a, r, e, name, prob, how, stat, learn, hype, link] = I[n - 1];
    const dl = el('dl', {}); [['Problem it solves', prob], ['How it works', how], ['Status, December 2026', stat], ['What to learn', learn], ['What is hype', hype]].forEach(([k, v]) => dl.append(el('dt', { text: k }), el('dd', { text: v })));
    const c = el('div', { class: 'w-btl-c' }, el('h5', { text: `${n}. ${name}` }), el('span', { class: 'pill', text: RING[r] }), el('span', { class: 'pill', text: EV[e] }), dl);
    if (link) c.append(el('div', { class: 'tiny', style: { marginTop: '8px' } }, el('a', { href: link + '.html', text: 'More on this site →' })));
    return c;
  }
  function draw() {
    const v = shown(), pr = P.find((x) => x[0] === S.p);
    const s = svg('svg', { viewBox: '0 0 420 420', role: 'group', 'aria-label': 'Radar with six areas and four rings' });
    [1, 2, 3, 4].forEach((r) => s.append(svg('circle', { cx: CX, cy: CY, r: r === 4 ? 73 : (R[r] + 21), fill: r === 4 ? 'var(--accent-soft)' : 'none', stroke: 'var(--border)' })));
    keys.forEach((k, i) => {
      const a = -Math.PI / 2 + i * W, [x, y] = pt(199, a), [tx, ty] = pt(196, a + W / 2);
      s.append(svg('line', { x1: CX, y1: CY, x2: x, y2: y, stroke: 'var(--border)' }));
      const right = Math.cos(a + W / 2) > 0.1, left = Math.cos(a + W / 2) < -0.1, top = ty < CY;
      const lx = Math.abs(Math.cos(a + W / 2)) > 0.9 ? (right ? 416 : 4) : right ? 416 : left ? 4 : tx, ly = Math.abs(Math.sin(a + W / 2)) < 0.2 ? CY - 172 + (right ? 60 : 60) : top ? 14 : 414;
      s.append(svg('text', { x: lx, y: ly, class: 'ar', 'text-anchor': right ? 'end' : left ? 'start' : 'middle', text: AREA[k] }));
    });
    I.forEach((t, i) => {
      const n = i + 1, [x, y] = pos(n), on = n === S.sel, off = !v.includes(n);
      const g = svg('g', { class: 'it' + (off ? ' off' : ''), tabindex: off ? '-1' : '0', role: 'button', 'aria-label': `${t[3]}, ${RING[t[1]]}` }, svg('circle', { cx: x, cy: y, r: 12, fill: on ? 'var(--accent)' : 'var(--surface)', stroke: t[2] === 'V' ? 'var(--text-3)' : 'var(--accent)', 'stroke-width': 1.6, 'stroke-dasharray': t[2] === 'V' ? '3 2' : 'none' }), svg('text', { x, y: y + 4, 'text-anchor': 'middle', style: on ? 'fill: var(--on-accent)' : '', text: n }));
      const pick = () => { if (!off) { S.sel = n; S.all = false; draw(); } };
      g.addEventListener('click', pick); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      s.append(g);
    });
    pic.innerHTML = ''; pic.append(s, el('div', { class: 'tiny', style: { textAlign: 'center' }, text: 'Centre: live at scale. Then: live in some banks, pilot, announced. Dashed: vendor, survey or press evidence only.' }));
    list.innerHTML = '';
    v.forEach((n) => { const b = el('button', { type: 'button', class: n === S.sel ? 'on' : '', text: `${n} ${I[n - 1][3]}` }); b.addEventListener('click', () => { S.sel = n; S.all = false; draw(); }); list.append(b); });
    det.innerHTML = '';
    if (!v.length) det.append(el('div', { class: 'w-btl-c', text: 'Nothing on the radar has this combination. That is information too. Change a filter.' }));
    else (S.all ? v : [S.sel]).forEach((n) => det.append(card(n)));
    all.textContent = S.all ? 'Show one' : `Show all ${v.length} as a list`; all.disabled = v.length < 2;
    const cur = I[S.sel - 1];
    cap.className = 'caption' + (S.p ? ' ok' : '');
    cap.firstChild.textContent = S.p ? `“${pr[1]}”: ${pr[3]} Related technology on the radar: ${pr[2].map((n) => I[n - 1][3]).join(', ')}.`
      : v.length === I.length ? `${I.length} items. ${cur[3]}: ${RING[cur[1]].toLowerCase()}. Evidence: ${EV[cur[2]].toLowerCase()}. The ring is a judgement in December 2026. Look again in half a year.`
        : `${v.length} of ${I.length} items match your filters.` + (S.ev === 'V' ? ' For these I found no independent measurement. They may still be useful: ask for references you can call.' : '');
  }
  draw();
});
