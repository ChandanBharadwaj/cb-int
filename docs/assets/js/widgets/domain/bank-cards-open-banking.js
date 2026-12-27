/* Open-banking sequence stepper: read accounts, start a payment, stolen token, withdrawn consent. */
IA.widget('bank-cards-open-banking', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-bob-style')) document.head.append(el('style', { id: 'w-bob-style', html: `
.w-bob-svg { width: 100%; display: block; max-width: 640px; margin: 8px auto 0; } .w-bob-svg text { font-size: 10.5px; fill: var(--text-2); }
.w-bob-svg .h { font-size: 11px; font-weight: 700; fill: var(--text); } .w-bob-svg .on { fill: var(--text); font-weight: 600; }
.w-bob-st { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
.w-bob-st div { border: 1px solid var(--border); border-radius: 10px; padding: 7px 10px; background: var(--surface-2); font-size: 12px; color: var(--text-3); }
.w-bob-st b { display: block; font-size: 13px; color: var(--text); font-family: var(--mono); overflow-wrap: anywhere; }
.w-bob-st .ok { border-color: var(--ok); } .w-bob-st .err { border-color: var(--err); }
.w-bob-b { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px; }
` }));
  const L = ['Customer', 'App', 'Bank login', 'Bank API'], C = 0, T = 1, L2 = 2, P = 3;
  // [from, to, label, consent state, token state, explanation, failure?]
  const start = [
    [T, L2, 'request + scope', 'AWAITING', 'none', 'The app registers its request directly with the bank: which accounts, which permissions, until when. Sending it server to server (a pushed authorisation request) means nobody can change it in the browser.'],
    [T, C, 'go to your bank', 'AWAITING', 'none', 'The app sends the customer to their own bank with only a reference to the request. The app never asks for the bank password.'],
    [C, L2, 'log in with 2 factors', 'AWAITING', 'none', 'Strong customer authentication: for example the phone (possession) and a fingerprint (inherence). This happens on the bank’s page or in the bank’s app.']
  ];
  const code = [
    [L2, T, 'one-time code', 'AUTHORISED', 'none', 'The bank returns a short-lived code by redirect. The code alone is useless: the app must also show the PKCE secret it created at the start.'],
    [T, L2, 'code + proof of key', 'AUTHORISED', 'none', 'The app exchanges the code on a direct channel, authenticating itself with its own private key.'],
    [L2, T, 'access token', 'AUTHORISED', 'valid, bound to app key', 'The token lives for minutes. It is linked to this consent and to the app’s key, so nobody else can use it.']
  ];
  const agreeRead = [C, L2, 'agree: read, 1 account', 'AUTHORISED', 'none', 'The bank shows exactly what is requested. The customer picks the accounts and agrees. The consent entity changes state, and this record is the evidence later.'];
  const F = {
    read: ['Read accounts', [...start, agreeRead, ...code,
      [T, P, 'GET transactions + token', 'AUTHORISED', 'valid, bound to app key', 'The API checks four things: the token and its key, the consent status, the permission, and the account. A valid token alone is not enough.'],
      [P, T, 'transactions', 'AUTHORISED', 'valid, bound to app key', 'The data goes to the app. In the EU the customer must authenticate strongly again after 180 days. The app can only read: this consent does not allow payments.']]],
    pay: ['Start a payment', [...start,
      [C, L2, 'agree: 80.00 to Shop', 'AUTHORISED', 'none', 'Dynamic linking: the approval is tied to this amount and this payee. If either changes, the approval is worthless.'], ...code,
      [T, P, 'POST payment + token', 'CONSUMED', 'valid, bound to app key', 'The bank creates the payment and marks the consent as consumed in one database transaction. A retry finds a consumed consent and returns the same payment instead of paying twice.'],
      [P, T, 'accepted, payment id', 'CONSUMED', 'no longer useful', 'Accepted is not settled. The app should follow the payment status until it is final before the shop ships the goods.']]],
    stolen: ['Stolen token', [...start, agreeRead, ...code,
      [T, P, 'thief: GET + copied token', 'AUTHORISED', 'copied by a thief', 'The token leaked from a log file and a thief sends it from another machine. With a plain bearer token this would work, because whoever holds it can use it.'],
      [P, T, '401: wrong key', 'AUTHORISED', 'useless without the key', 'The token is sender-constrained by mutual TLS or DPoP. The thief cannot prove possession of the app’s private key, so the API refuses. The event also raises an alert.', true]]],
    gone: ['Consent withdrawn', [...start, agreeRead, ...code,
      [C, L2, 'withdraw access', 'REVOKED', 'not expired yet', 'The customer opens the bank app and ends the access. The consent is revoked, refresh tokens are cancelled and an event goes to the API gateway.'],
      [T, P, 'GET transactions + token', 'REVOKED', 'not expired yet', 'A minute later the app calls again. Its access token is genuine and has not expired.'],
      [P, T, '403: consent not active', 'REVOKED', 'not expired, but refused', 'The API checks the consent on every call and refuses. A gateway that validates only the token’s signature would have leaked data here. That is a classic incident.', true]]]
  };
  let key = 'read', at = 0;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Scenario' });
  Object.entries(F).forEach(([k, [t]]) => {
    const b = el('button', { type: 'button', text: t, class: k === key ? 'on' : '', 'aria-pressed': String(k === key) });
    b.addEventListener('click', () => { const tail = k === 'stolen' || k === 'gone'; key = k; at = tail ? 7 : 0; [...seg.children].forEach((c) => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', String(c === b)); }); render(); });
    seg.append(b);
  });
  const pic = el('div'), st = el('div', { class: 'w-bob-st' });
  const back = el('button', { type: 'button', class: 'btn', text: '← Back' }), next = el('button', { type: 'button', class: 'btn primary', text: 'Next step →' }), pos = el('span', { class: 'tiny' });
  back.addEventListener('click', () => { if (at > 0) { at--; render(); } });
  next.addEventListener('click', () => { at = at < F[key][1].length - 1 ? at + 1 : 0; render(); });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick a scenario and click “Next step”. The two failure cases start where they become interesting; use “Back” to see how they began.' }), seg, pic, st, el('div', { class: 'w-bob-b' }, back, next, pos)), cap);

  function render() {
    const steps = F[key][1], cur = steps[at], X = [44, 154, 264, 374], row = 27, H = 34 + steps.length * row + 8;
    const s = svg('svg', { viewBox: `0 0 420 ${H}`, class: 'w-bob-svg', role: 'img', 'aria-label': 'Message sequence between customer, app, bank login and bank API' });
    L.forEach((n, i) => s.append(svg('rect', { x: X[i] - 41, y: 4, width: 82, height: 20, rx: 6, fill: i === cur[0] || i === cur[1] ? 'var(--accent-soft)' : 'var(--surface-2)', stroke: i === cur[0] || i === cur[1] ? 'var(--accent)' : 'var(--border)' }),
      svg('text', { x: X[i], y: 18, 'text-anchor': 'middle', class: 'h', text: n }), svg('line', { x1: X[i], y1: 24, x2: X[i], y2: H - 2, stroke: 'var(--border)', 'stroke-dasharray': '3 3' })));
    steps.slice(0, at + 1).forEach(([a, b, label, , , , bad], i) => {
      const y = 34 + i * row + 16, on = i === at, x1 = X[a], x2 = X[b], k = x2 > x1 ? -7 : 7, c = bad ? 'var(--err)' : on ? 'var(--accent)' : 'var(--text-3)';
      const half = label.length * 2.9 + 4, mid = ctx.clamp((x1 + x2) / 2, half, 420 - half);
      s.append(svg('path', { d: `M${x1} ${y} H${x2} M${x2 + k} ${y - 4} L${x2} ${y} L${x2 + k} ${y + 4}`, stroke: c, 'stroke-width': on ? 2.4 : 1.5, fill: 'none' }),
        svg('rect', { x: mid - half, y: y - 15, width: half * 2, height: 12, fill: 'var(--surface)' }), svg('text', { x: mid, y: y - 5, 'text-anchor': 'middle', class: on ? 'on' : '', text: label }));
    });
    pic.innerHTML = ''; pic.append(s);
    const cs = cur[3], tk = cur[4];
    st.innerHTML = '';
    st.append(el('div', { class: cs === 'AUTHORISED' || cs === 'CONSUMED' ? 'ok' : cs === 'REVOKED' ? 'err' : '' }, el('b', { text: cs }), 'state of the consent'), el('div', { class: /thief|refused/.test(tk) ? 'err' : /^valid/.test(tk) ? 'ok' : '' }, el('b', { text: tk }), 'access token'));
    back.disabled = at === 0; next.textContent = at === steps.length - 1 ? 'Start again' : 'Next step →';
    pos.textContent = `Step ${at + 1} of ${steps.length}`;
    cap.className = 'caption' + (cur[6] ? ' err' : at === steps.length - 1 ? ' ok' : ''); cap.firstChild.textContent = cur[5];
  }
  render();
});
