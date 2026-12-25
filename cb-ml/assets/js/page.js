/* ============================================================
   page.js: small helpers for lesson pages written with styles.css
   (Foundations, Classical ML, LLMs in Use, Production, Beyond Text):
   copy buttons on code blocks, highlighting the current entry of
   an in-page contents box, and syntax highlighting.
   Navigation is built by site.js from manifest.js.
   ============================================================ */
(function () {
  "use strict";
  var doc = document;

  /* ---- Copy-code buttons -------------------------------------------------- */
  function setupCopy() {
    doc.querySelectorAll(".copybtn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var code = btn.closest(".codewrap").querySelector("code");
        var text = code ? code.innerText : "";
        navigator.clipboard.writeText(text).then(function () {
          var old = btn.textContent;
          btn.textContent = "Copied!"; btn.classList.add("copied");
          setTimeout(function () { btn.textContent = old; btn.classList.remove("copied"); }, 1400);
        });
      });
    });
  }

  /* ---- Scroll-spy: highlight the active TOC entry ------------------------- */
  function setupScrollSpy() {
    var links = Array.prototype.slice.call(doc.querySelectorAll(".toc a[href^='#']"));
    if (!links.length || !("IntersectionObserver" in window)) return;
    var map = {};
    links.forEach(function (l) {
      var id = l.getAttribute("href").slice(1);
      var el = doc.getElementById(id);
      if (el) map[id] = l;
    });
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          links.forEach(function (l) { l.classList.remove("active"); });
          if (map[en.target.id]) map[en.target.id].classList.add("active");
        }
      });
    }, { rootMargin: "-64px 0px -70% 0px" });
    Object.keys(map).forEach(function (id) { obs.observe(doc.getElementById(id)); });
  }

  /* ---- Syntax highlighting (if highlight.js loaded from CDN) -------------- */
  function highlight() {
    if (window.hljs && typeof window.hljs.highlightAll === "function") {
      try { window.hljs.highlightAll(); } catch (e) {}
    }
  }


  function init() {
    setupCopy();
    setupScrollSpy();
    highlight();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init);
  else init();
})();
