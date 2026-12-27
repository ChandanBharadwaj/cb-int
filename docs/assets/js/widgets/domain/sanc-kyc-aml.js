/* Customer risk-rating calculator: factors -> score -> rating -> diligence level and review cycle. */
IA.widget('sanc-kyc-aml', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-skyc-style')) document.head.append(el('style', { id: 'w-skyc-style', html: `
.w-skyc-f { display: grid; grid-template-columns: minmax(0, 110px) 1fr; gap: 6px 10px; align-items: center; margin-bottom: 12px; font-size: 12.5px; }
.w-skyc-f .l { color: var(--text-3); }
.w-skyc-f .seg button { font-size: 12px; }
.w-skyc-g { position: relative; height: 22px; border-radius: 11px; border: 1px solid var(--border); background: var(--surface-2); overflow: hidden; }
.w-skyc-g i { position: absolute; left: 0; top: 0; bottom: 0; background: var(--ok); transition: width .35s; }
.w-skyc-g.MEDIUM i { background: var(--accent); } .w-skyc-g.HIGH i { background: var(--err); }
.w-skyc-g u { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--text-3); }
.w-skyc-sc { display: flex; justify-content: space-between; font-size: 11px; color: var(--text-3); margin: 2px 2px 10px; }
.w-skyc-o { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; }
.w-skyc-o div { border: 1px solid var(--border); border-radius: 10px; padding: 7px 10px; background: var(--surface-2); }
.w-skyc-o small { display: block; color: var(--text-3); font-size: 11px; }
.w-skyc-o b { font-size: 14px; }
.w-skyc-why { font-size: 12.5px; margin: 8px 0 0; color: var(--text-3); font-family: var(--mono); overflow-wrap: anywhere; }
@media (max-width: 480px) { .w-skyc-f { grid-template-columns: 1fr; gap: 3px; } .w-skyc-f .seg { margin-bottom: 6px; } }
` }));
  // [key, label, [[option, points]]]
  const F = [
    ['geo', 'Jurisdiction', [['Low risk', 0], ['Medium', 2], ['High risk (FATF-listed)', 4]]],
    ['pep', 'PEP', [['No', 0], ['PEP or close associate', 4]]],
    ['own', 'Ownership', [['1 layer', 0], ['2–3 layers', 1], ['4+ layers, trust or nominees', 3]]],
    ['prod', 'Product', [['Simple account', 0], ['Trade finance', 2], ['Cash-intensive', 3]]],
    ['chan', 'Channel', [['In person', 0], ['Remote', 1], ['Via intermediary', 2]]],
    ['adv', 'Adverse media', [['None', 0], ['Credible reports', 3]]]
  ];
  const MAX = 19, s = { geo: 0, pep: 0, own: 1, prod: 1, chan: 0, adv: 0 };
  const form = el('div', { class: 'w-skyc-f' });
  const segs = {};
  F.forEach(([k, label, opts]) => {
    const seg = el('div', { class: 'seg', role: 'group', 'aria-label': label });
    opts.forEach(([o], j) => { const b = el('button', { text: o }); b.addEventListener('click', () => { s[k] = j; render(); }); seg.append(b); });
    segs[k] = seg; form.append(el('div', { class: 'l', text: label }), seg);
  });
  const bar = el('i'), gauge = el('div', { class: 'w-skyc-g' }, bar, el('u', { style: { left: (3 / MAX * 100) + '%' } }), el('u', { style: { left: (7 / MAX * 100) + '%' } }));
  const outs = el('div', { class: 'w-skyc-o' }), why = el('div', { class: 'w-skyc-why' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: 'Risk factors (click to change)' }), form, gauge,
    el('div', { class: 'w-skyc-sc' }, el('span', { text: '0 · low below 3' }), el('span', { text: 'medium 3–6' }), el('span', { text: 'high from 7 · max 19' })), outs, why, cap));
  function render() {
    let score = 0; const parts = [];
    F.forEach(([k, label, opts]) => { [...segs[k].children].forEach((b, j) => b.classList.toggle('on', j === s[k])); const p = opts[s[k]][1]; score += p; if (p) parts.push(`${label} +${p}`); });
    let rating = score >= 7 ? 'HIGH' : score >= 3 ? 'MEDIUM' : 'LOW';
    const byScore = rating, forced = (s.pep === 1 || s.geo === 2) && rating !== 'HIGH';
    if (s.pep === 1 || s.geo === 2) rating = 'HIGH';
    const dil = { LOW: 'Standard CDD (simplified where the law allows)', MEDIUM: 'Standard CDD', HIGH: 'Enhanced due diligence (EDD)' }[rating];
    const cyc = { LOW: 'every 5 years', MEDIUM: 'every 3 years', HIGH: 'every year' }[rating];
    bar.style.width = (score / MAX * 100) + '%'; gauge.className = 'w-skyc-g ' + rating;
    outs.innerHTML = '';
    [['Score', `${score} of ${MAX}`], ['Rating', rating + (forced ? ' (override)' : '')], ['Due diligence', dil], ['Periodic review', cyc + ' + on events']].forEach(([a, b]) => outs.append(el('div', {}, el('small', { text: a }), el('b', { text: b }))));
    why.textContent = parts.length ? parts.join('  ·  ') + `  =  ${score}` : 'no factor adds points';
    cap.className = 'caption ' + (rating === 'HIGH' ? 'err' : rating === 'MEDIUM' ? 'warn' : 'ok');
    cap.firstChild.textContent = forced ? `The points alone (${score}) would give ${byScore}. The ${s.pep === 1 ? 'PEP' : 'high-risk jurisdiction'} override forces HIGH: the law requires enhanced due diligence here, so arithmetic must not be able to average it away.`
      : rating === 'HIGH' ? 'High risk: source of wealth and source of funds, senior management approval, tighter monitoring thresholds, yearly review.'
      : rating === 'MEDIUM' ? 'Medium risk: full identification and verification of the customer and its beneficial owners, standard monitoring.'
      : 'Low risk: the lightest treatment the law allows. The customer is still identified, screened against sanctions lists and monitored.';
  }
  render();
});
