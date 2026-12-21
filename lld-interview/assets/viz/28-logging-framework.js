/* Widgets for pages/28-logging-framework.html
   p28-classes   the class diagram of the logging framework (k.classDiagram); tap a class for its job
   p28-tree      logger tree explorer: tap a logger, set its own level and additivity, pick the level of a
                 message; shows the level walk (who decides the effective level) and the appender walk
                 (which appenders print it), computed by the same rules as Logger.effectiveLevel and
                 Logger.callAppenders in code/28-logging-framework/LoggingFramework.java
   p28-pipeline  one log call through the pipeline (k.player): level check, event, then two appenders, each
                 with its filter, layout and write; the file appender's layout is pattern or JSON
   p28-flows     four flows as sequence diagrams (k.sequence + k.player): sync write, async write, effective
                 level lookup, shutdown flush
   p28-race      two threads writing one line each in two pieces, without a lock and with a lock per appender;
                 frames come from running the schedule
   p28-async     a live async appender (k.loop): an app thread logging at a set rate, a disk writing at a set
                 speed, a 20-slot queue, and a full-queue policy (block, drop newest, drop low levels)
   p28-ext       the class diagram with "what changes?" for five extensions */

(function () {
  if (document.getElementById('p28-style')) return;
  var st = document.createElement('style');
  st.id = 'p28-style';
  st.textContent =
    '.p28-lbl{fill:var(--text-soft);font:700 13px var(--sans)}' +
    '.p28-lblb{fill:var(--text);font:700 14px var(--sans)}' +
    '.p28-mono{fill:var(--text);font:600 13px var(--mono)}' +
    '.p28-monob{fill:var(--text);font:700 14px var(--mono)}' +
    '.p28-chipt{fill:var(--i,var(--text));font:700 13px var(--mono)}' +
    '.p28-box{fill:color-mix(in srgb,var(--f,var(--v-idle)) 14%,var(--bg-card));stroke:var(--l,var(--border-strong));stroke-width:1.6}' +
    '.p28-chip{fill:var(--f,var(--bg-inset));stroke:var(--l,var(--border-strong));stroke-width:1.3}' +
    '.p28-row{cursor:pointer}' +
    '.p28-row .p28-hit{fill:transparent}' +
    '.p28-row.sel .p28-hit{fill:color-mix(in srgb,var(--v-active) 10%,transparent);stroke:var(--v-active);stroke-width:1.5}' +
    '.p28-link{fill:none;stroke:var(--border-strong);stroke-width:1.6}' +
    '.p28-link.s-path{stroke:var(--v-path);stroke-width:3}' +
    '.p28-dim{opacity:.35}' +
    '.p28-cell{fill:var(--bg-inset);stroke:var(--border-strong);stroke-width:1.2}' +
    '.p28-cell.lv-D{fill:var(--v-idle-line)}' +
    '.p28-cell.lv-I{fill:var(--v-frontier)}' +
    '.p28-cell.lv-W{fill:var(--v-compare)}' +
    '.p28-cell.lv-E{fill:var(--v-bad)}' +
    '.p28-arrow{stroke:var(--text-soft);stroke-width:1.8;fill:none}' +
    '.p28-spark{fill:none;stroke:var(--v-active);stroke-width:2}' +
    '.p28-axis{stroke:var(--border-strong);stroke-width:1.2}' +
    '.p28-out{margin-top:10px;display:grid;gap:8px}' +
    '.p28-out div{background:var(--bg-code);color:var(--text-code);border-radius:10px;padding:8px 12px;font:500 .78rem/1.5 var(--mono);white-space:pre-wrap;word-break:break-all;border:1px solid var(--border)}' +
    '.p28-out b{display:block;font:700 .72rem var(--sans);color:#9aa3b8;margin-bottom:2px;text-transform:uppercase;letter-spacing:.04em}' +
    '.p28-out .none{color:#7f8aa3;font-style:italic}';
  document.head.appendChild(st);
})();

function p28Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p28Text(k, parent, cls, x, y, s, anchor) {
  var t = k.s('text', { class: cls, x: x, y: y, 'text-anchor': anchor || 'middle', 'dominant-baseline': 'central' });
  t.textContent = s; parent.appendChild(t); return t;
}
var P28_LEVELS = ['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR'];
function p28Rank(l) { return P28_LEVELS.indexOf(l); }

/* ================= class diagrams ================= */
var P28_ROLE = {
  Mgr: ['LogManager', 'The <b>registry</b> and <b>factory</b> of loggers: <code>getLogger("com.shop.orders")</code> always returns the same object for a name, creating <code>com</code> and <code>com.shop</code> on the way so the tree has no gaps. A <code>ConcurrentHashMap</code> makes one logger per name even when two threads ask at once. <code>setLevel</code> is what the admin endpoint calls; <code>shutdown</code> stops (and flushes) every appender.', ['Logger']],
  Log: ['Log', 'The <b>facade</b>: the small interface application code depends on, the role SLF4J plays in Java. <code>info(format, args…)</code>, <code>debug(supplier)</code>, <code>isEnabled(level)</code>. Two classes implement it.', ['Logger', 'Nop']],
  Logger: ['Logger', 'One named logger. It holds a parent, an <b>own level or none</b>, an <b>additivity</b> flag and its appenders. <code>log</code> checks the <b>effective level</b> first (nearest level up the tree), then formats the message, copies the <b>MDC</b>, builds a <b>LogEvent</b> and hands it to its appenders and then its parent\'s, until additivity is off.', ['Mgr', 'Log', 'App', 'Event', 'MDC']],
  Nop: ['NopLog', 'The <b>null object</b>: a <code>Log</code> that does nothing. Used when logging is not configured, so code never checks for null. SLF4J 2 falls back to such a logger when it finds no binding.', ['Log']],
  MDC: ['MDC', 'The <b>mapped diagnostic context</b>: per-thread values such as the request id, kept in a <code>ThreadLocal</code>. The logger copies it into every event. <code>MDC.wrap(task)</code> carries it to another thread.', ['Logger']],
  Event: ['LogEvent', 'A <b>record</b>: time, level, logger name, thread, the message already formatted, a copy of the MDC, and the error. Immutable, so it is safe to hand to the async worker and every appender sees the same values.', ['Logger']],
  App: ['Appender', 'The <b>interface</b> for one destination: <code>append(event)</code>, plus <code>start</code> and <code>stop</code>. A logger holds any number; one appender can be shared by several loggers (hollow diamond).', ['Logger', 'Async', 'Abs']],
  Filter: ['Filter', 'An <b>interface</b> with one method: should this appender take this event? <code>ThresholdFilter(WARN)</code> keeps only WARN and ERROR; any lambda works too. A <b>strategy</b>, per appender.', ['Abs']],
  Async: ['AsyncAppender', 'An <code>Appender</code> that <b>wraps another appender</b> (its target). <code>append</code> only puts the event on a bounded <code>ArrayBlockingQueue</code>; one worker thread takes events and calls the target. When the queue is full it blocks, drops the newest, or drops TRACE/DEBUG/INFO, and counts what it dropped. <code>stop()</code> flushes with a poison pill.', ['App']],
  Abs: ['AbstractAppender', 'The <b>template method</b>: <code>append</code> is final and fixes the steps (started? filters, format outside the lock, write inside the appender\'s <b>own lock</b>, count failures instead of throwing). Subclasses write only <code>write(line)</code>.', ['App', 'Filter', 'Layout', 'File']],
  File: ['FileAppender', 'Appends lines to a file and flushes after each. <code>RollingFileAppender</code> extends it and renames <code>app.log</code> to <code>app.1.log</code> when the next line would not fit. <code>ConsoleAppender</code> and <code>ListAppender</code> (for tests) are its siblings.', ['Abs']],
  Layout: ['Layout', 'The <b>strategy</b> for turning an event into one line: <code>format(event)</code>. The appender does not know which one it has.', ['Abs', 'Pattern', 'Json']],
  Pattern: ['PatternLayout', 'Compiles a pattern such as <code>%d %level [%thread] %logger - %msg</code> once, into a list of small functions, so formatting never parses the pattern again. <code>%X{requestId}</code> prints an MDC value.', ['Layout']],
  Json: ['JsonLayout', 'One JSON object per line, with the MDC as extra fields and quotes and newlines escaped, so a log shipper can parse every line on its own.', ['Layout']]
};
var P28_POS = {
  Mgr: [85, 40], Log: [330, 40],
  Logger: [200, 150], Nop: [385, 150],
  MDC: [50, 265], Event: [355, 265],
  App: [200, 375], Filter: [380, 375],
  Async: [85, 485], Abs: [320, 485],
  Layout: [100, 600], File: [340, 600],
  Pattern: [75, 715], Json: [250, 715]
};
function p28Cls(pos, id, name, kind, fields, methods) {
  var p = pos[id];
  return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] };
}

DSA.viz('p28-classes', function (body, k) {
  var P = P28_POS;
  var classes = [
    p28Cls(P, 'Mgr', 'LogManager', null, ['- loggers: Map'], ['+ getLogger(name)']),
    p28Cls(P, 'Log', 'Log', 'interface', null, ['+ info(fmt, args)']),
    p28Cls(P, 'Logger', 'Logger', null, ['- level, additive'], ['+ log(lv, fmt, args)']),
    p28Cls(P, 'Nop', 'NopLog', 'enum'),
    p28Cls(P, 'MDC', 'MDC', null, ['- ThreadLocal map']),
    p28Cls(P, 'Event', 'LogEvent', 'record', ['level, msg, mdc']),
    p28Cls(P, 'App', 'Appender', 'interface', null, ['+ append(e)']),
    p28Cls(P, 'Filter', 'Filter', 'interface', null, ['+ allows(e)']),
    p28Cls(P, 'Async', 'AsyncAppender', null, ['- queue, worker']),
    p28Cls(P, 'Abs', 'AbstractAppender', 'abstract', ['- lock'], ['# write(line)']),
    p28Cls(P, 'File', 'FileAppender', null, ['- file, size']),
    p28Cls(P, 'Layout', 'Layout', 'interface', null, ['+ format(e)']),
    p28Cls(P, 'Pattern', 'PatternLayout'),
    p28Cls(P, 'Json', 'JsonLayout')
  ];
  var rels = [
    { from: 'Mgr', to: 'Logger', type: 'composition', toMult: '*' },
    { from: 'Logger', to: 'Log', type: 'implements' },
    { from: 'Nop', to: 'Log', type: 'implements' },
    { from: 'Logger', to: 'App', type: 'aggregation', toMult: '*' },
    { from: 'Logger', to: 'Event', type: 'dependency' },
    { from: 'Logger', to: 'MDC', type: 'dependency' },
    { from: 'Async', to: 'App', type: 'implements' },
    { id: 'Async-target', from: 'Async', to: 'App', type: 'association', directed: true, via: 'vh' },
    { from: 'Abs', to: 'App', type: 'implements' },
    { from: 'Abs', to: 'Filter', type: 'aggregation', toMult: '*' },
    { from: 'Abs', to: 'Layout', type: 'association', directed: true },
    { from: 'File', to: 'Abs', type: 'inherits' },
    { from: 'Pattern', to: 'Layout', type: 'implements' },
    { from: 'Json', to: 'Layout', type: 'implements' }
  ];
  var cd = k.classDiagram({ label: 'logging framework classes', classes: classes, relations: rels, maxBox: 210 });
  var note = p28Note(k);
  cd.onClass(function (id) {
    var r = P28_ROLE[id], m = {};
    Object.keys(P28_ROLE).forEach(function (x) { m[x] = 'dim'; });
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
  note.say('Fourteen classes. <b>LogManager</b> owns the <b>Logger</b>s; <b>Logger</b> and the null object <b>NopLog</b> implement the facade <b>Log</b>. A logger creates <b>LogEvent</b>s, reads the <b>MDC</b> and holds <b>Appender</b>s. <b>AbstractAppender</b> (template method) uses a <b>Layout</b> and <b>Filter</b>s; <b>AsyncAppender</b> wraps another appender (the arrow). Tap a class.');
});

DSA.viz('p28-ext', function (body, k) {
  var POS = {
    Logger: [80, 40], Event: [330, 40],
    Kafka: [85, 150], App: [250, 150],
    Filter: [75, 265], Abs: [320, 265],
    Sampling: [75, 375], File: [330, 375],
    Layout: [110, 485], Rolling: [333, 485],
    Json: [70, 595], Redact: [250, 595]
  };
  var classes = [
    p28Cls(POS, 'Logger', 'Logger', null, null, ['+ atInfo().kv(k, v)']),
    p28Cls(POS, 'Event', 'LogEvent', 'record', ['msg, mdc, fields']),
    p28Cls(POS, 'Kafka', 'KafkaAppender', null, ['- producer, topic']),
    p28Cls(POS, 'App', 'Appender', 'interface', null, ['+ append(e)']),
    p28Cls(POS, 'Filter', 'Filter', 'interface', null, ['+ allows(e)']),
    p28Cls(POS, 'Abs', 'AbstractAppender', 'abstract', null, ['# write(line)']),
    p28Cls(POS, 'Sampling', 'SamplingFilter', null, ['- buckets: Map']),
    p28Cls(POS, 'File', 'FileAppender', null, ['- file, size']),
    p28Cls(POS, 'Layout', 'Layout', 'interface', null, ['+ format(e)']),
    p28Cls(POS, 'Rolling', 'RollingFileAppender', null, ['- policy']),
    p28Cls(POS, 'Json', 'JsonLayout'),
    p28Cls(POS, 'Redact', 'RedactingLayout', null, ['- inner: Layout'])
  ];
  var rels = [
    { from: 'Logger', to: 'Event', type: 'dependency' },
    { from: 'Logger', to: 'App', type: 'aggregation' },
    { from: 'Kafka', to: 'App', type: 'implements' },
    { from: 'Abs', to: 'App', type: 'implements' },
    { from: 'Abs', to: 'Filter', type: 'aggregation', toMult: '*' },
    { from: 'Sampling', to: 'Filter', type: 'implements' },
    { from: 'Abs', to: 'Layout', type: 'association', directed: true },
    { from: 'File', to: 'Abs', type: 'inherits' },
    { from: 'Rolling', to: 'File', type: 'inherits' },
    { from: 'Json', to: 'Layout', type: 'implements' },
    { from: 'Redact', to: 'Layout', type: 'implements' }
  ];
  var cd = k.classDiagram({ label: 'logging classes with extensions', classes: classes, relations: rels, maxBox: 215 });
  var CORE = ['Logger', 'Event', 'App', 'Filter', 'Abs', 'File', 'Layout', 'Json'], EXT = ['Kafka', 'Sampling', 'Rolling', 'Redact'];
  var CASES = {
    now: { changed: [], added: [], say: 'The core: a logger, its events, appenders with filters and a layout. Pick an extension: purple boxes must change, green boxes are new, faded boxes stay as they are. The manager, the MDC and the async appender are left out to keep the picture small.' },
    json: { changed: ['Logger', 'Event', 'Json'], added: [], say: '<b>Structured logs with fields.</b> Changed: <b>Logger</b> (the <code>Log</code> API) gains a fluent call such as <code>log.atInfo().kv("orderId", 42).log("paid")</code>, the shape of SLF4J 2\'s fluent API; <b>LogEvent</b> gains a map of fields; <b>JsonLayout</b> writes each field as its own JSON key. Appenders and filters do not change: they pass events through whatever is inside.' },
    kafka: { changed: [], added: ['Kafka'], say: '<b>A network or Kafka appender.</b> New: <b>KafkaAppender</b>, one more <b>Appender</b> that sends each line to a topic (in practice it would extend <code>AbstractAppender</code> to reuse the filters and layout). Changed: nothing. Wrap it in an <code>AsyncAppender</code>, because the network is slower than a disk, and decide what happens while the broker is down: drop, or fall back to a local file.' },
    sample: { changed: [], added: ['Sampling'], say: '<b>Sampling noisy logs.</b> New: <b>SamplingFilter</b>, one more <b>Filter</b>. It keeps a token bucket per logger and message pattern (the algorithm from page 27): the first N per second pass, then one in a hundred, and the rest are counted. Changed: nothing; filters were already per appender.' },
    rotate: { changed: [], added: ['Rolling'], say: '<b>Rotation by size or time.</b> New: <b>RollingFileAppender</b> extends <b>FileAppender</b>; before each write it asks its policy "time to roll?", and if so renames <code>app.log</code> to <code>app.1.log</code> and opens a fresh file, all under the appender\'s lock so no line is split. A <code>RollingPolicy</code> interface (size, time, both) is the next step. Changed: nothing.' },
    redact: { changed: [], added: ['Redact'], say: '<b>Redaction of secrets.</b> New: <b>RedactingLayout</b>, a <b>decorator</b>: it implements <b>Layout</b>, wraps another layout, and masks card numbers, tokens and <code>password=…</code> in the finished line. A filter could only drop the whole line. Changed: nothing. It is a safety net; the rule is still not to log secrets.' }
  };
  var note = p28Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['json', 'Structured fields'], ['kafka', 'Kafka appender'], ['sample', 'Sampling'], ['rotate', 'Rotation'], ['redact', 'Redaction']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});

/* ================= logger tree explorer ================= */
DSA.viz('p28-tree', function (body, k) {
  /* the same rules as Logger.effectiveLevel and Logger.callAppenders */
  var NODES = [
    { id: 'ROOT', name: 'ROOT', parent: null, depth: 0, level: 'INFO', add: true, apps: ['Console'] },
    { id: 'com', name: 'com', parent: 'ROOT', depth: 1, level: null, add: true, apps: [] },
    { id: 'shop', name: 'com.shop', parent: 'com', depth: 2, level: 'DEBUG', add: true, apps: ['shop.log'] },
    { id: 'orders', name: 'com.shop.orders', parent: 'shop', depth: 3, level: null, add: true, apps: [] },
    { id: 'audit', name: 'com.shop.audit', parent: 'shop', depth: 3, level: null, add: false, apps: ['audit.json'] },
    { id: 'db', name: 'org.db', parent: 'ROOT', depth: 1, level: null, add: true, apps: [] }
  ];
  var by = {}; NODES.forEach(function (n) { by[n.id] = n; });
  var sel = 'orders', msg = 'DEBUG';
  var RH = 50, TOP = 30, svg = k.s('svg', { viewBox: '0 0 440 ' + (TOP + NODES.length * RH + 6), role: 'img', 'aria-label': 'logger tree with levels and appenders' });
  var vars = k.vars();
  var note = p28Note(k);

  function resolve() {
    var walk = [], from = null;
    for (var n = by[sel]; n; n = by[n.parent]) { walk.push(n.id); if (n.level) { from = n.id; break; } }
    var eff = by[from].level, pass = p28Rank(msg) >= p28Rank(eff);
    var visited = [], printed = [], stoppedAt = null;
    if (pass) {
      for (var m = by[sel]; m; m = by[m.parent]) {
        visited.push(m.id);
        m.apps.forEach(function (a) { printed.push(a); });
        if (!m.add) { stoppedAt = m.id; break; }
      }
    }
    return { walk: walk, from: from, eff: eff, pass: pass, visited: visited, printed: printed, stoppedAt: stoppedAt };
  }
  function y(i) { return TOP + i * RH + RH / 2; }
  function draw() {
    var r = resolve();
    svg.textContent = '';
    p28Text(k, svg, 'p28-lbl', 14, 12, 'logger', 'start');
    p28Text(k, svg, 'p28-lbl', 268, 12, 'own level');
    p28Text(k, svg, 'p28-lbl', 380, 12, 'appenders');
    /* links (elbow from parent to child) */
    [false, true].forEach(function (pass) {               /* grey links first, the event's path on top */
      NODES.forEach(function (n, i) {
        if (!n.parent) return;
        var pi = NODES.indexOf(by[n.parent]), px = 20 + by[n.parent].depth * 18;
        var onPath = r.visited.indexOf(n.id) >= 0 && r.visited.indexOf(n.parent) >= 0;
        if (onPath !== pass) return;
        svg.appendChild(k.s('path', { class: 'p28-link' + (onPath ? ' s-path' : ''), d: 'M' + px + ',' + (y(pi) + 10) + 'V' + y(i) + 'H' + (14 + n.depth * 18) }));
      });
    });
    NODES.forEach(function (n, i) {
      var g = k.s('g', { class: 'p28-row' + (n.id === sel ? ' sel' : '') });
      g.appendChild(k.s('rect', { class: 'p28-hit', x: 2, y: y(i) - RH / 2 + 3, width: 436, height: RH - 6, rx: 8 }));
      var x0 = 20 + n.depth * 18;
      var dg = k.s('g', { class: 'g-node' + (r.walk.indexOf(n.id) >= 0 ? (n.id === r.from ? ' s-active' : ' s-compare') : '') });
      dg.appendChild(k.s('circle', { cx: x0, cy: y(i), r: 6 }));
      g.appendChild(dg);
      p28Text(k, g, n.id === sel ? 'p28-monob' : 'p28-mono', x0 + 12, y(i) - (n.add ? 0 : 8), n.name, 'start');
      if (!n.add && n.parent) p28Text(k, g, 'p28-lbl', x0 + 12, y(i) + 11, 'additivity off', 'start');
      /* own level chip */
      var lc = k.s('g', { class: n.id === r.from ? 's-active' : '' });
      lc.appendChild(k.s('rect', { class: 'p28-chip', x: 232, y: y(i) - 13, width: 72, height: 26, rx: 13 }));
      p28Text(k, lc, 'p28-chipt', 268, y(i), n.level || '·');
      g.appendChild(lc);
      /* appender chips */
      n.apps.forEach(function (a) {
        var hit = r.printed.indexOf(a) >= 0;
        var ac = k.s('g', { class: hit ? 's-done' : (r.pass ? 'p28-dim' : '') });
        ac.appendChild(k.s('rect', { class: 'p28-chip', x: 318, y: y(i) - 13, width: 118, height: 26, rx: 6 }));
        p28Text(k, ac, 'p28-chipt', 377, y(i), a);
        g.appendChild(ac);
      });
      g.addEventListener('click', function () { sel = n.id; sync(); draw(); });
      svg.appendChild(g);
    });
    var call = 'getLogger("' + by[sel].name + '").' + msg.toLowerCase() + '(…)';
    var levelWords = r.walk.map(function (id) { return by[id].name + (by[id].level ? ' has <b>' + by[id].level + '</b>' : ' has none'); }).join(', ');
    var say = '<code>' + k.esc(call) + '</code>. Level walk: ' + levelWords + ', so the effective level is <b>' + r.eff + '</b>. ';
    if (!r.pass) say += msg + ' is below ' + r.eff + ', so the call returns at once: no message is formatted, no event is built, nothing prints.';
    else {
      say += msg + ' ≥ ' + r.eff + ', so the event is built and climbs the tree: ' + r.visited.map(function (id) { return by[id].name; }).join(' → ') + '. ';
      say += r.printed.length ? 'Printed by <b>' + r.printed.join('</b> and <b>') + '</b>' : 'No logger on the way has an appender, so nothing prints';
      say += r.stoppedAt ? '; it stops at ' + by[r.stoppedAt].name + ' because its additivity is off.' : '.';
      if (r.printed.indexOf('Console') >= 0 && p28Rank(msg) < p28Rank(by.ROOT.level)) say += ' The root\'s own level (' + by.ROOT.level + ') is <b>not</b> checked again on the way up, so the console prints a ' + msg + ' line.';
    }
    note.say(say);
    vars.set({ logger: by[sel].name, 'effective level': r.eff, 'decided by': by[r.from].name, message: msg, prints: r.pass ? r.printed.length : 0 });
  }
  var lvSeg = k.seg([['', 'inherit'], ['DEBUG', 'DEBUG'], ['INFO', 'INFO'], ['WARN', 'WARN'], ['ERROR', 'ERROR']], '', function (v) {
    var n = by[sel];
    if (!v && !n.parent) { lvSeg.set(n.level); note.say('The root logger must keep a level: it is where every level walk ends. Pick a level for it instead.'); return; }
    n.level = v || null; draw();
  }, { name: 'Own level', help: 'Sets or clears the level of the logger you tapped. "inherit" removes its own level, so its effective level comes from the nearest ancestor again. Watch the purple chip move to the logger that now decides.' });
  var msgSeg = k.seg(['DEBUG', 'INFO', 'WARN', 'ERROR'], msg, function (v) { msg = v; draw(); }, {
    name: 'Message level', help: 'The level of the message the tapped logger logs. Below its effective level the call stops at the first check; at or above it, the event climbs the tree and the green appenders print it.'
  });
  var addSeg = k.seg([['on', 'additivity on'], ['off', 'off']], 'on', function (v) {
    var n = by[sel];
    if (!n.parent) { addSeg.set('on'); note.say('The root has no parent, so additivity means nothing there.'); return; }
    n.add = v === 'on'; draw();
  }, { name: 'Additivity', help: 'Switches additivity for the tapped logger. Off: after this logger\'s own appenders the event stops climbing, so the parents\' appenders (grey) do not print it. The pink line shows how far the event travels.' });
  function sync() { lvSeg.set(by[sel].level || ''); addSeg.set(by[sel].add ? 'on' : 'off'); }
  k.explain('Tap a logger', 'Picks the logger that logs the message. The dots it climbs to find a level turn yellow, and the one that decides turns purple.', null);
  body.appendChild(k.tools(k.label('Tapped logger'), lvSeg, addSeg));
  body.appendChild(k.tools(k.label('Message'), msgSeg));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'decides the level'], ['compare', 'checked on the way'], ['done', 'appender prints'], ['path', 'the event climbs here']]));
  sync(); draw();
});

/* ================= one call through the pipeline ================= */
DSA.viz('p28-pipeline', function (body, k) {
  var call = 'info', fmt = 'pattern';
  var CALLS = {
    info: { code: 'log.info("order {} paid", 42)', level: 'INFO', pattern: 'order {} paid', args: ['42'] },
    debug: { code: 'log.debug("cart {}", cart)', level: 'DEBUG', pattern: 'cart {}', args: ['Cart[7 items]'] },
    secret: { code: 'log.info("user {} password {}", u, p)', level: 'INFO', pattern: 'user {} password {}', args: ['asha', 'hunter2'] }
  };
  var LOGGER = 'com.shop.orders', EFFECTIVE = 'INFO', THREAD = 'http-7', MDC = { requestId: 'r-7' };
  var APPS = [
    { id: 'con', name: 'Console', filter: 'no "password"', test: function (e) { return e.msg.indexOf('password') < 0; }, layout: function () { return 'pattern'; } },
    { id: 'file', name: 'app.log', filter: 'level ≥ INFO', test: function (e) { return p28Rank(e.level) >= p28Rank('INFO'); }, layout: function () { return fmt; } }
  ];
  function formatLine(e, kind) {
    if (kind === 'json') return '{"ts":"12:00:01.250","level":"' + e.level + '","logger":"' + LOGGER + '","thread":"' + THREAD + '","msg":"' + e.msg + '","requestId":"' + MDC.requestId + '"}';
    return '12:00:01.250 ' + (e.level + ' ').slice(0, 5) + ' [' + THREAD + '] ' + LOGGER + ' ' + MDC.requestId + ' - ' + e.msg;
  }
  /* run the real steps and record a frame per step */
  function frames() {
    var c = CALLS[call], out = [], lines = { con: null, file: null }, st = {};
    function snap(active, note) { out.push({ active: active, st: Object.assign({}, st), lines: Object.assign({}, lines), note: note }); }
    snap('call', 'The code calls <code>' + k.esc(c.code) + '</code> on the logger <code>' + LOGGER + '</code>, on thread ' + THREAD + ', while handling request r-7 (the request id is in the MDC).');
    var ok = p28Rank(c.level) >= p28Rank(EFFECTIVE);
    st.check = ok ? 'done' : 'bad';
    if (!ok) {
      snap('check', 'Level check: ' + c.level + ' &lt; the effective level ' + EFFECTIVE + ', so <code>log</code> returns here. The pattern is never filled, so <code>cart.toString()</code> never runs, and no event is built. This is the whole cost of a disabled DEBUG line: one comparison.');
      return out;
    }
    snap('check', 'Level check: ' + c.level + ' ≥ the effective level ' + EFFECTIVE + ' (from <code>com.shop</code>). Only now is any work done.');
    var msg = c.pattern; c.args.forEach(function (a) { msg = msg.replace('{}', a); });
    var e = { level: c.level, msg: msg };
    st.event = 'done';
    snap('event', 'The <code>{}</code> holes are filled ("' + k.esc(msg) + '"), the MDC is copied (requestId=r-7), and an immutable <b>LogEvent</b> is built. From here on every appender sees the same event.');
    APPS.forEach(function (a) {
      var pass = a.test(e);
      st[a.id + '-f'] = pass ? 'done' : 'bad';
      snap(a.id + '-f', '<b>' + a.name + '</b> runs its filter (' + k.esc(a.filter) + '): ' + (pass ? 'it passes.' : '<b>denied</b>, so this appender writes nothing. Filters are per appender: the other one decides for itself.'));
      if (!pass) return;
      var kind = a.layout();
      st[a.id + '-l'] = 'done';
      var line = formatLine(e, kind);
      snap(a.id + '-l', '<b>' + a.name + '</b> asks its layout (' + (kind === 'json' ? 'JSON' : 'pattern') + ') to turn the event into one line, outside any lock.');
      st[a.id + '-w'] = 'done';
      lines[a.id] = line;
      snap(a.id + '-w', '<b>' + a.name + '</b> takes its own lock and writes the whole line in one step, so no other thread\'s line can land in the middle.' + (call === 'secret' && a.id === 'file' ? ' Note the password in the file: one appender\'s filter does not protect the others. Do not log secrets.' : ''));
    });
    return out;
  }
  var BOX = {
    call: [8, 8, 424, 40, 'log call', null],
    check: [8, 60, 424, 40, 'level check', null],
    event: [8, 112, 424, 40, 'build LogEvent + MDC copy', null],
    'con-f': [8, 180, 206, 36, 'filter', 'con'], 'con-l': [8, 224, 206, 36, 'layout: pattern', 'con'], 'con-w': [8, 268, 206, 36, 'lock + write', 'con'],
    'file-f': [226, 180, 206, 36, 'filter', 'file'], 'file-l': [226, 224, 206, 36, 'layout', 'file'], 'file-w': [226, 268, 206, 36, 'lock + write', 'file']
  };
  var svg = k.s('svg', { viewBox: '0 0 440 312', role: 'img', 'aria-label': 'the steps of one log call' });
  var out = k.h('div', { class: 'p28-out' });
  function draw(f) {
    svg.textContent = '';
    var c = CALLS[call];
    p28Text(k, svg, 'p28-lbl', 111, 168, 'Console (pattern)');
    p28Text(k, svg, 'p28-lbl', 329, 168, 'app.log (' + (fmt === 'json' ? 'JSON' : 'pattern') + ')');
    Object.keys(BOX).forEach(function (id) {
      var b = BOX[id], s = f.st[id], cls = id === f.active ? 's-active' : s === 'done' ? 's-done' : s === 'bad' ? 's-bad' : '';
      var reached = id === 'call' || s || id === f.active;
      var g = k.s('g', { class: cls + (reached ? '' : ' p28-dim') });
      g.appendChild(k.s('rect', { class: 'p28-box', x: b[0], y: b[1], width: b[2], height: b[3], rx: 8 }));
      var label = b[4];
      if (id === 'call') label = c.code;
      if (id === 'check') label = 'level check: ' + c.level + ' vs effective ' + EFFECTIVE;
      if (id === 'file-l') label = 'layout: ' + (fmt === 'json' ? 'JSON' : 'pattern');
      if (id === 'con-f') label = 'filter: ' + APPS[0].filter;
      if (id === 'file-f') label = 'filter: ' + APPS[1].filter;
      p28Text(k, g, id === 'call' ? 'p28-mono' : 'p28-lblb', b[0] + b[2] / 2, b[1] + b[3] / 2, label);
      svg.appendChild(g);
    });
    out.textContent = '';
    [['con', 'Console'], ['file', 'app.log']].forEach(function (p) {
      var d = k.h('div', k.h('b', { text: p[1] }));
      if (f.lines[p[0]]) d.appendChild(document.createTextNode(f.lines[p[0]]));
      else d.appendChild(k.h('span', { class: 'none', text: 'nothing written' }));
      out.appendChild(d);
    });
  }
  body.appendChild(k.tools(k.seg([['info', 'info: order paid'], ['debug', 'debug: cart'], ['secret', 'info: password']], call, function (v) { call = v; player.set(frames()); }, {
    name: 'Call', help: 'Picks the log call. The INFO call reaches both appenders; the DEBUG call stops at the level check, before any formatting; the password call is denied by the console\'s filter but not by the file\'s, which is why filters are not a defence against logging secrets.'
  })));
  body.appendChild(k.tools(k.seg([['pattern', 'pattern'], ['json', 'JSON']], fmt, function (v) { fmt = v; var i = player.i; player.set(frames()); player.go(i); }, {
    name: 'File format', help: 'Swaps the layout of the app.log appender between a text pattern and one JSON object per line. Nothing else changes: the same event, the same filter, the same lock. That is the strategy pattern; the console keeps its pattern.'
  })));
  body.appendChild(k.stage(svg));
  var player = k.player({ frames: frames(), interval: 1500, draw: draw });
  body.appendChild(out);
  body.appendChild(k.legend([['active', 'this step'], ['done', 'passed'], ['bad', 'stopped here']]));
});

/* ================= flows ================= */
DSA.viz('p28-flows', function (body, k) {
  var FLOWS = {
    sync: { actors: [{ id: 'a', name: 'OrderService', short: 'App' }, { id: 'l', name: 'Logger' }, { id: 'f', name: 'FileAppender', short: 'Appender' }, { id: 'y', name: 'Layout' }, { id: 'd', name: 'app.log', short: 'File' }],
      intro: 'A synchronous write: <code>com.shop.orders</code> logs at INFO; its parent <code>com.shop</code> has a file appender. Press play, or step with the arrows.', msgs: [
        { from: 'a', to: 'l', text: 'info(fmt, 42)', note: '<code>log.info("order {} paid", 42)</code> on the request thread.' },
        { from: 'l', to: 'l', text: 'INFO ≥ INFO', kind: 'self', note: 'The level check comes first: the effective level is INFO, so the call goes on. Had it failed, this would be the last step.' },
        { from: 'l', to: 'l', text: 'new LogEvent', kind: 'self', note: 'The message is formatted ("order 42 paid"), the MDC is copied, the time and thread name are taken: one immutable event.' },
        { from: 'l', to: 'f', text: 'append(e)', note: 'The logger walks up the tree calling each logger\'s appenders. <code>com.shop.orders</code> has none; <code>com.shop</code> has this file appender.' },
        { from: 'f', to: 'f', text: 'filters pass', kind: 'self', note: 'The appender\'s filters each say yes. Any "no" would end this appender\'s work here.' },
        { from: 'f', to: 'y', text: 'format(e)', note: 'The layout turns the event into one line. This runs outside the lock, so several threads can format at once.' },
        { from: 'y', to: 'f', text: 'line', kind: 'return', note: 'One whole line, ending in a newline.' },
        { from: 'f', to: 'f', text: 'lock', kind: 'self', note: 'The appender takes <b>its own</b> lock. Another thread writing to the same file waits here; a thread writing to the console does not.' },
        { from: 'f', to: 'd', text: 'write(line)', note: 'The whole line is written and flushed in one step, so it cannot mix with another thread\'s line.' },
        { from: 'd', to: 'f', text: 'ok', kind: 'return', note: 'The disk answers. If it is slow, the request thread is waiting right here: the reason for the async appender.' },
        { from: 'f', to: 'l', text: 'unlock', kind: 'return', note: 'The lock is released. Had the write failed, the appender would count the failure and still return normally.' },
        { from: 'l', to: 'a', text: 'return', kind: 'return', note: 'The walk continues to the root\'s appenders (not drawn), then the call returns to the business code.' }
      ] },
    async: { actors: [{ id: 'a', name: 'OrderService', short: 'App' }, { id: 'l', name: 'Logger' }, { id: 'q', name: 'AsyncAppender', short: 'Async' }, { id: 'w', name: 'Worker thread', short: 'Worker' }, { id: 'f', name: 'FileAppender', short: 'File' }],
      intro: 'An asynchronous write: the root has an <code>AsyncAppender</code> whose target is the file appender.', msgs: [
        { from: 'a', to: 'l', text: 'info(fmt, 42)', note: 'The same call on the request thread.' },
        { from: 'l', to: 'l', text: 'check, event', kind: 'self', note: 'Level check, then the event is built and <b>completed now</b>: message formatted and MDC copied, because the worker will write it later on another thread.' },
        { from: 'l', to: 'q', text: 'append(e)', note: 'The async appender is an ordinary <code>Appender</code> to the logger.' },
        { from: 'q', to: 'q', text: 'queue.offer(e)', kind: 'self', note: 'It only puts the event on a bounded queue: microseconds. If the queue were full, the policy would decide: wait, drop it, or drop it only if it is below WARN.' },
        { from: 'q', to: 'l', text: 'return', kind: 'return', note: 'Back at once. The disk has not been touched yet.' },
        { from: 'l', to: 'a', text: 'return', kind: 'return', note: 'The request goes on. A slow disk no longer slows it, as long as the queue has room.' },
        { from: 'w', to: 'w', text: 'queue.take()', kind: 'self', note: 'Meanwhile the worker thread, which spends its life in this loop, takes the next event off the queue.' },
        { from: 'w', to: 'f', text: 'append(e)', note: 'It calls the real appender: filter, format, lock, write, exactly as in the synchronous flow, but on the worker\'s thread.' },
        { from: 'f', to: 'w', text: 'written', kind: 'return', note: 'Only the worker waits for the disk. One worker means events reach the file in queue order.' }
      ] },
    level: { actors: [{ id: 'a', name: 'OrderService', short: 'App' }, { id: 'o', name: 'com.shop.orders', short: 'orders' }, { id: 's', name: 'com.shop', short: 'shop' }, { id: 'c', name: 'com' }, { id: 'r', name: 'ROOT' }],
      intro: 'The effective level lookup. Here only the root has a level (INFO). In the code this is a loop over <code>parent</code> fields, drawn as messages to show the order.', msgs: [
        { from: 'a', to: 'o', text: 'debug(…)', note: 'The code logs at DEBUG on <code>com.shop.orders</code>.' },
        { from: 'o', to: 'o', text: 'own: none', kind: 'self', note: 'This logger has no level of its own.' },
        { from: 'o', to: 's', text: 'level?', note: 'Look at the parent, <code>com.shop</code>.' },
        { from: 's', to: 'o', text: 'none', kind: 'return', note: 'No level there either.' },
        { from: 'o', to: 'c', text: 'level?', note: 'Up again, to <code>com</code>, a logger that exists only because of the dots.' },
        { from: 'c', to: 'o', text: 'none', kind: 'return', note: 'None.' },
        { from: 'o', to: 'r', text: 'level?', note: 'The root. It always has a level, so the walk always ends.' },
        { from: 'r', to: 'o', text: 'INFO', kind: 'return', note: 'The effective level is INFO.' },
        { from: 'o', to: 'o', text: 'DEBUG < INFO', kind: 'self', note: 'DEBUG is below INFO, so the answer is no.' },
        { from: 'o', to: 'a', text: 'return: nothing', kind: 'return', note: 'Nothing is formatted and no event is built. If an operator now sets <code>com.shop</code> to DEBUG, the next walk stops at the second step and the line prints. Logback caches the result in each logger and refreshes it when a level changes.' }
      ] },
    stop: { actors: [{ id: 'h', name: 'Shutdown hook', short: 'Hook' }, { id: 'm', name: 'LogManager', short: 'Manager' }, { id: 'q', name: 'AsyncAppender', short: 'Async' }, { id: 'w', name: 'Worker thread', short: 'Worker' }, { id: 'f', name: 'FileAppender', short: 'File' }],
      intro: 'A normal shutdown with 3 events still in the async queue.', msgs: [
        { from: 'h', to: 'm', text: 'shutdown()', note: 'The JVM runs its shutdown hooks on a normal exit or SIGTERM. Ours stops logging before anything else closes.' },
        { from: 'm', to: 'q', text: 'stop()', note: 'The manager stops every appender once.' },
        { from: 'q', to: 'q', text: 'started = false', kind: 'self', note: 'New events are ignored from now on.' },
        { from: 'q', to: 'q', text: 'put(STOP)', kind: 'self', note: 'A <b>poison pill</b> goes to the back of the queue, behind the 3 events.' },
        { from: 'w', to: 'f', text: 'append ×3', note: 'The worker keeps going and writes the 3 events that were in front of the pill.' },
        { from: 'w', to: 'w', text: 'take() = STOP', kind: 'self', note: 'It takes the pill and leaves its loop.' },
        { from: 'q', to: 'q', text: 'join(≤ 1 s)', kind: 'self', note: 'The appender waits for the worker, with a time limit so a dead disk cannot hang the shutdown (Logback\'s default limit is 1 second).' },
        { from: 'q', to: 'f', text: 'stop()', note: 'Then it stops its target.' },
        { from: 'f', to: 'f', text: 'flush, close', kind: 'self', note: 'The file is flushed and closed.' },
        { from: 'f', to: 'q', text: 'stopped', kind: 'return', note: 'Every accepted event is on disk.' },
        { from: 'q', to: 'm', text: 'stopped', kind: 'return', note: 'Done. A <code>kill -9</code> would have skipped all of this, and the 3 events would be lost.' }
      ] }
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['sync', 'Sync write'], ['async', 'Async write'], ['level', 'Level lookup'], ['stop', 'Shutdown flush']], 'sync', function (v) { load(v); }, {
    name: 'Sync / Async / Level lookup / Shutdown',
    help: 'Picks which flow the diagram plays. Compare the first two: where the request thread waits for the disk, and where it only touches a queue. The third shows the walk up the tree; the fourth how the queue is emptied before exit.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1700, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'logging flow', actors: F.actors, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('sync');
});

/* ================= two threads, one file ================= */
DSA.viz('p28-race', function (body, k) {
  var mode = 'none';
  var PIECES = { A: ['[A] order 41 paid', ' ok\n'], B: ['[B] order 77 paid', ' ok\n'] };
  /* the scheduler's order of attempts; with a lock, a thread that cannot get it waits and the other runs */
  var ORDER = ['A', 'B', 'A', 'B', 'A', 'B', 'A', 'B'];
  function run() {
    var file = '', step = { A: 0, B: 0 }, holder = null, out = [], wait = { A: false, B: false };
    function snap(who, what, note) { out.push({ file: file, who: who, what: Object.assign({}, what), holder: holder, note: note }); }
    var what = { A: 'ready', B: 'ready' };
    snap(null, what, mode === 'none'
      ? 'Two request threads each log one line. This appender writes a line in two pieces: the start, then " ok" and a newline. <b>No lock.</b>'
      : 'The same two threads and the same two-piece write, but the appender holds <b>its lock</b> from the first piece to the last.');
    for (var t = 0; t < ORDER.length && (step.A < 2 || step.B < 2); t++) {
      var th = ORDER[t];
      if (step[th] >= 2) continue;
      if (mode === 'lock' && step[th] === 0) {
        if (holder && holder !== th) { wait[th] = true; what[th] = 'waits for the lock'; snap(th, what, 'Thread ' + th + ' tries to take the lock, but thread ' + holder + ' holds it, so ' + th + ' <b>waits</b>. It cannot start its line.'); continue; }
        holder = th; wait[th] = false;
      }
      file += PIECES[th][step[th]];
      step[th]++;
      what[th] = step[th] === 1 ? 'wrote the start' : 'wrote the end';
      var lines = file.split('\n');
      var note = 'Thread ' + th + ' writes <code>' + k.esc(PIECES[th][step[th] - 1].replace('\n', '\\n')) + '</code>.';
      if (mode === 'none' && th === 'B' && step.B === 1 && step.A === 1) note += ' Thread A has not finished its line, so B\'s start lands <b>in the middle of it</b>.';
      if (step[th] === 2 && mode === 'lock') { holder = null; what[th] = 'done, unlocked'; note += ' Its line is complete, so it releases the lock.'; }
      if (step.A === 2 && step.B === 2) note += mode === 'none' ? ' The file now has a mixed line and a stray <code>ok</code>: a log shipper cannot parse either.' : ' Two whole lines. The cost: thread B waited for A\'s two writes.';
      snap(th, what, note);
      if (mode === 'lock' && holder === null) {
        var other = th === 'A' ? 'B' : 'A';
        if (wait[other]) { holder = other; wait[other] = false; what[other] = 'got the lock'; snap(other, what, 'Thread ' + other + ' wakes up and takes the lock.'); }
      }
    }
    return out;
  }
  var svg = k.s('svg', { viewBox: '0 0 440 250', role: 'img', 'aria-label': 'two threads writing to one file' });
  var vars = k.vars();
  function lane(x, name, what, on, holds) {
    var g = k.s('g', { class: on ? 's-active' : '' });
    g.appendChild(k.s('rect', { class: 'p28-box', x: x, y: 6, width: 208, height: 66, rx: 10 }));
    p28Text(k, g, 'p28-lblb', x + 14, 26, 'Thread ' + name + (holds ? ' · holds lock' : ''), 'start');
    p28Text(k, g, 'p28-lbl', x + 14, 52, what, 'start');
    svg.appendChild(g);
  }
  function draw(f) {
    svg.textContent = '';
    lane(6, 'A', f.what.A, f.who === 'A', f.holder === 'A');
    lane(226, 'B', f.what.B, f.who === 'B', f.holder === 'B');
    var g = k.s('g');
    g.appendChild(k.s('rect', { class: 'p28-box', x: 6, y: 90, width: 428, height: 150, rx: 10 }));
    p28Text(k, g, 'p28-lblb', 20, 110, 'app.log', 'start');
    var lines = f.file.split('\n'), broken = 0, whole = 0;
    lines.forEach(function (ln, i) {
      if (i === lines.length - 1 && ln === '') return;
      var done = i < lines.length - 1, ok = /^\[[AB]\] order \d+ paid ok$/.test(ln);
      if (done) { if (ok) whole++; else broken++; }
      var row = k.s('g', { class: done ? (ok ? 's-done' : 's-bad') : '' });
      row.appendChild(k.s('rect', { class: 'p28-chip', x: 16, y: 124 + i * 36, width: 408, height: 30, rx: 6 }));
      p28Text(k, row, 'p28-chipt', 26, 139 + i * 36, ln || ' ', 'start');
      g.appendChild(row);
    });
    svg.appendChild(g);
    vars.set({ 'whole lines': whole, 'broken lines': broken, lock: mode === 'none' ? 'none' : (f.holder ? 'held by ' + f.holder : 'free') });
  }
  body.appendChild(k.tools(k.seg([['none', 'No lock'], ['lock', 'Lock per appender']], mode, function (v) { mode = v; player.set(run()); }, {
    name: 'No lock / Lock per appender',
    help: 'Picks how the appender writes. Both see the same unlucky schedule: A, B, A, B. Without a lock B\'s start lands inside A\'s line; with the appender\'s lock B waits until A\'s line is whole.'
  })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  var player = k.player({ frames: run(), interval: 1700, draw: draw });
  body.appendChild(k.legend([['active', 'the thread acting now'], ['done', 'whole line'], ['bad', 'broken line']]));
});

/* ================= live async appender ================= */
DSA.viz('p28-async', function (body, k) {
  var CAP = 20, ROOM = CAP / 5, SPAN = 15;
  var MIX = 'DIDIWDIIDEIDIWDIIDIW'; /* per 20 events: 7 DEBUG, 9 INFO, 3 WARN, 1 ERROR */
  var NAMES = { block: 'Block', newest: 'Drop newest', low: 'Drop low levels' };
  var policy = 'block', rate = 400, disk = 250, paused = !!k.reduced;
  var q, pending, pc, wc, seq, written, dropLow, dropHigh, waitT, t, hist;
  function reset() { q = []; pending = null; pc = 0; wc = 0; seq = 0; written = 0; dropLow = 0; dropHigh = 0; waitT = 0; t = 0; hist = []; }
  /* advance in 0.1 ms slices, so a thread blocked in put() is counted as waiting for the part of the
     frame it really spends blocked (a whole frame frees several slots at once); a long frame
     (a background tab) is cut to 100 ms */
  function step(dt) {
    for (var h = 0.0001, left = Math.min(dt, 0.1); left > 1e-9; left -= h) slice(Math.min(h, left));
  }
  function slice(dt) {
    t += dt;
    wc += disk * dt;
    while (wc >= 1 && q.length) { q.shift(); written++; wc -= 1; }
    if (!q.length) wc = Math.min(wc, 1);
    if (pending) {
      if (q.length < CAP) { q.push(pending); pending = null; }
      else { waitT += dt; return; }
    }
    pc += rate * dt;
    while (pc >= 1) {
      pc -= 1;
      var lv = MIX[seq++ % MIX.length], high = lv === 'W' || lv === 'E';
      if (policy === 'block' || (policy === 'low' && high)) {
        if (q.length < CAP) q.push(lv); else { pending = lv; pc = 0; break; }
      } else if (policy === 'newest') {
        if (q.length < CAP) q.push(lv); else if (high) dropHigh++; else dropLow++;
      } else {
        if (CAP - q.length < ROOM) dropLow++; else q.push(lv);
      }
    }
  }
  var svg = k.s('svg', { viewBox: '0 0 440 240', role: 'img', 'aria-label': 'an async appender queue between an app thread and a disk' });
  var vars = k.vars({ flash: false });
  var note = p28Note(k);
  function draw() {
    svg.textContent = '';
    var blocked = !!pending;
    var a = k.s('g', { class: blocked ? 's-bad' : 's-active' });
    a.appendChild(k.s('rect', { class: 'p28-box', x: 6, y: 6, width: 160, height: 50, rx: 10 }));
    p28Text(k, a, 'p28-lblb', 86, 22, 'App thread');
    p28Text(k, a, 'p28-lbl', 86, 42, blocked ? 'WAITING: queue full' : rate + ' lines/s');
    svg.appendChild(a);
    var d = k.s('g', { class: q.length ? 's-done' : '' });
    d.appendChild(k.s('rect', { class: 'p28-box', x: 274, y: 6, width: 160, height: 50, rx: 10 }));
    p28Text(k, d, 'p28-lblb', 354, 22, 'Worker → disk');
    p28Text(k, d, 'p28-lbl', 354, 42, disk + ' lines/s');
    svg.appendChild(d);
    svg.appendChild(k.s('path', { class: 'p28-arrow', d: 'M172,31 H268 M260,25 L268,31 L260,37' }));
    p28Text(k, svg, 'p28-lbl', 220, 18, 'queue');
    /* the queue: oldest at the right, next to the worker */
    for (var i = 0; i < CAP; i++) {
      var x = 430 - (i + 1) * 21.2, lv = q[i];
      svg.appendChild(k.s('rect', { class: 'p28-cell' + (lv ? ' lv-' + lv : ''), x: x + 1, y: 72, width: 19, height: 30, rx: 3 }));
    }
    if (policy === 'low') {
      var xl = 430 - (CAP - ROOM) * 21.2;
      svg.appendChild(k.s('path', { class: 'p28-axis', d: 'M' + xl + ',66 V108', 'stroke-dasharray': '3 3' }));
      p28Text(k, svg, 'p28-lbl', xl + 6, 118, '← last ' + ROOM + ' slots: WARN, ERROR only', 'start');
    }
    if (policy !== 'low') p28Text(k, svg, 'p28-lbl', 430, 118, 'oldest', 'end');
    p28Text(k, svg, 'p28-lbl', 10, 118, q.length + ' / ' + CAP, 'start');
    /* queue length over the last 15 s */
    var Y0 = 230, H = 74;
    svg.appendChild(k.s('path', { class: 'p28-axis', d: 'M10,' + Y0 + 'H430 M10,' + (Y0 - H) + 'V' + Y0 }));
    p28Text(k, svg, 'p28-lbl', 16, Y0 - H - 10, 'queue length, last ' + SPAN + ' s', 'start');
    if (hist.length > 1) {
      var dpath = hist.map(function (p, j) { return (j ? 'L' : 'M') + (430 - (t - p[0]) / SPAN * 420).toFixed(1) + ',' + (Y0 - p[1] / CAP * H).toFixed(1); }).join('');
      svg.appendChild(k.s('path', { class: 'p28-spark', d: dpath }));
    }
    var total = written + dropLow + dropHigh + q.length + (pending ? 1 : 0);
    vars.set({ policy: NAMES[policy], written: written, 'dropped DEBUG/INFO': dropLow, 'dropped WARN/ERROR': dropHigh, 'app thread waited': t ? Math.round(waitT / t * 100) + '% of the time' : '0%' });
    var say;
    if (rate <= disk) say = 'The app logs no faster than the disk writes, so the queue stays near empty and no policy matters. Raise the app rate above the disk speed.';
    else if (policy === 'block') say = 'The queue fills, then the app thread <b>waits</b> in <code>put</code> for every free slot. Nothing is lost, but the app now runs at disk speed: it waits about ' + Math.round((1 - disk / rate) * 100) + '% of the time. This is the freeze from the problem statement.';
    else if (policy === 'newest') say = 'The app never waits: when the queue is full, <code>offer</code> fails and the line is dropped and counted, whatever its level. Look at <b>dropped WARN/ERROR</b>: the line that explains an incident can be among them.';
    else say = 'Once fewer than ' + ROOM + ' slots are free, DEBUG and INFO are dropped (Logback\'s default rule). WARN and ERROR still wait for a slot, so they are never lost, and the app waits only for them.';
    note.say((paused ? '<b>Paused.</b> ' : '') + say);
  }
  var rs = k.slider({ label: 'App logs', min: 50, max: 1000, step: 50, value: rate, fmt: function (v) { return v + ' lines/s'; }, on: function (v) { rate = v; },
    help: 'How fast the app thread logs. Above the disk speed the queue fills within a moment, and the policy decides what happens next.' });
  var ds = k.slider({ label: 'Disk writes', min: 50, max: 1000, step: 50, value: disk, fmt: function (v) { return v + ' lines/s'; }, on: function (v) { disk = v; },
    help: 'How fast the worker can write. Drag it down to play a slow or stalled disk; drag it above the app rate and the queue drains.' });
  var seg = k.seg([['block', 'Block'], ['newest', 'Drop newest'], ['low', 'Drop low levels']], policy, function (v) { policy = v; reset(); draw(); }, {
    name: 'Full-queue policy', help: 'What the async appender does when its 20-slot queue is full, and the counters start again. Compare the waiting time against the dropped counts, split by level.'
  });
  var bPause = k.button('Pause', function () { paused = !paused; bPause.textContent = paused ? 'Run' : 'Pause'; draw(); }, null,
    'Stops and restarts the clock, so you can read the queue and the counters.');
  if (paused) bPause.textContent = 'Run';
  var bReset = k.button('Reset', function () { reset(); draw(); });
  body.appendChild(k.tools(rs, ds));
  body.appendChild(k.tools(seg, bPause, bReset));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['', 'DEBUG'], ['frontier', 'INFO'], ['compare', 'WARN'], ['bad', 'ERROR']]));
  reset();
  for (var w = 0; w < 30; w++) { step(0.05); hist.push([t, q.length]); }
  draw();
  var since = 0;
  k.loop(function (dt) {
    if (paused) return;
    step(dt / 1000);
    hist.push([t, q.length]);
    while (hist.length && hist[0][0] < t - SPAN) hist.shift();
    since += dt;
    if (since > 80) { since = 0; draw(); }
  });
});
