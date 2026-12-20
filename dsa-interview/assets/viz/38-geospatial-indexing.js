/* Widgets for pages/38-geospatial-indexing.html
   p38-band     "find nearby" three ways: scan everything, a B-tree on latitude (reads a stripe), a fixed grid (cell-size trade-off); tap to move
   p38-dist     haversine against two flat shortcuts; latitude, distance and direction sliders; error-against-latitude chart (trade-off)
   p38-geohash  geohash encoding bit by bit on a map: each bit halves longitude or latitude; 5 bits = one base-32 character (played; tap the map)
   p38-edge     the geohash edge problem near the Greenwich meridian: your cell only against cell + 8 neighbours (hands-on, radius slider)
   p38-curve    Z-order and Hilbert curves drawn step by step; tap a box to count the index ranges each needs (played; locality comparison)
   p38-quad     a point quadtree that splits live as you drop points; range query lights the visited cells (hands-on)
   p38-knn      k-nearest neighbours by best-first search over a quadtree with a priority queue (played; tap to move the query) */
(function () {
  'use strict';

  function css() {
    if (document.getElementById('p38-style')) return;
    var st = document.createElement('style');
    st.id = 'p38-style';
    st.textContent = [
      '.p38-sea{fill:color-mix(in srgb,var(--sky) 10%,var(--bg-card))}',
      '.p38-land{fill:color-mix(in srgb,var(--green) 20%,var(--bg-card));stroke:color-mix(in srgb,var(--green) 45%,var(--bg-card));stroke-width:1;vector-effect:non-scaling-stroke}',
      '.p38-frame{fill:none;stroke:var(--border-strong);stroke-width:1.2}',
      '.p38-keep{fill:color-mix(in srgb,var(--v-active) 16%,transparent);stroke:var(--v-active);stroke-width:2.5}',
      '.p38-drop{fill:var(--bg);opacity:.62}',
      '.p38-cut{stroke:var(--v-path);stroke-width:2.5;stroke-dasharray:7 5}',
      '.p38-cell{fill:none;stroke:color-mix(in srgb,var(--text-soft) 55%,transparent);stroke-width:1}',
      '.p38-cell.on{fill:color-mix(in srgb,var(--v-active) 22%,transparent);stroke:var(--v-active);stroke-width:2.5}',
      '.p38-cell.read{fill:color-mix(in srgb,var(--v-compare) 20%,transparent)}',
      '.p38-cell.mine{fill:color-mix(in srgb,var(--v-active) 18%,transparent);stroke:var(--v-active);stroke-width:2}',
      '.p38-lab{font:700 12px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central;pointer-events:none}',
      '.p38-lab.soft{fill:var(--text-soft);font-weight:600}',
      '.p38-txt{font:600 12px var(--sans);fill:var(--text-soft);pointer-events:none}',
      '.p38-txt.ink{fill:var(--text)}',
      '.p38-pin{fill:var(--v-path);stroke:var(--bg-card);stroke-width:2.5}',
      '.p38-dot{fill:var(--svg-stroke);transition:fill .25s,opacity .25s}',
      '.p38-dot.s-done{fill:var(--v-done)}',
      '.p38-dot.s-compare{fill:var(--v-compare)}',
      '.p38-dot.s-bad{fill:var(--v-bad)}',
      '.p38-dot.s-frontier{fill:var(--v-frontier)}',
      '.p38-dot.s-active{fill:var(--v-active)}',
      '.p38-dot.dim{opacity:.35}',
      '.p38-ring{fill:color-mix(in srgb,var(--v-path) 8%,transparent);stroke:var(--v-path);stroke-width:2}',
      '.p38-ring.dash{fill:none;stroke-dasharray:6 5}',
      '.p38-band{fill:color-mix(in srgb,var(--v-compare) 22%,transparent);stroke:var(--v-compare);stroke-width:1.5;stroke-dasharray:6 4}',
      '.p38-line{stroke:var(--svg-stroke);stroke-width:1.2;fill:none}',
      '.p38-axis{stroke:var(--border-strong);stroke-width:1}',
      '.p38-meridian{stroke:var(--v-bad);stroke-width:2;stroke-dasharray:5 4}',
      '.p38-curve{fill:none;stroke:var(--accent);stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round}',
      '.p38-jump{fill:none;stroke:var(--v-bad);stroke-width:2;stroke-dasharray:5 4}',
      '.p38-qbox{fill:color-mix(in srgb,var(--v-compare) 14%,transparent);stroke:var(--v-compare);stroke-width:2;stroke-dasharray:7 4}',
      '.p38-qcell{fill:none;stroke:var(--border-strong);stroke-width:1}',
      '.p38-qcell.vis{fill:color-mix(in srgb,var(--v-compare) 22%,transparent)}',
      '.p38-qcell.open{fill:color-mix(in srgb,var(--v-compare) 16%,transparent)}',
      '.p38-qcell.cur{stroke:var(--v-active);stroke-width:3;fill:color-mix(in srgb,var(--v-active) 14%,transparent)}',
      '.p38-qcell.inq{stroke:var(--v-frontier);stroke-width:2.2;stroke-dasharray:6 4}',
      '.p38-split{stroke:var(--text-soft);stroke-width:1.4}',
      '.p38-new{animation:p38draw .7s ease-out}',
      '@keyframes p38draw{from{stroke:var(--v-path);stroke-width:4;opacity:.2}to{opacity:1}}',
      '.p38-bar{fill:var(--v-frontier)}',
      '.p38-bar.ok{fill:var(--v-done)}',
      '.p38-bar.bad{fill:var(--v-bad)}',
      '.p38-plot{fill:none;stroke-width:2.4}',
      '.p38-badge rect{fill:var(--v-done);stroke:var(--bg-card);stroke-width:1.5}',
      '.p38-badge text{font:800 12px var(--sans);fill:var(--v-done-ink);text-anchor:middle;dominant-baseline:central}',
      '.p38-bits{display:flex;flex-wrap:wrap;gap:10px 12px;margin:8px 0 0;font:700 .85rem var(--mono);min-height:3.2em}',
      '.p38-grp{display:flex;flex-direction:column;align-items:center;gap:3px}',
      '.p38-grp .b{display:flex;gap:2px}',
      '.p38-grp .b i{font-style:normal;width:1.4em;text-align:center;border-radius:4px;padding:2px 0;background:var(--bg-inset);border:1px solid var(--border);color:var(--text)}',
      '.p38-grp .b i.lng{background:var(--sky-soft);border-color:var(--sky)}',
      '.p38-grp .b i.lat{background:var(--amber-soft);border-color:var(--amber)}',
      '.p38-grp .b i.now{outline:2px solid var(--v-path);outline-offset:1px}',
      '.p38-grp .c{font-size:1.05rem;color:var(--accent-ink);min-height:1.2em}',
      '.p38-sw{display:inline-block;width:.9em;height:.9em;border-radius:3px;vertical-align:-.1em;margin-right:4px;border:1px solid}',
      'svg.p38-tap{cursor:crosshair;touch-action:manipulation}',
      '.viz-stage svg.p38-tap{overflow:hidden}',
      '.p38-chips{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:8px 0 0;font:600 .8rem var(--mono);min-height:1.9em}',
      '.p38-chips .k{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin-right:4px}',
      '.p38-chip{padding:3px 8px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg-card);color:var(--text);white-space:nowrap}',
      '.p38-chip.pt{background:color-mix(in srgb,var(--v-frontier) 24%,var(--bg-card));border-color:var(--v-frontier)}',
      '.p38-chip.first{box-shadow:0 0 0 3px color-mix(in srgb,var(--v-active) 30%,transparent)}',
      '.p38-big .p38-lab{font-size:16px}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- shared maths ---------- */
  var R = 6371.0088, B32 = '0123456789bcdefghjkmnpqrstuvwxyz';
  function rad(d) { return d * Math.PI / 180; }
  function deg(r) { return r * 180 / Math.PI; }
  function haversine(la1, lo1, la2, lo2) {
    var s1 = Math.sin(rad(la2 - la1) / 2), s2 = Math.sin(rad(lo2 - lo1) / 2);
    var a = s1 * s1 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * s2 * s2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  function ghEncode(lat, lng, len) {
    var la = [-90, 90], lo = [-180, 180], out = '', ch = 0, bits = 0, even = true;
    while (out.length < len) {
      var r = even ? lo : la, v = even ? lng : lat, mid = (r[0] + r[1]) / 2;
      if (v >= mid) { ch = ch * 2 + 1; r[0] = mid; } else { ch = ch * 2; r[1] = mid; }
      even = !even;
      if (++bits === 5) { out += B32[ch]; bits = 0; ch = 0; }
    }
    return out;
  }
  function ghDecode(h) {
    var la = [-90, 90], lo = [-180, 180], even = true;
    for (var i = 0; i < h.length; i++) {
      var v = B32.indexOf(h[i]);
      for (var b = 4; b >= 0; b--) {
        var r = even ? lo : la, mid = (r[0] + r[1]) / 2;
        if ((v >> b) & 1) r[0] = mid; else r[1] = mid;
        even = !even;
      }
    }
    return { latLo: la[0], latHi: la[1], lngLo: lo[0], lngHi: lo[1] };
  }
  function ghNeighbours(h) {
    var b = ghDecode(h), dh = b.latHi - b.latLo, dw = b.lngHi - b.lngLo, cy = (b.latLo + b.latHi) / 2, cx = (b.lngLo + b.lngHi) / 2, out = [];
    [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].forEach(function (s) {
      var la = cy + s[0] * dh, lo = cx + s[1] * dw;
      if (la > 90 || la < -90) return;
      if (lo >= 180) lo -= 360; if (lo < -180) lo += 360;
      out.push(ghEncode(la, lo, h.length));
    });
    return out;
  }
  function svgPoint(svg, e) {
    var m = svg.getScreenCTM(); if (!m) return null;
    var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    var p = pt.matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  function note(k) { return k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div')); }
  function fmtKm(km) { return km >= 100 ? Math.round(km).toLocaleString('en-US') + ' km' : km >= 1 ? km.toFixed(km >= 10 ? 1 : 2) + ' km' : Math.round(km * 1000) + ' m'; }
  function fmtDeg(d) { var a = Math.abs(d), t = a.toFixed(a >= 10 ? 2 : 3); if (t.indexOf('.') >= 0) t = t.replace(/0+$/, '').replace(/\.$/, ''); return t + '°'; }
  function narrow() { return (window.innerWidth || 1000) < 560; }
  function latTxt(d) { return fmtDeg(d) + (d > 0 ? 'N' : d < 0 ? 'S' : ''); }
  function lngTxt(d) { return fmtDeg(d) + (d > 0 ? 'E' : d < 0 ? 'W' : ''); }

  /* ==================================================================
     1. Find nearby: scan, B-tree stripe, grid
     ================================================================== */
  DSA.viz('p38-band', function (body, k) {
    css();
    var W = 44, H = 26, S = 10;   // a 44 km x 26 km city, 10 drawing units per km
    var rnd = k.rng(38), pts = [];
    var centres = [[12, 9, 3], [29, 15, 4], [20, 20, 2.5], [36, 6, 2]];
    function gauss() { return Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd()); }
    for (var i = 0; i < 640; i++) {
      var c = centres[i % 5 === 4 ? Math.floor(rnd() * 4) : i % 4], x, y;
      if (i % 3 === 0) { x = rnd() * W; y = rnd() * H; } else { x = c[0] + gauss() * c[2]; y = c[1] + gauss() * c[2]; }
      pts.push({ x: k.clamp(x, 0.3, W - 0.3), y: k.clamp(y, 0.3, H - 0.3) });
    }
    var q = { x: 21, y: 12 }, r = 2, mode = 'lat', cells = [1, 2, 4, 8], ci = 1;
    var svg = k.s('svg', { viewBox: '0 0 440 260', class: 'p38-tap', role: 'img', 'aria-label': 'A city full of places, a query circle, and the part of the index each method has to read' });
    var vars = k.vars(), out = note(k);
    var seg = k.seg([['scan', 'Scan all'], ['lat', 'B-tree on lat'], ['grid', 'Grid']], mode, function (v) { mode = v; draw(); }, { name: 'Method',
      help: '<b>Scan all</b> reads all 640 places. <b>B-tree on lat</b> reads only places whose latitude is within 2 km, but that is a stripe right across the city, so most of what it reads is thrown away. <b>Grid</b> reads only the cells the circle touches.' });
    var cs = k.slider({ label: 'grid cell', name: 'Grid cell', min: 0, max: 3, value: ci, width: 120, fmt: function (v) { return cells[v] + ' km'; }, on: function (v) { ci = v; if (mode !== 'grid') { mode = 'grid'; seg.set('grid'); } draw(); },
      help: 'The side of each grid cell (switches to Grid). Small cells hug the circle, so few places are read for nothing, but the query needs many cell lookups; big cells need a handful of lookups but read many wasted places. A cell about the size of the radius balances the two.' });
    body.appendChild(k.tools(seg, cs));
    k.explain('Tap the map', 'Moves the user, and with it the 2 km search circle. Move it into a dense district and the stripe and the big cells read many more places for nothing; Scan all always reads 640.');
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['done', 'inside the circle (an answer)'], ['compare', 'read, then thrown away'], [null, 'not read']]));
    body.appendChild(out);
    svg.addEventListener('click', function (e) {
      var p = svgPoint(svg, e); if (!p) return;
      q.x = k.clamp(p.x / S, 0, W); q.y = k.clamp(p.y / S, 0, H); draw();
    });

    function draw() {
      svg.textContent = '';
      svg.appendChild(k.s('rect', { x: 0, y: 0, width: 440, height: 260, rx: 8, class: 'p38-sea' }));
      var size = cells[ci], read = 0, hits = 0, cellsRead = 0, inRead;
      if (mode === 'lat') {
        svg.appendChild(k.s('rect', { x: 0, y: (q.y - r) * S, width: 440, height: 2 * r * S, class: 'p38-band' }));
        inRead = function (p) { return Math.abs(p.y - q.y) <= r; };
      } else if (mode === 'grid') {
        var c0 = Math.floor((q.x - r) / size), c1 = Math.floor((q.x + r) / size), r0 = Math.floor((q.y - r) / size), r1 = Math.floor((q.y + r) / size);
        for (var gx = 0; gx * size < W; gx++) for (var gy = 0; gy * size < H; gy++) {
          var on = gx >= c0 && gx <= c1 && gy >= r0 && gy <= r1;
          if (on) cellsRead++;
          svg.appendChild(k.s('rect', { x: gx * size * S, y: gy * size * S, width: size * S, height: size * S, class: 'p38-cell' + (on ? ' read' : '') }));
        }
        inRead = function (p) { var cx = Math.floor(p.x / size), cy = Math.floor(p.y / size); return cx >= c0 && cx <= c1 && cy >= r0 && cy <= r1; };
      } else inRead = function () { return true; };
      pts.forEach(function (p) {
        var hit = (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y) <= r * r, rd = inRead(p);
        if (rd) read++; if (hit) hits++;
        svg.appendChild(k.s('circle', { cx: p.x * S, cy: p.y * S, r: hit ? 3.4 : 2.6, class: 'p38-dot' + (hit ? ' s-done' : rd ? ' s-compare' : ' dim') }));
      });
      svg.appendChild(k.s('circle', { cx: q.x * S, cy: q.y * S, r: r * S, class: 'p38-ring' }));
      svg.appendChild(k.s('circle', { cx: q.x * S, cy: q.y * S, r: 6, class: 'p38-pin' }));
      var v = { 'entries read': read, answers: hits, 'read for nothing': read - hits };
      if (mode === 'grid') v['cells looked up'] = cellsRead;
      vars.set(v);
      var pct = Math.round(100 * hits / Math.max(1, read));
      out.firstChild.innerHTML = mode === 'scan'
        ? 'With no index, every query measures the distance to all <b>' + pts.length + '</b> places to find ' + hits + '. A real city has millions of places and thousands of queries a second, so this cannot keep up.'
        : mode === 'lat'
        ? 'A B-tree on latitude finds the stripe ' + (q.y - r).toFixed(1) + ' to ' + (q.y + r).toFixed(1) + ' km quickly, but it must read all <b>' + read + '</b> entries in it to find ' + hits + ' (' + pct + '% useful). On a real map the stripe goes all the way round the Earth: a ' + (2 * r) + ' km band 40,000 km long. An index on (lat, lng) reads the same stripe, because inside it the entries are sorted by exact latitude, not by longitude.'
        : 'Cells of ' + size + ' km. The circle\'s box touches <b>' + cellsRead + '</b> cells, which hold ' + read + ' places; ' + hits + ' are answers (' + pct + '% useful). ' + (size >= 2 * r ? 'Big cells mean few lookups but many wasted reads.' : size * 2 <= r ? 'Small cells waste few reads but need many lookups.' : 'A cell about the size of the radius keeps both numbers low.') + ' Tap the map to move.';
    }
    draw();
  });

  /* ==================================================================
     2. Haversine against flat shortcuts
     ================================================================== */
  DSA.viz('p38-dist', function (body, k) {
    css();
    var DISTS = [1, 10, 50, 200, 1000, 3000], lat0 = 50, di = 3, dir = 'E';
    var VW = narrow() ? 330 : 440;
    var svg = k.s('svg', { viewBox: '0 0 ' + VW + ' 300', role: 'img', 'aria-label': 'Three distance estimates as bars, and the error of each shortcut against latitude' });
    var out = note(k);
    body.appendChild(k.tools(
      k.slider({ label: 'start latitude', name: 'Start latitude', min: 0, max: 85, value: lat0, width: 130, fmt: function (v) { return v + '°'; }, on: function (v) { lat0 = v; draw(); },
        help: 'How far from the equator the walk starts. Raise it and the raw-degrees bar grows far past the true distance when going east, because a degree of longitude shrinks with cos(latitude) while raw degrees still count it as 111 km.' }),
      k.slider({ label: 'true distance', name: 'True distance', min: 0, max: DISTS.length - 1, value: di, width: 130, fmt: function (v) { return DISTS[v].toLocaleString('en-US') + ' km'; }, on: function (v) { di = v; draw(); },
        help: 'How far the walk really goes on the sphere. Up to about 200 km the flat shortcut matches haversine to within 1%; from 1,000 km it drifts by several percent, because the Earth curves under a long line.' }),
      k.seg([['E', 'East'], ['N', 'North'], ['NE', 'North-east']], dir, function (v) { dir = v; draw(); }, { name: 'Direction',
        help: 'Which way the walk heads. <b>North</b> changes only latitude, so even raw degrees are right; <b>East</b> changes only longitude, where the cos(latitude) shrink matters most; <b>North-east</b> mixes the two.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(out);

    /* walk d km from (lat, 0) on bearing b; then measure the result three ways */
    function measure(lat, d, b) {
      var th = rad(b), dl = d / R, p1 = rad(lat);
      var p2 = Math.asin(Math.sin(p1) * Math.cos(dl) + Math.cos(p1) * Math.sin(dl) * Math.cos(th));
      var l2 = Math.atan2(Math.sin(th) * Math.sin(dl) * Math.cos(p1), Math.cos(dl) - Math.sin(p1) * Math.sin(p2));
      var la2 = deg(p2), lo2 = deg(l2);
      var hv = haversine(lat, 0, la2, lo2);
      var dLat = la2 - lat, dLng = lo2, mid = rad((lat + la2) / 2);
      var eq = R * Math.sqrt(Math.pow(rad(dLat), 2) + Math.pow(rad(dLng) * Math.cos(mid), 2));
      var raw = Math.sqrt(dLat * dLat + dLng * dLng) * rad(1) * R;
      return { lat2: la2, lng2: lo2, hv: hv, eq: eq, raw: raw };
    }
    var BEAR = { E: 90, N: 0, NE: 45 };
    function err(x, t) { return Math.abs(x - t) / t * 100; }
    function errTxt(e) { return e < 0.01 ? '< 0.01%' : e < 1 ? e.toFixed(2) + '%' : e < 10 ? e.toFixed(1) + '%' : Math.round(e) + '%'; }

    function draw() {
      svg.textContent = '';
      var d = DISTS[di], m = measure(lat0, d, BEAR[dir]);
      var rows = [['haversine', m.hv, 'ok'], ['flat, cos(lat)', m.eq, ''], ['raw degrees', m.raw, 'bad']];
      var max = Math.max(m.hv, m.eq, Math.min(m.raw, 2.4 * m.hv)) * 1.05;
      rows.forEach(function (row, i) {
        var y = 14 + i * 32, w = Math.max(2, Math.min(row[1], 2.4 * m.hv) / max * (VW - 250));
        svg.appendChild(k.s('text', { class: 'p38-txt ink', x: 0, y: y + 13, text: row[0] }));
        svg.appendChild(k.s('rect', { x: 96, y: y, width: w, height: 20, rx: 4, class: 'p38-bar' + (row[2] ? ' ' + row[2] : '') }));
        svg.appendChild(k.s('text', { class: 'p38-txt ink', x: 96 + w + 6, y: y + 14, text: fmtKm(row[1]) + (i ? (VW < 400 ? ' · ' : ', off by ') + errTxt(err(row[1], m.hv)) : '') }));
      });
      /* chart: error against latitude for this distance and direction (log scale) */
      var X0 = 46, X1 = VW - 12, Y0 = 280, Y1 = 128, LO = -3, HI = 3;   // 0.001% .. 1000%
      function px(la) { return X0 + la / 85 * (X1 - X0); }
      function py(e) { var l = Math.log10(Math.max(e, 0.001)); return Y0 - (Math.min(l, HI) - LO) / (HI - LO) * (Y0 - Y1); }
      svg.appendChild(k.s('text', { class: 'p38-txt', x: X0, y: Y1 - 10, text: (VW < 400 ? 'error by start latitude' : 'error against start latitude, for ' + d.toLocaleString('en-US') + ' km ' + ({ E: 'east', N: 'north', NE: 'north-east' })[dir]) }));
      [-2, 0, 2].forEach(function (l) {
        var y = py(Math.pow(10, l));
        svg.appendChild(k.s('line', { x1: X0, x2: X1, y1: y, y2: y, class: 'p38-axis' }));
        svg.appendChild(k.s('text', { class: 'p38-txt', x: X0 - 6, y: y + 4, 'text-anchor': 'end', text: l === -2 ? '0.01%' : l === 0 ? '1%' : '100%' }));
      });
      [0, 30, 60, 85].forEach(function (la) { svg.appendChild(k.s('text', { class: 'p38-txt', x: px(la), y: Y0 + 16, 'text-anchor': 'middle', text: la + '°' })); });
      svg.appendChild(k.s('line', { x1: X0, x2: X1, y1: Y0, y2: Y0, class: 'p38-axis' }));
      ['eq', 'raw'].forEach(function (key) {
        var dd = '';
        for (var la = 0; la <= 85; la += 1) { var mm = measure(la, d, BEAR[dir]); dd += (la ? 'L' : 'M') + px(la).toFixed(1) + ',' + py(err(mm[key], mm.hv)).toFixed(1); }
        svg.appendChild(k.s('path', { d: dd, class: 'p38-plot', style: { stroke: key === 'raw' ? 'var(--v-bad)' : 'var(--v-frontier)' } }));
      });
      svg.appendChild(k.s('line', { x1: px(lat0), x2: px(lat0), y1: Y1, y2: Y0, class: 'p38-line', 'stroke-dasharray': '4 4' }));
      [['eq', 'var(--v-frontier)'], ['raw', 'var(--v-bad)']].forEach(function (p) {
        svg.appendChild(k.s('circle', { cx: px(lat0), cy: py(err(m[p[0]], m.hv)), r: 5, style: { fill: p[1], stroke: 'var(--bg-card)', 'stroke-width': 2 } }));
      });
      var e1 = err(m.eq, m.hv), e2 = err(m.raw, m.hv);
      out.firstChild.innerHTML = 'Start at ' + lat0 + '°N and travel ' + d.toLocaleString('en-US') + ' km ' + ({ E: 'east', N: 'north', NE: 'north-east' })[dir] + ' along the surface. Haversine gives the distance back exactly. ' +
        'The flat shortcut that shrinks longitude by cos(latitude) is off by <b>' + errTxt(e1) + '</b>' + (e1 < 0.5 ? ', fine for "nearby".' : ', too much: use haversine at this range.') +
        ' Treating degrees as equal squares is off by <b>' + errTxt(e2) + '</b>' + (e2 > 5 ? ', because a degree of longitude here is only ' + (111.2 * Math.cos(rad(lat0))).toFixed(0) + ' km wide, not 111 km.' : '.');
    }
    draw();
  });

  /* ==================================================================
     3. Geohash, bit by bit
     ================================================================== */
  var LAND = [
    [[-168, 66], [-162, 70], [-140, 70], [-120, 74], [-95, 72], [-80, 73], [-62, 66], [-56, 52], [-66, 45], [-70, 42], [-76, 35], [-81, 31], [-80, 25], [-84, 30], [-90, 29], [-97, 27], [-97, 22], [-92, 18], [-87, 21], [-83, 10], [-78, 8], [-86, 12], [-92, 15], [-105, 20], [-110, 23], [-115, 30], [-118, 34], [-124, 40], [-124, 48], [-133, 55], [-145, 60], [-158, 57], [-165, 60]],
    [[-80, 8], [-77, 8], [-72, 12], [-62, 11], [-52, 5], [-50, 0], [-35, -5], [-39, -15], [-48, -25], [-58, -35], [-65, -41], [-68, -52], [-72, -50], [-74, -40], [-71, -30], [-70, -18], [-76, -14], [-81, -5], [-80, 0], [-78, 5]],
    [[-50, 60], [-42, 60], [-20, 70], [-18, 80], [-35, 83], [-60, 82], [-72, 78], [-55, 70]],
    [[-10, 36], [-9, 43], [-2, 44], [-5, 48], [2, 51], [8, 54], [8, 57], [5, 62], [14, 68], [25, 71], [40, 68], [60, 70], [80, 73], [100, 77], [120, 73], [140, 72], [160, 70], [180, 68], [180, 65], [170, 60], [163, 56], [156, 51], [142, 59], [136, 54], [141, 48], [133, 43], [129, 35], [122, 40], [121, 31], [117, 24], [108, 21], [106, 11], [100, 13], [103, 1], [98, 8], [98, 16], [94, 17], [91, 22], [86, 20], [80, 15], [78, 8], [73, 17], [72, 21], [67, 25], [57, 25], [48, 30], [57, 24], [59, 22], [52, 16], [43, 13], [39, 20], [35, 28], [34, 31], [36, 36], [27, 37], [26, 40], [23, 36], [20, 40], [16, 38], [14, 41], [8, 44], [3, 43], [-1, 37], [-5, 36]],
    [[-17, 15], [-17, 21], [-13, 28], [-6, 36], [10, 37], [11, 33], [20, 31], [32, 31], [34, 28], [38, 18], [43, 12], [51, 12], [42, -1], [40, -10], [35, -24], [27, -34], [18, -35], [12, -17], [13, -5], [9, 4], [-8, 4]],
    [[-5, 50], [1, 51], [2, 53], [-2, 56], [-2, 58], [-5, 58.6], [-6, 56], [-3, 54], [-5, 52]],
    [[114, -22], [122, -18], [130, -12], [137, -12], [141, -11], [145, -15], [153, -25], [152, -33], [150, -37], [141, -38], [135, -35], [129, -32], [115, -34], [113, -26]],
    [[130, 31], [135, 34], [140, 35], [142, 40], [141, 45], [145, 44], [140, 41], [136, 37], [131, 34]],
    [[172, -34], [178, -38], [174, -41], [171, -44], [167, -46], [172, -41]],
    [[-180, -70], [180, -70], [180, -90], [-180, -90]]
  ];
  var BLR = ['Bengaluru', 12.9716, 77.5946];

  DSA.viz('p38-geohash', function (body, k) {
    css();
    var P = { lat: BLR[1], lng: BLR[2], name: BLR[0] }, LEN = 5, view = null;
    var VW = narrow() ? 330 : 440, AW = VW - 20, AH = narrow() ? 230 : 262, AX = 10, AY = 8;
    var svg = k.s('svg', { viewBox: '0 0 ' + VW + ' ' + (AH + 18), class: 'p38-tap', role: 'img', 'aria-label': 'A map. Each step halves the box around the chosen point, alternating longitude and latitude' });
    var bitsEl = k.h('div', { class: 'p38-bits' }), vars = k.vars();
    var len = k.slider({ label: 'characters', name: 'Characters', min: 1, max: 6, value: LEN, width: 110, on: function (v) { LEN = v; player.set(build()); },
      help: 'How long the geohash is. Each character adds 5 bits, so the cell shrinks by a factor of 32 in area: 1 character is a cell thousands of km wide, 6 characters about 1.2 km × 0.6 km. A shorter hash is a prefix of the longer one, and names the cell that contains it.' });
    body.appendChild(k.tools(len));
    k.explain('Tap the map', 'Encodes the point you tap, starting from Bengaluru. Two points close together share a long prefix, unless a cell border runs between them.');
    body.appendChild(k.stage(k.h('div', { style: { overflow: 'hidden' } }, svg), bitsEl));
    body.appendChild(vars.el);
    body.appendChild(k.h('div', { class: 'viz-legend' },
      k.h('span', k.h('i', { class: 'p38-sw', style: { background: 'var(--sky-soft)', borderColor: 'var(--sky)' } }), 'longitude bit'),
      k.h('span', k.h('i', { class: 'p38-sw', style: { background: 'var(--amber-soft)', borderColor: 'var(--amber)' } }), 'latitude bit'),
      k.h('span', k.h('i', { class: 's-active' }), 'half that is kept')));
    svg.addEventListener('click', function (e) {
      if (!view) return;
      var p = svgPoint(svg, e); if (!p) return;
      var x = (p.x - view.ox) / view.w, y = (p.y - view.oy) / view.h;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      P = { lat: view.b.latHi - y * (view.b.latHi - view.b.latLo), lng: view.b.lngLo + x * (view.b.lngHi - view.b.lngLo), name: 'your point' };
      P.lat = k.clamp(P.lat, -89.999, 89.999); P.lng = k.clamp(P.lng, -179.999, 179.999);
      seg.set(null); player.set(build());
    });

    function build() {
      var la = [-90, 90], lo = [-180, 180], bits = [], hash = '', f = [];
      function box() { return { latLo: la[0], latHi: la[1], lngLo: lo[0], lngHi: lo[1] }; }
      var where = P.name + ' (' + latTxt(+P.lat.toFixed(4)) + ', ' + lngTxt(+P.lng.toFixed(4)) + ')';
      for (var c = 0; c < LEN; c++) {
        var parent = box();
        f.push({ view: parent, box: parent, bits: bits.slice(), hash: hash, note: c === 0
          ? 'The whole world: longitude −180° to 180°, latitude −90° to 90°. The goal is a short name for the cell around ' + where + '. Each step asks one yes/no question and halves the box.'
          : 'Zoom into cell <b>' + hash + '</b>. The next five bits cut it again. Bits alternate longitude, latitude, longitude…, and ' + (5 * c) + ' bits are done, so this character starts with a ' + (bits.length % 2 ? 'latitude' : 'longitude') + ' bit.' });
        for (var b = 0; b < 5; b++) {
          var isLng = bits.length % 2 === 0, r = isLng ? lo : la, v = isLng ? P.lng : P.lat, mid = (r[0] + r[1]) / 2, one = v >= mid;
          var before = box();
          if (one) r[0] = mid; else r[1] = mid;
          bits.push(one ? 1 : 0);
          f.push({ view: parent, box: before, keep: box(), cut: mid, isLng: isLng, bits: bits.slice(), hash: hash,
            note: 'Bit ' + bits.length + ' is a <b>' + (isLng ? 'longitude' : 'latitude') + '</b> bit. The middle of ' + (isLng ? lngTxt(before.lngLo) + ' … ' + lngTxt(before.lngHi) : latTxt(before.latLo) + ' … ' + latTxt(before.latHi)) + ' is ' + (isLng ? lngTxt(mid) : latTxt(mid)) + '. ' +
              'Is the point ' + (isLng ? 'east' : 'north') + ' of it? ' + (one ? 'Yes, so write <b>1</b> and keep the ' + (isLng ? 'east' : 'north') + ' half.' : 'No, so write <b>0</b> and keep the ' + (isLng ? 'west' : 'south') + ' half.') });
        }
        var grp = bits.slice(-5), val = grp.reduce(function (a, x) { return a * 2 + x; }, 0);
        hash += B32[val];
        f.push({ view: parent, box: box(), grid: parent, bits: bits.slice(), hash: hash,
          note: 'Five bits <b>' + grp.join('') + '</b> = ' + val + ', and base-32 digit ' + val + ' is <b>' + B32[val] + '</b>. The box was cut into 32 cells, each named by one character. The point is in <b>' + hash + '</b>: every place inside that cell has a geohash that starts with "' + hash + '".' });
      }
      var sz = cellKm(box(), P.lat);
      f.push({ view: f[f.length - 1].view, box: box(), grid: f[f.length - 1].grid, bits: bits.slice(), hash: hash, fin: true,
        note: 'Geohash <b>' + hash + '</b>: ' + bits.length + ' bits, ' + LEN + ' character' + (LEN > 1 ? 's' : '') + ', a cell about ' + sz + ' at this latitude. Cut it shorter and you get the cell that contains this one. Tap the map to encode another point.' });
      return f;
    }
    function cellKm(b, lat) {
      var w = (b.lngHi - b.lngLo) * rad(1) * R * Math.cos(rad(lat)), h = (b.latHi - b.latLo) * rad(1) * R;
      return fmtKm(w) + ' × ' + fmtKm(h);
    }
    function draw(fr) {
      var b = fr.view, bw = b.lngHi - b.lngLo, bh = b.latHi - b.latLo, sc = Math.min(AW / bw, AH / bh);
      var w = bw * sc, hgt = bh * sc, ox = AX + (AW - w) / 2, oy = AY + (AH - hgt) / 2;
      view = { b: b, ox: ox, oy: oy, w: w, h: hgt };
      function X(lng) { return ox + (lng - b.lngLo) * sc; }
      function Y(lat) { return oy + (b.latHi - lat) * sc; }
      svg.textContent = '';
      var clip = 'p38gc' + (++uid);
      svg.appendChild(k.s('defs', k.s('clipPath', { id: clip }, k.s('rect', { x: ox, y: oy, width: w, height: hgt }))));
      var g = k.s('g', { 'clip-path': 'url(#' + clip + ')' });
      g.appendChild(k.s('rect', { x: ox, y: oy, width: w, height: hgt, class: 'p38-sea' }));
      LAND.forEach(function (poly) {
        g.appendChild(k.s('path', { class: 'p38-land', d: poly.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join('') + 'Z' }));
      });
      if (fr.grid) {
        var nb = fr.bits.length - 5, cols = nb % 2 === 0 ? 8 : 4, rows = 32 / cols;
        for (var cx = 0; cx < cols; cx++) for (var cy = 0; cy < rows; cy++) {
          var lo0 = b.lngLo + cx * bw / cols, la1 = b.latHi - cy * bh / rows;
          var name = ghEncode(la1 - bh / rows / 2, lo0 + bw / cols / 2, fr.hash.length);
          var mine = name === fr.hash;
          g.appendChild(k.s('rect', { x: X(lo0), y: Y(la1), width: w / cols, height: hgt / rows, class: 'p38-cell' + (mine ? ' on' : '') }));
          g.appendChild(k.s('text', { class: 'p38-lab' + (mine ? '' : ' soft'), x: X(lo0) + w / cols / 2, y: Y(la1) + hgt / rows / 2, text: name.slice(-1) }));
        }
      } else if (fr.keep) {
        var kb = fr.keep, bb = fr.box;
        g.appendChild(k.s('rect', { x: X(bb.lngLo), y: Y(bb.latHi), width: (bb.lngHi - bb.lngLo) * sc, height: (bb.latHi - bb.latLo) * sc, class: 'p38-drop' }));
        g.appendChild(k.s('rect', { x: X(kb.lngLo), y: Y(kb.latHi), width: (kb.lngHi - kb.lngLo) * sc, height: (kb.latHi - kb.latLo) * sc, class: 'p38-keep' }));
        if (fr.isLng) g.appendChild(k.s('line', { x1: X(fr.cut), x2: X(fr.cut), y1: Y(bb.latHi), y2: Y(bb.latLo), class: 'p38-cut' }));
        else g.appendChild(k.s('line', { x1: X(bb.lngLo), x2: X(bb.lngHi), y1: Y(fr.cut), y2: Y(fr.cut), class: 'p38-cut' }));
      }
      svg.appendChild(g);
      svg.appendChild(k.s('rect', { x: ox, y: oy, width: w, height: hgt, class: 'p38-frame' }));
      svg.appendChild(k.s('circle', { cx: X(P.lng), cy: Y(P.lat), r: 6.5, class: 'p38-pin' }));
      /* the bit strip */
      bitsEl.textContent = '';
      for (var c = 0; c < LEN; c++) {
        var row = k.h('span', { class: 'b' });
        for (var j = 0; j < 5; j++) {
          var idx = c * 5 + j, has = idx < fr.bits.length;
          row.appendChild(k.h('i', { class: (idx % 2 === 0 ? 'lng' : 'lat') + (has && idx === fr.bits.length - 1 && fr.keep ? ' now' : ''), text: has ? fr.bits[idx] : '·' }));
        }
        bitsEl.appendChild(k.h('span', { class: 'p38-grp' }, row, k.h('span', { class: 'c', text: fr.hash[c] || '' })));
      }
      var cur = fr.keep || fr.box;
      vars.set({ longitude: lngTxt(+cur.lngLo.toFixed(4)) + ' … ' + lngTxt(+cur.lngHi.toFixed(4)), latitude: latTxt(+cur.latLo.toFixed(4)) + ' … ' + latTxt(+cur.latHi.toFixed(4)), geohash: fr.hash || '(none yet)', cell: cellKm(cur, P.lat) });
    }
    var uid = 0;
    var player = k.player({ frames: build(), draw: draw, interval: 1300 });
  });

  /* ==================================================================
     4. The edge problem at Greenwich
     ================================================================== */
  DSA.viz('p38-edge', function (body, k) {
    css();
    var PREC = 6, dLng = 360 / Math.pow(2, 15), dLat = 180 / Math.pow(2, 15);
    var rowLat = Math.floor((51.4779 + 90) / dLat) * dLat - 90;
    var V = { lngLo: -3 * dLng, lngHi: 2 * dLng, latLo: rowLat - dLat, latHi: rowLat + 2 * dLat };
    var mPerLng = rad(1) * R * 1000 * Math.cos(rad(51.48)), mPerLat = rad(1) * R * 1000;
    var Wm = (V.lngHi - V.lngLo) * mPerLng, Hm = (V.latHi - V.latLo) * mPerLat;
    var TOP = 22, SW = narrow() ? 330 : 440, SH = Math.round(SW * Hm / Wm);
    function X(lng) { return (lng - V.lngLo) / (V.lngHi - V.lngLo) * SW; }
    function Y(lat) { return TOP + (V.latHi - lat) / (V.latHi - V.latLo) * SH; }
    var rnd = k.rng(51), places = [];
    for (var i = 0; i < 34; i++) places.push({ lat: V.latLo + rnd() * (V.latHi - V.latLo), lng: V.lngLo + rnd() * (V.lngHi - V.lngLo) });
    var you = { lat: rowLat + 0.45 * dLat, lng: -0.0006 };
    places = places.filter(function (p) { return haversine(you.lat, you.lng, p.lat, p.lng) * 1000 > 250; });
    places.push({ lat: you.lat + 0.0004, lng: 0.0007 });   // a cafe just across the meridian
    places.push({ lat: you.lat - 0.0012, lng: -0.0035 });  // and one in your own cell
    var radius = 400, mode = 'own';
    var svg = k.s('svg', { viewBox: '0 0 ' + SW + ' ' + (TOP + SH + 2), class: 'p38-tap', role: 'img', 'aria-label': 'Geohash cells around the Greenwich meridian, your position, a search circle and the places found or missed' });
    var vars = k.vars(), out = note(k);
    var seg = k.seg([['own', 'Your cell only'], ['nine', 'Cell + 8 neighbours']], mode, function (v) { mode = v; draw(); }, { name: 'Cells searched',
      help: '<b>Your cell only</b> reads one geohash prefix, so the café a few metres away across the meridian (a different prefix) turns red: inside the circle but missed. <b>Cell + 8 neighbours</b> also reads the cells around yours, so nothing within one cell of you is missed.' });
    body.appendChild(k.tools(seg, k.slider({ label: 'radius', name: 'Radius', min: 100, max: 1200, step: 50, value: radius, width: 140, fmt: function (v) { return v + ' m'; }, on: function (v) { radius = v; draw(); },
      help: 'The search circle. While it is no larger than a cell\'s shorter side (about 610 m north-south here), 9 cells always cover it, wherever you stand: the 3 × 3 block reaches at least one whole cell past your own cell on every side. A bigger radius misses a place only once the circle crosses the block\'s outer edge. From the starting spot that edge is about 800 m away (east, because you stand just inside your cell\'s east side), so the first red dot appears at 850 m. The note gives that distance wherever you tap.' })));
    k.explain('Tap the map', 'Moves you. Near the middle of a cell your own cell finds most places; near an edge the missed ones are just across it.');
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['done', 'found'], ['bad', 'inside the circle but missed'], ['compare', 'read, too far (shaded cells are read)'], ['active', 'your cell']]));
    body.appendChild(out);
    svg.addEventListener('click', function (e) {
      var p = svgPoint(svg, e); if (!p || p.y < TOP) return;
      you = { lat: V.latHi - (p.y - TOP) / SH * (V.latHi - V.latLo), lng: V.lngLo + p.x / SW * (V.lngHi - V.lngLo) };
      draw();
    });
    function common(a, b) { var n = 0; while (n < a.length && a[n] === b[n]) n++; return n; }
    function draw() {
      svg.textContent = '';
      var mine = ghEncode(you.lat, you.lng, PREC), search = {};
      search[mine] = 1;
      if (mode === 'nine') ghNeighbours(mine).forEach(function (h) { search[h] = 1; });
      svg.appendChild(k.s('rect', { x: 0, y: TOP, width: SW, height: SH, class: 'p38-sea' }));
      for (var c = 0; c < 5; c++) for (var r = 0; r < 3; r++) {
        var lo = V.lngLo + c * dLng, la = V.latHi - r * dLat, h = ghEncode(la - dLat / 2, lo + dLng / 2, PREC);
        svg.appendChild(k.s('rect', { x: X(lo), y: Y(la), width: SW / 5, height: SH / 3, class: 'p38-cell' + (h === mine ? ' mine' : search[h] ? ' read' : '') }));
        svg.appendChild(k.s('text', { class: 'p38-lab' + (search[h] ? '' : ' soft'), x: X(lo) + SW / 10, y: Y(la) + 13, text: h }));
      }
      svg.appendChild(k.s('line', { x1: X(0), x2: X(0), y1: TOP - 4, y2: TOP + SH, class: 'p38-meridian' }));
      svg.appendChild(k.s('text', { class: 'p38-txt ink', x: X(0), y: 13, 'text-anchor': 'middle', text: 'longitude 0° (Greenwich)' }));
      var found = 0, missed = 0, readN = 0, best = null, miss = null;
      places.forEach(function (p) {
        var d = haversine(you.lat, you.lng, p.lat, p.lng) * 1000, h = ghEncode(p.lat, p.lng, PREC), rd = !!search[h], inC = d <= radius;
        if (rd) readN++; if (inC && rd) found++; if (inC && !rd) missed++;
        if (!best || d < best.d) best = { d: d, h: h, rd: rd };
        if (inC && !rd && (!miss || d < miss.d)) miss = { d: d, h: h };
        svg.appendChild(k.s('circle', { cx: X(p.lng), cy: Y(p.lat), r: inC ? 5 : 4, class: 'p38-dot' + (inC ? (rd ? ' s-done' : ' s-bad') : rd ? ' s-compare' : ' dim') }));
      });
      var rx = radius / Wm * SW, ry = radius / Hm * SH;
      svg.appendChild(k.s('ellipse', { cx: X(you.lng), cy: Y(you.lat), rx: rx, ry: ry, class: 'p38-ring' }));
      svg.appendChild(k.s('circle', { cx: X(you.lng), cy: Y(you.lat), r: 6.5, class: 'p38-pin' }));
      vars.set({ 'you are in': mine, 'cells read': Object.keys(search).length, 'places read': readN, found: found, missed: missed });
      var cw = Math.round(dLng * mPerLng), ch = Math.round(dLat * mPerLat), msg;
      /* the 3 × 3 block is your cell grown by one cell on each side; a miss needs the circle to cross its nearest outer edge */
      var bx = ghDecode(mine), edge = Math.round(Math.min((bx.lngHi + dLng - you.lng) * mPerLng, (you.lng - bx.lngLo + dLng) * mPerLng, (bx.latHi + dLat - you.lat) * mPerLat, (you.lat - bx.latLo + dLat) * mPerLat));
      if (mode === 'own') {
        msg = 'Searching only your cell means one prefix query: every geohash that starts with "' + mine + '". It reads ' + readN + ' places and finds ' + found + '. ' +
          (missed ? '<b>' + missed + ' inside the circle ' + (missed > 1 ? 'are' : 'is') + ' missed</b>' + (best && !best.rd ? ', including the nearest place of all, ' : ', the closest ') + Math.round(miss.d) + ' m away in ' + miss.h + '. ' +
            (common(mine, miss.h) ? 'That name shares only the first ' + common(mine, miss.h) + ' character' + (common(mine, miss.h) > 1 ? 's' : '') + ' with yours.' : 'That name shares no characters at all with yours, because the Greenwich line is the very first cut of the world.')
            : 'Nothing was missed this time, but only because the circle happens to stay inside your cell.');
      } else {
        msg = 'Your cell plus its 8 neighbours: 9 prefix queries. They read ' + readN + ' places and find ' + found + '. ' +
          (missed ? '<b>' + missed + ' missed</b>: the radius is ' + radius + ' m, but the nearest outer edge of the 3 × 3 block is only ' + edge + ' m from you, so the circle reaches cells two steps away. Nine cells are guaranteed to be enough only while the radius is at most a cell\'s shorter side (cells here are ' + cw + ' m × ' + ch + ' m). Use a shorter geohash (bigger cells) or another ring of neighbours.'
            : (radius > edge ? 'Nothing is missed, but only by luck: the circle already crosses the block\'s nearest outer edge, ' + edge + ' m from you, and no place lies in that strip.'
              : 'Nothing can be missed: the nearest outer edge of the 3 × 3 block is ' + edge + ' m from you, farther than the radius. Wherever you stand, that edge is at least one cell away (' + ch + ' m here), so a radius up to a cell\'s shorter side is always safe.') + ' The neighbours are found by stepping one cell width from the centre and encoding again.');
      }
      out.firstChild.innerHTML = msg + ' Tap to move.';
    }
    draw();
  });

  /* ==================================================================
     5. Z-order and Hilbert curves
     ================================================================== */
  function zIndex(x, y, order) { var d = 0; for (var b = order - 1; b >= 0; b--) d = d * 4 + ((x >> b) & 1) * 2 + ((y >> b) & 1); return d; }
  function hIndex(n, x, y) {
    var d = 0;
    for (var s = n >> 1; s > 0; s >>= 1) {
      var rx = (x & s) ? 1 : 0, ry = (y & s) ? 1 : 0;
      d += s * s * ((3 * rx) ^ ry);
      if (ry === 0) { if (rx === 1) { x = s - 1 - x; y = s - 1 - y; } var t = x; x = y; y = t; }
    }
    return d;
  }
  DSA.viz('p38-curve', function (body, k) {
    css();
    var kind = 'z', order = 3, box = null, side = 3;   /* the query box is always 3 × 3 cells */
    var VW = narrow() ? 330 : 440, GX = narrow() ? 48 : 70, GY = 8, G = narrow() ? 274 : 300;
    var svg = k.s('svg', { viewBox: '0 0 ' + VW + ' ' + (G + 16), class: 'p38-tap', role: 'img', 'aria-label': 'A grid with a curve drawn through every cell in index order' });
    var vars = k.vars(), out = note(k);
    var seg = k.seg([['z', 'Z-order'], ['h', 'Hilbert']], kind, function (v) { kind = v; player.set(build()); player.go(player.length - 1); }, { name: 'Curve',
      help: 'The order in which cells are numbered. <b>Z-order</b> interleaves the bits of x and y, which is cheap but makes long jumps (red) between quarters. <b>Hilbert</b> turns at each level so every step lands on a touching cell, so a box is covered by fewer index ranges.' });
    body.appendChild(k.tools(seg,
      k.slider({ label: 'grid', name: 'Grid', min: 1, max: 4, value: order, width: 110, fmt: function (v) { return (1 << v) + ' × ' + (1 << v); }, on: function (v) { order = v; box = null; player.set(build()); },
        help: 'How finely the map is cut. Each step doubles the cells per side, and the curve repeats its pattern inside each quarter. On larger grids the Z-order\'s long red jumps get longer, while Hilbert still moves only to touching cells.' })));
    k.explain('Tap a cell', 'After the curve is drawn, places a 3 × 3 box whose lower-left cell is the one you tap. The chips count the separate index ranges needed to read every cell in it: Hilbert usually needs fewer, because its path leaves and re-enters the box less often.');
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'the curve, in index order'], ['bad', 'a jump to a cell that does not touch'], ['compare', 'your box']]));
    svg.addEventListener('click', function (e) {
      var p = svgPoint(svg, e); if (!p) return;
      var n = 1 << order, cs = G / n, cx = Math.floor((p.x - GX) / cs), cy = n - 1 - Math.floor((p.y - GY) / cs);
      if (cx < 0 || cy < 0 || cx >= n || cy >= n) return;
      box = { x: cx, y: cy }; player.go(player.length - 1);
    });
    function seq() {
      var n = 1 << order, s = [];
      for (var x = 0; x < n; x++) for (var y = 0; y < n; y++) s[kind === 'z' ? zIndex(x, y, order) : hIndex(n, x, y)] = [x, y];
      return s;
    }
    function runsFor(which) {
      if (!box) return null;
      var n = 1 << order, ids = [];
      var x1 = Math.min(n - 1, box.x + side - 1), y1 = Math.min(n - 1, box.y + side - 1);
      for (var x = box.x; x <= x1; x++) for (var y = box.y; y <= y1; y++) ids.push(which === 'z' ? zIndex(x, y, order) : hIndex(n, x, y));
      ids.sort(function (a, b) { return a - b; });
      var runs = 1; for (var i = 1; i < ids.length; i++) if (ids[i] !== ids[i - 1] + 1) runs++;
      return { runs: runs, cells: ids.length };
    }
    function build() {
      var s = seq(), n = 1 << order, N = n * n, chunk = Math.max(1, Math.ceil(N / 24)), f = [], worst = 0, worstAt = 0;
      for (var i = 1; i < N; i++) { var j = Math.abs(s[i][0] - s[i - 1][0]) + Math.abs(s[i][1] - s[i - 1][1]); if (j > worst) { worst = j; worstAt = i; } }
      f.push({ upto: 1, note: (kind === 'z' ? 'Z-order' : 'Hilbert') + ' on a ' + n + ' × ' + n + ' grid. Cell (0, 0), bottom left, gets index 0. Press Play to draw the curve through the cells in index order.' });
      for (var up = Math.min(N, 1 + chunk); ; up = Math.min(N, up + chunk)) {
        var jumpHere = 0, at = 0;
        for (var t = Math.max(1, up - chunk); t < up; t++) { var jj = Math.abs(s[t][0] - s[t - 1][0]) + Math.abs(s[t][1] - s[t - 1][1]); if (jj > jumpHere && Math.max(Math.abs(s[t][0] - s[t - 1][0]), Math.abs(s[t][1] - s[t - 1][1])) > 1) { jumpHere = jj; at = t; } }
        var quarter = N >= 16 && up % (N / 4) === 0 && up < N;
        var msg = 'Cells 0 to ' + (up - 1) + ' are drawn. ';
        if (quarter) msg += 'That is exactly one quarter of the grid: the curve fills a whole quadrant before it moves on, so indexes that share their leading bits share a square. ';
        if (jumpHere > 1) msg += 'The step from ' + (at - 1) + ' to ' + at + ' jumps to a cell that does not touch, ' + jumpHere + ' steps away on the grid: neighbours on the curve, far apart on the map.';
        else if (!quarter) msg += kind === 'h' ? 'Every step so far moves to a cell that shares a side.' : 'Inside each 2 × 2 block the curve makes the same small zigzag, with one diagonal step.';
        if (up >= N) {
          msg = 'Done: all ' + N + ' cells. ' + (kind === 'z' ? 'Longest jump: ' + worst + ' cells, from ' + (worstAt - 1) + ' to ' + worstAt + '. ' : 'Every step moves to a side neighbour; Hilbert never jumps. ') + 'Tap a cell to place a box and count how many separate index ranges cover it under each curve.';
          f.push({ upto: N, note: msg }); break;
        }
        f.push({ upto: up, note: msg });
      }
      return f;
    }
    function draw(fr) {
      var s = seq(), n = 1 << order, cs = G / n;
      function cx(x) { return GX + (x + 0.5) * cs; }
      function cy(y) { return GY + (n - 1 - y + 0.5) * cs; }
      svg.textContent = '';
      var inBox = {};
      if (box) for (var x = box.x; x < Math.min(n, box.x + side); x++) for (var y = box.y; y < Math.min(n, box.y + side); y++) inBox[x + ',' + y] = 1;
      for (var x2 = 0; x2 < n; x2++) for (var y2 = 0; y2 < n; y2++)
        svg.appendChild(k.s('rect', { x: GX + x2 * cs, y: GY + (n - 1 - y2) * cs, width: cs, height: cs, class: 'p38-qcell' + (inBox[x2 + ',' + y2] ? ' vis' : '') }));
      var d = '', jumps = '';
      for (var i = 0; i < fr.upto; i++) {
        var p = s[i];
        if (i && Math.max(Math.abs(p[0] - s[i - 1][0]), Math.abs(p[1] - s[i - 1][1])) > 1) { jumps += 'M' + cx(s[i - 1][0]) + ',' + cy(s[i - 1][1]) + 'L' + cx(p[0]) + ',' + cy(p[1]); d += 'M' + cx(p[0]) + ',' + cy(p[1]); }
        else d += (i ? 'L' : 'M') + cx(p[0]) + ',' + cy(p[1]);
      }
      svg.appendChild(k.s('path', { d: jumps, class: 'p38-jump' }));
      svg.appendChild(k.s('path', { d: d, class: 'p38-curve' }));
      svg.appendChild(k.s('circle', { cx: cx(s[0][0]), cy: cy(s[0][1]), r: 5, class: 'p38-pin' }));
      if (order <= 3) for (var j = 0; j < fr.upto; j++)
        svg.appendChild(k.s('text', { class: 'p38-lab', x: cx(s[j][0]) + cs * 0.24, y: cy(s[j][1]) - cs * 0.24, style: { fontSize: '12px' }, text: j }));
      svg.appendChild(k.s('text', { class: 'p38-txt', x: GX - 8, y: GY + G - 4, 'text-anchor': 'end', text: 'y = 0' }));
      svg.appendChild(k.s('text', { class: 'p38-txt', x: GX - 8, y: GY + 14, 'text-anchor': 'end', text: 'y = ' + (n - 1) }));
      var z = runsFor('z'), h = runsFor('h');
      var v = { 'cells drawn': fr.upto + ' / ' + n * n };
      if (z) { v['box cells'] = z.cells; v['Z ranges'] = z.runs; v['Hilbert ranges'] = h.runs; }
      else v.box = 'tap a cell';
      vars.set(v);
      out.style.display = box ? '' : 'none';
      if (box) out.firstChild.innerHTML = 'Your box of ' + z.cells + ' cells needs <b>' + z.runs + '</b> separate index ranges under Z-order and <b>' + h.runs + '</b> under Hilbert. Each range is one seek in a sorted index, so fewer ranges means fewer reads. Try other spots: Hilbert usually needs fewer, but not always.';
    }
    var player = k.player({ frames: build(), draw: draw, interval: 600 });
    body.appendChild(out);
  });

  /* ==================================================================
     6. Quadtree that splits live
     ================================================================== */
  function buildQuad(pts, cap, W, H, maxDepth) {
    var nodes = [];
    function mk(x0, y0, x1, y1, d, path) { var n = { x0: x0, y0: y0, x1: x1, y1: y1, d: d, path: path, pts: [], kids: null }; nodes.push(n); return n; }
    function child(n, p) { var mx = (n.x0 + n.x1) / 2, my = (n.y0 + n.y1) / 2; return n.kids[(p.x >= mx ? 1 : 0) + (p.y >= my ? 2 : 0)]; }
    function ins(n, p) {
      if (n.kids) return ins(child(n, p), p);
      n.pts.push(p);
      if (n.pts.length > cap && n.d < maxDepth) {
        var mx = (n.x0 + n.x1) / 2, my = (n.y0 + n.y1) / 2;
        n.kids = [mk(n.x0, n.y0, mx, my, n.d + 1, n.path + '0'), mk(mx, n.y0, n.x1, my, n.d + 1, n.path + '1'), mk(n.x0, my, mx, n.y1, n.d + 1, n.path + '2'), mk(mx, my, n.x1, n.y1, n.d + 1, n.path + '3')];
        var old = n.pts; n.pts = null;
        old.forEach(function (q) { ins(child(n, q), q); });
        return true;
      }
      return false;
    }
    var root = mk(0, 0, W, H, 0, 'r'), splits = [];
    pts.forEach(function (p) { if (ins(root, p)) splits.push(p.id); });
    return { root: root, nodes: nodes, splits: splits };
  }
  function boxDist(n, x, y) { var dx = Math.max(n.x0 - x, 0, x - n.x1), dy = Math.max(n.y0 - y, 0, y - n.y1); return Math.sqrt(dx * dx + dy * dy); }

  DSA.viz('p38-quad', function (body, k) {
    css();
    var W = 440, H = 300, cap = 2, mode = 'add', qs = 120 /* query box side, fixed */, q = { x: 300, y: 110 }, seen = {}, lastMsg = '';
    var rnd = k.rng(7), pts = [], nextId = 1;
    [[70, 60], [95, 80], [80, 95], [120, 70], [300, 220], [330, 240], [60, 250], [380, 60], [250, 120], [270, 140], [105, 62], [90, 70]].forEach(function (p) { pts.push({ x: p[0], y: p[1], id: nextId++ }); });
    var svg = k.s('svg', { viewBox: '0 0 440 300', class: 'p38-tap', role: 'img', 'aria-label': 'A quadtree: the map is cut into quarters wherever too many points fall in one cell' });
    var vars = k.vars(), out = note(k);
    var seg = k.seg([['add', 'Drop points'], ['query', 'Range query']], mode, function (v) { mode = v; draw(); }, { name: 'Tap mode',
      help: 'What a tap on the map does. <b>Drop points</b> adds a point; a leaf that goes over capacity splits into four. <b>Range query</b> moves a fixed 120 × 90 box; the shaded cells are the only ones the search opened, because a cell that does not touch the box is skipped with everything below it.' });
    body.appendChild(k.tools(seg,
      k.slider({ label: 'leaf capacity', name: 'Leaf capacity', min: 1, max: 4, value: cap, width: 110, on: function (v) { cap = v; draw(); },
        help: 'How many points a leaf may hold before it splits. Lower it and the tree gets deeper and has more cells, so each leaf holds fewer points to check but a query walks more nodes.' }),
      k.button('Add 10 nearby', function () {
        var cx = 40 + rnd() * 360, cy = 30 + rnd() * 240;
        for (var i = 0; i < 10 && pts.length < 160; i++) pts.push({ x: k.clamp(cx + (rnd() - 0.5) * 70, 2, W - 2), y: k.clamp(cy + (rnd() - 0.5) * 70, 2, H - 2), id: nextId++ });
        lastMsg = 'Ten points dropped close together near (' + Math.round(cx) + ', ' + Math.round(cy) + '). Dense spots split again and again; empty areas stay as one big cell.';
        mode = 'add'; seg.set('add'); draw();
      }, null, 'Drops 10 points close together in a random spot. That small area splits again and again while empty areas stay one big cell: the tree adapts to where the data is.'),
      k.button('Clear', function () { pts = []; seen = {}; lastMsg = 'Empty: the whole map is one leaf. Tap to drop points.'; mode = 'add'; seg.set('add'); draw(); })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['compare', 'cells the query opened'], ['done', 'points found'], ['active', 'the newest point']]));
    body.appendChild(out);
    svg.addEventListener('click', function (e) {
      var p = svgPoint(svg, e); if (!p) return;
      if (mode === 'add') {
        if (pts.length >= 160) { lastMsg = 'That is 160 points, the limit for this demo. Press Clear to start again.'; draw(); return; }
        var before = buildQuad(pts, cap, W, H, 7).nodes.length;
        pts.push({ x: k.clamp(p.x, 1, W - 1), y: k.clamp(p.y, 1, H - 1), id: nextId++ });
        var T = buildQuad(pts, cap, W, H, 7), leaf = T.nodes.filter(function (n) { return !n.kids && n.pts.indexOf(pts[pts.length - 1]) >= 0; })[0];
        lastMsg = T.nodes.length > before
          ? 'The new point landed in a leaf that already held ' + cap + ' point' + (cap > 1 ? 's' : '') + '. One more than the capacity, so the leaf split into four quarters' + (T.nodes.length - before > 4 ? ', and some quarters split again' : '') + '. The new leaf is at depth ' + leaf.d + '.'
          : 'The new point joined a leaf at depth ' + leaf.d + ' that now holds ' + leaf.pts.length + ' of its ' + cap + ' allowed. No split needed.';
      } else { q = { x: p.x, y: p.y }; }
      draw();
    });

    function draw() {
      var T = buildQuad(pts, cap, W, H, 7), qx0 = q.x - qs / 2, qy0 = q.y - qs * 0.375, qx1 = q.x + qs / 2, qy1 = q.y + qs * 0.375;
      var vis = {}, checked = 0, found = {};
      if (mode === 'query') (function walk(n) {
        if (n.x1 < qx0 || n.x0 > qx1 || n.y1 < qy0 || n.y0 > qy1) return;
        vis[n.path] = 1;
        if (n.kids) n.kids.forEach(walk);
        else n.pts.forEach(function (p) { checked++; if (p.x >= qx0 && p.x <= qx1 && p.y >= qy0 && p.y <= qy1) found[p.id] = 1; });
      })(T.root);
      svg.textContent = '';
      svg.appendChild(k.s('rect', { x: 0, y: 0, width: W, height: H, class: 'p38-sea' }));
      var leaves = 0, depth = 0, nowSeen = {};
      T.nodes.forEach(function (n) {
        depth = Math.max(depth, n.d);
        if (!n.kids) { leaves++; svg.appendChild(k.s('rect', { x: n.x0, y: n.y0, width: n.x1 - n.x0, height: n.y1 - n.y0, class: 'p38-qcell' + (vis[n.path] ? ' vis' : '') })); }
      });
      T.nodes.forEach(function (n) {
        if (!n.kids) return;
        var mx = (n.x0 + n.x1) / 2, my = (n.y0 + n.y1) / 2, fresh = !seen[n.path];
        nowSeen[n.path] = 1;
        svg.appendChild(k.s('path', { d: 'M' + mx + ',' + n.y0 + 'V' + n.y1 + 'M' + n.x0 + ',' + my + 'H' + n.x1, class: 'p38-split' + (fresh && !k.reduced ? ' p38-new' : '') }));
      });
      seen = nowSeen;
      if (mode === 'query') svg.appendChild(k.s('rect', { x: qx0, y: qy0, width: qx1 - qx0, height: qy1 - qy0, class: 'p38-qbox' }));
      var last = pts.length ? pts[pts.length - 1].id : -1;
      pts.forEach(function (p) {
        var st = mode === 'query' ? (found[p.id] ? ' s-done' : '') : (p.id === last ? ' s-active' : '');
        svg.appendChild(k.s('circle', { cx: p.x, cy: p.y, r: st ? 5 : 4, class: 'p38-dot' + st }));
      });
      var v = { points: pts.length, nodes: T.nodes.length, leaves: leaves, depth: depth };
      if (mode === 'query') { v['nodes opened'] = Object.keys(vis).length; v['points checked'] = checked; v.found = Object.keys(found).length; }
      vars.set(v);
      out.firstChild.innerHTML = mode === 'query'
        ? 'The query opened <b>' + Object.keys(vis).length + '</b> of ' + T.nodes.length + ' nodes and checked ' + checked + ' of ' + pts.length + ' points to find ' + Object.keys(found).length + '. Every cell left blank was skipped without looking inside, because its square does not touch the box. Tap to move the box.'
        : (lastMsg || 'Each leaf holds at most ' + cap + ' points. Tap the map to drop a point and watch full leaves split into four.');
    }
    draw();
  });

  /* ==================================================================
     7. k nearest neighbours with a priority queue
     ================================================================== */
  DSA.viz('p38-knn', function (body, k) {
    css();
    var W = 440, H = 300, K = 3, q = { x: 292, y: 118 };
    var rnd = k.rng(1234), pts = [];
    for (var i = 0; i < 26; i++) {
      var cl = i % 3 === 0;
      pts.push({ x: cl ? 90 + rnd() * 110 : 12 + rnd() * 416, y: cl ? 50 + rnd() * 90 : 12 + rnd() * 276, id: i + 1 });
    }
    var T = buildQuad(pts, 2, W, H, 6);
    var svg = k.s('svg', { viewBox: '0 0 440 300', class: 'p38-tap' + (narrow() ? ' p38-big' : ''), role: 'img', 'aria-label': 'Quadtree cells and points; the search opens cells in order of their distance from the query' });
    var pq = k.h('div', { class: 'p38-chips' });
    var vars = k.vars();
    body.appendChild(k.tools(k.slider({ label: 'k =', name: 'k', min: 1, max: 5, value: K, width: 110, on: function (v) { K = v; player.set(build()); },
      help: 'How many nearest points to return. Raise it and the search takes more items from the queue and opens more cells before it stops, because it may stop only when k points are taken and the next item in the queue is farther than all of them.' })));
    k.explain('Tap the map', 'Moves the query and replays the search. The cells open in order of their distance from the query, so a query in an empty area still finds its k nearest without guessing a radius.');
    body.appendChild(k.stage(svg));
    body.appendChild(pq);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'just taken from the queue'], ['frontier', 'waiting in the queue'], ['compare', 'cells already opened'], ['done', 'answers']]));
    svg.addEventListener('click', function (e) { var p = svgPoint(svg, e); if (!p) return; q = { x: k.clamp(p.x, 0, W), y: k.clamp(p.y, 0, H) }; player.set(build()); });

    function build() {
      var names = {}, nn = 0;
      function nm(n) { if (!names[n.path]) names[n.path] = String.fromCharCode(65 + (nn++ % 26)) + (nn > 26 ? Math.floor((nn - 1) / 26) : ''); return names[n.path]; }
      nm(T.root);
      var heap = [{ d: boxDist(T.root, q.x, q.y), node: T.root }], f = [], opened = {}, res = [], measured = 0, reach = 0;
      function snap(cur, note) { f.push({ heap: heap.slice().sort(function (a, b) { return a.d - b.d; }), opened: Object.assign({}, opened), res: res.slice(), cur: cur, measured: measured, rad: reach, names: Object.assign({}, names), note: note }); }
      snap(null, 'The queue starts with the root cell <b>' + nm(T.root) + '</b>, the whole map. Each entry\'s key is the smallest distance anything inside it could have: 0 for a cell that contains the query point. The search always takes the smallest key next.');
      while (heap.length && res.length < K) {
        heap.sort(function (a, b) { return a.d - b.d; });
        var e = heap.shift(); reach = e.d;
        if (e.pt) {
          res.push(e.pt);
          snap(e, 'Take point <b>#' + e.pt.id + '</b> at ' + Math.round(e.d) + ' m. Every other entry in the queue has a key of at least ' + Math.round(e.d) + ', and a key never overstates closeness, so nothing unseen can be nearer. Answer ' + res.length + ' of ' + K + '.');
          continue;
        }
        var n = e.node; opened[n.path] = 1;
        if (n.kids) {
          n.kids.forEach(function (c) { nm(c); heap.push({ d: boxDist(c, q.x, q.y), node: c }); });
          snap(e, 'Take cell <b>' + nm(n) + '</b> (key ' + Math.round(e.d) + '). It is split, so push its four quarters ' + n.kids.map(function (c) { return nm(c) + ' ' + Math.round(boxDist(c, q.x, q.y)); }).join(', ') + ', each keyed by its distance from the query.');
        } else {
          n.pts.forEach(function (p) { measured++; heap.push({ d: Math.hypot(p.x - q.x, p.y - q.y), pt: p }); });
          snap(e, 'Take leaf <b>' + nm(n) + '</b> (key ' + Math.round(e.d) + '). ' + (n.pts.length ? 'Measure its ' + n.pts.length + ' point' + (n.pts.length > 1 ? 's' : '') + ' exactly and push them: ' + n.pts.map(function (p) { return '#' + p.id + ' ' + Math.round(Math.hypot(p.x - q.x, p.y - q.y)); }).join(', ') + '.' : 'It is empty, so nothing is pushed.'));
        }
      }
      var cellsOpen = Object.keys(opened).length;
      snap(null, 'Done: the ' + K + ' nearest are ' + res.map(function (p) { return '#' + p.id; }).join(', ') + '. The search opened <b>' + cellsOpen + '</b> of ' + T.nodes.length + ' cells and measured ' + measured + ' of ' + pts.length + ' points. Cells whose key never reached the front of the queue were never opened. Tap the map to move the query.');
      return f;
    }
    function draw(fr) {
      svg.textContent = '';
      svg.appendChild(k.s('rect', { x: 0, y: 0, width: W, height: H, class: 'p38-sea' }));
      var inQ = {}, ptQ = {};
      fr.heap.forEach(function (e) { if (e.node) inQ[e.node.path] = 1; else ptQ[e.pt.id] = 1; });
      var cur = fr.cur && fr.cur.node ? fr.cur.node.path : null, curPt = fr.cur && fr.cur.pt ? fr.cur.pt.id : null;
      T.nodes.forEach(function (n) {
        if (!n.kids) svg.appendChild(k.s('rect', { x: n.x0, y: n.y0, width: n.x1 - n.x0, height: n.y1 - n.y0, class: 'p38-qcell' + (fr.opened[n.path] ? ' open' : '') }));
      });
      T.nodes.forEach(function (n) { if (n.kids) svg.appendChild(k.s('path', { d: 'M' + (n.x0 + n.x1) / 2 + ',' + n.y0 + 'V' + n.y1 + 'M' + n.x0 + ',' + (n.y0 + n.y1) / 2 + 'H' + n.x1, class: 'p38-split' })); });
      T.nodes.forEach(function (n) {
        if (inQ[n.path] || n.path === cur) svg.appendChild(k.s('rect', { x: n.x0 + 2, y: n.y0 + 2, width: n.x1 - n.x0 - 4, height: n.y1 - n.y0 - 4, class: 'p38-qcell ' + (n.path === cur ? 'cur' : 'inq') }));
      });
      T.nodes.forEach(function (n) {
        if ((inQ[n.path] || n.path === cur) && n.x1 - n.x0 >= 26) svg.appendChild(k.s('text', { class: 'p38-lab soft', x: n.x0 + 13, y: n.y0 + 14, text: fr.names[n.path] }));
      });
      if (fr.rad > 0) svg.appendChild(k.s('circle', { cx: q.x, cy: q.y, r: fr.rad, class: 'p38-ring dash' }));
      var rank = {};
      fr.res.forEach(function (p, i) { rank[p.id] = i + 1; });
      pts.forEach(function (p) {
        var st = p.id === curPt ? ' s-active' : rank[p.id] ? ' s-done' : ptQ[p.id] ? ' s-frontier' : '';
        svg.appendChild(k.s('circle', { cx: p.x, cy: p.y, r: st ? 5.5 : 4, class: 'p38-dot' + st }));
      });
      fr.res.slice().reverse().forEach(function (p, j) {
        var i = fr.res.length - 1 - j;
        svg.appendChild(k.s('g', { class: 'p38-badge', transform: 'translate(' + p.x + ',' + (p.y - 15) + ')' }, k.s('rect', { x: -10, y: -9, width: 20, height: 18, rx: 9 }), k.s('text', { text: i + 1 })));
      });
      svg.appendChild(k.s('circle', { cx: q.x, cy: q.y, r: 6.5, class: 'p38-pin' }));
      pq.textContent = '';
      pq.appendChild(k.h('span', { class: 'k', text: 'Queue, nearest first' }));
      fr.heap.slice(0, 8).forEach(function (e, i) {
        pq.appendChild(k.h('span', { class: 'p38-chip' + (e.pt ? ' pt' : '') + (i === 0 ? ' first' : ''), text: (e.node ? 'cell ' + fr.names[e.node.path] : '#' + e.pt.id) + ' · ' + Math.round(e.d) }));
      });
      if (fr.heap.length > 8) pq.appendChild(k.h('span', { class: 'p38-chip', text: '+' + (fr.heap.length - 8) + ' more' }));
      if (!fr.heap.length) pq.appendChild(k.h('span', { class: 'p38-chip', text: 'empty' }));
      vars.set({ 'queue size': fr.heap.length, 'cells opened': Object.keys(fr.opened).length + ' / ' + T.nodes.length, 'points measured': fr.measured + ' / ' + pts.length, found: fr.res.length + ' / ' + K });
    }
    var player = k.player({ frames: build(), draw: draw, interval: 1300 });
  });
})();
