/* ============================================================
   DSA Interview Runbook — shared runtime
   1. Stepper: step-through engine for inline SVG animations
   2. Java syntax highlighter for <pre class="code"><code> blocks
   No external dependencies.
   ============================================================ */

/* ---------- 1. Stepper animation engine ----------
   Usage (per animation, in a page-level <script>):

     <div class="anim" id="myAnim">
       <svg viewBox="...">...</svg>
       <div class="anim-caption"></div>
       <div class="anim-controls"></div>
     </div>

     new Stepper('myAnim', {
       totalSteps: 6,
       captions: ['step 0 text', 'step 1 text', ...],   // length totalSteps
       apply: function (svg, step) {
         // Idempotent: set the FULL visual state for `step` (0-based).
         // Helpers: Stepper.setClass(svg, '#id', 'active', bool)
         //          Stepper.movePtr(svg, '#ptr', x, y)
       },
       intervalMs: 1400   // optional, default 1400
     });
*/
function Stepper(rootId, opts) {
  var root = document.getElementById(rootId);
  if (!root) return;
  var svg = root.querySelector('svg');
  var captionEl = root.querySelector('.anim-caption');
  var controls = root.querySelector('.anim-controls');
  var total = opts.totalSteps;
  var captions = opts.captions || [];
  var interval = opts.intervalMs || 1400;
  var step = 0;
  var timer = null;

  controls.innerHTML =
    '<button type="button" class="primary" data-a="play">▶ Play</button>' +
    '<button type="button" data-a="prev">◀ Step back</button>' +
    '<button type="button" data-a="next">Step ▶</button>' +
    '<button type="button" data-a="reset">↺ Reset</button>' +
    '<span class="step-ind"></span>';

  var playBtn = controls.querySelector('[data-a="play"]');
  var indEl = controls.querySelector('.step-ind');

  function render() {
    opts.apply(svg, step);
    if (captionEl) captionEl.textContent = captions[step] || '';
    indEl.textContent = (step + 1) + ' / ' + total;
  }
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
    playBtn.textContent = '▶ Play';
  }
  function next(fromTimer) {
    if (step < total - 1) { step++; render(); }
    else if (fromTimer) stop();
  }
  controls.addEventListener('click', function (e) {
    var a = e.target.getAttribute && e.target.getAttribute('data-a');
    if (!a) return;
    if (a === 'next') { stop(); next(false); }
    if (a === 'prev') { stop(); if (step > 0) { step--; render(); } }
    if (a === 'reset') { stop(); step = 0; render(); }
    if (a === 'play') {
      if (timer) { stop(); return; }
      if (step >= total - 1) step = 0;
      render();
      playBtn.textContent = '⏸ Pause';
      timer = setInterval(function () { next(true); }, interval);
    }
  });
  render();
}

/* Helpers for apply() callbacks */
Stepper.setClass = function (svg, selector, cls, on) {
  svg.querySelectorAll(selector).forEach(function (el) {
    el.classList.toggle(cls, !!on);
  });
};
Stepper.movePtr = function (svg, selector, x, y) {
  svg.querySelectorAll(selector).forEach(function (el) {
    el.style.transform = 'translate(' + x + 'px,' + (y || 0) + 'px)';
  });
};
Stepper.setText = function (svg, selector, text) {
  var el = svg.querySelector(selector);
  if (el) el.textContent = text;
};

/* ---------- 2. Syntax highlighter (Java-flavoured, good enough for pseudo-code) ----------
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

  /* ---------- 3. Page chrome: theme, reading bar, side contents, copy buttons ---------- */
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
})();
