/* Widgets for pages/40-concurrent-structures.html
   p40-race     two threads running count++ step by step: plain, synchronized and AtomicInteger (CAS retry);
                the reader picks which thread moves; "every order" enumerates all interleavings (hands-on)
   p40-contend  a live simulation of 1 to 16 threads (1 tick of other work each) incrementing one counter: synchronized, AtomicLong (CAS loop)
                and LongAdder (striped cells that grow under contention); throughput and wasted-work meters (trade-off)
   p40-aba      the ABA problem on a Treiber stack, replayed: reused node, fresh node (Java GC), stamped reference (played)
   p40-msq      Michael-Scott queue: two producers and a consumer under a schedule; tail lag and helping (played)
   p40-chm      ConcurrentHashMap on the reader's keys: CAS into empty bins, lock on bin heads, resize with
                forwarding nodes from the top bin down, a second thread helping (played, own input)
   p40-pool     ThreadPoolExecutor with core 2, max 4 and a choice of queue; submit tasks and watch threads start, queue and reject (live)
   p40-ring     a Disruptor-style ring buffer of 16 slots with producer and consumer sequences; rates, back-pressure (live)
   p40-steal    work stealing: fork/join split of a range over 2 to 4 workers' deques; thieves take from the bottom (played) */
(function () {
  'use strict';

  function css() {
    if (document.getElementById('p40-style')) return;
    var st = document.createElement('style');
    st.id = 'p40-style';
    st.textContent = [
      '.p40-t{font:600 12px var(--sans);fill:var(--text-soft)}',
      '.p40-t.ink{fill:var(--text)}',
      '.p40-t.b{font-weight:800;fill:var(--text)}',
      '.p40-c{text-anchor:middle;dominant-baseline:central}',
      '.p40-m{font:600 12px var(--mono);fill:var(--text)}',
      '.p40-m.soft{fill:var(--text-soft)}',
      '.p40-big{font:800 22px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central}',
      '.p40-box{fill:var(--bg-card);stroke:var(--border-strong);stroke-width:1.4}',
      '.p40-cell{fill:var(--f,var(--v-idle));stroke:var(--l,var(--v-idle-line));stroke-width:1.5;transition:fill .3s,stroke .3s,opacity .3s}',
      '.p40-cell.s-dim{opacity:.4}',
      '.p40-ct{font:700 12px var(--mono);fill:var(--i,var(--v-idle-ink));text-anchor:middle;dominant-baseline:central;pointer-events:none}',
      '.p40-line{fill:var(--v-active);opacity:.14}',
      '.p40-line.s-bad{fill:var(--v-bad);opacity:.22}',
      '.p40-line.s-done{fill:var(--v-done);opacity:.25}',
      '.p40-line.s-compare{fill:var(--v-compare);opacity:.3}',
      '.p40-edge{stroke:var(--svg-stroke);stroke-width:1.8;fill:none}',
      '.p40-edge.s-bad{stroke:var(--v-bad);stroke-width:2.4}',
      '.p40-edge.s-active{stroke:var(--v-active);stroke-width:2.4}',
      '.p40-edge.s-done{stroke:var(--v-done);stroke-width:2.4}',
      '.p40-edge.s-dim{opacity:.35}',
      '.p40-ah{fill:var(--svg-stroke)}',
      '.p40-ptr{font:800 12px var(--sans);fill:var(--accent-ink,var(--accent))}',
      '.p40-tag rect{fill:var(--f);stroke:var(--l);stroke-width:1.2}',
      '.p40-tag text{font:800 11.5px var(--sans);fill:var(--i);text-anchor:middle;dominant-baseline:central}',
      '.p40-log{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0 0;min-height:26px}',
      '.p40-log span{font:600 .76rem var(--mono);padding:2px 7px;border-radius:7px;background:var(--bg-inset);border:1px solid var(--border);color:var(--text-soft)}',
      '.p40-log span.t0{border-color:var(--v-active);color:var(--text)}',
      '.p40-log span.t1{border-color:var(--v-path);color:var(--text)}',
      '.p40-log span.bad{background:color-mix(in srgb,var(--v-bad) 18%,var(--bg-card))}',
      '.p40-meters{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px 14px;margin:10px 0 0}',
      '.p40-meters > div{font:600 .8rem var(--sans);color:var(--text-soft)}',
      '.p40-meters b{color:var(--text);font-family:var(--mono)}',
      '.p40-meters .viz-meter{margin-top:4px}',
      '.p40-thr{transition:fill .15s,stroke .15s}',
      '.p40-bar{fill:var(--v-done);opacity:.55}',
      '.p40-q{fill:var(--v-frontier)}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function note(k) { return k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div')); }
  function narrow() { return (window.innerWidth || 1000) < 560; }
  function stateCls(base, st) { return base + (st ? ' ' + String(st).split(/\s+/).map(function (x) { return 's-' + x; }).join(' ') : ''); }
  function tag(k, st, x, y, t) {
    var w = Math.max(22, t.length * 7.2 + 12);
    return k.s('g', { class: stateCls('p40-tag', st), transform: 'translate(' + x + ',' + y + ')' },
      k.s('rect', { x: -w / 2, y: -9, width: w, height: 18, rx: 9 }), k.s('text', { text: t }));
  }
  function arrowDefs(k, id) {
    return k.s('defs', k.s('marker', { id: id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' },
      k.s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'p40-ah' })));
  }
  function meter(k, label) {
    var val = k.h('b'), bar = k.h('div', { class: 'viz-meter' }, k.h('i'));
    var el = k.h('div', k.h('span', label + ' '), val, bar);
    return { el: el, set: function (txt, pct, color) { val.textContent = txt; bar.style.setProperty('--pct', Math.max(0, Math.min(100, pct)) + '%'); if (color) bar.style.setProperty('--mc', color); } };
  }

  /* ==================================================================
     1. Two threads, one counter: count++ step by step
     ================================================================== */
  DSA.viz('p40-race', function (body, k) {
    css();
    var PROG = {
      plain: ['r = count', 'r = r + 1', 'count = r'],
      sync: ['lock', 'r = count', 'r = r + 1', 'count = r', 'unlock'],
      atomic: ['r = count.get()', 'n = r + 1', 'CAS(r, n)?']
    };
    var mode = 'plain', S, log, msg;
    var svg = k.s('svg', { viewBox: '0 0 440 196', role: 'img', 'aria-label': 'Two threads, each with its own register, and one shared counter in memory between them' });
    var vars = k.vars(), out = note(k), logEl = k.h('div', { class: 'p40-log' });
    var seg = k.seg([['plain', 'count++'], ['sync', 'synchronized'], ['atomic', 'AtomicInteger']], mode, function (v) { mode = v; reset(); }, { name: 'Code',
      help: 'The code both threads run. <b>count++</b> is read, add, write with nothing in between, so an unlucky order loses an increment. <b>synchronized</b> blocks the second thread at <code>lock</code>. <b>AtomicInteger</b> lets the steps interleave, but its compare-and-set fails and retries when memory changed under it.' });
    var b0 = k.button('Step T1', function () { step(0); }, 'primary');
    var b1 = k.button('Step T2', function () { step(1); }, 'primary');
    var STEP_HELP = 'Each press runs one line of that thread: you are the scheduler. Press T1, T2, T1, T2, T1, T2 with <b>count++</b> and count ends at 1, because both threads read 0 before either wrote.';
    k.explain('Step T1, Step T2', STEP_HELP, b0); k.explain('Step T1, Step T2', STEP_HELP, b1);
    body.appendChild(k.tools(seg));
    body.appendChild(k.tools(b0, b1, k.button('Every order', every, null, 'Tries every order a scheduler could pick for the current code and counts how many end with count = 2. For <b>count++</b> only 2 of 20 orders are right; the other two codes are right in every order.'), k.button('Reset', reset)));
    body.appendChild(k.stage(svg));
    body.appendChild(logEl);
    body.appendChild(vars.el);
    body.appendChild(out);

    function fresh() { return { count: 0, lock: -1, th: [{ pc: 0, r: null, n: null, done: false, retries: 0 }, { pc: 0, r: null, n: null, done: false, retries: 0 }] }; }
    function reset() { S = fresh(); log = []; msg = null; draw(); }
    function name(t) { return 'T' + (t + 1); }
    /* one atomic step of thread t on state s; returns { text, blocked, bad } */
    function exec(s, t) {
      var th = s.th[t], op = PROG[mode][th.pc], o = name(t), other = name(1 - t);
      if (th.done) return { text: o + ' has finished.', idle: true };
      if (op === 'lock') {
        if (s.lock !== -1 && s.lock !== t) return { blocked: true, text: o + ' tries to enter the synchronized block, but ' + other + ' holds the lock. ' + o + ' is <b>blocked</b> and does nothing until the lock is free.' };
        s.lock = t; th.pc++;
        return { text: o + ' takes the lock. Until it lets go, no other thread can enter a block guarded by the same lock.', short: 'lock' };
      }
      if (op === 'unlock') {
        s.lock = -1; th.pc++; th.done = true;
        return { text: o + ' releases the lock. The release <dfn>happens-before</dfn> the next lock of the same monitor, so the next thread to enter is guaranteed to see count = ' + s.count + '.', short: 'unlock' };
      }
      if (op === 'r = count' || op === 'r = count.get()') {
        th.r = s.count; th.pc++;
        return { text: o + ' reads count from memory into its own register: r = ' + th.r + '.', short: 'r=' + th.r };
      }
      if (op === 'r = r + 1') {
        th.r++; th.pc++;
        return { text: o + ' adds 1 inside its register: r = ' + th.r + '. Memory still holds ' + s.count + '; nobody else can see this value yet.', short: 'r+1' };
      }
      if (op === 'n = r + 1') {
        th.n = th.r + 1; th.pc++;
        return { text: o + ' computes the new value n = ' + th.n + ' locally.', short: 'n=' + th.n };
      }
      if (op === 'count = r') {
        var before = s.count; s.count = th.r; th.pc++;
        if (mode === 'plain') th.done = true;
        var lost = before === th.r;
        return { text: o + ' writes r = ' + th.r + ' to memory' + (lost ? ', over a count that already said ' + before + '. ' + other + '’s increment is <b>lost</b>.' : '.'), short: 'count=' + th.r, bad: lost && before > 0 };
      }
      /* CAS */
      if (s.count === th.r) {
        s.count = th.n; th.pc++; th.done = true;
        return { text: o + ' does compareAndSet(' + th.r + ', ' + th.n + '). Memory still holds ' + th.r + ', the value it read, so the swap <b>succeeds</b>: count = ' + th.n + '.', short: 'CAS ok' };
      }
      var saw = th.r; th.pc = 0; th.retries++; th.r = null; th.n = null;
      return { text: o + ' does compareAndSet(' + saw + ', ' + (saw + 1) + '), but memory now holds ' + s.count + ', not ' + saw + '. The CAS <b>fails</b> and writes nothing. ' + o + ' loops back and reads again.', short: 'CAS fail', bad: true };
    }
    function step(t) {
      var r = exec(S, t);
      msg = r.text;
      if (!r.idle && !r.blocked) log.push({ t: t, s: r.short, bad: r.bad });
      if (r.blocked) log.push({ t: t, s: 'blocked', bad: false });
      draw();
    }
    function runnable(s, t) { var th = s.th[t]; return !th.done && !(PROG[mode][th.pc] === 'lock' && s.lock !== -1 && s.lock !== t); }
    function every() {
      var total = 0, right = 0;
      (function dfs(s) {
        var c = [0, 1].filter(function (t) { return runnable(s, t); });
        if (!c.length) { total++; if (s.count === 2) right++; return; }
        c.forEach(function (t) { var s2 = k.clone(s); exec(s2, t); dfs(s2); });
      })(fresh());
      msg = 'There are <b>' + total + '</b> different orders in which a scheduler can run these steps. ' + right + ' of them end with count = 2' +
        (right === total ? '. <b>Every</b> order is correct.' : ' and <b>' + (total - right) + '</b> end with count = 1: a lost update.') +
        (mode === 'sync' ? ' The lock removes every order in which the two read-add-write sequences overlap.' : mode === 'atomic' ? ' Some orders take a failed CAS and one retry, but none loses an increment.' : '');
      draw();
    }
    function resultText() {
      if (!S.th[0].done || !S.th[1].done) return '';
      return S.count === 2 ? 'Both threads finished and count = 2. Correct.' : 'Both threads finished, but count = ' + S.count + '. Two increments ran and one is lost.';
    }
    function draw() {
      svg.textContent = '';
      var prog = PROG[mode], NW = narrow(), VW = NW ? 300 : 440, VH = NW ? 266 : 196;
      svg.setAttribute('viewBox', '0 0 ' + VW + ' ' + VH);
      [0, 1].forEach(function (t) {
        var th = S.th[t], w = NW ? 144 : 136, x = NW ? (t === 0 ? 4 : 152) : (t === 0 ? 8 : 296), y0 = NW ? 84 : 8, hh = NW ? 178 : 180;
        svg.appendChild(k.s('rect', { x: x, y: y0, width: w, height: hh, rx: 10, class: 'p40-box' }));
        svg.appendChild(k.s('text', { x: x + 10, y: y0 + 18, class: 'p40-t b', text: name(t) + (th.done ? ' · done' : S.lock !== t && prog[th.pc] === 'lock' && S.lock !== -1 ? ' · blocked' : '') }));
        prog.forEach(function (ln, i) {
          var y = y0 + 38 + i * 22, on = !th.done && i === th.pc;
          if (on) svg.appendChild(k.s('rect', { x: x + 4, y: y - 10, width: w - 8, height: 20, rx: 5, class: 'p40-line' + (S.lock !== -1 && S.lock !== t && ln === 'lock' ? ' s-bad' : '') }));
          svg.appendChild(k.s('text', { x: x + 10, y: y + 4, class: 'p40-m' + (on ? '' : ' soft'), text: (on ? '▸ ' : '  ') + ln }));
        });
        svg.appendChild(k.s('text', { x: x + 10, y: y0 + hh - 16, class: 'p40-m', text: 'r = ' + (th.r == null ? '·' : th.r) + (mode === 'atomic' ? '   n = ' + (th.n == null ? '·' : th.n) : '') }));
      });
      var cx = VW / 2, my = NW ? 6 : 44, end = S.th[0].done && S.th[1].done;
      svg.appendChild(k.s('rect', { x: cx - 50, y: my, width: 100, height: 64, rx: 10, class: 'p40-cell' + (end ? (S.count === 2 ? ' s-done' : ' s-bad') : '') }));
      svg.appendChild(k.s('text', { x: cx, y: my + 18, class: 'p40-ct', text: 'count' }));
      svg.appendChild(k.s('text', { x: cx, y: my + 44, class: 'p40-big', text: S.count }));
      if (NW) {
        svg.appendChild(k.s('text', { x: 8, y: 30, class: 'p40-t', text: 'memory' }));
        svg.appendChild(k.s('text', { x: 8, y: 52, class: 'p40-t', text: 'expected 2' }));
        if (mode === 'sync') { svg.appendChild(k.s('text', { x: 292, y: 30, class: 'p40-t ink', 'text-anchor': 'end', text: 'lock' })); svg.appendChild(k.s('text', { x: 292, y: 52, class: 'p40-t b', 'text-anchor': 'end', text: S.lock === -1 ? 'free' : name(S.lock) })); }
      } else {
        svg.appendChild(k.s('text', { x: cx, y: 30, class: 'p40-t p40-c', text: 'memory' }));
        if (mode === 'sync') svg.appendChild(k.s('text', { x: cx, y: 132, class: 'p40-t p40-c ink', text: S.lock === -1 ? 'lock: free' : 'lock: held by ' + name(S.lock) }));
        svg.appendChild(k.s('text', { x: cx, y: 160, class: 'p40-t p40-c', text: 'expected 2' }));
      }
      b0.disabled = S.th[0].done; b1.disabled = S.th[1].done;
      logEl.textContent = '';
      log.slice(-12).forEach(function (e) { logEl.appendChild(k.h('span', { class: 't' + e.t + (e.bad ? ' bad' : ''), text: name(e.t) + ' ' + e.s })); });
      vars.set({ count: S.count, 'T1 retries': S.th[0].retries, 'T2 retries': S.th[1].retries });
      out.firstChild.innerHTML = msg ? msg + (resultText() && msg.indexOf('different orders') < 0 ? ' ' + resultText() : '') :
        (mode === 'plain' ? '<code>count++</code> is three separate steps: read, add, write. Try <b>Step T1</b>, <b>Step T2</b>, <b>Step T1</b>, <b>Step T2</b> … and watch one increment vanish.' :
          mode === 'sync' ? 'The same three steps inside <code>synchronized</code>. Try to interleave them: the second thread is blocked at <code>lock</code> until the first one leaves.' :
            '<code>AtomicInteger</code> as a compare-and-set loop: read, compute, then swap only if memory still holds what you read. Interleave the threads and see one CAS fail and retry.');
    }
    reset();
  });

  /* ==================================================================
     2. Contention: synchronized, AtomicLong, LongAdder
     ================================================================== */
  DSA.viz('p40-contend', function (body, k) {
    css();
    var NCPU = 8, WIN = 40;
    var mode = 'atomic', n = 4, THINK = 1, TICK = 300, rnd = k.rng(40);   // 1 tick of other work per loop; one tick every 300 ms
    var T, cells, cellVer, lock, queue, tick, hist, total, lastEvent;
    var svg = k.s('svg', { viewBox: '0 0 440 206', role: 'img', 'aria-label': 'Threads at the top, counter cells at the bottom; lines show which cell each thread is working on' });
    var out = note(k), vars = k.vars();
    var mT = meter(k, 'Increments per tick'), mW = meter(k, 'Failed CAS per tick'), mB = meter(k, 'Threads waiting'), totEl = k.h('b'), tickEl = k.h('b');
    var seg = k.seg([['sync', 'synchronized'], ['atomic', 'AtomicLong'], ['adder', 'LongAdder']], mode, function (v) { mode = v; reset(); }, { name: 'Counter',
      help: '<b>synchronized</b>: one lock, the others queue up (the "threads waiting" meter). <b>AtomicLong</b>: everyone CASes the same value and only one wins per tick (the "failed CAS" meter). <b>LongAdder</b>: after the first collision the threads spread over extra cells, so most CAS operations succeed and increments per tick keep growing with threads.' });
    var sN = k.slider({ label: 'Threads', min: 1, max: 16, value: n, width: 140, on: function (v) { n = v; reset(); },
      help: 'How many threads increment the counter, on 8 simulated CPUs. Raise it and the first two counters stay flat at one increment per tick or less while waiting or failed CAS climbs; LongAdder\'s increments per tick keep rising, because its threads no longer share one memory location.' });
    body.appendChild(k.tools(seg));
    body.appendChild(k.tools(sN, k.button('Reset', reset)));
    body.appendChild(k.stage(svg));
    body.appendChild(k.h('div', { class: 'p40-meters' }, mT.el, mW.el, mB.el, k.h('div', k.h('span', 'Total counted '), totEl, k.h('span', ' after '), tickEl, k.h('span', ' ticks'))));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['compare', 'reading'], ['active', 'CAS or holding the lock'], ['done', 'increment landed'], ['bad', 'CAS failed, retry'], ['frontier', 'waiting for the lock']]));
    body.appendChild(out);

    function reset() {
      T = []; for (var i = 0; i < n; i++) T.push({ ph: 'think', left: Math.floor(rnd() * (THINK + 1)), cell: 0, seen: 0, flash: null, probe: 1 + Math.floor(rnd() * 1e6), fails: 0 });
      cells = [0]; cellVer = [0]; lock = { owner: -1, left: 0, wake: -1 }; queue = []; tick = 0; hist = []; total = 0; lastEvent = null;
      draw();
    }
    function cellCount() { return cells.length - 1; }          // cells[0] is base (or the single counter)
    function target(t) { return mode === 'adder' && cellCount() > 0 ? 1 + (t.probe & (cellCount() - 1)) : 0; }
    function grow() {
      var m = cellCount(), want = m === 0 ? 2 : m * 2;
      if (want > NCPU) return false;
      while (cellCount() < want) { cells.push(0); cellVer.push(0); }
      lastEvent = m === 0 ? 'A CAS on base failed, so LongAdder created 2 cells. Threads now spread over them by a per-thread hash.' : 'Two threads kept colliding on one cell, so the cell array doubled to ' + want + ' (it stops at the number of CPUs, ' + NCPU + ' here).';
      return true;
    }
    function step() {
      tick++;
      var ok = 0, bad = 0, waiting = 0;
      T.forEach(function (t) { t.flash = null; });
      if (mode === 'sync') {
        if (lock.owner >= 0 && --lock.left === 0) {               // the holder writes and releases
          var h = T[lock.owner]; cells[0]++; total++; ok++; h.flash = 'done'; h.ph = 'think'; h.left = THINK; lock.owner = -1;
          if (queue.length) { lock.wake = queue.shift(); }       // the next waiter must be woken up: costs a tick
        } else if (lock.owner < 0 && lock.wake >= 0) {
          lock.owner = lock.wake; lock.wake = -1; lock.left = 2; T[lock.owner].ph = 'hold';
        }
        T.forEach(function (t, i) {
          if (t.ph === 'think') { if (t.left > 0) { t.left--; return; } t.ph = 'want'; }
          if (t.ph === 'want') {
            if (lock.owner < 0 && lock.wake < 0 && !queue.length) { lock.owner = i; lock.left = 2; t.ph = 'hold'; }
            else { t.ph = 'wait'; queue.push(i); }
          }
          if (t.ph === 'wait') waiting++;
        });
      } else {
        var byCell = {};
        T.forEach(function (t, i) { if (t.ph === 'cas') (byCell[t.cell] = byCell[t.cell] || []).push(i); });
        Object.keys(byCell).forEach(function (c) {
          c = +c;
          var fresh = byCell[c].filter(function (i) { return T[i].seen === cellVer[c]; });
          var win = fresh.length ? fresh[Math.floor(rnd() * fresh.length)] : -1;
          byCell[c].forEach(function (i) {
            var t = T[i];
            if (i === win) { cells[c]++; cellVer[c]++; total++; ok++; t.flash = 'done'; t.ph = 'think'; t.left = THINK; t.fails = 0; return; }
            bad++; t.flash = 'bad'; t.ph = 'read'; t.fails++;
            if (mode === 'adder') {
              if (c === 0) { if (cellCount() === 0) grow(); }
              else if (t.fails >= 2 && grow()) t.fails = 0;
              else t.probe = (t.probe * 1103515245 + 12345) >>> 8;  // rehash: try another cell next time
            }
          });
        });
        T.forEach(function (t) {
          if (t.ph === 'think') { if (t.left > 0) { t.left--; return; } t.ph = 'read'; }
          if (t.ph === 'read' && t.flash !== 'bad' && t.flash !== 'done') { t.cell = target(t); t.seen = cellVer[t.cell]; t.ph = 'cas'; t.justRead = true; }
          else t.justRead = false;
        });
      }
      hist.push([ok, bad, waiting]); if (hist.length > WIN) hist.shift();
      if (total > 99999) { total = 0; cells = cells.map(function () { return 0; }); }
    }
    var acc = 0;
    k.loop(function (dt) { acc += dt; if (acc >= TICK) { acc = 0; step(); draw(); } });

    function draw() {
      svg.textContent = '';
      var NW = narrow(), VW = NW ? 360 : 440, per = NW ? 6 : 8, sx = VW / per, cy = NW ? 172 : 150;
      svg.setAttribute('viewBox', '0 0 ' + VW + ' ' + (NW ? 222 : 206));
      var m = cells.length, gap = 5, bw = m === 1 ? 140 : Math.min(60, (VW - 16 - (m - 1) * gap) / m), tot = m * bw + (m - 1) * gap, x0 = (VW - tot) / 2;
      function cx(c) { return x0 + c * (bw + gap) + bw / 2; }
      T.forEach(function (t, i) {
        var row = Math.floor(i / per), inRow = Math.min(per, n - row * per);
        var x = (VW - inRow * sx) / 2 + sx / 2 + (i % per) * sx, y = 24 + row * 42;
        var st = t.flash || (t.ph === 'read' || (t.ph === 'cas' && t.justRead) ? 'compare' : t.ph === 'cas' || t.ph === 'hold' ? 'active' : t.ph === 'wait' ? 'frontier' : 'dim');
        if (st !== 'dim') svg.appendChild(k.s('path', { d: 'M' + x + ',' + (y + 14) + ' L' + cx(t.cell) + ',' + (cy - 18), class: 'p40-edge s-' + (st === 'compare' ? 'dim' : st === 'frontier' ? 'dim' : st) }));
        svg.appendChild(k.s('circle', { cx: x, cy: y, r: 14, class: 'p40-cell p40-thr ' + 's-' + st }));
        svg.appendChild(k.s('text', { x: x, y: y, class: 'p40-ct', text: 'T' + (i + 1) }));
      });
      for (var c = 0; c < m; c++) {
        var x = cx(c) - bw / 2, busy = mode === 'sync' && lock.owner >= 0;
        svg.appendChild(k.s('rect', { x: x, y: cy - 16, width: bw, height: 40, rx: 8, class: 'p40-cell' + (busy ? ' s-active' : '') }));
        svg.appendChild(k.s('text', { x: cx(c), y: cy + 4, class: 'p40-ct', text: cells[c] }));
        svg.appendChild(k.s('text', { x: cx(c), y: cy + 38, class: 'p40-t p40-c', text: mode === 'adder' ? (c === 0 ? 'base' : 'c' + (c - 1)) : mode === 'sync' ? (lock.owner >= 0 ? 'locked by T' + (lock.owner + 1) : 'counter · free') : 'AtomicLong' }));
      }
      var s = [0, 0, 0]; hist.forEach(function (h) { s[0] += h[0]; s[1] += h[1]; s[2] += h[2]; });
      var L = Math.max(1, hist.length), thr = s[0] / L, wf = s[1] / L, wt = s[2] / L;
      mT.set(thr.toFixed(2), thr / 4 * 100, 'var(--v-done)');
      mW.set(wf.toFixed(2), wf / 8 * 100, 'var(--v-bad)');
      mB.set(wt.toFixed(1) + ' of ' + n, wt / Math.max(1, n) * 100, 'var(--v-frontier)');
      totEl.textContent = total; tickEl.textContent = tick;
      vars.set({ 'cells read by sum()': mode === 'adder' ? 1 + cellCount() : 1 });
      out.firstChild.innerHTML = lastEvent && mode === 'adder' ? lastEvent + ' ' + explain() : explain();
    }
    function explain() {
      if (mode === 'sync') return 'One lock, one holder. Every other thread that wants it is parked in a queue, and waking a parked thread costs time. With more threads, the line just gets longer: throughput stays flat while waiting grows.';
      if (mode === 'atomic') return n === 1 ? 'Alone, every CAS succeeds. Add threads: they all read the same value, only one CAS per round can win, and the rest throw their work away and retry. Throughput stops growing at about one increment per tick.' :
        'All ' + n + ' threads hit one memory location. Per tick at most one CAS can win; the failed ones are wasted work, and on a real CPU each attempt also drags the cache line from core to core.';
      return 'LongAdder starts with one base counter. When CAS on base fails, threads spread over separate cells, so most CAS operations no longer collide. Increments scale with threads; the price is that sum() must add base and every cell, and it is not an exact snapshot while writers run.';
    }
    reset();
  });

  /* box-to-box arrow helper: from the edge of rect a to the edge of rect b (centres, half sizes) */
  function clip(cx, cy, hw, hh, dx, dy) {
    var tx = dx ? hw / Math.abs(dx) : Infinity, ty = dy ? hh / Math.abs(dy) : Infinity, t = Math.min(tx, ty);
    return [cx + dx * t, cy + dy * t];
  }
  function link(k, a, b, hw, hh, cls, mid, bend) {
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var p = clip(a[0], a[1], hw, hh, dx, dy), q = clip(b[0], b[1], hw + 3, hh + 3, -dx, -dy);
    var d = bend ? 'M' + p[0] + ',' + p[1] + ' Q' + ((p[0] + q[0]) / 2) + ',' + ((p[1] + q[1]) / 2 + bend) + ' ' + q[0] + ',' + q[1] : 'M' + p[0] + ',' + p[1] + ' L' + q[0] + ',' + q[1];
    return k.s('path', { d: d, class: 'p40-edge' + (cls ? ' ' + cls : ''), 'marker-end': 'url(#' + mid + ')' });
  }

  /* ==================================================================
     3. ABA on a Treiber stack
     ================================================================== */
  DSA.viz('p40-aba', function (body, k) {
    css();
    var CODE = {
      plain: 'Node pop() {\n  while (true) {\n    Node old = top.get();\n    if (old == null) return null;\n    Node next = old.next;\n    if (top.compareAndSet(old, next))\n      return old;\n  }\n}',
      stamped: 'Node pop() {\n  int[] s = new int[1];\n  while (true) {\n    Node old = top.get(s);\n    if (old == null) return null;\n    Node next = old.next;\n    if (top.compareAndSet(old, next,\n                  s[0], s[0] + 1))\n      return old;\n  }\n}'
    };
    var LN = { plain: { read: 3, next: 5, cas: 6, ret: 7 }, stamped: { read: 4, next: 6, cas: [7, 8], ret: 9 } };
    var mode = 'reuse', mid = 'p40ar' + Math.floor(Math.random() * 1e6);
    var svg = k.s('svg', { viewBox: '0 0 336 214', role: 'img', 'aria-label': 'A linked stack: top points at the first node; nodes popped off the stack are drawn in the lower row' });
    var vars = k.vars(), stage = k.stage(svg), codeWrap = k.h('div'), code;
    var seg = k.seg([['reuse', 'Node reused'], ['fresh', 'Fresh node (GC)'], ['stamped', 'Stamped']], mode, function (v) { mode = v; build(); }, { name: 'Scenario',
      help: 'The same schedule three ways. <b>Node reused</b>: T2 pushes the very node A back, so T1\'s CAS sees A on top, succeeds, and the stack goes wrong. <b>Fresh node</b>: T2 pushes a new object, the reference differs, so T1\'s CAS fails and T1 retries correctly. <b>Stamped</b>: a version number changes on every update, so even the reused A fails the CAS and T1 retries.' });
    body.appendChild(k.tools(seg));
    body.appendChild(k.split(stage, codeWrap));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'T1 is acting'], ['path', 'T2 is acting'], ['compare', 'held in T1’s local variables'], ['bad', 'wrong result']]));
    var player = k.player({ frames: [], draw: draw, interval: 1700 });

    function build() {
      var stamped = mode === 'stamped';
      code = k.code(CODE[stamped ? 'stamped' : 'plain']);
      codeWrap.textContent = ''; codeWrap.appendChild(code.el);
      var L = LN[stamped ? 'stamped' : 'plain'];
      var N = { A: { label: 'A', next: 'B' }, B: { label: 'B', next: 'C' }, C: { label: 'C', next: null } };
      var S = { top: 'A', stamp: 0, off: [], t1: { old: null, next: null, s: null } }, frames = [];
      function snap(who, line, noteHtml, st) {
        frames.push({ N: k.clone(N), S: k.clone(S), who: who, line: line, note: noteHtml, st: st || {} });
      }
      function chain() { var a = [], c = S.top, g = 0; while (c && g++ < 9) { a.push(c); c = N[c].next; } return a; }
      function detach(id) { if (S.off.indexOf(id) < 0) S.off.push(id); }
      function attach(id) { S.off = S.off.filter(function (x) { return x !== id; }); }
      function cas(expect, expStamp, val) {
        if (S.top !== expect || (stamped && S.stamp !== expStamp)) return false;
        S.top = val; S.stamp++; return true;
      }
      function t2pop() { var o = S.top; cas(o, S.stamp, N[o].next); detach(o); return o; }

      snap(null, null, 'The stack holds A → B → C, and <code>top</code> points at A. Thread T1 is about to pop; thread T2 will run three operations in the middle of T1’s pop.' + (stamped ? ' Here <code>top</code> is an <code>AtomicStampedReference</code>: a reference plus a stamp (version number) that every change increases.' : ''));
      S.t1.old = S.top; S.t1.s = S.stamp;
      snap('T1', L.read, 'T1 reads <code>top</code>: old = A' + (stamped ? ', stamp = ' + S.stamp : '') + '.', { A: 'active' });
      S.t1.next = N[S.t1.old].next;
      snap('T1', L.next, 'T1 reads old.next: next = B. Now the scheduler takes T1’s CPU away, right before its compare-and-set. T1 will resume later with old = A and next = B in its local variables.', { B: 'active' });
      var a = t2pop();
      snap('T2', null, 'T2 pops: its CAS moves <code>top</code> from A to B and succeeds. A is off the stack.', { A: 'path' });
      var b = t2pop();
      snap('T2', null, 'T2 pops again: <code>top</code> moves from B to C. B is off the stack too, but B.next still points at C: nobody cleared it.' +
        (mode === 'reuse' ? ' T2’s code returns A and B to a pool of free nodes, to avoid allocating.' : mode === 'fresh' ? ' In Java, B cannot be freed or reused yet: T1’s local variables still refer to A and B, so the garbage collector keeps both alive.' : ''), { B: 'path' });
      var pushId = mode === 'fresh' ? 'A2' : a;
      if (mode === 'fresh') N.A2 = { label: 'A′', next: null };
      N[pushId].next = S.top; attach(pushId); cas(S.top, S.stamp, pushId);
      snap('T2', null, mode === 'fresh' ? 'T2 pushes the value "A". <code>push</code> allocates a <b>new</b> node A′ (same value, different object), sets A′.next = C, and swings <code>top</code> to A′.' :
        'T2 pushes "A" and takes a node from the pool: it gets <b>the same node A</b> back. It sets A.next = C and swings <code>top</code> to A.' + (stamped ? ' Three changes so far, so the stamp is now ' + S.stamp + '.' : ' <code>top</code> points at A again, exactly as when T1 read it.'), (function () { var o = {}; o[pushId] = 'path'; return o; })());
      var ok = cas(S.t1.old, S.t1.s, S.t1.next);
      if (ok) {
        detach(S.t1.old); attach(S.t1.next);
        snap('T1', L.cas, 'T1 wakes up and runs compareAndSet(A, B). <code>top</code> is A, the reference T1 expects, so the CAS <b>succeeds</b> and sets <code>top</code> to B. The CAS checked only "is it the same reference?", and the answer was yes, although the stack changed three times in between. This is the <dfn>ABA problem</dfn>.', { B: 'bad', A: 'compare' });
        snap('T1', L.ret, 'Result: <code>top</code> → B → C. The stack should hold only C. B was popped by T2 earlier, so it will be handed out a second time, while T2 may already be reusing it. In C or C++ B might even be freed memory.', { B: 'bad' });
      } else {
        snap('T1', L.cas, mode === 'fresh' ? 'T1 wakes up and runs compareAndSet(A, B). <code>top</code> is A′, a different object from A, so the CAS <b>fails</b>. Because the garbage collector never reuses an object that a thread still refers to, the same reference cannot come back while T1 holds it.' :
          'T1 wakes up and runs compareAndSet(A, B, stamp 0, stamp 1). The reference matches (A), but the stamp is now ' + S.stamp + ', not 0, so the CAS <b>fails</b>. The stamp tells T1 that the stack changed while it slept.', { A: 'compare' });
        S.t1.old = S.top; S.t1.s = S.stamp; S.t1.next = N[S.top].next;
        snap('T1', L.next, 'T1 loops: it reads <code>top</code> again (old = ' + N[S.top].label + (stamped ? ', stamp = ' + S.stamp : '') + ') and next = C.', (function () { var o = {}; o[S.top] = 'active'; o.C = 'active'; return o; })());
        var popped = S.t1.old;
        cas(S.t1.old, S.t1.s, S.t1.next); detach(popped);
        snap('T1', L.ret, 'This CAS succeeds. T1 returns ' + N[popped].label + ' and the stack holds just C. Correct: three pops and one push leave one item.', { C: 'done' });
      }
      player.set(frames);
    }

    function draw(f) {
      svg.textContent = '';
      svg.appendChild(arrowDefs(k, mid));
      var N = f.N, S = f.S, chainIds = [], c = S.top, g = 0;
      while (c && g++ < 9) { chainIds.push(c); c = N[c].next; }
      var pos = {}, hw = 24, hh = 17;
      chainIds.forEach(function (id, i) { pos[id] = [134 + i * 80, 64]; });
      var offs = S.off.filter(function (id) { return chainIds.indexOf(id) < 0; });
      offs.forEach(function (id, i) { pos[id] = [134 + i * 80, 166]; });
      svg.appendChild(k.s('text', { x: 14, y: 30, class: 'p40-t b', text: mode === 'stamped' ? 'top · stamp ' + S.stamp : 'top' }));
      if (chainIds.length) svg.appendChild(link(k, [36, 44], pos[chainIds[0]], 4, 4, 's-active', mid));
      svg.appendChild(k.s('text', { x: 14, y: 172, class: 'p40-t', text: 'popped' }));
      svg.appendChild(k.s('line', { x1: 10, y1: 118, x2: 326, y2: 118, stroke: 'var(--border)', 'stroke-dasharray': '4 5' }));
      Object.keys(pos).forEach(function (id) {
        var nx = N[id].next;
        if (nx && pos[nx]) {
          var same = pos[id][1] === pos[nx][1], back = same && pos[nx][0] < pos[id][0];
          svg.appendChild(link(k, pos[id], pos[nx], hw, hh, '', mid, back ? 40 : 0));
        }
      });
      Object.keys(pos).forEach(function (id) {
        var st = f.st[id] || '', p = pos[id];
        if (!st && (S.t1.old === id || S.t1.next === id)) st = 'compare';
        svg.appendChild(k.s('rect', { x: p[0] - hw, y: p[1] - hh, width: hw * 2, height: hh * 2, rx: 8, class: 'p40-cell' + (st ? ' s-' + st : '') }));
        svg.appendChild(k.s('text', { x: p[0], y: p[1], class: 'p40-ct', style: { fontSize: '14px' }, text: N[id].label }));
        var tags = [];
        if (S.t1.old === id) tags.push('old');
        if (S.t1.next === id) tags.push('next');
        tags.forEach(function (t, j) { svg.appendChild(tag(k, 'compare', p[0], p[1] - hh - 11 - j * 20, 'T1 ' + t)); });
      });
      code.line(f.who === 'T1' ? f.line : null);
      vars.set({ top: S.top ? N[S.top].label : 'null', stamp: mode === 'stamped' ? S.stamp : '—', 'T1 old': S.t1.old ? N[S.t1.old].label : '·', 'T1 next': S.t1.next ? N[S.t1.next].label : '·', running: f.who || '·' });
    }
    build();
  });

  /* ==================================================================
     4. Michael-Scott queue under a schedule
     ================================================================== */
  DSA.viz('p40-msq', function (body, k) {
    css();
    var sched = 'pause', SEED = 7, mid = 'p40mq' + Math.floor(Math.random() * 1e6);
    var svg = k.s('svg', { viewBox: '0 0 360 220', role: 'img', 'aria-label': 'Queue nodes in a row with head and tail pointers above them, and the three threads with their local variables below' });
    var vars = k.vars();
    var seg = k.seg([['pause', 'P1 pauses'], ['race', 'Both link at once'], ['random', 'Random order']], sched, function (v) { sched = v; build(); }, { name: 'Schedule',
      help: 'Which interleaving of the two producers and the consumer you watch. <b>P1 pauses</b> stops P1 after it links its node but before it moves tail, so the tail lags and P2 moves it forward for P1. <b>Both link at once</b> makes P1 and P2 race for the same next pointer; one CAS wins and the loser retries. <b>Random order</b> runs the same code in one random interleaving.' });
    body.appendChild(k.tools(seg));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'node or pointer just changed'], ['frontier', 'tail lags behind'], ['dim', 'old dummy, now garbage']]));
    var player = k.player({ frames: [], draw: draw, interval: 1500 });

    function build() {
      var N = { D: { v: 'dummy', next: null } }, order = ['D'], head = 'D', tail = 'D', dead = {};
      var th = [{ name: 'P1', kind: 'enq', v: 'x', pc: 0 }, { name: 'P2', kind: 'enq', v: 'y', pc: 0 }, { name: 'C', kind: 'deq', pc: 0 }];
      var frames = [], hi = {};
      function snap(t, txt) { frames.push({ N: k.clone(N), order: order.slice(), head: head, tail: tail, dead: k.clone(dead), th: k.clone(th), t: t, hi: hi, note: txt }); hi = {}; }
      function stepT(i) {
        var t = th[i], nm = t.name;
        if (t.kind === 'enq') {
          if (t.pc === 0) {
            if (!t.node) { t.node = t.v; N[t.v] = { v: t.v, next: null }; }
            t.last = tail; t.next = N[tail].next;
            t.pc = t.next == null ? 1 : 2;
            return nm + ' reads tail = ' + lab(t.last) + ' and tail.next = ' + (t.next ? lab(t.next) : 'null') + '.' + (t.next ? ' tail.next is not null, so tail lags behind the real last node.' : ' The last node has no successor, so ' + nm + ' can try to link its node there.');
          }
          if (t.pc === 1) {
            if (N[t.last].next == null) {
              N[t.last].next = t.node; order.push(t.node); t.pc = 3; hi[t.node] = 1;
              return nm + ' step 1: CAS(' + lab(t.last) + '.next, null → ' + t.v + ') succeeds. Node ' + t.v + ' is now in the queue and visible to consumers, but tail still points at ' + lab(t.last) + '.';
            }
            t.pc = 0;
            return nm + ' step 1: CAS(' + lab(t.last) + '.next, null → ' + t.v + ') <b>fails</b>: another thread linked a node there first. ' + nm + ' starts over.';
          }
          if (t.pc === 2) {
            var moved = tail === t.last; if (moved) { tail = t.next; hi.tail = 1; }
            t.pc = 0;
            return nm + ' helps: CAS(tail, ' + lab(t.last) + ' → ' + lab(t.next) + ') ' + (moved ? 'moves tail forward on behalf of the thread that linked ' + lab(t.next) + '. Then it retries its own enqueue.' : 'fails because someone already moved tail. It retries.');
          }
          if (t.pc === 3) {
            var ok = tail === t.last; if (ok) { tail = t.node; hi.tail = 1; }
            t.pc = 9;
            return nm + ' step 2: CAS(tail, ' + lab(t.last) + ' → ' + t.v + ') ' + (ok ? 'succeeds. The enqueue is complete.' : '<b>fails</b>, because another thread already moved tail for it. That is fine: the enqueue was complete at step 1.');
          }
        } else {
          if (t.pc === 0) {
            t.first = head; t.last = tail; t.next = N[head].next;
            if (t.next == null) { t.pc = 9; t.result = 'empty'; return nm + ' reads head = ' + lab(head) + ': head.next is null, so the queue is empty and dequeue returns null.'; }
            t.pc = t.first === t.last ? 1 : 2;
            return nm + ' reads head = ' + lab(t.first) + ', tail = ' + lab(t.last) + ', head.next = ' + lab(t.next) + '.' + (t.pc === 1 ? ' head and tail are the same node but head.next exists: tail lags, so C must help first.' : '');
          }
          if (t.pc === 1) { if (tail === t.last) { tail = t.next; hi.tail = 1; } t.pc = 0; return nm + ' helps: moves tail from ' + lab(t.last) + ' to ' + lab(t.next) + ', then retries.'; }
          if (t.pc === 2) {
            if (head === t.first) {
              dead[head] = 1; head = t.next; hi.head = 1; t.pc = 9; t.result = t.next;
              return nm + ' CAS(head, ' + lab(t.first) + ' → ' + t.next + ') succeeds and returns ' + t.next + '. Node ' + t.next + ' becomes the new dummy; the old dummy is unreachable and the garbage collector frees it.';
            }
            t.pc = 0; return nm + ' CAS on head fails: another consumer moved it. Retry.';
          }
        }
        return nm + ' is done.';
      }
      function lab(id) { return id === 'D' ? 'dummy' : id; }
      var plans = { pause: [0, 0, 1, 1, 1, 1, 1, 2, 2, 0], race: [0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 2, 2] };
      snap(-1, 'An empty Michael-Scott queue: one <dfn>dummy</dfn> node, with head and tail both pointing at it. P1 will enqueue x, P2 will enqueue y, and consumer C will dequeue once (after P1 has started).');
      var plan = plans[sched], rnd = k.rng(SEED), guard = 0;
      function alive(i) { return th[i].pc !== 9; }
      if (plan) plan.forEach(function (i) { if (alive(i)) snap(i, stepT(i)); });
      while ((alive(0) || alive(1) || alive(2)) && guard++ < 60) {
        var c = [0, 1, 2].filter(function (i) { return alive(i) && (i !== 2 || th[0].pc > 0 || !plan); });
        if (!c.length) break;
        var pick = plan ? c[0] : c[Math.floor(rnd() * c.length)];
        snap(pick, stepT(pick));
      }
      var q = [], cur = N[head].next; while (cur) { q.push(cur); cur = N[cur].next; }
      snap(-1, 'All three threads are done. The queue holds ' + (q.length ? q.join(', ') : 'nothing') + (th[2].result && th[2].result !== 'empty' ? ' and C dequeued ' + th[2].result : th[2].result === 'empty' ? '; C found the queue empty because it ran before any link' : '') +
        '. No thread ever waited for another: whenever one stopped half-way, the next thread to notice finished its job.');
      player.set(frames);
    }

    function draw(f) {
      svg.textContent = '';
      svg.appendChild(arrowDefs(k, mid));
      var pos = {}, hw = 30, hh = 17;
      f.order.forEach(function (id, i) { pos[id] = [52 + i * 100, 96]; });
      f.order.forEach(function (id) { var nx = f.N[id].next; if (nx && pos[nx]) svg.appendChild(link(k, pos[id], pos[nx], hw, hh, f.hi[nx] ? 's-active' : '', mid)); });
      f.order.forEach(function (id) {
        var p = pos[id], isDummy = id === f.head, st = f.dead[id] ? 'dim' : f.hi[id] ? 'active' : '';
        svg.appendChild(k.s('rect', { x: p[0] - hw, y: p[1] - hh, width: hw * 2, height: hh * 2, rx: 8, class: 'p40-cell' + (st ? ' s-' + st : '') }));
        svg.appendChild(k.s('text', { x: p[0], y: p[1], class: 'p40-ct', text: id === 'D' ? 'D' : id }));
        if (isDummy) svg.appendChild(k.s('text', { x: p[0], y: p[1] + hh + 13, class: 'p40-t p40-c', text: 'dummy' }));
      });
      var last = f.order.filter(function (id) { return !f.N[id].next; })[0];
      var lag = f.tail !== last;
      var hx = pos[f.head][0], tx = pos[f.tail][0], same = f.head === f.tail;
      svg.appendChild(tag(k, f.hi.head ? 'active' : 'done', hx - (same ? 22 : 0), 40, 'head'));
      svg.appendChild(tag(k, f.hi.tail ? 'active' : lag ? 'frontier' : 'done', tx + (same ? 22 : 0), 40, 'tail'));
      svg.appendChild(k.s('path', { d: 'M' + (hx - (same ? 22 : 0)) + ',50 L' + (hx - (same ? 10 : 0)) + ',76', class: 'p40-edge', 'marker-end': 'url(#' + mid + ')' }));
      svg.appendChild(k.s('path', { d: 'M' + (tx + (same ? 22 : 0)) + ',50 L' + (tx + (same ? 10 : 0)) + ',76', class: 'p40-edge', 'marker-end': 'url(#' + mid + ')' }));
      if (lag) svg.appendChild(k.s('text', { x: 352, y: 18, class: 'p40-t', 'text-anchor': 'end', text: 'tail lags one node' }));
      f.th.forEach(function (t, i) {
        var y = 152 + i * 22, on = f.t === i;
        if (on) svg.appendChild(k.s('rect', { x: 4, y: y - 13, width: 352, height: 20, rx: 5, class: 'p40-line' }));
        var st = t.pc === 9 ? (t.kind === 'deq' ? 'done: got ' + (t.result || '·') : 'done') : t.kind === 'enq' ? (t.pc === 0 ? 'ready' : 'last=' + (t.last === 'D' ? 'dummy' : t.last) + ' next=' + (t.next ? (t.next === 'D' ? 'dummy' : t.next) : 'null')) : (t.pc === 0 ? 'ready' : 'head=' + (t.first === 'D' ? 'dummy' : t.first));
        svg.appendChild(k.s('text', { x: 10, y: y + 1, class: 'p40-m' + (on ? '' : ' soft'), text: t.name + (t.kind === 'enq' ? ' enqueue(' + t.v + ')' : ' dequeue()') }));
        svg.appendChild(k.s('text', { x: 150, y: y + 1, class: 'p40-m soft', text: st }));
      });
      vars.set({ head: f.head === 'D' ? 'dummy' : f.head, tail: f.tail === 'D' ? 'dummy' : f.tail, 'tail lags': lag ? 'yes' : 'no' });
    }
    build();
  });

  /* ==================================================================
     5. ConcurrentHashMap: put, bin locks, resize with forwarding nodes
     ================================================================== */
  DSA.viz('p40-chm', function (body, k) {
    css();
    var DEF = '5 13 21 2 10 7 15 18';
    var svg = k.s('svg', { viewBox: '0 0 440 220', role: 'img', 'aria-label': 'The bins of a ConcurrentHashMap drawn as rows; during a resize the old table is on the left and the new table on the right' });
    var vars = k.vars();
    var field = k.input({ label: 'Keys to put (0 to 99)', name: 'Keys', value: DEF, width: 220, on: function (v) { build(v); },
      help: 'The keys put into the map, up to 10, in order. A key going into an empty bin needs only a CAS; a key landing in a bin that already has nodes takes that bin\'s lock. Try <code>1 5 9 13 17 21 25 29</code>: they all start in bin 1 and keep sharing bins after each resize, so every put after the first takes a bin lock.' });
    body.appendChild(k.tools(field, k.button('Reset', function () { field.input.value = DEF; build(DEF); })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'bin being written'], ['compare', 'bin locked'], ['frontier', 'forwarding node'], ['done', 'moved to the new table']]));
    var player = k.player({ frames: [], draw: draw, interval: 1500 });
    var H = 220, VW = 440;

    function build(str) {
      var keys = k.ints(str, { min: 0, max: 99, maxLen: 10 });
      field.bad(!keys); if (!keys) return;
      var n = 4, tab = [[], [], [], []], count = 0, sizeCtl = 3, frames = [], locks = 0, casIns = 0, maxRows = 4;
      function snap(o) {
        o.tab = k.clone(tab); o.n = n; o.count = count; o.sizeCtl = sizeCtl; o.locks = locks; o.cas = casIns;
        maxRows = Math.max(maxRows, o.nt ? o.nt.length : n);
        frames.push(o);
      }
      snap({ note: 'An empty ConcurrentHashMap with a toy table of ' + n + ' bins (the real default is 16). The bin of a key is hash &amp; (n − 1); here the hash is the key itself, so the bin is key mod ' + n + '. A resize starts when the count reaches <code>sizeCtl</code> = ¾ of n = ' + sizeCtl + '.', cls: {} });
      keys.forEach(function (key) {
        var i = key & (n - 1), c = {};
        c[i] = 'active';
        snap({ note: 'put(' + key + '): bin = ' + key + ' &amp; ' + (n - 1) + ' = ' + i + '. A reader of bin ' + i + ' never takes a lock: it reads the bin head with a volatile read.', cls: c, at: i });
        if (!tab[i].length) {
          tab[i].push(key); count++; casIns++;
          snap({ note: 'Bin ' + i + ' is empty, so one CAS installs the new node into the slot (null → ' + key + '). No lock at all. If another thread had filled the slot first, the CAS would fail and this thread would loop and look again.', cls: c, at: i, hot: key });
        } else {
          c = {}; c[i] = 'compare'; locks++;
          var had = tab[i].indexOf(key) >= 0;
          if (!had) { tab[i].push(key); count++; }
          snap({ note: 'Bin ' + i + ' already has a node (' + tab[i][0] + '). The thread runs <code>synchronized</code> on that first node, which locks <b>only bin ' + i + '</b>; writers to other bins carry on. ' + (had ? 'Key ' + key + ' is already in the chain, so its value is replaced.' : 'It walks the chain and appends ' + key + ' at the end.'), cls: c, at: i, hot: key });
        }
        if (count >= sizeCtl) {
          var nn = n * 2, nt = []; for (var j = 0; j < nn; j++) nt.push(null);
          var fwd = {};
          snap({ note: 'count = ' + count + ' reached sizeCtl = ' + sizeCtl + '. This thread starts a resize: it allocates a table of ' + nn + ' bins and moves the old bins one at a time, starting from the <b>highest</b> index.', nt: k.clone(nt), fwd: {}, cls: {} });
          var half = Math.floor(n / 2), turn = 0;
          for (var b = n - 1; b >= 0; b--) {
            var who = b >= half ? 'T1' : (turn++ % 2 === 0 ? 'T2' : 'T1');
            if (b === half - 1) snap({ note: 'Meanwhile thread T2 calls put on a key whose old bin already holds a <dfn>forwarding node</dfn> (a marker saying "this bin has moved"). Instead of waiting, T2 joins the resize (<code>helpTransfer</code>): it claims the next unclaimed bins and moves them itself. In the real map each claim is a stride of at least 16 bins.', nt: k.clone(nt), fwd: k.clone(fwd), cls: {}, helper: true });
            var lo = [], hi = [];
            tab[b].forEach(function (x) { ((x & n) === 0 ? lo : hi).push(x); });
            nt[b] = lo; nt[b + n] = hi; fwd[b] = 1;
            var cl = {}; cl['o' + b] = 'frontier'; cl['n' + b] = 'done'; cl['n' + (b + n)] = 'done';
            snap({
              note: who + (tab[b].length ? ' locks old bin ' + b + ' and splits its chain by the bit worth ' + n + ': keys with key &amp; ' + n + ' = 0 stay at ' + b + ' (' + (lo.join(', ') || 'none') + '), the rest move to ' + (b + n) + ' (' + (hi.join(', ') || 'none') + '). ' : ' finds old bin ' + b + ' empty. ') +
                'It then puts a forwarding node in the old bin. A <code>get</code> that lands there is sent to the new table, so reads never wait for the resize.',
              nt: k.clone(nt), fwd: k.clone(fwd), cls: cl, who: who, helper: b < half
            });
          }
          tab = nt.map(function (x) { return x || []; }); n = nn; sizeCtl = n - (n >>> 2);
          snap({ note: 'Every bin has moved. The new table of ' + n + ' bins becomes the map’s table, and sizeCtl becomes ¾ × ' + n + ' = ' + sizeCtl + '. Each key moved to either the same index or index + ' + (n / 2) + ', so no key needed its hash recomputed.', cls: {} });
        }
      });
      var longest = Math.max.apply(null, tab.map(function (x) { return x.length; }));
      snap({ note: 'Done: ' + count + ' keys in ' + n + ' bins, ' + casIns + ' inserted with a plain CAS and ' + locks + ' under a bin lock. ' + (longest >= 8 ? 'One bin holds ' + longest + ' keys. The real map would now turn that chain into a red-black tree, or first resize if the table has fewer than 64 bins.' : 'Longest chain: ' + longest + '. A chain that reaches 8 nodes in a table of at least 64 bins becomes a red-black tree.'), cls: {} });
      H = 30 + maxRows * 22;
      VW = narrow() ? 300 : 520;
      svg.setAttribute('viewBox', '0 0 ' + VW + ' ' + H);
      player.set(frames);
    }

    function chainText(a, px) {
      if (!a.length) return '·';
      var room = Math.floor((px - 14) / 7.3), t = a.join(' → ');
      if (t.length <= room) return t;
      t = a.join('→'); if (t.length <= room) return t;
      for (var j = a.length - 1; j > 0; j--) { t = a.slice(0, j).join('→') + '…+' + (a.length - j); if (t.length <= room) return t; }
      return a[0] + '…+' + (a.length - 1);
    }
    function draw(f) {
      svg.textContent = '';
      var resizing = !!f.nt, rh = 22;
      function column(x, w, rows, title, cellFn) {
        svg.appendChild(k.s('text', { x: x, y: 16, class: 'p40-t b', text: title }));
        for (var i = 0; i < rows; i++) {
          var y = 26 + i * rh, st = cellFn(i, w - 28);
          svg.appendChild(k.s('text', { x: x + 12, y: y + 9, class: 'p40-t p40-c', text: i }));
          svg.appendChild(k.s('rect', { x: x + 24, y: y, width: w - 24, height: rh - 4, rx: 5, class: 'p40-cell' + (st.cls ? ' s-' + st.cls : '') }));
          svg.appendChild(k.s('text', { x: x + 31, y: y + 9, class: 'p40-ct', style: { textAnchor: 'start' }, text: st.text }));
        }
      }
      if (!resizing) {
        var w1 = Math.min(280, VW - 12);
        column((VW - w1) / 2, w1, f.n, 'table · ' + f.n + ' bins', function (i, px) {
          var lockTxt = f.cls[i] === 'compare' ? 'lock: ' : '';
          return { cls: f.cls[i], text: lockTxt + chainText(f.tab[i], px - lockTxt.length * 7.3) };
        });
      } else {
        var half = VW / 2;
        column(2, half - 6, f.n, 'old · ' + f.n, function (i, px) {
          return f.fwd[i] ? { cls: 'frontier', text: 'FWD →' } : { cls: f.cls['o' + i], text: chainText(f.tab[i], px) };
        });
        column(half + 4, half - 6, f.nt.length, 'new · ' + f.nt.length, function (i, px) {
          return f.nt[i] == null ? { cls: 'dim', text: '' } : { cls: f.cls['n' + i] || '', text: chainText(f.nt[i], px) };
        });
        if (f.who) svg.appendChild(tag(k, f.who === 'T2' ? 'path' : 'active', half - 26, 11, f.who));
      }
      vars.set({ n: f.n, count: f.count, sizeCtl: f.sizeCtl, 'CAS inserts': f.cas, 'bin locks': f.locks });
    }
    build(DEF);
  });

  /* ==================================================================
     6. ThreadPoolExecutor: core, queue, max, reject
     ================================================================== */
  DSA.viz('p40-pool', function (body, k) {
    css();
    var core = 2, max = 4, qtype = 'abq', CAP = 4, TASK = 4000, KEEP = 5000;   // core 2, max 4 threads
    var threads, queue, rejected, done, nextId, nextT, msg, created;
    var svg = k.s('svg', { viewBox: '0 0 440 204', role: 'img', 'aria-label': 'The work queue at the top and the pool threads below; each thread shows its task and a progress bar' });
    var out = note(k), vars = k.vars();
    var seg = k.seg([['abq', 'ArrayBlockingQueue(4)'], ['lbq', 'LinkedBlockingQueue'], ['sq', 'SynchronousQueue']], qtype, function (v) { qtype = v; reset(); }, { name: 'Queue type',
      help: 'The pool\'s work queue; core is 2 threads and max is 4. With <b>ArrayBlockingQueue(4)</b> a first burst of 6 starts 2 core threads and fills the 4 queue slots; a second burst starts 2 extra threads and the rest are rejected. <b>LinkedBlockingQueue</b> never fills, so the pool never grows past 2 threads. <b>SynchronousQueue</b> holds nothing, so each task needs a thread at once and the pool hits 4 and rejects quickly.' });
    var sub = k.tools(k.button('Submit 1 task', function () { submit(1); }, 'primary'), k.button('Submit 6 at once', function () { submit(6); }, 'primary'), k.button('Reset', reset));
    k.explain('Submit buttons', 'Hand the pool 1 task or a burst of 6 (each runs 4 s). The note lists the decision for each task in order: new core thread, queue, extra thread, or reject. An extra thread that then sits idle for 5 s times out, and the pool shrinks back to 2.', sub);
    body.appendChild(k.tools(seg));
    body.appendChild(sub);
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'running a task'], [null, 'idle thread'], ['frontier', 'task waiting in the queue'], ['bad', 'rejected']]));
    body.appendChild(out);

    function reset() { threads = []; queue = []; rejected = 0; done = 0; nextId = 1; nextT = 1; created = 0; msg = null; draw(); }
    function startThread(task) { threads.push({ id: nextT++, task: task, left: task ? TASK : 0, idle: 0 }); created++; }
    function submit(m) {
      var g = { core: [], queue: [], hand: [], extra: [], reject: [] };
      for (var c = 0; c < m; c++) {
        var id = nextId++, idleT = threads.filter(function (t) { return !t.task; });
        if (threads.length < core) { startThread(id); g.core.push(id); continue; }
        if (qtype === 'sq') { if (idleT.length) { idleT[0].task = id; idleT[0].left = TASK; idleT[0].idle = 0; g.hand.push(id); continue; } }
        else if (qtype === 'lbq' || queue.length < CAP) { queue.push(id); g.queue.push(id); continue; }
        if (threads.length < max) { startThread(id); g.extra.push(id); continue; }
        rejected++; g.reject.push(id);
      }
      function ids(a) { return a.map(function (x) { return '#' + x; }).join(', '); }
      var lines = [];
      if (g.core.length) lines.push(ids(g.core) + ': fewer than ' + core + ' threads existed, so each started a <b>new core thread</b> (even if another thread was idle).');
      if (g.hand.length) lines.push(ids(g.hand) + ': handed straight to an idle thread waiting in poll(). A SynchronousQueue has no room, so a hand-off works only if a thread is waiting.');
      if (g.queue.length) lines.push(ids(g.queue) + ': the core threads exist, so ' + (g.queue.length > 1 ? 'they went' : 'it went') + ' into the <b>queue</b>' + (qtype === 'lbq' ? ', which is unbounded: the offer never fails.' : ' (' + queue.length + ' of ' + CAP + ' slots now used).'));
      if (g.extra.length) lines.push(ids(g.extra) + ': the queue refused, and there were fewer than ' + max + ' threads, so each started an <b>extra thread</b>.');
      if (g.reject.length) lines.push(ids(g.reject) + ': queue full and ' + max + ' threads busy: <b>rejected</b>. The default AbortPolicy throws RejectedExecutionException to the caller.');
      msg = lines.join('<br>');
      draw();
    }
    k.loop(function (dt) {
      if (!threads) return;
      var changed = false;
      threads.forEach(function (t) {
        if (t.task) { t.left -= dt; if (t.left <= 0) { done++; t.task = null; t.idle = 0; changed = true; } }
        if (!t.task && queue.length && qtype !== 'sq') { t.task = queue.shift(); t.left = TASK; changed = true; }
        if (!t.task) t.idle += dt;
      });
      for (var i = threads.length - 1; i >= 0 && threads.length > core; i--) {
        if (!threads[i].task && threads[i].idle > KEEP) { threads.splice(i, 1); changed = true; msg = 'An extra thread was idle for keepAliveTime (5 s here, 60 s in newCachedThreadPool) and exited. The pool shrinks back toward ' + core + ' core threads.'; }
      }
      draw(changed);
    });

    function draw() {
      svg.textContent = '';
      var NW = narrow(), VW = NW ? 300 : 440, perRow = NW ? 4 : 8, sp = NW ? 72 : 54, bw = NW ? 64 : 48, rows = Math.ceil(max / perRow);
      var rejY = 100 + rows * 80, VH = rejY + 22;
      svg.setAttribute('viewBox', '0 0 ' + VW + ' ' + VH);
      svg.appendChild(k.s('text', { x: 8, y: 16, class: 'p40-t b', text: qtype === 'sq' ? 'queue: none (hand-off only)' : qtype === 'lbq' ? 'queue: unbounded' : 'queue: capacity ' + CAP }));
      var slots = qtype === 'abq' ? CAP : qtype === 'lbq' ? (NW ? 4 : 7) : 0;
      for (var i = 0; i < slots; i++) {
        var id = queue[i], x = 8 + i * 54;
        svg.appendChild(k.s('rect', { x: x, y: 26, width: 48, height: 32, rx: 7, class: 'p40-cell' + (id ? ' s-frontier' : '') }));
        if (id) svg.appendChild(k.s('text', { x: x + 24, y: 42, class: 'p40-ct', text: '#' + id }));
      }
      if (qtype === 'lbq') svg.appendChild(k.s('text', { x: 8 + slots * 54 + 4, y: 47, class: 'p40-t b', text: queue.length > slots ? '+' + (queue.length - slots) + ' more' : '…' }));
      if (qtype === 'sq') svg.appendChild(k.s('text', { x: 8, y: 46, class: 'p40-t', text: NW ? 'passes only to a waiting thread' : 'a task passes only to a thread that is already waiting' }));
      svg.appendChild(k.s('text', { x: 8, y: 86, class: 'p40-t b', text: 'threads: ' + threads.length + ' (core ' + core + ', max ' + max + ')' }));
      for (var j = 0; j < max; j++) {
        var t = threads[j], tx = 8 + (j % perRow) * sp, ty = 96 + Math.floor(j / perRow) * 80, cxm = tx + bw / 2;
        svg.appendChild(k.s('rect', { x: tx, y: ty, width: bw, height: 52, rx: 8, class: 'p40-cell' + (t ? (t.task ? ' s-active' : '') : ' s-dim'), 'stroke-dasharray': j >= core ? '5 4' : null }));
        svg.appendChild(k.s('text', { x: cxm, y: ty + 14, class: 'p40-ct', text: t ? 'T' + t.id : '' }));
        if (t && t.task) {
          svg.appendChild(k.s('text', { x: cxm, y: ty + 32, class: 'p40-ct', text: '#' + t.task }));
          svg.appendChild(k.s('rect', { x: tx + 5, y: ty + 43, width: (bw - 10) * Math.max(0, 1 - t.left / TASK), height: 4, rx: 2, class: 'p40-bar' }));
        } else if (t) svg.appendChild(k.s('text', { x: cxm, y: ty + 32, class: 'p40-ct', text: 'idle' }));
        svg.appendChild(k.s('text', { x: cxm, y: ty + 66, class: 'p40-t p40-c', text: j < core ? 'core' : 'extra' }));
      }
      svg.appendChild(k.s('rect', { x: 8, y: rejY - 4, width: 20, height: 18, rx: 5, class: 'p40-cell' + (rejected ? ' s-bad' : '') }));
      svg.appendChild(k.s('text', { x: 36, y: rejY + 10, class: 'p40-t ink', text: 'rejected: ' + rejected + '   finished: ' + done }));
      vars.set({ 'queued': queue.length, 'threads': threads.length, 'threads ever started': created });
      out.firstChild.innerHTML = msg || (qtype === 'lbq' ? 'With an unbounded queue the pool never grows past corePoolSize: the queue always accepts, so maximumPoolSize is never used. This is how <code>Executors.newFixedThreadPool</code> works. Submit 6 at once and watch the queue grow instead.' :
        qtype === 'sq' ? 'With a SynchronousQueue every task needs a thread right now, so the pool grows to maximumPoolSize quickly and then rejects. <code>Executors.newCachedThreadPool</code> uses this with an unlimited maximum.' :
          'The order of decisions: start a core thread, else queue the task, else start an extra thread up to the maximum, else reject. Submit 6 at once twice to see all four.');
    }
    reset();
  });

  /* ==================================================================
     7. Ring buffer with producer and consumer sequences
     ================================================================== */
  DSA.viz('p40-ring', function (body, k) {
    css();
    var size = 16, pRate = 4, cRate = 3;   // a ring of 16 slots
    var slots, cursor, consumed, waits, pAcc, cAcc, lastEv, waitingFor;
    var svg = k.s('svg', { viewBox: '0 0 440 236', role: 'img', 'aria-label': 'A ring of slots; the producer cursor P runs ahead and the consumer C follows; each slot shows the sequence number written into it' });
    var vars = k.vars(), out = note(k);
    var sP = k.slider({ label: 'Producer rate', min: 1, max: 12, value: pRate, width: 140, fmt: function (v) { return v + '/s'; }, on: function (v) { pRate = v; },
      help: 'Events written per second. Set it above the consumer rate and the gap between P and C grows until all 16 slots hold unread events; then the producer has to wait, and "events that had to wait" starts counting.' });
    var sCn = k.slider({ label: 'Consumer rate', min: 1, max: 12, value: cRate, width: 140, fmt: function (v) { return v + '/s'; }, on: function (v) { cRate = v; },
      help: 'Events read per second. Set it at or above the producer rate and C stays right behind P, so the ring never fills. A ring only absorbs short bursts; it cannot make up for a consumer that is slower on average.' });
    body.appendChild(k.tools(sP, sCn, k.button('Reset', reset)));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['frontier', 'published, not yet consumed'], ['active', 'just written'], ['compare', 'consumer reads next'], ['bad', 'producer must wait']]));
    body.appendChild(out);

    function reset() { slots = []; for (var i = 0; i < size; i++) slots.push(null); cursor = -1; consumed = -1; waits = 0; pAcc = 0; cAcc = 0; lastEv = null; waitingFor = -1; draw(); }
    k.loop(function (dt) {
      if (!slots) return;
      pAcc += dt * pRate / 1000; cAcc += dt * cRate / 1000;
      var ch = false;
      while (pAcc >= 1) {
        var next = cursor + 1;
        if (next - size > consumed) { pAcc = Math.min(pAcc, 1); if (waitingFor !== next) { waits++; waitingFor = next; ch = true; } lastEv = 'full'; break; }  // would overwrite an unread slot
        slots[next & (size - 1)] = next; cursor = next; pAcc -= 1; lastEv = 'pub'; ch = true;
      }
      while (cAcc >= 1) {
        if (consumed >= cursor) { cAcc = Math.min(cAcc, 1); break; }
        consumed++; cAcc -= 1; ch = true;
      }
      if (ch) draw();
    });

    function draw() {
      svg.textContent = '';
      var NW = narrow(), VW = NW ? 300 : 440, VH = NW ? 330 : 236;
      svg.setAttribute('viewBox', '0 0 ' + VW + ' ' + VH);
      var cx = NW ? 150 : 150, cy = 118, R = size === 16 ? 90 : 78, r = size === 16 ? 16 : 20;
      var full = cursor + 1 - size > consumed;
      for (var i = 0; i < size; i++) {
        var a = -Math.PI / 2 + i * 2 * Math.PI / size, x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
        var seq = slots[i], st = '';
        if (seq != null && seq > consumed) st = 'frontier';
        if (seq === cursor && cursor >= 0) st = full ? 'bad' : 'active';
        if (i === ((consumed + 1) & (size - 1)) && consumed < cursor) st = 'compare';
        svg.appendChild(k.s('circle', { cx: x, cy: y, r: r, class: 'p40-cell' + (st ? ' s-' + st : '') }));
        svg.appendChild(k.s('text', { x: x, y: y, class: 'p40-ct', text: seq == null ? '' : seq % 1000 }));
        var lx = cx + (R + r + 9) * Math.cos(a), ly = cy + (R + r + 9) * Math.sin(a);
        svg.appendChild(k.s('text', { x: lx, y: ly, class: 'p40-t p40-c', style: { fontSize: '11px' }, text: i }));
      }
      function marker(seq, lab, st, f) {
        if (seq < 0) return;
        var a = -Math.PI / 2 + (seq & (size - 1)) * 2 * Math.PI / size, rr = (R - r - 16) * f;
        svg.appendChild(tag(k, st, cx + rr * Math.cos(a), cy + rr * Math.sin(a), lab));
      }
      marker(cursor, 'P', full ? 'bad' : 'active', 1);
      marker(consumed, 'C', 'done', 0.55);
      var L = NW ? [[10, 256], [10, 278], [10, 304], [160, 256], [160, 278], [160, 304]] : [[300, 40], [300, 62], [300, 142], [300, 92], [300, 112], [300, 186]];
      svg.appendChild(k.s('text', { x: L[0][0], y: L[0][1], class: 'p40-t b', text: 'producer at ' + cursor }));
      svg.appendChild(k.s('text', { x: L[1][0], y: L[1][1], class: 'p40-t b', text: 'consumer at ' + consumed }));
      svg.appendChild(k.s('text', { x: L[2][0], y: L[2][1], class: 'p40-t', text: 'in the ring: ' + (cursor - consumed) + ' of ' + size }));
      svg.appendChild(k.s('rect', { x: L[2][0], y: L[2][1] + 10, width: 130, height: 10, rx: 5, class: 'p40-cell' }));
      svg.appendChild(k.s('rect', { x: L[2][0], y: L[2][1] + 10, width: 130 * (cursor - consumed) / size, height: 10, rx: 5, class: 'p40-cell ' + (full ? 's-bad' : 's-frontier') }));
      svg.appendChild(k.s('text', { x: L[3][0], y: L[3][1], class: 'p40-m', text: 'slot = seq & ' + (size - 1) }));
      if (cursor >= 0) svg.appendChild(k.s('text', { x: L[4][0], y: L[4][1], class: 'p40-m soft', text: cursor + ' & ' + (size - 1) + ' = ' + (cursor & (size - 1)) }));
      svg.appendChild(k.s('text', { x: L[5][0], y: L[5][1], class: 'p40-t' + (full ? ' b' : ''), text: full ? 'full: producer waits' : 'producer may write' }));
      vars.set({ 'events that had to wait for a free slot': waits });
      out.firstChild.innerHTML = full ? 'The next sequence, ' + (cursor + 1) + ', maps to slot ' + ((cursor + 1) & (size - 1)) + ', which still holds ' + slots[(cursor + 1) & (size - 1)] + ', not yet consumed. The producer must not lap the consumer, so it waits (spins, yields or parks, depending on the wait strategy). This is back-pressure with no lock.' :
        'Both sides only ever count up. The producer writes sequence s into slot s &amp; ' + (size - 1) + ' and then publishes its cursor; the consumer reads every sequence up to the cursor. Neither writes the other’s counter, so no CAS is needed with one producer. Make the producer faster than the consumer and watch the ring fill.';
    }
    reset();
  });

  /* ==================================================================
     8. Work stealing: fork/join over per-worker deques
     ================================================================== */
  DSA.viz('p40-steal', function (body, k) {
    css();
    var W = 3, LEAF = 8, TOTAL = 64, SEED = 3, mid = 'p40ws' + Math.floor(Math.random() * 1e6);
    var svg = k.s('svg', { viewBox: '0 0 440 236', role: 'img', 'aria-label': 'One column per worker: its current task on top and its deque below; thieves take from the bottom of another worker’s deque' });
    var vars = k.vars();
    var wSeg = k.seg([[2, '2 workers'], [3, '3 workers'], [4, '4 workers']], W, function (v) { W = v; build(); }, { name: 'Workers',
      help: 'How many workers share the job. Each extra worker starts idle and gets its first task by stealing. More workers finish the same 64 numbers in fewer rounds, as long as there are enough tasks to share.' });
    var lSeg = k.seg([[4, 'leaf 4'], [8, 'leaf 8'], [16, 'leaf 16']], LEAF, function (v) { LEAF = v; build(); }, { name: 'Leaf size',
      help: 'The largest range a worker sums directly instead of splitting it. A smaller leaf gives more splits and more tasks to share out. At leaf 16 there are only 4 leaves, so 3 workers finish no sooner than 2: the third finds little left to steal.' });
    body.appendChild(k.tools(wSeg, lSeg));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'task being run'], ['frontier', 'task waiting in a deque'], ['path', 'just stolen'], ['done', 'leaf finished']]));
    var player = k.player({ frames: [], draw: draw, interval: 1200 });

    function lab(r) { return r[0] + '–' + (r[1] - 1); }
    function build() {
      var rnd = k.rng(SEED * 31 + W * 7 + LEAF), ws = [], frames = [], steals = 0, leaves = [], tasks = 0;
      for (var i = 0; i < W; i++) ws.push({ cur: null, work: 0, dq: [] });
      ws[0].cur = [0, TOTAL];
      function snap(txt, ev) { frames.push({ ws: k.clone(ws), leaves: leaves.slice(), steals: steals, tasks: tasks, ev: ev || { stole: [] }, note: txt }); }
      snap('Sum the numbers 0 to ' + (TOTAL - 1) + ' with ' + W + ' workers. Worker W1 gets the whole range; the others have nothing yet. A range bigger than ' + LEAF + ' is split in half: the worker keeps the left half and pushes the right half on <b>top</b> of its own deque.');
      var guard = 0;
      while (leaves.length < TOTAL / LEAF && guard++ < 200) {
        var acts = [], ev = { stole: [] };
        for (var w = 0; w < W; w++) {
          var me = ws[w], nm = 'W' + (w + 1);
          if (me.cur && me.work > 0) {
            if (--me.work === 0) { leaves.push({ r: me.cur, w: w }); acts.push(nm + ' finishes leaf ' + lab(me.cur)); me.cur = null; }
            else acts.push(nm + ' adds up ' + lab(me.cur));
            continue;
          }
          if (me.cur) {
            var r = me.cur;
            if (r[1] - r[0] > LEAF) {
              var m = (r[0] + r[1]) >> 1;
              me.dq.push([m, r[1]]); me.cur = [r[0], m]; tasks++;
              acts.push(nm + ' splits ' + lab(r) + ', pushes ' + lab([m, r[1]]) + ' on top');
            } else { me.work = 1; acts.push(nm + ' starts leaf ' + lab(r)); }
            continue;
          }
          if (me.dq.length) { me.cur = me.dq.pop(); acts.push(nm + ' pops ' + lab(me.cur) + ' from its own top'); continue; }
          var victims = []; for (var v = 0; v < W; v++) if (v !== w && ws[v].dq.length) victims.push(v);
          if (victims.length) {
            var vi = victims[Math.floor(rnd() * victims.length)];
            me.cur = ws[vi].dq.shift(); steals++; ev.stole.push([vi, w]);
            acts.push('<b>' + nm + ' steals ' + lab(me.cur) + ' from the bottom of W' + (vi + 1) + '</b>');
          } else acts.push(nm + ' is idle');
        }
        snap(acts.join('; ') + '.', ev);
      }
      snap('All ' + (TOTAL / LEAF) + ' leaves are done in ' + (frames.length - 1) + ' rounds with ' + steals + ' steal' + (steals === 1 ? '' : 's') + '. Thieves took from the bottom, where the oldest and biggest ranges wait, so each steal brought a big piece of work and steals stayed rare. Owners worked at the top, on the newest and smallest pieces.');
      player.set(frames);
    }

    function draw(f) {
      svg.textContent = '';
      svg.appendChild(arrowDefs(k, mid));
      var VW = narrow() ? 320 : 440, cw = VW / W, chipW = Math.min(96, cw - 18), ch = 22, base = 172;
      svg.setAttribute('viewBox', '0 0 ' + VW + ' 236');
      f.ws.forEach(function (wk, w) {
        var x = w * cw + cw / 2;
        svg.appendChild(k.s('text', { x: x, y: 14, class: 'p40-t b p40-c', text: 'W' + (w + 1) }));
        var stolen = f.ev.stole.some(function (s) { return s[1] === w; });
        svg.appendChild(k.s('rect', { x: x - chipW / 2, y: 26, width: chipW, height: ch, rx: 6, class: 'p40-cell' + (wk.cur ? (stolen ? ' s-path' : ' s-active') : ' s-dim') }));
        svg.appendChild(k.s('text', { x: x, y: 37, class: 'p40-ct', text: wk.cur ? lab(wk.cur) : 'idle' }));
        svg.appendChild(k.s('rect', { x: x - chipW / 2 - 4, y: 62, width: chipW + 8, height: base - 62 + 4, rx: 8, class: 'p40-box', 'stroke-dasharray': '4 4' }));
        wk.dq.forEach(function (r, i) {
          var y = base - (i + 1) * (ch + 3);
          svg.appendChild(k.s('rect', { x: x - chipW / 2, y: y, width: chipW, height: ch, rx: 6, class: 'p40-cell s-frontier' }));
          svg.appendChild(k.s('text', { x: x, y: y + ch / 2, class: 'p40-ct', text: lab(r) }));
        });
        svg.appendChild(k.s('text', { x: x, y: 70 - 14, class: 'p40-t p40-c', style: { fontSize: '11px' }, text: 'owner' }));
        if (!f.ev.stole.some(function (s) { return s[0] === w; })) svg.appendChild(k.s('text', { x: x, y: base + 18, class: 'p40-t p40-c', style: { fontSize: '11px' }, text: 'thieves' }));
      });
      f.ev.stole.forEach(function (s) {
        var x1 = s[0] * cw + cw / 2, x2 = s[1] * cw + cw / 2, sg = x2 > x1 ? 1 : -1, gw = Math.min(chipW, 70), gy = base + 8;
        var r = f.ws[s[1]].cur;
        svg.appendChild(k.s('rect', { x: x1 - gw / 2, y: gy, width: gw, height: 18, rx: 6, class: 'p40-cell s-path', style: { fillOpacity: '.35' }, 'stroke-dasharray': '4 3' }));
        if (r) svg.appendChild(k.s('text', { x: x1, y: gy + 9, class: 'p40-ct', text: lab(r) }));
        var ax = x1 + sg * gw / 2, ay = gy + 9, bx = x2 - sg * chipW / 2, by = 37;
        svg.appendChild(k.s('path', { d: 'M' + ax + ',' + ay + ' C' + (ax + sg * 30) + ',' + ay + ' ' + (bx - sg * 30) + ',' + by + ' ' + bx + ',' + by, class: 'p40-edge', 'marker-end': 'url(#' + mid + ')', style: { stroke: 'var(--v-path)', strokeWidth: '2.4' } }));
      });
      var nL = TOTAL / LEAF, lw = Math.min(26, (VW - 16 - (nL - 1) * 3) / nL);
      for (var i = 0; i < nL; i++) {
        var done = f.leaves.some(function (l) { return l.r[0] === i * LEAF; });
        svg.appendChild(k.s('rect', { x: 8 + i * (lw + 3), y: 210, width: lw, height: 16, rx: 4, class: 'p40-cell' + (done ? ' s-done' : '') }));
      }
      vars.set({ 'leaves done': f.leaves.length + ' / ' + nL, steals: f.steals, splits: f.tasks });
    }
    build();
  });
})();
