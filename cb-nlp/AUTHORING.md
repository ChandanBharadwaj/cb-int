# Applied NLP: page authoring guide

The reference page is `00-orientation/the-nlp-task-map.html`. Copy its skeleton exactly
(head, `<body data-page="<module-dir>/<slug>">`, `<main id="content">`, footer scripts).
Page order, titles and slugs live in `assets/js/manifest.js`; do not rename or add files.

## Scope

Text only: no image, audio, video or OCR content. Applied, production-minded, basics to advanced.
Theory that another track already teaches gets a two or three sentence recap and a link, not a re-teach.

## Page structure (in this order)

1. `<h1>` title, then one paragraph: what this is and when you use it.
2. `<h2>Pipeline at a glance</h2>` with a `.flow` diagram (see below). Every lesson page has at least one.
   Add more `.flow` diagrams further down when a section has its own sub-pipeline
   (training vs inference, online vs batch, happy path vs fallback).
3. Sections that walk the flow stage by stage. Each stage: short prose, then code.
4. `<h2>Libraries on this page</h2>` with a `<table class="libs">`: Library, What it does here, Alternative.
5. `<h2>In production</h2>`: concrete numbers (latency, cost, data sizes, typical scores), failure modes, operations.
6. `<div class="pitfall callout">` with `<div class="co-head">Pitfalls</div>` and 3 to 5 pitfalls.
7. `<div class="xref callout">` with `<div class="co-head">Go deeper</div>` and a `<ul>` of links into other tracks.
   Each `<li>` starts with `<span class="trk">Track name</span>`.
8. `<h2>If you remember one thing</h2>` and one short paragraph.
9. `<div class="interview"><h2>Interview questions</h2>` with 5 or 6 `<details><summary>Q</summary><div><p>A</p></div></details>`.
   Answers are complete (3 to 6 sentences), the kind a senior candidate would give.

M12 (interview module) pages are different: a short intro, one `.flow` diagram showing how to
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
- No ASCII art, no Mermaid, no images. Inline SVG step animations (see `assets/js/stepplayer.js` and any page in `../cb-ml-transformers/`) are optional and only where motion explains something.

## Code

- Python unless the page is about something else. `<pre><code>…</code></pre>`, HTML-escaped (`&lt;`, `&gt;`, `&amp;`).
- Non-Python blocks (Java, SQL, bash, JSON, YAML, Dockerfile, prompts, plain output) MUST be `<pre data-lang="java">`, `data-lang="sql"`, `data-lang="bash"`, `data-lang="json"`, `data-lang="yaml"`, `data-lang="text"` and so on. Unmarked blocks are syntax-checked as Python.
- Every Python block must parse (`ast.parse`). It is not executed, so show expected output as `# comments` and keep it plausible. Do not invent benchmark numbers; say "illustrative" when a number is an example.
- Realistic and complete enough to adapt: real imports, real class and function names, real argument names. Prefer 15 to 45 lines per block, several blocks per page.
- Name the libraries used in real systems and say what each is for: `transformers`, `datasets`, `tokenizers`, `evaluate`, `peft`, `trl`, `accelerate`, `sentence-transformers`, `setfit`, `gliner`, `scikit-learn`, `spaCy`, `torch`, `onnxruntime`, `optimum`, `vllm`, `text-embeddings-inference`, `faiss`, `rank_bm25`/`bm25s`, `pydantic`, `instructor`/`outlines`, `presidio`, `bertopic`, `sacrebleu`, `rouge-score`, `bert-score`, `unbabel-comet`, `seqeval`, `mlflow`, `fastapi`, and others where they fit.
- For LLM calls use the provider-neutral OpenAI-compatible chat API shape (works with vLLM and most gateways) unless a page needs something specific. Do not hardcode a claim that one vendor is best.
- Current as of late 2026. Use web search to confirm model names, library APIs and versions you are not sure of; state the version when behaviour is version-specific. Prefer models that are widely used in production over the newest release.

## Links

- Inside this track: `../<module-dir>/<slug>.html`. Refer to pages as "M4.2" style in prose (module number, page position).
- Other tracks use the DEPLOYED layout, relative to the site root two levels up:
  - Missing Middle: `../../cb-ml-transformers/<module>/<page>.html`
  - AI/ML & GenAI: `../../cb-ml/<page>.html`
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
