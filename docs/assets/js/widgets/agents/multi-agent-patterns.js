/* Pattern calculator: one task shape, eight patterns. Message flow as SVG, tokens / time / success from stated formulas. */
(function () {
  function style(el) {
    if (document.getElementById('w-agma-style')) return;
    document.head.append(el('style', { id: 'w-agma-style', text: `
.w-agma .cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:12px;margin:10px 0 12px}
.w-agma .box{border:1px solid var(--border);border-radius:10px;background:var(--surface-2);padding:10px 12px;min-width:0}
.w-agma .row{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(80px,1fr) 52px;gap:8px;align-items:center;font-size:12.8px;color:var(--text-2);margin:5px 0}
.w-agma .row input{width:100%;min-width:0}
.w-agma .row b{font-family:var(--mono);font-size:12px;text-align:right;color:var(--text)}
.w-agma .dep{display:flex;gap:8px;align-items:center;font-size:12.8px;color:var(--text-2);margin-top:8px}
.w-agma .nd{fill:var(--surface);stroke:var(--border);stroke-width:1.5}
.w-agma .nd.code{stroke-dasharray:4 3}
.w-agma .nd.on{stroke:var(--accent);stroke-width:3;fill:var(--accent-soft)}
.w-agma .ed{stroke:var(--text-3);stroke-width:1.6;fill:none}
.w-agma .ed.on{stroke:var(--accent);stroke-width:3.5}
.w-agma table{width:100%;border-collapse:collapse;font-size:12.8px;table-layout:fixed}
.w-agma th{font-size:11.5px;color:var(--text-3);font-weight:600;text-align:right;padding:4px 5px;vertical-align:bottom}
.w-agma th:first-child,.w-agma td:first-child{text-align:left;width:30%}
.w-agma td{border-top:1px solid var(--border);padding:5px;text-align:right;font-family:var(--mono);font-size:12px;color:var(--text)}
.w-agma table + .caption{margin-top:12px}
.w-agma td button{all:unset;cursor:pointer;font-family:var(--sans);font-size:12.8px;color:var(--accent);font-weight:600;overflow-wrap:anywhere}
.w-agma td button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.w-agma tr.on td{background:var(--accent-soft)}
.w-agma .good{color:var(--ok);font-weight:700} .w-agma .poor{color:var(--err);font-weight:700}
.w-agma .f{font-family:var(--mono);font-size:12px;line-height:1.6;margin-top:10px;overflow-wrap:anywhere;color:var(--text-2)}
` }));
  }
  /* input tokens of one run: history is sent again each turn; the part sent before is billed at `cache` */
  const run = (n, c, r, cache) => { const total = n * c + r * n * (n - 1) / 2, fresh = c + r * (n - 1); return { all: total, bill: fresh + (total - fresh) * cache }; };
  const PAT = {
    single: ['Single agent', 'One context, one owner. The baseline that every other row has to beat.', 'success = p^k'],
    chain: ['Prompt chain', 'Code calls one stage after the other. Each stage has a small context but knows only what the last one passed on.', 'success = p′^k · h^(k−1)'],
    router: ['Router', 'One extra turn picks a specialist, who then does all parts. It only pays off if the specialist is really better.', 'success = h · p′^k'],
    handoff: ['Handoff', 'Control moves from expert to expert with the full history. Each transfer costs a turn and can lose the thread.', 'success = p′^k · h^(k−1), history keeps growing'],
    orch: ['Orchestrator, workers', 'The lead writes one brief per part and merges short results. Workers run in parallel only if the parts are independent.', 'success = p′^k · h^k (h^2k if the parts depend on each other)'],
    hier: ['Hierarchy', 'A lead over sub-leads with three workers each. One more level of briefs and summaries.', 'success = p′^k · h^k · h^groups'],
    evalu: ['Evaluator loop', 'A second call checks the result and may send it back once. Its value is the errors it really finds.', 'success = P + (1−P)·v·P, with P = p^k'],
    vote: ['Vote of three', 'Three complete runs and a majority. Half of the errors are assumed to be shared by all three.', 'success = ½·P + ½·(3P²−2P³)']
  };
  const O = { k: 5, s: 4, p: 95, h: 97, g: 10, v: 50, c: 3000, r: 1000, cache: 10, dep: false };
  const SEC = 3, RES = 400;
  function calc(id, o) {
    const p = o.p / 100, h = o.h / 100, g = o.g / 100, v = o.v / 100, q = 1 - (1 - p) * (1 - g), k = o.k, s = o.s, ch = o.cache / 100;
    const P = p ** k, brief = o.c / 2, one = run(k * s, o.c, o.r, ch);
    const add = (...xs) => xs.reduce((a, x) => ({ all: a.all + x.all, bill: a.bill + x.bill }), { all: 0, bill: 0 }), flat = (n) => ({ all: n, bill: n }), mul = (x, n) => ({ all: x.all * n, bill: x.bill * n });
    let t, turns, ok;
    if (id === 'single') { t = one; turns = k * s; ok = P; }
    if (id === 'chain') { t = mul(run(s, brief + RES, o.r, ch), k); turns = k * s; ok = q ** k * h ** (k - 1); }
    if (id === 'router') { t = add(one, flat(brief)); turns = k * s + 1; ok = h * q ** k; }
    if (id === 'handoff') { t = run(k * s + k - 1, o.c, o.r, ch); turns = k * s + k - 1; ok = q ** k * h ** (k - 1); }
    const w = mul(run(s, brief, o.r, ch), k);
    if (id === 'orch') { t = add(w, flat(o.c), flat(o.c + k * RES)); turns = 2 + (o.dep ? k * s : s); ok = q ** k * h ** (o.dep ? 2 * k : k); }
    if (id === 'hier') { const n = Math.ceil(k / 3); t = add(w, flat(2 * o.c + n * RES), flat(n * 2 * brief + k * RES)); turns = 4 + (o.dep ? k * s : s); ok = q ** k * h ** (o.dep ? 2 * k : k) * h ** n; }
    if (id === 'evalu') { const f = (1 - P) * v; t = add(one, flat(brief + RES), mul(add(one, flat(brief + RES)), f)); turns = (k * s + 1) * (1 + f); ok = P + f * P; }
    if (id === 'vote') { t = add(mul(one, 3), flat(3 * RES + brief)); turns = k * s + 1; ok = 0.5 * P + 0.5 * (3 * P * P - 2 * P ** 3); }
    return { bill: t.bill, sec: turns * SEC, ok, per: t.bill / ok };
  }
  /* drawings: nodes [id,x,y,label,code?], edges in message order */
  function flow(id, k) {
    const n = Math.min(k, 4), cx = (i) => 40 + (n === 1 ? 160 : i * 320 / (n - 1)), A = Array.from({ length: n }, (_, i) => i);
    const more = k > 4 ? `, ${k} parts` : '';
    if (id === 'single') return [[['u', 60, 90, 'user'], ['a', 200, 90, 'agent'], ['t', 340, 90, 'tools', 1]], [['u', 'a'], ['a', 't'], ['t', 'a'], ['a', 'u']]];
    if (id === 'chain') return [[['c', 200, 30, 'your code' + more, 1], ...A.map((i) => ['s' + i, cx(i), 130, 'stage ' + (i + 1)])], A.flatMap((i) => [['c', 's' + i], ['s' + i, 'c']])];
    if (id === 'router') return [[['r', 200, 30, 'router'], ['x', 70, 130, 'spec. A'], ['y', 200, 130, 'spec. B'], ['z', 330, 130, 'spec. C']], [['r', 'y'], ['y', 'r']]];
    if (id === 'handoff') return [A.map((i) => ['s' + i, cx(i), 90, 'expert ' + (i + 1)]), A.slice(1).map((i) => ['s' + (i - 1), 's' + i])];
    if (id === 'orch') return [[['l', 200, 30, 'lead' + more], ...A.map((i) => ['s' + i, cx(i), 130, 'worker ' + (i + 1)])], [...A.map((i) => ['l', 's' + i, 'p']), ...A.map((i) => ['s' + i, 'l', 'q'])]];
    if (id === 'hier') return [[['l', 200, 20, 'lead'], ['a', 105, 85, 'sub-lead 1'], ['b', 295, 85, 'sub-lead 2'], ['w', 45, 150, 'w 1'], ['x', 140, 150, 'w 2'], ['y', 260, 150, 'w 3'], ['z', 355, 150, 'w 4']], [['l', 'a', 'p'], ['l', 'b', 'p'], ['a', 'w', 'q'], ['a', 'x', 'q'], ['b', 'y', 'q'], ['b', 'z', 'q'], ['w', 'a', 'r'], ['x', 'a', 'r'], ['y', 'b', 'r'], ['z', 'b', 'r'], ['a', 'l', 's'], ['b', 'l', 's']]];
    if (id === 'evalu') return [[['a', 90, 90, 'author'], ['e', 310, 90, 'evaluator']], [['a', 'e'], ['e', 'a'], ['a', 'e']]];
    return [[['q', 200, 25, 'question', 1], ['x', 70, 90, 'run 1'], ['y', 200, 90, 'run 2'], ['z', 330, 90, 'run 3'], ['j', 200, 155, 'majority', 1]], [['q', 'x', 'p'], ['q', 'y', 'p'], ['q', 'z', 'p'], ['x', 'j', 'q'], ['y', 'j', 'q'], ['z', 'j', 'q']]];
  }

  IA.widget('multi-agent-patterns', (root, ctx) => {
    const { el, svg, sleep, reduced } = ctx;
    style(el); root.classList.add('w-agma');
    let cur = 'orch', gen = 0;
    const fmt = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(Math.round(n));
    const range = (k, t, min, max, st, unit) => { const b = el('b'); const f = () => { b.textContent = O[k].toLocaleString('en-GB') + (unit || ''); }; const i = el('input', { type: 'range', min, max, step: st, value: O[k], 'aria-label': t }); i.addEventListener('input', () => { O[k] = +i.value; f(); draw(); }); f(); return el('label', { class: 'row' }, el('span', { text: t }), i, b); };
    const dep = el('input', { type: 'checkbox' }); dep.addEventListener('change', () => { O.dep = dep.checked; draw(); });
    const pic = el('div'), tb = el('tbody'), note = el('div', { class: 'f' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' });
    const play = el('button', { class: 'btn', type: 'button', text: 'Play the messages' });
    const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Pattern' });
    Object.entries(PAT).forEach(([k, x]) => { const b = el('button', { type: 'button', text: x[0] }); b.dataset.k = k; b.addEventListener('click', () => { cur = k; draw(); }); seg.append(b); });
    root.append(seg,
      el('div', { class: 'cols' }, el('div', { class: 'box' }, pic, el('div', { class: 'w-controls', style: { margin: '6px 0 0' } }, play, el('span', { class: 'tiny', text: 'dashed = code, solid = model' }))),
        el('div', { class: 'box' }, range('k', 'parts of the task (k)', 1, 10, 1), range('s', 'turns per part', 1, 8, 1), range('p', 'one part succeeds (p)', 80, 99, 1, '%'), range('h', 'a brief or handoff keeps what matters (h)', 80, 100, 1, '%'), range('g', 'errors avoided by a specialist', 0, 60, 5, '%'), range('v', 'evaluator finds an error (v)', 0, 100, 10, '%'), range('cache', 'price of cached input', 10, 100, 10, '%'), el('label', { class: 'dep' }, dep, 'the parts depend on each other'))),
      el('table', null, el('thead', null, el('tr', null, ['Pattern', 'tokens', 'time', 'success', 'tokens per solved'].map((t) => el('th', { text: t })))), tb), cap, note);

    let nodes = {}, edges = [];
    function picture() {
      gen++; pic.innerHTML = ''; nodes = {}; edges = [];
      const [N, E] = flow(cur, O.k), sv = svg('svg', { viewBox: '-14 0 428 180', role: 'img', 'aria-label': 'Message flow: ' + PAT[cur][0] });
      sv.append(svg('defs', {}, svg('marker', { id: 'agma-h', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' }, svg('path', { d: 'M0 0 L10 5 L0 10 z', fill: 'var(--text-3)' }))));
      const at = Object.fromEntries(N.map((n) => [n[0], n])), half = (n) => Math.max(26, n[3].length * 3.9 + 7);
      E.forEach(([a, b, grp], i) => {
        const p = at[a], q = at[b], dx = q[1] - p[1], dy = q[2] - p[2], flat = Math.abs(dy) < 5, off = flat ? 7 : 5;
        const sx = flat ? Math.sign(dx) * half(p) : (a < b ? -off : off), sy = flat ? (dx > 0 ? -off : off) : Math.sign(dy) * 16;
        const ex = flat ? -Math.sign(dx) * half(q) : (a < b ? -off : off), ey = flat ? sy : -Math.sign(dy) * 16;
        const e = svg('path', { class: 'ed', d: `M${p[1] + sx} ${p[2] + sy} L${q[1] + ex} ${q[2] + ey}`, 'marker-end': 'url(#agma-h)' });
        sv.append(e); edges.push({ e, a, b, grp: grp || String(i) });
      });
      N.forEach((n) => { const w = half(n); nodes[n[0]] = svg('rect', { class: 'nd' + (n[4] ? ' code' : ''), x: n[1] - w, y: n[2] - 16, width: 2 * w, height: 32, rx: 9 }); sv.append(nodes[n[0]], svg('text', { x: n[1], y: n[2] + 4.5, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: 'var(--text)', text: n[3] })); });
      pic.append(sv);
    }
    play.addEventListener('click', async () => {
      picture(); const g = gen, groups = [...new Set(edges.map((x) => x.grp))];
      for (const gr of groups) {
        if (g !== gen) return;
        edges.forEach((x) => x.e.setAttribute('class', 'ed' + (x.grp === gr ? ' on' : '')));
        Object.entries(nodes).forEach(([id, r]) => r.classList.toggle('on', edges.some((x) => x.grp === gr && x.b === id)));
        await sleep(reduced ? 250 : 800);
      }
      if (g === gen) { edges.forEach((x) => x.e.setAttribute('class', 'ed')); Object.values(nodes).forEach((r) => r.classList.remove('on')); }
    });
    function draw() {
      picture();
      [...seg.children].forEach((b) => { b.classList.toggle('on', b.dataset.k === cur); b.setAttribute('aria-pressed', String(b.dataset.k === cur)); });
      const R = Object.fromEntries(Object.keys(PAT).map((k) => [k, calc(k, O)])), base = R.single, best = Math.min(...Object.values(R).map((x) => x.per));
      tb.innerHTML = '';
      Object.entries(R).forEach(([k, x]) => {
        const b = el('button', { type: 'button', text: PAT[k][0] }); b.addEventListener('click', () => { cur = k; draw(); });
        const d = x.ok - base.ok;
        tb.append(el('tr', { class: k === cur ? 'on' : '' }, el('td', null, b), el('td', { text: fmt(x.bill) }), el('td', { text: Math.round(x.sec) + ' s' }), el('td', { class: d > 0.005 ? 'good' : d < -0.005 ? 'poor' : '', text: Math.round(x.ok * 100) + '%' }), el('td', { class: x.per === best ? 'good' : '', text: fmt(x.per) })));
      });
      const x = R[cur], pct = (a, b) => { const v = Math.round((a / b - 1) * 100); return v === 0 ? 'the same' : Math.abs(v) + '% ' + (v > 0 ? 'more' : 'less'); }, dp = Math.round(x.ok * 100) - Math.round(base.ok * 100);
      cap.innerHTML = '';
      cap.append(el('div', { class: 't', html: `<b>${PAT[cur][0]}.</b> ${PAT[cur][1]}` + (cur === 'single' ? '' : ` Compared with one agent: tokens ${pct(x.bill, base.bill)}, time ${pct(x.sec, base.sec)}, success ${dp === 0 ? 'unchanged' : (dp > 0 ? '+' : '−') + Math.abs(dp) + ' points'}.`) }));
      note.innerHTML = `<b>Illustrative model.</b> ${PAT[cur][2]}. P = p^k. p′ = 1 − (1−p)·(1−errors avoided). Input of a run with n turns: n·c + r·n(n−1)/2, with c = 3,000 (briefs 1,500), r = 1,000, results 400 tokens. Repeated input is billed at the cached price. One turn takes 3 s, and parallel workers count once. Output tokens, retries and cache writes are ignored, errors are independent except in the vote, and the evaluator never rejects a correct result. The drawing shows at most four parts.`;
    }
    draw();
  });
})();
