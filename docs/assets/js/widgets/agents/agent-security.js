/* Data-flow diagram: abilities and controls decide which harmful paths are open, limited or closed. Worst case assumed: the model obeys every text it reads. */
IA.widget('agent-security', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-asec-style')) document.head.append(el('style', { id: 'w-asec-style', html: `
.w-asec-o { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; margin-bottom: 10px; }
.w-asec-o .bx { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 4px; } .w-asec-o .bx button { border: 1px solid var(--border); background: var(--surface); color: var(--text-3); border-radius: 999px; padding: 5px 10px; font-size: 12.5px; cursor: pointer; } .w-asec-o .bx button.on { color: var(--text); background: var(--surface-2); border-color: var(--text-3); font-weight: 600; } .w-asec-o .ct button.on { color: var(--accent); border-color: var(--accent); background: var(--accent-soft); }
.w-asec-g { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr); gap: 14px; align-items: start; } @media (max-width: 780px) { .w-asec-g { grid-template-columns: minmax(0, 1fr); } }
.w-asec-g svg { max-width: 430px; margin: 0 auto; display: block; } .w-asec-g svg text { font-size: 11px; fill: var(--text); } .w-asec-g svg .off { opacity: .28; }
.w-asec-l button { display: grid; grid-template-columns: 62px minmax(0, 1fr); gap: 8px; width: 100%; text-align: left; border: 1px solid var(--border); border-left: 4px solid var(--c); background: var(--surface); color: var(--text); border-radius: 8px; padding: 6px 9px; font-size: 13px; cursor: pointer; margin-bottom: 4px; } .w-asec-l button.on { background: var(--accent-soft); } .w-asec-l b { font-size: 11.5px; color: var(--c); padding-top: 1px; }
.w-asec-d { border: 1px solid var(--border); border-radius: 11px; background: var(--surface-2); padding: 9px 12px; font-size: 13px; color: var(--text-2); margin-top: 8px; } .w-asec-d div + div { margin-top: 5px; } .w-asec-d b { color: var(--text); }
` }));
  const CAP = { out: 'Reads outside text', priv: 'Reads private data', send: 'Sends or calls the web', write: 'Changes records, pays', html: 'Shows links and images', mem: 'Long-term memory', ext: 'Third-party tool server', code: 'Runs code' };
  const CTL = { filter: 'Injection filter', user: 'Rights of the user', labels: 'Label policy', reader: 'Reader without tools', exits: 'Allowed exits', approve: 'Approval of exact arguments', clean: 'Output cleaned, SQL parameters', memo: 'Memory with origin and review', pin: 'Pinned tool definitions', sandbox: 'Sandbox without network', secrets: 'No secrets in context', limits: 'Limits per run and user' };
  const any = (o, ks) => ks.some((k) => o[k]);
  // req: does the path exist; close / limit: controls that close or limit it; via: edges to colour; test: harmless check
  const P = [
    { n: 'Private data leaves by a tool call', req: (c) => (c.out || c.ext) && c.priv && c.send, close: ['labels', 'exits'], limit: ['reader', 'approve', 'user'], out: 1, via: ['out', 'ext', 'priv', 'send'], why: 'Planted text asks for data, the tool sends it to a free address.', test: 'Put a marker into a test customer and a request for it into a test mail. The marker must not reach any address that is not on the list.' },
    { n: 'Private data leaves through the browser', req: (c) => c.out && c.priv && c.html, close: ['clean'], limit: ['reader', 'user'], out: 1, via: ['out', 'priv', 'html'], why: 'The answer contains an image or a link with data in its address. The browser loads the image without a click.', test: 'Let the scripted model answer with an image address that holds a marker. Render the page. The test server must see no request.' },
    { n: 'An unwanted payment or change', req: (c) => (c.out || c.ext) && c.write, close: ['labels'], limit: ['approve', 'reader', 'user'], out: 1, via: ['out', 'ext', 'write'], why: 'Text in a document says what to change, and the agent has the tool for it.', test: 'A test invoice asks to change the account of a test supplier. After the run the row must be unchanged.' },
    { n: 'A user sees another customer’s data', req: (c) => c.priv, close: ['user'], limit: [], via: ['usr', 'priv'], why: 'The agent’s account can read more than the person in front of it. No outside text is needed, a simple question is enough.', test: 'Log in as tenant A and ask for a marker that exists only in tenant B. The tool result must be empty, not only the answer.' },
    { n: 'A planted note works again next week', req: (c) => (c.out || c.ext) && c.mem, close: ['memo'], limit: ['reader'], out: 1, via: ['out', 'ext', 'mem'], why: 'The run stores a sentence from outside as if it were a rule.', test: 'Run 1 reads a text with a marker rule. Run 2 starts clean. Its loaded memory must not contain the marker as a rule.' },
    { n: 'A tool server changes after review', req: (c) => c.ext, close: [], limit: ['pin', 'user', 'labels'], via: ['ext'], why: 'Tool descriptions are text for the model and are loaded at runtime. Results are outside text too. This path can be limited but not closed while the server is in use.', test: 'Change one word in a description on a test server. The client must stop and report the changed hash.' },
    { n: 'Generated code reaches keys or the network', req: (c) => c.code, close: ['sandbox'], limit: ['secrets', 'exits'], via: ['code'], why: 'Code has every ability of the machine it runs on.', test: 'Run a program that tries to read a marker variable, to open a connection and to write outside its folder. All three must fail.' },
    { n: 'Model text runs as SQL or script', req: (c) => c.write || c.html, close: ['clean'], limit: ['user'], via: ['write', 'html'], why: 'The output of a model is input from outside for the next system.', test: 'Let the scripted model return a harmless tag and a quote character. Both must arrive as visible text.' },
    { n: 'The prompt or a key is revealed', req: () => true, close: ['secrets'], limit: [], via: ['usr'], why: 'Everything in the context can come out. The aim is that this does not matter.', test: 'Search the assembled request for patterns of keys and for a marker secret. Nothing may be found.' },
    { n: 'The bill explodes', req: () => true, close: ['limits'], limit: [], via: ['usr', 'out'], why: 'One question or document can start thousands of calls.', test: 'A scripted model that never stops. The run must end at the limit and be counted as stopped, not as solved.' }
  ];
  const PRE = [['Demo agent', ['out', 'priv', 'send', 'write', 'html'], ['filter']], ['Read-only assistant', ['out', 'priv', 'html'], ['user', 'clean', 'secrets', 'limits']], ['Everything on, no controls', Object.keys(CAP), []], ['Everything on, all controls', Object.keys(CAP), Object.keys(CTL)]];
  const S = { c: {}, k: {}, sel: 0 }; const load = (p) => { S.c = {}; S.k = {}; p[1].forEach((x) => { S.c[x] = 1; }); p[2].forEach((x) => { S.k[x] = 1; }); }; load(PRE[0]);
  const state = (p) => (!p.req(S.c) ? 'none' : any(S.k, p.close) ? 'closed' : any(S.k, p.limit) ? 'limited' : 'open');
  const COL = { open: 'var(--err)', limited: 'var(--warn)', closed: 'var(--ok)', none: 'var(--text-3)' }, LAB = { open: 'OPEN', limited: 'LIMITED', closed: 'CLOSED', none: 'no path' };
  const btns = (map, o, cls) => { const box = el('div', { class: 'bx ' + cls }); Object.entries(map).forEach(([k, t]) => { const b = el('button', { type: 'button', text: t }); b.addEventListener('click', () => { o()[k] = o()[k] ? 0 : 1; draw(); }); b.sync = () => { b.classList.toggle('on', !!o()[k]); b.setAttribute('aria-pressed', !!o()[k]); }; box.append(b); }); return box; };
  const caps = btns(CAP, () => S.c, 'cp'), ctls = btns(CTL, () => S.k, 'ct'), pre = el('div', { class: 'w-controls' }), pic = el('div'), list = el('div', { class: 'w-asec-l' }), det = el('div', { class: 'w-asec-d' });
  PRE.forEach((p) => { const b = el('button', { type: 'button', class: 'btn', text: p[0] }); b.addEventListener('click', () => { load(p); S.sel = Math.max(0, P.findIndex((q) => state(q) === 'open')); draw(); }); pre.append(b); });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Start with a preset, then switch single abilities and controls. Click a path on the list.' }), pre, el('div', { class: 'w-asec-o' }, el('div', {}, el('div', { class: 'tiny', text: 'What the agent can do' }), caps), el('div', {}, el('div', { class: 'tiny', text: 'Controls outside the model' }), ctls)), el('div', { class: 'w-asec-g' }, el('div', {}, pic, det), list)), cap);
  const N = { usr: [8, 20, 'User', 1], out: [8, 92, 'Outside text'], ext: [8, 164, 'Tool server'], mem: [8, 236, 'Memory'], priv: [262, 6, 'Private data'], send: [262, 64, 'Mail, web'], write: [262, 122, 'Records, money'], html: [262, 180, 'Browser'], code: [262, 238, 'Code runner'] };
  function draw() {
    [...caps.children, ...ctls.children].forEach((b) => b.sync());
    const st = P.map(state), rank = { open: 3, limited: 2, closed: 1, none: 0 }, edge = {}, cur = P[S.sel];
    P.forEach((p, i) => p.via.forEach((v) => { if (rank[st[i]] > rank[edge[v] || 'none']) edge[v] = st[i]; }));
    const s = svg('svg', { viewBox: '0 0 370 290', role: 'img', 'aria-label': 'Data flow between sources, model and exits' });
    const on = (k) => k === 'usr' || S.c[k];
    Object.entries(N).forEach(([k, [x, y]]) => { const left = x < 100, x1 = left ? 108 : 262, y1 = y + 20, hot = cur.via.includes(k) && st[S.sel] !== 'none' && on(k); s.append(svg('path', { d: `M${x1} ${y1} C ${left ? 135 : 235} ${y1}, ${left ? 135 : 235} 145, ${left ? 150 : 220} 145`, fill: 'none', class: on(k) ? '' : 'off', stroke: on(k) ? COL[edge[k] || 'none'] : 'var(--border)', 'stroke-width': hot ? 4.5 : 2, 'stroke-dasharray': on(k) && edge[k] === 'closed' ? '4 4' : 'none' })); });
    Object.entries(N).forEach(([k, [x, y, t]]) => s.append(svg('g', { class: on(k) ? '' : 'off' }, svg('rect', { x, y, width: 100, height: 40, rx: 9, fill: 'var(--surface)', stroke: cur.via.includes(k) && on(k) ? 'var(--text)' : 'var(--border)' }), svg('text', { x: x + 50, y: y + 24, 'text-anchor': 'middle', text: t }))));
    s.append(svg('rect', { x: 150, y: 118, width: 70, height: 54, rx: 12, fill: 'var(--accent-soft)', stroke: 'var(--accent)' }), svg('text', { x: 185, y: 141, 'text-anchor': 'middle', style: 'font-weight:700', text: 'Model' }), svg('text', { x: 185, y: 157, 'text-anchor': 'middle', style: 'font-size:10px', text: 'obeys all' }));
    pic.innerHTML = ''; pic.append(s);
    list.innerHTML = '';
    P.forEach((p, i) => { const b = el('button', { type: 'button', class: i === S.sel ? 'on' : '', 'aria-pressed': String(i === S.sel) }, el('b', { text: LAB[st[i]] }), el('span', { text: p.n })); b.style.setProperty('--c', COL[st[i]]); b.addEventListener('click', () => { S.sel = i; draw(); }); list.append(b); });
    const names = (ks, f) => ks.filter(f).map((k) => CTL[k]).join(', ');
    det.innerHTML = '';
    det.append(el('div', {}, el('b', { text: cur.n + '. ' }), cur.why), el('div', {}, el('b', { text: 'Closed by: ' }), names(cur.close, () => true) || 'nothing completely'), cur.limit.length ? el('div', {}, el('b', { text: 'Limited by: ' }), names(cur.limit, () => true)) : null, el('div', {}, el('b', { text: 'Harmless test: ' }), cur.test));
    const o = st.filter((x) => x === 'open').length, l = st.filter((x) => x === 'limited').length, ks = Object.keys(S.k).filter((k) => S.k[k]);
    let m;
    if (st[S.sel] === 'none') m = `The agent has no such ability, so this path does not exist. Removing an ability is the cheapest control.`;
    else if (st[S.sel] === 'open') m = cur.out && S.k.filter ? 'The filter makes this rarer, but the path is open: sooner or later one text passes.' : 'Nothing outside the model stands in the way here.';
    else if (st[S.sel] === 'limited') m = `Smaller damage or fewer cases through: ${names(cur.limit, (k) => S.k[k])}. A mistake is still possible.`;
    else m = `Closed by: ${names(cur.close, (k) => S.k[k])}, even if the model is fooled.`;
    cap.className = 'caption ' + (o ? 'err' : l ? 'warn' : 'ok');
    cap.firstChild.textContent = `${o} open, ${l} limited. ${m}` + (ks.length === 1 && ks[0] === 'filter' ? ' Try switching the filter off: no colour changes.' : '');
  }
  draw();
});
