/* Widgets for pages/49-builds-dependencies.html
   p49-mediate  the reader's dependency graph: Maven "nearest wins" vs Gradle "highest wins" vs dependencyManagement,
                with omitted versions and NoSuchMethodError warnings
   p49-solver   a version solver with conflict learning and backjumping (PubGrub-like) on the reader's constraints
   p49-incr     an incremental build: timestamps (make) vs content hashes with an action cache and early cutoff
   p49-merkle   Merkle hashing of a source directory: edit, rename, add, and see which hashes change
   p49-docker   Dockerfile layer cache: reorder lines, change a file, see which layers are reused
   Every widget runs the real algorithm on input the reader can change. */

(function () {
  if (document.getElementById('p49-style')) return;
  var st = document.createElement('style');
  st.id = 'p49-style';
  st.textContent =
    '.p49-ta{width:100%;min-height:9em;font:500 .8rem/1.45 var(--mono);color:var(--text);background:var(--bg-card);border:1px solid var(--border-strong);border-radius:10px;padding:8px 10px;resize:vertical;text-transform:none;letter-spacing:0;box-sizing:border-box}' +
    '.p49-ta:focus{outline:2px solid var(--accent);border-color:var(--accent)}' +
    '.p49-tree{font:500 .82rem/1.5 var(--mono);background:var(--v-stage);border:1px solid var(--border);border-radius:10px;padding:8px 10px;overflow-x:auto;white-space:pre;color:var(--text)}' +
    '.p49-tree div{border-radius:5px;padding:0 4px;transition:background .25s,opacity .25s}' +
    '.p49-tree .s-active{background:var(--accent-soft);box-shadow:inset 3px 0 0 var(--v-active)}' +
    '.p49-tree .s-done b{color:var(--green)}' +
    '.p49-tree .s-dim{opacity:.45;text-decoration:line-through;text-decoration-thickness:1px}' +
    '.p49-tree .s-bad{background:var(--red-soft)}' +
    '.p49-tree .s-frontier{opacity:.75}' +
    '.p49-tree .s-idle{opacity:.35}' +
    '.p49-tree i{font-style:normal;color:var(--text-soft)}' +
    '.p49-out{font:500 .82rem var(--mono);color:var(--text-soft);margin:8px 2px 0;overflow-wrap:anywhere;line-height:1.55}' +
    '.p49-out b{color:var(--text)}.p49-out .bad{color:var(--red)}.p49-out .ok{color:var(--green)}.p49-out .warn{color:var(--amber,#b45309)}' +
    '.p49-out ol{margin:4px 0 0 1.2em;padding:0}.p49-out li{margin:2px 0}' +
    '.p49-tbl{width:100%;border-collapse:collapse;font:500 .8rem var(--mono);margin-top:8px;table-layout:fixed}' +
    '.p49-tbl th,.p49-tbl td{padding:4px 6px;text-align:left;border-bottom:1px solid var(--border);overflow-wrap:anywhere}' +
    '.p49-tbl td.on{color:var(--text);font-weight:700;background:var(--accent-soft)}' +
    '.p49-tbl td.bad{color:var(--red);font-weight:700}' +
    '.p49-n rect{fill:var(--f,var(--v-idle));stroke:var(--l,var(--v-idle-line));stroke-width:1.3;transition:fill .3s,stroke .3s,opacity .3s}' +
    '.p49-n text{fill:var(--i,var(--v-idle-ink));font:700 12px var(--mono);text-anchor:middle;dominant-baseline:central}' +
    '.p49-n text.sub{font-weight:500}' +
    '.p49-n.s-dim{opacity:.4}.p49-n.click{cursor:pointer}.p49-n.ring rect{stroke:var(--text);stroke-width:2.4}' +
    '.p49-e{fill:none;stroke:var(--v-idle-line);stroke-width:1.4;transition:stroke .3s}' +
    '.p49-e.hot{stroke:var(--v-bad);stroke-width:2.2}.p49-e.ok{stroke:var(--v-done);stroke-width:2}' +
    '.p49-lab{font:600 12px var(--mono);fill:var(--text-soft);dominant-baseline:central}' +
    '.p49-lab.ink{fill:var(--text)}.p49-lab.end{text-anchor:end}.p49-lab.mid{text-anchor:middle}' +
    '.p49-hash rect{fill:var(--bg-inset);stroke:var(--border-strong);stroke-width:1;transition:fill .3s,stroke .3s}' +
    '.p49-hash text{font:600 12px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central}' +
    '.p49-hash.chg rect{fill:var(--v-path);stroke:var(--v-path)}.p49-hash.chg text{fill:var(--v-path-ink)}' +
    '.p49-row{cursor:pointer}.p49-row rect.bg{fill:transparent}.p49-row.sel rect.bg{fill:var(--accent-soft)}' +
    '.p49-dock{display:flex;flex-direction:column;gap:5px;margin-top:6px}' +
    '.p49-line{display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;padding:5px 6px;border:1px solid var(--border);border-radius:9px;background:var(--bg-card);transition:background .25s,border-color .25s}' +
    '.p49-line code{font:500 .8rem var(--mono);overflow-wrap:anywhere;background:none;padding:0}' +
    '.p49-line .mv{display:flex;gap:3px}.p49-line .mv button{min-width:30px;padding:2px 0}' +
    '.p49-line .pill{font:700 .72rem var(--mono);padding:2px 7px;border-radius:9px;white-space:nowrap;background:var(--v-idle);color:var(--v-idle-ink)}' +
    '.p49-line.hit{border-color:var(--v-done)}.p49-line.hit .pill{background:var(--v-done);color:var(--v-done-ink)}' +
    '.p49-line.miss{border-color:var(--v-compare)}.p49-line.miss .pill{background:var(--v-compare);color:var(--v-compare-ink)}' +
    '.p49-line.err{border-color:var(--v-bad);background:var(--red-soft)}.p49-line.err .pill{background:var(--v-bad);color:var(--v-bad-ink)}' +
    '.p49-line.first{box-shadow:inset 4px 0 0 var(--v-compare)}' +
    '.p49-meter{display:grid;grid-template-columns:auto 1fr auto;gap:6px 10px;align-items:center;font:500 .82rem var(--mono);margin:8px 2px 0}' +
    '.p49-meter span:first-child{color:var(--text-soft)}' +
    '@media (prefers-reduced-motion: reduce){.p49-n rect,.p49-e,.p49-hash rect,.p49-tree div,.p49-line{transition:none}}';
  document.head.appendChild(st);
})();

function p49narrow() { return (window.innerWidth || 1000) < 560; }
function p49textarea(k, value, label, on, rows, name, help) {
  var ta = k.h('textarea', { class: 'p49-ta', spellcheck: 'false', 'aria-label': label, rows: rows || 8 });
  ta.value = value;
  var t = null;
  ta.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { on(ta.value); }, 350); });
  ta.addEventListener('keydown', function (e) { e.stopPropagation(); });
  var f = k.h('label', { class: 'viz-field', style: { flex: '1 1 240px' } }, label, ta);
  k.explain(name || label, help, f);
  f.ta = ta;
  f.bad = function (yes) { ta.style.borderColor = yes ? 'var(--red)' : ''; };
  return f;
}
function p49lab(k, x, y, txt, cls) { return k.s('text', { class: 'p49-lab' + (cls ? ' ' + cls : ''), x: x, y: y, text: txt }); }
function p49cls(base, s) { return base + (s ? ' ' + String(s).split(/\s+/).map(function (x) { return 's-' + x; }).join(' ') : ''); }

/* ---- SHA-256 (synchronous, small): used for the hashes the widgets show ---- */
var p49sha256 = (function () {
  var K = [], H0 = [];
  (function () {
    function frac(x) { return ((x - Math.floor(x)) * 4294967296) >>> 0; }
    var n = 2, c = 0;
    while (c < 64) {
      var prime = true;
      for (var d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
      if (prime) { if (c < 8) H0[c] = frac(Math.pow(n, 1 / 2)); K[c] = frac(Math.pow(n, 1 / 3)); c++; }
      n++;
    }
  })();
  function utf8(s) { return unescape(encodeURIComponent(s)); }
  return function (str) {
    var s = utf8(str), l = s.length, words = [], i;
    for (i = 0; i < l; i++) words[i >> 2] |= (s.charCodeAt(i) & 255) << (24 - (i % 4) * 8);
    words[l >> 2] |= 0x80 << (24 - (l % 4) * 8);
    var nw = (((l + 8) >> 6) + 1) * 16;
    for (i = 0; i < nw; i++) words[i] = words[i] | 0;
    words[nw - 1] = l * 8;
    var h = H0.slice(), w = new Array(64);
    for (var b = 0; b < nw; b += 16) {
      var a = h.slice();
      for (i = 0; i < 64; i++) {
        if (i < 16) w[i] = words[b + i];
        else {
          var x = w[i - 15], y = w[i - 2];
          var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
          var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
        var e = a[4], S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & a[5]) ^ (~e & a[6]);
        var t1 = (a[7] + S1 + ch + K[i] + w[i]) | 0;
        var A = a[0], S0 = ((A >>> 2) | (A << 30)) ^ ((A >>> 13) | (A << 19)) ^ ((A >>> 22) | (A << 10));
        var maj = (A & a[1]) ^ (A & a[2]) ^ (a[1] & a[2]);
        var t2 = (S0 + maj) | 0;
        a = [(t1 + t2) | 0, A, a[1], a[2], (a[3] + t1) | 0, e, a[5], a[6]];
      }
      for (i = 0; i < 8; i++) h[i] = (h[i] + a[i]) | 0;
    }
    return h.map(function (v) { return ('00000000' + (v >>> 0).toString(16)).slice(-8); }).join('');
  };
})();

/* ------------------------------------------------------------------
   1. Version mediation: Maven nearest wins, Gradle highest wins
   ------------------------------------------------------------------ */
function p49vcmp(a, b) {
  var x = String(a).split('.'), y = String(b).split('.');
  for (var i = 0; i < Math.max(x.length, y.length); i++) {
    var p = +(x[i] || 0), q = +(y[i] || 0);
    if (p !== q) return p < q ? -1 : 1;
  }
  return 0;
}
function p49parseEdges(text) {
  var lines = String(text).split('\n').map(function (l) { return l.trim(); }).filter(Boolean), edges = [], root = null;
  if (!lines.length || lines.length > 12) return null;
  for (var i = 0; i < lines.length; i++) {
    var m = /^([a-z][\w-]{0,13})\s*>\s*([a-z][\w-]{0,13})\s+(\d{1,3}(?:\.\d{1,3}){0,2})$/i.exec(lines[i]);
    if (!m) return null;
    if (root == null) root = m[1];
    edges.push({ from: m[1], to: m[2], v: m[3] });
  }
  return { root: root, edges: edges };
}
/* Breadth-first walk, exactly the order Maven mediates in: depth first, then declaration order.
   Each artifact is expanded once, at its first (nearest) occurrence. */
function p49walk(G) {
  var root = { name: G.root, v: '', depth: 0, kids: [], path: [G.root] }, q = [root], order = [], seen = {};
  seen[G.root] = root;
  while (q.length) {
    var n = q.shift();
    order.push(n);
    if (n !== root) { if (seen[n.name]) { n.dup = seen[n.name]; continue; } seen[n.name] = n; }
    G.edges.forEach(function (e) {
      if (e.from !== n.name) return;
      var c = { name: e.to, v: e.v, depth: n.depth + 1, kids: [], parent: n, path: n.path.concat(e.to) };
      n.kids.push(c); q.push(c);
    });
  }
  return { root: root, order: order };
}
function p49mediate(G, mode, managed) {
  var W = p49walk(G), frames = [], pick = {}, reqs = {}, firstAt = {};
  function via(n) { return n.path.join(' \u2192 '); }
  W.order.forEach(function (n, i) {
    if (i === 0) { frames.push({ at: n, note: 'Start at <b>' + n.name + '</b>, your project. The walk goes level by level: first everything at depth 1 in the order you declared it, then depth 2, and so on.' }); return; }
    if (n.name === G.root) { frames.push({ at: n, note: n.parent.name + ' depends on ' + n.name + ', your own project: a cycle. Real tools stop with an error here; this demo skips it.' }); return; }
    (reqs[n.name] = reqs[n.name] || []).push(n);
    var note;
    if (mode === 'gradle') {
      var old = pick[n.name];
      if (!old || p49vcmp(n.v, old) > 0) pick[n.name] = n.v;
      var all = reqs[n.name].map(function (r) { return r.v; });
      note = 'Depth ' + n.depth + ': <b>' + n.name + ' ' + n.v + '</b> via ' + via(n) + '. ' + (all.length === 1 ? 'First request for ' + n.name + '.' : 'Requests for ' + n.name + ' so far: ' + all.join(', ') + '. Gradle keeps the <b>highest</b>: ' + pick[n.name] + '.') + (n.dup ? ' Its dependencies were already added once.' : '');
    } else {
      var m = mode === 'managed' && managed[n.name];
      if (!(n.name in pick)) {
        pick[n.name] = m || n.v; firstAt[n.name] = n;
        note = 'Depth ' + n.depth + ': <b>' + n.name + ' ' + n.v + '</b> via ' + via(n) + '. This is the first ' + n.name + ' the walk meets, so it is the nearest: ' + (m ? 'but <code>dependencyManagement</code> pins ' + n.name + ' to <b>' + m + '</b>, which wins over the tree.' : 'version <b>' + n.v + '</b> wins.');
      } else {
        var f = firstAt[n.name];
        note = 'Depth ' + n.depth + ': <b>' + n.name + ' ' + n.v + '</b> via ' + via(n) + '. ' + n.name + ' is already fixed at ' + pick[n.name] + (m ? ' by dependencyManagement' : ' from depth ' + f.depth + (f.depth === n.depth ? ' (same depth, but declared earlier)' : ' (nearer)')) + ', so this one is <b>omitted for conflict</b>' + (n.v === pick[n.name] ? ' (same version, no harm)' : '') + '.';
      }
    }
    frames.push({ at: n, note: note });
  });
  // runtime check: every edge whose library ends up with an older version than it was built against
  var warn = [];
  W.order.forEach(function (n, i) {
    if (!i || n.name === G.root) return;
    var got = pick[n.name], parent = n.parent.name;
    if (p49vcmp(got, n.v) < 0) warn.push({ bad: true, n: n, text: parent + ' asks for ' + n.name + ' ' + n.v + ' (it was most likely compiled against it) but runs with ' + got + '. If it calls a method added after ' + got + ', the JVM throws NoSuchMethodError.' });
    else if (String(got).split('.')[0] !== String(n.v).split('.')[0]) warn.push({ bad: false, n: n, text: parent + ' asked for ' + n.name + ' ' + n.v + ' and runs with ' + got + ', a new major version: removed classes or methods break it (NoClassDefFoundError, NoSuchMethodError).' });
  });
  var names = Object.keys(pick);
  var conflicted = names.filter(function (nm) { return reqs[nm].some(function (r) { return r.v !== reqs[nm][0].v; }); });
  frames.push({ fin: true, note: (mode === 'gradle' ? 'Gradle looked at every request and took the highest of each. ' : mode === 'managed' ? 'Managed versions replaced whatever the tree said. ' : 'Maven kept the nearest of each and never compared the version numbers. ') + (conflicted.length ? 'Conflicts: ' + conflicted.map(function (nm) { return nm + ' ' + reqs[nm].map(function (r) { return r.v; }).join(' vs ') + ' \u2192 ' + pick[nm]; }).join('; ') + '. ' : 'No artifact was requested in two versions. ') + (warn.length ? '<b>' + warn.length + ' runtime risk' + (warn.length > 1 ? 's' : '') + '</b> below.' : 'Nothing runs with an older version than it was built against.') });
  return { W: W, frames: frames, pick: pick, warn: warn, reqs: reqs };
}

DSA.viz('p49-mediate', function (body, k) {
  var text = 'app > sdk 1.4\napp > client 3.0\nsdk > jackson 2.12\nsdk > yaml 1.33\nclient > core 3.0\ncore > jackson 2.17\ncore > yaml 2.2';
  var mode = 'maven', managed = { jackson: '2.17' }, res = null, G = null;   // the managed pin is fixed
  var tree = k.h('div', { class: 'p49-tree', role: 'img', 'aria-label': 'dependency tree' });
  var out = k.h('div', { class: 'p49-out' });
  var ta = p49textarea(k, text, 'Dependencies: "parent > child version", one per line', function (v) {
    var g = p49parseEdges(v); ta.bad(!g); if (g) { G = g; refresh(); }
  }, 7, 'Dependencies', 'Your own tree: each line says that one library asks for a version of another. Where two paths ask for different versions of the same library, the rule below picks one. Under Maven a tie in depth goes to the one declared first: change <code>core > jackson 2.17</code> to <code>client > jackson 2.17</code>, then swap the first two lines, and the winner flips from 2.12 to 2.17.');
  var seg = k.seg([['maven', 'Maven: nearest wins'], ['gradle', 'Gradle: highest wins'], ['managed', 'Maven + dependencyManagement']], mode, function (v) { mode = v; refresh(); },
    { name: 'Resolution rule', help: '<b>Maven</b> keeps the version closest to your project, even an older one, so a deeper library can run against a version older than it was built for (red). <b>Gradle</b> keeps the highest version, which can be a new major version a library never tested. <b>dependencyManagement</b> pins jackson to 2.17 for the whole tree, whatever the depth.' });
  body.appendChild(k.tools(ta));
  body.appendChild(k.tools(seg));
  body.appendChild(tree);
  body.appendChild(out);
  body.appendChild(k.legend([['active', 'being looked at'], ['done', 'version that wins'], ['dim', 'omitted / overridden'], ['bad', 'runs with an older version than it was built for']]));

  function draw(f, i) {
    var curOrder = res.W.order.indexOf(f.at), fin = !!f.fin, pick = {};
    // versions decided so far (for the annotation on each line)
    res.W.order.forEach(function (n, j) {
      if (!j || (!fin && j > curOrder) || n.name === res.W.root.name) return;
      if (mode === 'gradle') { if (!pick[n.name] || p49vcmp(n.v, pick[n.name]) > 0) pick[n.name] = n.v; }
      else if (!(n.name in pick)) pick[n.name] = (mode === 'managed' && managed[n.name]) || n.v;
    });
    var badSet = fin ? res.warn.filter(function (w) { return w.bad; }).map(function (w) { return w.n; }) : [];
    tree.textContent = '';
    (function walk(n, prefix, last, isRoot) {
      var j = res.W.order.indexOf(n), seen = fin || j <= curOrder;
      var line = k.h('div');
      var head = isRoot ? '' : prefix + (last ? '\\- ' : '+- ');
      var st, note = '';
      if (isRoot) st = n === f.at ? 'active' : 'done';
      else if (!seen) st = 'idle';
      else if (n.name === res.W.root.name) { st = 'dim'; note = ' (cycle, skipped)'; }
      else {
        var p = pick[n.name], firstWin = mode !== 'gradle' && !n.dup && (res.W.order.indexOf(n) === firstIndex(n.name));
        if (mode === 'gradle') {
          if (p !== n.v) note = ' \u2192 ' + p;
          st = p === n.v ? 'done' : 'dim';
        } else if (firstWin) {
          if (p !== n.v) { note = ' (managed from ' + n.v + ' \u2192 ' + p + ')'; st = 'done'; }
          else st = 'done';
        } else { note = ' (omitted for conflict with ' + p + ')'; st = 'dim'; if (p === n.v) { note = ' (omitted for duplicate)'; } }
        if (n.dup && mode === 'gradle') note += ' (*)';
        if (badSet.indexOf(n) >= 0) st = 'bad';
        if (n === f.at) st = 'active';
      }
      line.className = 's-' + st;
      line.appendChild(document.createTextNode(head));
      line.appendChild(k.h('b', { text: n.name + (n.v ? ':' + n.v : '') }));
      if (note) line.appendChild(k.h('i', { text: note }));
      tree.appendChild(line);
      n.kids.forEach(function (c, ci) { walk(c, isRoot ? '' : prefix + (last ? '   ' : '|  '), ci === n.kids.length - 1, false); });
    })(res.W.root, '', true, true);
    if (fin) {
      var html = '<b>Classpath:</b> ' + Object.keys(res.pick).map(function (nm) { return nm + ' ' + res.pick[nm]; }).join(', ');
      if (res.warn.length) html += '<ol>' + res.warn.map(function (w) { return '<li class="' + (w.bad ? 'bad' : 'warn') + '">' + k.esc(w.text) + '</li>'; }).join('') + '</ol>';
      else html += '<br><span class="ok">No library runs with an older version than it was compiled against.</span>';
      out.innerHTML = html;
    } else out.innerHTML = '<b>Decided so far:</b> ' + (Object.keys(pick).map(function (nm) { return nm + ' ' + pick[nm]; }).join(', ') || 'nothing yet');
  }
  function firstIndex(name) { for (var i = 1; i < res.W.order.length; i++) if (res.W.order[i].name === name) return i; return -1; }
  var player = k.player({ frames: [], draw: draw, interval: 1500 });
  function refresh() { res = p49mediate(G, mode, managed); player.set(res.frames); }
  G = p49parseEdges(text);
  refresh();
});

/* ------------------------------------------------------------------
   Solver core (pure functions, tested against brute force)
   ------------------------------------------------------------------ */
function p49parseProblem(text) {
  // lines:  "root: a*, b>=2"   "a2: c>=2, d1-2"   "c1"   (versions are integers 1..9)
  var lines = String(text).split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
  if (!lines.length || lines.length > 18) return null;
  var vers = {}, deps = {}, rootDeps = null, order = [];
  function range(tok) {
    var m = /^([a-z][a-z0-9_]*)\s*(\*|=?\s*\d|>=\s*\d|<=\s*\d|>\s*\d|<\s*\d|\d\s*-\s*\d)?$/i.exec(tok.trim());
    if (!m) return null;
    var name = m[1].toLowerCase(), r = (m[2] || '*').replace(/\s+/g, ''), lo = 1, hi = 9;
    if (r === '*') { /* any */ }
    else if (/^=?\d$/.test(r)) lo = hi = +r.replace('=', '');
    else if (/^>=/.test(r)) lo = +r.slice(2);
    else if (/^<=/.test(r)) hi = +r.slice(2);
    else if (/^>/.test(r)) lo = +r.slice(1) + 1;
    else if (/^</.test(r)) hi = +r.slice(1) - 1;
    else { var p = r.split('-'); lo = +p[0]; hi = +p[1]; }
    var txt = r === '*' ? 'any' : /^=?\d$/.test(r) ? r.replace('=', '') : /-/.test(r) ? r.replace('-', ' to ') : r.replace('>=', '\u2265 ').replace('<=', '\u2264 ').replace(/^>(\d)/, '> $1').replace(/^<(\d)/, '< $1');
    return { pkg: name, lo: lo, hi: hi, text: txt };
  }
  for (var i = 0; i < lines.length; i++) {
    var m = /^([a-z][a-z0-9_]*?)\s*(\d)?\s*(?::\s*(.*))?$/i.exec(lines[i]);
    if (!m) return null;
    var name = m[1].toLowerCase(), v = m[2] ? +m[2] : null, list = [];
    if (m[3] && m[3].trim()) {
      var toks = m[3].split(',');
      for (var t = 0; t < toks.length; t++) { if (!toks[t].trim()) continue; var r = range(toks[t]); if (!r) return null; list.push(r); }
    }
    if (name === 'root') { if (v != null || rootDeps) return null; rootDeps = list; continue; }
    if (v == null) return null;
    if (!vers[name]) { vers[name] = []; order.push(name); }
    if (vers[name].indexOf(v) >= 0) return null;
    vers[name].push(v);
    deps[name + '@' + v] = list;
  }
  if (!rootDeps) return null;
  order.forEach(function (n) { vers[n].sort(function (a, b) { return b - a; }); });
  deps['root@0'] = rootDeps;
  // every referenced package must be declared (an undeclared one has no versions at all)
  Object.keys(deps).forEach(function (k) { deps[k].forEach(function (d) { if (!vers[d.pkg]) { vers[d.pkg] = []; order.push(d.pkg); } }); });
  if (order.length > 8) return null;
  return { vers: vers, deps: deps, order: order };
}

function p49solve(P, maxSteps) {
  maxSteps = maxSteps || 400;
  var assign = { root: 0 }, trail = [], learned = [], frames = [], steps = 0;
  function lit(p, v) { return p + ' ' + v; }
  function chosen() { return Object.keys(assign).map(function (p) { return [p, assign[p]]; }); }
  function depsOf(p, v) { return P.deps[p + '@' + v] || []; }
  function requirers(q) {
    var out = [];
    chosen().forEach(function (c) { depsOf(c[0], c[1]).forEach(function (d) { if (d.pkg === q) out.push({ p: c[0], v: c[1], d: d }); }); });
    return out;
  }
  function inR(d, v) { return v >= d.lo && v <= d.hi; }
  function fmtRange(d) { return d.text === 'any' ? 'any ' + d.pkg : d.pkg + ' ' + d.text; }
  // why version v of q is not allowed now: null when it is allowed
  function exclusion(q, v) {
    var reqs = requirers(q);
    for (var i = 0; i < reqs.length; i++) if (!inR(reqs[i].d, v)) {
      var r = reqs[i];
      return { lits: r.p === 'root' ? [] : [lit(r.p, r.v)], text: (r.p === 'root' ? 'root' : r.p + ' ' + r.v) + ' needs ' + fmtRange(r.d) };
    }
    var ds = depsOf(q, v);
    for (i = 0; i < ds.length; i++) {
      var d = ds[i], avail = P.vers[d.pkg].filter(function (w) { return inR(d, w); });
      if (!avail.length) return { lits: [], text: q + ' ' + v + ' needs ' + fmtRange(d) + ', and no such version exists' };
      if (d.pkg in assign && !inR(d, assign[d.pkg])) return { lits: d.pkg === 'root' ? [] : [lit(d.pkg, assign[d.pkg])], text: q + ' ' + v + ' needs ' + fmtRange(d) + ' but ' + d.pkg + ' ' + assign[d.pkg] + ' is chosen' };
    }
    for (i = 0; i < learned.length; i++) {
      var g = learned[i];
      if (g.lits.indexOf(lit(q, v)) < 0) continue;
      var rest = g.lits.filter(function (l) { return l !== lit(q, v); });
      if (rest.every(function (l) { var s = l.split(' '); return assign[s[0]] === +s[1]; }))
        return { lits: rest, text: 'ruled out by learned fact ' + (i + 1), learnedIdx: i };
    }
    return null;
  }
  function snap(kind, note, extra) {
    var dom = {};
    P.order.forEach(function (q) {
      var req = q in assign || requirers(q).length > 0;
      dom[q] = P.vers[q].map(function (v) {
        if (assign[q] === v) return [v, 'chosen'];
        if (!req) return [v, 'idle'];
        var e = exclusion(q, v);
        return [v, e ? 'out' : 'open', e ? e.text : ''];
      });
    });
    var f = { kind: kind, note: note, trail: trail.map(function (t) { return t.p + ' ' + t.v; }), learned: learned.map(function (g) { return g.text; }), dom: dom };
    if (extra) Object.keys(extra).forEach(function (k) { f[k] = extra[k]; });
    frames.push(f);
  }
  snap('start', 'Start from <b>root</b>. It needs ' + (P.deps['root@0'].map(fmtRange).join(', ') || 'nothing') + '. Each step either picks a version, or finds a conflict and learns from it.');
  while (steps++ < maxSteps) {
    // packages that some chosen version depends on, still undecided
    var open = [];
    P.order.forEach(function (q) { if (!(q in assign) && requirers(q).length) open.push(q); });
    if (!open.length) {
      var sol = trail.map(function (t) { return t.p + ' ' + t.v; }).sort();
      snap('solved', 'Every needed package has a version and every dependency range holds: <b>' + (sol.join(', ') || 'nothing needed') + '</b>.', { solution: sol });
      return { frames: frames, solution: assignCopy(), learned: learned };
    }
    // the package with the fewest allowed versions goes first (PubGrub does the same)
    var best = null;
    open.forEach(function (q) {
      var ok = [], why = [];
      P.vers[q].forEach(function (v) { var e = exclusion(q, v); if (e) why.push([v, e]); else ok.push(v); });
      if (!best || ok.length < best.ok.length) best = { q: q, ok: ok, why: why };
    });
    if (best.ok.length) {
      var v = best.ok[0];
      assign[best.q] = v; trail.push({ p: best.q, v: v });
      snap('decide', 'Pick <b>' + best.q + ' ' + v + '</b>: ' + (best.ok.length === 1 ? 'the only version still allowed' : 'the highest of ' + best.ok.length + ' allowed versions') + (open.length > 1 ? ', and ' + best.q + ' has the fewest choices of the ' + open.length + ' open packages' : '') + '.' + (best.why.length ? ' Ruled out: ' + best.why.map(function (w) { return best.q + ' ' + w[0] + ' (' + w[1].text + ')'; }).join('; ') + '.' : '') , { hot: best.q });
      continue;
    }
    // conflict: no version of best.q is allowed. Combine the reasons into one new fact.
    var q = best.q, set = {}, parts = [];
    best.why.forEach(function (w) { w[1].lits.forEach(function (l) { set[l] = 1; }); parts.push(q + ' ' + w[0] + ': ' + w[1].text); });
    if (!P.vers[q].length) parts.push('no version of ' + q + ' exists');
    var reqs = requirers(q), viaRoot = reqs.some(function (r) { return r.p === 'root'; });
    if (!viaRoot) set[lit(reqs[0].p, reqs[0].v)] = 1;
    var lits = Object.keys(set).sort(function (a, b) { return pos(a) - pos(b); });
    var why = (viaRoot ? 'root' : reqs[0].p + ' ' + reqs[0].v) + ' needs ' + q + ', and every version of ' + q + ' is ruled out (' + parts.join('; ') + ')';
    if (!lits.length) {
      learned.push({ lits: [], text: 'no solution, because ' + why });
      snap('fail', 'Conflict on <b>' + q + '</b> that depends on no choice at all: ' + why + '. <b>Version solving failed.</b> The learned facts above are the explanation, one step each.', { hot: q, bad: true });
      return { frames: frames, solution: null, learned: learned };
    }
    var text = (lits.length === 1 ? 'never ' + lits[0] : 'never together: ' + lits.join(' and ')) + ', because ' + why;
    learned.push({ lits: lits, text: text });
    var deepest = lits[lits.length - 1], at = pos(deepest), undone = trail.slice(at).map(function (t) { return t.p + ' ' + t.v; });
    snap('conflict', 'Conflict: no version of <b>' + q + '</b> is allowed. ' + parts.join('; ') + '. Learn: ' + (lits.length === 1 ? '<b>' + lits[0] + '</b> can never be chosen.' : '<b>' + lits.join(' and ') + '</b> can never be chosen together.'), { hot: q, bad: true });
    for (var i = trail.length - 1; i >= at; i--) delete assign[trail[i].p];
    trail = trail.slice(0, at);
    snap('jump', 'Jump back to before <b>' + deepest + '</b> (the latest choice in the learned fact) and undo ' + undone.join(', ') + '. ' + (undone.length > 1 ? 'Choices in between are dropped too: they did not cause the conflict, so a plain backtracker would have retried them for nothing.' : 'The learned fact now rules ' + deepest + ' out.'), { hot: deepest.split(' ')[0] });
  }
  snap('fail', 'Stopped after ' + maxSteps + ' steps.', { bad: true });
  return { frames: frames, solution: null, learned: learned, gaveUp: true };
  function pos(l) { var s = l.split(' '); for (var i = 0; i < trail.length; i++) if (trail[i].p === s[0]) return i; return -1; }
  function assignCopy() { var o = {}; trail.forEach(function (t) { o[t.p] = t.v; }); return o; }
}


/* ------------------------------------------------------------------
   2. Version solving with conflict learning (PubGrub-like)
   ------------------------------------------------------------------ */
var P49_PRESETS = {
  jump: 'root: app*\napp2: json>=2, http*, log*\napp1: json=1\nlog1\nhttp2: json=1\nhttp1: json=1\njson2\njson1',
  fail: 'root: app*, cli*\napp2: json>=2\napp1: json>=2, log*\nlog1\ncli2: json=1\ncli1: json=1\njson2\njson1',
  sat: 'root: c*, d*, e*\nc1: x=2\nc2: y=2\nd1: x=1\nd2: z=2\ne1: y=1\ne2: z=1\nx1\nx2\ny1\ny2\nz1\nz2'
};
DSA.viz('p49-solver', function (body, k) {
  var text = P49_PRESETS.jump, P = null, res = null, grid = null;
  var holder = k.h('div');
  var facts = k.h('div', { class: 'p49-out' });
  var vars = k.vars();
  var ta = p49textarea(k, text, 'Packages: "name version: dependency ranges"', function (v) {
    var p = p49parseProblem(v); ta.bad(!p); if (p) { P = p; refresh(); }
  }, 9, 'Packages', 'Each line is one version of a package and the ranges it needs. The solver picks a version per package, newest first; when a choice leaves some package with no allowed version, it learns a fact that rules that combination out for good.');
  var seg = k.seg([['jump', 'Needs a jump back'], ['fail', 'No solution'], ['sat', '3-SAT in disguise']], 'jump', function (v) {
    ta.ta.value = P49_PRESETS[v]; P = p49parseProblem(P49_PRESETS[v]); ta.bad(false); refresh();
  }, { name: 'Example', help: 'Loads a problem into the box. <b>Needs a jump back</b>: the learned fact blames an earlier choice, so the solver jumps back past an unrelated one. <b>No solution</b>: the learned facts add up to the error message. <b>3-SAT in disguise</b>: version picking can encode any logic puzzle, which is why it is NP-complete in general.' });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(ta));
  body.appendChild(k.h('p', { class: 'p49-out', html: 'Ranges: <b>json*</b> any, <b>json=1</b> or <b>json1</b> exactly, <b>json&gt;=2</b>, <b>json&lt;3</b>, <b>json1-2</b>. Versions are whole numbers 1 to 9; at most 8 packages.' }));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  body.appendChild(facts);
  body.appendChild(k.legend([['done', 'chosen'], ['frontier', 'still allowed'], ['dim', 'ruled out by a current choice or a learned fact'], ['bad', 'conflict: nothing left']]));

  function cols() {
    var all = {};
    P.order.forEach(function (q) { P.vers[q].forEach(function (v) { all[v] = 1; }); });
    return Object.keys(all).map(Number).sort(function (a, b) { return b - a; }).slice(0, 8);
  }
  var C = [];
  function mk() {
    C = cols();
    grid = k.grid({ rows: P.order.length, cols: Math.max(1, C.length), rowHead: P.order, colHead: C.length ? C.map(function (v) { return 'v' + v; }) : ['\u2013'], corner: 'pkg' });
    holder.textContent = ''; holder.appendChild(grid.el);
  }
  function draw(f) {
    var hotRow = P.order.indexOf(f.hot);
    grid.set({
      v: function (r, c) {
        var q = P.order[r], cell = (f.dom[q] || []).filter(function (x) { return x[0] === C[c]; })[0];
        if (!cell) return null;
        return cell[1] === 'chosen' ? '\u2713' : cell[1] === 'out' ? '\u00d7' : cell[1] === 'open' ? '\u00b7' : ' ';
      },
      cls: function (r, c) {
        var q = P.order[r], cell = (f.dom[q] || []).filter(function (x) { return x[0] === C[c]; })[0];
        if (!cell) return 'empty';
        if (f.bad && r === hotRow) return 'bad';
        if (cell[1] === 'chosen') return r === hotRow && f.kind === 'decide' ? 'active' : 'done';
        if (cell[1] === 'out') return 'dim';
        if (cell[1] === 'open') return 'frontier';
        return null;
      }
    });
    vars.set({ choices: f.trail.length ? f.trail.join(' \u2192 ') : '\u2013', learned: f.learned.length });
    facts.innerHTML = f.learned.length ? '<b>Learned facts</b> (each one is true in every solution):<ol>' + f.learned.map(function (t) { return '<li>' + k.esc(t) + '</li>'; }).join('') + '</ol>' : '<b>Learned facts:</b> none yet.';
  }
  var player = k.player({ frames: [], draw: draw, interval: 1700 });
  function refresh() { res = p49solve(P, 300); mk(); player.set(res.frames); }
  P = p49parseProblem(text);
  refresh();
});

/* ------------------------------------------------------------------
   3. Incremental build: timestamps (make) vs content hashes (Gradle, Bazel)
   ------------------------------------------------------------------ */
var P49_SRC = [
  { id: 'user', label: 'User.java', code: 'record User(long id, String name) {}' },
  { id: 'svc', label: 'Svc.java', code: 'class UserService { User find(long id) {...} }' },
  { id: 'web', label: 'Web.java', code: 'class UserController { ... }' },
  { id: 'yml', label: 'app.yml', code: 'server.port: 8080' }
];
var P49_TGT = [
  { id: 'cc', label: 'compile core', in: ['user', 'svc'], cost: 20, kind: 'compile' },
  { id: 'tc', label: 'test core', in: ['cc'], cost: 45, kind: 'test' },
  { id: 'jc', label: 'jar core', in: ['cc'], cost: 3, kind: 'jar' },
  { id: 'cw', label: 'compile web', in: ['web', 'jc'], cost: 15, kind: 'compile' },
  { id: 'tw', label: 'test web', in: ['cw'], cost: 40, kind: 'test' },
  { id: 'bj', label: 'bootJar', in: ['cw', 'yml'], cost: 6, kind: 'jar' },
  { id: 'im', label: 'image', in: ['bj'], cost: 25, kind: 'image' }
];
function p49h4(s) { return p49sha256(s).slice(0, 4); }
/* One build under one rule. state: { files, clock, make: {out}, hash: {cache, out} } */
function p49build(state, rule, title) {
  var frames = [], ran = 0, sec = 0, status = {};
  function content(id) {
    var f = state.files[id];
    if (f) return f.code + '//' + f.comment;          // what the file holds, comments included
    return state.lastOut[rule][id];                  // a target's output
  }
  function mtime(id) { return state.files[id] ? state.files[id].mtime : (state.make[id] ? state.make[id].mtime : -1); }
  P49_TGT.forEach(function (t) { status[t.id] = 'wait'; });
  frames.push({ status: k_copy(status), note: title });
  P49_TGT.forEach(function (t) {
    var note, run;
    // what the task produces: compilers ignore comments, so a comment edit gives the same classes
    function produce() {
      return p49h4(t.kind + ':' + t.in.map(function (i) {
        var f = state.files[i];
        return f ? f.code : state.lastOut[rule][i];
      }).join('|'));
    }
    if (rule === 'make') {
      var o = state.make[t.id], newer = t.in.filter(function (i) { return !o || mtime(i) > o.mtime; });
      run = !o || newer.length > 0;
      if (!o) note = '<b>' + t.label + '</b>: no output on disk yet, so it runs (' + t.cost + ' s).';
      else if (run) note = '<b>' + t.label + '</b>: ' + newer.map(function (i) { return nameOf(i) + ' (time ' + mtime(i) + ')'; }).join(', ') + (newer.length > 1 ? ' are' : ' is') + ' newer than its output (time ' + o.mtime + '), so it runs again (' + t.cost + ' s). make only compares times; it never looks inside.';
      else note = '<b>' + t.label + '</b>: every input is older than the output (time ' + o.mtime + '). Up to date, skipped.';
      if (run) {
        var out = produce();
        state.make[t.id] = { mtime: ++state.clock };
        state.lastOut.make[t.id] = out;
      }
    } else {
      var key = p49h4(t.id + '(' + t.in.map(function (i) { return p49h4(content(i)); }).join(',') + ')');
      var hit = state.hash.cache[key];
      run = !hit;
      var prev = state.lastOut.hash[t.id];
      if (hit) {
        note = '<b>' + t.label + '</b>: key ' + key + ' = hash of its inputs (' + t.in.map(function (i) { return nameOf(i) + ' ' + p49h4(content(i)); }).join(', ') + '). ' + (state.hash.lastKey[t.id] === key ? 'Same key as last time: up to date, skipped.' : 'Found in the cache: the output is reused, nothing runs.');
        state.lastOut.hash[t.id] = hit;
      } else {
        var out2 = produce();
        state.hash.cache[key] = out2;
        state.lastOut.hash[t.id] = out2;
        note = '<b>' + t.label + '</b>: key ' + key + ' is new (inputs ' + t.in.map(function (i) { return nameOf(i) + ' ' + p49h4(content(i)); }).join(', ') + '), so it runs (' + t.cost + ' s). Output hash ' + out2 + (prev ? (prev === out2 ? ': <b>the same as before</b>, so tasks that read it will find their keys unchanged.' : ', different from before (' + prev + ').') : '.');
      }
      state.hash.lastKey[t.id] = key;
    }
    if (run) { ran++; sec += t.cost; }
    status[t.id] = run ? 'ran' : 'skip';
    frames.push({ status: k_copy(status), cur: t.id, note: note });
  });
  frames.push({ status: k_copy(status), note: 'Done: <b>' + ran + ' of ' + P49_TGT.length + '</b> tasks ran, about ' + sec + ' s of work' + (rule === 'make' ? '. Every task that ran wrote a new file, with a new time, so everything after it ran too.' : '. A task runs only when the bytes it reads changed.') });
  return { frames: frames, ran: ran, sec: sec };
  function nameOf(i) { var s = P49_SRC.filter(function (x) { return x.id === i; })[0]; if (s) return s.label; return P49_TGT.filter(function (x) { return x.id === i; })[0].label; }
  function k_copy(o) { var c = {}; Object.keys(o).forEach(function (x) { c[x] = o[x]; }); return c; }
}

DSA.viz('p49-incr', function (body, k) {
  var NARROW = p49narrow(), W = NARROW ? 340 : 440, H = 330;
  var rule = 'hash', file = 'user', last = { make: null, hash: null };
  var state = {
    files: {}, clock: 0, make: {}, hash: { cache: {}, lastKey: {} }, lastOut: { make: {}, hash: {} }
  };
  P49_SRC.forEach(function (s) { state.files[s.id] = { code: s.code, comment: 'v1', mtime: 0 }; });
  // layout: three columns, inputs above the tasks that read them
  var CW = (W - 28) / 3, pos = {};
  function at(id, c, r, h) { pos[id] = { x: 4 + c * (CW + 10), y: 8 + r * 54, w: CW, h: h }; }
  at('user', 0, 0, 28); at('svc', 1, 0, 28); at('web', 2, 0, 28); at('yml', 1, 3, 28);
  at('cc', 0, 1, 36); at('tc', 0, 2, 36); at('jc', 1, 2, 36); at('cw', 2, 3, 36);
  at('tw', 1, 4, 36); at('bj', 2, 4, 36); at('im', 2, 5, 36);
  H = 8 + 5 * 54 + 36 + 6;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'build graph from source files to the container image' });
  var gE = k.s('g'), gN = k.s('g');
  svg.appendChild(gE); svg.appendChild(gN);
  var edges = [];
  P49_TGT.forEach(function (t) {
    t.in.forEach(function (i) {
      var a = pos[i], b = pos[t.id];
      var x1 = a.x + a.w / 2, y1 = a.y + a.h, x2 = b.x + b.w / 2, y2 = b.y;
      var my = (y1 + y2) / 2;
      var p = k.s('path', { class: 'p49-e', d: 'M' + x1 + ',' + y1 + ' C' + x1 + ',' + my + ' ' + x2 + ',' + my + ' ' + x2 + ',' + y2 });
      gE.appendChild(p); edges.push({ from: i, to: t.id, el: p });
    });
  });
  var nodes = {};
  P49_SRC.forEach(function (s) {
    var p = pos[s.id];
    var g = k.s('g', { class: 'p49-n click' }, k.s('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 7 }), k.s('text', { x: p.x + p.w / 2, y: p.y + p.h / 2, text: s.label }));
    g.addEventListener('click', function () { file = s.id; paint(); });
    gN.appendChild(g); nodes[s.id] = g;
  });
  P49_TGT.forEach(function (t) {
    var p = pos[t.id], sub = k.s('text', { class: 'sub', x: p.x + p.w / 2, y: p.y + 26, text: '' });
    var g = k.s('g', { class: 'p49-n' }, k.s('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 8 }), k.s('text', { x: p.x + p.w / 2, y: p.y + 11, text: t.label }), sub);
    g.sub = sub; gN.appendChild(g); nodes[t.id] = g;
  });
  var vars = k.vars();
  var cmp = k.h('div', { class: 'p49-out' });
  var ruleSeg = k.seg([['make', 'make: timestamps'], ['hash', 'Content hashes + cache']], rule, function (v) { rule = v; show(); },
    { name: 'Rebuild rule', help: 'Replays the same edit under each rule. <b>make</b> reruns a task when an input file is newer than its output, so a new time alone triggers work. <b>Content hashes</b> key each task by the bytes it reads and stop as soon as an output comes out identical; a key seen before is fetched from the cache.' });
  function act(kind) {
    var f = state.files[file], label = P49_SRC.filter(function (s) { return s.id === file; })[0].label, title;
    if (kind === 'code') { f.code += ' +x'; f.mtime = ++state.clock; title = 'You changed the code in <b>' + label + '</b>.'; }
    else if (kind === 'comment') { f.comment = f.comment === 'v1' ? 'v2' : 'v1'; f.mtime = ++state.clock; title = 'You edited only a comment in <b>' + label + '</b>. The compiler will produce the same classes.'; }
    else if (kind === 'touch') { f.mtime = ++state.clock; title = 'You saved <b>' + label + '</b> without changing it: only its modification time moved.'; }
    else if (kind === 'ci') {
      Object.keys(state.files).forEach(function (id) { state.files[id].mtime = ++state.clock; });
      state.make = {}; state.lastOut.make = {}; state.hash.lastKey = {};
      title = 'A fresh CI checkout: no outputs on disk and every file has a new time. The hash rule still has the shared (remote) cache.';
    }
    run(title);
  }
  function run(title) {
    last.make = p49build(state, 'make', title + ' Rule: make compares modification times.');
    last.hash = p49build(state, 'hash', title + ' Rule: each task\u2019s key is a hash of the bytes it reads.');
    cmp.innerHTML = 'Same edit, both rules: make ran <b>' + last.make.ran + '</b> tasks (' + last.make.sec + ' s); content hashes ran <b>' + last.hash.ran + '</b> (' + last.hash.sec + ' s).';
    show();
  }
  function show() { player.set(last[rule].frames); }
  function paint(f) {
    f = f || cur;
    if (!f) return;
    cur = f;
    P49_SRC.forEach(function (s) { nodes[s.id].setAttribute('class', p49cls('p49-n click', s.id === file ? 'compare' : null) + (s.id === file ? ' ring' : '')); });
    P49_TGT.forEach(function (t) {
      var st = f.status[t.id], s = st === 'ran' ? 'bad' : st === 'skip' ? 'done' : null;
      if (f.cur === t.id) s = st === 'ran' ? 'active' : 'done';
      nodes[t.id].setAttribute('class', p49cls('p49-n', s) + (f.cur === t.id ? ' ring' : ''));
      nodes[t.id].sub.textContent = st === 'ran' ? 'ran ' + t.cost + ' s' : st === 'skip' ? (rule === 'make' ? 'up to date' : 'cached') : '\u2026';
    });
    edges.forEach(function (e) { e.el.setAttribute('class', 'p49-e' + (f.cur === e.to ? (f.status[e.to] === 'ran' ? ' hot' : ' ok') : '')); });
    var ran = 0; P49_TGT.forEach(function (t) { if (f.status[t.id] === 'ran') ran++; });
    vars.set({ rule: rule === 'make' ? 'timestamps' : 'hashes', 'tasks run': ran, clock: state.clock });
  }
  var cur = null;
  var acts = k.tools(k.button('Change code', function () { act('code'); }, 'primary'), k.button('Edit a comment', function () { act('comment'); }), k.button('Save unchanged', function () { act('touch'); }), k.button('Fresh CI checkout', function () { act('ci'); }));
  k.explain('Edit buttons', 'Each does one thing to the selected file and rebuilds under both rules; the line under the graph compares them. <b>Change code</b> changes the classes, so both rules rebuild. <b>Edit a comment</b> and <b>Save unchanged</b> leave the classes the same, so hashes stop early while make reruns. <b>Fresh CI checkout</b> gives every file a new time and wipes local outputs: make rebuilds all 7 tasks, hashes take them from the shared cache.', acts);
  k.explain('Tap a source file', 'Selects the file the edit buttons change (ringed). app.yml feeds only bootJar, so a code change there reruns just bootJar and the image.');
  body.appendChild(acts);
  body.appendChild(k.tools(ruleSeg));
  body.appendChild(k.stage(svg));
  body.appendChild(cmp);
  body.appendChild(vars.el);
  body.appendChild(k.legend([['compare', 'file you edit'], ['bad', 'task ran'], ['done', 'skipped: up to date or cached'], ['active', 'task being checked']]));
  var player = k.player({ frames: [], draw: function (f) { paint(f); }, interval: 1200 });
  // the first build fills the outputs and the cache; then show a comment-only edit, the case where the rules differ most
  run('First build.');
  act('comment');
});

/* ------------------------------------------------------------------
   4. Merkle hashing of a directory (Git-style blobs and trees)
   ------------------------------------------------------------------ */
function p49merkle(dir) {
  // dir: { name, kids: [...] } or { name, content }. Returns a flat list of rows with hashes.
  var rows = [];
  (function walk(n, depth, path) {
    var row = { name: n.name, depth: depth, path: path, file: !n.kids };
    rows.push(row);
    if (!n.kids) { row.hash = p49sha256('blob ' + n.content.length + '\0' + n.content); return row.hash; }
    var entries = n.kids.slice().sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
    var listing = entries.map(function (c) { return (c.kids ? 'tree ' : 'blob ') + walk(c, depth + 1, path + '/' + c.name) + ' ' + c.name; }).join('\n');
    row.hash = p49sha256('tree ' + listing.length + '\0' + listing);
    return row.hash;
  })(dir, 0, dir.name);
  return rows;
}
DSA.viz('p49-merkle', function (body, k) {
  var NARROW = p49narrow(), W = NARROW ? 340 : 440, RH = 28;
  var tree, prevRows = null, sel = 'src/main/User.java', edits = {}, seen = {};
  function fresh() {
    return { name: 'project', kids: [
      { name: 'pom.xml', content: '<project>spring-boot 3.3</project>' },
      { name: 'src', kids: [
        { name: 'main', kids: [{ name: 'App.java', content: 'class App { main() }' }, { name: 'User.java', content: 'record User(long id) {}' }] },
        { name: 'test', kids: [{ name: 'UserTest.java', content: 'class UserTest {}' }] }
      ] }
    ] };
  }
  tree = fresh();
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 100', role: 'img', 'aria-label': 'directory tree with a hash for every file and folder' });
  var out = k.h('div', { class: 'p49-out' });
  function find(path) {
    var parts = path.split('/'), n = tree, parent = null;
    for (var i = 0; i < parts.length; i++) { parent = n; n = (n.kids || []).filter(function (c) { return c.name === parts[i]; })[0]; if (!n) return null; }
    return { n: n, parent: parent };
  }
  function render(msg) {
    var rows = p49merkle(tree), old = {};
    var oldSet = {};
    (prevRows || []).forEach(function (r) { old[r.path] = r.hash; oldSet[r.hash] = 1; });
    var H = rows.length * RH + 8;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.textContent = '';
    var changed = 0, stored = [], idx = {};
    rows.forEach(function (r, i) { idx[r.path] = i; });
    rows.forEach(function (r, i) {
      var y = 4 + i * RH, x = 10 + r.depth * 18, isSel = 'project/' + sel === r.path;
      var g = k.s('g', { class: 'p49-row' + (isSel ? ' sel' : '') });
      g.appendChild(k.s('rect', { class: 'bg', x: 0, y: y, width: W, height: RH - 2, rx: 6 }));
      // elbow from the parent folder
      if (r.depth) {
        var pp = r.path.slice(0, r.path.lastIndexOf('/')), pi = idx[pp], py = 4 + pi * RH + 20;
        g.appendChild(k.s('path', { class: 'p49-e', d: 'M' + (x - 11) + ',' + py + ' V' + (y + RH / 2 - 1) + ' H' + (x - 2) }));
      }
      g.appendChild(k.s('rect', { x: x, y: y + 7, width: 10, height: 12, rx: r.file ? 1 : 3, style: 'fill:' + (r.file ? 'var(--v-idle)' : 'var(--accent-soft)') + ';stroke:var(--border-strong)' }));
      g.appendChild(p49lab(k, x + 16, y + RH / 2 - 1, r.name + (r.file ? '' : '/'), 'ink'));
      var chg = prevRows && !seen[r.hash];            // an object the store has never seen
      if (chg) { changed++; stored.push(r.name); }
      var hx = W - 74;
      var hg = k.s('g', { class: 'p49-hash' + (chg ? ' chg' : '') }, k.s('rect', { x: hx, y: y + 3, width: 68, height: RH - 8, rx: 6 }), k.s('text', { x: hx + 34, y: y + RH / 2 - 1, text: r.hash.slice(0, 7) }));
      g.appendChild(hg);
      if (r.file) g.addEventListener('click', function () { sel = r.path.replace(/^project\//, ''); render(); });
      svg.appendChild(g);
    });
    rows.forEach(function (r) { seen[r.hash] = 1; });
    out.innerHTML = (msg ? msg + ' ' : '') + (prevRows ? '<b>' + changed + ' of ' + rows.length + '</b> objects are new (highlighted): ' + (stored.join(', ') || 'none') + '. A content-addressed store that has kept every earlier version only has to save these; the other ' + (rows.length - changed) + ' are already there under their hashes.' : 'Every file is hashed from its bytes; every folder from the sorted list of its children\u2019s names and hashes.');
    vars.set({ 'root hash': rows[0].hash.slice(0, 12), objects: rows.length });
  }
  var vars = k.vars();
  function step(fn) { prevRows = p49merkle(tree); var msg = fn(); render(msg); }
  var bEdit = k.button('Edit file', function () {
    step(function () { var f = find(sel); if (!f) return 'That file is gone.'; edits[sel] = (edits[sel] || 0) + 1; f.n.content += ' // edit ' + edits[sel]; return 'Edited <b>' + f.n.name + '</b>.'; });
  }, 'primary');
  var bRen = k.button('Rename file', function () {
    step(function () {
      var f = find(sel); if (!f) return 'That file is gone.';
      var nn = /^Renamed/.test(f.n.name) ? f.n.name.replace(/^Renamed/, '') : 'Renamed' + f.n.name;
      f.n.name = nn; var parts = sel.split('/'); parts[parts.length - 1] = nn; sel = parts.join('/');
      return 'Renamed to <b>' + nn + '</b>: the bytes did not change, so its blob hash stays the same; only the folders above it change, because a folder lists names.';
    });
  });
  var bAdd = k.button('Add a test', function () {
    step(function () {
      var t = find('src/test'); if (!t) return '';
      var n = t.n.kids.length + 1; if (n > 4) return 'src/test is full in this demo; press Reset.'; t.n.kids.push({ name: 'Test' + n + '.java', content: 'class Test' + n + ' {}' });
      return 'Added <b>Test' + n + '.java</b> to src/test.';
    });
  });
  var bReset = k.button('Reset', function () { tree = fresh(); sel = 'src/main/User.java'; edits = {}; seen = {}; prevRows = null; render(); });
  var acts = k.tools(bEdit, bRen, bAdd, bReset);
  k.explain('Edit, Rename, Add', '<b>Edit file</b> changes the selected file\'s bytes: its hash and every folder above it change, nothing else. <b>Rename file</b> keeps the bytes, so the file\'s hash stays and only its folders change, because a folder lists names. <b>Add a test</b> changes only src/test and the folders above it.', acts);
  k.explain('Tap a file', 'Selects the file that Edit and Rename work on (highlighted row).');
  body.appendChild(acts);
  body.appendChild(k.stage(svg));
  body.appendChild(out);
  body.appendChild(vars.el);
  render();
});

/* ------------------------------------------------------------------
   5. Dockerfile layer cache
   ------------------------------------------------------------------ */
var P49_DOCKER = {
  all: [
    { t: 'FROM eclipse-temurin:21-jdk', from: true },
    { t: 'WORKDIR /app', sec: 0 },
    { t: 'COPY . .', copies: ['pom', 'src'], sec: 1, mb: 2 },
    { t: 'RUN ./mvnw dependency:go-offline', needs: ['pom'], sec: 90, mb: 160 },
    { t: 'RUN ./mvnw -o package', needs: ['pom', 'src'], sec: 40, mb: 60 },
    { t: 'ENTRYPOINT ["java","-jar","target/app.jar"]', sec: 0 }
  ],
  pom: [
    { t: 'FROM eclipse-temurin:21-jdk', from: true },
    { t: 'WORKDIR /app', sec: 0 },
    { t: 'COPY pom.xml .', copies: ['pom'], sec: 1, mb: 0.01 },
    { t: 'RUN ./mvnw dependency:go-offline', needs: ['pom'], sec: 90, mb: 160 },
    { t: 'COPY src src', copies: ['src'], sec: 1, mb: 2 },
    { t: 'RUN ./mvnw -o package', needs: ['pom', 'src'], sec: 40, mb: 60 },
    { t: 'ENTRYPOINT ["java","-jar","target/app.jar"]', sec: 0 }
  ],
  layers: [
    { t: 'FROM eclipse-temurin:21-jre', from: true },
    { t: 'WORKDIR /app', sec: 0 },
    { t: 'COPY dependencies/ ./', copies: ['deps'], sec: 2, mb: 90 },
    { t: 'COPY spring-boot-loader/ ./', copies: ['loader'], sec: 1, mb: 0.5 },
    { t: 'COPY snapshot-dependencies/ ./', copies: ['snap'], sec: 1, mb: 1 },
    { t: 'COPY application/ ./', copies: ['app'], sec: 1, mb: 0.3 },
    { t: 'ENTRYPOINT ["java","-jar","application.jar"]', sec: 0 }
  ]
};
/* which copied inputs change when the reader changes something */
var P49_TOUCH = { src: ['src', 'app'], pom: ['pom', 'deps'], none: [], base: [] };
function p49docker(lines, change) {
  var have = {}, valid = true, out = [], sec = 0, mb = 0, firstMiss = -1, changed = P49_TOUCH[change];
  lines.forEach(function (L, i) {
    var r = { L: L, i: i };
    if (i === 0 && !L.from) { r.err = 'a Dockerfile must start with FROM'; }
    else if (i > 0 && L.from) { r.err = 'FROM starts a new stage; keep it first here'; }
    else if (L.needs) { var miss = L.needs.filter(function (n) { return !have[n]; }); if (miss.length) r.err = 'fails: ' + miss.map(function (m) { return m === 'pom' ? 'pom.xml' : m; }).join(' and ') + ' not copied yet'; }
    if (L.copies) L.copies.forEach(function (c) { have[c] = 1; });
    if (r.err) { r.state = 'err'; valid = false; out.push(r); return; }
    var mine = L.from ? change === 'base' : (L.copies || []).some(function (c) { return changed.indexOf(c) >= 0; });
    if (valid && !mine) r.state = 'hit';
    else { r.state = 'miss'; if (valid) { firstMiss = i; r.why = L.from ? 'new base image' : 'copied files changed'; } else r.why = 'a layer above changed'; valid = false; sec += L.sec || 0; mb += L.mb || 0; }
    out.push(r);
  });
  return { rows: out, sec: sec, mb: mb, firstMiss: firstMiss, error: out.some(function (r) { return r.state === 'err'; }) };
}
DSA.viz('p49-docker', function (body, k) {
  var preset = 'all', change = 'src', lines = P49_DOCKER.all.slice();
  var list = k.h('div', { class: 'p49-dock' });
  var meter = k.h('div', { class: 'p49-meter' });
  var out = k.h('div', { class: 'p49-out' });
  var segP = k.seg([['all', 'COPY . . first'], ['pom', 'pom.xml first'], ['layers', 'Layered Spring Boot jar']], preset, function (v) { preset = v; lines = P49_DOCKER[v].slice(); render(); },
    { name: 'Dockerfile', help: 'Three ways to write the same image. <b>COPY . . first</b> copies everything before the dependency download, so any change reruns it. <b>pom.xml first</b> downloads dependencies before copying the source, so a Java change keeps that 90 s layer. The <b>layered jar</b> splits the app into layers by how often they change; the meter then counts MB to push.' });
  var segC = k.seg([['src', 'Java source'], ['pom', 'pom.xml'], ['none', 'Nothing'], ['base', 'Base image']], change, function (v) { change = v; render(); },
    { name: 'What changed', help: 'What differs since the last build. The first layer whose inputs changed is rebuilt, and so is every layer after it, because each layer sits on the one before. A new <b>base image</b> rebuilds everything; <b>Nothing</b> reuses every layer.' });
  k.explain('↑ ↓ arrows', 'Move a line up or down. Put rarely changing steps first to keep more layers cached; move a RUN above the COPY it needs and the build fails.');
  function move(i, d) { var j = i + d; if (j < 0 || j >= lines.length) return; var t = lines[i]; lines[i] = lines[j]; lines[j] = t; render(); }
  function render() {
    var R = p49docker(lines, change), worst = 0;
    lines.forEach(function (L) { if (!L.from) worst += preset === 'layers' ? (L.mb || 0) : (L.sec || 0); });
    list.textContent = '';
    R.rows.forEach(function (r, i) {
      var pill = r.state === 'hit' ? 'cached' : r.state === 'err' ? 'error' : (preset === 'layers' ? 'new ' + (r.L.mb || 0) + ' MB' : 'run ' + (r.L.sec || 0) + ' s');
      var up = k.button('\u2191', function () { move(i, -1); }); up.setAttribute('aria-label', 'Move line ' + (i + 1) + ' up'); up.disabled = i === 0;
      var dn = k.button('\u2193', function () { move(i, 1); }); dn.setAttribute('aria-label', 'Move line ' + (i + 1) + ' down'); dn.disabled = i === lines.length - 1;
      var row = k.h('div', { class: 'p49-line ' + r.state + (i === R.firstMiss ? ' first' : '') },
        k.h('div', { class: 'mv' }, up, dn),
        k.h('div', k.h('code', { text: r.L.t }), r.err ? k.h('div', { class: 'p49-out bad', style: { margin: '2px 0 0' }, text: r.err }) : (r.why && i === R.firstMiss ? k.h('div', { class: 'p49-out', style: { margin: '2px 0 0' }, text: r.why + ': this layer and every one after it rebuild' }) : null)),
        k.h('span', { class: 'pill', text: pill }));
      list.appendChild(row);
    });
    var cost = preset === 'layers' ? R.mb : R.sec, unit = preset === 'layers' ? ' MB' : ' s', pct = worst ? Math.round(100 * cost / worst) : 0;
    meter.innerHTML = '';
    meter.appendChild(k.h('span', { text: preset === 'layers' ? 'new layers to push' : 'rebuild time' }));
    meter.appendChild(k.h('div', { class: 'viz-meter', style: { '--pct': pct + '%', '--mc': pct > 50 ? 'var(--v-bad)' : 'var(--v-done)' } }, k.h('i')));
    meter.appendChild(k.h('b', { text: R.error ? 'build fails' : (Math.round(cost * 10) / 10) + unit }));
    out.innerHTML = R.error ? '<span class="bad">This order does not build: a step runs before the files it needs are in the image.</span>' :
      R.firstMiss < 0 ? '<span class="ok">Every layer comes from the cache.</span> Docker compared each instruction (and, for COPY, a checksum of the copied files) with the cache and found a match all the way down.' :
      'The first miss is line ' + (R.firstMiss + 1) + '. Docker cannot reuse any later layer, even if its own instruction did not change, because each layer is stacked on the one before it. ' + (preset === 'all' && change === 'src' ? 'Copying everything first means a one-line Java change downloads every dependency again. Try <b>pom.xml first</b>.' : preset === 'pom' && change === 'src' ? 'Only the source copy and the compile rerun; the 90-second dependency download stays cached.' : preset === 'layers' && change === 'src' ? 'Only the small application layer is new, so a deploy pushes and pulls well under 1 MB.' : '');
  }
  body.appendChild(k.tools(k.h('span', { class: 'viz-label', text: 'Dockerfile' }), segP));
  body.appendChild(k.tools(k.h('span', { class: 'viz-label', text: 'Since the last build you changed' }), segC));
  body.appendChild(list);
  body.appendChild(meter);
  body.appendChild(out);
  body.appendChild(k.legend([['done', 'layer reused from the cache'], ['compare', 'layer rebuilt'], ['bad', 'error']]));
  render();
});
