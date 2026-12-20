/* Widgets for pages/54-observability-math.html
   p54-dist      latency distribution lab: shape and spread; mean, p50, p90, p99, p99.9 on a log axis
   p54-pods      four pods with different load: average of pod p99s against the true merged p99 (and the histogram merge)
   p54-buckets   bucket layouts (Prometheus default, linear, exponential, Micrometer) and histogram_quantile's error; SLO bound
   p54-rate      a counter with a restart, scraped every N s: increase(), rate(), irate() with Prometheus's extrapolation
   p54-card      cardinality calculator: label value counts multiply, times the series per histogram
   p54-budget    30-day error budget with one incident; which multi-window burn-rate alerts fire, and when
   p54-anomaly   static line, rolling z-score, EWMA and same-hour-last-week on four weeks of seasonal traffic
   p54-sample    trace sampling: estimate an error ratio from a sample, with its binomial error bars
   Every widget runs the real algorithm on the reader's own settings. */

(function () {
  if (document.getElementById('p54-style')) return;
  var st = document.createElement('style');
  st.id = 'p54-style';
  st.textContent =
    '.p54-lab{font:600 12px var(--mono);fill:var(--text-soft);dominant-baseline:central}' +
    '.p54-lab.mid{text-anchor:middle}.p54-lab.end{text-anchor:end}.p54-lab.ink{fill:var(--text)}' +
    '.p54-lab.acc{fill:var(--accent)}.p54-lab.bad{fill:var(--red)}.p54-lab.ok{fill:var(--green)}.p54-lab.amb{fill:var(--amber)}' +
    '.p54-grid{stroke:var(--v-gridline);stroke-width:1}' +
    '.p54-axis{stroke:var(--text-soft);stroke-width:1.2;fill:none}' +
    '.p54-line{fill:none;stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round}' +
    '.p54-line.acc{stroke:var(--accent)}.p54-line.ok{stroke:var(--v-done)}.p54-line.bad{stroke:var(--v-bad)}' +
    '.p54-line.amb{stroke:var(--amber)}.p54-line.soft{stroke:var(--text-soft);stroke-width:1.5}' +
    '.p54-line.thin{stroke-width:1.4}.p54-line.dash{stroke-dasharray:5 4}' +
    '.p54-bar{fill:var(--accent);opacity:.75}.p54-bar.ok{fill:var(--v-done)}.p54-bar.bad{fill:var(--v-bad)}' +
    '.p54-bar.amb{fill:var(--amber)}.p54-bar.dim{fill:var(--text-soft);opacity:.3}.p54-bar.fr{fill:var(--v-frontier);opacity:.55}' +
    '.p54-band{fill:var(--v-frontier);opacity:.2}' +
    '.p54-shade{fill:var(--v-bad);opacity:.12}' +
    '.p54-win{fill:var(--accent);opacity:.1;stroke:var(--accent);stroke-width:1}' +
    '.p54-bkt{stroke:var(--border-strong);stroke-width:1}' +
    '.p54-cur{stroke:var(--accent);stroke-width:1.6;stroke-dasharray:3 3}' +
    '.p54-dot{fill:var(--accent);stroke:var(--bg-card);stroke-width:1.2}' +
    '.p54-dot.bad{fill:var(--v-bad)}.p54-dot.ok{fill:var(--v-done)}.p54-dot.dim{fill:var(--text-soft);opacity:.55}' +
    '.p54-lane{fill:var(--bg-inset);stroke:var(--border);stroke-width:1}' +
    '.p54-out{font:500 .84rem var(--sans);color:var(--text-soft);margin:8px 2px 0;line-height:1.55}' +
    '.p54-out b{color:var(--text)}.p54-out .bad{color:var(--red);font-weight:600}.p54-out .ok{color:var(--green);font-weight:600}' +
    '.p54-out code{font-size:.8rem}' +
    '.p54-tbl{width:100%;border-collapse:collapse;font:500 .8rem var(--sans);margin-top:8px}' +
    '.p54-tbl td,.p54-tbl th{padding:4px 6px;border-bottom:1px solid var(--border);text-align:left}' +
    '.p54-tbl th{font-weight:600;color:var(--text-soft);font-size:.72rem;text-transform:uppercase;letter-spacing:.03em}' +
    '.p54-tbl .bad{color:var(--red);font-weight:600}.p54-tbl .ok{color:var(--green);font-weight:600}' +
    '.p54-grp{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}' +
    '.p54-grp>span{font:600 .72rem var(--sans);letter-spacing:.04em;text-transform:uppercase;color:var(--text-soft)}';
  document.head.appendChild(st);
})();

function p54narrow() { return (window.innerWidth || 1000) < 560; }
function p54lab(k, x, y, txt, cls) { return k.s('text', { class: 'p54-lab' + (cls ? ' ' + cls : ''), x: x, y: y, text: txt }); }
function p54grp(k, label, ctl) { return k.h('div', { class: 'p54-grp' }, k.h('span', { text: label }), ctl); }
function p54path(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
function p54ms(v) {
  if (!isFinite(v)) return '\u221e';
  return v >= 10000 ? (v / 1000).toFixed(0) + ' s' : v >= 1000 ? (v / 1000).toFixed(2).replace(/0$/, '') + ' s' : v >= 100 ? Math.round(v) + ' ms' : v >= 10 ? v.toFixed(1) + ' ms' : v.toFixed(2) + ' ms';
}
function p54num(v) { return Math.round(v).toLocaleString('en-US'); }
function p54pct(v, d) { return (v * 100).toFixed(d == null ? 1 : d) + '%'; }
function p54gauss(rnd) { var u = 1 - rnd(), v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
/* nearest rank on a sorted array */
function p54rank(sorted, p) { return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)]; }
function p54sorted(a) { var s = Float64Array.from(a); s.sort(); return s; }

/* histogram_quantile on (bounds, per-bucket counts incl. +Inf last), as promql/quantile.go BucketQuantile */
function p54hq(q, bounds, counts) {
  var cum = [], run = 0;
  for (var i = 0; i < counts.length; i++) { run += counts[i]; cum.push(run); }
  if (!run) return { v: NaN, b: -1 };
  var rank = q * run, b = 0;
  while (b < bounds.length && cum[b] < rank) b++;
  if (b === bounds.length) return { v: bounds[bounds.length - 1], b: b, inf: true };
  var start = b === 0 ? 0 : bounds[b - 1], below = b === 0 ? 0 : cum[b - 1];
  return { v: start + (bounds[b] - start) * ((rank - below) / (cum[b] - below)), b: b, lo: start, hi: bounds[b] };
}
function p54bucketize(xs, bounds) {
  var c = new Array(bounds.length + 1).fill(0);
  for (var i = 0; i < xs.length; i++) {
    var lo = 0, hi = bounds.length;                 // first bound >= x (le is inclusive)
    while (lo < hi) { var m = (lo + hi) >> 1; if (bounds[m] < xs[i]) lo = m + 1; else hi = m; }
    c[lo]++;
  }
  return c;
}
var P54_DEF = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
/* Micrometer PercentileHistogramBuckets: 1, 2, 3, then from 4 powers of 4 stepped by a third. Values in ns for timers. */
function p54micrometer(minMs, maxMs) {
  var all = [1, 2, 3], exp = 2;
  while (exp < 62) {
    var cur = Math.pow(2, exp), delta = Math.floor(cur / 3), next = cur * 4 - delta;
    while (cur < next) { all.push(cur); cur += delta; }
    exp += 2;
  }
  var lo = minMs * 1e6, hi = maxMs * 1e6, out = [], i;
  for (i = 0; i < all.length; i++) if (all[i] >= lo && all[i] <= hi) out.push(all[i]);
  return out.map(function (ns) { return ns / 1e6; });
}

/* ------------------------------------------------------------------
   1. Latency distribution lab
   ------------------------------------------------------------------ */
DSA.viz('p54-dist', function (body, k) {
  var NARROW = p54narrow(), W = NARROW ? 340 : 440, H = 236, XL = 12, XR = W - 12, YB = 196, YTOP = 92;
  var shape = 'logn', sig = 0.6, share = 5, alpha = 1.6, N = 20000;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'latency histogram with mean and percentiles' });
  var vars = k.vars({ flash: false }), out = k.h('div', { class: 'p54-out' });
  var sl = {
    logn: k.slider({ label: 'Spread (sigma)', name: 'Spread (Lognormal)', min: 0.2, max: 1.4, step: 0.1, value: sig, width: 150, fmt: function (v) { return v.toFixed(1); }, on: function (v) { sig = v; render(); },
      help: 'How wide the hump is. Raise it and the mean and the p99 run away from the median, because a few slow requests pull the mean up while most requests stay fast.' }),
    bimodal: k.slider({ label: 'Slow path share', name: 'Slow path share', min: 1, max: 30, value: share, width: 150, fmt: function (v) { return v + '%'; }, on: function (v) { share = v; render(); },
      help: 'The share of requests that take the slow path (a cache miss, say). Move it from 1% to 5%: the median does not move, but the p99 jumps onto the second hump, because now more than 1% of requests are slow.' }),
    pareto: k.slider({ label: 'Tail index alpha', name: 'Tail index α (Long tail)', min: 1.1, max: 3, step: 0.1, value: alpha, width: 150, fmt: function (v) { return v.toFixed(1); }, on: function (v) { alpha = v; render(); },
      help: 'How heavy the tail is: smaller α means more huge values. Near 1.1 the mean is dragged up by a handful of 60-second requests and stops describing any real request.' })
  };
  var slot = k.h('div', { style: { display: 'contents' } }, sl.logn);
  var seg = k.seg([['logn', 'Lognormal'], ['bimodal', 'Slow path'], ['pareto', 'Long tail']], shape, function (v) { shape = v; slot.textContent = ''; slot.appendChild(sl[v]); render(); },
    { name: 'Shape', help: 'Three latency shapes seen in real services. <b>Lognormal</b>: one hump with a right tail. <b>Slow path</b>: two humps, fast and slow. <b>Long tail</b>: rare, huge outliers. The slider next to it changes with the shape. In all three the mean and the median disagree, which is why you alert on percentiles.' });
  body.appendChild(k.tools(p54grp(k, 'Shape', seg), slot));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el); body.appendChild(out);

  function sample() {
    var rnd = k.rng(54), xs = new Float64Array(N);
    for (var i = 0; i < N; i++) {
      if (shape === 'logn') xs[i] = 80 * Math.exp(sig * p54gauss(rnd));
      else if (shape === 'bimodal') xs[i] = rnd() < share / 100 ? 900 * Math.exp(0.35 * p54gauss(rnd)) : 60 * Math.exp(0.3 * p54gauss(rnd));
      else xs[i] = Math.min(60000, 30 / Math.pow(1 - rnd(), 1 / alpha));
    }
    return xs;
  }
  function render() {
    var xs = sample(), s = p54sorted(xs), mean = 0;
    for (var i = 0; i < N; i++) mean += xs[i];
    mean /= N;
    var marks = [['mean', mean, 'amb'], ['p50', p54rank(s, 0.5), 'ok'], ['p90', p54rank(s, 0.9), 'acc'], ['p99', p54rank(s, 0.99), 'bad'], ['p99.9', p54rank(s, 0.999), 'bad']];
    var L0 = 0, L1 = 4.5;                                 // log10 ms: 1 ms .. 31.6 s
    function sx(v) { return XL + (XR - XL) * (k.clamp(Math.log10(Math.max(v, 1)), L0, L1) - L0) / (L1 - L0); }
    var B = 54, bins = new Array(B).fill(0);
    for (i = 0; i < N; i++) bins[Math.min(B - 1, Math.max(0, Math.floor((Math.log10(Math.max(xs[i], 1)) - L0) / (L1 - L0) * B)))]++;
    var mx = Math.max.apply(null, bins);
    svg.textContent = '';
    var bw = (XR - XL) / B;
    bins.forEach(function (c, j) {
      if (!c) return;
      var h = Math.max(1.5, (YB - YTOP) * c / mx);
      svg.appendChild(k.s('rect', { class: 'p54-bar fr', x: XL + j * bw + 0.5, y: YB - h, width: bw - 1, height: h }));
    });
    svg.appendChild(k.s('line', { class: 'p54-axis', x1: XL, x2: XR, y1: YB, y2: YB }));
    [[1, '1 ms'], [10, '10 ms'], [100, '100 ms'], [1000, '1 s'], [10000, '10 s']].forEach(function (t) {
      svg.appendChild(k.s('line', { class: 'p54-grid', x1: sx(t[0]), x2: sx(t[0]), y1: YB, y2: YB + 5 }));
      svg.appendChild(p54lab(k, sx(t[0]), YB + 16, t[1], t[0] === 1 ? '' : 'mid'));
    });
    marks.forEach(function (m, j) {
      var x = sx(m[1]), y = 12 + j * 16, right = x > W * 0.6;
      svg.appendChild(k.s('line', { class: 'p54-line thin ' + m[2], x1: x, x2: x, y1: y + 6, y2: YB }));
      svg.appendChild(p54lab(k, right ? x - 5 : x + 5, y, m[0] + ' ' + p54ms(m[1]), (right ? 'end ' : '') + m[2]));
    });
    svg.appendChild(p54lab(k, XL + (XR - XL) / 2, YB + 32, 'latency, log scale (each tick \u00d710)', 'mid'));
    var below = 0;
    for (i = 0; i < N; i++) if (xs[i] <= mean) below++;
    vars.set({ mean: p54ms(mean), median: p54ms(marks[1][1]), p90: p54ms(marks[2][1]), p99: p54ms(marks[3][1]), 'p99.9': p54ms(marks[4][1]), 'requests faster than the mean': p54pct(below / N, 0) });
    var ratio = marks[3][1] / marks[1][1];
    out.innerHTML = 'Of ' + p54num(N) + ' requests, <b>' + p54pct(below / N, 0) + '</b> finished faster than the mean, so the mean is the experience of almost nobody. ' +
      'The p99 is <b>' + ratio.toFixed(1) + '\u00d7</b> the median' +
      (shape === 'bimodal' ? ': with a slow path (a cache miss, a retry, a cold JIT) the p99 sits on the second hump once its share passes 1%, and the median does not move at all.' :
        shape === 'pareto' ? (alpha < 1.6 ? '. <span class="bad">With \u03b1 this low, a few huge values dominate the sum, so the mean is unstable from one window to the next.</span>' : ', and every extra nine (p99 to p99.9) multiplies the latency again.') :
          '. A wider spread moves the mean and the tail away from the median; the median alone hides it.');
  }
  render();
});

/* ------------------------------------------------------------------
   2. Pods: average of p99s against the merged p99
   ------------------------------------------------------------------ */
DSA.viz('p54-pods', function (body, k) {
  var NARROW = p54narrow(), W = NARROW ? 340 : 440, H = 230, XL = 46, XR = W - 10, YT = 14, YB = 180;
  var share = 70, slow = 3, N = 20000;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'p99 per pod with the average and the true merged p99' });
  var vars = k.vars({ flash: false }), out = k.h('div', { class: 'p54-out' });
  body.appendChild(k.tools(
    k.slider({ label: 'Traffic to pod 1', min: 1, max: 85, step: 1, value: share, width: 140, fmt: function (v) { return v + '%'; }, on: function (v) { share = v; render(); },
      help: 'The share of all requests that go to the slow pod; the other three split the rest. The average of four p99s weighs every pod the same, whatever its traffic: with pod 1 at 70% it is far below the true p99, at 1% far above.' }),
    k.slider({ label: 'Pod 1 slowdown', min: 1, max: 6, step: 0.5, value: slow, width: 140, fmt: function (v) { return v + '\u00d7'; }, on: function (v) { slow = v; render(); },
      help: 'How much slower pod 1 is than the others. At 1× every pod is alike and the average of p99s happens to equal the true p99; the further you raise it, the bigger the gap between the two lines.' })));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['bad', 'true p99 of all requests'], ['compare', 'average of the 4 pod p99s'], ['active', 'p99 of each pod']]));
  body.appendChild(vars.el); body.appendChild(out);
  function render() {
    var rnd = k.rng(7), shares = [share / 100], pods = [], all = [], i, j;
    for (i = 1; i < 4; i++) shares.push((1 - share / 100) / 3);
    for (i = 0; i < 4; i++) {
      var n = i < 3 ? Math.round(N * shares[i]) : N - pods.reduce(function (a, p) { return a + p.n; }, 0), med = i === 0 ? 40 * slow : 40, xs = new Float64Array(n);
      for (j = 0; j < n; j++) { xs[j] = med * Math.exp(0.5 * p54gauss(rnd)); all.push(xs[j]); }
      pods.push({ n: n, p99: p54rank(p54sorted(xs), 0.99), counts: p54bucketize(xs, P54_DEF) });
    }
    var avg = pods.reduce(function (a, p) { return a + p.p99; }, 0) / 4;
    var weighted = pods.reduce(function (a, p) { return a + p.p99 * p.n; }, 0) / all.length;
    var truth = p54rank(p54sorted(all), 0.99);
    var sum = P54_DEF.map(function () { return 0; }).concat([0]);
    pods.forEach(function (p) { p.counts.forEach(function (c, b) { sum[b] += c; }); });
    var est = p54hq(0.99, P54_DEF, sum);
    var top = Math.max(truth, avg, Math.max.apply(null, pods.map(function (p) { return p.p99; }))) * 1.12;
    function sy(v) { return YB - (YB - YT) * v / top; }
    svg.textContent = '';
    var step = top > 800 ? 200 : top > 400 ? 100 : 50;
    for (var g = 0; g <= top; g += step) {
      svg.appendChild(k.s('line', { class: 'p54-grid', x1: XL, x2: XR, y1: sy(g), y2: sy(g) }));
      svg.appendChild(p54lab(k, XL - 5, sy(g), g + '', 'end'));
    }
    var slotW = (XR - XL) / 4, bw = slotW * 0.5;
    pods.forEach(function (p, i2) {
      var x = XL + slotW * i2 + (slotW - bw) / 2;
      svg.appendChild(k.s('rect', { class: 'p54-bar', x: x, y: sy(p.p99), width: bw, height: YB - sy(p.p99), rx: 3 }));
      svg.appendChild(p54lab(k, x + bw / 2, sy(p.p99) - 9, Math.round(p.p99) + '', 'mid ink'));
      svg.appendChild(p54lab(k, x + bw / 2, YB + 13, 'pod ' + (i2 + 1), 'mid'));
      svg.appendChild(p54lab(k, x + bw / 2, YB + 29, Math.round(shares[i2] * 100) + '%', 'mid'));
    });
    svg.appendChild(k.s('line', { class: 'p54-line amb dash', x1: XL, x2: XR, y1: sy(avg), y2: sy(avg) }));
    svg.appendChild(k.s('line', { class: 'p54-line bad', x1: XL, x2: XR, y1: sy(truth), y2: sy(truth) }));
    svg.appendChild(p54lab(k, XL - 5, YB + 13, 'ms', 'end'));
    var err = (avg - truth) / truth;
    vars.set({ 'avg of pod p99s': p54ms(avg), 'traffic-weighted avg': p54ms(weighted), 'true p99 (merged)': p54ms(truth), 'sum by (le) + histogram_quantile': p54ms(est.v) });
    out.innerHTML = 'Averaging the four p99s gives <b>' + p54ms(avg) + '</b>; the p99 of all ' + p54num(all.length) + ' requests is <b>' + p54ms(truth) + '</b> ' +
      (Math.abs(err) < 0.1 ? '(close this time, by luck of the numbers).' : '(<span class="bad">' + (err < 0 ? 'the average hides ' + Math.round(-err * 100) + '% of the tail' : 'the average overstates it by ' + Math.round(err * 100) + '%') + '</span>). ') +
      ' Even weighting by traffic gives ' + p54ms(weighted) + ', still not the answer: a percentile of a mixture is not a mix of percentiles. Summing the pods\u2019 bucket counts and then taking <code>histogram_quantile</code> gives ' + p54ms(est.v) +
      ', inside the bucket (' + est.lo + ', ' + est.hi + '] that holds the truth.';
  }
  render();
});

/* ------------------------------------------------------------------
   3. Bucket lab: histogram_quantile against the truth
   ------------------------------------------------------------------ */
DSA.viz('p54-buckets', function (body, k) {
  var NARROW = p54narrow(), W = NARROW ? 340 : 440, H = 250, XL = 12, XR = W - 12, YT = 46, YB = 204;
  var layout = 'def', factor = 2, med = 120, slo = false, N = 20000, Q = 0.99;   // exponential factor 2: fixed
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'histogram buckets with true and estimated p99' });
  var vars = k.vars({ flash: false }), out = k.h('div', { class: 'p54-out' });
  var segL = k.seg([['def', 'Prometheus default'], ['lin', 'Linear 100 ms'], ['exp', 'Exponential ×2'], ['mm', 'Micrometer']], layout, function (v) { layout = v; render(); },
    { name: 'Buckets', help: 'Where the bucket bounds sit. <code>histogram_quantile</code> only knows how many requests fell in each bucket, so it guesses inside the bucket that holds the p99: the wider that bucket, the bigger the error. <b>Prometheus default</b> has 11 bounds, <b>Exponential ×2</b> doubles each time, <b>Micrometer</b> has 66 close bounds, <b>Linear 100 ms</b> stops at 1 s.' });
  var segS = k.seg([[false, 'No'], [true, 'Yes']], slo, function (v) { slo = v; render(); },
    { name: 'Bound at 300 ms', help: 'Adds a bucket bound exactly at the 300 ms SLO. Then "requests under 300 ms" is read straight from a bucket count instead of being guessed, so the SLO share becomes exact whatever the other bounds are.' });
  body.appendChild(k.tools(p54grp(k, 'Buckets', segL)));
  body.appendChild(k.tools(
    k.slider({ label: 'Median latency', min: 20, max: 400, step: 10, value: med, width: 140, fmt: function (v) { return v + ' ms'; }, on: function (v) { med = v; render(); },
      help: 'Shifts the whole latency distribution. As the true p99 slides across a wide bucket the estimate jumps and the error swings, because the estimate does not know where inside the bucket the requests are.' }),
    p54grp(k, 'Bound at 300 ms', segS)));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['bad', 'true p99'], ['active', 'histogram_quantile estimate'], ['frontier', 'bucket holding the p99'], ['done', '300 ms SLO line']]));
  body.appendChild(vars.el); body.appendChild(out);

  function bounds() {
    var b = [];
    if (layout === 'def') b = P54_DEF.slice();
    else if (layout === 'lin') for (var i = 1; i <= 10; i++) b.push(i * 100);
    else if (layout === 'mm') b = p54micrometer(1, 30000);
    else { for (var v = 1; v < 30000; v *= factor) b.push(+v.toPrecision(4)); }
    if (slo && b.indexOf(300) < 0) { b.push(300); b.sort(function (x, y) { return x - y; }); }
    return b;
  }
  function render() {
    var rnd = k.rng(54), xs = new Float64Array(N), i;
    for (i = 0; i < N; i++) xs[i] = (rnd() < 0.02 ? 5 : 1) * med * Math.exp(0.6 * p54gauss(rnd));
    var s = p54sorted(xs), truth = p54rank(s, Q), b = bounds(), c = p54bucketize(xs, b), est = p54hq(Q, b, c);
    var under = 0; for (i = 0; i < N; i++) if (xs[i] <= 300) under++;
    var fr = (function () {
      var cum = 0, j = 0; while (j < b.length && b[j] < 300) { cum += c[j]; j++; }
      if (j < b.length && b[j] === 300) return { v: (cum + c[j]) / N, exact: true };
      if (j === b.length) return { v: cum / N, exact: false };
      var lo = j === 0 ? 0 : b[j - 1];
      return { v: (cum + c[j] * (300 - lo) / (b[j] - lo)) / N, exact: false };
    })();
    var L0 = 0, L1 = 4.5;
    function sx(v) { return XL + (XR - XL) * (k.clamp(Math.log10(Math.max(v, 1)), L0, L1) - L0) / (L1 - L0); }
    svg.textContent = '';
    // bars: count per bucket divided by its width on the log axis (density), so wide buckets do not look tall
    var dens = [], mx = 0;
    for (i = 0; i <= b.length; i++) {
      var lo = i === 0 ? 1 : b[i - 1], hi = i === b.length ? 31623 : b[i];
      var wpx = Math.max(1, sx(hi) - sx(lo)), d = c[i] / wpx;
      dens.push([sx(lo), sx(hi), d]); if (d > mx) mx = d;
    }
    if (est.b >= 0) {
      var blo = est.b === 0 ? 1 : b[est.b - 1], bhi = est.b >= b.length ? 31623 : b[est.b];
      svg.appendChild(k.s('rect', { class: 'p54-band', x: sx(blo), y: YT, width: Math.max(2, sx(bhi) - sx(blo)), height: YB - YT }));
    }
    dens.forEach(function (d, j) {
      if (!c[j]) return;
      var h = Math.max(1.5, (YB - YT - 8) * d[2] / mx);
      svg.appendChild(k.s('rect', { class: 'p54-bar' + (j === b.length ? ' bad' : ''), x: d[0] + 0.4, y: YB - h, width: Math.max(1, d[1] - d[0] - 0.8), height: h }));
    });
    b.forEach(function (v) { if (v <= 31623) svg.appendChild(k.s('line', { class: 'p54-bkt', x1: sx(v), x2: sx(v), y1: YB, y2: YB + 6 })); });
    svg.appendChild(k.s('line', { class: 'p54-axis', x1: XL, x2: XR, y1: YB, y2: YB }));
    [[1, '1 ms'], [10, '10 ms'], [100, '100 ms'], [1000, '1 s'], [10000, '10 s']].forEach(function (t) { svg.appendChild(p54lab(k, sx(t[0]), YB + 18, t[1], t[0] === 1 ? '' : 'mid')); });
    svg.appendChild(p54lab(k, XL + (XR - XL) / 2, YB + 36, 'ticks under the axis = bucket bounds (le)', 'mid'));
    svg.appendChild(k.s('line', { class: 'p54-line ok thin dash', x1: sx(300), x2: sx(300), y1: YT, y2: YB }));
    var xt = sx(truth), xe = sx(est.v);
    svg.appendChild(k.s('line', { class: 'p54-line bad', x1: xt, x2: xt, y1: 24, y2: YB }));
    svg.appendChild(k.s('line', { class: 'p54-line acc dash', x1: xe, x2: xe, y1: 40, y2: YB }));
    var rt = xt > W * 0.6, re = xe > W * 0.6;
    svg.appendChild(p54lab(k, rt ? xt - 5 : xt + 5, 14, 'true p99 ' + p54ms(truth), (rt ? 'end ' : '') + 'bad'));
    svg.appendChild(p54lab(k, re ? xe - 5 : xe + 5, 32, 'estimate ' + p54ms(est.v), (re ? 'end ' : '') + 'acc'));
    var err = (est.v - truth) / truth, series = b.length + 1 + 2;
    vars.set({ buckets: b.length + ' + Inf', 'series per label set': series, 'true p99': p54ms(truth), estimate: p54ms(est.v), error: (err >= 0 ? '+' : '') + Math.round(err * 100) + '%', '\u2264 300 ms (true)': p54pct(under / N, 2), '\u2264 300 ms (from buckets)': p54pct(fr.v, 2) + (fr.exact ? ' exact' : ' guess') });
    out.innerHTML = (est.inf ? '<span class="bad">The p99 is in the +Inf bucket: histogram_quantile can only return the highest finite bound, ' + p54ms(est.v) + '.</span> Add buckets that reach past your slowest normal request. ' :
      'The p99 falls in the bucket (' + p54ms(est.lo) + ', ' + p54ms(est.hi) + ']. histogram_quantile assumes the ' + p54num(c[est.b]) + ' requests in it are spread evenly and reads off ' + p54ms(est.v) + '; the truth is ' + p54ms(truth) +
        '. The error can be anything up to the bucket\u2019s width' + (Math.abs(err) > 0.25 ? ', <span class="bad">' + Math.round(Math.abs(err) * 100) + '% here</span>. ' : '. ')) +
      (fr.exact ? '<span class="ok">With a bound at exactly 300 ms, the share of requests under the SLO threshold is a plain ratio of two counters: exact.</span>' :
        'The share under 300 ms is interpolated too (' + p54pct(fr.v, 2) + ' against ' + p54pct(under / N, 2) + '): turn on the 300 ms bound to make it exact.') +
      ' Each bucket is one more time series per label combination: ' + series + ' here.';
  }
  render();
});

/* ------------------------------------------------------------------
   4. Counter, scrapes and rate()
   ------------------------------------------------------------------ */
DSA.viz('p54-rate', function (body, k) {
  var NARROW = p54narrow(), W = NARROW ? 340 : 440, XL = 44, XR = W - 10;
  var T = 600, every = 15, range = 60, evalT = 300, RESET = 330, OFF = 4;   // the pod restarts at 330 s
  // requests per second: 10/s with jitter, a burst of 40/s from 200 s to 230 s
  var rnd = k.rng(54), perSec = [], cum = [0];
  for (var s0 = 0; s0 < T; s0++) {
    var r0 = (s0 >= 200 && s0 < 230 ? 40 : 10) + Math.round((rnd() - 0.5) * 6);
    perSec.push(r0); cum.push(cum[s0] + r0);
  }
  function counterAt(t) { var v = cum[Math.floor(t)]; return t >= RESET ? v - cum[RESET] : v; }
  function scrapes() { var out = []; for (var t = OFF; t <= T; t += every) out.push({ t: t, v: counterAt(t) }); return out; }
  function inWin(ss, end, rg) { return ss.filter(function (p) { return p.t > end - rg && p.t <= end; }); }
  /* promql extrapolatedRate (float counter, no start timestamps) */
  function increase(ss, end, rg) {
    var w = inWin(ss, end, rg);
    if (w.length < 2) return null;
    var f = w[0], l = w[w.length - 1], res = l.v - f.v, resets = 0;
    for (var i = 1; i < w.length; i++) if (w[i].v < w[i - 1].v) { res += w[i - 1].v; resets++; }
    var toStart = f.t - (end - rg), toEnd = end - l.t, sampled = l.t - f.t, avg = sampled / (w.length - 1), thr = avg * 1.1, why = 'full';
    if (toStart >= thr) { toStart = avg / 2; why = 'half'; }
    if (res > 0 && f.v >= 0) { var tz = sampled * (f.v / res); if (tz < toStart) { toStart = tz; why = 'zero'; } }
    var whyEnd = 'full';
    if (toEnd >= thr) { toEnd = avg / 2; whyEnd = 'half'; }
    return { w: w, raw: l.v - f.v, delta: res, resets: resets, toStart: toStart, toEnd: toEnd, sampled: sampled, inc: res * (sampled + toStart + toEnd) / sampled, why: why, whyEnd: whyEnd };
  }
  function irate(ss, end, rg) {
    var w = inWin(ss, end, rg); if (w.length < 2) return null;
    var a = w[w.length - 2], b = w[w.length - 1];
    return (b.v < a.v ? b.v : b.v - a.v) / (b.t - a.t);
  }
  function trueRate(end, rg) { var a = Math.max(0, Math.ceil(end - rg)), b = Math.floor(end); return (cum[b] - cum[a]) / rg; }

  var svgA = k.s('svg', { viewBox: '0 0 ' + W + ' 196', role: 'img', 'aria-label': 'counter value with scrapes and the rate window' });
  var svgB = k.s('svg', { viewBox: '0 0 ' + W + ' 160', role: 'img', 'aria-label': 'rate and irate over time' });
  var vars = k.vars({ flash: false }), out = k.h('div', { class: 'p54-out' });
  var tF = k.slider({ label: 'Evaluate at', min: 30, max: 600, step: 1, value: evalT, width: 200, fmt: function (v) { return v + ' s'; }, on: function (v) { evalT = v; render(); },
    help: 'The moment the query runs; the shaded window ends here. Drag it across 330 s, where the pod restarts and the counter drops to 0: rate() spots the drop and adds the lost value back, but the requests served after the last scrape before the crash are never counted, so the rate dips.' });
  body.appendChild(k.tools(
    p54grp(k, 'Scrape every', k.seg([[5, '5 s'], [15, '15 s'], [30, '30 s'], [60, '60 s']], every, function (v) { every = v; render(); },
      { name: 'Scrape every', help: 'How often Prometheus reads the counter. rate() needs at least two samples inside the range, so a slow scrape with a short range returns no value at all; the usual rule is a range of at least 4 scrape intervals.' })),
    p54grp(k, 'Range', k.seg([[30, '[30s]'], [60, '[1m]'], [120, '[2m]'], [300, '[5m]']], range, function (v) { range = v; render(); },
      { name: 'Range', help: 'The window in <code>rate(x[1m])</code>. A long range averages more: at [5m] the 30-second burst at 200 s becomes a low bump. <b>irate</b> (amber) uses only the last two samples, so it shows the burst, and every bit of noise too.' }))));
  body.appendChild(k.tools(tF));
  body.appendChild(k.stage(svgA, svgB));
  body.appendChild(k.legend([['active', 'rate(), the window and its samples'], ['compare', 'irate()'], ['idle', 'true average over the range']]));
  body.appendChild(vars.el); body.appendChild(out);

  function render() {
    var ss = scrapes(), R = increase(ss, evalT, range), ir = irate(ss, evalT, range);
    function sx(t) { return XL + (XR - XL) * t / T; }
    // --- chart A: the counter
    var YT = 12, YB = 132, vmax = cum[T] * 1.05;
    function sy(v) { return YB - (YB - YT) * v / vmax; }
    svgA.textContent = '';
    [0, 0.5, 1].forEach(function (f) { var v = Math.round(vmax * f / 100) * 100; svgA.appendChild(k.s('line', { class: 'p54-grid', x1: XL, x2: XR, y1: sy(v), y2: sy(v) })); svgA.appendChild(p54lab(k, XL - 5, sy(v), v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v + '', 'end')); });
    svgA.appendChild(k.s('rect', { class: 'p54-win', x: sx(Math.max(0, evalT - range)), y: YT, width: sx(evalT) - sx(Math.max(0, evalT - range)), height: YB - YT }));
    var pts = []; for (var t = 0; t <= T; t += 2) { if (t === RESET) pts.push([sx(t), sy(counterAt(t - 0.01))]); pts.push([sx(t), sy(counterAt(t))]); }
    svgA.appendChild(k.s('path', { class: 'p54-line soft', d: p54path(pts) }));
    var inW = R ? R.w : inWin(ss, evalT, range);
    ss.forEach(function (p) { var on = inW.indexOf(p) >= 0; svgA.appendChild(k.s('circle', { class: 'p54-dot' + (on ? '' : ' dim'), cx: sx(p.t), cy: sy(p.v), r: on ? 4 : 2.6 })); });
    [0, 200, 400, 600].forEach(function (t2) { svgA.appendChild(p54lab(k, sx(t2), YB + 14, t2 + ' s', t2 === 0 ? '' : t2 === 600 ? 'end' : 'mid')); });
    svgA.appendChild(p54lab(k, sx(RESET) + 4, YT + 8, 'restart', 'bad'));
    // coverage bar: sampled span solid, extrapolation dashed
    var yc = 168;
    svgA.appendChild(k.s('rect', { class: 'p54-lane', x: sx(Math.max(0, evalT - range)), y: yc - 6, width: sx(evalT) - sx(Math.max(0, evalT - range)), height: 12, rx: 3 }));
    if (R) {
      var f0 = R.w[0].t, l0 = R.w[R.w.length - 1].t;
      svgA.appendChild(k.s('line', { class: 'p54-line acc', x1: sx(f0), x2: sx(l0), y1: yc, y2: yc }));
      svgA.appendChild(k.s('line', { class: 'p54-line acc dash thin', x1: sx(f0 - R.toStart), x2: sx(f0), y1: yc, y2: yc }));
      svgA.appendChild(k.s('line', { class: 'p54-line acc dash thin', x1: sx(l0), x2: sx(l0 + R.toEnd), y1: yc, y2: yc }));
      svgA.appendChild(p54lab(k, XL - 5, yc, 'span', 'end'));
      svgA.appendChild(p54lab(k, XL, yc + 18, 'sampled ' + R.sampled + ' s, stretched to ' + (R.sampled + R.toStart + R.toEnd).toFixed(1) + ' s of ' + range + ' s', ''));
    } else svgA.appendChild(p54lab(k, XL, yc + 18, 'fewer than 2 samples: no value', 'bad'));
    // --- chart B: rate over time
    var YT2 = 10, YB2 = 128, rmax = 48;
    function sy2(v) { return YB2 - (YB2 - YT2) * Math.min(v, rmax) / rmax; }
    svgB.textContent = '';
    [0, 20, 40].forEach(function (v) { svgB.appendChild(k.s('line', { class: 'p54-grid', x1: XL, x2: XR, y1: sy2(v), y2: sy2(v) })); svgB.appendChild(p54lab(k, XL - 5, sy2(v), v + '/s', 'end')); });
    var lt = [], lr = [], li = [];
    for (t = range; t <= T; t += 2) {
      lt.push([sx(t), sy2(trueRate(t, range))]);
      var rr = increase(ss, t, range); if (rr) lr.push([sx(t), sy2(rr.inc / range)]);
      var ii = irate(ss, t, range); if (ii != null) li.push([sx(t), sy2(ii)]);
    }
    svgB.appendChild(k.s('path', { class: 'p54-line soft', d: p54path(lt) }));
    if (li.length) svgB.appendChild(k.s('path', { class: 'p54-line amb thin', d: p54path(li) }));
    if (lr.length) svgB.appendChild(k.s('path', { class: 'p54-line acc', d: p54path(lr) }));
    svgB.appendChild(k.s('line', { class: 'p54-cur', x1: sx(evalT), x2: sx(evalT), y1: YT2, y2: YB2 }));
    [0, 200, 400, 600].forEach(function (t2) { svgB.appendChild(p54lab(k, sx(t2), YB2 + 14, t2 + ' s', t2 === 0 ? '' : t2 === 600 ? 'end' : 'mid')); });
    var tr = trueRate(evalT, Math.min(range, evalT));
    if (!R) {
      vars.set({ 'samples in range': inW.length, 'rate()': 'no value', 'true rate': tr.toFixed(2) + '/s' });
      out.innerHTML = '<span class="bad">The range [' + range + 's] holds ' + inW.length + ' scrape' + (inW.length === 1 ? '' : 's') + ' at ' + every + ' s intervals.</span> rate() needs two samples, so the graph has gaps or disappears. Make the range at least four times the scrape interval (Grafana\u2019s <code>$__rate_interval</code> is built for this).';
      return;
    }
    vars.set({ 'samples in range': R.w.length, 'last \u2212 first': p54num(R.raw), 'reset correction': R.resets ? '+' + p54num(R.delta - R.raw) : '0', 'increase()': R.inc.toFixed(1), 'rate()': (R.inc / range).toFixed(2) + '/s', 'irate()': ir.toFixed(2) + '/s', 'true rate': tr.toFixed(2) + '/s' });
    var whyS = R.why === 'zero' ? 'only back to where the counter would have been 0 (' + R.toStart.toFixed(1) + ' s), because a counter cannot go negative' :
      R.why === 'half' ? 'by half an interval (' + R.toStart.toFixed(1) + ' s), because the gap to the edge is too long to assume the series was there' : 'all the way to the edge (' + R.toStart.toFixed(1) + ' s)';
    out.innerHTML = R.w.length + ' scrapes fall in (' + String(evalT - range).replace('-', '\u2212') + ' s, ' + evalT + ' s]. The counter went from ' + p54num(R.w[0].v) + ' to ' + p54num(R.w[R.w.length - 1].v) +
      (R.resets ? ', but it dropped once (the restart), so Prometheus adds the value before the drop: <b>' + p54num(R.delta) + '</b> counted. Requests served between the last scrape and the crash were never scraped and are lost, which is the dip after 330 s. ' : ': <b>' + p54num(R.delta) + '</b> counted. ') +
      'Those samples span ' + R.sampled + ' s, so it extrapolates at the start ' + whyS + ', and ' + R.toEnd.toFixed(1) + ' s at the end, giving <b>increase = ' + R.inc.toFixed(1) + '</b> (not a whole number, although the counter only counts whole requests) and <b>rate = ' + (R.inc / range).toFixed(2) + '/s</b>. ' +
      'irate uses only the last two scrapes: ' + ir.toFixed(2) + '/s.' + (range >= 120 && every <= 15 ? ' A long range smooths the 30 s burst away; irate shows it, and shows noise too.' : '');
  }
  render();
});

/* ------------------------------------------------------------------
   5. Cardinality calculator
   ------------------------------------------------------------------ */
DSA.viz('p54-card', function (body, k) {
  var NARROW = p54narrow(), W = NARROW ? 340 : 440, LW = NARROW ? 116 : 140;
  var labels = [['method', 4], ['uri', 30], ['status', 6], ['instance', 12]];
  var user = 0, kind = 'classic', kb = 4;   // 4 KB of memory per series: fixed
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 200', role: 'img', 'aria-label': 'series count growing with each label' });
  var vars = k.vars({ flash: false }), out = k.h('div', { class: 'p54-out' });
  var MM = p54micrometer(1, 30000).length;
  var perKind = { counter: 1, classic: P54_DEF.length + 1 + 2, mm: MM + 1 + 3, native: 1 };
  var fields = labels.map(function (l, i) {
    return k.input({ label: l[0], value: String(l[1]), width: 70, on: function (v, inp) {
      var n = k.ints(v, { min: 1, max: 100000, maxLen: 1 });
      fields[i].bad(!n); if (n) { labels[i][1] = n[0]; render(); }
    } });
  });
  var labelRow = k.tools.apply(null, fields);
  k.explain('Label values', 'How many different values each label takes: 4 HTTP methods, 30 route templates, 6 status codes, 12 pods. Every combination is its own series, so the counts multiply: type 300 for <code>uri</code>, as when raw paths like <code>/orders/8812</code> leak in, and the total grows tenfold.', labelRow);
  body.appendChild(labelRow);
  body.appendChild(k.tools(p54grp(k, 'Add user_id', k.seg([[0, 'No'], [1000, '1,000 users'], [100000, '100,000']], user, function (v) { user = v; render(); },
    { name: 'Add user_id', help: 'Adds a label with one value per user. It multiplies the whole product: with 100,000 users one histogram needs over a billion series (the red bar), far beyond what one Prometheus can hold at about 4 KB each.' }))));
  body.appendChild(k.tools(p54grp(k, 'Metric type', k.seg([['counter', 'Counter'], ['classic', 'Histogram'], ['mm', 'Micrometer histogram'], ['native', 'Native histogram']], kind, function (v) { kind = v; render(); },
    { name: 'Metric type', help: 'How many series one label set needs (the last bar). A <b>counter</b> needs 1. A classic <b>histogram</b> needs one per bucket plus _sum and _count: 14. Micrometer\'s percentile histogram needs ' + (MM + 4) + '. A <b>native histogram</b> keeps all buckets inside one series, so it costs 1 again.' }))));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el); body.appendChild(out);
  function render() {
    var rows = labels.map(function (l) { return [l[0], l[1]]; });
    if (user) rows.push(['user_id', user]);
    rows.push(['series each', perKind[kind]]);
    var prod = 1, steps = rows.map(function (r) { prod *= r[1]; return prod; });
    var H = 20 + rows.length * 28;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.textContent = '';
    var lmax = Math.log10(Math.max(10, steps[steps.length - 1])) * 1.02, XB = LW, XE = W - 8;
    function bx(v) { return XB + (XE - XB) * Math.log10(Math.max(1, v)) / lmax; }
    rows.forEach(function (r, i) {
      var y = 14 + i * 28, x2 = Math.max(XB + 3, bx(steps[i]));
      svg.appendChild(p54lab(k, 4, y + 6, r[0].length > 13 && NARROW ? r[0].slice(0, 12) + '\u2026' : r[0], 'ink'));
      svg.appendChild(p54lab(k, XB - 6, y + 6, '\u00d7' + p54num(r[1]), 'end'));
      svg.appendChild(k.s('rect', { class: 'p54-bar' + (r[0] === 'user_id' ? ' bad' : i === rows.length - 1 ? ' amb' : ''), x: XB, y: y, width: x2 - XB, height: 14, rx: 2 }));
      var txt = p54num(steps[i]), inside = x2 - XB > txt.length * 7.6 + 10;
      svg.appendChild(p54lab(k, inside ? x2 - 4 : x2 + 4, y + 7, txt, inside ? 'end ink' : 'ink'));
    });
    var series = steps[steps.length - 1], mem = series * kb / 1024;
    vars.set({ 'series for this metric': p54num(series), 'memory at that size': mem >= 1048576 ? p54num(mem / 1048576) + ' TB' : mem >= 1024 ? (mem / 1024).toFixed(1) + ' GB' : mem.toFixed(1) + ' MB' });
    out.innerHTML = 'The series count is the <b>product</b> of the number of values of each label, times the series one label set needs (' + perKind[kind] +
      (kind === 'classic' ? ': 11 default buckets, +Inf, _sum and _count' : kind === 'mm' ? ': ' + MM + ' Micrometer buckets from 1 ms to 30 s, +Inf, _sum, _count and _max' : kind === 'native' ? ': a native histogram is one series whose samples carry their buckets' : '') + '). ' +
      (user ? '<span class="bad">user_id multiplies everything by ' + p54num(user) + ': that is ' + p54num(series) + ' series for one metric.</span> Put user ids in logs, traces or exemplars, not labels.' :
        (series > 100000 ? '<span class="bad">Already large:</span> check the <code>uri</code> label is the route template (<code>/orders/{id}</code>), not the raw path.' : 'Each new label multiplies; each new value of an existing label adds a slice.'));
  }
  render();
});

/* ------------------------------------------------------------------
   6. Error budget and multi-window burn-rate alerts
   ------------------------------------------------------------------ */
DSA.viz('p54-budget', function (body, k) {
  var NARROW = p54narrow(), W = NARROW ? 340 : 440, XL = 40, XR = W - 10, DAY = 1440, N = 30 * DAY;
  var RULES = [['page 1h + 5m', 60, 5, 14.4, 'bad'], ['page 6h + 30m', 360, 30, 6, 'bad'], ['ticket 1d + 2h', 1440, 120, 3, 'amb'], ['ticket 3d + 6h', 4320, 360, 1, 'amb']];
  var ERR = [0.05, 0.1, 0.2, 0.3, 0.5, 1, 2, 5, 10, 20, 50, 100];
  var DUR = [[5, '5 min'], [15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h'], [240, '4 h'], [480, '8 h'], [720, '12 h'], [1440, '1 day'], [2880, '2 days'], [5760, '4 days'], [10080, '7 days']];
  var slo = 99.9, ei = 11, di = 2, startDay = 8;   // the incident starts on day 8
  var svgA = k.s('svg', { viewBox: '0 0 ' + W + ' 158', role: 'img', 'aria-label': 'error budget remaining over 30 days' });
  var svgB = k.s('svg', { viewBox: '0 0 ' + W + ' 176', role: 'img', 'aria-label': 'when each burn-rate alert fires' });
  var vars = k.vars({ flash: false }), out = k.h('div', { class: 'p54-out' }), tbl = k.h('table', { class: 'p54-tbl' });
  var eF = k.slider({ label: 'Errors during incident', name: 'Errors', min: 0, max: ERR.length - 1, value: ei, width: 150, fmt: function (v) { return ERR[v] + '%'; }, on: function (v) { ei = v; render(); },
    help: 'The share of requests that fail while the incident lasts. Divided by the error share the SLO allows, it gives the <b>burn rate</b>: 100% errors against a 99.9% SLO burns the budget 1,000 times too fast, so the 1 h page fires within a minute.' });
  var dF = k.slider({ label: 'Duration', min: 0, max: DUR.length - 1, value: di, width: 150, fmt: function (v) { return DUR[v][1]; }, on: function (v) { di = v; render(); },
    help: 'How long the incident lasts. The budget spent is errors × duration, so a long, mild incident can cost as much as a short outage; it just trips the slower ticket alerts instead of the pages.' });
  var segP = k.seg([['out', 'Outage'], ['deploy', 'Bad deploy'], ['slow', 'Slow burn']], 'out', function (v) {
    if (v === 'out') { ei = 11; di = 2; } else if (v === 'deploy') { ei = 7; di = 4; } else { ei = 2; di = 11; }
    eF.set(ei); dF.set(di); render();
  }, { name: 'Preset', help: 'Sets the two sliders to a typical incident. <b>Outage</b>: 100% errors for 30 min. <b>Bad deploy</b>: 5% for 2 h. <b>Slow burn</b>: 0.2% for 7 days. Each one is caught by a different alert window in the lanes below.' });
  body.appendChild(k.tools(p54grp(k, 'SLO', k.seg([[99, '99%'], [99.5, '99.5%'], [99.9, '99.9%'], [99.95, '99.95%']], slo, function (v) { slo = v; render(); },
    { name: 'SLO', help: 'The target share of good requests over 30 days. 99.9% allows 0.1% errors, about 43 minutes of full outage a month; 99.95% halves that. A stricter SLO makes the same incident burn more of the budget and fire alerts sooner.' })), p54grp(k, 'Preset', segP)));
  body.appendChild(k.tools(eF, dF));
  body.appendChild(k.stage(svgA, svgB));
  body.appendChild(k.legend([['active', 'budget left'], ['bad', 'page firing'], ['compare', 'ticket firing'], ['frontier', 'incident']]));
  body.appendChild(vars.el); body.appendChild(k.h('div', { style: { overflowX: 'auto' } }, tbl)); body.appendChild(out);

  function fmtDur(m) { return m < 90 ? (Math.abs(m - Math.round(m)) < 0.05 ? Math.round(m) : m.toFixed(1)) + ' min' : m < 2 * DAY ? (m / 60).toFixed(1).replace(/\.0$/, '') + ' h' : (m / DAY).toFixed(1).replace(/\.0$/, '') + ' days'; }
  function render() {
    var budget = 1 - slo / 100, base = 0.1 * budget, start = startDay * DAY, dur = DUR[di][0], end = Math.min(N, start + dur), er = ERR[ei] / 100;
    var pre = new Float64Array(N + 1);
    for (var t = 0; t < N; t++) pre[t + 1] = pre[t] + (t >= start && t < end ? er : base);
    function burn(t, w) { var a = Math.max(0, t + 1 - w); return (pre[t + 1] - pre[a]) / (t + 1 - a) / budget; }
    var fired = RULES.map(function (r) {
      var iv = [], on = -1;
      for (var t2 = 0; t2 < N; t2++) {
        var f = burn(t2, r[1]) >= r[3] - 1e-9 && burn(t2, r[2]) >= r[3] - 1e-9;
        if (f && on < 0) on = t2; else if (!f && on >= 0) { iv.push([on, t2]); on = -1; }
      }
      if (on >= 0) iv.push([on, N]);
      return iv;
    });
    var v0 = Math.max(0, start - 120), v1 = Math.min(N, Math.max(end + 360, start + Math.max(dur * 1.6, 600)));   // the view around the incident
    function sx(t2) { return XL + (XR - XL) * (t2 - v0) / (v1 - v0); }
    // chart A: budget left (with total traffic of the period known)
    var YT = 26, YB = 128, lo = Math.min(0, 1 - pre[N] / (budget * N));
    function sy(v) { return YB - (YB - YT) * (v - lo) / (1 - lo); }
    svgA.textContent = '';
    svgA.appendChild(k.s('rect', { class: 'p54-band', x: sx(Math.max(v0, start)), y: YT, width: Math.max(2, sx(Math.min(v1, end)) - sx(Math.max(v0, start))), height: YB - YT }));
    [1, 0.5, 0].forEach(function (v) { svgA.appendChild(k.s('line', { class: 'p54-grid', x1: XL, x2: XR, y1: sy(v), y2: sy(v) })); svgA.appendChild(p54lab(k, XL - 5, sy(v), Math.round(v * 100) + '%', 'end')); });
    if (lo < 0) svgA.appendChild(k.s('rect', { class: 'p54-shade', x: XL, y: sy(0), width: XR - XL, height: YB - sy(0) }));
    var pts = [], stepM = Math.max(1, Math.floor((v1 - v0) / 400));
    for (t = v0; t <= v1; t += stepM) pts.push([sx(t), sy(1 - pre[Math.min(N, t)] / (budget * N))]);
    svgA.appendChild(k.s('path', { class: 'p54-line acc', d: p54path(pts) }));
    function tick(t2) { var m = t2 - start; return (m >= 0 ? '+' : '\u2212') + fmtDur(Math.abs(m)); }
    var ticks = [start, v0 + (v1 - v0) * 0.62, v1];
    function tickLab(svgX, y) {
      ticks.forEach(function (t2, i) {
        var first = i === 0, last = i === ticks.length - 1;
        svgX.appendChild(p54lab(k, sx(t2), y, first ? 'start' : tick(t2), last ? 'end' : 'mid'));
      });
    }
    tickLab(svgA, YB + 14);
    svgA.appendChild(p54lab(k, XR, YT - 12, 'budget left', 'end ink'));
    // chart B: alert lanes
    svgB.textContent = '';
    RULES.forEach(function (r, i) {
      var y = 10 + i * 40;
      svgB.appendChild(p54lab(k, XL, y + 2, r[0] + ', \u2265 ' + r[3] + '\u00d7', r[4]));
      svgB.appendChild(k.s('rect', { class: 'p54-lane', x: XL, y: y + 12, width: XR - XL, height: 14, rx: 3 }));
      svgB.appendChild(k.s('rect', { class: 'p54-band', x: sx(Math.max(v0, start)), y: y + 12, width: Math.max(2, sx(Math.min(v1, end)) - sx(Math.max(v0, start))), height: 14 }));
      fired[i].forEach(function (iv) {
        var a = Math.max(v0, iv[0]), b = Math.min(v1, iv[1]); if (b < a) return;
        svgB.appendChild(k.s('rect', { class: 'p54-bar ' + r[4], x: sx(a), y: y + 14, width: Math.max(3, sx(b) - sx(a)), height: 10, rx: 2 }));
      });
    });
    tickLab(svgB, 172);
    // table and text
    var used = (end - start) * (er - base) / (budget * N);
    var rowsH = '<tr><th>Rule</th><th>Detected after</th><th>Stops after the end</th></tr>';
    RULES.forEach(function (r, i) {
      var first = fired[i].filter(function (iv) { return iv[1] > start; })[0];
      var det = first ? first[0] - start : null, last = first ? fired[i][fired[i].length - 1][1] : null;
      rowsH += '<tr><td>' + r[0] + '</td><td class="' + (det == null ? '' : r[4] === 'bad' ? 'bad' : 'ok') + '">' + (det == null ? 'does not fire' : det < 0 ? 'before start' : fmtDur(det + 1)) + '</td><td>' + (last == null ? '\u2013' : last >= N ? 'still firing' : fmtDur(Math.max(0, last - end))) + '</td></tr>';
    });
    tbl.innerHTML = rowsH;
    var burnInc = er / budget, minutes = budget * N;
    vars.set({ 'budget (30 days)': (minutes < 100 ? minutes.toFixed(1) : p54num(minutes)) + ' bad min', 'incident burn rate': burnInc.toFixed(1) + '\u00d7', 'budget this incident used': p54pct(used, 1), 'left on day 30': p54pct(1 - pre[N] / (budget * N), 0) });
    out.innerHTML = 'At ' + slo + '% the budget is ' + p54pct(budget, 2) + ' of requests, or <b>' + fmtDur(minutes) + '</b> of full outage in 30 days. ' + ERR[ei] + '% errors is a burn rate of <b>' + burnInc.toFixed(1) + '\u00d7</b>' +
      (burnInc >= 14.4 ? ': fast enough for the 1 h page. ' : burnInc >= 6 ? ': too slow for the 1 h page, but the 6 h page catches it if it lasts. ' : burnInc >= 1 ? ': no page; only a ticket rule can see it, if it lasts long enough. ' : ': below 1\u00d7, it would not empty the budget even if it never stopped. ') +
      'The background error rate here is 0.1\u00d7. Each rule needs its short window too, so it stops paging minutes after the errors stop instead of an hour later.';
  }
  render();
});

/* ------------------------------------------------------------------
   7. Anomaly detection on seasonal traffic
   ------------------------------------------------------------------ */
DSA.viz('p54-anomaly', function (body, k) {
  var NARROW = p54narrow(), W = NARROW ? 340 : 440, H = 214, XL = 40, XR = W - 8, YT = 10, YB = 178;
  var det = 'season', thrStatic = 400, kz = 4, inc = 'drop', DAYS = 28, SHOW = 7;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'hourly traffic, a detection band and alerts' });
  var vars = k.vars({ flash: false }), out = k.h('div', { class: 'p54-out' });
  var thrF = k.slider({ label: 'Threshold', min: 2, max: 6, step: 0.5, value: kz, width: 150, fmt: function (v) { return det === 'static' ? v + ' req/s' : v + '\u03c3'; }, on: function (v) { if (det === 'static') thrStatic = v; else kz = v; render(); },
    help: 'How far off normal traffic must be before an alert fires: a fixed req/s floor for the static line, a number of standard deviations (σ) for the others. Lower it and the band narrows, so more red alerts appear, false ones included; raise it and real incidents slip through.' });
  function retune() {
    if (det === 'static') { thrF.input.min = 100; thrF.input.max = 900; thrF.input.step = 50; thrF.set(thrStatic); thrF.firstChild.firstChild.textContent = 'Page below '; }
    else { thrF.input.min = 2; thrF.input.max = 6; thrF.input.step = 0.5; thrF.set(kz); thrF.firstChild.firstChild.textContent = 'Alert beyond '; }
  }
  body.appendChild(k.tools(p54grp(k, 'Detector', k.seg([['static', 'Static line'], ['roll', 'Rolling z (24 h)'], ['ewma', 'EWMA z'], ['season', 'Same hour last week']], det, function (v) { det = v; retune(); render(); },
    { name: 'Detector', help: 'What "normal" means. <b>Static line</b>: one fixed floor, so every quiet night looks like an outage. <b>Rolling z</b> and <b>EWMA z</b>: the recent mean and spread, which include the daily swing and so make the band very wide. <b>Same hour last week</b> compares with the same hour 7 days ago, so it follows the daily and weekly pattern.' }))));
  body.appendChild(k.tools(p54grp(k, 'Incident', k.seg([['drop', 'Afternoon drop'], ['spike', 'Night spike'], ['none', 'None']], inc, function (v) { inc = v; render(); },
    { name: 'Incident', help: 'The real problem hidden in the data (marked in the chart). <b>Afternoon drop</b>: traffic falls on day 25, which is still above the night-time level. <b>Night spike</b>: 3.5 times normal at 03:00, still below a normal afternoon. <b>None</b> shows which alerts are false.' })), thrF));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['idle', 'requests/s, hourly'], ['frontier', 'expected band'], ['bad', 'alert'], ['path', 'the real incident']]));
  body.appendChild(vars.el); body.appendChild(out);
  var BAD_DROP = 25 * 24 + 14, BAD_SPIKE = 24 * 24 + 3;
  function series() {
    var rnd = k.rng(54), xs = [];
    for (var t = 0; t < DAYS * 24; t++) {
      var x = (600 + 450 * Math.cos(2 * Math.PI * ((t % 24) - 14) / 24)) * (1 + 0.04 * p54gauss(rnd));
      if (inc === 'drop' && t === BAD_DROP) x *= 0.55;
      if (inc === 'spike' && t === BAD_SPIKE) x *= 3.5;
      xs.push(x);
    }
    return xs;
  }
  function welford(a) { var n = 0, m = 0, m2 = 0; a.forEach(function (x) { n++; var d = x - m; m += d / n; m2 += d * (x - m); }); return { mean: m, std: n > 1 ? Math.sqrt(m2 / (n - 1)) : 0 }; }
  function detect(xs) {
    var n = xs.length, lo = [], hi = [], flag = [], t, i;
    for (t = 0; t < n; t++) { lo.push(null); hi.push(null); flag.push(false); }
    if (det === 'static') for (t = 0; t < n; t++) { lo[t] = thrStatic; flag[t] = xs[t] < thrStatic; }
    else if (det === 'roll') for (t = 24; t < n; t++) { var s = welford(xs.slice(t - 24, t)); lo[t] = s.mean - kz * s.std; hi[t] = s.mean + kz * s.std; flag[t] = Math.abs(xs[t] - s.mean) > kz * s.std; }
    else if (det === 'ewma') {
      var a = 0.1, m = xs[0], v = 0;
      for (t = 1; t < n; t++) {
        var sd = Math.sqrt(v);
        if (t > 48) { lo[t] = m - kz * sd; hi[t] = m + kz * sd; flag[t] = Math.abs(xs[t] - m) > kz * sd; }
        var d = xs[t] - m; m += a * d; v = (1 - a) * (v + a * d * d);
      }
    } else {
      var res = xs.map(function (x, j) { return j >= 168 ? x - xs[j - 168] : 0; });
      for (t = 168 + 72; t < n; t++) {
        var s2 = welford(res.slice(t - 72, t)), c = xs[t - 168] + s2.mean;
        lo[t] = c - kz * s2.std; hi[t] = c + kz * s2.std; flag[t] = Math.abs(res[t] - s2.mean) > kz * s2.std;
      }
    }
    return { lo: lo, hi: hi, flag: flag };
  }
  function render() {
    var xs = series(), D = detect(xs), t0 = (DAYS - SHOW) * 24, n = xs.length, bad = inc === 'drop' ? BAD_DROP : inc === 'spike' ? BAD_SPIKE : -1;
    function sx(t) { return XL + (XR - XL) * (t - t0) / (n - 1 - t0); }
    var ymax = 1400;
    function sy(v) { return YB - (YB - YT) * k.clamp(v, 0, ymax) / ymax; }
    svg.textContent = '';
    [0, 500, 1000].forEach(function (v) { svg.appendChild(k.s('line', { class: 'p54-grid', x1: XL, x2: XR, y1: sy(v), y2: sy(v) })); svg.appendChild(p54lab(k, XL - 5, sy(v), v + '', 'end')); });
    // band
    var top = [], bot = [], t;
    for (t = t0; t < n; t++) if (D.lo[t] != null) { top.push([sx(t), sy(D.hi[t] == null ? ymax : D.hi[t])]); bot.push([sx(t), sy(D.lo[t])]); }
    if (det === 'static') svg.appendChild(k.s('line', { class: 'p54-line bad dash thin', x1: XL, x2: XR, y1: sy(thrStatic), y2: sy(thrStatic) }));
    else if (top.length) svg.appendChild(k.s('path', { class: 'p54-band', d: p54path(top.concat(bot.reverse())) + ' Z' }));
    var pts = []; for (t = t0; t < n; t++) pts.push([sx(t), sy(xs[t])]);
    svg.appendChild(k.s('path', { class: 'p54-line soft', d: p54path(pts) }));
    if (bad >= t0) svg.appendChild(k.s('circle', { cx: sx(bad), cy: sy(xs[bad]), r: 8, fill: 'none', stroke: 'var(--v-path)', 'stroke-width': 2.5 }));
    var pages = 0, caught = false, pagedNights = {};
    for (t = t0; t < n; t++) if (D.flag[t]) {
      if (t === bad) caught = true; else { pages++; pagedNights[Math.floor(t / 24)] = 1; }
      svg.appendChild(k.s('circle', { class: 'p54-dot bad', cx: sx(t), cy: sy(xs[t]), r: 3.4 }));
    }
    for (var d = 0; d < SHOW; d++) {
      if (d) svg.appendChild(k.s('line', { class: 'p54-grid', x1: sx(t0 + d * 24), x2: sx(t0 + d * 24), y1: YT, y2: YB + 4 }));
      if (!NARROW || d % 2 === 0) svg.appendChild(p54lab(k, sx(t0 + d * 24 + 12), YB + 14, (NARROW ? 'd' : 'day ') + (DAYS - SHOW + d), 'mid'));
    }
    vars.set({ 'false alerts (7 days)': pages, 'incident caught': bad < 0 ? 'n/a' : caught ? 'yes' : 'no' });
    var txt = det === 'static' ? 'A fixed line cannot tell a quiet night from a broken afternoon. Low enough to stay silent at night, it misses the drop; high enough to see it, it pages every night.' :
      det === 'roll' ? 'The rolling window covers the last 24 hours, so its mean is the daily average and its \u03c3 is the daily swing. The band is so wide that almost nothing is unusual.' :
        det === 'ewma' ? 'EWMA (\u03b1 = 0.1 per hour) lags behind the daily curve, so its variance soaks up the daily swing and the band is wide. The incident hides inside it. EWMA suits metrics without a daily rhythm, or the residual after removing the season.' :
          'Comparing each hour with the same hour a week earlier removes the daily and weekly shape. What is left is noise, so a few \u03c3 is a tight, honest band.';
    out.innerHTML = txt + (bad < 0 ? '' : caught ? ' <span class="ok">The incident is flagged.</span>' : ' <span class="bad">The incident is missed.</span>') + (pages ? ' ' + pages + ' false alert' + (pages > 1 ? 's' : '') + ' in 7 days.' : ' No false alerts.');
  }
  retune(); render();
});

/* ------------------------------------------------------------------
   8. Sampling: estimate an error ratio from a sample
   ------------------------------------------------------------------ */
DSA.viz('p54-sample', function (body, k) {
  var NARROW = p54narrow(), W = NARROW ? 340 : 440, H = 196, XL = 46, XR = W - 10, YT = 12, YB = 160;
  var RATE = [0.1, 0.5, 1, 5, 10, 50, 100], TRAF = [100, 1000, 10000, 100000], ERRS = [0.1, 0.5, 1, 2, 5];
  var ri = 2, ti = 1, ei = 2, M = 30;   // true error rate ERRS[2] = 1%: fixed
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'estimated error ratio per minute with error bars' });
  var vars = k.vars({ flash: false }), out = k.h('div', { class: 'p54-out' });
  body.appendChild(k.tools(
    k.slider({ label: 'Sampling rate', min: 0, max: RATE.length - 1, value: ri, width: 130, fmt: function (v) { return RATE[v] + '%'; }, on: function (v) { ri = v; render(); },
      help: 'The share of requests whose traces are kept. Each kept one stands for 1/p requests. The error bars shrink with the square root of the number kept, so going from 1% to 100% narrows them about 10 times.' }),
    k.slider({ label: 'Requests per minute', name: 'Traffic', min: 0, max: TRAF.length - 1, value: ti, width: 130, fmt: function (v) { return p54num(TRAF[v]); }, on: function (v) { ti = v; render(); },
      help: 'Total traffic. At the same sampling rate more traffic means more kept requests per minute, so the dots settle near the dashed true 1%. What matters is the sampled count, not the rate.' })));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['idle', 'true error rate'], ['active', 'estimate from the sample, \u00b195%']]));
  body.appendChild(vars.el); body.appendChild(out);
  function binom(n, p, rnd) {
    if (n * p * (1 - p) > 30) return Math.max(0, Math.round(n * p + Math.sqrt(n * p * (1 - p)) * p54gauss(rnd)));
    var c = 0; for (var i = 0; i < n; i++) if (rnd() < p) c++; return c;
  }
  function render() {
    var p = RATE[ri] / 100, n = TRAF[ti], r = ERRS[ei] / 100, rnd = k.rng(54 + ri * 7 + ti * 13 + ei);
    var est = [];
    for (var m = 0; m < M; m++) {
      var kept = binom(n, p, rnd), errs = binom(kept, r, rnd), rh = kept ? errs / kept : 0;
      est.push({ r: rh, se: kept ? Math.sqrt(Math.max(rh * (1 - rh), 1 / (kept * 4)) / kept) : 1, kept: kept, errs: errs });
    }
    var ymax = Math.max(r * 3, 0.002, Math.min(1, 1.1 * Math.max.apply(null, est.map(function (e) { return e.r; }))));
    function sy(v) { return YB - (YB - YT) * k.clamp(v, 0, ymax) / ymax; }
    function sx(i) { return XL + (XR - XL) * (i + 0.5) / M; }
    svg.textContent = '';
    [0, 0.5, 1].forEach(function (f) { var v = ymax * f; svg.appendChild(k.s('line', { class: 'p54-grid', x1: XL, x2: XR, y1: sy(v), y2: sy(v) })); svg.appendChild(p54lab(k, XL - 5, sy(v), (v * 100).toFixed(v * 100 < 1 ? 2 : 1) + '%', 'end')); });
    svg.appendChild(k.s('line', { class: 'p54-line soft dash', x1: XL, x2: XR, y1: sy(r), y2: sy(r) }));
    est.forEach(function (e, i) {
      var x = sx(i);
      svg.appendChild(k.s('line', { class: 'p54-line acc thin', x1: x, x2: x, y1: sy(e.r - 1.96 * e.se), y2: sy(e.r + 1.96 * e.se) }));
      svg.appendChild(k.s('circle', { class: 'p54-dot', cx: x, cy: sy(e.r), r: 3 }));
    });
    [[0, 'min 1'], [M - 1, 'min ' + M]].forEach(function (t, j) { svg.appendChild(p54lab(k, sx(t[0]), YB + 16, t[1], j ? 'end' : '')); });
    var expKept = n * p, se = Math.sqrt(r * (1 - r) / Math.max(expKept, 1e-9)), rel = 1.96 * se / r;
    var within = est.filter(function (e) { return Math.abs(e.r - r) <= 1.96 * Math.sqrt(r * (1 - r) / Math.max(e.kept, 1)); }).length;
    vars.set({ 'sampled per minute': p54num(expKept), 'sampled errors per minute': (expKept * r).toFixed(1), 'weight 1/p': p54num(1 / p), '95% band, relative': '\u00b1' + (rel > 9.99 ? '>999' : Math.round(rel * 100)) + '%', 'minutes inside the band': within + ' / ' + M });
    var need = Math.ceil(1.96 * 1.96 * (1 - r) / (0.1 * 0.1 * r));
    out.innerHTML = 'Each kept request stands for 1/p = ' + p54num(1 / p) + ' requests, so the estimated error count is sampled errors \u00d7 ' + p54num(1 / p) + ' and the ratio is sampled errors \u00f7 sampled requests. ' +
      'Its standard error is \u221a(r(1\u2212r)/n) with n the <b>sampled</b> count, so the band only depends on how many requests you kept. ' + (expKept * r < 10 ? '<span class="bad">With fewer than 10 sampled errors a minute the estimate is mostly noise.</span> ' : '') +
      'For \u00b110% at this error rate you need about ' + p54num(need) + ' sampled requests per window (' + p54num(need * r) + ' errors). Count errors from metrics, which see every request, and use traces to explain them.';
  }
  render();
});
