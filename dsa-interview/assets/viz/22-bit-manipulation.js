/* Widgets for pages/22-bit-manipulation.html
   p22-twos     an 8-bit number you toggle; signed and unsigned readings; flip, add 1, negate
   p22-shift    <<, >> and >>> side by side with a shift-amount slider
   p22-tricks   x & (x - 1) and x & -x on a number you toggle, zone by zone
   p22-kern     Kernighan's popcount loop played on your number, with the code
   p22-xor      fold numbers into an accumulator in any order and watch pairs cancel
   p22-adder    adding with XOR and AND only (sum without carry, then the carries)
   p22-subsets  a mask as a set, and the (s - 1) & mask loop that lists its subsets
   p22-perm     Unix permission bits: set, clear, toggle and test with masks
   p22-cidr     an IPv4 address, a prefix length slider, and the mask test
   p22-varint   a number cut into 7-bit groups with continuation bits (optional zigzag) */

(function () {
  if (document.getElementById('p22-style')) return;
  var st = document.createElement('style');
  st.id = 'p22-style';
  st.textContent =
    '.p22-rows{display:grid;gap:6px;max-width:500px;margin:0 auto}' +
    '.p22-row{display:grid;grid-template-columns:var(--lw,74px) repeat(var(--n,8),minmax(0,1fr));gap:3px;align-items:center}' +
    '.p22-row .lab{font:650 .8rem var(--mono);color:var(--text);line-height:1.2;overflow-wrap:anywhere;padding-right:4px;min-width:0}' +
    '.p22-row .lab small{display:block;font-weight:500;color:var(--text-soft);font-size:.74rem}' +
    '.p22-b{height:34px;display:flex;align-items:center;justify-content:center;border-radius:8px;font:700 .95rem var(--mono);min-width:0;padding:0;margin:0;' +
      'background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));border:1.5px solid var(--l,var(--v-idle-line));transition:background .25s,color .25s,border-color .25s,opacity .25s,transform .15s}' +
    'button.p22-b{cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    'button.p22-b:hover{transform:translateY(-2px)}' +
    'button.p22-b:focus-visible{outline:2px solid var(--accent);outline-offset:2px}' +
    '.p22-b.s-dim{opacity:.32}' +
    '.p22-b.flip{box-shadow:0 0 0 3px color-mix(in srgb,var(--v-compare) 55%,transparent)}' +
    '.p22-b.gapl,.p22-hd.gapl{margin-left:5px}' +
    '.p22-hd{font:600 .68rem var(--mono);color:var(--text-soft);text-align:center;min-width:0;white-space:nowrap}' +
    '.p22-span{font:650 .72rem var(--sans);color:var(--text-soft);text-align:center;border-bottom:2px solid var(--border-strong,var(--border));padding-bottom:2px;min-width:0}' +
    '.p22-chips{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0}' +
    '.p22-chip{font:600 .78rem var(--mono);padding:3px 9px;border-radius:99px;background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));border:1.5px solid var(--l,var(--v-idle-line))}' +
    '.p22-pick{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}' +
    '.p22-pick .viz-btn{font-family:var(--mono);min-width:44px}' +
    '.p22-pick .viz-btn:disabled{opacity:.4;text-decoration:line-through}' +
    '@media (max-width:480px){.p22-row{--lw:62px}.p22-b{height:31px;font-size:.88rem;border-radius:7px}.p22-hd{font-size:.6rem}}' +
    '@media (prefers-reduced-motion: reduce){.p22-b{transition:none}}';
  document.head.appendChild(st);
})();

/* ---------- shared: rows of bit cells ----------
   P22.rows(k, { n, group, lw }) -> { el, head(labels, name), spans([[text, width]...]), row(name, click) }
   row.set(value | null, cls(pos, bit) -> 'active' | ..., subText, txt(pos, bit) -> string)
   pos is the bit position: 0 is the rightmost cell.                                          */
var P22 = (function () {
  function rows(k, o) {
    var n = o.n || 8, style = { '--n': n };
    if (o.lw) style['--lw'] = o.lw + 'px';
    var el = k.h('div', { class: 'p22-rows', style: style });
    function gap(i) { return o.group && i > 0 && (n - i) % o.group === 0 ? ' gapl' : ''; }
    return {
      el: el,
      head: function (labels, name) {
        var r = k.h('div', { class: 'p22-row' }, k.h('div', { class: 'p22-hd', style: { textAlign: 'left' }, text: name || '' }),
          labels.map(function (t, i) { return k.h('div', { class: 'p22-hd' + gap(i), text: t }); }));
        el.appendChild(r); return r;
      },
      spans: function (list) {
        var r = k.h('div', { class: 'p22-row' }, k.h('div'), list.map(function (p, i) {
          return k.h('div', { class: 'p22-span' + (i ? ' gapl' : ''), style: { gridColumn: 'span ' + p[1] }, text: p[0] });
        }));
        el.appendChild(r); return r;
      },
      row: function (name, click) {
        var nm = k.h('span', { text: name }), sub = k.h('small'), cells = [];
        var r = k.h('div', { class: 'p22-row' }, k.h('div', { class: 'lab' }, nm, sub));
        for (var i = 0; i < n; i++) (function (i) {
          var pos = n - 1 - i;
          var c = click ? k.h('button', { type: 'button', class: 'p22-b' + gap(i), 'aria-label': name + ', bit ' + pos, onclick: function () { click(pos); } })
                        : k.h('div', { class: 'p22-b' + gap(i) });
          cells.push(c); r.appendChild(c);
        })(i);
        el.appendChild(r);
        return {
          el: r,
          name: function (t) { nm.textContent = t; },
          set: function (v, cls, subText, txt) {
            for (var i = 0; i < n; i++) {
              var pos = n - 1 - i, c = cells[i];
              var bit = v == null ? null : Math.floor(v / Math.pow(2, pos)) % 2;
              var stt = v == null ? 'dim' : (cls ? cls(pos, bit) : (bit ? 'active' : null));
              var t = v == null ? '' : (txt ? txt(pos, bit) : String(bit));
              if (c.textContent !== t) c.textContent = t;
              c.className = 'p22-b' + gap(i) + (stt ? ' ' + String(stt).split(/\s+/).map(function (x) { return x === 'flip' ? 'flip' : 's-' + x; }).join(' ') : '');
            }
            sub.textContent = subText == null ? '' : subText;
          }
        };
      }
    };
  }
  function bin(u, n) { var s = ''; for (var p = (n || 8) - 1; p >= 0; p--) s += Math.floor(u / Math.pow(2, p)) % 2; return s; }
  function s8(u) { return u > 127 ? u - 256 : u; }
  function neg(v) { return v < 0 ? '−' + (-v) : String(v); }
  function low(u) { if (!u) return -1; var p = 0; while (!((u >> p) & 1)) p++; return p; }
  function pop(u) { var c = 0; while (u) { u &= u - 1; c++; } return c; }
  function note(k) { var el = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div')); el.say = function (html) { el.firstChild.innerHTML = html; }; return el; }
  function one(k, str, min, max) { var a = k.ints(str, { min: min, max: max, minLen: 1, maxLen: 1 }); return a ? a[0] : null; }
  return { rows: rows, bin: bin, s8: s8, neg: neg, low: low, pop: pop, note: note, one: one };
})();

/* ---------- 1. Two's complement: one byte, two readings ---------- */
DSA.viz('p22-twos', function (body, k) {
  var u = 5, msg = null;
  var R = P22.rows(k, { n: 8, group: 4 });
  R.head(['−128', '64', '32', '16', '8', '4', '2', '1'], 'worth');
  var row = R.row('x', function (pos) { u ^= (1 << pos); msg = null; render(); });
  var vars = k.vars(), note = P22.note(k);
  var s8 = P22.s8, neg = P22.neg, bin = P22.bin;

  function sumText(v) {
    var parts = [];
    for (var p = 7; p >= 0; p--) if ((v >> p) & 1) parts.push(p === 7 ? '−128' : String(1 << p));
    return parts.length ? parts.join(' + ') : '0';
  }
  function render() {
    var s = s8(u);
    row.set(u, function (pos, bit) { return bit ? (pos === 7 ? 'compare' : 'active') : null; }, '= ' + neg(s));
    vars.set({ 'read as signed': neg(s), 'read as unsigned': u, 'hex': '0x' + (u < 16 ? '0' : '') + u.toString(16).toUpperCase() });
    field.input.value = s; field.bad(false);
    var base = 'Add up the worth of every 1: ' + sumText(u) + ' = <b>' + neg(s) + '</b>. ' +
      (u > 127 ? 'The top bit is on. It is worth −128, and the other seven bits can add back at most 127, so the number is negative.'
               : 'The top bit is off, so the signed and the unsigned reading agree.');
    note.say(msg ? msg + ' ' + base : base);
  }
  function act(fn) { return function () { var before = u; msg = fn(before); render(); }; }
  var field = k.input({ label: 'x (−128 to 127)', name: 'x', value: 5, width: 110,
    help: 'Type a signed value and see its 8 bits. Type −1 and every bit is 1; type −128 and only the top bit is.', on: function (v) {
    var x = P22.one(k, v, -128, 127); field.bad(x == null); if (x == null) return; u = x & 255; msg = null; render();
  } });
  var opRow = k.tools(
    k.button('Flip every bit (~x)', act(function (b) {
      u = (~b) & 255;
      return 'Flipped: ' + bin(b) + ' became ' + bin(u) + ', so ' + neg(s8(b)) + ' became ' + neg(s8(u)) + '. A number plus its flip is always 11111111, which is −1. So <code>~x</code> is always −x − 1.';
    })),
    k.button('Add 1', act(function (b) {
      u = (b + 1) & 255;
      if (b === 127) return '01111111 + 1 carries into the top bit: 127 + 1 gives −128. This is <b>overflow</b>: the value wrapped round to the other end of the range.';
      if (b === 255) return '11111111 + 1 carries through every bit and the last carry falls off the left end. −1 + 1 = 0 came out of plain binary addition, with no rule for negatives.';
      return neg(s8(b)) + ' + 1 = ' + neg(s8(u)) + ', by plain binary addition.';
    })),
    k.button('Negate (−x)', act(function (b) {
      var f = (~b) & 255; u = (f + 1) & 255;
      if (b === 128) return 'Flip 10000000 to get 01111111, add 1, and you are back at 10000000. −128 has no positive partner in 8 bits (the largest is 127), so negating it returns −128. <code>Integer.MIN_VALUE</code> does the same with 32 bits.';
      return 'Negate in two moves. Flip every bit: ' + bin(b) + ' → ' + bin(f) + ' (' + neg(s8(f)) + '). Add 1: ' + bin(u) + ' (' + neg(s8(u)) + ').';
    }), 'primary'));
  k.explain('Operation buttons', '<b>Flip every bit</b> turns 5 into −6, because x plus its flip is always all ones, which is −1. <b>Add 1</b> is plain binary addition; on 127 it carries into the top bit and gives −128 (overflow). <b>Negate</b> is flip then add 1; on −128 it gives −128 back, because +128 does not fit in 8 bits.', opRow);
  k.explain('Tap a bit', 'Flips that one bit. The top bit is worth −128, not +128, so turning it on makes the number negative; every other bit adds its positive worth.');
  body.appendChild(k.tools(field));
  body.appendChild(opRow);
  body.appendChild(k.stage(R.el, vars.el));
  body.appendChild(k.legend([['active', 'a 1 with positive worth'], ['compare', 'the sign bit: worth −128']]));
  body.appendChild(note);
  render();
});

/* ---------- 2. The three shifts side by side ---------- */
DSA.viz('p22-shift', function (body, k) {
  var u = 0xA4, n = 2;
  var R = P22.rows(k, { n: 8, group: 4, lw: 78 });
  R.head(['7', '6', '5', '4', '3', '2', '1', '0'], 'bit');
  var rx = R.row('x', function (pos) { u ^= (1 << pos); render(); });
  var rl = R.row('x << n'), ra = R.row('x >> n'), rz = R.row('x >>> n');
  var note = P22.note(k), s8 = P22.s8, neg = P22.neg;

  function render() {
    var s = s8(u), sign = u >> 7;
    var left = (u << n) & 255, ar = (s >> n) & 255, lg = u >>> n;
    rx.set(u, null, '= ' + neg(s));
    rl.name('x << ' + n); ra.name('x >> ' + n); rz.name('x >>> ' + n);
    rl.set(left, function (pos, bit) { return pos < n ? 'frontier' : (bit ? 'active' : null); }, '= ' + neg(s8(left)));
    ra.set(ar, function (pos, bit) { return pos > 7 - n ? 'compare' : (bit ? 'active' : null); }, '= ' + neg(s8(ar)));
    rz.set(lg, function (pos, bit) { return pos > 7 - n ? 'frontier' : (bit ? 'active' : null); }, '= ' + neg(s8(lg)));
    if (n === 0) { note.say('A shift by 0 changes nothing. Move the slider, or click the bits of x.'); return; }
    var p2 = 1 << n, exact = s * p2, wrapped = exact !== s8(left);
    note.say('<b>&lt;&lt; ' + n + '</b> moves every bit ' + n + ' place' + (n > 1 ? 's' : '') + ' left and fills with zeros. That is × ' + p2 + ': ' + neg(s) + ' × ' + p2 + ' = ' + neg(exact) +
      (wrapped ? ', but only 8 bits are kept here, so it wraps to ' + neg(s8(left)) + '. ' : '. ') +
      '<b>&gt;&gt; ' + n + '</b> fills the left with copies of the sign bit (' + sign + '): ' + neg(s8(ar)) + ', which is ' + neg(s) + ' ÷ ' + p2 + ' rounded down. ' +
      '<b>&gt;&gt;&gt; ' + n + '</b> fills with zeros: ' + neg(s8(lg)) + '. ' +
      (sign ? 'x is negative, so the two right shifts disagree: the zero fill gives a positive number that is not a division of x.' : 'x is not negative, so both right shifts give the same answer.'));
  }
  body.appendChild(k.tools(k.slider({ label: 'shift amount n =', name: 'Shift amount n', min: 0, max: 7, value: n, width: 170,
    help: 'How many places every bit moves. Each step of <code>&lt;&lt;</code> doubles x and each step of <code>&gt;&gt;</code> halves it, rounded down. Bits pushed past the edge are lost, so with 8 bits a big left shift wraps to a wrong value.', on: function (v) { n = v; render(); } })));
  k.explain('Tap a bit of x', 'Flips that bit of x; the three rows below follow. Turn bit 7 on and x is negative: <code>&gt;&gt;</code> copies that 1 in from the left and stays a division, while <code>&gt;&gt;&gt;</code> brings in zeros and gives a positive number.');
  body.appendChild(k.stage(R.el));
  body.appendChild(k.legend([['active', 'a 1 that came from x'], ['compare', 'copy of the sign bit'], ['frontier', 'zero shifted in']]));
  body.appendChild(note);
  render();
});

/* ---------- 3. x & (x - 1) and x & -x, zone by zone ---------- */
DSA.viz('p22-tricks', function (body, k) {
  var u = 0xB4, mode = 'clear';
  var R = P22.rows(k, { n: 8, group: 4, lw: 100 });
  R.head(['7', '6', '5', '4', '3', '2', '1', '0'], 'bit');
  var rx = R.row('x', function (pos) { u ^= (1 << pos); render(); });
  var ro = R.row('x − 1'), rr = R.row('AND');
  var vars = k.vars(), note = P22.note(k), bin = P22.bin;

  function zone(L) { return function (pos, bit) { return pos === L ? 'compare' : (pos < L ? 'frontier' : (bit ? 'active' : null)); }; }
  function render() {
    var L = P22.low(u), other = mode === 'clear' ? (u + 255) & 255 : (256 - u) & 255, res = u & other;
    rx.set(u, zone(L), bin(u));
    ro.name(mode === 'clear' ? 'x − 1' : '−x');
    rr.name(mode === 'clear' ? 'x & (x − 1)' : 'x & −x');
    ro.set(other, L < 0 ? null : zone(L), bin(other));
    rr.set(res, function (pos, bit) { return bit ? 'done' : (pos === L && mode === 'clear' ? 'compare dim' : null); }, bin(res));
    var pc = P22.pop(u);
    vars.set({ 'lowest 1 of x': L < 0 ? 'none' : 'position ' + L, 'result': res, 'exactly one 1 in x (power of two)?': pc === 1 ? 'yes' : 'no' });
    if (L < 0) {
      note.say(mode === 'clear'
        ? 'x is 0, so there is no 1 to clear. 0 − 1 is all ones (−1), and 0 AND anything is 0. This is why the power-of-two test also needs <code>x &gt; 0</code>.'
        : 'x is 0. −0 is 0, so the result is 0: there is no lowest 1 to keep.');
      return;
    }
    var below = L === 0 ? 'There are no bits below it.' : 'Below it sit ' + L + ' zero' + (L > 1 ? 's' : '') + ' (blue).';
    if (mode === 'clear') {
      note.say('The lowest 1 of x is at position ' + L + ' (amber). ' + below + ' Subtracting 1 has to borrow from that 1: it becomes 0' + (L ? ' and the zeros below it become 1s' : '') +
        '. Every bit above position ' + L + ' is the same in both rows. AND keeps a 1 only where both rows have one, so the result is x with its lowest 1 removed: <b>' + bin(res) + '</b>.' +
        (pc === 1 ? ' x had a single 1, so nothing is left. That is the power-of-two test.' : ''));
    } else {
      note.say('The lowest 1 of x is at position ' + L + ' (amber). ' + below + ' −x is "flip every bit, then add 1". After the flip the amber bit is 0 and the bits below it are 1s. Adding 1 carries through those 1s and stops at the amber position, which turns back into 1. ' +
        'Above it, every bit of −x is still the opposite of x. So the two rows share exactly one 1, and AND keeps only that: <b>' + bin(res) + '</b> = ' + res + '.');
    }
  }
  body.appendChild(k.tools(k.seg([['clear', 'x & (x − 1): clear the lowest 1'], ['iso', 'x & −x: keep only the lowest 1']], mode, function (v) { mode = v; render(); }, { name: 'Trick',
    help: 'Both tricks AND x with a second row that differs from x only from the lowest 1 down. <b>x &amp; (x − 1)</b> removes the lowest 1; if nothing is left, x was a power of two. <b>x &amp; −x</b> keeps only the lowest 1, so 180 (10110100) gives 4.' })));
  k.explain('Tap a bit of x', 'Flips that bit of x. Turn on a bit below the amber one and it becomes the new lowest 1: the blue zone below it shrinks, and the result moves with it.');
  body.appendChild(k.stage(R.el, vars.el));
  body.appendChild(k.legend([['compare', 'the lowest 1 of x'], ['frontier', 'the positions below it'], ['active', 'higher 1s'], ['done', 'a 1 in the result']]));
  body.appendChild(note);
  render();
});

/* ---------- 4. Kernighan's loop, played ---------- */
DSA.viz('p22-kern', function (body, k) {
  var start = 180;
  var R = P22.rows(k, { n: 8, group: 4, lw: 70 });
  R.head(['7', '6', '5', '4', '3', '2', '1', '0'], 'bit');
  var rn = R.row('n'), rm = R.row('n − 1'), ra = R.row('AND');
  var vars = k.vars(), bin = P22.bin;
  var code = k.code([
    'int count = 0;',
    'while (n != 0) {',
    '    n &= n - 1;    // drop the lowest 1',
    '    count++;',
    '}',
    'return count;'
  ].join('\n'));

  function build() {
    var f = [], n = start, count = 0, ones = P22.pop(n);
    f.push({ line: 1, n: n, count: 0, note: 'n = ' + n + ' is <b>' + bin(n) + '</b> in binary. Each pass of the loop will remove exactly one 1, so the number of passes is the number of 1s.' });
    if (n === 0) f.push({ line: 2, n: 0, count: 0, note: 'n is 0, so the loop condition fails straight away and the body never runs.' });
    while (n !== 0) {
      var L = P22.low(n), m = n - 1, r = n & m;
      f.push({ line: 3, n: n, m: m, r: r, L: L, count: count,
        note: 'Pass ' + (count + 1) + '. The lowest 1 of n is at position ' + L + '. n − 1 turns it off' + (L ? ' and turns on the ' + L + ' zero' + (L > 1 ? 's' : '') + ' below it' : '') +
          '. AND keeps what the two rows share: everything above position ' + L + '. n becomes <b>' + bin(r) + '</b>.' });
      n = r; count++;
      f.push({ line: 4, n: n, count: count, note: 'One 1 removed, so count is now <b>' + count + '</b>. n is ' + (n ? bin(n) + ', which is not 0: go round again.' : '0: the loop stops.') });
    }
    f.push({ line: 6, n: 0, count: count, fin: true, note: 'Returned <b>' + count + '</b>. The loop ran ' + count + ' time' + (count === 1 ? '' : 's') + ', once per 1 bit. Testing every position instead would take 8 steps here, and 32 for a Java <code>int</code>, whatever the value.' });
    return f;
  }
  function draw(fr) {
    var L = fr.L;
    function zone(pos, bit) { return pos === L ? 'compare' : (pos < L ? 'frontier' : (bit ? 'active' : null)); }
    rn.set(fr.n, fr.m != null ? zone : function (pos, bit) { return bit ? (fr.fin ? 'done' : 'active') : null; }, '= ' + fr.n);
    rm.set(fr.m == null ? null : fr.m, zone, fr.m == null ? '' : '= ' + fr.m);
    ra.set(fr.r == null ? null : fr.r, function (pos, bit) { return bit ? 'done' : (pos === L ? 'compare dim' : null); }, fr.r == null ? '' : '= ' + fr.r);
    vars.set({ count: fr.count, n: fr.n, '1s still in n': P22.pop(fr.n) });
    code.line(fr.line);
  }
  var field = k.input({ label: 'n (0 to 255)', name: 'n', value: start, width: 110,
    help: 'The number whose 1 bits are counted. The loop runs once per 1 bit, not once per position: 64 (a single 1) takes 1 pass, 255 (all ones) takes 8, and 0 takes none.', on: function (v) {
    var x = P22.one(k, v, 0, 255); field.bad(x == null); if (x == null) return; start = x; player.set(build());
  } });
  body.appendChild(k.tools(field));
  body.appendChild(k.split(k.stage(R.el, vars.el), code.el));
  body.appendChild(k.legend([['compare', 'the lowest 1'], ['frontier', 'positions below it'], ['done', 'what survives the AND']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1500 });
});

/* ---------- 5. XOR: fold numbers in, in any order ---------- */
DSA.viz('p22-xor', function (body, k) {
  var nums = [5, 3, 5, 9, 3], used, acc, tally, lastX, lastBefore, order;
  var R = P22.rows(k, { n: 8, group: 4, lw: 84 });
  R.head(['7', '6', '5', '4', '3', '2', '1', '0'], 'bit');
  var rb = R.row('acc before'), rxr = R.row('^ number'), ra = R.row('acc after'), rt = R.row('1s seen');
  var picks = k.h('div', { class: 'p22-pick' }), vars = k.vars(), note = P22.note(k), bin = P22.bin;

  function reset() { used = nums.map(function () { return false; }); acc = 0; tally = [0, 0, 0, 0, 0, 0, 0, 0]; lastX = null; lastBefore = 0; order = []; }
  function fold(i) {
    if (used[i]) return;
    used[i] = true; lastBefore = acc; lastX = nums[i]; acc ^= nums[i]; order.push(nums[i]);
    for (var p = 0; p < 8; p++) if ((nums[i] >> p) & 1) tally[p]++;
  }
  function render() {
    picks.textContent = '';
    nums.forEach(function (v, i) {
      var b = k.button(String(v), function () { fold(i); render(); });
      b.disabled = used[i]; b.setAttribute('aria-label', 'fold in ' + v);
      picks.appendChild(b);
    });
    var left = used.filter(function (x) { return !x; }).length;
    rb.set(lastX == null ? null : lastBefore, null, lastX == null ? '' : '= ' + lastBefore);
    rxr.name(lastX == null ? '^ number' : '^ ' + lastX);
    rxr.set(lastX, function (pos, bit) { return bit ? 'compare' : null; }, lastX == null ? '' : bin(lastX));
    ra.set(acc, function (pos, bit) { return (bit ? 'active' : '') + (lastX != null && ((lastX >> pos) & 1) ? ' flip' : ''); }, '= ' + acc);
    var tv = 0; for (var p = 0; p < 8; p++) if (tally[p]) tv += Math.pow(2, p);
    rt.set(order.length ? 255 : null, function (pos) { return tally[pos] === 0 ? null : (tally[pos] % 2 ? 'active' : 'done'); }, 'per column', function (pos) { return String(tally[pos]); });
    vars.set({ acc: acc, 'folded in': order.length ? order.join(' ^ ') : 'nothing yet', 'still to go': left });
    if (lastX == null) { note.say('acc starts at 0. Click the numbers in any order you like. Each click does <code>acc ^= number</code>. Try a pair one after the other, then try them far apart.'); return; }
    var flips = []; for (p = 7; p >= 0; p--) if ((lastX >> p) & 1) flips.push(p);
    var msg = lastBefore + ' ^ ' + lastX + ' = <b>' + acc + '</b>. ' + (flips.length ? lastX + ' has 1s at position' + (flips.length > 1 ? 's ' : ' ') + flips.join(', ') + ', so exactly ' + (flips.length > 1 ? 'those columns' : 'that column') + ' of acc flipped (ringed).' : 'XOR with 0 flips nothing.');
    if (!left) {
      var cnt = {}; nums.forEach(function (v) { cnt[v] = (cnt[v] || 0) + 1; });
      var odd = Object.keys(cnt).filter(function (v) { return cnt[v] % 2; });
      msg += ' All ' + nums.length + ' numbers are in. A column that saw an even number of 1s (green) was flipped back to where it started. What is left is the XOR of the values that appeared an odd number of times: ' +
        (odd.length ? odd.join(' ^ ') + ' = <b>' + acc + '</b>.' : 'none, so acc is <b>0</b>.') + ' Press Start again and use a different order: the end result cannot change.';
    }
    note.say(msg);
  }
  var field = k.input({ label: 'numbers (2 to 9 of them, 0 to 255)', name: 'Numbers', value: nums.join(' '), width: 220,
    help: 'Your own list. Values that appear twice cancel, so acc ends as the XOR of the values that appear an odd number of times. Give every value a partner but one, and acc ends as that lonely value.', on: function (v) {
    var a = k.ints(v, { min: 0, max: 255, minLen: 2, maxLen: 9 }); field.bad(!a); if (a) { nums = a; reset(); render(); }
  } });
  body.appendChild(k.tools(field,
    k.button('Start again', function () { reset(); render(); }, null, 'Sets acc back to 0 and makes every number tappable again, so you can fold them in a different order. The final acc is always the same, because XOR does not care about order.')));
  k.explain('Tap a number', 'Folds it in: <code>acc ^= number</code>. Only the columns where the number has a 1 flip (ringed). Fold in a second copy of the same value and those same columns flip back, which is why pairs cancel.');
  body.appendChild(picks);
  body.appendChild(k.stage(R.el, vars.el));
  body.appendChild(k.legend([['compare', 'a 1 in the number: flips that column'], ['active', 'column holds a 1 (odd count)'], ['done', 'even count: cancelled']]));
  body.appendChild(note);
  reset(); render();
});

/* ---------- 6. Adding with XOR and AND only ---------- */
DSA.viz('p22-adder', function (body, k) {
  var A = 11, B = 6;
  var R = P22.rows(k, { n: 8, group: 4, lw: 86 });
  R.head(['7', '6', '5', '4', '3', '2', '1', '0'], 'bit');
  var ra = R.row('a'), rb = R.row('b'), rs = R.row('a ^ b'), rc = R.row('(a & b) << 1');
  var vars = k.vars(), s8 = P22.s8, neg = P22.neg, bin = P22.bin;
  var code = k.code([
    'while (b != 0) {',
    '    int carry = (a & b) << 1;',
    '    a = a ^ b;   // add, ignore carries',
    '    b = carry;   // add these next round',
    '}',
    'return a;'
  ].join('\n'));

  function build() {
    var f = [], a = A & 255, b = B & 255, round = 0;
    f.push({ line: 1, a: a, b: b, round: 0, note: 'Add ' + neg(A) + ' and ' + neg(B) + ' without <code>+</code>. In one column, 1 + 1 is "0, carry 1". XOR gives the 0. AND finds the columns that need a carry.' });
    while (b !== 0 && round < 9) {
      round++;
      var both = a & b, carry = (both << 1) & 255, sum = a ^ b;
      var cols = []; for (var p = 7; p >= 0; p--) if ((both >> p) & 1) cols.push(p);
      f.push({ line: [2, 3], a: a, b: b, sum: sum, carry: carry, both: both, round: round,
        note: 'Round ' + round + '. <code>a ^ b</code> adds each column on its own and ignores carries: <b>' + bin(sum) + '</b>. ' +
          (cols.length ? 'Both rows have a 1 at position' + (cols.length > 1 ? 's ' : ' ') + cols.join(', ') + ' (amber). Each of those makes a carry into the column to its left, so shift them left by one: <b>' + bin(carry) + '</b>.' +
            (((both << 1) > 255) ? ' The carry out of bit 7 falls off the end, as it does in a real 8-bit register.' : '')
          : 'No column has two 1s, so there are no carries at all.') });
      a = sum; b = carry;
      f.push({ line: 4, a: a, b: b, round: round, note: 'Now a holds the partial sum and b holds the carries still to add. b is ' + (b ? bin(b) + ', not 0: add them the same way.' : '0: nothing is left to add.') });
    }
    var exact = A + B, got = s8(a);
    f.push({ line: 6, a: a, b: 0, round: round, fin: true, note: 'Done after ' + round + ' round' + (round === 1 ? '' : 's') + ': ' + neg(A) + ' + ' + neg(B) + ' = <b>' + neg(got) + '</b>.' +
      (exact !== got ? ' The true sum ' + neg(exact) + ' does not fit in 8 bits, so it wrapped, the same way <code>int</code> overflow wraps in Java.' : '') +
      ' Negative inputs needed no special case: two\'s complement makes the same circuit work for them.' });
    return f;
  }
  function draw(fr) {
    var both = fr.both || 0, show = fr.sum != null;
    function ab(pos, bit) { return show && ((both >> pos) & 1) ? 'compare' : (bit ? (fr.fin ? 'done' : 'active') : null); }
    ra.set(fr.a, ab, '= ' + neg(s8(fr.a)));
    rb.set(fr.b, fr.fin ? null : ab, '= ' + neg(s8(fr.b)));
    rs.set(show ? fr.sum : null, function (pos, bit) { return bit ? 'frontier' : null; }, show ? 'no carries' : '');
    rc.set(show ? fr.carry : null, function (pos, bit) { return bit ? 'compare' : null; }, show ? 'carries' : '');
    vars.set({ round: fr.round, a: neg(s8(fr.a)), b: neg(s8(fr.b)) });
    code.line(fr.line);
  }
  function num(label, name, help, get, set) {
    var f = k.input({ label: label, name: name, help: help, value: get(), width: 100, on: function (v) {
      var x = P22.one(k, v, -128, 127); f.bad(x == null); if (x == null) return; set(x); player.set(build());
    } });
    return f;
  }
  body.appendChild(k.tools(
    num('a (−128 to 127)', 'a', 'The first number. Each round XOR adds every column and drops the carries; the rounds go on until no carry is left.', function () { return A; }, function (v) { A = v; }),
    num('b (−128 to 127)', 'b', 'The second number. Make it negative, such as 5 and −3: the same rounds give 2 with no special case, because negatives are stored in two\'s complement. 127 and 1 wrap to −128, like Java <code>int</code> overflow.', function () { return B; }, function (v) { B = v; })));
  body.appendChild(k.split(k.stage(R.el, vars.el), code.el));
  body.appendChild(k.legend([['compare', 'both have a 1: makes a carry'], ['frontier', 'sum without carries'], ['done', 'final answer']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1700 });
});

/* ---------- 7. A mask as a set, and the loop that lists its subsets ---------- */
DSA.viz('p22-subsets', function (body, k) {
  var N = 5, names = ['A', 'B', 'C', 'D', 'E'], mask = 13;
  var R = P22.rows(k, { n: N, lw: 70 });
  R.head(['E', 'D', 'C', 'B', 'A'], 'item');
  var rm = R.row('mask', function (pos) { mask ^= (1 << pos); player.set(build()); });
  var rd = R.row('s − 1'), rs = R.row('s');
  var chips = k.h('div', { class: 'p22-chips' }), vars = k.vars(), bin = P22.bin;
  var code = k.code([
    'int s = mask;',
    'while (true) {',
    '    visit(s);            // one subset',
    '    if (s == 0) break;   // empty set: last',
    '    s = (s - 1) & mask;  // next smaller',
    '}'
  ].join('\n'));
  function setOf(m) { var out = []; for (var p = 0; p < N; p++) if ((m >> p) & 1) out.push(names[p]); return '{' + out.join(', ') + '}'; }

  function build() {
    var f = [], s = mask, seen = [], kk = P22.pop(mask), total = 1 << kk;
    f.push({ line: 1, s: s, seen: [], total: total, note: 'mask = ' + bin(mask, N) + ' is the set <b>' + setOf(mask) + '</b>: ' + kk + ' item' + (kk === 1 ? '' : 's') + ', so it has 2<sup>' + kk + '</sup> = ' + total + ' subset' + (total === 1 ? '' : 's') + '. Click the mask bits to choose other items.' });
    while (true) {
      seen = seen.concat([s]);
      f.push({ line: 3, s: s, seen: seen, total: total, note: 'Subset ' + seen.length + ' of ' + total + ': <b>' + setOf(s) + '</b>, stored as s = ' + bin(s, N) + ' (' + s + ').' });
      if (s === 0) break;
      var d = s - 1, nx = d & mask, stray = d & ~mask;
      f.push({ line: 5, s: s, d: d, nx: nx, seen: seen, total: total,
        note: 's − 1 = ' + bin(d, N) + '. Subtracting 1 turns off the lowest 1 of s and turns on every bit below it' + (stray ? ', including ' + (function () { var ps = []; for (var p = N - 1; p >= 0; p--) if ((stray >> p) & 1) ps.push(names[p]); return ps.join(' and '); })() + ', which ' + (P22.pop(stray) > 1 ? 'are' : 'is') + ' not in mask (red). AND with mask removes ' + (P22.pop(stray) > 1 ? 'them' : 'it') : '. All of those are in mask, so the AND changes nothing') +
          '. Next s = <b>' + bin(nx, N) + '</b>, the largest number below ' + s + ' that uses only mask\'s bits.' });
      s = nx;
    }
    f.push({ line: 6, s: 0, seen: seen, total: total, fin: true, note: 's reached 0, the empty set, so the loop stops. It visited all ' + total + ' subsets of ' + setOf(mask) + ' once each, from the largest number to the smallest, and never looked at a bit outside mask.' });
    return f;
  }
  function draw(fr) {
    rm.set(mask, function (pos, bit) { return bit ? 'frontier' : null; }, '= ' + mask);
    rd.set(fr.d == null ? null : fr.d, function (pos, bit) { return bit ? (((mask >> pos) & 1) ? 'active' : 'bad') : null; }, fr.d == null ? '' : '= ' + fr.d);
    var cur = fr.d == null ? fr.s : fr.nx;
    rs.name(fr.d == null ? 's' : '& mask');
    rs.set(cur, function (pos, bit) { return bit ? (fr.fin ? 'done' : 'active') : null; }, '= ' + cur);
    chips.textContent = '';
    fr.seen.forEach(function (m, i) {
      chips.appendChild(k.h('span', { class: 'p22-chip ' + (i === fr.seen.length - 1 && !fr.fin ? 's-active' : 's-done'), text: setOf(m) }));
    });
    vars.set({ 'subsets visited': fr.seen.length + ' / ' + fr.total });
    code.line(fr.line);
  }
  k.explain('Tap a mask bit', 'Adds that item to the mask or removes it, and restarts the loop. Each item in the mask doubles the number of subsets: 3 items give 8, 4 give 16. Items outside the mask never appear, because the AND removes them (red).');
  body.appendChild(k.split(k.stage(R.el, vars.el, chips), code.el));
  body.appendChild(k.legend([['frontier', 'item is in mask'], ['active', 'item is in the current subset'], ['bad', 'bit outside mask, removed by the AND'], ['done', 'subset already visited']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1300 });
});

/* ---------- 8. Permission flags ---------- */
DSA.viz('p22-perm', function (body, k) {
  var mode = 492 /* 0754 */, hot = -1, msg = null;
  var R = P22.rows(k, { n: 9, group: 3, lw: 62 });
  R.spans([['owner', 3], ['group', 3], ['others', 3]]);
  R.head(['256', '128', '64', '32', '16', '8', '4', '2', '1'], 'worth');
  var row = R.row('mode', function (pos) { mode ^= (1 << pos); hot = pos; msg = null; render(); });
  var vars = k.vars(), note = P22.note(k);
  function oct(v) { return '0' + ('000' + v.toString(8)).slice(-3); }
  function str(v) { var s = ''; for (var p = 8; p >= 0; p--) s += ((v >> p) & 1) ? 'rwx'[(8 - p) % 3] : '-'; return s; }
  function render() {
    row.set(mode, function (pos, bit) { return pos === hot ? 'compare' : (bit ? 'active' : null); }, oct(mode), function (pos, bit) { return bit ? 'rwx'[(8 - pos) % 3] : '-'; });
    vars.set({ 'octal': oct(mode), 'ls -l shows': str(mode), 'as a plain int': mode });
    note.say(msg || 'Nine yes/no answers stored in one number. Each octal digit is one group of three bits: read = 4, write = 2, execute = 1, so <b>' + oct(mode) + '</b> reads as ' + str(mode) + '. Click a cell, or run one of the four mask operations above.');
  }
  function op(label, fn) { return k.button(label, function () { msg = fn(); render(); }); }
  var opRow = k.tools(
    op('Set: mode | 0020', function () { var b = mode; mode |= 16; hot = 4; return '<b>OR</b> turns a bit on and leaves the rest alone. ' + oct(b) + ' | 0020 = <b>' + oct(mode) + '</b>: the group can now write.' + (b === mode ? ' It already could, and OR is safe to repeat.' : ''); }),
    op('Clear: mode & ~0004', function () { var b = mode; mode &= ~4; hot = 2; return '<b>AND with the flipped mask</b> turns a bit off. ~0004 has a 0 only at that position, so ' + oct(b) + ' & ~0004 = <b>' + oct(mode) + '</b>: others can no longer read.'; }),
    op('Toggle: mode ^ 0100', function () { var b = mode; mode ^= 64; hot = 6; return '<b>XOR</b> flips a bit. ' + oct(b) + ' ^ 0100 = <b>' + oct(mode) + '</b>: owner execute is now ' + ((mode & 64) ? 'on' : 'off') + '. Press again and it flips back.'; }),
    op('Test: (mode & 0002) != 0', function () { hot = 1; var v = mode & 2; return '<b>AND</b> with a one-bit mask keeps only that bit. ' + oct(mode) + ' & 0002 = ' + v + ', which is ' + (v ? 'not 0, so others <b>can</b> write. Note that the value is 2, not 1.' : '0, so others <b>cannot</b> write.'); }));
  k.explain('Mask operations', 'Each changes or reads one bit and leaves the other eight alone. <b>Set</b> (OR) turns group write on. <b>Clear</b> (AND with the flipped mask) turns others read off. <b>Toggle</b> (XOR) flips owner execute each press. <b>Test</b> (AND) reads others write: the answer is 2 or 0, so compare with 0, not with 1.', opRow);
  k.explain('Tap a cell', 'Flips that one permission. The octal number and the <code>ls -l</code> string change together, because each octal digit is one group of three bits.');
  body.appendChild(opRow);
  body.appendChild(k.stage(R.el, vars.el));
  body.appendChild(note);
  render();
});

/* ---------- 9. CIDR: is this address inside the subnet? ---------- */
DSA.viz('p22-cidr', function (body, k) {
  var ip = [192, 168, 5, 130], test = [192, 168, 7, 9], P = 22;
  var R = P22.rows(k, { n: 8, group: 4, lw: 62 });
  R.head(['128', '64', '32', '16', '8', '4', '2', '1'], 'worth');
  var rr = [0, 1, 2, 3].map(function (i) { return R.row('octet ' + (i + 1)); });
  var vars = k.vars(), note = P22.note(k);
  function parse(str) {
    var m = /^\s*(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\s*$/.exec(str); if (!m) return null;
    var o = [+m[1], +m[2], +m[3], +m[4]]; return o.every(function (x) { return x <= 255; }) ? o : null;
  }
  function toInt(o) { return ((o[0] << 24) | (o[1] << 16) | (o[2] << 8) | o[3]) >>> 0; }
  function dot(u) { return [(u >>> 24) & 255, (u >>> 16) & 255, (u >>> 8) & 255, u & 255].join('.'); }
  function render() {
    var mask = P === 0 ? 0 : (0xFFFFFFFF << (32 - P)) >>> 0;
    var a = toInt(ip), net = (a & mask) >>> 0, last = (net | (~mask >>> 0)) >>> 0, t = toInt(test), tn = (t & mask) >>> 0, inside = tn === net;
    rr.forEach(function (row, i) {
      row.name(String(ip[i]));
      row.set(ip[i], function (pos) { return (i * 8 + (7 - pos)) < P ? 'active' : null; }, 'octet ' + (i + 1));
    });
    var count = Math.pow(2, 32 - P);
    vars.set({ 'mask': dot(mask), 'network = ip & mask': dot(net) + '/' + P, 'last address': dot(last), 'addresses in the block': count.toLocaleString('en-US') });
    note.say('/' + P + ' means the first <b>' + P + '</b> bit' + (P === 1 ? '' : 's') + ' (purple) name the network and the other ' + (32 - P) + ' name a machine inside it. The mask is ' + P + ' ones followed by ' + (32 - P) + ' zeros. ' +
      'Test ' + dot(t) + ': ' + dot(t) + ' & ' + dot(mask) + ' = ' + dot(tn) + ', which ' + (inside ? 'equals' : 'is not') + ' ' + dot(net) + '. So it is <b>' + (inside ? 'inside' : 'outside') + '</b> the block. One AND and one compare.');
  }
  var fT = k.input({ label: 'address to test', name: 'Address to test', value: test.join('.'), width: 150,
    help: 'Any address. It is inside the block when its first bits, the ones the mask keeps, equal the network\'s. Try 192.168.4.1 (inside at /22) and 192.168.8.1 (outside).', on: function (v) { var o = parse(v); fT.bad(!o); if (o) { test = o; render(); } } });
  body.appendChild(k.tools(k.slider({ label: 'prefix length /', name: 'Prefix length', min: 0, max: 32, value: P, width: 170,
    help: 'How many leading bits of 192.168.5.130 name the network. Each step down doubles the block. At /22 192.168.7.9 is inside; at /24 it is outside, because its third octet (7) differs from 5.', on: function (v) { P = v; render(); } }), fT));
  body.appendChild(k.stage(R.el, vars.el));
  body.appendChild(k.legend([['active', 'network bits (kept by the mask)'], ['', 'host bits (zeroed by the mask)']]));
  body.appendChild(note);
  render();
});

/* ---------- 10. Varint: 7 bits per byte plus a "more follows" bit ---------- */
DSA.viz('p22-varint', function (body, k) {
  var val = 300, zig = 'plain';
  var R = P22.rows(k, { n: 8, lw: 70 });
  R.head(['more?', '64', '32', '16', '8', '4', '2', '1'], 'worth');
  var rr = [0, 1, 2, 3, 4].map(function (i) { return R.row('byte ' + i); });
  var vars = k.vars(), note = P22.note(k);
  function hex(b) { return (b < 16 ? '0' : '') + b.toString(16).toUpperCase(); }
  function encode(u) { var out = []; do { var g = u % 128; u = Math.floor(u / 128); out.push(u ? g + 128 : g); } while (u); return out; }
  function render() {
    var u = zig === 'zig' ? (((val << 1) ^ (val >> 31)) >>> 0) : (val >>> 0);
    var bytes = encode(u), bits = u.toString(2);
    rr.forEach(function (row, i) {
      row.el.style.display = i < bytes.length ? '' : 'none';
      if (i < bytes.length) row.set(bytes[i], function (pos, bit) { return pos === 7 ? (bit ? 'compare' : 'done') : (bit ? 'active' : null); }, '0x' + hex(bytes[i]));
    });
    vars.set({ 'bytes on the wire': bytes.map(hex).join(' '), 'size': bytes.length + ' byte' + (bytes.length > 1 ? 's' : '') + ' (a fixed int: 4)', 'value encoded': u });
    var groups = []; for (var e = bits.length; e > 0; e -= 7) groups.unshift(bits.slice(Math.max(0, e - 7), e));
    var pre = zig === 'zig' ? 'Zigzag first: <code>(n &lt;&lt; 1) ^ (n &gt;&gt; 31)</code> maps ' + P22.neg(val) + ' to <b>' + u + '</b>, so small negative numbers become small positive ones. ' : (val < 0 ? P22.neg(val) + ' as a 32-bit pattern is the large unsigned number ' + u + ': all its high bits are 1s. ' : '');
    note.say(pre + u + ' in binary is ' + bits + ' (' + bits.length + ' bit' + (bits.length > 1 ? 's' : '') + '). Cut it into groups of 7 from the right: ' + groups.join(' | ') + '. The lowest group is sent first. ' +
      (bytes.length > 1 ? 'Every byte except the last has its top bit set (amber), which means "more follows". The last byte has it clear (green).' : 'It fits in one group, so the single byte has its top bit clear (green): nothing follows.') +
      (val < 0 && zig !== 'zig' ? ' Five bytes for −' + (-val) + ': worse than a fixed 4. Switch on zigzag.' : ''));
  }
  var field = k.input({ label: 'number', name: 'Number', value: val, width: 140,
    help: 'Any 32-bit integer. Every 7 bits of the value cost one byte: up to 127 fits in 1 byte, 128 needs 2, and 300 needs 2.', on: function (v) { apply(v); } });
  function apply(v) {
    var ok = /^\s*-?\d{1,10}\s*$/.test(v), x = ok ? +v : NaN;
    if (!ok || x < -2147483648 || x > (zig === 'zig' ? 2147483647 : 4294967295)) { field.bad(true); return; }
    field.bad(false); val = x; render();
  }
  function quick(x) { return k.button(String(x), function () { field.input.value = x; apply(String(x)); }); }
  body.appendChild(k.tools(field, k.seg([['plain', 'plain varint'], ['zig', 'zigzag, then varint']], zig, function (v) { zig = v; if (zig === 'zig' && val > 2147483647) field.input.value = 2147483647; apply(field.input.value); }, { name: 'Encoding',
    help: '<b>Plain varint</b> encodes the 32-bit pattern as it is, so −1 (all 32 bits set) costs 5 bytes. <b>Zigzag</b> first maps 0, −1, 1, −2 to 0, 1, 2, 3, so small negative numbers stay small: −1 becomes 1 and fits in 1 byte.' })));
  var exRow = k.h('div', { class: 'p22-pick' }, quick(1), quick(127), quick(128), quick(300), quick(-1), quick(2147483647));
  k.explain('Example numbers', '<b>127</b> and <b>128</b> sit on each side of the 1-byte limit. <b>300</b> is the classic example: bytes AC 02. <b>−1</b> shows the 5-byte cost without zigzag. <b>2147483647</b>, the largest <code>int</code>, needs 5 bytes either way.', exRow);
  body.appendChild(exRow);
  body.appendChild(k.stage(R.el, vars.el));
  body.appendChild(k.legend([['compare', 'continuation bit = 1: more bytes follow'], ['done', 'continuation bit = 0: last byte'], ['active', 'a 1 of the number itself']]));
  body.appendChild(note);
  render();
});
