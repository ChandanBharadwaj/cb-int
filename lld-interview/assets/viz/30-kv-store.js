/* Widgets for pages/30-kv-store.html
   p30-classes    the class diagram of the store (k.classDiagram); tap a class for its job
   p30-console    a command console: type or tap SET / GET / DELETE / BEGIN / ROLLBACK / COMMIT, or step
                  through the classic script; shows the committed store, the stack of open transactions
                  (write-sets, or undo logs in the undo-log design) and where each GET found its value.
                  Same rules as StoreConsole and UndoLogDb in code/30-kv-store/KVStore.java
   p30-flows      five flows as sequence diagrams (k.sequence + k.player): set and get, a two-key
                  transaction, a rollback, nested BEGIN / ROLLBACK, a snapshot while a writer continues
   p30-states     a transaction's life (k.stateMachine + k.stateButtons): Active, Nested (one level drawn),
                  Committed, Rolled back, Aborted when another client changed a key it read
   p30-isolation  two clients, one in a transaction (k.player): who sees which value, and the optimistic
                  version check at COMMIT (or no check: a lost update); frames come from running the steps
   p30-cow        a backup snapshot while a writer moves money: copy-on-write versions keep the old values
                  for the snapshot (and are dropped when nobody needs them), or overwrite in place and
                  watch the backup's total go wrong
   p30-ext        the class diagram with "what changes?" for five extensions */

(function () {
  if (document.getElementById('p30-style')) return;
  var st = document.createElement('style');
  st.id = 'p30-style';
  st.textContent =
    '.p30-lbl{fill:var(--text-soft);font:700 13px var(--sans)}' +
    '.p30-key{fill:var(--text);font:800 16px var(--mono)}' +
    '.p30-val{fill:var(--text);font:700 15px var(--mono)}' +
    '.p30-seq{fill:var(--text-soft);font:600 12px var(--mono)}' +
    '.p30-ver{fill:var(--bg-card);stroke:var(--border-strong);stroke-width:1.5}' +
    '.p30-ver.head{fill:color-mix(in srgb,var(--v-active) 16%,var(--bg-card));stroke:var(--v-active)}' +
    '.p30-ver.snap{stroke:var(--v-path);stroke-width:3.2}' +
    '.p30-ver.freed{fill:none;stroke:var(--text-soft);stroke-dasharray:4 3}' +
    '.p30-ghost{opacity:.45}' +
    '.p30-link{stroke:var(--text-soft);stroke-width:1.6;fill:none}' +
    '.p30-snapmark{fill:var(--v-path);font:800 12px var(--sans)}' +
    '.p30-readmark{fill:var(--v-done);font:800 12px var(--sans)}' +
    /* console */
    '.p30-con{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:6px 0}' +
    '@media (max-width:560px){.p30-con{grid-template-columns:1fr}}' +
    '.p30-panel{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--bg-card);min-width:0}' +
    '.p30-panel h5{margin:0 0 6px;font:700 12px var(--sans);text-transform:uppercase;letter-spacing:.04em;color:var(--text-soft)}' +
    '.p30-chips{display:flex;flex-wrap:wrap;gap:6px}' +
    '.p30-chip{font:700 14px var(--mono);padding:3px 8px;border-radius:7px;border:1px solid var(--border-strong);background:var(--bg-inset);color:var(--text)}' +
    '.p30-chip.hit{border-color:var(--v-done);background:color-mix(in srgb,var(--v-done) 22%,var(--bg-card))}' +
    '.p30-chip.chg{border-color:var(--v-active);background:color-mix(in srgb,var(--v-active) 16%,var(--bg-card))}' +
    '.p30-chip.del{text-decoration:line-through;opacity:.8}' +
    '.p30-empty{color:var(--text-soft);font:italic 13px var(--sans)}' +
    '.p30-level{border:1px solid var(--border-strong);border-radius:8px;padding:6px 8px;margin-top:6px;background:var(--bg-inset)}' +
    '.p30-level.top{border-color:var(--v-active);border-width:2px}' +
    '.p30-level .lv{font:700 12px var(--sans);color:var(--text-soft);margin-bottom:4px}' +
    '.p30-out{font:600 13.5px var(--mono);color:var(--text);margin:0;padding:6px 10px;border-radius:8px;background:var(--bg-inset);border:1px solid var(--border);min-height:3.2em;overflow-wrap:anywhere}' +
    '.p30-out div{padding:1px 0}' +
    '.p30-out .in{color:var(--text-soft)}' +
    '.p30-out .last{color:var(--v-active);font-weight:800}' +
    '.p30-out .err{color:var(--v-bad)}' +
    /* isolation */
    '.p30-iso{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin:6px 0}' +
    '.p30-col{border:1px solid var(--border);border-radius:10px;padding:6px 7px;background:var(--bg-card);min-width:0;font:600 13px var(--sans);color:var(--text)}' +
    '.p30-col.on{border-color:var(--v-active);box-shadow:0 0 0 1px var(--v-active) inset}' +
    '.p30-col h5{margin:0 0 4px;font:800 13px var(--sans);color:var(--text)}' +
    '.p30-col .r{margin:3px 0;overflow-wrap:anywhere}' +
    '.p30-col .t{font:700 11.5px var(--sans);color:var(--text-soft);text-transform:uppercase;letter-spacing:.03em;margin-top:6px}' +
    '.p30-col code{font:700 13px var(--mono)}' +
    '.p30-col .bad{color:var(--v-bad);font-weight:800}' +
    '.p30-col .ok{color:var(--v-done);font-weight:800}' +
    '.p30-col .sees{display:inline-block;margin-top:4px;padding:2px 6px;border-radius:6px;background:color-mix(in srgb,var(--v-frontier) 22%,var(--bg-card));font:700 13px var(--mono)}';
  document.head.appendChild(st);
})();

function p30Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p30Text(k, parent, cls, x, y, s, anchor) {
  var t = k.s('text', { class: cls, x: x, y: y, 'text-anchor': anchor || 'middle', 'dominant-baseline': 'central' });
  t.textContent = s; parent.appendChild(t); return t;
}
function p30Esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

/* ================= class diagrams ================= */
var P30_ROLE = {
  Store: ['Store', 'The interface callers see: <code>get</code>, <code>set(key, value, ttl)</code>, <code>delete</code>, <code>expire</code>, <code>begin()</code> for a transaction and <code>snapshot()</code> for a read-only view. Callers never touch versions or locks.', ['Mem']],
  Mem: ['MemoryStore', 'Holds a <code>ConcurrentHashMap</code> from key to its newest <b>Version</b>, a <b>read-write lock</b> (short reads share it; a commit takes it alone), the last commit number, and the commit numbers that open snapshots and transactions read at. It validates and applies commits, writes the log first, and drops old versions nobody needs. It also takes a <b>Clock</b> (not drawn), so tests can move time.', ['Store', 'Log', 'Expiry', 'Version', 'Tx']],
  Log: ['AppendOnlyLog', 'Where the <b>write-ahead log</b> goes: one record per committed transaction, written before the change is applied. <code>NoLog</code> is the null object for a store that keeps nothing on disk.', ['Mem', 'Crc']],
  Crc: ['ChecksumLog', 'A <b>decorator</b>: it wraps another log, puts a CRC32 in front of each record, and when reading stops at the first record whose checksum does not match: the half-written last record after a crash.', ['Log']],
  Tx: ['Transaction', 'A <b>stack of write-sets</b>, one per BEGIN, and a <b>read set</b>: for each key read from the store, the version it saw. GET looks in its own write-sets first. COMMIT of an inner level merges into the level below; COMMIT of the outermost level asks the store to check the read set and apply the writes.', ['Mem', 'Cmd']],
  Expiry: ['ExpiryPolicy', 'A <b>strategy</b>: the deadline a SET gets. <code>explicitOnly()</code> uses the TTL the caller gave; <code>defaultTtl(30 s)</code> gives every key one, as a session store wants.', ['Mem']],
  Cmd: ['Command', 'One write as an object: <code>SetCmd(key, value, ttl)</code> or <code>DeleteCmd(key)</code> (a sealed interface). <code>applyTo(map)</code> returns the command that undoes it. Transactions keep them in write-sets; the log records them.', ['Tx', 'Undo']],
  Version: ['Version', 'An <b>immutable</b> record: value (null for a deletion), expiry deadline, the commit number that made it, and a link to the <b>older</b> version. A write puts a new one in front, so a reader holding an old one is never disturbed.', ['Mem', 'Snap']],
  Undo: ['UndoLogDb', 'The classic single-client design, kept to compare: writes change the map at once, and each open transaction keeps an <b>undo log</b> of the commands that reverse them. Same outputs as the real store for one client.', ['Cmd']],
  Snap: ['Snapshot', 'A <b>memento</b>: "the store as of commit 9, at time t". Reads walk each key\'s versions to the newest one at or before 9, without a lock. <code>save()</code> writes it out for a backup; <code>close()</code> lets old versions go.', ['Version']]
};
var P30_POS = {
  Store: [90, 40], Expiry: [335, 40],
  Mem: [90, 150], Log: [335, 150],
  Version: [90, 260], Crc: [335, 260],
  Snap: [90, 370], Tx: [335, 370],
  Undo: [90, 480], Cmd: [335, 480]
};
function p30Cls(pos, id, name, kind, fields, methods) {
  var p = pos[id];
  return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] };
}

DSA.viz('p30-classes', function (body, k) {
  var P = P30_POS;
  var classes = [
    p30Cls(P, 'Store', 'Store', 'interface', null, ['+ get(key)', '+ set(key, v, ttl)', '+ begin(): Transaction']),
    p30Cls(P, 'Log', 'AppendOnlyLog', 'interface', null, ['+ append(record)', '+ readAll()']),
    p30Cls(P, 'Mem', 'MemoryStore', null, ['- data: Map<key, Version>', '- lock: ReadWriteLock'], ['+ commit(reads, writes)']),
    p30Cls(P, 'Crc', 'ChecksumLog', null, ['- inner: AppendOnlyLog']),
    p30Cls(P, 'Tx', 'Transaction', null, ['- levels: Stack<WriteSet>', '- reads: Map<key, seq>'], ['+ commit(), rollback()']),
    p30Cls(P, 'Expiry', 'ExpiryPolicy', 'interface', null, ['+ deadline(cmd, now)']),
    p30Cls(P, 'Cmd', 'Command', 'interface', null, ['+ applyTo(map): undo']),
    p30Cls(P, 'Version', 'Version', 'record', ['value, expiresAt, seq', 'older: Version']),
    p30Cls(P, 'Undo', 'UndoLogDb', null, ['- undo: Stack<List<Cmd>>']),
    p30Cls(P, 'Snap', 'Snapshot', null, ['- seq, takenAt'], ['+ get(key)', '+ save()'])
  ];
  var rels = [
    { from: 'Mem', to: 'Store', type: 'implements' },
    { from: 'Mem', to: 'Log', type: 'association', directed: true },
    { from: 'Crc', to: 'Log', type: 'implements' },
    { from: 'Mem', to: 'Expiry', type: 'association', directed: true },
    { from: 'Mem', to: 'Version', type: 'composition', toMult: '*' },
    { from: 'Tx', to: 'Mem', type: 'association', directed: true },
    { from: 'Tx', to: 'Cmd', type: 'composition', toMult: '*' },
    { from: 'Snap', to: 'Version', type: 'dependency' },
    { from: 'Undo', to: 'Cmd', type: 'dependency' }
  ];
  var cd = k.classDiagram({ label: 'key-value store classes', classes: classes, relations: rels, maxBox: 210 });
  var note = p30Note(k);
  cd.onClass(function (id) {
    var r = P30_ROLE[id], m = {};
    Object.keys(P30_ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what the class is responsible for. On a phone the boxes show names only; the members are in the caption and on hover.', null);
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  cd.set({});
  note.say('Ten classes. Top: <b>MemoryStore</b> implements the <b>Store</b> interface, asks an <b>ExpiryPolicy</b> for deadlines and writes each commit to an <b>AppendOnlyLog</b> first (<b>ChecksumLog</b> decorates it). Left: the store keeps a chain of <b>Version</b>s per key, which a <b>Snapshot</b> reads. Right: a <b>Transaction</b> collects <b>Command</b>s and commits them through the store; <b>UndoLogDb</b> reuses the commands for the classic single-client design. Tap a class.');
});

DSA.viz('p30-ext', function (body, k) {
  var POS = {
    Evict: [90, 40], Replica: [335, 40],
    Mem: [90, 150], Log: [335, 150],
    Version: [90, 260], Value: [355, 260],
    Snap: [90, 370], Tx: [335, 370],
    Job: [90, 480], Cmd: [335, 480],
    Cas: [335, 590]
  };
  var classes = [
    p30Cls(POS, 'Evict', 'EvictionPolicy', 'interface', null, ['+ victim(): key']),
    p30Cls(POS, 'Log', 'AppendOnlyLog', 'interface', null, ['+ append(record)']),
    p30Cls(POS, 'Mem', 'MemoryStore', null, ['- data, lock, seq'], ['+ commit(reads, writes)']),
    p30Cls(POS, 'Replica', 'Replica', null, ['- appliedUpTo: seq']),
    p30Cls(POS, 'Tx', 'Transaction', null, ['- levels, reads'], ['+ commit()']),
    p30Cls(POS, 'Value', 'Value', 'interface', null, ['Str, List, Set, Counter']),
    p30Cls(POS, 'Cmd', 'Command', 'interface', null, ['+ applyTo(map): undo']),
    p30Cls(POS, 'Version', 'Version', 'record', ['value, expiresAt, seq']),
    p30Cls(POS, 'Cas', 'CompareAndSet', 'record', ['key, expected, value']),
    p30Cls(POS, 'Snap', 'Snapshot', null, ['- seq'], ['+ save()']),
    p30Cls(POS, 'Job', 'SnapshotJob', null, ['- every: Duration'])
  ];
  var rels = [
    { from: 'Mem', to: 'Evict', type: 'association', directed: true },
    { from: 'Mem', to: 'Log', type: 'association', directed: true },
    { from: 'Replica', to: 'Log', type: 'dependency' },
    { from: 'Tx', to: 'Mem', type: 'association', directed: true },
    { from: 'Tx', to: 'Cmd', type: 'composition', toMult: '*' },
    { from: 'Mem', to: 'Version', type: 'composition', toMult: '*' },
    { from: 'Version', to: 'Value', type: 'composition' },
    { from: 'Cas', to: 'Cmd', type: 'implements' },
    { from: 'Snap', to: 'Version', type: 'dependency' },
    { from: 'Job', to: 'Snap', type: 'dependency' }
  ];
  var cd = k.classDiagram({ label: 'store classes with extensions', classes: classes, relations: rels, maxBox: 210 });
  var CORE = ['Log', 'Mem', 'Tx', 'Cmd', 'Version', 'Snap'], EXT = ['Evict', 'Replica', 'Value', 'Cas', 'Job'];
  var CASES = {
    now: { changed: [], added: [], say: 'The core: the store, transactions and their commands, versions, snapshots and the log. Pick an extension: purple boxes must change, green boxes are new, faded boxes stay as they are.' },
    persist: { changed: ['Mem', 'Log'], added: ['Job'], say: '<b>Persistence: log plus periodic snapshot.</b> New: <b>SnapshotJob</b>, which every few minutes takes a snapshot, writes it to a file and then cuts the log records it covers. Changed: <b>AppendOnlyLog</b> becomes a real file with a rule for when to force it to disk (every record, every second, or leave it to the OS); <b>MemoryStore</b> gains <code>recover()</code>: load the newest snapshot, replay the log after it. Transactions and commands do not change: the log already holds one record per commit.' },
    evict: { changed: ['Mem'], added: ['Evict'], say: '<b>A memory limit.</b> New: <b>EvictionPolicy</b> (LRU, LFU: the strategies of page 26). Changed: <b>MemoryStore</b> counts the bytes of keys and values and, before a commit would pass the limit, asks the policy for a victim and deletes it as if a client had. One question to settle: an evicted key that a running transaction read now counts as changed, so that transaction will conflict. Nothing else changes.' },
    types: { changed: ['Version', 'Cmd'], added: ['Value'], say: '<b>Data types: lists, sets, counters.</b> New: <b>Value</b>, a sealed family (string, list, set, counter). Changed: <b>Version</b> holds a Value instead of a String, and <b>Command</b> gains kinds such as <code>Incr</code>, <code>LPush</code>, <code>SAdd</code>, each applied to the value inside the commit lock, so <code>INCR</code> is atomic with no transaction around it. Lists and sets must be immutable values (a new list per change), or a snapshot would see them change.' },
    cas: { changed: ['Tx'], added: ['Cas'], say: '<b>WATCH and compare-and-set.</b> <b>Transaction</b> gains <code>watch(keys)</code>: it adds keys to the read set without reading them, so the commit fails if any changed (what Redis <code>WATCH</code> does). New: <b>CompareAndSet</b>, a command that writes only if the key still holds an expected value, checked inside the commit lock: one key, no transaction needed. The store\'s validation code is reused.' },
    repl: { changed: ['Log'], added: ['Replica'], say: '<b>Replication.</b> New: <b>Replica</b>, another process that reads the leader\'s log records in order and applies them, remembering the last commit number applied. Changed: <b>AppendOnlyLog</b> must keep records until every replica has them. Then come the hard questions: does a commit wait for a replica, what happens when the leader dies, can a replica serve reads. That is the distributed design: name it and hand over to system design.' }
  };
  var note = p30Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['persist', 'Persistence'], ['evict', 'Memory limit'], ['types', 'Data types'], ['cas', 'WATCH / CAS'], ['repl', 'Replication']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});

/* ================= the command console ================= */
/* Same rules as StoreConsole (write-sets) and UndoLogDb (undo logs) in KVStore.java. */
var P30_SCRIPT = ['SET a 10', 'BEGIN', 'SET a 20', 'GET a', 'BEGIN', 'SET a 30', 'DELETE b', 'GET a', 'ROLLBACK', 'GET a',
  'COMMIT', 'GET a', 'ROLLBACK', 'BEGIN', 'SET x 1', 'BEGIN', 'SET y 2', 'COMMIT', 'GET y', 'ROLLBACK', 'GET x', 'GET y',
  'BEGIN', 'DELETE a', 'GET a', 'COMMIT', 'GET a'];
var P30_EXPECT = ['OK', 'OK', 'OK', '20', 'OK', 'OK', '0', '30', 'OK', '20', 'OK', '20', 'NO TRANSACTION', 'OK', 'OK', 'OK', 'OK', 'OK', '2',
  'OK', '(nil)', '(nil)', 'OK', '1', '(nil)', 'OK', '(nil)'];

function p30Db(mode) {
  var store = {}, levels = [];          // write-set mode: levels of {key: value | null}; undo mode: levels of [undo commands]
  function lookup(key) {                // write-set: newest level first, then the store
    for (var i = levels.length - 1; i >= 0; i--) if (Object.prototype.hasOwnProperty.call(levels[i], key)) return { v: levels[i][key], from: i + 1 };
    return { v: Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null, from: 0 };
  }
  function applyUndo(u) { if (u.op === 'SET') store[u.key] = u.val; else delete store[u.key]; }
  function write(key, val) {            // val null = delete
    if (mode === 'ws' && levels.length) { levels[levels.length - 1][key] = val; return; }
    var had = Object.prototype.hasOwnProperty.call(store, key), old = store[key];
    if (val === null) delete store[key]; else store[key] = val;
    if (mode === 'undo' && levels.length) levels[levels.length - 1].push(had ? { op: 'SET', key: key, val: old } : { op: 'DELETE', key: key });
  }
  return {
    mode: mode, store: store, levels: levels,
    run: function (line) {
      var p = String(line).trim().split(/\s+/), cmd = (p[0] || '').toUpperCase(), r;
      if (cmd === 'SET' && p.length === 3) { write(p[1], p[2]); return { out: 'OK', key: p[1], kind: 'set' }; }
      if (cmd === 'GET' && p.length === 2) {
        r = mode === 'ws' ? lookup(p[1]) : { v: Object.prototype.hasOwnProperty.call(store, p[1]) ? store[p[1]] : null, from: 0 };
        return { out: r.v === null ? '(nil)' : r.v, key: p[1], from: r.from, kind: 'get' };
      }
      if (cmd === 'DELETE' && p.length === 2) {
        var had = (mode === 'ws' ? lookup(p[1]).v : (Object.prototype.hasOwnProperty.call(store, p[1]) ? store[p[1]] : null)) !== null;
        write(p[1], null);
        return { out: had ? '1' : '0', key: p[1], kind: 'del' };
      }
      if (cmd === 'BEGIN' && p.length === 1) { levels.push(mode === 'ws' ? {} : []); return { out: 'OK', kind: 'begin' }; }
      if ((cmd === 'ROLLBACK' || cmd === 'COMMIT') && p.length === 1) {
        if (!levels.length) return { out: 'NO TRANSACTION', kind: 'none' };
        var top = levels.pop();
        if (cmd === 'ROLLBACK') {
          if (mode === 'undo') for (var i = top.length - 1; i >= 0; i--) applyUndo(top[i]);
          return { out: 'OK', kind: 'rollback', n: mode === 'ws' ? Object.keys(top).length : top.length };
        }
        if (mode === 'ws') {
          var dst = levels.length ? levels[levels.length - 1] : null;
          Object.keys(top).forEach(function (key) { if (dst) dst[key] = top[key]; else if (top[key] === null) delete store[key]; else store[key] = top[key]; });
          return { out: 'OK', kind: dst ? 'merge' : 'commit', n: Object.keys(top).length };
        }
        if (levels.length) Array.prototype.push.apply(levels[levels.length - 1], top);
        return { out: 'OK', kind: levels.length ? 'merge' : 'commit', n: top.length };
      }
      return { out: 'ERR', kind: 'err' };
    }
  };
}

DSA.viz('p30-console', function (body, k) {
  var mode = 'ws', db, hist, scriptAt, lastKey, lastRes;
  function reset() { db = p30Db(mode); hist = []; scriptAt = 0; lastKey = null; lastRes = null; }
  var storeEl = k.h('div', { class: 'p30-chips' }), stackEl = k.h('div'), outEl = k.h('div', { class: 'p30-out', 'aria-live': 'polite' });
  var vars = k.vars(), note = p30Note(k);
  var storePanel = k.h('div', { class: 'p30-panel' }, k.h('h5', { text: 'Store (committed)' }), storeEl);
  var stackPanel = k.h('div', { class: 'p30-panel' }, k.h('h5', { text: 'Open transactions, top first' }), stackEl);

  function chip(text, cls) { return k.h('span', { class: 'p30-chip' + (cls ? ' ' + cls : ''), text: text }); }
  function explainRes(line, r) {
    var w = mode === 'ws';
    switch (r.kind) {
      case 'set': return db.levels.length ? (w ? 'The write goes into the <b>top write-set</b> (level ' + db.levels.length + '). The store does not change, so no other client can see it yet.' : 'The store changes <b>at once</b>, and level ' + db.levels.length + '\'s undo log records how to put the old value back.') : 'No transaction is open, so the write goes straight to the store: an auto-commit.';
      case 'del': return (r.out === '1' ? 'The key existed, so DELETE answers 1. ' : 'The key did not exist, so DELETE answers 0. ') + (db.levels.length ? (w ? 'The write-set records a <b>deletion</b> (a tombstone), which hides the key from this transaction\'s own reads.' : 'The undo log records how to bring the key back.') : 'No transaction is open, so the store changes at once.');
      case 'get': return w ? (r.from ? 'Found in the write-set of <b>level ' + r.from + '</b>: a transaction sees its own writes, newest level first.' : (db.levels.length ? 'No open level has written <code>' + p30Esc(r.key) + '</code>, so the value comes from the <b>store</b>.' : 'Read from the store.')) : 'Read from the store, which already holds every uncommitted write in this design.';
      case 'begin': return 'Level ' + db.levels.length + ' is open. ' + (w ? 'It starts with an empty write-set on top of the stack.' : 'It starts with an empty undo log.');
      case 'rollback': return 'The top level is gone. ' + (w ? 'Its write-set (' + r.n + ' entr' + (r.n === 1 ? 'y' : 'ies') + ') is thrown away; nothing else had to change.' : 'Its ' + r.n + ' undo command' + (r.n === 1 ? '' : 's') + ' ran newest first, putting the store back.');
      case 'merge': return 'An inner COMMIT is not final: ' + (w ? 'its writes merge into the level below' : 'its undo commands move to the level below') + ', so an outer ROLLBACK still removes them.';
      case 'commit': return w ? 'The outermost COMMIT applies the write-set to the store in one step. Only now can other clients see the changes.' : 'The outermost COMMIT throws the undo log away: the store already holds the changes.';
      case 'none': return 'ROLLBACK and COMMIT need an open transaction.';
      default: return 'Unknown command. Use <code>SET k v</code>, <code>GET k</code>, <code>DELETE k</code>, <code>BEGIN</code>, <code>ROLLBACK</code> or <code>COMMIT</code>.';
    }
  }
  function draw() {
    storeEl.textContent = '';
    var keys = Object.keys(db.store).sort();
    if (!keys.length) storeEl.appendChild(k.h('span', { class: 'p30-empty', text: 'empty' }));
    keys.forEach(function (key) {
      var cls = lastKey === key && lastRes && ((lastRes.kind === 'get' && !lastRes.from) || (mode === 'undo' && /set|del/.test(lastRes.kind)) || !db.levels.length && /set|del/.test(lastRes.kind)) ? (lastRes.kind === 'get' ? 'hit' : 'chg') : '';
      storeEl.appendChild(chip(key + ' = ' + db.store[key], cls));
    });
    stackEl.textContent = '';
    if (!db.levels.length) stackEl.appendChild(k.h('span', { class: 'p30-empty', text: 'none: writes are auto-committed' }));
    for (var i = db.levels.length - 1; i >= 0; i--) {
      var lv = db.levels[i], row = k.h('div', { class: 'p30-chips' }), n = 0;
      if (mode === 'ws') {
        Object.keys(lv).forEach(function (key) {
          n++;
          var hit = lastKey === key && lastRes && ((lastRes.kind === 'get' && lastRes.from === i + 1) || (/set|del/.test(lastRes.kind) && i === db.levels.length - 1));
          row.appendChild(chip(lv[key] === null ? key + ' deleted' : key + ' ← ' + lv[key], (lv[key] === null ? 'del ' : '') + (hit ? (lastRes.kind === 'get' ? 'hit' : 'chg') : '')));
        });
      } else {
        lv.forEach(function (u, j) { n++; row.appendChild(chip(u.op === 'SET' ? 'undo: SET ' + u.key + ' ' + u.val : 'undo: DELETE ' + u.key, i === db.levels.length - 1 && j === lv.length - 1 && lastRes && /set|del/.test(lastRes.kind) ? 'chg' : '')); });
      }
      if (!n) row.appendChild(k.h('span', { class: 'p30-empty', text: mode === 'ws' ? 'empty write-set' : 'empty undo log' }));
      stackEl.appendChild(k.h('div', { class: 'p30-level' + (i === db.levels.length - 1 ? ' top' : '') }, k.h('div', { class: 'lv', text: 'Level ' + (i + 1) + (mode === 'ws' ? ': write-set' : ': undo log') }), row));
    }
    outEl.textContent = '';
    if (!hist.length) outEl.appendChild(k.h('div', { class: 'in', text: 'Type a command or tap one. The output appears here.' }));
    hist.slice(-5).forEach(function (h, idx, arr) {
      var last = idx === arr.length - 1;
      outEl.appendChild(k.h('div', { class: last ? 'last' : '' }, k.h('span', { class: 'in', text: '> ' + h.line + '   ' }), k.h('span', { class: h.res.kind === 'err' || h.res.kind === 'none' ? 'err' : '', text: h.res.out + (h.res.kind === 'get' && mode === 'ws' && db && h.res.from ? '  (level ' + h.res.from + ')' : '') })));
    });
    vars.set({ design: mode === 'ws' ? 'write-sets' : 'undo logs', 'open levels': db.levels.length, 'script line': scriptAt < P30_SCRIPT.length ? (scriptAt + 1) + ' / ' + P30_SCRIPT.length : 'done' });
    scriptBtn.textContent = scriptAt < P30_SCRIPT.length ? 'Script: ' + P30_SCRIPT[scriptAt] + ' ▸' : 'Script done';
    scriptBtn.disabled = scriptAt >= P30_SCRIPT.length;
  }
  function exec(line, fromScript) {
    var res = db.run(line);
    hist.push({ line: line, res: res });
    lastKey = res.key || null; lastRes = res;
    var said = '<code>' + p30Esc(line) + '</code> → <b>' + p30Esc(res.out) + '</b>. ' + explainRes(line, res);
    if (fromScript) {
      var want = P30_EXPECT[scriptAt];
      said += ' <i>Script line ' + (scriptAt + 1) + ': expected ' + p30Esc(want) + (want === res.out ? ', and that is what both designs print.' : ', but got ' + p30Esc(res.out) + ' because you typed other commands in between. Press Reset to run the script cleanly.') + '</i>';
      scriptAt++;
    }
    draw();
    note.say(said);
    return res;
  }
  var field = k.input({ label: 'Command', placeholder: 'SET a 10', width: 200, name: 'Command',
    help: 'Type one command and press Enter: SET key value, GET key, DELETE key, BEGIN, ROLLBACK or COMMIT. The panels update, the output shows the answer, and the caption says where the value came from and why.',
    on: function (v, inp) {
      if (!String(v).trim()) return;
      var res = exec(v, false);
      field.bad(res.kind === 'err');
      if (res.kind !== 'err') inp.value = '';
    } });
  var quick = k.h('div', { class: 'viz-tools' });
  ['SET a 10', 'SET a 20', 'SET b 5', 'GET a', 'DELETE a', 'BEGIN', 'ROLLBACK', 'COMMIT'].forEach(function (c) {
    quick.appendChild(k.h('button', { type: 'button', class: 'viz-btn', text: c, onclick: function () { field.bad(false); exec(c, false); } }));
  });
  k.explain('Command buttons', 'Each button runs that command, the same as typing it. Try BEGIN, SET a 20, BEGIN, SET a 30, GET a, ROLLBACK, GET a: each GET reads the newest level that wrote the key.', quick);
  var scriptBtn = k.button('Script', function () { if (scriptAt < P30_SCRIPT.length) exec(P30_SCRIPT[scriptAt], true); }, 'primary',
    'Runs the next line of the classic interview script (the one in KVStore.java), and checks the answer against the expected output. Step through all 27 lines in both designs: the outputs are the same.');
  k.explain(scriptBtn.textContent.trim(), null);
  var seg = k.seg([['ws', 'Write-sets (deferred)'], ['undo', 'Undo log (in place)']], mode, function (v) { mode = v; reset(); draw(); note.say(v === 'ws' ? '<b>Write-sets.</b> Writes inside a transaction wait in the top write-set; the store changes only at the outermost COMMIT. ROLLBACK throws a write-set away.' : '<b>Undo log.</b> Writes change the store at once; each open level records the command that reverses each write. ROLLBACK runs them backwards. Other clients would see uncommitted values, so this design fits one client.'); }, {
    name: 'Design',
    help: 'Switches between the two ways to build transactions and starts again. Write-sets keep uncommitted writes away from the store; an undo log changes the store at once and remembers how to reverse it. The outputs are the same; what the panels hold is not.'
  });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(field, scriptBtn, k.button('Reset', function () { reset(); field.bad(false); draw(); note.say('Empty store, no open transaction.'); })));
  body.appendChild(quick);
  body.appendChild(k.h('div', { class: 'p30-con' }, storePanel, stackPanel));
  body.appendChild(outEl);
  body.appendChild(vars.el);
  body.appendChild(note);
  reset();
  /* start part-way into the script so the first screen shows two open levels */
  for (var i = 0; i < 7; i++) exec(P30_SCRIPT[i], true);
});

/* ================= flows ================= */
DSA.viz('p30-flows', function (body, k) {
  var FLOWS = {
    setget: { actors: [{ id: 'a', name: 'Client app', short: 'App' }, { id: 's', name: 'MemoryStore', short: 'Store' }, { id: 't', name: 'Transaction', short: 'Tx' }, { id: 'l', name: 'AppendOnlyLog', short: 'Log' }, { id: 'm', name: 'Versions map', short: 'Map' }],
      intro: 'A plain <code>set</code> and <code>get</code> with no BEGIN: the store wraps the write in a one-command transaction. The last commit number is 7.', msgs: [
        { from: 'a', to: 's', text: 'set(u1, asha)', note: 'The client calls <code>set("u1", "asha")</code>.' },
        { from: 's', to: 't', text: 'begin(at 7)', note: 'The store opens a transaction that reads at commit 7. It has no reads, so it can never conflict: a <b>blind write</b>.' },
        { from: 't', to: 't', text: 'buffer SetCmd', kind: 'self', note: 'The write waits in the transaction\'s write-set as a <code>SetCmd</code>.' },
        { from: 't', to: 's', text: 'commit(…)', note: '<code>commit(reads, writes)</code>. The store takes the <b>write lock</b>: no reader and no other commit runs now.' },
        { from: 's', to: 'l', text: 'append record 8', note: 'Write-ahead: the record <code>8 SET u1 asha 0</code> goes to the log <b>before</b> the map changes. Deadline 0 means "never expires".' },
        { from: 's', to: 'm', text: 'put(new Version @8)', note: 'A new immutable version (asha, commit 8) goes in front of the key\'s chain.' },
        { from: 's', to: 'a', text: 'OK', kind: 'return', note: 'The store sets its last commit to 8 and unlocks. The write is visible.' },
        { from: 'a', to: 's', text: 'get(u1)', note: 'A read. It takes the <b>read lock</b>, which many readers can hold at once.' },
        { from: 's', to: 'm', text: 'head of u1', note: 'Under the read lock the head of the chain is always a whole commit.' },
        { from: 'm', to: 's', text: 'asha @8, live', kind: 'return', note: 'The head is live: no deadline has passed.' },
        { from: 's', to: 'a', text: 'asha', kind: 'return', note: 'The value. An expired head would give null here: expiry is checked on every read (lazy expiry).' }
      ] },
    commit: { actors: [{ id: 'a', name: 'Client app', short: 'App' }, { id: 't', name: 'Transaction', short: 'Tx' }, { id: 's', name: 'MemoryStore', short: 'Store' }, { id: 'l', name: 'AppendOnlyLog', short: 'Log' }, { id: 'm', name: 'Versions map', short: 'Map' }],
      intro: 'BEGIN, SET, SET, COMMIT: move 10 from account a to account b. Both accounts hold 100; the last commit is 8.', msgs: [
        { from: 'a', to: 's', text: 'begin()', note: 'The client opens a transaction.' },
        { from: 's', to: 't', text: 'new Tx(at 8)', note: 'The store registers commit 8 as "being read" and hands back a transaction. Old versions at 8 stay until it ends.' },
        { from: 'a', to: 't', text: 'get(a)', note: 'Read a.' },
        { from: 't', to: 'm', text: 'a at commit 8', note: 'Not in its write-set, so it reads the store: the newest version at or before 8, <b>without a lock</b>.' },
        { from: 'm', to: 't', text: '100 (version 3)', kind: 'return', note: 'a = 100, made by commit 3. The read set now says "a: version 3". b is read the same way: 100, version 5.' },
        { from: 'a', to: 't', text: 'set a 90, b 110', note: 'Both writes go into the write-set. Nobody else can see them.' },
        { from: 'a', to: 't', text: 'commit()', note: 'Commit the outermost level.' },
        { from: 't', to: 's', text: 'commit(…)', note: '<code>commit(reads, writes)</code>: the store takes the write lock.' },
        { from: 's', to: 's', text: 'check a@3, b@5', kind: 'self', note: '<b>Optimistic check</b>: are a and b still at versions 3 and 5? Yes, so nobody changed them since this transaction read them.' },
        { from: 's', to: 'l', text: 'append record 9', note: 'One log record for the whole transaction: <code>9 SET a 90 0 SET b 110 0</code>. On replay it is applied whole, or (if torn) not at all.' },
        { from: 's', to: 'm', text: 'a, b → versions @9', note: 'Both new versions carry commit 9.' },
        { from: 's', to: 'a', text: 'OK, commit 9', kind: 'return', note: 'Last commit becomes 9 while the write lock is still held, so a reader sees both new balances or neither: never 90 and 100.' }
      ] },
    rollback: { actors: [{ id: 'a', name: 'Client app', short: 'App' }, { id: 't', name: 'Transaction', short: 'Tx' }, { id: 's', name: 'MemoryStore', short: 'Store' }],
      intro: 'BEGIN, SET, ROLLBACK: a client starts to empty account a, then changes its mind. a holds 90.', msgs: [
        { from: 'a', to: 's', text: 'begin()', note: 'Open a transaction at the current commit.' },
        { from: 's', to: 't', text: 'new Tx(at 9)', kind: 'return', note: 'A transaction with one empty write-set.' },
        { from: 'a', to: 't', text: 'set(a, 0)', note: 'The write waits in the write-set.' },
        { from: 'a', to: 't', text: 'get(a)', note: 'Read a back inside the transaction.' },
        { from: 't', to: 'a', text: '0', kind: 'return', note: 'Its own write: a transaction always sees what it wrote.' },
        { from: 'a', to: 't', text: 'rollback()', note: 'Change of mind.' },
        { from: 't', to: 't', text: 'drop write-set', kind: 'self', note: 'The write-set is thrown away. Nothing in the store changed, so nothing must be put back.' },
        { from: 't', to: 's', text: 'unregister(9)', note: 'The transaction stops reading at commit 9, so old versions it held can go.' },
        { from: 'a', to: 's', text: 'get(a)', note: 'A plain read after the rollback.' },
        { from: 's', to: 'a', text: '90', kind: 'return', note: 'Still 90. Other clients never saw the 0.' }
      ] },
    nested: { actors: [{ id: 'a', name: 'Client app', short: 'App' }, { id: 't', name: 'Transaction', short: 'Tx' }, { id: 's', name: 'MemoryStore', short: 'Store' }],
      intro: 'Nested BEGIN / ROLLBACK / COMMIT, the classic interview script: a = 10 in the store.', msgs: [
        { from: 'a', to: 't', text: 'BEGIN; SET a 20', note: 'Level 1 opens, and its write-set gets a ← 20.' },
        { from: 'a', to: 't', text: 'BEGIN; SET a 30', note: 'A nested BEGIN pushes level 2 on top; its write-set gets a ← 30.' },
        { from: 'a', to: 't', text: 'GET a', note: 'GET looks at the levels from the top.' },
        { from: 't', to: 'a', text: '30 (level 2)', kind: 'return', note: 'Level 2 wrote a, so that wins.' },
        { from: 'a', to: 't', text: 'ROLLBACK', note: 'Roll back the innermost level only.' },
        { from: 't', to: 't', text: 'pop level 2', kind: 'self', note: 'Level 2\'s write-set is gone. Level 1 is untouched.' },
        { from: 'a', to: 't', text: 'GET a', note: 'Read again.' },
        { from: 't', to: 'a', text: '20 (level 1)', kind: 'return', note: 'Now level 1\'s write is the newest.' },
        { from: 'a', to: 't', text: 'COMMIT', note: 'Only level 1 is open, so this is the outermost COMMIT.' },
        { from: 't', to: 's', text: 'commit({a ← 20})', note: 'The store checks the read set (empty: nothing was read from the store) and applies a = 20.' },
        { from: 's', to: 't', text: 'OK', kind: 'return', note: 'a = 20 for everyone. Had there been two levels, COMMIT would have merged level 2 into level 1 instead, and an outer ROLLBACK could still undo it.' }
      ] },
    snapshot: { actors: [{ id: 'b', name: 'Backup job', short: 'Backup' }, { id: 'p', name: 'Snapshot' }, { id: 's', name: 'MemoryStore', short: 'Store' }, { id: 'w', name: 'Writer client', short: 'Writer' }],
      intro: 'A backup reads every key while a writer keeps changing them. a = 90, made by commit 9.', msgs: [
        { from: 'b', to: 's', text: 'snapshot()', note: 'The backup job asks for a snapshot.' },
        { from: 's', to: 's', text: 'register(at 9)', kind: 'self', note: 'Under the read lock (for a moment) the store records "someone reads at commit 9".' },
        { from: 's', to: 'b', text: 'Snapshot(at 9)', kind: 'return', note: 'The snapshot is a number and a time, not a copy of the data: it costs almost nothing.' },
        { from: 'w', to: 's', text: 'set(a, 80)', note: 'The writer is not blocked: it commits at once.' },
        { from: 's', to: 's', text: 'a: 80@10 → 90@9', kind: 'self', note: 'Commit 10 puts a new version in front. The old one (90, commit 9) stays in the chain, because a reader at 9 still needs it.' },
        { from: 'b', to: 'p', text: 'get(a)', note: 'The backup reads a through its snapshot, without any lock.' },
        { from: 'p', to: 'b', text: '90', kind: 'return', note: 'It skips 80 (commit 10 is after 9) and takes 90: the store as it was at the snapshot.' },
        { from: 'b', to: 'p', text: 'close()', note: 'The backup has written every key.' },
        { from: 'p', to: 's', text: 'unregister(9)', note: 'Nobody reads at 9 any more.' },
        { from: 'w', to: 's', text: 'set(a, 70)', note: 'The next write to a …' },
        { from: 's', to: 's', text: 'a: 70@11 only', kind: 'self', note: '… keeps only the new version: 90 and 80 are not needed by any reader and are dropped. Memory goes back to one version per key.' }
      ] }
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['setget', 'Set and get'], ['commit', 'BEGIN, SET, COMMIT'], ['rollback', 'ROLLBACK'], ['nested', 'Nested'], ['snapshot', 'Snapshot']], 'commit', function (v) { load(v); }, {
    name: 'Flow',
    help: 'Picks which flow the diagram plays. Set and get shows the locks and the log; BEGIN, SET, COMMIT shows the optimistic check; ROLLBACK shows that nothing must be undone; Nested shows the stack of levels; Snapshot shows a backup reading old versions while a writer continues.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1700, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'store flow', actors: F.actors, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('commit');
});

/* ================= the life of a transaction ================= */
DSA.viz('p30-states', function (body, k) {
  var changed = false;
  var sm = k.stateMachine({
    label: 'a transaction',
    states: [
      { id: 'act', name: 'Active', x: 110, y: 60, initial: true },
      { id: 'nest', name: 'Nested', x: 340, y: 60 },
      { id: 'rb', name: 'Rolled back', x: 72, y: 320, final: true },
      { id: 'ok', name: 'Committed', x: 215, y: 320, final: true },
      { id: 'ab', name: 'Aborted', x: 385, y: 320, final: true }
    ],
    transitions: [
      { from: 'act', to: 'nest', event: 'begin', note: 'A nested BEGIN pushes a second, empty write-set on top. Writes now go there; reads look there first.' },
      { from: 'nest', to: 'act', event: 'commit', note: 'An inner COMMIT merges the top write-set into the one below. Nothing reaches the store yet, and an outer ROLLBACK can still remove it.' },
      { from: 'nest', to: 'act', event: 'rollback', note: 'An inner ROLLBACK throws the top write-set away. The outer level keeps its writes.' },
      { from: 'act', to: 'ok', event: 'commit', guard: function () { return !changed; }, guardText: 'no change', note: 'The outermost COMMIT: every key it read is still at the version it saw, so the store logs and applies the writes in one step.' },
      { from: 'act', to: 'ab', event: 'commit', guard: function () { return changed; }, guardText: 'changed', note: 'The outermost COMMIT, but another client changed a key this transaction read. The store refuses (ConflictException) and applies nothing. The caller retries from the start with fresh reads.' },
      { from: 'act', to: 'rb', event: 'rollback', note: 'The outermost ROLLBACK: the whole transaction is thrown away. The store never saw it.' }
    ]
  });
  var vars = k.vars();
  function depth() { var c = sm.current(); return c === 'act' ? 1 : c === 'nest' ? 2 : '-'; }
  function sync() { vars.set({ depth: depth(), 'a read key changed': changed ? 'yes' : 'no' }); }
  var btns = k.stateButtons(sm, [['begin', 'BEGIN'], ['commit', 'COMMIT'], ['rollback', 'ROLLBACK']], {
    name: 'Events',
    help: 'Each button sends one event to the transaction. BEGIN nests one level deeper; COMMIT and ROLLBACK act on the innermost level, and only at depth 1 do they end the transaction. Reset starts a new transaction.',
    say: function (res) {
      if (!res.ok && !res.reset && res.event === 'begin' && res.from === 'nest') return 'The code allows any depth (each BEGIN pushes one more write-set, and COMMIT or ROLLBACK pops one), but this picture stops at depth 2 to stay readable. Press COMMIT or ROLLBACK.';
      return null;
    }
  });
  var other = k.button('Another client writes a key it read', function () {
    if (sm.current() !== 'act' && sm.current() !== 'nest') { btns.note.firstChild.innerHTML = 'The transaction has ended, so an outside write cannot affect it. Press Reset.'; return; }
    changed = true; sync();
    btns.note.firstChild.innerHTML = 'Another client committed a new version of a key this transaction had read. Nothing happens yet: the check runs at the outermost <b>COMMIT</b>, which will now go to <b>Aborted</b>.';
  }, null, 'Simulates another client committing a change to a key this transaction already read. The transaction does not notice until its outermost COMMIT, which then fails the version check and ends in Aborted.');
  sm.on(function (res) { if (res.reset) changed = false; sync(); });
  body.appendChild(btns.row);
  body.appendChild(k.tools(other));
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(btns.note);
  sync();
});

/* ================= isolation: two clients ================= */
DSA.viz('p30-isolation', function (body, k) {
  var when = 'before', check = 'on';
  function run() {
    var st = { x: 10, ver: 1 }, A = { open: false, start: null, reads: {}, ws: {}, said: '' }, B = { said: '' }, out = [], aborted = false, retried = false;
    function snap(act, note) { out.push({ st: { x: st.x, ver: st.ver }, A: JSON.parse(JSON.stringify(A)), B: JSON.parse(JSON.stringify(B)), act: act, note: note }); }
    snap(null, 'The store holds <code>x = 10</code> at <b>version 1</b>. Client A will add 1 to x inside a transaction. ' + (when === 'only' ? 'Client B only reads x.' : 'Client B sets x to 50 ' + (when === 'before' ? 'while A\'s transaction is still open.' : 'after A has committed.')));
    A.open = true; A.start = st.ver; A.said = 'BEGIN';
    snap('A', '<b>A: BEGIN.</b> The transaction starts at the current commit; its reads will come from there.');
    A.reads.x = st.ver; A.said = 'GET x → 10';
    snap('A', '<b>A: GET x</b> returns 10. The read set notes <b>x @ version ' + st.ver + '</b>: "this is the version my decision is based on".');
    A.ws.x = 11; A.said = 'SET x 11';
    snap('A', '<b>A: SET x 11.</b> The new value waits in A\'s write-set. The store still holds 10.');
    B.said = 'GET x → ' + st.x;
    snap('B', '<b>B: GET x</b> returns <b>10</b>, not 11. B never sees a write A has not committed: no dirty read.');
    A.said = 'GET x → 11';
    snap('A', '<b>A: GET x</b> returns <b>11</b>: a transaction sees its own writes (the write-set is laid over the store).');
    function commitA() {
      var stale = A.reads.x !== undefined && A.reads.x !== st.ver;
      if (stale && check === 'on') {
        aborted = true; A.open = false; A.said = 'COMMIT → conflict';
        snap('A', '<b>A: COMMIT</b> is refused. A read x at version ' + A.reads.x + ', but x is now at version ' + st.ver + '. Applying 11 would erase B\'s 50, so the store throws <code>ConflictException</code> and changes nothing.');
        A = { open: true, start: st.ver, reads: { x: st.ver }, ws: { x: st.x + 1 }, said: 'retry: GET x → ' + st.x + ', SET x ' + (st.x + 1) };
        retried = true;
        snap('A', '<b>A retries</b> from the start: BEGIN, GET x returns <b>' + st.x + '</b> (version ' + st.ver + '), SET x ' + (st.x + 1) + '. This is what <code>transact()</code> does in a loop.');
      }
      st.x = A.ws.x; st.ver++; A.open = false; A.ws = {}; A.reads = {}; A.said = 'COMMIT → OK';
      if (stale && check === 'off') snap('A', '<b>A: COMMIT</b> with no version check: x becomes <b>11</b> at version ' + st.ver + '. B\'s 50 is gone, and A\'s "+1" was based on an old value. This is a <b>lost update</b>.');
      else snap('A', '<b>A: COMMIT</b> passes the check (x is still at the version A read) and x becomes <b>' + st.x + '</b> at version ' + st.ver + '. ' + (retried ? 'Both changes count: 10 → 50 by B, then +1 by A.' : ''));
    }
    if (when === 'before') {
      st.x = 50; st.ver++; B.said = 'SET x 50 → OK';
      snap('B', '<b>B: SET x 50</b> commits at once: x = 50 at <b>version ' + st.ver + '</b>. A\'s read set still says version 1, and A cannot tell yet.');
      commitA();
    } else if (when === 'after') {
      commitA();
      st.x = 50; st.ver++; B.said = 'SET x 50 → OK';
      snap('B', '<b>B: SET x 50</b> commits after A: x = 50 at version ' + st.ver + '. The two did not overlap, so there was nothing to check.');
    } else {
      commitA();
      B.said = 'GET x → ' + st.x;
      snap('B', '<b>B: GET x</b> now returns <b>' + st.x + '</b>: A\'s write became visible to everyone at the moment of COMMIT, not before. Readers never cause a conflict.');
    }
    return out;
  }
  var cols = { A: k.h('div', { class: 'p30-col' }), S: k.h('div', { class: 'p30-col' }), B: k.h('div', { class: 'p30-col' }) };
  function row(html) { return k.h('div', { class: 'r', html: html }); }
  function draw(f) {
    var a = f.A, b = f.B;
    cols.A.className = 'p30-col' + (f.act === 'A' ? ' on' : ''); cols.B.className = 'p30-col' + (f.act === 'B' ? ' on' : ''); cols.S.className = 'p30-col';
    cols.A.innerHTML = ''; cols.S.innerHTML = ''; cols.B.innerHTML = '';
    cols.A.appendChild(k.h('h5', { text: 'Client A' }));
    cols.A.appendChild(row(a.open ? 'in a transaction' : 'no transaction'));
    cols.A.appendChild(k.h('div', { class: 't', text: 'read set' }));
    cols.A.appendChild(row(a.reads && a.reads.x !== undefined ? '<code>x @ v' + a.reads.x + '</code>' : '<span style="opacity:.6">empty</span>'));
    cols.A.appendChild(k.h('div', { class: 't', text: 'write-set' }));
    cols.A.appendChild(row(a.ws && a.ws.x !== undefined ? '<code>x ← ' + a.ws.x + '</code>' : '<span style="opacity:.6">empty</span>'));
    if (a.said) cols.A.appendChild(k.h('div', { class: 'sees', html: p30Esc(a.said).replace('conflict', '<span class="bad">conflict</span>') }));
    cols.S.appendChild(k.h('h5', { text: 'Store' }));
    cols.S.appendChild(row('<code style="font-size:16px">x = ' + f.st.x + '</code>'));
    cols.S.appendChild(row('version <b>' + f.st.ver + '</b>'));
    cols.S.appendChild(k.h('div', { class: 't', text: 'check at commit' }));
    cols.S.appendChild(row(check === 'on' ? '<span class="ok">versions</span>' : '<span class="bad">none</span>'));
    cols.B.appendChild(k.h('h5', { text: 'Client B' }));
    cols.B.appendChild(row('no transaction'));
    if (b.said) cols.B.appendChild(k.h('div', { class: 'sees', text: b.said }));
  }
  body.appendChild(k.tools(k.seg([['before', 'B writes before A commits'], ['after', 'B writes after'], ['only', 'B only reads']], when, function (v) { when = v; player.set(run()); }, {
    name: 'What B does',
    help: 'Picks client B\'s action. Writing before A commits makes A\'s read stale, so A\'s commit must notice; writing after, or only reading, never conflicts. Watch B\'s GET: it never shows A\'s uncommitted 11.'
  })));
  body.appendChild(k.tools(k.seg([['on', 'Check versions at COMMIT'], ['off', 'No check']], check, function (v) { check = v; player.set(run()); }, {
    name: 'Commit check',
    help: 'With the check, the store compares each key A read with its current version and refuses a stale commit, so A retries. Without it, A\'s commit simply overwrites, and with "B writes before A commits" B\'s update is lost.'
  })));
  body.appendChild(k.stage(k.h('div', { class: 'p30-iso' }, cols.A, cols.S, cols.B)));
  var player = k.player({ frames: run(), interval: 1900, draw: function (f) { draw(f); } });
});

/* ================= snapshot vs live writes ================= */
DSA.viz('p30-cow', function (body, k) {
  var KEYS = ['a', 'b', 'c', 'd'], MOVES = [['a', 'b'], ['c', 'd'], ['b', 'c'], ['d', 'a']];
  var mode = 'cow', seq, chains, snapAt, readIdx, readVals, moveIdx, freed, lastMoved;
  function reset() {
    seq = 4; chains = {}; snapAt = null; readIdx = 0; readVals = {}; moveIdx = 0; freed = {}; lastMoved = [];
    KEYS.forEach(function (key, i) { chains[key] = [{ v: 100, seq: i + 1 }]; });
  }
  function visible(chain, at) { for (var i = 0; i < chain.length; i++) if (chain[i].seq <= at) return chain[i]; return null; }
  function prune(chain) {                         // keep the head, and the version the open snapshot needs
    var keep = [chain[0]], gone = [];
    var need = snapAt !== null ? visible(chain, snapAt) : null;
    for (var i = 1; i < chain.length; i++) { if (chain[i] === need) keep.push(chain[i]); else gone.push(chain[i]); }
    return { keep: keep, gone: gone };
  }
  function transfer() {
    var mv = MOVES[moveIdx % MOVES.length]; moveIdx++; seq++;
    freed = {}; lastMoved = mv;
    [[mv[0], -10], [mv[1], 10]].forEach(function (p) {
      var key = p[0], ch = chains[key], nv = { v: ch[0].v + p[1], seq: seq };
      if (mode === 'cow') { var r = prune([nv].concat(ch)); chains[key] = r.keep; if (r.gone.length) freed[key] = r.gone; }
      else { freed[key] = [ch[0]]; chains[key] = [nv]; }
    });
    return mv;
  }
  function total(obj) { var s = 0; Object.keys(obj).forEach(function (x) { s += obj[x]; }); return s; }
  var W = 440, ROW = 64, TOP = 34, BW = 78, BH = 42, X0 = 52, GAP = 104;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + (TOP + KEYS.length * ROW + 4), role: 'img', 'aria-label': 'version chains of four accounts, and what the backup reads' });
  var vars = k.vars(), note = p30Note(k);
  function box(g, x, y, ver, cls, top, bottom) {
    var gg = k.s('g', { class: 'viz-glide' + (/freed/.test(cls) ? ' p30-ghost' : '') });
    gg.appendChild(k.s('rect', { class: 'p30-ver ' + cls, x: x, y: y, width: BW, height: BH, rx: 8 }));
    p30Text(k, gg, 'p30-val', x + BW / 2, y + 15, String(ver.v));
    p30Text(k, gg, 'p30-seq', x + BW / 2, y + 32, '@' + ver.seq);
    if (top) p30Text(k, gg, top[0], x + BW / 2, y - 7, top[1]);
    if (bottom) p30Text(k, gg, bottom[0], x + BW + 4, y + BH / 2, bottom[1], 'start');
    g.appendChild(gg);
  }
  function draw() {
    svg.textContent = '';
    p30Text(k, svg, 'p30-lbl', 6, 12, 'key', 'start');
    p30Text(k, svg, 'p30-lbl', X0, 12, mode === 'cow' ? 'newest version → older versions' : 'the only copy (overwritten)', 'start');
    KEYS.forEach(function (key, r) {
      var y = TOP + r * ROW + 10, g = k.s('g');
      p30Text(k, g, 'p30-key', 18, y + BH / 2, key);
      var ch = chains[key], need = snapAt !== null && mode === 'cow' ? visible(ch, snapAt) : null, x = X0;
      ch.forEach(function (ver, i) {
        if (i > 0) g.appendChild(k.s('path', { class: 'p30-link', d: 'M' + (x - GAP + BW) + ',' + (y + BH / 2) + 'H' + (x - 2) }));
        var read = readVals[key] !== undefined && ((mode === 'cow' && ver === need) || (mode !== 'cow' && i === 0));
        box(g, x, y, ver, (i === 0 ? 'head' : '') + (ver === need ? ' snap' : ''), null, null);
        if (ver === need && readIdx > KEYS.indexOf(key)) p30Text(k, g, 'p30-readmark', x + BW - 8, y + 9, '✓');
        x += GAP;
      });
      (freed[key] || []).forEach(function (ver) {
        if (x + BW > W) return;
        box(g, x, y, ver, 'freed', null, null);
        p30Text(k, g, 'p30-seq', x + BW / 2, y + BH + 9, mode === 'cow' ? 'dropped' : 'overwritten');
        x += GAP;
      });
      svg.appendChild(g);
    });
    var read = Object.keys(readVals), sum = total(readVals);
    vars.set({
      'last commit': seq,
      snapshot: snapAt === null ? (read.length === KEYS.length ? 'done' : 'none') : (mode === 'cow' ? 'at ' + snapAt : 'none: reads live'),
      'backup read': read.length ? read.map(function (x) { return x + '=' + readVals[x]; }).join(' ') : '-',
      'backup total': read.length ? sum + (read.length === KEYS.length ? (sum === 400 ? ' ✓' : ' ✗') : ' so far') : '-',
      versions: KEYS.reduce(function (s, x) { return s + chains[x].length; }, 0)
    });
    bStart.disabled = snapAt !== null; bRead.disabled = snapAt === null;
  }
  function start() {
    readVals = {}; readIdx = 0; snapAt = seq; freed = {};
    draw();
    note.say(mode === 'cow' ? '<b>Backup started</b>: the snapshot is the number <b>' + seq + '</b> ("read as of commit ' + seq + '"). It copied nothing. The purple outline marks the version it will read for each key. Now let the writer move money, then let the backup read.' : '<b>Backup started</b>, but in this design there is only one copy of each value, so the backup will read whatever is there when it reaches each key. Let the writer move money between reads.');
  }
  function readNext() {
    var key = KEYS[readIdx], ch = chains[key];
    var ver = mode === 'cow' ? visible(ch, snapAt) : ch[0];
    readVals[key] = ver.v; readIdx++;
    var done = readIdx === KEYS.length, sum = total(readVals);
    if (done) {
      if (mode === 'cow') { snapAt = null; KEYS.forEach(function (x) { var r = prune(chains[x]); chains[x] = r.keep; if (r.gone.length) freed[x] = r.gone; }); }
      else snapAt = null;
    } else freed = {};
    draw();
    var msg = 'The backup reads <b>' + key + ' = ' + ver.v + '</b>' + (mode === 'cow' ? ' (the version at or before commit ' + (done ? 'of the snapshot' : snapAt) + ', @' + ver.seq + ')' : ' (the live value)') + '. ';
    if (done) msg += sum === 400 ? 'All four read: total <b>400</b>. The backup is a consistent picture of one moment' + (mode === 'cow' ? '. The snapshot closed, so the old versions are dropped and each key keeps one version again.' : ', but only because no transfer happened between its reads. Try again with transfers in between.') : 'All four read: total <b>' + sum + '</b>, not 400. Money was counted twice or missed, because a transfer happened <b>between</b> two reads of the backup. Copy-on-write versions prevent this.';
    else msg += 'Running total ' + sum + '.';
    note.say(msg);
  }
  function write() {
    var mv = transfer();
    draw();
    var held = mode === 'cow' && snapAt !== null;
    note.say('<b>Writer: commit ' + seq + '</b> moves 10 from ' + mv[0] + ' to ' + mv[1] + '. ' + (mode === 'cow' ? 'New versions go in front' + (held ? '; the versions the snapshot at ' + snapAt + ' needs stay in the chain, and any version nobody needs is dropped.' : '. No snapshot is open, so the old versions are dropped at once.') : 'The values are overwritten in place: the old ones are gone' + (snapAt !== null ? ', even if the backup has not read them yet.' : '.')) + ' The writer never waited for the backup.');
  }
  var bStart = k.h('button', { type: 'button', class: 'viz-btn', text: 'Start backup', onclick: start });
  var bRead = k.h('button', { type: 'button', class: 'viz-btn primary', text: 'Backup reads next key', onclick: readNext });
  var bWrite = k.h('button', { type: 'button', class: 'viz-btn', text: 'Writer: move 10', onclick: write });
  var acts = k.h('div', { class: 'viz-tools' }, bStart, bWrite, bRead);
  k.explain('Start backup / Writer / Backup reads', 'Start backup opens a snapshot; Writer: move 10 commits a transfer between two accounts (the total stays 400); Backup reads next key reads one account through the snapshot. Interleave them: start, read a, move, read b, move, and so on, and watch the backup\'s total.', acts);
  body.appendChild(k.tools(k.seg([['cow', 'Versions (copy-on-write)'], ['inplace', 'Overwrite in place']], mode, function (v) { mode = v; reset(); draw(); note.say(v === 'cow' ? 'Each write adds a new version in front; a snapshot keeps the versions it needs.' : 'Each write overwrites the only copy. A backup that reads key by key sees some keys before a transfer and some after.'); }, {
    name: 'Design',
    help: 'Copy-on-write versions: a write never changes a value in place, so an open snapshot keeps the old ones. Overwrite in place: one copy per key, so a slow reader sees a mix of old and new values. Switching starts again.'
  })));
  body.appendChild(acts);
  body.appendChild(k.tools(k.button('Reset', function () { reset(); draw(); note.say('Four accounts of 100 each: total 400. Every transfer keeps the total at 400.'); })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'newest version'], ['path', 'the version the snapshot reads'], ['dim', 'dropped or overwritten']]));
  reset();
  /* a first picture: backup started, a transfer, a read */
  start(); transfer(); readNext(); transfer();
  draw();
  note.say('The backup started at commit 4 and has read <b>a = 100</b>. Since then two transfers committed (5 and 6), and a, b, c and d all have newer versions. The purple outlines are what the backup will still read: the values as of commit 4. Press <b>Backup reads next key</b> three times; the total will be 400.');
});
