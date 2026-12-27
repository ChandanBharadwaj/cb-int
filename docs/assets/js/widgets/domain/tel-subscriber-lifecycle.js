/* Line state machine (which identifier changes on which action) plus an IMSI / IMEI / ICCID decoder with Luhn check. */
IA.widget('tel-subscriber-lifecycle', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tsl-style')) document.head.append(el('style', { id: 'w-tsl-style', html: `
.w-tsl-st { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
.w-tsl-st span { font-size: 12px; padding: 4px 9px; border: 1px solid var(--border); border-radius: 999px; color: var(--text-3); background: var(--surface-2); }
.w-tsl-st span.on { border-color: var(--accent); background: var(--accent-soft); color: var(--text); font-weight: 700; }
.w-tsl-st span.on.bad { border-color: var(--err); color: var(--err); }
.w-tsl-t { width: 100%; border-collapse: collapse; font-size: 12.5px; margin: 6px 0 10px; }
.w-tsl-t td { padding: 4px 6px; border-top: 1px solid var(--border); }
.w-tsl-t td:last-child { font-family: var(--mono); text-align: right; overflow-wrap: anywhere; }
.w-tsl-t tr.chg td { background: var(--accent-soft); } .w-tsl-t tr.chg td:last-child { color: var(--accent); font-weight: 700; }
.w-tsl-t .tiny { display: block; }
.w-tsl-a { display: flex; flex-wrap: wrap; gap: 6px; }
.w-tsl-h { font-size: 13px; font-weight: 700; margin: 18px 0 6px; padding-top: 12px; border-top: 1px solid var(--border); }
.w-tsl-in { width: 100%; max-width: 300px; font-family: var(--mono); font-size: 14px; padding: 6px 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text); }
.w-tsl-p { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
.w-tsl-p div { border: 1px solid var(--border); border-radius: 9px; padding: 5px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); }
.w-tsl-p b { display: block; font-family: var(--mono); font-size: 14px; color: var(--text); overflow-wrap: anywhere; }
.w-tsl-p div.ok { border-color: var(--ok); } .w-tsl-p div.ok b { color: var(--ok); }
.w-tsl-p div.err { border-color: var(--err); } .w-tsl-p div.err b { color: var(--err); }
` }));
  const luhnOk = (s) => { let sum = 0, dbl = false; for (let i = s.length - 1; i >= 0; i--) { let d = +s[i]; if (dbl) { d *= 2; if (d > 9) d -= 9; } sum += d; dbl = !dbl; } return sum % 10 === 0; };
  const luhnDigit = (body) => { for (let d = 0; d < 10; d++) if (luhnOk(body + d)) return String(d); return '0'; };

  /* ---- state machine ---- */
  const SIMS = [['89019990000000001236', '310999012345678'], ['89019990000000004560', '310999012349999'], ['89019990000000007894', '310999012352222']].map(([i, m]) => [i.slice(0, 19) + luhnDigit(i.slice(0, 19)), m]);
  const DEVS = ['490154203237518', '356938035643809', '353918110123458'];
  const init = () => ({ state: 'PRE', holds: [], sim: 0, dev: 0, msisdn: '+12065550100', changed: [] });
  let L = init(), msg = 'The line is ordered but not yet in service. The number and SIM are reserved. Press Activate.';
  const STATES = [['PRE', 'Pre-activated'], ['ACTIVE', 'Active'], ['SUSP', 'Suspended'], ['DEACT', 'Deactivated']];
  const stEl = el('div', { class: 'w-tsl-st' }), tbl = el('table', { class: 'w-tsl-t' }), acts = el('div', { class: 'w-tsl-a' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const ACT = [
    ['Activate', (l) => l.state === 'PRE', (l) => { l.state = 'ACTIVE'; return 'Provisioned in the subscriber database; the phone attaches and the network records the IMEI. Billing starts today.'; }],
    ['Suspend (non-pay)', (l) => (l.state === 'ACTIVE' || l.state === 'SUSP') && !l.holds.includes('non-pay'), (l) => { l.state = 'SUSP'; l.holds.push('non-pay'); return 'Service is barred but nothing is released: number, SIM and plan stay. Recurring charges may continue by policy.'; }],
    ['Report lost/stolen', (l) => (l.state === 'ACTIVE' || l.state === 'SUSP') && !l.holds.includes('lost/stolen'), (l) => { l.state = 'SUSP'; l.holds.push('lost/stolen'); return 'A second, independent hold. The device IMEI is also put on the blocklist so it cannot be used with another SIM.'; }],
    ['Pay bill', (l) => l.holds.includes('non-pay'), (l) => { l.holds = l.holds.filter((h) => h !== 'non-pay'); if (!l.holds.length) l.state = 'ACTIVE'; return l.holds.length ? 'The non-payment hold is removed, but the lost/stolen hold remains, so the line stays suspended.' : 'The only hold is removed and the line is active again.'; }],
    ['Found phone', (l) => l.holds.includes('lost/stolen'), (l) => { l.holds = l.holds.filter((h) => h !== 'lost/stolen'); if (!l.holds.length) l.state = 'ACTIVE'; return l.holds.length ? 'The lost/stolen hold is removed; the non-payment hold remains.' : 'No holds remain: active again, and the IMEI comes off the blocklist.'; }],
    ['SIM swap', (l) => l.state === 'ACTIVE', (l) => { l.sim = (l.sim + 1) % SIMS.length; l.changed = ['iccid', 'imsi']; return 'New SIM profile: ICCID and IMSI change, the number stays. Whoever holds the new SIM now receives the calls and text codes, so this needs strong authentication first.'; }],
    ['Device change', (l) => l.state === 'ACTIVE', (l) => { l.dev = (l.dev + 1) % DEVS.length; l.changed = ['imei']; return 'The customer moved the SIM to another phone. Only the IMEI the network observes changes. No order is needed.'; }],
    ['Port out', (l) => l.state === 'ACTIVE' || l.state === 'SUSP', (l) => { l.state = 'DEACT'; l.holds = []; l.changed = ['msisdn']; l.msisdn += ' → other operator'; return 'The number leaves with the customer and now belongs to the new operator’s subscriber. The line is deactivated here; the SIM is dead. The number does not return to this operator’s pool.'; }],
    ['Cancel', (l) => l.state === 'ACTIVE' || l.state === 'SUSP', (l) => { l.state = 'DEACT'; l.holds = []; l.changed = ['msisdn']; l.msisdn += ' (ageing)'; return 'The line is deactivated. The number is aged before it can be reassigned to a stranger. Any remaining device balance becomes due on the final bill.'; }],
    ['↺ Reset', () => true, () => { L = init(); return 'Back to a freshly ordered line.'; }]
  ];
  function draw() {
    stEl.innerHTML = '';
    STATES.forEach(([id, label]) => stEl.append(el('span', { class: (id === L.state ? 'on' : '') + (id === L.state && (id === 'SUSP' || id === 'DEACT') ? ' bad' : ''), text: label + (id === 'SUSP' && L.holds.length ? ': ' + L.holds.join(' + ') : '') })));
    tbl.innerHTML = '';
    [['sub', 'Subscriber id', 'surrogate key, never changes', 'SUB-000042'], ['msisdn', 'MSISDN', 'the phone number', L.msisdn], ['iccid', 'ICCID', 'SIM profile serial', SIMS[L.sim][0]], ['imsi', 'IMSI', 'subscription the network authenticates', SIMS[L.sim][1]], ['imei', 'IMEI', 'device last seen on the line', L.state === 'PRE' ? '(not yet seen)' : DEVS[L.dev]]]
      .forEach(([k, n, d, v]) => tbl.append(el('tr', { class: L.changed.includes(k) ? 'chg' : '' }, el('td', {}, n, el('span', { class: 'tiny', text: d })), el('td', { text: v }))));
    acts.innerHTML = '';
    ACT.forEach(([label, can, run]) => {
      const b = el('button', { class: 'btn', text: label });
      b.disabled = !can(L);
      b.addEventListener('click', () => { L.changed = []; msg = run(L); draw(); });
      acts.append(b);
    });
    cap.firstChild.textContent = msg;
  }

  /* ---- decoder ---- */
  const EX = { IMSI: '310999012345678', IMEI: '490154203237518', ICCID: SIMS[0][0] };
  const MNC3 = ['310', '311', '312', '313', '314', '315', '316', '302', '334', '338', '722', '732'];
  let kind = 'IMSI';
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Identifier type' });
  const inp = el('input', { class: 'w-tsl-in', type: 'text', inputmode: 'numeric', value: EX[kind], 'aria-label': 'Identifier digits' });
  const parts = el('div', { class: 'w-tsl-p' }), dcap = el('div', { class: 'tiny', 'aria-live': 'polite' });
  Object.keys(EX).forEach((id) => {
    const b = el('button', { text: id, class: id === kind ? 'on' : '', 'aria-pressed': String(id === kind) });
    b.addEventListener('click', () => { kind = id; inp.value = EX[id]; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); decode(); });
    seg.append(b);
  });
  inp.addEventListener('input', decode);
  function decode() {
    const s = inp.value.replace(/\D/g, '');
    parts.innerHTML = '';
    const add = (v, l, cls) => parts.append(el('div', { class: cls || '' }, el('b', { text: v || '–' }), l));
    if (kind === 'IMSI') {
      if (s.length < 14 || s.length > 15) { dcap.textContent = 'An IMSI has 14 or 15 digits. You entered ' + s.length + '.'; return; }
      const mcc = s.slice(0, 3), n = MNC3.includes(mcc) ? 3 : 2;
      add(mcc, 'MCC · country'); add(s.slice(3, 3 + n), 'MNC · network (' + n + ' digits)'); add(s.slice(3 + n), 'MSIN · subscriber');
      dcap.textContent = 'The MNC length comes from a table keyed by MCC (3 digits in North America, 2 in most other countries). An IMSI has no check digit.';
    } else if (kind === 'IMEI') {
      if (s.length !== 15) { dcap.textContent = 'An IMEI has exactly 15 digits. You entered ' + s.length + '.'; return; }
      const ok = luhnOk(s);
      add(s.slice(0, 8), 'TAC · make and model'); add(s.slice(8, 14), 'serial'); add(s.slice(14), ok ? 'check digit ✓' : 'check digit ✗ (expected ' + luhnDigit(s.slice(0, 14)) + ')', ok ? 'ok' : 'err');
      dcap.textContent = ok ? 'Luhn check passes: the number is well formed. Whether the device is blocklisted is a separate lookup.' : 'Luhn check fails: a digit was mistyped or swapped. Change a digit back and watch it pass.';
    } else {
      if (s.length < 19 || s.length > 20) { dcap.textContent = 'An ICCID has 19 or 20 digits. You entered ' + s.length + '.'; return; }
      const ok = luhnOk(s);
      add(s.slice(0, 2), s.slice(0, 2) === '89' ? 'industry · telecom' : 'industry · expected 89', s.slice(0, 2) === '89' ? '' : 'err');
      add(s.slice(2, -1), 'country, issuer and card number'); add(s.slice(-1), ok ? 'check digit ✓' : 'check digit ✗ (expected ' + luhnDigit(s.slice(0, -1)) + ')', ok ? 'ok' : 'err');
      dcap.textContent = 'After 89 come the country code (1 to 3 digits), the issuer and the individual card number. Too long for a 64-bit integer when 20 digits: store as text.';
    }
  }
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', text: 'Apply actions to the line. Highlighted rows changed in the last action; greyed buttons are not allowed in the current state.' }),
    stEl, tbl, acts), cap,
    el('div', { class: 'w-stage' }, el('div', { class: 'w-tsl-h', text: 'Identifier decoder' }),
      el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Choose a type, then edit the digits.' }), seg, el('div', { style: { marginTop: '8px' } }, inp), parts, dcap));
  draw(); decode();
});
