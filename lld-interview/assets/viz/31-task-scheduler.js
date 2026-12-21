/* Widgets for pages/31-task-scheduler.html
   p31-classes   the class diagram of the scheduler (k.classDiagram); tap a class for its job
   p31-rate      fixed rate (catch up), fixed rate (skip) and fixed delay on one time axis; two sliders set
                 the run times; start times come from the same rules as Trigger.next in TaskScheduler.java
   p31-flows     four flows as sequence diagrams (k.sequence + k.player): schedule and run (with an early
                 wake-up), a recurring run that overruns, failure to retry to dead letter, cancel
   p31-timeline  a live simulation (k.loop): the queue on a time axis with a "now" line, the dispatcher's
                 status, 1 to 3 workers; add one-off, recurring and slow tasks
   p31-retry     100 jobs fail at once against an API that is down for 4 s: retries per half second under
                 three policies (every 1 s, exponential backoff, backoff with full jitter), dead letters
   p31-states    the job lifecycle (k.stateMachine + k.stateButtons) with guards; illegal events refused
   p31-ext       the class diagram with "what changes?" for six extensions */

(function () {
  if (document.getElementById('p31-style')) return;
  var st = document.createElement('style');
  st.id = 'p31-style';
  st.textContent =
    '.p31-lbl{fill:var(--text-soft);font:600 13px var(--sans)}' +
    '.p31-lblb{fill:var(--text);font:700 13px var(--sans)}' +
    '.p31-mono{fill:var(--text);font:700 12px var(--mono)}' +
    '.p31-tick{fill:var(--text-soft);font:600 12px var(--sans)}' +
    '.p31-lane{fill:var(--bg-inset);stroke:var(--border);stroke-width:1}' +
    '.p31-grid{stroke:var(--border-strong);stroke-width:1;stroke-dasharray:2 3}' +
    '.p31-axis{stroke:var(--text-soft);stroke-width:1.2}' +
    '.p31-now{stroke:var(--accent);stroke-width:2.2}' +
    '.p31-nowt{fill:var(--accent);font:800 12px var(--sans)}' +
    '.p31-chip{fill:color-mix(in srgb,var(--f,var(--v-frontier)) 28%,var(--bg-card));stroke:var(--l,var(--v-frontier));stroke-width:1.6}' +
    '.p31-chip.s-bad{--f:var(--v-bad);--l:var(--v-bad)}' +
    '.p31-chip.s-compare{--f:var(--v-compare);--l:var(--v-compare)}' +
    '.p31-chip.s-path{--f:var(--v-path);--l:var(--v-path)}' +
    '.p31-bar{fill:color-mix(in srgb,var(--f,var(--v-active)) 55%,var(--bg-card));stroke:var(--l,var(--v-active));stroke-width:1.3}' +
    '.p31-bar.s-done{--f:var(--v-done);--l:var(--v-done)}' +
    '.p31-bar.s-bad{--f:var(--v-bad);--l:var(--v-bad)}' +
    '.p31-bar.s-compare{--f:var(--v-compare);--l:var(--v-compare)}' +
    '.p31-bar.s-dim{opacity:.45}' +
    '.p31-mark{fill:var(--text)}' +
    '.p31-down{fill:color-mix(in srgb,var(--v-bad) 12%,transparent)}' +
    '.p31-cap{stroke:var(--v-path);stroke-width:1.8;stroke-dasharray:5 4}' +
    '.p31-capt{fill:var(--v-path);font:700 12px var(--sans)}' +
    '.p31-dot{stroke:var(--bg-card);stroke-width:1.2}' +
    '.p31-dot.s-bad{fill:var(--v-bad)}.p31-dot.s-done{fill:var(--v-done)}';
  document.head.appendChild(st);
})();

function p31Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p31Text(k, parent, cls, x, y, s, anchor) {
  var t = k.s('text', { class: cls, x: x, y: y, 'text-anchor': anchor || 'middle', 'dominant-baseline': 'central' });
  t.textContent = s; parent.appendChild(t); return t;
}
function p31Fmt(v) { return (Math.round(v * 10) / 10).toString(); }
function p31Cls(pos, id, name, kind, fields, methods) {
  var p = pos[id];
  return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] };
}

/* ================= class diagram ================= */
var P31_ROLE = {
  Scheduler: ['Scheduler', 'The <b>interface</b> callers see: <code>schedule(name, task, trigger, retry, priority)</code>, <code>cancel</code>, <code>pause</code>, <code>resume</code>, <code>status</code>. Callers never touch the queue or the threads.', ['TaskScheduler', 'JobHandle']],
  JobHandle: ['JobHandle', 'A small <b>record</b> that <code>schedule</code> returns: the job id and its first run time, with <code>cancel()</code> and <code>status()</code>. Like a <code>ScheduledFuture</code> without <code>get()</code>.', ['Scheduler']],
  TaskScheduler: ['TaskScheduler', 'The implementation. One <code>ReentrantLock</code> guards the queue and every job\'s status; its <code>Condition</code> wakes the <b>dispatcher</b> thread when an earlier job arrives. It hands due jobs to the worker pool, applies each result (next run, retry, dead letter), tells the listeners and saves every change to the job store.', ['Scheduler', 'Clock', 'Queue', 'Workers']],
  Clock: ['Clock', 'The only source of time: <code>millis()</code>. <code>SystemClock</code> reads the wall clock once and adds monotonic time, so it never jumps back; <code>FakeClock</code> lets a test move time by hand.', ['TaskScheduler']],
  Queue: ['PriorityQueue&lt;Entry&gt;', 'A <b>heap</b> of entries <code>(runAt, priority, seq, job, version)</code>: earliest first, then higher priority, then first come. O(log n) to add or take the head. A cancelled job\'s entry stays but is <b>stale</b> (old version) and is dropped when it reaches the top.', ['TaskScheduler', 'Job']],
  Workers: ['ExecutorService', 'A fixed pool of <b>worker threads</b> that run the tasks. The dispatcher holds a free-worker permit before it takes a job, so due jobs wait in the heap, in order, until a worker is free.', ['TaskScheduler']],
  Job: ['Job', 'One scheduled thing: id, name, status, <code>plannedAt</code> (the grid time of this run), <code>runAt</code> (when it may start: planned or a retry), failures, runs, <code>version</code>, and whether its task has started.', ['Queue', 'Task', 'Trigger', 'Retry']],
  Listener: ['JobListener', 'An <b>observer</b>: <code>onEvent(e)</code> for every move (started, succeeded, retry, dead, cancelled). Called after the lock is released, so a slow listener cannot hold up scheduling. The line from TaskScheduler is not drawn.', ['TaskScheduler']],
  Task: ['Task', 'A <b>command</b>: <code>void run() throws Exception</code>. The scheduler stores it, runs it later and retries it without knowing what it does.', ['Job']],
  Trigger: ['Trigger', 'A <b>strategy</b> for "when next?": <code>first(now)</code> and <code>next(planned, start, end)</code>. Sealed: <code>OneShot</code>, <code>FixedRate</code> (catch up or skip), <code>FixedDelay</code>, <code>Cron</code>.', ['Job']],
  Retry: ['RetryPolicy', 'A <b>strategy</b> for "when to try again": <code>delayAfter(failures)</code> gives a wait, or empty to give up. <code>ExponentialBackoff</code> doubles up to a cap, with optional full jitter.', ['Job']],
  Store: ['JobStore', 'Where a record of each job goes after every change, so <code>recover()</code> can rebuild the scheduler after a restart. In memory in the code; a database table in production. The line from TaskScheduler is not drawn.', ['TaskScheduler']]
};
var P31_POS = {
  Scheduler: [90, 40], JobHandle: [335, 40],
  TaskScheduler: [90, 150], Clock: [335, 150],
  Queue: [90, 260], Workers: [335, 260],
  Job: [90, 370], Listener: [335, 370],
  Task: [90, 480], Trigger: [335, 480],
  Store: [90, 590], Retry: [335, 590]
};

DSA.viz('p31-classes', function (body, k) {
  var P = P31_POS;
  var classes = [
    p31Cls(P, 'Scheduler', 'Scheduler', 'interface', null, ['+ schedule(task, trigger)', '+ cancel(id)']),
    p31Cls(P, 'JobHandle', 'JobHandle', 'record', ['id, firstRunAt'], ['+ cancel()']),
    p31Cls(P, 'TaskScheduler', 'TaskScheduler', null, ['- lock, changed'], ['+ runDue()']),
    p31Cls(P, 'Clock', 'Clock', 'interface', null, ['+ millis()']),
    p31Cls(P, 'Queue', 'PriorityQueue', null, ['- Entry(runAt, prio)']),
    p31Cls(P, 'Workers', 'ExecutorService', null, ['- worker threads']),
    p31Cls(P, 'Job', 'Job', null, ['- status, runAt', '- version']),
    p31Cls(P, 'Listener', 'JobListener', 'interface', null, ['+ onEvent(e)']),
    p31Cls(P, 'Task', 'Task', 'interface', null, ['+ run()']),
    p31Cls(P, 'Trigger', 'Trigger', 'interface', null, ['+ next(p, start, end)']),
    p31Cls(P, 'Store', 'JobStore', 'interface', null, ['+ save(record)']),
    p31Cls(P, 'Retry', 'RetryPolicy', 'interface', null, ['+ delayAfter(n)'])
  ];
  var rels = [
    { from: 'TaskScheduler', to: 'Scheduler', type: 'implements' },
    { from: 'Scheduler', to: 'JobHandle', type: 'dependency' },
    { from: 'TaskScheduler', to: 'Clock', type: 'association', directed: true },
    { from: 'TaskScheduler', to: 'Queue', type: 'composition' },
    { from: 'TaskScheduler', to: 'Workers', type: 'composition' },
    { from: 'Queue', to: 'Job', type: 'association', directed: true, toMult: '*' },
    { from: 'Job', to: 'Task', type: 'association', directed: true },
    { from: 'Job', to: 'Trigger', type: 'association', directed: true },
    { from: 'Job', to: 'Retry', type: 'association', directed: true }
  ];
  var cd = k.classDiagram({ label: 'task scheduler classes', classes: classes, relations: rels, maxBox: 210 });
  var note = p31Note(k);
  cd.onClass(function (id) {
    var r = P31_ROLE[id], m = {};
    Object.keys(P31_ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what the class is responsible for. On a phone the boxes show names only; the members are in the caption and on hover.', cd.el);
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  cd.set({});
  note.say('Twelve classes. <b>TaskScheduler</b> implements <b>Scheduler</b>, owns a <b>PriorityQueue</b> of entries and an <b>ExecutorService</b> of workers, and reads a <b>Clock</b>. Each <b>Job</b> holds a <b>Task</b> (the work), a <b>Trigger</b> (when next) and a <b>RetryPolicy</b> (when to try again). Tap a class.');
});

/* ================= fixed rate vs fixed delay ================= */
/* times in tenths of a second, so the arithmetic is exact; period 1 s, horizon 10 s */
function p31Runs(kind, normal, over) {
  var P = 10, H = 100, out = [], planned = 0, free = 0;
  for (var i = 0; i < 40; i++) {
    var start = Math.max(planned, free);
    if (start > H) break;
    var d = i === 1 ? over : normal;
    out.push({ s: start, e: start + d, i: i, planned: planned, late: start > planned });
    free = start + d;
    if (kind === 'rate') planned += P;
    else if (kind === 'skip') { var n = planned + P; if (n < free) n = planned + Math.ceil((free - planned) / P) * P; planned = n; }
    else planned = free + P;
  }
  return out;
}

DSA.viz('p31-rate', function (body, k) {
  var normal = 1, over = 25, X0 = 14, X1 = 426, SC = (X1 - X0) / 100;
  var LANES = [['rate', 'Fixed rate, catch up (like scheduleAtFixedRate)'], ['skip', 'Fixed rate, skip missed runs'], ['delay', 'Fixed delay of 1 s after each end']];
  var svg = k.s('svg', { viewBox: '0 0 440 250', role: 'img', 'aria-label': 'start times of the same job under three triggers' });
  var vars = k.vars();
  var note = p31Note(k);
  function x(t) { return X0 + t * SC; }
  function draw() {
    svg.textContent = '';
    for (var g = 0; g <= 10; g++) svg.appendChild(k.s('line', { class: 'p31-grid', x1: x(g * 10), x2: x(g * 10), y1: 20, y2: 214 }));
    var lists = {}, counts = {};
    LANES.forEach(function (L, li) {
      var y = 14 + li * 66;
      p31Text(k, svg, 'p31-lblb', X0, y, L[1], 'start');
      svg.appendChild(k.s('rect', { class: 'p31-lane', x: X0, y: y + 14, width: X1 - X0, height: 30, rx: 4 }));
      var runs = p31Runs(L[0], normal, over);
      runs.forEach(function (r) {
        var cls = r.i === 1 ? 's-compare' : r.late ? 's-bad' : '';
        var w = Math.max(3, Math.min(x(r.e), X1) - x(r.s));
        svg.appendChild(k.s('rect', { class: 'p31-bar ' + cls, x: x(r.s), y: y + 18, width: w, height: 22, rx: 3 }));
        svg.appendChild(k.s('path', { class: 'p31-mark', d: 'M' + (x(r.s) - 4) + ',' + (y + 14) + 'L' + (x(r.s) + 4) + ',' + (y + 14) + 'L' + x(r.s) + ',' + (y + 19) + 'Z' }));
      });
      var shown = runs.filter(function (r) { return r.s <= 60; }).map(function (r) { return p31Fmt(r.s / 10); });
      lists[L[0]] = shown.join(', ');
      counts[L[0]] = runs.length;
    });
    svg.appendChild(k.s('line', { class: 'p31-axis', x1: X0, x2: X1, y1: 216, y2: 216 }));
    for (var s = 0; s <= 10; s += 2) p31Text(k, svg, 'p31-tick', x(s * 10), 232, s + ' s', s === 0 ? 'start' : s === 10 ? 'end' : 'middle');
    vars.set({ 'runs in 10 s: catch up': counts.rate, skip: counts.skip, delay: counts.delay });
    var o = over / 10;
    note.say('Period 1 s. Every run takes ' + p31Fmt(normal / 10) + ' s; the second run takes <b>' + p31Fmt(o) + ' s</b>' + (over > 10 ? ', longer than the period.' : ', inside the period, so the rate rows agree.') +
      ' Starts up to 6 s: <b>catch up</b> ' + lists.rate + '; <b>skip</b> ' + lists.skip + '; <b>delay</b> ' + lists.delay + '. ' +
      (over > 10 ? 'Red bars started late: catch-up runs them back to back, skip drops them, and fixed delay is never "late" because it has no grid: it just moved every later start.' : 'Fixed delay still drifts: each start is 1 s after the previous <em>end</em>, so its starts are period + run time apart.'));
  }
  body.appendChild(k.tools(
    k.slider({ label: 'Every run takes', min: 1, max: 9, value: normal, fmt: function (v) { return p31Fmt(v / 10) + ' s'; }, on: function (v) { normal = v; draw(); },
      help: 'The run time of every run except the second. Fixed rate starts stay on the 1-second grid; fixed delay starts drift by this much each time, because it waits 1 s after each end.' }),
    k.slider({ label: 'Run 2 takes', min: 1, max: 45, value: over, fmt: function (v) { return p31Fmt(v / 10) + ' s'; }, on: function (v) { over = v; draw(); },
      help: 'The run time of the second run (amber). Past 1 s it overruns the period: the catch-up row then starts the missed runs at once (red), the skip row drops them, and the fixed-delay row moves every later start.' })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'a run, started on time'], ['compare', 'the second run'], ['bad', 'started after its planned time']]));
  draw();
});

/* ================= flows ================= */
DSA.viz('p31-flows', function (body, k) {
  var FLOWS = {
    run: { actors: [{ id: 'a', name: 'Order service', short: 'App' }, { id: 's', name: 'TaskScheduler', short: 'Sched' }, { id: 'q', name: 'Queue' }, { id: 'd', name: 'Dispatcher', short: 'Dispatch' }, { id: 'w', name: 'Worker' }],
      intro: 'Schedule and run: the dispatcher is asleep until 10:01:00, when the cache refresh is due. At 10:00:00 the order service schedules a receipt email for 10:00:05.', msgs: [
        { from: 'a', to: 's', text: 'schedule(+5 s)', note: 'The order service calls <code>schedule</code> with a <code>OneShot(5000)</code> trigger.' },
        { from: 's', to: 's', text: 'id 7, runAt :05', kind: 'self', note: 'Under the lock: the job gets id 7, status Scheduled, and <code>runAt = now + 5 s</code> from the injected clock.' },
        { from: 's', to: 'q', text: 'add(entry)', note: 'The entry <code>(10:00:05, priority 0, seq, job 7, version 1)</code> goes into the heap: O(log n).' },
        { from: 'q', to: 's', text: 'new head', kind: 'return', note: 'It is now the earliest entry: the old head was due at 10:01:00.' },
        { from: 's', to: 'd', text: 'signal()', kind: 'async', note: 'So <code>schedule</code> signals the condition. The dispatcher was waiting until 10:01:00; its wait ends now, early.' },
        { from: 's', to: 'a', text: 'handle #7', kind: 'return', note: 'The caller gets a handle at once. Nothing has run.' },
        { from: 'd', to: 'q', text: 'peek()', note: 'The dispatcher wakes, takes the lock and looks at the head again.' },
        { from: 'q', to: 'd', text: '#7 at :05', kind: 'return', note: 'Job 7, due in 5 seconds.' },
        { from: 'd', to: 'd', text: 'awaitNanos(5 s)', kind: 'self', note: 'It waits at most 5 s, releasing the lock while it waits. Another earlier job would wake it again.' },
        { from: 'd', to: 'q', text: 'poll()', note: '10:00:05. The head is due, and a worker permit is free.' },
        { from: 'q', to: 'd', text: '#7', kind: 'return', note: 'The entry\'s version matches the job\'s, so it is not stale.' },
        { from: 'd', to: 'd', text: 'Scheduled → Running', kind: 'self', note: 'Still under the lock, the state table allows start, so a cancel can no longer slip in between "is it scheduled?" and "it is running".' },
        { from: 'd', to: 'w', text: 'execute(#7)', kind: 'async', note: 'The job goes to a worker. The dispatcher goes straight back to waiting for the next head; it never runs a task.' },
        { from: 'w', to: 'w', text: 'task.run()', kind: 'self', note: 'The worker checks once more that the job is Running, then runs the task outside the lock.' },
        { from: 'w', to: 's', text: 'finish(#7, ok)', note: 'It takes the lock again to record the result.' },
        { from: 's', to: 'w', text: 'Succeeded', kind: 'return', note: 'A one-shot trigger has no next time, so the job is Succeeded. Listeners hear about it after the lock is released.' }
      ] },
    recur: { actors: [{ id: 'd', name: 'Dispatcher', short: 'Dispatch' }, { id: 'w', name: 'Worker' }, { id: 's', name: 'TaskScheduler', short: 'Sched' }, { id: 't', name: 'Trigger' }, { id: 'q', name: 'Queue' }],
      intro: 'A recurring run that overruns: "refresh the cache", fixed rate every 1 s, catch-up mode. The run planned for 10:00:00 takes 1.4 s.', msgs: [
        { from: 'd', to: 'w', text: 'execute(cache)', kind: 'async', note: 'The run planned for 10:00:00 starts on a worker.' },
        { from: 'w', to: 'w', text: 'run: 1.4 s', kind: 'self', note: 'It takes 1.4 s, longer than the 1 s period. No second copy starts meanwhile: there is no entry for the job in the queue while it runs.' },
        { from: 'w', to: 's', text: 'finish(ok, :00, :01.4)', note: 'Planned 10:00:00, started 10:00:00, ended 10:00:01.4.' },
        { from: 's', to: 't', text: 'next(:00, :00, :01.4)', note: 'The scheduler asks the trigger, a strategy, for the next time.' },
        { from: 't', to: 's', text: '10:00:01', kind: 'return', note: 'Fixed rate: planned + period = 10:00:01, already in the past. (Skip mode would answer 10:00:02; fixed delay 10:00:02.4.)' },
        { from: 's', to: 'q', text: 'add(:01)', note: 'Status Running → Scheduled, and a new entry goes into the heap.' },
        { from: 's', to: 'd', text: 'signal()', kind: 'async', note: 'It is the new head, so the dispatcher is woken.' },
        { from: 'd', to: 'q', text: 'poll()', note: 'Due already: it is taken at once.' },
        { from: 'd', to: 'w', text: 'execute(cache)', kind: 'async', note: 'The catch-up run starts at 10:00:01.4, 0.4 s late, right after the previous one. Never two at once.' }
      ] },
    retry: { actors: [{ id: 'w', name: 'Worker' }, { id: 't', name: 'Task' }, { id: 's', name: 'TaskScheduler', short: 'Sched' }, { id: 'r', name: 'RetryPolicy', short: 'Retry' }, { id: 'q', name: 'Queue' }],
      intro: 'Failure, retry, dead letter: "sync to the CRM" with exponential backoff (base 100 ms, cap 1 s, 4 attempts, full jitter). The CRM is down.', msgs: [
        { from: 'w', to: 't', text: 'run()', note: 'Attempt 1.' },
        { from: 't', to: 'w', text: 'throws: crm down', kind: 'return', note: 'The task throws. The worker catches it, so the worker thread lives on.' },
        { from: 'w', to: 's', text: 'finish(error)', note: 'The result is an error: failures becomes 1.' },
        { from: 's', to: 'r', text: 'delayAfter(1)', note: 'How long to wait after the first failure?' },
        { from: 'r', to: 's', text: '64 ms (0..100)', kind: 'return', note: 'Ceiling 100 ms; full jitter picks a random wait between 0 and 100 ms. Jobs that failed together come back spread out.' },
        { from: 's', to: 's', text: 'Running → RetryWait', kind: 'self', note: '<code>runAt = end + 64 ms</code>. <code>plannedAt</code> is kept, so a recurring job\'s grid does not move.' },
        { from: 's', to: 'q', text: 'add(retry)', note: 'Back in the heap. Attempts 2 and 3 go the same way, with ceilings of 200 and 400 ms.' },
        { from: 'w', to: 's', text: 'finish(error) #4', note: 'Attempt 4 fails too.' },
        { from: 's', to: 'r', text: 'delayAfter(4)', note: 'The fourth failure.' },
        { from: 'r', to: 's', text: 'give up', kind: 'return', note: '4 attempts is the maximum: the policy returns empty.' },
        { from: 's', to: 's', text: 'Dead + dead letter', kind: 'self', note: 'Running → Dead, and a dead letter (job, attempts, last error, time) is stored for an operator. Listeners hear "dead"; an alert can fire.' }
      ] },
    cancel: { actors: [{ id: 'a', name: 'Order service', short: 'App' }, { id: 's', name: 'TaskScheduler', short: 'Sched' }, { id: 'q', name: 'Queue' }, { id: 'd', name: 'Dispatcher', short: 'Dispatch' }, { id: 'w', name: 'Worker' }],
      intro: 'Cancel: the order was refunded, so the receipt job 7 must not run. Then job 9, which is already running, is cancelled too.', msgs: [
        { from: 'a', to: 's', text: 'cancel(#7)', note: 'Job 7 is Scheduled, due in 3 s.' },
        { from: 's', to: 's', text: 'Cancelled; version++', kind: 'self', note: 'Under the lock: Scheduled → Cancelled, and the version goes up. The heap is not searched: the old entry is now stale.' },
        { from: 's', to: 'a', text: 'BEFORE_START', kind: 'return', note: 'The caller knows the task will never run.' },
        { from: 'd', to: 'q', text: 'poll()', note: 'Three seconds later the stale entry reaches the top.' },
        { from: 'q', to: 'd', text: '#7, version 1', kind: 'return', note: 'The job is at version 2, so this entry is old.' },
        { from: 'd', to: 'd', text: 'drop stale', kind: 'self', note: 'Thrown away (lazy deletion). Even without the version, Cancelled → Running is not in the state table.' },
        { from: 'a', to: 's', text: 'cancel(#9)', note: 'Job 9\'s task has already started on a worker.' },
        { from: 's', to: 's', text: 'Running → Cancelled', kind: 'self', note: '<code>bodyStarted</code> is true, so the task cannot be un-started. With <code>cancel(id, true)</code> the worker would also be interrupted.' },
        { from: 's', to: 'a', text: 'WHILE_RUNNING', kind: 'return', note: 'The caller is told the run had begun.' },
        { from: 'w', to: 's', text: 'finish(#9, ok)', note: 'The run ends normally.' },
        { from: 's', to: 'w', text: 'discard: no next', kind: 'return', note: 'The job is no longer Running, so the result is thrown away and no next run is planned.' }
      ] }
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['run', 'Schedule and run'], ['recur', 'Recurring overrun'], ['retry', 'Retry to dead letter'], ['cancel', 'Cancel']], 'run', function (v) { load(v); }, {
    name: 'Flow',
    help: 'Picks which flow the diagram plays. Schedule shows the dispatcher woken early by an earlier job; recurring shows the trigger planning the next run after an overrun; retry shows backoff ending in a dead letter; cancel shows a stale entry dropped and a running job\'s result discarded.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1700, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'scheduler flow', actors: F.actors, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('run');
});

/* ================= live timeline ================= */
DSA.viz('p31-timeline', function (body, k) {
  var PAST = 3, FUT = 9, X0 = 80, X1 = 434, SC = (X1 - X0) / (PAST + FUT), QY = 22, ROWH = 26, WY = 112, WH = 36;
  var now, workers, queue, running, history, seq, nextLetter, recN, lateN, maxLate, paused = !!k.reduced, last;
  function reset() {
    now = 0; queue = []; running = [null, null, null]; history = []; seq = 0; nextLetter = 0; recN = 0; lateN = 0; maxLate = 0;
    addRecurring(true); addOne(2.5, true); addOne(4, true);
    last = 'One worker. <b>R1</b> runs every 3 s and takes 1 s; <b>A</b> and <b>B</b> run once. The dispatcher sleeps until the head of the queue is due. Add a <b>slow task</b> and watch what one worker does to the others.';
  }
  function head() {
    var best = null;
    queue.forEach(function (j) { if (!best || j.runAt < best.runAt - 1e-9 || (Math.abs(j.runAt - best.runAt) < 1e-9 && j.seq < best.seq)) best = j; });
    return best;
  }
  function push(j) {
    var h = head();
    j.seq = seq++;
    queue.push(j);
    return h && j.runAt < h.runAt - 1e-9 ? h : null;
  }
  function addOne(at, quiet) {
    if (queue.length >= 10) { last = 'The queue holds 10 jobs; wait for some to run.'; return; }
    var label = String.fromCharCode(65 + (nextLetter++ % 26));
    var j = { label: label, kind: 'one', dur: 1.2, runAt: at == null ? now + 1.5 : at };
    var was = push(j);
    if (!quiet) last = 'Scheduled <b>' + label + '</b> once, due at ' + p31Fmt(j.runAt) + ' s, taking 1.2 s.' +
      (was ? ' The dispatcher was waiting for <b>' + was.label + '</b> at ' + p31Fmt(was.runAt) + ' s; ' + label + ' is now the head, so <code>schedule</code> signalled and the dispatcher woke early to wait for ' + p31Fmt(j.runAt) + ' s instead.' : '');
  }
  function addRecurring(quiet) {
    if (recN >= 3) { last = 'Three recurring jobs is the most this picture shows.'; return; }
    recN++;
    var j = { label: 'R' + recN, kind: 'rec', dur: 1, period: 3, runAt: now + (quiet ? 1 : 0.5) };
    j.planned = j.runAt;
    push(j);
    if (!quiet) last = 'Scheduled <b>' + j.label + '</b>: every 3 s at fixed rate, each run 1 s. After each run the trigger plans the next one from the planned time, not from the end.';
  }
  function addSlow() {
    if (queue.length >= 10) { last = 'The queue holds 10 jobs; wait for some to run.'; return; }
    var j = { label: 'S', kind: 'slow', dur: 6, runAt: now + 1 };
    push(j);
    last = 'Scheduled the slow task <b>S</b>: due in 1 s, it takes <b>6 s</b>. ' + (workers === 1 ? 'With one worker, everything due during those 6 s will have to wait.' : 'With ' + workers + ' workers, S holds one and the others keep going.');
  }
  function freeIdx() { for (var i = 0; i < workers; i++) if (!running[i]) return i; return -1; }
  function step(T) {
    for (var guard = 0; guard < 200; guard++) {
      var cand = Infinity;
      running.forEach(function (r) { if (r && r.end <= T) cand = Math.min(cand, r.end); });
      var h = head();
      if (h && freeIdx() >= 0 && h.runAt <= T) cand = Math.min(cand, Math.max(h.runAt, now));
      if (cand === Infinity) break;
      now = Math.max(now, cand);
      running.forEach(function (r, i) {
        if (r && r.end <= now + 1e-9) {
          running[i] = null;
          if (r.job.kind === 'rec') { r.job.planned += r.job.period; r.job.runAt = r.job.planned; push(r.job); }
        }
      });
      for (var w; (h = head()) && h.runAt <= now + 1e-9 && (w = freeIdx()) >= 0; ) {
        queue.splice(queue.indexOf(h), 1);
        var late = now - h.runAt;
        if (late > 0.05) {
          lateN++; maxLate = Math.max(maxLate, late);
          last = '<b>' + h.label + '</b> was due at ' + p31Fmt(h.runAt) + ' s but started at ' + p31Fmt(now) + ' s, ' + p31Fmt(late) + ' s late: ' +
            (workers === 1 ? 'the only worker was busy. A slow task on one worker delays every job behind it. Try 2 workers.' : 'all ' + workers + ' workers were busy at its due time.');
        }
        var run = { job: h, w: w, start: now, end: now + h.dur, late: late > 0.05 };
        running[w] = run; history.push(run);
      }
    }
    now = T;
    history = history.filter(function (r) { return r.end > now - PAST - 1; });
  }
  function x(t) { return X0 + (t - now + PAST) * SC; }
  var svg = k.s('svg', { role: 'img', 'aria-label': 'the queue on a time axis, the now line and the workers' });
  var vars = k.vars({ flash: false });
  var note = p31Note(k);
  function draw() {
    var H = WY + workers * WH + 30;
    svg.setAttribute('viewBox', '0 0 440 ' + H);
    svg.textContent = '';
    var bottom = WY + workers * WH - 6;
    p31Text(k, svg, 'p31-lblb', 4, QY + ROWH, 'queue', 'start');
    svg.appendChild(k.s('rect', { class: 'p31-lane', x: X0, y: QY - 6, width: X1 - X0, height: ROWH * 3 + 4, rx: 5 }));
    for (var i = 0; i < workers; i++) {
      var y0 = WY + i * WH;
      p31Text(k, svg, 'p31-lblb', 4, y0 + 13, 'worker ' + (i + 1), 'start');
      svg.appendChild(k.s('rect', { class: 'p31-lane', x: X0, y: y0, width: X1 - X0, height: WH - 8, rx: 5 }));
    }
    for (var g = Math.ceil(now - PAST); g <= now + FUT; g++) {
      if (x(g) < X0 + 1) continue;
      svg.appendChild(k.s('line', { class: 'p31-grid', x1: x(g), x2: x(g), y1: QY - 6, y2: bottom }));
    }
    /* chips, stacked so they do not overlap */
    var sorted = queue.slice().sort(function (a, b) { return a.runAt - b.runAt || a.seq - b.seq; }), rowsEnd = [-1e9, -1e9, -1e9];
    sorted.forEach(function (j, idx) {
      var cx = Math.max(X0 + 15, Math.min(X1 - 15, x(j.runAt)));
      var r = 0; while (r < 2 && rowsEnd[r] > cx - 30) r++;
      rowsEnd[r] = cx;
      var lateNow = j.runAt < now - 0.05;
      var cls = lateNow ? 's-bad' : j.kind === 'rec' ? 's-compare' : j.kind === 'slow' ? 's-path' : '';
      var y = QY + r * ROWH;
      svg.appendChild(k.s('rect', { class: 'p31-chip ' + cls, x: cx - 14, y: y - 2, width: 28, height: 22, rx: 6 }));
      p31Text(k, svg, 'p31-mono', cx, y + 9, j.label);
    });
    history.forEach(function (r) {
      if (r.w >= workers) return;
      var a = Math.max(X0, x(r.start)), b = Math.min(X1, x(r.end));
      if (b <= a + 1) return;
      var on = r.end > now && r.start <= now;
      var cls = r.late ? 's-bad' : on ? '' : 's-done';
      var y0 = WY + r.w * WH + 3;
      svg.appendChild(k.s('rect', { class: 'p31-bar ' + cls + (on ? '' : ' s-dim'), x: a, y: y0, width: b - a, height: WH - 14, rx: 4 }));
      if (b - a > 22) p31Text(k, svg, 'p31-mono', (a + b) / 2, y0 + (WH - 14) / 2, r.job.label);
    });
    svg.appendChild(k.s('line', { class: 'p31-now', x1: x(now), x2: x(now), y1: QY - 8, y2: bottom + 2 }));
    var ay = bottom + 8;
    svg.appendChild(k.s('line', { class: 'p31-axis', x1: X0, x2: X1, y1: ay, y2: ay }));
    [-2, 0, 2, 4, 6, 8].forEach(function (d) { p31Text(k, svg, d === 0 ? 'p31-nowt' : 'p31-tick', x(now + d), ay + 13, d === 0 ? 'now' : (d > 0 ? '+' : '−') + Math.abs(d) + ' s'); });
    var h = head(), disp;
    if (!h) disp = 'nothing queued: waits for schedule()';
    else if (h.runAt > now + 1e-9) disp = 'sleeps until ' + p31Fmt(h.runAt) + ' s (' + h.label + ')';
    else disp = h.label + ' is due; no free worker';
    vars.set({ time: p31Fmt(now) + ' s', dispatcher: disp, 'started late': lateN, 'most late': p31Fmt(maxLate) + ' s' });
    note.say((paused ? '<b>Paused.</b> ' : '') + last);
  }
  var bPause;
  var addRow = k.tools(
    k.button('+ One-off', function () { addOne(); draw(); }, 'primary'),
    k.button('+ Every 3 s', function () { addRecurring(); draw(); }),
    k.button('+ Slow 6 s', function () { addSlow(); draw(); }));
  k.explain('Add buttons', '<b>One-off</b> schedules a task due in 1.5 s that takes 1.2 s; if it is due before the current head, the dispatcher is woken early. <b>Every 3 s</b> adds a fixed-rate job (1 s runs). <b>Slow 6 s</b> adds a task that holds a worker for 6 s: with 1 worker, every job due meanwhile turns red and starts late.', addRow);
  var seg = k.seg([[1, '1 worker'], [2, '2 workers'], [3, '3 workers']], 1, function (v) {
    workers = v; running.forEach(function (r, i) { if (i >= v && r) { running[i] = null; queue.push(r.job); r.job.seq = seq++; if (r.job.kind === 'rec') r.job.runAt = r.job.planned; } });
    last = v + (v === 1 ? ' worker. A slow task now blocks everything behind it.' : ' workers. A slow task holds one; the others keep the rest on time while one is free.');
    draw();
  }, { name: 'Workers', help: 'The size of the worker pool. The dispatcher only takes a job when a worker is free. With 1 worker a slow task delays every other job; with 2 or 3, the others keep running on time.' });
  bPause = k.button('Pause', function () { paused = !paused; bPause.textContent = paused ? 'Run' : 'Pause'; draw(); }, null,
    'Stops and restarts the clock so you can read the queue. The add buttons still work while paused.');
  if (paused) bPause.textContent = 'Run';
  body.appendChild(k.tools(seg, bPause));
  body.appendChild(addRow);
  body.appendChild(k.tools(k.button('Reset', function () { workers = seg.value; reset(); draw(); })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['frontier', 'queued one-off'], ['compare', 'queued recurring'], ['path', 'queued slow task'], ['active', 'running'], ['done', 'finished on time'], ['bad', 'late: due, no worker free']]));
  workers = 1;
  reset();
  step(0.2);
  draw();
  var since = 0;
  k.loop(function (dt) {
    if (paused) return;
    step(now + dt / 1000);
    since += dt;
    if (since > 70) { since = 0; draw(); }
  });
});

/* ================= retries ================= */
DSA.viz('p31-retry', function (body, k) {
  var DOWN = 4, CAP = 12, MAX = 6, HZ = 32, X0 = 14, X1 = 426, BW = (X1 - X0) / (HZ * 2);
  var policy = 'jitter', n = 100, seed = 7;
  var NAMES = { fixed: 'Retry every 1 s', exp: 'Exponential backoff', jitter: 'Backoff with full jitter' };
  function simulate() {
    var R = k.rng(seed), ev = [], B = {}, ok = 0, dead = 0, tries = [];
    for (var j = 0; j < n; j++) ev.push({ t: 0, j: j, a: 1 });
    while (ev.length) {
      ev.sort(function (a, b) { return a.t - b.t || a.j - b.j; });
      var e = ev.shift(), b = Math.floor(e.t * 2);
      var bk = B[b] = B[b] || { n: 0, ok: 0 };
      bk.n++;
      var good = e.t >= DOWN && bk.ok < CAP;
      (tries[e.j] = tries[e.j] || []).push({ t: e.t, ok: good });
      if (good) { bk.ok++; ok++; continue; }
      if (e.a >= MAX) { dead++; continue; }
      var d = policy === 'fixed' ? 1 : Math.min(16, Math.pow(2, e.a - 1));
      if (policy === 'jitter') d = R() * d;
      ev.push({ t: e.t + d, j: e.j, a: e.a + 1 });
    }
    var peak = 0;
    Object.keys(B).forEach(function (key) { if (+key >= DOWN * 2) peak = Math.max(peak, B[key].n); });
    /* the job shown in the bottom row ends the way most jobs did */
    var want = ok >= dead, pick = 0;
    for (var q = 0; q < n; q++) if (tries[q][tries[q].length - 1].ok === want) { pick = q; break; }
    return { B: B, ok: ok, dead: dead, peak: peak, first: tries[pick], pick: pick + 1 };
  }
  var svg = k.s('svg', { viewBox: '0 0 440 262', role: 'img', 'aria-label': 'retry calls per half second, and one job\'s attempts' });
  var vars = k.vars();
  var note = p31Note(k);
  function x(t) { return X0 + t * 2 * BW; }
  function draw() {
    var r = simulate(), TOP = 30, BOT = 176, maxN = CAP * 3;
    Object.keys(r.B).forEach(function (key) { if (+key > 0) maxN = Math.max(maxN, r.B[key].n); });
    var sc = (BOT - TOP) / maxN;
    svg.textContent = '';
    svg.appendChild(k.s('rect', { class: 'p31-down', x: x(0), y: TOP - 14, width: x(DOWN) - x(0), height: BOT - TOP + 14 }));
    p31Text(k, svg, 'p31-lblb', x(0) + 2, 8, 'API down', 'start');
    p31Text(k, svg, 'p31-lbl', X1, 8, 'calls per ½ s', 'end');
    Object.keys(r.B).forEach(function (key) {
      var b = +key, bk = r.B[key], bx = x(b / 2) + 0.6, w = BW - 1.2;
      var hOk = bk.ok * sc, hBad = Math.min((bk.n - bk.ok) * sc, BOT - TOP - hOk);
      if (bk.ok) svg.appendChild(k.s('rect', { class: 'p31-bar s-done', x: bx, y: BOT - hOk, width: w, height: hOk }));
      if (bk.n > bk.ok) svg.appendChild(k.s('rect', { class: 'p31-bar s-bad', x: bx, y: BOT - hOk - hBad, width: w, height: Math.max(1, hBad) }));
    });
    var cy = BOT - CAP * sc;
    svg.appendChild(k.s('line', { class: 'p31-cap', x1: x(DOWN), x2: X1, y1: cy, y2: cy }));
    p31Text(k, svg, 'p31-capt', X1, cy - 9, 'API serves 12', 'end');
    svg.appendChild(k.s('line', { class: 'p31-axis', x1: X0, x2: X1, y1: BOT, y2: BOT }));
    for (var s = 0; s <= HZ; s += 4) p31Text(k, svg, 'p31-tick', x(s), BOT + 13, s + ' s', s === 0 ? 'start' : s === HZ ? 'end' : 'middle');
    var lastT = r.first[r.first.length - 1];
    p31Text(k, svg, 'p31-lblb', X0, 212, 'Job ' + r.pick + '\'s ' + r.first.length + ' tries: ' + (lastT.ok ? 'served at ' + p31Fmt(lastT.t) + ' s' : 'dead letter after ' + p31Fmt(lastT.t) + ' s'), 'start');
    svg.appendChild(k.s('line', { class: 'p31-axis', x1: X0, x2: X1, y1: 240, y2: 240 }));
    r.first.forEach(function (f) {
      var cx = Math.min(X1 - 2, x(f.t));
      svg.appendChild(k.s('rect', { class: 'p31-bar ' + (f.ok ? 's-done' : 's-bad'), x: cx - 2, y: 228, width: 4, height: 22, rx: 1 }));
    });
    vars.set({ succeeded: r.ok + ' of ' + n, 'dead letters': r.dead, 'most calls in ½ s after 4 s': r.peak });
    var why = {
      fixed: 'Every job retries 1 s after each failure, so all ' + n + ' come back together at 1, 2, 3 s, while the API is still down, and again at 4 and 5 s. Each wave is ' + n + ' calls tall against 12 served: most jobs burn their 6 tries in 5 seconds.',
      exp: 'Waits of 1, 2, 4, 8, 16 s mean fewer wasted calls, but every job waits the <b>same</b> time, so the waves at 7, 15 and 31 s are just as tall as the first. Most jobs still end as dead letters.',
      jitter: 'Each job waits a random time between 0 and the doubling ceiling, so the same jobs arrive spread out. After the API recovers, the load per half second stays near what it serves, and almost every job succeeds.'
    };
    note.say('<b>' + NAMES[policy] + '.</b> ' + why[policy] + ' Result: <b>' + r.ok + '</b> succeeded, <b>' + r.dead + '</b> dead letters.');
  }
  body.appendChild(k.tools(k.seg([['fixed', 'Every 1 s'], ['exp', 'Backoff'], ['jitter', 'Backoff + jitter']], policy, function (v) { policy = v; draw(); }, {
    name: 'Retry policy',
    help: 'How long a failed job waits before its next try. Every 1 s and plain backoff send all jobs back at the same moments (tall red spikes); backoff with full jitter spreads them out, so more are served and fewer become dead letters.'
  })));
  body.appendChild(k.tools(k.slider({ label: 'Jobs that fail at once', min: 20, max: 300, step: 10, value: n, on: function (v) { n = v; draw(); },
    help: 'How many jobs hit the API when it goes down. With 20, every policy gets them all through. The bigger the crowd, the more the synchronised policies lose to jitter.' }),
    k.button('Random', function () { seed = (seed * 7 + 3) % 9973; draw(); }, null)));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'served'], ['bad', 'failed: down or overloaded'], ['path', 'what the API serves per ½ s']]));
  draw();
});

/* ================= job states ================= */
DSA.viz('p31-states', function (body, k) {
  var kind = 'one', failures = 0, MAXT = 3;
  var sm = k.stateMachine({
    label: 'the life of a job',
    states: [
      { id: 'paused', name: 'Paused', x: 70, y: 40 },
      { id: 'sched', name: 'Scheduled', x: 250, y: 40, initial: true },
      { id: 'cancel', name: 'Cancelled', x: 70, y: 230, final: true },
      { id: 'run', name: 'Running', x: 250, y: 230 },
      { id: 'ok', name: 'Succeeded', x: 75, y: 420, final: true },
      { id: 'wait', name: 'RetryWait', x: 250, y: 420 },
      { id: 'dead', name: 'Dead', x: 395, y: 520, final: true }
    ],
    transitions: [
      { from: 'sched', to: 'run', event: 'start', note: 'Its time came and a worker was free. Under the lock, so no cancel can come between the check and the move.' },
      { from: 'run', to: 'sched', event: 'succeed', guard: function () { return kind === 'rec'; }, guardText: 'recurring', action: function () { failures = 0; }, note: 'The trigger planned the next run, and the job went back into the queue.' },
      { from: 'run', to: 'ok', event: 'succeed', guard: function () { return kind === 'one'; }, guardText: 'one-off', note: 'A one-off job is done.' },
      { from: 'run', to: 'wait', event: 'fail', guard: function () { return failures + 1 < MAXT; }, guardText: 'tries left', action: function () { failures++; }, note: 'The task threw. The retry policy gave a wait; the job waits for its next try.' },
      { from: 'run', to: 'dead', event: 'fail', guard: function () { return failures + 1 >= MAXT; }, guardText: 'last try', action: function () { failures++; }, note: 'The last try failed. A dead letter is stored for an operator.' },
      { from: 'wait', to: 'run', event: 'start', note: 'The retry time came.' },
      { from: 'sched', to: 'paused', event: 'pause', note: 'An operator paused it. Its queue entry is now stale.' },
      { from: 'paused', to: 'sched', event: 'resume', note: 'Back in the queue. If its time passed while paused, it runs once, now (the misfire rule).' },
      { from: 'sched', to: 'cancel', event: 'cancel', note: 'Cancelled before it started: it will never run.' },
      { from: 'paused', to: 'cancel', event: 'cancel', note: 'Cancelled while paused.' },
      { from: 'run', to: 'cancel', event: 'cancel', note: 'Cancelled while running: the run finishes, its result is thrown away, no next run.' },
      { from: 'wait', to: 'cancel', event: 'cancel', note: 'Cancelled between tries.' }
    ]
  });
  var vars = k.vars();
  function sync() { vars.set({ job: kind === 'one' ? 'one-off' : 'every minute', 'failed tries': failures + ' of ' + MAXT }); }
  var btns = k.stateButtons(sm, ['start', 'succeed', 'fail', 'cancel', 'pause', 'resume'], {
    name: 'Events',
    help: 'Each button sends one event to the job. Arrows leaving the current state are bold; any other event is refused, and the state flashes red. Try resume while Scheduled, pause while Running, or anything after Cancelled. Reset starts a new job.',
    say: function (res) {
      if (!res.ok && res.event === 'pause' && res.from === 'run') return '<b>Refused.</b> No pause from Running in this design: the task is already on a worker. Say "pause after this run" if the interviewer wants it.';
      if (!res.ok && (res.from === 'ok' || res.from === 'dead' || res.from === 'cancel')) return '<b>Refused.</b> ' + sm.name(res.from) + ' is final: every event is refused. The same rule stops a cancelled job from ever starting. Press Reset.';
      return null;
    }
  });
  sm.on(function (res) { if (res.reset) failures = 0; sync(); });
  var seg = k.seg([['one', 'One-off job'], ['rec', 'Recurring job']], kind, function (v) { kind = v; sm.reset(); sync(); }, {
    name: 'Job kind',
    help: 'Decides where succeed goes: a one-off job ends in Succeeded, a recurring one goes back to Scheduled. Switching starts a new job.'
  });
  body.appendChild(k.tools(seg));
  body.appendChild(btns.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(btns.note);
  sync();
});

/* ================= extensions ================= */
DSA.viz('p31-ext', function (body, k) {
  var POS = {
    Sched: [80, 40], Ready: [300, 40],
    Job: [80, 150], Retry: [225, 150], Clock: [377, 150],
    Trigger: [80, 260], Cron: [225, 260], Workflow: [377, 260],
    Store: [80, 370], Jdbc: [225, 370], Lease: [377, 370],
    Limiter: [80, 480], Registry: [225, 480]
  };
  var classes = [
    p31Cls(POS, 'Sched', 'TaskScheduler', null, ['- queue, lock']),
    p31Cls(POS, 'Clock', 'Clock', 'interface', null, ['+ millis()']),
    p31Cls(POS, 'Job', 'Job', null, ['- status, runAt']),
    p31Cls(POS, 'Ready', 'ReadyQueue', null, ['- by priority']),
    p31Cls(POS, 'Trigger', 'Trigger', 'interface', null, ['+ next(...)']),
    p31Cls(POS, 'Retry', 'RetryPolicy', 'interface', null, ['+ delayAfter(n)']),
    p31Cls(POS, 'Cron', 'Cron', null, ['- fields, zone']),
    p31Cls(POS, 'Limiter', 'RateLimiter', null, ['- per task type']),
    p31Cls(POS, 'Store', 'JobStore', 'interface', null, ['+ save(record)']),
    p31Cls(POS, 'Workflow', 'Workflow', null, ['- prerequisites']),
    p31Cls(POS, 'Jdbc', 'JdbcJobStore', null, ['+ claim(node, n)']),
    p31Cls(POS, 'Lease', 'Lease', 'record', ['owner, until']),
    p31Cls(POS, 'Registry', 'TaskRegistry', null, ['- name to Task'])
  ];
  var rels = [
    { from: 'Sched', to: 'Clock', type: 'association', directed: true },
    { from: 'Sched', to: 'Job', type: 'composition', toMult: '*' },
    { from: 'Sched', to: 'Ready', type: 'composition' },
    { from: 'Job', to: 'Trigger', type: 'association', directed: true },
    { from: 'Job', to: 'Retry', type: 'association', directed: true },
    { from: 'Cron', to: 'Trigger', type: 'implements' },
    { from: 'Jdbc', to: 'Store', type: 'implements' },
    { from: 'Jdbc', to: 'Lease', type: 'association', directed: true }
  ];
  var cd = k.classDiagram({ label: 'scheduler classes with extensions', classes: classes, relations: rels, maxBox: 160 });
  var CORE = ['Sched', 'Clock', 'Job', 'Trigger', 'Retry', 'Store'], EXT = ['Ready', 'Cron', 'Limiter', 'Workflow', 'Jdbc', 'Lease', 'Registry'];
  var CASES = {
    now: { changed: [], added: [], say: 'The core: the scheduler, its clock, jobs with a trigger and a retry policy, and the job store interface. Pick an extension: purple boxes must change, green boxes are new, faded boxes stay as they are. Lines from TaskScheduler to the new classes are left out to keep the picture readable.' },
    cron: { changed: ['Clock'], added: ['Cron'], say: '<b>Cron expressions.</b> New: <b>Cron</b>, one more trigger (five fields and a time zone). Changed: <b>Clock</b> must give wall time (epoch milliseconds), not only a monotonic count. The scheduler, jobs and retry policies do not change: that is what the Trigger strategy bought. (The code on this page already has it.)' },
    persist: { changed: ['Sched', 'Job'], added: ['Jdbc', 'Registry'], say: '<b>Persistence across restarts.</b> New: <b>JdbcJobStore</b> (the jobs table) and <b>TaskRegistry</b>, because code cannot be stored: a row holds a task name and its arguments, and the registry maps the name back to code. Changed: <b>TaskScheduler</b> saves every status change and rebuilds from the store at start (a job found Running runs again); <b>Job</b> needs a storable trigger spec.' },
    lease: { changed: ['Sched', 'Job', 'Jdbc'], added: ['Lease'], say: '<b>Distributed workers with leases.</b> New: <b>Lease</b> (owner node, expiry). Changed: <b>JdbcJobStore</b> gets the claim query (<code>FOR UPDATE SKIP LOCKED</code>), renewal and a reaper for expired leases; <b>TaskScheduler</b>\'s dispatcher becomes a poller that claims a batch of due rows; <b>Job</b> carries its lease, and finishing checks it (fencing). Hand over to system design here.' },
    prio: { changed: ['Sched', 'Job'], added: ['Ready'], say: '<b>Priorities under load.</b> Today priority only breaks ties at the same time. New: <b>ReadyQueue</b>, due jobs ordered by priority. Changed: <b>TaskScheduler</b> moves due jobs from the time heap into it and workers take from it; <b>Job</b> may get an aging rule so low priorities are not starved forever.' },
    limit: { changed: ['Sched'], added: ['Limiter'], say: '<b>Rate limits per task type.</b> New: <b>RateLimiter</b>, one per task type, such as 5 SMS calls per second (page 27 designs it). Changed: <b>TaskScheduler</b> asks the limiter before handing a job over; if refused, the job goes back into the heap at the time the limiter says it may pass. Jobs, triggers and retries do not change.' },
    dag: { changed: ['Sched', 'Job'], added: ['Workflow'], say: '<b>DAG dependencies.</b> New: <b>Workflow</b>, each job\'s prerequisites ("report after both imports"). Changed: <b>Job</b> gets a count of unfinished prerequisites and a Blocked state; <b>TaskScheduler</b>, on each success, lowers its dependents\' counts and schedules those that reach zero: Kahn\'s topological sort, run as jobs finish.' }
  };
  var note = p31Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['cron', 'Cron'], ['persist', 'Persistence'], ['lease', 'Leases'], ['prio', 'Priorities'], ['limit', 'Rate limits'], ['dag', 'DAG']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
