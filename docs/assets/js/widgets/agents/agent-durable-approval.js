/* Timeline of one claim payment: the reader adds trouble and switches protections on and off. */
(function () {
  function style(el) {
    if (document.getElementById('w-agap-style')) return;
    document.head.append(el('style', { id: 'w-agap-style', text: `
.w-agap .cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-bottom:12px}
.w-agap .box{border:1px solid var(--border);border-radius:10px;background:var(--surface-2);padding:10px 12px;min-width:0}
.w-agap .box h5{margin:0 0 8px;font-size:12.5px;color:var(--text-3)}
.w-agap .row{display:flex;gap:8px;align-items:center;font-size:13px;color:var(--text-2);margin:5px 0;flex-wrap:wrap}
.w-agap .row input[type=checkbox]{flex:none}
.w-agap .row.ck{flex-wrap:nowrap;align-items:flex-start}
.w-agap .res + .caption{margin-top:12px}
.w-agap .row input[type=range]{flex:1 1 120px;min-width:100px}
.w-agap .bar{position:relative;height:30px;border-radius:8px;background:var(--surface-2);border:1px solid var(--border);margin:2px 0 4px;overflow:hidden}
.w-agap .bar .ok{position:absolute;inset:0 auto 0 0;background:color-mix(in srgb,var(--ok) 20%,transparent)}
.w-agap .bar i{position:absolute;top:0;bottom:0;width:3px;margin-left:-1px}
.w-agap .lg{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:var(--text-3);margin-bottom:10px}
.w-agap .lg b{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.w-agap ol{list-style:none;margin:0;padding:0;border-left:2px solid var(--border)}
.w-agap li{position:relative;padding:4px 0 6px 14px;font-size:13.5px;color:var(--text);line-height:1.45}
.w-agap li::before{content:"";position:absolute;left:-6px;top:10px;width:10px;height:10px;border-radius:50%;background:var(--c,var(--text-3))}
.w-agap li .h{font-family:var(--mono);font-size:12px;color:var(--text-3);margin-right:8px}
.w-agap li .who{font-weight:700;margin-right:4px}
.w-agap .res{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0 0}
.w-agap .res div{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--surface);font-size:12px;color:var(--text-2)}
.w-agap .res b{display:block;font-size:18px;color:var(--text);overflow-wrap:anywhere}
.w-agap .res .bad{border-color:var(--err)} .w-agap .res .bad b{color:var(--err)}
.w-agap .res .good{border-color:var(--ok)} .w-agap .res .good b{color:var(--ok)}
` }));
  }
  const C = { claim: 'var(--accent-2)', agent: 'var(--accent)', person: 'var(--warn)', bank: 'var(--ok)', bad: 'var(--err)' };
  const NAME = { claim: 'Claim system', agent: 'Worker', person: 'Reviewer', bank: 'Bank' };
  const eur = (n) => n.toLocaleString('en-GB') + '.00';

  /* Pure model: settings in, events and result out. Times in hours. */
  function simulate(o) {
    const ev = [], add = (h, who, t, bad) => ev.push({ h, who, t, bad });
    const seen = new Set(); let paid = 0, count = 0; const change = !!o.change;
    let amount = 1200, version = 3, approved = null;
    const pay = (h, amt, key) => { const dup = seen.has(key); if (!dup) { seen.add(key); paid += amt; count++; } add(h, 'bank', dup ? `call with a known key: the old result is returned, no money moves` : `pays <b>${eur(amt)}</b>`, !dup && count > 1); };
    add(0, 'agent', `stores the proposal: pay ${eur(1200)}, claim version 3, valid for ${o.expiry} h. The run ends its work.`);
    const D = o.delay, X = change ? 6 : null;
    const done = (extra) => ({ ev: ev.map((e, i) => [e, i]).sort((a, b) => a[0].h - b[0].h || a[1] - b[1]).map((x) => x[0]), approved, paid, count, amount, ...extra });
    if (X != null && X <= D + 1) { amount = 700; version = 4; add(X, 'claim', `the expert report lowers the claim to ${eur(700)} (version 4)`); }
    const late = D > o.expiry;
    if (late) {
      if (o.pExpiry) {
        add(o.expiry, 'agent', 'the approval expires. The run wakes up and ends without a payment.');
        add(D, 'person', 'clicks Approve. Answer: 410, this question is closed.');
        return done({ status: 'expired' });
      }
      add(D, 'person', `clicks Approve, ${D - o.expiry} h after the expiry. Nothing checks the clock.`, true);
    } else add(D, 'person', `approves ${eur(1200)}${version !== 3 && X <= D ? '. The page shows the stored proposal and gives no hint about the new amount' : ''}`);
    approved = 1200;
    let jobs = 1;
    if (o.dbl) {
      if (o.pOnce) add(D, 'person', 'clicks again. The row lock and the vote key turn it into “already recorded”.');
      else { jobs = 2; add(D, 'person', 'clicks again. A second resume of the same run starts.', true); }
    }
    const T = D + 1;
    if (o.pFresh && version !== 3) {
      add(T, 'agent', 'compares the claim: version 4 instead of 3. The approval becomes superseded. A new question with 700.00 goes to the reviewer.');
      return done({ status: 'asked again' });
    }
    if (version !== 3) add(T, 'agent', 'uses the approved arguments without looking at the claim again', true);
    for (let j = 0; j < jobs; j++) {
      const k = (a) => (o.pKey ? 'approval:A-9' : `random-${j}-${a}`);
      pay(T, 1200, k(1));
      if (o.crash && j === 0) {
        add(T, 'agent', 'is killed before it can save “paid”', true);
        add(T + 1, 'agent', 'on another pod takes over the run and sends the payment again');
        pay(T + 1, 1200, k(2));
      }
    }
    return done({ status: 'done' });
  }

  IA.widget('agent-durable-approval', (root, ctx) => {
    const { el } = ctx;
    style(el); root.classList.add('w-agap');
    const o = { delay: 20, expiry: 48, change: true, dbl: false, crash: false, pExpiry: true, pFresh: false, pOnce: true, pKey: true };
    const inputs = {};
    const chk = (k, t) => { const i = el('input', { type: 'checkbox' }); inputs[k] = i; i.checked = o[k]; i.addEventListener('change', () => { o[k] = i.checked; draw(); }); return el('label', { class: 'row ck' }, i, el('span', { html: t })); };
    const range = (k, t, min, max, st) => { const v = el('b'); const i = el('input', { type: 'range', min, max, step: st, value: o[k], 'aria-label': t }); inputs[k] = i; i.addEventListener('input', () => { o[k] = +i.value; draw(); }); i.lab = v; return el('label', { class: 'row' }, el('span', { text: t }), i, v); };
    const preset = (t, s) => { const b = el('button', { class: 'btn', type: 'button', text: t }); b.addEventListener('click', () => { Object.assign(o, s); Object.entries(inputs).forEach(([k, i]) => { if (i.type === 'checkbox') i.checked = o[k]; else i.value = o[k]; }); draw(); }); return b; };
    const all = (v) => ({ pExpiry: v, pFresh: v, pOnce: v, pKey: v });
    const bar = el('div', { class: 'bar', role: 'img' }), list = el('ol'), res = el('div', { class: 'res' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' });
    root.append(
      el('div', { class: 'w-controls' }, preset('Everything goes wrong, no protection', { delay: 60, expiry: 48, change: true, dbl: true, crash: true, ...all(false) }), preset('Same trouble, all protections', { delay: 20, expiry: 48, change: true, dbl: true, crash: true, ...all(true) }), preset('Crash and double click only', { delay: 5, expiry: 48, change: false, dbl: true, crash: true, ...all(true) })),
      el('div', { class: 'cols' },
        el('div', { class: 'box' }, el('h5', { text: 'Trouble' }), range('delay', 'Reviewer answers after', 1, 70, 1), range('expiry', 'Approval valid for', 12, 60, 12), chk('change', 'claim amount drops from 1,200 to 700 after 6 h'), chk('dbl', 'reviewer clicks twice'), chk('crash', 'worker is killed after the bank call')),
        el('div', { class: 'box' }, el('h5', { text: 'Protections' }), chk('pExpiry', 'expiry is checked when the person decides'), chk('pFresh', 'claim version is checked again before paying'), chk('pOnce', 'one decision per approval (lock and vote key)'), chk('pKey', 'bank key derived from the approval id'))),
      bar, el('div', { class: 'lg' }, [['valid', 'color-mix(in srgb,var(--ok) 35%,transparent)'], ['claim changes', C.claim], ['decision', C.person], ['bank call', C.bank], ['0 to 72 hours', 'transparent']].map(([t, c]) => el('span', null, el('b', { style: { background: c } }), t))),
      list, res, cap);

    function draw() {
      inputs.delay.lab.textContent = o.delay + ' h'; inputs.expiry.lab.textContent = o.expiry + ' h';
      const r = simulate(o);
      bar.innerHTML = ''; bar.append(el('span', { class: 'ok', style: { width: o.expiry / 72 * 100 + '%' } }));
      r.ev.forEach((e) => { if (e.who !== 'agent') bar.append(el('i', { style: { left: e.h / 72 * 100 + '%', background: C[e.who] } })); });
      bar.setAttribute('aria-label', `Time line of 72 hours, approval valid for ${o.expiry} hours, decision after ${o.delay} hours`);
      list.innerHTML = '';
      r.ev.forEach((e) => { const li = el('li', { style: { '--c': e.bad ? C.bad : C[e.who] } }, el('span', { class: 'h', text: 'hour ' + e.h }), el('span', { class: 'who', text: NAME[e.who] + ':' }), el('span', { html: e.t })); li.style.setProperty('--c', e.bad ? C.bad : C[e.who]); list.append(li); });
      const right = r.paid === 0 ? null : r.paid === r.amount && r.count === 1 && !(o.delay > o.expiry);
      const cell = (v, t, c) => el('div', { class: c || '' }, el('b', { text: v }), t);
      res.innerHTML = '';
      res.append(cell(r.approved ? eur(r.approved) : 'nothing', 'approved'), cell(eur(r.amount), 'correct amount now'), cell(r.paid ? eur(r.paid) + (r.count > 1 ? ` (${r.count}×)` : '') : 'nothing', 'paid', right === null ? 'good' : right ? 'good' : 'bad'));
      const why = [];
      if (r.count > 1) why.push(o.dbl && !o.pOnce ? 'the second click started a second run' : 'the repeated call had a new random key');
      if (r.count > 1 && o.dbl && !o.pOnce && o.crash && !o.pKey) why.push('the restart used a new key as well');
      if (r.paid && r.amount !== 1200) why.push('nobody looked at the claim again');
      if (r.paid && o.delay > o.expiry) why.push('the approval was too old');
      cap.className = 'caption' + (right === false ? ' err' : '');
      const text = right === false ? `<b>Wrong payment:</b> ${why.join(', ')}. The person did nothing unusual. Switch on the missing protection.`
        : r.status === 'expired' ? '<b>No payment.</b> The late click is refused with a clear message, and the requester learns that the question ended.'
          : r.status === 'asked again' ? '<b>No payment yet, and that is right.</b> The approval was for 1,200.00 and version 3. The agent must not adjust the amount by itself, so it asks again.'
            : `<b>Correct:</b> one payment of ${eur(r.paid)}.${o.crash ? ' The bank was called twice, but both calls had the same key.' : ''}${o.dbl && o.pOnce ? ' The second click changed nothing.' : o.dbl ? ' Two runs reached the bank, and only the key prevented a second payment.' : ''}`;
      cap.innerHTML = ''; cap.append(el('div', { class: 't', html: text }));
    }
    draw();
  });
})();
