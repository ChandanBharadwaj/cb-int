/* LangGraph: superstep simulator. A small engine with the same rules as langgraph 1.3.6:
   parallel tasks read the old state, finished tasks leave pending writes, an unfinished node restarts from its top. */
(function () {
  function style(el) {
    if (document.getElementById('w-aglg-style')) return;
    document.head.append(el('style', { id: 'w-aglg-style', text: `
.w-aglg .top{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:12px}
@media(max-width:760px){.w-aglg .top{grid-template-columns:minmax(0,1fr)}}
.w-aglg .box{border:1px solid var(--border);border-radius:10px;background:var(--surface-2);padding:9px 11px;min-width:0}
.w-aglg .box h5{margin:0 0 6px;font-size:12px;color:var(--text-3);font-weight:700}
.w-aglg .nd{fill:var(--surface);stroke:var(--border);stroke-width:1.5}
.w-aglg .nd.next{stroke:var(--accent);stroke-width:3;fill:var(--accent-soft)}
.w-aglg .nd.kept{stroke:var(--ok);stroke-width:3}
.w-aglg .nd.wait{stroke:var(--warn);stroke-width:3;stroke-dasharray:6 4}
.w-aglg .ed{stroke:var(--text-3);stroke-width:1.5;fill:none;opacity:.6}
.w-aglg pre{margin:0;font-family:var(--mono);font-size:12px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--text)}
.w-aglg .cps{display:flex;flex-direction:column;gap:4px;max-height:236px;overflow-y:auto}
.w-aglg .cp{display:flex;gap:8px;align-items:baseline;text-align:left;font:inherit;font-size:12.5px;color:var(--text);background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:6px 8px;cursor:pointer;min-width:0}
.w-aglg .cp b{font-family:var(--mono);font-weight:700;white-space:nowrap}
.w-aglg .cp span{min-width:0;overflow-wrap:anywhere;color:var(--text-2)}
.w-aglg .cp.sel{border-color:var(--accent);background:var(--accent-soft)}
.w-aglg .cp.head b::after{content:" ◀ now";color:var(--accent)}
.w-aglg .cp.mem{border-style:dashed;opacity:.8}
.w-aglg .cnt{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}
.w-aglg .cnt + .caption{margin-top:12px}
.w-aglg .cnt div{border:1px solid var(--border);border-radius:10px;padding:7px 9px;background:var(--surface);font-size:12px;color:var(--text-2)}
.w-aglg .cnt b{display:block;font-size:21px;line-height:1.2;color:var(--text)}
.w-aglg .cnt .bad{border-color:var(--err)} .w-aglg .cnt .bad b{color:var(--err)}
.w-aglg .opt{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:12.5px;color:var(--text-2);margin:0 0 10px}
.w-aglg .opt label{display:inline-flex;gap:6px;align-items:center}
` }));
  }
  const CHECKS = ['policy', 'duplicate', 'estimate'];

  IA.widget('langgraph-state', (root, ctx) => {
    const { el, svg } = ctx;
    style(el); root.classList.add('w-aglg');
    const O = { reducer: true, mail: true, key: false, sync: true };
    let S;
    const fresh = () => ({ cps: [], head: null, sel: null, n: 0, mails: 0, calls: 0, paid: 0, keys: new Set(), dead: false, conflict: false, cap: '', err: false });

    function save(source, next, values, parent) {
      const id = S.cps.length ? Math.max(...S.cps.map((c) => c.id)) + 1 : 0;
      const c = { id, step: parent ? parent.step + 1 : 0, source, next, values: JSON.parse(JSON.stringify(values)), parent: parent ? parent.id : null, writes: {}, paused: false, mem: !O.sync };
      S.cps.push(c); S.head = c; S.sel = c.id; return c;
    }
    const flush = () => S.cps.forEach((c) => { c.mem = false; });      // 'exit' saves when the run ends or pauses
    const say = (t, err) => { S.cap = t; S.err = !!err; };

    function begin() {
      S = fresh();
      save('loop', ['plan'], { amount: 1200, findings: [] }, null);
      say('The input is saved as checkpoint 0. Next node: <b>plan</b>. Press <b>Run next step</b>.');
      draw();
    }
    function bank(v) {
      S.calls++;
      const k = O.key ? 'claim-pay:C-77' : 'uuid-' + S.calls;
      const known = S.keys.has(k);
      if (!known) { S.keys.add(k); S.paid += v.amount; }
      return known;
    }
    function step() {
      const h = S.head, v = JSON.parse(JSON.stringify(h.values));
      S.dead = false;
      if (h.next[0] === 'plan') {
        save('loop', CHECKS.slice(), v, h);
        say('<b>plan</b> finished. Its edges trigger <b>three nodes at once</b>. They will run in one superstep and all read this checkpoint.');
      } else if (h.next.length === 3) {
        const todo = CHECKS.filter((c) => !h.writes[c]), kept = CHECKS.length - todo.length;
        todo.forEach((c) => { h.writes[c] = c + ' ok'; });
        if (!O.reducer) {
          S.conflict = true;
          say('All three nodes ran and their results are stored, but the merge fails: <b>InvalidUpdateError</b>. The key has no reducer and got three values in one step. Switch the reducer on (that is your bug fix release) and run again. The nodes will not run a second time.', true);
          return draw();
        }
        S.conflict = false;
        v.findings = v.findings.concat(CHECKS.map((c) => h.writes[c]));
        save('loop', ['review'], v, h);
        say((kept === 3 ? 'No check had to run again: all results were stored. ' : kept ? `Only <b>${todo.join(', ')}</b> had to run. The other results were stored as pending writes. ` : 'The three checks ran in parallel. ') + 'The reducer appended the results in a fixed order. One new checkpoint, not three.');
      } else if (h.next[0] === 'review') {
        if (O.mail) S.mails++;
        h.paused = true; flush();
        say(`<b>review</b> started${O.mail ? ', <b>sent its e-mail</b>' : ''} and called <code>interrupt()</code>. The run has ended. Only rows are left, no process waits. Approve or reject, or let the process die: nothing will be lost.`);
      } else if (h.next[0] === 'pay') {
        const known = bank(v); v.payment = 'done';
        save('loop', [], v, h); flush();
        say(`<b>pay</b> called the bank and the run is complete. ${known ? 'The bank recognised the key and did not pay again. ' : ''}Paid in total: ${S.paid}. Now select an older checkpoint and <b>replay</b> or <b>fork</b> it.`, S.paid > v.amount);
      }
      draw();
    }
    function answer(ok) {
      const h = S.head, v = JSON.parse(JSON.stringify(h.values));
      if (O.mail) S.mails++;
      v.decision = ok ? 'approve' : 'reject';
      h.paused = false;
      save('loop', ok ? ['pay'] : [], v, h);
      if (!ok) flush();
      say(`Resume. <b>review</b> ran again <b>from its first line</b>${O.mail ? ', so the e-mail went out a second time' : ''}. This time <code>interrupt()</code> returned “${v.decision}”.${ok ? '' : ' The run ends without a payment.'}`, O.mail);
      draw();
    }
    function crash() {
      const h = S.head; let what;
      if (h.paused) what = 'The pod dies while the run is paused. Nobody notices: the question is in the database.';
      else if (h.next.length === 3) { h.writes.policy = 'policy ok'; h.writes.duplicate = 'duplicate ok'; what = 'Killed in the middle of the parallel step. <b>policy</b> and <b>duplicate</b> had finished and their results are stored. <b>estimate</b> is lost.'; }
      else if (h.next[0] === 'review') { if (O.mail) S.mails++; what = `Killed inside <b>review</b>${O.mail ? ', just after the e-mail was sent. No checkpoint knows about that e-mail' : ''}.`; }
      else if (h.next[0] === 'pay') { bank(h.values); what = 'Killed after the bank said yes and before the checkpoint. <b>The money has moved, but the graph does not know.</b>'; }
      else what = 'Killed inside <b>plan</b>. The step will simply run again.';
      if (h.mem) {                                                      // exit mode: unsaved checkpoints vanish
        S.cps = S.cps.filter((c) => !c.mem); S.head = S.cps[S.cps.length - 1] || null; S.sel = S.head ? S.head.id : null;
        what += S.head ? ' With <code>exit</code>, the run falls back to the last saved checkpoint.' : ' With <code>exit</code>, <b>nothing was saved</b>: for LangGraph this run never existed.';
        if (S.head) { S.head.writes = {}; S.head.paused = S.head.next[0] === 'review'; }
      }
      S.dead = true; S.conflict = false; say(what, true); draw();
    }
    function branch(fork) {
      const c = S.cps.find((x) => x.id === S.sel); if (!c) return;
      const v = JSON.parse(JSON.stringify(c.values));
      if (fork) v.amount = 900;
      const n = save(fork ? 'update' : 'fork', c.next.slice(), v, c); n.step = c.step + (fork ? 1 : 0);
      S.dead = false; S.conflict = false;
      say(fork ? `A fork of checkpoint ${c.id}: a <b>new</b> checkpoint with amount 900. The old history stays, but this one is now the newest of the thread.`
        : `Replay from checkpoint ${c.id}. Earlier nodes are not repeated. <b>Later nodes really run again</b>, with real side effects. It is not a recording.`);
      draw();
    }

    // ---- view
    const NS = { plan: [8, 75, 74, 'plan'], policy: [118, 12, 92, 'policy'], duplicate: [118, 75, 92, 'duplicate'], estimate: [118, 138, 92, 'estimate'], review: [250, 75, 80, 'review'], pay: [366, 75, 66, 'pay'] };
    const sv = svg('svg', { viewBox: '0 0 440 184', role: 'img', 'aria-label': 'Graph: plan, three parallel checks, review, pay' });
    const line = (a, b, c, d) => sv.append(svg('path', { class: 'ed', d: `M${a} ${b} L${c} ${d}` }));
    [31, 94, 157].forEach((y) => { line(82, 94, 118, y); line(210, y, 250, 94); }); line(330, 94, 366, 94);
    const nds = {};
    Object.entries(NS).forEach(([k, [x, y, w, t]]) => { nds[k] = svg('rect', { class: 'nd', x, y, width: w, height: 38, rx: 9 }); sv.append(nds[k], svg('text', { x: x + w / 2, y: y + 24, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: 'var(--text)', text: t })); });
    const chk = (k, t, onchange) => { const i = el('input', { type: 'checkbox' }); i.checked = O[k]; i.addEventListener('change', () => { O[k] = i.checked; if (onchange) onchange(); }); return el('label', null, i, el('span', { html: t })); };
    const sel = el('select', { 'aria-label': 'Durability mode' }, el('option', { value: 'sync', text: 'sync' }), el('option', { value: 'exit', text: 'exit' }));
    sel.addEventListener('change', () => { O.sync = sel.value === 'sync'; begin(); });
    const st = el('pre'), cps = el('div', { class: 'cps' }), cnt = el('div', { class: 'cnt' });
    const cap = el('div', { class: 'caption', 'aria-live': 'polite' });
    const B = (t, f, c) => { const b = el('button', { class: 'btn' + (c || ''), type: 'button', html: t }); b.addEventListener('click', f); return b; };
    const bRun = B('Run next step', step, ' primary'), bYes = B('Approve', () => answer(true), ' primary'), bNo = B('Reject', () => answer(false)), bCrash = B('Kill the process now', crash), bNew = B('New run', begin);
    const bRep = B('Replay from selected', () => branch(false)), bFork = B('Fork with amount 900', () => branch(true));
    root.append(
      el('div', { class: 'opt' }, chk('reducer', 'reducer on <code>findings</code>'), chk('mail', 'review sends an e-mail <b>above</b> interrupt()'), chk('key', 'bank call has a fixed idempotency key'), el('label', null, 'durability ', sel)),
      el('div', { class: 'w-controls' }, bRun, bYes, bNo, bCrash, bNew),
      el('div', { class: 'top' },
        el('div', { class: 'box' }, el('h5', { text: 'Graph (filled = next, green = result already stored)' }), sv, el('h5', { text: 'State', style: { marginTop: '8px' } }), st),
        el('div', { class: 'box' }, el('h5', { text: 'Checkpoints of this thread (click one)' }), cps, el('div', { class: 'w-controls', style: { margin: '8px 0 0' } }, bRep, bFork))),
      cnt, cap);

    function draw() {
      const h = S.head;
      Object.entries(nds).forEach(([k, r]) => {
        const on = h && h.next.includes(k);
        r.setAttribute('class', 'nd' + (on ? (h.writes[k] ? ' kept' : h.paused ? ' wait' : ' next') : ''));
      });
      st.textContent = h ? Object.entries(h.values).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n') : '(empty: no checkpoint)';
      cps.innerHTML = '';
      S.cps.forEach((c) => {
        const b = el('button', { type: 'button', class: 'cp' + (c.id === S.sel ? ' sel' : '') + (c === h ? ' head' : '') + (c.mem ? ' mem' : ''), 'aria-pressed': String(c.id === S.sel) },
          el('b', { text: '#' + c.id }), el('span', { text: `${c.source}${c.parent != null && c.parent !== c.id - 1 ? ' of #' + c.parent : ''} → ${c.next.join(', ') || 'end'}${c.paused ? ' (waiting)' : ''}${c.mem ? ' · not saved yet' : ''}` }));
        b.addEventListener('click', () => { S.sel = c.id; draw(); });
        cps.append(b);
      });
      const box = (n, t, bad) => el('div', { class: bad ? 'bad' : '' }, el('b', { text: String(n) }), t);
      cnt.innerHTML = '';
      cnt.append(box(S.mails, 'e-mails sent', S.mails > 1), box(S.calls, 'bank calls', false), box(S.paid, 'paid in total', S.keys.size > 1));
      const paused = h && h.paused, end = h && !h.next.length;
      bRun.style.display = paused ? 'none' : ''; bYes.style.display = bNo.style.display = paused ? '' : 'none';
      bRun.disabled = !h || end; bRun.textContent = S.dead ? 'Resume: run the step again' : 'Run next step';
      bCrash.disabled = !h || end; const s = S.cps.find((c) => c.id === S.sel); bRep.disabled = bFork.disabled = !s || !s.next.length;
      cap.className = 'caption' + (S.err ? ' err' : ''); cap.innerHTML = '';
      cap.append(el('div', { class: 't', html: S.cap }));
    }
    begin();
  });
})();
