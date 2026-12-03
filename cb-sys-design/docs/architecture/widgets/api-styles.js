/* One product screen fetched via REST, GraphQL and gRPC: real JSON bodies, a real GraphQL field selection,
   real protobuf encoding; round trips, bytes and HTTP caching counted. */
SD.widget('api-styles', function (root, ctx) {
  const { el, svg } = ctx;
  const enc = new TextEncoder();
  const blen = (s) => enc.encode(s).length;
  const opt = { n: 3, rtt: 100, seller: true, text: true, recs: true, warm: false, persisted: false, show: 'rest' };
  const SRV = 8, INNER = 1;   // ms per back-end handler, ms per internal hop (estimates)

  // ---- the back-end data (full resources, as REST would return them) ----
  const lorem = 'Lightweight trail shoe with a grippy outsole, rock plate and breathable mesh upper. ';
  const product = (id, title, cents) => ({
    id, title, priceCents: cents, currency: 'EUR', rating: 4.6, sellerId: '7', stock: 132,
    description: lorem.repeat(4).trim(), categories: ['running', 'trail', 'shoes'],
    images: [1, 2, 3, 4].map((i) => 'https://img.example.com/p/' + id + '/' + i + '.jpg'),
    specs: { weightGrams: 280, dropMm: 6, waterproof: false }, createdAt: '2025-03-01T10:00:00Z', updatedAt: '2026-11-20T08:12:00Z',
    _links: { self: '/v1/products/' + id, seller: '/v1/sellers/7', reviews: '/v1/products/' + id + '/reviews' }
  });
  const P = product('42', 'Trail Runner X', 8999);
  const SELLER = { id: '7', name: 'Alpine Gear Co.', rating: 4.8, joinedAt: '2019-05-02', address: { city: 'Innsbruck', country: 'AT' }, policies: { returns: '30 days', shipping: '2-4 days' }, _links: { self: '/v1/sellers/7' } };
  const REVIEW = (i) => ({ id: 'r' + i, author: 'user' + (100 + i), stars: 5 - (i % 3), title: 'Great grip', text: 'Held well on wet rock and the fit stayed comfortable after 20 km.', createdAt: '2026-10-0' + (1 + i % 9) + 'T12:00:00Z', helpfulVotes: 3 * i, verified: true });
  const RECS = [product('43', 'Trail Runner Lite', 7999), product('51', 'Summit GTX', 12999), product('60', 'Road Glide 2', 9499)];

  // ---- protobuf encoder (proto3 wire format) ----
  function varint(n, out) { while (n > 127) { out.push((n % 128) | 128); n = Math.floor(n / 128); } out.push(n); }
  const key = (f, wt, o) => varint(f * 8 + wt, o);
  function pStr(f, s, o) { if (!s) return; const b = enc.encode(s); key(f, 2, o); varint(b.length, o); b.forEach((x) => o.push(x)); }
  function pInt(f, n, o) { if (!n) return; key(f, 0, o); varint(n, o); }
  function pFloat(f, x, o) { if (!x) return; key(f, 5, o); new Uint8Array(new Float32Array([x]).buffer).forEach((b) => o.push(b)); }
  function pMsg(f, inner, o) { key(f, 2, o); varint(inner.length, o); inner.forEach((x) => o.push(x)); }

  function build() {
    const n = opt.n, revs = Array.from({ length: n }, (_, i) => REVIEW(i));
    // REST: whole resources; wave 2 depends on the sellerId from wave 1
    const restReq = [{ path: 'GET /v1/products/42', wave: 0, body: JSON.stringify(P), cache: 'max-age' }];
    if (opt.seller) restReq.push({ path: 'GET /v1/sellers/7', wave: 1, body: JSON.stringify(SELLER), cache: 'max-age' });
    restReq.push({ path: 'GET /v1/products/42/reviews?limit=' + n, wave: 1, body: JSON.stringify({ items: revs, next: '/v1/products/42/reviews?cursor=abc' }), cache: 'etag' });
    if (opt.recs) restReq.push({ path: 'GET /v1/products/42/recommendations', wave: 1, body: JSON.stringify({ items: RECS }), cache: 'max-age' });
    restReq.forEach((r) => { r.req = 0; r.res = blen(r.body); });
    // GraphQL: real field selection over the same data
    const sel = ['title', 'price', 'rating'];
    const q = 'query ProductPage($id: ID!, $n: Int!) { product(id: $id) { title price rating' + (opt.seller ? ' seller { name }' : '') +
      ' reviews(first: $n) { stars' + (opt.text ? ' text' : '') + ' }' + (opt.recs ? ' recommendations(first: 3) { id title price }' : '') + ' } }';
    const data = { title: P.title, price: P.priceCents, rating: P.rating };
    if (opt.seller) data.seller = { name: SELLER.name };
    data.reviews = revs.map((r) => (opt.text ? { stars: r.stars, text: r.text } : { stars: r.stars }));
    if (opt.recs) data.recommendations = RECS.map((p) => ({ id: p.id, title: p.title, price: p.priceCents }));
    const gqlBody = JSON.stringify({ data: { product: data } });
    const gqlReqBody = opt.persisted ? '' : JSON.stringify({ query: q, variables: { id: '42', n } });
    const gqlPath = opt.persisted ? 'GET /graphql?extensions={"persistedQuery":{"sha256Hash":"9f2c…"}}&variables=…' : 'POST /graphql';
    // gRPC: purpose-built GetProductPage RPC, protobuf-encoded
    const reqB = []; pStr(1, '42', reqB); pInt(2, n, reqB); pInt(3, opt.recs ? 1 : 0, reqB);
    const page = [];
    const pb = []; pStr(1, P.id, pb); pStr(2, P.title, pb); pInt(3, P.priceCents, pb); pFloat(4, P.rating, pb); pMsg(1, pb, page);
    if (opt.seller) { const sb = []; pStr(1, SELLER.name, sb); pMsg(2, sb, page); }
    revs.forEach((r) => { const rb = []; pInt(1, r.stars, rb); if (opt.text) pStr(2, r.text, rb); pMsg(3, rb, page); });
    if (opt.recs) RECS.forEach((p) => { const cb = []; pStr(1, p.id, cb); pStr(2, p.title, cb); pInt(3, p.priceCents, cb); pMsg(4, cb, page); });
    const lanes = [
      { id: 'rest', name: 'REST', reqs: restReq },
      { id: 'gql', name: 'GraphQL', reqs: [{ path: gqlPath, wave: 0, req: blen(gqlReqBody), res: blen(gqlBody), body: gqlBody, reqBody: gqlReqBody, cache: opt.persisted ? 'etag' : 'none', inner: 2 }] },
      { id: 'grpc', name: 'gRPC', reqs: [{ path: 'POST /shop.v1.PageService/GetProductPage', wave: 0, req: reqB.length + 5, res: page.length + 5, bytes: page, reqBytes: reqB, cache: 'none', inner: 2 }] }
    ];
    // repeat visit: apply the browser HTTP cache
    lanes.forEach((L) => {
      L.reqs.forEach((r) => {
        r.state = 'net';
        if (!opt.warm) return;
        if (r.cache === 'max-age') { r.state = 'hit'; r.req = 0; r.res = 0; }
        else if (r.cache === 'etag') { r.state = '304'; r.res = 0; }
      });
      const waves = [...new Set(L.reqs.filter((r) => r.state !== 'hit').map((r) => r.wave))].sort();
      let t = 0;
      L.waves = waves.map((w) => { const rs = L.reqs.filter((r) => r.wave === w && r.state !== 'hit'); const inner = Math.max(...rs.map((r) => r.inner || 0)); const d = opt.rtt + SRV + inner * (INNER + SRV); const o = { start: t, dur: d, reqs: rs }; t += d; return o; });
      L.ms = t; L.trips = waves.length; L.calls = L.reqs.filter((r) => r.state !== 'hit').length;
      L.bytes = L.reqs.reduce((a, r) => a + r.req + r.res, 0);
    });
    return { lanes, q, gqlBody, gqlReqBody, page, reqB, restReq };
  }

  // ---- controls ----
  const rng = (label, min, max, k, unit) => {
    const out = el('b', { text: opt[k] + (unit || '') });
    const i = el('input', { type: 'range', min, max, value: opt[k], 'aria-label': label });
    i.addEventListener('input', () => { opt[k] = +i.value; out.textContent = opt[k] + (unit || ''); render(true); });
    return el('label', null, label + ' ', out, ' ', i);
  };
  const tog = (label, k) => {
    const b = el('button', { class: 'btn' });
    const sync = () => { b.textContent = label + ': ' + (opt[k] ? 'on' : 'off'); b.classList.toggle('primary', !!opt[k]); };
    b.onclick = () => { opt[k] = !opt[k]; sync(); render(true); };
    sync(); return b;
  };
  root.append(
    el('div', { class: 'w-controls' }, rng('Reviews shown', 1, 20, 'n'), rng('Round trip', 10, 300, 'rtt', ' ms')),
    el('div', { class: 'w-controls' }, el('label', null, 'The screen shows: '), tog('Seller', 'seller'), tog('Review text', 'text'), tog('Recommendations', 'recs')),
    el('div', { class: 'w-controls' }, tog('↻ Repeat visit (answers already cached)', 'warm'), tog('GraphQL as cacheable GET (persisted query)', 'persisted'))
  );
  const stage = el('div', { class: 'w-stage' });
  const statsEl = el('div', { class: 'w-stats' });
  const tabs = el('div', { class: 'w-controls' });
  const pre = el('pre', { style: { margin: '6px 0 0', padding: '10px', maxHeight: '260px', overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all', fontSize: '12.5px', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '8px' } });
  const logEl = el('div', { class: 'w-log', 'aria-live': 'polite' });
  root.append(stage, statsEl, tabs, pre, logEl);
  [['rest', 'Show REST answers'], ['gql', 'Show GraphQL query + answer'], ['grpc', 'Show gRPC bytes']].forEach(([v, l]) => {
    const b = el('button', { class: 'btn', text: l }); b._v = v;
    b.onclick = () => { opt.show = v; paintTabs(); render(false); };
    tabs.append(b);
  });
  function paintTabs() { [...tabs.children].forEach((b) => b.classList.toggle('primary', b._v === opt.show)); }
  paintTabs();

  const fmtB = (b) => (b >= 1024 ? (b / 1024).toFixed(1) + ' KB' : b + ' B');
  const hex = (arr, max) => arr.slice(0, max).map((x) => x.toString(16).padStart(2, '0')).join(' ') + (arr.length > max ? ' …' : '');
  const cut = (s, k) => (s.length > k ? s.slice(0, k) + ' … (' + fmtB(blen(s)) + ' total)' : s);
  let anim = null, loopH = null;

  function render(animate) {
    const M = build(), narrow = ctx.narrow;
    const W = narrow ? 360 : 640, laneH = narrow ? 104 : 74, top = 6;
    const bx = narrow ? 8 : 200, bw = W - bx - 8;
    const H = top + laneH * 3 + (narrow ? 26 : 24);
    const maxT = Math.max(...M.lanes.map((L) => L.ms), 1);
    const scale = bw / maxT;
    stage.innerHTML = '';
    const S = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Timeline of requests per API style' });
    const T = (x, y, t, f, w, fill, a) => svg('text', { x, y, text: t, 'text-anchor': a || 'start', fill: fill || 'var(--text)', style: `font:${w || 600} ${f}px var(--sans)` });
    const col = { rest: 'var(--warn)', gql: 'var(--accent)', grpc: 'var(--ok)' };
    const bars = [];
    const best = Math.min(...M.lanes.map((L) => L.ms));
    M.lanes.forEach((L, li) => {
      const y0 = top + li * laneH;
      S.append(svg('rect', { x: 2, y: y0, width: W - 4, height: laneH - 6, rx: 8, fill: 'var(--surface-2)', stroke: L.ms === best ? col[L.id] : 'var(--border)', 'stroke-width': L.ms === best ? 2 : 1 }));
      const f1 = narrow ? 15 : 14, f2 = narrow ? 13.5 : 12.5;
      const head = L.name + (L.ms === best ? ' ★ fastest' : '');
      const sum = L.trips + ' trip' + (L.trips === 1 ? '' : 's') + ' · ' + L.calls + ' call' + (L.calls === 1 ? '' : 's') + ' · ' + fmtB(L.bytes) + ' · ' + Math.round(L.ms) + ' ms';
      if (narrow) { S.append(T(12, y0 + 20, head, f1, 700, col[L.id])); S.append(T(12, y0 + 40, sum, f2, 600)); }
      else { S.append(T(12, y0 + 26, head, f1, 700, col[L.id])); S.append(T(12, y0 + 46, sum, f2, 600, 'var(--text-3)')); }
      const by = y0 + (narrow ? 50 : 10), rows = Math.max(1, ...L.waves.map((w) => w.reqs.length)), rh = Math.min(10, ((laneH - (narrow ? 62 : 22)) - (rows - 1) * 3) / rows);
      if (!L.waves.length) S.append(T(bx + 4, by + 22, 'all from the browser cache: 0 trips ✓', f2, 600, 'var(--ok)'));
      L.waves.forEach((wv) => wv.reqs.forEach((r, k) => {
        const rect = svg('rect', { x: bx + wv.start * scale, y: by + k * (rh + 3), width: animate && !ctx.reduced ? 0 : Math.max(2, wv.dur * scale - 2), height: rh, rx: 3, fill: r.state === '304' ? 'var(--text-3)' : col[L.id], opacity: 0.85 });
        S.append(rect); bars.push({ rect, start: wv.start, dur: wv.dur, w: Math.max(2, wv.dur * scale - 2) });
      }));
    });
    const ay = top + laneH * 3 + (narrow ? 16 : 14);
    S.append(svg('line', { x1: bx, y1: ay - 10, x2: bx + bw, y2: ay - 10, stroke: 'var(--border)' }));
    S.append(T(bx, ay + 4, '0 ms', narrow ? 13 : 12, 500, 'var(--text-3)'));
    S.append(T(bx + bw, ay + 4, Math.round(maxT) + ' ms', narrow ? 13 : 12, 500, 'var(--text-3)', 'end'));
    stage.append(S);
    if (animate && !ctx.reduced) anim = { t: 0, bars, total: maxT };

    statsEl.innerHTML = '';
    const [R, G, Gr] = M.lanes;
    const need = blen(M.gqlBody);
    [['REST downloads', opt.warm ? 'mostly cached' : (R.bytes / need).toFixed(1) + '× the bytes the screen needs'], ['same answer as JSON (GraphQL) vs protobuf (gRPC)', fmtB(G.reqs[0].res) + ' vs ' + fmtB(Gr.reqs[0].res)], ['GraphQL request size', G.reqs[0].req ? fmtB(G.reqs[0].req) + ' of query text' : 'a short hash only']]
      .forEach(([k, v]) => statsEl.append(el('span', { class: 'w-stat', html: `${k}: <b>${v}</b>` })));

    if (opt.show === 'rest') pre.textContent = M.restReq.map((r) => r.path + '   [' + (r.state === 'hit' ? 'browser cache HIT, 0 bytes' : r.state === '304' ? '304 Not Modified, no body' : (r.cache === 'etag' ? 'ETag, no-cache' : 'Cache-Control: max-age=60') + ', ' + fmtB(r.res)) + ']\n' + (r.state === 'net' ? cut(r.body, 260) + '\n' : '')).join('\n');
    else if (opt.show === 'gql') pre.textContent = (opt.persisted ? M.lanes[1].reqs[0].path + '\n(query text stored on the server, looked up by hash)\n' : 'POST /graphql  (' + fmtB(blen(M.gqlReqBody)) + ' request body)\n' + M.q + '\n') + '\n→ ' + (G.reqs[0].state === '304' ? '304 Not Modified (persisted GET revalidated; cached body below)' : '200 OK  ' + fmtB(blen(M.gqlBody))) + '\n' + cut(M.gqlBody, 420);
    else pre.textContent = 'POST /shop.v1.PageService/GetProductPage  (HTTP/2, content-type: application/grpc)\nrequest  ' + M.reqB.length + ' B + 5 B frame prefix: ' + hex(M.reqB, 24) +
      '\nresponse ' + M.page.length + ' B + 5 B frame prefix:\n' + hex(M.page, 72) +
      '\n\nFirst bytes decoded: 0a = field 1 (product), wire type 2 (length-delimited); then its length; inside, 0a 02 34 32 = field 1 "42"; 18 = field 3 varint (price_cents). Field names never travel: only numbers.';

    logEl.innerHTML = '';
    const lines = [];
    if (!opt.warm) lines.push(R.ms > G.ms ? `✅ <b>First load: GraphQL or gRPC is the right choice for your own app.</b> They need 1 round trip (${Math.round(G.ms)} ms and ${Math.round(Gr.ms)} ms) where REST needs ${R.trips} (${Math.round(R.ms)} ms), and REST downloads ${(R.bytes / need).toFixed(1)}× the bytes. gRPC is smallest, but a browser cannot call it directly, so use GraphQL for apps and gRPC between services.` : 'On this first load the three styles take about the same time.');
    else lines.push(R.ms < G.ms ? `✅ <b>Repeat visit: REST is the right choice for data that is read again and again</b>, such as a public catalogue. Most answers come from the cache, so REST needs ${Math.round(R.ms)} ms against ${Math.round(G.ms)} ms for GraphQL. ⚠ GraphQL over POST and gRPC download everything again.` : `Repeat visit: REST now reuses its cached answers and sends only ${fmtB(R.bytes)} over the network.`);
    lines.push(`Why REST is slower at first: it needs the product before it can ask for the seller (it needs the <code>sellerId</code>), so its calls go out in <b>${R.trips} wave(s)</b>. Each wave costs one ${opt.rtt} ms round trip.`);
    lines.push(`GraphQL and gRPC make <b>one</b> trip. Their server collects the data from the other services inside the data centre, where each hop takes about ${INNER} ms (<em>estimate</em>).`);
    if (opt.warm) lines.push(`How the cache helps: REST answers marked <code>max-age</code> come straight from the <b>browser cache</b> with no request at all. For the reviews the browser asks "has this changed?" and gets a short <b>304 Not Modified</b>. GraphQL ${opt.persisted ? 'sent as a persisted GET can ask the same question, so it also gets a 304' : 'over POST is not cached. <b>To fix that,</b> turn on "GraphQL as cacheable GET"'}. gRPC has no HTTP cache.`);
    else lines.push('Next: turn on <b>Repeat visit</b> to see what HTTP caching gives REST, and what GraphQL over POST and gRPC miss.');
    lines.forEach((t) => logEl.append(el('div', { html: t })));
  }
  loopH = ctx.loop((dt) => {
    if (!anim) return;
    anim.t += dt * (anim.total / 1400);
    anim.bars.forEach((b) => { const k = Math.max(0, Math.min(1, (anim.t - b.start) / b.dur)); b.rect.setAttribute('width', b.w * k); });
    if (anim.t >= anim.total) anim = null;
  });
  render(true);
  ctx.onResize(() => render(false));
});
