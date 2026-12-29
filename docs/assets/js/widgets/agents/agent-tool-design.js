/* Tool design lab. A small fixed formula with round, invented inputs: it shows directions, not measurements. */
IA.widget('agent-tool-design', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-atd-style')) document.head.append(el('style', { id: 'w-atd-style', html: `
.w-atd-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 14px; margin: 10px 0; }
.w-atd-g > * { min-width: 0; }
.w-atd-o { display: grid; gap: 8px; align-content: start; }
.w-atd-o > div { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: center; justify-content: space-between; border: 1px solid var(--border); border-radius: 10px; padding: 7px 9px; background: var(--surface-2); }
.w-atd-o b { font-size: 13px; }
.w-atd-m { border: 1px solid var(--border); border-radius: 11px; padding: 9px 11px; background: var(--surface-2); margin-bottom: 8px; }
.w-atd-m .h { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; align-items: baseline; }
.w-atd-m .v { font-family: var(--mono); font-size: 17px; font-weight: 700; white-space: nowrap; }
.w-atd-b { position: relative; height: 10px; border-radius: 6px; background: var(--grid); margin: 6px 0 3px; overflow: hidden; }
.w-atd-b i { position: absolute; inset: 0 auto 0 0; border-radius: 6px; background: var(--accent); transition: width .35s; }
@media (prefers-reduced-motion: reduce) { .w-atd-b i { transition: none; } }
.w-atd-t { width: 100%; font-family: var(--mono); font-size: 12px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; margin: 0; padding: 10px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); color: var(--text); }
` }));
  const CH = [
    ['shape', 'Shape', ['one per endpoint', 'one per task'], 'Case, party and events were three calls. Now the server makes them, and the model asks once. Every saved turn also saves sending the whole history again.', 'The model now chains three calls for one question and copies ids from one to the next.'],
    ['schema', 'Arguments', ['free text', 'enums, patterns'], 'The model sees the allowed values, so far fewer calls are wrong.', 'The model has to guess whether it is “name match” or NAME_MATCH.'],
    ['errors', 'Errors', ['status codes', 'directions'], 'A wrong call is now repaired with one more call in most cases.', '“400 Bad Request” teaches nothing. The model tries variations, and some requests are never solved.'],
    ['result', 'Results', ['whole DTO', 'short, paged'], 'Short results stay cheap on every later turn. Nothing else changed: calls are the same, tokens are not.', 'Forty fields per result, sent again on each later turn.'],
    ['load', 'Tools in context', ['whole catalogue', 'only what is needed'], 'Fewer definitions per turn and fewer similar tools to confuse.', 'All definitions are sent on every turn, and similar tools compete.'],
    ['write', 'Release', ['one step', 'preview, then commit'], 'The commit names a preview. A repeated call has no second effect, and a changed case is refused. It costs one more call for each release.', 'After a lost reply the agent calls again, and the payment may leave twice.']];
  const S = { shape: 0, schema: 0, errors: 0, result: 0, load: 0, write: 0 };

  /* 100 requests: 90 questions about cases, 10 releases. All constants are made up and round. */
  function model(s) {
    const visible = s.load ? 6 : s.shape ? 30 : 60;                      // tools in the context
    const wrongPick = 0.01 + visible * 0.002;                            // similar tools compete
    const badInput = s.schema ? 0.03 : 0.15;                             // per call
    const base = s.shape ? 1 : 3;                                        // useful calls per question
    const extra = s.errors ? 1 : 2.5, lost = s.errors ? 0.05 : 0.35;     // per bad call: repair calls, never solved
    const useful = 0.9 * base + 0.1 * (base + 1 + (s.write ? 1 : 0));
    const calls = useful * (1 + badInput * extra + wrongPick);
    const size = (s.result ? 150 : 1200) * (s.shape ? 1.2 : 1);
    const tokens = (calls + 1) * visible * 220 + size * calls * (calls + 1) / 2;
    const solved = 100 * Math.pow(1 - badInput * lost - wrongPick * 0.3, useful);
    const wrong = 1000 * (s.write ? 0.001 : 0.02 + badInput * 0.1);      // per 1,000 releases
    return { calls, tokens, solved, wrong };
  }
  const worst = model({ shape: 0, schema: 0, errors: 0, result: 0, load: 0, write: 0 });
  const M = [
    ['calls', 'Tool calls per request', (v) => v.toFixed(1), 6, false],
    ['tokens', 'Tokens read by the model per request', (v) => (Math.round(v / 100) * 100).toLocaleString('en-US'), worst.tokens, false],
    ['solved', 'Requests solved, of 100', (v) => String(Math.round(v)), 100, true],
    ['wrong', 'Wrong or double releases, of 1,000', (v) => String(Math.round(v)), 40, false]];
  const opt = el('div', { class: 'w-atd-o' }), meters = el('div'), shape = el('pre', { class: 'w-atd-t' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 'n' }), el('div', { class: 't' }));
  const segs = {}, bars = {};
  CH.forEach(([k, name, vals]) => {
    const b = el('div', { class: 'seg', role: 'group', 'aria-label': name }, vals.map((t, v) => el('button', { text: t, onclick: () => { if (S[k] === v) return; const before = model(S); S[k] = v; draw(k, before); } })));
    segs[k] = b; opt.append(el('div', {}, el('b', { text: name }), b));
  });
  M.forEach(([k, name]) => {
    const v = el('span', { class: 'v' }), bar = el('i'), d = el('div', { class: 'tiny' });
    bars[k] = { v, bar, d };
    meters.append(el('div', { class: 'w-atd-m' }, el('div', { class: 'h' }, el('span', { text: name }), v), el('div', { class: 'w-atd-b' }, bar), d));
  });
  const EX = () => {
    const call = S.shape ? 'get_case_brief(' + (S.schema ? 'case_id="PC-1042", detail="CONCISE"' : 'query="case 1042 short"') + ')'
      : 'getCaseUsingGET_1(' + (S.schema ? 'id="PC-1042"' : 'id="1042"') + ')\ngetPartyUsingGET(id=88213)\ngetEventsUsingGET(caseId=…)';
    const err = S.errors ? 'case_id looks like PC-1042, got “1042”. Find it with find_held_payments.' : '400 Bad Request';
    const res = S.result ? '{ "summary": "PC-1042 is HELD (NAME_MATCH): EUR 48,200 to Nordwind GmbH", "version": 3 }' : '{ "id": "PC-1042", "typeCd": 7, "crtTs": 1790000000, "creditorId": 88213, "logo": "iVBORw0…", … 40 fields }';
    const w = S.write ? 'preview_release(case_id) → preview_id\ncommit_release(preview_id)' : 'release_payment(case_id)';
    return `The model writes\n  ${call.replace(/\n/g, '\n  ')}\nA wrong call answers\n  ${err}\nA good call answers\n  ${res}\nReleasing\n  ${w.replace(/\n/g, '\n  ')}`;
  };
  function draw(k, before) {
    const now = model(S);
    CH.forEach(([c]) => [...segs[c].children].forEach((b, v) => { b.classList.toggle('on', S[c] === v); b.setAttribute('aria-pressed', String(S[c] === v)); }));
    M.forEach(([m, , f, max, up]) => {
      bars[m].v.textContent = f(now[m]); bars[m].bar.style.width = Math.max(1, Math.min(100, (now[m] / max) * 100)) + '%';
      bars[m].bar.style.background = (up ? now[m] >= 90 : now[m] <= max * 0.35) ? 'var(--ok)' : 'var(--warn)';
      bars[m].d.textContent = before && f(before[m]) !== f(now[m]) ? `before this change: ${f(before[m])}` : `starting design: ${f(worst[m])}`;
    });
    shape.textContent = EX();
    const c = CH.find((x) => x[0] === k), good = Object.values(S).filter(Boolean).length;
    cap.className = 'caption' + (c ? (S[k] ? ' ok' : ' warn') : '');
    cap.children[0].textContent = c ? c[1] : 'Start';
    cap.children[1].textContent = c ? (S[k] ? c[3] : c[4]) + (good === 6 ? ' All six are switched. Notice that the wrong releases are few but not zero: a person can still approve the wrong preview, and your service still needs its own rules.' : '')
      : 'These tools were generated from the API. Change one thing at a time and watch which counter moves. Some choices save tokens and some save requests. The one that protects the money most saves no tokens at all.';
  }
  const set = (v) => { Object.keys(S).forEach((k) => { S[k] = v; }); draw(); if (v) { cap.className = 'caption ok'; cap.children[0].textContent = 'All six'; cap.children[1].textContent = 'Fewer calls, less text, more solved requests. The wrong releases are few but not zero, so your service still needs its own rules.'; } };
  root.append(el('div', { class: 'w-controls', style: { flexWrap: 'wrap' } }, el('span', { class: 'pill accent', text: 'Illustrative model, not a benchmark' }), el('button', { class: 'btn', text: '↺ Starting design', onclick: () => set(0) }), el('button', { class: 'btn', text: 'Switch all', onclick: () => set(1) })),
    el('div', { class: 'w-atd-g' }, opt, meters), cap, el('div', { style: { marginTop: '10px' } }, shape));
  draw();
});
