/* One request walks through seven checks. Any check can be switched off; the outcome is computed, not scripted. */
IA.widget('mcp-servers-production', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-mcps-style')) document.head.append(el('style', { id: 'w-mcps-style', html: `
.w-mcps-r { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 10px; }
.w-mcps-p { display: grid; grid-template-columns: repeat(auto-fit, minmax(128px, 1fr)); gap: 8px; }
.w-mcps-c { display: grid; gap: 4px; align-content: start; text-align: left; font: inherit; color: var(--text); padding: 9px; border: 1px solid var(--border); border-radius: 11px; background: var(--surface-2); cursor: pointer; min-width: 0; }
.w-mcps-c b { font-size: 13px; } .w-mcps-c .tiny { line-height: 1.35; }
.w-mcps-c.off { border-style: dashed; } .w-mcps-c.off b, .w-mcps-c.off .tiny { opacity: .6; }
.w-mcps-c.pass { border-color: var(--ok); } .w-mcps-c.stop { border-color: var(--accent); background: var(--accent-soft); } .w-mcps-c.miss { border-color: var(--err); }
.w-mcps-m { font-family: var(--mono); font-size: 11.5px; font-weight: 700; min-height: 1.4em; }
.w-mcps-c.pass .w-mcps-m { color: var(--ok); } .w-mcps-c.miss .w-mcps-m { color: var(--err); }
.w-mcps-q { font-family: var(--mono); font-size: 12px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; margin: 0 0 10px; padding: 10px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); color: var(--text); }
` }));
  const CHECKS = [
    ['token', 'Token', 'signature, issuer, expiry'],
    ['aud', 'Audience', 'issued for this server?'],
    ['scope', 'Scope', 'may do this kind of action?'],
    ['tenant', 'Tenant', 'taken from the token only'],
    ['limits', 'Limits', 'rate, page size, timeout'],
    ['approval', 'Approval', 'a person agreed to this write'],
    ['db', 'Database rules', 'row policy, read-only login']];
  /* fails: checks that would refuse it. bad(on): what happens if it reaches the end. */
  const REQ = [
    { t: 'Normal request', q: 'token: Ann, tenant bank-a, scope payments:read\nfind_held_payments(limit=10)', fails: [], good: 'Ten rows of bank-a. All checks agree, and the user notices none of them.' },
    { t: 'Home-made token', q: 'token: not signed by our login server, says “tenant bank-b”\nfind_held_payments(limit=25)', fails: ['token'], reply: 'HTTP 401', bad: 'Anybody can write a token with any name in it. The other checks read claims from it and believe them, and so does the database policy. Everything is open.' },
    { t: 'Token of another app', q: 'token: Ann, issued for the canteen menu app, scope menu:read\nfind_held_payments(limit=10)', fails: ['aud', 'scope'], reply: 'HTTP 401', bad: 'The token is genuine, but Ann gave it to a different app. Whoever runs that app can now read payments as Ann.', second: 'Stopped by luck: this token happens to lack the scope. A login server with general scopes such as “read” would not have saved you.' },
    { t: 'Missing permission', q: 'token: Ann, scope payments:read\nget_held_payment("PC-1042")   # a sanctions name match', fails: ['scope'], reply: 'Tool error: this needs “screening:read”', bad: 'Ann reads a sanctions name match that she should not see. The database cannot help: its policy knows tenants, not permissions.' },
    { t: 'Foreign tenant in an argument', q: 'token: Ann, tenant bank-a\nfind_held_payments(tenant="bank-b")   # the text came from an email', fails: ['tenant'], reply: 'Rows of bank-a only. The argument does not exist.', bad: 'The server puts the argument into the database session. The row policy then filters for bank-b, exactly as told. The second line of defence uses the same wrong value, so it does not help.' },
    { t: 'Query with a forgotten filter', q: 'token: Ann, tenant bank-a\ncount_by_creditor()   # new tool, its SQL has no tenant condition', fails: ['db'], reply: 'Counts of bank-a only. The policy added the filter.', bad: 'The counts include customers of every tenant. Nobody notices, because the answer looks plausible.' },
    { t: 'Agent in a loop', q: 'token: Ann\nfind_held_payments(...) × 900 in ten minutes', fails: ['limits'], reply: 'Tool error: limit reached, wait 30 s', bad: 'Nine hundred queries reach the read model and it gets slow for all users. Each one is allowed, so no other check objects.' },
    { t: 'Release nobody approved', q: 'token: Ann, scope payments:release\ncommit_release(preview_id="7c1…")   # the user was never asked', fails: ['approval'], reply: 'Tool error: no approval for this preview', bad: 'EUR 48,200 leaves the bank. The token, the scope and the tenant are all correct. Being allowed to do something is not the same as having decided to do it.' }];
  const on = Object.fromEntries(CHECKS.map(([k]) => [k, true]));
  let cur = 2, run = 0;

  const outcome = (r) => {
    const stop = r.fails.find((f) => on[f]);
    if (!r.fails.length) return { kind: 'ok', stop: null };
    if (!stop) return { kind: 'bad', stop: null };
    return { kind: stop === r.fails[0] ? 'ok' : 'warn', stop };
  };
  const reqs = el('div', { class: 'w-mcps-r', role: 'group', 'aria-label': 'Request' }), q = el('pre', { class: 'w-mcps-q' });
  const pipe = el('div', { class: 'w-mcps-p' }), score = el('span', { class: 'pill' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 'n' }), el('div', { class: 't' }));
  const cards = {};
  CHECKS.forEach(([k, name, d]) => {
    const c = el('button', { class: 'w-mcps-c', 'aria-pressed': 'true', onclick: () => { on[k] = !on[k]; idle(); } }, el('b', { text: name }), el('span', { class: 'tiny', text: d }), el('span', { class: 'w-mcps-m' }));
    cards[k] = c; pipe.append(c);
  });
  const mark = (k, cls, t) => { cards[k].className = 'w-mcps-c' + (on[k] ? '' : ' off') + (cls ? ' ' + cls : ''); cards[k].lastChild.textContent = t; };
  function say(cls, n, t) { cap.className = 'caption' + (cls ? ' ' + cls : ''); cap.children[0].textContent = n; cap.children[1].textContent = t; }
  function idle() {
    run++;
    REQ.forEach((r, i) => { reqs.children[i].className = 'btn' + (i === cur ? ' primary' : ''); reqs.children[i].setAttribute('aria-pressed', String(i === cur)); });
    q.textContent = REQ[cur].q;
    CHECKS.forEach(([k, name]) => { mark(k, '', on[k] ? 'on' : 'OFF'); cards[k].setAttribute('aria-pressed', String(on[k])); cards[k].setAttribute('aria-label', `${name} check, ${on[k] ? 'on' : 'off'}`); });
    const bad = REQ.filter((r) => r.fails.length), held = bad.filter((r) => outcome(r).kind !== 'bad').length;
    score.textContent = `${held} of ${bad.length} problem requests handled with these settings`;
    score.className = 'pill' + (held === bad.length ? ' accent' : '');
    say('', 'Ready', 'Press “Send”. Click a check to switch it off or on.');
  }
  async function send() {
    idle(); const me = ++run, r = REQ[cur], o = outcome(r);
    say('', 'On its way', 'The request passes the checks from left to right.');
    for (const [k] of CHECKS) {
      if (o.stop === k) { mark(k, 'stop', r.reply.startsWith('Rows') || r.reply.startsWith('Counts') ? 'corrected' : 'stopped here'); break; }
      if (on[k]) mark(k, 'pass', 'passed'); else mark(k, r.fails.includes(k) ? 'miss' : '', r.fails.includes(k) ? 'would stop it' : 'OFF');
      if (!reduced) { await sleep(230); if (me !== run) return; }
    }
    const name = (k) => CHECKS.find((c) => c[0] === k)[1];
    if (o.kind === 'bad') say('err', 'It got through', r.bad);
    else if (!r.fails.length) say('ok', 'Answered', r.good + (Object.values(on).includes(false) ? ' It also works with checks switched off. That is why a test with good requests proves nothing about security.' : ''));
    else if (o.kind === 'warn') say('warn', `Stopped by ${name(o.stop)}`, r.second);
    else say('ok', `Handled by ${name(o.stop)}`, r.reply + (r.reply.endsWith('.') ? '' : '.'));
  }
  REQ.forEach((r, i) => reqs.append(el('button', { class: 'btn', text: r.t, onclick: () => { cur = i; idle(); } })));
  root.append(el('div', { class: 'tiny', text: '1. Choose a request' }), reqs, q, el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: '2. Click checks to switch them off' }), pipe,
    el('div', { class: 'w-controls', style: { marginTop: '12px', flexWrap: 'wrap' } }, el('button', { class: 'btn primary', text: 'Send ›', onclick: send }), el('button', { class: 'btn', text: 'All checks on', onclick: () => { CHECKS.forEach(([k]) => { on[k] = true; }); idle(); } }), score), cap);
  idle();
});
