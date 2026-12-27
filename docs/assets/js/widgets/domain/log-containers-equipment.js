/* Empty repositioning planner: allocate surplus empties to deficit ports, compare with cheapest-lane-first and the true optimum. */
IA.widget('log-containers-equipment', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-lce-style')) document.head.append(el('style', { id: 'w-lce-style', html: `
.w-lce-lane { display: grid; grid-template-columns: 1fr auto; gap: 4px 10px; align-items: center; border-top: 1px solid var(--border); padding: 6px 2px; font-size: 13px; }
.w-lce-lane .tiny { display: block; }
.w-lce-step { display: inline-flex; align-items: center; gap: 6px; font-family: var(--mono); }
.w-lce-step b { min-width: 34px; text-align: center; font-size: 15px; }
.w-lce-step .btn { padding: 2px 11px; font-size: 15px; }
.w-lce-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(255px, 1fr)); gap: 12px; }
.w-lce-card { border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); padding: 9px 11px; }
.w-lce-card h4 { margin: 0 0 4px; font-size: 14px; display: flex; justify-content: space-between; gap: 8px; }
.w-lce-card h4 span { font-family: var(--mono); font-weight: 400; font-size: 12px; color: var(--text-3); }
.w-lce-def { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 12px 0; }
.w-lce-def > div { font-size: 12px; min-width: 0; color: var(--text-3); }
.w-lce-def b { color: var(--text); font-size: 12.5px; }
.w-lce-bar { display: flex; height: 16px; border-radius: 6px; overflow: hidden; border: 1px solid var(--border); background: var(--surface); margin: 3px 0; }
.w-lce-bar i { display: block; height: 100%; } .w-lce-bar .r { background: var(--accent); } .w-lce-bar .l { background: var(--accent-2); } .w-lce-bar .x { background: var(--err); opacity: .55; }
.w-lce-cmp { display: grid; grid-template-columns: 112px 1fr 74px; gap: 5px 8px; align-items: center; font-size: 12.5px; margin-top: 10px; }
.w-lce-cmp .b { height: 13px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 6px; overflow: hidden; }
.w-lce-cmp .b i { display: block; height: 100%; background: var(--text-3); } .w-lce-cmp .b.me i { background: var(--accent); } .w-lce-cmp .b.ok i { background: var(--ok); }
.w-lce-cmp span.n { font-family: var(--mono); text-align: right; }
` }));
  const S = [['Rotterdam', 400], ['Los Angeles', 400]], D = [['Shanghai', 400], ['Ho Chi Minh City', 200], ['Santos', 300]];
  const C = [[260, 250, 280], [270, 290, 520]], N = 100;            // cost per box, step size
  let X, lease = 600, how = 'yours';
  const fmt = (n) => n.toLocaleString('en-US');
  const sum = (a) => a.reduce((s, v) => s + v, 0);
  const got = (x, j) => x[0][j] + x[1][j];
  const cost = (x) => sum(x.map((r, i) => sum(r.map((q, j) => q * C[i][j])))) + lease * sum(D.map((d, j) => d[1] - got(x, j)));
  const zero = () => [[0, 0, 0], [0, 0, 0]];
  function greedy() {                                              // cheapest lane first, whatever it does to the rest
    const x = zero(), lanes = [];
    C.forEach((r, i) => r.forEach((c, j) => lanes.push([c, i, j])));
    lanes.sort((a, b) => a[0] - b[0]);
    for (const [c, i, j] of lanes) if (c < lease) x[i][j] = Math.min(S[i][1] - sum(x[i]), D[j][1] - got(x, j));
    return x;
  }
  function best() {                                                // small enough to try every plan in steps of 100
    let b = zero(), bc = cost(b);
    const rows = [0, 1].map((i) => { const o = []; for (let p = 0; p <= D[0][1]; p += N) for (let q = 0; q <= D[1][1]; q += N) for (let r = 0; r <= D[2][1]; r += N) if (p + q + r <= S[i][1]) o.push([p, q, r]); return o; });
    for (const r0 of rows[0]) for (const r1 of rows[1]) {
      if (D.some((d, j) => r0[j] + r1[j] > d[1])) continue;
      const c = cost([r0, r1]); if (c < bc) { bc = c; b = [[...r0], [...r1]]; }
    }
    return b;
  }
  const lanes = el('div', { class: 'w-lce-cols' }), def = el('div', { class: 'w-lce-def' }), cmp = el('div', { class: 'w-lce-cmp' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const rng = el('input', { type: 'range', min: '200', max: '800', step: '50', value: '600', 'aria-label': 'Lease price per box' }), rv = el('b');
  rng.addEventListener('input', () => { lease = +rng.value; if (how === 'greedy') X = greedy(); if (how === 'best') X = best(); draw(); });
  const btn = (t, f, c = '') => el('button', { class: 'btn ' + c, text: t, onclick: f });
  const set = (h, x) => { how = h; X = x; draw(); };
  const ctl = el('div', { class: 'w-controls' }, btn('Clear', () => set('yours', zero())), btn('Cheapest lane first', () => set('greedy', greedy())), btn('Show the optimum', () => set('best', best()), 'primary'),
    el('label', {}, 'Lease price per box ', rng, rv));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Press − and + to send 100 boxes at a time. Try to beat “cheapest lane first” before you look at the optimum.' }), ctl, lanes, def, cmp), cap);
  // build lane controls once so keyboard focus stays on the button that was pressed
  const ui = [];
  S.forEach(([n], i) => {
    const left = el('span'), card = el('div', { class: 'w-lce-card' }, el('h4', {}, 'From ' + n, left));
    D.forEach(([m], j) => {
      const q = el('b'), minus = btn('−', () => { how = 'yours'; X[i][j] -= N; draw(); }), plus = btn('+', () => { how = 'yours'; X[i][j] += N; draw(); });
      minus.setAttribute('aria-label', `Fewer boxes ${n} to ${m}`); plus.setAttribute('aria-label', `More boxes ${n} to ${m}`);
      card.append(el('div', { class: 'w-lce-lane' }, el('div', {}, 'to ' + m, el('span', { class: 'tiny', text: '$' + C[i][j] + ' per box' })), el('div', { class: 'w-lce-step' }, minus, q, plus)));
      ui.push({ i, j, q, minus, plus });
    });
    lanes.append(card); ui[ui.length - 1].left = left;
  });
  function draw() {
    rv.textContent = '$' + lease;
    ui.forEach((u) => {
      const room = S[u.i][1] - sum(X[u.i]);
      u.q.textContent = X[u.i][u.j]; u.minus.disabled = X[u.i][u.j] === 0; u.plus.disabled = room === 0 || got(X, u.j) >= D[u.j][1];
      if (u.left) u.left.textContent = room + ' of ' + S[u.i][1] + ' left';
    });
    def.innerHTML = '';
    D.forEach(([m, need], j) => {
      const g = got(X, j), w = (v) => ({ width: 100 * v / need + '%' });
      def.append(el('div', {}, el('b', { text: m }), el('div', { class: 'w-lce-bar', role: 'img', 'aria-label': `${m}: ${g} sent, ${need - g} leased` }, el('i', { class: 'r', style: w(X[0][j]) }), el('i', { class: 'l', style: w(X[1][j]) }), el('i', { class: 'x', style: w(need - g) })), `${g} of ${need}, lease ${need - g}`));
    });
    const cs = [['Your plan', cost(X), 'me'], ['Cheapest first', cost(greedy()), ''], ['Optimum', cost(best()), 'ok']], mx = Math.max(...cs.map((c) => c[1]));
    cmp.innerHTML = '';
    cs.forEach(([l, c, k]) => cmp.append(el('span', { text: l }), el('div', { class: 'b ' + k }, el('i', { style: { width: 100 * c / mx + '%' } })), el('span', { class: 'n', text: '$' + fmt(c) })));
    const mine = cs[0][1], opt = cs[2][1], gr = cs[1][1], unused = sum(S.map((s, i) => s[1] - sum(X[i])));
    let t = `You ship ${fmt(sum(X.map(sum)))} boxes and lease ${sum(D.map((d, j) => d[1] - got(X, j)))}. Cost: $${fmt(mine)}. `;
    if (mine === opt) t += 'No plan is cheaper. ' + (unused ? `${unused} surplus boxes stay where they are, because at $${lease} a leased box is cheaper than the lanes that remain. ` : '') + (gr > opt ? `The cheapest-first habit costs $${fmt(gr - opt)} more: it fills Rotterdam’s cheapest lanes, so Santos has to live on leased boxes or on the expensive lane from Los Angeles.` : 'At this price the simple habit happens to find it too.');
    else t += `The best plan is $${fmt(mine - opt)} cheaper. ` + (how === 'greedy' ? 'Each lane looked right on its own, but Rotterdam is the only port near Santos in cost, and its boxes went to Asia.' : 'Ask for each surplus port: which deficit can only this port serve cheaply?');
    cap.className = 'caption ' + (mine === opt ? 'ok' : 'warn');
    cap.firstChild.textContent = t;
  }
  X = greedy(); how = 'greedy'; draw();
});
