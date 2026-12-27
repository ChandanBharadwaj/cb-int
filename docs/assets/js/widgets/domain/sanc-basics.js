/* Deal facts -> outcome per regime (US / EU / UK) with the reason. */
IA.widget('sanc-basics', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-sbas-style')) document.head.append(el('style', { id: 'w-sbas-style', html: `
.w-sbas-tog { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.w-sbas-tog button { border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: 99px; padding: 5px 11px; font-size: 12.5px; cursor: pointer; }
.w-sbas-tog button.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.w-sbas-sl { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 13px; margin-bottom: 12px; }
.w-sbas-sl input { flex: 1 1 160px; min-width: 120px; }
.w-sbas-sl output { font-family: var(--mono); font-weight: 700; min-width: 44px; }
.w-sbas-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; }
.w-sbas-c { border: 1px solid var(--border); border-left: 4px solid var(--text-3); border-radius: 10px; padding: 9px 11px; background: var(--surface-2); font-size: 13px; }
.w-sbas-c h5 { margin: 0 0 4px; font-size: 13px; display: flex; justify-content: space-between; gap: 6px; }
.w-sbas-c .o { font-family: var(--mono); font-size: 11.5px; }
.w-sbas-c.ok { border-left-color: var(--ok); } .w-sbas-c.ok .o { color: var(--ok); }
.w-sbas-c.err { border-left-color: var(--err); } .w-sbas-c.err .o { color: var(--err); }
.w-sbas-c.na .o { color: var(--text-3); }
.w-sbas-c p { margin: 0; }
` }));
  const T = [
    ['listed', 'Counterparty is itself listed (US, EU and UK)'],
    ['control', 'A listed person controls it (appoints the board)'],
    ['embargo', 'Destination under a US-only embargo'],
    ['usd', 'US nexus: USD payment or US staff'],
    ['lic', 'Licence held in every regime that applies']
  ];
  const s = { listed: false, control: false, embargo: false, usd: true, lic: false, own: 55 };
  const tog = el('div', { class: 'w-sbas-tog', role: 'group', 'aria-label': 'Deal facts' });
  T.forEach(([k, l]) => { const b = el('button', { text: l, class: s[k] ? 'on' : '', 'aria-pressed': String(s[k]) }); b.addEventListener('click', () => { s[k] = !s[k]; b.classList.toggle('on', s[k]); b.setAttribute('aria-pressed', String(s[k])); render(); }); tog.append(b); });
  const out = el('output', { text: '55%' });
  const range = el('input', { type: 'range', min: '0', max: '100', step: '5', value: '55', 'aria-label': 'Ownership by listed persons in percent' });
  range.addEventListener('input', () => { s.own = +range.value; out.textContent = s.own + '%'; render(); });
  const grid = el('div', { class: 'w-sbas-g' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'kicker', text: 'Facts of the deal (click to toggle)' }), tog,
    el('label', { class: 'w-sbas-sl' }, 'Counterparty owned by listed persons, in aggregate:', range, out),
    grid, cap));

  function us() {
    if (!s.usd) return ['na', 'NOT IN SCOPE', 'No US person, no dollars, no US-origin goods: US primary sanctions do not reach this deal.' + (s.listed || s.own >= 50 ? ' Secondary-sanctions risk remains, because the counterparty is a blocked person in US eyes.' : '')];
    if (s.listed || s.own >= 50) return s.lic ? ['ok', 'ALLOWED UNDER LICENCE', 'Blocked person, but an OFAC licence authorises this dealing. Store the licence number and check its expiry.'] : ['err', 'BLOCK', s.listed ? 'The party is on the SDN list. Freeze the property and report within 10 business days.' : `50 Percent Rule: ${s.own}% is 50% or more, so the entity is blocked although it is not listed.`];
    if (s.embargo) return s.lic ? ['ok', 'ALLOWED UNDER LICENCE', 'Embargoed destination, but a licence covers this deal.'] : ['err', 'REJECT', 'No blocked person has an interest, but services to the embargoed destination are prohibited. Refuse and report the rejection.'];
    return ['ok', 'ALLOWED', s.control ? `${s.own}% is below 50% and the US rule ignores control. Allowed, but OFAC urges caution: such entities are often designated later.` : s.own > 0 ? `${s.own}% is below 50%: not blocked by the 50 Percent Rule.` : 'No listed party, no embargoed place.'];
  }
  function eu(name) {
    const hit = s.listed || s.own > 50 || s.control;
    if (hit) return s.lic ? ['ok', 'ALLOWED UNDER LICENCE', 'Caught by the asset freeze, but the competent authority has authorised it.'] : ['err', 'PROHIBITED', s.listed ? 'Listed: freeze assets; no funds or economic resources may be made available.' : s.own > 50 ? `Owned more than 50% (${s.own}%) by listed persons: treated like the listed owner.` : `Only ${s.own}% owned, but controlled by a listed person. Control alone is enough in the ${name}.`];
    if (s.embargo) return ['ok', 'ALLOWED', name === 'EU' ? 'The EU has no such embargo. Refusing only because of US law can breach the EU Blocking Statute (Cuba, Iran).' : 'The UK has no such embargo; the UK has its own blocking legislation for certain US measures.'];
    return ['ok', 'ALLOWED', s.own === 50 ? 'Exactly 50% is not “more than 50%”, and nobody listed controls it.' : s.own > 0 ? `${s.own}% does not exceed 50% and there is no control.` : 'No listed party involved.'];
  }
  function render() {
    const rows = [['US (OFAC)', us()], ['EU', eu('EU')], ['UK (OFSI)', eu('UK')]];
    grid.innerHTML = '';
    rows.forEach(([n, [c, o, why]]) => grid.append(el('div', { class: 'w-sbas-c ' + c }, el('h5', {}, el('span', { text: n }), el('span', { class: 'o', text: o })), el('p', { text: why }))));
    const bad = rows.filter((r) => r[1][0] === 'err').map((r) => r[0]);
    const t = cap.firstChild;
    cap.className = 'caption ' + (bad.length ? 'err' : 'ok');
    if (bad.length) t.textContent = `Stop: prohibited under ${bad.join(', ')}. One applicable regime saying no is enough.` + (s.usd && s.own === 50 && !s.listed && !s.control ? ' At exactly 50% only the US rule fires: “50% or more” versus “more than 50%”.' : '');
    else if (s.lic && (s.listed || s.own >= 50 || s.control || s.embargo)) t.textContent = 'Allowed, but only because of the licence. The match is still a true match; it is released under licence, not cleared as a false positive. Check scope and expiry again at execution.';
    else if (!s.usd && s.own === 50) t.textContent = 'Legal under EU and UK law at exactly 50% with no control, and US primary sanctions are out of scope. Most firms would still decline: the entity is blocked in US eyes, so secondary-sanctions and banking risk remain.';
    else t.textContent = 'No applicable regime prohibits this deal. Record what was checked and against which list version.';
  }
  render();
});
