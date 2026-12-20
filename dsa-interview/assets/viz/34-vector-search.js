/* Widgets for pages/34-vector-search.html
   Everything here is drawn in 2 dimensions so it can be seen. Real embeddings have hundreds.
   p34-knn    exact k nearest neighbours: click to place the query, count the comparisons
   p34-curse  distance concentration: histogram of distances and nearest/farthest ratio against dimensions
   p34-lsh    random-hyperplane LSH: lines through the origin cut the plane into buckets
   p34-ivf    IVF: k-means cells, nprobe slider, recall against points scanned
   p34-pq     product quantization: a vector cut into chunks, each snapped to a codebook centre
   p34-hnsw   HNSW: a real 3-layer graph, greedy descent then a beam search of width ef (played)   */
(function () {
  'use strict';

  function css() {
    if (document.getElementById('p34-style')) return;
    var st = document.createElement('style');
    st.id = 'p34-style';
    st.textContent = [
      '.p34-click{cursor:crosshair;touch-action:manipulation}',
      '.p34-q{fill:var(--v-active);stroke:var(--v-stage);stroke-width:2;pointer-events:none}',
      '.p34-q.soft{opacity:.35}',
      '.p34-cell{fill:transparent;stroke:var(--border-strong);stroke-width:1.2;transition:fill .25s}',
      '.p34-cell.on{fill:color-mix(in srgb,var(--v-frontier) 24%,transparent)}',
      '.p34-ring{fill:none;stroke:var(--v-path);stroke-width:1.6;stroke-dasharray:5 4;pointer-events:none}',
      '.p34-txt{font:600 12px var(--sans);fill:var(--text-soft)}',
      '.p34-txt.ink{fill:var(--text)}',
      '.p34-num{font:600 12px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central}',
      '.p34-box{fill:var(--bg-card);stroke:var(--border-strong);stroke-width:1.2}',
      '.p34-box.code{fill:color-mix(in srgb,var(--v-done) 22%,var(--bg-card));stroke:var(--v-done)}',
      '.p34-box.act{fill:color-mix(in srgb,var(--v-active) 16%,var(--bg-card));stroke:var(--v-active)}',
      '.p34-plot{fill:var(--bg-card);stroke:var(--border-strong);stroke-width:1.2;cursor:crosshair}',
      '.p34-speck{fill:var(--text-soft);opacity:.3;pointer-events:none}',
      '.p34-layer{fill:color-mix(in srgb,var(--v-idle) 45%,transparent);stroke:var(--border-strong);stroke-width:1.2;cursor:crosshair;transition:opacity .3s}',
      '.p34-fade{opacity:.4;transition:opacity .3s}',
      '.p34-full{opacity:1;transition:opacity .3s}',
      '.p34-drop{stroke:var(--v-path);stroke-width:2.2;stroke-dasharray:4 4;fill:none}',
      '.p34-bar{fill:var(--v-frontier)}',
      '.p34-axis{stroke:var(--svg-stroke);stroke-width:1.2;fill:none}',
      '.p34-curve{stroke:var(--accent);stroke-width:2.4;fill:none}',
      '.p34-plane{stroke:var(--text-soft);stroke-width:1.4}',
      '.p34-wedge{fill:color-mix(in srgb,var(--v-frontier) 24%,transparent);stroke:none;pointer-events:none}',
      '.p34-meters{display:grid;grid-template-columns:1fr 1fr;gap:10px 18px;margin:12px 0 0}',
      '.p34-meter-l{display:flex;justify-content:space-between;gap:8px;font-size:.8rem;color:var(--text-soft);margin-bottom:4px}',
      '.p34-meter-l b{color:var(--text);font-family:var(--mono)}',
      '@media (max-width:560px){.p34-meters{grid-template-columns:1fr}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- shared helpers ---------- */
  function svgXY(svg, e) {
    var m = svg.getScreenCTM();
    if (!m) return null;
    var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    var p = pt.matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  function hyp(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  /* Points in a W x H box: most sit in a few blobs (topics), the rest are scattered. */
  function makeCloud(rnd, n, W, H) {
    var blobs = [[0.2, 0.28], [0.72, 0.24], [0.46, 0.6], [0.83, 0.74], [0.2, 0.8]], out = [], guard = 0;
    function g() { return (rnd() + rnd() + rnd() + rnd() - 2) * 0.9; }
    while (out.length < n && guard++ < 20000) {
      var x, y;
      if (rnd() < 0.72) { var b = blobs[Math.floor(rnd() * blobs.length)]; x = b[0] * W + g() * W * 0.14; y = b[1] * H + g() * H * 0.18; }
      else { x = rnd() * W; y = rnd() * H; }
      if (x < 12 || x > W - 12 || y < 12 || y > H - 12) continue;
      var p = { x: x, y: y };
      if (out.some(function (o) { return hyp(o, p) < 10; })) continue;
      p.id = out.length; out.push(p);
    }
    return out;
  }
  /* ids of the k points nearest to q, nearest first: the brute-force truth */
  function nearestIds(pts, q, kk, dist) {
    dist = dist || hyp;
    return pts.map(function (p, i) { return [dist(p, q), i]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, kk).map(function (e) { return e[1]; });
  }
  /* Lloyd's k-means on objects with numeric fields listed in `dims` */
  function kMeans(pts, kk, rnd, iters, dims) {
    dims = dims || ['x', 'y'];
    function d2(a, b) { var s = 0; dims.forEach(function (f) { s += (a[f] - b[f]) * (a[f] - b[f]); }); return s; }
    var cs = [], used = {}, guard = 0;
    while (cs.length < kk && guard++ < 5000) { var i = Math.floor(rnd() * pts.length); if (!used[i]) { used[i] = 1; var c = {}; dims.forEach(function (f) { c[f] = pts[i][f]; }); cs.push(c); } }
    var assign = [];
    for (var it = 0; it <= iters; it++) {
      var sum = cs.map(function () { var o = { n: 0 }; dims.forEach(function (f) { o[f] = 0; }); return o; });
      pts.forEach(function (p, pi) {
        var best = 0, bd = Infinity;
        cs.forEach(function (c2, ci) { var dd = d2(p, c2); if (dd < bd) { bd = dd; best = ci; } });
        assign[pi] = best; sum[best].n++; dims.forEach(function (f) { sum[best][f] += p[f]; });
      });
      if (it === iters) break;                       /* last pass only assigns */
      cs.forEach(function (c3, ci) { if (sum[ci].n) dims.forEach(function (f) { c3[f] = sum[ci][f] / sum[ci].n; }); });
    }
    return { centres: cs, assign: assign };
  }
  /* The Voronoi cell of centre i inside the box: clip the box by the bisector with every other centre. */
  function voronoiCell(cs, i, W, H) {
    var poly = [[0, 0], [W, 0], [W, H], [0, H]], a = cs[i];
    cs.forEach(function (b, j) {
      if (j === i || !poly.length) return;
      var nx = b.x - a.x, ny = b.y - a.y, lim = (b.x * b.x + b.y * b.y - a.x * a.x - a.y * a.y) / 2, out = [];
      for (var t = 0; t < poly.length; t++) {
        var P = poly[t], Q = poly[(t + 1) % poly.length];
        var fp = nx * P[0] + ny * P[1] - lim, fq = nx * Q[0] + ny * Q[1] - lim;
        if (fp <= 0) out.push(P);
        if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) { var u = fp / (fp - fq); out.push([P[0] + u * (Q[0] - P[0]), P[1] + u * (Q[1] - P[1])]); }
      }
      poly = out;
    });
    return poly;
  }
  function diamond(k, x, y, r, cls) { return k.s('path', { class: 'p34-q' + (cls ? ' ' + cls : ''), d: 'M' + x + ',' + (y - r) + ' L' + (x + r) + ',' + y + ' L' + x + ',' + (y + r) + ' L' + (x - r) + ',' + y + ' z' }); }
  function note(k) { return k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div')); }
  function meter(k, label, color) {
    var val = k.h('b'), bar = k.h('div', { class: 'viz-meter', style: { '--pct': '0%', '--mc': color } }, k.h('i'));
    return { el: k.h('div', k.h('div', { class: 'p34-meter-l' }, k.h('span', label), val), bar), set: function (p, t) { bar.style.setProperty('--pct', Math.round(p) + '%'); val.textContent = t; } };
  }
  function inBox(p, W, H) { return p && p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H; }

  /* ------------------------------------------------------------------
     1. Exact k nearest neighbours: every query touches every point
     ------------------------------------------------------------------ */
  DSA.viz('p34-knn', function (body, k) {
    css();
    var W = 440, H = 300, all = makeCloud(k.rng(341), 200, W, H);
    var n = 60, K = 3, metric = 'l2', q = { x: 262, y: 132 }, O = { x: W / 2, y: H / 2 }, scan = n, token = 0;
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', class: 'p34-click', 'aria-label': 'Point cloud with a query point and its nearest neighbours' });
    var gAux = k.s('g'), gPts = k.s('g'), gQ = k.s('g');
    svg.appendChild(gAux); svg.appendChild(gPts); svg.appendChild(gQ);
    var dots = all.map(function (p) { var g = k.s('g', { class: 'g-node' }, k.s('circle', { cx: p.x, cy: p.y, r: 4.5 })); gPts.appendChild(g); return g; });
    var vars = k.vars(), out = note(k);

    function dist(p, qq) {
      if (metric === 'l2') return hyp(p, qq);
      var ax = p.x - O.x, ay = p.y - O.y, bx = qq.x - O.x, by = qq.y - O.y, den = Math.hypot(ax, ay) * Math.hypot(bx, by);
      return den ? 1 - (ax * bx + ay * by) / den : 1;
    }
    function render() {
      var pts = all.slice(0, n), done = scan >= n, kk = Math.min(K, n);
      var top = done ? nearestIds(pts, q, kk, dist) : [];
      dots.forEach(function (g, i) {
        g.style.display = i < n ? '' : 'none';
        g.setAttribute('class', 'g-node' + (top.indexOf(i) >= 0 ? ' s-path' : (!done && i < scan ? ' s-compare' : '')));
      });
      gAux.textContent = ''; gQ.textContent = '';
      if (metric === 'cos') {
        gAux.appendChild(k.s('circle', { cx: O.x, cy: O.y, r: 3.5, fill: 'var(--text)' }));
        gAux.appendChild(k.s('text', { x: O.x + 8, y: O.y + 15, class: 'p34-txt ink', text: 'origin (0, 0)' }));
        gAux.appendChild(k.s('path', { class: 'g-edge s-active', d: 'M' + O.x + ',' + O.y + ' L' + q.x + ',' + q.y }));
        top.forEach(function (i) { gAux.appendChild(k.s('path', { class: 'g-edge s-path', d: 'M' + O.x + ',' + O.y + ' L' + pts[i].x + ',' + pts[i].y })); });
      } else if (done) {
        top.forEach(function (i) { gAux.appendChild(k.s('path', { class: 'g-edge s-path', d: 'M' + q.x + ',' + q.y + ' L' + pts[i].x + ',' + pts[i].y })); });
        gAux.appendChild(k.s('circle', { class: 'p34-ring', cx: q.x, cy: q.y, r: hyp(pts[top[top.length - 1]], q) }));
      }
      gQ.appendChild(diamond(k, q.x, q.y, 9));
      vars.set({ 'points n': n, 'distance computations': Math.min(scan, n) + ' of ' + n, 'numbers read (n × d)': Math.min(scan, n) * 2 });
      out.firstChild.innerHTML = !done ? 'Measuring the distance from the query to every point, one at a time…'
        : metric === 'l2'
          ? 'The query was compared with <b>all ' + n + ' points</b>, and the ' + kk + ' closest were kept. The dashed circle passes through neighbour number ' + kk + ': nothing else is inside it. The answer is exact, and the work grows with n. Ten million vectors of 768 numbers would need 7.68 billion multiplications for this one query.'
          : 'Cosine compares <b>directions from the origin</b>, and ignores how far out a point is. The ' + kk + ' purple points have the smallest angle to the query arrow. Some of them are far from the query in a straight line. The work is the same: all ' + n + ' points were compared.';
    }
    function run() {
      var my = ++token;
      if (k.reduced) { scan = n; render(); return; }
      scan = 0; var t0 = performance.now();
      (function tick() {
        if (my !== token) return;
        scan = Math.min(n, Math.round((performance.now() - t0) / 500 * n)); render();
        if (scan < n) requestAnimationFrame(tick);
      })();
    }
    svg.addEventListener('click', function (e) { var p = svgXY(svg, e); if (!inBox(p, W, H)) return; q = { x: k.clamp(p.x, 8, W - 8), y: k.clamp(p.y, 8, H - 8) }; run(); });
    body.appendChild(k.tools(
      k.seg([['l2', 'Euclidean'], ['cos', 'Cosine']], metric, function (v) { metric = v; scan = n; token++; render(); }, { name: 'Distance',
        help: '<b>Euclidean</b> is the straight-line distance, so the 3 nearest sit inside a small circle round the query. <b>Cosine</b> compares only the direction from the origin, so the 3 nearest lie along the query\'s arrow and can be far away. Both still compare the query with every point.' }),
      k.slider({ label: 'points n =', name: 'Points n', min: 10, max: 200, step: 10, value: n, width: 130, on: function (v) { n = v; scan = n; token++; render(); },
        help: 'How many vectors are stored. Raise it and "distance computations" rises with it one for one, because an exact search must measure every point to be sure none is closer.' })));
    k.explain('Click the picture', 'Moves the query (the diamond) there and runs the search again: the points flash as each is measured, then the 3 nearest are kept.');
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['active', 'the query (click the picture to move it)'], ['compare', 'being compared'], ['path', 'the 3 nearest']]));
    render();
  });

  /* ------------------------------------------------------------------
     2. Distance concentration: why space-partitioning trees stop helping
     ------------------------------------------------------------------ */
  DSA.viz('p34-curse', function (body, k) {
    css();
    var DIMS = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024], N = 300, BINS = 36, seed = 5, di = 0, stats = [];
    function compute() {
      var rnd = k.rng(seed);
      stats = DIMS.map(function (d) {
        var q = [], ds = [], i, j;
        for (j = 0; j < d; j++) q.push(rnd());
        for (i = 0; i < N; i++) { var s = 0; for (j = 0; j < d; j++) { var x = rnd() - q[j]; s += x * x; } ds.push(Math.sqrt(s)); }
        var mn = Math.min.apply(null, ds), mx = Math.max.apply(null, ds), hist = new Array(BINS).fill(0);
        ds.forEach(function (v) { hist[Math.min(BINS - 1, Math.floor(v / mx * BINS))]++; });
        return { d: d, min: mn, max: mx, hist: hist, ratio: mn / mx };
      });
    }
    var W = 440, H = 318, X0 = 34, X1 = 424, TY0 = 40, TY1 = 150, BY0 = 206, BY1 = 286;
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Histogram of distances and the ratio of nearest to farthest distance' });
    var vars = k.vars(), out = note(k);
    function t(x, y, text, cls, anchor) { return k.s('text', { x: x, y: y, class: 'p34-txt' + (cls ? ' ' + cls : ''), 'text-anchor': anchor || 'start', text: text }); }
    function render() {
      var s = stats[di]; svg.textContent = '';
      svg.appendChild(t(X0, 16, 'How far are ' + N + ' random points from the query?', 'ink'));
      var top = Math.max.apply(null, s.hist), bw = (X1 - X0) / BINS;
      s.hist.forEach(function (c, i) {
        if (!c) return;
        var hgt = c / top * (TY1 - TY0);
        svg.appendChild(k.s('rect', { class: 'p34-bar', x: X0 + i * bw + 0.5, y: TY1 - hgt, width: bw - 1, height: hgt, rx: 1.5 }));
      });
      svg.appendChild(k.s('path', { class: 'p34-axis', d: 'M' + X0 + ',' + TY1 + ' H' + X1 }));
      var nx = X0 + s.min / s.max * (X1 - X0);
      svg.appendChild(k.s('path', { d: 'M' + nx + ',' + (TY0 - 8) + ' V' + (TY1 + 5), stroke: 'var(--v-done)', 'stroke-width': 2.5 }));
      svg.appendChild(k.s('path', { d: 'M' + X1 + ',' + (TY0 - 8) + ' V' + (TY1 + 5), stroke: 'var(--v-bad)', 'stroke-width': 2.5 }));
      svg.appendChild(t(X0 - 6, TY1 + 4, '0', '', 'end'));
      svg.appendChild(t(Math.max(X0 + 44, Math.min(nx, X1 - 90)), TY1 + 18, 'nearest ' + s.min.toFixed(2), 'ink', 'middle'));
      svg.appendChild(t(X1, TY1 + 18, 'farthest ' + s.max.toFixed(2), 'ink', 'end'));
      /* bottom: the ratio for every dimension count */
      svg.appendChild(t(X0, BY0 - 14, 'nearest ÷ farthest, by number of dimensions', 'ink'));
      svg.appendChild(k.s('path', { class: 'p34-axis', d: 'M' + X0 + ',' + BY0 + ' V' + BY1 + ' H' + X1 }));
      svg.appendChild(k.s('path', { class: 'p34-axis', 'stroke-dasharray': '4 4', d: 'M' + X0 + ',' + BY0 + ' H' + X1 }));
      svg.appendChild(t(X0 - 6, BY0 + 4, '1', '', 'end')); svg.appendChild(t(X0 - 6, BY1 + 4, '0', '', 'end'));
      var px = function (i) { return X0 + 14 + i * (X1 - X0 - 28) / (DIMS.length - 1); }, py = function (r) { return BY1 - r * (BY1 - BY0); };
      svg.appendChild(k.s('path', { class: 'p34-curve', d: stats.map(function (st, i) { return (i ? 'L' : 'M') + px(i) + ',' + py(st.ratio); }).join(' ') }));
      stats.forEach(function (st, i) {
        svg.appendChild(k.s('circle', { cx: px(i), cy: py(st.ratio), r: i === di ? 7 : 3.5, fill: i === di ? 'var(--v-active)' : 'var(--accent)', stroke: 'var(--v-stage)', 'stroke-width': 1.5 }));
        if (i % 2 === 0 || i === di) svg.appendChild(t(px(i), BY1 + 18, String(st.d), i === di ? 'ink' : '', 'middle'));
      });
      vars.set({ dimensions: s.d, nearest: s.min.toFixed(2), farthest: s.max.toFixed(2), 'nearest ÷ farthest': s.ratio.toFixed(2) });
      var times = (s.max / s.min);
      out.firstChild.innerHTML = s.ratio < 0.25
        ? 'In <b>' + s.d + ' dimensions</b> the farthest point is ' + times.toFixed(times < 10 ? 1 : 0) + ' times as far as the nearest. "Near" and "far" are very different, so a tree can discard whole regions that are plainly too far away.'
        : s.ratio < 0.7
          ? 'In <b>' + s.d + ' dimensions</b> the bars have pulled away from 0 and bunched up. The farthest point is only ' + times.toFixed(1) + ' times as far as the nearest. Fewer regions are plainly too far to matter.'
          : 'In <b>' + s.d + ' dimensions</b> all ' + N + ' points sit at almost the same distance: the farthest is only ' + times.toFixed(2) + ' times as far as the nearest. A tree cannot rule out any region, because every region might hold a point that is just as close. It ends up visiting nearly all of them.';
    }
    body.appendChild(k.tools(
      k.slider({ label: 'dimensions =', name: 'Dimensions', min: 0, max: DIMS.length - 1, value: di, width: 200, fmt: function (v) { return DIMS[v]; }, on: function (v) { di = v; render(); },
        help: 'How many numbers each random point has. Slide right and the histogram bunches into a narrow spike far from 0, and "nearest ÷ farthest" climbs towards 1, because each extra coordinate adds a little random distance to every point alike.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(out);
    compute(); render();
  });

  /* ------------------------------------------------------------------
     3. Random-hyperplane LSH: each line gives one bit, the bits name a bucket
     ------------------------------------------------------------------ */
  DSA.viz('p34-lsh', function (body, k) {
    css();
    var W = 440, H = 300, O = { x: W / 2, y: H / 2 }, P = 3, seed = 3, K = 5, pts = [], planes = [], q = { x: 330, y: 92 };
    (function () {
      var rnd = k.rng(12), guard = 0;
      while (pts.length < 70 && guard++ < 5000) {
        var p = { x: 14 + rnd() * (W - 28), y: 14 + rnd() * (H - 28) };
        if (hyp(p, O) < 26 || pts.some(function (o) { return hyp(o, p) < 12; })) continue;
        pts.push(p);
      }
    })();
    function newPlanes() { var rnd = k.rng(seed); planes = []; for (var i = 0; i < 6; i++) planes.push((i + 0.15 + rnd() * 0.7) * Math.PI / 6 + seed); }
    function code(p) { var s = ''; for (var i = 0; i < P; i++) s += (Math.cos(planes[i]) * (p.x - O.x) + Math.sin(planes[i]) * (p.y - O.y)) >= 0 ? '1' : '0'; return s; }
    function cosDist(p, qq) { var ax = p.x - O.x, ay = p.y - O.y, bx = qq.x - O.x, by = qq.y - O.y; return 1 - (ax * bx + ay * by) / ((Math.hypot(ax, ay) * Math.hypot(bx, by)) || 1); }
    var clip = 'p34c' + Math.floor(Math.random() * 1e9);
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', class: 'p34-click', style: 'overflow:hidden', 'aria-label': 'Lines through the origin cut the plane into buckets' });
    var vars = k.vars(), out = note(k);
    function render() {
      svg.textContent = '';
      svg.appendChild(k.s('defs', k.s('clipPath', { id: clip }, k.s('rect', { x: 0, y: 0, width: W, height: H }))));
      var g = k.s('g', { 'clip-path': 'url(#' + clip + ')' }); svg.appendChild(g);
      /* wedge boundaries: each plane is a line through the origin, so it gives two rays */
      var TWO = Math.PI * 2, rays = [];
      for (var i = 0; i < P; i++) { rays.push(((planes[i] + Math.PI / 2) % TWO + TWO) % TWO); rays.push(((planes[i] + 3 * Math.PI / 2) % TWO + TWO) % TWO); }
      rays.sort(function (a, b) { return a - b; });
      var qa = (Math.atan2(q.y - O.y, q.x - O.x) + TWO) % TWO, R = 500, qc = code(q);
      rays.forEach(function (a, ri) {
        var b = rays[(ri + 1) % rays.length], span = ((b - a) % TWO + TWO) % TWO || TWO, mid = a + span / 2;
        var inside = ((qa - a) % TWO + TWO) % TWO < span;
        if (inside) g.appendChild(k.s('path', { class: 'p34-wedge', d: 'M' + O.x + ',' + O.y + ' L' + (O.x + R * Math.cos(a)) + ',' + (O.y + R * Math.sin(a)) + ' A' + R + ',' + R + ' 0 0 1 ' + (O.x + R * Math.cos(mid)) + ',' + (O.y + R * Math.sin(mid)) + ' A' + R + ',' + R + ' 0 0 1 ' + (O.x + R * Math.cos(b)) + ',' + (O.y + R * Math.sin(b)) + ' z' }));
        var lab = { x: O.x + 178 * Math.cos(mid), y: O.y + 122 * Math.sin(mid) };
        if (span > 0.3 || inside) g.appendChild(k.s('text', { x: lab.x, y: lab.y, class: 'g-wt', style: { fontSize: '12.5px', fill: inside ? 'var(--text)' : 'var(--text-soft)' }, text: code(lab) }));
      });
      for (i = 0; i < P; i++) {
        var dx = -Math.sin(planes[i]) * R, dy = Math.cos(planes[i]) * R;
        g.appendChild(k.s('path', { class: 'p34-plane', d: 'M' + (O.x - dx) + ',' + (O.y - dy) + ' L' + (O.x + dx) + ',' + (O.y + dy) }));
      }
      var truth = nearestIds(pts, q, K, cosDist), inBucket = 0, found = 0;
      pts.forEach(function (p, pi) {
        var same = code(p) === qc, isTrue = truth.indexOf(pi) >= 0;
        if (same) inBucket++; if (same && isTrue) found++;
        g.appendChild(k.s('g', { class: 'g-node' + (isTrue ? (same ? ' s-path' : ' s-bad') : same ? ' s-frontier' : '') }, k.s('circle', { cx: p.x, cy: p.y, r: 4.5 })));
      });
      g.appendChild(k.s('path', { class: 'g-edge s-active', d: 'M' + O.x + ',' + O.y + ' L' + q.x + ',' + q.y }));
      g.appendChild(k.s('circle', { cx: O.x, cy: O.y, r: 3.5, fill: 'var(--text)' }));
      g.appendChild(diamond(k, q.x, q.y, 9));
      vars.set({ 'hyperplanes (bits)': P, 'buckets': 2 * P, 'query bucket': qc, 'points compared': inBucket + ' of ' + pts.length, 'true top 5 found': found + ' of ' + K });
      out.firstChild.innerHTML = 'Each line is a hyperplane through the origin. A point gets a 1 if it is on one side and a 0 on the other, so ' + P + ' line' + (P > 1 ? 's give' : ' gives') + ' a ' + P + '-bit bucket code. The query landed in bucket <b>' + qc + '</b> and is compared only with the ' + inBucket + ' point' + (inBucket === 1 ? '' : 's') + ' there. '
        + (found === K ? 'All 5 of its true nearest neighbours by angle are in that bucket.' : '<b>' + (K - found) + ' of its 5 true neighbours (red) are across a line</b>, in another bucket, and are never looked at. More lines mean smaller buckets and more misses. Real systems build several tables with different lines to win those back.');
    }
    svg.addEventListener('click', function (e) { var p = svgXY(svg, e); if (!inBox(p, W, H) || hyp(p, O) < 12) return; q = { x: k.clamp(p.x, 8, W - 8), y: k.clamp(p.y, 8, H - 8) }; render(); });
    body.appendChild(k.tools(
      k.slider({ label: 'hyperplanes =', name: 'Hyperplanes', min: 1, max: 6, value: P, width: 150, on: function (v) { P = v; render(); },
        help: 'How many random lines cut the plane; each adds one bit to the bucket code. Add lines and the query\'s bucket gets narrower, so "points compared" falls, but more true neighbours (red) end up across a line and are missed.' })));
    k.explain('Click the picture', 'Moves the query. Points near the query\'s direction usually share its bucket; a query close to a line loses the neighbours just on the other side.');
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['active', 'the query (click to move it)'], ['frontier', 'same bucket: compared'], ['path', 'true neighbour, found'], ['bad', 'true neighbour, missed']]));
    newPlanes(); render();
  });

  /* ------------------------------------------------------------------
     4. IVF: k-means cells, probe the nearest few
     ------------------------------------------------------------------ */
  DSA.viz('p34-ivf', function (body, k) {
    css();
    var W = 440, H = 300, pts = makeCloud(k.rng(341), 140, W, H), K = 5;
    var nlist = 8, nprobe = 1, seed = 2, model = null, cells = [], q = null, avg = null;
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', class: 'p34-click', 'aria-label': 'Points grouped into k-means cells; the probed cells are shaded' });
    var vars = k.vars(), out = note(k);
    var mRecall = meter(k, 'recall@5 for this query', 'var(--v-path)'), mScan = meter(k, 'points scanned', 'var(--v-frontier)');
    var mAvgR = meter(k, 'average recall, 300 random queries', 'var(--v-path)'), mAvgS = meter(k, 'average share scanned', 'var(--v-frontier)');

    function train() {
      model = kMeans(pts, nlist, k.rng(seed * 101 + nlist), 15);
      cells = model.centres.map(function (_, i) { return voronoiCell(model.centres, i, W, H); });
    }
    /* the real IVF query: rank the centres, scan the lists of the nearest nprobe */
    function search(qq, np) {
      var order = model.centres.map(function (c, i) { return [hyp(c, qq), i]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, np).map(function (e) { return e[1]; });
      var cand = []; pts.forEach(function (p, pi) { if (order.indexOf(model.assign[pi]) >= 0) cand.push(pi); });
      var got = cand.map(function (pi) { return [hyp(pts[pi], qq), pi]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, K).map(function (e) { return e[1]; });
      var truth = nearestIds(pts, qq, K), hit = truth.filter(function (id) { return got.indexOf(id) >= 0; }).length;
      return { probed: order, cand: cand, truth: truth, got: got, hit: hit };
    }
    function average() {
      var rnd = k.rng(999), hit = 0, sc = 0, T = 300;
      for (var i = 0; i < T; i++) { var r = search({ x: 12 + rnd() * (W - 24), y: 12 + rnd() * (H - 24) }, nprobe); hit += r.hit; sc += r.cand.length; }
      avg = { recall: hit / (T * K), scan: sc / (T * pts.length) };
    }
    /* a query where probing one cell misses the most: it sits near a cell border */
    function hardQuery(skip) {
      var rnd = k.rng(31 + skip), best = null, bh = 99;
      for (var i = 0; i < 400; i++) {
        var c = { x: 20 + rnd() * (W - 40), y: 20 + rnd() * (H - 40) }, r1 = search(c, 1);
        /* some found, some missed: the clearest picture; no true neighbour hidden under the query's diamond */
        var clear = r1.truth.every(function (id) { return hyp(pts[id], c) >= 16; });
        if (r1.hit >= 2 && r1.hit <= 3 && r1.cand.length >= 8 && clear) return c;
        if (r1.hit < bh) { bh = r1.hit; best = c; }
      }
      return best;
    }
    function render() {
      var r = search(q, nprobe);
      svg.textContent = '';
      cells.forEach(function (poly, ci) {
        if (poly.length < 3) return;
        svg.appendChild(k.s('polygon', { class: 'p34-cell' + (r.probed.indexOf(ci) >= 0 ? ' on' : ''), points: poly.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') }));
      });
      r.probed.forEach(function (ci) { svg.appendChild(k.s('path', { class: 'g-edge s-frontier', 'stroke-dasharray': '3 4', d: 'M' + q.x + ',' + q.y + ' L' + model.centres[ci].x + ',' + model.centres[ci].y })); });
      pts.forEach(function (p, pi) {
        var isTrue = r.truth.indexOf(pi) >= 0, scanned = r.cand.indexOf(pi) >= 0;
        svg.appendChild(k.s('g', { class: 'g-node' + (isTrue ? (scanned ? ' s-path' : ' s-bad') : scanned ? ' s-frontier' : '') }, k.s('circle', { cx: p.x, cy: p.y, r: isTrue ? 5.5 : 4 })));
      });
      model.centres.forEach(function (c) { svg.appendChild(k.s('rect', { x: c.x - 5, y: c.y - 5, width: 10, height: 10, rx: 2, fill: 'var(--text)', stroke: 'var(--v-stage)', 'stroke-width': 1.5, transform: 'rotate(45 ' + c.x + ' ' + c.y + ')' })); });
      svg.appendChild(diamond(k, q.x, q.y, 9));
      vars.set({ 'cells (nlist)': nlist, 'cells probed (nprobe)': nprobe, 'distance computations': nlist + ' centres + ' + r.cand.length + ' points', 'brute force': pts.length });
      mRecall.set(r.hit / K * 100, r.hit + ' of ' + K);
      mScan.set(r.cand.length / pts.length * 100, r.cand.length + ' of ' + pts.length);
      mAvgR.set(avg.recall * 100, avg.recall.toFixed(2));
      mAvgS.set(avg.scan * 100, Math.round(avg.scan * 100) + '%');
      out.firstChild.innerHTML = (nprobe >= nlist
        ? 'Every cell is probed, so every point is scanned. This is brute force again: recall is 1 and nothing was saved.'
        : r.hit === K
          ? 'The query was compared with the ' + nlist + ' cell centres (black diamonds), and only the points in the nearest <b>' + nprobe + '</b> cell' + (nprobe > 1 ? 's were' : ' was') + ' scanned. All 5 true neighbours were inside, so this answer is exact for ' + r.cand.length + ' comparisons with points in place of ' + pts.length + '.'
          : '<b>' + (K - r.hit) + ' of the 5 true neighbours (red) lie just across a cell border</b>, in a cell that was not probed. The search never looked at them, and it does not know that it missed anything. Raise nprobe to reach the next cell.')
        + ' Over 300 random queries this setting finds ' + Math.round(avg.recall * 100) + '% of true neighbours while scanning ' + Math.round(avg.scan * 100) + '% of the points.';
    }
    var sProbe = k.slider({ label: 'nprobe =', name: 'nprobe', min: 1, max: nlist, value: nprobe, width: 130, on: function (v) { nprobe = Math.min(v, nlist); average(); render(); },
      help: 'How many of the nearest cells are scanned. Raise it and recall and points scanned rise together: the missed red neighbours across the border are found, at the price of reading more points. At nprobe = nlist it is brute force.' });
    svg.addEventListener('click', function (e) { var p = svgXY(svg, e); if (!inBox(p, W, H)) return; q = { x: k.clamp(p.x, 8, W - 8), y: k.clamp(p.y, 8, H - 8) }; render(); });
    body.appendChild(k.tools(
      k.slider({ label: 'cells nlist =', name: 'nlist', min: 2, max: 16, value: nlist, width: 130, on: function (v) {
        nlist = v; nprobe = Math.min(nprobe, nlist); sProbe.input.max = nlist; sProbe.set(nprobe); train(); average(); render();
      }, help: 'How many clusters k-means makes. More cells means each holds fewer points, so one probe scans less, but more queries sit near a border, so average recall at the same nprobe drops.' }),
      sProbe));
    k.explain('Click the picture', 'Moves the query. Near the middle of a cell one probe finds all 5 neighbours; near a border some fall in the next cell and turn red.');
    body.appendChild(k.stage(svg));
    body.appendChild(k.h('div', { class: 'p34-meters' }, mRecall.el, mScan.el, mAvgR.el, mAvgS.el));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['active', 'the query (click to move it)'], ['frontier', 'scanned: in a probed cell'], ['path', 'true neighbour, found'], ['bad', 'true neighbour, missed']]));
    train(); q = hardQuery(0); average(); render();
  });

  /* ------------------------------------------------------------------
     5. Product quantization: cut into chunks, snap each chunk to a codebook centre
     ------------------------------------------------------------------ */
  DSA.viz('p34-pq', function (body, k) {
    css();
    var M = 4, bits = 2, books = {}, train = [], vec = [], rndV = k.rng(9);
    /* training vectors: 8 numbers in [0,1]; each pair of numbers clusters around a few spots, as real data does */
    function sample(rnd) {
      var spots = [[[0.25, 0.3], [0.7, 0.72], [0.75, 0.22]], [[0.3, 0.7], [0.62, 0.3], [0.2, 0.2]], [[0.5, 0.5], [0.2, 0.75], [0.8, 0.3], [0.78, 0.8]], [[0.3, 0.35], [0.7, 0.6]]], v = [];
      for (var j = 0; j < M; j++) {
        var s = spots[j][Math.floor(rnd() * spots[j].length)];
        v.push(k.clamp(s[0] + (rnd() + rnd() + rnd() - 1.5) * 0.2, 0.03, 0.97), k.clamp(s[1] + (rnd() + rnd() + rnd() - 1.5) * 0.2, 0.03, 0.97));
      }
      return v;
    }
    (function () { var rnd = k.rng(4); for (var i = 0; i < 240; i++) train.push(sample(rnd)); })();
    function book(b) {
      if (!books[b]) {
        books[b] = [];
        for (var j = 0; j < M; j++) books[b].push(kMeans(train.map(function (v) { return { x: v[2 * j], y: v[2 * j + 1] }; }), 1 << b, k.rng(50 + j + b * 7), 12).centres);
      }
      return books[b];
    }
    function encode() {
      var bk = book(bits);
      return bk.map(function (cs, j) {
        var p = { x: vec[2 * j], y: vec[2 * j + 1] }, best = 0;
        cs.forEach(function (c, ci) { if (hyp(c, p) < hyp(cs[best], p)) best = ci; });
        return best;
      });
    }
    var W = 440, H = 356, PW = 98, GAP = 9, PX = function (j) { return 10 + j * (PW + GAP); }, PY = 78;
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'A vector cut into four chunks, each replaced by the id of its nearest codebook centre' });
    var vars = k.vars(), out = note(k);
    function numRow(y, vals, cls, hot) {
      for (var i = 0; i < 8; i++) {
        var j = i >> 1, x = PX(j) + (i & 1) * (PW / 2);
        svg.appendChild(k.s('rect', { class: 'p34-box' + (cls ? ' ' + cls : '') + (hot === j ? ' act' : ''), x: x + 1, y: y, width: PW / 2 - 2, height: 26, rx: 5 }));
        svg.appendChild(k.s('text', { class: 'p34-num', x: x + PW / 4, y: y + 13, text: vals[i].toFixed(2) }));
      }
    }
    var lastHot = -1;
    function render() {
      var bk = book(bits), codes = encode(), recon = [], err = 0, j;
      for (j = 0; j < M; j++) { recon.push(bk[j][codes[j]].x, bk[j][codes[j]].y); }
      for (j = 0; j < 8; j++) err += (vec[j] - recon[j]) * (vec[j] - recon[j]);
      svg.textContent = '';
      svg.appendChild(k.s('text', { x: 10, y: 14, class: 'p34-txt ink', text: '1. The vector: 8 floats = 32 bytes' }));
      numRow(22, vec, '', lastHot);
      svg.appendChild(k.s('text', { x: 10, y: 68, class: 'p34-txt ink', text: '2. Each pair is a point. Snap it to the nearest centre.' }));
      for (j = 0; j < M; j++) {
        var x0 = PX(j);
        svg.appendChild(k.s('rect', { class: 'p34-plot', x: x0, y: PY, width: PW, height: PW, rx: 8, 'data-j': j }));
        train.forEach(function (v, vi) { if (vi % 2) return; svg.appendChild(k.s('circle', { class: 'p34-speck', cx: x0 + v[2 * j] * PW, cy: PY + v[2 * j + 1] * PW, r: 1.6 })); });
        var p = { x: x0 + vec[2 * j] * PW, y: PY + vec[2 * j + 1] * PW }, c = bk[j][codes[j]];
        svg.appendChild(k.s('path', { class: 'g-edge s-done', d: 'M' + p.x + ',' + p.y + ' L' + (x0 + c.x * PW) + ',' + (PY + c.y * PW), style: { pointerEvents: 'none' } }));
        bk[j].forEach(function (cc, ci) {
          svg.appendChild(k.s('g', { class: 'g-node' + (ci === codes[j] ? ' s-done' : ''), style: { pointerEvents: 'none' } }, k.s('rect', { x: x0 + cc.x * PW - 4.5, y: PY + cc.y * PW - 4.5, width: 9, height: 9, rx: 2 })));
        });
        svg.appendChild(k.s('circle', { class: 'p34-q', cx: p.x, cy: p.y, r: 5.5 }));
        /* the stored code */
        var bin = codes[j].toString(2); while (bin.length < bits) bin = '0' + bin;
        svg.appendChild(k.s('path', { class: 'g-edge', d: 'M' + (x0 + PW / 2) + ',' + (PY + PW + 2) + ' V' + (PY + PW + 36), 'stroke-dasharray': '3 3' }));
        svg.appendChild(k.s('rect', { class: 'p34-box code', x: x0 + 14, y: PY + PW + 36, width: PW - 28, height: 28, rx: 6 }));
        svg.appendChild(k.s('text', { class: 'p34-num', x: x0 + PW / 2, y: PY + PW + 50, text: codes[j] + ' = ' + bin }));
      }
      svg.appendChild(k.s('text', { x: 10, y: PY + PW + 24, class: 'p34-txt ink', text: '3. Store only the centre ids: ' + M + ' × ' + bits + ' bit' + (bits > 1 ? 's' : '') + ' = ' + M * bits + ' bits' }));
      svg.appendChild(k.s('text', { x: 10, y: PY + PW + 88, class: 'p34-txt ink', text: '4. What those ids decode back to (the centres themselves)' }));
      numRow(PY + PW + 96, recon, 'code', -1);
      var ratio = 32 * 8 / (M * bits);
      vars.set({ before: '32 bytes', after: M * bits + ' bits', 'smaller by': ratio.toFixed(0) + '×', 'centres per chunk': 1 << bits, 'distance from the original': Math.sqrt(err).toFixed(3) });
      out.firstChild.innerHTML = 'Each of the 4 chunks keeps only the id of its nearest centre (green square), ' + bits + ' bit' + (bits > 1 ? 's' : '') + ' for ' + (1 << bits) + ' centres. The decoded vector is off by <b>' + Math.sqrt(err).toFixed(3) + '</b> from the original. '
        + 'With 4 chunks the code can name ' + (1 << bits) + '⁴ = <b>' + commas(Math.pow(1 << bits, M)) + '</b> different vectors, while storing only ' + M * (1 << bits) + ' centres. Real systems use 256 centres per chunk (one byte): a 768-float vector of 3,072 bytes becomes 96 bytes.';
    }
    svg.addEventListener('click', function (e) {
      var p = svgXY(svg, e); if (!p) return;
      for (var j = 0; j < M; j++) {
        var x0 = PX(j);
        if (p.x >= x0 && p.x <= x0 + PW && p.y >= PY && p.y <= PY + PW) {
          vec[2 * j] = k.clamp((p.x - x0) / PW, 0.02, 0.98); vec[2 * j + 1] = k.clamp((p.y - PY) / PW, 0.02, 0.98); lastHot = j; render(); return;
        }
      }
    });
    body.appendChild(k.tools(
      k.slider({ label: 'centres per chunk =', name: 'Centres per chunk', min: 1, max: 4, value: bits, width: 170, fmt: function (v) { return (1 << v) + ' (' + v + ' bit' + (v > 1 ? 's' : '') + ')'; }, on: function (v) { bits = v; render(); },
        help: 'How many centres each chunk\'s codebook holds. Each doubling costs one more bit per chunk, so "after" grows and "smaller by" falls, while the centres sit closer together, so the distance from the original usually shrinks.' })));
    k.explain('Click inside a square', 'Moves that chunk\'s pair of numbers to where you click. Its green centre (the nearest one) may change, and with it the stored id and the decoded values in row 4.');
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['active', 'this chunk of the vector (click inside a square to move it)'], ['done', 'the centre it snaps to'], ['', 'other centres in that chunk\'s codebook']]));
    vec = sample(rndV); render();
  });

  /* ------------------------------------------------------------------
     6. HNSW: a real layered graph, built by the real insert, searched by the real search
     ------------------------------------------------------------------ */
  DSA.viz('p34-hnsw', function (body, k) {
    css();
    var N = 36, M = 3, M0 = 5, EFC = 10, K = 3, TOP = 2;
    var pts = [], level = [], links = [], entry = -1;
    function d(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

    /* --- build --- */
    (function build() {
      var rnd = k.rng(8), i, tries = 0;
      for (i = 0; i < N; i++) pts.push({ x: ((i % 6) + 0.2 + rnd() * 0.6) / 6, y: (Math.floor(i / 6) + 0.2 + rnd() * 0.6) / 6 });
      do {                                             /* the real level formula; re-roll until the small demo has 3 usable layers */
        var lr = k.rng(100 + tries++), n1 = 0, n2 = 0;
        for (i = 0; i < N; i++) { level[i] = Math.min(TOP, Math.floor(-Math.log(1 - lr()) / Math.log(M))); if (level[i] >= 1) n1++; if (level[i] === 2) n2++; }
      } while ((n2 < 2 || n2 > 4 || n1 < 9 || n1 > 13) && tries < 500);
      for (i = 0; i < N; i++) { links.push([]); for (var l = 0; l <= level[i]; l++) links[i].push([]); }
      var order = pts.map(function (_, j) { return j; }).sort(function () { return rnd() - 0.5; }), topNow = -1;
      order.forEach(function (id) {
        if (entry < 0) { entry = id; topNow = level[id]; return; }
        var eps = [entry], l2;
        for (l2 = topNow; l2 > level[id]; l2--) eps = searchLayer(pts[id], eps, 1, l2).ids;
        for (l2 = Math.min(level[id], topNow); l2 >= 0; l2--) {
          var found = searchLayer(pts[id], eps, EFC, l2).ids, max = l2 === 0 ? M0 : M;
          select(pts[id], found, M).forEach(function (nb) {
            links[id][l2].push(nb); links[nb][l2].push(id);
            if (links[nb][l2].length > max) {
              var sorted = links[nb][l2].slice().sort(function (a, b) { return d(pts[nb], pts[a]) - d(pts[nb], pts[b]); });
              var keep = select(pts[nb], sorted, max);
              links[nb][l2].forEach(function (x) { if (keep.indexOf(x) < 0) { var back = links[x][l2].indexOf(nb); if (back >= 0 && links[x][l2].length > 1) links[x][l2].splice(back, 1); else keep.push(x); } });
              links[nb][l2] = keep;
            }
          });
          eps = found;
        }
        if (level[id] > topNow) { topNow = level[id]; entry = id; }
      });
    })();
    function select(base, cands, max) {
      var outL = [];
      for (var i = 0; i < cands.length && outL.length < max; i++) {
        var c = cands[i], tb = d(base, pts[c]);
        if (outL.every(function (r) { return d(pts[c], pts[r]) >= tb; })) outL.push(c);
      }
      return outL;
    }
    /* one layer of the search; `rec` (optional) receives a snapshot per expanded node */
    function searchLayer(q, eps, ef, l, rec) {
      var visited = {}, cand = [], best = [], comps = 0;
      eps.forEach(function (e) { visited[e] = 1; var o = { id: e, d: d(q, pts[e]) }; cand.push(o); best.push(o); comps++; });
      function byD(a, b) { return a.d - b.d; }
      while (cand.length) {
        cand.sort(byD); best.sort(byD);
        var c = cand.shift();
        if (c.d > best[best.length - 1].d) { if (rec) rec({ stop: true, cur: c, cand: cand.slice(), best: best.slice(), visited: k.clone(visited), looked: [], added: [], comps: comps }); break; }
        var looked = [], added = [];
        links[c.id][l].forEach(function (nb) {
          if (visited[nb]) return;
          visited[nb] = 1; comps++; looked.push(nb);
          var dd = d(q, pts[nb]);
          if (best.length < ef || dd < best[best.length - 1].d) { var o = { id: nb, d: dd }; cand.push(o); best.push(o); best.sort(byD); added.push(o); if (best.length > ef) best.pop(); }
        });
        if (rec) rec({ cur: c, cand: cand.slice(), best: best.slice(), visited: k.clone(visited), looked: looked, added: added, comps: comps });
      }
      best.sort(byD);
      return { ids: best.map(function (o) { return o.id; }), comps: comps };
    }

    /* --- drawing: three slanted sheets, layer 2 on top --- */
    var W = 440, H = 352, PH = 90, SK = 50, PWD = 340;
    function topY(l) { return 24 + (TOP - l) * 112; }
    function proj(p, l) { return { x: 22 + p.x * PWD + (1 - p.y) * SK, y: topY(l) + 4 + p.y * (PH - 8) }; }
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', class: 'p34-click', 'aria-label': 'Three stacked graph layers of an HNSW index' });
    var gSheet = k.s('g'), gDrop = k.s('g'), gLayer = [], nodeEl = [], edgeEl = [], qEl = [];
    svg.appendChild(gSheet);
    var count = [0, 0, 0];
    level.forEach(function (lv) { for (var l = 0; l <= lv; l++) count[l]++; });
    for (var L = TOP; L >= 0; L--) {
      var c0 = proj({ x: -0.03, y: -0.04 }, L), c1 = proj({ x: 1.03, y: -0.04 }, L), c2 = proj({ x: 1.03, y: 1.04 }, L), c3 = proj({ x: -0.03, y: 1.04 }, L);
      gSheet.appendChild(k.s('polygon', { class: 'p34-layer', points: [c0, c1, c2, c3].map(function (p) { return p.x + ',' + p.y; }).join(' ') }));
      gSheet.appendChild(k.s('text', { x: c0.x + 2, y: c0.y - 6, class: 'p34-txt ink', text: 'layer ' + L + ' · ' + (L === 0 ? 'all ' + N + ' points' : count[L] + ' points') }));
    }
    svg.appendChild(gDrop);
    for (L = 0; L <= TOP; L++) {
      var g = k.s('g'); gLayer[L] = g; nodeEl[L] = {}; edgeEl[L] = {}; svg.appendChild(g);
      for (var a = 0; a < N; a++) {
        if (level[a] < L) continue;
        links[a][L].forEach(function (b) {
          var key = Math.min(a, b) + '-' + Math.max(a, b); if (edgeEl[L][key]) return;
          var A = proj(pts[a], L), B = proj(pts[b], L);
          edgeEl[L][key] = k.s('path', { class: 'g-edge', d: 'M' + A.x + ',' + A.y + ' L' + B.x + ',' + B.y }); g.appendChild(edgeEl[L][key]);
        });
      }
      for (a = 0; a < N; a++) {
        if (level[a] < L) continue;
        var P = proj(pts[a], L);
        nodeEl[L][a] = k.s('g', { class: 'g-node' }, k.s('circle', { cx: P.x, cy: P.y, r: 6 })); g.appendChild(nodeEl[L][a]);
      }
      qEl[L] = k.s('g'); g.appendChild(qEl[L]);
    }
    var vars = k.vars();

    /* --- frames: run the real search and snapshot each step --- */
    var q = { x: 0.8, y: 0.3 }, ef = 1;
    function f2(v) { return v.toFixed(2); }
    function build() {
      var f = [], hops = [], drops = [], comps = 1, cur = entry, dc = d(q, pts[entry]);
      function snap(o) { o.hops = hops.slice(); o.drops = drops.slice(); o.comps = comps; f.push(o); }
      snap({ layer: TOP, cur: cur, looked: [], note: 'Start at the <b>entry point</b>, a node on the top layer. Its distance to the query (the diamond) is ' + f2(dc) + '. Layer ' + TOP + ' holds only ' + count[TOP] + ' of the ' + N + ' points, joined by long links.' });
      for (var l = TOP; l >= 1; l--) {
        for (;;) {
          var nbs = links[cur][l], bestNb = -1, bd = dc;
          nbs.forEach(function (nb) { comps++; var dd = d(q, pts[nb]); if (dd < bd) { bd = dd; bestNb = nb; } });
          if (bestNb < 0) {
            snap({ layer: l, cur: cur, looked: nbs.slice(), note: 'Measured its ' + nbs.length + ' link' + (nbs.length === 1 ? '' : 's') + ' on layer ' + l + '. None is closer to the query than ' + f2(dc) + ', so this is the best node this layer can offer. <b>Drop down</b> to the same node on layer ' + (l - 1) + ', where it has more and shorter links.' });
            drops.push([l, cur]); break;
          }
          snap({ layer: l, cur: cur, looked: nbs.slice(), note: 'Measured its ' + nbs.length + ' link' + (nbs.length === 1 ? '' : 's') + ' on layer ' + l + '. The best one is at distance ' + f2(bd) + ', closer than the current ' + f2(dc) + '. <b>Hop to it.</b> This is greedy search: always move to the closest neighbour.' });
          hops.push([l, cur, bestNb]); cur = bestNb; dc = bd;
        }
      }
      var base = comps - 1, last = null;
      snap({ layer: 0, cur: cur, looked: [], best: [{ id: cur, d: dc }], cand: [{ id: cur, d: dc }], visited: {}, note: 'Layer 0 holds every point. From here the search keeps a list of the <b>ef = ' + ef + '</b> closest nodes found so far, and keeps expanding the closest node it has not expanded yet.' });
      var res = searchLayer(q, [cur], Math.max(ef, 1), 0, function (s) {
        comps = base + s.comps; last = s;
        var worst = s.best[s.best.length - 1].d;
        snap({ layer: 0, cur: s.cur.id, looked: s.looked, best: s.best, cand: s.cand, visited: s.visited,
          note: s.stop ? 'The closest waiting node is at ' + f2(s.cur.d) + ', which is worse than everything in the best-' + ef + ' list (worst ' + f2(worst) + '). Nothing better can be reached from it, so <b>stop</b>.'
            : 'Expanded the closest waiting node (distance ' + f2(s.cur.d) + '). ' + (s.looked.length ? 'Measured ' + s.looked.length + ' link' + (s.looked.length === 1 ? '' : 's') + ' not seen before; ' + (s.added.length ? s.added.length + ' entered the best-' + ef + ' list.' : 'none was good enough for the best-' + ef + ' list.') : 'All of its links were already seen.') + (s.cand.length ? '' : ' No node is waiting, so the search ends.') });
      });
      var got = res.ids.slice(0, K), truth = nearestIds(pts, q, K), hit = truth.filter(function (id) { return got.indexOf(id) >= 0; }).length;
      snap({ layer: 0, cur: -1, looked: [], best: last ? last.best : [], cand: [], visited: last ? last.visited : {}, fin: { got: got, truth: truth },
        note: 'Return the ' + Math.min(K, got.length) + ' closest from the list. Brute force says the true top ' + K + ' are ' + (hit === K ? 'exactly these: <b>recall ' + K + ' of ' + K + '</b>.' : 'different: <b>recall ' + hit + ' of ' + K + '</b>. The red node' + (K - hit > 1 ? 's were' : ' was') + ' never reached. Raise ef and play again.') + ' The search measured ' + comps + ' distances; brute force measures ' + N + '. On a million points the graph needs a few thousand, and brute force a million.' });
      return f;
    }
    function draw(fr) {
      var l, id;
      gDrop.textContent = '';
      fr.drops.forEach(function (dr) { var A = proj(pts[dr[1]], dr[0]), B = proj(pts[dr[1]], dr[0] - 1); gDrop.appendChild(k.s('path', { class: 'p34-drop', d: 'M' + A.x + ',' + (A.y + 6) + ' L' + B.x + ',' + (B.y - 6) })); });
      var inBest = {}, waiting = {};
      (fr.best || []).forEach(function (o) { inBest[o.id] = 1; }); (fr.cand || []).forEach(function (o) { waiting[o.id] = 1; });
      for (l = 0; l <= TOP; l++) {
        gLayer[l].setAttribute('class', l === fr.layer ? 'p34-full' : 'p34-fade');
        var es = {};
        fr.hops.forEach(function (h) { if (h[0] === l) es[Math.min(h[1], h[2]) + '-' + Math.max(h[1], h[2])] = 'path'; });
        if (l === fr.layer) fr.looked.forEach(function (nb) { es[Math.min(fr.cur, nb) + '-' + Math.max(fr.cur, nb)] = 'compare'; });
        Object.keys(edgeEl[l]).forEach(function (key) { edgeEl[l][key].setAttribute('class', 'g-edge' + (es[key] ? ' s-' + es[key] : '')); });
        for (id in nodeEl[l]) {
          var st = '', n = +id;
          if (l > fr.layer) { if (fr.hops.some(function (h) { return h[0] === l && (h[1] === n || h[2] === n); }) || fr.drops.some(function (dr) { return dr[0] === l && dr[1] === n; })) st = 'path'; }
          else if (l === fr.layer) {
            if (fr.fin) st = fr.fin.got.indexOf(n) >= 0 ? 'path' : fr.fin.truth.indexOf(n) >= 0 ? 'bad' : (fr.visited[n] ? 'dim' : '');
            else if (n === fr.cur) st = 'active';
            else if (fr.looked.indexOf(n) >= 0 && l > 0) st = 'compare';
            else if (l === 0 && waiting[n]) st = 'frontier';
            else if (l === 0 && inBest[n]) st = 'done';
            else if (l === 0 && fr.looked.indexOf(n) >= 0) st = 'compare';
            else if (l === 0 && fr.visited && fr.visited[n]) st = 'dim';
            else if (l > 0 && fr.hops.some(function (h) { return h[0] === l && h[1] === n; })) st = 'path';
          }
          nodeEl[l][id].setAttribute('class', 'g-node' + (st ? ' s-' + st : ''));
        }
        qEl[l].textContent = '';
        var Q = proj(q, l); qEl[l].appendChild(diamond(k, Q.x, Q.y, 7));
      }
      var v = { layer: fr.layer, 'distances measured': fr.comps + ' (brute force: ' + N + ')' };
      if (fr.best) { v['best list'] = fr.best.length + ' of ef = ' + ef; v['waiting'] = (fr.cand || []).length; }
      vars.set(v);
    }
    /* a query where ef = 1 misses and a wider search succeeds: the default, so the slider has something to show */
    function hardQuery(skip) {
      var rnd = k.rng(60 + skip), keepQ = q, keepEf = ef, pick = null;
      for (var i = 0; i < 300 && !pick; i++) {
        q = { x: 0.06 + rnd() * 0.88, y: 0.06 + rnd() * 0.88 };
        ef = 1; var a1 = build(); ef = 6; var a6 = build();
        var h1 = a1[a1.length - 1].fin, h6 = a6[a6.length - 1].fin;
        if (h1.truth.some(function (id) { return h1.got.indexOf(id) < 0; }) && h6.truth.every(function (id) { return h6.got.indexOf(id) >= 0; })) pick = q;
      }
      q = keepQ; ef = keepEf;
      return pick || { x: 0.5, y: 0.5 };
    }
    var hardN = 0;
    svg.addEventListener('click', function (e) {
      var p = svgXY(svg, e); if (!p) return;
      for (var l = 0; l <= TOP; l++) {
        var y = (p.y - topY(l) - 4) / (PH - 8);
        if (y < -0.04 || y > 1.04) continue;
        var x = (p.x - 22 - (1 - y) * SK) / PWD;
        if (x < -0.03 || x > 1.03) continue;
        q = { x: k.clamp(x, 0.02, 0.98), y: k.clamp(y, 0.02, 0.98) }; player.set(build()); return;
      }
    });
    body.appendChild(k.tools(
      k.slider({ label: 'ef (width of the search on layer 0) =', name: 'ef', min: 1, max: 10, value: ef, width: 230, on: function (v) { ef = v; player.set(build()); },
        help: 'How many best candidates layer 0 keeps while it searches. At 1 it is a greedy walk that stops at the first node with no closer neighbour, and can miss (red). Raise it and play again: the walk explores more, "distances measured" grows, and the true neighbours are found.' }),
      k.button('A query that fools ef = 1', function () { q = hardQuery(++hardN); player.set(build()); }, null,
        'Picks a query where ef = 1 stops in the wrong place but ef = 6 finds every true neighbour. Use it after placing your own query.')));
    k.explain('Click a layer', 'Places your own query at that spot and rebuilds the search from the top layer.');
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'current node'], ['compare', 'links being measured'], ['frontier', 'waiting to be expanded'], ['done', 'in the best-ef list'], ['path', 'route taken, then the answer'], ['bad', 'true neighbour, missed']]));
    q = hardQuery(0);
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });
})();
