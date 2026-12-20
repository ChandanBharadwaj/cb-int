/* Widgets for pages/02-two-pointers.html
   p02-pair     converging pointers on a sorted tape + one square per pair, so whole rows and
                columns of pairs can be seen going out at once
   p02-water    container with most water: walls, the water rectangle, and a pair you pick yourself
   p02-three    3Sum: a fixed anchor plus a converging pair, with the triples found so far
   p02-compact  read / write pointers: kept values glide left, three keep-rules to switch between
   p02-flag     Dutch national flag: three zones that grow, swaps that glide, code marker
   p02-merge    one pointer per sorted list: merge them, or intersect them                    */

(function () {
  if (document.getElementById('p02-style')) return;
  var st = document.createElement('style');
  st.id = 'p02-style';
  st.textContent =
    '.p02-geo{transition:x .4s cubic-bezier(.3,1.1,.4,1),y .4s,width .4s cubic-bezier(.3,1.1,.4,1),height .4s,opacity .25s}' +
    '.p02-wall{cursor:pointer}' +
    '.p02-wall .hit{fill:transparent;stroke:none}' +
    '.p02-ptr{font:750 14px var(--mono);fill:var(--accent-ink);text-anchor:middle;transition:transform .4s cubic-bezier(.3,1.2,.4,1),opacity .2s}' +
    '.p02-mine{margin:10px 0 0;padding:9px 13px;border:1.5px dashed var(--v-path);border-radius:12px;font-size:.88rem;line-height:1.45;color:var(--text)}' +
    '.p02-mine b{color:var(--text)}' +
    '.p02-zones{display:flex;width:calc(var(--cell) * var(--n));max-width:100%;margin:0 auto 8px;height:24px;border-radius:8px;overflow:hidden;font:700 .7rem var(--mono);color:var(--text);background:var(--v-idle)}' +
    '.p02-zones span{flex:var(--g,0) 1 0;min-width:0;overflow:hidden;white-space:nowrap;text-align:center;line-height:24px;transition:flex-grow .4s cubic-bezier(.3,1.1,.4,1);box-shadow:inset -1.5px 0 0 var(--v-stage)}' +
    '.p02-zones span:last-child{box-shadow:none}' +
    '.p02-zones .z{background:color-mix(in srgb,var(--v-done) 38%,transparent)}' +
    '.p02-zones .u{background:var(--v-idle);color:var(--text-soft)}' +
    '.p02-res{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:10px 0 0;min-height:30px;font-size:.8rem;color:var(--text-soft)}' +
    '.p02-res span{font:650 .8rem var(--mono);color:var(--v-done-ink);background:var(--v-done);border-radius:99px;padding:3px 10px}' +
    '@media (prefers-reduced-motion: reduce){.p02-geo,.p02-ptr,.p02-zones span{transition:none}}';
  document.head.appendChild(st);
})();

/* ---------- 1. Pair sum on sorted data: every step rules out a whole row or column of pairs ---------- */
DSA.viz('p02-pair', function (body, k) {
  var nums = [1, 3, 4, 6, 8, 11], target = 10;
  var tape = k.tape({ ptrRows: 1 });
  var vars = k.vars();
  var holder = k.h('div');
  var cells = {}, rowLab = [], colLab = [];
  function neg(v) { return v < 0 ? '−' + (-v) : String(v); }
  function par(v) { return v < 0 ? '(−' + (-v) + ')' : String(v); }

  function mkGrid() {
    var n = nums.length, W = 330, c = Math.min(38, 272 / (n - 1));
    var L = (W - (n - 1) * c) / 2 + 22, T = 46, H = T + (n - 1) * c + 6;
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'one square for every pair of positions, showing the sum of that pair', style: { maxWidth: '430px' } });
    cells = {}; rowLab = []; colLab = [];
    svg.appendChild(k.s('text', { x: L + (n - 1) * c / 2, y: 10, class: 'g-wt', style: { fontSize: '12px' }, text: 'right number of the pair →' }));
    svg.appendChild(k.s('text', { x: L - 26, y: T - 14, class: 'g-wt', style: { fontSize: '12px' }, text: 'left ↓' }));
    for (var j = 1; j < n; j++) {
      colLab[j] = k.s('text', { x: L + (j - 1) * c + c / 2, y: T - 14, class: 'g-wt', style: { fontSize: '13px' }, text: neg(nums[j]) });
      svg.appendChild(colLab[j]);
    }
    for (var i = 0; i < n - 1; i++) {
      rowLab[i] = k.s('text', { x: L - 18, y: T + i * c + c / 2, class: 'g-wt', style: { fontSize: '13px' }, text: neg(nums[i]) });
      svg.appendChild(rowLab[i]);
      for (j = i + 1; j < n; j++) {
        var g = k.s('g', { class: 'g-node' },
          k.s('rect', { x: L + (j - 1) * c + 1.5, y: T + i * c + 1.5, width: c - 3, height: c - 3, rx: 6 }),
          k.s('text', { x: L + (j - 1) * c + c / 2, y: T + i * c + c / 2, style: { fontSize: c < 32 ? '11.5px' : '12.5px' }, text: neg(nums[i] + nums[j]) }));
        cells[i + ',' + j] = g; svg.appendChild(g);
      }
    }
    holder.textContent = ''; holder.appendChild(svg);
  }

  function build() {
    var n = nums.length, l = 0, r = n - 1, st = {}, f = [], seen = 0, out = 0, total = n * (n - 1) / 2, found = false;
    function snap(o) { o.l = l; o.r = r; o.st = k.clone(st); o.seen = seen; o.out = out; o.total = total; f.push(o); }
    snap({ note: 'The numbers are sorted. <b>l</b> starts on the smallest and <b>r</b> on the largest. The grid shows all ' + total + ' pairs, one square each, with the sum inside. Sums grow to the right and downward.' });
    while (l < r) {
      var a = nums[l], b = nums[r], sum = a + b, hot = [], q;
      seen++; st[l + ',' + r] = 'seen';
      if (sum === target) {
        found = true;
        snap({ cur: l + ',' + r, sum: sum, found: true, note: '<b>' + neg(a) + ' + ' + par(b) + ' = ' + neg(sum) + '</b>, which is the target. Found after adding up ' + seen + ' of the ' + total + ' pairs. ' + out + ' more were ruled out in groups without being added up.' });
        break;
      }
      snap({ cur: l + ',' + r, sum: sum, note: 'Add the two ends: ' + neg(a) + ' + ' + par(b) + ' = <b>' + neg(sum) + '</b>. That is ' + (sum < target ? 'under' : 'over') + ' the target ' + neg(target) + '.' });
      if (sum < target) {
        for (q = l + 1; q < r; q++) { st[l + ',' + q] = 'out'; hot.push(l + ',' + q); out++; }
        l++;
        snap({ hot: hot, sum: sum, note: neg(b) + ' is the largest number still in play, and even with it ' + neg(a) + ' falls short. Every other partner is smaller, so ' +
          (hot.length ? 'the ' + hot.length + ' other pair' + (hot.length > 1 ? 's' : '') + ' in the row of ' + neg(a) + ' go out together.' : 'no pair with ' + neg(a) + ' is left to rule out.') + ' Move <b>l</b> right.' });
      } else {
        for (q = l + 1; q < r; q++) { st[q + ',' + r] = 'out'; hot.push(q + ',' + r); out++; }
        r--;
        snap({ hot: hot, sum: sum, note: neg(a) + ' is the smallest number still in play, and even with it ' + neg(b) + ' overshoots. Every other partner is bigger, so ' +
          (hot.length ? 'the ' + hot.length + ' other pair' + (hot.length > 1 ? 's' : '') + ' in the column of ' + neg(b) + ' go out together.' : 'no pair with ' + neg(b) + ' is left to rule out.') + ' Move <b>r</b> left.' });
      }
    }
    if (!found) snap({ none: true, note: 'The pointers met. All ' + total + ' pairs are accounted for: ' + seen + ' were added up and ' + out + ' were ruled out in groups. No pair adds up to ' + neg(target) + '.' });
    return f;
  }
  function draw(fr) {
    var n = nums.length;
    tape.set({
      items: nums.map(neg),
      cls: nums.map(function (_, p) {
        if (fr.found) return p === fr.l || p === fr.r ? 'done' : 'dim';
        if (fr.none) return 'dim';
        if (p < fr.l || p > fr.r) return 'dim';
        return p === fr.l || p === fr.r ? 'active' : null;
      }),
      win: fr.none ? null : [fr.l, fr.r],
      ptrs: fr.none ? {} : { l: fr.l, r: fr.r }
    });
    Object.keys(cells).forEach(function (key) {
      var s0 = fr.st[key], cl = null;
      if (key === fr.cur) cl = fr.found ? 'done' : 'active';
      else if (fr.hot && fr.hot.indexOf(key) >= 0) cl = 'bad';
      else if (s0 === 'seen') cl = 'compare';
      else if (s0 === 'out') cl = 'dim';
      cells[key].setAttribute('class', 'g-node' + (cl ? ' s-' + cl : ''));
    });
    for (var i = 0; i < n; i++) {
      if (rowLab[i]) rowLab[i].style.fill = !fr.none && i === fr.l ? 'var(--accent-ink)' : '';
      if (colLab[i]) colLab[i].style.fill = !fr.none && i === fr.r ? 'var(--accent-ink)' : '';
    }
    vars.set({ target: neg(target), 'sum of the two ends': fr.sum == null ? '–' : neg(fr.sum), 'pairs added up': fr.seen, 'ruled out unseen': fr.out, 'all pairs': fr.total });
  }
  function range() {
    var n = nums.length, lo = nums[0] + nums[1], hi = nums[n - 1] + nums[n - 2];
    inT.input.min = lo; inT.input.max = Math.max(hi, lo + 1);
    target = k.clamp(target, lo, Math.max(hi, lo + 1)); inT.set(target);
  }
  var inNums = k.input({ label: 'numbers (4 to 9, each −9 to 30; sorted for you)', value: nums.join(' '), width: 250, on: function (v) {
    var a = k.ints(v, { min: -9, max: 30, minLen: 4, maxLen: 9 }); inNums.bad(!a); if (!a) return;
    nums = a.sort(function (x, y) { return x - y; }); inNums.input.value = nums.join(' ');
    range(); mkGrid(); player.set(build());
  }, name: 'Numbers', help: 'The sorted array the two pointers walk. Each square in the grid is one pair. Add a number and the grid gains a whole row and column, yet the walk still takes at most n − 1 steps, because each step crosses out a full row or column.' });
  var inT = k.slider({ label: 'target =', name: 'Target', min: 4, max: 19, value: target, on: function (v) { target = v; player.set(build()); },
    help: 'The sum to find. If a pair adds up to less, the left pointer moves right to make the sum bigger. If it adds up to more, the right pointer moves left. Pick a target no pair makes and the pointers meet with no answer.' });
  body.appendChild(k.tools(inNums, inT));
  mkGrid();
  body.appendChild(k.row(k.stage(tape.el, vars.el), k.stage(holder)));
  body.appendChild(k.legend([['active', 'pair being added up'], ['compare', 'added up, not the target'], ['bad', 'ruled out as a group, just now'], ['dim', 'ruled out earlier'], ['done', 'the answer']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1700 });
  range();
});

/* ---------- 2. Container with most water: drop the shorter wall ---------- */
DSA.viz('p02-water', function (body, k) {
  var hs = [1, 8, 6, 2, 5, 4, 8, 3, 7], pick = [], bestAll = null;
  var holder = k.h('div'), vars = k.vars(), mine = k.h('div', { class: 'p02-mine' });
  var W = 360, base = 190, top = 46, x0 = 24, unit = 1, walls = [], water, bestR, mineR, lab, pl, pr, last = null;
  function X(i) { return hs.length === 1 ? W / 2 : x0 + (W - 2 * x0) * i / (hs.length - 1); }
  function area(a, b) { return Math.min(hs[a], hs[b]) * (b - a); }
  function box(el, a, b) {
    var hgt = Math.min(hs[a], hs[b]) * unit;
    el.setAttribute('x', X(a)); el.setAttribute('width', Math.max(0, X(b) - X(a)));
    el.setAttribute('y', base - hgt); el.setAttribute('height', hgt);
  }
  function mk() {
    var n = hs.length, max = Math.max.apply(null, hs.concat([1]));
    unit = (base - top) / max; walls = [];
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 234', role: 'img', 'aria-label': 'walls with the water held between the two chosen walls' });
    water = k.s('rect', { class: 'p02-geo', rx: 2, fill: 'var(--v-frontier)', opacity: .42 });
    bestR = k.s('rect', { class: 'p02-geo', rx: 2, fill: 'none', stroke: 'var(--v-done)', 'stroke-width': 2.4, 'stroke-dasharray': '6 4' });
    mineR = k.s('rect', { rx: 2, fill: 'none', stroke: 'var(--v-path)', 'stroke-width': 2.4, 'stroke-dasharray': '2 4' });
    svg.appendChild(water); svg.appendChild(bestR); svg.appendChild(mineR);
    svg.appendChild(k.s('line', { x1: 8, x2: W - 8, y1: base + .5, y2: base + .5, class: 'g-edge' }));
    var slot = n > 1 ? (W - 2 * x0) / (n - 1) : 60, ww = Math.min(14, slot * .3);
    hs.forEach(function (hv, i) {
      var g = k.s('g', { class: 'g-node p02-wall' },
        k.s('rect', { x: X(i) - ww / 2, y: base - Math.max(hv * unit, 2), width: ww, height: Math.max(hv * unit, 2), rx: 3 }),
        k.s('text', { x: X(i), y: base - Math.max(hv * unit, 2) - 11, class: 'g-wt', style: { fontSize: '14px' }, text: hv }),
        k.s('text', { x: X(i), y: base + 13, class: 'g-wt', style: { fontSize: '12px', fontWeight: 500 }, text: i }),
        k.s('rect', { class: 'hit', x: X(i) - slot / 2, y: 0, width: slot, height: 234 }));
      (function (ii) { g.addEventListener('click', function () { choose(ii); }); })(i);
      walls.push(g); svg.appendChild(g);
    });
    lab = k.s('text', { class: 'g-wt', x: 6, y: 12, style: { fontSize: '13.5px', fill: 'var(--text)', textAnchor: 'start' } });
    svg.appendChild(k.s('text', { class: 'g-wt', x: W - 6, y: 12, style: { fontSize: '12px', textAnchor: 'end' }, text: 'dashed = best so far' }));
    pl = k.s('text', { class: 'p02-ptr', y: base + 34, text: '▲ l' });
    pr = k.s('text', { class: 'p02-ptr', y: base + 34, text: 'r ▲' });
    svg.appendChild(lab); svg.appendChild(pl); svg.appendChild(pr);
    holder.textContent = ''; holder.appendChild(svg);
  }
  function build() {
    var n = hs.length, l = 0, r = n - 1, best = -1, bl = 0, br = n - 1, f = [];
    f.push({ l: l, r: r, best: 0, bl: -1, br: -1, intro: true, note: 'Start with the two outer walls: the widest container there is. From here the width can only shrink, so a better container needs a taller water level.' });
    while (l < r) {
      var a = hs[l], b = hs[r], ar = Math.min(a, b) * (r - l), isBest = ar > best;
      if (isBest) { best = ar; bl = l; br = r; }
      var left = a < b, low = left ? l : r, lowH = left ? a : b;
      f.push({ l: l, r: r, area: ar, best: best, bl: bl, br: br, low: low,
        note: 'Walls ' + l + ' and ' + r + ': width ' + (r - l) + ' × level min(' + a + ', ' + b + ') = <b>' + ar + '</b>' + (isBest ? ', the best so far' : '') + '. ' +
          (a === b ? 'The walls are equal, so either may go. The code moves <b>r</b>: any other container that uses wall ' + r + ' is narrower and its level is at most ' + b + '.'
            : 'Wall ' + low + ' (height ' + lowH + ') is the shorter one. Any other container that uses it is narrower and its level is still at most ' + lowH + ', so it cannot beat ' + ar + '. Drop it: move <b>' + (left ? 'l' : 'r') + '</b>.') });
      if (left) l++; else r--;
    }
    bestAll = { area: Math.max(best, 0), l: bl, r: br };
    f.push({ l: l, r: r, best: bestAll.area, bl: bl, br: br, fin: true, note: 'The pointers met after ' + (n - 1) + ' measurements instead of all ' + (n * (n - 1) / 2) + ' pairs. The largest container holds <b>' + bestAll.area + '</b>, between walls ' + bl + ' and ' + br + '.' });
    return f;
  }
  function draw(fr) {
    last = fr;
    walls.forEach(function (g, i) {
      var cl = fr.fin ? (i === fr.bl || i === fr.br ? 'done' : 'dim') : (i < fr.l || i > fr.r ? 'dim' : i === fr.low ? 'compare' : i === fr.l || i === fr.r ? 'active' : null);
      g.setAttribute('class', 'g-node p02-wall' + (cl ? ' s-' + cl : ''));
    });
    if (fr.fin) { water.setAttribute('opacity', 0); } else { water.setAttribute('opacity', .42); box(water, fr.l, fr.r); }
    if (fr.bl >= 0 && fr.br > fr.bl) { bestR.setAttribute('opacity', 1); box(bestR, fr.bl, fr.br); } else bestR.setAttribute('opacity', 0);
    if (fr.fin || fr.intro) lab.textContent = '';
    else {
      lab.textContent = 'water: ' + (fr.r - fr.l) + ' × ' + Math.min(hs[fr.l], hs[fr.r]) + ' = ' + fr.area;
    }
    pl.style.transform = 'translateX(' + X(fr.l) + 'px)'; pr.style.transform = 'translateX(' + X(fr.r) + 'px)';
    pl.style.opacity = pr.style.opacity = fr.fin ? 0 : 1;
    vars.set({ 'this container': fr.area == null ? '–' : fr.area, 'best so far': fr.best });
  }
  function showMine() {
    if (pick.length === 2) {
      mineR.setAttribute('opacity', 1); box(mineR, pick[0], pick[1]);
      var ar = area(pick[0], pick[1]);
      mine.innerHTML = '<b>Your pair</b> (dotted): walls ' + pick[0] + ' and ' + pick[1] + ' hold ' + (pick[1] - pick[0]) + ' × min(' + hs[pick[0]] + ', ' + hs[pick[1]] + ') = <b>' + ar + '</b>. ' +
        (ar === bestAll.area ? 'That equals the best the walk finds.' : 'The walk finds ' + bestAll.area + ' (walls ' + bestAll.l + ' and ' + bestAll.r + ') without ever measuring most pairs.');
    } else {
      mineR.setAttribute('opacity', 0);
      mine.innerHTML = pick.length ? 'Wall ' + pick[0] + ' picked. Tap a second wall.' : '<b>Test a pair yourself.</b> Tap any two walls to measure the container between them, then compare it with what the walk finds.';
    }
  }
  function choose(i) {
    if (pick.length === 2) pick = [];
    if (pick.indexOf(i) < 0) pick.push(i);
    pick.sort(function (a, b) { return a - b; });
    showMine();
  }
  function reset(a) { hs = a; pick = []; mk(); player.set(build()); showMine(); }
  var rnd = k.rng(11);
  var inH = k.input({ label: 'wall heights (2 to 10, each 0 to 9)', name: 'Wall heights', value: hs.join(' '), width: 240, on: function (v) {
    var a = k.ints(v, { min: 0, max: 9, minLen: 2, maxLen: 10 }); inH.bad(!a); if (a) reset(a);
  }, help: 'The walls, left to right. At each step the shorter wall moves inward, because the water level can never rise above it. Put the two tallest walls at the two ends and the first container is already the best one.' });
  body.appendChild(k.tools(inH, k.button('Random', function () { var a = k.randInts(9, 1, 9, rnd); inH.input.value = a.join(' '); inH.bad(false); reset(a); })));
  mk();
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  body.appendChild(mine);
  body.appendChild(k.legend([['active', 'the two walls in use'], ['compare', 'shorter wall, about to be dropped'], ['dim', 'dropped'], ['done', 'best pair']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1900 });
  showMine();
});

/* ---------- 3. 3Sum: fix an anchor, converge a pair on the rest ---------- */
DSA.viz('p02-three', function (body, k) {
  var nums = [-4, -1, -1, 0, 1, 2];
  var tape = k.tape({ ptrRows: 1 });
  var vars = k.vars();
  var res = k.h('div', { class: 'p02-res' });
  function neg(v) { return v < 0 ? '−' + (-v) : String(v); }
  function par(v) { return v < 0 ? '(−' + (-v) + ')' : String(v); }

  function build() {
    var a = nums, n = a.length, f = [], out = [], steps = 0;
    function snap(o) { o.out = out.slice(); f.push(o); }
    snap({ i: -1, note: 'The array is sorted first. One pointer, <b>i</b>, will hold one number still (the anchor). For each anchor, <b>l</b> and <b>r</b> run the pair search on the cells to its right.' });
    for (var i = 0; i < n - 2; i++) {
      if (a[i] > 0) { snap({ i: i, stop: true, note: 'The anchor would be <b>' + neg(a[i]) + '</b>, which is positive. Every number to its right is at least as big, so three of them cannot add up to 0. Stop here.' }); break; }
      if (i > 0 && a[i] === a[i - 1]) { snap({ i: i, skip: true, note: 'This anchor is <b>' + neg(a[i]) + '</b> again, the same value as the last anchor. It would find the same triples a second time, so skip it.' }); continue; }
      var l = i + 1, r = n - 1;
      snap({ i: i, l: l, r: r, note: 'Fix the anchor <b>' + neg(a[i]) + '</b>. The other two numbers must add up to ' + neg(-a[i]) + '. Start <b>l</b> just right of the anchor and <b>r</b> at the end.' });
      while (l < r) {
        var sum = a[i] + a[l] + a[r]; steps++;
        var txt = neg(a[i]) + ' + ' + par(a[l]) + ' + ' + par(a[r]) + ' = <b>' + neg(sum) + '</b>';
        if (sum < 0) { snap({ i: i, l: l, r: r, sum: sum, note: txt + ', below 0. ' + neg(a[r]) + ' is the biggest partner left, so ' + neg(a[l]) + ' cannot work with this anchor. Move <b>l</b> right.' }); l++; }
        else if (sum > 0) { snap({ i: i, l: l, r: r, sum: sum, note: txt + ', above 0. ' + neg(a[l]) + ' is the smallest partner left, so ' + neg(a[r]) + ' cannot work with this anchor. Move <b>r</b> left.' }); r--; }
        else {
          out.push('[' + [a[i], a[l], a[r]].map(neg).join(', ') + ']');
          var l0 = l, r0 = r; l++; r--;
          var sk = 0;
          while (l < r && a[l] === a[l - 1]) { l++; sk++; }
          while (l < r && a[r] === a[r + 1]) { r--; sk++; }
          snap({ i: i, l: l0, r: r0, sum: 0, hit: true, note: txt + '. Record the triple. Then move both pointers inward' + (sk ? ', stepping over ' + sk + ' repeated value' + (sk > 1 ? 's' : '') + ' so the same triple is not listed twice.' : '.') });
        }
      }
    }
    snap({ i: -1, fin: true, note: 'Done. ' + (out.length ? out.length + ' triple' + (out.length > 1 ? 's add' : ' adds') + ' up to 0.' : 'No triple adds up to 0.') + ' The pair search ran ' + steps + ' step' + (steps === 1 ? '' : 's') + ' in total. Checking every triple would take ' + (n * (n - 1) * (n - 2) / 6) + '.' });
    return f;
  }
  function draw(fr) {
    var has = fr.l != null;
    tape.set({
      items: nums.map(neg),
      cls: nums.map(function (_, p) {
        if (fr.fin) return null;
        if (fr.i < 0) return null;
        if (p < fr.i) return 'dim';
        if (p === fr.i) return fr.skip || fr.stop ? 'bad' : fr.hit ? 'done' : 'frontier';
        if (!has) return null;
        if (p === fr.l || p === fr.r) return fr.hit ? 'done' : 'active';
        return p < fr.l || p > fr.r ? 'dim' : null;
      }),
      win: has ? [fr.l, fr.r] : null,
      ptrs: fr.i < 0 ? {} : (has ? { i: { at: fr.i, color: 'var(--v-frontier)' }, l: fr.l, r: fr.r } : { i: { at: fr.i, color: 'var(--v-frontier)' } })
    });
    vars.set({ anchor: fr.i < 0 ? '–' : neg(nums[fr.i]), 'pair must add up to': fr.i < 0 || fr.skip || fr.stop ? '–' : neg(-nums[fr.i]), 'sum of the three': fr.sum == null ? '–' : neg(fr.sum) });
    res.textContent = '';
    res.appendChild(document.createTextNode(fr.out.length ? 'Triples found:' : 'Triples found: none yet'));
    fr.out.forEach(function (t) { res.appendChild(k.h('span', { text: t })); });
  }
  var inNums = k.input({ label: 'numbers (3 to 10, each −9 to 9; sorted for you)', name: 'Numbers', value: nums.join(' '), width: 260, on: function (v) {
    var a = k.ints(v, { min: -9, max: 9, minLen: 3, maxLen: 10 }); inNums.bad(!a); if (!a) return;
    nums = a.sort(function (x, y) { return x - y; }); inNums.input.value = nums.join(' '); player.set(build());
  }, help: 'The numbers to search for triples that add up to 0. Type repeats such as −1 −1 0 1 2: the second −1 is skipped as an anchor (red), because it would find the same triples again.' });
  var rnd = k.rng(5);
  body.appendChild(k.tools(inNums, k.button('Random', function () {
    nums = k.randInts(8, -5, 6, rnd).sort(function (x, y) { return x - y; }); inNums.input.value = nums.join(' '); inNums.bad(false); player.set(build());
  })));
  body.appendChild(k.stage(tape.el));
  body.appendChild(vars.el);
  body.appendChild(res);
  body.appendChild(k.legend([['frontier', 'anchor, held still'], ['active', 'the pair being tried'], ['done', 'a triple that adds up to 0'], ['bad', 'anchor skipped'], ['dim', 'out of play for this anchor']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1600 });
});

/* ---------- 4. Read / write pointers: kept values glide into the next free slot ---------- */
DSA.viz('p02-compact', function (body, k) {
  var data = { dedup: [1, 1, 2, 3, 3, 3, 4, 5, 5], zero: [0, 1, 0, 3, 0, 4, 5], elem: [3, 2, 2, 3, 1, 3, 4] };
  var mode = 'dedup', val = 3;
  var tape = k.tape({ ptrRows: 2 });
  var vars = k.vars();

  function build() {
    var nums = data[mode], n = nums.length, a = nums.map(function (v, i) { return { id: 'c' + i, v: v }; });
    var write = 0, f = [], g = 0;
    function snap(o) { o.a = a.slice(); o.write = write; f.push(o); }
    function keep(read) { return mode === 'dedup' ? (read === 0 || a[read].v !== a[write - 1].v) : mode === 'zero' ? a[read].v !== 0 : a[read].v !== val; }
    var rule = mode === 'dedup' ? 'a value is kept when it differs from the last value kept' : mode === 'zero' ? 'a value is kept when it is not 0' : 'a value is kept when it is not ' + val;
    snap({ read: -1, note: '<b>read</b> will visit every cell once. <b>write</b> marks the next free slot for a value worth keeping. Rule: ' + rule + '.' });
    for (var read = 0; read < n; read++) {
      var v = a[read].v;
      if (!keep(read)) {
        snap({ read: read, drop: true, note: '<b>' + v + '</b> at index ' + read + (mode === 'dedup' ? ' equals the last value kept (' + a[write - 1].v + '), so it is a duplicate' : mode === 'zero' ? ' is a zero' : ' is the value to remove') + '. Do not copy it. Only <b>read</b> moves on. <b>write</b> stays at ' + write + '.' });
        continue;
      }
      var why = mode === 'dedup' ? (read === 0 ? 'The first value is always kept' : v + ' differs from the last value kept (' + a[write - 1].v + ')') : mode === 'zero' ? v + ' is not 0' : v + ' is not ' + val;
      if (write === read) {
        write++;
        snap({ read: read, wrote: write - 1, note: why + ', so keep <b>' + v + '</b>. <b>write</b> and <b>read</b> are on the same cell, so it is already in place. <b>write</b> moves to ' + write + '.' });
      } else {
        snap({ read: read, look: true, note: why + ', so keep <b>' + v + '</b>. It belongs in the free slot at index ' + write + '.' });
        a[write] = a[read]; a[read] = { id: 'g' + (g++), v: v };
        write++;
        snap({ read: read, wrote: write - 1, note: 'Copy <b>' + v + '</b> from index ' + read + ' to index ' + (write - 1) + '. This is safe because <b>write</b> is never ahead of <b>read</b>: the slot it overwrites has already been read. The old copy stays behind as leftover.' });
      }
    }
    if (mode === 'zero' && write < n) {
      var k0 = write;
      for (var p = write; p < n; p++) a[p] = { id: 'z' + p, v: 0 };
      snap({ read: n, fill: k0, note: 'All ' + k0 + ' non-zero values are in order at the front. Overwrite the ' + (n - k0) + ' leftover cell' + (n - k0 > 1 ? 's' : '') + ' from index ' + k0 + ' with 0.' });
    }
    snap({ read: n, fin: true, note: 'Done in one pass. The first <b>' + write + '</b> cell' + (write === 1 ? ' holds' : 's hold') + ' the answer, in the original order' + (mode === 'zero' ? ', and the zeros follow.' : '. Whatever sits after index ' + (write - 1) + ' is leftover and is ignored.') + ' No second array was used.' });
    return f;
  }
  function draw(fr) {
    var n = fr.a.length;
    tape.set({
      items: fr.a,
      cls: fr.a.map(function (_, p) {
        if (fr.fill != null || (fr.fin && mode === 'zero')) return p < fr.write ? 'done' : 'frontier';
        if (fr.fin) return p < fr.write ? 'done' : 'dim';
        if (p === fr.wrote) return 'active';
        if (p < fr.write) return 'done';
        if (p === fr.read) return fr.drop ? 'bad' : fr.look ? 'compare lift' : 'dim';
        return p < fr.read ? 'dim' : null;
      }),
      win: fr.write > 0 ? [0, fr.write - 1] : null,
      ptrs: fr.fin ? {} : { R: fr.read, W: { at: fr.write, color: 'var(--v-done)' } }
    });
    vars.set({ write: fr.write, read: fr.read < 0 ? '–' : Math.min(fr.read, n), 'values kept': fr.write });
  }
  function load() { inNums.input.value = data[mode].join(' '); inNums.bad(false); inVal.style.display = mode === 'elem' ? '' : 'none'; player.set(build()); }
  var seg = k.seg([['dedup', 'Remove duplicates'], ['zero', 'Move zeroes'], ['elem', 'Remove a value']], mode, function (v) { mode = v; load(); }, { name: 'Problem',
    help: 'Picks the keep test, and loads that problem\'s example. <b>Remove duplicates</b> keeps a value that differs from the last one kept. <b>Move zeroes</b> keeps every non-zero, then fills the rest with 0. <b>Remove a value</b> keeps everything except one value. The read and write pointers move the same way in all three.' });
  var inNums = k.input({ label: 'numbers (3 to 10, each 0 to 9)', value: data[mode].join(' '), width: 220, on: function (v) {
    var a = k.ints(v, { min: 0, max: 9, minLen: 3, maxLen: 10 }); inNums.bad(!a); if (!a) return;
    if (mode === 'dedup') a.sort(function (x, y) { return x - y; });
    data[mode] = a; inNums.input.value = a.join(' '); player.set(build());
  }, name: 'Numbers', help: 'The array for the chosen problem (sorted for you under Remove duplicates, since that test only compares neighbours). The more values that are dropped, the further <b>write</b> falls behind <b>read</b>.' });
  var inVal = k.slider({ label: 'value to remove =', name: 'Value to remove', min: 0, max: 9, value: val, width: 130, on: function (v) { val = v; player.set(build()); },
    help: 'Shown only for Remove a value. Every cell holding this value is skipped, so <b>write</b> stays put while <b>read</b> moves on. Pick a value that is not in the array and every cell is kept.' });
  inVal.style.display = 'none';
  body.appendChild(k.tools(seg, inNums, inVal));
  body.appendChild(k.stage(k.label('R = read pointer · W = write pointer'), tape.el));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['done', 'kept: the finished output'], ['compare', 'being read, will be kept'], ['bad', 'being read, not kept'], ['active', 'just written'], ['dim', 'leftover, ignored']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1500 });
});

/* ---------- 5. Dutch national flag: three zones and one scanner ---------- */
DSA.viz('p02-flag', function (body, k) {
  var vals = [2, 0, 1, 2, 1, 0, 1, 2, 0];
  var tape = k.tape({ ptrRows: 3 });
  var vars = k.vars();
  var zs = ['0s', '1s', 'unread', '2s'].map(function (t, i) { return k.h('span', { class: i === 2 ? 'u' : 'z', text: t }); });
  var zones = k.h('div', { class: 'p02-zones', 'aria-hidden': 'true' }, zs);
  tape.el.insertBefore(zones, tape.el.lastChild);
  var code = k.code([
    'int low = 0, mid = 0, high = n - 1;',
    'while (mid <= high) {',
    '    if (a[mid] == 0)',
    '        swap(a, low++, mid++);',
    '    else if (a[mid] == 2)',
    '        swap(a, mid, high--); // mid stays',
    '    else',
    '        mid++;',
    '}'
  ].join('\n'));

  function build() {
    var a = vals.map(function (v, i) { return { id: 'f' + i, v: v }; }), n = a.length;
    var low = 0, mid = 0, high = n - 1, swaps = 0, f = [], t;
    function snap(o) { o.a = a.slice(); o.low = low; o.mid = mid; o.high = high; o.swaps = swaps; f.push(o); }
    snap({ line: 1, note: 'Nothing has been read, so the whole array is the unread zone. <b>mid</b> is the scanner. <b>low</b> marks where the next 0 goes and <b>high</b> marks where the next 2 goes.' });
    while (mid <= high) {
      var v = a[mid].v;
      if (v === 0) {
        snap({ line: 3, look: low, note: 'The scanner reads <b>0</b>. It belongs at the end of the 0s zone, which is index ' + low + '.' });
        var same = low === mid;
        t = a[low]; a[low] = a[mid]; a[mid] = t; if (!same) swaps++;
        low++; mid++;
        snap({ line: 4, note: same ? 'It is already there (low and mid are on the same cell). Both zones move on by one.' : 'Swap it with the cell at <b>low</b>. That cell held a 1 (everything between low and mid is a 1), so the scanner can move on without reading it again.' });
      } else if (v === 2) {
        snap({ line: 5, look: high, note: 'The scanner reads <b>2</b>. It belongs just before the 2s zone, which is index ' + high + '.' });
        var came = a[high].v, same2 = mid === high;
        t = a[mid]; a[mid] = a[high]; a[high] = t; if (!same2) swaps++;
        high--;
        snap({ line: 6, note: same2 ? 'It is already there (mid and high are on the same cell). The 2s zone grows and the unread zone is now empty.' : 'Swap it with the cell at <b>high</b>, and move high left. <b>mid stays where it is</b>: the ' + came + ' that just arrived came from the unread zone and has not been read yet.' });
      } else {
        mid++;
        snap({ line: 8, note: 'The scanner reads <b>1</b>. It is already in the right place, between the 0s and the unread cells. Move <b>mid</b> on.' });
      }
    }
    snap({ line: 9, fin: true, note: 'mid has passed high, so the unread zone is empty and the array is sorted. One pass, ' + swaps + ' swap' + (swaps === 1 ? '' : 's') + ', no extra array.' });
    return f;
  }
  function draw(fr) {
    var n = fr.a.length;
    tape.set({
      items: fr.a,
      cls: fr.a.map(function (_, p) {
        if (fr.fin) return 'done';
        if (p === fr.mid && p <= fr.high) return fr.look != null ? 'active lift' : 'active';
        if (fr.look != null && p === fr.look) return 'compare lift';
        if (p < fr.mid || p > fr.high) return 'done';
        return null;
      }),
      ptrs: fr.fin ? {} : { low: { at: fr.low, color: 'var(--v-done)' }, mid: fr.mid, high: { at: fr.high, color: 'var(--v-done)' } }
    });
    var g = [fr.low, fr.mid - fr.low, Math.max(0, fr.high - fr.mid + 1), n - 1 - fr.high];
    zs.forEach(function (z, i) { z.style.setProperty('--g', g[i]); });
    vars.set({ low: fr.low, mid: fr.mid, high: fr.high, swaps: fr.swaps });
    code.line(fr.line);
  }
  var rnd = k.rng(3);
  var inV = k.input({ label: 'values (3 to 10, each 0, 1 or 2)', name: 'Values', value: vals.join(' '), width: 220, on: function (v) {
    var a = k.ints(v, { min: 0, max: 2, minLen: 3, maxLen: 10 }); inV.bad(!a); if (a) { vals = a; player.set(build()); }
  }, help: 'The colours to sort. Put several 2s at the front: each one is swapped to the back, and mid stays put after the swap, because the value that comes back from high has not been checked yet.' });
  body.appendChild(k.tools(inV, k.button('Shuffle', function () {
    vals = vals.slice(); for (var i = vals.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = vals[i]; vals[i] = vals[j]; vals[j] = t; }
    inV.input.value = vals.join(' '); inV.bad(false); player.set(build());
  })));
  body.appendChild(k.split(k.stage(tape.el, vars.el), code.el));
  body.appendChild(k.legend([['active', 'cell the scanner is reading'], ['compare', 'cell it will swap with'], ['done', 'inside a finished zone']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1500 });
});

/* ---------- 6. One pointer per sorted list: merge, or intersect ---------- */
DSA.viz('p02-merge', function (body, k) {
  var A = [2, 5, 8, 12, 16, 23], B = [1, 5, 9, 12, 23, 30], mode = 'merge';
  var ta = k.tape({ name: 'A', ptrRows: 1 }), tb = k.tape({ name: 'B', ptrRows: 1 }), to = k.tape({ name: 'output', ptrs: false, index: false });
  var vars = k.vars();
  function uniq(a) { return a.filter(function (v, i) { return i === 0 || v !== a[i - 1]; }); }

  function build() {
    var a = mode === 'merge' ? A : uniq(A), b = mode === 'merge' ? B : uniq(B);
    var i = 0, j = 0, out = [], cmp = 0, f = [];
    function snap(o) { o.i = o.i == null ? i : o.i; o.j = o.j == null ? j : o.j; o.out = out.slice(); o.cmp = cmp; o.a = a; o.b = b; f.push(o); }
    snap({ note: mode === 'merge'
      ? 'Both lists are sorted, so the smallest value not yet taken is always at the front of one of them. Compare the two fronts, take the smaller, move that pointer.'
      : 'Each list holds the ids of the documents that contain one word, in increasing order. A document that contains both words has its id in both lists.' });
    while (i < a.length && j < b.length) {
      var x = a[i], y = b[j], i0 = i, j0 = j; cmp++;
      if (mode === 'merge') {
        if (x <= y) { out.push(x); i++; snap({ i: i0, j: j0, take: 'a', note: 'Compare the fronts: ' + x + (x === y ? ' = ' : ' < ') + y + '. Take <b>' + x + '</b> from A' + (x === y ? ' (on a tie, A goes first, which keeps equal items in their original order)' : '') + ' and move <b>i</b>.' }); }
        else { out.push(y); j++; snap({ i: i0, j: j0, take: 'b', note: 'Compare the fronts: ' + x + ' > ' + y + '. Take <b>' + y + '</b> from B and move <b>j</b>.' }); }
      } else {
        if (x === y) { out.push(x); i++; j++; snap({ i: i0, j: j0, take: 'both', note: 'Both fronts are <b>' + x + '</b>. Document ' + x + ' is in both lists: output it and move both pointers.' }); }
        else if (x < y) { i++; snap({ i: i0, j: j0, skip: 'a', note: x + ' < ' + y + '. B only gets bigger from here, so ' + x + ' cannot appear later in B. Drop it and move <b>i</b>.' }); }
        else { j++; snap({ i: i0, j: j0, skip: 'b', note: x + ' > ' + y + '. A only gets bigger from here, so ' + y + ' cannot appear later in A. Drop it and move <b>j</b>.' }); }
      }
    }
    if (mode === 'merge') {
      var restA = a.length - i, restB = b.length - j;
      if (restA + restB > 0) {
        while (i < a.length) out.push(a[i++]);
        while (j < b.length) out.push(b[j++]);
        snap({ tail: true, note: (restA ? 'B' : 'A') + ' is used up. The ' + (restA + restB) + ' value' + (restA + restB > 1 ? 's' : '') + ' left in ' + (restA ? 'A are' : 'B are') + ' already sorted and bigger than everything taken, so copy them across with no more comparisons.' });
      }
      snap({ fin: true, note: 'Merged ' + (a.length + b.length) + ' values with <b>' + cmp + '</b> comparisons. Each comparison places one value, so the count can never exceed ' + (a.length + b.length - 1) + '.' });
    } else {
      snap({ fin: true, note: 'One list ran out, so nothing left in the other can match. Found ' + out.length + ' common id' + (out.length === 1 ? '' : 's') + ' with <b>' + cmp + '</b> comparisons. Testing every id of A against every id of B would take ' + (a.length * b.length) + '.' });
    }
    return f;
  }
  function draw(fr) {
    var n = mode === 'merge' ? fr.a.length + fr.b.length : Math.max(1, Math.min(fr.a.length, fr.b.length));
    ta.el.firstChild.textContent = mode === 'merge' ? 'A (sorted)' : 'A: documents that contain "red"';
    tb.el.firstChild.textContent = mode === 'merge' ? 'B (sorted)' : 'B: documents that contain "shoes"';
    to.el.firstChild.textContent = mode === 'merge' ? 'merged output' : 'documents that contain both';
    function side(arr, at, me) {
      return arr.map(function (_, p) {
        if (p < at) return 'dim';
        if (fr.fin || fr.tail) return 'dim';
        if (p !== at || fr.take == null && fr.skip == null) return null;
        if (fr.take === me || fr.take === 'both') return 'active lift';
        if (fr.skip === me) return 'bad';
        return 'compare';
      });
    }
    ta.set({ items: fr.a, cls: side(fr.a, fr.i, 'a'), ptrs: fr.fin ? {} : { i: fr.i } });
    tb.set({ items: fr.b, cls: side(fr.b, fr.j, 'b'), ptrs: fr.fin ? {} : { j: fr.j } });
    var items = [], cls = [];
    for (var p = 0; p < n; p++) {
      items.push({ id: 'o' + p, label: p < fr.out.length ? fr.out[p] : '' });
      cls.push(p >= fr.out.length ? 'dim' : fr.fin ? 'done' : (p === fr.out.length - 1 && fr.take) ? 'active' : 'done');
    }
    to.set({ items: items, cls: cls });
    var o = { comparisons: fr.cmp };
    if (mode === 'merge') o['at most'] = fr.a.length + fr.b.length - 1; else o['every pair would be'] = fr.a.length * fr.b.length;
    vars.set(o);
  }
  function field(label, get, set, name, help) {
    var fl = k.input({ label: label, name: name, help: help, value: get().join(' '), width: 150, on: function (v) {
      var a = k.ints(v, { min: 0, max: 99, minLen: 1, maxLen: 6 }); fl.bad(!a); if (!a) return;
      a.sort(function (x, y) { return x - y; }); set(a); fl.input.value = a.join(' '); player.set(build());
    } });
    return fl;
  }
  body.appendChild(k.tools(
    k.seg([['merge', 'Merge'], ['both', 'Intersect']], mode, function (v) { mode = v; player.set(build()); }, { name: 'Mode',
      help: '<b>Merge</b> takes the smaller front each time, so every value ends up in the output. <b>Intersect</b> outputs a value only when both fronts are equal and drops the smaller front otherwise, because it cannot appear later in the other list. Either way each comparison moves a pointer, so the work is at most the two lengths added.' }),
    field('list A (1 to 6, each 0 to 99)', function () { return A; }, function (a) { A = a; }, 'List A',
      'The first list, sorted for you. Add a repeat such as 5 5: Merge keeps both copies, while Intersect drops repeats first, so each common value is output once.'),
    field('list B', function () { return B; }, function (a) { B = a; }, 'List B',
      'The second sorted list. Make all of B bigger than all of A and the merge takes A first, then copies B across with no more comparisons.')));
  body.appendChild(k.stage(ta.el, tb.el, to.el));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['compare', 'front being compared'], ['active', 'taken'], ['bad', 'dropped: cannot match'], ['done', 'output'], ['dim', 'already passed']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1400 });
});
