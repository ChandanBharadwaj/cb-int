/* A payment message read field by field; the rail decides what a finding means. */
IA.widget('sanc-payments-crypto', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-spc-style')) document.head.append(el('style', { id: 'w-spc-style', html: `
.w-spc-lab { font-size: 12.5px; color: var(--text-2); margin: 8px 0 4px; }
.w-spc-m { display: grid; gap: 4px; margin: 10px 0; }
.w-spc-m button { display: grid; grid-template-columns: 150px minmax(0, 1fr) auto; gap: 8px; align-items: center; text-align: left; border: 1px solid var(--border); border-left: 4px solid var(--ok); border-radius: 8px; background: var(--surface-2); color: var(--text); padding: 6px 9px; font-size: 13px; cursor: pointer; }
.w-spc-m button.hit { border-left-color: var(--err); } .w-spc-m button.gap, .w-spc-m button.noise { border-left-color: var(--warn); }
.w-spc-m button.sel { border-color: var(--accent); background: var(--accent-soft); }
.w-spc-m code { background: none; border: 0; padding: 0; font-size: 11.5px; color: var(--text-3); overflow-wrap: anywhere; } .w-spc-m span { overflow-wrap: anywhere; min-width: 0; }
.w-spc-m i { font-style: normal; font-size: 11.5px; font-weight: 700; color: var(--ok); }
.w-spc-m .hit i { color: var(--err); } .w-spc-m .gap i, .w-spc-m .noise i { color: var(--warn); }
.w-spc-d { margin-bottom: 10px; border: 1px solid var(--border); border-radius: 10px; padding: 9px 12px; background: var(--surface); font-size: 13.5px; }
.w-spc-d b { color: var(--accent); }
@media (max-width: 480px) { .w-spc-m button { grid-template-columns: minmax(0, 1fr) auto; } .w-spc-m code { grid-column: 1 / -1; } }
` }));
  const HOW = {
    'Dbtr/Nm': ['Debtor', 'Name of the account holder who pays. Compared with party lists. In the EU daily check, this customer was already screened this morning.'],
    'UltmtDbtr/Nm': ['Ultimate debtor', 'The party on whose behalf the debtor pays. Often the only place where the real payer appears.'],
    'DbtrAgt/BICFI': ['Debtor bank', 'BIC of the bank. An identifier, so it is compared exactly, not fuzzily. The country inside the BIC is checked too.'],
    'IntrmyAgt/BICFI': ['Intermediary bank', 'A bank in the middle. A new one from an unusual country can reveal a nested relationship.'],
    'Cdtr/Nm': ['Creditor', 'Name of the account holder who receives. Compared with party lists.'],
    'Cdtr/PstlAdr': ['Creditor address', 'Best case: a country code. Worst case: free lines in which a street name can look like a country.'],
    'RmtInf/Ustrd': ['Remittance text', 'Free text. Searched for vessels, ports, countries and party-like words. Many false hits, some very important true ones.']
  };
  const base = { 'Dbtr/Nm': 'Larkfield Foods GmbH', 'UltmtDbtr/Nm': '(not used)', 'DbtrAgt/BICFI': 'LARKDEFFXXX', 'IntrmyAgt/BICFI': '(none)', 'Cdtr/Nm': 'Tamsin Ceramics Lda', 'Cdtr/PstlAdr': 'Ctry PT · Twn Aveiro', 'RmtInf/Ustrd': 'Invoice 2041, tiles' };
  // [label, overrides, findings {path: [kind, text]}, summary]
  const S = [
    ['Clean', {}, {}, 'All parties are present and nothing matches.'],
    ['Hidden payer', { 'Dbtr/Nm': 'Quickpay Services Ltd', 'UltmtDbtr/Nm': 'Orvane Shipping FZE' }, { 'UltmtDbtr/Nm': ['hit', 'Orvane Shipping FZE is a listed party in this example. A filter that reads only debtor and creditor passes this payment.'] }, 'The account holder is a clean payment company. The real payer is listed.'],
    ['“Our client”', { 'Dbtr/Nm': 'OUR CLIENT' }, { 'Dbtr/Nm': ['gap', 'Present, but meaningless. A name match returns “no hit”. The transparency check must run first.'] }, 'The payer is not identified.'],
    ['Street name', { 'Cdtr/PstlAdr': 'AdrLine: 12 Cuba Street, Wellington' }, { 'Cdtr/PstlAdr': ['noise', 'Free-text match on “Cuba”. The town is Wellington, New Zealand. With a structured country code NZ this alert would not exist.'] }, 'A false hit caused by an unstructured address.'],
    ['Vessel in the text', { 'RmtInf/Ustrd': 'Freight MV SILVER GANNET, voyage 118' }, { 'RmtInf/Ustrd': ['hit', 'A vessel with this name is listed in this example. The name alone is weak. Ask for the IMO number before you decide.'] }, 'The only sign is in the free text.']
  ];
  const RAIL = [['Correspondent payment', 'cb'], ['EU instant transfer', 'in']];
  let s = 1, r = 0, sel = 'UltmtDbtr/Nm';
  const seg = (items, on, set, label) => { const d = el('div', { class: 'seg', role: 'group', 'aria-label': label }); items.forEach((x, i) => { const b = el('button', { text: x[0] }); b.addEventListener('click', () => { set(i); draw(); }); d.append(b); }); d._sync = () => [...d.children].forEach((b, i) => { b.classList.toggle('on', i === on()); b.setAttribute('aria-pressed', String(i === on())); }); return d; };
  const sc = seg(S, () => s, (i) => { s = i; sel = Object.keys(S[i][2])[0] || 'Dbtr/Nm'; }, 'Payment'), ra = seg(RAIL, () => r, (i) => { r = i; }, 'Rail');
  const msg = el('div', { class: 'w-spc-m' }), det = el('div', { class: 'w-spc-d', 'aria-live': 'polite' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'w-spc-lab', text: '1. Pick a payment' }), sc, el('div', { class: 'w-spc-lab', text: '2. Pick the rail' }), ra, el('div', { class: 'w-spc-lab', text: '3. Click a field to see how it is checked' }), msg, det, cap));
  const OUT = {
    cb: { none: ['ok', 'Release. The message is complete and clean. Store the result with the list version.'], hit: ['err', 'Hold. The payment waits in a real “held” state while an analyst decides: release, reject, or block and report.'], gap: ['warn', 'Request information. Ask the sending bank who the payer is. No answer in time means reject. Do not guess and do not repair the name yourself.'], noise: ['warn', 'Hold for a quick review, then release as a false positive. The lasting fix is better address data and not a lower alarm level.'] },
    in: { none: ['ok', 'Execute within ten seconds. Both banks checked their own customers against EU lists today, so nothing is compared with those lists in flight.'], hit: ['err', 'There is no hold on this rail. EU lists are covered by the daily check of each bank’s own customers, which would not know this field. If your own policy or another regime’s list raises the hit inside the time budget, the answer is reject, then investigate.'], gap: ['warn', 'Reject. Missing payer data cannot be clarified in ten seconds. Prevent it at the channel: the payer’s name comes from the account and not from typing.'], noise: ['warn', 'Do not reject on this. A free-text match on an address against EU lists is the kind of in-flight stop that the EU rule wants to avoid. Use the structured country instead.'] }
  };
  function draw() {
    sc._sync(); ra._sync();
    const [, ov, f, sum] = S[s], rows = { ...base, ...ov };
    msg.innerHTML = '';
    Object.entries(rows).forEach(([k, v]) => {
      const x = f[k], b = el('button', { class: (x ? x[0] : '') + (k === sel ? ' sel' : ''), 'aria-pressed': String(k === sel) }, el('code', { text: k }), el('span', { text: v }), el('i', { text: x ? { hit: 'possible match', gap: 'no meaning', noise: 'noise' }[x[0]] : v[0] === '(' ? 'empty' : 'clear' }));
      b.addEventListener('click', () => { sel = k; draw(); }); msg.append(b);
    });
    det.innerHTML = ''; det.append(el('b', { text: HOW[sel][0] + ': ' }), HOW[sel][1] + (f[sel] ? ' ' + f[sel][1] : ''));
    const kind = Object.values(f).map((x) => x[0])[0] || 'none', [c, t] = OUT[RAIL[r][1]][kind];
    cap.className = 'caption ' + c; cap.firstChild.textContent = sum + ' ' + t;
  }
  draw();
});
