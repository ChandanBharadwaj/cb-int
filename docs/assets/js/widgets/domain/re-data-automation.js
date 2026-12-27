/* Bordereau mapper and validator: map columns, resolve row errors, reconcile to the control total, then post. */
IA.widget('re-data-automation', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-reda-style')) document.head.append(el('style', { id: 'w-reda-style', html: `
.w-reda-t { overflow-x: auto; border: 1px solid var(--border); border-radius: 10px; margin: 10px 0; }
.w-reda-t table { border-collapse: collapse; width: 100%; min-width: 600px; font-size: 12.5px; }
.w-reda-t th, .w-reda-t td { border-bottom: 1px solid var(--border); padding: 6px 8px; text-align: left; white-space: nowrap; vertical-align: top; }
.w-reda-t th { background: var(--surface-2); font-weight: 600; } .w-reda-t td { font-family: var(--mono); }
.w-reda-t select { display: block; margin-top: 4px; max-width: 128px; font-size: 12px; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 3px; }
.w-reda-t select.no { border-color: var(--err); }
.w-reda-t tr.gone td { opacity: .4; text-decoration: line-through; }
.w-reda-t td.bad { color: var(--err); font-weight: 700; } .w-reda-t td.fix { color: var(--ok); }
.w-reda-i { border: 1px solid var(--border); border-left: 4px solid var(--err); border-radius: 9px; background: var(--surface-2); padding: 8px 10px; margin: 6px 0; display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; font-size: 13px; }
.w-reda-i span { flex: 1 1 200px; } .w-reda-i .btn { padding: 4px 10px; font-size: 12.5px; }
.w-reda-s { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; margin: 10px 0; }
.w-reda-s div { border: 1px solid var(--border); border-radius: 9px; padding: 8px 10px; background: var(--surface-2); font-size: 12px; color: var(--text-3); }
.w-reda-s b { display: block; font-family: var(--mono); font-size: 16px; color: var(--text); } .w-reda-s .ok b { color: var(--ok); } .w-reda-s .err b { color: var(--err); }
` }));
  const F = { policy: 'policy reference', date: 'inception date', ccy: 'currency', gross: 'gross premium', ceded: 'ceded premium', skip: 'ignore' };
  const H = ['Pol. Nr', 'Versicherter', 'Beginn', 'Ccy', 'GWP', 'Our 20%'];
  const RAW = [
    ['P-1001', 'Bakery North', '2026-07-03', 'EUR', '100.000,00', '20.000,00'],
    ['P-1002', 'Print Works', '14/07/2026', 'EUR', '80,000.00', '16,000.00'],
    ['P-1003', 'Hotel Lake', '2026-08-01', '', '60000', '12000'],
    ['P-1002', 'Print Works', '14/07/2026', 'EUR', '80,000.00', '16,000.00'],
    ['P-1004', 'Sawmill Oy', '2026-08-20', 'EUR', '90000', '15000'],
    ['P-1005', 'Garage West', '2026-10-02', 'EUR', '40000', '8000'],
    ['P-1006', 'Clinic Hill', '2026-09-15', 'EUR', '75000', '15000']
  ];
  const TRUE = ['policy', 'skip', 'date', 'ccy', 'gross', 'ceded'], CONF = [0.98, 0.93, 0.96, 0.99, 0.95, 0.58];
  const CTRL = { rows: 5, ceded: 81000 }, SHARE = 0.2;
  let map, done, hint, posted;
  const num = (s) => { let t = String(s); const d = t.lastIndexOf('.'), c = t.lastIndexOf(','); if (d >= 0 && c >= 0) t = c > d ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''); const v = Number(t); return t !== '' && Number.isFinite(v) ? v : NaN; };
  const iso = (s) => { const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s); if (m) return `${m[3]}-${m[2]}-${m[1]}`; return /^\d{4}-\d\d-\d\d$/.test(s) ? s : null; };
  const fm = (x) => (Number.isNaN(x) ? 'n/a' : (x < 0 ? '−' : '') + Math.abs(Math.round(x)).toLocaleString('en-US').replace(/,/g, '\u00a0'));
  const ctl = el('div', { class: 'w-controls', style: { marginBottom: '0' } }), tw = el('div', { class: 'w-reda-t' }), iss = el('div'), sum = el('div', { class: 'w-reda-s' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: '1 map the columns · 2 clear the errors · 3 post' }), ctl, tw, iss, sum, cap));
  const col = (f) => map.indexOf(f);
  const required = ['policy', 'date', 'ccy', 'gross', 'ceded'];
  const missing = () => required.filter((f) => map.filter((m) => m === f).length !== 1);

  function rows() {
    const seen = new Set();
    return RAW.map((raw, i) => {
      const get = (f) => (col(f) < 0 ? '' : raw[col(f)]), D = done[i] || {};
      const r = { i, policy: get('policy'), date: iso(get('date')), ccy: D.ccy || get('ccy'), gross: num(get('gross')), ceded: D.ceded != null ? D.ceded : num(get('ceded')), out: D.out, issues: [] };
      if (r.out) return r;
      const bad = (code, f, text, act, fn) => r.issues.push({ code, f, text, act, fn });
      if (!r.date) bad('DATE', 'date', 'not a date', null);
      if (Number.isNaN(r.gross) || Number.isNaN(r.ceded)) { bad('AMOUNT', Number.isNaN(r.gross) ? 'gross' : 'ceded', 'not a number', null); }
      if (seen.has(r.policy)) bad('DUPLICATE', 'policy', 'appears twice with the same values', 'Remove the copy', () => { done[i] = { out: 'duplicate' }; });
      seen.add(r.policy);
      if (!/^[A-Z]{3}$/.test(r.ccy)) bad('CURRENCY', 'ccy', r.ccy ? `“${r.ccy}” is not a currency code` : 'is empty; the cedent confirms EUR on request', r.ccy ? null : 'Set EUR, with note', () => { done[i] = { ...done[i], ccy: 'EUR' }; });
      if (r.date && (r.date < '2026-07-01' || r.date > '2026-09-30')) bad('PERIOD', 'date', 'inception is outside Q3 2026', 'Hold for Q4', () => { done[i] = { out: 'Q4' }; });
      if (!Number.isNaN(r.gross) && !Number.isNaN(r.ceded) && Math.abs(r.ceded - r.gross * SHARE) > 0.05) bad('SHARE', 'ceded', `20% of ${fm(r.gross)} is ${fm(r.gross * SHARE)}, not ${fm(r.ceded)}`, col('gross') === 4 && col('ceded') === 5 ? `Correct to ${fm(r.gross * SHARE)}` : null, () => { done[i] = { ...done[i], ceded: r.gross * SHARE }; });
      return r;
    });
  }
  const btn = (t, p, fn, dis) => { const b = el('button', { class: 'btn' + (p ? ' primary' : ''), text: t }); b.disabled = !!dis; b.addEventListener('click', () => { fn(); draw(); }); return b; };

  function draw() {
    const miss = missing(), ready = !miss.length, R = rows(), live = R.filter((r) => !r.out), open = ready ? live.flatMap((r) => r.issues.map((x) => ({ ...x, r }))) : [];
    const total = live.reduce((a, r) => a + (Number.isNaN(r.ceded) ? 0 : r.ceded), 0), diff = total - CTRL.ceded, ok = ready && !open.length && Math.abs(diff) < 0.05 && live.length === CTRL.rows;
    ctl.innerHTML = '';
    ctl.append(btn('Suggest mapping', !ready, () => { map = TRUE.map((t, i) => (CONF[i] >= 0.8 ? t : '')); hint = true; done = {}; posted = null; }),
      btn('Post', ok, () => { posted = 'ok'; }, !ok || posted === 'ok'), btn('Post the raw file unchecked', false, () => { posted = 'raw'; }), btn('↺ Reset', false, reset));
    const tb = el('table'), hr = el('tr');
    H.forEach((h, c) => {
      const s = el('select', { 'aria-label': 'Target field for column ' + h, class: map[c] ? '' : 'no' }, el('option', { value: '', text: 'choose…' }), Object.entries(F).map(([k, n]) => el('option', { value: k, text: n })));
      s.value = map[c];
      s.addEventListener('change', () => { map[c] = s.value; done = {}; posted = null; draw(); });
      hr.append(el('th', {}, h, hint ? el('span', { class: 'tiny', text: ` ${CONF[c].toFixed(2)}` }) : null, s));
    });
    tb.append(el('thead', {}, hr));
    const body = el('tbody');
    RAW.forEach((raw, i) => {
      const r = R[i], tr = el('tr', { class: r.out ? 'gone' : '' });
      raw.forEach((v, c) => {
        const f = map[c], bad = ready && r.issues.some((x) => x.f === f), D = done[i] || {}, fix = (f === 'ccy' && D.ccy) || (f === 'ceded' && D.ceded != null);
        tr.append(el('td', { class: bad ? 'bad' : fix ? 'fix' : '', text: fix ? (f === 'ccy' ? D.ccy : fm(D.ceded)) : v || '(empty)' }));
      });
      body.append(tr);
    });
    tb.append(body); tw.innerHTML = ''; tw.append(tb);
    iss.innerHTML = '';
    open.slice(0, 6).forEach((x) => iss.append(el('div', { class: 'w-reda-i' }, el('span', { html: `<b>Row ${x.r.i + 1}, ${x.code}</b>: ${x.text}` }), x.act ? btn(x.act, false, () => { x.fn(); posted = null; }) : null)));
    if (open.length > 6) iss.append(el('div', { class: 'tiny', text: `and ${open.length - 6} more. So many errors at once usually mean a wrong mapping.` }));
    const box = (l, v, c) => el('div', { class: c || '' }, l, el('b', { text: v }));
    sum.innerHTML = '';
    sum.append(box('Rows / control', ready ? `${live.length} / ${CTRL.rows}` : `– / ${CTRL.rows}`, ready ? (live.length === CTRL.rows ? 'ok' : 'err') : ''), box('Ceded in file', ready ? fm(total) : '–'), box('Cedent’s statement', fm(CTRL.ceded)), box('Difference', ready ? fm(diff) : '–', ready ? (Math.abs(diff) < 0.05 ? 'ok' : 'err') : ''), box('Open errors', ready ? String(open.length) : '–', ready ? (open.length ? 'err' : 'ok') : ''));
    const amountMix = map[5] === 'gross' || map[4] === 'ceded';
    cap.firstChild.textContent = posted === 'raw' ? 'Booked without checks: 102 000, which is 21 000 more than the statement. One policy twice, one from the next quarter, one with a wrong share. Each row looked normal. Correct them or press Reset.'
      : posted === 'ok' ? 'Posted: 5 policies, 81 000. Send the same file again and nothing is booked, because the key treaty + period + version already exists.'
      : amountMix && ready ? 'The two amount columns are swapped. Formats are fine, but no row satisfies “ceded = 20% of gross”. Arithmetic finds what a format check cannot see.'
      : !ready ? (hint && !map[5] ? 'The model filled five columns and left “Our 20%” open, because its confidence of 0.58 is below 0.80. Compare it with GWP: it is always about one fifth. You decide.' : `Still to map exactly once: ${miss.map((m) => F[m]).join(', ')}.`)
      : ok ? 'No open error, and the total agrees with an independent figure from the cedent. Now it may be posted.'
      : open.length ? 'Every error has a reason and a suggested action, but a person clicks. Watch the difference shrink after each decision.' : 'No row error is left, but the totals do not agree. Something is missing or was wrongly removed.';
  }
  function reset() { map = H.map(() => ''); done = {}; hint = false; posted = null; }
  reset(); draw();
});
