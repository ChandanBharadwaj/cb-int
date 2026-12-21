/* Widgets for pages/29-pub-sub.html
   p29-classes   the class diagram of the in-memory broker (k.classDiagram); tap a class for its job
   p29-log       a topic with 3 partitions: publish keyed messages (FNV-1a hash of the key, as in
                 code/29-pub-sub/PubSubBroker.java), two consumer groups with committed-offset markers,
                 add or remove email consumers to trigger a rebalance (range or round robin assignor)
   p29-flows     four flows as sequence diagrams (k.sequence + k.player): publish, poll-process-commit,
                 rebalance with a refused stale commit, redelivery after a crash
   p29-delivery  delivery guarantees (k.player): commit before or after processing, a crash at a chosen
                 point, an optional idempotent handler; frames come from running the steps
   p29-states    a consumer in a group (k.stateMachine + k.stateButtons): Joining, Consuming,
                 Rebalancing, Left; a commit while Rebalancing is refused
   p29-race      two producers append to one partition, with no lock and with a lock per partition
   p29-pushpull  a live simulation (k.loop): one publisher, a fast and a slow subscriber, four delivery
                 modes (push with a waiting publisher, unbounded queue, bounded queue, pull from the log)
   p29-ext       the class diagram with "what changes?" for five extensions */

(function () {
  if (document.getElementById('p29-style')) return;
  var st = document.createElement('style');
  st.id = 'p29-style';
  st.textContent =
    '.p29-lbl{fill:var(--text-soft);font:700 13px var(--sans)}' +
    '.p29-lblb{fill:var(--text);font:700 14px var(--sans)}' +
    '.p29-mono{fill:var(--text);font:700 13px var(--mono)}' +
    '.p29-small{fill:var(--text-soft);font:600 12px var(--mono)}' +
    '.p29-box{fill:color-mix(in srgb,var(--f,var(--v-idle)) 14%,var(--bg-card));stroke:var(--l,var(--border-strong));stroke-width:1.6}' +
    '.p29-cell{fill:var(--bg-inset);stroke:var(--border-strong);stroke-width:1.2}' +
    '.p29-cell.k-a{fill:color-mix(in srgb,var(--v-compare) 30%,var(--bg-card));stroke:var(--v-compare)}' +
    '.p29-cell.k-b{fill:color-mix(in srgb,var(--v-frontier) 30%,var(--bg-card));stroke:var(--v-frontier)}' +
    '.p29-cell.k-d{fill:color-mix(in srgb,var(--v-done) 30%,var(--bg-card));stroke:var(--v-done)}' +
    '.p29-cell.k-i{fill:color-mix(in srgb,var(--v-idle) 45%,var(--bg-card));stroke:var(--text-soft)}' +
    '.p29-cell.k-n{fill:var(--bg-inset);stroke:var(--text-soft);stroke-dasharray:3 2}' +
    '.p29-cell.new{stroke-width:3}' +
    '.p29-cell.s-bad{fill:color-mix(in srgb,var(--v-bad) 25%,var(--bg-card));stroke:var(--v-bad)}' +
    '.p29-cell.s-done{fill:color-mix(in srgb,var(--v-done) 25%,var(--bg-card));stroke:var(--v-done)}' +
    '.p29-cell.s-active{fill:color-mix(in srgb,var(--v-active) 25%,var(--bg-card));stroke:var(--v-active)}' +
    '.p29-cell.s-frontier{fill:color-mix(in srgb,var(--v-frontier) 25%,var(--bg-card));stroke:var(--v-frontier)}' +
    '.p29-mk-b{fill:var(--v-path);stroke:var(--v-path)}' +
    '.p29-mk-e{fill:var(--v-active);stroke:var(--v-active)}' +
    '.p29-mkl-b{fill:var(--v-path);font:800 12px var(--sans)}' +
    '.p29-mkl-e{fill:var(--v-active);font:800 12px var(--sans)}' +
    '.p29-chip{fill:var(--f,var(--bg-inset));stroke:var(--l,var(--border-strong));stroke-width:1.3}' +
    '.p29-chipt{fill:var(--text);font:700 13px var(--mono)}' +
    '.p29-dim{opacity:.35}' +
    '.p29-arrow{stroke:var(--text-soft);stroke-width:1.8;fill:none}' +
    '.p29-bar{fill:var(--v-active)}' +
    '.p29-bar.s-bad{fill:var(--v-bad)}' +
    '.p29-bar.s-frontier{fill:var(--v-frontier)}' +
    '.p29-track{fill:var(--bg-inset);stroke:var(--border-strong);stroke-width:1}';
  document.head.appendChild(st);
})();

function p29Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p29Text(k, parent, cls, x, y, s, anchor) {
  var t = k.s('text', { class: cls, x: x, y: y, 'text-anchor': anchor || 'middle', 'dominant-baseline': 'central' });
  t.textContent = s; parent.appendChild(t); return t;
}
/* the same hash as HashPartitioner.fnv1a in the Java and Python files (ASCII keys) */
function p29Fnv(s) {
  var h = 0x811c9dc5;
  for (var i = 0; i < s.length; i++) { h = (h ^ s.charCodeAt(i)) >>> 0; h = Math.imul(h, 0x01000193) >>> 0; }
  return h;
}
function p29Range(members, n) {
  var out = {}, per = Math.floor(n / members.length), extra = n % members.length, p = 0;
  members.forEach(function (m, i) { out[m] = []; for (var j = 0; j < per + (i < extra ? 1 : 0); j++) out[m].push(p++); });
  return out;
}
function p29RoundRobin(members, n) {
  var out = {};
  members.forEach(function (m) { out[m] = []; });
  for (var p = 0; p < n; p++) out[members[p % members.length]].push(p);
  return out;
}
function p29Btn(k, label, fn) {
  return k.h('button', { type: 'button', class: 'viz-btn', text: label, onclick: fn });
}

/* ================= class diagrams ================= */
var P29_ROLE = {
  Producer: ['Producer', 'What publishers call: <code>send(topic, key, value)</code>. It asks the topic how many partitions it has, asks its <b>Partitioner</b> for one, and appends. It gets back the partition and the offset. As in Kafka, the partitioner lives on the producer side.', ['Partitioner', 'Broker']],
  Partitioner: ['Partitioner', 'A <b>strategy</b>: key → partition number. <code>HashPartitioner</code> hashes the key with FNV-1a (stable across processes and languages) modulo the partition count, and sends messages without a key round robin. The same key always gets the same partition, which is what keeps per-key order.', ['Producer']],
  Broker: ['Broker', 'The <b>mediator</b> everyone talks through: it owns the topics, the consumer groups and one <b>OffsetStore</b>. Producers and consumers never hold references to each other. <code>createTopic</code> is the admin\'s use case.', ['Producer', 'Topic', 'Group']],
  Assignor: ['PartitionAssignor', 'A <b>strategy</b>: (sorted members, partition count) → who reads what. <code>RangeAssignor</code> gives blocks ([0, 1] and [2]); <code>RoundRobinAssignor</code> deals them like cards ([0, 2] and [1]).', ['Group']],
  Topic: ['Topic', 'A name and a <b>fixed</b> list of partitions (changing the count would move keys). It also holds the push subscribers, which it hands each new record to: the observer list.', ['Broker', 'Partition']],
  Group: ['ConsumerGroup', 'The members of one application, the current assignment and its <b>generation</b>. Every join or leave is a <b>rebalance</b>: the generation goes up and the assignor runs again. A commit with an old generation is refused (<b>fencing</b>). One lock per group guards all of it.', ['Broker', 'Assignor', 'Consumer']],
  Partition: ['Partition', 'An <b>append-only log</b>. <code>append</code> takes the partition\'s own lock, uses the current length as the offset, stores the message and publishes the new length (a <code>volatile</code> field). <code>read(from, max)</code> takes no lock: it reads the length first, then only slots below it.', ['Topic', 'Message', 'Consumer']],
  Consumer: ['Consumer', '<b>Pull</b>: <code>poll(max)</code> reads from its own position in each partition it owns; <code>commit()</code> saves the positions, with its generation. After a rebalance it restarts from the committed offsets. One consumer object per thread.', ['Group', 'Partition', 'Offsets']],
  Message: ['Message', 'A <b>record</b>: key, value, headers. Immutable, so a reader on another thread can never see half of one. A consumer gets it wrapped in a <code>ConsumerRecord</code> with its topic, partition and offset.', ['Partition']],
  Offsets: ['OffsetStore', 'The committed offset per (group, topic, partition): "the next offset this group reads here". One small number per row; Kafka keeps the same thing in its internal <code>__consumer_offsets</code> topic. The broker owns the one store (line not drawn).', ['Consumer']]
};
var P29_POS = {
  Producer: [90, 40], Partitioner: [335, 40],
  Broker: [90, 150], Assignor: [335, 150],
  Topic: [90, 260], Group: [335, 260],
  Partition: [90, 370], Consumer: [335, 370],
  Message: [90, 480], Offsets: [335, 480]
};
function p29Cls(pos, id, name, kind, fields, methods) {
  var p = pos[id];
  return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] };
}

DSA.viz('p29-classes', function (body, k) {
  var P = P29_POS;
  var classes = [
    p29Cls(P, 'Producer', 'Producer', null, null, ['+ send(topic, key, v)']),
    p29Cls(P, 'Partitioner', 'Partitioner', 'interface', null, ['+ partition(key, n)']),
    p29Cls(P, 'Broker', 'Broker', null, ['- topics, groups'], ['+ createTopic(name, n)']),
    p29Cls(P, 'Assignor', 'PartitionAssignor', 'interface', null, ['+ assign(members, n)']),
    p29Cls(P, 'Topic', 'Topic', null, ['- partitions: List']),
    p29Cls(P, 'Group', 'ConsumerGroup', null, ['- members, generation'], ['+ commit(m, gen, pos)']),
    p29Cls(P, 'Partition', 'Partition', null, ['- log[], volatile size'], ['+ append(m): offset', '+ read(from, max)']),
    p29Cls(P, 'Consumer', 'Consumer', null, ['- position: Map'], ['+ poll(max)', '+ commit()']),
    p29Cls(P, 'Message', 'Message', 'record', ['key, value, headers']),
    p29Cls(P, 'Offsets', 'OffsetStore', null, ['- committed: Map'])
  ];
  var rels = [
    { from: 'Producer', to: 'Partitioner', type: 'association', directed: true },
    { from: 'Producer', to: 'Broker', type: 'association', directed: true },
    { from: 'Broker', to: 'Topic', type: 'composition', toMult: '*' },
    { from: 'Broker', to: 'Group', type: 'composition' },
    { from: 'Group', to: 'Assignor', type: 'association', directed: true },
    { from: 'Topic', to: 'Partition', type: 'composition', toMult: '*' },
    { from: 'Partition', to: 'Message', type: 'composition', toMult: '*' },
    { from: 'Group', to: 'Consumer', type: 'aggregation', toMult: '*' },
    { from: 'Consumer', to: 'Partition', type: 'dependency' },
    { from: 'Consumer', to: 'Offsets', type: 'dependency' }
  ];
  var cd = k.classDiagram({ label: 'pub-sub broker classes', classes: classes, relations: rels, maxBox: 210 });
  var note = p29Note(k);
  cd.onClass(function (id) {
    var r = P29_ROLE[id], m = {};
    Object.keys(P29_ROLE).forEach(function (x) { m[x] = 'dim'; });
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
  note.say('Ten classes. Left: the <b>Producer</b> uses a <b>Partitioner</b> and appends through the <b>Broker</b>, which owns <b>Topic</b>s, each made of <b>Partition</b>s (append-only logs of <b>Message</b>s). Right: the broker owns <b>ConsumerGroup</b>s; a group holds <b>Consumer</b>s and asks a <b>PartitionAssignor</b> who reads what; a consumer reads partitions and commits to the <b>OffsetStore</b>. Tap a class.');
});

DSA.viz('p29-ext', function (body, k) {
  var POS = {
    Producer: [90, 40], Broker: [335, 40],
    Replica: [90, 150], Topic: [335, 150],
    Retention: [100, 260], Partition: [335, 260],
    Segment: [90, 370], Message: [335, 370],
    Consumer: [90, 480], Offsets: [335, 480],
    Filter: [100, 590], DLH: [320, 590]
  };
  var classes = [
    p29Cls(POS, 'Producer', 'Producer', null, null, ['+ send(topic, key, v)']),
    p29Cls(POS, 'Broker', 'Broker', null, ['- topics, groups']),
    p29Cls(POS, 'Replica', 'Replica', null, ['- broker, copied up to']),
    p29Cls(POS, 'Topic', 'Topic', null, ['- partitions: List']),
    p29Cls(POS, 'Retention', 'RetentionPolicy', 'interface', null, ['+ trim(partition)']),
    p29Cls(POS, 'Partition', 'Partition', null, ['- logStart, size'], ['+ append(m)']),
    p29Cls(POS, 'Segment', 'LogSegment', null, ['- file, baseOffset']),
    p29Cls(POS, 'Message', 'Message', 'record', ['key, value, headers']),
    p29Cls(POS, 'Consumer', 'Consumer', null, ['- position: Map'], ['+ poll(max)']),
    p29Cls(POS, 'Offsets', 'OffsetStore', null, ['- committed: Map']),
    p29Cls(POS, 'Filter', 'MessageFilter', 'interface', null, ['+ test(record)']),
    p29Cls(POS, 'DLH', 'DeadLetterHandler', null, ['- inner, maxAttempts'])
  ];
  var rels = [
    { from: 'Producer', to: 'Broker', type: 'association', directed: true },
    { from: 'Broker', to: 'Topic', type: 'composition' },
    { from: 'Topic', to: 'Partition', type: 'composition', toMult: '*' },
    { from: 'Partition', to: 'Message', type: 'composition', toMult: '*' },
    { from: 'Partition', to: 'Replica', type: 'aggregation', toMult: '*' },
    { from: 'Partition', to: 'Retention', type: 'association', directed: true },
    { from: 'Partition', to: 'Segment', type: 'composition', toMult: '*' },
    { from: 'Consumer', to: 'Partition', type: 'dependency' },
    { from: 'Consumer', to: 'Offsets', type: 'dependency' },
    { from: 'Consumer', to: 'Filter', type: 'association', directed: true },
    { from: 'Consumer', to: 'DLH', type: 'association', directed: true }
  ];
  var cd = k.classDiagram({ label: 'broker classes with extensions', classes: classes, relations: rels, maxBox: 210 });
  var CORE = ['Producer', 'Broker', 'Topic', 'Partition', 'Message', 'Consumer', 'Offsets'], EXT = ['Replica', 'Retention', 'Segment', 'Filter', 'DLH'];
  var CASES = {
    now: { changed: [], added: [], say: 'The core: producer, broker, topic, partition, message, consumer and the offset store. Pick an extension: purple boxes must change, green boxes are new, faded boxes stay as they are. Groups and assignors are left out to keep the picture small.' },
    retention: { changed: ['Partition', 'Consumer'], added: ['Retention'], say: '<b>Retention by time or size.</b> New: <b>RetentionPolicy</b> (by age, by size, or both). Changed: <b>Partition</b> keeps a <code>logStart</code> offset and drops messages below it; <b>Consumer</b> must jump forward when its position is below <code>logStart</code> (it fell too far behind) and report the skipped messages as lost. Producers, topics and the offset store do not change.' },
    dlq: { changed: [], added: ['DLH'], say: '<b>Dead-letter topic after N failures.</b> New: <b>DeadLetterHandler</b>, a decorator around the application\'s handler: N attempts, then the message is published to <code>payments.dlt</code> with the error in its headers, and the consumer commits past it. Changed: nothing. A dead-letter topic is an ordinary topic, which is why the broker does not notice. (The code on this page already has it.)' },
    filter: { changed: ['Consumer'], added: ['Filter'], say: '<b>Message filtering.</b> New: <b>MessageFilter</b>, a predicate on a record. Changed: <b>Consumer</b>: it hands only matching records to the application but still moves its position past the others, or its lag would never fall. The broker still reads every message; filtering saves the application\'s work, not the broker\'s.' },
    disk: { changed: ['Partition', 'Offsets'], added: ['Segment'], say: '<b>Persistence to disk segments.</b> New: <b>LogSegment</b>, one append-only file plus an index from offset to file position. Changed: <b>Partition</b> appends to the newest segment and starts a new one when it is full; <b>OffsetStore</b> must also survive a restart. Retention becomes "delete the oldest segment file". Consumers and producers do not change.' },
    replicas: { changed: ['Partition', 'Producer'], added: ['Replica'], say: '<b>Replication.</b> New: <b>Replica</b>, a copy of a partition on another machine. Changed: <b>Partition</b> (a leader takes writes; followers copy; readers see only what enough copies have) and <b>Producer</b> (it waits for "written on enough copies"). This is the point to name the distributed design and hand over to system design: Kafka\'s replicas and in-sync replica set.' }
  };
  var note = p29Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['retention', 'Retention'], ['dlq', 'Dead letters'], ['filter', 'Filtering'], ['disk', 'Disk segments'], ['replicas', 'Replication']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});

/* ================= the partitioned log ================= */
DSA.viz('p29-log', function (body, k) {
  var NP = 3, MAXP = 10, CW = 36, X0 = 40, ROWH = 120, TOP = 26;
  var KEYS = { alice: 'a', bob: 'b', dave: 'd', ivan: 'i' };
  var parts, counts, rr, billing, email, members, gen, assignor = 'range', assign, lastNew;
  function reset() {
    parts = [[], [], []]; counts = {}; rr = 0; billing = [0, 0, 0]; email = [0, 0, 0];
    members = ['e1', 'e2']; gen = 1; lastNew = null;
    reassign();
  }
  function reassign() { assign = (assignor === 'range' ? p29Range : p29RoundRobin)(members.slice().sort(), NP); }
  function owner(p) { var o = null; Object.keys(assign).forEach(function (m) { if (assign[m].indexOf(p) >= 0) o = m; }); return o; }
  function lag(c) { var s = 0; for (var p = 0; p < NP; p++) s += parts[p].length - c[p]; return s; }

  var svg = k.s('svg', { viewBox: '0 0 440 ' + (TOP + NP * ROWH), role: 'img', 'aria-label': 'three partitions with offsets and two groups\' committed offsets' });
  var vars = k.vars();
  var note = p29Note(k);

  function marker(g, x, y, down, cls, lbl) {
    var tri = down ? 'M' + (x - 6) + ',' + (y - 6) + ' L' + (x + 6) + ',' + (y - 6) + ' L' + x + ',' + (y + 2) + 'Z'
                   : 'M' + (x - 6) + ',' + (y + 6) + ' L' + (x + 6) + ',' + (y + 6) + ' L' + x + ',' + (y - 2) + 'Z';
    g.appendChild(k.s('path', { class: 'p29-mk-' + cls, d: tri }));
    g.appendChild(k.s('path', { class: 'p29-mk-' + cls, d: 'M' + x + ',' + (down ? y + 2 : y - 2) + 'V' + (down ? y + 40 : y - 40), 'stroke-width': 2.5 }));
    p29Text(k, g, 'p29-mkl-' + cls, Math.max(30, Math.min(410, x)), down ? y - 14 : y + 14, lbl);
  }
  function draw() {
    svg.textContent = '';
    p29Text(k, svg, 'p29-lbl', 6, 10, 'partition', 'start');
    p29Text(k, svg, 'p29-lbl', 434, 10, 'email reader', 'end');
    for (var p = 0; p < NP; p++) {
      var top = TOP + p * ROWH, g = k.s('g');
      p29Text(k, g, 'p29-lblb', 6, top + 11, 'P' + p, 'start');
      var o = owner(p), og = k.s('g');
      og.appendChild(k.s('rect', { class: 'p29-chip', x: 372, y: top, width: 62, height: 22, rx: 11 }));
      p29Text(k, og, 'p29-chipt', 403, top + 11, o || 'none');
      g.appendChild(og);
      var cy = top + 50;
      for (var i = 0; i < MAXP; i++) {
        var m = parts[p][i], x = X0 + i * CW;
        var cls = 'p29-cell' + (m ? ' k-' + m.k : '') + (m && lastNew && lastNew[0] === p && lastNew[1] === i ? ' new' : '');
        g.appendChild(k.s('rect', { class: cls, x: x + 2, y: cy, width: CW - 4, height: 30, rx: 5 }));
        if (m) p29Text(k, g, 'p29-mono', x + CW / 2, cy + 15, m.t);
        p29Text(k, g, 'p29-small', x + CW / 2, cy + 40, String(i));
      }
      marker(g, X0 + billing[p] * CW, cy - 6, true, 'b', 'billing ' + billing[p]);
      marker(g, X0 + email[p] * CW, cy + 48, false, 'e', 'email ' + email[p]);
      svg.appendChild(g);
    }
    var a = members.slice().sort().map(function (m) { return m + ' [' + assign[m].join(', ') + ']'; }).join(', ');
    vars.set({ generation: gen, email: a, 'billing lag': lag(billing), 'email lag': lag(email) });
  }
  function publish(key) {
    var label = key || 'no key', p = key ? p29Fnv(key) % NP : (rr++ % NP);
    if (parts[p].length >= MAXP) { note.say('Partition ' + p + ' is full in this small demo (10 slots). Press Reset to start again.'); return; }
    counts[label] = (counts[label] || 0) + 1;
    var t = (key ? KEYS[key] : 'n') + counts[label];
    parts[p].push({ k: key ? KEYS[key] : 'n', t: t, key: label });
    lastNew = [p, parts[p].length - 1];
    var how = key ? 'FNV-1a("' + key + '") = ' + p29Fnv(key) + ', and ' + p29Fnv(key) + ' mod 3 = <b>' + p + '</b>' : 'no key, so round robin picks partition <b>' + p + '</b>';
    var same = key ? ' Every message keyed ' + key + ' goes to partition ' + p + ', so they stay in order.' : '';
    note.say('<b>' + label + '</b>: ' + how + '. It gets offset <b>' + (parts[p].length - 1) + '</b>, the old length of that log.' + same);
    draw();
  }
  function pollGroup(which) {
    var c = which === 'billing' ? billing : email, moved = [];
    for (var p = 0; p < NP; p++) {
      var reader = which === 'billing' ? 'b1' : owner(p);
      if (!reader) continue;
      var n = Math.min(2, parts[p].length - c[p]);
      if (n > 0) { moved.push(reader + ' read P' + p + ' ' + c[p] + (n > 1 ? '–' + (c[p] + n - 1) : '') + ' and committed ' + (c[p] + n)); c[p] += n; }
    }
    lastNew = null;
    if (!moved.length) note.say('<b>' + which + '</b> has nothing new to read: its markers are at the end of every log' + (which === 'email' ? ' it owns' : '') + '.');
    else note.say('<b>' + which + '</b> polls (up to 2 per partition), processes, then commits: ' + moved.join('; ') + '. Only <b>' + which + '</b>\'s markers move; the other group\'s place is its own.');
    draw();
  }
  function change(delta) {
    if (delta > 0 && members.length >= 4) { note.say('Four consumers is the limit here. With 3 partitions, a fourth already has nothing to read.'); return; }
    if (delta < 0 && members.length <= 1) { note.say('Keep at least one email consumer, or nobody reads the email group\'s partitions.'); return; }
    var who;
    if (delta > 0) { who = ['e1', 'e2', 'e3', 'e4'].filter(function (m) { return members.indexOf(m) < 0; })[0]; members.push(who); }
    else { members.sort(); who = members.pop(); }
    gen++; reassign(); lastNew = null;
    var idle = members.filter(function (m) { return !assign[m].length; });
    note.say('<b>' + who + (delta > 0 ? ' joins' : ' leaves') + '</b> the email group: a rebalance. The generation goes to <b>' + gen + '</b> and the ' + (assignor === 'range' ? 'range' : 'round-robin') + ' assignor runs again: ' +
      members.slice().sort().map(function (m) { return m + ' gets [' + assign[m].join(', ') + ']'; }).join(', ') + '. Each member starts from email\'s committed offsets, so no message is skipped.' +
      (idle.length ? ' <b>' + idle.join(', ') + ' is idle</b>: a partition is never split inside a group, so more consumers than partitions wastes the extras.' : ''));
    draw();
  }
  var pubRow = k.tools(k.label('Publish'), p29Btn(k, 'alice', function () { publish('alice'); }), p29Btn(k, 'bob', function () { publish('bob'); }),
    p29Btn(k, 'dave', function () { publish('dave'); }), p29Btn(k, 'ivan', function () { publish('ivan'); }), p29Btn(k, 'no key', function () { publish(null); }));
  k.explain('Publish', 'Publishes one message with that key. The partitioner hashes the key and takes it modulo 3, so the message lands in the same partition as every earlier message with that key, at the next offset. "no key" goes round robin. The caption shows the hash.', pubRow);
  var pollRow = k.tools(k.label('Poll'), p29Btn(k, 'billing polls', function () { pollGroup('billing'); }), p29Btn(k, 'email polls', function () { pollGroup('email'); }));
  k.explain('Poll', 'One poll for that group: each reader takes up to 2 new messages per partition it owns, processes them, and commits. Only that group\'s markers move, because every group keeps its own committed offsets.', pollRow);
  var memRow = k.tools(k.label('Email consumers'), p29Btn(k, '+ consumer', function () { change(1); }), p29Btn(k, '− consumer', function () { change(-1); }));
  k.explain('Email consumers', 'Adds or removes a consumer in the email group, which triggers a rebalance: the generation goes up and the chips on the right show the new owner of each partition. With 4 consumers on 3 partitions one is idle.', memRow);
  var aSeg = k.seg([['range', 'Range'], ['rr', 'Round robin']], assignor, function (v) { assignor = v; gen++; reassign(); lastNew = null; note.say('The email group now uses the <b>' + (v === 'range' ? 'range' : 'round-robin') + '</b> assignor (a strategy). Changing it is a rebalance too: generation ' + gen + '. With 2 consumers, range gives [0, 1] and [2]; round robin gives [0, 2] and [1].'); draw(); }, {
    name: 'Assignor', help: 'Swaps the strategy that shares partitions among the email consumers. Range hands out consecutive blocks; round robin deals them like cards. Compare the owner chips with 2 consumers.'
  });
  body.appendChild(pubRow);
  body.appendChild(pollRow);
  body.appendChild(k.tools(memRow, aSeg, k.button('Reset', function () { reset(); aSeg.set(assignor); draw(); note.say('Empty topic again: 3 partitions, billing with one consumer, email with e1 and e2.'); })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['compare', 'alice'], ['frontier', 'bob'], ['done', 'dave'], ['', 'ivan'], ['path', 'billing\'s committed offset'], ['active', 'email\'s committed offset']]));
  reset();
  ['alice', 'ivan', 'bob', 'dave', 'alice', null, 'bob', 'ivan', 'alice'].forEach(function (key) { publish(key); });
  pollGroup('billing'); pollGroup('billing');
  pollGroup('email');
  lastNew = null; draw();
  note.say('Nine messages are published. Alice and bob share partition 2 (their hashes give the same remainder), dave has partition 1 and ivan partition 0. Billing has polled twice, email once: the billing markers above each log and the email markers below it sit at different offsets in the same logs. The chip on the right of each partition names the email consumer that reads it. Publish, poll, or add a consumer.');
});

/* ================= flows ================= */
DSA.viz('p29-flows', function (body, k) {
  var FLOWS = {
    publish: { actors: [{ id: 'a', name: 'Order service', short: 'App' }, { id: 'p', name: 'Producer' }, { id: 'h', name: 'Partitioner', short: 'Hash' }, { id: 't', name: 'Topic' }, { id: 'l', name: 'Partition 2', short: 'P2' }],
      intro: 'Publishing one message: the order service sends payment "pay-1" for alice to the topic <code>payments</code>, which has 3 partitions. Press play, or step with the arrows.', msgs: [
        { from: 'a', to: 'p', text: 'send(alice, pay-1)', note: '<code>send("payments", "alice", "pay-1")</code> on the request thread.' },
        { from: 'p', to: 't', text: 'partitionCount()', note: 'The producer finds the topic through the broker and asks how many partitions it has.' },
        { from: 't', to: 'p', text: '3', kind: 'return', note: 'Three. The count is fixed when the topic is created, so the next step always gives the same answer for the same key.' },
        { from: 'p', to: 'h', text: 'partition(alice, 3)', note: 'The partitioner is a strategy: here, hash the key.' },
        { from: 'h', to: 'p', text: '2', kind: 'return', note: 'FNV-1a("alice") mod 3 = 2. Every alice message goes to partition 2.' },
        { from: 'p', to: 't', text: 'append(2, msg)', note: 'The topic routes the append to partition 2 only. Producers writing to partitions 0 and 1 are not involved.' },
        { from: 't', to: 'l', text: 'append(msg)', note: 'The partition does the real work.' },
        { from: 'l', to: 'l', text: 'lock; offset = size', kind: 'self', note: 'It takes <b>its own</b> lock and reads its length, say 7: that is the new offset. Another producer to partition 2 waits here; producers to other partitions do not.' },
        { from: 'l', to: 'l', text: 'store; size = 8', kind: 'self', note: 'It stores the message in slot 7, then publishes the new length 8. Readers that read the length from now on can see offset 7.' },
        { from: 'l', to: 't', text: 'offset 7', kind: 'return', note: 'Unlock and return the record. Push subscribers were handed it before the unlock.' },
        { from: 'p', to: 'a', text: '(P2, offset 7)', kind: 'return', note: 'The producer learns where the message went. No consumer was involved: publishing never waits for readers.' }
      ] },
    poll: { actors: [{ id: 'a', name: 'Billing code', short: 'App' }, { id: 'c', name: 'Consumer b1', short: 'b1' }, { id: 'g', name: 'Group billing', short: 'Group' }, { id: 'l', name: 'Partition 2', short: 'P2' }, { id: 'o', name: 'OffsetStore', short: 'Offsets' }],
      intro: 'Poll, process, commit: consumer b1 of the group <code>billing</code> owns partition 2, and the group\'s committed offset there is 5.', msgs: [
        { from: 'a', to: 'c', text: 'poll(100)', note: 'The application asks for up to 100 records.' },
        { from: 'c', to: 'g', text: 'assignmentOf(b1)', note: 'First, which partitions does b1 own, and in which generation?' },
        { from: 'g', to: 'c', text: 'gen 3, [2]', kind: 'return', note: 'Generation 3, partition 2. The generation is new to b1, so its positions must be reset.' },
        { from: 'c', to: 'o', text: 'committed(P2)', note: 'It asks where the group left off in partition 2.' },
        { from: 'o', to: 'c', text: '5', kind: 'return', note: 'Offset 5: the next message the group has not finished.' },
        { from: 'c', to: 'l', text: 'read(5, 100)', note: 'A read takes no lock. It reads the published length (8), then slots 5 to 7.' },
        { from: 'l', to: 'c', text: 'offsets 5, 6, 7', kind: 'return', note: 'Three records. b1\'s position in partition 2 becomes 8, in memory only.' },
        { from: 'c', to: 'a', text: '3 records', kind: 'return', note: 'The application gets the records.' },
        { from: 'a', to: 'a', text: 'process 5, 6, 7', kind: 'self', note: 'It bills each payment. A crash here means nothing was committed, so they come back: at-least-once.' },
        { from: 'a', to: 'c', text: 'commit()', note: 'Only after processing does it commit.' },
        { from: 'c', to: 'g', text: 'commit(b1, gen 3, {2: 8})', note: 'The commit carries b1\'s generation, so the group can refuse it if a rebalance happened in between.' },
        { from: 'g', to: 'o', text: 'P2 → 8', note: 'Generation 3 is current, so the group stores 8: the next poll after any restart starts at 8.' },
        { from: 'g', to: 'c', text: 'ok', kind: 'return', note: 'Committed. The group\'s lag in partition 2 is now 0.' }
      ] },
    rebalance: { actors: [{ id: 'n', name: 'Consumer e3', short: 'e3' }, { id: 'g', name: 'Group email', short: 'Group' }, { id: 's', name: 'Assignor' }, { id: 'e', name: 'Consumer e1', short: 'e1' }, { id: 'o', name: 'OffsetStore', short: 'Offsets' }],
      intro: 'A rebalance: the email group has e1 [0, 1] and e2 [2] in generation 2. e1 has polled partition 1 but not yet committed. Now e3 starts.', msgs: [
        { from: 'n', to: 'g', text: 'join(e3)', note: 'A new copy of the email service starts and joins the group.' },
        { from: 'g', to: 'g', text: 'generation 2 → 3', kind: 'self', note: 'Under the group\'s lock: the member list changes and the generation goes up. Every old assignment is now out of date.' },
        { from: 'g', to: 's', text: 'assign([e1,e2,e3], 3)', note: 'The assignor (range here) gets the sorted members and the partition count.' },
        { from: 's', to: 'g', text: 'e1 [0], e2 [1], e3 [2]', kind: 'return', note: 'One partition each. Partition 1 moved from e1 to e2.' },
        { from: 'g', to: 'n', text: 'joined', kind: 'return', note: 'e3 is a member. Its first poll will read partition 2 from the committed offset.' },
        { from: 'e', to: 'g', text: 'commit(gen 2)', note: 'e1 finishes its batch from partition 1 and commits with its old generation.' },
        { from: 'g', to: 'e', text: 'refused: gen 3', kind: 'return', note: '<b>Refused</b> (CommitFailedException). Partition 1 now belongs to e2; if e1\'s commit were accepted it could move e2\'s offset. This is fencing.' },
        { from: 'e', to: 'g', text: 'poll → assignmentOf', note: 'e1 polls again and asks for its assignment.' },
        { from: 'g', to: 'e', text: 'gen 3, [0]', kind: 'return', note: 'Generation 3: only partition 0 now.' },
        { from: 'e', to: 'o', text: 'committed(P0)', note: 'e1 drops all its positions and starts from the committed offsets, even for partition 0, which it kept.' },
        { from: 'o', to: 'e', text: 'offset', kind: 'return', note: 'e2 will do the same for partition 1 and read again what e1 processed but could not commit: at-least-once.' }
      ] },
    crash: { actors: [{ id: 'c', name: 'Consumer r1', short: 'r1' }, { id: 'l', name: 'Partition 0', short: 'P0' }, { id: 'g', name: 'Group receipts', short: 'Group' }, { id: 'o', name: 'OffsetStore', short: 'Offsets' }, { id: 'd', name: 'Consumer r2', short: 'r2' }],
      intro: 'Redelivery after a crash: r1 and r2 are in the group <code>receipts</code>; r1 owns partition 0, whose committed offset is 4.', msgs: [
        { from: 'c', to: 'l', text: 'read(4, 3)', note: 'r1 polls and reads offsets 4, 5 and 6.' },
        { from: 'l', to: 'c', text: 'offsets 4, 5, 6', kind: 'return', note: 'Three payments.' },
        { from: 'c', to: 'c', text: 'send 3 receipts', kind: 'self', note: 'r1 sends a receipt email for each. The emails have left the building.' },
        { from: 'c', to: 'c', text: 'crash', kind: 'self', note: 'The process dies before <code>commit()</code>. The committed offset is still 4.' },
        { from: 'g', to: 'g', text: 'remove r1; gen + 1', kind: 'self', note: 'The group notices r1 is gone (Kafka: missed heartbeats; this code: <code>close()</code>) and rebalances. r2 now owns partition 0.' },
        { from: 'd', to: 'g', text: 'assignmentOf(r2)', note: 'r2\'s next poll sees the new generation.' },
        { from: 'g', to: 'd', text: '[0]', kind: 'return', note: 'Partition 0.' },
        { from: 'd', to: 'o', text: 'committed(P0)', note: 'Where did the group leave off?' },
        { from: 'o', to: 'd', text: '4', kind: 'return', note: 'Offset 4, because r1 never committed 7.' },
        { from: 'd', to: 'l', text: 'read(4, 3)', note: 'r2 reads offsets 4, 5 and 6: the same three payments.' },
        { from: 'd', to: 'd', text: 'send 3 receipts', kind: 'self', note: 'Three customers get a <b>second</b> receipt, unless the handler is idempotent and remembers which payments it already handled.' },
        { from: 'd', to: 'g', text: 'commit({0: 7})', note: 'Now the offset moves to 7. Nothing was lost; three messages were processed twice. That is at-least-once.' }
      ] }
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['publish', 'Publish'], ['poll', 'Poll, process, commit'], ['rebalance', 'Rebalance'], ['crash', 'Crash and redelivery']], 'publish', function (v) { load(v); }, {
    name: 'Flow',
    help: 'Picks which flow the diagram plays. Publish shows the partitioner and the per-partition lock; poll shows when the offset is saved; rebalance shows a stale commit being refused; crash shows why at-least-once repeats messages.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1700, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'broker flow', actors: F.actors, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('publish');
});

/* ================= delivery guarantees ================= */
DSA.viz('p29-delivery', function (body, k) {
  var order = 'after', crash = 'between', idem = 'off';
  var LOG = ['pay-1', 'pay-2', 'pay-3', 'pay-4', 'pay-5', 'pay-6'];
  function run() {
    var committed = 2, position = 2, batch = [], sent = {}, handled = {}, who = 'c1', state = 'ready', out = [], skipped = [];
    LOG.forEach(function (p, i) { sent[p] = i < 2 ? 1 : 0; if (i < 2) handled[p] = true; });
    function snap(note) { out.push({ committed: committed, position: position, batch: batch.slice(), sent: Object.assign({}, sent), who: who, state: state, note: note }); }
    snap('Consumer <b>c1</b> sends a receipt email for each payment. pay-1 and pay-2 are done and committed: the committed offset is <b>2</b>. ' +
      (order === 'after' ? 'This consumer processes first, then commits.' : 'This consumer commits first, then processes.'));
    function pollStep() {
      batch = [position, position + 1].filter(function (o) { return o < LOG.length; });
      position = batch[batch.length - 1] + 1; state = 'polled';
      snap('<b>' + who + '</b> polls from offset ' + batch[0] + ' and gets ' + batch.map(function (o) { return LOG[o]; }).join(' and ') + '. Its position is now ' + position + ', in its memory only.');
    }
    function process() {
      var dup = [];
      batch.forEach(function (o) {
        var p = LOG[o];
        if (idem === 'on' && handled[p]) { skipped.push(p); dup.push(p + ' skipped (seen)'); return; }
        sent[p]++; handled[p] = true;
        if (sent[p] > 1) dup.push(p);
      });
      state = 'processed';
      snap('<b>' + who + '</b> processes: receipts for ' + batch.map(function (o) { return LOG[o]; }).join(' and ') + '.' +
        (dup.length ? (idem === 'on' ? ' The idempotent handler finds ' + skipped.join(', ') + ' in its set of handled payments and sends nothing.' : ' <b>' + dup.join(' and ') + ' get a second receipt.</b>') : ''));
    }
    function commit() {
      committed = position; state = 'committed';
      snap('<b>' + who + '</b> commits offset <b>' + committed + '</b>: the group will continue there after any restart.');
    }
    function steps(withCrash) {
      pollStep();
      if (withCrash && crash === 'poll') return true;
      if (order === 'after') process(); else commit();
      if (withCrash && crash === 'between') return true;
      if (order === 'after') commit(); else process();
      return false;
    }
    var crashed = steps(true);
    if (crashed) {
      state = 'crashed';
      snap('<b>c1 crashes</b> ' + (crash === 'poll' ? 'right after the poll, before doing anything with the batch' : 'between the two steps, after it ' + (order === 'after' ? 'sent the receipts but before it committed' : 'committed but before it sent the receipts')) + '. Its in-memory position is gone; the committed offset is still <b>' + committed + '</b>.');
      who = 'c2'; position = committed; batch = []; state = 'ready';
      snap('The group rebalances and <b>c2</b> takes the partition. It starts at the committed offset, <b>' + committed + '</b>.');
      steps(false);
    }
    var dupes = LOG.filter(function (p) { return sent[p] > 1; }), lost = LOG.filter(function (p, i) { return i < committed && sent[p] === 0; });
    var verdict;
    if (lost.length) verdict = '<b>Lost: ' + lost.join(', ') + '.</b> The offset was committed past them but they were never processed. That is at-most-once: commit first, and a crash in between drops messages for good.';
    else if (dupes.length) verdict = '<b>Duplicated: ' + dupes.join(', ') + '.</b> Nothing was lost, but those customers got two receipts. That is at-least-once: process first, and a crash in between repeats messages. Turn on the idempotent handler.';
    else if (skipped.length) verdict = '<b>Each receipt sent once.</b> The batch was delivered twice, but the idempotent handler skipped ' + skipped.join(', ') + ' the second time: at-least-once delivery, processed-once effect.';
    else verdict = '<b>Each receipt sent once.</b> ' + (crashed ? 'The crash fell where nothing had been done yet, so the batch was read again and processed once.' : 'With no crash every order works; the guarantees only differ when something fails.');
    snap(verdict);
    return out;
  }
  var svg = k.s('svg', { viewBox: '0 0 440 262', role: 'img', 'aria-label': 'a partition, a consumer and the receipts it sent' });
  var vars = k.vars();
  function draw(f) {
    svg.textContent = '';
    p29Text(k, svg, 'p29-lbl', 6, 9, 'partition 0 of payments', 'start');
    var CW2 = 70, X = 10;
    LOG.forEach(function (p, i) {
      var inBatch = f.batch.indexOf(i) >= 0, cls = 'p29-cell' + (inBatch ? ' s-active' : (i < f.committed ? ' s-done' : ''));
      svg.appendChild(k.s('rect', { class: cls, x: X + i * CW2 + 2, y: 52, width: CW2 - 4, height: 30, rx: 5 }));
      p29Text(k, svg, 'p29-mono', X + i * CW2 + CW2 / 2, 67, p);
      p29Text(k, svg, 'p29-small', X + i * CW2 + CW2 / 2, 94, String(i));
    });
    var cx = X + f.committed * CW2;
    svg.appendChild(k.s('path', { class: 'p29-mk-b', d: 'M' + (cx - 6) + ',40 L' + (cx + 6) + ',40 L' + cx + ',48Z' }));
    svg.appendChild(k.s('path', { class: 'p29-mk-b', d: 'M' + cx + ',48 V86', 'stroke-width': 2.5 }));
    p29Text(k, svg, 'p29-mkl-b', Math.max(48, Math.min(392, cx)), 31, 'committed ' + f.committed);
    var g = k.s('g', { class: f.state === 'crashed' ? 's-bad' : 's-active' });
    g.appendChild(k.s('rect', { class: 'p29-box', x: 10, y: 112, width: 420, height: 40, rx: 10 }));
    var words = { ready: 'ready', polled: 'polled, position ' + f.position, processed: 'processed the batch', committed: 'committed ' + f.committed, crashed: 'CRASHED' };
    p29Text(k, g, 'p29-lblb', 220, 132, 'Consumer ' + f.who + ': ' + words[f.state]);
    svg.appendChild(g);
    p29Text(k, svg, 'p29-lbl', 6, 172, 'receipts sent', 'start');
    LOG.forEach(function (p, i) {
      var n = f.sent[p], expected = i < Math.max(f.committed, 2);
      var cls = n > 1 ? 's-bad' : n === 1 ? 's-done' : (expected ? 's-bad' : '');
      var c = k.s('g', { class: cls });
      c.appendChild(k.s('rect', { class: 'p29-chip', x: X + i * CW2 + 2, y: 187, width: CW2 - 4, height: 54, rx: 8 }));
      p29Text(k, c, 'p29-chipt', X + i * CW2 + CW2 / 2, 202, p);
      p29Text(k, c, 'p29-lblb', X + i * CW2 + CW2 / 2, 224, '×' + n);
      svg.appendChild(c);
    });
    var dupes = 0, lost = 0;
    LOG.forEach(function (p, i) { if (f.sent[p] > 1) dupes++; if (i < f.committed && f.sent[p] === 0) lost++; });
    vars.set({ committed: f.committed, 'sent twice': dupes, lost: lost });
  }
  var player;
  function rebuild() { player.set(run()); }
  body.appendChild(k.tools(k.seg([['after', 'Process, then commit'], ['before', 'Commit, then process']], order, function (v) { order = v; rebuild(); }, {
    name: 'Commit order', help: 'When the consumer saves its offset. Commit after processing risks a repeat; commit before processing risks a loss. You only see the difference when the consumer crashes between the two.'
  })));
  body.appendChild(k.tools(k.seg([['none', 'No crash'], ['poll', 'Crash after poll'], ['between', 'Crash between steps']], crash, function (v) { crash = v; rebuild(); }, {
    name: 'Crash', help: 'Where consumer c1 dies. After the poll nothing has happened yet, so the batch is read again and handled once. Between the steps is the dangerous spot: watch the receipts row turn red.'
  })));
  body.appendChild(k.tools(k.seg([['off', 'Plain handler'], ['on', 'Idempotent handler']], idem, function (v) { idem = v; rebuild(); }, {
    name: 'Handler', help: 'An idempotent handler remembers which payments it has handled and skips repeats. It turns at-least-once delivery into a once-only effect. It cannot bring back a lost message.'
  })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  player = k.player({ frames: run(), interval: 1800, draw: draw });
  body.appendChild(k.legend([['active', 'in the current batch'], ['done', 'committed / sent once'], ['bad', 'sent twice or lost'], ['path', 'committed offset']]));
});

/* ================= consumer states ================= */
DSA.viz('p29-states', function (body, k) {
  var gen = 1, polled = 0;
  var sm = k.stateMachine({
    label: 'a consumer in a group',
    states: [
      { id: 'join', name: 'Joining', x: 85, y: 60, initial: true },
      { id: 'cons', name: 'Consuming', x: 320, y: 60 },
      { id: 'reb', name: 'Rebalancing', x: 320, y: 250 },
      { id: 'left', name: 'Left', x: 85, y: 250, final: true }
    ],
    transitions: [
      { from: 'join', to: 'cons', event: 'assigned', action: function () { polled = 0; }, note: 'The group computed an assignment and this consumer got its partitions for the current generation. It starts at the committed offsets.' },
      { from: 'cons', to: 'cons', event: 'poll', side: 'top', action: function () { polled += 3; }, note: 'It reads up to the max from its positions; the positions move in memory only.' },
      { from: 'cons', to: 'cons', event: 'commit', side: 'right', action: function () { polled = 0; }, note: 'Its generation matches the group\'s, so the commit is accepted and the committed offsets move.' },
      { from: 'cons', to: 'reb', event: 'rebalance', action: function () { gen++; }, note: 'Another member joined or left. The group\'s generation went up, so this consumer\'s assignment is out of date. Anything polled but not committed will be read again.' },
      { from: 'reb', to: 'cons', event: 'assigned', action: function () { polled = 0; }, note: 'Its next poll fetched the new assignment. It drops its old positions and starts from the committed offsets of its partitions.' },
      { from: 'cons', to: 'left', event: 'leave', note: 'It closed (or crashed). The group rebalances without it; whatever it had not committed goes to the next owner.' },
      { from: 'reb', to: 'left', event: 'leave', note: 'It left during the rebalance.' },
      { from: 'join', to: 'left', event: 'leave', note: 'It gave up before getting an assignment.' }
    ]
  });
  var vars = k.vars();
  function sync() { vars.set({ 'group generation': gen, 'polled, not committed': polled }); }
  var btns = k.stateButtons(sm, [['assigned', 'assigned'], ['poll', 'poll'], ['commit', 'commit'], ['rebalance', 'rebalance'], ['leave', 'leave']], {
    name: 'Events',
    help: 'Each button sends one event to the consumer. Arrows from the current state are bold. Try commit while Rebalancing: there is no arrow, so it is refused, like a commit with an old generation. Reset starts again.',
    say: function (res) {
      if (!res.ok && res.event === 'commit' && res.from === 'reb') return '<b>Commit refused.</b> The consumer is Rebalancing: its generation is older than the group\'s (' + gen + '), so the group throws <code>CommitFailedException</code>. Its ' + polled + ' polled messages will be read again by whoever owns those partitions now. Press <b>assigned</b>.';
      return null;
    }
  });
  sm.on(function (res) { if (res.reset) { gen = 1; polled = 0; } sync(); });
  body.appendChild(btns.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(btns.note);
  sync();
});

/* ================= the append race ================= */
DSA.viz('p29-race', function (body, k) {
  var mode = 'none';
  function run() {
    var log = ['m0', 'm1', 'm2', 'm3', null, null, null], size = 4, out = [];
    var th = { A: { msg: 'x', off: null, what: 'ready' }, B: { msg: 'y', off: null, what: 'ready' } }, holder = null;
    var xStored = false;
    function snap(who, note) { out.push({ log: log.slice(), size: size, th: JSON.parse(JSON.stringify(th)), who: who, holder: holder, lost: xStored && log.indexOf('x') < 0 ? 1 : 0, note: note }); }
    snap(null, mode === 'none'
      ? 'Producers A and B each append one message to the same partition, which holds offsets 0 to 3. An append is three steps: read the length, store in that slot, add one to the length. <b>No lock.</b>'
      : 'The same two appends, but each producer holds the <b>partition\'s lock</b> for all three steps.');
    var steps = mode === 'none'
      ? [['A', 'read'], ['B', 'read'], ['A', 'store'], ['B', 'store'], ['A', 'inc'], ['B', 'inc']]
      : [['A', 'lock'], ['B', 'lock'], ['A', 'read'], ['A', 'store'], ['A', 'inc'], ['A', 'unlock'], ['B', 'lock'], ['B', 'read'], ['B', 'store'], ['B', 'inc'], ['B', 'unlock']];
    var seenB = false;
    steps.forEach(function (s) {
      var t = th[s[0]], who = s[0];
      if (s[1] === 'lock') {
        if (holder && holder !== who) { t.what = 'waits for the lock'; snap(who, 'Producer ' + who + ' tries to take the lock, but ' + holder + ' holds it, so ' + who + ' <b>waits</b>.'); return; }
        holder = who; t.what = 'holds the lock'; snap(who, 'Producer ' + who + ' takes the partition\'s lock.' + (seenB ? ' It was waiting for A.' : '')); return;
      }
      if (s[1] === 'unlock') { holder = null; t.what = 'done, offset ' + t.off; seenB = true; snap(who, 'Producer ' + who + ' releases the lock. Its message has offset ' + t.off + ', and the length is ' + size + '.'); return; }
      if (s[1] === 'read') { t.off = size; t.what = 'read length ' + size; snap(who, 'Producer ' + who + ' reads the length: <b>' + size + '</b>. So its offset will be ' + size + '.' + (mode === 'none' && who === 'B' ? ' A has read the same length and not stored yet, so <b>both have offset 4</b>.' : '')); return; }
      if (s[1] === 'store') {
        var over = log[t.off];
        log[t.off] = t.msg; t.what = 'stored ' + t.msg + ' at ' + t.off; if (t.msg === 'x') xStored = true;
        snap(who, 'Producer ' + who + ' stores <code>' + t.msg + '</code> in slot ' + t.off + '.' + (over && over !== t.msg && t.off >= 4 ? ' That slot held <code>' + over + '</code>: <b>A\'s message is overwritten</b>.' : '')); return;
      }
      if (s[1] === 'inc') {
        size = mode === 'none' ? t.off + 1 : size + 1; t.what = 'length = ' + size;
        snap(who, 'Producer ' + who + ' sets the length to <b>' + size + '</b>' + (mode === 'none' && who === 'B' ? ', the same value A wrote. Both producers were told "offset 4", the log grew by one, and <code>x</code> is gone.' : '.'));
      }
    });
    var lost = log.indexOf('x') < 0 ? 1 : 0;
    snap(null, lost ? '<b>Result:</b> one message lost, one offset given out twice. The tests on this page would catch it: offsets must be contiguous and every message present.' : '<b>Result:</b> offsets 4 and 5, both messages kept. B waited only while A held the lock; a producer to another partition would not have waited at all.');
    return out;
  }
  var svg = k.s('svg', { viewBox: '0 0 440 200', role: 'img', 'aria-label': 'two producers appending to one partition' });
  var vars = k.vars();
  function lane(x, name, t, on, holds) {
    var g = k.s('g', { class: on ? 's-active' : '' });
    g.appendChild(k.s('rect', { class: 'p29-box', x: x, y: 6, width: 208, height: 62, rx: 10 }));
    p29Text(k, g, 'p29-lblb', x + 12, 24, 'Producer ' + name + ' → ' + t.msg + (holds ? ' · lock' : ''), 'start');
    p29Text(k, g, 'p29-lbl', x + 12, 50, t.what, 'start');
    svg.appendChild(g);
  }
  function draw(f) {
    svg.textContent = '';
    lane(6, 'A', f.th.A, f.who === 'A', f.holder === 'A');
    lane(226, 'B', f.th.B, f.who === 'B', f.holder === 'B');
    p29Text(k, svg, 'p29-lbl', 6, 92, 'partition log', 'start');
    var CW3 = 60;
    f.log.forEach(function (m, i) {
      var cls = 'p29-cell' + (m === 'x' || m === 'y' ? ' s-active' : (m ? ' s-done' : ''));
      svg.appendChild(k.s('rect', { class: cls, x: 10 + i * CW3 + 2, y: 108, width: CW3 - 4, height: 34, rx: 5 }));
      p29Text(k, svg, 'p29-mono', 10 + i * CW3 + CW3 / 2, 125, m || '');
      p29Text(k, svg, 'p29-small', 10 + i * CW3 + CW3 / 2, 156, String(i));
    });
    var lx = 10 + f.size * CW3;
    svg.appendChild(k.s('path', { class: 'p29-mk-e', d: 'M' + lx + ',102 V170', 'stroke-width': 2.5 }));
    p29Text(k, svg, 'p29-mkl-e', Math.min(400, lx), 184, 'length ' + f.size);
    vars.set({ length: f.size, 'A got offset': f.th.A.off == null ? '–' : f.th.A.off, 'B got offset': f.th.B.off == null ? '–' : f.th.B.off, lock: mode === 'none' ? 'none' : (f.holder ? 'held by ' + f.holder : 'free'), 'messages lost': f.lost });
  }
  body.appendChild(k.tools(k.seg([['none', 'No lock'], ['lock', 'Lock per partition']], mode, function (v) { mode = v; player.set(run()); }, {
    name: 'No lock / Lock per partition',
    help: 'Picks how the partition appends. Without a lock both producers read length 4 before either stores, so both get offset 4 and one message overwrites the other. With the partition\'s lock B waits until A has finished all three steps.'
  })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  var player = k.player({ frames: run(), interval: 1600, draw: draw });
  body.appendChild(k.legend([['active', 'acting now / new message'], ['done', 'earlier messages']]));
});

/* ================= push vs pull with a slow subscriber ================= */
DSA.viz('p29-pushpull', function (body, k) {
  var RATE = 10, FAST = 15, CAP = 8, SHOW = 14;
  var mode = 'block', slow = 3, paused = !!k.reduced;
  var t, pc, fc, sc, fq, sq, end, fpos, spos, fGot, sGot, dropF, dropS, waitT, published;
  var NAMES = { block: 'push, publisher waits', unbounded: 'push, unbounded queues', bounded: 'push, bounded queues', pull: 'pull from the log' };
  function reset() { t = 0; pc = 0; fc = 0; sc = 0; fq = 0; sq = 0; end = 0; fpos = 0; spos = 0; fGot = 0; sGot = 0; dropF = 0; dropS = 0; waitT = 0; published = 0; }
  function slice(dt) {
    t += dt;
    fc += FAST * dt; sc += slow * dt;
    if (mode === 'pull') {
      while (fc >= 1 && fpos < end) { fpos++; fGot++; fc -= 1; }
      while (sc >= 1 && spos < end) { spos++; sGot++; sc -= 1; }
    } else {
      while (fc >= 1 && fq > 0) { fq--; fGot++; fc -= 1; }
      while (sc >= 1 && sq > 0) { sq--; sGot++; sc -= 1; }
    }
    if (fc > 1) fc = 1; if (sc > 1) sc = 1;
    pc += RATE * dt;
    while (pc >= 1) {
      if (mode === 'block' && (sq >= CAP || fq >= CAP)) { waitT += dt; pc = 1; break; }
      pc -= 1; published++;
      if (mode === 'pull') end++;
      else if (mode === 'bounded') { if (fq < CAP) fq++; else dropF++; if (sq < CAP) sq++; else dropS++; }
      else { fq++; sq++; }
    }
  }
  function step(dt) { for (var left = Math.min(dt, 0.1); left > 1e-9; left -= 0.002) slice(Math.min(0.002, left)); }
  var svg = k.s('svg', { viewBox: '0 0 440 250', role: 'img', 'aria-label': 'a publisher, a fast and a slow subscriber' });
  var vars = k.vars({ flash: false });
  var note = p29Note(k);
  function laneDraw(y, name, speed, n, held, dropped) {
    var g = k.s('g');
    g.appendChild(k.s('rect', { class: 'p29-box', x: 6, y: y, width: 428, height: 78, rx: 10 }));
    p29Text(k, g, 'p29-lblb', 18, y + 16, name + ' · ' + speed + '/s', 'start');
    var label = mode === 'pull' ? 'lag ' + n + ' (no copies held)' : 'queue ' + n + (mode === 'bounded' ? ' / ' + CAP : '') + (dropped ? ' · dropped ' + dropped : '');
    p29Text(k, g, 'p29-lbl', 428, y + 16, label, 'end');
    for (var i = 0; i < SHOW; i++) {
      var on = i < n, cls = 'p29-cell' + (on ? (mode === 'pull' ? ' s-frontier' : (held && n >= CAP && mode !== 'unbounded' ? ' s-bad' : ' s-active')) : '');
      if (mode === 'bounded' && i >= CAP) cls += ' p29-dim';
      g.appendChild(k.s('rect', { class: cls, x: 18 + i * 25, y: y + 34, width: 21, height: 30, rx: 3 }));
    }
    if (n > SHOW) p29Text(k, g, 'p29-lblb', 428, y + 49, '+' + (n - SHOW), 'end');
    svg.appendChild(g);
  }
  function draw() {
    svg.textContent = '';
    var blocked = mode === 'block' && (sq >= CAP || fq >= CAP);
    var pg = k.s('g', { class: blocked ? 's-bad' : 's-active' });
    pg.appendChild(k.s('rect', { class: 'p29-box', x: 6, y: 6, width: 428, height: 44, rx: 10 }));
    p29Text(k, pg, 'p29-lblb', 220, 28, blocked ? 'Publisher: WAITING for the slow subscriber' : 'Publisher · ' + RATE + ' messages/s');
    svg.appendChild(pg);
    laneDraw(64, 'Fast subscriber', FAST, mode === 'pull' ? end - fpos : fq, false, dropF);
    laneDraw(158, 'Slow subscriber', slow, mode === 'pull' ? end - spos : sq, true, dropS);
    var held = mode === 'pull' ? 0 : fq + sq;
    vars.set({ mode: NAMES[mode], 'published/s': t > 0.5 ? (published / t).toFixed(1) : '–', 'fast got': fGot, 'slow got': sGot, 'copies held': held, 'publisher waited': t ? Math.round(waitT / t * 100) + '%' : '0%' });
    var say;
    if (slow >= RATE) say = 'The slow subscriber keeps up (' + slow + '/s against ' + RATE + '/s), so every mode looks fine. Drag its speed below ' + RATE + '.';
    else if (mode === 'block') say = 'The slow subscriber\'s queue is full, so the publisher <b>waits</b> on every message. Published per second falls to the slow subscriber\'s speed, and the <b>fast subscriber now gets only ' + slow + '/s too</b>. One slow reader sets everyone\'s pace: the failure the requirements forbid.';
    else if (mode === 'unbounded') say = 'Nobody waits and nothing is dropped, but the slow subscriber\'s queue grows by about ' + (RATE - slow) + ' messages every second, without limit. In a real process this ends in an out-of-memory crash, which takes the fast subscriber down too.';
    else if (mode === 'bounded') say = 'The publisher never waits and the fast subscriber gets everything. The slow subscriber\'s queue stops at ' + CAP + ' and new messages for it are <b>dropped and counted</b>. Memory is capped; the price is lost messages for the slow one only.';
    else say = 'Nothing is pushed and no copies are held per subscriber: there is one log, and each consumer keeps a position. The slow consumer\'s <b>lag</b> grows, but nothing is lost while the log keeps the messages, and the fast one is not affected. The consumer only asks for what it can handle: back-pressure for free.';
    note.say((paused ? '<b>Paused.</b> ' : '') + say);
  }
  var seg = k.seg([['block', 'Push, wait'], ['unbounded', 'Push, unbounded'], ['bounded', 'Push, bounded'], ['pull', 'Pull']], mode, function (v) { mode = v; reset(); draw(); }, {
    name: 'Delivery mode', help: 'How messages reach the two subscribers. Push modes hand each subscriber a copy in its own queue; "wait" makes the publisher block when a queue is full. Pull keeps one log and lets each consumer read at its own speed. The counters start again.'
  });
  var sl = k.slider({ label: 'Slow subscriber', min: 1, max: 15, step: 1, value: slow, fmt: function (v) { return v + '/s'; }, on: function (v) { slow = v; draw(); },
    help: 'How many messages per second the slow subscriber can handle. The publisher sends 10/s and the fast one handles 15/s. Below 10 the slow one falls behind, and the mode decides who pays.' });
  var bPause = k.button('Pause', function () { paused = !paused; bPause.textContent = paused ? 'Run' : 'Pause'; draw(); }, null,
    'Stops and restarts the clock, so you can read the queues and counters.');
  if (paused) bPause.textContent = 'Run';
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(sl, bPause, k.button('Reset', function () { reset(); draw(); })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'a queued copy'], ['frontier', 'unread, in the shared log'], ['bad', 'full queue: publisher waits']]));
  reset();
  for (var w = 0; w < 40; w++) step(0.1);
  draw();
  var since = 0;
  k.loop(function (dt) {
    if (paused) return;
    step(dt / 1000);
    since += dt;
    if (since > 100) { since = 0; draw(); }
  });
});
