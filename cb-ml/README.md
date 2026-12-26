# AI & Machine Learning (`cb-ml/`)

One course for software developers, in eight parts and one reading order. It is plain HTML, CSS and JavaScript with no build step.
Open `index.html`, or serve the repo root (`python3 -m http.server`) and open `/cb-ml/`.

This folder merged four former tracks: `cb-ml` (AI/ML & GenAI), `cb-ml-transformers` (The Missing Middle),
`cb-nlp` (Applied NLP) and `cb-ml-math` (Math & Statistics). Old addresses forward to the new pages on the deployed site
(`../tools/site/ml-redirects.json`).

## Reading order

| Part | Modules | Folder prefix | What it is |
|---|---|---|---|
| 1 · Foundations | S1 | `s1-` | Course guide, what ML is, when to use it, classical models, overfitting |
| 2 · Classical ML on Tables | C1, C2 | `c1-`, `c2-` | Regression, features, boosted trees, validation, metrics, explainability; clustering, forecasting, recommenders, survival |
| 3 · The Missing Middle: How Transformers Work | M0 to M12, lab M6L | `m00-` to `m12-`, `m06l-` | Opens the black boxes: vectors to transformers, then all-MiniLM, GLiNER, LLMs, and RAG and agents from the inside |
| 4 · Text Tasks in Practice | N0 to N7 | `n00-` to `n07-` | Classification, extraction, text-to-text, similarity, fine-tuning, evaluation |
| 5 · LLM Applications | A1 | `a1-` | Design decisions of LLM products: prompts, vector databases, agents, context |
| 6 · Production | P1, P2, P3 | `p1-` to `p3-` | MLOps, data, serving from Java, experiments; serving text models; eight end-to-end systems |
| 7 · Deep Learning Beyond Text | X1 | `x1-` | Vision, generative models, graphs, reinforcement learning, multimodal |
| 8 · Reference | RM, RI | `rm-`, `ri-` | Math and statistics toolbox; interview practice |

The order is the bridge the course is built around: the transparent classical end (Parts 1 and 2), the Missing Middle (Part 3),
then the application end (Parts 4 to 6), which builds on models the reader has already opened.

The first page, `s1-foundations/course-guide.html`, lists for every module what you learn and which real problem it solves.

Module codes avoid letters that mean something else in ML (F1, L1, L2, T5, R2 are a score, two penalties, a model and a metric).

## The Missing Middle keeps its shape

Part 3 is the former `cb-ml-transformers` track, with M0 to M12 in the same order and with the same numbers.
The merge added to it only material that opens a black box:

- three lessons on choosing a model family at the end of M6, and the lab M6L "Build an Encoder From Scratch" after M6 (from `cb-nlp`);
- choosing an embedding model at the end of M9 (from `cb-nlp`);
- one-page recaps at the end of M3, M5 (two) and M11 (the former overview pages of `cb-ml`);
- the lesson M12.5, "Debugging by Root Cause".

## Topics that used to be taught twice

Each of these now has one page that owns it. The other page was folded into the owner and its address forwards there.

| Topic | Owner | Folded in |
|---|---|---|
| RAG | M12.1 (mechanism and decision) | the `cb-ml` RAG overview |
| Hybrid search and re-ranking | M12.2 | the `cb-nlp` hybrid search lesson |
| LoRA and fine-tuning | M8.5 mechanism, M8.6 decision, N6.2 recipe | the `cb-ml` fine-tuning overview |
| Inference speed and cost | M7 and M11 for the arithmetic, P2 for operations | the `cb-ml` inference overview |
| Classification metrics | C1.5, with text specifics in N7 | M3.6 is now a short recap that points there |
| Serving from Java | P1.3 | the `cb-nlp` Java and Spring lesson |
| Agents | M12.4 mechanism, A1.3 design | nothing removed; each page keeps its side |

Its rules are in `AUTHORING.md`. `python3 tools/ml/check_connect.py` checks the "Connect the dots" rule.

## Files

| Path | What it is |
|---|---|
| `assets/js/manifest.js` | The structure: parts, modules (code, folder, title, description) and pages. The single source of truth. |
| `assets/js/site.js` | Builds the contents drawer, breadcrumb, previous/next links, reading progress and the outline on `index.html` from the manifest. |
| `assets/css/chrome.css` | Styles for what `site.js` builds, shared by every page. |
| `assets/js/highlight.js` | Colors formulas and code blocks on every page. No library. |
| `assets/css/site.css` + `assets/js/stepplayer.js` | Lesson stylesheet and animation player of Parts 3, 4, most of 6 and 8. |
| `assets/styles.css` + `assets/js/page.js` | Lesson stylesheet and helpers (copy buttons) of Parts 1, 2, 5, 7, most of P1 and the recap pages. |
| `assets/viz/` | Infographics and interactive charts, see `../tools/ml/VISUALS.md`. |
| `glossary.html` | One glossary for the whole course. Edit it by hand; keep the `id` of every `<dt>`, lessons link to them. |
| `interview-index.html` | Generated. Every interview question, in reading order. |

## Tools (run from the repo root)

    python3 tools/ml/build_interview_index.py     # after adding or changing interview questions
    python3 tools/ml/build_depth_boxes.py         # after changing TOPICS in that file ("across the course" boxes)
    python3 tools/ml/check_connect.py             # every "Connect the dots" box in Part 3 names an effect on latency, memory, cost or accuracy
    python3 tools/ml/check_pages.py --base main cb-ml/<folder>/<page>.html    # nothing lost compared with main
    node tools/ml/render_check.cjs [pages]        # opens pages in a browser: script errors, missing files, sideways scroll
    python3 tools/ml/run_snippets.py [pages]      # Python blocks must parse

## Adding a page

1. Create `cb-ml/<module-folder>/<slug>.html` from a neighbor page (see `AUTHORING.md` for the two skeletons).
2. Add `{ slug, title }` to the module in `assets/js/manifest.js`. Its code is the module code plus its position.
3. Run the two build scripts and the checks above.

Reading progress is stored in the browser under `cb-ml-read`. Progress from the former tracks is carried over once.
