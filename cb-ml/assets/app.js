/* =============================================================================
   cb-ml · shared behaviour for every page
   - Single source of truth for the site map (nav drawer + landing cards)
   - Nav drawer open/close, active-link highlighting
   - Theme toggle (persisted), copy-code buttons, scroll-spy TOC
   Pure vanilla JS. No build step. Loaded with `defer` on every page.
   ========================================================================== */

/* ---------------------------------------------------------------------------
   SITE MAP — the ONE place to edit when a page is built or added.
   Flip `soon:true` -> remove it when a page goes live; the drawer nav AND the
   landing-page cards both read from this array, so they stay in sync.
   --------------------------------------------------------------------------- */
window.CBML_NAV = [
  {
    part: "Part 1",
    label: "Foundations & Concepts",
    items: [
      { href: "p1-what-is-ml.html", title: "What is Machine Learning?",
        desc: "What machine learning is, in plain words: learning from examples, features and labels, training and prediction, and the steps of a project from start to finish." },
      { href: "p4-when-to-use-ml.html", title: "When to Use ML: Start With the Cheapest Tool",
        desc: "How to choose the cheapest tool that works: plain rules, classical ML, deep learning or an LLM. With hardware and cost for each." },
      { href: "p1-classical-ml.html", title: "Classical Machine Learning",
        desc: "The models to try first on data in rows and columns: linear and logistic regression, decision trees, random forests, boosted trees, k-NN and k-means." },
      { href: "p3-fitting-generalization.html", title: "Overfitting & Generalization",
        desc: "Why a model can do well in training and badly on new data, and how to prevent it: overfitting, regularization and data leakage." },
      { href: "p1-neural-networks.html", title: "Neural Networks & Deep Learning",
        desc: "How a network learns, from one neuron to many layers: make a prediction, measure the error, adjust the weights. And when to choose it." },
      { href: "p1-tokenization-embeddings.html", title: "Tokenization, Embeddings & NLP",
        desc: "How text becomes numbers: splitting text into tokens, turning tokens into vectors, and keeping track of word order." },
      { href: "p1-transformers.html", title: "Transformers & Self-Attention",
        desc: "The design behind every modern language model. How each word looks at the other words (self-attention), step by step." },
      { href: "p1-genai-llm-slm.html", title: "GenAI, LLMs & SLMs",
        desc: "How a language model writes text one token at a time, the settings that control it, and when a small model is enough." },
    ],
  },
  {
    part: "Part 2",
    label: "Classical ML in Depth",
    items: [
      { href: "ml-regression.html", title: "Regression: Predicting a Number", soon: true,
        desc: "How a model predicts a price, a demand or a duration: fitting a line, measuring the error in real units, and keeping weights small with ridge and lasso." },
      { href: "ml-feature-engineering.html", title: "Feature Engineering", soon: true,
        desc: "How to turn raw database rows into columns a model can learn from: missing values, categories, dates, text and totals over time." },
      { href: "ml-boosting.html", title: "Boosted Trees: XGBoost, LightGBM & CatBoost", soon: true,
        desc: "The usual winner on data in rows and columns: many small trees, each one correcting the errors of the trees before it." },
      { href: "ml-validation-tuning.html", title: "Validation & Hyperparameter Tuning", soon: true,
        desc: "How to compare models honestly and pick their settings: cross-validation, splits by group and by time, and faster ways to search." },
      { href: "ml-unsupervised.html", title: "Unsupervised Learning: Finding Structure Without Labels", soon: true,
        desc: "Grouping similar customers, squeezing many columns into a few, and spotting rows that look wrong, all without labeled examples." },
      { href: "ml-explainability.html", title: "Explaining Model Predictions", soon: true,
        desc: "How to answer why a model gave a prediction: feature importance, SHAP values, and what these explanations cannot tell you." },
      { href: "ml-time-series.html", title: "Time Series & Forecasting", soon: true,
        desc: "Predicting next week from the past: trend and seasonality, simple baselines, lag features, and testing without looking ahead." },
      { href: "ml-recommenders.html", title: "Recommenders & Ranking", soon: true,
        desc: "How a shop or a feed picks what to show you: learning from clicks and purchases, finding candidates, ranking them, and measuring the list." },
      { href: "ml-survival.html", title: "Survival Analysis: Predicting When", soon: true,
        desc: "Predicting how long until something happens, such as a customer leaving, when for many customers it has not happened yet." },
    ],
  },
  {
    part: "Part 3",
    label: "Deep Learning Beyond Text",
    items: [
      { href: "dl-computer-vision.html", title: "Computer Vision", soon: true,
        desc: "How a network reads an image: small filters that find edges and shapes, reusing a trained model, and finding objects in a photo." },
      { href: "dl-generative-models.html", title: "Autoencoders, VAEs & GANs", soon: true,
        desc: "Networks that compress data and create new examples: how each one works, what it is used for, and how they led to today's image generators." },
      { href: "dl-graph-neural-networks.html", title: "Graph Neural Networks", soon: true,
        desc: "Learning from connections, such as payments between accounts: how each node gathers information from its neighbors." },
      { href: "dl-reinforcement-learning.html", title: "Reinforcement Learning Basics", soon: true,
        desc: "Learning by trial and reward: states, actions, Q-learning step by step, and how the same idea trains language models." },
      { href: "p4-multimodal.html", title: "Multimodal Models: Text, Images & Audio",
        desc: "Models that work with images and audio as well as text: matching images to text, describing images, and creating them." },
    ],
  },
  {
    part: "Part 4",
    label: "Building with LLMs",
    items: [
      { href: "p2-prompt-engineering.html", title: "Prompt Engineering",
        desc: "How to write instructions a model follows: examples in the prompt, step-by-step reasoning, JSON output, and defense against prompt injection." },
      { href: "p2-vector-db-embeddings.html", title: "Vector DBs & Embeddings",
        desc: "How to search by meaning: comparing vectors, finding close ones quickly, and combining this with filters and keyword search." },
      { href: "p2-rag.html", title: "RAG",
        desc: "How to make an LLM answer from your own documents: split them, search them, re-order the results, and measure the answers." },
      { href: "p2-agents.html", title: "Agents & Tool Use",
        desc: "An LLM that works in a loop and calls tools: function calling, memory, the MCP standard, and how to test an agent." },
      { href: "p2-context-engineering.html", title: "Context Engineering for Agents", soon: true,
        desc: "How to decide what a model sees at each step: instructions, search results, memory and tool output, all within a limited space." },
    ],
  },
  {
    part: "Part 5",
    label: "Train · Tune · Optimize · Evaluate",
    items: [
      { href: "p3-fine-tuning.html", title: "Fine-tuning & PEFT",
        desc: "How to train an existing model on your own examples at low cost (LoRA, QLoRA), how models learn human preferences, and when not to fine-tune." },
      { href: "p3-inference-optimization.html", title: "Inference Optimization",
        desc: "How to make an LLM answer faster and cheaper: reusing earlier work (KV cache), smaller numbers (quantization) and batching." },
      { href: "p3-metrics-evaluation.html", title: "Metrics & Evaluation",
        desc: "How to tell if a model is good: precision, recall, choosing a threshold, and scoring LLM answers that have no single right version." },
    ],
  },
  {
    part: "Part 6",
    label: "Production & Problem-Solving",
    items: [
      { href: "p4-mlops-production.html", title: "MLOps & Production",
        desc: "How to run a model in production: notice when live data changes, release new versions safely, and protect personal data." },
      { href: "prod-ml-data.html", title: "ML Data in Production", soon: true,
        desc: "Keeping the data a model sees in production the same as in training: feature stores, late data, and when to retrain." },
      { href: "prod-java-serving.html", title: "Serving Tabular Models from Java & Spring", soon: true,
        desc: "From a trained XGBoost model to a Spring Boot endpoint: export to ONNX, read features from Postgres, predict, and check the results match." },
      { href: "prod-experimentation.html", title: "Experiments: A/B Tests, Bandits & Uplift", soon: true,
        desc: "How to prove a model helps: how many users a test needs, reading the result, and shifting traffic to the better option." },
      { href: "prod-fairness-privacy.html", title: "Fairness & Privacy", soon: true,
        desc: "How to check that a model treats groups of people fairly, why it can go wrong, and how to protect the people in your data." },
      { href: "p4-problem-solving.html", title: "From Business Problem to ML Solution",
        desc: "Worked cases that go from a business problem to the right mix of rules, ML and LLMs." },
    ],
  },
  {
    part: "Reference",
    label: "Look-ups",
    items: [
      { href: "glossary.html", title: "Glossary",
        desc: "Every abbreviation and term used on this site, explained in one or two plain sentences." },
    ],
  },
];

(function () {
  "use strict";
  var doc = document;

  /* ---- current page filename (for active-link highlighting) --------------- */
  var current = location.pathname.split("/").pop() || "index.html";

  /* ---- Build the drawer navigation from CBML_NAV -------------------------- */
  function buildDrawerNav() {
    var nav = doc.getElementById("drawerNav");
    if (!nav) return;
    var html = '<a class="navlink' + (current === "index.html" ? " active" : "") +
               '" href="index.html">⌂ &nbsp;Home</a>';
    window.CBML_NAV.forEach(function (group) {
      html += '<div class="navgroup"><div class="navgroup__label">' +
              group.part + " · " + group.label + "</div>";
      group.items.forEach(function (it) {
        var isActive = it.href === current;
        html += '<a class="navlink' + (isActive ? " active" : "") + (it.soon ? " soon" : "") +
                '" href="' + it.href + '">' + it.title +
                (it.soon ? '<span class="tag">soon</span>' : "") + "</a>";
      });
      html += "</div>";
    });
    nav.innerHTML = html;
  }

  /* ---- Build landing-page cards from CBML_NAV (index only) ---------------- */
  function buildCards() {
    window.CBML_NAV.forEach(function (group) {
      var host = doc.querySelector('.cardgrid[data-part="' + group.part + '"]');
      if (!host) return;
      var html = "";
      group.items.forEach(function (it) {
        html += '<a class="card' + (it.soon ? " soon" : "") + '" href="' + it.href + '">' +
                  '<div class="card__part">' + group.part + "</div>" +
                  '<div class="card__title">' + it.title + "</div>" +
                  '<p class="card__desc">' + (it.desc || "") + "</p>" +
                  (it.soon ? '<span class="card__soon">Coming soon</span>' : "") +
                "</a>";
      });
      host.innerHTML = html;
    });
  }

  /* ---- Auto-wire prev/next from the site map (built pages only) ----------
     A page opts in with <nav class="pagenav" id="pageNav"></nav>. We link only
     to NON-soon (built) neighbours, so forward links are never broken; when the
     next page is flipped live, the link appears automatically. */
  function buildPageNav() {
    var host = doc.getElementById("pageNav");
    if (!host) return;
    var flat = [];
    window.CBML_NAV.forEach(function (g) {
      if (g.part === "Reference") return;          // look-up pages sit outside the reading order
      g.items.forEach(function (it) { flat.push(it); });
    });
    var built = flat.filter(function (it) { return !it.soon; });
    var idx = built.findIndex(function (it) { return it.href === current; });
    if (idx === -1) return;                       // current page not in the built list
    var prev = idx > 0 ? built[idx - 1] : { href: "index.html", title: "Home", dir: "← Home" };
    var next = idx < built.length - 1 ? built[idx + 1] : { href: "index.html", title: "All topics", dir: "Home →" };
    host.innerHTML =
      '<a class="prev" href="' + prev.href + '"><div class="dir">' + (prev.dir || "← Previous") +
        '</div><div class="ttl">' + prev.title + "</div></a>" +
      '<a class="next" href="' + next.href + '"><div class="dir">' + (next.dir || "Next →") +
        '</div><div class="ttl">' + next.title + "</div></a>";
  }

  /* ---- Nav drawer open / close ------------------------------------------- */
  function setupDrawer() {
    var drawer = doc.getElementById("drawer");
    var scrim  = doc.getElementById("scrim");
    var openBtn = doc.getElementById("menuBtn");
    if (!drawer || !scrim || !openBtn) return;
    function open()  { drawer.classList.add("open"); scrim.classList.add("show"); openBtn.setAttribute("aria-expanded", "true"); }
    function close() { drawer.classList.remove("open"); scrim.classList.remove("show"); openBtn.setAttribute("aria-expanded", "false"); }
    openBtn.addEventListener("click", open);
    scrim.addEventListener("click", close);
    doc.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    drawer.addEventListener("click", function (e) { if (e.target.closest("a")) close(); });
  }

  /* ---- Theme toggle (persisted) ------------------------------------------ */
  function setupTheme() {
    var btn = doc.getElementById("themeBtn");
    var root = doc.documentElement;
    function label() {
      if (!btn) return;
      var dark = root.getAttribute("data-theme") !== "light";
      btn.textContent = dark ? "☼" : "☾";       /* sun / moon */
      btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    }
    label();
    if (btn) btn.addEventListener("click", function () {
      var light = root.getAttribute("data-theme") === "light";
      root.setAttribute("data-theme", light ? "dark" : "light");
      try { localStorage.setItem("cbml-theme", light ? "dark" : "light"); } catch (e) {}
      label();
    });
  }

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

  /* ---- init --------------------------------------------------------------- */
  function init() {
    buildDrawerNav();
    buildCards();
    buildPageNav();
    setupDrawer();
    setupTheme();
    setupCopy();
    setupScrollSpy();
    highlight();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init);
  else init();
})();
