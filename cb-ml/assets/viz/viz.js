/* Interactive charts for the ML tracks. No libraries. Styles: viz.css. Examples: tools/ml/VISUALS.md.

   <div class="viz" id="fit" data-viz="fit"></div>
   CBViz.define('fit', {
     title: '...', sub: '...',
     controls: [{ id: 'k', type: 'range', label: 'Tree depth', min: 1, max: 9, value: 3 }],
     plots: [{ id: 'main', h: 300, x: { min: 0, max: 10, label: 'Size' }, y: { min: 0, max: 5, label: 'Price' }, label: 'what the chart shows' }],
     legend: [{ color: 1, name: 'Training rows', shape: 'circle' }],
     draw: function (v, ui) { ui.plot('main').line(points, { color: 1 }); ui.read({ 'Error': '0.12' }); ui.say('...'); }
   });
   draw() runs at the start and after every change. Keep your own values in ui.state (init: function (ui) {...} sets them).

   Every chart needs a guide, so that the reader knows what to do with it:
     guide: {
       goal: 'What question this chart answers (one sentence).',
       read: ['Each dot is one flat.', 'The dashed lines are the errors.'],        // how to read the picture
       steps: [{ change: 'Drag "Slope" to about 3.3.', why: '...', watch: '...',     // what to change, why, what to observe
                 set: { slope: 3.3 }, press: 'Show the best line', run: function (ui) {} }],   // optional: lets "Do it for me" work
       takeaway: 'The one thing to remember.'
     }
   A control may have help: 'what this control stands for'. */
(function () {
  'use strict';
  if (window.CBViz) return;
  var NS = 'http://www.w3.org/2000/svg';
  var defs = {}, live = [], clips = 0;

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  function svg(tag, attrs, parent, text) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) { if (k === 'style') n.style.cssText = attrs[k]; else n.setAttribute(k, attrs[k]); }
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  // 1..3 are the series colors; 'good', 'bad', 'warn', 'acc', 'ink', 'ink2', 'line' follow the page theme
  function color(c) { return c == null ? 'var(--vz-1)' : /^[#v]/.test(String(c)) ? c : 'var(--vz-' + c + ')'; }
  function fmt(x, d) {
    if (d == null) d = Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : 2;
    return Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/^-(0(\.0+)?)$/, '$1');
  }
  function niceTicks(a, b, n) {
    var raw = (b - a) / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    var step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p, out = [];
    for (var t = Math.ceil(a / step - 1e-9) * step; t <= b + step * 1e-6; t += step) out.push(Math.abs(t) < step * 1e-6 ? 0 : Number(t.toPrecision(10)));
    return out;
  }
  // repeatable random numbers, so that a picture looks the same on every visit
  function rng(seed) {
    var s = (seed || 1) >>> 0;
    var f = function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.normal = function (mean, sd) { return (mean || 0) + (sd == null ? 1 : sd) * Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(2 * Math.PI * f()); };
    f.int = function (n) { return Math.floor(f() * n); };
    return f;
  }

  function Plot(root, spec, ui) {
    this.spec = spec; this.ui = ui;
    this.box = root.appendChild(el('div', { 'class': 'viz-plot' + (spec.click ? ' click' : '') }));
    this.svg = svg('svg', { role: 'img', 'aria-label': spec.label || '' }, this.box);
    this.tipEl = this.box.appendChild(el('div', { 'class': 'viz-tip' })); this.tipEl.hidden = true;
    var me = this;
    this.svg.addEventListener('pointermove', function (e) { me.hover(e); });
    this.svg.addEventListener('pointerdown', function (e) { me.hover(e); });
    this.svg.addEventListener('pointerleave', function () { me.tip(null); });
    if (spec.click) this.svg.addEventListener('click', function (e) {
      var r = me.svg.getBoundingClientRect(), x = me.ix(e.clientX - r.left), y = me.iy(e.clientY - r.top);
      if (x < me.x.min || x > me.x.max || y < me.y.min || y > me.y.max) return;
      spec.click(x, y, ui); ui.redraw();
    });
  }
  Plot.prototype = {
    begin: function (v) {
      var s = this.spec, ax = function (a) { return typeof a === 'function' ? a(v) : a; };
      this.x = ax(s.x) || { min: 0, max: 1, hide: true }; this.y = ax(s.y) || { min: 0, max: 1, hide: true };
      this.w = Math.max(260, Math.round(this.box.clientWidth || 640)); this.h = typeof s.h === 'function' ? s.h(this.w, v) : s.h || 300;
      var bare = this.x.hide && this.y.hide;
      this.m = { l: this.y.hide ? (bare ? 4 : 14) : 46, r: 14, t: s.top == null ? (this.y.label ? 26 : 12) : s.top, b: this.x.hide ? (bare ? 4 : 12) : this.x.label ? 44 : 26 };
      while (this.svg.firstChild) this.svg.removeChild(this.svg.firstChild);
      this.svg.setAttribute('viewBox', '0 0 ' + this.w + ' ' + this.h);
      this.svg.style.height = this.h + 'px';
      this.hits = []; this.lines = []; this.tip(null); this.axes();
      // lines and areas may leave the chart area: cut them off at its edge
      var id = this.cid = this.cid || 'vzc' + (++clips), c = svg('clipPath', { id: id }, this.svg);
      svg('rect', { x: this.m.l, y: this.m.t - 2, width: this.w - this.m.l - this.m.r, height: this.h - this.m.t - this.m.b + 4 }, c);
      this.g = svg('g', {}, this.svg);
    },
    X: function (x) { return this.m.l + (x - this.x.min) / (this.x.max - this.x.min) * (this.w - this.m.l - this.m.r); },
    Y: function (y) { return this.h - this.m.b - (y - this.y.min) / (this.y.max - this.y.min) * (this.h - this.m.t - this.m.b); },
    ix: function (p) { return this.x.min + (p - this.m.l) / (this.w - this.m.l - this.m.r) * (this.x.max - this.x.min); },
    iy: function (p) { return this.y.min + (this.h - this.m.b - p) / (this.h - this.m.t - this.m.b) * (this.y.max - this.y.min); },
    axes: function () {
      var me = this, g = svg('g', { 'font-size': 12, style: 'fill:var(--vz-ink2)' }, this.svg), b = this.h - this.m.b;
      var tf = function (a, t) { return a.fmt ? a.fmt(t) : fmt(t, t === Math.round(t) ? 0 : Math.abs(t) < 1 ? Math.min(8, Math.ceil(-Math.log(Math.abs(t)) / Math.LN10) + 1) : undefined).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''); };
      if (!this.y.hide) (this.y.ticks || niceTicks(this.y.min, this.y.max, this.h < 220 ? 3 : 5)).forEach(function (t) {
        svg('line', { x1: me.m.l, x2: me.w - me.m.r, y1: me.Y(t), y2: me.Y(t), style: 'stroke:var(--vz-line)' }, g);
        svg('text', { x: me.m.l - 7, y: me.Y(t) + 4, 'text-anchor': 'end' }, g, tf(me.y, t));
      });
      if (!this.x.hide) {
        svg('line', { x1: this.m.l, x2: this.w - this.m.r, y1: b, y2: b, style: 'stroke:var(--vz-ink2);opacity:.5' }, g);
        (this.x.ticks || niceTicks(this.x.min, this.x.max, this.w < 460 ? 4 : 8)).forEach(function (t) {
          svg('text', { x: me.X(typeof t === 'object' ? t.at : t), y: b + 17, 'text-anchor': 'middle' }, g, typeof t === 'object' ? t.text : tf(me.x, t));
        });
      }
      if (this.x.label) svg('text', { x: (this.m.l + this.w - this.m.r) / 2, y: this.h - 7, 'text-anchor': 'middle' }, g, this.x.label);
      if (this.y.label) svg('text', { x: 4, y: 13 }, g, this.y.label);
    },
    path: function (pts) { var me = this; return pts.map(function (p, i) { return (i ? 'L' : 'M') + me.X(p[0]).toFixed(1) + ' ' + me.Y(p[1]).toFixed(1); }).join(''); },
    // o: color, width, dash, name (used in the pointer label), opacity
    line: function (pts, o) {
      o = o || {};
      if (pts.length) svg('path', { d: this.path(pts), fill: 'none', 'clip-path': 'url(#' + this.cid + ')', 'stroke-width': o.width || 2, 'stroke-dasharray': o.dash ? (o.dash === true ? '6 4' : o.dash) : null, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: o.opacity, style: 'stroke:' + color(o.color) }, this.g);
      if (o.name) this.lines.push({ pts: pts, name: o.name, fmt: o.fmt });
      return this;
    },
    // fill between a line and base (a number, or a second line)
    area: function (pts, o) {
      o = o || {}; if (!pts.length) return this;
      var low = Array.isArray(o.base) ? o.base : [[pts[0][0], o.base || 0], [pts[pts.length - 1][0], o.base || 0]];
      svg('path', { d: this.path(pts) + this.path(low.slice().reverse()).replace('M', 'L') + 'Z', 'clip-path': 'url(#' + this.cid + ')', opacity: o.opacity || 0.14, style: 'fill:' + color(o.color) }, this.g);
      return this;
    },
    // points: [x, y] or { x, y, tip }.  shape: circle, square, triangle, cross, ring
    dots: function (pts, o) {
      o = o || {}; var me = this, r = o.r || 4.5;
      pts.forEach(function (p) {
        var px = p.x == null ? p[0] : p.x, py = p.y == null ? p[1] : p.y, a = me.X(px), b = me.Y(py), c = color(p.color || o.color), s = p.shape || o.shape || 'circle', q = p.r || r;
        var st = 'fill:' + c + ';stroke:var(--vz-card);stroke-width:1.5', op = p.opacity || o.opacity;
        if (s === 'square') svg('rect', { x: a - q * 0.9, y: b - q * 0.9, width: q * 1.8, height: q * 1.8, opacity: op, style: st }, me.g);
        else if (s === 'triangle') svg('path', { d: 'M' + a + ' ' + (b - q * 1.2) + 'L' + (a + q * 1.15) + ' ' + (b + q * 0.85) + 'H' + (a - q * 1.15) + 'Z', opacity: op, style: st }, me.g);
        else if (s === 'cross') svg('path', { d: 'M' + (a - q) + ' ' + (b - q) + 'l' + 2 * q + ' ' + 2 * q + 'M' + (a + q) + ' ' + (b - q) + 'l' + -2 * q + ' ' + 2 * q, 'stroke-width': 2.6, 'stroke-linecap': 'round', opacity: op, style: 'stroke:' + c }, me.g);
        else if (s === 'ring') svg('circle', { cx: a, cy: b, r: q, fill: 'none', 'stroke-width': 2, opacity: op, style: 'stroke:' + c }, me.g);
        else svg('circle', { cx: a, cy: b, r: q, opacity: op, style: st }, me.g);
        if (p.tip || o.tip) me.hits.push({ x: a, y: b, r: Math.max(q, 13), tip: p.tip || o.tip(p) });
      });
      return this;
    },
    // vertical bar from y0 to y1, centered on x. o: color, w (width in x units), tip, text
    bar: function (x, y1, o) {
      o = o || {}; var y0 = o.y0 || 0, w = Math.max(1, Math.abs(this.X(x + (o.w || 0.6)) - this.X(x))), a = this.X(x) - w / 2, t = Math.min(this.Y(y0), this.Y(y1)), h = Math.abs(this.Y(y0) - this.Y(y1)), r = o.sharp ? 0 : Math.min(4, w / 2, h);
      var d = y1 >= y0 ? 'M' + a + ' ' + (t + h) + 'V' + (t + r) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'h' + (w - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + (t + h) + 'Z'
        : 'M' + a + ' ' + t + 'V' + (t + h - r) + 'q0 ' + r + ' ' + r + ' ' + r + 'h' + (w - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + -r + 'V' + t + 'Z';
      svg('path', { d: d, opacity: o.opacity, style: 'fill:' + color(o.color) }, this.g);
      if (o.text != null) svg('text', { x: this.X(x), y: y1 >= y0 ? t - 6 : t + h + 14, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 700, style: 'fill:var(--vz-ink)' }, this.g, o.text);
      if (o.tip) this.hits.push({ box: [a, Math.min(t, this.Y(y0) - 20), w, Math.max(h, 20)], x: this.X(x), y: t, tip: o.tip });
      return this;
    },
    // rectangle in data units. o: color, opacity, tip, text, rx, stroke
    rect: function (x0, y0, x1, y1, o) {
      o = o || {}; var a = Math.min(this.X(x0), this.X(x1)), t = Math.min(this.Y(y0), this.Y(y1)), w = Math.abs(this.X(x1) - this.X(x0)), h = Math.abs(this.Y(y1) - this.Y(y0));
      svg('rect', { x: a, y: t, width: w, height: h, rx: o.rx || 0, opacity: o.opacity == null ? 0.14 : o.opacity, style: 'fill:' + (o.color === 'none' ? 'none' : color(o.color)) + (o.stroke ? ';stroke:' + color(o.stroke) + ';stroke-width:1.5' : '') }, this.g);
      if (o.text != null) svg('text', { x: a + w / 2, y: t + h / 2 + 4.5, 'text-anchor': 'middle', 'font-size': o.size || 13, 'font-weight': 700, style: 'fill:' + color(o.textColor || 'ink') }, this.g, o.text);
      if (o.tip) this.hits.push({ box: [a, t, w, h], x: a + w / 2, y: t, tip: o.tip });
      return this;
    },
    vline: function (x, text, o) { o = o || {}; this.seg(x, this.y.min, x, this.y.max, { color: o.color || 'ink2', dash: '6 4', width: 1.5 }); if (text) this.text(x, this.y.max, text, { anchor: o.anchor || (this.X(x) > this.w * 0.62 ? 'end' : 'start'), dx: this.X(x) > this.w * 0.62 ? -6 : 6, dy: o.dy || 12, bold: true }); return this; },
    hline: function (y, text, o) { o = o || {}; this.seg(this.x.min, y, this.x.max, y, { color: o.color || 'ink2', dash: '6 4', width: 1.5 }); if (text) this.text(this.x.max, y, text, { anchor: 'end', dy: o.dy || -6, bold: true }); return this; },
    seg: function (x0, y0, x1, y1, o) { o = o || {}; svg('line', { x1: this.X(x0), y1: this.Y(y0), x2: this.X(x1), y2: this.Y(y1), 'stroke-width': o.width || 1.5, 'stroke-dasharray': o.dash || null, opacity: o.opacity, 'stroke-linecap': 'round', style: 'stroke:' + color(o.color || 'ink2') }, this.g); return this; },
    arrow: function (x0, y0, x1, y1, o) {
      o = o || {}; var a = this.X(x0), b = this.Y(y0), c = this.X(x1), d = this.Y(y1), t = Math.atan2(d - b, c - a), s = 9;
      svg('line', { x1: a, y1: b, x2: c - Math.cos(t) * s * 0.7, y2: d - Math.sin(t) * s * 0.7, 'stroke-width': o.width || 2.5, 'stroke-dasharray': o.dash || null, opacity: o.opacity, style: 'stroke:' + color(o.color) }, this.g);
      svg('path', { d: 'M' + c + ' ' + d + 'L' + (c - s * Math.cos(t - 0.45)) + ' ' + (d - s * Math.sin(t - 0.45)) + 'L' + (c - s * Math.cos(t + 0.45)) + ' ' + (d - s * Math.sin(t + 0.45)) + 'Z', opacity: o.opacity, style: 'fill:' + color(o.color) }, this.g);
      return this;
    },
    // o: anchor (start, middle, end), dx, dy, size, bold, color
    text: function (x, y, s, o) { o = o || {}; svg('text', { x: this.X(x) + (o.dx || 0), y: this.Y(y) + (o.dy || 0), 'text-anchor': o.anchor || 'start', 'font-size': o.size || 12.5, 'font-weight': o.bold ? 700 : 400, 'paint-order': 'stroke', style: 'fill:' + color(o.color || 'ink') + ';stroke:' + (o.halo === false ? 'none' : 'var(--vz-card)') + ';stroke-width:3px;stroke-linejoin:round' }, this.g, s); return this; },
    tip: function (x, y, text) {
      if (this.cross) { this.cross.remove(); this.cross = null; }
      if (x == null) { this.tipEl.hidden = true; return; }
      this.tipEl.textContent = text; this.tipEl.hidden = false;
      var half = this.tipEl.offsetWidth / 2;
      this.tipEl.style.left = Math.min(this.w - half, Math.max(half, x)) + 'px'; this.tipEl.style.top = Math.max(y, this.tipEl.offsetHeight + 11) + 'px';
    },
    hover: function (e) {
      if (!this.hits) return;
      var r = this.svg.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, best = null, bd = 1e9, me = this;
      this.hits.forEach(function (h) {
        var d = h.box ? (mx >= h.box[0] && mx <= h.box[0] + h.box[2] && my >= h.box[1] && my <= h.box[1] + h.box[3] ? 12 : 1e9) : Math.hypot(mx - h.x, my - h.y);
        if (d < bd && (h.box || d <= h.r)) { bd = d; best = h; }
      });
      if (best) return this.tip(best.x, best.y, best.tip);
      if (!this.lines.length || mx < this.m.l || mx > this.w - this.m.r) return this.tip(null);
      var x = this.ix(mx), rows = [], at = null, top = 1e9;
      this.lines.forEach(function (l) {
        var n = null; l.pts.forEach(function (p) { if (!n || Math.abs(p[0] - x) < Math.abs(n[0] - x)) n = p; });
        if (n && isFinite(n[1])) { if (at == null) at = n[0]; rows.push(l.name + ': ' + (l.fmt || me.y.fmt || fmt)(n[1])); top = Math.min(top, me.Y(n[1])); }
      });
      if (at == null) return this.tip(null);
      this.tip(this.X(at), Math.max(this.m.t, top), (this.x.label || 'x') + ': ' + (this.x.fmt || fmt)(at) + '\n' + rows.join('\n'));
      this.cross = svg('line', { x1: this.X(at), x2: this.X(at), y1: this.m.t, y2: this.h - this.m.b, style: 'stroke:var(--vz-ink2);opacity:.5' }, this.svg);
    }
  };

  function start(root, def) {
    var v = {}, plots = {}, outs = {}, acts = {}, changes = {}, ui = { state: {}, values: v, root: root, fmt: fmt };
    root.setAttribute('data-viz-ready', ''); root.textContent = '';
    if (def.title) root.appendChild(el('p', { 'class': 'viz-title' }, def.title));
    if (def.sub) root.appendChild(el('p', { 'class': 'viz-sub' }, def.sub));
    var guideAt = null;
    if (def.controls && def.controls.length) {
      var bar = root.appendChild(el('div', { 'class': 'viz-ctl' }));
      guideAt = bar;
      def.controls.forEach(function (c, i) {
        if (c.type === 'buttons') {
          // items: { text, run: function (ui) {} }   or, with an id, a choice: { text, value }
          var g = bar.appendChild(el('div', { 'class': 'viz-btns', role: 'group', 'aria-label': c.label || 'Actions' }));
          if (c.id) v[c.id] = c.value == null ? c.items[0].value : c.value;
          c.items.forEach(function (it) {
            var b = g.appendChild(el('button', { type: 'button' }, it.text));
            if (c.id) { var mark = function () { b.classList.toggle('on', v[c.id] === it.value); b.setAttribute('aria-pressed', v[c.id] === it.value); }; outs[c.id + '/' + it.value] = mark; mark(); }
            b.addEventListener('click', function () { if (c.id) v[c.id] = it.value; if (it.run) it.run(ui); ui.redraw(); });
            if (!c.id) acts[it.text] = b;
          });
          if (c.help) g.appendChild(el('small', { 'class': 'viz-help' }, c.help));
          return;
        }
        var id = (root.id || 'viz') + '-' + (c.id || i), lab = bar.appendChild(el('label', { 'for': id })), cap = lab.appendChild(el('span', {}, c.label + (c.type === 'select' ? '' : ': '))), inp;
        if (c.type === 'select') {
          inp = lab.appendChild(el('select', { id: id }));
          c.options.forEach(function (o) { var p = inp.appendChild(el('option', { value: o.value }, o.text)); if (o.value === c.value) p.selected = true; });
          v[c.id] = inp.value;
          inp.addEventListener('change', function () { v[c.id] = inp.value; if (c.change) c.change(ui); ui.redraw(); });
          outs[c.id] = function () { inp.value = v[c.id]; };
        } else {
          var o = cap.appendChild(el('output', { 'for': id }));
          inp = lab.appendChild(el('input', { id: id, type: 'range', min: c.min, max: c.max, step: c.step || 1, value: c.value }));
          v[c.id] = Number(inp.value);
          var show = function () { inp.value = v[c.id]; o.textContent = c.fmt ? c.fmt(v[c.id]) : fmt(v[c.id], (String(c.step || 1).split('.')[1] || '').length); inp.setAttribute('aria-valuetext', o.textContent); };
          inp.addEventListener('input', function () { v[c.id] = Number(inp.value); if (c.change) c.change(ui); ui.redraw(); });
          outs[c.id] = show; show();
        }
        if (c.change) changes[c.id] = c.change;
        if (c.help) lab.appendChild(el('small', { 'class': 'viz-help' }, c.help));
      });
    }
    if (def.legend) {
      var lg = root.appendChild(el('div', { 'class': 'viz-legend' }));
      def.legend.forEach(function (l) {
        var s = lg.appendChild(el('span'));
        if (l.shape) {
          var ic = svg('svg', { width: 14, height: 14, viewBox: '0 0 14 14', 'aria-hidden': 'true' }, s), P = { X: function () { return 7; }, Y: function () { return 7; }, g: ic, hits: [] };
          Plot.prototype.dots.call(P, [[0, 0]], { color: l.color, shape: l.shape, r: 4.5 });
        } else s.appendChild(el('i', { style: '--k:' + color(l.color) }));
        s.appendChild(document.createTextNode(l.name));
      });
    }
    (def.plots || []).forEach(function (p) { plots[p.id || 'main'] = new Plot(root, p, ui); });
    var read, say;
    ui.plot = function (id) { return plots[id || 'main']; };
    ui.set = function (id, val) { v[id] = val; };
    ui.read = function (o) {
      if (!read) { read = el('div', { 'class': 'viz-read' }); root.insertBefore(read, say || null); }
      read.textContent = '';
      for (var k in o) { var d = read.appendChild(el('div', {}, k)); d.insertBefore(el('b', {}, String(o[k])), d.firstChild); }
    };
    ui.say = function (t) { if (!say) say = root.appendChild(el('p', { 'class': 'viz-say', 'aria-live': 'polite' })); if (say.textContent !== t) say.textContent = t; };
    ui.redraw = function () {
      for (var k in outs) outs[k]();
      for (var p in plots) plots[p].begin(v);
      def.draw(v, ui);
    };
    if (def.init) def.init(ui);
    if (def.guide) guide(root, def.guide, ui, v, acts, changes, guideAt);
    ui.redraw(); live.push(ui);
    return ui;
  }
  // "How to use this chart": what it is for, how to read it, then one step at a time: change, why, watch.
  function guide(root, g, ui, v, acts, changes, before) {
    var box = el('div', { 'class': 'viz-guide' }), steps = g.steps || [], at = 0;
    box.appendChild(el('p', { 'class': 'viz-guide-h' }, 'How to use this chart'));
    var line = function (parent, label, text, cls) { var p = parent.appendChild(el('p', cls ? { 'class': cls } : {})); p.appendChild(el('b', {}, label + ' ')); p.appendChild(document.createTextNode(text)); return p; };
    if (g.goal) line(box, 'What it is for:', g.goal);
    if (g.read && g.read.length) {
      box.appendChild(el('p', {})).appendChild(el('b', {}, 'How to read it:'));
      var ul = box.appendChild(el('ul', {})); g.read.forEach(function (t) { ul.appendChild(el('li', {}, t)); });
    }
    if (steps.length) {
      var card = box.appendChild(el('div', { 'class': 'viz-step', 'aria-live': 'polite' })), head = card.appendChild(el('p', { 'class': 'viz-step-n' }));
      var body = card.appendChild(el('div', {})), nav = card.appendChild(el('div', { 'class': 'viz-btns' }));
      var doit = nav.appendChild(el('button', { type: 'button', 'class': 'viz-do' }, 'Do it for me'));
      var back = nav.appendChild(el('button', { type: 'button' }, 'Back')), next = nav.appendChild(el('button', { type: 'button' }, 'Go to step 2'));
      var show = function () {
        var s = steps[at];
        head.textContent = 'Try it: step ' + (at + 1) + ' of ' + steps.length;
        body.textContent = '';
        line(body, 'Change:', s.change); if (s.why) line(body, 'Why:', s.why); if (s.watch) line(body, 'Watch:', s.watch);
        doit.hidden = !(s.set || s.press || s.run);
        back.disabled = at === 0; next.disabled = at === steps.length - 1;
        back.textContent = at === 0 ? 'Back' : 'Back to step ' + at; next.textContent = at === steps.length - 1 ? 'Last step' : 'Go to step ' + (at + 2);
      };
      doit.addEventListener('click', function () {
        var s = steps[at], k;
        for (k in s.set || {}) { v[k] = s.set[k]; if (changes[k]) changes[k](ui); }
        [].concat(s.press || []).forEach(function (t) { if (acts[t]) acts[t].click(); });
        if (s.run) s.run(ui);
        ui.redraw();
      });
      back.addEventListener('click', function () { if (at > 0) { at--; show(); } });
      next.addEventListener('click', function () { if (at < steps.length - 1) { at++; show(); } });
      // for print and for the checking tool: every step, in full
      var all = box.appendChild(el('ol', { 'class': 'viz-steps-all' }));
      steps.forEach(function (s) { var li = all.appendChild(el('li', {})); line(li, 'Change:', s.change); if (s.why) line(li, 'Why:', s.why); if (s.watch) line(li, 'Watch:', s.watch); });
      show();
    }
    if (g.takeaway) line(box, 'What to take away:', g.takeaway, 'viz-take');
    root.insertBefore(box, before);
  }
  function scan() { document.querySelectorAll('[data-viz]:not([data-viz-ready])').forEach(function (n) { var d = defs[n.getAttribute('data-viz')]; if (d) start(n, d); }); }
  window.CBViz = { define: function (name, def) { defs[name] = def; if (document.readyState !== 'loading') scan(); }, rng: rng, fmt: fmt };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  var last = window.innerWidth, wait;
  window.addEventListener('resize', function () { if (window.innerWidth === last) return; last = window.innerWidth; clearTimeout(wait); wait = setTimeout(function () { live.forEach(function (u) { u.redraw(); }); }, 120); });
  window.addEventListener('load', function () { live.forEach(function (u) { u.redraw(); }); });
})();
