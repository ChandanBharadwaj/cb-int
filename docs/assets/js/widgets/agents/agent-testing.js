/* Release gate explorer. Model of the world: a share `fix` of the tasks gives the same result in every trial, the rest is a coin per trial.
   Then: pass^k = fix*p + (1-fix)*p^k, and the variances below are exact for that model. The curves use the normal approximation. */
IA.widget('agent-testing', (root, ctx) => {
  const { el, svg, clamp } = ctx;
  if (!document.getElementById('w-atst-style')) document.head.append(el('style', { id: 'w-atst-style', html: `
.w-atst-s { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 6px 18px; } .w-atst-s label { font-size: 12.5px; color: var(--text-2); display: block; } .w-atst-s b { color: var(--text); font-family: var(--mono); font-weight: 600; float: right; }
.w-atst-c { margin: 10px 0 2px; } .w-atst-c text { font-size: 11px; fill: var(--text-3); }
.w-atst-t { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin: 10px 0; } .w-atst-t > div { border: 1px solid var(--border); border-radius: 11px; padding: 8px 11px; background: var(--surface); } .w-atst-t b { display: block; font-size: 19px; color: var(--text); font-family: var(--mono); font-weight: 600; } .w-atst-t span { display: block; line-height: 1.35; margin-top: 2px; font-size: 12px; color: var(--text-3); }
.w-atst-g { width: 100%; border-collapse: collapse; font-size: 13px; } .w-atst-g th, .w-atst-g td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--border); color: var(--text-2); font-weight: 400; } .w-atst-g th { font-size: 11.5px; color: var(--text-3); } .w-atst-g td + td { font-family: var(--mono); color: var(--text); }
.w-atst-k { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12px; color: var(--text-2); } .w-atst-k i { display: inline-block; width: 18px; border-top: 3px solid; margin-right: 5px; vertical-align: 3px; }
` }));
  const S = { p: 85, d: -5, n: 60, r: 2, k: 3, fix: 50, pair: true }, Q = 1.6449, B80 = 0.8416;
  const phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), y = 1 - 0.3989422804 * Math.exp(-z * z / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return z >= 0 ? y : 1 - y; };
  function calc() {
    const a = S.p / 100, b = clamp(a + S.d / 100, 0.01, 0.99), d = b - a, f = S.fix / 100, va = a * (1 - a), vb = b * (1 - b);
    const v1 = S.pair ? f * (Math.abs(d) - d * d) + (1 - f) * (va + vb) / S.r : (va + vb) * (f + (1 - f) / S.r);
    const v0 = S.pair ? (1 - f) * 2 * va / S.r : 2 * va * (f + (1 - f) / S.r);
    const se0 = Math.sqrt(v0 / S.n), se1 = Math.sqrt(v1 / S.n), cut = Q * se0;
    const ne = S.n / (f + (1 - f) / S.r), z = 1.96, mid = (a + z * z / (2 * ne)) / (1 + z * z / ne), half = z * Math.sqrt(va / ne + z * z / (4 * ne * ne)) / (1 + z * z / ne);
    const power = d === 0 ? null : phi((Math.abs(d) - cut) / se1), need = d === 0 ? null : Math.ceil((Q * Math.sqrt(v0) + B80 * Math.sqrt(v1)) ** 2 / (d * d));
    return { a, b, d, f, se0, se1, cut, lo: mid - half, hi: mid + half, power, need, block: phi((-cut - d) / se1), naive: d === 0 ? 0.5 : phi(-d / se1), all: f * a + (1 - f) * a ** S.k, any: f * a + (1 - f) * (1 - (1 - a) ** S.k) };
  }
  let seed = 20261227, runs = [];
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function once(c) {
    let sum = 0;
    const one = (p, u, fixed) => { if (fixed) return u < p ? 1 : 0; let s = 0; for (let j = 0; j < S.r; j++) s += rnd() < p; return s / S.r; };
    for (let i = 0; i < S.n; i++) { const fx = rnd() < c.f, u = rnd(); sum += S.pair ? one(c.b, u, fx) - one(c.a, u, fx) : one(c.b, rnd(), rnd() < c.f) - one(c.a, u, fx); }
    return sum / S.n;
  }
  const pc = (x) => (x > 0.995 ? '>99' : x < 0.005 ? '<1' : Math.round(x * 100)) + '%', sg = (x) => (x > 0 ? '+' : '') + (x * 100).toFixed(1);
  const sl = {}; const slider = (key, label, min, max, step, show) => { const v = el('b'), i = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label }); i.addEventListener('input', () => { S[key] = +i.value; runs = []; draw(); }); sl[key] = () => { i.value = S[key]; v.textContent = show(S[key]); }; return el('label', {}, label, v, i); };
  const pair = el('div', { class: 'seg', role: 'group', 'aria-label': 'Tasks for the two versions' }); [[true, 'Same tasks for both'], [false, 'Different tasks']].forEach(([v, t]) => { const b = el('button', { type: 'button', text: t }); b.addEventListener('click', () => { S.pair = v; runs = []; draw(); }); b.sync = () => { b.classList.toggle('on', S.pair === v); b.setAttribute('aria-pressed', S.pair === v); }; pair.append(b); });
  const pic = el('div', { class: 'w-atst-c' }), tiles = el('div', { class: 'w-atst-t' }), tab = el('table', { class: 'w-atst-g' }), note = el('span', { class: 'tiny' });
  const go = (m) => () => { const c = calc(); for (let i = 0; i < m; i++) runs.push(once(c)); if (runs.length > 400) runs = runs.slice(-400); draw(); };
  const b1 = el('button', { type: 'button', class: 'btn primary', text: 'Run the eval' }), b2 = el('button', { type: 'button', class: 'btn', text: 'Run it 100 times' }), b3 = el('button', { type: 'button', class: 'btn', text: 'Use enough tasks' });
  b1.addEventListener('click', go(1)); b2.addEventListener('click', go(100)); b3.addEventListener('click', () => { const c = calc(); if (c.need) S.n = clamp(Math.ceil(c.need / 10) * 10, 10, 1000); runs = []; draw(); });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Move the sliders. The first two are the truth that you never see in practice. Then press “Run the eval” several times.' }),
    el('div', { class: 'w-atst-s' }, slider('p', 'True rate of the old version', 50, 98, 1, (v) => v + '%'), slider('d', 'True change in the new version', -20, 10, 1, (v) => (v > 0 ? '+' : '') + v + ' points'), slider('n', 'Tasks', 10, 1000, 10, (v) => v), slider('r', 'Trials per task', 1, 10, 1, (v) => v), slider('fix', 'Tasks that always give the same result', 0, 90, 10, (v) => v + '%'), slider('k', 'k for pass^k', 1, 10, 1, (v) => v)),
    el('div', { style: { margin: '8px 0' } }, pair), tiles, pic, el('div', { class: 'w-atst-k' }, el('span', { html: '<i style="border-color:var(--text-3)"></i>nothing changed' }), el('span', { html: '<i style="border-color:var(--accent)"></i>your true change' }), el('span', { html: '<i style="border-color:var(--err);border-top-style:dashed"></i>border of the gate' })),
    el('div', { class: 'w-controls', style: { margin: '10px 0' } }, b1, b2, b3, note), tab), cap);
  let lastW = 0;
  function draw() {
    Object.values(sl).forEach((f) => f()); [...pair.children].forEach((b) => b.sync());
    const c = calc();
    tiles.innerHTML = '';
    [[`${Math.round(c.lo * 100)} to ${Math.round(c.hi * 100)}%`, `95% interval for the old version when it scores ${S.p}%`], [(c.all * 100).toFixed(0) + '%', `pass^${S.k}: all ${S.k} attempts succeed`], [(c.any * 100).toFixed(0) + '%', `pass@${S.k}: at least one succeeds`], [(2 * S.n * S.r).toLocaleString('en-US'), 'trials to pay for (both versions)']].forEach(([v, l]) => tiles.append(el('div', {}, el('b', { text: v }), el('span', { text: l }))));
    const W = clamp(Math.round(root.clientWidth || 640) - 36, 300, 900), H = 190, base = 150, R = Math.max(0.03, Math.abs(c.d) + 3.2 * Math.max(c.se0, c.se1)); lastW = root.clientWidth;
    const X = (v) => (v + R) / (2 * R) * W, top = 1 / Math.min(c.se0, c.se1), Y = (v) => base - v / top * 125;
    const dens = (m, s) => { let p = ''; for (let i = 0; i <= 120; i++) { const v = -R + 2 * R * i / 120; p += (i ? 'L' : 'M') + X(v).toFixed(1) + ' ' + Y(Math.exp(-0.5 * ((v - m) / s) ** 2) / s).toFixed(1); } return p; };
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Distribution of the measured difference with and without a real change' });
    s.append(svg('rect', { x: 0, y: 14, width: Math.max(0, X(-c.cut)), height: base - 14, fill: 'var(--err)', opacity: 0.08 }), svg('line', { x1: 0, y1: base, x2: W, y2: base, stroke: 'var(--border)' }), svg('path', { d: dens(0, c.se0), fill: 'none', stroke: 'var(--text-3)', 'stroke-width': 2 }));
    if (c.d) s.append(svg('path', { d: dens(c.d, c.se1), fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5 }));
    s.append(svg('line', { x1: X(-c.cut), y1: 14, x2: X(-c.cut), y2: base, stroke: 'var(--err)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }), svg('text', { x: Math.max(4, X(-c.cut) - 5), y: 11, 'text-anchor': X(-c.cut) > 60 ? 'end' : 'start', text: 'BLOCK' }));
    const step = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5].find((q) => 2 * R / q <= 8) || 0.5;
    for (let v = Math.ceil(-R / step) * step; v <= R + 1e-9; v += step) { const x = X(v); if (x > 14 && x < W - 14) s.append(svg('text', { x, y: base + 34, 'text-anchor': 'middle', text: (v > 1e-9 ? '+' : '') + Math.round(v * 100) })); }
    runs.forEach((v, i) => s.append(svg('circle', { cx: X(clamp(v, -R, R)), cy: base + 6 + (i * 7) % 15, r: i === runs.length - 1 ? 4.5 : 2.4, fill: v < -c.cut ? 'var(--err)' : 'var(--accent)', opacity: i === runs.length - 1 ? 1 : 0.45 })));
    pic.innerHTML = ''; pic.append(s, el('div', { class: 'tiny', style: { textAlign: 'center' }, text: 'Measured difference, new minus old, in points. Each dot is one complete eval.' }));
    const m = runs.length, share = (f) => (m >= 20 ? ' (drawn: ' + Math.round(runs.filter(f).length / m * 100) + '%)' : '');
    tab.innerHTML = '';
    tab.append(el('tr', {}, el('th', { text: 'Rule' }), el('th', { text: 'Blocks although nothing changed' }), el('th', { text: 'Blocks with your true change' })),
      el('tr', {}, el('td', { text: '“Lower score blocks”' }), el('td', { text: 'about 50%' }), el('td', { text: pc(c.naive) + share((v) => v < 0) })),
      el('tr', {}, el('td', { text: 'Difference beyond the red line' }), el('td', { text: '5%' }), el('td', { text: pc(c.block) + share((v) => v < -c.cut) })));
    note.textContent = m ? `Last eval: ${sg(runs[m - 1])} points, ${runs[m - 1] < -c.cut ? 'blocked' : 'not blocked'}. ${m} drawn.` : '';
    b3.disabled = !c.need || S.d >= 0 || c.need > 1000;
    let msg, k;
    if (S.d === 0) { k = ''; msg = `Nothing changed, and still the measured difference moves by about ±${(1.96 * c.se0 * 100).toFixed(1)} points. A rule that blocks every lower score would stop every second harmless release.`; }
    else if (S.d > 0) { k = c.power >= 0.8 ? 'ok' : 'warn'; msg = `The new version really is better by ${S.d} points. You would be able to prove it in ${pc(c.power)} of the evals. ${c.power < 0.8 ? `For 80% you need about ${c.need} tasks.` : 'That is a useful experiment.'}`; }
    else { k = c.power >= 0.8 ? 'ok' : c.power >= 0.5 ? 'warn' : 'err'; msg = `A true loss of ${-S.d} points is found in ${pc(c.power)} of the evals. ` + (c.power >= 0.8 ? 'This gate can tell the two versions apart.' : `The two curves overlap too much. For 80% you need about ${c.need.toLocaleString('en-US')} tasks with ${S.r} trial${S.r > 1 ? 's' : ''} each.` + (S.pair ? '' : ' With the same tasks for both versions you need fewer.')); }
    cap.className = 'caption ' + k; cap.firstChild.textContent = msg;
  }
  if (window.ResizeObserver) new ResizeObserver(() => { if (Math.abs((root.clientWidth || 0) - lastW) > 8) draw(); }).observe(root);
  draw();
});
