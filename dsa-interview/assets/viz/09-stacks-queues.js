/* Widgets for pages/09-stacks-queues.html
   p09-order     the same arrivals in a pile (stack) and in a pipe (queue): what comes out of each
   p09-ring      ArrayDeque as a ring of slots with a head and a tail cursor; growth as a re-deal
   p09-brackets  bracket matching: openers pile up, each closer must pair with the top
   p09-minstack  a stack with its shadow stack of minimums, next to a single variable that goes stale
   p09-expr      postfix and infix evaluation with a number pile and an operator pile
   p09-mono      monotonic stack on bars: a popped bar gets an arrow to the bar that beat it
   p09-rect      largest rectangle in a histogram: each pop draws the rectangle it settles
   p09-twostack  a queue made of an in-pile and an out-pile, with the cost of every operation
   p09-calls     the call stack of a small recursive method, with a limit it can run into      */
(function () {
  'use strict';
  if (!document.getElementById('p09-style')) {
    var st = document.createElement('style');
    st.id = 'p09-style';
    st.textContent =
      '.p09-it{transition:transform .42s cubic-bezier(.3,1.1,.4,1),opacity .3s}' +
      '.p09-wall{fill:none;stroke:var(--svg-stroke);stroke-width:3;stroke-linejoin:round;stroke-linecap:round}' +
      '.p09-soft{fill:none;stroke:var(--svg-stroke);stroke-width:1.4;stroke-dasharray:4 4;opacity:.7}' +
      '.p09-arc{fill:none;stroke:var(--v-done);stroke-width:2.4;transition:opacity .3s}' +
      '.p09-arc.old{opacity:.28;stroke-width:1.6}' +
      '.p09-cur{fill:color-mix(in srgb,var(--accent) 22%,transparent);stroke:var(--accent);stroke-width:2.5;transition:all .35s}' +
      '.p09-best{fill:none;stroke:var(--v-path);stroke-width:3;stroke-dasharray:7 4;transition:all .35s}' +
      '.p09-best.fin{fill:color-mix(in srgb,var(--v-path) 30%,transparent);stroke-dasharray:none}' +
      '.p09-limit{stroke:var(--v-bad);stroke-width:2.2;stroke-dasharray:7 5}' +
      '.p09-hand{stroke-width:3;stroke-linecap:round;transition:all .35s}' +
      '.p09-tag{font:700 12.5px var(--sans);text-anchor:middle;dominant-baseline:central;paint-order:stroke;stroke:var(--v-stage);stroke-width:5px}' +
      '@media (prefers-reduced-motion: reduce){.p09-it,.p09-arc,.p09-cur,.p09-best,.p09-hand{transition:none}}';
    document.head.appendChild(st);
  }

  /* ---------- shared helpers ---------- */
  var markerN = 0;
  function arrowDef(k, svg, color) {
    var id = 'p09m' + (++markerN);
    svg.appendChild(k.s('defs', k.s('marker', { id: id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' },
      k.s('path', { d: 'M0,0 L10,5 L0,10 z', style: { fill: color } }))));
    return 'url(#' + id + ')';
  }
  function T(k, x, y, text, size, anchor) {
    return k.s('text', { x: x, y: y, class: 'g-wt', style: { fontSize: (size || 12) + 'px', textAnchor: anchor || 'middle' }, text: text });
  }
  /* an open-topped container */
  function bin(k, x, top, bottom, w) {
    return k.s('path', { class: 'p09-wall', d: 'M' + x + ',' + top + ' V' + bottom + ' H' + (x + w) + ' V' + top });
  }
  function noteBox(k) { return k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div')); }
  /* y of the centre of slot idx (0 = bottom) in a pile */
  function slotY(bottom, h, gap, idx) { return bottom - 4 - h / 2 - idx * (h + gap); }

  /* Items keyed by id that glide to wherever the caller puts them.
     item: { id, label, x, y, w, h, st, fx, fy (enter from), tx, ty (leave to), fs } */
  function scene(k, layer) {
    var els = {};
    function tr(x, y) { return 'translate(' + x + 'px,' + y + 'px)'; }
    return {
      set: function (items) {
        var seen = {};
        items.forEach(function (it) {
          seen[it.id] = 1;
          var e = els[it.id];
          if (!e) {
            var rect = k.s('rect', { rx: 6 }), txt = k.s('text');
            e = els[it.id] = k.s('g', { class: 'g-node p09-it' }, rect, txt);
            e.rect = rect; e.txt = txt;
            e.style.opacity = 0;
            e.style.transform = tr(it.fx == null ? it.x : it.fx, it.fy == null ? it.y - 34 : it.fy);
            layer.appendChild(e);
            if (!k.reduced) e.getBoundingClientRect();
          }
          e.rect.setAttribute('x', -it.w / 2); e.rect.setAttribute('y', -it.h / 2);
          e.rect.setAttribute('width', it.w); e.rect.setAttribute('height', it.h);
          var label = String(it.label);
          if (e.txt.textContent !== label) e.txt.textContent = label;
          e.txt.style.fontSize = (it.fs || 13.5) + 'px';
          e.setAttribute('class', 'g-node p09-it' + (it.st ? ' s-' + it.st : ''));
          e.style.transform = tr(it.x, it.y);
          e.style.opacity = 1;
          e.out = [it.tx == null ? it.x : it.tx, it.ty == null ? it.y - 34 : it.ty];
        });
        Object.keys(els).forEach(function (id) {
          if (seen[id]) return;
          var e = els[id]; delete els[id];
          e.style.opacity = 0; e.style.transform = tr(e.out[0], e.out[1]);
          setTimeout(function () { e.remove(); }, k.reduced ? 0 : 330);
        });
      }
    };
  }

  /* ============================================================
     1. One line of arrivals, two ways out
     ============================================================ */
  DSA.viz('p09-order', function (body, k) {
    var CAP = 6, n, outS, outQ;
    var svg = k.s('svg', { viewBox: '0 0 440 236', role: 'img', 'aria-label': 'a stack drawn as a pile and a queue drawn as a pipe' });
    svg.appendChild(bin(k, 38, 58, 206, 94));
    svg.appendChild(T(k, 85, 16, 'in and out', 12));
    svg.appendChild(T(k, 85, 31, 'at the top', 12));
    svg.appendChild(T(k, 85, 224, 'stack (a pile)', 13));
    svg.appendChild(k.s('path', { class: 'p09-wall', d: 'M186,118 H396 M186,172 H396' }));
    svg.appendChild(T(k, 163, 145, 'in →', 12.5));
    svg.appendChild(T(k, 419, 145, '→ out', 12.5));
    svg.appendChild(T(k, 204, 102, 'tail', 12));
    svg.appendChild(T(k, 378, 102, 'head', 12));
    svg.appendChild(T(k, 291, 194, 'queue (a pipe)', 13));
    var layerS = k.s('g'), layerQ = k.s('g');
    svg.appendChild(layerS); svg.appendChild(layerQ);
    var scS = scene(k, layerS), scQ = scene(k, layerQ);
    var note = noteBox(k), vars = k.vars();

    function say(t) { note.firstChild.innerHTML = t; }
    var stackItems, queueItems;
    function draw2() {
      scS.set(stackItems.map(function (it, i) {
        return { id: 's' + it.id, label: it.v, x: 85, y: slotY(206, 21, 3, i), w: 80, h: 21, st: i === stackItems.length - 1 ? 'active' : null, fx: 85, fy: 30, tx: 85, ty: 30 };
      }));
      scQ.set(queueItems.map(function (it, i) {
        return { id: 'q' + it.id, label: it.v, x: 396 - 20 - i * 34, y: 145, w: 30, h: 40, st: i === 0 ? 'active' : null, fx: 186, fy: 145, tx: 412, ty: 145 };
      }));
      vars.set({ 'the stack gave back': outS.length ? outS.join(' ') : '–', 'the queue gave back': outQ.length ? outQ.join(' ') : '–' });
    }
    function reset() {
      n = 0; outS = []; outQ = []; stackItems = []; queueItems = [];
      for (var i = 0; i < 4; i++) { var it = { id: n, v: String.fromCharCode(65 + n) }; n++; stackItems.push(it); queueItems.push(it); }
      draw2();
      say('A, B, C and D arrived in that order and went into both structures. Press <b>Take one out</b> and compare which letter each one gives back.');
    }
    var orderRow = k.tools(
      k.button('Add the next letter', function () {
        if (stackItems.length >= CAP || queueItems.length >= CAP) { say('Each drawing holds ' + CAP + ' items in this toy. Take one out first.'); return; }
        var v = String.fromCharCode(65 + n % 26), it = { id: n++, v: v };
        stackItems.push(it); queueItems.push(it);
        say('<b>' + v + '</b> arrives. It lands on top of the pile and at the tail of the pipe.');
        draw2();
      }, 'primary'),
      k.button('Take one out', function () {
        if (!stackItems.length) { say('Both are empty. Add a few letters first.'); return; }
        var top = stackItems.pop().v, head = queueItems.shift().v;
        outS.push(top); outQ.push(head);
        if (outS.length > 8) { outS.shift(); outQ.shift(); }
        say(top === head ? 'Both gave back <b>' + top + '</b>. With one item inside, newest and oldest are the same item.'
          : 'The stack gave back <b>' + top + '</b>: the newest of its items, because the top is the only way out. The queue gave back <b>' + head + '</b>: the oldest of its items, because it reached the head first.');
        draw2();
      }),
      k.button('Reset', reset));
    k.explain('Add / Take out', '<b>Add the next letter</b> puts the same letter into both drawings: on top of the pile and at the tail of the pipe. <b>Take one out</b> removes one item from each. The stack returns the newest letter and the queue the oldest, because each has only one way out.', orderRow);
    body.appendChild(orderRow);
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(note);
    body.appendChild(k.legend([['active', 'the item that comes out next']]));
    reset();
  });

  /* ============================================================
     2. ArrayDeque as a ring
     ============================================================ */
  DSA.viz('p09-ring', function (body, k) {
    var cap, el, head, tail, next, copies, touched, MAXCAP = 16;
    var svg = k.s('svg', { viewBox: '62 0 316 300', role: 'img', 'aria-label': 'a circular array with a head cursor and a tail cursor', style: { maxWidth: '460px' } });
    var note = noteBox(k), vars = k.vars();
    function size() { return (tail - head + cap) % cap; }
    function say(t) { note.firstChild.innerHTML = t; }
    function pt(i, r) { var a = (-90 + i * 360 / cap) * Math.PI / 180; return [220 + r * Math.cos(a), 150 + r * Math.sin(a)]; }
    function render() {
      svg.textContent = '';
      var big = cap <= 8, w = big ? 46 : 34, h = big ? 32 : 26;
      svg.appendChild(k.s('circle', { cx: 220, cy: 150, r: 105, class: 'p09-soft' }));
      for (var i = 0; i < cap; i++) {
        var p = pt(i, 105), q = pt(i, 139), full = el[i] != null;
        svg.appendChild(k.s('g', { class: 'g-node' + (i === touched ? ' s-active' : full ? ' s-frontier' : '') },
          k.s('rect', { x: p[0] - w / 2, y: p[1] - h / 2, width: w, height: h, rx: 7 }),
          k.s('text', { x: p[0], y: p[1], text: full ? el[i] : '' })));
        svg.appendChild(T(k, q[0], q[1], i, 13));
      }
      [['tail', tail, 44, 'var(--v-done)'], ['head', head, 72, 'var(--v-active)']].forEach(function (c) {
        var tip = pt(c[1], c[2] - 13), lab = pt(c[1], c[2]);
        svg.appendChild(k.s('line', { x1: 220, y1: 150, x2: tip[0], y2: tip[1], class: 'p09-hand', style: { stroke: c[3] } }));
        svg.appendChild(k.s('text', { x: lab[0], y: lab[1], class: 'p09-tag', style: { fill: c[3] }, text: c[0] }));
      });
      svg.appendChild(k.s('circle', { cx: 220, cy: 150, r: 5, style: { fill: 'var(--svg-stroke)' } }));
      vars.set({ capacity: cap, head: head, tail: tail, size: size(), 'elements shifted': 0, 'copied while growing': copies });
    }
    function grow() {
      var n = cap, a = new Array(cap * 2).fill(null);
      for (var i = 0; i < n; i++) a[i] = el[(head + i) % cap];
      el = a; cap *= 2; head = 0; tail = n; copies += n; touched = -1;
      return ' That filled the last free slot, so the array <b>grew from ' + n + ' to ' + cap + ' slots</b>. All ' + n + ' elements were copied once, in order, starting at index 0. That one costly step is paid for by the ' + n + ' cheap adds before it.';
    }
    function canAdd() {
      if (size() + 1 >= cap && cap >= MAXCAP) { say('This toy stops at ' + MAXCAP + ' slots. Take something out first.'); return false; }
      return true;
    }
    function addFirst() {
      if (!canAdd()) return;
      var old = head, m = cap - 1, v = next++;
      head = (head - 1 + cap) % cap; el[head] = v; touched = head;
      var t = '<b>push(' + v + ')</b> steps the head one slot back: (' + old + ' − 1) &amp; ' + m + ' = <b>' + head + '</b>' + (old === 0 ? ', which wraps round to the last slot' : '') + ', and writes there. No other element moved.';
      if (head === tail) t += grow();
      say(t); render();
    }
    function addLast() {
      if (!canAdd()) return;
      var old = tail, m = cap - 1, v = next++;
      el[tail] = v; touched = tail; tail = (tail + 1) % cap;
      var t = '<b>offer(' + v + ')</b> writes at the tail slot ' + old + ', then moves the tail on: (' + old + ' + 1) &amp; ' + m + ' = <b>' + tail + '</b>' + (tail === 0 ? ', which wraps round to slot 0' : '') + '. No other element moved.';
      if (head === tail) t += grow();
      say(t); render();
    }
    function pollFirst() {
      if (!size()) { say('The deque is empty: head and tail point at the same slot. <code>poll()</code> returns null here and <code>pop()</code> throws.'); return; }
      var v = el[head], old = head; el[head] = null; touched = -1; head = (head + 1) % cap;
      say('<b>pop() / poll()</b> returns <b>' + v + '</b> from slot ' + old + ', clears the slot, and moves the head on to ' + head + '. The other ' + size() + ' element' + (size() === 1 ? ' stays' : 's stay') + ' where ' + (size() === 1 ? 'it is' : 'they are') + '.');
      render();
    }
    function pollLast() {
      if (!size()) { say('The deque is empty: head and tail point at the same slot.'); return; }
      var t = (tail - 1 + cap) % cap, v = el[t]; el[t] = null; tail = t; touched = -1;
      say('<b>pollLast()</b> steps the tail back to slot ' + t + ' and returns <b>' + v + '</b>, the newest element at that end.');
      render();
    }
    function reset() {
      cap = 8; el = new Array(8).fill(null); head = 0; tail = 0; next = 1; copies = 0; touched = -1;
      el[0] = next++; el[1] = next++; el[2] = next++; tail = 3;
      head = 7; el[7] = next++; touched = 7;
      render();
      say('Three values were offered at the tail (1, 2, 3). Then 4 was pushed at the head, which stepped back from slot 0 and wrapped to slot 7. Read the deque from <b>head</b> clockwise to <b>tail</b>: 4, 1, 2, 3.');
    }
    var ringRow = k.tools(
      k.button('push (add at head)', addFirst, 'primary'),
      k.button('offer (add at tail)', addLast, 'primary'),
      k.button('pop / poll (take from head)', pollFirst),
      k.button('pollLast (take from tail)', pollLast),
      k.button('Reset', reset));
    k.explain('Deque buttons', 'Each button moves one cursor by one slot. Adding at the head steps <b>head</b> back; adding at the tail writes at <b>tail</b> and steps it forward. Past slot 7 a cursor wraps to slot 0, so no stored value ever moves. When all 8 slots are full, the next add copies everything into an array twice as big.', ringRow);
    body.appendChild(ringRow);
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(note);
    body.appendChild(k.legend([['frontier', 'slot in use'], ['active', 'slot just written'], ['', 'free slot']]));
    reset();
  });

  /* ============================================================
     3. Bracket matching
     ============================================================ */
  DSA.viz('p09-brackets', function (body, k) {
    var str = '{[()]}(]', PAIR = { ')': '(', ']': '[', '}': '{' };
    var tape = k.tape({ ptrRows: 1 });
    var vars = k.vars();
    var holder = k.h('div');
    var code = k.code([
      'for (char c : s.toCharArray()) {',
      '  if (isOpener(c)) stack.push(c);',
      '  else {',
      '    if (stack.isEmpty()) return false;',
      '    char open = stack.pop();',
      '    if (!pair(open, c)) return false;',
      '  }',
      '}',
      'return stack.isEmpty();'
    ].join('\n'));
    var sc, topTag, bottom;

    function build() {
      var f = [], st = [], done = {}, n = str.length;
      function snap(o) { o.st = st.slice(); o.done = k.clone(done); f.push(o); }
      snap({ i: -1, line: null, note: 'Read the string left to right. Every opening bracket is a promise to close it later, so it goes on the pile. The newest promise sits on top.' });
      for (var i = 0; i < n; i++) {
        var c = str[i];
        if (!PAIR[c]) {
          st.push(i);
          snap({ i: i, line: 2, note: '<b>' + c + '</b> opens a new group. Push it. It is now the newest open bracket, so it must be closed before anything below it.' });
          continue;
        }
        if (!st.length) {
          snap({ i: i, line: 4, fail: i, verdict: false, note: '<b>' + c + '</b> is a closer, but the pile is empty: nothing is open. The string is <b>not valid</b>.' });
          return f;
        }
        var j = st[st.length - 1], o = str[j];
        if (PAIR[c] !== o) {
          snap({ i: i, line: 6, closer: c, clash: true, fail: i, verdict: false, note: '<b>' + c + '</b> tries to close, but the newest open bracket is <b>' + o + '</b>. Brackets may not cross each other, so the string is <b>not valid</b>.' });
          return f;
        }
        snap({ i: i, line: 5, closer: c, note: '<b>' + c + '</b> is a closer. Only the top of the pile may be closed, and the top is <b>' + o + '</b>. They are a pair.' });
        st.pop(); done[j] = 1; done[i] = 1;
        snap({ i: i, line: 6, note: 'Pop <b>' + o + '</b>. That pair is finished' + (st.length ? ', and <b>' + str[st[st.length - 1]] + '</b> is the newest open bracket again.' : ', and nothing is open.') });
      }
      if (st.length) snap({ i: n, line: 9, left: true, verdict: false, note: 'The string ended with ' + st.length + ' bracket' + (st.length === 1 ? '' : 's') + ' still on the pile. ' + (st.length === 1 ? 'It was' : 'They were') + ' never closed, so the string is <b>not valid</b>.' });
      else snap({ i: n, line: 9, verdict: true, note: 'The string ended and the pile is empty: every opener found its closer in the right order. The string is <b>valid</b>.' });
      return f;
    }
    function mk() {
      var depth = 0, max = 0;
      str.split('').forEach(function (c) { if (!PAIR[c]) { depth++; max = Math.max(max, depth); } else depth = Math.max(0, depth - 1); });
      var slots = Math.max(4, max), H = 34 + slots * 25 + 30;
      bottom = H - 26;
      var svg = k.s('svg', { viewBox: '0 0 340 ' + H, role: 'img', 'aria-label': 'pile of open brackets', style: { maxWidth: '400px' } });
      svg.appendChild(bin(k, 110, 22, bottom, 100));
      svg.appendChild(T(k, 160, H - 9, 'open brackets, newest on top', 12));
      topTag = k.s('text', { class: 'p09-tag p09-it', style: { fill: 'var(--text-soft)' }, text: 'top ▸' });
      svg.appendChild(topTag);
      var layer = k.s('g'); svg.appendChild(layer);
      sc = scene(k, layer);
      holder.textContent = ''; holder.appendChild(svg);
    }
    function draw(fr) {
      var n = str.length;
      tape.set({
        items: str.split('').map(function (c, i) { return { id: 'c' + i, label: c }; }),
        cls: str.split('').map(function (_, i) {
          if (fr.fail === i) return 'bad';
          if (fr.left && fr.st.indexOf(i) >= 0) return 'bad';
          if (i === fr.i) return 'active';
          if (fr.done[i]) return 'done';
          if (fr.st.indexOf(i) >= 0) return 'frontier';
          return i > fr.i ? null : 'dim';
        }),
        ptrs: fr.i >= 0 && fr.i < n ? { c: fr.i } : {}
      });
      var items = fr.st.map(function (ix, p) {
        var top = p === fr.st.length - 1;
        return { id: 'b' + ix, label: str[ix], x: 160, y: slotY(bottom, 22, 3, p), w: 84, h: 22, fy: 4,
          st: fr.left ? 'bad' : (top && fr.closer ? (fr.clash ? 'bad' : 'done') : 'frontier') };
      });
      var topY = slotY(bottom, 22, 3, Math.max(0, fr.st.length - 1));
      if (fr.closer) items.push({ id: 'closer', label: fr.closer, x: 262, y: topY, w: 44, h: 22, st: fr.clash ? 'bad' : 'done', fx: 320, fy: topY, tx: 320, ty: topY });
      sc.set(items);
      topTag.style.transform = 'translate(80px,' + topY + 'px)';
      topTag.style.opacity = fr.st.length ? 1 : 0;
      vars.set({ 'open brackets waiting': fr.st.length, result: fr.verdict == null ? 'still reading' : fr.verdict ? 'valid' : 'not valid' });
      code.line(fr.line);
    }
    var field = k.input({ label: 'brackets (1 to 10 of ( ) [ ] { })', name: 'Brackets', value: str, width: 230,
      help: 'The string to check. Each opener is pushed; each closer must match the opener on top of the stack. Nest them deeper, such as <code>{[()]}</code>, and the stack grows taller before it empties.', on: function (v) {
      v = v.replace(/\s+/g, '');
      var ok = /^[()\[\]{}]{1,10}$/.test(v); field.bad(!ok);
      if (ok) { str = v; mk(); player.set(build()); }
    } });
    function preset(label, v) { return k.button(label, function () { field.input.value = v; field.bad(false); str = v; mk(); player.set(build()); }); }
    var bRow = k.tools(preset('crossed: ([)]', '([)]'), preset('never closed: (()', '(()'), preset('closer first: )(', ')('));
    k.explain('Failure examples', 'The three ways a string can fail. <b>Crossed</b>: a closer does not match the opener on top. <b>Never closed</b>: the string ends with an opener still on the stack. <b>Closer first</b>: a closer arrives when the stack is empty.', bRow);
    body.appendChild(k.tools(field));
    body.appendChild(bRow);
    mk();
    body.appendChild(k.split(k.stage(tape.el, holder, vars.el), code.el));
    body.appendChild(k.legend([['active', 'being read'], ['frontier', 'open, waiting for its closer'], ['done', 'matched pair'], ['bad', 'the reason it fails']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1300 });
  });

  /* ============================================================
     4. Min stack with its shadow stack
     ============================================================ */
  DSA.viz('p09-minstack', function (body, k) {
    var CAP = 6, st, mins, naive, n;
    var svg = k.s('svg', { viewBox: '0 0 350 232', role: 'img', 'aria-label': 'a stack and a second stack of minimums', style: { maxWidth: '430px' } });
    svg.appendChild(bin(k, 60, 30, 196, 90));
    svg.appendChild(bin(k, 200, 30, 196, 90));
    svg.appendChild(T(k, 105, 213, 'stack', 13));
    svg.appendChild(T(k, 245, 213, 'mins (the shadow)', 13));
    var links = k.s('g'), layer = k.s('g');
    svg.appendChild(links); svg.appendChild(layer);
    var tagTop = k.s('text', { class: 'p09-tag p09-it', style: { fill: 'var(--text-soft)' }, text: 'top ▸' });
    var tagMin = k.s('text', { class: 'p09-tag p09-it', style: { fill: 'var(--v-path)' }, text: '◂ min' });
    svg.appendChild(tagTop); svg.appendChild(tagMin);
    var sc = scene(k, layer), note = noteBox(k), vars = k.vars();
    function say(t) { note.firstChild.innerHTML = t; }
    function fmt(v) { return v < 0 ? '−' + (-v) : String(v); }
    function render() {
      var items = [];
      links.textContent = '';
      st.forEach(function (it, i) {
        var y = slotY(196, 22, 3, i), top = i === st.length - 1;
        items.push({ id: 's' + it.id, label: fmt(it.v), x: 105, y: y, w: 74, h: 22, st: top ? 'active' : 'frontier', fy: 6, ty: 6 });
        items.push({ id: 'm' + it.id, label: fmt(mins[i]), x: 245, y: y, w: 74, h: 22, st: top ? 'path' : null, fy: 6, ty: 6 });
        links.appendChild(k.s('line', { x1: 143, x2: 207, y1: y, y2: y, class: 'p09-soft' }));
      });
      sc.set(items);
      var ty = slotY(196, 22, 3, Math.max(0, st.length - 1));
      tagTop.style.transform = 'translate(30px,' + ty + 'px)'; tagTop.style.opacity = st.length ? 1 : 0;
      tagMin.style.transform = 'translate(318px,' + ty + 'px)'; tagMin.style.opacity = st.length ? 1 : 0;
      var real = st.length ? mins[mins.length - 1] : null;
      vars.set({ 'getMin()': real == null ? 'empty' : fmt(real),
        'one min variable would say': real == null ? 'empty' : fmt(naive) + (naive !== real ? '  (wrong: that value was popped)' : '') });
    }
    function push(v) {
      if (st.length >= CAP) { say('This toy holds ' + CAP + ' values. Pop one first.'); return; }
      var before = mins.length ? mins[mins.length - 1] : null, m = before == null ? v : Math.min(v, before);
      st.push({ id: n++, v: v }); mins.push(m); naive = st.length === 1 ? v : Math.min(naive, v);
      say('Push <b>' + fmt(v) + '</b> on the stack. Beside it, push the smallest value in the stack right now: ' +
        (before == null ? '<b>' + fmt(v) + '</b>, because it is the only value.' : 'min(' + fmt(v) + ', ' + fmt(before) + ') = <b>' + fmt(m) + '</b>.' + (m === before ? ' The minimum did not change, so the same number is written again.' : ' That is a new minimum.')));
      render();
    }
    function pop() {
      if (!st.length) { say('The stack is empty. Push a number first.'); return; }
      var v = st.pop().v, was = mins.pop(), now = mins.length ? mins[mins.length - 1] : null;
      if (!st.length) naive = 0;
      say('Pop <b>' + fmt(v) + '</b>, and pop the entry beside it. ' + (now == null ? 'Both stacks are empty.'
        : v === was && now !== was ? 'That was the minimum. The shadow stack already holds the answer for what is left: its new top is <b>' + fmt(now) + '</b>. A single variable would still say ' + fmt(was) + '.'
        : 'The new top of the shadow stack says the minimum of what is left is <b>' + fmt(now) + '</b>.'));
      render();
    }
    function reset() { st = []; mins = []; naive = 0; n = 0; [5, 3, 7, 1].forEach(function (v) { st.push({ id: n++, v: v }); mins.push(mins.length ? Math.min(v, mins[mins.length - 1]) : v); }); naive = 1; render();
      say('5, 3, 7 and 1 were pushed. Each row of the shadow stack records the smallest value from that row down. Press <b>Pop</b> twice and watch the minimum go back from 1 to 3.'); }
    var field = k.input({ label: 'number (−99 to 99)', value: '4', width: 130 });
    var msRow = k.tools(field,
      k.button('Push', function () {
        var a = k.ints(field.input.value, { min: -99, max: 99, minLen: 1, maxLen: 1 }); field.bad(!a);
        if (a) push(a[0]);
      }, 'primary'),
      k.button('Pop', pop),
      k.button('Reset', reset));
    k.explain('Push / Pop', '<b>Push</b> puts the typed number on the stack and, beside it, the smaller of that number and the minimum below. <b>Pop</b> removes both. Push a new smallest number, then pop it: the shadow stack falls back to the old minimum at once, while a single variable would still report the popped value.', msRow);
    body.appendChild(msRow);
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(note);
    body.appendChild(k.legend([['active', 'top of the stack'], ['path', 'current minimum'], ['frontier', 'values below']]));
    reset();
  });

  /* ============================================================
     5. Expression evaluation: postfix (one pile) and infix (two piles)
     ============================================================ */
  DSA.viz('p09-expr', function (body, k) {
    var mode = 'infix', DEF = { infix: '2 + 3 * (4 - 1)', postfix: '2 3 4 1 - * +' }, toks;
    var PREC = { '+': 1, '-': 1, '*': 2, '/': 2 };
    var tape = k.tape({ ptrRows: 1 }), vars = k.vars();
    var svg = k.s('svg', { viewBox: '70 0 300 216', role: 'img', 'aria-label': 'a pile of numbers and a pile of operators', style: { maxWidth: '460px' } });
    svg.appendChild(bin(k, 96, 46, 184, 104));
    var opBin = k.s('g', { class: 'p09-it' }, bin(k, 268, 46, 184, 64));
    svg.appendChild(opBin);
    svg.appendChild(T(k, 148, 203, 'numbers', 13));
    var opLabel = T(k, 300, 203, 'operators', 13); svg.appendChild(opLabel);
    var calc = k.s('text', { x: 220, y: 22, class: 'g-wt', style: { fontSize: '17px', fill: 'var(--text)' } });
    svg.appendChild(calc);
    var layer = k.s('g'); svg.appendChild(layer);
    var sc = scene(k, layer);

    function tokenize(s) {
      var m = s.match(/\d+|[-+*/()]/g) || [];
      if (s.replace(/\d+|[-+*/()]|\s+/g, '') !== '') return null;
      if (m.length < 1 || m.length > 12) return null;
      for (var i = 0; i < m.length; i++) {
        if (/\d/.test(m[i]) && +m[i] > 99) return null;
        if (mode === 'postfix' && (m[i] === '(' || m[i] === ')')) return null;
      }
      return m;
    }
    function build() {
      var f = [], vals = [], ops = [], id = 0, last = '', dead = false;
      function snap(o) { o.vals = vals.slice(); o.ops = ops.slice(); o.calc = o.calc || ''; o.last = last; f.push(o); }
      function fail(t, msg) { dead = true; snap({ t: t, err: true, note: msg + ' Evaluation stops here.' }); }
      /* pop two numbers, apply op, push the result. returns a sentence or null on failure */
      function apply(op, t) {
        if (vals.length < 2) { fail(t, 'The operator <b>' + op + '</b> needs two numbers, but the pile holds ' + vals.length + '. The expression is malformed.'); return null; }
        var b = vals.pop().v, a = vals.pop().v, r;
        if (op === '/' && b === 0) { fail(t, a + ' / 0 is a division by zero. Java would throw an ArithmeticException.'); return null; }
        r = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : Math.trunc(a / b);
        if (Math.abs(r) > 999999) { fail(t, 'The result ' + r + ' has more digits than this drawing can show.'); return null; }
        vals.push({ id: 'v' + (id++), v: r });
        last = a + ' ' + op + ' ' + b + ' = ' + r;
        return 'Pop <b>' + b + '</b> (the right-hand number, because it was pushed last) and then <b>' + a + '</b> (the left-hand number). Compute ' + a + ' ' + op + ' ' + b + ' = <b>' + r + '</b>' + (op === '/' && a % b !== 0 ? ' (integer division drops the fraction)' : '') + ' and push the result.';
      }
      snap({ t: -1, note: mode === 'postfix'
        ? 'Postfix puts each operator <b>after</b> its two numbers. One pile is enough: numbers wait on it until an operator arrives to use them.'
        : 'Infix is the usual way to write arithmetic. It needs a second pile, because an operator cannot run until you have seen what follows it: <code>*</code> must run before an earlier <code>+</code>.' });
      for (var t = 0; t < toks.length && !dead; t++) {
        var c = toks[t], s;
        if (/\d/.test(c)) {
          vals.push({ id: 'v' + (id++), v: +c });
          snap({ t: t, note: '<b>' + c + '</b> is a number. Push it on the number pile and keep reading.' });
        } else if (mode === 'postfix') {
          s = apply(c, t);
          if (s) snap({ t: t, calc: last, note: '<b>' + c + '</b> is an operator. ' + s });
        } else if (c === '(') {
          ops.push({ id: 'o' + (id++), v: c });
          snap({ t: t, note: '<b>(</b> starts a group. Push it as a marker. Nothing below it may run until the group is closed.' });
        } else if (c === ')') {
          while (!dead && ops.length && ops[ops.length - 1].v !== '(') {
            var op1 = ops.pop().v; s = apply(op1, t);
            if (s) snap({ t: t, calc: last, note: '<b>)</b> closes the group, so run what is waiting inside it: <b>' + op1 + '</b>. ' + s });
          }
          if (dead) break;
          if (!ops.length) { fail(t, '<b>)</b> has no matching <b>(</b> on the operator pile.'); break; }
          ops.pop();
          snap({ t: t, note: 'The matching <b>(</b> is on top now. Pop it. The whole group has been replaced by one number.' });
        } else {
          while (!dead && ops.length && ops[ops.length - 1].v !== '(' && PREC[ops[ops.length - 1].v] >= PREC[c]) {
            var op2 = ops.pop().v; s = apply(op2, t);
            if (s) snap({ t: t, calc: last, note: '<b>' + c + '</b> arrives. The waiting <b>' + op2 + '</b> binds at least as tightly, so it must run first. ' + s });
          }
          if (dead) break;
          var top = ops.length ? ops[ops.length - 1].v : null;
          ops.push({ id: 'o' + (id++), v: c });
          snap({ t: t, note: '<b>' + c + '</b> cannot run yet, because its right-hand number has not been read. Push it on the operator pile' +
            (top == null ? '.' : top === '(' ? ', above the <b>(</b> marker.' : ', above <b>' + top + '</b>, which binds less tightly and has to wait for it.') });
        }
      }
      while (!dead && ops.length) {
        var op3 = ops.pop().v;
        if (op3 === '(') { fail(toks.length, 'A <b>(</b> was never closed.'); break; }
        var s3 = apply(op3, toks.length);
        if (s3) snap({ t: toks.length, calc: last, note: 'The input has ended. Run the operators that are still waiting, newest first: <b>' + op3 + '</b>. ' + s3 });
      }
      if (!dead) {
        if (vals.length === 1) snap({ t: toks.length, fin: true, calc: '= ' + vals[0].v, note: 'One number is left on the pile. That is the value of the expression: <b>' + vals[0].v + '</b>.' });
        else fail(toks.length, vals.length + ' numbers are left on the pile and no operator is left to combine them. The expression is malformed.');
      }
      return f;
    }
    function draw(fr) {
      tape.set({
        items: toks.map(function (c, i) { return { id: 't' + i, label: c }; }),
        cls: toks.map(function (_, i) { return i === fr.t ? (fr.err ? 'bad' : 'active') : i < fr.t ? 'dim' : null; }),
        ptrs: fr.t >= 0 && fr.t < toks.length ? { read: fr.t } : {}
      });
      var items = [];
      fr.vals.forEach(function (it, i) {
        var top = i === fr.vals.length - 1;
        items.push({ id: it.id, label: it.v, x: 148, y: slotY(184, 20, 2, i), w: 88, h: 20, st: fr.fin ? 'path' : (top && fr.calc ? 'done' : 'frontier'), fy: 34, ty: 34 });
      });
      fr.ops.forEach(function (it, i) {
        items.push({ id: it.id, label: it.v, x: 300, y: slotY(184, 20, 2, i), w: 48, h: 20, st: 'compare', fy: 34, ty: 34 });
      });
      sc.set(items);
      calc.textContent = fr.calc;
      opBin.style.opacity = mode === 'postfix' ? 0.25 : 1;
      opLabel.textContent = mode === 'postfix' ? 'not needed' : 'operators';
      vars.set({ 'last calculation': fr.last || '–', result: fr.fin ? fr.vals[0].v : fr.err ? 'error' : 'still reading' });
    }
    var field = k.input({ label: 'expression (numbers 0 to 99, at most 12 tokens)', name: 'Expression', value: DEF[mode], width: 260,
      help: 'Your own expression, in the selected notation. In infix, add brackets or put * before + to watch an operator wait on its pile until a weaker operator or a closing bracket arrives.', on: function (v) {
      var m = tokenize(v); field.bad(!m);
      if (m) { toks = m; player.set(build()); }
    } });
    var seg = k.seg([['infix', 'infix: 2 + 3 * 4'], ['postfix', 'postfix: 2 3 4 * +']], mode, function (v) {
      mode = v; field.input.value = DEF[v]; field.bad(false); toks = tokenize(DEF[v]); player.set(build());
    }, { name: 'Notation', help: '<b>Postfix</b> puts each operator after its two numbers, so one pile of numbers is enough: an operator pops two and pushes the result. <b>Infix</b> is the usual way of writing, and it needs a second pile to hold operators until their right-hand number is known.' });
    toks = tokenize(DEF[mode]);
    body.appendChild(k.tools(seg, field));
    body.appendChild(k.stage(tape.el, svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'token being read'], ['frontier', 'number waiting'], ['compare', 'operator waiting'], ['done', 'result just pushed']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });

  /* ============================================================
     6. Monotonic stack on bars
     ============================================================ */
  DSA.viz('p09-mono', function (body, k) {
    var vals = [73, 74, 71, 69, 72, 76, 73], mode = 'gt';
    var svg = k.s('svg', { viewBox: '0 0 440 250', role: 'img', 'aria-label': 'temperatures as bars with a stack of days still waiting' });
    var arrow = arrowDef(k, svg, 'var(--v-done)');
    var gBars = k.s('g'), gArcs = k.s('g'), gPile = k.s('g');
    svg.appendChild(gBars); svg.appendChild(gArcs);
    svg.appendChild(bin(k, 334, 54, 218, 92));
    svg.appendChild(T(k, 380, 20, 'stack: days', 12.5));
    svg.appendChild(T(k, 380, 36, 'still waiting', 12.5));
    svg.appendChild(T(k, 380, 236, 'day: temp', 12));
    svg.appendChild(gPile);
    var sc = scene(k, gPile), vars = k.vars(), codeHolder = k.h('div'), code;
    var bars = [], ansT = [], geo = [];
    function beats(a, b) { return mode === 'gt' ? a > b : a < b; }
    function word() { return mode === 'gt' ? 'warmer' : 'colder'; }

    function mkCode() {
      code = k.code([
        'for (int i = 0; i < n; i++) {',
        '  while (!st.isEmpty()',
        '      && t[i] ' + (mode === 'gt' ? '>' : '<') + ' t[st.peek()]) {',
        '    int j = st.pop();',
        '    ans[j] = i - j;',
        '  }',
        '  st.push(i);',
        '}'
      ].join('\n'));
      codeHolder.textContent = ''; codeHolder.appendChild(code.el);
    }
    function mk() {
      gBars.textContent = ''; bars = []; ansT = []; geo = [];
      var n = vals.length, bw = Math.min(40, 268 / n), x0 = 44 + (268 - bw * n) / 2;
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      gBars.appendChild(T(k, 22, 194, 'day', 12));
      gBars.appendChild(T(k, 22, 214, 'wait', 12));
      vals.forEach(function (v, i) {
        var hgt = 30 + (hi === lo ? 45 : (v - lo) / (hi - lo) * 92), cx = x0 + i * bw + bw / 2, top = 180 - hgt;
        var g = k.s('g', { class: 'g-node' }, k.s('rect', { x: cx - bw / 2 + 3, y: top, width: bw - 6, height: hgt, rx: 5 }),
          k.s('text', { x: cx, y: top + 13, text: v, style: { fontSize: bw < 32 ? '12.5px' : '14px' } }));
        gBars.appendChild(g); bars.push(g); geo.push({ cx: cx, top: top });
        gBars.appendChild(T(k, cx, 194, i, 12));
        var a = k.s('text', { x: cx, y: 214, class: 'g-wt', style: { fontSize: '13.5px', fill: 'var(--text)' } });
        gBars.appendChild(a); ansT.push(a);
      });
      gBars.appendChild(k.s('line', { x1: 40, x2: 316, y1: 181, y2: 181, class: 'g-edge' }));
    }
    function build() {
      var n = vals.length, st = [], ans = new Array(n).fill(null), arcs = [], f = [], pushes = 0, pops = 0, w = word();
      function snap(o) { o.st = st.slice(); o.ans = ans.slice(); o.arcs = arcs.slice(); o.pushes = pushes; o.pops = pops; f.push(o); }
      snap({ i: -1, note: 'For each day, find how many days pass until a <b>' + w + '</b> one. The stack will hold the days that have not found their answer yet.' });
      for (var i = 0; i < n; i++) {
        while (st.length && beats(vals[i], vals[st[st.length - 1]])) {
          var j = st.pop(); pops++; ans[j] = i - j; arcs.push([j, i]);
          snap({ i: i, pop: j, line: [4, 5], note: 'Day ' + i + ' (' + vals[i] + '°) is ' + w + ' than day ' + j + ' (' + vals[j] + '°), which is on top of the stack. So day ' + i + ' is the answer for day ' + j + ': pop it and record a wait of ' + i + ' − ' + j + ' = <b>' + (i - j) + '</b>.' });
        }
        var top = st.length ? st[st.length - 1] : -1;
        st.push(i); pushes++;
        snap({ i: i, line: 7, note: (top < 0 ? 'The stack is empty, so day ' + i + ' answers nobody.'
          : 'Day ' + i + ' (' + vals[i] + '°) is not ' + w + ' than day ' + top + ' (' + vals[top] + '°) on top, so it answers nobody else.') +
          ' Push day ' + i + '. It now waits for its own ' + w + ' day.' });
      }
      snap({ i: n, fin: true, note: 'The input has ended. ' + (st.length ? 'Day' + (st.length === 1 ? ' ' : 's ') + st.join(', ') + ' never saw a ' + w + ' day, so ' + (st.length === 1 ? 'its answer stays' : 'their answers stay') + ' 0. ' : '') +
        'Total work: ' + pushes + ' pushes and ' + pops + ' pops for ' + n + ' days. No day is pushed twice or popped twice, so the work is at most 2 × ' + n + '.' });
      return f;
    }
    function draw(fr) {
      vals.forEach(function (_, i) {
        var cl = i === fr.i ? 'active' : i === fr.pop ? 'compare' : fr.st.indexOf(i) >= 0 ? 'frontier' : fr.ans[i] != null ? 'done' : null;
        bars[i].setAttribute('class', 'g-node' + (cl ? ' s-' + cl : ''));
        ansT[i].textContent = fr.ans[i] != null ? fr.ans[i] : (fr.fin ? '0' : '');
      });
      gArcs.textContent = '';
      fr.arcs.forEach(function (a) {
        var A = geo[a[0]], B = geo[a[1]], hot = a[0] === fr.pop && a[1] === fr.i;
        var my = Math.min(A.top, B.top) - 26;
        gArcs.appendChild(k.s('path', { class: 'p09-arc' + (hot ? '' : ' old'), 'marker-end': arrow,
          d: 'M' + A.cx + ',' + (A.top - 3) + ' Q' + (A.cx + B.cx) / 2 + ',' + my + ' ' + (B.cx - 2) + ',' + (B.top - 4) }));
      });
      sc.set(fr.st.map(function (ix, p) {
        return { id: 'd' + ix, label: ix + ': ' + vals[ix], x: 380, y: slotY(218, 15, 2.5, p), w: 80, h: 15.5, fs: 12.5, st: ix === fr.i ? 'active' : 'frontier', fx: geo[ix].cx, fy: geo[ix].top, tx: 380, ty: 44 };
      }));
      vars.set({ i: fr.i < 0 ? '–' : fr.i >= vals.length ? 'end' : fr.i, pushes: fr.pushes, pops: fr.pops, 'pushes + pops': fr.pushes + fr.pops, '2 × n': 2 * vals.length });
      code.line(fr.line);
    }
    var field = k.input({ label: 'temperatures (3 to 9 numbers, 1 to 99)', name: 'Temperatures', value: vals.join(' '), width: 250,
      help: 'One number per day. Type a falling run such as <code>9 8 7 6 10</code>: the falling days pile up on the stack, then one warm day pops them all. Each day is pushed once and popped at most once, so pushes + pops never pass 2 × n.', on: function (v) {
      var a = k.ints(v, { min: 1, max: 99, minLen: 3, maxLen: 9 }); field.bad(!a);
      if (a) { vals = a; mk(); player.set(build()); }
    } });
    var seg = k.seg([['gt', 'next warmer'], ['lt', 'next colder']], mode, function (v) { mode = v; mkCode(); player.set(build()); }, { name: 'Question',
      help: 'Which later day each day waits for. Flipping it flips the comparison in the code: for <b>next warmer</b> the stack holds days that get colder from bottom to top, for <b>next colder</b> days that get warmer.' });
    body.appendChild(k.tools(field, seg));
    mk(); mkCode();
    body.appendChild(k.split(k.stage(svg), k.h('div', codeHolder, vars.el)));
    body.appendChild(k.legend([['active', 'today'], ['frontier', 'waiting on the stack'], ['compare', 'being popped'], ['done', 'answered']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1400 });
  });

  /* ============================================================
     7. Largest rectangle in a histogram
     ============================================================ */
  DSA.viz('p09-rect', function (body, k) {
    var hs = [2, 1, 5, 6, 2, 3];
    var svg = k.s('svg', { viewBox: '0 0 440 232', role: 'img', 'aria-label': 'histogram bars with the rectangle each popped bar settles' });
    var gBars = k.s('g');
    var best = k.s('rect', { class: 'p09-best', rx: 3 }), cur = k.s('rect', { class: 'p09-cur', rx: 3 });
    var lab = k.s('text', { class: 'g-wt', y: 16, style: { fontSize: '14px', fill: 'var(--text)' } });
    svg.appendChild(gBars); svg.appendChild(best); svg.appendChild(cur); svg.appendChild(lab);
    var vars = k.vars(), bars = [], G = {};
    var code = k.code([
      'for (int i = 0; i <= n; i++) {',
      '  int h = (i == n) ? 0 : hs[i];',
      '  while (!st.isEmpty()',
      '      && h < hs[st.peek()]) {',
      '    int j = st.pop();',
      '    int left = st.isEmpty()',
      '        ? -1 : st.peek();',
      '    best = max(best,',
      '        hs[j] * (i - left - 1));',
      '  }',
      '  st.push(i);',
      '}'
    ].join('\n'));
    function mk() {
      gBars.textContent = ''; bars = [];
      var n = hs.length, bw = Math.min(46, 392 / (n + 1)), x0 = (440 - bw * (n + 1)) / 2, u = Math.min(30, 150 / Math.max.apply(null, hs)), base = 192;
      G = { bw: bw, x0: x0, u: u, base: base };
      for (var i = 0; i <= n; i++) {
        var cx = x0 + i * bw + bw / 2, hgt = i === n ? 0 : hs[i] * u;
        if (i < n) {
          var g = k.s('g', { class: 'g-node' }, k.s('rect', { x: x0 + i * bw + 2, y: base - hgt, width: bw - 4, height: hgt, rx: 3 }),
            k.s('text', { x: cx, y: base - 9, text: hs[i], style: { fontSize: '12.5px' } }));
          gBars.appendChild(g); bars.push(g);
        } else {
          var e = k.s('g', { class: 'g-node' }, k.s('rect', { x: x0 + i * bw + 4, y: base - 17, width: bw - 8, height: 17, rx: 3, 'stroke-dasharray': '4 3' }),
            k.s('text', { x: cx, y: base - 9, text: '0', style: { fontSize: '12.5px' } }));
          gBars.appendChild(e); bars.push(e);
        }
        gBars.appendChild(T(k, cx, base + 14, i === n ? 'end' : i, 12));
      }
      gBars.appendChild(k.s('line', { x1: x0 - 4, x2: x0 + bw * (n + 1) + 4, y1: base + 1, y2: base + 1, class: 'g-edge' }));
    }
    function build() {
      var n = hs.length, st = [], f = [], bst = null;
      function snap(o) { o.st = st.slice(); o.best = bst; f.push(o); }
      snap({ i: -1, note: 'Every bar is the lowest bar of some rectangle. That rectangle stretches left and right until it meets a shorter bar. The stack holds bars whose right end is not known yet, with heights rising toward the top.' });
      for (var i = 0; i <= n; i++) {
        var h = i === n ? 0 : hs[i];
        while (st.length && h < hs[st[st.length - 1]]) {
          var j = st.pop(), left = st.length ? st[st.length - 1] : -1, w = i - left - 1, area = hs[j] * w;
          var r = { j: j, l: left + 1, r: i - 1, h: hs[j], area: area }, isBest = !bst || area > bst.area;
          if (isBest) bst = r;
          snap({ i: i, pop: r, line: [5, 6, 7, 8, 9], note: (i === n ? 'The input has ended. A pretend bar of height 0 arrives, and it is shorter than everything, so every waiting bar gets popped. ' : 'Bar ' + i + ' (height ' + h + ') is shorter than bar ' + j + ' (height ' + hs[j] + ') on top, so bar ' + j + ' cannot stretch any further right. Pop it. ') +
            (left < 0 ? 'The stack is now empty: no bar to its left is shorter, so its rectangle starts at index 0.' : 'Below it on the stack is bar ' + left + ' (height ' + hs[left] + '), the nearest bar on the left that is not taller. So the rectangle starts just after it, at index ' + (left + 1) + '.') +
            ' Width ' + i + ' − ' + (left < 0 ? '(−1)' : left) + ' − 1 = ' + w + ', area ' + hs[j] + ' × ' + w + ' = <b>' + area + '</b>' + (isBest ? ', the best so far.' : '.') });
        }
        if (i < n) {
          var top = st.length ? st[st.length - 1] : -1;
          st.push(i);
          snap({ i: i, line: 11, note: 'Bar ' + i + ' (height ' + h + ') ' + (top < 0 ? 'meets an empty stack.' : 'is not shorter than bar ' + top + ' (height ' + hs[top] + ') on top, so it ends nobody\'s rectangle.') + ' Push it. Its own rectangle is still open on the right.' });
        }
      }
      snap({ i: n + 1, fin: true, note: 'Each bar was pushed once and popped once, so the whole run is O(n). The largest rectangle has height ' + bst.h + ' and covers bars ' + bst.l + ' to ' + bst.r + ': area <b>' + bst.area + '</b>.' });
      return f;
    }
    function box(el, r) {
      if (!r) { el.style.opacity = 0; return; }
      el.style.opacity = 1;
      el.setAttribute('x', G.x0 + r.l * G.bw + 2); el.setAttribute('width', (r.r - r.l + 1) * G.bw - 4);
      el.setAttribute('y', G.base - r.h * G.u); el.setAttribute('height', r.h * G.u);
    }
    function draw(fr) {
      var n = hs.length;
      bars.forEach(function (b, i) {
        var cl = fr.fin ? null
          : i === fr.i ? 'active' : fr.pop && i === fr.pop.j ? 'compare' : fr.st.indexOf(i) >= 0 ? 'frontier' : i < fr.i ? 'dim' : null;
        b.setAttribute('class', 'g-node' + (cl ? ' s-' + cl : ''));
      });
      box(cur, fr.pop);
      box(best, fr.best && !(fr.pop && fr.pop === fr.best) ? fr.best : null);
      best.setAttribute('class', 'p09-best' + (fr.fin ? ' fin' : ''));
      if (fr.pop) {
        lab.textContent = 'height ' + fr.pop.h + ' × width ' + (fr.pop.r - fr.pop.l + 1) + ' = ' + fr.pop.area;
        lab.setAttribute('x', k.clamp(G.x0 + (fr.pop.l + fr.pop.r + 1) / 2 * G.bw, 110, 330));
      } else if (fr.fin) { lab.textContent = 'largest rectangle: ' + fr.best.area; lab.setAttribute('x', 220); }
      else lab.textContent = '';
      vars.set({ i: fr.i < 0 ? '–' : fr.i >= n ? 'end' : fr.i, 'stack (indexes)': '[' + fr.st.join(', ') + ']', 'this rectangle': fr.pop ? fr.pop.area : '–', best: fr.best ? fr.best.area : 0 });
      code.line(fr.line);
    }
    var field = k.input({ label: 'bar heights (2 to 8 numbers, 1 to 9)', name: 'Bar heights', value: hs.join(' '), width: 230,
      help: 'Your own bars. A bar is popped when a shorter bar arrives; at that moment its right edge is known, and its left edge is the bar below it on the stack, so its widest rectangle is settled.', on: function (v) {
      var a = k.ints(v, { min: 1, max: 9, minLen: 2, maxLen: 8 }); field.bad(!a);
      if (a) { hs = a; mk(); player.set(build()); }
    } });
    function preset(label, a) { return k.button(label, function () { hs = a; field.input.value = a.join(' '); field.bad(false); mk(); player.set(build()); }); }
    var rRow = k.tools(preset('equal heights: 5 5 5', [5, 5, 5]), preset('rising: 1 2 3 4 5', [1, 2, 3, 4, 5]));
    k.explain('Example bars', 'Two cases worth watching. <b>Equal heights</b>: the answer spans all bars, and it is found when the stack is emptied at the end. <b>Rising</b>: nothing is popped until the end, then each bar is popped with a wider rectangle than the one before.', rRow);
    body.appendChild(k.tools(field));
    body.appendChild(rRow);
    mk();
    body.appendChild(k.split(k.stage(svg), k.h('div', code.el, vars.el)));
    body.appendChild(k.legend([['active', 'incoming bar'], ['frontier', 'on the stack, right end unknown'], ['compare', 'popped: its rectangle is settled'], ['path', 'largest rectangle']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1700 });
  });

  /* ============================================================
     8. A queue made of two stacks
     ============================================================ */
  DSA.viz('p09-twostack', function (body, k) {
    var CAP = 6, inS, outS, next, costs, came, busy = false, pouring = false;
    var svg = k.s('svg', { viewBox: '0 0 350 236', role: 'img', 'aria-label': 'an in-pile and an out-pile', style: { maxWidth: '430px' } });
    var arrow = arrowDef(k, svg, 'var(--svg-stroke)');
    svg.appendChild(bin(k, 60, 52, 196, 90));
    svg.appendChild(bin(k, 200, 52, 196, 90));
    svg.appendChild(T(k, 105, 212, 'in (push here)', 13));
    svg.appendChild(T(k, 245, 212, 'out (poll here)', 13));
    svg.appendChild(T(k, 105, 228, 'newest on top', 12));
    svg.appendChild(T(k, 245, 228, 'oldest on top', 12));
    var pourArc = k.s('path', { class: 'g-edge', d: 'M130,44 Q175,8 220,44', 'marker-end': arrow });
    var pourTxt = T(k, 175, 12, 'pour only when out is empty', 12);
    svg.appendChild(pourArc); svg.appendChild(pourTxt);
    var layer = k.s('g'); svg.appendChild(layer);
    var sc = scene(k, layer), note = noteBox(k), vars = k.vars();
    var chart = k.s('svg', { viewBox: '0 0 300 122', role: 'img', 'aria-label': 'stack operations used by each queue operation', style: { maxWidth: '430px' } });
    function say(t) { note.firstChild.innerHTML = t; }
    function render() {
      var items = [];
      inS.forEach(function (it, i) { items.push({ id: it.id, label: it.v, x: 105, y: slotY(196, 21, 2.5, i), w: 74, h: 21, st: 'frontier', fx: 105, fy: 40, tx: 105, ty: 34 }); });
      outS.forEach(function (it, i) { items.push({ id: it.id, label: it.v, x: 245, y: slotY(196, 21, 2.5, i), w: 74, h: 21, st: i === outS.length - 1 ? 'active' : 'done', fx: 245, fy: 40, tx: 322, ty: 40 }); });
      sc.set(items);
      pourArc.setAttribute('class', 'g-edge' + (pouring ? ' s-compare' : ''));
      var total = costs.reduce(function (a, c) { return a + c.c; }, 0), avg = costs.length ? total / costs.length : 0;
      vars.set({ 'queue operations': costs.length, 'stack operations used': total, 'average per queue operation': costs.length ? avg.toFixed(2) : '–', 'came out': came.length ? came.join(' ') : '–' });
      chart.textContent = '';
      var show = costs.slice(-14), bw = 20, x0 = 12, base = 102, u = 6;
      chart.appendChild(k.s('line', { x1: x0 - 6, x2: 294, y1: base + 1, y2: base + 1, class: 'g-edge' }));
      if (costs.length) {
        var y = base - avg * u;
        chart.appendChild(k.s('line', { x1: x0 - 6, x2: 294, y1: y, y2: y, class: 'p09-limit', style: { stroke: 'var(--v-path)' } }));
      }
      show.forEach(function (c, i) {
        var hgt = Math.max(4, c.c * u), x = x0 + i * bw;
        chart.appendChild(k.s('g', { class: 'g-node s-' + (c.pour ? 'compare' : c.push ? 'frontier' : 'done') },
          k.s('rect', { x: x + 2, y: base - hgt, width: bw - 4, height: hgt, rx: 3 })));
        chart.appendChild(T(k, x + bw / 2, base - hgt - 8, c.c, 12));
        chart.appendChild(T(k, x + bw / 2, base + 12, c.push ? '+' : '−', 12));
      });
    }
    function push() {
      if (busy) return;
      if (inS.length >= CAP) { say('The in-pile holds ' + CAP + ' in this toy. Poll a few times first.'); return; }
      var v = next++; inS.push({ id: 'e' + v, v: v }); costs.push({ c: 1, push: true });
      say('<b>push(' + v + ')</b> is one stack push onto <b>in</b>. Cost: 1 stack operation. Nothing is moved.');
      render();
    }
    function poll() {
      if (busy) return;
      if (!inS.length && !outS.length) { say('The queue is empty. Push something first.'); return; }
      var cost = 0, moved = 0;
      function finish() {
        var it = outS.pop(); cost += 1; came.push(it.v); if (came.length > 10) came.shift();
        costs.push({ c: cost, pour: moved > 0 });
        pouring = false; busy = false;
        say(moved ? '<b>poll()</b> found <b>out</b> empty, so it poured all ' + moved + ' elements across: ' + moved + ' pops and ' + moved + ' pushes. Pouring reverses the pile, which puts the oldest element on top. Then one pop returned <b>' + it.v + '</b>. Cost: ' + cost + ' stack operations. The ' + (moved - 1) + ' element' + (moved - 1 === 1 ? '' : 's') + ' still in <b>out</b> will never be poured again.'
          : '<b>poll()</b> found <b>out</b> ready, so it popped <b>' + it.v + '</b> from the top. Cost: 1 stack operation. This poll was paid for by an earlier pour.');
        render();
      }
      if (outS.length) { finish(); return; }
      busy = true; pouring = true;
      (function step() {
        if (!inS.length) { if (k.reduced) finish(); else setTimeout(finish, 380); return; }
        outS.push(inS.pop()); cost += 2; moved++;
        say('<b>out</b> is empty, so pour: pop from <b>in</b>, push onto <b>out</b>. Moved ' + moved + ' so far.');
        render();
        if (k.reduced) step(); else setTimeout(step, 330);
      })();
    }
    function reset() {
      if (busy) return;
      inS = []; outS = []; next = 1; costs = []; came = [];
      for (var i = 0; i < 4; i++) { var v = next++; inS.push({ id: 'e' + v, v: v }); costs.push({ c: 1, push: true }); }
      render();
      say('1, 2, 3 and 4 were pushed, each for one stack operation. The oldest element, 1, is at the bottom of <b>in</b>, where a stack cannot reach it. Press <b>poll</b>.');
    }
    var tsRow = k.tools(k.button('push', push, 'primary'), k.button('poll', poll, 'primary'), k.button('Reset', reset));
    k.explain('push / poll', '<b>push</b> adds to the <b>in</b> stack: 1 stack operation. <b>poll</b> takes from the <b>out</b> stack; only when out is empty does it first pour all of in into out, which reverses the order. That one poll costs many operations, but each element is poured only once. Over its whole life an element costs 4 stack operations for 2 queue operations, so the average stays near 2.', tsRow);
    body.appendChild(tsRow);
    body.appendChild(k.stage(svg));
    body.appendChild(k.label('stack operations used by each queue operation (last 14): + is a push, − is a poll'));
    body.appendChild(k.stage(chart));
    body.appendChild(vars.el);
    body.appendChild(note);
    body.appendChild(k.legend([['frontier', 'push: always 1'], ['done', 'poll without a pour: 1'], ['compare', 'poll that had to pour'], ['path', 'average so far (dashed line)']]));
    reset();
  });

  /* ============================================================
     9. The call stack of a recursive method
     ============================================================ */
  DSA.viz('p09-calls', function (body, k) {
    var N = 4, LIMIT = 8;
    var svg = k.s('svg', { viewBox: '0 0 300 296', role: 'img', 'aria-label': 'call stack frames', style: { maxWidth: '360px' } });
    var bottom = 272, H = 22, GAP = 3;
    svg.appendChild(bin(k, 56, 70, bottom, 188));
    var limY = bottom - 4 - LIMIT * (H + GAP) + GAP / 2 - 1;
    svg.appendChild(k.s('line', { x1: 30, x2: 270, y1: limY, y2: limY, class: 'p09-limit' }));
    svg.appendChild(k.s('text', { x: 150, y: 12, class: 'p09-tag', style: { fill: 'var(--v-bad)' }, text: 'stack limit: ' + LIMIT + ' frames in this toy' }));
    svg.appendChild(T(k, 150, 289, 'each box is one frame: one unfinished call', 12));
    var layer = k.s('g'); svg.appendChild(layer);
    var sc = scene(k, layer), vars = k.vars();
    var code = k.code([
      'int sum(int n) {',
      '  if (n == 0) return 0;',
      '  return n + sum(n - 1);',
      '}'
    ].join('\n'));
    function build() {
      var f = [], st = [{ id: 'main', label: 'main()', s: 'frontier' }], deep = 1;
      function snap(o) { o.st = st.map(function (x) { return { id: x.id, label: x.label, s: x.s }; }); deep = Math.max(deep, st.length); o.deep = deep; f.push(o); }
      st[0].s = 'active';
      snap({ line: null, note: '<code>main()</code> is running. It has one frame on the stack: a block of memory for its local variables and the place to continue from.' });
      for (var n = N; n >= 0; n--) {
        var caller = st[st.length - 1];
        caller.s = 'frontier';
        if (caller.id !== 'main') caller.label = 'sum(' + (n + 1) + '): ' + (n + 1) + ' + ?';
        if (st.length >= LIMIT) {
          st.push({ id: 'f' + n, label: 'sum(' + n + ')', s: 'bad' });
          snap({ line: 1, over: true, note: 'The call to <code>sum(' + n + ')</code> needs frame number ' + st.length + ', but the stack only has room for ' + LIMIT + '. The JVM throws <b>StackOverflowError</b>. A real thread has room for roughly 10,000 to 20,000 frames like these, so the same thing happens at <code>sum(100000)</code>.' });
          return f;
        }
        st.push({ id: 'f' + n, label: 'sum(' + n + ')', s: 'active' });
        snap({ line: n === 0 ? 2 : 3, note: n === 0
          ? '<code>sum(0)</code> gets a frame too. It hits the base case, so it can return 0 without calling anything. The stack is at its deepest: ' + st.length + ' frames.'
          : (caller.id === 'main' ? '<code>main()</code> calls' : '<code>sum(' + (n + 1) + ')</code> needs <code>sum(' + n + ')</code> before it can add, so it calls') + ' <code>sum(' + n + ')</code>. A new frame is pushed. The caller\'s frame stays underneath and remembers that n = ' + (caller.id === 'main' ? 'nothing yet' : (n + 1)) + '.' });
      }
      var ret = 0;
      for (n = 0; n <= N; n++) {
        st.pop();
        var top = st[st.length - 1], val = ret;
        top.s = 'active';
        if (top.id === 'main') {
          top.label = 'main(): got ' + val;
          snap({ line: null, fin: true, note: 'The last <code>sum</code> frame is popped and <code>main()</code> receives <b>' + val + '</b>. The stack is back to one frame. It grew to ' + deep + ' frames on the way: depth n + 2.' });
        } else {
          ret = (n + 1) + val;
          top.label = 'sum(' + (n + 1) + '): ' + (n + 1) + ' + ' + val + ' = ' + ret;
          snap({ line: 3, note: '<code>sum(' + n + ')</code> returns ' + val + ' and its frame is popped. <code>sum(' + (n + 1) + ')</code> is on top again and continues from where it stopped: ' + (n + 1) + ' + ' + val + ' = <b>' + ret + '</b>.' });
        }
      }
      return f;
    }
    function draw(fr) {
      sc.set(fr.st.map(function (x, i) {
        return { id: x.id, label: x.label, x: 150, y: slotY(bottom, H, GAP, i), w: 172, h: H, fs: 12.5, st: fr.fin ? 'done' : x.s, fy: 30, ty: 30 };
      }));
      vars.set({ n: N, 'frames on the stack': fr.st.length, 'deepest so far': fr.deep, status: fr.over ? 'StackOverflowError' : fr.fin ? 'finished' : 'running' });
      code.line(fr.line);
    }
    var slider = k.slider({ label: 'call sum(n) with n =', name: 'n', min: 1, max: 9, value: N, on: function (v) { N = v; player.set(build()); },
      help: 'The argument of the first call. Each call waits for sum(n − 1), so with main() there are n + 2 frames at the deepest point. This toy stack holds 8, so from n = 7 it overflows. Real Java throws StackOverflowError the same way, only thousands of frames deeper.' });
    body.appendChild(k.tools(slider));
    body.appendChild(k.split(k.stage(svg), k.h('div', code.el, vars.el)));
    body.appendChild(k.legend([['active', 'running now'], ['frontier', 'paused, waiting for a call to return'], ['bad', 'does not fit']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1300 });
  });
})();
