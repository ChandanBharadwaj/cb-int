# Writing guide for the AI & Machine Learning course

Applies to every page under `cb-ml/`.
(`cb-ml/AUTHORING.md` adds the page skeletons and the link conventions; `cb-ml/README.md` explains the structure.)

**Reader:** a software developer who meets the topic for the first time, maybe arriving from search.
They have not read the other pages and have not used the tools mentioned.

## Explain
1. Give a plain meaning for every term and abbreviation where it first appears on the page. This includes headings,
   tables, diagram notes, captions and interview answers. Everyday developer terms (API, JSON, CPU, SQL, cache) need nothing.
2. For each idea: what it is, why it exists, a small example with real numbers, then the catch.
3. Never skip a step in "X, so Y". Say every formula in words and name every symbol.
4. A metaphor may support an explanation. It may not replace it.
5. Do not assume the reader has used a tool: "If you have used X, ...".
6. Name lessons, not bare codes: "Model Memory Math (M7.2)", linked, on first use. Codes come from `cb-ml/assets/js/manifest.js`:
   module code, a dot, the position of the page in that module.
7. "Read first" links sit after the introduction when a page needs earlier lessons.
8. A "Key terms on this page" box lists the 5 to 10 terms that carry the page.

## Write
- One idea per sentence, about 20 words at most. Active voice. Plain words first, then the term in brackets. US spelling.
- No em dashes in new text. Avoid: just, simply, obviously, clearly, magic, idioms and drama ("silent killer", "the secret").
- Headings and titles say what the section teaches.
- Code comments and diagram labels follow the same rules.
- Keep the correct technical term. Never make a statement less accurate to make it easier.
- Mark made-up numbers "illustrative". Check facts, versions and numbers before you write them.

## Key terms markup
Place it after the introduction (and any "Read first" line), before the first section:

    <div class="keyterms" aria-label="Key terms on this page">
      <div class="keyterms__title">Key terms on this page</div>
      <dl>
        <div><dt>Ensemble</dt><dd>Several models combined into one stronger predictor.</dd></div>
        <div><dt>Term Frequency <span class="abbr">(TF)</span></dt><dd>How often a word appears in one text.</dd></div>
      </dl>
    </div>

## Code
- Python blocks must parse. Mark other languages: `<pre data-lang="bash">`, `java`, `sql`, `text` and so on.
- `<pre data-run>` blocks are executed by `tools/ml/run_snippets.py`, sharing one namespace per page. Mark every block that
  runs without downloads, a GPU or an API key. Write printed output on `#> ` lines below the print; use `#~ ` for output that varies.

## Check
    python3 tools/ml/check_pages.py [--base REV] <pages>    lost ids and links, broken tags and scripts
    python3 tools/ml/run_snippets.py <pages>                code parses, marked code runs and prints what the page says
    node tools/ml/render_check.cjs <pages>                  errors, sideways scroll, every control used
