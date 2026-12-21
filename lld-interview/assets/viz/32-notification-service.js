/* Widgets for pages/32-notification-service.html
   p32-classes   the class diagram of the service (k.classDiagram); tap a class for its job
   p32-pipeline  one request through validate, dedup, preferences, render and enqueue; the reader picks the
                 event, the user's locale, three opt-outs and the time of day; each channel says sent now,
                 held until 08:00, or skipped and why, with the rendered text (same rules as the Java file)
   p32-flows     four flows as sequence diagrams (k.sequence + k.player): an OTP, an offer at night,
                 failover then a dead letter, a timeout retried on the same provider
   p32-failover  60 s of SMS traffic while the primary provider is down: retry only, failover per message,
                 or failover with a circuit breaker; outage length and "refuses fast / times out"
   p32-states    the delivery lifecycle (k.stateMachine + k.stateButtons); illegal events refused
   p32-race      two duplicate-send races and their fixes, as sequence diagrams
   p32-ext       the class diagram with "what changes?" for five extensions */

(function () {
  if (document.getElementById('p32-style')) return;
  var st = document.createElement('style');
  st.id = 'p32-style';
  st.textContent =
    '.p32-lbl{fill:var(--text-soft);font:600 13px var(--sans)}' +
    '.p32-lblb{fill:var(--text);font:700 13px var(--sans)}' +
    '.p32-tick{fill:var(--text-soft);font:600 12px var(--sans)}' +
    '.p32-axis{stroke:var(--text-soft);stroke-width:1.2}' +
    '.p32-down{fill:color-mix(in srgb,var(--v-bad) 12%,transparent)}' +
    '.p32-bar{fill:color-mix(in srgb,var(--f,var(--v-active)) 60%,var(--bg-card));stroke:none}' +
    '.p32-bar.s-done{--f:var(--v-done)}.p32-bar.s-bad{--f:var(--v-bad)}.p32-bar.s-compare{--f:var(--v-compare)}' +
    '.p32-seg{fill:color-mix(in srgb,var(--f,var(--v-idle)) 70%,var(--bg-card));stroke:var(--bg-card);stroke-width:.6}' +
    '.p32-seg.s-done{--f:var(--v-done)}.p32-seg.s-bad{--f:var(--v-bad)}.p32-seg.s-compare{--f:var(--v-compare)}' +
    '.p32-stage{fill:color-mix(in srgb,var(--f,var(--v-idle)) 22%,var(--bg-card));stroke:var(--l,var(--border-strong));stroke-width:1.8}' +
    '.p32-stage.s-done{--f:var(--v-done);--l:var(--v-done)}.p32-stage.s-bad{--f:var(--v-bad);--l:var(--v-bad)}' +
    '.p32-stage.s-compare{--f:var(--v-compare);--l:var(--v-compare)}.p32-stage.s-dim{opacity:.4}' +
    '.p32-arrow{stroke:var(--text-soft);stroke-width:1.6;fill:none}' +
    '.p32-head{fill:var(--text-soft)}' +
    '.p32-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;margin-top:8px}' +
    '.p32-card{border:1px solid var(--border);border-left:4px solid var(--l,var(--border-strong));border-radius:8px;padding:8px 10px;background:var(--bg-card);font-size:14px;line-height:1.4}' +
    '.p32-card.s-done{--l:var(--v-done)}.p32-card.s-bad{--l:var(--v-bad)}.p32-card.s-compare{--l:var(--v-compare)}.p32-card.s-dim{opacity:.55}' +
    '.p32-card h5{margin:0 0 2px;font-size:14px;display:flex;justify-content:space-between;gap:8px;align-items:baseline}' +
    '.p32-chip{font-size:12px;font-weight:700;padding:1px 7px;border-radius:10px;background:color-mix(in srgb,var(--l,var(--v-idle)) 22%,var(--bg-card));white-space:nowrap}' +
    '.p32-why{color:var(--text-soft);font-size:13px}' +
    '.p32-msg{margin-top:4px;font:13px/1.4 var(--mono);background:var(--bg-inset);border-radius:6px;padding:4px 6px;overflow-wrap:anywhere}' +
    '.p32-toggle.on{background:var(--v-bad);color:var(--v-bad-ink);border-color:var(--v-bad)}';
  document.head.appendChild(st);
})();

function p32Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p32Text(k, parent, cls, x, y, s, anchor) {
  var t = k.s('text', { class: cls, x: x, y: y, 'text-anchor': anchor || 'middle', 'dominant-baseline': 'central' });
  t.textContent = s; parent.appendChild(t); return t;
}
function p32Cls(pos, id, name, kind, fields, methods) {
  var p = pos[id];
  return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] };
}
function p32Esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

/* ================= class diagram ================= */
var P32_ROLE = {
  Service: ['NotificationService', 'The one entry point. <code>submit(request)</code> runs the pipeline: validate, dedup on the idempotency key, preferences, render, then one <b>Delivery</b> per allowed channel into that channel\'s queue. Worker threads per channel take due deliveries, send them and apply the result.', ['Request', 'Templates', 'Prefs', 'Delivery', 'Channel']],
  Request: ['NotificationRequest', 'A <b>record</b>: idempotency key, event type (OTP, ORDER_SHIPPED, WEEKLY_OFFER), user id, the data for the template, and an optional send time. The event type says the category and the channels.', ['Service']],
  Templates: ['TemplateStore', 'A template per (event type, channel, locale). <code>find</code> falls back from <code>hi-IN</code> to <code>hi</code> to <code>en</code>; the renderer fills <code>{{variables}}</code> and refuses text with a hole in it.', ['Service']],
  Prefs: ['Preferences', 'Per user: channels switched off, (category, channel) pairs switched off, and quiet hours in the user\'s own time zone. The category decides which of these a message must obey.', ['Service']],
  Delivery: ['Delivery', 'One message on one channel: the rendered text, its status, attempts, the time it may be sent (<code>notBefore</code>), when it expires, and the provider\'s message id once accepted.', ['Service', 'Status']],
  Channel: ['Channel', 'A <b>strategy</b> for one way of reaching a person: <code>addressOf(user)</code>, <code>interruptive()</code> (does it make a sound?) and <code>send(message)</code>. Adding WhatsApp is one new class and one <code>register</code> line.', ['Service', 'ProviderChannel']],
  Status: ['DeliveryStatus', 'An <b>enum</b> with a transition table: Created, Queued, Sending, Sent, Delivered, Retrying, Failed, Dead. Every change goes through it, so an illegal move (a second claim, a receipt for a failed message) is refused.', ['Delivery']],
  ProviderChannel: ['ProviderChannel', 'Email, SMS and push: an ordered list of <b>providers</b> (primary, then secondary), each behind a circuit breaker. On a definite failure it tries the next provider; after a timeout it does not.', ['Channel', 'Provider', 'Breaker']],
  Breaker: ['CircuitBreaker', 'After 3 failures in a row it <b>opens</b>: calls skip that provider for 30 s. Then it lets one probe call through; success closes it again.', ['ProviderChannel']],
  Provider: ['Provider', 'An <b>adapter</b> around one vendor\'s API (an SMS gateway, an email service, a push service). It turns the vendor\'s answers into Accepted, TempFailure (maybe sent or not) or PermFailure.', ['ProviderChannel']],
  Retry: ['RetryPolicy', 'A <b>strategy</b> for "how long until the next try?": backoff with full jitter, 4 attempts. Empty means give up: the delivery is Dead and a dead letter is stored. The line from the service is not drawn.', ['Service']],
  Limiter: ['FixedWindowLimiter', 'Counts per key: "at most 2 marketing emails per user per day" (skip) and "at most 50 SMS per second on this channel" (wait, then send). Page 27 designs better limiters. The line from the service is not drawn.', ['Service']]
};
var P32_POS = {
  Service: [92, 40], Request: [335, 40],
  Templates: [92, 150], Prefs: [335, 150],
  Delivery: [92, 260], Channel: [335, 260],
  Status: [92, 370], ProviderChannel: [335, 370],
  Breaker: [92, 480], Provider: [335, 480],
  Retry: [92, 590], Limiter: [335, 590]
};

DSA.viz('p32-classes', function (body, k) {
  var P = P32_POS;
  var classes = [
    p32Cls(P, 'Service', 'NotificationService', null, ['- lanes, byKey'], ['+ submit(request)']),
    p32Cls(P, 'Request', 'NotificationRequest', 'record', ['key, eventType, userId']),
    p32Cls(P, 'Templates', 'TemplateStore', null, null, ['+ find(type, ch, locale)']),
    p32Cls(P, 'Prefs', 'Preferences', null, ['- channelsOff, quiet'], ['+ allows(cat, ch)']),
    p32Cls(P, 'Delivery', 'Delivery', null, ['- status, attempts', '- notBefore']),
    p32Cls(P, 'Channel', 'Channel', 'interface', null, ['+ send(message)']),
    p32Cls(P, 'Status', 'DeliveryStatus', 'enum', ['CREATED, QUEUED, ...']),
    p32Cls(P, 'ProviderChannel', 'ProviderChannel', null, ['- providers'], ['+ send(message)']),
    p32Cls(P, 'Breaker', 'CircuitBreaker', null, ['- failures, openUntil']),
    p32Cls(P, 'Provider', 'Provider', 'interface', null, ['+ send(message)']),
    p32Cls(P, 'Retry', 'RetryPolicy', 'interface', null, ['+ delayAfter(n)']),
    p32Cls(P, 'Limiter', 'FixedWindowLimiter', null, null, ['+ tryAcquire(key)'])
  ];
  var rels = [
    { from: 'Service', to: 'Request', type: 'dependency' },
    { from: 'Service', to: 'Templates', type: 'association', directed: true },
    { from: 'Service', to: 'Prefs', type: 'association', directed: true },
    { from: 'Service', to: 'Channel', type: 'association', directed: true, toMult: '*' },
    { from: 'Delivery', to: 'Status', type: 'association', directed: true },
    { from: 'ProviderChannel', to: 'Channel', type: 'implements' },
    { from: 'ProviderChannel', to: 'Provider', type: 'composition', toMult: '1..*' },
    { from: 'ProviderChannel', to: 'Breaker', type: 'composition' }
  ];
  var cd = k.classDiagram({ label: 'notification service classes', classes: classes, relations: rels, maxBox: 210 });
  var note = p32Note(k);
  cd.onClass(function (id) {
    var r = P32_ROLE[id], m = {};
    Object.keys(P32_ROLE).forEach(function (x) { m[x] = 'dim'; });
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
  note.say('Twelve classes. <b>NotificationService</b> takes a <b>NotificationRequest</b>, reads <b>Preferences</b> and the <b>TemplateStore</b>, and creates a <b>Delivery</b> per channel. Each <b>Channel</b> is a strategy; <b>ProviderChannel</b> holds a primary and a secondary <b>Provider</b>, each behind a <b>CircuitBreaker</b>. Tap a class.');
});

/* ================= the pipeline, decided by the same rules as the Java file ================= */
var P32_EVENTS = {
  otp: { name: 'OTP', cat: 'SECURITY', chans: ['SMS'], data: { code: '482913' } },
  ship: { name: 'ORDER_SHIPPED', cat: 'TRANSACTIONAL', chans: ['PUSH', 'EMAIL', 'IN_APP'], data: { name: 'Asha', order_id: '77', link: 'ex.com/t/77', eta: 'Thursday' } },
  offer: { name: 'WEEKLY_OFFER', cat: 'MARKETING', chans: ['EMAIL', 'SMS', 'PUSH'], data: { name: 'Asha', discount: '20%' } },
  bad: { name: 'ORDER_SHIPPED', cat: 'TRANSACTIONAL', chans: ['PUSH', 'EMAIL', 'IN_APP'], data: { name: 'Asha', order_id: '78', link: 'ex.com/t/78' } }
};
var P32_TPL = {
  'OTP|SMS|en': '{{code}} is your login code. It expires in 5 minutes.',
  'OTP|SMS|hi': '{{code}} aapka login code hai. Yeh 5 minute mein khatam hoga.',
  'ORDER_SHIPPED|PUSH|en': 'Order {{order_id}} has shipped',
  'ORDER_SHIPPED|PUSH|hi': 'Order {{order_id}} bhej diya gaya hai',
  'ORDER_SHIPPED|EMAIL|en': 'Hi {{name}}, order {{order_id}} has shipped. Track it: {{link}}',
  'ORDER_SHIPPED|IN_APP|en': 'Order {{order_id}} has shipped. Arriving {{eta}}.',
  'WEEKLY_OFFER|EMAIL|en': 'Hi {{name}}, {{discount}} off everything until Sunday.',
  'WEEKLY_OFFER|SMS|en': '{{discount}} off until Sunday. Reply STOP to opt out.',
  'WEEKLY_OFFER|PUSH|en': '{{discount}} off this week',
  'WEEKLY_OFFER|PUSH|hi': 'Is hafte {{discount}} ki chhoot'
};
var P32_CAT = { SECURITY: { optOut: true, quiet: true }, TRANSACTIONAL: { optOut: false, quiet: true }, MARKETING: { optOut: false, quiet: false } };
var P32_LOUD = { SMS: true, PUSH: true, EMAIL: false, IN_APP: false };
var P32_CHNAME = { SMS: 'SMS', PUSH: 'Push', EMAIL: 'Email', IN_APP: 'In-app' };

function p32Find(type, ch, locale) {
  var list = [locale, locale.split('-')[0], 'en'];
  for (var i = 0; i < list.length; i++) { var t = P32_TPL[type + '|' + ch + '|' + list[i]]; if (t) return { text: t, locale: list[i] }; }
  return null;
}
function p32Vars(type) {
  var s = {};
  Object.keys(P32_TPL).forEach(function (key) { if (key.split('|')[0] === type) (P32_TPL[key].match(/\{\{\w+\}\}/g) || []).forEach(function (v) { s[v.slice(2, -2)] = 1; }); });
  return Object.keys(s).sort();
}
function p32Render(t, data) { return t.replace(/\{\{(\w+)\}\}/g, function (_, v) { return data[v]; }); }

/* returns { rejected, missing, rows: [{ ch, state, chip, why, msg }] } */
function p32Decide(evKey, locale, night, prefs) {
  var ev = P32_EVENTS[evKey], rules = P32_CAT[ev.cat];
  var missing = p32Vars(ev.name).filter(function (v) { return !(v in ev.data); });
  if (missing.length) return { rejected: true, missing: missing, rows: [] };
  var rows = ['EMAIL', 'SMS', 'PUSH', 'IN_APP'].map(function (ch) {
    if (ev.chans.indexOf(ch) < 0) return { ch: ch, state: 'dim', chip: 'not used', why: ev.name + ' does not use ' + P32_CHNAME[ch] + '.' };
    var off = (ch === 'SMS' && prefs.sms) || (ch === 'PUSH' && prefs.push) || (ch === 'SMS' && ev.cat === 'MARKETING' && prefs.mkt);
    var overrode = off && rules.optOut;
    if (off && !rules.optOut) return { ch: ch, state: 'bad', chip: 'skipped', why: 'Opted out: ' + (ch === 'SMS' && !prefs.sms ? 'no marketing by SMS' : 'no ' + P32_CHNAME[ch] + ' at all') + '. Recorded as a skip, so support can answer "why did I not get it?".' };
    var t = p32Find(ev.name, ch, locale);
    var msg = p32Render(t.text, ev.data);
    var loc = t.locale === locale ? 'the ' + locale + ' template' : 'no ' + locale + ' template' + (t.locale === 'en' && locale.split('-')[0] !== 'en' ? ' and no ' + locale.split('-')[0] + ' one' : '') + ', so ' + t.locale;
    if (night && P32_LOUD[ch] && !rules.quiet) return { ch: ch, state: 'compare', chip: 'held to 08:00', why: 'Quiet hours 22:00 to 08:00 and ' + P32_CHNAME[ch] + ' makes a sound: queued with notBefore = 08:00. Rendered from ' + loc + '.', msg: msg };
    var extra = overrode ? ' The user switched SMS off, but a SECURITY message ignores opt-outs.' : night && P32_LOUD[ch] ? ' It is night, but ' + ev.cat + ' ignores quiet hours.' : night ? ' ' + P32_CHNAME[ch] + ' makes no sound, so quiet hours do not hold it.' : '';
    return { ch: ch, state: 'done', chip: 'sent now', why: 'Queued, due now. Rendered from ' + loc + '.' + extra, msg: msg };
  });
  return { rejected: false, rows: rows };
}

DSA.viz('p32-pipeline', function (body, k) {
  var evKey = 'offer', locale = 'hi-IN', night = true, prefs = { sms: false, mkt: true, push: false };
  var STAGES = ['validate', 'dedup', 'prefs', 'render', 'enqueue'];
  var svg = k.s('svg', { viewBox: '0 0 440 64', role: 'img', 'aria-label': 'the five stages of submit' });
  var cards = k.h('div', { class: 'p32-cards' });
  var note = p32Note(k);
  function stageStrip(res) {
    svg.textContent = '';
    var W = 72, gap = (440 - 8 - 5 * W) / 4;
    var queued = res.rows.filter(function (r) { return r.state === 'done' || r.state === 'compare'; }).length;
    var skipped = res.rows.filter(function (r) { return r.state === 'bad'; }).length;
    STAGES.forEach(function (s, i) {
      var x = 4 + i * (W + gap), cls;
      if (res.rejected) cls = i === 0 ? 's-bad' : 's-dim';
      else if (s === 'prefs') cls = skipped ? 's-compare' : 's-done';
      else if (s === 'enqueue') cls = queued ? 's-done' : 's-dim';
      else cls = 's-done';
      svg.appendChild(k.s('rect', { class: 'p32-stage ' + cls, x: x, y: 8, width: W, height: 40, rx: 8 }));
      p32Text(k, svg, 'p32-lblb', x + W / 2, 28, s);
      if (i < 4) {
        var ax = x + W + 2, bx = x + W + gap - 3;
        svg.appendChild(k.s('path', { class: 'p32-arrow', d: 'M' + ax + ',28L' + (bx - 5) + ',28' }));
        svg.appendChild(k.s('path', { class: 'p32-head', d: 'M' + bx + ',28L' + (bx - 6) + ',24L' + (bx - 6) + ',32Z' }));
      }
    });
  }
  function draw() {
    var res = p32Decide(evKey, locale, night, prefs), ev = P32_EVENTS[evKey];
    stageStrip(res);
    cards.textContent = '';
    if (res.rejected) {
      cards.appendChild(k.h('div', { class: 'p32-card s-bad', html: '<h5><span>Request rejected (400)</span><span class="p32-chip">nothing queued</span></h5><div class="p32-why">The templates of ORDER_SHIPPED use <code>{{' + res.missing.join('}}</code>, <code>{{') + '}}</code>, and the request did not send it. Validation stops it before any channel is tried, so the user never gets "Arriving {{eta}}." on one channel and nothing on another.</div>' }));
      note.say('<b>Validate</b> failed: missing variable <code>' + res.missing.join(', ') + '</code>. The caller gets a 400 with the name, fixes its code, and sends again with the same idempotency key.');
      return;
    }
    res.rows.forEach(function (r) {
      cards.appendChild(k.h('div', { class: 'p32-card s-' + r.state, html: '<h5><span>' + P32_CHNAME[r.ch] + '</span><span class="p32-chip">' + r.chip + '</span></h5><div class="p32-why">' + r.why + '</div>' + (r.msg ? '<div class="p32-msg">' + p32Esc(r.msg) + '</div>' : '') }));
    });
    var now = res.rows.filter(function (r) { return r.state === 'done'; }).length, held = res.rows.filter(function (r) { return r.state === 'compare'; }).length, skip = res.rows.filter(function (r) { return r.state === 'bad'; }).length;
    note.say('<b>' + ev.name + '</b> is a <b>' + ev.cat + '</b> message for ' + ev.chans.map(function (c) { return P32_CHNAME[c]; }).join(', ') + ', at ' + (night ? '23:30' : '14:00') + ' in the user\'s time zone. Result: ' + now + ' sent now, ' + held + ' held, ' + skip + ' skipped. ' +
      (ev.cat === 'SECURITY' ? 'Security messages ignore opt-outs and quiet hours: a login code that arrives at 08:00 is useless.' : ev.cat === 'TRANSACTIONAL' ? 'Transactional messages obey channel opt-outs but not quiet hours: "your order is at the door" cannot wait until morning.' : 'Marketing obeys everything: opt-outs, quiet hours and the frequency cap.'));
  }
  body.appendChild(k.tools(k.seg([['otp', 'OTP'], ['ship', 'Order shipped'], ['offer', 'Weekly offer'], ['bad', 'Shipped, no eta']], evKey, function (v) { evKey = v; draw(); }, {
    name: 'Event',
    help: 'Picks what happened. Each event has a category (security, transactional or marketing) and its own channels. The category decides which of the user\'s settings the message must obey. "Shipped, no eta" leaves out a template variable, so validation rejects the whole request.'
  })));
  var bSms = k.button('SMS off', function () { prefs.sms = !prefs.sms; sync(); }, 'p32-toggle');
  var bMkt = k.button('Marketing SMS off', function () { prefs.mkt = !prefs.mkt; sync(); }, 'p32-toggle');
  var bPush = k.button('Push off', function () { prefs.push = !prefs.push; sync(); }, 'p32-toggle');
  var prefRow = k.tools(bSms, bMkt, bPush);
  k.explain('User opt-outs', 'Each button switches one of the user\'s settings on (red) or off. Switch SMS off and send an OTP: it still goes, because security messages ignore opt-outs. Switch push off and send an order update: the push card turns into a skip.', prefRow);
  function sync() { bSms.classList.toggle('on', prefs.sms); bMkt.classList.toggle('on', prefs.mkt); bPush.classList.toggle('on', prefs.push); draw(); }
  body.appendChild(prefRow);
  body.appendChild(k.tools(
    k.seg([['day', '14:00'], ['night', '23:30']], 'night', function (v) { night = v === 'night'; draw(); }, {
      name: 'Time of day',
      help: 'The user\'s local time. The user has quiet hours from 22:00 to 08:00. At 23:30 a marketing push or SMS is held until 08:00; email and in-app make no sound, so they go at once.'
    }),
    k.seg([['hi-IN', 'hi-IN'], ['en-GB', 'en-GB'], ['ta-IN', 'ta-IN']], locale, function (v) { locale = v; draw(); }, {
      name: 'User locale',
      help: 'The user\'s language and region. The store tries the exact locale, then the language, then English. There are Hindi templates for some messages only, and none in Tamil, so ta-IN always falls back to English.'
    })));
  body.appendChild(k.stage(svg));
  body.appendChild(cards);
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'sent now'], ['compare', 'held for quiet hours'], ['bad', 'skipped or rejected'], ['dim', 'not used']]));
  sync();
});

/* ================= flows ================= */
DSA.viz('p32-flows', function (body, k) {
  var FLOWS = {
    otp: { actors: [{ id: 'a', name: 'Auth service', short: 'Auth' }, { id: 'n', name: 'Notify' }, { id: 'p', name: 'Prefs' }, { id: 'w', name: 'SMS worker', short: 'Worker' }, { id: 'g', name: 'SMS gateway', short: 'Gateway' }],
      intro: 'An OTP: Asha taps "log in". The auth service asks for a 6-digit code to be sent by SMS. Asha switched SMS off last month.', msgs: [
        { from: 'a', to: 'n', text: 'submit(OTP, key)', note: 'The request: event OTP, user 1, data <code>{code: 482913}</code>, idempotency key <code>login-1</code>.' },
        { from: 'n', to: 'n', text: 'validate', kind: 'self', note: 'Known event type, a key is present, and the data has every variable the OTP templates use (<code>code</code>).' },
        { from: 'n', to: 'n', text: 'putIfAbsent(key)', kind: 'self', note: 'The key is new, so this request wins. A repeat of <code>login-1</code> would get back the same notification id and send nothing.' },
        { from: 'n', to: 'p', text: 'prefs(user 1)', note: 'Read Asha\'s settings and profile.' },
        { from: 'p', to: 'n', text: 'SMS off, hi-IN', kind: 'return', note: 'She switched SMS off. But OTP is a SECURITY message, which ignores opt-outs and quiet hours.' },
        { from: 'n', to: 'n', text: 'render(hi)', kind: 'self', note: 'No hi-IN template, so the store falls back to hi: "482913 aapka login code hai…".' },
        { from: 'n', to: 'w', text: 'enqueue(SMS, now)', kind: 'async', note: 'A Delivery (CREATED → QUEUED) goes into the SMS lane\'s delay queue, due now, expiring in 5 minutes.' },
        { from: 'n', to: 'a', text: '202, id n-41', kind: 'return', note: 'The caller is answered at once. Sending happens on another thread.' },
        { from: 'w', to: 'w', text: 'claim', kind: 'self', note: 'A worker takes it from the queue and claims it: QUEUED → SENDING. Only one thread can win a claim.' },
        { from: 'w', to: 'g', text: 'send(key d-42)', note: 'The provider call carries the delivery id as its own idempotency key.' },
        { from: 'g', to: 'w', text: 'accepted, id 991', kind: 'return', note: 'SENDING → SENT. The provider\'s message id is stored, to match the delivery report later.' },
        { from: 'g', to: 'n', text: 'receipt: delivered', kind: 'async', note: 'Seconds later the gateway calls a webhook: the handset got it. SENT → DELIVERED. A second copy of the same webhook is refused by the state table.' }
      ] },
    night: { actors: [{ id: 'c', name: 'Campaign', short: 'Campaign' }, { id: 'n', name: 'Notify' }, { id: 'p', name: 'Prefs' }, { id: 'e', name: 'Email lane', short: 'Email' }, { id: 'q', name: 'Push lane', short: 'Push' }],
      intro: 'A marketing offer at 23:30 in Asha\'s time zone. She turned off marketing SMS and has quiet hours from 22:00 to 08:00.', msgs: [
        { from: 'c', to: 'n', text: 'submit(OFFER, key)', note: 'WEEKLY_OFFER: category MARKETING, channels email, SMS and push.' },
        { from: 'n', to: 'p', text: 'prefs(user 1)', note: 'Marketing obeys every setting, so all of them matter.' },
        { from: 'p', to: 'n', text: 'no mkt SMS, quiet 22-08', kind: 'return', note: 'Marketing by SMS is off; quiet hours 22:00 to 08:00, Asia/Kolkata.' },
        { from: 'n', to: 'n', text: 'SMS: skip', kind: 'self', note: 'No delivery is created for SMS. The notification records "skipped: opted out of MARKETING on SMS".' },
        { from: 'n', to: 'n', text: 'cap: 1 of 2', kind: 'self', note: 'The frequency cap allows 2 marketing messages per channel per day; this is the first.' },
        { from: 'n', to: 'e', text: 'enqueue(now)', kind: 'async', note: 'Email makes no sound, so quiet hours do not hold it: due now.' },
        { from: 'n', to: 'q', text: 'enqueue(08:00)', kind: 'async', note: 'Push makes a sound: <code>notBefore</code> = 08:00 tomorrow, in her zone. The delay queue keeps it until then.' },
        { from: 'n', to: 'c', text: '202', kind: 'return', note: 'Accepted, with the plan per channel.' },
        { from: 'e', to: 'e', text: 'sent', kind: 'self', note: 'The email worker sends at once.' },
        { from: 'q', to: 'q', text: '08:00: sent', kind: 'self', note: 'At 08:00 the head of the push queue becomes due and a push worker sends it.' }
      ] },
    fail: { actors: [{ id: 'w', name: 'SMS worker', short: 'Worker' }, { id: 'c', name: 'SMS channel', short: 'Channel' }, { id: 'a', name: 'Primary' }, { id: 'b', name: 'Secondary' }, { id: 'q', name: 'Queue' }],
      intro: 'Failover, then a dead letter. The primary SMS provider is down; later the secondary goes down too.', msgs: [
        { from: 'w', to: 'c', text: 'send(d-50)', note: 'Attempt 1.' },
        { from: 'c', to: 'a', text: 'send', note: 'The primary is first in the list, and its breaker is closed.' },
        { from: 'a', to: 'c', text: '503', kind: 'return', note: 'A definite failure: the message was not taken. The breaker counts one failure.' },
        { from: 'c', to: 'b', text: 'send', note: 'So the channel fails over to the secondary within the same attempt.' },
        { from: 'b', to: 'c', text: 'accepted', kind: 'return', note: 'Sent. After 3 such failures in a row the primary\'s breaker opens, and for 30 s messages go straight to the secondary.' },
        { from: 'w', to: 'c', text: 'send(d-51)', note: 'Later, both providers are down.' },
        { from: 'c', to: 'w', text: 'temp: both 503', kind: 'return', note: 'Both failed (or both breakers are open). A temporary failure.' },
        { from: 'w', to: 'w', text: 'RETRYING, 0.6 s', kind: 'self', note: 'Attempt 1 of 4. Backoff with full jitter: a random wait between 0 and 1 s, then 0 to 2 s, then 0 to 4 s.' },
        { from: 'w', to: 'q', text: 'put(now + 0.6 s)', kind: 'async', note: 'Back in the queue, due later. Attempts 2 and 3 go the same way.' },
        { from: 'w', to: 'c', text: 'send(d-51) #4', note: 'Attempt 4.' },
        { from: 'c', to: 'w', text: 'temp: circuit open', kind: 'return', note: 'Both breakers are open now, so no provider is even called.' },
        { from: 'w', to: 'w', text: 'DEAD + dead letter', kind: 'self', note: 'No tries left: SENDING → DEAD, and a dead letter (delivery, attempts, last error) is stored for an operator to look at and replay.' }
      ] },
    timeout: { actors: [{ id: 'w', name: 'SMS worker', short: 'Worker' }, { id: 'c', name: 'SMS channel', short: 'Channel' }, { id: 'a', name: 'Primary' }, { id: 'b', name: 'Secondary' }, { id: 'h', name: 'Phone' }],
      intro: 'A timeout. The primary takes the SMS and delivers it, but its reply is lost. Did it send or not? The worker cannot know.', msgs: [
        { from: 'w', to: 'c', text: 'send(d-12)', note: 'Attempt 1, with the provider key <code>d-12</code>.' },
        { from: 'c', to: 'a', text: 'send(d-12)', note: 'To the primary.' },
        { from: 'a', to: 'h', text: 'SMS', kind: 'async', note: 'The primary did deliver it.' },
        { from: 'a', to: 'c', text: 'timeout', kind: 'return', note: 'But no reply came back in time. This is a TempFailure with <code>maybeSent = true</code>.' },
        { from: 'c', to: 'w', text: 'temp, maybe sent', kind: 'return', note: 'Because it may have been sent, the channel does not try the secondary now: that could put a second copy on the phone.' },
        { from: 'w', to: 'w', text: 'sticky = primary', kind: 'self', note: 'RETRYING. The delivery remembers the provider, so the retry goes to the same one with the same key.' },
        { from: 'w', to: 'c', text: 'send(d-12)', note: 'Attempt 2, a moment later.' },
        { from: 'c', to: 'a', text: 'send(d-12)', note: 'Same provider, same key.' },
        { from: 'a', to: 'a', text: 'seen d-12', kind: 'self', note: 'The provider already took <code>d-12</code>, so it returns the same message id and sends nothing new. (This needs a provider that honours such a key; see the page.)' },
        { from: 'a', to: 'c', text: 'accepted, id 991', kind: 'return', note: 'SENDING → SENT. The phone got one SMS.' }
      ] }
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['otp', 'OTP'], ['night', 'Offer at night'], ['fail', 'Failover, dead letter'], ['timeout', 'Timeout']], 'otp', function (v) { load(v); }, {
    name: 'Flow',
    help: 'Picks which flow the diagram plays. OTP is the whole pipeline end to end; offer at night shows preferences and quiet hours; failover shows a second provider and then retries ending in a dead letter; timeout shows why an unclear failure is retried on the same provider.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1700, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'notification flow', actors: F.actors, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('otp');
});

/* ================= failover: 60 s of SMS traffic, primary down for a while ================= */
function p32Heap() {
  var a = [];
  function less(i, j) { return a[i].t < a[j].t || (a[i].t === a[j].t && a[i].s < a[j].s); }
  return {
    size: function () { return a.length; },
    push: function (x) { a.push(x); var i = a.length - 1; while (i > 0) { var p = (i - 1) >> 1; if (!less(i, p)) break; var t = a[i]; a[i] = a[p]; a[p] = t; i = p; } },
    pop: function () {
      var top = a[0], last = a.pop();
      if (a.length) { a[0] = last; var i = 0; for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < a.length && less(l, m)) m = l; if (r < a.length && less(r, m)) m = r; if (m === i) break; var t = a[i]; a[i] = a[m]; a[m] = t; i = m; } }
      return top;
    }
  };
}
/* policy: 'retry' | 'failover' | 'breaker'; slow: a failed primary call takes 2 s (timeout) instead of 0 */
function p32Failover(policy, outage, slow, seed) {
  var RATE = 20, H = 60, DOWN0 = 10, DOWN1 = 10 + outage, COST = slow ? 2 : 0, MAXA = 5, R = (function (s) { return function () { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; })(seed);
  var q = p32Heap(), sn = 0, per = [], wasted = 0, late = 0, dead = 0, viaB = 0, viaA = 0, sumLat = 0, done = 0;
  var br = { f: 0, until: 0 }, strip = [];
  for (var s = 0; s < H + 30; s++) per.push({ a: 0, b: 0, x: 0 });
  function down(t) { return t >= DOWN0 && t < DOWN1; }
  function allow(t) { if (br.f < 3) return true; if (t < br.until) return false; br.until = t + 5; return true; }
  function fail(t) { br.f++; if (br.f >= 3) br.until = t + 5; }
  function ok(m, t, via) {
    var sec = Math.floor(t); if (per[sec]) per[sec][via]++;
    if (via === 'a') viaA++; else viaB++;
    var lat = t - m.arr; sumLat += lat; done++; if (lat > 1) late++;
  }
  for (var i = 0; i < RATE * H; i++) q.push({ t: i / RATE, s: sn++, k: 'try', m: { arr: i / RATE, a: 1 } });
  while (q.size()) {
    var e = q.pop(), t = e.t, m = e.m;
    if (e.k === 'try') {
      var useA = policy !== 'breaker' || allow(t);
      if (policy === 'breaker') strip.push({ t: t, st: br.f < 3 ? 'closed' : t < br.until && !useA ? 'open' : 'probe' });
      if (!useA) { ok(m, t, 'b'); continue; }
      if (!down(t)) { if (policy === 'breaker') br.f = 0; ok(m, t, 'a'); continue; }
      wasted++;
      var sec = Math.floor(t); if (per[sec]) per[sec].x++;
      q.push({ t: t + COST, s: sn++, k: 'failed', m: m });
    } else {
      if (policy === 'breaker') fail(t);
      if (policy !== 'retry') { ok(m, t, 'b'); continue; }
      if (m.a >= MAXA) { dead++; continue; }
      var ceil = Math.min(16, Math.pow(2, m.a - 1));
      q.push({ t: t + R() * ceil, s: sn++, k: 'try', m: { arr: m.arr, a: m.a + 1 } });
    }
  }
  return { per: per, wasted: wasted, late: late, dead: dead, viaA: viaA, viaB: viaB, avg: done ? sumLat / done : 0, strip: strip, down: [DOWN0, DOWN1] };
}

DSA.viz('p32-failover', function (body, k) {
  var policy = 'breaker', outage = 20, slow = true, seed = 11;
  var X0 = 14, X1 = 426, H = 60, SC = (X1 - X0) / H;
  var svg = k.s('svg', { viewBox: '0 0 440 250', role: 'img', 'aria-label': 'provider calls per second while the primary is down' });
  var vars = k.vars();
  var note = p32Note(k);
  function x(t) { return X0 + Math.min(H, t) * SC; }
  function draw() {
    var r = p32Failover(policy, outage, slow, seed), TOP = 26, BOT = 160;
    var maxN = 24;
    for (var s = 0; s < H; s++) maxN = Math.max(maxN, r.per[s].a + r.per[s].b + r.per[s].x);
    var sc = (BOT - TOP) / maxN;
    svg.textContent = '';
    svg.appendChild(k.s('rect', { class: 'p32-down', x: x(r.down[0]), y: TOP - 12, width: x(r.down[1]) - x(r.down[0]), height: BOT - TOP + 12 }));
    p32Text(k, svg, 'p32-lblb', x(r.down[0]) + 3, 8, 'primary down', 'start');
    p32Text(k, svg, 'p32-lbl', X1, 8, 'calls per second', 'end');
    for (var t = 0; t < H; t++) {
      var p = r.per[t], bx = x(t) + 0.5, w = SC - 1, y = BOT;
      [['a', 's-done'], ['b', 's-compare'], ['x', 's-bad']].forEach(function (kv) {
        var n = p[kv[0]]; if (!n) return;
        var h = n * sc; y -= h;
        svg.appendChild(k.s('rect', { class: 'p32-bar ' + kv[1], x: bx, y: y, width: w, height: h }));
      });
    }
    svg.appendChild(k.s('line', { class: 'p32-axis', x1: X0, x2: X1, y1: BOT, y2: BOT }));
    for (var g = 0; g <= H; g += 10) p32Text(k, svg, 'p32-tick', x(g), BOT + 12, g + ' s', g === 0 ? 'start' : g === H ? 'end' : 'middle');
    /* the breaker's state over time */
    var SY = 200;
    p32Text(k, svg, 'p32-lblb', X0, SY - 12, policy === 'breaker' ? 'primary\'s breaker: closed / open / probe' : 'no circuit breaker: every message tries the primary first', 'start');
    if (policy === 'breaker') {
      var cells = [];
      for (var c = 0; c < H * 2; c++) cells.push('closed');
      r.strip.forEach(function (ev) { var ci = Math.floor(ev.t * 2); if (ci < cells.length && (ev.st !== 'closed' || cells[ci] === 'closed')) cells[ci] = ev.st === 'probe' ? 'probe' : ev.st === 'open' && cells[ci] !== 'probe' ? 'open' : cells[ci]; });
      cells.forEach(function (st, ci) {
        svg.appendChild(k.s('rect', { class: 'p32-seg ' + (st === 'closed' ? 's-done' : st === 'open' ? 's-bad' : 's-compare'), x: x(ci / 2), y: SY, width: SC / 2, height: 18 }));
      });
    } else {
      svg.appendChild(k.s('rect', { class: 'p32-seg', x: X0, y: SY, width: X1 - X0, height: 18 }));
    }
    vars.set({ 'calls to the down primary': r.wasted, 'via secondary': r.viaB, 'sent late (> 1 s)': r.late, 'dead letters': r.dead, 'average wait': (Math.round(r.avg * 100) / 100) + ' s' });
    var why = {
      retry: 'No second provider. Every message in the outage fails, waits a random backoff and tries the primary again. 5 tries, with random waits under 1, 2, 4 and 8 s between them, span at most 15 s, so ' + (r.dead ? '<b>' + r.dead + '</b> messages run out of tries before the primary is back and become dead letters.' : 'all of them get through once it recovers, but late.'),
      failover: 'Each message tries the primary, fails, and goes to the secondary. Nothing is lost, but every message in the outage costs one wasted call' + (slow ? ' and waits <b>2 s</b> for the primary to time out first.' : '; when the primary refuses at once, that wasted call is cheap.'),
      breaker: 'After 3 failures in a row the breaker opens: for 5 s messages go straight to the secondary, then one probe tests the primary. Only ' + r.wasted + ' calls are wasted' + (slow ? ', and most messages no longer wait for a timeout.' : '.') + ' When the primary is back, the first probe succeeds and traffic returns to it.'
    };
    note.say('<b>' + { retry: 'Retry only', failover: 'Failover per message', breaker: 'Failover with a circuit breaker' }[policy] + '.</b> ' + why[policy]);
  }
  body.appendChild(k.tools(k.seg([['retry', 'Retry only'], ['failover', 'Failover'], ['breaker', 'Circuit breaker']], policy, function (v) { policy = v; draw(); }, {
    name: 'Policy',
    help: 'What the SMS channel does when the primary provider fails. Retry only waits and tries the same provider again; failover tries the secondary at once; the circuit breaker stops calling the primary after 3 failures in a row and sends one probe every 5 s.'
  })));
  body.appendChild(k.tools(
    k.slider({ label: 'Outage', min: 5, max: 40, step: 5, value: outage, fmt: function (v) { return v + ' s'; }, on: function (v) { outage = v; draw(); },
      help: 'How long the primary is down, starting at 10 s. With retry only, a long outage outlasts the 5 tries and messages become dead letters; with a second provider, nothing is lost.' }),
    k.seg([['fast', 'Refuses fast'], ['slow', 'Times out (2 s)']], 'slow', function (v) { slow = v === 'slow'; draw(); }, {
      name: 'How the primary fails',
      help: 'A provider that refuses a connection fails at once; one that hangs makes every call wait for a timeout. With timeouts, failover per message makes each message 2 s late, and the breaker\'s value shows: it stops paying that wait.'
    }),
    k.button('Random', function () { seed = (seed * 7 + 3) % 9973; draw(); })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'sent by the primary'], ['compare', 'sent by the secondary (or breaker probing)'], ['bad', 'failed call to the primary (or breaker open)']]));
  draw();
});

/* ================= delivery states ================= */
DSA.viz('p32-states', function (body, k) {
  var attempts = 0, MAXT = 4;
  var sm = k.stateMachine({
    label: 'the life of a delivery',
    states: [
      { id: 'created', name: 'Created', x: 70, y: 40, initial: true },
      { id: 'queued', name: 'Queued', x: 250, y: 40 },
      { id: 'retrying', name: 'Retrying', x: 70, y: 130 },
      { id: 'sending', name: 'Sending', x: 250, y: 200 },
      { id: 'dead', name: 'Dead', x: 70, y: 380, final: true },
      { id: 'sent', name: 'Sent', x: 250, y: 380 },
      { id: 'failed', name: 'Failed', x: 392, y: 290, final: true },
      { id: 'delivered', name: 'Delivered', x: 250, y: 530, final: true }
    ],
    transitions: [
      { from: 'created', to: 'queued', event: 'enqueue', note: 'It passed preferences and rendering, and went into its channel\'s queue with a notBefore time.' },
      { from: 'queued', to: 'sending', event: 'claim', action: function () { attempts++; }, note: 'A worker took it and claimed it. A second worker holding the same delivery would be refused here.' },
      { from: 'retrying', to: 'sending', event: 'claim', action: function () { attempts++; }, note: 'The backoff wait is over; a worker claims it again.' },
      { from: 'sending', to: 'sent', event: 'accept', note: 'A provider took it and gave a message id.' },
      { from: 'sending', to: 'retrying', event: 'tempFail', guard: function () { return attempts < MAXT; }, guardText: 'tries left', note: 'A temporary failure (503, timeout, every breaker open). The retry policy gives a random wait.' },
      { from: 'sending', to: 'dead', event: 'tempFail', guard: function () { return attempts >= MAXT; }, guardText: 'last try', note: 'The fourth try failed too. A dead letter is stored for an operator.' },
      { from: 'sending', to: 'failed', event: 'permFail', note: 'A permanent failure: invalid number, unknown push token, or expired before it could be sent. Retrying cannot help.' },
      { from: 'sent', to: 'delivered', event: 'receipt', note: 'The provider\'s webhook says the device got it.' },
      { from: 'sent', to: 'failed', event: 'bounce', note: 'The provider took it, but the mailbox or number bounced it later.' }
    ]
  });
  var vars = k.vars();
  function sync() { vars.set({ attempts: attempts + ' of ' + MAXT }); }
  var btns = k.stateButtons(sm, ['enqueue', 'claim', 'accept', 'tempFail', 'permFail', 'receipt', 'bounce'], {
    name: 'Events',
    help: 'Each button sends one event to the delivery. Arrows leaving the current state are bold; any other event is refused and the state flashes red. Try claim twice, a receipt while Sending, or anything after Delivered, Failed or Dead. Reset starts a new delivery.',
    say: function (res) {
      if (!res.ok && res.event === 'claim' && res.from === 'sending') return '<b>Refused.</b> It is already Sending: this is how the second of two workers holding the same delivery loses, so the message is not sent twice.';
      if (!res.ok && res.event === 'receipt' && res.from === 'failed') return '<b>Refused.</b> Failed is final. A late or repeated webhook cannot bring a failed message back.';
      if (!res.ok && (res.from === 'delivered' || res.from === 'dead' || res.from === 'failed')) return '<b>Refused.</b> ' + sm.name(res.from) + ' is final: every event is refused. A repeated receipt webhook lands here and changes nothing. Press Reset.';
      return null;
    }
  });
  sm.on(function (res) { if (res.reset) attempts = 0; sync(); });
  body.appendChild(btns.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(btns.note);
  sync();
});

/* ================= duplicate-send races ================= */
DSA.viz('p32-race', function (body, k) {
  var REQ = [{ id: 'a', name: 'Request A', short: 'Req A' }, { id: 'b', name: 'Request B', short: 'Req B' }, { id: 'k', name: 'Key store', short: 'Keys' }, { id: 'n', name: 'Notify' }, { id: 'g', name: 'SMS gateway', short: 'Gateway' }];
  var PROV = [{ id: 'w', name: 'SMS worker', short: 'Worker' }, { id: 'c', name: 'SMS channel', short: 'Channel' }, { id: 'p', name: 'Primary' }, { id: 's', name: 'Secondary' }, { id: 'h', name: 'Phone' }];
  var RUNS = {
    check: { actors: REQ, intro: 'The app\'s first request timed out on the phone, so it sent the same request again. Both copies (A and B, same key <code>login-7</code>) reach two threads at the same moment. Dedup by "check, then insert".', msgs: [
      { from: 'a', to: 'k', text: 'get(login-7)', note: 'Thread A checks whether the key was seen.' },
      { from: 'k', to: 'a', text: 'null', kind: 'return', note: 'Not seen.' },
      { from: 'b', to: 'k', text: 'get(login-7)', note: 'Thread B checks too, before A has written anything.' },
      { from: 'k', to: 'b', text: 'null', kind: 'return', note: 'Not seen either. Both threads now believe they are first.' },
      { from: 'a', to: 'k', text: 'put(key, n-41)', note: 'A records its notification.', c: 1 },
      { from: 'b', to: 'k', text: 'put(key, n-42)', note: 'B overwrites it with its own. Two notifications exist for one key.', c: 2 },
      { from: 'a', to: 'n', text: 'enqueue(n-41)', kind: 'async', note: 'A queues its SMS.' },
      { from: 'b', to: 'n', text: 'enqueue(n-42)', kind: 'async', note: 'B queues another.' },
      { from: 'n', to: 'g', text: 'send(d-41)', note: 'One SMS.', s: 1 },
      { from: 'n', to: 'g', text: 'send(d-42)', note: 'And a second, with a different key, so the gateway cannot tell they are the same. The user gets two codes and does not know which one to type.', s: 2 }
    ] },
    atomic: { actors: REQ, intro: 'The same two copies, with an atomic <code>putIfAbsent</code>: check and insert in one step that no other thread can split.', msgs: [
      { from: 'a', to: 'k', text: 'putIfAbsent(n-41)', note: 'A tries to insert its id for the key.', c: 1 },
      { from: 'k', to: 'a', text: 'null: you won', kind: 'return', note: 'There was nothing: A\'s id is stored, in the same step.' },
      { from: 'b', to: 'k', text: 'putIfAbsent(n-42)', note: 'B tries the same, a moment later or at the same instant.' },
      { from: 'k', to: 'b', text: 'n-41: taken', kind: 'return', note: 'The map returns the id already there. B did not insert anything.' },
      { from: 'b', to: 'b', text: 'reply: dup of n-41', kind: 'self', note: 'B answers its caller with the first notification\'s id. The app cannot tell the difference, which is the point.' },
      { from: 'a', to: 'n', text: 'enqueue(n-41)', kind: 'async', note: 'Only A queues anything.' },
      { from: 'n', to: 'g', text: 'send(d-41)', note: 'One notification, one SMS. In a database the same job is done by a unique index on the key.', s: 1 }
    ] },
    naive: { actors: PROV, intro: 'A retry race. The primary takes the SMS but its reply times out. Naive rule: "any failure, try the next provider".', msgs: [
      { from: 'w', to: 'c', text: 'send(d-12)', note: 'Attempt 1.' },
      { from: 'c', to: 'p', text: 'send(d-12)', note: 'To the primary.' },
      { from: 'p', to: 'h', text: 'SMS', kind: 'async', note: 'It reaches the phone.', s: 1 },
      { from: 'p', to: 'c', text: 'timeout', kind: 'return', note: 'The reply is lost. The channel treats it like any failure.' },
      { from: 'c', to: 's', text: 'send(d-12)', note: 'Failover to the secondary. The key <code>d-12</code> means nothing to a different company.' },
      { from: 's', to: 'h', text: 'SMS', kind: 'async', note: 'A second copy reaches the phone.', s: 2 },
      { from: 's', to: 'c', text: 'accepted', kind: 'return', note: 'Accepted.' },
      { from: 'c', to: 'w', text: 'accepted', kind: 'return', note: 'The worker marks it Sent, and never learns that the user got two.' }
    ] },
    sticky: { actors: PROV, intro: 'The same timeout, with the fix: a timeout is "maybe sent", so it is retried later on the <b>same</b> provider with the <b>same</b> key.', msgs: [
      { from: 'w', to: 'c', text: 'send(d-12)', note: 'Attempt 1.' },
      { from: 'c', to: 'p', text: 'send(d-12)', note: 'To the primary.' },
      { from: 'p', to: 'h', text: 'SMS', kind: 'async', note: 'It reaches the phone.', s: 1 },
      { from: 'p', to: 'c', text: 'timeout', kind: 'return', note: 'The reply is lost: TempFailure, <code>maybeSent = true</code>.' },
      { from: 'c', to: 'w', text: 'temp, maybe sent', kind: 'return', note: 'The channel does not fail over after a "maybe".' },
      { from: 'w', to: 'w', text: 'RETRYING, sticky', kind: 'self', note: 'The delivery remembers the primary. Backoff with jitter: retry in 0.8 s.' },
      { from: 'w', to: 'c', text: 'send(d-12)', note: 'Attempt 2, preferring the primary.' },
      { from: 'c', to: 'p', text: 'send(d-12)', note: 'Same provider, same key.' },
      { from: 'p', to: 'p', text: 'seen d-12', kind: 'self', note: 'The primary already has <code>d-12</code>: it returns the first message id and sends nothing new.' },
      { from: 'p', to: 'c', text: 'accepted, 991', kind: 'return', note: 'Sent. One SMS on the phone.' }
    ] }
  };
  var holder = k.h('div'), seq, vars = k.vars(), msgs, reqRun = true;
  body.appendChild(k.tools(k.seg([['check', 'Check, then insert'], ['atomic', 'putIfAbsent'], ['naive', 'Timeout: failover'], ['sticky', 'Timeout: same key']], 'check', function (v) { load(v); }, {
    name: 'Race',
    help: 'Two duplicate-send races, each without and with its fix. The first pair is a repeated request whose key is checked and inserted in two steps; the second pair is a provider that took a message but timed out. Watch the counters under the diagram.'
  })));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], interval: 1700, draw: function (f) {
    seq.show(f.i);
    var c = 0, s = 0;
    for (var j = 0; j <= f.i; j++) { if (msgs[j].c) c = msgs[j].c; if (msgs[j].s) s = msgs[j].s; }
    vars.set(reqRun ? { 'notifications for the key': c, 'SMS sent': s } : { 'SMS on the phone': s });
  } });
  function load(key) {
    msgs = RUNS[key].msgs;
    reqRun = RUNS[key].actors === REQ;
    seq = k.sequence({ label: 'duplicate send race', actors: RUNS[key].actors, messages: msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: RUNS[key].intro }].concat(msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('check');
});

/* ================= extensions ================= */
DSA.viz('p32-ext', function (body, k) {
  var POS = {
    Service: [100, 40], Campaign: [330, 40],
    Templates: [100, 130], Scheduler: [330, 130],
    Prefs: [100, 220], Digest: [330, 220],
    Channel: [215, 310],
    PC: [90, 400], WhatsApp: [340, 400],
    Provider: [90, 490], Webhook: [340, 490], Lanes: [340, 490]
  };
  var classes = [
    p32Cls(POS, 'Service', 'NotificationService', null, ['- lanes']),
    p32Cls(POS, 'Templates', 'TemplateStore', null, null, ['+ find(...)']),
    p32Cls(POS, 'Prefs', 'Preferences', null, ['- per channel']),
    p32Cls(POS, 'Channel', 'Channel', 'interface', null, ['+ send(m)']),
    p32Cls(POS, 'PC', 'ProviderChannel', null, ['- providers']),
    p32Cls(POS, 'Provider', 'Provider', 'interface', null, ['+ send(m)']),
    p32Cls(POS, 'Campaign', 'Campaign', null, ['- audience, sendAt']),
    p32Cls(POS, 'Scheduler', 'Scheduler', 'interface', null, ['+ schedule(at, task)']),
    p32Cls(POS, 'Digest', 'DigestBuffer', null, ['- per user, per day']),
    p32Cls(POS, 'WhatsApp', 'WhatsAppChannel', null, null, ['+ send(m)']),
    p32Cls(POS, 'Webhook', 'WebhookChannel', null, ['- url, secret']),
    p32Cls(POS, 'Lanes', 'PriorityLanes', null, ['- urgent, bulk'])
  ];
  var rels = [
    { from: 'PC', to: 'Channel', type: 'implements' },
    { from: 'WhatsApp', to: 'Channel', type: 'implements' },
    { from: 'Webhook', to: 'Channel', type: 'implements' },
    { from: 'PC', to: 'Provider', type: 'composition', toMult: '1..*' },
    { from: 'Campaign', to: 'Service', type: 'dependency' },
    { from: 'Campaign', to: 'Scheduler', type: 'dependency' }
  ];
  var cd = k.classDiagram({ label: 'notification classes with extensions', classes: classes, relations: rels, maxBox: 230 });
  var CORE = ['Service', 'Templates', 'Prefs', 'Channel', 'PC', 'Provider'], EXT = ['Campaign', 'Scheduler', 'Digest', 'WhatsApp', 'Webhook', 'Lanes'];
  var CASES = {
    now: { changed: [], added: [], say: 'The core: the service, templates, preferences, the Channel strategy and the provider channels. Pick an extension: purple boxes must change, green boxes are new, faded boxes stay as they are. Lines from the service to the new classes are left out to keep the picture readable.' },
    whatsapp: { changed: [], added: ['WhatsApp'], say: '<b>A WhatsApp channel.</b> New: <b>WhatsAppChannel</b> (or a ProviderChannel with a WhatsApp provider), one <code>register</code> line, and template and preference <em>rows</em> for the new channel id. No class changes: this is what the Channel strategy bought. One real catch: business messaging platforms commonly require message templates to be approved in advance, so template text becomes something you submit, not something you edit freely.' },
    webhook: { changed: ['Prefs'], added: ['Webhook'], say: '<b>A webhook channel</b> for business customers: POST the event to their URL. New: <b>WebhookChannel</b>, which signs each body with a shared secret (an HMAC) so the receiver can check it came from you. Changed: <b>Preferences</b> must hold the customer\'s URL and secret. Retries, backoff and dead letters work unchanged; the receiver must dedupe on the delivery id.' },
    digest: { changed: ['Service'], added: ['Digest'], say: '<b>Daily digests.</b> "Five people liked your post" once a day instead of five pushes. New: <b>DigestBuffer</b>, which collects low-priority notifications per user and flushes one summary at a chosen hour. Changed: <b>NotificationService</b>, whose planning step puts digest-eligible messages in the buffer instead of the queue.' },
    campaign: { changed: ['Service'], added: ['Campaign', 'Scheduler'], say: '<b>Scheduled campaigns.</b> "Send this offer to 2 million users at 19:00 their time." New: <b>Campaign</b> (audience, template, send time) and a <b>Scheduler</b> (the task scheduler of page 31) that fires it. Changed: <b>NotificationService</b> needs a batch submit, so a campaign is fed in pages with a key per user, and a per-channel throughput limit, so the blast does not exceed what the providers accept.' },
    lanes: { changed: ['Service'], added: ['Lanes'], say: '<b>Priority lanes.</b> A marketing blast fills the SMS queue and an OTP waits behind it. New: <b>PriorityLanes</b>, an urgent lane and a bulk lane per channel, with their own workers, so bulk work can never take every worker (a bulkhead). Changed: <b>NotificationService</b> picks the lane from the category.' }
  };
  var note = p32Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['whatsapp', 'WhatsApp'], ['webhook', 'Webhook'], ['digest', 'Digest'], ['campaign', 'Campaign'], ['lanes', 'Priority lanes']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
