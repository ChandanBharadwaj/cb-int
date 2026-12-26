# AI & Machine Learning: page authoring guide

Read `README.md` first for the structure of the course, and `../tools/ml/STYLE.md` for the writing rules.

Every lesson is one file, `cb-ml/<module-folder>/<page-slug>.html`, with `<body data-page="<module-folder>/<page-slug>">`.
Page order, titles, module codes and folder names live in `assets/js/manifest.js`. A page that is not in the manifest
gets no place in the contents, no breadcrumb and no previous/next links. `assets/js/site.js` builds all of those.

There are two page skeletons. Use the one of the module you are writing in, and copy a neighbor page exactly:

| Modules | Stylesheet | Reference page |
|---|---|---|
| S1, C1, C2, A1, X1, most of P1, P3.8 and the recap pages (`recap-*.html`) | `assets/styles.css`, `<main id="main">`, `assets/js/page.js` | `c1-core-toolkit/regression.html` |
| M0 to M12 (the Missing Middle), RM | `assets/css/site.css`, `<main id="content">`, `assets/js/stepplayer.js` for animations | `m05-transformer/self-attention-qkv.html` |
| N0 to N7, M6L, M6.6 to M6.8, M9.7, P2, P3.1 to P3.7, RI | `assets/css/site.css`, `<main id="content">` | `n00-orientation/the-nlp-task-map.html` |

All pages also load `assets/css/chrome.css` (header, contents, breadcrumb, previous/next) and `manifest.js` + `site.js`.

## The Missing Middle (Part 3, M0 to M12) has fixed rules

Part 3 is the core of the course, and other parts point into it by code. Keep these rules when you edit it:

- Do not renumber or reorder M0 to M12. Add a page at the end of a module. The one exception is the closing page
  of M12, which stays last.
- Only material that opens a black box belongs here. How to use a model on a task goes to Part 4, product design to Part 5,
  operations to Part 6.
- Teach only the math the next page needs, and show it with numbers the reader can check by hand.
- Every lesson has a step-through animation, a "Real numbers" box, a "Build" box and a "Connect the dots" box.
  "Connect the dots" must name an effect on latency, memory, cost or accuracy in a real system (search, a chatbot,
  an extraction job). `python3 ../tools/ml/check_connect.py` lists the boxes that do not.
  The lab M6L and the lessons that came from the text-task track keep their own skeleton but carry a "Connect the dots" box too.
- M4 covers RNNs and seq2seq only as far as needed to show why attention was invented. Further detail goes into
  `<details class="optional"><summary>Optional: …</summary>…</details>`.
- M9 (all-MiniLM), M10 (GLiNER) and M12 (RAG and agents rebuilt) close the loop: they take a tool the reader calls and open it completely.
  M12.5 turns that knowledge into debugging: from a symptom to the mechanism behind it.
- A module may end with one-page recaps (`recap-*.html`). A recap adds nothing new; it names the lessons that hold the detail.

## A topic is explained once

Every topic has one page that owns its explanation (the table in `README.md` lists the ones that used to be taught twice).
A later page that needs the topic gives a two or three sentence recap and links to the owner. It then adds only its own job:
the topic on a text task (Part 4), as a design decision (Part 5), or in production (Part 6).
When a topic is visited in more than one part, add its pages to `TOPICS` in `../tools/ml/build_depth_boxes.py` and run that script.
It writes the "across the course" box in front of the first section of every page of the topic.

## Scope of the text-task modules (N0 to N7, P2, P3, RI)

Text only: no image, audio, video or OCR content. Applied, production-minded, basics to advanced.
The rest of this guide describes the skeleton of those modules.

## Page structure (in this order)

1. `<h1>` title, then one paragraph: what this is and when you use it.
2. `<h2>Pipeline at a glance</h2>` with a `.flow` diagram (see below). Every lesson page has at least one.
   Add more `.flow` diagrams further down when a section has its own sub-pipeline
   (training vs inference, online vs batch, happy path vs fallback).
3. Sections that walk the flow stage by stage. Each stage: short prose, then code.
4. `<h2>Libraries on this page</h2>` with a `<table class="libs">`: Library, What it does here, Alternative.
5. `<h2>In production</h2>`: concrete numbers (latency, cost, data sizes, typical scores), failure modes, operations.
6. `<div class="pitfall callout">` with `<div class="co-head">Pitfalls</div>` and 3 to 5 pitfalls.
7. `<div class="xref callout">` with `<div class="co-head">Go deeper</div>` and a `<ul>` of links to other parts and other tracks.
   Each `<li>` starts with `<span class="trk">Part 3 · Missing Middle</span>` (part number and short name from the manifest),
   or with the name of another track such as `Interview Atlas` or `Design Atlas`.
8. `<h2>If you remember one thing</h2>` and one short paragraph.
9. `<div class="interview"><h2>Interview questions</h2>` with 5 or 6 `<details><summary>Q</summary><div><p>A</p></div></details>`.
   Answers are complete (3 to 6 sentences), the kind a senior candidate would give.

RI (interview module) pages are different: a short intro, one `.flow` diagram showing how to
structure an answer for that area, then 20 to 25 questions in `.interview` blocks grouped under `<h2>` themes,
each with a link to the lesson page that teaches it. No libraries table or pitfalls needed there.

Target length: 350 to 600 lines of HTML per lesson page.

## Flow diagrams

```html
<div class="flow" role="list" aria-label="Short description">
  <div class="stage in" role="listitem">
    <span class="st-name">Stage name</span>        <!-- the process: Tokenize, Retrieve, Rerank -->
    <span class="st-lib">library · function</span>  <!-- what does it: tokenizers, faiss, vLLM -->
    <span class="st-note">input → output</span>     <!-- one short line -->
  </div>
  ...
</div>
```

- 4 to 8 stages. Modifiers on `.stage`: `in` (input), `out` (final output), `alt` (optional or fallback branch), `warn` (risk point).
- A `<div class="flow-title">Training</div>` line may precede a flow to label it.
- Stage names in the diagram should match the `<h2>`/`<h3>` headings and the code comments that follow, so the reader can map diagram → code.
- No ASCII art, no Mermaid, no images. Inline SVG step animations (see `assets/js/stepplayer.js` and any page in `m05-transformer/`) are optional and only where motion explains something.

## Code

- Python unless the page is about something else. `<pre><code>…</code></pre>`, HTML-escaped (`&lt;`, `&gt;`, `&amp;`).
- Non-Python blocks (Java, SQL, bash, JSON, YAML, Dockerfile, prompts, plain output) MUST be `<pre data-lang="java">`, `data-lang="sql"`, `data-lang="bash"`, `data-lang="json"`, `data-lang="yaml"`, `data-lang="text"` and so on. Unmarked blocks are syntax-checked as Python.
- Every Python block must parse (`ast.parse`). It is not executed, so show expected output as `# comments` and keep it plausible. Do not invent benchmark numbers; say "illustrative" when a number is an example.
- Realistic and complete enough to adapt: real imports, real class and function names, real argument names. Prefer 15 to 45 lines per block, several blocks per page.
- Name the libraries used in real systems and say what each is for: `transformers`, `datasets`, `tokenizers`, `evaluate`, `peft`, `trl`, `accelerate`, `sentence-transformers`, `setfit`, `gliner`, `scikit-learn`, `spaCy`, `torch`, `onnxruntime`, `optimum`, `vllm`, `text-embeddings-inference`, `faiss`, `rank_bm25`/`bm25s`, `pydantic`, `instructor`/`outlines`, `presidio`, `bertopic`, `sacrebleu`, `rouge-score`, `bert-score`, `unbabel-comet`, `seqeval`, `mlflow`, `fastapi`, and others where they fit.
- For LLM calls use the provider-neutral OpenAI-compatible chat API shape (works with vLLM and most gateways) unless a page needs something specific. Do not hardcode a claim that one vendor is best.
- Current as of late 2026. Use web search to confirm model names, library APIs and versions you are not sure of; state the version when behaviour is version-specific. Prefer models that are widely used in production over the newest release.

## Links

- Inside the course: `../<module-folder>/<slug>.html`, or `<slug>.html` in the same module. Root pages: `../glossary.html`, `../interview-index.html`.
  Refer to pages by code in prose, "N4.2" style (module code, page position), next to the linked title.
- Other tracks use the DEPLOYED layout, relative to the site root two levels up:
  - Interview Atlas: `../../atlas/<track>/<page>.html` (repo folder is `docs/<track>/`)
  - Design Atlas: `../../cb-sys-design/system-design/systems/<page>.html` and `../../cb-sys-design/architecture/topics/<page>.html` (repo folder is `cb-sys-design/docs/`)
- Only link to files that exist. External links are fine for official docs and papers, used sparingly.

## Callouts available

`keypoint`, `connect`, `realnum`, `build`, `pitfall`, `xref` — all `<div class="NAME callout"><div class="co-head">Heading</div><p>…</p></div>`.

## Style

Write for a software engineer who meets the topic for the first time. These rules apply to all prose:
intro, paragraphs, callouts, flow-stage notes, table cells, captions, SVG labels, interview answers and code comments.

1. One idea per sentence, about 20 words at most. Split sentences that chain two "and"s, semicolons, dashes or arrows.
   Use active voice (say who does what). No filler, no hype, no em dashes.
2. Plain words first, then the term in brackets: "the model only lets tokens that fit the schema through (constrained decoding)".
   Spell out every abbreviation on first use per page: "Named Entity Recognition (NER)", "Key-Value (KV) cache".
   Define each technical term in a few plain words the first time it appears on the page.
3. Explain each concept in order: what it is (one plain sentence), why it exists, a tiny example (code or numbers), the catch.
4. Say exactly what goes wrong. Never vague ("bites you", "at your peril", "gets ugly").
5. Banned words: just, simply, obviously, trivially, clearly, superpower(s), huge deal, big deal, magic,
   "that's the whole trick", "at your peril", "the secret sauce". Replace them with the concrete benefit or failure.
6. US spelling in prose (normalize, summarize, labeling, modeling, behavior, neighbor, color, center, analyze).
   Identifiers and code keep their real spelling (`normalise_unicode`, `cleaning-and-normalisation.html`).
   Use these terms: "LLM-as-a-judge", "re-ranker"/"re-rank", "fine-tuning", "tool call", "embedding model".
7. Use a list for 3 or more parallel items. At most 2 `<code>` spans per sentence. Numbers beat adjectives
   ("~10x slower", not "much slower"); mark example numbers as illustrative.

Layout:

- Tables use `<table class="libs">` so cells wrap on phones. Nothing may cause horizontal page scroll at 390px wide; long code lines scroll inside the `<pre>`, which is fine.
