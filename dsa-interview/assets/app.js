/* ============================================================
   DSA Interview Runbook — shared runtime
   1. Java syntax highlighter for <pre class="code"><code> blocks
   2. Page chrome: theme toggle, reading bar, side contents, copy buttons
   3. Minimum on-screen size for SVG diagram text on small screens
   4. Progress: mark pages done, resume reading, review queue (localStorage only)
   5. Mock interview: random problem from the map, a timer that follows you, a result log
   No external dependencies.
   ============================================================ */

/* ---------- 1. Syntax highlighter (Java-flavoured, good enough for pseudo-code) ----------
   Runs on every <pre class="code"><code> block and is reused by the viz kit
   (window.DSAHighlight). Write code with &lt; &gt; &amp; escaped in HTML. */
(function () {
  var KW = '\\b(?:abstract|assert|break|case|catch|class|const|continue|default|do|else|enum|extends|final|finally|for|goto|if|implements|import|instanceof|interface|native|new|package|private|protected|public|return|static|strictfp|super|switch|synchronized|this|throw|throws|transient|try|volatile|while|var|record|yield|null|true|false|function|let|def|in|and|or|not)\\b';
  var TY = '\\b(?:void|int|long|double|float|boolean|char|byte|short|String|Integer|Long|Double|Boolean|Character|Object|List|ArrayList|LinkedList|Map|HashMap|TreeMap|LinkedHashMap|Set|HashSet|TreeSet|LinkedHashSet|Deque|ArrayDeque|Queue|PriorityQueue|Stack|Arrays|Collections|Math|StringBuilder|Comparator|Iterator|Optional|Pair|Random|BitSet|AtomicLong|AtomicInteger|AtomicReference|ConcurrentHashMap|ByteBuffer|Instant|Duration)\\b';

  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function highlight(src) {
    var out = '';
    var i = 0;
    var n = src.length;
    var plain = '';
    function flushPlain() {
      if (!plain) return;
      var h = esc(plain)
        .replace(new RegExp(KW, 'g'), '<span class="kw">$&</span>')
        .replace(new RegExp(TY, 'g'), '<span class="ty">$&</span>')
        .replace(/\b\d[\d_]*(?:\.\d+)?[LlFfDd]?\b/g, '<span class="nu">$&</span>');
      out += h;
      plain = '';
    }
    while (i < n) {
      var c = src[i];
      var two = src.substr(i, 2);
      if (two === '//') {
        flushPlain();
        var e = src.indexOf('\n', i);
        if (e === -1) e = n;
        out += '<span class="cm">' + esc(src.slice(i, e)) + '</span>';
        i = e;
      } else if (two === '/*') {
        flushPlain();
        var e2 = src.indexOf('*/', i + 2);
        e2 = e2 === -1 ? n : e2 + 2;
        out += '<span class="cm">' + esc(src.slice(i, e2)) + '</span>';
        i = e2;
      } else if (c === '"') {
        flushPlain();
        var j = i + 1;
        while (j < n && src[j] !== '"') { if (src[j] === '\\') j++; j++; }
        j = Math.min(j + 1, n);
        out += '<span class="st">' + esc(src.slice(i, j)) + '</span>';
        i = j;
      } else if (c === "'") {
        flushPlain();
        var k = i + 1;
        while (k < n && src[k] !== "'") { if (src[k] === '\\') k++; k++; }
        k = Math.min(k + 1, n);
        out += '<span class="st">' + esc(src.slice(i, k)) + '</span>';
        i = k;
      } else {
        plain += c;
        i++;
      }
    }
    flushPlain();
    return out;
  }
  window.DSAHighlight = highlight;

  /* ---------- 2. Page chrome: theme, reading bar, side contents, copy buttons ---------- */
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem('dsa-theme'); } catch (e) {}
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme(t) { root.setAttribute('data-theme', t); }
  applyTheme(saved || (mq && mq.matches ? 'dark' : 'light'));
  if (mq && mq.addEventListener) mq.addEventListener('change', function (e) { if (!saved) applyTheme(e.matches ? 'dark' : 'light'); });

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('pre.code code').forEach(function (block) {
      var text = block.textContent;
      block.innerHTML = highlight(text);
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'copy-btn'; b.textContent = 'Copy';
      b.addEventListener('click', function () {
        var done = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1200); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
      });
      block.parentNode.appendChild(b);
    });

    var bar = document.querySelector('header.site .wrap');
    if (bar) {
      var holder = bar.querySelector('nav') || bar;
      var tb = document.createElement('button');
      tb.type = 'button'; tb.className = 'theme-btn'; tb.setAttribute('aria-label', 'Switch between light and dark');
      function icon() { tb.textContent = root.getAttribute('data-theme') === 'dark' ? '☀' : '☾'; }
      tb.addEventListener('click', function () {
        saved = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(saved); icon();
        try { localStorage.setItem('dsa-theme', saved); } catch (e) {}
      });
      icon(); holder.appendChild(tb);

      var rb = document.createElement('div'); rb.className = 'read-bar';
      bar.parentNode.appendChild(rb);
      var tick = false;
      window.addEventListener('scroll', function () {
        if (tick) return; tick = true;
        requestAnimationFrame(function () {
          var h = document.documentElement.scrollHeight - window.innerHeight;
          rb.style.width = (h > 0 ? Math.min(100, window.scrollY / h * 100) : 0) + '%';
          tick = false;
        });
      }, { passive: true });
    }

    var heads = [].slice.call(document.querySelectorAll('.wrap > h2[id]'));
    if (heads.length >= 3 && 'IntersectionObserver' in window) {
      var rail = document.createElement('nav'); rail.className = 'toc-rail'; rail.setAttribute('aria-label', 'On this page');
      rail.innerHTML = '<div class="t">On this page</div>';
      var links = {};
      heads.forEach(function (h) {
        var a = document.createElement('a'); a.href = '#' + h.id; a.textContent = h.textContent; rail.appendChild(a); links[h.id] = a;
      });
      document.body.appendChild(rail);
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) {
          if (!en.isIntersecting) return;
          Object.keys(links).forEach(function (k) { links[k].classList.toggle('on', k === en.target.id); });
        });
      }, { rootMargin: '-80px 0px -70% 0px' });
      heads.forEach(function (h) { io.observe(h); });
    }
  });

  /* ---------- 3. Readable diagram text on small screens ----------
     Diagrams are drawn in a fixed viewBox (often 440 units wide) and shrink with the
     screen, so 12-unit labels end up about 9 px on a phone. This keeps every SVG label
     at MIN_PX or more on screen: it reads each label's own size and only raises it while
     the drawing is scaled down. Runs for widgets and static figures,
     after every redraw (MutationObserver) and on resize (ResizeObserver). */
  var MIN_PX = 11;
  function scaleOf(el) { var m = el.getScreenCTM && el.getScreenCTM(); return m ? Math.sqrt(m.a * m.a + m.b * m.b) : 1; }
  function floorSvg(svg) {
    if (!svg.isConnected || !svg.getBoundingClientRect().width) return;
    var texts = svg.querySelectorAll('text');
    for (var i = 0; i < texts.length; i++) {
      var t = texts[i];
      var mine = t.getAttribute('data-floor');
      if (mine && t.style.fontSize === mine) t.style.removeProperty('font-size'); // undo only our own override, then read the label's size
      var fs0 = parseFloat(getComputedStyle(t).fontSize) || 0;
      var k = scaleOf(t);
      if (!fs0 || !k) continue;
      var need = MIN_PX / k;
      // inline !important: some page styles pin a label size with !important
      if (fs0 < need) { var v = need.toFixed(2) + 'px'; t.style.setProperty('font-size', v, 'important'); t.setAttribute('data-floor', t.style.fontSize); }
      else if (mine) t.removeAttribute('data-floor');
    }
  }
  var pending = [], queued = false;
  function queue(svg) {
    if (!svg || pending.indexOf(svg) >= 0) return;
    pending.push(svg);
    if (!queued) { queued = true; requestAnimationFrame(function () { var list = pending; pending = []; queued = false; list.forEach(floorSvg); }); }
  }
  function svgOf(n) { return n && n.nodeType === 1 ? (n.tagName.toLowerCase() === 'svg' ? n : n.ownerSVGElement || n.closest && n.closest('svg')) : null; }
  window.DSAFloorText = function (svg) { if (svg) floorSvg(svg); else [].forEach.call(document.querySelectorAll('svg[viewBox]'), floorSvg); };
  document.addEventListener('DOMContentLoaded', function () {
    var ro = 'ResizeObserver' in window ? new ResizeObserver(function (es) { es.forEach(function (e) { queue(e.target); }); }) : null;
    function watch(svg) { if (svg.__floor) return; svg.__floor = 1; if (ro) ro.observe(svg); queue(svg); }
    [].forEach.call(document.querySelectorAll('svg[viewBox]'), watch);
    if ('MutationObserver' in window) {
      new MutationObserver(function (ms) {
        ms.forEach(function (m) {
          var s = svgOf(m.target);
          if (s && s.getAttribute('viewBox')) { watch(s); queue(s); }
          [].forEach.call(m.addedNodes, function (n) {
            if (n.nodeType !== 1) return;
            if (n.tagName.toLowerCase() === 'svg' && n.getAttribute('viewBox')) watch(n);
            else if (n.querySelectorAll) [].forEach.call(n.querySelectorAll('svg[viewBox]'), watch);
          });
        });
      }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'transform', 'font-size'] });
    }
  });
})();

/* ---------- 4. Progress tracking ----------
   Everything stays in this browser, under one localStorage key. Nothing is sent anywhere.
   Shape: { done: { slug: { t, q: [question text] } }, last: { slug, title, id, t },
            rev: { 'slug#n': { box, due } } }   (seen: legacy, still read)
   Review uses spaced repetition (Leitner boxes): "Got it" moves a question to the next box and
   schedules it 1, 3, 7, 16, 35 or 90 days out; "Again" sends it back to box 0, due in 10 minutes.
   Topic pages: a "Mark done" bar above the pager, check questions get ids check-1..n,
   and the reading position is saved as the last section heading passed.
   Index: ticks on topic cards, per-part progress bars, resume link, review queue. */
(function () {
  /* One runtime serves several tracks (DSA, LLD): <html data-track="lld"> keeps each track's
     progress under its own key, so marking a page done in one track never touches the other. */
  var TRACK = document.documentElement.getAttribute('data-track') || 'dsa';
  var KEY = TRACK + '-progress';
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY)) || {}; o.done = o.done || {}; o.seen = o.seen || {}; o.rev = o.rev || {}; return o; } catch (e) { return { done: {}, seen: {}, rev: {} }; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* private mode or full: progress is optional */ } }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function txt(n) { return (n.textContent || '').replace(/\s+/g, ' ').trim(); }
  var DAY = 864e5, GAPS = [1, 3, 7, 16, 35, 90];
  function rate(key, good) {
    var o = load(), r = o.rev[key] || { box: -1, due: 0 };
    r.box = good ? Math.min(r.box + 1, GAPS.length - 1) : 0;
    r.due = Date.now() + (good ? GAPS[r.box] * DAY : 10 * 60 * 1000);
    o.rev[key] = r; save(o); return r;
  }
  function when(due) {
    var d = due - Date.now();
    if (d <= 0) return 'due now';
    if (d < 3600e3) return 'back in ' + Math.max(1, Math.round(d / 60e3)) + ' min';
    if (d < DAY) return 'back in ' + Math.round(d / 3600e3) + ' h';
    var n = Math.round(d / DAY); return 'back in ' + n + ' day' + (n > 1 ? 's' : '');
  }
  function rateBar(key) {
    var r = load().rev[key];
    return '<span class="rate" data-key="' + key + '"><button type="button" class="viz-btn rate-good">Got it</button>' +
      '<button type="button" class="viz-btn rate-again">Again</button><span class="rate-when">' + (r ? when(r.due) : 'not reviewed yet') + '</span></span>';
  }
  window.DSAProgress = { load: load, save: save, rate: rate, KEY: KEY };

  function onTopicPage(slug) {
    var checks = [].slice.call(document.querySelectorAll('details.check'));
    checks.forEach(function (d, i) { if (!d.id) d.id = 'check-' + (i + 1); });
    var m = /^#(check-\d+)$/.exec(location.hash);
    if (m) { var d = document.getElementById(m[1]); if (d) d.open = true; }

    var title = txt(document.querySelector('h1') || document.createElement('i')) || document.title;
    var pager = document.querySelector('.pager');
    var bar = el('div', 'done-bar');
    var btn = el('button', 'viz-btn'); btn.type = 'button';
    var info = el('span', 'done-info');
    bar.appendChild(btn); bar.appendChild(info);
    function paint() {
      var on = !!load().done[slug];
      btn.innerHTML = on ? '✓ Done' : 'Mark this page done';
      btn.classList.toggle('primary', !on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      info.textContent = on ? 'Its check-yourself questions are now in the review queue on the index page. Click again to undo.'
                            : 'Finished reading? Marking it done adds a tick on the index and puts its check-yourself questions in your review queue.';
    }
    btn.addEventListener('click', function () {
      var o = load();
      if (o.done[slug]) delete o.done[slug];
      else o.done[slug] = { t: Date.now(), title: title, q: checks.map(function (d) { var s = d.querySelector('summary'); return s ? txt(s) : ''; }) };
      save(o); paint();
    });
    paint();
    function rateChecks() {
      var on = !!load().done[slug];
      checks.forEach(function (d, i) {
        var old = d.querySelector('.rate-row'); if (old) old.remove();
        if (!on) return;
        var row = el('div', 'rate-row', '<span class="k">Did you know it?</span> ' + rateBar(slug + '#' + (i + 1)));
        d.appendChild(row);
      });
    }
    rateChecks();
    btn.addEventListener('click', rateChecks);
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.rate button'); if (!b) return;
      var wrap = b.closest('.rate'), r = rate(wrap.getAttribute('data-key'), b.classList.contains('rate-good'));
      wrap.querySelector('.rate-when').textContent = when(r.due);
    });
    if (pager) pager.parentNode.insertBefore(bar, pager); else (document.querySelector('.wrap') || document.body).appendChild(bar);

    var heads = [].slice.call(document.querySelectorAll('h2[id]')), ticking = false;
    function remember() {
      ticking = false;
      var id = '';
      for (var i = 0; i < heads.length; i++) { if (heads[i].getBoundingClientRect().top < 140) id = heads[i].id; else break; }
      var o = load(); o.last = { slug: slug, title: title, id: id, t: Date.now() }; save(o);
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; setTimeout(remember, 800); } }, { passive: true });
    remember();
  }

  function onIndex(panel) {
    var o = load();
    var cards = [].slice.call(document.querySelectorAll('.topic-card[data-topic]'));
    // Part 2 starts at the heading marked data-part2 (DSA: #production); part names come from
    // the panel's data-parts="Part 1 name|Part 2 name" when a track sets them.
    var part2 = document.querySelector('[data-part2]') || document.getElementById('production');
    var names = (panel.getAttribute('data-parts') || 'Part 1 · Interview core|Part 2 · Production algorithms').split('|');
    var parts = [{ name: names[0], total: 0, done: 0 }, { name: names[1] || 'Part 2', total: 0, done: 0 }];
    // pages with no "done" state (the DSA problem map, guides) carry data-nodone
    cards = cards.filter(function (c) { return c.getAttribute('data-topic') !== '27-problem-map' && !c.hasAttribute('data-nodone'); });
    cards.forEach(function (c) {
      var slug = c.getAttribute('data-topic'), isDone = !!o.done[slug];
      var p = part2 && (part2.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) ? parts[1] : parts[0];
      p.total++; if (isDone) p.done++;
      c.classList.toggle('is-done', isDone);
      if (isDone && !c.querySelector('.done-tick')) { var t = el('span', 'done-tick', '✓'); t.setAttribute('title', 'You marked this page done'); c.appendChild(t); }
    });
    var html = '<div class="k prog-title">Your progress, saved in this browser only</div>';
    if (o.last && o.last.slug) {
      html += '<div class="resume"><span class="k">Pick up where you left off</span> <a href="pages/' + o.last.slug + '.html' + (o.last.id ? '#' + o.last.id : '') + '">' +
        o.last.title.replace(/</g, '&lt;') + '</a></div>';
    }
    html += '<div class="prog-parts">' + parts.map(function (p) {
      var pct = p.total ? Math.round(100 * p.done / p.total) : 0;
      return '<div class="prog-part"><div class="prog-top"><span>' + p.name + '</span><b>' + p.done + ' / ' + p.total + '</b></div>' +
        '<div class="viz-meter" style="--pct:' + pct + '%" role="progressbar" aria-valuemin="0" aria-valuemax="' + p.total + '" aria-valuenow="' + p.done + '" aria-label="' + p.name + ' pages done"><i></i></div></div>';
    }).join('') + '</div>';

    var qs = [], now = Date.now(), later = [];
    Object.keys(o.done).forEach(function (slug) {
      (o.done[slug].q || []).forEach(function (q, i) {
        if (!q) return;
        var key = slug + '#' + (i + 1), r = o.rev[key];
        var x = { key: key, slug: slug, n: i + 1, q: q, title: o.done[slug].title || slug, due: r ? r.due : (o.seen[key] || 0) };
        (!r || r.due <= now ? qs : later).push(x);
      });
    });
    // most overdue first; among never-reviewed ones, one question per page in turn
    qs.sort(function (a, b) { return a.due - b.due || a.n - b.n || (a.slug < b.slug ? -1 : 1); });
    if (qs.length) {
      html += '<div class="review"><div class="k">Review: ' + qs.length + ' due now' + (later.length ? ' · ' + later.length + ' scheduled later' : '') +
        '</div><p class="small muted review-how">Answer in your head, open it to check, then press Got it (it comes back in 1, 3, 7… days) or Again (10 minutes).</p><ol>' +
        qs.slice(0, 5).map(function (x) {
          return '<li><a data-key="' + x.key + '" href="pages/' + x.slug + '.html#check-' + x.n + '">' + x.q.replace(/</g, '&lt;') + '</a><span class="from">' +
            x.title.replace(/</g, '&lt;') + '</span>' + rateBar(x.key) + '</li>';
        }).join('') + '</ol></div>';
    } else if (later.length) {
      var next = Math.min.apply(null, later.map(function (x) { return x.due; }));
      html += '<p class="review-empty">Nothing to review right now. ' + later.length + ' question' + (later.length > 1 ? 's are' : ' is') + ' scheduled; the next one is ' + when(next) + '.</p>';
    } else {
      html += '<p class="review-empty">Mark a page done at its end and its check-yourself questions show up here for review.</p>';
    }
    html += '<button type="button" class="linklike prog-reset">Clear my progress</button>';
    panel.innerHTML = html;
    panel.hidden = false;
    if (panel.__wired) return;
    panel.__wired = true;
    panel.addEventListener('click', function (e) {
      var rb = e.target.closest && e.target.closest('.rate button');
      if (rb) {
        var w = rb.closest('.rate'), r = rate(w.getAttribute('data-key'), rb.classList.contains('rate-good'));
        var li = w.closest('li'); w.querySelector('.rate-when').textContent = when(r.due);
        if (li && r.due > Date.now()) { li.classList.add('rated'); setTimeout(function () { onIndex(panel); }, 700); }
        return;
      }
      if (e.target.classList.contains('prog-reset') && confirm('Clear all ticks, the resume point and the review queue in this browser?')) {
        try { localStorage.removeItem(KEY); } catch (err) {}
        cards.forEach(function (c) { c.classList.remove('is-done'); var t = c.querySelector('.done-tick'); if (t) t.remove(); });
        panel.__wired = false; onIndex(panel);
      }
    });
  }

  /* Widgets mount after the browser has jumped to #anchor, which pushes the target down.
     Once layout settles, jump again, unless the reader has scrolled in the meantime. */
  function settleAnchor() {
    var id = decodeURIComponent(location.hash.slice(1)), t = id && document.getElementById(id);
    if (!t) return;
    var moved = false, tries = 0, evs = ['wheel', 'touchstart', 'keydown', 'mousedown'];
    function stop() { moved = true; evs.forEach(function (e) { window.removeEventListener(e, stop, true); }); }
    evs.forEach(function (e) { window.addEventListener(e, stop, { capture: true, passive: true }); });
    function align() {
      if (moved) return; // the reader took over: leave them be
      var want = /^check-/.test(id) ? (window.innerHeight - t.offsetHeight) / 2 : 80;
      if (Math.abs(t.getBoundingClientRect().top - want) > 30) t.scrollIntoView({ block: /^check-/.test(id) ? 'center' : 'start', behavior: 'instant' });
      if (++tries < 12) setTimeout(align, 250); else stop();
    }
    setTimeout(align, 60);
  }
  window.addEventListener('load', settleAnchor);

  document.addEventListener('DOMContentLoaded', function () {
    var panel = document.getElementById('progress');
    if (panel) { onIndex(panel); return; }
    var m = /\/pages\/(\d\d-[a-z0-9-]+)\.html$/.exec(location.pathname);
    if (m && m[1] !== '27-problem-map') onTopicPage(m[1]);
  });
})();

/* ---------- 5. Mock interview ----------
   On the problem map (#mock-panel): pick a level and scope, get a random problem, and a timer starts.
   While a mock is running, a small timer chip shows on every page; when you are done, record
   Solved / Partly / Missed. Stored in the same localStorage key as progress, under "mock". */
(function () {
  var P = window.DSAProgress;
  if (!P) return;
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function escH(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function mm(sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2); }
  function state() { var o = P.load(); o.mock = o.mock || { hist: [] }; o.mock.hist = o.mock.hist || []; return o; }
  var LABEL = { solved: 'Solved', partly: 'Partly', missed: 'Missed' };

  function finish(result) {
    var o = state(), a = o.mock.active; if (!a) return;
    if (result) o.mock.hist.unshift({ t: Date.now(), key: a.key, href: a.href, title: a.title, level: a.level, kind: a.kind, secs: Math.round((Date.now() - a.start) / 1000), limit: a.mins * 60, result: result });
    o.mock.hist = o.mock.hist.slice(0, 200);
    delete o.mock.active; P.save(o);
  }

  /* the chip shown on every page while a mock runs */
  function chip() {
    var a = state().mock.active; if (!a) return;
    var c = el('div', 'mock-chip'); c.setAttribute('role', 'timer');
    document.body.appendChild(c);
    var open = false;
    function paint() {
      var cur = state().mock.active;
      if (!cur) { c.remove(); clearInterval(tick); return; }
      var left = cur.start + cur.mins * 60e3 - Date.now(), over = left <= 0;
      c.classList.toggle('over', over);
      c.innerHTML = '<button type="button" class="mock-face" aria-expanded="' + open + '"><span class="dot"></span>' +
        (over ? 'Time is up · ' + mm(-left / 1000) + ' over' : mm(left / 1000) + ' left') + '</button>' +
        (open ? '<div class="mock-menu"><div class="t">' + escH(cur.title) + '</div>' +
          (location.href.indexOf(cur.href.replace(/^pages\//, '')) < 0 ? '<a href="' + (/\/pages\//.test(location.pathname) ? cur.href.replace(/^pages\//, '') : cur.href) + '">Go to the problem</a>' : '') +
          '<div class="small">How did it go?</div><div class="row">' +
          '<button type="button" class="viz-btn" data-r="solved">Solved</button><button type="button" class="viz-btn" data-r="partly">Partly</button>' +
          '<button type="button" class="viz-btn" data-r="missed">Missed</button></div><button type="button" class="linklike" data-r="">Cancel this mock</button></div>' : '');
    }
    c.addEventListener('click', function (e) {
      if (e.target.closest('.mock-face')) { open = !open; paint(); return; }
      var b = e.target.closest('[data-r]'); if (!b) return;
      finish(b.getAttribute('data-r')); paint();
      var panel = document.getElementById('mock-panel'); if (panel) renderPanel(panel);
    });
    var tick = setInterval(paint, 1000); paint();
  }

  function rowsOf(scope, level) {
    var p2 = document.getElementById('part2'), out = [];
    var inPages = /\/pages\//.test(location.pathname);
    [].forEach.call(document.querySelectorAll('tr[data-k]'), function (tr) {
      var a = tr.querySelector('td a'), badge = tr.querySelector('.badge'); if (!a || !badge) return;
      var isP2 = p2 && (p2.compareDocumentPosition(tr) & Node.DOCUMENT_POSITION_FOLLOWING);
      var lv = badge.textContent.trim(), kind = tr.getAttribute('data-kind') || (isP2 ? 'design' : 'problem');
      if (!tr.hasAttribute('data-kind') && isP2 && /interview problem/.test(tr.textContent)) kind = 'problem';
      if (scope !== 'any' && scope !== kind) return;
      if (level !== 'any' && lv !== level) return;
      var sec = tr.closest('.map-sec'), h = sec && sec.querySelector('h3');
      // on the DSA map (inside pages/) links are page-relative; on a track index they already start with pages/
      var ref = a.getAttribute('href');
      out.push({ key: ref, href: inPages ? 'pages/' + ref : ref, title: a.textContent.trim(), level: lv, kind: kind, page: h ? h.textContent.trim() : '' });
    });
    return out;
  }

  function renderPanel(panel) {
    var o = state(), m = o.mock, a = m.active, html = '';
    if (a) {
      html += '<div class="mock-now"><span class="k">In progress</span> <a href="' + a.href.replace(/^pages\//, '') + '">' + escH(a.title) + '</a> · ' + escH(a.level) +
        '<p class="small muted">Use the timer chip at the bottom right to record the result or cancel.</p></div>';
    } else {
      // a track can fix the scope (data-scope="lld") and its own hint (data-hint)
      var fixed = panel.getAttribute('data-scope');
      html += '<div class="mock-form">' +
        (fixed ? '<input type="hidden" id="mock-scope" value="' + escH(fixed) + '">' :
        '<label>What<select id="mock-scope"><option value="problem">Coding problem</option><option value="design">System design question</option><option value="any">Either</option></select></label>') +
        '<label>Level<select id="mock-level"><option value="any">Any</option><option value="easy">Easy</option><option value="medium" selected>Medium</option><option value="hard">Hard</option></select></label>' +
        '<label>Minutes<select id="mock-mins"><option>15</option><option selected>25</option><option>35</option><option>45</option></select></label>' +
        '<button type="button" class="viz-btn primary" id="mock-go">Start</button></div>' +
        '<p class="small muted" id="mock-hint">' + escH(panel.getAttribute('data-hint') || 'Coding: 25 minutes is about one interview problem. Design: try 35 to 45 and sketch the answer first.') + '</p>';
    }
    var h = m.hist;
    if (h.length) {
      var by = {}; h.forEach(function (x) { var k = x.level; by[k] = by[k] || { n: 0, s: 0 }; by[k].n++; if (x.result === 'solved') by[k].s++; });
      html += '<div class="mock-stats">' + Object.keys(by).map(function (k) { return '<span class="var">' + escH(k) + ' <b>' + by[k].s + ' / ' + by[k].n + '</b></span>'; }).join('') + '</div>' +
        '<div class="k">Recent attempts</div><ol class="mock-hist">' + h.slice(0, 8).map(function (x) {
          return '<li class="r-' + x.result + '"><a href="' + x.href.replace(/^pages\//, '') + '">' + escH(x.title) + '</a> <span class="badge ' + (/^(easy|medium|hard)$/.test(x.level) ? x.level : 'medium') + '">' + escH(x.level) + '</span>' +
            '<span class="from">' + LABEL[x.result] + ' in ' + mm(x.secs) + (x.secs > x.limit ? ' (over time)' : '') + ' · ' + new Date(x.t).toLocaleDateString() + '</span></li>';
        }).join('') + '</ol>';
      var missed = h.filter(function (x) { return x.result !== 'solved'; });
      if (missed.length) html += '<p class="small">Redo the ones you missed in two days: they are the most useful practice you have.</p>';
    }
    panel.innerHTML = html;
    var go = document.getElementById('mock-go');
    if (go) go.addEventListener('click', function () {
      var scope = document.getElementById('mock-scope').value, level = document.getElementById('mock-level').value, mins = +document.getElementById('mock-mins').value;
      var rows = rowsOf(scope, level);
      if (!rows.length) { document.getElementById('mock-hint').textContent = 'Nothing matches that choice. Try another level.'; return; }
      var recent = {}; state().mock.hist.slice(0, 30).forEach(function (x) { recent[x.key] = 1; });
      var fresh = rows.filter(function (r) { return !recent[r.key]; }), pool = fresh.length ? fresh : rows;
      var pick = pool[Math.floor(Math.random() * pool.length)];
      var s = state(); s.mock.active = { key: pick.key, href: pick.href, title: pick.title, level: pick.level, kind: pick.kind, mins: mins, start: Date.now() }; P.save(s);
      location.href = pick.key;
    });
  }

  /* On the problem's own page: show the statement above the closed solution, so the reader
     can work without opening the answer. Statement = the leading "The problem / Example /
     Requirements" paragraphs; a design question is fully stated in its title. */
  function brief() {
    var a = state().mock.active; if (!a) return;
    var id = a.key.split('#')[1], d = id && document.getElementById(id);
    var page = d && d.hasAttribute('data-mock-page');
    if (!d || !(d.classList.contains('sol') || page) || location.pathname.indexOf(a.key.split('#')[0].replace(/^pages\//, '')) < 0) return;
    d.open = false;
    var parts = [], body = page ? d : d.querySelector('.sol-body');
    // a list straight after a labelled paragraph (e.g. the requirements) belongs to it
    if (body) for (var n = body.firstElementChild; n && (n.tagName === 'P' || (n.tagName === 'UL' && parts.length)); n = n.nextElementSibling) {
      if (n.tagName === 'UL') { parts.push(n.outerHTML); continue; }
      var lab = n.querySelector('strong'), t = lab ? lab.textContent : '';
      if (!/^(The problem|Problem|Example|Examples|Constraints|Requirements|What is being asked|Scope|Out of scope)/i.test(t)) break;
      parts.push(n.outerHTML);
    }
    var sum = d.querySelector('summary'); if (sum) { sum = sum.cloneNode(true); [].forEach.call(sum.querySelectorAll('.badge'), function (b) { b.remove(); }); }
    var q = sum ? sum.textContent.replace(/\s*·\s*system design\s*$/, '').trim() : a.title;
    if (page) q = d.getAttribute('data-mock-page') || a.title;
    var card = el('div', 'mock-brief', '<div class="k">Your mock ' + (a.kind === 'design' ? 'question' : 'problem') + ' · ' + a.mins + ' minutes</div>' +
      '<p class="q">' + escH(q) + '</p>' + parts.join('') +
      (page ? '<p class="small muted">The rest of the page is the worked design, hidden for now. Sketch your classes and code first, then show it and record the result with the timer chip.</p>' +
        '<button type="button" class="viz-btn mock-reveal">Show the worked design</button>'
        : '<p class="small muted">The worked answer below stays closed. Work it out first, then open it and record the result with the timer chip.</p>'));
    card.id = 'mock-brief';
    d.parentNode.insertBefore(card, d);
    // whole-page mock: hide everything after the brief until the reader asks for it
    if (page) {
      document.body.classList.add('mock-cover');
      card.querySelector('.mock-reveal').addEventListener('click', function () { document.body.classList.remove('mock-cover'); this.remove(); });
    }
    // point the address at the brief, so the anchor fix-up after load aligns to it, not to the answer
    if (history.replaceState) history.replaceState(null, '', '#mock-brief');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var panel = document.getElementById('mock-panel');
    if (panel) renderPanel(panel);
    brief();
    chip();
  });
})();
