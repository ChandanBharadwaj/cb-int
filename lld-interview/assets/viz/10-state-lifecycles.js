/* Widgets for pages/10-state-lifecycles.html
   p10-order     the order lifecycle (k.stateMachine): every event, guards [tracking id] and
                 [≤ 7 days], refusals that name the rule, and an audit log of accepted moves
   p10-payment   the payment lifecycle: authorise, decline, capture, void, expire, refund
   p10-booking   a seat hold: confirm, release or timeout
   p10-table     the transition table as a grid; tapping a cell puts the order in that row's
                 state and fires that column's event; counts the 42 pairs tried
   p10-addstate  enum + table versus sealed state classes, before and after adding On hold:
                 the code lines that are new or had to change, and the machine
   p10-idem      a request whose reply is lost, retried with and without an idempotency key:
                 payments created, bank charges, the key store
   p10-replay    event sourcing: O-1's five transitions replayed through apply(), then a snapshot
   p10-hold      seat A5 held for 10 minutes: a clock, lazy expiry versus a sweeper, Ravi reading
                 the seat and Asha paying late
   p10-race      confirm versus the sweeper (k.sequence): plain write versus compare-and-set
   Names, data and results match code/10-state-lifecycles/*.java and
   code-py/10-state-lifecycles/*.py. */

(function () {
  if (document.getElementById('p10-style')) return;
  var st = document.createElement('style');
  st.id = 'p10-style';
  st.textContent =
    '.p10-sub{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin:12px 0 4px}' +
    /* audit log and request log */
    '.p10-log{display:flex;flex-direction:column;gap:4px;margin-top:4px}' +
    '.p10-log .row{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline;border:1.5px solid var(--l,var(--border));background:color-mix(in srgb,var(--f,var(--bg-card)) 12%,var(--bg-card));border-radius:8px;padding:4px 10px;font-size:.88rem;line-height:1.4}' +
    '.p10-log .row i{font-style:normal;font:600 .78rem var(--mono);color:var(--text-soft)}' +
    '.p10-log .row b{font-weight:700}' +
    '.p10-log .row.s-bad{opacity:.85}' +
    '.p10-log .empty{color:var(--text-soft);font-size:.88rem;padding:2px 2px}' +
    /* transition table grid */
    '.p10-grid{width:100%;border-collapse:separate;border-spacing:3px;table-layout:fixed;font:600 .78rem/1.2 var(--sans)}' +
    '.p10-grid th{font:700 .68rem var(--sans);text-transform:uppercase;letter-spacing:.03em;color:var(--text-soft);padding:2px 1px;text-align:center;overflow:hidden;text-overflow:ellipsis}' +
    '.p10-grid th.rh{text-align:left;text-transform:none;font:700 .78rem var(--sans);color:var(--text);padding:0 4px;border-radius:6px}' +
    '.p10-grid th.rh.s-active{background:var(--v-active);color:var(--v-active-ink)}' +
    '.p10-grid col.rh{width:24%}' +
    '.p10-grid th.rh{vertical-align:middle}' +
    '.p10-grid.nar button{font-size:.66rem;padding:3px 0;min-height:30px}' +
    '.p10-grid.nar th.rh{font-size:.7rem;padding:0 2px}' +
    '.p10-grid.nar th{font-size:.62rem;letter-spacing:0}' +
    '.p10-key{font-size:.78rem;color:var(--text-soft);margin-top:4px}' +
    '.p10-key:empty{display:none}' +
    '.p10-grid td{padding:0}' +
    '.p10-grid button{width:100%;min-height:34px;border-radius:7px;border:1.5px solid var(--l,var(--border));background:color-mix(in srgb,var(--f,var(--bg-inset)) 22%,var(--bg-inset));color:var(--text);font:inherit;cursor:pointer;padding:3px 1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.p10-grid button.no{color:var(--text-soft);font-weight:500}' +
    '.p10-grid button.last{box-shadow:0 0 0 3px color-mix(in srgb,var(--v-active) 45%,transparent)}' +
    '.p10-grid button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}' +
    '.p10-look{margin-top:8px;padding:6px 10px;border-radius:8px;background:var(--bg-inset);font:500 .82rem/1.5 var(--mono);overflow-wrap:anywhere}' +
    /* code lines that are new or changed */
    '.p10-code .codepanel > div.p10-new{background:color-mix(in srgb,var(--v-done) 22%,transparent);box-shadow:inset 3px 0 0 var(--v-done)}' +
    '.p10-code .codepanel > div.p10-chg{background:color-mix(in srgb,var(--v-compare) 24%,transparent);box-shadow:inset 3px 0 0 var(--v-compare)}' +
    /* idempotency panels */
    '.p10-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-top:8px}' +
    '.p10-card{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--bg-card);min-width:0}' +
    '.p10-card h5{margin:0 0 6px;font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft)}' +
    '.p10-kv{font:500 .82rem/1.45 var(--mono);overflow-wrap:anywhere}' +
    '.p10-kv div{padding:2px 0;border-bottom:1px dashed var(--border)}' +
    '.p10-kv div:last-child{border-bottom:0}' +
    '.p10-pill{display:inline-block;padding:0 7px;border-radius:999px;font:700 .74rem var(--sans);border:1.5px solid var(--l,var(--border));background:color-mix(in srgb,var(--f,var(--bg-card)) 22%,var(--bg-card))}' +
    /* replay event list */
    '.p10-evs{display:flex;flex-direction:column;gap:4px;margin-top:6px}' +
    '.p10-evs div{border:1.5px solid var(--l,var(--border));background:color-mix(in srgb,var(--f,var(--bg-card)) 14%,var(--bg-card));border-radius:8px;padding:3px 9px;font:500 .82rem/1.4 var(--mono);transition:opacity .25s,background .25s}' +
    '.p10-evs div.s-dim{opacity:.4}' +
    '.p10-evs div.snap{border-style:dashed}' +
    /* timeline */
    '.p10-lane{fill:var(--bg-inset);stroke:var(--border);stroke-width:1}' +
    '.p10-seg{fill:var(--f,var(--bg-inset));stroke:var(--l,var(--border));stroke-width:1.5;transition:fill .25s}' +
    '.p10-seg.s-dim{fill:var(--bg-inset);stroke:var(--border-strong);stroke-dasharray:4 3}' +
    '.p10-t{fill:var(--text-soft);font:600 12px var(--sans)}' +
    '.p10-tl{fill:var(--text);font:700 12px var(--sans)}' +
    '.p10-ax{stroke:var(--border-strong);stroke-width:1}' +
    '.p10-now{stroke:var(--accent);stroke-width:2.5}' +
    '.p10-nowdot{fill:var(--accent)}' +
    '.p10-tick{fill:var(--text-soft)}' +
    '.p10-mk{stroke:var(--l,var(--text));stroke-width:2.5}' +
    '.p10-mkd{fill:var(--f,var(--text));stroke:var(--bg-card);stroke-width:1.5}';
  document.head.appendChild(st);
})();

function p10Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p10Rs(p) { return '₹' + (p / 100).toLocaleString('en-IN'); }

/* ================= the order lifecycle, with an audit log ================= */
DSA.viz('p10-order', function (body, k) {
  var TOTAL = 49900, BASE = Date.UTC(2026, 2, 2, 10, 0);
  var tracking = 'TRK-7', days = 3;
  var o, audit, t;
  function fresh() { o = { paid: 0, refunded: 0, tracking: null, deliveredAt: null }; audit = []; t = BASE; }
  fresh();
  var ACTOR = { pay: 'asha', pack: 'warehouse', ship: 'warehouse', deliver: 'courier', cancel: 'asha', 'return': 'asha' };
  var HOURS = { pay: 1, pack: 5, ship: 20, deliver: 30, cancel: 2 };
  var sm = k.stateMachine({
    label: 'order lifecycle',
    states: [
      { id: 'placed', name: 'Placed', x: 178, y: 40, initial: true },
      { id: 'paid', name: 'Paid', x: 178, y: 125 },
      { id: 'packed', name: 'Packed', x: 178, y: 210 },
      { id: 'shipped', name: 'Shipped', x: 178, y: 295 },
      { id: 'delivered', name: 'Delivered', x: 178, y: 380 },
      { id: 'cancelled', name: 'Cancelled', x: 368, y: 82, final: true },
      { id: 'refunded', name: 'Refunded', x: 370, y: 225, final: true }
    ],
    transitions: [
      { from: 'placed', to: 'paid', event: 'pay', action: function () { o.paid = TOTAL; },
        note: 'Action: charged ' + p10Rs(TOTAL) + '. Invariant now true: a paid order is paid in full.' },
      { from: 'paid', to: 'packed', event: 'pack', note: 'No action beyond the status. From here the shop no longer allows cancel.' },
      { from: 'packed', to: 'shipped', event: 'ship', guard: function () { return tracking !== 'none'; }, guardText: 'tracking id',
        action: function () { o.tracking = tracking; }, note: 'The guard passed, so the action stored the tracking id. Invariant: a shipped order has one.' },
      { from: 'shipped', to: 'delivered', event: 'deliver', action: function () { o.deliveredAt = 1; }, note: 'Action: the delivery time is stamped. The 7-day return window counts from it.' },
      { from: 'placed', to: 'cancelled', event: 'cancel', note: 'Nothing was charged, so there is nothing to refund. Cancelled is final: no arrow leaves it.' },
      { from: 'paid', to: 'cancelled', event: 'cancel', action: function () { o.refunded = o.paid; }, note: 'Same event as from Placed, different transition: this one also refunds ' + p10Rs(TOTAL) + '.' },
      { from: 'delivered', to: 'refunded', event: 'return', guard: function () { return days <= 7; }, guardText: '≤ 7 days',
        action: function () { o.refunded = o.paid; }, note: 'Inside the window, so the refund is sent. Refunded is final.' }
    ]
  });
  var NAMES = { placed: 'Placed', paid: 'Paid', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded' };
  function legalText() {
    var l = sm.legal();
    return l.length ? 'Allowed here: <b>' + l.join('</b>, <b>') + '</b>.' : 'No event leaves this state.';
  }
  var btns = k.stateButtons(sm, ['pay', 'pack', 'ship', 'deliver', 'cancel', 'return'], {
    name: 'pay / pack / ship / deliver / cancel / return',
    help: 'Each button sends that event to the order. If the current state has an arrow for it and the guard is true, the order moves, runs the action and adds a line to the audit log. If not, the state flashes red, the caption names the missing arrow or the guard that said no, and nothing is logged. Reset starts a new order.',
    say: function (res) {
      if (res.reset) return 'A new order for ' + p10Rs(TOTAL) + ' is <b>Placed</b>. ' + legalText();
      if (res.ok) return null;
      var st = NAMES[res.from];
      if (/^Guard/.test(res.reason)) {
        if (res.event === 'ship') return '<b>Refused by the guard [tracking id].</b> There is an arrow from Packed, but no tracking id was given. Shipping now would break the invariant "a shipped order has a tracking id", so the order stays Packed and nothing is logged.';
        if (res.event === 'return') return '<b>Refused by the guard [≤ 7 days].</b> The order was delivered ' + days + ' days ago, outside the 7-day window. Same state, same event as an accepted return on day 7; only time changed.';
      }
      if (res.event === 'cancel' && (res.from === 'packed' || res.from === 'shipped' || res.from === 'delivered'))
        return '<b>Refused: no cancel arrow from ' + st + '.</b> The shop decided an order can be cancelled only before packing. A deny-list check such as "not cancelled" would have let this through. ' + legalText();
      return '<b>Refused: no ' + res.event + ' arrow from ' + st + '.</b> The table has an empty cell here, so the order stays ' + st + ' and nothing is logged. ' + legalText();
    }
  });
  var trkSeg = k.seg([['TRK-7', 'TRK-7'], ['none', 'none']], tracking, function (v) { tracking = v; draw(); }, {
    name: 'Tracking id',
    help: 'The tracking id the warehouse sends with <b>ship</b>. With <b>none</b>, the arrow Packed → Shipped still exists but its guard <code>[tracking id]</code> is false, so ship is refused. That guard keeps the invariant "a shipped order has a tracking id" true.'
  });
  var daySl = k.slider({ label: 'Days since delivery:', min: 0, max: 14, value: days, width: 170,
    on: function (v) { days = v; draw(); },
    help: 'How long ago the order was delivered, when <b>return</b> is pressed. Up to 7 the guard <code>[≤ 7 days]</code> is true and the return is accepted; at 8 or more the same event in the same state is refused. In code the days come from an injected clock.' });
  var vars = k.vars(), list = k.h('div', { class: 'p10-log' });
  function stamp(ms) {
    var d = new Date(ms), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return d.getUTCDate() + ' ' + M[d.getUTCMonth()] + ' ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  }
  function draw() {
    var cur = sm.current();
    vars.set({ state: NAMES[cur], paid: p10Rs(o.paid), refunded: p10Rs(o.refunded), tracking: o.tracking || '–', 'audit rows': audit.filter(function (a) { return a.ok; }).length });
    list.textContent = '';
    if (!audit.length) list.appendChild(k.h('div', { class: 'empty', text: 'No transitions yet. Each accepted move adds one row here.' }));
    audit.slice(-7).forEach(function (a) {
      if (a.ok) {
        list.appendChild(k.h('div', { class: 'row' },
          k.h('i', { text: '#' + a.seq + ' ' + a.at }), k.h('span', { text: a.actor }),
          k.h('b', { text: a.from + ' → ' + a.to }), k.h('i', { text: a.event + (a.detail ? ' · ' + a.detail : '') })));
      } else {
        list.appendChild(k.h('div', { class: 'row s-bad' },
          k.h('i', { text: 'refused' }), k.h('span', { text: a.event + ' in ' + a.from }), k.h('i', { text: 'not a transition, not stored' })));
      }
    });
  }
  sm.on(function (res) {
    if (res.reset) { fresh(); draw(); return; }
    if (res.ok) {
      if (res.event === 'return') t = o.deliveredT + days * 86400000 + 2 * 3600000;
      else t += (HOURS[res.event] || 1) * 3600000;
      if (res.event === 'deliver') o.deliveredT = t;
      var seq = audit.filter(function (a) { return a.ok; }).length + 1, detail = '';
      if (res.event === 'pay') detail = 'amount ' + TOTAL;
      if (res.event === 'ship') detail = o.tracking;
      if (res.event === 'cancel' && res.from === 'paid') detail = 'refund ' + TOTAL;
      if (res.event === 'return') detail = 'day ' + days + ', refund ' + TOTAL;
      audit.push({ ok: true, seq: seq, at: stamp(t), actor: ACTOR[res.event], from: NAMES[res.from], to: NAMES[res.to], event: res.event, detail: detail });
    } else {
      audit.push({ ok: false, event: res.event, from: NAMES[res.from] });
    }
    draw();
  });
  body.appendChild(btns.row);
  body.appendChild(k.tools(trkSeg, daySl));
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(btns.note);
  body.appendChild(k.h('div', { class: 'p10-sub', text: 'Audit log (latest 7)' }));
  body.appendChild(list);
  body.appendChild(k.legend([['active', 'current state'], ['done', 'final state reached'], ['bad', 'event refused']]));
  draw();
});

/* ================= the payment lifecycle ================= */
DSA.viz('p10-payment', function (body, k) {
  var AMT = 49900, held = 0, taken = 0, back = 0;
  var sm = k.stateMachine({
    label: 'payment lifecycle',
    states: [
      { id: 'created', name: 'Created', x: 120, y: 40, initial: true },
      { id: 'failed', name: 'Failed', x: 335, y: 40, final: true },
      { id: 'auth', name: 'Authorised', x: 120, y: 160 },
      { id: 'voided', name: 'Voided', x: 335, y: 160, final: true },
      { id: 'captured', name: 'Captured', x: 120, y: 280 },
      { id: 'refunded', name: 'Refunded', x: 335, y: 280, final: true }
    ],
    transitions: [
      { from: 'created', to: 'auth', event: 'authorise', action: function () { held = AMT; }, note: 'The bank put a hold of ' + p10Rs(AMT) + ' on the card. Nothing has been taken yet.' },
      { from: 'created', to: 'failed', event: 'decline', note: 'The bank said no (no funds, card blocked). Failed is final: a retry is a new payment.' },
      { from: 'auth', to: 'captured', event: 'capture', action: function () { taken = held; held = 0; }, note: 'The held money is taken. This is the moment the shop is paid.' },
      { from: 'auth', to: 'voided', event: 'void', action: function () { held = 0; }, note: 'The shop released the hold before taking anything (the order was cancelled before shipping). No refund is needed.' },
      { from: 'auth', to: 'voided', event: 'expire', action: function () { held = 0; }, note: 'Nobody captured in time, so the hold ran out. Same end state as void, but the audit log should say "expired".' },
      { from: 'captured', to: 'refunded', event: 'refund', action: function () { back = taken; }, note: 'The taken money is sent back. A refund is a new money movement and can take days to arrive.' }
    ]
  });
  var vars = k.vars();
  var btns = k.stateButtons(sm, ['authorise', 'decline', 'capture', 'void', 'expire', 'refund'], {
    name: 'authorise / decline / capture / void / expire / refund',
    help: 'Each button is one event from the bank, the shop or the clock (<b>expire</b>). An allowed event moves the payment and changes the money shown below; any other is refused and changes nothing. Try <b>capture</b> twice: the second finds the payment in Captured, which has no capture arrow. Reset starts a new payment.'
  });
  function draw() { vars.set({ 'held on card': p10Rs(held), taken: p10Rs(taken), 'sent back': p10Rs(back) }); }
  sm.on(function (res) { if (res.reset) { held = taken = back = 0; } draw(); });
  body.appendChild(btns.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(btns.note);
  body.appendChild(k.legend([['active', 'current state'], ['done', 'final state reached'], ['bad', 'event refused']]));
  draw();
});

/* ================= a seat hold ================= */
DSA.viz('p10-booking', function (body, k) {
  var sm = k.stateMachine({
    label: 'seat hold lifecycle',
    states: [
      { id: 'held', name: 'Held', x: 95, y: 130, initial: true },
      { id: 'confirmed', name: 'Confirmed', x: 335, y: 40, final: true },
      { id: 'released', name: 'Released', x: 335, y: 130, final: true },
      { id: 'expired', name: 'Expired', x: 335, y: 220, final: true }
    ],
    transitions: [
      { from: 'held', to: 'confirmed', event: 'confirm', note: 'Ravi paid inside the 10 minutes. A5 is sold to him.' },
      { from: 'held', to: 'released', event: 'release', note: 'Ravi closed the payment page with Cancel. A5 is free for others at once.' },
      { from: 'held', to: 'expired', event: 'timeout', note: 'The 10 minutes passed. Nobody pressed anything: the event came from the clock. A5 is free again.' }
    ]
  });
  var vars = k.vars();
  var btns = k.stateButtons(sm, ['confirm', 'release', 'timeout'], {
    name: 'confirm / release / timeout',
    help: '<b>confirm</b> is Ravi paying, <b>release</b> is Ravi letting go, <b>timeout</b> is the clock reaching 10 minutes. A hold ends in exactly one of the three. From any end state, every event is refused: a late payment cannot confirm an expired hold.'
  });
  function draw() {
    var c = sm.current();
    vars.set({ hold: sm.name(c), 'seat A5 for others': c === 'held' ? 'taken (held)' : c === 'confirmed' ? 'sold' : 'free' });
  }
  sm.on(draw);
  body.appendChild(btns.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(btns.note);
  draw();
});

/* ================= the transition table, live ================= */
DSA.viz('p10-table', function (body, k) {
  var ST = ['PLACED', 'PAID', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'];
  var EV = ['PAY', 'PACK', 'SHIP', 'DELIVER', 'CANCEL', 'RETURN'];
  var NICE = { PLACED: 'Placed', PAID: 'Paid', PACKED: 'Packed', SHIPPED: 'Shipped', DELIVERED: 'Delivered', CANCELLED: 'Cancelled', REFUNDED: 'Refunded' };
  var SHORT = { PLACED: 'Plcd', PAID: 'Paid', PACKED: 'Pack', SHIPPED: 'Ship', DELIVERED: 'Dlvd', CANCELLED: 'Canc', REFUNDED: 'Rfnd' };
  var EVSHORT = { PAY: 'pay', PACK: 'pack', SHIP: 'ship', DELIVER: 'dlvr', CANCEL: 'cncl', RETURN: 'rtrn' };
  var TABLE = { PLACED: { PAY: 'PAID', CANCEL: 'CANCELLED' }, PAID: { PACK: 'PACKED', CANCEL: 'CANCELLED' }, PACKED: { SHIP: 'SHIPPED' }, SHIPPED: { DELIVER: 'DELIVERED' }, DELIVERED: { RETURN: 'REFUNDED' }, CANCELLED: {}, REFUNDED: {} };
  var GUARD = { PAY: 'amount = total', SHIP: 'tracking id', RETURN: '≤ 7 days' };
  var tried = {}, cur = 'PLACED', last = null, narrow = false;
  var tbl = k.h('table', { class: 'p10-grid' }), key = k.h('div', { class: 'p10-key' }), look = k.h('div', { class: 'p10-look' }), vars = k.vars(), note = p10Note(k);
  k.explain('Tap a cell', 'Puts a fresh order into that row\'s state (by a path of legal events) and sends that column\'s event with valid data. A filled cell moves the order and turns green; a "–" cell is refused, turns red and leaves the order unchanged. The counters show how many of the 42 pairs you have tried, which is what an exhaustive test does. Reset clears the marks.', tbl);
  function cellText(s, e) {
    var to = TABLE[s][e];
    if (!to) return '–';
    return narrow ? SHORT[to] : NICE[to];
  }
  function draw() {
    tbl.textContent = '';
    tbl.classList.toggle('nar', narrow);
    key.textContent = narrow ? 'Short names: Dlvd Delivered, Canc Cancelled, Rfnd Refunded; dlvr deliver, cncl cancel, rtrn return.' : '';
    var cg = k.h('colgroup', k.h('col', { class: 'rh' }));
    EV.forEach(function () { cg.appendChild(k.h('col')); });
    tbl.appendChild(cg);
    var hr = k.h('tr', k.h('th', { text: '' }));
    EV.forEach(function (e) { hr.appendChild(k.h('th', { text: narrow ? EVSHORT[e] : e.toLowerCase(), title: e.toLowerCase() })); });
    tbl.appendChild(hr);
    ST.forEach(function (s) {
      var tr = k.h('tr');
      var th = k.h('th', { class: 'rh' + (s === cur ? ' s-active' : ''), text: NICE[s], title: NICE[s] });
      tr.appendChild(th);
      EV.forEach(function (e) {
        var key = s + '|' + e, to = TABLE[s][e], mark = tried[key];
        var b = k.h('button', { type: 'button', class: (to ? '' : 'no') + (mark ? ' s-' + mark : '') + (last === key ? ' last' : ''),
          text: cellText(s, e) + (to && GUARD[e] ? '*' : ''), title: NICE[s] + ' + ' + e.toLowerCase(), 'aria-label': NICE[s] + ', event ' + e.toLowerCase() });
        b.addEventListener('click', function () { fire(s, e); });
        tr.appendChild(k.h('td', b));
      });
      tbl.appendChild(tr);
    });
    var keys = Object.keys(tried), moved = keys.filter(function (x) { return tried[x] === 'done'; }).length;
    vars.set({ 'pairs tried': keys.length + ' / 42', moved: moved + ' / 7', refused: (keys.length - moved) + ' / 35', 'order is': NICE[cur] });
  }
  function fire(s, e) {
    var to = TABLE[s][e], key = s + '|' + e;
    last = key;
    if (to) {
      tried[key] = 'done'; cur = to;
      look.innerHTML = 'TABLE.get(' + s + ').get(' + e + ') → <b>' + to + '</b>' + (GUARD[e] ? '<br>guard [' + GUARD[e] + ']: true (valid data was sent)' : '') + '<br>→ Moved(' + s + ', ' + to + ')';
      note.say('<b>' + NICE[s] + ' + ' + e.toLowerCase() + '</b>: the cell names <b>' + NICE[to] + '</b>, so the order moves there and one audit row is written.' + (GUARD[e] ? ' The * means this arrow also has a guard, <code>[' + GUARD[e] + ']</code>; the test sends valid data so only the table decides.' : '') + (Object.keys(TABLE[to]).length ? '' : ' ' + NICE[to] + ' is final: its whole row is "–".'));
    } else {
      tried[key] = 'bad'; cur = s;
      look.innerHTML = 'TABLE.get(' + s + ').get(' + e + ') → <b>null</b><br>→ Refused(' + s + ', ' + e + ', "cannot ' + e + ' when ' + s + '")';
      note.say('<b>' + NICE[s] + ' + ' + e.toLowerCase() + '</b>: the cell is empty, so the event is refused with "cannot ' + e + ' when ' + s + '". The order stays ' + NICE[s] + ', with no new audit row: a refusal must change nothing.');
    }
    draw();
  }
  var reset = k.button('Reset', function () { tried = {}; cur = 'PLACED'; last = null; look.textContent = 'Tap a cell to look it up.'; note.say('Each row is a state, each column an event. A cell names the next state, or "–" for refused. * marks an arrow with a guard.'); draw(); });
  body.appendChild(k.tools(reset));
  body.appendChild(k.stage(tbl, key));
  body.appendChild(look);
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'tried: moved'], ['bad', 'tried: refused'], ['active', 'the order\'s state now']]));
  function measure() { var w = tbl.getBoundingClientRect().width || body.getBoundingClientRect().width; var n = w > 0 && w < 470; if (n !== narrow) { narrow = n; draw(); } }
  look.textContent = 'Tap a cell to look it up.';
  note.say('Each row is a state, each column an event. A cell names the next state, or "–" for refused. * marks an arrow with a guard.');
  draw();
  measure();
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(body);
});

/* ================= adding "On hold": enum + table versus state classes ================= */
DSA.viz('p10-addstate', function (body, k) {
  var design = 'enum', after = false;
  /* each line: [text, tag] tag: 'new' (only after), 'chg' (different after; [before, after]), '' */
  var CODE = {
    'enum': [
      [['enum Status {', 'enum Status {'], ''],
      [['  PLACED, PAID, PACKED,', '  PLACED, PAID, ON_HOLD, PACKED,'], 'chg'],
      [['  SHIPPED, DELIVERED, CANCELLED }', '  SHIPPED, DELIVERED, CANCELLED }'], ''],
      [['enum Event {', 'enum Event {'], ''],
      [['  PAY, PACK, SHIP, DELIVER, CANCEL }', '  PAY, HOLD, RELEASE, PACK, SHIP,'], 'chg'],
      [[null, '  DELIVER, CANCEL }'], 'new'],
      [['', ''], ''],
      [['allow(PLACED,  PAY,     PAID);', 'allow(PLACED,  PAY,     PAID);'], ''],
      [['allow(PLACED,  CANCEL,  CANCELLED);', 'allow(PLACED,  CANCEL,  CANCELLED);'], ''],
      [['allow(PAID,    PACK,    PACKED);', 'allow(PAID,    PACK,    PACKED);'], ''],
      [['allow(PAID,    CANCEL,  CANCELLED);', 'allow(PAID,    CANCEL,  CANCELLED);'], ''],
      [[null, 'allow(PAID,    HOLD,    ON_HOLD);'], 'new'],
      [[null, 'allow(ON_HOLD, RELEASE, PAID);'], 'new'],
      [[null, 'allow(ON_HOLD, CANCEL,  CANCELLED);'], 'new'],
      [['allow(PACKED,  SHIP,    SHIPPED);', 'allow(PACKED,  SHIP,    SHIPPED);'], ''],
      [['', ''], ''],
      [['Result handle(Cmd c) {  // as before', 'Result handle(Cmd c) {  // as before'], ''],
      [['  Status to = TABLE.get(status)', '  Status to = TABLE.get(status)'], ''],
      [['                   .get(c.event());', '                   .get(c.event());'], ''],
      [['  ...', '  ...'], ''],
      [['', ''], ''],
      [['String label(Status s) {', 'String label(Status s) {'], ''],
      [['  return switch (s) {  // no default', '  return switch (s) {  // no default'], ''],
      [['    case PAID -> "Paid";', '    case PAID -> "Paid";'], ''],
      [[null, '    case ON_HOLD -> "Being checked";'], 'new'],
      [['    ...', '    ...'], '']
    ],
    obj: [
      [['sealed interface OrderState permits', 'sealed interface OrderState permits'], ''],
      [['  Placed, Paid, Packed, Shipped,', '  Placed, Paid, OnHold, Packed, Shipped,'], 'chg'],
      [['  Delivered, Cancelled {', '  Delivered, Cancelled {'], ''],
      [['  default OrderState pay(long a)', '  default OrderState pay(long a)'], ''],
      [['    { throw refuse("pay"); }', '    { throw refuse("pay"); }'], ''],
      [[null, '  default OrderState hold(String w)'], 'new'],
      [[null, '    { throw refuse("hold"); }'], 'new'],
      [[null, '  default OrderState release()'], 'new'],
      [[null, '    { throw refuse("release"); }'], 'new'],
      [['  ...  // pack, ship, cancel', '  ...  // pack, ship, cancel'], ''],
      [['}', '}'], ''],
      [['record Paid(long amount)', 'record Paid(long amount)'], ''],
      [['    implements OrderState {', '    implements OrderState {'], ''],
      [['  OrderState pack() { ... }', '  OrderState pack() { ... }'], ''],
      [['  OrderState cancel() { ... }', '  OrderState cancel() { ... }'], ''],
      [[null, '  OrderState hold(String why)'], 'new'],
      [[null, '    { return new OnHold(amount, why); }'], 'new'],
      [['}', '}'], ''],
      [[null, 'record OnHold(long amount, String why)'], 'new'],
      [[null, '    implements OrderState {'], 'new'],
      [[null, '  OrderState release()'], 'new'],
      [[null, '    { return new Paid(amount); }'], 'new'],
      [[null, '  OrderState cancel()'], 'new'],
      [[null, '    { return new Cancelled(amount); }'], 'new'],
      [[null, '}'], 'new'],
      [['', ''], ''],
      [['String label(OrderState s) {', 'String label(OrderState s) {'], ''],
      [['  return switch (s) {  // no default', '  return switch (s) {  // no default'], ''],
      [[null, '    case OnHold h -> "Being checked";'], 'new'],
      [['    ...', '    ...'], '']
    ]
  };
  var smHold = k.h('div'), codeHold = k.h('div', { class: 'p10-code' }), vars = k.vars(), note = p10Note(k);
  var dSeg = k.seg([['enum', 'Enum + table'], ['obj', 'State classes']], design, function (v) { design = v; draw(); }, {
    name: 'Enum + table / State classes',
    help: 'Which of the two designs you are looking at. Both hold the same lifecycle; the code panel shows the parts a new state touches. The machine diagram is the same for both, because the lifecycle is the same.'
  });
  var aSeg = k.seg([['before', 'Before'], ['after', 'After adding On hold']], 'before', function (v) { after = v === 'after'; draw(); }, {
    name: 'Before / After adding On hold',
    help: 'Adds the state <b>On hold</b> (from Paid by <code>hold</code>; back to Paid by <code>release</code>; or <code>cancel</code>). Green lines are new code, amber lines are existing lines that had to change. Compare where the change lands in each design, and whether <code>handle</code> or the other states had to change.'
  });
  function machine() {
    var states = [
      { id: 'placed', name: 'Placed', x: 62, y: 40, initial: true },
      { id: 'paid', name: 'Paid', x: 215, y: 40 },
      { id: 'packed', name: 'Packed', x: 372, y: 40 },
      { id: 'cancelled', name: 'Cancelled', x: 70, y: 165, final: true },
      { id: 'shipped', name: 'Shipped', x: 372, y: 165 }
    ];
    var trs = [
      { from: 'placed', to: 'paid', event: 'pay' },
      { from: 'paid', to: 'packed', event: 'pack' },
      { from: 'packed', to: 'shipped', event: 'ship' },
      { from: 'placed', to: 'cancelled', event: 'cancel' },
      { from: 'paid', to: 'cancelled', event: 'cancel' }
    ];
    if (after) {
      states.push({ id: 'onhold', name: 'OnHold', x: 215, y: 280 });
      trs.push({ from: 'paid', to: 'onhold', event: 'hold' }, { from: 'onhold', to: 'paid', event: 'release' }, { from: 'onhold', to: 'cancelled', event: 'cancel' });
    }
    return k.stateMachine({ label: 'order lifecycle' + (after ? ' with On hold' : ''), states: states, transitions: trs, current: after ? 'onhold' : 'placed' });
  }
  function draw() {
    var rows = CODE[design], lines = [], tags = [];
    rows.forEach(function (r) {
      var txt = after ? r[0][1] : r[0][0];
      if (txt === null) return;
      lines.push(txt); tags.push(after ? r[1] : '');
    });
    var code = k.code(lines.join('\n'));
    [].forEach.call(code.el.children, function (d, i) { if (tags[i]) d.classList.add(tags[i] === 'new' ? 'p10-new' : 'p10-chg'); });
    codeHold.textContent = ''; codeHold.appendChild(code.el);
    smHold.textContent = ''; smHold.appendChild(k.stage(machine().el));
    var nNew = tags.filter(function (t) { return t === 'new'; }).length, nChg = tags.filter(function (t) { return t === 'chg'; }).length;
    if (!after) {
      vars.set({ 'lines added': 0, 'lines changed': 0, 'new types': 0, 'handle() edited': 'no' });
      note.say(design === 'enum'
        ? 'Today\'s lifecycle as an <b>enum and a table</b>. Every move is one <code>allow</code> line; <code>handle</code> reads the table and never names a state. Now press <b>After adding On hold</b>.'
        : 'Today\'s lifecycle as <b>sealed state classes</b>. Each record overrides the events it allows; the interface\'s defaults refuse the rest. Now press <b>After adding On hold</b>.');
      return;
    }
    if (design === 'enum') {
      vars.set({ 'lines added': nNew, 'lines changed': nChg, 'new types': 0, 'handle() edited': 'no' });
      note.say('With the table, On hold is <b>' + nChg + ' changed enum lines</b>, <b>3 new <code>allow</code> rows</b> and one new case in <code>label</code>. <code>handle</code> did not change. The compiler found the <code>label</code> switch for you, because it has no <code>default</code>. The new rows sit next to the old ones, so a reviewer sees the whole lifecycle in one place.');
    } else {
      vars.set({ 'lines added': nNew, 'lines changed': nChg, 'new types': 1, 'handle() edited': 'no' });
      note.say('With state classes, On hold is <b>one new record</b> (OnHold, with its own <code>why</code> field), a <code>hold</code> method on Paid, two refusing defaults on the interface and one changed <code>permits</code> line. Placed, Packed and Shipped did not change: the defaults already refuse <code>hold</code> for them. The pattern switch in <code>label</code> would not compile until OnHold had a case.');
    }
  }
  body.appendChild(k.tools(dSeg, aSeg));
  body.appendChild(smHold);
  body.appendChild(codeHold);
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'new line'], ['compare', 'existing line changed'], ['active', 'the new state']]));
  draw();
});

/* ================= idempotency keys: the lost reply ================= */
DSA.viz('p10-idem', function (body, k) {
  var AMT = 49900, req = 'pay', keysOn = false;
  var S;
  function fresh() {
    S = { pays: [], seq: 0, charges: 0, taken: 0, store: {}, log: [], sent: false, n: 0 };
    if (req === 'capture') { S.pays.push({ id: 'P-1', amount: AMT, status: 'Authorised' }); S.seq = 1; }
  }
  var reqSeg = k.seg([['pay', 'pay ₹499 (creates)'], ['capture', 'capture P-1']], req, function (v) { req = v; fresh(); draw('Reset with the new request.'); }, {
    name: 'Request',
    help: '<b>pay ₹499</b> creates a payment and captures it in one call, so each call that runs makes a new payment. <b>capture P-1</b> takes the money of a payment that already exists in Authorised. The state machine can protect the second one, not the first.'
  });
  var keySeg = k.seg([['off', 'off'], ['on', 'on']], 'off', function (v) { keysOn = v === 'on'; fresh(); draw('Reset with keys ' + v + '.'); }, {
    name: 'Idempotency key',
    help: 'With <b>on</b>, the client makes up one key per user action and sends it on every retry; the server stores key → (fingerprint, response) and answers a repeat from the store. With <b>off</b>, every request looks new to the server.'
  });
  var bSend = k.button('Send', function () { send('send'); }, 'primary');
  var bRetry = k.button('Retry (reply lost)', function () { send('retry'); });
  var bOther = k.button('Retry, changed', function () { send('other'); });
  var row = k.tools(bSend, bRetry, bOther);
  k.explain('Send / Retry (reply lost) / Retry, changed', '<b>Send</b> is the user pressing the button: the server does the work, but the reply is lost on the way back. <b>Retry</b> sends the identical request again, as an app does after a timeout. <b>Retry, changed</b> sends a different request with the same key: ₹599 instead of ₹499 for pay, and capture of payment P-2 for capture. Watch the bank\'s charges and what the client is told.', row);
  var vars = k.vars(), note = p10Note(k);
  var logEl = k.h('div', { class: 'p10-log' }), paysEl = k.h('div', { class: 'p10-kv' }), storeEl = k.h('div', { class: 'p10-kv' });
  var cards = k.h('div', { class: 'p10-cards' },
    k.h('div', { class: 'p10-card' }, k.h('h5', { text: 'Requests (client → server)' }), logEl),
    k.h('div', { class: 'p10-card' }, k.h('h5', { text: 'Payments on the server' }), paysEl, k.h('h5', { text: 'Idempotency key store', style: { marginTop: '10px' } }), storeEl));
  function fp(kind, amount, pid) { return kind === 'pay' ? 'POST /payments order=O-1 amount=' + amount : 'POST /payments/' + pid + '/capture'; }
  function work(kind, amount, pid) {
    if (kind === 'pay') {
      var p = { id: 'P-' + (++S.seq), amount: amount, status: 'Captured' };
      S.pays.push(p); S.charges++; S.taken += amount;
      return { code: 201, body: p.id + ' CAPTURED ' + amount };
    }
    var q = S.pays.filter(function (x) { return x.id === pid; })[0];
    if (!q) return { code: 404, body: 'no payment ' + pid };
    if (q.status !== 'Authorised') return { code: 409, body: 'cannot CAPTURE when ' + q.status.toUpperCase() };
    q.status = 'Captured'; S.charges++; S.taken += q.amount;
    return { code: 200, body: q.id + ' CAPTURED ' + q.amount };
  }
  function send(how) {
    if (how !== 'send' && !S.sent) return;
    if (how === 'send') S.sent = true;
    var amount = req === 'pay' && how === 'other' ? 59900 : AMT;
    var pid = req === 'capture' ? (how === 'other' ? 'P-2' : 'P-1') : null;
    if (req === 'capture' && how === 'other' && !S.pays.some(function (x) { return x.id === 'P-2'; })) { S.pays.push({ id: 'P-2', amount: AMT, status: 'Authorised' }); S.seq = Math.max(S.seq, 2); }
    var key = keysOn ? 'k-7f3' : null, f = fp(req, amount, pid), r, replay = false, why;
    if (!key) { r = work(req, amount, pid); }
    else if (!S.store[key]) { r = work(req, amount, pid); S.store[key] = { fp: f, r: r }; }
    else if (S.store[key].fp !== f) { r = { code: 422, body: 'key k-7f3 was used for a different request' }; }
    else { r = S.store[key].r; replay = true; }
    S.n++;
    var lost = how === 'send';
    S.log.push({ n: S.n, line: (req === 'pay' ? 'pay ' + p10Rs(amount) : 'capture ' + pid) + (key ? ' · key k-7f3' : ' · no key'), r: r, replay: replay, lost: lost, bad: S.charges > 1 || r.code === 409 || r.code === 422 });
    if (how === 'send') why = 'The server ran the request: ' + (req === 'pay' ? 'it created P-1, authorised and captured ' + p10Rs(AMT) : 'P-1 moved Authorised → Captured') + '. Then the reply was <b>lost</b>, so the client does not know it worked. Press Retry, as the app would.';
    else if (r.code === 422) why = '<b>422.</b> The key k-7f3 is known, but the fingerprint differs (<code>' + k.esc(f) + '</code> instead of <code>' + k.esc(S.store[key].fp) + '</code>). Replaying the old answer would be wrong and running the new request would break "one key, one action", so the server refuses and does nothing.';
    else if (replay) why = '<b>Replayed.</b> The key k-7f3 and the fingerprint match a finished request, so the server did <b>no work</b> and returned the stored <code>' + r.code + ' ' + k.esc(r.body) + '</code>. The bank charged ' + S.charges + ' time' + (S.charges === 1 ? '' : 's') + ' in total. The client gets the answer the lost reply would have given.';
    else if (req === 'pay') why = 'No key, so the server cannot tell this is the same purchase. It created <b>' + S.pays[S.pays.length - 1].id + '</b> and charged ' + p10Rs(amount) + ' again. The customer has now paid <b>' + p10Rs(S.taken) + '</b>. The state machine did nothing wrong: each payment moved Created → Authorised → Captured once.';
    else if (r.code === 409) why = '<b>409: cannot CAPTURE when CAPTURED.</b> The state machine refused the repeat, so the money moved only once. But the client is told its capture failed, although it worked. If it believes that, the shop may cancel a paid order.' + (keysOn ? ' A new key means a new request, so the store could not help.' : ' A key would have returned the stored 200.');
    else if (req === 'capture' && how === 'other') why = 'No key, and this is a capture of a <b>different payment</b>, P-2, so the server ran it: ' + k.esc(r.body) + '. That is correct: it is a new request, not a repeat.';
    else why = 'The server ran it: ' + k.esc(r.body) + '.';
    draw(why);
  }
  function draw(msg) {
    logEl.textContent = '';
    if (!S.log.length) logEl.appendChild(k.h('div', { class: 'empty', text: 'Nothing sent yet.' }));
    S.log.forEach(function (e) {
      var st = e.replay ? 'done' : e.r.code >= 400 ? 'bad' : (req === 'pay' && e.n > 1) ? 'bad' : '';
      logEl.appendChild(k.h('div', { class: 'row' + (st ? ' s-' + st : '') },
        k.h('i', { text: '#' + e.n }), k.h('span', { text: e.line }),
        k.h('b', { text: '→ ' + e.r.code + ' ' + e.r.body + (e.replay ? ' (stored)' : '') }),
        e.lost ? k.h('i', { text: 'reply lost' }) : null));
    });
    paysEl.textContent = '';
    if (!S.pays.length) paysEl.appendChild(k.h('div', { text: 'none yet' }));
    S.pays.forEach(function (p) {
      var cls = p.status === 'Captured' ? 'done' : 'frontier';
      paysEl.appendChild(k.h('div', null, p.id + ' ' + p10Rs(p.amount) + ' ', k.h('span', { class: 'p10-pill s-' + cls, text: p.status })));
    });
    storeEl.textContent = '';
    var ks = Object.keys(S.store);
    if (!keysOn) storeEl.appendChild(k.h('div', { text: 'keys are off: nothing stored' }));
    else if (!ks.length) storeEl.appendChild(k.h('div', { text: 'empty' }));
    ks.forEach(function (key) { storeEl.appendChild(k.h('div', { text: key + ' → ' + S.store[key].fp + ' → ' + S.store[key].r.code + ' ' + S.store[key].r.body })); });
    vars.set({ 'bank charges': S.charges, 'customer paid': p10Rs(S.taken), 'payments': S.pays.length });
    bSend.disabled = S.sent; bRetry.disabled = !S.sent; bOther.disabled = !S.sent;
    note.say(msg || (req === 'pay'
      ? 'The client will send <b>pay ₹499</b> for order O-1' + (keysOn ? ' with key <code>k-7f3</code>' : ' with no key') + '. Press Send.'
      : 'Payment P-1 is <b>Authorised</b> (₹499 held at checkout). The client will send <b>capture P-1</b>' + (keysOn ? ' with key <code>k-7f3</code>' : ' with no key') + '. Press Send.'));
  }
  var reset = k.button('Reset', function () { fresh(); draw(); });
  body.appendChild(k.tools(reqSeg, keySeg));
  body.appendChild(row);
  row.appendChild(reset);
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(cards);
  body.appendChild(k.legend([['done', 'answered from the store'], ['bad', 'double charge or error'], ['frontier', 'held, not captured']]));
  fresh(); draw();
});

/* ================= event sourcing: replay O-1 ================= */
DSA.viz('p10-replay', function (body, k) {
  var EVS = [
    { txt: '#1 pay      asha       amount 49900', ev: 'PAY', to: 'Paid', line: 3 },
    { txt: '#2 pack     warehouse', ev: 'PACK', to: 'Packed', line: 4 },
    { txt: '#3 ship     warehouse  TRK-7', ev: 'SHIP', to: 'Shipped', line: 5 },
    { txt: '#4 deliver  courier    5 Mar 15:00', ev: 'DELIVER', to: 'Delivered', line: 6 },
    { txt: '#5 return   asha       day 3', ev: 'RETURN', to: 'Refunded', line: 8 }
  ];
  var code = k.code([
    'void apply(Transition t) {',
    '  switch (t.event()) {',
    '    case PAY -> paid = t.amount();',
    '    case PACK -> { }',
    '    case SHIP -> tracking = t.tracking();',
    '    case DELIVER -> deliveredAt = t.at();',
    '    case CANCEL -> refunded = paid;',
    '    case RETURN -> refunded = paid;',
    '  }',
    '  status = t.to();',
    '}'
  ].join('\n'));
  var list = k.h('div', { class: 'p10-evs' }), vars = k.vars();
  var frames = [], s = { status: 'Placed', paid: 0, tracking: '–', deliveredAt: '–', refunded: 0 };
  frames.push({ upto: 0, s: k.clone(s), line: null, note: 'Replay starts from a <b>fresh order</b>: Placed, nothing paid. The five stored transitions of O-1 are on the left; none has been applied yet. No guard runs during replay: every event was already accepted when it happened.' });
  var NOTES = [
    '<b>#1 pay</b>: <code>paid = 49900</code>, status Paid. The same line of <code>apply</code> ran when Asha paid for real.',
    '<b>#2 pack</b>: no field changes, only the status. An event can carry no data.',
    '<b>#3 ship</b>: <code>tracking = "TRK-7"</code>. Stop here and you have the state after 3 events: <b>Shipped</b>. That is how event sourcing answers "where was O-1 on 4 March?".',
    '<b>#4 deliver</b>: <code>deliveredAt</code> is the time stored in the event, not the time of the replay. Replays must not read the clock.',
    '<b>#5 return</b>: <code>refunded = paid</code>, status Refunded. The rebuilt order equals the live one, field by field; the code file asserts it.'
  ];
  EVS.forEach(function (e, i) {
    if (e.ev === 'PAY') s.paid = 49900;
    if (e.ev === 'SHIP') s.tracking = 'TRK-7';
    if (e.ev === 'DELIVER') s.deliveredAt = '5 Mar 15:00';
    if (e.ev === 'RETURN') s.refunded = s.paid;
    s.status = e.to;
    frames.push({ upto: i + 1, s: k.clone(s), line: e.line, note: NOTES[i] });
  });
  frames.push({ upto: 5, snap: 3, s: k.clone(s), line: null, note: 'With millions of events, replay from the start is slow. A <b>snapshot</b> stores the state after event #3 (Shipped, paid 49900, TRK-7). The next load reads the snapshot and applies only #4 and #5: same result, two steps instead of five.' });
  k.player({ frames: frames, interval: 1700, draw: function (f) {
    list.textContent = '';
    EVS.forEach(function (e, i) {
      var cls = f.snap && i < f.snap ? 'dim' : i < f.upto - 1 ? 'done' : i === f.upto - 1 ? 'active' : 'dim';
      if (f.snap) cls = i < f.snap ? 'dim' : 'active';
      list.appendChild(k.h('div', { class: 's-' + cls, text: e.txt }));
      if (f.snap && i === f.snap - 1) list.appendChild(k.h('div', { class: 'snap s-frontier', text: 'snapshot after #3: Shipped, paid 49900, TRK-7' }));
    });
    code.line(f.line ? [f.line, 10] : null);
    vars.set({ status: f.s.status, paid: f.s.paid, tracking: f.s.tracking, deliveredAt: f.s.deliveredAt, refunded: f.s.refunded });
  } });
  body.insertBefore(k.split(k.h('div', null, k.h('div', { class: 'p10-sub', text: 'Stored transitions of O-1' }), list), code.el), body.firstChild);
  body.insertBefore(vars.el, body.children[1]);
  body.appendChild(k.legend([['done', 'applied'], ['active', 'being applied'], ['frontier', 'snapshot']]));
});

/* ================= seat hold expiry: lazy versus sweeper ================= */
DSA.viz('p10-hold', function (body, k) {
  var END = 15, EXP = 10, TICKS = [4, 8, 12];
  var now = 6, mode = 'lazy', acts = [];
  var X0 = 80, X1 = 425;
  function x(m) { return X0 + (X1 - X0) * m / END; }
  function hhmm(m) { var mm = Math.floor(m), ss = Math.round((m - mm) * 60); return '18:' + String(mm).padStart(2, '0') + (ss ? ':' + String(ss).padStart(2, '0') : ''); }
  function lazy() { return mode !== 'sweeper'; }
  function sweeps() { return mode !== 'lazy'; }
  /* replay the stored row from the start: sweeper ticks and reader actions, in time order */
  function sim() {
    var r = { row: 'HELD', at: null, by: null, owner: 'asha (held)', out: [] };
    var evs = acts.filter(function (a) { return a.t <= now; }).map(function (a) { return { t: a.t, kind: a.kind }; });
    if (sweeps()) TICKS.forEach(function (t) { if (t <= now) evs.push({ t: t, kind: 'sweep' }); });
    evs.sort(function (a, b) { return a.t - b.t || (a.kind === 'sweep' ? -1 : 1); });
    evs.forEach(function (e) {
      if (e.kind === 'sweep') {
        if (r.row === 'HELD' && e.t >= EXP) { r.row = 'EXPIRED'; r.at = e.t; r.by = 'the sweeper'; r.owner = 'free'; }
        r.out.push({ t: e.t, kind: 'sweep' });
        return;
      }
      if (lazy() && r.row === 'HELD' && e.t >= EXP) { r.row = 'EXPIRED'; r.at = e.t; r.by = e.kind === 'ravi' ? 'Ravi\'s read' : 'Asha\'s pay request'; r.owner = 'free'; }
      if (e.kind === 'ravi') {
        if (r.row === 'HELD' || r.row === 'CONFIRMED' || r.owner === 'ravi (held)') r.out.push({ t: e.t, kind: 'ravi', ok: false, wrong: r.row === 'HELD' && e.t >= EXP });
        else { r.owner = 'ravi (held)'; r.out.push({ t: e.t, kind: 'ravi', ok: true }); }
      } else {
        if (r.row === 'HELD') { r.row = 'CONFIRMED'; r.at = e.t; r.by = 'Asha\'s payment'; r.owner = 'asha (sold)'; r.out.push({ t: e.t, kind: 'asha', ok: true, wrong: e.t >= EXP }); }
        else r.out.push({ t: e.t, kind: 'asha', ok: false });
      }
    });
    return r;
  }
  var svg = k.s('svg', { viewBox: '0 0 440 168', role: 'img', 'aria-label': 'seat hold timeline' });
  var vars = k.vars({ flash: false }), note = p10Note(k);
  var clockSl = k.slider({ label: 'Clock:', min: 0, max: END, step: 0.5, value: now, fmt: hhmm, width: 200,
    on: function (v) { now = v; acts = acts.filter(function (a) { return a.t <= now; }); draw(); },
    help: 'Moves the time. The hold started at 18:00 and its <code>expiresAt</code> is 18:10. The top lane is the truth by the clock; the lower lane is what the stored row says. Dragging back removes the actions you made later than the new time.' });
  var modeSeg = k.seg([['lazy', 'Lazy'], ['sweeper', 'Sweeper'], ['both', 'Both']], mode, function (v) { mode = v; draw(); }, {
    name: 'Who expires it',
    help: '<b>Lazy</b>: only a read or a command checks <code>now ≥ expiresAt</code> and expires the row. <b>Sweeper</b>: a job at 18:04, 18:08 and 18:12 (the ticks) expires stale rows, and requests trust the stored row. <b>Both</b>: what most systems do. Watch when the lower lane turns from Held to Expired.'
  });
  var bRavi = k.button('Ravi asks for A5', function () { act('ravi'); });
  var bAsha = k.button('Asha pays', function () { act('asha'); });
  var acts2 = k.tools(bRavi, bAsha);
  k.explain('Ravi asks for A5 / Asha pays', 'Both happen at the current clock time and leave a mark on the timeline. <b>Ravi</b> wants seat A5: he gets it only if the hold is over. <b>Asha</b> pays for her hold: it should succeed only before 18:10. In Lazy and Both modes each request checks the clock first; in Sweeper mode it believes the stored row, which can be out of date.', acts2);
  function act(kind) { acts = acts.filter(function (a) { return !(a.kind === kind); }); acts.push({ t: now, kind: kind }); draw(true, kind); }
  function draw(fromAct, kind) {
    var r = sim();
    svg.textContent = '';
    var S = k.s;
    // axis
    [0, 5, 10, 15].forEach(function (m) {
      svg.appendChild(S('line', { class: 'p10-ax', x1: x(m), y1: 22, x2: x(m), y2: 118 }));
      svg.appendChild(S('text', { class: 'p10-t', x: x(m), y: 15, 'text-anchor': 'middle', text: hhmm(m) }));
    });
    // lane 1: truth
    svg.appendChild(S('text', { class: 'p10-tl', x: 4, y: 49, text: 'clock' }));
    var held1 = Math.min(EXP, END);
    svg.appendChild(S('rect', { class: 'p10-seg s-frontier', x: x(0), y: 32, width: x(held1) - x(0), height: 26, rx: 5 }));
    svg.appendChild(S('rect', { class: 'p10-seg s-dim', x: x(EXP), y: 32, width: x(END) - x(EXP), height: 26, rx: 5 }));
    // lane 2: stored row, up to now
    svg.appendChild(S('text', { class: 'p10-tl', x: 4, y: 99, text: 'row' }));
    svg.appendChild(S('rect', { class: 'p10-lane', x: x(0), y: 82, width: x(END) - x(0), height: 26, rx: 5 }));
    var change = r.at == null ? now : r.at;
    svg.appendChild(S('rect', { class: 'p10-seg s-frontier', x: x(0), y: 82, width: Math.max(0, x(change) - x(0)), height: 26, rx: 5 }));
    if (r.at != null) {
      var cls = r.row === 'CONFIRMED' ? 's-done' : 's-dim';
      svg.appendChild(S('rect', { class: 'p10-seg ' + cls, x: x(r.at), y: 82, width: Math.max(0, x(now) - x(r.at)), height: 26, rx: 5 }));
    }
    // stale stretch: row says HELD after expiry
    if (now > EXP && (r.at == null || r.at > EXP) && (r.row !== 'CONFIRMED' || r.at > EXP)) {
      var se = r.at == null ? now : r.at;
      svg.appendChild(S('rect', { class: 'p10-seg s-bad', x: x(EXP), y: 82, width: Math.max(0, x(se) - x(EXP)), height: 26, rx: 0, opacity: 0.75 }));
    }
    // sweeper ticks
    if (sweeps()) TICKS.forEach(function (t) { svg.appendChild(S('path', { class: 'p10-tick', d: 'M' + x(t) + ',124 l-6,10 h12 z', opacity: t <= now ? 1 : 0.35 })); });
    // action marks
    r.out.forEach(function (o) {
      if (o.kind === 'sweep') return;
      var st = o.ok ? (o.wrong ? 'bad' : 'done') : (o.wrong ? 'bad' : 'compare');
      var y = o.kind === 'ravi' ? 146 : 158;
      svg.appendChild(S('line', { class: 'p10-mk s-' + st, x1: x(o.t), y1: 82, x2: x(o.t), y2: y - 6 }));
      svg.appendChild(S('circle', { class: 'p10-mkd s-' + st, cx: x(o.t), cy: y, r: 6 }));
    });
    // now
    svg.appendChild(S('line', { class: 'p10-now', x1: x(now), y1: 24, x2: x(now), y2: 116 }));
    svg.appendChild(S('circle', { class: 'p10-nowdot', cx: x(now), cy: 24, r: 4 }));
    var truth = r.row === 'CONFIRMED' ? 'confirmed' : now >= EXP ? 'expired' : 'held';
    vars.set({ now: hhmm(now), 'by the clock': truth, 'row says': r.row.toLowerCase(), 'seat A5': r.owner });
    var last = r.out.filter(function (o) { return o.kind === kind; }).pop();
    var msg;
    if (fromAct && last && kind === 'ravi') {
      if (last.ok) msg = 'At ' + hhmm(last.t) + ' Ravi asked for A5. ' + (r.by === 'Ravi\'s read' ? 'His request found the row Held but past <code>expiresAt</code>, so it <b>expired the hold on the spot</b> (lazy expiry) and gave him the seat.' : 'The row already said Expired, so the seat was free and he got it.');
      else if (last.wrong) msg = 'At ' + hhmm(last.t) + ' Ravi asked for A5 and was told it is <b>taken</b>. That is wrong: the hold ended at 18:10. In Sweeper mode the request trusts the stored row, which still says Held until the next sweep at ' + (now < 12 ? '18:12' : 'the next tick') + '.';
      else msg = 'At ' + hhmm(last.t) + ' Ravi asked for A5: ' + (r.row === 'CONFIRMED' ? 'sold to Asha.' : 'still held by Asha, correctly, because it is before 18:10.');
    } else if (fromAct && last && kind === 'asha') {
      if (last.ok && last.wrong) msg = '<b>Accepted a late payment.</b> At ' + hhmm(last.t) + ' the hold had expired, but the row still said Held (Sweeper mode, no check on the request), so Asha\'s payment confirmed it. With a lazy check the request would have refused.';
      else if (last.ok) msg = 'At ' + hhmm(last.t) + ' Asha paid before 18:10: Held → <b>Confirmed</b>. The seat is sold and nothing will expire it.';
      else msg = 'At ' + hhmm(last.t) + ' Asha\'s payment was <b>refused</b>: ' + (r.by === 'Asha\'s pay request' ? 'her own request saw the hold was past 18:10 and expired it first (lazy expiry).' : 'the hold is ' + (r.owner === 'ravi (held)' ? 'expired and A5 now belongs to Ravi.' : 'already expired.')) + ' Her card must not be charged.';
    } else if (now < EXP) msg = 'It is ' + hhmm(now) + '. The hold runs until 18:10, so both lanes say <b>Held</b>. Drag the clock past 18:10.';
    else if (r.row === 'CONFIRMED') msg = 'It is ' + hhmm(now) + '. The row has said <b>Confirmed</b> since ' + hhmm(r.at) + '. Expiry no longer applies: the lazy check and the sweeper only touch rows that are still Held.';
    else if (r.at == null || r.row !== 'EXPIRED') msg = 'It is ' + hhmm(now) + '. By the clock the hold <b>expired at 18:10</b>, but the stored row still says <b>Held</b> (red stretch): nothing has looked at it' + (sweeps() ? ' and the next sweep has not run yet.' : '. In Lazy mode the row changes only when a request reads it: press Ravi asks for A5.');
    else msg = 'It is ' + hhmm(now) + '. The row was set to <b>Expired</b> at ' + hhmm(r.at) + ' by ' + r.by + '. ' + (r.at > EXP ? 'Between 18:10 and ' + hhmm(r.at) + ' it was out of date (red).' : '');
    note.say(msg);
  }
  var reset = k.button('Reset', function () { acts = []; now = 6; clockSl.set(6); draw(); });
  acts2.appendChild(reset);
  body.appendChild(k.tools(clockSl, modeSeg));
  body.appendChild(acts2);
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['frontier', 'held'], ['bad', 'row out of date, or a wrong answer'], ['done', 'confirmed, or got the seat'], ['compare', 'correctly refused']]));
  draw();
});

/* ================= confirm versus the sweeper ================= */
DSA.viz('p10-race', function (body, k) {
  var mode = 'plain';
  var actors = [{ id: 'r', name: 'Ravi\'s request', short: 'Ravi' }, { id: 'sw', name: 'Sweeper' }, { id: 'db', name: 'holds table', short: 'holds' }, { id: 'm', name: 'Meera' }];
  function spec(m) {
    var msgs = [
      { from: 'r', to: 'db', text: 'read h-1', note: '<b>18:09:59.</b> Ravi presses Pay. His request reads hold h-1: Held, expires at 18:10:00. It is still live.' },
      { from: 'db', to: 'r', text: 'HELD, live', kind: 'return', note: 'The check passes. From here on, nothing stops anyone else from changing h-1: the request holds no lock.' },
      { from: 'r', to: 'r', text: 'charge card', kind: 'self', note: 'The card network takes about 2 seconds. The world moves on while Ravi\'s request waits.' },
      { from: 'sw', to: 'db', text: 'expire stale', note: '<b>18:10:00.</b> The sweeper finds h-1 past its time and runs <code>SET status = \'EXPIRED\' WHERE id = \'h-1\' AND status = \'HELD\'</code>.' },
      { from: 'db', to: 'sw', text: '1 row', kind: 'return', note: 'One row changed: h-1 is Expired. Correct on its own: the hold really was over.' },
      { from: 'm', to: 'db', text: 'hold A5', note: '<b>18:10:01.</b> Meera asks for A5. h-1 is Expired, so the seat is free.' },
      { from: 'db', to: 'm', text: 'h-2 HELD', kind: 'return', note: 'A new hold h-2 is created for Meera. Also correct on its own.' }
    ];
    if (m === 'plain') {
      msgs.push({ from: 'r', to: 'db', text: 'SET CONFIRMED', note: '<b>18:10:01.</b> The card went through. Ravi\'s request writes <code>SET status = \'CONFIRMED\' WHERE id = \'h-1\'</code> with no condition on the old status. It overwrites Expired.' });
      msgs.push({ from: 'db', to: 'r', text: '1 row', kind: 'return', note: '<b>Sold twice.</b> Ravi is told "booked" and Meera holds the same seat. Each step was right; the gap between Ravi\'s check and his write was not protected. <code>SeatHolds.java</code> asserts this: the plain version ends with two owners of A7.' });
    } else {
      msgs.push({ from: 'r', to: 'db', text: 'CONFIRM if HELD', note: '<b>18:10:01.</b> Ravi\'s request writes <code>SET status = \'CONFIRMED\' WHERE id = \'h-1\' AND status = \'HELD\'</code>: a compare-and-set.' });
      msgs.push({ from: 'db', to: 'r', text: '0 rows', kind: 'return', note: 'h-1 is no longer Held, so the update matches <b>0 rows</b>. Nothing changed: Ravi\'s request knows it lost the race.' });
      msgs.push({ from: 'r', to: 'r', text: 'void card', kind: 'self', note: 'The loser undoes its own side effect: the card authorisation is voided and Ravi is told "your hold expired, please pick again". A5 has exactly one owner, Meera. The code file runs this race 300 times with real threads.' });
    }
    return { label: 'confirm versus sweeper', actors: actors, messages: msgs, future: 'dim' };
  }
  var holder = k.h('div'), seq = null;
  var seg = k.seg([['plain', 'Plain write'], ['cas', 'Compare-and-set']], mode, function (v) { mode = v; build(); }, {
    name: 'Plain write / Compare-and-set',
    help: 'How Ravi\'s request writes Confirmed at the end. <b>Plain write</b> sets the status whatever it is now. <b>Compare-and-set</b> sets it only if it is still Held. Play both: the first seven steps are the same, the ending is not.'
  });
  body.appendChild(k.tools(seg));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1800, draw: function (f) { if (seq) seq.show(f.i); } });
  function build() {
    seq = k.sequence(spec(mode));
    holder.textContent = ''; holder.appendChild(seq.el);
    var sp = spec(mode);
    var frames = [{ i: -1, note: 'Seat A5 is held for Ravi (hold h-1) until 18:10:00. Meera is waiting for A5. Press Play.' }].concat(sp.messages.map(function (m, i) { return { i: i, note: m.note }; }));
    player.set(frames);
  }
  build();
});
