/* Widgets for pages/48-scheduling-allocation.html
   p48-cpu    CPU scheduling lab: the reader's jobs under FCFS, SJF, SRPT, round robin, priority (with aging) and MLFQ
   p48-pool   ThreadPoolExecutor.execute(): core threads, the queue, max threads and the rejection policy
   p48-pinv   priority inversion with three tasks and one lock: no protocol, priority inheritance, priority ceiling
   p48-pack   placing pods (CPU x memory) on nodes: first fit, first fit decreasing, best fit, worst fit
   p48-drf    Dominant Resource Fairness, step by step, for the reader's cluster and task sizes
   p48-dag    list scheduling of a build DAG on m workers, with the critical path and Graham's bound
   p48-hpa    the Horizontal Pod Autoscaler loop: load, target, tolerance, stabilization window, pod startup
   Every widget runs the real algorithm on input the reader can change. */

(function () {
  if (document.getElementById('p48-style')) return;
  var st = document.createElement('style');
  st.id = 'p48-style';
  st.textContent =
    '.p48-j0{--jc:var(--accent);--js:var(--accent-soft)}.p48-j1{--jc:var(--green);--js:var(--green-soft)}' +
    '.p48-j2{--jc:var(--amber);--js:var(--amber-soft)}.p48-j3{--jc:var(--sky);--js:var(--sky-soft)}' +
    '.p48-j4{--jc:var(--purple);--js:var(--purple-soft)}.p48-j5{--jc:var(--red);--js:var(--red-soft)}' +
    '.p48-bar{fill:var(--jc);opacity:.88;transition:opacity .25s}' +
    '.p48-bar.dim{opacity:.25}' +
    '.p48-box{fill:var(--js,var(--bg-inset));stroke:var(--jc,var(--border-strong));stroke-width:1.4;transition:fill .3s,stroke .3s,opacity .3s}' +
    '.p48-box.empty{fill:var(--bg-inset);stroke:var(--border-strong)}' +
    '.p48-box.dash{fill:none;stroke-dasharray:4 3}' +
    '.p48-box.bad{stroke:var(--v-bad);stroke-width:2.2}.p48-box.hot{stroke:var(--accent);stroke-width:2.4}' +
    '.p48-box.ok{stroke:var(--v-done);stroke-width:2.2}' +
    '.p48-lab{font:600 12px var(--mono);fill:var(--text-soft);dominant-baseline:central}' +
    '.p48-lab.mid{text-anchor:middle}.p48-lab.end{text-anchor:end}.p48-lab.ink{fill:var(--text)}.p48-lab.acc{fill:var(--accent)}' +
    '.p48-lab.bad{fill:var(--red)}.p48-lab.ok{fill:var(--green)}' +
    '.p48-ttl{font:700 12px var(--sans);fill:var(--text);dominant-baseline:central}' +
    '.p48-ln{stroke:var(--text-soft);stroke-width:1.2;fill:none}' +
    '.p48-grid{stroke:var(--v-gridline);stroke-width:1}' +
    '.p48-cur{stroke:var(--accent);stroke-width:2;fill:none}' +
    '.p48-free{fill:none;stroke:var(--v-done);stroke-width:1.6;stroke-dasharray:4 3}' +
    '.p48-free.stranded{stroke:var(--v-bad)}' +
    '.p48-line{fill:none;stroke-width:2.2;stroke-linejoin:round}' +
    '.p48-line.rep{stroke:var(--accent)}.p48-line.ready{stroke:var(--v-done);stroke-width:1.6}' +
    '.p48-line.ideal{stroke:var(--text-soft);stroke-dasharray:5 4;stroke-width:1.5}' +
    '.p48-over{fill:var(--v-bad);opacity:.18}' +
    '.p48-out{font:500 .82rem var(--mono);color:var(--text-soft);margin:8px 2px 0;overflow-wrap:anywhere;line-height:1.55}' +
    '.p48-out b{color:var(--text)}.p48-out .bad{color:var(--red)}.p48-out .ok{color:var(--green)}' +
    '.p48-tbl{width:100%;border-collapse:collapse;font:500 .78rem var(--mono);margin-top:8px;table-layout:fixed}' +
    '.p48-tbl th,.p48-tbl td{padding:4px 5px;text-align:right;border-bottom:1px solid var(--border);overflow-wrap:anywhere}' +
    '.p48-tbl th:first-child,.p48-tbl td:first-child{text-align:left}' +
    '.p48-tbl tr.on td{background:var(--accent-soft);color:var(--text);font-weight:700}' +
    '.p48-tbl td.best{color:var(--green);font-weight:700}' +
    '.p48-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 2px 0;font:600 .8rem var(--mono);align-items:center}' +
    '.p48-chips span.c{padding:2px 8px;border-radius:10px;border:1.4px solid var(--jc,var(--border));background:var(--js,var(--bg-inset));color:var(--text)}' +
    '.p48-chips span.c.bad{border-color:var(--red)}' +
    '@media (prefers-reduced-motion: reduce){.p48-bar,.p48-box{transition:none}}';
  document.head.appendChild(st);
})();

function p48narrow() { return (window.innerWidth || 1000) < 560; }
function p48lab(k, x, y, txt, cls) { return k.s('text', { class: 'p48-lab' + (cls ? ' ' + cls : ''), x: x, y: y, text: txt }); }
var P48L = 'ABCDEFGH';

/* ------------------------------------------------------------------
   1. CPU scheduling lab
   ------------------------------------------------------------------ */
function p48cpuSim(jobs, policy, quantum, aging) {
  var n = jobs.length, done = 0, t = 0, cur = -1, slice = 0;
  var left = jobs.map(function (j) { return j.len; }), finish = [], first = jobs.map(function () { return -1; });
  var level = jobs.map(function () { return 0; }), waited = jobs.map(function () { return 0; });
  var ready = [], mq = [[], [], []], MQ = [1, 2, 4];
  var gantt = [], frames = [];
  function rm(a, x) { var i = a.indexOf(x); if (i >= 0) a.splice(i, 1); }
  function eff(i) { return jobs[i].pri - (aging ? Math.floor(waited[i] / aging) : 0); }
  function minBy(c, cmp) { var b = -1; c.forEach(function (x) { if (b < 0 || cmp(x, b) < 0) b = x; }); return b; }
  while (done < n && t < 400) {
    var ev = [];
    for (var i = 0; i < n; i++) if (jobs[i].arr === t) { ready.push(i); mq[0].push(i); ev.push(P48L[i] + ' arrives'); }
    if (policy === 'mlfq' && t > 0 && t % 20 === 0) {
      var all = mq[0].concat(mq[1], mq[2]); mq = [all.slice(), [], []];
      all.forEach(function (j) { level[j] = 0; }); slice = 0;
      if (all.length) ev.push('priority boost: every job back to Q0');
    }
    var running = cur, why = '', pick;
    if (policy === 'fcfs') {
      pick = cur >= 0 ? cur : (ready.length ? ready[0] : -1);
      why = cur >= 0 ? 'FCFS never takes the CPU away from a running job' : 'it arrived first among the waiting jobs';
    } else if (policy === 'sjf') {
      pick = cur >= 0 ? cur : minBy(ready, function (a, b) { return jobs[a].len - jobs[b].len || a - b; });
      why = cur >= 0 ? 'SJF does not preempt a running job' : 'its length ' + (pick >= 0 ? jobs[pick].len : '') + ' is the shortest of the waiting jobs';
    } else if (policy === 'srpt') {
      pick = minBy(ready, function (a, b) { return left[a] - left[b] || (a === running ? -1 : b === running ? 1 : a - b); });
      why = pick >= 0 ? 'it has the least work left (' + left[pick] + ')' : '';
    } else if (policy === 'prio') {
      pick = minBy(ready, function (a, b) { return eff(a) - eff(b) || (a === running ? -1 : b === running ? 1 : a - b); });
      why = pick >= 0 ? 'its priority ' + eff(pick) + (eff(pick) !== jobs[pick].pri ? ' (base ' + jobs[pick].pri + ', raised by aging)' : '') + ' is the best waiting (1 = most important)' : '';
    } else if (policy === 'rr') {
      if (cur >= 0 && slice < quantum) { pick = cur; why = 'its slice is not used up (' + slice + ' of ' + quantum + ')'; }
      else {
        if (cur >= 0) { rm(ready, cur); ready.push(cur); ev.push(P48L[cur] + '\u2019s slice ended: back of the queue'); }
        slice = 0; pick = ready.length ? ready[0] : -1; why = 'it is at the front of the queue';
      }
    } else {
      pick = -1;
      for (var l = 0; l < 3; l++) if (mq[l].length) { pick = mq[l][0]; break; }
      if (pick !== cur) slice = 0;
      why = pick >= 0 ? 'it is first in the highest non-empty queue, Q' + level[pick] + ' (slice ' + MQ[level[pick]] + ')' : '';
    }
    if (pick !== cur && policy !== 'mlfq' && policy !== 'rr') slice = 0;
    var pre = running >= 0 && pick !== running && left[running] > 0 ? running : -1;
    if (pick < 0) {
      gantt.push(-1);
      frames.push({ t: t, run: -1, ready: [], q: null, left: left.slice(), ev: ev, note: 't = ' + t + ': no job is waiting, so the CPU is <b>idle</b>.' + (ev.length ? ' ' + ev.join('; ') + '.' : '') });
      t++; continue;
    }
    cur = pick;
    if (first[cur] < 0) first[cur] = t;
    ready.forEach(function (j) { if (j !== cur) waited[j]++; });
    waited[cur] = 0;
    var waitingNow = ready.filter(function (j) { return j !== cur; });
    var qsnap = policy === 'mlfq' ? mq.map(function (q) { return q.slice(); }) : null;
    gantt.push(cur); left[cur]--; slice++; t++;
    var tail = '';
    if (left[cur] === 0) {
      finish[cur] = t; done++; rm(ready, cur); rm(mq[level[cur]], cur);
      tail = ' ' + P48L[cur] + ' <b>finishes</b> at ' + t + '.';
      cur = -1; slice = 0;
    } else if (policy === 'mlfq' && slice === MQ[level[cur]]) {
      rm(mq[level[cur]], cur);
      var nl = Math.min(2, level[cur] + 1);
      tail = ' ' + P48L[cur] + ' used its whole slice, so it moves ' + (nl > level[cur] ? 'down to Q' + nl : 'to the back of Q2') + '.';
      level[cur] = nl; mq[nl].push(cur); cur = -1; slice = 0;
    }
    var j = gantt[gantt.length - 1];
    frames.push({
      t: t - 1, run: j, ready: waitingNow, q: qsnap, left: left.slice(), ev: ev,
      note: 't = ' + (t - 1) + ': ' + (ev.length ? ev.join('; ') + '. ' : '') + (pre >= 0 ? '<b>' + P48L[j] + ' preempts ' + P48L[pre] + '</b>: ' : '<b>' + P48L[j] + '</b> ' + (j === running ? 'continues' : 'runs') + ': ') + why + '.' + tail
    });
  }
  return { gantt: gantt, finish: finish, first: first, frames: frames };
}
function p48cpuMetrics(jobs, r) {
  var w = 0, resp = 0, tat = 0, worst = 0;
  jobs.forEach(function (j, i) { var turn = r.finish[i] - j.arr; tat += turn; w += turn - j.len; resp += r.first[i] - j.arr; worst = Math.max(worst, turn - j.len); });
  var n = jobs.length;
  return { wait: w / n, resp: resp / n, tat: tat / n, worst: worst };
}

DSA.viz('p48-cpu', function (body, k) {
  var NARROW = p48narrow(), W = NARROW ? 340 : 440, XL = 26, XR = W - 8;
  var arr = [0, 1, 2, 3, 6], len = [8, 4, 2, 1, 3], pri = [3, 1, 2, 1, 2];
  var policy = 'fcfs', quantum = 2, aging = 0;   // arrivals and priorities are fixed; aging off
  var NAMES = { fcfs: 'FCFS', sjf: 'SJF', srpt: 'SRPT', rr: 'RR', prio: 'Priority', mlfq: 'MLFQ' };
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 200', role: 'img', 'aria-label': 'Gantt chart: one row per job, coloured where the job has the CPU' });
  var vars = k.vars();
  var tbl = k.h('div', { style: { overflowX: 'auto' } });
  var jobs, sim, T;

  function jobsNow() { return arr.map(function (a, i) { return { arr: a, len: len[i], pri: pri[i] }; }); }
  function sx(t) { return XL + (XR - XL) * t / T; }

  function draw(f, i, frames) {
    var n = jobs.length, RH = 24, Y0 = 26, H = Y0 + n * RH + 24;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.textContent = '';
    var step = T > 40 ? 10 : 5;
    for (var t = 0; t <= T; t += step) {
      svg.appendChild(k.s('line', { class: 'p48-grid', x1: sx(t), x2: sx(t), y1: Y0 - 4, y2: Y0 + n * RH }));
      svg.appendChild(p48lab(k, sx(t), Y0 + n * RH + 12, String(t), 'mid'));
    }
    svg.appendChild(p48lab(k, XL, 10, 'time →', ''));
    jobs.forEach(function (jb, r) {
      var y = Y0 + r * RH;
      svg.appendChild(p48lab(k, XL - 8, y + RH / 2 - 2, P48L[r], 'mid ink'));
      svg.appendChild(k.s('line', { class: 'p48-ln', x1: sx(jb.arr), x2: sx(jb.arr), y1: y + 1, y2: y + RH - 5 }));
    });
    for (var tt = 0; tt <= f.t; tt++) {
      var g = sim.gantt[tt];
      if (g < 0 || g == null) continue;
      svg.appendChild(k.s('rect', { class: 'p48-bar p48-j' + g + (tt === f.t ? '' : ''), x: sx(tt) + 0.5, y: Y0 + g * RH + 3, width: Math.max(1, sx(tt + 1) - sx(tt) - 1), height: RH - 10 }));
    }
    svg.appendChild(k.s('line', { class: 'p48-cur', x1: sx(f.t + 1), x2: sx(f.t + 1), y1: Y0 - 8, y2: Y0 + n * RH + 2 }));
    var waitTxt = f.q ? f.q.map(function (q, l) { return 'Q' + l + ':' + (q.map(function (x) { return P48L[x]; }).join('') || '–'); }).join(' ')
      : (f.ready.map(function (x) { return P48L[x]; }).join(' ') || '–');
    var lv = {}; lv.t = f.t; lv.CPU = f.run < 0 ? 'idle' : P48L[f.run];
    lv[f.q ? 'queues' : 'waiting'] = waitTxt;
    lv['work left'] = f.left.map(function (x, j) { return P48L[j] + x; }).join(' ');
    vars.set(lv);
  }

  function table() {
    var rows = ['fcfs', 'sjf', 'srpt', 'rr', 'prio', 'mlfq'].map(function (p) { return { p: p, m: p48cpuMetrics(jobs, p48cpuSim(jobs, p, quantum, aging)) }; });
    var best = {};
    ['wait', 'resp', 'worst'].forEach(function (key) { best[key] = Math.min.apply(null, rows.map(function (r) { return r.m[key]; })); });
    function td(r, key) { var v = r.m[key]; return '<td' + (Math.abs(v - best[key]) < 1e-9 ? ' class="best"' : '') + '>' + (Math.round(v * 10) / 10) + '</td>'; }
    tbl.innerHTML = '<table class="p48-tbl"><tr><th>Policy</th><th>avg wait</th><th>avg resp.</th><th>max wait</th></tr>' +
      rows.map(function (r) { return '<tr class="' + (r.p === policy ? 'on' : '') + '"><td>' + NAMES[r.p] + (r.p === 'rr' ? ' q=' + quantum : '') + '</td>' + td(r, 'wait') + td(r, 'resp') + td(r, 'worst') + '</tr>'; }).join('') + '</table>';
  }

  function refresh() {
    jobs = jobsNow();
    sim = p48cpuSim(jobs, policy, quantum, aging);
    T = sim.gantt.length;
    var m = p48cpuMetrics(jobs, sim);
    var fr = sim.frames.slice();
    var last = fr[fr.length - 1];
    fr.push({ t: last.t, run: -1, ready: [], q: null, left: last.left, ev: [],
      note: '<b>' + NAMES[policy] + '</b> done at t = ' + T + '. Average wait <b>' + (Math.round(m.wait * 10) / 10) + '</b>, average response <b>' + (Math.round(m.resp * 10) / 10) + '</b>, longest wait <b>' + m.worst + '</b>. The table compares every policy on your jobs.' });
    player.set(fr);
    table();
    qS.style.display = policy === 'rr' ? '' : 'none';
  }

  var fLen = k.input({ label: 'Lengths of A to E', name: 'Lengths', value: len.join(' '), width: 140,
    help: 'Five numbers, 1 to 9: how long each job runs. The jobs arrive at t = 0, 1, 2, 3 and 6. Make A short, as in <code>1 4 2 1 3</code>, and the FCFS average wait falls from 7.4 to 1.8, close to SRPT\'s 1.2, because no short job is stuck behind a long one any more.', on: function (v) {
      var a = k.ints(v, { min: 1, max: 9, minLen: 5, maxLen: 5 });
      fLen.bad(!a); if (!a) return;
      len = a; refresh();
    } });
  var seg = k.seg([['fcfs', 'FCFS'], ['sjf', 'SJF'], ['srpt', 'SRPT'], ['rr', 'RR'], ['prio', 'Priority'], ['mlfq', 'MLFQ']], policy, function (v) { policy = v; refresh(); },
    { name: 'Policy', help: 'Which waiting job gets the CPU. <b>FCFS</b> by arrival, <b>SJF</b> the shortest, <b>SRPT</b> the least work left (and it preempts), <b>RR</b> takes turns, <b>Priority</b> uses the fixed priorities 3 1 2 1 2 (1 = most important), <b>MLFQ</b> demotes jobs that use a whole slice. The table below scores all six on the same jobs; the best value in each column is green.' });
  var qS = k.slider({ label: 'Quantum', min: 1, max: 5, value: quantum, width: 140, on: function (v) { quantum = v; refresh(); },
    help: 'RR only: how many ticks a job runs before it goes to the back of the queue. Quantum 1 gives RR its best response time, because every job gets a turn quickly; raise it to 5 and RR behaves more and more like FCFS.' });
  body.appendChild(k.tools(fLen));
  body.appendChild(k.tools(seg, qS));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], draw: draw, interval: 700 });
  body.appendChild(tbl);
  refresh();
});

/* ------------------------------------------------------------------
   2. ThreadPoolExecutor.execute()
   ------------------------------------------------------------------ */
DSA.viz('p48-pool', function (body, k) {
  var NARROW = p48narrow(), W = NARROW ? 340 : 440;
  var core = 2, max = 4, qkind = 'bounded', QCAP = 3, policy = 'abort', taskLen = 3, KEEP = 2;   // core, task time and arrivals are fixed
  var arrivals = [3, 3, 3, 2, 0, 0, 0, 0, 0, 0];
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 200', role: 'img', 'aria-label': 'worker threads, the task queue and the caller' });
  var vars = k.vars();

  function build() {
    var F = [], workers = [], queue = [], outside = [], nextId = 1, t = 0, callerUntil = -1, callerTask = null;
    var c = { done: 0, rejected: 0, discarded: 0, callerRan: 0 };
    function snap(note) {
      F.push({ t: t, workers: workers.map(function (w) { return { task: w.task, left: w.left, idle: w.idle }; }), queue: queue.slice(), outside: outside.length,
        caller: callerUntil > t ? callerTask : null, c: { done: c.done, rejected: c.rejected, discarded: c.discarded, callerRan: c.callerRan }, note: note });
    }
    function idleWorker() { for (var i = 0; i < workers.length; i++) if (workers[i].task == null) return workers[i]; return null; }
    function feedIdle() { var w; while (queue.length && (w = idleWorker())) { w.task = queue.shift(); w.left = taskLen; w.idle = 0; } }
    function execute(id, log) {
      if (workers.length < core) { workers.push({ task: id, left: taskLen, idle: 0 }); log.push('#' + id + ': fewer than core (' + core + ') threads, so a <b>new thread</b> starts'); return 'ok'; }
      var offered = false;
      if (qkind === 'unbounded') offered = true;
      else if (qkind === 'bounded') offered = queue.length < QCAP;
      else offered = !!idleWorker();
      if (offered) {
        if (qkind === 'sync') { var w = idleWorker(); w.task = id; w.left = taskLen; w.idle = 0; log.push('#' + id + ': handed straight to an idle thread'); }
        else { queue.push(id); feedIdle(); log.push('#' + id + ': core threads exist, so it goes to the <b>queue</b>' + (queue.indexOf(id) >= 0 ? ' (' + queue.length + ' waiting)' : ' and an idle thread takes it')); }
        return 'ok';
      }
      if (workers.length < max) { workers.push({ task: id, left: taskLen, idle: 0 }); log.push('#' + id + ': queue ' + (qkind === 'sync' ? 'cannot hold tasks' : 'full') + ', so an <b>extra thread</b> starts (' + workers.length + ' of max ' + max + ')'); return 'ok'; }
      if (policy === 'abort') { c.rejected++; log.push('#' + id + ': queue full and ' + max + ' threads busy: <b>RejectedExecutionException</b>'); return 'gone'; }
      if (policy === 'discard') { c.discarded++; log.push('#' + id + ': <b>silently dropped</b> (DiscardPolicy)'); return 'gone'; }
      if (policy === 'oldest') {
        if (queue.length) { var old = queue.shift(); c.discarded++; queue.push(id); log.push('#' + id + ': drops the oldest queued task #' + old + ' and takes its place'); return 'ok'; }
        c.discarded++; log.push('#' + id + ': nothing queued to drop, so it is dropped'); return 'gone';
      }
      c.callerRan++; log.push('#' + id + ': <b>the caller runs it itself</b> (CallerRunsPolicy) and cannot submit more for ' + taskLen + ' ticks'); return 'caller';
    }
    snap('Tasks arrive at the pool: 3, 3, 3 and 2 in the first four ticks; each takes ' + taskLen + ' ticks. Core ' + core + ', max ' + max + ', ' + (qkind === 'unbounded' ? 'unbounded LinkedBlockingQueue' : qkind === 'bounded' ? 'ArrayBlockingQueue(' + QCAP + ')' : 'SynchronousQueue') + '. Press Play.');
    var horizon = arrivals.length + 14;
    for (t = 0; t < horizon; t++) {
      for (var a = 0; a < (arrivals[t] || 0); a++) outside.push(nextId++);
      var log = [];
      if (callerUntil > t) { if (outside.length) log.push('the caller is busy running #' + callerTask + ', so ' + outside.length + ' new task' + (outside.length > 1 ? 's wait' : ' waits') + ' outside the pool'); }
      else {
        while (outside.length) {
          var id = outside.shift(), r = execute(id, log);
          if (r === 'caller') { callerUntil = t + taskLen; callerTask = id; break; }
        }
      }
      // one tick of work
      var finished = [];
      workers.forEach(function (w) { if (w.task != null) { w.left--; if (w.left === 0) { finished.push(w.task); c.done++; w.task = null; w.idle = 0; } } else w.idle++; });
      if (callerUntil === t + 1) { c.done++; finished.push(callerTask + ' (on the caller)'); }
      feedIdle();
      var before = workers.length;
      for (var i = workers.length - 1; i >= 0 && workers.length > core; i--) if (workers[i].task == null && workers[i].idle >= KEEP) workers.splice(i, 1);
      if (finished.length) log.push('finished: #' + finished.join(', #'));
      if (workers.length < before) log.push((before - workers.length) + ' idle extra thread' + (before - workers.length > 1 ? 's' : '') + ' timed out (keep-alive)');
      var quiet = !log.length;
      snap('t = ' + t + ': ' + (quiet ? 'nothing new; ' + workers.filter(function (w) { return w.task != null; }).length + ' threads busy, ' + queue.length + ' queued.' : log.join('; ') + '.'));
      if (t >= arrivals.length && !queue.length && !outside.length && callerUntil <= t && workers.every(function (w) { return w.task == null; }) && workers.length <= core) break;
    }
    var L = F[F.length - 1];
    L.note += ' <b>Total</b>: ' + c.done + ' done, ' + c.rejected + ' rejected with an exception, ' + c.discarded + ' dropped silently, ' + c.callerRan + ' run by the caller.';
    return F;
  }

  function draw(f) {
    var H = 170;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.textContent = '';
    var slots = Math.max(max, 1), gap = 6, bw = Math.min(58, (W - 16 - gap * (slots - 1)) / slots), x0 = 8;
    svg.appendChild(k.s('text', { class: 'p48-ttl', x: x0, y: 10, text: 'threads (core ' + core + ', max ' + max + ')' }));
    for (var i = 0; i < slots; i++) {
      var x = x0 + i * (bw + gap), w = f.workers[i];
      var cls = 'p48-box ' + (w ? (w.task != null ? 'p48-j' + ((w.task - 1) % 6) : 'empty') : 'empty dash');
      svg.appendChild(k.s('rect', { class: cls, x: x, y: 22, width: bw, height: 40, rx: 6 }));
      svg.appendChild(p48lab(k, x + bw / 2, 34, w ? (w.task != null ? '#' + w.task : 'idle') : '–', 'mid' + (w && w.task != null ? ' ink' : '')));
      if (w && w.task != null) svg.appendChild(p48lab(k, x + bw / 2, 51, w.left + ' left', 'mid'));
      if (i === core - 1 && core < slots) svg.appendChild(k.s('line', { class: 'p48-cur', x1: x + bw + gap / 2, x2: x + bw + gap / 2, y1: 18, y2: 66 }));
    }
    svg.appendChild(k.s('text', { class: 'p48-ttl', x: x0, y: 84, text: 'queue' + (qkind === 'bounded' ? ' (capacity ' + QCAP + ')' : qkind === 'sync' ? ' (SynchronousQueue: holds nothing)' : ' (unbounded)') }));
    var cells = qkind === 'bounded' ? QCAP : qkind === 'sync' ? 0 : Math.min(8, Math.max(4, f.queue.length)), cw = 34;
    for (var q = 0; q < cells; q++) {
      var id = f.queue[q];
      svg.appendChild(k.s('rect', { class: 'p48-box ' + (id != null ? 'p48-j' + ((id - 1) % 6) : 'empty'), x: x0 + q * (cw + 4), y: 96, width: cw, height: 26, rx: 5 }));
      if (id != null) svg.appendChild(p48lab(k, x0 + q * (cw + 4) + cw / 2, 109, '#' + id, 'mid ink'));
    }
    if (qkind === 'unbounded' && f.queue.length > cells) svg.appendChild(p48lab(k, x0 + cells * (cw + 4) + 2, 109, '+' + (f.queue.length - cells), 'ink'));
    if (qkind === 'sync') svg.appendChild(p48lab(k, x0, 109, 'a task needs an idle thread or a new one', ''));
    svg.appendChild(k.s('text', { class: 'p48-ttl', x: x0, y: 142, text: 'caller thread' }));
    svg.appendChild(p48lab(k, x0 + 104, 142, f.caller ? 'running #' + f.caller + ' itself' : 'submitting', f.caller ? 'bad' : ''));
    if (f.outside) svg.appendChild(p48lab(k, x0, 160, f.outside + ' waiting to be submitted', 'bad'));
    vars.set({ t: f.t < 0 ? '–' : f.t, threads: f.workers.length, queued: f.queue.length, done: f.c.done, rejected: f.c.rejected, dropped: f.c.discarded, 'caller ran': f.c.callerRan });
  }

  var sMax = k.slider({ label: 'Max threads', min: 2, max: 6, value: max, width: 130, on: function (v) { max = v; refresh(); },
    help: 'The most threads the pool may run (core is 2). Extra threads start only when the queue refuses a task, so with a bounded queue a higher max means fewer rejections. With the unbounded queue it changes nothing: the queue never refuses, so only the 2 core threads ever run.' });
  var segQ = k.seg([['unbounded', 'Unbounded queue'], ['bounded', 'Bounded (3)'], ['sync', 'SynchronousQueue']], qkind, function (v) { qkind = v; refresh(); },
    { name: 'Queue', help: 'Where a task waits once the 2 core threads are busy. <b>Unbounded</b>: it always queues, so the queue grows and no extra thread starts. <b>Bounded (3)</b>: 3 wait, then extra threads start, then tasks are rejected. <b>SynchronousQueue</b> holds nothing: every task needs an idle or a new thread at once.' });
  var segP = k.seg([['abort', 'Abort'], ['caller', 'CallerRuns'], ['discard', 'Discard'], ['oldest', 'DiscardOldest']], policy, function (v) { policy = v; refresh(); },
    { name: 'Rejection policy', help: 'What happens to a task when the queue is full and max threads are busy. <b>Abort</b> throws <code>RejectedExecutionException</code>. <b>CallerRuns</b> runs it on the submitting thread, which then cannot submit more: natural backpressure. <b>Discard</b> drops the new task silently; <b>DiscardOldest</b> drops the oldest queued one instead.' });
  body.appendChild(k.tools(sMax));
  body.appendChild(k.tools(segQ));
  body.appendChild(k.tools(segP));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], draw: draw, interval: 1100 });
  function refresh() { player.set(build()); }
  refresh();
});

/* ------------------------------------------------------------------
   3. Priority inversion
   ------------------------------------------------------------------ */
DSA.viz('p48-pinv', function (body, k) {
  var NARROW = p48narrow(), W = NARROW ? 340 : 440, XL = 70, XR = W - 8;
  var proto = 'none', mLen = 6, hArr = 2;   // H always arrives at t = 2
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 150', role: 'img', 'aria-label': 'timeline of three tasks sharing one lock' });
  var vars = k.vars();
  var NAMES = ['H (high)', 'M (medium)', 'L (low)'], PRIO = [3, 2, 1];

  function build() {
    // programs: c = compute, L = compute while holding the lock
    var prog = [['c', 'L', 'L', 'c'], [], ['c', 'L', 'L', 'L', 'c']], arrive = [hArr, hArr + 1, 0];
    for (var m = 0; m < mLen; m++) prog[1].push('c');
    var pc = [0, 0, 0], fin = [-1, -1, -1], holder = -1, rows = [[], [], []], F = [], blockedH = 0;
    for (var t = 0; t < 60 && fin.some(function (x) { return x < 0; }); t++) {
      var live = [0, 1, 2].filter(function (i) { return arrive[i] <= t && fin[i] < 0; });
      var blocked = live.filter(function (i) { return prog[i][pc[i]] === 'L' && holder >= 0 && holder !== i; });
      var eff = PRIO.slice(), why = '';
      if (holder >= 0) {
        if (proto === 'inherit' && blocked.length) { eff[holder] = Math.max.apply(null, [PRIO[holder]].concat(blocked.map(function (b) { return PRIO[b]; }))); }
        if (proto === 'ceiling') eff[holder] = 3;
      }
      var runnable = live.filter(function (i) { return blocked.indexOf(i) < 0; });
      var pick = -1;
      runnable.forEach(function (i) { if (pick < 0 || eff[i] > eff[pick]) pick = i; });
      if (blocked.indexOf(0) >= 0) blockedH++;
      if (pick >= 0) {
        var step = prog[pick][pc[pick]];
        if (step === 'L' && holder < 0) holder = pick;
        rows[pick][t] = step === 'L' ? 'L' : 'c';
        pc[pick]++;
        if (holder === pick && prog[pick][pc[pick]] !== 'L') holder = -1;
        if (pc[pick] >= prog[pick].length) fin[pick] = t + 1;
        var boosted = eff[pick] > PRIO[pick];
        why = '<b>' + 'HML'[pick] + '</b> runs' + (step === 'L' ? ' inside the lock' : '') + (boosted ? ', with its priority raised to ' + (eff[pick] === 3 ? 'high' : 'medium') + (proto === 'inherit' ? ' (inherited from the blocked H)' : ' (the lock\u2019s ceiling)') : '') + '.';
        if (blocked.indexOf(0) >= 0) why += ' H is <b>blocked</b> on the lock held by ' + 'HML'[holder >= 0 ? holder : 2] + '.';
        if (pick === 1 && blocked.indexOf(0) >= 0) why += ' <b>This is the inversion</b>: medium work delays the high-priority task, which waits for low.';
      } else why = 'Nothing can run.';
      blocked.forEach(function (b) { rows[b][t] = 'b'; });
      F.push({ t: t, rows: rows.map(function (r) { return r.slice(); }), holder: holder, fin: fin.slice(), blockedH: blockedH, note: 't = ' + t + ': ' + why });
    }
    var last = F[F.length - 1];
    last.note += ' H arrived at ' + hArr + ' and finished at <b>' + fin[0] + '</b>: a response time of ' + (fin[0] - hArr) + ' ticks, ' + blockedH + ' of them blocked.';
    return F;
  }

  function draw(f, i, frames) {
    var T = frames[frames.length - 1].t + 1, RH = 28, Y0 = 18, H = Y0 + 3 * RH + 26;
    function sx(t) { return XL + (XR - XL) * t / Math.max(T, 12); }
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.textContent = '';
    for (var t = 0; t <= Math.max(T, 12); t += 2) {
      svg.appendChild(k.s('line', { class: 'p48-grid', x1: sx(t), x2: sx(t), y1: Y0 - 2, y2: Y0 + 3 * RH }));
      svg.appendChild(p48lab(k, sx(t), Y0 + 3 * RH + 12, String(t), 'mid'));
    }
    var CLS = ['p48-j5', 'p48-j2', 'p48-j3'];
    [0, 1, 2].forEach(function (r) {
      var y = Y0 + r * RH;
      svg.appendChild(p48lab(k, 4, y + RH / 2 - 2, NAMES[r], 'ink'));
      f.rows[r].forEach(function (s, tt) {
        if (!s) return;
        if (s === 'b') svg.appendChild(k.s('rect', { class: 'p48-box dash bad', x: sx(tt) + 1, y: y + 4, width: sx(tt + 1) - sx(tt) - 2, height: RH - 12 }));
        else {
          svg.appendChild(k.s('rect', { class: 'p48-bar ' + CLS[r], x: sx(tt) + 0.5, y: y + 4, width: sx(tt + 1) - sx(tt) - 1, height: RH - 12 }));
          if (s === 'L') svg.appendChild(k.s('rect', { class: 'p48-cur', x: sx(tt) + 2, y: y + 6, width: Math.max(1, sx(tt + 1) - sx(tt) - 4), height: RH - 16 }));
        }
      });
    });
    svg.appendChild(k.s('line', { class: 'p48-cur', x1: sx(f.t + 1), x2: sx(f.t + 1), y1: Y0 - 6, y2: Y0 + 3 * RH + 2 }));
    vars.set({ t: f.t, 'lock held by': f.holder < 0 ? 'nobody' : 'HML'[f.holder], 'H blocked': f.blockedH + ' ticks', 'H done at': f.fin[0] < 0 ? '–' : f.fin[0] });
  }

  var seg = k.seg([['none', 'No protocol'], ['inherit', 'Priority inheritance'], ['ceiling', 'Priority ceiling']], proto, function (v) { proto = v; refresh(); },
    { name: 'Lock protocol', help: '<b>No protocol</b>: L holds the lock at low priority, so M preempts it and H waits for M too. <b>Priority inheritance</b>: once H blocks on the lock, L runs at H\'s priority until it releases it. <b>Priority ceiling</b>: L runs at H\'s priority from the moment it takes the lock, so M never gets in.' });
  var sM = k.slider({ label: 'M\u2019s work', name: 'M\u2019s work', min: 0, max: 12, value: mLen, width: 140, fmt: function (v) { return v + ' ticks'; }, on: function (v) { mLen = v; refresh(); },
    help: 'How long the medium task runs. M never touches the lock, yet with no protocol "H blocked" grows by one tick for each tick of M: the inversion is unbounded. With inheritance or ceiling the slider no longer changes H\'s wait.' });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(sM));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([[null, 'running (framed = holding the lock)'], ['bad', 'blocked on the lock']]));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], draw: draw, interval: 900 });
  function refresh() { player.set(build()); }
  refresh();
});

/* ------------------------------------------------------------------
   4. Pod placement (two-dimensional bin packing)
   ------------------------------------------------------------------ */
function p48parsePods(str) {
  var parts = String(str).split(/[\s,]+/).filter(Boolean);
  if (!parts.length || parts.length > 10) return null;
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var m = /^(\d+)\/(\d+)$/.exec(parts[i]);
    if (!m) return null;
    var c = +m[1], g = +m[2];
    if (c < 1 || c > 8 || g < 1 || g > 16) return null;
    out.push({ cpu: c, mem: g });
  }
  return out;
}
function p48maxPlaceable(pods, nodes, C, M) {
  var sorted = pods.slice().sort(function (a, b) { return Math.max(b.cpu / C, b.mem / M) - Math.max(a.cpu / C, a.mem / M); });
  var uc = [], um = [], best = 0;
  for (var i = 0; i < nodes; i++) { uc.push(0); um.push(0); }
  (function go(i, placed) {
    if (placed + sorted.length - i <= best) return;
    if (i === sorted.length) { best = placed; return; }
    var p = sorted[i], triedEmpty = false;
    for (var n = 0; n < nodes; n++) {
      var empty = !uc[n] && !um[n];
      if (empty && triedEmpty) continue;
      if (uc[n] + p.cpu > C || um[n] + p.mem > M) continue;
      if (empty) triedEmpty = true;
      uc[n] += p.cpu; um[n] += p.mem; go(i + 1, placed + 1); uc[n] -= p.cpu; um[n] -= p.mem;
    }
    go(i + 1, placed);
  })(0, 0);
  return best;
}

DSA.viz('p48-pack', function (body, k) {
  var NARROW = p48narrow(), W = NARROW ? 340 : 440, C = 8, M = 16;
  var pods = p48parsePods('2/4 2/4 2/4 1/2 1/2 1/2 6/12'), rule = 'worst', nodes = 3;
  var NAMES = { ff: 'First fit', ffd: 'First fit decreasing', best: 'Best fit (MostAllocated)', worst: 'Worst fit (LeastAllocated)' };
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 200', role: 'img', 'aria-label': 'nodes drawn as squares, CPU across and memory up; pods stack from the corner' });
  var vars = k.vars();
  var chips = k.h('div', { class: 'p48-chips' });

  function dom(p) { return Math.max(p.cpu / C, p.mem / M); }
  function build() {
    var order = pods.map(function (p, i) { return i; });
    if (rule === 'ffd') order.sort(function (a, b) { return dom(pods[b]) - dom(pods[a]) || a - b; });
    var uc = [], um = [], placed = [], where = pods.map(function () { return null; }), F = [];
    for (var n = 0; n < nodes; n++) { uc.push(0); um.push(0); placed.push([]); }
    function snap(cur, scores, fit, note) { F.push({ cur: cur, uc: uc.slice(), um: um.slice(), placed: placed.map(function (a) { return a.slice(); }), where: where.slice(), scores: scores, fit: fit, note: note }); }
    snap(-1, null, null, 'Each square is a node with ' + C + ' CPU across and ' + M + ' GB of memory up. A pod is a box of its CPU \u00d7 memory request; pods on a node stack from the bottom-left corner, so the free space is the dashed box at the top right. Rule: <b>' + NAMES[rule] + '</b>.' + (rule === 'ffd' ? ' Pods are first sorted by their largest share of a node.' : ''));
    order.forEach(function (i) {
      var p = pods[i], fit = [], scores = [], chosen = -1, bestS = -Infinity;
      for (var n = 0; n < nodes; n++) {
        var ok = uc[n] + p.cpu <= C && um[n] + p.mem <= M;
        fit.push(ok);
        if (!ok) { scores.push(null); continue; }
        var cu = 100 * (uc[n] + p.cpu) / C, mu = 100 * (um[n] + p.mem) / M;
        var s = rule === 'best' ? (cu + mu) / 2 : rule === 'worst' ? ((100 - cu) + (100 - mu)) / 2 : null;
        scores.push(s == null ? null : Math.round(s));
        if (rule === 'ff' || rule === 'ffd') { if (chosen < 0) chosen = n; }
        else if (s > bestS) { bestS = s; chosen = n; }
      }
      var name = 'P' + (i + 1) + ' (' + p.cpu + ' CPU, ' + p.mem + ' GB)';
      var nfit = fit.filter(Boolean).length, note;
      if (chosen < 0) {
        var fc = 0, fm = 0; for (var q = 0; q < nodes; q++) { fc += C - uc[q]; fm += M - um[q]; }
        note = name + ' fits on <b>no node</b>, so it stays <b>Pending</b>.' + (fc >= p.cpu && fm >= p.mem ? ' The cluster has ' + fc + ' CPU and ' + fm + ' GB free in total, enough for it, but split across nodes: that is <b>fragmentation</b>.' : ' The whole cluster has only ' + fc + ' CPU and ' + fm + ' GB free.');
      } else {
        note = name + ': ' + nfit + ' of ' + nodes + ' nodes pass the filter. ' +
          (rule === 'ff' || rule === 'ffd' ? 'First fit takes the first one, <b>node ' + (chosen + 1) + '</b>.'
            : 'Scores (average % ' + (rule === 'best' ? 'used' : 'free') + ' after placing): ' + scores.map(function (s, j) { return s == null ? null : 'node ' + (j + 1) + ' = ' + s; }).filter(Boolean).join(', ') + '. Highest wins: <b>node ' + (chosen + 1) + '</b>.');
        uc[chosen] += p.cpu; um[chosen] += p.mem; placed[chosen].push(i);
      }
      where[i] = chosen;
      snap(i, scores, fit, note);
    });
    var pending = where.filter(function (w) { return w < 0; }).length, opt = p48maxPlaceable(pods, nodes, C, M);
    var used = placed.filter(function (a) { return a.length; }).length;
    F.push({ cur: -1, uc: uc.slice(), um: um.slice(), placed: placed, where: where, scores: null, fit: null, final: true,
      note: NAMES[rule] + ' placed <b>' + (pods.length - pending) + ' of ' + pods.length + '</b> pods on ' + used + ' node' + (used === 1 ? '' : 's') + '. A search over every placement fits at most <b>' + opt + '</b>' + (opt > pods.length - pending ? ', so this rule left ' + (opt - pods.length + pending) + ' pod' + (opt - pods.length + pending > 1 ? 's' : '') + ' Pending that a better placement would run.' : ': this rule did as well as possible here.') });
    return F;
  }

  function draw(f) {
    var cols = NARROW && nodes > 2 ? 2 : nodes, rowsN = Math.ceil(nodes / cols), gap = 14;
    var S = Math.min(NARROW ? 130 : 120, (W - 16 - gap * (cols - 1)) / cols), cellH = S + 46, H = rowsN * cellH + 6;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.textContent = '';
    var x00 = (W - (cols * S + (cols - 1) * gap)) / 2;
    for (var n = 0; n < nodes; n++) {
      var cx = x00 + (n % cols) * (S + gap), cy = Math.floor(n / cols) * cellH + 24;
      var fx = S / C, fy = S / M;
      var hot = f.cur >= 0 && f.where[f.cur] === n, cls = 'p48-box empty' + (f.fit && !f.fit[n] ? ' bad' : hot ? ' hot' : '');
      svg.appendChild(k.s('rect', { class: cls, x: cx, y: cy, width: S, height: S, rx: 3 }));
      var label = 'node ' + (n + 1) + (f.scores && f.scores[n] != null ? ' \u00b7 ' + f.scores[n] : f.fit && !f.fit[n] ? ' \u00b7 no fit' : '');
      svg.appendChild(p48lab(k, cx + S / 2, cy - 10, label, 'mid ' + (f.fit && !f.fit[n] ? 'bad' : hot ? 'acc' : 'ink')));
      var ac = 0, am = 0;
      f.placed[n].forEach(function (pi) {
        var p = pods[pi];
        var r = k.s('rect', { class: 'p48-box p48-j' + (pi % 6), x: cx + ac * fx, y: cy + S - (am + p.mem) * fy, width: p.cpu * fx, height: p.mem * fy });
        svg.appendChild(r);
        if (p.cpu * fx >= 26 && p.mem * fy >= 16) svg.appendChild(p48lab(k, cx + (ac + p.cpu / 2) * fx, cy + S - (am + p.mem / 2) * fy, 'P' + (pi + 1), 'mid ink'));
        ac += p.cpu; am += p.mem;
      });
      var freeC = C - f.uc[n], freeM = M - f.um[n];
      var stranded = (freeC === 0) !== (freeM === 0) || (freeC > 0 && freeM > 0 && (freeC / C > 3 * freeM / M || freeM / M > 3 * freeC / C));
      if (freeC > 0 && freeM > 0) svg.appendChild(k.s('rect', { class: 'p48-free' + (stranded ? ' stranded' : ''), x: cx + ac * fx + 1, y: cy + 1, width: freeC * fx - 2, height: freeM * fy - 2 }));
      svg.appendChild(p48lab(k, cx + S / 2, cy + S + 13, 'free ' + freeC + ' CPU, ' + freeM + ' GB', 'mid' + (stranded ? ' bad' : '')));
    }
    var pend = [], wait = [];
    pods.forEach(function (p, i) { if (f.where[i] === -1) pend.push(i); else if (f.where[i] == null) wait.push(i); });
    chips.innerHTML = '<span>' + (wait.length ? 'to place:' : '') + '</span>' + wait.map(function (i) { return '<span class="c p48-j' + (i % 6) + '">P' + (i + 1) + ' ' + pods[i].cpu + '/' + pods[i].mem + '</span>'; }).join('') +
      (pend.length ? '<span>Pending:</span>' + pend.map(function (i) { return '<span class="c bad p48-j' + (i % 6) + '">P' + (i + 1) + ' ' + pods[i].cpu + '/' + pods[i].mem + '</span>'; }).join('') : '');
    var tc = 0, tm = 0; for (var q = 0; q < nodes; q++) { tc += C - f.uc[q]; tm += M - f.um[q]; }
    vars.set({ placed: pods.length - pend.length - wait.length, pending: pend.length, 'free CPU (all nodes)': tc, 'free GB (all nodes)': tm });
  }

  var inp = k.input({ label: 'Pods as cpu/memGB', name: 'Pods', value: '2/4 2/4 2/4 1/2 1/2 1/2 6/12', width: 220,
    help: 'Each pod as CPU/GB, placed in the order typed. A pod fits on a node only if both its CPU and its memory fit, so a node can be full on memory with CPU to spare.', on: function (v) {
    var a = p48parsePods(v); inp.bad(!a); if (!a) return; pods = a; refresh();
  } });
  var sN = k.slider({ label: 'Nodes (8 CPU, 16 GB)', name: 'Nodes', min: 1, max: 4, value: nodes, width: 150, on: function (v) { nodes = v; refresh(); },
    help: 'How many identical nodes there are. With fewer nodes the placement rule matters more: a bad rule leaves a pod Pending while the free space, split across nodes, would hold it.' });
  var seg = k.seg([['ff', 'First fit'], ['ffd', 'FFD'], ['best', 'Best (MostAllocated)'], ['worst', 'Worst (LeastAllocated)']], rule, function (v) { rule = v; refresh(); },
    { name: 'Placement rule', help: '<b>First fit</b>: the first node with room. <b>FFD</b>: the same, after sorting pods biggest first. <b>Best (MostAllocated)</b>: the fullest node that fits, which keeps other nodes empty for big pods. <b>Worst (LeastAllocated)</b>: the emptiest node, which spreads load but leaves every node half full.' });
  body.appendChild(k.tools(inp, sN));
  body.appendChild(k.tools(seg));
  body.appendChild(k.stage(svg));
  body.appendChild(chips);
  body.appendChild(vars.el);
  var player = k.player({ frames: [], draw: draw, interval: 1300 });
  function refresh() { player.set(build()); }
  refresh();
});

/* ------------------------------------------------------------------
   5. Dominant Resource Fairness
   ------------------------------------------------------------------ */
DSA.viz('p48-drf', function (body, k) {
  var NARROW = p48narrow(), W = NARROW ? 340 : 440;
  var cap = [9, 18], users = [[1, 4], [3, 1], null];   // the paper's cluster; no third user
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 200', role: 'img', 'aria-label': 'cluster CPU and memory bars split between users, and each user\u2019s dominant share' });
  var vars = k.vars();

  function fr(n, d) { return Math.round(n / d * 100) + '%'; }
  function build() {
    var U = users.map(function (u, i) { return u ? i : -1; }).filter(function (i) { return i >= 0; });
    var tasks = [0, 0, 0], used = [0, 0], blocked = [false, false, false], F = [];
    function dsh(u) { return Math.max(tasks[u] * users[u][0] / cap[0], tasks[u] * users[u][1] / cap[1]); }
    function domRes(u) { return users[u][0] / cap[0] >= users[u][1] / cap[1] ? 0 : 1; }
    function snap(pick, note) { F.push({ tasks: tasks.slice(), used: used.slice(), blocked: blocked.slice(), pick: pick, shares: [0, 1, 2].map(function (u) { return users[u] ? dsh(u) : 0; }), note: note, U: U }); }
    snap(-1, 'Cluster: ' + cap[0] + ' CPU and ' + cap[1] + ' GB. ' + U.map(function (u) { return 'User ' + 'ABC'[u] + ' needs \u27e8' + users[u][0] + ' CPU, ' + users[u][1] + ' GB\u27e9 per task, so its dominant resource is ' + (domRes(u) ? 'memory' : 'CPU'); }).join('; ') + '. DRF repeatedly gives one task to the user with the <b>smallest dominant share</b>.');
    for (var guard = 0; guard < 200; guard++) {
      var pick = -1;
      U.forEach(function (u) { if (!blocked[u] && (pick < 0 || dsh(u) < dsh(pick) - 1e-12)) pick = u; });
      if (pick < 0) break;
      var before = U.map(function (u) { return 'ABC'[u] + ' ' + fr(dsh(u) * 1000, 1000); }).join(', ');
      if (used[0] + users[pick][0] > cap[0] || used[1] + users[pick][1] > cap[1]) {
        blocked[pick] = true;
        snap(pick, 'Dominant shares: ' + before + '. ' + 'ABC'[pick] + ' is lowest, but its next task needs ' + users[pick][0] + ' CPU and ' + users[pick][1] + ' GB and only ' + (cap[0] - used[0]) + ' CPU and ' + (cap[1] - used[1]) + ' GB are left. ' + 'ABC'[pick] + ' is <b>skipped</b> from now on.');
        continue;
      }
      used[0] += users[pick][0]; used[1] += users[pick][1]; tasks[pick]++;
      snap(pick, 'Dominant shares: ' + before + '. <b>' + 'ABC'[pick] + '</b> is lowest, so it gets a task (now ' + tasks[pick] + '). Its ' + (domRes(pick) ? 'memory' : 'CPU') + ' share becomes ' + (domRes(pick) ? tasks[pick] * users[pick][1] + '/' + cap[1] : tasks[pick] * users[pick][0] + '/' + cap[0]) + ' = <b>' + fr(dsh(pick) * 1000, 1000) + '</b>.');
    }
    var L = F[F.length - 1];
    L.note += ' <b>Result</b>: ' + U.map(function (u) { var eq = Math.floor(Math.min(cap[0] / U.length / users[u][0], cap[1] / U.length / users[u][1]) + 1e-9); return 'ABC'[u] + ' runs ' + tasks[u] + ' task' + (tasks[u] === 1 ? '' : 's') + ' (a 1/' + U.length + ' slice of each resource would give ' + eq + ')'; }).join('; ') + '. Free: ' + (cap[0] - used[0]) + ' CPU, ' + (cap[1] - used[1]) + ' GB.';
    return F;
  }

  function draw(f) {
    var U = f.U, XL = 64, XR = W - 10, BW = XR - XL, H = 122 + U.length * 34 + 4;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.textContent = '';
    ['CPU', 'memory'].forEach(function (name, r) {
      var y = 6 + r * 48;
      svg.appendChild(p48lab(k, 4, y + 12, name, 'ink'));
      svg.appendChild(k.s('rect', { class: 'p48-box empty', x: XL, y: y, width: BW, height: 24, rx: 4 }));
      var x = XL;
      U.forEach(function (u) {
        var w = BW * f.tasks[u] * users[u][r] / cap[r];
        if (w > 0) {
          svg.appendChild(k.s('rect', { class: 'p48-box p48-j' + u, x: x, y: y, width: w, height: 24 }));
          if (w > 30) svg.appendChild(p48lab(k, x + w / 2, y + 12, 'ABC'[u] + ' ' + f.tasks[u] * users[u][r], 'mid ink'));
          x += w;
        }
      });
      svg.appendChild(p48lab(k, XR, y + 34, f.used[r] + ' of ' + cap[r] + (r ? ' GB' : ' CPU') + ' used', 'end'));
    });
    var Y = 122;
    svg.appendChild(k.s('text', { class: 'p48-ttl', x: 4, y: Y - 13, text: 'dominant share = max(CPU share, memory share)' }));
    U.forEach(function (u, j) {
      var y = Y + j * 34;
      svg.appendChild(p48lab(k, 4, y + 11, 'user ' + 'ABC'[u], f.pick === u ? 'acc' : 'ink'));
      svg.appendChild(k.s('rect', { class: 'p48-box empty' + (f.pick === u ? ' hot' : ''), x: XL, y: y, width: BW, height: 22, rx: 4 }));
      var w = BW * f.shares[u];
      if (w > 0) svg.appendChild(k.s('rect', { class: 'p48-box p48-j' + u, x: XL, y: y, width: w, height: 22, rx: 4 }));
      svg.appendChild(p48lab(k, XL + Math.max(w, 0) + 6 > XR - 90 ? XR - 4 : XL + w + 6, y + 11, Math.round(f.shares[u] * 100) + '%' + (f.blocked[u] ? ' (no room)' : ''), (XL + w + 6 > XR - 90 ? 'end ' : '') + (f.blocked[u] ? 'bad' : 'ink')));
    });
    var v = {}; U.forEach(function (u) { v['tasks ' + 'ABC'[u]] = f.tasks[u]; }); v['free'] = (cap[0] - f.used[0]) + ' CPU, ' + (cap[1] - f.used[1]) + ' GB';
    vars.set(v);
  }

  function vec(label, i, val, help) {
    var f = k.input({ label: label, name: 'User ' + 'AB'[i] + ' task', value: val, width: 110, help: help, on: function (v) {
      var m = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(v);
      var ok = m && +m[1] >= 1 && +m[1] <= 8 && +m[2] >= 1 && +m[2] <= 16;
      f.bad(!ok); if (!ok) return;
      users[i] = [+m[1], +m[2]]; refresh();
    } });
    return f;
  }
  body.appendChild(k.tools(
    vec('User A task cpu/GB', 0, '1/4', 'What one of A\'s tasks needs, as CPU/GB (1 to 8 CPU, 1 to 16 GB), on a cluster of 9 CPU and 18 GB. Its dominant resource is the one it takes the larger share of: 1/4 is 11% of the CPU but 22% of the memory, so A is memory-heavy.'),
    vec('User B task', 1, '3/1', 'What one of B\'s tasks needs. Make B the same as A, say <code>1/4</code>, and DRF alternates between them and splits the cluster evenly; make it different and each ends with the same share of its own dominant resource.')));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], draw: draw, interval: 1300 });
  function refresh() { player.set(build()); }
  refresh();
});

/* ------------------------------------------------------------------
   6. List scheduling of a build DAG on m workers
   ------------------------------------------------------------------ */
DSA.viz('p48-dag', function (body, k) {
  var NARROW = p48narrow(), W = NARROW ? 340 : 440;
  var TASKS = ['compile core', 'compile api', 'compile web', 'core tests', 'integration tests', 'lint', 'docs', 'package'];
  var EDGES = [[0, 1], [0, 2], [0, 3], [1, 4], [2, 4], [3, 7], [4, 7]];
  var POS = [[40, 95], [140, 35], [140, 105], [140, 175], [260, 70], [260, 180], [380, 185], [380, 120]];
  var dur = [3, 2, 2, 4, 6, 1, 2, 2], m = 2, rule = 'cp';
  function px(x) { return NARROW ? 26 + (x - 40) * (288 / 340) : x; }
  var g = k.graph({ w: W, h: 210, r: 18, directed: true, label: 'build tasks and their dependencies',
    nodes: POS.map(function (p, i) { return { id: P48L[i], x: px(p[0]), y: p[1] }; }),
    edges: EDGES.map(function (e) { return [P48L[e[0]], P48L[e[1]]]; }) });
  var gantt = k.s('svg', { viewBox: '0 0 ' + W + ' 100', role: 'img', 'aria-label': 'which worker runs which task over time' });
  var vars = k.vars();
  var key = k.h('div', { class: 'p48-out' });

  function bottom() {
    var bl = [];
    for (var v = 7; v >= 0; v--) {
      var b = 0; EDGES.forEach(function (e) { if (e[0] === v) b = Math.max(b, bl[e[1]]); });
      bl[v] = dur[v] + b;
    }
    return bl;
  }
  function build() {
    var bl = bottom(), n = 8, waiting = [], start = [], worker = [], F = [];
    for (var i = 0; i < n; i++) { waiting.push(0); start.push(-1); worker.push(-1); }
    EDGES.forEach(function (e) { waiting[e[1]]++; });
    var cmp = rule === 'cp' ? function (a, b) { return bl[b] - bl[a] || a - b; } : rule === 'spt' ? function (a, b) { return dur[a] - dur[b] || a - b; } : function (a, b) { return a - b; };
    var ready = [], running = [], free = [], t = 0, done = 0, fin = [];
    for (var w = 0; w < m; w++) free.push(w);
    for (i = 0; i < n; i++) if (!waiting[i]) ready.push(i);
    var cp = Math.max.apply(null, bl), work = dur.reduce(function (a, b) { return a + b; }, 0);
    function snap(note) { F.push({ t: t, start: start.slice(), worker: worker.slice(), fin: fin.slice(), ready: ready.slice(), note: note }); }
    snap('Badges show each task\u2019s length. The highlighted chain is the <b>critical path</b> (' + cp + ' time units): no number of workers can finish sooner. Total work is ' + work + ', so ' + m + ' worker' + (m > 1 ? 's' : '') + ' need at least ' + Math.ceil(work / m) + '.');
    while (done < n) {
      ready.sort(cmp);
      var started = [];
      while (free.length && ready.length) {
        var v = ready.shift(), wk = free.shift();
        start[v] = t; worker[v] = wk; running.push([t + dur[v], v, wk]); started.push(v);
      }
      if (started.length) snap('t = ' + t + ': ' + started.map(function (v) { return '<b>' + P48L[v] + '</b> (' + TASKS[v] + ', ' + dur[v] + (rule === 'cp' ? ', path to the end ' + bl[v] : '') + ')'; }).join(' and ') + ' start' + (started.length > 1 ? '' : 's') + (ready.length ? '; ' + ready.map(function (x) { return P48L[x]; }).join(', ') + ' must wait for a free worker' : '') + (free.length ? '; ' + free.length + ' worker' + (free.length > 1 ? 's' : '') + ' idle: nothing else is ready' : '') + '.');
      running.sort(function (a, b) { return a[0] - b[0]; });
      t = running[0][0];
      var ended = [];
      while (running.length && running[0][0] === t) {
        var r = running.shift(); free.push(r[2]); free.sort(); done++; fin.push(r[1]); ended.push(r[1]);
        EDGES.forEach(function (e) { if (e[0] === r[1] && --waiting[e[1]] === 0) ready.push(e[1]); });
      }
      if (done === n) break;
    }
    var mk = t, lb = Math.max(cp, Math.ceil(work / m)), gb = work / m + (1 - 1 / m) * cp;
    snap('All done at <b>' + mk + '</b>. Lower bound max(critical path ' + cp + ', work/m ' + Math.ceil(work / m) + ') = ' + lb + (mk === lb ? ': this schedule is <b>optimal</b>.' : ': this schedule is ' + (mk - lb) + ' over it.') + ' Graham: any list schedule finishes by work/m + (1 \u2212 1/m) \u00d7 critical path = ' + (Math.round(gb * 10) / 10) + '.');
    return { F: F, bl: bl, cp: cp };
  }
  var res;
  function draw(f) {
    var bl = res.bl, cpSet = {};
    // critical path: follow max bottom level from the start
    var v = bl.indexOf(res.cp), path = [v];
    while (v >= 0) {
      var nx = -1; EDGES.forEach(function (e) { if (e[0] === v && bl[e[1]] === bl[v] - dur[v]) nx = nx < 0 ? e[1] : nx; });
      if (nx >= 0) path.push(nx); v = nx;
    }
    for (var i = 0; i + 1 < path.length; i++) cpSet[P48L[path[i]] + '-' + P48L[path[i + 1]]] = 'path';
    var node = {}, badge = {};
    for (i = 0; i < 8; i++) {
      var s = f.start[i], st = f.fin.indexOf(i) >= 0 ? 'done' : s >= 0 ? 'active' : f.ready.indexOf(i) >= 0 ? 'frontier' : null;
      node[P48L[i]] = st; badge[P48L[i]] = String(dur[i]);
    }
    g.set({ node: node, edge: cpSet, badge: badge });
    var T = res.F[res.F.length - 1].t, XL = 34, XR = W - 8, RH = 26, H = m * RH + 30;
    function sx(t) { return XL + (XR - XL) * t / Math.max(T, 1); }
    gantt.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    gantt.textContent = '';
    var stepT = T > 16 ? 4 : 2;
    for (var t = 0; t <= T; t += stepT) {
      gantt.appendChild(k.s('line', { class: 'p48-grid', x1: sx(t), x2: sx(t), y1: 2, y2: m * RH + 4 }));
      gantt.appendChild(p48lab(k, sx(t), m * RH + 16, String(t), 'mid'));
    }
    for (var w = 0; w < m; w++) gantt.appendChild(p48lab(k, 4, 4 + w * RH + RH / 2, 'w' + (w + 1), 'ink'));
    for (i = 0; i < 8; i++) {
      if (f.start[i] < 0) continue;
      var x1 = sx(f.start[i]), x2 = sx(f.start[i] + dur[i]), y = 4 + f.worker[i] * RH;
      gantt.appendChild(k.s('rect', { class: 'p48-box ' + (path.indexOf(i) >= 0 ? 'p48-j4' : 'p48-j0') + (f.fin.indexOf(i) >= 0 ? '' : ' hot'), x: x1 + 1, y: y + 2, width: Math.max(2, x2 - x1 - 2), height: RH - 6, rx: 3 }));
      if (x2 - x1 > 14) gantt.appendChild(p48lab(k, (x1 + x2) / 2, y + RH / 2 - 1, P48L[i], 'mid ink'));
    }
    gantt.appendChild(k.s('line', { class: 'p48-cur', x1: sx(f.t), x2: sx(f.t), y1: 0, y2: m * RH + 6 }));
    vars.set({ t: f.t, ready: f.ready.map(function (x) { return P48L[x]; }).join(' ') || '–', 'critical path': res.cp, workers: m });
  }
  var inp = k.input({ label: 'Lengths of A to H', name: 'Lengths', value: dur.join(' '), width: 170,
    help: 'Eight numbers, 1 to 9: how long each step takes. The critical path (the longest dependent chain) is recomputed, and no schedule can finish before it. Make A 9 long, as in <code>9 2 2 4 6 1 2 2</code>, and the critical path grows from 13 to 19, because A starts the longest chain.', on: function (v) {
    var a = k.ints(v, { min: 1, max: 9, minLen: 8, maxLen: 8 }); inp.bad(!a); if (!a) return; dur = a; refresh();
  } });
  var sM = k.slider({ label: 'Workers', min: 1, max: 4, value: m, width: 130, on: function (v) { m = v; refresh(); },
    help: 'How many build agents run steps in parallel. The end time can never beat the larger of two bounds: the critical path (13) and total work / workers. 1 worker takes the total work, 22; from 2 workers on, the critical path is the limit.' });
  var seg = k.seg([['cp', 'Longest path first'], ['spt', 'Shortest task first'], ['abc', 'Alphabetical']], rule, function (v) { rule = v; refresh(); },
    { name: 'Priority rule', help: 'Which ready step a free worker takes. <b>Longest path first</b> starts the steps with the most work still behind them, so the critical path never waits. <b>Shortest task first</b> clears quick steps but can start the critical chain late. <b>Alphabetical</b> ignores the graph: a baseline.' });
  key.innerHTML = TASKS.map(function (t, i) { return '<b>' + P48L[i] + '</b> ' + t; }).join(' \u00b7 ');
  body.appendChild(k.tools(inp, sM));
  body.appendChild(k.tools(seg));
  body.appendChild(k.stage(g.el));
  body.appendChild(key);
  body.appendChild(k.stage(gantt));
  body.appendChild(k.legend([['frontier', 'ready'], ['active', 'running'], ['done', 'done'], ['path', 'critical path']]));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], draw: draw, interval: 1300 });
  function refresh() { res = build(); player.set(res.F); }
  refresh();
});

/* ------------------------------------------------------------------
   7. Horizontal Pod Autoscaler control loop
   ------------------------------------------------------------------ */
function p48hpaSim(load, o) {
  var P = 15, steps = load.length, pods = [], hist = [], out = { rep: [], ready: [], events: 0, overSec: 0, podSec: 0, peak: 0 };
  for (var i = 0; i < o.start; i++) pods.push(0);
  for (var s = 0; s < steps; s++) {
    var t = s * P, L = load[s], cur = pods.length;
    var ready = pods.filter(function (r) { return r <= t; }).length;
    var rec = cur;
    if (ready > 0) {
      var util = L / (ready * o.cap), ratio = util / o.target, base = ready, skip = false;
      if (ratio > 1 && o.countStarting) { ratio = (util * ready / cur) / o.target; base = cur; if (ratio <= 1) skip = true; }
      else if (!o.countStarting) base = cur;
      if (!skip && Math.abs(ratio - 1) > o.tol) rec = Math.ceil(base * ratio - 1e-9);
    }
    rec = Math.max(o.min, Math.min(o.max, rec));
    hist.push([t, rec]);
    while (hist.length > 1 && hist[0][0] <= t - o.stab) hist.shift();
    var want = rec;
    if (rec < cur) { hist.forEach(function (h) { want = Math.max(want, h[1]); }); want = Math.min(want, cur); }
    else if (rec > cur) want = Math.min(rec, Math.max(cur + 4, cur * 2));
    if (want !== cur) out.events++;
    while (pods.length < want) pods.push(t + o.startup);
    while (pods.length > want) pods.pop();
    var rn = pods.filter(function (r) { return r <= t; }).length;
    if (L > rn * o.cap) out.overSec += P;
    out.podSec += pods.length * P;
    out.rep.push(pods.length); out.ready.push(rn); out.peak = Math.max(out.peak, pods.length);
  }
  return out;
}

DSA.viz('p48-hpa', function (body, k) {
  var NARROW = p48narrow(), W = NARROW ? 340 : 440, H = 230, XL = 30, XR = W - 8, YT = 14, YB = 194;
  var shape = 'spike', target = 60, tol = 0.1, stab = 300, startup = 60, countStarting = true, CAP = 100, STEPS = 240;   // target 60% and a 60 s pod startup are fixed
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'replicas over one hour against the load' });
  var vars = k.vars({ flash: false });
  var out = k.h('div', { class: 'p48-out' });

  function loadCurve() {
    var rnd = k.rng(48), a = [];
    function gauss() { var u = 0; for (var i = 0; i < 6; i++) u += rnd(); return u - 3; }
    for (var s = 0; s < STEPS; s++) {
      var min = s * 15 / 60, base;
      if (shape === 'spike') base = min >= 10 && min < 25 ? 1500 : 400;
      else if (shape === 'noisy') base = 900;
      else base = 300 + 900 * (0.5 - 0.5 * Math.cos(2 * Math.PI * min / 60));
      var noise = shape === 'noisy' ? 0.15 : 0.04;
      a.push(Math.max(20, base * (1 + noise * gauss() / 1.0)));
    }
    return a;
  }
  function render() {
    var load = loadCurve();
    var r = p48hpaSim(load, { cap: CAP, target: target / 100, tol: tol, stab: stab, startup: startup, min: 2, max: 40, start: 4, countStarting: countStarting });
    var ideal = load.map(function (L) { return L / (CAP * target / 100); });
    var top = Math.max(10, Math.ceil(Math.max(r.peak, Math.max.apply(null, ideal)) / 5) * 5);
    function sx(s) { return XL + (XR - XL) * s / (STEPS - 1); }
    function sy(v) { return YB - (YB - YT) * Math.min(v, top) / top; }
    svg.textContent = '';
    for (var v = 0; v <= top; v += top > 20 ? 10 : 5) {
      svg.appendChild(k.s('line', { class: 'p48-grid', x1: XL, x2: XR, y1: sy(v), y2: sy(v) }));
      svg.appendChild(p48lab(k, XL - 5, sy(v), String(v), 'end'));
    }
    for (var mm = 0; mm <= 60; mm += 15) svg.appendChild(p48lab(k, sx(mm * 4 === 240 ? 239 : mm * 4), YB + 14, mm + ' min', mm === 0 ? '' : mm === 60 ? 'end' : 'mid'));
    // overload shading: load above what ready pods can serve
    for (var s = 0; s < STEPS; s++) if (load[s] > r.ready[s] * CAP) svg.appendChild(k.s('rect', { class: 'p48-over', x: sx(s), y: YT, width: Math.max(1.5, sx(1) - sx(0)), height: YB - YT }));
    function path(arr, step) {
      var d = '';
      arr.forEach(function (val, j) { var x = sx(j), y = sy(val); d += j ? (step ? ' H' + x + ' V' + y : ' L' + x + ',' + y) : 'M' + x + ',' + y; });
      return d;
    }
    svg.appendChild(k.s('path', { class: 'p48-line ideal', d: path(ideal, false) }));
    svg.appendChild(k.s('path', { class: 'p48-line ready', d: path(r.ready, true) }));
    svg.appendChild(k.s('path', { class: 'p48-line rep', d: path(r.rep, true) }));
    svg.appendChild(p48lab(k, XL, 6, 'pods', ''));
    vars.set({ 'scaling changes': r.events, 'overloaded': (r.overSec / 60).toFixed(1) + ' min', 'pod-hours': (r.podSec / 3600).toFixed(1), 'peak pods': r.peak });
    out.innerHTML = 'Each pod serves ' + CAP + ' req/s at 100% CPU; the target keeps it at ' + target + '%. Every 15 s: desired = ceil(current \u00d7 utilization / ' + target + '%), skipped within \u00b1' + Math.round(tol * 100) + '%. ' +
      (r.events > 40 ? '<span class="bad">The replica count is flapping: ' + r.events + ' changes in an hour.</span>' : r.overSec > 300 ? '<span class="bad">Load exceeded ready capacity for ' + (r.overSec / 60).toFixed(1) + ' minutes (red bands): requests queue and p99 latency climbs.</span>' : '<span class="ok">Stable: ' + r.events + ' changes, ' + (r.overSec / 60).toFixed(1) + ' minutes overloaded.</span>');
  }
  var segL = k.seg([['spike', 'Spike'], ['noisy', 'Noisy steady'], ['wave', 'Slow wave']], shape, function (v) { shape = v; render(); },
    { name: 'Load', help: 'The traffic over the hour. <b>Spike</b>: a jump from 400 to 1,500 req/s for 15 minutes, which tests delay. <b>Noisy steady</b>: 900 req/s with ±15% noise, which tests flapping. <b>Slow wave</b>: a smooth rise and fall that a good loop just follows.' });
  var segC = k.seg([[true, 'Starting pods count as idle (HPA)'], [false, 'Ignore starting pods (naive)']], countStarting, function (v) { countStarting = v; render(); },
    { name: 'Starting pods', help: 'A new pod takes 60 s to start. The <b>HPA</b> counts starting pods as idle when it scales up, so it does not ask again for pods that are already coming. The <b>naive</b> loop sees only the busy ready pods for that minute, keeps adding, and on the Spike overshoots to the maximum of 40.' });
  var sTol = k.slider({ label: 'Tolerance', min: 0, max: 0.3, step: 0.05, value: tol, width: 140, fmt: function (v) { return '\u00b1' + Math.round(v * 100) + '%'; }, on: function (v) { tol = v; render(); },
    help: 'The loop skips any change while CPU is within this band of the 60% target. Set it to 0 on Noisy steady and "scaling changes" jumps from 5 to 15, because every wobble now counts.' });
  var sS = k.slider({ label: 'Scale-down window', min: 0, max: 600, step: 30, value: stab, width: 140, fmt: function (v) { return v + ' s'; }, on: function (v) { stab = v; render(); },
    help: 'Before removing pods the loop uses the highest recommendation of this many past seconds. A long window keeps pods after a spike (more pod-hours); 0 lets every dip remove pods at once, so on Noisy steady the count flaps nearly every 15 s.' });
  body.appendChild(k.tools(segL));
  body.appendChild(k.tools(sTol, sS));
  body.appendChild(k.tools(segC));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['active', 'replicas'], ['done', 'ready pods'], [null, 'pods needed at target (dashed)'], ['bad', 'overloaded']]));
  body.appendChild(vars.el);
  body.appendChild(out);
  render();
});
