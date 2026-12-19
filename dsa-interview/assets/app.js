/* ============================================================
   DSA Interview Runbook — shared runtime
   1. Java syntax highlighter for <pre class="code"><code> blocks
   2. Page chrome: theme toggle, reading bar, side contents, copy buttons
   3. Minimum on-screen size for SVG diagram text on small screens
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
