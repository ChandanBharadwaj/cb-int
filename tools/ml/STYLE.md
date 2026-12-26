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

## Concept before formula, example and chart
A reader must understand the idea before they meet its formula, code, diagram, animation or chart.
Reference page: `cb-ml/m03-neural-nets/softmax-and-cross-entropy.html`.

For every section that introduces a concept, in this order:
1. **The problem.** What situation makes this idea necessary? What goes wrong without it? Two to four sentences, no symbols.
2. **The idea in plain words.** The mental picture, with one everyday or developer comparison if it helps (rule 4 above still holds).
   Say what goes in, what comes out, and what the idea is not (the usual wrong first guess).
3. **The definition**, then the formula in a formula box (below).
4. **A worked example** with numbers the reader can check by hand.
5. **The chart or animation.** One paragraph before it says what it shows and what to watch for.
   One or two sentences after it say what the reader should have seen.
6. **The catch**, and a sentence that leads into the next section.

A page with several concepts opens with a short section that says how they fit together before the first one is explained.
A task page (Parts 4 and 6) explains the task and the idea behind the approach before "Pipeline at a glance".
Never start a section with a formula, a code block, a table or a figure.

## Formulas
`cb-ml/assets/js/highlight.js` colors formulas and code on every page. Names, numbers, functions, operators and big symbols get their own color.

    <div class="formula">
      <div class="math">P(i) = e<sup>zᵢ</sup> / Σⱼ e<sup>zⱼ</sup></div>
      <ul class="where">
        <li><code class="fx">P(i)</code> the probability of option i</li>
        <li><code class="fx">zᵢ</code> the raw score of option i</li>
      </ul>
      <div class="plain"><b>In plain words:</b> raise e to each score, then divide each result by the total. Example: ...</div>
    </div>

- Every formula that stands on its own line goes in a `.formula` box: `.math` (the formula), `.where` (one line per symbol), `.plain` (in words, with a small example).
- A formula inside a sentence is `<code class="fx">loss = −log P</code>`. Do not put `fx` on code identifiers, file names or commands.
- Write formulas with real characters (× − √ Σ ≈ ≤) and `<sup>`/`<sub>`. No LaTeX, no images.

## Mathematical intuition
A formula box says what the formula is. The reader also needs to feel why it has that shape and how it behaves.
Reference page: `cb-ml/m03-neural-nets/softmax-and-cross-entropy.html`.

For every formula that carries a page (not for plain bookkeeping such as `cost = calls × price`):
1. **Build it up.** Before the box, arrive at the formula from the simplest attempt that fails. Say what each part was added to fix.
   ("Divide each score by the total" fails on negative scores, so make them positive first: that is the `e`.)
2. **Give a picture** where one exists: a length, an angle, an area, a slope, a share of a whole, a balance point. Tie it to a chart on the page if there is one.
3. **Turn the knobs.** Inside the box, after `.plain`, add

       <div class="knobs"><b>Turn the knobs:</b><ul>
         <li><b>Double x.</b> The result ... because ...</li>
       </ul></div>

   Two to four knobs. Each one changes a single input (to 0, to 1, doubled, very large, all equal, sign flipped) and says what the result does
   and why, with a number. Choose knobs that reveal something: what cancels, what the result is bounded by, what a baseline value is, which term dominates.
4. **Say why this form and not the obvious alternative** (why square and not absolute value, why a log, why divide by n − 1), when the reader would ask.
5. **Derivations** of more than two steps go in `<details class="optional"><summary>Optional: where ... comes from</summary>...</details>`.
   Use the smallest case (two options, two points, one weight) and words between the steps.

Every number must be computed, not estimated. Do not add intuition that is only true in a special case without naming the case.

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
