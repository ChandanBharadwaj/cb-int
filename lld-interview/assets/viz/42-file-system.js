/* Widgets for pages/42-file-system.html
   p42-classes   the class diagram (k.classDiagram): the safe composite this page uses, or the transparent one where
                 File must refuse add/remove; tap a class for its job
   p42-resolve   path resolution, step by step, over the sample tree (HTML tree + k.player): pick an example or
                 type a path, a working directory and a user; every part is checked (ENOTDIR, EACCES, ENOENT)
   p42-flows     three operations as sequence diagrams: mkdir -p, a move into its own subtree, rm of a non-empty
                 directory
   p42-size      directory size, computed on demand against a running total updated up the parent chain: the
                 same operations, and how many nodes each one touches
   p42-find      find under /home/asha: depth-first (a stack) against breadth-first (a queue), with a name or
                 size test, played one node at a time
   p42-lock      two moves in opposite directions under three locking schemes, and a path against a handle
   p42-ext       the class diagram with "what changes?" for five extensions
   P42 is a small JavaScript copy of the design in code/42-file-system (same tree, same rules, same messages). */

(function () {
  if (document.getElementById('p42-style')) return;
  var st = document.createElement('style');
  st.id = 'p42-style';
  st.textContent =
    '.p42-tree{margin:4px 0;padding:6px 4px;border:1px solid var(--border);border-radius:10px;background:var(--bg-card)}' +
    '.p42-row{display:flex;align-items:center;gap:6px;margin:1px 0;padding:3px 8px 3px calc(6px + var(--d) * 16px);border-left:4px solid transparent;border-radius:5px;font:13.5px/1.4 var(--mono);color:var(--text);transition:background .25s,opacity .25s}' +
    '.p42-row.s-active,.p42-row.s-compare,.p42-row.s-done,.p42-row.s-frontier,.p42-row.s-path,.p42-row.s-bad{border-left-color:var(--l);background:color-mix(in srgb,var(--f) 17%,var(--bg-card))}' +
    '.p42-row.s-active{background:color-mix(in srgb,var(--f) 28%,var(--bg-card));font-weight:700}' +
    '.p42-row.s-bad{font-weight:700}' +
    '.p42-row.s-dim{opacity:.4}' +
    '.p42-nm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}' +
    '.p42-nm .dir{font-weight:700}' +
    '.p42-tag{font:700 10.5px var(--mono);padding:1px 5px;border-radius:7px;border:1px solid var(--border-strong);color:var(--text-soft);white-space:nowrap}' +
    '.p42-num{display:inline-flex;align-items:center;justify-content:center;min-width:19px;height:19px;border-radius:10px;font:700 11px var(--mono);background:var(--v-path);color:var(--v-path-ink)}' +
    '.p42-r{margin-left:auto;white-space:nowrap;color:var(--text-soft);font-size:12.5px}' +
    '.p42-row.s-active .p42-r,.p42-row.s-bad .p42-r,.p42-row.s-path .p42-r{color:var(--text)}' +
    '.p42-chips{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:6px 0 2px;min-height:28px}' +
    '.p42-chips .lbl{font:700 11px var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--text-soft);margin-right:2px}' +
    '.p42-chip{font:600 13px var(--mono);padding:2px 8px;border-radius:8px;border:1.5px solid var(--border-strong);background:var(--bg-card);color:var(--text)}' +
    '.p42-chip.s-active,.p42-chip.s-done,.p42-chip.s-bad,.p42-chip.s-frontier,.p42-chip.s-path{border-color:var(--l);background:color-mix(in srgb,var(--f) 20%,var(--bg-card))}' +
    '.p42-chip.s-dim{opacity:.45;text-decoration:line-through}' +
    '.p42-chip.none{border-style:dashed;color:var(--text-soft)}' +
    '.p42-wide input{font-family:var(--mono)}';
  document.head.appendChild(st);
})();

function p42Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p42Esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

/* ================= the design, in JavaScript (same tree and rules as FileSystem.java) ================= */
var P42 = (function () {
  /* the sample tree of the page: [path, owner, mode, size for files] */
  var SAMPLE = [
    ['/', 'root', 'rwxr-x'],
    ['/home', 'root', 'rwxr-x'],
    ['/home/asha', 'asha', 'rwxr-x'],
    ['/home/asha/docs', 'asha', 'rwxr-x'],
    ['/home/asha/docs/cv.txt', 'asha', 'rw-r--', 1200],
    ['/home/asha/docs/notes.txt', 'asha', 'rw-r--', 300],
    ['/home/asha/photos', 'asha', 'rwxr-x'],
    ['/home/asha/photos/cat.jpg', 'asha', 'rw-r--', 4000],
    ['/home/asha/private', 'asha', 'rwx---'],
    ['/home/asha/private/diary.txt', 'asha', 'rw-r--', 800],
    ['/tmp', 'root', 'rwxrwx']
  ];
  function build() {
    var byPath = {}, list = [];
    SAMPLE.forEach(function (r, i) {
      var p = r[0], cut = p.lastIndexOf('/');
      var n = { id: 'n' + i, name: p === '/' ? '/' : p.slice(cut + 1), dir: r[3] == null, owner: r[1], mode: r[2], size: r[3] || 0, kids: [], parent: null };
      if (p !== '/') { n.parent = byPath[cut === 0 ? '/' : p.slice(0, cut)]; n.parent.kids.push(n); }
      byPath[p] = n; list.push(n);
    });
    list.forEach(function (n) { n.kids.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; }); });
    return { root: byPath['/'], byPath: byPath, list: list };
  }
  function path(n) { if (!n.parent) return '/'; var up = path(n.parent); return (up === '/' ? '' : up) + '/' + n.name; }
  function depth(n) { var d = 0; while (n.parent) { d++; n = n.parent; } return d; }
  function child(d, name) { for (var i = 0; i < d.kids.length; i++) if (d.kids[i].name === name) return d.kids[i]; return null; }
  function allows(user, n, op) {
    if (user === 'root') return true;
    return n.mode.charAt((user === n.owner ? 0 : 3) + 'rwx'.indexOf(op)) !== '-';
  }
  function subtreeSize(n) { if (!n.dir) return n.size; var s = 0; n.kids.forEach(function (c) { s += subtreeSize(c); }); return s; }
  function preorder(n, out) { out = out || []; out.push(n); n.kids.forEach(function (c) { preorder(c, out); }); return out; }
  return { build: build, path: path, depth: depth, child: child, allows: allows, subtreeSize: subtreeSize, preorder: preorder };
})();

/* ================= an HTML tree, one row per node ================= */
function p42TreeView(k) {
  var el = k.h('div', { class: 'p42-tree', role: 'list' }), rows = {};
  return {
    el: el,
    /* nodes: in display order. o: { cls: {id: state}, right: {id: text}, tag: {id: text}, num: {id: n}, base: depth offset } */
    draw: function (nodes, o) {
      o = o || {};
      var base = o.base || 0, seen = {};
      nodes.forEach(function (n, i) {
        var r = rows[n.id];
        if (!r) { r = rows[n.id] = k.h('div', { class: 'p42-row', role: 'listitem' }); }
        seen[n.id] = 1;
        if (el.children[i] !== r) el.insertBefore(r, el.children[i] || null);
        r.style.setProperty('--d', Math.max(0, P42.depth(n) - base));
        r.className = 'p42-row' + (o.cls && o.cls[n.id] ? ' s-' + o.cls[n.id] : '');
        r.textContent = '';
        if (o.num && o.num[n.id] != null) r.appendChild(k.h('span', { class: 'p42-num', text: o.num[n.id] }));
        var nm = k.h('span', { class: 'p42-nm' });
        nm.appendChild(k.h('span', { class: n.dir ? 'dir' : '', text: n.parent ? n.name + (n.dir ? '/' : '') : '/' }));
        r.appendChild(nm);
        if (o.tag && o.tag[n.id]) r.appendChild(k.h('span', { class: 'p42-tag', text: o.tag[n.id] }));
        r.appendChild(k.h('span', { class: 'p42-r', text: o.right && o.right[n.id] != null ? o.right[n.id] : '' }));
      });
      Object.keys(rows).forEach(function (id) { if (!seen[id]) { rows[id].remove(); delete rows[id]; } });
    }
  };
}
function p42Chips(k, label, items) { // items: [{ text, cls }]
  var row = k.h('div', { class: 'p42-chips' }, k.h('span', { class: 'lbl', text: label }));
  if (!items.length) row.appendChild(k.h('span', { class: 'p42-chip none', text: 'empty' }));
  items.forEach(function (it) { row.appendChild(k.h('span', { class: 'p42-chip' + (it.cls ? ' s-' + it.cls : ''), text: it.text })); });
  return row;
}

/* ================= class diagram ================= */
function p42Classes(transparent) {
  return [
    { id: 'FS', name: 'FileSystem', fields: ['- root: Directory', '- lock: RWLock'], methods: ['+ session(u): Session'], x: 100, y: 40 },
    { id: 'Session', name: 'Session', fields: ['- user: User', '- cwd: Directory'], methods: ['+ resolve(path): Node', '+ mkdir, mv, rm, cp', '+ find(path, test)'], x: 330, y: 40 },
    { id: 'Node', name: 'Node', kind: 'abstract', fields: ['# name, parent', '# owner: User', '# mode: Mode'],
      methods: transparent ? ['+ size(): long', '+ path(): String', '+ add(n), remove(n)', '+ children()'] : ['+ size(): long', '+ path(): String', '+ copy(): Node'], x: 220, y: 225 },
    { id: 'File', name: 'File', fields: ['- text'], methods: transparent ? ['+ size(), read()', '+ add(n): refuses'] : ['+ size()', '+ read()'], x: 80, y: 410 },
    { id: 'Directory', name: 'Directory', fields: ['- children: Map'], methods: ['+ size()', '+ attach(n)', '+ detach(n)', '+ child(name)'], x: 360, y: 410 }
  ];
}
function p42Rels() {
  return [
    { from: 'Session', to: 'FS', type: 'association', directed: true },
    { from: 'FS', to: 'Node', type: 'composition', label: 'root' },
    { from: 'Session', to: 'Node', type: 'dependency', label: 'resolves' },
    { from: 'File', to: 'Node', type: 'inherits' },
    { from: 'Directory', to: 'Node', type: 'inherits' },
    { id: 'kids', from: 'Directory', to: 'Node', type: 'composition', label: 'children', toMult: '0..*', via: 'vh' }
  ];
}
var P42_ROLE = {
  FS: ['FileSystem', 'Holds the root directory and the one read-write lock, and hands out sessions. It has no singleton: a test builds as many as it likes.', ['Session', 'Node']],
  Session: ['Session', 'One user and a working directory. Every operation is a method here, so every operation knows who is asking. Each one resolves its paths with the same walk, checks, then changes the tree under the lock.', ['FS', 'Node']],
  Node: ['Node (abstract, sealed)', 'What a file and a directory share: name, parent, owner, mode, and the operations that work for both: <code>size()</code>, <code>path()</code>, <code>copy()</code>. Sealed means File and Directory are the only kinds, so a <code>switch</code> over a Node must handle both.', ['File', 'Directory']],
  File: ['File (a leaf)', 'Holds text. <code>size()</code> is its length. It has no children and no way to add any: there is no method to call.', ['Node']],
  Directory: ['Directory (the composite)', 'Holds a sorted map from name to <b>Node</b>, so a name can point to a file or a directory. <code>size()</code> is one loop over the children, whatever their kind. Only Directory can attach and detach children: the safe composite.', ['Node']]
};
DSA.viz('p42-classes', function (body, k) {
  var note = p42Note(k), mode = 'safe', cd = null, stage = k.stage(), legend = k.h('div');
  k.explain('Tap a class', 'Lights up the class and the classes it works with, and the caption says what it holds and does. On a phone the boxes show names only; the members are in the caption and on hover.');
  function build() {
    stage.textContent = '';
    cd = k.classDiagram({ label: 'file system classes, ' + mode + ' composite', classes: p42Classes(mode === 'transparent'), relations: p42Rels(), maxBox: 200 });
    cd.el.setAttribute('data-help', '');
    cd.onClass(function (id) {
      var r = P42_ROLE[id]; if (!r) return;
      var m = {};
      Object.keys(P42_ROLE).forEach(function (x) { m[x] = 'dim'; });
      r[2].forEach(function (x) { m[x] = 'compare'; });
      m[id] = 'active';
      if (mode === 'transparent' && id === 'File') m.File = 'bad';
      cd.set(m);
      legend.textContent = ''; legend.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
      var extra = mode === 'transparent' ? (id === 'File' ? ' <b>In the transparent version</b> File also inherits <code>add</code>, <code>remove</code> and <code>children</code> from Node, and must refuse them at run time: throw an exception, or return an empty list.' :
        id === 'Node' ? ' <b>In the transparent version</b> Node also declares <code>add</code>, <code>remove</code> and <code>children</code>, so callers never check the type, and File has to refuse them.' : '') : '';
      note.say('<b>' + r[0] + '.</b> ' + r[1] + extra);
    });
    stage.appendChild(cd.el);
    show();
  }
  function show() {
    legend.textContent = '';
    if (mode === 'safe') {
      cd.set({});
      note.say('<b>The safe composite, used on this page.</b> <b>Node</b> holds only what works for both kinds: <code>size()</code>, <code>path()</code>, <code>copy()</code>. <b>Directory</b> alone can hold children, in one map from name to Node (the diamond). "Add a child to a file" cannot be written; "write text into a directory" is refused once, in Session, with EISDIR.');
    } else {
      cd.set({ File: 'bad', Node: 'compare' });
      legend.appendChild(k.legend([['compare', 'declares group methods for everyone'], ['bad', 'must refuse them at run time']]));
      note.say('<b>The transparent composite.</b> <b>Node</b> also declares <code>add</code>, <code>remove</code> and <code>children()</code>, so code can treat every node the same with no type checks. The price: <b>File</b> inherits methods it cannot honour and must refuse them when called, so a mistake shows up when the program runs, not when it compiles. <code>java.io.File</code> leans this way: <code>listFiles()</code> on a file returns <code>null</code>.');
    }
  }
  body.appendChild(k.tools(k.seg([['safe', 'Safe composite'], ['transparent', 'Transparent']], mode, function (v) { mode = v; build(); }, {
    name: 'Safe / Transparent',
    help: 'Switches where the group-only methods (add, remove, children) are declared: only on Directory (safe, this page), or on Node for every kind (transparent). In the transparent version, red marks File, which must refuse them at run time.'
  })));
  body.appendChild(stage);
  body.appendChild(legend);
  body.appendChild(note);
  build();
});

/* ================= path resolution ================= */
var P42_PATHS = {
  abs: { label: 'Absolute', path: '/home/asha/docs/cv.txt', cwd: '/', user: 'asha', say: 'An absolute path starts at the root.' },
  rel: { label: 'Relative', path: '../photos/./cat.jpg', cwd: '/home/asha/docs', user: 'asha', say: 'A relative path starts at the working directory.' },
  slash: { label: 'Extra slashes', path: '//home///asha/./docs/', cwd: '/', user: 'asha', say: 'Repeated slashes, a trailing slash and "." are all harmless.' },
  up: { label: 'Above /', path: '../../../../tmp', cwd: '/home/asha/docs', user: 'asha', say: 'Four steps up from a directory three levels deep.' },
  notdir: { label: 'Not a dir', path: 'docs/cv.txt/x', cwd: '/home/asha', user: 'asha', say: 'A file in the middle of a path.' },
  access: { label: 'No access', path: '/home/asha/private/diary.txt', cwd: '/', user: 'ben', say: 'Ben may read the diary file itself (rw-r--), but not pass through its directory.' },
  missing: { label: 'Missing', path: '/home/ben/notes.txt', cwd: '/', user: 'asha', say: 'A name that is not there.' }
};
function p42ResolveFrames(T, path, cwdPath, user) {
  var frames = [], cwd = T.byPath[cwdPath], raw = path.split('/');
  var parts = raw.filter(function (p) { return p !== '' && p !== '.'; });
  var dropped = raw.length - parts.length;
  var trail = {};
  function snap(at, pi, state, note, extra) {
    var cls = {};
    Object.keys(trail).forEach(function (id) { cls[id] = 'done'; });
    if (at) cls[at.id] = state || 'active';
    frames.push({ cls: cls, pi: pi, state: state, note: note, at: at ? P42.path(at) : '\u2013', extra: extra || {} });
  }
  if (path === '') { snap(null, -1, 'bad', '<b>ENOENT.</b> An empty path names nothing: refused before any walking.'); return frames; }
  var abs = path.charAt(0) === '/';
  var at = abs ? T.root : cwd;
  snap(at, -1, 'active', (abs ? 'The path starts with <code>/</code>, so the walk starts at the <b>root</b>.' : 'No leading <code>/</code>, so the walk starts at the <b>working directory</b>, <code>' + cwdPath + '</code>.') +
    ' Splitting on <code>/</code> gives ' + raw.length + ' piece' + (raw.length === 1 ? '' : 's') + (dropped ? '; dropping ' + dropped + ' empty or "." piece' + (dropped === 1 ? '' : 's') + ' leaves ' : ', all kept: ') +
    (parts.length ? parts.map(function (p) { return '<code>' + p42Esc(p) + '</code>'; }).join(', ') : 'nothing, so the answer is the start itself') + '.');
  for (var i = 0; i < parts.length; i++) {
    var part = parts[i];
    if (!at.dir) { snap(at, i, 'bad', '<b>ENOTDIR.</b> The next part is <code>' + p42Esc(part) + '</code>, but <code>' + P42.path(at) + '</code> is a file, not a directory, so there is nothing to look inside. Refused: "' + P42.path(at) + ': not a directory".'); return frames; }
    if (!P42.allows(user, at, 'x')) {
      snap(at, i, 'bad', '<b>EACCES.</b> To pass through <code>' + P42.path(at) + '</code>, ' + user + ' needs <b>x</b> (search) on it. Its mode is <code>' + at.mode + '</code> and its owner is ' + at.owner + ', so ' + user + ' falls under "others": <code>' + at.mode.slice(3) + '</code>, no x. Refused: "permission denied", even though the file at the end may be readable.');
      return frames;
    }
    var xs = 'x on <code>' + P42.path(at) + '</code> is allowed for ' + user + ' (' + (user === at.owner ? 'owner' : 'others') + ': <code>' + (user === at.owner ? at.mode.slice(0, 3) : at.mode.slice(3)) + '</code>). ';
    trail[at.id] = 1;
    if (part === '..') {
      var up = at.parent || at;
      var msg = xs + '<code>..</code> means the parent: ' + (at.parent ? 'move up to <code>' + P42.path(up) + '</code>.' : 'this is the root, and <b>the root\u2019s parent is the root</b>, so the walk stays at <code>/</code>.');
      at = up; snap(at, i, 'active', msg); continue;
    }
    var nx = P42.child(at, part);
    if (!nx) { delete trail[at.id]; snap(at, i, 'bad', xs + 'But <code>' + P42.path(at) + '</code> has no entry named <code>' + p42Esc(part) + '</code>. <b>ENOENT</b>: "' + (at.parent ? P42.path(at) : '') + '/' + p42Esc(part) + ': no such file or directory".'); return frames; }
    at = nx;
    snap(at, i, 'active', xs + 'Look up <code>' + p42Esc(part) + '</code> in its children map: found ' + (nx.dir ? 'a directory' : 'a file') + ', <code>' + P42.path(nx) + '</code>.');
  }
  snap(at, parts.length, 'path', '<b>Resolved:</b> <code>' + p42Esc(path) + '</code> names <code>' + P42.path(at) + '</code>' + (at.dir ? ' (a directory)' : ' (a file, ' + at.size + ' bytes)') + '. Every operation (read, write, mv, rm) starts with this walk; only what it does at the end differs.');
  return frames;
}
DSA.viz('p42-resolve', function (body, k) {
  var T = P42.build(), key = 'rel', cwd = P42_PATHS[key].cwd, user = P42_PATHS[key].user, path = P42_PATHS[key].path;
  var view = p42TreeView(k), chips = k.h('div'), vars = k.vars();
  var NODES = P42.preorder(T.root);
  var field = k.input({ label: 'Path', value: path, width: 220, name: 'Path (type)',
    help: 'Type any path, absolute (starting with /) or relative, and press Enter. Try <code>..</code>, <code>.</code>, double slashes, a file in the middle, or a name that is not there. The player walks it one part at a time with the same checks as the Java code.',
    on: function (v) {
      if (v.length > 80 || v.split('/').length > 16) { field.bad(true); return; }
      field.bad(false); path = v; seg.set(null); run();
    } });
  field.classList.add('p42-wide');
  var seg = k.seg(Object.keys(P42_PATHS).map(function (x) { return [x, P42_PATHS[x].label]; }), key, function (v) {
    key = v; var e = P42_PATHS[v]; path = e.path; cwd = e.cwd; user = e.user; field.input.value = path; field.bad(false); segCwd.set(cwd); segUser.set(user); run();
  }, { name: 'Example', help: 'Loads a path with its working directory and user: an absolute path, a relative one, extra slashes, going above the root, a file in the middle, a directory Ben may not enter, and a missing name.' });
  var segCwd = k.seg([['/', '/'], ['/home/asha', '/home/asha'], ['/home/asha/docs', '\u2026/docs']], cwd, function (v) { cwd = v; seg.set(null); run(); }, {
    name: 'Working directory', help: 'Where relative paths start (the session\u2019s <code>cd</code>). An absolute path ignores it. The current one is tagged <b>cwd</b> in the tree.'
  });
  var segUser = k.seg([['asha', 'asha'], ['ben', 'ben']], user, function (v) { user = v; seg.set(null); run(); }, {
    name: 'User', help: 'Who is asking. Asha owns her home; Ben is "others" everywhere except /tmp. Ben walking into /home/asha/private fails the x (search) check.'
  });
  var player = null;
  function run() {
    var frames = p42ResolveFrames(T, path, cwd, user);
    if (player) player.set(frames); else player = k.player({ frames: frames, interval: 1500, draw: draw });
  }
  function draw(f) {
    var right = {}, tag = {};
    NODES.forEach(function (n) { right[n.id] = n.owner + ' ' + n.mode; });
    tag[T.byPath[cwd].id] = 'cwd';
    view.draw(NODES, { cls: f.cls, right: right, tag: tag });
    var parts = path.split('/').filter(function (p) { return p !== '' && p !== '.'; });
    chips.textContent = '';
    chips.appendChild(p42Chips(k, 'parts', parts.map(function (p, i) {
      return { text: p, cls: i < f.pi ? 'done' : i === f.pi ? (f.state === 'bad' ? 'bad' : 'active') : (f.state === 'path' ? 'done' : null) };
    })));
    vars.set({ user: user, cwd: cwd, at: f.at, step: f.pi < 0 ? 'start' : Math.min(f.pi + 1, parts.length) + ' of ' + parts.length });
  }
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(field));
  body.appendChild(k.tools(segCwd, segUser));
  body.appendChild(vars.el);
  body.appendChild(chips);
  body.appendChild(k.stage(view.el));
  body.appendChild(k.legend([['active', 'where the walk is'], ['done', 'passed through (x checked)'], ['path', 'the answer'], ['bad', 'refused here']]));
  run();
});

/* ================= key flows ================= */
DSA.viz('p42-flows', function (body, k) {
  var FLOWS = {
    mkdirp: { actors: [{ id: 'u', name: 'Asha' }, { id: 's', name: 'Session' }, { id: 'l', name: 'Lock' }, { id: 'h', name: 'asha/' }, { id: 'a', name: 'a/' }],
      intro: 'Asha\u2019s working directory is /home/asha. She runs <code>mkdir -p a/b</code>; neither a nor b exists yet.', msgs: [
      { from: 'u', to: 's', text: 'mkdirs("a/b")', note: 'The call arrives at Asha\u2019s Session, which knows who she is and where she is.' },
      { from: 's', to: 'l', text: 'writeLock()', note: 'The whole operation runs under the write lock, so no other thread can create <code>a</code> at the same moment or see a half-made chain.' },
      { from: 's', to: 'h', text: 'child("a")', note: 'A relative path, so the walk starts at the working directory, asha/. Session checks x on it (Asha owns it), then looks up <code>a</code> in its map.' },
      { from: 'h', to: 's', text: 'null', kind: 'return', note: 'Missing. Plain <code>mkdir a/b</code> would stop here with ENOENT; with <code>-p</code> the missing directory is created.' },
      { from: 's', to: 'h', text: 'attach(new a/)', note: 'Creating an entry changes asha/, so Session checks <b>w</b> on asha/. Then a new Directory, owned by Asha, is attached.' },
      { from: 's', to: 'a', text: 'child("b")', note: 'The walk continues into the new a/: x passes, and <code>b</code> is missing too.' },
      { from: 'a', to: 's', text: 'null', kind: 'return', note: 'Missing, so it is created the same way.' },
      { from: 's', to: 'a', text: 'attach(new b/)', note: 'b/ is attached inside a/. If a part had been a file, the walk would refuse with ENOTDIR instead.' },
      { from: 's', to: 'l', text: 'unlock()', note: 'Released in a <code>finally</code> block, so an exception cannot leave the tree locked.' },
      { from: 's', to: 'u', text: '/home/asha/a/b', kind: 'return', note: 'Returns the last directory. Run the same command again and every lookup finds a directory, so nothing is created: <code>mkdir -p</code> is <b>idempotent</b> (running it twice has the same effect as once).' }
    ] },
    cycle: { actors: [{ id: 'u', name: 'Asha' }, { id: 's', name: 'Session' }, { id: 'o', name: 'old/' }, { id: 'd', name: 'docs/' }],
      intro: 'Asha runs <code>mv /home/asha/docs /home/asha/docs/old</code>: move docs into its own child.', msgs: [
      { from: 'u', to: 's', text: 'mv(docs, docs/old)', note: 'Under the write lock, Session resolves both paths before changing anything.' },
      { from: 's', to: 's', text: 'resolve: docs/', note: 'The source resolves to the directory docs/.' },
      { from: 's', to: 's', text: 'target: old/docs', note: 'The target, docs/old, is an existing directory, so the move means "put docs inside old, with the same name".' },
      { from: 's', to: 'o', text: 'parent?', note: 'The ancestor test: walk up from the target directory, old/, towards the root, looking for the node being moved.' },
      { from: 'o', to: 's', text: 'docs/', kind: 'return', note: 'old\u2019s parent is docs/: the very directory being moved.' },
      { from: 's', to: 'u', text: 'EINVAL', kind: 'return', note: '<b>Refused with EINVAL:</b> "cannot move /home/asha/docs into itself". Without the check, docs would be detached from asha/ and attached under old/, which is inside docs: a loop that no longer connects to the root. Every file in it would be lost.' }
    ] },
    rm: { actors: [{ id: 'u', name: 'Asha' }, { id: 's', name: 'Session' }, { id: 'h', name: 'asha/' }, { id: 'd', name: 'docs/' }],
      intro: 'docs/ holds cv.txt and notes.txt. Asha runs <code>rm docs</code>, then <code>rm -r docs</code>.', msgs: [
      { from: 'u', to: 's', text: 'rm(docs)', note: 'No recursive flag. Session resolves docs/ and checks <b>w</b> on its parent, asha/: removing an entry changes the parent\u2019s list of names.' },
      { from: 's', to: 'd', text: 'isEmpty()', note: 'A directory that still holds entries is refused unless the caller asked for recursive.' },
      { from: 'd', to: 's', text: 'false (2)', kind: 'return', note: 'Two entries.' },
      { from: 's', to: 'u', text: 'ENOTEMPTY', kind: 'return', note: '<b>Refused: "directory not empty".</b> Nothing changed.' },
      { from: 'u', to: 's', text: 'rm(docs, -r)', note: 'Now with recursive.' },
      { from: 's', to: 'd', text: 'checkTree()', note: 'Every check first: w and x on docs/ and on every non-empty directory inside it. If any fails, the whole call is refused and nothing is removed. A real <code>rm -r</code> deletes as it goes and can stop half way; this design does not.' },
      { from: 's', to: 'h', text: 'detach(docs/)', note: 'One detach removes the whole subtree: the nodes below are no longer reachable and are garbage collected. With a running total, asha/, home/ and / each drop by 1,500.' },
      { from: 's', to: 'u', text: 'ok', kind: 'return', note: 'Done, in one step under the lock: no other thread saw docs half removed.' }
    ] }
  };
  var key = 'mkdirp', stage = k.stage(), seq = null;
  function build(kk) {
    stage.textContent = '';
    var ms = FLOWS[kk].msgs.map(function (m, i, a) { // a call with no reply draws as a plain arrow, so no activation bar is left open
      var nx = a[i + 1], replied = nx && nx.kind === 'return' && nx.from === m.to;
      return !m.kind && m.from !== m.to && !replied && i > 0 ? Object.assign({}, m, { kind: 'async' }) : m;
    });
    seq = k.sequence({ actors: FLOWS[kk].actors, messages: ms, label: 'sequence: ' + kk });
    stage.appendChild(seq.el);
    return [{ i: -1, note: FLOWS[kk].intro + ' Press Play, or step with the arrows.' }].concat(FLOWS[kk].msgs.map(function (m, i) { return { i: i, note: m.note }; }));
  }
  body.appendChild(k.tools(k.seg([['mkdirp', 'mkdir -p'], ['cycle', 'Move into itself'], ['rm', 'rm a full directory']], key, function (v) { key = v; player.set(build(v)); }, {
    name: 'Flow',
    help: 'Picks one of three operations: mkdir -p creating a chain, a move refused because the target is inside the source, and rm refused without recursive, then allowed with it.'
  })));
  body.appendChild(stage);
  var player = k.player({ frames: build(key), interval: 1700, draw: function (f) { seq.show(f.i); } });
});

/* ================= size: computed against cached ================= */
DSA.viz('p42-size', function (body, k) {
  var T, mode = 'compute', cost = { write: 0, du: 0 }, last = '\u2013', cached = {}, shown = {}, moved = false;
  var view = p42TreeView(k), vars = k.vars(), note = p42Note(k);
  function reset(msg) {
    T = P42.build(); moved = false; cost = { write: 0, du: 0 }; last = '\u2013'; shown = {};
    T.list.forEach(function (n) { if (n.dir) cached[n.id] = P42.subtreeSize(n); });
    draw({}, msg);
  }
  function chain(n) { var out = []; for (var d = n.parent; d; d = d.parent) out.push(d); return out; }
  function draw(cls, msg) {
    var right = {};
    T.list.forEach(function (n) {
      if (!n.dir) right[n.id] = n.size.toLocaleString('en') + ' B';
      else if (mode === 'cache') right[n.id] = 'total ' + cached[n.id].toLocaleString('en');
      else right[n.id] = shown[n.id] != null ? '= ' + shown[n.id].toLocaleString('en') : 'not stored';
    });
    view.draw(P42.preorder(T.root), { cls: cls, right: right });
    vars.set({ mode: mode === 'cache' ? 'running total' : 'compute on demand', 'last op touched': last, 'writes: nodes touched': cost.write, 'du: nodes touched': cost.du });
    note.say(msg);
  }
  function append() {
    var f = T.byPath['/home/asha/docs/notes.txt']; f.size += 200; shown = {};
    var cls = {}; cls[f.id] = 'active';
    if (mode === 'compute') {
      cost.write += 1; last = '1 node';
      draw(cls, '<b>Append 200 bytes to notes.txt.</b> Only the file changes: 1 node touched. No directory stores a size, so there is nothing else to keep in step. The price is paid later, when someone asks a directory\u2019s size.');
    } else {
      var up = chain(f); up.forEach(function (d) { cached[d.id] += 200; cls[d.id] = 'compare'; });
      cost.write += 1 + up.length; last = (1 + up.length) + ' nodes';
      draw(cls, '<b>Append 200 bytes to notes.txt.</b> The file changes, then <code>grow(+200)</code> walks up the parent chain: docs, asha, home and / each add 200. That is ' + (1 + up.length) + ' nodes, one per level of depth. Forget one operation that should call <code>grow</code>, and these totals are wrong for good.');
    }
  }
  function mv() {
    var p = T.byPath['/home/asha/photos'], docs = T.byPath['/home/asha/docs'], asha = T.byPath['/home/asha'];
    var from = moved ? docs : asha, to = moved ? asha : docs, sz = P42.subtreeSize(p), cls = {};
    var oldChain = [from].concat(chain(from)), newChain;
    from.kids.splice(from.kids.indexOf(p), 1); to.kids.push(p); p.parent = to; moved = !moved;
    to.kids.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    newChain = [to].concat(chain(to)); shown = {};
    cls[p.id] = 'active';
    var where = moved ? 'into docs' : 'back into asha';
    if (mode === 'compute') {
      cost.write += 1; last = '1 node';
      draw(cls, '<b>mv photos ' + where + '.</b> Detach from one map, attach to another: 1 node touched. Sizes are computed when asked, so they are right without any bookkeeping.');
    } else {
      oldChain.forEach(function (d) { cached[d.id] -= sz; cls[d.id] = 'compare'; });
      newChain.forEach(function (d) { cached[d.id] += sz; cls[d.id] = 'compare'; });
      cost.write += 1 + oldChain.length + newChain.length; last = (1 + oldChain.length + newChain.length) + ' updates';
      draw(cls, '<b>mv photos ' + where + '.</b> Two chains change: detach subtracts ' + sz.toLocaleString('en') + ' from ' + oldChain.map(function (d) { return d.name; }).join(', ') +
        '; attach adds it to ' + newChain.map(function (d) { return d.name; }).join(', ') + '. Directories on both chains are touched twice and end where they started. A move is the operation people forget to update.');
    }
  }
  function du() {
    var a = T.byPath['/home/asha'], cls = {};
    if (mode === 'compute') {
      var nodes = P42.preorder(a); nodes.forEach(function (n) { cls[n.id] = 'done'; if (n.dir) shown[n.id] = P42.subtreeSize(n); });
      cls[a.id] = 'path';
      cost.du += nodes.length; last = nodes.length + ' nodes';
      draw(cls, '<b>du /home/asha = ' + P42.subtreeSize(a).toLocaleString('en') + ' bytes.</b> The walk visits every node below asha: ' + nodes.length + ' here, millions on a real disk. It is always right, because nothing was stored that could be stale.');
    } else {
      cls[a.id] = 'path'; cost.du += 1; last = '1 node';
      draw(cls, '<b>du /home/asha = ' + cached[a.id].toLocaleString('en') + ' bytes,</b> read from one field: 1 node touched, however big the tree. This is what a quota check needs on every write.');
    }
  }
  var row = k.tools(k.button('Append 200 B', append, 'primary'), k.button('mv photos', mv), k.button('du /home/asha', du), k.button('Reset', function () { reset('The sample tree again. Try the same three buttons in each mode and compare the two counters.'); }));
  k.explain('Append / mv photos / du', '"Append" adds 200 bytes to notes.txt. "mv photos" moves the photos directory into docs, and back on the next press. "du" asks the size of /home/asha. The counters add up how many nodes the writes and the size questions touched.', row);
  var seg = k.seg([['compute', 'Compute on demand'], ['cache', 'Running total']], mode, function (v) { mode = v; reset(v === 'cache' ? '<b>Running total:</b> every directory stores the size of everything under it. Asking is one read; every change walks up the chain.' : '<b>Compute on demand:</b> directories store no size. A change touches one node; asking walks the subtree.'); }, {
    name: 'Compute / Running total',
    help: 'Picks how a directory knows its size: walk the subtree each time it is asked, or keep a number in every directory and update the whole parent chain on each change. Switching starts again from the sample tree.'
  });
  body.appendChild(k.tools(seg));
  body.appendChild(row);
  body.appendChild(vars.el);
  body.appendChild(k.stage(view.el));
  body.appendChild(k.legend([['active', 'changed'], ['compare', 'total updated'], ['done', 'visited by du'], ['path', 'the answer']]));
  body.appendChild(note);
  reset('Directories store no size in this mode. Press <b>Append 200 B</b>, then <b>du /home/asha</b>, and watch the two counters. Then switch to Running total and do the same.');
});

/* ================= find: DFS against BFS ================= */
var P42_TESTS = {
  txt: { label: '*.txt', say: 'name matches <code>*.txt</code>', fn: function (n) { return !n.dir && /\.txt$/.test(n.name); } },
  big: { label: 'size > 1000', say: 'a file larger than 1,000 bytes', fn: function (n) { return !n.dir && n.size > 1000; } },
  both: { label: '*.txt and > 1000', say: '<code>*.txt</code> <b>and</b> larger than 1,000 bytes', fn: function (n) { return !n.dir && /\.txt$/.test(n.name) && n.size > 1000; } }
};
DSA.viz('p42-find', function (body, k) {
  var T = P42.build(), start = T.byPath['/home/asha'], order = 'dfs', test = 'txt';
  var view = p42TreeView(k), chips = k.h('div'), vars = k.vars();
  var NODES = P42.preorder(start);
  function frames() {
    var out = [], todo = [start], seen = {}, matched = {}, num = {}, count = 0, t = P42_TESTS[test];
    function snap(cur, note) {
      var cls = {};
      NODES.forEach(function (n) { if (seen[n.id]) cls[n.id] = matched[n.id] ? 'path' : 'done'; });
      todo.forEach(function (n) { cls[n.id] = 'frontier'; });
      if (cur) cls[cur.id] = 'active';
      out.push({ cls: cls, todo: todo.slice(), num: Object.assign({}, num), matches: Object.keys(matched).length, note: note });
    }
    snap(null, 'Start: the ' + (order === 'dfs' ? '<b>stack</b>' : '<b>queue</b>') + ' holds only /home/asha. The test is: ' + t.say + '.');
    while (todo.length) {
      var n = order === 'dfs' ? todo.pop() : todo.shift();
      seen[n.id] = 1; num[n.id] = ++count;
      var ok = t.fn(n); if (ok) matched[n.id] = 1;
      var kids = n.dir ? n.kids.slice() : [];
      if (order === 'dfs') kids.reverse();
      kids.forEach(function (c) { todo.push(c); });
      var verb = order === 'dfs' ? 'Pop <b>' + n.name + '</b> off the top of the stack' : 'Take <b>' + n.name + '</b> from the front of the queue';
      var res = ok ? ' It passes the test: <b>a match</b>.' : n.dir ? ' A directory, so it fails the test.' : ' It fails the test (' + n.size.toLocaleString('en') + ' bytes).';
      var add = n.dir ? ' Its ' + n.kids.length + ' children go ' + (order === 'dfs' ? 'on the stack, in reverse, so <b>' + n.kids[0].name + '</b> comes off next: down this branch first.' : 'to the back of the queue, behind everything already waiting: this level first.') : '';
      snap(n, verb + ' (visit ' + count + ').' + res + add);
    }
    var m = NODES.filter(function (x) { return matched[x.id]; }).map(function (x) { return x.name; });
    var fin = {};
    NODES.forEach(function (x) { fin[x.id] = matched[x.id] ? 'path' : 'done'; });
    out.push({ cls: fin, todo: [], num: num, matches: m.length, note: '<b>Done: ' + count + ' visits, ' + m.length + ' match' + (m.length === 1 ? '' : 'es') + '</b> (' + (m.join(', ') || 'none') + '). ' + (order === 'dfs' ? 'Depth-first finished each branch before the next, like the output of <code>tree</code>. Switch to BFS: the same matches, visited level by level.' : 'Breadth-first visited all of /home/asha\u2019s children before any grandchild. Both orders visit every node once; only the order differs.') });
    return out;
  }
  function draw(f) {
    var right = {};
    NODES.forEach(function (n) { right[n.id] = n.dir ? 'dir' : n.size.toLocaleString('en') + ' B'; });
    var cls = Object.assign({}, f.cls);
    view.draw(NODES, { cls: cls, right: right, num: f.num, base: 2 });
    chips.textContent = '';
    var items = f.todo.map(function (n) { return { text: n.name, cls: 'frontier' }; });
    chips.appendChild(p42Chips(k, order === 'dfs' ? 'stack (top on the right)' : 'queue (front on the left)', items));
    vars.set({ order: order === 'dfs' ? 'depth-first' : 'breadth-first', test: P42_TESTS[test].label, visited: Object.keys(f.num).length + ' of ' + NODES.length, matches: f.matches });
  }
  var player = null;
  function run() { if (player) player.set(frames()); else player = k.player({ frames: frames(), interval: 1300, draw: draw }); }
  body.appendChild(k.tools(k.seg([['dfs', 'DFS (stack)'], ['bfs', 'BFS (queue)']], order, function (v) { order = v; run(); }, {
    name: 'DFS / BFS', help: 'Switches the walk: take from the back of the to-do list (a stack: depth-first) or from the front (a queue: breadth-first). The same loop does both. Watch the order numbers on the rows and the chips change.'
  }), k.seg(Object.keys(P42_TESTS).map(function (x) { return [x, P42_TESTS[x].label]; }), test, function (v) { test = v; run(); }, {
    name: 'Test', help: 'The predicate each visited node is checked against. The last one combines the first two with "and", as <code>extension("txt").and(largerThan(1000))</code> does in the Java code. Matches are marked \u201cvisited and matched\u201d.'
  })));
  body.appendChild(vars.el);
  body.appendChild(chips);
  body.appendChild(k.stage(view.el));
  body.appendChild(k.legend([['active', 'visiting now'], ['frontier', 'waiting in the stack or queue'], ['done', 'visited'], ['path', 'visited and matched']]));
  run();
});

/* ================= locking ================= */
DSA.viz('p42-lock', function (body, k) {
  var T1 = { id: 't1', name: 'T1: a to /y', short: 'T1' }, T2 = { id: 't2', name: 'T2: b to /x', short: 'T2' };
  var FLOWS = {
    any: { actors: [T1, { id: 'lx', name: 'lock /x' }, { id: 'ly', name: 'lock /y' }, T2],
      intro: 'One lock per directory. T1 moves /x/a into /y; T2 moves /y/b into /x. Each locks its source directory first, then the target.', msgs: [
      { from: 't1', to: 'lx', text: 'lock()', note: 'T1 locks its source, /x. Granted.' },
      { from: 't2', to: 'ly', text: 'lock()', note: 'At the same moment T2 locks its source, /y. Granted.' },
      { from: 't1', to: 'ly', text: 'lock(): waits', kind: 'async', note: 'T1 now needs /y, its target. T2 holds it, so T1 waits.' },
      { from: 't2', to: 'lx', text: 'lock(): waits', kind: 'async', note: 'T2 needs /x, its target. T1 holds it, so T2 waits.' },
      { from: 't1', to: 't1', text: 'waiting forever', note: '<b>Deadlock.</b> Each thread holds one lock and waits for the other\u2019s, and neither lets go. Every line of code is correct on its own; the order in which the two threads took the locks is the bug.' }
    ] },
    ordered: { actors: [T1, { id: 'lx', name: 'lock /x (id 7)', short: '/x (7)' }, { id: 'ly', name: 'lock /y (id 9)', short: '/y (9)' }, T2],
      intro: 'The same two moves, with one rule: always lock the directory with the smaller id first. /x has id 7, /y has id 9.', msgs: [
      { from: 't1', to: 'lx', text: 'lock()', note: 'T1 locks /x (id 7) first. Granted.' },
      { from: 't2', to: 'lx', text: 'lock(): waits', kind: 'async', note: 'T2\u2019s source is /y, but the rule says lower id first, so T2 also asks for /x. It is taken, so T2 waits while holding nothing.' },
      { from: 't1', to: 'ly', text: 'lock()', note: 'T1 locks /y. Free, because T2 holds nothing.' },
      { from: 't1', to: 't1', text: 'move a into /y', note: 'T1 has both directories and moves a.' },
      { from: 't1', to: 'ly', text: 'unlock()', note: 'T1 releases /y,' },
      { from: 't1', to: 'lx', text: 'unlock()', note: '\u2026 and /x.' },
      { from: 'lx', to: 't2', text: 'granted', kind: 'return', note: 'T2 gets /x.' },
      { from: 't2', to: 'ly', text: 'lock()', note: 'Then /y, and moves b into /x. Both moves are done. With one order for everyone, a thread never holds a later lock while waiting for an earlier one, so a cycle of waiting cannot form.' }
    ] },
    global: { actors: [T1, { id: 'g', name: 'one lock for the tree', short: 'tree lock' }, T2],
      intro: 'One lock for the whole tree (this page uses a read-write lock; moves take it alone).', msgs: [
      { from: 't1', to: 'g', text: 'writeLock()', note: 'T1 takes the tree lock. Granted.' },
      { from: 't2', to: 'g', text: 'writeLock(): waits', kind: 'async', note: 'T2 waits for the same lock. There is only one lock, so there is no order to get wrong.' },
      { from: 't1', to: 't1', text: 'move a into /y', note: 'T1 moves a. No one else can change the tree meanwhile, so the "not into itself" check and the move see the same tree.' },
      { from: 't1', to: 'g', text: 'unlock()', note: 'T1 releases it.' },
      { from: 'g', to: 't2', text: 'granted', kind: 'return', note: 'T2 gets the lock,' },
      { from: 't2', to: 't2', text: 'move b into /x', note: '\u2026 moves b, and releases. The cost: the two moves ran one after the other even though in-memory moves take microseconds, which is why this is a fine default.' }
    ] },
    handle: { actors: [{ id: 'w', name: 'Writer' }, { id: 'f', name: 'FileSystem' }, { id: 'm', name: 'Mover' }],
      intro: 'A different race: a writer appends to /m/one/logs/app.log while a mover moves the logs directory. Every call is locked; the question is what the writer holds between calls.', msgs: [
      { from: 'w', to: 'f', text: 'append(path, "x")', note: 'The writer appends by path. The path resolves; the append works.' },
      { from: 'm', to: 'f', text: 'mv(logs, /m/two)', note: 'Between the writer\u2019s calls, the mover moves logs to /m/two.' },
      { from: 'w', to: 'f', text: 'append(path, "x")', note: 'The writer appends with the same path.' },
      { from: 'f', to: 'w', text: 'ENOENT', kind: 'return', note: 'The path names nothing now. That is correct, but the writer has lost track of its file.' },
      { from: 'w', to: 'f', text: 'h = open(new path)', note: 'So the writer opens a <b>handle</b>: a reference to the File object itself.' },
      { from: 'm', to: 'f', text: 'mv(logs, /m/one)', note: 'The mover moves logs back.' },
      { from: 'w', to: 'f', text: 'h.append("x")', note: 'The append goes through the handle, straight to the File object, wherever it now lives.' },
      { from: 'f', to: 'w', text: 'ok', kind: 'return', note: 'It works. This is what a Unix file descriptor gives a program. The thread test does it 2,000 times with 4 writers while the directory keeps moving, and no character is lost.' }
    ] }
  };
  var key = 'any', stage = k.stage(), seq = null;
  function build(kk) {
    stage.textContent = '';
    var ms = FLOWS[kk].msgs.map(function (m, i, a) { // a call with no reply draws as a plain arrow, so no activation bar is left open
      var nx = a[i + 1], replied = nx && nx.kind === 'return' && nx.from === m.to;
      return !m.kind && m.from !== m.to && !replied ? Object.assign({}, m, { kind: 'async' }) : m;
    });
    seq = k.sequence({ actors: FLOWS[kk].actors, messages: ms, label: 'locking: ' + kk });
    stage.appendChild(seq.el);
    return [{ i: -1, note: FLOWS[kk].intro + ' Press Play, or step with the arrows.' }].concat(FLOWS[kk].msgs.map(function (m, i) { return { i: i, note: m.note }; }));
  }
  body.appendChild(k.tools(k.seg([['any', 'Any order'], ['ordered', 'Id order'], ['global', 'One lock'], ['handle', 'Path or handle']], key, function (v) { key = v; player.set(build(v)); }, {
    name: 'Scheme',
    help: 'Picks how the two moves are locked: a lock per directory taken in any order (deadlock), the same locks always in id order, or one lock for the whole tree. "Path or handle" shows a write racing a move, with a path and then with a handle.'
  })));
  body.appendChild(stage);
  var player = k.player({ frames: build(key), interval: 1700, draw: function (f) { seq.show(f.i); } });
});

/* ================= extensions ================= */
DSA.viz('p42-ext', function (body, k) {
  var CORE = ['FS', 'Session', 'Node', 'File', 'Directory'];
  var EXT = ['Symlink', 'Version', 'Quota', 'Handle'];
  var classes = p42Classes(false).concat([
    { id: 'Symlink', name: 'Symlink', fields: ['- target: String'], methods: ['+ size()'], x: 220, y: 540 },
    { id: 'Version', name: 'Version', kind: 'record', fields: ['text, time'], x: 80, y: 570 },
    { id: 'Quota', name: 'Quota', fields: ['- limit: long'], x: 360, y: 570 },
    { id: 'Handle', name: 'Handle', fields: ['- file: File', '- position'], methods: ['+ append(s)', '+ close()'], x: 220, y: 680 }
  ]);
  var rels = p42Rels().concat([
    { from: 'Symlink', to: 'Node', type: 'inherits', via: 'straight' },
    { from: 'File', to: 'Version', type: 'composition', label: 'versions', toMult: '*' },
    { from: 'Directory', to: 'Quota', type: 'association', directed: true },
    { from: 'Handle', to: 'File', type: 'association', directed: true }
  ]);
  var cd = k.classDiagram({ label: 'file system classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CASES = {
    now: { changed: [], added: [], say: '<b>Today:</b> five classes. Pick an extension to see which of them change and what is new.' },
    symlink: { changed: ['Node', 'Session'], added: ['Symlink'], say: '<b>Symbolic links.</b> A new kind of Node, <b>Symlink</b>, that stores a path. Node\u2019s <code>permits</code> list grows, and the compiler then flags every <code>switch</code> that must handle it. <b>Session</b>\u2019s resolver follows links and counts them, failing with ELOOP past a limit (Linux uses 40); <code>find</code> and <code>rm -r</code> do not follow them by default. File and Directory do not change.' },
    hard: { changed: ['File', 'Session', 'Node'], added: [], say: '<b>Hard links.</b> No new class, but a deep change: a <b>File</b> can now have several parents, so it keeps a link count instead of one parent, and its name lives only in each directory\u2019s map. <b>Session</b>\u2019s <code>rm</code> removes one name and frees the file at count 0; <code>du</code> counts each file once. Hard links to directories stay refused, so the tree stays a tree.' },
    versions: { changed: ['File'], added: ['Version'], say: '<b>Versions.</b> <b>File</b> keeps a list of immutable <b>Version</b> records, and a write appends one instead of overwriting. Reading an old version is a lookup. For snapshots of a whole tree, unchanged nodes are shared and a change copies only its path to the root.' },
    quota: { changed: ['Directory', 'Session'], added: ['Quota'], say: '<b>Quotas.</b> A <b>Quota</b> hangs on a directory. Every write must know the size above it before it changes anything, so <b>Directory</b> keeps the running total, and <b>Session</b> walks up the chain and refuses with a quota error before applying the write.' },
    handles: { changed: ['File', 'Session', 'FS'], added: ['Handle'], say: '<b>File handles.</b> <code>open</code> returns a <b>Handle</b> holding the File object, a position and a mode. <b>FileSystem</b> keeps a table of open handles; <b>File</b> counts them, so <code>rm</code> of an open file removes the name and keeps the data until the last <code>close()</code>.' }
  };
  var note = p42Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['symlink', 'Symlinks'], ['hard', 'Hard links'], ['versions', 'Versions'], ['quota', 'Quotas'], ['handles', 'Handles']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. Purple classes must change, green ones are new, and faded ones are untouched.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
