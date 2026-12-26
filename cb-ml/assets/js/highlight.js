/* ============================================================
   highlight.js: colors for formulas and code, on every page.
   No library. Loaded with "defer" after site.js.

   Formulas
     <div class="formula"><div class="math">P(i) = e<sup>zᵢ</sup> / Σⱼ e<sup>zⱼ</sup></div> ... </div>
     <code class="fx">loss = −log P(correct)</code>      inline, inside a sentence
     <p><code>price = intercept + slope × size</code></p> a paragraph that holds only a formula
   Each part gets its own color: names, numbers, functions, operators, big symbols.

   Code
     <pre><code>…</code></pre>                  Python (the default)
     <pre data-lang="java"><code>…</code></pre> java, sql, bash, json, yaml, javascript, xml, dockerfile, text
   ============================================================ */
(function () {
  "use strict";
  var doc = document;

  function span(cls, text) {
    var s = doc.createElement("span");
    s.className = cls;
    s.textContent = text;
    return s;
  }

  /* ---------- formulas ---------- */
  var FX_FN = /^(log|ln|lg|exp|sqrt|softmax|sigmoid|tanh|relu|gelu|max|min|argmax|argmin|sum|mean|avg|var|std|cov|cos|sin|abs|count|median|sign|round|floor|ceil|len|norm|dot|clip|concat|sim|KL|Attn|Attention|MultiHead|FFN|LN|tf|idf|tfidf)$/;
  var FX_WORD = /^(a|an|of|the|at|this|that|for|in|over|who|per|to|and|or|vs|when|where|is|are|case|with|within|only|depends|on|not|by|if|else|otherwise|all|each|every|from|as|it|its|than|then|so|both|small|binary|exact|test|degree|freedom|between|before|after|one|least)$/i;
  var FX_TOKEN = new RegExp([
    "([Σ∑∏√∫∂∇∞][\\u1D62-\\u1D6A\\u2C7C\\u2080-\\u209C]*)",                                  // 1 big symbol (with a small index)
    "(\\d+(?:[.,]\\d+)*%?)",                                                                    // 2 number
    "([A-Za-z_\\u00C0-\\u024F\\u0370-\\u03FF][A-Za-z0-9_\\u00C0-\\u024F\\u0300-\\u036F\\u0370-\\u03FF\\u1D62-\\u1D6A\\u2C7C\\u2080-\\u209C\\u1D40\\u1D3A*'′]*)", // 3 name
    "([=+\\-−×·*/÷≈≠≤≥<>→←⇒↔∝^|∈∩∪±⊙⊕≪≫‖])",                                                    // 4 operator
    "([()\\[\\]{}])"                                                                            // 5 bracket
  ].join("|"), "g");

  function fxText(node) {
    var text = node.nodeValue;
    if (!/\S/.test(text)) return;
    var frag = doc.createDocumentFragment();
    var last = 0, m;
    FX_TOKEN.lastIndex = 0;
    while ((m = FX_TOKEN.exec(text))) {
      if (m.index > last) frag.appendChild(doc.createTextNode(text.slice(last, m.index)));
      var t = m[0], cls;
      if (m[1]) cls = "fx-sym";
      else if (m[2]) cls = "fx-num";
      else if (m[3]) {
        var next = text.slice(m.index + t.length).charAt(0);
        if (FX_FN.test(t) || (next === "(" && t.length <= 12)) cls = "fx-fn";
        else if (FX_WORD.test(t)) cls = "fx-word";
        else cls = "fx-var";
      }
      else if (m[4]) cls = "fx-op";
      else cls = "fx-par";
      frag.appendChild(span(cls, t));
      last = m.index + t.length;
    }
    if (last < text.length) frag.appendChild(doc.createTextNode(text.slice(last)));
    node.parentNode.replaceChild(frag, node);
  }

  function fxElement(el) {
    if (el.getAttribute("data-fx") === "done") return;
    el.setAttribute("data-fx", "done");
    var walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(fxText);
  }

  function formulas() {
    // A paragraph that holds nothing but one <code> with a formula in it becomes a display formula.
    doc.querySelectorAll("main p > code:only-child").forEach(function (code) {
      var p = code.parentNode;
      if (p.textContent.trim() !== code.textContent.trim()) return;
      if (!/ [=≈≤≥←] |[×÷√Σ]/.test(code.textContent)) return;
      code.classList.add("fx");
      p.classList.add("fx-block");
    });
    doc.querySelectorAll(".formula .math, .fx").forEach(fxElement);
  }

  /* ---------- code ---------- */
  function words(s) { var o = {}; s.split(" ").forEach(function (w) { o[w] = 1; }); return o; }

  var STR = "\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*'";
  var NUM = "\\b(?:0[xX][0-9a-fA-F_]+|\\d[\\d_]*(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)[fFlLdD]?\\b";
  var ID = "[A-Za-z_][A-Za-z0-9_]*";

  var LANGS = {
    python: {
      comment: "#[^\\n]*",
      string: "(?:\\b[rbfuRBFU]{1,2})?(?:\"\"\"[\\s\\S]*?\"\"\"|'''[\\s\\S]*?'''|" + STR + ")",
      deco: "@" + ID + "(?:\\." + ID + ")*",
      kw: words("and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case"),
      lit: words("True False None self cls")
    },
    java: {
      comment: "//[^\\n]*|/\\*[\\s\\S]*?\\*/",
      string: "\"\"\"[\\s\\S]*?\"\"\"|" + STR,
      deco: "@" + ID,
      kw: words("abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for if implements import instanceof int interface long native new package private protected public record return sealed short static super switch synchronized this throw throws transient try var void volatile while yield permits"),
      lit: words("true false null")
    },
    javascript: {
      comment: "//[^\\n]*|/\\*[\\s\\S]*?\\*/",
      string: "`[\\s\\S]*?`|" + STR,
      kw: words("async await break case catch class const continue default delete do else export extends finally for from function if import in instanceof let new of return static super switch this throw try typeof var void while yield"),
      lit: words("true false null undefined")
    },
    sql: {
      comment: "--[^\\n]*|/\\*[\\s\\S]*?\\*/",
      string: "'(?:''|[^'])*'",
      nocase: true,
      kw: words("select from where and or not in is null as on join left right inner outer full cross group by order having limit offset insert into values update set delete create table index view materialized drop alter add column primary key foreign references unique default check constraint with recursive union all distinct case when then else end exists between like ilike over partition window rows range preceding following current row asc desc using returning begin commit rollback explain analyze if replace function returns language extension interval filter lateral true false cast"),
      lit: words("")
    },
    bash: {
      comment: "(?:^|(?<=\\s))#[^\\n]*",
      string: STR,
      vars: "\\$\\{?[A-Za-z_][A-Za-z0-9_]*\\}?",
      flag: "(?<=\\s)--?[A-Za-z][A-Za-z0-9-]*",
      kw: words("if then else elif fi for in do done while case esac function export return exit set"),
      lit: words("")
    },
    json: {
      key: "\"(?:\\\\.|[^\"\\\\\\n])*\"(?=\\s*:)",
      string: STR,
      kw: words(""),
      lit: words("true false null")
    },
    yaml: {
      comment: "(?:^|(?<=\\s))#[^\\n]*",
      key: "(?:^|(?<=\\n))[ \\t-]*[A-Za-z_][A-Za-z0-9_./-]*(?=:(?:\\s|$))",
      string: STR,
      kw: words(""),
      lit: words("true false null yes no")
    },
    xml: {
      comment: "<!--[\\s\\S]*?-->",
      key: "</?[A-Za-z][A-Za-z0-9:._-]*|/?>",
      string: STR,
      kw: words(""),
      lit: words("")
    },
    dockerfile: {
      comment: "(?:^|(?<=\\n))\\s*#[^\\n]*",
      string: STR,
      vars: "\\$\\{?[A-Za-z_][A-Za-z0-9_]*\\}?",
      kw: words("FROM RUN CMD COPY ADD ENV ARG EXPOSE ENTRYPOINT WORKDIR USER VOLUME LABEL HEALTHCHECK AS"),
      lit: words("")
    }
  };
  LANGS.py = LANGS.python; LANGS.js = LANGS.javascript; LANGS.sh = LANGS.bash; LANGS.shell = LANGS.bash;
  LANGS.yml = LANGS.yaml; LANGS.html = LANGS.xml; LANGS.postgres = LANGS.sql;

  function buildRegex(L) {
    if (L.re) return L.re;
    var parts = [], names = [];
    ["comment", "key", "string", "deco", "vars", "flag"].forEach(function (k) {
      if (L[k]) { parts.push("(" + L[k] + ")"); names.push(k); }
    });
    parts.push("(" + NUM + ")"); names.push("num");
    parts.push("(" + ID + ")"); names.push("id");
    L.names = names;
    try { L.re = new RegExp(parts.join("|"), "gm"); }
    catch (e) { L.re = null; }       // an old browser without lookbehind: leave the code plain
    return L.re;
  }

  function codeBlock(code, lang) {
    var L = LANGS[lang];
    if (!L || code.children.length) return;
    var re = buildRegex(L);
    if (!re) return;
    var text = code.textContent;
    var frag = doc.createDocumentFragment();
    var last = 0, m, prev = "";
    re.lastIndex = 0;
    while ((m = re.exec(text))) {
      if (m[0] === "") { re.lastIndex++; continue; }
      var kind = "";
      for (var i = 0; i < L.names.length; i++) if (m[i + 1] !== undefined) { kind = L.names[i]; break; }
      var t = m[0], cls = "";
      if (kind === "comment") cls = /^#[>~] ?/.test(t) ? "hl-out" : "hl-com";
      else if (kind === "string") cls = "hl-str";
      else if (kind === "key") cls = "hl-key";
      else if (kind === "deco") cls = "hl-dec";
      else if (kind === "vars") cls = "hl-var";
      else if (kind === "flag") cls = "hl-flag";
      else if (kind === "num") cls = "hl-num";
      else {
        var w = L.nocase ? t.toLowerCase() : t;
        var next = text.charAt(m.index + t.length);
        if (L.kw[w] === 1) cls = "hl-kw";
        else if (L.lit[w] === 1) cls = "hl-lit";
        else if (prev === "def" || prev === "class" || prev === "function") cls = "hl-def";
        else if (next === "(") cls = "hl-fn";
        else if (/^[A-Z][a-z]/.test(t) && !L.nocase) cls = "hl-cls";
        prev = t;
      }
      if (!cls) continue;                       // plain name: stays in the next text run
      if (m.index > last) frag.appendChild(doc.createTextNode(text.slice(last, m.index)));
      frag.appendChild(span(cls, t));
      last = m.index + t.length;
    }
    if (last < text.length) frag.appendChild(doc.createTextNode(text.slice(last)));
    code.textContent = "";
    code.appendChild(frag);
  }

  function code() {
    doc.querySelectorAll("pre > code").forEach(function (c) {
      var pre = c.parentNode;
      var lang = pre.getAttribute("data-lang") || (/language-([\w-]+)/.exec(c.className) || [])[1] || "python";
      try { codeBlock(c, lang.toLowerCase()); } catch (e) {}
    });
  }

  function init() { formulas(); code(); }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init);
  else init();
})();
