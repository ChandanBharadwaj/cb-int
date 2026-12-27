/* Alarm storm to one incident: click an element to break it, toggle correlation and proactive notice, compare tickets and calls. */
IA.widget('tel-care-assurance', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-tca-style')) document.head.append(el('style', { id: 'w-tca-style', html: `
.w-tca-svg { max-width: 620px; margin: 0 auto; }
.w-tca-svg text { font-size: 10px; fill: var(--text); text-anchor: middle; pointer-events: none; }
.w-tca-svg text.sub { font-size: 8px; fill: var(--text-3); }
.w-tca-svg line { stroke: var(--border); stroke-width: 1.4; }
.w-tca-svg line.bad { stroke: var(--err); stroke-dasharray: 4 3; }
.w-tca-svg g.n { cursor: pointer; }
.w-tca-svg g.n rect { fill: var(--surface-2); stroke: var(--border); stroke-width: 1.2; }
.w-tca-svg g.n:hover rect, .w-tca-svg g.n:focus-visible rect { stroke: var(--accent); }
.w-tca-svg g.n:focus { outline: none; }
.w-tca-svg g.n:focus-visible rect { stroke-width: 2.4; }
.w-tca-svg g.n.down rect { stroke: var(--err); }
.w-tca-svg g.n.root rect { stroke: var(--err); stroke-width: 2.8; }
.w-tca-svg g.n.quiet rect { stroke-dasharray: 3 2; }
.w-tca-svg circle { fill: var(--err); }
.w-tca-svg .bdg { font-size: 7.5px; fill: var(--surface); font-weight: 700; }
.w-tca-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; margin-top: 10px; }
.w-tca-k { border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px; background: var(--surface-2); }
.w-tca-k b { display: block; font-family: var(--mono); font-size: 18px; color: var(--text); }
.w-tca-k span { font-size: 12px; color: var(--text-3); }
.w-tca-k.hot b { color: var(--err); } .w-tca-k.good b { color: var(--ok); }
` }));
  const W = 54, H = 26, ALARMS = 3, CALL = 0.20, CALL_NOTICE = 0.05, AHT = 6;
  // id: [x, y, label, parent, customers connected directly]
  const N = {
    H: [153, 14, 'Hub', null, 0],
    A1: [31, 72, 'Ring A', 'H', 0], A2: [153, 72, 'Ring B', 'H', 0], A3: [275, 72, 'Ring C', 'H', 0],
    S1: [2, 132, 'Site 1', 'A1', 900], S2: [31, 164, 'Site 2', 'A1', 1400], S3: [60, 132, 'Site 3', 'A1', 700],
    S4: [124, 132, 'Site 4', 'A2', 1100], S5: [153, 164, 'Site 5', 'A2', 600], S6: [182, 132, 'Site 6', 'A2', 1300],
    S7: [246, 132, 'Site 7', 'A3', 800], S8: [275, 164, 'Site 8', 'A3', 1200], S9: [304, 132, 'Site 9', 'A3', 1000]
  };
  let broken = 'A1', corr = false, notice = false;
  const below = (id) => Object.keys(N).filter((k) => { for (let p = k; p; p = N[p][3]) if (p === id) return true; return false; });
  const pic = el('div'), tiles = el('div', { class: 'w-tca-g' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function toggle(label, get, set) {
    const b = el('button', { class: 'btn', 'aria-pressed': String(get()) });
    const paint = () => { b.textContent = label + ': ' + (get() ? 'on' : 'off'); b.classList.toggle('primary', get()); b.setAttribute('aria-pressed', String(get())); };
    b.addEventListener('click', () => { set(!get()); paint(); draw(); }); paint(); return b;
  }
  const bc = toggle('Correlation', () => corr, (v) => { corr = v; });
  const bn = toggle('Proactive notice', () => notice, (v) => { notice = v; });
  const fix = el('button', { class: 'btn', text: '↺ Repair all', onclick: () => { broken = null; draw(); } });
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'w-controls' }, bc, bn, fix, el('span', { class: 'tiny', text: 'Click the hub, a ring or a site to break it.' })),
    pic, tiles,
    el('div', { class: 'tiny', style: { marginTop: '8px' }, text: `Assumptions: every element without service raises ${ALARMS} alarms; ${CALL * 100}% of affected customers call in the first hour, ${CALL_NOTICE * 100}% if they were told first; ${AHT} minutes a call. Real rates vary; measure your own.` })), cap);

  function draw(focus) {
    const down = broken ? below(broken) : [];
    const s = svg('svg', { viewBox: '0 0 360 196', class: 'w-tca-svg', role: 'group', 'aria-label': 'Network tree: one hub, three rings, nine sites' });
    Object.entries(N).forEach(([id, [x, y, , p]]) => {
      if (!p) return;
      s.append(svg('line', { x1: N[p][0] + W / 2, y1: N[p][1] + H, x2: x + W / 2, y2: y, class: down.includes(id) ? 'bad' : '' }));
    });
    Object.entries(N).forEach(([id, [x, y, label, , cust]]) => {
      const isDown = down.includes(id), isRoot = id === broken;
      const g = svg('g', { class: 'n' + (isDown ? ' down' : '') + (isRoot ? ' root' : '') + (isDown && !isRoot && corr ? ' quiet' : ''), tabindex: 0, role: 'button', 'data-id': id, 'aria-label': 'Break ' + label + (cust ? ', ' + cust + ' customers' : '') + (isDown ? ', currently without service' : '') });
      g.append(svg('rect', { x, y, width: W, height: H, rx: 6 }), svg('text', { x: x + W / 2, y: y + (cust ? 11.5 : 16.5), text: label }));
      if (cust) g.append(svg('text', { x: x + W / 2, y: y + 21.5, class: 'sub', text: cust.toLocaleString('en-US') + ' cust.' }));
      if (isDown && (isRoot || !corr)) g.append(svg('circle', { cx: x + W - 1, cy: y + 1, r: 6.5 }), svg('text', { x: x + W - 1, y: y + 3.8, class: 'bdg', text: isRoot && corr ? '!' : ALARMS }));
      const go = () => { broken = id; draw(id); };
      g.addEventListener('click', go);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      s.append(g);
    });
    pic.innerHTML = ''; pic.append(s);
    if (focus) { const t = s.querySelector(`[data-id="${focus}"]`); if (t) t.focus({ preventScroll: true }); }

    const alarms = down.length * ALARMS, tickets = !broken ? 0 : corr ? 1 : down.length;
    const cust = down.reduce((n, k) => n + N[k][4], 0);
    const told = notice && corr && broken;
    const calls = Math.round(cust * (told ? CALL_NOTICE : CALL)), hours = Math.round(calls * AHT / 60);
    const tile = (v, l, c) => el('div', { class: 'w-tca-k' + (c ? ' ' + c : '') }, el('b', { text: v }), el('span', { text: l }));
    tiles.innerHTML = '';
    tiles.append(tile(alarms, 'raw alarms'), tile(tickets, tickets === 1 ? 'ticket opened' : 'tickets opened', tickets > 1 ? 'hot' : broken ? 'good' : ''),
      tile(cust.toLocaleString('en-US'), 'customers affected'), tile(calls.toLocaleString('en-US'), 'calls in the first hour', told ? 'good' : calls > 0 ? 'hot' : ''),
      tile(hours + ' h', 'agent time for them'));
    const name = broken && N[broken][2];
    let t;
    if (!broken) t = 'All elements are up: no alarms, no calls. Click an element to break it.';
    else if (!corr && down.length === 1) t = `${name} failed and nothing hangs below it. One element, one ticket: here correlation changes nothing. Break a ring or the hub to see a storm.`;
    else if (!corr) t = `${name} failed, and ${down.length - 1} healthy elements below it also lost their link. All ${down.length} raise alarms, so ${down.length} tickets open and engineers may be sent to sites that are fine.` + (notice ? ' Notice is on, but without a parent incident nobody can say which customers to tell, so it does nothing.' : ' Switch correlation on.');
    else if (!notice) t = `Climbing from each alarm to the highest failed parent always ends at ${name}: one incident, with the other alarms attached as symptoms. The affected list is now known: ${cust.toLocaleString('en-US')} customers. They still have not been told, so many will call.`;
    else t = `One incident at ${name}, ${cust.toLocaleString('en-US')} affected customers found from the topology, each told before calling. Under these assumptions calls fall from ${Math.round(cust * CALL).toLocaleString('en-US')} to ${calls.toLocaleString('en-US')}. Correlation made this possible: no root cause, no list.`;
    cap.firstChild.textContent = t;
  }
  draw();
});
