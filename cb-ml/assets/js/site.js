/* ============================================================
   site.js: builds everything the pages share, from window.SITE_MANIFEST:
   the header (menu button, breadcrumb, progress bar), the contents
   drawer (parts > modules > pages), the breadcrumb above the title,
   the previous/next links and the reading progress.
   Lesson pages only need  <body data-page="module-folder/page-slug">.
   Root pages (index, glossary, interview index) have no data-page
   and get no breadcrumb or previous/next links.
   ============================================================ */
(function () {
  "use strict";
  var M = window.SITE_MANIFEST;
  if (!M) return;

  var READ_KEY = "cb-ml-read";

  /* Flat list of pages in reading order. */
  var flat = [];
  M.parts.forEach(function (part, pi) {
    part.num = pi + 1;
    part.modules.forEach(function (mod) {
      mod.part = part;
      mod.pages.forEach(function (p, i) {
        flat.push({
          id: mod.slug + "/" + p.slug,
          part: part, mod: mod, page: p, n: i + 1,
          code: mod.code + "." + (i + 1),
          href: mod.slug + "/" + p.slug + ".html"
        });
      });
    });
  });
  var byId = {};
  flat.forEach(function (e) { byId[e.id] = e; });

  /* ---------- reading progress ---------- */
  function load(key) {
    try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch (e) { return []; }
  }
  function saveRead(set) {
    try { localStorage.setItem(READ_KEY, JSON.stringify(Array.from(set))); } catch (e) {}
  }
  /* Before the tracks were merged, three of them kept their own list of read pages. Carry those over once. */
  function legacy(read) {
    var done;
    try { done = localStorage.getItem(READ_KEY + "-carried"); } catch (e) { return; }
    if (done) return;
    var moved = {
      "02-encoder-from-scratch": "m06l-encoder-lab", "03-model-families": "m06-model-families",
      "04-classification": "n02-classification", "05-extraction": "n03-extraction", "06-text-to-text": "n04-text-to-text",
      "07-similarity-search": "n05-similarity-search", "08-fine-tuning": "n06-fine-tuning", "09-evaluation": "n07-evaluation",
      "10-production": "p2-serving-text-models", "11-pipelines": "p3-end-to-end-systems", "12-interview": "ri-interview"
    };
    /* pages that went to another module, or were merged into another page */
    var single = {
      "03-model-families/embedding-models-and-choosing-a-family": "m09-sentence-embeddings/embedding-models-and-choosing-a-family",
      "07-similarity-search/hybrid-search-and-reranking": "m12-your-stack/reranking-and-retrieval-quality",
      "10-production/nlp-from-java-and-spring": "p1-ml-in-production/serving-from-java"
    };
    var rules = [
      ["cbml-read", function (m, p) { return "m" + m + "/" + p; }],
      ["cbnlp-read", function (m, p) { return single[m + "/" + p] || (moved[m] || "n" + m) + "/" + p; }],
      ["cbmath-read", function (m, p) { return "rm-math/" + p; }]
    ];
    rules.forEach(function (r) {
      load(r[0]).forEach(function (old) {
        var s = String(old).split("/");
        if (s.length !== 2) return;
        var id = r[1](s[0], s[1]);
        if (byId[id]) read.add(id);
      });
    });
    saveRead(read);
    try { localStorage.setItem(READ_KEY + "-carried", "1"); } catch (e) {}
  }

  var read = new Set(load(READ_KEY));
  legacy(read);

  var pageId = document.body.dataset.page || null;
  var cur = pageId ? byId[pageId] : null;
  var root = pageId ? "../" : "";            /* lesson pages sit one folder below the course root */
  var idx = cur ? flat.indexOf(cur) : -1;
  if (cur) { read.add(pageId); saveRead(read); }

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function doneIn(pages, slug) {
    return pages.filter(function (p) { return read.has(slug + "/" + p.slug); }).length;
  }
  function partLabel(part) { return "Part " + part.num + " · " + part.title; }

  /* ---------- header ---------- */
  var header = el("header", "site-header");
  var bar = el("div", "bar");
  var menuBtn = el("button", "menu-btn", "&#9776;");
  menuBtn.setAttribute("aria-label", "Open the contents");
  bar.appendChild(menuBtn);
  var crumbHtml = '<a href="' + root + 'index.html"><span class="site-name">' + esc(M.title) + "</span></a>";
  if (cur) crumbHtml += " · " + esc(cur.mod.code) + " " + esc(cur.mod.title);
  bar.appendChild(el("div", "crumb", crumbHtml));
  header.appendChild(bar);
  var track = el("div", "progress-track");
  var fill = el("div", "progress-fill");
  track.appendChild(fill);
  header.appendChild(track);
  document.body.insertBefore(header, document.body.firstChild);
  if (cur) fill.style.width = (((idx + 1) / flat.length) * 100).toFixed(1) + "%";

  /* ---------- contents drawer: parts > modules > pages ---------- */
  var overlay = el("div", "toc-overlay");
  var drawer = el("nav", "toc-drawer");
  drawer.setAttribute("aria-label", "Contents");

  var tocTitle = el("div", "toc-title", '<a href="' + root + 'index.html">' + esc(M.title) + "</a>");
  var closeBtn = el("button", "toc-close", "&#10005;");
  closeBtn.setAttribute("aria-label", "Close the contents");
  tocTitle.appendChild(closeBtn);
  drawer.appendChild(tocTitle);
  drawer.appendChild(el("div", "toc-links",
    '<a href="' + root + flat[0].href + '">Course guide</a>' +
    '<a href="' + root + 'glossary.html">Glossary</a>' +
    '<a href="' + root + 'interview-index.html">Interview questions</a>'));

  /* Which part is open: the one being read, or on a root page the one to continue with. */
  var firstUnread = null;
  for (var k = 0; k < flat.length; k++) { if (!read.has(flat[k].id)) { firstUnread = flat[k]; break; } }
  var focus = cur || firstUnread || flat[0];
  var currentLink = null;

  M.parts.forEach(function (part) {
    var pd = el("details", "toc-part");
    if (part === focus.part) pd.open = true;
    var total = 0, done = 0;
    part.modules.forEach(function (m) { total += m.pages.length; done += doneIn(m.pages, m.slug); });
    pd.appendChild(el("summary", "part-head",
      '<span class="part-num">Part ' + part.num + '</span><span class="part-title">' + esc(part.title) + "</span>" +
      '<span class="pct">' + (done ? done + "/" + total : total) + "</span>"));
    part.modules.forEach(function (mod) {
      var md = el("details", "toc-module");
      if (cur ? mod === cur.mod : (part === focus.part && mod === focus.mod)) md.open = true;
      var d = doneIn(mod.pages, mod.slug);
      md.appendChild(el("summary", "mod-head",
        '<span class="mod-code">' + esc(mod.code) + '</span><span class="mod-title">' + esc(mod.title) + "</span>" +
        '<span class="mod-pct">' + (d ? d + "/" + mod.pages.length : mod.pages.length) + "</span>"));
      mod.pages.forEach(function (p) {
        var id = mod.slug + "/" + p.slug;
        var a = el("a", "toc-page" + (id === pageId ? " current" : ""));
        a.href = root + id + ".html";
        if (id === pageId) { a.setAttribute("aria-current", "page"); currentLink = a; }
        a.innerHTML = '<span class="tick">' + (read.has(id) ? "✓" : "") + "</span><span>" + esc(p.title) + "</span>";
        md.appendChild(a);
      });
      pd.appendChild(md);
    });
    drawer.appendChild(pd);
  });

  document.body.appendChild(overlay);
  document.body.appendChild(drawer);
  document.body.classList.add("has-toc");
  if (currentLink) drawer.scrollTop = Math.max(0, currentLink.offsetTop - drawer.clientHeight / 2);

  function openToc() { document.body.classList.add("toc-open"); }
  function closeToc() { document.body.classList.remove("toc-open"); }
  menuBtn.addEventListener("click", openToc);
  closeBtn.addEventListener("click", closeToc);
  overlay.addEventListener("click", closeToc);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeToc(); });
  /* On the deployed site a shared header replaces ours; its "Topics" button clicks .menu-btn (home/site/nav.js). */

  /* ---------- breadcrumb above the title, previous/next below the page ---------- */
  var main = document.querySelector("main") || document.body;
  if (cur) {
    var crumb = el("p", "page-crumb",
      '<a href="' + root + "index.html#part-" + esc(cur.part.key) + '">Part ' + cur.part.num + " · " + esc(cur.part.short) + "</a>" +
      '<span class="sep">›</span>' + esc(cur.mod.code) + " · " + esc(cur.mod.title) +
      '<span class="sep">›</span><span class="pos">' + esc(cur.code) + " · page " + cur.n + " of " + cur.mod.pages.length + "</span>");
    main.insertBefore(crumb, main.firstChild);

    var pager = el("div", "pager");
    var prev = idx > 0 ? flat[idx - 1] : null, next = idx < flat.length - 1 ? flat[idx + 1] : null;
    var link = function (e, cls, dir) {
      var a = el("a", cls, '<span class="dir">' + dir + '</span><br><span class="dest">' + esc(e.code) + " · " + esc(e.page.title) + "</span>");
      a.href = root + e.href;
      return a;
    };
    if (prev) pager.appendChild(link(prev, "prev", prev.part !== cur.part ? "&#8592; Previous part" : "&#8592; Previous"));
    if (next) {
      pager.appendChild(link(next, "next", next.part !== cur.part ? "Next part &#8594;" : "Next &#8594;"));
    } else {
      var end = el("a", "next", '<span class="dir">End of the course</span><br><span class="dest">Back to the contents</span>');
      end.href = root + "index.html";
      pager.appendChild(end);
    }
    main.appendChild(pager);
  }

  /* ---------- index.html helpers ---------- */
  var slot = document.getElementById("continue-slot");
  if (slot) {
    var target = firstUnread || flat[0];
    slot.innerHTML = '<a class="continue-btn" href="' + target.href + '">' +
      (!firstUnread ? "Re-read from the start" : (read.size ? "Continue &#8594; " : "Start &#8594; ") + esc(target.page.title)) + "</a>";
  }
  /* <div id="course-outline"> is filled with one section per part and one card per module. */
  var outline = document.getElementById("course-outline");
  if (outline) {
    var html = "";
    M.parts.forEach(function (part) {
      var n = 0;
      part.modules.forEach(function (m) { n += m.pages.length; });
      html += '<section class="part-block" id="part-' + esc(part.key) + '"><h2><span class="part-kicker">Part ' + part.num + "</span>" +
        esc(part.title) + ' <span class="part-count">' + n + " pages</span></h2><p class=\"part-desc\">" + esc(part.desc) + "</p>";
      part.modules.forEach(function (mod) {
        var d = doneIn(mod.pages, mod.slug);
        html += '<div class="module-card"><div class="mod-num">' + esc(mod.code) + " · " + mod.pages.length + (mod.pages.length === 1 ? " page" : " pages") + "</div>" +
          '<h3><a href="' + mod.slug + "/" + mod.pages[0].slug + '.html">' + esc(mod.title) + "</a></h3>" +
          '<p class="mod-desc">' + esc(mod.desc) + (d ? ' <span class="mod-progress">' + d + "/" + mod.pages.length + " read</span>" : "") + "</p>" +
          '<p class="mod-pages">' + mod.pages.map(function (p) {
            var id = mod.slug + "/" + p.slug;
            return '<a href="' + id + '.html">' + (read.has(id) ? '<span class="tick">✓</span> ' : "") + esc(p.title) + "</a>";
          }).join(" · ") + "</p></div>";
      });
      html += "</section>";
    });
    outline.innerHTML = html;
    if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  }
  /* <span data-count="pages"> and <span data-count="modules"> show the current totals. */
  var modules = 0;
  M.parts.forEach(function (p) { modules += p.modules.length; });
  document.querySelectorAll("[data-count]").forEach(function (n) {
    var w = n.getAttribute("data-count");
    n.textContent = w === "pages" ? flat.length : w === "modules" ? modules : w === "parts" ? M.parts.length : n.textContent;
  });
})();
