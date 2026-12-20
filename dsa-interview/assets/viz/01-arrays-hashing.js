/* Widgets for pages/01-arrays-hashing.html
   p01-array    an array in memory: read by address arithmetic, insert/remove by shifting
   p01-table    a chained hash table the reader fills: key -> hashCode -> mix -> bucket,
                load-factor meter, doubling resize as a re-deal, good / weak / broken hash
   p01-count    one int[26] as a balance: +1 for s, -1 for t (Valid Anagram)
   p01-twosum   complement lookup: the array beside the map it fills
   p01-groups   group by canonical key: letters sort into a key, words drop into groups
   p01-cyclic   cyclic sort: every value swapped to its home index, then one scan     */

(function () {
  if (document.getElementById('p01-style')) return;
  var st = document.createElement('style');
  st.id = 'p01-style';
  st.textContent =
    '.p01-chip{display:inline-flex;align-items:center;font:650 .82rem var(--mono);border-radius:8px;padding:3px 9px;min-height:26px;' +
      'background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));border:1.5px solid var(--l,var(--v-idle-line));' +
      'transition:background .25s,color .25s,border-color .25s,opacity .25s;white-space:nowrap}' +
    '.p01-chip.s-dim{opacity:.35}' +
    '.p01-tbl{display:grid;gap:6px;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);grid-template-rows:repeat(var(--r1),auto)}' +
    '@media (min-width:700px){.p01-tbl{grid-template-rows:repeat(var(--r2),auto)}}' +
    '.p01-b{display:flex;align-items:flex-start;gap:8px;min-height:38px;padding:5px 8px 5px 5px;border-radius:10px;background:var(--bg-card);border:1.5px solid var(--border);transition:border-color .25s,box-shadow .25s}' +
    '.p01-b.hot{border-color:var(--v-active);box-shadow:0 0 0 3px color-mix(in srgb,var(--v-active) 20%,transparent)}' +
    '.p01-bi{flex:none;min-width:26px;height:26px;border-radius:7px;display:grid;place-items:center;font:700 .76rem var(--mono);background:var(--bg-inset);color:var(--text-soft)}' +
    '.p01-b.hot .p01-bi{background:var(--v-active);color:var(--v-active-ink)}' +
    '.p01-chain{display:flex;flex-wrap:wrap;gap:4px 0;align-items:center;min-width:0}' +
    '.p01-chain .p01-chip + .p01-chip{margin-left:16px;position:relative}' +
    '.p01-chain .p01-chip + .p01-chip::before{content:"→";position:absolute;left:-15px;color:var(--text-soft);font-weight:500}' +
    '.p01-null{font:500 .76rem var(--mono);color:var(--text-soft);opacity:.6;line-height:26px}' +
    '.p01-route{display:flex;flex-wrap:wrap;align-items:stretch;gap:6px 4px;margin:0 0 12px}' +
    '.p01-route .st{background:var(--bg-inset);border-radius:10px;padding:6px 10px;min-width:0}' +
    '.p01-route .st span{display:block;font:700 .64rem var(--sans);text-transform:uppercase;letter-spacing:.07em;color:var(--text-soft)}' +
    '.p01-route .st b{display:block;font:700 .9rem var(--mono);color:var(--text);overflow-wrap:anywhere}' +
    '.p01-route .st.end{background:var(--accent-soft)}' +
    '.p01-route .st.end b{color:var(--accent-ink)}' +
    '.p01-route .ar{align-self:center;color:var(--text-soft);font-weight:700}' +
    '.p01-load{margin:12px 0 0}' +
    '.p01-load .row{display:flex;justify-content:space-between;gap:10px;font:600 .8rem var(--mono);color:var(--text-soft);margin-bottom:4px}' +
    '.p01-load .row b{color:var(--text)}' +
    '.p01-load .track{position:relative;height:12px;border-radius:99px;background:var(--v-idle)}' +
    '.p01-load .track i{display:block;height:100%;border-radius:99px;background:var(--v-done);transition:width .35s ease,background .25s}' +
    '.p01-load .track u{position:absolute;left:75%;top:-4px;bottom:-4px;width:2px;background:var(--text);border-radius:2px}' +
    '.p01-load .cap{position:relative;height:16px;font:600 .68rem var(--mono);color:var(--text-soft)}' +
    '.p01-load .cap span{position:absolute;left:75%;transform:translateX(-50%);white-space:nowrap;top:3px}' +
    '.p01-map{margin-top:14px;border:1.5px dashed var(--border-strong);border-radius:12px;padding:8px 10px 10px;background:var(--bg-card)}' +
    '.p01-map .hd{font:700 .7rem var(--mono);color:var(--text-soft);margin-bottom:6px}' +
    '.p01-map .ents{display:flex;flex-wrap:wrap;gap:6px;min-height:28px;align-items:center}' +
    '.p01-probe{margin-top:8px;font:600 .82rem var(--mono);color:var(--text-soft);min-height:1.4em}' +
    '.p01-probe b{color:var(--text)}' +
    '.p01-words{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-bottom:10px}' +
    '.p01-key{display:flex;justify-content:center;align-items:center;gap:8px;font:600 .84rem var(--mono);color:var(--text-soft);min-height:32px;margin:2px 0 10px}' +
    '.p01-groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;min-height:74px}' +
    '.p01-grp{border:1.5px solid var(--border-strong);border-radius:12px;background:var(--bg-card);overflow:hidden;transition:border-color .25s,box-shadow .25s}' +
    '.p01-grp.hot{border-color:var(--v-active);box-shadow:0 0 0 3px color-mix(in srgb,var(--v-active) 20%,transparent)}' +
    '.p01-grp .gk{font:700 .74rem var(--mono);background:var(--bg-inset);color:var(--text-soft);padding:4px 9px;overflow-wrap:anywhere}' +
    '.p01-grp .gk b{color:var(--text)}' +
    '.p01-grp .gw{display:flex;flex-wrap:wrap;gap:5px;padding:7px 8px}' +
    '.p01-empty{font:500 .8rem var(--sans);color:var(--text-soft);align-self:center;text-align:center;grid-column:1/-1}' +
    '.p01-bar{transition:y .3s ease,height .3s ease,fill .25s}' +
    '.p01-verdict{display:inline-flex;align-items:center;gap:8px;font:650 .86rem var(--sans);color:var(--text);background:var(--bg-card);border:1px solid var(--border);border-radius:99px;padding:4px 12px;margin:10px 0 0;max-width:100%}' +
    '.p01-verdict i{flex:none;width:10px;height:10px;border-radius:50%;background:var(--v-done)}' +
    '.p01-verdict.no{border-color:var(--v-bad)}' +
    '.p01-verdict.no i{background:var(--v-bad)}' +
    '@media (prefers-reduced-motion: reduce){.p01-chip,.p01-b,.p01-bar,.p01-load .track i,.p01-grp{transition:none}}';
  document.head.appendChild(st);
})();

/* ---------- 1. An array in memory: address arithmetic, and the cost of the middle ---------- */
DSA.viz('p01-array', function (body, k) {
  var CAP = 8, BASE = 1000, SIZE = 4, nextId = 0, nextVal = 0;
  var fresh = [41, 63, 27, 85, 19, 54, 76, 32, 98, 10];
  function mk(v) { return { id: 'a' + (nextId++), v: v }; }
  var arr, at, mark, moved;
  var tape = k.tape({ n: CAP, name: 'int[] a (room for ' + CAP + ' values, ' + SIZE + ' bytes each, first byte at address ' + BASE + ')' });
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  function say(t) { note.firstChild.innerHTML = t; }
  function paint() {
    var ptr = {};
    if (at != null && at < CAP) ptr['address ' + (BASE + at * SIZE)] = at;
    var items = arr.slice(), cls = arr.map(function (_, p) { return mark[p] || null; });
    for (var e = arr.length; e < CAP; e++) { items.push({ id: 'free' + e, v: null, label: '' }); cls.push('dim'); }
    tape.set({ items: items, cls: cls, ptrs: ptr });
    vars.set({ 'values stored': arr.length + ' of ' + CAP, 'values moved by the last action': moved });
  }
  function reset() {
    nextVal = 0;
    arr = [12, 7, 30, 5, 18].map(mk); at = null; mark = {}; moved = 0;
    paint();
    say('Five values sit side by side in one block of memory. Pick an index, then read, insert or remove there and count how many values have to move.');
  }
  var idx = 2;
  function read() {
    mark = {}; moved = 0; at = idx;
    if (idx >= arr.length) {
      at = null; paint();
      say('Index ' + idx + ' holds no value yet: only indexes 0 to ' + (arr.length - 1) + ' are in use. In Java, reading past the end of an array throws <b>ArrayIndexOutOfBoundsException</b>.');
      return;
    }
    mark[idx] = 'active'; paint();
    say('<b>a[' + idx + ']</b> lives at address ' + BASE + ' + ' + idx + ' × ' + SIZE + ' = <b>' + (BASE + idx * SIZE) + '</b>. One multiply and one add find it, so no other value is touched. That is why reading by index is O(1) at any length.');
  }
  function insert() {
    mark = {}; moved = 0;
    if (arr.length >= CAP) { at = null; paint(); say('The block is full: all ' + CAP + ' slots hold a value. A fixed array cannot grow. <b>ArrayList</b> handles this by allocating a bigger array and copying every value across.'); return; }
    if (idx > arr.length) { at = null; paint(); say('You can insert at any index from 0 to ' + arr.length + ' (the first free slot). Index ' + idx + ' would leave a gap, and an array has no gaps.'); return; }
    var v = fresh[nextVal++ % fresh.length];
    moved = arr.length - idx;
    arr.splice(idx, 0, mk(v));
    for (var p = idx + 1; p < arr.length; p++) mark[p] = 'compare';
    mark[idx] = 'active'; at = idx; paint();
    say(moved === 0
      ? 'Inserted <b>' + v + '</b> at index ' + idx + ', the first free slot. Nothing was in the way, so nothing moved. Adding at the end is O(1).'
      : 'To free index ' + idx + ' for <b>' + v + '</b>, the ' + moved + ' value' + (moved === 1 ? '' : 's') + ' from there to the end each moved one slot right (amber). Inserting at index 0 moves all of them, so a middle insert is O(n).');
  }
  function remove() {
    mark = {}; moved = 0;
    if (idx >= arr.length) { at = null; paint(); say('There is nothing at index ' + idx + ' to remove. Only indexes 0 to ' + (arr.length - 1) + ' hold a value.'); return; }
    var v = arr[idx].v;
    arr.splice(idx, 1);
    moved = arr.length - idx;
    for (var p = idx; p < arr.length; p++) mark[p] = 'compare';
    at = null; paint();
    say(moved === 0
      ? 'Removed <b>' + v + '</b> from the end. Nothing sat after it, so nothing moved: O(1).'
      : 'Removed <b>' + v + '</b>. An array may not have a hole, so the ' + moved + ' value' + (moved === 1 ? '' : 's') + ' after it each moved one slot left (amber). Removing from the front moves everything: O(n).');
  }
  var acts = k.h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } },
    k.button('Read a[index]', read, 'primary'),
    k.button('Insert here', insert),
    k.button('Remove here', remove));
  k.explain('Read / Insert / Remove', 'Each acts at the chosen index. <b>Read</b> touches only that slot, because its address is worked out with one multiply and one add: O(1). <b>Insert</b> and <b>Remove</b> must shift every value after the index (amber), because an array has no gaps: O(n) at the front, O(1) at the end.', acts);
  body.appendChild(k.tools(
    k.slider({ label: 'index', name: 'Index', min: 0, max: CAP - 1, value: idx, width: 130, on: function (v) { idx = v; },
      help: 'The slot the buttons act on. Move it towards 0 and an insert or remove moves more values, because everything after the index has to shift. Reading costs the same at any index.' }),
    acts,
    k.button('Reset', reset)));
  body.appendChild(k.stage(tape.el));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'the slot you asked for'], ['compare', 'values that had to move']]));
  body.appendChild(note);
  reset();
});

/* ---------- 2. A chained hash table you fill yourself ---------- */
DSA.viz('p01-table', function (body, k) {
  var MAXB = 16, MAXK = 12, LOAD = 0.75;
  var mode = 'good', nb = 4, keys = [], chips = {}, timers = [];

  function jhash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0; return h; }
  function raw(s) { return mode === 'good' ? jhash(s) : mode === 'len' ? s.length : 42; }
  function spread(h) { return (h ^ (h >>> 16)) | 0; }
  function bucketOf(s, n) { return spread(raw(s)) & ((n || nb) - 1); }
  function chain(b) { return keys.filter(function (x) { return bucketOf(x) === b; }); }
  function fnName() { return mode === 'good' ? 'hashCode()' : mode === 'len' ? 'key.length()' : 'always 42'; }

  var route = k.h('div', { class: 'p01-route' });
  var tbl = k.h('div', { class: 'p01-tbl' });
  var loadTxt = k.h('b'), loadBar = k.h('i');
  var load = k.h('div', { class: 'p01-load' },
    k.h('div', { class: 'row' }, k.h('span', { text: 'load factor = keys ÷ buckets' }), loadTxt),
    k.h('div', { class: 'track' }, loadBar, k.h('u')),
    k.h('div', { class: 'cap' }, k.h('span', { text: '0.75: grow above this' })));
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  function say(t) { note.firstChild.innerHTML = t; }
  function q(s) { return '"' + k.esc(s) + '"'; }
  function stopTimers() { timers.forEach(clearTimeout); timers = []; }

  function showRoute(key) {
    route.textContent = '';
    if (key == null) return;
    var r = raw(key), sp = spread(r), b = sp & (nb - 1);
    function st(label, val, end) { return k.h('div', { class: 'st' + (end ? ' end' : '') }, k.h('span', { text: label }), k.h('b', { text: val })); }
    function ar() { return k.h('span', { class: 'ar', text: '→' }); }
    [st('key', '"' + key + '"'), ar(), st(fnName(), String(r)), ar(), st('mix high bits in', String(sp)), ar(),
      st('remainder ÷ ' + nb, 'bucket ' + b, true)].forEach(function (e) { route.appendChild(e); });
  }

  /* draw the table; chips are kept per key so a re-deal can glide them (FLIP) */
  function render(o) {
    o = o || {};
    var before = {};
    if (o.glide && !k.reduced) Object.keys(chips).forEach(function (key) { if (chips[key].isConnected) before[key] = chips[key].getBoundingClientRect(); });
    tbl.textContent = '';
    tbl.style.setProperty('--r1', nb);
    tbl.style.setProperty('--r2', nb >= 8 ? nb / 2 : nb);
    Object.keys(chips).forEach(function (key) { if (keys.indexOf(key) < 0) delete chips[key]; });
    for (var b = 0; b < nb; b++) {
      var ch = chain(b), box = k.h('div', { class: 'p01-chain' });
      ch.forEach(function (key) {
        if (!chips[key]) chips[key] = k.h('span', { class: 'p01-chip', text: key });
        chips[key].setAttribute('class', 'p01-chip' + (o.cls && o.cls[key] ? ' s-' + o.cls[key] : ''));
        box.appendChild(chips[key]);
      });
      if (!ch.length) box.appendChild(k.h('span', { class: 'p01-null', text: 'empty' }));
      tbl.appendChild(k.h('div', { class: 'p01-b' + (o.hot === b ? ' hot' : '') }, k.h('span', { class: 'p01-bi', text: b }), box));
    }
    if (o.glide && !k.reduced) Object.keys(chips).forEach(function (key) {
      var el = chips[key];
      if (!el.animate) return;
      var now = el.getBoundingClientRect(), was = before[key];
      if (was) {
        var dx = was.left - now.left, dy = was.top - now.top;
        if (dx || dy) el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 550, easing: 'cubic-bezier(.3,1.1,.4,1)' });
      } else el.animate([{ transform: 'translateY(-14px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 350, easing: 'ease-out' });
    });
    var lf = keys.length / nb, longest = 0;
    for (b = 0; b < nb; b++) longest = Math.max(longest, chain(b).length);
    loadTxt.textContent = keys.length + ' ÷ ' + nb + ' = ' + lf.toFixed(2);
    loadBar.style.width = Math.min(100, lf * 100) + '%';
    loadBar.style.background = lf > LOAD ? 'var(--v-bad)' : lf === LOAD ? 'var(--v-compare)' : 'var(--v-done)';
    var v = { keys: keys.length, buckets: nb, 'longest chain': longest };
    if (o.cmp != null) v['keys compared by the last lookup'] = o.cmp;
    vars.set(v);
  }

  function readKey() {
    var s = field.input.value.trim();
    var ok = s.length >= 1 && s.length <= 8;
    field.bad(!ok);
    if (!ok) { say('Type a key of 1 to 8 characters. Any letters, digits or symbols work.'); return null; }
    return s;
  }
  /* returns { b, ch, pos } and how a real lookup walks the chain */
  function locate(key) { var b = bucketOf(key), ch = chain(b); return { b: b, ch: ch, pos: ch.indexOf(key) }; }
  function walk(key, done) {
    var L = locate(key), stop = L.pos < 0 ? L.ch.length : L.pos + 1, cls = {};
    keys.forEach(function (x) { if (bucketOf(x) !== L.b) cls[x] = 'dim'; });
    function frame(n) {
      L.ch.forEach(function (x, i) { cls[x] = i < n ? (i === L.pos ? 'done' : 'compare') : null; });
      render({ hot: L.b, cls: cls, cmp: n });
    }
    if (k.reduced || stop === 0) { frame(stop); done(L, stop); return; }
    frame(0);
    for (var n = 1; n <= stop; n++) (function (m) {
      timers.push(setTimeout(function () { frame(m); if (m === stop) done(L, stop); }, 320 * m));
    })(n);
  }
  function cmpText(L, n) {
    if (!L.ch.length) return 'Bucket ' + L.b + ' is empty, so no key had to be compared at all.';
    return 'Only bucket ' + L.b + ' was searched. <code>equals()</code> ran on ' + n + ' key' + (n === 1 ? '' : 's') + ' there; the other ' + (keys.length - n) + ' in the table were never touched.';
  }

  function add(key, quiet) {
    if (keys.indexOf(key) >= 0) return 'dup';
    if (keys.length >= MAXK) return 'full';
    keys.push(key);
    if (keys.length > LOAD * nb && nb < MAXB) {
      var old = nb, was = {};
      keys.forEach(function (x) { was[x] = bucketOf(x, old); });
      nb *= 2;
      var movedN = keys.filter(function (x) { return bucketOf(x) !== was[x]; }).length;
      return { grew: old, moved: movedN };
    }
    return 'ok';
  }
  function doAdd() {
    stopTimers();
    var key = readKey(); if (!key) return;
    showRoute(key);
    var L0 = locate(key), r = add(key);
    if (r === 'dup') {
      walk(key, function (L, n) { say(q(key) + ' is already in bucket ' + L.b + '. A map keeps one entry per key, so <code>put</code> would only replace the value stored with it. ' + cmpText(L, n)); });
      return;
    }
    if (r === 'full') { render({ hot: L0.b }); say('This demo stops at ' + MAXK + ' keys and ' + MAXB + ' buckets so it stays readable. Remove a key or press Reset. A real <code>HashMap</code> would double again to 32.'); return; }
    showRoute(key);
    var b = bucketOf(key), cls = {}; cls[key] = 'active';
    render({ hot: b, cls: cls, glide: true });
    var behind = chain(b).length - 1;
    if (r.grew) {
      say('Added ' + q(key) + '. That made ' + keys.length + ' keys, more than 0.75 × ' + r.grew + ' = ' + (LOAD * r.grew) + ', so the table <b>doubled to ' + nb + ' buckets</b> and every key was dealt again. '
        + r.moved + ' of ' + keys.length + ' moved to a new bucket'
        + (mode === 'good' ? '; each of those went exactly ' + r.grew + ' buckets down, the rest stayed put.' : ', yet they still share a bucket: a bigger table cannot fix a hash that gives the same number to different keys.'));
    } else if (behind > 0) {
      say('Added ' + q(key) + ' to bucket <b>' + b + '</b>, which already held ' + behind + ' key' + (behind === 1 ? '' : 's') + '. This is a <b>collision</b>. The new entry is linked to the end of that bucket\'s chain.');
    } else {
      say('Added ' + q(key) + '. Its number, divided by ' + nb + ', leaves remainder <b>' + b + '</b>, so it went straight into bucket ' + b + '. No other bucket was looked at.');
    }
  }
  function doFind() {
    stopTimers();
    var key = readKey(); if (!key) return;
    showRoute(key);
    walk(key, function (L, n) {
      say((L.pos >= 0 ? '<b>Found</b> ' + q(key) + '. ' : '<b>Not present:</b> ' + q(key) + ' would have been in bucket ' + L.b + '. ') + cmpText(L, n));
    });
  }
  function doRemove() {
    stopTimers();
    var key = readKey(); if (!key) return;
    showRoute(key);
    var L = locate(key);
    if (L.pos < 0) { walk(key, function (L2, n) { say(q(key) + ' is not in the table, so there is nothing to remove. ' + cmpText(L2, n)); }); return; }
    keys.splice(keys.indexOf(key), 1);
    render({ hot: L.b, glide: true, cmp: L.pos + 1 });
    say('Removed ' + q(key) + ' from bucket ' + L.b + ' after ' + (L.pos + 1) + ' comparison' + (L.pos ? 's' : '') + '. The chain is re-linked around it. The table stays at ' + nb + ' buckets: <code>HashMap</code> never shrinks.');
  }
  function reset() {
    stopTimers();
    nb = 4; keys = []; chips = {};
    ['cat', 'dog'].forEach(function (w) { add(w); });
    route.textContent = '';
    render({});
    say('The table starts with 4 buckets and two keys. Add a key and follow its route above the table. The fourth key pushes the load factor past 0.75 and forces a resize.');
  }
  var field = k.input({ label: 'key (1-8 characters)', name: 'Key', value: 'art', width: 150,
    help: 'The key the buttons use. Its letters are turned into a number, and that number picks the bucket. Type keys of the same length, such as "ant" and "bee", to see them collide under the weak hash.' });
  field.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') doAdd(); });
  var ops = k.h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } },
    k.button('Add', doAdd, 'primary'),
    k.button('Find', doFind),
    k.button('Remove', doRemove));
  k.explain('Add / Find / Remove', 'Each one hashes the key, goes straight to one bucket, and compares only with the keys in that bucket\'s chain. That is why the cost is the chain length, not the table size. The 4th key passes the load factor of 0.75, and the table doubles to 8 buckets.', ops);
  body.appendChild(k.tools(field, ops, k.button('Reset', reset)));
  body.appendChild(k.tools(
    k.h('div', { class: 'viz-field' }, 'number the key is turned into',
      k.seg([['good', 'String.hashCode()'], ['len', 'length of key (weak)'], ['const', 'always 42 (broken)']], mode, (function (v) {
        stopTimers(); mode = v; route.textContent = '';
        render({ glide: true });
        var longest = 0; for (var b = 0; b < nb; b++) longest = Math.max(longest, chain(b).length);
        say(v === 'good' ? 'Back to <code>String.hashCode()</code>. Different keys get very different numbers, so they spread over the buckets and the longest chain is ' + longest + '.'
          : v === 'len' ? 'Now the number is only the key\'s length. Every 3-letter key gets 3, so they all share one bucket. This hash is legal (equal keys still get equal numbers) but it is slow: the longest chain is ' + longest + '.'
          : 'Now every key gets 42. All ' + keys.length + ' keys sit in one bucket, and Find has to walk that chain key by key: O(n), the same as an unsorted list. Add more keys: the table doubles, and they all move to one bucket again.');
      }), { name: 'Hash function',
        help: 'How a key becomes a number. <b>String.hashCode()</b> gives different keys very different numbers, so chains stay short. With <b>length of key</b>, all 3-letter keys share one bucket. With <b>always 42</b>, every key lands in one chain and Find becomes O(n), because it must compare key by key.' }))));
  body.appendChild(route);
  body.appendChild(k.h('div', { class: 'viz-stage' }, tbl));
  body.appendChild(load);
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'just added'], ['compare', 'compared with equals(), no match'], ['done', 'found']]));
  body.appendChild(note);
  reset();
});

/* ---------- 3. One int[26] as a balance: +1 for s, -1 for t ---------- */
DSA.viz('p01-count', function (body, k) {
  var W = 440, H = 200, MID = 92, CW = W / 26, UNIT = 14, MAXU = 4;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': '26 letter counters' });
  var bars = [], barsT = [], labels = [], letters = [];
  svg.appendChild(k.s('line', { x1: 0, x2: W, y1: MID, y2: MID, stroke: 'var(--border-strong)', 'stroke-width': 1.5 }));
  svg.appendChild(k.s('text', { x: 2, y: 12, class: 'g-wt', style: { textAnchor: 'start', fontSize: '13px' }, text: '▲ count in s (+1 each)' }));
  svg.appendChild(k.s('text', { x: 2, y: H - 24, class: 'g-wt', style: { textAnchor: 'start', fontSize: '13px' }, text: '▼ count in t (−1 each)' }));
  for (var c = 0; c < 26; c++) {
    var x = c * CW;
    var r = k.s('rect', { class: 'p01-bar', x: x + 2, y: MID - 2, width: CW - 4, height: 2, rx: 3, fill: 'var(--v-idle-line)' });
    var r2 = k.s('rect', { class: 'p01-bar', x: x + 2, y: MID, width: CW - 4, height: 2, rx: 3, fill: 'var(--v-idle-line)' });
    barsT.push(r2); svg.appendChild(r2);
    var t = k.s('text', { x: x + CW / 2, y: MID, class: 'g-wt', style: { fontSize: '12px' }, text: '' });
    var l = k.s('text', { x: x + CW / 2, y: H - 7, class: 'g-wt', style: { fontSize: '12.5px' }, text: String.fromCharCode(97 + c) });
    bars.push(r); labels.push(t); letters.push(l);
    svg.appendChild(r); svg.appendChild(t); svg.appendChild(l);
  }
  var verdict = k.h('div', { class: 'p01-verdict' }, k.h('i'), k.h('span'));
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  function clean(v) { return v.toLowerCase().replace(/[^a-z]/g, '').slice(0, 14); }
  function draw() {
    var s = clean(fs.input.value), t = clean(ft.input.value), cnt = new Array(26).fill(0), cs = new Array(26).fill(0), ct = new Array(26).fill(0), used = {}, i;
    for (i = 0; i < s.length; i++) { cnt[s.charCodeAt(i) - 97]++; cs[s.charCodeAt(i) - 97]++; used[s.charCodeAt(i) - 97] = 1; }
    for (i = 0; i < t.length; i++) { cnt[t.charCodeAt(i) - 97]--; ct[t.charCodeAt(i) - 97]++; used[t.charCodeAt(i) - 97] = 1; }
    var extraS = [], extraT = [];
    for (i = 0; i < 26; i++) {
      var v = cnt[i], ch = String.fromCharCode(97 + i);
      var hs = Math.max(2, Math.min(MAXU, cs[i]) * UNIT), ht = Math.max(2, Math.min(MAXU, ct[i]) * UNIT);
      var col = v !== 0 ? 'var(--v-bad)' : used[i] ? 'var(--v-done)' : 'var(--v-idle-line)';
      bars[i].setAttribute('height', hs); bars[i].setAttribute('y', MID - hs); bars[i].setAttribute('fill', col);
      barsT[i].setAttribute('height', ht); barsT[i].setAttribute('fill', col);
      labels[i].textContent = v === 0 ? '' : (v > 0 ? '+' + v : '−' + (-v));
      labels[i].setAttribute('y', v > 0 ? MID - hs - 9 : MID + ht + 10);
      letters[i].style.fill = used[i] ? 'var(--text)' : '';
      letters[i].style.fontWeight = used[i] ? '800' : '';
      if (v > 0) extraS.push(v + ' × ' + ch); if (v < 0) extraT.push((-v) + ' × ' + ch);
    }
    var ok = s.length === t.length && !extraS.length && !extraT.length && s.length > 0;
    verdict.setAttribute('class', 'p01-verdict' + (ok ? '' : ' no'));
    verdict.lastChild.textContent = ok ? 'Every counter is back at 0: anagrams' : !s.length && !t.length ? 'Type two words' : 'Some counter is not 0: not anagrams';
    var first = s[0] || t[0] || 'a';
    vars.set({ 's': '"' + s + '"', 't': '"' + t + '"', 'index of one letter': "'" + first + "' - 'a' = " + (first.charCodeAt(0) - 97) });
    note.firstChild.innerHTML = ok
      ? 'Each letter of <b>s</b> pushed its counter up by 1 (bar above the line) and each letter of <b>t</b> pulled it down by 1 (bar below). The bars match for every letter, so every counter ended at 0: both words use the same letters the same number of times.'
      : (!s.length && !t.length) ? 'Each letter owns one of 26 counters. The counter for a letter is found by subtraction, with no hashing and no collisions.'
      : (s.length !== t.length ? 'The lengths differ (' + s.length + ' and ' + t.length + '), so the code returns false before counting. ' : '')
        + (extraS.length ? '<b>s</b> has extra: ' + extraS.join(', ') + '. ' : '') + (extraT.length ? '<b>t</b> has extra: ' + extraT.join(', ') + '. ' : '')
        + 'Red marks the letters whose two bars differ. The number is what is left in that counter.';
  }
  var fs = k.input({ label: 's (letters a-z)', name: 's', value: 'listen', width: 140,
    help: 'The first word. Each letter adds 1 to its counter, so its bar grows above the line.' });
  var ft = k.input({ label: 't (letters a-z)', name: 't', value: 'silent', width: 140,
    help: 'The second word. Each letter takes 1 away from its counter, so its bar grows below the line. Change one letter, for example "silenk", and two counters turn red, because one letter is now extra on each side.' });
  [fs, ft].forEach(function (f) { f.input.addEventListener('input', draw); f.input.setAttribute('maxlength', '14'); });
  body.appendChild(k.tools(fs, ft));
  body.appendChild(k.stage(svg));
  body.appendChild(verdict);
  body.appendChild(vars.el);
  body.appendChild(note);
  draw();
});

/* ---------- 4. Two Sum: each number asks the map for its partner ---------- */
DSA.viz('p01-twosum', function (body, k) {
  var nums = [8, 3, 11, 5, 2, 7], target = 9;
  var tape = k.tape({});
  var ents = k.h('div', { class: 'ents' });
  var probe = k.h('div', { class: 'p01-probe' });
  var mapBox = k.h('div', { class: 'p01-map' }, k.h('div', { class: 'hd', text: 'seen: value → index (a HashMap)' }), ents, probe);
  var vars = k.vars();
  var code = k.code([
    'var seen = new HashMap<Integer,Integer>();',
    'for (int i = 0; i < n; i++) {',
    '  int need = target - nums[i];',
    '  if (seen.containsKey(need))',
    '    return new int[]{seen.get(need), i};',
    '  seen.put(nums[i], i);',
    '}',
    'return new int[]{};   // no pair'
  ].join('\n'));
  function sg(v) { return v < 0 ? '(−' + (-v) + ')' : String(v); }
  function build() {
    var f = [], seen = [], lookups = 0, n = nums.length;   /* seen: [[value, index]] in insertion order */
    function get(v) { for (var j = 0; j < seen.length; j++) if (seen[j][0] === v) return seen[j]; return null; }
    function snap(o) { o.seen = seen.map(function (e) { return e.slice(); }); o.lookups = lookups; f.push(o); }
    snap({ line: 1, i: -1, note: 'The goal: two numbers that add up to <b>' + target + '</b>. The map starts empty. It will remember every number already walked past, with the index where it was seen.' });
    for (var i = 0; i < n; i++) {
      var need = target - nums[i];
      snap({ line: 3, i: i, need: need, note: 'At index ' + i + ' the number is <b>' + nums[i] + '</b>. Its partner would have to be ' + target + ' − ' + sg(nums[i]) + ' = <b>' + need + '</b>. So the only question is: has ' + need + ' been seen already?' });
      lookups++;
      var hit = get(need);
      if (hit) {
        snap({ line: 5, i: i, need: need, hit: hit[1], fin: true, note: 'The map has <b>' + need + '</b>, stored at index ' + hit[1] + '. ' + sg(need) + ' + ' + sg(nums[i]) + ' = ' + target + ', so the answer is <b>[' + hit[1] + ', ' + i + ']</b>. That took ' + lookups + ' map lookup' + (lookups === 1 ? '' : 's') + '. Trying every pair of ' + n + ' numbers can take ' + (n * (n - 1) / 2) + ' additions.' });
        return f;
      }
      snap({ line: 4, i: i, need: need, miss: true, note: 'One lookup: <b>' + need + '</b> is not a key in the map, so no earlier number pairs with ' + nums[i] + '. No scan of the array was needed to know that.' });
      var old = get(nums[i]);
      if (old) old[1] = i; else seen.push([nums[i], i]);
      snap({ line: 6, i: i, put: nums[i], note: (old ? 'The value ' + nums[i] + ' was seen before, so its entry now points at the newer index ' + i + '. ' : 'Store <b>' + nums[i] + ' → ' + i + '</b>. ') + 'The store comes after the check, so a number can never be paired with itself.' });
    }
    snap({ line: 8, i: n, none: true, note: 'Every number asked for its partner and none was found: no two numbers here add up to ' + target + '. The whole run cost ' + lookups + ' lookups, one per number, so it is O(n).' });
    return f;
  }
  function draw(fr) {
    var cls = nums.map(function (_, p) {
      if (fr.fin) return p === fr.i || p === fr.hit ? 'done' : 'dim';
      if (p === fr.i) return 'active';
      return p < fr.i ? 'frontier' : null;
    });
    tape.set({ items: nums, cls: cls, ptrs: fr.i >= 0 ? { i: fr.i } : {} });
    ents.textContent = '';
    if (!fr.seen.length) ents.appendChild(k.h('span', { class: 'p01-null', text: 'empty' }));
    fr.seen.forEach(function (e) {
      var st = fr.fin && e[0] === fr.need ? ' s-done' : fr.put === e[0] ? ' s-active' : ' s-frontier';
      ents.appendChild(k.h('span', { class: 'p01-chip' + st, text: e[0] + ' → ' + e[1] }));
    });
    probe.innerHTML = fr.need == null ? '&nbsp;' : fr.fin ? 'containsKey(<b>' + fr.need + '</b>) → <b>true</b>' : fr.miss ? 'containsKey(<b>' + fr.need + '</b>) → <b>false</b>' : 'need = <b>' + fr.need + '</b>';
    var v = { target: target, 'map lookups': fr.lookups };
    if (fr.i >= 0 && fr.i < nums.length) { v['nums[i]'] = nums[fr.i]; if (fr.need != null) v.need = fr.need; }
    vars.set(v);
    code.line(fr.line);
  }
  var inNums = k.input({ label: 'nums (2-8 numbers, −20 to 40)', name: 'nums', value: nums.join(' '), width: 220, on: function (v) {
    var a = k.ints(v, { min: -20, max: 40, minLen: 2, maxLen: 8 }); inNums.bad(!a); if (a) { nums = a; player.set(build()); }
  }, help: 'The array, read once from left to right. Each number asks the map for its partner before it is stored, so the pair is found when the second of the two numbers arrives. Put the pair at the end and count the map lookups: one per number.' });
  var inT = k.input({ label: 'target (−40 to 80)', name: 'target', value: target, width: 110, on: function (v) {
    var a = k.ints(v, { min: -40, max: 80, minLen: 1, maxLen: 1 }); inT.bad(!a); if (a) { target = a[0]; player.set(build()); }
  }, help: 'The sum to find. Each number x looks up need = target − x. Pick a target no pair reaches and every lookup says false, so the scan ends with all the numbers stored in the map.' });
  body.appendChild(k.tools(inNums, inT));
  body.appendChild(k.split(k.stage(tape.el, mapBox), code.el));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'the number asking'], ['frontier', 'already in the map'], ['done', 'the pair']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1500 });
});

/* ---------- 5. Group anagrams: letters become a key, the key picks the group ---------- */
DSA.viz('p01-groups', function (body, k) {
  var words = ['eat', 'tea', 'tan', 'ate', 'nat', 'bat'], mode = 'sort';
  var queue = k.h('div', { class: 'p01-words' });
  var letters = k.tape({ index: false, ptrs: false });
  var keyRow = k.h('div', { class: 'p01-key' });
  var groupsEl = k.h('div', { class: 'p01-groups' });
  function keyOf(w) {
    if (mode === 'sort') return w.split('').sort().join('');
    var cnt = {}, out = '';
    w.split('').forEach(function (c) { cnt[c] = (cnt[c] || 0) + 1; });
    Object.keys(cnt).sort().forEach(function (c) { out += c + cnt[c] + ' '; });
    return out.trim();
  }
  function build() {
    var f = [], groups = [];   /* [{ key, words }] in order of first appearance, as the map would fill */
    function snap(o) { o.groups = groups.map(function (g) { return { key: g.key, words: g.words.slice() }; }); f.push(o); }
    snap({ w: -1, stage: 0, note: 'The map starts empty. Each word will be turned into a key that is the same for all of its anagrams, and the map will file the word under that key.' });
    words.forEach(function (w, wi) {
      var key = keyOf(w);
      snap({ w: wi, stage: 0, note: 'Take the next word, <b>' + w + '</b>. Its letters are shown in the order they were written.' });
      snap({ w: wi, stage: 1, key: key, note: mode === 'sort'
        ? 'Sort the letters: <b>' + w + '</b> becomes <b>' + key + '</b>. Any other spelling of the same letters sorts to the same string, so this string is the key.'
        : 'Count each letter of <b>' + w + '</b>: <b>' + key + '</b>. Order no longer matters, only how many of each. The Java key lists all 26 counts with # between them; zeros are left out here.' });
      var g = null;
      groups.forEach(function (x) { if (x.key === key) g = x; });
      var isNew = !g;
      if (isNew) { g = { key: key, words: [] }; groups.push(g); }
      g.words.push(w);
      snap({ w: wi, stage: 2, key: key, hot: key, note: isNew
        ? 'The map has no key <b>' + key + '</b> yet. <code>computeIfAbsent</code> creates an empty list for it, then <b>' + w + '</b> is added to that list.'
        : 'The map already has key <b>' + key + '</b>. One lookup finds its list and <b>' + w + '</b> joins ' + g.words.slice(0, -1).join(', ') + '. No word was compared with any other word.' });
    });
    snap({ w: words.length, stage: 0, fin: true, note: 'Done: ' + words.length + ' words, <b>' + groups.length + ' key' + (groups.length === 1 ? '' : 's') + '</b>, ' + groups.length + ' group' + (groups.length === 1 ? '' : 's') + '. The answer is the map\'s values. Each word cost one key computation and one map operation.' });
    return f;
  }
  function draw(fr) {
    queue.textContent = '';
    words.forEach(function (w, i) {
      queue.appendChild(k.h('span', { class: 'p01-chip ' + (i === fr.w ? 's-active' : i < fr.w ? 's-dim' : ''), text: w }));
    });
    var w = words[fr.w];
    if (w) {
      var its = w.split('').map(function (c, i) { return { id: fr.w + '-' + i, v: c }; });
      if (fr.stage >= 1 && mode === 'sort') its.sort(function (a, b) { return a.v < b.v ? -1 : a.v > b.v ? 1 : a.id < b.id ? -1 : 1; });
      letters.set({ items: its, cls: its.map(function () { return fr.stage >= 1 ? 'compare' : null; }) });
      keyRow.innerHTML = fr.stage >= 1 ? 'key = <span class="p01-chip s-compare">' + k.esc(fr.key) + '</span>' : 'key = ?';
    } else {
      letters.set({ items: [] });
      keyRow.innerHTML = fr.fin ? 'all words filed' : 'key = ?';
    }
    groupsEl.textContent = '';
    if (!fr.groups.length) groupsEl.appendChild(k.h('div', { class: 'p01-empty', text: 'the map is empty' }));
    fr.groups.forEach(function (g) {
      groupsEl.appendChild(k.h('div', { class: 'p01-grp' + (fr.hot === g.key ? ' hot' : '') },
        k.h('div', { class: 'gk' }, 'key ', k.h('b', { text: g.key })),
        k.h('div', { class: 'gw' }, g.words.map(function (x, i) {
          return k.h('span', { class: 'p01-chip ' + (fr.fin ? 's-done' : fr.hot === g.key && i === g.words.length - 1 ? 's-active' : ''), text: x });
        }))));
    });
  }
  var inW = k.input({ label: 'words (2-7 words, a-z, up to 6 letters)', value: words.join(' '), width: 260, on: function (v) {
    var a = v.toLowerCase().split(/[\s,]+/).filter(Boolean);
    var ok = a.length >= 2 && a.length <= 7 && a.every(function (x) { return /^[a-z]{1,6}$/.test(x); });
    inW.bad(!ok); if (ok) { words = a; player.set(build()); }
  }, name: 'Words', help: 'The words to group. Add a word with the same letters in a new order, such as "eta", and it joins an existing group, because it produces the same key.' });
  body.appendChild(k.tools(inW,
    k.h('div', { class: 'viz-field' }, 'key made from',
      k.seg([['sort', 'sorted letters'], ['count', 'letter counts']], mode, function (v) { mode = v; player.set(build()); }, { name: 'Key made from',
        help: '<b>sorted letters</b> turns "tea" into "aet". <b>letter counts</b> turns it into "a1 e1 t1". The groups come out the same either way, because anagrams have the same letters. Counting avoids the sort, so it costs O(L) per word instead of O(L log L).' }))));
  body.appendChild(k.stage(queue, letters.el, keyRow, k.label('the map: key → list of words'), groupsEl));
  var player = k.player({ frames: build(), draw: draw, interval: 1200 });
});

/* ---------- 6. Cyclic sort: swap each value to its home index, then scan ---------- */
DSA.viz('p01-cyclic', function (body, k) {
  var start = [3, 6, -1, 1, 9, 2];
  var tape = k.tape({ name: 'index i is the home of the value i + 1' });
  var vars = k.vars();
  var code = k.code([
    'for (int i = 0; i < n; i++) {',
    '  while (nums[i] >= 1 && nums[i] <= n',
    '      && nums[nums[i] - 1] != nums[i]) {',
    '    swap(nums, i, nums[i] - 1);',
    '  }',
    '}',
    'for (int i = 0; i < n; i++)',
    '  if (nums[i] != i + 1) return i + 1;',
    'return n + 1;'
  ].join('\n'));
  function build() {
    var a = start.map(function (v, i) { return { id: 'c' + i, v: v }; }), n = a.length, f = [], swaps = 0;
    function snap(o) { o.a = a.slice(); o.swaps = swaps; f.push(o); }
    snap({ i: -1, line: 1, note: 'There are ' + n + ' slots, so the answer is somewhere in 1 to ' + (n + 1) + '. Only the values 1 to ' + n + ' matter, and each has a home: the value v belongs at index v − 1.' });
    for (var i = 0; i < n; i++) {
      for (;;) {
        var v = a[i].v;
        if (v < 1 || v > n) { snap({ i: i, line: 2, skip: true, note: 'Index ' + i + ' holds <b>' + v + '</b>, which is outside 1 to ' + n + '. It has no home in this array and cannot be the answer, so leave it and move on.' }); break; }
        var home = v - 1;
        if (home === i) { snap({ i: i, line: 3, note: 'Index ' + i + ' holds <b>' + v + '</b>, and ' + v + ' − 1 = ' + i + '. It is already home.' }); break; }
        if (a[home].v === v) { snap({ i: i, home: home, line: 3, skip: true, note: 'Index ' + i + ' holds <b>' + v + '</b>, but its home (index ' + home + ') already holds a ' + v + '. This copy is a duplicate. Swapping would loop forever, so leave it.' }); break; }
        snap({ i: i, home: home, line: 3, note: 'Index ' + i + ' holds <b>' + v + '</b>. Its home is index ' + v + ' − 1 = <b>' + home + '</b>, which holds ' + a[home].v + ' instead. So swap the two.' });
        var t = a[i]; a[i] = a[home]; a[home] = t; swaps++;
        snap({ i: i, home: home, line: 4, landed: home, note: '<b>' + v + '</b> is now home for good. Index ' + i + ' received <b>' + a[i].v + '</b>, so the loop looks at index ' + i + ' again before moving on.' });
      }
    }
    snap({ i: -1, line: 6, note: 'Every value from 1 to ' + n + ' that exists is at home after ' + swaps + ' swap' + (swaps === 1 ? '' : 's') + '. Each swap sent one value home for good and there are only ' + n + ' homes, so there can never be more than ' + n + ' swaps: O(n).' });
    var ans = n + 1;
    for (i = 0; i < n; i++) {
      if (a[i].v !== i + 1) { ans = i + 1; snap({ i: i, line: 8, scan: true, bad: i, ans: ans, fin: true, note: 'Scan from the left. Index ' + i + ' should hold ' + (i + 1) + ' but holds ' + a[i].v + '. So <b>' + (i + 1) + '</b> is the smallest positive number that is missing.' }); break; }
      snap({ i: i, line: 8, scan: true, note: 'Index ' + i + ' holds ' + a[i].v + ', as it should. So ' + (i + 1) + ' is present.' });
    }
    if (ans === n + 1) snap({ i: -1, line: 9, scan: true, ans: ans, fin: true, note: 'Every index holds its own value, so 1 to ' + n + ' are all present. The smallest missing positive is <b>' + (n + 1) + '</b>.' });
    return f;
  }
  function draw(fr) {
    tape.set({
      items: fr.a,
      cls: fr.a.map(function (it, p) {
        if (fr.bad === p) return 'bad';
        if (p === fr.landed) return 'done';
        if (p === fr.i && !fr.scan) return 'active';
        if (p === fr.home && fr.landed == null) return 'compare';
        if (it.v === p + 1) return 'done';
        return null;
      }),
      ptrs: fr.i < 0 ? {} : (fr.home != null ? { i: fr.i, home: { at: fr.home, color: 'var(--v-compare)' } } : { i: fr.i })
    });
    var v = { swaps: fr.swaps };
    if (fr.ans != null) v['first missing positive'] = fr.ans;
    vars.set(v);
    code.line(fr.line === 3 ? [2, 3] : fr.line);
  }
  var inp = k.input({ label: 'nums (2-8 numbers, −9 to 20)', name: 'nums', value: start.join(' '), width: 230, on: function (v) {
    var a = k.ints(v, { min: -9, max: 20, minLen: 2, maxLen: 8 }); inp.bad(!a); if (a) { start = a; player.set(build()); }
  }, help: 'The input array. Values outside 1 to n are skipped, because they have no home slot and cannot be the answer. Add a duplicate and watch it get left in place, since its home is already taken. Type 1 to n with none missing and the answer becomes n + 1.' });
  var rnd = k.rng(5);
  body.appendChild(k.tools(inp, k.button('Shuffle', function () {
    start = start.slice().sort(function () { return rnd() - 0.5; }); inp.input.value = start.join(' '); inp.bad(false); player.set(build());
  })));
  body.appendChild(k.split(k.stage(tape.el, vars.el), code.el));
  body.appendChild(k.legend([['active', 'index being fixed'], ['compare', 'its home slot'], ['done', 'value is at home'], ['bad', 'first slot with the wrong value']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1300 });
});
