/* Widgets for pages/11-concurrency.html
   p11-seat      Ravi and Meera book a seat: the reader steps each thread one line at a time,
                 with no fix, synchronized, a lock per seat or compare-and-set, on the same
                 seat or on two different seats; tickets per seat and the invariant
   p11-queue     producers and consumers joined by a bounded or unbounded queue (k.loop):
                 back-pressure versus a queue that grows and orders that wait longer
   p11-quiz      "which tool?": ten LLD situations, pick a tool, read why
   p11-deadlock  Asha -> Ravi and Ravi -> Asha: a wait-for graph, with and without lock ordering
   p11-gran      threads hitting spots under one global lock, 4 stripes or a lock per spot:
                 a time chart of holding and waiting, ops done and time spent waiting
   p11-opt       optimistic retries versus pessimistic waits as the number of rows shrinks
   Names and behaviour match code/11-concurrency/*.java and code-py/11-concurrency/*.py. */

(function () {
  if (document.getElementById('p11-style')) return;
  var st = document.createElement('style');
  st.id = 'p11-style';
  st.textContent =
    '.p11-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px;margin-top:8px}' +
    '.p11-th{border:1.5px solid var(--l,var(--border));border-radius:10px;padding:8px 10px;background:color-mix(in srgb,var(--f,var(--bg-card)) 10%,var(--bg-card));min-width:0}' +
    '.p11-th h5{margin:0 0 6px;font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft)}' +
    '.p11-th .codepanel{font-size:.78rem}' +
    '.p11-st{margin-top:6px;font:600 .84rem/1.4 var(--sans);min-height:1.4em}' +
    '.p11-seats{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}' +
    '.p11-seat{flex:1 1 140px;border:1.5px solid var(--l,var(--border));border-radius:10px;padding:6px 10px;background:color-mix(in srgb,var(--f,var(--bg-card)) 16%,var(--bg-card));font:500 .86rem/1.45 var(--sans)}' +
    '.p11-seat b{font:700 .95rem var(--sans)}' +
    '.p11-q{font:600 .98rem/1.45 var(--sans);margin:6px 0 8px}' +
    '.p11-opts{display:flex;flex-wrap:wrap;gap:6px}' +
    '.p11-opts .viz-btn{flex:1 1 180px;justify-content:flex-start;text-align:left}' +
    '.p11-opts .viz-btn.s-done{border-color:var(--v-done);background:color-mix(in srgb,var(--v-done) 18%,var(--bg-card))}' +
    '.p11-opts .viz-btn.s-bad{border-color:var(--v-bad);background:color-mix(in srgb,var(--v-bad) 14%,var(--bg-card))}' +
    '.p11-box{fill:color-mix(in srgb,var(--f,var(--bg-card)) 18%,var(--bg-card));stroke:var(--l,var(--border-strong));stroke-width:1.6;transition:fill .25s,stroke .25s}' +
    '.p11-slot{fill:var(--bg-inset);stroke:var(--border-strong);stroke-width:1}' +
    '.p11-slot.s-frontier,.p11-slot.s-bad{fill:var(--f);stroke:var(--l)}' +
    '.p11-t{fill:var(--text);font:600 12px var(--sans)}' +
    '.p11-ts{fill:var(--text-soft);font:600 12px var(--sans)}' +
    '.p11-edge{stroke:var(--l,var(--border-strong));stroke-width:2.4;fill:none}' +
    '.p11-edge.dash{stroke-dasharray:6 4}' +
    '.p11-head{fill:var(--l,var(--border-strong))}' +
    '.p11-elbl{fill:var(--l,var(--text-soft));font:700 12px var(--sans)}' +
    '.p11-cell{fill:var(--f,var(--bg-inset));stroke:var(--bg-card);stroke-width:1}' +
    '.p11-cell.s-dim{fill:var(--bg-inset)}' +
    '.p11-bar{fill:var(--f);stroke:var(--l);stroke-width:1}' +
    '.p11-ax{stroke:var(--border-strong);stroke-width:1}';
  document.head.appendChild(st);
})();

function p11Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}

/* ================= the double-booking race, stepped by the reader ================= */
DSA.viz('p11-seat', function (body, k) {
  var fix = 'none', seats = 'same';
  var CODE = {
    none: [
      'boolean book(String seat, String me) {',
      '  if (owner.get(seat) == null) {',
      '    owner.put(seat, me);',
      '    return ticket(seat, me);',
      '  }',
      '  return false;',
      '}'],
    sync: [
      'synchronized boolean book(',
      '    String seat, String me) {',
      '  if (owner.get(seat) == null) {',
      '    owner.put(seat, me);',
      '    return ticket(seat, me);',
      '  }',
      '  return false;',
      '} // leaving releases the lock'],
    seat: [
      'Lock l = locks.computeIfAbsent(',
      '    seat, s -> new ReentrantLock());',
      'l.lock();',
      'try {',
      '  if (owner.get(seat) == null) {',
      '    owner.put(seat, me);',
      '    return ticket(seat, me);',
      '  }',
      '  return false;',
      '} finally { l.unlock(); }'],
    cas: [
      'AtomicReference<String> o =',
      '    owner.get(seat);',
      'if (o.compareAndSet(null, me))',
      '  return ticket(seat, me);',
      'return false;']
  };
  /* each op: the code lines it runs, and what it does; returns a caption */
  function lockName(t) { return fix === 'sync' ? 'service' : 'seat ' + t.seat; }
  function take(S, t) {
    var L = lockName(t);
    if (S.locks[L] && S.locks[L] !== t.name) { t.waiting = L; return null; }
    S.locks[L] = t.name; t.waiting = null; return L;
  }
  function release(S, t) { var L = lockName(t); if (S.locks[L] === t.name) delete S.locks[L]; }
  function check(S, t, next, no) {
    t.saw = S.owner[t.seat] || null;
    t.pc = t.saw ? no : next;
    return t.name + ' checks <code>owner.get("' + t.seat + '")</code>: ' + (t.saw ? '<b>' + t.saw + '</b>, so the seat is taken.' : '<b>null</b>, the seat looks free.');
  }
  function put(S, t, next) {
    var prev = S.owner[t.seat];
    S.owner[t.seat] = t.name; t.pc = next;
    return prev ? t.name + ' writes himself as owner of ' + t.seat + ', <b>overwriting ' + prev + '</b>. He decided on what he saw earlier, and that is out of date.' : t.name + ' writes himself as owner of ' + t.seat + '.';
  }
  function ticket(S, t) {
    S.tickets[t.seat] = (S.tickets[t.seat] || 0) + 1; t.pc = -1; t.result = 'ticket';
    return t.name + ' gets a ticket for ' + t.seat + '. Tickets for ' + t.seat + ': <b>' + S.tickets[t.seat] + '</b>.';
  }
  function refused(t) { t.pc = -1; t.result = 'refused'; return t.name + ' is told <b>sorry, ' + t.seat + ' is taken</b>. Correct.'; }
  var OPS = {
    none: [
      { line: 2, run: function (S, t) { return check(S, t, 1, 3); } },
      { line: 3, run: function (S, t) { return put(S, t, 2); } },
      { line: 4, run: function (S, t) { return ticket(S, t); } },
      { line: 6, run: function (S, t) { return refused(t); } }],
    sync: [
      { line: [1, 2], run: function (S, t) { if (!take(S, t)) return null; t.pc = 1; return t.name + ' takes the service lock. Nobody else can enter <code>book</code> now, for any seat.'; } },
      { line: 3, run: function (S, t) { return check(S, t, 2, 4); } },
      { line: 4, run: function (S, t) { return put(S, t, 3); } },
      { line: [5, 8], run: function (S, t) { var m = ticket(S, t); release(S, t); return m + ' Returning releases the lock.'; } },
      { line: [7, 8], run: function (S, t) { var m = refused(t); release(S, t); return m + ' Returning releases the lock.'; } }],
    seat: [
      { line: [1, 2, 3], run: function (S, t) { if (!take(S, t)) return null; t.pc = 1; return t.name + ' takes the lock for seat <b>' + t.seat + '</b>. Bookings for other seats are not affected.'; } },
      { line: 5, run: function (S, t) { return check(S, t, 2, 4); } },
      { line: 6, run: function (S, t) { return put(S, t, 3); } },
      { line: [7, 10], run: function (S, t) { var m = ticket(S, t); release(S, t); return m + ' <code>finally</code> unlocks ' + t.seat + '.'; } },
      { line: [9, 10], run: function (S, t) { var m = refused(t); release(S, t); return m + ' <code>finally</code> unlocks ' + t.seat + '.'; } }],
    cas: [
      { line: 3, run: function (S, t) {
        if (!S.owner[t.seat]) { S.owner[t.seat] = t.name; t.pc = 1; return t.name + '\'s <code>compareAndSet(null, ' + t.name + ')</code> finds <b>null</b> and sets ' + t.seat + ' to ' + t.name + ', as one step: nobody can run between the check and the set. It returns true.'; }
        t.pc = 2; return t.name + '\'s <code>compareAndSet(null, ' + t.name + ')</code> finds <b>' + S.owner[t.seat] + '</b>, not null, so it changes nothing and returns false.';
      } },
      { line: 4, run: function (S, t) { return ticket(S, t); } },
      { line: 5, run: function (S, t) { return refused(t); } }]
  };
  var S, panels = {};
  function fresh() {
    S = { owner: {}, tickets: {}, locks: {}, th: {
      Ravi: { name: 'Ravi', seat: 'A5', pc: 0, saw: undefined, waiting: null, result: null },
      Meera: { name: 'Meera', seat: seats === 'same' ? 'A5' : 'A6', pc: 0, saw: undefined, waiting: null, result: null } } };
  }
  var fixSeg = k.seg([['none', 'No fix'], ['sync', 'synchronized'], ['seat', 'Lock per seat'], ['cas', 'CAS']], fix, function (v) { fix = v; build(); draw('Code changed to <b>' + label() + '</b>. Both threads start again from the top.'); }, {
    name: 'Fix',
    help: 'Which version of <code>book</code> both threads run. <b>No fix</b> leaves a gap between check and act. <b>synchronized</b> is one lock for the whole service. <b>Lock per seat</b> is one <code>ReentrantLock</code> per seat. <b>CAS</b> claims the seat with <code>compareAndSet(null, me)</code>. Run the same order of steps on each and compare the tickets.'
  });
  var seatSeg = k.seg([['same', 'Both want A5'], ['diff', 'A5 and A6']], seats, function (v) { seats = v; build(); draw(); }, {
    name: 'Seats',
    help: '<b>Both want A5</b> is the race. <b>A5 and A6</b> shows the cost of a lock that is too big: with synchronized, Meera waits for Ravi even though they want different seats; with a lock per seat she does not.'
  });
  var bR = k.button('Step Ravi', function () { step('Ravi'); }, 'primary');
  var bM = k.button('Step Meera', function () { step('Meera'); }, 'primary');
  var bBad = k.button('Play the bad order', function () { badOrder(); });
  var stepRow = k.tools(bR, bM, bBad);
  k.explain('Step Ravi / Step Meera / Play the bad order', 'Each Step runs the next highlighted line of that thread, so you decide the interleaving, as the operating system would. <b>Play the bad order</b> restarts and runs Ravi, Meera, Ravi, Meera…: both check before either acts, which is the order the barrier in <code>SeatBooking.java</code> forces.', stepRow);
  var reset = k.button('Reset', function () { stopAuto(); fresh(); draw(); });
  stepRow.appendChild(reset);
  var vars = k.vars(), note = p11Note(k);
  var two = k.h('div', { class: 'p11-two' });
  var seatsEl = k.h('div', { class: 'p11-seats' });
  function label() { return { none: 'no fix', sync: 'synchronized', seat: 'a lock per seat', cas: 'compare-and-set' }[fix]; }
  function build() {
    stopAuto(); fresh();
    two.textContent = '';
    ['Ravi', 'Meera'].forEach(function (n) {
      var c = k.code(CODE[fix].join('\n'));
      var st = k.h('div', { class: 'p11-st' });
      var head = k.h('h5');
      var box = k.h('div', { class: 'p11-th' }, head, c.el, st);
      panels[n] = { code: c, st: st, head: head, box: box };
      two.appendChild(box);
    });
  }
  function step(n) {
    var t = S.th[n];
    if (t.pc < 0) { draw(n + ' has finished (' + (t.result === 'ticket' ? 'got a ticket' : 'was refused') + '). Step the other thread.'); return; }
    var msg = OPS[fix][t.pc].run(S, t);
    if (msg == null) msg = '<b>' + n + ' waits.</b> The lock for ' + t.waiting + ' is held by ' + S.locks[t.waiting] + ', so ' + n + ' is blocked and runs nothing. Step ' + S.locks[t.waiting] + ' until the lock is released.';
    else if (S.th.Ravi.pc < 0 && S.th.Meera.pc < 0) msg += ' ' + summary();
    draw(msg);
  }
  function summary() {
    var a5 = S.tickets.A5 || 0;
    if (a5 > 1) return '<b>A5 is sold twice.</b> Two tickets, and the map names only ' + S.owner.A5 + '. Both threads passed the check before either acted.';
    if (seats === 'diff') return 'Both seats sold once each.' + (fix === 'sync' ? ' With one service lock, Meera had to wait although she wanted a different seat.' : '');
    return 'Exactly one ticket for A5. The invariant held.';
  }
  var timer = null;
  function stopAuto() { if (timer) { clearInterval(timer); timer = null; } }
  function badOrder() {
    stopAuto(); fresh();
    var seq = [], i = 0;
    for (var n = 0; n < 12; n++) seq.push(n % 2 ? 'Meera' : 'Ravi');
    draw('Ravi and Meera alternate, one line each.');
    var go = function () {
      while (i < seq.length && S.th[seq[i]].pc < 0) i++;
      if (i >= seq.length || (S.th.Ravi.pc < 0 && S.th.Meera.pc < 0)) { stopAuto(); return; }
      step(seq[i++]);
    };
    if (k.reduced) { while (i < seq.length && !(S.th.Ravi.pc < 0 && S.th.Meera.pc < 0)) go(); return; }
    go();
    timer = setInterval(go, 900);
  }
  function draw(msg) {
    ['Ravi', 'Meera'].forEach(function (n) {
      var t = S.th[n], p = panels[n];
      p.head.textContent = n + ' · wants ' + t.seat;
      var op = t.pc >= 0 ? OPS[fix][t.pc] : null;
      p.code.line(op ? op.line : null);
      var st = t.waiting ? 'bad' : t.result === 'ticket' ? ((S.tickets[t.seat] || 0) > 1 ? 'bad' : 'done') : t.result === 'refused' ? 'compare' : t.pc > 0 ? 'active' : '';
      p.box.className = 'p11-th' + (st ? ' s-' + st : '');
      p.st.innerHTML = t.waiting ? 'blocked: waiting for the ' + t.waiting + ' lock'
        : t.result === 'ticket' ? 'done: got a ticket' : t.result === 'refused' ? 'done: refused'
        : t.saw === undefined ? 'next: the highlighted line' : 'saw: ' + (t.saw ? t.saw : 'free');
    });
    seatsEl.textContent = '';
    (seats === 'same' ? ['A5'] : ['A5', 'A6']).forEach(function (s) {
      var n = S.tickets[s] || 0;
      var lk = fix === 'sync' ? S.locks.service : fix === 'seat' ? S.locks['seat ' + s] : null;
      seatsEl.appendChild(k.h('div', { class: 'p11-seat' + (n > 1 ? ' s-bad' : n === 1 ? ' s-done' : '') },
        k.h('b', { text: 'Seat ' + s }), k.h('br'),
        'owner: ' + (S.owner[s] || 'none'), k.h('br'),
        'tickets: ' + n + (fix === 'seat' ? ' · lock: ' + (lk || 'free') : '')));
    });
    var a5 = S.tickets.A5 || 0, a6 = S.tickets.A6 || 0;
    var v = { 'tickets A5': a5 };
    if (seats === 'diff') v['tickets A6'] = a6;
    if (fix === 'sync') v['service lock'] = S.locks.service || 'free';
    v['≤ 1 ticket per seat'] = a5 > 1 || a6 > 1 ? 'BROKEN' : 'holds';
    vars.set(v);
    note.say(msg || ('Both threads are about to run <b>' + label() + '</b>' + (seats === 'same' ? ' for seat A5' : ' (Ravi A5, Meera A6)') + '. The highlighted line is the next one each will run. Press Step Ravi or Step Meera.'));
  }
  body.appendChild(k.tools(fixSeg, seatSeg));
  body.appendChild(stepRow);
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(two);
  body.appendChild(seatsEl);
  body.appendChild(k.legend([['active', 'running'], ['bad', 'blocked, or a broken invariant'], ['done', 'got the seat'], ['compare', 'correctly refused']]));
  build(); draw();
});

/* ================= producers, consumers and a bounded queue ================= */
DSA.viz('p11-queue', function (body, k) {
  var CAP = 6, SHOW = 12;
  var prod = 6, cons = 4, bounded = true;
  var S;
  function fresh() { S = { q: [], t: 0, pAcc: 0, cAcc: 0, produced: 0, handled: 0, blocked: false, blockedTime: 0, lastWait: 0, seq: 0, msgT: -1 }; }
  var svg = k.s('svg', { viewBox: '0 0 440 132', role: 'img', 'aria-label': 'producers, a queue and consumers' });
  var pSl = k.slider({ label: 'Producers:', min: 1, max: 10, value: prod, fmt: function (v) { return v + ' orders/s'; }, width: 150,
    on: function (v) { prod = v; },
    help: 'How fast checkout threads create orders. Above the consumer speed, the queue starts to fill.' });
  var cSl = k.slider({ label: 'Consumers:', min: 1, max: 10, value: cons, fmt: function (v) { return v + ' orders/s'; }, width: 150,
    on: function (v) { cons = v; },
    help: 'How fast the payment workers handle orders. Raise it above the producer speed and the queue drains.' });
  var modeSeg = k.seg([['b', 'Bounded (' + CAP + ')'], ['u', 'Unbounded']], 'b', function (v) { bounded = v === 'b'; fresh(); }, {
    name: 'Queue',
    help: '<b>Bounded</b> is <code>ArrayBlockingQueue(6)</code>: when 6 orders wait, <code>put</code> blocks and the producers turn red. <b>Unbounded</b> is <code>LinkedBlockingQueue()</code>: producers never wait, the queue grows, and each new order waits longer. Switching restarts the run.'
  });
  var vars = k.vars({ flash: false }), note = p11Note(k);
  function draw() {
    svg.textContent = '';
    var S2 = k.s;
    var pst = S.blocked ? 'bad' : 'active';
    svg.appendChild(S2('rect', { class: 'p11-box s-' + pst, x: 4, y: 30, width: 86, height: 62, rx: 8 }));
    svg.appendChild(S2('text', { class: 'p11-t', x: 47, y: 56, 'text-anchor': 'middle', text: 'checkout' }));
    svg.appendChild(S2('text', { class: 'p11-ts', x: 47, y: 76, 'text-anchor': 'middle', text: S.blocked ? 'in put()' : 'producing' }));
    svg.appendChild(S2('rect', { class: 'p11-box s-done', x: 350, y: 30, width: 86, height: 62, rx: 8 }));
    svg.appendChild(S2('text', { class: 'p11-t', x: 393, y: 56, 'text-anchor': 'middle', text: 'payment' }));
    svg.appendChild(S2('text', { class: 'p11-ts', x: 393, y: 76, 'text-anchor': 'middle', text: S.q.length ? 'working' : 'in take()' }));
    var n = bounded ? CAP : SHOW, x0 = 100, w = (340 - x0) / n;
    for (var i = 0; i < n; i++) {
      var filled = i < S.q.length;
      // queue head (oldest) on the right, next to the consumers
      var x = 340 - (i + 1) * w;
      svg.appendChild(S2('rect', { class: 'p11-slot' + (filled ? (bounded ? ' s-frontier' : (S.q.length > SHOW ? ' s-bad' : ' s-frontier')) : ''), x: x + 1.5, y: 44, width: w - 3, height: 34, rx: 4 }));
    }
    var cap = bounded ? 'capacity ' + CAP : 'no capacity limit';
    svg.appendChild(S2('text', { class: 'p11-ts', x: 220, y: 30, 'text-anchor': 'middle', text: 'queue · ' + cap }));
    svg.appendChild(S2('text', { class: 'p11-ts', x: 220, y: 100, 'text-anchor': 'middle', text: S.q.length > n ? '+' + (S.q.length - n) + ' more waiting' : S.q.length + ' waiting' }));
    svg.appendChild(S2('text', { class: 'p11-ts', x: 220, y: 124, 'text-anchor': 'middle', text: 'new orders enter left · oldest leaves right' }));
    var oldest = S.q.length ? S.t - S.q[0] : 0;
    vars.set({ 'in queue': S.q.length, produced: S.produced, handled: S.handled, 'oldest waits': oldest.toFixed(1) + ' s', producers: S.blocked ? 'waiting in put()' : 'running' });
  }
  function say() {
    var oldest = S.q.length ? S.t - S.q[0] : 0, msg;
    if (prod <= cons) msg = 'Consumers keep up (' + cons + ' ≥ ' + prod + ' orders/s), so the queue stays short and nobody waits long. A queue only absorbs short bursts; push the producers above the consumers.';
    else if (bounded && S.blocked) msg = '<b>Back-pressure.</b> The queue is full (' + CAP + ' orders), so <code>put</code> blocks and checkout runs at the consumers\' speed, ' + cons + ' orders/s. No order waits more than about ' + (CAP / cons).toFixed(1) + ' s in the queue, and memory stays fixed. In a real API, <code>offer</code> with a timeout would answer "busy, try again" here.';
    else if (bounded) msg = 'Producers (' + prod + '/s) are faster than consumers (' + cons + '/s), so the queue fills by about ' + (prod - cons) + ' orders a second. It will be full in a moment.';
    else msg = '<b>No back-pressure.</b> Producers never wait, so the queue grows by about ' + (prod - cons) + ' orders every second: ' + S.q.length + ' now. The oldest order has waited ' + oldest.toFixed(1) + ' s and that keeps rising. Left running, memory runs out.';
    note.say(msg);
  }
  k.loop(function (dt) {
    var d = dt / 1000;
    S.t += d;
    S.pAcc += d * prod;
    S.blocked = false;
    while (S.pAcc >= 1) {
      if (bounded && S.q.length >= CAP) { S.blocked = true; S.pAcc = 1; break; }
      if (S.q.length >= 999) { S.pAcc = 0; break; }
      S.q.push(S.t); S.produced++; S.pAcc -= 1;
    }
    S.cAcc += d * cons;
    while (S.cAcc >= 1 && S.q.length) { S.lastWait = S.t - S.q.shift(); S.handled++; S.cAcc -= 1; if (bounded && S.q.length < CAP && S.pAcc >= 1) { S.q.push(S.t); S.produced++; S.pAcc -= 1; } }
    if (!S.q.length) S.cAcc = Math.min(S.cAcc, 1);
    S.blocked = bounded && S.q.length >= CAP;   // a full queue means the next put() waits
    draw();
    if (S.t - S.msgT > 0.6) { S.msgT = S.t; say(); }
  });
  var reset = k.button('Reset', function () { fresh(); draw(); say(); });
  body.appendChild(k.tools(pSl, cSl));
  body.appendChild(k.tools(modeSeg, reset));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'producing'], ['bad', 'producer blocked, or a queue past the drawing'], ['frontier', 'order waiting'], ['done', 'consumer']]));
  fresh(); draw(); say();
});

/* ================= which tool? ================= */
DSA.viz('p11-quiz', function (body, k) {
  var QS = [
    { q: 'A metrics service counts page views from 64 request threads. A dashboard reads the total once a minute.',
      o: ['LongAdder', 'synchronized method', 'ReadWriteLock', 'Semaphore'], a: 0,
      w: ['Many writers, rare reads: <code>LongAdder</code> spreads the additions over cells so threads rarely touch the same memory, and <code>sum()</code> adds them up for the dashboard.',
          'Correct, but all 64 threads queue on one lock for a one-line addition. <code>LongAdder</code> (or <code>AtomicLong</code>) needs no lock.',
          'A read-write lock helps when reads are many; here writes are many, and every write would need the exclusive lock.',
          'A semaphore limits how many threads run at once. It does not count anything for you.'] },
    { q: 'The EV charging bay of a parking lot has 3 chargers. A fourth car must wait, at most 2 minutes, for one to free up.',
      o: ['AtomicInteger', 'Semaphore(3) with tryAcquire(timeout)', 'ConcurrentHashMap', 'BlockingQueue'], a: 1,
      w: ['An atomic counter can count cars, but a car that finds 0 left must spin or sleep in a loop; it has no "wait up to 2 minutes".',
          '"At most N at once" is exactly a semaphore: 3 permits, one per charger, and <code>tryAcquire(2, MINUTES)</code> gives the time limit. A free-charger list tells the car which one.',
          'A map can record who is on which charger, but it does not make the fourth car wait.',
          'A queue hands work between threads; here the cars are the threads, and they need a limit, not a hand-over.'] },
    { q: 'Claim seat A5 for a user if nobody has it. Thousands of seats, many shows.',
      o: ['One synchronized method for all bookings', 'ConcurrentHashMap.putIfAbsent per show', 'volatile Map field', 'LongAdder'], a: 1,
      w: ['Correct but every booking in the whole cinema waits on one lock, even for different shows.',
          '<code>putIfAbsent</code> is check-and-claim in one atomic step for that key. Different seats and shows never wait for each other. In the database, a unique index on (show, seat) backs it up.',
          '<code>volatile</code> makes the reference visible; it does nothing to make check-then-put one step.',
          'A counter does not record who owns which seat.'] },
    { q: 'A price list is read 10,000 times a second and replaced twice a day.',
      o: ['synchronized getter and setter', 'An immutable snapshot in a volatile field', 'Semaphore', 'tryLock'], a: 1,
      w: ['Readers would wait for each other although none of them writes.',
          'Readers read one reference with no lock; the writer builds a whole new immutable list and swaps it in. A reader sees the old list or the new one, never a mix. (A ReadWriteLock also works, with more cost per read.)',
          'Nothing here needs a limit on how many threads run.',
          'A lock with a timeout solves waiting too long; here readers should not lock at all.'] },
    { q: 'Move ₹500 from wallet W-1 to wallet W-2. Another thread may move money from W-2 to W-1 at the same moment.',
      o: ['Two AtomicLongs, one per balance', 'Lock both wallets, smaller id first', 'Lock from, then to', 'ConcurrentHashMap.merge twice'], a: 1,
      w: ['Two atomic updates are two steps: between them money has left one wallet and not reached the other, and the balance check is not protected.',
          'Both balances and the check must change as one step, so lock both. Taking them in id order means both transfers reach for the same lock first, and a deadlock cycle cannot form.',
          'This deadlocks: W-1 → W-2 holds W-1 and waits for W-2 while W-2 → W-1 holds W-2 and waits for W-1.',
          'Each merge is atomic for one key; two merges are two steps, and a reader between them sees money missing.'] },
    { q: 'At a sale, checkout creates orders faster than the payment service can process them for a few minutes.',
      o: ['Unbounded queue', 'Bounded BlockingQueue + worker pool', 'A thread per order', 'CopyOnWriteArrayList'], a: 1,
      w: ['It never pushes back: it grows for as long as the sale lasts, and every order waits longer.',
          'The bounded queue absorbs the burst, and when it is full, <code>put</code> waits or <code>offer(timeout)</code> answers "busy". That is back-pressure; the pool size caps the load on payments.',
          'Thousands of threads all calling payments at once overload the payment service, and nothing limits them.',
          'Copy-on-write suits lists that rarely change; a queue of orders changes all the time.'] },
    { q: 'A request should give up and answer "account busy, try again" if it cannot get the account within 200 ms.',
      o: ['synchronized', 'ReentrantLock.tryLock(200, MILLISECONDS)', 'volatile', 'LongAdder'], a: 1,
      w: ['A thread waiting for a monitor cannot time out.',
          '<code>tryLock</code> with a timeout returns false after 200 ms, and the request can answer instead of hanging.',
          'Visibility only; it does not lock.',
          'A counter; unrelated.'] },
    { q: 'Count tickets sold per show, from many booking threads.',
      o: ['map.put(show, map.get(show) + 1)', 'ConcurrentHashMap.merge(show, 1, Integer::sum)', 'A HashMap', 'One AtomicInteger for all shows'], a: 1,
      w: ['get then put is read-modify-write in two calls: two threads read 7 and both write 8.',
          '<code>merge</code> does the read, the add and the write for that key as one atomic step, and shows do not block each other.',
          'Not thread-safe at all: concurrent writes can corrupt it.',
          'One counter loses the per-show split.'] },
    { q: 'Update a user\'s wallet row in the database. Two writes to the same wallet at once are rare.',
      o: ['A Java synchronized block', 'Version column (optimistic)', 'SELECT … FOR UPDATE on every read', 'Semaphore(1)'], a: 1,
      w: ['A Java lock protects one process; the service runs on several servers.',
          'With rare conflicts, optimistic wins: <code>UPDATE … WHERE id = ? AND version = ?</code>, retry on 0 rows. No lock is held while the code works. JPA\'s <code>@Version</code> does this.',
          'Correct, but it locks rows on every request for a conflict that almost never happens. Better for a hot row.',
          'A Java semaphore also only works inside one process.'] },
    { q: 'Give each new booking a unique number, from many threads.',
      o: ['AtomicLong.incrementAndGet()', 'A long field with count++', 'ReadWriteLock', 'BlockingQueue'], a: 0,
      w: ['One atomic read-add-write per call: no two threads ever get the same number, and no lock is needed.',
          '<code>count++</code> is read-modify-write: two threads can read the same value and hand out the same number.',
          'Far more machinery than one number needs.',
          'A queue of pre-made numbers works but is more than needed.'] }
  ];
  var qi = 0, picked = -1, right = 0, tried = 0;
  var qEl = k.h('div', { class: 'p11-q' });
  var opts = k.h('div', { class: 'p11-opts viz-tools' });
  k.explain('Answer buttons', 'Pick the tool you would use. Your pick turns green if it fits best, red if not, and the caption explains your pick; the best answer is marked green too.', opts);
  var next = k.button('Next situation', function () { qi = (qi + 1) % QS.length; picked = -1; draw(); }, 'primary', 'Moves to the next of the ten situations; after the tenth it starts again. The score keeps counting.');
  var vars = k.vars(), note = p11Note(k);
  function draw() {
    var Q = QS[qi];
    qEl.textContent = (qi + 1) + ' / ' + QS.length + '. ' + Q.q;
    opts.textContent = '';
    Q.o.forEach(function (o, i) {
      var cls = picked < 0 ? '' : i === Q.a ? ' s-done' : i === picked ? ' s-bad' : '';
      var b = k.h('button', { type: 'button', class: 'viz-btn' + cls, text: o });
      b.addEventListener('click', function () {
        if (picked >= 0) { picked = i; draw(); return; }
        picked = i; tried++; if (i === Q.a) right++; draw();
      });
      opts.appendChild(b);
    });
    vars.set({ score: right + ' of ' + tried });
    note.say(picked < 0 ? 'Pick the tool you would use.' : (picked === Q.a ? '<b>Yes.</b> ' : '<b>Not the best fit.</b> ') + Q.w[picked] + (picked === Q.a ? '' : ' <i>Best: ' + k.esc(Q.o[Q.a]) + '.</i>'));
  }
  body.appendChild(qEl);
  body.appendChild(opts);
  body.appendChild(k.tools(next));
  body.appendChild(vars.el);
  body.appendChild(note);
  draw();
});

/* ================= deadlock: a wait-for graph ================= */
DSA.viz('p11-deadlock', function (body, k) {
  var ordered = false;
  var ACC = { A: { name: 'Asha', id: 1 }, R: { name: 'Ravi', id: 2 } };
  var S;
  function fresh() {
    S = { bal: { A: 1000, R: 1000 }, holder: { A: null, R: null }, th: {
      T1: { name: 'T1', from: 'A', to: 'R', amt: 100, pc: 0, waiting: null },
      T2: { name: 'T2', from: 'R', to: 'A', amt: 200, pc: 0, waiting: null } } };
    Object.keys(S.th).forEach(function (n) {
      var t = S.th[n];
      t.order = ordered ? (ACC[t.from].id < ACC[t.to].id ? [t.from, t.to] : [t.to, t.from]) : [t.from, t.to];
    });
  }
  function cycle() {
    var w1 = S.th.T1.waiting, w2 = S.th.T2.waiting;
    return w1 && w2 && S.holder[w1] === 'T2' && S.holder[w2] === 'T1';
  }
  function step(n) {
    var t = S.th[n], o = S.th[n === 'T1' ? 'T2' : 'T1'];
    if (cycle()) return draw('<b>Still deadlocked.</b> ' + n + ' is waiting for a lock that ' + o.name + ' holds, and ' + o.name + ' is waiting too. No step can change anything. In a real system these two requests hang until the process restarts.');
    if (t.pc > 3) return draw(n + ' has finished. Step ' + o.name + '.');
    if (t.pc <= 1) {
      var L = t.order[t.pc];
      if (S.holder[L] && S.holder[L] !== n) {
        t.waiting = L;
        if (cycle()) return draw('<b>Deadlock.</b> ' + n + ' holds ' + ACC[t.order[0]].name + '\'s lock and waits for ' + ACC[L].name + '\'s, which ' + o.name + ' holds; ' + o.name + ' holds ' + ACC[L].name + '\'s and waits for ' + ACC[o.waiting].name + '\'s. The red arrows form a circle, so neither can ever move.');
        return draw(n + ' wants ' + ACC[L].name + '\'s lock, but ' + o.name + ' holds it, so ' + n + ' <b>waits</b>' + (t.pc === 0 ? ' while holding nothing. ' + o.name + ' can still finish: step it.' : '.'));
      }
      S.holder[L] = n; t.waiting = null; t.pc++;
      var first = t.pc === 1;
      return draw(n + ' locks <b>' + ACC[L].name + '</b> (id ' + ACC[L].id + ')' + (first ? ', its ' + (ordered ? 'smaller id' : '"from" account') + ', first.' : ', so it now holds both.') + (first && !ordered && o.pc === 0 ? ' Now step ' + o.name + '.' : ''));
    }
    if (t.pc === 2) {
      S.bal[t.from] -= t.amt; S.bal[t.to] += t.amt; t.pc = 3;
      return draw(n + ' checks ' + ACC[t.from].name + ' has ₹' + t.amt + ' and moves it to ' + ACC[t.to].name + ', holding both locks, so no one sees a half-done transfer.');
    }
    S.holder[t.order[0]] = null; S.holder[t.order[1]] = null; t.pc = 4;
    var w = o.waiting;
    return draw(n + ' unlocks both accounts and is done.' + (w ? ' ' + o.name + ' can now take ' + ACC[w].name + '\'s lock: step it.' : ''));
  }
  var svg = k.s('svg', { viewBox: '0 0 440 230', role: 'img', 'aria-label': 'wait-for graph of two transfers and two account locks' });
  var NODES = { T1: { x: 95, y: 34, w: 150, h: 46 }, T2: { x: 345, y: 34, w: 150, h: 46 }, A: { x: 95, y: 186, w: 150, h: 46 }, R: { x: 345, y: 186, w: 150, h: 46 } };
  function edge(from, to, cls, lbl, t, anchor) {
    var a = NODES[from], b = NODES[to];
    var dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy), ux = dx / len, uy = dy / len;
    function out(n, sx) { var tx = Math.abs(ux) > 1e-6 ? (n.w / 2) / Math.abs(ux) : 1e9, ty = Math.abs(uy) > 1e-6 ? (n.h / 2) / Math.abs(uy) : 1e9; return Math.min(tx, ty) * sx; }
    var x1 = a.x + ux * out(a, 1), y1 = a.y + uy * out(a, 1), x2 = b.x - ux * (out(b, 1) + 2), y2 = b.y - uy * (out(b, 1) + 2);
    var g = k.s('g', { class: cls });
    g.appendChild(k.s('line', { class: 'p11-edge' + (lbl === 'waits for' ? ' dash' : ''), x1: x1, y1: y1, x2: x2 - ux * 8, y2: y2 - uy * 8 }));
    var px = -uy, py = ux;
    g.appendChild(k.s('path', { class: 'p11-head', d: 'M' + x2 + ',' + y2 + ' L' + (x2 - ux * 11 + px * 5.5) + ',' + (y2 - uy * 11 + py * 5.5) + ' L' + (x2 - ux * 11 - px * 5.5) + ',' + (y2 - uy * 11 - py * 5.5) + ' Z' }));
    var lx = x1 + (x2 - x1) * t, ly = y1 + (y2 - y1) * t;
    g.appendChild(k.s('text', { class: 'p11-elbl', x: lx + (anchor === 'start' ? 6 : anchor === 'end' ? -6 : 0), y: ly + 4, 'text-anchor': anchor || 'middle', text: lbl }));
    svg.appendChild(g);
  }
  function node(id, st, l1, l2) {
    var n = NODES[id];
    svg.appendChild(k.s('rect', { class: 'p11-box' + (st ? ' s-' + st : ''), x: n.x - n.w / 2, y: n.y - n.h / 2, width: n.w, height: n.h, rx: id[0] === 'T' ? 22 : 6 }));
    svg.appendChild(k.s('text', { class: 'p11-t', x: n.x, y: n.y - 3, 'text-anchor': 'middle', text: l1 }));
    svg.appendChild(k.s('text', { class: 'p11-ts', x: n.x, y: n.y + 14, 'text-anchor': 'middle', text: l2 }));
  }
  var vars = k.vars(), note = p11Note(k);
  function draw(msg) {
    svg.textContent = '';
    var dead = cycle();
    ['T1', 'T2'].forEach(function (n) {
      var t = S.th[n];
      ['A', 'R'].forEach(function (L) {
        if (S.holder[L] === n) {
          var side = L === 'A' ? 'start' : 'end';
          if ((n === 'T1' && L === 'A') || (n === 'T2' && L === 'R')) edge(L, n, dead ? 's-bad' : 's-done', 'holds', 0.5, side);
          else edge(L, n, dead ? 's-bad' : 's-done', 'holds', 0.72, 'middle');
        }
      });
      if (t.waiting) edge(n, t.waiting, dead ? 's-bad' : 's-compare', 'waits for', n === 'T1' ? 0.14 : 0.86, 'start');   // labels at different heights, so they never meet
    });
    ['T1', 'T2'].forEach(function (n) {
      var t = S.th[n];
      var st = dead ? 'bad' : t.waiting ? 'compare' : t.pc > 3 ? 'done' : t.pc > 0 ? 'active' : '';
      node(n, st, n + ': ' + ACC[t.from].name + ' → ' + ACC[t.to].name, t.pc > 3 ? 'done' : t.waiting ? 'waiting' : '₹' + t.amt);
    });
    ['A', 'R'].forEach(function (L) {
      node(L, S.holder[L] ? 'frontier' : '', ACC[L].name + ' · id ' + ACC[L].id, '₹' + S.bal[L] + (S.holder[L] ? ' · locked' : ''));
    });
    vars.set({ 'lock order': ordered ? 'smaller id first' : 'from, then to', Asha: '₹' + S.bal.A, Ravi: '₹' + S.bal.R, total: '₹' + (S.bal.A + S.bal.R), state: dead ? 'DEADLOCK' : S.th.T1.pc > 3 && S.th.T2.pc > 3 ? 'both done' : 'running' });
    note.say(msg || ('T1 sends ₹100 from Asha to Ravi; T2 sends ₹200 from Ravi to Asha. Each must hold both account locks. ' + (ordered ? 'Both now lock the <b>smaller id</b> first: Asha (1), then Ravi (2).' : 'Each locks its <b>from</b> account first.') + ' Press Step T1, then Step T2.'));
  }
  var seg = k.seg([['naive', 'Lock from, then to'], ['ordered', 'Smaller id first']], 'naive', function (v) { ordered = v === 'ordered'; fresh(); draw(); }, {
    name: 'Lock order',
    help: '<b>Lock from, then to</b> is <code>transferNaive</code>: T1 locks Asha first, T2 locks Ravi first. <b>Smaller id first</b> is <code>transfer</code>: both lock Asha (id 1) first. Try the same steps on each: T1 once, T2 once, then either.'
  });
  var b1 = k.button('Step T1', function () { step('T1'); }, 'primary');
  var b2 = k.button('Step T2', function () { step('T2'); }, 'primary');
  var row = k.tools(b1, b2);
  k.explain('Step T1 / Step T2', 'Runs the next action of that transfer: lock its first account, lock its second, move the money, unlock both. A thread that wants a lock someone else holds waits, and the dashed arrow shows what it waits for. A circle of arrows is a deadlock.', row);
  row.appendChild(k.button('Reset', function () { fresh(); draw(); }));
  body.appendChild(k.tools(seg));
  body.appendChild(row);
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'holds a lock'], ['compare', 'waits for a lock'], ['bad', 'circle of waiting: deadlock'], ['frontier', 'account locked']]));
  fresh(); draw();
});

/* ================= lock granularity: a time chart ================= */
DSA.viz('p11-gran', function (body, k) {
  var design = 'global', threads = 6, spots = 8;
  var TICKS = 36, HOLD = 2, THINK = 1, STRIPES = 4;
  function lockOf(spot) { return design === 'global' ? 0 : design === 'stripe' ? spot % STRIPES : spot; }
  function sim() {
    var rnd = k.rng(7 + threads * 31 + spots);
    var th = [], locks = {}, grid = [], ops = 0, waits = 0;
    for (var i = 0; i < threads; i++) { th.push({ st: 'think', left: i % 2, lock: null }); grid.push([]); }
    for (var t = 0; t < TICKS; t++) {
      th.forEach(function (x, i) {
        if (x.st === 'hold' && x.left === 0) { locks[x.lock].by = null; ops++; x.st = 'think'; x.left = THINK; }
        if (x.st === 'think' && x.left === 0) {
          var spot = Math.floor(rnd() * spots); x.lock = lockOf(spot); x.st = 'wait';
          (locks[x.lock] = locks[x.lock] || { by: null, q: [] }).q.push(i);
        }
      });
      Object.keys(locks).forEach(function (L) {
        var l = locks[L];
        if (l.by == null && l.q.length) { var i = l.q.shift(); l.by = i; th[i].st = 'hold'; th[i].left = HOLD; }
      });
      th.forEach(function (x, i) {
        grid[i].push(x.st);
        if (x.st === 'wait') waits++;
        else x.left--;
      });
    }
    return { grid: grid, ops: ops, waitPct: Math.round(100 * waits / (threads * TICKS)), locks: design === 'global' ? 1 : design === 'stripe' ? Math.min(STRIPES, spots) : spots };
  }
  var svg = k.s('svg', { viewBox: '0 0 440 200', role: 'img', 'aria-label': 'time chart of threads holding and waiting for locks' });
  var vars = k.vars(), note = p11Note(k);
  function draw() {
    var r = sim();
    svg.textContent = '';
    var x0 = 34, cw = (436 - x0) / TICKS, rh = Math.min(18, 168 / threads), y0 = 8;
    r.grid.forEach(function (row, i) {
      svg.appendChild(k.s('text', { class: 'p11-ts', x: 2, y: y0 + i * rh + rh / 2 + 4, text: 'T' + (i + 1) }));
      row.forEach(function (st, t) {
        var cls = st === 'hold' ? 's-done' : st === 'wait' ? 's-bad' : 's-dim';
        svg.appendChild(k.s('rect', { class: 'p11-cell ' + cls, x: x0 + t * cw, y: y0 + i * rh, width: cw, height: rh - 2 }));
      });
    });
    var ya = y0 + threads * rh + 4;
    svg.appendChild(k.s('line', { class: 'p11-ax', x1: x0, y1: ya, x2: 436, y2: ya }));
    svg.appendChild(k.s('text', { class: 'p11-ts', x: x0, y: ya + 16, text: 'time →  (' + TICKS + ' ticks; a lock is held 2 ticks)' }));
    svg.setAttribute('viewBox', '0 0 440 ' + Math.ceil(ya + 24));
    vars.set({ locks: r.locks, 'operations done': r.ops, 'time spent waiting': r.waitPct + '%' });
    var msg;
    if (design === 'global') msg = 'One lock for the whole lot: only one thread can be green at any moment, whatever spot it wants. ' + r.ops + ' operations in ' + TICKS + ' ticks, and threads spend <b>' + r.waitPct + '%</b> of their time waiting (red).' + (threads > 2 ? ' Adding threads only adds red.' : '');
    else if (design === 'stripe') msg = STRIPES + ' stripes: spot <i>s</i> uses lock <i>s</i> % 4. ' + (spots === 1 ? 'With one spot only one stripe is ever used, so only 1 thread can be green at a time;' : 'Up to ' + Math.min(STRIPES, spots) + ' threads can be green together;') + ' two spots on the same stripe still wait for each other. ' + r.ops + ' operations, <b>' + r.waitPct + '%</b> waiting.';
    else msg = 'A lock per spot: threads wait only when they want the <b>same spot</b>. ' + r.ops + ' operations, <b>' + r.waitPct + '%</b> waiting.' + (spots <= 2 ? ' With only ' + spots + ' spot' + (spots > 1 ? 's' : '') + ', per-spot locks cannot help: everyone wants the same few locks.' : '');
    note.say(msg);
  }
  var seg = k.seg([['global', 'One global lock'], ['stripe', '4 stripes'], ['spot', 'Lock per spot']], design, function (v) { design = v; draw(); }, {
    name: 'Lock design',
    help: '<b>One global lock</b> guards every spot. <b>4 stripes</b>: 4 locks, spot <i>s</i> uses lock <i>s</i> % 4. <b>Lock per spot</b>: one lock each. The threads and the spots they pick are the same in all three, so only the waiting changes.'
  });
  var tSl = k.slider({ label: 'Threads:', min: 2, max: 10, value: threads, width: 130, on: function (v) { threads = v; draw(); },
    help: 'How many gates (threads) work at once. Each picks a random spot, waits for that spot\'s lock, holds it for 2 ticks, then does 1 tick of work outside the lock.' });
  var sSl = k.slider({ label: 'Spots:', min: 1, max: 12, value: spots, width: 130, on: function (v) { spots = v; draw(); },
    help: 'How many different spots the threads choose from. Few spots means many threads want the same one (a hot key), and even per-spot locks must wait.' });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(tSl, sSl));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'holding a lock, working'], ['bad', 'waiting for a lock'], ['', 'work outside the lock']]));
  draw();
});

/* ================= optimistic versus pessimistic ================= */
DSA.viz('p11-opt', function (body, k) {
  var N = 12, rows = 3, W = 5;
  function reqs() {
    var out = [];
    for (var i = 0; i < N; i++) out.push({ id: i, at: i, row: i % rows });   // requests take turns over the rows
    return out;
  }
  function pess(rs) {
    var free = {}, wait = 0, end = 0;
    rs.forEach(function (r) {
      var s = Math.max(r.at, free[r.row] || 0);
      wait += s - r.at; free[r.row] = s + W; end = Math.max(end, s + W);
    });
    return { end: end, wait: wait, wasted: 0, retries: 0, worst: 0 };
  }
  function opt(rs) {
    var act = rs.map(function (r) { return { id: r.id, row: r.row, start: r.at, end: r.at + W, tries: 1 }; });
    var last = {}, end = 0, wasted = 0, retries = 0, worst = 0, guard = 0;
    while (act.length && guard++ < 5000) {
      act.sort(function (a, b) { return a.end - b.end || a.id - b.id; });
      var a = act.shift();
      if ((last[a.row] || -1) > a.start) {
        wasted += W; retries++;
        act.push({ id: a.id, row: a.row, start: a.end, end: a.end + W, tries: a.tries + 1 });
      } else { last[a.row] = a.end; end = Math.max(end, a.end); worst = Math.max(worst, a.tries - 1); }
    }
    return { end: end, wait: 0, wasted: wasted, retries: retries, worst: worst };
  }
  var svg = k.s('svg', { viewBox: '0 0 440 196', role: 'img', 'aria-label': 'bar chart comparing optimistic and pessimistic locking' });
  var vars = k.vars(), note = p11Note(k);
  function bars(y, title, p, o, max) {
    svg.appendChild(k.s('text', { class: 'p11-t', x: 4, y: y, text: title }));
    [[p, 'compare', 'pessimistic'], [o, 'active', 'optimistic']].forEach(function (b, j) {
      var w = max ? Math.max(2, 300 * b[0] / max) : 2;
      var yy = y + 8 + j * 20;
      svg.appendChild(k.s('rect', { class: 'p11-bar s-' + b[1], x: 4, y: yy, width: w, height: 15, rx: 3 }));
      svg.appendChild(k.s('text', { class: 'p11-ts', x: 10 + w, y: yy + 12, text: b[0] + ' · ' + b[2] }));
    });
  }
  function draw() {
    var rs = reqs(), p = pess(rs), o = opt(rs);
    var max = Math.max(p.end, o.end, p.wait, o.wasted, 1);
    svg.textContent = '';
    bars(14, 'Time until all 12 are done (ticks)', p.end, o.end, max);
    bars(78, 'Time spent waiting for a lock', p.wait, o.wait, max);
    bars(142, 'Work thrown away and redone', p.wasted, o.wasted, max);
    vars.set({ rows: rows, 'locks taken': 'pessimistic ' + N + ', optimistic 0', 'optimistic retries': o.retries, 'most retries by one request': o.worst });
    var msg;
    if (o.retries === 0) msg = 'With ' + rows + ' rows, two requests never need the same row at the same time. Both finish at tick ' + p.end + ', with no waiting and no wasted work. What the bars cannot show: pessimistic took ' + N + ' row locks that protected against nothing, while optimistic took none, so no row was ever locked and no deadlock was possible. When conflicts are this rare, optimistic is the better default.';
    else if (rows > 2) msg = 'With ' + rows + ' rows, requests on the same row overlap now and then. Optimistic redid ' + o.retries + ' pieces of work (' + o.wasted + ' ticks thrown away); pessimistic made requests wait ' + p.wait + ' ticks in total and finished at tick ' + p.end + ' instead of ' + o.end + '. Both are workable; the cost of a retry decides.';
    else msg = 'With ' + rows + ' row' + (rows > 1 ? 's' : '') + ', nearly every request collides. Optimistic threw away <b>' + o.wasted + ' ticks</b> of work in ' + o.retries + ' retries, and one unlucky request retried ' + o.worst + ' times. Pessimistic wasted nothing: requests waited their turn (' + p.wait + ' ticks of waiting) and finished sooner. On a hot row, lock it.';
    note.say(msg);
  }
  var sl = k.slider({ label: 'Rows being updated:', min: 1, max: 8, value: rows, width: 220, on: function (v) { rows = v; draw(); },
    help: 'The 12 requests arrive one per tick, each needing 5 ticks of work, and take turns over this many rows (request <i>i</i> updates row <i>i</i> mod rows). 5 or more rows: no two overlap on a row. 1 row: every request wants the same row, the highest contention. Watch which bar grows.' });
  body.appendChild(k.tools(sl));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['compare', 'pessimistic: lock, others wait'], ['active', 'optimistic: version check, retry']]));
  draw();
});
