/* Search ranking playground: relevance / margin / stock weights, a relevance floor, and an illustrative buyer model. */
IA.widget('ret-ecommerce-search', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-res-style')) document.head.append(el('style', { id: 'w-res-style', html: `
.w-res-q { font-family: var(--mono); font-size: 13px; border: 1px solid var(--border); border-radius: 10px; padding: 7px 10px; background: var(--surface-2); margin-bottom: 10px; color: var(--text); }
.w-res-ctl { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 6px 14px; margin: 10px 0; }
.w-res-ctl label { font-size: 12.5px; color: var(--text-3); display: block; }
.w-res-ctl b { font-family: var(--mono); color: var(--text); }
.w-res-ctl input { width: 100%; }
.w-res-list { display: grid; gap: 5px; margin: 10px 0; }
.w-res-row { display: grid; grid-template-columns: 26px 1fr 74px; gap: 8px; align-items: center; border: 1px solid var(--border); border-radius: 10px; padding: 6px 9px; background: var(--surface-2); }
.w-res-row .p { font-family: var(--mono); font-weight: 700; color: var(--accent); text-align: center; }
.w-res-row .n { font-size: 13px; color: var(--text); min-width: 0; }
.w-res-row .m { display: block; font-size: 11.5px; color: var(--text-3); }
.w-res-row .m em { font-style: normal; color: var(--err); }
.w-res-row .s { font-family: var(--mono); font-size: 11.5px; color: var(--text-3); text-align: right; }
.w-res-row .s b { display: block; font-size: 13px; color: var(--text); }
.w-res-row.cut { opacity: .5; border-style: dashed; }
.w-res-bar { display: flex; height: 5px; border-radius: 3px; overflow: hidden; margin-top: 4px; background: var(--border); }
.w-res-bar i { display: block; height: 100%; }
.w-res-leg { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 11.5px; color: var(--text-3); }
.w-res-leg i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 4px; }
.w-res-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 8px; }
.w-res-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-res-k b { display: block; font-family: var(--mono); font-size: 16px; color: var(--text); }
` }));
  // name, relevance to the query, unit margin, stock
  const ITEMS = [
    ['Magnetic clear case', 0.95, 14, 0], ['Magnetic silicone case', 0.92, 17, 40], ['Leather case with magnet', 0.85, 30, 3],
    ['Clear case, no magnet', 0.70, 12, 200], ['Magnetic car mount', 0.45, 19, 60], ['Smart watch', 0.10, 70, 30], ['Premium headphones', 0.05, 90, 25]
  ];
  const SEEN = [1, 0.6, 0.42, 0.3, 0.22, 0.16, 0.12];           // illustrative share of searchers who look at each position
  const MAXM = 90, FLOOR = 0.3;
  const COL = ['var(--accent)', 'var(--k-ml)', 'var(--ok)'];
  let W = { r: 100, m: 0, s: 0 }, floor = false, sink = false;
  const PRE = [['Relevance only', 100, 0, 0, false, false], ['Balanced', 70, 15, 15, true, true], ['Margin greedy', 20, 80, 0, false, false]];

  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Weight presets' });
  PRE.forEach((p) => seg.append(el('button', { text: p[0], onclick: () => { W = { r: p[1], m: p[2], s: p[3] }; floor = p[4]; sink = p[5]; sync(); draw(); } })));
  const ctl = el('div', { class: 'w-res-ctl' }), inp = {}, val = {};
  [['r', 'Relevance weight'], ['m', 'Margin weight'], ['s', 'Stock weight']].forEach(([k, label]) => {
    val[k] = el('b'); inp[k] = el('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': label });
    inp[k].addEventListener('input', () => { W[k] = +inp[k].value; draw(); });
    ctl.append(el('label', {}, label + ' ', val[k], inp[k]));
  });
  const tog = el('div', { class: 'seg', role: 'group', 'aria-label': 'Rules' });
  const bFloor = el('button', { text: 'Relevance floor 0.30', onclick: () => { floor = !floor; draw(); } });
  const bSink = el('button', { text: 'Sold out goes last', onclick: () => { sink = !sink; draw(); } });
  tog.append(bFloor, bSink);
  const list = el('div', { class: 'w-res-list' }), k = el('div', { class: 'w-res-k' });
  const leg = el('div', { class: 'w-res-leg' });
  ['relevance part', 'margin part', 'stock part'].forEach((t, i) => leg.append(el('span', {}, el('i', { style: { background: COL[i] } }), t)));
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Pick a preset or move the three weights. The list and the shop’s result update at once.' }),
    el('div', { class: 'w-res-q', text: 'search: magnetic phone case' }), seg, ctl, tog, leg, list, k), cap);

  const parts = (x) => { const t = (W.r + W.m + W.s) || 1; return [W.r / t * x[1], W.m / t * x[2] / MAXM, W.s / t * Math.min(1, x[3] / 20)]; };
  const total = (x) => parts(x).reduce((a, b) => a + b, 0);
  const buys = (x) => (x[3] > 0 ? 0.10 * x[1] * x[1] : 0);       // illustrative chance that someone who looks at it buys it
  function rank() {
    const cut = ITEMS.filter((x) => floor && x[1] < FLOOR);
    const keep = ITEMS.filter((x) => !cut.includes(x));
    keep.sort((a, b) => (sink ? (a[3] === 0) - (b[3] === 0) : 0) || total(b) - total(a) || b[1] - a[1]);
    return { keep, cut };
  }
  function result(keep) {
    let orders = 0, margin = 0;
    keep.forEach((x, i) => { const o = 1000 * SEEN[i] * buys(x); orders += o; margin += o * x[2]; });
    const dcg = (l) => l.slice(0, 5).reduce((s, x, i) => s + x[1] / Math.log2(i + 2), 0);
    return { orders, margin, ndcg: dcg(keep) / dcg([...ITEMS].sort((a, b) => b[1] - a[1])) };
  }
  const base = result([...ITEMS].sort((a, b) => b[1] - a[1]));
  function sync() { ['r', 'm', 's'].forEach((x) => { inp[x].value = W[x]; }); }
  function draw() {
    const { keep, cut } = rank(), r = result(keep);
    ['r', 'm', 's'].forEach((x) => { val[x].textContent = W[x]; });
    [[bFloor, floor], [bSink, sink]].forEach(([b, on]) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    [...seg.children].forEach((b, i) => { const p = PRE[i], on = p[1] === W.r && p[2] === W.m && p[3] === W.s && p[4] === floor && p[5] === sink; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    list.innerHTML = '';
    keep.concat(cut).forEach((x, i) => {
      const isCut = i >= keep.length, p = parts(x), bar = el('span', { class: 'w-res-bar' });
      p.forEach((v, j) => bar.append(el('i', { style: { width: 100 * v + '%', background: COL[j] } })));
      const meta = el('span', { class: 'm' }, `relevance ${x[1].toFixed(2)} · margin ${x[2]}.00 · `, x[3] === 0 ? el('em', { text: 'sold out' }) : `stock ${x[3]}`);
      list.append(el('div', { class: 'w-res-row' + (isCut ? ' cut' : '') }, el('span', { class: 'p', text: isCut ? '×' : String(i + 1) }),
        el('span', { class: 'n' }, x[0], meta, bar), el('span', { class: 's' }, el('b', { text: total(x).toFixed(3) }), isCut ? 'below floor' : 'score')));
    });
    k.innerHTML = '';
    [[r.orders.toFixed(0), 'orders per 1,000 searches'], [r.margin.toFixed(0), 'margin per 1,000 searches'], [r.ndcg.toFixed(2), 'NDCG@5 (order quality)']]
      .forEach(([v, l]) => k.append(el('div', {}, el('b', { text: v }), l)));
    const d = r.margin - base.margin, first = keep[0];
    let t = `Compared with pure relevance order (margin ${base.margin.toFixed(0)}), this list earns ${Math.abs(d) < 0.5 ? 'the same' : Math.abs(d).toFixed(0) + (d > 0 ? ' more' : ' less')}. `;
    if (W.r + W.m + W.s === 0) t = 'All weights are zero, so every score is equal and the tie is broken by relevance. ';
    if (first[3] === 0) t += 'The best match is sold out and still holds the top position, the one everybody sees, so those looks earn nothing. ';
    else if (first[1] < FLOOR) t += `“${first[0]}” sits on top although it hardly fits the query: its high margin is multiplied by a chance of sale near zero. `;
    else t += `“${first[0]}” is first: it fits the query and can be sold. `;
    if (first[2] === 30 && first[3] === 3) t += 'But only 3 are left: after three sales the order must change, which is why stock has to reach the ranking quickly. ';
    t += 'The buyer model is invented for teaching: a real shop learns these numbers from logged impressions and experiments.';
    cap.firstChild.textContent = t;
  }
  sync(); draw();
});
