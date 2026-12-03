/* Three real mechanisms: PKCE (S256 via WebCrypto), a JWT decoder/validator (real HS256 verify), RBAC vs ABAC evaluator. */
SD.widget('iam-oauth-oidc', function (root, ctx) {
  const { el, svg } = ctx;
  const subtle = window.crypto && window.crypto.subtle;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64u = (bytes) => { let s = ''; new Uint8Array(bytes).forEach((b) => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = (str) => { const s = str.replace(/-/g, '+').replace(/_/g, '/'); const bin = atob(s + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(bin, (c) => c.charCodeAt(0)); };
  const rand = (n) => b64u(crypto.getRandomValues(new Uint8Array(n)));
  const sha256 = async (str) => b64u(await subtle.digest('SHA-256', enc.encode(str)));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mono = { fontFamily: 'var(--mono)', fontSize: '12.5px', wordBreak: 'break-all', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px 10px', margin: '8px 0 0', whiteSpace: 'pre-wrap' };
  let tab = 'pkce';
  const tabsBar = el('div', { class: 'seg', role: 'tablist', style: { marginBottom: '12px' } });
  const body = el('div');
  root.append(tabsBar, body);
  const TABS = [['pkce', '① Sign-in flow (code + PKCE)'], ['jwt', '② Token checker (JWT)'], ['policy', '③ Permission rules (RBAC vs ABAC)']];
  function renderTabs() {
    tabsBar.innerHTML = '';
    TABS.forEach(([id, l]) => tabsBar.append(el('button', { class: tab === id ? 'on' : '', role: 'tab', text: l, onclick: () => { tab = id; show(); } })));
  }
  function show() { renderTabs(); body.innerHTML = ''; ({ pkce: pkceTab, jwt: jwtTab, policy: policyTab })[tab](ctx.narrow); }
  if (!subtle) { root.append(el('p', { class: 'muted', text: 'This demo needs WebCrypto (crypto.subtle), which browsers only expose on HTTPS or localhost.' })); }

  /* ---------- ① Authorization Code + PKCE ---------- */
  let pk = null; // flow state survives re-layout
  function pkceTab(narrow) {
    const st = pk || (pk = { i: 0, verifier: '', challenge: '', state: rand(9), code: '', attack: null });
    const W = narrow ? 360 : 620, LX = narrow ? [52, 180, 308] : [90, 310, 530], F = 14, FL = narrow ? 13.5 : 13.5, ROW = narrow ? 34 : 32, TOP = 48;
    const STEPS = [
      { a: [[0, 0, 'make verifier']], t: () => `<b>1 · The app</b> makes a random secret, the <code>code_verifier</code> (32 random bytes written as 43 characters), and keeps it to itself.<div style="${css(mono)}">code_verifier = ${st.verifier}</div>` },
      { a: [[0, 0, 'SHA-256 → b64url']], t: () => `<b>2 · The app</b> hashes the secret: <code>code_challenge = BASE64URL(SHA256(verifier))</code>, computed with the real SHA-256 of your browser. A hash cannot be turned back into the secret, so the challenge is safe to show.<div style="${css(mono)}">code_challenge = ${st.challenge}</div>` },
      { a: [[0, 1, '302 redirect'], [1, 2, 'GET /authorize']], t: () => `<b>3 · The browser is sent to the login server.</b> Only the <b>challenge</b> (the hash) travels through the browser, never the secret. The random <code>state</code> value lets the app recognise its own request when the answer comes back.<div style="${css(mono)}">GET https://login.example.com/authorize?response_type=code&amp;client_id=shop-bff&amp;redirect_uri=https://shop.example.com/callback&amp;scope=openid%20orders:read&amp;state=${st.state}&amp;code_challenge=${st.challenge}&amp;code_challenge_method=S256</div>` },
      { a: [[1, 2, 'login + consent'], [2, 2, 'store challenge']], t: () => '<b>4 · The user logs in</b> at the auth server (password, passkey, a second factor, or the company login). The app sees none of this. The server stores the challenge next to the code it is about to issue.' },
      { a: [[2, 1, '302 ?code=…'], [1, 0, 'GET /callback']], t: () => `<b>5 · A one-time code comes back</b> through the browser to the exact registered address. <b>This is the weak point:</b> anything on this path (a malicious app, a log, a proxy) might see the code. The app checks that <code>state</code> is the value it sent.<div style="${css(mono)}">GET /callback?code=${st.code}&amp;state=${st.state}</div>` },
      { a: [[0, 2, 'POST /token + verifier']], t: () => `<b>6 · The app swaps the code for tokens,</b> directly server to server, and now shows the secret: <code>code</code> + <code>code_verifier</code>. The server hashes the verifier and compares it with the stored challenge. Only the party that started the flow can pass this check.<div style="${css(mono)}">SHA256(verifier) → ${st.recomputed}\nstored challenge → ${st.challenge}\n${st.recomputed === st.challenge ? '✓ match: this is the right result' : '✗ mismatch'}</div>` },
      { a: [[2, 0, 'tokens (JSON)']], t: () => `<b>7 · Tokens arrive.</b> The app checks the ID token (signature, issuer, audience, nonce) and keeps all tokens on its server (the BFF), out of reach of browser JavaScript. <b>Sign-in is complete and the app never saw a password.</b><div style="${css(mono)}">{ "access_token": "eyJhbGciOi… (JWT, see tab ②)",\n  "id_token": "eyJhbGciOi…",\n  "refresh_token": "${rand(12)}…",\n  "token_type": "Bearer", "expires_in": 600 }</div>` }
    ];
    function css(o) { return Object.entries(o).map(([k, v]) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase()) + ':' + v).join(';'); }
    const next = el('button', { class: 'btn primary', text: '▶ Next step' });
    const reset = el('button', { class: 'btn', text: '↺ Restart' });
    const att = el('button', { class: 'btn', text: '🕵 Attacker tries a stolen code' });
    body.append(el('div', { class: 'w-controls' }, next, reset, att));
    const H = TOP + STEPS.reduce((n, x) => n + x.a.length, 0) * ROW + 4;
    const S = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Authorization code with PKCE sequence' });
    const stage = el('div', { class: 'w-stage' }, S);
    const detail = el('div', { class: 'w-log', 'aria-live': 'polite', style: { maxHeight: 'none', fontFamily: 'var(--sans)', fontSize: '14px', lineHeight: '1.5' } });
    const stats = el('div', { class: 'w-stats' });
    body.append(stage, detail, stats);
    ['App server (BFF)', 'Browser', 'Auth server'].forEach((l, k) => {
      S.append(svg('rect', { x: LX[k] - (narrow ? 50 : 70), y: 4, width: narrow ? 100 : 140, height: 30, rx: 8, fill: 'var(--surface-2)', stroke: 'var(--border)' }));
      S.append(svg('text', { x: LX[k], y: 24, 'text-anchor': 'middle', fill: 'var(--text)', style: `font:700 ${F}px var(--sans)`, text: l }));
      S.append(svg('line', { x1: LX[k], y1: 34, x2: LX[k], y2: H - 4, stroke: 'var(--border)', 'stroke-dasharray': '4 4' }));
    });
    const gArrows = svg('g');
    S.append(gArrows);
    // each arrow gets its own row, so two-arrow steps never overlap
    const rowOf = []; let nrow = 0;
    STEPS.forEach((stp) => { rowOf.push(stp.a.map(() => nrow++)); });
    function arrow(i, [a, b, label], k, animate) {
      const y = TOP + rowOf[i][k] * ROW + 14;
      const color = st.attack && i === 5 ? 'var(--err)' : 'var(--accent)';
      const g = svg('g');
      if (a === b) {
        g.append(svg('circle', { cx: LX[a], cy: y, r: 6, fill: color }));
        const right = a < 2;
        g.append(svg('text', { x: LX[a] + (right ? 12 : -12), y: y + 5, 'text-anchor': right ? 'start' : 'end', fill: 'var(--text)', style: `font:600 ${FL}px var(--sans)`, text: label }));
      } else {
        const dir = b > a ? 1 : -1, x1 = LX[a] + dir * 6, x2 = LX[b] - dir * 6;
        const ln = svg('line', { x1, y1: y, x2, y2: y, stroke: color, 'stroke-width': 2.5 });
        const head = svg('path', { d: `M${x2},${y} l${-dir * 9},-5 l0,10 z`, fill: color });
        g.append(ln, head, svg('text', { x: (x1 + x2) / 2, y: y - 7, 'text-anchor': 'middle', fill: 'var(--text)', style: `font:600 ${FL}px var(--sans);paint-order:stroke;stroke:var(--surface);stroke-width:3px`, text: label }));
        if (animate && !ctx.reduced) {
          const len = Math.abs(x2 - x1);
          ln.setAttribute('stroke-dasharray', len); ln.setAttribute('stroke-dashoffset', len); head.style.opacity = 0;
          ln.style.transition = 'stroke-dashoffset .6s ease'; head.style.transition = 'opacity .2s .55s';
          requestAnimationFrame(() => requestAnimationFrame(() => { ln.setAttribute('stroke-dashoffset', 0); head.style.opacity = 1; }));
        }
      }
      gArrows.append(g);
    }
    function paint(animateLast) {
      gArrows.innerHTML = '';
      for (let i = 0; i < st.i; i++) STEPS[i].a.forEach((x, k) => arrow(i, x, k, animateLast && i === st.i - 1));
      detail.innerHTML = st.i ? STEPS[st.i - 1].t() : 'Press <b>Next step</b> to run the sign-in flow, one message at a time. Every value below is computed live in your browser. After step 5, try the attacker button.';
      if (st.attack) detail.innerHTML += `<p style="margin:8px 0 0;color:var(--err)"><b>Attack blocked, which is the right result.</b> The attacker saw the code on its way through the browser, but not the verifier, so it sends a guess. SHA256(guess) = <code>${st.attack.slice(0, 22)}…</code> does not equal the stored challenge, and the server answers <b>invalid_grant</b>. Without PKCE, the stolen code alone would have been enough to get tokens.</p>`;
      stats.innerHTML = '';
      [['step', st.i + ' / ' + STEPS.length], ['secret (verifier)', st.verifier ? st.verifier.length + ' chars' : '–'], ['challenge', st.challenge ? 'SHA-256 hash (S256)' : '–'], ['code', st.code ? 'one-time, valid ~60 s' : '–']].forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', html: `${k}: <b>${v}</b>` })));
      next.disabled = st.i >= STEPS.length; att.disabled = st.i < 5;
    }
    next.onclick = async () => {
      if (!subtle || st.i >= STEPS.length) return;
      if (st.i === 0) st.verifier = rand(32);
      if (st.i === 1) st.challenge = await sha256(st.verifier);
      if (st.i === 4) st.code = rand(16);
      if (st.i === 5) st.recomputed = await sha256(st.verifier);
      st.i++; paint(true);
    };
    reset.onclick = () => { pk = null; show(); };
    att.onclick = async () => { st.attack = await sha256(rand(32)); paint(false); };
    paint(false);
  }

  /* ---------- ② JWT decoder / validator ---------- */
  const KEY = 'demo-secret-only-for-this-page', ISS = 'https://login.example.com', AUD = 'orders-api';
  let jw = { mode: 'valid' };
  async function hmac(secret, data) {
    const k = await subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return b64u(await subtle.sign('HMAC', k, enc.encode(data)));
  }
  async function makeToken(mode) {
    const now = Math.floor(Date.now() / 1000);
    const h = { alg: 'HS256', typ: 'JWT', kid: 'demo-1' };
    const p = { iss: ISS, sub: 'ana', aud: AUD, scope: 'openid orders:read', iat: now, nbf: now, exp: now + 600, jti: rand(6) };
    if (mode === 'expired') { p.iat = now - 900; p.nbf = now - 900; p.exp = now - 300; }
    if (mode === 'aud') p.aud = 'billing-api';
    if (mode === 'none') h.alg = 'none';
    const part = (o) => b64u(enc.encode(JSON.stringify(o)));
    const signing = part(h) + '.' + part(p);
    if (mode === 'none') return signing + '.';
    const sig = await hmac(mode === 'wrongkey' ? 'attacker-guess' : KEY, signing);
    if (mode === 'tamper') { const p2 = Object.assign({}, p, { sub: 'admin', scope: 'openid orders:admin' }); return part(h) + '.' + part(p2) + '.' + sig; }
    return signing + '.' + sig;
  }
  async function verify(token) {
    const [hs, ps, ss] = token.split('.');
    const h = JSON.parse(dec.decode(unb64u(hs))), p = JSON.parse(dec.decode(unb64u(ps)));
    const now = Math.floor(Date.now() / 1000), skew = 30;
    const algOk = ['HS256'].includes(h.alg);
    let sigOk = false;
    if (algOk && ss) {
      const k = await subtle.importKey('raw', enc.encode(KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
      sigOk = await subtle.verify('HMAC', k, unb64u(ss), enc.encode(hs + '.' + ps));
    }
    const aud = [].concat(p.aud || []);
    const checks = [
      ['algorithm (alg) is on the allowed list', algOk, algOk ? h.alg + ' (this demo issuer)' : `"${h.alg}" rejected before anything else`],
      ['signature is valid (HMAC-SHA256)', sigOk, !algOk ? 'not attempted: never trust alg "none"' : sigOk ? 'computed with crypto.subtle.verify' : 'the content was changed, or the wrong key signed it'],
      ['issuer: iss = ' + ISS, p.iss === ISS, p.iss],
      ['meant for this API: aud contains ' + AUD, aud.includes(AUD), aud.join(', ')],
      ['not expired: exp in the future (±30 s for clock difference)', p.exp + skew > now, (p.exp - now) + ' s left'],
      ['not from the future: nbf / iat', (p.nbf || 0) - skew <= now && (p.iat || 0) - skew <= now, 'issued ' + (now - p.iat) + ' s ago']
    ];
    return { h, p, checks, ok: checks.every((c) => c[1]) };
  }
  function jwtTab() {
    const modes = [['valid', '✓ Valid token'], ['expired', 'Expired'], ['aud', 'Meant for another API (wrong aud)'], ['tamper', 'Content edited (sub → admin)'], ['wrongkey', 'Signed with the wrong key'], ['none', 'No signature (alg: none)']];
    const ctl = el('div', { class: 'seg', style: { marginBottom: '10px' } });
    const tokenBox = el('div', { style: Object.assign({}, mono, { fontSize: '13px' }) });
    const parts = el('div', { style: { display: 'grid', gridTemplateColumns: ctx.narrow ? '1fr' : '1fr 1fr', gap: '8px' } });
    const list = el('div', { style: { marginTop: '10px', display: 'grid', gap: '6px' } });
    const verdict = el('div', { class: 'w-stats' });
    const note = el('p', { class: 'muted', style: { fontSize: '13.5px', margin: '10px 0 0' }, html: 'The token is the coloured text: header, payload and signature, separated by dots. An API must pass <b>all six checks</b> before it trusts the payload. This demo signs with a shared <b>HS256</b> secret so that your browser can check it. Real issuers sign with a private key (<b>RS256 or ES256</b>). Your API takes the matching <b>public</b> key from the <b>JWKS</b> of the issuer, chosen by the key ID <code>kid</code>, and verifies with that. With a shared secret, every API that can check tokens could also create them, which is why real systems do not use one.' });
    body.append(ctl, tokenBox, parts, list, verdict, note);
    function renderCtl() { ctl.innerHTML = ''; modes.forEach(([m, l]) => ctl.append(el('button', { class: jw.mode === m ? 'on' : '', text: l, onclick: () => { jw.mode = m; run(); } }))); }
    async function run() {
      renderCtl();
      if (!subtle) return;
      const tok = await makeToken(jw.mode);
      const [a, b, c] = tok.split('.');
      tokenBox.innerHTML = `<span style="color:var(--err)">${a}</span>.<span style="color:var(--accent)">${b}</span>.<span style="color:var(--ok)">${c || ''}</span>`;
      const r = await verify(tok);
      parts.innerHTML = '';
      parts.append(el('div', { style: mono, html: '<b>header</b>\n' + esc(JSON.stringify(r.h, null, 1)) }), el('div', { style: mono, html: '<b>payload</b>\n' + esc(JSON.stringify(r.p, null, 1)) }));
      list.innerHTML = '';
      r.checks.forEach(([k, ok, why]) => list.append(el('div', { style: { display: 'flex', gap: '8px', alignItems: 'baseline', fontSize: '14px' } },
        el('b', { text: ok ? '✓' : '✗', style: { color: ok ? 'var(--ok)' : 'var(--err)', minWidth: '14px' } }),
        el('span', { html: `<b>${esc(k)}</b> <span class="muted">· ${esc(why)}</span>` }))));
      verdict.innerHTML = '';
      const WHY = {
        valid: '<b>Right to accept:</b> all six checks passed, so the API can trust who the user is and what the token allows.',
        expired: '<b>Right to reject:</b> the token is past its expiry time. The app must get a new one with its refresh token. Short lifetimes are what limit a stolen token.',
        aud: '<b>Right to reject:</b> this token was issued for billing-api, not for this API. Accepting it would let a token taken from one API be used at every other one.',
        tamper: '<b>Right to reject:</b> someone changed the payload after it was signed, so the signature no longer fits. This is what stops a user from making themselves admin.',
        wrongkey: '<b>Right to reject:</b> the token was signed by someone who does not have the key of the issuer. Anyone can write a token; only the issuer can sign one.',
        none: '<b>Right to reject:</b> "alg: none" means there is no signature at all. A library that accepts it lets anyone forge any token. Always use a fixed list of allowed algorithms.'
      }[jw.mode];
      verdict.append(el('span', { class: 'w-stat', html: r.ok ? 'result: <b style="color:var(--ok)">200 · accepted</b>' : 'result: <b style="color:var(--err)">401 · rejected</b>' }),
        el('span', { class: 'w-stat', html: `reading the token needs: <b>no key</b>` }), el('span', { class: 'w-stat', html: 'the content is <b>signed, not encrypted</b>: do not put secrets in it' }));
      verdict.append(el('p', { style: { margin: '8px 0 0', fontSize: '14px', flexBasis: '100%' }, html: WHY }));
    }
    run();
  }

  /* ---------- ③ RBAC vs ABAC ---------- */
  const USERS = {
    ana: { id: 'ana', roles: ['customer'], tenant: 'acme', region: 'EU', l: 'Ana · customer · acme · EU' },
    sam: { id: 'sam', roles: ['support'], tenant: 'acme', region: 'EU', l: 'Sam · support · acme · EU' },
    lee: { id: 'lee', roles: ['support'], tenant: 'acme', region: 'US', l: 'Lee · support · acme · US' },
    kim: { id: 'kim', roles: ['admin'], tenant: 'globex', region: 'EU', l: 'Kim · admin · globex · EU' }
  };
  const RES = {
    o42: { id: 'o42', owner: 'ana', tenant: 'acme', region: 'EU', status: 'open', amount: 80, l: 'Order 42 · owner ana · EU · open · €80' },
    o77: { id: 'o77', owner: 'bob', tenant: 'acme', region: 'US', status: 'shipped', amount: 450, l: 'Order 77 · owner bob · US · shipped · €450' }
  };
  const ROLE_PERMS = { customer: ['read', 'cancel'], support: ['read', 'refund'], admin: ['read', 'cancel', 'refund'] };
  let pol = { u: 'ana', r: 'o77', a: 'cancel', hour: 10 };
  function abac(s, r, a, hour) {
    const rules = [
      { n: 'DENY cross-tenant (overrides all)', deny: true, c: [[s.tenant !== r.tenant, `tenant ${s.tenant} ≠ ${r.tenant}`, 'same tenant']] },
      { n: 'admin: anything in own tenant', c: [[s.roles.includes('admin'), 'is admin', 'not admin'], [s.tenant === r.tenant, 'same tenant', 'other tenant']] },
      { n: 'owner: read or cancel until shipped', c: [[s.id === r.owner, 'is owner', 'not the owner'], [['read', 'cancel'].includes(a), 'action ok', 'action not read/cancel'], [a === 'read' || r.status !== 'shipped', 'not shipped', 'already shipped']] },
      { n: 'support: read in own region, 08–20 UTC', c: [[s.roles.includes('support'), 'is support', 'not support'], [a === 'read', 'read', 'action is not read'], [s.region === r.region, 'same region', 'other region'], [hour >= 8 && hour < 20, 'business hours', 'outside 08–20']] },
      { n: 'support: refund ≤ €100 in own region', c: [[s.roles.includes('support'), 'is support', 'not support'], [a === 'refund', 'refund', 'action is not refund'], [r.amount <= 100, '≤ €100', 'amount > €100'], [s.region === r.region, 'same region', 'other region']] }
    ];
    rules.forEach((x) => { const fail = x.c.find((c) => !c[0]); x.match = !fail; x.why = fail ? fail[2] : x.c.map((c) => c[1]).join(' · '); });
    const denied = rules[0].match, allowed = !denied && rules.slice(1).some((x) => x.match);
    return { rules, allowed };
  }
  function policyTab() {
    const sel = (opts, key) => {
      const s = el('select', { 'aria-label': key, style: { font: 'inherit', fontSize: '14px', padding: '6px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text)', maxWidth: '100%' } });
      opts.forEach(([v, l]) => { const o = el('option', { value: v, text: l }); if (String(pol[key]) === String(v)) o.selected = true; s.append(o); });
      s.addEventListener('change', () => { pol[key] = key === 'hour' ? +s.value : s.value; run(); });
      return s;
    };
    const row = (l, s) => el('label', { style: { display: 'grid', gap: '4px', fontSize: '13px', color: 'var(--text-2)' } }, l, s);
    body.append(el('div', { style: { display: 'grid', gridTemplateColumns: ctx.narrow ? '1fr' : '1fr 1fr', gap: '8px', marginBottom: '10px' } },
      row('Who is asking (from the token)', sel(Object.values(USERS).map((u) => [u.id, u.l]), 'u')),
      row('What they want to use (loaded by the service)', sel(Object.values(RES).map((r) => [r.id, r.l]), 'r')),
      row('Action', sel([['read', 'read'], ['cancel', 'cancel'], ['refund', 'refund']], 'a')),
      row('Time now', sel([[10, '10:00 UTC'], [22, '22:00 UTC']], 'hour'))));
    const out = el('div', { style: { display: 'grid', gridTemplateColumns: ctx.narrow ? '1fr' : '1fr 1.4fr', gap: '10px' } });
    const verdict = el('div', { class: 'w-log', style: { fontFamily: 'var(--sans)', fontSize: '14px', maxHeight: 'none' } });
    body.append(out, verdict);
    function card(title, inner) { return el('div', { style: { border: '1px solid var(--border)', borderRadius: '10px', padding: '10px', background: 'var(--surface)' } }, el('b', { text: title }), inner); }
    function run() {
      const s = USERS[pol.u], r = RES[pol.r], a = pol.a;
      const grants = s.roles.filter((ro) => ROLE_PERMS[ro].includes(a));
      const rbacAllow = grants.length > 0;
      const A = abac(s, r, a, pol.hour);
      out.innerHTML = '';
      const rb = el('div', { style: { fontSize: '14px', marginTop: '6px' } });
      Object.entries(ROLE_PERMS).forEach(([ro, ps]) => rb.append(el('div', { style: { opacity: s.roles.includes(ro) ? 1 : 0.45 }, html: `${s.roles.includes(ro) ? '▶' : '·'} <b>${ro}</b>: ${ps.map((p) => p === a ? `<u>${p}</u>` : p).join(', ')}` })));
      rb.append(el('div', { style: { marginTop: '8px', fontWeight: 700, color: rbacAllow ? 'var(--ok)' : 'var(--err)' }, text: rbacAllow ? `ALLOW (role ${grants[0]} has "${a}")` : `DENY (no role has "${a}")` }));
      const ab = el('div', { style: { fontSize: '14px', marginTop: '6px', display: 'grid', gap: '5px' } });
      A.rules.forEach((x) => ab.append(el('div', { html: `<b style="color:${x.match ? (x.deny ? 'var(--err)' : 'var(--ok)') : 'var(--text-3)'}">${x.match ? '●' : '○'}</b> ${esc(x.n)}<br><span class="muted" style="font-size:12.5px">${esc(x.why)}</span>` })));
      ab.append(el('div', { style: { marginTop: '4px', fontWeight: 700, color: A.allowed ? 'var(--ok)' : 'var(--err)' }, text: A.allowed ? 'ALLOW' : (A.rules[0].match ? 'DENY (deny overrides)' : 'DENY (default deny)') }));
      out.append(card('RBAC: decides by role only', rb), card('ABAC: rules over who, what, action and time', ab));
      let msg;
      if (rbacAllow && !A.allowed) {
        const role = grants[0];
        const ruleIdx = A.rules[0].match ? 0 : role === 'admin' ? 1 : role === 'customer' ? 2 : a === 'refund' ? 4 : 3;
        const why = ruleIdx === 0 ? 'the order belongs to another tenant' : A.rules[ruleIdx].why;
        const ex = { customer: 'customer_own_unshipped', support: 'support_eu_business_hours', admin: 'admin_tenant_acme' }[role];
        msg = `<b style="color:var(--err)">RBAC allows too much here. The ABAC answer (deny) is the right one.</b> The role only says "${role} may ${a}". It cannot see the fact that matters: <b>${esc(why)}</b>. To express that with roles you would need roles like <code>${ex}</code>, one for every combination. That is called role explosion. Fix: keep the role, and add an attribute rule in the service.`;
      }
      else if (!rbacAllow && A.allowed) msg = '<b style="color:var(--warn)">RBAC blocks too much here. The ABAC answer (allow) is the right one.</b> The rules allow it from facts that no role captures.';
      else if (A.allowed) msg = '<b style="color:var(--ok)">Both allow, and that is correct.</b> For this case roles are enough. Try another user, Order 77, or 22:00 to see where the two disagree.';
      else msg = '<b>Both deny, and that is correct.</b> ' + (A.rules[0].match ? 'The order belongs to another customer company (tenant), and that deny rule wins whatever the role.' : 'No rule matches, and the safe default is to deny.');
      verdict.innerHTML = msg + '<br><span class="muted">ReBAC (Zanzibar) would instead ask: is there a path <code>user:' + s.id + ' → owner → order:' + r.id.slice(1) + '</code> in the relationship graph?</span>';
    }
    run();
  }

  show();
  ctx.onResize(() => show());
});
